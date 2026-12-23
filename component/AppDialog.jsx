import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Pressable,
  Modal,
  BackHandler,
  ScrollView,
  AccessibilityInfo,
  findNodeHandle,
  Animated,
  Easing,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppText from "./AppText";
import Icon from "./Icon";
import { PillButton } from "./Glass";
import { colors, spacing, radius, text, MIN_TOUCH_TARGET } from "../theme";

const DialogContext = createContext(null);

// App-wide glass sheet. Native Alert dialogs are system chrome — white cards
// and teal actions — and sit outside the sky-and-glass theme.
export const useAppDialog = () => {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error("useAppDialog must be used inside DialogProvider");
  }
  return ctx;
};

export const DialogProvider = ({ children }) => {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [dialog, setDialog] = useState(null);
  const [open, setOpen] = useState(false);
  const lastDialog = useRef(null);
  const titleRef = useRef(null);
  const openRef = useRef(false);
  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(28)).current;
  const reduceMotionRef = useRef(false);

  if (dialog) lastDialog.current = dialog;
  const shown = dialog ?? lastDialog.current;

  const hideDialog = useCallback(() => setDialog(null), []);
  const showDialog = useCallback((next) => setDialog(next), []);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        reduceMotionRef.current = enabled;
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
      reduceMotionRef.current = enabled;
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (dialog) {
      openRef.current = true;
      setOpen(true);
      fade.stopAnimation();
      slide.stopAnimation();
      const reduce = reduceMotionRef.current;
      fade.setValue(reduce ? 1 : 0);
      slide.setValue(reduce ? 0 : 28);
      const anim = Animated.parallel([
        Animated.timing(fade, {
          toValue: 1,
          duration: reduce ? 0 : 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(slide, {
          toValue: 0,
          duration: reduce ? 0 : 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);
      anim.start();
      return () => anim.stop();
    }
    if (!openRef.current) return undefined;
    const reduce = reduceMotionRef.current;
    const anim = Animated.parallel([
      Animated.timing(fade, {
        toValue: 0,
        duration: reduce ? 0 : 140,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(slide, {
        toValue: 28,
        duration: reduce ? 0 : 160,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start(({ finished }) => {
      if (!finished) return;
      openRef.current = false;
      setOpen(false);
    });
    return () => anim.stop();
  }, [dialog, fade, slide]);

  useEffect(() => {
    if (!open) return undefined;
    const id = setTimeout(() => {
      const node = titleRef.current ? findNodeHandle(titleRef.current) : null;
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
      else if (dialog) {
        AccessibilityInfo.announceForAccessibility(
          [dialog.title, dialog.message].filter(Boolean).join(". ")
        );
      }
    }, 250);
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      hideDialog();
      return true;
    });
    return () => {
      clearTimeout(id);
      sub.remove();
    };
  }, [dialog, hideDialog, open]);

  const value = useMemo(() => ({ showDialog, hideDialog, open }), [showDialog, hideDialog, open]);
  const options = shown?.options ?? [];
  const chooser = options.some((option) => option.selected != null);
  const dismissLabel = shown?.cancelLabel ?? (options.length > 0 ? "Close" : null);

  const choose = (option) => {
    hideDialog();
    option.onPress?.();
  };

  return (
    <DialogContext.Provider value={value}>
      {children}
      <Modal
        visible={open}
        transparent
        animationType="none"
        onRequestClose={hideDialog}
        statusBarTranslucent
        navigationBarTranslucent
      >
        {shown ? (
          <View style={styles.overlay} accessibilityViewIsModal>
            <Animated.View
              style={[styles.scrim, { opacity: fade }]}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Pressable
                style={StyleSheet.absoluteFill}
                onPress={hideDialog}
                accessible={false}
                importantForAccessibility="no"
              />
            </Animated.View>
            <Animated.View
              style={[
                styles.sheet,
                {
                  marginBottom: Math.max(insets.bottom, spacing.xl) + spacing.lg,
                  maxHeight: height * 0.78,
                  opacity: fade,
                  transform: [{ translateY: slide }],
                },
              ]}
            >
              <AppText
                ref={titleRef}
                style={styles.title}
                accessibilityRole="header"
                accessible
                accessibilityLabel={[shown.title, shown.message].filter(Boolean).join(". ")}
              >
                {shown.title}
              </AppText>
              <ScrollView
                bounces={false}
                keyboardShouldPersistTaps="handled"
                style={styles.scroller}
                contentContainerStyle={styles.body}
              >
                {shown.message ? <AppText style={styles.message}>{shown.message}</AppText> : null}

                {options.length > 0 ? (
                  <View
                    style={styles.options}
                    accessibilityRole={chooser ? "radiogroup" : undefined}
                    accessibilityLabel={chooser ? shown.title : undefined}
                  >
                    {options.map((option) => (
                      <Pressable
                        key={option.label}
                        onPress={() => choose(option)}
                        accessibilityRole={option.selected != null ? "radio" : "button"}
                        accessibilityLabel={
                          option.selected ? `${option.label}, selected` : option.label
                        }
                        accessibilityHint={option.hint}
                        accessibilityState={
                          option.selected != null
                            ? { selected: option.selected, checked: option.selected }
                            : undefined
                        }
                        style={({ pressed }) => [
                          styles.option,
                          option.selected && styles.optionSelected,
                          option.destructive && styles.optionDestructive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <AppText
                          style={[
                            styles.optionLabel,
                            option.destructive && styles.destructive,
                            option.selected && styles.optionLabelSelected,
                          ]}
                        >
                          {option.label}
                        </AppText>
                        {chooser ? (
                          <View style={styles.checkSlot}>
                            {option.selected ? <Icon name="check" size={20} color={colors.accent} /> : null}
                          </View>
                        ) : null}
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </ScrollView>

              {options.length === 0 ? (
                <PillButton label={shown.confirmLabel ?? "Done"} onPress={hideDialog} />
              ) : null}

              {dismissLabel ? (
                <Pressable
                  onPress={hideDialog}
                  accessibilityRole="button"
                  accessibilityLabel={dismissLabel}
                  style={({ pressed }) => [styles.dismiss, pressed && styles.pressed]}
                >
                  <AppText style={styles.dismissLabel}>{dismissLabel}</AppText>
                </Pressable>
              ) : null}
            </Animated.View>
          </View>
        ) : null}
      </Modal>
    </DialogContext.Provider>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.dialogScrim,
  },
  sheet: {
    marginHorizontal: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.dialogFill,
    borderWidth: 1,
    borderColor: colors.glassStroke,
  },
  scroller: { flexShrink: 1 },
  body: { gap: spacing.md, paddingBottom: spacing.xs },
  title: { ...text.heading, color: colors.textPrimary },
  message: { ...text.body, color: colors.textSecondary },
  options: { gap: spacing.sm },
  option: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassDivider,
  },
  optionSelected: {
    backgroundColor: colors.glassFillStrong,
    borderColor: colors.glassStroke,
  },
  optionDestructive: {
    borderColor: colors.dialogDangerStroke,
    backgroundColor: colors.dialogDangerFill,
  },
  optionLabel: { ...text.bodyStrong, color: colors.textPrimary, flex: 1 },
  optionLabelSelected: { color: colors.accent },
  destructive: { color: colors.danger },
  checkSlot: { width: 20, height: 20, alignItems: "center", justifyContent: "center" },
  dismiss: {
    minHeight: MIN_TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  dismissLabel: { ...text.bodyStrong, color: colors.textSecondary },
  pressed: { opacity: 0.7 },
});
