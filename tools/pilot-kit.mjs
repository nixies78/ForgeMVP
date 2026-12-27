#!/usr/bin/env node
/**
 * pilot-kit.mjs - make an agent build kit for one game, end to end, the way the guide would (2026-12-14).
 *
 *   node tools/pilot-kit.mjs support/pilot/coin-rush.json [--out <dir>] [--game-id G-XXXXXXXX]
 *
 * 1. Answers every question of the design (public/js/route), page by page, with the pilot file's answers. Any the file does not
 *    answer takes its default, and is listed as a default taken.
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
import { createState, recordFromState, routeAnswers } from '../public/js/guide/state.js';
import { applyRouteToState, routeSummary, connectRoute, RouteEngine as E, RouteData as D } from '../public/js/route/apply.js';
import * as V from '../public/js/route/v2-route.js';
import { buildProDocument } from '../public/js/gdd-pro.js';
import { proMarkdown } from '../public/js/gdd-markdown.js';
import { assetPlanText } from '../buildloop/src/kit-assets.mjs';
import { tidyRefs } from '../public/js/look-direction.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const PACK_DIR = path.join(root, 'buildloop', 'kit', 'packs', 'uefn');
const KIT_FILE = path.join(root, 'buildloop', 'kit', 'AGENTS.md');
const HOOK_FILE = path.join(root, 'buildloop', 'kit', 'hooks', 'forge-report.mjs');

/** Claude Code hooks that report the build automatically (buildloop/kit/hooks/forge-report.mjs). */
export function hookSettings() {
  const cmd = (extra = {}) => ({ type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/forge-report.mjs"', ...extra });
  return { hooks: {
    SessionStart: [{ hooks: [cmd({ timeout: 20 })] }],
    UserPromptSubmit: [{ hooks: [cmd({ async: true, timeout: 30 })] }],
    /* The reporter's own tools, and (1.2.0) the editor and file edits, so the stage can be inferred when the agent forgets. */
    PostToolUse: [{ matcher: 'mcp__forge-build-reporter__.*|mcp__uefn__.*|Write|Edit|MultiEdit', hooks: [cmd({ async: true, timeout: 30 })] }],
    PostToolUseFailure: [{ hooks: [cmd({ async: true, timeout: 30 })] }],
    Stop: [{ hooks: [cmd({ async: true, timeout: 60 })] }],
    SessionEnd: [{ hooks: [cmd({ timeout: 5 })] }]
  } };
}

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
 * The next question the pilot has not answered yet, or null. The guide itself asks a creator only what it cannot work out
 * (route/decide.js); a pilot file is a complete answer sheet, so every question of its depth is gone through.
 */
function nextOpen(arch, a, { depth, light }) {
  if (!a.descDone) return 'describe';
  if (!a.band) return 'players';
  if (!light && !a.age) return 'age';
  const open = (stages) => V.askedQuestions(arch, a, { depth, light }).find((q) => stages.includes(q.stage) && a.v2.answers[q.key] === undefined);
  let q = open(['core', 'shape']);
  if (q) return V.stepFor(q.key);
  if (!a.v2.pack) return 'pack';
  if (!a.type) return 'type';
  q = open(['pack', 'systems']);
  if (q) return V.stepFor(q.key);
  for (const step of ['who', 'phases', 'rules']) if (E.stepsFor(a).includes(step) && !E.stepComplete(a, step)) return step;
  q = open(['feel']);
  return q ? V.stepFor(q.key) : null;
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
  // The look pages (production depth asks them): the pilot's picks, marked as the creator's own.
  for (const [k, v] of Object.entries(pilot.look || {})) {
    d[k] = k === 'refs' ? tidyRefs(v) : v;
    d.confirmed[k] = true;
  }
  state.gameName = pilot.name;
  d.route = Object.assign(E.newState(), { v2: { answers: {}, pack: null } });
  let a = d.route;
  const want = pilot.answers || {};
  const walked = [];
  const defaults = [];
  for (let guard = 0; guard < 120; guard++) {
    a = routeAnswers(dataset, state); // a new route object each call
    const step = nextOpen(arch, a, { depth: d.depth, light: ['jam', 'fun', 'learn'].includes(d.purpose) });
    if (!step) break;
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

/** The production documents a pilot brings (support/pilot/<id>/*.md), copied into the kit beside GDD.md. */
const prodDocs = (pilot) => (pilot.docs && fs.existsSync(path.join(root, pilot.docs)) ? fs.readdirSync(path.join(root, pilot.docs)).filter((x) => x.endsWith('.md')).sort() : []);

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
  if (pilot.docs) lines.push(`- **Production documents (part of this spec):** ${prodDocs(pilot).map((x) => '`' + x + '`').join(', ')}. The level, assets, UI, sound and the quality gate are in those; this file is the code structure.`);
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
    .split('{{ASSET_PLAN}}').join(assetPlanText({ base: null, sources: pilot.assetSources || [] }, 'uefn'))
    .split('{{MCP_URL}}').join(mcpUrl);
}

const KIT_PREFACE = (pilot, packVersion) => `# Start here

You are building **${pilot.name}** in UEFN with Verse and Scene Graph. Read, in this order:

1. \`uefn-pack/PACK.md\`: how Forge builds in UEFN (rules, layout, stages, the few devices allowed).
2. \`uefn-pack/API.md\`: the Verse API as far as it is known, with what still needs checking.
3. \`GDD.md\`: what the game is. \`TECH-SPEC.md\`: how to build it (wins on structure).${prodDocs(pilot).length ? `
   Then the production documents, which are part of the spec: ${prodDocs(pilot).map((x) => '`' + x + '`').join(', ')}.
   \`QUALITY-GATE.md\` is what "done" means: the build is not finished until every line in it has its proof.` : ''}
4. The reporting rules below. **Hooks in this folder start the build for you**: at the start of the session you are
   told the build code; use it and do not call \`start_run\`. Follow-ups, tool failures, pasted compile errors, new assets
   and the session's numbers are recorded automatically; your job is the stages (\`log_stage\`), the cause and fix of
   each problem (\`report_problem\`), asset requests, and \`finish_run\` at the end. If no build code was given, call
   \`start_run\` yourself and pass \`versions: {"pack":"uefn-${packVersion}","core":"<from TECH-SPEC>","questions":"<from TECH-SPEC>","kit":"1.0.0"}\` to \`start_run\`.

Templates to copy are in \`uefn-pack/templates/\`. Put the Verse files in this UEFN project's Verse folder (Verse
Explorer shows it; on disk it is the project's \`Content\` folder: put them in \`Content/Forge/\`).

---

`;

function edSteps(pilot, gameId, outDir) {
  if (prodDocs(pilot).length) return edStepsProduction(pilot, gameId, outDir);
  return `# What Ed does for ${pilot.name}

Everything the agent cannot do itself. About 15 minutes of clicks, then the agent works.

## Once (any pilot; already done on Ed's machine on 14 Dec 2026)

1. Claude Code connected to the build loop (user scope): \`claude mcp add --scope user --transport http forge-build-reporter <build loop>/mcp --header "Authorization: Bearer <TEAM_CODE>"\`.
2. The team code copied to \`%USERPROFILE%\\.forge\\buildloop.code\` for the reporting hooks (never into the UEFN project:
   it syncs to Epic's revision control).

Check with \`claude mcp list\` (forge-build-reporter should say connected).

## For this game

1. Open UEFN (version 44.00 or newer) and make a **new blank project** called \`${pilot.uefnProject || pilot.name.replace(/[^A-Za-z0-9]/g, '')}\`
   from the **Blank** template (not a device-heavy template).
2. Check **Project > Project Settings > Beta Access > Scene Graph Tools** is on (it usually is).
3. Copy everything in (including the hidden \`.claude\` and \`.forge\` folders) \`${outDir}\` into the project folder (Documents\\Fortnite Projects\\<project>\\), next to the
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

function edStepsProduction(pilot, gameId, outDir) {
  return `# What Ed does for ${pilot.name} (a production build)

The agent now builds, play-tests, screenshots and records the game itself through the UEFN editor's AI tools. Ed's part
is the start, a few approvals, and the test with people at the end.

## Before you start

- The build loop and the reporting hooks are already set up on this machine (14 Dec 2026). \`claude mcp list\` should
  show **forge-build-reporter** and **uefn** connected. The uefn one appears while UEFN is open.
- Use **Opus** for the build sessions (Claude Code model picker). The first build used Sonnet for 15 minutes; this one
  is meant to take several sessions.

## Steps

1. Open UEFN (44.00 or newer), sign in with your Epic account (Fab installs need it), and make a **new project** from
   the **Blank** template called \`${pilot.uefnProject || pilot.name.replace(/[^A-Za-z0-9]/g, '')}\`.
2. Copy everything in \`${outDir}\` (including the hidden \`.claude\` and \`.forge\` folders) into the new project
   folder (Documents\\Fortnite Projects\\<project>\\), next to the \`.uefnproject\` file.
3. Open Claude Code in that folder and say:

   > Read AGENTS.md and build the game to its QUALITY-GATE.md, stage by stage. Play-test and screenshot it yourself
   > with the UEFN tools. Keep PROGRESS.md up to date. Ask me only for what needs a person.

4. Let it run. It will ask you for:
   - approving tool calls (Claude Code's permission prompts), unless you allow the uefn and forge-build-reporter tools;
   - anything outside the rules: a device that is not allowed (for example an Audio Player for music), a paid Fab pack
     (never bought without you), a choice the spec leaves open.
5. When a session ends before the gate is done, start a new one in the same folder and say:

   > Read AGENTS.md and PROGRESS.md and carry on.

6. When it says the self-test is done: open \`proof/\` and look at the screenshots and \`full-run.mp4\`. Then launch a
   session with at least one other person, play two rounds, and fill in \`PLAYTEST.md\`.
7. Review: a **new** Claude Code session in the folder: \`Follow uefn-pack/REVIEW.md\`. It writes \`REVIEW-RESULT.md\`.
   Send that file back to this project (drop it in the thread).

Game ID: \`${gameId || '(not registered yet)'}\`. Everything the build does shows on the live builds panel.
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
  for (const x of prodDocs(pilot)) fs.copyFileSync(path.join(root, pilot.docs, x), path.join(dir, x));
  fs.mkdirSync(path.join(dir, '.claude', 'hooks'), { recursive: true });
  fs.copyFileSync(HOOK_FILE, path.join(dir, '.claude', 'hooks', 'forge-report.mjs'));
  fs.writeFileSync(path.join(dir, '.claude', 'settings.json'), JSON.stringify(hookSettings(), null, 2));
  fs.mkdirSync(path.join(dir, '.forge'), { recursive: true });
  const arcV = V.architectureOf(guide.arch, record.route) || {};
  fs.writeFileSync(path.join(dir, '.forge', 'config.json'), JSON.stringify({ mcp_url: mcpUrl, game_id: id, game_name: pilot.name, engine: 'uefn', versions: { pack: `uefn-${packVersion}`, core: arcV.model || '', questions: arcV.questions || '', kit: '1.1.0' } }, null, 2));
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
