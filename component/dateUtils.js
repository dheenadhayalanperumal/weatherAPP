// Date, time and reading formatters.
//
// Every time on screen is in the *forecast city's* timezone, never the
// device's ("Chennai time"). Visual Crossing gives an absolute `…Epoch` in
// seconds plus the city's `tzoffset` in hours, so a city-local wall clock is
// the epoch shifted by the offset and read back with the UTC getters. This
// avoids depending on Intl timeZone support, which varies between Hermes
// builds. The V2 design uses a 24-hour clock ("17:10").

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const HOUR_MS = 3600 * 1000;
const pad = (n) => String(n).padStart(2, "0");

const cityClock = (epochMs, tzoffset) => new Date(epochMs + (Number(tzoffset) || 0) * HOUR_MS);
const hhmm = (d) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;

// "17:10"
export const formatEpochTime = (epochSeconds, tzoffset) =>
  typeof epochSeconds === "number" ? hhmm(cityClock(epochSeconds * 1000, tzoffset)) : "—";

// A device timestamp (ms) shown on the city's clock.
export const formatMsInCity = (ms, tzoffset) =>
  typeof ms === "number" ? hhmm(cityClock(ms, tzoffset)) : "—";

// "Sunday 15 Nov" for the city's current date.
export const formatCityDate = (tzoffset, now = Date.now()) => {
  const d = cityClock(now, tzoffset);
  return `${WEEKDAYS_LONG[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};

// "15 Nov 2026, 17:00" — alert issue and expiry.
export const formatEpochDateTime = (epochSeconds, tzoffset) => {
  if (typeof epochSeconds !== "number") return "—";
  const d = cityClock(epochSeconds * 1000, tzoffset);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${hhmm(d)}`;
};

// Visual Crossing's day `datetime` is "YYYY-MM-DD", already city-local.
export const parseDay = (isoDate) => {
  if (typeof isoDate !== "string") return null;
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(Date.UTC(y, m - 1, d));
};

// "Mon"
export const formatWeekdayShort = (isoDate) => {
  const d = parseDay(isoDate);
  return d ? WEEKDAYS[d.getUTCDay()] : "";
};

// "15 Nov"
export const formatDayMonth = (isoDate) => {
  const d = parseDay(isoDate);
  return d ? `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` : isoDate ?? "";
};

// "Mon, 16 Nov"
export const formatDayTitle = (isoDate) => {
  const d = parseDay(isoDate);
  return d ? `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` : isoDate ?? "";
};

// "06:02" from the day-level "HH:MM:SS" strings (already city-local).
export const formatClockString = (timeString) => {
  if (typeof timeString !== "string") return "—";
  const [h, m] = timeString.split(":");
  return h != null && m != null ? `${pad(Number(h))}:${pad(Number(m))}` : "—";
};

// "11 h 39 min". Rounded as a whole first so 11 h 59 m 40 s → "12 h 0 min".
export const formatDuration = (seconds) => {
  if (typeof seconds !== "number" || seconds <= 0) return "";
  const total = Math.round(seconds / 60);
  return `${Math.floor(total / 60)} h ${total % 60} min`;
};

// ---- Places ----------------------------------------------------------------

// A GPS lookup comes back as "13.08,80.27" rather than a place name.
export const isCoordinates = (place) =>
  typeof place === "string" && /^\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*$/.test(place);

// "Chennai, Tamil Nadu, India" → "Chennai"
export const shortPlace = (place) => {
  if (!place) return "";
  if (isCoordinates(place)) return "Current location";
  return place.split(",")[0].trim();
};

// "Chennai, Tamil Nadu, India" → "Tamil Nadu, India"
export const placeRegion = (place) =>
  place && !isCoordinates(place) ? place.split(",").slice(1).map((s) => s.trim()).filter(Boolean).join(", ") : "";

// ---- Readings --------------------------------------------------------------

const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
// Visual Crossing's `winddir` is the bearing the wind blows FROM.
export const compassPoint = (degrees) =>
  typeof degrees === "number" ? COMPASS[Math.round((((degrees % 360) + 360) % 360) / 22.5) % 16] : null;

// WHO UV bands, with the advice line the Figma tile uses.
export const uvBand = (uv) => {
  if (typeof uv !== "number") return null;
  if (uv < 3) return "Low · no protection needed";
  if (uv < 6) return "Moderate · shade at midday";
  if (uv < 8) return "High · cover up at midday";
  if (uv < 11) return "Very high · avoid midday sun";
  return "Extreme · stay in shade";
};

export const visibilityBand = (km) => {
  if (typeof km !== "number") return "";
  if (km >= 10) return "Clear view";
  if (km >= 4) return "Moderate";
  if (km >= 1) return "Poor";
  return "Very poor";
};

// Pressure tendency over the next three hours of the series.
export const pressureTrend = (hours, nowEpoch) => {
  if (!Array.isArray(hours)) return "";
  const i = hours.findIndex((h) => typeof h.datetimeEpoch === "number" && h.datetimeEpoch >= nowEpoch);
  if (i < 0) return "";
  const a = hours[i]?.pressure;
  const b = hours[i + 3]?.pressure;
  if (typeof a !== "number" || typeof b !== "number") return "";
  if (b - a >= 1) return "Rising";
  if (a - b >= 1) return "Falling";
  return "Steady";
};

// Sub-10 mm totals keep one decimal so light drizzle does not read as 0.
export const rainAmount = (mm) =>
  typeof mm !== "number" ? null : mm < 10 && !Number.isInteger(mm) ? mm.toFixed(1) : String(Math.round(mm));

export const round = (v) => (typeof v === "number" ? Math.round(v) : null);
