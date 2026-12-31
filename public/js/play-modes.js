/**
 * play-modes.js - who plays with whom, and where: alone, on one screen or online, together or against each other (2026-12-31, the owner: "couch co-op
 * gets considerably less players, whereas solo play can get a lot more. So it needs to be a new setting").
 *
 * Any mix of the five, and always at least one. The answer lives on the route as `route.v2.modes` (a list of ids), with `route.v2.modesGuess` true while
 * it is only Forge's guess; route/v2-route.js `playModes(route)` reads it, and works one out for a game saved before there was such an answer. How many
 * play at once stays the band (`route.band`) and who is on whose side stays the `sides` answer: v2-route.js keeps the three in step.
 *
 * Pure: no DOM, no imports of the route.
 */

export const PLAY_MODES = [
  { id: 'solo', label: 'Solo', note: 'One player on their own.', like: 'Hades, Celeste' },
  { id: 'couch-coop', label: 'Couch co-op', note: 'Together, on one screen.', like: 'Overcooked! 2, It Takes Two' },
  { id: 'couch-versus', label: 'Couch versus', note: 'Against each other, on one screen.', like: 'Mario Kart, Street Fighter' },
  { id: 'online-coop', label: 'Online co-op', note: 'Together, each on their own screen.', like: 'Deep Rock Galactic' },
  { id: 'online-pvp', label: 'Online PvP', note: 'Against other players, each on their own screen.', like: 'Fortnite, Rocket League' }
];
const ORDER = PLAY_MODES.map((m) => m.id);
export const cleanModes = (list) => ORDER.filter((id) => (Array.isArray(list) ? list : []).includes(id));

export const hasCouch = (modes) => modes.some((m) => m.startsWith('couch'));
export const hasOnline = (modes) => modes.some((m) => m.startsWith('online'));
export const hasCoop = (modes) => modes.some((m) => m.endsWith('coop'));
export const hasVersus = (modes) => modes.some((m) => m === 'couch-versus' || m === 'online-pvp');
export const onlySolo = (modes) => modes.length === 1 && modes[0] === 'solo';
const mode = (place, versus) => (place === 'couch' ? (versus ? 'couch-versus' : 'couch-coop') : versus ? 'online-pvp' : 'online-coop');

/** "Solo or couch co-op", "Couch co-op only", "Online only: co-op and PvP". */
export function modesText(list) {
  const modes = cleanModes(list);
  if (!modes.length) return '';
  const solo = modes.includes('solo'), couch = modes.filter((m) => m.startsWith('couch')), online = modes.filter((m) => m.startsWith('online'));
  const kinds = (ms) => ms.map((m) => ({ 'couch-coop': 'co-op', 'couch-versus': 'versus', 'online-coop': 'co-op', 'online-pvp': 'PvP' }[m])).join(' and ');
  if (modes.length === 1) return `${solo ? 'Solo' : `${couch.length ? 'Couch' : 'Online'} ${kinds(modes)}`} only`;
  if (!solo && !couch.length) return `Online only: ${kinds(online)}`;
  if (!solo && !online.length) return `Couch only: ${kinds(couch)}`;
  /* The same on the sofa and online is said once. */
  const same = couch.length && online.length && hasCoop(couch) === hasCoop(online) && hasVersus(couch) === hasVersus(online);
  const parts = same ? [`couch and online ${kinds(couch)}`] : [couch.length ? `couch ${kinds(couch)}` : '', online.length ? `online ${kinds(online)}` : ''].filter(Boolean);
  if (solo) parts.unshift('solo');
  const text = parts.length > 2 ? `${parts.slice(0, -1).join(', ')} or ${parts[parts.length - 1]}` : parts.join(' or ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/* ------------------------------- what the words say ------------------------------- */

const COUCH = /\b(?:(?:couch|sofa)[- ]+(?:co-?op|versus|vs|pvp|multiplayer|play|games?|party|competition|\w+ (?:game|racer))|(?:couch|sofa)\b(?=[^.]{0,12}\b(?:only|or online|and online)\b)|split[- ]?screen|shared?[- ](?:screen|tv|telly)|same[- ](?:screen|sofa|couch|tv|telly|device|console|keyboard)|(?:one|single)[- ](?:screen|tv|telly|console|keyboard) (?:multiplayer|co-?op|versus|together|for (?:two|2|three|3|four|4))|(?:around|share|sharing|gathered (?:at|round|around)) (?:one|a|the) (?:tv|telly|screen|sofa|couch)|local (?:co-?op|multiplayer|versus|pvp)|hot[- ]?seat|pass[- ]and[- ]play|second controller)\b/gi;
/** "On the sofa" is where they play when people are playing there: a cat asleep on one is not. */
const ON_SOFA = /\b(?:on|from) (?:one|the same|a|the|your|our|my) (?:sofa|couch|settee)\b/gi;
const PEOPLE = /\b(?:family|families|friends?|mates|players?|play(?:ed|ing)?|siblings|parents?|party|race|racing|racer|compete|together|co-?op)\b/i;
const ONLINE = /\b(?:online(?! (?:shop|store|dating|bank|forum|leader|score|high|rank|chat|market|order|seller|review|blog|video|article|date))|over the internet|matchmaking|cross[- ]?play|mmo(?:rpg)?)\b/gi;
const NO = /\b(?:no|not|never|without|isn't|not an?|don't (?:want|need)|nothing)\s+(?:\w+\s+){0,2}$/i;
const OFFLINE = /\b(?:offline|no internet)\b/i;
const TOGETHER = /\b(?:co-?op(?:erative(?:ly)?)?|(?:play|playing|work|working) together|same (?:side|team)|help each other|together against|team up)\b/i;
const AGAINST = /\b(?:versus|pvp|(?:against|race|racing|beat|fight|battle|outrun|sabotage|knock) (?:each other|one another|(?:your |my |other |real )?(?:friends|family|players|people|brother|sister|siblings))|each other to (?:win|death)|everyone for (?:themselves|himself|herself)|head[- ]to[- ]head|last (?:one|player|team|person|squad) standing|battle royale)\b/i;
const SOLO = /\b(?:solo|single[- ]?player|(?:play|playable|playing) (?:it )?alone|by (?:yourself|myself)|on (?:your|my) own|one player)\b/i;
const NO_SOLO = /\b(?:no|not|never|without|isn't) (?:a |any )?(?:solo|single[- ]?player)\b/i;

/** Is it said, said no to, or not mentioned? The first mention that is not a "no" counts. */
function mentions(re, text) {
  let no = false;
  for (const m of text.matchAll(re)) { if (NO.test(text.slice(Math.max(0, m.index - 30), m.index))) no = true; else return { yes: m[0], no }; }
  return { yes: '', no };
}

/** What the words say about it: { couch, online (true, false or null), coop, versus, solo, only, quote }. */
export function modesSaid(words) {
  const text = String(words || '').replace(/[’]/g, "'").replace(/\s+/g, ' ');
  const clear = mentions(COUCH, text), couch = clear.yes || clear.no || !PEOPLE.test(text) ? clear : mentions(ON_SOFA, text), online = mentions(ONLINE, text);
  return {
    couch: couch.yes ? true : couch.no ? false : null,
    online: online.yes ? true : online.no || OFFLINE.test(text) ? false : null,
    coop: TOGETHER.test(text), versus: AGAINST.test(text), solo: SOLO.test(text) && !NO_SOLO.test(text), noSolo: NO_SOLO.test(text),
    only: /\b(?:couch|sofa|online|co-?op|versus|pvp|split[- ]?screen|local multiplayer)(?: play| co-?op| pvp| versus)?[- ]only\b|\bonly (?:on (?:the|one) )?(?:couch|sofa|online|co-?op|split[- ]?screen)\b/i.test(text),
    quote: couch.yes || online.yes
  };
}

const PLACE_OF = { solo: 'solo', couch: 'couch', 'online-small': 'online', 'online-large': 'online', massive: 'online' };
const VERSUS_SIDES = new Set(['ffa', 'teams', 'duel', 'asymmetric', 'secret']);
/** Can this answer to "together or against each other" be true with these modes? Crews in a bigger world are both. */
export const sidesFit = (sides, modes) => !sides || onlySolo(modes) || sides === 'crews' || (VERSUS_SIDES.has(sides) ? hasVersus(modes) : hasCoop(modes));

/**
 * Forge's guess, the words first, then the game they named, then the kind of game.
 *   words     what they typed
 *   band      how many play at once (route BANDS id), which has been settled already and stands
 *   sides     the answer to "together or against each other", `sidesFirm` when it is theirs
 *   named     every way the game they named is played (question-answers.json ids), `kind` the same for the kind of game
 * Returns { modes, conf: 'said' | 'game' | 'kind' | 'likely', why }.
 */
export function guessModes({ words = '', band = null, sides = null, sidesFirm = false, named = [], kind = [] }) {
  if (band === 'solo') { const all = (list) => list.length > 0 && list.every((x) => x === 'solo'); return { modes: ['solo'], conf: all(named) ? 'game' : all(kind) ? 'kind' : 'likely', why: '' }; }
  const said = modesSaid(words);
  const list = named.length ? named : kind;
  const usual = list.map((x) => PLACE_OF[x]).filter(Boolean);
  let places = [], conf = named.length ? 'game' : kind.length ? 'kind' : 'likely', why = '';
  if (said.couch || said.online) {
    places = [said.couch ? 'couch' : '', said.online ? 'online' : ''].filter(Boolean);
    conf = 'said';
    why = `You wrote "${said.quote}"`;
  } else {
    places = [...new Set(usual)].filter((p) => p !== 'solo' && said[p] !== false);
    /* A crowd is not on one sofa. */
    if (band === 'big' || band === 'lobby') places = places.filter((p) => p !== 'couch' || (band === 'lobby' && (named.length > 0 || !usual.includes('online'))));
    if (!places.length) { places = [said.online === false ? 'couch' : 'online']; conf = 'likely'; }
  }
  const versusSide = VERSUS_SIDES.has(sides), both = sides === 'crews';
  let coop = sidesFirm && !both ? !versusSide : said.coop, versus = sidesFirm && !both ? versusSide : said.versus;
  if (!coop && !versus) { coop = both || !versusSide; versus = both || versusSide; }
  const alone = said.solo || (!said.only && !said.noSolo && band !== 'big' && usual.includes('solo'));
  const modes = cleanModes([...(alone ? ['solo'] : []), ...places.flatMap((p) => [coop ? mode(p, false) : '', versus ? mode(p, true) : ''])]);
  return { modes, conf, why };
}

/** The same places, now all together or all against each other: when the answer about sides changed. */
export function turnModes(modes, versus) {
  return cleanModes([...(modes.includes('solo') ? ['solo'] : []), ...(hasCouch(modes) ? [mode('couch', versus)] : []), ...(hasOnline(modes) ? [mode('online', versus)] : [])]);
}

/** How the modes read as answers to the hidden "How many people play at once, and where are they?" (questions.json `players`). */
export const playersFor = (modes, online) => [...(modes.includes('solo') ? ['solo'] : []), ...(hasCouch(modes) ? ['couch'] : []), ...(hasOnline(modes) ? [online === 'solo' ? 'online-small' : online] : [])];
