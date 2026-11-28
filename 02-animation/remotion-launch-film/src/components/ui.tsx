import React from "react";
import { AbsoluteFill, interpolate, interpolateColors, useCurrentFrame } from "remotion";
import { clamp, ease, fadeIn, pop } from "../anim";
import { W, H } from "../config";
import { C, E, FONT, FONT_CARD, SHADOW } from "../theme";
import { Icon } from "./Icon";

// Everything is positioned from canvas center so the scenes can re-render as 1:1 / 16:9 cutdowns.
export const Pos: React.FC<{ x?: number; y?: number; z?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({
  x = 0,
  y = 0,
  z,
  children,
  style,
}) => (
  <div
    style={{
      position: "absolute",
      left: W / 2 + x,
      top: H / 2 + y,
      transform: "translate(-50%, -50%)",
      zIndex: z,
      ...style,
    }}
  >
    {children}
  </div>
);

export const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div
    style={{
      background: C.white,
      borderRadius: 32,
      boxShadow: SHADOW,
      border: `1px solid ${C.line}`,
      fontFamily: FONT,
      color: C.ink,
      ...style,
    }}
  >
    {children}
  </div>
);

export const IconTile: React.FC<{ icon: string; size?: number; bg?: string; color?: string; round?: boolean }> = ({
  icon,
  size = 72,
  bg = C.sageLight,
  color = C.body,
  round = true,
}) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: round ? size : size * 0.28,
      background: bg,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    }}
  >
    <Icon name={icon} size={size * 0.46} color={color} />
  </div>
);

export const Pill: React.FC<{
  icon: string;
  label: string;
  tone?: "light" | "pine" | "red" | "orange";
  size?: number;
  style?: React.CSSProperties;
}> = ({ icon, label, tone = "light", size = 30, style }) => {
  const t = {
    light: { bg: C.white, fg: C.ink, tile: C.sageLight, tileFg: C.body },
    pine: { bg: C.pine, fg: C.white, tile: "rgba(255,255,255,0.14)", tileFg: C.white },
    red: { bg: C.redTint, fg: C.red, tile: "rgba(217,71,63,0.14)", tileFg: C.red },
    orange: { bg: C.orangeTint, fg: "#8A5A12", tile: "rgba(233, 180, 76,0.3)", tileFg: "#8A5A12" },
  }[tone];
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: `${size * 0.32}px ${size * 0.8}px ${size * 0.32}px ${size * 0.32}px`,
        borderRadius: 999,
        background: t.bg,
        color: t.fg,
        boxShadow: tone === "light" ? SHADOW : "0 10px 30px rgba(20, 29, 39,0.10)",
        border: tone === "light" ? `1px solid ${C.line}` : "none",
        fontFamily: FONT,
        fontWeight: 600,
        fontSize: size,
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      <IconTile icon={icon} size={size * 1.6} bg={t.tile} color={t.tileFg} />
      {label}
    </div>
  );
};

// Callout card: tinted icon disc, Montserrat label, status dot.
export const AgentCard: React.FC<{ icon: string; label: string; active?: number; width?: number }> = ({
  icon,
  label,
  active = 0,
  width = 456,
}) => (
  <div
    style={{
      width,
      height: 92,
      borderRadius: 26,
      background: C.white,
      border: `1px solid #ECECEC`,
      boxShadow: SHADOW,
      display: "flex",
      alignItems: "center",
      padding: "0 26px 0 16px",
      gap: 18,
      boxSizing: "border-box",
    }}
  >
    <IconTile icon={icon} size={60} />
    <div style={{ flex: 1, fontFamily: FONT_CARD, fontWeight: 500, fontSize: 28, color: C.body, whiteSpace: "nowrap" }}>{label}</div>
    <div
      style={{
        width: 16,
        height: 16,
        borderRadius: 16,
        background: interpolateColors(active, [0, 1], [C.orange, C.green]),
        boxShadow: `0 0 0 ${6 * active}px rgba(79,180,119,${0.18 * active})`,
      }}
    />
  </div>
);

// Cream canvas + slow-parallax grid; `night` blends to the after-hours palette.
export const Background: React.FC<{ night: number }> = ({ night }) => {
  const f = useCurrentFrame();
  const bg = interpolateColors(night, [0, 1], [C.bg, C.night]);
  const gridA = interpolate(night, [0, 1], [0.055, 0.05]);
  const line = night > 0.5 ? `rgba(205, 214, 225,${gridA})` : `rgba(30, 58, 95,${gridA})`;
  return (
    <AbsoluteFill style={{ background: bg }}>
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${line} 2px, transparent 2px), linear-gradient(90deg, ${line} 2px, transparent 2px)`,
          backgroundSize: "108px 108px",
          backgroundPosition: `${-54 + Math.sin(f * 0.004) * 10}px ${-54 - f * 0.12}px`,
        }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 70% 45% at 50% 50%, ${
            night > 0.5 ? "rgba(30, 58, 95,0.35)" : "rgba(205, 214, 225,0.35)"
          } 0%, transparent 70%)`,
          opacity: 0.8,
        }}
      />
    </AbsoluteFill>
  );
};

// Typing reveal for short values
export const typed = (text: string, f: number, start: number, cps = 1.4) =>
  text.slice(0, Math.max(0, Math.floor((f - start) * cps)));

export const Dot: React.FC<{ color: string; size?: number }> = ({ color, size = 14 }) => (
  <div style={{ width: size, height: size, borderRadius: size, background: color, flexShrink: 0 }} />
);

export { clamp, ease, fadeIn, pop, E };
