// Frame's questions (the designer, 2026-11-27: "build him like an assistant. give him more features"). The pill's mark opens a
// small panel above the pill: Frame, his hello, and a handful of questions. Pressing one puts it in the conversation
// as the visitor's, Frame thinks for a moment and answers with words already on the site, with a way there when there
// is one, and the question leaves the list. The answers are on the page under their questions (build-cue.mjs), so
// without script they simply show.
//
// It is a popover (top layer, closes on Escape or a press outside, focus goes back to the mark). Where the browser has
// no popover, the mark and the close button toggle .is-open and Escape and a press outside close it the same way.
// While it is open the Frame beside the cursor steps out (html.has-ask), so one Frame is on screen at a time, and the
// lines Frame says by himself wait.
//
// Motion: his hello as it opens (once a page view), 'think' while he works out the answer (520ms), 'wake' as it comes;
// each new bubble rises 8px over 240ms. Reduced motion or Pause motion: the answer comes at once and nothing moves.
//
// What he remembers (frame.js, memory()): on a visit back the hello says "Hi again", and when that visitor last played
// a film, a first question asks for it, answered with its title, a way back to its page, and "Forget it", which
// clears it from this browser there and then.
import { Mascot, memory } from './frame.js';

const easeOut = (t) => 1 - (1 - t) ** 3;

export function initAsk(panel, { still, press = () => {} }) {
  const html = document.documentElement;
  const log = panel.querySelector('[data-ask-log]');
  const list = panel.querySelector('[data-ask-qs]');
  const holder = panel.querySelector('[data-ask-frame]');
  const opener = document.querySelector('[popovertarget="ask"]:not(.ask__close)');
  const native = Object.hasOwn(HTMLElement.prototype, 'popover');
  let m = null, waved = false, blinkT = 0, answerT = 0;

  const mem = memory();
  if (mem.back) { const hi = panel.querySelector('.ask__hi'); if (hi) hi.textContent = 'Hi again. What would you like to know?'; }
  const film = mem.last();
  if (film) {
    const item = document.createElement('li');
    item.className = 'ask__item';
    item.innerHTML = '<button class="ask__q" type="button" data-ask-q>What was I watching?</button><div class="ask__a" hidden><p></p><a class="btn btn--ghost ask__go"></a><button class="btn btn--ghost ask__forget" type="button">Forget it</button></div>';
    const [p, go, forget] = item.querySelector('.ask__a').children;
    p.textContent = `${film.title}, last time you were here.`;
    go.href = `/work/${film.path}/`;
    go.textContent = 'Watch it again';
    forget.addEventListener('click', () => {
      mem.forget();
      p.textContent = 'Done. It’s forgotten.';
      go.remove(); forget.remove();
      (list.querySelector('[data-ask-q]') || panel.querySelector('.ask__close'))?.focus({ preventScroll: true });
    });
    list.prepend(item);
  }

  const isOpen = () => panel.classList.contains('is-open');
  const blink = () => { blinkT = setTimeout(() => { if (isOpen() && !still()) m?.blink(); blink(); }, 3000 + Math.random() * 3000); };

  const opened = () => {
    panel.classList.add('is-open');
    html.classList.add('has-ask');
    document.dispatchEvent(new Event('ask:open'));
    if (!m) { m = new Mascot(holder, { viewBox: '-75 -72 150 150', rest: 'watch', still }); holder.classList.add('has-frame'); }
    m.setFollow(true);
    m.look(0.8, 2.2); // down at the questions
    if (!waved && !still()) {
      waved = true;
      m.go('hello', 420).then(() => { if (isOpen()) m.go('watch', 280, { curve: easeOut }); });
    }
    clearTimeout(blinkT); blink();
    (list.querySelector('[data-ask-q]') || panel.querySelector('.ask__close'))?.focus({ preventScroll: true });
  };
  const closed = () => {
    panel.classList.remove('is-open');
    html.classList.remove('has-ask');
    clearTimeout(blinkT);
  };

  if (native) {
    panel.addEventListener('toggle', (e) => (e.newState === 'open' ? opened() : closed()));
  } else {
    // No popover: the same buttons toggle a class; Escape and a press outside close it.
    const hide = () => { if (!isOpen()) return; closed(); opener?.focus(); };
    for (const b of document.querySelectorAll('[popovertarget="ask"]')) {
      b.addEventListener('click', () => (isOpen() || b.getAttribute('popovertargetaction') === 'hide' ? hide() : opened()));
    }
    addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
    addEventListener('pointerdown', (e) => { if (isOpen() && !panel.contains(e.target) && !e.target.closest?.('[popovertarget="ask"]')) hide(); });
  }
  const hide = () => (native ? panel.hidePopover() : (closed(), opener?.focus()));
  opener?.addEventListener('pointerdown', (e) => { if (e.button === 0) press(); });

  // The pill folds back into the header at the top of a wide screen: the panel goes with it.
  const pill = document.querySelector('[data-pill]');
  if (pill) new MutationObserver(() => { if (isOpen() && !pill.classList.contains('is-shown')) hide(); }).observe(pill, { attributes: true, attributeFilter: ['class'] });

  // A way somewhere closes the panel, so the page it opens on is in view.
  panel.addEventListener('click', (e) => { if (e.target.closest('.ask__go')) hide(); });

  const bubble = (el) => {
    el.classList.add('ask__bubble');
    log.append(el);
    if (!still()) el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    el.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
  };

  list.addEventListener('click', (e) => {
    const q = e.target.closest('[data-ask-q]');
    if (!q || answerT) return;
    const item = q.closest('.ask__item'), answer = item.querySelector('.ask__a');
    const mine = document.createElement('p');
    mine.className = 'ask__me';
    mine.textContent = q.textContent;
    // Focus moves to the question after it (or the one before), so the keyboard stays in the list.
    const next = item.nextElementSibling || item.previousElementSibling;
    item.remove();
    list.hidden = !list.children.length;
    bubble(mine);
    (next?.querySelector('[data-ask-q]') || panel.querySelector('.ask__close'))?.focus({ preventScroll: true });
    const reply = () => {
      answerT = 0;
      answer.hidden = false;
      bubble(answer);
      if (m && !still()) { m.look(-0.6, 1.6); m.go('wake', 220, { curve: easeOut }).then(() => { if (isOpen()) m.go('watch', 400); }); }
      if (!list.children.length) answer.querySelector('.ask__go')?.focus({ preventScroll: true });
    };
    if (still() || !m) { reply(); return; }
    m.go('think', 260, { curve: easeOut });
    m.look(1.6, -1.4); // up and away, working it out
    answerT = setTimeout(reply, 520);
  });
}
