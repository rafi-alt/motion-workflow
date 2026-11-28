// The showreel beside the services list in "What we do": eight turns of 1.7 to 2.6 seconds from films on the page, cut
// from the Drive sources in _source/drive/ and laid end to end at 16:9. The turns differ in length (motion review,
// 2026-11-09): a shot that builds keeps 2.6s, one that only needs to be seen goes sooner, so the reel never ticks at one
// speed. Nothing on the page waits on a cut. Each film keeps its own picture: a 16:9 film is only
// scaled; a wider or narrower one is scaled to cover 16:9 and centred, and only where the trimmed edges hold no words
// or interface (the 4:3 venue aerial loses sky and crowd; the 1.25:1 Mirabai teaser 15% at top and bottom, sky and the
// foot of the containers; the 1.91:1 key visual and Indie Fest billboard 3.5% at each side, navy, globe ring, palace
// and boombox).
//   site/media/hero/showreel.mp4        1280x720, for wide screens
//   site/media/hero/showreel-540.mp4    960x540, for phones and Save-Data
//   site/media/hero/showreel-poster.jpg (and -540) the first frame, so playback starts without a jump
// node scripts/build-showreel.mjs. Needs the ffmpeg build named below (or FFMPEG=...).
import { readFileSync, existsSync, statSync, renameSync, rmSync, mkdirSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join, dirname, parse } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SLUGS } from './slugs.mjs';

const run = promisify(execFile);
const FF = process.env.FFMPEG || 'C:/Program Files/Softdeluxe/Free Download Manager/ffmpeg.exe';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const probe = Object.values(JSON.parse(readFileSync(join(root, '_source/probe.json'), 'utf8')));
const bySlug = Object.fromEntries(probe.map((p) => [SLUGS[p.id], p]));
const FPS = 30;
const TURN = 78; // frames: 2.6s, the longest turn and the one a turn gets when only its start is given

// [film, start in seconds] for a 2.6s turn, or [film, [[start, frames], ...]] for a turn of its own length or of parts.
// Chosen from stills at the start, middle and end of each window, and from the films' brightness every 0.2s: no title
// cards, no cut to black, no flashing, no held films. At most one turn is SaaS or product work (the designer, 2026-11-09: the
// reel read as a SaaS motion studio). It opens on the bright market square, and the four festival turns alternate with
// the other four, across the loop too.
const TURNS = [
  ['animation', 2.3], // the market square, the camera moving through the crowd
  // The painted globe with its city and arena, a helicopter flying in, then the guitarist leaps in from the left behind
  // a light streak (3.8-4.2s, mean brightness 76 of 255 at most: a streak, not a flash) and lands on the globe.
  ['kv-reveal', 2.8],
  // Dane Jensen on camera as "Since 1991" and his name build in, then photos of Third Factor's events fly in round him;
  // it ends before logos slide in at the wall's right edge (3.2s). Not from 5.3s: there the split screen fills with the
  // PJ app, which reads as product work.
  ['founder-video', 0.5],
  ['miirabai-vfx', [[8.6, 51]]], // a blue cartoon dances on a shipping container, a pink one bobs by the trees
  // One creator, then four gather and spread round the post card with their comments and a heart. It ends at 15.76s,
  // before the film's next beats, a phone outline at 15.9s and the "Online Course, Purchased!" card at 16.5s, which
  // read as an app.
  ['supportkori', [[13.625, 64]]],
  ['indie-fest-billboard', [[4.3, 63]]], // the INDIE FEST logo builds in over the palace and holds
  // rivertel's 2024 recap: the year's photos as a spinning cube, ending on its rivertel face. It starts at 10.533s,
  // after the cube's photo captioned "Free eSIMs distribution during BD July crisis" has turned away (8.2-10.5s;
  // work.json asks the designer to confirm it).
  ['brand-reel-3', [[10.533, 61]]],
  // The empty lot and the stage lights, then the fire. The film's full-white flash at 12.0s (mean brightness 230 of
  // 255) is skipped by the cut between the two parts; the fire ends at 13.5s, before the zoom blur and its words.
  ['venue-reveal', [[10.5, 42], [12.3, 36]]],
];
const OUT = [[1280, 720, 'showreel.mp4', 'showreel-poster.jpg', 40], [960, 540, 'showreel-540.mp4', 'showreel-poster-540.jpg', 34]];
const BT601 = ['-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=6'];
const ff = (a) => run(FF, ['-hide_banner', '-loglevel', 'error', '-y', ...a], { maxBuffer: 1 << 24 });

// Writes through <name>.tmp<ext>, then replaces the target (a file being served steps aside first; see build-media).
async function produce(out, make) {
  const { dir, name, ext } = parse(out);
  const tmp = join(dir, `${name}.tmp${ext}`);
  const old = join(dir, `${name}.old${ext}`);
  try {
    await make(tmp);
    if (!existsSync(tmp) || statSync(tmp).size < 100) throw new Error(`${tmp} was not written`);
    try { renameSync(tmp, out); } catch (e) {
      if (!['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      if (existsSync(old)) rmSync(old);
      renameSync(out, old); renameSync(tmp, out);
      try { rmSync(old); } catch { console.log(`note: ${old} is still open; delete it later`); }
    }
  } finally { if (existsSync(tmp)) rmSync(tmp); }
}

const dir = join(root, 'site/media/hero');
mkdirSync(dir, { recursive: true });
const partsOf = (from) => (Array.isArray(from) ? from : [[from, TURN]]);
const lengths = TURNS.map(([, from]) => partsOf(from).reduce((n, [, k]) => n + k, 0));
const total = lengths.reduce((a, b) => a + b, 0);
let at = 0;
const cuts = lengths.slice(0, -1).map((k) => ((at += k) / FPS).toFixed(3)).join(',');
for (const [w, h, name, poster, quality] of OUT) {
  const inputs = [];
  const chains = [];
  for (const [slug, from] of TURNS) {
    const v = bySlug[slug];
    if (!v) throw new Error(`no source for ${slug}`);
    for (const [t, k] of partsOf(from)) {
      const i = chains.length;
      inputs.push('-ss', String(t), '-t', (k / FPS + 0.5).toFixed(2), '-i', join(root, '_source/drive', `${v.id}.mp4`));
      chains.push(`[${i}:v]fps=${FPS},trim=end_frame=${k},setpts=PTS-STARTPTS,`
        + `scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h},setsar=1,format=yuv420p[v${i}]`);
    }
  }
  const filter = `${chains.join(';')};${chains.map((_, i) => `[v${i}]`).join('')}concat=n=${chains.length}:v=1:a=0[out]`;
  const out = join(dir, name);
  await produce(out, (tmp) => ff([...inputs, '-filter_complex', filter, '-map', '[out]', '-an',
    '-c:v', 'h264_mf', '-rate_control', 'quality', '-quality', String(quality), '-g', '60',
    '-force_key_frames', cuts, ...BT601, '-movflags', '+faststart', tmp]));
  await produce(join(dir, poster), (tmp) => ff(['-i', out, '-frames:v', '1', '-q:v', '3', tmp]));
  console.log(`${name}: ${w}x${h}, ${(statSync(out).size / 1048576).toFixed(2)} MB`);
}
console.log(`showreel: ${TURNS.length} turns, cuts at ${cuts}s, ${(total / FPS).toFixed(2)}s long`);
