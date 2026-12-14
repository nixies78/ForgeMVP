#!/usr/bin/env node
/**
 * Fit test for the guide's questions (public/data/architecture/questions.json) against every laid-out game.
 *
 * The basic and shape questions are answered by hand for each game (public/data/architecture/question-answers.json),
 * and the genre pack is ranked from those alone. Every other question gets the
 * answer (or, for a multi-choice question, the answers) whose picks best match the game's own modules, strategies and
 * settings, with the game's own genre pack chosen. It then compares what the answers pick with what the game's layout
 * used. This measures what the questions can express, not how a beginner would answer; a module no answer can reach
 * shows up as a miss.
 *
 * Games: the 21 round files in public/data/architecture/tests/ and the 40 wave games (the judge's better layout, and the
 * judge's merged settings) in support/architecture-review/wave-1 and wave-2.
 *
 *   node tools/questions-fit.mjs            print the summary
 *   node tools/questions-fit.mjs --write    also write support/architecture-review/questions-fit.md
 *   node tools/questions-fit.mjs --json     print the full result as JSON
 */
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolve, allQuestions, rankPacks, withRequires } from '../public/js/architecture/questions.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

/** The hand-written answers to the basic and shape questions (public/data/architecture/question-answers.json), parsed. */
export function loadSheets() {
  const raw = read('public/data/architecture/question-answers.json');
  const out = {};
  for (const [id, line] of Object.entries(raw)) {
    if (id.startsWith('_')) continue;
    out[id] = {};
    for (const part of line.split(';').map((x) => x.trim()).filter(Boolean)) {
      const [k, v] = part.split('=');
      out[id][k.trim()] = v.includes('+') ? v.split('+').map((x) => x.trim()) : v.trim();
    }
  }
  return out;
}

export function loadCorpus() {
  const sheets = loadSheets();
  const games = [];
  const tests = 'public/data/architecture/tests';
  for (const f of readdirSync(join(ROOT, tests)).sort()) {
    if (!f.endsWith('.json') || f === 'index.json' || f === 'summary.json') continue;
    const g = read(`${tests}/${f}`);
    const gp = (g.review || {}).genrePattern || {};
    games.push({ id: f.replace(/\.json$/, ''), name: g.name, source: 'round', modules: g.modules || [], strategies: g.strategies || [], settings: g.settings || {}, missing: gp.missingSettings || [], sheet: sheets[f.replace(/\.json$/, '')] || null });
  }
  for (const wave of ['wave-1', 'wave-2']) {
    const dir = `support/architecture-review/${wave}`;
    if (!existsSync(join(ROOT, dir))) continue;
    for (const d of readdirSync(join(ROOT, dir)).sort()) {
      if (!existsSync(join(ROOT, dir, d, 'judged.json'))) continue;
      const j = read(`${dir}/${d}/judged.json`);
      const pick = j.better === 'haiku' ? 'haiku' : 'gemini';
      const g = read(`${dir}/${d}/${pick}.json`);
      const gp = (j.merged || {}).genrePattern || {};
      games.push({ id: d, name: g.name, source: wave, modules: g.modules || [], strategies: g.strategies || [], settings: (j.merged || {}).settings || g.settings || {}, missing: gp.missingSettings || [], sheet: sheets[d] || null });
    }
  }
  return games;
}

const asList = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);

/** How well an answer's picks match the game: +1 for each module, strategy or setting it uses, a cost for each it doesn't. */
function answerScore(picks, target, core, have) {
  if (!picks) return 0;
  let score = 0;
  /* Only what the answer adds counts: its modules and the modules they require, less those already picked. */
  for (const m of withRequires(core, picks.modules || [])) if (!have.modules.has(m)) score += target.modules.has(m) ? 1 : -1;
  for (const s of picks.strategies || []) if (!have.strategies.has(s)) score += target.strategies.has(s) ? 1 : -1;
  for (const [k, v] of Object.entries(picks.settings || {})) {
    if (!target.settings[k]) continue;
    score += target.settings[k].includes(v) ? 1.2 : -1.2;
  }
  return score;
}

/** Answer every visible question as the game would, best match first; returns the answers object. */
export function answerAs(qdata, core, game, packId) {
  const coreModules = new Set(core.modules.map((m) => m.id));
  const coreStrategies = new Set(core.strategies.map((s) => s.id));
  const target = {
    /* The layout's modules with what they require, since the model switches those on too. */
    modules: withRequires(core, game.modules.filter((m) => coreModules.has(m))),
    strategies: new Set(game.strategies.filter((s) => coreStrategies.has(s))),
    settings: Object.fromEntries(Object.entries(game.settings).map(([k, v]) => [k, asList(v)]))
  };
  /* The hand-written answers stand as given (a multi-choice answer as a list); only the rest is filled from the layout. */
  const answers = {};
  for (const [k, v] of Object.entries(game.sheet || {})) {
    const q = qdata.questions.find((x) => x.id === k);
    if (!q) throw new Error(`game-answers ${game.id}: no question ${k}`);
    for (const a of asList(v)) if (!q.answers.some((x) => x.id === a)) throw new Error(`game-answers ${game.id}: ${k} has no answer ${a}`);
    answers[k] = q.multi ? asList(v) : v;
  }
  const done = new Set(Object.keys(answers));
  /* First the basics and the shape, with no pack yet (as the guide asks them); then the pack is ranked, chosen, and the rest answered. */
  let ranked = null;
  for (let guard = 0; guard < 200; guard++) {
    let r = resolve(qdata, core, answers, { defaults: false });
    let open = r.asked.find((a) => a.defaulted && !done.has(a.key));
    if (!ranked && (!open || !['core', 'shape'].includes(open.stage))) {
      ranked = rankPacks(qdata, r.effective);
      if (packId) answers.pack = packId;
      r = resolve(qdata, core, answers, { defaults: false });
      open = r.asked.find((a) => a.defaulted && !done.has(a.key));
    }
    if (!open) break;
    done.add(open.key);
    const q = allQuestions(qdata, packId).find((x) => x.key === open.key);
    const have = { modules: new Set(r.modules), strategies: new Set(r.strategies) };
    const scored = q.answers.map((a) => ({ id: a.id, score: answerScore(a.picks, target, core, have) }));
    const best = Math.max(...scored.map((s) => s.score));
    if (q.stage === 'feel' || best <= 0 && !q.multi) {
      /* Nothing in the layout tells the answer apart: keep the default, or the best if the default costs something. */
      const def = scored.find((s) => s.id === (q.default || open.chosen[0]));
      answers[q.key] = def && def.score >= best ? def.id : scored.find((s) => s.score === best).id;
      continue;
    }
    if (q.multi) {
      let chosen = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).map((s) => s.id);
      if (q.max) chosen = chosen.slice(0, q.max);
      if (!chosen.length) chosen = [scored.find((s) => s.id === q.default && s.score >= best) ? q.default : scored.find((s) => s.score === best).id];
      answers[q.key] = chosen;
    } else {
      const ties = scored.filter((s) => s.score === best).map((s) => s.id);
      answers[q.key] = ties.includes(q.default) ? q.default : ties[0];
    }
  }
  return { answers, target, ranked: ranked || rankPacks(qdata, answers) };
}

const ratio = (a, b) => (b ? a / b : 1);

export function fitGame(qdata, core, game) {
  const pack = (qdata.packs || []).find((p) => (p.like || []).includes(game.id));
  const { answers, target, ranked } = answerAs(qdata, core, game, pack && pack.id);
  const r = resolve(qdata, core, answers);
  const got = { modules: new Set(r.modules), strategies: new Set(r.strategies) };
  const missedModules = [...target.modules].filter((m) => !got.modules.has(m));
  const extraModules = r.modules.filter((m) => !target.modules.has(m));
  const missedStrategies = [...target.strategies].filter((s) => !got.strategies.has(s));
  const extraStrategies = r.strategies.filter((s) => !target.strategies.has(s));
  const settingKeys = Object.keys(target.settings).filter((k) => (core.gameSettings || []).some((s) => s.id === k));
  const settingMisses = settingKeys.filter((k) => !asList(r.settings[k]).some((v) => target.settings[k].includes(v)));
  const packRank = pack ? ranked.findIndex((p) => p.id === pack.id) + 1 : null;
  const spec = (qdata.specSettings || []).filter((s) => (s.from || []).includes(game.id)).map((s) => s.id);
  return {
    id: game.id,
    name: game.name,
    source: game.source,
    pack: pack ? pack.id : null,
    packRank,
    asked: r.asked.length,
    moduleRecall: ratio(target.modules.size - missedModules.length, target.modules.size),
    modulePrecision: ratio(r.modules.length - extraModules.length, r.modules.length),
    strategyRecall: ratio(target.strategies.size - missedStrategies.length, target.strategies.size),
    settingsMatch: ratio(settingKeys.length - settingMisses.length, settingKeys.length),
    missedModules,
    extraModules,
    missedStrategies,
    extraStrategies,
    settingMisses,
    specCovers: spec,
    missingNotes: game.missing.length,
    answers
  };
}

export function fitAll(qdata, core, games = loadCorpus()) {
  const rows = games.map((g) => fitGame(qdata, core, g));
  const mean = (k) => rows.reduce((s, r) => s + r[k], 0) / rows.length;
  const tally = (k) => {
    const c = {};
    for (const r of rows) for (const x of r[k]) c[x] = (c[x] || 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  };
  return {
    games: rows.length,
    moduleRecall: mean('moduleRecall'),
    modulePrecision: mean('modulePrecision'),
    strategyRecall: mean('strategyRecall'),
    settingsMatch: mean('settingsMatch'),
    packTop1: rows.filter((r) => r.packRank === 1).length,
    packTop3: rows.filter((r) => r.packRank && r.packRank <= 3).length,
    noPack: rows.filter((r) => !r.pack).map((r) => r.id),
    withSpec: rows.filter((r) => r.specCovers.length).length,
    withMissing: rows.filter((r) => r.missingNotes).length,
    missedModules: tally('missedModules'),
    extraModules: tally('extraModules'),
    missedStrategies: tally('missedStrategies'),
    settingMisses: tally('settingMisses'),
    rows
  };
}

const pct = (x) => `${Math.round(x * 100)}%`;

function markdown(res, qdata) {
  const lines = [];
  lines.push('# Guide questions v2: fit against the laid-out games');
  lines.push('');
  lines.push(`Written by \`node tools/questions-fit.mjs --write\` (questions ${qdata.version}, model ${qdata.model}). The basic and shape questions are`);
  lines.push('answered by hand, as someone describing the game would (`public/data/architecture/question-answers.json`), and the');
  lines.push('genre pack is ranked from those answers alone. The other questions get the answer whose picks best match the');
  lines.push('game\'s layout, with its own pack chosen, so the module, strategy and settings figures show what the questions can');
  lines.push('express, not how a beginner would answer them.');
  lines.push('');
  lines.push(`- **Games:** ${res.games} (21 round files, 40 wave games).`);
  lines.push(`- **Modules:** ${pct(res.moduleRecall)} of each game's modules picked on average; ${pct(res.modulePrecision)} of the picked modules are in the layout.`);
  lines.push(`- **Strategies:** ${pct(res.strategyRecall)} picked on average.`);
  lines.push(`- **Settings:** ${pct(res.settingsMatch)} of each game's catalogue settings land on a value the game uses.`);
  lines.push(`- **Genre pack:** the game's own pack ranks first for ${res.packTop1} games and in the top three for ${res.packTop3}.`);
  lines.push(`- **Spec settings:** ${res.withSpec} of the ${res.withMissing} games that reported missing settings have at least one of them answered by a spec setting.`);
  lines.push('');
  lines.push('## Modules the answers miss most');
  lines.push('');
  lines.push(res.missedModules.slice(0, 15).map(([m, n]) => `${m} (${n})`).join(', ') || 'None.');
  lines.push('');
  lines.push('## Modules the answers add that layouts left out');
  lines.push('');
  lines.push(res.extraModules.slice(0, 15).map(([m, n]) => `${m} (${n})`).join(', ') || 'None.');
  lines.push('');
  lines.push('## Settings that miss');
  lines.push('');
  lines.push(res.settingMisses.map(([m, n]) => `${m} (${n})`).join(', ') || 'None.');
  lines.push('');
  lines.push('## Per game');
  lines.push('');
  lines.push('| Game | Pack (rank) | Asked | Modules | Precision | Strategies | Settings | Missed modules |');
  lines.push('|---|---|---|---|---|---|---|---|');
  for (const r of res.rows) {
    lines.push(`| ${r.name || r.id} | ${r.pack || '-'} (${r.packRank || '-'}) | ${r.asked} | ${pct(r.moduleRecall)} | ${pct(r.modulePrecision)} | ${pct(r.strategyRecall)} | ${pct(r.settingsMatch)} | ${r.missedModules.join(', ')} |`);
  }
  lines.push('');
  return lines.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const qdata = read('public/data/architecture/questions.json');
  const core = read('public/data/architecture/core.json');
  const res = fitAll(qdata, core);
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(`games ${res.games}  modules ${pct(res.moduleRecall)} (precision ${pct(res.modulePrecision)})  strategies ${pct(res.strategyRecall)}  settings ${pct(res.settingsMatch)}  pack top-1 ${res.packTop1} top-3 ${res.packTop3}`);
    console.log('missed modules:', res.missedModules.slice(0, 15).map(([m, n]) => `${m}:${n}`).join(' '));
    console.log('extra modules: ', res.extraModules.slice(0, 15).map(([m, n]) => `${m}:${n}`).join(' '));
    console.log('missed strategies:', res.missedStrategies.map(([m, n]) => `${m}:${n}`).join(' '));
    console.log('setting misses:', res.settingMisses.map(([m, n]) => `${m}:${n}`).join(' '));
    if (res.noPack.length) console.log('no pack:', res.noPack.join(' '));
    for (const r of res.rows) if (r.moduleRecall < 0.8 || r.packRank > 3) console.log(`  ${r.id}: modules ${pct(r.moduleRecall)} pack ${r.pack}#${r.packRank} missed ${r.missedModules.join(',')}`);
  }
  if (process.argv.includes('--write')) {
    writeFileSync(join(ROOT, 'support/architecture-review/questions-fit.md'), markdown(res, qdata));
    console.log('wrote support/architecture-review/questions-fit.md');
  }
}
