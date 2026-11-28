// The photo tiles for the ring in Selected work: node scripts/build-orb.mjs [masters folder]   (npm run orb)
// Reads the 3000x3750 masters (default _source/orb/masters) in the order content/home.json showcase.orb.photos
// lists them and writes site/media/orb/photo-NN-{480,960,1600}.webp: 480 and 960 for the ring, 960 and 1600 for the
// large view. The names carry no brand, so the brand stays off the site until the designer says it may appear.
// The masters are never changed. Uses sharp, which comes in with wrangler (wrangler > miniflare > sharp).
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2] || join(root, '_source/orb/masters');
const out = join(root, 'site/media/orb');
const { photos } = JSON.parse(readFileSync(join(root, 'content/home.json'), 'utf8')).showcase.orb;
const SIZES = [[480, 74], [960, 78], [1600, 82]]; // width, webp quality

const missing = photos.filter((p) => !existsSync(join(src, p.file)));
if (missing.length) {
  console.error(`Missing in ${src}:\n  ${missing.map((p) => p.file).join('\n  ')}`);
  process.exit(1);
}
mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) if (/^photo-\d+-\d+\.webp$/.test(f)) rmSync(join(out, f)); // a shorter list leaves no strays

let bytes = 0;
for (const [i, p] of photos.entries()) {
  const n = String(i + 1).padStart(2, '0');
  for (const [w, q] of SIZES) {
    const file = join(out, `photo-${n}-${w}.webp`);
    await sharp(join(src, p.file)).resize({ width: w }).webp({ quality: q, effort: 5 }).toFile(file);
    bytes += statSync(file).size;
  }
}
console.log(`orb: ${photos.length} photos, ${photos.length * SIZES.length} files, ${(bytes / 1e6).toFixed(1)} MB in site/media/orb`);
