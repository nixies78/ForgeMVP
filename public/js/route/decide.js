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
 *   5. Short is not vague (2026-12-29: "mario cart" and "race other players" brought the questions back). A game they named, in any
 *      spelling, settles the kind; so do plain words for one ("tower defence", "play football"). kindIsClear decides that from what was
 *      typed, so it does not hang on how a model labels its own doubt.
 *
 * Answering the kind of game settles most of the rest: every kind has a full answer sheet (kinds.js), so the list is worked out again
 * after each answer and gets shorter, not longer.
 *
 * Pure: no DOM, no network.
 */

/** How much the design changes with the answer. Anything not named here is 0: it is never asked. */
export const IMPACT = {
  pack: 9, players: 8, sides: 7, activity: 5, worldShape: 4, win: 4, view: 4, control: 4, time: 4, failure: 3,
  /* Who the player plays, and how much story: asked only when the AI itself could not tell (v2-route.js doubtOf). */
  hero: 3, story: 3, session: 2, business: 2, difficulty: 1, save: 1
};
/** The first question a kind of game brings ("Who do you play against?") decides what sort of that kind it is. */
export const OWN_IMPACT = 4;
/** The least impact worth a question. */
export const ASK_FROM = 3;
/** The most questions asked before "Here's your game". */
export const MOST_ASKED = 2;

export const impactOf = (key, firstOwn = null) => (key === firstOwn ? OWN_IMPACT : IMPACT[key] || 0);

/** Words that say nothing about which game it is. */
const EMPTY = new Set('a an the and or of in on at to for with from by is are be it its this that my your our their you i we they me who which where what when just really very some something anything any one like similar style kind sort type game games gaming video play playing plays played player players fun cool nice good great best awesome make making made want wants would build create creating new simple easy small big little please idea about can could will people friends friend together idk dont don\'t know not sure whatever maybe popular kids kid children child everyone everybody anyone other others person im i\'m its it\'s'.split(' '));

/** How many words of a description say something about the game itself. */
export const tellingWords = (text) => new Set(String(text || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !EMPTY.has(w))).size;

/** A kind's own name in the words scores this much (kinds.js `words`): "tower defence", "a racing game". */
const NAMES_KIND = 5;
/** A wide word for it ("a shooter", "a horror game") scores one less: that settles the kind only when the AI thinks of the same sort. */
const HINTS_KIND = 4;
/** With this many telling words the AI's answer has something to stand on. */
const ENOUGH_WORDS = 3;

/** The kind the words name outright, or null: well ahead of any kind that plays differently. `scores` is suggest.js kindScores. */
export function kindInWords(scores, least = NAMES_KIND) {
  const first = scores[0];
  if (!first || first.score < least) return null;
  const rival = scores.find((x) => x.arch.pack !== first.arch.pack);
  return !rival || first.score - rival.score >= 2 ? first.arch : null;
}

/**
 * Is the kind of game settled by what was typed? `games`: how many they named; `kind`: the AI's answer, or null when there is none;
 * `unsure`: the AI says another is about as likely, which counts only when the words do not name a kind themselves.
 */
export function kindIsClear(text, { games = 0, scores = [], kind = null, unsure = false } = {}) {
  if (games || kindInWords(scores)) return true;
  if (!kind) return false;
  const hinted = kindInWords(scores, HINTS_KIND);
  if (hinted && scores.some((x) => x.arch.id === kind && x.arch.pack === hinted.pack)) return true;
  if (unsure) return false;
  const agreed = (scores.find((x) => x.arch.id === kind) || { score: 0 }).score;
  const said = tellingWords(text);
  return said >= ENOUGH_WORDS || agreed >= 3 || (said > 1 && agreed > 1);
}

const PALS = '(?:mates?|friends?|pals?|buddies|brothers?|sisters?|siblings|famil(?:y|ies)|mum|mom|dad|kids|children|class|classmates|colleagues?|housemates|flatmates|partner|wife|husband|grand\w+)';
/** "Race other players", "play with my brother", "me and my mates": more than one, whatever number. */
export const saysOthers = (text) => new RegExp(`\\b(other|real|against|versus|vs) (human |real )?(players?|people|humans)\\b|\\b(each other|one another|opponents?)\\b|\\bwith (my |our |the |some |a |a few |your )?(whole )?${PALS}\\b|\\b(?:me|us) (?:and|n|&) (?:my |our |the |some |a few |a couple of |\\w+ )?(?:\\w+ )?${PALS}\\b|\\b(?:my|our) (?:\\w+ )?${PALS} and (?:me|i|us)\\b`, 'i').test(String(text || ''));

/** On your own, in so many words; not sharks that "leave you alone". */
export const saysAlone = (text) => /\b(solo|single[- ]?player|(?:play|playing|survive|all|you'?re|you are) alone|by (?:yourself|myself|themselves)|on your own|(?:one|1) player|just (?:me|you)(?! and)|only (?:for )?(?:one|1) player)\b/i.test(String(text || '')) && !/\b(?:not|or|and) (?:solo|single[- ]?player)\b/i.test(String(text || ''));

/** The words say how many play, or who with. "Keep the band together" and a team in the story do not. */
export const saysPlayers = (text) => saysOthers(text) || saysAlone(text) || playerNumber(text) !== null
  || /\b(multi[- ]?player|co-?op|cooperative|online(?! (?:shop|store|dating|bank|forum|leader|score|high|rank|chat|market|order|seller|review|blog|video|article|date))|versus|vs|pvp|(?:two|three|four|both|rival|opposing|\d+) teams|teams? (?:vs|versus|against|game|shooter|sport)|teams of|squads of|(?:other|my|your) team|\d+ ?(v|vs) ?\d+|(?:for|play\w*|invite|bring|between|\d|two|three|four|five|six|eight) (?:\w+ )?friends?|friends? (?:play|join|can|together|against|vs|race)|(?:play|playing|played|playable|online|team up|work|fight|build|explore|survive|escape|cook) (?:\w+ ){0,2}together|everyone (?:plays|races|against|for themselves)|(\d+|two|three|four|five|six|eight|ten|twelve|sixteen|hundred)[ -](other )?(players?|people|friends|mates))\b/i.test(String(text || ''));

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
  m = t.match(new RegExp(`\\b(?:you|me|yourself) (?:and|with|plus) (?:my |your )?${N} (?:other )?(?:\\w+ )?${PALS.replace('mates?', '(?:mates?|players?|people)')}\\b`));
  if (m) return num(m[1]) + 1;
  /* "4 of us", "2 to 4 of us": the most there are. Not "one of us is the killer". */
  m = t.match(new RegExp(`\\b(?:${N} ?(?:-|to|or) ?)?${N} of us\\b(?! (?:is|are|was|were|has|have|will|must|secretly)\\b)`));
  if (m && num(m[2]) > 1) return num(m[2]);
  m = t.match(new RegExp(`\\bup to ${N} (?:\\w+ )?(?:friends|mates)\\b`));
  if (m) return num(m[1]);
  m = t.match(new RegExp(`(?<!\\b(?:teams|squads|crews|groups|sides) of )\\b${N} (?:play\\w{0,2}rs?|people)\\b(?! (?:per|on each|on a|in each|a) (?:team|side|squad))`));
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
