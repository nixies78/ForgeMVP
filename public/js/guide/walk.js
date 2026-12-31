/**
 * walk.js - the design walk after "Here's your game" (2026-12-27, Edward): the age rating, the feeling, the world and the character, one thing to a
 * page. The rating and the feeling are deliberate choices, so they are always asked, even when Forge has a good guess. The feeling is never
 * picked for the creator; the rating starts on 12 so its page is never blank, and Next is what chooses it (2026-12-28). The document comes
 * after the last page.
 *
 * The world (2026-12-28, Edward: "have AI fill this out ... without asking them a whole bunch of questions") is three boxes, then one page of what
 * the AI made of them, each answer a click away from its own page (EDITS), with pictures of the style. See world-words.js.
 *
 * The colours are the creator's own choice, on a page after that: Forge's suggestion leads the list, never picked, with the lettering beside it
 * and four mock-ups that follow (mock-screens.js). Then the character, with four ideas to click and six sketches. A first-person player never
 * sees their own, so that page is left out.
 *
 * Then the everyday enemies (Edward: "what's going to be more important is what the bog standard enemies are ... the simple robots that they're
 * going to destroy on the levels"): up to three, each with a job, and a sheet that shows them as one family. Whether there are any comes from
 * the gameplay answers and the words (foeOf); one plain question is asked only when neither can tell. A boss is a small link, with the page the
 * main enemy used to have. A race keeps its rival, and a game with romance, or in first person without enemies, shows the group players see the most (crowd.js), and then anyone special (people.js).
 *
 * What is kept, on state.design.walk (saved with the game):
 *   age, feel      the creator picked it here (the values are the route's own `age` and the design's `tone`)
 *   hints, hintsKey   the feelings Forge suggested, and the game they were made for, so the marks stay put after a pick
 *   carried, carriedPlay   what the opening page already said about the place and about who you are, put in the first two boxes
 *   scene          the suggestions under those boxes, and which are in them (scene.js)
 *   world          the boxes were passed, filled in or not
 *   read           the reading of them: { key, ai: 'ok' | 'off' | 'failed' | 'none', said, place, setting, ranked }
 *   took           answers accepted by going on, not picked: { setting, theme }
 *   match          the pictures on show: { key, ids, ranked, seen }
 *   picks          the pictures they said yes to: "030,018"
 *   colours        the palettes on show: { key, ids }, so the list stays put after a pick
 *   hero, foe      the character, and the boss or rival, in their words (heroFrom, foeFrom: what the reading put there); foeRole says which
 *   fight          'yes' or 'no': their answer to "Are there enemies to fight?", when it was asked
 *   mobs           the everyday enemies picked: [{ title, text, does, job }]; mobOwn the ones in their own words (mobFrom: from the reading)
 *   mobAuto        { ids }: the kinds Forge picked itself the first time the page opened ([] when it was not sure). Its being there means never again
 *   mobSkip        "Skip the enemies" was pressed; boss: a boss was added
 *   crowd...       who players see the most, when it is not enemies, and how they all dress (crowd.js)
 *   people         "Anyone special?": who you can romance or meet the most (people.js): [{ title, text, look, nature }]; peopleOwn, peopleFrom, peopleSkip, peopleIdeas, peopleSketch as above
 *   how            the last questions, three at most: how the special idea works and what is still missing, and the answers (../idea-how.js)
 *   seen           the player's own character is seen in a dating game after all
 *   passed         { hero, foe }: that page was left with no words, so nothing is drawn; foeSkip: "Skip" was pressed
 *   ideas, foeIdeas, mobIdeas    the four boxes: { key, list, seen, own, why, toned }; own is what they had written before they clicked one, toned what was softened (real-history.js)
 *   sketch, foeSketch  { words, pics: [small JPEGs], names, pick, original }: one sheet cut up, and the one they chose
 *   mobSketch      the same with info: [{ name, does, job, of }] for the pictures and kept: up to three of { src, name, does, job, of }
 * On state.sketches (not saved): { on, count }, whether this copy of Forge can draw the character (server/character-sketch.mjs).
 *
 * Pure but for the actions, which take what they need from app.js.
 */

import { archOf, isFirm, kindOf, sourceOf, unguess, v2Resolve } from '../route/v2-route.js';
import { viewIn } from '../route/said-about.js';
import { RATING_GUESS, ratingOf } from '../age-rating.js';
import { isRealBrand, typeDefaults } from '../design-record.js';
import { MAX_THEMES, setWorldSetting, settingById, suggestedThemes, themeById, themeList, worldOf } from '../world-lists.js';
import { MAX_CAST, MAX_PLAY, MAX_WHERE, NOBODY, applyWorld, readWorldWords, releaseWorld } from '../world-words.js';
import { familyOfStyle, lookEntry, stylesIn } from '../design-looks.js';
import { OPEN_SETTING, OWN_SETTING } from '../gdd-library.js';
import { bothBoxes } from '../two-boxes.js';
import { letteringById, rankLettering } from '../lettering.js';
import { mockGame } from '../mock-screens.js';
import { paletteGuess, rankPalettes, toneFamilyOf } from '../style/palette-logic.js';
import { kitIdOf, placedRecord, uiKitGuess } from '../style/style.js';
import { cleanToned, historyOf } from '../real-history.js';
import { lookActions } from './look-walk.js';
import { SCENE_BOXES, SCENE_FIELD, keepScene, placeKey, romanceIn, ownWords, pickScene, pickTitle, pickedIn, dropOld, sceneKey, sceneOf, setLook, staleBoxes, titleNames, titlesIn, ownLook } from './scene.js';
import { askAgain } from './ask-again.js';
import { crowdGuess } from './crowd.js';
import { feelingsFor } from './feelings.js';
import { MAX_SURE, foesFor, foesSure, kindNamed, notPictured } from '../look/foes.js';
import { MAX_PEOPLE, meetsOf } from './people.js';
import { bodyIn, castIn, castKey, keepRead, onlyThese, readFor } from '../cast-list.js';
import { genderId, genderOf, heroOf, isGroup, storyOf } from '../who-plays.js';
import { lookContext, lookPicks, matchLooks, moodClashes, wordsMood, worldMood, TONE_MOOD, lookPicById, cuteButScary } from '../look-match.js';

import { playsRomance } from '../grown-ups.js';
import { MAX_IDEA_OWN, MAX_LAST_QUESTIONS, answerText, askKey, askWords, ideaAnswered, lastOld } from '../idea-how.js';
import { ownFactsText, ownGame } from '../own-game.js';
import { drawnFrom, lookGiven, nudgesFor, worldPicAsked, worldPicBody, worldPicFor, worldPicNow, worldPicOld } from './world-pic.js';
import { briefAnswer, briefOf, briefSource, briefText, chosenLook, putLookBrief, putNearest } from '../look-brief.js';
import { putArtText } from '../art-style.js';
import { lookForWriters } from '../look-words.js';

export const MAX_PICKS = 3;
/** How many pictures a page of the look step shows. */
export const SHOWN = 6;
export const MAX_HERO = 400;
export const MAX_MOBS = 4;
export { MAX_PEOPLE };

export const walkOf = (state) => {
  const d = state.design;
  if (!d.walk || typeof d.walk !== 'object') d.walk = {};
  return d.walk;
};

/* ------------------------------- which pages ------------------------------- */

/** Nobody to look at: what the player controls is not a person, or not one person. */
const NO_BODY = new Set(['army', 'vehicle', 'team-switch', 'dynasty', 'manager', 'pieces']);
/** A driver, a host or a dancer is seen in these all the same. */
const SEEN_ANYWAY = new Set(['kart-racing', 'party', 'rhythm', 'fighting']);
/** Kinds that usually have no character, whatever the usual view: unless the words, or the game they name, have one. */
const USUALLY_NOBODY = new Set(['match3', 'falling-block', 'logic-puzzle', 'word-game', 'physics-puzzle', 'merge', 'idle-clicker', 'paddle-pinball', 'card-game', 'deckbuilder', 'board-games', 'casino']);

/** "Who do you play as?" was answered with somebody. */
const saysWho = (design) => { const t = String((design || {}).playText || '').trim(); return Boolean(t) && !NOBODY.test(t); };

/**
 * Can the player see a character of their own? Not in first person or VR, and not in a game with no character (a puzzle, a city from
 * above). Where the answers do not say, the camera on the plan decides.
 */
export function hasHero(arch, design) {
  const a = design && design.route;
  const camera = (design && design.camera) || null;
  /* They said so on the page of who you can romance: many dating games show the player too. */
  if (((design || {}).walk || {}).seen) return heroOf(design) !== 'none';
  if (arch && a && a.v2) {
    const asked = v2Resolve(arch, a).asked;
    const of = (key) => ((asked.find((x) => x.key === key) || {}).chosen || [])[0] || null;
    const view = of('view');
    const control = of('control');
    if (view === 'first-person' || view === 'vr') return false;
    /* No character ("Here's your game"), whatever is written elsewhere. */
    if (heroOf(design) === 'none') return false;
    /* They said who they play as: then there is somebody, whatever is usual. */
    if (saysWho(design)) return true;
    const kind = (kindOf(a) || {}).id;
    if (kind && SEEN_ANYWAY.has(kind)) return true;
    if (control && NO_BODY.has(control)) return false;
    if (view === 'fixed-screen') return false;
    if (view) return true;
  }
  return camera !== 'first-person' && camera !== 'no-character';
}

/** Computer characters who are against the player. The rest (townsfolk, units of your own) are nobody's enemy. */
const HOSTILE = new Set(['chase', 'battles', 'paths', 'senses', 'director', 'rivals']);
const HOSTILE_WORDS = /\b(enem(y|ies)|villains?|evil|rivals?|monsters?|hunt(s|ed|ing|ers?)?|chas(e|es|ing)|attack(s|ed|ing)?|invaders?|bandits?|zombies?|demons?|ghosts?|boss(es)?|guards?|killers?|thie(f|ves))\b/i;
const FRIENDLY_WORDS = /\b(friends?|friendly|famil(y|ies)|couple|villagers?|neighbou?rs?|shop ?keepers?|customers?|guests?|helpers?|pets?|mother|father|mum|dad|grand\w+|team ?mates?|kind|gentle)\b/i;

/** What they wrote about others being against them: not "no enemies", and not who the player is ("you are a ghost"). */
const aboutOthers = (text) => String(text || '')
  /* "The enemy is the cold and the choices": nothing to fight. "A hawk that is not evil, only hungry" is no villain. */
  .replace(/\b(?:the |your |our )?(?:only |real |main |true )*enem(?:y|ies) (?:is|are|was) (?:only |just )?(?:the |your |its |a )?(?:cold|weather|winter|clock|time|hunger|dark(?:ness)?|gravity|sea|snow|storm|water|heat|choices?|yourself|boredom|loneliness|distance|traffic|budget|bills?|rent)\b/gi, ' ')
  .replace(/\b(?:not|isn'?t|aren'?t|never|no) (?:really |very |an? |at all )?(?:evil|villains?|scary)\b/gi, ' ')
  .replace(/\b(no|without|not any|never any|zero)\s+(\w+\s+){0,2}?(?=enem|villain|rival|monster|zombie|boss|ghost|demon|bandit|guard)\w+/gi, ' ')
  .replace(/\b(you are|you're|you play( as)?|play as|playing as|(the|our) hero is|i am|i'm)\s+(an?|the|one of the)?\s*[^.,;!?]*/gi, (m) => m.replace(/^(\S+\s+){1,3}?(an?|the)\s+(\S+\s*){1,3}/i, ' '));
const against = (text) => HOSTILE_WORDS.test(aboutOthers(text));

/** Kinds where fighting is not the point: enemies only when the words, or the creator's own answer, say so. Stardew has a mine; a farm does not. */
const CALM = new Set([...[...USUALLY_NOBODY].filter((id) => id !== 'card-game' && id !== 'deckbuilder'), 'life-sim', 'household-sim', 'job-sim', 'vehicle-sim', 'pet-sim', 'raising-sim', 'cozy-decorate', 'fishing', 'management', 'ugc-tycoon', 'city-builder', 'cooking-rush', 'sports-manager',
  'visual-novel', 'detective', 'puzzle-room', 'rhythm', 'party-trivia', 'skate-extreme', 'target-sports']);
/** Kinds that come with enemies or without, so a guess of "none" there is not an answer. */
const EITHER = new Set(['platformer', 'platformer-3d', 'obby', 'endless-runner', 'puzzle-platformer', 'maze-arcade', 'build-sandbox', 'physics-sandbox', 'survival-craft', 'story-adventure', 'story-rpg', 'action-adventure',
  'open-world-action', 'open-world-rpg', 'zelda-like', 'metroidvania', 'puzzle-adventure', 'space-sim', 'automation', 'colony-sim', 'grind-simulator', 'coop-chaos']);
/** Of those, the ones where even a guess of enemies is only a guess. */
const LOOSE = new Set(['build-sandbox', 'physics-sandbox', 'story-adventure', 'space-sim', 'automation', 'puzzle-adventure', 'puzzle-platformer', 'obby', 'grind-simulator', 'coop-chaos']);
const NO_FIGHT = /\b(no|without|not any|never any|zero)\s+(\w+\s+){0,2}?(enem(y|ies)|monsters?|fight(s|ing)?|combat|bad guys|violence)\b|\bnothing to fight\b|\bnon-?violent\b/i;
const TENSE = /\b(es?x?[sc]cap\w*|surviv\w*|danger\w*|fight\w*|battle\w*|war|rebel\w*|traps?|trapped|destroy\w*|shoot\w*|defeat\w*|slay\w*|scary|horror)\b/i;

/** "Nothing scary, can't lose" is the opposite of tense, not a reason to ask about enemies. */
const NOT_TENSE = new RegExp(`\\b(?:no|not|nothing|never|without|zero|isn'?t|aren'?t|don'?t|doesn'?t|won'?t)\\s+(?:[a-z']+\\s+){0,3}?${TENSE.source}(?:\\s*(?:,|\\bor\\b|\\bnor\\b|\\band\\b)\\s*(?:no\\s+)?${TENSE.source})*`, 'gi');
/** Kinds in which the ones against you are other players: the guards of a hide and seek are nobody's computer enemies. */
const FIGHTERS = new Set(['fighting', 'platform-fighter', 'auto-battler']);
const BETWEEN_PLAYERS = new Set(['prop-hunt', 'social-deduction', 'asym-horror', 'io-arena', 'elimination-show', 'sports', 'arcade-sports']);

/** Is a real war or a real hate group in what they wrote? Then the page and the document carry one line from Epic's own rules. */
export function realHistory(design) {
  const d = design || {};
  const w = d.walk || {};
  return historyOf(d.worldText, d.playText, d.desc, d.castText, w.hero, w.foe, ...(w.peopleSkip ? [] : [w.peopleOwn]), ...(w.mobSkip ? [] : [w.mobOwn, ...(w.mobs || []).map((x) => x.text)]));
}

/**
 * Who else gets a page: { role, instead } or null. 'enemy' is the everyday enemies, 'ask' that nobody can tell whether there are any, 'rival' the
 * one you race, 'other' whoever a first-person player meets. `instead` is a game seen through the character's own eyes, where these pages stand
 * in for the player's character.
 */
export function foeOf(arch, design) {
  const a = design && design.route;
  const cast = String((design || {}).castText || '').trim();
  const walk = (design || {}).walk || {};
  let ids = [];
  let kind = null;
  let how = null;
  let own = (design && design.camera) === 'first-person';
  if (arch && a && a.v2) {
    const r = v2Resolve(arch, a);
    const of = (key) => { const q = r.asked.find((x) => x.key === key); return (q && q.chosen) || []; };
    ids = of('enemies');
    how = sourceOf(a, 'enemies');
    kind = (kindOf(a) || {}).id || null;
    const view = of('view')[0];
    if (view) own = view === 'first-person' || view === 'vr';
  }
  const hostile = ids.filter((id) => HOSTILE.has(id));
  const others = cast || ids.includes('townsfolk') || (a && a.band && a.band !== 'solo');
  const none = own && others ? { role: 'other', instead: true } : null;
  const yes = { role: 'enemy', instead: own };
  /* "Add them" on a game Forge took to have nobody to fight. */
  if (walk.addFoes) return yes;
  if (hostile.length && hostile.every((id) => id === 'rivals')) return { role: 'rival', instead: own };
  /* One against one: whoever stands opposite is a rival, not a crowd of enemies. */
  if (FIGHTERS.has(kind) && how !== 'you') return { role: 'rival', instead: own };
  if (walk.fight) return walk.fight === 'yes' ? yes : none;
  const theirs = how === 'you' || how === 'said';
  /* Somebody they picked or wrote on the page of enemies is not taken out from under them. */
  const kept = !walk.mobSkip && ((walk.mobs || []).some((x) => !x.auto) || (String(walk.mobOwn || '').trim() && walk.mobOwn !== walk.mobFrom));
  /* "Metal Gear, but no combat": said, so it counts for more than what such a game usually has. Whoever they picked before stays. */
  if (how !== 'you' && !kept && NO_FIGHT.test([design.playsLike, (a || {}).playsLike, design.desc].filter(Boolean).join('. '))) return none;
  /* "No enemies" on the page of answers: nobody asks again what they fight. */
  if (how === 'you' && !hostile.length) return none;
  if (hostile.length && theirs) return yes;
  const play = String((design || {}).playText || '').trim();
  const said = [(design || {}).worldText, play && `You are ${play}`, (design || {}).desc];
  if (NO_FIGHT.test(said.join('. '))) return none;
  if (BETWEEN_PLAYERS.has(kind) && !hostile.length) return none;
  /* A pet monster, a ghost for a neighbour: in a calm kind of game a creature is not an enemy for being one. It takes a word of being against somebody. */
  const tame = CALM.has(kind) && !hostile.length && how !== 'unsure' && !TENSE.test(said.join('. ').replace(NOT_TENSE, ' ')) && ![...said, cast].some((t) => /\b(?:enem(?:y|ies)|villains?|evil|hunt(?:s|ed|ing|ers?)?|chas(?:e|es|ing)|attack\w*|invaders?|bandits?|zombies?|bosses|killers?|thie(?:f|ves)|fight\w*)\b/i.test(aboutOthers(t)));
  if (tame && !kept) return none;
  const read = readFor(walk, cast);
  if (read ? read.some((x) => x.side === 'foe') : HOSTILE_WORDS.test(cast) && !FRIENDLY_WORDS.test(cast)) return yes;
  if (said.some(against)) return yes;
  /* A game like theirs has nobody to fight, and their words name nobody either. */
  if (!hostile.length && how === 'game' && ids.length && !HOSTILE_WORDS.test(aboutOthers(cast)) && !TENSE.test(said.join('. ').replace(NOT_TENSE, ' '))) return none;
  if (!kind || (ids.length && !hostile.length && theirs)) return hostile.length ? yes : none;
  const tense = TENSE.test(said.join('. ').replace(NOT_TENSE, ' '));
  if (CALM.has(kind)) return tense ? { role: 'ask', instead: own } : none;
  /* Romance in a kind of game that usually has fights ("Hades crossed with a dating game"): their words are about people, so it is asked. */
  if (hostile.length && how !== 'game' && !tense && romanceIn(design)) return { role: 'ask', instead: own };
  if (hostile.length) return how === 'unsure' || (LOOSE.has(kind) && how !== 'game' && !tense) ? { role: 'ask', instead: own } : yes;
  return EITHER.has(kind) ? { role: 'ask', instead: own } : none;
}

/** "Women" says nothing about any of them. */
const ANYBODY = /^(wom[ae]n|girls?|m[ae]n|boys?|lad(y|ies)|guys?|people|persons?|characters?|females?|males?|adults?|friends?|others?|npcs?|suspects?|witness(es)?|customers?|guests?|patients?|passengers?|survivors?|villagers?|strangers?|romances?|romanceable|love|interests?|partners?|dates?|various|many|several|different)$/i;

/** The games named in the opening box. The place and the story are never taken from them, but how round, bright or grim their characters are is. */
const likeOf = (design) => String((design.route || {}).playsLike || design.playsLike || '').trim().slice(0, 200);

export const MIN_HERO = 3;
/** The characters a page can be about, and where each keeps its things on state.design.walk. */
export const CAST = {
  hero: { words: 'hero', from: 'heroFrom', ideas: 'ideas', sketch: 'sketch', page: 'hero', draw: 'sketch' },
  foe: { words: 'foe', from: 'foeFrom', ideas: 'foeIdeas', sketch: 'foeSketch', page: 'foe', draw: 'foe-sketch' },
  mobs: { words: 'mobOwn', from: 'mobFrom', ideas: 'mobIdeas', sketch: 'mobSketch', page: 'mobs', draw: 'mobs-sketch' },
  people: { words: 'peopleOwn', from: 'peopleFrom', ideas: 'peopleIdeas', sketch: 'peopleSketch', page: 'people', draw: 'people-sketch' },
  crowd: { words: 'crowdOwn', from: 'crowdFrom', ideas: 'crowdIdeas', sketch: 'crowdSketch', page: 'crowd', draw: 'crowd-sketch' }
};

/* ------------------------------- the everyday enemies ------------------------------- */

const own3 = (w) => String((w || {}).mobOwn || '').trim();
/**
 * The enemies chosen, at most four: [{ title, text, does, job, own }]. Their own words are one of them, unless a picked idea says the same, or
 * they are only what the reading found ("evil robots") and something was picked.
 */
export function mobTypes(walk) {
  const w = walk || {};
  /* What Forge picked itself does not push out the others they wrote about: only their own pick does. */
  const kept = ((w.mobAuto || {}).ids || []).length > 0;
  return chosenOf(w, w.mobs, own3(w), kept ? null : w.mobFrom, MAX_MOBS, (x) => x.side !== 'friend', kept);
}
/** Is there room for this one? Their own words count, but not twice for one that says the same. */
export const mobFits = (walk, idea) => { const mobs = [...((walk || {}).mobs || []), idea]; return mobs.length <= MAX_MOBS && mobTypes({ ...walk, mobs }).some((x) => x.text === idea.text) && mobs.every((m) => mobTypes({ ...walk, mobs }).some((x) => x.text === m.text)); };
/** The people chosen, at most four, by the same rule: [{ title, text: who they are, look, nature, own }]. */
export const peopleTypes = (walk) => { const w = walk || {}; return chosenOf(w, w.people, String(w.peopleOwn || '').trim(), w.peopleFrom, MAX_PEOPLE, () => true); };
function chosenOf(walk, list, text, from, max, keep, short = false) {
  const picks = (Array.isArray(list) ? list : []).slice(0, max);
  const mine = contentWords(text);
  const covered = picks.some((p) => { const has = new Set(contentWords(`${p.title} ${p.text} ${p.does || p.look || ''}`)); return mine.filter((x) => has.has(x)).length >= mine.length * 0.6; });
  const counts = text.length >= MIN_HERO && (!picks.length || (!covered && (short || mine.length >= 3) && text !== String(from || '').trim()));
  if (!counts) return picks;
  /* Several in one sentence are several: each has a name, words and drawings of its own. One that a picked idea already is does not come twice. */
  const read = castIn(walk, text);
  const fits = read.filter(keep);
  const several = (fits.length ? fits : read).filter((x) => !picks.some((p) => { const has = new Set(contentWords(`${p.title} ${p.text}`)); const own = contentWords(x.name || x.text); return own.length > 0 && own.filter((y) => has.has(y)).length >= own.length * 0.5; }));
  const one = (x) => ({ title: x.name, text: x.text, does: '', job: null, own: true, ...(x.body ? { body: x.body } : {}) });
  const alone = read.length === 1 ? { title: '', text, does: '', job: null, own: true, ...(read[0].body ? { body: read[0].body } : {}) } : null;
  return [...(alone ? [alone] : several.map(one)), ...picks].slice(0, max);
}
/** Two names for the same one: "Baron crab" and "Baron Crab". */
const sameName = (a, b) => { const x = contentWords(a), y = new Set(contentWords(b)); return x.length > 0 && y.size > 0 && x.filter((w) => y.has(w)).length >= Math.min(x.length, y.size) * 0.6; };
/** Which of the ones on the page a kept sketch shows: the one it was drawn for, unless its name says it is another. */
export const drawnFor = (types, name, of) => { const own = types.find((t) => of && t.key === of); if (own && (!own.name || sameName(own.name, name))) return own; return types.find((t) => t.name && t !== own && sameName(t.name, name)) || own || null; };
/** The sketches of people they kept, each under who it is: one person may be drawn twice. */
function withPics(types, kept, make, fill) {
  for (const k of kept) {
    const own = drawnFor(types, k.name, k.of);
    if (own) { own.pics.push(k.src); if (!own.name) own.name = k.name || ''; fill(own, k); } else types.push(make(k));
  }
  return types.map(({ key, ...t }) => t);
}
const mobKey = (list) => JSON.stringify(list.map((x) => `${x.title}: ${x.text}`));

/** The several of a page with more than one on it. */
export const typesOf = (walk, who) => (who === 'people' ? peopleTypes(walk) : mobTypes(walk));
export const castChanged = (walk, who) => { const s = (walk || {})[CAST[who].sketch]; return Boolean((s || {}).pics) && s.words !== mobKey(typesOf(walk, who)); };

/** A main enemy from before the everyday ones took its page stays, as the boss: written, drawn or gone past, not only filled in by the reading. */
export function hasBoss(walk) {
  const w = walk || {};
  if (w.foeSkip || (w.foeRole === 'other' && w.boss === undefined)) return false;
  if (w.boss !== undefined) return Boolean(w.boss);
  return Boolean(String(w.foe || '').trim()) && (w.foe !== w.foeFrom || Boolean(w.foeSketch) || Object.hasOwn(w.passed || {}, 'foe'));
}

/**
 * For the document: every enemy in the game with what it looks like and does. No sketches: the enemies come from an asset pack (2026-12-31, the owner),
 * and the document shows the ready-made picture of a `kind`. Sketches kept in an older game stay in its walk.mobSketch and are not shown.
 */
export function mobsOf(state) {
  const w = (state.design || {}).walk || {};
  if (w.mobSkip || w.fight === 'no') return [];
  return mobTypes(w).map((x) => ({ name: x.title, look: x.text, does: x.does || '', job: x.job || null, ...(x.kind ? { kind: x.kind } : {}) }));
}

/** Do they fight one battle at a time, with nobody walking around in it? */
export function battlesIn(arch, design) {
  const a = design && design.route;
  if (!arch || !a || !a.v2) return false;
  const q = v2Resolve(arch, a).asked.find((x) => x.key === 'enemies');
  return Boolean(q && (q.chosen || []).includes('battles'));
}

/** For the document: each person, who they are, how they look and their sketches. */
export function peopleOf(state) {
  const w = (state.design || {}).walk || {};
  if (w.peopleSkip) return [];
  const all = peopleTypes(w).map((x) => ({ name: x.title, nature: x.nature || '', who: x.text, look: x.look || '', pics: [], key: `${x.title}: ${x.text}` }));
  return withPics(all, (w.peopleSketch || {}).kept || [], (k) => ({ name: k.name || '', nature: '', who: '', look: k.look || '', pics: [k.src] }), () => {});
}
/** What the page of people asks, or null when this game has no such page (people.js). */
export const meets = (arch, design) => { const w = (design || {}).walk || {}; return meetsOf(design, Boolean(w.special || (w.people || []).length || String(w.peopleOwn || '').trim() || (w.foeRole === 'other' && String(w.foe || '').trim()))); };
/** Who players see the most when it is not enemies: { who, by: 'you' | 'guess' }, or null when this game has no such page (crowd.js). */
export function crowdOf(arch, design) {
  const d = design || {};
  const w = d.walk || {};
  const love = romanceIn(d);
  const foe = foeOf(arch, d);
  if (!love && foe && (foe.role === 'enemy' || foe.role === 'ask')) return null;
  if (w.crowdBy === 'you' && String(w.crowdWho || '').trim()) return { who: w.crowdWho.trim(), by: 'you' };
  const a = d.route;
  const view = arch && a && a.v2 ? ((v2Resolve(arch, a).asked.find((x) => x.key === 'view') || {}).chosen || [])[0] : null;
  const eyes = view ? view === 'first-person' || view === 'vr' : d.camera === 'first-person';
  const guess = crowdGuess(d, { nobody: heroOf(d) === 'none', kind: arch && a && a.v2 ? (kindOf(a) || {}).id : null, love, eyes, party: Boolean(eyes && a && a.band && a.band !== 'solo') });
  if (!guess) return null;
  /* What the AI made of it, while the words are the ones it read. */
  return { who: w.crowdBy === 'guess' && w.crowdWho && w.crowdFor === guess ? w.crowdWho : guess, by: 'guess', guess };
}
const crowdDress = (w) => { const p = (w || {}).crowdPick; const own = String((w || {}).crowdOwn || '').trim(); return [p ? `${p.title}: ${p.text}` : '', own].filter(Boolean).join('. '); };
/** For the document: { who, dress, varies, pics }, or null. */
export function crowdShown(state) {
  const w = (state.design || {}).walk || {};
  if (w.crowdSkip || !w.crowdWho) return null;
  const s = w.crowdSketch || {};
  return { who: w.crowdWho, dress: crowdDress(w), varies: (w.crowdPick || {}).varies || '', pics: s.pics && s.keep !== false ? s.pics : [] };
}
/** The people met one by one dress like the group they belong to. */
const dressed = (state) => { const c = crowdShown(state); return c && c.dress ? { crowd: c.who, dress: c.dress } : {}; };
export const crowdChanged = (state) => { const w = state.design.walk || {}; return Boolean((w.crowdSketch || {}).pics) && w.crowdSketch.words !== crowdKey(w); };
const crowdKey = (w) => JSON.stringify([w.crowdWho || '', crowdDress(w)]);

const wordsOf = (state, who = 'hero') => (who === 'crowd' ? crowdDress(state.design.walk) : who === 'mobs' || who === 'people' ? typesOf(state.design.walk, who).map((x) => x.title || x.text).join('. ') : String((state.design.walk || {})[CAST[who].words] || '').trim());
/** Is there somebody to draw, and may this copy of Forge draw? A sheet already drawn is always shown. */
export const canSketch = (state, who = 'hero') => wordsOf(state, who).length >= MIN_HERO && Boolean((state.sketches && state.sketches.on) || (state.design.walk[CAST[who].sketch] || {}).pics);
/** The page count is honest from the start: the drawing page counts while the page before it can still be filled in. */
const drawsNext = (state, who) => {
  const w = state.design.walk || {};
  if ((who === 'foe' && w.foeSkip) || (who === 'people' && w.peopleSkip) || (who === 'crowd' && w.crowdSkip)) return false;
  return canSketch(state, who) || Boolean(state.sketches && state.sketches.on && !(w.passed || {})[who]);
};
/** The sketch they picked, for the document. */
export const heroPicOf = (state) => (((state.design || {}).walk || {}).sketch || {}).pick || null;
/** The picture of their own place, for the document. */
export const worldPicOf = (state, record) => worldPicFor(state.design, record);
export const foePicOf = (state) => { const w = (state.design || {}).walk || {}; return w.foeSkip ? null : (w.foeSketch || {}).pick || null; };

/** The page of last questions is only there when there are any; one that is open stays open. */
export function ideaPage(state) {
  const how = (state.design.walk || {}).how;
  return state.walkStep === 'idea' || Boolean(how && how.list && how.list.length);
}
/** Is it settled what is asked? Then the document can be written; before that, an answer would only have it written again. */
export function lastSettled(state) {
  const how = (state.design.walk || {}).how;
  return isRealBrand(state.brandKey) || Boolean(!state.ideaAsking && how && (!(how.list || []).length || how.passed));
}

/** The walk's pages for this design, in order. */
export function walkSteps(data, state) {
  const arch = archOf(data);
  const real = isRealBrand(state.brandKey);
  const steps = ['age', 'feel'];
  /* A real brand brings its own world and look. */
  if (!real) steps.push('world', 'found', 'colour');
  if (hasHero(arch, state.design)) {
    steps.push('hero');
    if (drawsNext(state, 'hero')) steps.push('sketch');
  }
  const foe = foeOf(arch, state.design);
  const w = state.design.walk || {};
  const met = meets(arch, state.design);
  const crowd = crowdOf(arch, state.design);
  const people = () => { if (crowd) { steps.push('crowd'); if (drawsNext(state, 'crowd')) steps.push('crowd-sketch'); } if (!met) return; steps.push('people'); if (drawsNext(state, 'people')) steps.push('people-sketch'); };
  const love = romanceIn(state.design);
  if (love) people();
  if (foe && (foe.role === 'ask' || (w.fight && foe.role !== 'rival'))) steps.push('fight');
  if (!foe && w.fight) steps.push('fight');
  /* After the question about enemies, because "No" there is what brings these people in. */
  if (!love) people();
  if (foe && foe.role === 'enemy') {
    steps.push('mobs');
  }
  if (foe && (foe.role === 'rival' || (foe.role === 'enemy' && hasBoss(w)))) {
    steps.push('foe');
    if (drawsNext(state, 'foe')) steps.push('foe-sketch');
  }
  if (!real) steps.push('menus');
  /* Once they know what they made: what it is called (skippable), and its logo. Every one of 20 test documents said "Untitled game". */
  steps.push('name');
  if (!real) steps.push('logo');
  /* The very end: everything is written and picked, so only now can anybody say what is missing. Mostly nothing is, and then there is no page. */
  if (!real && ideaPage(state)) steps.push('idea');
  return steps;
}
/** Every page in the order they can come, so the bar at the top only ever goes on: pages that come and go do not move the others. */
export const ORDER = ['age', 'feel', 'world', 'found', 'colour', 'hero', 'sketch', 'crowd', 'crowd-sketch', 'people', 'people-sketch', 'fight', 'mobs', 'foe', 'foe-sketch', 'menus', 'name', 'logo', 'idea'];
export const MAX_NAME_WHY = 300;
/** What the names are made from. */
export function titleBody(state, record, own) {
  const d = state.design, w = walkOf(state), rating = ratingOf((d.route || {}).age);
  return { desc: d.desc || '', like: likeOf(d), kind: (own || {}).kind || '', world: d.worldText || d.settingText || '', play: w.hero || d.playText || '', cast: d.castText || '',
    foes: [...(w.mobSkip ? [] : (w.mobs || []).map((x) => x.title)), w.mobSkip ? '' : w.mobOwn, w.foeSkip ? '' : w.foe].filter(Boolean).join(', '),
    feel: [String((record || {}).tone || '').replace(/-/g, ' '), d.feelText || ''].filter(Boolean).join('. '), look: d.lookText || '', rules: ((own || {}).typedRules || []).join('. '), age: rating ? rating.age : 12 };
}
export const walkShare = (step) => Math.max(0, ORDER.indexOf(walkMain(step))) / ORDER.length;

/** One answer of "Here's your world", opened on a page of its own. It counts as that page: Back and Done both go there. */
export const EDITS = ['edit-setting', 'edit-subject', 'edit-cast', 'edit-artStyle', 'edit-light', 'edit-fog', 'edit-finish', 'edit-characters', 'edit-art'];
export const walkMain = (step) => (String(step).startsWith('edit-') ? 'found' : step);
/** Games saved before 28 December stand on one of these. */
const OLD_STEPS = { place: 'world', look: 'world', match: 'found', 'edit-palette': 'colour' };

const MUST = {
  age: (state) => Boolean(walkOf(state).age && ratingOf((state.design.route || {}).age)),
  feel: (state) => Boolean(walkOf(state).feel && state.design.tone),
  fight: (state) => Boolean(walkOf(state).fight),
  world: (state) => Boolean(walkOf(state).world || (state.design.confirmed || {}).setting),
  colour: (state) => Boolean(state.design.palette && (state.design.confirmed || {}).palette)
};

/** The page on screen: the one in the address, but never past a choice that has not been made. */
export function walkStepOf(data, state) {
  const steps = walkSteps(data, state);
  let want = OLD_STEPS[state.walkStep] || state.walkStep;
  /* Whoever a first-person player meets had the enemy's page until 29 December. */
  if ((want === 'foe' || want === 'foe-sketch') && !steps.includes(want) && (steps.includes('people') || steps.includes('crowd'))) want = steps.includes('people') ? 'people' : 'crowd';
  if ((want === 'people' || want === 'people-sketch') && !steps.includes(want)) want = steps.includes('people') ? 'people' : steps[steps.length - 1];
  if ((want === 'crowd' || want === 'crowd-sketch') && !steps.includes(want)) want = steps.includes('crowd') ? 'crowd' : steps[steps.length - 1];
  /* The main enemy's page is the everyday enemies' now, and back from a page that is gone is the one before it. */
  if ((want === 'foe' || want === 'foe-sketch') && !steps.includes(want)) want = steps.includes('mobs') ? 'mobs' : steps[steps.length - 1];
  /* A game saved on the enemies' sketches, a page until 31 December, opens on the enemies. */
  if ((want === 'mobs' || want === 'mobs-sketch') && !steps.includes(want)) want = steps.includes('mobs') ? 'mobs' : steps[steps.length - 1];
  const at = Math.max(0, steps.indexOf(walkMain(want)));
  for (let i = 0; i < at; i += 1) if (MUST[steps[i]] && !MUST[steps[i]](state)) return steps[i];
  return EDITS.includes(want) && steps[at] === 'found' && walkOf(state).read ? want : steps[at];
}

export const walkReady = (state, step) => (MUST[step] ? MUST[step](state) : true);

/* ------------------------------- the colours and the lettering ------------------------------- */

export const COLOURS_SHOWN = 8;

/**
 * What the Colours page shows: { first: Forge's suggestion, ids: the palettes to start with, every: all of them, kit, pairs: the lettering best
 * first, record: with a place the pictures know, game: the HUD and results of this kind of game }.
 */
export function colourChoices(lib, state, record) {
  const w = walkOf(state);
  const d = state.design;
  const placed = placedRecord(lib, record);
  const all = lib.looks.palettes;
  const real = (id) => Boolean(id && all[id] && all[id].colors);
  const kit = kitIdOf(lib, placed.menus) || uiKitGuess(lib, placed);
  const key = JSON.stringify([placed.tone, placed.setting, placed.artStyle, String(placed.lookText || '').trim(), (w.read || {}).key || null, (d.lookHints || {}).palette || null]);
  if (!w.colours || w.colours.key !== key) {
    const rank = rankPalettes(lib, placed);
    const hint = (d.lookHints || {}).palette;
    const first = real(hint) ? hint : real(paletteGuess(lib, placed)) ? paletteGuess(lib, placed) : rank.best;
    w.colours = { key, first, ids: [...new Set([first, ...rank.suggested, ...rank.themed.map((x) => x.id)])].slice(0, COLOURS_SHOWN) };
  }
  const { first } = w.colours;
  const mine = (d.confirmed || {}).palette && real(d.palette) ? d.palette : null;
  const ids = mine && !w.colours.ids.includes(mine) ? [first, mine, ...w.colours.ids.filter((id) => id !== first)].slice(0, COLOURS_SHOWN) : w.colours.ids;
  const pack = (kindOf((d.route || {}).v2 ? d.route : null) || {}).pack || ((d.route || {}).v2 || {}).pack || null;
  const age = ratingOf((d.route || {}).age);
  const pairs = rankLettering({ kit, artStyle: placed.artStyle, family: toneFamilyOf(lib, placed.tone), setting: d.worldSetting || null, pack, age: age ? age.age : null });
  return { first, ids, every: Object.values(all).filter((p) => p.colors).map((p) => p.id), kit, usualKit: uiKitGuess(lib, { ...placed, menus: null }), pairs, record: placed, game: mockGame(pack), pieces: ['match3', 'merge'].includes(((kindOf(state.design.route) || {}).id)) };
}

/* ------------------------------- the four ideas ------------------------------- */

const SMALL_WORDS = new Set('a an and the of in on at to with for from his her its their he she it they is are was be has have wears wearing carries carrying very who that this as by or but my your i you like some one two'.split(' '));
export const contentWords = (text) => [...new Set((String(text || '').toLowerCase().match(/[\p{L}\p{N}']+/gu) || []).filter((x) => x.length > 1 && !SMALL_WORDS.has(x)))];
/** Is this text one of the ideas, or one with a few words changed? Then the boxes stay as they are. */
export function fromIdea(text, ideas) {
  const now = new Set(contentWords(text));
  return ((ideas || {}).list || []).find((x) => { const w = contentWords(x.text); return w.length && w.filter((y) => now.has(y)).length / w.length >= 0.6; }) || null;
}

/* ------------------------------- suggestions ------------------------------- */

/** The rating the page stands on: the one the creator chose, here or on the route's own page, else the one marked "Suggested", so the page never says two things. */
export function ageShown(state) {
  const route = (state.design || {}).route || {};
  const theirs = walkOf(state).age || sourceOf(route, 'age') === 'you';
  return (theirs && ratingOf(route.age) || ratingOf(suggestedAge(state.design || {})) || ratingOf(RATING_GUESS)).id;
}

const FOR_ADULTS = /\b(for|aimed at) (the )?(grown[ -]?ups?|adults?)\b|\badults? only\b|\bmature (audience|players|rating)\b/i;
const FOR_LITTLE = /\b(for|with) (my |the |our |your |little |young |small |whole )*(kids?|children|family|toddlers?)\b|\b[2-6] ?-?year ?-?olds?\b/i;
const FOR_CHILDREN = /\b(kids?|child(ren)?|all ages|whole family|for (the |my )?family)\b/i;
/** The age they wrote down for who plays it: "for ages 10 and up", "14+", "aged 4 to 7", "teenagers". Somebody in the game who is sixteen is not that. */
export function ageWritten(text) {
  const t = String(text || '');
  const m = [
    /\b(?:for|to|aimed at|suitable for|meant for|audience:?)\s+(?:[a-z]+\s+){0,3}?age[sd]?\s+(?:of\s+)?(\d{1,2})\b/i,
    /\bage[sd]?:?\s+(\d{1,2})\s*(?:\+|and (?:up|over|older)|or (?:over|older)|to \d|[-–]\s?\d)/i,
    /\bfor\s+(?:[a-z]+\s+){0,2}?(\d{1,2})(?:\s?(?:to|[-–])\s?\d{1,2})?[\s-]?years?[\s-]?olds?\b/i,
    /\b(\d{1,2})\s(?:and|or) (?:over|older|above)\b/i,
    /\b(?:rated|pegi)\s+(\d{1,2})\b/i,
    /(?:^|[\s(])(\d{1,2})\s?\+(?!\s*(?:players?|minutes?|mins|hours?|levels?|friends?|people|rounds?|points?|\d))(?=[\s.,;)]|$)/
  ].reduce((got, re) => got || re.exec(t), null);
  const n = m ? Number(m[1]) : /\b(?:for|aimed at)\s+(?:young |older )?(?:teens|teenagers)\b/i.test(t) ? 13 : 0;
  return n >= 2 && n <= 21 ? n : 0;
}
/** The nearest of the ratings to a written age: 10 is 12, 8 is 7, and halfway is the lower one. */
const ratingFor = (n) => `pegi${[3, 7, 12, 16, 18].reduce((best, x) => (Math.abs(x - n) < Math.abs(best - n) ? x : best), 3)}`;
/** The rating Forge would pick: marked "Suggested", never chosen for the creator. */
export function suggestedAge(design) {
  const text = [(design.route || {}).playsLike || design.playsLike, design.desc].filter(Boolean).join('. ');
  const wrote = ageWritten(design.desc);
  if (wrote) return ratingFor(wrote);
  const fact = ratingOf((((design.route || {}).v2 || {}).facts || {}).age);
  /* "A dating game for grown ups" was suggested a 3: the words say who it is for, and romance is not for the youngest. */
  const least = FOR_ADULTS.test(text) && !FOR_CHILDREN.test(text) ? 16 : playsRomance(text) ? 12 : 0;
  if (fact) return fact.age >= least ? fact.id : `pegi${least}`;
  if (least > 12) return `pegi${least}`;
  if (!least && FOR_LITTLE.test(text) && !/\b(zombies?|demons?|horror|scary|killers?|gor[ey]\w*|blood\w*)\b/i.test(text.replace(NOT_TENSE, ' '))) return 'pegi3';
  /* The world comes two pages later, so at first only the description can say it is a frightening one. */
  const grim = themeList(design.themes).some((id) => ['zombies-outbreak', 'killers-and-creature-horror', 'demons-and-occult'].includes(id));
  return grim || /\b(zombies?|demons?|horror|serial killers?|slasher|gory|gore)\b/i.test(design.desc || '') ? 'pegi16' : RATING_GUESS;
}

/** Up to three feelings that suit the game on "Here's your game" (feelings.js); none when nothing speaks for any. */
export function suggestedTones(lib, state, choices) {
  const d = state.design;
  const a = d.route || {};
  const ctx = lookContext(d);
  return feelingsFor({
    kind: (kindOf(a) || {}).id || null, answers: (a.v2 || {}).answers || {}, solo: a.band === 'solo',
    desc: [d.playsLike || a.playsLike, ctx.desc].filter(Boolean).join('. '), words: ctx.words, age: ctx.age, setting: ctx.setting, themes: ctx.themes, said: (d.fromDesc || {}).tone === 'said' ? d.tone : null, hinted: (d.fromDesc || {}).tone === 'guess' ? d.tone : null,
    usual: (typeDefaults(lib, state.gameTypeKey) || {}).tone
  }, choices);
}
/** What the suggestions were made from: the marks stay put after a pick, and are made again when the game itself has changed. */
export const hintsKey = (state) => { const d = state.design, a = d.route || {}, v = (a.v2 || {}).answers || {}; return JSON.stringify([2, (kindOf(a) || {}).id || null, a.band || null, a.age || null, d.playsLike || a.playsLike || '', d.desc || '', v.activity, v.sides, v.failure, v.win, v.enemies]); };

/* ------------------------------- the place and the subject ------------------------------- */

/** Places to start from when nothing points at one (world-lists.json ids), one from each group. */
const USUAL_SETTINGS = ['modern-city', 'medieval-fantasy', 'wilderness', 'spaceship-and-station', 'cartoon-mascot-world', 'gothic-mansion'];
/** How many of each the page shows before "See every place". */
export const PLACES_SHOWN = 6;

/**
 * The places and subjects to show first: { places: [ids], themes: [ids], hinted: Set of the ids the reading put forward }. The rest are a
 * click away.
 */
export function placeChoices(lib, state, record) {
  const w = worldOf(lib);
  if (!w) return { places: [], themes: [], hinted: new Set() };
  const read = walkOf(state).read || {};
  const ideas = (read.settings || []).filter((id) => w.settings[id]).slice(0, 3);
  const places = [...ideas];
  const mine = state.design.worldSetting;
  if (mine && !places.includes(mine)) places.unshift(mine);
  for (const id of USUAL_SETTINGS) if (places.length < PLACES_SHOWN && !places.includes(id)) places.push(id);
  /* The rating picked two pages back rules out the grown-up ones. */
  const rec = { ...record, themes: '', ageBand: (state.design.route || {}).age || record.ageBand };
  const likely = suggestedThemes(lib, rec, read.themes || []);
  const themes = [...likely];
  for (const id of themeList(state.design.themes)) if (w.themes[id] && !themes.includes(id)) themes.push(id);
  return { places, themes, hinted: new Set([...ideas, ...(read.themes || []).filter((id) => likely.includes(id))]) };
}

/* ------------------------------- the boxes and what was made of them ------------------------------- */

/** What the reading was made from: while none of it changed, nobody is asked again. */
/** Clicking through a few titles asks once, for the last of them. */
const LOOK_PAUSE_MS = 1500;
/** A title may be typed too: asked for once the typing has stopped. */
const LOOK_TYPED_MS = 2500;
export const readKey = (design) => JSON.stringify([design.worldText, design.lookText, design.desc, ...(String(design.playText || '').trim() ? [design.playText] : [])].map((x) => String(x || '').trim()));
export const needsReading = (state) => (walkOf(state).read || {}).key !== readKey(state.design);

/* The colours have a page of their own, after this one. */
const LOOK_ANSWERS = [['light', 'Light and mood'], ['fog', 'Fog'], ['finish', 'Finish'], ['characters', 'Kind of characters']];

/** The place in words, for the kind of place that is picked: what they put right themselves, else the reader's words for it, else its name. */
export function placeSaid(lib, state) {
  const d = state.design, w = walkOf(state), read = w.read || {}, s = settingById(lib, d.worldSetting);
  if (!s) return '';
  const mine = w.placeMine && w.placeMine.id === s.id ? String(w.placeMine.text || '').trim() : '';
  if (mine) return mine;
  const picked = (d.confirmed || {}).setting && !(w.took || {}).setting;
  return read.place && read.setting === s.id && !picked ? read.place : s.label;
}

/**
 * The answers on "Here's your world": { main: tiles, more: the rest }. Each is { key, label, answer, note, source: 'you' | 'said' | 'guess', edit,
 * icon: { kind, id } }. `record` has the look as it stands. A place nobody knows is not a tile: the page asks it.
 */
export function worldAnswers(lib, state, record) {
  const d = state.design;
  const w = walkOf(state);
  const read = w.read || {};
  const said = read.said || {};
  const took = w.took || {};
  const c = d.confirmed || {};
  const main = [];
  const more = [];
  const from = (field, own) => (c[field] && !took[field] ? 'you' : own ? 'said' : 'guess');
  const s = settingById(lib, d.worldSetting);
  if (s) main.push({ key: 'setting', label: 'Where it is set', answer: placeSaid(lib, state), note: placeSaid(lib, state) !== s.label ? s.label : null, source: from('setting', said.setting), edit: 'edit-setting', icon: { kind: 'world', id: s.icon } });
  else if (d.setting) main.push({ key: 'setting', label: 'Where it is set', answer: d.setting === OWN_SETTING && d.settingText ? d.settingText : (lib.setting[d.setting] || {}).label || 'Not sure yet', source: 'you', edit: 'edit-setting', icon: null });
  const themes = themeList(d.themes).map((id) => themeById(lib, id)).filter(Boolean);
  if (themes.length) main.push({ key: 'subject', label: 'What it is about', answer: themes.map((t) => t.label).join(', '), source: from('theme', said.themes), edit: 'edit-subject', icon: { kind: 'world', id: themes[0].icon } });
  else more.push({ key: 'subject', label: 'What it is about', answer: 'Not said', source: null, edit: 'edit-subject' });
  const hero = String(w.hero || '').trim();
  const cast = String(d.castText || '').trim();
  const kind = lookEntry(lib, 'characters', record.characters);
  const people = { key: 'cast', label: 'Characters', answer: [hero ? `You: ${hero}` : '', cast].filter(Boolean).join('. ') || 'Not said', source: hero || cast ? ((hero && hero !== w.heroFrom) || (cast && cast !== d.castFrom) ? 'you' : 'said') : null, edit: 'edit-cast', icon: { kind: 'look', prefix: 'c', id: kind && kind.id !== 'none' ? kind.id : 'match-style' } };
  if (hero || cast) main.push(people); else more.push(people);
  const look = (field, label) => {
    const e = lookEntry(lib, field, record[field]);
    if (!e) return null;
    /* A look the view cannot show is swapped for its nearest, so it is not what they said any more. */
    const same = (d.lookHints || {})[field] === record[field];
    /* How the title they named really looks, in its own words ("Cold blue moonlight"), not the nearest thing on our list ("Lamps only"). */
    const mine = Boolean(d.artText);
    const lead = (d.fromDesc || {})[field] === 'said' && !mine ? null : briefAnswer(record, field);
    if (lead && lead.label) return { key: field, label, answer: lead.label, note: briefSource(briefOf(record)).replace(/^the way/, mine ? 'the way' : 'how'), line: lead.line, source: mine ? 'you' : 'guess', edit: `edit-${field}`,
      /* The little scene of one of our own styles would show another look altogether: the flat drawing of the finish stands in. */
      icon: field === 'artStyle' ? { kind: 'finish', id: record.finish || 'clean' } : { kind: field, id: e.id } };
    return { key: field, label, answer: e.label, line: e.line, source: from(field, same && (d.fromDesc || {})[field] === 'said'), edit: `edit-${field}`, icon: { kind: field, id: e.id } };
  };
  const style = look('artStyle', 'Art style');
  if (style) main.push(style);
  for (const [field, label] of LOOK_ANSWERS) { const x = look(field, label); if (x) (field === 'light' ? main : more).push(x); }
  const refs = (Array.isArray(d.refs) ? d.refs : []).filter((r) => r.from === 'world' && r.name).map((r) => r.name);
  if (refs.length) more.push({ key: 'refs', label: 'Looks like', answer: refs.join(', '), source: 'said', edit: 'world' });
  return { main, more, askPlace: !s && !d.setting };
}

/* ------------------------------- the pictures ------------------------------- */

/** What the pictures were matched to: when none of it changed, coming back shows the same ones and asks nobody again. */
export function matchKey(record) {
  const c = lookContext(record);
  return JSON.stringify([c.words.trim(), c.desc, c.setting, c.themes, c.tone, c.age]);
}

/** With no words for the look, only pictures that go with the answers above them: their place, their subject or their art style, and never the opposite feeling. */
export function fitsAnswers(look, ctx, record) {
  if (ctx.tone && Math.abs((TONE_MOOD[ctx.tone] || 0) - look.mood) > 2) return false;
  if (!ctx.setting && !ctx.themes.length) return true;
  return look.settings.includes(ctx.setting) || ctx.themes.some((t) => look.themes.includes(t)) || look.style === record.artStyle;
}

/**
 * The pictures to show: the ones already picked, then the best not seen yet. `ranked` is the AI's order, when it gave one. With words for
 * the look, the first page holds only pictures that fit them, so it can be fewer than SHOWN; "Show different ones" (`seen`) goes wider.
 */
export function picturesToShow(lib, record, { ranked = [], picks = [], seen = [] } = {}) {
  const ctx = { ...lookContext(record), styles: record.worldStyle ? [record.worldStyle] : [] };
  const keep = picks.filter((id) => lookPicById(lib, id));
  const only = ctx.words.trim() ? null : (look) => fitsAnswers(look, ctx, record);
  let next = matchLooks(lib, ctx, { limit: SHOWN - keep.length, skip: [...new Set([...keep, ...seen])], ai: ranked, wider: seen.length > 0, only });
  /* All of them seen: round again. */
  if (seen.length && !next.length) next = matchLooks(lib, ctx, { limit: SHOWN - keep.length, skip: keep, ai: ranked, wider: true, only });
  return [...keep, ...next.map((x) => x.look.id)];
}

/**
 * A pick makes the look the creator's own; with none, Forge's guess is a guess again. Only when they had said nothing about the look: a stock
 * picture never changes a look they gave (2026-12-29), and the style of an older game with picks stays as it was.
 */
export function settlePicks(design, lib) {
  if (lookGiven(design)) return;
  const first = lookPicks(lib, (design.walk || {}).picks)[0];
  const c = { ...(design.confirmed || {}) };
  if (first) {
    design.artStyle = first.style;
    design.artFamily = (lib.looks.styles[first.style] || {}).family || design.artFamily;
    design.worldStyle = null;
    Object.assign(c, { artStyle: true, artFamily: true, lookPick: true });
  } else if ((design.walk || {}).pickedLook) for (const f of ['artStyle', 'artFamily', 'lookPick']) delete c[f];
  design.walk.pickedLook = Boolean(first);
  design.confirmed = c;
}

/** Pictures the rating no longer allows are let go. */
function dropTooOld(design, lib) {
  const w = design.walk;
  const age = ratingOf((design.route || {}).age);
  const keep = lookPicks(lib, w.picks).filter((x) => !age || x.age <= age.age).map((x) => x.id);
  if (keep.join() !== String(w.picks || '')) { w.picks = keep.join(); settlePicks(design, lib); }
}

/** The pictures for what is known now. The AI's order leads while it still answers the same question. */
export function freshPictures(lib, state, record) {
  const w = walkOf(state);
  const read = w.read || {};
  const ranked = (read.ranked || []).length && (String(record.lookText || '').trim() || (record.worldSetting || null) === (read.setting || null)) ? read.ranked : [];
  const picks = lookPicks(lib, w.picks).map((x) => x.id);
  const ids = picturesToShow(lib, record, { ranked, picks });
  /* Anything else to show? Then "Show different ones" is worth having. */
  const more = picturesToShow(lib, record, { ranked, picks, seen: ids }).some((id) => !ids.includes(id));
  return { key: matchKey(record), ids, ranked, seen: ids, more };
}

/** An answer, or null when it takes longer than `ms`. */
function within(ms, promise) {
  let timer = null;
  return Promise.race([promise, new Promise((resolve) => { timer = setTimeout(() => resolve(null), ms); })]).finally(() => clearTimeout(timer));
}

/** How long the page of last questions waits for them before it goes on to the document without. They are asked for two pages earlier. */
export const HOW_WAIT = 15000;
/** What a gap question is never about, because they typed or picked it. */
export function settledTopics(design, own) {
  if (!own) return [];
  const theirs = (key) => (own.answer(key) || {}).from === 'you';
  /* How many play stood on "Here's your game", and they went on from it. That will do for one player, and for a group that comes from the game they
   * named; a group that is only our guess is worth asking about: a shadow called Moth was made for two to four, and Miss Thorne's greenhouse for ten. */
  const v = (design.route || {}).v2 || {}, checked = Boolean(v.review && (v.review.seen || v.review.done)) && (own.solo || isFirm(design.route, 'players'));
  return [checked || own.said.players || ['you', 'said'].includes(sourceOf(design.route, 'players')) ? 'players' : '', theirs('win') ? 'win' : '', theirs('failure') || own.said.noLose ? 'lose' : '', theirs('carry') ? 'after' : '', ...own.asked.map((x) => x.topic).filter((t) => t !== 'rule')].filter(Boolean);
}

/** What is known, for whoever writes the questions: how many play is not a fact while it is only a guess ("How do the other players help Oda?"). */
export const factsToAsk = (design, own) => { const t = ownFactsText(own); return settledTopics(design, own).includes('players') ? t : t.replace(/^- Players: .*$/m, '- Players: nobody has said').replace(own.modesGuess ? /^- (?:Ways to play|On one screen|Nobody plays on one screen|Nothing is played online)\b.*\n/gm : /$^/, ''); };

/* ------------------------------- the actions ------------------------------- */

/** `on` is what app.js lends: { navigate, render, postJson, getJson, cutSheet, record, touched, save, finish, answerAge, settle }. */
export function walkActions(ctx, on) {
  const { state, data } = ctx;
  const go = (step, options) => on.navigate({ screen: 'design', step }, options);
  /** Changes the page in place and keeps the focus on the control that was used. */
  const redraw = () => {
    const id = typeof document !== 'undefined' && document.activeElement && document.activeElement.id;
    /* A list that scrolls inside itself stays where it was. */
    const kept = typeof document !== 'undefined' && document.querySelectorAll ? [...document.querySelectorAll('[data-keep]')].map((x) => [x.dataset.keep, x.scrollTop]).filter((x) => x[1]) : [];
    on.render();
    for (const [k, y] of kept) { const x = document.querySelector(`[data-keep="${k}"]`); if (x) x.scrollTop = y; }
    const again = id && document.getElementById(id);
    if (again) again.focus({ preventScroll: true });
  };
  const runs = { read: 0 };
  /** Who is who, being asked for right now: one call for each text. */
  const asked = {};
  /** What is being read right now. Not kept with the game: a reload starts it again. */
  let reading = null;
  let readSince = 0;
  /** The look fields follow what was just picked or read. */
  const settle = () => { if (on.settle) on.settle(); };
  /** Off a page for one answer, or a redraw of the one it was picked on. */
  const picked = () => { if (EDITS.includes(state.walkStep)) leaveEdit(); else redraw(); };
  /** One answer opened by itself: back to the page it was opened from ("Here's your game", or the art style). */
  const leaveEdit = () => { const from = state.walkEditFrom; state.walkEditFrom = null; if (from === 'review') on.navigate({ screen: 'route', step: 'review' }); else go('found'); };
  const theirs = (field) => { const w = walkOf(state); if (w.took) delete w.took[field]; };

  /** What the enemies are worked out from: what was written before their page, and who they fight in their own words once they typed that there. */
  const foeWords = () => {
    const w = walkOf(state), d = state.design, c = lookContext(on.record());
    const own = own3(w), typed = own && own !== w.mobFrom ? own : '';
    return { foes: [String(d.castText || ''), typed].filter(Boolean).join('. '), text: [likeOf(d), d.worldText, d.desc].map(aboutOthers).join('. '), setting: c.setting, themes: c.themes, tone: c.tone, age: c.age, history: Boolean(realHistory({ ...d, walk: null })) };
  };
  /** Sheets being drawn and ideas being thought of now, for the character and for the enemy. */
  const drawing = { world: null, hero: null, foe: null, mobs: null, people: null, crowd: null };
  const thinking = { hero: null, foe: null, mobs: null, people: null, crowd: null };
  let pause = null;
  /** Suggestions for "Set the scene" on their way: { where: run, play: run, look: run }. */
  const setting = {};
  let scenePause = null;
  let howPause = null;
  let lookPause = null;
  let lookAsked = '';
  let artRun = null;

  /** The place is the creator's own now, so nothing Forge reads later moves it. */
  const placed = ({ draw = true } = {}) => {
    state.design.confirmed = { ...state.design.confirmed, setting: true };
    theirs('setting');
    const v = (state.design.route || {}).v2;
    if (v) v.world = { settings: [], themes: [], styles: [], ...(v.world || {}), setting: state.design.worldSetting || null, picked: true };
    on.touched();
    if (draw) picked();
  };

  const actions = {
    walkStart: () => { actions.walkSketchStatus(); go(walkSteps(data, state)[0]); },
    walkGo(step) { state.walkEditFrom = null; go(step); },
    /** One of the world's answers, opened from "Here's your game": Done and Back go there again. */
    walkEdit(step) { state.walkEditFrom = EDITS.includes(step) ? 'review' : null; go(step); },

    walkNext() {
      /* The styles of one group are the second half of the art style step. */
      const at = walkStepOf(data, state), step = at === 'edit-artStyle' ? 'found' : at;
      const steps = walkSteps(data, state);
      /* Who is who is read in good time: from the page after the boxes on, and again for anything typed about them. */
      if (steps.indexOf(step) >= steps.indexOf('found') && !['name', 'logo'].includes(step)) actions.walkCastRead(state.design.castText);
      if (step === 'mobs' || step === 'people') actions.walkCastRead(walkOf(state)[CAST[step].words]);
      /* The rating on the page, touched or not, is theirs once they go on with it. */
      if (step === 'age' && !walkReady(state, 'age')) actions.walkAge(ageShown(state), { draw: false });
      /* So are the colours and the menus: what the page shows is what they get. */
      if (step === 'colour') actions.walkPaletteKeep();
      if (step === 'menus') actions.walkMenusKeep();
      if (EDITS.includes(step)) { leaveEdit(); return; }
      /* The boxes are optional: going on is enough. */
      if (step === 'world') {
        walkOf(state).world = true;
        /* What they wrote about the look also says how it is seen: that wins over a guess that puts them behind or inside the character. */
        const a = state.design.route, seen = a && a.v2 && !['you', 'said'].includes(sourceOf(a, 'view')) ? viewIn(state.design.lookText) : null;
        if (seen && a.v2.answers && [undefined, 'first-person', 'third-person'].includes([].concat(a.v2.answers.view)[0]) && seen.view !== 'fixed-screen') {
          for (const [k, v] of Object.entries(seen)) if (v) { a.v2.answers[k] = v; unguess(a, k); }
          state.design.camera = seen.camera ? 'fixed' : { side: 'side-on', 'top-down': 'top-down', isometric: 'isometric', 'first-person': 'first-person' }[seen.view] || 'over-the-shoulder';
          on.touched();
        }
      }
      if (!walkReady(state, step)) return;
      if (step === 'idea') {
        const h = walkOf(state).how;
        if (h) { h.skip = h.skip === 'now'; if (!h.skip) for (const a of h.answers || []) if (answerText(a)) a.skip = false; if (h.seen) h.passed = true; on.save(); }
        on.finish();
        return;
      }
      if (step === 'name') {
        state.gameName = String(state.gameName || '').trim();
        Object.assign(state.design, { nameAsked: true, nameWhyFor: state.gameName });
        on.save();
        if (steps.includes('logo')) { go('logo'); return; }
        on.finish();
        return;
      }
      if (step === 'logo') {
        /* Looked over since the menus, and again when anything was changed since. */
        actions.walkHowCheck();
        if (actions.walkHowAsking() || ((walkOf(state).how || {}).list || []).length) go('idea'); else on.finish();
        return;
      }
      const who = ['hero', 'foe', 'mobs', 'people', 'crowd'].includes(step) ? step : null;
      if (who) {
        const w = walkOf(state);
        if (who === 'foe') w.foeSkip = false;
        if (who === 'mobs') w.mobSkip = false;
        if (who === 'people') w.peopleSkip = false;
        if (who === 'crowd') w.crowdSkip = false;
        w.passed = { ...(w.passed || {}), [who]: wordsOf(state, who).length < MIN_HERO };
        on.save();
      }
      const now = who ? walkSteps(data, state) : steps;
      const next = now[now.indexOf(step) + 1];
      /* Everything about the game is said by now: what is missing is looked for while they do the menus and the name. */
      if (next === 'menus' || step === 'menus') { actions.walkHowCheck(); actions.walkTitles(); }
      /* Going on with what the page says settles it, though nothing there was picked; a place nobody knows stays open. */
      if (step === 'found') {
        const d = state.design;
        const w = walkOf(state);
        if (!d.setting && !d.worldSetting) Object.assign(d, { setting: OPEN_SETTING, settingText: '' });
        for (const f of ['setting', 'theme']) if (!d.confirmed[f]) { w.took = { ...(w.took || {}), [f]: true }; d.confirmed = { ...d.confirmed, [f]: true }; }
        on.touched();
      }
      /* The page before says six sketches come next, so the first sheet starts here. Any later one waits to be asked for. */
      if (next === 'sketch' && !walkOf(state).sketch) actions.walkSketch();
      if (next === 'foe-sketch' && !walkOf(state).foeSketch) actions.walkSketch({ who: 'foe' });
      if (step === 'crowd-sketch' && walkOf(state).crowdSketch) { walkOf(state).crowdSketch.keep = true; on.save(); }
      if (next === 'crowd-sketch' && !walkOf(state).crowdSketch) actions.walkSketch({ who: 'crowd' });
      if (next === 'people-sketch' && !walkOf(state).peopleSketch) actions.walkSketch({ who: 'people' });
      if (next) go(next);
      else on.finish();
    },

    walkAge(id, { draw = true } = {}) {
      const w = walkOf(state);
      w.age = true;
      on.answerAge(id);
      dropTooOld(state.design, ctx.lib);
      if (draw) redraw();
    },

    /** The one click under a milder answer: the rating goes up and the same thing is asked for again. */
    walkRaiseAge(id, who, drawn = false) {
      actions.walkAge(id, { draw: false });
      on.save();
      if (drawn) actions.walkSketch({ who });
      else actions.walkIdeas(who);
    },

    walkFeel(id) {
      const d = state.design;
      walkOf(state).feel = true;
      d.tone = id;
      d.confirmed = { ...d.confirmed, tone: true };
      if (d.fromDesc) delete d.fromDesc.tone;
      on.touched();
      redraw();
    },

    /** One of the tested places. The subject below may suggest others now. */
    walkPlace(id) {
      if (!setWorldSetting(state.design, ctx.lib, id)) return;
      delete walkOf(state).placeMine;
      state.placeOwn = false;
      placed();
    },

    /** The words for the place put right, with the kind of place kept. */
    walkPlaceWords(text) {
      const d = state.design, s = settingById(ctx.lib, d.worldSetting);
      if (!s) return;
      const own = String(text || '').replace(/\s+/g, ' ').trimStart().slice(0, 80);
      setWorldSetting(d, ctx.lib, s.id);
      walkOf(state).placeMine = { id: s.id, text: own };
      if (own.trim() && own.trim() !== s.label) Object.assign(d, { setting: OWN_SETTING, settingText: own });
      placed({ draw: false });
      on.save();
    },

    /** "Not sure yet", or a place in their own words. */
    walkPlaceOwn(text) {
      const own = String(text || '').replace(/\s+/g, ' ').trimStart().slice(0, 80);
      Object.assign(state.design, { setting: OWN_SETTING, settingText: own, worldSetting: null });
      placed({ draw: false });
      on.save();
    },
    walkPlaceOpen() {
      state.placeOwn = false;
      Object.assign(state.design, { setting: OPEN_SETTING, settingText: '', worldSetting: null });
      placed();
    },
    /** Opens the box for a place of their own, "See every place" or "See every subject", or another group of them. */
    walkPlaceShow(what) {
      Object.assign(state, what);
      redraw();
    },

    walkTheme(id) {
      const d = state.design;
      const now = themeList(d.themes);
      d.themes = (now.includes(id) ? now.filter((x) => x !== id) : [...now, id].slice(-MAX_THEMES)).join(',');
      d.confirmed = { ...d.confirmed, theme: true };
      theirs('theme');
      on.touched();
      redraw();
    },

    walkHero: (text) => actions.walkPerson('hero', text),
    /** The character's words, or the enemy's. */
    walkPerson(who, text) {
      const w = walkOf(state);
      w[CAST[who].words] = String(text || '').slice(0, MAX_HERO);
      if (who === 'foe') w.foeSkip = false;
      if (who === 'mobs') w.mobSkip = false;
      if (who === 'people') w.peopleSkip = false;
      if (who === 'crowd') w.crowdSkip = false;
      on.touched();
      on.save();
    },

    /** The page where "Is anybody against you?" is offered: the last one before the menus, in a game without a page of enemies. */
    walkFoesOffer() {
      const d = state.design, foe = foeOf(archOf(data), d), steps = walkSteps(data, state);
      return !walkOf(state).fight && !['enemy', 'ask', 'rival'].includes((foe || {}).role) && state.walkStep === steps[steps.indexOf('menus') - 1];
    },
    walkFoesAdd() { const w = walkOf(state); w.addFoes = true; w.mobSkip = false; on.touched(); on.save(); go('mobs'); },
    /** "Are there enemies to fight?" Only asked when nothing else could tell. */
    walkFight(answer) {
      walkOf(state).fight = answer === 'yes' ? 'yes' : 'no';
      on.touched();
      redraw();
    },

    /** The enemies' page starts from the ones they already wrote about. One big villain is not an everyday enemy, so that is left to the ideas. */
    walkMobsStart() {
      const w = walkOf(state);
      const cast = String(state.design.castText || '').trim();
      /* The first time the page opens, before anything here is theirs: a game that was here already is left as it is. */
      const fresh = w.mobAuto === undefined && w.mobFrom === undefined && !own3(w) && w.mobs === undefined && !w.mobIdeas && !w.mobSkip && !w.mobSketch && !Object.hasOwn(w.passed || {}, 'mobs');
      if (own3(w) && w.mobOwn !== w.mobFrom) return;
      const says = contentWords(cast).some((x) => !NO_LOOK.test(x));
      const love = (meets(archOf(data), state.design) || {}).love;
      /* Read or not: a friend, the player and a big villain are left out, and whoever is left fills the box. */
      const foe = (x) => (x.side === null ? !FRIENDLY_WORDS.test(`${x.name} ${x.text}`) && !BOSSY.test(`${x.name} ${x.text}`) && (!love || HOSTILE_WORDS.test(x.text)) : x.side === 'foe' && !x.boss);
      if (fresh) {
        w.mobAuto = { ids: [] };
        const sure = actions.walkFoesSure(cast && says ? castIn(w, cast).filter(foe) : []);
        for (const x of sure) if (mobFits(w, x)) { w.mobs = [...(w.mobs || []), { ...x, auto: true }]; w.mobAuto.ids.push(x.kind); }
        if (w.mobAuto.ids.length) on.touched();
        on.save();
      }
      /* One that Forge picked for them is not in their own words as well, nor back there once they took it out. */
      const picked = (x) => ((w.mobAuto || {}).ids || []).includes(((kindNamed(x.name, x.text) || {}).f || {}).id);
      const text = cast && says ? onlyThese(w, cast, (x) => foe(x) && !picked(x)) : '';
      w.mobOwn = text.slice(0, MAX_HERO);
      w.mobFrom = w.mobOwn;
    },
    /** The ones Forge is sure of (look/foes.js), as picks: the ones they wrote about in their own words, else what the rest of their words tell. `cast` is who they wrote about that may be an enemy. */
    walkFoesSure(cast = []) {
      const d = state.design, w = walkOf(state);
      const all = [d.desc, d.worldText, d.playText, d.castText].filter(Boolean).join('. ');
      const foe = foeOf(archOf(data), d);
      if (!foe || foe.role !== 'enemy' || w.fight === 'no' || NO_FIGHT.test(all)) return [];
      const barred = new Set([...String(all).matchAll(/\b(?:no|not|without|never|zero)\s+(?:any\s+|more\s+)?([a-z-]+)/gi)].map((m) => ((kindNamed(m[1]) || {}).f || {}).id).filter(Boolean));
      const own = [];
      for (const x of cast) {
        const k = kindNamed(x.name, x.text);
        if (!k || barred.has(k.f.id) || own.some((o) => o.kind === k.f.id)) continue;
        const { f, said } = k, bare = contentWords(x.text).length <= contentWords(said).length;
        /* Their own name and words for it, where they gave any. */
        const name = String(x.name || '').trim(), title = name && name.length <= 40 ? name : f.label.toLowerCase().includes(said.toLowerCase().replace(/s$/, '')) || said.length < 4 ? f.label : said.charAt(0).toUpperCase() + said.slice(1);
        own.push({ title, text: bare ? f.text : x.text, does: f.does, job: f.job, kind: f.id });
      }
      if (own.length) return own.slice(0, MAX_SURE);
      /* A love story's vampires are there to meet. */
      if ((meets(archOf(data), d) || {}).love) return [];
      return foesSure({ ...foeWords(), text: [d.worldText, d.desc].map(aboutOthers).join('. '), player: [d.playText, w.hero, ...[...String(all).matchAll(/\b(?:you are|you're|you play(?: as)?|play as|playing as|our hero is)\s+([^.,;!?]*)/gi)].map((m) => m[1].split(/ (?:who|that|which|against|fighting|hunting|chased|and|with|in|on|from) /i)[0])].filter(Boolean).join('. ') })
        .filter((f) => !barred.has(f.id)).map((f) => ({ title: f.label, text: f.text, does: f.does, job: f.job, kind: f.id }));
    },
    /**
     * The ready-made kinds that fit this game, best first, and the rest behind "See all" (look/foes.js). It goes by what was written before this
     * page, so nothing typed or picked here moves it.
     */
    walkFoes() {
      const got = foesFor(foeWords()), mine = (walkOf(state).mobAuto || {}).ids || [];
      /* The ones Forge picked come first, and stay there once taken out, so nothing moves under the click. */
      const at = (m) => { const i = mine.indexOf(m.id); return i < 0 ? mine.length : i; };
      const front = [...got.best, ...got.rest].filter((m) => mine.includes(m.id)).sort((a, b) => at(a) - at(b));
      return { ...got, without: notPictured(foeWords().foes), best: [...front, ...got.best.filter((m) => !front.includes(m))], rest: got.rest.filter((m) => !front.includes(m)) };
    },
    /** Click to add one, click again to take it out. At most four, their own words among them. */
    walkMobPick(idea) {
      const w = walkOf(state);
      const now = Array.isArray(w.mobs) ? w.mobs : [];
      const at = now.findIndex((x) => x.text === idea.text);
      const next = at >= 0 ? now.filter((_, i) => i !== at) : [...now, { title: idea.title, text: idea.text, does: idea.does || '', job: idea.job || null, ...(idea.kind ? { kind: idea.kind } : {}) }];
      if (at < 0 && !mobFits(w, idea)) return;
      w.mobs = next;
      w.mobSkip = false;
      on.touched();
      on.save();
    },

    /* --- who players see the most --- */

    /** The page says who it is: theirs, else what the words and the kind of game tell. */
    walkCrowdStart() {
      const w = walkOf(state);
      const now = crowdOf(archOf(data), state.design);
      if (!now || now.by === 'you') return;
      Object.assign(w, { crowdWho: now.who, crowdBy: 'guess', crowdFor: now.guess });
    },
    /** Their own answer. The outfits stay until they ask for others; cleared, it is our guess again. */
    walkCrowdWho(text) {
      const w = walkOf(state);
      const t = String(text || '').replace(/\s+/g, ' ').trimStart().slice(0, 60);
      if (t.trim()) Object.assign(w, { crowdWho: t, crowdBy: 'you' });
      else { delete w.crowdWho; delete w.crowdBy; actions.walkCrowdStart(); }
      on.touched();
      on.save();
    },
    /** One design for all of them. A click on the one that is on takes it away. */
    walkCrowdPick(idea) {
      const w = walkOf(state);
      w.crowdPick = w.crowdPick && w.crowdPick.text === idea.text ? null : { title: idea.title, text: idea.text, varies: idea.varies || '' };
      w.crowdSkip = false;
      on.touched();
      on.save();
    },
    walkCrowdSkip() { actions.walkPast('crowd', () => { walkOf(state).crowdSkip = true; }); },
    /** The sheet stays with the game but not in the document. */
    walkCrowdLeave() { actions.walkPast('crowd', () => { if (walkOf(state).crowdSketch) walkOf(state).crowdSketch.keep = false; }); },
    /** On to whatever comes after a page and its sketches. */
    walkPast(page, change) {
      const steps = walkSteps(data, state);
      const next = steps.slice(steps.indexOf(page) + 1).find((x) => x !== `${page}-sketch`);
      change();
      on.touched();
      on.save();
      if (next) go(next); else on.finish();
    },
    /** "Anyone special?" in a game without romance: asked for with one click, and gone with one. */
    walkSpecial(add) {
      const w = walkOf(state);
      w.special = Boolean(add);
      w.peopleSkip = !add;
      if (!add) Object.assign(w, { people: [], peopleOwn: '' });
      on.touched();
      on.save();
      redraw();
    },

    /**
     * The people's page starts from who they wrote about. In a game from before it, whoever "players will see the most" is one of them now, with
     * the sketch that was picked.
     */
    walkPeopleStart() {
      const w = walkOf(state);
      if (w.foeRole === 'other') {
        const old = String(w.foe || '').trim();
        if (old && !w.foeSkip && !String(w.peopleOwn || '').trim()) {
          w.peopleOwn = old;
          w.peopleFrom = w.foe === w.foeFrom ? old : '';
          const s = w.foeSketch;
          if (s && s.pics) w.peopleSketch = { words: mobKey(peopleTypes(w)), pics: s.pics, names: s.names || [], info: s.pics.map((_, i) => ({ name: (s.names || [])[i] || '', of: `: ${old}` })), kept: s.pick ? [{ src: s.pick, name: '', look: '', of: `: ${old}` }] : [], original: Boolean(s.original), toned: s.toned, why: null };
        }
        for (const k of ['foe', 'foeFrom', 'foeRole', 'foeSketch', 'foeIdeas', 'foeSkip']) delete w[k];
        if (w.passed) delete w.passed.foe;
      }
      const cast = String(state.design.castText || '').trim();
      const own = String(w.peopleOwn || '').trim();
      if (own && w.peopleOwn !== w.peopleFrom) return;
      const met = (x) => (x.side === null ? !(HOSTILE_WORDS.test(x.text) && !FRIENDLY_WORDS.test(x.text)) : x.side !== 'foe' && x.side !== 'player');
      const fits = Boolean(cast) && contentWords(cast).some((x) => !NO_LOOK.test(x) && !ANYBODY.test(x));
      const text = fits ? onlyThese(w, cast, met).slice(0, MAX_HERO) : '';
      /* Taken out by hand stays out. */
      if (!own && w.peopleFrom && (w.peopleFrom === cast || w.peopleFrom === text)) return;
      w.peopleOwn = text;
      w.peopleFrom = w.peopleOwn;
    },
    /** Click to add one, click again to take them out. At most four, their own words among them. No idea changes with it. */
    walkPeoplePick(idea) {
      const w = walkOf(state);
      const now = Array.isArray(w.people) ? w.people : [];
      const on2 = now.some((x) => x.text === idea.text);
      const next = on2 ? now.filter((x) => x.text !== idea.text) : [...now, { title: idea.title, text: idea.text, look: idea.look || '', nature: idea.nature || '' }];
      if (!on2 && (next.length > MAX_PEOPLE || !peopleTypes({ ...w, people: next }).some((x) => x.text === idea.text))) return;
      w.people = next;
      w.peopleSkip = false;
      on.touched();
      on.save();
    },
    walkPeopleSkip() {
      const w = walkOf(state);
      const steps = walkSteps(data, state);
      const next = steps.slice(steps.indexOf('people') + 1).find((x) => x !== 'people-sketch');
      w.peopleSkip = true;
      on.touched();
      on.save();
      if (next) go(next); else on.finish();
    },
    /** In a game with romance: is the player's own character seen too? Yes brings in their page, no takes it away again. */
    walkSeen(yes) {
      const w = walkOf(state);
      if (yes) w.seen = true; else delete w.seen;
      on.touched();
      on.save();
      go(yes ? 'hero' : 'crowd');
    },
    walkMobLetGo(src, who = 'mobs') {
      const s = walkOf(state)[CAST[who].sketch];
      if (!s) return;
      s.kept = (s.kept || []).filter((k) => k.src !== src);
      on.touched();
      on.save();
      redraw();
    },
    walkMobsSkip() {
      /* One only Forge picked goes with it: "nobody" means nobody, on coming back too. */
      actions.walkPast('mobs', () => { const w = walkOf(state); w.mobSkip = true; if (w.mobs) w.mobs = w.mobs.filter((x) => !x.auto); });
    },
    /** A boss is extra: its pages come after the enemies, and go again with one click. */
    walkBoss(add) {
      const w = walkOf(state);
      w.boss = Boolean(add);
      w.foeSkip = !add;
      on.touched();
      on.save();
      redraw();
    },

    /** No boss or rival page for this game: nothing about one goes in the document. */
    walkFoeSkip() {
      actions.walkPast('foe', () => { const w = walkOf(state); w.foeSkip = true; if (w.boss) w.boss = false; });
    },

    /** The page starts from what the creator already wrote about who else is in it. */
    walkFoeStart() {
      const w = walkOf(state);
      const cast = String(state.design.castText || '').trim();
      const foe = foeOf(archOf(data), state.design);
      const own = String(w.foe || '').trim();
      if (foe) w.foeRole = foe.role === 'enemy' ? 'boss' : foe.role;
      /* The others they wrote about are the everyday enemies; a boss is somebody new, unless they named one. */
      if (foe && foe.role === 'enemy' && !BOSSY.test(cast)) return;
      if (!foe || (own && w.foe !== w.foeFrom) || (w.foeFrom || '') === cast) return;
      /* "Rivals" on its own says nothing of what they look like. */
      const says = contentWords(cast).some((x) => !NO_LOOK.test(x));
      const read = readFor(w, cast);
      const bosses = (read || []).filter((x) => x.side === 'foe' && x.boss);
      const foes = foe.role === 'enemy' && bosses.length ? (x) => bosses.includes(x) : (x) => x.side === 'foe';
      const fits = cast && says && (read ? read.some(foes) : !FRIENDLY_WORDS.test(cast));
      w.foe = fits ? (read ? onlyThese(w, cast, foes) : cast).slice(0, MAX_HERO) : '';
      w.foeFrom = fits ? w.foe : '';
    },

    /* --- the four ideas --- */

    walkThinking: (who) => Boolean(thinking[who]),

    /** What the ideas are made from: the creator's own words, never an idea they clicked. */
    walkIdeaBase(who) {
      const w = walkOf(state);
      const text = String(w[CAST[who].words] || '').trim();
      if (who === 'mobs' || who === 'people' || who === 'crowd') return text;
      const ideas = w[CAST[who].ideas];
      return ideas && fromIdea(text, ideas) ? String(ideas.own || '').trim() : text;
    },
    walkIdeaKey(who) {
      const c = lookContext(on.record());
      const w = walkOf(state);
      return JSON.stringify([contentWords(actions.walkIdeaBase(who)).sort(), c.setting, c.themes, c.tone, c.age, state.design.artStyle || null, who !== 'hero' ? contentWords(w.hero).sort() : 0, contentWords(state.design.castText).sort(), contentWords(c.place).sort(), ...(who === 'hero' && genderOf(state.design) ? [genderOf(state.design)] : [])]);
    },

    /** Asks for ideas when the words changed in a way that matters. Called when the page opens and once the typing stops. */
    walkIdeasCheck(who) {
      const ideas = walkOf(state)[CAST[who].ideas];
      /* These stay as they are whatever is typed or picked, until "Four more" or another game is described. */
      if (who === 'people' && ideas && (ideas.list || []).length && ideas.base === actions.walkPeopleBase()) return;
      if (who === 'crowd' && ideas && (ideas.list || []).length && (walkOf(state).crowdPick || ideas.base === actions.walkCrowdBase())) return;
      if (who === 'people' && ideas && ideas.base && ideas.base !== actions.walkPeopleBase()) { actions.walkIdeas(who); return; }
      if (!ideas || ideas.key !== actions.walkIdeaKey(who)) actions.walkIdeas(who);
    },
    walkCrowdBase() {
      const d = state.design;
      const c = lookContext(on.record());
      return JSON.stringify([String(d.desc || '').trim(), likeOf(d), c.age, c.place, c.words, (crowdOf(archOf(data), d) || {}).guess || walkOf(state).crowdFor || '']);
    },
    walkPeopleBase() {
      const d = state.design;
      const c = lookContext(on.record());
      return JSON.stringify([String(d.desc || '').trim(), likeOf(d), c.age, (meets(archOf(data), d) || {}).title || '']);
    },
    walkIdeasSoon(who, ms = 1500) {
      clearTimeout(pause);
      pause = setTimeout(() => { if (state.screen === 'design' && walkStepOf(data, state) === CAST[who].page) actions.walkIdeasCheck(who); }, ms);
    },

    /** One small text call for four boxes. `more` asks for four others. */
    async walkIdeas(who, { more = false } = {}) {
      const at = CAST[who];
      const w = walkOf(state);
      const design = state.design;
      const key = actions.walkIdeaKey(who);
      if (thinking[who] && (thinking[who].key === key || (who === 'people' && !more && thinking[who].from === actions.walkPeopleBase()))) return;
      const old = w[at.ideas] || {};
      const run = { key, from: who === 'people' ? actions.walkPeopleBase() : null };
      thinking[who] = run;
      const show = () => { if (state.screen === 'design' && walkStepOf(data, state) === at.page && ctx.onIdeas) ctx.onIdeas(who); };
      show();
      const c = lookContext(on.record());
      const foe = who === 'foe' ? foeOf(archOf(data), design) : null;
      const side = who === 'foe' && hasBoss(w) ? mobTypes(w).map((x) => x.title || x.text).join(', ') : '';
      const base = actions.walkIdeaBase(who);
      const met = who === 'people' ? meets(archOf(data), design) || {} : null;
      const crowd = who === 'crowd' ? crowdOf(archOf(data), design) || {} : null;
      const from = met ? actions.walkPeopleBase() : crowd ? actions.walkCrowdBase() : null;
      const seen = more ? [...new Set([...(old.seen || []), ...(old.list || []).map((x) => x.title)])].slice(-12) : [];
      const got = await within(26000, on.postJson('/api/character-ideas', {
        ...(who === 'hero' ? { gender: genderOf(design) } : {}), ...(met ? { them: met.them, does: met.does, ...dressed(state) } : {}), ...(crowd ? { crowd: crowd.who || '', mine: crowd.by === 'you' } : {}), hero: base, who: who === 'mobs' || met || crowd ? who : foe ? 'enemy' : 'hero', player: who !== 'hero' ? wordsOf(state, 'hero') : '',
        cast: [design.castText || '', side ? `Its ordinary enemies, who work for this one: ${side}` : ''].filter(Boolean).join('. ').slice(0, 400),
        foes: who === 'mobs' || met || crowd || w.mobSkip ? '' : String(w.mobOwn || '').trim(), like: likeOf(design), desc: design.desc || '', place: c.place, words: c.words, ...(briefOf(on.record()) ? { drawn: lookForWriters(on.record()) } : {}), setting: c.setting, themes: c.themes, tone: c.tone, age: c.age, style: design.artStyle || null, more: seen, ...(who === 'mobs' && battlesIn(archOf(data), design) ? { battles: true } : {})
      }).catch(() => null));
      if (thinking[who] !== run) return;
      thinking[who] = null;
      if (state.design !== design) return;
      const text = String(w[at.words] || '');
      const own = who !== 'mobs' && !met && !crowd && old.own !== undefined && fromIdea(text, old) ? old.own : null;
      /* Their words as the first page left them get their spelling put right; what they typed here is theirs. */
      if (got && got.ok && got.tidy && w[at.words] === w[at.from] && base === String(w[at.words] || '').trim()) w[at.words] = w[at.from] = got.tidy;
      if (got && got.ok && crowd && got.group && w.crowdBy !== 'you') w.crowdWho = got.group;
      if (got && got.ok) w[at.ideas] = { key: got.tidy ? actions.walkIdeaKey(who) : key, list: got.ideas, seen, original: Boolean(got.original), toned: cleanToned(got.toned), why: null, ...(met || crowd ? { base: from } : {}), ...(crowd ? { forWho: got.group || crowd.who } : {}), ...(own !== null ? { own } : {}) };
      else w[at.ideas] = { ...old, key, why: (got && got.reason) || 'failed' };
      on.save();
      show();
    },

    /** Clicking an idea puts its words in the box. What was there before is kept, one click away. */
    walkIdeaPick(who, i) {
      const w = walkOf(state);
      const at = CAST[who];
      const ideas = w[at.ideas];
      const idea = ideas && ideas.list && ideas.list[i];
      if (!idea) return;
      const text = String(w[at.words] || '');
      if (!ideas.list.some((x) => x.text === text)) ideas.own = text;
      actions.walkPerson(who, idea.text);
    },
    walkIdeaBack(who) {
      const ideas = walkOf(state)[CAST[who].ideas] || {};
      actions.walkPerson(who, ideas.own || '');
    },

    /* --- the colours --- */

    walkColour(id) {
      const p = ctx.lib.looks.palettes[id];
      if (!p || !p.colors) return;
      Object.assign(state.design, { palette: id, paletteOwn: null, paletteMade: null });
      state.design.confirmed = { ...state.design.confirmed, palette: true };
      on.touched();
      redraw();
    },
    walkLettering(id) {
      if (!letteringById(id)) return;
      state.design.lettering = id;
      on.touched();
      redraw();
    },

    /** The three boxes: who you play as, where it is set and what it looks like (the design's own lookText). */
    walkPlay(text) {
      delete walkOf(state).noGuess;
      state.design.playText = String(text || '').slice(0, MAX_PLAY);
      on.touched();
      on.save();
    },
    walkWhere(text) {
      state.design.worldText = String(text || '').slice(0, MAX_WHERE);
      on.touched();
      on.save();
    },
    walkLook(text) {
      state.design.lookText = setLook(state.design, text);
      on.touched();
      on.save();
      actions.walkLookSoon(LOOK_TYPED_MS);
    },
    walkTitle(title) {
      state.design.lookText = pickTitle(state.design, title);
      on.touched();
      on.save();
      actions.walkLookSoon();
    },
    /** What a title really looks like takes the AI about 15 seconds, so it is asked for while they are still on this page. Nothing waits for it. */
    walkLookSoon(ms = LOOK_PAUSE_MS) {
      clearTimeout(lookPause);
      lookPause = setTimeout(() => {
        const d = state.design;
        const look = String(d.lookText || '').trim();
        if (look.length < 4 || lookAsked === look) return;
        lookAsked = look;
        d.lookNot = (d.lookNot || []).filter((x) => look.toLowerCase().includes(x.toLowerCase()));
        actions.walkLookGet().catch(() => null);
      }, ms);
      if (lookPause && lookPause.unref) lookPause.unref();
    },
    /** The description of the look as the words are now: { titles, ... } or null. The server remembers it, so asking twice costs once. */
    async walkLookGet() {
      const d = state.design;
      const got = await within(60000, on.postJson('/api/read-world', { prepare: true, look: String(d.lookText || '').trim(), own: String(ownLook(d) || '').trim(), literal: d.lookNot || [] }).catch(() => null));
      return (got && got.ok && got.lookBrief) || null;
    },
    /** It came after the reading: the look answers follow it, and a picture drawn from the same description is not an old one. */
    walkLookLead(brief) {
      const d = state.design;
      if (!brief || (d.lookBrief && d.lookBrief.look === String(d.lookText || '').trim())) return false;
      const old = actions.walkPicOld();
      if (!putLookBrief(d, brief)) return false;
      settle();
      const now = drawnFrom(d, on.record());
      if (drawing.world) Object.assign(drawing.world, now);
      const p = worldPicNow(d);
      if (p && !old) p.from = now;
      on.touched();
      return true;
    },
    /** The look-up once more: it was late, or a name is to be read another way. The page says it is being looked up. */
    async walkArtAgain() {
      const d = state.design, look = String(d.lookText || '').trim(), run = {};
      artRun = run;
      const page = () => { if (state.design === d && state.screen === 'design' && walkMain(walkStepOf(data, state)) === 'found') redraw(); };
      page();
      const brief = await actions.walkLookGet();
      if (artRun !== run) return;
      artRun = null;
      if (state.design === d && String(d.lookText || '').trim() === look && actions.walkLookLead(brief)) on.save();
      page();
    },
    walkArtBusy: () => Boolean(artRun),
    walkRedraw: () => redraw(),
    /** Their own version of the art style. Nothing is drawn again: the picture says it is from before, and has its button. */
    async walkArtSave(text) {
      const d = state.design;
      const wrote = putArtText(d, on.record(), ctx.lib, text);
      if (wrote) { settle(); on.touched(); on.save(); }
      redraw();
      if (!wrote) return false;
      /* The names in it, so that none gets into an image prompt in the document; and the nearest of Forge's own answers, for the swatches and the building notes. */
      const art = d.artText;
      const got = await within(12000, on.postJson('/api/read-world', { styleNames: briefText(briefOf(on.record())) }).catch(() => null));
      if (d.artText !== art || !got || !got.ok) return true;
      const old = actions.walkPicOld(), p = worldPicNow(d);
      if (Array.isArray(got.names)) art.names = got.names.map(String).slice(0, 12);
      putNearest(d, got.ids);
      settle();
      if (p && !old) p.from = drawnFrom(d, on.record());
      on.touched();
      on.save();
      if (state.screen === 'design' && !state.artEdit && walkMain(walkStepOf(data, state)) === 'found') redraw();
      return true;
    },
    /** Back to Forge's version. */
    walkArtBack() {
      state.design.artText = null;
      putNearest(state.design, (state.design.lookBrief || {}).ids);
      settle();
      on.touched();
      on.save();
      redraw();
    },
    /** "That's not what I meant": the name stays as they typed it, or is read as the real one again. */
    walkArtName(typed, asIs = true) {
      const d = state.design;
      const not = (d.lookNot || []).filter((x) => x !== typed);
      d.lookNot = asIs ? [...not, typed] : not;
      d.lookBrief = null;
      on.save();
      return actions.walkArtAgain();
    },
    /** Male, female or the player's choice. A click on the one that is on takes it away, and it stays away. No suggestion changes with it. */
    walkGender(id) {
      const w = walkOf(state);
      w.gender = genderOf(state.design) === id ? 'clear' : genderId(id);
      on.touched();
      on.save();
    },
    /* --- four suggestions under each box --- */

    walkSceneBusy: (box) => Boolean(setting[box]),
    /** When the box on its way was asked for. */
    walkSceneSince: (box) => (setting[box] || {}).at || Date.now(),
    /** What every suggestion is made from besides the boxes themselves. */
    walkSceneBase() {
      const d = state.design;
      const c = lookContext(on.record());
      const hero = heroOf(d);
      const kind = kindOf((d.route || {}).v2 ? d.route : null);
      return { like: likeOf(d), desc: String(d.desc || ''), kind: kind ? kind.name : '',
        /* The feeling they picked or wrote; the usual one of the closest game type is nobody's choice. */
        tone: walkOf(state).feel || (d.fromDesc || {}).tone ? d.tone || null : null, age: (ratingOf((d.route || {}).age) || {}).age || c.age, nobody: actions.walkSceneNobody(), who: hero === 'set' || hero === 'none' ? '' : hero, group: isGroup(hero), own: hero === 'make', story: storyOf(d) || '' };
    },
    /** There is no character: a puzzle, a city from above, or because they said so on "Here's your game". Then nobody is asked for. */
    walkSceneNobody() {
      return heroOf(state.design) === 'none';
    },
    walkSceneCheck() {
      const want = staleBoxes(state.design, actions.walkSceneBase());
      /* Each box is a call of its own, so the first to come is there first. */
      for (const x of want) actions.walkScene([x]);
    },
    walkSceneSoon(ms = 1400) {
      clearTimeout(scenePause);
      scenePause = setTimeout(() => { if (state.screen === 'design' && walkStepOf(data, state) === 'world') actions.walkSceneCheck(); }, ms);
    },
    /** One small text call for every box in `want`. `more` asks for others than the ones on show. */
    async walkScene(want = SCENE_BOXES, { more = false } = {}) {
      const design = state.design;
      const s = sceneOf(design);
      const base = actions.walkSceneBase();
      const boxes = want.filter((x) => !setting[x] || setting[x].key !== sceneKey(x, base));
      if (!boxes.length) return;
      const runs = Object.fromEntries(boxes.map((x) => [x, { key: sceneKey(x, base), at: Date.now() }]));
      Object.assign(setting, runs);
      dropOld(design, boxes, base);
      const show = () => { if (state.design === design && state.screen === 'design' && walkStepOf(data, state) === 'world' && ctx.onScene) ctx.onScene(); };
      show();
      const shown = (x) => (x === 'look' ? titleNames((s[x] || {}).list) : (s[x] || {}).list || []);
      const seen = Object.fromEntries(boxes.map((x) => [x, more ? [...new Set([...((s[x] || {}).seen || []), ...shown(x)])].slice(x === 'look' ? -40 : -16) : []]));
      /* Asked once more when it fails, and again when the server is starting: never "No ideas came back" for something that was only late. */
      const got = await askAgain(() => on.postJson('/api/scene-ideas', { ...base, where: ownWords(design, 'where'), play: ownWords(design, 'play'), look: ownWords(design, 'look'), chosen: boxes.some((x) => x !== 'where') ? (pickedIn(design, 'where') || {}).idea || '' : '', want: boxes, seen }), { slow: 23000, cap: 48000, good: (x) => Boolean(x && (x.ok || ['unsafe', 'person', 'off', 'nothing'].includes(x.reason))) });
      const place = placeKey(design);
      for (const x of boxes) {
        /* Something newer was asked for this box, and its answer is the one to show. */
        if (setting[x] !== runs[x]) continue;
        delete setting[x];
        const list = !got || !got.ok ? null : x === 'look' ? (got.look && !Array.isArray(got.look) ? got.look : null) : Array.isArray(got[x]) ? got[x].filter((t) => typeof t === 'string') : null;
        s[x] = keepScene(design, x, base, list, seen[x], (got && got.reason) || 'failed');
        if (list) Object.assign(s[x], { place: x === 'where' ? placeKey(design, true) : place }, x === 'where' ? { open: typeof got.open === 'string' ? got.open : '' } : {});
      }
      if (state.design !== design) return;
      on.save();
      show();
    },
    walkScenePick(box, idea) {
      actions[{ where: 'walkWhere', play: 'walkPlay' }[box]](pickScene(state.design, box, idea));
    },
    walkWorldSkip() {
      Object.assign(state.design, Object.fromEntries(SCENE_BOXES.map((x) => [SCENE_FIELD[x], ''])));
      Object.assign(sceneOf(state.design), { picks: {}, titles: [], lookOwn: '' });
      delete walkOf(state).gender;
      /* Nothing on the page was answered, so our guess does not count as an answer either. */
      walkOf(state).noGuess = true;
      actions.walkNext();
    },
    walkCast(text) {
      state.design.castText = String(text || '').slice(0, MAX_CAST);
      on.touched();
      on.save();
    },

    /** A group of art styles: its styles come next. With one style in it, that is the pick. */
    walkStyleGroup(id) {
      const styles = stylesIn(ctx.lib, id, state.design.camera);
      if (!styles.length) return;
      walkOf(state).artGroup = id;
      on.save();
      if (styles.length > 1) go('edit-artStyle'); else actions.walkStyle(styles[0]);
    },
    /** The art style, picked or accepted: it is theirs, and the walk goes on. */
    walkStyle(id) {
      const d = state.design, entry = lookEntry(ctx.lib, 'artStyle', id);
      if (!entry) return;
      const w = walkOf(state);
      /* Colours nobody chose follow the new style; one that is a palette in itself (black and white, neon) sets them. */
      if (d.artStyle !== id && (entry.palette || (w.palNow && !(w.pal || {}).range))) {
        d.confirmed = { ...d.confirmed, palette: false };
        delete w.palNow;
        if (w.pal) Object.assign(w.pal, { range: null, ids: {} });
      }
      d.artStyle = id;
      d.artFamily = familyOfStyle(ctx.lib, id);
      d.confirmed = { ...d.confirmed, artStyle: true, artFamily: true, lookPick: true };
      Object.assign(w, { pickedLook: false, artGroup: d.artFamily });
      settle();
      on.touched();
      actions.walkNext();
    },

    /** One of the look answers, picked by hand on its own page. */
    walkLookPick(field, id) {
      const d = state.design;
      if (!lookEntry(ctx.lib, field, id)) return;
      d[field] = id;
      d.confirmed = { ...d.confirmed, [field]: true };
      if (field === 'artStyle') {
        d.artFamily = familyOfStyle(ctx.lib, id);
        Object.assign(d.confirmed, { artFamily: true, lookPick: true });
        walkOf(state).pickedLook = false;
      }
      settle();
      on.touched();
      picked();
    },

    /**
     * Who is who in these words (server/cast-read.mjs): asked for once per text, well before the page that needs it. When it is there, a page that
     * still shows what we filled in ourselves is filled in again; anything typed stays.
     */
    async walkCastRead(text) {
      const design = state.design;
      const w = walkOf(state);
      const t = String(text || '').trim().slice(0, MAX_HERO);
      if (t.length < MIN_HERO || readFor(w, t)) return;
      const key = castKey(t);
      if (asked[key]) { await asked[key]; return; }
      asked[key] = within(14000, on.postJson('/api/cast-read', { text: t, desc: design.desc || '', play: design.playText || '', world: design.worldText || '' }).catch(() => null)).catch(() => null);
      const got = await asked[key];
      delete asked[key];
      if (state.design !== design || !got || !got.ok || !Array.isArray(got.list) || !got.list.length) return;
      keepRead(w, t, got.list);
      on.save();
      const step = state.screen === 'design' ? walkStepOf(data, state) : null;
      const at = { mobs: ['mobOwn', 'mobFrom'], people: ['peopleOwn', 'peopleFrom'], foe: ['foe', 'foeFrom'] }[step];
      if (at && key === castKey(design.castText) && String(w[at[0]] || '') === String(w[at[1]] || '')) {
        const was = String(w[at[0]] || '');
        if (step === 'mobs') actions.walkMobsStart();
        else if (step === 'people') { delete w.peopleFrom; actions.walkPeopleStart(); }
        else { delete w.foeFrom; w.foe = ''; actions.walkFoeStart(); }
        if (String(w[at[0]] || '') !== was) redraw();
      }
    },

    /* ---- the last questions (../idea-how.js, server/idea-questions.mjs) ---- */

    walkHowAsking: () => Boolean(state.ideaAsking),
    /** Has the game changed since these were asked? Answers are never thrown away for it: the page offers new questions. */
    walkHowOld: () => lastOld(state.design),
    /** They are on the page and the questions are not there: a good while, and then on without them. Nobody is kept waiting for a slow AI. */
    walkHowWait() {
      if (howPause) return;
      howPause = setTimeout(() => { howPause = null; if (actions.walkHowAsking()) actions.walkHowOn(); }, HOW_WAIT);
      if (howPause && howPause.unref) howPause.unref();
    },
    /** On to the document from a page with nothing on it, which is not there on the way back either. */
    walkHowOn() {
      if (state.screen === 'design' && state.walkStep === 'idea') on.finish();
    },
    /** Asks once for the same words; `again` is the button. Answers given keep their questions, and nobody who went on from them is asked anew. */
    async walkHowCheck({ again = false } = {}) {
      const design = state.design, w = walkOf(state), key = askKey(design), a = askWords(design), how = w.how;
      if (isRealBrand(state.brandKey) || a.desc.length + a.like.length < 3 || state.ideaAsking === key) return;
      const same = Boolean(how) && how.v === 4 && how.key === key;
      if (!again && how && (ideaAnswered(how) || (how.v === 4 && how.passed && how.list) || (same && (how.list || how.why === 'off' || how.tries > 1)))) return;
      const tries = !again && how && how.key === key ? how.tries || 0 : 0;
      state.ideaAsking = key;
      const rating = ratingOf((design.route || {}).age);
      const record = on.record && on.record(), own = record ? ownGame(record, data) : null;
      if (again && state.walkStep === 'idea') redraw();
      const got = await within(66000, Promise.resolve(on.postJson('/api/idea-questions', { ...a, facts: factsToAsk(design, own), settled: settledTopics(design, own), rules: ((own || {}).typedRules || []).join('. '), feel: [w.feel && design.tone ? ((ctx.lib.tone || {})[design.tone] || {}).label || '' : '', design.feelText || ''].filter(Boolean).join('. '), kind: (own || {}).kind || '', romance: Boolean(record && record.romance), age: rating ? rating.age : 12 })).catch(() => null));
      /* Another game, or newer words: that call's answer is the one that counts. */
      if (state.ideaAsking !== key) return;
      state.ideaAsking = null;
      if (state.design !== design) return;
      const list = got && got.ok && Array.isArray(got.list) ? got.list : null;
      /* New questions never cost them an answer: the ones they answered stay in front. */
      const old = again && how && Array.isArray(how.list) ? how.list.map((q, i) => ({ q, a: (how.answers || [])[i] })).filter((x) => answerText(x.a)) : [];
      const fresh = (list || []).filter((q) => !old.some((x) => x.q.question === q.question)).slice(0, MAX_LAST_QUESTIONS - old.length);
      if (list || !old.length) w.how = list ? { v: 4, key, list: [...old.map((x) => x.q), ...fresh], answers: [...old.map((x) => x.a), ...fresh.map(() => ({ pick: null, own: '' }))] } : { v: 4, key, list: null, why: (got && got.reason) || 'failed', tries: tries + 1 };
      on.save();
      if (state.screen !== 'design') return;
      if (state.walkStep !== 'idea') {
        /* On the pages of the name and the logo the document starts being written now, if nothing is asked. A name being typed is left alone. */
        if (!['name', 'logo'].includes(state.walkStep)) return;
        const at = typeof document !== 'undefined' && document.activeElement;
        if (at && /^(?:INPUT|TEXTAREA)$/.test(at.tagName || '')) { if (on.ready) on.ready(); } else redraw();
        return;
      }
      /* Nothing to ask, or nobody to ask it: no empty page. */
      if (!again && !(w.how.list || []).length) actions.walkHowOn();
      else redraw();
    },
    /** What is in the box is the answer. In a game from before, an answer they had picked stands there too and is theirs to change. */
    walkHowOwn(i, text) {
      const a = (walkOf(state).how || { answers: [] }).answers[i];
      if (a) { a.own = String(text || '').slice(0, MAX_IDEA_OWN); a.pick = null; a.skip = false; on.save(); }
    },
    walkHowSkip() {
      const how = walkOf(state).how;
      if (how) how.skip = 'now';
      actions.walkNext();
    },

    /* ---- names for the game (screens/walk-title.js, server/title-ideas.mjs) ---- */

    walkTitlesBusy: () => Boolean(state.titlesAsking),
    /** Six names, asked for while they do the menus. The same game is not asked about twice; `more` is the button, and none comes back. */
    async walkTitles({ more = false } = {}) {
      const design = state.design, w = walkOf(state), record = on.record && on.record();
      if (isRealBrand(state.brandKey) || state.titlesAsking || !record) return;
      const body = titleBody(state, record, ownGame(record, data)), key = JSON.stringify(body), t = w.titles || {};
      if (body.desc.length + body.like.length < 3 || (!more && (t.list || []).length) || (!more && t.key === key && t.why)) return;
      const run = state.titlesAsking = {};
      if (more && state.walkStep === 'name') redraw();
      const seen = [...(t.seen || []), ...(t.list || []).map((x) => x.name)];
      const got = await within(62000, Promise.resolve(on.postJson('/api/title-ideas', { ...body, seen })).catch(() => null));
      if (state.titlesAsking !== run) return;
      state.titlesAsking = null;
      if (state.design !== design) return;
      const list = got && got.ok && Array.isArray(got.list) ? got.list.filter((x) => x && x.name && x.why).map((x) => ({ name: String(x.name), why: String(x.why) })) : [];
      /* Those on the page stay when no new ones come. */
      w.titles = list.length ? { key, list, seen: seen.slice(-40) } : { ...t, key, why: (got && got.reason) || 'failed' };
      on.save();
      if (state.screen !== 'design' || state.walkStep !== 'name') return;
      if (ctx.onTitles) ctx.onTitles(); else redraw();
    },
    /** One of them goes in the box with its reason, and both are theirs to change. A reason they wrote themselves stays. */
    walkTitlePick(name) {
      const d = state.design, x = ((walkOf(state).titles || {}).list || []).find((y) => y.name === name);
      if (!x) return;
      state.gameName = x.name;
      d.nameAuto = false;
      if (!String(d.nameWhy || '').trim() || d.nameWhy === d.nameWhyFrom) d.nameWhy = d.nameWhyFrom = x.why;
      d.nameWhyFor = x.name;
      on.touched(); on.save(); redraw();
    },
    walkTitleType(text) { state.gameName = String(text || '').slice(0, 60); state.design.nameAuto = false; state.design.nameWhyFor = state.gameName.trim(); on.touched(); },
    walkTitleWhy(text) { state.design.nameWhy = String(text || '').slice(0, MAX_NAME_WHY); state.design.nameWhyFor = String(state.gameName || '').trim(); on.save(); },

    walkSketching: (who = 'hero') => Boolean(drawing[who]),

    /** Can this copy draw? Asked once a visit, as the walk begins, so the page count is right from the first page. */
    async walkSketchStatus() {
      if (state.sketches) return;
      state.sketches = { on: false, count: 6 };
      const got = await on.getJson('/api/character-sketch').catch(() => null);
      if (!got || !got.on) return;
      state.sketches = { on: true, count: Number(got.count) || 6 };
      if (state.screen === 'design') redraw();
    },

    /** May a title show its picture while it is pointed at? Asked once a visit; until it says yes there is only the search link. */
    async walkTitlePictures() {
      if (state.titlePictures) return;
      state.titlePictures = { on: false };
      const got = await on.getJson('/api/title-pictures').catch(() => null);
      if (!got || got.on !== true) return;
      state.titlePictures = { on: true };
      if (ctx.onScene) ctx.onScene();
    },

    /** One sheet of sketches. Costs money each time, so only ever from a button. The one picked stays until another is. */
    async walkSketch({ more = false, who = 'hero' } = {}) {
      /* The enemies are found in an asset pack, never drawn. */
      if (who === 'mobs') return;
      if (drawing[who]) return;
      const at = CAST[who];
      const w = walkOf(state);
      const design = state.design;
      const record = on.record();
      const c = lookContext(record);
      const words = wordsOf(state, who);
      drawing[who] = {};
      if (state.walkStep === at.draw) on.render();
      const foe = who === 'foe' ? foeOf(archOf(data), design) : null;
      const crowd = who === 'crowd';
      const many = who === 'mobs' || who === 'people';
      if (many) await actions.walkCastRead(w[at.words]);
      if (state.design !== design) { drawing[who] = null; return; }
      const types = many ? typesOf(w, who) : [];
      const kinds = crowd ? [{ name: (w.crowdPick || {}).title || '', does: words, look: (w.crowdPick || {}).varies || '' }] : types.map((x) => (who === 'people' ? { name: x.title, does: x.text, look: x.look || '', body: x.body || null } : { name: x.title, look: x.text, does: x.does, job: x.job, body: x.body || null }));
      const got = await within(200000,
        on.postJson('/api/character-sketch', { ...(who === 'hero' ? { gender: genderOf(design) } : {}), hero: words, ...(many || crowd ? {} : { typed: actions.walkIdeaBase(who) }), who: many || crowd ? who : foe ? 'enemy' : 'hero', own: String(ownLook(design) || '').trim(), literal: design.lookNot || [], look: briefOf(record), chosen: chosenLook(record), ...(crowd ? { crowd: w.crowdWho || '', cast: design.castText || '', body: ((readFor(w, design.castText) || []).find((x) => sameName(x.name, w.crowdWho)) || {}).body || bodyIn(w.crowdWho || '') } : {}), style: design.artStyle || null, palette: design.palette || null, ...(many || crowd ? { kinds, player: wordsOf(state, 'hero') } : {}), ...(who === 'people' ? { them: (meets(archOf(data), design) || {}).them, cast: design.castText || '', ...dressed(state) } : {}), foes: who === 'people' || crowd || w.mobSkip ? '' : String(w.mobOwn || '').trim(), like: likeOf(design), desc: design.desc || '', place: c.place, words: c.words, setting: c.setting, themes: c.themes, tone: c.tone, age: c.age, looks: lookGiven(design) ? [] : lookPicks(ctx.lib, w.picks).map((x) => x.id), more }).catch(() => null));
      let pics = null;
      if (got && got.ok) pics = await on.cutSheet(got.image, got.boxes).catch(() => null);
      drawing[who] = null;
      if (state.design !== design) return;
      const old = w[at.sketch] || {};
      if (pics && pics.length && crowd) w[at.sketch] = { words: crowdKey(w), pics, names: got.names || [], info: got.info || [], keep: true, original: Boolean(got.original), toned: cleanToned(got.toned), why: null };
      else if (pics && pics.length && many) {
        const keyed = types.map((x) => ({ name: x.title, key: `${x.title}: ${x.text}` }));
        const info = (got.info || []).map((x) => ({ ...x, of: (drawnFor(keyed, x.name, (keyed[x.of - 1] || {}).key) || {}).key || null }));
        w[at.sketch] = { words: mobKey(types), pics, names: got.names || [], info, kept: old.kept || [], original: Boolean(got.original), toned: cleanToned(got.toned), why: null };
      } else if (pics && pics.length) w[at.sketch] = { words, pics, names: got.names || [], pick: old.pick || null, original: Boolean(got.original), toned: cleanToned(got.toned), why: null };
      else w[at.sketch] = { ...old, why: (got && !got.ok && got.reason) || 'failed' };
      on.save();
      if (state.screen === 'design' && walkStepOf(data, state) === at.draw) on.render();
    },

    /**
     * The picture of their own place. It is drawn once by itself for these words, the first time the page is seen; after that only from a
     * button, whatever is changed. Nothing waits for it. `more` is another corner of the same place.
     */
    async walkWorldDraw({ auto = false, more = false } = {}) {
      const design = state.design;
      const w = walkOf(state);
      if (drawing.world || !(state.sketches && state.sketches.on) || !lookGiven(design) || (auto && worldPicAsked(design))) return;
      const record = on.record();
      const from = drawnFrom(design, record);
      drawing.world = from;
      w.worldAsked = from.words;
      w.worldWhy = null;
      on.save();
      if (!auto) redraw();
      const got = await within(120000, on.postJson('/api/character-sketch', { ...worldPicBody(design, record), more }).catch(() => null));
      const src = got && got.ok ? await on.cutPicture(got.image).catch(() => null) : null;
      drawing.world = null;
      if (state.design !== design) return;
      if (got && got.lookBrief && drawnFrom(design, on.record()).words === from.words) { drawing.world = from; actions.walkLookLead(got.lookBrief); drawing.world = null; }
      if (src) w.worldPic = { src, from };
      else w.worldWhy = (got && !got.ok && got.reason) || 'failed';
      on.save();
      if (state.screen === 'design' && walkStepOf(data, state) === 'found') redraw();
    },
    /** Drawn for these words right now? */
    walkWorldDrawing: () => Boolean(drawing.world),
    walkNudges() {
      const w = walkOf(state);
      /* With an art style of their own the words are what to change; a button would go against them. */
      if (state.design.artText) return [];
      const { main, more } = worldAnswers(ctx.lib, state, on.record());
      return nudgesFor(on.record(), (field) => (w.nudged || {})[field] || ([...main, ...more].find((x) => x.key === field) || {}).source === 'guess');
    },
    /** "Darker": the answer above changes and is theirs now. The picture waits for its own button. */
    walkNudge(id) {
      const x = actions.walkNudges().find((n) => n.id === id);
      if (!x) return;
      const w = walkOf(state);
      const d = state.design;
      d[x.field] = x.to;
      d.confirmed = { ...d.confirmed, [x.field]: true };
      w.nudged = { ...(w.nudged || {}), [x.field]: true };
      settle();
      on.touched();
      on.save();
      redraw();
    },
    walkPicOld: () => worldPicOld(state.design, on.record()),

    walkSketchPick(i, who = 'hero') {
      const s = walkOf(state)[CAST[who].sketch];
      const src = s && s.pics && s.pics[i];
      if (!src) return;
      if (who === 'mobs' || who === 'people') {
        const now = s.kept || [];
        const x = (s.info || [])[i] || {};
        if (now.some((k) => k.src === src)) s.kept = now.filter((k) => k.src !== src);
        else if (now.length < (who === 'people' ? MAX_PEOPLE : MAX_MOBS)) s.kept = [...now, { src, name: x.name || s.names[i] || (who === 'people' ? 'Somebody else' : 'Enemy'), look: x.look || '', does: x.does || '', job: x.job || null, of: x.of || null }];
        on.touched();
        on.save();
        redraw();
        return;
      }
      s.pick = s.pick === src ? null : src;
      on.touched();
      on.save();
      redraw();
    },

    /**
     * Read the boxes. One AI call for all of it: the place, the subject, the characters, the look and the order of the pictures. Nothing is
     * asked again while the words stay the same. When the AI is off or does not answer, plain word rules stand in and the page says so.
     */
    async walkRead({ again = false } = {}) {
      const w = walkOf(state);
      const design = state.design;
      const key = readKey(design);
      if (!again && (!needsReading(state) || reading === key)) return;
      const run = (runs.read += 1);
      const words = { where: String(design.worldText || '').trim(), play: String(design.playText || '').trim(), look: String(design.lookText || '').trim(), desc: String(design.desc || '').trim() };
      const before = w.read ? JSON.parse(w.read.key) : null;
      if (again) w.read = null;
      const take = (got, ai) => {
        /* What was picked for the old words goes with them. */
        const newPlay = Boolean(before) && (before[3] || '') !== words.play;
        if (before) releaseWorld(design, { where: before[0] !== words.where, play: newPlay, look: before[1] !== words.look });
        for (const f of Object.keys(w.took || {})) delete design.confirmed[f];
        w.took = {};
        applyWorld(design, ctx.lib, got, { age: (design.route || {}).age || null, newPlay });
        w.read = { key, ai, said: got.said || {}, place: got.place || null, setting: got.setting || null, settings: got.settings || [], themes: got.themes || [], ranked: got.pictures || [] };
        w.match = null;
        w.nudged = {};
        settle();
        on.touched();
        on.save();
      };
      /* Not a word to go by: nothing to ask the AI. */
      if (!words.where && !words.play && !words.look && !words.desc) { take(readWorldWords(ctx.lib, words), 'none'); return; }
      reading = key;
      readSince = Date.now();
      if (again) on.render();
      const c = lookContext(on.record());
      const body = { ...words, own: String(ownLook(design) || '').trim(), literal: design.lookNot || [], like: String(design.playsLike || (design.route || {}).playsLike || '').slice(0, 500), tone: c.tone, age: c.age };
      const onFound = () => state.screen === 'design' && walkMain(walkStepOf(data, state)) === 'found';
      let missed = null;
      const got = await askAgain((said) => on.postJson('/api/read-world', said ? { ...body, gaveUp: said } : body), {
        /* Refused and switched off are answers: asking again changes neither. */
        good: (x) => Boolean(x && x.ok && (!x.reason || x.reason === 'unsafe' || x.reason === 'off')),
        note: (x) => { missed = x; },
        /* Later than everything, and the page still says there was no answer: here it is after all. */
        late: (x) => { if (run === runs.read && state.design === design && readKey(design) === key && w.read && w.read.ai === 'failed' && !x.reason && onFound()) { take(x, 'ok'); on.render(); } }
      });
      if (run !== runs.read) return;
      reading = null;
      /* The page is about to say that there was no answer: the server's log says why. */
      if (missed && !(got && got.ok && (!got.reason || got.reason === 'unsafe' || got.reason === 'off'))) Promise.resolve(on.postJson('/api/read-world', { gaveUp: { ...missed, last: true } })).catch(() => null);
      if (state.design !== design || readKey(design) !== key) return;
      const ok = got && got.ok && !got.reason;
      /* Refused: nothing is made of the words, by the AI or by the plain rules. They stay in the boxes. */
      if (got && got.reason === 'unsafe') take({}, 'unsafe');
      else take(ok ? got : readWorldWords(ctx.lib, words), ok ? 'ok' : got && got.reason === 'off' ? 'off' : 'failed');
      if (state.screen === 'design' && walkMain(walkStepOf(data, state)) === 'found') on.render();
      if (!ok || !got.lookLater) return;
      await actions.walkArtAgain();
    },

    /** How long the boxes have been being read, in milliseconds. */
    walkReadFor: () => (reading ? Date.now() - readSince : 0),

    /** The pictures follow the answers. No request: the reading already put them in order. */
    walkPictures() {
      const w = walkOf(state);
      if (w.match && w.match.key === matchKey(on.record())) return;
      settle();
      w.match = freshPictures(ctx.lib, state, on.record());
    },

    /** Six more: the ones picked stay. No new request. */
    walkOthers() {
      const w = walkOf(state);
      const m = w.match;
      if (!m) return;
      const picks = lookPicks(ctx.lib, w.picks).map((x) => x.id);
      const ids = picturesToShow(ctx.lib, on.record(), { ranked: m.ranked, picks, seen: m.seen });
      const round = ids.some((id) => !picks.includes(id) && m.seen.includes(id));
      w.match = { ...m, ids, seen: round ? ids : [...new Set([...m.seen, ...ids])] };
      redraw();
    },

    walkPick(id) {
      const w = walkOf(state);
      const now = lookPicks(ctx.lib, w.picks).map((x) => x.id);
      const next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id].slice(0, MAX_PICKS);
      w.picks = next.join();
      settlePicks(state.design, ctx.lib);
      settle();
      on.touched();
      redraw();
    }
  };
  return Object.assign(actions, lookActions(ctx, on, { redraw }));
}

/** Words for somebody being there that say nothing of what they look like. */
const NO_LOOK = /^(rivals?|enem(y|ies)|monsters?|villains?|boss(es)?|other|players?|racers?|bad|evil|guys|computer|many|lots)$/;
/** One of a kind, so not an everyday enemy. */
const BOSSY = /\b(boss|king|queen|lord|overlord|emperor|empress|leader|mastermind|dictator|professor|doctor|dr|captain|general|the (?:last|great|giant|evil) \w+)\b/i;

/** Does this rating and world rule a picture out? For the tests. */
export const pictureClashes = (look, design) => moodClashes(look.mood, lookContext(design));
