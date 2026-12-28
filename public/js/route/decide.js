/**
 * decide.js - what the guide still has to ask (2026-12-27, Edward: "only pick out the ones that we don't know the answers to in order
 * for them to go through manually and select").
 *
 * The rule, in one place so it is easy to change:
 *   1. An answer the creator gave, or that their own words say, is never asked and never changed.
 *   2. An answer known from a game they named, or the AI's best answer, is used and marked as a guess on the review screen. Being a
 *      guess is not a reason to ask.
 *   3. A question is asked only when there is no answer, or two are about as likely, AND the choice would change the design document a
 *      lot (IMPACT at least ASK_FROM). Everything else keeps its best guess or its usual answer.
 *   4. Never more than MOST_ASKED questions, the ones that change the most first.
 *
 * Answering the kind of game settles most of the rest: every kind has a full answer sheet (kinds.js), so the list is worked out again
 * after each answer and gets shorter, not longer.
 *
 * Pure: no DOM, no network.
 */

/** How much the design changes with the answer. Anything not named here is 0: it is never asked. */
export const IMPACT = {
  pack: 9, players: 8, sides: 7, activity: 5, worldShape: 4, win: 4, view: 4, control: 4, time: 4, failure: 3,
  session: 2, business: 2, difficulty: 1, save: 1
};
/** The first question a kind of game brings ("Who do you play against?") decides what sort of that kind it is. */
export const OWN_IMPACT = 4;
/** The least impact worth a question. */
export const ASK_FROM = 3;
/** The most questions asked: when a game is named, when none is, and for a quick sketch. */
export const MOST_ASKED = { named: 3, open: 5, sketch: 3 };

export const impactOf = (key, firstOwn = null) => (key === firstOwn ? OWN_IMPACT : IMPACT[key] || 0);

/** Words that say nothing about which game it is. */
const EMPTY = new Set('a an the and or of in on at to for with from by is are be it its this that my your our their you i we they me who which where what when just really very some something anything any one like similar style kind sort type game games gaming video play playing plays played player players fun cool nice good great best awesome make making made want wants would build create creating new simple easy small big little please idea about can could will people friends friend together'.split(' '));

/** How many words of a description say something about the game itself. */
export const tellingWords = (text) => new Set(String(text || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !EMPTY.has(w))).size;

/** Under this many telling words, with no game named, the kind of game and who plays are a coin toss. */
export const VAGUE_BELOW = 5;
export const isVague = (text, games = 0) => !games && tellingWords(text) < VAGUE_BELOW;

/** The creator's words say how many play, or who with. */
export const saysPlayers = (text) => /\b(solo|single[- ]?player|multi[- ]?player|co-?op|online|friends?|together|everyone|versus|vs|pvp|team|teams|squads?|alone|by yourself|\d+ ?(v|vs) ?\d+|(\d+|two|three|four|five|six|eight|ten|twelve|sixteen|hundred)[ -](other )?(players?|people|friends))\b/i.test(String(text || ''));

const NUMBER = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, sixteen: 16, twenty: 20, thirty: 30, fifty: 50, hundred: 100 };
const N = `(\\d{1,3}|${Object.keys(NUMBER).join('|')})`;
const num = (w) => NUMBER[String(w).toLowerCase()] || Number(w) || 0;
/** How many play at once, when the words give the number ("eight players", "two teams of five", "4v4", "me and three friends"), or null. */
export function playerNumber(text) {
  const t = String(text || '').toLowerCase();
  let m = t.match(new RegExp(`\\b${N} (?:teams|squads|crews|sides) of ${N}\\b`));
  if (m) return num(m[1]) * num(m[2]);
  m = t.match(/\b(\d{1,2}) ?(?:v|vs|versus) ?(\d{1,2})\b/);
  if (m) return Number(m[1]) + Number(m[2]);
  m = t.match(new RegExp(`\\b(?:you|me|yourself) and ${N} (?:other )?(?:friends|players|people|mates)\\b`));
  if (m) return num(m[1]) + 1;
  m = t.match(new RegExp(`(?<!\\b(?:teams|squads|crews|groups|sides) of )\\b${N} (?:players?|people)\\b(?! (?:per|on each|on a|in each|a) (?:team|side|squad))`));
  return m && num(m[1]) ? num(m[1]) : null;
}

/**
 * The questions still open, the most important first: [{ key, why: 'unknown' | 'either', impact }]. `facts` answers, for a key,
 *   known(key)  true when the creator, their words, a named game or the AI settled it
 *   doubt(key)  'unknown', 'either' or null
 * `keys` are the questions this design has (their conditions hold); `firstOwn` the kind of game's first question.
 */
export function openQuestions(keys, doubt, firstOwn = null) {
  return keys
    .map((key, i) => ({ key, impact: impactOf(key, firstOwn), i }))
    .filter((x) => x.impact >= ASK_FROM)
    .map((x) => ({ ...x, why: doubt(x.key) }))
    .filter((x) => x.why)
    .sort((x, y) => y.impact - x.impact || x.i - y.i);
}
