// Turns the client logo files in _source/logos into one-colour PNGs in site/media/logos, in the page's ink:
// <slug>.png in bone (#EEE6E2), which sits on the plum band and on the night ground.
//   keep: 'dark'  -> keep only pixels darker than t (outline art, e.g. Indie Fest's black strokes)
//   keep: 'light' -> keep only pixels lighter than t (white lettering inside a glow, a knocked-out icon)
// Needs the project root served at http://127.0.0.1:8123 (npx http-server . -p 8123).
// Run: node scripts/prep-logos.mjs   Prints slug, size, aspect ratio and ink share for content/brands.json.
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const base = 'http://127.0.0.1:8123/';
const SPEC = [
  { slug: 'agency-communications', src: '_source/logos/agency-communications/agency logo (from outro).png' },
  { slug: 'rock-and-rhythm', src: '_source/logos/rock-n-rhythm/ROCK AND RHYTHM (vector).svg', draw: [1700, 704] },
  { slug: 'indie-fest', src: '_source/logos/indie-fest/indie-fest.png', keep: 'dark', t: 70 },
  { slug: 'pickaxe', src: '_source/logos/pickaxe/Frame 19.png' },
  { slug: 'health-health', src: '_source/logos/health-health/Health Health_Final Logo 4.png' },
  { slug: 'supportkori', src: '_source/logos/supportkori/logo.png' },
  { slug: 'third-factor', src: '_source/logos/third-factor/third-factor-logo-rgb-png/Third-Factor_logo_rgb_black@4x.png' },
  { slug: 'acme', src: '_source/logos/acme/k5.png' },
  { slug: 'moonapp', src: '_source/logos/moonapp/text-logo.png', keep: 'light', t: 232 },
  { slug: 'mexcafe', src: '_source/logos/nexcafe/M mark.png' },
  { slug: 'oor', src: '_source/logos/ooor3d/OOR-original.png' },
  { slug: 'vedron', src: '_source/logos/vedron/v-icon.svg', draw: [512, 512], keep: 'light', t: 128 },
  // Added 2026-11-08 from the user's files. Death Corp Piggies drops its soft dark shadow (keep the lit clay only);
  // Vintage Bake Cafe keeps its whole two-tone silhouette, which reads better in one colour than either tone alone.
  { slug: 'este-medical-group', src: '_source/logos/este-medical-group/este-medical-group.png' },
  { slug: 'gmi-institute', src: '_source/logos/gmi-institute/gmi-institute.png' },
  { slug: 'death-corp-piggies', src: '_source/logos/death-corp-piggies/death-corp-piggies.png', keep: 'light', t: 60 },
  { slug: 'fakir-apparels', src: '_source/logos/fakir-apparels/fakir-apparels.png' },
  { slug: 'vintage-bake-cafe', src: '_source/logos/vintage-bake-cafe/vintage-bake-cafe.png' },
];
const only = process.argv[2] ? new RegExp(process.argv[2]) : null;

const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const browser = await puppeteer.launch({ executablePath: exe, headless: true });
const out = join(root, 'site/media/logos');
mkdirSync(out, { recursive: true });
try {
  const page = await browser.newPage();
  await page.goto(base, { waitUntil: 'load' });
  for (const s of SPEC) {
    if (only && !only.test(s.slug)) continue;
    const r = await page.evaluate(async (s, url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const [nw, nh] = s.draw || [img.naturalWidth, img.naturalHeight];
      const k0 = Math.min(1, 2400 / nw);
      const cw = Math.round(nw * k0), ch = Math.round(nh * k0);
      const c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, cw, ch);
      const d = ctx.getImageData(0, 0, cw, ch);
      const p = d.data;
      let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        const i = (y * cw + x) * 4;
        let a = p[i + 3];
        if (s.keep && a) {
          // Un-premultiply is unnecessary: getImageData returns straight colour.
          const lum = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
          if (s.keep === 'dark') a = lum < s.t ? a : 0;
          else if (s.keep === 'light') a = lum > s.t ? a : 0;
        }
        p[i] = p[i + 1] = p[i + 2] = 0;
        p[i + 3] = a;
        if (a > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      ctx.putImageData(d, 0, 0);
      const tw = x1 - x0 + 1, th = y1 - y0 + 1;
      const k = Math.min(1, 240 / th, 1400 / tw);
      const ow = Math.max(1, Math.round(tw * k)), oh = Math.max(1, Math.round(th * k));
      const o = document.createElement('canvas');
      o.width = ow; o.height = oh;
      const octx = o.getContext('2d');
      octx.imageSmoothingQuality = 'high';
      octx.drawImage(c, x0, y0, tw, th, 0, 0, ow, oh);
      // Paint the shape in the ink: keep the alpha, replace the colour.
      octx.globalCompositeOperation = 'source-in';
      octx.fillStyle = '#EEE6E2';
      octx.fillRect(0, 0, ow, oh);
      // The share of the box that is ink, for the optical size in build-cue.mjs (logoMask).
      const od = octx.getImageData(0, 0, ow, oh).data;
      let a = 0;
      for (let i = 3; i < od.length; i += 4) a += od[i];
      return { data: o.toDataURL('image/png'), w: ow, h: oh, ink: a / 255 / (ow * oh) };
    }, s, base + encodeURI(s.src));
    writeFileSync(join(out, `${s.slug}.png`), Buffer.from(r.data.split(',')[1], 'base64'));
    console.log(JSON.stringify({ slug: s.slug, logo: `media/logos/${s.slug}.png`, w: r.w, h: r.h, ar: +(r.w / r.h).toFixed(3), ink: +r.ink.toFixed(3) }));
  }
} finally {
  await browser.close();
}
