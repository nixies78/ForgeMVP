/**
 * Tests for the GDD content library (public/data/library/) and its assembler (public/js/gdd-library.js).
 *
 * The library is pre-written text that Forge combines into every GDD, so the checks that matter are
 * the ones no single reviewer can do by eye: every entry has every part in the right shape and inside
 * its word budget, the ids line up with the rest of the app's data, and **every combination the
 * library can make assembles** with nothing missing and no token left unfilled.
 *
 * Run:  node tests/library.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { loadLibrary, assembleGdd, checkLibrary, offered, scopeBand } from '../public/js/gdd-library.js';
import { slugify } from '../public/concepts/randomiser-1-slots/randomiser.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const randomiser = await readJson('public/data/randomiser.json');
const catalogue = await readJson('public/data/uefn_device_logic.json');

const ids = (kind) => Object.keys(lib[kind]);

test('every entry is well formed (parts, shapes, budgets, style)', () => {
  const problems = checkLibrary(lib);
  assert.deepEqual(problems, [], `\n  ${problems.join('\n  ')}`);
});

test('the library has the first batch', () => {
  for (const kind of ['gameType', 'setting', 'tone', 'world', 'players']) {
    assert.ok(ids(kind).length > 0, `${kind} has no entries`);
  }
  /* The reviewed tones are the randomiser's hooks, one each; the drafted ones (tones-drafted.json, 2026-12-06) are the
   * guide's own and not on the reel. */
  const reviewedTones = Object.values(lib.tone).filter((e) => e.source !== 'drafted');
  assert.equal(reviewedTones.length, randomiser.hooks.length, 'one reviewed tone per randomiser hook');
  assert.equal(ids('world').length, lib.recipes.vocab.world.length, 'one entry per world value');
  assert.equal(ids('players').length, lib.recipes.vocab.players.length, 'one entry per players value');
});

test('ids and labels line up with the rest of the app', () => {
  for (const id of ids('gameType')) assert.ok(catalogue.game_types[id], `${id} is not a catalogue game type`);
  for (const [id, e] of Object.entries(lib.setting)) {
    /* Drafted settings (the "Where is it set?" list) are the guide's own, not randomiser flavours: they must be in
     * a group instead (or be "Not sure yet" / "Describe your own"). guide-settings.test.mjs checks them. */
    if (e.source === 'drafted') {
      const grouped = lib.settingGroups.some((g) => g.settings.some((s) => s.id === id));
      assert.ok(grouped || ['not-sure-yet', 'your-own'].includes(id), `drafted setting ${id} is in no group`);
      continue;
    }
    const flavour = randomiser.flavours.find((f) => slugify(f.name) === id);
    assert.ok(flavour, `setting ${id} is not a randomiser flavour`);
    assert.equal(e.label, flavour.name, `setting ${id} label`);
    assert.equal(e.parts.phrase, flavour.phrase, `setting ${id} phrase must match the randomiser`);
  }
  for (const [id, e] of Object.entries(lib.tone)) {
    if (e.source === 'drafted') {
      assert.ok(lib.toneFamilies.some((f) => f.tones.includes(id)), `drafted tone ${id} is in no family`);
      continue;
    }
    const hook = randomiser.hooks.find((h) => slugify(h.name) === id);
    assert.ok(hook, `tone ${id} is not a randomiser hook`);
    assert.equal(e.label, hook.name, `tone ${id} label`);
  }
  for (const id of ids('world')) assert.ok(lib.recipes.vocab.world.includes(id), `world ${id}`);
  for (const id of ids('players')) assert.ok(lib.recipes.vocab.players.includes(id), `players ${id}`);
});

test('every font on the shortlist is open-licence and says it is untested until it is', () => {
  for (const f of lib.fonts.fonts) {
    assert.match(f.licence, /^(OFL-1\.1|Apache-2\.0)$/, `${f.family} licence`);
    assert.ok(['untested', 'works', 'fails'].includes(f.uefnImport), `${f.family} uefnImport`);
    assert.ok(f.voices.every((v) => lib.recipes.vocab.fontVoices.includes(v)), `${f.family} voices`);
  }
});

test('every combination the library can make assembles completely', () => {
  const sections = Object.keys(lib.recipes.recipes);
  let count = 0;
  const failures = [];
  for (const gameTypeKey of ids('gameType')) {
    for (const setting of ids('setting')) {
      for (const tone of ids('tone')) {
        for (const world of ids('world')) {
          for (const players of ids('players')) {
            for (const session of lib.recipes.vocab.session) {
              const record = { gameTypeKey, setting, brandKey: 'original', tone, world, players, session, playerCount: '5-10', experienceLevel: 'some' };
              const gdd = assembleGdd(lib, record);
              count++;
              if (failures.length > 5) continue;
              if (gdd.missing.length) failures.push(`${JSON.stringify(record)} missing ${gdd.missing}`);
              for (const s of sections) if (gdd.sections[s] === undefined) failures.push(`${gameTypeKey}+${setting}+${tone}: no ${s}`);
              const text = JSON.stringify(gdd.sections);
              const left = text.match(/\{[a-z]+\.[a-zA-Z]+\}/g);
              if (left) failures.push(`${gameTypeKey}+${setting}+${tone}: unfilled ${left}`);
            }
          }
        }
      }
    }
  }
  /* A brand takes the setting's place, so every brand is assembled with every game type and tone too. */
  for (const gameTypeKey of ids('gameType')) {
    for (const brandKey of ids('brand')) {
      for (const tone of ids('tone')) {
        const gdd = assembleGdd(lib, { gameTypeKey, brandKey, tone, world: 'one-arena', players: 'on-your-own', session: '5-15-minutes' });
        count++;
        if (gdd.missing.length) failures.push(`${gameTypeKey}+${brandKey}+${tone} missing ${gdd.missing}`);
        const left = JSON.stringify(gdd.sections).match(/\{[a-z]+\.[a-zA-Z]+\}/g);
        if (left) failures.push(`${gameTypeKey}+${brandKey}+${tone}: unfilled ${left}`);
      }
    }
  }
  assert.deepEqual(failures, []);
  assert.ok(count > 1000, `only ${count} combinations`);
});

test('the strapline follows the randomiser rule', () => {
  const gdd = assembleGdd(lib, { gameTypeKey: 'party_prop_hunt', setting: 'haunted-house', tone: 'tense-then-sudden', world: 'rooms-and-corridors', players: 'a-few-against-many', session: '5-15-minutes' });
  assert.equal(gdd.strapline, 'A Prop Hunt, set in a haunted house. Tense, then sudden.');
  assert.ok(gdd.sources.strapline.every((s) => /^[a-zA-Z]+\/[^@]+@\d+#\w+$/.test(s)), 'sources are kind/id@version#part');
});

test('pacing is labelled from the session length, never with minutes', () => {
  const base = { gameTypeKey: 'party_prop_hunt', setting: 'haunted-house', tone: 'tense-then-sudden', world: 'rooms-and-corridors', players: 'a-few-against-many' };
  const short = assembleGdd(lib, { ...base, session: 'under-5-minutes' }).sections.level.pacing.map((p) => p.label);
  const long = assembleGdd(lib, { ...base, session: 'longer-than-that' }).sections.level.pacing.map((p) => p.label);
  assert.equal(short[1], 'The first minute');
  assert.equal(long[0], 'The first session');
  assert.equal(short.length, 5);
});

test('a missing entry is reported, and its sections are left out rather than invented', () => {
  const gdd = assembleGdd(lib, { gameTypeKey: 'party_prop_hunt', setting: 'no-such-place', tone: 'tense-then-sudden', world: 'rooms-and-corridors', players: 'a-few-against-many', session: '5-15-minutes' });
  assert.ok(gdd.missing.includes('setting/no-such-place'));
  assert.equal(gdd.sections.art, undefined);
  assert.ok(gdd.sections.hook, 'sections that do not need the setting still assemble');
});

test('a brand takes the place of the setting', () => {
  const fake = { ...lib, brand: { lego: { ...lib.setting[ids('setting')[0]], id: 'lego', label: 'LEGO', parts: { ...lib.setting[ids('setting')[0]].parts, phrase: 'set in the world of LEGO' } } } };
  const gdd = assembleGdd(fake, { gameTypeKey: 'party_prop_hunt', setting: 'haunted-house', brandKey: 'lego', tone: 'tense-then-sudden', world: 'rooms-and-corridors', players: 'a-few-against-many', session: '5-15-minutes' });
  assert.match(gdd.strapline, /set in the world of LEGO/);
  assert.ok(gdd.sources.art.some((s) => s.startsWith('brand/lego@')));
});

test('the scope band follows the rule in recipes.json', () => {
  const type = { parts: { scope: 'small' } };
  assert.deepEqual(scopeBand(lib, { experienceLevel: 'some' }, type), { points: 1, label: 'A weekend' });
  assert.deepEqual(scopeBand(lib, { experienceLevel: 'beginner', team: 'solo', playerCount: '20-50' }, type), { points: 4, label: 'A few weeks' });
  assert.equal(scopeBand(lib, { experienceLevel: 'beginner', team: 'solo' }, { parts: { scope: 'large' } }).label, 'Longer');
});

test('creators are offered reviewed entries only; dev mode sees drafts too', () => {
  const sample = { tone: { a: { id: 'a', status: 'draft' }, b: { id: 'b', status: 'reviewed' } } };
  assert.deepEqual(offered(sample, 'tone').map((e) => e.id), ['b']);
  assert.deepEqual(offered(sample, 'tone', { devMode: true }).map((e) => e.id), ['a', 'b']);
});
