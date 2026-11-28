// Screenshots with Edge/Chrome through puppeteer-core.
// node scripts/shoot.mjs <url> <outDir> [--widths 1440,768,390] [--full] [--screens] [--wait 1500] [--reduce] [--name prefix]
//   --full     one full-page image per width (scrolls through first so reveals and lazy media fire)
//   --screens  one image per viewport-height screen, top to bottom
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const url = args[0];
const out = args[1] || 'shots';
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args[i + 1]; };
const flag = (k) => args.includes(`--${k}`);
const widths = opt('widths', '1440,768,390').split(',').map(Number);
const wait = Number(opt('wait', 1500));
const prefix = opt('name', 'shot');
const heights = { 1440: 900, 768: 1024, 390: 844 };

const browsers = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
];
const executablePath = browsers.find(existsSync);
if (!executablePath) throw new Error('No Edge or Chrome found');
mkdirSync(out, { recursive: true });

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--mute-audio'],
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const logs = [];
try {
  for (const w of widths) {
    const page = await browser.newPage();
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${w}] ${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => logs.push(`[${w}] pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (r.failure()?.errorText !== 'net::ERR_ABORTED') logs.push(`[${w}] failed: ${r.url()} ${r.failure()?.errorText}`); });
    page.on('response', (r) => { if (r.status() >= 400) logs.push(`[${w}] ${r.status()}: ${r.url()}`); });
    const h = heights[w] || Math.round(w * 0.625);
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 600, hasTouch: w < 600 });
    if (flag('reduce')) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
    await sleep(wait);
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    if (flag('screens')) {
      let i = 0;
      for (let y = 0; y < total; y += h) {
        await page.evaluate((yy) => window.scrollTo(0, yy), y);
        await sleep(900);
        await page.screenshot({ path: join(out, `${prefix}-${w}-${String(++i).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 72 });
      }
      console.log(`${w}: ${i} screens, page ${total}px`);
    } else if (flag('full')) {
      for (let y = 0; y < total; y += Math.round(h * 0.6)) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await sleep(160); }
      await page.evaluate(() => window.scrollTo(0, 0));
      await sleep(800);
      await page.screenshot({ path: join(out, `${prefix}-${w}-full.jpg`), type: 'jpeg', quality: 70, fullPage: true });
      console.log(`${w}: full page ${total}px`);
    } else {
      await page.screenshot({ path: join(out, `${prefix}-${w}.jpg`), type: 'jpeg', quality: 80 });
      console.log(`${w}: first screen`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
if (logs.length) console.log(logs.slice(0, 40).join('\n'));
