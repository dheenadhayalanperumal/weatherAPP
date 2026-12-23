import React, { useCallback } from "react";
import { View, ScrollView, Pressable, Linking, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch } from "react-redux";
import AppText from "./AppText";
import Icon from "./Icon";
import ScreenHeader from "./ScreenHeader";
import { GlassCard, IconBadge, Divider } from "./Glass";
import { useAppDialog } from "./AppDialog";
import { useUnits, TEMP_OPTIONS, WIND_OPTIONS } from "./units";
import { setUnits } from "../reducers/weatherReducer";
import { colors, spacing, text } from "../theme";
import appConfig from "../app.json";

const Row = ({ icon, title, value, onPress, hint }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={`${title}, ${value}`}
    accessibilityHint={hint}
    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
  >
    <IconBadge name={icon} />
    <View style={styles.rowText}>
      <AppText style={styles.rowTitle}>{title}</AppText>
      <AppText style={styles.rowValue}>{value}</AppText>
    </View>
    <Icon name="chevronRight" size={18} color={colors.textSecondary} />
  </Pressable>
);

// Figma "S07 · Settings".
const SettingsScreen = ({ bottomInset }) => {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const { units } = useUnits();
  const { showDialog } = useAppDialog();

  const tempLabel = TEMP_OPTIONS.find((o) => o.value === units.temp)?.label;
  const windLabel = WIND_OPTIONS.find((o) => o.value === units.wind)?.label;

  const pickTemp = useCallback(
    () =>
      showDialog({
        title: "Temperature unit",
        cancelLabel: "Close",
        options: TEMP_OPTIONS.map((option) => ({
          label: option.label,
          selected: option.value === units.temp,
          onPress: () => dispatch(setUnits({ temp: option.value })),
        })),
      }),
    [dispatch, showDialog, units.temp]
  );
  const pickWind = useCallback(
    () =>
      showDialog({
        title: "Wind speed unit",
        cancelLabel: "Close",
        options: WIND_OPTIONS.map((option) => ({
          label: option.label,
          selected: option.value === units.wind,
          onPress: () => dispatch(setUnits({ wind: option.value })),
        })),
      }),
    [dispatch, showDialog, units.wind]
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScreenHeader title="Settings" subtitle="Make the forecast yours" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomInset }]}>
        <AppText style={styles.overline} accessibilityRole="header">
          Preferences
        </AppText>
        <GlassCard style={styles.card}>
          <Row
            icon="sun"
            title="Temperature"
            value={tempLabel}
            onPress={pickTemp}
            hint="Opens temperature unit choices"
          />
          <Divider />
          <Row
            icon="wind"
            title="Wind speed"
            value={windLabel}
            onPress={pickWind}
            hint="Opens wind speed unit choices"
          />
        </GlassCard>
        <AppText style={styles.note}>Preferences apply for this session.</AppText>

        <AppText style={styles.overline} accessibilityRole="header">
          Location & information
        </AppText>
        <GlassCard style={styles.card}>
          <Row
            icon="location"
            title="Location permission"
            value="While using the app · open system settings"
            onPress={() => Linking.openSettings().catch(() => {})}
          />
          <Divider />
          <Row
            icon="info"
            title="Weather data & attribution"
            value="Forecasts by Visual Crossing"
            hint="Opens weather data details"
            onPress={() =>
              showDialog({
                title: "Weather data",
                message:
                  "Forecasts, conditions and official alerts are provided by Visual Crossing. Alerts appear only where the provider carries them.",
              })
            }
          />
          <Divider />
          <Row
            icon="shield"
            title="About True Weather"
            value={`Version ${appConfig.expo.version}`}
            hint="Opens app details"
            onPress={() =>
              showDialog({
                title: "True Weather",
                message: `Version ${appConfig.expo.version}. Your location is used only to look up the weather and is never stored or shared.`,
              })
            }
          />
        </GlassCard>
      </ScrollView>
    </View>
  );
};

// Memoised: its props are stable, so tab switches do not re-render it.
export default React.memo(SettingsScreen);

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: spacing.page, paddingTop: spacing.md, gap: spacing.md },
  overline: { ...text.overline, color: colors.textSecondary, marginTop: spacing.md },
  card: { paddingVertical: spacing.xs },
  row: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm },
  pressed: { opacity: 0.6 },
  rowText: { flex: 1 },
  rowTitle: { ...text.bodyStrong, fontSize: 16, color: colors.textPrimary },
  rowValue: { ...text.caption, color: colors.textSecondary },
  note: { ...text.caption, color: colors.textSecondary },
});
