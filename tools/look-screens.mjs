/**
 * look-screens.mjs - writes public/js/look/screens-list.js, the list of the ready-made pictures behind the example screens, from the files in
 * public/concepts/_media/look-screens/. Run it after adding or taking away pictures:  node tools/look-screens.mjs
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const dir = `${root}concepts/_media/look-screens/`;
export function listScreens() {
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'stand-in').flatMap((d) => fs.readdirSync(dir + d.name).filter((f) => f.endsWith('.webp') && !f.endsWith('-s.webp')).map((f) => `${d.name}/${f.slice(0, -5)}`)).sort();
}
export const listFile = `${root}js/look/screens-list.js`;
export const listText = () => `/** screens-list.js - the pictures there are, by <art style>/<name>. Written by tools/look-screens.mjs: do not edit by hand. */\nexport const LIBRARY = ${JSON.stringify(listScreens(), null, 2).replace(/"/g, "'")};\n`;
if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) { fs.writeFileSync(listFile, listText()); console.log(`${listScreens().length} pictures listed`); }
