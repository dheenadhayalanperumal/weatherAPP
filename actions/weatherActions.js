import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';
import {
  fetchWeatherStart,
  fetchWeatherSuccess,
  fetchWeatherFailure,
  locateStart,
  locationUnavailable,
  nameLocatedPlace,
} from '../reducers/weatherReducer';

const BASE_URL =
  'https://weather.visualcrossing.com/VisualCrossingWebServices/rest/services/timeline';

// NOTE: `EXPO_PUBLIC_*` values are inlined into the JS bundle at build time, so
// this keeps the key out of git but NOT out of the shipped app — anyone can
// extract it from the APK/IPA. The only real fix is a server-side proxy that
// holds the key and exposes an unauthenticated endpoint to the app.
const API_KEY = process.env.EXPO_PUBLIC_WEATHER_API_KEY;

const REQUEST_TIMEOUT_MS = 10000;

// A cold GPS fix outdoors takes a few seconds; indoors it can fail to arrive at
// all. Without a ceiling the button would spin forever.
const LOCATION_TIMEOUT_MS = 15000;

// A cached fix this recent is good enough for weather and returns instantly,
// which avoids powering up the GPS radio for a repeat tap.
const LOCATION_MAX_AGE_MS = 5 * 60 * 1000;

// Monotonically increasing id so a slow response for an earlier query cannot
// overwrite a newer one. Without this, searching "London" then "Paris" shows
// whichever resolved last rather than whichever was asked for last.
let latestRequestId = 0;

// The controller for the request currently in flight, so a superseded request
// can actually be cancelled rather than left to run to completion holding a
// socket open only for its result to be discarded.
let inFlight = null;

// Marks every in-flight request as superseded and cancels it. Needed on the
// validation-failure paths too: those dispatch an error without bumping the id,
// so an already-running request stayed "latest" and its eventual success wiped
// the error message the user had just been shown.
const invalidateInFlight = () => {
  latestRequestId += 1;
  inFlight?.abort();
  inFlight = null;
};

// Marks a message as safe to show the user. Anything not thrown as one of these
// is an internal failure — a JSON parse error from a captive portal returning
// an HTML login page, say — and gets generic copy instead of leaking its
// internals into the UI.
class UserFacingError extends Error {
  constructor(message) {
    super(message);
    this.name = 'UserFacingError';
  }
}

// A 200 carrying valid JSON of the wrong shape used to flow straight into the
// store. Every component then independently returned null, so the screen went
// blank with no spinner, no error and no retry — the null-guards turned a crash
// into a silent dead end. Rejecting it here is the only place it can be caught
// once.
const isUsableForecast = (data) =>
  Boolean(data) && Array.isArray(data.days) && Boolean(data.currentConditions);

// Weather is a regional quantity, so ~1km of precision is ample. Truncating
// here means the app never hands a third-party API the device's exact position,
// and repeat lookups from the same neighbourhood hit the upstream cache.
const COORD_PRECISION = 2;

const roundCoord = (value) => Number(value.toFixed(COORD_PRECISION));

// Distinguishes a "lat,lon" query from a city name. Used only to pick the right
// follow-up advice: telling someone to check the spelling of their own GPS
// coordinates is nonsense. Derived from the query rather than passed in, so the
// retry path gets it right too without having to store it.
const isCoordQuery = (query) => /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(query);

// Visual Crossing's current `icon` often lags what is actually falling: a
// city where it is snowing right now can still report "partly-cloudy-day"
// (seen for Sapporo with 0.1 cm of snow in the last hour and a "Snow" day),
// so the sky photo and the hero glyph showed clear weather. When the icon
// shows no precipitation, the current reading's own snow/rain amounts, its
// conditions text and the forecast for the current hour are checked, and
// the icon (and the conditions line) are corrected to match.
const PRECIP_ICON = /snow|rain|showers|sleet|hail|thunder/;

const currentHourOf = (data) => {
  const now = data.currentConditions?.datetimeEpoch;
  const hours = data.days?.[0]?.hours;
  if (typeof now !== 'number' || !Array.isArray(hours)) return null;
  return hours.find((h) => now >= h.datetimeEpoch && now < h.datetimeEpoch + 3600) ?? null;
};

const precipitationNow = (current, hour) => {
  // Measured snow or rain in the last hour is the strongest evidence.
  if (current.snow > 0) return 'snow';
  // A clear observed sky outranks the hourly *forecast*: nothing falls from
  // a cloudless sky (seen for Anchorage: observed clear, forecast freezing rain).
  if (!(current.precip > 0) && typeof current.cloudcover === 'number' && current.cloudcover < 40) return null;
  const types = [current.preciptype, hour?.preciptype].flat().filter(Boolean);
  const text = `${current.conditions ?? ''} ${hour?.conditions ?? ''}`.toLowerCase();
  const hourIcon = hour?.icon ?? '';
  if (text.includes('snow') || hourIcon.includes('snow')) return 'snow';
  if (text.includes('thunder') || hourIcon.startsWith('thunder')) return 'thunder';
  const raining =
    current.precip > 0 ||
    text.includes('rain') ||
    text.includes('drizzle') ||
    PRECIP_ICON.test(hourIcon);
  if (!raining) return null;
  // Precipitation is falling but the amounts do not say which: the type list
  // decides, so a cold "precip 0.2" with only "snow" in it is still snow.
  return types.includes('snow') && !types.includes('rain') ? 'snow' : 'rain';
};

const CONDITIONS_FOR = { snow: 'Snow', rain: 'Rain', thunder: 'Thunderstorm' };

const withCurrentPrecipitation = (data) => {
  const current = data.currentConditions;
  if (!current || PRECIP_ICON.test(current.icon ?? '')) return data;
  const kind = precipitationNow(current, currentHourOf(data));
  if (!kind) return data;

  const night = (current.icon ?? '').includes('night');
  const icon =
    kind === 'snow' ? 'snow' : kind === 'thunder' ? 'thunder-rain' : night ? 'showers-night' : 'showers-day';
  const label = CONDITIONS_FOR[kind];
  const conditions =
    current.conditions && !current.conditions.toLowerCase().includes(label.toLowerCase())
      ? `${label}, ${current.conditions}`
      : current.conditions || label;
  return { ...data, currentConditions: { ...current, icon, conditions } };
};

// Shared network core. `query` is what Visual Crossing is asked for (a city
// name or a "lat,lon" pair); `label` is how that is described back to the user,
// since "Could not find 13.08,80.27" is not a useful error message.
const requestWeather = (query, label, { refresh = false } = {}) => async (
  dispatch
) => {
  if (!API_KEY) {
    invalidateInFlight();
    dispatch(
      fetchWeatherFailure(
        'Weather service is not configured. Set EXPO_PUBLIC_WEATHER_API_KEY.'
      )
    );
    return;
  }

  // Cancels the previous request before starting this one. The abort makes the
  // predecessor reject with `AbortError`, which then fails its own id check
  // below and returns silently — so it cannot surface a spurious "timed out".
  inFlight?.abort();

  const requestId = ++latestRequestId;
  const controller = new AbortController();
  inFlight = controller;

  dispatch(fetchWeatherStart({ query, label, refresh }));

  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    // Always metric (°C, km/h, km, hPa); display units convert at format time.
    // `query` must be encoded: city names contain spaces, commas and periods
    // ("Washington, D.C."), and an unencoded `?` or `&` would let user input
    // inject query parameters into the upstream request.
    const url =
      `${BASE_URL}/${encodeURIComponent(query)}` +
      `?unitGroup=metric&key=${encodeURIComponent(API_KEY)}`;

    const response = await fetch(url, { signal: controller.signal });

    if (!response.ok) {
      // 400/404 mean the location was not recognised; anything else is a
      // service-side problem and should not be blamed on the user's spelling.
      const notFoundHint = isCoordQuery(query)
        ? 'Try searching by city name instead.'
        : 'Check the spelling and try again.';

      throw new UserFacingError(
        response.status === 400 || response.status === 404
          ? `Could not find ${label}. ${notFoundHint}`
          : 'Weather service is unavailable right now. Please try again.'
      );
    }

    const data = await response.json();

    if (requestId !== latestRequestId) return; // superseded by a newer search

    if (!isUsableForecast(data)) {
      throw new UserFacingError(
        'The weather service returned an unexpected response. Please try again.'
      );
    }

    dispatch(fetchWeatherSuccess(withCurrentPrecipitation(data)));
  } catch (error) {
    if (requestId !== latestRequestId) return;

    // `fetch` rejects with the bare string "Network request failed" when the
    // device is offline. That was previously rendered to the user verbatim.
    const isOffline = /network request failed/i.test(error?.message ?? '');

    const message =
      error?.name === 'AbortError'
        ? 'The request timed out. Check your connection and try again.'
        : isOffline
        ? 'You appear to be offline. Reconnect and try again.'
        : error instanceof UserFacingError
        ? error.message
        : // Anything else is internal — a JSON parse failure, a TypeError —
          // and its text is meaningless or alarming to a user.
          'Something went wrong fetching the weather. Please try again.';

    // Deliberately not re-thrown. The previous version re-threw here with a
    // comment saying it would be "caught in the component", but no caller
    // ever awaited or caught it, so every failed fetch produced an unhandled
    // promise rejection. The failure is already in Redux state and rendered.
    dispatch(fetchWeatherFailure(message));
  } finally {
    clearTimeout(timeoutId);
    if (inFlight === controller) inFlight = null;
  }
};

export const fetchWeatherData = (location) => {
  return async (dispatch) => {
    const query = String(location ?? '').trim();
    if (!query) {
      // Supersedes any running request first, so its later success cannot
      // silently overwrite the validation error being shown here.
      invalidateInFlight();
      dispatch(fetchWeatherFailure('Please enter a city name.'));
      return;
    }

    await dispatch(requestWeather(query, `"${query}"`));
  };
};

// Re-runs whatever was last asked for — used by both the Retry button and
// pull-to-refresh. It replays the stored query rather than calling
// `fetchWeatherData(lastQuery)`, because for a coordinate lookup the stored
// query is "13.08,80.27" and the user-facing label needs to stay "your
// location". Refreshing a located result deliberately does not re-read the GPS:
// the weather at those coordinates is what is being refreshed.
export const retryLastQuery = ({ refresh = false } = {}) => {
  return async (dispatch, getState) => {
    const { lastQuery, lastLabel } = getState().weather;

    // Nothing has loaded yet: the launch lookup is the user's location, so
    // that is what "Try again" retries.
    if (!lastQuery) {
      await dispatch(fetchWeatherForCurrentLocation());
      return;
    }

    await dispatch(
      requestWeather(lastQuery, lastLabel || `"${lastQuery}"`, { refresh })
    );
  };
};

// Reloads the forecast currently on screen (Refresh button, pull-to-refresh),
// not a later search that failed. Falls back to the last query before any
// forecast has loaded.
export const refreshShown = () => {
  return async (dispatch, getState) => {
    const { dataQuery, dataLabel } = getState().weather;
    if (!dataQuery) {
      await dispatch(retryLastQuery({ refresh: true }));
      return;
    }
    await dispatch(requestWeather(dataQuery, dataLabel || `"${dataQuery}"`, { refresh: true }));
  };
};

// Opens a saved place, replaying the query it was saved from.
export const openPlace = (place) => {
  return async (dispatch) => {
    // Labelled by its address, never "your location": a saved spot is not
    // where the user is now, and Home must still offer the way back.
    await dispatch(requestWeather(place.query, `"${place.address}"`));
  };
};

// `getCurrentPositionAsync` has no timeout of its own and can sit unresolved
// indefinitely where there is no signal, so it is raced against the clock.
const withTimeout = (promise, ms, message) => {
  let timeoutId;
  const timeout = new Promise((_, reject) => {
    timeoutId = setTimeout(() => reject(new UserFacingError(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timeoutId));
};

// "Chennai, Tamil Nadu, India" from an expo-location geocode result. The city
// falls back to the district or sub-region where the geocoder has no city
// (rural fixes), and repeated parts are dropped.
const placeNameFrom = (g) => {
  if (!g) return null;
  const parts = [g.city || g.district || g.subregion, g.region, g.country]
    .map((p) => (typeof p === 'string' ? p.trim() : ''))
    .filter(Boolean);
  const unique = parts.filter((p, i) => parts.indexOf(p) === i);
  return unique.length ? unique.join(', ') : null;
};

export const fetchWeatherForCurrentLocation = () => {
  return async (dispatch) => {
    // Choosing "use my location" abandons any city search still in flight —
    // otherwise that search could resolve mid-GPS-fix and replace the result
    // the user just switched away from, or overwrite a permission error.
    invalidateInFlight();
    // Every later user action (a search, a place, another lookup) bumps the
    // request id; after each await this lookup steps aside if it has been
    // superseded, rather than replacing that newer result or erroring over it.
    let myId = latestRequestId;
    const superseded = () => latestRequestId !== myId;
    dispatch(locateStart());

    try {
      // Checked before prompting: with location services switched off at the
      // device level, the permission dialog grants a permission that still
      // cannot produce a fix, which reads to the user as a broken button.
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (superseded()) return;
      if (!servicesEnabled) {
        dispatch(
          locationUnavailable({
            issue: 'off',
            message:
              'Location services are turned off. Turn them on to see the weather where you are, or search by city name.',
          })
        );
        return;
      }

      // Foreground-only: the app has no reason to read location while
      // backgrounded, and requesting background access would need a qualifying
      // use case at Play Store review.
      const { status, canAskAgain } =
        await Location.requestForegroundPermissionsAsync();
      if (superseded()) return;

      if (status !== 'granted') {
        dispatch(
          locationUnavailable(
            canAskAgain
              ? {
                  issue: 'denied',
                  message:
                    'True Weather needs your location to show the forecast where you are. You can also search by city name.',
                }
              : {
                  issue: 'blocked',
                  message:
                    'Location access is turned off for True Weather. Allow it in Settings, or search by city name.',
                }
          )
        );
        return;
      }

      // A recent cached fix avoids spinning up the GPS radio at all, and falls
      // through to a live fix when there is nothing fresh enough.
      let position = await Location.getLastKnownPositionAsync({
        maxAge: LOCATION_MAX_AGE_MS,
      });
      if (superseded()) return;

      if (!position) {
        position = await withTimeout(
          Location.getCurrentPositionAsync({
            // `Low` is accurate to roughly a kilometre, which is the right
            // resolution for weather and markedly faster and cheaper on
            // battery than the high-accuracy modes.
            accuracy: Location.Accuracy.Low,
          }),
          LOCATION_TIMEOUT_MS,
          'Timed out finding your location. Try again, or search by city name.'
        );
        if (superseded()) return;
      }

      const { latitude, longitude } = position?.coords ?? {};
      if (typeof latitude !== 'number' || typeof longitude !== 'number') {
        dispatch(
          fetchWeatherFailure(
            'Could not read your location. Try again, or search by city name.'
          )
        );
        return;
      }

      const query = `${roundCoord(latitude)},${roundCoord(longitude)}`;
      // The name lookup runs alongside the forecast request; a failure or a
      // slow geocoder just leaves the coordinates' generic label in place.
      const naming = withTimeout(
        Location.reverseGeocodeAsync({ latitude, longitude }),
        LOCATION_TIMEOUT_MS,
        'Timed out naming your location.'
      ).catch(() => null);
      // requestWeather takes the next request id synchronously as it starts;
      // adopt it, so only a later action counts as superseding this lookup.
      const forecast = dispatch(requestWeather(query, 'your location'));
      myId = latestRequestId;
      await forecast;
      const name = placeNameFrom((await naming)?.[0]);
      if (name && !superseded()) dispatch(nameLocatedPlace({ query, name }));
    } catch (error) {
      if (superseded()) return;
      // Native expo-location errors are internal; only our own copy is shown.
      dispatch(
        fetchWeatherFailure(
          error instanceof UserFacingError
            ? error.message
            : 'Could not get your location. Try again, or search by city name.'
        )
      );
    }
  };
};

// Home's "Allow location" action: does whatever unblocks the location lookup.
// A denial that can still be asked about shows the system prompt again; a
// blocked permission can only be granted in the app's settings; with location
// services off, Android offers its "turn on location" dialog.
export const requestLocationAccess = () => {
  return async (dispatch, getState) => {
    const { locationIssue } = getState().weather;
    try {
      if (locationIssue === 'blocked') {
        await Linking.openSettings();
        return;
      }
      if (locationIssue === 'off') {
        if (Platform.OS === 'android') {
          // Rejects when the user dismisses the dialog; that leaves Home as is.
          await Location.enableNetworkProviderAsync();
        } else {
          await Linking.openSettings();
          return;
        }
      }
    } catch {
      return;
    }
    await dispatch(fetchWeatherForCurrentLocation());
  };
};

// Back from Settings: if the user has since allowed location (or switched it
// on), the lookup runs again without another tap. Checked silently first, so
// returning without changing anything does not flash a loading screen.
export const recheckLocationAccess = () => {
  return async (dispatch, getState) => {
    if (!getState().weather.locationIssue) return;
    try {
      const [enabled, { status }] = await Promise.all([
        Location.hasServicesEnabledAsync(),
        Location.getForegroundPermissionsAsync(),
      ]);
      if (!enabled || status !== 'granted') return;
    } catch {
      return;
    }
    if (getState().weather.locationIssue) await dispatch(fetchWeatherForCurrentLocation());
  };
};
