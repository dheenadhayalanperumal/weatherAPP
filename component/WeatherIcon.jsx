import React from "react";
import { StyleSheet } from "react-native";
import Icon from "./Icon";
import { colors } from "../theme";

// Visual Crossing icon → Figma weather glyph ("Icon / sun", "Icon / rain", …).
const GLYPH = {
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

export const weatherGlyph = (icon) => GLYPH[icon] ?? "cloud";

// White line weather icon in the Figma style. Uses the exported Figma PNG
// when present (npm run icons), otherwise the drawn glyph. Size comes from
// `size` or the style's width, so existing image styles can be passed as is.
const WeatherIcon = ({ icon, size, color = colors.textPrimary, style }) => {
  const { width, height, resizeMode, tintColor, ...rest } = StyleSheet.flatten(style) || {};
  return <Icon name={weatherGlyph(icon)} size={size ?? width ?? 24} color={color} style={rest} />;
};

export default React.memo(WeatherIcon);
