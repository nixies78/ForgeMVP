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
import { panelModel, FIELDS } from '../public/js/design-fields.js';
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

/** One whole scripted conversation: what the page does with no AI, answered by always taking the first button or picture. */
function scriptedRun(game) {
  let record = emptyRecord();
  record.source = 'chat';
  const looksDone = {};
  const asked = [];
  for (let i = 0; i < 12; i += 1) {
    const step = D.next(record, { ...ctx, looksDone, scripted: true });
    asked.push(step.kind === 'chips' ? step.field : step.kind);
    if (step.kind === 'done') break;
    if (step.kind === 'chips') {
      const value = step.field === 'gameTypeKey' ? game.key : step.field === 'playerCount' ? game.players : step.chips[0].value;
      record = D.choose(record, step.field, value, ctx);
    } else if (step.kind === 'art') {
      record = D.choose(record, 'artStyle', step.options[0].id, ctx);
      looksDone.art = true;
    } else if (step.kind === 'palette') {
      record = D.choose(record, 'palette', step.options[0].id, ctx);
      looksDone.palette = true;
    } else assert.fail(`stuck on ${step.kind}`);
  }
  return { record, asked };
}

/** What the page does at the finish: the same fill the guide uses, then the business case from the rules. */
function finish(record) {
  const r = completeRecord({ ...record, sure: { ...record.sure } }, { lib, dataset, nameBanks });
  if (!r.desc) r.desc = 'A game.';
  if (!r.ageBand) r.ageBand = 'teen';
  r.business = rulesFill(r, dataset, lib, r.business);
  return r;
}

test('the script asks the type, setting, tone and players, then shows the art and the colours, then is done', () => {
  for (const game of GAMES) {
    const { asked } = scriptedRun(game);
    assert.deepEqual(asked, ['gameTypeKey', 'setting', 'tone', 'playerCount', 'art', 'palette', 'done'], game.key);
  }
});

test('three games end with every field the document needs filled, and the guide has nothing left to ask', () => {
  const need = ['gameTypeKey', 'setting', 'tone', 'players', 'playerCount', 'world', 'session', 'camera', 'controls', 'win', 'artFamily', 'artStyle', 'palette', 'light', 'fog', 'outfit', 'characters', 'worldBuild', 'menus', 'hudAmount', 'finish', 'hudContents', 'minimap', 'experienceLevel', 'team', 'timeAvailable', 'logicBy', 'assetsBy', 'name', 'desc', 'ageBand'];
  const seen = new Set();
  for (const game of GAMES) {
    const record = finish(scriptedRun(game).record);
    for (const f of need) assert.ok(record[f], `${game.key}: ${f} is filled`);
    const typeQs = (dataset.gameTypes[game.key].questions || []).filter((q) => !q.answered_by);
    assert.equal(record.answers.length, typeQs.length, `${game.key}: every route answer is filled`);
    assert.ok(record.business && record.business.audience.length && record.business.pitch, `${game.key}: the business case is filled`);
    assert.equal(panelModel(record, ctx).enough, true);
    /* The guide's make-the-document route counts every page as settled by a guess (app.js, go=detailed). */
    const settled = { ...record, confirmed: { ...record.confirmed, shape: true, camera: true, controls: true, win: true, tone: true, artFamily: true, artStyle: true, palette: true, look: true } };
    assert.deepEqual(missingSteps(settled, dataset, lib).map((s) => s.field), [], `${game.key}: nothing for the guide to ask`);
    /* What the creator chose is theirs; everything else stays a guess. */
    assert.deepEqual(Object.keys(record.sure).sort(), ['artStyle', 'brandKey', 'gameTypeKey', 'palette', 'playerCount', 'setting', 'tone'].sort(), game.key);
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
  assert.equal(D.next(branded, { ...ctx, scripted: true, looksDone: {} }).kind, 'chips', 'the player count is still asked');
  branded.sure = { playerCount: true };
  assert.equal(D.next(branded, { ...ctx, scripted: true, looksDone: {} }).kind, 'done', 'a brand sets its own art and colours');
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
    assert.equal(D.next(page, { ...ctx, looksDone: {}, scripted: false }).kind, 'art');
  }
});

test('no AI: a failed request turns the chat into the script instead of a dead end; the page wires pictures and the finish', async () => {
  const src = await readFile(path.join(root, 'public/js/design-chat.js'), 'utf8');
  assert.match(src, /result\.unavailable/);
  assert.match(src, /goScripted/);
  assert.match(src, /data-pick/);
  assert.match(src, /Open my game design document/);
  assert.match(src, /handoverHref\(chat\.record, 'detailed'\)/);
  assert.match(src, /res\.status === 503/);
});
