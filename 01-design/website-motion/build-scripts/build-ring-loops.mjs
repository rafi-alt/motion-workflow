// Loops for the opening's band (ring.js): site/media/work/<slug>/ring.mp4, muted, made from the film's own loop.mp4
// (build-media.mjs), so the same six seconds play on the band as in the film's tile further down. Each keeps its film's
// shape (the designer, 2026-11-10: "Follow the ratio of the original video"): nothing is cropped, and every loop has about the
// pixels of a 480 x 480 square (640 x 360 for a 16:9 film, 360 x 640 for a 9:16 one): a phone shows seven at once, a
// 1440 screen ten. A film without a loop.mp4 (lineup-teaser: its preview flashes) keeps its still on the band.
// Each film also gets its still (ring.jpg, below). Re-run safe: existing files are skipped; --force remakes them all.
//   node scripts/build-ring-loops.mjs [--force]
import { existsSync, statSync, readdirSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';

const run = promisify(execFile);
const FF = process.env.FFMPEG || 'C:/Program Files/Softdeluxe/Free Download Manager/ffmpeg.exe';
const root = '<code>/project-kite-website';
const force = process.argv.includes('--force');
// Width and height for a picture of `area` pixels in the source's own shape, each even (the encoder needs it).
const fit = (area, even) => {
  const r = (x) => (even ? `trunc(${x}/2)*2` : `trunc(${x})`);
  return `scale=${r(`sqrt(${area}*iw/ih)`)}:${r(`sqrt(${area}*ih/iw)`)}:flags=lanczos,setsar=1`;
};
// High profile at quality 55 (h264_mf's own scale, higher is better): about 1 MB for six seconds at 640 x 360, 30 fps.
// The first loops (Constrained Baseline, quality 40, 150-980 KB) broke into blocks in dark and busy frames, which a
// phone's screen shows up close (the designer, 2026-11-10: "there are artifacts on the video which are like block block");
// this is 2.5 to 4.5 dB nearer the source on its worst frames (PSNR, venue-reveal and the Concert trailer).
// The band shows a 16:9 loop at up to about 460px across on a 1440 screen.
const LOOP_AREA = 480 * 480;
const QUALITY = 55;
const HIGH = '100'; // H.264 High profile (this ffmpeg's h264_mf takes the number, not the name)

const work = join(root, 'site/media/work');
for (const slug of readdirSync(work).sort()) {
  const src = join(work, slug, 'loop.mp4');
  const out = join(work, slug, 'ring.mp4');
  if (!existsSync(src)) { console.log(`${slug}: no loop.mp4, the band keeps its still`); continue; }
  if (!force && existsSync(out) && statSync(out).size > 1000) continue;
  await run(FF, ['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-an',
    '-vf', `${fit(LOOP_AREA, true)},fps=30,format=yuv420p`,
    '-c:v', 'h264_mf', '-profile:v', HIGH, '-rate_control', 'quality', '-quality', String(QUALITY), '-movflags', '+faststart', out], { maxBuffer: 1 << 24 });
  console.log(`${slug}: ${Math.round(statSync(out).size / 1024)} KB`);
}

// The tile's still, the film's whole frame like its loop: ring.jpg, about 600 x 600 pixels' worth (800 x 450 for a
// 16:9 film), from the film's largest still. It shows until the loop plays, and stays under reduced motion and Pause
// motion (and for a film without a loop).
const STILL_AREA = 600 * 600;
for (const slug of readdirSync(work).sort()) {
  const src = ['poster-1920.jpg', 'poster.jpg'].map((f) => join(work, slug, f)).find((f) => existsSync(f));
  const out = join(work, slug, 'ring.jpg');
  if (!src) { console.log(`${slug}: no still`); continue; }
  if (!force && existsSync(out) && statSync(out).size > 1000) continue;
  await run(FF, ['-hide_banner', '-loglevel', 'error', '-y', '-i', src,
    '-vf', fit(STILL_AREA, false), '-frames:v', '1', '-q:v', '5', out], { maxBuffer: 1 << 24 });
  console.log(`${slug}: still ${Math.round(statSync(out).size / 1024)} KB`);
}
