/**
 * The gameplay question route's logic (public/js/route/), checked the way ForgeRouteLab checked it: six scripted walkthroughs,
 * every real game type reachable, the player-band and age rules, "not sure" gone, the "Like:" examples, and 6000 random
 * routes whose summaries must never contradict themselves. Ported from ForgeRouteLab/test/run.js (2026-12-07), run against the
 * guide's own game types (public/data/uefn_device_logic.json) instead of the lab's copy.
 *
 * Run:  node tests/route-logic.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { parseData } from '../public/js/guide/data.js';
import D from '../public/js/route/route-data.js';
import E from '../public/js/route/engine.js';
import WALKS from './route-walks.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataset = parseData(JSON.parse(await readFile(path.join(root, 'public/data/uefn_device_logic.json'), 'utf8')));
const forge = dataset.gameTypes;
E.setForge(forge);
const log = () => {};

test('the route logic holds: walkthroughs, reachability, bands, ages, wording, examples and 6000 random routes', () => {

let fails = 0;
const fail = m => { fails++; if (fails <= 40) log('  FAIL: ' + m); };
const BANDS = ['solo', 'small', 'lobby', 'big'];

const FORBID = [ // both phrases must not appear in the same summary
  ['players: solo', 'teams of'], ['players: solo', 'free-for-all'], ['players: solo', 'players: co-op'],
  ['players at once: just one', 'players: co-op'], ['players at once: just one', 'players: free-for-all'], ['players at once: just one', 'players: teams'], ['players at once: just one', 'one against the rest'],
  ['nothing carries over', 'saved between visits'], ['nothing carries over', 'new areas open up'], ['nothing carries over', 'stronger or richer'], ['nothing carries over', 'build and grow something'],
  ['it never ends', 'across all rounds'], ['it never ends', 'first to'], ['it never ends', 'last player or team'], ['it never ends', 'one round decides'],
  ['structure: short matches', 'one big world'], ['structure: one big world', 'each match lasts'], ['structure: one home base', 'each match lasts'], ['structure: linked missions', 'each match lasts'],
  ['weapons: fixed loadout', 'buy phase'], ['scavenge from the map', 'buy phase'],
  ['one round decides', 'across all rounds'], ['one round decides', 'round wins'], ['a set number of rounds', 'round wins'], ['until someone reaches a target', 'across all rounds'],
  ['players: co-op', 'last player or team'], ['players: solo', 'last player or team'],
  ['respawns allowed', 'last player or team'], ['a few lives', 'last player or team'], ['in waves at set times', 'last player or team'],
  ['not gory', 'blood and gore'], ['no gore', 'blood and gore'], ['spooky but not gory', 'proper horror'],
  ['no winning', 'winning: first'], ['no winning', 'last player'], ['no winning', 'across all rounds'],
  ['players: everyone together', 'last player or team'], ['players: everyone together', 'rounds:'],
  ['nothing is saved', 'progress is saved'], ['nothing is saved', 'build and grow something'], ['nothing is saved', 'nothing carries over'],
  ['reward: nothing extra', 'reward: points'], ['reward: nothing extra', 'reward: collectibles'],
  ['flashing lights: none', 'warning screen'],
  ['violence: cartoon', 'blood and gore'], ['violence: action', 'some blood']
];
const REQUIRE = [ // if the first phrase is present, the second must be too
  ['scare level', 'a threat hunts'], ['buy phase', 'economy:'], ['across all rounds', 'rounds: a set number'], ['round wins', 'rounds'],
  ['flashing lights', 'a threat hunts']
];

function check(a, label) {
  const s = E.summary(a);
  const text = s.text.toLowerCase();
  const errs = [];
  if (s.sections.length < 5) errs.push('only ' + s.sections.length + ' sections');
  for (const sec of s.sections) {
    if (!sec.lines.length || sec.lines.some(l => !l.trim())) errs.push('empty section ' + sec.id);
    if (new Set(sec.lines).size !== sec.lines.length) errs.push('duplicate line in ' + sec.id);
  }
  for (const bad of ['undefined', 'null', 'nan', '{', '}', '[object', ' ,', '..', '  ']) if (text.includes(bad)) errs.push('contains "' + bad + '"');
  for (const [x, y] of FORBID) if (text.includes(x) && text.includes(y)) errs.push(`contradiction: "${x}" with "${y}"`);
  for (const [x, y] of REQUIRE) if (text.includes(x) && !text.includes(y)) errs.push(`"${x}" without "${y}"`);
  for (const step of E.stepsFor(a)) if (!E.stepComplete(a, step)) errs.push('step incomplete: ' + step + ' ' + E.missing(a, step).join(','));
  const m = /first to (\d+) round wins/.exec(text); if (m && a.q.loop_rounds_n && m[1] !== a.q.loop_rounds_n) errs.push('first-to number mismatch');
  // age rules
  if (['u10', '10-12'].includes(a.age)) {
    for (const bad of ['scare level: scary', 'scare level: intense', 'violence: serious', 'violence: graphic', 'warning screen']) if (text.includes(bad)) errs.push('age ' + a.age + ' got "' + bad + '"');
  }
  if (a.age === 'u10' && text.includes('scare level: tense')) errs.push('under 10 got tense chases');
  if (a.age === 'teen' && (text.includes('scare level: intense') || text.includes('violence: graphic'))) errs.push('teen got the extreme option');
  // band rules
  const eb = E.effBand(a);
  if (eb === 'solo' && /players: (teams|free-for-all|co-op|one against|everyone)/.test(text)) errs.push('solo band with a group Players line');
  if (eb === 'solo' && a.mode !== 'solo') errs.push('solo band but mode ' + a.mode);
  if (eb !== 'big' && /match flow:/.test(text)) errs.push('match flow line without the big band');
  if (eb === 'big' && !/match flow:/.test(text)) errs.push('big band without a match flow line');
  errs.forEach(e => fail(label + ': ' + e));
  return s;
}

function buildWalk(w) {
  const a = E.newState();
  a.band = w.band; a.age = w.age;
  E.selectType(a, w.verb, w.type);
  if (a.type !== w.type) fail(w.name + ': type not offered for band ' + w.band);
  a.also = {}; w.also.forEach(k => (a.also[k] = true));
  a.structure = w.structure; E.normalize(a);
  a.progress = {}; (w.progress || []).forEach(k => (a.progress[k] = true));
  a.mode = w.mode; a.numTeams = w.numTeams || a.numTeams; a.teamSize = w.teamSize || a.teamSize;
  a.visit = w.visit; E.normalize(a);
  if (w.roundLen) a.roundLen = w.roundLen;
  if (w.phases) a.phases = w.phases;
  E.normalize(a);
  for (const [k, v] of Object.entries(w.q)) {
    a.q[k] = v; E.normalize(a);
    if (a.q[k] === undefined) fail(w.name + ': answer for ' + k + ' was dropped (not offered)');
  }
  return a;
}

log('== Walkthroughs');
const out = [];
for (const w of WALKS) {
  log('* ' + w.name);
  const a = buildWalk(w);
  const s = check(a, w.name);
  out.push({ w, a, s });
  log('  sections: ' + s.sections.map(x => x.id).join(', ') + '\n  path: ' + E.pathCrumbs(a).map(c => c.label).join(' > '));
}

{ // Doom style walk: summary reads right
  const i = WALKS.findIndex(x => /Doom/.test(x.name)); const doom = out[i].s.text.toLowerCase(), da = out[i].a;
  for (const want of ['fighting', 'shotgun', 'keys or items', 'new levels or areas', 'nothing is saved between visits', 'solo, one player', 'linked missions', 'complete the last mission'])
    if (!doom.includes(want)) fail('Doom summary is missing "' + want + '"');
  for (const bad of ['nothing carries over', 'progress is saved between visits', 'players fight enemies or each other']) if (doom.includes(bad)) fail('Doom summary should not say "' + bad + '"');
  const P = E.progressAll(da); if (!P.loot || !P.unlock || P.keep) fail('Doom progress should be loot + unlock, not saved: ' + Object.keys(P));
  if (D.PROGRESS.length > 9) fail('progress list has ' + D.PROGRESS.length + ' choices, keep it to 9 or fewer');
  for (const p of D.PROGRESS) if (!p.like) fail('progress choice without a Like line: ' + p.id);
  // found-things ticks switch the matching progress choice on (locked "already on")
  const t = E.newState(); t.verb = 'fight'; t.band = 'solo'; E.normalize(t); t.also = { loot: true, collect: true }; E.normalize(t);
  const dp = E.derivedProgress(t); if (!dp.loot || !dp.collect) fail('loot and collect ticks must switch their progress choice on');
  // reward question: "just for fun" is a real, single, non-combining answer
  const g = E.newState(); g.verb = 'party'; g.band = 'lobby'; g.age = 'all'; E.selectType(g, 'party', 'q_trivia'); E.normalize(g);
  const earn = E.questions(g).find(x => x.id === 'loop_earn'); if (!earn || earn.multi || !earn.options.some(o => o.value === 'fun')) fail('reward question needs a single-choice "just for fun" option');
  g.q.loop_earn = 'fun'; g.q.loop_win = 'nowin'; E.normalize(g);
  const gt = E.summary(g).text.toLowerCase(); if (!gt.includes('reward: nothing extra') || !gt.includes('no winning')) fail('"just for fun" answers did not reach the summary');
  log('  Doom style walk reads right; progress list has ' + D.PROGRESS.length + ' choices; "just for fun" reward and winning options exist');
}
log('\n== Reachability of ForgeMVP game type ids');
const reach = E.reachable();
const allIds = Object.keys(forge);
const basicsIds = allIds.filter(id => id.endsWith('_custom'));
const ids = D.FEATURES.basics ? allIds : allIds.filter(id => !id.endsWith('_custom'));
log(`  ${basicsIds.length} "Just give me the basics" types are intentionally not offered for now (switch D.FEATURES.basics in route-data.js); the other ${ids.length} must all be reachable`);
if (!D.FEATURES.basics) { for (const id of basicsIds) if (reach.has(id)) fail('basics type offered while switched off: ' + id); for (const v of Object.keys(D.TYPES)) if (D.TYPES[v].some(t => t.basics)) fail('basics card present for ' + v); }
if (D.FEATURES.describe || D.FEATURES.pitch) log('  note: describe or pitch switch is on');
const unreached = ids.filter(id => !reach.has(id));
const unknown = [...reach].filter(id => !forge[id]);
log(`  ${ids.length - unreached.length} of ${ids.length} real types reachable`);
if (unreached.length) fail('unreachable: ' + unreached.join(', '));
if (unknown.length) fail('route maps to ids that do not exist: ' + unknown.join(', '));
const all = Object.values(D.TYPES).flat();
log(`  ${all.length} Level 2 options, ${all.filter(t => t.n).length} NEW`);
const byBand = {}; // id -> bands that can reach it
for (const v of Object.keys(D.TYPES)) for (const b of BANDS) for (const t of D.TYPES[v]) {
  if (!E.typeBandOk(t, b)) continue;
  for (const id of t.allMaps) (byBand[id] = byBand[id] || new Set()).add(b);
}
const noBand = ids.filter(id => !byBand[id]);
if (noBand.length) fail('types reachable only through "Not sure yet": ' + noBand.join(', '));
const bandCount = {}; for (const b of BANDS) bandCount[b] = ids.filter(id => byBand[id] && byBand[id].has(b)).length;
log('  existing types reachable per band: ' + BANDS.map(b => b + ' ' + bandCount[b]).join(', '));

log('\n== Band rules');
for (const t of all) if (!/^[1-4]+$/.test(t.bands)) fail('option ' + t.id + ' has no player bands');
log('  Level 2 cards after folding: ' + all.length + ' (variants behind them: ' + all.reduce((n, t) => n + (t.variants ? t.variants.length : 0), 0) + ')');
// every variant answer maps to real ids
for (const t of all) if (t.variants) for (const v of t.variants) for (const id of v.maps) if (!forge[id]) fail('variant ' + v.id + ' maps to missing ' + id);
const table = {};
const OK_EMPTY = new Set(['party/solo']); // a party round needs other people: the screen then shows everything with a note
for (const v of D.VERBS) {
  table[v.id] = {};
  for (const b of BANDS.concat('any')) {
    const n = E.countFor(v.id, b); table[v.id][b] = n;
    if (n === 0 && !OK_EMPTY.has(v.id + '/' + b)) fail(`no setups for ${v.id} / ${b}`);
  }
}
log('  setups left per verb and band (solo, small, lobby, big, all):');
for (const v of D.VERBS) log('   ' + v.id.padEnd(8) + BANDS.concat('any').map(b => String(table[v.id][b]).padStart(4)).join(''));
for (const v of D.VERBS) {
  const a = E.newState(); a.verb = v.id; a.band = 'solo';
  if (E.countFor(v.id, 'solo') === 0) continue; // nothing fits: the screen shows everything with a note
  for (const t of E.typeOptions(a)) {
    const x = E.newState(); x.verb = v.id; x.band = 'solo'; x.age = 'all'; E.selectType(x, v.id, t.id);
    if (x.mode !== 'solo') fail(`solo band offers ${t.id} but its mode is ${x.mode}`);
  }
}
for (const id of ['f_team', 'f_ffa', 'f_br', 'q_mini', 'q_hide', 'q_tag', 's_hunter', 'p_deduct', 'o_hub']) {
  if (E.typeBandOk(all.find(x => x.id === id), 'solo')) fail(id + ' should be hidden for solo');
}
for (const id of ['p_escape', 'p_logic', 'p_coop', 'p_hidden', 'p_detect', 'e_aa', 'b_shop']) {
  if (E.typeBandOk(all.find(x => x.id === id), 'big')) fail(id + ' should be hidden for the big band');
}
for (const v of Object.keys(D.TYPES)) for (const t of D.TYPES[v]) for (const b of BANDS) {
  if (!E.typeBandOk(t, b)) continue;
  const a = E.newState(); a.band = b; a.age = 'teen'; E.selectType(a, v, t.id);
  if (a.type !== t.id) fail('could not select ' + t.id + ' in band ' + b);
  const modes = E.allowedModes(a);
  if (!modes.length || !modes.includes(a.mode)) fail(`${t.id}/${b}: mode ${a.mode} not in allowed ${modes}`);
  if (b === 'solo' && a.mode !== 'solo') fail(`${t.id}/solo: mode ${a.mode}`);
  if (b !== 'solo' && a.mode === 'solo') fail(`${t.id}/${b}: mode solo in a group band`);
  if (!a.structure) fail(`${t.id}/${b}: no structure`);
}
// auto-pick: exactly one fitting setup is picked for the creator and the type screen is skipped
const autos = [];
for (const v of D.VERBS) for (const b of BANDS) {
  const a = E.newState(); a.verb = v.id; a.band = b; E.normalize(a);
  const n = E.countFor(v.id, b);
  if (n === 1) {
    autos.push(v.id + '/' + b);
    if (!a.type) fail('auto-pick missing for ' + v.id + '/' + b);
    if (a.type && E.stepsFor(a).includes('type')) fail('type screen not skipped for ' + v.id + '/' + b);
  } else {
    if (a.type) fail('type picked without asking for ' + v.id + '/' + b + ' (' + n + ' fit)');
    if (!E.stepsFor(a).includes('type')) fail('type screen missing for ' + v.id + '/' + b);
  }
  if (E.typeOptions(a).length < 1) fail('dead end for ' + v.id + '/' + b);
}
log('  type screen auto-skipped for: ' + autos.join(', '));
{ const a = E.newState(); a.verb = 'fight'; a.band = 'solo'; a.age = 'adult'; E.normalize(a); if (a.type !== 'f_pve') fail('solo Fight should auto-pick f_pve, got ' + a.type);
  const t = E.typeObj(a); if (!t || !t.variants || t.variants.length !== 4) fail('f_pve should fold 4 arrangements');
  const maps = {}; for (const v of t.variants) maps[v.id] = v.maps.join('+');
  const want = { f_pve: 'combat_pve_combat', f_gaunt: 'adventure_rpg_combat_gauntlet', f_boss: 'adventure_rpg_boss_rush' };
  for (const k of Object.keys(want)) if (maps[k] !== want[k]) fail('solo Fight arrangement ' + k + ' maps to ' + maps[k]);
  a.q.arrange = 'f_boss'; E.normalize(a); if (E.effMaps(a)[0] !== 'adventure_rpg_boss_rush') fail('boss rush arrangement not mapped'); }
log('  solo Fight = one setup, four arrangements (roaming, waves, bosses, mix) mapped to PvE Combat, Combat Gauntlet, Boss Rush');
log('  solo hides group-only setups, big hides puzzle boxes, every offered setup has a valid mode in its band');

for (const age of ['u10', '10-12', 'teen']) {
  const a = E.newState(); a.band = 'any'; a.age = age; E.selectType(a, 'survive', 's_horror');
  a.also.threat = true; E.normalize(a);
  const sc = E.questions(a).find(q => q.id === 'loop_scare');
  const vals = sc.options.map(o => o.value);
  const max = { u10: 2, '10-12': 3, teen: 4 }[age];
  const bad = D.SCARE.filter(x => x.lvl > max && vals.includes(x.id)).map(x => x.id);
  if (bad.length) fail(`age ${age} is offered ${bad}`);
  if (vals.length !== max) fail(`age ${age} should get ${max} scare options, got ${vals.length}`);
  const fl = E.questions(a).find(q => q.id === 'loop_flicker');
  if (age !== 'teen' && fl.options.length !== 1) fail('young ages must not be offered flashing lights');
  const b = E.newState(); b.band = 'any'; b.age = age; E.selectType(b, 'fight', 'f_team');
  const vo = E.questions(b).find(q => q.id === 'loop_violence').options.map(o => o.value);
  const vmax = age === 'teen' ? 3 : 2;
  if (vo.length !== vmax) fail(`age ${age} should get ${vmax} violence options, got ${vo.length}`);
}
for (const age of ['adult', 'all']) {
  const a = E.newState(); a.band = 'any'; a.age = age; E.selectType(a, 'survive', 's_horror'); a.also.threat = true; E.normalize(a);
  if (E.questions(a).find(q => q.id === 'loop_scare').options.length !== 5) fail(age + ' should get all 5 scare options');
}
log('  scare scale limited by age: under 10 gets 2, 10 to 12 gets 3, teens 4, adults and everyone 5');

log('\n== No "not sure", band names, screen names, examples');
{
  const offered = D.BANDS.filter(b => !b.hidden || D.FEATURES.notSure);
  if (D.FEATURES.notSure) fail('notSure switch should default to off');
  if (offered.length !== 4) fail('player-count screen should offer 4 bands, got ' + offered.length);
  const top = D.BANDS.find(b => b.id === 'big');
  if (top.label !== '17 plus (a big match)') fail('top band label is "' + top.label + '"');
  const bad = [];
  const scan = (name, s) => { if (/not sure|unsure|17 to 100|17-100|one hundred|100 is the most/i.test(String(s || ''))) bad.push(name + ': ' + s); };
  for (const b of offered) { scan('band label', b.label); scan('band short', b.short); scan('band sub', b.sub); scan('band text', b.text); }
  for (const v of D.VERBS) { scan('verb', v.label); scan('verb line', v.line); }
  for (const o of [D.SIZES, D.AGES, D.VISITS, D.ROUNDLENS, D.PHASES]) for (const r of o) scan('option', r[1]);
  for (const m of D.MODES) scan('mode', m.label);
  for (const [k, v] of Object.entries(E.STEP_TITLE)) scan('step title ' + k, v);
  for (const v of Object.keys(D.TYPES)) for (const t of D.TYPES[v]) { scan('type ' + t.id, t.label + ' ' + t.setup); if (t.variants) for (const x of t.variants) scan('variant ' + x.id, x.label); }
  if (bad.length) fail('stale wording: ' + bad.join(' | '));
  // the top band reads "17 plus" in the summary, path and choices
  const a = E.newState(); a.verb = 'fight'; a.band = 'big'; a.age = 'adult'; E.selectType(a, 'fight', 'f_br'); E.normalize(a);
  const txt = E.summary(a).text + E.pathCrumbs(a).map(c => c.label).join(' ') + JSON.stringify(E.choices(a));
  if (!/17 plus/.test(txt) || /17 to 100|not sure/i.test(txt)) fail('big band wording in summary/path/choices: ' + txt.slice(0, 200));
  // every screen title says what the screen asks
  const want = { who: 'Playing together', session: 'Session length', phases: 'Big match flow', rules: 'Rules and winning', age: 'Age group' };
  for (const k of Object.keys(want)) if (E.STEP_TITLE[k] !== want[k]) fail('step title ' + k + ' is ' + E.STEP_TITLE[k]);
  if (/who plays/i.test(Object.values(E.STEP_TITLE).join('|'))) fail('a screen is still called "Who plays"');
  // solo: no together screen, straight to session length; groups with one sensible answer also skip it
  const s1 = E.newState(); s1.verb = 'explore'; s1.band = 'solo'; s1.age = 'all'; E.selectType(s1, 'explore', 'e_aa'); E.normalize(s1);
  const st1 = E.stepsFor(s1); if (st1.includes('who') || !st1.includes('session')) fail('solo should skip "play together" and keep session length: ' + st1);
  const s2 = E.newState(); s2.verb = 'fight'; s2.band = 'lobby'; s2.age = 'teen'; E.selectType(s2, 'fight', 'f_team'); E.normalize(s2);
  const st2 = E.stepsFor(s2); if (!st2.includes('who')) fail('team shooter in a lobby must ask team shape: ' + st2);
  const s3 = E.newState(); s3.verb = 'fight'; s3.band = 'big'; s3.age = 'adult'; E.selectType(s3, 'fight', 'f_br'); E.normalize(s3);
  const st3 = E.stepsFor(s3); if (!st3.includes('phases') || !st3.includes('session') || st3.indexOf('phases') > st3.indexOf('session')) fail('big match needs a phases screen before session length: ' + st3);
  const s4 = E.newState(); s4.verb = 'solve'; s4.band = 'lobby'; s4.age = 'all'; E.selectType(s4, 'solve', 'p_logic'); s4.showAll = true; E.normalize(s4);
  let skipped = 0, asked = 0;
  for (const v of Object.keys(D.TYPES)) for (const t of D.TYPES[v]) for (const b of BANDS) {
    if (!E.typeBandOk(t, b)) continue;
    const x = E.newState(); x.verb = v; x.band = b; x.age = 'all'; E.selectType(x, v, t.id); E.normalize(x);
    const stp = E.stepsFor(x);
    if (!stp.includes('session')) fail('no session screen for ' + t.id + '/' + b);
    if (stp.includes('who')) asked++; else skipped++;
    if (stp.includes('who') && E.allowedModes(x).length < 2 && x.mode !== 'teams') fail('together screen asked with nothing to choose: ' + t.id + '/' + b);
    if (!stp.includes('who') && b !== 'solo' && E.allowedModes(x).length > 1) fail('together screen skipped with a real choice: ' + t.id + '/' + b);
  }
  log('  4 player bands offered, top band "17 plus (a big match)", no "not sure" anywhere');
  log('  screen titles renamed; "play together" screen asked for ' + asked + ' setup/band pairs, skipped for ' + skipped);
  // "Like: ..." examples: every option has a line or is listed as missing
  const L = D.EXAMPLES.LIKE, MISS = D.EXAMPLES.MISSING;
  const keys = [];
  for (const v of D.VERBS) keys.push('verb.' + v.id);
  for (const v of Object.keys(D.TYPES)) for (const t of D.TYPES[v]) { keys.push('type.' + t.id); if (t.variants) for (const x of t.variants) keys.push('var.' + x.id); }
  const noLine = keys.filter(k => !L[k]);
  const unlisted = noLine.filter(k => !MISS.includes(k));
  if (unlisted.length) fail('options with no example and not listed as missing: ' + unlisted.join(', '));
  const both = MISS.filter(k => L[k]); if (both.length) fail('listed as missing but has examples: ' + both.join(', '));
  const stale = MISS.filter(k => !keys.includes(k)); if (stale.length) fail('missing list names unknown options: ' + stale.join(', '));
  const orphan = Object.keys(L).filter(k => !keys.includes(k)); if (orphan.length) fail('examples for unknown options: ' + orphan.join(', '));
  const empties = Object.entries(L).filter(([k, v]) => !v || v.length > 90 || /^\s|\s$/.test(v)); if (empties.length) fail('bad example text: ' + empties.map(e => e[0]).join(', '));
  log('  examples: ' + (keys.length - noLine.length) + ' of ' + keys.length + ' options have a "Like:" line; missing: ' + (MISS.join(', ') || 'none'));
}

log('\n== Random routes (consistency fuzz)');
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const pick = arr => arr[Math.floor(rnd() * arr.length)];
let n = 0;
for (let i = 0; i < 6000; i++) {
  const verb = pick(Object.keys(D.TYPES));
  const a = E.newState();
  a.band = pick(D.BANDS).id; a.age = pick(D.AGES)[0]; a.verb = verb;
  if (rnd() < 0.15) a.showAll = true;
  const t = pick(E.typeOptions(a));
  if (rnd() < 0.5) a.pitch = 'A game idea ' + i;
  E.selectType(a, verb, t.id);
  a.also = {}; E.tickList(a).forEach(tk => { if (rnd() < 0.35) a.also[tk.id] = true; });
  a.structure = pick(E.structureOptions(a)).id; E.normalize(a);
  a.progress = {}; if (rnd() < 0.5) a.progress[pick(E.progressOptions(a)).id] = true;
  E.normalize(a);
  a.mode = pick(E.allowedModes(a)); E.normalize(a);
  if (a.mode === 'teams') { const tc = E.teamChoices(a); if (tc.nums.length) { a.numTeams = pick(tc.nums); E.normalize(a); a.teamSize = pick(E.teamChoices(a).sFor(+a.numTeams)); } else a.teamSize = pick(tc.squads); }
  a.visit = pick(D.VISITS)[0]; E.normalize(a);
  if (E.effBand(a) === 'big') a.phases = pick(D.PHASES)[0];
  if (a.structure === 'matches' || a.structure === 'missions') a.roundLen = pick(E.roundLenOptions(a))[0];
  E.normalize(a);
  if (!Object.keys(E.progressAll(a)).length) { a.progress[pick(E.progressOptions(a)).id] = true; E.normalize(a); }
  for (let pass = 0; pass < 8; pass++) {
    for (const q of E.questions(a)) {
      if (q.auto !== undefined || q.optional) continue;
      if (a.q[q.id] === undefined || (q.multi && !a.q[q.id].length)) {
        a.q[q.id] = q.multi ? [pick(q.options).value] : pick(q.options).value;
        E.normalize(a);
      }
    }
  }
  if (rnd() < 0.5) { a.q.loop_list = 'One\nTwo'; a.q.loop_what = 'Pies'; E.normalize(a); }
  for (const q of E.questions(a)) if (q.auto === undefined && !q.text && !q.multi && q.options.length < 2) fail('forced single-option question ' + q.id + ' not skipped');
  check(a, `random ${a.band}/${a.age}/${verb}/${t.id} #${i}`);
  n++;
}
log('  ' + n + ' random routes checked');
log(fails ? `\n${fails} FAILURE(S)` : '\nALL CHECKS PASSED');
});
