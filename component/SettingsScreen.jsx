import React, { useCallback } from "react";
import { View, ScrollView, Pressable, Alert, Linking, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch } from "react-redux";
import AppText from "./AppText";
import Icon from "./Icon";
import ScreenHeader from "./ScreenHeader";
import { GlassCard, IconBadge, Divider } from "./Glass";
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

// A native chooser stands in for the Figma bottom sheet (S07a): it is fully
// accessible and keyboard/TalkBack friendly with no extra dependency.
const choose = (title, options, current, onPick) =>
  Alert.alert(
    title,
    undefined,
    [
      // Android shows at most three buttons, so there is no Cancel: tapping
      // outside dismisses. The current choice is named in words for TalkBack.
      ...options.map((o) => ({
        text: o.value === current ? `${o.label} (current)` : o.label,
        onPress: () => onPick(o.value),
      })),
    ],
    { cancelable: true }
  );

// Figma "S07 · Settings".
const SettingsScreen = ({ bottomInset, onOpenWidgets }) => {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const { units } = useUnits();

  const tempLabel = TEMP_OPTIONS.find((o) => o.value === units.temp)?.label;
  const windLabel = WIND_OPTIONS.find((o) => o.value === units.wind)?.label;

  const pickTemp = useCallback(
    () => choose("Temperature", TEMP_OPTIONS, units.temp, (temp) => dispatch(setUnits({ temp }))),
    [dispatch, units.temp]
  );
  const pickWind = useCallback(
    () => choose("Wind speed", WIND_OPTIONS, units.wind, (wind) => dispatch(setUnits({ wind }))),
    [dispatch, units.wind]
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScreenHeader title="Settings" subtitle="Make the forecast yours" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomInset }]}>
        <AppText style={styles.overline} accessibilityRole="header">
          Preferences
        </AppText>
        <GlassCard style={styles.card}>
          <Row icon="sun" title="Temperature" value={tempLabel} onPress={pickTemp} />
          <Divider />
          <Row icon="wind" title="Wind speed" value={windLabel} onPress={pickWind} />
        </GlassCard>
        <AppText style={styles.note}>Preferences apply for this session.</AppText>

        <AppText style={styles.overline} accessibilityRole="header">
          Home screen
        </AppText>
        <GlassCard style={styles.card}>
          <Row
            icon="home"
            title="Weather widgets"
            value="Compact & Extended · preview & add"
            onPress={onOpenWidgets}
          />
        </GlassCard>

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
            onPress={() =>
              Alert.alert(
                "Weather data",
                "Forecasts, conditions and official alerts are provided by Visual Crossing. Alerts appear only where the provider carries them."
              )
            }
          />
          <Divider />
          <Row
            icon="shield"
            title="About True Weather"
            value={`Version ${appConfig.expo.version}`}
            onPress={() =>
              Alert.alert(
                "True Weather",
                `Version ${appConfig.expo.version}. Your location is used only to look up the weather and is never stored or shared.`
              )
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
