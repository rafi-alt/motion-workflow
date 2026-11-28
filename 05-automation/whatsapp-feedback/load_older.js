// Keep scrolling to the top while older history arrives; report the earliest message date seen.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const main = document.querySelector('#main');
  const s = [...main.querySelectorAll('div')].find((d) => d.scrollHeight > d.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(d).overflowY));
  const parse = (p) => { const m = p && p.match(/\[(\d+):(\d+) (AM|PM), (\d+)\/(\d+)\/(\d+)\]/); if (!m) return null; let h = +m[1] % 12; if (m[3] === 'PM') h += 12; return new Date(+m[6], +m[4] - 1, +m[5], h, +m[2]).getTime(); };
  const STOP = new Date(2026, 10, 18, 22, 0).getTime();
  let earliest = Infinity, flat = 0, lastH = 0;
  const log = [];
  for (let i = 0; i < 90; i++) {
    s.scrollTop = 0;
    await sleep(2000);
    for (const e of main.querySelectorAll('[data-pre-plain-text]')) { const t = parse(e.getAttribute('data-pre-plain-text')); if (t && t < earliest) earliest = t; }
    const dividers = [...main.querySelectorAll('[role="row"]')].filter((r) => !r.querySelector('[data-id]')).map((r) => r.innerText.trim()).filter(Boolean);
    if (i % 5 === 0) log.push({ i, h: s.scrollHeight, top: s.scrollTop, earliest: new Date(earliest).toLocaleString(), dividers: dividers.slice(0, 3) });
    if (earliest <= STOP) return { reached: true, earliest: new Date(earliest).toLocaleString(), log };
    if (s.scrollHeight === lastH && s.scrollTop === 0) { if (++flat >= 10) break; } else { flat = 0; lastH = s.scrollHeight; }
  }
  return { reached: false, earliest: new Date(earliest).toLocaleString(), log };
})()
