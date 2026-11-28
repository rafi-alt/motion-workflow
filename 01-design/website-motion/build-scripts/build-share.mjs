// The share image (Open Graph, 1200 x 630), the picture a link to the site shows in WhatsApp, Messenger, LinkedIn and
// the rest: Kite's logo and the opening's headline, "We make your brands fly", with "your brands" in Kite's selection
// frame, on night with a faint dot field. No films and no other work (the designer, 2026-11-10, of the first one: "I don't
// like the round pop out ... don't show any kind of work just show project like we make your brand fly").
// Drawn in Edge from the site's own font, colours and logo, written as site/media/share/og.png; build-cue.mjs puts its
// content hash in the address, so an app that kept the old picture fetches this one afresh.
//   node scripts/build-share.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');
const root = '<code>/project-kite-website';
const EDGE = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const font = readFileSync(join(root, 'site/assets/fonts/funnel-display.woff')).toString('base64');
const logo = readFileSync(join(root, 'site/assets/img/kite-logo.svg'), 'utf8')
  .replace(/role="img"\s*/, '').replace(/aria-label="[^"]*"\s*/, '').replace('<svg ', '<svg class="logo" aria-hidden="true" ');
const tokens = readFileSync(join(root, 'site/assets/css/tokens.css'), 'utf8');
const token = (name) => tokens.match(new RegExp(`--${name}:\\s*([^;]+);`))[1].trim();

// Sizes: the headline at 148px is the card (its second line runs about 1000px of the 1200); the logo stands at the
// top left, the words at the foot, as the opening sets them: 80px in from the left, 64px from the top and the foot
// (the selection frame's lowest handle).
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: "Funnel Display"; src: url(data:font/woff;base64,${font}) format("woff"); font-weight: 300 800; }
:root { --bg: ${token('bg')}; --ink: ${token('ink')}; --faint: ${token('faint')}; --accent: ${token('accent')}; }
* { box-sizing: border-box; margin: 0; }
html, body { width: 1200px; height: 630px; overflow: hidden; background: var(--bg); }
.card {
  position: relative; width: 1200px; height: 630px; color: var(--ink);
  /* The opening's dot field: a dot every 24px in the plum's lighter step at half strength. */
  background: radial-gradient(circle, color-mix(in srgb, var(--faint) 55%, transparent) 1.3px, transparent 1.8px) 12px 12px / 24px 24px, var(--bg);
}
.logo { position: absolute; left: 80px; top: 64px; width: 176px; height: auto; color: var(--accent); }
h1 { position: absolute; left: 80px; bottom: 92px; font: 500 148px / 0.9 "Funnel Display"; letter-spacing: -0.045em; white-space: nowrap; }
.line { display: block; }
.sel-on { position: relative; display: inline-block; margin-right: 0.12em; }
.sel { position: absolute; inset: 0.04em -0.13em -0.2em; border: 3px solid var(--accent); }
.sel > i { position: absolute; width: 15px; height: 15px; background: var(--bg); border: 3px solid var(--accent); }
.sel > i:nth-child(1) { top: -8.5px; left: -8.5px; } .sel > i:nth-child(2) { top: -8.5px; left: calc(50% - 7.5px); }
.sel > i:nth-child(3) { top: -8.5px; right: -8.5px; } .sel > i:nth-child(4) { top: calc(50% - 7.5px); right: -8.5px; }
.sel > i:nth-child(5) { bottom: -8.5px; right: -8.5px; } .sel > i:nth-child(6) { bottom: -8.5px; left: calc(50% - 7.5px); }
.sel > i:nth-child(7) { bottom: -8.5px; left: -8.5px; } .sel > i:nth-child(8) { top: calc(50% - 7.5px); left: -8.5px; }
</style></head><body><div class="card">
${logo}
<h1><span class="line">We make</span><span class="line"><span class="sel-on">your brands<span class="sel"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></span> fly</span></h1>
</div></body></html>`;

const browser = await puppeteer.launch({ executablePath: EDGE, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
// The headline must fit: its right edge (the selection frame's handles included) inside the card's 80px margin.
const right = await page.evaluate(() => Math.max(...[...document.querySelectorAll('h1, .sel > i')].map((e) => e.getBoundingClientRect().right)));
if (right > 1200 - 80) throw new Error(`the headline runs to ${Math.round(right)}px, past the margin at 1120px`);
const png = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 1200, height: 630 } });
await browser.close();
writeFileSync(join(root, 'site/media/share/og.png'), png);
console.log(`og.png: ${Math.round(png.length / 1024)} KB, headline to ${Math.round(right)}px`);
