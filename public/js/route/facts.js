/**
 * facts.js - the few facts about a game that the design questions v2 (questions.json) do not hold but the guide needs, and how each
 * later question is worked out from an answer the design already has (2026-12-27, Edward: "make sure that we answer as many of those
 * questions, only pick out the ones that we don't know the answers to").
 *
 * One fact, one answer. Before this file the same thing was asked in up to three places: a kind of game's own question ("How are the
 * fights laid out?"), the Fortnite setup's follow-up ("How are the fights arranged?") and the core question ("How do enemies arrive?")
 * each kept an answer of their own and could disagree. Now the design questions hold the answer, and everything the rules page used to
 * ask is derived from them here (`ruleGuesses`), as a guess the creator can still change.
 *
 * Pure: no DOM, no network. The server reads EXTRA_FACTS to ask the AI (server/describe-answers.mjs); the guide reads the rest.
 */

import { KIND_BY_ID } from './kinds.js';
import { playsRomance } from '../grown-ups.js';

/** Facts the AI also answers. They live beside the v2 answers as route.v2.facts, never in questions.json (the build does not read them). */
export const EXTRA_FACTS = [
  { id: 'age', label: 'Age rating', prompt: 'What age rating suits it?', answers: [['pegi3', 'PEGI 3'], ['pegi7', 'PEGI 7'], ['pegi12', 'PEGI 12'], ['pegi16', 'PEGI 16'], ['pegi18', 'PEGI 18']] },
  { id: 'violence', label: 'Violence', prompt: 'How violent is the fighting?', answers: [['none', 'No fighting'], ['cartoon', 'Cartoon: silly hits, nobody gets hurt'], ['action', 'Action: weapons, no blood'], ['realistic', 'Serious: realistic weapons, some blood'], ['graphic', 'Graphic: blood and gore']] },
  { id: 'teamCount', label: 'Teams', prompt: 'If players are in teams against each other: how many teams?', number: true },
  { id: 'teamSize', label: 'Team size', prompt: 'If players are in teams: how many players in each team?', number: true },
  { id: 'bigMatch', label: 'Big match', prompt: 'Only for 17 or more players in one match: how does the match play out?', answers: [['zone', 'A zone closes in'], ['phases', 'Set phases, each with a new objective'], ['events', 'Timed events'], ['open', 'It just keeps going']] }
];

const list = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
const any = (v, ...ids) => list(v).some((x) => ids.includes(x));

/** The most violent fighting an age rating suits, when nothing else says how violent it is. */
const VIOLENCE_FOR_AGE = { pegi3: 'cartoon', pegi7: 'cartoon', pegi12: 'action', pegi16: 'realistic', pegi18: 'graphic' };
const SCARE_FOR_FEAR = { spooky: 'spooky', standard: 'scary', terrifying: 'intense' };

/** How the fights are arranged (the setup's follow-up), from how they are laid out and how enemies arrive. */
function fightsFor(ans) {
  const boss = any(ans.arrivals, 'bosses');
  const waves = any(ans.arrivals, 'waves', 'endless');
  const laid = list(ans['solo-shooter.fights'])[0];
  /* Arenas inside levels are waves with a way on between them, never one wave after another with no breaks. */
  if (laid === 'arenas') return boss || !any(ans.worldShape, 'arena', 'screen') ? 'f_coopshoot' : 'f_gaunt';
  if (laid === 'corridors' || any(ans.arrivals, 'placed', 'encounters')) return 'f_pve';
  if (waves) return boss ? 'f_coopshoot' : 'f_gaunt';
  return boss ? 'f_boss' : 'f_pve';
}

/** The setup's follow-up question answered from the design: the variant id, or null when the design does not say. */
function arrangeFor(typeId, ans) {
  const made = (...ids) => any(ans.making, ...ids);
  switch (typeId) {
    case 'f_pve': return fightsFor(ans);
    case 'e_dungeon_adv': return any(ans.failure, 'run-over') || any(ans.worldMaking, 'generated', 'shuffled') ? 'e_rogue' : any(ans.activity, 'solve') ? 'e_dungeon_adv' : 'e_crawl';
    case 'e_quest': return any(ans.tasks, 'no') && any(ans.activity, 'collect', 'explore') ? 'e_scav' : 'e_quest';
    case 's_open': return made('craft') || any(ans.activity, 'build') ? 's_craft' : 's_open';
    case 'p_logic': return any(ans['puzzle-adventure.tool'], 'physics') ? 'p_phys' : any(ans['board-puzzle.board'], 'guess') ? 'p_code' : 'p_logic';
    case 'b_deco': return any(ans['build-sandbox.builds'], 'machines') ? 'b_physics' : 'b_deco';
    case 'm_circuit': return any(ans['racing.items'], 'yes') ? 'm_kart' : 'm_circuit';
    case 'm_trial': return any(ans.control, 'vehicle') || any(ans.vehicles, 'yes') ? 'm_vtrial' : 'm_trial';
    case 'm_team': return any(ans['sports.body'], 'cars') ? 'm_arena' : 'm_team';
    case 'q_mini': return any(ans['party.rounds'], 'elimination') || any(ans.failure, 'out') ? 'q_elim' : 'q_mini';
    case 'm_parkour': return any(ans.failure, 'room-restart') || any(ans['feel.platformer.forgiving'], 'strict') ? 'm_prec' : 'm_parkour';
    default: return null;
  }
}

/** What players get for playing, when the setup has no shop: from what they earn points for, find and unlock. */
function earnFor(ans) {
  if (any(ans.growth, 'gear') || any(ans.activity, 'collect') || any(ans.scoring, 'collecting') || any(ans.items, 'pickups')) return 'collect';
  if (any(ans.competitive, 'ranked', 'both')) return 'rank';
  if (list(ans.scoring).some((x) => x !== 'none')) return 'score';
  if (any(ans.carry, 'unlocks') || any(ans.business, 'cosmetics', 'pass')) return 'cosmetic';
  return 'fun';
}
/** The same with money in the game (several may be ticked). */
function spendFor(ans) {
  const out = [];
  if (any(ans.growth, 'levels', 'unlock-moves', 'pick') || any(ans.carry, 'upgrades', 'levels') || any(ans.money, 'build')) out.push('upgrades');
  if (any(ans.growth, 'gear') || any(ans.items, 'slots', 'carry', 'wear')) out.push('gear');
  if (any(ans.carry, 'unlocks', 'base')) out.push('areas');
  return out.length ? out : ['upgrades'];
}

/**
 * A best guess for one question of the rules page (engine.js questions(a)), from the design's own answers: a value, a list for a
 * question with several answers, or undefined when the design says nothing about it (its usual first answer then stands).
 * `ctx` = { answers: the design's effective answers, facts: route.v2.facts, age, typeId, winWanted, respawnsWanted }.
 */
export function ruleGuess(q, ctx) {
  const ans = ctx.answers || {};
  const facts = ctx.facts || {};
  const has = (v) => (q.options || []).some((o) => o.value === v);
  const pick = (...wanted) => wanted.find((v) => v && has(v));
  switch (q.id) {
    case 'arrange': return ctx.typeId === 'f_pve' ? pick(arrangeFor('f_pve', ans)) : pick(ctx.kindArrange, facts.arrange, arrangeFor(ctx.typeId, ans));
    case 'loop_earn': return q.multi ? (() => { const l = spendFor(ans).filter(has); return l.length ? l : undefined; })() : pick(earnFor(ans));
    case 'loop_win': return pick(...(ctx.winWanted || []));
    case 'respawns': return pick(...(ctx.respawnsWanted || []));
    case 'reboot': return any(ans.failure, 'knocked') ? pick('yes') : pick('no');
    case 'loop_rounds': return any(ans.matchStructure, 'rounds') ? pick('target', 'fixed') : any(ans.matchStructure, 'halves', 'show', 'cup') ? pick('fixed') : pick('one');
    case 'loop_rounds_n': return any(ans.matchStructure, 'halves') ? pick('3') : pick('5');
    case 'rounds': return any(ans.matchStructure, 'rounds', 'cup') ? pick('series') : pick('single');
    case 'loop_scare': return pick(SCARE_FOR_FEAR[list(ans['feel.horror-stealth.fear'])[0]], 'tense', 'spooky', 'cosy');
    case 'loop_violence': {
      const order = ['cartoon', 'action', 'realistic', 'graphic'];
      const want = facts.violence && facts.violence !== 'none' ? facts.violence : facts.violence === 'none' ? 'cartoon' : VIOLENCE_FOR_AGE[ctx.age] || 'action';
      for (let i = order.indexOf(want); i >= 0; i -= 1) if (has(order[i])) return order[i];
      return undefined;
    }
    case 'loop_flicker': return pick('none');
    case 'loadout': return any(ans.money, 'round-buy') ? pick('buy', 'fixed') : any(ans.powers, 'yes') && any(ans['team-shooter.between'], 'respawn') ? pick('class', 'fixed') : any(ans.items, 'pickups') ? pick('scavenge', 'fixed') : pick('fixed');
    case 'zone': return facts.bigMatch === 'zone' || any(ans.hazards, 'zone') ? pick('shrinking') : pick('fixed');
    case 'vehicle_type': return any(ans.control, 'vehicle') || any(ans.vehicles, 'yes') ? pick('vehicle') : pick('onfoot');
    case 'boosts': return any(ans.hazards, 'yes') ? pick('hazards', 'boosts') : pick('boosts');
    case 'fuel': return pick('no');
    case 'materials': return pick('limited');
    case 'currency_source': return any(ans.making, 'machines', 'flows') ? pick('idle') : any(ans.activity, 'fight', 'shoot') ? pick('combat') : pick('collect');
    case 'win_condition': return any(ans.win, 'none') ? pick('endless') : any(ans.win, 'timer') ? pick('timelimit') : pick('goal');
    default: return undefined;
  }
}

/* ------------------------------------------------------------------------------------------------ */
/* Answers that cannot both be true                                                                  */
/* ------------------------------------------------------------------------------------------------ */

/** Worlds of more than one place to be. */
export const PLACES = ['scenes', 'branching', 'connected', 'hub', 'open'];
const PVP = ['ffa', 'teams', 'duel', 'asymmetric', 'secret'];

/**
 * Rules every design keeps. Each names what is wrong when `bad` holds and how to put it right: `fix` returns the new answers for the
 * questions it changes. `on` lists the questions that may be changed, least certain first being the caller's job (settleFacts only
 * changes answers that are guesses). The answers are the design's effective ones, defaults included.
 */
/** Who a fight needs when nobody was named: in a game of turns or of cards they stand opposite and take their turn, elsewhere they come at you. */
const foesFor = (a) => ((list(a.time).length === 1 && any(a.time, 'turns')) || any(a.activity, 'cards') || any(a.control, 'pieces') ? 'battles' : 'chase');

/* `battles` on the context: the game was described since "one battle at a time" can be answered (2026-12-31). An older game keeps its answers. */
/** Their own words for enemies that move about in the world. */
const ROAMING = /\b(?:roam|wander|chas|hunt|patrol|prowl)\w*|\b(?:walk|run|move)(?:s|ing)? (?:around|about|after)\b/i;
/** Does this kind of game usually go battle by battle? */
const inBattles = (c) => /(?:^|; *)enemies=[a-z+-]*battles/.test((KIND_BY_ID.get(c.kind) || {}).sheet || '');

export const CONTRADICTIONS = [
  { id: 'solo-shared-world', say: 'A game for one player has no world shared by everyone', on: ['world'], bad: (a, c) => c.solo && any(a.world, 'shared'), fix: () => ({ world: 'save' }) },
  { id: 'solo-server-save', say: 'A game for one player does not need its progress kept on a server', on: ['save'], bad: (a, c) => c.solo && any(a.save, 'server') && !any(a.business, 'gacha', 'energy', 'cosmetics', 'pass'), fix: () => ({ save: 'anytime' }) },
  { id: 'solo-team-win', say: 'A game for one player is not won by the last one or the last team standing', on: ['win'], bad: (a, c) => c.solo && any(a.win, 'last', 'last-team', 'vote', 'sides'), fix: (a) => { const l = list(a.win).filter((x) => !['last', 'last-team', 'vote', 'sides'].includes(x)); return { win: l.length ? l : ['finish'] }; } },
  { id: 'solo-ally', say: 'Nobody is there to pick up a knocked-down player who is alone', on: ['failure'], bad: (a, c) => c.solo && any(a.failure, 'knocked'), fix: () => ({ failure: 'checkpoint' }) },
  { id: 'coop-pvp-win', say: 'Players on the same side do not win by outlasting each other', on: ['win'], bad: (a, c) => !c.solo && any(a.sides, 'coop') && any(a.win, 'last', 'last-team'), fix: (a) => { const l = list(a.win).filter((x) => !['last', 'last-team'].includes(x)); return { win: l.length ? l : ['objectives'] }; } },
  { id: 'versus-story', say: 'Players against each other do not win by finishing a story', on: ['win'], bad: (a, c) => !c.solo && any(a.sides, ...PVP) && list(a.win).length === 1 && any(a.win, 'finish'), fix: (a) => ({ win: any(a.sides, 'teams') ? ['target'] : ['last'] }) },
  { id: 'story-ends', say: 'A story told in order has an end to reach', on: ['win'], bad: (a, c) => Boolean(c.told) && (any(a.story, 'set') || (any(a.story, 'main') && c.usual('win') !== 'none')) && list(a.win).length === 1 && any(a.win, 'none'), fix: () => ({ win: ['finish'] }) },
  { id: 'endless-story', say: 'A game that never ends has no story told from start to finish', on: ['story'], bad: (a) => any(a.story, 'set') && list(a.win).length === 1 && any(a.win, 'none'), fix: () => ({ story: 'some' }) },
  { id: 'one-screen-view', say: 'You go to several places, so it is not all on one screen', on: ['view', 'camera'], bad: (a, c) => any(a.view, 'fixed-screen') && any(a.worldShape, ...PLACES) && Boolean(c.usual) && c.usual('view') !== 'fixed-screen', fix: (a, c) => ({ view: c.usual('view') || 'third-person', camera: c.usual('camera') || 'follow' }) },
  { id: 'one-screen-world', say: 'It is all on one screen', on: ['worldShape'], bad: (a, c) => any(a.view, 'fixed-screen') && any(a.worldShape, ...PLACES) && Boolean(c.usual) && c.usual('view') !== 'fixed-screen', fix: () => ({ worldShape: 'screen' }) },
  { id: 'meet-nobody', say: 'A place to meet other players needs other players', on: [], bad: (a, c) => c.solo && ['shared-world', 'roleplay-town'].includes(c.kind), fix: () => ({}) },
  { id: 'romance-talk', say: 'Romance is talking and choosing', on: ['activity'], adds: true, bad: (a, c) => Boolean(c.romance) && list(a.activity).length < 3 && !any(a.activity, 'talk'), fix: (a) => ({ activity: ['talk', ...list(a.activity)] }) },
  { id: 'none-with-others', say: '"No winning" cannot sit beside a way to win', on: ['win'], bad: (a) => list(a.win).length > 1 && any(a.win, 'none'), fix: (a) => ({ win: list(a.win).filter((x) => x !== 'none') }) },
  { id: 'waves-without', say: 'Beating every wave needs enemies that come in waves', on: ['arrivals', 'enemies'], bad: (a) => any(a.win, 'waves') && !(any(a.arrivals, 'waves', 'endless') && !any(a.enemies, 'none')), fix: (a) => ({ enemies: any(a.enemies, 'none') || !list(a.enemies).length ? [foesFor(a)] : list(a.enemies), arrivals: [...new Set([...list(a.arrivals).filter((x) => x !== 'placed'), 'waves'])] }) },
  { id: 'arena-fights', say: 'Arenas that lock until every wave is beaten need enemies in waves', on: ['arrivals'], bad: (a) => any(a['solo-shooter.fights'], 'arenas') && !any(a.arrivals, 'waves', 'endless'), fix: (a) => ({ arrivals: [...new Set([...list(a.arrivals), 'waves'])] }) },
  { id: 'run-world', say: 'When a failed run starts again, the world does too', on: ['world', 'worldMaking'], bad: (a) => any(a.failure, 'run-over') && any(a.session, 'run') && any(a.world, 'save'), fix: () => ({ world: 'run' }) },
  { id: 'match-world', say: 'A match in an arena starts fresh each time', on: ['world'], bad: (a, c) => !c.solo && any(a.session, 'minutes', 'match') && any(a.worldShape, 'arena', 'screen', 'track', 'lanes') && any(a.world, 'save'), fix: () => ({ world: 'match' }) },
  { id: 'no-money-shop', say: 'A round budget needs rounds', on: ['matchStructure'], bad: (a) => any(a.money, 'round-buy') && a.matchStructure !== undefined && !any(a.matchStructure, 'rounds', 'halves'), fix: () => ({ matchStructure: 'rounds' }) },
  { id: 'turns-hits', say: 'A turn-based fight does not need aim', on: ['hits'], bad: (a) => list(a.time).length === 1 && any(a.time, 'turns') && any(a.hits, 'hitscan', 'projectile', 'frames'), fix: () => ({ hits: 'chance' }) },
  { id: 'cards-play', say: 'Playing cards from a hand means acting with cards', on: ['cards'], bad: (a) => any(a.activity, 'cards') && any(a.cards, 'no'), fix: () => ({ cards: 'yes' }) },
  { id: 'drive', say: 'A game where you control a vehicle has vehicles', on: ['vehicles'], bad: (a) => any(a.control, 'vehicle') && any(a.vehicles, 'no'), fix: () => ({ vehicles: 'yes' }) },
  { id: 'talk', say: 'Talking to people needs people to talk to', on: ['characters'], bad: (a) => any(a.activity, 'talk') && list(a.characters).length === 1 && any(a.characters, 'none') && !(list(a.sides).some((x) => PVP.includes(x) || x === 'social')), fix: () => ({ characters: ['talk'] }) },
  { id: 'fight-nobody', say: 'Fighting alone needs something to fight', on: ['enemies'], bad: (a, c) => c.solo && any(a.activity, 'fight', 'shoot') && list(a.enemies).length === 1 && any(a.enemies, 'none') && !(any(a.activity, 'cards') && !(c.battles && any(a.arrivals, 'encounters'))), fix: (a) => ({ enemies: [foesFor(a)] }) },
  { id: 'turns-chase', say: 'You fight them one battle at a time', on: ['enemies'], mild: true, bad: (a, c) => c.battles && any(a.enemies, 'chase') && !any(a.enemies, 'battles') && !ROAMING.test(c.words || '') && (inBattles(c) || (list(a.time).length === 1 && any(a.time, 'turns') && any(a.control, 'pieces', 'party', 'squad'))), fix: (a) => ({ enemies: [...new Set(list(a.enemies).map((x) => (x === 'chase' ? 'battles' : x)))] }) },
  { id: 'battles-placed', say: 'You meet them one battle at a time', on: ['arrivals'], bad: (a, c) => c.battles && any(a.enemies, 'battles') && !any(a.enemies, 'chase', 'paths', 'senses') && any(a.arrivals, 'placed') && !any(a.arrivals, 'encounters') && !any(a.control, 'squad', 'army'), fix: (a) => ({ arrivals: ['encounters', ...list(a.arrivals).filter((x) => x !== 'placed')] }) },
  { id: 'nothing-kept', say: 'Something that carries over has to be saved', on: ['save'], bad: (a) => any(a.save, 'none') && list(a.carry).some((x) => !['nothing', 'knowledge'].includes(x)), fix: () => ({ save: 'anytime' }) },
  { id: 'gather-deck', say: 'A deck that changes means playing cards', on: ['growth'], bad: (a) => any(a.growth, 'deck') && any(a.cards, 'no') && !any(a.activity, 'cards'), fix: (a) => { const l = list(a.growth).filter((x) => x !== 'deck'); return { growth: l.length ? l : ['none'] }; } }
];

/** The contradictions these answers hold: [{ id, say }]. `solo` says the game is for one player. */
export function contradictionsIn(answers, { solo = false, kind = null, words = '' } = {}) {
  const ctx = contextFor(kind, words, solo);
  return CONTRADICTIONS.filter((c) => c.bad(answers, ctx)).map((c) => ({ id: c.id, say: c.say }));
}

/** Words of a story with somewhere to get to. */
const STORY_WORDS = /\b(story|stories|plot|chapters?|endings?|mystery|quests?)\b/i;
/** What the rules above look at beside the answers: how many play, what is usual for the kind of game, and what the words are about. */
export function contextFor(kindId, words, solo) {
  const sheet = (KIND_BY_ID.get(kindId) || {}).sheet || '';
  const usual = (key) => (sheet.match(new RegExp(`(?:^|; *)${key}=([a-z+-]+)`)) || [])[1] || null;
  const romance = playsRomance(words);
  return { solo, kind: kindId || null, words, usual, romance, told: usual('story') === 'set' || romance || STORY_WORDS.test(words) };
}
