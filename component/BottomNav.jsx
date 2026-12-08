import React, { useEffect, useRef, useState } from "react";
import { View, Pressable, Animated, LayoutAnimation, Easing, StyleSheet } from "react-native";
import AppText from "./AppText";
import Icon from "./Icon";
import { colors, spacing, radius, text } from "../theme";

const TABS = [
  { key: "home", label: "Home", icon: "home" },
  { key: "places", label: "Locations", icon: "pin" },
  { key: "settings", label: "Settings", icon: "settings" },
];

export const NAV_HEIGHT = 64;
const TAB_HEIGHT = 48;
const ICON = 22;
const ICON_TAB = 56; // an unselected, icon-only tab
const PAD = spacing.lg; // selected tab's side padding
const GAP = spacing.sm; // icon ↔ label
const BETWEEN = spacing.xs; // tab ↔ tab

// Every frame of the bar — each tab's width and the highlight's position — is
// computed up front from the measured label widths and changed in a single
// commit, which the native layout animation then eases on the UI thread. It
// never waits on JavaScript, so it stays smooth while a screen is mounting.
// Eased rather than sprung, so the end tabs never overshoot the bar.
const TRANSITION = {
  duration: 300,
  update: { type: LayoutAnimation.Types.easeInEaseOut },
};

const tabWidth = (labelWidth, selected) =>
  selected ? Math.max(ICON_TAB, Math.ceil(PAD * 2 + ICON + GAP + labelWidth)) : ICON_TAB;

// The selected tab's label fades and slides in beside its icon (native driver).
const TabLabel = ({ children }) => {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 240,
      delay: 60,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progress]);
  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }],
      }}
    >
      <AppText style={styles.label} numberOfLines={1}>
        {children}
      </AppText>
    </Animated.View>
  );
};

// A tab icon that dips slightly while pressed (native driver, no bounce).
const TabIcon = ({ name, pressed }) => {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.timing(scale, {
      toValue: pressed ? 0.9 : 1,
      duration: 140,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [pressed, scale]);
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Icon name={name} size={ICON} color={colors.textPrimary} />
    </Animated.View>
  );
};

// Figma "Primary navigation": a floating dark-glass capsule. The selected tab
// expands to show its label and a glass highlight glides to it, so selection
// never relies on colour alone.
const BottomNav = ({ tab, onChange, bottomInset }) => {
  // Label widths at the current font scale, measured once off-screen.
  const [labels, setLabels] = useState({});
  const ready = TABS.every((t) => labels[t.key] != null);

  const select = (key) => {
    if (key === tab) return;
    LayoutAnimation.configureNext(TRANSITION);
    onChange(key);
  };

  const widths = TABS.map((t) => tabWidth(labels[t.key] ?? 0, t.key === tab));
  const index = Math.max(0, TABS.findIndex((t) => t.key === tab));
  const highlightLeft = spacing.sm + widths.slice(0, index).reduce((sum, w) => sum + w + BETWEEN, 0);

  return (
    <View style={[styles.wrap, { bottom: bottomInset + spacing.md }]} pointerEvents="box-none">
      {/* Invisible copies of the labels, for measuring only. */}
      <View
        style={styles.measure}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {TABS.map((t) => (
          <AppText
            key={t.key}
            style={styles.label}
            numberOfLines={1}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              setLabels((prev) => (prev[t.key] === w ? prev : { ...prev, [t.key]: w }));
            }}
          >
            {t.label}
          </AppText>
        ))}
      </View>

      <View style={[styles.bar, !ready && styles.hidden]} accessibilityRole="tablist">
        <View pointerEvents="none" style={[styles.highlight, { left: highlightLeft, width: widths[index] }]} />
        {TABS.map((t, i) => {
          const selected = t.key === tab;
          return (
            <Pressable
              key={t.key}
              onPress={() => select(t.key)}
              accessibilityRole="tab"
              accessibilityLabel={t.label}
              accessibilityState={{ selected }}
              style={[styles.tab, { width: widths[i] }]}
            >
              {({ pressed }) => (
                <>
                  <TabIcon name={t.icon} pressed={pressed} />
                  {selected ? <TabLabel>{t.label}</TabLabel> : null}
                </>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

export default BottomNav;

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  measure: { position: "absolute", top: -1000, flexDirection: "row", opacity: 0 },
  hidden: { opacity: 0 },
  bar: {
    height: NAV_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    gap: BETWEEN,
    padding: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.navFill,
    borderWidth: 1,
    borderColor: colors.glassStroke,
  },
  // Absolute offsets are measured inside the bar's border, from its padding edge.
  highlight: {
    position: "absolute",
    top: spacing.sm,
    height: TAB_HEIGHT,
    borderRadius: radius.pill,
    backgroundColor: colors.glassFillStrong,
  },
  tab: {
    height: TAB_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: GAP,
    borderRadius: radius.pill,
  },
  label: { ...text.label, fontSize: 14, color: colors.textPrimary },
});
