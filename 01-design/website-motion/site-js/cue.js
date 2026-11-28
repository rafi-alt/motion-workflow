// Project Kite on the creativecue.co layout: every interaction on the site, in one module.
// Motion is transform and opacity only, except Frame, the mascot (frame.js), whose shape changes redraw its small SVG.
// Reduced motion, and the footer's "Pause motion" switch (html.is-still, remembered per browser), show every finished
// state: nothing drifts, loops or follows the cursor.
import { initPlayer } from './player.js';

window.__cue = true;
const html = document.documentElement;
html.classList.add('cue');
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const still = () => reduced.matches || html.classList.contains('is-still');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window */ } } };
const listeners = new Set(); // things that change when motion is paused or resumed
const onMotion = (fn) => listeners.add(fn);
if (html.classList.contains('is-intro')) setTimeout(() => html.classList.remove('is-intro'), 2800);

// ---------- While the opening is on screen, the sections below it skip painting (cue.css) ----------
// The band's turning frames then pass over the opening alone. It starts 1.5 s after the page has loaded, once the
// booking times, the photo ring and the map have built themselves, so each section keeps the size it was drawn at;
// it stops as soon as the opening leaves the screen, so the page is drawn whole before anyone reaches the rest, and a
// jump from the menu or a button stops it before measuring where to go. A new width (not a phone's toolbar, which
// changes only the height) draws every section once more before it starts again.
const heroEl = document.querySelector('[data-hero]');
let heroIn = true, skipReady = false, skipW = innerWidth;
const skip = () => html.classList.toggle('is-skipping', skipReady && heroIn);
const unskip = () => html.classList.remove('is-skipping');
if (heroEl && 'IntersectionObserver' in window) {
  new IntersectionObserver(([e]) => { heroIn = e.isIntersecting; skip(); }).observe(heroEl);
  const ready = () => setTimeout(() => { skipReady = true; skip(); }, 1500);
  if (document.readyState === 'complete') ready(); else addEventListener('load', ready, { once: true });
  addEventListener('resize', () => {
    if (innerWidth === skipW) return;
    skipW = innerWidth;
    unskip();
    requestAnimationFrame(() => requestAnimationFrame(skip));
  });
}

// ---------- Headings rise word by word; cards, steps and films rise as they arrive ----------
for (const h of $$('.h, .hero__title')) $$('.w__i', h).forEach((w, i) => w.style.setProperty('--wi', i));
// A row rises left to right: the delay steps by column, read from the grid as laid out at this width.
for (const group of $$('.cards, .fcards, .wgrid, .services__list')) {
  const cols = getComputedStyle(group).gridTemplateColumns;
  const n = cols && cols !== 'none' ? cols.split(' ').length : 1;
  $$(':scope > .reveal', group).forEach((el, i) => el.style.setProperty('--d', i % n));
}
// Inside a service sheet, rows follow one another: --k counts them.
for (const svc of $$('.svc')) $$('.svc__items li', svc).forEach((el, k) => el.style.setProperty('--k', k));

// ---------- Services: each sheet's number branches out to its rows ----------
// From my sketch (2026-11-10): a stem drops from under the sheet's number, past its name and lead, and turns into
// each row of the first column on a rounded elbow; where the rows stand in two columns, a branch crosses above them
// and turns down into a second stem for the other column. One 1px line; the way from the number to the row under the
// pointer lights in wasabi. Drawn from the rows' places as laid out (offsetTop and offsetLeft, which the rows' rise
// does not move), when a sheet comes near the screen and again whenever it changes size. Hidden from assistive tech:
// the numbers already say that 1.1 belongs to 1.
const SVGNS = 'http://www.w3.org/2000/svg';
const ELBOW = 10;  // each turn's radius, px
const SHORT = 10;  // a branch stops this far before its row's number
const trees = new Map();
const branch = (svc) => {
  const num = svc.querySelector('.svc__n'), rows = $$('.svc__items li', svc);
  // A closed sheet (below) has no rows on show: it is drawn when it opens, as its size changes.
  if (!num?.firstChild || !rows.length || svc.querySelector('.svc__items[hidden]')) return;
  let t = trees.get(svc);
  if (!t) {
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('class', 'svc__tree');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `<path class="svc__limb"/>${rows.map(() => '<path class="svc__lit"/>').join('')}`;
    svc.prepend(svg);
    t = { svg, limb: svg.firstElementChild, lit: [...svg.querySelectorAll('.svc__lit')] };
    trees.set(svc, t);
    rows.forEach((li, k) => {
      li.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') t.lit[k].classList.add('is-lit'); });
      li.addEventListener('pointerleave', () => t.lit[k].classList.remove('is-lit'));
    });
  }
  const on = (v) => Math.round(v) + 0.5; // on the pixel grid, so the 1px line stays sharp on a 1x screen
  // The stem stands under the middle of the number's first figure: x from the glyph (the number only ever rises in y).
  const fig = document.createRange();
  fig.setStart(num.firstChild, 0); fig.setEnd(num.firstChild, 1);
  const g = fig.getBoundingClientRect(), box = svc.getBoundingClientRect();
  const x0 = on(g.left - box.left + g.width / 2);
  // y from the number's line, not its box: as a grid item the box stretches to the whole sheet's height.
  const top = Math.round(num.offsetTop + parseFloat(getComputedStyle(num).lineHeight) + 3);
  const cs = getComputedStyle(rows[0]);
  const mid = parseFloat(cs.paddingTop) + parseFloat(cs.lineHeight) / 2; // the middle of a row's first line
  const left = Math.min(...rows.map((li) => li.offsetLeft));
  const second = (li) => li.offsetLeft - left > 8;
  const y = (li) => on(li.offsetTop + mid);
  const end = (li) => li.offsetLeft - SHORT;
  const turn = (x, yy, to) => `V${yy - ELBOW}A${ELBOW} ${ELBOW} 0 0 0 ${x + ELBOW} ${yy}H${to}`;
  const peel = (x, yy, to) => `M${x} ${yy - ELBOW}A${ELBOW} ${ELBOW} 0 0 0 ${x + ELBOW} ${yy}H${to}`;
  const a = rows.filter((li) => !second(li)), b = rows.filter(second);
  const lastA = a[a.length - 1];
  let d = `M${x0} ${top}${turn(x0, y(lastA), end(lastA))}` + a.slice(0, -1).map((li) => peel(x0, y(li), end(li))).join('');
  const ways = new Map(a.map((li) => [li, `M${x0} ${top}${turn(x0, y(li), end(li))}`]));
  let reach = x0 + top;
  if (b.length) {
    // The crossing runs 22px above the first row, and the second stem keeps the first stem's distance from its rows.
    const x1 = x0 + (b[0].offsetLeft - left), yb = y(a[0]) - 22;
    const cross = `V${yb - ELBOW}A${ELBOW} ${ELBOW} 0 0 0 ${x0 + ELBOW} ${yb}H${x1 - ELBOW}A${ELBOW} ${ELBOW} 0 0 1 ${x1} ${yb + ELBOW}`;
    const lastB = b[b.length - 1];
    d += `M${x0} ${yb - ELBOW}${cross.slice(cross.indexOf('A'))}${turn(x1, y(lastB), end(lastB))}`
      + b.slice(0, -1).map((li) => peel(x1, y(li), end(li))).join('');
    for (const li of b) ways.set(li, `M${x0} ${top}${cross}${turn(x1, y(li), end(li))}`);
  }
  for (const li of rows) reach = Math.max(reach, end(li) + y(li));
  t.limb.setAttribute('d', d);
  rows.forEach((li, k) => t.lit[k].setAttribute('d', ways.get(li)));
  t.svg.setAttribute('width', svc.clientWidth);
  t.svg.setAttribute('height', svc.clientHeight);
  // How far the growing edge travels (x + y) before every branch is drawn: the reveal's clip in cue.css reads it.
  t.svg.style.setProperty('--reach', `${Math.ceil(reach + 2 * ELBOW)}px`);
};
if ('IntersectionObserver' in window && 'ResizeObserver' in window) {
  const sized = new WeakMap();
  const resized = new ResizeObserver((entries) => {
    for (const e of entries) {
      const s = `${e.contentRect.width}x${e.contentRect.height}`;
      if (sized.get(e.target) !== s) { sized.set(e.target, s); branch(e.target); }
    }
  });
  const near = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { near.unobserve(e.target); branch(e.target); resized.observe(e.target); }
  }, { rootMargin: '100% 0px' });
  $$('.svc').forEach((s) => near.observe(s));
  document.fonts?.ready.then(() => trees.forEach((_, s) => branch(s)));
}

// ---------- Services: the sheets fold, one open at a time ----------
// the designer (2026-11-14): "If any option is collapsible, make them that". Each name is its sheet's button (the build writes
// it, with the first sheet open and the others' lead and rows, .svc__items, hidden="until-found": since 2026-11-15 a
// closed sheet is its name alone); a closed sheet also opens from anywhere on it, and the open one closes from its
// lead too. Opening one closes the one that was open, and the page moves by what that took away above, so the sheet
// pressed stays where it was under the pointer. The browser's find opens the sheet that holds a match (beforematch),
// without the rise, so the match is never faded out.
const folds = $$('.svc').filter((s) => s.querySelector('.svc__btn') && s.querySelector('.svc__items'));
const rowsOf = (s) => s.querySelector('.svc__items');
const isOpen = (s) => !rowsOf(s).hasAttribute('hidden');
const setSheet = (s, on, played) => {
  s.querySelector('.svc__btn').setAttribute('aria-expanded', String(on));
  if (on) rowsOf(s).removeAttribute('hidden');
  else rowsOf(s).setAttribute('hidden', 'until-found');
  s.classList.toggle('is-opened', on && played); // cue.css: the branches grow and the rows rise
};
const openSheet = (s, on, { played = true, hold = true } = {}) => {
  const btn = s.querySelector('.svc__btn'), before = btn.getBoundingClientRect().top;
  if (on) for (const o of folds) if (o !== s && isOpen(o)) setSheet(o, false, false);
  setSheet(s, on, played);
  const moved = btn.getBoundingClientRect().top - before;
  if (hold && Math.abs(moved) >= 1) window.scrollBy({ top: moved, behavior: 'instant' });
};
for (const s of folds) {
  s.querySelector('.svc__btn').addEventListener('click', () => openSheet(s, !isOpen(s)));
  s.addEventListener('click', (e) => {
    if (e.target.closest('.svc__btn, .svc__rows, a')) return; // the name is its own button; the rows are for reading
    const sel = getSelection();
    if (sel && !sel.isCollapsed && s.contains(sel.anchorNode)) return; // words being selected, not a press
    if (!isOpen(s)) openSheet(s, true);
    else if (e.target.closest('.svc__lead')) openSheet(s, false);
  });
  rowsOf(s).addEventListener('beforematch', () => openSheet(s, true, { played: false, hold: false }));
}
// [data-in]: marked on arrival like a reveal, but never hidden before it (its CSS rests on a visible start state).
// The home page's opening waits for its ring instead (below).
const ringHero = document.querySelector('[data-ring]')?.closest('.hero');
const revealables = $$('.reveal, .h, .hero, [data-in]').filter((el) => el !== ringHero);
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  // Two frames first, so the hidden state is painted before anything is marked and the rise can run.
  requestAnimationFrame(() => requestAnimationFrame(() => revealables.forEach((el) => io.observe(el))));
} else revealables.forEach((el) => el.classList.add('is-in'));
// The opening's words rise as the ring's arrival spin slows under 1.7 films a second (ring.js fires ring:settle,
// about 1.1s after it starts), the lead and buttons 300ms after the headline; if the ring never says so, after 2.6s
// (3.7s behind the intro). At once when motion is still.
if (ringHero) {
  const rise = () => ringHero.classList.add('is-in');
  if (still()) rise();
  else {
    ringHero.addEventListener('ring:settle', () => requestAnimationFrame(rise), { once: true });
    setTimeout(rise, html.classList.contains('is-intro') ? 3700 : 2600);
  }
}

// ---------- Process: the route lights step by step as it arrives ----------
// A step lights when most of it is on screen, never sooner than 150ms after the one before, so six that arrive together
// (one row on a wide screen) light in order, all within 750ms, while each one's line runs on to the next disc
// (cue.css). Steps that come into view one at a time (the column on a phone) light as they come. Each drawing makes its
// move once, as its step lights. Reduced motion and Pause motion: all lit and still.
const route = document.querySelector('[data-route]');
if (route && !still() && 'IntersectionObserver' in window) {
  const steps = $$('.route__step', route);
  route.classList.add('is-waiting');
  let next = 0;
  const light = (s) => {
    const now = performance.now(), at = Math.max(now, next);
    next = at + 150;
    setTimeout(() => { s.classList.add('is-lit'); if (!still()) s.classList.add('is-play'); }, at - now);
  };
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).map((e) => e.target).sort((a, b) => steps.indexOf(a) - steps.indexOf(b))
      .forEach((s) => { io.unobserve(s); light(s); });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.6 });
  steps.forEach((s) => io.observe(s));
  onMotion(() => { if (still()) { io.disconnect(); steps.forEach((s) => { s.classList.add('is-lit'); s.classList.remove('is-play'); }); } });
}

// ---------- Letter roll on buttons and links: plain-text ones, or the [data-roll] label beside a link's icon ----------
for (const el of $$('.btn, [data-roll]')) {
  if (el.children.length || !el.textContent.trim()) continue;
  const text = el.textContent.trim();
  const row = [...text].map((ch, i) => `<span style="--i:${i}">${ch === ' ' ? '&nbsp;' : ch.replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;'))}</span>`).join('');
  el.textContent = '';
  const label = document.createElement('span');
  label.className = 'visually-hidden';
  label.textContent = text;
  const roll = document.createElement('span');
  roll.className = 'roll';
  roll.setAttribute('aria-hidden', 'true');
  roll.innerHTML = `<span class="roll__row">${row}</span><span class="roll__row">${row}</span>`;
  el.append(label, roll);
}

// ---------- The scrollbar's width, for the body to take back while a dialog holds the page still (cue.css) ----------
const gutter = () => { if (!document.querySelector('dialog[open]')) html.style.setProperty('--sbw', `${Math.max(0, innerWidth - html.clientWidth)}px`); };
gutter();
addEventListener('resize', gutter);

// ---------- The header's capsule and the pill: one drop of plum that moves (morph.js) ----------
// At the top the links sit in the header's capsule; scrolled down, it drops to the foot of the screen and spreads into
// the pill, where Frame squashes as it lands. The pill steps aside again at the close of the home page, where the kite
// scene's own Frame stands at the foot of the screen: one Frame on screen at a time. Keyboard focus still brings it
// back (.pill:focus-within in the CSS).
const pill = document.querySelector('[data-pill]');
const capsule = document.querySelector('[data-capsule]');
if (pill && capsule) {
  import('./morph.js')
    .then(({ initMorph }) => {
      const morph = initMorph({ capsule, pill, still, onLand: () => frame?.press() });
      onMotion(() => morph.motion());
      window.__morph = morph;
    })
    .catch(() => pill.classList.add('is-shown'));
  const stage = document.querySelector('[data-fly-stage]');
  if (stage && 'IntersectionObserver' in window) new IntersectionObserver(([e]) => pill.classList.toggle('is-aside', e.isIntersecting), { rootMargin: '0px 0px -25% 0px' }).observe(stage);
}

// ---------- Menu: the pill grows into the panel and shrinks back into it ----------
const menu = document.getElementById('menu');
if (menu && typeof menu.showModal === 'function') {
  const links = $$('.menu__links a', menu);
  const views = $$('[data-pv]', menu).filter((el) => !links.includes(el));
  // Stagger: the links in order, then the preview, then the foot.
  $$('.menu__links li', menu).forEach((li, i) => li.style.setProperty('--i', i));
  menu.querySelector('.menu__preview')?.style.setProperty('--i', 1);
  $$('.menu__mail, .menu__status', menu).forEach((el, i) => el.style.setProperty('--i', links.length + i));
  // One link is selected at a time: the one under the pointer or the keyboard, else the page you're on.
  const select = (i) => {
    links.forEach((a, k) => a.classList.toggle('is-on', k === i));
    views.forEach((v) => v.classList.toggle('is-on', +v.dataset.pv === i));
  };
  const here = () => Math.max(0, links.findIndex((a) => a.hasAttribute('aria-current')));
  links.forEach((a, i) => {
    a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') select(i); });
    a.addEventListener('focus', () => select(i));
  });
  // The wipe starts and ends on the pill: its box, measured against the panel, becomes the clip-path inset. While the
  // menu is open the scrollbar is gone and the centred pill is drawn half its width further right than it is seen
  // before and after, so the wipe aims at where it is seen.
  const fromPill = () => {
    const r = pill?.getBoundingClientRect();
    if (!r || !r.width) return;
    const m = menu.open ? menu.getBoundingClientRect() : { top: 0, left: 0, right: innerWidth, bottom: innerHeight };
    const dx = menu.open ? (parseFloat(html.style.getPropertyValue('--sbw')) || 0) / 2 : 0;
    menu.style.setProperty('--wipe', `inset(${r.top - m.top}px ${m.right - r.right + dx}px ${m.bottom - r.bottom}px ${r.left - dx - m.left}px round ${r.height / 2}px)`);
  };
  let timer = 0;
  let closing = null; // one close at a time: a second Esc or click joins the first
  const open = () => {
    clearTimeout(timer);
    closing = null;
    menu.classList.remove('is-closing');
    select(here());
    fromPill();
    menu.showModal();
    links[here()]?.focus({ preventScroll: true });
    drawMap();
  };
  // The preview, Kite's world (menu-map.js), is drawn the first time the menu opens where the preview shows: a pointer
  // that hovers and a window wider than 900px. Phones never load it.
  const mapFrame = menu.querySelector('[data-menu-map]');
  let mapped = false;
  const drawMap = () => {
    if (mapped || !mapFrame?.offsetWidth) return;
    mapped = true;
    import('./menu-map.js').then(({ initMenuMap }) => initMenuMap(mapFrame)).catch(() => { mapped = false; });
  };
  const close = () => {
    if (!menu.open) return Promise.resolve();
    if (closing) return closing;
    fromPill();
    menu.classList.add('is-closing');
    return (closing = new Promise((done) => {
      timer = setTimeout(() => { menu.classList.remove('is-closing'); menu.close(); closing = null; done(); }, still() ? 120 : 340);
    }));
  };
  // The pill's Frame squashes as the pointer goes down on it; the menu opens on the click, without waiting for Frame.
  $$('[data-menu-open]').forEach((b) => {
    if (b.closest('[data-pill]')) b.addEventListener('pointerdown', (e) => { if (e.button === 0) frame?.press(); });
    b.addEventListener('click', open);
  });
  menu.querySelector('[data-menu-close]')?.addEventListener('click', close);
  menu.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  // A link to a part of this page: close first, then go there. When the page will move more than 8px, Frame turns into
  // a kite as the menu folds away and lands once the scrolling stops.
  links.forEach((a) => a.addEventListener('click', (e) => {
    const url = new URL(a.href);
    if (url.pathname !== location.pathname) return;
    e.preventDefault();
    unskip();
    const target = url.hash ? document.querySelector(url.hash) : null;
    const inset = target ? (parseFloat(getComputedStyle(target).scrollMarginTop) || 0) + (parseFloat(getComputedStyle(html).scrollPaddingTop) || 0) : 0;
    const to = target ? target.getBoundingClientRect().top + scrollY - inset : 0;
    if (Math.abs(Math.min(html.scrollHeight - innerHeight, Math.max(0, to)) - scrollY) > 8) frame?.fly();
    close().then(() => {
      if (target) target.scrollIntoView({ behavior: still() ? 'auto' : 'smooth' });
      else window.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' });
      history.replaceState(null, '', url.hash || url.pathname);
    });
  }));
}

// ---------- Brands: the band runs at 44px a second whatever its length, so a wide screen doesn't speed it up ----------
for (const band of $$('[data-marquee]')) {
  const run = band.querySelector('.marquee__run');
  const pace = () => { if (run.offsetWidth) band.style.setProperty('--marquee-d', `${(run.offsetWidth / 44).toFixed(1)}s`); };
  pace();
  addEventListener('resize', pace);
  document.fonts?.ready.then(pace);
}

// ---------- Frame, the mascot (frame.js): the pill's mark, Frame beside the cursor, the 404 page ----------
// The cursor itself is CSS (cue.css), so it works without script. If frame.js can't load, the static mark stays.
let frame = null;
import('./frame.js')
  .then(({ initFrames }) => { frame = initFrames({ still, onMotion, reduced, finePointer }); })
  .catch(() => {});
// Frame's questions (ask.js, 27 November): the pill's mark opens them. Without it, the answers show under their questions.
const askEl = document.querySelector('[data-ask]');
if (askEl) import('./ask.js').then(({ initAsk }) => initAsk(askEl, { still, press: () => frame?.press() })).catch(() => {});

// ---------- Films on cards: colour and a silent loop under the cursor ----------
const loops = new Set();
for (const frame of $$('.fcard__frame')) {
  const video = frame.querySelector('video[data-hover-loop]');
  if (!video) continue;
  loops.add(video);
  frame.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse' || still()) return;
    if (!video.src) video.src = video.dataset.hoverLoop;
    video.play().then(() => video.classList.add('is-playing')).catch(() => {});
  });
  frame.addEventListener('pointerleave', () => { video.pause(); video.classList.remove('is-playing'); });
}

// ---------- The showreel in the services frame: loads near the screen, plays only on screen ----------
const reels = $$('video[data-loop]');
const small = () => innerWidth < 900 || navigator.connection?.saveData;
const playIf = (v) => { if (!still() && v.dataset.on === '1' && !document.querySelector('dialog[open]')) v.play().catch(() => {}); };
if (reels.length && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target;
      v.dataset.on = e.isIntersecting ? '1' : '0';
      if (e.isIntersecting) {
        if (!v.src) v.src = small() ? v.dataset.srcSm : v.dataset.srcLg;
        playIf(v);
      } else v.pause();
    }
  }, { rootMargin: '200px 0px' });
  reels.forEach((v) => io.observe(v));
}
onMotion(() => reels.forEach((v) => (still() ? v.pause() : playIf(v))));

// ---------- Showcase: each film drifts at its own speed ----------
const drifters = $$('[data-speed]');
if (drifters.length) {
  let queued = false;
  const wide = matchMedia('(min-width: 761px)');
  const place = () => {
    queued = false;
    if (still() || !wide.matches) { drifters.forEach((d) => { d.style.transform = ''; }); return; }
    const vh = innerHeight, mid = vh / 2;
    const boxes = drifters.map((d) => d.parentElement.getBoundingClientRect()); // every read before the first write
    drifters.forEach((d, i) => {
      const r = boxes[i];
      if (r.bottom < -200 || r.top > vh + 200) return;
      const off = (r.top + r.height / 2 - mid) * Number(d.dataset.speed) * -1;
      d.style.transform = `translate3d(0, ${off.toFixed(1)}px, 0)`;
    });
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(place); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  onMotion(queue);
  queue();
}

// ---------- The player ----------
const filmsEl = document.getElementById('films-data');
const films = filmsEl ? JSON.parse(filmsEl.textContent) : [];
const pauseAll = () => { reels.forEach((v) => v.pause()); loops.forEach((v) => { v.pause(); v.classList.remove('is-playing'); }); };
let orb = null; // the photo ring, once orb.js has loaded: it stops while a dialog is open and restarts after
const player = films.length ? initPlayer(films, {
  motion: { reduce: still },
  onOpen: pauseAll,
  onClose: () => { reels.forEach(playIf); orb?.motion(); },
  onWrite: () => {
    Promise.resolve(player.close({ refocus: false })).then(() => {
      const book = document.getElementById('book');
      unskip();
      if (book) book.scrollIntoView({ behavior: still() ? 'auto' : 'smooth' });
      else location.href = '/#book';
    });
  },
}) : null;
if (player) {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-open-film]');
    if (!el) return;
    e.preventDefault();
    player.open(el.dataset.openFilm, el);
  });
  // The band's arrival slowing (ring.js fires ring:settle) is before its loops start: the moment to fetch hls.js.
  document.addEventListener('ring:settle', () => player.hint(), { once: true });
  let warmed = false;
  document.addEventListener('pointerover', (e) => {
    if (!warmed && e.target.closest?.('[data-open-film]')) { warmed = true; player.warm(); }
  });
}

// ---------- The opening's ring (ring.js): every film on one turning band ----------
// Behind it, Kite's five signals as a dot bitmap (bits.js), drawn at once and lit from the foot up as the band
// arrives; the band moves it a little when the camera leans, and a slow light runs through the signals on the band's
// clock. With the intro running, the ring arrives as the page is uncovered.
const ringEl = document.querySelector('[data-ring]');
const bitsEl = document.querySelector('[data-bits]');
if (bitsEl) import('./bits.js').then(({ initBits }) => { window.__bits = initBits(bitsEl); }).catch(() => {});
if (ringEl) {
  const delay = html.classList.contains('is-intro') ? 1100 : 0;
  import('./ring.js')
    .then(({ initRing }) => setTimeout(() => {
      window.__ring = initRing(ringEl, { still, onMotion, player, backdrop: bitsEl, light: (s) => window.__bits?.light(s) });
      bitsEl?.classList.add('is-lit');
    }, delay))
    .catch(() => { bitsEl?.classList.add('is-lit'); });
}

// ---------- Work page: filters ----------
const filters = $$('[data-filter]');
if (filters.length) {
  const cards = $$('.wgrid > .wcard');
  const secs = $$('[data-wsec]'); // the SaaS section and the rest (27 November)
  const status = document.querySelector('[data-filter-status]');
  // The player steps through the films in the page's order (SaaS first), not the content file's.
  player?.setList(cards.map((c) => c.querySelector('[data-open-film]')?.dataset.openFilm).filter(Boolean));
  for (const b of filters) {
    b.addEventListener('click', () => {
      const key = b.dataset.filter;
      filters.forEach((f) => f.setAttribute('aria-pressed', String(f === b)));
      // Cards that stay glide from where they stood to their new place (FLIP); cards that join rise in after them.
      const moving = !still();
      const was = new Map(moving ? cards.filter((c) => !c.hidden).map((c) => [c, c.getBoundingClientRect()]) : []);
      const shown = [];
      for (const c of cards) {
        const on = key === 'all' || c.dataset.filters.split(' ').includes(key);
        c.style.transition = 'none'; // the scroll reveal must not replay underneath the filter motion
        c.hidden = !on;
        if (on) { shown.push(c.querySelector('[data-open-film]')?.dataset.openFilm); c.classList.add('is-in'); }
      }
      // A section with no film left hides, heading and all; the others count what they show.
      for (const s of secs) {
        const n = s.querySelectorAll('.wcard:not([hidden])').length;
        s.hidden = !n;
        const out = s.querySelector('[data-wsec-n]');
        if (out) out.textContent = n;
      }
      void document.body.offsetWidth; // settle the new layout with the reveal transition off
      const plan = [];
      for (const c of cards) {
        c.style.transition = '';
        if (!moving || c.hidden) continue;
        const from = was.get(c), to = c.getBoundingClientRect();
        const dx = from ? from.left - to.left : 0, dy = from ? from.top - to.top : 0;
        plan.push({ c, dx, dy, glide: !!from && Math.abs(dy) < innerHeight }); // a jump longer than the screen reads as a new card
      }
      // Newcomers wait 120ms for the gliders to get going; with nothing gliding they rise at once, so the grid never sits empty.
      const lead = plan.some((p) => p.glide && (p.dx || p.dy)) ? 120 : 0;
      let joined = 0;
      for (const { c, dx, dy, glide } of plan) {
        if (glide) { if (dx || dy) c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }); }
        else c.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: lead + Math.min(joined++, 8) * 50, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
      }
      player?.setList(shown.filter(Boolean));
      if (status) status.textContent = `${shown.length} ${shown.length === 1 ? 'film' : 'films'} shown`;
    });
  }
}

// ---------- Parts built on their own: the dotted field behind the calendar, the calendar, the closing kite ----------
const dotCanvases = $$('canvas[data-dotword]');
if (dotCanvases.length) {
  import('./dotword.js').then(({ initDotWord }) => {
    for (const c of dotCanvases) {
      // Built from characters, as the reference's field is, and dim: it sits behind the calendar. The shape is
      // Kite's logo (dotword.js leaves out its small PROJECT line); the word KITE stands in if the SVG fails.
      const opts = { mode: 'chars', chars: 'KITE✦26', alpha: 0.35, shape: '/assets/img/kite-logo.svg' };
      const dots = initDotWord(c, { ...opts, still });
      onMotion(() => dots?.motion?.()); // Pause motion stops its frame loop; Play motion starts it again
    }
  }).catch(() => {});
}
const book = document.querySelector('[data-book]');
if (book) import('./book.js').then(({ initBook }) => initBook(book)).catch(() => {});
// The closing scene: the selection frame folds into a kite on Frame's line. Without it, the heading and button stay.
const flyEl = document.querySelector('[data-fly]');
if (flyEl) import('./fly.js').then(({ initFly }) => initFly(flyEl, { still, onMotion, getFrame: () => frame })).catch(() => {});
// The photo ring in Selected work. If its script can't load, the photos show as a plain grid.
const orbEl = document.querySelector('[data-orb]');
if (orbEl) {
  import('./orb.js').then(({ initOrb }) => {
    orb = initOrb(orbEl, { still });
    onMotion(() => orb.motion());
  }).catch(() => orbEl.classList.add('is-static'));
}

// ---------- Pause motion ----------
const toggles = $$('[data-motion-toggle]');
// A switch drawn as an icon (the opening's) keeps its drawing and says what it does in its label.
const setToggles = () => toggles.forEach((t) => {
  const on = html.classList.contains('is-still');
  const label = on ? 'Play motion' : 'Pause motion';
  if (t.hasAttribute('data-icon')) { t.setAttribute('aria-label', label); t.classList.toggle('is-paused', on); }
  else t.textContent = label;
});
setToggles();
toggles.forEach((t) => t.addEventListener('click', () => {
  const on = !html.classList.contains('is-still');
  html.classList.toggle('is-still', on);
  store.set('kite-still', on ? '1' : '0');
  setToggles();
  if (on) pauseAll();
  listeners.forEach((fn) => fn());
}));
reduced.addEventListener?.('change', () => listeners.forEach((fn) => fn()));
