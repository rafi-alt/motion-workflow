// Describe the first N rows of the chat list: what marks a date divider, sender, time, media kind.
(() => {
  const main = document.querySelector('#main');
  const list = main.querySelector('[role="application"]') || main;
  const rows = [...list.querySelectorAll('[role="row"]')].slice(0, 14);
  return rows.map((r) => {
    const idEl = r.querySelector('[data-id]');
    const icons = [...r.querySelectorAll('[data-icon]')].map((e) => e.getAttribute('data-icon'));
    const imgs = [...r.querySelectorAll('img')].map((i) => (i.src || '').slice(0, 30) + ` ${i.naturalWidth}x${i.naturalHeight}`);
    const labels = [...r.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).slice(0, 6);
    return {
      id: idEl?.dataset.id || null,
      dir: r.querySelector('.message-in') ? 'in' : r.querySelector('.message-out') ? 'out' : '-',
      pre: r.querySelector('[data-pre-plain-text]')?.getAttribute('data-pre-plain-text') || null,
      text: r.innerText.replace(/\s+/g, ' ').slice(0, 140),
      icons: [...new Set(icons)].slice(0, 8),
      imgs: imgs.slice(0, 3),
      labels,
      video: !!r.querySelector('video'),
      audio: !!r.querySelector('audio'),
    };
  });
})()
