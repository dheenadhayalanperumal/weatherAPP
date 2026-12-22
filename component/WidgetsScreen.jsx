import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  BackHandler,
  Easing,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import AppText from "./AppText";
import Icon from "./Icon";
import { GlassIconButton } from "./Glass";
import skyPhotos from "./skyPhotos";
import { skyKeyFor, colors, MIN_TOUCH_TARGET } from "../theme";
import { formatMsInCity, shortPlace, placeRegion } from "./dateUtils";
import {
  WIDGET_KINDS,
  buildWidgetPayload,
  formatWidgetTemp,
  mapWidgetIcon,
  requestPinWidget,
  syncWidgetData,
} from "./widgetBridge";

// Figma W02/W03 scrim stops per atmospheric family.
const DAY_SCRIM =
  "linear-gradient(180deg, rgba(6,41,91,0.55) 0%, rgba(6,41,91,0.17) 52%, rgba(6,41,91,0.72) 100%)";
const NIGHT_SCRIM =
  "linear-gradient(180deg, rgba(5,13,44,0.55) 0%, rgba(5,13,44,0.17) 52%, rgba(5,13,44,0.72) 100%)";
const MOODY_SCRIM =
  "linear-gradient(180deg, rgba(11,32,58,0.55) 0%, rgba(11,32,58,0.18) 52%, rgba(7,27,53,0.72) 100%)";

const scrimFor = (skyKey) => {
  if (skyKey === "clearNight" || skyKey === "cloudyNight" || skyKey === "neutralNight") {
    return NIGHT_SCRIM;
  }
  if (skyKey === "clearDay" || skyKey === "partly" || skyKey === "neutralDay") {
    return DAY_SCRIM;
  }
  return MOODY_SCRIM;
};

// Generates a realistic sample payload so preview rows remain informative even
// before a second city has been saved. All temperatures respect `tempUnit`.
const makeSample = ({ city, region, tempC, highC, lowC, conditions, vcIcon, updated, hourlyC, daily }, tempUnit) => {
  const icon = mapWidgetIcon(vcIcon);
  const lows = daily.map((d) => d.lowC);
  const highs = daily.map((d) => d.highC);
  const min = Math.min(...lows);
  const span = Math.max(Math.max(...highs) - min, 1);
  const norm = (v) => Math.max(0, Math.min(1, (v - min) / span));

  return {
    city,
    region,
    isHere: false,
    temp: formatWidgetTemp(tempC, tempUnit),
    conditions,
    high: formatWidgetTemp(highC, tempUnit),
    low: formatWidgetTemp(lowC, tempUnit),
    icon,
    skyKey: skyKeyFor(vcIcon),
    updated,
    hours: hourlyC.map((h, i) => ({
      label: h.label,
      temp: formatWidgetTemp(h.tempC, tempUnit),
      icon: mapWidgetIcon(h.vcIcon),
      precip: h.precip,
      isNow: i === 0,
    })),
    days: daily.map((d) => ({
      day: d.day,
      icon: mapWidgetIcon(d.vcIcon),
      precip: d.precip,
      low: formatWidgetTemp(d.lowC, tempUnit),
      high: formatWidgetTemp(d.highC, tempUnit),
      barStart: Number(norm(d.lowC).toFixed(3)),
      barEnd: Number(norm(d.highC).toFixed(3)),
    })),
  };
};

// Builds a preview payload from a saved place snapshot when present.
const payloadFromSaved = (place, tempUnit) => {
  const snap = place?.snapshot;
  if (!snap || typeof snap.temp !== "number") return null;
  const vcIcon = snap.icon ?? "cloudy";
  const baseTemp = snap.temp;
  const highC = typeof snap.tempmax === "number" ? snap.tempmax : baseTemp + 3;
  const lowC = typeof snap.tempmin === "number" ? snap.tempmin : baseTemp - 3;
  const updated =
    typeof snap.updated === "number" ? formatMsInCity(snap.updated, snap.tzoffset ?? 0) : "Now";

  return makeSample(
    {
      city: shortPlace(place.address) || "Saved",
      region: placeRegion(place.address),
      tempC: baseTemp,
      highC,
      lowC,
      conditions: snap.conditions || "Forecast",
      vcIcon,
      updated,
      hourlyC: [
        { label: "Now", tempC: baseTemp, vcIcon, precip: "10%" },
        { label: "+1h", tempC: baseTemp, vcIcon, precip: "15%" },
        { label: "+2h", tempC: baseTemp - 1, vcIcon, precip: "20%" },
        { label: "+3h", tempC: baseTemp - 1, vcIcon, precip: "15%" },
        { label: "+4h", tempC: baseTemp - 2, vcIcon, precip: "10%" },
        { label: "+5h", tempC: baseTemp - 2, vcIcon, precip: "10%" },
      ],
      daily: [
        { day: "Today", lowC, highC, vcIcon, precip: "15%" },
        { day: "Tue", lowC: lowC - 1, highC: highC + 1, vcIcon, precip: "20%" },
        { day: "Wed", lowC, highC: highC - 1, vcIcon, precip: "30%" },
        { day: "Thu", lowC: lowC + 1, highC: highC + 2, vcIcon, precip: "10%" },
      ],
    },
    tempUnit
  );
};

const sampleChennai = (tempUnit) =>
  makeSample(
    {
      city: "Chennai",
      region: "Tamil Nadu, India",
      tempC: 28,
      highC: 30,
      lowC: 25,
      conditions: "Partly cloudy",
      vcIcon: "partly-cloudy-day",
      updated: "17:10",
      hourlyC: [
        { label: "Now", tempC: 28, vcIcon: "partly-cloudy-day", precip: "20%" },
        { label: "18:00", tempC: 27, vcIcon: "partly-cloudy-day", precip: "20%" },
        { label: "19:00", tempC: 27, vcIcon: "partly-cloudy-night", precip: "15%" },
        { label: "20:00", tempC: 26, vcIcon: "partly-cloudy-night", precip: "10%" },
        { label: "21:00", tempC: 26, vcIcon: "clear-night", precip: "5%" },
        { label: "22:00", tempC: 25, vcIcon: "clear-night", precip: "5%" },
      ],
      daily: [
        { day: "Mon", lowC: 25, highC: 30, vcIcon: "partly-cloudy-day", precip: "20%" },
        { day: "Tue", lowC: 24, highC: 31, vcIcon: "clear-day", precip: "10%" },
        { day: "Wed", lowC: 25, highC: 29, vcIcon: "rain", precip: "60%" },
        { day: "Thu", lowC: 24, highC: 30, vcIcon: "partly-cloudy-day", precip: "30%" },
      ],
    },
    tempUnit
  );

const sampleTokyo = (tempUnit) =>
  makeSample(
    {
      city: "Tokyo",
      region: "Japan",
      tempC: 12,
      highC: 16,
      lowC: 10,
      conditions: "Clear",
      vcIcon: "clear-night",
      updated: "20:40",
      hourlyC: [
        { label: "Now", tempC: 12, vcIcon: "clear-night", precip: "0%" },
        { label: "21:00", tempC: 11, vcIcon: "clear-night", precip: "0%" },
        { label: "22:00", tempC: 11, vcIcon: "clear-night", precip: "5%" },
        { label: "23:00", tempC: 10, vcIcon: "partly-cloudy-night", precip: "5%" },
        { label: "00:00", tempC: 10, vcIcon: "clear-night", precip: "0%" },
        { label: "01:00", tempC: 10, vcIcon: "clear-night", precip: "0%" },
      ],
      daily: [
        { day: "Mon", lowC: 10, highC: 16, vcIcon: "clear-day", precip: "5%" },
        { day: "Tue", lowC: 9, highC: 15, vcIcon: "partly-cloudy-day", precip: "15%" },
        { day: "Wed", lowC: 8, highC: 14, vcIcon: "cloudy", precip: "25%" },
        { day: "Thu", lowC: 10, highC: 17, vcIcon: "clear-day", precip: "10%" },
      ],
    },
    tempUnit
  );

const sampleLondon = (tempUnit) =>
  makeSample(
    {
      city: "London",
      region: "United Kingdom",
      tempC: 11,
      highC: 14,
      lowC: 9,
      conditions: "Overcast",
      vcIcon: "cloudy",
      updated: "11:40",
      hourlyC: [
        { label: "Now", tempC: 11, vcIcon: "cloudy", precip: "25%" },
        { label: "12:00", tempC: 12, vcIcon: "cloudy", precip: "30%" },
        { label: "13:00", tempC: 13, vcIcon: "partly-cloudy-day", precip: "20%" },
        { label: "14:00", tempC: 14, vcIcon: "partly-cloudy-day", precip: "15%" },
        { label: "15:00", tempC: 13, vcIcon: "cloudy", precip: "25%" },
        { label: "16:00", tempC: 12, vcIcon: "showers-day", precip: "45%" },
      ],
      daily: [
        { day: "Mon", lowC: 9, highC: 14, vcIcon: "cloudy", precip: "30%" },
        { day: "Tue", lowC: 8, highC: 12, vcIcon: "showers-day", precip: "65%" },
        { day: "Wed", lowC: 7, highC: 11, vcIcon: "cloudy", precip: "35%" },
        { day: "Thu", lowC: 9, highC: 13, vcIcon: "partly-cloudy-day", precip: "20%" },
      ],
    },
    tempUnit
  );

const sampleKochi = (tempUnit) =>
  makeSample(
    {
      city: "Kochi",
      region: "Kerala, India",
      tempC: 24,
      highC: 27,
      lowC: 23,
      conditions: "Heavy rain",
      vcIcon: "rain",
      updated: "17:10",
      hourlyC: [
        { label: "Now", tempC: 24, vcIcon: "rain", precip: "85%" },
        { label: "18:00", tempC: 24, vcIcon: "rain", precip: "90%" },
        { label: "19:00", tempC: 23, vcIcon: "thunder-rain", precip: "80%" },
        { label: "20:00", tempC: 23, vcIcon: "rain", precip: "75%" },
        { label: "21:00", tempC: 23, vcIcon: "showers-night", precip: "60%" },
        { label: "22:00", tempC: 23, vcIcon: "showers-night", precip: "50%" },
      ],
      daily: [
        { day: "Mon", lowC: 23, highC: 27, vcIcon: "rain", precip: "90%" },
        { day: "Tue", lowC: 23, highC: 28, vcIcon: "thunder-rain", precip: "80%" },
        { day: "Wed", lowC: 24, highC: 29, vcIcon: "showers-day", precip: "65%" },
        { day: "Thu", lowC: 24, highC: 30, vcIcon: "partly-cloudy-day", precip: "35%" },
      ],
    },
    tempUnit
  );

const SkyCardShell = ({ skyKey, radius = 30, style, onPress, accessibilityLabel, children }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    accessibilityHint="Pins this widget to your home screen"
    style={({ pressed }) => [
      styles.skyCard,
      { borderRadius: radius },
      style,
      pressed && styles.cardPressed,
    ]}
  >
    <Image
      source={skyPhotos[skyKey] ?? skyPhotos.partly}
      style={StyleSheet.absoluteFill}
      resizeMode="cover"
    />
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { experimental_backgroundImage: scrimFor(skyKey) }]}
    />
    {children}
  </Pressable>
);

const CityTitle = ({ city, isHere, size = 15, numberOfLines = 1 }) => (
  <View style={styles.cityRow}>
    <AppText style={[styles.cityText, { fontSize: size }]} numberOfLines={numberOfLines}>
      {city}
    </AppText>
    {isHere ? <Icon name="location" size={Math.max(12, size - 2)} color="#FFFFFF" /> : null}
  </View>
);

// 2 × 2 Current weather card (W02).
const Current2x2Card = ({ item, onPress }) => (
  <SkyCardShell
    skyKey={item.skyKey}
    radius={30}
    style={styles.card2x2}
    onPress={onPress}
    accessibilityLabel={`2 by 2 current weather widget preview for ${item.city}, ${item.temp}, ${item.conditions}. Tap to pin.`}
  >
    <View style={styles.rowBetween}>
      <CityTitle city={item.city} isHere={item.isHere} size={15} />
      <Icon name={item.icon} size={26} color="#FFFFFF" />
    </View>
    <View style={styles.card2x2Bottom}>
      <AppText style={styles.temp2x2} numberOfLines={1} adjustsFontSizeToFit>
        {item.temp}
      </AppText>
      <AppText style={styles.condText} numberOfLines={1}>
        {item.conditions}
      </AppText>
      <AppText style={styles.rangeText} numberOfLines={1}>
        {`↑${item.high}  ↓${item.low}`}
      </AppText>
    </View>
  </SkyCardShell>
);

// 4 × 1 Compact forecast capsule (W02).
const Compact4x1Card = ({ item, onPress }) => (
  <SkyCardShell
    skyKey={item.skyKey}
    radius={28}
    style={styles.card4x1}
    onPress={onPress}
    accessibilityLabel={`4 by 1 compact forecast widget preview for ${item.city}, ${item.temp}, ${item.conditions}. Tap to pin.`}
  >
    <View style={styles.card4x1Left}>
      <Icon name={item.icon} size={32} color="#FFFFFF" />
      <View style={styles.card4x1Meta}>
        <CityTitle city={item.city} isHere={item.isHere} size={16} />
        <AppText style={styles.condText} numberOfLines={1}>
          {item.conditions}
        </AppText>
      </View>
    </View>
    <View style={styles.card4x1Right}>
      <AppText style={styles.temp4x1} numberOfLines={1}>
        {item.temp}
      </AppText>
      <AppText style={styles.rangeTextSmall} numberOfLines={1}>
        {`↑${item.high} ↓${item.low}`}
      </AppText>
    </View>
  </SkyCardShell>
);

// Shared 6-hour strip used in 4 × 2 and 4 × 4 frosted dark glass panels.
const HourlyPanel = ({ hours, showPrecip = false }) => (
  <View style={styles.glassPanel}>
    <View style={styles.hourlyRow}>
      {hours.slice(0, 6).map((h, idx) => (
        <View
          key={`${h.label}-${idx}`}
          style={[styles.hourCol, h.isNow && styles.hourColNow]}
        >
          <AppText style={[styles.hourLabel, h.isNow && styles.hourLabelNow]} numberOfLines={1}>
            {h.label}
          </AppText>
          <Icon name={h.icon} size={20} color="#FFFFFF" />
          {showPrecip ? (
            <AppText style={styles.hourPrecip} numberOfLines={1}>
              {h.precip}
            </AppText>
          ) : null}
          <AppText style={styles.hourTemp} numberOfLines={1}>
            {h.temp}
          </AppText>
        </View>
      ))}
    </View>
  </View>
);

// 4 × 2 Hourly forecast card (W02).
const Hourly4x2Card = ({ item, onPress }) => (
  <SkyCardShell
    skyKey={item.skyKey}
    radius={30}
    style={styles.card4x2}
    onPress={onPress}
    accessibilityLabel={`4 by 2 hourly forecast widget preview for ${item.city}, ${item.temp}. Tap to pin.`}
  >
    <View style={styles.rowBetween}>
      <View style={styles.flexShrink}>
        <CityTitle city={item.city} isHere={item.isHere} size={17} />
        <AppText style={styles.condText} numberOfLines={1}>
          {`${item.conditions} · ↑${item.high} ↓${item.low}`}
        </AppText>
      </View>
      <View style={styles.inlineTemp}>
        <Icon name={item.icon} size={24} color="#FFFFFF" />
        <AppText style={styles.temp4x2} numberOfLines={1}>
          {item.temp}
        </AppText>
      </View>
    </View>
    <HourlyPanel hours={item.hours} showPrecip={false} />
  </SkyCardShell>
);

// 4 × 4 Extended forecast card (W03).
const Extended4x4Card = ({ item, onPress }) => (
  <SkyCardShell
    skyKey={item.skyKey}
    radius={30}
    style={styles.card4x4}
    onPress={onPress}
    accessibilityLabel={`4 by 4 extended forecast widget preview for ${item.city}, ${item.temp}, ${item.conditions}. Tap to pin.`}
  >
    <View style={styles.rowBetween}>
      <CityTitle city={item.city} isHere={item.isHere} size={17} />
      <AppText style={styles.updatedText} numberOfLines={1}>
        {`Updated ${item.updated}`}
      </AppText>
    </View>

    <View style={styles.hero4x4}>
      <View style={styles.heroLeft}>
        <AppText style={styles.temp4x4} numberOfLines={1}>
          {item.temp}
        </AppText>
        <Icon name={item.icon} size={36} color="#FFFFFF" />
      </View>
      <View style={styles.heroRight}>
        <AppText style={styles.condTextStrong} numberOfLines={1}>
          {item.conditions}
        </AppText>
        <AppText style={styles.rangeText} numberOfLines={1}>
          {`↑${item.high}  ↓${item.low}`}
        </AppText>
      </View>
    </View>

    <HourlyPanel hours={item.hours} showPrecip />

    <View style={[styles.glassPanel, styles.daysPanel]}>
      {item.days.slice(0, 4).map((d, idx) => {
        const startPct = Math.max(0, Math.min(1, d.barStart ?? 0)) * 100;
        const endPct = Math.max(startPct / 100, Math.min(1, d.barEnd ?? 1)) * 100;
        const widthPct = Math.max(10, endPct - startPct);
        return (
          <View key={`${d.day}-${idx}`} style={[styles.dayRow, idx > 0 && styles.dayRowDivider]}>
            <AppText style={styles.dayName} numberOfLines={1}>
              {d.day}
            </AppText>
            <Icon name={d.icon} size={18} color="#FFFFFF" />
            <AppText style={styles.dayPrecip} numberOfLines={1}>
              {d.precip}
            </AppText>
            <AppText style={styles.dayLow} numberOfLines={1}>
              {d.low}
            </AppText>
            <View style={styles.rangeTrack}>
              <View
                style={[
                  styles.rangeBar,
                  {
                    left: `${startPct}%`,
                    width: `${Math.min(widthPct, 100 - startPct)}%`,
                  },
                ]}
              />
            </View>
            <AppText style={styles.dayHigh} numberOfLines={1}>
              {d.high}
            </AppText>
          </View>
        );
      })}
    </View>
  </SkyCardShell>
);

const SegmentedControl = ({ value, onChange }) => {
  const [width, setWidth] = useState(0);
  const slide = useRef(new Animated.Value(value === "extended" ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(slide, {
      toValue: value === "extended" ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [value, slide]);

  const pillWidth = Math.max(0, (width - 8) / 2);

  return (
    <View
      style={styles.segmentWrap}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="tablist"
    >
      {pillWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.segmentActivePill,
            {
              width: pillWidth,
              transform: [
                {
                  translateX: slide.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, pillWidth],
                  }),
                },
              ],
            },
          ]}
        />
      ) : null}
      {[
        { key: "compact", label: "Compact" },
        { key: "extended", label: "Extended" },
      ].map((item) => {
        const active = value === item.key;
        return (
          <Pressable
            key={item.key}
            onPress={() => onChange(item.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={styles.segmentTab}
          >
            <AppText style={[styles.segmentText, active && styles.segmentTextActive]}>
              {item.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
};

// In-app Weather widgets preview screen matching Figma W02 (Compact) & W03 (Extended).
const WidgetsScreen = ({ visible, onClose }) => {
  const insets = useSafeAreaInsets();
  const data = useSelector((state) => state.weather.data);
  const dataLabel = useSelector((state) => state.weather.dataLabel);
  const lastUpdated = useSelector((state) => state.weather.lastUpdated);
  const units = useSelector((state) => state.weather.units);
  const places = useSelector((state) => state.weather.places);

  const [tab, setTab] = useState("compact");
  const [pinSheetOpen, setPinSheetOpen] = useState(false);

  useEffect(() => {
    if (!visible) {
      setPinSheetOpen(false);
      return undefined;
    }
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (pinSheetOpen) {
        setPinSheetOpen(false);
      } else {
        onClose();
      }
      return true;
    });
    return () => sub.remove();
  }, [visible, pinSheetOpen, onClose]);

  const tempUnit = units?.temp === "F" ? "F" : "C";

  const previews = useMemo(() => {
    const livePayload = buildWidgetPayload(data, dataLabel, units, lastUpdated);
    const liveCityLower = livePayload?.city?.toLowerCase() ?? "";
    const savedPayloads = (places ?? [])
      .filter((p) => shortPlace(p.address).toLowerCase() !== liveCityLower)
      .map((p) => payloadFromSaved(p, tempUnit))
      .filter(Boolean);

    const primary = livePayload ?? sampleChennai(tempUnit);
    const nightOrSaved = savedPayloads[0] ?? sampleTokyo(tempUnit);
    const overcastOrSaved = savedPayloads[1] ?? sampleLondon(tempUnit);
    const rainOrSaved = savedPayloads[2] ?? sampleKochi(tempUnit);

    return { primary, nightOrSaved, overcastOrSaved, rainOrSaved };
  }, [data, dataLabel, units, lastUpdated, places, tempUnit]);

  const handlePin = useCallback(
    async (kind) => {
      setPinSheetOpen(false);
      if (data) syncWidgetData(data, dataLabel, units, lastUpdated);
      const pinned = await requestPinWidget(kind);
      if (!pinned) {
        Alert.alert(
          "Add widget manually",
          "Your launcher didn’t open the pin prompt. Long-press your home screen, choose Widgets, then pick True Weather."
        );
      }
    },
    [data, dataLabel, units, lastUpdated]
  );

  const handleRefresh = useCallback(() => {
    const synced = syncWidgetData(data, dataLabel, units, lastUpdated);
    Alert.alert(
      synced ? "Widgets refreshed" : "Preview updated",
      synced
        ? "Latest weather data has been sent to your Android home screen widgets."
        : data
        ? "Widget data bridge is available on Android builds with native widgets installed."
        : "Open a forecast first to push live weather to your widgets."
    );
  }, [data, dataLabel, units, lastUpdated]);

  const openOptions = useCallback(() => {
    Alert.alert(
      "Widget options",
      "Manage your Android home screen widgets.",
      [
        { text: "Refresh widget data", onPress: handleRefresh },
        { text: "Pin a widget", onPress: () => setPinSheetOpen(true) },
        { text: "Close", onPress: onClose },
      ],
      { cancelable: true }
    );
  }, [handleRefresh, onClose]);

  if (!visible) return null;

  return (
    <View style={[StyleSheet.absoluteFill, styles.screen]} accessibilityViewIsModal>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerTopRow}>
          <GlassIconButton icon="back" label="Back" onPress={onClose} />
          <Pressable
            onPress={openOptions}
            accessibilityRole="button"
            accessibilityLabel="Widget options"
            style={({ pressed }) => [styles.optionsPill, pressed && styles.cardPressed]}
          >
            <AppText style={styles.optionsText}>Options</AppText>
          </Pressable>
        </View>
        <AppText style={styles.pageTitle} accessibilityRole="header">
          Weather widgets
        </AppText>
        <SegmentedControl value={tab} onChange={setTab} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 36 },
        ]}
      >
        <AppText style={styles.hintText}>
          Tap any widget to pin it to your home screen.
        </AppText>

        {tab === "compact" ? (
          <View style={styles.stack}>
            <AppText style={styles.sizeLabel}>2 × 2 · Current weather</AppText>
            <View style={styles.grid2x2}>
              <Current2x2Card
                item={previews.primary}
                onPress={() => handlePin("current_2x2")}
              />
              <Current2x2Card
                item={previews.nightOrSaved}
                onPress={() => handlePin("current_2x2")}
              />
            </View>

            <AppText style={styles.sizeLabel}>4 × 1 · Compact forecast</AppText>
            <View style={styles.group}>
              <Compact4x1Card
                item={previews.overcastOrSaved}
                onPress={() => handlePin("compact_4x1")}
              />
              <Compact4x1Card
                item={previews.rainOrSaved}
                onPress={() => handlePin("compact_4x1")}
              />
            </View>

            <AppText style={styles.sizeLabel}>4 × 2 · Hourly forecast</AppText>
            <View style={styles.group}>
              <Hourly4x2Card
                item={previews.primary}
                onPress={() => handlePin("hourly_4x2")}
              />
              <Hourly4x2Card
                item={previews.nightOrSaved}
                onPress={() => handlePin("hourly_4x2")}
              />
            </View>
          </View>
        ) : (
          <View style={styles.stack}>
            <AppText style={styles.sizeLabel}>4 × 4 · Extended forecast</AppText>
            <View style={styles.group}>
              <Extended4x4Card
                item={previews.primary}
                onPress={() => handlePin("extended_4x4")}
              />
              <Extended4x4Card
                item={previews.rainOrSaved}
                onPress={() => handlePin("extended_4x4")}
              />
            </View>
          </View>
        )}
      </ScrollView>

      {pinSheetOpen ? (
        <View style={styles.sheetOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setPinSheetOpen(false)}
            accessibilityLabel="Dismiss pin menu"
          />
          <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
            <AppText style={styles.sheetTitle}>Pin a widget</AppText>
            <AppText style={styles.sheetSubtitle}>
              Choose a size to add to your home screen.
            </AppText>
            {WIDGET_KINDS.map((w) => (
              <Pressable
                key={w.kind}
                onPress={() => handlePin(w.kind)}
                accessibilityRole="button"
                accessibilityLabel={`Pin ${w.size} ${w.title} widget`}
                style={({ pressed }) => [styles.sheetRow, pressed && styles.cardPressed]}
              >
                <View style={styles.sheetBadge}>
                  <AppText style={styles.sheetBadgeText}>{w.size}</AppText>
                </View>
                <AppText style={styles.sheetRowTitle}>{w.title}</AppText>
                <Icon name="plus" size={18} color="#FFFFFF" />
              </Pressable>
            ))}
            <Pressable
              onPress={() => setPinSheetOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Cancel"
              style={({ pressed }) => [styles.sheetCancel, pressed && styles.cardPressed]}
            >
              <AppText style={styles.sheetCancelText}>Cancel</AppText>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
};

export default WidgetsScreen;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#101F34",
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 14,
    backgroundColor: "#101F34",
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  optionsPill: {
    height: 44,
    minWidth: MIN_TOUCH_TARGET,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.10)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  optionsText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#FFFFFF",
  },
  pageTitle: {
    fontSize: 31,
    lineHeight: 36,
    fontWeight: "500",
    letterSpacing: -0.6,
    color: "#FFFFFF",
  },
  segmentWrap: {
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.13)",
    padding: 4,
    flexDirection: "row",
    alignItems: "center",
    position: "relative",
  },
  segmentActivePill: {
    position: "absolute",
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 24,
    backgroundColor: "#BDE3FF",
  },
  segmentTab: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: "500",
    color: "rgba(255,255,255,0.82)",
  },
  segmentTextActive: {
    color: "#0A1A2E",
    fontWeight: "600",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 12,
  },
  hintText: {
    fontSize: 12,
    lineHeight: 16,
    color: "rgba(255,255,255,0.68)",
  },
  stack: {
    gap: 12,
  },
  sizeLabel: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "500",
    letterSpacing: 0.88,
    textTransform: "uppercase",
    color: "rgba(255,255,255,0.72)",
    marginTop: 6,
  },
  group: {
    gap: 12,
  },
  grid2x2: {
    flexDirection: "row",
    gap: 12,
  },
  skyCard: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.19)",
    overflow: "hidden",
    backgroundColor: colors.canvas,
  },
  cardPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.99 }],
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  flexShrink: {
    flex: 1,
    gap: 2,
  },
  cityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 1,
  },
  cityText: {
    fontWeight: "500",
    color: "#FFFFFF",
    flexShrink: 1,
  },
  condText: {
    fontSize: 12,
    lineHeight: 16,
    color: "rgba(255,255,255,0.86)",
  },
  condTextStrong: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "500",
    color: "#FFFFFF",
  },
  rangeText: {
    fontSize: 12,
    lineHeight: 16,
    color: "rgba(255,255,255,0.84)",
    fontVariant: ["tabular-nums"],
  },
  rangeTextSmall: {
    fontSize: 11,
    lineHeight: 14,
    color: "rgba(255,255,255,0.80)",
    fontVariant: ["tabular-nums"],
  },
  updatedText: {
    fontSize: 12,
    lineHeight: 16,
    color: "rgba(255,255,255,0.74)",
    fontVariant: ["tabular-nums"],
  },

  // 2 × 2
  card2x2: {
    flex: 1,
    aspectRatio: 1,
    padding: 16,
    justifyContent: "space-between",
  },
  card2x2Bottom: {
    gap: 2,
  },
  temp2x2: {
    fontSize: 50,
    lineHeight: 52,
    fontWeight: "300",
    letterSpacing: -2,
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },

  // 4 × 1
  card4x1: {
    minHeight: 82,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  card4x1Left: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  card4x1Meta: {
    flex: 1,
    gap: 2,
  },
  card4x1Right: {
    alignItems: "flex-end",
  },
  temp4x1: {
    fontSize: 36,
    lineHeight: 38,
    fontWeight: "300",
    letterSpacing: -1.5,
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },

  // 4 × 2
  card4x2: {
    padding: 16,
    gap: 12,
  },
  inlineTemp: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  temp4x2: {
    fontSize: 34,
    lineHeight: 36,
    fontWeight: "300",
    letterSpacing: -1.2,
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },

  // 4 × 4
  card4x4: {
    padding: 18,
    gap: 12,
  },
  hero4x4: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
  },
  heroLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  temp4x4: {
    fontSize: 54,
    lineHeight: 56,
    fontWeight: "300",
    letterSpacing: -2.2,
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },
  heroRight: {
    alignItems: "flex-end",
    gap: 2,
    flexShrink: 1,
    paddingBottom: 6,
  },

  // Inner frosted panels
  glassPanel: {
    backgroundColor: "rgba(7,27,56,0.46)",
    borderColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  hourlyRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  hourCol: {
    flex: 1,
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 2,
    borderRadius: 16,
  },
  hourColNow: {
    backgroundColor: "rgba(255,255,255,0.14)",
    borderColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
  },
  hourLabel: {
    fontSize: 11,
    lineHeight: 14,
    color: "rgba(255,255,255,0.78)",
    fontVariant: ["tabular-nums"],
  },
  hourLabelNow: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  hourPrecip: {
    fontSize: 10,
    lineHeight: 12,
    color: "#9BD0FF",
    fontVariant: ["tabular-nums"],
  },
  hourTemp: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: "500",
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },

  // 4-day list in 4 × 4
  daysPanel: {
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  dayRow: {
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dayRowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.10)",
  },
  dayName: {
    width: 38,
    fontSize: 13,
    fontWeight: "500",
    color: "#FFFFFF",
  },
  dayPrecip: {
    width: 34,
    fontSize: 11,
    color: "#9BD0FF",
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },
  dayLow: {
    width: 30,
    fontSize: 12,
    color: "rgba(255,255,255,0.76)",
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },
  rangeTrack: {
    flex: 1,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: "rgba(255,255,255,0.16)",
    overflow: "hidden",
    position: "relative",
  },
  rangeBar: {
    position: "absolute",
    top: 0,
    bottom: 0,
    borderRadius: 2.5,
    experimental_backgroundImage: "linear-gradient(90deg, #69D6FF 0%, #FFD985 100%)",
  },
  dayHigh: {
    width: 30,
    fontSize: 13,
    fontWeight: "500",
    color: "#FFFFFF",
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },

  // Pin widget bottom sheet
  sheetOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(4,10,20,0.62)",
    justifyContent: "flex-end",
  },
  sheetCard: {
    backgroundColor: "#13233A",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: "rgba(255,255,255,0.16)",
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 10,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  sheetSubtitle: {
    fontSize: 13,
    color: "rgba(255,255,255,0.76)",
    marginBottom: 4,
  },
  sheetRow: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  sheetBadge: {
    minWidth: 52,
    height: 28,
    borderRadius: 10,
    backgroundColor: "#BDE3FF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  sheetBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0A1A2E",
  },
  sheetRowTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    color: "#FFFFFF",
  },
  sheetCancel: {
    minHeight: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.10)",
    marginTop: 4,
  },
  sheetCancelText: {
    fontSize: 15,
    fontWeight: "500",
    color: "#FFFFFF",
  },
});
