// The game plans explorer (public/architecture-explorer.html, js/architecture/explorer.js) turns each test game into a
// diagram of systems and lines, the things it has many of with their settings, and the rules it picks.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { graphFor, contentFor, ruleSettingsFor, tuningProblems, statsFor } from '../public/js/architecture/explorer.js';

const read = (p) => fs.readFileSync(new URL(`../public/${p}`, import.meta.url), 'utf8');
const arch = JSON.parse(read('data/architecture/core.json'));
const index = JSON.parse(read('data/architecture/tests/index.json'));
const ids = (index.games || index).map((g) => (typeof g === 'string' ? g : g.id));
const game = (id) => JSON.parse(read(`data/architecture/tests/${id}.json`));

test('every test game is listed and has a picture', () => {
  assert.ok(ids.length >= 10, 'ten games');
  for (const id of ids) {
    const g = game(id);
    const art = { card_board: 'puzzle_mystery' }[g.preset] || g.preset;
    assert.ok(fs.existsSync(new URL(`../public/concepts/_media/choice-icons/categories/c-${art}.webp`, import.meta.url)), `${id}: picture for ${g.preset}`);
  }
});

for (const id of ids) {
  test(`${id}: the diagram's lines join systems it draws, and say what goes which way`, () => {
    const { nodes, pairs } = graphFor(arch, game(id));
    const on = new Set(nodes.map((n) => n.id));
    assert.ok(nodes.length > 5, 'some systems');
    assert.ok(pairs.length > 5, 'some lines');
    assert.ok(!on.has('bus') && !on.has('links'), 'plumbing is not drawn as a box');
    for (const p of pairs) {
      assert.ok(on.has(p.a) && on.has(p.b) && p.a !== p.b, `${p.a} - ${p.b}`);
      assert.ok(p.items.length, 'a line carries something');
      for (const i of p.items) {
        assert.ok([p.a, p.b].includes(i.from) && [p.a, p.b].includes(i.to) && i.from !== i.to, 'each item goes one way along the line');
        assert.ok(['event', 'command', 'rule'].includes(i.kind) && i.label, i.label);
      }
    }
    assert.equal(new Set(pairs.map((p) => [p.a, p.b].sort().join('|'))).size, pairs.length, 'one line per pair');
  });

  test(`${id}: the things it has many of come with settings`, () => {
    const g = game(id);
    const tables = contentFor(arch, g);
    assert.ok(tables.length, 'some tables');
    for (const t of tables) {
      assert.ok(t.title && t.icon, t.id);
      assert.ok(t.settings.length, `${t.id} has settings`);
      assert.ok(t.settings.every((s) => s.name && !/[\s(]/.test(s.name)), `${t.id} setting names are clean`);
    }
    for (const r of ruleSettingsFor(arch, g)) assert.ok(r.name && Array.isArray(r.settings), r.rule);
  });
}

test('Kingdom Rush shows enemy settings and example enemies', () => {
  const t = contentFor(arch, game('kingdom-rush')).find((x) => x.id === 'EntityDefs');
  assert.ok(t, 'EntityDefs');
  assert.ok(t.rows.length > 0, 'example rows');
  // Health, speed and damage are not columns of the enemy: the card points to where each is tuned.
  const via = Object.fromEntries(t.via.map((v) => [v.field, v]));
  assert.ok(via.startAttributes.names.includes('health'), 'health is an attribute');
  assert.ok(via.movementProfile.settings.includes('speed'), 'speed is in the movement profile');
  assert.match(via.startAbilities.what, /damage/, 'damage comes through abilities');
  const fx = contentFor(arch, game('kingdom-rush')).find((x) => x.id === 'AbilityDefs').via.find((v) => v.table === 'EffectDefs');
  assert.ok(fx.settings.includes('amount'), 'an effect says how much damage');
});

test('the explorer page is linked from the test results', () => {
  assert.match(read('architecture-tests.html'), /href="architecture-explorer\.html"/);
  const page = read('architecture-explorer.html');
  for (const p of ['css/architecture-explorer.css', 'js/architecture/explorer.js']) {
    assert.ok(page.includes(p), p);
    assert.ok(fs.existsSync(new URL(`../public/${p}`, import.meta.url)), p);
  }
});

test('the tuning check catches made-up settings and broken references, and stats follow them', () => {
  const g = JSON.parse(JSON.stringify(game('kingdom-rush')));
  g.tuning = {
    AttributeDefs: [{ attribute: 'health', min: 0, max: 2000, default: 10 }],
    MovementDefs: [{ profileId: 'walker', speed: 1.2 }],
    EffectDefs: [{ effectId: 'claw', duration: 'instant', attribute: 'health', attributeChange: 'subtract', amount: 4 }],
    AbilityDefs: [{ abilityId: 'goblin-claw', cooldown: 1, effects: ['claw'] }],
    EntityDefs: [{ defId: 'goblin', startAttributes: { health: 20 }, movementProfile: 'walker', startAbilities: ['goblin-claw'] }],
    StructureDefs: [{ structureId: 'archer-1', cost: 70, entityDef: 'goblin' }]
  };
  assert.deepEqual(tuningProblems(arch, g), []);
  assert.deepEqual(statsFor(arch, g, 'StructureDefs', g.tuning.StructureDefs[0]), [['health', 20], ['speed', 1.2], ['damage', '4 every 1s (goblin-claw)']]);
  g.tuning.EntityDefs.push({ defId: 'orc', hp: 3, movementProfile: 'runner', startAttributes: { armour: 1 } }, { defId: 'goblin' }, { bounty: 1 });
  g.tuning.Nonsense = [];
  const say = tuningProblems(arch, g).map((p) => p.text).join('\n');
  for (const want of [/hp is not a setting of EntityDefs/, /movementProfile names runner/, /startAttributes names armour/, /defId goblin is given twice/, /gives no defId/, /Nonsense is not a table/]) assert.match(say, want);
});

for (const id of ids) {
  test(`${id}: every content table has real numbers, and they check out`, () => {
    const g = game(id);
    assert.deepEqual(tuningProblems(arch, g).map((p) => `${p.table} ${p.row}: ${p.text}`), []);
    const untuned = contentFor(arch, g).filter((t) => !t.tuned).map((t) => t.id);
    assert.deepEqual(untuned, [], 'tables without numbers');
    assert.ok(typeof g.tuningNote === 'string' && g.tuningNote.length > 20, 'says where the numbers come from');
    assert.ok(Array.isArray(g.tuningGaps), 'lists the settings it could not hold');
  });
}
