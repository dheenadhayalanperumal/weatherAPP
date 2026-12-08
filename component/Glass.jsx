import React from "react";
import { View, Pressable, StyleSheet } from "react-native";
import AppText from "./AppText";
import Icon from "./Icon";
import { colors, spacing, radius, text, MIN_TOUCH_TARGET } from "../theme";

// Building blocks of the V2 "glass" language: translucent white surfaces with
// a hairline stroke, laid over the sky photo.

export const GlassCard = ({ children, style, strong = false, ...rest }) => (
  <View style={[styles.card, strong && styles.cardStrong, style]} {...rest}>
    {children}
  </View>
);

// "Next 24 hours ……………… Chennai time (IST)" — Figma "V2 / Section header".
export const SectionHeader = ({ title, meta }) => (
  <View style={styles.header}>
    <AppText style={styles.headerTitle} accessibilityRole="header" numberOfLines={1}>
      {title}
    </AppText>
    {meta ? (
      <AppText style={styles.headerMeta} numberOfLines={1}>
        {meta}
      </AppText>
    ) : null}
  </View>
);

// Round inset badge holding a line icon (metric tiles, list rows).
export const IconBadge = ({ name, size = 40, iconSize = 20, color = colors.textPrimary }) => (
  <View style={[styles.badge, { width: size, height: size, borderRadius: size / 2 }]}>
    <Icon name={name} size={iconSize} color={color} />
  </View>
);

// 48dp round glass button (refresh, save, back, add).
export const GlassIconButton = ({ icon, label, onPress, disabled, filled, active, toggled, children, hint }) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    accessibilityRole={toggled != null ? "togglebutton" : "button"}
    accessibilityLabel={label}
    accessibilityHint={hint}
    accessibilityState={toggled != null ? { disabled: Boolean(disabled), checked: toggled } : { disabled: Boolean(disabled) }}
    hitSlop={4}
    style={({ pressed }) => [
      styles.iconButton,
      (active || toggled) && styles.iconButtonActive,
      pressed && styles.pressed,
    ]}
  >
    {children ?? <Icon name={icon} size={22} color={colors.textPrimary} filled={filled} />}
  </Pressable>
);

// Full-width pill buttons used by the system states ("Try again").
export const PillButton = ({ label, onPress, variant = "primary", disabled, busy }) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled: Boolean(disabled), busy: Boolean(busy) }}
    style={({ pressed }) => [
      styles.pill,
      variant === "primary" ? styles.pillPrimary : styles.pillSecondary,
      pressed && styles.pressed,
      disabled && styles.disabled,
    ]}
  >
    <AppText style={[styles.pillText, variant === "primary" && styles.pillTextPrimary]}>{label}</AppText>
  </Pressable>
);

export const Divider = () => <View style={styles.divider} />;

// Status-bar fade: keeps the clock and battery legible over content that
// scrolls up beneath them. Place it after the scroll view.
export const TopFade = ({ height }) => (
  <View pointerEvents="none" style={[styles.topFade, { height }]} />
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.glassFill,
    borderColor: colors.glassStroke,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    overflow: "hidden",
  },
  cardStrong: { backgroundColor: colors.glassFillStrong },
  header: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  headerTitle: { ...text.heading, color: colors.textPrimary, flexShrink: 1 },
  headerMeta: { ...text.caption, color: colors.textSecondary, flexShrink: 1, textAlign: "right" },
  badge: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.glassInset,
    borderWidth: 1,
    borderColor: colors.glassDivider,
  },
  iconButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassStroke,
  },
  iconButtonActive: { backgroundColor: colors.glassFillStrong },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.45 },
  pill: {
    minHeight: 52,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    alignSelf: "stretch",
  },
  pillPrimary: { backgroundColor: colors.accent },
  pillSecondary: { backgroundColor: colors.glassFill, borderWidth: 1, borderColor: colors.glassStroke },
  pillText: { ...text.bodyStrong, color: colors.textPrimary },
  pillTextPrimary: { color: colors.onAccent },
  divider: { height: 1, backgroundColor: colors.glassDivider },
  topFade: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    experimental_backgroundImage:
      "linear-gradient(180deg, rgba(4, 12, 28, 0.85) 0%, rgba(4, 12, 28, 0.6) 60%, rgba(4, 12, 28, 0) 100%)",
  },
});
