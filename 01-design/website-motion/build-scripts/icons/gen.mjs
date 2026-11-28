// Kite icons for section (01): eight flat drawings in the page's own line language, emitted as SVG markup, plus the
// measurements the page needs to show them at one size.
// The language is the Kite mark's (the pill and the booking band): a bone line, square corners on frames, round ends on
// curves, and one wasabi signal per drawing: the part that is live, selected or changed. Colours come from the page's
// tokens through <use>: lines are currentColor (--ink on .card__icon), the signal is --accent, and the AI mark is --ai,
// the colour that marks AI work everywhere on the site. Fallback hex values keep the standalone files right.
//
// 2026-11-08, after the visual review:
// - fit() crops each drawing to its own ink and sizes it to AREA, so a wide tag and a tall kite read as the same size.
//   build-cue.mjs writes the crop as the icon's viewBox and the size as --iw / --ih (px on a desktop card).
// - Every line is LINE px on screen times the card's --k (vector-effect non-scaling-stroke), so eight drawings scaled
//   by different amounts still share one weight, and the weight shrinks with the card on narrower screens.
// - Signals are filled shapes or SIGNAL px strokes: wasabi and bone have the same luminance (1.00:1), so a wasabi line
//   as thin as a bone one disappears in greyscale. The frame's cut is now bone, with filled wasabi handles.
// Earlier the same day: replaces the chrome (3D) set, which the user said did not suit the site; that generator and its
// sprite are kept in _source/retired/icons-chrome/.

const r2 = (n) => { const v = Math.round(n * 100) / 100; return String(Object.is(v, -0) ? 0 : v); };
export const toD = (cmds) => cmds.map(([c, ...a]) => c + a.map(r2).join(' ')).join('');

// Scale geometry about a point (default the box centre).
export function scaleAbout(cmds, k, cx = 36, cy = 36) {
  const X = (x) => cx + (x - cx) * k, Y = (y) => cy + (y - cy) * k;
  return cmds.map(([c, ...a]) => {
    switch (c) {
      case 'M': case 'L': return [c, X(a[0]), Y(a[1])];
      case 'H': return [c, X(a[0])];
      case 'V': return [c, Y(a[0])];
      case 'C': return [c, X(a[0]), Y(a[1]), X(a[2]), Y(a[3]), X(a[4]), Y(a[5])];
      case 'Q': return [c, X(a[0]), Y(a[1]), X(a[2]), Y(a[3])];
      case 'A': return [c, a[0] * k, a[1] * k, a[2], a[3], a[4], X(a[5]), Y(a[6])];
      case 'Z': return ['Z'];
      default: throw new Error('scale: ' + c);
    }
  });
}
export const shift = (cmds, dx, dy) => cmds.map(([c, ...a]) => {
  switch (c) {
    case 'H': return [c, a[0] + dx];
    case 'V': return [c, a[0] + dy];
    case 'A': return [c, a[0], a[1], a[2], a[3], a[4], a[5] + dx, a[6] + dy];
    default: return [c, ...a.map((v, i) => v + (i % 2 ? dy : dx))];
  }
});

// ---------- shapes (absolute commands, clockwise on screen) ----------
export const poly = (pts) => [['M', ...pts[0]], ...pts.slice(1).map((p) => ['L', ...p]), ['Z']];
export const rect = (x, y, w, h) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
export function rrect(x, y, w, h, r) {
  return [['M', x + r, y], ['H', x + w - r], ['A', r, r, 0, 0, 1, x + w, y + r], ['V', y + h - r], ['A', r, r, 0, 0, 1, x + w - r, y + h],
    ['H', x + r], ['A', r, r, 0, 0, 1, x, y + h - r], ['V', y + r], ['A', r, r, 0, 0, 1, x + r, y], ['Z']];
}
export const circle = (cx, cy, r) => [['M', cx - r, cy], ['A', r, r, 0, 1, 1, cx + r, cy], ['A', r, r, 0, 1, 1, cx - r, cy], ['Z']];
const unit = ([x, y]) => { const l = Math.hypot(x, y); return [x / l, y / l]; };
export function roundPoly(pts, r) {
  const n = pts.length; const out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const v1 = unit([p0[0] - p1[0], p0[1] - p1[1]]), v2 = unit([p2[0] - p1[0], p2[1] - p1[1]]);
    const ang = Math.acos(Math.max(-1, Math.min(1, v1[0] * v2[0] + v1[1] * v2[1])));
    const t = r / Math.tan(ang / 2);
    const a = [p1[0] + v1[0] * t, p1[1] + v1[1] * t], b = [p1[0] + v2[0] * t, p1[1] + v2[1] * t];
    const sweep = v1[0] * v2[1] - v1[1] * v2[0] < 0 ? 1 : 0;
    out.push([i ? 'L' : 'M', ...a], ['A', r, r, 0, 0, sweep, ...b]);
  }
  out.push(['Z']);
  return out;
}
const cat = (...paths) => paths.flat();

// Dashed rounded rectangle as solid pieces: an L-shaped dash centred on each corner arc (extended `ext` along both
// edges), then evenly spaced straight dashes along each side, `half` either side of the path.
function dashedFrame(x0, y0, w, h, r, half, dashL, gap, ext) {
  const x1 = x0 + w, y1 = y0 + h, ro = r + half, ri = r - half;
  const P = (c, n, rad, d, along) => [c[0] + n[0] * rad + d[0] * along, c[1] + n[1] * rad + d[1] * along];
  const corners = [
    { c: [x1 - r, y0 + r], din: [1, 0], nin: [0, -1], dout: [0, 1], nout: [1, 0] },
    { c: [x1 - r, y1 - r], din: [0, 1], nin: [1, 0], dout: [-1, 0], nout: [0, 1] },
    { c: [x0 + r, y1 - r], din: [-1, 0], nin: [0, 1], dout: [0, -1], nout: [-1, 0] },
    { c: [x0 + r, y0 + r], din: [0, -1], nin: [-1, 0], dout: [1, 0], nout: [0, -1] },
  ];
  const pieces = corners.map(({ c, din, nin, dout, nout }) => [
    ['M', ...P(c, nin, ro, din, -ext)], ['L', ...P(c, nin, ro, din, 0)], ['A', ro, ro, 0, 0, 1, ...P(c, nout, ro, dout, 0)],
    ['L', ...P(c, nout, ro, dout, ext)], ['L', ...P(c, nout, ri, dout, ext)], ['L', ...P(c, nout, ri, dout, 0)],
    ['A', ri, ri, 0, 0, 0, ...P(c, nin, ri, din, 0)], ['L', ...P(c, nin, ri, din, -ext)], ['Z']]);
  const runs = [
    { a: [x0 + r + ext, y0], d: [1, 0], len: w - 2 * r - 2 * ext },
    { a: [x1, y0 + r + ext], d: [0, 1], len: h - 2 * r - 2 * ext },
    { a: [x1 - r - ext, y1], d: [-1, 0], len: w - 2 * r - 2 * ext },
    { a: [x0, y1 - r - ext], d: [0, -1], len: h - 2 * r - 2 * ext },
  ];
  for (const { a, d, len } of runs) {
    const n = Math.max(1, Math.round((len - gap) / (dashL + gap)));
    const L = (len - (n + 1) * gap) / n;
    for (let i = 0; i < n; i++) {
      const s0 = gap + i * (L + gap), s1 = s0 + L;
      const p0 = [a[0] + d[0] * s0, a[1] + d[1] * s0], p1 = [a[0] + d[0] * s1, a[1] + d[1] * s1];
      const xs = [p0[0], p1[0]], ys = [p0[1], p1[1]];
      const hx = d[0] ? 0 : half, hy = d[1] ? 0 : half;
      pieces.push(rect(Math.min(...xs) - hx, Math.min(...ys) - hy, Math.abs(p1[0] - p0[0]) + 2 * hx, Math.abs(p1[1] - p0[1]) + 2 * hy));
    }
  }
  return cat(...pieces);
}

// A seal: n shallow bumps; vertices on radius rv, each bump bulging out to radius R.
function scallop(cx, cy, n, rv, R) {
  const step = 2 * Math.PI / n, start = -Math.PI / 2 - step / 2;
  const vp = (k) => [cx + rv * Math.cos(start + k * step), cy + rv * Math.sin(start + k * step)];
  const c = 2 * rv * Math.sin(step / 2), s = R - rv * Math.cos(step / 2);
  const rho = (c * c / 4 + s * s) / (2 * s);
  const cmds = [['M', ...vp(0)]];
  for (let k = 1; k <= n; k++) cmds.push(['A', rho, rho, 0, 0, 1, ...vp(k)]);
  cmds.push(['Z']);
  return cmds;
}

// X glyph outline as one 12-point polygon.
function glyphX(x0, y0, W, H, t) {
  const xc = x0 + W / 2, yc = y0 + H / 2, k = H * (W / 2 - t) / (W - t);
  return poly([[x0, y0], [x0 + t, y0], [xc, y0 + k], [x0 + W - t, y0], [x0 + W, y0], [xc + t / 2, yc], [x0 + W, y0 + H], [x0 + W - t, y0 + H],
    [xc, y0 + H - k], [x0 + t, y0 + H], [x0, y0 + H], [xc - t / 2, yc]]);
}

// The kite: the first polygon of kite-logo.svg, rescaled to `height` and centred on (cx, cy).
const KITE_PTS = [822, 719, 621.77, 832.02, 617, 835, 501, 905, 502, 907, 709, 1219, 297, 1219, 0, 211, 491, 211, 456, 722, 567.62, 591.78, 822, 281, 822, 719];
function kitePath(height, cy, cx) {
  const xs = KITE_PTS.filter((_, i) => i % 2 === 0), ys = KITE_PTS.filter((_, i) => i % 2 === 1);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const s = height / (maxY - minY), w = (maxX - minX) * s;
  const ox = cx - w / 2, oy = cy - height / 2;
  const pts = [];
  for (let i = 0; i < KITE_PTS.length - 2; i += 2) pts.push([ox + (KITE_PTS[i] - minX) * s, oy + (KITE_PTS[i + 1] - minY) * s]);
  return pts;
}

// ---------- paint and size ----------
export const LINE = 2.9;     // px on a desktop card: every bone line, the kite, and the dashes of the 10X tag (drawn to match)
export const SIGNAL = 4.4;   // px: the wasabi strokes (the seal's tick, the heart's sparks), half as heavy again as a line
export const AREA = 46 * 46; // px² on a desktop card: each icon's ink box, the area of a 46px square
export const C = {
  ink: 'currentColor',
  acc: 'var(--accent, #E9F056)',
  muted: 'var(--muted, #BCAEB4)',
  ai: 'var(--ai, #FF5C34)',
};
// Parts: each drawing is a list of these, written out as markup by draw() and measured by extents().
const line = (cmds, color = C.ink, o = {}) => ({ type: 'line', cmds, color, w: o.w ?? LINE, join: o.join ?? 'round', cap: o.cap ?? 'round', miter: o.miter ?? 4 });
const solid = (cmds, color = C.ink, rule) => ({ type: 'solid', cmds, color, rule });
const dot = (cx, cy, r, color) => ({ type: 'dot', cx, cy, r, color });
const frameLine = (cmds, color = C.ink) => line(cmds, color, { join: 'miter', cap: 'square' });

// ---------- the eight icons, each drawn in a 72 box with the ink kept inside it ----------
export const ICONS = {
  // Bangla, English or both, sized for each channel: a 9:16 cut marked inside a 16:9 master, the cut's square handles lit.
  'f-frame': { name: 'A 9:16 cut marked in a 16:9 master', parts() {
    const x0 = 6, y0 = 19.1, w = 60, h = 33.8;
    const cw = h * 9 / 16, cx0 = 36 - cw / 2, cx1 = cx0 + cw;
    const hs = 6.4;
    const handles = [[cx0, y0], [cx1, y0], [cx0, y0 + h], [cx1, y0 + h]].map(([x, y]) => rect(x - hs / 2, y - hs / 2, hs, hs));
    return [frameLine(cat(rect(x0, y0, w, h), [['M', cx0, y0], ['V', y0 + h], ['M', cx1, y0], ['V', y0 + h]])), solid(cat(...handles), C.acc)];
  } },

  // Live every month: a LIVE tag, the dot lit.
  'f-live': { name: 'LIVE tag', parts() {
    const y0 = 30.5, y1 = 41.5;
    const L = poly([[27, y0], [30, y0], [30, 38.6], [34.2, 38.6], [34.2, y1], [27, y1]]);
    const I = rect(36.2, y0, 3, y1 - y0);
    const V = poly([[41.4, y0], [44.6, y0], [46.15, 37.3], [47.7, y0], [50.9, y0], [47.8, y1], [44.5, y1]]);
    const E = poly([[53, y0], [59.4, y0], [59.4, 33.3], [56, 33.3], [56, 34.6], [58.8, 34.6], [58.8, 37.4], [56, 37.4], [56, 38.7], [59.4, 38.7], [59.4, y1], [53, y1]]);
    return [line(rrect(5, 22.5, 62, 27, 13.5)), dot(18.6, 36, 4.8, C.acc), solid(cat(L, I, V, E))];
  } },

  // Shows your brand owns: a views bubble with the play button lit.
  'f-views': { name: 'Views bubble', parts() {
    const bubble = [['M', 22, 11], ['H', 50], ['A', 15, 15, 0, 0, 1, 65, 26], ['V', 38], ['A', 15, 15, 0, 0, 1, 50, 53], ['H', 35.5],
      ['L', 25, 61.6], ['Q', 22.6, 63.4, 23.1, 60.4], ['L', 24.2, 53], ['H', 22], ['A', 15, 15, 0, 0, 1, 7, 38], ['V', 26], ['A', 15, 15, 0, 0, 1, 22, 11], ['Z']];
    return [line(bubble), solid(roundPoly([[30.8, 22.6], [46.4, 32], [30.8, 41.4]], 2.4), C.acc)];
  } },

  // Followers, answered: a heart, just liked (three short wasabi strokes off its right shoulder, clear of its line).
  'f-heart': { name: 'Heart, just liked', parts() {
    const heart = [['M', 36, 20.2], ['C', 33.2, 14, 28, 10.5, 22.3, 10.5], ['C', 14.2, 10.5, 8, 17, 8, 25.6], ['C', 8, 40, 24.6, 51.8, 34.1, 60.2],
      ['Q', 36, 61.9, 37.9, 60.2], ['C', 47.4, 51.8, 64, 40, 64, 25.6], ['C', 64, 17, 57.8, 10.5, 49.7, 10.5], ['C', 44, 10.5, 38.8, 14, 36, 20.2], ['Z']];
    const [dx, dy] = [-3.5, 4.5];
    const h = shift(scaleAbout(heart, 0.9, 31, 40), dx, dy);
    const c = [50.5 + dx, 22.5 + dy];
    const burst = [-88, -42, 4].map((deg) => {
      const a = deg * Math.PI / 180, d = [Math.cos(a), Math.sin(a)];
      return [['M', c[0] + d[0] * 16.2, c[1] + d[1] * 16.2], ['L', c[0] + d[0] * 21.6, c[1] + d[1] * 21.6]];
    });
    return [line(h), line(cat(...burst), C.acc, { w: SIGNAL })];
  } },

  // Rights agreed in writing: a verified seal with its tick in wasabi.
  'f-seal': { name: 'Verified seal', parts() {
    return [line(scallop(36, 36, 12, 25.6, 29.4)), line([['M', 27.4, 36.6], ['L', 33.2, 42.4], ['L', 45, 30.2]], C.acc, { w: SIGNAL })];
  } },

  // Numbers before and after: a dot field where only one block has changed.
  'f-dots': { name: 'Dot field, one block changed', parts() {
    const changed = new Set(['2,1', '3,1', '2,2', '3,2']);
    const out = [];
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) out.push(dot(36 + (i - 2) * 12.4, 36 + (j - 2) * 12.4, 3.4, changed.has(`${i},${j}`) ? C.acc : C.muted));
    return out;
  } },

  // One interview, ten posts: the 10X tag, the X in wasabi. Its dashes are solids, 3.33 units thick: LINE px at its fit.
  'f-upscale': { name: '10X tag', parts() {
    const k = 1.04, Z = (c) => scaleAbout(c, k);
    const frame = dashedFrame(7, 17, 58, 38, 6, 1.6, 6.5, 3.5, 1.2);
    const y0 = 27, H = 18;
    const one = poly([[19.9, y0], [24, y0], [24, y0 + H], [19.9, y0 + H], [19.9, 31.9], [15.6, 35.2], [15.6, 30.7]]);
    const zero = cat(rrect(27.3, y0, 13, H, 6.5), rrect(27.3 + 4, y0 + 3.7, 13 - 8, H - 7.4, 2.5));
    const x = glyphX(43.5, y0, 13, H, 4.6);
    return [solid(Z(frame)), solid(Z(cat(one, zero)), C.ink, 'evenodd'), solid(Z(x), C.acc)];
  } },

  // Where we use AI: the kite mark drawn in line, in the AI colour that marks every AI film on the site.
  // A line, not a solid: filled, it outweighed the other seven and the booking button.
  'f-kite': { name: 'Kite mark, in the AI colour', parts() {
    return [line(poly(kitePath(55, 36, 36.5)), C.ai, { join: 'miter', miter: 8 })];
  } },
};

// ---------- markup ----------
function partMarkup(p) {
  if (p.type === 'dot') return `<circle cx="${r2(p.cx)}" cy="${r2(p.cy)}" r="${r2(p.r)}" style="fill:${p.color}"/>`;
  if (p.type === 'solid') return `<path d="${toD(p.cmds)}" style="fill:${p.color}"${p.rule ? ` fill-rule="${p.rule}"` : ''}/>`;
  return `<path d="${toD(p.cmds)}" fill="none" style="stroke:${p.color};stroke-width:calc(${p.w}px * var(--k, 1))" vector-effect="non-scaling-stroke"`
    + ` stroke-linejoin="${p.join}"${p.join === 'miter' ? ` stroke-miterlimit="${p.miter}"` : ''} stroke-linecap="${p.cap}"/>`;
}
const draw = (name) => ICONS[name].parts().map(partMarkup).join('');

export function symbolMarkup(name) {
  return `<symbol id="${name}" viewBox="0 0 72 72">${draw(name)}</symbol>`;
}

export function standaloneMarkup(name) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72" width="72" height="72" fill="none" style="color:#EEE6E2">${draw(name)}</svg>`;
}

// ---------- measuring: the ink box of a drawing on screen ----------
// A drawing's ink is its geometry plus its strokes, and a stroke is px on screen whatever the scale, so the box is a
// set of extent points {x, y, ox, oy}: a point of the geometry in units plus an offset in px. At s px per unit a
// point lands at x + ox / s. Curves and arcs are sampled finely enough that the error is under 0.02 units.
function arcPoints(x1, y1, rx, ry, phiDeg, fa, fs, x2, y2, steps) {
  if (x1 === x2 && y1 === y2) return [];
  const phi = phiDeg * Math.PI / 180, cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const xp = cos * dx + sin * dy, yp = -sin * dx + cos * dy;
  rx = Math.abs(rx); ry = Math.abs(ry);
  const lam = xp * xp / (rx * rx) + yp * yp / (ry * ry);
  if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
  const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp, den = rx * rx * yp * yp + ry * ry * xp * xp;
  const co = (fa === fs ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cxp = co * rx * yp / ry, cyp = -co * ry * xp / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2, cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
  let dt = ang((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
  if (!fs && dt > 0) dt -= 2 * Math.PI; else if (fs && dt < 0) dt += 2 * Math.PI;
  const out = [];
  for (let i = 1; i <= steps; i++) {
    const t = t1 + dt * i / steps, ex = rx * Math.cos(t), ey = ry * Math.sin(t);
    out.push([cos * ex - sin * ey + cx, sin * ex + cos * ey + cy]);
  }
  return out;
}

// Every sampled point, and each subpath's corners where it is made of straight segments only (for miter tips and caps).
function walk(cmds, steps = 96) {
  const pts = [], runs = [];
  let run = null, x = 0, y = 0, sx = 0, sy = 0;
  for (const [c, ...a] of cmds) {
    if (c === 'M') { x = sx = a[0]; y = sy = a[1]; pts.push([x, y]); run = { pts: [[x, y]], closed: false, straight: true }; runs.push(run); continue; }
    let nx = x, ny = y;
    if (c === 'L') [nx, ny] = a;
    else if (c === 'H') nx = a[0];
    else if (c === 'V') ny = a[0];
    else if (c === 'Z') { nx = sx; ny = sy; run.closed = true; }
    else if (c === 'C') {
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, u = 1 - t;
        pts.push([u * u * u * x + 3 * u * u * t * a[0] + 3 * u * t * t * a[2] + t * t * t * a[4], u * u * u * y + 3 * u * u * t * a[1] + 3 * u * t * t * a[3] + t * t * t * a[5]]);
      }
      [nx, ny] = [a[4], a[5]]; run.straight = false;
    } else if (c === 'Q') {
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, u = 1 - t;
        pts.push([u * u * x + 2 * u * t * a[0] + t * t * a[2], u * u * y + 2 * u * t * a[1] + t * t * a[3]]);
      }
      [nx, ny] = [a[2], a[3]]; run.straight = false;
    } else if (c === 'A') {
      pts.push(...arcPoints(x, y, a[0], a[1], a[2], a[3], a[4], a[5], a[6], steps));
      [nx, ny] = [a[5], a[6]]; run.straight = false;
    } else throw new Error('walk: ' + c);
    if ('LHVZ'.includes(c)) { pts.push([nx, ny]); run.pts.push([nx, ny]); }
    x = nx; y = ny;
  }
  return { pts, runs };
}

const cache = new Map();
export function extents(name) {
  if (cache.has(name)) return cache.get(name);
  const ext = [];
  const add = (x, y, ox = 0, oy = 0) => ext.push({ x, y, ox, oy });
  for (const p of ICONS[name].parts()) {
    if (p.type === 'dot') { add(p.cx - p.r, p.cy); add(p.cx + p.r, p.cy); add(p.cx, p.cy - p.r); add(p.cx, p.cy + p.r); continue; }
    const { pts, runs } = walk(p.cmds);
    if (p.type === 'solid') { for (const [x, y] of pts) add(x, y); continue; }
    const hw = p.w / 2;
    // Round joins and caps: the stroke is the geometry swept by a disc, so its box is the geometry's box widened by hw.
    for (const [x, y] of pts) { add(x, y, -hw, 0); add(x, y, hw, 0); add(x, y, 0, -hw); add(x, y, 0, hw); }
    for (const r of runs) {
      if (!r.straight) continue;
      const v = r.pts.filter((q, i, all) => !i || q[0] !== all[i - 1][0] || q[1] !== all[i - 1][1]);
      if (r.closed && v.length > 1 && v[0][0] === v.at(-1)[0] && v[0][1] === v.at(-1)[1]) v.pop();
      const n = v.length;
      // Miter tips, where the join is mitered and the corner is sharp enough to reach past hw.
      if (p.join === 'miter') {
        for (let i = r.closed ? 0 : 1; i < (r.closed ? n : n - 1); i++) {
          const d1 = unit([v[i][0] - v[(i - 1 + n) % n][0], v[i][1] - v[(i - 1 + n) % n][1]]);
          const d2 = unit([v[(i + 1) % n][0] - v[i][0], v[(i + 1) % n][1] - v[i][1]]);
          const cosT = -(d1[0] * d2[0] + d1[1] * d2[1]);
          const ratio = 1 / Math.sqrt(Math.max(1e-9, (1 - cosT) / 2));
          if (ratio > p.miter) continue;
          const b = unit([d1[0] - d2[0], d1[1] - d2[1]]);
          add(v[i][0], v[i][1], b[0] * hw * ratio, b[1] * hw * ratio);
        }
      }
      // Square caps reach hw past each open end, and hw either side of it.
      if (p.cap === 'square' && !r.closed && n > 1) {
        for (const [e, f] of [[v[0], v[1]], [v[n - 1], v[n - 2]]]) {
          const d = unit([e[0] - f[0], e[1] - f[1]]), m = [-d[1], d[0]];
          add(e[0], e[1], (d[0] + m[0]) * hw, (d[1] + m[1]) * hw);
          add(e[0], e[1], (d[0] - m[0]) * hw, (d[1] - m[1]) * hw);
        }
      }
    }
  }
  cache.set(name, ext);
  return ext;
}

// The ink box in units at s px per unit: [x, y, w, h].
export function inkBox(name, s) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of extents(name)) {
    const x = e.x + e.ox / s, y = e.y + e.oy / s;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return [x0, y0, x1 - x0, y1 - y0];
}

// The scale that gives the ink box `area` px², the box at that scale (the icon's viewBox), and its size in px.
export function fit(name, area = AREA) {
  let lo = 0.1, hi = 10;
  for (let i = 0; i < 64; i++) {
    const s = (lo + hi) / 2, [, , w, h] = inkBox(name, s);
    if (w * h * s * s > area) hi = s; else lo = s;
  }
  const s = (lo + hi) / 2, box = inkBox(name, s);
  return { s, box: box.map((v) => Number(r2(v))), w: Number(r2(box[2] * s)), h: Number(r2(box[3] * s)) };
}
