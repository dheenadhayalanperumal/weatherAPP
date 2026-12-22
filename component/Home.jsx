import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, ScrollView, RefreshControl, AccessibilityInfo, AppState, BackHandler, Pressable, Animated, Easing, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector, useDispatch } from "react-redux";
import AppText from "./AppText";
import Icon from "./Icon";
import SkyBackground from "./SkyBackground";
import CurrentWeather from "./CurrentWeather";
import ContentBox from "./ContentBox";
import HourDataCollection from "./HourDataCollection";
import WeeklyData from "./WeeklyData";
import ConditionsNow from "./ConditionsNow";
import DayDetail from "./DayDetail";
import AlertDetail from "./AlertDetail";
import SearchScreen from "./SearchScreen";
import PlacesScreen from "./PlacesScreen";
import SettingsScreen from "./SettingsScreen";
import WidgetsScreen from "./WidgetsScreen";
import StateView from "./StateView";
import SunriseLoader from "./SunriseLoader";
import BottomNav, { NAV_HEIGHT } from "./BottomNav";
import { TopFade } from "./Glass";
import { syncWidgetData } from "./widgetBridge";
import {
  retryLastQuery,
  refreshShown,
  fetchWeatherForCurrentLocation,
  requestLocationAccess,
  recheckLocationAccess,
} from "../actions/weatherActions";
import { formatMsInCity, isCoordinates } from "./dateUtils";
import { colors, spacing, radius, text, MIN_TOUCH_TARGET } from "../theme";

const STALE_AFTER_MS = 30 * 60 * 1000;

// Home's ask for location, by what is in the way (see `locationIssue`).
const LOCATION_ASK = {
  denied: { title: "Allow location access", action: "Allow location" },
  blocked: { title: "Location access is off", action: "Open settings" },
  off: { title: "Location is turned off", action: "Turn on location" },
};

// A tab's screen. Mounted on its first visit and then kept, so switching back
// to Home does not rebuild the whole forecast (that work used to stall the
// transition). Hidden screens stay laid out and are only faded out, so a
// switch never changes layout; the active one fades and rises in on the
// native driver.
const TabScreen = ({ active, children }) => {
  const [visited, setVisited] = useState(active);
  // While fading, the screen is drawn once into a GPU texture and that is
  // faded, instead of redrawing every translucent glass layer each frame.
  const [fading, setFading] = useState(false);
  const progress = useRef(new Animated.Value(active ? 1 : 0)).current;

  useEffect(() => {
    if (active) setVisited(true);
    progress.stopAnimation();
    if (active) {
      progress.setValue(0);
      setFading(true);
      Animated.timing(progress, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(() => setFading(false));
    } else {
      progress.setValue(0);
    }
  }, [active, progress]);

  if (!visited && !active) return null;
  return (
    <Animated.View
      pointerEvents={active ? "auto" : "none"}
      importantForAccessibility={active ? "auto" : "no-hide-descendants"}
      accessibilityElementsHidden={!active}
      renderToHardwareTextureAndroid={fading}
      style={[
        StyleSheet.absoluteFill,
        {
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
};

// App shell for the V2 design: one sky behind three tabs (Home, Locations,
// Settings) under a floating navigation, with Search, Day detail and Alert
// detail as full-screen modals.
const Home = () => {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();

  const data = useSelector((state) => state.weather.data);
  const loading = useSelector((state) => state.weather.loading);
  const error = useSelector((state) => state.weather.error);
  const refreshing = useSelector((state) => state.weather.refreshing);
  const lastUpdated = useSelector((state) => state.weather.lastUpdated);
  const locating = useSelector((state) => state.weather.locating);
  const switching = useSelector((state) => state.weather.switching);
  const lastLabel = useSelector((state) => state.weather.lastLabel);
  const dataLabel = useSelector((state) => state.weather.dataLabel);
  const units = useSelector((state) => state.weather.units);
  const locationIssue = useSelector((state) => state.weather.locationIssue);
  const locationAsk = locationIssue ? LOCATION_ASK[locationIssue] : null;
  // Home belongs to the user's location; a searched or saved city is a visit.
  const isHere = dataLabel === "your location";
  // A saved place is somewhere the user chose to keep, not a detour, so it
  // gets no "Back to your location" prompt.
  const showingSaved = useSelector((state) => {
    const address = state.weather.data?.resolvedAddress?.toLowerCase();
    return Boolean(address) && state.weather.places.some((p) => p.address.toLowerCase() === address);
  });

  const [tab, setTab] = useState("home");
  const [searchOpen, setSearchOpen] = useState(false);
  const [widgetsOpen, setWidgetsOpen] = useState(false);
  const [alertIndex, setAlertIndex] = useState(null);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  // Back from search returns to the tab it was opened from; choosing a place
  // shows its forecast on Home.
  const closeSearch = useCallback((chosen) => {
    setSearchOpen(false);
    if (chosen === true) setTab("home");
  }, []);
  const openWidgets = useCallback(() => setWidgetsOpen(true), []);
  const closeWidgets = useCallback(() => setWidgetsOpen(false), []);
  const closeAlert = useCallback(() => setAlertIndex(null), []);
  const showHome = useCallback(() => setTab("home"), []);
  const backToLocation = useCallback(() => dispatch(fetchWeatherForCurrentLocation()), [dispatch]);

  // Choosing the Home tab always comes back to the user's location.
  const changeTab = useCallback(
    (next) => {
      setTab(next);
      if (next === "home" && data && !isHere && !loading && !locating) backToLocation();
    },
    [data, isHere, loading, locating, backToLocation]
  );

  // "Try again" replays the query that failed; Refresh reloads the city on screen.
  const handleRetry = useCallback(() => dispatch(retryLastQuery()), [dispatch]);
  const handleRefresh = useCallback(() => dispatch(refreshShown()), [dispatch]);
  const handleAllowLocation = useCallback(() => dispatch(requestLocationAccess()), [dispatch]);

  // Back from Settings with location now allowed: load the user's weather.
  useEffect(() => {
    if (!locationIssue) return undefined;
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") dispatch(recheckLocationAccess());
    });
    return () => sub.remove();
  }, [locationIssue, dispatch]);

  // Keep Android home screen widgets in sync whenever live weather or units update.
  useEffect(() => {
    if (!data) return;
    syncWidgetData(data, dataLabel, units, lastUpdated);
  }, [data, dataLabel, units, lastUpdated]);

  // A new forecast invalidates an open alert: its index points into the old list.
  // Keyed on the load, not the object, so naming a located place does not
  // close an alert the user has just opened.
  const lastQueryNull = useSelector((state) => state.weather.lastQuery == null);
  useEffect(() => setAlertIndex(null), [lastUpdated]);

  // Back in the foreground after a while: the "Now" hour and current
  // conditions are stale, so the forecast on screen is reloaded.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next !== "active" || !data || loading || locating) return;
      if (typeof lastUpdated === "number" && Date.now() - lastUpdated > STALE_AFTER_MS) handleRefresh();
    });
    return () => sub.remove();
  }, [data, loading, locating, lastUpdated, handleRefresh]);

  // Android back on Locations/Settings returns to Home rather than exiting.
  useEffect(() => {
    if (tab === "home") return undefined;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setTab("home");
      return true;
    });
    return () => sub.remove();
  }, [tab]);

  // `accessibilityLiveRegion` is Android-only; this announces on both.
  // With no forecast the error screen's live region already reads it.
  useEffect(() => {
    if (error && data) AccessibilityInfo.announceForAccessibility(error);
  }, [error, data]);

  // Announces a newly loaded city, skipping the first load at launch.
  const resolved = data?.resolvedAddress ?? data?.address ?? null;
  const previousAddress = useRef(null);
  useEffect(() => {
    const renamed = isCoordinates(previousAddress.current);
    if (resolved && previousAddress.current && resolved !== previousAddress.current && !renamed) {
      AccessibilityInfo.announceForAccessibility(`Showing weather for ${resolved}`);
    }
    previousAddress.current = resolved;
  }, [resolved]);

  const icon = data?.currentConditions?.icon;
  // Clears the floating navigation at the bottom of every scroll view.
  const bottomSpace = insets.bottom + NAV_HEIGHT + spacing.xxxl;

  const renderHome = () => {
    // Opening another place shows a loading state until its forecast arrives,
    // never the previous city's numbers under the new choice.
    if (data && switching && (loading || locating)) {
      const place = typeof lastLabel === "string" ? lastLabel.replace(/^"|"$/g, "") : "";
      const here = locating || lastLabel === "your location";
      return (
        <SunriseLoader
          variant="l03b"
          insetTop={insets.top}
          insetBottom={bottomSpace}
          title={here ? "Finding your location" : `Loading ${place.split(",")[0] || "the forecast"}`}
          body={here ? "Looking up the weather where you are…" : "Fetching the latest conditions…"}
        />
      );
    }
    if (!data) {
      if (locationAsk) {
        return (
          <StateView
            icon="location"
            title={locationAsk.title}
            body={error}
            primary={{ label: locationAsk.action, onPress: handleAllowLocation, disabled: locating, busy: locating }}
            secondary={{ label: "Search for a city", onPress: openSearch }}
            insetTop={insets.top}
            insetBottom={bottomSpace}
          />
        );
      }
      if (error) {
        return (
          <StateView
            icon="alert"
            title="Weather is taking a break"
            body={error}
            primary={{ label: "Try again", onPress: handleRetry, disabled: loading, busy: loading }}
            secondary={{ label: "Search for a city", onPress: openSearch }}
            insetTop={insets.top}
            insetBottom={bottomSpace}
          />
        );
      }
      return (
        <SunriseLoader
          variant="l03"
          insetTop={insets.top}
          insetBottom={bottomSpace}
          title={locating ? "Finding your location" : "Finding the forecast"}
          body={locating ? "Looking up the weather where you are…" : "Fetching the latest conditions…"}
        />
      );
    }

    return (
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top, paddingBottom: bottomSpace }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.textPrimary}
            colors={[colors.onAccent]}
            progressBackgroundColor={colors.accent}
            progressViewOffset={insets.top}
          />
        }
      >
        <CurrentWeather onRefresh={handleRefresh} onOpenSearch={openSearch} onOpenAlert={setAlertIndex} />

        <View style={styles.sections}>
          {!isHere && !showingSaved ? (
            <Pressable
              onPress={backToLocation}
              disabled={loading || locating}
              accessibilityRole="button"
              accessibilityLabel="Back to your location"
              accessibilityHint="Shows the weather where you are now"
              style={({ pressed }) => [styles.herePill, pressed && styles.pressed]}
            >
              <Icon name="location" size={18} color={colors.onAccent} />
              <AppText style={styles.herePillText}>
                {locating ? "Finding your location…" : "Back to your location"}
              </AppText>
            </Pressable>
          ) : null}

          {/* E10 · Forecast out of date — a failed refresh over shown data. */}
          {error ? (
            <View style={styles.stale}>
              <Icon name="alert" size={18} color={colors.warning} />
              <View style={styles.staleText} accessible>
                <AppText style={styles.staleTitle}>
                  {locationAsk
                    ? locationAsk.title
                    : lastQueryNull
                    ? "Couldn’t find your location"
                    : `Forecast out of date · from ${formatMsInCity(lastUpdated, data.tzoffset)}`}
                </AppText>
                <AppText style={styles.staleBody}>{error}</AppText>
              </View>
              <Pressable
                onPress={locationAsk ? handleAllowLocation : handleRetry}
                disabled={loading || locating}
                accessibilityRole="button"
                accessibilityLabel={locationAsk ? locationAsk.action : "Try again"}
                style={({ pressed }) => [styles.staleButton, pressed && styles.pressed]}
              >
                <AppText style={styles.staleButtonText}>{locationAsk ? "Allow" : "Retry"}</AppText>
              </Pressable>
            </View>
          ) : null}

          <ContentBox />
          <HourDataCollection />
          <WeeklyData />
          <ConditionsNow />
          <AppText style={styles.attribution}>
            Weather data: Visual Crossing · times in the city’s local time
          </AppText>
        </View>
      </ScrollView>
    );
  };

  // Rebuilt only when what it shows changes, so switching tabs re-renders the
  // navigation alone, not the whole forecast.
  const homeContent = useMemo(
    renderHome,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, error, loading, locating, switching, lastLabel, refreshing, lastUpdated, isHere, showingSaved, lastQueryNull, locationAsk, insets.top, bottomSpace]
  );

  return (
    <View style={styles.root}>
      <SkyBackground icon={icon} />

      <View
        style={styles.fill}
        importantForAccessibility={searchOpen || widgetsOpen ? "no-hide-descendants" : "auto"}
        accessibilityElementsHidden={searchOpen || widgetsOpen}
      >
      <TabScreen active={tab === "home"}>{homeContent}</TabScreen>
      <TabScreen active={tab === "places"}>
        <PlacesScreen onOpenSearch={openSearch} onShowHome={showHome} bottomInset={bottomSpace} />
      </TabScreen>
      <TabScreen active={tab === "settings"}>
        <SettingsScreen bottomInset={bottomSpace} onOpenWidgets={openWidgets} />
      </TabScreen>

      <TopFade height={insets.top + spacing.lg} />

      <BottomNav tab={tab} onChange={changeTab} bottomInset={insets.bottom} />
      </View>

      {/* Search and Widgets are in-app overlays (avoiding native Modal quirks
          on some Android skins); the detail screens are modals, kept as
          siblings of the scroll views. */}
      <SearchScreen visible={searchOpen} onClose={closeSearch} skyIcon={icon} />
      <WidgetsScreen visible={widgetsOpen} onClose={closeWidgets} />
      <AlertDetail index={alertIndex} onClose={closeAlert} />
      <DayDetail />
    </View>
  );
};

export default Home;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  fill: { flex: 1 },
  sections: { paddingHorizontal: spacing.page, paddingTop: spacing.xxl, gap: spacing.xxxl },
  stale: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.warningFill,
    borderWidth: 1,
    borderColor: "rgba(255, 200, 97, 0.35)",
  },
  staleText: { flex: 1 },
  staleTitle: { ...text.label, color: colors.warning },
  staleBody: { ...text.caption, color: colors.textPrimary },
  staleButton: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.glassFillStrong,
  },
  staleButtonText: { ...text.label, color: colors.textPrimary },
  pressed: { opacity: 0.7 },
  attribution: { ...text.caption, color: colors.textSecondary },
  herePill: {
    alignSelf: "flex-start",
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    marginBottom: -spacing.lg,
  },
  herePillText: { ...text.label, fontSize: 14, color: colors.onAccent },
});
