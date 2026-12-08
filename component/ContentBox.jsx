import React from "react";
import { View, StyleSheet } from "react-native";
import { useSelector } from "react-redux";
import AppText from "./AppText";
import Icon from "./Icon";
import { GlassCard } from "./Glass";
import { useUnits } from "./units";
import { compassPoint, round } from "./dateUtils";
import { colors, spacing, text } from "../theme";

const Stat = ({ icon, value, label, a11y }) => (
  <View style={styles.stat} accessible accessibilityLabel={a11y}>
    <Icon name={icon} size={24} color={colors.textPrimary} />
    <AppText style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
      {value}
    </AppText>
    <AppText style={styles.label} numberOfLines={1}>
      {label}
    </AppText>
  </View>
);

// Figma "Key metrics": rain chance · humidity · wind, in one glass card.
const ContentBox = () => {
  const current = useSelector((state) => state.weather.data?.currentConditions);
  const today = useSelector((state) => state.weather.data?.days?.[0]);
  const u = useUnits();
  if (!current) return null;

  // Current-hour probability where the station reports one, else the day's.
  const rain = round(current.precipprob ?? today?.precipprob);
  const humidity = round(current.humidity);
  const wind = u.windValue(current.windspeed);
  const dir = compassPoint(current.winddir);

  return (
    <GlassCard style={styles.card}>
      <Stat
        icon="droplet"
        value={rain == null ? "—" : `${rain}%`}
        label="Rain chance"
        a11y={`Rain chance ${rain == null ? "unavailable" : `${rain} percent`}`}
      />
      <Stat
        icon="droplet"
        value={humidity == null ? "—" : `${humidity}%`}
        label="Humidity"
        a11y={`Humidity ${humidity == null ? "unavailable" : `${humidity} percent`}`}
      />
      <Stat
        icon="wind"
        value={wind == null ? "—" : `${wind} ${u.windUnit}`}
        label={dir ? `Wind · ${dir}` : "Wind"}
        a11y={`Wind ${wind == null ? "unavailable" : `${wind} ${u.windUnit}`}${dir ? ` from the ${dir}` : ""}`}
      />
    </GlassCard>
  );
};

export default ContentBox;

const styles = StyleSheet.create({
  card: { flexDirection: "row", paddingVertical: spacing.xl, paddingHorizontal: spacing.sm },
  stat: { flex: 1, alignItems: "center", gap: spacing.xs + 2 },
  value: { ...text.numeral, color: colors.textPrimary, marginTop: spacing.xs },
  label: { ...text.caption, color: colors.textSecondary },
});
