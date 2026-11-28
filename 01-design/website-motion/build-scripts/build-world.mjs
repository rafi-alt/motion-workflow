// The world under the closing scene's kite: Natural Earth's land (public domain), from world-atlas 2.0.2's
// land-110m.json (ISC; _source/map), rasterised to a 1° grid and written to site/assets/js/world.js.
// Run once, or after changing the grid: node scripts/build-world.mjs
// Grid: 360 columns (180°W → 180°E) by 142 rows (84°N → 58°S: Antarctica and the far north are left off).
// A cell is land when its centre is inside a land polygon.
import { readFileSync, writeFileSync } from 'node:fs';

const topo = JSON.parse(readFileSync('_source/map/land-110m.json', 'utf8'));
const { scale: [sx, sy], translate: [tx, ty] } = topo.transform;
// Decode the delta-encoded arcs into lon/lat points.
const arcs = topo.arcs.map((arc) => {
  let x = 0, y = 0;
  return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; });
});
const ring = (ids) => {
  const pts = [];
  for (const id of ids) {
    const a = id < 0 ? [...arcs[~id]].reverse() : arcs[id];
    for (let i = pts.length ? 1 : 0; i < a.length; i++) pts.push(a[i]);
  }
  return pts;
};
const rings = [];
for (const g of topo.objects.land.geometries) {
  const polys = g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : [];
  for (const poly of polys) for (const r of poly) rings.push(ring(r));
}
const W = 360, H = 142, LAT0 = 84;
// Rings that cross the 180° line-b (Russia's far east, Fiji) arrive stitched, so one edge can jump 360°. Each ring's
// longitudes are unwrapped to run continuously, filled on its own (even-odd), and its columns wrap round the world;
// rings are XORed together, so holes cut out of the land they sit in.
const unwrapped = rings.map((r) => {
  const out = [[...r[0]]];
  for (let i = 1; i < r.length; i++) {
    let x = r[i][0];
    const prev = out[i - 1][0];
    while (x - prev > 180) x -= 360;
    while (prev - x > 180) x += 360;
    out.push([x, r[i][1]]);
  }
  return out;
});
const bits = new Uint8Array(Math.ceil((W * H) / 8));
for (let j = 0; j < H; j++) {
  const lat = LAT0 - j - 0.5;
  for (const r of unwrapped) {
    const xs = [];
    for (let i = 0, n = r.length; i < n; i++) {
      const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % n];
      if ((y1 > lat) !== (y2 > lat)) xs.push(x1 + ((lat - y1) * (x2 - x1)) / (y2 - y1));
    }
    if (xs.length < 2) continue;
    xs.sort((p, q) => p - q);
    for (let i = 0; i < W; i++) {
      const c = -180 + i + 0.5;
      let hits = 0;
      for (let p = 0; p + 1 < xs.length; p += 2) for (const v of [c, c + 360, c - 360]) if (v >= xs[p] && v < xs[p + 1]) hits++;
      if (hits % 2) { const k = j * W + i; bits[k >> 3] ^= 1 << (k & 7); }
    }
  }
}
let land = 0;
for (let k = 0; k < W * H; k++) if ((bits[k >> 3] >> (k & 7)) & 1) land++;
const b64 = Buffer.from(bits).toString('base64');
writeFileSync('site/assets/js/world.js', `// Land on a 1° grid, 360 × 142 cells from 180°W and 84°N, one bit per cell (row by row, low bit first).
// Made by scripts/build-world.mjs from Natural Earth's land (public domain) via world-atlas 2.0.2. ${land} land cells.
export const WORLD = { w: ${W}, h: ${H}, lat0: ${LAT0}, bits: '${b64}' };
let cells = null;
export function isLand(lon, lat) {
  if (!cells) cells = Uint8Array.from(atob(WORLD.bits), (c) => c.charCodeAt(0));
  const i = Math.floor(lon + 180), j = Math.floor(WORLD.lat0 - lat);
  if (i < 0 || i >= WORLD.w || j < 0 || j >= WORLD.h) return false;
  const k = j * WORLD.w + i;
  return (cells[k >> 3] >> (k & 7)) & 1;
}
`);
console.log(`world: ${rings.length} rings, ${land} land cells of ${W * H}, ${b64.length} bytes`);
// A quick look, every 3rd cell: for the build log only.
let art = '';
for (let j = 0; j < H; j += 4) { let row = ''; for (let i = 0; i < W; i += 3) { const k = j * W + i; row += (bits[k >> 3] >> (k & 7)) & 1 ? '#' : ' '; } art += row.trimEnd() + '\n'; }
writeFileSync('_source/map/world-preview.txt', art);
