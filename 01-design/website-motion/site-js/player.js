// In-page film player: a modal <dialog> playing the film's HLS ladder.
// Safari plays HLS natively (and keeps AirPlay); Chrome, Edge and Firefox use the vendored hls.js light build.
// Both start on the sharpest rung only on a large screen with a fast link (sharpStart), and on the smallest
// otherwise, then climb. Deep links: #work/<path> opens a film (old slugs still work).
// While a film is open the address bar shows its own page, /work/<path>/, so a copied link or a reload gets
// that page; closing puts back the address it had. Every media path starts at the site root for that reason.
// Arrow keys step through the current list and Space plays or pauses. A film opened from its picture lifts out
// of it into the stage.
const fmt = (s) => { const t = Math.floor(s); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }; // taste-skill-ignore: a clock (m:ss)
const EASE = {
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  inOut: 'cubic-bezier(0.76, 0, 0.24, 1)',
  exit: 'cubic-bezier(0.55, 0.055, 0.675, 0.19)',
};
const NOOP = { open() {}, setList() {}, warm() {}, hint() {}, close() { return Promise.resolve(); } };

// A large screen on a link that reports 8 Mbps or more (or reports nothing, as Safari and Firefox don't) starts on
// the 1080 rung; a phone, a slow link or Save-Data starts on 540 and climbs. Safari's own player starts on the first
// rung its playlist lists, so it gets master-hd.m3u8 (1080 first) on a large screen and master.m3u8 (540 first)
// elsewhere. The same rule is in watch.js.
const sharpStart = () => innerWidth >= 1024 && !navigator.connection?.saveData && (navigator.connection?.downlink ?? 10) >= 8;
const hlsOptions = () => ({
  capLevelToPlayerSize: true,
  maxBufferLength: 24,
  backBufferLength: 8,
  progressive: true,
  maxDevicePixelRatio: matchMedia('(max-width: 600px)').matches ? 1.5 : Infinity,
  maxBufferSize: matchMedia('(max-width: 1023px)').matches ? 20e6 : 60e6,
});
// hls.js orders its rungs itself, so the start is picked by height, not by place in the playlist.
const startRung = (levels, sharp) => levels.reduce((b, l, i, a) => ((sharp ? l.height > a[b].height : l.height < a[b].height) ? i : b), 0);

// The picture a film lifts out of: a tile's frame, a chapter's film or a campaign still. Anything else fades.
const liftSource = (el) => el?.closest('.tile__frame')?.querySelector('.tile__media')
  || (el?.matches?.('.chapter__play') ? el : null)
  || el?.closest('.campaign__film')?.querySelector('.campaign__still')
  || null;
const onScreen = (r) => r && r.width > 1 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;

export function initPlayer(films, { motion, onOpen, onClose, onWrite } = {}) {
  const dlg = document.getElementById('player');
  if (!dlg || typeof dlg.showModal !== 'function') return NOOP;
  const $ = (sel) => dlg.querySelector(sel);
  const video = $('video');
  const frame = $('.player__frame');
  const stage = $('.player__stage');
  const chrome = [$('.player__top'), $('.player__info')];
  const sel = frame.querySelector('.sel');
  const ui = {
    title: $('[data-p-title]'), client: $('[data-p-client]'), desc: $('[data-p-desc]'),
    kind: $('[data-p-kind]'), time: $('[data-p-time]'), ai: $('[data-p-ai]'), warn: $('[data-p-warn]'),
    err: $('[data-p-error]'), prev: $('[data-p-prev]'), next: $('[data-p-next]'), close: $('[data-p-close]'),
    status: $('[data-p-status]'), end: $('[data-p-end]'), again: $('[data-p-again]'),
    onward: $('[data-p-onward]'), onwardLabel: $('[data-p-onward-label]'), onwardAi: $('[data-p-onward-ai]'),
  };
  const reduce = () => motion?.reduce?.() ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bySlug = new Map(films.map((f) => [f.slug, f]));
  const byPath = new Map(films.map((f) => [f.path || f.slug, f]));
  const find = (key) => byPath.get(key) || bySlug.get(key);
  const native = !!video.canPlayType('application/vnd.apple.mpegurl')
    && (!window.MediaSource || 'WebKitPlaybackTargetAvailabilityEvent' in window);
  let hlsLib = null;
  const warm = () => {
    if (native) return Promise.resolve(null);
    hlsLib ||= import('../vendor/hls.light.min.mjs').catch(() => { hlsLib = null; return null; });
    return hlsLib;
  };
  // Fetch only, at the lowest priority (nothing is parsed or run): hls.js is in the cache before the opening band's
  // loops start, so a film pressed in the first seconds does not wait behind them. Not on Save-Data.
  let hinted = false;
  const hint = () => {
    if (hinted || native || hlsLib || navigator.connection?.saveData) return;
    hinted = true;
    const l = document.createElement('link');
    l.rel = 'prefetch'; l.as = 'script';
    l.href = new URL('../vendor/hls.light.min.mjs', import.meta.url).href;
    document.head.append(l);
  };

  let grid = films.map((f) => f.slug), context = null;
  let current = null, hls = null, opener = null, openerSlug = null, token = 0, swapToken = 0;
  let closing = null, endShown = false, landTimer = 0;
  // The address before the player opened (a #work/ deep link left out, so a reload doesn't reopen the film).
  let before = null;
  const show = (film) => history.replaceState(null, '', `/work/${film.path}/`);

  // Step through the list the film was opened from: a campaign or a brand's films, else the grid as filtered.
  const seq = () => {
    if (context?.includes(current?.slug)) return context;
    return current && grid.includes(current.slug) ? grid : films.map((f) => f.slug);
  };
  const neighbour = (dir) => { const s = seq(); return bySlug.get(s[(s.indexOf(current.slug) + dir + s.length) % s.length]); };

  function teardown() {
    if (hls) { hls.destroy(); hls = null; }
    video.pause();
    video.removeAttribute('src');
    video.load();
  }

  const fail = () => { ui.err.hidden = false; ui.status.textContent = ui.err.textContent.trim(); }; // said aloud too

  // The box takes the film's ratio before anything is measured, so it never changes size while it plays.
  // The old still goes first: a poster that is swapped while the new one loads keeps painting the old film.
  function prepare(film, from) {
    video.style.setProperty('--ar', String(film.w / film.h));
    video.removeAttribute('poster');
    video.poster = from?.querySelector('img')?.currentSrc || `/media/work/${film.slug}/poster.jpg`;
  }
  // Next and Previous: the stills either side of the film, fetched only once it plays, behind its stream.
  const fetched = new Set();
  const preload = (f) => {
    if (!f || fetched.has(f.slug)) return;
    fetched.add(f.slug);
    const img = new Image();
    img.fetchPriority = 'low';
    img.src = `/media/work/${f.slug}/poster.jpg`;
  };
  video.addEventListener('playing', () => {
    if (current && seq().length > 1) { preload(neighbour(1)); preload(neighbour(-1)); }
  });

  async function load(film, { play = true } = {}) {
    const my = ++token;
    teardown();
    ui.err.hidden = true;
    hideEnd(true);
    const sharp = sharpStart();
    const url = `/media/work/${film.slug}/hls/master.m3u8`;
    if (native) {
      video.src = sharp ? url.replace('master.m3u8', 'master-hd.m3u8') : url;
    } else if (window.MediaSource || window.ManagedMediaSource) {
      const mod = await warm();
      if (my !== token) return;
      const Hls = mod?.default;
      if (!Hls || !Hls.isSupported()) return fail();
      hls = new Hls(hlsOptions());
      hls.on(Hls.Events.MANIFEST_PARSED, () => { hls.startLevel = startRung(hls.levels, sharp); });
      hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) fail(); });
      hls.loadSource(url);
      hls.attachMedia(video);
    } else {
      return fail();
    }
    if (play) start();
  }

  // Films that flash never start on their own.
  const start = () => { if (current && !current.flash && dlg.open) video.play().catch(() => {}); };

  function render(film) {
    ui.title.textContent = film.title;
    ui.client.textContent = film.client ? `For ${film.client}` : '';
    ui.client.hidden = !film.client;
    ui.desc.textContent = film.description;
    ui.kind.textContent = film.kind;
    ui.time.textContent = fmt(film.secs);
    ui.ai.hidden = !film.genai;
    ui.warn.hidden = !film.flash;
    ui.warn.textContent = film.flash ? `Flashing lights at ${film.flash}. It won’t start until you press play.` : '';
    const many = seq().length > 1;
    ui.prev.disabled = ui.next.disabled = !many;
    ui.onward.hidden = !many;
    if (many) ui.onwardLabel.textContent = `Next: ${neighbour(1).title}`;
    if (ui.onwardAi) ui.onwardAi.hidden = !(many && neighbour(1).genai);
  }

  // ---------- end card ----------
  function showEnd() {
    if (endShown || !current) return;
    endShown = true;
    video.pause();
    ui.end.hidden = false;
    if (!reduce()) ui.end.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: EASE.out });
    ui.status.textContent = `${current.title} has ended.`;
  }
  function hideEnd(now) {
    if (ui.end.hidden) { endShown = false; return; }
    endShown = false;
    if (now || reduce()) { ui.end.hidden = true; return; }
    ui.end.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: EASE.exit }).finished
      .then(() => { if (!endShown) ui.end.hidden = true; }).catch(() => {});
  }
  video.addEventListener('timeupdate', () => { if (current?.end && video.currentTime >= current.end) showEnd(); });
  video.addEventListener('ended', showEnd);
  video.addEventListener('seeking', () => { if (!current?.end || video.currentTime < current.end) hideEnd(); });
  video.addEventListener('play', () => {
    if (current?.end && video.currentTime >= current.end - 0.05) video.currentTime = 0;
    hideEnd();
  });
  ui.again.addEventListener('click', () => { hideEnd(); video.currentTime = 0; video.play().catch(() => {}); });
  ui.onward.addEventListener('click', () => step(1));

  // ---------- open: the film lifts out of its picture, or fades in ----------
  function open(key, trigger) {
    const film = find(key);
    if (!film) return;
    if (dlg.open) {
      if (closing) return;
      return swap(film, 0);
    }
    current = film;
    closing = null;
    opener = trigger || null;
    openerSlug = film.slug;
    const list = trigger?.dataset?.list?.split(' ').filter((s) => bySlug.has(s));
    context = list?.length > 1 ? list : null;
    render(film);
    ui.status.textContent = '';
    const from = liftSource(trigger);
    const F = from?.getBoundingClientRect();
    prepare(film, from);
    onOpen?.(film);
    dlg.classList.remove('is-landed', 'is-closing');
    dlg.showModal();
    // Focus starts on the player itself, not on Close, so Space pauses the film instead of closing it.
    dlg.focus({ preventScroll: true });
    before = location.pathname + location.search + (location.hash.startsWith('#work/') ? '' : location.hash);
    show(film);
    // Play only once the stream is attached: a play() before it is cancelled by the load that follows.
    const ready = load(film, { play: false });
    enter(onScreen(F) ? F : null, from, ready);
  }

  function enter(F, from, ready) {
    clearTimeout(landTimer);
    if (reduce() || !F) {
      dlg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: reduce() ? 'linear' : EASE.out });
      ready.then(start);
      return;
    }
    const L = frame.getBoundingClientRect();
    const s = Math.max(F.width / L.width, F.height / L.height);
    const dx = F.left + F.width / 2 - (L.left + L.width / 2);
    const dy = F.top + F.height / 2 - (L.top + L.height / 2);
    // Scaled to cover the picture, then clipped back to it: the crop matches the tile's at every frame.
    const tx = Math.max(0, (L.width - F.width / s) / 2), ty = Math.max(0, (L.height - F.height / s) / 2);
    from.style.opacity = '0';
    const lift = frame.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${s})` }, { transform: 'none' }], { duration: 520, easing: EASE.inOut });
    video.animate([{ clipPath: `inset(${ty}px ${tx}px)` }, { clipPath: 'inset(0px 0px)' }], { duration: 520, easing: EASE.inOut });
    chrome.forEach((el, i) => el.animate(
      [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
      { duration: 360, delay: 300 + i * 60, easing: EASE.out, fill: 'backwards' },
    ));
    landTimer = setTimeout(() => dlg.classList.add('is-landed'), 440);
    const restore = () => { from.style.opacity = ''; };
    lift.finished.then(() => {
      restore();
      // A film that waits for its play button shows its sharp still, not the tile's small one.
      if (current?.flash) video.poster = `/media/work/${current.slug}/poster.jpg`;
      return ready.then(start);
    }).catch(restore);
  }

  // ---------- next and previous: the films slide past each other ----------
  function swap(film, dir) {
    const my = ++swapToken;
    current = film;
    render(film);
    const s = seq();
    ui.status.textContent = dir ? `${film.title}, film ${s.indexOf(film.slug) + 1} of ${s.length}` : '';
    show(film);
    hideEnd(true);
    if (!dir || reduce()) { prepare(film); load(film); return; }
    video.pause();
    frame.getAnimations().forEach((a) => a.cancel());
    const out = frame.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-24 * dir}px)` }], { duration: 160, easing: EASE.exit, fill: 'forwards' });
    out.finished.then(async () => {
      if (my !== swapToken || !dlg.open) return;
      prepare(film);
      load(film);
      // The new film enters on its own still, or on the empty ground if the still is slow. The cap is 230ms so that,
      // with the timer's own lag (3–16ms measured), the entrance never waits more than 250ms.
      const still = new Image();
      still.src = video.poster;
      await Promise.race([still.decode().catch(() => {}), new Promise((r) => setTimeout(r, 230))]);
      if (my !== swapToken || !dlg.open) return;
      out.cancel();
      frame.animate([{ opacity: 0, transform: `translateX(${24 * dir}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: EASE.out });
    }).catch(() => {});
  }

  function step(dir) {
    if (!current || closing) return;
    swap(neighbour(dir), dir);
  }

  // ---------- close: back into the picture it came from, or a short fade ----------
  function close({ refocus = true } = {}) {
    if (!dlg.open) return Promise.resolve();
    if (closing) return closing;
    if (!refocus) opener = null;
    clearTimeout(landTimer);
    const done = () => {
      dlg.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      closing = null;
      if (dlg.open) dlg.close();
    };
    if (reduce()) { done(); return Promise.resolve(); }
    const back = current && current.slug === openerSlug && opener && document.contains(opener) ? liftSource(opener) : null;
    const F = back?.getBoundingClientRect();
    frame.getAnimations().forEach((a) => a.cancel());
    video.pause();
    dlg.classList.add('is-closing');
    let anim;
    if (onScreen(F)) {
      const L = frame.getBoundingClientRect();
      const s = Math.max(F.width / L.width, F.height / L.height);
      const dx = F.left + F.width / 2 - (L.left + L.width / 2);
      const dy = F.top + F.height / 2 - (L.top + L.height / 2);
      const tx = Math.max(0, (L.width - F.width / s) / 2), ty = Math.max(0, (L.height - F.height / s) / 2);
      dlg.classList.remove('is-landed');
      [...chrome, sel].forEach((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: EASE.exit, fill: 'forwards' }));
      back.style.opacity = '0';
      anim = frame.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${s})` }], { duration: 340, easing: EASE.inOut, fill: 'forwards' });
      video.animate([{ clipPath: 'inset(0px 0px)' }, { clipPath: `inset(${ty}px ${tx}px)` }], { duration: 340, easing: EASE.inOut, fill: 'forwards' });
      anim.finished.finally(() => { back.style.opacity = ''; }).catch(() => {});
    } else {
      anim = dlg.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.98)' }], { duration: 200, easing: EASE.exit, fill: 'forwards' });
    }
    closing = anim.finished.catch(() => {}).then(() => { done(); });
    return closing;
  }

  ui.prev.addEventListener('click', () => step(-1));
  ui.next.addEventListener('click', () => step(1));
  ui.close.addEventListener('click', () => close());
  dlg.querySelectorAll('[data-p-write]').forEach((b) => b.addEventListener('click', () => { if (current) onWrite?.(current); }));
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('keydown', (e) => {
    // Space on the player itself plays and pauses the film, as it does on the film's own controls.
    if (e.target === dlg && e.key === ' ') {
      e.preventDefault();
      if (video.paused) video.play().catch(() => {}); else video.pause();
      return;
    }
    if (e.target.closest('input, select, textarea, video')) return; // arrows seek inside the video
    if (e.key === 'ArrowRight' && !e.altKey) { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft' && !e.altKey) { e.preventDefault(); step(-1); }
  });
  // A click on the backdrop closes the player. The empty ground round the film does too, but only for a mouse:
  // on a touch screen that ground is where a thumb lands when it just misses the film's own controls.
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  dlg.addEventListener('click', (e) => { if (e.target === dlg || (fine.matches && e.target === stage)) close(); });
  dlg.addEventListener('close', () => {
    token++;
    swapToken++;
    closing = null;
    teardown();
    hideEnd(true);
    dlg.classList.remove('is-landed', 'is-closing');
    current = null;
    context = null;
    if (before !== null) history.replaceState(null, '', before);
    before = null;
    if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    opener = null;
    onClose?.();
  });

  const fromHash = () => {
    const m = location.hash.match(/^#work\/([\w-]+)$/);
    const film = m && find(m[1]);
    if (film && current?.slug !== film.slug) open(m[1]);
  };
  window.addEventListener('hashchange', fromHash);
  fromHash();

  return {
    open,
    hint,
    close,
    warm,
    setList(slugs) { grid = slugs.length ? slugs : films.map((f) => f.slug); },
  };
}
