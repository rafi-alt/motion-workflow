// Derived media for the page, cut from the Drive sources using the timestamps in _source/analysis.json:
//   site/media/work/<slug>/poster.jpg      1280px wide still (poster_time); poster-1920.jpg too for POSTER_1920 films
//   site/media/work/<slug>/poster-640.jpg  640px wide still
//   site/media/work/<slug>/poster-{640,960,1920}.webp, poster.webp (1280)  WebP of the same still
//   site/media/work/<slug>/loop.mp4        6s muted preview from preview_start (skipped for flashing films)
//   site/media/hero/montage.mp4            16s square reel for the hero circle, one 3.4s turn per client (+ montage-720.mp4, posters)
// Re-run safe: existing outputs are skipped. Pass --force to rebuild everything, --montage-only to skip the per-film stills and loops.
import { readFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';
import sharp from 'sharp';
import { SLUGS } from './slugs.mjs';

const run = promisify(execFile);
const FF = process.env.FFMPEG || 'C:/Program Files/Softdeluxe/Free Download Manager/ffmpeg.exe';
const root = '<code>/project-kite-website';
const force = process.argv.includes('--force');
const montageOnly = process.argv.includes('--montage-only');
const probe = JSON.parse(readFileSync(join(root, '_source/probe.json'), 'utf8'));
const analysis = JSON.parse(readFileSync(join(root, '_source/analysis.json'), 'utf8'));
const byId = Object.fromEntries(analysis.map((a) => [a.id, a]));

// Films whose preview window cannot avoid flashing (WCAG 2.3.1): poster only, no autoplay loop.
const NO_LOOP = new Set(['lineup-teaser']);
// Per-film overrides where the analysis window needs a nudge.
// founder-film: the analysis picked the pricing-tool insert; the film is a person talking to camera,
// so the loop takes 1.5-7.5s (speaker, "NO TEAM", the 2,500-mile map) and the poster his name super at 8.5s.
// founder-video and brand-showreel (the designer, 2026-11-09: the client films read as software): the Third Factor film's
// app screens start at 5s, so its poster is the CEO with his name super at 1.0s and its loop the first 4.4s (him
// talking, then the event photos); The Wider Collective's reel showed a Google page at 7.58s, so its poster is the
// Mana Bay swimmer at 29.0s (a shot from 28.63 to 29.37s) and its loop 27.6-33.0s (Mana Bay, then its billboards,
// ending before the transition at 34s). The Third Factor film cuts to the app at 5.17s; its loop ends at 4.7s.
const LOOP_START = { 'health-health': 44.6, 'founder-film': 1.5, 'founder-video': 0.3, 'brand-showreel': 27.6 };
// este-ovc: 21.0s, the couple walking into reception under the este logo, just before the cut at 21.17s. It closes the
// home page's scatter, so it shows an arrival rather than a patient's worry (4s was the "Uneven Nose Shape" callout).
const POSTER_TIME = { 'founder-film': 8.5, 'este-ovc': 21, 'founder-video': 1.0, 'brand-showreel': 29.0 };
// Films shown wider than 700px (the scatter's closing tile is 869px at 1440), so a 2x screen needs a 1920px still.
const POSTER_1920 = new Set(['este-ovc', 'founder-video']);
// este-ovc: the loop stops at 21.12s, just before the cut to reception at 21.17s, so it never ends on a flash of a new shot.
const LOOP_LEN = { 'este-ovc': 5.6, 'founder-video': 4.4, 'brand-showreel': 5.4 };

const even = (n) => Math.max(2, Math.round(n / 2) * 2);
const src = (v) => join(root, '_source/drive', `${v.id}.mp4`);
const has = (p) => !force && existsSync(p) && statSync(p).size > 1000;
const ff = (args) => run(FF, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { maxBuffer: 1 << 24 });

async function stills(v, a, dir, slug) {
  const t = String(POSTER_TIME[slug] ?? a.poster_time ?? 2);
  const ladder = [[1280, 'poster.jpg', 3], [640, 'poster-640.jpg', 4]];
  if (POSTER_1920.has(slug) && v.w >= 1920) ladder.unshift([1920, 'poster-1920.jpg', 3]);
  for (const [w, name, q] of ladder) {
    const out = join(dir, name);
    if (has(out)) continue;
    await ff(['-ss', t, '-i', src(v), '-frames:v', '1', '-vf', `scale='min(${w},iw)':-2:flags=lanczos`, '-q:v', String(q), out]);
  }
  // A WebP beside each rung the page offers (pic() in build-cue.mjs), made from the largest still, never upscaled.
  const big = join(dir, ladder[0][1]);
  const bigW = (await sharp(big).metadata()).width;
  for (const [w, name] of [[640, 'poster-640.webp'], [960, 'poster-960.webp'], [1280, 'poster.webp'], [1920, 'poster-1920.webp']]) {
    const out = join(dir, name);
    if (w > bigW || has(out)) continue;
    await sharp(big).resize({ width: w }).webp({ quality: 80, effort: 5 }).toFile(out);
  }
}

async function loop(v, a, dir, slug) {
  const out = join(dir, 'loop.mp4');
  if (NO_LOOP.has(slug) || has(out)) return;
  const start = LOOP_START[slug] ?? a.preview_start ?? 1;
  const dur = LOOP_LEN[slug] ?? Math.min(6, Math.max(2, v.secs - start - 0.1));
  const portrait = v.h > v.w;
  const s = Math.min(1, (portrait ? 720 : 1280) / v.w, (portrait ? 1280 : 720) / v.h);
  const [w, h] = [even(v.w * s), even(v.h * s)];
  await ff(['-ss', String(start), '-t', dur.toFixed(2), '-i', src(v), '-an',
    '-vf', `fps=30,scale=${w}:${h}:flags=lanczos,format=yuv420p`,
    '-c:v', 'h264_mf', '-rate_control', 'u_vbr', '-b:v', '2200k', '-g', '60', '-movflags', '+faststart', out]);
}

// Hero montage. The headline names one client at a time in step with the reel ("We make [Pickaxe] fly"), so each
// client gets one 3.4s turn of its own film, then the circle rests empty for 2.4s while the headline says "your brand".
// The page swaps the name at 3.4, 6.8, 10.2 and 13.6s, so frame counts are exact: 4 x 102 + 72 = 480 frames at 30fps.
const MONTAGE = ['pickaxe', 'indie-fest-billboard', 'founder-video', 'supportkori'];
// Where each turn comes from: a start time in seconds (102 straight frames), or [start, frames, filter?] parts adding up
// to 102; a part's filter runs on the source frames before they are scaled and cropped.
const MONTAGE_FROM = {
  // End card: "Pickaxe" rises beside the pick, then its line; the lockup has settled by 1.7s (the poster frame) and holds.
  pickaxe: 39.245,
  // The INDIE FEST logo slams in over the palace and holds (the sponsor wall starts at 8.4s). A centre crop cuts the "I"
  // and puts the FORCE mark at the top right on the circle's edge, so the turn uses a 2024px square of the 4096x2144
  // frame (a 6% zoom): at 1080 the lockup clears the circle's edge by about 8px and the FORCE letters sit 19px outside.
  'indie-fest-billboard': [[4.39, 102, 'crop=2024:2024:232:116']],
  // Dane Jensen on camera until the 2.0s wipe, then the third factor mark; its end card leaves a 6px blue band along the
  // top edge, which the circle shows as a sliver at 12 o'clock, so that part loses 6px top and bottom (a 1% zoom).
  'founder-video': [[0, 60], [20.52, 42, 'crop=iw:ih-12:0:6']],
  supportkori: 6.86, // the smile draws and the wordmark lands, then the app (busy boss, the calendar)
};
const FPS = 30;
const CLIP_FRAMES = 102;
const REST_FRAMES = 72;
const REST = '0x351e28'; // the empty beat: the plum disc (the page's --surface) while the headline says "your brand"
// Constant quality, not a bitrate: this ffmpeg (4.3.1) passes none of -g, -maxrate, -bufsize to h264_mf, which then
// puts a keyframe every 30 frames at 1080 (60 at 720), and its cbr and u_vbr modes at 3000k still burst to 10-15 Mbps
// on Indie Fest's slow push over halftone. Quality 46 / 38 hold the busiest second under 2.8 / 1 Mbps; 45 at 1080
// leaves Pickaxe's dark ground in squares two levels apart, which show on a dark screen and in the poster.
// -g 60 stays for builds that honour it; keyframes are forced on each cut so every turn starts on a clean frame.
const MONTAGE_ENC = [[1080, 46, 'montage.mp4'], [720, 38, 'montage-720.mp4']];

async function montage() {
  const dir = join(root, 'site/media/hero');
  mkdirSync(dir, { recursive: true });
  const bySlug = Object.fromEntries(probe.map((v) => [SLUGS[v.id], v]));
  const cuts = MONTAGE.map((_, k) => ((k + 1) * CLIP_FRAMES / FPS).toFixed(1)).join(',');
  for (const [size, quality, name] of MONTAGE_ENC) {
    const out = join(dir, name);
    if (has(out)) continue;
    const inputs = [];
    const chains = [];
    for (const slug of MONTAGE) {
      const from = MONTAGE_FROM[slug];
      const parts = Array.isArray(from) ? from : [[from, CLIP_FRAMES]];
      if (parts.reduce((n, [, f]) => n + f, 0) !== CLIP_FRAMES) throw new Error(`${slug}: parts must add up to ${CLIP_FRAMES} frames`);
      for (const [t, frames, pre] of parts) {
        const k = chains.length;
        inputs.push('-ss', String(t), '-t', (frames / FPS + 0.5).toFixed(2), '-i', src(bySlug[slug]));
        chains.push(`[${k}:v]${pre ? `${pre},` : ''}fps=${FPS},trim=end_frame=${frames},setpts=PTS-STARTPTS,`
          + `scale=${size}:${size}:force_original_aspect_ratio=increase:flags=lanczos,`
          + `crop=${size}:${size}:(iw-${size})/2:(ih-${size})/2,setsar=1,format=yuv420p[v${k}]`);
      }
    }
    // Browsers decode this untagged HD stream with the BT.709 matrix (checked in Edge), so the rest beat is converted
    // with it too and lands on REST instead of two or three levels off.
    chains.push(`color=c=${REST}:s=${size}x${size}:r=${FPS},format=gbrp,scale=out_color_matrix=bt709:out_range=tv,`
      + `trim=end_frame=${REST_FRAMES},setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v${chains.length}]`);
    const filter = `${chains.join(';')};${chains.map((_, k) => `[v${k}]`).join('')}concat=n=${chains.length}:v=1:a=0[out]`;
    await ff([...inputs, '-filter_complex', filter, '-map', '[out]', '-an',
      '-c:v', 'h264_mf', '-rate_control', 'quality', '-quality', String(quality), '-g', '60',
      '-force_key_frames', cuts, '-movflags', '+faststart', out]);
  }
  for (const [w, name] of [[1080, 'montage-poster.jpg'], [720, 'montage-poster-720.jpg']]) {
    const out = join(dir, name);
    if (has(out)) continue;
    await ff(['-ss', '1.7', '-i', join(dir, 'montage.mp4'), '-frames:v', '1', '-vf', `scale=${w}:${w}:flags=lanczos`, '-q:v', '3', out]);
  }
  console.log('hero montage done');
}

const queue = montageOnly ? [] : [...probe];
let failed = 0;
await Promise.all(Array.from({ length: 3 }, async () => {
  while (queue.length) {
    const v = queue.shift();
    const slug = SLUGS[v.id];
    const a = byId[v.id];
    const dir = join(root, 'site/media/work', slug);
    mkdirSync(dir, { recursive: true });
    try {
      await stills(v, a, dir, slug);
      await loop(v, a, dir, slug);
      console.log('ok', slug);
    } catch (e) { failed++; console.log('FAIL', slug, String(e.stderr || e.message).slice(0, 300)); }
  }
}));
try { await montage(); } catch (e) { failed++; console.log('FAIL montage', String(e.stderr || e.message).slice(0, 400)); }
console.log(failed ? `DONE with ${failed} failures` : 'DONE');
