// The site's cursor: the soft arrow from the Pickaxe launch film (a rounded triangle, tip up and to the left, no tail,
// its base curving in), drawn here as a vector and rendered to PNG at 1x and 2x, because CSS cursors from SVG render
// soft on some screens. Two states: bone with a 1.5px night edge everywhere, and over anything that can be pressed (the
// hand cursor is gone, so the arrow says it) night with a 2px wasabi edge: a wasabi outline on the dark page, a dark
// arrow on a wasabi button, where a wasabi arrow would vanish (design review, 2026-11-09).
//   site/assets/img/cursor.svg, cursor.png, cursor@2x.png          bone #eee6e2, night edge
//   site/assets/img/cursor-on.svg, cursor-on.png, cursor-on@2x.png  night #160d12, wasabi #e9f056 edge
// The hotspot is the tip, at 5 4 (cue.css). node scripts/make-cursor.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'package.json'));
const puppeteer = require('puppeteer-core');
const EDGE = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const SIZE = 28;

// Corners on the 28 grid: the tip (4.2 1.4), the right corner (22 16.6) and the bottom corner (4.4 25), rounded over
// 5.6, 4 and 5 units, which is about as soft as the film's cursor. The base bows in toward the tip (its control point,
// 11.4 18.6, sits up and left of the base's middle). Drawn, the arrow is about 20px tall, like a system arrow.
const PATH = 'M4.25 7Q4.2 1.4 8.46 5.04L18.96 14Q22 16.6 18.07 17.34Q11.4 18.6 8.09 21.62Q4.4 25 4.36 20Z';
const svg = (fill, edge, w) => `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"><defs><filter id="s" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="1" stdDeviation="0.9" flood-color="#000" flood-opacity="0.32"/></filter></defs><path d="${PATH}" fill="${fill}" stroke="${edge}" stroke-width="${w}" stroke-linejoin="round" filter="url(#s)"/></svg>`;

const img = join(root, 'site/assets/img');
const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--mute-audio'] });
try {
  const page = await browser.newPage();
  for (const [name, fill, edge, w] of [['cursor', '#eee6e2', '#160d12', 1.5], ['cursor-on', '#160d12', '#e9f056', 2]]) {
    const s = svg(fill, edge, w);
    writeFileSync(join(img, `${name}.svg`), s + '\n');
    for (const scale of [1, 2]) {
      await page.setViewport({ width: SIZE, height: SIZE, deviceScaleFactor: scale });
      await page.setContent(`<html><body style="margin:0;background:transparent">${s}</body></html>`);
      const out = join(img, scale === 1 ? `${name}.png` : `${name}@2x.png`);
      await page.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width: SIZE, height: SIZE } });
      console.log(`wrote ${out}`);
    }
  }
} finally { await browser.close(); }
