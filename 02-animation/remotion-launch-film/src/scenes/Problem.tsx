import React from "react";
import { interpolate, interpolateColors, useCurrentFrame } from "remotion";
import { clamp, drift, ease, enter, exitP, fadeIn, pop } from "../anim";
import { COPY, SCENES } from "../config";
import { C, E, FONT } from "../theme";
import { Icon } from "../components/Icon";
import { Camera, Counter, Headline } from "../components/motion";
import { Card, IconTile, Pill, Pos } from "../components/ui";

const len = (k: keyof typeof SCENES) => SCENES[k][1] - SCENES[k][0];

// ── The four "basics" app cards, shared by Scenes 1 → 2 for continuity.
const AppCard: React.FC<{ icon: string; label: string; sub: string; size: number }> = ({ icon, label, sub, size }) => (
  <Card
    style={{
      width: size,
      height: size,
      borderRadius: size * 0.1,
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      padding: size * 0.09,
      boxSizing: "border-box",
    }}
  >
    <div
      style={{
        width: size * 0.32,
        height: size * 0.32,
        borderRadius: size * 0.09,
        background: C.pine,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name={icon} size={size * 0.16} color={C.white} />
    </div>
    <div>
      <div style={{ fontSize: size * 0.11, fontWeight: 800, letterSpacing: -1, color: C.ink }}>{label}</div>
      <div style={{ fontSize: size * 0.065, fontWeight: 500, color: C.muted, marginTop: 4 }}>{sub}</div>
    </div>
  </Card>
);

// layout: 0 = tight grid, 1 = spread grid (end of S1), 2 = parked in corners (S2)
const appLayout = (i: number, spread: number, park: number) => {
  const sx = i % 2 === 0 ? -1 : 1;
  const sy = i < 2 ? -1 : 1;
  const d = interpolate(spread, [0, 1], [200, 232]);
  const gx = sx * d;
  const gy = 150 + sy * d;
  const px = sx * 320;
  const py = sy < 0 ? -380 : 580;
  return {
    x: interpolate(park, [0, 1], [gx, px]),
    y: interpolate(park, [0, 1], [gy, py]),
    s: interpolate(park, [0, 1], [1, 0.5]),
  };
};

export const S1Basics: React.FC = () => {
  const f = useCurrentFrame();
  const beats = [8, 36, 64, 92];
  const spread = ease(f, 124, 160, 0, 1);
  const { lines, apps } = COPY.basics;
  return (
    <Camera dur={len("basics")} keys={[{ f: 0, s: 1.04 }, { f: 174, s: 1 }]} push={0.02}>
      {/* Stacked lines: each lands on its card's beat, all stay readable */}
      <div style={{ position: "absolute", left: 54, right: 54, top: 250, textAlign: "center", fontFamily: FONT }}>
        {lines.map((l, i) => (
          <div
            key={l}
            style={{
              fontSize: i === 0 ? 70 : 58,
              fontWeight: 800,
              letterSpacing: -1.6,
              lineHeight: 1.22,
              color: i === 0 ? C.ink : C.pine,
              ...enter(f, beats[i] - 2, { dy: 34, scaleFrom: 0.96, exitAt: 158 + i * 2, exitDur: 14 }),
            }}
          >
            {l}
          </div>
        ))}
      </div>
      {apps.map((a, i) => {
        const L = appLayout(i, spread, 0);
        const p = pop(f, beats[i], 30);
        return (
          <Pos key={a.label} x={L.x} y={L.y + drift(f, 3, 0.03, i)}>
            <div style={{ opacity: fadeIn(f, beats[i], 6), transform: `translateY(${(1 - p) * 70}px) scale(${0.85 + 0.15 * p})` }}>
              <AppCard {...a} size={380} />
            </div>
          </Pos>
        );
      })}
    </Camera>
  );
};

const ACT_POS: [number, number][] = [
  [-220, -190],
  [230, -170],
  [-250, 330],
  [235, 350],
  [-30, 455],
  [40, -280],
];

export const S2Between: React.FC = () => {
  const f = useCurrentFrame();
  const park = ease(f, 0, 34, 0, 1);
  const { apps } = COPY.basics;
  const { job, activity, headline } = COPY.between;
  const focus = ease(f, 92, 112, 0, 1);
  return (
    <Camera dur={len("between")} push={0.03}>
      <Headline lines={headline} start={8} y={-700} accent={["between", "them."]} />
      {apps.map((a, i) => {
        const L = appLayout(i, 1, park);
        return (
          <Pos key={a.label} x={L.x} y={L.y + drift(f, 3, 0.03, i)}>
            <div style={{ transform: `scale(${L.s})`, opacity: interpolate(park, [0, 1], [1, 0.75]) }}>
              <AppCard {...a} size={380} />
            </div>
          </Pos>
        );
      })}
      {/* Job card */}
      <Pos y={90 + drift(f, 3, 0.025)}>
        <div style={enter(f, 6, { dy: 260, scaleFrom: 0.9 })}>
          <Card style={{ width: 620, padding: "34px 38px", boxSizing: "border-box", border: `2px solid ${C.sageLight}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <IconTile icon="pin" size={68} bg={C.pine} color={C.white} />
              <div>
                <div style={{ fontSize: 22, fontWeight: 700, color: C.muted, letterSpacing: 2, textTransform: "uppercase" }}>{job.eyebrow}</div>
                <div style={{ fontSize: 40, fontWeight: 800, letterSpacing: -1 }}>{job.title}</div>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 26 }}>
              <div>
                <div style={{ fontSize: 22, fontWeight: 600, color: C.muted }}>{job.label}</div>
                <div style={{ fontSize: 52, fontWeight: 800, color: C.pine, letterSpacing: -1 }}>
                  <Counter to={job.value} start={14} dur={50} />
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "12px 22px",
                  borderRadius: 999,
                  background: C.orangeTint,
                  color: "#8A5A12",
                  fontSize: 26,
                  fontWeight: 700,
                }}
              >
                <div style={{ width: 12, height: 12, borderRadius: 12, background: C.orange, opacity: 0.6 + 0.4 * Math.sin(f * 0.2) }} />
                {job.status}
              </div>
            </div>
          </Card>
        </div>
      </Pos>
      {/* Activity falls into the gaps */}
      {activity.map((a, i) => {
        const st = 30 + i * 7;
        const isFocus = i === 3;
        const dim = isFocus ? 1 : interpolate(focus, [0, 1], [1, 0.35]);
        const fs = isFocus ? 1 + 0.08 * focus : 1;
        return (
          <Pos key={a.label} x={ACT_POS[i][0]} y={ACT_POS[i][1] + drift(f, 4, 0.04, i * 1.7)} z={isFocus ? 5 : 2}>
            <div style={{ ...enter(f, st, { dy: -40, scaleFrom: 0.7 }) }}>
              <div style={{ opacity: dim, transform: `scale(${fs})` }}>
                <Pill icon={a.icon} label={a.label} size={26} tone={isFocus && focus > 0.5 ? "orange" : "light"} />
              </div>
            </div>
          </Pos>
        );
      })}
    </Camera>
  );
};

export const S3Missed: React.FC = () => {
  const f = useCurrentFrame();
  const { lead, breakdown, bubble, headline } = COPY.missed;
  const risk = ease(f, 60, 76, 0, 1);
  const lost = ease(f, 96, 108, 0, 1);
  const move = ease(f, 0, 34, 0, 1, E.out);
  const wiggle = f > 62 && f < 86 ? Math.sin((f - 62) * 0.75) * interpolate(f, [62, 86], [1.2, 0]) : 0;
  const border = interpolateColors(risk, [0, 1], [C.sageLight, C.red]);
  return (
    <Camera dur={len("missed")} keys={[{ f: 0, s: 1 }, { f: 174, s: 1.05, y: 20 }]} push={0}>
      <Headline lines={headline} start={4} y={-700} size={72} accent={["day."]} accentColor={C.red} />
      <Pos x={interpolate(move, [0, 1], [235, 0])} y={interpolate(move, [0, 1], [350, -150]) + drift(f, 3)}>
        <div style={{ transform: `scale(${interpolate(move, [0, 1], [0.45, 1])}) rotate(${wiggle}deg)`, opacity: fadeIn(f, 0, 6) }}>
          <Card
            style={{
              width: 780,
              padding: "38px 44px",
              boxSizing: "border-box",
              border: `3px solid ${border}`,
              boxShadow: `0 22px 60px rgba(217,71,63,${0.18 * risk}), 0 22px 48px rgba(20, 29, 39,0.09)`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                <IconTile icon="userPlus" size={68} bg={interpolateColors(risk, [0, 1], [C.sageLight, C.redTint])} color={interpolateColors(risk, [0, 1], [C.body, C.red])} />
                <div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: C.muted, letterSpacing: 2, textTransform: "uppercase" }}>{lead.eyebrow}</div>
                  <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1 }}>{lead.title}</div>
                </div>
              </div>
              <div
                style={{
                  padding: "10px 20px",
                  borderRadius: 999,
                  fontSize: 24,
                  fontWeight: 800,
                  background: interpolateColors(risk, [0, 1], [C.sageTint, C.red]),
                  color: interpolateColors(risk, [0, 1], [C.pine, C.white]),
                  transform: `scale(${risk > 0 ? 0.9 + 0.1 * pop(f, 62, 24) : 1})`,
                }}
              >
                {risk > 0.5 ? "At risk" : "New"}
              </div>
            </div>
            <div style={{ height: 2, background: C.line, margin: "28px 0" }} />
            <div style={{ position: "relative", height: 34 }}>
              <div style={{ position: "absolute", fontSize: 28, fontWeight: 600, color: C.muted, opacity: 1 - lost, transform: `translateY(${-14 * lost}px)` }}>
                {lead.valueLabel}
              </div>
              <div style={{ position: "absolute", fontSize: 28, fontWeight: 700, color: C.red, opacity: lost, transform: `translateY(${14 * (1 - lost)}px)` }}>
                {lead.lostLabel}
              </div>
            </div>
            <div
              style={{
                fontSize: 96,
                fontWeight: 800,
                letterSpacing: -3,
                color: interpolateColors(lost, [0, 1], [C.pine, C.red]),
                marginTop: 6,
                position: "relative",
                display: "inline-block",
              }}
            >
              <Counter to={lead.value} start={8} dur={60} />
              <div
                style={{
                  position: "absolute",
                  left: -6,
                  right: -6,
                  top: "54%",
                  height: 7,
                  borderRadius: 7,
                  background: C.red,
                  transformOrigin: "left center",
                  transform: `scaleX(${ease(f, 104, 124, 0, 1, E.out)})`,
                }}
              />
            </div>
          </Card>
        </div>
      </Pos>
      <Pos y={200}>
        <div style={{ display: "flex", gap: 14 }}>
          {breakdown.map((b, i) => (
            <div key={b.label} style={enter(f, 42 + i * 6, { dy: 30, scaleFrom: 0.8 })}>
              <Pill icon={b.icon} label={b.label} tone="red" size={25} style={{ boxShadow: "none" }} />
            </div>
          ))}
        </div>
      </Pos>
      <Pos x={70} y={390 + drift(f, 3, 0.03, 2)}>
        <div style={enter(f, 76, { dy: 40, dx: 40, scaleFrom: 0.85 })}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 16, fontFamily: FONT }}>
            <IconTile icon="user" size={64} />
            <div
              style={{
                background: C.white,
                border: `1px solid ${C.line}`,
                boxShadow: "0 16px 40px rgba(20, 29, 39,0.10)",
                borderRadius: "30px 30px 30px 8px",
                padding: "24px 30px",
                width: 560,
                boxSizing: "border-box",
              }}
            >
              <div style={{ fontSize: 22, fontWeight: 700, color: C.muted, marginBottom: 6 }}>Customer · 2:14 PM</div>
              <div style={{ fontSize: 34, fontWeight: 700, color: C.ink, lineHeight: 1.25 }}>“{bubble}”</div>
            </div>
          </div>
        </div>
      </Pos>
    </Camera>
  );
};

export const S4Night: React.FC = () => {
  const f = useCurrentFrame();
  const { headline, sub, time, tasks, ghost } = COPY.night;
  const colon = Math.floor(f / 30) % 2 === 0 ? 1 : 0.25;
  return (
    <Camera dur={len("night")} keys={[{ f: 0, s: 1.03 }, { f: 156, s: 1 }]} push={0.02}>
      <Headline lines={headline} start={8} y={-730} size={76} color={C.white} accent={["night."]} accentColor={C.orange} />
      <div
        style={{
          position: "absolute",
          left: 54,
          right: 54,
          top: 960 - 640,
          textAlign: "center",
          fontFamily: FONT,
          fontSize: 40,
          fontWeight: 600,
          color: C.sage,
          ...enter(f, 22, { dy: 20 }),
        }}
      >
        {sub}
      </div>
      {/* faded calendar: subtle emotional cue */}
      <Pos x={10} y={575}>
        <div style={{ opacity: 0.22 * fadeIn(f, 50, 24), transform: `rotate(-4deg) translateY(${drift(f, 4)}px)` }}>
          <div
            style={{
              width: 520,
              borderRadius: 26,
              border: "2px dashed rgba(205, 214, 225,0.7)",
              padding: "22px 28px",
              boxSizing: "border-box",
              fontFamily: FONT,
              color: C.sageLight,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 22, fontWeight: 700, letterSpacing: 2, marginBottom: 10 }}>
              <Icon name="calendar" size={24} color={C.sageLight} /> TONIGHT
            </div>
            {ghost.map((g) => (
              <div key={g.label} style={{ display: "flex", justifyContent: "space-between", fontSize: 30, fontWeight: 600, padding: "6px 0", textDecoration: "line-through" }}>
                <span>{g.label}</span>
                <span>{g.time}</span>
              </div>
            ))}
          </div>
        </div>
      </Pos>
      <Pos y={-400}>
        <div style={enter(f, 4, { dy: 40, scaleFrom: 0.9 })}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 26,
              padding: "26px 44px",
              borderRadius: 34,
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.12)",
              fontFamily: FONT,
              color: C.white,
            }}
          >
            <Icon name="moon" size={58} color={C.orange} />
            <div style={{ fontSize: 104, fontWeight: 800, letterSpacing: -3, fontVariantNumeric: "tabular-nums" }}>
              {time[0]}
              <span style={{ opacity: colon }}>:</span>
              {time[1]}
              <span style={{ fontSize: 46, fontWeight: 700, color: C.sage, marginLeft: 14, letterSpacing: 0 }}>{time[2]}</span>
            </div>
          </div>
        </div>
      </Pos>
      {tasks.map((t, i) => (
        <Pos key={t.label} y={-150 + i * 112} x={(i % 2 ? 1 : -1) * 10}>
          <div style={{ ...enter(f, 30 + i * 5, { dy: -60, scaleFrom: 0.9 }), transform: `${enter(f, 30 + i * 5, { dy: -60, scaleFrom: 0.9 }).transform} rotate(${(i % 2 ? 1 : -1) * 1.2 + drift(f, 0.3, 0.05, i)}deg)` }}>
            <TaskRow {...t} />
          </div>
        </Pos>
      ))}
    </Camera>
  );
};

export const TaskRow: React.FC<{ label: string; icon: string }> = ({ label, icon }) => (
  <Card style={{ width: 760, height: 96, borderRadius: 26, display: "flex", alignItems: "center", gap: 20, padding: "0 30px 0 16px", boxSizing: "border-box" }}>
    <IconTile icon={icon} size={64} />
    <div style={{ flex: 1, fontSize: 32, fontWeight: 700, color: C.ink, whiteSpace: "nowrap" }}>{label}</div>
    <div style={{ width: 16, height: 16, borderRadius: 16, background: C.orange }} />
  </Card>
);

export { exitP, clamp };
