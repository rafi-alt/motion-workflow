// Writes the section (01) icon sprite and its dev test page into the site.
//   <cue>/site/assets/img/features.svg   one <symbol id="f-..." viewBox="0 0 72 72"> per icon
//   <cue>/site/dev/icons.html            dev-only page: all eight as on a desktop card and as on a phone card, on --bg
// With --files it instead writes standalone <cue>/site/assets/img/features/f-*.svg (fallback for <img>).
// The page crops and sizes each icon with fit() from gen.mjs at build time (build-cue.mjs), so run the build after this.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ICONS, symbolMarkup, standaloneMarkup, fit } from './gen.mjs';

// The build's own site folder, two levels up from this script (so it works wherever the build is moved).
const SITE = fileURLToPath(new URL('../../site', import.meta.url)).replace(/\\/g, '/').replace(/\/$/, '');
const names = Object.keys(ICONS);

if (process.argv.includes('--files')) {
  fs.mkdirSync(`${SITE}/assets/img/features`, { recursive: true });
  for (const n of names) fs.writeFileSync(`${SITE}/assets/img/features/${n}.svg`, standaloneMarkup(n) + '\n');
  console.log('wrote', names.length, 'standalone files');
  process.exit(0);
}

const sprite = `<svg xmlns="http://www.w3.org/2000/svg">
<!-- Project Kite, section (01) benefit cards: eight flat icons drawn on a 72x72 grid in the Kite mark's line.
     Use, as build-cue.mjs writes it: <svg viewBox="the icon's ink box"><use href="/assets/img/features.svg#f-frame" width="72" height="72"/></svg>
     scripts/icons/gen.mjs draws them and measures each one's ink, so the page crops each to it and sizes all eight to
     one area. Every line is 2.9px on screen times the card's k variable (vector-effect non-scaling-stroke), so the
     eight share one weight at any size. Colours come from the page through use: lines are currentColor; each icon's
     one signal is the accent token, as a filled shape or a heavier stroke, since wasabi and bone have the same
     luminance; the kite mark takes the AI token, the colour of every AI mark on the site. (No double hyphens may
     appear inside this comment: XML rejects them and the whole sprite fails.) -->
${names.map((n) => symbolMarkup(n)).join('\n')}
</svg>
`;
fs.writeFileSync(`${SITE}/assets/img/features.svg`, sprite);

const at = (n, k) => { const f = fit(n); return `<svg class="ic" viewBox="${f.box.join(' ')}" style="width:${(f.w * k).toFixed(2)}px;height:${(f.h * k).toFixed(2)}px;--k:${k}" aria-hidden="true" focusable="false"><use href="/assets/img/features.svg#${n}" width="72" height="72"/></svg>`; };
const item = (n) => `      <li class="item">
        <div class="pair">
          ${at(n, 1)}
          ${at(n, 0.8125)}
        </div>
        <p class="label">${ICONS[n].name}<span class="id">${n}</span></p>
      </li>`;

const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>Section 01 icons (dev)</title>
  <link rel="stylesheet" href="/assets/css/tokens.css">
  <style>
    body { margin: 0; background: var(--bg); color: var(--ink); font: 400 var(--t-body)/1.5 var(--font-sans); }
    main { padding: 56px var(--margin) 72px; }
    h1 { margin: 0 0 12px; font: 400 var(--t-h)/var(--lh-h) var(--font-display); letter-spacing: var(--track-h); }
    .note { margin: 0 0 48px; max-width: 62ch; color: var(--muted); font-size: var(--t-small); line-height: var(--lh-small); }
    .grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 56px 32px; }
    .item { display: grid; gap: 16px; align-content: start; }
    .pair { display: flex; align-items: center; gap: 24px; }
    .ic { display: block; flex: none; }
    .label { margin: 0; display: grid; gap: 2px; }
    .id { color: var(--muted); font-size: var(--t-small); line-height: var(--lh-small); }
    @media (max-width: 767px) {
      main { padding: 40px var(--margin) 56px; }
      .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px 20px; }
    }
  </style>
</head>
<body>
  <main>
    <h1>Section (01) icons</h1>
    <p class="note">Dev only, not linked from the site. The eight flat icons from /assets/img/features.svg on the page ground, each cropped to its ink and sized as on a desktop card (left) and a phone card (right).</p>
    <ul class="grid">
${names.map(item).join('\n')}
    </ul>
  </main>
</body>
</html>
`;
// The test page only with --page, so site/ never gains a dev folder by accident. Delete site/dev before deploying.
if (process.argv.includes('--page')) {
  fs.mkdirSync(`${SITE}/dev`, { recursive: true });
  fs.writeFileSync(`${SITE}/dev/icons.html`, page);
}
console.log('sprite', (sprite.length / 1024).toFixed(1) + ' KB;', process.argv.includes('--page') ? 'test page written to site/dev/icons.html' : 'no test page (add --page for one)');
