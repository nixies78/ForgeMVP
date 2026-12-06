/**
 * "About you" (2026-12-06, Edward): "Name your game should be before the section that is about you. So in the about
 * you, it should ask firstly what your level is. Secondly, if you're working in a team. Thirdly, it should ask you
 * how much AI you want to use. And if it is none, that should be the first selection."
 *
 * Checks the order (Tone -> Name -> Experience -> Team -> AI use -> document) forwards and with Back, the progress
 * bar, the AI answer in links, saved games, the document and the PDF, the AI tips on the walkthrough, and the two
 * new screens (one-line titles, picture tiles, the Best guess tag).
 *
 * Run:  node tests/about-you.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { loadLibrary } from '../public/js/gdd-library.js';
import { emptyRecord, applyDefaults, VALUE_LABELS, DEFAULT_AI_USE, recordToQuery, recordFromQuery } from '../public/js/design-record.js';
import { parseData } from '../public/js/guide/data.js';
import { createState, nextDesignStep, predecessor, PROGRESS, applyRecordToState, recordFromState, applySavedGame, SCREENS } from '../public/js/guide/state.js';
import { buildGddDocument } from '../public/js/gdd-document.js';
import { renderGddPdf } from '../public/js/gdd-pdf.js';
import { aiTipsFor, AI_TIPS } from '../public/js/guide/content.js';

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

test('the AI answers, in the order Edward gave, with No AI first and the best guess', () => {
  assert.deepEqual(Object.keys(VALUE_LABELS.aiUse), ['none', 'mcp-code', 'art-only', 'everything']);
  assert.deepEqual(Object.values(VALUE_LABELS.aiUse), ['No AI', 'MCP helps with the code', 'AI for the art only', 'AI for everything']);
  assert.equal(DEFAULT_AI_USE, 'none');
  assert.equal(emptyRecord().confirmed.aiUse, false);
});

test('the order: Tone, Name, then About you (experience, team, AI use), then the document', () => {
  const state = finishedState();
  const seen = [];
  for (let i = 0; i < 8; i++) {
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
    } else if (step.screen === 'ai') {
      state.design.aiUse = 'mcp-code';
      state.design.confirmed.aiUse = true;
    } else assert.fail(`unexpected step ${step.screen}`);
  }
  assert.deepEqual(seen, ['name', 'experience', 'team', 'ai', 'signoff']);
  assert.equal(recordFromState(state).aiUse, 'mcp-code');
});

test('Back walks the whole chain from the document to the tone', () => {
  const state = finishedState();
  const chain = [];
  let screen = 'signoff';
  for (let i = 0; i < 6 && screen !== 'tone'; i++) {
    state.screen = screen;
    screen = predecessor(dataset, state).screen;
    chain.push(screen);
  }
  assert.deepEqual(chain, ['ai', 'team', 'experience', 'name', 'tone']);
});

test('the progress bar and the screen list follow the new order', () => {
  assert.ok(PROGRESS.tone < PROGRESS.name && PROGRESS.name < PROGRESS.experience && PROGRESS.experience < PROGRESS.team && PROGRESS.team < PROGRESS.ai && PROGRESS.ai < PROGRESS.signoff);
  assert.ok(SCREENS.includes('team') && SCREENS.includes('ai'));
});

test('links carry the AI answer, check it, and keep it unconfirmed unless the link says so', () => {
  const record = { ...emptyRecord(), gameTypeKey: 'combat_box_fights', brandKey: 'original', aiUse: 'art-only' };
  const query = recordToQuery(record);
  assert.match(query, /aiUse=art-only/);
  const back = recordFromQuery(query, { dataset, lib }).record;
  assert.equal(back.aiUse, 'art-only');
  assert.equal(back.confirmed.aiUse, false);
  const confirmed = recordFromQuery(`${query}&confirmed=aiUse`, { dataset, lib }).record;
  assert.equal(confirmed.confirmed.aiUse, true);
  const bad = recordFromQuery('from=guided&gameTypeKey=combat_box_fights&aiUse=robots', { dataset, lib });
  assert.equal(bad.record.aiUse, null);
  assert.deepEqual(bad.ignored, ['aiUse=robots']);
  /* An old link with no AI answer gets the best guess, not confirmed, so the AI screen is still asked. */
  const state = createState(dataset, {});
  const old = applyDefaults({ ...emptyRecord(), gameTypeKey: 'combat_box_fights', brandKey: 'original' }, lib);
  applyRecordToState(state, old, dataset);
  assert.equal(state.design.aiUse, DEFAULT_AI_USE);
  assert.equal(state.design.confirmed.aiUse, false);
});

test('a game saved before the AI question loads with the best guess, unconfirmed', () => {
  const state = createState(dataset, {});
  const saved = { id: 'g1', name: 'Old Save', gameTypeKey: 'combat_box_fights', brandKey: 'original', answers: [], design: { setting: 'suburbs', tone: 'brutal-but-fair', team: 'solo', confirmed: { tone: true } } };
  applySavedGame(state, saved, dataset);
  assert.equal(state.design.aiUse, 'none');
  assert.equal(state.design.confirmed.aiUse, false);
  assert.equal(state.design.confirmed.team, true, 'a team saved before best guesses stays the creator\'s pick');
  const kept = createState(dataset, {});
  applySavedGame(kept, { ...saved, design: { ...saved.design, aiUse: 'everything', confirmed: { aiUse: true } } }, dataset);
  assert.equal(kept.design.aiUse, 'everything');
  assert.equal(kept.design.confirmed.aiUse, true);
});

test('the document and the PDF show AI use in Scope and risks, marked when it is a best guess', () => {
  const state = finishedState();
  state.experienceLevel = 'some';
  state.experienceChosen = true;
  const guessDoc = buildGddDocument({ dataset, lib, record: recordFromState(state), edits: {}, authored: {}, signoff: null });
  assert.match(JSON.stringify(guessDoc), /"label":"AI use","value":"No AI \(best guess\)"/);
  state.design.aiUse = 'mcp-code';
  state.design.confirmed.aiUse = true;
  const doc = buildGddDocument({ dataset, lib, record: recordFromState(state), edits: {}, authored: {}, signoff: null });
  assert.match(JSON.stringify(doc), /"label":"AI use","value":"MCP helps with the code"/);
  const pdf = Buffer.from(renderGddPdf(doc, {})).toString('latin1');
  /* The PDF prints fact labels in capitals and may wrap the value onto two lines. */
  assert.ok(pdf.includes('AI USE') && pdf.includes('MCP'), 'the PDF carries the AI answer');
});

test('AI tips: none for No AI, phrased as options, and only on steps that exist', async () => {
  assert.deepEqual(aiTipsFor('none', 'create_project'), []);
  assert.ok(aiTipsFor('mcp-code', 'create_project').length > 0);
  assert.ok(aiTipsFor('art-only', 'look_good').length > 0);
  assert.deepEqual(aiTipsFor('art-only', 'create_project'), []);
  const content = await read('public/js/guide/content.js');
  const ids = new Set([...content.matchAll(/\bid: '([a-z_]+)'/g)].map((m) => m[1]));
  for (const [use, steps] of Object.entries(AI_TIPS)) {
    for (const [stepId, tips] of Object.entries(steps)) {
      assert.ok(ids.has(stepId), `${use}: no walkthrough step "${stepId}"`);
      for (const tip of tips) assert.match(tip, /\b(can|could|may|might|if)\b|\?/i, `${use} ${stepId}: phrase the tip as an option: "${tip}"`);
    }
  }
  assert.match(await read('public/js/guide/screens/walkthrough.js'), /aiTipsFor\(/);
});

test('the two screens: one-line titles, picture tiles, Best guess tag, Back, and every icon on disk', async () => {
  const screen = await read('public/js/guide/screens/profile.js');
  assert.match(screen, /title: 'Who is building it\?'/);
  assert.match(screen, /title: 'How much AI do you want to use\?'/);
  assert.match(screen, /pageTitle\(screen\.title, \{ className: 'is-oneline' \}\)/);
  assert.match(screen, /About you · \$\{screen\.step\} of 3/);
  assert.match(screen, /'Best guess'/);
  assert.match(screen, /actions\.back\(\)/);
  assert.match(await read('public/js/guide/screens/experience.js'), /About you · 1 of 3/);
  for (const t of ['Who is building it?', 'How much AI do you want to use?']) assert.ok(t.length <= 48, `${t} fits on one line`);
  const css = await read('public/css/guide.css');
  assert.match(css, /\.g-xp-row\.g-xp-row-3 \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/);
  assert.match(css, /\.g-xp-row \{\s*\n\s*display: grid;\s*\n\s*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/, 'four tiles in a row for AI use');
  const icons = [...Object.keys(VALUE_LABELS.team).map((v) => `team-${v}`), ...Object.keys(VALUE_LABELS.aiUse).map((v) => `aiUse-${v}`)];
  for (const name of icons) {
    for (const suffix of ['', '.mask-dark', '.mask-main', '.mask-light']) {
      await access(path.join(root, `public/concepts/_media/choice-icons/profile/p-${name}${suffix}.webp`));
    }
  }
  const signoff = await read('public/js/guide/screens/signoff.js');
  assert.match(signoff, /dropdownField\('aiUse'/);
  assert.match(signoff, /dropdownField\('team'/);
  assert.match(signoff, /dropdownField\('timeAvailable'/);
});
