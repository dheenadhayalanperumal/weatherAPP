import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Modal, ScrollView, AccessibilityInfo, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector, useDispatch } from "react-redux";
import AppText from "./AppText";
import ScreenHeader from "./ScreenHeader";
import SkyBackground from "./SkyBackground";
import HourDataCollection from "./HourDataCollection";
import Sunset from "./Sunset";
import { TopFade, GlassCard } from "./Glass";
import WeatherIcon from "./WeatherIcon";
import { MetricTile } from "./ConditionsNow";
import { useUnits } from "./units";
import { clearSelectedDay } from "../reducers/weatherReducer";
import { formatDayTitle, formatDayMonth, shortPlace, placeRegion, rainAmount, round } from "./dateUtils";
import { colors, spacing, text } from "../theme";

// Figma "S05 · Daily detail".
const DayDetail = () => {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const u = useUnits();
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduceMotion)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => sub.remove();
  }, []);

  const days = useSelector((state) => state.weather.data?.days);
  const index = useSelector((state) => state.weather.selectedDay);
  const place = useSelector((state) => state.weather.data?.resolvedAddress ?? state.weather.data?.address);

  const close = useCallback(() => dispatch(clearSelectedDay()), [dispatch]);

  const current = index != null && Array.isArray(days) ? days[index] : null;
  // Holds the last day shown so the slide-out animation has content, rather
  // than collapsing to an empty window as it closes.
  const lastDay = useRef(null);
  if (current) lastDay.current = current;
  const day = current ?? lastDay.current;

  const name = shortPlace(place);
  const region = placeRegion(place);
  const subtitle = [name, region.split(", ").pop()].filter(Boolean).join(" · ");

  useEffect(() => {
    if (current == null || !day) return undefined;
    AccessibilityInfo.announceForAccessibility(
      [formatDayTitle(day.datetime), subtitle].filter(Boolean).join(". ")
    );
    return undefined;
  }, [current, day, subtitle]);

  return (
    <Modal
      visible={current != null}
      animationType={reduceMotion ? "none" : "slide"}
      onRequestClose={close}
      statusBarTranslucent
      navigationBarTranslucent
    >
      {day ? (
        <View style={styles.screen} accessibilityViewIsModal>
          <SkyBackground icon={day.icon} />
          <ScrollView contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + spacing.xxxl }}>
            <ScreenHeader title={formatDayTitle(day.datetime)} subtitle={subtitle} onBack={close} />

            <View style={styles.content}>
              {/* Daily outlook */}
              <GlassCard
                style={styles.outlook}
                accessible
                accessibilityLabel={`${day.conditions}. High ${u.tempSpoken(day.tempmax)}, low ${u.tempSpoken(day.tempmin)}`}
              >
                <View style={styles.outlookHead}>
                  <View style={styles.badge}>
                    <WeatherIcon icon={day.icon} style={styles.badgeIcon} />
                  </View>
                  <View style={styles.outlookText}>
                    <AppText style={styles.condition} numberOfLines={2}>
                      {day.conditions}
                    </AppText>
                    <AppText style={styles.caption}>High / low · {u.tempUnitLabel}</AppText>
                  </View>
                </View>
                <View style={styles.range}>
                  <AppText style={styles.high} maxFontSizeMultiplier={1}>
                    {u.temp(day.tempmax)}
                  </AppText>
                  <AppText style={styles.low} maxFontSizeMultiplier={1}>
                    / {u.temp(day.tempmin)}
                  </AppText>
                </View>
                {day.description ? <AppText style={styles.description}>{day.description}</AppText> : null}
              </GlassCard>

              {/* Precipitation details */}
              <View style={styles.row}>
                <MetricTile
                  icon="droplet"
                  title="Rain chance"
                  value={round(day.precipprob)}
                  unit="%"
                  supporting="Daily probability"
                />
                <MetricTile
                  icon="droplet"
                  title="Rainfall"
                  value={rainAmount(day.precip)}
                  unit="mm"
                  supporting="24-hour total"
                />
              </View>
              <AppText style={styles.caption}>
                Rainfall period: {formatDayMonth(day.datetime)}, 00:00–23:59
                {name && name !== "Current location" ? ` ${name} time` : " local time"}
              </AppText>

              <HourDataCollection day={day} />
              <Sunset day={day} />
            </View>
          </ScrollView>
          <TopFade height={insets.top + spacing.lg} />
        </View>
      ) : null}
    </Modal>
  );
};

export default DayDetail;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: spacing.page, paddingTop: spacing.lg, gap: spacing.xl },
  outlook: { padding: spacing.xl, gap: spacing.lg },
  outlookHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  outlookText: { flex: 1 },
  badge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.glassInset,
    borderWidth: 1,
    borderColor: colors.glassDivider,
  },
  badgeIcon: { width: 28, height: 28, resizeMode: "contain" },
  condition: { ...text.heading, color: colors.textPrimary },
  caption: { ...text.caption, color: colors.textSecondary },
  range: { flexDirection: "row", alignItems: "baseline", gap: spacing.sm },
  high: { ...text.tempLarge, color: colors.textPrimary },
  low: { ...text.tempMedium, color: colors.textSecondary },
  description: { ...text.body, color: colors.textSecondary },
  row: { flexDirection: "row", gap: spacing.lg, alignItems: "stretch" },
});
