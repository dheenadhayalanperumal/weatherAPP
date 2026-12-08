import React, { useState, useCallback, useEffect, useRef } from "react";
import { View, Pressable, TextInput, ScrollView, Keyboard, BackHandler, AccessibilityInfo, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import AppText from "./AppText";
import Icon from "./Icon";
import ScreenHeader from "./ScreenHeader";
import SkyBackground from "./SkyBackground";
import { GlassCard, IconBadge, Divider } from "./Glass";
import { fetchWeatherData, fetchWeatherForCurrentLocation, openPlace } from "../actions/weatherActions";
import { shortPlace, placeRegion } from "./dateUtils";
import { colors, spacing, radius, text, MIN_TOUCH_TARGET, MAX_FONT_SCALE } from "../theme";

const ResultRow = ({ icon, title, subtitle, onPress, label, hint }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label ?? [title, subtitle].filter(Boolean).join(", ")}
    accessibilityHint={hint}
    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
  >
    <IconBadge name={icon} />
    <View style={styles.rowText}>
      <AppText style={styles.rowTitle} numberOfLines={1}>
        {title}
      </AppText>
      {subtitle ? (
        <AppText style={styles.rowSubtitle} numberOfLines={1}>
          {subtitle}
        </AppText>
      ) : null}
    </View>
    <Icon name="chevronRight" size={18} color={colors.textSecondary} />
  </Pressable>
);

// Figma "S03 · City search". Visual Crossing has no place-autocomplete
// endpoint, so the typed text is offered as one lookup, alongside "Use current
// location" and the saved places.
const SearchScreen = ({ visible, onClose, skyIcon }) => {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const places = useSelector((state) => state.weather.places);
  const [query, setQuery] = useState("");
  // Edge-to-edge (API 35+) no longer resizes the window for the keyboard, so
  // the list pads itself to keep its last rows reachable.
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => setKeyboardHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const inputRef = useRef(null);

  // Fresh field and keyboard on every open, and Android back closes search.
  useEffect(() => {
    if (!visible) return undefined;
    setQuery("");
    AccessibilityInfo.announceForAccessibility("Find a city");
    const id = setTimeout(() => inputRef.current?.focus(), 150);
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose(false);
      return true;
    });
    return () => {
      clearTimeout(id);
      sub.remove();
    };
  }, [visible, onClose]);

  const trimmed = query.trim();

  const search = useCallback(() => {
    if (!trimmed) return;
    Keyboard.dismiss();
    dispatch(fetchWeatherData(trimmed));
    onClose(true);
  }, [dispatch, onClose, trimmed]);

  const handleUseLocation = useCallback(() => {
    Keyboard.dismiss();
    dispatch(fetchWeatherForCurrentLocation());
    onClose(true);
  }, [dispatch, onClose]);

  const handleOpenPlace = useCallback(
    (place) => {
      Keyboard.dismiss();
      dispatch(openPlace(place));
      onClose(true);
    },
    [dispatch, onClose]
  );

  return (
    // Rendered over Home rather than in a native Modal: on some Android skins
    // (MIUI) the keyboard never opens for a field inside a Modal window.
    visible ? (
      <View style={[StyleSheet.absoluteFill, styles.screen]} accessibilityViewIsModal>
        <SkyBackground icon={skyIcon} />
        <View style={{ paddingTop: insets.top }}>
          <ScreenHeader title="Find a city" subtitle="Explore weather anywhere" onBack={() => onClose(false)} />
          <View style={styles.fieldWrap}>
            <View style={styles.field}>
              <Icon name="search" size={20} color={colors.textPrimary} />
              <TextInput
                ref={inputRef}
                style={styles.input}
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={search}
                placeholder="City, region or country"
                placeholderTextColor={colors.textTertiary}
                returnKeyType="search"
                autoCapitalize="words"
                autoCorrect={false}
                textContentType="addressCity"
                autoComplete="postal-address-locality"
                accessibilityLabel="City, region or country"
                selectionColor={colors.accent}
                cursorColor={colors.accent}
                maxFontSizeMultiplier={MAX_FONT_SCALE}
              />
              {query.length > 0 ? (
                <Pressable
                  onPress={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  style={({ pressed }) => [styles.clear, pressed && styles.pressed]}
                >
                  <Icon name="close" size={18} color={colors.textPrimary} />
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, keyboardHeight) + spacing.xxl }]}
        >
          <GlassCard style={styles.list}>
            <ResultRow
              icon="location"
              title="Use current location"
              subtitle="Asks for location permission"
              hint="Shows the weather where you are now"
              onPress={handleUseLocation}
            />
          </GlassCard>

          {trimmed ? (
            <>
              <AppText style={styles.overline} accessibilityRole="header">
                Search
              </AppText>
              <GlassCard style={styles.list}>
                <ResultRow
                  icon="pin"
                  title={trimmed}
                  subtitle="Look up this place"
                  label={`Look up ${trimmed}`}
                  onPress={search}
                />
              </GlassCard>
            </>
          ) : null}

          {places.length > 0 ? (
            <>
              <AppText style={styles.overline} accessibilityRole="header">
                Your places
              </AppText>
              <GlassCard style={styles.list}>
                {places.map((p, i) => (
                  <View key={p.address}>
                    {i > 0 ? <Divider /> : null}
                    <ResultRow
                      icon="pin"
                      title={shortPlace(p.address)}
                      subtitle={placeRegion(p.address)}
                      onPress={() => handleOpenPlace(p)}
                    />
                  </View>
                ))}
              </GlassCard>
            </>
          ) : null}

          <AppText style={styles.note}>
            Add the region or country to tell places with the same name apart — for example “Paris, Texas”.
          </AppText>
        </ScrollView>
      </View>
    ) : null
  );
};

export default SearchScreen;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  fieldWrap: { paddingHorizontal: spacing.page, paddingTop: spacing.md },
  field: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingStart: spacing.lg + 2,
    paddingEnd: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassStroke,
  },
  input: { flex: 1, ...text.body, fontSize: 16, color: colors.textPrimary, paddingVertical: spacing.sm },
  clear: { width: MIN_TOUCH_TARGET, height: MIN_TOUCH_TARGET, alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: spacing.page, paddingTop: spacing.xl, gap: spacing.md },
  overline: { ...text.overline, color: colors.textSecondary, marginTop: spacing.sm },
  list: { paddingVertical: spacing.xs },
  row: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: spacing.md },
  pressed: { opacity: 0.6 },
  rowText: { flex: 1 },
  rowTitle: { ...text.bodyStrong, color: colors.textPrimary },
  rowSubtitle: { ...text.caption, color: colors.textSecondary },
  note: { ...text.caption, color: colors.textSecondary, marginTop: spacing.sm },
});
