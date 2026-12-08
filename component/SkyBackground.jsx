import React from "react";
import { View, Image, StyleSheet } from "react-native";
import { SKY_GRADIENTS, SCRIM, skyKeyFor } from "../theme";
import skyPhotos from "./skyPhotos";

// Full-bleed sky behind every V2 screen: the condition's photo (Figma
// "Weather photography / …") under the "Readability scrim".
//
// Where a photo is not bundled, a gradient sampled from it stands in, drawn
// with React Native's built-in CSS gradients (new architecture only — this
// project has `newArchEnabled=true`). A solid colour underneath covers any
// renderer without gradient support.
const SkyBackground = ({ icon, skyKey }) => {
  const key = skyKey ?? skyKeyFor(icon);
  const [top, mid, bottom] = SKY_GRADIENTS[key] ?? SKY_GRADIENTS.neutralNight;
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
      {photo ? <Image source={photo} style={StyleSheet.absoluteFill} resizeMode="cover" fadeDuration={250} /> : null}
      <View style={[StyleSheet.absoluteFill, { experimental_backgroundImage: SCRIM }]} />
    </View>
  );
};

export default React.memo(SkyBackground);
