import React, { useCallback } from "react";
import { View, ScrollView, Pressable, Image, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import AppText from "./AppText";
import Icon from "./Icon";
import ScreenHeader from "./ScreenHeader";
import StateView from "./StateView";
import { GlassIconButton } from "./Glass";
import { useAppDialog } from "./AppDialog";
import WeatherIcon from "./WeatherIcon";
import skyPhotos from "./skyPhotos";
import { useUnits } from "./units";
import { openPlace } from "../actions/weatherActions";
import { removePlace } from "../reducers/weatherReducer";
import { shortPlace, placeRegion, formatMsInCity } from "./dateUtils";
import { colors, spacing, radius, text, SKY_GRADIENTS, skyKeyFor, MIN_TOUCH_TARGET } from "../theme";

const MAX_PLACES = 10;

const minutesAgo = (ms) => {
  if (typeof ms !== "number") return "";
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  return m < 1 ? "updated just now" : m < 60 ? `updated ${m} min ago` : `updated ${Math.round(m / 60)} h ago`;
};

// Keeps the card's white text legible over bright skies (clear day, fog):
// darkest under the name and temperature, lighter through the middle.
const CARD_SCRIM =
  "linear-gradient(180deg, rgba(5, 12, 24, 0.45) 0%, rgba(5, 12, 24, 0.15) 50%, rgba(5, 12, 24, 0.5) 100%)";

// One saved place: the sky photo for its weather, name, temperature and a
// glance line. The gradient under the photo shows if no photo is bundled.
const PlaceCard = ({ place, isCurrent, onOpen, onMore, onRemove }) => {
  const u = useUnits();
  const s = place.snapshot ?? {};
  const skyKey = skyKeyFor(s.icon);
  const [top, mid] = SKY_GRADIENTS[skyKey] ?? SKY_GRADIENTS.neutralNight;
  const photo = skyPhotos[skyKey];
  const name = shortPlace(place.address);
  const glance = [s.conditions, `H ${u.temp(s.tempmax)} L ${u.temp(s.tempmin)}`].filter(Boolean).join(" · ");

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: mid,
          experimental_backgroundImage: `linear-gradient(135deg, ${top} 0%, ${mid} 100%)`,
        },
      ]}
    >
      {photo ? (
        <Image source={photo} style={StyleSheet.absoluteFill} resizeMode="cover" fadeDuration={0} />
      ) : null}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { experimental_backgroundImage: CARD_SCRIM }]} />
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${place.address}, ${u.tempSpoken(s.temp)}, ${glance}${isCurrent ? ", showing now" : ""}`}
        accessibilityHint="Shows this place's weather. Use the remove action to confirm before deleting."
        accessibilityActions={[{ name: "remove", label: "Remove from Your places" }]}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === "remove" && onRemove()}
        style={({ pressed }) => [styles.cardBody, pressed && styles.pressed]}
      >
        <View style={styles.cardTop}>
          <View style={styles.cardText}>
            <AppText style={styles.cardName} numberOfLines={1}>
              {name}
            </AppText>
            <AppText style={styles.cardRegion} numberOfLines={1}>
              {placeRegion(place.address)}
            </AppText>
          </View>
          <AppText style={styles.cardTemp} maxFontSizeMultiplier={1}>
            {u.temp(s.temp)}
          </AppText>
        </View>
        <View style={styles.cardText}>
          <View style={styles.glanceRow}>
            {s.icon ? <WeatherIcon icon={s.icon} style={styles.glanceIcon} /> : null}
            <AppText style={styles.glance} numberOfLines={1}>
              {glance}
            </AppText>
          </View>
          <AppText style={styles.meta} numberOfLines={1}>
            {[isCurrent ? "Showing now" : null, `${formatMsInCity(s.updated, s.tzoffset)} local`, minutesAgo(s.updated)]
              .filter(Boolean)
              .join(" · ")}
          </AppText>
        </View>
      </Pressable>
      <Pressable
        onPress={onMore}
        accessibilityRole="button"
        accessibilityLabel={`More options for ${name}`}
        accessibilityHint="Opens options for this place"
        style={({ pressed }) => [styles.more, pressed && styles.pressed]}
      >
        <Icon name="more" size={20} color={colors.textPrimary} />
      </Pressable>
    </View>
  );
};

// Figma "S04 · Saved locations".
const PlacesScreen = ({ onOpenSearch, onShowHome, bottomInset }) => {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const places = useSelector((state) => state.weather.places);
  const current = useSelector((state) => state.weather.data?.resolvedAddress);
  const { showDialog } = useAppDialog();

  const open = useCallback(
    (place) => {
      dispatch(openPlace(place));
      onShowHome();
    },
    [dispatch, onShowHome]
  );

  const more = useCallback(
    (place) =>
      showDialog({
        title: shortPlace(place.address),
        message: placeRegion(place.address) || undefined,
        cancelLabel: "Cancel",
        options: [
          {
            label: "Remove from Your places",
            destructive: true,
            hint: "Removes this city from your places",
            onPress: () => dispatch(removePlace(place.address)),
          },
        ],
      }),
    [dispatch, showDialog]
  );

  const subtitle = `${places.length} of ${MAX_PLACES} cities saved · this session`;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScreenHeader
        title="Your places"
        subtitle={places.length ? subtitle : "Save cities to switch between them"}
        action={<GlassIconButton icon="plus" label="Add a city" onPress={onOpenSearch} />}
      />
      {places.length === 0 ? (
        <StateView
          icon="pin"
          title="Your places start here"
          body="Save a city from its forecast with the bookmark button, and it will appear here."
          primary={{ label: "Find a city", onPress: onOpenSearch }}
          insetBottom={bottomInset}
        />
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomInset }]}>
          <Pressable
            onPress={onOpenSearch}
            accessibilityRole="button"
            accessibilityLabel="Search for a city, region or country"
            accessibilityHint="Opens city search"
            style={({ pressed }) => [styles.field, pressed && styles.pressed]}
          >
            <Icon name="search" size={20} color={colors.textPrimary} />
            <AppText style={styles.fieldText}>City, region or country</AppText>
          </Pressable>
          {places.map((p) => (
            <PlaceCard
              key={p.address}
              place={p}
              isCurrent={typeof current === "string" && current.toLowerCase() === p.address.toLowerCase()}
              onOpen={() => open(p)}
              onMore={() => more(p)}
              onRemove={() => more(p)}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
};

// Memoised: its props are stable, so tab switches do not re-render it.
export default React.memo(PlacesScreen);

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: spacing.page, paddingTop: spacing.md, gap: spacing.md },
  field: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassStroke,
    marginBottom: spacing.sm,
  },
  fieldText: { ...text.body, color: colors.textSecondary },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.glassStroke,
    padding: spacing.lg,
    overflow: "hidden",
  },
  cardBody: { gap: spacing.md, paddingRight: MIN_TOUCH_TARGET },
  pressed: { opacity: 0.75 },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  cardText: { flex: 1 },
  cardName: { ...text.heading, fontSize: 20, lineHeight: 26, color: colors.textPrimary },
  cardRegion: { ...text.caption, color: colors.textSecondary },
  cardTemp: { ...text.tempLarge, fontSize: 52, lineHeight: 56, color: colors.textPrimary },
  cardBottom: { flexDirection: "row", alignItems: "flex-end", gap: spacing.md },
  glanceRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  glanceIcon: { width: 20, height: 20, resizeMode: "contain" },
  glance: { ...text.label, color: colors.textPrimary, flexShrink: 1 },
  meta: { ...text.caption, color: colors.textSecondary, marginTop: spacing.xs },
  more: {
    position: "absolute",
    right: spacing.lg - spacing.xs,
    bottom: spacing.lg - spacing.xs,
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.glassFillStrong,
  },
});
