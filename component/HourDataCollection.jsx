import React, { useMemo, useCallback } from "react";
import { FlatList, View, StyleSheet } from "react-native";
import { useSelector } from "react-redux";
import HourData from "./HourData";
import AppText from "./AppText";
import { SectionHeader } from "./Glass";
import { useUnits } from "./units";
import { formatEpochTime, formatWeekdayShort, formatDayMonth, formatDayTitle, shortPlace } from "./dateUtils";
import { colors, spacing, text } from "../theme";

const HOURS_SHOWN = 24;
const ONE_HOUR = 3600;

// Rolling strip for Home: from the hour in progress ("Now"), across midnight
// with a date separator. Indexed by absolute epoch, never the device clock —
// searching Tokyo from London must not open on hours already past in Tokyo.
const buildRolling = (data, u) => {
  const days = data?.days;
  if (!Array.isArray(days) || !Array.isArray(days[0]?.hours)) return [];
  const tz = data.tzoffset;

  const hours = [];
  days.slice(0, 2).forEach((day, dayIndex) =>
    (day.hours ?? []).forEach((h) => hours.push({ ...h, dayIndex, dayDate: day.datetime }))
  );

  // The later of fetch time and the clock, so a forecast left open for hours
  // does not keep calling a past hour "Now".
  const nowEpoch = Math.max(Date.now() / 1000, data.currentConditions?.datetimeEpoch ?? 0);
  let start = hours.findIndex((h) => typeof h.datetimeEpoch === "number" && h.datetimeEpoch > nowEpoch - ONE_HOUR);
  if (start < 0) start = 0;
  const window = hours.slice(start, start + HOURS_SHOWN);

  const items = [];
  window.forEach((h, i) => {
    if (i > 0 && h.dayIndex !== window[i - 1].dayIndex) {
      items.push({
        kind: "day",
        key: `day-${h.dayDate}`,
        label: `${formatWeekdayShort(h.dayDate)} ${formatDayMonth(h.dayDate).split(" ")[0]}`,
        a11yLabel: formatDayTitle(h.dayDate),
      });
    }
    items.push(hourItem(h, h.tzoffset ?? tz, u, i === 0));
  });
  return items;
};

const hourItem = (h, tz, u, isNow) => ({
  kind: "hour",
  key: `h-${h.datetimeEpoch ?? h.datetime}`,
  time: formatEpochTime(h.datetimeEpoch, tz),
  temp: u.temp(h.temp),
  tempA11y: u.tempSpoken(h.temp),
  icon: h.icon,
  precip: h.precipprob,
  isNow,
});

// Figma "Hourly forecast". With `day` it lists that day's hours (Day detail);
// without, the next 24 hours from now (Home).
const HourDataCollection = ({ day }) => {
  const data = useSelector((state) => state.weather.data);
  const u = useUnits();

  const items = useMemo(() => {
    if (!day) return buildRolling(data, u);
    const tz = day.tzoffset ?? data?.tzoffset;
    return (day.hours ?? []).slice(0, HOURS_SHOWN).map((h) => hourItem(h, h.tzoffset ?? tz, u, false));
  }, [data, day, u]);

  // `key` belongs to FlatList's keyExtractor; React rejects it in a spread.
  const renderItem = useCallback(({ item: { key, ...props } }) => <HourData {...props} />, []);

  if (items.length === 0) return null;

  const place = shortPlace(data?.resolvedAddress || data?.address);
  const local = !place || place === "Current location";
  const hourItems = items.filter((i) => i.kind === "hour");
  const meta = day
    ? `${hourItems[0]?.time}–${hourItems[hourItems.length - 1]?.time} · ${hourItems.length} hours`
    : local
    ? "Local time"
    : `${place} time`;

  return (
    <View style={styles.section}>
      <SectionHeader title={day ? "Hourly forecast" : "Next 24 hours"} meta={meta} />
      {/* Bleeds to the screen edge like the Figma "Swipe forecast hours" row. */}
      <FlatList
        horizontal
        data={items}
        keyExtractor={(item) => item.key}
        renderItem={renderItem}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
        style={styles.strip}
      />
      {day && hourItems.length < 24 ? (
        <AppText style={styles.note}>
          Hours after {hourItems[hourItems.length - 1]?.time} haven’t been supplied yet.
        </AppText>
      ) : null}
    </View>
  );
};

export default HourDataCollection;

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  strip: { marginHorizontal: -spacing.page, flexGrow: 0 },
  list: { paddingHorizontal: spacing.page, gap: spacing.sm },
  note: { ...text.caption, color: colors.textSecondary },
});
