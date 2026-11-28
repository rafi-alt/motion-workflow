// Frame, the Kite mascot, on the site: the pill's mark, beside the cursor (it rides at the arrow's bottom-right and
// reacts to what the visitor does; my call, 2026-11-09, replacing Frame as the cursor over films), and the 404 page.
// The drawing is the approved one from _source/mascot/frame-draw.js (an eye mask with no face disc, mouth or pupils:
// the holes squeeze into each expression, the top edge is its brow, the top handles its hands, the bottom ones its
// feet). Ported as is, except: colours come from the page's tokens, the film pose draws no placeholder still (the
// real film shows through the frame), the cursor's Play tag is HTML, so it stays crisp at 13px, and over an AI film
// the eyes stay wasabi (persimmon rings vanished on red posters; the tag and the sparkle say AI).
// Timings are the spec approved on 2026-11-08, retimed after its review: responses ease out with no backswing, the
// cursor sits exactly on the pointer, and nothing on the page waits for Frame. A shape change redraws the SVG's path
// data: the one thing on the site that animates something other than transform or opacity. The drawings are 40px
// (pill), 44px (beside the cursor) and 200px (404) wide. They redraw only while a pose is changing, a blink or a glance runs, or
// the eyes catch up with the pointer, and then only the layer that changed: a blink touches the eyes alone. Reduced
// motion: every change is a 120ms fade between finished poses; nothing follows, blinks or breathes.

const SVGNS = 'http://www.w3.org/2000/svg';
const hex = (v, fb) => (/^#[0-9a-f]{6}$/i.test(v) ? v : fb);
const css = getComputedStyle(document.documentElement);
const tok = (name, fb) => hex(css.getPropertyValue(name).trim(), fb);
export const C = { night: tok('--bg', '#160d12'), surface: tok('--surface', '#21151b'), plum: tok('--surface-2', '#351e28'), bone: tok('--ink', '#eee6e2'), muted: tok('--muted', '#bcaeb4'), wasabi: tok('--accent', '#e9f056'), ai: tok('--ai', '#ff5c34') };

// ---------- The drawing (from frame-draw.js) ----------
const M = { ex: 20.1, th: 31.4, w: 33, h: 26.3, ro: 8.5, rs: 3.6, d: [6.78, -1.14], hole: [0.3, 0] };
export const EYES = {
  open: { ec: [[-7.6, -6.4], [7.6, -6.4], [7.6, 6.4], [-7.6, 6.4]], eb: [0, 0, 0, 0], ew: 3.9, er: 31.6, eo: [0, 0], bl: 1 },
  wide: { ec: [[-7.3, -6.1], [10, -7.8], [7.3, 6.1], [-10, 7.8]], eb: [0.6, 0.6, 0.6, 0.6], ew: 4.6, er: 31.6, eo: [0, 0], bl: 1 },
  happy: { ec: [[-8, 2.6], [8, 2.6], [8, 2.6], [-8, 2.6]], eb: [6, 0, -6, 0], ew: 4.4, er: 0, eo: [0, -0.6], bl: 0 },
  shut: { ec: [[-8, -1.2], [8, -1.2], [8, -1.2], [-8, -1.2]], eb: [-3.2, 0, 3.2, 0], ew: 3.2, er: 6, eo: [0, 1.6], bl: 0 },
  squeeze: { ec: [[-6.4, -6.4], [6.4, 0], [6.4, 0], [-6.4, 6.4]], eb: [0, 0, 0, -7], ew: 3.6, er: 0, eo: [0, 0], bl: 0 },
  hmm: { ec: [[-6.6, -5.6], [6.6, -5.6], [6.6, 5.6], [-6.6, 5.6]], eb: [0.4, 0.4, 0.4, 0.4], ew: 4.4, er: 31.6, eo: [0, 0], bl: 0.6 },
  worry: { ec: [[-6.4, -5.6], [6.4, -5.6], [6.4, 5.6], [-6.4, 5.6]], eb: [0.6, 0.6, 0.6, 0.6], ew: 4.4, er: -12, eo: [0, 0.6], bl: 1 },
};
export const BASE = {
  tx: 0, ty: 0, rot: 0, sx: 1, sy: 1, frot: 0,
  c: [[-56, -48], [56, -48], [56, 50], [-56, 50]],
  b: [0, 0, 0, 0],
  hs: [1, 1, 1, 1], hr: [0.38, 0.38, 0.38, 0.38], ha: [0, 0, 0, 0],
  mid: [0, 0, 0, 0],
  face: [0, 6, 1, 0], fs: [1, 1],
  look: [0, 0], blink: 0,
  ...EYES.open,
  x: [],
};
export const pose = (o = {}) => ({ ...BASE, ...o });

const FILM = { c: [[-86, -36], [86, -36], [86, 44], [-86, 44]], mid: [0, 1, 1, 1], face: [0, 4, 0.9, 0], ...EYES.wide, hs: [1.12, 1.12, 1, 1], hr: [0.62, 0.62, 0.38, 0.38], ha: [10, -10, 0, 0] };
const LOST = { c: [[-56, -42], [56, -50], [56, 50], [-56, 50]], b: [-3, 0, 0, 0], hs: [1, 0, 1, 1], rot: -4, face: [0, 8, 1, -6], look: [1.8, 2.4], ...EYES.worry, x: ['lost'] };
const BOOKED = { c: [[-72, -66], [72, -66], [44, 46], [-44, 46]], ty: -14, ha: [-22, 22, 0, 0], hr: [0.62, 0.62, 0.38, 0.38], face: [0, -2, 1, 0], ...EYES.happy, x: ['shadow', 'confetti'] };
export const POSES = {
  watch: pose({ c: [[-51, -48], [61, -48], [56, 50], [-56, 50]], b: [2, 0, 0, 0], face: [3, 6, 1, 0], look: [2.2, -1.2] }),
  // Waking: the brow lifts 3 units and the eyes open wide for 300ms before it settles back to watching.
  wake: pose({ c: [[-51, -51], [61, -51], [56, 50], [-56, 50]], b: [2, 0, 0, 0], face: [3, 5, 1, 0], look: [0.8, -1.8], ...EYES.wide }),
  hello: pose({ c: [[-66, -70], [56, -46], [56, 50], [-56, 50]], tx: 8, ty: 6, b: [-3, 0, 0, 3], ha: [-20, 0, 0, 0], hr: [0.6, 0.38, 0.38, 0.38], rot: -3, ...EYES.happy }),
  boop: pose({ c: [[-66, -24], [66, -24], [66, 50], [-66, 50]], b: [6, 5, 0, 5], hs: [1, 1, 1.12, 1.12], face: [0, 13, 1, 0], fs: [1.14, 0.84], ...EYES.squeeze, x: ['boop'] }),
  film: pose({ ...FILM }),
  ai: pose({ ...FILM, x: ['sparkle'] }),
  view: pose({ c: [[-62, -52], [62, -52], [62, 52], [-62, 52]], mid: [1, 1, 1, 1], face: [0, 2, 0.95, 0], ...EYES.wide, hs: [1.1, 1.1, 1, 1], hr: [0.62, 0.62, 0.38, 0.38], ha: [10, -10, 0, 0] }),
  kite: pose({ c: [[-40, -40], [40, -40], [40, 40], [-40, 40]], frot: 45, ty: -8, hs: [0.9, 0.9, 0.9, 0.9], face: [0, 0, 0.74, 0], ...EYES.happy, x: ['kite'] }),
  think: pose({ c: [[-56, -36], [58, -54], [56, 50], [-56, 50]], ty: 14, rot: 3, ha: [0, 12, 0, 0], face: [2, 8, 1, 0], look: [2.2, -2.4], ...EYES.hmm, x: ['think'] }),
  crouch: pose({ c: [[-62, -30], [62, -30], [62, 50], [-62, 50]], b: [4, 3, 0, 3], face: [0, 12, 1, 0], fs: [1.1, 0.88], ...EYES.happy }),
  // Saying a line about a favourite or a secret: happy eyes, its head on one side and its hands drawn in.
  fond: pose({ c: [[-52, -52], [54, -48], [56, 50], [-56, 50]], rot: -5, ha: [12, -12, 0, 0], hr: [0.5, 0.5, 0.38, 0.38], face: [0, 6, 1, 0], fs: [1.05, 0.95], ...EYES.happy }),
  // Show-and-tell: happy eyes, its hands up and out.
  proud: pose({ c: [[-62, -58], [62, -58], [56, 50], [-56, 50]], ty: -4, ha: [-12, 12, 0, 0], hr: [0.5, 0.5, 0.38, 0.38], face: [0, 5, 1, 0], ...EYES.happy }),
  booked: pose(BOOKED),
  bookedStill: pose({ ...BOOKED, x: ['shadow'] }), // reduced motion: the jump as one still, without the confetti
  lost: pose(LOST),
  glance: pose({ ...LOST, rot: -2, face: [0, 8, 1, -2], look: [-1.6, 1.4] }),
  sleep: pose({ c: [[-66, -26], [66, -26], [66, 50], [-66, 50]], b: [-5, 3, 0, 3], hs: [0.62, 0.62, 0.86, 0.86], hr: [1, 1, 0.6, 0.6], face: [0, 15, 1, 0], fs: [1.08, 0.92], ...EYES.shut, x: ['zz'] }),
};

// A little anticipation before the move and a small overshoot after it (an ease-in-out "back" curve). For moves Frame
// starts itself; a response to the visitor eases out, with no backswing to wait through.
export function ease(t) {
  const c2 = 1.1 * 1.525;
  return t < 0.5
    ? (Math.pow(2 * t, 2) * ((c2 + 1) * 2 * t - c2)) / 2
    : (Math.pow(2 * t - 2, 2) * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2;
}
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

const L = (a, b, t) => a + (b - a) * t;
const LA = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => LA(v, b[i], t)) : L(a, b, t));
export function mix(a, b, t) {
  const o = {};
  for (const k in BASE) {
    if (k === 'x') continue;
    const va = a[k], vb = b[k];
    o[k] = typeof va === 'number' || Array.isArray(va) ? LA(va, vb, t) : t < 0.5 ? va : vb;
  }
  const e = Math.min(1, Math.max(0, t));
  const fade = (list, f) => list.map((x) => (Array.isArray(x) ? [x[0], x[1] * f] : [x, f]));
  o.x = [...fade(a.x, Math.max(0, 1 - 2 * e)), ...fade(b.x, Math.max(0, 2 * e - 1))];
  return o;
}

const n = (v, d = 1) => +v.toFixed(d);
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

export function handle(x, y, s, r, a) {
  if (s < 0.03) return '';
  const h = 13 * s, sw = 6 * Math.min(1, Math.sqrt(s));
  return `<rect x="${n(-h)}" y="${n(-h)}" width="${n(2 * h)}" height="${n(2 * h)}" rx="${n(clamp(r) * h)}" transform="translate(${n(x)} ${n(y)}) rotate(${n(a)})" fill="${C.night}" stroke="${C.wasabi}" stroke-width="${n(sw)}"/>`;
}
const star = (x, y, s) => `M ${x} ${y - s} Q ${x} ${y} ${x + s} ${y} Q ${x} ${y} ${x} ${y + s} Q ${x} ${y} ${x - s} ${y} Q ${x} ${y} ${x} ${y - s} Z`;

function shape(P, b) {
  const mids = [];
  let d = `M ${n(P[0][0])} ${n(P[0][1])}`;
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = P[i], [bx, by] = P[(i + 1) % 4];
    const len = Math.hypot(bx - ax, by - ay) || 1, nx = (by - ay) / len, ny = -(bx - ax) / len;
    const mx = (ax + bx) / 2, my = (ay + by) / 2, cx = mx + nx * b[i] * 2, cy = my + ny * b[i] * 2;
    d += ` Q ${n(cx)} ${n(cy)} ${n(bx)} ${n(by)}`;
    mids.push([(mx + cx) / 2, (my + cy) / 2, (Math.atan2(by - ay, bx - ax) * 180) / Math.PI]);
  }
  return { d: d + ' Z', mids };
}
function rrect(w, h, [a, b, c, d]) {
  const x = w / 2, y = h / 2;
  return `M ${n(-x + a)} ${n(-y)} H ${n(x - b)} A ${b} ${b} 0 0 1 ${n(x)} ${n(-y + b)} V ${n(y - c)} A ${c} ${c} 0 0 1 ${n(x - c)} ${n(y)} H ${n(-x + d)} A ${d} ${d} 0 0 1 ${n(-x)} ${n(y - d)} V ${n(-y + a)} A ${a} ${a} 0 0 1 ${n(-x + a)} ${n(-y)} Z`;
}
const PIECE = rrect(M.w, M.h, [M.rs, M.rs, M.rs, M.ro]);

// The eye mask. The holes are cut with an SVG mask, so whatever is behind the mascot shows through them.
export function face(p, id = 'f') {
  const [fx, fy, s, fa = 0] = p.face;
  const [gx, gy] = p.look, down = 0.51 * Math.abs(gx) + 0.86 * gy, up = 0.51 * Math.abs(gx) - 0.86 * gy;
  const k = Math.min(1, down > 1.16 ? 1.16 / down : 1, up > 1.71 ? 1.71 / up : 1);
  const lx = gx * k, ly = gy * k, sq = 1 - 0.92 * clamp(p.blink);
  const hole = shape(p.ec, p.eb).d;
  const rings = [-1, 1].map((m) => `<g transform="translate(${n(m * M.ex)} 0) scale(${-m} 1)">${[-1, 1].map((j) => `<path d="${PIECE}" transform="translate(${n(j * M.d[0], 2)} ${n(j * M.d[1], 2)}) rotate(${M.th})"/>`).join('')}</g>`).join('');
  const holes = [-1, 1].map((m) => `<path d="${hole}" transform="translate(${n(m * M.ex + lx)} ${n(ly)}) scale(${-m} ${n(sq, 3)}) translate(${n(M.hole[0] + p.eo[0])} ${n(M.hole[1] + p.eo[1])}) rotate(${n(p.er)})"/>`).join('');
  const mid = id + '-eyes';
  return `<g transform="translate(${n(fx)} ${n(fy)}) rotate(${n(fa)}) scale(${n(s * p.fs[0], 3)} ${n(s * p.fs[1], 3)})"><mask id="${mid}" maskUnits="userSpaceOnUse" x="-64" y="-36" width="128" height="72"><rect x="-64" y="-36" width="128" height="72" fill="#fff"/><g fill="#000" stroke="#000" stroke-width="${n(p.ew)}" stroke-linejoin="round" stroke-linecap="round">${holes}</g></mask><g mask="url(#${mid})" fill="${C.wasabi}">${rings}</g></g>`;
}

function extra(k) {
  switch (k) {
    case 'sparkle': return `<path d="${star(-48, -88, 7)}" fill="${C.ai}"/><path d="${star(50, -96, 5)}" fill="${C.bone}"/>`;
    case 'zz': return `<g font-family="Funnel Sans, sans-serif" font-weight="700" fill="${C.muted}"><text x="56" y="-44" font-size="24">z</text><text x="74" y="-64" font-size="17">z</text></g>`;
    case 'boop': return `<g stroke="${C.muted}" stroke-width="3" stroke-linecap="round"><path d="M 0 -42 V -54"/><path d="M -27 -38 L -35 -48"/><path d="M 27 -38 L 35 -48"/></g>`;
    case 'think': return [[74, -64, 0.24], [84, -79, 0.32], [95, -94, 0.42]].map(([x, y, s]) => handle(x, y, s, 0.45, 0)).join('');
    case 'shadow': return `<ellipse cx="0" cy="68" rx="40" ry="5" fill="${C.night}"/>`;
    case 'confetti': return [[-46, -100, 18, C.wasabi], [-16, -93, -26, C.bone], [20, -102, 34, C.muted], [48, -94, -14, C.wasabi], [-94, -32, 40, C.bone], [-90, 8, -20, C.muted], [94, -24, -34, C.wasabi], [90, 14, 16, C.bone]]
      .map(([x, y, a, c]) => `<rect x="-4.5" y="-4.5" width="9" height="9" rx="2" transform="translate(${x} ${y}) rotate(${a})" fill="${c}"/>`).join('') + handle(-95, -56, 0.3, 0.4, 22) + handle(95, -48, 0.3, 0.4, -18);
    case 'lost': return handle(80, 80, 1, 0.38, 26) + `<text x="30" y="-62" font-family="Funnel Display, sans-serif" font-weight="600" font-size="34" fill="${C.bone}">?</text>`;
    // The bow under the kite. Its string and speed lines drew under 1px at 40px, so they went.
    case 'kite': return `<path d="M 0 66 L -10 84 L 10 84 Z" fill="${C.wasabi}"/>`;
    default: return '';
  }
}

// The drawing in five layers: what sits under the body, the body's transform, its frame, its eyes, and what sits over.
export function parts(p, id = 'f') {
  const { d, mids } = shape(p.c, p.b);
  const xs = (p.x || []).map((x) => (Array.isArray(x) ? x : [x, 1])).filter(([, o]) => o > 0.02);
  const extras = (under) => xs.filter(([k]) => (k === 'shadow') === under).map(([k, o]) => `<g opacity="${n(clamp(o), 2)}">${extra(k)}</g>`).join('');
  const corners = p.c.map(([x, y], i) => handle(x, y, p.hs[i], p.hr[i], p.ha[i])).join('');
  const sides = mids.map(([x, y, a], i) => handle(x, y, p.mid[i] * 0.9, 0.38, a)).join('');
  return {
    under: extras(true),
    body: `translate(${n(p.tx)} ${n(p.ty)}) translate(0 50) rotate(${n(p.rot)}) scale(${n(p.sx, 3)} ${n(p.sy, 3)}) translate(0 -50)`,
    frame: `<g transform="rotate(${n(p.frot)})"><path d="${d}" fill="none" stroke="${C.wasabi}" stroke-width="8" stroke-linejoin="round"/>${sides}${corners}</g>`,
    face: face(p, id),
    over: extras(false),
  };
}
export function draw(p, id = 'f') {
  const q = parts(p, id);
  return `${q.under}<g transform="${q.body}">${q.frame}${q.face}</g>${q.over}`;
}

// ---------- One drawn Frame, and how it moves between poses ----------
let uid = 0;
export class Mascot {
  constructor(host, { viewBox, rest = 'watch', still = () => false, cls = '' }) {
    this.id = `fr${++uid}`;
    this.still = still;
    this.svg = document.createElementNS(SVGNS, 'svg');
    this.svg.setAttribute('viewBox', viewBox);
    this.svg.setAttribute('class', `frame-svg ${cls}`.trim());
    this.svg.setAttribute('aria-hidden', 'true');
    this.svg.setAttribute('focusable', 'false');
    this.svg.classList.toggle('is-asleep', rest === 'sleep');
    this.svg.innerHTML = '<g></g><g><g></g><g></g></g><g></g>';
    const [under, body, over] = this.svg.children;
    this.layers = { under, body, frame: body.children[0], face: body.children[1], over };
    this.drawn = {};
    host.append(this.svg);
    this.name = rest;
    this.from = this.to = this.shown = POSES[rest];
    this.t0 = 0; this.dur = 0; this.curve = ease;
    this.follow = false; this.lookTo = [...this.shown.look]; this.lookNow = [...this.shown.look];
    this.blinkAt = -1; this.mod = null; this.raf = 0; this.last = 0; this.done = null;
    this.render(this.shown);
  }
  // Move to a pose over ms. Under reduced motion it swaps at once behind a 120ms fade. Resolves when it lands; a move
  // cut short by a newer one never resolves, so whatever was chained after it (a wave, a landing) does not run.
  go(name, ms = 520, { curve = ease, force = false } = {}) {
    const target = typeof name === 'string' ? POSES[name] : name;
    if (typeof name === 'string') { this.name = name; this.svg.classList.toggle('is-asleep', name === 'sleep'); }
    this.done = null; this.mod = null;
    if (this.still() && !force) {
      this.from = this.to = this.shown = target; this.dur = 0;
      this.render(target);
      this.svg.animate?.([{ opacity: 0.25 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' });
      return Promise.resolve();
    }
    this.from = this.shown; this.to = target; this.t0 = performance.now(); this.dur = ms; this.curve = curve;
    this.kick();
    return new Promise((r) => { this.done = r; });
  }
  blink() { if (!this.still()) { this.blinkAt = performance.now(); this.kick(); } }
  // Eyes on the pointer, starting from where they are now, so they never jump.
  setFollow(on) { if (on && !this.follow) this.lookNow = [...this.shown.look]; this.follow = on; }
  look(x, y) { this.lookTo = [x, y]; if (this.follow && !this.still()) this.kick(); }
  kick() { if (!this.raf) this.raf = requestAnimationFrame((t) => this.frame(t)); }
  frame(now) {
    this.raf = 0;
    const dt = Math.min(64, now - (this.last || now)); this.last = now;
    const t = this.dur ? clamp((now - this.t0) / this.dur) : 1;
    let p = t >= 1 ? this.to : mix(this.from, this.to, this.curve(t));
    let busy = t < 1;
    if (t >= 1 && this.done) { const d = this.done; this.done = null; queueMicrotask(d); }
    if (this.follow && !this.still()) {
      const k = 1 - Math.exp(-dt / 150); // the eyes trail the pointer by about 150ms
      this.lookNow = this.lookNow.map((v, i) => v + (this.lookTo[i] - v) * k);
      p = { ...p, look: this.lookNow };
      busy ||= Math.abs(this.lookTo[0] - this.lookNow[0]) + Math.abs(this.lookTo[1] - this.lookNow[1]) > 0.02;
    }
    if (this.blinkAt >= 0) {
      const u = (now - this.blinkAt) / 140; // a blink takes 140ms: shut at the middle
      if (u >= 1) this.blinkAt = -1;
      else { p = { ...p, blink: Math.sin(Math.PI * u) * (p.bl ?? 1) }; busy = true; }
    }
    if (this.mod) { const m = this.mod(p, now); if (m) { p = m; busy = true; } else this.mod = null; }
    this.shown = p;
    this.render(p);
    if (busy) this.kick(); else this.last = 0;
  }
  // Only the layers whose markup changed are rewritten.
  render(p) {
    const q = parts(p, this.id), L = this.layers, was = this.drawn;
    for (const k of ['under', 'frame', 'face', 'over']) if (was[k] !== q[k]) L[k].innerHTML = was[k] = q[k];
    if (was.body !== q.body) L.body.setAttribute('transform', (was.body = q.body));
  }
}

// ---------- What Frame remembers between visits (the designer, 2026-11-27: "remembers you") ----------
// In this browser only (localStorage), nothing typed and nothing sent anywhere: when the site was last open
// (kite-seen, a time) and the last film played, by its page and title (kite-last). A visit is a browser session
// (sessionStorage kite-visit); it is a visit back when the site was last open more than 30 minutes before it began.
// What the last visit left (the film) is kept with the visit, so it stays the same on every page of this one while
// new films are remembered for the next. A film is forgotten after 30 days, or when the visitor says so (ask.js).
const SEEN = 'kite-seen', LAST = 'kite-last', VISIT = 'kite-visit', GAP_BACK = 30 * 60e3, KEEP = 30 * 864e5;
let mem = null;
export function memory() {
  if (mem) return mem;
  const now = Date.now();
  let visit = { back: false, at: now, last: null };
  try {
    const was = JSON.parse(sessionStorage.getItem(VISIT) || 'null');
    if (was) visit = was;
    else {
      const seen = Number(localStorage.getItem(SEEN)) || 0;
      let last = JSON.parse(localStorage.getItem(LAST) || 'null');
      if (last && !(now - last.t < KEEP && /^[\w-]+$/.test(last.path))) { localStorage.removeItem(LAST); last = null; }
      visit = { back: !!seen && now - seen > GAP_BACK, at: now, last };
      sessionStorage.setItem(VISIT, JSON.stringify(visit));
    }
    localStorage.setItem(SEEN, String(now));
  } catch { /* private window: nothing remembered */ }
  mem = {
    back: visit.back,
    last: () => visit.last, // the film the last visit ended on, or null
    watched(path, title) {
      try { localStorage.setItem(LAST, JSON.stringify({ path, title, t: Date.now() })); } catch { /* private window */ }
    },
    forget() {
      visit.last = null;
      try { localStorage.removeItem(LAST); sessionStorage.setItem(VISIT, JSON.stringify(visit)); } catch { /* private window */ }
    },
  };
  return mem;
}

// ---------- Where Frame lives on the site ----------
export function initFrames({ still, onMotion, reduced, finePointer }) {
  const html = document.documentElement;
  const api = { press: () => {}, fly: () => {} };
  const paused = () => html.classList.contains('is-still');

  // Blinks every 3 to 6 seconds while the page is in view and when() holds. Returns a function that stops it.
  const blinker = (m, when = () => true) => {
    let t = 0;
    const next = () => { t = setTimeout(() => { if (!document.hidden && when()) m.blink(); next(); }, 3000 + Math.random() * 3000); };
    next();
    return () => clearTimeout(t);
  };
  // Eyes toward the pointer from the middle of el: up to 2.6 units, reached 240px away.
  const aim = (m, el, e) => {
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const d = Math.max(1, Math.hypot(dx, dy)), reach = Math.min(1, d / 240);
    m.look((dx / d) * reach * 2.6, (dy / d) * reach * 2.6);
  };
  // Where the subject of a line is (the lines below), measured each time it is asked: the middle of the part of an
  // element that is on screen (of all of it, when none is), or a point.
  const spot = (what) => {
    if (!what) return null;
    if (Array.isArray(what)) return what;
    const r = what.getBoundingClientRect();
    if (!r.width && !r.height) return null;
    const x0 = Math.max(r.left, 0), x1 = Math.min(r.right, innerWidth), y0 = Math.max(r.top, 0), y1 = Math.min(r.bottom, innerHeight);
    return x1 > x0 && y1 > y0 ? [(x0 + x1) / 2, (y0 + y1) / 2] : [r.left + r.width / 2, r.top + r.height / 2];
  };
  // A word's beat while Frame talks (the lines below): it stretches 7% taller and 4% narrower from its feet and back,
  // in 160ms. The two Frames that can talk: beside the cursor (buddyVoice) and in the pill (pillVoice).
  const squash = (m) => {
    if (still()) return;
    const t0 = performance.now();
    m.mod = (p, now) => {
      const u = (now - t0) / 160;
      if (u >= 1) return null;
      const k = Math.sin(Math.PI * u);
      return { ...p, sx: p.sx * (1 - 0.04 * k), sy: p.sy * (1 + 0.07 * k) };
    };
    m.kick();
  };
  let buddyVoice = null, pillVoice = null;

  // ----- The pill: Frame is the mark, watching the pointer -----
  const mark = document.querySelector('.pill__mark');
  const pill = document.querySelector('[data-pill]');
  if (mark) {
    // The logo stays in the pill, hidden: while Frame rides beside the cursor (html.has-buddy) the pill shows the logo
    // instead, so there is one Frame on screen at a time (cue.css).
    mark.classList.add('has-frame');
    const m = new Mascot(mark, { viewBox: '-75 -72 150 150', rest: 'watch', still, cls: 'frame-breathe' });
    // On screen: below the header and not stepped aside for the closing scene, or holding keyboard focus. Off screen
    // it neither redraws for the pointer nor starts anything.
    const seen = () => !pill || (pill.classList.contains('is-shown') && !pill.classList.contains('is-aside')) || pill.contains(document.activeElement);
    const rest = (ms = 420, curve = ease) => { m.setFollow(!still()); return m.go('watch', ms, { curve }); };
    let reading = false; // while it reads along in the booking form, the pointer doesn't steer its eyes
    let seeing = null, seeT = 0; // what a line is about, while Frame says it (the lines below)
    m.setFollow(!still());
    blinker(m, () => seen() && (m.name === 'watch' || m.name === 'think'));
    addEventListener('pointermove', (e) => {
      if (m.follow && !reading && !seeing && e.pointerType === 'mouse' && seen()) aim(m, mark, e);
    }, { passive: true });

    // On a touch screen its eyes glance the way the page scrolls, and settle 600ms after it stops.
    let lastY = scrollY, lastScroll = 0, settle = 0;
    addEventListener('scroll', () => {
      lastScroll = performance.now();
      const dy = scrollY - lastY;
      lastY = scrollY;
      if (finePointer.matches || !dy || !m.follow || reading || seeing || !seen()) return;
      m.look(0.4, dy > 0 ? 2.4 : -2.4);
      clearTimeout(settle);
      settle = setTimeout(() => { if (m.follow && !reading) m.look(...POSES.watch.look); }, 600);
    }, { passive: true });

    // Saying a line on a touch screen or under reduced motion (the lines below): a bubble above the pill, opening from
    // Frame's corner, with Frame perked up and its eyes on what the line is about (read again every 100ms, so they
    // stay on it while the page moves), or held still when it is about nothing on screen. The bubble runs right from
    // the pill's left edge; a line too long for the room left of the window's 16px margin moves it left by the
    // difference, so it stays on one line wherever it fits.
    if (pill) {
      const box = document.createElement('span');
      box.className = 'pill__say';
      box.setAttribute('aria-hidden', 'true');
      pill.append(box);
      const eye = () => { const p = spot(seeing); if (p) aim(m, mark, { clientX: p[0], clientY: p[1] }); };
      const see = (what) => {
        clearInterval(seeT);
        seeing = still() ? null : what || null;
        if (still()) return;
        m.setFollow(!!seeing);
        if (seeing) { eye(); seeT = setInterval(eye, 100); }
      };
      pillVoice = {
        box,
        free: () => seen() && !reading && m.name === 'watch',
        start(what, mood) {
          const left = pill.getBoundingClientRect().left, over = left + box.offsetWidth - (innerWidth - 16);
          box.style.left = over > 0 ? `${-Math.min(over, left - 16)}px` : '';
          if (still()) return;
          m.go(mood || 'wake', mood ? 300 : 220, { curve: easeOut });
          see(what);
        },
        see,
        beat: () => squash(m),
        end() {
          clearInterval(seeT);
          seeing = null;
          m.look(...POSES.watch.look);
          if (['wake', 'fond', 'proud', 'hello'].includes(m.name)) rest(280);
        },
      };
    }

    // Hello: once a session, after the pill has been on screen for 900ms, the page has been still for 400ms and Frame
    // is at rest: 420ms in, the raised hand swings out and back (450ms each way), 280ms back to watching.
    const said = () => { try { return sessionStorage.getItem('kite-hello'); } catch { return '1'; } };
    if (pill && !said()) {
      let queued = false;
      const hello = () => {
        try { sessionStorage.setItem('kite-hello', '1'); } catch { /* private window */ }
        mo.disconnect();
        if (still()) return;
        m.setFollow(false);
        m.go('hello', 420).then(() => {
          const t0 = performance.now();
          m.mod = (p, now) => {
            const u = (now - t0) / 900;
            if (u >= 1) return null;
            const k = Math.sin(u * Math.PI * 2);
            return { ...p, ha: [p.ha[0] + 28 * k, ...p.ha.slice(1)], c: [[p.c[0][0] + 10 * k, p.c[0][1] - 6 * Math.abs(k)], ...p.c.slice(1)] };
          };
          m.kick();
          setTimeout(() => { if (m.name === 'hello') rest(280); }, 900);
        });
      };
      const attempt = () => {
        queued = false;
        if (said() || !seen()) return; // it tries again the next time the pill shows
        if (still()) return hello();
        const quiet = performance.now() - lastScroll;
        if (quiet < 400 || m.name !== 'watch') { queued = true; setTimeout(attempt, quiet < 400 ? 400 - quiet : 600); return; }
        hello();
      };
      const queue = () => { if (!queued && seen()) { queued = true; setTimeout(attempt, 900); } };
      const mo = new MutationObserver(queue);
      mo.observe(pill, { attributes: true, attributeFilter: ['class'] });
      queue();
    }

    // Pressed: a 120ms squash as the pointer goes down (cue.js), then a 200ms spring back. The menu doesn't wait for it.
    api.press = () => {
      if (still()) return;
      reading = false;
      m.go('boop', 120, { curve: easeOut }).then(() => rest(200, easeOut));
    };

    // A menu link to another part of the page: it turns into a kite (280ms) while the menu folds away, bobs while the
    // page scrolls, and lands (420ms) 150ms after the last scroll; 900ms in if the page never moved, 3s at most.
    api.fly = () => {
      if (still()) return;
      reading = false;
      m.setFollow(false);
      const t0 = performance.now();
      let last = 0, shaped = false;
      const onScroll = () => { last = performance.now(); };
      addEventListener('scroll', onScroll, { passive: true });
      m.go('kite', 280).then(() => {
        shaped = true;
        const t1 = performance.now();
        m.mod = (p, now) => {
          const s = (now - t1) / 1000;
          return { ...p, rot: p.rot + Math.sin(s * Math.PI * 3) * 4, ty: p.ty + Math.sin(s * Math.PI * 2) * 3 };
        };
        m.kick();
      });
      const check = () => {
        const now = performance.now();
        if ((shaped && now - (last || t0 + 750) >= 150) || now - t0 > 3000) {
          removeEventListener('scroll', onScroll);
          if (m.name === 'kite') rest();
        } else setTimeout(check, 50);
      };
      setTimeout(check, 50);
    };

    // Reading along in the booking form: 300ms in, its eyes follow the caret along the line, and 1.2s after the last
    // key it goes back (280ms). It keeps still while the field shows an error, and sleeps on while motion is paused.
    let typing = 0;
    document.addEventListener('input', (e) => {
      const f = e.target;
      if (!f.closest?.('[data-book]') || paused() || f.getAttribute('aria-invalid') === 'true' || /^(crouch|booked)/.test(m.name)) return;
      clearTimeout(typing);
      if (m.name !== 'think') m.go('think', 300, { curve: easeOut });
      if (!still()) {
        reading = true;
        m.setFollow(true);
        const at = typeof f.selectionStart === 'number' ? f.selectionStart : String(f.value || '').length;
        m.look(-2.2 + 4.4 * ((at % 32) / 32), -2.2);
      }
      typing = setTimeout(() => { reading = false; if (m.name === 'think') rest(280, easeOut); }, 1200);
    });

    // Booked: 200ms crouch, 300ms jump with the confetti, 500ms hold, 400ms landing, played once the visitor is back
    // from the mail app (or 800ms on, if nothing took the focus). Paused, it sleeps through it; under reduced motion
    // the jump is one still, without the confetti, for 1.4s.
    document.addEventListener('book:request', () => {
      clearTimeout(typing);
      reading = false;
      if (paused()) return;
      let done = false;
      const play = () => {
        if (done || document.hidden || !document.hasFocus()) return;
        done = true;
        removeEventListener('focus', play);
        document.removeEventListener('visibilitychange', play);
        if (still()) { m.go('bookedStill'); setTimeout(() => { if (m.name === 'bookedStill') m.go('watch'); }, 1400); return; }
        m.setFollow(false);
        m.go('crouch', 200, { curve: easeOut })
          .then(() => m.go('booked', 300))
          .then(() => new Promise((r) => setTimeout(r, 500)))
          .then(() => { if (m.name === 'booked') rest(400); });
      };
      addEventListener('focus', play);
      document.addEventListener('visibilitychange', play);
      setTimeout(play, 800);
    });

    // Sleep: Pause motion melts it into a nap (900ms). Play motion wakes it: eyes wide (300ms), then back to watching.
    // It also dozes after a minute on screen with no pointer, key or scroll, and wakes the same way on the next one.
    // The minute is a timestamp, so a moving pointer costs one assignment, not a new timer.
    let dozing = false, active = 0, dozeT = 0;
    const wakeUp = () => m.go('wake', 300, { curve: easeOut }).then(() => { if (m.name === 'wake') rest(); });
    const doze = () => {
      const quiet = performance.now() - active;
      if (quiet < 60000) { dozeT = setTimeout(doze, 60000 - quiet); return; }
      if (!still() && m.name === 'watch' && seen()) { dozing = true; m.setFollow(false); m.go('sleep', 900); return; }
      active = performance.now();
      dozeT = setTimeout(doze, 60000);
    };
    const armDoze = () => { clearTimeout(dozeT); active = performance.now(); dozeT = setTimeout(doze, 60000); };
    ['pointermove', 'keydown', 'scroll', 'touchstart'].forEach((ev) => addEventListener(ev, () => {
      active = performance.now();
      if (dozing && !still()) { dozing = false; wakeUp(); armDoze(); }
    }, { passive: true }));
    armDoze();
    onMotion(() => {
      if (paused()) { m.setFollow(false); dozing = false; reading = false; m.go('sleep', 900, { force: !reduced.matches }); }
      else if (reduced.matches) { m.setFollow(false); m.go('watch'); }
      else { wakeUp(); armDoze(); }
    });
    if (paused()) m.go('sleep', 0);
  }

  // ----- Beside the cursor: Frame rides at the arrow's bottom-right and reacts to what the visitor is doing -----
  // The arrow is a CSS cursor (cue.css), so it never lags; Frame trails it by about 70ms and swings from its top-left
  // corner when it leans into a fast move (up to 10°). Its eyes are on whatever the arrow points at: the tip, or the
  // middle of the thing under it. Over a link it perks up (wake), over a call to action it waves (hello), over a film
  // or a photo it holds its frame up with a tag that says what a press does (film, ai, view). A press squashes it
  // (boop), typing has it read along (think), scrolling sends its eyes the way the page moves, and after a minute with
  // the pointer still it dozes (sleep) until the next move. Stopped over running text for 600ms it steps out of the way
  // (it would cover the next line) until the pointer moves on. Booking a call makes it jump (booked). It steps out over
  // the closing scene, where Frame already holds the kite's line, over an embedded page (the Cal.com scheduler, where
  // this page gets no pointer moves, so it would stand frozen at the edge), and on the 404 page. It comes back at the
  // arrow, not from where it left. Mouse and trackpad only: reduced motion and Pause motion keep the arrow and leave
  // Frame out.
  let stopBuddy = null;
  const startBuddy = () => {
    if (stopBuddy || !finePointer.matches || still() || document.querySelector('[data-frame="lost"]')) return;
    const el = document.createElement('div');
    el.className = 'fbuddy is-gone';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="fbuddy__body"></div><span class="fbuddy__say"></span><span class="fbuddy__tag"></span>';
    document.body.append(el);
    html.classList.add('has-buddy');
    const [body, say, tag] = el.children;
    const m = new Mascot(body, { viewBox: '-75 -72 150 150', rest: 'watch', still });
    m.setFollow(true);
    const CTA = '.btn, [data-fly-book], [data-menu-open], a[href$="#book"]';
    // A closed services sheet is pressed anywhere on it, and an open one's lead closes it (cue.js): targets too.
    const FOLD = '.svc:has(.svc__items[hidden]), .svc:has(.svc__btn) .svc__lead';
    const TARGET = `[data-cursor], a[href], button, summary, label[for], select, [role="button"], input, textarea, ${FOLD}`;
    const FIELD = 'input, textarea, [contenteditable="true"]';
    let x = 0, y = 0, tx = 0, ty = 0, lean = 0, last = 0, raf = 0, placed = false;
    let on = null, offT = 0, idleT = 0, glanceT = 0, typingT = 0, bookT = 0, parkT = 0, parkAt = [0, 0];
    let pressed = false, typing = false, booking = false, asleep = false, away = false, glancing = false, parked = false;
    // Running text it steps aside from. A link inside it is a target, not text: the visitor is about to press, so Frame
    // stays perked up. The menu's links are the exception, stacked so close that Frame would cover the next one.
    const TEXT = 'p, li, h1, h2, h3, h4, blockquote, figcaption, dd';
    const NOT_TEXT = `[data-cursor], a[href], .btn, button, summary, label[for], input, textarea, select, [data-fly], ${FOLD}`;

    // Its eyes toward a point on the page, from the middle of the drawing (36, 42 from the tip): up to 2.6 units,
    // reached 160px away.
    const lookAt = (px, py) => {
      const dx = px - (x + 36), dy = py - (y + 42), d = Math.max(1, Math.hypot(dx, dy)), k = Math.min(1, d / 160) * 2.6;
      m.look((dx / d) * k, (dy / d) * k);
    };
    const aim = () => {
      if (glancing) return;
      const f = typing && document.activeElement?.matches?.(FIELD) ? document.activeElement : null;
      const s = !f && seeing ? spot(seeing) : null;
      if (f) { // reading along: toward the caret's place on the line
        const r = f.getBoundingClientRect(), at = typeof f.selectionStart === 'number' ? f.selectionStart : 0;
        lookAt(r.left + Math.min(r.width, 12 + 8 * at), r.top + r.height / 2);
      } else if (s) lookAt(s[0], s[1]); // what it is talking about
      else if (on && !on.matches(FIELD)) {
        const r = on.getBoundingClientRect();
        lookAt(r.left + r.width / 2, r.top + r.height / 2);
      } else lookAt(tx, ty); // the arrow's tip
    };
    const step = (now) => {
      raf = 0;
      const dt = Math.min(48, now - (last || now)); last = now;
      const px = x, k = 1 - Math.exp(-dt / 70);
      x += (tx - x) * k; y += (ty - y) * k;
      const vx = dt ? (x - px) / dt : 0; // px per ms
      lean += (Math.max(-10, Math.min(10, vx * 9)) - lean) * (1 - Math.exp(-dt / 110));
      aim(); // measures before the two writes below, so the frame has one layout, not two
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      body.style.transform = Math.abs(lean) > 0.05 ? `rotate(${lean.toFixed(2)}deg)` : '';
      if (Math.abs(tx - x) + Math.abs(ty - y) > 0.2 || Math.abs(lean) > 0.05) raf = requestAnimationFrame(step);
      else last = 0;
    };

    // The pose for what is under the arrow. Pressing, typing, booking and sleeping outrank it.
    const poseFor = (t) => {
      if (!t) return 'watch';
      if (t.matches('[data-cursor]')) return t.dataset.cursor === 'view' ? 'view' : t.hasAttribute('data-ai') ? 'ai' : 'film';
      if (t.matches(`${FIELD}, select`)) return 'watch';
      if (t.matches(CTA)) return 'hello';
      return 'wake';
    };
    const settle = (ms = 200) => {
      if (pressed || typing || booking || asleep) return;
      // While Frame talks the line keeps the stage: no Play tag (it hid the bubble) and no new pose, so a scroll that
      // slides a film under a resting arrow leaves the words up (the designer, 2026-11-27: "if I scroll up it doesn't stay").
      // The line's end settles it.
      if (talking) { aim(); return; }
      const film = !!on?.matches('[data-cursor]');
      if (film) {
        const view = on.dataset.cursor === 'view', ai = on.hasAttribute('data-ai');
        tag.textContent = view ? 'View' : ai ? 'Play AI film' : 'Play';
        el.classList.toggle('is-ai', ai);
      }
      el.classList.toggle('has-tag', film);
      const name = poseFor(on);
      if (m.name !== name) m.go(name, ms, { curve: easeOut });
      aim();
    };

    const doze = () => {
      if (pressed || typing || booking || document.hidden) return;
      asleep = true;
      el.classList.remove('has-tag');
      m.go('sleep', 700);
    };
    const move = (e) => {
      if (e.pointerType === 'touch') return;
      tx = e.clientX; ty = e.clientY;
      if (!placed) { x = tx; y = ty; placed = true; }
      if (!away) el.classList.remove('is-gone');
      // In a modal dialog (the menu, the player, a photo) Frame goes along, into the top layer.
      const host = e.target.closest?.('dialog[open]') || document.body;
      if (el.parentNode !== host) host.append(el);
      if (asleep) { asleep = false; m.go('wake', 260, { curve: easeOut }).then(() => settle(280)); }
      if (parked && Math.hypot(tx - parkAt[0], ty - parkAt[1]) > 12) { parked = false; el.classList.remove('is-parked'); }
      if (talking) flip();
      clearTimeout(idleT);
      idleT = setTimeout(doze, 60000);
      clearTimeout(parkT);
      parkT = setTimeout(park, 600);
      if (!raf) raf = requestAnimationFrame(step);
    };
    // Stopped over running text, Frame steps out of the way of the line below until the pointer moves 12px on.
    const park = () => {
      if (away || pressed || typing || booking || parked || talking) return;
      const t = document.elementFromPoint(tx, ty);
      if (!t?.closest?.('.menu__links') && (!t?.closest?.(TEXT) || t.closest(NOT_TEXT))) return;
      parked = true; parkAt = [tx, ty];
      el.classList.add('is-parked');
    };
    const over = (e) => {
      if (e.pointerType === 'touch') return;
      const out = !!e.target.closest?.('[data-fly], iframe');
      if (out !== away) {
        away = out;
        el.classList.toggle('is-gone', away);
        // Gone, it neither dozes nor keeps its place: it comes back at the arrow (move() puts it there).
        if (away) { placed = false; clearTimeout(idleT); clearTimeout(parkT); }
      }
      const t = e.target.closest?.(TARGET) || null;
      clearTimeout(offT);
      if (t === on) return;
      // Leaving waits 120ms, so crossing the gutter between two films doesn't drop the pose and pick it up again.
      if (t) { on = t; settle(); } else offT = setTimeout(() => { on = null; settle(260); }, 120);
    };
    const down = (e) => {
      if (e.pointerType === 'touch' || e.button !== 0 || booking) return;
      pressed = true; asleep = false;
      el.classList.remove('has-tag');
      m.go('boop', 110, { curve: easeOut });
    };
    const up = () => { if (pressed) { pressed = false; settle(220); } };
    const typed = (e) => {
      if (!e.target.matches?.(FIELD) || booking) return;
      typing = true; asleep = false;
      clearTimeout(typingT);
      if (m.name !== 'think') { el.classList.remove('has-tag'); m.go('think', 260, { curve: easeOut }); }
      aim();
      typingT = setTimeout(() => { typing = false; settle(280); }, 1200);
    };
    let lastY = scrollY;
    const scrolled = () => {
      const dy = scrollY - lastY;
      lastY = scrollY;
      if (!dy || asleep || booking) return;
      if (talking) { aim(); return; } // its eyes stay on what it is talking about
      glancing = true;
      m.look(0.3, dy > 0 ? 2.4 : -2.4);
      clearTimeout(glanceT);
      glanceT = setTimeout(() => { glancing = false; aim(); }, 500);
    };
    const leave = () => { clearTimeout(offT); clearTimeout(idleT); clearTimeout(parkT); on = null; placed = false; el.classList.add('is-gone'); el.classList.remove('has-tag'); };
    // Booked: a 200ms crouch, a 300ms jump with the confetti, a 600ms hold, then back to what is under the arrow.
    const booked = () => {
      if (booking) return;
      booking = true; pressed = false; typing = false; asleep = false;
      el.classList.remove('has-tag');
      const done = () => { clearTimeout(bookT); if (booking) { booking = false; settle(400); } };
      bookT = setTimeout(done, 2200); // never stuck, even when a newer move cuts the jump short
      m.go('crouch', 200, { curve: easeOut })
        .then(() => m.go('booked', 300))
        .then(() => new Promise((r) => setTimeout(r, 600)))
        .then(done);
    };

    // Talking (the lines below): perked up unless it already is, a beat on each word, its eyes on what the line is
    // about (read again every 100ms, so they stay on it while the page or the band moves), or on the arrow when it is
    // about nothing on screen. It neither glances with the scroll nor steps aside while the line is up. Near the right
    // edge the bubble opens to the left (all its words are laid out from the start, so it is measured once). Stepped
    // aside over text, or with the arrow in the top 48px where the bubble would run off the window, Frame keeps quiet.
    let talking = false, sayW = 0, seeing = null, seeT = 0;
    const flip = () => say.classList.toggle('is-flip', tx + 44 + sayW + 16 > innerWidth);
    const see = (what) => {
      clearInterval(seeT);
      seeing = what || null;
      if (seeing) seeT = setInterval(aim, 100);
      aim();
    };
    buddyVoice = {
      box: say,
      free: () => placed && !away && !parked && !pressed && !typing && !booking && !asleep && ty > 48 && !el.classList.contains('has-tag'),
      start(what, mood) {
        talking = true; glancing = false;
        sayW = say.offsetWidth;
        flip();
        if (mood) m.go(mood, 300, { curve: easeOut });
        else if (m.name === 'watch') m.go('wake', 220, { curve: easeOut });
        see(what);
      },
      see,
      beat: () => squash(m),
      end() { talking = false; see(null); settle(260); },
    };

    const stopBlink = blinker(m, () => !asleep && !pressed && !booking);
    addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerover', over);
    addEventListener('pointerdown', down, { passive: true });
    addEventListener('pointerup', up, { passive: true });
    addEventListener('scroll', scrolled, { passive: true });
    document.addEventListener('input', typed);
    html.addEventListener('pointerleave', leave);
    document.addEventListener('book:booked', booked);
    document.addEventListener('book:request', booked);
    stopBuddy = () => {
      removeEventListener('pointermove', move);
      document.removeEventListener('pointerover', over);
      removeEventListener('pointerdown', down);
      removeEventListener('pointerup', up);
      removeEventListener('scroll', scrolled);
      document.removeEventListener('input', typed);
      html.removeEventListener('pointerleave', leave);
      document.removeEventListener('book:booked', booked);
      document.removeEventListener('book:request', booked);
      [offT, idleT, glanceT, typingT, bookT, parkT].forEach(clearTimeout);
      clearInterval(seeT);
      cancelAnimationFrame(raf);
      stopBlink();
      el.remove();
      html.classList.remove('has-buddy');
      buddyVoice = null;
      stopBuddy = null;
    };
  };
  startBuddy();
  onMotion(() => (still() ? stopBuddy?.() : startBuddy()));

  // ----- Lines: on the home page Frame talks about what is on screen, and looks at what it talks about (and a few
  // times on the Work page and the films' own pages: WORK, FILTERED, ENDED, BACK and 'more' below) -----
  // Scrolling down, each part gets a line once its top has been above its mark (75% down the window unless `at` says
  // otherwise) for 400ms while the page last moved down, so parts flown past stay quiet. Each part has three to six
  // lines, some about the very thing on screen ("Discussion. My favourite step."), and Frame picks one it hasn't said
  // on a recent visit; a favourite or a secret it says fondly, show-and-tell proudly (two poses of their own). While it
  // talks, its eyes are on the line's subject (`look`): of the elements that match, the one
  // nearest the middle of the window, then the next nearest for each sentence after the first, so "Eight reasons. I
  // counted." looks from one card to the next; a function gives a point instead, such as below the window for what is
  // coming. The lines build to the films ("Something big is coming." just before them, "Told you. Press play." as they
  // arrive) and on to the closing kite that carries the visitor's brand. Four more answer what the visitor does: the
  // band settling in the opening (3.5s after, with the page still at the top), a fast scroll (over 4px a millisecond
  // for 150ms; said once the page has stopped for 300ms), a return to the top from two screens down, and 20s past the
  // opening without a scroll, press, key or pointer move.
  //
  // Each part speaks once a session (sessionStorage kite-lines, by key), 3.5s after the last line ended (the payoff 1.2s),
  // never while Frame is busy (pressed, typing, booking, asleep, stepped aside, holding up a tag), while a dialog is
  // open, while the menu is moving and 500ms after, or while motion is paused (Frame is asleep then). A busy Frame gets
  // 4s of tries, one every 300ms; after that the next scroll tries again (the opening's line keeps trying for 12s). A
  // press, Escape or a dialog opening cuts a line short.
  //
  // One line: Frame perks up and looks; 200ms later (120ms when it looks at nothing) the bubble opens on the first word
  // and the rest come one at a time, each with a beat from Frame, the next one 150ms after the last plus 14ms a letter
  // of it (480ms more after a full stop or a question mark, its eyes moving on to the next subject 260ms before the
  // next word); it holds 2.4s plus 40ms a letter and goes (hold(), below). On a touch screen or under reduced motion
  // the pill's Frame says it above the pill, and under reduced motion the whole line shows at once and holds 3s plus
  // 50ms a letter, its eyes still.
  const below = () => [innerWidth / 2, innerHeight * 1.5]; // past the foot of the window: what's coming
  // The band's slab nearest the camera: the one with the most of itself on screen.
  const nearSlab = () => {
    let best = null, most = 0;
    for (const t of document.querySelectorAll('[data-ring-tile]:not(.is-out)')) {
      const r = t.getBoundingClientRect();
      const a = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
      if (a > most) { most = a; best = t; }
    }
    return best;
  };
  // The words of an element, and a brand's name (its logo's label, or its name set as text).
  const words = (el, sel) => ((sel ? el?.querySelector(sel) : el)?.textContent || '').replace(/\s+/g, ' ').trim();
  const brandName = (el) => el?.querySelector('[aria-label]')?.getAttribute('aria-label') || words(el);
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  // `sel` is what brings a line on, mostly the thing it is about, so Frame never talks about something still off screen.
  // Every part has a handful of lines, and Frame says one it has not said on a recent visit (below), so a visitor who
  // comes back hears something new (the designer, 2026-11-10: "it's the same text he is giving me, make it randomized and match
  // the context"). A function is a line about what is on screen: given `s.el`, the part's subject nearest the middle of
  // the window, it returns the words (and Frame's eyes stay on that subject), or null when they wouldn't fit. `mood`
  // is how Frame says it: 'fond' for a favourite or a secret, 'proud' for show-and-tell; otherwise it simply perks up.
  // No line claims anything for Kite that the page doesn't: Frame's favourites and its school are its own.
  const LINES = [
    {
      key: 'brands', sel: '.marquee', look: '.brand',
      line: [
        'Spot a brand you know?',
        'I know all of these.',
        'These go round all day. I keep count.',
        (s) => s.el && { say: `Hi, ${brandName(s.el)}! I wave every time.`, mood: 'fond' },
        (s) => s.el && `Ooh, ${brandName(s.el)}. I know that one.`,
      ],
    },
    {
      key: 'why', sel: '#why .cards', look: '#why .card',
      line: [
        'Eight reasons. I counted.',
        { say: 'Don’t skip the AI one.', look: '#why .card:last-child' },
        { say: 'I read these at bedtime.', mood: 'fond' },
        { say: 'I’m showing these at school tomorrow.', mood: 'proud' },
        (s) => s.el && { say: `My favourite: ${words(s.el, '.card__title').replace(/[.]$/, '')}.`, mood: 'fond' },
      ],
    },
    {
      key: 'process', sel: '.route', look: '.route__step',
      line: [
        { say: 'It all starts with a call.', look: '.route__step:first-child' },
        { say: 'Six steps, then a report.', look: '.route__step:last-child' },
        { say: 'Six steps. I know them by heart.', mood: 'proud' },
        (s) => s.el && { say: `${words(s.el, '.route__title')}. My favourite step.`, mood: 'fond' },
      ],
    },
    {
      key: 'reel', sel: '.services__reel', look: '.services__reel',
      line: [
        { say: 'I could watch this all day.', mood: 'fond' },
        'Ooh, is that the showreel?',
        { say: 'Shh. My favourite bit’s coming.', mood: 'fond' },
        'I’ve seen it loads. Still good.',
      ],
    },
    {
      key: 'services', sel: '.services__list', at: 0.5, look: '.svc',
      line: [
        'That one. No, that one.',
        'Ten services. Start with one.',
        'Pick one. Add more later.',
        { say: 'I’m showing this list at school.', mood: 'proud' },
        (s) => s.el && { say: `Number ${words(s.el, '.svc__n')} is my favourite. Shh.`, mood: 'fond' },
        // my own example: "this word is my personal favorite". A short row of the sheet in view, and its eyes on it
        // (an open sheet only: a closed one's rows are folded away).
        (s) => {
          const rows = [...(s.el?.querySelectorAll('.svc__items:not([hidden]) li') || [])].filter((li) => words(li, '.svc__t').length <= 18);
          const li = rows.length && any(rows), t = li && words(li, '.svc__t');
          return li && { say: `“${t}”. My favourite ${t.includes(' ') ? 'words' : 'word'}.`, look: () => li, mood: 'fond' };
        },
      ],
    },
    // Since 2026-11-17 the films follow the brands: at 1.15 windows this came due before the brands' line, which then
    // never played; at 0.5 (the films' heading half way up the window) it comes after it.
    { key: 'tease', sel: '#films', at: 0.5, look: below, line: ['Something big is coming.', 'Psst. The good bit’s next.', 'Keep going. Films ahead.'] },
    {
      key: 'films', sel: '#films .fcard', gap: 1200, look: '.fcard',
      line: [
        (s) => (s.said.has('tease') ? 'Told you. Press play.' : 'Pick one. Press play.'),
        'Press play. I’ll hold the popcorn.',
        (s) => s.el && { say: `${words(s.el, '.fcard__title')}? My favourite. Shh.`, mood: 'fond' },
        (s) => s.el && { say: 'This one’s going to show-and-tell.', mood: 'proud' },
      ],
    },
    {
      key: 'book', sel: '.book', look: '.book',
      line: ['Go on. Pick a time.', 'Thirty minutes. That’s all.', 'Thirty minutes. Bring questions.', { say: 'Pick a time. I’ll be right here.', mood: 'fond' }],
    },
    {
      key: 'faq', sel: '.faq__list', look: '.qa',
      line: [
        'Got a question? Open one.',
        'I wondered that too.',
        'Open one. They don’t bite.',
        (s) => { const q = words(s.el, '.qa__q'); return q && q.length <= 24 && { say: `“${q}” I asked that one too.`, mood: 'fond' }; },
      ],
    },
    { key: 'kite', sel: '.faq__list > .qa:last-of-type', at: 0.65, look: below, line: ['Your kite’s waiting at the end.', 'Nearly there. Your kite’s next.'] },
    {
      key: 'showcase', sel: '.orb', look: '.orb',
      line: ['Go on, turn that ring.', 'No photo shoot needed. Look.', { say: 'This one’s my favourite trick.', mood: 'fond' }, 'Spin it. I’ll get dizzy for you.'],
    },
    // The closing scene follows the booking (since 2026-11-17), so the ask for a name waits for the booking's last line.
    { key: 'name', sel: '.book-sec__or', at: 0.6, look: below, line: ['Got your brand’s name ready?', 'Type your brand. Watch it fly.', { say: 'This is my favourite part.', mood: 'fond' }] },
    // A film's own page: the films under it.
    {
      key: 'more', sel: '.watch__more', at: 0.7, look: '.watch__more .wcard',
      line: [
        () => { const n = document.querySelectorAll('.watch__more .wcard').length; return n > 1 && `${cap(inWords(n))} more films. Pick one.`; },
        'Not done yet? Pick another.',
      ],
    },
  ];
  const SPIN = {
    key: 'spin', look: nearSlab,
    line: [
      'Psst. Give it a spin.',
      'Grab one. Drag it round.',
      'They never stop. Neither do I.',
      (s) => (s.fine ? { say: 'Rest on one. It comes to say hi.', mood: 'fond' } : null), // the pointer brings a film forward
    ],
  };
  const AGAIN = { key: 'again', look: nearSlab, line: ['Back for another spin?', { say: 'Missed me?', mood: 'fond' }, { say: 'Round and round. I love this bit.', mood: 'fond' }] };
  const FAST = (dir) => ({ key: 'fast', look: () => [innerWidth / 2, dir > 0 ? innerHeight * 1.5 : -innerHeight * 0.5], line: ['Whoa. Wait for me!', 'Hey, slow down!', 'My little feet can’t keep up!'] });
  const IDLE = { key: 'idle', line: ['Take your time. I’ll wait.', 'No rush. I’m right here.', { say: 'I’ll just sit here. Being square.', mood: 'fond' }] };
  // ----- The other pages (the designer, 2026-11-27: "talks on every page"), kept few on purpose: the designer had found him talking
  // too much. The Work page: a line 2.4s in near the top, and one after the first filter pressed. A film's
  // own page: one under the film as the films below come up, and one when the film ends (in the player too, on any
  // page). Each once a session, like the home page's. Counts are said in words, from the page.
  const ONES = 'no one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
  const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty'];
  function inWords(n) { return n < 20 ? ONES[n] : n < 60 ? `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${ONES[n % 10]}` : ''}` : String(n); }
  function cap(s) { return s[0].toUpperCase() + s.slice(1); }
  const WORK = {
    key: 'work', look: '.filters',
    line: [
      // (The page's lead already says a film plays right here, so Frame doesn't.)
      () => { const n = document.getElementById('saas-films')?.closest('[data-wsec]')?.querySelectorAll('.wcard').length; return n > 1 && { say: `${cap(inWords(n))} SaaS films, up top.`, look: '#saas-films' }; },
      'Pick a kind up top, or just scroll.',
    ],
  };
  const FILTERED = (n) => ({ key: 'filter', look: '.wcard:not([hidden]) .wcard__frame', line: n === 1 ? ['Just the one. Press play.'] : [`${cap(inWords(n))} films. Pick one.`, `${cap(inWords(n))} of them. Press play on one.`] });
  // A film played to its end: eyes on the page's Book a call (the player's, in the player).
  const ENDED = (cta, host) => ({ key: 'ended', in: host, look: () => cta, line: ['Want one like this? Book a call.', 'Your brand next? Book a call.'] });
  // A visit back (memory(), above): the first line of the visit, in place of the page's opening line, with a wave.
  const BACK = () => {
    const f = memory().last();
    return { key: 'back', line: f ? [{ say: `Welcome back! Last time: ${f.title}.`, mood: 'hello' }] : [{ say: 'Welcome back!', mood: 'hello' }, { say: 'Hi again!', mood: 'hello' }] };
  };
  const GAP = 3500;
  // ----- Saying a line: the home page's lines below, and help on hover, on every page -----
  // How long a line stays up once its last word is out (the designer, 2026-11-27: "give the viewer time to read it"): 2.4s plus
  // 40ms a letter, so "Feeling nauseous? It’ll reduce the motion." holds 4.1s (it held 2.2s whatever its length). Under
  // reduced motion the whole line shows at once, so it holds 3s plus 50ms a letter.
  const hold = (text, whole) => (whole ? 3000 + 50 * text.length : 2400 + 40 * text.length);
  let talking = null, sayT = 0, lastEnd = -1e9, afterLine = () => {};
  // The subject of sentence k: a function's answer, or of the elements matching a selector, the k-th nearest the
  // middle of the window (the farthest there is, when there are fewer).
  const subject = (look, k) => {
    if (!look) return null;
    if (typeof look === 'function') return look();
    const near = [];
    for (const el of document.querySelectorAll(look)) {
      const r = el.getBoundingClientRect();
      if (r.width || r.height) near.push([Math.hypot(r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2), el]);
    }
    near.sort((a, b) => a[0] - b[0]);
    return near.length ? near[Math.min(k, near.length - 1)][1] : null;
  };
  const end = (v) => {
    clearTimeout(sayT);
    v.box.classList.remove('is-saying');
    v.end();
    talking = null;
    lastEnd = performance.now();
    afterLine();
  };
  const talk = (v, { say: text, look, mood }) => {
    talking = v;
    const box = document.createElement('span');
    box.className = 'say__box';
    const words = text.split(' ').map((w) => { const s = document.createElement('span'); s.className = 'say__w'; s.textContent = w; return s; });
    words.forEach((w, i) => { if (i) box.append(' '); box.append(w); });
    v.box.replaceChildren(box);
    v.box.classList.remove('is-whole');
    const whole = still();
    // The box shows up to the end of word i (clip-path); a line that wraps shows its whole box from the start.
    const oneLine = words[words.length - 1].offsetTop === words[0].offsetTop;
    const cut = (i) => (whole || !oneLine || i >= words.length - 1 ? 0 : Math.max(0, box.clientWidth - (words[i].offsetLeft + words[i].offsetWidth) - 12));
    const setCut = (px) => box.style.setProperty('--say-r', `${px.toFixed(1)}px`);
    box.classList.add('is-fresh'); // it opens on the first word, without growing into it
    setCut(cut(0));
    void box.offsetWidth;
    box.classList.remove('is-fresh');
    let k = 0; // the sentence Frame is on
    v.start(subject(look, 0), mood);
    const close = () => {
      v.box.classList.add('is-whole');
      sayT = setTimeout(() => end(v), hold(text, whole));
    };
    if (whole) { words.forEach((w) => w.classList.add('is-on')); v.box.classList.add('is-saying'); close(); return; }
    let i = 0;
    const next = () => {
      words[i].classList.add('is-on');
      setCut(cut(i));
      v.beat();
      if (i >= words.length - 1) { close(); return; }
      const w = words[i].textContent, ms = 150 + 14 * w.length;
      i += 1;
      if (!/[.?!]$/.test(w)) { sayT = setTimeout(next, ms); return; }
      k += 1; // a sentence ends: its eyes move on 260ms before the next word
      sayT = setTimeout(() => { if (look) v.see(subject(look, k)); sayT = setTimeout(next, 260); }, ms + 480 - 260);
    };
    sayT = setTimeout(() => { v.box.classList.add('is-saying'); next(); }, look ? 200 : 120);
  };
  const hush = () => { if (talking) end(talking); };
  // A press, Escape, a dialog or Frame's questions opening, or Pause motion cuts a line short.
  onMotion(() => { if (paused()) hush(); });
  addEventListener('pointerdown', hush, { passive: true });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hush(); });
  document.addEventListener('ask:open', hush);

  // ----- Help on hover (the designer, 2026-11-27: "when someone hovers over the pause icon the mascot will say ..."): rest the
  // arrow on a control with data-help and Frame says what it is for, on any page; 300ms in, once a page view for each
  // control. It cuts short a line Frame is in the middle of. Beside the cursor only (a touch screen has no resting
  // arrow); Pause motion takes Frame away, and with it the help. data-help can sit on a group (the Work page's
  // filters, the player's two arrows): the whole group then gets one line a page view. Inside an open dialog only the
  // dialog's own controls get help (the player's arrows); Frame goes into the dialog with the arrow (startBuddy).
  // Help is for a mouse, so it only ever says what a visitor can afford to miss.
  const helped = new WeakSet();
  let helpT = 0;
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(helpT);
    const t = e.target.closest?.('[data-help]');
    if (!t || helped.has(t)) return;
    helpT = setTimeout(() => {
      const v = buddyVoice, dlg = document.querySelector('dialog[open]');
      if (!v || paused() || !t.matches(':hover') || (dlg && !dlg.contains(t)) || html.classList.contains('has-ask')) return;
      hush();
      if (!v.free()) return;
      helped.add(t);
      talk(v, { say: t.dataset.help, look: () => t });
    }, 300);
  });
  // A control pressed before its help came needs none: no help for it this page view.
  addEventListener('pointerdown', (e) => {
    clearTimeout(helpT);
    const t = e.target.closest?.('[data-help]');
    if (t) helped.add(t);
  }, { passive: true });

  // The last film played, remembered for the next visit (memory(), above): pressed play on a film's own page, or in
  // the player, which shows the film's own page in the address bar while it is open.
  document.addEventListener('play', (e) => {
    const v = e.target;
    if (!v.matches?.('.watch__video, dialog.player video')) return;
    const path = location.pathname.match(/^\/work\/([\w-]+)\/$/)?.[1];
    const title = words(document.querySelector(v.closest('dialog') ? '[data-p-title]' : '.watch__title'));
    if (path && title) memory().watched(path, title);
  }, true);

  const home = !!document.querySelector('[data-hero]');
  const workPage = !!document.querySelector('[data-filter]');
  const filmVideo = document.querySelector('.watch__video');
  if (home || workPage || filmVideo) {
    const KEY = 'kite-lines';
    let said = new Set();
    try { said = new Set(JSON.parse(sessionStorage.getItem(KEY) || '[]')); } catch { /* private window: once a page view */ }
    const parts = LINES.map((l) => ({ ...l, el: document.querySelector(l.sel) })).filter((p) => p.el);
    // In page order, whatever the order of LINES: the walk that finds the line due stops at the first part not yet due.
    parts.sort((a, b) => (a.el === b.el ? 0 : a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    let cur = null, curAt = 0, lastY = scrollY, down = false, raf = 0, wait = 0;
    let gooAt = -1e9, triedFrom = 0;
    // A part reached while a line was up gets its own once its gap has passed.
    afterLine = () => { clearTimeout(wait); wait = setTimeout(check, 1220); };

    // One of a part's lines, with what it looks at and how. Lines heard on a recent visit wait their turn: the ones
    // said are remembered per part (localStorage kite-heard), the others come first, and once all of a part's lines
    // have been heard its memory starts again, keeping only the last, so no line comes twice running.
    const HEARD = 'kite-heard';
    let heard = {};
    try { heard = JSON.parse(localStorage.getItem(HEARD) || '{}') || {}; } catch { /* private window: no memory between visits */ }
    // A part's lines as they would be now, for the subject on screen (a line that doesn't fit it is left out).
    const linesNow = (p) => {
      const el = subject(p.look, 0);
      const s = { el: el instanceof Element ? el : null, said, fine: finePointer.matches };
      return [].concat(p.line).map((l, i) => {
        const v = typeof l === 'function' ? l(s) : l;
        if (!v) return null;
        const o = typeof v === 'string' ? { say: v } : { ...v };
        // A line about the subject on screen keeps its eyes on that subject; any other looks where its part does.
        if (!('look' in o)) o.look = typeof l === 'function' && s.el ? () => s.el : p.look;
        return { i, ...o };
      }).filter(Boolean);
    };
    // For the site's checks (scripts/check-cue.mjs): what each part could say now, with each line's place in its part
    // (i). Reads only; says and remembers nothing.
    window.__lines = { ready: (key) => linesNow([...LINES, SPIN, AGAIN, FAST(1), IDLE, WORK, FILTERED(2), ENDED(null), BACK()].find((p) => p.key === key)).map(({ i, say, mood }) => ({ i, say, mood })) };
    // One favourite a page view (the designer, 2026-11-27: "the mascot is saying too much about its favourite stuff in one
    // load"): once Frame has named a favourite, every other part says one of its other lines (each part has some).
    const FAV = /favourite/i;
    let favSaid = false;
    const pick = (p) => {
      let ready = linesNow(p);
      if (favSaid) { const plain = ready.filter((o) => !FAV.test(o.say)); if (plain.length) ready = plain; }
      let was = heard[p.key] || [];
      let fresh = ready.filter((o) => !was.includes(o.i));
      if (!fresh.length) { was = was.slice(-1); fresh = ready.filter((o) => !was.includes(o.i)); }
      const o = any(fresh.length ? fresh : ready);
      if (FAV.test(o.say)) favSaid = true;
      heard[p.key] = [...was.filter((i) => i !== o.i), o.i];
      try { localStorage.setItem(HEARD, JSON.stringify(heard)); } catch { /* private window */ }
      return o;
    };
    // Says p's line now if Frame is free to; true when it has started. With a dialog open only a line of that dialog
    // (p.in) is said, by the Frame beside the cursor once it has gone into the dialog with the arrow (the pill's is
    // under it).
    const sayNow = (p) => {
      const v = html.classList.contains('has-buddy') ? buddyVoice : pillVoice;
      const dlg = document.querySelector('dialog[open]');
      if (talking || paused() || said.has(p.key) || !v?.free() || html.classList.contains('has-ask')) return false;
      if (dlg && !(p.in && dlg.matches(p.in) && dlg.contains(v.box))) return false;
      if (!dlg && p.in) return false;
      said.add(p.key);
      try { sessionStorage.setItem(KEY, JSON.stringify([...said])); } catch { /* private window */ }
      talk(v, pick(p));
      return true;
    };
    const check = () => {
      raf = 0;
      const dy = scrollY - lastY;
      lastY = scrollY;
      if (dy) down = dy > 0;
      clearTimeout(wait);
      if (!down || talking || paused()) return;
      let due = null;
      for (const p of parts) { if (p.el.getBoundingClientRect().top < innerHeight * (p.at || 0.75)) due = p; else break; }
      const now = performance.now();
      if (due !== cur) { cur = due; curAt = now; triedFrom = 0; }
      if (!due || said.has(due.key)) return;
      if (document.querySelector('.goo.is-on')) gooAt = now; // the menu is moving
      const left = Math.max(curAt + 400, lastEnd + (due.gap ?? GAP), gooAt + 500) - now;
      if (left > 0) { wait = setTimeout(check, Math.min(left, 300) + 20); return; }
      if (sayNow(due)) return;
      if (!triedFrom) triedFrom = now;
      if (now - triedFrom < 4000) wait = setTimeout(check, 300);
    };
    // A line for something the visitor did: tried now, then every 300ms while ok() holds, up to `tries` times.
    const react = (p, ok = () => true, tries = 14) => {
      const go = () => {
        if (said.has(p.key) || !ok()) return;
        const now = performance.now();
        if (document.querySelector('.goo.is-on')) gooAt = now;
        if (now >= lastEnd + GAP && now >= gooAt + 500 && sayNow(p)) return;
        if (--tries > 0) setTimeout(go, 300);
      };
      go();
    };
    const atTop = () => scrollY < innerHeight * 0.25;
    // A visit back opens with its welcome instead of the page's own first line (once a session, like every line).
    const first = (line) => (memory().back && !said.has('back') ? BACK() : line);
    // The opening: 3.5s after the band settles, with the page still at the top.
    const ringEl = document.querySelector('[data-ring]');
    const spin = () => setTimeout(() => react(first(SPIN), atTop, 40), 3500);
    if (home && ringEl) { if (window.__ring?.state.settled) spin(); else ringEl.addEventListener('ring:settle', spin, { once: true }); }
    // The Work page: 2.4s in, or as soon as Frame is on screen after that within the first screen and a half (on a
    // phone the pill only comes up once the page scrolls), for 12s; then once, 700ms after a filter (its films have
    // moved by then).
    const nearTop = () => scrollY < innerHeight * 1.5;
    if (workPage) {
      setTimeout(() => react(first(WORK), nearTop, 40), 2400);
      document.addEventListener('click', (e) => {
        const b = e.target.closest?.('[data-filter]');
        if (!b || b.dataset.filter === 'all' || said.has('filter')) return;
        setTimeout(() => react(FILTERED(document.querySelectorAll('.wgrid > .wcard:not([hidden])').length)), 700);
      });
    }
    // A film's own page: a visit back is welcomed 1.8s in (or once Frame is on screen, as on the Work page). The
    // film's end (its last frame, or data-end where the picture stops before the sound; watch.js pauses it there), out
    // of full screen.
    if (filmVideo) {
      if (memory().back) setTimeout(() => react(BACK(), nearTop, 40), 1800);
      const cta = document.querySelector('.watch__cta .btn');
      const endAt = Number(filmVideo.dataset.end) || 0;
      const ended = () => react(ENDED(cta), () => filmVideo.paused && !document.fullscreenElement);
      filmVideo.addEventListener('ended', ended);
      if (endAt) filmVideo.addEventListener('pause', () => { if (filmVideo.currentTime >= endAt - 0.1) ended(); });
    }
    // The player's end card (player.js shows it when a film ends), on any page with the player.
    const pEnd = document.querySelector('dialog.player [data-p-end]');
    if (pEnd) {
      new MutationObserver(() => {
        if (pEnd.hidden) return;
        react(ENDED(document.querySelector('[data-p-write]'), 'dialog.player'), () => !pEnd.hidden);
      }).observe(pEnd, { attributes: true, attributeFilter: ['hidden'] });
    }
    // Idle: 20s past the opening without a scroll, press, key or pointer move (the home page).
    let idleT = 0;
    const idle = () => {
      clearTimeout(idleT);
      if (home && !said.has('idle')) idleT = setTimeout(() => react(IDLE, () => !document.hidden && scrollY > innerHeight), 20000);
    };
    // Fast: over 4px a millisecond across 150ms or more (a jump is one event, so it never counts); said once the page
    // has stopped for 300ms. Back at the top from two screens down. The home page only.
    let vT = 0, vY = scrollY, fast = 0, stopT = 0, deep = false;
    addEventListener('scroll', () => {
      if (!raf) raf = requestAnimationFrame(check);
      if (!home) return;
      const now = performance.now();
      if (now - vT > 400) { vT = now; vY = scrollY; } else if (now - vT >= 150) {
        const v = (scrollY - vY) / (now - vT);
        if (Math.abs(v) > 4) fast = Math.sign(v);
        vT = now; vY = scrollY;
      }
      clearTimeout(stopT);
      stopT = setTimeout(() => { if (fast) { const dir = fast; fast = 0; react(FAST(dir)); } }, 300);
      if (scrollY > innerHeight * 2) deep = true;
      else if (deep && atTop()) { deep = false; react(AGAIN, () => scrollY < innerHeight * 0.5); }
      idle();
    }, { passive: true });
    addEventListener('pointermove', idle, { passive: true });
    addEventListener('keydown', idle);
    idle();
    onMotion(() => { if (paused()) hush(); });
    addEventListener('pointerdown', () => { hush(); idle(); }, { passive: true });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') hush(); });
    new MutationObserver(() => { if (document.querySelector('dialog[open]')) hush(); })
      .observe(document.body, { attributes: true, attributeFilter: ['open'], subtree: true });
  }

  // ----- The 404 page: lost, one handle dropped. Its eyes follow the pointer, and every 4 seconds it glances away -----
  const lost = document.querySelector('[data-frame="lost"]');
  if (lost) {
    const m = new Mascot(lost, { viewBox: '-110 -110 220 210', rest: 'lost', still });
    const follows = () => !still() && finePointer.matches;
    m.setFollow(follows());
    addEventListener('pointermove', (e) => { if (m.follow && e.pointerType === 'mouse') aim(m, lost, e); }, { passive: true });
    const glance = () => setTimeout(() => {
      if (!still() && !document.hidden && m.name === 'lost') {
        m.setFollow(false);
        m.go('glance', 520, { curve: easeOut }).then(() => setTimeout(() => {
          if (m.name === 'glance') m.go('lost', 520).then(() => m.setFollow(follows()));
        }, 1200));
      }
      glance();
    }, 4000);
    glance();
    blinker(m, () => m.name === 'lost' || m.name === 'glance');
    onMotion(() => { m.setFollow(follows()); if (still()) m.go('lost'); });
  }

  return api;
}
