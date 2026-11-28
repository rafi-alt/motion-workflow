// Drives Gemini in the separate Edge profile (<code>/tools\gemini-edge\profile, debug port 9333) over the
// Chrome DevTools Protocol: no mouse, no keyboard, and the window can sit off-screen. Started by gem.py.
//   node gemcdp.mjs gen  <job.json>     job: {prompt, files[], out, aspect}  -> new chat, image mode, aspect, upload, send, save
//   node gemcdp.mjs save <out>          save the newest image of the open chat
//   node gemcdp.mjs probe               print the composer's controls (names only), for checking the page
import fs from "node:fs";
import path from "node:path";

const PORT = process.env.GEM_PORT || 9333;
// Which signed-in account makes the images: /app is the first one in the profile (WORK), /u/1/app the second.
const GEM_URL = process.env.GEM_URL || "https://gemini.google.com/app";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toTimeString().slice(0, 8), ...a);

class CDP {
  constructor(ws) {
    this.ws = ws; this.n = 0; this.pending = new Map(); this.handlers = new Set();
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && this.pending.has(m.id)) {
        const { res, rej } = this.pending.get(m.id); this.pending.delete(m.id);
        m.error ? rej(new Error(m.error.message)) : res(m.result);
      } else if (m.method) for (const h of [...this.handlers]) h(m);
    };
  }
  static async open(url) {
    const ws = new WebSocket(url);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error("cannot reach Edge on port " + PORT)); });
    return new CDP(ws);
  }
  send(method, params = {}, sessionId) {
    const id = ++this.n;
    this.ws.send(JSON.stringify({ id, method, params, sessionId }));
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); rej(new Error("no answer to " + method)); } }, 90000);
    });
  }
  once(pred, ms) {
    return new Promise((res, rej) => {
      const h = (m) => { if (pred(m)) { this.handlers.delete(h); clearTimeout(t); res(m); } };
      const t = setTimeout(() => { this.handlers.delete(h); rej(new Error("timed out waiting for an event")); }, ms);
      this.handlers.add(h);
    });
  }
}

// In-page helpers: find controls by accessible name (aria-label, else visible text), as the UI tree named them.
const HELPERS = `
window.__g = {
  vis(e) { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; },
  name(e) { return (e.getAttribute('aria-label') || e.innerText || '').trim().replace(/\\s+/g, ' '); },
  all(re, sel) {
    const rx = new RegExp(re, 'i');
    return [...document.querySelectorAll(sel || 'button,[role=button],[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=checkbox],[role=radio],a,[aria-label]')]
      .filter(e => this.vis(e) && rx.test(this.name(e)));
  },
  click(re, sel, last) { const h = this.all(re, sel); if (!h.length) return 'none'; const e = last ? h[h.length - 1] : h[0]; e.click(); return this.name(e).slice(0, 60); },
  rect(re, sel, last) {
    const h = this.all(re, sel); if (!h.length) return null;
    const e = last ? h[h.length - 1] : h[0]; e.scrollIntoView({ block: 'center', inline: 'center' });
    const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, name: this.name(e).slice(0, 60) };
  },
  count(re, sel) { return this.all(re, sel).length; },
};`;

async function main() {
  const [cmd, arg] = process.argv.slice(2);
  const ver = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
  const c = await CDP.open(ver.webSocketDebuggerUrl);
  const { targetInfos } = await c.send("Target.getTargets");
  let tg = targetInfos.find((t) => t.type === "page" && /gemini\.google\.com/.test(t.url));
  if (!tg) throw new Error("no Gemini tab in the debug Edge: is it signed in?");
  // A minimized window stops drawing, and Gemini's uploads wait on drawn frames. Keep it restored but parked
  // off-screen to the left: with native occlusion turned off, Edge still draws it, and the screen stays yours.
  const park = async () => {
    const { windowId, bounds } = await c.send("Browser.getWindowForTarget", { targetId: tg.targetId });
    if (bounds.windowState !== "normal") await c.send("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
    if (bounds.windowState !== "normal" || bounds.left > -1500)
      await c.send("Browser.setWindowBounds", { windowId, bounds: { left: -2600, top: 40, width: 1400, height: 1000 } });
    return (await c.send("Browser.getWindowForTarget", { targetId: tg.targetId })).bounds;
  };
  if (cmd === "show") {   // bring the window on screen (for a sign-in) and open a page in it
    const { windowId } = await c.send("Browser.getWindowForTarget", { targetId: tg.targetId });
    await c.send("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
    await c.send("Browser.setWindowBounds", { windowId, bounds: { left: 160, top: 60, width: 1200, height: 900 } });
    const { sessionId } = await c.send("Target.attachToTarget", { targetId: tg.targetId, flatten: true });
    await c.send("Page.navigate", { url: arg }, sessionId);
    await c.send("Target.activateTarget", { targetId: tg.targetId });
    console.log("shown");
    process.exit(0);
  }
  if (!["account", "probe", "inputs", "composer"].includes(cmd)) await park();
  const { sessionId: s } = await c.send("Target.attachToTarget", { targetId: tg.targetId, flatten: true });
  await c.send("Page.enable", {}, s);
  await c.send("Runtime.enable", {}, s);
  // Gemini's menus close at once in a page without focus; let the page believe it has focus (the OS focus stays yours).
  await c.send("Emulation.setFocusEmulationEnabled", { enabled: true }, s);
  const ev = async (expr) => {
    const r = await c.send("Runtime.evaluate", { expression: HELPERS + "\n" + expr, awaitPromise: true, returnByValue: true, userGesture: true }, s);
    if (r.exceptionDetails) throw new Error("page script: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  };
  // A pointer click dispatched by DevTools into the page: trusted by the page, invisible to the OS cursor.
  const tap = async (re, sel, last) => {
    const r = await ev(`__g.rect(${JSON.stringify(re)}, ${JSON.stringify(sel || null)}, ${!!last})`);
    if (!r) return "none";
    await sleep(250);
    for (const type of ["mouseMoved", "mousePressed", "mouseReleased"])
      await c.send("Input.dispatchMouseEvent", { type, x: r.x, y: r.y, button: type === "mouseMoved" ? "none" : "left", clickCount: 1 }, s);
    return r.name;
  };
  // Gemini's own buttons and menus answer a scripted click; pointer taps need window focus, which this window lacks.
  const press = (re, sel, last) => ev(`__g.click(${JSON.stringify(re)}, ${JSON.stringify(sel || null)}, ${!!last})`);
  const waitFor = async (expr, ms, what) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await ev(expr)) return true; await sleep(700); }
    throw new Error("timed out: " + what);
  };

  if (cmd === "tap" || cmd === "click") {   // debugging: one control by name
    console.log(cmd === "tap" ? await tap(arg) : await ev(`__g.click(${JSON.stringify(arg)})`));
    await sleep(1200);
    console.log(JSON.stringify(await ev(`[...document.querySelectorAll('[role=menu] [role^=menuitem], .mat-mdc-menu-panel button')].filter(e => __g.vis(e)).map(e => (e.getAttribute('role') || '') + ' | ' + __g.name(e).slice(0, 40))`)));
    process.exit(0);
  }
  if (cmd === "canimage") {   // is image creation open on this account? reads the tools menu only, starts no chat
    await c.send("Page.navigate", { url: GEM_URL }, s); await sleep(4000);
    await waitFor(`!!document.querySelector('rich-textarea [contenteditable=true], [contenteditable=true][role=textbox]')`, 60000, "the prompt box");
    await sleep(1500);
    let state = "unknown";
    for (let i = 0; i < 3 && state === "unknown"; i++) {
      await press("^Upload (&|and) tools$"); await sleep(1800);
      const v = await ev(`(() => { const e = [...document.querySelectorAll('[role=menuitemcheckbox]')].find(x => /^Create images?$/i.test(__g.name(x))); return e ? e.getAttribute('aria-disabled') : null; })()`);
      state = v === "true" ? "limited" : v === "false" ? "open" : "unknown";
    }
    console.log(state);
    process.exit(state === "open" ? 0 : 3);
  }
  if (cmd === "usage") {   // Settings > Usage limits: prints that panel's text only
    await press("^Settings$"); await sleep(1200);
    await press("^Usage limits$", "[role=menuitem]"); await sleep(3000);
    console.log(await ev(`(() => { const d = [...document.querySelectorAll('[role=dialog], mat-dialog-container, .cdk-overlay-pane')].filter(e => __g.vis(e)).pop();
      return d ? (d.innerText || '').trim().slice(0, 1500) : 'no usage panel opened'; })()`));   // never fall back to page text: it holds the chat list
    process.exit(0);
  }
  if (cmd === "ask") {   // a plain text message in a new chat; prints Gemini's reply (and whether it holds an image)
    await c.send("Page.navigate", { url: GEM_URL }, s);
    await sleep(3000);
    const TB = `document.querySelector('rich-textarea [contenteditable=true], [contenteditable=true][role=textbox]')`;
    await waitFor(`!!${TB}`, 60000, "the prompt box"); await sleep(1500);
    await ev(`(() => { ${TB}.focus(); return 1; })()`);
    await c.send("Input.insertText", { text: arg }, s); await sleep(800);
    await press("^Send message$");
    const t0 = Date.now(); await sleep(6000);
    while (await ev(`__g.count('^Stop (response|generating)')`) && Date.now() - t0 < 180000) await sleep(3000);
    await sleep(2000);
    console.log(JSON.stringify(await ev(`(() => { const r = [...document.querySelectorAll('model-response, message-content')].pop();
      return { image: __g.count('^Download full[- ]size'), reply: r ? (r.innerText || '').trim().slice(0, 600) : null }; })()`)));
    process.exit(0);
  }
  if (cmd === "trymode") {   // debugging: image-mode toggle in one session, with any toast Gemini shows
    const toasts = `[...document.querySelectorAll('mat-snack-bar-container,simple-snack-bar,[role=status],[role=alert],.mdc-snackbar')].map(e => (e.innerText || '').trim()).filter(Boolean)`;
    console.log("tools:", await press("^Upload (&|and) tools$")); await sleep(1200);
    await sleep(1500);
    console.log("before:", JSON.stringify(await ev(`[...document.querySelectorAll('[role=menuitemcheckbox]')].map(e => [e.getAttribute('aria-label'), e.getAttribute('aria-checked'), e.getAttribute('aria-disabled'),
      (e.innerText || '').trim().replace(/\\s+/g, ' ').slice(0, 160), e.getAttribute('title'), e.getAttribute('aria-describedby') && (document.getElementById(e.getAttribute('aria-describedby')) || {}).innerText])`)));
    const r = await ev(`__g.rect('^Create images?$', '[role=menuitemcheckbox]')`);
    if (r) {
      await c.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: r.x, y: r.y, button: "none" }, s);
      await ev(`(() => { const e = __g.all('^Create images?$', '[role=menuitemcheckbox]')[0]; for (const t of ['pointerenter','mouseenter','mouseover','focusin']) e.dispatchEvent(new MouseEvent(t, { bubbles: t !== 'mouseenter' && t !== 'pointerenter' })); return 1; })()`);
      await sleep(1500);
      console.log("tooltip:", JSON.stringify(await ev(`[...document.querySelectorAll('[role=tooltip], .mat-mdc-tooltip, .mdc-tooltip, mat-tooltip-component')].map(e => (e.innerText || '').trim()).filter(Boolean)`)));
    }
    console.log("click:", await press("^Create images?$", "[role=menuitemcheckbox],[role=checkbox],[role=menuitem],button"));
    for (let i = 0; i < 4; i++) {
      await sleep(1000);
      console.log(JSON.stringify(await ev(`({ chip: __g.count('^(Deselect|Close) (Images|Create image)'), toasts: ${toasts}, placeholder: (document.querySelector('rich-textarea [data-placeholder]') || {}).dataset?.placeholder })`)));
    }
    process.exit(0);
  }
  if (cmd === "upload") {   // debugging: open the tools menu, hand the image input one file, report what the page shows
    if (!(await ev(`!!document.querySelector('input[type=file][accept^="image/"]')`))) { console.log(await press("^Upload (&|and) tools$")); await sleep(1200); }
    const inp = await c.send("Runtime.evaluate", { expression: `document.querySelector('input[type=file][accept^="image/"]')` }, s);
    await c.send("DOM.setFileInputFiles", { files: [arg], objectId: inp.result.objectId }, s);
    for (let i = 0; i < 6; i++) {
      await sleep(1500);
      console.log(JSON.stringify(await ev(`({ blobImgs: [...document.querySelectorAll('img')].filter(i => /^(blob|data):/.test(i.src) && __g.vis(i)).length,
        removeBtns: __g.count('remove|delete', 'button'), menuOpen: __g.count('^Upload files', '[role=menuitem]'), inputFiles: [...document.querySelectorAll('input[type=file]')].map(i => i.files.length) })`)));
    }
    process.exit(0);
  }
  if (cmd === "composer") {   // debugging: the textbox's ancestors and how many images each holds
    console.log(JSON.stringify(await ev(`(() => { const out = []; let e = document.querySelector('rich-textarea [contenteditable=true], [contenteditable=true][role=textbox]');
      for (let k = 0; k < 10 && e; k++, e = e.parentElement) out.push(e.tagName.toLowerCase() + ' ' + String(e.className).slice(0, 40) + ' imgs=' + e.querySelectorAll('img').length);
      return out; })()`), null, 1));
    process.exit(0);
  }
  if (cmd === "inputs") {
    console.log(JSON.stringify(await ev(`[...document.querySelectorAll('input[type=file]')].map(i => ({ accept: i.accept.slice(0, 80),
      multiple: i.multiple, up: [i.parentElement, i.parentElement && i.parentElement.parentElement, i.closest('[role=menuitem],button')]
        .filter(Boolean).map(p => p.tagName.toLowerCase() + ' ' + (p.getAttribute('aria-label') || p.className || '').toString().slice(0, 50)) }))`), null, 1));
    process.exit(0);
  }
  if (cmd === "snap") {   // a page screenshot taken by DevTools: works with the window off-screen
    const { data } = await c.send("Page.captureScreenshot", { format: "jpeg", quality: 80 }, s);
    fs.writeFileSync(arg, Buffer.from(data, "base64"));
    console.log(JSON.stringify(await ev(`({ fileInputs: document.querySelectorAll('input[type=file]').length,
      dialogs: [...document.querySelectorAll('[role=dialog],[role=alertdialog],mat-dialog-container')].filter(e => __g.vis(e)).map(e => (e.innerText || '').trim().slice(0, 120)) })`)));
    process.exit(0);
  }
  if (cmd === "state") {
    const { windowId, bounds } = await c.send("Browser.getWindowForTarget", { targetId: tg.targetId });
    console.log(JSON.stringify({ windowId, bounds, page: await ev(`(async () => ({ visibility: document.visibilityState, focus: document.hasFocus(),
      raf: await new Promise(r => { let done = false; requestAnimationFrame(() => { done = true; r('fired'); }); setTimeout(() => { if (!done) r('stalled'); }, 1500); }) }))()`) }));
    process.exit(0);
  }
  if (cmd === "account") {   // the active account's domain type only: never print the address
    if (arg) { await c.send("Page.navigate", { url: arg }, s); await sleep(5000); }
    console.log(JSON.stringify(await ev(`({ active: (() => { const a = [...document.querySelectorAll('[aria-label^="Google Account"]')][0];
        const l = a ? a.getAttribute('aria-label') : ''; return /work\.example/i.test(l) ? 'work' : /@gmail\\.com/i.test(l) ? 'gmail' : l ? 'other' : 'unknown'; })(),
      work: /work\.example/i.test(document.documentElement.innerHTML),
      signInButton: [...document.querySelectorAll('a,button')].some(e => /^sign in$/i.test((e.innerText || '').trim())),
      promptBox: !!document.querySelector('rich-textarea [contenteditable=true], [contenteditable=true][role=textbox]'),
      url: location.pathname })`)));
    process.exit(0);
  }
  if (cmd === "probe") {
    // chat titles never print: links are skipped, and so are the per-chat "More options for ..." buttons
    console.log(JSON.stringify(await ev(`[...document.querySelectorAll('button,[role=button],[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=checkbox],[role=textbox],[contenteditable=true]')]
      .filter(e => __g.vis(e) && !e.closest('a') && !/^More options for|^Open notebook/i.test(__g.name(e)))
      .map(e => (e.getAttribute('role') || e.tagName.toLowerCase()) + ' | ' + (e.getAttribute('aria-label') ? 'aria: ' : 'text: ') + __g.name(e).slice(0, 50))`), null, 1));
    process.exit(0);
  }

  const save = async (out) => {
    // Downloads go to a folder of their own, named by Edge's download id, with no prompt; one page load allows
    // one download, so the chat is reloaded first.
    const dir = path.join(path.dirname(out), ".dl"); fs.mkdirSync(dir, { recursive: true });
    await c.send("Browser.setDownloadBehavior", { behavior: "allowAndName", downloadPath: dir, eventsEnabled: true });
    await c.send("Page.reload", {}, s);
    await sleep(3000);
    await waitFor(`__g.count('^Download full[- ]size') > 0`, 60000, "the chat's images after reload");
    await sleep(1500);
    const begin = c.once((m) => m.method === "Browser.downloadWillBegin", 30000);
    log("download:", await press("^Download full[- ]size", null, true));
    const { params: b } = await begin;
    await c.once((m) => m.method === "Browser.downloadProgress" && m.params.guid === b.guid && m.params.state === "completed", 120000);
    const ext = path.extname(b.suggestedFilename) || ".jpg";
    const final = out.replace(/\.[^.\\/]+$/, "") + ext;
    fs.renameSync(path.join(dir, b.guid), final);
    log("saved", final, fs.statSync(final).size, "bytes");
    return final;
  };

  if (cmd === "save") { await save(arg); process.exit(0); }

  if (cmd !== "gen") throw new Error("usage: gen <job.json> | save <out> | probe");
  const job = JSON.parse(fs.readFileSync(arg, "utf8"));
  if (fs.existsSync(job.out)) throw new Error(job.out + " exists already");

  // 1. a fresh chat (a full page load)
  await c.send("Page.navigate", { url: job.url || GEM_URL }, s);
  await sleep(3000);
  await waitFor(`!!document.querySelector('rich-textarea [contenteditable=true], [contenteditable=true][role=textbox]')`, 60000, "the prompt box");
  await sleep(1500);

  // 2. image mode
  if (!(await ev(`__g.count('^(Deselect|Close) (Images|Create image)')`))) {
    log("tools:", await press("^Upload (&|and) tools$|^Tools$")); await sleep(1200);
    log("image mode:", await press("^Create images?$", "[role=menuitemcheckbox],[role=checkbox],[role=menuitem],button")); await sleep(1500);
    await waitFor(`__g.count('^(Deselect|Close) (Images|Create image)')`, 10000, "image mode");
  }

  // 3. aspect ratio
  if (job.aspect && !(await ev(`__g.count('^Aspect ratio, ${job.aspect}$')`))) {
    log("aspect menu:", await press("^Aspect ratio")); await sleep(1000);
    log("aspect:", await press("^" + job.aspect + "$", "[role=menuitemradio],[role=radio],[role=menuitem],button")); await sleep(1000);
    if (!(await ev(`__g.count('^Aspect ratio, ${job.aspect}$')`))) log("aspect not confirmed; the prompt asks for it too");
  }

  // 4. references: the tools menu puts Gemini's hidden image input in the page; hand it the files directly
  //    (no file dialog). Setting the files fires the change event Gemini listens for.
  if (!(await ev(`!!document.querySelector('input[type=file][accept^="image/"]')`))) {
    log("tools:", await press("^Upload (&|and) tools$|^Tools$")); await sleep(1200);
  }
  const inp = await c.send("Runtime.evaluate", { expression: `document.querySelector('input[type=file][accept^="image/"]')` }, s);
  if (!inp.result.objectId) throw new Error("no image file input in the page");
  await c.send("DOM.setFileInputFiles", { files: job.files, objectId: inp.result.objectId }, s);
  log("upload:", job.files.length, "files");   // the menu closes by itself; closing it by hand cancels the upload
  await sleep(2000);

  // 5. prompt, typed by DevTools into the page (not the keyboard). Typing also makes Gemini redraw the composer:
  //    in an unfocused window the upload previews wait for the next page event.
  const TB = `document.querySelector('rich-textarea [contenteditable=true], [contenteditable=true][role=textbox]')`;
  await ev(`(() => { const e = ${TB}; e.focus(); return 1; })()`);
  await c.send("Input.insertText", { text: job.prompt }, s);
  await sleep(1000);
  const t1 = Date.now();
  while ((await ev(`document.querySelectorAll('input-area-v2 img').length`)) < job.files.length) {
    if (Date.now() - t1 > 90000) throw new Error("the upload previews did not appear");
    await ev(`(() => { const e = ${TB}; e.dispatchEvent(new FocusEvent('focus')); e.click(); window.dispatchEvent(new Event('resize')); return 1; })()`);
    await sleep(1500);
  }
  log("previews:", await ev(`document.querySelectorAll('input-area-v2 img').length`));
  const typed = await ev(`(document.querySelector('rich-textarea [contenteditable=true], [contenteditable=true][role=textbox]').innerText || '').length`);
  if (typed < job.prompt.length * 0.9) throw new Error("the prompt did not go in (" + typed + " chars)");
  await waitFor(`(() => { const b = __g.all('^Send message$')[0]; return b && !b.disabled && b.getAttribute('aria-disabled') !== 'true'; })()`, 30000, "the send button");
  if (job.noSend) { log("stopped before sending"); process.exit(0); }
  log("send:", await press("^Send message$"));

  // 6. wait for the image
  const t0 = Date.now();
  await sleep(8000);
  for (;;) {
    const st = await ev(`({ img: __g.count('^Download full[- ]size'), busy: __g.count('^Stop (response|generating)') })`);
    if (st.img && !st.busy) { log("image ready after", Math.round((Date.now() - t0) / 1000), "s"); break; }
    if (!st.busy && Date.now() - t0 > 45000) throw new Error("Gemini finished without an image (refusal or limit)");
    if (Date.now() - t0 > 420000) throw new Error("no image after 420 s");
    await sleep(4000);
  }
  await sleep(2000);
  await save(job.out);
  process.exit(0);
}

main().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
