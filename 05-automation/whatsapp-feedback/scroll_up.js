// Scroll the open chat up until messages from STOP_DATE (or earlier) are loaded, or history stops growing.
(async () => {
  const STOP = new Date(2026, 10, 18, 22, 0); // 18 Nov 2026, 10 pm: before Thursday's 12:25 am call
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const main = document.querySelector('#main');
  const scroller = () => [...main.querySelectorAll('div')].find((d) => d.scrollHeight > d.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(d).overflowY));
  const parse = (p) => { const m = p.match(/\[(\d+):(\d+) (AM|PM), (\d+)\/(\d+)\/(\d+)\]/); if (!m) return null; let h = +m[1] % 12; if (m[3] === 'PM') h += 12; return new Date(+m[6], +m[4] - 1, +m[5], h, +m[2]); };
  const earliest = () => { const ds = [...main.querySelectorAll('[data-pre-plain-text]')].map((e) => parse(e.getAttribute('data-pre-plain-text'))).filter(Boolean); return ds.length ? new Date(Math.min(...ds)) : null; };
  let last = -1, still = 0, i = 0;
  for (; i < 120; i++) {
    const s = scroller(); if (!s) return { error: 'no scroller' };
    s.scrollTop = 0;
    await sleep(1300);
    const e = earliest();
    if (e && e <= STOP) break;
    const n = main.querySelectorAll('[data-id]').length;
    if (n === last) { still++; if (still >= 6) break; } else { still = 0; last = n; }
  }
  const older = [...main.querySelectorAll('button, div[role="button"], span')].map((b) => b.innerText).filter((t) => /older messages|get older|from your phone|sync/i.test(t)).slice(0, 3);
  return { passes: i, earliest: String(earliest()), rows: main.querySelectorAll('[data-id]').length, olderPrompts: older, todayStillInDom: !!main.querySelector('[data-id*="3EB0E2097A544D08992311"]') };
})()
