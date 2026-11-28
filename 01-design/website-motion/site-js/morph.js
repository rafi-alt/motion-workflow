// The menu that moves, the Vault way (the designer, 2026-11-10, of Vault's NFC receive: "I like the fluidity of the
// animation and how smoothly you have executed with the graphs so do something similar"). The header's capsule of
// links and the pill at the foot of the screen are one drop of plum.
//
//   Scrolled down: the links fade; the capsule draws in on itself like a liquid thread, its two ends swelling as they
//   run in and the stretch between them thinning, into a ball that is still settling when a drop pulls out of it; the
//   menu's two bars appear inside the ball and ride the drop down; the neck between them thins and breaks into
//   droplets that chase the drop; the drop falls, stretched by its speed, and hits the foot of the screen (one ring
//   goes out); it flattens first and then spreads sideways into the pill (Y leads, X follows, as Vault's island
//   grows) while the bars slide to their place beside Menu; Frame and Menu fade in, and Frame and the bars squash.
//   Back at the top: Frame and Menu fade, the bars slide into the middle as the pill draws in, it crouches, rises
//   slowing into the top and spreads into the capsule, the bars shrink away and the links fade in.
//   Turned round at any point (the page scrolled back), the move runs the other way from where it is, carrying its
//   speed: a drop in the air slows and goes back; a capsule half drawn in opens up again.
//
// The plum is circles in one fixed layer under an SVG goo filter (blur 8, then alpha × 22 − 10), so circles near each
// other run together like liquid. The layer is there only while the plum moves; at rest the capsule and the pill are
// their own crisp CSS shapes, the same plum, and the goo shape matches them where it hands over. Every motion is a
// spring (response in seconds, damping ratio), Vault's set, stepped at 240Hz; the fall after the neck breaks is
// gravity. Transform and opacity only. Reduced motion and Pause motion: the two cross-fade in 160ms. Up to 900px the
// pill is there all the time (the header has no capsule there). Wherever the capsule can't be measured, the pill
// blooms in place. While one end is faded out its links are inert, so the keyboard never lands on them.

const DOWN_AT = 48; // px scrolled: past this the capsule drops
const UP_AT = 16; // under this it goes home; between the two it stays as it is
const D = 56; // the capsule's and the pill's height, and the drop's diameter
const R = D / 2;
const HZ = 240;
const NECK = [0.3, 0.55, 0.78]; // the neck's droplets, as shares of the way from the shape left behind to the drop
const SNAP = 90; // px from the shape left behind to the drop's centre: past this the neck breaks
const SAG = 116; // px: where the sag aims, so the drop is still moving when the neck breaks
const GRAV = 9000; // px/s²: the fall once the neck has broken
// Springs: [response in seconds, damping ratio].
const P = {
  gather: [0.4, 0.62], // the shape's ends pulled to the middle (the right a touch behind the left)
  gather2: [0.42, 0.62],
  pull: [0.6, 0.58], // Vault's pull: the drop sagging out while the neck holds
  rise: [0.56, 0.82], // up: slows into the top without going past it
  spread: [0.5, 0.5], // Vault's land: out to the new shape, about 16% past and back
  squash: [0.42, 0.45], // Vault's kick: the flatten as it lands
  fade: [0.16, 1],
  calm: [0.4, 1], // Vault's calm
  crouch: [0.18, 1],
};

const S = (x = 0) => ({ x, v: 0, t: x, r: 0.4, z: 1, wait: 0 });
const aim = (s, t, [r, z], wait = 0) => { s.t = t; s.r = r; s.z = z; s.wait = wait; };
const put = (s, x) => { s.x = x; s.t = x; s.v = 0; s.wait = 0; };
const step = (s, dt) => {
  if (s.wait > 0) { const w = Math.min(s.wait, dt); s.wait -= w; dt -= w; if (dt <= 0) return; }
  if (s.x === s.t && s.v === 0) return;
  const w = (2 * Math.PI) / s.r, n = Math.ceil(dt * HZ), h = dt / n;
  for (let i = 0; i < n; i++) { s.v += (-w * w * (s.x - s.t) - 2 * s.z * w * s.v) * h; s.x += s.v * h; }
};
const settled = (s, e = 0.003) => s.wait <= 0 && Math.abs(s.x - s.t) < e && Math.abs(s.v) < e * 30;
const fromEnd = (i, n) => Math.min(i, n - 1 - i); // 0 at either end
const tf = (x, y, sx, sy) => `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_EXIT = 'cubic-bezier(0.55, 0.055, 0.675, 0.19)';

export function initMorph({ capsule, pill, still, onLand = () => {} }) {
  const phone = matchMedia('(max-width: 900px)');
  const links = [...capsule.children];
  const kids = [...pill.children];
  const barsEl = pill.querySelector('.bars');

  // The goo layer: 16 circles for the capsule, 8 for the pill, the drop, the neck's three droplets; the ring; and the
  // menu's bars riding in the drop, outside the filter.
  const goo = document.createElement('div');
  goo.className = 'goo';
  goo.setAttribute('aria-hidden', 'true');
  goo.innerHTML = `<svg class="goo__defs" width="0" height="0" focusable="false"><filter id="kite-goo" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="8"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10"/></filter></svg><div class="goo__layer">${'<i></i>'.repeat(16 + 8 + 1 + NECK.length)}</div><i class="goo__ring"></i><span class="goo__rider"><i></i><i></i></span>`;
  document.body.append(goo);
  const layer = goo.querySelector('.goo__layer');
  const dots = [...layer.children];
  // A shape: its circles, how far out each half is (l and r: 1 spread to the shape, 0 drawn into a ball), its size,
  // and whether it is drawing in or spreading out (the ends swell more drawing in).
  const set = (els) => ({ el: els, l: S(1), r: S(1), s: S(0), off: els.map(() => 0), mode: 'in' });
  const spread = (s) => (s.l.x + s.r.x) / 2;
  const open = (s, wait) => { s.mode = 'out'; aim(s.l, 1, P.spread, wait); aim(s.r, 1, P.spread, wait + 0.012); };
  // It holds still for 90ms while the contents fade (to 14%), so no word ever sits past the shape's edge.
  const shut = (s) => { s.mode = 'in'; aim(s.l, 0, P.gather, 0.09); aim(s.r, 0, P.gather2, 0.105); };
  const A = set(dots.slice(0, 16)); // the capsule's shape
  const B = set(dots.slice(16, 24)); // the pill's
  const dropEl = dots[24];
  const nodeEls = dots.slice(25);
  const ring = goo.querySelector('.goo__ring');
  const rider = goo.querySelector('.goo__rider');

  let target = scrollY > DOWN_AT ? 'bottom' : 'top'; // where the plum should be
  let at = target; // where it is; in the air, where it's going
  let phase = 'rest'; // rest · gather · crouch · fly · spread · vanish
  let flight = 'sag'; // in the air: sag (the neck holding) · fall (gravity) · rise (a spring home)
  let from = at; // the end the drop left
  let G = null; // where things are, measured as a move starts
  let qSide = 0; // the end whose shape the flatten acts on: 1 the foot, −1 the top
  let snapped = false;
  let told = false; // onLand called for this landing
  // The landing carries on inside the pill: the logo's dot and the word Menu take the hit and ring down with the plum
  // (the designer, 2026-11-22: "when this part drops make the round object react to the wiggle and the ... text too"). Each
  // follows a struck spring, a sine dying away: RING swings a second, down to a third every DIE seconds, so it peaks
  // 66 ms in at 0.64 of its size, swings back past rest once (0.25 the other way at 220 ms) and is still by 600 ms.
  // The dot, standing on its foot, squashes 18% and sinks 2.4px at the deepest; Menu, 70 ms behind it, 5% and 1.7px.
  // Transform only, on the compositor; none under Pause or reduced motion. The names start with "land" for the stills.
  const RING = 3.2, DIE = 0.16, LAST = 600;
  const dot = pill.querySelector('.pill__mark .mark circle'), word = pill.querySelector('.pill__menu > span:last-child');
  const strike = (el, name, squash, sink, delay) => {
    if (!el?.animate) return;
    const frames = [];
    for (let i = 0; i <= 36; i++) {
      const t = (i / 36) * LAST / 1000, w = i === 36 ? 0 : Math.exp(-t / DIE) * Math.sin(2 * Math.PI * RING * t);
      frames.push({ transform: `translateY(${(sink * w).toFixed(2)}px) scale(${(1 + squash * w).toFixed(4)}, ${(1 - squash * w).toFixed(4)})` });
    }
    el.animate(frames, { duration: LAST, delay, easing: 'linear', id: name }); // the curve is in the 37 frames
  };
  const wobble = () => {
    if (still() || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    strike(dot, 'land-dot', 0.28, 9.2, 0); // in the logo's own units: 64 of them are 26px, so 9.2 is 3.7px, 2.4px at the peak
    strike(word, 'land-word', 0.08, 2.6, 70);
  };
  let chaseY = 0; // where the neck's droplets head once it has broken
  const p = S(0); // the drop's way: 0 the capsule's middle, 1 the pill's
  const q = S(0); // flatten: + wider and shorter, − narrower and taller; held to the side it touches
  const cTop = S(at === 'top' ? 1 : 0); // the links' opacity
  const cBot = S(at === 'bottom' ? 1 : 0); // Frame and Menu's
  const nodes = NECK.map(() => ({ y: 0, s: 0 }));
  const born = performance.now();
  const shapeAt = (end) => (end === 'top' ? A : B);
  const other = (end) => (end === 'top' ? 'bottom' : 'top');

  // ---------- Where things are ----------
  const measure = () => {
    const c = capsule.getBoundingClientRect(), b = pill.getBoundingClientRect();
    if (!(b.width > 0 && b.height > 0)) return null;
    const top = c.width > 0 && c.height > 0 ? { x: c.left + c.width / 2, y: c.top + c.height / 2, w: c.width } : null;
    const bottom = { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width };
    const w = Math.ceil(Math.max(top ? top.w : 0, bottom.w) * 1.25 + 120);
    const x0 = Math.round(bottom.x - w / 2);
    layer.style.setProperty('--goo-x', `${x0}px`);
    layer.style.setProperty('--goo-w', `${w}px`);
    // Circles spaced evenly along each shape, end to end, so together (and run together) they are its outline.
    const off = (h, n) => Array.from({ length: n }, (_, i) => (h ? (h.w / 2 - R) * ((2 * i) / (n - 1) - 1) : 0));
    A.off = off(top, A.el.length);
    B.off = off(bottom, B.el.length);
    // The menu's bars in the pill, where the rider hands over to them.
    const bb = barsEl?.getBoundingClientRect();
    const bars = bb && bb.width > 0 ? { x: bb.left + bb.width / 2, y: bb.top + bb.height / 2 } : { x: bottom.x, y: bottom.y };
    return { top, bottom, bars, x0, y0: top ? top.y : bottom.y, y1: bottom.y };
  };
  const yOf = (k) => G.y0 + (G.y1 - G.y0) * k;
  const xOf = (k) => (G.top ? G.top.x + (G.bottom.x - G.top.x) * k : G.bottom.x);

  // ---------- At rest: the CSS shapes; moving: the goo, with the capsule's and the pill's contents over it ----------
  const restAt = (end) => {
    phase = 'rest';
    at = end;
    capsule.classList.toggle('is-gone', end === 'bottom');
    capsule.classList.remove('is-goo');
    pill.classList.toggle('is-shown', end === 'bottom');
    pill.classList.remove('is-goo');
    goo.classList.remove('is-on');
    links.forEach((el) => el.style.removeProperty('opacity'));
    kids.forEach((el) => el.style.removeProperty('opacity'));
    put(cTop, end === 'top' ? 1 : 0);
    put(cBot, end === 'bottom' ? 1 : 0);
    // At rest the hidden end is hidden by CSS; inert is only for the move.
    if (capsule.inert) capsule.inert = false;
    if (pill.inert) pill.inert = false;
    riding = false; rs = 0; squashT = 0;
    rider.style.transform = 'scale(0)';
  };
  // The rider: whether it rides this move, its scale, and the time left in its landing squash (s).
  let riding = false, rs = 0, squashT = 0;
  restAt(at);

  const fade = (end) => {
    const inn = end === 'bottom' ? pill : capsule, out = end === 'bottom' ? capsule : pill;
    restAt(end);
    inn.animate([{ visibility: 'visible', opacity: 0 }, { visibility: 'visible', opacity: 1 }], { duration: 160, easing: EASE_OUT });
    out.animate([{ visibility: 'visible', opacity: 1 }, { visibility: 'visible', opacity: 0 }], { duration: 160, easing: EASE_EXIT });
  };

  const begin = () => {
    G = measure();
    if (!G || pill.classList.contains('is-aside') || phone.matches) { restAt(target); return false; }
    const s = shapeAt(at);
    put(s.l, 1);
    put(s.r, 1);
    put(s.s, at === 'top' && !G.top ? 0 : 1); // no capsule at this width: nothing to draw up there
    put(shapeAt(other(at)).s, 0);
    put(q, 0);
    qSide = 0;
    nodes.forEach((n) => (n.s = 0));
    capsule.classList.remove('is-gone');
    capsule.classList.add('is-goo');
    pill.classList.add('is-shown', 'is-goo');
    goo.classList.add('is-on');
    riding = !!G.top; // no capsule at this width: the pill blooms in place, nothing rides
    return true;
  };

  // ---------- The beats ----------
  const gather = () => { phase = 'gather'; shut(shapeAt(at)); };
  const reopen = () => { phase = 'spread'; open(shapeAt(at), 0); aim(q, 0, P.calm); };
  const crouch = () => { phase = 'crouch'; qSide = 1; aim(q, 0.16, P.crouch); };
  const launch = () => {
    from = at;
    at = other(from);
    phase = 'fly';
    snapped = false;
    put(p, from === 'top' ? 0 : 1);
    nodes.forEach((n) => { n.y = yOf(p.x); n.s = 0; });
    if (from === 'top') { flight = 'sag'; aim(p, SAG / (G.y1 - G.y0), P.pull); }
    else { flight = 'rise'; aim(p, -0.08, P.rise); aim(q, 0, P.calm); }
  };
  const turn = () => {
    at = target;
    if (at === 'top') { flight = 'rise'; aim(p, -0.08, P.rise); } else flight = 'fall';
  };
  const land = (end, k, speed) => {
    phase = 'spread';
    at = end;
    told = false;
    const s = shapeAt(end);
    put(p, end === 'bottom' ? 1 : 0);
    put(s.l, 0);
    put(s.r, 0);
    put(s.s, 1);
    // The shape takes over from the drop as tall as the drop was stretched, then flattens with the speed it came in
    // at (Y leads) and spreads 50ms later (X follows).
    qSide = end === 'bottom' ? 1 : -1;
    put(q, -(k - 1));
    q.v = Math.min(9, (speed / D) * (end === 'bottom' ? 0.1 : 0.05));
    aim(q, 0, P.squash);
    open(s, 0.05);
    chaseY = yOf(p.x);
    if (end === 'bottom') ripple();
  };
  // Where the header has no capsule (761-900px) the pill blooms where it stands, and goes back into nothing.
  const bloom = () => {
    phase = 'spread';
    at = 'bottom';
    from = 'bottom';
    told = false;
    qSide = 0;
    if (B.s.x < 0.01) { put(B.l, 0); put(B.r, 0); }
    aim(B.s, 1, P.spread);
    open(B, 0.04);
  };
  const vanish = () => { phase = 'vanish'; at = 'top'; aim(B.s, 0, P.calm); };

  // One ring goes out where the drop lands: from the drop's own size (a third of the ring's) to three drops wide.
  const ripple = () => {
    const { x, y } = G.bottom;
    ring.animate([
      { transform: `translate(${x}px, ${y}px) scale(0.33)`, opacity: 0.6 },
      { transform: `translate(${x}px, ${y}px) scale(1)`, opacity: 0 },
    ], { duration: 520, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  };

  // ---------- In the air ----------
  const fly = (dt) => {
    const dist = G.y1 - G.y0;
    if (flight === 'fall') { p.v += (GRAV / dist) * dt; p.x += p.v * dt; } else step(p, dt);
    const y = yOf(p.x), speed = Math.abs(p.v) * dist;
    const k = 1 + 0.4 * Math.min(1, speed / 4000);
    // The neck, from the shape the drop left: droplets along the way, thinner as it lengthens, and the shape left
    // behind shrinking as the drop takes its plum. Past SNAP it breaks: the shape left behind goes, and the droplets
    // chase the drop, shrinking.
    const oy = from === 'top' ? G.y0 : G.y1;
    const o = shapeAt(from);
    const d = Math.abs(y - oy);
    if (!snapped) {
      const t = Math.min(1, d / SNAP);
      put(o.s, 1 - 0.42 * t);
      nodes.forEach((n, j) => { n.y = oy + (y - oy) * NECK[j]; n.s = (0.62 - 0.34 * t) * (0.8 + 0.4 * NECK[j]); });
      if (d > SNAP) { snapped = true; aim(o.s, 0, P.calm); if (flight === 'sag') flight = 'fall'; }
    }
    chaseY = y;
    if (at === 'bottom' && p.v > 0 && y + R * k >= G.y1 + R) land('bottom', k, speed);
    else if (at === 'top' && p.v < 0 && y - R * k <= G.y0 - R) land('top', k, speed);
    return k;
  };
  const chase = (dt) => {
    if (!snapped && phase !== 'fly') { nodes.forEach((n) => (n.s = 0)); return; }
    const f = 1 - Math.exp(-dt * 9), fs = Math.exp(-dt * 8);
    nodes.forEach((n) => { n.y += (chaseY - n.y) * f; n.s *= fs; });
  };

  // ---------- Drawing ----------
  // Each half's circles sit evenly between the middle and its end. In transit the end circle swells with the plum it
  // gathers and the ones between thin, the way a thread of liquid draws in: bulbs at the ends, a waist between.
  const drawShape = (s, h, side) => {
    const sc = s.s.x, n = s.el.length;
    const [swell, thin] = s.mode === 'in' ? [0.26, 0.45] : [0.1, 0.06];
    s.el.forEach((el, i) => {
      if (!h || sc < 0.004) { el.style.transform = 'scale(0)'; return; }
      const g = s.off[i] < 0 ? s.l.x : s.r.x;
      const tr = Math.sin(Math.PI * Math.min(1, Math.max(0, g)));
      const e = fromEnd(i, n);
      const k = e === 0 ? 1 + swell * tr : e === 1 ? 1 + ((swell - thin) / 2) * tr : 1 - thin * tr;
      let sx = sc * k, sy = sc * k, y = h.y;
      if (qSide === side) { sx *= 1 + 0.6 * q.x; sy *= 1 - q.x; y += side * q.x * R * sc; }
      el.style.transform = tf(h.x - G.x0 + s.off[i] * g, y, sx, sy);
    });
  };
  // The menu's bars, riding in the plum: in the ball as it forms, in the drop as it falls (stretched with it), then
  // along the pill to their place beside Menu as it spreads, where they squash and hand over to the real bars. Going
  // up they leave their place as the pill draws in, ride up, and shrink away as the capsule spreads.
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const drawRider = (dt, k) => {
    let want = 0, x = 0, y = 0, sx = 1, sy = 1;
    if (riding) {
      if (phase === 'gather' && at === 'top') { want = spread(A) < 0.3 ? 1 : 0; x = G.top.x; y = G.y0; }
      else if ((phase === 'gather' || phase === 'spread') && at === 'bottom') {
        const t = clamp01(spread(B));
        x = lerp(G.bottom.x, G.bars.x, t); y = lerp(G.bottom.y, G.bars.y, t);
        want = phase === 'gather' ? (cBot.x < 0.5 ? 1 : 0) : 1;
        if (squashT > 0) {
          const u = 1 - squashT / 0.24, e = 1 - (1 - u) ** 3;
          sx = lerp(1.15, 1, e); sy = lerp(0.85, 1, e);
          squashT -= dt;
          if (squashT <= 0) { riding = false; want = 0; rs = 0; } // the real bars, now in full, take over
        }
      } else if (phase === 'crouch') { want = 1; x = G.bottom.x; y = G.y1 + q.x * R; sx = 1 + 0.6 * q.x; sy = 1 - q.x; }
      else if (phase === 'fly') { want = 1; x = xOf(p.x); y = yOf(p.x); sx = 1 - 0.6 * (k - 1); sy = k; }
    }
    // In over 140 ms, out over 120 ms.
    if (riding || rs > 0) rs += (want - rs) * (1 - Math.exp(-dt / (want > rs ? 0.047 : 0.04)));
    if (rs < 0.01) { rider.style.transform = 'scale(0)'; return; }
    rider.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${(rs * sx).toFixed(4)}, ${(rs * sy).toFixed(4)})`;
  };
  const draw = (k, dt) => {
    drawShape(A, G.top, -1);
    drawShape(B, G.bottom, 1);
    if (phase === 'fly') dropEl.style.transform = tf(xOf(p.x) - G.x0, yOf(p.x), 1 - 0.6 * (k - 1), k);
    else dropEl.style.transform = 'scale(0)';
    nodes.forEach((n, j) => { nodeEls[j].style.transform = n.s > 0.01 ? tf(xOf(p.x) - G.x0, n.y, n.s, n.s) : 'scale(0)'; });
    links.forEach((el) => (el.style.opacity = clamp01(cTop.x).toFixed(3)));
    kids.forEach((el) => (el.style.opacity = clamp01(cBot.x).toFixed(3)));
    // An end that has faded is out of the keyboard's way until it comes back.
    const offTop = cTop.x < 0.5, offBot = cBot.x < 0.5;
    if (capsule.inert !== offTop) capsule.inert = offTop;
    if (pill.inert !== offBot) pill.inert = offBot;
    drawRider(dt, k);
  };

  // ---------- One step ----------
  function tick(dt) {
    if (phase === 'rest') {
      if (target === at) return;
      if (still()) { fade(target); return; }
      if (performance.now() - born < 400) { restAt(target); return; } // the page opening below the top: just be there
      if (!begin()) return;
      if (at === 'top' && !G.top) bloom(); else gather();
    } else if (pill.classList.contains('is-aside') || phone.matches) { restAt(target); return; }

    // The page can scroll back at any point: each beat turns round from where it is.
    if (phase === 'gather' || phase === 'crouch') { if (target === at) reopen(); }
    else if (phase === 'spread') { if (target !== at) gather(); }
    else if (phase === 'vanish') { if (target !== at) bloom(); }
    else if (phase === 'fly' && target !== at) turn();

    for (const s of [A, B]) { step(s.l, dt); step(s.r, dt); step(s.s, dt); }
    step(q, dt);
    let k = 1;
    if (phase === 'fly') k = fly(dt);
    chase(dt);

    if (phase === 'gather') {
      if (spread(shapeAt(at)) < 0.12) { if (at === 'top') launch(); else if (G.top) crouch(); else vanish(); }
    } else if (phase === 'crouch') {
      if (q.x > 0.12) launch();
    } else if (phase === 'vanish') {
      if (B.s.x < 0.01) { restAt('top'); return; }
    }

    // The contents come back only once the shape is nearly out to its size, so they never sit on bare ground.
    aim(cTop, at === 'top' && phase === 'spread' && spread(A) > 0.85 ? 1 : 0, P.fade);
    aim(cBot, at === 'bottom' && phase === 'spread' && spread(B) > 0.85 ? 1 : 0, P.fade);
    step(cTop, dt);
    step(cBot, dt);
    // As Frame and Menu come in, Frame squashes and so do the bars that rode down.
    if (at === 'bottom' && phase === 'spread' && !told && cBot.x > 0.25) { told = true; onLand(); wobble(); if (riding) squashT = 0.24; }

    if (phase === 'spread') {
      const s = shapeAt(at);
      const done = settled(s.l, 0.004) && settled(s.r, 0.004) && settled(s.s) && settled(q, 0.004)
        && shapeAt(other(at)).s.x < 0.01 && nodes.every((n) => n.s < 0.01) && settled(at === 'top' ? cTop : cBot);
      if (done && !(riding && squashT > 0)) { restAt(at); return; }
    }
    draw(k, dt);
  }

  // ---------- The loop, and the scroll that drives it ----------
  let raf = 0, last = 0, manual = false;
  const loop = (now) => {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    tick(dt);
    if (phase !== 'rest' && !manual) raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf && !manual) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  // Keyboard focus in the one that would go keeps it where it is: hiding it would drop focus to the page. A link the
  // mouse pressed isn't :focus-visible, so a click on Services still lets the menu drop.
  const want = () => {
    const s = scrollY > DOWN_AT ? 'bottom' : scrollY < UP_AT ? 'top' : target;
    if (s === target) return target;
    return (target === 'bottom' ? pill : capsule).querySelector(':focus-visible') ? target : s;
  };
  const check = () => { const w = want(); if (w !== target) { target = w; kick(); } };
  let queued = false;
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; check(); });
  }, { passive: true });
  capsule.addEventListener('focusout', () => requestAnimationFrame(check));
  pill.addEventListener('focusout', () => requestAnimationFrame(check));

  return {
    // Pause motion while the plum moves: it is where it was going.
    motion: () => { if (still() && phase !== 'rest') restAt(target); },
    get state() { return { target, at, phase, flight, p: +p.x.toFixed(3), q: +q.x.toFixed(3), snapped, top: +cTop.x.toFixed(2), foot: +cBot.x.toFixed(2), a: +spread(A).toFixed(2), b: +spread(B).toFixed(2) }; },
    // For stills of the move: stop the loop and step it by hand.
    manual(on) { manual = !!on; if (manual && raf) { cancelAnimationFrame(raf); raf = 0; } if (!manual) kick(); },
    step(dt = 1 / 60) { tick(dt); },
  };
}
