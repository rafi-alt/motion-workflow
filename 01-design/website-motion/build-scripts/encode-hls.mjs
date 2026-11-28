// Encodes every source video into an HLS ladder (1080 + 540) for in-page playback.
// Output: site/media/work/<slug>/hls/master.m3u8 (+ 1080/ and 540/ renditions).
// Uses the Windows Media Foundation H.264 encoder bundled with the local ffmpeg build.
// Skips a video when its master.m3u8 already exists. Two encodes at a time.
import { readFileSync, mkdirSync, existsSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { SLUGS } from './slugs.mjs';

const run = promisify(execFile);
const FF = process.env.FFMPEG || 'C:/Program Files/Softdeluxe/Free Download Manager/ffmpeg.exe';
const root = '<code>/project-kite-website';
const probe = JSON.parse(readFileSync(join(root, '_source/probe.json'), 'utf8'));
const only = process.argv.slice(2);

const even = (n) => Math.max(2, Math.round(n / 2) * 2);
function fit(w, h, long, short) {
  const portrait = h > w;
  const maxW = portrait ? short : long;
  const maxH = portrait ? long : short;
  const s = Math.min(1, maxW / w, maxH / h);
  return [even(w * s), even(h * s)];
}

const RUNGS = [
  { name: '1080', long: 1920, short: 1080, vb: '5M', ab: '128k', bw: 5_600_000 },
  { name: '540', long: 960, short: 540, vb: '1400k', ab: '96k', bw: 1_600_000 },
];

async function encode(v) {
  const slug = SLUGS[v.id];
  const out = join(root, 'site/media/work', slug, 'hls');
  if (existsSync(join(out, 'master.m3u8'))) return;
  const fpsOut = v.fps > 30.5 ? 30 : v.fps;
  const gop = Math.round(fpsOut * 2);
  const lines = ['#EXTM3U', '#EXT-X-VERSION:3', '#EXT-X-INDEPENDENT-SEGMENTS'];
  for (const r of RUNGS) {
    const [w, h] = fit(v.w, v.h, r.long, r.short);
    const dir = join(out, r.name);
    mkdirSync(dir, { recursive: true });
    const vf = [v.fps > 30.5 ? 'fps=30' : null, `scale=${w}:${h}:flags=lanczos`, 'format=yuv420p'].filter(Boolean).join(',');
    const audio = v.audio ? ['-c:a', 'aac', '-b:a', r.ab, '-ac', '2', '-ar', '48000'] : ['-an'];
    const t0 = Date.now();
    await run(FF, ['-hide_banner', '-loglevel', 'error', '-y', '-i', join(root, '_source/drive', `${v.id}.mp4`),
      '-map', '0:v:0', ...(v.audio ? ['-map', '0:a:0'] : []),
      '-vf', vf, '-c:v', 'h264_mf', '-rate_control', 'u_vbr', '-b:v', r.vb, '-g', String(gop),
      ...audio,
      '-f', 'hls', '-hls_time', '4', '-hls_playlist_type', 'vod', '-hls_segment_filename', join(dir, 's%03d.ts'),
      join(dir, 'index.m3u8')], { maxBuffer: 1 << 24 });
    const bytes = readdirSync(dir).reduce((a, f) => a + statSync(join(dir, f)).size, 0);
    const avg = Math.round((bytes * 8) / v.secs);
    lines.push(`#EXT-X-STREAM-INF:BANDWIDTH=${Math.max(r.bw, Math.round(avg * 1.25))},AVERAGE-BANDWIDTH=${avg},RESOLUTION=${w}x${h}${v.audio ? '' : ''}`);
    lines.push(`${r.name}/index.m3u8`);
    console.log(`${slug} ${r.name} ${w}x${h} ${(bytes / 1e6).toFixed(1)}MB ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  writeFileSync(join(out, 'master.m3u8'), lines.join('\n') + '\n');
}

const queue = probe.filter((v) => !only.length || only.includes(SLUGS[v.id]));
let failed = 0;
await Promise.all(Array.from({ length: 2 }, async () => {
  while (queue.length) {
    const v = queue.shift();
    try { await encode(v); } catch (e) { failed++; console.log('FAIL', SLUGS[v.id], String(e.stderr || e.message).slice(0, 400)); }
  }
}));
console.log(failed ? `DONE with ${failed} failures` : 'DONE');
