import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { clamp, pop } from "../anim";
import { BRAND } from "../config";
import { C, E, FONT } from "../theme";

// Placeholder mark: an open frame over a floor bar, in the 2000px space the build wipe expects.
const FRAME = "M722,337 H1210 V960 H722 Z M822,437 V860 H1110 V437 Z";
const FLOOR = "722,1000 1210,1000 1210,1079 722,1079";

export const LogoMark: React.FC<{
  height: number;
  color?: string;
  floor?: string;
  build?: number; // 0..1 frame wipe
  floorIn?: number; // 0..1
}> = ({ height, color = C.olive, floor = C.sage, build = 1, floorIn = 1 }) => {
  const w = (height * 530) / 780;
  return (
    <svg width={w} height={height} viewBox="700 320 530 780" style={{ display: "block", overflow: "visible" }}>
      <defs>
        <clipPath id={`wipe-${height}`}>
          <rect x="700" y={1100 - 780 * build} width="530" height={780 * build} />
        </clipPath>
      </defs>
      <path d={FRAME} fill={color} fillRule="evenodd" clipPath={`url(#wipe-${height})`} />
      <polygon
        points={FLOOR}
        fill={floor}
        opacity={floorIn}
        transform={`translate(0 ${(1 - floorIn) * 60})`}
      />
    </svg>
  );
};

// Typeset wordmark, revealed left to right.
export const Wordmark: React.FC<{ width: number; reveal?: number }> = ({ width, reveal = 1 }) => (
  <div
    style={{
      width,
      height: width * 0.24,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      clipPath: `inset(0 ${(1 - reveal) * 100}% 0 0)`,
      fontFamily: FONT,
      fontSize: width * 0.2,
      fontWeight: 800,
      letterSpacing: "-0.04em",
      color: C.olive,
    }}
  >
    {BRAND.name}
  </div>
);

// The AI Office Manager hub node.
export const Hub: React.FC<{ size?: number; start?: number; label?: boolean; labelStart?: number; ringEvery?: number }> = ({
  size = 220,
  start = 0,
  label = true,
  labelStart,
  ringEvery = 60,
}) => {
  const f = useCurrentFrame();
  const p = pop(f, start, 30);
  const local = f - start;
  const rings = [0, 1].map((k) => {
    if (local < 10) return null;
    const t = (((local - 10) / ringEvery + k * 0.5) % 1 + 1) % 1;
    return (
      <div
        key={k}
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          border: `3px solid ${C.pine}`,
          transform: `scale(${1 + t * 0.7})`,
          opacity: (1 - t) * 0.35,
        }}
      />
    );
  });
  const ls = labelStart ?? start + 12;
  const lp = pop(f, ls, 26);
  return (
    <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ position: "relative", width: size, height: size, transform: `scale(${p})` }}>
        {rings}
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            background: `radial-gradient(circle at 35% 30%, #2D5486 0%, ${C.pine} 55%, #142C4A 100%)`,
            boxShadow: "0 24px 60px rgba(30, 58, 95,0.35), inset 0 2px 0 rgba(255,255,255,0.15)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <LogoMark height={size * 0.5} color={C.white} floor={C.sageLight} />
        </div>
      </div>
      {label && (
        <div
          style={{
            position: "absolute",
            top: size + 18,
            textAlign: "center",
            fontFamily: FONT,
            whiteSpace: "nowrap",
            background: "rgba(244, 246, 248,0.94)",
            padding: "4px 18px 6px",
            borderRadius: 18,
            opacity: interpolate(f, [ls, ls + 8], [0, 1], clamp),
            transform: `translateY(${(1 - lp) * 20}px)`,
          }}
        >
          <div style={{ fontSize: size * 0.15, fontWeight: 800, color: C.pine, letterSpacing: -0.5 }}>{BRAND.name}</div>
          <div style={{ fontSize: size * 0.11, fontWeight: 600, color: C.muted, marginTop: 2 }}>AI Office Manager</div>
        </div>
      )}
    </div>
  );
};

export { E };
