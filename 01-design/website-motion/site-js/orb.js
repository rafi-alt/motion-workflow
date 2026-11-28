// The photo ring in Selected work, after the orbital image cloud the client picked: the photos ride a tilted ring
// that turns, tips and rolls slowly; near photos are larger, brighter and in front, far ones small and dim. Every
// photo stays upright and faces the visitor.
//   Drag or swipe sideways turns the ring and lets it coast. The cursor over it slows it to a fifth.
//   Keyboard focus, the arrow keys and the two buttons bring a photo to the front and hold it there.
//   A press opens the photo large: it lifts out of its card, and goes back into it on close.
//   Reduced motion and "Pause motion": no spin, tip, roll, coast or lift. The ring still turns by hand, by focus
//   and by the buttons, in one step; the large view fades.
// With no script the photos are a plain grid of links to the large files.
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const CSS_EASE = {
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  inOut: 'cubic-bezier(0.76, 0, 0.24, 1)',
  exit: 'cubic-bezier(0.55, 0.055, 0.675, 0.19)',
};

// The same curves for values JS moves frame by frame (the ring's angle and its opening).
function bezier(x1, y1, x2, y2) {
  const A = (a, b) => 1 - 3 * b + 3 * a, B = (a, b) => 3 * b - 6 * a, C = (a) => 3 * a;
  const at = (t, a, b) => ((A(a, b) * t + B(a, b)) * t + C(a)) * t;
  const slope = (t, a, b) => 3 * A(a, b) * t * t + 2 * B(a, b) * t + C(a);
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const s = slope(t, x1, x2);
      if (Math.abs(s) < 1e-6) break;
      t -= (at(t, x1, x2) - x) / s;
    }
    return at(Math.min(1, Math.max(0, t)), y1, y2);
  };
}
const easeOut = bezier(0.22, 1, 0.36, 1);
const easeInOut = bezier(0.76, 0, 0.24, 1);

// The same scatter on every visit: a fixed pseudo-random value per photo and per use.
const hash = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const onScreen = (r) => r && r.width > 1 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;

export function initOrb(root, { still = () => matchMedia('(prefers-reduced-motion: reduce)').matches } = {}) {
  const ring = root.querySelector('.orb__ring');
  const links = [...root.querySelectorAll('.orb__link')];
  const cards = links.map((a) => a.closest('.orb__card'));
  const N = cards.length;
  if (!ring || !N) return { motion() {} };

  // Each photo's place: its angle on the ring (evenly spaced, nudged), its distance from the centre and its
  // height above the ring, so the ring reads as a loose cloud rather than a wheel.
  const step = TAU / N;
  const seeds = cards.map((_, i) => ({
    th: i * step + (hash(i, 1) - 0.5) * step * 0.4,
    r: 1 + (hash(i, 2) - 0.5) * 0.28,
    y: (hash(i, 3) - 0.5) * 0.26,
  }));

  // The ring is seen from 15° above, tipping 6° either way; it leans 5° and rolls 4° either way.
  const TIP = 15 * DEG, TIP_A = 6 * DEG, ROLL = -5 * DEG, ROLL_A = 4 * DEG;
  // How far above and below its centre a ring of radius r with cards `base` px wide reaches, over every tip and
  // roll it passes through (cards keep their 4:5 shape and are drawn at base × depth scale).
  const reach = (r, base) => {
    const d = r * 3.4;
    const calm = still(); // a still ring keeps its middle tip and lean, so it is fitted to those alone
    let top = 0, bottom = 0;
    for (const tip of calm ? [TIP] : [TIP - TIP_A, TIP + TIP_A]) for (const roll of calm ? [ROLL] : [ROLL - ROLL_A, ROLL + ROLL_A]) {
      const ct = Math.cos(tip), st = Math.sin(tip), cr = Math.cos(roll), sr = Math.sin(roll);
      for (const p of seeds) for (let k = 0; k < 48; k++) {
        const a = (k / 48) * TAU;
        const x = r * p.r * Math.sin(a), z = r * p.r * Math.cos(a), y = p.y * r;
        const ys = y * ct + z * st, zc = z * ct - y * st, s = d / (d - zc);
        const Y = x * s * sr + ys * s * cr, half = base * 0.625 * s;
        top = Math.min(top, Y - half);
        bottom = Math.max(bottom, Y + half);
      }
    }
    return { top, bottom };
  };

  let W = 0, R = 1, D = 3, sMax = 1;
  const measure = () => {
    W = ring.clientWidth;
    const room = ring.clientHeight - 24;
    const phone = W < 640;
    let r = W * (phone ? 0.5 : 0.33);
    let base = Math.min(170, Math.max(86, W * (phone ? 0.25 : 0.104)));
    // Shrink the whole ring if it would reach past its box (into the words below it), then centre it in the box.
    const e = reach(r, base);
    const k = Math.min(1, room / (e.bottom - e.top));
    r *= k; base *= k;
    R = r; D = R * 3.4; sMax = D / (D - R * 1.14);
    const cy = 12 - e.top * k + (room - (e.bottom - e.top) * k) / 2;
    // Cards are laid out at their largest (front) size and only ever scaled down, so they stay sharp.
    ring.style.setProperty('--orb-w', `${Math.round(base * sMax)}px`);
    ring.style.setProperty('--orb-cy', `${Math.round(cy)}px`);
  };

  let phi = 0;                // the ring's turn, in radians
  const AUTO = TAU / 42;      // one turn in 42s
  let slow = 1, slowTo = 1;   // the cursor over the ring slows it
  let coast = 0;              // turn left over from a drag, in radians a second
  let tween = null;           // a turn to a set angle: { from, to, start, dur }
  let held = false;           // a photo has keyboard focus: hold it at the front
  let holdUntil = 0;          // after a button press, hold for a moment
  let visible = false, opened = 0, raf = 0;
  const t0 = performance.now();
  let last = t0;
  const dialogOpen = () => !!document.querySelector('dialog[open]');

  // ---------- drawing ----------
  // Far photos are not made see-through (white photos would turn to grey card and show the ones behind): a
  // night-coloured veil over each photo thickens with distance instead, to 72% at the back.
  const zs = cards.map(() => ''), ops = cards.map(() => '');
  function draw(now) {
    const calm = still();
    const t = (now - t0) / 1000;
    const tip = calm ? TIP : TIP + TIP_A * Math.sin((t * TAU) / 26);
    const roll = calm ? ROLL : ROLL + ROLL_A * Math.sin((t * TAU) / 19 + 1.3);
    // Opening: on first sight the photos swirl out from a pile in the centre over 1.4s. The pile is the resting
    // state, fully opaque, so the ring never waits invisible for a scroll that may not come (print, a jump link).
    const open = calm || opened === -1 ? 1 : opened ? easeOut(Math.min(1, (now - opened) / 1400)) : 0;
    if (open >= 1 && opened > 0) opened = -1;
    const ct = Math.cos(tip), st = Math.sin(tip), cr = Math.cos(roll), sr = Math.sin(roll);
    for (let i = 0; i < N; i++) {
      const p = seeds[i];
      const a = p.th + phi - (1 - open) * 1.4;
      const r = R * p.r * (0.2 + 0.8 * open);
      const x = r * Math.sin(a), z = r * Math.cos(a), y = p.y * R;
      const ys = y * ct + z * st;    // seen from above: the near side sits lower
      const zc = z * ct - y * st;    // distance towards the visitor
      const s = D / (D - zc);
      const X = x * s, Y = ys * s;
      const Xr = X * cr - Y * sr, Yr = X * sr + Y * cr;
      const near = Math.min(1, Math.max(0, (zc / (R * 1.14) + 1) / 2));
      const el = cards[i];
      el.style.transform = `translate3d(${Xr.toFixed(1)}px, ${Yr.toFixed(1)}px, 0) scale(${(s / sMax).toFixed(4)})`;
      el.style.setProperty('--fog', (0.72 * (1 - near) ** 1.3).toFixed(3));
      if (ops[i] !== '1') { el.style.opacity = '1'; ops[i] = '1'; } // shown from the first draw (CSS hides them until then)
      const zi = String(1000 + Math.round(zc));
      if (zs[i] !== zi) { el.style.zIndex = zi; zs[i] = zi; }
    }
  }

  // The photo nearest the front.
  const frontmost = () => {
    let best = 0, bestCos = -2;
    seeds.forEach((p, i) => { const c = Math.cos(p.th + phi); if (c > bestCos) { bestCos = c; best = i; } });
    return best;
  };
  // Turn so photo i faces the visitor, the short way round.
  function toFront(i, dur = 720) {
    let to = -seeds[i].th;
    to += Math.round((phi - to) / TAU) * TAU;
    coast = 0;
    if (still() || !dur) { tween = null; phi = to; draw(performance.now()); return; }
    tween = { from: phi, to, start: performance.now(), dur };
    kick();
  }

  // ---------- the clock: runs only while the ring is on screen, moving, and nothing covers it ----------
  const running = () => visible && !document.hidden && !dialogOpen() && (!still() || tween || dragging);
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (tween) {
      const k = Math.min(1, (now - tween.start) / tween.dur);
      phi = tween.from + (tween.to - tween.from) * easeInOut(k);
      if (k >= 1) tween = null;
    } else if (!dragging && !still()) {
      slow += (slowTo - slow) * Math.min(1, dt * 4);
      coast *= Math.exp(-dt / 0.5);
      const hold = held || now < holdUntil;
      phi += ((hold ? 0 : AUTO * slow) + coast) * dt;
    }
    draw(now);
    if (running()) raf = requestAnimationFrame(frame);
  }
  function kick() {
    if (raf || !running()) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  // ---------- drag and swipe ----------
  let dragging = false, downId = null, px = 0, samples = [], justDragged = false;
  ring.addEventListener('dragstart', (e) => e.preventDefault());
  ring.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    downId = e.pointerId; px = e.clientX; dragging = false; justDragged = false;
    samples = [[e.timeStamp, phi]];
  });
  ring.addEventListener('pointermove', (e) => {
    if (e.pointerId !== downId) return;
    const dx = e.clientX - px;
    if (!dragging) {
      if (Math.abs(dx) < 6) return;
      dragging = true; tween = null; coast = 0;
      try { ring.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
      root.classList.add('is-dragging');
    }
    px = e.clientX;
    phi += dx * (Math.PI / Math.max(320, W * 0.9)); // a drag across 90% of the ring turns it half round
    samples.push([e.timeStamp, phi]);
    if (samples.length > 6) samples.shift();
    if (still()) draw(performance.now()); else kick();
  });
  const release = (e) => {
    if (e.pointerId !== downId) return;
    downId = null;
    if (!dragging) return;
    dragging = false;
    justDragged = true;
    root.classList.remove('is-dragging');
    // The speed over the last tenth of a second carries on and fades (not in still mode).
    const recent = samples.filter(([ts]) => e.timeStamp - ts < 100);
    if (!still() && recent.length > 1) {
      const [ta, pa] = recent[0], [tb, pb] = recent[recent.length - 1];
      if (tb > ta) coast = Math.max(-6, Math.min(6, ((pb - pa) / (tb - ta)) * 1000));
    }
    kick();
  };
  ring.addEventListener('pointerup', release);
  ring.addEventListener('pointercancel', release);
  // A drag that ends over a photo is not a press on it.
  ring.addEventListener('click', (e) => { if (justDragged) { e.preventDefault(); e.stopPropagation(); justDragged = false; } }, true);
  ring.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') slowTo = 0.2; });
  ring.addEventListener('pointerleave', () => { slowTo = 1; });

  // ---------- keyboard ----------
  ring.addEventListener('focusin', (e) => {
    const a = e.target.closest?.('.orb__link');
    if (!a || !a.matches(':focus-visible')) return;
    held = true;
    toFront(links.indexOf(a));
  });
  ring.addEventListener('focusout', (e) => { if (!ring.contains(e.relatedTarget)) { held = false; kick(); } });
  ring.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = links.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    links[(i + (e.key === 'ArrowRight' ? 1 : -1) + N) % N].focus({ preventScroll: true });
  });
  root.querySelectorAll('[data-orb-step]').forEach((b) => b.addEventListener('click', () => {
    holdUntil = performance.now() + 4000;
    toFront((frontmost() + Number(b.dataset.orbStep) + N) % N);
  }));

  // ---------- size, sight and motion switches ----------
  measure();
  draw(performance.now());
  if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); draw(performance.now()); }).observe(ring);
  else addEventListener('resize', () => { measure(); draw(performance.now()); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible && !opened) opened = still() ? -1 : performance.now();
      // Scrolled away mid-opening: the loop stops while unseen, so finish the opening now, never leave it half shown.
      else if (!visible && opened > 0) { opened = -1; draw(performance.now()); }
      kick();
    }, { threshold: 0.25 }).observe(ring);
  } else { visible = true; opened = -1; }
  document.addEventListener('visibilitychange', kick);

  // ---------- the large view ----------
  const lb = makeLightbox(document.getElementById('lightbox'), {
    links, still,
    onOpen() { coast = 0; tween = null; },
    onClose() { kick(); },
    // Before closing, the ring turns (unseen, behind the view) so the photo shown lands back at the front.
    bringToFront(i) { toFront(i, 0); },
  });
  if (lb) {
    links.forEach((a, i) => a.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      lb.open(i);
    }));
  }

  root.classList.add('is-live');
  root.querySelector('[data-orb-turn]')?.removeAttribute('hidden');
  return { motion() { measure(); draw(performance.now()); kick(); } };
}

function makeLightbox(dlg, { links, still, onOpen, onClose, bringToFront }) {
  if (!dlg || typeof dlg.showModal !== 'function') return null;
  const $ = (s) => dlg.querySelector(s);
  const img = $('[data-lb-img]'), cap = $('[data-lb-cap]'), count = $('[data-lb-count]'), status = $('[data-lb-status]');
  const stage = $('[data-lb-stage]');
  const chrome = [$('.lightbox__top'), $('.lightbox__foot')];
  const N = links.length;
  const pic = (i) => links[i].querySelector('.orb__pic');
  let cur = 0, closing = null, loadToken = 0, swapToken = 0, opener = null;

  // The card's own picture first (already on screen, so it shows at once), then the sharp one once it is decoded.
  const fill = (i) => {
    const small = links[i].querySelector('img');
    img.alt = small.alt;
    cap.textContent = small.alt;
    count.textContent = `${i + 1} / ${N}`;
    img.removeAttribute('srcset');
    img.src = small.currentSrc || small.src;
    const my = ++loadToken;
    const sizes = `${Math.max(320, Math.round(Math.min(stage.clientWidth, stage.clientHeight * 0.8)))}px`;
    const big = new Image();
    big.sizes = sizes;
    big.srcset = links[i].dataset.large;
    big.decode().then(() => { if (my === loadToken) { img.sizes = sizes; img.srcset = links[i].dataset.large; } }).catch(() => {});
  };
  const say = (i) => { const alt = links[i].querySelector('img')?.alt; status.textContent = `Photo ${i + 1} of ${N}${alt ? `: ${alt}` : ''}`; };

  function open(i) {
    if (dlg.open) return;
    cur = i;
    opener = links[i];
    closing = null;
    const from = pic(i);
    const F = from.getBoundingClientRect();
    dlg.classList.remove('is-closing');
    dlg.showModal();
    dlg.focus({ preventScroll: true });
    onOpen();
    fill(i);
    say(i);
    if (still() || !onScreen(F)) {
      dlg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: still() ? 'linear' : CSS_EASE.out });
      return;
    }
    const L = img.getBoundingClientRect();
    const s = F.width / L.width;
    const dx = F.left + F.width / 2 - (L.left + L.width / 2);
    const dy = F.top + F.height / 2 - (L.top + L.height / 2);
    from.style.opacity = '0';
    img.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${s})` }, { transform: 'none' }], { duration: 560, easing: CSS_EASE.inOut })
      .finished.finally(() => { from.style.opacity = ''; }).catch(() => {});
    chrome.forEach((el, k) => el.animate(
      [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
      { duration: 360, delay: 320 + k * 60, easing: CSS_EASE.out, fill: 'backwards' },
    ));
  }

  // Next and previous: the photos slide past each other, 24px, out in 160ms and in in 240ms.
  function step(dir) {
    if (!dlg.open || closing) return;
    const next = (cur + dir + N) % N;
    const my = ++swapToken;
    say(next);
    if (still()) { cur = next; fill(next); return; }
    img.getAnimations().forEach((a) => a.cancel());
    const out = img.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-24 * dir}px)` }], { duration: 160, easing: CSS_EASE.exit, fill: 'forwards' });
    out.finished.then(() => {
      if (my !== swapToken || !dlg.open) return;
      cur = next;
      fill(next);
      out.cancel();
      img.animate([{ opacity: 0, transform: `translateX(${24 * dir}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: CSS_EASE.out });
    }).catch(() => {});
  }

  // Close: back into its card at the front of the ring (340ms, about 65% of the way in), or a short fade.
  function close() {
    if (!dlg.open) return Promise.resolve();
    if (closing) return closing;
    const done = () => {
      dlg.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      closing = null;
      if (dlg.open) dlg.close();
    };
    bringToFront(cur);
    opener = links[cur];
    if (still()) { done(); return Promise.resolve(); }
    const to = pic(cur);
    const F = to.getBoundingClientRect();
    img.getAnimations().forEach((a) => a.cancel());
    dlg.classList.add('is-closing');
    let anim;
    if (onScreen(F)) {
      const L = img.getBoundingClientRect();
      const s = F.width / L.width;
      const dx = F.left + F.width / 2 - (L.left + L.width / 2);
      const dy = F.top + F.height / 2 - (L.top + L.height / 2);
      chrome.forEach((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: CSS_EASE.exit, fill: 'forwards' }));
      to.style.opacity = '0';
      anim = img.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${s})` }], { duration: 340, easing: CSS_EASE.inOut, fill: 'forwards' });
      anim.finished.finally(() => { to.style.opacity = ''; }).catch(() => {});
    } else {
      anim = dlg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: CSS_EASE.exit, fill: 'forwards' });
    }
    closing = anim.finished.catch(() => {}).then(done);
    return closing;
  }

  dlg.querySelector('[data-lb-close]')?.addEventListener('click', () => close());
  dlg.querySelectorAll('[data-lb-step]').forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.lbStep))));
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });
  // A mouse click on the empty ground closes; on a touch screen that ground is where a thumb lands when it just
  // misses a button, so it doesn't. A sideways swipe on the photo steps.
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  dlg.addEventListener('click', (e) => { if (fine.matches && (e.target === dlg || e.target === stage)) close(); });
  let sx = null, sy = 0;
  stage.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { sx = e.clientX; sy = e.clientY; } });
  stage.addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    sx = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  });
  stage.addEventListener('pointercancel', () => { sx = null; });
  dlg.addEventListener('close', () => {
    swapToken++;
    loadToken++;
    closing = null;
    dlg.classList.remove('is-closing');
    if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    opener = null;
    onClose();
  });
  return { open, close };
}
