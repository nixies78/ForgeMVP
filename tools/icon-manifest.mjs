/**
 * Writes public/concepts/_media/randomiser/icons.json: the list of reel icons that have all three colour masks, and a short
 * hash of the mask files. The Randomiser reads this one file instead of asking the server about each icon (68 requests),
 * and puts the hash on each mask address (?v=) so the browser can keep the masks for a year.
 * Run after adding or changing icons:  node tools/icon-manifest.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public/concepts/_media/randomiser');

export function buildManifest(dir = root) {
  const files = [];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : files.push(path.join(d, e.name))));
  walk(dir);
  const rel = (f) => path.relative(dir, f).split(path.sep).join('/');
  const names = new Set(files.map(rel));
  const icons = [...names].filter((n) => /\.mask-main\.webp$/.test(n)).map((n) => n.replace(/\.mask-main\.webp$/, ''))
    .filter((base) => ['dark', 'main', 'light'].every((r) => names.has(`${base}.mask-${r}.webp`))).sort();
  const h = crypto.createHash('sha1');
  for (const base of icons) for (const r of ['dark', 'main', 'light']) h.update(fs.readFileSync(path.join(dir, `${base}.mask-${r}.webp`)));
  return { v: h.digest('hex').slice(0, 10), icons };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const m = buildManifest();
  fs.writeFileSync(path.join(root, 'icons.json'), JSON.stringify(m) + '\n');
  console.log(`icons.json: ${m.icons.length} icons, v=${m.v}`);
}
