/**
 * own-game.js - the game the creator described, as the document has to tell it (2026-12-29).
 *
 * A test of 20 games found the design document describing other games: a falling-block puzzle became an escape room, a maze chase became a
 * parkour course. The answers were right, on the page where the creator checked them; the document was written from the nearest Fortnite setup
 * instead and never read them. This module is what the document reads now, in this order:
 *
 *   1. what the creator typed or picked;
 *   2. what is known of the game they named, and the kind of game it is;
 *   3. only then a guess, and it says so.
 *
 * A Fortnite setup's own text (its loop, its levels, how it is won, its device list) is about that setup, not this game, so with a game of their
 * own it is left out. ownGame() is null when nobody described a game (the randomiser, a type picked from the list): there the setup IS the game.
 *
 * Pure: no DOM, no network.
 */

import { GUIDE_SKIP, archOf, isFirm, kindOf, playModes, sourceOf, stillView, v2Resolve, whyOf } from './route/v2-route.js';
import { allQuestions } from './architecture/questions.js';
import { guessModes, hasCouch, hasOnline, modesSaid, modesText, onlySolo } from './play-modes.js';
import { isRealBrand, valueLabel } from './design-record.js';
import { minutesLine, numberOf, playersLine, saidFacts, sentences } from './own-words.js';

/** A question as a label in a table. One not here is printed as it is asked. */
const LABELS = {
  sides: 'Sides', view: 'View', camera: 'Camera', session: 'One sitting', win: 'How it ends', failure: 'When a player fails', save: 'What is kept', world: 'How long one world lasts',
  saveRule: 'Going back to an old save', carry: 'What carries over', difficulty: 'Challenge', time: 'Time', turnOrder: 'Who moves when', timeControl: 'Pausing', worldShape: 'The world is', worldMaking: 'How it is made',
  activity: 'What players do', control: 'The player controls', movement: 'Moving', hero: 'Who you play', story: 'Story', enemies: 'Characters the computer controls', arrivals: 'How enemies arrive', health: 'Health and other bars',
  growMax: 'More health later', powers: 'Special powers', hits: 'How attacks land', damageTypes: 'Strong and weak against', hazards: 'Things that hurt', areas: 'Areas with their own rules', things: 'Doors, switches and things to use',
  spawn: 'Where things appear', items: 'Things to carry', money: 'Money', making: 'Making things', placement: 'Where things are built', growth: 'Getting stronger', cards: 'Cards', characters: 'People to talk to', tasks: 'Tasks and quests',
  scoring: 'Points', records: 'Records', rewards: 'End-of-game reward', matchStructure: 'How a game is put together', tieBreak: 'A tie', competitive: 'Ranked play', groupShape: 'Joining a game', private: 'Private copies', talking: 'Talking to each other',
  voting: 'Voting', vision: 'What players can see', vehicles: 'Vehicles', days: 'Day, night and weather', crowd: 'Moving at once', enemyRespawn: 'Beaten enemies', scaling: 'More players'
};
/** Of no use to a reader: how it is sold is the business chapter's, and these are settings for a programmer. */
const NOT_IN_DOC = new Set(['business', 'saveRule', 'timeControl', 'groupShape', 'private', 'scaling', 'spawn', 'growMax', 'damageTypes', 'enemyRespawn']);
/** Printed and told to the writer only when they said or picked it: "hand-built, shuffled" is why no two trips are alike. */
const ONLY_THEIRS = new Set(['worldMaking']);
const NOTHING = new Set(['none', 'no', 'nothing', 'never']);
/** What "None" is said of, for the one line of what the game does without. */
const WITHOUT = { enemies: 'enemies', health: 'health bars', powers: 'special powers', hazards: 'things that hurt', items: 'things to carry', money: 'money', making: 'crafting', growth: 'getting stronger', cards: 'cards', characters: 'people to talk to', tasks: 'quests', scoring: 'points', records: 'records', vehicles: 'vehicles', days: 'day and night', voting: 'voting', things: 'doors and switches', areas: 'special areas' };

const list = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
const say = (t) => String(t || '').trim();

const SITTING = { minutes: 'A few minutes a go', match: '10 to 30 minutes a game', run: '30 to 60 minutes a run', open: 'As long as you like' };
/** Worlds that are one place, and what to call it. */
const ONE_PLACE = { screen: 'one board', arena: 'one arena', open: 'one open world', connected: 'one linked map', tiles: 'one map', blocks: 'one world', provinces: 'one map', shared: 'one shared world' };

/** How many each band holds (route-data.js BANDS). */
const BAND_SPAN = { solo: [1, 1], small: [2, 4], lobby: [5, 16], big: [17, 100] };
/** The first thing you do is to swim, skate, fly or drive. */
const OFF_FOOT = /^(?:in (?:this|my) game,?\s+)?(?:you(?:'re| are)?\s+)?(?:a \w+ (?:who|that)\s+)?(?:can\s+)?(?:swim|dive|skate|skateboard|fly|glide|sail|drive|steer|ride|surf|ski)(?:s|ming|ing)?\b/i;
/** What they typed on the rules page ("What do players run, sell or collect?") and for a rule of their own. */
export const ruleWords = (route) => [((route || {}).q || {}).loop_what, (((route || {}).v2 || {}).own || {}).win].map(say).filter(Boolean);

/** How many play, from an answer to that very question: "just me" and "2" say it there, though not in a description. */
function playersAnswered(text) {
  const said = saidFacts(text);
  if (said.players) return said;
  const t = text.toLowerCase();
  if (/\b(?:alone|solo|single|only me|just (?:me|you|one)|by (?:my|your)self|on (?:my|your) own)\b/.test(t) && !/\bor (?:with|together|in)\b/.test(t)) return { players: { from: 1, to: 1 } };
  const m = /\b(\d{1,2}|one|two|three|four|five|six|eight|ten|twelve|sixteen)\b(?:\s*(?:-|–|to|or)\s*(\d{1,2}|two|three|four|five|six|eight|ten|twelve|sixteen)\b)?/.exec(t);
  const a = m && numberOf(m[1]), b = m && m[2] ? numberOf(m[2]) : a;
  return a ? { players: { from: Math.min(a, b), to: Math.max(a, b) } } : {};
}
/**
 * The answers to the last questions (idea-how.js) in the shape of what is changed by asking on the finished document, so they beat every guess the same
 * way. What was asked for on the document since comes after them and wins.
 */
function answeredOver(record) {
  const of = (topic) => (record.asked || []).filter((x) => x.topic === topic).map((x) => say(x.answer)).filter(Boolean).join(' ');
  const out = {}, players = of('players'), was = record.over || {};
  if (players) {
    const line = playersLine(playersAnswered(players));
    if (line) out.players = line;
    if (line && line !== 'One player') { const v = /\b(?:against|versus|vs|compete|beat each other|rivals?|everyone for)\b/i.test(players), t = /\b(?:together|co-?op|same (?:side|team)|help each other|share|as (?:a|one) team)\b/i.test(players); if (v !== t) out.sides = t ? 'Together, on the same side' : 'Against each other'; }
  }
  const answers = { ...(of('win') ? { win: of('win') } : {}), ...(of('lose') ? { failure: of('lose') } : {}) };
  return { ...out, ...was, answers: { ...answers, ...(was.answers || {}) }, answered: Object.keys(answers).filter((k) => !Object.hasOwn(was.answers || {}, k)) };
}
const NEVER_WON = /\b(?:(?:no|never|nobody|cannot|can't|without)\b[^.]{0,24}\b(?:win|wins|won|winning|winner|ending)|(?:goes|go|carries|keeps going) on for ?ever)\b/i;

/**
 * Alone, on one screen or online (play-modes.js): { modes, guess }. The panel's answer, unless the number they gave or a change asked for on the finished
 * document says otherwise: that is the last thing they said.
 */
function waysToPlay(record, route, { solo, over }) {
  if (solo) return { modes: ['solo'], guess: false };
  const now = playModes(route), sides = ((route.v2 || {}).answers || {}).sides;
  const asked = [over.players, over.sides, ...(record.changes || [])].map(say).filter((t) => { const m = modesSaid(t); return m.couch !== null || m.online !== null; });
  const again = (words, conf) => ({ modes: guessModes({ words, band: route.band === 'solo' ? 'small' : route.band, sides: Array.isArray(sides) ? sides[0] : sides, named: now.modes.map((m) => (m === 'solo' ? 'solo' : m.startsWith('couch') ? 'couch' : 'online-small')) }).modes, guess: conf });
  if (asked.length) return again(asked[asked.length - 1], false);
  return !now.modes.length || onlySolo(now.modes) ? again('', true) : now;
}

const cache = new WeakMap();

/** @returns the game in plain facts, or null when nobody described one. Kept per record: the document asks many times. */
export function ownGame(record, dataset) {
  if (!record || typeof record !== 'object') return null;
  if (!cache.has(record)) cache.set(record, build(record, dataset));
  return cache.get(record);
}

function build(record, dataset) {
  const route = record.route;
  const arch = archOf(dataset);
  const words = [record.desc, record.playsLike].map(say);
  if (!route || !route.v2 || !arch || isRealBrand(record.brandKey) || !words.join('') || !route.v2.pack || route.v2.pack === 'none') return null;
  const kind = kindOf(route);
  const over = answeredOver(record);
  const typedRules = ruleWords(route);
  const said = saidFacts(record.desc, record.playsLike, record.worldText, record.signature, ...typedRules, ...(record.asked || []).filter((x) => x.topic !== 'players').map((x) => x.answer), ...(record.changes || []).filter((x) => /\b(?:text|reading|captions)\b/i.test(x)));
  /* How many play is a page of its own: a number they picked there wins over any number in the words, and one they saw and kept wins over a
   * number of people that may be anybody ("sixty people on board"). */
  const band = BAND_SPAN[route.band];
  if (said.players && band && (sourceOf(route, 'players') === 'you' || said.loose) && (said.players.to < band[0] || said.players.from > band[1])) { delete said.players; delete said.sides; delete said.group; delete said.orAlone; }
  /* Changed on the finished document since: the last thing they said about it. */
  if (over.players || over.sides) {
    const now = saidFacts(over.players, over.sides);
    if (now.players || now.sides) { delete said.players; delete said.sides; delete said.group; delete said.orAlone; Object.assign(said, now); }
  }
  if (over.session) { delete said.minutes; Object.assign(said, saidFacts(over.session)); }
  const r = v2Resolve(arch, route);
  /* Answered in their own words since: the guess it stood on says nothing any more. */
  const answered = new Set(over.answered);
  const changed = record.over || {};
  const closed = { players: Boolean(changed.players || changed.sides), win: Boolean((changed.answers || {}).win), lose: Boolean((changed.answers || {}).failure) };
  const leftOpen = (record.leftOpen || []).filter((x) => !(x.still && closed[x.topic])), open = (topic) => isToDecide({ leftOpen }, topic);
  /* Guesses at what they were asked and left empty are not in the game. */
  const undecided = new Set([...(open('players') ? ['sides'] : []), ...(open('win') ? ['win'] : []), ...(open('lose') ? ['failure'] : []), ...(open('after') ? ['carry'] : [])]);
  const kept = { players: !changed.players && !changed.sides, win: answered.has('win'), lose: answered.has('failure') };
  const qs = new Map(allQuestions(arch.qdata, r.pack).map((q) => [q.key, q]));
  const at = (key) => (answered.has(key) ? [] : list((r.effective || {})[key]));
  const all = [];
  for (const x of r.asked) {
    const q = qs.get(x.key);
    if (!q || GUIDE_SKIP.has(x.key) || NOT_IN_DOC.has(x.key)) continue;
    const labels = x.chosen.map((id) => stillView(x.key, id, r) || (q.answers.find((o) => o.id === id) || {}).label).filter(Boolean);
    if (!labels.length) continue;
    const firm = !x.defaulted && isFirm(route, x.key);
    const mine = (over.answers || {})[x.key];
    if (mine === '' || (undecided.has(x.key) && !firm)) continue;
    if (ONLY_THEIRS.has(x.key) && !mine && sourceOf(route, x.key) !== 'you' && sourceOf(route, x.key) !== 'said') continue;
    /* "A rule of my own": the rule itself, not the examples on the button. */
    if (x.key === 'win' && !mine && x.chosen.includes('rule')) {
      const rule = say(((route.v2 || {}).own || {}).win), at = x.chosen.indexOf('rule');
      if (rule) labels[at] = rule; else labels.splice(at, 1);
      if (!labels.length) continue;
    }
    /* How many move at once is a setting for a programmer, unless it is what the game is about. */
    if (x.key === 'crowd' && (said.crowd || x.chosen.includes('few') || !firm)) continue;
    if (mine) { all.push({ key: x.key, ids: answered.has(x.key) ? ['own'] : x.chosen, label: LABELS[x.key] || q.prompt, value: mine, from: 'you', why: '' }); continue; }
    all.push({ key: x.key, ids: x.chosen, label: LABELS[x.key] || q.prompt, value: labels.join('; '), from: firm ? (sourceOf(route, x.key) === 'game' ? 'game' : 'you') : 'guess', why: whyOf(route, x.key) || '' });
  }
  if (said.crowd) all.push({ key: 'crowd', ids: [said.crowd.n || 'hundreds'], label: LABELS.crowd, value: `${said.crowd.n ? `${said.crowd.n.charAt(0).toUpperCase()}${said.crowd.n.slice(1)}` : 'A crowd'} ("${said.crowd.words}")`, from: 'you', why: '' });
  /* "You skate", "Swim, gather resources": nobody walks and jumps in it. */
  const feet = !OFF_FOOT.test(say(record.desc));
  if (!feet) { const i = all.findIndex((a) => a.key === 'movement' && /^walk/i.test(a.value) && !(over.answers || {}).movement); if (i >= 0) all.splice(i, 1); }
  for (const k of answered) if (!all.some((a) => a.key === k)) all.push({ key: k, ids: ['own'], label: LABELS[k], value: over.answers[k], from: 'you', why: '' });
  const answer = (key) => all.find((a) => a.key === key) || null;
  const label = (key) => (answer(key) || {}).value || '';

  /* How many play: their number, then the sizes the route settled, then its band. */
  const solo = said.players ? said.players.to === 1 : route.band === 'solo' || record.playerCount === '1';
  const sized = !said.players && route.mode === 'teams' && Number(route.numTeams) && Number(route.teamSize) ? { sides: { teams: Number(route.numTeams), each: Number(route.teamSize) }, players: { from: route.numTeams * route.teamSize, to: route.numTeams * route.teamSize } } : null;
  const counted = said.players ? said : sized;
  const counts = { '1': [1, 1], '2-4': [2, 4], '5-10': [5, 10], '10-20': [10, 20], '20-50': [20, 50] }[record.playerCount] || null;
  const span = counted ? [counted.players.from, counted.players.to] : solo ? [1, 1] : counts;
  /* They told us how many since: a guess at the sides was made for another number. */
  const sides = over.sides || (solo || (over.players && (answer('sides') || {}).from === 'guess') ? '' : label('sides'));

  const ways = waysToPlay(record, route, { solo, over });

  /* How long, how it goes on and how much of it there is. */
  const lengthAnswer = all.find((a) => /\.(length|runLength)$/.test(a.key));
  const session = over.session || minutesLine(said) || (lengthAnswer && lengthAnswer.from !== 'guess' && /\d/.test(lengthAnswer.value) ? lengthAnswer.value : '') || SITTING[at('session')[0]] || valueLabel('session', record.session) || '';
  const wins = at('win');
  /* A song, a run or a match with a length they gave ends when that is over. */
  const endless = Boolean(said.endless) || (!(said.minutes && said.minutes.of !== 'session') && wins.length > 0 && wins.every((w) => ['none', 'board-full', 'lives-out'].includes(w)) && !said.levels);
  const shape = at('worldShape')[0] || '';
  const levels = said.levels ? { n: said.levels.n, what: said.levels.what, from: 'you' } : ONE_PLACE[shape] || endless ? { n: 1, what: ONE_PLACE[shape] || 'one course that goes on', one: true, from: 'game' } : { n: null, what: 'levels', from: 'guess' };

  /* Anyone to beat? Their own words first ("Nothing fights you"), then an enemy they described, then the answer. */
  const described = (record.enemies || []).length > 0 || Boolean(record.foeText);
  const noFoes = !described && !record.addFoes && (said.noFight || (record.noFoes === true && (solo || at('sides')[0] === 'coop') && !(answer('activity') && answer('activity').from === 'you' && at('activity').some((x) => x === 'fight' || x === 'shoot'))) || (at('enemies').length > 0 && at('enemies').every((x) => NOTHING.has(x) || x === 'townsfolk' || x === 'units')));
  if (noFoes) for (const a of all) if (a.key === 'turnOrder') a.value = a.value.replace(/then all the enemies/i, 'then everything else in the game');
  /* One battle at a time: whoever is against the player waits in it and takes its turn. `roams`: they also move about between the battles. */
  const foes = at('enemies'), battles = !noFoes && foes.includes('battles'), roams = foes.some((x) => ['chase', 'paths', 'senses'].includes(x));
  const scored = said.noScore ? false : !at('scoring').every((x) => NOTHING.has(x));
  const lose = said.noLose ? 'You cannot lose.' : wins.includes('board-full') ? '' : label('failure');

  return {
    kind: kind ? kind.name : '', kindId: kind ? kind.id : '', kindLine: kind ? kind.line : '', pack: r.pack, said, solo, span,
    /* Every way it is played, as ids and in words, and whether that is only Forge's guess. */
    modes: ways.modes, modesGuess: ways.guess, waysKept: Boolean(((route.v2 || {}).modes || []).length), // not kept: saved before this was asked, and its document is not written again for it
    ways: open('players') && !over.players ? '' : modesText(ways.modes), couch: hasCouch(ways.modes), online: hasOnline(ways.modes),
    players: open('players') && !over.players ? TO_DECIDE : over.players || playersLine(counted) || (solo ? 'One player' : valueLabel('playerCount', record.playerCount) || ''), sides,
    session, view: over.view || label('view'), control: label('control'), win: open('win') ? TO_DECIDE : said.noLose && !wins.length ? '' : label('win'), lose: open('lose') ? TO_DECIDE : lose, carry: label('carry'), save: label('save'), story: label('story'),
    endless, noWin: endless || (wins.length > 0 && wins.every((w) => w === 'none')) || (answered.has('win') && NEVER_WON.test(over.answers.win)),
    /* What was answered on the page of last questions, but for what they changed on the document since. */
    asked: (record.asked || []).filter((x) => kept[x.topic] !== false), leftOpen, levels, noFoes, ...(record.addFoes ? { addFoes: true } : {}), battles, roams, described, scored, health: !at('health').every((x) => NOTHING.has(x) || x === 'one-hit'), timed: wins.includes('timer') || Boolean(said.minutes && said.minutes.of !== 'session'),
    keeps: !at('carry').every((x) => NOTHING.has(x)) || ['anytime', 'end-of-day', 'server', 'checkpoint'].includes(at('save')[0]),
    answers: all, answer, at, typedRules,
    /* Only what they said no to. What a game they named does without says little about theirs: "no day and night" stood beside a rule about nightfall. */
    without: all.filter((a) => WITHOUT[a.key] && a.from === 'you' && a.ids.every((x) => NOTHING.has(x))).map((a) => WITHOUT[a.key]).filter((w) => !(w === 'enemies' && !noFoes)).concat(said.noScore ? ['points'] : []).filter((w, i, l) => l.indexOf(w) === i)
  };
}

/** Were they asked this, and left it open? Then nothing about it is printed as if they had decided it. */
export const isOpen = (own, topic) => ((own && own.leftOpen) || []).some((x) => x.topic === topic);
/** Asked at the very end and left empty: no suggestion stands in for it. */
export const TO_DECIDE = 'Still to decide';
export const isToDecide = (own, topic) => ((own && own.leftOpen) || []).some((x) => x.topic === topic && x.still);
export const stillOpen = (own, topic, text) => (isToDecide(own, topic) ? `${TO_DECIDE}.` : text && isOpen(own, topic) ? `${text.trim().replace(/[.\s]+$/, '')} (a suggestion: this is still open).` : text);

/** Playing on one screen: shared or split, a second controller and a HUD for each. `online` off: nothing about connections either. */
const waysFact = (own) => (!own.waysKept ? [] : [own.ways ? `- Ways to play: ${own.ways}${own.modesGuess ? ' (a guess)' : ''}` : '',
  own.solo ? '' : own.ways && own.couch ? '- On one screen: more than one person plays on the same screen, each with their own controller. In the controls and the screens say how a second player joins, whether the view is shared or split, and whose part of the HUD is whose' : own.ways ? '- Nobody plays on one screen together: never write about split screen, a sofa or a second controller' : '',
  own.ways && !own.solo && !own.online ? '- Nothing is played online: never write about lag, connections, servers, matchmaking or joining strangers' : ''].filter(Boolean));
/** For the AI that writes the rules, the parts and the devices. */
const battleFact = (own) => `- Fights: one battle at a time. The opponents stand in the battle and take their turn. Write how a battle goes: who takes turns, how an opponent picks its move, and whether the player sees it coming. ${own.roams ? 'Between battles they also move about in the world; in a battle nobody walks around' : 'Nothing roams, patrols, chases, notices or walks up to the player, so never write movement, pathfinding, patrols or spawn areas for them'}`;

/** The first whole sentences of what they typed, for a pitch. */
export const pitchOf = (record, n = 260) => sentences(record.desc || record.playsLike, n);

/**
 * The same facts for the AI that writes the first pages (server/gdd-front.mjs), strongest first, so it can never again be told a setup's rules
 * before the creator's. Guesses are named as guesses.
 */
export function ownFactsText(own) {
  if (!own) return '';
  const row = (a) => `- ${a.label}: ${a.value}`;
  const of = (from) => own.answers.filter((a) => a.from === from).map(row);
  const top = [
    `- Kind of game: ${own.kind}${own.kindLine ? ` (${own.kindLine})` : ''}`,
    `- Players: ${own.players || 'not said'}${own.sides ? `. ${own.sides}` : ''}${own.solo ? '. Any other number of people, passengers or creatures is part of the game, run by the computer, never players' : ''}`, ...waysFact(own), `- How long: ${own.session || 'not said'}`,
    own.said.oneButton ? '- Controls: one button and nothing else' : '', own.said.endless ? '- It never ends: no last level and no finish line' : '',
    own.said.levels ? `- There are ${own.said.levels.n} ${own.said.levels.what}` : '', own.noFoes ? '- There are no enemies and no fighting' : own.addFoes && own.said.noFight ? '- There is no fighting. Somebody is still against the player: they chase, hinder or watch, and nobody is hurt' : '', own.battles ? battleFact(own) : '', own.said.noText ? '- Nothing is written on the screen: everything is shown as a picture or said aloud' : '', own.said.noLose ? '- The player cannot lose' : '', own.said.noScore ? '- There is no score' : ''
  ].filter(Boolean);
  return [
    'FACTS', ...top,
    ...(of('you').length || (own.typedRules || []).length || (own.asked || []).length ? ['THE CREATOR SAID OR PICKED (never contradict these)', ...(own.typedRules || []).map((t) => `- Typed about the rules, money and goods (every part of it has to be in the game): ${t}`), ...(own.asked || []).map((x) => `- Answered when asked "${x.question.slice(0, 60).replace(/:/g, '')}" (has to be in the game): ${x.answer}`), ...of('you')] : []),
    ...(of('game').length ? ['KNOWN FROM THE GAME THEY NAMED (true unless their own words say otherwise)', ...of('game')] : []),
    ...(of('guess').length || (own.leftOpen || []).length ? ['ONLY GUESSES (drop any that do not fit their words)', ...of('guess'),
      ...(own.leftOpen || []).map((x) => (x.still ? `- STILL TO DECIDE (they were asked and have not decided. Never answer it anywhere: no rule, number, step, screen or line may take one answer for granted, and none may suggest one. Leave it out, or say "still to decide"): ${x.question}` : `- NOT DECIDED (they were asked and left it open. Suggest an answer where the game needs one, always marked as suggested, never as theirs): ${x.question}`))] : [])
  ].join('\n');
}
