/**
 * world-bench.mjs - how well Forge reads the three boxes of "What's its world?" (2026-12-28).
 *
 * Runs the design walk's own code over tests/bench/world-boxes.json: the AI reading (server/world-read.mjs), what lands on the design, what is
 * still asked and which pictures are shown. Costs about $0.003 a case.
 *
 *   node tools/world-bench.mjs [--off] [--runs 2] [--only id,id] [--out file.json]     --off: without the AI   --split: who you are moved to the second box, as the page asks for it now
 */
import fs from 'node:fs';
import { loadWorldLists, buildWorldPrompt, cleanBoxes, createWorldRead } from '../server/world-read.mjs';
import { parseData } from '../public/js/guide/data.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { createState, recordFromState } from '../public/js/guide/state.js';
import { walkActions, worldAnswers } from '../public/js/guide/walk.js';
import { agreeLook, lookPicById, wordsMood } from '../public/js/look-match.js';
import { applyLookDefaults, LOOK_FIELDS } from '../public/js/design-looks.js';

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const read = (p) => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const { sortWords } = await import('../public/js/world-words.js');
const split = process.argv.includes('--split');
const off = process.argv.includes('--off');
const only = arg('only', '').split(',').filter(Boolean);
const dataset = parseData(read('public/data/uefn_device_logic.json'));
const lib = await loadLibrary(async (f) => read(`public/data/library/${f}`));
const lists = loadWorldLists();
const answer = createWorldRead();
let ok = 0; let all = 0; let asked = 0; let shown = 0; let misfit = 0; let guesses = 0; let calls = 0; let chars = 0; let failed = 0;
const byField = {}; const kept = [];
for (let run = 1; run <= Number(arg('runs', 1)); run += 1) {
  for (const c of read('tests/bench/world-boxes.json').cases.filter((x) => !only.length || only.includes(x.id))) {
    const state = createState(dataset);
    state.screen = 'design'; state.gameTypeKey = 'adventure_story'; if (!dataset.gameTypes[state.gameTypeKey]) state.gameTypeKey = Object.keys(dataset.gameTypes)[0];
    const d = state.design;
    const boxes = split && !c.play ? sortWords(c.where) : { where: c.where, play: c.play || '' };
    Object.assign(d, { worldText: boxes.where, playText: boxes.play, lookText: c.look, desc: c.desc, camera: 'over-the-shoulder', route: { age: 'pegi16' } });
    const record = () => recordFromState(state);
    const settle = () => { agreeLook(d, state.gameTypeKey, lib); const r = applyLookDefaults(record(), lib); for (const f of LOOK_FIELDS) d[f] = r[f]; };
    const actions = walkActions({ state, data: dataset, lib }, { navigate() {}, render() {}, save() {}, touched() {}, record, settle,
      postJson: async (_, body) => { if (off) return { ok: true, reason: 'off' }; calls += 1; chars += buildWorldPrompt(cleanBoxes(body, lists), lists).length; return answer(body); } });
    await actions.walkRead();
    actions.walkPictures();
    const { main, more, askPlace } = worldAnswers(lib, state, record());
    if (!off && d.walk.read.ai === 'failed') failed += 1;
    const w = c.want; const wrong = [];
    const check = (field, good, got) => { all += 1; const f = (byField[field] = byField[field] || [0, 0]); f[1] += 1; if (good) { ok += 1; f[0] += 1; } else wrong.push(`${field}: ${got}`); };
    const hero = d.walk.hero || ''; const cast = d.castText || '';
    if (w.setting) check('setting', w.setting.includes(d.worldSetting), d.worldSetting);
    if (w.ask) check('asks the place', askPlace, d.worldSetting);
    if (w.themes) check('subject', String(d.themes).split(',').some((t) => w.themes.includes(t)), d.themes);
    if (w.hero) check('character', new RegExp(w.hero, 'i').test(hero), hero);
    if (w.heroNull) check('no made-up character', !hero, hero);
    if (w.cast) check('others', new RegExp(w.cast, 'i').test(cast) && (w.hero || !hero), `${hero} / ${cast}`);
    if (w.anyone) check('character', new RegExp(w.anyone, 'i').test(`${cast} ${hero}`), `${hero} / ${cast}`);
    if (w.not) check('nobody from the reference', !new RegExp(w.not, 'i').test(`${hero} ${cast} ${d.settingText}`), `${hero} ${cast}`);
    if (w.style) check('style', w.style.includes(d.artStyle), d.artStyle);
    if (w.notStyle) check('style', !w.notStyle.includes(d.artStyle), d.artStyle);
    if (w.light) check('light', w.light.includes(d.light), d.light);
    if (w.palette) check('colours', w.palette.includes(d.palette), d.palette);
    const pics = d.walk.match.ids.map((id) => lookPicById(lib, id));
    const bad = pics.filter((x) => (w.mood && x.mood * w.mood < 0) || (w.mood === undefined && c.look && wordsMood(c.look) && x.mood * wordsMood(c.look) < 0));
    shown += pics.length; misfit += bad.length; asked += askPlace ? 1 : 0; guesses += [...main, ...more].filter((x) => x.source === 'guess').length;
    kept.push({ id: c.id, run, where: c.where, look: c.look, wrong, askPlace, answers: Object.fromEntries([...main, ...more].map((x) => [x.key, `${x.answer} [${x.source}]`])), pictures: pics.map((x) => `${x.id} ${x.label}`) });
    console.log(`${wrong.length || bad.length ? ' X ' : 'ok '}${c.id}: ${d.settingText || d.worldSetting || 'ASKED'} | ${d.themes} | ${hero || '-'} / ${cast || '-'} | ${d.artStyle}, ${d.palette}, ${d.light} | ${pics.map((x) => x.label).join(', ')}${wrong.length ? `\n     WRONG ${wrong.join('; ')}` : ''}${bad.length ? `\n     PICTURES ${bad.map((x) => x.label).join(', ')}` : ''}`);
  }
}
console.log(`\nright ${ok} of ${all}; ${Object.entries(byField).map(([k, [a, b]]) => `${k} ${a}/${b}`).join(', ')}`);
console.log(`cases ${kept.length}; still asked ${asked}; guesses marked ${(guesses / kept.length).toFixed(1)} a case; pictures shown ${shown}, wrong mood ${misfit}; calls ${calls}, failed ${failed}, about ${Math.round(chars / 4000)}k tokens in`);
if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify(kept, null, 1));
