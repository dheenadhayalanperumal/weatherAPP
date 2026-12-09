import React, { useEffect, useRef, useState } from "react";
import { View, Image, Animated, Easing, StyleSheet } from "react-native";
import { SKY_GRADIENTS, SCRIM, skyKeyFor } from "../theme";
import skyPhotos from "./skyPhotos";

const CROSSFADE_MS = 600;

// Full-bleed sky behind every V2 screen: the condition's photo (Figma
// "Sky asset / …") under the "Readability scrim". When the condition changes
// — a new city, a refresh that turns sunny to rain — the new sky fades in over
// the previous one rather than cutting.
//
// Under the photo, a gradient sampled from it is drawn with React Native's
// built-in CSS gradients (new architecture only — this project has
// `newArchEnabled=true`), with a solid colour beneath for any renderer
// without gradient support. It shows if a photo is missing or still decoding.
const SkyBackground = ({ icon, skyKey }) => {
  const key = skyKey ?? skyKeyFor(icon);
  const [top, mid, bottom] = SKY_GRADIENTS[key] ?? SKY_GRADIENTS.neutralNight;

  // The sky being faded out, kept on screen beneath the incoming one.
  const [previousKey, setPreviousKey] = useState(null);
  const shownKey = useRef(key);
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (shownKey.current === key) return;
    setPreviousKey(shownKey.current);
    shownKey.current = key;
    fade.stopAnimation();
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: CROSSFADE_MS,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setPreviousKey(null);
    });
  }, [key, fade]);

  const previousPhoto = previousKey ? skyPhotos[previousKey] : null;
  const photo = skyPhotos[key];

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: mid,
            experimental_backgroundImage: `linear-gradient(180deg, ${top} 0%, ${mid} 50%, ${bottom} 100%)`,
          },
        ]}
      />
      {previousPhoto ? (
        <Image source={previousPhoto} style={StyleSheet.absoluteFill} resizeMode="cover" fadeDuration={0} />
      ) : null}
      {photo ? (
        <Animated.Image
          source={photo}
          style={[StyleSheet.absoluteFill, { opacity: fade }]}
          resizeMode="cover"
          fadeDuration={0}
        />
      ) : null}
      <View style={[StyleSheet.absoluteFill, { experimental_backgroundImage: SCRIM }]} />
    </View>
  );
};

export default React.memo(SkyBackground);
