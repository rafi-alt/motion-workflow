// Builds a 5x4 contact sheet per video: frame k sits at t = (k + 0.5) * duration / 20.
// Output: _source/sheets/<id>.jpg plus _source/sheets/<id>.json with the timestamps.
import { readFileSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';

const run = promisify(execFile);
const FF = 'C:/Program Files/Softdeluxe/Free Download Manager/ffmpeg.exe';
const root = '<code>/project-kite-website';
const probe = JSON.parse(readFileSync(join(root, '_source/probe.json'), 'utf8'));
const sheetDir = join(root, '_source/sheets');
mkdirSync(sheetDir, { recursive: true });

const N = 20;
async function sheet(v) {
  const out = join(sheetDir, `${v.id}.jpg`);
  if (existsSync(out)) return;
  const tmp = join(root, '_source/frames', v.id);
  mkdirSync(tmp, { recursive: true });
  const times = Array.from({ length: N }, (_, k) => +(((k + 0.5) * v.secs) / N).toFixed(2));
  for (let k = 0; k < N; k++) {
    await run(FF, ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(times[k]), '-i', join(root, '_source/drive', `${v.id}.mp4`),
      '-frames:v', '1', '-vf', 'scale=480:270:force_original_aspect_ratio=decrease,pad=480:270:(ow-iw)/2:(oh-ih)/2:color=0x351E28',
      '-q:v', '3', join(tmp, `f_${String(k).padStart(2, '0')}.jpg`)]);
  }
  await run(FF, ['-hide_banner', '-loglevel', 'error', '-y', '-framerate', '1', '-i', join(tmp, 'f_%02d.jpg'),
    '-vf', 'tile=5x4:padding=4:color=0xFFFFFF', '-frames:v', '1', '-q:v', '3', out]);
  writeFileSync(join(sheetDir, `${v.id}.json`), JSON.stringify({ id: v.id, name: v.name, secs: v.secs, times }, null, 1));
  rmSync(tmp, { recursive: true, force: true });
  console.log('sheet', v.name);
}

const queue = [...probe];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await sheet(queue.shift()); }));
console.log('DONE');
