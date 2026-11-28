// Prints the dot-radius layout of each signal SVG so the web dot field can mirror it.
import { readFileSync, readdirSync } from 'node:fs';
const base = '~/OneDrive/Downloads/Graphics/project-kite-dp-signals';
for (const s of ['spotlight','reach','live','trending','verified','10x-upscale']) {
  const f = readdirSync(`${base}/${s}/svg`).find(n => n.includes('wasabi-on-plum'));
  const svg = readFileSync(`${base}/${s}/svg/${f}`, 'utf8');
  const dots = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"\/>/g)].map(m => [+m[1], +m[2], +m[3]]);
  const radii = {}; dots.forEach(d => radii[d[2]] = (radii[d[2]]||0)+1);
  console.log(`\n== ${s} (${f}) dots=${dots.length} radii=${JSON.stringify(radii)}`);
  // rows summary: y -> list of x ranges where r > 1.5
  const rows = {};
  dots.forEach(([x,y,r]) => { if (r > 1.5) (rows[y] ||= []).push(`${x}:${r}`); });
  for (const y of Object.keys(rows).map(Number).sort((a,b)=>a-b)) console.log(`  y=${y} n=${rows[y].length} ${rows[y][0]} .. ${rows[y][rows[y].length-1]}`);
  // non-circle extras
  const extras = svg.replace(/<circle[^>]*\/>/g,'').replace(/<g transform="translate\(220[\s\S]*?<\/g>/,'[LOGO]');
  console.log('  extras:', extras.slice(0, 900).replace(/\s+/g,' '));
}
