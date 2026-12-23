import React from "react";
import { View, StyleSheet } from "react-native";
import AppText from "./AppText";
import WeatherIcon from "./WeatherIcon";
import { colors, spacing, radius, text } from "../theme";

// One pill of the hourly strip (Figma "Hour 17:00", 64 × 132, radius 32), or
// the "Date separator" between days. Temperatures arrive pre-formatted so the
// strip follows the chosen unit.
const HourData = ({ kind = "hour", time, temp, tempA11y, icon, precip, isNow, label, a11yLabel }) => {
  if (kind === "day") {
    return (
      <View style={styles.separator} accessible accessibilityLabel={a11yLabel ?? label}>
        <View style={styles.rule} />
        <AppText style={styles.sepText} numberOfLines={1} maxFontSizeMultiplier={1}>
          {label}
        </AppText>
        <View style={styles.rule} />
      </View>
    );
  }

  const hasPrecip = typeof precip === "number";
  return (
    <View
      style={[styles.pill, isNow && styles.now]}
      accessible
      accessibilityLabel={`${isNow ? "Now" : time}, ${tempA11y}${
        hasPrecip ? `, ${Math.round(precip)} percent chance of rain` : ""
      }`}
    >
      <AppText style={styles.time} numberOfLines={1}>
        {isNow ? "Now" : time}
      </AppText>
      <WeatherIcon icon={icon} style={styles.icon} />
      <AppText style={styles.temp} numberOfLines={1} adjustsFontSizeToFit>
        {temp}
      </AppText>
      <AppText style={styles.precip}>{hasPrecip ? `${Math.round(precip)}%` : " "}</AppText>
    </View>
  );
};

export default React.memo(HourData);

const styles = StyleSheet.create({
  pill: {
    width: 76,
    minHeight: 132,
    borderRadius: radius.xl,
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.lg,
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassStroke,
  },
  now: { backgroundColor: colors.glassFillStrong, borderColor: "rgba(255, 255, 255, 0.32)" },
  time: { ...text.caption, color: colors.textSecondary },
  icon: { width: 26, height: 26, resizeMode: "contain" },
  temp: { ...text.numeral, color: colors.textPrimary, fontVariant: ["tabular-nums"] },
  precip: { ...text.caption, color: colors.rain },
  separator: { width: 32, alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm },
  rule: { flex: 1, width: 1, backgroundColor: colors.glassDivider },
  sepText: {
    ...text.overline,
    color: colors.accent,
    width: 80,
    textAlign: "center",
    transform: [{ rotate: "-90deg" }],
    marginVertical: 30,
  },
});
