/**
 * "About you" (2026-12-06, Edward): "Name your game should be before the section that is about you. So in the about
 * you, it should ask firstly what your level is. Secondly, if you're working in a team." Later the same day the single
 * "How much AI do you want to use?" question was split into "How do you want to program the game logic?" (devices,
 * Verse, MCP, AI, or a mix) and "How do you want to create the assets?" (Fortnite's own, bought, both, AI, or AI and
 * Fortnite).
 *
 * Checks the order (Tone -> Name -> Experience -> Team -> Logic -> Assets -> document) forwards and with Back, the
 * progress bar, the answers in links, saved games (old single-AI answers included), the document and the PDF, the
 * tips on the walkthrough, the best guesses, and the screens (one-line titles, picture tiles, the Best guess tag).
 *
 * Run:  node tests/about-you.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { loadLibrary } from '../public/js/gdd-library.js';
import { emptyRecord, applyDefaults, VALUE_LABELS, LEGACY_AI_USE, migrateAiUse, profileDefaults, recordToQuery, recordFromQuery } from '../public/js/design-record.js';
import { parseData } from '../public/js/guide/data.js';
import { createState, nextDesignStep, predecessor, PROGRESS, applyRecordToState, recordFromState, applySavedGame, SCREENS } from '../public/js/guide/state.js';
import { buildGddDocument } from '../public/js/gdd-document.js';
import { renderGddPdf } from '../public/js/gdd-pdf.js';
import { aiTipsFor, LOGIC_TIPS, ASSET_TIPS } from '../public/js/guide/content.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const read = (rel) => readFile(path.join(root, rel), 'utf8');

const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));

function finishedState() {
  const state = createState(dataset, {});
  const base = applyDefaults({ ...emptyRecord(), gameTypeKey: 'combat_box_fights', brandKey: 'original', setting: 'suburbs', tone: 'brutal-but-fair', experienceLevel: null, confirmed: { shape: true, tone: true } }, lib);
  base.answers = (dataset.gameTypes.combat_box_fights.questions || []).map((q) => ({ qId: q.id, optionValue: q.options[0].value }));
  applyRecordToState(state, base, dataset);
  state.experienceChosen = false;
  state.experienceLevel = null;
  return state;
}

test('the answers, in order, with the no-AI choices first', () => {
  assert.deepEqual(Object.keys(VALUE_LABELS.logicBy), ['devices', 'verse', 'mcp', 'ai', 'mix']);
  assert.deepEqual(Object.values(VALUE_LABELS.logicBy), ['Devices only', 'Verse myself', 'MCP helps me', 'AI writes it', 'AI and my own code']);
  assert.deepEqual(Object.keys(VALUE_LABELS.assetsBy), ['fortnite', 'bought', 'fortnite-plus', 'ai', 'mix-ai']);
  assert.equal(VALUE_LABELS.aiUse, undefined, 'the single AI question is gone');
  assert.equal(emptyRecord().confirmed.logicBy, false);
  assert.equal(emptyRecord().confirmed.assetsBy, false);
  assert.equal('aiUse' in emptyRecord(), false);
});

test('best guesses: devices for beginners, Verse for the experienced, Fortnite assets, never AI', () => {
  const guess = (extra) => profileDefaults(lib, { ...emptyRecord(), gameTypeKey: 'combat_box_fights', brandKey: 'original', ...extra });
  assert.equal(guess({ experienceLevel: 'beginner' }).logicBy, 'devices');
  assert.equal(guess({ experienceLevel: 'expert' }).logicBy, 'verse');
  assert.equal(guess({ experienceLevel: 'experienced' }).logicBy, 'verse');
  assert.equal(guess({ experienceLevel: 'beginner' }).assetsBy, 'fortnite');
  for (const key of Object.keys(dataset.gameTypes)) {
    for (const experienceLevel of ['beginner', 'some', 'experienced', 'expert']) {
      const g = profileDefaults(lib, { ...emptyRecord(), gameTypeKey: key, brandKey: 'original', experienceLevel });
      assert.ok(['devices', 'verse'].includes(g.logicBy), `${key} ${experienceLevel}: ${g.logicBy}`);
      assert.ok(['fortnite', 'fortnite-plus'].includes(g.assetsBy), `${key}: ${g.assetsBy}`);
    }
  }
  /* A large game that is not for a beginner leans on Verse and some bought assets. */
  const large = Object.keys(dataset.gameTypes).find((k) => profileDefaults(lib, { ...emptyRecord(), gameTypeKey: k, brandKey: 'original', experienceLevel: 'some' }).assetsBy === 'fortnite-plus');
  assert.ok(large, 'some large game type guesses Fortnite plus bought');
  const at = (experienceLevel, brandKey) => profileDefaults(lib, { ...emptyRecord(), gameTypeKey: large, brandKey, experienceLevel });
  assert.equal(at('some', 'original').logicBy, 'verse');
  assert.equal(at('beginner', 'original').logicBy, 'devices');
  assert.equal(at('some', 'fortnite').assetsBy, 'fortnite', 'a real brand uses its own assets');
});

test('the order: Tone, Name, then About you (experience, team, logic, assets), then the document', () => {
  const state = finishedState();
  const seen = [];
  for (let i = 0; i < 10; i++) {
    const step = nextDesignStep(dataset, state);
    seen.push(step.screen);
    if (step.screen === 'signoff') break;
    if (step.screen === 'name') state.design.nameAsked = true;
    else if (step.screen === 'experience') {
      state.experienceLevel = 'some';
      state.experienceChosen = true;
    } else if (step.screen === 'team') {
      state.design.team = '2-3';
      state.design.confirmed.team = true;
    } else if (step.screen === 'logic') {
      state.design.logicBy = 'mcp';
      state.design.confirmed.logicBy = true;
    } else if (step.screen === 'assets') {
      state.design.assetsBy = 'mix-ai';
      state.design.confirmed.assetsBy = true;
    } else if (step.screen === 'business') {
      state.design.business = { done: true };
    } else assert.fail(`unexpected step ${step.screen}`);
  }
  assert.deepEqual(seen, ['name', 'experience', 'team', 'logic', 'assets', 'signoff']);
  assert.equal(recordFromState(state).logicBy, 'mcp');
  assert.equal(recordFromState(state).assetsBy, 'mix-ai');
});

test('Back walks the whole chain from the document to the tone', () => {
  const state = finishedState();
  const chain = [];
  let screen = 'signoff';
  state.design.business = { done: true };
  for (let i = 0; i < 8 && screen !== 'tone'; i++) {
    state.screen = screen;
    screen = predecessor(dataset, state).screen;
    chain.push(screen);
  }
  assert.deepEqual(chain, ['assets', 'logic', 'team', 'experience', 'name', 'tone'], 'the feeling is the last look page without the look data (2026-12-21: the place comes first again)');
});

test('the progress bar and the screen list follow the new order', () => {
  assert.ok(PROGRESS.tone < PROGRESS.name && PROGRESS.name < PROGRESS.experience && PROGRESS.experience < PROGRESS.team && PROGRESS.team < PROGRESS.logic && PROGRESS.logic < PROGRESS.assets && PROGRESS.assets < PROGRESS.signoff);
  assert.ok(SCREENS.includes('team') && SCREENS.includes('logic') && SCREENS.includes('assets') && !SCREENS.includes('ai'));
});

test('links carry both answers, check them, and keep them unconfirmed unless the link says so', () => {
  const record = { ...emptyRecord(), gameTypeKey: 'combat_box_fights', brandKey: 'original', logicBy: 'verse', assetsBy: 'bought' };
  const query = recordToQuery(record);
  assert.match(query, /logicBy=verse/);
  assert.match(query, /assetsBy=bought/);
  const back = recordFromQuery(query, { dataset, lib }).record;
  assert.equal(back.logicBy, 'verse');
  assert.equal(back.assetsBy, 'bought');
  assert.equal(back.confirmed.logicBy, false);
  const confirmed = recordFromQuery(`${query}&confirmed=logicBy,assetsBy`, { dataset, lib }).record;
  assert.equal(confirmed.confirmed.logicBy, true);
  assert.equal(confirmed.confirmed.assetsBy, true);
  const bad = recordFromQuery('from=guided&gameTypeKey=combat_box_fights&logicBy=robots&assetsBy=magic', { dataset, lib });
  assert.equal(bad.record.logicBy, null);
  assert.deepEqual(bad.ignored, ['logicBy=robots', 'assetsBy=magic']);
  /* An old link with neither answer: nothing chosen, so both screens are still asked. */
  const state = createState(dataset, {});
  const old = applyDefaults({ ...emptyRecord(), gameTypeKey: 'combat_box_fights', brandKey: 'original' }, lib);
  applyRecordToState(state, old, dataset);
  assert.equal(state.design.confirmed.logicBy, false);
  assert.equal(state.design.confirmed.assetsBy, false);
});

test('an old link with the single AI answer (aiUse=...) still loads, as the two answers that replaced it', () => {
  const link = (use, confirmedToo) => recordFromQuery(`from=guided&gameTypeKey=combat_box_fights&aiUse=${use}${confirmedToo ? '&confirmed=aiUse' : ''}`, { dataset, lib });
  const everything = link('everything', true);
  assert.deepEqual(everything.ignored, []);
  assert.equal(everything.record.logicBy, 'ai');
  assert.equal(everything.record.assetsBy, 'ai');
  assert.equal(everything.record.confirmed.logicBy, true);
  assert.equal(everything.record.confirmed.assetsBy, true);
  assert.equal('aiUse' in everything.record, false);
  const mcp = link('mcp-code', true).record;
  assert.equal(mcp.logicBy, 'mcp');
  assert.equal(mcp.confirmed.logicBy, true);
  assert.equal(mcp.confirmed.assetsBy, false, 'MCP for the code said nothing about the assets: still asked');
  const art = link('art-only', true).record;
  assert.equal(art.assetsBy, 'ai');
  assert.equal(art.confirmed.assetsBy, true);
  assert.equal(art.confirmed.logicBy, false);
  assert.equal(link('none', true).record.confirmed.logicBy, false, 'No AI says nothing about devices or Verse: still asked');
  assert.equal(link('everything', false).record.confirmed.logicBy, false, 'unconfirmed stays unconfirmed');
  assert.deepEqual(link('robots', false).ignored, ['aiUse=robots']);
  for (const use of Object.keys(LEGACY_AI_USE)) {
    const mapped = LEGACY_AI_USE[use];
    for (const field of ['logicBy', 'assetsBy']) assert.ok(!mapped[field] || Object.hasOwn(VALUE_LABELS[field], mapped[field]), `${use} maps to a real ${field}`);
  }
});

test('a game saved before these questions loads with nothing chosen; one saved with the old AI answer is migrated', () => {
  const state = createState(dataset, {});
  const saved = { id: 'g1', name: 'Old Save', gameTypeKey: 'combat_box_fights', brandKey: 'original', answers: [], design: { setting: 'suburbs', tone: 'brutal-but-fair', team: 'solo', confirmed: { tone: true } } };
  applySavedGame(state, saved, dataset);
  assert.equal(state.design.confirmed.logicBy, false);
  assert.equal(state.design.confirmed.assetsBy, false);
  assert.equal('aiUse' in state.design, false);
  assert.equal(state.design.confirmed.team, true, 'a team saved before best guesses stays the creator\'s pick');
  const kept = createState(dataset, {});
  applySavedGame(kept, { ...saved, design: { ...saved.design, aiUse: 'everything', confirmed: { aiUse: true } } }, dataset);
  assert.equal(kept.design.logicBy, 'ai');
  assert.equal(kept.design.assetsBy, 'ai');
  assert.equal(kept.design.confirmed.logicBy, true);
  assert.equal(kept.design.confirmed.assetsBy, true);
  assert.equal('aiUse' in kept.design, false);
  assert.equal('aiUse' in kept.design.confirmed, false);
  const rec = migrateAiUse({ aiUse: 'art-only', confirmed: { aiUse: true } });
  assert.equal(rec.assetsBy, 'ai');
});

test('the document and the PDF show the logic and the assets in Scope and risks, marked when a best guess', () => {
  const state = finishedState();
  state.experienceLevel = 'some';
  state.experienceChosen = true;
  state.design.logicBy = 'devices';
  state.design.assetsBy = 'fortnite';
  const guessDoc = buildGddDocument({ dataset, lib, record: recordFromState(state), edits: {}, authored: {}, signoff: null });
  assert.match(JSON.stringify(guessDoc), /"label":"Game logic","value":"Devices only \(best guess\)"/);
  assert.match(JSON.stringify(guessDoc), /"label":"Assets","value":"Fortnite and Epic \(best guess\)"/);
  state.design.logicBy = 'mcp';
  state.design.confirmed.logicBy = true;
  state.design.assetsBy = 'mix-ai';
  state.design.confirmed.assetsBy = true;
  const doc = buildGddDocument({ dataset, lib, record: recordFromState(state), edits: {}, authored: {}, signoff: null });
  assert.match(JSON.stringify(doc), /"label":"Game logic","value":"MCP helps me"/);
  assert.match(JSON.stringify(doc), /"label":"Assets","value":"AI and Fortnite mix"/);
  const pdf = Buffer.from(renderGddPdf(doc, {})).toString('latin1');
  /* The PDF prints fact labels in capitals and may wrap the value onto two lines. */
  assert.ok(pdf.includes('GAME LOGIC') && pdf.includes('ASSETS') && pdf.includes('MCP'), 'the PDF carries both answers');
});

test('tips: none for devices, Verse and Fortnite assets, phrased as options, and only on steps that exist', async () => {
  assert.deepEqual(aiTipsFor('devices', 'fortnite', 'create_project'), []);
  assert.deepEqual(aiTipsFor('verse', 'fortnite', 'core_devices'), []);
  assert.deepEqual(aiTipsFor('devices', 'fortnite', 'look_good'), []);
  assert.ok(aiTipsFor('mcp', 'fortnite', 'create_project').length > 0);
  assert.ok(aiTipsFor('ai', 'fortnite', 'core_devices').length > 1, 'AI-written logic adds the check tip');
  assert.ok(aiTipsFor('devices', 'ai', 'look_good').length > 0);
  assert.ok(aiTipsFor('devices', 'bought', 'look_good').length > 0);
  assert.deepEqual(aiTipsFor('devices', 'ai', 'create_project'), []);
  assert.equal(aiTipsFor('mcp', 'ai', 'look_good').length, 1, 'only the asset tip lands on the look step');
  const content = await read('public/js/guide/content.js');
  const ids = new Set([...content.matchAll(/\bid: '([a-z_]+)'/g)].map((m) => m[1]));
  for (const [kind, table, labels] of [['logic', LOGIC_TIPS, VALUE_LABELS.logicBy], ['assets', ASSET_TIPS, VALUE_LABELS.assetsBy]]) {
    assert.deepEqual(Object.keys(table), Object.keys(labels), `${kind}: a tip entry for every choice`);
    for (const [use, steps] of Object.entries(table)) {
      for (const [stepId, tips] of Object.entries(steps)) {
        assert.ok(ids.has(stepId), `${use}: no walkthrough step "${stepId}"`);
        for (const tip of tips) assert.match(tip, /\b(can|could|may|might|if|allows)\b|\?/i, `${use} ${stepId}: phrase the tip as an option: "${tip}"`);
      }
    }
  }
  assert.match(await read('public/js/guide/screens/walkthrough.js'), /aiTipsFor\(/);
});

test('the screens: one-line titles, picture tiles, Best guess tag, Back, and every icon on disk', async () => {
  const screen = await read('public/js/guide/screens/profile.js');
  assert.match(screen, /title: 'Who is building it\?'/);
  assert.match(screen, /title: 'How do you want to program the game logic\?'/);
  assert.match(screen, /title: 'How do you want to create the assets\?'/);
  assert.doesNotMatch(screen, /How much AI/);
  assert.match(screen, /pageTitle\(screen\.title, \{ className: 'is-oneline' \}\)/);
  assert.match(screen, /About you · \$\{screen\.step\} of 4/);
  assert.match(screen, /'Best guess'/);
  assert.match(screen, /actions\.back\(\)/);
  assert.match(await read('public/js/guide/screens/experience.js'), /About you · 1 of 4/);
  for (const t of ['Who is building it?', 'How do you want to program the game logic?', 'How do you want to create the assets?']) assert.ok(t.length <= 48, `${t} fits on one line`);
  const css = await read('public/css/guide.css');
  assert.match(css, /\.g-xp-row\.g-xp-row-3 \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/);
  assert.match(css, /\.g-xp-row\.g-xp-row-5 \{ grid-template-columns: repeat\(5, minmax\(0, 1fr\)\);/, 'five tiles in a row');
  const icons = [...Object.keys(VALUE_LABELS.team).map((v) => `team-${v}`), ...Object.keys(VALUE_LABELS.logicBy).map((v) => `logicBy-${v}`), ...Object.keys(VALUE_LABELS.assetsBy).map((v) => `assetsBy-${v}`)];
  for (const name of icons) {
    for (const suffix of ['', '.mask-dark', '.mask-main', '.mask-light']) {
      await access(path.join(root, `public/concepts/_media/choice-icons/profile/p-${name}${suffix}.webp`));
    }
  }
  const signoff = await read('public/js/guide/screens/signoff.js');
  assert.match(signoff, /dropdownField\('logicBy'/);
  assert.match(signoff, /dropdownField\('assetsBy'/);
  assert.match(signoff, /dropdownField\('team'/);
  assert.match(signoff, /dropdownField\('timeAvailable'/);
});
