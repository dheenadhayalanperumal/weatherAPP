// Metro requires literal paths, so this map has to be static — a dynamic
// require would fail at bundle time. It was previously duplicated verbatim in
// both CurrentWeather.jsx and HourData.jsx.
import FIGMA_ICONS from "./figmaIcons";

const imageSources = {
  "clear-day": require("../Image/icon/clear-day.png"),
  "clear-night": require("../Image/icon/clear-night.png"),
  cloudy: require("../Image/icon/cloudy.png"),
  fog: require("../Image/icon/fog.png"),
  hail: require("../Image/icon/hail.png"),
  "partly-cloudy-day": require("../Image/icon/partly-cloudy-day.png"),
  "partly-cloudy-night": require("../Image/icon/partly-cloudy-night.png"),
  "rain-snow-showers-day": require("../Image/icon/rain-snow-showers-day.png"),
  "rain-snow-showers-night": require("../Image/icon/rain-snow-showers-night.png"),
  "rain-snow": require("../Image/icon/rain-snow.png"),
  rain: require("../Image/icon/rain.png"),
  "showers-day": require("../Image/icon/showers-day.png"),
  "showers-night": require("../Image/icon/showers-night.png"),
  sleet: require("../Image/icon/sleet.png"),
  "snow-showers-day": require("../Image/icon/snow-showers-day.png"),
  "snow-showers-night": require("../Image/icon/snow-showers-night.png"),
  snow: require("../Image/icon/snow.png"),
  "thunder-rain": require("../Image/icon/thunder-rain.png"),
  "thunder-showers-day": require("../Image/icon/thunder-showers-day.png"),
  "thunder-showers-night": require("../Image/icon/thunder-showers-night.png"),
  thunder: require("../Image/icon/thunder.png"),
  wind: require("../Image/icon/wind.png"),
};

// Visual Crossing icon → the Figma weather glyph that stands for it.
const FIGMA_WEATHER = {
  "clear-day": "sun",
  "clear-night": "moon",
  "partly-cloudy-day": "partly",
  "partly-cloudy-night": "partly",
  cloudy: "cloud",
  fog: "fog",
  wind: "wind",
  rain: "rain",
  "showers-day": "rain",
  "showers-night": "rain",
  thunder: "storm",
  "thunder-rain": "storm",
  "thunder-showers-day": "storm",
  "thunder-showers-night": "storm",
  snow: "snow",
  "snow-showers-day": "snow",
  "snow-showers-night": "snow",
  "rain-snow": "snow",
  "rain-snow-showers-day": "snow",
  "rain-snow-showers-night": "snow",
  sleet: "snow",
  hail: "snow",
};

// Always returns a renderable source. Passing `undefined` to <Image source>
// renders a blank hole, which is what CurrentWeather did for any unmapped key.
// Uses the Figma glyph once imported (npm run icons), else the colour PNG.
// All-or-nothing, so outline glyphs never mix with the colour set.
const FIGMA_WEATHER_READY = [...new Set(Object.values(FIGMA_WEATHER))].every((n) => FIGMA_ICONS[n]);

export const weatherIcon = (key) =>
  (FIGMA_WEATHER_READY && FIGMA_ICONS[FIGMA_WEATHER[key] ?? "cloud"]) || imageSources[key] || imageSources.cloudy;

// Style for weather <Image>s: Figma glyphs are tinted white for the sky,
// whatever colour they were exported in; the colour PNGs are left alone.
export const WEATHER_ICON_TINT = FIGMA_WEATHER_READY ? { tintColor: "#FFFFFF" } : null;

export default imageSources;
