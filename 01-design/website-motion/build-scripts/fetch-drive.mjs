// Downloads every video listed in drive-manifest.json from the public
// "the designer portfolio" Google Drive folder into _source/drive/<id>.mp4.
// Skips files that already exist with a non-trivial size. Two at a time.
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, '_source', 'drive');
mkdirSync(outDir, { recursive: true });
const manifest = JSON.parse(readFileSync(join(root, 'scripts', 'drive-manifest.json'), 'utf8'));

const queue = manifest.filter((v) => {
  const p = join(outDir, `${v.id}.mp4`);
  return !(existsSync(p) && statSync(p).size > 1_000_000);
});

function fetchOne(v) {
  return new Promise((resolve) => {
    const out = join(outDir, `${v.id}.mp4`);
    const url = `https://drive.usercontent.google.com/download?id=${v.id}&export=download&confirm=t`;
    const t0 = Date.now();
    const p = spawn('curl', ['-sSL', '--fail', '--retry', '3', '-o', out, url], { stdio: 'inherit' });
    p.on('close', (code) => {
      const size = existsSync(out) ? statSync(out).size : 0;
      console.log(`${code === 0 ? 'OK  ' : 'FAIL'} ${(size / 1e6).toFixed(1)}MB ${((Date.now() - t0) / 1000).toFixed(0)}s  ${v.name}`);
      resolve();
    });
  });
}

const workers = Array.from({ length: 2 }, async () => {
  while (queue.length) await fetchOne(queue.shift());
});
await Promise.all(workers);
console.log('DONE');
