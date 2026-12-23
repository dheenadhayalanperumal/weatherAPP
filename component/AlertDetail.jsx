import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Modal, ScrollView, Linking, AccessibilityInfo, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import AppText from "./AppText";
import Icon from "./Icon";
import ScreenHeader from "./ScreenHeader";
import SkyBackground from "./SkyBackground";
import { TopFade, GlassCard, Divider, PillButton } from "./Glass";
import { formatEpochDateTime } from "./dateUtils";
import { colors, spacing, radius, text } from "../theme";

const Row = ({ label, value }) => (
  <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
    <AppText style={styles.rowLabel}>{label}</AppText>
    <AppText style={styles.rowValue}>{value}</AppText>
  </View>
);

// Figma "S06 · Alert detail". Only what Visual Crossing supplies is shown:
// its alerts carry no severity or affected-area fields, so those Figma rows
// are left out rather than filled with placeholders.
const AlertDetail = ({ index, onClose }) => {
  const insets = useSafeAreaInsets();
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduceMotion)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => sub.remove();
  }, []);
  const alerts = useSelector((state) => state.weather.data?.alerts);
  const tzoffset = useSelector((state) => state.weather.data?.tzoffset);
  const place = useSelector((state) => state.weather.data?.resolvedAddress);

  const current = index != null && Array.isArray(alerts) ? alerts[index] : null;
  // Kept through the slide-out so the closing animation is not blank.
  const lastAlert = useRef(null);
  if (current) lastAlert.current = current;
  const alert = current ?? lastAlert.current;

  const link = typeof alert?.link === "string" && /^https?:\/\//i.test(alert.link) ? alert.link : null;
  const openLink = useCallback(() => {
    if (link) Linking.openURL(link).catch(() => {});
  }, [link]);

  const nowEpoch = Date.now() / 1000;
  const status =
    typeof alert?.onsetEpoch === "number" && alert.onsetEpoch > nowEpoch
      ? `Starts ${formatEpochDateTime(alert.onsetEpoch, tzoffset)}`
      : typeof alert?.endsEpoch === "number" && alert.endsEpoch < nowEpoch
      ? "Ended"
      : "In effect now";

  useEffect(() => {
    if (current == null || !alert) return undefined;
    AccessibilityInfo.announceForAccessibility(
      [alert.event || alert.headline || "Weather alert", status].filter(Boolean).join(". ")
    );
    return undefined;
  }, [alert, current, status]);

  return (
    <Modal
      visible={current != null}
      animationType={reduceMotion ? "none" : "slide"}
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      {alert ? (
        <View style={styles.screen} accessibilityViewIsModal>
          <SkyBackground skyKey="storm" />
          <ScrollView contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + spacing.xxxl }}>
            <ScreenHeader title="Weather alert" subtitle={place} onBack={onClose} />
            <View style={styles.content}>
              <AppText style={styles.title} accessibilityRole="header">
                {alert.event || alert.headline || "Weather alert"}
              </AppText>
              <View style={styles.chip}>
                <Icon name="alert" size={16} color={colors.warning} />
                <AppText style={styles.chipText}>{status}</AppText>
              </View>

              <GlassCard style={styles.card}>
                {alert.headline && alert.headline !== alert.event ? (
                  <>
                    <Row label="Summary" value={alert.headline} />
                    <Divider />
                  </>
                ) : null}
                <Row label="Starts" value={formatEpochDateTime(alert.onsetEpoch, tzoffset)} />
                <Divider />
                <Row label="Ends" value={formatEpochDateTime(alert.endsEpoch, tzoffset)} />
                <Divider />
                <Row label="Source" value="Issuing agency, via Visual Crossing" />
              </GlassCard>

              {alert.description ? (
                <View style={styles.bulletin}>
                  <AppText style={styles.bulletinTitle} accessibilityRole="header">
                    Alert bulletin
                  </AppText>
                  <AppText style={styles.body}>{alert.description.trim()}</AppText>
                  <AppText style={styles.muted}>
                    Provider text appears verbatim, in the language supplied by the issuing agency.
                  </AppText>
                </View>
              ) : null}

              {link ? <PillButton label="Read the full alert" variant="secondary" onPress={openLink} /> : null}
            </View>
          </ScrollView>
          <TopFade height={insets.top + spacing.lg} />
        </View>
      ) : null}
    </Modal>
  );
};

export default AlertDetail;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: spacing.page, paddingTop: spacing.lg, gap: spacing.lg },
  title: { ...text.displayTitle, color: colors.textPrimary },
  chip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.warningFill,
  },
  chipText: { ...text.label, color: colors.warning },
  card: { gap: spacing.md, marginTop: spacing.sm },
  row: { gap: 2 },
  rowLabel: { ...text.caption, color: colors.textSecondary },
  rowValue: { ...text.bodyStrong, color: colors.textPrimary },
  bulletin: { gap: spacing.sm, marginTop: spacing.sm },
  bulletinTitle: { ...text.heading, color: colors.textPrimary },
  body: { ...text.body, color: colors.textPrimary },
  muted: { ...text.caption, color: colors.textSecondary },
});
