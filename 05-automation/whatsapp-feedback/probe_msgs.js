// Summarise the message rows currently loaded in the open chat.
(() => {
  const main = document.querySelector('#main');
  const rows = [...main.querySelectorAll('[data-id]')].filter((el) => el.closest('[role="row"]') || el.getAttribute('role') === 'row' || /^(true|false)_/.test(el.dataset.id));
  const pre = [...main.querySelectorAll('[data-pre-plain-text]')].map((e) => e.getAttribute('data-pre-plain-text'));
  const scroller = [...main.querySelectorAll('div')].find((d) => d.scrollHeight > d.clientHeight + 50 && getComputedStyle(d).overflowY.match(/auto|scroll/));
  const ids = rows.map((r) => r.dataset.id);
  return {
    rows: rows.length,
    firstIds: ids.slice(0, 2),
    lastIds: ids.slice(-2),
    preCount: pre.length,
    firstPre: pre.slice(0, 2),
    lastPre: pre.slice(-2),
    dividers: [...main.querySelectorAll('span')].map((s) => s.innerText).filter((t) => /^(TODAY|YESTERDAY|MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY|Today|Yesterday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|\d{1,2}\/\d{1,2}\/\d{4})$/.test(t)),
    scroller: scroller ? { cls: scroller.className.slice(0, 60), scrollTop: scroller.scrollTop, scrollHeight: scroller.scrollHeight } : null,
  };
})()
