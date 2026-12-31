/**
 * "Name your game" (2026-12-05): the name banks, the ideas they give, and the screen's place in the flow.
 *
 * Checks every setting has silly, serious and epic names (and setting words for the game-type pairs), every game
 * type has its words, the generic bank and the own-place templates; that the names pass the sanity filter (short,
 * plain characters, no brands, no Fortnite marks, no rude words, no duplicates); that the ideas rotate the same way
 * every time without an immediate repeat; and that the screen sits between the last choice and the design document,
 * with Back, Skip and a typed name that reaches the document and the PDF.
 *
 * Run:  node tests/name-banks.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { loadLibrary, OWN_SETTING, OPEN_SETTING } from '../public/js/gdd-library.js';
import { emptyRecord, applyDefaults } from '../public/js/design-record.js';
import { parseData } from '../public/js/guide/data.js';
import { parseHash, toHash } from '../public/js/guide/router.js';
import { createState, nextDesignStep, predecessor, progressFor, PROGRESS, applyRecordToState, recordFromState, trailFor } from '../public/js/guide/state.js';
import { buildGddDocument } from '../public/js/gdd-document.js';
import { renderGddPdf } from '../public/js/gdd-pdf.js';
import { TONES, namePools, nameSeed, nameAt, suggestionsFor, ideaFor, placeFrom, seededOrder } from '../public/js/name-banks.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const read = (rel) => readFile(path.join(root, rel), 'utf8');

const banks = await readJson('public/data/library/name-banks.json');
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const allSettings = lib.settingGroups.flatMap((g) => g.settings);
const typeKeys = Object.keys(dataset.gameTypes);

/* The sanity filter. Whole words, case ignored. */
const BANNED = [
  /* Fortnite's own marks and places */
  'fortnite', 'battle bus', 'victory royale', 'v-bucks', 'vbucks', 'battle pass', 'tilted', 'pleasant park', 'retail row', 'salty springs',
  'peely', 'jonesy', 'supply llama', 'zero build', 'zero point', 'llama', 'epic games', 'uefn', 'creative',
  /* other games, films and brands the writers were warned off */
  'lego', 'minecraft', 'roblox', 'pokemon', 'pokémon', 'mario', 'zelda', 'among us', 'squid game', 'hunger games', 'star wars', 'star trek', 'jedi',
  'hogwarts', 'jurassic', 'ghostbusters', 'toy story', 'disney', 'marvel', 'batman', 'monopoly', 'scrabble', 'candy crush', 'tetris', 'halo',
  'overwatch', 'rocket league', 'hot wheels', 'nerf', 'barbie', 'transformers', 'narnia', 'middle-earth', 'walking dead', 'stranger things',
  'flintstones', 'wonka', 'assassin', 'red dead', 'mass effect', 'doctor who', 'tron', 'hearthstone', 'pac-man', 'sonic', 'kirby',
  /* money and reward promises */
  'free', 'coins', 'cash', 'xp', 'prize', 'prizes', 'reward', 'rewards', 'money',
  /* rude words */
  'hell', 'damn', 'crap', 'sucks', 'butt', 'poop', 'pee', 'fart', 'kill', 'blood', 'gore', 'drunk', 'beer', 'sexy'
];
const bannedIn = (name) => BANNED.filter((w) => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')}([^a-z]|$)`, 'i').test(name));
const PLAIN = /^[A-Za-z][A-Za-z' &:,!?.-]*$/;
const wordCount = (name) => name.split(/\s+/).filter((w) => /[A-Za-z]/.test(w)).length;

function checkName(name, where, problems, { maxWords = 4, maxChars = 28 } = {}) {
  if (typeof name !== 'string' || !name.trim()) return problems.push(`${where}: empty`);
  if (!PLAIN.test(name)) problems.push(`${where}: "${name}" has characters outside the plain set`);
  if (wordCount(name) > maxWords) problems.push(`${where}: "${name}" is more than ${maxWords} words`);
  if (name.length > maxChars) problems.push(`${where}: "${name}" is longer than ${maxChars} characters`);
  if (/\d/.test(name)) problems.push(`${where}: "${name}" has a digit`);
  const hit = bannedIn(name);
  if (hit.length) problems.push(`${where}: "${name}" uses ${hit.join(', ')}`);
}

test('every setting has silly, serious and epic names (8 to 12 each) and setting words', () => {
  assert.equal(allSettings.length, 71);
  const problems = [];
  for (const s of allSettings) {
    const e = banks.settings[s.id];
    if (!e) {
      problems.push(`${s.id}: no names`);
      continue;
    }
    for (const tone of TONES) {
      const n = (e[tone] || []).length;
      if (n < 8 || n > 12) problems.push(`${s.id} ${tone}: ${n} names (8 to 12)`);
      const w = ((e.words || {})[tone] || []).length;
      if (w < 3) problems.push(`${s.id} ${tone}: ${w} setting words (at least 3)`);
      for (const name of e[tone] || []) {
        checkName(name, `${s.id} ${tone}`, problems);
        if (name.toLowerCase() === s.label.toLowerCase()) problems.push(`${s.id}: "${name}" is just the setting's name`);
      }
      for (const word of (e.words || {})[tone] || []) checkName(word, `${s.id} ${tone} word`, problems, { maxWords: 2, maxChars: 16 });
    }
  }
  assert.deepEqual(problems, [], problems.join('\n'));
  assert.deepEqual(Object.keys(banks.settings).sort(), allSettings.map((s) => s.id).sort(), 'no names for settings that are not on the list');
});

test('every game type has its words; the generic bank and the own-place templates are there', () => {
  const problems = [];
  for (const key of typeKeys) {
    const t = banks.gameTypes[key];
    if (!t) {
      problems.push(`${key}: no game-type words`);
      continue;
    }
    for (const tone of TONES) {
      if ((t[tone] || []).length < 2) problems.push(`${key} ${tone}: fewer than 2 words`);
      for (const w of t[tone] || []) checkName(w, `${key} ${tone}`, problems, { maxWords: 3, maxChars: 18 });
    }
  }
  for (const tone of TONES) {
    assert.ok(banks.generic[tone].length >= 12, `generic ${tone} has at least 12 names`);
    for (const n of banks.generic[tone]) checkName(n, `generic ${tone}`, problems);
    assert.ok(banks.genericWords[tone].length >= 3, `generic ${tone} words`);
    assert.ok(banks.own[tone].length >= 4, `own-place ${tone} templates`);
    for (const t of banks.own[tone]) {
      if (!t.includes('{place}')) problems.push(`own ${tone}: "${t}" has no {place}`);
      checkName(t.replace('{place}', 'Floating Market'), `own ${tone}`, problems, { maxWords: 6, maxChars: 40 });
    }
  }
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('no duplicates: a setting never repeats a name, and the banks share few names across settings', () => {
  const problems = [];
  const everywhere = new Map();
  for (const [id, e] of Object.entries(banks.settings)) {
    const names = TONES.flatMap((t) => e[t]).map((n) => n.toLowerCase());
    const dupes = names.filter((n, i) => names.indexOf(n) !== i);
    if (dupes.length) problems.push(`${id} repeats ${[...new Set(dupes)].join(', ')}`);
    for (const n of new Set(names)) everywhere.set(n, [...(everywhere.get(n) || []), id]);
  }
  const shared = [...everywhere].filter(([, ids]) => ids.length > 1);
  if (shared.length) problems.push(`names in more than one setting: ${shared.map(([n, ids]) => `${n} (${ids.join(', ')})`).join('; ')}`);
  const generic = TONES.flatMap((t) => banks.generic[t]).map((n) => n.toLowerCase());
  if (new Set(generic).size !== generic.length) problems.push('the generic bank repeats a name');
  assert.deepEqual(problems, [], problems.join('\n'));
});

const record = (setting, gameTypeKey = 'combat_box_fights', extra = {}) => ({ ...emptyRecord(), gameTypeKey, brandKey: 'original', setting, tone: 'brutal-but-fair', ...extra });

test('every setting and game type gives three ideas, one per tone, and pairs read "<setting word> <type word>"', () => {
  for (const s of allSettings) {
    for (const key of [typeKeys[0], 'sim_tycoon_tycoon', 'party_minigames_trivia_quiz', 'strategy_defense_custom']) {
      const ideas = suggestionsFor(banks, record(s.id, key), 0);
      assert.deepEqual(ideas.map((i) => i.tone), TONES, `${s.id} + ${key}`);
      const pools = namePools(banks, record(s.id, key));
      const all = TONES.flatMap((t) => pools[t]).map((n) => n.toLowerCase());
      assert.equal(new Set(all).size, all.length, `${s.id} + ${key}: a name sits in one tone only`);
    }
  }
  const pools = namePools(banks, record('haunted-house', 'combat_box_fights'));
  const pair = `${banks.settings['haunted-house'].words.epic[0]} ${banks.gameTypes.combat_box_fights.epic[0]}`;
  assert.ok(pools.epic.includes(pair), `the epic pool has the pair "${pair}"`);
});

test('the ideas rotate the same way every time, use up a pool before repeating, and never repeat back to back', () => {
  const r = record('pirates', 'sports_circuit_racing');
  assert.deepEqual(suggestionsFor(banks, r, 3), suggestionsFor(banks, r, 3), 'the same design and round give the same ideas');
  assert.deepEqual(seededOrder(['a', 'b', 'c', 'd'], 'x'), seededOrder(['a', 'b', 'c', 'd'], 'x'));
  const pools = namePools(banks, r);
  const seed = nameSeed(r);
  for (const tone of TONES) {
    const pool = pools[tone];
    const first = Array.from({ length: pool.length }, (_, n) => nameAt(pool, `${seed}|${tone}`, n));
    assert.deepEqual([...first].sort(), [...pool].sort(), `${tone}: one pass shows every name once`);
    let previous = null;
    for (let n = 0; n < pool.length * 5; n += 1) {
      const name = nameAt(pool, `${seed}|${tone}`, n);
      assert.notEqual(name, previous, `${tone}: round ${n} repeats the name before it`);
      previous = name;
    }
  }
  /* A different game type moves the ideas too. */
  assert.notDeepEqual(suggestionsFor(banks, r, 0), suggestionsFor(banks, record('pirates', 'puzzle_escape_room'), 0));
});

test('"Describe your own" uses the creator\'s words; "Not sure yet" and a brand game use the generic bank', () => {
  assert.equal(placeFrom('a floating market above the clouds'), 'Floating Market');
  assert.equal(placeFrom('The moon'), 'Moon');
  assert.equal(placeFrom('an underground sweet factory with lava'), 'Underground Sweet Factory');
  assert.equal(placeFrom(''), null);
  const own = namePools(banks, record(OWN_SETTING, 'combat_box_fights', { settingText: 'a floating market above the clouds' }));
  for (const tone of TONES) {
    assert.ok(own[tone].some((n) => n.includes('Floating Market')), `${tone} has a name with the creator's place`);
    assert.ok(!own[tone].some((n) => banks.generic[tone].includes(n)), `${tone}: "Legends Rise" says nothing about their place`);
    assert.ok(own[tone].length >= 4, `${tone} has others to show`);
  }
  const open = namePools(banks, record(OPEN_SETTING));
  for (const tone of TONES) for (const n of banks.generic[tone]) assert.ok(open[tone].includes(n) || TONES.some((t) => open[t].includes(n)));
  const brand = suggestionsFor(banks, { ...record(null), brandKey: 'star-wars' }, 0);
  assert.equal(brand.length, 3, 'a brand game still gets three ideas');
});

test('the design document\'s "Try X instead" takes turns through the same ideas and skips the current name', async () => {
  const r = record('jungle', 'platforming_parkour');
  const first = ideaFor(banks, r, 0, '');
  assert.equal(first.tone, 'silly');
  assert.equal(first.name, suggestionsFor(banks, r, 0)[0].name, 'the first idea is the screen\'s first silly idea');
  const next = ideaFor(banks, r, first.step + 1, first.name);
  assert.equal(next.tone, 'serious');
  assert.notEqual(next.name, first.name);
  assert.notEqual(ideaFor(banks, r, 0, first.name).name, first.name, 'never offers the name the game already has');
  const signoff = await read('public/js/guide/screens/signoff.js');
  assert.match(signoff, /ideaFor\(ctx\.nameBanks/);
  assert.match(signoff, /Try "\$\{idea\.name\}" instead/);
});

/* ------------------------------------------------ the flow ------------------------------------------------ */

function finishedState() {
  const state = createState(dataset, {});
  const base = applyDefaults({ ...emptyRecord(), gameTypeKey: 'combat_box_fights', brandKey: 'original', setting: 'suburbs', tone: 'brutal-but-fair', experienceLevel: 'some', confirmed: { shape: true, tone: true } }, lib);
  const type = dataset.gameTypes.combat_box_fights;
  base.answers = (type.questions || []).map((q) => ({ qId: q.id, optionValue: q.options[0].value }));
  applyRecordToState(state, base, dataset);
  return state;
}

test('the name screen comes after the tone and before About you, once; Back goes either way', () => {
  const state = finishedState();
  assert.deepEqual(nextDesignStep(dataset, state), { screen: 'name', qId: null }, 'with everything chosen, the next step is the name');
  state.design.nameAsked = true;
  assert.equal(nextDesignStep(dataset, state).screen, 'team', 'named or skipped, About you goes on (2026-12-06 order)');
  /* Before the experience level is chosen, the name still comes first. */
  const early = finishedState();
  early.experienceChosen = false;
  early.experienceLevel = null;
  assert.equal(nextDesignStep(dataset, early).screen, 'name');
  early.design.nameAsked = true;
  assert.equal(nextDesignStep(dataset, early).screen, 'experience');
  state.screen = 'name';
  assert.deepEqual(predecessor(dataset, state), { screen: 'tone' }, 'Back from the name is the last look page (the feeling, with no look data; 2026-12-21 the place comes first again)');
  state.screen = 'experience';
  assert.deepEqual(predecessor(dataset, state), { screen: 'name' }, 'Back from About you is the name');
  state.screen = 'name';
  assert.equal(progressFor(dataset, state), PROGRESS.name);
  assert.ok(PROGRESS.tone < PROGRESS.name && PROGRESS.name < PROGRESS.experience, 'one step on the progress bar, in order');
  assert.equal(trailFor(dataset, state).at(-1).label, 'Part 3 · Finish · Name your game');
  assert.equal(toHash({ screen: 'name' }), '#/name');
  assert.deepEqual(parseHash('#/name'), { screen: 'name' });
  /* A design that arrives named (a link, the chat, a saved game) goes straight to the document. */
  const named = createState(dataset, {});
  applyRecordToState(named, { ...recordFromState(finishedState()), name: 'Chat Named It' }, dataset);
  assert.equal(named.design.nameAsked, true);
  assert.equal(named.gameName, 'Chat Named It');
});

test('a typed name is the game\'s name on the document and in the PDF; skipping leaves it unnamed', () => {
  const state = finishedState();
  state.gameName = 'Cul-de-sac Chaos';
  const doc = buildGddDocument({ dataset, lib, record: recordFromState(state), edits: {}, authored: {}, signoff: null });
  assert.equal(doc.cover.name, 'Cul-de-sac Chaos');
  const pdf = Buffer.from(renderGddPdf(doc, {})).toString('latin1');
  assert.ok(pdf.includes('Cul-de-sac Chaos') || pdf.includes('Cul-de-sac') , 'the PDF carries the name');
  state.gameName = '';
  assert.equal(buildGddDocument({ dataset, lib, record: recordFromState(state), edits: {}, authored: {}, signoff: null }).cover.name, 'Untitled game');
});

test('the screen: a big box, three ideas, Show me others, Skip, Back; the actions behind them', async () => {
  const screen = await read('public/js/guide/screens/name.js');
  assert.match(screen, /pageTitle\('Name your game'/);
  assert.match(screen, /'aria-label': 'Game name'/);
  assert.match(screen, /suggestionsFor\(ctx\.nameBanks, recordFromState\(state\), round\)/);
  assert.match(screen, /Show me others/);
  assert.match(screen, /label: 'Skip, name it later'[^\n]*finishNaming\(\{ skip: true \}\)/);
  assert.match(screen, /label: 'Back'[^\n]*actions\.back\(\)/);
  assert.match(screen, /e\.key === 'Enter'/, 'Enter in the box goes on');
  assert.match(screen, /actions\.pickName\(idea\.name\)/);
  const app = await read('public/js/guide/app.js');
  assert.match(app, /finishNaming\(\{ skip = false \} = \{\}\) \{\s*\n\s*if \(skip\) state\.gameName = '';[\s\S]{0,160}nameAsked = true;[\s\S]{0,420}goNext\(ctx\);/);
  /* Saving or building from the downloads page with no name asks here, then carries on (2026-12-28). */
  assert.match(app, /askName\('save'\)/);
  assert.match(app, /askName\('build'\)/);
  assert.match(app, /shuffleNames\(\) \{\s*\n\s*state\.design\.nameRound = \(state\.design\.nameRound \|\| 0\) \+ 1;/);
  assert.match(app, /name: renderName/);
  assert.match(app, /fetchAgain\('data\/library\/name-banks\.json'/);
  assert.doesNotMatch(app, /islandFor|suggestIslandName/, 'the guide no longer names a game from the randomiser\'s island names');
});

test('the layout: three ideas across, one column on a phone', async () => {
  const css = await read('public/css/guide.css');
  assert.match(css, /\.g-name-ideas-row \{[^}]*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(css, /@media \(max-width: 760px\) \{\s*\n\s*\.g-name-ideas-row \{ grid-template-columns: 1fr;/);
});

test('the randomiser keeps its own island names and never reads the name banks', async () => {
  for (const file of ['public/js/randomise-page.js', 'public/js/randomise-app.js', 'public/concepts/randomiser-1-slots/randomiser.js', 'public/js/island-names.js']) {
    assert.doesNotMatch(await read(file), /name-banks/, `${file} does not read the name banks`);
  }
});
