import React from "react";
import { View, StyleSheet } from "react-native";
import { useSelector } from "react-redux";
import AppText from "./AppText";
import { GlassCard, IconBadge, SectionHeader } from "./Glass";
import Sunset from "./Sunset";
import { uvBand, visibilityBand, pressureTrend, rainAmount, round, formatMsInCity } from "./dateUtils";
import { colors, spacing, text } from "../theme";

// Figma "Metric / …" tile: badge + title, a large value with its unit, and one
// supporting line. Also used by Day detail.
export const MetricTile = ({ icon, title, value, unit, supporting }) => (
  <GlassCard
    style={styles.tile}
    accessible
    accessibilityLabel={`${title}: ${value ?? "unavailable"}${value != null && unit ? ` ${unit}` : ""}${
      supporting ? `. ${supporting}` : ""
    }`}
  >
    <View style={styles.tileHeader}>
      <IconBadge name={icon} />
      <AppText style={styles.tileTitle} numberOfLines={1}>
        {title}
      </AppText>
    </View>
    <View style={styles.valueRow}>
      <AppText style={styles.value}>{value ?? "—"}</AppText>
      {unit && value != null ? <AppText style={styles.unit}>{unit}</AppText> : null}
    </View>
    {supporting ? <AppText style={styles.supporting}>{supporting}</AppText> : null}
  </GlassCard>
);

// Figma "Conditions now": UV, visibility, pressure, rainfall, then the sun.
// Air quality is omitted — Visual Crossing's standard feed has no AQI.
const ConditionsNow = () => {
  const data = useSelector((state) => state.weather.data);
  const lastUpdated = useSelector((state) => state.weather.lastUpdated);
  const current = data?.currentConditions;
  const today = data?.days?.[0];
  if (!current) return null;

  const uv = round(current.uvindex);
  const visibility = typeof current.visibility === "number" ? current.visibility : null;
  const nowEpoch = Math.max(Date.now() / 1000, current.datetimeEpoch ?? 0);
  const hours = [...(today?.hours ?? []), ...(data.days?.[1]?.hours ?? [])];

  return (
    <View style={styles.section}>
      <SectionHeader title="Conditions now" meta={`Updated ${formatMsInCity(lastUpdated, data.tzoffset)}`} />
      <View style={styles.row}>
        <MetricTile icon="sun" title="UV index" value={uv} unit="of 11" supporting={uvBand(uv)} />
        <MetricTile
          icon="eye"
          title="Visibility"
          value={visibility == null ? null : Math.round(visibility)}
          unit="km"
          supporting={visibilityBand(visibility)}
        />
      </View>
      <View style={styles.row}>
        <MetricTile
          icon="gauge"
          title="Pressure"
          value={round(current.pressure)}
          unit="hPa"
          supporting={pressureTrend(hours, nowEpoch) || "Sea level"}
        />
        <MetricTile
          icon="droplet"
          title="Rainfall"
          value={rainAmount(today?.precip)}
          unit="mm"
          supporting="Expected today"
        />
      </View>
      <Sunset />
    </View>
  );
};

export default ConditionsNow;

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  row: { flexDirection: "row", gap: spacing.lg, alignItems: "stretch" },
  tile: { flex: 1, minHeight: 140, gap: spacing.md },
  tileHeader: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  tileTitle: { ...text.label, fontSize: 14, color: colors.textPrimary, flexShrink: 1 },
  valueRow: { flexDirection: "row", alignItems: "baseline", gap: spacing.xs, flexWrap: "wrap" },
  value: { ...text.tempMedium, color: colors.textPrimary },
  unit: { ...text.label, fontWeight: "400", color: colors.textSecondary },
  supporting: { ...text.caption, color: colors.textSecondary },
});
