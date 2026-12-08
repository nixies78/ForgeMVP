#!/usr/bin/env node
/**
 * tools/gdd-tree/tree.mjs
 *
 * A "SurveyMonkey-style" decision-tree prototype for the wizard: one question at a time, a small
 * handful of choices per step, drilling down from "alone vs with others" to a concrete game type.
 *
 * The tree is built from the REAL route data (public/js/route/route-data.js), and every leaf resolves
 * to a REAL catalogue id (public/data/uefn_device_logic.json). It also runs the checks the team asked
 * for: no dead ends, no dangling references, no orphan setups, no loops, and full termination.
 *
 *   node tools/gdd-tree/tree.mjs            build + validate + write tools/gdd-tree/tree.md (Mermaid)
 *   node tools/gdd-tree/tree.mjs simulate   walk four worked runs and print the resolved record
 */

import fs from 'node:fs';
import D from '../../public/js/route/route-data.js';

/* ------------------------------------------------------------------------------------------------ */
/* Load the real catalogue                                                                           */
/* ------------------------------------------------------------------------------------------------ */

const catalogue = JSON.parse(
  fs.readFileSync(new URL('../../public/data/uefn_device_logic.json', import.meta.url), 'utf8')
);
const types = catalogue.game_types || {};
const catIds = new Set(Object.keys(types));
const researched = Object.keys(types).filter(
  (k) => Array.isArray(types[k].questions) && types[k].questions.length > 0
);

/* ------------------------------------------------------------------------------------------------ */
/* Flatten the route data. Folds are EXPANDED to their variants so each entry carries its true mode. */
/* ------------------------------------------------------------------------------------------------ */

// The route folds several cards into one; a fold card inherits its FIRST member's mode, which hides
// variants that belong to a different mode. These overrides (read from route-data.js) put each variant
// back into its own mode, so "solo vs with-others" does not mis-file anyone.
const VARIANT_MODE = {
  f_gaunt: 'solo', // "wave after wave" is solo, but the fold it lives in is headed by a co-op card
  e_crawl: 'coop', // co-op dungeon crawler, folded under a solo "dungeon adventure" card
  s_infect: 'one', // infection (one vs everyone) folded under a free-for-all "tag" card
  m_obby: 'ffa',   // deathrun/obby folded under a solo "jumping course" card
  m_tower: 'ffa',  // tower climb folded under a solo "jumping course" card
  m_rag: 'ffa',    // ragdoll course folded under a solo "trick course" card
  m_indiv: 'ffa',  // individual sport folded under a "sport" (teams) card
};

const expanded = []; // one entry per variant; non-fold cards are their own single "variant"
let cardCount = 0;
const blurry = []; // fold cards whose variants span more than one mode
for (const verb of D.VERBS) {
  for (const t of D.TYPES[verb.id] || []) {
    cardCount += 1;
    if (Array.isArray(t.variants) && t.variants.length) {
      const modes = new Set();
      for (const v of t.variants) {
        const mode = VARIANT_MODE[v.id] ?? t.mode;
        modes.add(mode);
        expanded.push({
          verb: verb.id, verbLabel: verb.label, id: v.id, label: v.label, mode, st: t.st,
          maps: Array.isArray(v.maps) ? v.maps : [],
          foldCard: t.id,
        });
      }
      if (modes.size > 1) blurry.push({ card: t.id, label: t.label, modes: [...modes].sort() });
    } else {
      expanded.push({
        verb: verb.id, verbLabel: verb.label, id: t.id, label: t.label, mode: t.mode, st: t.st,
        maps: Array.isArray(t.allMaps) ? t.allMaps : Array.isArray(t.maps) ? t.maps : [],
        foldCard: null,
      });
    }
  }
}
const setupsFor = (mode) => expanded.filter((s) => s.mode === mode);

/* ------------------------------------------------------------------------------------------------ */
/* Build the tree                                                                                    */
/* ------------------------------------------------------------------------------------------------ */

function leaf(mode, verbId = null) {
  const list = expanded.filter((s) => s.mode === mode && (verbId === null || s.verb === verbId));
  return { type: 'leaf', mode, verbId, setups: list };
}

function verbChooser(id, ask, mode) {
  const verbs = D.VERBS.filter((v) => expanded.some((s) => s.mode === mode && s.verb === v.id));
  return {
    type: 'question', id, ask,
    options: verbs.map((v) => ({ value: v.id, label: v.label, child: leaf(mode, v.id) })),
  };
}

const TREE = {
  type: 'question', id: 'root', ask: 'Alone, or with other players?',
  options: [
    { value: 'solo', label: 'On my own', child: verbChooser('q-solo', 'What do you mostly do?', 'solo') },
    { value: 'multi', label: 'With other players', child: {
      type: 'question', id: 'q-rel', ask: 'Co-operative, competitive, or just hanging out?',
      options: [
        { value: 'coop', label: 'Co-operative (team up against the game)', child: verbChooser('q-coop', 'What do you mostly do together?', 'coop') },
        { value: 'versus', label: 'Competitive (against each other)', child: {
          type: 'question', id: 'q-sides', ask: 'How are the sides drawn?',
          options: [
            { value: 'ffa', label: 'Every player for themselves', child: verbChooser('q-ffa', 'What do you mostly do?', 'ffa') },
            { value: 'teams', label: 'Teams', child: verbChooser('q-teams', 'What do you mostly do?', 'teams') },
            { value: 'one', label: 'One against the rest', child: verbChooser('q-one', 'What do you mostly do?', 'one') },
          ],
        } },
        { value: 'social', label: 'Just hanging out, no winning', child: leaf('social', null) },
      ],
    } },
  ],
};

/* ------------------------------------------------------------------------------------------------ */
/* Walk every path and run the checks                                                                */
/* ------------------------------------------------------------------------------------------------ */

const paths = [];
const nodeIds = new Set();
const reachableSetups = new Set();
const leafRefs = new Set();

function walk(node, steps = [], ancestors = []) {
  if (node.type === 'leaf') {
    paths.push({ steps, leaf: node });
    for (const s of node.setups) {
      reachableSetups.add(s.id);
      for (const id of s.maps) leafRefs.add(id);
    }
    return;
  }
  if (nodeIds.has(node.id)) throw new Error(`DUPLICATE NODE ID "${node.id}" — a loop or reuse`);
  nodeIds.add(node.id);
  if (ancestors.includes(node.id)) throw new Error(`CYCLE: node "${node.id}" appears twice on one path`);
  for (const opt of node.options) {
    if (!opt.child) throw new Error(`DEAD END: option "${opt.label}" under "${node.ask}" has no next step`);
    walk(opt.child, [...steps, { ask: node.ask, value: opt.value, label: opt.label }], [...ancestors, node.id]);
  }
}
walk(TREE);

const depthList = paths.map((p) => p.steps.length).sort((a, b) => a - b);
const median = depthList[Math.floor(depthList.length / 2)] ?? 0;
const deadEnds = paths.filter((p) => p.leaf.setups.length === 0);

const dangling = new Map();
for (const s of expanded) for (const id of s.maps) if (!catIds.has(id)) {
  if (!dangling.has(id)) dangling.set(id, []);
  dangling.get(id).push(s.id);
}
const orphans = expanded.filter((s) => !reachableSetups.has(s.id));
const unreachable = [...catIds].filter((k) => !leafRefs.has(k));
const unreachableResearched = unreachable.filter((k) => researched.includes(k));

/* ------------------------------------------------------------------------------------------------ */
/* Report                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

const nl = () => console.log('');
console.log('FORGE DECISION-TREE CHECK — built from the real route data');
console.log('='.repeat(72));
console.log(`catalogue game types: ${catIds.size}  (${researched.length} researched with questions)`);
console.log(`route cards on screen: ${cardCount}  ·  after expanding folds: ${expanded.length} variants`);
console.log(`leaf shortlists: ${paths.length}  ·  questions on a path: min ${depthList[0]}, median ${median}, max ${depthList[depthList.length - 1]}`);
console.log(`reachable variants: ${reachableSetups.size}/${expanded.length}  ·  reachable catalogue ids: ${leafRefs.size}/${catIds.size}`);
nl();

console.log('CHECKS');
console.log('-'.repeat(72));
console.log(`dead ends:               ${deadEnds.length}`);
console.log(`dangling catalogue refs: ${dangling.size}`);
console.log(`orphan variants:         ${orphans.length}`);
console.log(`loops / duplicate ids:   0 (a throw stops the run before the report prints)`);
nl();

console.log(`Researched game types reachable: ${researched.filter((k) => leafRefs.has(k)).length}/${researched.length}`);
console.log(`Catalogue ids never reached: ${unreachable.length} (draft types the route has no card for);`);
console.log(`  researched among them: ${unreachableResearched.length}`);
if (unreachable.length) console.log(`  ${unreachable.join(', ')}`);
nl();

if (blurry.length) {
  console.log('FOLDS THAT MIX MODES (a re-rooting on "alone vs with-others" must un-fold these):');
  for (const b of blurry) console.log(`  ${b.card}  "${b.label}"  spans modes {${b.modes.join(', ')}}`);
  nl();
}

console.log('SETUP VARIANTS PER MODE x VERB');
const verbs = D.VERBS;
console.log('  ' + verbs.map((v) => v.id.padEnd(8)).join(''));
for (const mode of ['solo', 'coop', 'ffa', 'teams', 'one', 'social']) {
  const row = verbs.map((v) => String(expanded.filter((s) => s.mode === mode && s.verb === v.id).length).padEnd(8)).join('');
  console.log(`  ${mode.padEnd(7)} ${row}`);
}

/* ------------------------------------------------------------------------------------------------ */
/* Mermaid diagram -> tools/gdd-tree/tree.md                                                         */
/* ------------------------------------------------------------------------------------------------ */

let mermaid = '```mermaid\nflowchart TD\n';
const leafLines = [];
function emit(node) {
  if (node.type === 'leaf') {
    const n = leafLines.length;
    leafLines.push(node);
    const text = node.setups.length === 1 ? `Pick: ${node.setups[0].label}` : `Pick one of ${node.setups.length}`;
    mermaid += `  L${n}(("${text}"))\n`;
    return `L${n}`;
  }
  mermaid += `  ${node.id}["${node.ask}"]\n`;
  for (const opt of node.options) {
    const childId = emit(opt.child);
    mermaid += `  ${node.id} -->|${opt.label}| ${childId}\n`;
  }
  return node.id;
}
emit(TREE);
mermaid += '```\n';

const outMd = `# The decision tree (pre-visualisation)\n\n` +
  `Generated by \`node tools/gdd-tree/tree.mjs\`. Leaves are "pick one of N" shortlists; a pick-of-1 ` +
  `auto-selects. The N cards are the existing "which fits closest" choices.\n\n${mermaid}\n`;
fs.writeFileSync(new URL('./tree.md', import.meta.url), outMd);
console.log('');
console.log('Wrote tools/gdd-tree/tree.md (Mermaid).');

/* ------------------------------------------------------------------------------------------------ */
/* Simulate runs                                                                                     */
/* ------------------------------------------------------------------------------------------------ */

function resolve(setup) {
  const key = setup.maps.find((id) => catIds.has(id));
  return { catalogueId: key, catalogueLabel: key ? types[key].label || key : '(catalogue type missing)' };
}
const MODE_PLAYERS = {
  solo: 'On your own', coop: 'Together against the game', ffa: 'Everyone for themselves',
  teams: 'Teams against each other', one: 'A few against many', social: 'Together against the game',
};

function simulate(steps) {
  let node = TREE;
  const log = [];
  for (const value of steps) {
    if (node.type === 'leaf') throw new Error('More answers given than the path has questions');
    const opt = node.options.find((o) => o.value === value);
    if (!opt) throw new Error(`No option "${value}" under "${node.ask}"`);
    log.push(`${opt.label}  (${node.ask})`);
    node = opt.child;
  }
  if (node.type !== 'leaf') throw new Error(`Ended on a question, still need: ${node.ask}`);
  const pick = node.setups[0];
  const r = resolve(pick);
  console.log('RUN');
  for (const line of log) console.log(`  ${line}`);
  console.log(`  => ${node.setups.length} fit${node.setups.length > 1 ? `  (first shown: "${pick.label}"; the rest are the "closest fit" cards)` : `  ("${pick.label}", auto-picked)`}`);
  if (r.catalogueId) {
    const t = types[r.catalogueId];
    console.log(`     game type: ${r.catalogueId}  "${r.catalogueLabel}"`);
    console.log(`     who plays: ${MODE_PLAYERS[node.mode]}  ·  usual structure: ${pick.st}`);
    if (t && t.status) console.log(`     status: ${t.status}  questions: ${(t.questions || []).length}`);
  } else {
    console.log(`     !! no reachable catalogue id — maps ${JSON.stringify(pick.maps)}`);
  }
}

if (process.argv.includes('simulate')) {
  nl();
  console.log('SIMULATED RUNS');
  console.log('='.repeat(72));
  simulate(['solo', 'fight']);
  simulate(['multi', 'versus', 'teams', 'fight']);
  simulate(['multi', 'coop', 'survive']);
  simulate(['multi', 'social']);
}