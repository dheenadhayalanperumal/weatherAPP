import React from "react";
import { View, ScrollView, ActivityIndicator, StyleSheet } from "react-native";
import AppText from "./AppText";
import Icon from "./Icon";
import { PillButton } from "./Glass";
import { colors, spacing, text } from "../theme";

// Figma "V2 · System states": a centred badge, a title, one sentence, and one
// clear primary action (plus an optional secondary). `loading` swaps the badge
// for a spinner and drops the actions (L01 · First load).
// Scrolls, so long messages at large font sizes never push the actions under
// the floating navigation. `insetTop` / `insetBottom` clear the system bars.
const StateView = ({ icon = "alert", title, body, primary, secondary, loading, insetTop = 0, insetBottom = 0 }) => (
  <ScrollView
    style={styles.scroll}
    contentContainerStyle={[styles.wrap, { paddingTop: insetTop + spacing.xxxl, paddingBottom: insetBottom + spacing.xxxl }]}
  >
    <View style={styles.badge}>
      {loading ? (
        <ActivityIndicator color={colors.textPrimary} />
      ) : (
        <Icon name={icon} size={30} color={colors.textPrimary} />
      )}
    </View>
    {/* Only the message is a live region, so its buttons are not re-read. */}
    <View accessibilityLiveRegion="polite" style={styles.message}>
      <AppText style={styles.title} accessibilityRole="header">
        {title}
      </AppText>
      {body ? <AppText style={styles.body}>{body}</AppText> : null}
    </View>
    {primary || secondary ? (
      <View style={styles.actions}>
        {primary ? <PillButton {...primary} /> : null}
        {secondary ? <PillButton variant="secondary" {...secondary} /> : null}
      </View>
    ) : null}
  </ScrollView>
);

export default StateView;

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  wrap: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.page,
    gap: spacing.md,
  },
  message: { alignItems: "center", gap: spacing.md },
  badge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassStroke,
    marginBottom: spacing.sm,
  },
  title: { ...text.title, color: colors.textPrimary, textAlign: "center" },
  body: { ...text.body, color: colors.textSecondary, textAlign: "center" },
  actions: { alignSelf: "stretch", gap: spacing.md, marginTop: spacing.lg },
});
