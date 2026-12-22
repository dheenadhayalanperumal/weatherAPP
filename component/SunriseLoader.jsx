import React, { useEffect, useRef, useState } from "react";
import { View, Animated, Easing, AccessibilityInfo, StyleSheet } from "react-native";
import AppText from "./AppText";
import { colors, spacing, text } from "../theme";

// L03 (cold-launch full sunrise) and L03b (compact dawn switch loader).
// Built strictly with built-in RN primitives, native-driver opacity/transform
// animations, and CSS linear-gradient washes (no SVG, Lottie, or Reanimated).

const ENTER_MS = 240;
const RISE_CYCLE_MS = 3400; // L03 full sunrise ascent along the sky arc
const COMPACT_RISE_MS = 2000; // L03b faster centered dawn rise for city switches
const RAY_SPIN_MS = 12000;
const GLOW_HALF_MS = 1100;
const DOT_CYCLE_MS = 1200;

const RAY_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

// L03 geometry: sun orbits a pivot centred on the horizon line inside an
// overflow-hidden upper sky stage, so it genuinely emerges from the horizon.
const ARC_DIAMETER = 196;
const ARC_RADIUS = ARC_DIAMETER / 2;
const SUN_SIZE = 44;
const RAY_BOX = 84;

// L03b compact geometry.
const MINI_SUN_SIZE = 34;
const MINI_RAY_BOX = 66;
const MINI_STAGE_W = 180;
const MINI_STAGE_H = 88;

// Tracks OS Reduce Motion so looping sunrise motion settles into a calm static
// morning-crest frame.
const useReduceMotion = () => {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduced(Boolean(enabled));
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
      setReduced(Boolean(enabled));
    });
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  return reduced;
};

const useEntryFade = (reduceMotion) => {
  const opacity = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;

  useEffect(() => {
    opacity.stopAnimation();
    if (reduceMotion) {
      opacity.setValue(1);
      return undefined;
    }
    const anim = Animated.timing(opacity, {
      toValue: 1,
      duration: ENTER_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [opacity, reduceMotion]);

  return opacity;
};

// Layered sun orb with soft amber corona rings and gently rotating pill rays.
const SunOrb = ({ size, rayBox, raySpin, glowPulse, reduceMotion }) => {
  const rayRotate = raySpin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  // Soft layered glow stops fall back cleanly if radial-gradient isn't drawn.
  const outerScale = reduceMotion
    ? 1
    : glowPulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.14] });
  const outerOpacity = reduceMotion
    ? 0.72
    : glowPulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0.9] });

  const midScale = reduceMotion
    ? 1
    : glowPulse.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.1] });

  const rayLen = Math.round(size * 0.24);
  const rayThick = 2.5;
  const center = rayBox / 2;

  return (
    <View style={{ width: rayBox, height: rayBox, alignItems: "center", justifyContent: "center" }}>
      {/* Outer warm atmospheric corona (soft radial falloff, no hard edge) */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.sunHaloOuter,
          {
            width: size * 3.1,
            height: size * 3.1,
            borderRadius: size * 1.55,
            opacity: outerOpacity,
            transform: [{ scale: outerScale }],
          },
        ]}
      />
      {/* Mid luminous glow */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.sunHaloMid,
          {
            width: size * 1.9,
            height: size * 1.9,
            borderRadius: size * 0.95,
            transform: [{ scale: midScale }],
          },
        ]}
      />
      {/* Rotating delicate sun rays */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.rayRing,
          { width: rayBox, height: rayBox, transform: [{ rotate: rayRotate }] },
        ]}
      >
        {RAY_ANGLES.map((deg) => (
          <View
            key={deg}
            style={[
              styles.rayArm,
              {
                width: rayBox,
                height: rayBox,
                transform: [{ rotate: `${deg}deg` }],
              },
            ]}
          >
            <View
              style={[
                styles.rayTick,
                {
                  top: Math.max(0, center - size / 2 - rayLen - 5),
                  width: rayThick,
                  height: rayLen,
                  borderRadius: rayThick / 2,
                  opacity: 0.85,
                },
              ]}
            />
          </View>
        ))}
      </Animated.View>
      {/* Radiant golden core */}
      <View
        pointerEvents="none"
        style={[
          styles.sunCore,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
          },
        ]}
      />
    </View>
  );
};

// Minimal 3-dot breathing indicator beneath the copy.
const PulseDots = ({ reduceMotion }) => {
  const dot0 = useRef(new Animated.Value(reduceMotion ? 0.7 : 0.25)).current;
  const dot1 = useRef(new Animated.Value(reduceMotion ? 0.7 : 0.25)).current;
  const dot2 = useRef(new Animated.Value(reduceMotion ? 0.7 : 0.25)).current;

  useEffect(() => {
    const vals = [dot0, dot1, dot2];
    if (reduceMotion) {
      vals.forEach((v) => {
        v.stopAnimation();
        v.setValue(0.65);
      });
      return undefined;
    }

    const timers = [];
    const loops = vals.map((v, idx) => {
      v.setValue(0.25);
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(v, {
            toValue: 1,
            duration: DOT_CYCLE_MS * 0.35,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(v, {
            toValue: 0.25,
            duration: DOT_CYCLE_MS * 0.45,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.delay(DOT_CYCLE_MS * 0.2),
        ])
      );
      if (idx === 0) loop.start();
      else timers.push(setTimeout(() => loop.start(), idx * 190));
      return loop;
    });

    return () => {
      timers.forEach(clearTimeout);
      loops.forEach((l) => l.stop());
      vals.forEach((v) => v.stopAnimation());
    };
  }, [reduceMotion, dot0, dot1, dot2]);

  return (
    <View style={styles.dotsRow} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[dot0, dot1, dot2].map((val, idx) => (
        <Animated.View
          key={idx}
          style={[
            styles.dot,
            {
              opacity: val,
              transform: [
                {
                  scale: val.interpolate({
                    inputRange: [0.25, 1],
                    outputRange: [0.8, 1.2],
                  }),
                },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
};

// L03 · Full cold-launch atmospheric sunrise arc animation.
const FullSunriseLoader = ({ title, body, insetTop, insetBottom, reduceMotion }) => {
  const enterOpacity = useEntryFade(reduceMotion);
  const rise = useRef(new Animated.Value(reduceMotion ? 0.58 : 0)).current;
  const raySpin = useRef(new Animated.Value(0)).current;
  const glowPulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      rise.stopAnimation();
      raySpin.stopAnimation();
      glowPulse.stopAnimation();
      rise.setValue(0.58);
      raySpin.setValue(0);
      glowPulse.setValue(0.6);
      return undefined;
    }

    rise.setValue(0);
    const riseLoop = Animated.loop(
      Animated.timing(rise, {
        toValue: 1,
        duration: RISE_CYCLE_MS,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      })
    );

    raySpin.setValue(0);
    const spinLoop = Animated.loop(
      Animated.timing(raySpin, {
        toValue: 1,
        duration: RAY_SPIN_MS,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    glowPulse.setValue(0);
    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowPulse, {
          toValue: 1,
          duration: GLOW_HALF_MS,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(glowPulse, {
          toValue: 0,
          duration: GLOW_HALF_MS,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    riseLoop.start();
    spinLoop.start();
    glowLoop.start();

    return () => {
      riseLoop.stop();
      spinLoop.stop();
      glowLoop.stop();
      rise.stopAnimation();
      raySpin.stopAnimation();
      glowPulse.stopAnimation();
    };
  }, [reduceMotion, rise, raySpin, glowPulse]);

  // Sun travels along the upper semicircular arc: emerges from below the
  // left horizon (-105deg), crests bright morning sky (0deg), gently fades out
  // as it glides past morning peak (+26deg) so every cycle feels like sunrise.
  const arcRotate = reduceMotion
    ? "-22deg"
    : rise.interpolate({
        inputRange: [0, 0.76, 1],
        outputRange: ["-108deg", "-10deg", "22deg"],
      });

  const counterRotate = reduceMotion
    ? "22deg"
    : rise.interpolate({
        inputRange: [0, 0.76, 1],
        outputRange: ["108deg", "10deg", "-22deg"],
      });

  const sunOpacity = reduceMotion
    ? 1
    : rise.interpolate({
        inputRange: [0, 0.14, 0.78, 0.96, 1],
        outputRange: [0, 1, 1, 0, 0],
      });

  // Warm dawn atmospheric sky wash blooms as the sun crests the horizon.
  const dawnOpacity = reduceMotion
    ? 0.55
    : rise.interpolate({
        inputRange: [0, 0.25, 0.62, 0.85, 1],
        outputRange: [0.08, 0.55, 0.78, 0.28, 0.08],
      });

  const reflectionOpacity = reduceMotion
    ? 0.65
    : rise.interpolate({
        inputRange: [0, 0.2, 0.58, 0.86, 1],
        outputRange: [0.1, 0.75, 0.95, 0.25, 0.1],
      });

  const reflectionScaleX = reduceMotion
    ? 1
    : rise.interpolate({
        inputRange: [0, 0.55, 1],
        outputRange: [0.55, 1.12, 0.7],
      });

  return (
    <Animated.View style={[styles.root, { opacity: enterOpacity }]}>
      {/* Full-screen warm dawn glow behind the sunrise stage */}
      <Animated.View
        pointerEvents="none"
        style={[styles.dawnWash, { opacity: dawnOpacity }]}
      />

      <View
        style={[
          styles.centerWrap,
          { paddingTop: insetTop + spacing.xxxl, paddingBottom: insetBottom + spacing.xl },
        ]}
      >
        {/* Sunrise stage: upper sky clipped sharply at the horizon line */}
        <View
          style={styles.stage}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={title}
        >
          <View style={styles.skyClip} pointerEvents="none">
            {/* Soft horizon dome glow */}
            <Animated.View style={[styles.horizonBloom, { opacity: dawnOpacity }]} />

            {/* Subtle semicircular dashed path mirroring sunrise trajectory */}
            <View style={styles.arcTrack} />

            {/* Rising sun mounted on pivot centred on the horizon line */}
            <Animated.View
              style={[
                styles.pivot,
                {
                  opacity: sunOpacity,
                  transform: [{ rotate: arcRotate }],
                },
              ]}
            >
              <Animated.View
                style={[
                  styles.sunCarrier,
                  { transform: [{ rotate: counterRotate }] },
                ]}
              >
                <SunOrb
                  size={SUN_SIZE}
                  rayBox={RAY_BOX}
                  raySpin={raySpin}
                  glowPulse={glowPulse}
                  reduceMotion={reduceMotion}
                />
              </Animated.View>
            </Animated.View>
          </View>

          {/* Crisp tapered horizon line */}
          <View style={styles.horizonLine} pointerEvents="none" />

          {/* Calm shimmer reflection bars beneath the horizon */}
          <View style={styles.reflectionWrap} pointerEvents="none">
            <Animated.View
              style={[
                styles.reflectionBar,
                styles.reflectionTop,
                { opacity: reflectionOpacity, transform: [{ scaleX: reflectionScaleX }] },
              ]}
            />
            <Animated.View
              style={[
                styles.reflectionBar,
                styles.reflectionMid,
                { opacity: reflectionOpacity, transform: [{ scaleX: reflectionScaleX }] },
              ]}
            />
            <Animated.View
              style={[
                styles.reflectionBar,
                styles.reflectionLow,
                { opacity: reflectionOpacity, transform: [{ scaleX: reflectionScaleX }] },
              ]}
            />
          </View>
        </View>

        {/* Live status copy */}
        <View accessibilityLiveRegion="polite" style={[styles.copy, styles.copyPad]}>
          <AppText style={styles.title} accessibilityRole="header">
            {title}
          </AppText>
          {body ? <AppText style={styles.body}>{body}</AppText> : null}
        </View>

        <PulseDots reduceMotion={reduceMotion} />
      </View>
    </Animated.View>
  );
};

// L03b · Compact centered sunrise loader for city switches & location lookups.
const CompactSunriseLoader = ({ title, body, insetTop, insetBottom, reduceMotion }) => {
  const enterOpacity = useEntryFade(reduceMotion);
  const rise = useRef(new Animated.Value(reduceMotion ? 0.65 : 0)).current;
  const raySpin = useRef(new Animated.Value(0)).current;
  const glowPulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      rise.stopAnimation();
      raySpin.stopAnimation();
      glowPulse.stopAnimation();
      rise.setValue(0.65);
      raySpin.setValue(0);
      glowPulse.setValue(0.6);
      return undefined;
    }

    rise.setValue(0);
    const riseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(rise, {
          toValue: 1,
          duration: COMPACT_RISE_MS * 0.56,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(rise, {
          toValue: 0,
          duration: COMPACT_RISE_MS * 0.44,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    raySpin.setValue(0);
    const spinLoop = Animated.loop(
      Animated.timing(raySpin, {
        toValue: 1,
        duration: RAY_SPIN_MS * 0.75,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    glowPulse.setValue(0);
    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowPulse, {
          toValue: 1,
          duration: GLOW_HALF_MS * 0.85,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(glowPulse, {
          toValue: 0,
          duration: GLOW_HALF_MS * 0.85,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    riseLoop.start();
    spinLoop.start();
    glowLoop.start();

    return () => {
      riseLoop.stop();
      spinLoop.stop();
      glowLoop.stop();
      rise.stopAnimation();
      raySpin.stopAnimation();
      glowPulse.stopAnimation();
    };
  }, [reduceMotion, rise, raySpin, glowPulse]);

  const sunTranslateY = reduceMotion
    ? 6
    : rise.interpolate({
        inputRange: [0, 1],
        outputRange: [28, 4],
      });

  const haloOpacity = reduceMotion
    ? 0.5
    : rise.interpolate({
        inputRange: [0, 1],
        outputRange: [0.18, 0.72],
      });

  return (
    <Animated.View style={[styles.root, { opacity: enterOpacity }]}>
      <View
        style={[
          styles.centerWrap,
          { paddingTop: insetTop + spacing.xxxl, paddingBottom: insetBottom + spacing.xl },
        ]}
      >
        <View
          style={styles.compactCard}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={title}
        >
          <View style={styles.miniSkyClip} pointerEvents="none">
            <Animated.View style={[styles.miniBloom, { opacity: haloOpacity }]} />
            <Animated.View
              style={[
                styles.miniSunWrap,
                { transform: [{ translateY: sunTranslateY }] },
              ]}
            >
              <SunOrb
                size={MINI_SUN_SIZE}
                rayBox={MINI_RAY_BOX}
                raySpin={raySpin}
                glowPulse={glowPulse}
                reduceMotion={reduceMotion}
              />
            </Animated.View>
          </View>
          <View style={styles.miniHorizon} pointerEvents="none" />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.reflectionBar,
              styles.miniReflection,
              {
                opacity: haloOpacity,
                transform: [
                  {
                    scaleX: reduceMotion
                      ? 1
                      : rise.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1.1] }),
                  },
                ],
              },
            ]}
          />
        </View>

        <View accessibilityLiveRegion="polite" style={[styles.copy, styles.copyPad]}>
          <AppText style={styles.title} accessibilityRole="header">
            {title}
          </AppText>
          {body ? <AppText style={styles.body}>{body}</AppText> : null}
        </View>

        <PulseDots reduceMotion={reduceMotion} />
      </View>
    </Animated.View>
  );
};

// Public component dispatching between L03 (cold launch) and L03b (switch).
const SunriseLoader = ({ variant = "l03", title, body, insetTop = 0, insetBottom = 0 }) => {
  const reduceMotion = useReduceMotion();

  if (variant === "l03b") {
    return (
      <CompactSunriseLoader
        key="l03b"
        title={title}
        body={body}
        insetTop={insetTop}
        insetBottom={insetBottom}
        reduceMotion={reduceMotion}
      />
    );
  }

  return (
    <FullSunriseLoader
      key="l03"
      title={title}
      body={body}
      insetTop={insetTop}
      insetBottom={insetBottom}
      reduceMotion={reduceMotion}
    />
  );
};

export default SunriseLoader;

const styles = StyleSheet.create({
  root: { flex: 1 },
  dawnWash: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    experimental_backgroundImage:
      "linear-gradient(180deg, rgba(10, 20, 38, 0) 12%, rgba(255, 148, 82, 0.08) 40%, rgba(255, 198, 108, 0.18) 49%, rgba(255, 140, 72, 0.06) 59%, rgba(10, 20, 38, 0) 78%)",
  },
  centerWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.lg,
  },

  // L03 full sunrise stage
  stage: {
    width: "100%",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  skyClip: {
    width: "100%",
    height: 184,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  horizonBloom: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    experimental_backgroundImage:
      "radial-gradient(ellipse 52% 76% at 50% 100%, rgba(255, 206, 112, 0.34) 0%, rgba(255, 166, 78, 0.14) 44%, rgba(255, 140, 68, 0.0) 76%)",
  },
  arcTrack: {
    position: "absolute",
    bottom: -ARC_RADIUS,
    width: ARC_DIAMETER,
    height: ARC_DIAMETER,
    borderRadius: ARC_RADIUS,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "rgba(255, 255, 255, 0.28)",
  },
  // Invisible square centred on the horizon line whose top edge sits at the arc rim.
  pivot: {
    position: "absolute",
    bottom: -ARC_RADIUS,
    width: ARC_DIAMETER,
    height: ARC_DIAMETER,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  sunCarrier: {
    marginTop: -RAY_BOX / 2,
  },
  horizonLine: {
    width: 268,
    height: 1.5,
    borderRadius: 1,
    experimental_backgroundImage:
      "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,220,148,0.72) 30%, rgba(255,244,210,0.92) 50%, rgba(255,220,148,0.72) 70%, rgba(255,255,255,0) 100%)",
  },
  reflectionWrap: {
    width: 180,
    alignItems: "center",
    gap: 6,
    marginTop: 10,
  },
  reflectionBar: {
    height: 2.5,
    borderRadius: 2,
    experimental_backgroundImage:
      "linear-gradient(90deg, rgba(255,214,128,0) 0%, rgba(255,226,158,0.8) 50%, rgba(255,214,128,0) 100%)",
  },
  reflectionTop: { width: 112 },
  reflectionMid: { width: 76 },
  reflectionLow: { width: 44 },

  // Shared sun orb
  sunHaloOuter: {
    position: "absolute",
    experimental_backgroundImage:
      "radial-gradient(circle, rgba(255, 214, 128, 0.42) 0%, rgba(255, 176, 76, 0.16) 42%, rgba(255, 152, 64, 0) 72%)",
  },
  sunHaloMid: {
    position: "absolute",
    experimental_backgroundImage:
      "radial-gradient(circle, rgba(255, 238, 186, 0.52) 0%, rgba(255, 202, 102, 0.22) 48%, rgba(255, 176, 76, 0) 78%)",
  },
  rayRing: {
    position: "absolute",
  },
  rayArm: {
    position: "absolute",
    top: 0,
    left: 0,
    alignItems: "center",
  },
  rayTick: {
    position: "absolute",
    backgroundColor: "rgba(255, 232, 174, 0.9)",
  },
  sunCore: {
    experimental_backgroundImage:
      "linear-gradient(180deg, #FFF7DC 0%, #FFD472 58%, #FF9F43 100%)",
  },

  // L03b compact frosted sunrise badge
  compactCard: {
    width: MINI_STAGE_W,
    alignItems: "center",
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    borderRadius: 32,
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassStroke,
    marginBottom: spacing.xs,
    overflow: "hidden",
  },
  miniSkyClip: {
    width: MINI_STAGE_W - spacing.lg * 2,
    height: MINI_STAGE_H,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  miniBloom: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    experimental_backgroundImage:
      "radial-gradient(ellipse 72% 88% at 50% 100%, rgba(255, 212, 118, 0.48) 0%, rgba(255, 176, 82, 0.18) 46%, rgba(255, 148, 68, 0) 78%)",
  },
  miniSunWrap: {
    marginBottom: -MINI_RAY_BOX / 2 + 12,
  },
  miniHorizon: {
    width: MINI_STAGE_W - spacing.xl * 2,
    height: 1.5,
    borderRadius: 1,
    experimental_backgroundImage:
      "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,226,162,0.8) 50%, rgba(255,255,255,0) 100%)",
  },
  miniReflection: {
    width: 72,
    marginTop: 7,
  },

  // Shared typography & dots
  copy: { alignItems: "center", gap: spacing.xs + 2 },
  copyPad: { paddingHorizontal: spacing.page },
  title: { ...text.title, color: colors.textPrimary, textAlign: "center" },
  body: { ...text.body, color: colors.textSecondary, textAlign: "center" },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.warning,
  },
});
