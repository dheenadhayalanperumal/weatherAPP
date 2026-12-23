import React, { useCallback } from "react";
import { View, Pressable, StyleSheet } from "react-native";
import { useSelector, useDispatch } from "react-redux";
import AppText from "./AppText";
import { GlassCard, SectionHeader, Divider } from "./Glass";
import WeatherIcon from "./WeatherIcon";
import { useUnits } from "./units";
import { selectDay } from "../reducers/weatherReducer";
import { formatWeekdayShort, formatDayMonth, formatDayTitle } from "./dateUtils";
import { colors, spacing, radius, text } from "../theme";

const DAYS_SHOWN = 10;

// Figma "10 day forecast": day/date · icon · rain % · low · range · high.
// Each row ("Open 15 Nov") opens Day detail.
const WeeklyData = () => {
  const days = useSelector((state) => state.weather.data?.days);
  const dispatch = useDispatch();
  const u = useUnits();
  const openDay = useCallback((index) => dispatch(selectDay(index)), [dispatch]);

  if (!Array.isArray(days) || days.length === 0) return null;
  const shown = days.slice(0, DAYS_SHOWN);

  // One shared scale so every bar sits on the same axis.
  const lows = shown.map((d) => d.tempmin).filter((v) => typeof v === "number");
  const highs = shown.map((d) => d.tempmax).filter((v) => typeof v === "number");
  const min = Math.min(...lows);
  const span = Math.max(Math.max(...highs) - min, 1);
  const pct = (v) => Math.max(0, Math.min(100, ((v - min) / span) * 100));

  return (
    <View style={styles.section}>
      <SectionHeader title={`${shown.length}-day forecast`} meta={`Low – high · ${u.tempUnit}`} />
      <GlassCard style={styles.card}>
        {shown.map((day, index) => {
          const rain = typeof day.precipprob === "number" ? Math.round(day.precipprob) : null;
          const hasRange = typeof day.tempmin === "number" && typeof day.tempmax === "number";
          return (
            <View key={day.datetime ?? index}>
              {index > 0 ? <Divider /> : null}
              <Pressable
                onPress={() => openDay(index)}
                accessibilityRole="button"
                accessibilityLabel={`${index === 0 ? "Today" : formatDayTitle(day.datetime)}: ${day.conditions ?? ""}, low ${u.tempSpoken(
                  day.tempmin
                )}, high ${u.tempSpoken(day.tempmax)}${rain != null ? `, ${rain} percent chance of rain` : ""}`}
                accessibilityHint="Opens the forecast for this day"
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <View style={styles.dayCol}>
                  <AppText style={styles.day} numberOfLines={1}>
                    {index === 0 ? "Today" : formatWeekdayShort(day.datetime)}
                  </AppText>
                  <AppText style={styles.date}>{formatDayMonth(day.datetime)}</AppText>
                </View>
                <WeatherIcon icon={day.icon} style={styles.icon} />
                <AppText style={styles.rain}>{rain != null ? `${rain}%` : ""}</AppText>
                <AppText style={styles.low} numberOfLines={1} adjustsFontSizeToFit>
                  {u.temp(day.tempmin)}
                </AppText>
                <View style={styles.track}>
                  {hasRange ? (
                    <View
                      style={[
                        styles.fill,
                        { left: `${pct(day.tempmin)}%`, right: `${100 - pct(day.tempmax)}%` },
                      ]}
                    />
                  ) : null}
                </View>
                <AppText style={styles.high} numberOfLines={1} adjustsFontSizeToFit>
                  {u.temp(day.tempmax)}
                </AppText>
              </Pressable>
            </View>
          );
        })}
      </GlassCard>
    </View>
  );
};

export default WeeklyData;

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  card: { paddingVertical: spacing.xs },
  row: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: spacing.xs },
  pressed: { opacity: 0.6 },
  dayCol: { minWidth: 48, flexShrink: 0 },
  day: { ...text.label, fontSize: 14, color: colors.textPrimary },
  date: { ...text.caption, fontSize: 11, lineHeight: 14, color: colors.textSecondary },
  icon: { width: 24, height: 24, resizeMode: "contain", marginStart: spacing.xs },
  rain: { ...text.caption, color: colors.rain, minWidth: 32, fontVariant: ["tabular-nums"], flexShrink: 0 },
  low: {
    ...text.body,
    color: colors.textSecondary,
    minWidth: 50,
    textAlign: "right",
    fontVariant: ["tabular-nums"],
    flexShrink: 0,
  },
  high: {
    ...text.numeral,
    color: colors.textPrimary,
    minWidth: 52,
    textAlign: "right",
    fontVariant: ["tabular-nums"],
    flexShrink: 0,
  },
  track: {
    flex: 1,
    minWidth: 56,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.glassStroke,
    marginHorizontal: spacing.xxs,
  },
  fill: { position: "absolute", top: 0, bottom: 0, borderRadius: radius.pill, backgroundColor: "rgba(255, 255, 255, 0.88)" },
});
