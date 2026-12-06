/**
 * The tone list (2026-12-06, Edward approved support/tone-proposal.md: "1 yes, 2 one page, 3 one tone, 4 yes"):
 * 19 tones in five families on one page, six of them drafted; one tone per game; new best guesses.
 *
 * Checks the 13 reviewed tones keep their ids and labels (saved games, links), the six drafted tones are complete and
 * marked, every tone sits in one family, the randomiser still offers only its 13 hooks, the guide and the AI chat
 * offer all 19, the moved best guesses, and that every new tone makes a full design document and PDF, travels in a
 * link and gets name ideas.
 *
 * Run:  node tests/tones.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { loadLibrary, assembleGdd } from '../public/js/gdd-library.js';
import { emptyRecord, applyDefaults, offeredIds, typeDefaults, recordToQuery, recordFromQuery } from '../public/js/design-record.js';
import { parseData } from '../public/js/guide/data.js';
import { buildGddDocument } from '../public/js/gdd-document.js';
import { renderGddPdf } from '../public/js/gdd-pdf.js';
import { suggestionsFor } from '../public/js/name-banks.js';
import { slugify } from '../public/concepts/randomiser-1-slots/randomiser.js';
import { loadChatContext, applyModelSet, buildSystemPrompt } from '../server/design-chat.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const read = (rel) => readFile(path.join(root, rel), 'utf8');

const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const randomiser = await readJson('public/data/randomiser.json');
const banks = await readJson('public/data/library/name-banks.json');

const REVIEWED = [
  'dry-and-deadpan', 'loud-and-stupid', 'punishing-and-proud-of-it', 'brutal-but-fair', 'cute-on-the-surface',
  'gentle-you-can-t-really-lose', 'cosy-and-unhurried', 'tense-then-sudden', 'slow-and-creeping', 'so-fast-you-barely-think',
  'chaotic-nobody-s-in-control', 'grand-and-serious', 'weird-played-straight'
];
const NEW = ['sweaty-and-competitive', 'steady-and-satisfying', 'better-with-friends', 'feel-like-a-hero', 'full-of-wonder', 'quiet-and-curious'];

test('19 tones: the 13 reviewed ones with their ids and labels, and six drafted ones, complete and marked', () => {
  assert.equal(Object.keys(lib.tone).length, 19);
  for (const id of REVIEWED) {
    assert.equal(lib.tone[id].status, 'reviewed', id);
    assert.notEqual(lib.tone[id].source, 'drafted', id);
  }
  assert.equal(lib.tone['punishing-and-proud-of-it'].label, 'Punishing, and proud of it', 'one punctuation, the comma, as the randomiser writes it');
  for (const id of NEW) {
    const e = lib.tone[id];
    assert.ok(e, id);
    assert.equal(e.source, 'drafted', id);
    assert.equal(e.reviewed, false, id);
    assert.notEqual(e.status, 'reviewed', id);
    const p = e.parts;
    for (const part of ['hookLine', 'lighting', 'pacingNote', 'music']) assert.ok(typeof p[part] === 'string' && p[part].length > 20, `${id} ${part}`);
    assert.ok(p.pillar.title && p.pillar.line, `${id} pillar`);
    assert.ok(p.awayFromDefault.fortnite && p.awayFromDefault.ours, `${id} awayFromDefault`);
  }
});

test('five families, in order, every tone in exactly one', () => {
  assert.deepEqual(lib.toneFamilies.map((f) => f.label), ['Fast and testing', 'Funny and wild', 'Dark and tense', 'Calm and friendly', 'Big and curious']);
  const all = lib.toneFamilies.flatMap((f) => f.tones);
  assert.equal(all.length, new Set(all).size, 'no tone twice');
  assert.deepEqual([...all].sort(), Object.keys(lib.tone).sort());
  for (const f of lib.toneFamilies) assert.ok(f.tones.length <= 4, `${f.label}: four tiles a row at most`);
});

test('the randomiser is unchanged: its hook reel offers the same 13 tones; the guide and the chat offer 19', async () => {
  const offered = offeredIds(lib, { dataset });
  assert.deepEqual([...offered.tones].sort(), [...REVIEWED].sort());
  assert.deepEqual(randomiser.hooks.map((h) => slugify(h.name)).sort(), [...REVIEWED].sort(), 'randomiser.json keeps its 13 hooks');
  assert.equal(offeredIds(lib, { dataset, devMode: true }).tones.size, 13, 'dev mode too');
  assert.match(await read('public/js/randomise-page.js'), /offered\.tones\.has\(e\.slug\)/);
  assert.equal(offered.toneChoices.size, 19);
  assert.match(await read('public/js/guide/screens/tone.js'), /\.toneChoices/);
});

test('the AI chat may set a new tone and lists all 19', async () => {
  const context = await loadChatContext(path.join(root, 'public'));
  const record = { ...emptyRecord(), gameTypeKey: 'combat_box_fights', brandKey: 'original' };
  const { record: next, refused } = applyModelSet(context, record, { tone: 'full-of-wonder' });
  assert.deepEqual(refused, []);
  assert.equal(next.tone, 'full-of-wonder');
  assert.deepEqual(applyModelSet(context, record, { tone: 'not-a-tone' }).refused, ['tone="not-a-tone"']);
  const prompt = buildSystemPrompt(context, record);
  for (const id of [...REVIEWED, ...NEW]) assert.ok(prompt.includes(`${id}: `), `chat prompt lists ${id}`);
});

test('the best guesses moved as agreed, and the rest stayed', () => {
  const tone = (key) => (typeDefaults(lib, key) || {}).tone;
  const want = {
    combat_box_fights: 'sweaty-and-competitive', combat_zone_wars: 'sweaty-and-competitive', sports_racing_team_sports: 'sweaty-and-competitive',
    sim_tycoon_tycoon: 'steady-and-satisfying', sim_tycoon_idle_game: 'steady-and-satisfying', sim_tycoon_incremental_clicker: 'steady-and-satisfying',
    puzzle_escape_room: 'quiet-and-curious', puzzle_mystery_logic_puzzle: 'quiet-and-curious', puzzle_mystery_investigation_detective: 'quiet-and-curious',
    social_roleplay_social_hangout: 'better-with-friends', adventure_action_rpg: 'feel-like-a-hero', adventure_rpg_boss_rush: 'feel-like-a-hero',
    adventure_rpg_open_world_questing: 'full-of-wonder',
    /* unchanged */
    combat_team_elimination: 'brutal-but-fair', sports_circuit_racing: 'so-fast-you-barely-think', sim_tycoon_farming_life_sim: 'cosy-and-unhurried',
    survival_horror_chase: 'slow-and-creeping', party_prop_hunt: 'chaotic-nobody-s-in-control', platforming_deathrun_obby: 'loud-and-stupid'
  };
  for (const [key, id] of Object.entries(want)) assert.equal(tone(key), id, key);
  const record = applyDefaults({ ...emptyRecord(), gameTypeKey: 'sim_tycoon_tycoon', brandKey: 'original' }, lib);
  assert.equal(record.tone, 'steady-and-satisfying', 'a new design starts from the moved best guess');
});

test('every new tone makes a full design document and PDF, travels in a link, and gets name ideas', () => {
  for (const tone of NEW) {
    const record = applyDefaults({ ...emptyRecord(), gameTypeKey: 'combat_box_fights', brandKey: 'original', setting: 'suburbs', tone, experienceLevel: 'some' }, lib);
    const gdd = assembleGdd(lib, record);
    assert.deepEqual(gdd.missing, [], `${tone}: nothing missing`);
    const doc = buildGddDocument({ dataset, lib, record, edits: {}, authored: {}, signoff: null });
    const text = JSON.stringify(doc);
    assert.ok(text.includes(lib.tone[tone].parts.pillar.title), `${tone}: pillar in the document`);
    assert.ok(text.includes(lib.tone[tone].parts.music.slice(0, 30)), `${tone}: music in the document`);
    const pdf = Buffer.from(renderGddPdf(doc, {}));
    assert.ok(pdf.length > 5000 && pdf.subarray(0, 5).toString() === '%PDF-', `${tone}: PDF`);
    assert.equal(recordFromQuery(`?${recordToQuery(record)}`, { dataset, lib }).record.tone, tone, `${tone}: link`);
    assert.equal(suggestionsFor(banks, record, 0).length, 3, `${tone}: three name ideas`);
  }
  /* A saved game or link with one of the 13 old ids still reads. */
  for (const tone of REVIEWED) assert.equal(recordFromQuery(`from=guided&gameTypeKey=combat_box_fights&tone=${tone}`, { dataset, lib }).record.tone, tone);
});

test('the screen: one page, five labelled rows of compact tiles, the usual tone at the top with Use this', async () => {
  const screen = await read('public/js/guide/screens/tone.js');
  assert.match(screen, /pageTitle\('How should it feel to play\?', \{ className: 'is-oneline' \}\)/);
  assert.match(screen, /lib\.toneFamilies/);
  assert.match(screen, /label: 'Use this'/);
  assert.match(screen, /actions\.chooseTone\(id\)/);
  assert.match(screen, /'aria-live': 'polite'/);
  const css = await read('public/css/guide.css');
  assert.match(css, /\.g-tone-row \{ display: grid; grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/);
  for (const id of NEW) for (const s of ['', '.mask-dark', '.mask-main', '.mask-light']) await access(path.join(root, `public/concepts/_media/choice-icons/tones/t-${id}${s}.webp`));
  for (const f of lib.toneFamilies) for (const s of ['', '.mask-dark', '.mask-main', '.mask-light']) await access(path.join(root, `public/concepts/_media/choice-icons/tones/f-${f.id}${s}.webp`));
  for (const id of REVIEWED) await access(path.join(root, `public/concepts/_media/randomiser/hooks/${id}.webp`));
});
