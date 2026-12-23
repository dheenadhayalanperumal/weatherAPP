import React from "react";
import { View, Pressable, ActivityIndicator, StyleSheet } from "react-native";
import { useSelector, useDispatch } from "react-redux";
import AppText from "./AppText";
import Icon from "./Icon";
import { GlassCard, GlassIconButton } from "./Glass";
import { useAppDialog } from "./AppDialog";
import WeatherIcon from "./WeatherIcon";
import { useUnits } from "./units";
import { toggleSavedPlace } from "../reducers/weatherReducer";
import { formatCityDate, formatMsInCity, shortPlace, placeRegion } from "./dateUtils";
import { colors, spacing, radius, text, MIN_TOUCH_TARGET } from "../theme";

const samePlace = (a, b) => typeof a === "string" && typeof b === "string" && a.toLowerCase() === b.toLowerCase();

// Figma S02 top: "Location and actions", "Current conditions" and
// "Alert status".
const MAX_SAVED_PLACES = 10;

const CurrentWeather = ({ onRefresh, onOpenSearch, onOpenAlert, onOpenPlaces }) => {
  const dispatch = useDispatch();
  const data = useSelector((state) => state.weather.data);
  const loading = useSelector((state) => state.weather.loading);
  const locating = useSelector((state) => state.weather.locating);
  const lastUpdated = useSelector((state) => state.weather.lastUpdated);
  const dataLabel = useSelector((state) => state.weather.dataLabel);
  const places = useSelector((state) => state.weather.places);
  const u = useUnits();
  const { showDialog } = useAppDialog();

  const current = data?.currentConditions;
  if (!current) return null;

  const today = data.days?.[0];
  const tz = data.tzoffset;
  const place = data.resolvedAddress || data.address || "";
  const name = shortPlace(place);
  const region = placeRegion(place);
  const isHere = dataLabel === "your location";
  const saved = places.some((p) => samePlace(p.address, place));
  const busy = loading || locating;
  const alerts = Array.isArray(data.alerts) ? data.alerts : [];
  const updated = formatMsInCity(lastUpdated, tz);

  return (
    <View style={styles.container}>
      {/* Location and actions */}
      <View style={styles.topRow}>
        <Pressable
          onPress={onOpenSearch}
          accessibilityRole="button"
          accessibilityLabel={`${isHere ? "Your location" : place}. Find another city`}
          style={({ pressed }) => [styles.place, pressed && styles.pressed]}
        >
          <View style={styles.nameRow}>
            {isHere ? <Icon name="location" size={20} color={colors.textPrimary} /> : null}
            <AppText style={styles.name} numberOfLines={1}>
              {name}
            </AppText>
          </View>
          {region ? (
            <AppText style={styles.region} numberOfLines={1}>
              {region}
            </AppText>
          ) : null}
        </Pressable>
        <View style={styles.actions}>
          <GlassIconButton
            icon="bookmark"
            filled={saved}
            label="Save to your places"
            toggled={saved}
            onPress={() => {
              if (!saved && places.length >= MAX_SAVED_PLACES) {
                showDialog({
                  title: "Your places are full",
                  message: "Remove a city from Your places to save this one.",
                  cancelLabel: "Not now",
                  options: onOpenPlaces
                    ? [
                        {
                          label: "Manage your places",
                          onPress: onOpenPlaces,
                        },
                      ]
                    : undefined,
                });
                return;
              }
              dispatch(toggleSavedPlace());
            }}
          />
          <GlassIconButton label="Refresh weather" onPress={onRefresh} disabled={busy}>
            {busy ? (
              <ActivityIndicator size="small" color={colors.textPrimary} />
            ) : (
              <Icon name="refresh" size={22} color={colors.textPrimary} />
            )}
          </GlassIconButton>
        </View>
      </View>

      <AppText style={styles.dateLine}>
        {formatCityDate(tz, Math.max(Date.now(), lastUpdated ?? 0))} · Updated {updated}
      </AppText>

      {/* Current conditions */}
      <View style={styles.conditions}>
        <View
          style={styles.tempBlock}
          accessible
          accessibilityLabel={`${u.tempSpoken(current.temp)}, feels like ${u.tempSpoken(current.feelslike)}`}
        >
          <View style={styles.tempRow}>
            <AppText style={styles.temp} maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit>
              {u.tempValue(current.temp) == null ? "—" : `${u.tempValue(current.temp)}°`}
            </AppText>
            {u.tempValue(current.temp) != null ? (
              <AppText style={styles.tempUnit} maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit>
                {u.tempUnitLetter}
              </AppText>
            ) : null}
          </View>
          <AppText style={styles.feels}>Feels like {u.temp(current.feelslike)}</AppText>
        </View>

        <GlassCard
          style={styles.conditionCard}
          accessible
          accessibilityLabel={`${current.conditions}${
            today ? `, high ${u.tempSpoken(today.tempmax)}, low ${u.tempSpoken(today.tempmin)}` : ""
          }`}
        >
          <WeatherIcon icon={current.icon} style={styles.conditionIcon} />
          <AppText style={styles.conditionText} numberOfLines={2}>
            {current.conditions}
          </AppText>
          {today ? (
            <View style={styles.chips}>
              <View style={styles.chip}>
                <AppText style={styles.chipText}>↑ {u.temp(today.tempmax)}</AppText>
              </View>
              <View style={styles.chip}>
                <AppText style={styles.chipText}>↓ {u.temp(today.tempmin)}</AppText>
              </View>
            </View>
          ) : null}
        </GlassCard>
      </View>

      {/* Alert status. Visual Crossing only carries official alerts for some
          regions, so the "none" line says what was checked rather than
          promising the area is clear. */}
      {alerts.length > 0 ? (
        <Pressable
          onPress={() => onOpenAlert(0)}
          accessibilityRole="button"
          accessibilityLabel={`Weather alert: ${alerts[0].event || alerts[0].headline || "Official warning"}${
            alerts.length > 1 ? `, and ${alerts.length - 1} more` : ""
          }`}
          accessibilityHint="Opens the alert details"
          style={({ pressed }) => [styles.alert, pressed && styles.pressed]}
        >
          <Icon name="alert" size={18} color={colors.warning} />
          <AppText style={styles.alertText} numberOfLines={1}>
            {alerts[0].event || alerts[0].headline || "Weather alert"}
            {alerts.length > 1 ? ` · +${alerts.length - 1} more` : ""}
          </AppText>
          <Icon name="chevronRight" size={16} color={colors.warning} />
        </Pressable>
      ) : (
        <View style={styles.status} accessible>
          <Icon name="shield" size={16} color={colors.textSecondary} />
          <AppText style={styles.statusText}>No alerts from the provider · checked {updated}</AppText>
        </View>
      )}
    </View>
  );
};

export default CurrentWeather;

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing.page, gap: spacing.lg },
  topRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, paddingTop: spacing.lg },
  place: { flex: 1, minHeight: 48, justifyContent: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs + 2 },
  name: { ...text.title, color: colors.textPrimary, flexShrink: 1 },
  region: { ...text.caption, color: colors.textSecondary },
  actions: { flexDirection: "row", gap: spacing.md },
  pressed: { opacity: 0.7 },
  dateLine: { ...text.label, fontWeight: "400", color: colors.textSecondary, marginTop: spacing.sm },
  conditions: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, marginTop: -spacing.xs },
  tempBlock: { flex: 1 },
  tempRow: { flexDirection: "row", alignItems: "flex-start", flexShrink: 1 },
  temp: { ...text.tempHero, color: colors.textPrimary, flexShrink: 1 },
  tempUnit: {
    ...text.tempMedium,
    color: colors.textPrimary,
    marginTop: spacing.md,
    marginLeft: spacing.xs,
    flexShrink: 1,
  },
  feels: { ...text.body, color: colors.textSecondary, marginTop: spacing.sm },
  conditionCard: { minWidth: 132, maxWidth: "45%", gap: spacing.sm, padding: spacing.md },
  conditionIcon: { width: 28, height: 28, resizeMode: "contain" },
  conditionText: { ...text.label, color: colors.textPrimary },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs + 2 },
  chip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.glassFillStrong,
  },
  chipText: { ...text.caption, fontWeight: "500", color: colors.textPrimary },
  status: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  statusText: { ...text.caption, color: colors.textSecondary, flexShrink: 1 },
  alert: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.warningFill,
    borderWidth: 1,
    borderColor: "rgba(255, 200, 97, 0.35)",
  },
  alertText: { ...text.label, color: colors.warning, flex: 1 },
});
