import { createSlice } from '@reduxjs/toolkit';

const MAX_PLACES = 10;

// The glance a saved-place card shows, taken from a successful forecast.
const snapshotOf = (data, at) => ({
  temp: data.currentConditions?.temp ?? null,
  icon: data.currentConditions?.icon ?? null,
  conditions: data.currentConditions?.conditions ?? null,
  tempmax: data.days?.[0]?.tempmax ?? null,
  tempmin: data.days?.[0]?.tempmin ?? null,
  tzoffset: data.tzoffset ?? 0,
  updated: at,
});

const samePlace = (a, b) => typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase();

const weatherSlice = createSlice({
  name: 'weather',
  initialState: {
    data: null,
    loading: false,
    error: null,
    // The query currently being fetched, so a failed search can be retried with
    // the city the user actually typed rather than a hardcoded fallback.
    lastQuery: null,
    // Human-readable name for `lastQuery`. For a coordinate lookup `lastQuery`
    // is "13.08,80.27", which is not something to put in an error message.
    lastLabel: null,
    // True only while a device GPS fix is being acquired. Kept separate from
    // `loading` so the "use my location" control can show its own busy state
    // without the whole screen switching to the network spinner.
    locating: false,
    // True only for a user-initiated pull-to-refresh. `RefreshControl` was
    // previously driven off `loading && !!data`, so an ordinary search made the
    // refresh spinner drop down from the top unprompted.
    refreshing: false,
    // When the currently displayed `data` arrived, so the UI can mark a reading
    // as stale rather than presenting an hour-old forecast as current.
    lastUpdated: null,
    // Index into `data.days` for the day-detail screen, or null when it is
    // closed. Kept in the store rather than in component state so that loading
    // a different city can close a screen that is now showing another place's
    // Wednesday.
    selectedDay: null,
    // The query and label behind the forecast currently on screen. Unlike
    // `lastQuery`, these do not move when a later search fails, so Refresh
    // reloads the city the user is looking at.
    dataQuery: null,
    dataLabel: null,
    // Saved places (Figma "Your places"), newest first: { address, snapshot }.
    // Held for this session only — persisting them needs a storage module in
    // the native build.
    places: [],
    // Display units. The API is always queried in metric; conversion happens
    // at format time.
    units: { temp: 'C', wind: 'kmh' },
    // Reverse-geocoded names for coordinate queries ("13.08,80.27" →
    // "Chennai, Tamil Nadu, India"), applied whenever that query loads again
    // so a refresh or a saved location keeps its name.
    placeNames: {},
    // True while a *different* place is loading (a search, a saved place, a
    // location lookup), as opposed to refreshing the one on screen. Home shows
    // a loading state then instead of the previous city's forecast.
    switching: false,
    // Why the user's location could not be read, so Home can ask for it
    // instead of showing a generic error: 'denied' (the prompt can be shown
    // again), 'blocked' (only device settings can grant it) or 'off'
    // (location services are switched off). Null when nothing is in the way.
    locationIssue: null,
  },
  reducers: {
    fetchWeatherStart: (state, action) => {
      state.loading = true;
      state.error = null;
      state.locationIssue = null;
      // The GPS phase is over once the network request starts.
      state.locating = false;
      const { query, label, refresh } = action.payload ?? {};
      state.refreshing = Boolean(refresh);
      state.switching = !refresh && query !== state.dataQuery;
      state.lastQuery = query ?? state.lastQuery;
      state.lastLabel = label ?? state.lastLabel;
      // `data` is deliberately NOT cleared here. Clearing it unmounted the whole
      // UI on every search, which dismissed the keyboard and blanked the screen.
      // Keeping the previous city visible behind a spinner is far less jarring.
    },
    fetchWeatherSuccess: (state, action) => {
      state.loading = false;
      state.refreshing = false;
      state.error = null;
      state.data = action.payload;
      const knownName = state.placeNames[state.lastQuery];
      if (knownName && state.data) state.data.resolvedAddress = knownName;
      state.lastUpdated = Date.now();
      // A new forecast invalidates any open day screen — its index would point
      // at a different city's day.
      state.selectedDay = null;
      state.dataQuery = state.lastQuery;
      state.dataLabel = state.lastLabel;
      state.switching = false;
      // Refreshes the card of a saved place whenever that place loads.
      const address = action.payload?.resolvedAddress;
      const saved = state.places.find((p) => samePlace(p.address, address));
      if (saved) saved.snapshot = snapshotOf(action.payload, state.lastUpdated);
    },
    fetchWeatherFailure: (state, action) => {
      // The previous forecast comes back on screen, marked out of date.
      state.switching = false;
      state.loading = false;
      state.refreshing = false;
      state.locating = false;
      state.error = action.payload;
      state.locationIssue = null;
      // `data` and `lastUpdated` are left alone: the previous city stays on
      // screen, and Home marks it as stale rather than pretending it is fresh.
    },
    // A location lookup that failed because permission or location services
    // are missing: shown like any failure, plus the reason Home asks about.
    locationUnavailable: (state, action) => {
      const { issue, message } = action.payload;
      state.switching = false;
      state.loading = false;
      state.refreshing = false;
      state.locating = false;
      state.error = message;
      state.locationIssue = issue;
    },
    // Saves or unsaves the place currently on screen.
    toggleSavedPlace: (state) => {
      const address = state.data?.resolvedAddress;
      if (!address) return;
      const index = state.places.findIndex((p) => samePlace(p.address, address));
      if (index >= 0) {
        state.places.splice(index, 1);
      } else if (state.places.length < MAX_PLACES) {
        state.places.unshift({
          address,
          query: state.dataQuery ?? address,
          label: state.dataLabel ?? null,
          snapshot: snapshotOf(state.data, state.lastUpdated),
        });
      }
    },
    removePlace: (state, action) => {
      state.places = state.places.filter((p) => !samePlace(p.address, action.payload));
    },
    setUnits: (state, action) => {
      state.units = { ...state.units, ...action.payload };
    },
    selectDay: (state, action) => {
      state.selectedDay = action.payload;
    },
    clearSelectedDay: (state) => {
      state.selectedDay = null;
    },
    // Replaces the bare "13.08,80.27" that Visual Crossing returns for a
    // coordinate lookup with the reverse-geocoded place name, so every screen
    // (and a saved place) reads "Chennai, Tamil Nadu, India". Ignored if the
    // user has moved on to another forecast in the meantime.
    nameLocatedPlace: (state, action) => {
      const { query, name } = action.payload ?? {};
      if (!name || !query) return;
      state.placeNames[query] = name;
      // A place bookmarked before the name arrived is renamed with it.
      state.places.forEach((p) => {
        if (p.query === query) p.address = name;
      });
      if (!state.data || state.dataQuery !== query) return;
      state.data.resolvedAddress = name;
    },
    locateStart: (state) => {
      state.switching = true;
      state.locating = true;
      state.error = null;
      state.locationIssue = null;
      // A cancelled request never reports back, so its spinners stop here.
      state.loading = false;
      state.refreshing = false;
      // The last attempt is now a location lookup, so "Try again" retries it
      // rather than reloading whichever city happened to be searched before.
      state.lastQuery = null;
      state.lastLabel = null;
    },
    // Used by the error boundary. A render crash is caused by the payload
    // currently in the store, so recovering means dropping that payload —
    // clearing only the boundary's own flag re-rendered the same components
    // over the same bad data and crashed again immediately.
    resetWeather: (state) => {
      state.switching = false;
      state.data = null;
      state.error = null;
      state.loading = false;
      state.locating = false;
      state.refreshing = false;
      state.lastUpdated = null;
      state.selectedDay = null;
    },
  },
});

export const {
  fetchWeatherStart,
  fetchWeatherSuccess,
  fetchWeatherFailure,
  locateStart,
  locationUnavailable,
  nameLocatedPlace,
  resetWeather,
  selectDay,
  clearSelectedDay,
  toggleSavedPlace,
  removePlace,
  setUnits,
} = weatherSlice.actions;
export default weatherSlice.reducer;
