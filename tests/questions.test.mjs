// The guide's game-design questions, v2 (public/data/architecture/questions.json, js/architecture/questions.js):
// answers pick the architecture model's settings, modules and strategies, the spec settings the fit tests found
// missing, a genre pack and its starting tuning. The fit test (tools/questions-fit.mjs) answers as each of the
// 61 laid-out games and compares.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolve, questionProblems, rankPacks, nextQuestion, holds, allQuestions } from '../public/js/architecture/questions.js';
import { fitAll, loadCorpus, loadSheets } from '../tools/questions-fit.mjs';

const read = (p) => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const qdata = read('public/data/architecture/questions.json');
const core = read('public/data/architecture/core.json');

test('questions: every pick, condition, default and section names something real', () => {
  assert.deepEqual(questionProblems(qdata, core), []);
  assert.equal(qdata.model, core.version);
});

test('questions: the core settings catalogue is fully reachable from the answers', () => {
  for (const setting of core.gameSettings) {
    const reachable = new Set();
    const all = [...qdata.questions, ...qdata.packs.flatMap((p) => p.questions || [])];
    for (const q of all) for (const a of q.answers) {
      const v = ((a.picks || {}).settings || {})[setting.id];
      if (v) reachable.add(v);
    }
    const missing = setting.options.map((o) => o.id).filter((o) => !reachable.has(o));
    assert.deepEqual(missing, [], `${setting.id} options no answer picks`);
  }
});

test('questions: every spec setting option can be picked, and names games that asked for it', () => {
  const games = new Set(loadCorpus().map((g) => g.id));
  const all = [...qdata.questions, ...qdata.packs.flatMap((p) => p.questions || [])];
  for (const s of qdata.specSettings) {
    const picked = new Set();
    for (const q of all) for (const a of q.answers) { const v = ((a.picks || {}).spec || {})[s.id]; if (v) picked.add(v); }
    assert.ok(picked.size > 0, `${s.id} is never picked`);
    for (const g of s.from) assert.ok(games.has(g), `${s.id} names unknown game ${g}`);
  }
});

test('questions: every laid-out game belongs to exactly one genre pack', () => {
  const ids = loadCorpus().map((g) => g.id);
  assert.equal(ids.length, 61);
  for (const id of ids) {
    const packs = qdata.packs.filter((p) => p.like.includes(id)).map((p) => p.id);
    assert.equal(packs.length, 1, `${id} is in ${packs.join(', ') || 'no pack'}`);
  }
  for (const p of qdata.packs) for (const id of p.like) assert.ok(ids.includes(id), `${p.id} lists unknown game ${id}`);
});

test('questions: with no answers, everything takes its default and the result is still a design', () => {
  const r = resolve(qdata, core, {});
  assert.ok(r.asked.length > 20);
  assert.ok(r.asked.every((a) => a.defaulted));
  assert.equal(r.settings.players, 'solo');
  assert.ok(r.modules.includes('motion'));
  assert.equal(r.pack, null);
  assert.ok(r.sections.networking && r.sections.save && r.sections.tuning);
  assert.equal(nextQuestion(qdata, core, {}).id, 'players');
});

test('questions: later questions are skipped when an earlier answer settles them', () => {
  const solo = resolve(qdata, core, { players: 'solo' });
  assert.ok(!solo.asked.some((a) => a.key === 'sides'), 'a solo game is not asked who it plays against');
  const online = resolve(qdata, core, { players: ['online-small'] });
  assert.ok(online.asked.some((a) => a.key === 'sides'));
  const board = resolve(qdata, core, { view: 'fixed-screen' });
  assert.ok(!board.asked.some((a) => a.key === 'camera'));
  assert.equal(board.settings.camera, 'fixed');
  const turns = resolve(qdata, core, { time: ['turns'] });
  assert.ok(turns.asked.some((a) => a.key === 'turnOrder'));
  assert.ok(!resolve(qdata, core, { time: ['realtime'] }).asked.some((a) => a.key === 'turnOrder'));
  assert.ok(holds({ q: 'x', notIn: ['a'] }, { effective: {}, modules: new Set(), strategies: new Set() }), 'an unasked question is "not in" anything');
});

test('questions: the network model is worked out, not asked', () => {
  const net = (answers) => resolve(qdata, core, answers).strategies.filter((s) => s.startsWith('net-'));
  assert.deepEqual(net({ players: ['online-small'], sides: 'duel', time: ['frames'] }), ['net-rollback']);
  assert.deepEqual(net({ players: ['online-small'], time: ['realtime'], making: ['flows'] }), ['net-lockstep']);
  assert.deepEqual(net({ players: ['online-small'], sides: 'teams', time: ['realtime'], activity: ['shoot'], hits: 'hitscan' }), ['net-predicted']);
  assert.deepEqual(net({ players: ['online-small'], time: ['turns'] }), ['net-authoritative']);
  assert.deepEqual(net({ players: ['solo'] }), []);
});

test('questions: a pack adds its modules, its own questions and its feel numbers', () => {
  const r = resolve(qdata, core, { time: ['music'], activity: ['music'], pack: 'rhythm', 'rhythm.fail': 'yes', 'feel.rhythm.strict': 'strict' });
  assert.equal(r.pack, 'rhythm');
  assert.equal(r.packs[0].id, 'rhythm');
  assert.ok(r.modules.includes('timeline') && r.modules.includes('vitals'));
  assert.ok(r.strategies.includes('win-lives-out'));
  assert.equal(r.tuning.perfectWindowMs, 25);
  assert.ok(r.knownGaps.length > 0);
  assert.ok(allQuestions(qdata, 'rhythm').some((q) => q.key === 'feel.rhythm.strict'));
  assert.throws(() => resolve(qdata, core, { players: 'nobody' }), /no answer nobody/);
});

test('questions: spec settings and sections carry the answers into the design document and the tech spec', () => {
  const r = resolve(qdata, core, { win: ['finish'], failure: 'drop-currency', save: 'checkpoint', saveRule: 'ironman', worldShape: 'connected' });
  assert.equal(r.spec.failure, 'drop-currency');
  assert.equal(r.spec.saveRule, 'ironman');
  assert.equal(r.spec.worldShape, 'connected');
  assert.ok(r.sections.rules.answers.some((a) => a.key === 'failure'));
  assert.ok(r.sections.save.answers.some((a) => a.key === 'saveRule'));
  assert.ok(r.sections.systems.modules.includes('levels'));
});

test('questions: the hand-written answers for each game are real answers', () => {
  const sheets = loadSheets();
  assert.equal(Object.keys(sheets).length, 61);
  for (const [id, sheet] of Object.entries(sheets)) {
    for (const [k, v] of Object.entries(sheet)) {
      const q = qdata.questions.find((x) => x.id === k);
      assert.ok(q, `${id}: no question ${k}`);
      for (const a of [].concat(v)) assert.ok(q.answers.some((x) => x.id === a), `${id}: ${k} has no answer ${a}`);
    }
  }
});

test('questions fit: answered as each of the 61 games, the questions reach their layouts', () => {
  const res = fitAll(qdata, core);
  assert.equal(res.games, 61);
  assert.ok(res.moduleRecall >= 0.95, `module recall ${res.moduleRecall}`);
  assert.ok(res.modulePrecision >= 0.85, `module precision ${res.modulePrecision}`);
  assert.ok(res.strategyRecall >= 0.8, `strategy recall ${res.strategyRecall}`);
  assert.ok(res.settingsMatch >= 0.95, `settings ${res.settingsMatch}`);
  assert.equal(res.packTop3, 61, 'every game\'s own pack is among the three shown');
  assert.ok(res.packTop1 >= 50, `own pack first for ${res.packTop1}`);
  assert.equal(res.withSpec, res.withMissing, 'every game that reported missing settings gets at least one spec setting');
});

test('questions: the shape answers alone rank a clear game\'s pack first', () => {
  assert.equal(rankPacks(qdata, { time: ['frames'], sides: 'duel', players: ['online-small'] })[0].id, 'fighting');
  assert.equal(rankPacks(qdata, { worldShape: 'track', activity: ['race'] })[0].id, 'racing');
  assert.equal(rankPacks(qdata, { sides: 'secret', players: ['online-small'], win: ['vote'] })[0].id, 'social-deduction');
});

test('questions page: the try-it page loads the questions, the model and the game answers', () => {
  const page = fs.readFileSync(new URL('../public/architecture-questions.html', import.meta.url), 'utf8');
  assert.match(page, /js\/architecture\/questions-page\.js/);
  const js = fs.readFileSync(new URL('../public/js/architecture/questions-page.js', import.meta.url), 'utf8');
  for (const f of ['questions.json', 'core.json', 'question-answers.json']) assert.ok(js.includes(`data/architecture/${f}`), f);
  assert.match(fs.readFileSync(new URL('../public/architecture-tests.html', import.meta.url), 'utf8'), /href="architecture-questions\.html"/);
});
