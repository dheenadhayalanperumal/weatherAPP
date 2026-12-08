import React from "react";
import { View, StyleSheet } from "react-native";
import AppText from "./AppText";
import { GlassIconButton } from "./Glass";
import { colors, spacing, text } from "../theme";

// Figma "Page header": round glass back button, title, one-line subtitle.
// Without `onBack` it is a top-level page title ("Your places", "Settings").
const ScreenHeader = ({ title, subtitle, onBack, action }) => (
  <View style={styles.bar}>
    {onBack ? <GlassIconButton icon="back" label="Back" onPress={onBack} /> : null}
    <View style={styles.text}>
      <AppText style={styles.title} numberOfLines={2} accessibilityRole="header">
        {title}
      </AppText>
      {subtitle ? (
        <AppText style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </AppText>
      ) : null}
    </View>
    {action ?? null}
  </View>
);

export default ScreenHeader;

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.page,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  text: { flex: 1 },
  title: { ...text.title, color: colors.textPrimary },
  subtitle: { ...text.caption, color: colors.textSecondary },
});
