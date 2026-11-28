import React from 'react';
import {AbsoluteFill, interpolate, Sequence, useCurrentFrame} from 'remotion';
import {ARoll, BRoll, ChapterCard, clamp, Grain, Handle, Label, LowerThird, useIn} from './components';
import {CallSheet, MapGraphic, MythCard, OwnedList, RoomSplit} from './graphics';
import {buildTimeline, Cut} from './timeline';
import {C, ease} from './theme';

// ---------------------------------------------------------------------------
// EP1 — first minute. Source times are seconds into 20261016_FX30524.MP4,
// taken from the word-level transcript (edit/work/transcript.txt).
// ---------------------------------------------------------------------------
const CUTS: Cut[] = [
  // Cold open (locked line; clean take after the mic checks)
  {in: 21.85, out: 26.9, framing: 'wide'}, //   "Your client needs a shoot in a city where you have no team. Last week I produced two shoots"
  {in: 26.9, out: 28.2, framing: 'tight'}, //   "from 2,500 miles away."
  {in: 39.45, out: 43.05, framing: 'wide'}, //  "Here's what worked and what I'd sort out earlier next time."
  {card: 'You don’t need a plane ticket.', index: '01', seconds: 1.75},
  // Section 1
  {in: 43.95, out: 47.4}, //                     "We had two founder shoots in San Francisco, Monday and Tuesday."
  {in: 47.7, out: 50.2}, //                      "Two different companies, two different clients,"
  {in: 53.25, out: 56.9}, //                     "the entire time I was at my desk here in Virginia for both."
  {in: 58.35, out: 61.9, framing: 'wide'}, //   "If you run an agency, you know the spot. You sold the project to the client,"
  {in: 61.95, out: 66.75, framing: 'tight'}, // "but the founder's in a different city ... but your team isn't."
  {in: 67.45, out: 70.95}, //                    "Most people think that the fix is to just fly somebody out. It isn't."
  {in: 71.1, out: 76.95}, //                     "The fix is one local lead that you trust and one person who owns everything outside the room."
  {in: 90.95, out: 98.45, framing: 'wide'}, //  "On both days the lead was Marcos, he's our DP, he ran the set, and every call on set went through him."
  {in: 98.55, out: 103.25}, //                   "I own the rest, the money, the crew, the insurance, the paperwork, and the call sheet."
  {in: 106.55, out: 109.45, framing: 'tight'}, // "the crew heard one voice on set, but it wasn't me."
  {card: 'Same lead. Two different crews.', index: '02', seconds: 1.75},
  {in: 111.8, out: 113.25, framing: 'wide'}, //  "So here's the first decision that mattered."
  {in: 113.4, out: 117.45, framing: 'tight'}, // "Same city, same lead, two days in a row, two different crew sizes."
];

const TL = buildTimeline(CUTS);
const at = TL.at;
export const EP1_FRAMES = TL.total;

const ZOOM = {wide: 1.0, tight: 1.24};

// Full-screen overlay between two source timestamps (A-roll audio keeps playing underneath).
const Over: React.FC<{from: number; to: number; children: React.ReactNode}> = ({from, to, children}) => (
  <Sequence from={at(from)} durationInFrames={at(to) - at(from)}>
    {children}
  </Sequence>
);

// the reference channel's 2x2 split of B-roll, cells landing one after another.
const SplitGrid: React.FC<{clips: string[]}> = ({clips}) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{backgroundColor: C.black}}>
      {clips.map((src, i) => {
        const d = i * 3;
        const v = interpolate(f, [d, d + 8], [0, 1], {...clamp, easing: ease.out});
        const col = i % 2;
        const row = Math.floor(i / 2);
        return (
          <div
            key={src}
            style={{
              position: 'absolute',
              left: col * 963,
              top: row * 543,
              width: 957,
              height: 537,
              overflow: 'hidden',
              opacity: v,
              transform: `scale(${interpolate(v, [0, 1], [1.08, 1])})`,
            }}
          >
            <BRoll src={src} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

export const Ep1: React.FC = () => {
  return (
    <AbsoluteFill style={{backgroundColor: C.black}}>
      {/* ---------- base: A-roll cuts + chapter cards ---------- */}
      {TL.placed.map((p, i) => (
        <Sequence key={i} from={p.start} durationInFrames={p.frames}>
          {'card' in p ? (
            <ChapterCard title={p.card} index={p.index} />
          ) : (
            <ARoll from={Math.round(p.in * 24)} zoom={ZOOM[p.framing ?? 'wide']} />
          )}
        </Sequence>
      ))}

      {/* ---------- cold open ---------- */}
      <Over from={21.95} to={26.85}>
        <LowerThird text="Filmed the week of Oct 12" delay={4} outAt={at(26.85) - at(21.95) - 9} />
      </Over>
      <Over from={39.5} to={43.0}>
        <Label text="WHAT WORKED" x={470} y={430} delay={at(39.84) - at(39.5)} size={50} />
        <Label text="WHAT I’D SORT EARLIER" x={1430} y={520} delay={at(41.1) - at(39.5)} size={50} />
        <Handle text="The Host" delay={2} />
      </Over>

      {/* ---------- 01: one person in the room ---------- */}
      <Over from={43.95} to={56.9}>
        <MapGraphic />
      </Over>

      {/* "You sold the project to the client, but the founder's in a different city" — faceless B-roll */}
      <Over from={60.4} to={64.0}>
        <SplitGrid clips={['broll/230.mp4', 'broll/101.mp4', 'broll/255.mp4', 'broll/194.mp4']} />
      </Over>
      <Over from={64.0} to={66.75}>
        <Label text="YOUR TEAM ISN’T" x={1380} y={430} delay={at(65.58) - at(64.0)} size={58} />
        <ArrowTo />
      </Over>

      <Over from={67.45} to={70.95}>
        <MythCard strikeAt={at(70.46) - at(67.45)} />
      </Over>
      <Over from={71.1} to={76.95}>
        <RoomSplit secondAt={at(74.32) - at(71.1)} />
      </Over>

      <Over from={92.7} to={98.45}>
        <CallSheet highlightAt={at(93.28) - at(92.7)} />
      </Over>
      <Over from={98.55} to={103.25}>
        <OwnedList times={[99.82, 100.36, 100.82, 101.5, 102.58].map((s) => at(s) - at(98.55) - 2)} />
      </Over>

      <Over from={106.6} to={109.45}>
        <Label text="ONE VOICE ON SET" x={1400} y={400} delay={at(107.44) - at(106.6)} size={56} />
        <Label text="(NOT MINE)" x={1460} y={500} delay={at(108.98) - at(106.6)} size={40} />
      </Over>

      <Over from={113.4} to={117.45}>
        <Label text="SAME CITY" x={420} y={330} delay={at(113.5) - at(113.4)} size={46} outAt={at(116.2) - at(113.4)} />
        <Label text="SAME LEAD" x={430} y={430} delay={at(114.3) - at(113.4)} size={46} outAt={at(116.2) - at(113.4)} />
        <Label text="TWO CREW SIZES" x={1420} y={400} delay={at(116.3) - at(113.4)} size={60} />
      </Over>

      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};

// Arrow from the label down toward host, drawn on after the label lands.
const ArrowTo: React.FC = () => {
  const d = at(65.58) - at(64.0) + 6;
  const f = useCurrentFrame();
  const draw = interpolate(f - d, [0, 12], [0, 1], {...clamp, easing: ease.out});
  const a = useIn(d + 10, 14);
  const L = 420;
  return (
    <svg width={1920} height={1080} style={{position: 'absolute', overflow: 'visible'}}>
      <path
        d="M 1250 470 C 1180 520, 1150 560, 1110 640"
        fill="none"
        stroke={C.paper}
        strokeWidth={8}
        strokeLinecap="round"
        strokeDasharray={L}
        strokeDashoffset={L * (1 - draw)}
        style={{filter: 'drop-shadow(0 3px 6px rgba(0,0,0,.4))'}}
      />
      <path d="M 1092 600 L 1108 645 L 1150 625" fill="none" stroke={C.paper} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" opacity={a} />
    </svg>
  );
};
