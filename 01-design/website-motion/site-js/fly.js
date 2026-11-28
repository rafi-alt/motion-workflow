// The scene that closes the home page: the visitor's brand on a kite, over a dotted map of the world.
//
// The idea (the designer, 2026-11-09: not the usual kite shape, something fresh and modern, and calmer than the ghuri with
// its ten panels): the kite is a wing, the curved canopy of the kites that pull riders across the water. A wing turns
// wind into pull, the way the work should turn attention into growth. It starts as a plain wasabi pill on the ground
// beside Frame; Frame tosses it up and as it climbs the pill stretches and bends into the wing, the struts and the
// bridle coming in as it opens. It carries no words until the visitor types a name, and then the name is its only
// mark (my third pass: no "your brand" on it). Under it the world is a field of dots with home, Bangladesh, as one
// ink point, which the line never crosses, and attention is the wind: Kite's five signals (signals.js: a heart, a
// comment, views, LIVE, the verified seal) sit dim on the world's biggest cities and flare wasabi, the brand's colour,
// with a glow, as attention reaches them (the designer: "make those things light up like glow"). Once a name settles on the
// wing a wave goes out from home, each signal flaring as it reaches it and then staying a little brighter while the
// name is there; the wing lights the ones it passes over (its climb, a drag), and a mouse the ones it rests on, a
// finger the ones it taps. Nothing flares on its own: every flare has a cause the visitor can see (the reviews of
// the third pass cut an ambient twinkle and a ring from home as loops with no reason). (The ghuri is kept in
// _source/archive/fly-ghuri.js.)
//
// Key frames, designed as stills first:
//   1. The plain pill on the ground right of Frame, the line slack, Frame looking at it; the signals dim.
//   2. Halfway up: the pill bent into a shallow arc, the bridle and the struts coming in, Frame's arm up; the signals
//      under it flaring.
//   3. At rest: the wing high on the right inside the margin, plain or with the name across its canopy, the bridle
//      meeting the line, the line nearly taut, rising from Frame's raised hand with a gentle sag, clear of home's
//      point and name and of every signal. Reduced motion and Pause motion show this frame, the signals lit while a
//      name is typed and dim when not, none flaring.
//   4. A name just settled: the signals near home flaring, the far ones still dim, the wave half way across.
// Timings, from the moment Frame is wholly in view above the bottom fifth of the screen (after the home page's intro,
// if it is still playing):
//   - The name holds for 700ms, so it is read before it moves. Frame crouches for 200ms and tosses 240ms after, its
//     arm starting up two frames before the wing leaves its hand.
//   - From the toss the wing opens over 900ms on an ease-out, while it climbs. The climb is a spring (16/s², damping
//     0.76) that turns at the top about 1s after the toss, so the wing is open as it gets there.
//   - At the top (the first frame it stops rising; 1.3s after the toss at the latest) Frame relaxes from 690ms and
//     the damping drops to 0.62; the breeze comes in over 1.5s: a sway of a few px and about 3° of lean.
//   - A signal's flare: the wasabi mark and its glow come up over 160ms on an ease-out and hold 240ms (longer while
//     the pointer or the wing is over it), then go out over 110ms on an ease-in, about 65% of the way in. The wave
//     reaches each signal in proportion to its distance from home, the farthest 1s in at every width, so it is seen
//     to travel; it goes out 700ms after the last key on a name not yet answered (with a touch keyboard, when the
//     field lets go), at most once in 4s. The wing lights what is within 0.55 of its size from it, from 60% open.
// The map is drawn on a canvas once per size. The wing moves by transform; while it opens its outline is redrawn each
// frame (900ms), and the line is a verlet rope whose path data is redrawn each frame (with Frame, the exceptions to
// the site's transform/opacity rule). The loop runs only while the scene is on screen and motion is on, at up to 60
// frames a second, and at 30 once the wing is up and nothing has happened for 6s. The signals are elements over the
// canvas, placed once per size; their flares are CSS transitions of opacity and scale (cue.css).

import { Mascot, C, EYES, pose } from './frame.js';
import { WORLD, isLand } from './world.js';
import { HOME, CITIES, GLYPHS, MARKS } from './signals.js';

const NS = 'http://www.w3.org/2000/svg';
const mk = (name, attrs, parent) => {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.append(e);
  return e;
};
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const out = (t) => 1 - Math.pow(1 - t, 3);
const HOLD_MS = 700, TOSS = 240, OPEN_MS = 900;
const r1 = (v) => Math.round(v * 10) / 10;
const rotP = ([x, y], deg) => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
};
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mixHex = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(lerp(v, hex(b)[i], t)).toString(16).padStart(2, '0')).join('');
const rgba = (h, a) => `rgba(${hex(h).join(', ')}, ${a})`;
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
// Letters as a reader counts them (an emoji, a letter with its accents), so a cut never splits one.
const seg = globalThis.Intl?.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const letters = (s) => (seg ? Array.from(seg.segment(s), (g) => g.segment) : [...s]);
// A cut ends on a whole word when one ends in the last 8 letters before it ("Padma River Tea…", not "…Tea Com…").
const cut = (s, max) => {
  const g = letters(s);
  if (g.length <= max) return s;
  let head = g.slice(0, max - 1);
  const sp = head.lastIndexOf(' ');
  if (sp > 0 && sp >= max - 9) head = head.slice(0, sp);
  return `${head.join('').trimEnd()}…`;
};
const pts = (a) => a.map((p) => `${r1(p[0])} ${r1(p[1])}`).join('L');
// Whether x, y is inside the polygon K (a list of points), by counting the edges a ray from it crosses.
const inPoly = (K, x, y) => {
  let o = false;
  for (let i = 0, j = K.length - 1; i < K.length; j = i++) {
    if (K[i][1] > y !== K[j][1] > y && x < ((K[j][0] - K[i][0]) * (y - K[i][1])) / (K[j][1] - K[i][1]) + K[i][0]) o = !o;
  }
  return o;
};

// Frame in the scene. Ready: the hand low on the line, eyes on the name. Hold: the top-right handle (its hand) raised
// with the line, leaning back a little against the pull, eyes up at the wing.
const READY = pose({ c: [[-56, -48], [58, -46], [56, 50], [-56, 50]], face: [3, 7, 1, 0], look: [2.4, 1.4] });
const CROUCH = pose({ c: [[-62, -30], [62, -32], [62, 50], [-62, 50]], b: [4, 3, 0, 3], face: [2, 12, 1, 0], fs: [1.1, 0.88], look: [2.4, 1.4] });
const HOLD_SPEC = { c: [[-54, -46], [62, -70], [56, 50], [-56, 50]], b: [0, -2, 0, 2], tx: -4, ty: 2, rot: 4, ha: [0, 18, 0, 0], hr: [0.38, 0.62, 0.38, 0.38], face: [4, 6, 1, 0], look: [2.2, -2.4] };
const HOLD = pose(HOLD_SPEC);
const HOLD_WIDE = pose({ ...HOLD_SPEC, ...EYES.wide });
const VB = [-110, -110, 220, 210]; // Frame's drawing box, as on the 404 page

// Where a point of Frame's drawing lands, given its pose (the transforms draw() applies, innermost first).
function posePoint(p, pt) {
  let [x, y] = rotP(pt, p.frot);
  y -= 50; x *= p.sx; y *= p.sy;
  [x, y] = rotP([x, y], p.rot);
  return [x + p.tx, y + 50 + p.ty];
}

// A rope of n links. a pins the first point; b pins the last, or null leaves it free. acc is in px/s²; damp is the
// share of its speed a point keeps from one step to the next.
class Rope {
  constructor(n) {
    this.n = n;
    this.p = Array.from({ length: n + 1 }, () => [0, 0]);
    this.q = Array.from({ length: n + 1 }, () => [0, 0]);
  }
  lay(a, b) {
    for (let i = 0; i <= this.n; i++) {
      const t = i / this.n;
      this.p[i] = [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
      this.q[i] = [...this.p[i]];
    }
  }
  step(dt, a, b, seg, ax, ay, iters = 8, damp = 0.985) {
    const { p, q, n } = this, d2 = dt * dt;
    for (let i = 1; i <= n; i++) {
      if (i === n && b) continue;
      const x = p[i][0], y = p[i][1];
      const vx = (x - q[i][0]) * damp, vy = (y - q[i][1]) * damp;
      q[i][0] = x; q[i][1] = y;
      p[i][0] = x + vx + ax * d2; p[i][1] = y + vy + ay * d2;
    }
    for (let k = 0; k < iters; k++) {
      p[0][0] = a[0]; p[0][1] = a[1];
      if (b) { p[n][0] = b[0]; p[n][1] = b[1]; }
      for (let i = 0; i < n; i++) {
        const A = p[i], B = p[i + 1];
        const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1e-6, diff = (d - seg) / d;
        const pinA = i === 0, pinB = i + 1 === n && !!b;
        const wa = pinA ? 0 : pinB ? 1 : 0.5, wb = pinB ? 0 : pinA ? 1 : 0.5;
        A[0] += dx * diff * wa; A[1] += dy * diff * wa;
        B[0] -= dx * diff * wb; B[1] -= dy * diff * wb;
      }
    }
    q[0][0] = p[0][0]; q[0][1] = p[0][1];
    if (b) { q[n][0] = p[n][0]; q[n][1] = p[n][1]; }
  }
  path() {
    const p = this.p;
    let d = `M${r1(p[0][0])} ${r1(p[0][1])}`;
    for (let i = 1; i < p.length - 1; i++) {
      d += ` Q${r1(p[i][0])} ${r1(p[i][1])} ${r1((p[i][0] + p[i + 1][0]) / 2)} ${r1((p[i][1] + p[i + 1][1]) / 2)}`;
    }
    const L = p[p.length - 1];
    return `${d} L${r1(L[0])} ${r1(L[1])}`;
  }
}

// ----- The wing, in its own space: the origin is the middle of the canopy at its centre, y down -----
// Open, the canopy's centre line is an arc of radius 1.04 s turned 62° either side of the top, 0.36 s deep at the
// centre and 0.2 s at its tips, which are cut square (an even band with cut ends reads as a made canopy; a band that
// tapers to round ends read as a banana); the leading edge is a darker band along the top; two struts each side, clear
// of the name; four bridle lines meet 0.95 s below the canopy, where the line ties on. Shut, it is a pill just long
// enough for the name (a plain one 0.6 s long), with round ends. o (0 shut, 1 open, already eased) takes the pill's length, curve, depth and
// ends to the wing's.
const R_OPEN = 1.04, HALF_ANGLE = (62 * Math.PI) / 180, DEPTH = 0.36, TIP = 0.2, KNOT = 0.95;
const wingShape = (s, o, half, F) => {
  const Rm1 = R_OPEN * s, l1 = HALF_ANGLE * Rm1;
  const T0 = F * 1.62, l0 = Math.max(half + 0.6 * F, 0.3 * s);
  const l = lerp(l0, l1, o), k = lerp(0.1 / s, 1 / Rm1, o), Tc = lerp(T0, DEPTH * s, o), Tt = lerp(T0, TIP * s, o);
  const R = 1 / k, A = l / R;
  const M = (a) => [R * Math.sin(a), R * (1 - Math.cos(a))];
  const N = (a) => [Math.sin(a), -Math.cos(a)]; // out of the canopy's top
  const th = (a) => Tt + (Tc - Tt) * (1 - (a / A) ** 2);
  const at = (a, d) => { const m = M(a), n = N(a); return [m[0] + n[0] * d, m[1] + n[1] * d]; };
  const n = 36, top = [], bot = [], band = [];
  const lw = 0.045 * s * o; // the leading edge's depth, inside the canopy
  for (let i = 0; i <= n; i++) {
    const a = -A + (2 * A * i) / n;
    top.push(at(a, th(a) / 2)); bot.push(at(a, -th(a) / 2)); band.push(at(a, th(a) / 2 - lw));
  }
  // Each end: half a circle of the end's depth on the pill, flattening to a square cut as the wing opens.
  const cap = (a, dir) => {
    const m = M(a), nn = N(a), t = [Math.cos(a), Math.sin(a)], r = Tt / 2, round = 1 - o, c = [];
    for (let j = 1; j < 12; j++) {
      const q = (Math.PI * j) / 12, u = round * dir * Math.sin(q);
      c.push([m[0] + r * (nn[0] * Math.cos(q) + u * t[0]), m[1] + r * (nn[1] * Math.cos(q) + u * t[1])]);
    }
    return c;
  };
  const body = `M${pts([...top, ...cap(A, 1), ...bot.slice().reverse(), ...cap(-A, -1).reverse()])}Z`;
  const lead = `M${pts([...top, ...band.slice().reverse()])}Z`;
  // The struts sit between the name's ends and the tips, so none crosses a letter; a plain wing's make five even cells.
  const un = clamp((half + 0.35 * F) / l1, 0.15, 0.8);
  let struts = '';
  for (const u of half > 0 ? [un + (1 - un) * 0.32, un + (1 - un) * 0.68] : [0.2, 0.6]) {
    for (const sg of [-1, 1]) { const a = sg * u * A; struts += `M${pts([at(a, th(a) / 2 - lw), at(a, -th(a) / 2 + 1)])}`; }
  }
  const knot = [lerp(-l0, 0, o), lerp(0, KNOT * s, o)];
  const feet = [-0.8, -0.3, 0.3, 0.8].map((u) => at(u * A, -th(u * A) / 2)); // where the bridle meets the canopy
  const bridle = feet.map((f) => `M${pts([f, knot])}`).join('');
  const mid = Array.from({ length: 25 }, (_, i) => M(-A + (2 * A * i) / 24));
  return { body, lead, struts, bridle, knot, feet, mid: `M${pts(mid)}`, l0, T0, top, bot };
};

export function initFly(root, { still, onMotion, getFrame = () => null }) {
  const stage = root.querySelector('[data-fly-stage]');
  const input = root.querySelector('[data-fly-name]');
  const button = root.querySelector('[data-fly-book]');
  if (!stage || !input || !button) return null;
  let copy = {};
  try { copy = JSON.parse(root.dataset.copy || '{}'); } catch { /* keep the defaults */ }
  root.querySelectorAll('[data-fly-js]').forEach((e) => { e.hidden = false; });

  // ----- The layers, bottom to top: the map, the signals, home (its point and its name), the drawing. To a screen
  // reader the stage is one picture, named for what it shows (setName keeps the name in it) -----
  const canvas = document.createElement('canvas');
  canvas.className = 'fly__map';
  const sigs = document.createElement('div');
  sigs.className = 'fly__sigs';
  const home = document.createElement('div');
  home.className = 'fly__home';
  home.innerHTML = '<i></i>';
  let homeName = null;
  if (copy.home) { homeName = document.createElement('span'); homeName.textContent = copy.home; home.append(homeName); }
  const svg = mk('svg', { class: 'fly__svg', focusable: 'false' });
  for (const e of [canvas, sigs, home, svg]) e.setAttribute('aria-hidden', 'true');
  stage.append(canvas, sigs, home, svg);
  const describe = (brand) => {
    const text = brand ? copy.alt?.replace('{brand}', brand) : copy.alt_empty;
    if (text) { stage.setAttribute('role', 'img'); stage.setAttribute('aria-label', text); }
  };
  describe('');

  // The line and the bridle behind the wing; Frame in front of the line.
  const line = mk('path', { fill: 'none', stroke: C.muted, 'stroke-width': 1.6, 'stroke-linecap': 'round' }, svg);
  const kite = mk('g', {}, svg);
  const bridle = mk('path', { fill: 'none', stroke: C.muted, 'stroke-width': 1.5 }, kite);
  // The canopy: one wasabi shape. The leading edge and the struts are a darker wasabi (about a fifth of the way to
  // night), so the wing reads as one sheet and its name as the only mark on it.
  const canopy = mk('path', { class: 'fly__wing', fill: C.wasabi }, kite);
  const EDGE = mixHex(C.wasabi, C.night, 0.18);
  const lead = mk('path', { fill: EDGE, 'pointer-events': 'none' }, kite);
  const struts = mk('path', { fill: 'none', stroke: EDGE, 'stroke-width': 2, 'stroke-linecap': 'round', 'pointer-events': 'none' }, kite);
  const midId = `fly-mid-${Math.random().toString(36).slice(2, 7)}`;
  const mid = mk('path', { id: midId, fill: 'none' }, kite);
  const word = mk('text', { class: 'fly__name', fill: C.night, 'dominant-baseline': 'central', 'pointer-events': 'none' }, kite);
  const wordPath = mk('textPath', { href: `#${midId}`, startOffset: '50%', 'text-anchor': 'middle' }, word);
  // The name is measured on a straight line of its own: a word on a path that is too short for it loses letters.
  const meter = mk('text', { class: 'fly__name', visibility: 'hidden', 'font-size': 100 }, svg);
  const m = new Mascot(svg, { viewBox: VB.join(' '), rest: 'watch', still });
  const snap = (p) => { m.from = m.to = m.shown = p; m.dur = 0; m.render(p); };
  snap(READY);

  // ----- Sizes, from the stage -----
  let W = 0, H = 0, s = 100, k = 1, fx = 0, fy = 0, fw = 0, fh = 0, phone = false;
  let rest = [0, 0], ground = [0, 0], groundY = 0, homeAt = [0, 0], span = 100;
  const pad = { l: 20, r: 20 };
  const map = { x: 0, y: 0, w: 0, h: 0 };
  let full = '', label = '', F = 24, ratio = 5, half = 0, shape = null, shapeAt = -1;
  const toStage = ([x, y]) => [fx + ((x - VB[0]) * fw) / VB[2], fy + ((y - VB[1]) * fh) / VB[3]];

  // The name at the size that fills the middle of the open canopy (0.72 of its arc either side of the top), between a
  // floor (16px on a phone, 14 on a wider screen) and 0.21 of the kite. A name is set whole whenever it fits at the
  // floor; a longer one is cut, on a whole word when one ends close to the cut ("Padma River Tea…"). With no name the
  // wing is plain, and its pill on the ground is as thick as a ten-letter name's.
  const measure = () => {
    const maxW = 2 * 0.72 * HALF_ANGLE * R_OPEN * s, floor = phone ? 16 : 14;
    const fit = (t) => {
      meter.textContent = t;
      const w = meter.getComputedTextLength();
      return w > 0 ? w / 100 : letters(t).length * 0.5;
    };
    let text = full;
    ratio = text ? fit(text) : 4.6;
    for (let n = letters(full).length - 1; n > 2 && maxW / ratio < floor; n--) { text = cut(full, n); ratio = fit(text); }
    label = text;
    wordPath.textContent = text;
    F = clamp(maxW / ratio, floor, 0.21 * s);
    word.setAttribute('font-size', r1(F));
    half = text ? (F * ratio) / 2 : 0;
    const g = wingShape(s, 0, half, F);
    ground = [fx + fw + 24 + g.l0 + g.T0 / 2, groundY - g.T0 / 2 - 2];
    shapeAt = -1; // redraw
  };

  const layout = () => {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    W = r.width; H = r.height;
    svg.setAttribute('viewBox', `0 0 ${r1(W)} ${r1(H)}`);
    phone = matchMedia('(max-width: 760px)').matches;
    const cs = getComputedStyle(root);
    pad.l = parseFloat(cs.paddingLeft) || 20; pad.r = parseFloat(cs.paddingRight) || 20;
    fw = clamp(W * 0.105, 104, 156); fh = (fw * VB[3]) / VB[2];
    fx = pad.l - (41 * fw) / VB[2]; // Frame's left handle lines up with the text
    fy = H - fh - 10;
    for (const [a, v] of [['x', fx], ['y', fy], ['width', fw], ['height', fh]]) m.svg.setAttribute(a, r1(v));
    // The world: the whole width wherever the height allows, low in the stage; across its middle on a phone, where
    // it runs a quarter wider than the screen (the open Pacific at both ends is cropped), so the land reads as land.
    map.w = phone ? W * 1.25 : Math.min(W, ((H - 24) * WORLD.w) / WORLD.h);
    map.h = (map.w * WORLD.h) / WORLD.w;
    map.x = (W - map.w) / 2;
    map.y = phone ? H * 0.62 - map.h / 2 : H - map.h - 12;
    homeAt = [map.x + ((HOME[0] + 180) / 360) * map.w, map.y + ((WORLD.lat0 - HOME[1]) / WORLD.h) * map.h];
    // The wing rests high on the right, its right tip 16px inside the margin, or at most 82% of the way across; on a
    // phone a little right of centre. About 330px across at 1440, two thirds of the screen on a phone.
    s = phone ? clamp(W * 0.33, 110, 140) : clamp(W * 0.115, 130, 190);
    k = s / 144;
    span = 2 * (R_OPEN * Math.sin(HALF_ANGLE) + 0.08) * s; // tip to tip, open
    const top = phone ? 30 : Math.max(36, H * 0.08);
    rest = [phone ? W * 0.56 : Math.min(W - pad.r - span / 2 - 16, W * 0.82), top + (DEPTH * s) / 2];
    keepClear(top);
    groundY = toStage([0, 63])[1];
    measure();
    return true;
  };

  // The map: land as a field of dots on an even grid (a cell about 9px wide), cleared round each signal.
  const drawMap = () => {
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const cols = Math.round(clamp(map.w / 9, 72, 180)), rows = Math.round((cols * WORLD.h) / WORLD.w);
    const px = map.w / cols, py = map.h / rows;
    home.style.left = `${r1(homeAt[0])}px`; home.style.top = `${r1(homeAt[1])}px`;
    measureHome();
    placeSignals(Math.min(px, py));
    const clear = ms * 0.72;
    // Dots a little larger and brighter on a small map, so a 7px grid still reads.
    const small = Math.min(px, py) < 8;
    const rd = Math.min(px, py) * (small ? 0.2 : 0.17);
    ctx.fillStyle = rgba(C.muted, small ? 0.38 : 0.3);
    ctx.beginPath();
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = map.x + (i + 0.5) * px, y = map.y + (j + 0.5) * py;
        if (x < -px || x > W + px || !isLand(-180 + ((i + 0.5) * 360) / cols, WORLD.lat0 - ((j + 0.5) * WORLD.h) / rows)) continue;
        if (marks.some((o) => Math.abs(o.x - x) < clear && Math.abs(o.y - y) < clear && Math.hypot(o.x - x, o.y - y) < clear)) continue;
        ctx.moveTo(x + rd, y); ctx.arc(x, y, rd, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  };
  // The line: on the ground it lies slack. From the toss on it is pulled nearly taut, with a gentle sag that rises
  // from Frame's hand, as a line with a wing pulling on it would (this also stops it hooking over the knot during the
  // climb).
  const lineStep = (r, dt, hand, tie, taut) => {
    const d = Math.hypot(tie[0] - hand[0], tie[1] - hand[1]);
    if (taut) r.step(dt, hand, tie, Math.max(d, 24) / r.n, 40 * k, 120 * k, 30, 0.95);
    else r.step(dt, hand, tie, Math.max(d * 1.012, 24) / r.n, 40 * k, 420 * k, 10);
  };
  // How far the breeze can carry the wing from its rest, in x and y: the sway, and 3° of lean at the knot.
  const sway = () => [22 * k + 0.05 * s, 13 * k];
  // The line at rest, as settle() lays it, for the wing resting at c: from Frame's raised hand to the knot.
  const restLine = (c) => {
    const q = rotP([0, KNOT * s], -4), tie = [c[0] + q[0], c[1] + q[1]], hand = toStage(posePoint(HOLD, HOLD.c[1]));
    const r = new Rope(lineR.n);
    r.lay(hand, tie);
    for (let i = 0; i < 240; i++) lineStep(r, 1 / 60, hand, tie, true);
    return r.p;
  };
  // Home's point stays clear of the wing, its bridle and its line: none comes within 15px of it (half the point and
  // a 10px gap) plus as far as the breeze can carry that part (all of the sway at the wing, none at Frame's hand), and
  // the point is never inside the canopy or the bridle's fan. Where the wing's own place would break that (on many
  // tablet and desktop sizes the line ran over the point, or the point sat in the wedge between the line and the
  // bridle), it rests at the nearest place that keeps it: up to a quarter of the stage to the left, up to 16px from the
  // top of the stage, 36px lower, or right as far as the margin allows, a px up counting as two and a px down or right
  // as one and a half; where none does, at the place that comes closest. The line's sag is measured once, at the
  // wing's own place, and carried to the others. The wing at rest doesn't depend on the name.
  const keepClear = (top) => {
    const [X, Y] = sway(), [hx, hy] = homeAt, want = [...rest], hand = toStage(posePoint(HOLD, HOLD.c[1]));
    const g = wingShape(s, 1, half, F), turn = (p) => rotP(p, -4);
    const kn = turn(g.knot), feet = g.feet.map(turn), outline = [...g.top, ...g.bot.slice().reverse()].map(turn);
    const chord = (c) => {
      const u = [c[0] + kn[0] - hand[0], c[1] + kn[1] - hand[1]], l = Math.hypot(u[0], u[1]) || 1;
      return [u, [-u[1] / l, u[0] / l]];
    };
    // Each point of the line as a share of the way along it and px off it, so its sag is carried to each place tried.
    const p0 = restLine(want), n = p0.length - 1, [u0, n0] = chord(want), uu = u0[0] * u0[0] + u0[1] * u0[1] || 1;
    const sag = p0.map((p) => { const x = p[0] - hand[0], y = p[1] - hand[1]; return [(x * u0[0] + y * u0[1]) / uu, x * n0[0] + y * n0[1]]; });
    // The room left round the point by the segment a–b, carried fa of the sway at a and fb at b (below 0: too close).
    const room = (a, b, fa, fb) => {
      const ex = b[0] - a[0], ey = b[1] - a[1], t = clamp(((hx - a[0]) * ex + (hy - a[1]) * ey) / (ex * ex + ey * ey || 1));
      const vx = hx - a[0] - ex * t, vy = hy - a[1] - ey * t, d = Math.hypot(vx, vy) || 1e-6;
      return d - 15 - lerp(fa, fb, t) * ((X * Math.abs(vx) + Y * Math.abs(vy)) / d);
    };
    const slack = (c) => {
      const at = (p) => [c[0] + p[0], c[1] + p[1]], C = outline.map(at), B = feet.map(at), tie = at(kn);
      if (inPoly(C, hx, hy) || inPoly([...B, tie], hx, hy)) return -1e9;
      let m = Infinity;
      for (let i = 0; i < C.length; i++) m = Math.min(m, room(C[i], C[(i + 1) % C.length], 1, 1));
      for (const f of B) m = Math.min(m, room(f, tie, 1, 1));
      const [u, nr] = chord(c);
      const P = sag.map(([a, o]) => [hand[0] + u[0] * a + o * nr[0], hand[1] + u[1] * a + o * nr[1]]);
      for (let i = 0; i < n; i++) m = Math.min(m, room(P[i], P[i + 1], sag[i][0], sag[i + 1][0]));
      return m;
    };
    const steps = (lo, hi) => {
      const a = [];
      for (let v = 0; v >= lo; v -= 4) a.push(v);
      for (let v = 4; v <= hi; v += 4) a.push(v);
      return a;
    };
    let best = null, least = null;
    for (const dy of steps(16 - top, 36)) {
      for (const dx of steps(-0.25 * W, W - pad.r - span / 2 - 16 - want[0])) {
        const cost = (dx < 0 ? -dx : 1.5 * dx) + (dy < 0 ? -2 * dy : 1.5 * dy), c = [want[0] + dx, want[1] + dy];
        if (best && cost >= best.cost) continue;
        const m = slack(c);
        if (m >= 0) best = { cost, c };
        else if (!best && (!least || m > least.m)) least = { m, c };
      }
    }
    rest = (best || least).c;
  };
  // Home's name goes in the first of eight spots round its point (under it, right, left, above, then the four
  // diagonals) that is inside the stage and clear of the wing at rest, its bridle and the line down to Frame's hand,
  // with nothing crossing between the name and its point, and stays clear as the breeze moves them; failing that,
  // the spot clear at rest that the breeze brings the fewest of them into, then the spot the fewest cross at rest.
  const measureHome = () => {
    if (!homeName) return;
    homeName.removeAttribute('style');
    const b = homeName.getBoundingClientRect();
    if (!b.width) return;
    const w = b.width, h = b.height, [hx, hy] = homeAt, [X, Y] = sway();
    const g = wingShape(s, 1, half, F);
    const at = (p) => { const q = rotP(p, -4); return [rest[0] + q[0], rest[1] + q[1]]; };
    // The canopy's outline, the bridle and the line at rest, as points a few px apart, each with the share of the sway
    // it can be carried and what it costs inside the name's box at rest (the canopy 100,000, the bridle and the line
    // 1,000) or only in the breeze (1).
    const cs = [...g.top, ...g.bot.slice().reverse()].map(at), dots = [];
    const along = (a, z, n, fa, fz, hard = 1000) => {
      for (let j = 0; j <= n; j++) dots.push([lerp(a[0], z[0], j / n), lerp(a[1], z[1], j / n), lerp(fa, fz, j / n), hard]);
    };
    cs.forEach((q, i) => along(q, cs[(i + 1) % cs.length], 3, 1, 1, 1e5));
    const tie = at(g.knot);
    for (const f of g.feet) along(at(f), tie, 16, 1, 1);
    const p = restLine(rest), n = p.length - 1;
    for (let i = 0; i < n; i++) along(p[i], p[i + 1], 8, i / n, (i + 1) / n);
    const cost = ([l, t]) => {
      if (l < 8 || l + w > W - 8 || t < 4 || t + h > H - 4) return Infinity;
      // the name's box grown to take in the point's centre, so a line between the two counts too (keepClear() has
      // already kept everything well clear of the point itself)
      const x0 = Math.min(l, hx) - 6, x1 = Math.max(l + w, hx) + 6, y0 = Math.min(t, hy) - 6, y1 = Math.max(t + h, hy) + 6;
      let c = inPoly(cs, l + w / 2, t + h / 2) ? 1e5 : 0;
      for (const [x, y, f, hard] of dots) {
        if (x > x0 && x < x1 && y > y0 && y < y1) c += hard;
        else if (x > x0 - f * X && x < x1 + f * X && y > y0 - f * Y && y < y1 + f * Y) c += 1;
      }
      return c;
    };
    const spots = [[hx - w / 2, hy + 12], [hx + 12, hy - h / 2], [hx - 12 - w, hy - h / 2], [hx - w / 2, hy - 12 - h],
      [hx + 8, hy + 8], [hx - 8 - w, hy + 8], [hx + 8, hy - 8 - h], [hx - 8 - w, hy - 8 - h]];
    let best = 0, bestCost = Infinity;
    spots.forEach((p, i) => { const c = cost(p); if (c < bestCost) { best = i; bestCost = c; } });
    if (best) Object.assign(homeName.style, { left: `${r1(spots[best][0] - hx)}px`, top: `${r1(spots[best][1] - hy)}px`, transform: 'none' });
  };

  // ----- The signals: Kite's five marks (signals.js) on the world's biggest cities -----
  // A city gets a mark where a whole one fits in the stage, clear of the wing at rest, its bridle and the line down to
  // Frame's hand (each by 6px and as much of the breeze as can reach that part), of Frame, the pill on the ground,
  // home's point and its name, and at least 3.1 marks from a bigger city's mark (74px at 1440; 2.7 on a phone), so
  // they read as single signals and not as rows; at most 16, and 5 on a phone (3 to 5 fit there). The kinds go round
  // from west to east, so neighbours differ. Each mark is drawn twice, a dim ink one and over it the wasabi one that
  // flares, over a soft wasabi glow (cue.css).
  let marks = [], ms = 24;
  const markSvg = (key, cls) => `<svg class="${cls}" viewBox="0 0 24 24">${(GLYPHS[key] || GLYPHS.dot).map(([d, f, , w = 2]) => (f
    ? `<path d="${d}" fill="currentColor"/>`
    : `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`)).join('')}</svg>`;
  const placeSignals = (cell) => {
    ms = clamp(cell * 2.7, 20, 24);
    const r = ms / 2, [X, Y] = sway(), [hx, hy] = homeAt;
    const g = wingShape(s, 1, half, F), at = (p) => { const q = rotP(p, -4); return [rest[0] + q[0], rest[1] + q[1]]; };
    const outline = [...g.top, ...g.bot.slice().reverse()].map(at), tie = at(g.knot), fan = [...g.feet.map(at), tie];
    const line = restLine(rest), n = line.length - 1, g0 = wingShape(s, 0, half, F);
    const boxes = [[fx, fy, fx + fw, fy + fh], [ground[0] - g0.l0 - g0.T0 / 2, ground[1] - g0.T0 / 2, ground[0] + g0.l0 + g0.T0 / 2, ground[1] + g0.T0 / 2]];
    const sr = stage.getBoundingClientRect(), nb = homeName?.getBoundingClientRect();
    if (nb?.width) boxes.push([nb.left - sr.left, nb.top - sr.top, nb.right - sr.left, nb.bottom - sr.top]);
    // the room left round a mark at x, y by the segment a–b, carried fa of the sway at a and fb at b (below 0: too close)
    const room = (x, y, a, b, fa, fb) => {
      const ex = b[0] - a[0], ey = b[1] - a[1], t = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1));
      const vx = x - a[0] - ex * t, vy = y - a[1] - ey * t, d = Math.hypot(vx, vy) || 1e-6;
      return d - r - 6 - lerp(fa, fb, t) * ((X * Math.abs(vx) + Y * Math.abs(vy)) / d);
    };
    const fits = (x, y) => {
      if (x < r + 4 || x > W - r - 4 || y < r + 4 || y > H - r - 4 || Math.hypot(x - hx, y - hy) < ms * 2.4) return false;
      if (boxes.some(([l, t, rt, b]) => x > l - r - 6 && x < rt + r + 6 && y > t - r - 6 && y < b + r + 6)) return false;
      if (inPoly(outline, x, y) || inPoly(fan, x, y)) return false;
      for (let i = 0; i < outline.length; i++) if (room(x, y, outline[i], outline[(i + 1) % outline.length], 1, 1) < 0) return false;
      for (let i = 0; i < 4; i++) if (room(x, y, fan[i], tie, 1, 1) < 0) return false;
      for (let i = 0; i < n; i++) if (room(x, y, line[i], line[i + 1], i / n, (i + 1) / n) < 0) return false;
      return true;
    };
    const most = phone ? 5 : 16, gap = ms * (phone ? 2.7 : 3.1), picked = [];
    for (const [lon, lat] of CITIES) {
      if (picked.length >= most) break;
      const x = map.x + ((lon + 180) / 360) * map.w, y = map.y + ((WORLD.lat0 - lat) / WORLD.h) * map.h;
      if (fits(x, y) && !picked.some((o) => Math.hypot(o.x - x, o.y - y) < gap)) picked.push({ x, y, lon, d: Math.hypot(x - hx, y - hy), until: 0, by: 0, t: 0 });
    }
    marks.forEach((o) => clearTimeout(o.t));
    marks = picked.sort((p, q) => p.lon - q.lon);
    sigs.style.setProperty('--m', `${r1(ms)}px`);
    sigs.innerHTML = marks.map((o, i) => {
      o.key = MARKS[i % MARKS.length];
      return `<span class="fly__sig${full ? ' is-lit' : ''}" style="left:${r1(o.x)}px;top:${r1(o.y)}px"><i></i>${markSvg(o.key, 'fly__sig-base')}${markSvg(o.key, 'fly__sig-hot')}</span>`;
    }).join('');
    marks.forEach((o, i) => { o.el = sigs.children[i]; });
  };
  // A flare: the wasabi mark and its glow come up over 160ms and hold, the class staying at least 400ms and for as
  // long as the pointer or the wing is over the mark, then go out over 110ms (cue.css). Never under reduced motion or
  // Pause motion.
  const FLARE_MS = 400;
  const cool = (o) => { if (!o.by && performance.now() >= o.until - 8) o.el.classList.remove('is-hot'); };
  const flare = (o, now = performance.now()) => {
    if (still()) return;
    o.until = Math.max(o.until, now + FLARE_MS);
    o.el.classList.add('is-hot');
    clearTimeout(o.t);
    o.t = setTimeout(() => cool(o), o.until - now);
  };
  // The pointer (bit 1) and the wing (bit 2) hold the marks they are over: a mark within R flares and stays lit, and
  // lets go once it is 1.15R away, so one on the edge doesn't flicker.
  const reach = (bit, x, y, R, now) => {
    for (const o of marks) {
      const d = Math.hypot(o.x - x, o.y - y);
      if (d < R) { if (!(o.by & bit)) { o.by |= bit; flare(o, now); } }
      else if (o.by & bit && d > R * 1.15) { o.by &= ~bit; cool(o); }
    }
  };
  const letGo = (bit) => { for (const o of marks) if (o.by & bit) { o.by &= ~bit; cool(o); } };
  // The wave: each mark flares as it reaches it, the nearest to home at once and the farthest 1s in (in proportion to
  // the distance, so it crosses in the same time at every width), then stays lit while the name is there. Off screen,
  // or with motion off, the marks just light; with no name they go dim.
  let waved = '', waveT = [], lastWave = -1e9;
  const light = (on) => {
    waveT.forEach(clearTimeout);
    waveT = [];
    waved = on ? full : '';
    if (!on || still() || !inView) { marks.forEach((o) => o.el.classList.toggle('is-lit', on)); return; }
    lastWave = performance.now();
    const far = Math.max(1, ...marks.map((o) => o.d));
    for (const o of marks) waveT.push(setTimeout(() => { flare(o); o.el.classList.add('is-lit'); }, (1000 * o.d) / far));
  };

  // ----- State -----
  const st = { x: 0, y: 0, vx: 0, vy: 0, lean: 0, vl: 0, open: 0 };
  const lineR = new Rope(18);
  let launched = false, crouched = false, swung = false, tossed = false, calm = false, t0 = 0, bloomAt = null, inView = false, swept = false;
  let raf = 0, dragging = false, dragTo = null, lookSent = [9, 9], flip = 1;

  const toKite = (pt) => { const [x, y] = rotP(pt, st.lean); return [st.x + x, st.y + y]; };
  // The wing's outline for its current opening: redrawn only while it opens (or after the name or the size changes).
  const reshape = () => {
    if (shape && shapeAt >= 0 && Math.abs(st.open - shapeAt) < 1e-4) return;
    shape = wingShape(s, st.open, half, F);
    shapeAt = st.open;
    canopy.setAttribute('d', shape.body);
    lead.setAttribute('d', shape.lead);
    struts.setAttribute('d', shape.struts);
    struts.setAttribute('opacity', r1(clamp((st.open - 0.25) / 0.5) * 100) / 100);
    bridle.setAttribute('d', shape.bridle);
    bridle.setAttribute('opacity', r1(clamp((st.open - 0.2) / 0.5) * 100) / 100);
    mid.setAttribute('d', shape.mid);
  };
  // The line ties on at the pill's left end while it's on the ground, and at the bridle's knot once it opens.
  const anchors = () => {
    reshape();
    return { tie: toKite(shape.knot), hand: toStage(posePoint(m.shown, m.shown.c[1])) };
  };
  const layRope = () => { const a = anchors(); lineR.lay(a.hand, a.tie); };
  const rope = (dt, a) => lineStep(lineR, dt, a.hand, a.tie, tossed);

  const render = () => {
    reshape();
    kite.setAttribute('transform', `translate(${r1(st.x)} ${r1(st.y)}) rotate(${r1(st.lean)})`);
    line.setAttribute('d', lineR.path());
  };

  // ----- Motion -----
  const breeze = (now) => {
    const t = now / 1000;
    return [k * (16 * Math.sin(t * 0.53) + 6 * Math.sin(t * 1.31 + 1)), k * (10 * Math.cos(t * 0.71) + 3 * Math.sin(t * 1.9))];
  };
  const step = (dt, now) => {
    const tau = launched ? now - t0 - HOLD_MS : -1e9;
    if (launched && !crouched && tau >= 0) { crouched = true; m.go(CROUCH, 200, { curve: out }); }
    // The arm leads: it starts up two frames before the wing leaves the hand, so Frame throws it.
    if (launched && !swung && tau >= TOSS - 33) { swung = true; m.go(HOLD_WIDE, 260, { curve: out }); }
    if (launched && !tossed && tau >= TOSS) {
      tossed = true;
      st.vy -= 900 * k; st.vx += 160 * k;
      m.setFollow(true);
    }
    // The top of the climb: the first moment the wing stops rising.
    if (tossed && bloomAt === null && (st.vy >= 0 || tau >= TOSS + 1300)) bloomAt = tau;
    const b = bloomAt ?? Infinity;
    st.open = tossed ? out(clamp((tau - TOSS) / OPEN_MS)) : 0;
    if (!calm && tau >= b + 690) { calm = true; m.go(HOLD, 420); }
    // Where the wing is pulled to: the ground until the toss, then its place in the sky plus the breeze; a hand
    // dragging it wins over both, inside the margins.
    const amt = calm ? clamp((tau - b - 690) / 1500) : 0;
    let T = tossed ? rest : ground;
    if (tossed) { const w = breeze(now); T = [rest[0] + w[0] * amt, rest[1] + w[1] * amt]; }
    if (dragging && dragTo) T = [clamp(dragTo[0], pad.l + span / 2, W - pad.r - span / 2), clamp(dragTo[1], (DEPTH * s) / 2 + 8, H - KNOT * s - 16)];
    const K = dragging ? 70 : 16, Z = dragging ? 0.9 : calm ? 0.62 : 0.76, Cd = 2 * Z * Math.sqrt(K);
    st.vx += (K * (T[0] - st.x) - Cd * st.vx) * dt; st.vy += (K * (T[1] - st.y) - Cd * st.vy) * dt;
    st.x += st.vx * dt; st.y += st.vy * dt;
    // The wing lights the marks it passes over, within 0.55 of its size: on its climb once it is 60% open (about 240ms
    // after the toss, so the trail follows the open wing, not the pill), under a hand dragging it and on its way
    // back; not in the breeze at rest.
    if (tossed && (calm ? dragging || now - dragEnd < 900 : st.open >= 0.6)) { reach(2, st.x, st.y + 0.3 * s, 0.55 * s, now); swept = true; }
    else if (swept) { swept = false; letGo(2); }
    const L =(tossed ? -4 : 0) + clamp(st.vx * 0.02, -12, 12) + 3 * Math.sin((now / 1000) * 0.9) * amt;
    st.vl += (40 * (L - st.lean) - 2 * 0.5 * Math.sqrt(40) * st.vl) * dt;
    st.lean += st.vl * dt;
    const a = anchors();
    rope(dt, a);
    // Frame's eyes stay on the wing; they're only told when the direction has really changed.
    if (tossed) {
      const face = toStage([m.shown.face[0] + m.shown.tx, m.shown.face[1] + m.shown.ty]);
      const dx = st.x - face[0], dy = st.y - face[1], dd = Math.hypot(dx, dy) || 1;
      const lx = (dx / dd) * 2.4, ly = (dy / dd) * 2.4;
      if (Math.abs(lx - lookSent[0]) + Math.abs(ly - lookSent[1]) > 0.06) { lookSent = [lx, ly]; m.look(lx, ly); }
    }
  };
  // Drawn at up to 60 frames a second (every other frame on a 120Hz screen), 30 when the scene has been quiet for
  // 6s; the physics steps about 1/60s at a time whatever the drawing rate.
  let lastStep = 0, lastDraw = 0, poked = 0;
  const tick = (now) => {
    raf = 0;
    if (!lastStep) lastStep = lastDraw = now - 1000 / 60;
    const quiet = (!launched || calm) && !dragging && now - poked > 6000;
    if (now - lastDraw >= (quiet ? 1000 / 30 : 1000 / 60) - 3) {
      const gap = Math.min(100, now - lastStep), steps = Math.max(1, Math.round(gap / (1000 / 60)));
      for (let j = steps - 1; j >= 0; j--) step(gap / steps / 1000, now - (j * gap) / steps);
      lastStep = lastDraw = now;
      render();
    }
    if (inView && !still()) raf = requestAnimationFrame(tick);
    else lastStep = 0;
  };
  const kick = () => { if (!raf && inView && !still()) raf = requestAnimationFrame(tick); };
  const poke = () => { poked = performance.now(); kick(); };

  // The finished scene, drawn at once: under reduced motion, Pause motion, and as the starting point after a resize.
  const settle = () => {
    launched = crouched = swung = tossed = calm = true; t0 = -1e9; bloomAt = 0;
    Object.assign(st, { x: rest[0], y: rest[1], vx: 0, vy: 0, lean: -4, vl: 0, open: 1 });
    m.setFollow(false);
    snap(HOLD);
    layRope();
    const a = anchors();
    for (let i = 0; i < 240; i++) rope(1 / 60, a);
    render();
  };
  // The launch waits for the home page's intro to clear (it covers the page for its first 1.7s).
  let armed = false;
  const launch = () => {
    if (launched || armed || still()) return;
    armed = true;
    const wait = document.documentElement.classList.contains('is-intro') ? Math.max(0, 1700 - performance.now()) : 0;
    setTimeout(() => {
      armed = false;
      if (launched || still()) return;
      launched = true; t0 = performance.now();
      kick();
    }, wait);
  };

  // ----- Typing: the wing carries the name; the button names it too -----
  let name = '', typing = 0;
  // The button keeps the site's letter roll (cue.js writes it at load): the words once for a screen reader, the
  // letters twice for the roll.
  const setButton = (text) => {
    const row = letters(text).map((ch, i) => `<span style="--i:${i}">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('');
    button.innerHTML = `<span class="visually-hidden">${esc(text)}</span><span class="roll" aria-hidden="true"><span class="roll__row">${row}</span><span class="roll__row">${row}</span></span>`;
  };
  // The world answers a name once it settles: one wave, 700ms after the last key (or as the field lets go), for a name
  // it hasn't answered yet, and at most one in 4s. With a touch keyboard, which covers the map while it is open, the
  // wave waits for the field to let go. With no name the marks go dim, and the next name gets its wave.
  const soft = matchMedia('(hover: none) and (pointer: coarse)').matches;
  const answer = () => {
    clearTimeout(typing);
    if (!name || name === waved) return;
    const wait = lastWave + 4000 - performance.now();
    if (wait > 0) typing = setTimeout(answer, wait);
    else light(true);
  };
  const setName = () => {
    name = input.value.replace(/\s+/g, ' ').trim();
    full = name;
    measure();
    describe(name);
    clearTimeout(typing);
    if (!name) light(false);
    else if (still()) light(true);
    else if (!soft) typing = setTimeout(answer, 700);
    // A name of up to 16 characters goes on the button too (the button never wraps, and on a 390px phone it holds
    // about 37); a longer one stays on the wing only, so the button never runs off the screen or ends in a cut name.
    const short = name && letters(name).length <= 16;
    setButton(short ? (copy.button || 'Book a call about {brand}').replace('{brand}', name) : copy.empty || 'Book a call');
    poked = performance.now();
    if (!launched) { st.x = ground[0]; st.y = ground[1]; } // the pill on the ground grows or shrinks from Frame's side
    if (still() || !inView) render();
    else if (tossed) { st.vl += (flip = -flip) * 30; kick(); } // a small flutter for each change
    else kick();
  };
  input.addEventListener('input', setName);
  input.addEventListener('blur', answer);
  // Enter books the call; on a touch keyboard it is "Done" instead and closes the keyboard, so the wave is seen and
  // the button is right below.
  if (soft) input.enterKeyHint = 'done';
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (e.isComposing || e.keyCode === 229) return; // this Enter confirms a word being composed (Japanese, Chinese, Korean, some Bangla keyboards)
    if (soft) input.blur();
    else button.click();
  });
  button.addEventListener('click', () => {
    // The name goes to the booking section as a note for the call. The booking script (book.js) decides where it
    // lands: the scheduler's notes, unless the visitor has already written something of their own there.
    if (name) document.dispatchEvent(new CustomEvent('book:prefill', { detail: { note: (copy.prefill || 'Brand: {brand}').replace('{brand}', name) } }));
    getFrame()?.fly?.();
  });

  // ----- The pointer: a drag moves the wing; a tap or click on it goes to the field -----
  const local = (e) => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let press = null, dragEnd = 0;
  canopy.addEventListener('pointerdown', (e) => {
    poke();
    e.preventDefault(); // the field keeps its focus (and a phone its keyboard) through the tap
    press = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canopy.setPointerCapture?.(e.pointerId);
  });
  canopy.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    if (!dragging && tossed && !still() && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) {
      dragging = true;
      root.classList.add('is-dragging');
      m.go(HOLD_WIDE, 200);
    }
    if (dragging) { dragTo = local(e); poke(); }
  });
  const up = (e) => {
    if (!press || e.pointerId !== press.id) return;
    press = null;
    if (!dragging) return;
    dragging = false; dragTo = null; dragEnd = performance.now();
    root.classList.remove('is-dragging');
    m.go(HOLD, 360);
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canopy.addEventListener(type, up);
  // From click, so a phone opens its keyboard; not at the end of a drag.
  canopy.addEventListener('click', () => { if (performance.now() - dragEnd > 300) input.focus(); });
  // A mouse lights the marks it is over (within twice a mark's size, at least 36px) for as long as it stays, checked
  // once a frame; leaving the scene lets them go.
  let hover = null, hoverRaf = 0;
  root.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || still()) return;
    hover = local(e);
    if (hoverRaf) return;
    hoverRaf = requestAnimationFrame(() => {
      hoverRaf = 0;
      if (hover) reach(1, hover[0], hover[1], Math.max(36, ms * 2), performance.now());
    });
  });
  root.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { hover = null; letGo(1); } });
  // A finger has no hover: a tap on the map (under 10px of movement and 300ms) flares the marks within 44px of it,
  // or twice a mark's size. The stage lets taps through to the section, so they arrive here.
  let tap = null;
  root.addEventListener('pointerdown', (e) => { tap = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY, t: performance.now() }; });
  root.addEventListener('pointerup', (e) => {
    const t = tap;
    tap = null;
    if (!t || e.pointerType === 'mouse' || still() || Math.hypot(e.clientX - t.x, e.clientY - t.y) >= 10 || performance.now() - t.t >= 300) return;
    const [x, y] = local(e), R = Math.max(44, ms * 2), now = performance.now();
    for (const o of marks) if (Math.hypot(o.x - x, o.y - y) < R) flare(o, now);
  });

  // Frame blinks every 3 to 6 seconds while the scene is on screen.
  const blink = () => setTimeout(() => { if (inView && tossed && !still() && !document.hidden) m.blink(); blink(); }, 3000 + Math.random() * 3000);
  blink();

  // ----- Start, and keep up with the page -----
  const toGround = () => {
    Object.assign(st, { x: ground[0], y: ground[1], vx: 0, vy: 0, lean: 0, vl: 0, open: 0 });
    layRope();
    const a = anchors();
    for (let i = 0; i < 120; i++) rope(1 / 60, a);
    render();
  };
  const place = () => {
    if (!layout()) return;
    drawMap();
    if (still() || calm) settle();
    else if (!launched) toGround();
  };
  place();
  if (input.value) setName(); // a name the browser kept from an earlier visit
  // The name's real width, and home's, are known once the faces have loaded (home's name moves the marks round it).
  document.fonts?.ready.then(() => {
    measure();
    drawMap();
    if (still() || calm) settle();
    else if (!launched) toGround();
  });
  let width = W;
  new ResizeObserver(() => {
    const r = stage.getBoundingClientRect();
    if (Math.abs(r.width - width) < 2 && Math.abs(r.height - H) < 2) return;
    width = r.width;
    place();
  }).observe(stage);

  // The loop runs while the stage is on screen. The toss waits until Frame itself is in view, so it is seen.
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (inView) kick();
  }).observe(stage);
  // Frame has to be wholly on screen and above its bottom fifth, so the name on the ground is seen before it moves;
  // or wholly on screen for 1.5s lower down (a short screen may never scroll it that high).
  new IntersectionObserver(([e]) => {
    if (e.intersectionRatio >= 0.99) launch();
  }, { threshold: [0, 0.99], rootMargin: '0px 0px -20% 0px' }).observe(m.svg);
  let late = 0;
  new IntersectionObserver(([e]) => {
    clearTimeout(late);
    if (e.intersectionRatio >= 0.9) late = setTimeout(launch, 1500);
  }, { threshold: [0, 0.9] }).observe(m.svg);

  onMotion(() => {
    if (still()) {
      cancelAnimationFrame(raf); raf = 0; lastStep = 0; dragging = false;
      marks.forEach((o) => { clearTimeout(o.t); o.by = 0; o.until = 0; o.el.classList.remove('is-hot'); });
      if (full) light(true); // a wave on its way, or one still to come, finishes at once
      settle();
    } else if (tossed) { m.setFollow(true); lookSent = [9, 9]; kick(); }
  });

  // For the site checks: the state, a way to finish the launch at once, the name on the wing, its size and rest, and
  // the signals (where each is in the stage, its kind, lit or flaring) and their size.
  const markState = () => marks.map((o) => ({ x: r1(o.x), y: r1(o.y), key: o.key, lit: o.el.classList.contains('is-lit'), hot: o.el.classList.contains('is-hot') }));
  root.flyScene = { state: st, settle, label: () => label, bloomAt: () => bloomAt, size: () => s, rest: () => [...rest], fontSize: () => F, marks: markState, markSize: () => ms };
  return root.flyScene;
}
