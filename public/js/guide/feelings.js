/**
 * feelings.js - which feelings to suggest on "How should it make you feel?" (2026-12-29, the owner, of a wizard school with romance and mini-games
 * that was offered "Brutal but fair": "this doesn't feel correct for this setup in the slightest. Cosy and unhurried and gentle seem a lot
 * more on the nose").
 *
 * The suggestion comes from what is on "Here's your game": the kind, what you do, whether you can fail, who is against you, romance, the
 * rating, how many play, and the creator's own words. The game type behind the design (setup) only decides between two that are as likely.
 *
 *   - Each feeling adds up points from those reasons, and is suggested from ENOUGH points. The most: three. None is an answer too.
 *   - A harsh one needs a reason of its own: the words, a kind made of fighting or contest, or a game that is hard on you.
 *
 * Pure: no DOM, no network.
 */
import { TONE_MOOD, cuteButScary, wordsMood, worldMood } from '../look-match.js';
import { playsRomance } from '../grown-ups.js';

const COSY = 'cosy-and-unhurried', GENTLE = 'gentle-you-can-t-really-lose', FRIENDS = 'better-with-friends', WONDER = 'full-of-wonder', QUIET = 'quiet-and-curious', STEADY = 'steady-and-satisfying';
const HERO = 'feel-like-a-hero', BRUTAL = 'brutal-but-fair', PUNISHING = 'punishing-and-proud-of-it', SWEATY = 'sweaty-and-competitive', FAST = 'so-fast-you-barely-think', CHAOS = 'chaotic-nobody-s-in-control';
const SILLY = 'loud-and-stupid', DRY = 'dry-and-deadpan', GRAND = 'grand-and-serious', TENSE = 'tense-then-sudden', CREEP = 'slow-and-creeping', CUTE = 'cute-on-the-surface', WEIRD = 'weird-played-straight';

/** The feelings each kind of game usually leaves, the likeliest first. */
export const KIND_FEELINGS = {
  'solo-shooter': [HERO, FAST, TENSE], 'coop-shooter': [FRIENDS, HERO, CHAOS], 'team-shooter': [SWEATY, TENSE, BRUTAL], 'hero-shooter': [HERO, SWEATY, FRIENDS], 'arena-ffa': [FAST, SWEATY], 'war-shooter': [CHAOS, GRAND, FRIENDS],
  'battle-royale': [TENSE, SWEATY, FRIENDS], 'extraction-shooter': [TENSE, BRUTAL], 'looter-shooter': [HERO, STEADY, FRIENDS], 'vehicle-combat': [CHAOS, FAST], 'arcade-shooter': [FAST, CHAOS, BRUTAL], heist: [FRIENDS, TENSE, HERO],
  'action-adventure': [HERO, WONDER], 'open-world-action': [HERO, CHAOS], soulslike: [BRUTAL, PUNISHING, GRAND], 'character-action': [HERO, FAST], 'monster-hunting': [HERO, GRAND, FRIENDS], 'action-roguelike': [BRUTAL, FAST],
  'survivors-like': [CHAOS, STEADY], 'beat-em-up': [HERO, SILLY, FRIENDS], stealth: [TENSE, QUIET], fighting: [SWEATY, BRUTAL], 'platform-fighter': [CHAOS, SWEATY, FRIENDS],
  'open-world-rpg': [WONDER, HERO, GRAND], 'zelda-like': [WONDER, HERO, QUIET], 'party-crpg': [GRAND, HERO], jrpg: [GRAND, WONDER, HERO], 'monster-collector': [WONDER, STEADY, GENTLE], 'tactics-rpg': [GRAND, HERO], 'arpg-loot': [STEADY, HERO],
  mmorpg: [FRIENDS, WONDER, HERO], 'hero-collector': [STEADY, HERO], 'dungeon-crawler': [TENSE, HERO, BRUTAL], 'classic-roguelike': [BRUTAL, QUIET],
  platformer: [WONDER, FAST], 'platformer-3d': [WONDER, GENTLE], metroidvania: [QUIET, WONDER, TENSE], obby: [SILLY, CHAOS, FRIENDS], 'endless-runner': [FAST, SILLY], 'puzzle-platformer': [QUIET, WONDER],
  match3: [STEADY, GENTLE, COSY], 'falling-block': [STEADY, FAST], 'logic-puzzle': [QUIET, COSY, STEADY], 'word-game': [QUIET, COSY, STEADY], 'physics-puzzle': [QUIET, SILLY], 'puzzle-adventure': [QUIET, WONDER], 'puzzle-room': [QUIET, TENSE],
  'story-adventure': [QUIET, WONDER, GRAND], 'story-rpg': [GRAND, QUIET], 'visual-novel': [QUIET, GENTLE, COSY], detective: [QUIET, DRY],
  'horror-stealth': [CREEP, TENSE], 'coop-horror': [TENSE, FRIENDS, CREEP], 'asym-horror': [TENSE, CREEP], 'horror-escape': [TENSE, CREEP],
  'survival-craft': [STEADY, WONDER, TENSE], 'build-sandbox': [COSY, WONDER, GENTLE], 'physics-sandbox': [SILLY, CHAOS], automation: [STEADY, QUIET],
  'life-sim': [COSY, GENTLE, STEADY], 'household-sim': [COSY, SILLY, GENTLE], 'job-sim': [STEADY, COSY], 'vehicle-sim': [STEADY, QUIET], 'space-sim': [WONDER, QUIET, GRAND], 'pet-sim': [COSY, GENTLE], 'raising-sim': [STEADY, COSY],
  'cozy-decorate': [COSY, GENTLE, STEADY], fishing: [COSY, QUIET, GENTLE],
  management: [STEADY, QUIET], 'ugc-tycoon': [STEADY, FRIENDS], 'grind-simulator': [STEADY, SILLY], 'city-builder': [STEADY, COSY], 'colony-sim': [STEADY, TENSE], 'cooking-rush': [FAST, STEADY, CHAOS], 'idle-clicker': [STEADY, COSY],
  'sports-manager': [STEADY, GRAND],
  rts: [GRAND, SWEATY], moba: [SWEATY, HERO], 'four-x': [GRAND, STEADY], 'grand-strategy': [GRAND, STEADY], 'tower-defence': [STEADY, TENSE], 'auto-battler': [STEADY, SWEATY], 'mobile-4x': [GRAND, STEADY],
  'card-game': [STEADY, SWEATY, QUIET], deckbuilder: [STEADY, BRUTAL], 'board-games': [FRIENDS, QUIET, COSY], casino: [SILLY, STEADY],
  sports: [SWEATY, HERO, FRIENDS], 'arcade-sports': [SILLY, FAST, FRIENDS], 'target-sports': [COSY, STEADY], 'skate-extreme': [FAST, HERO], racing: [FAST, SWEATY], 'open-world-racing': [FAST, WONDER], 'kart-racing': [CHAOS, SILLY, FRIENDS],
  party: [SILLY, FRIENDS, CHAOS], 'elimination-show': [SILLY, CHAOS], 'social-deduction': [TENSE, FRIENDS], 'party-trivia': [SILLY, FRIENDS], 'coop-chaos': [CHAOS, FRIENDS, SILLY], 'prop-hunt': [SILLY, TENSE, FRIENDS], 'physics-party': [SILLY, CHAOS, FRIENDS],
  'shared-world': [FRIENDS, COSY, SILLY], 'roleplay-town': [FRIENDS, COSY, SILLY], rhythm: [FAST, STEADY],
  'hyper-casual': [FAST, SILLY], 'io-arena': [CHAOS, SWEATY], merge: [STEADY, COSY], 'location-ar': [WONDER, FRIENDS], 'maze-arcade': [FAST, SILLY], 'paddle-pinball': [FAST, STEADY]
};

/** What the creator's own words say about it. Not a tone they typed by name: look-direction.js reads those. */
const WORDS = [
  [/\b(sill(y|iest)|funny|hilarious|daft|wacky|goofy|jokes?|comedy|stupid|ridiculous|slapstick)\b/i, [SILLY]],
  [/\b(cos(y|ie\w*)|coz(y|ie\w*)|relax\w*|chill|calm|peaceful|wholesome|laid[- ]back|unhurried|slow[- ]paced|unwind)\b/i, [COSY, GENTLE]],
  [/\b(gentle|no (fail\w*|pressure|stress)|can'?t (lose|fail|die)|for (my |the )?(little|small|young) (kids?|ones?)|toddlers?)\b/i, [GENTLE, COSY]],
  [/\b(scary|creepy|horror|terrif\w*|haunt\w*|dread|nightmares?)\b/i, [CREEP, TENSE]],
  [/\b(tense|suspense\w*|jump ?scares?|on edge|nerve\w*)\b/i, [TENSE]],
  [/\b(magic\w*|wizard\w*|witch\w*|enchant\w*|dreamy|wonder\w*|discover\w*|fairy ?tales?)\b/i, [WONDER]],
  [/\b(myster(y|ies|ious)|secrets?|clues?|quiet|curious)\b/i, [QUIET]],
  [/\b(epic|legend\w*|empires?|kingdoms?|ancient|tragic|serious)\b/i, [GRAND]],
  [/\b(super ?hero\w*|heroic|save the (world|day|city|kingdom))\b/i, [HERO]],
  [/\b(chaos|chaotic|mayhem|carnage|everything goes wrong)\b/i, [CHAOS]],
  [/\b(fast([- ]paced)?|high speed|frantic|adrenaline|quick reactions?)\b/i, [FAST]],
  [/\b(surreal|weird|bizarre|absurd)\b/i, [WEIRD]],
  [/\b(with (my |your |some )?(friends|mates|family)|co-?op|together)\b/i, [FRIENDS]]
];
/** Sad or grim, in their own words, or a real war: nothing light belongs in it unless they ask for it. */
const HEAVY = /\b(sad|serious|grim|bleak|tragic|tragedy|harrowing|sombre|mourning|grief|ww ?(1|2|i|ii)|world war|trench(es)?|(?:in|of|,) ?19(1[4-8]|39|4[0-5])|the wounded)\b/i;
const NOT_IN_HEAVY = new Set([COSY, GENTLE, SILLY, CHAOS, WONDER, STEADY, FRIENDS]);
/** Played for real, or against the cold: not a place of wonder. */
const REAL = /\b(realistic|gritty|true to life|the cold|freezing|frozen|starv\w*)\b/i;
const HARD = /(?<!\b(?:not|never|isn'?t|too|nothing) (?:too |very |that )?)\b(hard|hard ?core|difficult|brutal\w*|punishing|unforgiving|challenging|tough|souls-?like|dark souls|perma-?death|rage)\b/i;
const SOFT = /\b(gentle|calm|relax\w*|cos(y|ie\w*)|peaceful|slow[- ]paced|unhurried)\b|\b(nobody|no ?one) (loses|fails|dies)\b|\b(can'?t|cannot) (lose|fail)\b/i;
const CONTEST = /(?<!\b(?:not|non|isn'?t)[- ])\b(competitive|ranked|e-?sports?|tournaments?|leader ?boards?|sweaty|pvp|1v1|tryhards?)\b/i;
const PVP = ['ffa', 'teams', 'duel', 'asymmetric'];
const HARSH = new Set([BRUTAL, PUNISHING, SWEATY]);
/** Kinds hard or fought enough that a harsh feeling needs no more said. */
const HARD_KINDS = new Set(['soulslike', 'classic-roguelike', 'action-roguelike', 'extraction-shooter', 'arcade-shooter', 'dungeon-crawler', 'deckbuilder', 'fighting', 'team-shooter']);

const ENOUGH = 2;
const MOST = 3;
const list = (v) => (v === undefined || v === null ? [] : [].concat(v));

/**
 * Up to three feelings, the likeliest first. `game`: { kind, answers (what the design comes to), solo, desc, words, age, setting, themes, said (a tone
 * their words name outright), hinted (one they only hint at), usual (the game type's own) }. `choices`: the ids the page offers.
 */
export function feelingsFor(game, choices) {
  const { kind = null, answers: a = {}, solo = false, desc = '', words = '', age = null, setting = null, themes = [], said = null, hinted = null, usual = null } = game;
  const has = (key, ...ids) => list(a[key]).some((x) => ids.includes(x));
  const points = new Map();
  const add = (n, ...ids) => { for (const id of ids) points.set(id, (points.get(id) || 0) + n); };
  (KIND_FEELINGS[kind] || []).forEach((id, i) => add([4, 3, 2][i], id));

  const fights = has('activity', 'fight', 'shoot') || has('enemies', 'chase', 'battles', 'director', 'senses');
  const romance = playsRomance(desc);
  if (romance) { add(6, COSY); add(4, GENTLE); }
  if (!fights && has('failure', 'none') && !has('sides', ...PVP)) add(1, COSY, GENTLE);
  if (!fights && has('win', 'none')) add(1, COSY);
  if (has('activity', 'minigames')) add(1, SILLY, FRIENDS);
  if (has('activity', 'explore')) add(1, WONDER, QUIET);
  if (has('activity', 'manage', 'build')) add(1, STEADY);
  if (has('activity', 'survive', 'sneak') && fights) add(1, TENSE);
  if (!solo && has('sides', 'coop', 'social')) add(1, FRIENDS);
  for (const [say, ids] of WORDS) if (say.test(desc)) ids.forEach((id, i) => add(i ? 1.5 : 2, id));
  /* "Guitar Hero, but gentle", "nobody loses": then the kind's own hurry and contest are not what they are after. */
  const soft = SOFT.test(desc) && !HARD.test(desc) && !/\bfast|frantic|chaos/i.test(desc);
  if (soft) add(3, GENTLE, COSY);
  const hard = HARD.test(desc), contest = CONTEST.test(desc);
  const heavy = HEAVY.test(desc);
  if (heavy) { add(5, GRAND); if (fights || has('win', 'waves')) add(2, TENSE); }
  if (REAL.test(desc)) add(2, TENSE);
  if (hard) add(3, BRUTAL, PUNISHING);
  if (contest) add(3, SWEATY);

  /* Where it is set, once that is known. */
  const mood = wordsMood(desc);
  const world = worldMood({ setting, themes }) ?? (mood ? mood * 1.5 : null);
  if (world !== null && world <= -1) add(2, TENSE);
  if (world !== null && world >= 1) { add(1.5, COSY); if (!solo) add(1, FRIENDS); }

  /* A scary game that looks cute is neither cosy nor plain scary. */
  const both = cuteButScary(desc, words);
  if (both) add(9, CUTE);
  if (said) add(8, said);
  if (hinted) add(2, hinted);

  const young = age !== null && age <= 7;
  const allowed = (id) => {
    if (!choices.has(id)) return false;
    if (young && (TONE_MOOD[id] || 0) < 0) return false;
    if (world !== null && Math.abs((TONE_MOOD[id] || 0) - world) > 2 && id !== said) return false;
    if (id === said) return true;
    if (id === FRIENDS && solo) return false;
    if (soft && (id === FAST || HARSH.has(id))) return false;
    if (heavy && NOT_IN_HEAVY.has(id) && !WORDS.some(([say, ids]) => ids[0] === id && say.test(desc))) return false;
    if (id === WONDER && REAL.test(desc)) return false;
    if (romance && id === GRAND && !heavy) return false;
    if (both && (id === COSY || id === GENTLE)) return false;
    if (HARSH.has(id) && romance && !fights) return false;
    if (id === SWEATY) return contest || (!solo && (KIND_FEELINGS[kind] || []).includes(SWEATY) && has('sides', ...PVP) && !/\b(casual|relax\w*|cos(y|ie)|silly|for kids)\b/i.test(desc));
    if (HARSH.has(id)) return hard || (HARD_KINDS.has(kind) && (fights || has('sides', ...PVP) || has('failure', 'run-over')));
    return true;
  };
  const out = [...points].filter(([id, n]) => n >= ENOUGH && allowed(id))
    .sort((x, y) => y[1] - x[1] || Number(y[0] === usual) - Number(x[0] === usual)).map(([id]) => id).slice(0, MOST);
  /* A gentle game in a grim place still gets a suggestion. */
  if (!out.length && young && choices.has(WONDER)) out.push(WONDER);
  return out;
}
