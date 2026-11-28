import React from "react";
import { interpolate, interpolateColors, useCurrentFrame } from "remotion";
import { clamp, drift, ease, enter, exitP, fadeIn, pop, press } from "../anim";
import { BRAND, COPY, SCENES } from "../config";
import { C, E, FONT, SHADOW } from "../theme";
import { Icon } from "../components/Icon";
import { Camera, Headline, Route } from "../components/motion";
import { AgentCard, Card, IconTile, Pill, Pos, typed } from "../components/ui";
import { Hub } from "../components/Brand";
import { OutroLogo } from "../components/OutroLogo";
import { TaskRow } from "./Problem";

const len = (k: keyof typeof SCENES) => SCENES[k][1] - SCENES[k][0];

// Route row used by S6/S7: [source pill] → hub → [agent pill]
const RouteRow: React.FC<{ from: { icon: string; label: string }; to: { icon: string; label: string }; y: number; exitAt?: number }> = ({
  from,
  to,
  y,
  exitAt,
}) => {
  const f = useCurrentFrame();
  const x = exitAt === undefined ? 0 : exitP(f, exitAt, 16);
  return (
    <div style={{ position: "absolute", inset: 0, opacity: 1 - x }}>
      <Route from={[-300, y]} to={[0, y]} start={6} dur={22} bend={-0.18} />
      <Route from={[0, y]} to={[300, y]} start={26} dur={22} bend={-0.18} />
      <Pos x={-300} y={y}>
        <div style={enter(f, 0, { dx: -60, dy: 0, scaleFrom: 0.8 })}>
          <Pill icon={from.icon} label={from.label} size={24} />
        </div>
      </Pos>
      <Pos y={y}>
        <Hub size={110} start={14} label={false} ringEvery={45} />
      </Pos>
      <Pos x={300} y={y}>
        <div style={enter(f, 40, { dx: 60, dy: 0, scaleFrom: 0.8 })}>
          <Pill icon={to.icon} label={to.label} size={24} tone="pine" />
        </div>
      </Pos>
    </div>
  );
};

// ── S5 Meet the product: scattered → organized
const PILE: { label: string; icon: string; x: number; y: number; kind: "task" | "pill" }[] = [
  ...COPY.night.tasks.map((t, i) => ({ ...t, x: (i % 2 ? 1 : -1) * 10, y: -150 + i * 112, kind: "task" as const })),
  { label: "Incoming call", icon: "phone", x: -280, y: -420, kind: "pill" },
  { label: "New SMS", icon: "message", x: 300, y: -380, kind: "pill" },
  { label: "Website chat", icon: "globe", x: -300, y: 520, kind: "pill" },
  { label: "Customer email", icon: "mail", x: 280, y: 560, kind: "pill" },
  { label: "Estimate request", icon: "file", x: 0, y: 680, kind: "pill" },
];

const NODES = [
  { icon: "phone", label: "Phone", x: -320, y: -250 },
  { icon: "mail", label: "Inbox", x: 320, y: -250 },
  { icon: "calendar", label: "Calendar", x: -320, y: 360 },
  { icon: "receipt", label: "Invoice App", x: 320, y: 360 },
];
const HUB_Y = 40;

export const S5Meet: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Camera dur={len("meet")} keys={[{ f: 0, s: 1.06 }, { f: 70, s: 1 }]} push={0.025}>
      {NODES.map((n, i) => (
        <Route key={n.label} from={[0, HUB_Y]} to={[n.x, n.y]} start={104 + i * 6} dur={26} bend={i % 2 ? 0.12 : -0.12} />
      ))}
      {PILE.map((p, i) => {
        const st = 22 + i * 3;
        const t = ease(f, st, st + 24, 0, 1, E.in);
        const x = interpolate(t, [0, 1], [p.x, 0]);
        const y = interpolate(t, [0, 1], [p.y, HUB_Y]);
        const appear = p.kind === "task" ? 1 : fadeIn(f, i * 2 - 10, 10);
        return (
          <Pos key={p.label} x={x} y={y}>
            <div
              style={{
                opacity: appear * (1 - interpolate(t, [0.7, 1], [0, 1], clamp)),
                transform: `scale(${interpolate(t, [0, 1], [1, 0.15])}) rotate(${p.kind === "task" ? (i % 2 ? 1 : -1) * 1.2 : 0}deg)`,
              }}
            >
              {p.kind === "task" ? <TaskRow label={p.label} icon={p.icon} /> : <Pill icon={p.icon} label={p.label} size={26} />}
            </div>
          </Pos>
        );
      })}
      <Pos y={HUB_Y}>
        <Hub size={240} start={44} labelStart={60} />
      </Pos>
      {NODES.map((n, i) => (
        <Pos key={n.label} x={n.x} y={n.y + drift(f, 3, 0.03, i)}>
          <div style={enter(f, 120 + i * 6, { dy: 0, scaleFrom: 0.6 })}>
            <Card style={{ width: 230, height: 190, borderRadius: 30, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14 }}>
              <IconTile icon={n.icon} size={76} bg={C.pine} color={C.white} round={false} />
              <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: -0.5 }}>{n.label}</div>
            </Card>
          </div>
        </Pos>
      ))}
      <Headline lines={COPY.meet.headline} start={66} y={-720} size={112} color={C.pine} />
      <div
        style={{
          position: "absolute",
          left: 54,
          right: 54,
          top: 960 - 600,
          textAlign: "center",
          fontFamily: FONT,
          fontSize: 42,
          fontWeight: 700,
          color: C.body,
          letterSpacing: -0.5,
          ...enter(f, 82, { dy: 24 }),
        }}
      >
        {COPY.meet.sub}
      </div>
    </Camera>
  );
};

// ── S6 Receptionist call
const Bubble: React.FC<{ who: string; text: string; me?: boolean; muted?: boolean }> = ({ who, text, me, muted }) => (
  <div style={{ display: "flex", flexDirection: "column", alignItems: me ? "flex-end" : "flex-start", opacity: muted ? 0.45 : 1 }}>
    <div style={{ fontSize: 20, fontWeight: 700, color: me ? C.sage : "rgba(255,255,255,0.55)", marginBottom: 8, letterSpacing: 1, textTransform: "uppercase" }}>{who}</div>
    <div
      style={{
        maxWidth: 400,
        padding: "16px 22px",
        borderRadius: me ? "26px 26px 8px 26px" : "26px 26px 26px 8px",
        background: me ? "#EEF1F5" : "rgba(255,255,255,0.10)",
        color: me ? C.ink : C.white,
        fontSize: 26,
        fontWeight: 600,
        lineHeight: 1.28,
      }}
    >
      {text}
    </div>
  </div>
);

export const S6Reception: React.FC = () => {
  const f = useCurrentFrame();
  const R = COPY.reception;
  const shift = ease(f, 206, 246, 0, 1);
  const stageB = ease(f, 318, 346, 0, 1);
  const talking = (a: number, b: number) => interpolate(f, [a, a + 8, b - 8, b], [0, 1, 1, 0], clamp);
  const amp = Math.max(talking(12, 170), talking(180, 420)) * (1 - 0.6 * stageB) + 0.12;
  const secs = Math.max(0, Math.floor((f - 40) / 60));
  const leadStart = 226;
  return (
    <Camera dur={len("reception")} keys={[{ f: 0, s: 1 }, { f: 206, s: 1 }, { f: 246, s: 0.98 }]} push={0.03}>
      <Headline lines={R.headline} start={0} y={-770} size={60} accent={["qualifies", "leads"]} exitAt={len("reception") - 16} />
      <RouteRow from={{ icon: "phone", label: R.from }} to={{ icon: "bellDesk", label: "Receptionist" }} y={-560} exitAt={len("reception") - 16} />
      {/* Phone */}
      <Pos x={interpolate(shift, [0, 1], [0, -245])} y={150}>
        <div style={enter(f, 30, { dy: 400, scaleFrom: 0.9, exitAt: len("reception") - 16 })}>
          <div
            style={{
              width: 520,
              height: 900,
              borderRadius: 76,
              background: `linear-gradient(180deg, #152A44 0%, ${C.pineDeep} 100%)`,
              border: "10px solid #2B3746",
              boxShadow: "0 40px 90px rgba(15, 29, 48,0.35)",
              position: "relative",
              overflow: "hidden",
              fontFamily: FONT,
              color: C.white,
              boxSizing: "border-box",
            }}
          >
            <div style={{ position: "absolute", top: 22, left: "50%", transform: "translateX(-50%)", width: 170, height: 40, borderRadius: 40, background: "#05080D" }} />
            <div style={{ position: "absolute", top: 92, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ padding: "8px 22px", borderRadius: 999, background: "rgba(255,255,255,0.10)", fontSize: 22, fontWeight: 600, display: "flex", gap: 10, alignItems: "center" }}>
                <div style={{ width: 10, height: 10, borderRadius: 10, background: C.green }} />
                On call · 00:{String(secs).padStart(2, "0")}
              </div>
              <div style={{ marginTop: 26, width: 120, height: 120, borderRadius: 120, background: "rgba(255,255,255,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon name="bellDesk" size={56} color={C.white} />
              </div>
              <div style={{ marginTop: 18, fontSize: 34, fontWeight: 800, letterSpacing: -0.5 }}>{R.to}</div>
              {/* waveform */}
              <div style={{ marginTop: 22, height: 64, display: "flex", alignItems: "center", gap: 6 }}>
                {Array.from({ length: 30 }).map((_, i) => {
                  const h = 6 + 52 * amp * Math.abs(Math.sin(f * 0.21 + i * 0.63) * Math.cos(f * 0.07 + i * 0.29));
                  return <div key={i} style={{ width: 6, height: h, borderRadius: 6, background: i % 3 ? "#5FC48A" : C.sage, opacity: 0.9 }} />;
                })}
              </div>
            </div>
            {/* transcript */}
            <div style={{ position: "absolute", left: 28, right: 28, top: 450, height: 300 }}>
              {[0, 1].map((k) => {
                const st = k === 0 ? 14 : 182;
                const top = k === 0 ? 0 : 128;
                return (
                  <div key={k} style={{ position: "absolute", left: 0, right: 0, top: top - stageB * 170, opacity: (1 - stageB) * fadeIn(f, st, 8), transform: `translateY(${(1 - pop(f, st, 26)) * 30}px)` }}>
                    <Bubble who={R.transcript[k].who} text={R.transcript[k].text} me={k === 1} />
                  </div>
                );
              })}
              {[2, 3].map((k) => {
                const st = k === 2 ? 330 : 360;
                const top = k === 2 ? 0 : 108;
                return (
                  <div key={k} style={{ position: "absolute", left: 0, right: 0, top, opacity: fadeIn(f, st, 10), transform: `translateY(${(1 - pop(f, st, 26)) * 30}px)` }}>
                    <Bubble who={R.transcript[k].who} text={R.transcript[k].text} me={k === 3} muted />
                  </div>
                );
              })}
            </div>
            <div style={{ position: "absolute", bottom: 30, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 70 }}>
              <div style={{ width: 84, height: 84, borderRadius: 84, background: "#E5534B", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon name="phone" size={36} color={C.white} style={{ transform: "rotate(135deg)" }} />
              </div>
              <div style={{ width: 84, height: 84, borderRadius: 84, background: "rgba(255,255,255,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon name="volume" size={36} color={C.white} />
              </div>
            </div>
          </div>
        </div>
      </Pos>
      {/* Lead card populating */}
      <Pos x={268} y={300 + drift(f, 3)}>
        <div style={enter(f, leadStart - 12, { dx: 420, dy: 0, scaleFrom: 0.9, exitAt: len("reception") - 16 })}>
          <Card
            style={{
              width: 430,
              padding: "30px 30px 14px",
              boxSizing: "border-box",
              boxShadow: `0 0 0 ${8 * fadeIn(f, 316, 20)}px rgba(79,180,119,0.12), ${SHADOW}`,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <div style={{ fontSize: 28, fontWeight: 800, color: C.pine, letterSpacing: 0.5 }}>NEW LEAD</div>
              <div style={{ width: 54, height: 54, borderRadius: 54, background: C.pine, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${pop(f, 316, 26)})` }}>
                <Icon name="check" size={30} color={C.white} stroke={3} />
              </div>
            </div>
            {R.lead.map((row, i) => {
              const st = leadStart + 8 + i * 20;
              const isStatus = row.label === "Status";
              return (
                <div
                  key={row.label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 18,
                    padding: "16px 0",
                    borderTop: i ? `2px solid ${C.line}` : "none",
                    opacity: fadeIn(f, st, 8),
                    transform: `translateX(${(1 - pop(f, st, 24)) * 30}px)`,
                  }}
                >
                  <IconTile icon={row.icon} size={58} bg="#E8EBEF" color={C.body} />
                  <div>
                    <div style={{ fontSize: 20, fontWeight: 600, color: C.muted }}>{row.label}</div>
                    {isStatus ? (
                      <div style={{ marginTop: 4, display: "inline-block", padding: "6px 18px", borderRadius: 999, background: C.sageTint, color: C.pine, fontSize: 26, fontWeight: 700, transform: `scale(${pop(f, st + 6, 24)})` }}>
                        {row.value}
                      </div>
                    ) : (
                      <div style={{ fontSize: 30, fontWeight: 700, color: C.ink, minHeight: 38 }}>{typed(row.value, f, st + 4, 0.9)}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </Card>
        </div>
      </Pos>
    </Camera>
  );
};

// ── S7 Chat Agent + workflow
export const S7Chat: React.FC = () => {
  const f = useCurrentFrame();
  const K = COPY.chat;
  const A_OUT = 186; // part A exit starts
  const B = 190; // part B starts while A is still leaving (overlap)
  const xA = exitP(f, A_OUT, 18);
  const STRIP = B + 54;
  const stepAt = (i: number) => STRIP + 30 + i * 34;
  const booked = f >= 168;
  return (
    <Camera dur={len("chat")} keys={[{ f: 0, s: 1 }, { f: A_OUT, s: 1.02 }, { f: B + 30, s: 1 }]} push={0.02}>
      {/* Part A: chat */}
      <Headline lines={K.headlineA} start={0} y={-770} size={60} accent={["website"]} exitAt={A_OUT} />
      <RouteRow from={{ icon: "globe", label: K.from }} to={{ icon: "chat", label: K.to }} y={-560} exitAt={A_OUT} />
      <Pos y={110}>
        <div style={{ ...enter(f, 26, { dy: 300, scaleFrom: 0.92 }), opacity: fadeIn(f, 26, 8) * (1 - xA), transform: `${enter(f, 26, { dy: 300, scaleFrom: 0.92 }).transform} translateY(${-40 * xA}px) scale(${1 - 0.04 * xA})` }}>
          <Card style={{ width: 760, height: 720, overflow: "hidden", position: "relative" }}>
            <div style={{ background: C.pine, padding: "28px 34px", display: "flex", alignItems: "center", gap: 18, color: C.white }}>
              <IconTile icon="chat" size={64} bg="rgba(255,255,255,0.14)" color={C.white} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 32, fontWeight: 800 }}>{BRAND.name} Chat Agent</div>
                <div style={{ fontSize: 22, fontWeight: 600, opacity: 0.8, display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 10, height: 10, borderRadius: 10, background: "#7EE2A8" }} /> Online now
                </div>
              </div>
            </div>
            <div style={{ padding: "34px 34px", display: "flex", flexDirection: "column", gap: 26 }}>
              <div style={{ alignSelf: "flex-end", ...enter(f, 44, { dy: 24, dx: 30, scaleFrom: 0.85 }) }}>
                <div style={{ fontSize: 20, fontWeight: 700, color: C.muted, textAlign: "right", marginBottom: 8 }}>VISITOR</div>
                <div style={{ background: C.pine, color: C.white, padding: "20px 26px", borderRadius: "26px 26px 8px 26px", fontSize: 32, fontWeight: 600 }}>{K.customer}</div>
              </div>
              <div style={{ alignSelf: "flex-start", display: "flex", gap: 14, alignItems: "flex-end" }}>
                <div style={{ opacity: fadeIn(f, 66, 6) }}>
                  <IconTile icon="chat" size={54} bg={C.sageLight} color={C.pine} />
                </div>
                <div style={{ position: "relative" }}>
                  {/* typing indicator */}
                  <div style={{ position: "absolute", bottom: 0, left: 0, opacity: f >= 66 && f < 100 ? 1 : 0, display: "flex", gap: 8, padding: "22px 26px", background: "#EDF0F4", borderRadius: "26px 26px 26px 8px" }}>
                    {[0, 1, 2].map((d) => (
                      <div key={d} style={{ width: 12, height: 12, borderRadius: 12, background: C.muted, transform: `translateY(${Math.sin(f * 0.3 - d * 0.9) * 5}px)` }} />
                    ))}
                  </div>
                  <div style={enter(f, 100, { dy: 24, dx: -30, scaleFrom: 0.85 })}>
                    <div style={{ fontSize: 20, fontWeight: 700, color: C.muted, marginBottom: 8 }}>CHAT AGENT</div>
                    <div style={{ background: "#EDF0F4", color: C.ink, padding: "20px 26px", borderRadius: "26px 26px 26px 8px", fontSize: 32, fontWeight: 600, maxWidth: 520, lineHeight: 1.3 }}>{K.agent}</div>
                  </div>
                </div>
              </div>
              <div style={{ alignSelf: "flex-start", marginLeft: 68, ...enter(f, 128, { dy: 20, scaleFrom: 0.8 }) }}>
                <div
                  style={{
                    transform: `scale(${press(f, 160)})`,
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "18px 28px",
                    borderRadius: 999,
                    border: `2px solid ${C.pine}`,
                    background: booked ? C.pine : C.white,
                    color: booked ? C.white : C.pine,
                    fontSize: 28,
                    fontWeight: 700,
                  }}
                >
                  <Icon name={booked ? "check" : "calendar"} size={28} color={booked ? C.white : C.pine} stroke={booked ? 3 : 2} />
                  {booked ? K.ctaDone : K.cta}
                </div>
              </div>
            </div>
            <div style={{ position: "absolute", left: 34, right: 34, bottom: 30, height: 76, borderRadius: 999, background: "#EEF1F5", display: "flex", alignItems: "center", padding: "0 10px 0 30px", fontSize: 26, color: C.muted, fontWeight: 500 }}>
              <div style={{ flex: 1 }}>Type a message…</div>
              <div style={{ width: 58, height: 58, borderRadius: 58, background: C.pine, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon name="send" size={26} color={C.white} />
              </div>
            </div>
          </Card>
        </div>
      </Pos>

      {/* Part B: routing to core subagents */}
      {f >= B - 2 && (
        <>
          <Headline lines={K.headlineB} start={A_OUT + 18} y={-730} size={64} accent={["Scheduled."]} />
          {K.agents.map((a, i) => (
            <Route key={a.label} from={[0, -330]} to={[(i - 1) * 330, 40]} start={B + 16 + i * 6} dur={24} bend={(i - 1) * -0.1} />
          ))}
          <Pos y={-330}>
            <Hub size={180} start={B + 10} labelStart={B + 20} ringEvery={50} />
          </Pos>
          {K.agents.map((a, i) => {
            const done = ease(f, stepAt(i + 1), stepAt(i + 1) + 12, 0, 1);
            const st = B + 22 + i * 6;
            return (
              <Pos key={a.label} x={(i - 1) * 330} y={40 + drift(f, 3, 0.03, i)}>
                <div style={enter(f, st, { dy: 60, scaleFrom: 0.8 })}>
                  <Card style={{ width: 290, height: 230, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, position: "relative", border: `2px solid ${interpolateColors(done, [0, 1], [C.line, C.sageLight])}` }}>
                    <IconTile icon={a.icon} size={84} />
                    <div style={{ fontFamily: FONT, fontSize: 32, fontWeight: 800, letterSpacing: -0.5 }}>{a.label}</div>
                    <div style={{ position: "absolute", top: 18, right: 18, width: 34, height: 34, borderRadius: 34, background: interpolateColors(done, [0, 1], [C.orangeTint, C.green]), display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {done > 0.5 ? <Icon name="check" size={20} color={C.white} stroke={3.5} /> : <div style={{ width: 12, height: 12, borderRadius: 12, background: C.orange, opacity: 0.5 + 0.5 * Math.sin(f * 0.25 + i) }} />}
                    </div>
                  </Card>
                </div>
              </Pos>
            );
          })}
          <ProgressStrip steps={K.steps} start={STRIP} />
        </>
      )}
    </Camera>
  );
};

const ProgressStrip: React.FC<{ steps: string[]; start: number }> = ({ steps, start }) => {
  const f = useCurrentFrame();
  const xs = [-405, -135, 135, 405];
  const doneAt = (i: number) => start + 30 + i * 34;
  const fill = interpolate(f, [doneAt(0), doneAt(3)], [0, 1], { ...clamp, easing: E.inOut });
  return (
    <div style={{ position: "absolute", inset: 0, ...enter(f, start, { dy: 40, scaleFrom: 0.95 }) }}>
      <Pos y={380}>
        <div style={{ width: 810, height: 8, borderRadius: 8, background: C.line, position: "relative" }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${fill * 100}%`, borderRadius: 8, background: C.pine }} />
        </div>
      </Pos>
      {steps.map((s, i) => {
        const p = pop(f, doneAt(i), 24);
        const on = f >= doneAt(i);
        return (
          <Pos key={s} x={xs[i]} y={410}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, marginTop: -30 }}>
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 64,
                  background: on ? C.pine : C.white,
                  border: `4px solid ${on ? C.pine : C.sageLight}`,
                  boxSizing: "border-box",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transform: `scale(${on ? 0.85 + 0.15 * p : 1})`,
                  boxShadow: on ? "0 10px 24px rgba(30, 58, 95,0.25)" : "none",
                }}
              >
                {on && <Icon name="check" size={30} color={C.white} stroke={3.5} style={{ transform: `scale(${p})` }} />}
              </div>
              <div style={{ fontFamily: FONT, fontSize: 26, fontWeight: 700, color: on ? C.ink : C.muted, whiteSpace: "nowrap" }}>{s}</div>
            </div>
          </Pos>
        );
      })}
    </div>
  );
};

// ── S8 SMS + email
export const S8Updates: React.FC = () => {
  const f = useCurrentFrame();
  const U = COPY.updates;
  const HUBY = -420;
  const from = (start: number, toY: number) => {
    const p = pop(f, start, 30);
    return {
      opacity: fadeIn(f, start, 6),
      transform: `translateY(${(1 - p) * (HUBY - toY)}px) scale(${0.3 + 0.7 * p})`,
    };
  };
  return (
    <Camera dur={len("updates")} push={0.03}>
      <Headline lines={U.headline} start={4} y={-760} size={62} accent={["automatically"]} />
      <Route from={[0, HUBY]} to={[0, -40]} start={10} dur={16} />
      <Route from={[0, -40]} to={[0, 290]} start={24} dur={14} />
      <Route from={[0, 290]} to={[0, 520]} start={40} dur={12} />
      <Pos y={HUBY}>
        <Hub size={150} start={0} label={false} ringEvery={40} />
      </Pos>
      <Pos y={-40 + drift(f, 3)}>
        <div style={from(12, -40)}>
          <Card style={{ width: 840, padding: "28px 32px", boxSizing: "border-box" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 18 }}>
              <IconTile icon="message" size={58} bg={C.sageTint} color={C.pine} round={false} />
              <div style={{ flex: 1, fontSize: 28, fontWeight: 800 }}>
                SMS <span style={{ color: C.muted, fontWeight: 600 }}>· to Sarah M.</span>
              </div>
              <div style={{ fontSize: 22, fontWeight: 700, color: C.green, display: "flex", alignItems: "center", gap: 6, opacity: fadeIn(f, 50, 10) }}>
                <Icon name="check" size={22} color={C.green} stroke={3} /> Delivered
              </div>
            </div>
            <div style={{ background: C.pine, color: C.white, borderRadius: "26px 26px 26px 8px", padding: "20px 26px", fontSize: 32, fontWeight: 600, lineHeight: 1.3 }}>{U.sms}</div>
          </Card>
        </div>
      </Pos>
      <Pos y={290 + drift(f, 3, 0.03, 1)}>
        <div style={from(28, 290)}>
          <Card style={{ width: 840, padding: "28px 32px", boxSizing: "border-box" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <IconTile icon="mail" size={58} bg={C.sageTint} color={C.pine} round={false} />
              <div style={{ flex: 1, fontSize: 28, fontWeight: 800 }}>
                Email <span style={{ color: C.muted, fontWeight: 600 }}>· Estimate #1042</span>
              </div>
            </div>
            <div style={{ fontSize: 36, fontWeight: 800, letterSpacing: -0.5, marginBottom: 18 }}>{U.email}</div>
            <div style={{ display: "inline-block", padding: "12px 24px", borderRadius: 999, background: C.sageTint, color: C.pine, fontSize: 24, fontWeight: 700 }}>Review estimate →</div>
          </Card>
        </div>
      </Pos>
      <Pos y={520 + drift(f, 3, 0.03, 2)}>
        <div style={from(44, 520)}>
          <Pill icon="bell" label={`${U.reminder}  ✓`} tone="pine" size={28} />
        </div>
      </Pos>
    </Camera>
  );
};

// ── S9 Escalation
export const S9Escalation: React.FC = () => {
  const f = useCurrentFrame();
  const X = COPY.escalation;
  const shake = f > 18 && f < 40 ? Math.sin((f - 18) * 1.4) * interpolate(f, [18, 40], [6, 0]) : 0;
  const glow = 0.5 + 0.5 * Math.sin(f * 0.14);
  return (
    <Camera dur={len("escalation")} keys={[{ f: 0, s: 1 }, { f: 80, s: 1 }, { f: 120, s: 1.03, y: -30 }]} push={0.02}>
      <Headline lines={X.headline} start={2} y={-760} size={64} accent={["you"]} accentColor={C.red} />
      <Route from={[0, -480]} to={[0, -170]} start={30} dur={20} color={C.red} packet={C.red} />
      <Route from={[0, -170]} to={[0, 20]} start={52} dur={16} />
      <Route from={[0, 20]} to={[0, 300]} start={72} dur={16} color={C.red} packet={C.red} />
      <Pos y={-480} x={shake}>
        <div style={enter(f, 6, { dx: -500, dy: 0, scaleFrom: 0.95 })}>
          <Card style={{ width: 820, padding: "26px 30px", boxSizing: "border-box", display: "flex", gap: 20, alignItems: "flex-start" }}>
            <IconTile icon="user" size={64} />
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                <div style={{ fontSize: 22, fontWeight: 700, color: C.muted }}>Customer · SMS</div>
                <div style={{ padding: "4px 14px", borderRadius: 999, background: C.redTint, color: C.red, fontSize: 20, fontWeight: 800 }}>PRIORITY</div>
              </div>
              <div style={{ fontSize: 36, fontWeight: 800, letterSpacing: -0.5, lineHeight: 1.25 }}>“{X.message}”</div>
            </div>
          </Card>
        </div>
      </Pos>
      <Pos y={-170}>
        <Hub size={150} start={36} label={false} ringEvery={40} />
      </Pos>
      <Pos y={20}>
        <div style={enter(f, 58, { dy: 0, scaleFrom: 0.6 })}>
          <Pill icon="alert" label={X.agent} tone="red" size={28} style={{ background: C.white, boxShadow: SHADOW }} />
        </div>
      </Pos>
      <Pos y={300 + drift(f, 3)}>
        <div style={enter(f, 82, { dy: 80, scaleFrom: 0.9 })}>
          <Card
            style={{
              width: 840,
              overflow: "hidden",
              border: `3px solid ${C.red}`,
              boxShadow: `0 0 0 ${10 + glow * 10}px rgba(217,71,63,${0.1 * glow}), ${SHADOW}`,
            }}
          >
            <div style={{ background: C.redTint, padding: "24px 32px", display: "flex", alignItems: "center", gap: 18 }}>
              <IconTile icon="alert" size={64} bg={C.red} color={C.white} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 40, fontWeight: 800, color: C.red, letterSpacing: -0.5 }}>{X.alertTitle}</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: C.muted }}>Owner alert · just now</div>
              </div>
            </div>
            <div style={{ padding: "26px 32px 32px" }}>
              <div style={{ fontSize: 34, fontWeight: 700, marginBottom: 22 }}>{X.alertBody}</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: C.muted, letterSpacing: 1.5, marginBottom: 12 }}>RECOMMENDED ACTION</div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 14,
                  padding: "20px 34px",
                  borderRadius: 999,
                  background: C.pine,
                  color: C.white,
                  fontSize: 32,
                  fontWeight: 800,
                  transform: `scale(${press(f, 160) * (1 + 0.02 * glow)})`,
                  boxShadow: "0 14px 30px rgba(30, 58, 95,0.3)",
                }}
              >
                <Icon name="phone" size={30} color={C.white} /> {X.action}
              </div>
            </div>
          </Card>
        </div>
      </Pos>
    </Camera>
  );
};

// ── S10 Full AI staff + outro
const HUB10 = -60;
const slot = (i: number): [number, number] => {
  if (i === 10) return [0, 500];
  const col = i % 2 ? 250 : -250;
  const row = Math.floor(i / 2);
  const ys = [-470, -360, 170, 280, 390];
  return [col, ys[row]];
};

export const S10Outro: React.FC = () => {
  const f = useCurrentFrame();
  const O = COPY.outro;
  const COLLAPSE = 214;
  const hubOut = ease(f, COLLAPSE + 26, COLLAPSE + 44, 0, 1, E.in);
  return (
    <Camera dur={len("outro")} keys={[{ f: 0, s: 1.12 }, { f: 64, s: 1 }]} push={0.03}>
      <Headline lines={O.headline} start={8} y={-760} size={60} accent={["AI", "staff"]} exitAt={COLLAPSE - 6} />
      <Pos y={HUB10}>
        <div style={{ opacity: 1 - hubOut, transform: `scale(${(1 + 0.12 * ease(f, COLLAPSE, COLLAPSE + 24, 0, 1)) * (1 - 0.5 * hubOut)})` }}>
          <Hub size={190} start={0} labelStart={10} ringEvery={50} />
        </div>
      </Pos>
      {O.agents.map((a, i) => {
        const [x, y] = slot(i);
        const st = 16 + i * 4;
        const p = pop(f, st, 30);
        const dir = i === 10 ? 0 : i % 2 ? 1 : -1;
        const c = ease(f, COLLAPSE + i * 2, COLLAPSE + i * 2 + 18, 0, 1, E.in);
        const cx = interpolate(c, [0, 1], [x, 0]);
        const cy = interpolate(c, [0, 1], [y, HUB10]);
        return (
          <Pos key={a.label} x={cx + dir * 640 * (1 - p)} y={cy + (i === 10 ? 300 * (1 - p) : 0) + drift(f, 2.5, 0.035, i)}>
            <div style={{ opacity: fadeIn(f, st, 6) * (1 - interpolate(c, [0.6, 1], [0, 1], clamp)), transform: `scale(${1 - 0.8 * c})` }}>
              <AgentCard icon={a.icon} label={a.label} width={456} active={ease(f, 90 + i * 4, 104 + i * 4, 0, 1)} />
            </div>
          </Pos>
        );
      })}
      <OutroLogo f={f - (COLLAPSE + 30)} offset={COLLAPSE + 30} />
    </Camera>
  );
};
