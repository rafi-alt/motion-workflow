/* Project Kite: the booking calendar in the "Let's talk" section.

   initBook(el) fills <div class="book" data-book data-email data-wa data-config [data-cal]> in one of two ways.

   Cal.com, when data-cal holds a booking link ("projectkite/30min"; on 127.0.0.1 and localhost only,
   ?cal=user/event in the page address may supply one): Kite's card about the call beside Cal.com's inline embed,
   its month view and times with the event's own details hidden, themed at run time from this page's colour tokens.
   Cal.com books the call and makes the Google Meet link. Cal.com takes seconds to draw its month and times (about 2
   on a laptop and 5 on a phone, timed on 15 November 2026), so embed.js starts before the visitor reaches the section:
   2 seconds after the page has loaded and the band in the opening has arrived (or gone out of sight), at the next
   quiet moment (unless the browser asks to save data or the connection is 2G), as soon as a "Book a call" link is
   pointed at, touched or focused, or when the section comes within a screen of the viewport, whichever is first. Not
   sooner: on a phone Cal.com runs on the page's own thread, and starting it 2 seconds after the load event stopped the
   band mid-swing for up to half a second. Until the embed shows, a flat outline of the month holds its room. If it
   hasn't drawn within 8 seconds of the visitor reaching it (blocked or offline), or the link fails, the custom
   calendar below takes its place.

   The custom calendar, without data-cal: a widget in three columns: a card about the call, a month calendar and
   the chosen day's times. Picking a time opens a short form, and "Request this time" opens the visitor's email app
   with the request filled in (or WhatsApp, when data-wa holds a number). Nothing is sent from the page and no outside
   service is used: Kite confirms by reply.

   Times are Kite's hours in its own zone (config.zone), shown in the zone the visitor picks. Just before it
   opens the email app, the widget dispatches a cancelable "book:request" event on el; its detail holds
   { mailto, whatsapp, subject, body, start, zone }. Call preventDefault() on it to stop the email app opening.

   Booked: once Cal.com has booked a call, the widget folds to a note about it (the call's day and time in the
   visitor's own zone) with "Book another call", which opens the scheduler again. The call's start and end stay in
   this browser (localStorage "kite-booked") until it has ended, so a visitor who comes back meanwhile finds the note,
   and Cal.com loads only if they ask for another call.

   Events. "book:booked" (bubbles, on el, detail { start, end } as ISO times when Cal.com gave them): Cal.com has
   booked the call, and the widget folds. "book:prefill" (on document, detail { note }): the note goes into the
   booking, as Cal.com's notes (the embed reloads with it, unless the visitor has already clicked into it) or into the
   custom form's note (unless the visitor has written one of their own). */

const DEFAULTS = { days: [0, 1, 2, 3, 4], start: '10:00', end: '18:00', step: 30, length: 30, zone: 'Asia/Dhaka', horizon: 60, call: 'Video call' };
const LEAD = 2 * 60 * 60 * 1000; // nothing less than 2 hours from now
const ZONES = ['Asia/Dhaka', 'Europe/London', 'America/New_York', 'Asia/Dubai', 'Asia/Singapore'];
const TITLE = 'Discovery call';
const DESC = 'In a 30-minute call we look at what you already have and what’s missing.';
// The card's still: the Concert open-air show, full, from the campaign the process section follows (no
// software films here). The 4:5 box crops the 4:3 frame to the stage (size is the poster-640 file's own).
const STILL = { slug: 'venue-reveal', w: 640, h: 480 };
const WEEK = [['Sun', 'Sunday'], ['Mon', 'Monday'], ['Tue', 'Tuesday'], ['Wed', 'Wednesday'], ['Thu', 'Thursday'], ['Fri', 'Friday'], ['Sat', 'Saturday']];
const STACKED = '(width < 900px)'; // keep in step with book.css

const ICONS = {
  clock: '<circle cx="8" cy="8" r="6.25"/><path d="M8 4.75V8l2.25 1.5"/>',
  video: '<rect x="1.75" y="4.25" width="8.5" height="7.5" rx="1.5"/><path d="m10.25 6.75 4-2v6.5l-4-2"/>',
  globe: '<circle cx="8" cy="8" r="6.25"/><path d="M1.75 8h12.5M8 1.75C6.1 3.45 5.25 5.55 5.25 8S6.1 12.55 8 14.25M8 1.75c1.9 1.7 2.75 3.8 2.75 6.25S9.9 12.55 8 14.25"/>',
  down: '<path d="m4.5 6.25 3.5 3.5 3.5-3.5"/>',
  left: '<path d="M10 3.5 5.5 8l4.5 4.5"/>',
  right: '<path d="m6 3.5 4.5 4.5L6 12.5"/>',
  back: '<path d="M7 3.5 2.5 8 7 12.5M3 8h10.5"/>',
  alert: '<circle cx="8" cy="8" r="6.25"/><path d="M8 4.75v3.75M8 11.25v.01"/>',
  check: '<path d="m3.5 8.25 3 3 6-6.5"/>',
};

/* ---------- dates and zones ---------- */

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return { y, m, d }; };
const noon = (k) => { const { y, m, d } = parseKey(k); return Date.UTC(y, m - 1, d, 12); };
const addDays = (k, n) => { const t = new Date(noon(k) + n * 864e5); return keyOf(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); };
const weekday = (k) => new Date(noon(k)).getUTCDay();
const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const monthOf = (k) => { const { y, m } = parseKey(k); return { y, m }; };
const cmpMonth = (a, b) => (a.y - b.y) * 12 + (a.m - b.m);
const inMonth = (k, mo) => !!k && k.startsWith(`${mo.y}-${pad(mo.m)}-`);

// Calendar dates (keys) are formatted at noon UTC, so the zone never shifts the day.
const dateFmt = (opts) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...opts });
const F_WD_LONG = dateFmt({ weekday: 'long' });
const F_WD_SHORT = dateFmt({ weekday: 'short' });
const F_MONTH = dateFmt({ month: 'long' });

const partsCache = new Map();
function zoned(ts, zone) {
  let f = partsCache.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
    partsCache.set(zone, f);
  }
  const o = {};
  for (const p of f.formatToParts(ts)) o[p.type] = p.value;
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, min: +o.minute };
}
const keyAt = (ts, zone) => { const z = zoned(ts, zone); return keyOf(z.y, z.m, z.d); };
// The UTC instant of a wall-clock time in a zone (checked twice, so a daylight-saving change can't shift it).
function wallToUtc(y, m, d, hh, mm, zone) {
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  const offset = (ts) => { const z = zoned(ts, zone); return Date.UTC(z.y, z.m - 1, z.d, z.h, z.min) - Math.floor(ts / 6e4) * 6e4; };
  const first = wall - offset(wall);
  return wall - offset(first);
}
function validZone(z) {
  if (!z || typeof z !== 'string') return false;
  try { new Intl.DateTimeFormat('en-US', { timeZone: z }); return true; } catch { return false; }
}
function visitorZone(fallback) {
  try { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; return validZone(z) ? z : fallback; } catch { return fallback; }
}
function defaultMode() {
  try {
    const hc = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle;
    return hc === 'h23' || hc === 'h24' ? '24h' : '12h';
  } catch { return '12h'; }
}
const zoneLabel = (z) => z.replace(/_/g, ' ');
const cityOf = (z) => zoneLabel(z).split('/').pop();
const ordinal = (d) => d + (d % 10 === 1 && d !== 11 ? 'st' : d % 10 === 2 && d !== 12 ? 'nd' : d % 10 === 3 && d !== 13 ? 'rd' : 'th');

function clock(h, min, mode) {
  if (mode === '24h') return `${pad(h)}:${pad(min)}`;
  return `${h % 12 || 12}:${pad(min)}${h < 12 ? 'am' : 'pm'}`;
}
const clockAt = (ts, zone, mode) => { const z = zoned(ts, zone); return clock(z.h, z.min, mode); };
function range(ts, minutes, zone, mode) {
  const a = zoned(ts, zone), b = zoned(ts + minutes * 6e4, zone);
  const from = clock(a.h, a.min, mode), to = clock(b.h, b.min, mode);
  if (mode === '12h' && (a.h < 12) === (b.h < 12)) return `${from.slice(0, -2)}–${to}`;
  return `${from}–${to}`;
}
// "Mon 9 November" (and "Mon 9 November 2026" with the year)
function dayLabel(k, year) {
  const t = noon(k);
  return `${F_WD_SHORT.format(t)} ${parseKey(k).d} ${F_MONTH.format(t)}${year ? ` ${parseKey(k).y}` : ''}`;
}

/* ---------- config and slots ---------- */

function toMinutes(s, fallback) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(s ?? '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : fallback;
}
function readConfig(raw) {
  let c = {};
  try { c = JSON.parse(raw || '{}') || {}; } catch { c = {}; }
  const cfg = { ...DEFAULTS, ...c };
  cfg.days = Array.isArray(cfg.days) ? cfg.days.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : DEFAULTS.days;
  cfg.step = Math.max(5, Number(cfg.step) || DEFAULTS.step);
  cfg.length = Math.max(5, Number(cfg.length) || DEFAULTS.length);
  cfg.horizon = Math.max(1, Math.min(366, Math.round(Number(cfg.horizon) || DEFAULTS.horizon)));
  cfg.zone = validZone(cfg.zone) ? cfg.zone : DEFAULTS.zone;
  cfg.call = String(cfg.call || DEFAULTS.call);
  cfg.from = toMinutes(cfg.start, 600);
  cfg.to = toMinutes(cfg.end, 1080);
  return cfg;
}

// Every start time still open: Kite's working days and hours in its own zone, from 2 hours from now
// to `horizon` days ahead, as UTC instants in order.
function openSlots(cfg, now) {
  const earliest = now + LEAD;
  const today = keyAt(now, cfg.zone);
  const out = [];
  for (let i = 0; i <= cfg.horizon; i++) {
    const k = addDays(today, i);
    if (!cfg.days.includes(weekday(k))) continue;
    const { y, m, d } = parseKey(k);
    for (let t = cfg.from; t + cfg.length <= cfg.to; t += cfg.step) {
      const ts = wallToUtc(y, m, d, Math.floor(t / 60), t % 60, cfg.zone);
      if (ts >= earliest) out.push(ts);
    }
  }
  return out;
}
// Group start times by their calendar day in the zone the visitor sees.
function byDay(slots, zone) {
  const map = new Map();
  for (const ts of slots) {
    const k = keyAt(ts, zone);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(ts);
  }
  return map;
}

const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

/* ---------- DOM helpers ---------- */

function h(tag, props, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) node.append(kid);
  return node;
}
function icon(name, cls = 'book__icon') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 16 16');
  s.setAttribute('width', '16');
  s.setAttribute('height', '16');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('focusable', 'false');
  s.setAttribute('class', cls);
  s.innerHTML = ICONS[name];
  return s;
}
// The card's still (both modes): 240 x 300 at most, so the 4:3 frame is drawn 400px wide; 960 on a 2x screen.
function strip() {
  const base = `/media/work/${STILL.slug}/`;
  return h('div', { class: 'book__strip', 'aria-hidden': 'true' },
    h('img', {
      class: 'book__still', src: `${base}poster-640.webp`, alt: '',
      srcset: `${base}poster-640.webp 640w, ${base}poster-960.webp 960w, ${base}poster.webp 1280w`, sizes: '400px',
      width: STILL.w, height: STILL.h, loading: 'lazy', decoding: 'async',
    }));
}
// The description scrolls inside the card when it is longer than the room it has.
function watchDesc(desc) {
  const fitDesc = () => {
    const scrolls = desc.scrollHeight > desc.clientHeight + 1;
    desc.classList.toggle('book__desc--scroll', scrolls);
    if (scrolls) { desc.tabIndex = 0; desc.setAttribute('role', 'region'); desc.setAttribute('aria-label', 'About the call'); }
    else { desc.removeAttribute('tabindex'); desc.removeAttribute('role'); desc.removeAttribute('aria-label'); }
  };
  if ('ResizeObserver' in window) new ResizeObserver(fitDesc).observe(desc);
}

/* ---------- once a call is booked ---------- */

// the designer (2026-11-14): "if any option can be collapsible after like they book the call, do that too". Once Cal.com has
// booked the call, the widget folds to one row: a wasabi tick, what was booked and when, and "Book another call".
const BOOKED = 'kite-booked'; // localStorage: { start, end } of the call booked from this browser, until it ends

// { start, end } in ms from what Cal.com says (bookingSuccessfulV2: startTime, endTime; the older bookingSuccessful:
// date and duration in minutes) or from book:booked's own detail (start, end). Null without a start.
function whenOf(d) {
  const start = Date.parse(d?.start || d?.startTime || d?.date || '');
  if (!Number.isFinite(start)) return null;
  let end = Date.parse(d?.end || d?.endTime || '');
  if (!Number.isFinite(end) || end <= start) end = start + (Number(d?.duration) || DEFAULTS.length) * 6e4;
  return { start, end };
}
const isoOf = (when) => ({ start: new Date(when.start).toISOString(), end: new Date(when.end).toISOString() });
function keepBooking(when) {
  try { localStorage.setItem(BOOKED, JSON.stringify(isoOf(when))); } catch { /* storage off: the note lasts this visit */ }
}
function keptBooking() {
  try {
    const when = whenOf(JSON.parse(localStorage.getItem(BOOKED) || 'null'));
    if (when && when.end > Date.now()) return when;
    localStorage.removeItem(BOOKED); // over, or unreadable
  } catch { /* storage off: nothing kept */ }
  return null;
}
// "Tuesday 18 November, 3:00–3:30pm, Dhaka time" (with the year when it isn't this one), in the visitor's zone. The
// day and the times each stay on one line, so a narrow note never splits "3:00–" from "3:30pm".
function whenLine(when, zone) {
  const k = keyAt(when.start, zone), t = noon(k), { y, d } = parseKey(k);
  const year = y !== zoned(Date.now(), zone).y ? ` ${y}` : '';
  const minutes = Math.round((when.end - when.start) / 6e4);
  return h('p', { class: 'book__done-when' },
    h('span', { class: 'book__nowrap', text: `${F_WD_LONG.format(t)} ${d} ${F_MONTH.format(t)}${year}` }), ', ',
    h('span', { class: 'book__nowrap', text: range(when.start, minutes, zone, defaultMode()) }), `, ${cityOf(zone)} time`);
}

// The note takes the widget's place: what was on show is hidden (and kept), and comes back with "Book another call",
// after which again() runs: Cal.com's embed opens its month afresh, or, for a call booked on an earlier visit, the
// widget is built for the first time. fresh: booked just now, so the note is brought into view and takes the focus
// (the embed that had it is hidden).
const hiddenBy = new WeakMap();
function foldBooked(el, when, fresh, again) {
  el.querySelector(':scope > .book__done')?.remove();
  let hid = hiddenBy.get(el);
  if (!hid) {
    hid = [...el.children].filter((c) => !c.hidden);
    hid.forEach((c) => { c.hidden = true; });
    hiddenBy.set(el, hid);
  }
  const zone = visitorZone(readConfig(el.dataset.config).zone);
  const title = h('h3', { class: 'book__done-title', tabindex: '-1', text: fresh ? 'Your call is booked' : 'You booked a call' });
  const button = h('button', { type: 'button', class: 'btn btn--ghost book__again', text: 'Book another call' });
  const note = h('div', { class: 'book__done' },
    h('span', { class: 'book__done-mark' }, icon('check', 'book__icon book__done-icon')),
    h('div', { class: 'book__done-words' },
      title,
      when && whenLine(when, zone),
      h('p', { class: 'book__done-note', text: fresh ? 'The invite is in your email.' : 'To move or cancel it, use the links in the invite we emailed you.' })),
    button);
  el.classList.add('book--done');
  el.append(note);
  button.addEventListener('click', () => {
    note.remove();
    el.classList.remove('book--done');
    hiddenBy.delete(el);
    hid.forEach((c) => { c.hidden = false; });
    again?.();
    const head = el.querySelector('.book__title'); // the call's card: where the booking starts again
    if (head) { head.tabIndex = -1; head.focus({ preventScroll: true }); }
  });
  if (fresh) {
    title.focus({ preventScroll: true });
    const r = note.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) note.scrollIntoView({ block: 'center' }); // the page's own scroll, still under reduced motion
  }
}

/* ---------- the widget ---------- */

let uid = 0;

export function initBook(el) {
  if (!el || el.classList.contains('book--ready') || el.dataset.calState) return;
  // What the widget knows across its two modes: the latest prefilled note, how the current mode applies it, and how
  // it opens again after a booking has folded it (Cal.com's: a fresh month).
  const shared = { note: null, apply: null, again: null };
  document.addEventListener('book:prefill', (e) => {
    const note = e.detail?.note;
    if (typeof note !== 'string') return;
    shared.note = note.trim().slice(0, 500);
    shared.apply?.(shared.note);
  });
  const link = calLinkOf(el);
  const open = () => (link ? initCal(el, link, shared) : buildCalendar(el, shared));
  el.addEventListener('book:booked', (e) => {
    const when = whenOf(e.detail);
    if (when) keepBooking(when);
    foldBooked(el, when, true, () => shared.again?.());
  });
  // A call booked from this browser that hasn't ended: the note, and the scheduler only when another call is wanted.
  const kept = link ? keptBooking() : null;
  if (kept) foldBooked(el, kept, false, open);
  else open();
}

/* ---------- the custom calendar ---------- */

function buildCalendar(el, shared) {
  const cfg = readConfig(el.dataset.config);
  const email = (el.dataset.email || '').trim();
  const wa = (el.dataset.wa || '').replace(/\D/g, '');
  const id = `book-${++uid}`;
  const own = visitorZone(cfg.zone);
  const zones = [...new Set([own, ...ZONES])].filter(validZone);
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  const st = {
    zone: own,
    mode: defaultMode(),
    days: new Map(), // date key -> start times, in st.zone
    keys: [], // the date keys that have times, in order
    today: null,
    month: null, // { y, m } shown in the calendar
    selected: null, // the chosen day
    active: null, // the day holding the grid's one tab stop
    slot: null, // the chosen start time (ms)
  };

  /* --- card --- */
  const zoneSelect = h('select', { class: 'book__select', id: `${id}-zone` }, zones.map((z) => h('option', { value: z, text: zoneLabel(z) })));
  zoneSelect.value = st.zone;
  const desc = h('div', { class: 'book__desc' }, h('p', { text: DESC }));
  const card = h('div', { class: 'book__card' },
    strip(),
    h('div', { class: 'book__info' },
      h('h3', { class: 'book__title', text: TITLE }),
      desc,
      h('ul', { class: 'book__meta', role: 'list' },
        h('li', { class: 'book__row' }, icon('clock'), h('span', { 'aria-hidden': 'true', text: `${cfg.length}m` }), h('span', { class: 'book__sr', text: `${cfg.length} minutes` })),
        h('li', { class: 'book__row' }, icon('video'), h('span', { text: cfg.call })),
        h('li', { class: 'book__row' }, icon('globe'),
          h('label', { class: 'book__sr', for: zoneSelect.id, text: 'Time zone' }),
          h('span', { class: 'book__zone' }, zoneSelect, icon('down', 'book__icon book__chev'))))));

  /* --- calendar --- */
  const monthName = h('strong');
  const monthYear = h('span', { class: 'book__muted' });
  const monthHead = h('h4', { class: 'book__month', id: `${id}-month`, 'aria-live': 'polite' }, monthName, ' ', monthYear);
  const prev = h('button', { type: 'button', class: 'book__nav', 'aria-label': 'Previous month' }, icon('left'));
  const next = h('button', { type: 'button', class: 'book__nav', 'aria-label': 'Next month' }, icon('right'));
  const weeks = h('div', { class: 'book__weeks', role: 'rowgroup' });
  const cal = h('div', { class: 'book__cal' },
    h('div', { class: 'book__head' }, monthHead, h('div', { class: 'book__navs' }, prev, next)),
    h('div', { class: 'book__grid', role: 'grid', 'aria-labelledby': monthHead.id },
      h('div', { role: 'rowgroup' },
        h('div', { class: 'book__week book__week--names', role: 'row' },
          WEEK.map(([short, long]) => h('div', { class: 'book__wd', role: 'columnheader' },
            h('span', { 'aria-hidden': 'true', text: short }), h('span', { class: 'book__sr', text: long }))))),
      weeks));

  /* --- times --- */
  const dayHead = h('h4', { class: 'book__dayhead', id: `${id}-day`, tabindex: '-1' });
  const fmt12 = h('button', { type: 'button', class: 'book__fmt', 'aria-pressed': 'false', text: '12h' });
  const fmt24 = h('button', { type: 'button', class: 'book__fmt', 'aria-pressed': 'false', text: '24h' });
  const slots = h('ul', { class: 'book__slots', role: 'list', 'aria-labelledby': dayHead.id });
  const times = h('div', { class: 'book__times' },
    h('div', { class: 'book__head' }, dayHead, h('div', { class: 'book__fmts', role: 'group', 'aria-label': 'Time format' }, fmt12, fmt24)),
    slots);

  /* --- form --- */
  const summary = h('h4', { class: 'book__summary', id: `${id}-summary`, tabindex: '-1' });
  const back = h('button', { type: 'button', class: 'book__back' }, icon('back'), 'Back');
  const nameIn = h('input', { class: 'book__input', id: `${id}-name`, name: 'name', type: 'text', autocomplete: 'name', required: true, maxlength: 120 });
  const emailIn = h('input', { class: 'book__input', id: `${id}-email`, name: 'email', type: 'email', autocomplete: 'email', required: true, maxlength: 200, spellcheck: 'false', autocapitalize: 'off' });
  const noteIn = h('textarea', { class: 'book__input book__input--area', id: `${id}-note`, name: 'note', rows: 2, maxlength: 500 });
  const nameErr = h('p', { class: 'book__error', id: `${id}-name-error`, hidden: true });
  const emailErr = h('p', { class: 'book__error', id: `${id}-email-error`, hidden: true });
  const field = (input, label, err, extra) => h('div', { class: 'book__field' },
    h('label', { class: 'book__label', for: input.id }, label, extra || null), input, err || null);
  const submit = h('button', { type: 'submit', class: 'book__submit', 'aria-describedby': `${id}-hint`, text: 'Request this time' });
  const hint = h('p', { class: 'book__hint', id: `${id}-hint`, text: 'Opens your email app with the details filled in. We confirm by reply.' });
  const waLink = wa ? h('a', { class: 'book__wa', href: `https://wa.me/${wa}`, target: '_blank', rel: 'noopener' }, 'Or send it on WhatsApp') : null;
  const status = h('p', { class: 'book__status', role: 'status' });
  const form = h('form', { class: 'book__form', 'aria-labelledby': summary.id, novalidate: true, hidden: true },
    back, summary,
    field(nameIn, 'Your name', nameErr),
    field(emailIn, 'Your email', emailErr),
    field(noteIn, 'What are you working on?', null, h('span', { class: 'book__optional', text: ' Optional' })),
    submit, hint, waLink, status);

  const live = h('p', { class: 'book__sr', 'aria-live': 'polite' });

  // book:prefill writes the note, unless the visitor has written one of their own.
  let prefilled = '';
  shared.apply = (note) => {
    if (noteIn.value.trim() && noteIn.value !== prefilled) return;
    noteIn.value = prefilled = note;
    updateWhatsApp();
  };
  if (shared.note) shared.apply(shared.note);

  el.replaceChildren(card, cal, times, form, live);
  el.classList.add('book--ready');
  el.dataset.view = 'times';

  /* ---------- state ---------- */

  function refresh(keepMonth) {
    const now = Date.now();
    st.days = byDay(openSlots(cfg, now), st.zone);
    st.keys = [...st.days.keys()];
    st.today = keyAt(now, st.zone);
    if (st.slot != null) st.selected = keyAt(st.slot, st.zone);
    if (!st.selected || !st.days.has(st.selected)) st.selected = st.keys[0] || null;
    if (!keepMonth || !st.month) st.month = monthOf(st.selected || st.today);
    st.active = st.selected;
    renderCalendar(false);
    renderTimes();
    if (!form.hidden) renderSummary();
  }

  function announce(msg) {
    live.textContent = '';
    setTimeout(() => { live.textContent = msg; }, 60);
  }

  /* ---------- calendar ---------- */

  function bounds() {
    const min = monthOf(st.today);
    const max = st.keys.length ? monthOf(st.keys[st.keys.length - 1]) : min;
    return { min, max };
  }

  function dayCell(k) {
    if (!k) return h('div', { class: 'book__cell', role: 'gridcell' });
    const d = parseKey(k).d;
    const today = k === st.today;
    const dot = today ? h('span', { class: 'book__dot', 'aria-hidden': 'true' }) : null;
    const list = st.days.get(k);
    if (!list) {
      return h('div', { class: 'book__cell book__cell--plain', role: 'gridcell', 'aria-current': today ? 'date' : null },
        h('span', { text: String(d) }), dot, today ? h('span', { class: 'book__sr', text: ', today' }) : null);
    }
    const n = list.length;
    const name = `${F_WD_LONG.format(noon(k))} ${d} ${F_MONTH.format(noon(k))}${today ? ', today' : ''}, ${n} ${n === 1 ? 'time' : 'times'}`;
    return h('div', { class: 'book__cell', role: 'gridcell' },
      h('button', {
        type: 'button', class: 'book__day', 'data-key': k, tabindex: k === st.active ? 0 : -1,
        'aria-pressed': String(k === st.selected), 'aria-current': today ? 'date' : null, 'aria-label': name,
      }, h('span', { class: 'book__num', text: String(d) }), dot));
  }

  function renderCalendar(focus) {
    const mo = st.month;
    monthName.textContent = F_MONTH.format(Date.UTC(mo.y, mo.m - 1, 1, 12));
    monthYear.textContent = String(mo.y);
    const { min, max } = bounds();
    prev.disabled = cmpMonth(mo, min) <= 0;
    next.disabled = cmpMonth(mo, max) >= 0;
    if (!inMonth(st.active, mo) || !st.days.has(st.active)) {
      st.active = inMonth(st.selected, mo) && st.days.has(st.selected) ? st.selected : st.keys.find((k) => inMonth(k, mo)) || null;
    }
    const lead = weekday(keyOf(mo.y, mo.m, 1));
    const dim = daysIn(mo.y, mo.m);
    const rows = [];
    for (let r = 0; r < 6; r++) {
      const cells = [];
      for (let c = 0; c < 7; c++) {
        const d = r * 7 + c - lead + 1;
        cells.push(dayCell(d >= 1 && d <= dim ? keyOf(mo.y, mo.m, d) : null));
      }
      // Six rows always, so the widget keeps its height from month to month; rows after the month are hidden.
      const after = r * 7 - lead + 1 > dim;
      rows.push(h('div', { class: 'book__week', role: 'row', 'aria-hidden': after ? 'true' : null }, cells));
    }
    weeks.replaceChildren(...rows);
    if (focus && st.active) weeks.querySelector(`[data-key="${st.active}"]`)?.focus();
  }

  function syncDays() {
    for (const b of weeks.querySelectorAll('.book__day')) {
      b.setAttribute('aria-pressed', String(b.dataset.key === st.selected));
      b.tabIndex = b.dataset.key === st.active ? 0 : -1;
    }
  }

  function moveTo(k) {
    st.active = k;
    const mo = monthOf(k);
    if (cmpMonth(mo, st.month) !== 0) { st.month = mo; renderCalendar(true); return; }
    syncDays();
    weeks.querySelector(`[data-key="${k}"]`)?.focus();
  }

  // The nearest day with times at or after k (dir 1), or at or before k (dir -1).
  function nearest(k, dir) {
    if (dir > 0) return st.keys.find((x) => x >= k) || null;
    for (let i = st.keys.length - 1; i >= 0; i--) if (st.keys[i] <= k) return st.keys[i];
    return null;
  }

  function target(k, key) {
    switch (key) {
      case 'ArrowRight': return nearest(addDays(k, 1), 1);
      case 'ArrowLeft': return nearest(addDays(k, -1), -1);
      case 'ArrowDown': return nearest(addDays(k, 7), 1);
      case 'ArrowUp': return nearest(addDays(k, -7), -1);
      case 'Home': { const t = nearest(addDays(k, -weekday(k)), 1); return t && t <= k ? t : k; }
      case 'End': { const t = nearest(addDays(k, 6 - weekday(k)), -1); return t && t >= k ? t : k; }
      case 'PageUp':
      case 'PageDown': {
        const { y, m, d } = parseKey(k);
        const t = new Date(Date.UTC(y, m - 1 + (key === 'PageDown' ? 1 : -1), 1));
        const mo = { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1 };
        const same = keyOf(mo.y, mo.m, Math.min(d, daysIn(mo.y, mo.m)));
        const after = nearest(same, 1);
        if (inMonth(after, mo)) return after;
        const before = nearest(same, -1);
        return inMonth(before, mo) ? before : null;
      }
      default: return undefined;
    }
  }

  function selectDay(k, byPointer) {
    if (!st.days.has(k)) return;
    st.selected = k;
    st.active = k;
    st.slot = null;
    showForm(false);
    syncDays();
    renderTimes();
    if (byPointer && matchMedia(STACKED).matches) times.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
  }

  function shiftMonth(dir, btn) {
    const t = new Date(Date.UTC(st.month.y, st.month.m - 1 + dir, 1));
    st.month = { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1 };
    st.active = null;
    renderCalendar(false);
    // At either end the button turns off; hand focus to the month's days rather than lose it.
    if (btn.disabled) (weeks.querySelector('.book__day[tabindex="0"]') || (dir > 0 ? prev : next)).focus();
  }

  /* ---------- times ---------- */

  function renderTimes() {
    fmt12.setAttribute('aria-pressed', String(st.mode === '12h'));
    fmt24.setAttribute('aria-pressed', String(st.mode === '24h'));
    const k = st.selected;
    if (!k) {
      dayHead.replaceChildren(h('strong', { text: 'No open times' }));
      const write = isEmail(email) ? ` Write to ${email} instead.` : '';
      slots.replaceChildren(h('li', { class: 'book__none', text: `Nothing is open in the next ${cfg.horizon} day${cfg.horizon === 1 ? '' : 's'}.${write}` }));
      return;
    }
    dayHead.replaceChildren(h('span', { class: 'book__sr', text: 'Times for ' }),
      h('strong', { text: F_WD_SHORT.format(noon(k)) }), ' ', h('span', { class: 'book__muted', text: ordinal(parseKey(k).d) }));
    slots.replaceChildren(...st.days.get(k).map((ts, i) => {
      const li = h('li', null, h('button', { type: 'button', class: 'book__slot', 'data-ts': ts }, clockAt(ts, st.zone, st.mode)));
      li.style.setProperty('--k', i); // the times arrive top to bottom (cue.css, micro motion)
      return li;
    }));
    slots.scrollTop = 0;
  }

  function setMode(mode) {
    if (st.mode === mode) return;
    st.mode = mode;
    renderTimes();
    if (!form.hidden) renderSummary();
  }

  function pickSlot(ts) {
    if (ts < Date.now() + LEAD) {
      refresh(true);
      announce('That time is now less than 2 hours away. Pick a later time.');
      return;
    }
    st.slot = ts;
    status.textContent = '';
    renderSummary();
    updateWhatsApp();
    showForm(true);
    summary.focus();
  }

  /* ---------- form ---------- */

  function showForm(on) {
    form.hidden = !on;
    times.hidden = on;
    el.dataset.view = on ? 'form' : 'times';
  }

  function renderSummary() {
    const k = keyAt(st.slot, st.zone);
    // Lines break between the date, the time and the zone, never inside one.
    summary.replaceChildren(h('span', { class: 'book__nowrap', text: `${dayLabel(k)},` }), ' ',
      h('span', { class: 'book__nowrap', text: range(st.slot, cfg.length, st.zone, st.mode) }), ' ',
      h('span', { class: 'book__nowrap book__muted', text: `(${zoneLabel(st.zone)})` }));
  }

  function closeForm() {
    showForm(false);
    renderTimes();
    const b = st.slot != null ? slots.querySelector(`[data-ts="${st.slot}"]`) : null;
    (b || dayHead).focus();
  }

  function setError(input, box, msg) {
    if (msg) {
      box.replaceChildren(icon('alert'), h('span', { text: msg }));
      box.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', box.id);
    } else {
      box.hidden = true;
      box.replaceChildren();
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
  }
  const nameProblem = () => (nameIn.value.trim() ? '' : 'Add your name so we know who to reply to.');
  const emailProblem = () => {
    const v = emailIn.value.trim();
    if (!v) return 'Add your email so we can confirm the time.';
    return isEmail(v) ? '' : 'Check your email address: it needs an @ and a domain, like name@example.com.';
  };
  // Shows every problem; returns the first field to fix, or null.
  function validate() {
    const n = nameProblem(), m = emailProblem();
    setError(nameIn, nameErr, n);
    setError(emailIn, emailErr, m);
    return n ? nameIn : m ? emailIn : null;
  }

  function request() {
    const ts = st.slot;
    const when = (z) => `${dayLabel(keyAt(ts, z), true)}, ${range(ts, cfg.length, z, st.mode)} (${zoneLabel(z)})`;
    const subject = `Discovery call: ${dayLabel(keyAt(ts, st.zone), true)}, ${clockAt(ts, st.zone, st.mode)} (${zoneLabel(st.zone)})`;
    const note = noteIn.value.trim();
    const lines = ['Hello Project Kite,', '', 'I would like to book a discovery call.', ''];
    if (st.zone === cfg.zone) lines.push(`Time: ${when(cfg.zone)}`);
    else lines.push(`My time: ${when(st.zone)}`, `${cityOf(cfg.zone)} time: ${when(cfg.zone)}`);
    lines.push(`Call: ${cfg.call}, ${cfg.length} minutes`, '', `Name: ${nameIn.value.trim()}`, `Email: ${emailIn.value.trim()}`);
    if (note) lines.push(`What I'm working on: ${note}`);
    lines.push('', 'Please confirm by reply.');
    const to = email.split('@').map(encodeURIComponent).join('@');
    const body = lines.join('\r\n');
    return {
      subject,
      body,
      start: new Date(ts).toISOString(),
      zone: st.zone,
      mailto: `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
      whatsapp: wa ? `https://wa.me/${wa}?text=${encodeURIComponent(`${subject}\n\n${lines.join('\n')}`)}` : '',
    };
  }

  function updateWhatsApp() {
    if (waLink && st.slot != null) waLink.href = request().whatsapp;
  }

  function stale() {
    if (st.slot >= Date.now() + LEAD) return false;
    status.textContent = 'This time is now less than 2 hours away. Go back and pick a later time.';
    return true;
  }

  function onSubmit(e) {
    e.preventDefault();
    const bad = validate();
    if (bad) { bad.focus(); return; }
    if (stale()) return;
    const req = request();
    const go = el.dispatchEvent(new CustomEvent('book:request', { bubbles: true, cancelable: true, detail: req }));
    if (go) window.location.href = req.mailto;
    status.textContent = isEmail(email)
      ? `Your email app should open with the request. If it doesn’t, write to ${email}.`
      : 'Your email app should open with the request.';
  }

  /* ---------- events ---------- */

  zoneSelect.addEventListener('change', () => {
    st.zone = zoneSelect.value;
    refresh(false);
    updateWhatsApp();
    announce(`Times now shown in ${zoneLabel(st.zone)} time.`);
  });
  prev.addEventListener('click', () => { if (!prev.disabled) shiftMonth(-1, prev); });
  next.addEventListener('click', () => { if (!next.disabled) shiftMonth(1, next); });
  weeks.addEventListener('click', (e) => {
    const b = e.target.closest('.book__day');
    // A tap or click (detail > 0) may scroll the stacked times into view; Enter and Space keep the page still.
    if (b) selectDay(b.dataset.key, e.detail > 0);
  });
  weeks.addEventListener('keydown', (e) => {
    const b = e.target.closest('.book__day');
    if (!b || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = target(b.dataset.key, e.key);
    if (t === undefined) return;
    e.preventDefault();
    if (t && t !== b.dataset.key) moveTo(t);
  });
  weeks.addEventListener('focusin', (e) => {
    const b = e.target.closest('.book__day');
    if (b && st.active !== b.dataset.key) { st.active = b.dataset.key; syncDays(); }
  });
  fmt12.addEventListener('click', () => setMode('12h'));
  fmt24.addEventListener('click', () => setMode('24h'));
  slots.addEventListener('click', (e) => {
    const b = e.target.closest('.book__slot');
    if (b) pickSlot(Number(b.dataset.ts));
  });
  back.addEventListener('click', closeForm);
  form.addEventListener('submit', onSubmit);
  nameIn.addEventListener('input', () => { if (nameIn.hasAttribute('aria-invalid')) setError(nameIn, nameErr, nameProblem()); updateWhatsApp(); });
  emailIn.addEventListener('input', () => { if (emailIn.hasAttribute('aria-invalid')) setError(emailIn, emailErr, emailProblem()); updateWhatsApp(); });
  noteIn.addEventListener('input', updateWhatsApp);
  if (waLink) {
    waLink.addEventListener('click', (e) => {
      const bad = validate();
      if (bad || stale()) { e.preventDefault(); bad?.focus(); return; }
      updateWhatsApp();
    });
  }
  // Times run out while a tab sits open: recount them when the visitor comes back.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(true); });

  watchDesc(desc);

  refresh(false);
}

/* ---------- Cal.com ---------- */

const CAL_ORIGIN = 'https://app.cal.com';
const CAL_SCRIPT = `${CAL_ORIGIN}/embed/embed.js`;
const CAL_CALL = 'Google Meet'; // the event's location in Cal.com: every booking gets its own Meet link
// Cal.com draws (linkReady) within CAL_WAIT of its room coming into view, or the custom calendar takes its place.
const CAL_WAIT = 8000;
// Cal.com draws its month (linkReady) and its times, then opens the first open day, widening its booker for about
// 0.35s and reporting each new height. Times it fetches after drawing come with bookerReady; times that came with the
// page come with slotsFetched, often before linkReady, and then no bookerReady follows (about half the visits timed
// on 15 November 2026), so either one counts. Browsers pause frames out of sight, so all that waits for the view: the
// embed shows once in view and its size has held CAL_QUIET after the times (CAL_OPEN at most), or CAL_SETTLE after
// linkReady when no times come (a link to a profile rather than an event).
const CAL_SETTLE = 1200;
const CAL_QUIET = 300;
const CAL_OPEN = 2000;
// The early start (see the top of this file): CAL_EARLY after the load event and the opening's band arriving, or a
// "Book a call" link (BOOK_LINKS) pointed at, touched or focused.
const CAL_EARLY = 2000;
const BOOK_LINKS = 'a[href$="#book"]';
const INTENT = ['pointerover', 'pointerdown', 'focusin'];
// The browser asks to save data, or the connection is 2G: Cal.com then waits for the section or a "Book a call" link.
function saveData() {
  const c = navigator.connection;
  return !!c && (c.saveData === true || /2g$/.test(c.effectiveType || ''));
}
const LOCAL_HOSTS = ['127.0.0.1', 'localhost']; // the only hosts where ?cal= may stand in for data-cal

// "user/event" (up to four parts). A full cal.com address is cut down to its path; anything else gives ''.
function cleanLink(raw) {
  const s = String(raw || '').trim().replace(/^(https?:\/\/)?(app\.)?cal\.com\//i, '').replace(/^\/+|\/+$/g, '');
  return /^\w[\w.-]*(\/\w[\w.-]*){0,3}$/.test(s) ? s : '';
}
function calLinkOf(el) {
  if (LOCAL_HOSTS.includes(location.hostname)) {
    const preview = cleanLink(new URLSearchParams(location.search).get('cal'));
    if (preview) return preview;
  }
  return cleanLink(el.dataset.cal);
}

// Cal.com's embed snippet, as its embed code generator writes it (https://cal.com/help/embedding/adding-embed):
// window.Cal queues instructions until embed.js, which it loads once, takes them over.
function calApi() {
  (function (C, A, L) {
    const p = function (a, ar) { a.q.push(ar); };
    const d = C.document;
    C.Cal = C.Cal || function () {
      const cal = C.Cal;
      const ar = arguments;
      if (!cal.loaded) { cal.ns = {}; cal.q = cal.q || []; d.head.appendChild(d.createElement('script')).src = A; cal.loaded = true; }
      if (ar[0] === L) {
        const api = function () { p(api, arguments); };
        const namespace = ar[1];
        api.q = api.q || [];
        if (typeof namespace === 'string') { cal.ns[namespace] = cal.ns[namespace] || api; p(cal.ns[namespace], ar); p(cal, ['initNamespace', namespace]); } else p(cal, ar);
        return;
      }
      p(cal, ar);
    };
  })(window, CAL_SCRIPT, 'init');
  return window.Cal;
}

/* --- the embed's colours, from this page's tokens --- */

// [r, g, b, a] (0-255, alpha 0-1) from a CSS colour; null when it can't be read.
function parseColor(s) {
  let m = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(s);
  if (m) {
    let x = m[1];
    if (x.length < 6) x = [...x].map((c) => c + c).join('');
    const n = (i) => parseInt(x.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), x.length === 8 ? n(6) / 255 : 1];
  }
  m = /^rgba?\(([^)]*)\)$/i.exec(s);
  if (!m) return null;
  const p = m[1].split(/[\s,/]+/).filter(Boolean);
  const ch = (v) => (v.endsWith('%') ? parseFloat(v) * 2.55 : parseFloat(v));
  const out = [ch(p[0] || ''), ch(p[1] || ''), ch(p[2] || ''), p[3] == null ? 1 : p[3].endsWith('%') ? parseFloat(p[3]) / 100 : parseFloat(p[3])];
  return out.every(Number.isFinite) ? out : null;
}
let paint;
function readColor(value) {
  const s = String(value || '').trim();
  if (!s) return null;
  const direct = parseColor(s);
  if (direct) return direct;
  // Any other syntax: let a canvas spell it out. It keeps its old colour for one it can't read, hence two grounds.
  try {
    paint = paint || document.createElement('canvas').getContext('2d');
    const via = (ground) => { paint.fillStyle = ground; paint.fillStyle = s; return String(paint.fillStyle); };
    const a = via('#000000'), b = via('#ffffff');
    return a === b ? parseColor(a) : null;
  } catch { return null; }
}
const hexOf = (c) => `#${c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const cssOf = (c) => (c[3] >= 1 ? hexOf(c) : `rgba(${c.slice(0, 3).map(Math.round).join(', ')}, ${+c[3].toFixed(3)})`);
const mixColor = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); // t of b into a
const over = (fg, bg) => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3])).concat(1);
function luminance(c) {
  const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}
function contrast(fg, bg) {
  const a = luminance(over(fg, bg)), b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// Cal.com's CSS variables (https://cal.com/docs/developing/guides/embeds/customize-embed-css-variables), from the
// tokens as computed on el, in the custom calendar's colours: ink on night, plum surfaces, the chosen day and the
// Confirm button in wasabi with night text (as every Book a call button on the page), open days on --tile and the
// times' and fields' edges in --edge (3:1 on the booker), --line for every divider, and no border of its own: the
// panel's tone is its edge. Any text under 4.5:1 on its ground swaps to ink or night.
function calTheme(el) {
  const cs = getComputedStyle(el);
  const KEEP_ALPHA = ['--line', '--line-strong', '--edge'];
  const tok = (name, fallback) => {
    const c = readColor(cs.getPropertyValue(name)) || parseColor(fallback);
    return KEEP_ALPHA.includes(name) || c[3] >= 1 ? c : over(c, parseColor('#160d12'));
  };
  const bg = tok('--bg', '#160d12');
  const surface = tok('--surface', '#21151b');
  const surface2 = tok('--surface-2', '#351e28');
  const ink = tok('--ink', '#eee6e2');
  const muted = tok('--muted', '#bcaeb4');
  const line = tok('--line', 'rgba(238, 230, 226, 0.09)');
  const edge = tok('--edge', 'rgba(238, 230, 226, 0.42)');
  const tile = tok('--tile', '#775f6b');
  const accent = tok('--accent', '#e9f056');
  const accentInk = tok('--accent-ink', '#160d12');
  const worst = (c, grounds) => Math.min(...grounds.map((g) => contrast(c, g)));
  const legible = (fg, ...grounds) => (worst(fg, grounds) >= 4.5 ? fg : [ink, bg].sort((a, b) => worst(b, grounds) - worst(a, grounds))[0]);
  const pressed = mixColor(accent, bg, 0.12); // as the custom Confirm button, hovered
  const onBrand = legible(accentInk, accent, pressed);
  const vars = {
    'cal-brand': cssOf(accent), // the chosen day, the Confirm button: wasabi, as in the custom calendar
    'cal-brand-emphasis': cssOf(pressed),
    'cal-brand-text': cssOf(onBrand),
    'cal-brand-subtle': cssOf(mixColor(surface, ink, 0.35)),
    'cal-brand-accent': cssOf(onBrand), // today's dot on the chosen day
    'cal-text': cssOf(legible(ink, bg, surface)), // the times
    'cal-text-emphasis': cssOf(legible(ink, surface, tile)), // the month, the open days
    'cal-text-subtle': cssOf(legible(muted, bg, surface)), // the year, the arrows, labels
    'cal-text-muted': cssOf(legible(muted, bg, surface)), // placeholders
    'cal-text-inverted': cssOf(bg),
    'cal-text-error': cssOf(ink), // as the custom form: errors in ink, beside their icon
    'cal-bg': cssOf(bg), // the time buttons and fields, as in the custom calendar
    'cal-bg-muted': cssOf(surface), // the booker itself: the panel's own tone
    'cal-bg-subtle': cssOf(mixColor(surface, surface2, 0.5)),
    'cal-bg-emphasis': cssOf(tile), // the open days: 3:1 on the booker, so open reads from closed by more than weight
    'cal-bg-inverted': cssOf(ink),
    'cal-border': cssOf(edge), // the time buttons' and fields' edges, 3:1
    'cal-border-emphasis': cssOf(muted),
    'cal-border-subtle': cssOf(line),
    'cal-border-muted': cssOf(line),
    'cal-border-error': cssOf(ink),
    'cal-border-booker': 'transparent',
    'cal-border-booker-width': '0px',
    radius: '10px', // its days round at radius - 2px: the custom calendar's 8px
  };
  // Days off take their colour from cal-text (their own colour class has no rule), so they stay ink in Cal.com's light
  // weight, not muted as in the custom calendar. Only the deprecated `styles` option reaches them, and it logs a warning.
  return { theme: luminance(bg) < 0.4 ? 'dark' : 'light', vars };
}

/* --- the widget --- */

function initCal(el, link, shared) {
  const cfg = readConfig(el.dataset.config);
  const id = `book-${++uid}`;
  const ns = `kite-book-${uid}`; // Cal.com keeps one inline embed per namespace
  const zone = visitorZone(cfg.zone); // Cal.com shows its times in the visitor's own zone

  /* --- card: Kite's own, as in the custom calendar, with Cal.com's call --- */
  const desc = h('div', { class: 'book__desc' }, h('p', { text: DESC }));
  const card = h('div', { class: 'book__card' },
    strip(),
    h('div', { class: 'book__info' },
      h('h3', { class: 'book__title', text: TITLE }),
      desc,
      h('ul', { class: 'book__meta', role: 'list' },
        h('li', { class: 'book__row' }, icon('clock'), h('span', { 'aria-hidden': 'true', text: `${cfg.length}m` }), h('span', { class: 'book__sr', text: `${cfg.length} minutes` })),
        h('li', { class: 'book__row' }, icon('video'), h('span', { text: CAL_CALL })),
        h('li', { class: 'book__row' }, icon('globe'), h('span', { class: 'book__sr', text: 'Times in ' }), h('span', { text: zoneLabel(zone) })))));

  /* --- the embed's room: Cal.com's frame, and a flat outline of its month until it shows --- */
  const frame = h('div', { class: 'book__frame', id: `${id}-cal` });
  const wait = h('div', { class: 'book__wait' },
    h('div', { class: 'book__ghost' },
      h('div', { class: 'book__ghost-cal' },
        h('p', { class: 'book__ghost-head', role: 'status', text: 'Loading open times' }),
        h('div', { class: 'book__ghost-grid' }, Array.from({ length: 42 }, () => h('i')))),
      h('div', { class: 'book__ghost-times' }, Array.from({ length: 8 }, () => h('i')))));
  const embed = h('div', { class: 'book__embed', 'aria-busy': 'true' }, frame, wait);

  el.replaceChildren(h('div', { class: 'book__shell' }, card, embed));
  el.classList.add('book--cal');
  watchDesc(desc);

  let state = '';
  let theme = 'dark';
  let started = false, touched = false, mounted = null, io = null, view = null;
  let inView = !('IntersectionObserver' in window);
  let timer = 0, settle = 0, lastBooked = 0, announce = 0, bookedWhen = null;
  let drawn = 0, opening = 0, seen = 0; // when: linkReady, the times came, the embed came into view
  const setState = (s) => {
    state = s;
    el.dataset.calState = s;
    embed.setAttribute('aria-busy', String(s !== 'ready'));
    frame.inert = s !== 'ready'; // drawn but see-through until it shows (a hidden frame would not draw at all)
    if (s !== 'ready') wait.hidden = false;
  };
  setState('waiting');

  // Prefill goes in as config: Cal.com hands it to the iframe's address, so a new note needs a new iframe.
  const config = () => ({ layout: 'month_view', theme, useSlotsViewOnSmallScreen: 'true', ...(shared.note ? { notes: shared.note } : {}) });

  function mount() {
    clearTimeout(timer);
    clearTimeout(settle);
    frame.replaceChildren(); // Cal.com ignores a second inline embed while the first is still in the page
    setState('loading');
    drawn = opening = timer = 0;
    mounted = shared.note || '';
    watch();
    window.Cal.ns[ns]('inline', { elementOrSelector: frame, calLink: link, config: config() });
  }
  // CAL_WAIT counts from when the visitor can see the room, as Cal.com may start early, out of sight.
  function watch() {
    if (state === 'loading' && inView && !drawn && !timer) timer = setTimeout(fail, CAL_WAIT);
  }

  function start() {
    if (started) return;
    started = true;
    const look = calTheme(el);
    theme = look.theme;
    const Cal = calApi();
    Cal('init', ns, { origin: CAL_ORIGIN }); // the first call adds embed.js to the page
    document.querySelector(`script[src="${CAL_SCRIPT}"]`)?.addEventListener('error', fail, { once: true });
    const api = Cal.ns[ns];
    api('on', { action: 'linkReady', callback: rendered });
    api('on', { action: 'bookerReady', callback: opened });
    api('on', { action: 'slotsFetched', callback: opened }); // the times, when they came with the page
    api('on', { action: '__dimensionChanged', callback: resized }); // internal to Cal.com: only ever a hint
    api('on', { action: 'linkFailed', callback: fail });
    api('on', { action: 'bookingSuccessfulV2', callback: booked });
    api('on', { action: 'bookingSuccessful', callback: booked }); // its older name, in case only that one arrives
    mount();
    api('ui', { theme, hideEventTypeDetails: true, layout: 'month_view', cssVarsPerTheme: { dark: look.vars, light: look.vars } });
    if (!inView) {
      view = new IntersectionObserver((entries) => {
        inView = entries[entries.length - 1].isIntersecting;
        if (inView) {
          seen = Date.now();
          watch();
        }
        schedule();
      });
      view.observe(embed);
    } else seen = Date.now();
  }

  // When to show it (CAL_SETTLE, CAL_QUIET, CAL_OPEN): counted from the later of Cal.com's news and the view.
  function rendered() { // linkReady
    if (state !== 'loading') return;
    drawn = Date.now();
    clearTimeout(timer);
    schedule();
  }
  function opened() { // bookerReady or slotsFetched
    if (state !== 'loading') return;
    opening = Date.now();
    drawn = drawn || opening;
    clearTimeout(timer);
    schedule();
  }
  function resized() { // __dimensionChanged: still opening its first day, so wait on
    if (opening) schedule();
  }
  function schedule() {
    if (state !== 'loading' || !drawn) return;
    clearTimeout(settle);
    if (!inView) return;
    const from = Math.max(opening || drawn, seen);
    const left = opening ? Math.min(CAL_QUIET, from + CAL_OPEN - Date.now()) : from + CAL_SETTLE - Date.now();
    settle = setTimeout(show, Math.max(0, left));
  }
  function show() {
    if (state !== 'loading') return;
    clearTimeout(timer);
    clearTimeout(settle);
    setState('ready');
    setTimeout(() => { if (state === 'ready') wait.hidden = true; }, 400);
  }
  // Blocked, offline, slow past CAL_WAIT or a link that fails: the custom calendar takes the panel.
  function fail() {
    if (state === 'ready' || state === 'fallback') return;
    clearTimeout(timer);
    clearTimeout(settle);
    io?.disconnect();
    view?.disconnect();
    state = 'fallback';
    frame.replaceChildren();
    el.classList.remove('book--cal');
    shared.apply = null;
    shared.again = null;
    buildCalendar(el, shared);
    el.dataset.calState = 'fallback';
  }
  // Cal.com announces a booking under two names, one straight after the other (bookingSuccessfulV2, and
  // bookingSuccessful for older embeds): the first starts a 150ms wait, either may bring the call's time, and one
  // book:booked goes out, with the time when there is one.
  function booked(e) {
    if (Date.now() - lastBooked < 3000) return; // announced already
    bookedWhen = bookedWhen || whenOf(e?.detail?.data);
    clearTimeout(announce);
    announce = setTimeout(() => {
      lastBooked = Date.now();
      const when = bookedWhen;
      bookedWhen = null;
      el.dispatchEvent(new CustomEvent('book:booked', { bubbles: true, detail: when ? isoOf(when) : {} }));
    }, 150);
  }

  // Once the visitor has clicked or tabbed into the embed, a new note no longer reloads it under them.
  addEventListener('blur', () => setTimeout(() => { if (frame.contains(document.activeElement)) touched = true; }));
  shared.apply = () => {
    if (!started || touched || state === 'fallback' || (shared.note || '') === mounted) return;
    mount();
  };
  // "Book another call", once a booking has folded the widget: the embed opens on its month again, not on Cal.com's
  // page about the call just booked.
  shared.again = () => {
    if (!started || state === 'fallback') return;
    touched = false;
    mount();
  };

  // embed.js starts early (see the top of this file), on whichever of these comes first.
  let early = 0;
  const intent = (e) => { if (e.target?.closest?.(BOOK_LINKS)) begin(); };
  function begin() {
    if (started) return;
    io?.disconnect();
    clearTimeout(early);
    INTENT.forEach((type) => document.removeEventListener(type, intent, true));
    start();
  }
  INTENT.forEach((type) => document.addEventListener(type, intent, { capture: true, passive: true }));
  if (!saveData()) {
    // CAL_EARLY once the page has loaded and the opening's band has arrived (ring.js's ring:arrived) or gone out of
    // sight, then at the next quiet moment.
    const band = document.querySelector('[data-ring]');
    let loaded = document.readyState === 'complete';
    let arrived = !band || band.hasAttribute('data-arrived') || !('IntersectionObserver' in window);
    let sight = null;
    const ready = () => {
      if (!loaded || !arrived) return;
      sight?.disconnect();
      if (!started && !early) {
        // The connection to Cal.com opens now, so embed.js does not wait for it two seconds from here.
        const link = document.createElement('link'); link.rel = 'preconnect'; link.href = CAL_ORIGIN; document.head.append(link);
        early = setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(begin, { timeout: 1000 }) : begin()), CAL_EARLY);
      }
    };
    if (!loaded) addEventListener('load', () => { loaded = true; ready(); }, { once: true });
    if (!arrived) {
      band.addEventListener('ring:arrived', () => { arrived = true; ready(); }, { once: true });
      sight = new IntersectionObserver((entries) => { if (!entries.some((e) => e.isIntersecting)) { arrived = true; ready(); } });
      sight.observe(band);
    }
    ready();
  }
  const near = el.closest('section') || el;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) begin();
    }, { rootMargin: '100% 0px' });
    io.observe(near);
  } else begin();
}
