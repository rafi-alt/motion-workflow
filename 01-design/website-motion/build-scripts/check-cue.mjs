// npm run check : clicks through the built site in headless Edge and exits with 1 if anything breaks.
// Serve the site first with `npm run preview` (port 8123), or pass another port: node scripts/check-cue.mjs 8125
// CAL=user/event tries a Cal.com booking link on the home page before it goes into site.json (book.js takes ?cal=
// from the address on this machine only). BASE=https://project-kite.pages.dev runs the same checks on the live site.
import puppeteer from 'puppeteer-core';

const PORT = process.argv[2] || process.env.PORT || '8123';
const BASE = (process.env.BASE || `http://127.0.0.1:${PORT}`).replace(/\/+$/, '');
const HOME = `${BASE}/${process.env.CAL ? `?cal=${encodeURIComponent(process.env.CAL)}` : ''}`;
const EDGE = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const CRUISE = (-2.75 * Math.PI) / 180; // ring.js: the band's own turn, radians a second, which it always comes back to
let failed = 0;
const check = (name, ok, got) => {
  if (!ok) failed++;
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name.padEnd(38)} ${typeof got === 'string' ? got : JSON.stringify(got)}`);
};

const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--mute-audio', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.bringToFront();
const errors = [];
const watch = (p) => {
  p.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  p.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()}: ${r.url()}`); });
};
watch(page);
await page.evaluateOnNewDocument(() => { try { sessionStorage.setItem('kite-intro', '1'); } catch {} });
await page.setViewport({ width: 1440, height: 900 });

try {
  await page.goto(HOME, { waitUntil: 'networkidle2' });
} catch (e) {
  console.log(`Could not open ${BASE}/ (${e.message}). Start the preview first: npm run preview`);
  await browser.close();
  process.exit(1);
}
await wait(600);
let v;

// Header: the menu capsule at the top; scrolling down moves it, as one drop, into the pill at the foot (morph.js),
// and scrolling back to the top brings it home. At rest the moving layer is off and only one of the two shows.
const menuAt = () => page.evaluate(() => [document.querySelector('[data-pill]').classList.contains('is-shown'), document.querySelector('[data-capsule]').classList.contains('is-gone'), window.__morph?.state.phase, document.querySelector('.goo')?.classList.contains('is-on')]);
const settled = () => page.waitForFunction(() => window.__morph?.state.phase === 'rest', { timeout: 4000 }).then(() => true, () => false);
const moving = () => page.waitForFunction(() => window.__morph && window.__morph.state.phase !== 'rest', { timeout: 1500 }).then(() => true, () => false);
await page.waitForFunction(() => !!window.__morph, { timeout: 4000 }).catch(() => {});
v = await menuAt();
check('menu capsule at the top, pill hidden', v[0] === false && v[1] === false, v);
await page.evaluate(() => window.scrollTo(0, 1400));
v = [await moving(), await settled(), ...(await menuAt())];
check('scrolling down moves the capsule into the pill', v[0] && v[1] && v[2] === true && v[3] === true && v[4] === 'rest' && !v[5], v);
await page.evaluate(() => window.scrollTo(0, 0));
v = [await moving(), await settled(), ...(await menuAt())];
check('back at the top the capsule comes home', v[0] && v[1] && v[2] === false && v[3] === false && v[4] === 'rest' && !v[5], v);
await page.evaluate(() => window.scrollTo(0, 1400)); await moving(); await settled();
v = await menuAt();
check('pill shown after scrolling', v[0] === true, v);
v = await page.$eval('.nav .btn', (b) => (b.querySelector('.roll') ? b.querySelector('.visually-hidden')?.textContent : null));
check('letter roll keeps the button label', !!v, v);
// The share image (scripts/build-share.mjs draws it): the page names it at its own size, and it loads at that size.
v = await page.evaluate(async () => {
  const m = (p) => document.querySelector(`meta[property="${p}"]`)?.content || '';
  const img = new Image();
  img.src = m('og:image');
  await img.decode().catch(() => {});
  return [m('og:image').replace(/^https?:\/\/[^/]+/, ''), m('og:image:width'), m('og:image:height'), img.naturalWidth, img.naturalHeight, !!m('og:image:alt')];
});
check('the share image is named, 1200 x 630, and loads', /^\/media\/share\/og\.png\?v=[0-9a-f]{8}$/.test(v[0]) && v[1] === '1200' && v[2] === '630' && v[3] === 1200 && v[4] === 630 && v[5], v);

// The opening: all 22 films on a turning ring. A film under the pointer comes forward and plays its loop while the band
// turns on; a drag turns it, and it runs on and eases back into its own turn; the arrow keys bring the next film to the
// front; pressing a film opens the player.
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await settled(); await wait(1200);
v = await page.evaluate(() => { const r = document.querySelector('[data-ring]'); return [r?.classList.contains('is-ready'), r?.querySelectorAll('[data-ring-tile]').length, !!window.__ring]; });
check('the opening ring holds all 22 films', v[0] === true && v[1] === 22 && v[2], v);
const frontTile = () => page.evaluate(() => {
  const ring = document.querySelector('[data-ring]'), box = ring.getBoundingClientRect(), tiles = [...ring.querySelectorAll('[data-ring-tile]')];
  let best = null;
  for (const t of tiles) {
    const r = t.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < box.left + 40 || x > box.right - 40 || y < box.top + 40 || y > box.bottom - 40) continue;
    if (document.elementFromPoint(x, y)?.closest('[data-ring-tile]') !== t) continue;
    if (!best || r.width > best.w) best = { x, y, w: r.width, slug: t.dataset.openFilm, i: tiles.indexOf(t) };
  }
  return best;
});
// A scroll turns the ring too (the jump back to the top sends it round at about 6 films a second), so aim once it
// is back to cruising.
await page.waitForFunction(() => Math.abs(window.__ring.state.v) < 0.6, { timeout: 6000 }).catch(() => {});
// The band at rest (the designer, 2026-11-10): every film on screen plays at once (the line-up teaser has no loop, its
// footage flashes); each card keeps its film's shape, Apple's continuous corners cut into it; the film at the middle
// of the band stands nearest and is drawn over the rest; Kite's signals are drawn behind as dots, with no film
// column beside the band.
await page.waitForFunction(() => window.__ring.state.swing >= 1, { timeout: 8000 }).catch(() => {});
await wait(1200);
v = await page.evaluate(() => {
  const st = window.__ring.state, tiles = [...document.querySelectorAll('[data-ring-tile]')];
  const on = tiles.map((t, i) => i).filter((i) => st.out[i] === 0), loops = on.filter((i) => tiles[i].dataset.loop);
  return [on.length, loops.length, loops.filter((i) => { const l = tiles[i].querySelector('.ring__loop'); return l && !l.paused; }).length];
});
check('every film on screen plays at once', v[0] >= 7 && v[1] >= v[0] - 1 && v[2] === v[1], v);
v = await page.evaluate(() => {
  const tiles = [...document.querySelectorAll('[data-ring-tile]')];
  const shape = tiles.filter((t) => Math.abs(parseFloat(t.style.width) / parseFloat(t.style.height) / +t.dataset.ar - 1) < 0.02).length;
  const cut = tiles.filter((t) => getComputedStyle(t.querySelector('.ring__face')).clipPath.startsWith('path(')).length;
  return [tiles.length, shape, cut];
});
check('films keep their shape, squircle corners', v[1] === v[0] && v[2] === v[0], v);
v = await page.evaluate(() => {
  const st = window.__ring.state, tiles = [...document.querySelectorAll('[data-ring-tile]')];
  const on = tiles.map((t, i) => i).filter((i) => st.out[i] === 0), z = (i) => +tiles[i].style.zIndex;
  const pick = (better) => on.reduce((a, i) => (better(i, a) ? i : a), on[0]);
  const near = pick((i, a) => st.depth[i] < st.depth[a]), top = pick((i, a) => z(i) > z(a)), most = pick((i, a) => st.focus[i] > st.focus[a]);
  const mid = on.map((i) => st.depth[i]).sort((a, b) => a - b)[on.length >> 1];
  return [near, top, +st.focus[near].toFixed(2), +st.focus[most].toFixed(2), +(mid / st.depth[near]).toFixed(2)];
});
check('the middle film stands nearest, on top', v[0] === v[1] && v[3] > 0.45 && v[2] > v[3] - 0.15 && v[4] > 1.15, v);
v = await page.evaluate(() => {
  const c = document.querySelector('.hero__field'), g = c?.getContext('2d'), d = g ? g.getImageData(0, 0, c.width, c.height).data : [];
  let ink = 0;
  // A mark's dots are drawn at 75% (alpha 191), the field's at 50% (127): count the marks'.
  for (let k = 3; k < d.length; k += 4 * 7) if (d[k] > 160) ink++;
  return [!!c, document.querySelector('.hero__bits')?.classList.contains('is-lit'), ink, !!document.querySelector('.hero__now, .hero__word')];
});
check('signals drawn behind the band, no column', v[0] && v[1] && v[2] > 500 && !v[3], v);
// The slow light through the signals (the designer, 2026-11-10: "don't make it too overwhelming"): a copy of each mark's dots
// lies on its mark, numbered the band's way (right to left); on the band's clock the copies light in turn, never past
// the plum's full step, and the light holds while the band holds.
const glints = () => page.evaluate(() => {
  const field = document.querySelector('.hero__field').getBoundingClientRect();
  const at = [...document.querySelectorAll('.hero__glint')].map((el) => {
    const r = el.getBoundingClientRect();
    return { i: +el.dataset.order, x: r.left + r.width / 2, o: +getComputedStyle(el).opacity, fits: r.width > 60 && r.height > 60 && r.left >= field.left - 1 && r.right <= field.right + 1 && r.top >= field.top - 1 };
  });
  const way = at.slice().sort((a, b) => a.i - b.i).every((o, k, s) => k === 0 || o.x < s[k - 1].x);
  return [at.length, at.filter((o) => o.fits).length, way, at.sort((a, b) => a.i - b.i).map((o) => o.o), +window.__ring.state.light.toFixed(2)];
});
// The light starts as the band's swing ends, on the band's own time, which stood still while the opening was off screen.
await page.waitForFunction(() => window.__ring.state.light > 1.2, { timeout: 12000 }).catch(() => {});
v = await glints();
check('a slow light runs through the signals, the way the band turns', v[0] === 5 && v[1] === 5 && v[2] && v[3].some((o) => o > 0.1) && v[3].every((o) => o <= 1) && v[4] > 1, v);
await page.evaluate(() => window.__ring.hold(true)); await wait(400);
v = [await glints()]; await wait(700); v.push(await glints());
await page.evaluate(() => window.__ring.hold(false)); await wait(700);
v.push(await glints());
check('the light holds while the band holds', JSON.stringify(v[0].slice(3)) === JSON.stringify(v[1].slice(3)) && v[2][4] > v[1][4], v.map((o) => o.slice(3)));
let pt = await frontTile();
if (pt) {
  await page.mouse.move(pt.x - 60, pt.y - 40); await page.mouse.move(pt.x, pt.y, { steps: 4 }); await wait(1600);
  // The film that came forward under the pointer (it may be a neighbour of the one aimed at, lifted over it).
  v = await page.evaluate(([x, y]) => {
    const st = window.__ring.state, tiles = [...document.querySelectorAll('[data-ring-tile]')];
    const under = tiles.indexOf(document.elementFromPoint(x, y)?.closest('[data-ring-tile]'));
    return [st.hover, under, +st.v.toFixed(3), !!tiles[st.hover]?.querySelector('.ring__loop')];
  }, [pt.x, pt.y]);
  // Round seven (the designer: "don't make it stop, always keep it rotating"): the band turns on beneath the film.
  check('a film under the pointer comes forward and plays its loop, while the band turns on', v[0] >= 0 && v[0] === v[1] && Math.abs(v[2] - CRUISE) < 0.006 && v[3], v);
} else check('a film under the pointer comes forward and plays its loop, while the band turns on', false, 'no film could be reached');
// A drag 240px to the left: the band follows the hand, runs on after the release, and eases back into its own turn.
const s0 = await page.evaluate(() => window.__ring.state.spun);
const box = await page.$eval('[data-ring]', (r) => { const b = r.getBoundingClientRect(); return [b.left + b.width * 0.62, b.top + b.height * 0.5]; });
await page.mouse.move(box[0], box[1]); await page.mouse.down();
for (let k = 1; k <= 8; k++) { await page.mouse.move(box[0] - 30 * k, box[1] + 4 * k); await wait(16); }
await page.mouse.up();
v = [await page.evaluate(() => +window.__ring.state.v.toFixed(2))];
await wait(500);
v.push(await page.evaluate((s0) => +(window.__ring.state.spun - s0).toFixed(2), s0));
await wait(2500);
v.push(await page.evaluate(() => +window.__ring.state.v.toFixed(3)));
check('a drag turns the band, it runs on, then eases back into its own turn', v[0] < -0.5 && v[1] < -0.3 && Math.abs(v[2] - CRUISE) < 0.006, v);
await page.mouse.move(4, 4); await wait(400);
// Keys: Tab from the opening's last button (Pause motion, beside "See the work" since 27 November) lands on the film
// in front and frames it, and that film holds the front while it has the focus; the right arrow brings the next one
// round. A film only takes the band when the focus comes from the keyboard, so these are real key presses. Each look:
// the focused film, the ring's focus, the film in front, how far the focused film has come forward (0..1), the
// frame's opacity, the ring's speed.
await page.focus('.hero__actions > :last-child');
await page.keyboard.press('Tab'); await wait(900);
const keyAt = () => page.evaluate(() => {
  const tiles = [...document.querySelectorAll('[data-ring-tile]')], el = document.activeElement, st = window.__ring.state;
  const sel = el?.querySelector(':scope > .sel');
  return [tiles.indexOf(el), st.focusI, st.front, +(st.lift[tiles.indexOf(el)] ?? 0).toFixed(2), sel ? +(+getComputedStyle(sel).opacity).toFixed(2) : 0, +st.v.toFixed(3)];
});
v = await keyAt();
const keyed = v[0];
check('Tab lands on the film in front, framed', v[0] >= 0 && v[1] === v[0] && v[2] === v[0] && v[3] > 0.9 && v[4] > 0.9, v);
await wait(3000);
v = await keyAt();
check('the framed film holds the front', v[0] === keyed && v[1] === keyed && v[2] === keyed && Math.abs(v[5]) < 0.05 && v[4] > 0.9, v);
await page.keyboard.press('ArrowRight'); await wait(1600);
v = await keyAt();
check('the right arrow brings the next film round', keyed >= 0 && v[0] === (keyed + 1) % 22 && v[1] === v[0] && v[2] === v[0], v);
await page.evaluate(() => document.activeElement?.blur()); await wait(300);
pt = await frontTile();
check('a film on the ring can be pressed', !!pt, pt?.slug ?? null);
if (pt) {
  await page.mouse.move(pt.x, pt.y, { steps: 3 }); await wait(500);
  pt = (await frontTile()) || pt;
  await page.mouse.click(pt.x, pt.y); await wait(2500);
  v = await page.evaluate(() => [document.querySelector('#player').open, document.querySelector('#player video').readyState]);
  check('player opens and loads the film', v[0] === true && v[1] >= 2, v);
  const first = await page.$eval('[data-p-title]', (t) => t.textContent);
  await page.click('[data-p-next]'); await wait(1200);
  v = await page.$eval('[data-p-title]', (t) => t.textContent);
  check('Next moves to another film', v !== first, `${first} -> ${v}`);
  await page.keyboard.press('Escape'); await wait(900);
  v = await page.evaluate(() => [document.querySelector('#player').open, location.pathname]);
  check('Esc closes it and restores the address', v[0] === false && v[1] === '/', v);
}
await page.mouse.move(4, 4);

// Menu: opens from the pill, the preview follows the link under the pointer, Esc closes it
await page.evaluate(() => window.scrollTo(0, 1400)); await wait(700);
await page.click('[data-menu-open]'); await wait(900);
v = await page.$eval('#menu', (d) => d.open);
check('menu opens', v === true, v);
const pvLink = await page.$('#menu .menu__links a[data-pv="2"]');
await pvLink?.hover(); await wait(400);
v = await page.evaluate(() => [...document.querySelectorAll('#menu .menu__pv.is-on, #menu .menu__lines p.is-on')].map((el) => el.dataset.pv));
check('menu preview follows the pointer', v.length === 2 && v.every((x) => x === '2'), v);
await page.keyboard.press('Escape'); await wait(700);
v = await page.$eval('#menu', (d) => d.open);
check('menu closes with Esc', v === false, v);

// Brands: one looping band, a hidden copy for the loop, held still under the pointer
await page.evaluate(() => document.querySelector('.brands').scrollIntoView({ block: 'center' })); await wait(500);
const runState = () => page.evaluate(() => {
  const runs = document.querySelectorAll('[data-marquee] .marquee__run');
  const cs = getComputedStyle(runs[0]);
  return [runs.length, runs[0].querySelectorAll('.brand').length, runs[1]?.getAttribute('aria-hidden'), cs.animationName, cs.animationPlayState];
});
v = await runState();
check('brands loop in one band', v[0] === 2 && v[1] >= 10 && v[2] === 'true' && v[3] === 'marquee' && v[4] === 'running', v);
await page.hover('[data-marquee]'); await wait(300);
v = await runState();
check('the band holds still under the pointer', v[4] === 'paused', v[4]);
await page.mouse.move(4, 4);

// Process: six steps on one route, lit in order as they arrive (each one's line run on to the next disc), their
// titles and "You get" lines on shared rows
await page.evaluate(() => document.querySelector('[data-route]').scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(2600);
v = await page.evaluate(() => {
  const steps = [...document.querySelectorAll('[data-route] .route__step')];
  const spread = (a) => Math.max(...a) - Math.min(...a);
  const tops = (sel) => steps.map((s) => Math.round(s.querySelector(sel).getBoundingClientRect().top));
  const runs = steps.slice(0, -1).map((s) => getComputedStyle(s, '::after').transform);
  return {
    n: steps.length, icons: document.querySelectorAll('[data-route] .route__icon').length, lit: steps.filter((s) => s.classList.contains('is-lit')).length,
    runs: runs.filter((t) => t === 'none' || t === 'matrix(1, 0, 0, 1, 0, 0)').length,
    titles: spread(tops('.route__title')), gets: spread(tops('.route__get')), getH: spread(steps.map((s) => Math.round(s.querySelector('.route__get').getBoundingClientRect().height))),
  };
});
check('process: six steps lit along the route', v.n === 6 && v.icons === 6 && v.lit === 6 && v.runs === 5, v);
check('process: titles and "You get" lines share rows', v.titles <= 1 && v.gets <= 1 && v.getH <= 1, v);
// Each step is its name and what you get, at every width (the designer, 2026-11-15): no sentence on how, and the "You get" label
// is for screen readers only.
v = await page.evaluate(() => {
  const gets = [...document.querySelectorAll('[data-route] .route__get')];
  return [document.querySelectorAll('.route__text').length, gets.filter((g) => g.getBoundingClientRect().height > 0).length, Math.max(...gets.map((g) => g.firstElementChild.getBoundingClientRect().width))];
});
check('process: a name and what you get, no how', v[0] === 0 && v[1] === 6 && v[2] <= 1, v);

// The drawings before the services' names and the questions (the designer, 2026-11-15). Each one's signal is grey until its
// sheet or question is open, under the pointer or focused, then the accent; AI's kite keeps its own colour. One letter
// a drawing: A the accent, m grey, k the AI kite.
const glyphLights = (sel) => [...document.querySelectorAll(sel)].map((g) => {
  const s = g.querySelector('.g-sig'), k = g.querySelector('.g-ai');
  const c = s ? getComputedStyle(s)[s.classList.contains('g-fill') ? 'fill' : 'stroke'] : k ? getComputedStyle(k).stroke : '';
  return { 'rgb(233, 240, 86)': 'A', 'rgb(188, 174, 180)': 'm', 'rgb(255, 92, 52)': 'k' }[c] || '?';
}).join('');
// Where the words sit beside the drawings. For each service: how far its number's baseline is from its name's (the two
// are set alike, so their first letters' boxes share a bottom when the baselines meet) and how far the drawing's middle
// is from the middle of the name's first line; for the open sheet, where its lead and rows start against the name's
// left edge; for an open question, where its answer starts against the question's words. Measured from the layout: a
// sheet that hasn't come on screen yet still has its number lowered for its rise (40% of its size), so that is held off.
const placed = () => {
  const hold = document.head.appendChild(document.createElement('style'));
  hold.textContent = '.svc, .svc__n { transform: none !important; transition: none !important; }';
  const first = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t = w.nextNode();
    while (t && !t.textContent.trim()) t = w.nextNode();
    const i = t.textContent.search(/\S/), r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1);
    return r.getBoundingClientRect();
  };
  const out = { base: [], mid: [], edge: [], answer: null };
  for (const s of document.querySelectorAll('.svc')) {
    const name = s.querySelector('.svc__name'), nr = name.getBoundingClientRect(), g = s.querySelector('.svc__glyph').getBoundingClientRect();
    out.base.push(+(first(s.querySelector('.svc__n')).bottom - first(name).bottom).toFixed(1));
    out.mid.push(+(g.top + g.height / 2 - (nr.top + parseFloat(getComputedStyle(name).lineHeight) / 2)).toFixed(1));
    if (s.querySelector('.svc__btn').getAttribute('aria-expanded') === 'true') out.edge.push(Math.round(first(s.querySelector('.svc__lead')).left - nr.left), Math.round(s.querySelector('.svc__rows li').getBoundingClientRect().left - nr.left));
  }
  const q = document.querySelector('.qa[open]');
  if (q) out.answer = Math.round(first(q.querySelector('.qa__a')).left - first(q.querySelector('.qa__t')).left);
  hold.remove();
  return out;
};
const svcPlaced = (a) => a.base.every((d) => Math.abs(d) <= 1) && a.mid.every((d) => Math.abs(d) <= 1) && a.edge.length === 2 && a.edge.every((d) => Math.abs(d) <= 1);
const svcSay = (a) => `baselines ±${Math.max(...a.base.map(Math.abs))}, drawings ±${Math.max(...a.mid.map(Math.abs))}, lead/rows ${a.edge.join('/')}`;

// Services: the ten sheets fold, one open at a time (the designer, 2026-11-14), the first open as the page arrives. Each name is
// its sheet's button inside the heading; closed rows are hidden="until-found", so the browser's find opens their sheet.
const opened = () => page.evaluate(() => [...document.querySelectorAll('.svc__btn')].map((b) => (b.getAttribute('aria-expanded') === 'true' ? 1 : 0)).join(''));
v = await page.evaluate(() => {
  const sheets = [...document.querySelectorAll('.svc')];
  const wired = sheets.every((s) => { const b = s.querySelector('h3 > .svc__btn'), r = s.querySelector('.svc__items'); return !!b && !!r && b.getAttribute('aria-controls') === r.id; });
  return [sheets.length, wired, document.querySelectorAll('.svc__items[hidden="until-found"]').length];
});
v.push(await opened());
check('services: ten sheets fold, the first one open', v[0] === 10 && v[1] === true && v[2] === 9 && v[3] === '1000000000', v);
// A drawing before every name and every question, hidden from screen readers. Only the open sheet's is lit (it grows
// in as it lights), and one under the pointer.
v = await page.evaluate(() => [document.querySelectorAll('.svc__btn > .svc__glyph:first-child + .svc__name').length, document.querySelectorAll('.qa__q > .qa__glyph:first-child + .qa__t').length, [...document.querySelectorAll('.gl')].filter((g) => g.getAttribute('aria-hidden') !== 'true').length]);
check('a drawing before each service and question', v[0] === 10 && v[1] === 8 && v[2] === 0, v);
v = [await page.evaluate(glyphLights, '.svc__glyph'), await page.evaluate(() => getComputedStyle(document.querySelector('.svc .g-sig')).animationName)];
await page.hover('.svc:nth-child(2) .svc__name'); await wait(150);
v.push(await page.evaluate(glyphLights, '.svc__glyph'));
await page.mouse.move(4, 4); await wait(150);
check("services: the open sheet's drawing lit, and one pointed at", v[0] === 'Ammmmmkmmm' && v[1] === 'gl-lit' && v[2] === 'AAmmmmkmmm', v);
v = await page.evaluate(placed);
check('services: names on their numbers, drawings on the line', svcPlaced(v), svcSay(v));
// A closed sheet is its name alone (the designer, 2026-11-15): its lead folds with its rows, so under the name's line there is
// only the 20px before the next sheet (and 20px above it).
v = await page.evaluate(() => [...document.querySelectorAll('.svc')].filter((s) => s.querySelector('.svc__items[hidden]')).map((s) => Math.round(s.getBoundingClientRect().height - s.querySelector('.svc__btn').getBoundingClientRect().height)));
check('services: a closed sheet is its name alone', v.length === 9 && v.every((d) => d >= 39 && d <= 41), v);
// Pressing a closed sheet (its number, not its name) opens it and closes the open one above it, and the page moves by
// what that took away, so the sheet pressed stays where it was.
await page.evaluate(() => document.querySelector('.svc:nth-child(4)').scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(900);
const num4 = await page.evaluate(() => { const r = document.querySelector('.svc:nth-child(4) .svc__n').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, document.querySelector('.svc:nth-child(4) .svc__btn').getBoundingClientRect().top]; });
await page.mouse.click(num4[0], num4[1]); await wait(300);
v = [await opened(), await page.evaluate((top) => Math.round(document.querySelector('.svc:nth-child(4) .svc__btn').getBoundingClientRect().top - top), num4[2])];
check('services: a closed sheet opens in place, the open one closes', v[0] === '0001000000' && Math.abs(v[1]) <= 2, v);
// From the keyboard: the name closes its sheet and opens it again. The browser's find (beforematch) opens another.
await page.focus('.svc:nth-child(4) .svc__btn'); await page.keyboard.press('Enter'); await wait(200);
v = [await opened()];
await page.keyboard.press('Space'); await wait(200);
v.push(await opened());
await page.evaluate(() => document.querySelector('.svc:nth-child(7) .svc__items').dispatchEvent(new Event('beforematch'))); await wait(200);
v.push(await opened());
check('services: names open and close from the keys; find opens', v[0] === '0000000000' && v[1] === '0001000000' && v[2] === '0000001000', v);
// Without script nothing folds: every sheet shows its rows, and there is no plus (the page as read without cue.js).
v = await page.evaluate(() => {
  document.documentElement.classList.remove('js');
  const rows = [...document.querySelectorAll('.svc__items')].filter((o) => getComputedStyle(o).display !== 'none' && getComputedStyle(o).contentVisibility !== 'hidden' && o.getBoundingClientRect().height > 0).length;
  const plus = [...document.querySelectorAll('.svc__icon')].filter((i) => getComputedStyle(i).display !== 'none').length;
  document.documentElement.classList.add('js');
  return [rows, plus];
});
check('services: without script every sheet is open', v[0] === 10 && v[1] === 0, v);
// Each sheet's number branches out to its rows in one line (my sketch, 2026-11-10), drawn as the sheet comes near
// and opens; a row under the pointer lights its own way back to the number. Each sheet, opened in turn: rows / ways /
// turns. The last one stays open.
v = await page.evaluate(async () => {
  const sheets = [...document.querySelectorAll('.svc')], out = [];
  for (const s of sheets) {
    const b = s.querySelector('.svc__btn');
    if (b.getAttribute('aria-expanded') !== 'true') b.click();
    s.scrollIntoView({ block: 'center', behavior: 'instant' });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const t = s.querySelector(':scope > .svc__tree');
    out.push(t ? [s.querySelectorAll('.svc__items li').length, t.querySelectorAll('.svc__lit').length, (t.querySelector('.svc__limb').getAttribute('d') || '').split('A').length - 1] : null);
  }
  return out;
});
check('services: every number branches out to its rows', v.length > 0 && v.every((x) => x && x[0] > 0 && x[1] === x[0] && x[2] >= x[0]), v.map((x) => (x ? x.join('/') : 'none')).join(' '));
await wait(1200);
const row = await page.evaluate(() => { const r = [...document.querySelectorAll('.svc')].pop()?.querySelectorAll('.svc__items li')[1]?.getBoundingClientRect(); return r ? [r.left + 12, r.top + r.height / 2] : null; });
if (row) {
  await page.mouse.move(row[0], row[1], { steps: 3 }); await wait(400);
  v = await page.evaluate(() => {
    const lit = [...[...document.querySelectorAll('.svc')].pop().querySelectorAll('.svc__lit')];
    return [lit.findIndex((p) => p.classList.contains('is-lit')), document.querySelectorAll('.svc__lit.is-lit').length, +getComputedStyle(lit[1]).opacity];
  });
  await page.mouse.move(4, 4); await wait(300);
  v.push(await page.evaluate(() => document.querySelectorAll('.svc__lit.is-lit').length));
  check('services: a row under the pointer lights its way to the number', v[0] === 1 && v[1] === 1 && v[2] > 0.9 && v[3] === 0, v);
} else check('services: a row under the pointer lights its way to the number', false, 'no second row on the last sheet');

// Selected work: the photo ring turns live, and a photo opens in the large view
await page.evaluate(() => document.querySelector('[data-orb]')?.scrollIntoView({ block: 'center' })); await wait(2600);
v = await page.evaluate(() => { const o = document.querySelector('[data-orb]'); return o ? [o.classList.contains('is-live'), o.querySelectorAll('.orb__card').length] : null; });
check('photo ring is live with 16 photos', !!v && v[0] === true && v[1] === 16, v);
const front = await page.evaluate(() => {
  let best = null;
  for (const a of document.querySelectorAll('[data-orb] .orb__link')) {
    const r = a.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (r.width && document.elementFromPoint(x, y)?.closest('.orb__link') === a && (!best || r.width > best.w)) best = { x, y, w: r.width, i: a.dataset.orbI };
  }
  return best;
});
if (front) {
  await page.mouse.click(front.x, front.y); await wait(1200);
  v = await page.evaluate(() => [document.querySelector('#lightbox').open, document.querySelector('[data-lb-count]').textContent.trim()]);
  check('a photo opens in the large view', v[0] === true && /\d/.test(v[1]), [front.i, ...v]);
  const count = v[1];
  await page.click('#lightbox [data-lb-step="1"]'); await wait(900);
  v = await page.$eval('[data-lb-count]', (c) => c.textContent.trim());
  check('Next photo moves on', v !== count, `${count} -> ${v}`);
  await page.keyboard.press('Escape'); await wait(900);
  v = await page.$eval('#lightbox', (d) => d.open);
  check('Esc closes the large view', v === false, v);
} else check('a photo opens in the large view', false, 'no photo could be pressed');

// FAQ: one answer open at a time
// 'instant': the page scrolls smoothly, and a click while it still moves can land on the wrong question.
await page.evaluate(() => document.querySelector('#faq').scrollIntoView({ behavior: 'instant' })); await wait(600);
await page.click('.qa:nth-child(2) summary'); await wait(500);
await page.click('.qa:nth-child(3) summary'); await wait(500);
v = await page.$$eval('.qa', (q) => q.map((d) => (d.open ? 1 : 0)).join(''));
check('FAQ keeps one answer open', v.split('1').length === 2 && v[2] === '1', v);
v = [await page.evaluate(glyphLights, '.qa__glyph'), (await page.evaluate(placed)).answer];
check("FAQ: the open question's drawing lit, answer under its words", v[0] === 'mmAmkmmm' && Math.abs(v[1]) <= 1, v);

// Booking: the calendar, or Cal.com's scheduler once site.json has a cal link (which gives way to the calendar if
// Cal.com hasn't drawn in 8s, so either way something bookable is on the page).
v = await page.evaluate(async () => {
  const el = document.querySelector('[data-book]');
  if (!el) return null;
  if (!el.dataset.calState) return ['calendar', el.querySelectorAll('button').length]; // book.js sets it for Cal.com
  el.scrollIntoView({ block: 'center' });
  for (let i = 0; i < 60 && !['ready', 'fallback'].includes(el.dataset.calState); i++) await new Promise((r) => setTimeout(r, 250));
  return [el.dataset.calState || 'none', el.dataset.calState === 'ready' ? el.querySelectorAll('iframe').length : el.querySelectorAll('button').length];
});
check('booking calendar renders', !!v && (v[0] === 'ready' ? v[1] >= 1 : v[1] >= 20), v);
// Cal.com starts early (the designer, 2026-11-15: "this thing takes really lot time to load"): 2 s after the band in the
// opening has arrived it draws out of sight, so the visitor who reaches the booking finds it ready; not before, as on a
// phone Cal.com's first seconds of work stopped the band mid-swing. A browser that asks to save data waits for the
// booking, or for a Book a call link to be pointed at.
if (v?.[0] === 'ready') {
  const visit = async (saveData) => {
    const p = await browser.newPage();
    await p.bringToFront(); // the band only turns, and so only arrives, on a page in front
    watch(p);
    await p.evaluateOnNewDocument((saveData) => {
      try { sessionStorage.setItem('kite-intro', '1'); } catch {}
      if (saveData) Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true, effectiveType: '4g' } });
      window.__calTimes = 0; // when Cal.com's times came in
      window.__band = 0; window.__calJs = 0; // when the band arrived (ring.js) and embed.js was added
      document.addEventListener('ring:arrived', () => { window.__band = performance.now(); }, true);
      new MutationObserver(() => { if (!window.__calJs && document.querySelector('script[src*="cal.com/embed"]')) window.__calJs = performance.now(); })
        .observe(document, { childList: true, subtree: true });
      addEventListener('message', (e) => {
        if (!window.__calTimes && /^https:\/\/([\w-]+\.)*cal\.com$/.test(e.origin) && /:(bookerReady|slotsFetched)$/.test(e.data?.fullType || '')) window.__calTimes = performance.now();
      });
    }, saveData);
    await p.setViewport({ width: 1440, height: 900 });
    await p.goto(HOME, { waitUntil: 'load' });
    return p;
  };
  const embedded = (p) => p.evaluate(() => [!!document.querySelector('script[src*="cal.com/embed"]'), document.querySelector('[data-book]').dataset.calState]);
  let p = await visit(false);
  await p.waitForFunction(() => window.__calTimes > 0, { timeout: 20000 }).catch(() => {});
  const band = await p.evaluate(() => [Math.round(window.__band), Math.round(window.__calJs)]);
  check('Cal.com waits for the band to arrive', band[0] > 0 && band[1] - band[0] >= 1900, band);
  v = await embedded(p);
  v.push(await p.evaluate(async () => {
    const el = document.querySelector('[data-book]');
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const t0 = performance.now();
    for (let i = 0; i < 80 && el.dataset.calState !== 'ready'; i++) await new Promise((r) => setTimeout(r, 50));
    return [el.dataset.calState, Math.round(performance.now() - t0), Math.round(window.__calTimes)];
  }));
  await p.close();
  check('Cal.com is drawn before it is reached', v[0] === true && v[1] === 'loading' && v[2][0] === 'ready' && v[2][1] < 1500 && v[2][2] > 0, v);
  p = await visit(true);
  await wait(4500);
  v = await embedded(p);
  const at = await p.evaluate(() => { const r = document.querySelector('.nav__end a[href$="#book"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await p.mouse.move(at[0], at[1], { steps: 4 }); await wait(300);
  v.push(...(await embedded(p)));
  await p.close();
  check('saving data, Cal.com waits for a link', v[0] === false && v[1] === 'waiting' && v[2] === true && v[3] === 'loading', v);
}
// Booked (the designer, 2026-11-14): once Cal.com books a call, the widget folds to a note with the call's day and time, kept
// in this browser until the call ends, and "Book another call" brings the scheduler back. No call is booked here: the
// checks send the event book.js sends once Cal.com has booked one, for a time three days on.
const booking = await page.evaluate(() => { const s = Math.ceil(Date.now() / 18e5) * 18e5 + 3 * 864e5; return { start: new Date(s).toISOString(), end: new Date(s + 18e5).toISOString() }; });
v = await page.evaluate(async (d) => {
  const el = document.querySelector('[data-book]');
  el.dispatchEvent(new CustomEvent('book:booked', { bubbles: true, detail: d }));
  await new Promise((r) => setTimeout(r, 300));
  const done = el.querySelector(':scope > .book__done');
  return [[...el.children].filter((c) => getComputedStyle(c).display !== 'none').map((c) => c.className).join(' '), done?.querySelector('.book__done-title')?.textContent, /\d:\d\d/.test(done?.querySelector('.book__done-when')?.textContent || ''), localStorage.getItem('kite-booked') === JSON.stringify(d), document.activeElement?.className];
}, booking);
check('a booked call folds the booking to a note', v[0] === 'book__done' && v[1] === 'Your call is booked' && v[2] && v[3] && v[4] === 'book__done-title', v);
{ // Back on another visit before the call: the note again, and Cal.com waits until another call is wanted.
  const later = await browser.newPage();
  watch(later);
  await later.evaluateOnNewDocument(() => { try { sessionStorage.setItem('kite-intro', '1'); } catch {} });
  await later.setViewport({ width: 1440, height: 900 });
  await later.goto(HOME, { waitUntil: 'networkidle2' });
  await later.evaluate(() => document.querySelector('[data-book]').scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(800);
  v = await later.evaluate(() => { const el = document.querySelector('[data-book]'); return [el.querySelector('.book__done-title')?.textContent, el.querySelectorAll('iframe').length, !!document.querySelector('script[src*="cal.com/embed"]')]; });
  await later.click('.book__again');
  v.push(await later.evaluate(async () => {
    const el = document.querySelector('[data-book]');
    for (let i = 0; i < 60 && !['ready', 'fallback'].includes(el.dataset.calState); i++) await new Promise((r) => setTimeout(r, 250));
    return [el.dataset.calState || 'none', !el.querySelector('.book__done')];
  }));
  await later.close();
  check('a call booked earlier keeps the note; Cal.com waits', v[0] === 'You booked a call' && v[1] === 0 && v[2] === false && ['ready', 'fallback'].includes(v[3][0]) && v[3][1] === true, v);
}
await page.bringToFront();
// And here, where the call was just booked: "Book another call" brings the scheduler back, its card in focus.
await page.click('[data-book] .book__again');
v = await page.evaluate(async () => {
  const el = document.querySelector('[data-book]');
  for (let i = 0; i < 60 && el.dataset.calState && !['ready', 'fallback'].includes(el.dataset.calState); i++) await new Promise((r) => setTimeout(r, 250));
  const shown = [...el.children].filter((c) => getComputedStyle(c).display !== 'none').map((c) => c.className).join(' ');
  localStorage.removeItem('kite-booked');
  return [el.dataset.calState || 'calendar', shown, document.activeElement?.className];
});
check('Book another call brings the scheduler back', ['ready', 'fallback', 'calendar'].includes(v[0]) && v[1] !== '' && !v[1].includes('book__done') && v[2] === 'book__title', v);

// Pause motion: the round button under the opening's column and the footer's button share one state.
await page.click('.hero__pause'); await wait(300);
v = await page.evaluate(() => [document.documentElement.classList.contains('is-still'), document.querySelector('.hero__pause').getAttribute('aria-label'), +window.__ring.state.v.toFixed(3), getComputedStyle(document.querySelector('.marquee__run')).animationName, getComputedStyle(document.documentElement).scrollBehavior, getComputedStyle(document.querySelector('.roll__row > span')).transitionDuration, document.querySelector('.foot__motion').textContent.trim(), window.__ring.state.playing, [...document.querySelectorAll('.hero__glint')].filter((g) => getComputedStyle(g).opacity !== '0').length]);
check('Pause motion stops the ring, its films, the band and the light behind; links jump and letters swap without rolling', v[0] === true && v[1] === 'Play motion' && v[2] === 0 && v[3] === 'none' && v[4] === 'auto' && v[5] === '0s' && v[6] === 'Play motion' && v[7] === 0 && v[8] === 0, v);
// The footer is drawn only once it is near the window (content-visibility), and puppeteer presses in the same frame as
// its jump down to the button, before the footer is drawn and can take a press: bring it up first, as a reader does.
await page.$eval('.foot__motion', (b) => b.scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(150);
await page.click('.foot__motion'); await wait(200);
v = await page.evaluate(() => [document.documentElement.classList.contains('is-still'), document.querySelector('.hero__pause').getAttribute('aria-label'), document.querySelector('.foot__motion').textContent.trim()]);
check("the footer's Play motion starts it again", v[0] === false && v[1] === 'Pause motion' && v[2] === 'Pause motion', v);

// Benefit icons: each drawn at one area (46 x 46 px at full size), so the titles in a row start on one line. The
// title's place is measured inside its card, so a card still sliding in doesn't count against it.
v = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('.cards .card')];
  const areas = cards.map((c) => { const r = c.querySelector('.card__icon').getBoundingClientRect(); return Math.round(r.width * r.height); });
  const rows = {};
  for (const c of cards) (rows[c.offsetTop] ||= []).push(c.querySelector('.card__title').getBoundingClientRect().top - c.getBoundingClientRect().top);
  return { areas, spread: Object.values(rows).map((t) => Math.round(Math.max(...t) - Math.min(...t))) };
});
check('benefit icons share one area', v.areas.length === 8 && v.areas.every((a) => Math.abs(a - 2116) <= 64), v.areas);
check('card titles line up in each row', v.spread.length > 0 && v.spread.every((d) => d <= 1), v.spread);

// Brands: a name set in type (no logo file yet) never sits next to another, the loop's seam included
v = await page.evaluate(() => [...document.querySelector('[data-marquee] .marquee__run').querySelectorAll('.brand')].map((b) => (b.querySelector('.brand__name') ? 'T' : 'L')).join(''));
check('type-only brands never side by side', v.length >= 10 && !(v + v[0]).includes('TT'), v);

// Frame in the pill: drawn by frame.js (under, body with frame and face, over)
const frot = 'parseFloat(/rotate\\(([-\\d.]+)/.exec(document.querySelector(".pill__mark .frame-svg")?.children[1]?.children[0]?.firstElementChild?.getAttribute("transform") || "")?.[1])';
v = await page.evaluate(() => { const s = document.querySelector('.pill__mark .frame-svg'); return s ? [...s.children].map((c) => c.tagName).join(',') : null; });
check('Frame is drawn in the pill', v === 'g,g,g', v);

// A menu link to another part of the page turns Frame into a kite (its frame at 45°) until the page stops
await page.evaluate(() => window.scrollTo(0, 1400)); await wait(900);
await page.click('[data-menu-open]'); await wait(900);
await page.click('#menu .menu__links a[href="/#faq"]');
const top = await page.evaluate(`new Promise((done) => {
  let top = -1; const t0 = performance.now();
  const id = setInterval(() => { top = Math.max(top, ${frot} || 0); if (performance.now() - t0 > 1500) { clearInterval(id); done(top); } }, 40);
})`);
const landed = await page.waitForFunction(`Math.abs(${frot}) < 0.5`, { timeout: 5000 }).then(() => true, () => false);
check('menu link: Frame flies as a kite, lands', top >= 44.5 && landed, [top, landed]);

// The closing scene: the plain pill is tossed up and opens into the wing over the dotted map
await page.evaluate(() => { const b = document.querySelector('[data-fly]').getBoundingClientRect(); window.scrollTo({ top: b.top + scrollY - 24, behavior: 'instant' }); });
await wait(3400);
const fly = (fn, arg) => page.evaluate(fn, arg);
v = await fly(() => { const root = document.querySelector('[data-fly]'), f = root.flyScene; return f ? [f.bloomAt() !== null, +f.state.open.toFixed(2), f.label(), !!root.querySelector('.fly__wing')?.getAttribute('d'), !!root.querySelector('.fly__home span')] : null; });
check('the wing opens over the map, plain until a name is typed', !!v && v[0] && v[1] >= 0.99 && v[2] === '' && v[3] && v[4], v);
// Kite's signals on the map: how many, and how many sit on the wing, near the line (closer than half a mark and
// 4px), on Frame or on home's name, at rest.
const sigClear = () => {
  const root = document.querySelector('[data-fly]'), f = root.flyScene;
  f.settle();
  const marks = f.marks(), half = f.markSize() / 2, sr = root.querySelector('[data-fly-stage]').getBoundingClientRect();
  const boxes = [root.querySelector('.fly__home span'), root.querySelector('.fly__svg svg')].map((e) => e.getBoundingClientRect());
  const line = root.querySelector('.fly__svg > path'), L = line.getTotalLength(), m = line.getScreenCTM();
  const pts = Array.from({ length: 301 }, (_, i) => line.getPointAtLength((L * i) / 300).matrixTransform(m));
  let bad = 0;
  for (const o of marks) {
    const x = sr.left + o.x, y = sr.top + o.y;
    const onWing = document.elementsFromPoint(x, y).some((e) => e.classList?.contains('fly__wing'));
    const onLine = pts.some((p) => Math.hypot(p.x - x, p.y - y) < half + 4);
    const onBox = boxes.some((b) => x + half > b.left && x - half < b.right && y + half > b.top && y - half < b.bottom);
    if (onWing || onLine || onBox) bad++;
  }
  return [marks.length, bad];
};
v = await fly(sigClear);
check('signals on the map, clear of the wing, the line, Frame and home', v[0] >= 10 && v[1] === 0, v);
// Home's name is clear of the wing and of the line down to Frame (measured at rest, without the breeze).
v = await fly(() => {
  const root = document.querySelector('[data-fly]'); root.flyScene.settle();
  const lab = root.querySelector('.fly__home span').getBoundingClientRect(), w = root.querySelector('.fly__wing').getBoundingClientRect();
  const line = root.querySelector('.fly__svg > path'), L = line.getTotalLength(), m = line.getScreenCTM();
  let hits = 0;
  for (let i = 0; i <= 200; i++) { const p = line.getPointAtLength((L * i) / 200).matrixTransform(m); if (p.x > lab.left - 2 && p.x < lab.right + 2 && p.y > lab.top - 2 && p.y < lab.bottom + 2) hits++; }
  return [hits, lab.right > w.left && lab.left < w.right && lab.bottom > w.top && lab.top < w.bottom];
});
check("home's name clear of the wing and the line", v[0] === 0 && v[1] === false, v);
await page.focus('[data-fly-name]'); await page.keyboard.type('Tea Garden Co'); await wait(250);
v = await fly(() => { const b = document.querySelector('[data-fly-book]'); return [document.querySelector('[data-fly]').flyScene.label(), b.querySelector('.visually-hidden')?.textContent, b.querySelectorAll('.roll__row').length]; });
check('the typed name goes on the kite and button', v[0] === 'Tea Garden Co' && v[1] === 'Book a call about Tea Garden Co' && v[2] === 2, v);
// The name sends one wave out from home once typing stops for 700ms: nothing lit while it is typed, the signals near
// home flaring a quarter second into the wave, all of them lit 1.2s later. To a screen reader the stage is a picture
// named with the brand.
v = [await fly(() => document.querySelector('[data-fly]').flyScene.marks().filter((o) => o.lit).length)];
await wait(700);
v.push(await fly(() => document.querySelector('[data-fly]').flyScene.marks().filter((o) => o.hot).length));
await wait(1200);
v.push(await fly(() => { const ms = document.querySelector('[data-fly]').flyScene.marks(); return [ms.length, ms.filter((o) => o.lit).length]; }));
v.push(await fly(() => { const s = document.querySelector('[data-fly-stage]'); return `${s.getAttribute('role')}: ${s.getAttribute('aria-label')}`; }));
check('a typed name sends one wave out from home once typing stops, and lights the signals', v[0] === 0 && v[1] > 0 && v[2][0] > 0 && v[2][1] === v[2][0] && /^img: .*Tea Garden Co/.test(v[3] || ''), v);
// A mouse resting on a signal keeps it lit past a flare's 400ms; moved off the scene, it lets it go.
const sigAt = await fly(() => { const root = document.querySelector('[data-fly]'), sr = root.querySelector('[data-fly-stage]').getBoundingClientRect(), o = root.flyScene.marks()[0]; return [sr.left + o.x, sr.top + o.y]; });
await page.mouse.move(sigAt[0] - 80, sigAt[1]); await page.mouse.move(sigAt[0], sigAt[1], { steps: 5 }); await wait(900);
v = [await fly(() => document.querySelector('[data-fly]').flyScene.marks()[0].hot)];
await page.mouse.move(sigAt[0], 4, { steps: 5 }); await wait(400);
v.push(await fly(() => document.querySelector('[data-fly]').flyScene.marks()[0].hot));
check('a mouse resting on a signal keeps it lit, and lets it go as it leaves', v[0] === true && v[1] === false, v);
// A name over 16 characters stays on the kite only; the button keeps its plain label. Then back to the short one.
v = await fly(() => { const i = document.querySelector('[data-fly-name]'); i.value = 'Padma River Tea Company'; i.dispatchEvent(new Event('input')); return [document.querySelector('[data-fly]').flyScene.label(), document.querySelector('[data-fly-book] .visually-hidden')?.textContent]; });
check('a long name stays on the kite only', /^Padma River/.test(v[0] || '') && v[1] === 'Book a call', v);
v = await fly(() => { const i = document.querySelector('[data-fly-name]'); i.value = ''; i.dispatchEvent(new Event('input')); const f = document.querySelector('[data-fly]').flyScene; return [f.label(), f.marks().filter((o) => o.lit).length]; });
check('with the name cleared the wing is plain and the signals dim', v[0] === '' && v[1] === 0, v);
await fly(() => { const i = document.querySelector('[data-fly-name]'); i.value = 'Tea Garden Co'; i.dispatchEvent(new Event('input')); }); await wait(250);
await page.click('[data-fly-book]'); await wait(1200);
// The note: in the calendar's note field, or in Cal.com's notes (the scheduler's address carries it).
v = await page.evaluate(async () => {
  const el = document.querySelector('[data-book]');
  if (!el?.dataset.calState || el.dataset.calState === 'fallback') return el?.querySelector('textarea[name="note"]')?.value ?? null;
  // Cal.com takes a note only as the scheduler opens, so book.js reopens it with the note: wait for that.
  for (let i = 0; i < 40 && !/[?&]notes=/.test(el.querySelector('iframe')?.src || ''); i++) await new Promise((r) => setTimeout(r, 250));
  return new URL(el.querySelector('iframe')?.src || 'about:blank').searchParams.get('notes');
});
check('the button writes the name in the note', v === 'Brand: Tea Garden Co', v);

// Work page: filter and player
await page.goto(`${BASE}/work/`, { waitUntil: 'networkidle2' }); await wait(500);
const total = await page.$$eval('.wgrid > .wcard', (c) => c.length);
// The SaaS section (27 November): every SaaS film there, none below, the grids' rows full, and a filter that empties a
// section hides it.
const secs = () => page.evaluate(() => [...document.querySelectorAll('[data-wsec]')].map((s) => {
  const shown = [...s.querySelectorAll('.wcard:not([hidden])')], g = s.querySelector('.wgrid');
  const cols = getComputedStyle(g).gridTemplateColumns.split(' ').length;
  const rows = new Map(); for (const c of shown) { const t = Math.round(c.getBoundingClientRect().top); rows.set(t, (rows.get(t) || 0) + 1); }
  const wide = shown[0] ? shown[0].offsetWidth > g.offsetWidth * 0.9 : false; // the first film spans the row
  return { hidden: s.hidden, n: shown.length, saas: shown.filter((c) => c.dataset.filters.split(' ').includes('saas')).length, count: s.querySelector('[data-wsec-n]').textContent, cols, wide, rows: [...rows.values()] };
}));
// Every row full, except a first row that is one film spanning the whole row.
const full = (s) => s.rows.every((r, i) => r === s.cols || (i === 0 && r === 1 && s.wide));
v = await secs();
check('work page: SaaS section first, three across', v.length === 2 && v[0].n === v[0].saas && v[0].n > 0 && v[1].saas === 0 && v[0].n + v[1].n === total && v[0].cols === 3 && v[1].cols === 2, v.map((s) => [s.n, s.saas, s.cols]));
check('work page: no film alone on a row', v.every(full), v.map((s) => `${s.wide ? 'wide ' : ''}${s.rows.join(',')}`));
// Every filter in turn: a section shows only while it has a film, its count is the films it shows, and at least one
// filter empties a section (which films are SaaS changes, so no filter is named here).
const byFilter = [];
for (const f of await page.$$eval('[data-filter]', (b) => b.map((x) => x.dataset.filter))) {
  await page.click(`[data-filter="${f}"]`); await wait(300);
  byFilter.push([f, await secs()]);
}
check('work page: a filter hides an empty section',
  byFilter.every(([, ss]) => ss.every((s) => s.hidden === (s.n === 0) && (s.hidden || s.count === String(s.n)))) && byFilter.some(([, ss]) => ss.some((s) => s.hidden)),
  byFilter.map(([f, ss]) => `${f} ${ss.map((s) => (s.hidden ? '-' : s.n)).join('/')}`).join(', '));
await page.click('[data-filter="saas"]'); await wait(400);
v = await page.evaluate(() => [document.querySelectorAll('.wgrid > .wcard:not([hidden])').length, document.querySelector('[data-filter-status]').textContent]);
check('work page: SaaS filter', v[0] > 0 && v[0] < total, [total, ...v]);
await page.click('.wgrid > .wcard:not([hidden]) .tile__frame'); await wait(1800);
v = await page.evaluate(() => [document.querySelector('#player').open, document.querySelector('[data-p-title]').textContent]);
check('work page: player opens', v[0] === true, v);
await page.keyboard.press('Escape'); await wait(600);
// A film's own page (/work/<slug>/), not the Work page or a part of it (Frame's panel links to /work/#saas-films).
const film = await page.evaluate(() => [...document.querySelectorAll('a[href^="/work/"]')].map((a) => a.getAttribute('href')).find((h) => /^\/work\/[\w-]+\/$/.test(h)));

// A film page
await page.goto(`${BASE}${film}`, { waitUntil: 'networkidle2' }); await wait(500);
await page.evaluate(() => document.querySelector('.watch__video').play().catch(() => {})); await wait(2500);
v = await page.$eval('.watch__video', (el) => [el.readyState, el.paused, +el.currentTime.toFixed(2)]);
check(`film page plays (${film})`, v[0] >= 2 && v[2] > 0, v);

// Frame's lines: as the brands come up, Frame types its line beside the cursor, a word at a time, once a session.
// The line waits for the menu's move to the foot, so the first look is a quarter second after the bubble opens.
const talk = await browser.newPage();
watch(talk);
await talk.evaluateOnNewDocument(() => { try { sessionStorage.setItem('kite-intro', '1'); sessionStorage.setItem('kite-hello', '1'); } catch {} });
await talk.setViewport({ width: 1440, height: 900 });
await talk.goto(`${BASE}/`, { waitUntil: 'networkidle2' }); await wait(600);
await talk.mouse.move(820, 440); await talk.mouse.move(880, 470, { steps: 5 });
await talk.evaluate(() => { const b = document.querySelector('.brands').getBoundingClientRect(); window.scrollTo({ top: b.top + scrollY - innerHeight * 0.5, behavior: 'instant' }); });
await talk.mouse.move(881, 470, { steps: 2 });
const said = () => talk.evaluate(() => { const b = document.querySelector('.fbuddy__say'); return [b?.classList.contains('is-saying'), b?.querySelectorAll('.say__w.is-on').length || 0, b?.querySelectorAll('.say__w').length || 0, b?.textContent || '', sessionStorage.getItem('kite-lines')]; });
v = [await talk.waitForFunction(() => document.querySelector('.fbuddy__say.is-saying'), { timeout: 5000 }).then(() => wait(250)).then(said, said)];
// Then its last word. A line of two sentences pauses at the full stop: "These go round all day. I keep count." takes
// about 1.87 s to type, longer than the 1.5 s this once waited, so the check waits for the word itself (up to 4 s).
await talk.waitForFunction(() => { const w = document.querySelectorAll('.fbuddy__say .say__w'); return w.length > 0 && [...w].every((x) => x.classList.contains('is-on')); }, { timeout: 4000 }).catch(() => {});
v.push(await said());
check('Frame types its line beside the cursor', v[0][0] && v[0][1] > 0 && v[0][1] < v[0][2] && v[1][1] === v[1][2] && /Spot a brand|I know all of these|go round all day|I wave every time|I know that one/.test(v[1][3]) && /"brands"/.test(v[1][4] || ''), v.map((x) => x.slice(0, 4)));
await talk.close();
// Frame remembers the lines it has said (localStorage kite-heard, kept between visits): on the next visit the brands
// bring a line it hasn't said yet, and none is remembered twice.
const firstLine = v[1][3];
const next = await browser.newPage();
watch(next);
await next.evaluateOnNewDocument(() => { try { sessionStorage.setItem('kite-intro', '1'); sessionStorage.setItem('kite-hello', '1'); } catch {} });
await next.setViewport({ width: 1440, height: 900 });
await next.goto(`${BASE}/`, { waitUntil: 'networkidle2' }); await wait(600);
await next.mouse.move(820, 440); await next.mouse.move(880, 470, { steps: 5 });
await next.evaluate(() => { const b = document.querySelector('.brands').getBoundingClientRect(); window.scrollTo({ top: b.top + scrollY - innerHeight * 0.5, behavior: 'instant' }); });
await next.mouse.move(881, 470, { steps: 2 });
v = await next.waitForFunction(() => document.querySelector('.fbuddy__say.is-saying'), { timeout: 5000 })
  .then(() => next.evaluate(() => [document.querySelector('.fbuddy__say').textContent, (JSON.parse(localStorage.getItem('kite-heard') || '{}') || {}).brands || []]), () => null);
check('on the next visit Frame says a line it has not said yet', !!v && !!firstLine && v[0] !== firstLine && v[1].length >= 2 && new Set(v[1]).size === v[1].length, [firstLine, ...(v || [])]);
await next.close();

// Reduced motion: the process route is lit and still, and the closing scene shows its finished frame and holds it
const calm = await browser.newPage();
watch(calm);
await calm.evaluateOnNewDocument(() => { try { sessionStorage.setItem('kite-intro', '1'); sessionStorage.setItem('kite-hello', '1'); } catch {} });
await calm.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await calm.setViewport({ width: 1440, height: 900 });
await calm.goto(`${BASE}/`, { waitUntil: 'networkidle2' });
await calm.evaluate(() => document.querySelector('[data-route]').scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(500);
v = await calm.evaluate(() => {
  const r = document.querySelector('[data-route]'), sig = [...r.querySelectorAll('.ri__sig, .ri__sig *')];
  const runs = [...r.querySelectorAll('.route__step')].slice(0, -1).map((s) => getComputedStyle(s, '::after').transform);
  return [r.classList.contains('is-waiting'), sig.filter((e) => getComputedStyle(e).opacity !== '1' || getComputedStyle(e).animationName !== 'none').length, runs.filter((t) => t === 'none').length];
});
check('reduced motion: process route lit and still', v[0] === false && v[1] === 0 && v[2] === 5, v);
v = [await calm.evaluate(() => [...document.querySelectorAll('.gl .g-sig')].filter((e) => getComputedStyle(e).animationName !== 'none').length), await calm.evaluate(glyphLights, '.svc__glyph')];
check("reduced motion: the open sheet's drawing lit, not growing", v[0] === 0 && v[1] === 'Ammmmmkmmm', v);
v = await calm.evaluate(() => { const gs = [...document.querySelectorAll('.hero__glint')]; return [gs.length, gs.filter((g) => getComputedStyle(g).opacity !== '0').length, document.querySelector('.hero__field')?.width > 0]; });
check('reduced motion: the signals stand still, no light runs', v[0] === 5 && v[1] === 0 && v[2], v);
v = await calm.waitForFunction(() => document.querySelector('.pill__say.is-saying'), { timeout: 2500 }).then(() => calm.evaluate(() => { const b = document.querySelector('.pill__say'); return [b.querySelectorAll('.say__w.is-on').length, b.querySelectorAll('.say__w').length, b.textContent]; }), () => null);
check('reduced motion: Frame says its line above the pill, whole', !!v && v[1] > 0 && v[0] === v[1], v);
await calm.evaluate(() => document.querySelector('[data-fly]').scrollIntoView({ behavior: 'instant' })); await wait(700);
const wingAt = () => calm.evaluate(() => { const root = document.querySelector('[data-fly]'); return [root.flyScene.state.open, root.querySelector('.fly__wing').parentNode.getAttribute('transform')]; });
const w1 = await wingAt(); await wait(600); const w2 = await wingAt();
check('reduced motion: wing open and still', w1[0] === 1 && !!w1[1] && w1[1] === w2[1], [w1, w2[1]]);
v = await calm.evaluate(() => { const i = document.querySelector('[data-fly-name]'); i.value = 'Shapla'; i.dispatchEvent(new Event('input')); const ms = document.querySelector('[data-fly]').flyScene.marks(); return [ms.length, ms.filter((o) => o.lit).length, ms.filter((o) => o.hot).length]; });
await wait(400);
v.push(await calm.evaluate(() => document.querySelectorAll('.fly__sig.is-hot').length));
check('reduced motion: a name lights the signals at once, none flaring', v[0] > 0 && v[1] === v[0] && v[2] === 0 && v[3] === 0, v);
// Home's point stays clear of the line (30px from its centre), and its name too, at the review size and at sizes
// where the line once ran over the point. Each entry: the closest the line comes, and the line's points on the name.
v = []; const sv = [];
for (const [w, h] of [[1440, 900], [1440, 1024], [1080, 900], [960, 800], [780, 800]]) {
  await calm.setViewport({ width: w, height: h }); await wait(300);
  sv.push(await calm.evaluate(sigClear));
  v.push(await calm.evaluate(() => {
    const root = document.querySelector('[data-fly]'); root.flyScene.settle();
    const dot = root.querySelector('.fly__home i').getBoundingClientRect(), c = [dot.left + dot.width / 2, dot.top + dot.height / 2];
    const lab = root.querySelector('.fly__home span').getBoundingClientRect();
    const line = root.querySelector('.fly__svg > path'), L = line.getTotalLength(), m = line.getScreenCTM();
    let near = Infinity, hits = 0;
    for (let i = 0; i <= 300; i++) {
      const p = line.getPointAtLength((L * i) / 300).matrixTransform(m);
      near = Math.min(near, Math.hypot(p.x - c[0], p.y - c[1]));
      if (p.x > lab.left - 4 && p.x < lab.right + 4 && p.y > lab.top - 4 && p.y < lab.bottom + 4) hits++;
    }
    return [Math.round(near), hits];
  }));
}
check("home's point and name clear of the line at 5 sizes", v.every(([d, hits]) => d >= 30 && hits === 0), v);
check('signals clear of the wing, the line, Frame and home at 5 sizes', sv.every(([n, bad]) => n >= 5 && bad === 0), sv);

// Phones: nothing wider than the screen (the photo ring's side photos once made it zoom out, and the FAQ's three
// stills at 360 and below), with or without motion
for (const [w, reduce] of [[390, 'reduce'], [390, 'no-preference'], [360, 'no-preference'], [320, 'no-preference']]) {
  await calm.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: reduce }]);
  await calm.setViewport({ width: w, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await calm.goto(`${BASE}/`, { waitUntil: 'networkidle2' });
  for (const sel of ['#faq', '[data-orb]', '[data-fly]']) { await calm.evaluate((s) => document.querySelector(s)?.scrollIntoView({ behavior: 'instant' }), sel); await wait(900); }
  v = await calm.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  check(`${w}: no sideways scroll (${reduce})`, v[0] === w && v[1] === w, v);
}

// Phones, my notes of 15 November. The pause button stands level with the opening's buttons (its middle on theirs,
// 8px or more clear of them); at 320 they reach its place, so it stays level with the pill, below them.
await calm.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
for (const [w, at] of [[390, 'level'], [360, 'level'], [320, 'below']]) {
  await calm.setViewport({ width: w, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await calm.goto(`${BASE}/`, { waitUntil: 'networkidle2' }); await wait(500);
  v = await calm.evaluate(() => {
    // From the layout (offsets inside the opening), not the screen: the opening's words may still be rising.
    const hero = document.querySelector('.hero'), p = document.querySelector('.hero__pause');
    const at = (el) => { let x = 0, y = 0; for (let e = el; e && e !== hero; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { left: x, top: y, w: el.offsetWidth, h: el.offsetHeight }; };
    const b = [...document.querySelectorAll('.hero__actions .btn')].map(at), q = at(p);
    return [+Math.abs(q.top + q.h / 2 - (b[0].top + b[0].h / 2)).toFixed(1), Math.round(q.left - Math.max(...b.map((x) => x.left + x.w))), Math.round(q.top - Math.max(...b.map((x) => x.top + x.h)))];
  });
  check(`${w}: the pause button ${at === 'level' ? 'level with' : 'below'} the opening's buttons`, at === 'level' ? v[0] <= 1 && v[1] >= 8 : v[2] >= 8, v);
}
// The why cards, the FAQ and the films under the photo ring stand two across; each process step shows its name and
// what you get, not the sentence on how.
v = await calm.evaluate(() => {
  const cols = (s) => getComputedStyle(document.querySelector(s)).gridTemplateColumns.split(' ').length;
  const shown = (s) => [...document.querySelectorAll(s)].filter((e) => getComputedStyle(e).display !== 'none').length;
  return { cards: cols('.cards'), faq: cols('.faq__list'), films: cols('.scatter'), how: shown('.route__text'), get: shown('.route__get') };
});
check('320: why cards, FAQ and the films under the ring two across', v.cards === 2 && v.faq === 2 && v.films === 2, v);
check('320: each process step shows its name and what you get', v.how === 0 && v.get === 6, v);
// An open question takes the row, and so does the other of its pair (no hole beside it): open the fourth, the right
// of the second pair. Its answer stays inside its own card, clear of the next one.
v = await calm.evaluate(async () => {
  const qs = [...document.querySelectorAll('.qa')], L = document.querySelector('.faq__list').getBoundingClientRect();
  // Opened where a visitor opens it, on screen. Opened from the top of the page, far below the screen, its answer's
  // rise stops partway (the browser leaves an animation off screen until it comes into view): on 17 November that read
  // 7, 0, 6, 2 and 7 px in five of eight live runs (the previous deployment's included), against 8 at rest.
  qs[3].scrollIntoView({ block: 'center', behavior: 'instant' });
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  qs[3].querySelector('summary').click();
  // The answer rises over 420 ms; it is measured once the rise has ended (up to 3 s).
  const rise = qs[3].querySelector('.qa__a').getAnimations().map((a) => a.finished.catch(() => {}));
  await Promise.race([Promise.all(rise), new Promise((r) => setTimeout(r, 3000))]);
  const across = qs.map((q) => (q.getBoundingClientRect().width >= L.width - 1 ? 2 : 1)).join('');
  const out = [across, Math.round(qs[4].getBoundingClientRect().top - qs[3].querySelector('.qa__a').getBoundingClientRect().bottom), qs[3].open];
  qs[3].open = false;
  return out;
});
check('320: an open question takes the row with its pair, its answer inside its card', v[0] === '11221111' && v[1] >= 8 && v[2] === true, v);
// The drawings at 768, 390 and 320 (where the questions are cards): each service's name on its number's baseline, its
// drawing on the name's first line, the open sheet's lead and rows under the name; the open question's drawing lit and
// its answer under its words.
for (const w of [768, 390, 320]) {
  await calm.setViewport({ width: w, height: 844, deviceScaleFactor: 2, isMobile: w < 700, hasTouch: w < 700 });
  await calm.goto(`${BASE}/`, { waitUntil: 'networkidle2' }); await wait(300);
  await calm.evaluate(() => document.querySelector('.svc').scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(300);
  const a = await calm.evaluate(placed), lit = await calm.evaluate(glyphLights, '.svc__glyph');
  check(`${w}: names on their numbers, drawings on the line`, svcPlaced(a) && lit === 'Ammmmmkmmm', `${svcSay(a)}, ${lit}`);
  await calm.evaluate(async () => { const q = document.querySelectorAll('.qa')[3]; q.scrollIntoView({ block: 'center', behavior: 'instant' }); q.querySelector('summary').click(); await new Promise((r) => setTimeout(r, 700)); });
  v = [await calm.evaluate(glyphLights, '.qa__glyph'), (await calm.evaluate(placed)).answer];
  check(`${w}: the open question's drawing lit, answer under its words`, v[0] === 'mmmAkmmm' && Math.abs(v[1]) <= 1, v);
}

// The opening at 900px and under: the menu pill shows from the start, and the opening's buttons stay clear of it,
// down to a 320 x 640 screen (where the opening is taller than the screen).
await calm.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
for (const [w, h] of [[768, 1024], [390, 844], [320, 640]]) {
  await calm.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 700, hasTouch: w < 700 });
  await calm.goto(`${BASE}/`, { waitUntil: 'networkidle2' }); await wait(500);
  v = await calm.evaluate(() => {
    const pill = document.querySelector('[data-pill]'), top = pill.getBoundingClientRect().top;
    const low = Math.max(...[...document.querySelectorAll('.hero__actions .btn')].map((b) => b.getBoundingClientRect().bottom));
    return [getComputedStyle(pill).visibility, Math.round(top), Math.round(low)];
  });
  check(`${w} x ${h}: menu pill from the start, clear of the buttons`, v[0] === 'visible' && v[2] <= v[1] - 8, v);
}

// Frame on the other pages (27 November): help on more controls, a line on the Work page and after a filter, a line
// when a film ends, the last film remembered (localStorage), and a visit back welcomed. Each in a fresh browser context,
// so storage starts empty. The arrow rests where nothing is under it: over text Frame steps aside, over a film he
// holds up a tag, and either way he keeps quiet.
{
  const said = (p, ms = 7000) => p.evaluate(async (ms) => {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      const b = document.querySelector('.fbuddy__say.is-saying, .pill__say.is-saying');
      if (b) { await new Promise((r) => setTimeout(r, 2500)); return b.textContent.trim(); }
      await new Promise((r) => setTimeout(r, 50));
    }
    return null;
  }, ms);
  const empty = (p) => p.evaluate(() => {
    for (let y = 90; y < innerHeight - 40; y += 10) {
      const el = document.elementFromPoint(1250, y);
      if (el && !el.closest('p, li, h1, h2, h3, h4, a, button, [data-cursor], .filters, .pill, header')) return [1250, y];
    }
    return [1250, innerHeight - 30];
  });
  const fresh = async (path, before) => {
    const ctx = await browser.createBrowserContext();
    const p = await ctx.newPage();
    watch(p);
    await p.setViewport({ width: 1440, height: 900 });
    if (before) await p.evaluateOnNewDocument(before);
    await p.evaluateOnNewDocument(() => { try { sessionStorage.setItem('kite-intro', '1'); sessionStorage.setItem('kite-hello', '1'); } catch {} });
    await p.goto(`${BASE}${path}`, { waitUntil: 'load' });
    return { p, ctx };
  };
  let { p, ctx } = await fresh('/work/');
  v = await p.evaluate(() => ['.filters', '.player__steps', '.foot__motion', '.pill__mark'].map((s) => document.querySelector(s)?.dataset.help || null));
  check('help on the filters, arrows, Pause motion, mark', v.every(Boolean), v);
  await p.mouse.move(...(await empty(p)), { steps: 6 });
  v = await said(p);
  check('the Work page: one line as it opens', /^(Twelve SaaS films, up top\.|Pick a kind up top, or just scroll\.)$/.test(v || ''), v);
  await p.waitForFunction(() => !document.querySelector('.is-saying'), { timeout: 15000 }).catch(() => {});
  await wait(3600);
  await p.click('[data-filter="ai"]');
  v = await said(p);
  check('the Work page: a line after a filter', /^(Two films\. Pick one\.|Two of them\. Press play on one\.)$/.test(v || ''), v);
  v = await p.evaluate(() => [document.querySelector('.ask__hi').textContent, document.querySelector('[data-ask-q]').textContent]);
  check('a first visit: the plain hello, no film question', v[0].startsWith('Hi, I’m Frame') && v[1] !== 'What was I watching?', v);
  await ctx.close();

  ({ p, ctx } = await fresh('/work/pickaxe-launch-film/'));
  await p.mouse.move(1000, 420, { steps: 6 }); await wait(400);
  await p.evaluate(() => { const vid = document.querySelector('.watch__video'); vid.dispatchEvent(new Event('play')); vid.dispatchEvent(new Event('ended')); });
  v = [await said(p), await p.evaluate(() => JSON.parse(localStorage.getItem('kite-last') || 'null'))];
  check('a film ends: Frame points to Book a call', /^(Want one like this\?|Your brand next\?) Book a call\.$/.test(v[0] || ''), v[0]);
  check('the film played is remembered, page and title', v[1]?.path === 'pickaxe-launch-film' && v[1]?.title === 'Pickaxe launch film', v[1]);
  await ctx.close();

  ({ p, ctx } = await fresh('/work/', () => {
    try {
      if (sessionStorage.getItem('kite-visit')) return;
      const t = Date.now() - 2 * 3600e3;
      localStorage.setItem('kite-seen', String(t));
      localStorage.setItem('kite-last', JSON.stringify({ path: 'pickaxe-launch-film', title: 'Pickaxe launch film', t }));
    } catch {}
  }));
  await p.mouse.move(...(await empty(p)), { steps: 6 });
  v = await said(p);
  check('a visit back: welcomed with the last film', v === 'Welcome back! Last time: Pickaxe launch film.', v);
  v = await p.evaluate(async () => {
    const hi = document.querySelector('.ask__hi').textContent, q = document.querySelector('[data-ask-q]');
    q.click(); await new Promise((r) => setTimeout(r, 900));
    const a = [...document.querySelectorAll('.ask__log .ask__a')].at(-1);
    const go = a?.querySelector('.ask__go')?.getAttribute('href');
    a?.querySelector('.ask__forget')?.click();
    return [hi, q.textContent, go, a?.querySelector('p')?.textContent, localStorage.getItem('kite-last')];
  });
  check('a visit back: "What was I watching?", then forgotten', v[0].startsWith('Hi again') && v[1] === 'What was I watching?' && v[2] === '/work/pickaxe-launch-film/' && v[3] === 'Done. It’s forgotten.' && v[4] === null, v);
  await ctx.close();
}

// The 404 page: Frame, lost
await calm.goto(`${BASE}/404.html`, { waitUntil: 'networkidle2' }); await wait(300);
v = await calm.evaluate(() => document.querySelector('.nf__frame .frame-svg')?.children.length ?? 0);
check('404 page: Frame is drawn', v === 3, v);

check('no page errors or failed requests', errors.length === 0, errors.length ? errors : 'none');
await browser.close();
console.log(failed ? `\n${failed} check(s) failed.` : '\nAll checks passed.');
process.exit(failed ? 1 : 0);
