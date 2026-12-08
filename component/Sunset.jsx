import React from "react";
import { View, StyleSheet } from "react-native";
import { useSelector } from "react-redux";
import AppText from "./AppText";
import { GlassCard, IconBadge } from "./Glass";
import { formatEpochTime, formatClockString, formatDuration } from "./dateUtils";
import { colors, spacing, text } from "../theme";

// Figma "Sun": sunrise left, sunset right, daylight length beneath.
const Sunset = ({ day }) => {
  const data = useSelector((state) => state.weather.data);
  const target = day ?? data?.days?.[0];
  if (!target) return null;

  // Per-day offset, so days after a daylight-saving change stay correct.
  const tz = target.tzoffset ?? data?.tzoffset;
  const rise = target.sunriseEpoch;
  const set = target.sunsetEpoch;
  const sunrise = typeof rise === "number" ? formatEpochTime(rise, tz) : formatClockString(target.sunrise);
  const sunset = typeof set === "number" ? formatEpochTime(set, tz) : formatClockString(target.sunset);
  const daylight =
    typeof rise === "number" && typeof set === "number" && set > rise ? formatDuration(set - rise) : "";

  return (
    <GlassCard
      style={styles.card}
      accessible
      accessibilityLabel={`Sunrise ${sunrise}, sunset ${sunset}${daylight ? `, ${daylight} of daylight` : ""}`}
    >
      <View style={styles.row}>
        <View style={styles.side}>
          <IconBadge name="sunrise" />
          <View>
            <AppText style={styles.time}>{sunrise}</AppText>
            <AppText style={styles.label}>Sunrise</AppText>
          </View>
        </View>
        <View style={[styles.side, styles.end]}>
          <View style={styles.endText}>
            <AppText style={styles.time}>{sunset}</AppText>
            <AppText style={styles.label}>Sunset</AppText>
          </View>
          <IconBadge name="sunset" />
        </View>
      </View>
      {daylight ? (
        <AppText style={styles.daylight}>
          {daylight} of daylight{day ? "" : " today"}
        </AppText>
      ) : null}
    </GlassCard>
  );
};

export default Sunset;

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  row: { flexDirection: "row", justifyContent: "space-between" },
  side: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  end: { justifyContent: "flex-end" },
  endText: { alignItems: "flex-end" },
  time: { ...text.numeral, color: colors.textPrimary },
  label: { ...text.caption, color: colors.textSecondary },
  daylight: { ...text.caption, color: colors.textSecondary },
});
