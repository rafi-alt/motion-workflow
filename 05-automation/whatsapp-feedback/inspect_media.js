// List voice-note and video rows currently rendered, with their clickable parts.
(() => {
  const rows = [...document.querySelectorAll('#main [role="row"]')];
  return rows
    .filter((r) => r.querySelector('[data-icon*="audio"], [data-icon*="ptt"], [data-icon*="video"], [data-icon*="media"], [aria-label*="oice"], video'))
    .map((r) => ({
      id: r.querySelector('[data-id]')?.dataset.id,
      text: r.innerText.replace(/\s+/g, ' ').slice(0, 90),
      parts: [...r.querySelectorAll('[role=button], button, [aria-label], [data-icon], [title]')]
        .map((e) => [e.tagName, e.getAttribute('role'), e.getAttribute('aria-label'), e.getAttribute('data-icon'), e.getAttribute('title')].filter(Boolean).join('|'))
        .slice(0, 14),
    }));
})()
