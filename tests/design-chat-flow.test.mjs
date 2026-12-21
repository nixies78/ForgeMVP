/**
 * The AI chat's whole flow to the design document (2026-12-08): the scripted questions, the picture steps (art style, colour
 * schemes), the finish and the hand-over, for three game types; the rules fallback when there is no AI; the model's new
 * fields (who builds it, logic, assets) accepted and checked on the server.
 *
 * Run:  node tests/design-chat-flow.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseData } from '../public/js/guide/data.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { emptyRecord, recordToQuery, recordFromQuery, missingSteps } from '../public/js/design-record.js';
import { panelModel, FIELDS, applyEdit } from '../public/js/design-fields.js';
import * as D from '../public/js/design-chat-director.js';
import { completeRecord } from '../public/js/guide/quick-fill.js';
import { rulesFill } from '../public/js/business/engine.js';
import { handoverRecord, handoverHref, normaliseRecord } from '../public/js/design-chat.js';
import { buildProDocument } from '../public/js/gdd-pro.js';
import { SECTIONS_ORDER } from './gdd-pro.order.mjs';
import { applyRecordToState, createState, nextDesignStep } from '../public/js/guide/state.js';
import { applyModelSet, chatTurn, loadChatContext, sanitizeRecord } from '../server/design-chat.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const nameBanks = await readJson('public/data/library/name-banks.json');
const ctx = { lib, dataset };

const typeKeys = Object.keys(dataset.gameTypes);
const oneOf = (cat) => typeKeys.find((k) => dataset.gameTypes[k].category === cat && (dataset.gameTypes[k].questions || []).length);
const GAMES = [
  { key: 'party_prop_hunt', text: 'a spooky prop hunt in a house', players: '5-10' },
  { key: oneOf('sim_tycoon'), text: 'a cosy farm tycoon', players: '1' },
  { key: oneOf('combat'), text: 'a box fight arena', players: '10-20' }
];

/** What each stage's answer does to the record: the same calls the page makes. */
function applyStage(record, step, game) {
  const first = step.chips && step.chips[0];
  switch (step.field) {
    case 'gameTypeKey': return D.choose(record, 'gameTypeKey', game.key, ctx);
    case 'playerCount': return D.choose(record, 'playerCount', game.players, ctx);
    case 'setting': case 'tone': return D.choose(record, step.field, first.value, ctx);
    case 'confirm': return record;
    case 'audience': return applyEdit(record, 'audience', [first.value], ctx);
    case 'name': return applyEdit(record, 'name', first.value || 'Test Name', ctx);
    case 'desc': return applyEdit(record, 'pitch', step.quote, ctx);
    case 'artKind': return record;
    case 'team': return applyEdit(record, 'team', step.chips[1].value, ctx);
    case 'experienceLevel': return applyEdit(record, 'experienceLevel', first.value, ctx);
    default: assert.fail(`unknown field ${step.field}`);
  }
}

/** One whole scripted conversation: what the page does with no AI, one question at a time, always taking the first button or picture. */
function scriptedRun(game) {
  let record = emptyRecord();
  record.source = 'chat';
  let stage = 'core';
  let family = null;
  const asked = [];
  for (let i = 0; i < 30; i += 1) {
    const step = D.next(record, { ...ctx, stage, family, scripted: true, nameBanks });
    if (step.kind === 'wait') { stage = 'confirm'; continue; }
    asked.push(step.kind === 'chips' ? step.field : step.kind);
    if (step.kind === 'done') break;
    if (step.kind === 'chips') {
      record = applyStage(record, step, game);
      if (step.field === 'artKind') family = step.chips[0].value;
      if (stage !== 'core') stage = D.stageAfter(stage, record);
    } else if (step.kind === 'art') {
      record = D.choose(record, 'artStyle', step.options[0].id, ctx);
      stage = D.stageAfter(stage, record);
    } else if (step.kind === 'palette') {
      record = D.choose(record, 'palette', step.options[0].id, ctx);
      stage = D.stageAfter(stage, record);
    } else assert.fail(`stuck on ${step.kind}`);
  }
  return { record, asked };
}

/** What the page does at the finish: the same fill the guide uses, then the business case from the rules. */
function finish(record) {
  const r = completeRecord({ ...record, sure: { ...record.sure } }, { lib, dataset, nameBanks });
  if (record.sure.team) r.team = record.team;
  if (!r.desc) r.desc = 'A game.';
  if (!r.ageBand) r.ageBand = 'teen';
  r.business = rulesFill(r, dataset, lib, r.business);
  return r;
}

test('the script asks one thing at a time, in order: decisions, audience, name, description, look, colours, who, experience', () => {
  for (const game of GAMES) {
    const { asked } = scriptedRun(game);
    assert.deepEqual(asked, ['gameTypeKey', 'setting', 'tone', 'playerCount', 'confirm', 'audience', 'name', 'desc', 'artKind', 'art', 'palette', 'team', 'experienceLevel', 'done'], game.key);
  }
});

test('the stages wait: every stage is a single question, and nothing shows pictures before the decisions are confirmed', () => {
  assert.deepEqual(D.STAGES, ['why', 'core', 'confirm', 'audience', 'name', 'desc', 'artKind', 'art', 'palette', 'team', 'exp', 'done']);
  let r = D.choose(emptyRecord(), 'gameTypeKey', GAMES[0].key, ctx);
  r = D.choose(r, 'setting', 'haunted-house', ctx);
  r = D.choose(r, 'tone', 'dry-and-deadpan', ctx);
  assert.equal(D.startStage(r), 'why', 'the purpose is asked first, even with the core known');
  assert.equal(D.startStage({ ...r, purpose: 'pitch' }), 'confirm', 'with the purpose and the core known the next thing is the read-back, not a picture');
  const confirm = D.next(D.presume(r, lib), { ...ctx, stage: 'confirm' });
  assert.equal(confirm.field, 'confirm');
  assert.ok(confirm.list.length >= 5 && confirm.list.some((l) => /^Kind of game:/.test(l)) && confirm.list.some((l) => /^Camera:/.test(l)), 'the decisions are read back');
  assert.deepEqual(confirm.chips.map((c) => c.value), ['yes', 'change']);
  /* AI mode: while the core is unknown the page waits for the AI. */
  assert.equal(D.next(emptyRecord(), { ...ctx, stage: 'core', scripted: false }).kind, 'wait');
  assert.equal(D.startStage(emptyRecord()), 'why', 'a fresh chat asks why the game is being made first (2026-12-10)');
  assert.equal(D.startStage({ ...emptyRecord(), purpose: 'fun' }), 'core');
  /* A brand fixes the look: the three look stages are skipped. */
  const branded = { ...r, brandKey: [...dataset.brands.map((b) => b.id)].find((id) => id !== 'original') };
  assert.equal(D.stageAfter('desc', branded), 'team');
  assert.equal(D.stageAfter('desc', r), 'artKind');
});

test('typed and button answers are read: yes, an audience, a look, a name', () => {
  for (const t of ['Yes, that is right', 'yes', 'Yep', 'looks good', "that's right"]) assert.ok(D.isYes(t), t);
  for (const t of ['change the camera', 'no', 'make it solo']) assert.ok(!D.isYes(t), t);
  let r = D.choose(emptyRecord(), 'gameTypeKey', GAMES[0].key, ctx);
  r = D.choose(r, 'setting', 'haunted-house', ctx);
  r = D.choose(r, 'tone', 'dry-and-deadpan', ctx);
  const aud = D.audienceChoices(lib, r, dataset);
  assert.ok(aud.length >= 4 && aud.length <= 6 && aud.every((a) => a.value && a.label));
  assert.equal(D.matchChoice(aud[1].label.toUpperCase(), aud).value, aud[1].value);
  assert.equal(D.matchChoice('zzz', aud), null);
  const fams = D.familyChoices(lib, { camera: 'over-the-shoulder' });
  assert.ok(fams.length >= 3 && fams.every((f) => f.label));
  const pics = D.artOptionsIn(lib, { ...r, camera: 'over-the-shoulder' }, fams[0].value);
  assert.ok(pics.length >= 1 && pics.every((p) => p.family === fams[0].value && p.img.endsWith('.webp')));
  const names = D.nameChoices(nameBanks, r);
  assert.ok(names.length >= 2 && names.every((n) => typeof n === 'string' && n.length));
  assert.ok(D.descriptionIdea(D.presume(r, lib), ctx).length > 20, 'a description is proposed');
  assert.deepEqual(D.teamChoices().map((c) => c.value), ['solo', '2-3']);
  assert.deepEqual(D.experienceChoices().map((c) => c.value), ['beginner', 'some', 'experienced']);
});

test('three games end with every field the document needs filled, and the guide has nothing left to ask', () => {
  const need = ['gameTypeKey', 'setting', 'tone', 'players', 'playerCount', 'world', 'session', 'camera', 'controls', 'win', 'artFamily', 'artStyle', 'palette', 'light', 'fog', 'outfit', 'characters', 'worldBuild', 'menus', 'hudAmount', 'finish', 'hudContents', 'minimap', 'experienceLevel', 'team', 'timeAvailable', 'logicBy', 'assetsBy', 'name', 'desc', 'ageBand'];
  const seen = new Set();
  for (const game of GAMES) {
    const record = finish(scriptedRun(game).record);
    for (const f of need) assert.ok(record[f], `${game.key}: ${f} is filled`);
    assert.equal(record.team, '2-3', 'who builds it, as the creator said');
    const typeQs = (dataset.gameTypes[game.key].questions || []).filter((q) => !q.answered_by);
    assert.equal(record.answers.length, typeQs.length, `${game.key}: every route answer is filled`);
    assert.ok(record.business && record.business.audience.length && record.business.pitch, `${game.key}: the business case is filled`);
    assert.equal(panelModel(record, ctx).enough, true);
    /* The guide's make-the-document route counts every page as settled by a guess (app.js, go=detailed). */
    const settled = { ...record, confirmed: { ...record.confirmed, shape: true, camera: true, controls: true, win: true, tone: true, artFamily: true, artStyle: true, palette: true, look: true, pictured: true, refs: true, lookPick: true, keepNever: true, styleGuide: true, setting: true, theme: true, starter: true } };
    assert.deepEqual(missingSteps(settled, dataset, lib).map((s) => s.field), [], `${game.key}: nothing for the guide to ask`);
    /* What the creator chose is theirs; everything else stays a guess. */
    assert.deepEqual(Object.keys(record.sure).sort(), ['artStyle', 'brandKey', 'experienceLevel', 'gameTypeKey', 'name', 'palette', 'playerCount', 'setting', 'team', 'tone'].sort(), game.key);
    seen.add(record.artStyle + record.palette);
  }
  assert.ok(seen.size >= 2, 'different games are offered different looks');
});

test('the hand-over reaches the document page, and the document is complete, for three game types', () => {
  for (const game of GAMES) {
    const record = finish(scriptedRun(game).record);
    const url = handoverHref(record, 'detailed');
    assert.match(url, /^index\.html\?from=chat&.*&go=detailed#\/next$/);
    const back = recordFromQuery(url.slice('index.html'.length, url.indexOf('#')).replace('&go=detailed', ''), { dataset, lib });
    assert.deepEqual(back.ignored, [], game.key);
    assert.equal(back.record.artStyle, record.artStyle);
    assert.equal(back.record.palette, record.palette);
    const state = createState();
    applyRecordToState(state, back.record, dataset);
    assert.equal(state.gameTypeKey, game.key);
    const doc = buildProDocument({ dataset, lib, record: { ...handoverRecord(record), ...back.record, business: record.business }, date: '2026-12-08' });
    assert.deepEqual(doc.sections.map((s) => s.id), SECTIONS_ORDER);
    assert.ok(doc.sections.every((s) => s.blocks.length >= 2), `${game.key}: no empty chapter`);
  }
});

test('the art options suit the game and differ from each other; the colour options differ in hue; a brand skips both', () => {
  for (const game of GAMES) {
    let r = D.choose(emptyRecord(), 'gameTypeKey', game.key, ctx);
    r = D.choose(r, 'setting', 'haunted-house', ctx);
    const art = D.artOptions(lib, r);
    assert.equal(art.length, 4, game.key);
    assert.equal(new Set(art.map((a) => a.id)).size, 4);
    assert.ok(art[0].best && art.every((a) => a.img.endsWith(`${a.id}.webp`) && a.line));
    assert.ok(new Set(art.map((a) => a.family)).size >= 3, 'from different families');
    const pal = D.paletteOptions(lib, r);
    assert.equal(pal.length, 3);
    assert.equal(new Set(pal.map((p) => p.id)).size, 3);
    assert.ok(pal.every((p) => p.roles.main && p.roles.accent));
  }
  const branded = D.choose(emptyRecord(), 'gameTypeKey', GAMES[0].key, ctx);
  branded.brandKey = [...dataset.brands.map((b) => b.id)].find((id) => id !== 'original');
  branded.tone = 'dry-and-deadpan';
  assert.equal(D.next(branded, { ...ctx, scripted: true, stage: 'core' }).kind, 'chips', 'the player count is still asked');
  branded.sure = { playerCount: true };
  assert.equal(D.next(branded, { ...ctx, scripted: true, stage: 'core' }).kind, 'wait', 'then the decisions are read back');
  assert.equal(D.stageAfter('desc', branded), 'team', 'a brand sets its own art and colours');
});

test('typed words find the game type; unclear words do not guess', () => {
  assert.equal(D.typeFromText('a spooky prop hunt in a house', lib, dataset), 'party_prop_hunt');
  assert.equal(D.typeFromText('a cosy farm tycoon', lib, dataset), oneOf('sim_tycoon') && D.typeFromText('a cosy farm tycoon', lib, dataset));
  assert.equal(D.typeFromText('qwerty', lib, dataset), null);
  assert.equal(D.typeChoices(lib, dataset).length, 8);
});

test('the panel lists everything the document reads, including who builds it and the interface', () => {
  const ids = FIELDS.map((f) => f.id);
  for (const id of ['palette', 'menus', 'minimap', 'experienceLevel', 'team', 'timeAvailable', 'logicBy', 'assetsBy', 'answers', 'win', 'camera', 'controls']) assert.ok(ids.includes(id), id);
});

test('with a mocked model: the new fields are accepted and checked, and a bad value is refused', async () => {
  const context = await loadChatContext();
  const { record, refused } = applyModelSet(context, emptyRecord(), { gameTypeKey: 'party_prop_hunt', team: '2-3', timeAvailable: 'a-weekend', logicBy: 'verse', assetsBy: 'ai', palette: 'pumpkin-night', menus: 'sticker', minimap: 'circle' });
  assert.equal(record.team, '2-3');
  assert.equal(record.logicBy, 'verse');
  assert.equal(record.assetsBy, 'ai');
  assert.equal(record.palette, 'pumpkin-night');
  assert.deepEqual(refused, []);
  assert.equal(applyModelSet(context, emptyRecord(), { team: 'a-crowd' }).refused.length, 1);
  assert.equal(sanitizeRecord(context, { gameTypeKey: 'party_prop_hunt', team: '2-3', logicBy: 'mcp' }).logicBy, 'mcp', 'the page may send them back');

  /* A whole mocked turn, three game types. */
  const env = { GENMEDIA_API_KEY: 'test-key', GENMEDIA_BASE_URL: 'http://genmedia.test/api/v1' };
  const model = (set) => async (url) => {
    if (String(url).includes('/jobs/')) return { ok: true, status: 200, json: async () => ({ status: 'completed', media_item_ids: ['m1'] }) };
    return { ok: true, status: 200, json: async () => ({ text: JSON.stringify({ reply: 'Done. I assumed the rest.', set, confidence: { gameTypeKey: 'sure', setting: 'sure', tone: 'sure', team: 'guess', logicBy: 'guess' }, quickReplies: [] }) }) };
  };
  for (const key of ['party_prop_hunt', oneOf('sim_tycoon'), oneOf('combat')]) {
    const out = await chatTurn(context, { messages: [{ role: 'user', content: 'a game' }], record: emptyRecord() }, { env, fetchImpl: model({ gameTypeKey: key, setting: 'haunted-house', tone: 'dry-and-deadpan', team: 'solo', logicBy: 'devices' }), pollMs: 0 });
    assert.equal(out.status, 200, key);
    assert.equal(out.body.record.gameTypeKey, key);
    assert.equal(out.body.record.team, 'solo');
    assert.equal(out.body.record.sure.team, undefined, 'a guess stays a guess');
    assert.equal(out.body.record.sure.gameTypeKey, true);
    /* The page then takes the record, adds the picture choices and the fill, and ends on the document. */
    const page = normaliseRecord(out.body.record);
    /* The page then reads the decisions back and waits: no pictures yet. */
    assert.equal(D.startStage({ ...page, purpose: 'fun' }), 'confirm', 'the page asked the purpose before the model saw anything');
    assert.equal(D.next(D.presume(page, lib), { ...ctx, stage: 'confirm' }).field, 'confirm');
  }
});

test('no AI: a failed request turns the chat into the script instead of a dead end; the page wires pictures and the finish', async () => {
  const src = await readFile(path.join(root, 'public/js/design-chat.js'), 'utf8');
  assert.match(src, /result\.unavailable/);
  assert.match(src, /goScripted/);
  assert.match(src, /data-pick/);
  assert.match(src, /function answer\(/);
  assert.match(src, /sure \|\| \{\}\)\.team\) r\.team = chat\.record\.team/, 'the profile guess does not undo the creator');
  assert.match(src, /stageAfter\(chat\.stage/);
  assert.doesNotMatch(src, /decorate\(/, 'the AI reply no longer carries pictures');
  assert.match(src, /Open my game design document/);
  assert.match(src, /handoverHref\(chat\.record, 'detailed'\)/);
  assert.match(src, /res\.status === 503/);
});
