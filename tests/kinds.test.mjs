/**
 * The kinds of game (public/js/route/kinds.js, 2026-12-21): 110 kinds in 15 families, each on a real pack, with a valid answer
 * sheet, words that find its own example games, an icon with its three masks, and a way to pick it (chooseKind) that brings its
 * pack. Also the standing benchmark (tests/bench/kinds-benchmark.json) and the old packs that are now only a base.
 *
 * Run:  node tests/kinds.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FAMILIES, KINDS, KIND_BY_ID, PACK_DEFAULT_KIND, defaultKindOf, kindOfGame } from '../public/js/route/kinds.js';
import { archetypeOf, suggestAll } from '../public/js/route/suggest.js';
import { answerRows } from '../public/js/route/review.js';
import { chooseKind, choosePack, kindOf, kindChoices, applyGuesses, v2Sections, architectureOf, knownGame } from '../public/js/route/v2-route.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const qdata = JSON.parse(fs.readFileSync(path.join(root, 'public/data/architecture/questions.json'), 'utf8'));
const core = JSON.parse(fs.readFileSync(path.join(root, 'public/data/architecture/core.json'), 'utf8'));
const sheets = JSON.parse(fs.readFileSync(path.join(root, 'public/data/architecture/question-answers.json'), 'utf8'));
const arch = { qdata, core, sheets };
const Q = new Map(qdata.questions.map((q) => [q.id, q]));
const packs = new Set(qdata.packs.map((p) => p.id));

test('110 kinds in 15 families; every kind is in exactly one family and sits on a real pack', () => {
  assert.equal(KINDS.length, 110);
  assert.equal(FAMILIES.length, 15);
  const listed = FAMILIES.flatMap((f) => f.kinds);
  assert.equal(new Set(listed).size, 110);
  for (const k of KINDS) {
    assert.ok(listed.includes(k.id), k.id);
    assert.equal(FAMILIES.find((f) => f.kinds.includes(k.id)).id, k.family, `${k.id} family`);
    assert.ok(packs.has(k.pack), `${k.id} sits on ${k.pack}`);
    assert.ok(k.name && k.line && k.examples.length >= 2, `${k.id} has a name, a line and examples`);
  }
  for (const [pack, kind] of Object.entries(PACK_DEFAULT_KIND)) assert.equal(KIND_BY_ID.get(kind).pack, pack, `${pack} shows as ${kind}`);
  for (const p of packs) assert.ok(defaultKindOf(p), `every pack has a kind to show: ${p}`);
});

test('every kind\'s sheet is real answers to real questions, with 30 or more answers', () => {
  for (const k of KINDS) {
    const parts = k.sheet.split(';').map((s) => s.trim()).filter(Boolean);
    assert.ok(parts.length >= 30, `${k.id}: ${parts.length} answers`);
    for (const part of parts) {
      const [key, v] = part.split('=').map((s) => s.trim());
      const q = Q.get(key);
      assert.ok(q, `${k.id}: no question ${key}`);
      const ids = v.split('+');
      for (const id of ids) assert.ok(q.answers.some((a) => a.id === id), `${k.id}: ${key} has no answer ${id}`);
      if (!q.multi) assert.equal(ids.length, 1, `${k.id}: ${key} takes one answer`);
    }
    for (const s of k.signals) assert.ok(Q.get(s.q) && Q.get(s.q).answers.some((a) => a.id === s.a), `${k.id}: signal ${s.q}=${s.a}`);
  }
});

test('the words find each kind from its own example games, and a game laid out by hand is one kind at most', () => {
  const miss = [];
  for (const k of KINDS) for (const ex of k.examples) { const got = archetypeOf(ex); if (!got || got.id !== k.id) miss.push(`${ex} -> ${got && got.id}`); }
  assert.deepEqual(miss, []);
  const seen = new Map();
  for (const k of KINDS) for (const g of k.games) { assert.ok(sheets[g], `${k.id}: unknown game ${g}`); assert.ok(!seen.has(g), `${g} is in ${seen.get(g)} and ${k.id}`); seen.set(g, k.id); }
  assert.equal(kindOfGame('doom-eternal').id, 'solo-shooter');
  assert.equal(kindOfGame('dark-souls-3').id, 'soulslike');
});

test('plain descriptions land on their kind', () => {
  const cases = {
    'doom but with updated grpahics': 'solo-shooter',
    'a hard game like elden ring with bosses and stamina': 'soulslike',
    'a tower defense game where you build turrets along a path': 'tower-defence',
    'a match 3 puzzle like candy crush': 'match3',
    'an obby where you jump over lava': 'obby',
    'a farming game like stardew valley': 'life-sim',
    'a kart racer with items like mario kart': 'kart-racing',
    'a roblox tycoon where you buy droppers': 'ugc-tycoon'
  };
  for (const [text, want] of Object.entries(cases)) assert.equal((archetypeOf(text) || {}).id, want, text);
  const s = suggestAll(qdata.questions.map((q) => ({ ...q, key: q.id })), 'a hard game like elden ring with bosses and stamina');
  assert.ok(Object.keys(s).length >= 35, 'a kind fills most questions');
});

test('every kind has its icon and three masks on disk', () => {
  const dir = path.join(root, 'public/concepts/_media/choice-icons/route');
  for (const k of KINDS) for (const f of ['', '.mask-dark', '.mask-main', '.mask-light']) assert.ok(fs.existsSync(path.join(dir, `q-${k.id}${f}.webp`)), `q-${k.id}${f}.webp`);
});

test('picking a kind brings its pack; a pack alone shows its plainest kind, or the one the words name', () => {
  const a = { desc: 'a souls-like with a big sword', v2: { answers: {}, pack: null } };
  chooseKind(a, 'soulslike');
  assert.equal(a.v2.pack, 'action-rpg');
  assert.equal(kindOf(a).id, 'soulslike');
  chooseKind(a, 'kart-racing');
  assert.equal(a.v2.pack, 'racing');
  assert.equal(kindOf(a).id, 'kart-racing');
  choosePack(a, 'action-rpg');
  assert.equal(a.v2.kind, null, 'a new pack drops a kind from another pack');
  assert.equal(kindOf(a).id, 'soulslike', 'the words pick the kind on that pack');
  const b = { v2: { answers: {}, pack: 'board-puzzle' } };
  assert.equal(kindOf(b).id, 'match3', 'an older saved game on a base-only pack shows its kind');
  chooseKind(b, 'none');
  assert.equal(b.v2.pack, 'none');
  assert.equal(kindOf(b), null);
});

test('the AI\'s kind is taken with its pack, shows on the review screen and in the document', () => {
  const a = { desc: 'a hard fantasy game with bosses', band: 'solo', v2: { answers: {}, pack: null } };
  applyGuesses(arch, a, { kind: 'soulslike', packSure: true, why: { pack: 'You named Elden Ring' } });
  assert.equal(a.v2.pack, 'action-rpg');
  assert.equal(a.v2.kind, 'soulslike');
  const tile = answerRows(arch, a).find((x) => x.key === 'pack');
  assert.equal(tile.answer, 'Soulslike');
  assert.equal(tile.id, 'soulslike');
  assert.match(v2Sections(arch, a).find((s) => s.id === 'v2-pack').lines[0], /^Soulslike: /);
  assert.equal(architectureOf(arch, a).kind, 'soulslike');
  /* a solo game is never a team kind */
  const c = { band: 'solo', v2: { answers: {}, pack: null, playersId: 'solo' } };
  applyGuesses(arch, c, { kind: 'hero-shooter' });
  assert.equal(c.v2.pack, null);
});

test('a named game laid out by hand brings its kind', () => {
  const g = knownGame(arch, 'like dark souls 3 but in space');
  assert.equal(g.kind, 'soulslike');
  assert.equal(g.pack, 'action-rpg');
});

test('the kinds to offer: the words and the answers rank them, three at most on top', () => {
  const a = { desc: 'a kart racer with items and shortcuts', v2: { answers: { worldShape: 'track', activity: ['race'] }, pack: null } };
  const { top, ranked } = kindChoices(arch, a);
  assert.ok(top.length >= 1 && top.length <= 3);
  assert.equal(top[0].id, 'kart-racing');
  assert.equal(ranked.length, 110);
});

test('the standing benchmark: 629 games, each with a kind from the list', () => {
  const bench = JSON.parse(fs.readFileSync(path.join(root, 'tests/bench/kinds-benchmark.json'), 'utf8'));
  assert.ok(bench.games.length >= 600);
  for (const g of bench.games) assert.ok(KIND_BY_ID.has(g.v2), `${g.title}: ${g.v2}`);
});
