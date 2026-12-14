#!/usr/bin/env node
/**
 * pilot-kit.mjs - make an agent build kit for one game, end to end, the way the guide would (2026-12-14).
 *
 *   node tools/pilot-kit.mjs support/pilot/coin-rush.json [--out <dir>] [--game-id G-XXXXXXXX]
 *
 * 1. Walks the live guide route (public/js/route + guide/state) with the pilot file's answers. Any page the file does not
 *    answer takes the guide's default, the way a creator who clicks on would, and is listed as a default taken.
 * 2. Builds the design document from the record (gdd-pro.js) and writes it as GDD.md.
 * 3. Writes TECH-SPEC.md: the architecture block (pack, modules, strategies, settings), where each part lives in UEFN
 *    (core.json roles), the components to write from the UEFN pack's templates, the tuning table and the level layout.
 * 4. Copies the UEFN engine pack (buildloop/kit/packs/uefn) in as uefn-pack/, writes AGENTS.md (the build-loop kit,
 *    filled in), CLAUDE.md (points at AGENTS.md), REVIEW.md, PLAYTEST.md, game.json and ED-STEPS.md.
 *
 * Writes to .local/pilot/<id>/ by default (git-ignored). Pure Node, no network: the game ID is passed in when the game
 * has been registered with the build loop (tools/pilot-register.mjs).
 */

import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { parseData } from '../public/js/guide/data.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { createState, recordFromState, routeStepOf, routeStepDone } from '../public/js/guide/state.js';
import { applyRouteToState, routeSummary, connectRoute, RouteEngine as E, RouteData as D } from '../public/js/route/apply.js';
import * as V from '../public/js/route/v2-route.js';
import { buildProDocument } from '../public/js/gdd-pro.js';
import { proMarkdown } from '../public/js/gdd-markdown.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const PACK_DIR = path.join(root, 'buildloop', 'kit', 'packs', 'uefn');
const KIT_FILE = path.join(root, 'buildloop', 'kit', 'AGENTS.md');

/** Load the guide's data the way the page does. */
export async function loadGuide() {
  const dataset = parseData(readJson('public/data/uefn_device_logic.json'));
  const arch = { qdata: readJson('public/data/architecture/questions.json'), core: readJson('public/data/architecture/core.json') };
  dataset.arch = arch;
  const lib = await loadLibrary(async (file) => readJson(`public/data/library/${file}`));
  connectRoute(dataset);
  return { dataset, arch, lib };
}

/**
 * Walk the route with the pilot's answers. Returns { state, walked, defaults }: every step in order, and the steps where
 * the guide's default was taken because the pilot file said nothing.
 */
export function walkPilot({ dataset, arch }, pilot) {
  const state = createState(dataset);
  const d = state.design;
  d.purpose = pilot.purpose || 'jam';
  d.depth = pilot.depth || 'sketch';
  d.timeline = pilot.timeline || null;
  d.timeAvailable = pilot.timeAvailable || 'a-weekend';
  d.confirmed = { ...(d.confirmed || {}), depth: true };
  d.desc = pilot.description || '';
  state.gameName = pilot.name;
  d.route = Object.assign(E.newState(), { v2: { answers: {}, pack: null } });
  let a = d.route;
  const want = pilot.answers || {};
  const walked = [];
  const defaults = [];
  for (let guard = 0; guard < 120; guard++) {
    const step = routeStepOf(dataset, state);
    if (routeStepDone(dataset, state, step)) break;
    a = state.design.route; // routeStepOf replaces the route object each call
    walked.push(step);
    const key = V.keyOf(step);
    if (step === 'describe') a.descDone = true;
    else if (step === 'players') a.band = pilot.band || 'lobby';
    else if (step === 'age') a.age = pilot.age || 'pegi7';
    else if (key) {
      const q = V.v2Question(arch, a, key);
      if (want[key] !== undefined) {
        const ids = [].concat(want[key]);
        for (const id of ids) if (!q.answers.some((o) => o.id === id)) throw new Error(`${pilot.id}: "${id}" is not an answer to ${key} (${q.answers.map((o) => o.id).join(', ')})`);
        a.v2.answers[key] = q.multi ? ids : ids[0];
      } else {
        const pick = q.default || q.answers[0].id;
        a.v2.answers[key] = q.multi ? [pick] : pick;
        defaults.push(`${key}: ${pick} (${(q.answers.find((o) => o.id === pick) || {}).label || pick})`);
      }
    } else if (step === 'pack') {
      const choices = V.packChoices(arch, a);
      const pick = pilot.pack || (choices.top[0] || { id: 'none' }).id;
      V.choosePack(a, pick);
      if (!pilot.pack) defaults.push(`pack: ${pick} (top of ${choices.top.map((p) => p.id).join(', ')})`);
    } else if (step === 'type') {
      const list = V.setupChoices(a).list;
      const pick = pilot.setup && list.some((x) => x.t.id === pilot.setup) ? pilot.setup : list[0].t.id;
      V.chooseSetup(a, pick);
      if (pick !== pilot.setup) defaults.push(`setup: ${pick} (offered ${list.map((x) => x.t.id).join(', ')})`);
    } else if (step === 'who') a.mode = pilot.mode || a.mode || E.allowedModes(a)[0];
    else if (step === 'phases') a.phases = pilot.phases || D.PHASES[0][0];
    else if (step === 'rules') {
      for (const q of E.questions(a)) {
        if (q.auto !== undefined || q.text || a.q[q.id] !== undefined) continue;
        const given = pilot.rules && pilot.rules[q.id];
        if (given !== undefined) a.q[q.id] = given;
        else if (!q.optional) {
          a.q[q.id] = q.multi ? [q.options[0].value] : q.options[0].value;
          defaults.push(`rules.${q.id}: ${q.options[0].value}`);
        }
      }
    } else throw new Error(`no way to answer step ${step}`);
    E.normalize(a);
    V.settleRoute(arch, a);
  }
  a = state.design.route;
  const r = applyRouteToState(state, dataset, null);
  if (!r.ok) throw new Error(`${pilot.id}: the route did not reach a game type (${r.reason}; type ${a.type}; steps ${walked.join(", ")}; maps ${JSON.stringify(E.effMaps(a))})`);
  return { state, walked, defaults };
}

const mdList = (xs) => xs.map((x) => `- ${x}`).join('\n');
const roleHome = (core, id) => (core.roles.find((r) => r.id === id) || {}).uefn || '(not mapped)';

/** The technical spec for a UEFN Verse + Scene Graph build. */
export function techSpec({ arch }, pilot, record, gameId) {
  const core = arch.core;
  const arc = V.architectureOf(arch, record.route) || {};
  const mods = new Map(core.modules.map((m) => [m.id, m]));
  const pack = arc.pack ? arch.qdata.packs.find((p) => p.id === arc.pack) : null;
  const t = pilot.tech || {};
  const lines = [];
  lines.push(`# ${pilot.name}: technical spec (UEFN, Verse on Scene Graph)`, '');
  lines.push(`Game ID: \`${gameId || '(register first)'}\` · Engine pack: uefn-pack ${readJson('buildloop/kit/packs/uefn/pack.json').version} · Architecture model ${arc.model || core.version} · Questions ${arc.questions || arch.qdata.version || ''}`, '');
  lines.push('This spec is the one to follow on structure. `GDD.md` says what the game is; where it lists Fortnite devices, those are jobs to do in Verse (see `uefn-pack/PACK.md` section 6).', '');
  lines.push('## What it is', '', pilot.pitch || pilot.description || '', '');
  lines.push('## Kind of game and its parts (from the guide)', '');
  if (pack) lines.push(`- **Kind of game:** ${pack.name}. ${pack.line}`);
  lines.push(`- **Fortnite setup the guide matched:** ${record.route.type || '(none)'}`);
  if (arc.modules && arc.modules.length) lines.push(`- **Modules:** ${arc.modules.map((id) => (mods.get(id) ? mods.get(id).name : id)).join(', ')}`);
  if (t.buildModules) lines.push(`- **Build only these for now:** ${t.buildModules.join(', ')}. At jam depth most questions are not asked, and their defaults switch on modules this game does not use; leave the rest out and list them in BUILD-NOTES.md.`);
  if (arc.strategies && arc.strategies.length) lines.push(`- **Strategies:** ${arc.strategies.map((s) => (typeof s === 'string' ? s : `${s.id || s.interface}: ${s.pick || s.strategy || ''}`)).join(', ')}`);
  if (arc.guessed && arc.guessed.length) lines.push(`- **Answers that are the guide's best guess:** ${arc.guessed.join(', ')}`);
  if (arc.knownGaps && arc.knownGaps.length) lines.push(`- **Known gaps:** ${arc.knownGaps.join('; ')}`);
  lines.push('');
  lines.push('## Where each part lives in UEFN', '', '| Part | UEFN home (core.json) | In this build |', '| --- | --- | --- |');
  for (const [role, mine] of [
    ['rules-authority', '`fg_game_manager_component` on the `GameManager` entity'],
    ['match-state', 'fields on `fg_game_manager_component` (round, time, scores, out)'],
    ['player', '`[player]int` and `[player]logic` maps on the game manager'],
    ['event', '`event()` fields on the game manager: RoundStartedEvent, RoundEndedEvent, ScoreChangedEvent, PlayerOutEvent'],
    ['entity', 'prefabs: ' + (t.prefabs || []).map((p) => `\`${p.name}\``).join(', ')],
    ['component', (t.components || []).map((c) => `\`${c.name}\``).join(', ')],
    ['service', '`fg_bootstrap_device` starts it; the game manager runs the rounds']
  ]) lines.push(`| ${(core.roles.find((r) => r.id === role) || { name: role }).name} | ${roleHome(core, role)} | ${mine} |`);
  lines.push('');
  lines.push('## Files to write', '', '| File | From template | Job |', '| --- | --- | --- |');
  const base = [
    ['fg_bootstrap_device.verse', 'yes, unchanged', 'starts the game manager with the playspace'],
    ['fg_game_manager.verse', 'yes', `win rule **${t.winRule || 'Timer'}**; set the defaults below`],
    ['fg_hud.verse', 'yes, unchanged', 'one line per player'],
    ['fg_teleport.verse', 'yes, unchanged', 'moves players to start spots / the gallery'],
    ['fg_util.verse', 'yes, unchanged', 'helpers'],
    ['fg_marker_component.verse', 'yes, unchanged', 'start spots and the gallery']
  ];
  for (const [f, tmpl, job] of base) lines.push(`| \`${f}\` | ${tmpl} | ${job} |`);
  for (const c of t.components || []) lines.push(`| \`${c.file}\` | ${c.template ? `\`${c.template}\`` : 'new'} | ${c.job} |`);
  lines.push('');
  lines.push('## Tuning (defaults to put in the `@editable` fields)', '', '| Component | Field | Value | Why |', '| --- | --- | --- | --- |');
  for (const row of t.tuning || []) lines.push(`| \`${row.component}\` | \`${row.field}\` | ${row.value} | ${row.why || ''} |`);
  lines.push('');
  lines.push('## Level layout (blockout)', '', mdList(t.layout || []), '');
  lines.push('## Prefabs', '', mdList((t.prefabs || []).map((p) => `\`${p.name}\`: ${p.what}`)), '');
  lines.push('## Allowed devices for this game (PACK.md section 2)', '', mdList(t.devices || ['Island Settings', 'Player Spawner pads', 'fg_bootstrap_device (our Verse device)']), '');
  lines.push('## Island Settings', '', mdList(t.islandSettings || []), '');
  lines.push('## Done means', '', mdList(t.done || []), '');
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

function fillKit(pilot, gameId, mcpUrl) {
  return fs.readFileSync(KIT_FILE, 'utf8')
    .split('{{KIT_VERSION}}').join('1.0.0')
    .split('{{GAME_NAME}}').join(pilot.name)
    .split('{{GAME_ID}}').join(gameId || '(none yet: start_run makes one)')
    .split('{{ENGINE}}').join('uefn')
    .split('{{MCP_URL}}').join(mcpUrl);
}

const KIT_PREFACE = (pilot, packVersion) => `# Start here

You are building **${pilot.name}** in UEFN with Verse and Scene Graph. Read, in this order:

1. \`uefn-pack/PACK.md\`: how Forge builds in UEFN (rules, layout, stages, the few devices allowed).
2. \`uefn-pack/API.md\`: the Verse API as far as it is known, with what still needs checking.
3. \`GDD.md\`: what the game is. \`TECH-SPEC.md\`: how to build it (wins on structure).
4. The reporting rules below. Pass \`versions: {"pack":"uefn-${packVersion}","core":"<from TECH-SPEC>","questions":"<from TECH-SPEC>","kit":"1.0.0"}\` to \`start_run\`.

Templates to copy are in \`uefn-pack/templates/\`. Put the Verse files in this UEFN project's Verse folder (Verse
Explorer shows it; on disk it is usually \`Plugins/<project name>/Content/\` under the project folder: in Verse Explorer,
right-click the project and choose Show in Explorer to be sure).

---

`;

function edSteps(pilot, gameId, outDir) {
  return `# What Ed does for ${pilot.name}

Everything the agent cannot do itself. About 15 minutes of clicks, then the agent works.

## Once (any pilot)

1. Connect Claude Code to the build loop, in a terminal (the team code is in \`C:\\VibeCoding\\ForgeMVP\\.local\\buildloop.code\`;
   paste it where it says, do not put it in chat):

   \`\`\`powershell
   claude mcp add --scope user --transport http forge-build-reporter ${'https://forge-buildloop-809636313428.us-central1.run.app'}/mcp --header "Authorization: Bearer <TEAM_CODE>"
   \`\`\`

## For this game

1. Open UEFN (version 44.00 or newer) and make a **new blank project** called \`${pilot.uefnProject || pilot.name.replace(/[^A-Za-z0-9]/g, '')}\`
   from the **Blank** template (not a device-heavy template).
2. Check **Project > Project Settings > Beta Access > Scene Graph Tools** is on (it usually is).
3. Copy everything in \`${outDir}\` into the project folder (Documents\\Fortnite Projects\\<project>\\), next to the
   \`.uefnproject\` file.
4. Open Claude Code in that project folder (Code tab: open folder) and say:

   > Read AGENTS.md and build the game. Ask me whenever you need me to press something in UEFN.

5. The agent writes the Verse files and tells you what to place. It will ask you to:
   - **Verse menu > Build Verse Code** and paste back any errors (or let it read them if it can);
   - make the prefabs and entities it lists (Scene Graph: Place Actors > Entity, or right-click in the Content Browser
     > Entity Prefab), add the components it names in the Details panel;
   - place Player Spawner pads and the \`fg_bootstrap_device\` (Content Browser > your project's Verse classes);
   - **Launch Session** and tell it what happened.
6. At the end it calls \`finish_run\` and gives you a feedback link: fill it in (two minutes).
7. Write what you saw in \`PLAYTEST.md\` (a few lines is fine).
8. Review: open a **new** Claude Code session in the same folder and say: \`Follow uefn-pack/REVIEW.md\`.
   It writes \`REVIEW-RESULT.md\`. Send that file back to this project (drop it in the thread), or tell me the folder.

Game ID: \`${gameId || '(not registered yet)'}\`. Builds show up on the build loop's builds page.
`;
}

const PLAYTEST = (pilot) => `# Playtest: ${pilot.name}

Fill in after a Launch Session. Short answers are fine.

- Date, UEFN version:
- Players in the session:
- Did a round start, run and end by itself? (yes / no / what happened)
- Did the main action work? (${pilot.mainAction || 'the core loop'})
- Did the HUD show round, time and score?
- Did the next round start cleanly?
- Bugs seen:
- Was it fun for a minute? (1-5)
- One thing to change:
`;

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b); else fs.copyFileSync(a, b);
  }
}

export async function makeKit(pilotFile, { out = null, gameId = null, mcpUrl = 'https://forge-buildloop-809636313428.us-central1.run.app/mcp' } = {}) {
  const pilot = JSON.parse(fs.readFileSync(pilotFile, 'utf8'));
  const guide = await loadGuide();
  const { state, walked, defaults } = walkPilot(guide, pilot);
  const record = recordFromState(state);
  const doc = buildProDocument({ dataset: guide.dataset, lib: guide.lib, record, date: new Date().toISOString().slice(0, 10) });
  const id = gameId || pilot.gameId || null;
  const dir = out || path.join(root, '.local', 'pilot', pilot.id);
  fs.mkdirSync(dir, { recursive: true });
  const packVersion = readJson('buildloop/kit/packs/uefn/pack.json').version;

  const gdd = proMarkdown(doc);
  const guideTrail = `\n---\n\n## How this document was made\n\nWalked through Forge's guide at **${pilot.depth || 'sketch'}** depth (${pilot.purpose || 'jam'}), ${walked.length} pages: ${walked.join(', ')}.\n\n${defaults.length ? `Pages where the guide's default was taken:\n\n${mdList(defaults)}\n` : 'Every page was answered.\n'}`;
  const notes = (pilot.notes || []).length ? `\n---\n\n## Corrections from the creator (these win over the document above)\n\n${mdList(pilot.notes)}\n` : '';
  const sum = routeSummary(record.route, guide.dataset);
  const answersMd = sum && sum.md ? `
---

# The guide's answers

${sum.md.replace(/^# .*\n/, '')}
` : '';
  fs.writeFileSync(path.join(dir, 'GDD.md'), gdd + answersMd + notes + guideTrail);
  fs.writeFileSync(path.join(dir, 'TECH-SPEC.md'), techSpec(guide, pilot, record, id));
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), KIT_PREFACE(pilot, packVersion) + fillKit(pilot, id, mcpUrl));
  fs.writeFileSync(path.join(dir, 'CLAUDE.md'), '# Claude Code\n\nRead and follow `AGENTS.md` in this folder. Do not change it.\n');
  fs.writeFileSync(path.join(dir, 'PLAYTEST.md'), PLAYTEST(pilot));
  fs.writeFileSync(path.join(dir, 'ED-STEPS.md'), edSteps(pilot, id, dir));
  copyDir(PACK_DIR, path.join(dir, 'uefn-pack'));
  fs.copyFileSync(path.join(PACK_DIR, 'REVIEW.md'), path.join(dir, 'REVIEW.md'));
  const game = { id: pilot.id, name: pilot.name, game_id: id, engine: 'uefn', pack: `uefn-${packVersion}`, made: new Date().toISOString(), walked, defaults, record };
  fs.writeFileSync(path.join(dir, 'game.json'), JSON.stringify(game, null, 2));
  return { dir, pilot, record, walked, defaults, doc };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const file = args.find((x) => !x.startsWith('--'));
  if (!file) { console.error('usage: node tools/pilot-kit.mjs <pilot.json> [--out dir] [--game-id G-...]'); process.exit(2); }
  const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
  const r = await makeKit(path.resolve(file), { out: opt('--out'), gameId: opt('--game-id') });
  console.log(`Kit for ${r.pilot.name}: ${r.dir}`);
  console.log(`  ${r.walked.length} guide pages; game type ${r.record.gameTypeKey}; defaults taken: ${r.defaults.length}`);
  for (const d of r.defaults) console.log(`    - ${d}`);
}
