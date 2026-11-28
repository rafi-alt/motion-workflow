import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp, Grain, RecreationTag, useIn} from './components';
import {C, ease, mono, sans, serif} from './theme';

// ---------- Blueprint grid backdrop (host's YT board: orange line through a grid) ----------
const Blueprint: React.FC<{dark?: boolean}> = ({dark}) => {
  const line = dark ? 'rgba(244,243,239,.08)' : 'rgba(23,23,21,.09)';
  const major = dark ? 'rgba(244,243,239,.16)' : 'rgba(23,23,21,.16)';
  return (
    <AbsoluteFill
      style={{
        backgroundColor: dark ? C.black : C.paper,
        backgroundImage: `linear-gradient(${major} 1px, transparent 1px), linear-gradient(90deg, ${major} 1px, transparent 1px), linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`,
        backgroundSize: '240px 240px, 240px 240px, 48px 48px, 48px 48px',
        backgroundPosition: 'center center',
      }}
    />
  );
};

// ---------- Map: Virginia -> San Francisco, 2,500 miles. No addresses. ----------
export const MapGraphic: React.FC = () => {
  const f = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const cam = interpolate(f, [0, durationInFrames], [1.0, 1.06], {easing: ease.inOut});
  // Points placed by longitude (122.4W vs ~78.5W) across the frame.
  const A = {x: 1500, y: 560}; // Virginia
  const B = {x: 420, y: 600}; // San Francisco
  const ctrl = {x: 960, y: 250};
  const path = `M ${A.x} ${A.y} Q ${ctrl.x} ${ctrl.y} ${B.x} ${B.y}`;
  const L = 1250;
  const draw = interpolate(f, [22, 62], [0, 1], {...clamp, easing: ease.inOut});
  const pA = useIn(6, 12);
  const pB = useIn(58, 12);
  const miles = Math.round(interpolate(f, [26, 62], [0, 2500], {...clamp, easing: ease.out}));
  const numIn = useIn(24, 16);
  // Traveller dot along the curve
  const t = draw;
  const tx = (1 - t) ** 2 * A.x + 2 * (1 - t) * t * ctrl.x + t ** 2 * B.x;
  const ty = (1 - t) ** 2 * A.y + 2 * (1 - t) * t * ctrl.y + t ** 2 * B.y;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{transform: `scale(${cam})`}}>
        <Blueprint />
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          {/* construction circles, like the blueprint reference */}
          <circle cx={A.x} cy={A.y} r={90 * pA} fill="none" stroke={C.ink} strokeOpacity={0.25} strokeDasharray="4 8" />
          <circle cx={B.x} cy={B.y} r={90 * pB} fill="none" stroke={C.ink} strokeOpacity={0.25} strokeDasharray="4 8" />
          <line x1={A.x} y1={A.y + 400} x2={B.x} y2={B.y + 360} stroke={C.ink} strokeOpacity={0.35} strokeDasharray="2 10" />
          <path d={path} fill="none" stroke={C.orange} strokeWidth={5} strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - draw)} />
          {draw > 0 && draw < 1 && <circle cx={tx} cy={ty} r={9} fill={C.orange} />}
          <circle cx={A.x} cy={A.y} r={11 * pA} fill={C.ink} />
          <circle cx={B.x} cy={B.y} r={11 * pB} fill={C.orange} />
        </svg>
        <PinLabel x={A.x} y={A.y} a={pA} k="A" name="Virginia" sub="The desk" align="left" />
        <PinLabel x={B.x} y={B.y} a={pB} k="B" name="San Francisco" sub="The set" align="right" />
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 640,
            textAlign: 'center',
            opacity: numIn,
            transform: `translateY(${interpolate(numIn, [0, 1], [24, 0])}px)`,
          }}
        >
          <div style={{fontFamily: sans, fontWeight: 700, fontSize: 210, letterSpacing: -9, color: C.ink, lineHeight: 1}}>
            {miles.toLocaleString('en-US')}
            <span style={{fontFamily: serif, fontStyle: 'italic', fontWeight: 400, fontSize: 120, letterSpacing: -2, marginLeft: 18}}>miles</span>
          </div>
          <div style={{fontFamily: mono, fontSize: 24, letterSpacing: 4, color: C.muted, marginTop: 16}}>OCT 12 + 13 · TWO FOUNDER SHOOTS</div>
        </div>
      </AbsoluteFill>
      <Grain opacity={0.06} />
    </AbsoluteFill>
  );
};

const PinLabel: React.FC<{x: number; y: number; a: number; k: string; name: string; sub: string; align: 'left' | 'right'}> = ({x, y, a, k, name, sub, align}) => (
  <div
    style={{
      position: 'absolute',
      top: y - 130,
      ...(align === 'left' ? {left: x - 40} : {left: x - 40}),
      opacity: a,
      transform: `translateY(${interpolate(a, [0, 1], [14, 0])}px)`,
    }}
  >
    <div style={{fontFamily: mono, fontSize: 20, letterSpacing: 3, color: C.muted}}>[{k}] {sub.toUpperCase()}</div>
    <div style={{fontFamily: sans, fontWeight: 700, fontSize: 46, letterSpacing: -1.2, color: C.ink}}>{name}</div>
  </div>
);

// ---------- Type card: the myth vs the fix ----------
export const MythCard: React.FC<{strikeAt: number}> = ({strikeAt}) => {
  const f = useCurrentFrame();
  const a = useIn(0, 16);
  const strike = interpolate(f, [strikeAt, strikeAt + 10], [0, 1], {...clamp, easing: ease.out});
  const fade = interpolate(f, [strikeAt, strikeAt + 10], [1, 0.35], clamp);
  return (
    <AbsoluteFill style={{backgroundColor: C.black, alignItems: 'center', justifyContent: 'center'}}>
      <div style={{fontFamily: mono, color: C.muted, fontSize: 24, letterSpacing: 4, marginBottom: 30, opacity: a}}>WHAT MOST PEOPLE THINK</div>
      <div style={{position: 'relative', opacity: a, transform: `scale(${interpolate(a, [0, 1], [0.96, 1])})`}}>
        <div style={{fontFamily: sans, fontWeight: 700, fontSize: 150, letterSpacing: -6, color: C.paper, opacity: fade}}>Fly someone out.</div>
        <div
          style={{
            position: 'absolute',
            left: -20,
            right: -20,
            top: '54%',
            height: 12,
            backgroundColor: C.orange,
            transform: `scaleX(${strike}) rotate(-2deg)`,
            transformOrigin: 'left center',
          }}
        />
      </div>
      <Grain opacity={0.08} />
    </AbsoluteFill>
  );
};

// ---------- In the room / outside the room ----------
export const RoomSplit: React.FC<{secondAt: number}> = ({secondAt}) => {
  const f = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const a = useIn(0, 15);
  const b = useIn(secondAt, 15);
  const div = interpolate(f, [0, 16], [0, 1], {...clamp, easing: ease.out});
  const cam = interpolate(f, [0, durationInFrames], [1, 1.03]);
  const col = (k: string, title: string, sub: string, v: number, accent: boolean) => (
    <div style={{flex: 1, padding: '0 90px', opacity: v, transform: `translateY(${interpolate(v, [0, 1], [30, 0])}px)`}}>
      <div style={{fontFamily: mono, fontSize: 24, letterSpacing: 4, color: accent ? C.orange : C.muted}}>{k}</div>
      <div style={{fontFamily: sans, fontWeight: 700, fontSize: 88, letterSpacing: -3.5, lineHeight: 1.0, color: C.ink, marginTop: 24}}>{title}</div>
      <div style={{fontFamily: serif, fontStyle: 'italic', fontSize: 52, color: C.muted, marginTop: 22}}>{sub}</div>
    </div>
  );
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{transform: `scale(${cam})`}}>
        <Blueprint />
        <AbsoluteFill style={{flexDirection: 'row', alignItems: 'flex-start', paddingTop: 300}}>
          {col('01 — IN THE ROOM', 'One local lead you trust.', 'Runs the set.', a, false)}
          <div style={{width: 2, height: 520 * div, backgroundColor: C.ink, opacity: 0.25}} />
          {col('02 — OUTSIDE THE ROOM', 'One person who owns everything else.', 'Me.', b, true)}
        </AbsoluteFill>
      </AbsoluteFill>
      <Grain opacity={0.06} />
    </AbsoluteFill>
  );
};

// ---------- Call sheet recreation on orange (the reference channel's documents-on-yellow) ----------
export const CallSheet: React.FC<{highlightAt: number}> = ({highlightAt}) => {
  const f = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const a = useIn(0, 16);
  const hl = interpolate(f, [highlightAt, highlightAt + 10], [0, 1], {...clamp, easing: ease.out});
  // Slow push toward the highlighted row once it lands.
  const zoom = interpolate(f, [0, highlightAt, highlightAt + 40, durationInFrames], [1, 1.04, 1.32, 1.36], {...clamp, easing: ease.inOut});
  const ty = interpolate(f, [highlightAt, highlightAt + 40], [0, 120], {...clamp, easing: ease.inOut});
  const bar = (w: number, o = 0.18) => <div style={{height: 14, width: w, backgroundColor: C.ink, opacity: o, borderRadius: 2}} />;
  const Row: React.FC<{k: string; children: React.ReactNode}> = ({k, children}) => (
    <div style={{display: 'flex', alignItems: 'center', padding: '13px 0', borderBottom: `1px solid ${C.line}`}}>
      <div style={{width: 230, fontFamily: mono, fontSize: 17, letterSpacing: 2, color: C.muted}}>{k}</div>
      <div style={{flex: 1, display: 'flex', alignItems: 'center', gap: 12}}>{children}</div>
    </div>
  );
  return (
    <AbsoluteFill style={{backgroundColor: C.orange}}>
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', transform: `scale(${zoom}) translateY(${ty}px)`}}>
        {/* back page */}
        <div style={{position: 'absolute', width: 820, height: 1000, backgroundColor: '#ecebe5', transform: `translate(60px, 40px) rotate(3deg)`, boxShadow: '0 30px 60px rgba(0,0,0,.18)', opacity: a}} />
        <div
          style={{
            width: 820,
            height: 1000,
            backgroundColor: '#fbfaf6',
            boxShadow: '0 40px 80px rgba(0,0,0,.28)',
            padding: '70px 72px',
            transform: `translateY(${interpolate(a, [0, 1], [80, 0])}px) rotate(${interpolate(a, [0, 1], [-4, -1])}deg)`,
            opacity: a,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end'}}>
            <div style={{fontFamily: sans, fontWeight: 800, fontSize: 46, letterSpacing: -1.5, color: C.ink}}>CALL SHEET</div>
            <div style={{fontFamily: mono, fontSize: 18, color: C.muted}}>DAY 1 OF 1</div>
          </div>
          <div style={{height: 3, backgroundColor: C.ink, margin: '18px 0 10px'}} />
          <Row k="PRODUCTION">{bar(260)}</Row>
          <Row k="DATE">{bar(150)}</Row>
          <Row k="LOCATION">{bar(320)}</Row>
          <Row k="CREW CALL">{bar(110)}</Row>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '15px 12px',
              margin: '6px -12px',
              position: 'relative',
              borderBottom: `1px solid ${C.line}`,
            }}
          >
            <div style={{position: 'absolute', inset: 0, backgroundColor: C.orange, opacity: 0.9, transform: `scaleX(${hl})`, transformOrigin: 'left'}} />
            <div style={{position: 'relative', width: 230, fontFamily: mono, fontSize: 17, letterSpacing: 2, color: C.ink}}>ON-SET LEAD</div>
            <div style={{position: 'relative', fontFamily: sans, fontWeight: 700, fontSize: 30, color: C.ink}}>Marcos Rocha</div>
          </div>
          <Row k="PRODUCER">{bar(180)}</Row>
          <Row k="CAMERA">{bar(220)}</Row>
          <Row k="PARKING">{bar(280)}</Row>
          <div style={{marginTop: 36, display: 'flex', flexDirection: 'column', gap: 14}}>
            {bar(640, 0.1)}
            {bar(600, 0.1)}
            {bar(520, 0.1)}
            {bar(580, 0.1)}
          </div>
        </div>
      </AbsoluteFill>
      <RecreationTag />
      <Grain opacity={0.06} />
    </AbsoluteFill>
  );
};

// ---------- "I owned the rest." list ----------
export const OwnedList: React.FC<{times: number[]}> = ({times}) => {
  const f = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const items = ['The money', 'The crew', 'The insurance', 'The paperwork', 'The call sheet'];
  const head = useIn(0, 16);
  const cam = interpolate(f, [0, durationInFrames], [1, 1.04]);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{transform: `scale(${cam})`}}>
        <Blueprint dark />
        <AbsoluteFill style={{padding: '0 0 0 300px', justifyContent: 'center'}}>
          <div style={{fontFamily: mono, fontSize: 26, letterSpacing: 4, color: C.orange, opacity: head, marginBottom: 34}}>OUTSIDE THE ROOM — OWNED BY ME</div>
          {items.map((it, i) => {
            const v = interpolate(f, [times[i], times[i] + 10], [0, 1], {...clamp, easing: ease.out});
            const tick = interpolate(f, [times[i] + 4, times[i] + 12], [0, 1], {...clamp, easing: ease.out});
            return (
              <div key={it} style={{display: 'flex', alignItems: 'center', gap: 34, height: 118, opacity: v, transform: `translateX(${interpolate(v, [0, 1], [-40, 0])}px)`}}>
                <div style={{width: 58, height: 58, border: `3px solid ${C.paper}`, borderRadius: 4, position: 'relative'}}>
                  <svg width={58} height={58} viewBox="0 0 58 58" style={{position: 'absolute', left: -3, top: -3}}>
                    <path d="M13 30 L25 41 L46 17" fill="none" stroke={C.orange} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={60} strokeDashoffset={60 * (1 - tick)} />
                  </svg>
                </div>
                <div style={{fontFamily: sans, fontWeight: 700, fontSize: 86, letterSpacing: -3, color: C.paper}}>{it}</div>
                <div style={{fontFamily: mono, fontSize: 22, color: C.muted, marginLeft: 8}}>0{i + 1}</div>
              </div>
            );
          })}
        </AbsoluteFill>
      </AbsoluteFill>
      <Grain opacity={0.08} />
    </AbsoluteFill>
  );
};
