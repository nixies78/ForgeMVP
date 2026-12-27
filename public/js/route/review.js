/**
 * review.js - the answers the review screen shows ("Here's your game", 2026-12-27): every answer the design has, once, with where it came
 * from; the ones that say what the game is are the picture tiles, the rest sit behind "See all answers".
 *
 * One fact is one row. The setup's rules that only repeat a design answer (how it is won, what happens when you are out, how the fights
 * are arranged) are worked out from it (facts.js) and are not listed again.
 *
 * Pure: no DOM. The screen adds the pictures.
 */

import E from './engine.js';
import D from './route-data.js';
import { allQuestions } from '../architecture/questions.js';
import { GUIDE_SKIP, kindOf, setupOf, sourceOf, stepFor, v2Resolve, whyOf } from './v2-route.js';
import { ratingOf } from '../age-rating.js';

/** A few words for each question, where its prompt is long. */
export const SHORT_LABEL = {
  sides: 'Playing together', view: 'View', camera: 'Camera', session: 'One sitting lasts', win: 'How it ends', failure: 'When you fail', save: 'Saving', world: 'How long a world lasts', saveRule: 'Loading old saves',
  carry: 'Carries over', difficulty: 'Difficulty', business: 'How it makes money', time: 'Time', turnOrder: 'Who moves when', timeControl: 'Pause and speed', worldShape: 'The world', worldMaking: 'How worlds are made',
  activity: 'What you do', control: 'You control', movement: 'Movement', enemies: 'Enemies', arrivals: 'How enemies arrive', health: 'Health', growMax: 'Growing health', powers: 'Special powers', hits: 'How hits land',
  damageTypes: 'Resistances', hazards: 'Hazards', areas: 'Special areas', things: 'Doors and switches', spawn: 'Where things appear', items: 'Things to carry', money: 'Money in the game', making: 'Making things',
  placement: 'Where to build', growth: 'Getting stronger', cards: 'Playing cards', characters: 'Characters to talk to', tasks: 'Tasks and quests', scoring: 'Points', records: 'Records', rewards: 'Rewards',
  matchStructure: 'How a match works', tieBreak: 'Ties', competitive: 'Ranked play', groupShape: 'Getting into a game', private: 'Private copies', talking: 'Talking', voting: 'Voting', vision: 'What you can see',
  vehicles: 'Vehicles', days: 'Days and seasons', crowd: 'How busy it gets', enemyRespawn: 'Enemies coming back', scaling: 'More players, harder',
  'solo-shooter.fights': 'The fights', 'solo-shooter.secrets': 'Off the main path'
};
const RULE_LABEL = { arrange: 'Closer still', loop_earn: 'What you get for playing', loop_violence: 'Violence', loop_flicker: 'Flashing lights', loop_rounds_n: 'How many rounds', loop_target: 'Points to win', loadout: 'Getting weapons', zone: 'The play area' };
const trim = (prompt) => String(prompt || '').replace(/\?.*$/, '').trim();
export const shortLabel = (q) => SHORT_LABEL[q.key || q.id] || (trim(q.prompt).length <= 34 ? trim(q.prompt) : `${trim(q.prompt).slice(0, 34).replace(/\s+\S*$/, '')}...`);

/** The tiles, in the order they are shown. */
export const MAIN = ['pack', 'players', 'sides', 'activity', 'world-setting', 'world-theme', 'view', 'worldShape', 'win', 'failure', 'session'];
/** Asked on pages of their own after this screen (guide/walk.js, 2026-12-27, Edward: "a choice I want them to consciously make"), so never shown here. */
export const ON_THE_WALK = new Set(['age', 'tone', 'world-style']);

const DERIVED_RULES = new Set(['loop_win', 'win_condition', 'respawns', 'reboot', 'loop_rounds', 'rounds']);
/** A rules question that only repeats a design answer: never shown, it follows that answer. */
export const isDerivedRule = (a, q) => q.auto !== undefined || DERIVED_RULES.has(q.id) || (q.id === 'arrange' && a.type === 'f_pve') || (q.id === 'loop_scare' && Boolean(a.v2 && a.v2.pack === 'horror-stealth'));

const GROUPS = [
  ['game', 'Your game'], ['look', 'How it looks'], ['core', 'The basics'], ['shape', 'The shape of the game'], ['pack', 'This kind of game'], ['systems', 'What is in it'], ['feel', 'How it feels'], ['rules', 'Rules'], ['make', 'Making it']
];

/**
 * Every answer: [{ key, step, group, label, answer, id, icon, source, why }]. `icon` names whose picture it is ('pack', 'band', 'v2',
 * 'gametype', 'rule', 'age', 'world', 'style'). `world` holds the look rows the screen worked out from the library (world-lists.js).
 */
export function answerRows(arch, a, { world = [] } = {}) {
  const v = a.v2 || {};
  const rows = [];
  const add = (row) => rows.push({ why: whyOf(a, row.key), source: sourceOf(a, row.key), ...row });
  const kind = kindOf(a);
  add({ key: 'pack', step: 'pack', group: 'game', label: 'Kind of game', answer: kind ? kind.name : v.pack === 'none' ? 'A mix of kinds' : 'Not picked', id: kind ? kind.id : 'none', icon: 'pack' });
  const band = D.BANDS.find((b) => b.id === a.band);
  if (band) add({ key: 'players', step: 'players', group: 'game', label: 'How many play', answer: band.label, id: band.id, icon: 'band' });
  if (a.age) add({ key: 'age', step: 'age', group: 'game', label: 'Age rating', answer: ratingOf(a.age) ? ratingOf(a.age).pegi : '', id: a.age, icon: 'age' });
  const setup = setupOf(a.type);
  if (setup) add({ key: 'type', step: 'type', group: 'game', label: 'Closest Fortnite setup', answer: setup.t.label, id: (setup.t.maps || [])[0] || a.type, icon: 'gametype' });
  for (const w of world) rows.push({ group: 'look', ...w });
  const r = v2Resolve(arch, a);
  const byKey = new Map(allQuestions(arch.qdata, r.pack).map((q) => [q.key, q]));
  for (const x of r.asked) {
    if (GUIDE_SKIP.has(x.key)) continue;
    const q = byKey.get(x.key);
    add({ key: x.key, step: stepFor(x.key), group: x.stage, label: shortLabel(q), answer: x.chosen.map((id) => (q.answers.find((o) => o.id === id) || {}).label || id).join(', '), id: x.chosen[0], icon: 'v2' });
  }
  if (E.typeObj(a)) {
    if (a.mode === 'teams') add({ key: 'who', step: 'who', group: 'rules', label: 'Teams', answer: E.teamsText(a), id: 'teams', icon: 'mode', source: v.whoPicked ? 'you' : 'fits', why: '' });
    if (a.phases) add({ key: 'phases', step: 'phases', group: 'rules', label: 'How a big match plays out', answer: (D.PHASES.find((p) => p[0] === a.phases) || [])[1] || a.phases, id: a.phases, icon: 'phase', source: v.phaseGuess ? 'fits' : 'you', why: '' });
    for (const q of E.questions(a)) {
      if (q.text || isDerivedRule(a, q)) continue;
      const vals = [].concat(a.q[q.id] === undefined ? [] : a.q[q.id]);
      if (!vals.length) continue;
      add({ key: `rule.${q.id}`, step: 'rules', group: 'rules', label: RULE_LABEL[q.id] || trim(q.prompt), answer: vals.map((x) => (q.options.find((o) => o.value === x) || {}).label || x).join(', '), id: vals[0], icon: 'rule', why: '' });
    }
  }
  return rows;
}

/** The rows split for the screen: { main: the tiles, groups: [{ id, title, rows }] } (the groups hold every row, the tiles' too). */
export function reviewAnswers(arch, a, opts = {}) {
  const rows = answerRows(arch, a, opts).filter((x) => !ON_THE_WALK.has(x.key));
  const main = MAIN.map((k) => rows.find((x) => x.key === k)).filter(Boolean);
  return { main, groups: GROUPS.map(([id, title]) => ({ id, title, rows: rows.filter((x) => x.group === id) })).filter((g) => g.rows.length) };
}

/** Is this answer a guess the creator may want to look at (their own, their words' and a named game's are not). */
export const isGuess = (row) => !['you', 'said', 'game'].includes(row.source);
