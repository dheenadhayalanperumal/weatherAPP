import { useMemo } from "react";

// Design tokens for True Weather — Figma "Weather — Atmospheric Mobile · V1",
// page "09 · V2 Polished screens & prototype".
//
// The V2 language is photography + glass: every screen sits on a sky photo for
// the place's condition and local day/night, under a readability scrim, with
// translucent white "glass" surfaces and white text. Token names mirror the
// Figma variables (`glass/fill`, `text/secondary`, …).

export const colors = {
  textPrimary: "#FFFFFF", //      text/primary
  textSecondary: "rgba(255, 255, 255, 0.86)", // text/secondary (Figma #ffffffc7, raised for contrast on light skies)
  textTertiary: "rgba(255, 255, 255, 0.78)",
  accent: "#BEE3FF", //           accent/default
  onAccent: "#0A1A2E",
  rain: "#9BD0FF", //             status/rain

  glassFill: "rgba(255, 255, 255, 0.10)", //       glass/fill
  glassFillStrong: "rgba(255, 255, 255, 0.20)", // glass/fill-strong
  glassInset: "rgba(255, 255, 255, 0.08)", //      glass/fill-inset
  glassStroke: "rgba(255, 255, 255, 0.18)", //     glass/stroke
  glassDivider: "rgba(255, 255, 255, 0.12)", //    glass/divider
  // Dark glass for the floating navigation, which overlaps bright photo areas.
  navFill: "rgba(12, 20, 34, 0.72)",
  dialogFill: "rgba(12, 20, 34, 0.94)",
  dialogScrim: "rgba(4, 12, 28, 0.62)",
  dialogDangerFill: "rgba(120, 42, 36, 0.38)",
  dialogDangerStroke: "rgba(255, 180, 168, 0.42)",

  warning: "#FFC861",
  warningFill: "rgba(120, 82, 20, 0.55)",
  success: "#A6F0C0",
  danger: "#FFB4A8",

  // Window colour behind the photo (and the neutral night sky).
  canvas: "#0A1426",
};

// Kept for ErrorBoundary, which predates the V2 tokens.
export const palettes = {
  dark: {
    background: colors.canvas,
    heading: colors.textPrimary,
    card: colors.accent,
    onCard: colors.onAccent,
  },
};

// Readability scrim over the photo. Figma "Readability scrim": darker at the
// top (status bar, title) and bottom (navigation), lighter through the middle.
export const SCRIM =
  "linear-gradient(180deg, rgba(4, 12, 28, 0.55) 0%, rgba(4, 12, 28, 0.25) 35%, rgba(4, 12, 28, 0.35) 70%, rgba(4, 12, 28, 0.70) 100%)";

// Sky keys match the Figma photo layers ("Weather photography / partly" …).
// Each has a gradient sampled from that photo, used wherever the photo itself
// is unavailable.
export const SKY_GRADIENTS = {
  clearDay: ["#1B4F94", "#2A69B4", "#1E4E8E"],
  partly: ["#1A4785", "#2B5E9E", "#173B70"],
  overcast: ["#3D4A5A", "#56636F", "#2E3945"],
  lightRain: ["#2E3B4C", "#4A5868", "#1E2833"],
  heavyRain: ["#1F2A38", "#344354", "#141C26"],
  storm: ["#161D2C", "#2A3245", "#0D121C"],
  fog: ["#58626C", "#77818A", "#3E464F"],
  snow: ["#5E6E80", "#8392A3", "#46525F"],
  clearNight: ["#050B1C", "#101D3C", "#060C1C"],
  cloudyNight: ["#0C1422", "#1B283E", "#090F1A"],
  neutralDay: ["#25364C", "#34485F", "#1A2636"],
  neutralNight: ["#0A1426", "#13213A", "#070E1C"],
};

// Visual Crossing `icon` → sky key.
export const skyKeyFor = (icon) => {
  if (!icon) return "neutralNight";
  const night = icon.includes("night");
  if (icon.startsWith("thunder")) return "storm";
  if (icon.includes("snow") || icon === "sleet" || icon === "hail") return "snow";
  if (icon === "rain") return "heavyRain";
  if (icon.includes("rain") || icon.includes("showers")) return night ? "cloudyNight" : "lightRain";
  if (icon === "fog") return "fog";
  if (icon === "clear-day") return "clearDay";
  if (icon === "clear-night") return "clearNight";
  if (icon === "partly-cloudy-day") return "partly";
  if (icon === "partly-cloudy-night") return "cloudyNight";
  if (icon === "cloudy" || icon === "wind") return night ? "cloudyNight" : "overcast";
  return night ? "neutralNight" : "neutralDay";
};

// 4pt grid (`--space-*`).
export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, page: 24 };

// `--radius-*`.
export const radius = { sm: 12, md: 16, lg: 24, xl: 32, pill: 999 };

// Figma frames are 48dp for every icon button and hotspot.
export const MIN_TOUCH_TARGET = 48;

// Figma text styles. The design specifies DM Sans (UI) and Manrope
// (numerals). Neither is bundled — adding them needs expo-font in the native
// build — so the platform sans is used at the same sizes and weights.
export const text = {
  tempHero: { fontSize: 104, lineHeight: 108, fontWeight: "300", letterSpacing: -4 },
  tempLarge: { fontSize: 56, lineHeight: 60, fontWeight: "300", letterSpacing: -2 },
  tempMedium: { fontSize: 28, lineHeight: 34, fontWeight: "400", letterSpacing: -1 },
  title: { fontSize: 26, lineHeight: 32, fontWeight: "500", letterSpacing: -0.5 },
  displayTitle: { fontSize: 36, lineHeight: 42, fontWeight: "400", letterSpacing: -1 },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: "500" },
  numeral: { fontSize: 17, lineHeight: 24, fontWeight: "500" },
  body: { fontSize: 15, lineHeight: 22, fontWeight: "400" },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: "500" },
  label: { fontSize: 13, lineHeight: 18, fontWeight: "500" },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "400" },
  // Figma: 11px, letterSpacing 8% → 0.88.
  overline: { fontSize: 11, lineHeight: 16, fontWeight: "500", letterSpacing: 0.88, textTransform: "uppercase" },
};

// Legacy scale, still read by ErrorBoundary.
export const type = { title: 20, label: 14 };
export const lineHeight = { title: 26, label: 20 };
export const weight = { regular: "400", medium: "500", bold: "700" };

// Ceiling on OS font scaling, applied uniformly through <AppText>.
export const MAX_FONT_SCALE = 1.3;

const theme = {
  scheme: "dark",
  isDark: true,
  colors: { ...colors, ...palettes.dark },
  ripple: { color: "rgba(255, 255, 255, 0.14)", borderless: false },
};

// The V2 screens are always light-on-photo, whatever the OS appearance —
// the photo follows the city's day/night, not the device setting.
export const useTheme = () => theme;

// Components declare a module-level `makeStyles(theme)` factory and call this.
export const useThemedStyles = (factory) => useMemo(() => factory(theme), [factory]);
