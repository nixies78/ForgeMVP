/**
 * Tests for the design document's Architecture section (2026-12-08): the catalogue (public/js/architecture-data.js),
 * the resolver (public/js/architecture.js) and the section in the document (public/js/gdd-document.js).
 *
 * The promises under test:
 *   - the architecture never names an engine (engine names belong only to the build steps);
 *   - the catalogue holds together: every event is sent by something, every flow can reach all its states;
 *   - every game type gets an architecture, and the rules pick the right flow, systems and decisions;
 *   - every decision says where it came from (your answers, the game type, or a best guess).
 *
 * Run:  node tests/architecture.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { parseData } from '../public/js/guide/data.js';
import { rebuildDevices } from '../public/js/guide/resolve.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { applyDefaults, emptyRecord, guideAnswers } from '../public/js/design-record.js';
import { buildGddDocument } from '../public/js/gdd-document.js';
import { resolveArchitecture } from '../public/js/architecture.js';
import { PRINCIPLES, EVENTS, SYSTEMS, FLOWS, DATA_TABLES, SOURCE_LABELS } from '../public/js/architecture-data.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));

/** Words that would tie the architecture to one engine or product. */
const ENGINE_WORDS = /\b(uefn|verse|fortnite|unreal|unity|godot|blueprints?|islands?|devices?|creative|actors?|pawns?|prefabs?|umg)\b/i;

function resolveFor(typeKey, extra = {}) {
  const record = { ...emptyRecord(), gameTypeKey: typeKey, ...extra };
  const plan = rebuildDevices(dataset, typeKey, guideAnswers(dataset, record));
  return resolveArchitecture({ typeKey, type: dataset.gameTypes[typeKey], record, plan });
}
const ids = (arch) => arch.systems.map((s) => s.id);
const decision = (arch, id) => arch.decisions.find((d) => d.id === id);

test('the catalogue never names an engine', async () => {
  const text = await readFile(path.join(root, 'public/js/architecture-data.js'), 'utf8');
  const body = text.replace(/\/\*[\s\S]*?\*\//g, ''); /* the header comment states the rule, so it may name what it forbids */
  const hit = body.match(ENGINE_WORDS);
  assert.equal(hit, null, `engine word in the catalogue: "${hit && hit[0]}"`);
});

test('every event a system sends or hears exists, and every event is sent by some system', () => {
  const sent = new Set();
  for (const s of SYSTEMS) {
    for (const e of [...s.sends, ...s.hears]) assert.ok(EVENTS[e], `${s.id} names an unknown event ${e}`);
    s.sends.forEach((e) => sent.add(e));
  }
  for (const e of Object.keys(EVENTS)) assert.ok(sent.has(e), `no system sends ${e}`);
  /* an event nobody hears is dead weight: something must react to it */
  for (const e of Object.keys(EVENTS)) assert.ok(SYSTEMS.some((s) => s.hears.includes(e)), `no system hears ${e}`);
  assert.equal(new Set(SYSTEMS.map((s) => s.id)).size, SYSTEMS.length, 'system ids are unique');
});

test('every flow is a state machine that can reach all its states from the first', () => {
  for (const [id, flow] of Object.entries(FLOWS)) {
    const states = flow.states.map(([name]) => name);
    for (const [from, to] of flow.moves) {
      assert.ok(states.includes(from), `${id}: move from unknown state ${from}`);
      assert.ok(states.includes(to), `${id}: move to unknown state ${to}`);
    }
    const reached = new Set([states[0]]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const [from, to] of flow.moves) if (reached.has(from) && !reached.has(to)) { reached.add(to); grew = true; }
    }
    assert.deepEqual([...reached].sort(), [...states].sort(), `${id}: some states cannot be reached`);
  }
});

test('every data table belongs to a real system, and every ground rule names its idea', () => {
  const known = new Set(SYSTEMS.map((s) => s.id));
  for (const t of DATA_TABLES) assert.ok(t.system === 'always' || known.has(t.system), `table ${t.title} names unknown system ${t.system}`);
  for (const p of ['singleton', 'observer', 'state machine', 'strategy', 'factory', 'object pool', 'type object', 'command']) {
    assert.ok(PRINCIPLES.some((r) => r.title.toLowerCase().includes(p)), `no ground rule for ${p}`);
  }
});

test('every game type gets a complete architecture that names no engine', () => {
  const always = SYSTEMS.filter((s) => s.always).map((s) => s.id);
  const keys = Object.keys(dataset.gameTypes);
  assert.ok(keys.length >= 90, 'the catalogue has its game types');
  for (const key of keys) {
    const arch = resolveFor(key);
    assert.ok(FLOWS[arch.flow.id], `${key}: unknown flow`);
    for (const id of always) assert.ok(ids(arch).includes(id), `${key}: missing ${id}`);
    for (const d of arch.decisions) assert.equal(d.sourceLabel, SOURCE_LABELS[d.source], `${key}: decision ${d.id} has no source label`);
    for (const s of arch.systems) assert.ok(s.why && s.sourceLabel, `${key}: system ${s.id} says nowhere why it is there`);
    for (const e of arch.events) assert.ok(e.senders.length, `${key}: event ${e.id} listed with no sender`);
    const hit = JSON.stringify(arch).match(ENGINE_WORDS);
    assert.equal(hit, null, `${key}: engine word "${hit && hit[0]}" reached the architecture`);
  }
});

test('the game flow follows the answers first, then the game type', () => {
  assert.equal(resolveFor('combat_elimination_deathmatch', { win: 'no-win' }).flow.id, 'ongoing');
  assert.equal(resolveFor('combat_elimination_deathmatch', { win: 'no-win' }).flow.source, 'answer');
  assert.equal(resolveFor('combat_elimination_deathmatch', { win: 'most-rounds' }).flow.id, 'rounds');
  assert.equal(resolveFor('combat_elimination_deathmatch', { route: { q: { rounds: 'single' } } }).flow.id, 'match');
  assert.equal(resolveFor('sim_tycoon_tycoon').flow.id, 'ongoing');
  assert.equal(resolveFor('platforming_deathrun_obby').flow.id, 'run');
  assert.equal(resolveFor('puzzle_escape_room').flow.id, 'chapters');
  assert.equal(resolveFor('adventure_action_rpg', { progress: 'chapters' }).flow.source, 'answer');
});

test('the systems follow the answers', () => {
  const teams = resolveFor('party_prop_hunt', { players: 'a-few-against-many' });
  assert.equal(teams.systems.find((s) => s.id === 'teams').source, 'answer');
  assert.ok(ids(resolveFor('combat_elimination_deathmatch', { win: 'first-to-score' })).includes('scoring'));
  assert.ok(ids(resolveFor('platforming_deathrun_obby', { win: 'reach-finish' })).includes('objectives'));
  assert.ok(ids(resolveFor('combat_elimination_deathmatch', { progress: 'loot' })).includes('inventory'));
  assert.ok(ids(resolveFor('sports_circuit_racing', { controls: 'drive' })).includes('movement'));
  /* knock-outs need something to decide what happens next */
  const dm = resolveFor('combat_elimination_deathmatch', { win: 'last-standing' });
  assert.ok(ids(dm).includes('health') && ids(dm).includes('lives'));
});

test('saving: only when progress is kept, or the game has no end', () => {
  assert.ok(!ids(resolveFor('sim_tycoon_tycoon', { progress: 'none' })).includes('saving'), 'nothing carries over means no saving');
  const tycoon = resolveFor('sim_tycoon_tycoon', { progress: 'build' });
  assert.ok(ids(tycoon).includes('saving') && ids(tycoon).includes('building'));
  assert.match(decision(tycoon, 'carry').answer, /what they built/);
  /* growing stronger during a wave survival round is not the same as keeping it */
  const waves = resolveFor('survival_horror_wave_horde_survival', { win: 'survive', progress: 'stronger' });
  assert.ok(!ids(waves).includes('saving'));
  assert.ok(ids(resolveFor('combat_elimination_deathmatch', { progress: 'keep' })).includes('saving'));
});

test('waves of enemies are pooled and get a Waves table; shooting pools projectiles', () => {
  const waves = resolveFor('survival_horror_wave_horde_survival', { win: 'survive', players: 'together-against-the-game' });
  assert.ok(waves.spawned.some((s) => s.what === 'Enemies' && s.pooled));
  assert.ok(waves.tables.some((t) => t.title === 'Waves'));
  assert.ok(resolveFor('combat_elimination_deathmatch').spawned.some((s) => s.what === 'Projectiles and effects' && s.pooled));
  assert.equal(decision(resolveFor('puzzle_escape_room'), 'pool').source, 'guess');
});

test('every decision the guide does not ask yet is a best guess, and the referee rule is always there', () => {
  const arch = resolveFor('party_prop_hunt');
  assert.equal(decision(arch, 'join').source, 'guess');
  assert.equal(decision(arch, 'disconnect').source, 'guess');
  assert.ok(decision(arch, 'referee'));
  assert.ok(decision(arch, 'break'), 'a round-based game gets a break between rounds');
  assert.equal(decision(resolveFor('sim_tycoon_tycoon'), 'break'), undefined, 'a game with no rounds gets no break');
});

test('the same design always gives the same architecture', () => {
  const a = resolveFor('survival_horror_wave_horde_survival', { win: 'survive', progress: 'stronger' });
  const b = resolveFor('survival_horror_wave_horde_survival', { win: 'survive', progress: 'stronger' });
  assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test('the document has an Architecture section before the device plan, built from blocks the page and PDF draw', () => {
  const record = applyDefaults({ ...emptyRecord(), gameTypeKey: 'party_prop_hunt', brandKey: 'original', setting: 'haunted-house', tone: 'tense-then-sudden', name: 'Dust Sheets' }, lib);
  const doc = buildGddDocument({ dataset, lib, record, date: '2026-12-08' });
  const order = doc.sections.map((s) => s.id);
  assert.ok(order.indexOf('architecture') > -1 && order.indexOf('architecture') < order.indexOf('systems'));
  const section = doc.sections.find((s) => s.id === 'architecture');
  const titles = section.blocks.map((b) => b.title);
  for (const t of ['Ground rules', 'Build decisions', 'Moving between states', 'Systems', 'Events', 'What is spawned', 'Content kept as data']) assert.ok(titles.includes(t), `missing block ${t}`);
  assert.ok(titles.some((t) => /^Game flow: /.test(t)));
  for (const b of section.blocks) assert.ok(['titled', 'table'].includes(b.type), `block type ${b.type} is one both renderers draw`);
  const decisions = section.blocks.find((b) => b.title === 'Build decisions');
  assert.ok(decisions.rows.every((r) => Object.values(SOURCE_LABELS).includes(r[2])), 'every decision row says where it came from');
  assert.equal(JSON.stringify(section).match(ENGINE_WORDS), null, 'the section names no engine');
});
