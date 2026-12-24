import { NativeModules, Platform } from "react-native";
import { skyKeyFor } from "../theme";
import {
  formatEpochTime,
  formatMsInCity,
  formatWeekdayShort,
  shortPlace,
  placeRegion,
} from "./dateUtils";

const ONE_HOUR = 3600;
const HOURS_COUNT = 6;
const DAYS_COUNT = 4;

// Native Android module contract (`android/.../WeatherWidgetModule.kt`).
const getNativeModule = () =>
  Platform.OS === "android" ? NativeModules.WeatherWidgetModule ?? null : null;

export const isWidgetBridgeAvailable = () => Boolean(getNativeModule());

export const WIDGET_KINDS = [
  { kind: "current_2x2", size: "2 × 2", title: "Current weather" },
  { kind: "compact_4x1", size: "4 × 1", title: "Compact forecast" },
  { kind: "compact_5x1", size: "5 × 1", title: "Compact forecast (full width)" },
  { kind: "hourly_4x2", size: "4 × 2", title: "Hourly forecast" },
  { kind: "hourly_5x2", size: "5 × 2", title: "Hourly forecast (full width)" },
  { kind: "extended_4x4", size: "4 × 4", title: "Extended forecast" },
  { kind: "extended_5x4", size: "5 × 4", title: "Extended forecast (full width)" },
];

// Allowed native widget icon keys: sun, moon, partly, cloud, rain, storm, snow, fog.
const WIDGET_ICON_MAP = {
  "clear-day": "sun",
  "clear-night": "moon",
  "partly-cloudy-day": "partly",
  "partly-cloudy-night": "partly",
  cloudy: "cloud",
  wind: "cloud",
  fog: "fog",
  rain: "rain",
  "showers-day": "rain",
  "showers-night": "rain",
  "rain-snow": "snow",
  "rain-snow-showers-day": "snow",
  "rain-snow-showers-night": "snow",
  thunder: "storm",
  "thunder-rain": "storm",
  "thunder-showers-day": "storm",
  "thunder-showers-night": "storm",
  snow: "snow",
  "snow-showers-day": "snow",
  "snow-showers-night": "snow",
  sleet: "snow",
  hail: "snow",
};

export const mapWidgetIcon = (vcIcon) => WIDGET_ICON_MAP[vcIcon] ?? "cloud";

const toF = (c) => (c * 9) / 5 + 32;

export const formatWidgetTemp = (celsius, tempUnit = "C") => {
  if (typeof celsius !== "number" || Number.isNaN(celsius)) return "—";
  const unit = tempUnit === "F" ? "F" : "C";
  const value = unit === "F" ? toF(celsius) : celsius;
  return `${Math.round(value)}°${unit}`;
};

const formatPrecip = (prob) =>
  typeof prob === "number" && !Number.isNaN(prob)
    ? `${Math.max(0, Math.min(100, Math.round(prob)))}%`
    : "0%";

const buildHours = (data, tz, tempUnit) => {
  const days = data?.days;
  if (!Array.isArray(days) || !Array.isArray(days[0]?.hours)) return [];

  const allHours = [];
  days.slice(0, 2).forEach((day) => {
    if (Array.isArray(day?.hours)) {
      day.hours.forEach((h) => allHours.push(h));
    }
  });
  if (allHours.length === 0) return [];

  const nowEpoch = Math.max(
    Date.now() / 1000,
    typeof data?.currentConditions?.datetimeEpoch === "number"
      ? data.currentConditions.datetimeEpoch
      : 0
  );
  let start = allHours.findIndex(
    (h) => typeof h?.datetimeEpoch === "number" && h.datetimeEpoch > nowEpoch - ONE_HOUR
  );
  if (start < 0) start = 0;

  return allHours.slice(start, start + HOURS_COUNT).map((h, i) => ({
    label: i === 0 ? "Now" : formatEpochTime(h.datetimeEpoch, h.tzoffset ?? tz),
    temp: formatWidgetTemp(h.temp, tempUnit),
    icon: mapWidgetIcon(h.icon),
    precip: formatPrecip(h.precipprob),
    isNow: i === 0,
  }));
};

const buildDays = (data, tempUnit) => {
  const days = Array.isArray(data?.days) ? data.days.slice(0, DAYS_COUNT) : [];
  if (days.length === 0) return [];

  const lows = days.map((d) => d?.tempmin).filter((v) => typeof v === "number");
  const highs = days.map((d) => d?.tempmax).filter((v) => typeof v === "number");
  const min = lows.length > 0 ? Math.min(...lows) : 0;
  const max = highs.length > 0 ? Math.max(...highs) : min + 1;
  const span = Math.max(max - min, 1);
  const norm = (v) => Math.max(0, Math.min(1, (v - min) / span));

  return days.map((d) => {
    const hasLow = typeof d?.tempmin === "number";
    const hasHigh = typeof d?.tempmax === "number";
    const barStart = hasLow ? Number(norm(d.tempmin).toFixed(3)) : 0;
    const barEnd = hasHigh ? Number(norm(d.tempmax).toFixed(3)) : 1;
    return {
      day: formatWeekdayShort(d?.datetime) || "—",
      icon: mapWidgetIcon(d?.icon),
      precip: formatPrecip(d?.precipprob),
      low: formatWidgetTemp(d?.tempmin, tempUnit),
      high: formatWidgetTemp(d?.tempmax, tempUnit),
      barStart,
      barEnd: Math.max(barStart, barEnd),
    };
  });
};

// Builds the exact JSON contract consumed by Android `WeatherWidgetModule.saveWidgetData`.
export const buildWidgetPayload = (data, dataLabel, units, lastUpdated) => {
  if (!data) return null;

  const tempUnit = units?.temp === "F" ? "F" : "C";
  const tz = data.tzoffset ?? 0;
  const address = data.resolvedAddress || data.address || "";
  const current = data.currentConditions ?? {};
  const today = data.days?.[0] ?? {};
  const vcIcon = current.icon ?? today.icon ?? null;

  const updated =
    typeof lastUpdated === "number"
      ? formatMsInCity(lastUpdated, tz)
      : typeof current.datetimeEpoch === "number"
      ? formatEpochTime(current.datetimeEpoch, tz)
      : "—";

  return {
    city: shortPlace(address) || "Weather",
    region: placeRegion(address),
    isHere: dataLabel === "your location",
    temp: formatWidgetTemp(current.temp ?? today.temp, tempUnit),
    conditions: current.conditions || today.conditions || "",
    high: formatWidgetTemp(today.tempmax, tempUnit),
    low: formatWidgetTemp(today.tempmin, tempUnit),
    icon: mapWidgetIcon(vcIcon),
    skyKey: skyKeyFor(vcIcon),
    updated,
    hours: buildHours(data, tz, tempUnit),
    days: buildDays(data, tempUnit),
  };
};

// Persists the live weather payload to Android SharedPreferences and refreshes all widgets.
export const syncWidgetData = (data, dataLabel, units, lastUpdated) => {
  const mod = getNativeModule();
  if (!mod || typeof mod.saveWidgetData !== "function" || !data) return false;
  try {
    const payload = buildWidgetPayload(data, dataLabel, units, lastUpdated);
    if (!payload) return false;
    const result = mod.saveWidgetData(JSON.stringify(payload));
    if (result && typeof result.catch === "function") {
      result.catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
};

// Asks Android's launcher to pin one of the 4 widget kinds to the home screen.
export const requestPinWidget = async (kind) => {
  const mod = getNativeModule();
  if (!mod || typeof mod.requestPinWidget !== "function") return false;
  try {
    return Boolean(await mod.requestPinWidget(kind));
  } catch {
    return false;
  }
};
