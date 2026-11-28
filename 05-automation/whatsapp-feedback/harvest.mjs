// Harvest the open WhatsApp chat from a start time to the newest message.
// 1) scroll up until a message at or before START is loaded; 2) scroll down step by step, recording every
// row in order (dividers, text, media metadata) and saving each loaded picture blob to OUT/_raw/<id>.<ext>.
// Usage: node harvest.mjs <outDir> [startISO]   (default start 2026-11-18T22:00, local time)
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const OUT = process.argv[2];
const START = process.argv[3] || "2026-11-18T22:00";
if (!OUT) throw new Error("usage: node harvest.mjs <outDir> [startISO]");
mkdirSync(join(OUT, "_raw"), { recursive: true });

const PORT = process.env.CDP_PORT || "9333";
const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = list.find((t) => t.type === "page" && t.url.includes("web.whatsapp.com"));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
let id = 0; const waiting = new Map();
ws.onmessage = (m) => { const msg = JSON.parse(m.data); if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); } };
const send = (method, params = {}) => new Promise((ok) => { const i = ++id; waiting.set(i, ok); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true, timeout: 120000 });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
  return r.result?.result?.value;
};

const HELPERS = `
  window.__main = document.querySelector('#main');
  window.__scroller = () => [...__main.querySelectorAll('div')].find((d) => d.scrollHeight > d.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(d).overflowY));
  window.__parse = (p) => { const m = p && p.match(/\\[(\\d+):(\\d+) (AM|PM), (\\d+)\\/(\\d+)\\/(\\d+)\\]/); if (!m) return null; let h = +m[1] % 12; if (m[3] === 'PM') h += 12; return new Date(+m[6], +m[4] - 1, +m[5], h, +m[2]).getTime(); };
  window.__earliest = () => { const ds = [...__main.querySelectorAll('[data-pre-plain-text]')].map((e) => __parse(e.getAttribute('data-pre-plain-text'))).filter(Boolean); return ds.length ? Math.min(...ds) : null; };
  window.__saved = new Set();
  true;
`;
await evaluate(HELPERS);

// Phase 1: up to START
const startMs = new Date(START).getTime();
let prevEarliest = null, same = 0;
for (let i = 0; i < 200; i++) {
  const e = await evaluate(`(async () => { __scroller().scrollTop = 0; await new Promise(r => setTimeout(r, 1300)); return __earliest(); })()`);
  if (e && e <= startMs) { console.log("reached start", new Date(e).toString()); break; }
  if (e === prevEarliest) { if (++same >= 8) { console.log("history stopped growing at", e && new Date(e).toString()); break; } } else { same = 0; prevEarliest = e; }
}

// Phase 2: down, harvesting
const HARVEST = `(async () => {
  const rows = [...__main.querySelectorAll('[role="row"]')];
  const out = [];
  for (const r of rows) {
    const text = r.innerText.trim();
    const idEl = r.querySelector('[data-id]');
    if (!idEl) { if (text) out.push({ divider: text.replace(/\\s+/g, ' ').slice(0, 60) }); continue; }
    if (!text && !r.querySelector('img, video, audio')) continue; // not rendered yet
    const pre = r.querySelector('[data-pre-plain-text]')?.getAttribute('data-pre-plain-text') || null;
    const labels = [...r.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label').trim()).filter(Boolean);
    const icons = [...new Set([...r.querySelectorAll('[data-icon]')].map((e) => e.getAttribute('data-icon')))];
    const blobs = [...r.querySelectorAll('img')].filter((i) => (i.src || '').startsWith('blob:') && i.naturalWidth > 120);
    const item = { id: idEl.dataset.id, pre, text: text.slice(0, 4000), labels: labels.slice(0, 12), icons: icons.slice(0, 12), images: [] };
    for (const [k, img] of blobs.entries()) {
      const key = item.id + '_' + k;
      item.images.push({ key, w: img.naturalWidth, h: img.naturalHeight });
      if (__saved.has(key)) continue;
      const b = await (await fetch(img.src)).blob();
      const data = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result.split(',')[1]); fr.readAsDataURL(b); });
      item.images[item.images.length - 1].type = b.type; item.images[item.images.length - 1].data = data;
      __saved.add(key);
    }
    out.push(item);
  }
  const s = __scroller();
  const atBottom = s.scrollTop + s.clientHeight >= s.scrollHeight - 4;
  s.scrollTop = s.scrollTop + Math.round(s.clientHeight * 0.6);
  await new Promise(r => setTimeout(r, 900));
  return { out, atBottom };
})()`;

const order = []; const byKey = new Map();
let bottomHits = 0;
for (let pass = 0; pass < 600; pass++) {
  const { out, atBottom } = await evaluate(HARVEST);
  for (const it of out) {
    const key = it.divider ? "div:" + it.divider : it.id;
    for (const im of it.images || []) {
      if (im.data) { const ext = (im.type || "image/jpeg").split("/")[1].replace("jpeg", "jpg"); writeFileSync(join(OUT, "_raw", im.key + "." + ext), Buffer.from(im.data, "base64")); im.file = "_raw/" + im.key + "." + ext; delete im.data; }
    }
    if (!byKey.has(key)) { byKey.set(key, it); order.push(key); }
    else { // keep the richest copy, but keep any file already written
      const old = byKey.get(key);
      if (!it.divider && (it.text.length > (old.text || "").length || (it.images.length && !old.images.length))) {
        for (const im of it.images) { const prev = (old.images || []).find((o) => o.key === im.key); if (prev?.file && !im.file) im.file = prev.file; }
        byKey.set(key, it);
      }
    }
  }
  if (atBottom) { if (++bottomHits >= 3) break; } else bottomHits = 0;
}
const chat = order.map((k) => byKey.get(k));
writeFileSync(join(OUT, "_chat.json"), JSON.stringify(chat, null, 1));
console.log(JSON.stringify({ entries: chat.length, images: chat.reduce((n, c) => n + (c.images?.length || 0), 0) }));
ws.close();
