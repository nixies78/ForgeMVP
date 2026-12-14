// The engine-neutral game architecture (public/data/architecture/core.json, draft v0.4) keeps its own rules for every
// game type and every module on its own; the checker (public/js/architecture/check.js) catches each kind of break;
// and every test game in public/data/architecture/tests/ is well formed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { expand, applyInstance, check, checkInstance, presetModules, closeModules, activeSystems, edgesFor, ownersOf, handlersOf, homeOf, roleOf } from '../public/js/architecture/check.js';

const arch = JSON.parse(fs.readFileSync(new URL('../public/data/architecture/core.json', import.meta.url), 'utf8'));
const copy = () => JSON.parse(JSON.stringify(arch));
const all = presetModules(arch, 'all');
const rulesOf = (r) => r.errors.map((e) => e.rule);
const sys = (a, id) => a.systems.find((s) => s.id === id);
const say = (r) => r.errors.map((e) => e.text).join('\n');

test('the model keeps its rules with every module on', () => {
  const r = check(arch, all);
  assert.deepEqual(r.errors, [], say(r));
  assert.deepEqual(r.warnings, [], r.warnings.map((e) => e.text).join('\n'));
});

test('the core alone keeps its rules', () => {
  const r = check(arch, []);
  assert.deepEqual(r.errors, [], say(r));
  for (const id of ['director', 'flow', 'clock', 'bus', 'players', 'entities', 'tags', 'save']) assert.ok(r.active.includes(id), id);
});

for (const p of arch.presets) {
  test(`the model keeps its rules for a ${p.name} game`, () => {
    const r = check(arch, p.modules);
    assert.deepEqual(r.errors, [], say(r));
  });
}

for (const m of arch.modules) {
  test(`the ${m.name} module works on its own`, () => assert.deepEqual(check(arch, [m.id]).errors, [], say(check(arch, [m.id]))));
}

test('every piece of data has one owner and every command one handler', () => {
  for (const [d, owners] of ownersOf(arch)) assert.equal(owners.length, 1, `${d}: ${owners.join(', ')}`);
  for (const [c, h] of handlersOf(arch)) assert.equal(h.length, 1, `${c}: ${h.join(', ')}`);
});

test('modules bring in what they require', () => {
  const { modules, broughtBy } = closeModules(arch, ['combat']);
  for (const m of ['abilities', 'vitals', 'attributes']) assert.ok(modules.includes(m), m);
  assert.equal(broughtBy.get('abilities'), 'combat');
});

test('only the ports, capabilities, roles and homes name an engine', () => {
  const text = JSON.stringify({ ...arch, ports: [], capabilities: [], capabilityKey: {}, roles: [], homes: [], engines: [], _note: '' });
  assert.doesNotMatch(text, /\b(UEFN|Verse|Fortnite|Unreal|Unity|Godot|device)\b/i);
  const engines = arch.engines.map((e) => e.id);
  for (const p of arch.ports) for (const e of engines) assert.ok(p.targets[e], `${p.id} has an adapter for ${e}`);
  for (const r of arch.roles) for (const e of engines) assert.ok(r[e], `role ${r.id} names a home in ${e}`);
  for (const c of arch.capabilities) for (const e of engines) assert.ok(['yes', 'partial', 'build', 'no'].includes(c[e]), `${c.id} ${e}`);
});

test('every system has an engine role and every piece of data a home in every engine', () => {
  for (const s of arch.systems) for (const e of arch.engines) assert.ok(roleOf(arch, s, e.id), `${s.id} in ${e.id}`);
  for (const d of arch.data) for (const e of arch.engines) assert.ok(homeOf(arch, d, e.id), `${d.id} in ${e.id}`);
});

test('a smaller game drops the modules it does not use', () => {
  const sports = activeSystems(arch, presetModules(arch, 'sports_racing')).map((s) => s.id);
  assert.ok(!sports.includes('combat') && !sports.includes('economy') && !sports.includes('ai'));
  assert.ok(sports.includes('racing') && sports.includes('vehicles') && sports.includes('space'));
});

test('event and command arrows run the right way', () => {
  const { events, commands } = edgesFor(arch, activeSystems(arch, all));
  assert.ok(events.find((x) => x.from === 'scoring' && x.to === 'win').events.includes('ScoreChanged'));
  assert.ok(commands.find((x) => x.from === 'shop' && x.to === 'economy').commands.includes('SpendCurrency'));
});

test('an engine that cannot do what a game needs refuses it', () => {
  const r = check(arch, ['production'], { target: 'uefn', needs: ['many-entities'] });
  assert.ok(rulesOf(r).includes('ports'), say(r));
  assert.deepEqual(check(arch, ['production'], { target: 'unity', needs: ['many-entities'] }).errors, []);
});

/* ---- the checker catches each kind of break ---- */

test('catches two owners', () => {
  const a = copy();
  sys(a, 'scoring').owns.push('Outcome');
  assert.ok(rulesOf(check(a, all)).includes('one-owner'));
});

test('catches a command with two handlers', () => {
  const a = copy();
  sys(a, 'scoring').handles.push('SpendCurrency');
  assert.ok(rulesOf(check(a, all)).includes('messages'));
});

test('catches a system calling another system', () => {
  const a = copy();
  sys(a, 'win').uses.push('scoring');
  assert.ok(rulesOf(check(a, all)).includes('messages'));
});

test('catches a module system reaching into a core system that is not a service', () => {
  const a = copy();
  sys(a, 'pickups').uses.push('entities');
  assert.ok(rulesOf(check(a, all)).includes('messages'));
});

test('catches presentation announcing facts or reading server data', () => {
  const a = copy();
  sys(a, 'hud').emits = ['ScoreChanged'];
  sys(a, 'hud').reads.push('AiState');
  const rules = rulesOf(check(a, all));
  assert.ok(rules.includes('layers') && rules.includes('state'));
});

test('catches round state that cannot be reset, and saved data that cannot be saved', () => {
  const a = copy();
  sys(a, 'shop').implements = [];
  sys(a, 'progression').implements = [];
  const rules = rulesOf(check(a, all));
  assert.ok(rules.includes('reset') && rules.includes('save'));
});

test('catches data nothing can ever change, and timed data nothing ticks', () => {
  const a = copy();
  sys(a, 'racing').listens = [];
  sys(a, 'racing').handles = []; // v1.2: racing handles PassCheckpoint, so RaceState is only stuck without it
  sys(a, 'clock').ticks = false;
  const r = check(a, all);
  assert.equal(r.errors.filter((e) => e.rule === 'write-path').length, 2, say(r));
});

test('catches a command sent to a module the game does not have', () => {
  const a = copy();
  sys(a, 'objectives').sends = ['AwardPoints'];
  const r = check(a, ['objectives']);
  assert.ok(rulesOf(r).includes('complete'), say(r));
});

test('catches unknown names', () => {
  const a = copy();
  sys(a, 'hud').listens.push('Teleported');
  sys(a, 'win').reads.push('NoSuchThing');
  a.modules[0].requires.push('nope');
  const r = check(a, all);
  assert.ok(rulesOf(r).includes('names'), say(r));
});

/* ---- one game's instance ---- */

const tiny = { id: 't', name: 'Tiny', engine: 'godot', modules: ['grid', 'scoring', 'win'], strategies: ['grid-lines', 'points-lines', 'win-first-to'] };

test('a small instance checks clean and reports how much of the model it uses', () => {
  const r = checkInstance(arch, tiny);
  assert.deepEqual(r.errors, [], say(r));
  assert.ok(r.usedPercent > 0 && r.usedPercent < 50);
});

test('an instance can add its own system, and the same rules apply to it', () => {
  const ok = { ...tiny, extensions: [
    { kind: 'data', id: 'DropSpeed', lifetime: 'round', authority: 'replicated', keyedBy: 'game', fields: ['ms'] },
    { kind: 'system', id: 'gravity', name: 'Gravity', instance: 'game', role: 'rules-authority', phase: 'simulation', ticks: true, owns: ['DropSpeed'], sends: ['MoveOnGrid'], uses: ['clock'], implements: ['resettable'] }
  ] };
  assert.deepEqual(checkInstance(arch, ok).errors, [], say(checkInstance(arch, ok)));
  const bad = JSON.parse(JSON.stringify(ok));
  bad.extensions[1].implements = [];
  assert.ok(rulesOf(checkInstance(arch, bad)).includes('reset'));
});

test('an instance that keeps data between sessions needs an owner that can save it', () => {
  assert.ok(rulesOf(checkInstance(arch, { ...tiny, lifetimes: { Scores: 'saved' } })).includes('save'));
  assert.deepEqual(checkInstance(arch, { ...tiny, modules: [...tiny.modules, 'inventory'], lifetimes: { Inventories: 'saved' } }).errors, []);
});

test('an instance cannot pick a rule from a module it does not have', () => {
  assert.ok(rulesOf(checkInstance(arch, { ...tiny, strategies: ['win-race'] })).includes('modules'));
});

/* ---- v0.3: scopes, open categories, replies, network models, visibility, blind spots ---- */

test('data that resets with any scope needs an owner that can be reset', () => {
  const a = copy();
  sys(a, 'cards').implements = ['serializable'];
  const r = check(a, ['cards']);
  assert.ok(r.errors.some((e) => e.rule === 'reset' && /encounter/.test(e.text)), say(r));
});

test('a game can move data to its own scope', () => {
  const r = checkInstance(arch, { ...tiny, modules: [...tiny.modules, 'economy'], lifetimes: { Wallets: 'run' } });
  assert.deepEqual(r.errors, [], say(r));
});

test('an extension event tagged with a category is heard without editing the model', () => {
  const inst = { ...tiny, modules: [...tiny.modules, 'objectives'], extensions: [
    { kind: 'event', id: 'GemFound', payload: ['playerId'], tags: ['progress'] },
    { kind: 'system', id: 'gems', name: 'Gems', instance: 'game', role: 'component', phase: 'rules', handles: [], listens: ['CellsCleared'], emits: ['GemFound'] }
  ] };
  const r = checkInstance(arch, inst);
  assert.deepEqual(r.errors, [], say(r));
  assert.ok(!r.notes.some((n) => /GemFound/.test(n.text)), 'objectives and scoring hear it');
});

test('an extension screen that replaces a model screen takes its place; one that does not is flagged', () => {
  const screen = { kind: 'system', id: 'pad', name: 'Pad controls', layer: 'presentation', instance: 'player', role: 'controller', sendsAny: ['input'], uses: ['input'] };
  const twin = checkInstance(arch, { ...tiny, extensions: [screen] });
  assert.ok(twin.warnings.some((w) => /beside the model/.test(w.text)));
  const swapped = checkInstance(arch, { ...tiny, extensions: [{ ...screen, replaces: 'controller' }] });
  assert.ok(!swapped.active.includes('controller') && swapped.active.includes('pad'), say(swapped));
});

test('a network model the engine cannot do is refused', () => {
  const inst = { id: 'n', name: 'Net', engine: 'uefn', modules: ['online', 'motion'], strategies: ['net-predicted', 'move-physics'] };
  assert.ok(rulesOf(checkInstance(arch, inst)).includes('ports'));
  assert.ok(!rulesOf(checkInstance(arch, { ...inst, engine: 'ue' })).includes('ports'));
});

test('data seen by a group needs the engine to hide data per player', () => {
  const r = check(arch, ['roles'], { target: 'godot' });
  assert.ok(r.capabilities.some((c) => c.id === 'hidden-info'));
});

test('reading data from a module that is off is flagged unless the read is optional', () => {
  const a = copy();
  sys(a, 'racing').reads.push('Teams');
  assert.ok(check(a, ['racing']).warnings.some((w) => /Teams/.test(w.text)));
  assert.ok(!check(arch, ['win']).warnings.some((w) => /reads/.test(w.text)), 'win reads scores and lives only if they exist');
});

test('the world can be saved', () => {
  const r = checkInstance(arch, { ...tiny, lifetimes: { EntityRegistry: 'saved', RandomStreams: 'saved' } });
  assert.deepEqual(r.errors, [], say(r));
});

/* ---- v0.4: data categories, rule settings, per-entity lifetimes, fallbacks, open content ---- */

test('a game\'s own data tagged for the HUD is read by the HUD', () => {
  const r = checkInstance(arch, { ...tiny, extensions: [
    { kind: 'data', id: 'Combo', lifetime: 'round', authority: 'replicated', keyedBy: 'game', fields: ['n'], tags: ['hud'] },
    { kind: 'system', id: 'combo', name: 'Combo', instance: 'game', role: 'component', phase: 'rules', owns: ['Combo'], listens: ['CellsCleared'], implements: ['resettable'] }
  ] });
  assert.deepEqual(r.errors, [], say(r));
  const hud = expand(applyInstance(arch, { ...tiny, extensions: [{ kind: 'data', id: 'Combo', lifetime: 'round', authority: 'replicated', keyedBy: 'game', tags: ['hud'] }] }).arch).systems.find((x) => x.id === 'hud');
  assert.ok(hud.reads.includes('Combo'));
});

test('rule settings are checked', () => {
  const base = { ...tiny, modules: [...tiny.modules, 'vitals'], strategies: ['grid-lines', 'points-lines', 'win-any'] };
  assert.deepEqual(checkInstance(arch, { ...base, ruleSettings: { 'win-any': { rules: ['win-board-full', 'win-first-to'] } } }).errors, []);
  assert.ok(rulesOf(checkInstance(arch, { ...base, ruleSettings: { 'win-any': { rules: ['win-race'] } } })).includes('configurable'));
  assert.ok(rulesOf(checkInstance(arch, { ...base, ruleSettings: { 'win-any': { rules: ['points-lines'] } } })).includes('configurable'));
  assert.ok(checkInstance(arch, base).warnings.some((w) => w.rule === 'configurable'), 'a rule that takes settings but gets none is flagged');
});

test('per-entity data can last a run for the player and end with each enemy', () => {
  const r = checkInstance(arch, { ...tiny, modules: [...tiny.modules, 'attributes'], lifetimes: { AttributeState: { default: 'entity', player: 'run' } } });
  assert.deepEqual(r.errors, [], say(r));
});

test('a named fallback turns a refusal into a warning', () => {
  const inst = { id: 'v', name: 'V', engine: 'uefn', modules: ['vision'] };
  assert.ok(rulesOf(checkInstance(arch, inst)).includes('ports'));
  const r = checkInstance(arch, { ...inst, fallbacks: { 'per-player-vision': 'a dark vignette in each player\'s UI' } });
  assert.ok(!rulesOf(r).includes('ports') && r.warnings.some((w) => /falls back/.test(w.text)));
});

test('a game\'s own content table needs no owner of its own', () => {
  const r = checkInstance(arch, { ...tiny, extensions: [{ kind: 'data', id: 'BoonDefs', lifetime: 'content', authority: 'replicated', keyedBy: 'game', fields: ['boonId'] }] });
  assert.deepEqual(r.errors, [], say(r));
});

test('AI can decide without movement or pathfinding (turn-based)', () => {
  assert.deepEqual(check(arch, ['ai', 'turns']).errors, []);
  assert.ok(!check(arch, ['ai']).modules.includes('motion'));
});

test('the settle order must name systems the game has', () => {
  assert.ok(rulesOf(checkInstance(arch, { ...tiny, settleOrder: { day: ['calendar'] } })).includes('names'));
  assert.deepEqual(checkInstance(arch, { ...tiny, modules: [...tiny.modules, 'tilemap'], settleOrder: { round: ['tilemap', 'scoring'] } }).errors, []);
});

test('a contract a system only uses optionally does not ask the game to pick a rule', () => {
  const r = checkInstance(arch, tiny);
  assert.ok(!r.warnings.some((w) => /settle/i.test(w.text)), say(r));
});

/* ---- v0.5: links, game tags, fallbacks that say what they turn off, event order ---- */

test('a module\'s link wires one system\'s event to another\'s command', () => {
  const inst = { id: 'td', name: 'TD', engine: 'godot', modules: ['lanes', 'vitals', 'entities'].filter((m) => arch.modules.some((x) => x.id === m)), links: ['lanes.leak-life', 'lanes.leak-despawn'] };
  const r = checkInstance(arch, inst);
  assert.deepEqual(r.errors, [], say(r));
  assert.equal(r.links.length, 2);
  const { arch: a } = applyInstance(arch, inst);
  const linker = a.systems.find((s) => s.id === 'links');
  assert.deepEqual(linker.listens, ['LaneEnded']);
  assert.deepEqual(linker.sends.sort(), ['DespawnEntity', 'LoseLife']);
});

test('a link must name real things, from modules the game has, and is warned about if it can never fire', () => {
  assert.ok(rulesOf(checkInstance(arch, { ...tiny, links: ['lanes.no-such-link'] })).includes('names'));
  assert.ok(rulesOf(checkInstance(arch, { ...tiny, links: ['lanes.leak-life'] })).includes('modules'));
  assert.ok(rulesOf(checkInstance(arch, { ...tiny, links: [{ on: 'NoSuchEvent', send: 'AwardPoints' }] })).includes('names'));
  const quiet = checkInstance(arch, { ...tiny, links: [{ on: 'WaveCleared', send: 'AwardPoints' }] });
  assert.ok(quiet.warnings.some((w) => w.rule === 'linked'), 'nothing in the game announces WaveCleared');
  const unhandled = checkInstance(arch, { ...tiny, links: [{ on: 'CellsCleared', send: 'GrantCurrency' }] });
  assert.ok(rulesOf(unhandled).includes('complete'), 'a link that sends a command nothing handles is an error');
});

test('a hazard can kill on touch without health or attributes', () => {
  const r = checkInstance(arch, { id: 'p', name: 'P', engine: 'unity', modules: ['hazards', 'vitals'], links: ['hazards.kill'] });
  assert.deepEqual(r.errors, [], say(r));
  assert.ok(!r.modules.includes('attributes'));
});

test('a game can tag the model\'s data so the model HUD reads it', () => {
  const inst = { ...tiny, modules: [...tiny.modules, 'motion'], tags: { data: { Motion: ['hud'] } } };
  const { arch: a } = applyInstance(arch, inst);
  assert.ok(expand(a).systems.find((s) => s.id === 'hud').reads.includes('Motion'));
  assert.ok(rulesOf(checkInstance(arch, { ...tiny, tags: { data: { NoSuchData: ['hud'] } } })).includes('names'));
  const leak = checkInstance(arch, { ...tiny, modules: [...tiny.modules, 'zones'], tags: { data: { ZoneOccupancy: ['hud'] } } });
  assert.ok(rulesOf(leak).includes('state'), 'tagging server-only data for the HUD is refused');
});

test('room occupancy is server-only, so a hidden-information game does not leak who is where', () => {
  const zo = arch.data.find((d) => d.id === 'ZoneOccupancy');
  assert.equal(zo.authority, 'server');
  assert.ok(!(zo.tags || []).includes('hud'));
});

test('a fallback should say what it turns off, and the checker lists it', () => {
  const inst = { id: 'v', name: 'V', engine: 'uefn', modules: ['vision'] };
  const loose = checkInstance(arch, { ...inst, fallbacks: { 'per-player-vision': 'a vignette' } });
  assert.ok(loose.warnings.some((w) => /does not say what it turns off/.test(w.text)));
  const r = checkInstance(arch, { ...inst, fallbacks: { 'per-player-vision': { to: 'a vignette', disables: ['vision'] } } });
  assert.deepEqual(r.errors, [], say(r));
  assert.ok(r.notes.some((n) => /vision does nothing/.test(n.text)));
  assert.ok(rulesOf(checkInstance(arch, { ...inst, fallbacks: { 'per-player-vision': { to: 'x', disables: ['NoSuchThing'] } } })).includes('names'));
});

test('the event order must name systems that react to that event', () => {
  assert.deepEqual(checkInstance(arch, { ...tiny, eventOrder: { ZoneEntered: ['scoring'] } }).errors.filter((e) => e.rule === 'linked'), []);
  assert.ok(rulesOf(checkInstance(arch, { ...tiny, eventOrder: { CellsCleared: ['win'] } })).includes('linked'));
});

test('the event order counts a system that hears the event by its tag', () => {
  const tagged = arch.events.find((e) => (e.tags || []).includes('progress') && arch.systems.find((s) => s.id === 'scoring').hears.includes('progress'));
  const r = checkInstance(arch, { ...tiny, eventOrder: { [tagged.id]: ['scoring'] } });
  assert.deepEqual(r.errors.filter((e) => e.rule === 'linked'), [], say(r));
});

test('bulk networks move items into containers by command, not by writing them', () => {
  const bulk = arch.systems.find((s) => s.id === 'bulk');
  assert.ok(!(bulk.owns || []).includes('Inventories'));
  assert.ok(bulk.sends.includes('TransferItems'));
  assert.deepEqual(check(arch, ['bulk']).errors, []);
});

test('every input command carries the frame it was made on', () => {
  arch.commands.filter((c) => (c.tags || []).includes('input')).forEach((c) => assert.ok(c.payload.includes('frame'), c.id));
});

/* ---- v0.6: richer links, tallies, payouts, encounters, reveals, director ---- */

const td = { id: 'td', name: 'TD', engine: 'godot', modules: ['lanes', 'vitals', 'economy'] };

test('a link can set fixed values, map fields and compute, and the checker checks the field names', () => {
  const good = checkInstance(arch, { ...td, links: [{ on: 'LaneEnded', send: 'LoseLife', set: { pool: 'game' }, map: { count: 'EntityDefs.livesCost' }, order: 1 }] });
  assert.deepEqual(good.errors, [], say(good));
  assert.ok(rulesOf(checkInstance(arch, { ...td, links: [{ on: 'LaneEnded', send: 'LoseLife', set: { nosuch: 1 } }] })).includes('linked'));
  assert.ok(rulesOf(checkInstance(arch, { ...td, links: [{ on: 'LaneEnded', send: 'LoseLife', map: { count: 'event.nosuch' } }] })).includes('linked'));
  assert.ok(rulesOf(checkInstance(arch, { ...td, links: [{ on: 'LaneEnded', send: 'LoseLife', expr: { count: 'NoSuchData.x + 1' } }] })).includes('names'));
  assert.ok(rulesOf(checkInstance(arch, { ...td, links: [{ on: 'LaneEnded', send: 'LoseLife', forEach: 'planet' }] })).includes('linked'));
});

test('a game can adjust a module\'s link, and a condition in plain words is flagged', () => {
  const r = checkInstance(arch, { ...td, links: [{ use: 'lanes.leak-life', if: { reads: ['Lives'], test: 'Lives.left > 0' }, map: { count: 'EntityDefs.livesCost' } }] });
  assert.deepEqual(r.errors, [], say(r));
  assert.equal(r.links[0].module, 'lanes');
  assert.ok(r.links[0].adjusted);
  const loose = checkInstance(arch, { ...td, links: [{ on: 'LaneEnded', send: 'LoseLife', if: 'when it feels right' }] });
  assert.ok(loose.notes.some((n) => /plain words/.test(n.text)));
});

test('tallies work without scoring, and keep a saved best', () => {
  const r = checkInstance(arch, { id: 'c', name: 'C', engine: 'unity', modules: ['tallies'] });
  assert.deepEqual(r.errors, [], say(r));
  assert.ok(!r.modules.includes('scoring'));
  assert.equal(arch.data.find((d) => d.id === 'TallyBests').lifetime, 'saved');
});

test('a payout rule fills the outcome, and an encounter needs no waves', () => {
  assert.ok(arch.strategies.some((s) => s.implements === 'payoutrule'));
  const r = checkInstance(arch, { ...tiny, modules: [...tiny.modules, 'encounters', 'runmap'], strategies: [...tiny.strategies, 'payout-table'], ruleSettings: { 'payout-table': { reads: ['Scores'], grades: '3 stars at 1000' } } });
  assert.deepEqual(r.errors, [], say(r));
  assert.ok(!r.modules.includes('waves'));
});

test('two things of the same kind cannot share a name', () => {
  const a = copy();
  a.systems.push({ ...a.systems.find((s) => s.id === 'pacing') });
  assert.ok(check(a, []).errors.some((e) => /share the name pacing/.test(e.text)));
});

test('reveals, the director and batched commands', () => {
  assert.deepEqual(check(arch, ['reveals', 'zones']).errors, []);
  assert.deepEqual(check(arch, ['director']).errors, []);
  assert.equal(arch.data.find((d) => d.id === 'Reveals').authority, 'owner');
  assert.ok(arch.commands.find((c) => c.id === 'TransferItems').batch);
  assert.ok(arch.commands.some((c) => c.id === 'MoveToLocation') && !arch.commands.some((c) => c.id === 'MovePlayerTo'));
});

/* ---- v0.7: the expression language, field checks, dry runs ---- */

test('the expression language reads events, rows and data rows, and always finishes', async () => {
  const { run, parse, refsOf } = await import('../public/js/architecture/expr.js');
  const state = { Lives: { pool: 'game', left: 3 }, EntityDefs: [{ defId: 'orc', bounty: 12 }], Tallies: [{ for: 'p1', name: 'level', value: 4 }, { for: 'p1', name: 'lines', value: 9 }], Tags: [{ entityId: 'e1', tags: ['Hunting'] }] };
  const ctx = { event: { defId: 'orc', by: 'p1', a: 'e1' }, state };
  assert.equal(run('Lives.left + 1', ctx), 4);
  assert.equal(run('EntityDefs[event.defId].bounty', ctx), 12);
  assert.equal(run("Tallies[event.by]['level'].value", ctx), 4);
  assert.equal(run("count(Tallies['p1'])", ctx), 2);
  assert.equal(run("if(Lives.left > 2, 'ok', 'low')", ctx), 'ok');
  assert.equal(run("hasTag(event.a, 'Hunting') and floor(7 / 2) == 3", ctx), true);
  assert.throws(() => parse('Lives.left +'));
  assert.throws(() => parse('launch(1)'), /no function/);
  assert.throws(() => parse('event.x has tag y'));
  assert.deepEqual(refsOf(parse('EntityDefs[event.defId].bounty')).map((r) => `${r.head}.${r.field}`), ['EntityDefs.bounty', 'event.defId']);
});

test('the checker parses link expressions and checks every field they read', () => {
  const at = (l) => rulesOf(checkInstance(arch, { ...td, links: [l] }));
  assert.ok(at({ on: 'LaneEnded', send: 'LoseLife', if: { test: 'event.pathId has tag x' } }).includes('linked'), 'does not parse');
  assert.ok(at({ on: 'LaneEnded', send: 'LoseLife', map: { count: 'EntityDefs.nosuch' } }).includes('linked'), 'no such data field');
  assert.ok(at({ on: 'LaneEnded', send: 'LoseLife', map: { count: 'row.playerId' } }).includes('linked'), 'row without forEach');
  assert.deepEqual(checkInstance(arch, { ...td, links: [{ on: 'LaneEnded', send: 'LoseLife', map: { count: 'EntityDefs[event.entityId].livesCost' }, if: { reads: ['Lives'], test: 'Lives.left > 0' } }] }).errors, []);
});

test('a dry run plays sample events through the links, in order, per row', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { ...td, modules: [...td.modules, 'entities'].filter((m) => arch.modules.some((x) => x.id === m)), links: [
    { id: 'pay', on: 'LaneEnded', send: 'GrantCurrency', forEach: 'player', set: { currency: 'gold' }, expr: { amount: 'EntityDefs[event.entityId].bounty * 2' }, map: { playerId: 'row.playerId' }, order: 2 },
    { id: 'leak', on: 'LaneEnded', send: 'LoseLife', set: { pool: 'game' }, map: { count: 'EntityDefs[event.entityId].livesCost' }, if: { test: 'Lives.left > 0' }, order: 1 }
  ] };
  const state = { Players: [{ playerId: 'p1' }, { playerId: 'p2' }], EntityDefs: [{ defId: 'orc', bounty: 5, livesCost: 1 }], Lives: { pool: 'game', left: 3 } };
  const { sent, problems } = dryRun(arch, inst, { state, events: [{ id: 'LaneEnded', payload: { entityId: 'orc', pathId: 'a' } }] });
  assert.deepEqual(problems, []);
  assert.deepEqual(sent.map((s) => s.send), ['LoseLife', 'GrantCurrency', 'GrantCurrency']);
  assert.deepEqual(sent[1].fields, { currency: 'gold', playerId: 'p1', amount: 10 });
  const none = dryRun(arch, inst, { state: { ...state, Lives: { pool: 'game', left: 0 } }, events: [{ id: 'LaneEnded', payload: { entityId: 'orc' } }] });
  assert.ok(!none.sent.some((s) => s.send === 'LoseLife'), 'the condition stops the leak link');
});

test('a game\'s scenarios run in the checker, and a wrong expectation is an error', () => {
  const links = [{ id: 'leak', on: 'LaneEnded', send: 'LoseLife', set: { pool: 'game', count: 1 } }];
  const events = [{ id: 'LaneEnded', payload: { entityId: 'orc' } }];
  const ok = checkInstance(arch, { ...td, links, scenarios: [{ name: 'a leak costs a life', events, expect: [{ send: 'LoseLife', fields: { count: 1 } }], exact: true }] });
  assert.deepEqual(ok.errors, [], say(ok));
  assert.ok(ok.scenarios[0].passed);
  const bad = checkInstance(arch, { ...td, links, scenarios: [{ name: 'wrong', events, expect: [{ send: 'LoseLife', fields: { count: 2 } }] }] });
  assert.ok(rulesOf(bad).includes('dry-run'));
});

test('a field of a missing row is empty, and exists() says so', async () => {
  const { run } = await import('../public/js/architecture/expr.js');
  const state = { PadDefs: [{ id: 'p1', amount: 12 }] };
  assert.equal(run("exists(PadDefs['p1'].amount)", { state }), true);
  assert.equal(run("exists(PadDefs['nope'].amount)", { state }), false);
  assert.equal(run("exists(PadDefs['nope'])", { state }), false);
  assert.equal(run('exists([])', { state }), false);
});

test('v0.7 modules stand on their own: difficulty, squads, weather, research', () => {
  ['difficulty', 'squads', 'weather', 'research', 'encounters'].forEach((m) => assert.deepEqual(check(arch, [m]).errors, [], m));
  const chat = checkInstance(arch, { id: 'c', name: 'C', engine: 'uefn', modules: ['communication'], needs: ['text-input'] });
  assert.ok(rulesOf(chat).includes('ports'), 'UEFN cannot take typed text');
});

/* ---- the ten test games ---- */

const testsDir = new URL('../public/data/architecture/tests/', import.meta.url);
const games = fs.existsSync(testsDir) ? fs.readdirSync(testsDir).filter((f) => f.endsWith('.json') && !['index.json', 'summary.json'].includes(f)) : [];

for (const f of games) {
  test(`test game ${f} is well formed`, () => {
    const g = JSON.parse(fs.readFileSync(new URL(f, testsDir), 'utf8'));
    for (const k of ['id', 'name', 'type', 'engine', 'modules', 'review']) assert.ok(g[k] != null, `${f} has ${k}`);
    assert.ok(arch.engines.some((e) => e.id === g.engine), `${f} names a known engine`);
    assert.ok(g.review.score >= 0 && g.review.score <= 10, `${f} score`);
    assert.ok(Array.isArray(g.review.gaps) && Array.isArray(g.review.recommendations), `${f} gaps and recommendations`);
    const r = checkInstance(arch, g);
    assert.ok(r.active.includes('flow'), `${f} checks`);
  });
}

test('the index lists every test game', { skip: !games.length }, () => {
  const index = JSON.parse(fs.readFileSync(new URL('index.json', testsDir), 'utf8'));
  assert.deepEqual(index.games.slice().sort(), games.map((f) => f.replace(/\.json$/, '')).sort());
});

test('the architecture pages load their scripts', () => {
  const map = fs.readFileSync(new URL('../public/architecture.html', import.meta.url), 'utf8');
  assert.match(map, /js\/architecture\/view\.js/);
  assert.match(map, /id="arInstances"/);
  assert.match(map, /architecture-tests\.html/);
  const page = fs.readFileSync(new URL('../public/architecture-tests.html', import.meta.url), 'utf8');
  assert.match(page, /js\/architecture\/tests\.js/);
  assert.match(page, /css\/architecture-tests\.css/);
});

/* ---- v0.8: command effects, the chained dry run, rules as links ---- */

const td8 = { id: 'td8', name: 'TD8', engine: 'godot', modules: ['lanes', 'vitals', 'economy', 'win', 'scoring'],
  strategies: ['win-conditions', 'payout-table'],
  ruleSettings: {
    'win-conditions': { conditions: [{ side: 'player', result: 'lose', reads: ['Lives'], when: 'Lives.left <= 0' }] },
    'payout-table': { reads: ['Lives'], currency: 'stars', grades: [{ grade: 'three', when: 'Lives.left >= 18', payout: 3 }, { grade: 'one', when: 'true', payout: 1 }] }
  },
  links: [{ id: 'leak', on: 'LaneEnded', send: 'LoseLife', set: { pool: 'game' }, map: { count: 'EntityDefs[event.entityId].livesCost' } }] };

test('every command effect in the model is well formed', async () => {
  const { effectProblems } = await import('../public/js/architecture/check.js');
  const withEffects = arch.commands.filter((c) => c.effect);
  assert.ok(withEffects.length >= 30, 'the usual commands carry effects');
  withEffects.forEach((c) => assert.deepEqual(effectProblems(arch, c), [], c.id));
  const bad = { id: 'Oops', payload: ['who'], effect: [{ data: 'Wallets', op: 'upsert', match: { nosuch: 'cmd.who' }, set: { amount: 'cmd.missing' }, emits: [{ event: 'NoSuchEvent' }] }] };
  const probs = effectProblems(arch, bad).join(' | ');
  assert.match(probs, /nosuch/); assert.match(probs, /cmd\.missing/); assert.match(probs, /NoSuchEvent/);
  assert.ok(rulesOf(checkInstance(arch, { ...td, extensions: [{ kind: 'command', ...bad }] })).includes('effects'), 'a game extension with a bad effect is an error');
});

test('a chained dry run applies effects, follows the events they announce, and decides the outcome', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const state = { Players: [{ playerId: 'p1' }, { playerId: 'p2' }], EntityDefs: [{ defId: 'orc', livesCost: 2 }], Lives: [{ pool: 'game', left: 3 }] };
  const res = dryRun(arch, td8, { state, events: [{ id: 'LaneEnded', payload: { entityId: 'orc' } }, { id: 'LaneEnded', payload: { entityId: 'orc' } }] });
  assert.deepEqual(res.problems, []);
  assert.equal(res.state.Lives[0].left, 0, 'two leaks of 2 from 3 stop at 0');
  const ids = res.events.map((e) => e.id);
  assert.deepEqual(ids, ['LaneEnded', 'LaneEnded', 'LivesOut', 'OutcomeReached', 'CurrencyChanged', 'CurrencyChanged']);
  assert.deepEqual(res.state.Outcome[0].loser, 'player');
  const pays = res.sent.filter((s) => s.send === 'GrantCurrency');
  assert.deepEqual(pays.map((p) => [p.fields.playerId, p.fields.amount, p.fields.currency]), [['p1', 1, 'stars'], ['p2', 1, 'stars']], 'the payout table runs as a rule link, once per player');
  assert.deepEqual(res.state.Wallets.map((w) => w.amount), [1, 1]);
  const v07 = dryRun(arch, td8, { state, chain: false, events: [{ id: 'LaneEnded', payload: { entityId: 'orc' } }] });
  assert.deepEqual(v07.events.map((e) => e.id), ['LaneEnded'], 'chain: false is the v0.7 dry run');
});

test('a refused command changes nothing; list effects edit a row\'s entries; opaque commands are reported', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { ...td, modules: [...td.modules, 'inventory'], links: [
    { id: 'buy', on: 'LaneEnded', send: 'SpendCurrency', set: { playerId: 'p1', currency: 'gold', amount: 10 } },
    { id: 'loot', on: 'LaneEnded', send: 'AddItem', set: { containerId: 'p1', itemId: 'gem', count: 2 } },
    { id: 'use', on: 'LaneEnded', send: 'RemoveItem', set: { containerId: 'p1', itemId: 'gem', count: 1 } },
    { id: 'path', on: 'LaneEnded', send: 'SelectSlot', set: { containerId: 'p1', slot: 0 } }
  ] };
  const res = dryRun(arch, inst, { state: { Wallets: [{ playerId: 'p1', currency: 'gold', amount: 4 }] }, events: [{ id: 'LaneEnded', payload: {} }] });
  assert.deepEqual(res.problems, []);
  assert.equal(res.sent.find((s) => s.link === 'buy').refused, true);
  assert.equal(res.state.Wallets[0].amount, 4);
  assert.deepEqual(res.state.Inventories[0].slots, [{ itemId: 'gem', count: 1 }]);
  assert.deepEqual(res.events.map((e) => e.id), ['LaneEnded', 'ItemAdded', 'ItemRemoved']);
  assert.ok(res.opaque.includes('SelectSlot'), 'v1.2: DropItem now has an effect, so SelectSlot stands in as the opaque one');
});

test('points by formula is a rule link with let steps; its formula is checked', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { ...tiny, strategies: ['grid-lines', 'points-formula', 'win-first-to'], ruleSettings: {
    'points-formula': { on: 'CellsCleared', who: "'game'", let: { n: 'event.count / 10', L: '1 + floor(default(Tallies[\'game\'][\'lines\'].value, 0) / 10)' }, points: '[0, 100, 300, 500, 800][n] * L', reads: ['Tallies'] },
    'win-first-to': { target: 1000 }
  } };
  const res = dryRun(arch, inst, { state: { Tallies: [{ for: 'game', name: 'lines', value: 12 }] }, events: [{ id: 'CellsCleared', payload: { count: 40 } }] });
  assert.deepEqual(res.problems, []);
  // v1.1: the grid spawns the next piece after the clear's score (a late reaction), and the win is tested at the end of the frame.
  assert.deepEqual(res.sent.map((s) => [s.send, s.fields.points, s.fields.who]), [['AwardPoints', 1600, 'game'], ['SpawnPiece', undefined, undefined], ['DeclareOutcome', undefined, undefined]]);
  // v0.9: win-first-to is a rule link too: 1600 passes the target of 1000, so it declares the scorer the winner.
  assert.equal(res.sent[2].fields.winner, 'game');
  assert.deepEqual(res.events.map((e) => e.id), ['CellsCleared', 'ScoreChanged', 'CellsChanged', 'OutcomeReached']);
  const broken = { ...inst, ruleSettings: { ...inst.ruleSettings, 'points-formula': { ...inst.ruleSettings['points-formula'], points: '100 times n' } } };
  assert.ok(checkInstance(arch, broken).errors.some((e) => /does not parse/.test(e.text)));
});

test('win conditions must be expressions; scenarios can expect events and final state', () => {
  const plain = { ...td8, ruleSettings: { ...td8.ruleSettings, 'win-conditions': { conditions: [{ side: 'player', when: 'lose when Lives.left is 0' }] } } };
  assert.ok(checkInstance(arch, plain).errors.some((e) => e.rule === 'configurable' && /does not parse/.test(e.text)));
  const sc = { name: 'leaks end it', state: { Players: [{ playerId: 'p1' }], EntityDefs: [{ defId: 'orc', livesCost: 5 }], Lives: [{ pool: 'game', left: 3 }] },
    events: [{ id: 'LaneEnded', payload: { entityId: 'orc' } }], expectEvents: [{ id: 'LivesOut' }, { id: 'OutcomeReached', payload: { loser: 'player' } }], expectState: ['Lives.left == 0', "Wallets['p1']['stars'].amount == 1"] };
  const ok = checkInstance(arch, { ...td8, scenarios: [sc] });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.scenarios[0].passed, true);
  const wrong = checkInstance(arch, { ...td8, scenarios: [{ ...sc, expectState: ['Lives.left == 1'] }] });
  assert.equal(wrong.scenarios[0].passed, false);
});

test('a loop is stopped, and copied fields are reported unless copy is off', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const loop = { ...td, modules: [...td.modules, 'tallies'], links: [{ id: 'again', on: 'TallyChanged', send: 'AddTally', map: { for: 'event.for', name: 'event.name' }, set: { amount: 1 } }] };
  const res = dryRun(arch, loop, { events: [{ id: 'TallyChanged', payload: { for: 'game', name: 'x' } }] });
  assert.ok(res.problems.some((p) => /loop/.test(p)));
  const copy = { ...td, links: [{ id: 'leak', on: 'LaneEnded', send: 'LoseLife', set: { pool: 'game' } }] };
  const one = dryRun(arch, copy, { chain: false, events: [{ id: 'LaneEnded', payload: { count: 4 } }] });
  assert.deepEqual(one.sent[0].copied, ['count']);
  const off = dryRun(arch, { ...copy, links: [{ ...copy.links[0], copy: false }] }, { chain: false, events: [{ id: 'LaneEnded', payload: { count: 4 } }] });
  assert.equal(off.sent[0].fields.count, undefined);
});

test('after the v0.8 run: each given event is its own frame, and a scope ending clears its data', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { ...td, modules: [...td.modules, 'tallies'], links: [
    { id: 'count', on: 'LaneEnded', send: 'AddTally', set: { for: 'game', name: 'leaks', amount: 1 } },
    { id: 'seen', on: 'TallyChanged', send: 'SetFlag', set: { key: 'seen' }, map: { value: 'event.value' } }
  ] };
  const res = dryRun(arch, inst, { events: [{ id: 'LaneEnded', payload: {} }, { id: 'LaneEnded', payload: {} }] });
  assert.deepEqual(res.events.map((e) => e.id), ['LaneEnded', 'TallyChanged', 'FlagChanged', 'LaneEnded', 'TallyChanged', 'FlagChanged'], 'a given event plays out before the next');
  const lifeOf = (id) => arch.data.find((d) => d.id === id).lifetime;
  const roundData = ['Flags', 'Tags'].filter((id) => lifeOf(id) === 'round');
  assert.ok(roundData.length, 'some core data lives for a round');
  const ended = dryRun(arch, td, { state: { Flags: [{ key: 'x', value: 1 }] }, events: [{ id: 'ScopeEnded', payload: { scope: 'round' } }] });
  assert.equal(ended.state.Flags, undefined, 'round data is cleared when the round scope ends');
});

test('after the v0.8 run: refuse is tested without an effect; bests are recorded on request; a tile layer is matched when given', async () => {
  const { applyCommand } = await import('../public/js/architecture/check.js');
  const a2 = JSON.parse(JSON.stringify(arch));
  a2.commands.push({ id: 'Guarded', payload: ['ok'], refuse: 'cmd.ok == false' });
  assert.equal(applyCommand(a2, {}, 'Guarded', { ok: false }).refused, true);
  assert.equal(applyCommand(a2, {}, 'Guarded', { ok: true }).opaque, true);
  const state = { Tallies: [{ for: 'p1', name: 'score', value: 40 }], TallyBests: [{ for: 'p1', name: 'score', best: 30 }] };
  const r1 = applyCommand(arch, state, 'RecordBest', { for: 'p1', name: 'score' });
  assert.deepEqual(r1.events.map((e) => [e.id, e.payload.best, e.payload.previousBest]), [['NewBest', 40, 30]]);
  state.Tallies[0].value = 20;
  assert.deepEqual(applyCommand(arch, state, 'RecordBest', { for: 'p1', name: 'score' }).events, [], 'a lower value is not a new best');
  const tiles = { Tiles: [{ map: 'farm', layer: 'ground', cell: 'a1', tileId: 'soil', state: 'tilled' }, { map: 'farm', layer: 'crop', cell: 'a1', tileId: 'corn', state: 'stage2' }] };
  applyCommand(arch, tiles, 'SetTileState', { map: 'farm', cell: 'a1', layer: 'ground', state: 'watered' });
  assert.deepEqual(tiles.Tiles.map((t) => t.state), ['watered', 'stage2']);
  applyCommand(arch, tiles, 'SetTileState', { map: 'farm', cell: 'a1', state: 'dry' });
  assert.equal(tiles.Tiles[0].state, 'dry', 'with no layer, the first tile at the cell');
});

/* ---- v0.9 ---- */

test('v0.9: a set key can be computed, and later steps see prev', async () => {
  const { applyCommand } = await import('../public/js/architecture/check.js');
  const s = { Motion: [{ entityId: 'car1', resources: { boost: 20, jumps: 1 } }] };
  applyCommand(arch, s, 'SetMoveResource', { entityId: 'car1', resource: 'boost', value: 100 });
  assert.deepEqual(s.Motion[0].resources, { boost: 100, jumps: 1 }, 'one key inside the map changes');
  const p = { Players: [{ playerId: 'p1' }] };
  applyCommand(arch, p, 'SpawnEntity', { defId: 'hero', owner: 'p1', controlled: true });
  assert.equal(p.Players[0].entityId, 'hero#1', 'the spawned id reaches Players through prev');
  const c = { Decks: [{ playerId: 'p1', draw: ['a'], hand: ['b'], discard: [], exhaust: [] }] };
  applyCommand(arch, c, 'MoveCard', { playerId: 'p1', cardId: 'b', from: 'hand', to: 'draw', position: 'top' });
  assert.deepEqual([c.Decks[0].hand, c.Decks[0].draw], [[], ['b', 'a']], '[expression] names the pile');
});

test('v0.9: drawing reshuffles the discard and announces one CardDrawn per card', async () => {
  const { applyCommand } = await import('../public/js/architecture/check.js');
  const s = { Decks: [{ playerId: 'p1', draw: ['a'], hand: [], discard: ['b', 'c'], exhaust: [] }] };
  const res = applyCommand(arch, s, 'DrawCards', { playerId: 'p1', count: 2 });
  assert.deepEqual(s.Decks[0], { playerId: 'p1', draw: ['c'], hand: ['a', 'b'], discard: [], exhaust: [] });
  assert.deepEqual(res.events.map((e) => [e.id, e.payload.cardId]), [['CardDrawn', 'a'], ['CardDrawn', 'b']]);
  assert.equal(applyCommand(arch, s, 'PlayCard', { playerId: 'p1', cardId: 'zzz' }).refused, true, 'a card not in hand is refused');
});

test('v0.9, v1.0: a wait moves game time from timer to timer; a timed scale ends on real time and the clock puts it back', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { ...tiny, links: [
    { id: 'slow', on: 'CellsCleared', send: 'SetTimeScale', set: { layer: 'assist', scale: 0.5, seconds: 2 } },
    { id: 'timer', on: 'CellsCleared', send: 'StartTimer', set: { name: 'bomb', seconds: 3 } }
  ] };
  const res = dryRun(arch, inst, { state: {}, events: [{ id: 'CellsCleared', payload: {} }, { wait: 4 }, { wait: 2 }] });
  assert.deepEqual(res.problems, []);
  assert.equal(res.state.ClockState[0].now, 5, 'v1.0: 2 real s at half speed is 1 s, the scale ends, 2 s at full speed, then 2 s more');
  assert.equal(res.state.ClockState[0].realNow, 6);
  assert.deepEqual(res.events.map((e) => e.id), ['CellsCleared', 'TimeScaled', 'CellsChanged', 'TimerExpired', 'TimeScaled', 'TimerExpired']); // v1.1: the next piece spawns after the clear
  assert.equal(res.sent.find((x) => x.link === 'clock.scale-back').fields.scale, 1);
  assert.equal(res.state.ClockState[0].scales.assist, 1);
});

test('v0.9: one link can send several commands, all worked out from the state as it was', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const test1 = 'Motion[event.entityId].resources.boost < 100';
  const inst = { ...td, modules: [...td.modules, 'motion'], links: [
    { id: 'pad', on: 'LaneEnded', if: { reads: ['Motion'], test: test1 }, sends: [
      { send: 'SetMoveResource', map: { entityId: 'event.entityId' }, set: { resource: 'boost' }, expr: { value: 'min(100, Motion[event.entityId].resources.boost + 12)' } },
      { send: 'SetMoveResource', map: { entityId: 'event.entityId' }, set: { resource: 'before' }, expr: { value: 'Motion[event.entityId].resources.boost' } }
    ] }
  ] };
  const res = dryRun(arch, inst, { state: { Motion: [{ entityId: 'car1', resources: { boost: 95 } }] }, events: [{ id: 'LaneEnded', payload: { entityId: 'car1' } }] });
  assert.deepEqual(res.problems, []);
  assert.deepEqual(res.state.Motion[0].resources, { boost: 100, before: 95 }, 'the second command saw boost before the first changed it');
  const both = checkInstance(arch, { ...inst, links: [{ ...inst.links[0], send: 'AddTag' }] });
  assert.ok(both.errors.some((e) => /both "send" and "sends"/.test(e.text)));
  const badField = checkInstance(arch, { ...inst, links: [{ ...inst.links[0], sends: [{ send: 'SetMoveResource', set: { nope: 1 } }] }] });
  assert.ok(badField.errors.some((e) => /SetMoveResource has no field nope/.test(e.text)));
});

test('v0.9: system reactions run without links: a vote resolves when everyone has voted', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { id: 'v', name: 'V', engine: 'godot', modules: ['voting'], links: [
    { id: 'call', on: 'PlayerJoined', send: 'CallVote', set: { topic: 'eject' }, copy: false },
    { id: 'p1', on: 'PlayerJoined', send: 'CastVote', set: { playerId: 'p1', option: 'red' } },
    { id: 'p2', on: 'PlayerJoined', send: 'CastVote', set: { playerId: 'p2', option: 'red' } }
  ] };
  const state = { Players: [{ playerId: 'p1' }, { playerId: 'p2' }] };
  const res = dryRun(arch, inst, { state, events: [{ id: 'PlayerJoined', payload: {} }] });
  assert.deepEqual(res.problems, []);
  const resolved = res.events.find((e) => e.id === 'VoteResolved');
  assert.deepEqual([resolved.payload.result, resolved.payload.tied], ['red', false]);
  const resolves = res.sent.filter((x) => x.link === 'voting.all-voted');
  assert.deepEqual(resolves.map((x) => Boolean(x.refused)), [false, true], 'both ballots were in before either VoteCast was handled; the second ResolveVote finds the vote gone');
  assert.equal((res.state.Votes || []).length, 0, 'the resolved vote is gone');
  const off = dryRun(arch, { ...inst, reactionsOff: ['voting.all-voted'] }, { state, events: [{ id: 'PlayerJoined', payload: {} }] });
  assert.ok(!off.events.some((e) => e.id === 'VoteResolved'), 'a game can turn a reaction off');
});

test('v0.9: an encounter counts its members and clears on the last death', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { id: 'e', name: 'E', engine: 'godot', modules: ['encounters', 'vitals'], links: [
    { id: 'go', on: 'PlayerJoined', send: 'StartEncounter', set: { encounterId: 'room1' }, copy: false },
    { id: 'a', on: 'EncounterStarted', send: 'SpawnEntity', set: { defId: 'louse', owner: 'room1', entityId: 'l1' } },
    { id: 'b', on: 'EncounterStarted', send: 'SpawnEntity', set: { defId: 'louse', owner: 'room1', entityId: 'l2' } }
  ] };
  const res = dryRun(arch, inst, { state: {}, events: [{ id: 'PlayerJoined', payload: {} }, { id: 'Died', payload: { entityId: 'l1' } }, { id: 'Died', payload: { entityId: 'l2' } }] });
  assert.deepEqual(res.problems, []);
  assert.deepEqual(res.events.filter((e) => e.id === 'EncounterCleared').length, 1);
  assert.equal(res.events.at(-1).id, 'EncounterCleared', 'cleared on the second death, not the first');
});

test('v0.9: triggers written in content run for whoever holds them', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { id: 'tr', name: 'Tr', engine: 'godot', modules: ['triggers', 'attributes', 'turns'] };
  const state = {
    EffectDefs: [{ effectId: 'metallicize', triggers: [{ on: 'TurnEnded', send: 'ApplyEffect', map: { target: 'holder', magnitude: 'row.magnitude' }, set: { effectId: 'block' } }] }],
    ActiveEffects: [{ effectId: 'metallicize', target: 'hero', stacks: 1, magnitude: 3 }]
  };
  const res = dryRun(arch, inst, { state, events: [{ id: 'TurnEnded', payload: {} }] });
  assert.deepEqual(res.problems, []);
  // v1.3: the end of a turn also ticks the effects (TickEffects); only the trigger is looked at here.
  const fromTriggers = (r) => r.sent.filter((x) => x.link.startsWith('trigger:'));
  assert.deepEqual(fromTriggers(res).map((x) => [x.link, x.send, x.fields.target, x.fields.magnitude]), [['trigger:EffectDefs.metallicize', 'ApplyEffect', 'hero', 3]]);
  const without = dryRun(arch, { ...inst, modules: ['attributes', 'turns'] }, { state, events: [{ id: 'TurnEnded', payload: {} }] });
  assert.equal(fromTriggers(without).length, 0, 'only with the triggers module on');
});

test('v0.9: win rules send DeclareOutcome, and the first one decides', async () => {
  const { dryRun, ruleLinks } = await import('../public/js/architecture/check.js');
  const inst = { ...tiny, strategies: ['grid-lines', 'points-lines', 'win-any'], ruleSettings: { 'win-any': { rules: ['win-board-full', 'win-final-level'] }, 'win-final-level': { finalLevel: 'L9' } } };
  const links = ruleLinks(arch, inst);
  assert.deepEqual(links.map((l) => l.id).sort(), ['rule:win-board-full', 'rule:win-final-level']);
  assert.equal(links.find((l) => l.rule === 'win-final-level').if.test, "event.levelId == 'L9'", 'a value setting is quoted into the expression');
  const res = dryRun(arch, inst, { state: {}, events: [{ id: 'BoardFull', payload: {} }, { id: 'LevelCompleted', payload: { levelId: 'L9' } }] });
  assert.deepEqual(res.problems, []);
  assert.deepEqual(res.state.Outcome, [{ scope: '', for: '', winner: '', loser: 'player', reason: 'board full', players: [] }]); // v1.3: one outcome per scope
  assert.equal(res.sent.find((x) => x.link === 'rule:win-final-level').refused, true, 'the outcome is already decided');
  assert.equal(res.events.filter((e) => e.id === 'OutcomeReached').length, 1);
  const missing = ruleLinks(arch, { ...inst, ruleSettings: { 'win-any': { rules: ['win-final-level'] } } });
  assert.equal(missing.length, 0, 'a rule whose required setting is missing brings no link');
});

test('v0.9: scope data clears when the frame ends, after OutcomeReached; holder lifetimes follow the holder', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { ...td8, lifetimes: { AttributeState: { default: 'round', player: 'run' } }, links: [...(td8.links || []),
    { id: 'end', on: 'LivesOut', send: 'EndScope', set: { scope: 'round' }, order: 0 }
  ] };
  const state = {
    Lives: [{ pool: 'game', left: 1 }], EntityDefs: [{ defId: 'orc', livesCost: 1 }], Players: [{ playerId: 'p1', entityId: 'hero' }], Wallets: [],
    AttributeState: [{ entityId: 'hero', attribute: 'hp', base: 50, current: 20 }, { entityId: 'orc', attribute: 'hp', base: 10, current: 10 }]
  };
  const res = dryRun(arch, inst, { state, events: [{ id: 'LaneEnded', payload: { entityId: 'orc' } }] });
  assert.deepEqual(res.problems, []);
  const ids = res.events.map((e) => e.id);
  assert.ok(ids.indexOf('OutcomeReached') < ids.indexOf('ScopeEnded'), `OutcomeReached comes before ScopeEnded (${ids.join(', ')})`);
  assert.deepEqual(res.state.AttributeState.map((r) => r.entityId), ['hero'], "the hero's attributes live for the run; the orc's for the round");
  assert.ok(!res.state.Lives, 'round data is gone when the frame ends');
});

test('v0.9: unlocks can be shared by a team; the model check covers reactions and computed keys', async () => {
  const { applyCommand } = await import('../public/js/architecture/check.js');
  const s = {};
  const res = applyCommand(arch, s, 'GrantUnlock', { playerId: 'p1', unlockId: 'rails', for: 'force1' });
  assert.deepEqual(s.WorldUnlocks, [{ for: 'force1', unlocks: ['rails'] }]);
  assert.ok(!s.Profile, 'not the player profile');
  assert.deepEqual(res.events.map((e) => e.payload.playerId), ['force1']);
  const bad = JSON.parse(JSON.stringify(arch));
  bad.systems.find((x) => x.id === 'voting').reacts.push({ id: 'x', on: 'NoSuchEvent', send: 'ResolveVote', map: { voteId: 'event.nope + Nothing.x' } });
  bad.commands.find((c) => c.id === 'SetMoveResource').effect[0].set = { 'nothere[cmd.resource]': 'cmd.value' };
  const r = check(bad, bad.modules.map((m) => m.id));
  assert.ok(r.errors.some((e) => /reaction x waits for an event that does not exist/.test(e.text)));
  assert.ok(r.errors.some((e) => /no data called Nothing/.test(e.text)));
  assert.ok(r.errors.some((e) => /sets a key inside Motion.nothere/.test(e.text)));
});

/* ------------------------------------------------------------------ v1.0 */

test('v1.0: data name their key and holder; Offers are found by offerId, picked by weight with counter ids, and grant', async () => {
  const { applyCommand, dryRun } = await import('../public/js/architecture/check.js');
  const s = { RewardPools: [{ poolId: 'boons', entries: [{ reward: 'a', kind: 'card', weight: 0 }, { reward: 'b', kind: 'card', weight: 5 }], count: 1 }] };
  applyCommand(arch, s, 'MakeOffer', { playerId: 'p1', poolId: 'boons' });
  assert.equal(s.Offers[0].offerId, 'boons#1');
  assert.deepEqual(s.Offers[0].choices.map((c) => c.reward), ['b'], 'a weight of 0 is never picked');
  s.Offers.splice(0, 1);
  applyCommand(arch, s, 'MakeOffer', { playerId: 'p1', poolId: 'boons' });
  assert.equal(s.Offers[0].offerId, 'boons#2', 'ids come from a counter, so they are not reused after a removal');
  assert.equal(applyCommand(arch, s, 'PickOffer', { playerId: 'p1', offerId: 'boons#2', choice: 'b' }).refused, undefined, 'v0.9 refused this: Offers[offerId] matched playerId');
  const inst = { id: 'o', name: 'O', engine: 'godot', modules: ['offers', 'cards'] };
  const res = dryRun(arch, inst, { state: { Offers: [{ playerId: 'p1', offerId: 'x#1', choices: [{ reward: 'strike+', kind: 'card' }], picked: '' }] }, events: [{ send: 'PickOffer', fields: { playerId: 'p1', offerId: 'x#1', choice: 'strike+' } }] });
  assert.deepEqual(res.problems, []);
  assert.ok(res.sent.some((x) => x.link === 'offers.grant-card' && x.fields.cardId === 'strike+'));
  assert.deepEqual(res.state.DeckList[0].cards, ['strike+']);
});

test('v1.0: a scenario can send a command; refused ones are recorded, and building spends, refuses and spawns', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { id: 'b', name: 'B', engine: 'godot', modules: ['building', 'economy'] };
  const state = { StructureDefs: [{ structureId: 'archer', cost: 70, entityDef: 'archerTower', refund: 49 }], Wallets: [{ playerId: 'p1', currency: 'gold', amount: 100 }] };
  const res = dryRun(arch, inst, { state, events: [
    { send: 'PlaceStructure', fields: { playerId: 'p1', structureId: 'archer', at: 'slot1' } },
    { send: 'PlaceStructure', fields: { playerId: 'p1', structureId: 'archer', at: 'slot2' } },
    { send: 'SellStructure', fields: { playerId: 'p1', entityId: 'archer#1' } }
  ] });
  assert.deepEqual(res.problems, []);
  assert.equal(res.sent[0].link, 'scenario');
  assert.equal(res.sent.filter((x) => x.send === 'PlaceStructure')[1].refused, true, '30 gold left is too little');
  assert.ok(res.sent.some((x) => x.link === 'building.spawn' && x.fields.defId === 'archerTower'));
  assert.equal(res.state.Wallets[0].amount, 79, '100 - 70 + 49');
  assert.equal(res.state.Structures, undefined);
  assert.equal(res.state.EntityRegistry, undefined, 'selling despawns the tower');
  const bad = checkInstance(arch, { ...inst, scenarios: [{ state, events: [{ send: 'PlaceStructure', fields: { nope: 1 } }, { send: 'Nothing' }] }] });
  assert.ok(bad.errors.some((e) => /PlaceStructure with nope/.test(e.text)));
  assert.ok(bad.errors.some((e) => /sends a command that does not exist: Nothing/.test(e.text)));
});

test('v1.0: gravity is a repeating game-time timer: the piece falls, locks, clears a line and the next one spawns; a pause stops it', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { id: 'g', name: 'G', engine: 'godot', modules: ['grid'] };
  const state = { GridDefs: [{ width: 2, height: 3 }], PieceDefs: [{ pieceId: 'O', cells: ['0,0'] }], GridState: [{ cells: ['1,2'], activePiece: [], next: ['O', 'O'] }] };
  const res = dryRun(arch, inst, { state, events: [
    { send: 'SpawnPiece', fields: {} },
    { send: 'StartTimer', fields: { name: 'gravity', seconds: 1, every: 1 } },
    { wait: 3 }
  ] });
  assert.deepEqual(res.problems, []);
  const ids = res.events.map((e) => e.id);
  assert.ok(ids.includes('PieceLocked') && ids.includes('CellsCleared'), ids.join(', '));
  assert.deepEqual(res.state.GridState[0].cells, [], 'the full bottom row was cleared');
  assert.deepEqual(res.state.GridState[0].activePiece, ['0,0'], 'the next piece spawned');
  const paused = dryRun(arch, inst, { state: { ...state, ClockState: [{ paused: true }] }, events: [{ send: 'SpawnPiece', fields: {} }, { send: 'StartTimer', fields: { name: 'gravity', seconds: 1, every: 1 } }, { wait: 5 }] });
  assert.deepEqual(paused.state.GridState[0].activePiece, ['0,0'], 'no game time passes while paused');
  assert.equal(paused.state.ClockState[0].realNow, 5);
});

test('v1.0: scope clearing uses the holder field, keeps currencies kept across the scope, and despawning forgets entity data', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { id: 'h', name: 'H', engine: 'godot', modules: ['attributes', 'economy', 'inventory'], lifetimes: { Wallets: 'run', ActiveEffects: 'run' } };
  const state = {
    ActiveEffects: [{ effectId: 'poison', target: 'zag', stacks: 2 }, { effectId: 'poison', target: 'boss', stacks: 1 }],
    CurrencyDefs: [{ currency: 'obol', keptAcross: 'none' }, { currency: 'gem', keptAcross: 'saved' }],
    Wallets: [{ playerId: 'p1', currency: 'obol', amount: 50 }, { playerId: 'p1', currency: 'gem', amount: 9 }],
    EntityRegistry: [{ entityId: 'boss' }], WorldItems: [{ entityId: 'boss', itemId: 'key' }]
  };
  const res = dryRun(arch, inst, { state, events: [
    { send: 'DespawnEntity', fields: { entityId: 'boss' } },
    { id: 'ScopeEnded', payload: { scope: 'run', for: 'zag' } }
  ] });
  assert.deepEqual(res.problems, []);
  assert.equal(res.state.WorldItems, undefined, 'the boss\'s world item went with it');
  assert.equal(res.state.ActiveEffects, undefined, 'the boss\'s effect went with it, and zag\'s with zag\'s run (v0.9 matched effectId)');
  const all2 = dryRun(arch, inst, { state, events: [{ id: 'ScopeEnded', payload: { scope: 'run' } }] });
  assert.deepEqual(all2.state.Wallets, [{ playerId: 'p1', currency: 'gem', amount: 9 }], 'gems are kept, obols are not');
});

test('v1.0: empty text is empty; SetRecipe reads team unlocks; CallVote leaves ghosts out; RevealTo stores the value', async () => {
  const { run } = await import('../public/js/architecture/expr.js');
  const { applyCommand } = await import('../public/js/architecture/check.js');
  assert.equal(run("default('', 'n1')", {}), 'n1');
  assert.equal(run("exists('')", {}), false);
  const s = { RecipeDefs: [{ recipeId: 'gear', requires: ['automation'] }], Structures: [{ entityId: 'm1', owner: 'p1' }], WorldUnlocks: [{ for: 'game', unlocks: ['automation'] }] };
  assert.equal(applyCommand(arch, s, 'SetRecipe', { entityId: 'm1', recipeId: 'gear' }).refused, undefined);
  const v = { Players: [{ playerId: 'p1', entityId: 'e1' }, { playerId: 'p2', entityId: 'e2' }], LifeState: [{ entityId: 'e2', alive: false }] };
  applyCommand(arch, v, 'CallVote', { playerId: 'p1', topic: 'eject' });
  assert.deepEqual(v.Votes[0].eligible, ['p1']);
  const r = {};
  applyCommand(arch, r, 'RevealTo', { playerId: 'p1', what: 'admin', summary: 'count', value: 3 });
  assert.equal(r.Reveals[0].value, 3);
  assert.equal(r.Reveals[0].mode, 'count');
});

test('v1.0: an effect changes its attribute and zero health kills; roles and objectives are dealt', async () => {
  const { dryRun, applyCommand } = await import('../public/js/architecture/check.js');
  const inst = { id: 'a', name: 'A', engine: 'godot', modules: ['attributes', 'vitals'] };
  const state = { EffectDefs: [{ effectId: 'hit', duration: 'instant', attribute: 'health', attributeChange: 'subtract', amount: 6 }], AttributeDefs: [{ attribute: 'health', min: 0, max: 50, default: 50 }], AttributeState: [{ entityId: 'rat', attribute: 'health', base: 10, current: 10 }] };
  const res = dryRun(arch, inst, { state, events: [{ send: 'ApplyEffect', fields: { effectId: 'hit', target: 'rat' } }, { send: 'ApplyEffect', fields: { effectId: 'hit', target: 'rat' } }] });
  assert.deepEqual(res.problems, []);
  assert.equal(res.state.AttributeState[0].current, 0, 'clamped at the minimum');
  assert.ok(res.sent.some((x) => x.link === 'attributes.zero-health' && x.send === 'Kill'));
  assert.ok(res.events.some((e) => e.id === 'Died'));
  assert.equal(res.state.ActiveEffects, undefined, 'an instant effect leaves no row');
  const g = { Players: [{ playerId: 'p1' }, { playerId: 'p2' }, { playerId: 'p3' }], RoleDefs: [{ roleId: 'impostor', count: 1, fakeObjectives: true }], GameRules: [{ defaultRole: 'crew' }], ObjectiveDefs: [{ objectiveId: 'wires', lists: ['short'] }, { objectiveId: 'scan', lists: ['long'] }] };
  applyCommand(arch, g, 'AssignRoles', {});
  assert.deepEqual(g.Roles.map((r) => r.roleId).sort(), ['crew', 'crew', 'impostor']);
  applyCommand(arch, g, 'AssignObjectives', { playerId: 'all', listId: 'short' });
  assert.equal(g.ObjectiveState.length, 3);
  const imp = g.Roles.find((r) => r.roleId === 'impostor').playerId;
  assert.equal(g.ObjectiveState.find((o) => o.playerId === imp).fake, true);
});

test('v1.0: content triggers are checked like links and scoped to their holder; copy reaches sends entries', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { id: 'c', name: 'C', engine: 'godot', modules: ['triggers', 'abilities', 'inventory', 'attributes'] };
  const bad = checkInstance(arch, { ...inst, scenarios: [{ state: { AbilityDefs: [{ abilityId: 'vent', triggers: [{ on: 'AbilityActivated', send: 'Nope' }, { on: 'AbilityActivated', send: 'CallVote' }, { on: 'NoEvent', send: 'ApplyEffect' }] }] }, events: [] }] });
  const texts = bad.errors.filter((e) => e.rule === 'triggers').map((e) => e.text).join('\n');
  assert.match(texts, /command that does not exist: Nope/);
  assert.match(texts, /sends CallVote, which Triggers may not send|sends CallVote, which .* may not send/);
  assert.match(texts, /event that does not exist: NoEvent/);
  const state = {
    // v1.1: ability triggers are scoped by the holder entity; match narrows one to its own ability; a passive has none.
    AbilityDefs: [{ abilityId: 'kill', triggers: [{ on: 'AbilityActivated', match: 'event.abilityId == def.abilityId', send: 'AddTag', set: { tag: 'used' }, map: { entityId: 'holder' } }] }, { abilityId: 'vent', triggers: [{ on: 'AbilityActivated', match: 'event.abilityId == def.abilityId', send: 'AddTag', set: { tag: 'vented' }, map: { entityId: 'holder' } }] }, { abilityId: 'rage', triggers: [{ on: 'AbilityActivated', send: 'AddTag', set: { tag: 'angry' }, map: { entityId: 'holder' } }] }],
    GrantedAbilities: [{ entityId: 'imp', abilityId: 'kill' }, { entityId: 'imp', abilityId: 'vent' }, { entityId: 'imp', abilityId: 'rage' }, { entityId: 'crew', abilityId: 'rage' }],
    ItemDefs: [{ itemId: 'ring', triggers: [{ on: 'TurnEnded', send: 'AddTag', set: { tag: 'healed' }, map: { entityId: 'holder' } }] }],
    Inventories: [{ containerId: 'chest1', slots: [{ itemId: 'ring', count: 1 }] }, { containerId: 'p1', slots: [{ itemId: 'ring', count: 1 }] }], Players: [{ playerId: 'p1' }]
  };
  const res = dryRun(arch, inst, { state, events: [{ id: 'AbilityActivated', payload: { entityId: 'imp', abilityId: 'vent' } }, { id: 'TurnEnded', payload: { playerId: 'p1' } }] });
  assert.deepEqual(res.sent.map((x) => `${x.link}:${x.fields.entityId}`), ['trigger:AbilityDefs.vent:imp', 'trigger:AbilityDefs.rage:imp', 'trigger:ItemDefs.ring:p1'], 'the ability that fired and the holder\'s passive, not another entity\'s, and not the ring in the chest');
  const r2 = dryRun(arch, { ...inst, modules: ['economy'], links: [{ id: 'two', on: 'CurrencyChanged', copy: false, sends: [{ send: 'GrantCurrency', set: { currency: 'x', amount: 1 }, map: { playerId: "'p9'" } }] }] }, { state: {}, events: [{ id: 'CurrencyChanged', payload: { playerId: 'p1', currency: 'gold', amount: 5 } }] });
  assert.equal(r2.sent[0].copied, undefined, 'copy: false on the link reaches each entry of sends');
});

test('v1.0: win conditions send DeclareOutcome with a reason; a timer tie goes to overtime; first to a tally wins', async () => {
  const { dryRun, ruleLinks } = await import('../public/js/architecture/check.js');
  const cond = { id: 'w', name: 'W', engine: 'godot', modules: ['win', 'vitals'], strategies: ['win-conditions'], ruleSettings: { 'win-conditions': { conditions: [{ side: 'players', when: 'Lives.left <= 0', result: 'lose', reason: 'no lives' }] } } };
  const r1 = dryRun(arch, cond, { state: { Lives: [{ pool: 'game', left: 1 }] }, events: [{ send: 'LoseLife', fields: { pool: 'game' } }] });
  const d = r1.sent.find((x) => x.send === 'DeclareOutcome');
  assert.equal(d.link, 'rule:win-conditions');
  assert.equal(r1.state.Outcome[0].reason, 'no lives');
  const timer = { id: 'tm', name: 'TM', engine: 'godot', modules: ['win', 'scoring'], strategies: ['win-timer'], ruleSettings: { 'win-timer': { timer: 'match', overtime: 'yes' } } };
  assert.equal(ruleLinks(arch, timer).length, 4);
  const r2 = dryRun(arch, timer, { state: { Scores: [{ who: 'blue', points: 2 }, { who: 'orange', points: 2 }] }, events: [
    { send: 'StartTimer', fields: { name: 'match', seconds: 300 } }, { wait: 300 }, { wait: 20 }, { send: 'AwardPoints', fields: { who: 'orange', points: 1 } }
  ] });
  assert.deepEqual(r2.problems, []);
  assert.equal(r2.state.Outcome[0].winner, 'orange');
  assert.equal(r2.state.Outcome[0].reason, 'overtime');
  const draw = dryRun(arch, { ...timer, ruleSettings: { 'win-timer': { timer: 'match' } } }, { state: { Scores: [{ who: 'a', points: 1 }, { who: 'b', points: 1 }] }, events: [{ send: 'StartTimer', fields: { name: 'match', seconds: 5 } }, { wait: 5 }] });
  assert.equal(draw.state.Outcome[0].reason, 'draw');
  const tally = { id: 'tl', name: 'TL', engine: 'godot', modules: ['win', 'tallies'], strategies: ['win-tally-target'], ruleSettings: { 'win-tally-target': { tally: 'laps', target: 3 } } };
  const r3 = dryRun(arch, tally, { state: { Tallies: [{ for: 'p2', name: 'laps', key: '', value: 2 }] }, events: [{ send: 'AddTally', fields: { for: 'p2', name: 'laps', key: '' } }] });
  assert.equal(r3.state.Outcome[0].winner, 'p2');
});

test('v1.0: sleeping ends the day scope before the next day starts; notes count links and reactions; keys are validated', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { id: 'f', name: 'F', engine: 'godot', modules: ['calendar', 'economy'], lifetimes: { Wallets: 'day' } };
  const res = dryRun(arch, inst, { state: { Calendar: [{ day: 3 }], Wallets: [{ playerId: 'p1', currency: 'g', amount: 5 }] }, events: [{ send: 'RequestSleep', fields: { playerId: 'p1' } }] });
  assert.deepEqual(res.problems, []);
  const ids = res.events.map((e) => e.id);
  assert.deepEqual(ids, ['DayEnded', 'ScopeEnded', 'ScopeStarted', 'DayStarted']);
  assert.equal(res.state.Calendar[0].day, 4);
  assert.equal(res.state.Wallets, undefined);
  const r = checkInstance(arch, { id: 'n', name: 'N', engine: 'godot', modules: ['vitals', 'win'], strategies: ['win-lives-out'] });
  assert.ok(!r.notes.some((n) => /nothing reacts to LivesOut/.test(n.text)), 'the win-lives-out rule reacts to LivesOut');
  const bad = copy();
  bad.data.find((x) => x.id === 'Offers').key = ['nope'];
  assert.ok(check(bad, all).errors.some((e) => /Offers is keyed by nope/.test(e.text)));
});

/* ---------------------------------------------------------------- v1.1 */

test('v1.1: damage soaks into block, is cut by resistance, rolls a range and crits; the type has its own maximum; a timed effect ends', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { id: 'a', name: 'A', engine: 'godot', modules: ['attributes', 'vitals'] };
  const state = {
    EffectDefs: [{ effectId: 'slash', duration: 'instant', attribute: 'health', attributeChange: 'subtract', amount: 10, amountMax: 20, absorbedBy: 'block', resistedBy: 'armour', critChance: 0.5, critMultiplier: 2 },
      { effectId: 'heal', duration: 'instant', attribute: 'health', attributeChange: 'add', amount: 500 },
      { effectId: 'slow', duration: 'seconds', seconds: 3 }],
    AttributeDefs: [{ attribute: 'health', min: 0, max: 1000 }, { attribute: 'block', min: 0 }, { attribute: 'armour', min: 0 }],
    AttributeState: [{ entityId: 'ogre', attribute: 'health', base: 100, current: 100, max: 120 }, { entityId: 'ogre', attribute: 'block', current: 5 }, { entityId: 'ogre', attribute: 'armour', current: 50 }]
  };
  // random 0.25: the roll gives 10 + floor(0.25 * 11) = 12, the crit lands (0.25 < 0.5): 24, armour halves it: 12; block soaks 5.
  const res = dryRun(arch, inst, { state, random: 0.25, events: [{ send: 'ApplyEffect', fields: { effectId: 'slash', target: 'ogre', source: 'hero' } }] });
  assert.deepEqual(res.problems, []);
  const at = (a) => res.state.AttributeState.find((r) => r.attribute === a).current;
  assert.equal(at('block'), 0, 'block soaked first');
  assert.equal(at('health'), 93, '12 after armour, 5 of it soaked');
  assert.equal(res.events.find((e) => e.id === 'AttributeChanged' && e.payload.attribute === 'health').payload.source, 'hero');
  const healed = dryRun(arch, inst, { state, events: [{ send: 'ApplyEffect', fields: { effectId: 'heal', target: 'ogre' } }] });
  assert.equal(healed.state.AttributeState.find((r) => r.attribute === 'health').current, 120, 'capped by the ogre\'s own maximum');
  const timed = dryRun(arch, inst, { state, events: [{ send: 'ApplyEffect', fields: { effectId: 'slow', target: 'ogre' } }, { wait: 4 }] });
  assert.ok(timed.events.some((e) => e.id === 'EffectRemoved'), 'the effect ends after its seconds');
  assert.equal((timed.state.ActiveEffects || []).length, 0);
  const lucky = dryRun(arch, inst, { state: { ...state, EffectDefs: [{ effectId: 'maybe', attribute: 'health', attributeChange: 'subtract', amount: 1, chance: 0.1 }] }, random: 0.5, events: [{ send: 'ApplyEffect', fields: { effectId: 'maybe', target: 'ogre' } }] });
  assert.equal(lucky.sent[0].refused, true, 'a chance that fails is refused');
});

test('v1.1: a spawned entity gets its start tags, attributes (with its maximum) and abilities; zero health kills with by', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { id: 'a', name: 'A', engine: 'godot', modules: ['attributes', 'vitals', 'abilities'] };
  const state = { EntityDefs: [{ defId: 'orc', startTags: ['Enemy'], startAttributes: { health: 80 }, maxAttributes: { health: 80 }, startAbilities: ['club'] }],
    AttributeDefs: [{ attribute: 'health', min: 0, max: 1000 }], EffectDefs: [{ effectId: 'hit', duration: 'instant', attribute: 'health', attributeChange: 'subtract', amount: 100 }] };
  const res = dryRun(arch, inst, { state, events: [{ send: 'SpawnEntity', fields: { defId: 'orc', owner: 'wave#1' } }, { send: 'ApplyEffect', fields: { effectId: 'hit', target: 'orc#1', source: 'archer' } }] });
  assert.deepEqual(res.problems, []);
  assert.deepEqual(res.state.Tags, [{ entityId: 'orc#1', tags: ['Enemy'] }]);
  assert.equal(res.state.GrantedAbilities[0].abilityId, 'club');
  assert.ok(res.sent.some((x) => x.send === 'Kill' && x.fields.by === 'archer'), 'Kill carries who did it');
});

test('v1.1: the inputs work: use an item, buy, take turns, craft, transfer, interact and hold', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const inst = { id: 'a', name: 'A', engine: 'godot', modules: ['inventory', 'economy', 'turns', 'production', 'interaction', 'attributes'] };
  const state = {
    Players: [{ playerId: 'p1', entityId: 'hero' }, { playerId: 'p2' }],
    ItemDefs: [{ itemId: 'potion', consumedOnUse: true, useEffect: 'heal' }], EffectDefs: [{ effectId: 'heal', duration: 'instant', attribute: 'health', amount: 5 }],
    Inventories: [{ containerId: 'p1', slots: [{ itemId: 'potion', count: 1 }, { itemId: 'ore', count: 3 }] }, { containerId: 'chest', slots: [] }],
    ShopDefs: [{ offerId: 'sword', sells: 'sword', price: 30, materials: [{ itemId: 'ore', count: 1 }] }],
    Wallets: [{ playerId: 'p1', currency: 'gold', amount: 50 }],
    RecipeDefs: [{ recipeId: 'bar', inputs: [{ itemId: 'ore', count: 2 }], outputs: [{ itemId: 'bar', count: 1 }] }],
    InteractionDefs: [{ defId: 'panel', holdSeconds: 2 }], EntityRegistry: [{ entityId: 'panel-1', defId: 'panel' }]
  };
  const res = dryRun(arch, inst, { state, events: [
    { send: 'UseItem', fields: { containerId: 'p1', itemId: 'potion' } },
    { send: 'UseItem', fields: { containerId: 'p1', itemId: 'potion' } },
    { send: 'Purchase', fields: { playerId: 'p1', offerId: 'sword' } },
    { send: 'Purchase', fields: { playerId: 'p1', offerId: 'sword' } },
    { send: 'Craft', fields: { containerId: 'p1', recipeId: 'bar' } },
    { send: 'Craft', fields: { containerId: 'p1', recipeId: 'bar' } },
    { send: 'TransferItems', fields: { moves: [{ from: 'p1', to: 'chest', itemId: 'sword', count: 1 }] } },
    { send: 'StartTurns', fields: {} }, { send: 'EndTurn', fields: { playerId: 'p2' } }, { send: 'EndTurn', fields: { playerId: 'p1' } }, { send: 'EndTurn', fields: { playerId: 'p2' } },
    { send: 'Interact', fields: { playerId: 'p1', entityId: 'panel-1', phase: 'pressed' } }, { wait: 3 }
  ] });
  assert.deepEqual(res.problems, []);
  const refused = res.sent.filter((s) => s.link === 'scenario' && s.refused).map((s) => s.send);
  assert.deepEqual(refused, ['UseItem', 'Purchase', 'Craft', 'TransferItems', 'EndTurn'], 'a second potion, a second sword, a second bar, a sword nobody delivered (v1.2), and p2 ending p1\'s turn');
  assert.ok(res.sent.some((s) => s.link === 'inventory.use-effect' && s.send === 'ApplyEffect' && s.fields.target === 'hero'));
  const slots = (c) => res.state.Inventories.find((i) => i.containerId === c).slots;
  assert.deepEqual(slots('chest'), [], 'v1.2: TransferItems is refused when the source does not hold the item (no link delivered the sword here)');
  assert.deepEqual(slots('p1'), [{ itemId: 'bar', count: 1 }]);
  assert.equal(res.state.Wallets[0].amount, 20);
  assert.deepEqual([res.state.TurnState[0].current, res.state.TurnState[0].turnNumber], ['p1', 2], 'p1, then p2, then round to p1 on turn 2');
  assert.ok(res.events.some((e) => e.id === 'InteractionCompleted' && e.payload.playerId === 'p1'), 'held for 2 s');
});

test('v1.1: refuses: an off-offer pick, a card too dear, a blocked ability, an upgrade off the tree, a taken footprint', async () => {
  const { applyCommand } = await import('../public/js/architecture/check.js');
  const a2 = JSON.parse(JSON.stringify(arch));
  const st = {
    Offers: [{ offerId: 'o1', playerId: 'p1', choices: [{ reward: 'zeus' }] }],
    Players: [{ playerId: 'p1', entityId: 'hero' }], GameRules: [{ cardCost: 'Energy' }], CardDefs: [{ cardId: 'bash', cost: 2 }], Decks: [{ playerId: 'p1', hand: ['bash'] }],
    AttributeState: [{ entityId: 'hero', attribute: 'Energy', current: 1 }],
    AbilityDefs: [{ abilityId: 'kill', blockedBy: ['in-vent'] }], GrantedAbilities: [{ entityId: 'imp', abilityId: 'kill' }], Tags: [{ entityId: 'imp', tags: ['in-vent'] }],
    StructureDefs: [{ structureId: 'arch-1', upgradesTo: ['arch-2'] }, { structureId: 'mage-2' }, { structureId: 'drill', footprint: '2x2' }],
    Structures: [{ entityId: 't1', structureId: 'arch-1', at: '0,0', cells: ['0,0'] }, { entityId: 'd1', structureId: 'drill', at: '5,5', cells: ['5,5', '6,5', '5,6', '6,6'] }]
  };
  assert.equal(applyCommand(a2, JSON.parse(JSON.stringify(st)), 'PickOffer', { playerId: 'p1', offerId: 'o1', choice: 'ares' }).refused, true);
  assert.equal(applyCommand(a2, JSON.parse(JSON.stringify(st)), 'PickOffer', { playerId: 'p1', offerId: 'o1', choice: 'zeus' }).refused, undefined);
  assert.equal(applyCommand(a2, JSON.parse(JSON.stringify(st)), 'PlayCard', { playerId: 'p1', cardId: 'bash' }).refused, true);
  assert.equal(applyCommand(a2, JSON.parse(JSON.stringify(st)), 'ActivateAbility', { entityId: 'imp', abilityId: 'kill' }).refused, true);
  assert.equal(applyCommand(a2, JSON.parse(JSON.stringify(st)), 'UpgradeStructure', { playerId: 'p1', entityId: 't1', to: 'mage-2' }).refused, true);
  assert.equal(applyCommand(a2, JSON.parse(JSON.stringify(st)), 'PlaceStructure', { playerId: 'p1', structureId: 'drill', at: '4,4' }).refused, true, '4,4 to 5,5 overlaps the drill at 5,5');
  assert.equal(applyCommand(a2, JSON.parse(JSON.stringify(st)), 'PlaceStructure', { playerId: 'p1', structureId: 'drill', at: '2,2' }).refused, undefined);
});

test('v1.1: Tetris: the next piece waits for the clear\'s rules, hold swaps once, O does not turn, rotations kick, input stops after the outcome', async () => {
  const { applyCommand } = await import('../public/js/architecture/check.js');
  const base = () => ({ GridDefs: [{ width: 10, height: 20, pieces: ['I', 'O', 'T'] }], PieceDefs: [{ pieceId: 'O', cells: ['4,0', '5,0', '4,1', '5,1'], rotates: false }, { pieceId: 'T', cells: ['4,1', '3,1', '5,1', '4,0'] }, { pieceId: 'I', cells: ['4,0', '3,0', '5,0', '6,0'] }],
    GridState: [{ cells: [], activePiece: ['4,0', '5,0', '4,1', '5,1'], pieceKind: 'O', next: ['T', 'I'], hold: '' }] });
  const s = base();
  applyCommand(arch, s, 'MoveOnGrid', { move: 'rotate cw' });
  assert.deepEqual(s.GridState[0].activePiece, ['4,0', '5,0', '4,1', '5,1'], 'O does not turn');
  applyCommand(arch, s, 'MoveOnGrid', { move: 'hold' });
  assert.deepEqual([s.GridState[0].pieceKind, s.GridState[0].hold], ['T', 'O']);
  assert.equal(applyCommand(arch, s, 'MoveOnGrid', { move: 'hold' }).events.length, 0, 'hold once per piece');
  const k = base();
  k.GridState[0] = { ...k.GridState[0], pieceKind: 'I', activePiece: ['0,5', '1,5', '2,5', '3,5'] };
  applyCommand(arch, k, 'MoveOnGrid', { move: 'rotate cw' });
  assert.ok(k.GridState[0].activePiece.every((c) => Number(c.split(',')[0]) >= 0), 'a rotation into the wall kicks back onto the board');
  const over = base();
  over.Outcome = [{ winner: 'game' }];
  assert.equal(applyCommand(arch, over, 'MoveOnGrid', { move: 'left' }).refused, true);
  const spawn = base();
  spawn.GridState[0].next = ['T'];
  applyCommand(arch, spawn, 'SpawnPiece', {});
  assert.equal(spawn.GridState[0].next.length, 3, 'the bag refills');
});

test('v1.1: a timer win by lasting is not a tie, 0-0 is; the second encounter group spawns; the day waits for every sleeper', async () => {
  const { dryRun } = await import('../public/js/architecture/check.js');
  const rl = { id: 'r', name: 'R', engine: 'godot', modules: ['scoring', 'win', 'clock'], strategies: ['win-timer'], ruleSettings: { 'win-timer': { timer: 'round' } } };
  const tie = dryRun(arch, rl, { state: {}, events: [{ id: 'TimerExpired', payload: { name: 'round' } }] });
  assert.equal(tie.state.Outcome[0].reason, 'draw', '0-0 with no score rows is a draw');
  const last = { ...rl, ruleSettings: { 'win-timer': { timer: 'round', winner: "'crew'" } } };
  const won = dryRun(arch, last, { state: {}, events: [{ id: 'TimerExpired', payload: { name: 'round' } }] });
  assert.deepEqual([won.state.Outcome[0].winner, won.state.Outcome[0].reason], ['crew', 'time']);
  const enc = { id: 'e', name: 'E', engine: 'godot', modules: ['encounters', 'vitals'] };
  const fight = dryRun(arch, enc, { state: { EncounterDefs: [{ encounterId: 'room', groups: [['rat'], ['wolf']] }] }, events: [{ send: 'StartEncounter', fields: { encounterId: 'room' } }, { send: 'Kill', fields: { entityId: 'rat#1' } }] });
  assert.ok(fight.events.some((e) => e.id === 'EntitySpawned' && e.payload.defId === 'wolf'), 'the second group spawns');
  assert.equal(fight.state.EncounterState[0].cleared, false);
  const farm = { id: 'f', name: 'F', engine: 'godot', modules: ['calendar'] };
  const one = dryRun(arch, farm, { state: { Players: [{ playerId: 'p1' }, { playerId: 'p2' }], Calendar: [{ day: 3 }] }, events: [{ send: 'RequestSleep', fields: { playerId: 'p1' } }] });
  assert.ok(!one.events.some((e) => e.id === 'DayEnded'), 'one of two in bed');
  const both = dryRun(arch, farm, { state: { Players: [{ playerId: 'p1' }, { playerId: 'p2' }], Calendar: [{ day: 3 }] }, events: [{ send: 'RequestSleep', fields: { playerId: 'p1' } }, { send: 'RequestSleep', fields: { playerId: 'p2' } }] });
  assert.ok(both.events.some((e) => e.id === 'DayEnded'));
  assert.deepEqual(both.state.Calendar[0].sleepers, []);
});

test('v1.1: a revive comes before the lose test; crops grow on a new day; squads replace the dead; expect can name a refused send; expectState uses keys', async () => {
  const { dryRun, checkInstance } = await import('../public/js/architecture/check.js');
  const inst = { id: 'a', name: 'A', engine: 'godot', modules: ['attributes', 'vitals', 'win'], strategies: ['win-conditions'],
    ruleSettings: { 'win-conditions': { conditions: [{ side: 'player', result: 'lose', when: "exists(LifeState['hero']) and LifeState['hero'].alive == false" }] } },
    links: [{ id: 'lizard-tail', on: 'Died', if: { reads: [], test: "event.entityId == 'hero'" }, send: 'Revive', map: { entityId: 'event.entityId' } }] };
  const state = { EffectDefs: [{ effectId: 'hit', duration: 'instant', attribute: 'health', attributeChange: 'subtract', amount: 99 }], AttributeState: [{ entityId: 'hero', attribute: 'health', current: 10 }] };
  const res = dryRun(arch, inst, { state, events: [{ send: 'ApplyEffect', fields: { effectId: 'hit', target: 'hero' } }] });
  assert.ok(res.events.some((e) => e.id === 'Revived'));
  assert.equal(res.state.Outcome, undefined, 'revived before the lose test');
  const farm = { id: 'f', name: 'F', engine: 'godot', modules: ['calendar', 'tilemap'] };
  const grow = dryRun(arch, farm, { state: { TileDefs: [{ tileId: 'parsnip', growth: 2 }], Tiles: [{ map: 'farm', layer: 'crop', cell: '1,1', tileId: 'parsnip', state: 'watered', age: 1 }], Calendar: [{ day: 1 }] }, events: [{ send: 'SkipTo', fields: { day: 2 } }] });
  assert.equal(grow.state.Tiles[0].state, 'ready');
  const sq = { id: 's', name: 'S', engine: 'godot', modules: ['squads', 'vitals', 'clock'] };
  const sqState = { SquadDefs: [{ squadDef: 'militia', member: 'footman', size: 2, respawnSeconds: 10 }], Squads: [{ squadId: 'sq1', squadDef: 'militia', members: ['f1', 'f2'] }] };
  const died = dryRun(arch, sq, { state: sqState, events: [{ send: 'Kill', fields: { entityId: 'f1' } }, { wait: 11 }] });
  assert.ok(died.events.some((e) => e.id === 'EntitySpawned' && e.payload.defId === 'footman'), 'a replacement after respawnSeconds');
  assert.equal(died.state.Squads[0].members.length, 2);
  const shop = { id: 'b', name: 'B', engine: 'godot', modules: ['economy', 'inventory'], scenarios: [{ name: 'too poor', state: { ShopDefs: [{ offerId: 'x', sells: 'x', price: 5 }], Offers: [{ offerId: 'o1', playerId: 'p1', choices: [] }] },
    events: [{ send: 'Purchase', fields: { playerId: 'p1', offerId: 'x' } }], expect: [{ send: 'Purchase', refused: true }], expectState: ["Offers['o1'].playerId == 'p1'"] }] };
  const r = checkInstance(arch, shop);
  assert.equal(r.scenarios[0].passed, true, JSON.stringify(r.scenarios[0]));
});
