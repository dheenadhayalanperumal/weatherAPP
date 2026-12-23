import { useMemo } from "react";
import { useSelector } from "react-redux";

// Display-unit conversion. The forecast always arrives in metric; these turn
// it into whatever the user picked in Settings.

const toF = (c) => (c * 9) / 5 + 32;

const WIND = {
  kmh: { label: "km/h", long: "Kilometres per hour (km/h)", convert: (v) => v },
  mph: { label: "mph", long: "Miles per hour (mph)", convert: (v) => v / 1.609344 },
  ms: { label: "m/s", long: "Metres per second (m/s)", convert: (v) => v / 3.6 },
};

export const TEMP_OPTIONS = [
  { value: "C", label: "Celsius (°C)" },
  { value: "F", label: "Fahrenheit (°F)" },
];
export const WIND_OPTIONS = Object.entries(WIND).map(([value, w]) => ({ value, label: w.long }));

export const useUnits = () => {
  const units = useSelector((state) => state.weather.units);
  return useMemo(() => {
    const wind = WIND[units.wind] ?? WIND.kmh;
    const tempUnitLetter = units.temp === "F" ? "F" : "C";
    const tempUnitLabel = units.temp === "F" ? "Fahrenheit" : "Celsius";
    const tempValue = (c) => (typeof c === "number" ? Math.round(units.temp === "F" ? toF(c) : c) : null);
    return {
      units,
      tempUnitLabel,
      tempUnitLetter,
      tempUnit: `°${tempUnitLetter}`,
      // "28°C" / "82°F" so the home reading names the chosen unit.
      temp: (c) => {
        const v = tempValue(c);
        return v == null ? "—" : `${v}°${tempUnitLetter}`;
      },
      tempSpoken: (c) => {
        const v = tempValue(c);
        return v == null ? "unavailable" : `${v} degrees ${tempUnitLabel}`;
      },
      tempValue,
      windUnit: wind.label,
      windValue: (kmh) => (typeof kmh === "number" ? Math.round(wind.convert(kmh)) : null),
    };
  }, [units]);
};
