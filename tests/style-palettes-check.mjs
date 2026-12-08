// Checks public/data/library/style-palettes.json against the palette rules.
// Plain node, no dependencies:  node tests/style-palettes-check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.join(here, '..', 'public', 'data', 'library', 'style-palettes.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const palettes = data.palettes || [];
const fails = [];
const fail = (m) => fails.push(m);

const ROLES = ['main', 'secondary', 'accent', 'background', 'panel', 'text', 'warning', 'success'];
const GENERIC = ['simple', 'monochrome', 'high-contrast', 'pastel', 'dark-mode', 'colour-blind'];
const NAMED = ['bright-toy', 'warm-sunset', 'cold-clean', 'muted-earth', 'dark-one-glow', 'mono-one', 'neon-black'];
const TONES = ['fast-and-testing', 'funny-and-wild', 'dark-and-tense', 'calm-and-friendly', 'big-and-curious'];
const SETTINGS = ['modern-day', 'nature', 'arenas', 'fantasy', 'sci-fi', 'spooky', 'history', 'industrial', 'toy-sized'];
const HEX = /^#[0-9A-F]{6}$/;

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (h) => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const lstar = (h) => { const y = lum(h); return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (24389 / 27) * y; };
const hue = (h) => {
  const [r, g, b] = rgb(h); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d === 0) return 0;
  let x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (x * 60 + 360) % 360;
};
const hueGap = (a, b) => { const d = Math.abs(hue(a) - hue(b)); return Math.min(d, 360 - d); };

if (palettes.length < 46) fail(`need at least 46 palettes, have ${palettes.length}`);
const ids = new Set(), labels = new Set();
for (const p of palettes) {
  if (ids.has(p.id)) fail(`duplicate id ${p.id}`);
  ids.add(p.id);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id || '')) fail(`${p.id}: id is not kebab-case`);
}
for (const id of [...GENERIC, ...NAMED]) if (!ids.has(id)) fail(`missing required id ${id}`);
const genericFound = palettes.filter((p) => p.group === 'generic').map((p) => p.id).sort().join();
if (genericFound !== [...GENERIC].sort().join()) fail(`generic group must be exactly: ${GENERIC.join(', ')}`);

const tagCount = {};
for (const p of palettes) {
  const w = (m) => fail(`${p.id}: ${m}`);
  if (!['generic', 'themed'].includes(p.group)) w('group must be generic or themed');
  if (!p.label || p.label.length > 24) w(`label empty or over 24 chars`);
  else if (labels.has(p.label.toLowerCase())) w(`duplicate label "${p.label}"`);
  else labels.add(p.label.toLowerCase());
  if (!p.line || p.line.length > 70) w(`line empty or over 70 chars (${(p.line || '').length})`);
  if (!Array.isArray(p.tags)) { w('tags missing'); continue; }
  p.tags.forEach((t) => (tagCount[t] = (tagCount[t] || 0) + 1));
  const c = p.colors || {};
  let ok = true;
  for (const k of ROLES) if (!HEX.test(c[k] || '')) { w(`colour ${k} not uppercase #RRGGBB`); ok = false; }
  if (!HEX.test(p.life || '')) { w('life not uppercase #RRGGBB'); ok = false; }
  if (p.group === 'generic' && p.tags[0] !== 'generic') w('generic palettes need the "generic" tag first');
  if (p.group === 'themed') {
    if (p.tags.length < 3 || p.tags.length > 7) w(`needs 3-7 tags, has ${p.tags.length}`);
    if (!p.tags.some((t) => TONES.includes(t))) w('no tone-family tag');
    if (!p.tags.some((t) => SETTINGS.includes(t))) w('no setting-group tag');
  }
  if (!ok) continue;
  const restrained = p.tags.includes('restrained');
  const minText = p.id === 'high-contrast' ? 10 : 4.5;
  const r1 = ratio(c.text, c.panel);
  if (r1 < minText) w(`text on panel ${r1.toFixed(2)} < ${minText}`);
  const r2 = ratio(c.accent, c.background);
  if (r2 < 2.2) w(`accent vs background ${r2.toFixed(2)} < 2.2`);
  const r3 = ratio(c.warning, c.background);
  if (r3 < 2.0) w(`warning vs background ${r3.toFixed(2)} < 2.0`);
  const r4 = ratio(p.life, c.panel);
  if (r4 < 2.0) w(`life vs panel ${r4.toFixed(2)} < 2.0`);
  const lh = hue(p.life);
  if (!(lh >= 345 || lh <= 10)) w(`life hue ${lh.toFixed(0)} outside 345-10`);
  if (restrained) {
    const dl = Math.abs(lstar(c.warning) - lstar(c.success));
    if (dl < 25) w(`restrained: warning/success lightness differ only ${dl.toFixed(0)} L*`);
  } else {
    const g = hueGap(c.warning, c.success);
    if (g < 60) w(`warning/success hues only ${g.toFixed(0)} deg apart`);
  }
  // at least 3 distinct lightness levels across main/background/panel/text
  const ls = [c.main, c.background, c.panel, c.text].map(lstar).sort((a, b) => a - b);
  let levels = 1;
  for (let i = 1; i < ls.length; i++) if (ls[i] - ls[i - 1] >= 10) levels++;
  if (levels < 3) w(`only ${levels} lightness levels across main/background/panel/text`);
}
for (const t of [...TONES, ...SETTINGS]) if ((tagCount[t] || 0) < 3) fail(`tag ${t} used ${tagCount[t] || 0} times (need 3)`);

if (fails.length) {
  console.error(`style palettes: ${fails.length} problem(s)`);
  for (const f of fails) console.error(' - ' + f);
  process.exit(1);
}
console.log(`style palettes ok (${palettes.length})`);
