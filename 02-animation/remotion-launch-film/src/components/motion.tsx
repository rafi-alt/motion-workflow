import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { clamp, exitP, fadeIn, pop, qbez } from "../anim";
import { W, H } from "../config";
import { C, E, FONT } from "../theme";

// ── Camera: one per scene. Keyframed easy-ease moves + an always-on micro-push.
type CamKey = { f: number; s?: number; x?: number; y?: number };
export const Camera: React.FC<{ keys?: CamKey[]; push?: number; dur: number; children: React.ReactNode }> = ({
  keys = [{ f: 0 }],
  push = 0.025,
  dur,
  children,
}) => {
  const f = useCurrentFrame();
  const fs = keys.map((k) => k.f);
  const val = (k: "s" | "x" | "y", def: number) =>
    keys.length < 2 ? keys[0][k] ?? def : interpolate(f, fs, keys.map((kk) => kk[k] ?? def), { ...clamp, easing: E.inOut });
  const s = val("s", 1) * (1 + (push * f) / dur);
  return (
    <AbsoluteFill style={{ transform: `translate(${val("x", 0)}px, ${val("y", 0)}px) scale(${s})`, transformOrigin: "50% 50%" }}>
      {children}
    </AbsoluteFill>
  );
};

// ── Counter: ~1s ease-out count, never jumps.
export const Counter: React.FC<{ to: number; from?: number; start: number; dur?: number; prefix?: string }> = ({
  to,
  from = 0,
  start,
  dur = 60,
  prefix = "$",
}) => {
  const f = useCurrentFrame();
  const v = interpolate(f, [start, start + dur], [from, to], { ...clamp, easing: E.out });
  return (
    <span style={{ fontVariantNumeric: "tabular-nums" }}>
      {prefix}
      {Math.round(v).toLocaleString("en-US")}
    </span>
  );
};

// ── Kinetic headline: word-by-word rise with 3-frame offset, faster ease-in exit.
export const Headline: React.FC<{
  lines: string[];
  start: number;
  exitAt?: number;
  y?: number;
  size?: number;
  color?: string;
  accent?: string[];
  accentColor?: string;
  weight?: number;
}> = ({ lines, start, exitAt, y = -730, size = 66, color = C.ink, accent = [], accentColor = C.pine, weight = 800 }) => {
  const f = useCurrentFrame();
  const x = exitAt === undefined ? 0 : exitP(f, exitAt, 16);
  let i = 0;
  return (
    <div
      style={{
        position: "absolute",
        left: 54,
        right: 54,
        top: H / 2 + y,
        transform: `translateY(-50%) translateY(${-24 * x}px)`,
        opacity: 1 - x,
        textAlign: "center",
        fontFamily: FONT,
        fontWeight: weight,
        fontSize: size,
        lineHeight: 1.12,
        letterSpacing: -size * 0.025,
        color,
      }}
    >
      {lines.map((line, li) => (
        <div key={li}>
          {line.split(" ").map((w, wi) => {
            const st = start + i++ * 3;
            const p = pop(f, st, 26);
            return (
              <span
                key={wi}
                style={{
                  display: "inline-block",
                  marginRight: size * 0.24,
                  opacity: fadeIn(f, st, 7),
                  transform: `translateY(${(1 - p) * size * 0.6}px)`,
                  color: accent.includes(w) || accent.includes(`${w}@${li}`) ? accentColor : undefined,
                }}
              >
                {w}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

// ── Routing line: draws on (easy ease), then packets travel along it. Drawn behind cards.
export const Route: React.FC<{
  from: [number, number];
  to: [number, number];
  start: number;
  dur?: number;
  bend?: number;
  color?: string;
  packet?: string;
  width?: number;
  exitAt?: number;
}> = ({ from, to, start, dur = 24, bend = 0, color = C.pine, packet = C.orange, width = 4, exitAt }) => {
  const f = useCurrentFrame();
  const a: [number, number] = [W / 2 + from[0], H / 2 + from[1]];
  const b: [number, number] = [W / 2 + to[0], H / 2 + to[1]];
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const c: [number, number] = [mx - dy * bend, my + dx * bend];
  const p = interpolate(f, [start, start + dur], [0, 1], { ...clamp, easing: E.inOut });
  const x = exitAt === undefined ? 0 : exitP(f, exitAt, 14);
  if (p <= 0) return null;
  const packets = [0, 0.5].map((off) => {
    const local = f - start - dur;
    if (local < 0) return null;
    const t = ((local / 50 + off) % 1 + 1) % 1;
    const te = E.inOut(t);
    const [px, py] = qbez(a, c, b, te);
    const o = interpolate(t, [0, 0.12, 0.85, 1], [0, 1, 1, 0]);
    return <circle key={off} cx={px} cy={py} r={width * 2.2} fill={packet} opacity={o} />;
  });
  return (
    <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, opacity: 1 - x, overflow: "visible" }}>
      <path
        d={`M ${a[0]} ${a[1]} Q ${c[0]} ${c[1]} ${b[0]} ${b[1]}`}
        fill="none"
        stroke={color}
        strokeOpacity={0.35}
        strokeWidth={width}
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={1 - p}
      />
      {packets}
    </svg>
  );
};
