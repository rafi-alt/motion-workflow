// The menu's preview: Kite's world, not our films (the designer, 2026-11-09). The land is a field of dots on an even grid (the
// closing scene's map, world.js), cropped to Kite's side of the world (Europe, Africa, Asia, Australia) with home,
// Bangladesh, as a wasabi point that holds still in every state. The link that is selected lights the signals that
// say where it goes, on the biggest cities the crop shows (signals.js):
//   Home      Kite's mark at home, its ring going out once
//   Work      views: films people watch
//   Services  all five signals, kinds in turn from west to east
//   Process   the seal: nothing is made until you approve the plan
//   FAQ       comments: questions
//   Book      LIVE at home, with the time it is in Dhaka now
// The map is drawn once per size, the first time the menu opens on a screen that shows the preview (a pointer that
// hovers and a window wider than 900px), so phones never pay for it. The marks pop out from home, nearest first: a
// mark's delay is half its distance in px, at most 360ms (cue.css, opacity and scale). Reduced motion and Pause motion
// show them lit, without the pop.
import { isLand } from './world.js';
import { GLYPHS, MARKS, HOME, CITIES } from './signals.js';

const tok = (name, fallback) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgba = (h, a) => `rgba(${hex(h).join(', ')}, ${a})`;
const r1 = (v) => Math.round(v * 10) / 10;

// A signal mark on a disc of the panel's plum, which clears the dots under it; strokes and fills in currentColor (wasabi).
const markSvg = (key) => {
  const paths = (GLYPHS[key] || GLYPHS.dot).map(([d, f, own, w = 2]) => (f
    ? `<path d="${d}" fill="currentColor"/>`
    : `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`)).join('');
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" style="fill:var(--surface-2)"/>${paths}</svg>`;
};
// Kite's mark (the logo, as build-cue.mjs draws it) turned 45°: the kite.
const KITE = '<svg viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(45 32 32)"><rect x="13" y="13" width="38" height="38" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="32" cy="32" r="11" fill="currentColor"/><g stroke="currentColor" stroke-width="2.5" style="fill:var(--surface-2)"><rect x="8.5" y="8.5" width="9" height="9"/><rect x="46.5" y="8.5" width="9" height="9"/><rect x="8.5" y="46.5" width="9" height="9"/><rect x="46.5" y="46.5" width="9" height="9"/></g></g></svg>';

// The time in Dhaka, as "4:12 pm".
const dhakaTime = () => {
  try {
    const parts = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka' }).formatToParts(new Date());
    return parts.map((p) => (p.type === 'dayPeriod' ? p.value.toLowerCase() : p.value)).join('').replace(/ /g, ' ');
  } catch { return ''; }
};

export function initMenuMap(frame) {
  const canvas = frame.querySelector('.menu__map');
  const layers = [...frame.querySelectorAll('.menu__pv[data-signal]')];
  if (!canvas || !layers.length) return () => {};
  const home = document.createElement('div');
  home.className = 'menu__home';
  home.setAttribute('aria-hidden', 'true');
  home.innerHTML = '<i></i>';
  frame.append(home);
  let size = '', clock = 0;

  const draw = () => {
    const W = frame.clientWidth, H = frame.clientHeight;
    if (!W || !H || `${W}x${H}` === size) return;
    size = `${W}x${H}`;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Kite's side of the world, not the whole of it (design review, 2026-11-09): from the Atlantic at 20°W east past
    // Japan, about 2.2 times the size the whole world was drawn at, so the land reads as land. The band from 72°N to
    // 38°S fills the frame's height, and the map is always at least 172° wide, so whatever the frame's shape it runs
    // off the screen's right edge (cue.css) and home sits right of centre. Dots on an even grid about 2.75° apart.
    const LON0 = -20, LAT_N = 72, LAT_S = -38;
    const k = Math.max(H / (LAT_N - LAT_S), W / 172); // px per degree
    const top = (LAT_N + LAT_S) / 2 + H / (2 * k); // the latitude at the frame's top edge
    const at = (lon, lat) => [(lon - LON0) * k, (top - lat) * k];
    const cell = Math.max(9, 2.75 * k);
    const [hx, hy] = at(HOME[0], HOME[1]);
    home.style.left = `${r1(hx)}px`; home.style.top = `${r1(hy)}px`;

    // Cities with room for a whole mark, biggest first; none on top of home or of its label.
    const ms = Math.min(28, Math.max(22, cell * 2.4)), sep = ms * 1.6;
    const spots = [];
    for (const [lon, lat] of CITIES) {
      const [x, y] = at(lon, lat);
      if (x < ms || x > W - ms || y < ms || y > H - ms) continue;
      if (Math.hypot(x - hx, y - hy) < ms * 2.6) continue;
      if (spots.some((o) => Math.hypot(o.x - x, o.y - y) < sep)) continue;
      spots.push({ x, y, lon, d: Math.hypot(x - hx, y - hy) });
    }
    // Each link's own set, so moving between links changes the picture, not only the marks' kind.
    const pick = (from, step, n) => spots.filter((_, i) => i >= from && (i - from) % step === 0).slice(0, n);
    const sets = {
      views: pick(0, 2, 8).map((o) => ({ ...o, key: 'views' })),
      bubble: pick(1, 2, 8).map((o) => ({ ...o, key: 'bubble' })),
      seal: pick(0, 3, 7).map((o) => ({ ...o, key: 'seal' })),
      all: spots.slice(0, 10).sort((p, q) => p.lon - q.lon).map((o, i) => ({ ...o, key: MARKS[i % MARKS.length] })),
    };

    // Land dots, cleared round every spot a mark can take, so a lit mark never sits on dots.
    const clear = [...new Set(Object.values(sets).flat())];
    const rc = ms * 0.66, rd = cell * 0.24;
    ctx.fillStyle = rgba(tok('--muted', '#bcaeb4'), 0.6);
    ctx.beginPath();
    for (let y = cell / 2; y < H; y += cell) {
      for (let x = cell / 2; x < W; x += cell) {
        if (!isLand(LON0 + x / k, top - y / k)) continue;
        if (clear.some((o) => Math.hypot(o.x - x, o.y - y) < rc)) continue;
        if (Math.hypot(hx - x, hy - y) < cell * 1.6) continue;
        ctx.moveTo(x + rd, y); ctx.arc(x, y, rd, 0, Math.PI * 2);
      }
    }
    ctx.fill();

    const mark = (o, key, extra = '') => `<span class="mm${extra}" style="left:${r1(o.x - ms / 2)}px;top:${r1(o.y - ms / 2)}px;width:${r1(ms)}px;height:${r1(ms)}px;--d:${Math.round(Math.min(360, o.d * 0.5))}ms">${markSvg(key)}</span>`;
    const big = ms * 1.7;
    for (const layer of layers) {
      const kind = layer.dataset.signal;
      if (kind === 'home') {
        // Kite's mark at home: the selection frame turned 45°, a handle on each corner, the dot at its centre.
        layer.innerHTML = `<span class="mm mm--home" style="left:${r1(hx - big / 2)}px;top:${r1(hy - big / 2)}px;width:${r1(big)}px;height:${r1(big)}px;--d:0ms">${KITE}</span><span class="menu__ring" style="left:${r1(hx)}px;top:${r1(hy)}px"></span><span class="menu__at" style="left:${r1(hx)}px;top:${r1(hy + big / 2 + 6)}px">Bangladesh</span>`;
      } else if (kind === 'live') {
        layer.innerHTML = `<span class="mm mm--live" style="left:${r1(hx - big / 2)}px;top:${r1(hy - big / 2)}px;width:${r1(big)}px;height:${r1(big)}px;--d:0ms">${markSvg('live')}</span><span class="menu__at" data-clock style="left:${r1(hx)}px;top:${r1(hy + big / 2 + 6)}px"></span>`;
      } else {
        layer.innerHTML = (sets[kind] || []).map((o) => mark(o, o.key)).join('');
      }
    }
    tick();
  };

  // Dhaka's time beside LIVE, kept current while the menu is open.
  const tick = () => {
    const t = dhakaTime();
    frame.querySelectorAll('[data-clock]').forEach((el) => { el.textContent = t ? `${t} in Dhaka` : 'Dhaka'; });
  };
  const ro = new ResizeObserver(() => draw());
  ro.observe(frame);
  draw();
  clock = setInterval(tick, 20000);
  return () => { ro.disconnect(); clearInterval(clock); };
}
