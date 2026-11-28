// Download one message's media through its context menu ("Download"), using trusted page input only.
// The row is found by data-id; the chat is scrolled until it renders. Pair with hook_downloads.js + take_downloads.mjs.
// Usage: node menu_download.mjs <dataId> [<dataId> ...]
const PORT = process.env.CDP_PORT || "9333";
const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = list.find((t) => t.type === "page" && t.url.includes("web.whatsapp.com"));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let n = 0; const wait = new Map();
ws.onmessage = (m) => { const x = JSON.parse(m.data); if (x.id && wait.has(x.id)) { wait.get(x.id)(x); wait.delete(x.id); } };
const send = (method, params = {}) => new Promise((ok) => { const i = ++n; wait.set(i, ok); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const move = (p) => send("Input.dispatchMouseEvent", { type: "mouseMoved", x: p.x, y: p.y });
const click = async (p) => { await move(p); for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: p.x, y: p.y, button: "left", clickCount: 1 }); };

for (const id of process.argv.slice(2)) {
  // 1. render the row: scan the scroller from top to bottom until the id appears
  const found = await ev(`(async () => {
    const s = [...document.querySelectorAll('#main div')].find(d => d.scrollHeight > d.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(d).overflowY));
    const get = () => document.querySelector('#main [data-id="${id}"]');
    for (let up = 0; up < 25 && !get(); up++) { // load older history and sweep it
      s.scrollTop = 0; await new Promise(r => setTimeout(r, 1500));
      for (let y = 0; y <= s.scrollHeight && !get(); y += Math.round(s.clientHeight * 0.6)) { s.scrollTop = y; await new Promise(r => setTimeout(r, 350)); }
    }
    const el = get(); if (!el) return null;
    el.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 600));
    const b = (el.querySelector('.message-in, .message-out') || el).getBoundingClientRect();
    return { x: b.left + b.width * 0.5, y: b.top + Math.min(20, b.height / 2) };
  })()`);
  if (!found) { console.log(JSON.stringify({ id, error: "row not found" })); continue; }
  // 2. hover so the menu chevron shows, then click it
  await move(found); await sleep(500);
  const chev = await ev(`(() => { const row = document.querySelector('#main [data-id="${id}"]').closest('[role=row]') || document.querySelector('#main [data-id="${id}"]');
    const c = [...row.querySelectorAll('[aria-label^="Context menu"], [data-icon="down-context"], [data-icon="ic-chevron-down-menu"]')].map(e => e.closest('[role=button]') || e).find(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    if (!c) return null; const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  if (!chev) { console.log(JSON.stringify({ id, error: "no menu button" })); continue; }
  await click(chev); await sleep(700);
  // 3. click "Download" in the menu
  const item = await ev(`(() => { const it = [...document.querySelectorAll('[role=application] li, [role=menu] [role=menuitem], li[role=button], div[role=button]')].find(e => ['Download', 'Download all'].includes(e.innerText.trim()));
    if (!it) return { items: [...document.querySelectorAll('[role=application] li, [role=menuitem]')].map(e => e.innerText.trim()).slice(0, 12) };
    const r = it.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  if (!item || item.items) { console.log(JSON.stringify({ id, error: "no Download item", menu: item?.items })); continue; }
  await click(item);
  console.log(JSON.stringify({ id, requested: true }));
  await sleep(1500);
}
ws.close();
