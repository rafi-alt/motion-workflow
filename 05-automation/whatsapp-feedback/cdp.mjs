// Drive the WhatsApp Web tab of a DevTools-enabled Edge window (Node 24, no npm).
// Usage:
//   node cdp.mjs eval <file.js | "expression">   evaluate in the page (async allowed), print JSON
//   node cdp.mjs shot <out.png>                    screenshot of the visible page
//   node cdp.mjs downloads <dir>                   send downloads straight to <dir>, no prompt
// Env: CDP_PORT (default 9333), CDP_MATCH (default web.whatsapp.com)
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const PORT = process.env.CDP_PORT || "9333";
const MATCH = process.env.CDP_MATCH || "web.whatsapp.com";
const [cmd, arg] = process.argv.slice(2);

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = list.find((t) => t.type === "page" && t.url.includes(MATCH)) || list.find((t) => t.type === "page");
if (!page) throw new Error("no page target");

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
let id = 0;
const waiting = new Map();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
};
const send = (method, params = {}) => new Promise((ok) => { const i = ++id; waiting.set(i, ok); ws.send(JSON.stringify({ id: i, method, params })); });

if (cmd === "eval") {
  const src = existsSync(arg) ? readFileSync(arg, "utf8") : arg;
  const r = await send("Runtime.evaluate", { expression: src, awaitPromise: true, returnByValue: true, timeout: 120000 });
  if (r.result?.exceptionDetails) console.log(JSON.stringify({ error: r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text }));
  else console.log(JSON.stringify(r.result?.result?.value ?? null));
} else if (cmd === "click") {
  // arg: JS expression (or file) returning an Element; clicks its centre with trusted page input (the OS cursor never moves)
  const src = existsSync(arg) ? readFileSync(arg, "utf8") : arg;
  const expr = `(() => { const el = (${src}); if (!el) return null; el.scrollIntoView({block: "center"}); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`;
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true });
  const p = r.result?.result?.value;
  if (!p) { console.log(JSON.stringify({ error: "element not found" })); }
  else {
    for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) {
      await send("Input.dispatchMouseEvent", { type, x: p.x, y: p.y, button: "left", clickCount: 1 });
    }
    console.log(JSON.stringify({ clicked: p }));
  }
} else if (cmd === "shot") {
  const r = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(arg, Buffer.from(r.result.data, "base64"));
  console.log(JSON.stringify({ saved: arg, url: page.url }));
} else if (cmd === "downloads") {
  let r = await send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: arg, eventsEnabled: false });
  if (r.error) r = await send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: arg });
  // never let a media element make sound in this tab
  await send("Runtime.evaluate", { expression: "if (!window.__muteGuard) { const p = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { this.muted = true; this.volume = 0; return p.call(this); }; document.querySelectorAll('audio,video').forEach(m => { m.muted = true; m.volume = 0; }); window.__muteGuard = true; } true" });
  console.log(JSON.stringify(r.error || { downloadPath: arg, muteGuard: true }));
} else {
  console.log(JSON.stringify({ url: page.url, title: page.title }));
}
ws.close();
