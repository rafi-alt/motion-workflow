// The opening's backdrop, where the giant word Kite stood: Kite's five signals (signals.js: a heart, a comment, the
// views bubble, the LIVE tag, the verified seal) set large as a dot bitmap behind the band (the designer, 2026-11-10: "for the
// background of the carousel don't do kite. do some kind of bit map that doesn't say kite just some kind of marketing
// signals"). They are the marks the menu's map lights and the closing kite flies through, in the same order. No words,
// no numbers.
//
// One grid of round dots covers the opening. A dot is lit where a mark's line covers its cell (each mark is drawn at
// UNIT cells to its 24-unit grid, so its 2-unit line is about two dots thick), in the plum's lighter step at three
// quarters (--faint at 75%, 1.5:1 on night: quieter than the word was, so the band leads); the rest of the grid is the
// same dots, smaller and darker. One canvas, redrawn only when its size changes (at a device pixel ratio of 2 at most).
// cue.js lights it from the foot up as the band arrives (.is-lit); ring.js moves it a third as far as the band when the
// camera leans.
//
// A slow light runs through the marks (the designer, 2026-11-10: "animate the background but don't make it too overwhelming
// that it will take attention from the viewer rather than the carousels"). Each mark has a copy of its dots in a small
// canvas of its own, at the plum's full step and a little fuller (1.8:1 on night at the brightest, against the mark's
// 1.5:1 and the films' full colour), and the copies fade up and down in turn, the way the band turns (right to left,
// and from the lower row up on a phone): only their opacity moves, nothing is redrawn. The light keeps the band's time
// (ring.js calls light() as it draws the band, from the end of its swing): it is drawn only when the band is, at most 60
// times a second while the band turns quietly, and it holds whenever the band holds or is off screen. Pause and reduced
// motion leave it out.
import { GLYPHS, MARKS } from './signals.js';

// By the opening's width: the dots' pitch (px, from the width), the cells a mark's 24 units take, the cells between
// marks, and where the first row's middle stands (a share of the height). From 810px the five stand in one row about
// nearly as wide as the screen, as the word was (13px dots at 1440, the row clear of the header); narrower, smaller
// marks in two rows.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const SETS = [
  { min: 810, pitch: (w) => clamp(Math.round(w / 108), 10, 16), unit: 22, gap: 3, at: 0.235, rows: [MARKS] },
  { min: 0, pitch: (w) => clamp(Math.round(w / 56), 7, 12), unit: 18, gap: 3, at: 0.14, rows: [MARKS.slice(0, 3), MARKS.slice(3)] },
];
const COVER = 0.36; // a dot lights when the mark covers this share of its cell
const LIT = 0.34, DIM = 0.11, LIT_ALPHA = 0.75, DIM_ALPHA = 0.5; // dot radii as shares of the pitch; the marks' and the field's strength
const GLOW = 0.4, GLOW_ALPHA = 1; // the light's dots: a little fuller than a mark's, at the plum's full step
// Under the pointer the marks' dots light in solid wasabi, the brand's green (the designer, 2026-11-22: "dont add glow make it
// solid color when the cursor hovers use my brand green color"). No glow: each dot is one flat fill of --accent, a
// touch fuller than the plum dot under it (HOT of the pitch) so no plum rim shows.
// Every dot is its own light (the designer, of a first version that showed a green copy through a round window: "feels like a
// second circle layer is just peaking through the window following the mouce"). A dot comes on when the pointer, or
// the path it took since the last frame, passes within its reach: REACH dots, times a number of the dot's own between
// 0.7 and 1.3, so the lit patch has a ragged edge and no two passes light quite the same dots. It is on within about
// 60 ms (DOT_ON), stays on DOT_HOLD ms after the pointer has gone plus up to DOT_HOLD_MORE of its own, then goes out (DOT_OFF), so
// the pointer leaves a short trail that breaks up dot by dot. Only the dots that change are redrawn, on a canvas of
// their own, and the frame loop runs only while one is changing. A mouse only; none under Pause or reduced motion.
// Then (the designer, 2026-11-22: "extend the range of the led that lights up ... and reduce the intencity of the lightup too",
// "when my cursor hits one corner it'll reach the desired radious from a staring point"):
//   REACH is 8 dots (it was 4.5): about 104px at 1440, 73 to 135px by the dot.
//   PEAK: a lit dot is wasabi at 45%, not whole, over the plum dot under it: about 5:1 on night where whole was 13:1.
//   When the pointer comes to the marks after none of their dots were in reach, the light starts at the pointer, at
//   START of every dot's reach, and opens to the whole of it over GROW ms, fast first and slowing (1 - (1 - t)^3).
//   Once every dot has been out of reach for REST ms the next arrival starts small again.
const HOT = 0.36, REACH = 8, PEAK = 0.45, DOT_ON = 30, DOT_HOLD = 140, DOT_HOLD_MORE = 260, DOT_OFF = 170;
const START = 0.12, GROW = 420, REST = 300;
// The light's timing, in seconds. It reaches the next mark every STEP, so two or three are part lit at once and it goes
// round all five in 12s without a stop, as the band never stops. Each mark comes up over UP, holds, and goes back over
// DOWN, slower out than in so its going doesn't pull the eye; up and down ease in and out on a sine.
const STEP = 2.4, UP = 2, HOLD = 0.4, DOWN = 3.2, LAP = STEP * MARKS.length;
const level = (s) => {
  if (s < 0) return 0;
  s %= LAP;
  if (s < UP) return (1 - Math.cos((Math.PI * s) / UP)) / 2;
  if (s < UP + HOLD) return 1;
  if (s < UP + HOLD + DOWN) return (1 + Math.cos((Math.PI * (s - UP - HOLD)) / DOWN)) / 2;
  return 0;
};

// A mark as cells: drawn ten times finer than the grid, then each cell lit by how much of it the mark covers. Its empty
// edges are trimmed.
const cellsOf = (key, unit) => {
  const S = 10, n = unit * S, k = n / 24;
  const cv = document.createElement('canvas');
  cv.width = n; cv.height = n;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.scale(k, k);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [d, filled, , w = 2] of GLYPHS[key]) {
    const p = new Path2D(d);
    if (filled) g.fill(p); else { g.lineWidth = w; g.stroke(p); }
  }
  const px = g.getImageData(0, 0, n, n).data;
  const on = [];
  for (let r = 0; r < unit; r++) for (let c = 0; c < unit; c++) {
    let sum = 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) sum += px[((r * S + y) * n + c * S + x) * 4 + 3];
    if (sum / (S * S * 255) >= COVER) on.push([c, r]);
  }
  const c0 = Math.min(...on.map((q) => q[0])), r0 = Math.min(...on.map((q) => q[1]));
  const w = Math.max(...on.map((q) => q[0])) - c0 + 1, h = Math.max(...on.map((q) => q[1])) - r0 + 1;
  return { w, h, on: on.map(([c, r]) => [c - c0, r - r0]) };
};

// root: the opening's .hero__bits, holding the field's canvas; the light's five canvases are added to it.
export function initBits(root) {
  const canvas = root.querySelector('.hero__field');
  const marks = new Map();
  // The light's copies, one per mark, numbered (data-order) in the order the light reaches them: the band's way, right
  // to left. o: the opacity last written.
  const glints = new Map(MARKS.map((k, j) => {
    const el = document.createElement('canvas');
    el.className = 'hero__glint';
    el.dataset.order = String(MARKS.length - 1 - j);
    root.append(el);
    return [k, { el, i: MARKS.length - 1 - j, o: 0 }];
  }));
  let drawnAt = '', tweak = {};
  const draw = (force = false) => {
    const box = canvas.getBoundingClientRect();
    const W = Math.round(box.width), H = Math.round(box.height);
    if (!W || !H) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const base = SETS.find((s) => innerWidth >= s.min);
    const set = { ...base, pitch: base.pitch(innerWidth), ...tweak };
    const key = `${W}x${H}@${dpr}:${JSON.stringify(set)}`;
    if (!force && key === drawnAt) return;
    drawnAt = key;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const p = set.pitch;
    const cols = Math.ceil(W / p) + 1, rows = Math.ceil(H / p) + 1;
    const ox = (W - (cols - 1) * p) / 2, oy = p / 2;
    const on = new Uint8Array(cols * rows);
    const get = (k) => { const id = `${k}@${set.unit}`; if (!marks.has(id)) marks.set(id, cellsOf(k, set.unit)); return marks.get(id); };
    // Each row centred across; the rows stacked from the set's middle down, a gap apart. Each mark's place (its first
    // column and row) is kept for the light.
    const placed = [];
    let mid = Math.round(set.at * (rows - 1));
    for (const names of set.rows) {
      const ms = names.map(get);
      const width = ms.reduce((s, m) => s + m.w, 0) + set.gap * (ms.length - 1);
      const tall = Math.max(...ms.map((m) => m.h));
      let c = Math.round((cols - width) / 2);
      for (let j = 0; j < ms.length; j++) {
        const m = ms[j], r0 = mid - Math.round(m.h / 2);
        for (const [cc, rr] of m.on) {
          const x = c + cc, y = r0 + rr;
          if (x >= 0 && x < cols && y >= 0 && y < rows) on[y * cols + x] = 1;
        }
        placed.push([names[j], c, r0, m]);
        c += m.w + set.gap;
      }
      mid += tall + set.gap;
    }
    const ink = getComputedStyle(canvas).getPropertyValue('--faint').trim() || '#4a3a42';
    g.fillStyle = ink;
    const dots = (lit, r) => {
      g.beginPath();
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        if (!!on[y * cols + x] !== lit) continue;
        const cx = ox + x * p, cy = oy + y * p;
        g.moveTo(cx + r, cy); g.arc(cx, cy, r, 0, Math.PI * 2);
      }
      g.fill();
    };
    // The field, small and dim; then the marks, large and a step lighter.
    g.globalAlpha = set.dimAlpha ?? DIM_ALPHA;
    if ((set.dim ?? DIM) > 0) dots(false, p * (set.dim ?? DIM));
    g.globalAlpha = set.litAlpha ?? LIT_ALPHA;
    dots(true, p * (set.lit ?? LIT));
    g.globalAlpha = 1;
    // The light's copies: each mark's dots again, in a box of its own set on whole pixels over the same grid, so a copy
    // lies exactly on its mark.
    const r = p * (set.glow ?? GLOW);
    for (const [name, c0, r0, m] of placed) {
      const { el } = glints.get(name);
      const x0 = ox + (c0 - 0.5) * p, y0 = oy + (r0 - 0.5) * p;
      const L = Math.floor(x0), T = Math.floor(y0), w = Math.ceil(x0 + m.w * p) - L, h = Math.ceil(y0 + m.h * p) - T;
      Object.assign(el.style, { left: `${L}px`, top: `${T}px`, width: `${w}px`, height: `${h}px` });
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      const q = el.getContext('2d');
      q.setTransform(dpr, 0, 0, dpr, 0, 0);
      q.fillStyle = ink;
      q.globalAlpha = set.glowAlpha ?? GLOW_ALPHA;
      q.beginPath();
      for (const [cc, rr] of m.on) {
        const x = c0 + cc, y = r0 + rr;
        if (x < 0 || x >= cols || y < 0 || y >= rows) continue;
        const cx = ox + x * p - L, cy = oy + y * p - T;
        q.moveTo(cx + r, cy); q.arc(cx, cy, r, 0, Math.PI * 2);
      }
      q.fill();
    }
    // The pointer's dots: a canvas as wide as the field and as tall as the rows of marks, empty until the pointer comes,
    // and every mark's dot listed with where it stands in the field, how far it reaches and how long it holds (the two
    // numbers of its own come from its place in the grid, so they are the same on every visit).
    if (hot) {
      const top = Math.max(0, Math.min(...placed.map(([, , r0]) => Math.floor(oy + (r0 - 0.5) * p))));
      const foot = Math.min(H, Math.max(...placed.map(([, , r0, m]) => Math.ceil(oy + (r0 - 0.5 + m.h) * p))));
      Object.assign(hot.cv.style, { top: `${top}px`, width: `${W}px`, height: `${foot - top}px` });
      hot.cv.width = Math.round(W * dpr);
      hot.cv.height = Math.round((foot - top) * dpr);
      hot.q = hot.cv.getContext('2d');
      hot.q.setTransform(dpr, 0, 0, dpr, 0, 0);
      hot.q.fillStyle = getComputedStyle(canvas).getPropertyValue('--accent').trim() || '#e9f056';
      hot.top = top;
      hot.r = p * (set.hot ?? HOT);
      hot.dots = [];
      const own = (x, y, salt) => (((Math.imul(x + salt, 73856093) ^ Math.imul(y + 7 * salt, 19349663)) >>> 0) % 1000) / 1000;
      for (const [, c0, r0, m] of placed) for (const [cc, rr] of m.on) {
        const x = c0 + cc, y = r0 + rr;
        if (x < 0 || x >= cols || y < 0 || y >= rows) continue;
        hot.dots.push({ x: ox + x * p, y: oy + y * p, reach: p * (set.reach ?? REACH) * (0.7 + 0.6 * own(x, y, 1)), hold: DOT_HOLD + DOT_HOLD_MORE * own(x, y, 5), v: 0, shown: 0, off: 0 });
      }
    }
  };

  // ----- The pointer's dots -----
  // (px, py): the pointer in the field; (lx, ly): where it was at the last frame. v: how lit a dot is, 0 to 1; shown:
  // the strength last drawn (in 24 steps); off: when its hold ends.
  const hot = matchMedia('(hover: hover) and (pointer: fine)').matches ? { cv: document.createElement('canvas'), q: null, dots: [], top: 0, r: 0 } : null;
  if (hot) {
    hot.cv.className = 'hero__hot';
    root.append(hot.cv);
    const hero = root.closest('.hero') || root.parentElement;
    let px = 0, py = 0, lx = 0, ly = 0, inside = false, raf = 0, last = 0, box = null;
    let open = false, grown = 0, metAt = 0; // the light is opening or open; ms since it started; when a dot was last in reach
    const step = (now) => {
      raf = 0;
      const dt = Math.min(48, now - (last || now)); last = now;
      const up = 1 - Math.exp(-dt / DOT_ON), down = 1 - Math.exp(-dt / DOT_OFF);
      const dx = px - lx, dy = py - ly, len2 = dx * dx + dy * dy;
      const q = hot.q, h = hot.r + 1;
      // How much of each dot's reach the light has opened to.
      if (open) grown = Math.min(GROW, grown + dt);
      const scale = open ? START + (1 - START) * (1 - (1 - grown / GROW) ** 3) : START;
      let busy = false, met = false;
      for (const d of hot.dots) {
        let near = false;
        if (inside) {
          // The nearest point to this dot on the pointer's path since the last frame.
          const t = len2 ? Math.max(0, Math.min(1, ((d.x - lx) * dx + (d.y - ly) * dy) / len2)) : 0;
          const ex = d.x - (lx + dx * t), ey = d.y - (ly + dy * t), e2 = ex * ex + ey * ey;
          if (e2 <= d.reach * d.reach) met = true; // in reach of the whole light, whatever it has opened to
          near = e2 <= (d.reach * scale) ** 2;
        }
        if (near) d.off = now + d.hold;
        const want = near || now < d.off ? 1 : 0;
        if (d.v !== want) { d.v += (want - d.v) * (want ? up : down); if (Math.abs(want - d.v) < 0.02) d.v = want; }
        const show = Math.round(d.v * 24) / 24;
        if (show !== d.shown) {
          d.shown = show;
          q.clearRect(d.x - h, d.y - hot.top - h, 2 * h, 2 * h);
          if (show > 0) { q.globalAlpha = show * PEAK; q.beginPath(); q.arc(d.x, d.y - hot.top, hot.r, 0, Math.PI * 2); q.fill(); }
        }
        if (d.v !== want || (d.v > 0 && !near)) busy = true; // still changing, or lit and waiting to go out
      }
      // The pointer has come to the marks: the light starts small and opens. Away from every dot for REST: it closes.
      if (met) { metAt = now; if (!open) { open = true; grown = 0; } if (grown < GROW) busy = true; }
      else if (open) { if (now - metAt > REST) open = false; else busy = true; }
      lx = px; ly = py;
      if (busy) raf = requestAnimationFrame(step); else last = 0;
    };
    // Starting again after a rest with the pointer on the marks: the light was in reach all that while.
    const kick = () => { if (!raf) { if (open) metAt = performance.now(); raf = requestAnimationFrame(step); } };
    hero.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || document.documentElement.classList.contains('is-still')) { inside = false; kick(); return; }
      box ||= root.getBoundingClientRect(); // measured once, and again after a scroll or a resize
      px = e.clientX - box.left; py = e.clientY - box.top;
      if (!inside) { inside = true; lx = px; ly = py; } // no path from where it was before it came in
      kick();
    }, { passive: true });
    hero.addEventListener('pointerleave', () => { inside = false; kick(); });
    addEventListener('scroll', () => { box = null; }, { passive: true });
    addEventListener('resize', () => { box = null; });
  }

  draw();
  let timer = 0;
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(draw, 120); });
  return {
    // The light, s seconds after it started (below zero: none). Each copy's opacity in 250 steps, finer than the eye can
    // tell on the plum, so a frame that changes nothing writes nothing.
    light(s) {
      for (const g of glints.values()) {
        const o = Math.round(level(s - g.i * STEP) * 250) / 250;
        if (o !== g.o) { g.o = o; g.el.style.opacity = String(o); }
      }
    },
    // For trying settings: any of a set's fields (pitch, unit, gap, at, rows) and lit, dim, glow, litAlpha, dimAlpha,
    // glowAlpha, and the pointer's dots' hot (their size) and reach (in dots). Their strength is PEAK, above.
    tune(t = {}) { tweak = t; draw(true); },
  };
}
