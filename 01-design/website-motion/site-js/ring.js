// The ring: every film on a turning band, the first thing on the home page. Where the films stand and how the band
// moves are fragment.im's opening, measured from that page's 3D scene (the designer, 2026-11-10: "I want the carousel's
// placement look like the reference website a hundred percent ... and the videos should always play on the carousel
// simultaneously"). The films are thin cards in their own shape, playing as they are ("Follow the ratio of the
// original video"), turned in depth as that scene's slabs are, with Apple's continuous corners (later that day: "Make
// them properly dynamic in 3d ... when they load and hover the 3d space. add depth to the carousel").
//
// What was measured (the numbers below are that scene's own, in its units), and what this does with them:
// - Places round a circle of radius 1600. The circle turns about its axis at 2.75° a second, the films moving from the
//   right towards the top. The scene stands a thick square slab every 9°; here a film stands every 10° (36 places
//   round the circle, one every 6.7 s): turned, the films look narrower than the slabs, and at 10° they make the same
//   unbroken chain, each covering a quarter to a third of the next, its subject in view.
// - Each slab is turned like a blade. Its face, the side towards the camera, is 23° to 50° off the line of sight where
//   the band is in full view and up to 81° where it leaves at the top. A film lies in that face's plane, set upright
//   on the screen, its turn eased so it never passes 62° (a tanh, which leaves the small turns nearly as they are): it
//   still reads as a picture, and it turns as it travels, as the slabs do.
// - A camera with a 33.8° field of view (top to bottom) looks at it from one of three places, by the width of the
//   page, as that site's three layouts do: 1200px and wider, 810 to 1199px, narrower than 810px. The camera's view
//   fills the opening's height, so a narrower screen shows less of the sides. With a mouse, the camera leans a
//   little after the pointer: the most at the bottom right corner, 0.6° at most, reached in about 0.1 s.
// - On arrival the circle swings in: it starts 150° further round, turned 38° and pushed back, and settles over 5.9 s.
//   As it comes, each film opens from edge-on to its turn, those nearest the front first (1.2 s each, 70 ms later a
//   place further out).
// - Scrolling, the scene holds its band in place while the page goes up past it. Here the opening goes up with the
//   page, the band rising and turning towards the top of it over the first 800px (700px on the middle layout), so the
//   opening's words never pass over a playing film.
//
// Once it has swung in, the band turns on at 2.75° a second (1.5 until 22 Nov 2026), the same speed always, and never stops by itself (the designer,
// after round six went live: "after it appears, don't make it stop always keep it rotating in a linear motion").
//
// The focus (the designer, earlier: "the middle part should be the focus video and it should be on the top, and it will be
// bigger than the rest ... as it's placed on a 3d environment. Make it dynamic"): the band bulges towards the camera
// at the front place, mid-band. The film there comes 460 units nearer (about 1.3 times its neighbours across, and
// drawn over them) and turns two thirds of the way to face the camera; the bulge is a bell about half a place wide
// each way, so each film swells into the focus as it comes to the front and gives it up as it goes, the next one
// already coming forward. It comes nearer along the line it is seen on, so it grows where it stands and every film
// still travels at the band's own even pace.
//
// Depth: a film further away than the one at the front fades towards the night (by up to 40%, 900 units further), and
// so does a film further along the band from the focus (13% a place, up to the same 40%); each card's rim catches a
// light from above and fades with it; a film that comes forward casts a soft shadow on the films behind (the focus a
// little, a film under the pointer fully); and the dot bitmap behind the band (bits.js) moves a third as far as the
// band when the camera leans, so it reads as further back.
//
// Drawn with CSS 3D: the camera and the circle give each film its place and turn (one matrix3d), in front of a camera
// with the scene's lens. Each film has the area of a TILE-wide square, in its own shape (data-ar, width over height: a
// 16:9 film is wide, a 9:16 one tall), and stays a real button (the player opens on a press, as everywhere on the
// site). The 22 films take turns on the 36 places: each film stands at the place nearest the front whose turn is its
// own, so no film shows twice and a film changes places only out of sight. Every film on screen plays its loop at the
// same time; films off screen are paused. Nearer films are drawn over farther ones.
//
// It answers the hand as Apple TV's cards do, without stopping: a film the pointer rests on (150 ms) comes forward,
// turns square to the screen and leans a little after the pointer (6° at its edges), a soft light moving across it,
// while the band turns on beneath it. A drag takes the band from where it is when the hand starts to move (6px in);
// let go while moving and it runs on, easing back into its own turn (a 0.5 s time constant); let go after holding
// still and it simply turns on. The arrow keys bring the next film to the front, and the band holds while a film has
// the keyboard's focus. Reduced motion and Pause motion: the band stands still with the film nearest the front in the
// focus, without the swing, the opening, the scroll, the lean or the loops (each film shows its still); a drag or the
// arrow keys still turn it.

const DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;

let SLOT = 10 * DEG; // between two places (the scene's slabs stand 9° apart; see above)
const CRUISE = -2.75 * DEG; // the band's own turn, radians a second, as it swings in and always after (1.5 until 22 Nov 2026)
// A fling: its speed is the hand's over the last 100 ms before letting go (none when the hand rested 80 ms or more), up
// to MAX_FLING places a second, and it eases back into the band's own turn with a COAST time constant (seconds).
const FLING_FROM = 100, FLING_REST = 80, MAX_FLING = 8, COAST = 0.5;
// A film has the area of a square this wide, in the scene's units (its slabs are 400): a 16:9 film is 480 x 270, which
// is about 330px across at the front on a 1440 x 900 screen and 200px on a phone.
let TILE = 360;
let TURN = 1; // how much of its slab's turn a film takes
const TURN_MAX = 62 * DEG; // and the most it turns from facing the camera
const OPEN_FROM = 86 * DEG, OPEN_AT = 0.15, OPEN_STEP = 0.07, OPEN_FOR = 1.2; // the arrival's opening, in seconds
// The focus: how far nearer the film at the front comes, how much squarer it turns, and the bell's width (places).
let FOCUS = 460, FOCUS_FACE = 0.65, FOCUS_SPAN = 0.6;
const LIFT = 170; // how far a film under the pointer comes forward, in the scene's units
const TILT = 6 * DEG; // and how far it leans after the pointer, at its edges
const FOG = 0.4, FOG_RANGE = 900; // far films: the most they dim, and how much further than the front film that takes
let DIM = 0.13; // and how much more a film dims for each place it stands from the focus, up to the same FOG
const SHADE_FOCUS = 0.6; // the shadow the film in the focus casts on the films behind, against one under the pointer
const BACK = 0.35; // the bitmap behind moves this share of the band's move when the camera leans
// The corners: Apple's continuous curve (Figma's "corner smoothing" of 60% matches iOS), radius 32 in the scene's
// units, about 22px at the front on a 1440 x 900 screen and 13px on a phone.
const RADIUS = 32, SMOOTH = 0.6;
const PLACE = [0, 0, 1600]; // a place on the circle, before the circle turns it round
const BLADE = [1.93732, -0.40139]; // the scene's slab's turn there, about x and then y (it moves the slab's middle not)
const LENS = 1 / Math.tan(16.9 * DEG); // a 33.8° field of view, top to bottom
const CAM_TURN = [1.64061, 1.0821, -0.36652];
const INTRO_TURN = [0.0698, -0.6632, 0];
const PIVOT = 4.6888; // the scene's pivots sit this far along the axis; they cancel out once the swing is over
const SWING = 5.9; // seconds
// The three layouts. cam: where the camera stands. spin: the circle's extra turn, from and to, over the swing.
// from: where the swing starts. climb: how far the page scrolls while the band rises. rise: where the band ends up by
// then (a move, then a turn). lean: the camera's lean with the pointer at the right edge (x) and at the foot (y),
// a move then a turn. front: the place where a film is "at the front" (the largest slab wholly on screen).
const LAYOUTS = [
  {
    min: 1200, cam: [1718, -2193, -1343], spin: [0, -150 * DEG], from: [-296, -286, -450], climb: 800,
    rise: [-574.311, -189, 257, 0, -1.012, -0.559],
    lean: { x: [-30.47, -57.59, 18.1, -0.0106, -0.0149, 0.0115], y: [6.92, 10.87, 36.35, -0.0177, 0.0034, 0.0201] },
    front: -214 * DEG,
  },
  {
    min: 810, cam: [2128.53, -2388.75, -1358.23], spin: [150 * DEG, 0], from: [-296, -286, -450], climb: 700,
    rise: [-574.311, -189, 257, 0, -1.012, -0.559],
    lean: { x: [-30.95, -58.69, 18.45, -0.0089, -0.0123, 0.0096], y: [8.48, 13.33, 44.62, -0.0177, 0.0034, 0.0201] },
    front: -212 * DEG,
  },
  {
    min: 0, cam: [2781.7434, -2973.6753, -1434.669], spin: [150 * DEG, 0], from: [430, -1075, -83], climb: 800,
    rise: [-574.311, 562, 257, 0, -1.012, -0.559],
    lean: null,
    front: -232 * DEG,
  },
];

// The swing's two curves, fitted to the scene's own: the move and turn ease in and out; the extra turn starts at once.
const bezier = (x1, y1, x2, y2) => (x) => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  let t = x;
  for (let k = 0; k < 8; k++) {
    const xt = 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t ** 2 * x2 + t ** 3 - x;
    const dx = 3 * (1 - t) ** 2 * x1 + 6 * (1 - t) * t * (x2 - x1) + 3 * t ** 2 * (1 - x2);
    if (Math.abs(xt) < 1e-5 || !dx) break;
    t = clamp(t - xt / dx, 0, 1);
  }
  return 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t ** 2 * y2 + t ** 3;
};
const swingMove = bezier(0.655, 0.367, 0.53, 0.97);
const swingSpin = bezier(0, 0.068, 0.346, 1);
// The rise with the scroll: in and out, evenly.
const inOut = (u) => (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2);

// ----- 4 x 4 matrices, column by column (as matrix3d), in the scene's units: y up, the camera looking down -z -----
const mul = (a, b) => {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b0 + a[4 + r] * b1 + a[8 + r] * b2 + a[12 + r] * b3;
  }
  return o;
};
const move = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const turnX = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
const turnY = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
const turnZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
const turn = (x, y, z) => mul(mul(turnX(x), turnY(y)), turnZ(z)); // x, then y, then z (the scene's order)
const place = (p, r) => mul(move(p[0], p[1], p[2]), turn(r[0], r[1], r[2]));
// The inverse of a move and a turn: the world as the camera sees it.
const view = (m) => {
  const o = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1];
  o[12] = -(o[0] * m[12] + o[4] * m[13] + o[8] * m[14]);
  o[13] = -(o[1] * m[12] + o[5] * m[13] + o[9] * m[14]);
  o[14] = -(o[2] * m[12] + o[6] * m[13] + o[10] * m[14]);
  return o;
};
const BLADE_M = mul(move(...PLACE), mul(turnX(BLADE[0]), turnY(BLADE[1])));

// A w x h rectangle with Apple's continuous corners, as an SVG path: each corner eases out of its edges over
// (1 + smoothing) radii before a shorter arc, so the curvature grows from nothing instead of starting at once. This is
// Figma's construction ("Desperately seeking squircles", 2018), from which its corner smoothing comes.
export const squircle = (w, h, radius, smoothing) => {
  const budget = Math.min(w, h) / 2;
  const R = Math.min(radius, budget);
  const sm = Math.max(0, Math.min(smoothing, budget / R - 1));
  const p = Math.min((1 + sm) * R, budget);
  const arc = 90 * (1 - sm) * DEG; // the arc's own angle; the curves take the rest of the quarter turn
  const L = Math.sin(arc / 2) * R * Math.SQRT2; // the arc's chord, each way
  const half = (Math.PI / 2 - arc) / 2;
  const c = R * Math.tan(half / 2) * Math.cos(45 * sm * DEG);
  const d = c * Math.tan(45 * sm * DEG);
  const b = (p - L - c - d) / 3, a = 2 * b;
  const n = (x) => +x.toFixed(2);
  const [A, AB, ABC, C, D, LL, RR] = [a, a + b, a + b + c, c, d, L, R].map(n);
  return `M ${n(w - p)} 0 c ${A} 0 ${AB} 0 ${ABC} ${D} a ${RR} ${RR} 0 0 1 ${LL} ${LL} c ${D} ${C} ${D} ${n(b + c)} ${D} ${ABC}`
    + ` L ${n(w)} ${n(h - p)} c 0 ${A} 0 ${AB} ${-D} ${ABC} a ${RR} ${RR} 0 0 1 ${-LL} ${LL} c ${-C} ${D} ${-n(b + c)} ${D} ${-ABC} ${D}`
    + ` L ${n(p)} ${n(h)} c ${-A} 0 ${-AB} 0 ${-ABC} ${-D} a ${RR} ${RR} 0 0 1 ${-LL} ${-LL} c ${-D} ${-C} ${-D} ${-n(b + c)} ${-D} ${-ABC}`
    + ` L 0 ${n(p)} c 0 ${-A} 0 ${-AB} ${D} ${-ABC} a ${RR} ${RR} 0 0 1 ${LL} ${-LL} c ${C} ${-D} ${n(b + c)} ${-D} ${ABC} ${-D} Z`;
};

export function initRing(root, { still, onMotion, player, backdrop = null, light = null }) {
  const stage = root.querySelector('[data-ring-stage]');
  const tiles = [...stage.querySelectorAll('[data-ring-tile]')];
  const N = tiles.length;
  if (!N) return null;
  // Each card's parts: under it the shadow it casts when it comes forward; the face (clipped to the corners), over the
  // picture the dimming and the light; and the rim.
  const SVG = 'http://www.w3.org/2000/svg';
  const defs = document.createElementNS(SVG, 'svg');
  defs.setAttribute('class', 'ring__defs');
  defs.setAttribute('aria-hidden', 'true');
  defs.innerHTML = '<defs><linearGradient id="ring-rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="ring__rim-top"/><stop offset="0.45" class="ring__rim-mid"/><stop offset="1" class="ring__rim-foot"/></linearGradient></defs>';
  stage.prepend(defs);
  // The light moves only under a pointer that can rest on a film; a touch screen never shows it, so it gets none.
  const hoverable = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const parts = tiles.map((t) => {
    const face = t.querySelector('.ring__face');
    const fog = document.createElement('span'); fog.className = 'ring__fog';
    face.append(fog);
    let shine = null;
    if (hoverable) { shine = document.createElement('span'); shine.className = 'ring__shine'; face.append(shine); }
    const shade = document.createElement('span'); shade.className = 'ring__shade';
    face.before(shade);
    const rim = document.createElementNS(SVG, 'svg');
    rim.setAttribute('class', 'ring__rim');
    rim.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG, 'path');
    rim.append(path);
    face.after(rim);
    return { face, fog, shine, shade, rim, path };
  });
  // Each film's size in the scene: a TILE-wide square's area, in its film's shape; its corners follow.
  const size = tiles.map(() => [TILE, TILE]);
  const sizeTiles = () => tiles.forEach((t, i) => {
    const ar = +t.dataset.ar || 16 / 9, w = TILE * Math.sqrt(ar), h = TILE / Math.sqrt(ar);
    size[i] = [w, h];
    Object.assign(t.style, { width: `${w.toFixed(1)}px`, height: `${h.toFixed(1)}px`, margin: `${(-h / 2).toFixed(1)}px 0 0 ${(-w / 2).toFixed(1)}px` });
    const d = squircle(w, h, RADIUS, SMOOTH);
    parts[i].face.style.clipPath = `path('${d}')`;
    parts[i].path.setAttribute('d', d);
    parts[i].rim.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${h.toFixed(1)}`);
  });
  sizeTiles();

  let L = LAYOUTS[0], W = 0, H = 0, P = 1000;
  let t0 = 0; // the swing's start
  let spun = 0; // the band's own turn so far, radians: the cruise, drags and the keys
  let v = 0; // its speed, radians a second
  let lx = 0, ly = 0, lxT = 0, lyT = 0; // the pointer's place across the opening, for the lean: now and wanted
  let qx = 0, qy = 0, qxT = 0, qyT = 0; // the pointer over the film it rests on, -1..1 each way (y up): now and wanted
  let rise = 0; // the scroll's rise, 0..1
  let hover = -1, focusI = -1, dragging = false, held = false;
  let seek = null; // a turn the keyboard has asked for, reached on a spring
  const lift = new Float32Array(N), liftV = new Float32Array(N); // each film's step forward, 0..1, and its speed
  const opened = new Float32Array(N); // each film's arrival, 0 edge-on to 1 open
  const out = new Uint8Array(N).fill(2); // 1: off screen, 0: on screen, 2: not placed yet
  const depth = new Float32Array(N); // its distance from the camera
  const focus = new Float32Array(N); // how much it is the focus, 0..1
  const turned = new Float32Array(N); // how far it is turned from facing the camera, degrees
  const seen = tiles.map(() => [0, 0, 0, 0]); // where it is on the stage: its middle, and half its width and height
  const slotOf = new Float64Array(N); // the place each film stands at (a whole number of places from the start)
  let raf = 0, last = 0, visible = true, settled = false, arrived = false, frontI = -1;
  let paintedAt = 0, riseWas = -1; // when the band was last drawn, and the scroll's rise then

  const swingAt = (t) => (still() ? 1 : clamp((t - t0) / 1000 / SWING, 0, 1));
  const spinAt = (t) => lerp(L.spin[0], L.spin[1], swingSpin(swingAt(t)));
  const phi = (t) => spinAt(t) + spun; // the circle's turn about its axis
  // Film f's place: the one within half a band of the front whose turn is f's. The places count up against the turn,
  // so the films come to the front in the order of the list; K puts film 0 at the front as the arrival settles.
  let K = 0;
  const centre = (t) => (phi(t) - L.front) / SLOT;
  // Where the centre would be as the swing ends, at the cruise; the band starts nudged so a film is then exactly at
  // the front, in the focus.
  const endAt = () => (L.spin[1] + CRUISE * SWING - L.front) / SLOT;
  const nudge = () => (Math.round(endAt()) - endAt()) * SLOT;
  const placeFor = (f, c) => K - f + N * Math.ceil((c - N / 2 - K + f) / N);
  const filmAt = (slot) => (((K - slot) % N) + N) % N;

  const layout = () => {
    const r = stage.getBoundingClientRect();
    W = r.width; H = r.height;
    L = LAYOUTS.find((l) => innerWidth >= l.min);
    P = LENS * H / 2;
    K = ((Math.round(endAt()) % N) + N) % N;
    stage.style.perspective = `${P.toFixed(2)}px`;
  };

  // The camera, with its lean (or without, to measure the lean).
  const camera = (leaning = true) => {
    const c = L.cam.slice(), a = CAM_TURN.slice();
    if (leaning && L.lean && !still()) for (let k = 0; k < 3; k++) {
      c[k] += lx * L.lean.x[k] + ly * L.lean.y[k];
      a[k] += lx * L.lean.x[k + 3] + ly * L.lean.y[k + 3];
    }
    return view(place(c, a));
  };
  // The circle: the swing's move and turn, the scroll's rise, then its turn about its axis.
  const circle = (t) => {
    const s = swingMove(swingAt(t));
    const ip = [lerp(L.from[0], -PIVOT, s), lerp(L.from[1], 0, s), lerp(L.from[2], 0, s)];
    const ir = INTRO_TURN.map((x) => lerp(x, 0, s));
    const q = still() ? 0 : inOut(rise);
    const sp = [lerp(PIVOT, L.rise[0], q), lerp(0, L.rise[1], q), lerp(0, L.rise[2], q)];
    const sr = [lerp(0, L.rise[3], q), lerp(0, L.rise[4], q), lerp(0, L.rise[5], q)];
    return mul(mul(place(ip, ir), place(sp, sr)), turnX(phi(t)));
  };

  // Where a point in the camera's view lands on the stage.
  const project = (x, y, z) => { const k = P / -z; return [W / 2 + x * k, H / 2 - y * k, k]; };
  // A film is on screen when its box, with 60px to spare, meets the stage's (as if it faced the screen: the most it
  // could cover).
  const onScreen = (x, y, z, w, h) => {
    if (-z < 10) return false;
    const [sx, sy, k] = project(x, y, z), hw = (w / 2) * k, hh = (h / 2) * k;
    return !(sx + hw < -60 || sx - hw > W + 60 || sy + hh < -60 || sy - hh > H + 60);
  };
  // A place round the circle, in the camera's view: the circle, the place, and the scene's blade turn there.
  const slabAt = (C, slot) => mul(mul(C, turnX(-slot * SLOT)), BLADE_M);
  // What each film was last given, so a frame writes only what changed.
  const was = tiles.map(() => ({ m: '', z: '', f: -1, s: -1, d: -1, l: '' }));
  // The films in drawing order, farthest first. Their z-index is their rank in it, so it changes only when two films
  // trade places in depth: a z-index that followed the depth itself changed every frame, and every change repainted
  // the page and rebuilt its layers (about 100 paints a second while the band turned).
  const order = tiles.map((_, i) => i);
  const nearness = (i) => depth[i] - (lift[i] > 0.01 ? 1e6 : 0); // a film coming forward is drawn over them all
  let backWas = '';
  // The light through the signals behind (bits.js) keeps the band's time: the seconds the band has turned, counted only
  // while it turns, so the light holds when the band holds or is off screen and is drawn only when the band is.
  let lightT = 0;
  const f4 = (x) => x.toFixed(4);

  const paint = (t) => {
    const circ = circle(t);
    const C = mul(camera(), circ);
    const c = centre(t);
    const front = slabAt(C, Math.round(c)), zf = -front[14];
    const sw = still() ? Infinity : (t - t0) / 1000;
    for (let i = 0; i < N; i++) {
      const slot = placeFor(i, c);
      slotOf[i] = slot;
      const M = slabAt(C, slot);
      let x = M[12], y = M[13], z = M[14];
      // The focus at the front, and the step forward under the pointer: both towards the camera, along the line the
      // film is seen on, so it grows where it stands.
      const fd = (slot - c) / FOCUS_SPAN, fw = Math.exp(-fd * fd);
      focus[i] = fw;
      const k = lift[i];
      const step = k * LIFT + fw * FOCUS;
      if (step > 0.05) { const s = step / Math.hypot(x, y, z); x -= x * s; y -= y * s; z -= z * s; }
      depth[i] = -z;
      // The arrival: the films nearest the front open first, and none closes again.
      if (opened[i] < 1) {
        const u = clamp((sw - OPEN_AT - OPEN_STEP * Math.abs(slot - c)) / OPEN_FOR, 0, 1);
        opened[i] = Math.max(opened[i], 1 - (1 - u) ** 4);
      }
      const tile = tiles[i], memo = was[i], part = parts[i];
      if (!onScreen(x, y, z, size[i][0], size[i][1])) {
        if (out[i] !== 1) { out[i] = 1; tile.classList.add('is-out'); }
        continue;
      }
      if (out[i] !== 0) { out[i] = 0; tile.classList.remove('is-out'); }
      // The line of sight, from the film to the camera.
      const dist = Math.hypot(x, y, z), ex = -x / dist, ey = -y / dist, ez = -z / dist;
      // The slab's face (the side towards the camera), and its turn away from the line of sight: which way (w, square
      // to the line of sight) and how far, eased.
      let nx = M[8], ny = M[9], nz = M[10], cs = nx * ex + ny * ey + nz * ez;
      if (cs < 0) { nx = -nx; ny = -ny; nz = -nz; cs = -cs; }
      let wx = nx - cs * ex, wy = ny - cs * ey, wz = nz - cs * ez;
      const wl = Math.hypot(wx, wy, wz);
      if (wl > 1e-4) { wx /= wl; wy /= wl; wz /= wl; } else { wx = -ez; wy = 0; wz = ex; }
      const rest = TURN_MAX * Math.tanh((Math.atan2(wl, cs) * TURN) / TURN_MAX) * (1 - FOCUS_FACE * fw);
      const a = lerp(OPEN_FROM, rest, opened[i]);
      nx = ex * Math.cos(a) + wx * Math.sin(a); ny = ey * Math.cos(a) + wy * Math.sin(a); nz = ez * Math.cos(a) + wz * Math.sin(a);
      if (k > 0.0005) {
        // Coming forward it turns square to the screen, then leans after the pointer.
        nx *= 1 - k; ny *= 1 - k; nz = nz * (1 - k) + k;
        if (i === hover) { nx += qx * Math.sin(TILT) * k; ny += qy * Math.sin(TILT) * k; }
        const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
      }
      turned[i] = Math.acos(clamp(nx * ex + ny * ey + nz * ez, -1, 1)) / DEG;
      // Upright: the screen's up laid in the film's plane; and across, square to both.
      let ux = -ny * nx, uy = 1 - ny * ny, uz = -ny * nz;
      const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
      const rx = uy * nz - uz * ny, ry = uz * nx - ux * nz, rz = ux * ny - uy * nx;
      // To CSS: y down, the camera at P in front of the screen.
      const tf = `matrix3d(${f4(rx)},${f4(-ry)},${f4(rz)},0,${f4(-ux)},${f4(uy)},${f4(-uz)},0,${f4(nx)},${f4(-ny)},${f4(nz)},0,${x.toFixed(2)},${(-y).toFixed(2)},${(z + P).toFixed(2)},1)`;
      if (memo.m !== tf) { memo.m = tf; tile.style.transform = tf; }
      const [sx, sy, kk] = project(x, y, z);
      seen[i][0] = sx; seen[i][1] = sy; seen[i][2] = (size[i][0] / 2) * kk; seen[i][3] = (size[i][1] / 2) * kk;
      // Depth: further than the front film, or further along the band from the focus, dimmer; its rim dims with it.
      const far = Math.max(FOG * clamp((depth[i] - zf) / FOG_RANGE, 0, 1), Math.min(FOG, DIM * Math.abs(slot - c)));
      const fog = Math.round(far * (1 - k) * 100) / 100;
      if (memo.f !== fog) { memo.f = fog; part.fog.style.opacity = fog; part.rim.style.opacity = 1 - fog; }
      // Come forward, it casts a soft shadow on the films behind: the focus a little, the film under the pointer fully.
      const sd = Math.round(Math.max(k, SHADE_FOCUS * fw) * opened[i] * 100) / 100;
      // Unseen, the shadow and the light leave the page (display), so only the films near the focus carry those layers.
      if (memo.d !== sd) { memo.d = sd; part.shade.style.opacity = sd; part.shade.style.display = sd > 0 ? '' : 'none'; }
      // The light across the film under the pointer.
      const sh = Math.round(k * 100) / 100;
      if (part.shine && memo.s !== sh) { memo.s = sh; part.shine.style.opacity = sh; part.shine.style.display = sh > 0 ? '' : 'none'; }
      if (part.shine && sh > 0) {
        const lt = `translate3d(${(qx * 22).toFixed(1)}%, ${(-qy * 22).toFixed(1)}%, 0)`;
        if (memo.l !== lt) { memo.l = lt; part.shine.style.transform = lt; }
      }
    }
    order.sort((a, b) => nearness(b) - nearness(a));
    for (let r = 0, n = 0; r < N; r++) {
      const i = order[r];
      if (out[i] !== 0) continue; // off screen, hidden: its place in the order can wait until it is back
      const zi = String(++n);
      if (was[i].z !== zi) { was[i].z = zi; tiles[i].style.zIndex = zi; }
    }
    // The bitmap behind leans a third as far as the band.
    if (backdrop) {
      let bx = 0, by = 0;
      if (L.lean && !still()) {
        const F0 = slabAt(mul(camera(false), circ), Math.round(c));
        const p1 = project(front[12], front[13], front[14]), p0 = project(F0[12], F0[13], F0[14]);
        bx = (p1[0] - p0[0]) * BACK; by = (p1[1] - p0[1]) * BACK;
      }
      const tb = `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0)`;
      if (tb !== backWas) { backWas = tb; backdrop.style.transform = tb; }
    }
    // The light behind starts as the swing ends; still, there is none.
    light?.(still() ? -1 : lightT - SWING);
  };

  // ----- The loops: every film on screen plays, the rest wait -----
  // They start as the arrival slows (from 45% of the swing, about 2.7s in): the stills carry the fast part of it, so the
  // first loops to load are the ones that will stay on screen. A loop the browser will not play (autoplay blocked)
  // leaves its still showing.
  //
  // One new loop at a time, the film nearest the front (or under the pointer) first, LOOP_GAP apart. Starting a video
  // costs the browser two stalls of about 40 ms each, one as it is made and one about 350 ms later, in its own media
  // work, not in this script (measured 22 Nov 2026 on an RTX 3080: with no loops the arrival's worst frame is 30 ms).
  // Nine made in the same frame stacked into one 120-150 ms stop as the band slowed, then two of 60 ms; one every
  // 250 ms keeps the worst frame near 50 ms. Twelve films on screen have all started 2.75 s after the first, before
  // the swing ends.
  const LOOP_GAP = 250; // ms
  const loops = new Map();
  const loopSrc = tiles.map((t) => t.dataset.loop); // read once, not from the DOM on every painted frame
  let madeAt = -1e9, waiting = false; // waiting: a film on screen has no loop yet, so the frame loop must keep going
  const playing = () => !still() && visible && !document.hidden && swingAt(performance.now()) >= 0.45;
  const syncLoops = () => {
    const go = playing();
    let next = -1;
    tiles.forEach((t, i) => {
      if (!loopSrc[i]) return;
      const vid = loops.get(t);
      if (go && out[i] === 0) {
        if (!vid) { if (next < 0 || nearness(i) < nearness(next)) next = i; return; }
        if (vid.paused && !vid.dataset.asked) {
          vid.dataset.asked = '1';
          vid.play().then(() => { delete vid.dataset.asked; }, () => {});
        }
      } else if (vid && !vid.paused) { vid.pause(); delete vid.dataset.asked; }
    });
    waiting = next >= 0;
    const now = performance.now();
    if (waiting && now - madeAt >= LOOP_GAP) {
      madeAt = now;
      const vid = document.createElement('video');
      vid.className = 'ring__loop';
      vid.muted = true; vid.defaultMuted = true; vid.loop = true; vid.playsInline = true; vid.preload = 'auto';
      vid.setAttribute('muted', ''); vid.setAttribute('playsinline', ''); vid.setAttribute('aria-hidden', 'true');
      vid.addEventListener('playing', () => vid.classList.add('is-on'));
      vid.src = loopSrc[next];
      parts[next].face.insertBefore(vid, parts[next].fog); // under the dimming and the light
      loops.set(tiles[next], vid);
      vid.dataset.asked = '1';
      vid.play().then(() => { delete vid.dataset.asked; }, () => {});
    }
    if (!go) loops.forEach((vid) => vid.classList.remove('is-on'));
  };

  // ----- The pointer: which film it rests on, found by hit-testing while the band is slow -----
  let pointerIn = false, lastPX = 0, lastPY = 0, under = -1, underAt = 0, hitAt = 0;
  const setUnder = (i) => { if (i !== under) { under = i; underAt = performance.now(); } };
  const tileAt = (el) => { const t = el?.closest?.('[data-ring-tile]'); return t ? tiles.indexOf(t) : -1; };
  const setHover = (i) => {
    if (i === hover) return;
    hover = i;
    if (i >= 0) { held = false; player?.warm?.(); }
  };

  // ----- Keyboard: one stop, kept on the film at the front while the keyboard is elsewhere -----
  let roved = -1;
  const rove = (i) => { if (i === roved) return; roved = i; tiles.forEach((t, k) => { t.tabIndex = k === i ? 0 : -1; }); };
  // Kept by the observer near the foot of this file, so the frame loop does not search the document on every tick.
  let covered = !!document.querySelector('dialog[open]');
  const dialogOpen = () => covered;
  // The band's own turn that puts film f at the front.
  // The band's turn with place n at the front; and with film f there, by the shortest way.
  const turnTo = (n, t) => L.front + n * SLOT - spinAt(t);
  const turnFor = (f, t = performance.now()) => turnTo(placeFor(f, centre(t)), t);

  const tick = (t) => {
    raf = 0;
    const dt = Math.min(0.05, (t - (last || t)) / 1000);
    last = t;
    const calm = still();
    if (pointerIn && !dragging && Math.abs(v) < 0.5 && t - hitAt > 200) {
      hitAt = t;
      setUnder(tileAt(document.elementFromPoint(lastPX, lastPY)));
    }
    if (hover >= 0 && under !== hover) setHover(-1);
    if (hover < 0 && under >= 0 && !dragging && Math.abs(v) < 0.5 && performance.now() - underAt >= 150) setHover(under);
    // The band holds only for the keyboard's film, an open dialog, Pause, and the checks (held); a pointer resting on
    // a film does not stop it.
    const stop = calm || held || focusI >= 0 || dialogOpen();
    if (!stop) lightT += dt;
    const swinging = swingAt(t) < 1;
    if (!dragging) {
      if (seek !== null) {
        // The keys' spring to the wanted turn: response 0.5 s, damping 0.86.
        const w = (2 * Math.PI) / 0.5, z = 0.86;
        const steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps;
        for (let k = 0; k < steps; k++) { const acc = -w * w * (spun - seek) - 2 * z * w * v; v += acc * h; spun += v * h; }
        if (Math.abs(spun - seek) < 0.0002 && Math.abs(v) < 0.002) { spun = seek; v = 0; seek = null; }
      } else {
        // Its own even turn; a fling eases back into it, and a hold eases out of it (0.35 s).
        v += ((stop ? 0 : CRUISE) - v) * (1 - Math.exp(-dt / (stop ? 0.35 : COAST)));
        spun += v * dt;
      }
    }
    // The lean follows the pointer quickly (0.03 s), as the scene's camera does.
    const kl = 1 - Math.exp(-dt / 0.03);
    lx += (lxT - lx) * kl; ly += (lyT - ly) * kl;
    // The film under the pointer leans after it, a little slower (0.12 s).
    if (hover >= 0 && pointerIn) {
      const r = stage.getBoundingClientRect(), s = seen[hover];
      qxT = s[2] ? clamp((lastPX - r.left - s[0]) / s[2], -1, 1) : 0;
      qyT = s[3] ? clamp(-(lastPY - r.top - s[1]) / s[3], -1, 1) : 0;
    } else if (hover < 0) { qxT = 0; qyT = 0; }
    const kq = calm ? 1 : 1 - Math.exp(-dt / 0.12);
    qx += (qxT - qx) * kq; qy += (qyT - qy) * kq;
    if (!settled && (calm || t - t0 > 900)) {
      // The opening's words rise once the swing is under way (cue.js).
      settled = true;
      root.dispatchEvent(new CustomEvent('ring:settle', { bubbles: true }));
    }
    if (!arrived && !swinging) {
      // The swing is over (at once when still). book.js loads Cal.com only after this: on a phone Cal.com runs on the
      // page's own thread, and its first seconds of work stopped the band mid-swing for up to half a second.
      arrived = true;
      root.dataset.arrived = '';
      root.dispatchEvent(new CustomEvent('ring:arrived', { bubbles: true }));
    }
    let moving = swinging || Math.abs(v) > 0.00005 || seek !== null || dragging || Math.abs(lxT - lx) + Math.abs(lyT - ly) > 0.0005
      || Math.abs(qxT - qx) + Math.abs(qyT - qy) > 0.002 || (under >= 0 && under !== hover);
    // Each film's step forward, on a spring: response 0.36 s, damping 0.78. At once when still.
    const w = (2 * Math.PI) / 0.36, z = 0.78;
    const steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps;
    let springing = false;
    for (let i = 0; i < N; i++) {
      const want = i === hover || i === focusI ? 1 : 0;
      if (opened[i] < 1 && !calm) { moving = true; springing = true; }
      if (lift[i] === want && liftV[i] === 0) continue;
      if (calm) { lift[i] = want; liftV[i] = 0; continue; }
      for (let k = 0; k < steps; k++) { const acc = -w * w * (lift[i] - want) - 2 * z * w * liftV[i]; liftV[i] += acc * h; lift[i] += liftV[i] * h; }
      if (Math.abs(lift[i] - want) < 0.001 && Math.abs(liftV[i]) < 0.01) { lift[i] = want; liftV[i] = 0; } else { moving = true; springing = true; }
    }
    // The band's own even turn with nothing else going on is drawn at most 60 times a second: on a 120 Hz phone it
    // moves under a third of a pixel a frame, and each drawn frame costs the page a pass over its layers. A hand, a
    // key, the scroll, the lean or a film coming forward is drawn every frame.
    const quiet = !swinging && !dragging && seek === null && !springing && hover < 0 && focusI < 0 && rise === riseWas
      && Math.abs(lxT - lx) + Math.abs(lyT - ly) <= 0.0005 && Math.abs(qxT - qx) + Math.abs(qyT - qy) <= 0.002
      && Math.abs(v - CRUISE) < 0.0005;
    if (!quiet || t - paintedAt >= 15) {
      paint(t);
      paintedAt = t; riseWas = rise;
      syncLoops();
    } else if (waiting) syncLoops();
    const f = filmAt(Math.round(centre(t)));
    if (f !== frontI) frontI = f;
    if (focusI < 0) rove(f);
    if (visible && !document.hidden && (moving || !stop || waiting)) raf = requestAnimationFrame(tick);
    else last = 0;
  };
  const wake = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(tick); };

  // ----- Drag: the band follows the pointer the way the slabs travel, then runs on and slows -----
  // How far the slab at the front moves on screen for a small turn: a drag along that way turns the band as much.
  const travel = () => {
    const t = performance.now(), V = camera(), d = 0.01;
    const at = (a) => {
      const M = mul(mul(V, mul(circle(t), turnX(-a))), BLADE_M);
      return [W / 2 + (M[12] * P) / -M[14], H / 2 - (M[13] * P) / -M[14]];
    };
    const a0 = Math.round(centre(t)) * SLOT, p0 = at(a0), p1 = at(a0 - d);
    return [(p1[0] - p0[0]) / d, (p1[1] - p0[1]) / d]; // pixels per radian of the circle's turn
  };
  // The hand's path while dragging: [time, turn] pairs from the last FLING_FROM ms, for the speed it lets go with.
  let px = 0, py = 0, spun0 = 0, moved = 0, pid = null, way = [1, 0], trail = [];
  root.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || pid !== null) return;
    pid = e.pointerId; px = e.clientX; py = e.clientY; moved = 0;
    way = travel();
  });
  root.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      pointerIn = true; lastPX = e.clientX; lastPY = e.clientY;
      if (!dragging) setUnder(tileAt(e.target));
      wake();
    }
    if (e.pointerId !== pid) return;
    const dx = e.clientX - px, dy = e.clientY - py;
    moved = Math.max(moved, Math.hypot(dx, dy));
    if (!dragging && moved > 6) {
      // The drag starts here, from the band's turn now: the band never jumps back to where the press began.
      dragging = true; seek = null;
      px = e.clientX; py = e.clientY; spun0 = spun; trail = [[performance.now(), spun]];
      setUnder(-1); setHover(-1);
      root.classList.add('is-dragging');
      try { root.setPointerCapture(pid); } catch { /* gone */ }
      wake();
      return;
    }
    if (!dragging) return;
    const g = way[0] * way[0] + way[1] * way[1] || 1;
    const t = performance.now();
    spun = spun0 + ((e.clientX - px) * way[0] + (e.clientY - py) * way[1]) / g;
    trail.push([t, spun]);
    while (trail.length > 2 && t - trail[0][0] > FLING_FROM) trail.shift();
    wake();
  });
  // The speed the hand lets go with: over its last 100 ms of movement, and none if it rested before letting go.
  const fling = () => {
    const t = performance.now(), a = trail[0], b = trail[trail.length - 1];
    if (!a || t - b[0] >= FLING_REST || b[0] - a[0] < 16) return 0;
    return clamp((b[1] - a[1]) / ((b[0] - a[0]) / 1000), -MAX_FLING * SLOT, MAX_FLING * SLOT);
  };
  const end = (e) => {
    if (e.pointerId !== pid) return;
    pid = null;
    if (dragging) {
      dragging = false;
      root.classList.remove('is-dragging');
      v = still() ? 0 : fling();
      trail = [];
      // A drag is not a press: the film under the pointer does not open.
      const stopClick = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      root.addEventListener('click', stopClick, { capture: true, once: true });
      setTimeout(() => root.removeEventListener('click', stopClick, { capture: true }), 0);
      wake();
    }
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  root.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointerIn = false; setUnder(-1); wake();
  });
  // The lean: the pointer's place over the opening, anywhere on the page, as the scene's camera follows it.
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !L.lean) return;
    lxT = clamp(e.clientX / W, 0, 1);
    lyT = clamp(e.clientY / H, 0, 1);
    if (visible) wake();
  }, { passive: true });

  // ----- Keyboard -----
  root.addEventListener('focusin', (e) => {
    const i = tiles.indexOf(e.target.closest('[data-ring-tile]'));
    if (i < 0) return;
    // A press with the mouse focuses the button too; only the keyboard's focus brings a film to the front.
    let keyed = true;
    try { keyed = e.target.matches(':focus-visible'); } catch { /* old browser: treat as keyboard */ }
    if (!keyed) return;
    focusI = i; rove(i);
    const want = turnFor(i);
    if (still()) { spun = want; v = 0; seek = null; } else seek = want;
    wake();
  });
  root.addEventListener('focusout', (e) => {
    if (root.contains(e.relatedTarget)) return;
    focusI = -1; wake();
  });
  root.addEventListener('keydown', (e) => {
    const i = tiles.indexOf(e.target.closest('[data-ring-tile]'));
    if (i < 0) return;
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'Home' ? 'home' : e.key === 'End' ? 'end' : 0;
    if (!d) return;
    e.preventDefault();
    const j = d === 'home' ? 0 : d === 'end' ? N - 1 : (i + d + N) % N;
    tiles[j].focus({ preventScroll: true });
  });

  // ----- Scrolling: the band goes up with the page and rises out of it, over the layout's climb -----
  const onScroll = () => {
    const r = still() ? 0 : clamp(scrollY / L.climb, 0, 1);
    if (r !== rise) { rise = r; wake(); }
  };
  addEventListener('scroll', onScroll, { passive: true });

  // ----- Only while it is on screen; the player opening or closing wakes it -----
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); else syncLoops(); }, { rootMargin: '80px' }).observe(root);
  }
  new MutationObserver(() => { covered = !!document.querySelector('dialog[open]'); wake(); }).observe(document.body, { attributes: true, attributeFilter: ['open'], subtree: true });
  document.addEventListener('visibilitychange', () => { syncLoops(); wake(); });
  addEventListener('resize', () => { layout(); onScroll(); wake(); });

  const start = () => {
    layout();
    t0 = performance.now();
    // Still, the band stands where the arrival would have left it, film 0 at the front, every film open.
    spun = (still() ? CRUISE * SWING : 0) + nudge(); v = still() ? 0 : CRUISE;
    if (still()) opened.fill(1);
    rise = still() ? 0 : clamp(scrollY / L.climb, 0, 1);
    paint(t0);
    frontI = filmAt(Math.round(centre(t0))); rove(frontI);
    root.classList.add('is-ready');
    wake();
  };
  onMotion?.(() => {
    // Motion back on: the band turns on from where it stands (no second arrival). Motion off: it stands with the film
    // nearest the front in the focus (a step at most half a place, at once, never moved).
    if (still()) { const t = performance.now(); v = 0; seek = null; spun = turnTo(Math.round(centre(t)), t); } else { v = CRUISE; t0 = Math.min(t0, performance.now() - SWING * 1000); }
    opened.fill(1);
    layout(); onScroll(); syncLoops(); wake();
  });
  start();

  return {
    // For trying sizes: tile sets TILE, slot the places' spacing (degrees), turn the share of the slab's turn; focus,
    // face and span the focus; dim the dimming a place from it; the rest goes to the layout in use.
    tune({ tile, slot, turn: tn, focus: fo, face, span, dim, ...p } = {}) {
      if (tile) { TILE = tile; sizeTiles(); }
      if (slot) SLOT = slot * DEG;
      if (tn !== undefined) TURN = tn;
      if (fo !== undefined) FOCUS = fo;
      if (face !== undefined) FOCUS_FACE = face;
      if (span !== undefined) FOCUS_SPAN = span;
      if (dim !== undefined) DIM = dim;
      Object.assign(L, p); layout(); wake();
    },
    set(to, speed = 0) { spun = to; v = speed; seek = null; wake(); },
    get state() {
      return { spun, v, N, hover, focusI, front: frontI, under, settled, layout: LAYOUTS.indexOf(L), rise, lean: [lx, ly], tilt: [qx, qy], P, out: [...out], slots: [...slotOf], depth: [...depth], turned: [...turned], opened: [...opened], focus: [...focus], lift: [...lift], swing: swingAt(performance.now()), light: lightT - SWING, playing: [...loops.values()].filter((x) => !x.paused).length };
    },
    turnFor,
    hold(on) { held = on; wake(); },
    // For the checks: how many places round the circle are on screen now, a film on them or not (more than N would
    // leave an empty place in view).
    places() {
      const t = performance.now(), C = mul(camera(), circle(t)), c = Math.round(centre(t));
      const w = Math.max(...size.map((s) => s[0])), h = Math.max(...size.map((s) => s[1]));
      let n = 0;
      for (let s = c - 20; s < c + 20; s++) { const M = slabAt(C, s); if (onScreen(M[12], M[13], M[14], w, h)) n++; }
      return n;
    },
  };
}
