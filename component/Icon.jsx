import React from "react";
import { View, Text, Image } from "react-native";
import FIGMA_ICONS from "./figmaIcons";

// Line icons for the V2 design, drawn with plain Views.
//
// Figma uses a 1.5px outline set at 16–24px. The app has no icon font or SVG
// renderer, and adding either means rebuilding the native dev client, so these
// approximate the same glyphs from borders and rotated bars. Every icon is
// decorative — callers own the accessible name.

const Box = ({ size, children, style }) => (
  <View
    style={[{ width: size, height: size, alignItems: "center", justifyContent: "center" }, style]}
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    pointerEvents="none"
  >
    {children}
  </View>
);

const Bar = ({ w, h, color, style }) => (
  <View style={[{ position: "absolute", width: w, height: h, borderRadius: h / 2, backgroundColor: color }, style]} />
);

const Chevron = ({ s, sw, color, rotate }) => {
  const arm = s * 0.38;
  return (
    <View
      style={{
        width: arm,
        height: arm,
        borderTopWidth: sw,
        borderRightWidth: sw,
        borderColor: color,
        borderTopRightRadius: sw / 2,
        transform: [{ rotate }],
      }}
    />
  );
};

const Ring = ({ d, sw, color, style }) => (
  <View style={[{ width: d, height: d, borderRadius: d / 2, borderWidth: sw, borderColor: color }, style]} />
);

const LetterRing = ({ s, sw, c, ch }) => (
  <>
    <Ring d={s * 0.86} sw={sw} color={c} />
    <Text
      allowFontScaling={false}
      style={{ position: "absolute", color: c, fontSize: s * 0.52, lineHeight: s * 0.66, fontWeight: "700" }}
    >
      {ch}
    </Text>
  </>
);


// Outline cloud matching the Figma "Icon / cloud": two arcs over an open-top
// base. Each arc is clipped where the two circles meet, and at its own
// diameter, so no stroke crosses the inside of the cloud. `w` is the cloud's
// width; (x, y) is its top-left. Geometry is in units of `w`.
const CLOUD = { b: 0.42, r1: 0.21, r2: 0.32, base: 0.3, meet: 0.383 };
const Cloud = ({ x, y, w, sw, c }) => {
  const { b, r1, r2, base, meet } = CLOUD;
  const top = y - (b - r2) * w; // align the highest point of the cloud to y
  return (
    <>
      <View
        style={{
          position: "absolute",
          left: x,
          top: top + (b - r1) * w,
          width: meet * w,
          height: r1 * w,
          overflow: "hidden",
        }}
      >
        <Ring d={2 * r1 * w} sw={sw} color={c} />
      </View>
      <View
        style={{
          position: "absolute",
          left: x + meet * w,
          top,
          width: (1 - meet) * w,
          height: r2 * w,
          overflow: "hidden",
        }}
      >
        <Ring d={2 * r2 * w} sw={sw} color={c} style={{ marginLeft: (1 - 2 * r2 - meet) * w }} />
      </View>
      <View
        style={{
          position: "absolute",
          left: x,
          top: top + b * w,
          width: w,
          height: base * w,
          borderWidth: sw,
          borderTopWidth: 0,
          borderColor: c,
          borderBottomLeftRadius: (base * w) / 2,
          borderBottomRightRadius: (base * w) / 2,
        }}
      />
    </>
  );
};

// Height of a Cloud of width w (top of the big arc to the bottom of the base).
const cloudHeight = (w) => (CLOUD.r2 + CLOUD.base) * w;

// Short rays radiating from (cx, cy) between radius r0 and r1, at `angles`
// (degrees, 0 = up).
const Rays = ({ cx, cy, r0, r1, angles, sw, c }) =>
  angles.map((deg) => (
    <View
      key={deg}
      style={{
        position: "absolute",
        left: cx - r1,
        top: cy - r1,
        width: 2 * r1,
        height: 2 * r1,
        alignItems: "center",
        transform: [{ rotate: `${deg}deg` }],
      }}
    >
      <View style={{ width: sw, height: r1 - r0, borderRadius: sw, backgroundColor: c }} />
    </View>
  ));

// Slanted strokes under a cloud (rain), centred on xs.
const Drops = ({ xs, y, h, sw, c }) =>
  xs.map((x) => (
    <View
      key={x}
      style={{
        position: "absolute",
        left: x - sw / 2,
        top: y,
        width: sw,
        height: h,
        borderRadius: sw,
        backgroundColor: c,
        transform: [{ rotate: "18deg" }],
      }}
    />
  ));

const glyphs = {
  // ——— Weather glyphs (Figma "Icon / cloud | partly | rain | storm | snow | fog")
  cloud: (s, sw, c) => {
    const w = s * 0.84;
    return <Cloud x={s * 0.08} y={(s - cloudHeight(w)) / 2} w={w} sw={sw} c={c} />;
  },
  partly: (s, sw, c) => {
    const w = s * 0.72;
    const cloudTop = s * 0.36;
    const cx = s * 0.66;
    const cy = s * 0.3;
    const r = s * 0.14;
    return (
      <>
        {/* Sun peeking over the cloud: only the part above the cloud shows. */}
        <View
          style={{
            position: "absolute",
            left: cx - r,
            top: cy - r,
            width: 2 * r,
            height: cloudTop - (cy - r) - sw * 0.5,
            overflow: "hidden",
          }}
        >
          <Ring d={2 * r} sw={sw} color={c} />
        </View>
        <Rays cx={cx} cy={cy} r0={r + s * 0.06} r1={r + s * 0.13} angles={[-90, -45, 0, 45, 90]} sw={sw} c={c} />
        <Cloud x={s * 0.06} y={cloudTop} w={w} sw={sw} c={c} />
      </>
    );
  },
  rain: (s, sw, c) => {
    const w = s * 0.8;
    return (
      <>
        <Cloud x={s * 0.1} y={s * 0.1} w={w} sw={sw} c={c} />
        <Drops xs={[s * 0.34, s * 0.5, s * 0.66]} y={s * 0.71} h={s * 0.17} sw={sw} c={c} />
      </>
    );
  },
  storm: (s, sw, c) => {
    const w = s * 0.8;
    return (
      <>
        <Cloud x={s * 0.1} y={s * 0.08} w={w} sw={sw} c={c} />
        {/* Lightning bolt: down-left, across, down-left. */}
        <View style={{ position: "absolute", left: s * 0.54, top: s * 0.6, width: sw, height: s * 0.17, borderRadius: sw, backgroundColor: c, transform: [{ rotate: "25deg" }] }} />
        <View style={{ position: "absolute", left: s * 0.44, top: s * 0.75, width: s * 0.14, height: sw, borderRadius: sw, backgroundColor: c }} />
        <View style={{ position: "absolute", left: s * 0.5, top: s * 0.75, width: sw, height: s * 0.17, borderRadius: sw, backgroundColor: c, transform: [{ rotate: "25deg" }] }} />
      </>
    );
  },
  snow: (s, sw, c) => {
    const w = s * 0.8;
    const d = sw * 1.7;
    const dots = [
      [0.34, 0.73], [0.5, 0.73], [0.66, 0.73],
      [0.42, 0.87], [0.58, 0.87],
    ];
    return (
      <>
        <Cloud x={s * 0.1} y={s * 0.08} w={w} sw={sw} c={c} />
        {dots.map(([x, y]) => (
          <View
            key={`${x}${y}`}
            style={{ position: "absolute", left: s * x - d / 2, top: s * y - d / 2, width: d, height: d, borderRadius: d, backgroundColor: c }}
          />
        ))}
      </>
    );
  },
  fog: (s, sw, c) => {
    const w = s * 0.7;
    return (
      <>
        <Cloud x={s * 0.15} y={s * 0.1} w={w} sw={sw} c={c} />
        <Bar w={s * 0.8} h={sw} color={c} style={{ left: s * 0.1, top: s * 0.68 }} />
        <Bar w={s * 0.6} h={sw} color={c} style={{ left: s * 0.2, top: s * 0.82 }} />
      </>
    );
  },
  chevronRight: (s, sw, c) => (
    <View style={{ marginEnd: s * 0.12 }}>
      <Chevron s={s} sw={sw} color={c} rotate="45deg" />
    </View>
  ),
  back: (s, sw, c) => (
    <>
      <Bar w={s * 0.62} h={sw} color={c} />
      <View style={{ position: "absolute", left: s * 0.2 }}>
        <Chevron s={s * 1.05} sw={sw} color={c} rotate="-135deg" />
      </View>
    </>
  ),
  close: (s, sw, c) => (
    <>
      <Bar w={s * 0.66} h={sw} color={c} style={{ transform: [{ rotate: "45deg" }] }} />
      <Bar w={s * 0.66} h={sw} color={c} style={{ transform: [{ rotate: "-45deg" }] }} />
    </>
  ),
  plus: (s, sw, c) => (
    <>
      <Bar w={s * 0.62} h={sw} color={c} />
      <Bar w={sw} h={s * 0.62} color={c} />
    </>
  ),
  more: (s, sw, c) => (
    <View style={{ flexDirection: "row", gap: s * 0.12 }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ width: s * 0.14, height: s * 0.14, borderRadius: s, backgroundColor: c }} />
      ))}
    </View>
  ),
  check: (s, sw, c) => (
    <View
      style={{
        width: s * 0.3,
        height: s * 0.56,
        borderBottomWidth: sw,
        borderRightWidth: sw,
        borderColor: c,
        marginTop: -s * 0.12,
        transform: [{ rotate: "45deg" }],
      }}
    />
  ),
  search: (s, sw, c) => (
    <>
      <Ring d={s * 0.56} sw={sw} color={c} style={{ position: "absolute", top: s * 0.12, left: s * 0.12 }} />
      <Bar w={s * 0.3} h={sw} color={c} style={{ top: s * 0.72, left: s * 0.58, transform: [{ rotate: "45deg" }] }} />
    </>
  ),
  // Ring open between 12 and 3 o'clock, arrowhead on the 12 o'clock end.
  refresh: (s, sw, c) => (
    <>
      <View
        style={{
          width: s * 0.66,
          height: s * 0.66,
          borderRadius: s,
          borderWidth: sw,
          borderColor: c,
          borderTopColor: "transparent",
          transform: [{ rotate: "45deg" }],
        }}
      />
      <View style={{ position: "absolute", top: s * 0.04 + sw / 2, left: s * 0.44 }}>
        <Chevron s={s * 0.66} sw={sw} color={c} rotate="45deg" />
      </View>
    </>
  ),
  bookmark: (s, sw, c, filled) => (
    <>
      <View
        style={{
          width: s * 0.5,
          height: s * 0.7,
          marginBottom: s * 0.04,
          borderWidth: sw,
          borderBottomWidth: 0,
          borderColor: c,
          backgroundColor: filled ? c : "transparent",
          borderTopLeftRadius: s * 0.08,
          borderTopRightRadius: s * 0.08,
        }}
      />
      {/* The notch: two bars meeting in a V at the bottom centre. */}
      <Bar w={s * 0.32} h={sw} color={c} style={{ bottom: s * 0.2, left: s * 0.24, transform: [{ rotate: "35deg" }] }} />
      <Bar w={s * 0.32} h={sw} color={c} style={{ bottom: s * 0.2, right: s * 0.24, transform: [{ rotate: "-35deg" }] }} />
    </>
  ),
  droplet: (s, sw, c, filled) => (
    <View
      style={{
        width: s * 0.56,
        height: s * 0.56,
        marginTop: s * 0.14,
        borderWidth: filled ? 0 : sw,
        borderColor: c,
        backgroundColor: filled ? c : "transparent",
        borderRadius: s,
        borderTopLeftRadius: 0,
        transform: [{ rotate: "45deg" }],
      }}
    />
  ),
  wind: (s, sw, c) => (
    <>
      <Bar w={s * 0.56} h={sw} color={c} style={{ top: s * 0.28, left: s * 0.12 }} />
      <Bar w={s * 0.76} h={sw} color={c} style={{ top: s * 0.5 - sw / 2, left: s * 0.12 }} />
      <Bar w={s * 0.44} h={sw} color={c} style={{ top: s * 0.7, left: s * 0.12 }} />
    </>
  ),
  sun: (s, sw, c) => (
    <>
      <Ring d={s * 0.38} sw={sw} color={c} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <View
          key={deg}
          style={{ position: "absolute", width: s, height: s, alignItems: "center", transform: [{ rotate: `${deg}deg` }] }}
        >
          <View style={{ width: sw, height: s * 0.14, borderRadius: sw, backgroundColor: c, marginTop: s * 0.06 }} />
        </View>
      ))}
    </>
  ),
  eye: (s, sw, c) => (
    <>
      <View style={{ width: s * 0.84, height: s * 0.5, borderWidth: sw, borderColor: c, borderRadius: s * 0.5 }} />
      <Ring d={s * 0.26} sw={sw} color={c} style={{ position: "absolute" }} />
    </>
  ),
  gauge: (s, sw, c) => (
    <>
      <Ring d={s * 0.82} sw={sw} color={c} />
      <Bar w={s * 0.28} h={sw} color={c} style={{ top: s * 0.42, left: s * 0.36, transform: [{ rotate: "-40deg" }] }} />
    </>
  ),
  sunrise: (s, sw, c) => (
    <>
      <View
        style={{
          position: "absolute",
          top: s * 0.38,
          width: s * 0.52,
          height: s * 0.26,
          borderTopLeftRadius: s,
          borderTopRightRadius: s,
          borderWidth: sw,
          borderBottomWidth: 0,
          borderColor: c,
        }}
      />
      <Bar w={s * 0.84} h={sw} color={c} style={{ top: s * 0.66 }} />
      <Bar w={sw} h={s * 0.2} color={c} style={{ top: s * 0.06 }} />
    </>
  ),
  location: (s, sw, c) => (
    <>
      <Ring d={s * 0.56} sw={sw} color={c} />
      <View style={{ position: "absolute", width: s * 0.18, height: s * 0.18, borderRadius: s, backgroundColor: c }} />
      <Bar w={sw} h={s * 0.18} color={c} style={{ top: s * 0.02 }} />
      <Bar w={sw} h={s * 0.18} color={c} style={{ bottom: s * 0.02 }} />
      <Bar w={s * 0.18} h={sw} color={c} style={{ left: s * 0.02 }} />
      <Bar w={s * 0.18} h={sw} color={c} style={{ right: s * 0.02 }} />
    </>
  ),
  pin: (s, sw, c) => (
    <>
      <View
        style={{
          width: s * 0.58,
          height: s * 0.58,
          marginTop: -s * 0.1,
          borderWidth: sw,
          borderColor: c,
          borderRadius: s,
          borderBottomRightRadius: 0,
          transform: [{ rotate: "45deg" }],
        }}
      />
      <Ring d={s * 0.2} sw={sw} color={c} style={{ position: "absolute", top: s * 0.28 }} />
    </>
  ),
  home: (s, sw, c) => (
    <>
      <View
        style={{
          position: "absolute",
          top: s * 0.46,
          width: s * 0.62,
          height: s * 0.4,
          borderWidth: sw,
          borderTopWidth: 0,
          borderColor: c,
          borderBottomLeftRadius: s * 0.06,
          borderBottomRightRadius: s * 0.06,
        }}
      />
      <View
        style={{
          position: "absolute",
          top: s * 0.24,
          width: s * 0.5,
          height: s * 0.5,
          borderTopWidth: sw,
          borderLeftWidth: sw,
          borderColor: c,
          borderTopLeftRadius: s * 0.06,
          transform: [{ rotate: "45deg" }],
        }}
      />
      <View
        style={{
          position: "absolute",
          top: s * 0.62,
          width: s * 0.18,
          height: s * 0.24,
          borderWidth: sw,
          borderBottomWidth: 0,
          borderColor: c,
        }}
      />
    </>
  ),
  // Cog: a thick ring with eight short teeth just outside it, outline only so
  // it sits on any glass.
  settings: (s, sw, c) => (
    <>
      <Ring d={s * 0.58} sw={s * 0.13} color={c} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <View
          key={deg}
          style={{ position: "absolute", width: s, height: s, alignItems: "center", transform: [{ rotate: `${deg}deg` }] }}
        >
          <View style={{ width: s * 0.17, height: s * 0.17, borderRadius: s * 0.03, backgroundColor: c, marginTop: s * 0.06 }} />
        </View>
      ))}
    </>
  ),
  shield: (s, sw, c) => (
    <>
      <View
        style={{
          width: s * 0.62,
          height: s * 0.74,
          borderWidth: sw,
          borderColor: c,
          borderTopLeftRadius: s * 0.08,
          borderTopRightRadius: s * 0.08,
          borderBottomLeftRadius: s * 0.4,
          borderBottomRightRadius: s * 0.4,
        }}
      />
      <View style={{ position: "absolute" }}>{glyphs.check(s * 0.62, sw, c)}</View>
    </>
  ),
  // Crescent: a ring with its upper-right quarter removed.
  moon: (s, sw, c) => (
    <View
      style={{
        width: s * 0.7,
        height: s * 0.7,
        borderRadius: s,
        borderWidth: sw * 1.4,
        borderColor: c,
        borderTopColor: "transparent",
        borderRightColor: "transparent",
        transform: [{ rotate: "15deg" }],
      }}
    />
  ),
  alert: (s, sw, c) => <LetterRing s={s} sw={sw} c={c} ch="!" />,
  info: (s, sw, c) => <LetterRing s={s} sw={sw} c={c} ch="i" />,
  arrowUp: (s, sw, c) => (
    <>
      <Bar w={sw} h={s * 0.62} color={c} style={{ top: s * 0.22 }} />
      <View style={{ position: "absolute", top: s * 0.2 }}>
        <Chevron s={s * 0.9} sw={sw} color={c} rotate="-45deg" />
      </View>
    </>
  ),
};

// App icon name → Figma "Icon / …" component name, where they differ.
const FIGMA_NAME = {
  chevronRight: "chevron",
  droplet: "drop",
  gauge: "pressure",
  location: "locate",
  arrowUp: "arrowup",
};

const Icon = ({ name, size = 24, color = "#FFFFFF", filled = false, style }) => {
  // The Figma artwork wins whenever it has been imported (npm run icons).
  // Filled states (a saved bookmark) have no Figma variant, so they stay drawn.
  const figma = filled ? null : FIGMA_ICONS[FIGMA_NAME[name] ?? name];
  if (figma) {
    return (
      <Image
        source={figma}
        style={[{ width: size, height: size, tintColor: color }, style]}
        resizeMode="contain"
        accessible={false}
      />
    );
  }
  // No drawn sunset: the sunrise glyph stands in until the Figma PNG is present.
  const draw = glyphs[name] ?? (name === "sunset" ? glyphs.sunrise : undefined);
  // Figma's 1.5px stroke at 20px, scaled, never thinner than 1.5dp.
  const stroke = Math.max(1.5, Math.round(size * 0.075 * 2) / 2);
  return <Box size={size} style={style}>{draw ? draw(size, stroke, color, filled) : null}</Box>;
};

export default React.memo(Icon);
