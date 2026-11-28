// Write every captured download (see hook_downloads.js) into <dir>. Large files come over in 2 MB pieces;
// each entry leaves the page's queue only after its file is on disk.
// Usage: node take_downloads.mjs <dir>
import { writeFileSync, appendFileSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
mkdirSync(dir, { recursive: true });
const list = await (await fetch(`http://127.0.0.1:${process.env.CDP_PORT || 9333}/json/list`)).json();
const page = list.find((t) => t.type === "page" && t.url.includes("web.whatsapp.com"));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let n = 0; const wait = new Map();
ws.onmessage = (m) => { const x = JSON.parse(m.data); if (x.id && wait.has(x.id)) { wait.get(x.id)(x); wait.delete(x.id); } };
const ev = (expr) => new Promise((ok) => { const i = ++n; wait.set(i, (x) => ok(x.result?.result?.value)); ws.send(JSON.stringify({ id: i, method: "Runtime.evaluate", params: { expression: expr, awaitPromise: true, returnByValue: true } })); });

const queue = await ev(`(window.__dl || []).map((d, i) => { const b = window.__blobs.get(d.href); return { i, name: d.name, href: d.href, size: b ? b.size : -1, type: b ? b.type : '' }; })`);
const CHUNK = 2 * 1024 * 1024;
const saved = [];
for (const d of queue) {
  if (d.size < 0) { saved.push({ name: d.name, error: "blob gone" }); continue; }
  const name = (d.name || `download-${Date.now()}`).replace(/[\\/:*?"<>|]/g, "_");
  const path = join(dir, name);
  writeFileSync(path, Buffer.alloc(0));
  for (let a = 0; a < d.size; a += CHUNK) {
    const b64 = await ev(`(async () => { const b = window.__blobs.get(${JSON.stringify(d.href)}).slice(${a}, ${a + CHUNK}); return await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result.split(',')[1] || ''); fr.readAsDataURL(b); }); })()`);
    appendFileSync(path, Buffer.from(b64, "base64"));
  }
  const ok = statSync(path).size === d.size;
  if (ok) await ev(`(window.__dl = window.__dl.filter(x => x.href !== ${JSON.stringify(d.href)}), true)`);
  saved.push({ name, bytes: d.size, ok });
}
console.log(JSON.stringify(saved));
ws.close();
