import React from 'react';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  OffthreadVideo,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {C, ease, mono, sans} from './theme';

// ---------- helpers ----------
export const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const useIn = (delay = 0, damping = 14) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  return spring({frame: f - delay, fps, config: {damping, mass: 0.6}});
};

// Exit is ~60% of the entrance length, ease-in.
export const useOut = (start: number, dur = 9) => {
  const f = useCurrentFrame();
  return interpolate(f, [start, start + dur], [1, 0], {...clamp, easing: ease.in});
};

// ---------- A-roll ----------
// the reference channel Peters cuts between a wide and a tight framing on the same take.
// Log footage -> warm, contrasty, slightly dark (the reference channel's talking-head look). Preview grade only.
export const AROLL_GRADE = 'contrast(1.42) saturate(1.28) brightness(0.86) sepia(0.12)';

export const ARoll: React.FC<{from: number; zoom?: number; push?: boolean}> = ({from, zoom = 1, push = true}) => {
  const f = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const drift = push ? interpolate(f, [0, durationInFrames], [0, 0.018]) : 0;
  return (
    <AbsoluteFill style={{backgroundColor: C.black, overflow: 'hidden'}}>
      {/* Punch-ins scale toward host's face (~48% x, 28% y of frame). */}
      <AbsoluteFill style={{transform: `scale(${zoom + drift})`, transformOrigin: '48% 28%'}}>
        <OffthreadVideo src={staticFile('aroll.mp4')} startFrom={from} style={{filter: AROLL_GRADE}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 48% 40%, transparent 45%, rgba(0,0,0,.55) 100%)'}} />
    </AbsoluteFill>
  );
};

// ---------- B-roll (log footage, graded in CSS for preview) ----------
export const BRoll: React.FC<{src: string; from?: number; zoom?: number; x?: number; y?: number}> = ({
  src,
  from = 0,
  zoom = 1.04,
  x = 0,
  y = 0,
}) => {
  const f = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const s = interpolate(f, [0, durationInFrames], [zoom, zoom + 0.04]);
  return (
    <AbsoluteFill style={{backgroundColor: C.black, overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `scale(${s}) translate(${x}%, ${y}%)`}}>
        <OffthreadVideo
          src={staticFile(src)}
          startFrom={from}
          muted
          style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'contrast(1.32) saturate(1.35) brightness(0.96) sepia(0.08)'}}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- Chapter card (the reference channel's full-black title card) ----------
export const ChapterCard: React.FC<{title: string; index?: string}> = ({title, index}) => {
  const f = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const a = useIn(2, 18);
  const out = useOut(durationInFrames - 6, 6);
  const blur = interpolate(a, [0, 1], [14, 0]);
  return (
    <AbsoluteFill style={{backgroundColor: C.black, alignItems: 'center', justifyContent: 'center'}}>
      <div style={{opacity: a * out, filter: `blur(${blur}px)`, transform: `scale(${interpolate(f, [0, durationInFrames], [1, 1.04])})`, textAlign: 'center'}}>
        {index && (
          <div style={{fontFamily: mono, color: C.orange, fontSize: 26, letterSpacing: 4, marginBottom: 22}}>{index}</div>
        )}
        <div style={{fontFamily: sans, fontWeight: 700, color: C.paper, fontSize: 92, letterSpacing: -2.5, lineHeight: 1.02, maxWidth: 1300}}>
          {title}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- Orange label (the reference channel's yellow highlight label, in host's orange) ----------
export const Label: React.FC<{text: string; x: number; y: number; delay?: number; size?: number; outAt?: number}> = ({
  text,
  x,
  y,
  delay = 0,
  size = 52,
  outAt,
}) => {
  const a = useIn(delay, 12);
  const out = useOut(outAt ?? 1e9, 7);
  const f = useCurrentFrame();
  // Wipe the box on first, then the text lands 3 frames later.
  const wipe = interpolate(f - delay, [0, 8], [0, 100], {...clamp, easing: ease.out});
  const t = useIn(delay + 3, 14);
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: `translate(-50%, -50%) scale(${interpolate(a, [0, 1], [0.92, 1]) * out}) rotate(-1.2deg)`,
        opacity: out,
      }}
    >
      <div
        style={{
          backgroundColor: C.orange,
          padding: `${size * 0.16}px ${size * 0.36}px ${size * 0.2}px`,
          clipPath: `inset(0 ${100 - wipe}% 0 0)`,
          boxShadow: '0 10px 30px rgba(0,0,0,.25)',
        }}
      >
        <span
          style={{
            fontFamily: sans,
            fontWeight: 800,
            fontSize: size,
            color: C.ink,
            letterSpacing: -1,
            whiteSpace: 'nowrap',
            opacity: t,
            display: 'inline-block',
            transform: `translateY(${interpolate(t, [0, 1], [12, 0])}px)`,
          }}
        >
          {text}
        </span>
      </div>
    </div>
  );
};

// ---------- Hand-drawn arrow (the reference channel's white marker arrow) ----------
export const Arrow: React.FC<{x: number; y: number; w?: number; rotate?: number; flip?: boolean; delay?: number; outAt?: number}> = ({
  x,
  y,
  w = 220,
  rotate = 0,
  flip = false,
  delay = 0,
  outAt,
}) => {
  const f = useCurrentFrame();
  const draw = interpolate(f - delay, [0, 12], [0, 1], {...clamp, easing: ease.out});
  const head = interpolate(f - delay, [10, 16], [0, 1], {...clamp, easing: ease.out});
  const out = useOut(outAt ?? 1e9, 7);
  const L = 300;
  return (
    <svg
      width={w}
      height={w * 0.7}
      viewBox="0 0 200 140"
      style={{position: 'absolute', left: x, top: y, transform: `rotate(${rotate}deg) scaleX(${flip ? -1 : 1})`, opacity: out, overflow: 'visible'}}
    >
      <path
        d="M10 18 C 70 0, 150 20, 168 108"
        fill="none"
        stroke={C.paper}
        strokeWidth={7}
        strokeLinecap="round"
        strokeDasharray={L}
        strokeDashoffset={L * (1 - draw)}
        style={{filter: 'drop-shadow(0 3px 6px rgba(0,0,0,.35))'}}
      />
      <path
        d="M140 92 L168 112 L182 80"
        fill="none"
        stroke={C.paper}
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={head}
      />
    </svg>
  );
};

// ---------- Lower third ----------
export const LowerThird: React.FC<{text: string; delay?: number; outAt?: number}> = ({text, delay = 0, outAt}) => {
  const a = useIn(delay, 16);
  const out = useOut(outAt ?? 1e9, 8);
  const f = useCurrentFrame();
  const line = interpolate(f - delay, [0, 14], [0, 1], {...clamp, easing: ease.out});
  return (
    <div style={{position: 'absolute', left: 120, bottom: 120, opacity: out}}>
      <div style={{height: 2, width: 64 * line, backgroundColor: C.orange, marginBottom: 16}} />
      <div
        style={{
          fontFamily: mono,
          fontSize: 28,
          color: C.paper,
          letterSpacing: 1.5,
          textTransform: 'uppercase',
          opacity: a,
          transform: `translateY(${interpolate(a, [0, 1], [14, 0])}px)`,
          textShadow: '0 2px 12px rgba(0,0,0,.5)',
        }}
      >
        <span style={{color: C.orange}}>●</span>&nbsp;&nbsp;{text}
      </div>
    </div>
  );
};

// ---------- Handle (the reference channel's @CHANNEL bottom-right) ----------
export const Handle: React.FC<{text: string; delay?: number; outAt?: number}> = ({text, delay = 0, outAt}) => {
  const a = useIn(delay, 16);
  const out = useOut(outAt ?? 1e9, 8);
  return (
    <div
      style={{
        position: 'absolute',
        right: 120,
        bottom: 130,
        fontFamily: sans,
        fontWeight: 800,
        fontSize: 44,
        letterSpacing: -0.5,
        color: C.paper,
        opacity: a * out,
        filter: `blur(${interpolate(a, [0, 1], [8, 0])}px)`,
        textShadow: '0 2px 14px rgba(0,0,0,.45)',
      }}
    >
      {text}
    </div>
  );
};

// ---------- RECREATION tag (required on every recreated document) ----------
export const RecreationTag: React.FC<{dark?: boolean}> = ({dark}) => (
  <div
    style={{
      position: 'absolute',
      left: 96,
      top: 80,
      fontFamily: mono,
      fontSize: 22,
      letterSpacing: 3,
      color: dark ? C.paper : C.ink,
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      opacity: 0.85,
    }}
  >
    <span style={{width: 10, height: 10, borderRadius: 5, backgroundColor: dark ? C.orange : C.ink, display: 'inline-block'}} />
    RECREATION
  </div>
);

// ---------- Grain overlay ----------
export const Grain: React.FC<{opacity?: number}> = ({opacity = 0.07}) => {
  const f = useCurrentFrame();
  const seed = f % 8;
  return (
    <AbsoluteFill style={{pointerEvents: 'none', opacity, mixBlendMode: 'overlay'}}>
      <svg width="100%" height="100%">
        <filter id={`g${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={seed} />
        </filter>
        <rect width="100%" height="100%" filter={`url(#g${seed})`} />
      </svg>
    </AbsoluteFill>
  );
};

export {Easing};
