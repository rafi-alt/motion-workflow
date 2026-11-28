// Project Kite on the creativecue.co layout: writes site/index.html, site/work/index.html, one page per film at
// site/work/<path>/index.html and site/404.html from content/*.json. No dependencies: node scripts/build-cue.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SLUGS } from './slugs.mjs';
import { fit } from './icons/gen.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = join(root, 'site');
const json = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const S = json('content/site.json');
const H = json('content/home.json');
const W = json('content/work.json');
const B = json('content/brands.json');
const SV = json('content/services.json');
const probe = json('_source/probe.json');

const has = (url) => existsSync(join(site, url.replace(/^\//, '').split('?')[0]));
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const versioned = (url) => {
  if (!has(url)) return url;
  const h = createHash('sha1').update(readFileSync(join(site, url.replace(/^\//, '')))).digest('hex').slice(0, 8);
  return `${url}?v=${h}`;
};
const live = !!S.url && !/\[/.test(S.email || '[') && S.index !== false;
const email = S.email || '';
const wa = (S.whatsapp || '').replace(/\D/g, '');
const cal = (S.cal || '').trim(); // the Cal.com booking link; book.js checks its form

// ---------- Films: the shown ones only (held films and films with no stream stay off) ----------
const dims = {};
for (const p of Object.values(probe)) {
  const slug = SLUGS[p.id];
  if (slug) dims[slug] = { secs: p.secs, w: p.w, h: p.h };
}
const films = W.films
  .filter((f) => !f.hold && has(`/media/work/${f.slug}/hls/master.m3u8`))
  .map((f) => ({ ...f, ...(dims[f.slug] || { secs: 0, w: 1920, h: 1080 }) }));
const bySlug = new Map(films.map((f) => [f.slug, f]));
const pick = (slugs) => slugs.map((s) => bySlug.get(s)).filter(Boolean);
// 'saas' was "Product films" until 27 November; it now carries the name of the Work page's SaaS section.
// Frame's questions (the designer, 2026-11-27: "build him like an assistant"): the pill's mark opens a panel of questions, each
// answered with words already on the site (the FAQ, the process, the booking section, the Work page) and a way there.
// Nothing here says more than the page does. A sample for my OK; more questions can follow.
const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
const faqA = (q) => (H.faq?.items || []).find((i) => i.q === q)?.a;
const stepNames = (H.process?.steps || []).map((st) => st.title.toLowerCase());
const ASK = [
  { q: 'Show me the SaaS films', a: `${NUM[films.filter((f) => (f.filters || []).includes('saas')).length] || 'A few'} of them, at the top of the Work page.`, go: ['/work/#saas-films', 'See the SaaS films'] },
  { q: 'What do you do?', a: faqA('What do you do?'), go: ['/#services', 'See the services'] },
  { q: 'How does the work run?', a: stepNames.length > 1 && `${NUM[stepNames.length]} steps: ${stepNames.slice(0, -1).join(', ')} and ${stepNames.at(-1)}.`, go: ['/#process', 'See the steps'] },
  { q: 'Do you use AI?', a: faqA('Do you use AI?') },
  { q: 'Book a call', a: H.book?.lead, go: ['/#book', 'Pick a time', 'primary'] },
].filter((x) => x.a);
const FILTERS = [['ai', 'Made with AI'], ['saas', 'SaaS'],['founder', 'Founders'], ['events', 'Events'], ['brand', 'Brand']];

// Brands: a brand shows only while at least one of its films is shown.
// A brand shows when one of its films is on the site, or when it is a client logo supplied without a film (band).
const brands = B.brands.filter((b) => (b.films || []).some((s) => bySlug.has(s)) || (b.band && b.logo));
const brandOf = (film) => brands.find((b) => b.name === film.client && b.logo) || brands.find((b) => b.logo && b.films.includes(film.slug));

// ---------- Small parts ----------
// A heading: every word its own span, so the words rise in one after another. One face throughout (Funnel Display).
const heading = (text) => text.split(' ').map((word) => `<span class="w"><span class="w__i">${esc(word)}</span></span>`).join(' ');

const logoSvg = readFileSync(join(site, 'assets/img/kite-logo.svg'), 'utf8')
  .replace('<svg ', '<svg class="logo" focusable="false" ')
  .replace(/ role="img" aria-label="Project Kite"/, ' aria-hidden="true"');
const mark = (cls = 'mark') => `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><rect x="13" y="13" width="38" height="38" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="32" cy="32" r="11" fill="currentColor"/><g class="mark__h" stroke="currentColor" stroke-width="2.5"><rect x="8.5" y="8.5" width="9" height="9"/><rect x="46.5" y="8.5" width="9" height="9"/><rect x="8.5" y="46.5" width="9" height="9"/><rect x="46.5" y="46.5" width="9" height="9"/></g></svg>`;
const icon = (id) => `<svg class="ic ic--${id}" aria-hidden="true" focusable="false"><use href="#${id}"/></svg>`;
// Link icons: one line set on a 24 grid (1.8 stroke, round ends, the weight of 15px Funnel Display), drawn inline so
// each part can move on hover: the film presses play, the layers part, the route redraws, the question tilts, the
// frame lifts, the booked day lands.
const NICONS = {
  work: '<rect x="3" y="5" width="18" height="14" rx="3"/><path class="nic__m nic__fill" d="M10.2 9.4v5.2l4.3-2.6z"/>',
  services: '<path class="nic__m nic__up" d="M12 3.6 20.4 8.3 12 13 3.6 8.3z"/><path d="M3.6 12.5 12 17.2 20.4 12.5"/><path class="nic__m nic__down" d="M3.6 16.4 12 21.1 20.4 16.4"/>',
  process: '<circle cx="5.5" cy="6.5" r="2.2"/><path class="nic__route" d="M7.7 6.5H10a2.5 2.5 0 0 1 2.5 2.5v6a2.5 2.5 0 0 0 2.5 2.5h1.3"/><circle class="nic__m nic__end" cx="18.5" cy="17.5" r="2.2"/>',
  faq: '<path d="M5 4.5h14a2 2 0 0 1 2 2V15a2 2 0 0 1-2 2h-6.5L8 20.5V17H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z"/><g class="nic__m nic__tilt"><path d="M9.9 8.9a2.2 2.2 0 1 1 3 2.05c-.55.2-.9.7-.9 1.25v.3"/><circle class="nic__fill" cx="12" cy="14.5" r=".5"/></g>',
  // Home is the pill's logo, so the two read as one thing (the designer, 2026-11-22): the selection frame, its dot and four
  // corner handles, the 64-unit mark set on this grid (frame 14 across, dot 4.2 in radius, handles 3.6).
  home: '<g class="nic__m nic__lift"><rect x="5" y="5" width="14" height="14"/><circle class="nic__fill" cx="12" cy="12" r="4.2" stroke="none"/><path class="nic__fill" stroke="none" d="M3.2 3.2h3.6v3.6H3.2zM17.2 3.2h3.6v3.6h-3.6zM3.2 17.2h3.6v3.6H3.2zM17.2 17.2h3.6v3.6h-3.6z"/></g>',
  book: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.8h17"/><path class="nic__m nic__up" d="M8 3v4M16 3v4"/><circle class="nic__m nic__end nic__fill" cx="12" cy="15.2" r="1.7"/>',
};
const nicon = (name) => `<svg class="nic nic--${name}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${NICONS[name]}</svg>`;
const sel = () => `<span class="sel" aria-hidden="true">${'<i></i>'.repeat(8)}</span>`;
const sprite = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
<symbol id="i-arrow" viewBox="0 0 1 1"><path d="M0.16,0.84 L0.8,0.2 M0.34,0.18 L0.82,0.18 L0.82,0.66" fill="none" stroke="currentColor" stroke-width="0.12" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="i-play" viewBox="0 0 1 1"><path fill="currentColor" d="M0.28,0.14 L0.86,0.5 L0.28,0.86 Z"/></symbol>
<symbol id="i-plus" viewBox="0 0 1 1"><path d="M0.5,0.18 L0.5,0.82 M0.18,0.5 L0.82,0.5" fill="none" stroke="currentColor" stroke-width="0.11" stroke-linecap="round"/></symbol>
<symbol id="i-close" viewBox="0 0 1 1"><path d="M0.2,0.2 L0.8,0.8 M0.8,0.2 L0.2,0.8" fill="none" stroke="currentColor" stroke-width="0.12" stroke-linecap="round"/></symbol>
<symbol id="i-prev" viewBox="0 0 1 1"><path d="M0.64,0.16 L0.3,0.5 L0.64,0.84" fill="none" stroke="currentColor" stroke-width="0.13" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="i-next" viewBox="0 0 1 1"><path d="M0.36,0.16 L0.7,0.5 L0.36,0.84" fill="none" stroke="currentColor" stroke-width="0.13" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="i-mail" viewBox="0 0 24 24"><path d="M3.5 6.5h17v11h-17z M3.5 7l8.5 6.5L20.5 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></symbol>
</svg>`;

// Columns of 12 each scatter tile spans above 760px, as .s1 to .s13 in cue.css. One column is about 7.6vw less 10px,
// so each tile's sizes asks for its real width: the 8-column closing tile is 869px at 1440 and loads the 1920 still at 2x.
const SCATTER_SPAN = [5, 4, 4, 4, 4, 6, 5, 4, 5, 3, 4, 5, 8];

// A film's still, sized from its own poster ladder.
const pic = (film, { sizes = '(max-width: 700px) 90vw, 40vw', cls = 'tile__media', eager = false, alt = '' } = {}) => {
  const base = `/media/work/${film.slug}/`;
  const webp = [[640, 'poster-640.webp'], [960, 'poster-960.webp'], [1280, 'poster.webp'], [1920, 'poster-1920.webp']]
    .filter(([, f]) => has(base + f)).map(([w, f]) => `${base}${f} ${w}w`).join(', ');
  const jpg = [[640, 'poster-640.jpg'], [1280, 'poster.jpg'], [1920, 'poster-1920.jpg']]
    .filter(([, f]) => has(base + f)).map(([w, f]) => `${base}${f} ${w}w`).join(', ');
  const src = has(base + 'poster-640.jpg') ? `${base}poster-640.jpg` : `${base}poster.jpg`;
  return `<picture class="${cls}">${webp ? `<source type="image/webp" srcset="${webp}" sizes="${sizes}">` : ''}<img src="${src}"${jpg ? ` srcset="${jpg}" sizes="${sizes}"` : ''} alt="${esc(alt)}" width="${film.w}" height="${film.h}" loading="${eager ? 'eager' : 'lazy'}" decoding="async"${eager ? ' fetchpriority="high"' : ''}></picture>`;
};
// The player's still: the 1920 still where a film has one (POSTER_1920 in build-media.mjs), else the 1280 one.
const bigPoster = (film) => {
  const base = `/media/work/${film.slug}/`;
  return has(base + 'poster-1920.jpg') ? base + 'poster-1920.jpg' : base + 'poster.jpg';
};
const loopSrc = (film) => {
  const base = `/media/work/${film.slug}/`;
  return has(base + 'loop-540.mp4') ? base + 'loop-540.mp4' : has(base + 'loop.mp4') ? base + 'loop.mp4' : '';
};
const fmt = (s) => { const t = Math.round(s); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const aiTag = (f) => (f.genai ? '<span class="tag tag--ai">Made with AI</span>' : '');
// Optical size, in two steps. Equal box area for every logo, so a long wordmark and a square badge read at the same
// size; then halfway (in log terms) toward the median ink area, since at one box area a solid tile (Vedron) carries
// 3.8x the ink of an outline mark (Indie Fest). Linear size x (median / ink)^0.25 takes the spread to about 1.95x.
// b.ink is the share of the logo's box that is ink (content/brands.json, printed by prep-logos.mjs).
const boxW = (b, k) => Math.min(92, 36 * Math.sqrt(b.ar) * k);
const inkArea = (b) => boxW(b, b.k || 1) ** 2 / b.ar * b.ink;
const inkMid = (() => { const a = brands.filter((b) => b.logo && b.ink).map(inkArea).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; })();
const logoMask = (b, cls = 'blogo', scale = 1) => {
  const k = (b.k || 1) * scale * (b.ink && inkMid ? (inkMid / inkArea(b)) ** 0.25 : 1);
  const w = Math.min(Math.round(92 * scale), Math.round(36 * Math.sqrt(b.ar) * k));
  const h = Math.round(w / b.ar);
  return `<span class="${cls}" role="img" aria-label="${esc(b.name)}" style="--logo:url(/${b.logo});width:${w}px;height:${h}px"></span>`;
};

// A film tile: one button that opens the player, the still inside the frame the player lifts the film out of.
const tile = (f, opts = {}) => `<button class="tile__frame${opts.cls ? ' ' + opts.cls : ''}" type="button" data-open-film="${f.slug}" data-cursor="play"${f.genai ? ' data-ai' : ''}${opts.copy ? ' tabindex="-1" aria-hidden="true"' : ''} aria-label="Play ${esc(f.title)}${f.genai ? ', made with AI' : ''}">${pic(f, { ...opts, cls: 'tile__media' })}</button>`;

// ---------- Shared chrome ----------
const nav = (here = 'home') => `<header class="nav">
  <a class="nav__logo" href="/" aria-label="Project Kite, home">${logoSvg}</a>
  <nav class="nav__links" aria-label="Main" data-capsule>
    <a href="/work/"${here === 'work' ? ' aria-current="page"' : ''}>${nicon('work')}<span data-roll>Work</span></a><a href="/#services">${nicon('services')}<span data-roll>Services</span></a><a href="/#process">${nicon('process')}<span data-roll>Process</span></a><a href="/#faq">${nicon('faq')}<span data-roll>FAQ</span></a>
  </nav>
  <div class="nav__end">${here === 'home' ? '' : '<a class="btn btn--ghost nav__view" href="/work/">See the work</a>'}<a class="btn${here === 'home' ? ' btn--ghost' : ''}" href="/#book">Book a call</a></div>
</header>`;
// On the home page the opening's own Book a call is the one wasabi button on the first screen, so the header's is plum,
// and the opening's own See the work stands in for the header's.

// The opening's ring: one button per film (the player opens on a press), each a thin card in its film's own shape
// (data-ar, width over height; ring.js sizes it, turns it in depth and rounds its corners): its still (ring.jpg) with
// its loop over it (ring.mp4; ring.js plays every loop on screen at once). All in colour. The selection frame marks the
// film the keyboard is on. scripts/build-ring-loops.mjs makes ring.jpg (about 600 x 600 pixels' worth, in the film's
// shape) and ring.mp4; a film without them falls back to its poster ladder.
const stillSize = (f) => { const r = f.w / f.h; return `width="${Math.round(600 * Math.sqrt(r))}" height="${Math.round(600 / Math.sqrt(r))}"`; };
const ringStill = (f) => (has(`/media/work/${f.slug}/ring.jpg`) ? `/media/work/${f.slug}/ring.jpg` : '');
const ringLoop = (f) => (has(`/media/work/${f.slug}/ring.mp4`) ? `/media/work/${f.slug}/ring.mp4` : '');
// The films round the front when the arrival settles (the first five and the last four) load first.
const ringTile = (f, i, all) => `<button class="ring__tile" type="button" data-ring-tile data-open-film="${f.slug}" data-ar="${+(f.w / f.h).toFixed(4)}" data-cursor="play"${f.genai ? ' data-ai' : ''}${ringLoop(f) ? ` data-loop="${ringLoop(f)}"` : ''} aria-label="Play ${esc(f.title)}${f.genai ? ', made with AI' : ''}, ${i + 1} of ${all.length}"><span class="ring__face">${ringStill(f) ? `<img class="ring__img" src="${ringStill(f)}" alt="" ${stillSize(f)} decoding="async"${i < 5 || i >= all.length - 4 ? ' fetchpriority="high"' : ''}>` : pic(f, { sizes: '(max-width: 809px) 80vw, 39vw', cls: 'ring__img', eager: true })}</span>${sel()}</button>`;

// The menu: the pill at the foot of the screen opens into a full panel. Big links, each with its icon; the one under
// the cursor or the keyboard is selected (the selection frame) and the panel beside them shows where it goes, with
// one true line about it. The panel is Kite's world, not our films (the designer, 2026-11-09): the land as dots, home in
// Bangladesh, and each link lights the signals that say where it goes. menu-map.js draws it when the menu first opens.
//   home: Kite's mark at home · views: Work · all five: Services · seal (approved): Process · bubble: FAQ · live: Book Email, Close and the studio's status sit along the foot, Close where the pill was.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const hours = H.book.hours;
const MENU = [
  { key: 'home', href: '/', label: 'Home', icon: 'home', signal: 'home', line: H.hero.title },
  { key: 'work', href: '/work/', label: 'Work', icon: 'work', signal: 'views', line: `${films.length} films for brands, festivals and founders.` },
  { key: 'services', href: '/#services', label: 'Services', icon: 'services', signal: 'all', line: H.services.lead },
  { key: 'process', href: '/#process', label: 'Process', icon: 'process', signal: 'seal', line: H.process.lead },
  { key: 'faq', href: '/#faq', label: 'FAQ', icon: 'faq', signal: 'bubble', line: `${WORDS[H.faq.items.length] || H.faq.items.length} short answers about how we work.` },
  { key: 'book', href: '/#book', label: 'Book a call', icon: 'book', signal: 'live', line: `A ${hours.length}-minute video call, ${DAYS[hours.days[0]]} to ${DAYS[hours.days[hours.days.length - 1]]}.` },
];
const menu = (here = '') => `<div class="pill" data-pill>
  <button class="pill__mark" type="button" popovertarget="ask" aria-label="Ask Frame a question" data-help="Got a question? Press here.">${mark()}</button>
  <button class="pill__menu" type="button" aria-haspopup="dialog" aria-controls="menu" data-menu-open><span class="bars" aria-hidden="true"><i></i><i></i></span><span>Menu</span></button>
</div>
<div class="ask" id="ask" popover role="dialog" aria-labelledby="ask-hi" data-ask>
  <div class="ask__head">
    <span class="ask__frame" aria-hidden="true" data-ask-frame>${mark()}</span>
    <p class="ask__hi" id="ask-hi">Hi, I’m Frame. What would you like to know?</p>
    <button class="ask__close" type="button" popovertarget="ask" popovertargetaction="hide" aria-label="Close">${icon('i-close')}</button>
  </div>
  <div class="ask__log" aria-live="polite" data-ask-log></div>
  <ul class="ask__qs" role="list" data-ask-qs>
    ${ASK.map((x) => `<li class="ask__item"><button class="ask__q" type="button" data-ask-q>${esc(x.q)}</button><div class="ask__a" hidden><p>${esc(x.a)}</p>${x.go ? `<a class="btn${x.go[2] ? '' : ' btn--ghost'} ask__go" href="${x.go[0]}">${esc(x.go[1])}</a>` : ''}</div></li>`).join('\n    ')}
  </ul>
</div>
<dialog class="menu" id="menu" aria-label="Menu">
  <div class="menu__panel">
    <div class="menu__top" aria-hidden="true">${logoSvg}</div>
    <nav class="menu__nav" aria-label="Menu">
      <ul class="menu__links">
        ${MENU.map((m, i) => `<li><a href="${m.href}" data-pv="${i}"${m.key === here ? ' aria-current="page"' : ''}>${nicon(m.icon)}<span class="menu__label">${esc(m.label)}</span>${m.key === here ? '<span class="menu__here" aria-hidden="true"></span>' : ''}${sel()}</a></li>`).join('\n        ')}
      </ul>
    </nav>
    <div class="menu__preview" aria-hidden="true">
      <div class="menu__frame" data-menu-map><canvas class="menu__map"></canvas>${MENU.map((m, i) => `<div class="menu__pv" data-pv="${i}" data-signal="${m.signal}"></div>`).join('')}</div>
      <div class="menu__lines">${MENU.map((m, i) => `<p data-pv="${i}">${esc(m.line)}</p>`).join('')}</div>
    </div>
    <div class="menu__foot">
      <a class="menu__mail" href="mailto:${esc(email)}">${icon('i-mail')}<span>${esc(email)}</span></a>
      <button class="menu__close" type="button" data-menu-close>${icon('i-close')}<span>Close</span></button>
      ${H.status ? `<p class="menu__status"><span class="status__dot" aria-hidden="true"></span>${esc(H.status)}</p>` : '<span></span>'}
    </div>
  </div>
</dialog>`;

const footer = `<footer class="foot">
  <div class="foot__top">
    <a class="foot__mark" href="/" aria-label="Project Kite, home">${mark()}</a>
    <p class="foot__line">${esc(H.footer.line)}</p>
  </div>
  <div class="foot__row">
    <p class="small">© ${S.year} ${esc(S.name)} · ${esc(S.location)}</p>
    <nav class="foot__links" aria-label="Footer"><a href="/work/">Work</a><a href="/#services">Services</a><a href="mailto:${esc(email)}">${esc(email)}</a>${wa ? `<a href="https://wa.me/${wa}">WhatsApp</a>` : ''}${(S.profiles || []).map((p) => `<a href="${esc(p)}" rel="me">${esc(new URL(p).hostname.replace(/^www\./, ''))}</a>`).join('')}</nav>
    <button class="foot__motion" type="button" data-motion-toggle data-help="Feeling nauseous? It’ll reduce the motion.">Pause motion</button>
  </div>
</footer>`;

const player = `<dialog class="player" id="player" aria-labelledby="p-title" tabindex="-1">
  <div class="player__top"><div class="player__tags"><span class="tag" data-p-kind></span> <span class="tag num" data-p-time></span> <span class="tag tag--ai" data-p-ai hidden>Made with AI</span></div>
    <button class="icon-btn" type="button" data-p-close>${icon('i-close')}Close</button></div>
  <div class="player__stage"><div class="player__frame">
    <video controls playsinline preload="metadata" aria-labelledby="p-title"></video>
    ${sel()}
    <div class="player__end" data-p-end hidden><button class="icon-btn" type="button" data-p-again>${icon('i-play')}Watch again</button><button class="icon-btn" type="button" data-p-onward>${icon('i-next')}<span data-p-onward-label>Next film</span><span class="visually-hidden" data-p-onward-ai hidden>, made with AI</span></button></div>
    <div class="player__error" data-p-error hidden><p>This film didn’t load. Check your connection and press play again, or open the page in another browser.</p></div>
  </div></div>
  <div class="player__info">
    <div><p class="small" data-p-client></p><h2 id="p-title" data-p-title></h2><p data-p-desc></p><p class="small player__warn" data-p-warn hidden></p><p class="visually-hidden" aria-live="polite" data-p-status></p></div>
    <div class="player__nav"><button class="btn" type="button" data-p-write>Book a call</button><span class="player__steps" data-help="Your arrow keys work here too."><button class="icon-btn" type="button" data-p-prev aria-label="Previous film">${icon('i-prev')}</button><button class="icon-btn" type="button" data-p-next aria-label="Next film">${icon('i-next')}</button></span></div>
  </div>
</dialog>`;
const filmsJson = () => `<script type="application/json" id="films-data">${JSON.stringify(films.map((f) => ({
  slug: f.slug, path: f.path, title: f.title, client: f.client || '', kind: f.kind, description: f.description || '',
  genai: !!f.genai, flash: !!f.flash, end: f.end || 0, secs: f.secs, w: f.w, h: f.h, filters: f.filters || [],
}))).replace(/</g, '\\u003c')}</script>`;

const page = ({ title, description, path = '/', body, scripts = [], extraCss = [], modules = [], head = '' }) => {
  // The modules the entry script imports are asked for alongside it, not one after another: cue.js imports player.js,
  // and the home page's opening needs ring.js, bits.js and signals.js (the modules list). The addresses must be the
  // ones the imports resolve to, so no ?v= on them.
  const mods = [...scripts.map(versioned), ...(scripts.includes('/assets/js/cue.js') ? ['/assets/js/player.js'] : []), ...modules]
    .map((u) => `<link rel="modulepreload" href="${u}">`).join('\n');
  // Links to the site's own pages are fetched when the pointer rests on them (Chrome and Edge; others ignore it).
  // Not the photos' large files, and on the home page not its own #sections.
  const spec = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: '/*' }, { not: { href_matches: '/media/*' } }, ...(path === '/' ? [{ not: { selector_matches: 'a[href^="/#"]' } }] : [])] }, eagerness: 'moderate' }] });
  const css = ['/assets/css/tokens.css', '/assets/css/cue.css', ...extraCss].filter(has).map((u) => `<link rel="stylesheet" href="${versioned(u)}">`).join('\n');
  const ld = path === '/' ? `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', name: S.name, description: S.description, slogan: S.tagline, address: { '@type': 'PostalAddress', addressCountry: 'BD' }, ...(S.url ? { url: S.url, logo: `${S.url}/assets/img/project-kite-logo-512.png` } : {}), ...(S.profiles?.length ? { sameAs: S.profiles } : {}) },
      { '@type': 'WebSite', name: S.name, ...(S.url ? { url: S.url } : {}) },
    ],
  })}</script>` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${live ? '' : '<meta name="robots" content="noindex, nofollow">\n'}<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#160d12">
${S.url ? `<link rel="canonical" href="${S.url}${path}">\n` : ''}<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(S.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${S.url || ''}${versioned('/media/share/og.png')}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(S.share_alt || '')}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-192.png" sizes="192x192" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/funnel-display.woff" as="font" type="font/woff" crossorigin>
<link rel="preload" href="/assets/fonts/funnel-sans.woff" as="font" type="font/woff" crossorigin>
${head}${css}
${mods}
${ld}
<script>(function(d){d.classList.add('js','cue');try{if(localStorage.getItem('kite-still')==='1')d.classList.add('is-still')}catch(e){}try{if(location.pathname==='/'&&!sessionStorage.getItem('kite-intro')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!d.classList.contains('is-still')){d.classList.add('is-intro');sessionStorage.setItem('kite-intro','1')}}catch(e){}setTimeout(function(){if(!window.__cue)d.classList.remove('cue','is-intro')},3000)})(document.documentElement)</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${sprite}
${body}
${scripts.map((s) => `<script type="module" src="${versioned(s)}"></script>`).join('\n')}
<script type="speculationrules">${spec}</script>
</body>
</html>
`;
};

// ---------- Home ----------
const secHead = (n, id, title, lead, cls = '') => `<div class="sec__head${cls ? ' ' + cls : ''}">
    <p class="ghost" aria-hidden="true">(${String(n).padStart(2, '0')})</p>
    <h2 class="h" id="${id}">${heading(title)}</h2>
    ${lead ? `<p class="sec__lead">${esc(lead)}</p>` : ''}
  </div>`;

// Brands: every shown brand in one line that runs in a loop (top tier first). The second copy only closes the loop.
// Brands set in type are spread evenly through the loop (cells 5, 10, 15, 21 of 21) rather than run together, where
// for about 10s of every loop the band read as a row of plain text.
const bandBrands = (() => {
  const marks = [...brands.filter((b) => b.tier === 'top' && b.logo), ...brands.filter((b) => !(b.tier === 'top') && b.logo)];
  const names = brands.filter((b) => !b.logo);
  const n = marks.length + names.length, out = [...marks];
  names.forEach((b, i) => out.splice(Math.floor((i + 1) * n / names.length) - 1, 0, b));
  return out;
})();
const brandCell = (b) => `<li class="brand">${b.logo ? logoMask(b, 'blogo', 1.2) : `<span class="brand__name">${esc(b.name)}</span>`}</li>`;
const band = (copy) => `<ul class="marquee__run"${copy ? ' aria-hidden="true"' : ' role="list" aria-labelledby="brands-title"'}>${bandBrands.map(brandCell).join('')}</ul>`;

// Each icon is cropped to its own ink (viewBox) and sized to one shared area (--iw / --ih, px on a desktop card), so a
// wide tag and a tall kite read as the same size; scripts/icons/gen.mjs measures them. The symbol keeps its 72 grid.
const iconSprite = existsSync(join(site, 'assets/img/features.svg'));
const icons = iconSprite
  ? (id) => { const f = fit(id); return `<svg class="card__icon" viewBox="${f.box.join(' ')}" style="--iw:${f.w};--ih:${f.h}" aria-hidden="true" focusable="false"><use href="/assets/img/features.svg#${id}" width="72" height="72"/></svg>`; }
  : existsSync(join(site, 'assets/img/features'))
    ? (id) => `<img class="card__icon" src="/assets/img/features/${id}.svg" alt="" width="72" height="72">`
    : () => '<span class="card__icon card__icon--empty" aria-hidden="true"></span>';

// (02) Process: six drawings for the route, on a 48 grid in section (01)'s line (the designer, 2026-11-09: no artwork in this
// section, only the information and icons). Lines are currentColor at 2.9 units, each drawing's one signal is the
// accent token (.ri__fill, or .ri__ink as a 4-unit line) and is the part that moves (cue.css). Inline, not a sprite,
// so those parts can be animated; cue.css styles the classes.
const ROUTE_ICONS = {
  // Discovery call: a video camera, its light on.
  call: '<rect x="4.5" y="13" width="27" height="22" rx="5"/><path d="M31.5 20.6l10.6-5.9c.7-.4 1.4.1 1.4.9v16.8c0 .8-.7 1.3-1.4.9l-10.6-5.9"/><circle class="ri__sig ri__fill ri__on" cx="12.5" cy="20.5" r="3"/>',
  // Research: a magnifier over a person, the audience.
  research: '<g class="ri__lens"><circle cx="20" cy="20" r="13"/><path d="M29.5 29.5 41.5 41.5"/></g><g class="ri__sig ri__fill ri__who"><circle cx="20" cy="15.8" r="3.3"/><path d="M13.4 27a6.6 6.6 0 0 1 13.2 0z"/></g>',
  // Discussion: two speech bubbles, the reply typing.
  talk: '<path d="M10.5 7.5h13a6 6 0 0 1 6 6v5a6 6 0 0 1-6 6H13.4l-4.6 3.9c-.6.5-1.4 0-1.3-.8l.4-3.5a6 6 0 0 1-3.4-5.4v-5.2a6 6 0 0 1 6-6z"/><path class="ri__cut" d="M23.5 19.5h14a6 6 0 0 1 6 6v6a6 6 0 0 1-3.4 5.4l.4 3.5c.1.8-.7 1.3-1.3.8l-4.6-3.9H23.5a6 6 0 0 1-6-6V25.5a6 6 0 0 1 6-6z"/><g class="ri__sig ri__fill ri__dots"><circle cx="24.5" cy="28.5" r="2.2"/><circle cx="30.5" cy="28.5" r="2.2"/><circle cx="36.5" cy="28.5" r="2.2"/></g>',
  // Production: a pencil, and the line it has drawn.
  make: '<path class="ri__sig ri__ink ri__line" d="M5 40.5c2.5-5.5 5.5-5.5 7.5-1s5 5 7.5.5 4.5-4.5 7-3"/><g class="ri__pen"><path d="M27 37l-.3-8L37.3 8.6a4 4 0 0 1 7.1 3.6L33.8 32.6zM26.7 29l7.1 3.6M34 14.7l7.1 3.7"/></g>',
  // Delivery: a tray, the files dropping in.
  deliver: '<path d="M5 27h9.5l3 5h13l3-5H43v10.5a4.5 4.5 0 0 1-4.5 4.5h-29A4.5 4.5 0 0 1 5 37.5z"/><path class="ri__sig ri__ink ri__drop" d="M24 5v17m-6.5-6.5L24 22l6.5-6.5"/>',
  // Report: a chart, this round's bar the one that moved.
  report: '<path d="M6 6v36h36"/><rect class="ri__mute" x="12" y="26" width="7" height="10" rx="1.5"/><rect class="ri__mute" x="21.5" y="20" width="7" height="16" rx="1.5"/><rect class="ri__sig ri__fill ri__now" x="31" y="10" width="7" height="26" rx="1.5"/>',
};
const routeIcon = (k) => `<svg class="route__icon" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${ROUTE_ICONS[k] || ''}</svg>`;

// (03) Services and (05) the questions: a drawing for each (the designer, 2026-11-15: "on the cards add icons", "add icons here
// too"), on the process drawings' 48 grid in their line. Lines are currentColor; each drawing's one signal (.g-sig) is
// a filled shape (.g-fill, .g-round when its corners are rounded by a line) or a heavier line (.g-line), grey until its
// service or question is open or under the pointer, then the accent (cue.css); .g-mute is grey detail; AI is the kite
// mark in the AI colour (.g-ai). Each entry in content/services.json and home.json's faq names its drawing as `icon`.
// The drawings and their contact sheet: _source/icons-2026-11-15/.
const GLYPHS = {
  // What do you do: three layers, the top one lit (the menu's Services drawing).
  layers: '<path class="g-sig g-fill g-round" d="M24 8.2 39.6 16.6 24 25 8.4 16.6z"/><path d="M7.5 24.6 24 33.4l16.5-8.8M7.5 32.4 24 41.2l16.5-8.8"/>',
  // Monthly or by project: a month, one day marked.
  month: '<rect x="6.5" y="9.5" width="35" height="31" rx="5"/><path d="M6.5 18h35M16 5.5v7M32 5.5v7"/><g class="g-mute"><circle cx="15" cy="25.5" r="2.3"/><circle cx="24" cy="25.5" r="2.3"/><circle cx="33" cy="25.5" r="2.3"/><circle cx="15" cy="33.5" r="2.3"/><circle cx="24" cy="33.5" r="2.3"/></g><rect class="g-sig g-fill" x="29" y="29.5" width="8" height="8" rx="2"/>',
  // What's in a package: a box, its tape lit.
  box: '<path d="M24 6.8 40.5 15.4v17.5L24 41.5 7.5 32.9V15.4z"/><path d="M7.5 15.4 24 24l16.5-8.6M24 24v17.5"/><path class="g-sig g-line" d="M15.75 11.1 32.25 19.7v17.5"/>',
  // Ads: a megaphone, its sound lit.
  megaphone: '<path d="M7 19.5h7L30.5 10v28L14 28.5H7a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2z"/><path d="M14 28.5l2.8 9.2h4.4l-2.4-8"/><path class="g-sig g-line" d="M36 18.4a7.6 7.6 0 0 1 0 11.2M40.2 13.8a14 14 0 0 1 0 20.4"/>',
  // AI: the kite mark in the AI colour, as on the "Where we use AI" card (kite-logo.svg's first polygon, 37 units tall).
  ai: '<path class="g-ai" d="M39.49 24.15L32.14 28.3L31.96 28.4L27.7 30.97L27.74 31.05L35.34 42.5L20.22 42.5L9.31 5.5L27.34 5.5L26.05 24.26L30.15 19.48L39.49 8.07Z"/>',
  // Rounds of changes: two arrows round a circle, this round's lit.
  rounds: '<path d="M9.1 19.73A15.5 15.5 0 0 1 38.16 17.7M39.23 12.2L38.16 17.7L32.8 16.06"/><path class="g-sig g-line" d="M38.9 28.27A15.5 15.5 0 0 1 9.84 30.3M8.77 35.8L9.84 30.3L15.2 31.94"/>',
  // Outside Bangladesh: a globe, a pin on it.
  globe: '<circle cx="21.5" cy="26.5" r="15"/><ellipse cx="21.5" cy="26.5" rx="6.4" ry="15"/><path d="M6.5 26.5h30"/><path class="g-sig g-fill" fill-rule="evenodd" d="M36.5 22.6c-1.6-1.7-6.6-6.9-6.6-11.1a6.6 6.6 0 0 1 13.2 0c0 4.2-5 9.4-6.6 11.1zM36.5 9a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5z"/>',
  // A larger company: a tall building, one window lit.
  building: '<rect x="12.5" y="5.5" width="23" height="36" rx="3"/><path d="M5.5 41.5h37M21 41.5v-6.5h6v6.5"/><g class="g-mute"><rect x="17" y="11" width="4.5" height="4.5" rx="1"/><rect x="26.5" y="11" width="4.5" height="4.5" rx="1"/><rect x="17" y="19" width="4.5" height="4.5" rx="1"/><rect x="17" y="27" width="4.5" height="4.5" rx="1"/><rect x="26.5" y="27" width="4.5" height="4.5" rx="1"/></g><rect class="g-sig g-fill" x="26.5" y="19" width="4.5" height="4.5" rx="1"/>',
  // Strategy and research: a target, an arrow in its centre.
  target: '<path d="M37.04 20.53A16 16 0 1 1 27.47 10.96M22 17.4a8.6 8.6 0 1 0 8.6 8.6M24.6 23.4 29 19M29 13v6h6l6-6h-6V7z"/><circle class="g-sig g-fill" cx="22" cy="26" r="3.7"/>',
  // Brand and design: a circle, a square and a triangle, the triangle lit.
  shapes: '<circle cx="14.6" cy="33.4" r="8.4"/><rect x="26.4" y="25.6" width="15.6" height="15.6" rx="2.4"/><path class="g-sig g-fill g-round" d="M24 6.8 32.6 21.2H15.4z"/>',
  // Content and social: a phone, a post just liked.
  phone: '<rect x="12.5" y="5.5" width="23" height="37" rx="5"/><path d="M21 10.5h6"/><path class="g-sig g-fill" d="M24 32.2c-1.1-.9-8.6-5.7-8.6-11a4.7 4.7 0 0 1 8.6-2.6 4.7 4.7 0 0 1 8.6 2.6c0 5.3-7.5 10.1-8.6 11z"/>',
  // Websites and stores: a browser window, the pointer on it.
  browser: '<rect x="5.5" y="8.5" width="37" height="27" rx="4"/><path d="M5.5 15.5h37"/><circle class="g-mute" cx="10" cy="12" r="1.3"/><circle class="g-mute" cx="14" cy="12" r="1.3"/><path class="g-sig g-fill g-round" d="M27.5 22v18.2l4.5-4.2 3.3 7 3.2-1.5-3.2-6.9 6.1-.4z"/>',
  // Video and motion: a clapperboard, the stick coming down (two stripes cut out of it).
  clapper: '<rect x="6.5" y="21" width="35" height="20.5" rx="3"/><path class="g-sig g-fill" fill-rule="evenodd" d="M6.5 17.4L40.95 8.81L39.49 2.99L5.05 11.58ZM15.5 14.23L19.38 13.26L21.47 8.41L17.59 9.38ZM25.2 11.81L29.08 10.84L31.17 5.99L27.29 6.96Z"/>',
  // Creators, PR and events: a microphone, its head live.
  mic: '<rect class="g-sig g-fill" x="17.5" y="4.5" width="13" height="22" rx="6.5"/><path d="M11 20.5a13 13 0 0 0 26 0M24 33.5v8M17.5 41.5h13"/>',
  // Founder branding: a person, what they think said aloud.
  person: '<circle cx="17.5" cy="17.5" r="6.8"/><path d="M5.5 41.5a12 12 0 0 1 24 0"/><path class="g-sig g-fill" d="M31.5 4.5h8a4 4 0 0 1 4 4v4.5a4 4 0 0 1-4 4h-4.8l-3.9 3.7v-3.7a4 4 0 0 1-3.3-4V8.5a4 4 0 0 1 4-4z"/>',
  // Shows and series: a television, the next episode playing.
  tv: '<rect x="5.5" y="14" width="37" height="27" rx="5"/><path d="M16.5 5.5 24 14l7.5-8.5"/><path class="g-sig g-fill g-round" d="M21 21.7v11.6l9.4-5.8z"/>',
};
const glyph = (k, cls) => (GLYPHS[k] ? `<svg class="gl ${cls}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${GLYPHS[k]}</svg>` : '');

// The photo ring at the top of Selected work: links to the large photos (they work with no script), which orb.js
// turns into a ring and a large view. Only photos whose tiles exist (npm run orb) are shown.
const ORB = H.showcase.orb || { photos: [] };
const orbPhotos = ORB.photos.map((p, i) => ({ ...p, n: String(i + 1).padStart(2, '0') })).filter((p) => has(`/media/orb/photo-${p.n}-480.webp`));
const orbSrc = (n, w) => `/media/orb/photo-${n}-${w}.webp`;
const orbBlock = orbPhotos.length ? `<div class="orb" data-orb>
    <ul class="orb__ring" role="list" aria-label="${orbPhotos.length} photos, made with AI">
      ${orbPhotos.map((p, i) => `<li class="orb__card"><a class="orb__link" href="${orbSrc(p.n, 1600)}" data-orb-i="${i}" data-large="${orbSrc(p.n, 960)} 960w, ${orbSrc(p.n, 1600)} 1600w" data-cursor="view" draggable="false"><span class="orb__pic"><img src="${orbSrc(p.n, 480)}" srcset="${orbSrc(p.n, 480)} 480w, ${orbSrc(p.n, 960)} 960w" sizes="(max-width: 760px) 34vw, 16vw" alt="${esc(p.alt)}" width="480" height="600" loading="lazy" decoding="async" draggable="false"><i class="orb__fog" aria-hidden="true"></i></span>${sel()}</a></li>`).join('\n      ')}
    </ul>
    <div class="orb__info">
      <div class="orb__words">
        ${ORB.client ? `<p class="orb__client">${esc(ORB.client)}</p>` : ''}
        <h3 class="orb__title">${esc(ORB.title)}</h3>
        <p class="orb__text">${esc(ORB.text)}</p>
      </div>
      <div class="orb__side">
        <span class="tag tag--ai">Made with AI</span>
        <p class="small orb__hint">${esc(ORB.hint)}</p>
        <div class="orb__turn" data-orb-turn hidden><button class="icon-btn" type="button" data-orb-step="-1" aria-label="Previous photo">${icon('i-prev')}</button><button class="icon-btn" type="button" data-orb-step="1" aria-label="Next photo">${icon('i-next')}</button></div>
      </div>
    </div>
  </div>` : '';
const lightbox = orbPhotos.length ? `<dialog class="lightbox" id="lightbox" aria-label="Photo, made with AI" tabindex="-1">
  <div class="lightbox__top"><span class="tag tag--ai">Made with AI</span><span class="tag num" data-lb-count></span><button class="icon-btn" type="button" data-lb-close>${icon('i-close')}Close</button></div>
  <div class="lightbox__stage" data-lb-stage><img class="lightbox__img" alt="" data-lb-img draggable="false"></div>
  <div class="lightbox__foot"><p class="lightbox__cap" aria-hidden="true" data-lb-cap></p><p class="visually-hidden" aria-live="polite" data-lb-status></p><span class="lightbox__steps"><button class="icon-btn" type="button" data-lb-step="-1" aria-label="Previous photo">${icon('i-prev')}</button><button class="icon-btn" type="button" data-lb-step="1" aria-label="Next photo">${icon('i-next')}</button></span></div>
</dialog>` : '';

const reel = has('/media/hero/showreel.mp4');
// The service sheets fold, one open at a time (the designer, 2026-11-14): each name is its sheet's button, inside the heading,
// and the first sheet starts open. Closed rows are hidden="until-found", so the browser's find still reaches them and
// opens their sheet. cue.js does the opening; without script, cue.css shows every sheet open.
const svcNum = (i, j) => `${i + 1}.${j + 1}`;
const bookConfig = JSON.stringify(H.book.hours);

// The opening's headline: set in its own lines (home.json hero.lines), with the words in hero.select held in Kite's
// selection frame, as on the deck's cover (the designer, 2026-11-10). The lines must read as the title, and the selected words
// must sit within one line.
const heroLineList = H.hero.lines || [H.hero.title];
if (heroLineList.join(' ') !== H.hero.title) throw new Error('home.json: hero.lines must read as hero.title');
const heroSelect = (H.hero.select || '').trim();
if (heroSelect && !heroLineList.some((l) => l.includes(heroSelect))) throw new Error('home.json: hero.select must sit within one of hero.lines');
const heroLine = (line) => {
  const at = heroSelect ? line.indexOf(heroSelect) : -1;
  if (at < 0) return heading(line);
  const before = line.slice(0, at).trim(), after = line.slice(at + heroSelect.length).trim();
  return `${before ? `${heading(before)} ` : ''}<span class="hero__sel">${heading(heroSelect)}${sel()}</span>${after ? ` ${heading(after)}` : ''}`;
};
const heroLines = heroLineList.map((line) => `<span class="hero__line">${heroLine(line)}</span>`).join(' ');
// The ring's order (home.json hero.ring): the films the designer leads with come to the front first; a shown film the list
// leaves out joins at the end, in work.json order.
const ringLead = pick(H.hero.ring || []);
const ringFilms = [...ringLead, ...films.filter((f) => !ringLead.includes(f))];

// The work comes first (the designer, 2026-11-17: "We are overexplaining everything on the top rather than showing My
// portfolio"): the opening, the brands, the films and Selected work; then "Tell us what you need" (H.benefits.cta), the
// first ask once the work has been seen, in a band of its own; then what we do, why, how the work runs, the questions,
// the booking, and the closing scene straight after it. The ghost numbers (01)–(05) follow the page.
let home = '';
home += `${nav()}
${menu('home')}
<div class="intro" aria-hidden="true"><div class="intro__mark">${mark('intro__svg')}</div></div>
<main id="main">
<section class="hero" aria-labelledby="hero-title" data-hero>
  <div class="hero__bits" aria-hidden="true" data-bits><canvas class="hero__field"></canvas></div>
  <div class="hero__text">
    <h1 class="hero__title" id="hero-title">${heroLines}</h1>
    ${H.status ? `<p class="hero__status"><span class="status__dot" aria-hidden="true"></span>${esc(H.status)}</p>` : ''}
    ${H.hero.lead ? `<p class="hero__lead">${esc(H.hero.lead)}</p>` : ''}
    <div class="hero__actions"><a class="btn" href="#book">${esc(H.hero.primary)}</a><a class="btn btn--ghost" href="/work/">${esc(H.hero.secondary)}</a><button class="hero__pause" type="button" data-motion-toggle data-icon data-help="Feeling nauseous? It’ll reduce the motion." aria-label="Pause motion"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="hero__pause-bars" d="M8.5 6.5v11M15.5 6.5v11"/><path class="hero__pause-play" d="M8.5 6.2v11.6L18 12z"/></svg></button></div>
  </div>
  <div class="ring" data-ring role="group" aria-roledescription="carousel" aria-label="Films" aria-describedby="ring-hint">
    <p class="visually-hidden" id="ring-hint">Arrow keys bring a film to the front. Enter plays it.</p>
    <div class="ring__stage" data-ring-stage>
      ${ringFilms.map(ringTile).join('')}
    </div>
  </div>
</section>

<section class="brands" aria-labelledby="brands-title">
  <div class="brands__text">
    <h2 class="brands__title" id="brands-title">${esc(H.brands.title)}</h2>
    <p class="small">${esc(H.brands.lead)}</p>
  </div>
  <div class="marquee" data-marquee>
    <div class="marquee__track">${band(false)}${band(true)}</div>
  </div>
</section>

<section class="sec films" id="films" aria-labelledby="films-title">
  ${secHead(1, 'films-title', H.films.title, H.films.lead, 'sec__head--center')}
  <ul class="fcards" role="list">
    ${pick(H.films.picks).map((f) => {
      const b = brandOf(f);
      const loop = loopSrc(f);
      return `<li class="fcard reveal">
      <button class="tile__frame fcard__frame" type="button" data-open-film="${f.slug}" data-cursor="play"${f.genai ? ' data-ai' : ''} aria-label="Play ${esc(f.title)}${f.genai ? ', made with AI' : ''}">
        ${pic(f, { sizes: '(max-width: 760px) 92vw, 44vw' })}
        ${loop ? `<video class="fcard__loop" muted loop playsinline preload="none" data-hover-loop="${loop}" aria-hidden="true"></video>` : ''}
        <span class="fcard__gray" aria-hidden="true">${pic(f, { sizes: '(max-width: 760px) 92vw, 44vw', cls: 'fcard__grayimg' })}</span>
        <span class="fcard__play" aria-hidden="true">${icon('i-play')}</span>
      </button>
      <div class="fcard__meta">
        ${b ? logoMask(b, 'blogo fcard__logo') : ''}
        <div class="fcard__words">${b ? '' : `<p class="fcard__client">${esc(f.client || 'Own project')}</p>`}<h3 class="fcard__title">${esc(f.title)}</h3></div>
        <p class="fcard__tags"><span class="tag">${esc(f.kind)}</span>${aiTag(f)}<span class="tag num">${fmt(f.secs)}</span></p>
      </div>
    </li>`;
    }).join('\n    ')}
  </ul>
</section>

<section class="showcase" aria-labelledby="showcase-title">
  <div class="showcase__head">
    <h2 class="h" id="showcase-title">${heading(H.showcase.title)}</h2>
    <a class="btn btn--ghost" href="/work/">${esc(H.showcase.button)}</a>
  </div>
  ${orbBlock}
  <ul class="scatter" role="list">
    ${pick(H.showcase.picks).map((f, i) => `<li class="scatter__item s${i + 1}"><div class="scatter__inner" data-speed="${[0.12, -0.08, 0.18, -0.14, 0.06, 0.2, -0.1, 0.14, -0.18, 0.1, 0.16, -0.06, 0.08][i % 13]}">
      ${tile(f, { sizes: `(max-width: 760px) ${i === 12 ? 92 : 46}vw, calc(${SCATTER_SPAN[i % 13]} * 7.6vw - 10px)` })}
      <p class="scatter__cap"><span>${esc(f.client || 'Own project')}</span> ${esc(f.title)}</p>
    </div></li>`).join('\n    ')}
  </ul>
</section>

<div class="sec cta-sec">
  <div class="cta-band reveal">
    <span class="cta-band__kite" aria-hidden="true">${mark()}</span>
    <div><h2 class="cta-band__title">${esc(H.benefits.cta.title)}</h2><p class="cta-band__text">${esc(H.benefits.cta.text)}</p></div>
    <a class="btn" href="#book">${esc(H.benefits.cta.button)}</a>
  </div>
</div>

<section class="sec services" id="services" aria-labelledby="services-title">
  ${secHead(2, 'services-title', H.services.title, H.services.lead)}
  <div class="services__body">
    <div class="services__reel">
      ${reel ? `<figure class="frame reveal">
        <div class="frame__box"><video class="frame__video" muted loop playsinline preload="none" poster="/media/hero/showreel-poster.jpg" width="1280" height="720" data-loop data-src-sm="/media/hero/showreel-540.mp4" data-src-lg="/media/hero/showreel.mp4" aria-label="Showreel, no sound"></video>${sel()}</div>
        <figcaption class="small">${esc(H.services.reel_caption)}</figcaption>
      </figure>` : ''}
    </div>
    <div class="services__list">
      ${SV.sheets.map((s, i) => `<article class="svc reveal" aria-labelledby="svc-${i}">
        <p class="svc__n" aria-hidden="true">${i + 1}</p>
        <div class="svc__body">
          <h3 class="svc__title" id="svc-${i}"><button class="svc__btn" type="button" aria-expanded="${i ? 'false' : 'true'}" aria-controls="svc-${i}-rows">${glyph(s.icon, 'svc__glyph')}<span class="svc__name">${esc(s.name)}</span><span class="svc__icon" aria-hidden="true">${icon('i-plus')}</span></button></h3>
          <div class="svc__items" id="svc-${i}-rows"${i ? ' hidden="until-found"' : ''}><p class="svc__lead">${esc(s.lead)}</p><ol class="svc__rows" role="list">${s.items.map((it, j) => `<li><span class="svc__i" aria-hidden="true">${svcNum(i, j)}</span><span class="svc__t">${esc(it)}</span></li>`).join('')}</ol></div>
        </div>
      </article>`).join('\n      ')}
    </div>
  </div>
</section>

<section class="sec benefits" id="why" aria-labelledby="why-title">
  ${secHead(3, 'why-title', H.benefits.title, H.benefits.lead)}
  <ul class="cards" role="list"${iconSprite ? ` style="--iw-max:${Math.max(...H.benefits.items.map((it) => fit(it.icon).w))};--ih-max:${Math.max(...H.benefits.items.map((it) => fit(it.icon).h))}"` : ''}>
    ${H.benefits.items.map((it) => `<li class="card reveal">${icons(it.icon)}<h3 class="card__title">${esc(it.title)}</h3><p class="card__text">${esc(it.text)}</p></li>`).join('\n    ')}
  </ul>
</section>

<section class="sec process" id="process" aria-labelledby="process-title">
  ${secHead(4, 'process-title', H.process.title, H.process.lead, 'sec__head--center')}
  <ol class="route" role="list" data-route>
    ${H.process.steps.map((s) => `<li class="route__step">
      <span class="route__node">${routeIcon(s.icon)}</span>
      <h3 class="route__title">${esc(s.title)}</h3>
      <p class="route__get"><span>${esc(H.process.get_label || 'You get')}<span class="visually-hidden">:</span></span> ${esc(s.get)}</p>
    </li>`).join('\n    ')}
  </ol>
</section>

<section class="sec faq" id="faq" aria-labelledby="faq-title">
  <div class="faq__side">
    <p class="ghost" aria-hidden="true">(05)</p>
    <h2 class="h" id="faq-title">${heading(H.faq.title)}</h2>
    <p class="sec__lead">${esc(H.faq.lead)}</p>
    <div class="faq__stills" data-in aria-hidden="true">${pick(H.faq.stills).map((f) => pic(f, { sizes: '160px', cls: 'faq__still' })).join('')}</div>
    <a class="btn" href="#book">${esc(H.faq.button)}</a>
  </div>
  <div class="faq__list">
    ${H.faq.items.map((it) => `<details class="qa" name="faq"><summary class="qa__q">${glyph(it.icon, 'qa__glyph')}<span class="qa__t">${esc(it.q)}</span><span class="qa__icon" aria-hidden="true">${icon('i-plus')}</span></summary><div class="qa__a"><p>${esc(it.a)}</p></div></details>`).join('\n    ')}
  </div>
</section>

<section class="sec book-sec" id="book" aria-labelledby="book-title">
  <canvas class="book-sec__field" aria-hidden="true" data-dotword="chars"></canvas>
  <div class="book-sec__head">
    <h2 class="h" id="book-title">${heading(H.book.title)}</h2>
    <p class="sec__lead">${esc(H.book.lead)}</p>
  </div>
  <div class="book" data-book data-ui data-email="${esc(email)}" data-wa="${esc(wa)}" data-config='${esc(bookConfig)}'${cal ? ` data-cal="${esc(cal)}"` : ''}>
    <p class="book__fallback">Write to us at <a href="mailto:${esc(email)}">${esc(email)}</a> with two times that suit you.</p>
  </div>
  <p class="book-sec__or">${esc(H.book.or)} <a class="link" href="mailto:${esc(email)}">${esc(email)}</a>${wa ? ` · <a class="link" href="https://wa.me/${wa}">WhatsApp</a>` : ''}</p>
</section>
${H.closing ? `
<section class="fly" id="fly" aria-labelledby="fly-title" data-fly data-copy='${esc(JSON.stringify({ button: H.closing.button, empty: H.closing.button_empty, prefill: H.closing.prefill, home: H.closing.home, alt: H.closing.alt, alt_empty: H.closing.alt_empty }))}'>
  <div class="fly__words">
    <h2 class="h" id="fly-title">${heading(H.closing.title)}</h2>
    <p class="sec__lead fly__lead" hidden data-fly-js>${esc(H.closing.text)}</p>
  </div>
  <div class="fly__form">
    <div class="fly__field" hidden data-fly-js>
      <label class="fly__label" for="fly-name">${esc(H.closing.label)}</label>
      <input class="fly__input" id="fly-name" type="text" maxlength="60" autocomplete="organization" autocapitalize="words" spellcheck="false" enterkeyhint="go" data-fly-name>
    </div>
    <a class="btn fly__btn" href="#book" data-fly-book>${esc(H.closing.button_empty)}</a>
  </div>
  <div class="fly__stage" data-fly-stage></div>
</section>` : ''}
</main>
${footer}
${player}
${lightbox}
${filmsJson()}`;

writeFileSync(join(site, 'index.html'), page({
  title: S.title, description: S.description, path: '/', body: home,
  scripts: ['/assets/js/cue.js'],
  modules: ['/assets/js/ring.js', '/assets/js/bits.js', '/assets/js/signals.js'],
  extraCss: ['/assets/css/book.css'],
}));

// ---------- Work: every film, with filters ----------
const counts = Object.fromEntries(FILTERS.map(([k]) => [k, films.filter((f) => (f.filters || []).includes(k)).length]));
// Two sections (the designer, 2026-11-27: "on the work section, add a section only for SAAS"): the SaaS films first, three
// across, then every other film, two across, so the neighbours differ. A film shows once. The filters still run
// across both; a section with nothing left to show hides (cue.js).
const isSaas = (f) => (f.filters || []).includes('saas');
const saasFilms = films.filter(isSaas), otherFilms = films.filter((f) => !isSaas(f));
// lead: the first film's sizes; with an odd count it spans the row on two-across grids (cue.css).
const wsec = (id, title, list, grid, sizes, eager, lead) => `<section class="wsec" aria-labelledby="${id}" data-wsec>
    <h2 class="wsec__title" id="${id}">${esc(title)} <span class="wsec__n" data-wsec-n>${list.length}</span></h2>
    <ul class="wgrid${grid}" role="list">
      ${list.map((f, i) => `<li class="wcard reveal" data-filters="${(f.filters || []).join(' ')}">
        ${tile(f, { sizes: i === 0 && list.length % 2 ? lead : sizes, cls: 'wcard__frame', eager: i < eager })}
        <div class="wcard__meta">
          <div><p class="wcard__client">${esc(f.client || 'Own project')}</p><h3 class="wcard__title"><a href="/work/${f.path}/">${esc(f.title)}</a></h3></div>
          <p class="wcard__tags"><span class="tag">${esc(f.kind)}</span>${aiTag(f)}</p>
        </div>
      </li>`).join('\n      ')}
    </ul>
  </section>`;
const work = `${nav('work')}
${menu('work')}
<main id="main" class="workpage">
  <div class="workpage__head">
    <p class="ghost" aria-hidden="true">(${films.length})</p>
    <h1 class="h" id="work-title">${heading('Films we’ve made')}</h1>
    <p class="sec__lead">Every film we can show, made for brands, festivals and founders. Press one to watch it here, or open its page.</p>
  </div>
  <div class="filters" role="group" aria-label="Show films by kind" data-help="Pick one to see just those films.">
    <button class="filter" type="button" aria-pressed="true" data-filter="all">All <span class="filter__n">${films.length}</span></button>
    ${FILTERS.filter(([k]) => counts[k]).map(([k, label]) => `<button class="filter" type="button" aria-pressed="false" data-filter="${k}">${esc(label)} <span class="filter__n">${counts[k]}</span></button>`).join('\n    ')}
  </div>
  <p class="visually-hidden" aria-live="polite" data-filter-status></p>
  ${wsec('saas-films', 'SaaS films', saasFilms, ' wgrid--3', '(max-width: 760px) 92vw, (max-width: 900px) 46vw, 30vw', 3, '(max-width: 900px) 92vw, 30vw')}
  ${wsec('other-films', 'Brands, events and founders', otherFilms, '', '(max-width: 760px) 92vw, 46vw', 0, '92vw')}
</main>
${footer}
${player}
${filmsJson()}`;
mkdirSync(join(site, 'work'), { recursive: true });
writeFileSync(join(site, 'work/index.html'), page({
  title: `Work: films by ${S.name}`, description: `Brand, event, AI, product and founder films by ${S.name}, a Creative Growth Studio in Bangladesh.`,
  path: '/work/', body: work, scripts: ['/assets/js/cue.js'],
}));

// ---------- One page per film ----------
// Old film pages go first, so a renamed path never leaves a stale page behind.
for (const d of readdirSync(join(site, 'work'), { withFileTypes: true })) {
  if (d.isDirectory()) rmSync(join(site, 'work', d.name), { recursive: true, force: true });
}
films.forEach((f, i) => {
  const next = [1, 2, 3].map((k) => films[(i + k) % films.length]);
  const b = brandOf(f);
  const body = `${nav('work')}
${menu('work')}
<main id="main" class="watch">
  <p class="watch__back"><a class="link" href="/work/">All films</a></p>
  <div class="watch__head">
    <div>
      <p class="watch__client">${b ? logoMask(b, 'blogo') : `<span>${esc(f.client || 'Own project')}</span>`}</p>
      <h1 class="h watch__title" id="watch-title">${heading(f.title)}</h1>
    </div>
    <p class="watch__tags"><span class="tag">${esc(f.kind)}</span>${aiTag(f)}<span class="tag num">${fmt(f.secs)}</span></p>
  </div>
  <div class="watch__stage" style="--ar:${f.w / f.h}">
    <video class="watch__video" aria-labelledby="watch-title" controls playsinline preload="none" poster="${bigPoster(f)}"${f.end ? ` data-end="${f.end}"` : ''} width="${f.w}" height="${f.h}">
      <source src="/media/work/${f.slug}/hls/master.m3u8">
    </video>
    <p class="watch__error" role="alert" data-error hidden>This film didn’t load. Check your connection and press play again, or open the page in another browser.</p>
  </div>
  <p class="watch__desc">${esc(f.description || '')}</p>
  <div class="watch__cta"><a class="btn" href="/#book">Book a call</a><a class="btn btn--ghost" href="/work/">See the work</a></div>
  <section class="watch__more" aria-labelledby="more-title">
    <h2 class="watch__more-title" id="more-title">More films</h2>
    <ul class="wgrid wgrid--3" role="list">
      ${next.map((n, k) => `<li class="wcard"><a class="wcard__frame wcard__link" href="/work/${n.path}/" aria-labelledby="more-${k}" data-cursor="view">${pic(n, { sizes: '(max-width: 760px) 92vw, 30vw' })}</a><div class="wcard__meta"><div><p class="wcard__client">${esc(n.client || 'Own project')}</p><h3 class="wcard__title" id="more-${k}"><a href="/work/${n.path}/">${esc(n.title)}</a></h3></div></div></li>`).join('\n      ')}
    </ul>
  </section>
</main>
${footer}`;
  mkdirSync(join(site, 'work', f.path), { recursive: true });
  writeFileSync(join(site, 'work', f.path, 'index.html'), page({
    title: `${f.title}${f.client && !f.title.includes(f.client) ? `, for ${f.client}` : ''} | ${S.name}`,
    description: f.description || S.description, path: `/work/${f.path}/`, body,
    scripts: ['/assets/js/watch.js', '/assets/js/cue.js'],
    head: `<link rel="preload" as="image" href="${bigPoster(f)}" fetchpriority="high">\n`,
  }));
});

// ---------- 404 ----------
writeFileSync(join(site, '404.html'), page({
  title: `Page not found | ${S.name}`, description: S.description, path: '/404', scripts: ['/assets/js/cue.js'],
  body: `${nav()}
${menu()}
<main id="main" class="nf">
  <div class="nf__frame" data-frame="lost" aria-hidden="true"></div>
  <h1 class="h">${heading('This page isn’t here')}</h1>
  <p class="sec__lead">The link may be old. Every film is on the work page.</p>
  <p class="nf__links"><a class="btn" href="/work/">See the work</a><a class="btn btn--ghost" href="/">Go home</a></p>
</main>
${footer}`,
}));

console.log(`built: index, work, ${films.length} film pages, 404 · brands ${bandBrands.length} in the band · process steps ${H.process.steps.length} · icons ${existsSync(join(site, 'assets/img/features.svg')) ? 'sprite' : existsSync(join(site, 'assets/img/features')) ? 'files' : 'none'}`);
