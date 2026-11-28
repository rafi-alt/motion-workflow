import { CSSProperties } from "react";
import { interpolate, spring } from "remotion";
import { E } from "./theme";

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// Entrance: ~30 frames, spring damping 14 → slight overshoot
export const pop = (f: number, start: number, dur = 30) =>
  spring({ frame: f - start, fps: 60, config: { damping: 14, stiffness: 160, mass: 1 }, durationInFrames: dur });

// Exit: ~60% of entrance, ease-in
export const exitP = (f: number, start: number, dur = 18) =>
  interpolate(f, [start, start + dur], [0, 1], { ...clamp, easing: E.in });

export const ease = (f: number, a: number, b: number, from: number, to: number, easing = E.inOut) =>
  interpolate(f, [a, b], [from, to], { ...clamp, easing });

export const fadeIn = (f: number, start: number, dur = 10) => interpolate(f, [start, start + dur], [0, 1], clamp);

// Golden rule: nothing fully stops
export const drift = (f: number, amp = 4, speed = 0.03, phase = 0) => Math.sin(f * speed + phase) * amp;

// Click press: 1 → 0.96 → 1 over 8 frames
export const press = (f: number, at: number) =>
  interpolate(f, [at, at + 4, at + 8], [1, 0.96, 1], { ...clamp, easing: E.inOut });

type EnterOpts = {
  dx?: number;
  dy?: number;
  scaleFrom?: number;
  dur?: number;
  exitAt?: number;
  exitDur?: number;
  exitDy?: number;
  exitScale?: number;
};

export const enter = (f: number, start: number, o: EnterOpts = {}): CSSProperties => {
  const { dx = 0, dy = 50, scaleFrom = 0.92, dur = 30, exitAt, exitDur = 18, exitDy = -30, exitScale = 0.97 } = o;
  const p = pop(f, start, dur);
  const x = exitAt === undefined ? 0 : exitP(f, exitAt, exitDur);
  const s = (scaleFrom + (1 - scaleFrom) * p) * (1 - (1 - exitScale) * x);
  return {
    opacity: fadeIn(f, start, 8) * (1 - x),
    transform: `translate(${dx * (1 - p)}px, ${dy * (1 - p) + exitDy * x}px) scale(${s})`,
  };
};

// Quadratic bezier point (cursor arcs / routing packets)
export const qbez = (a: [number, number], c: [number, number], b: [number, number], t: number): [number, number] => {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
};
