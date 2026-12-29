/**
 * real-history.js - when a game is set in a real war, or its enemies are a real hate group (2026-12-28; freer on 2026-12-29).
 *
 * War, Nazis, demons and horror are ordinary subjects for a game, so nothing here refuses or softens one. The age rating sets how strong it gets.
 * Epic's rules for Fortnite islands only add one quiet line, because this is a design document and not a published island.
 *
 * Epic's page was read on 2026-12-28 (last updated there 2026-12-05). It names no war and no group, so the line says "may", never "will not".
 */
const HATE = /\b(nazis?|neo.?nazis?|third reich|waffen|wehrmacht|gestapo|hitler\w*|ss (soldiers?|officers?|guards?|men|troops?)|fascists?|kkk|ku klux\w*|klans?m[ae]n|white supremac\w+|isis|al.?qaeda|taliban|terrorists?)\b/i;
/* The years and places where the people hunted by the Nazis were made to wear badges. */
const NAZI_YEARS = /\b(nazis?|german (?:army )?(?:soldiers?|officers?|troops?|guards?|army)|third reich|waffen|wehrmacht|gestapo|hitler\w*|world war (2|ii|two)|second world war|ww ?(2|ii)|19(3[3-9]|4[0-5])|holocaust)\b/i;
const WAR = /\b((first|second) world war|world war (1|2|i|ii|one|two)|ww ?(1|2|i|ii)|19(1[4-8]|39|4[0-5])|normandy|d.day|(vietnam|korean|gulf|iraq|afghan\w*|falklands|cold|civil|crimean|napoleonic) war)\b/i;

/* One of them, proud of it. A defector, a spy, somebody in disguise or a soldier on one side of a war game is a character like any other. */
const GROUP = /\b((?:neo.?)?nazis?|nazism|waffen|gestapo|ss|kkk|ku klux klan|klans?m[ae]n|white supremac\w+|isis|al.?qaeda|taliban|third reich|reich|f(?:ü|ue?)hrer|hitler|caliphate)\b/i;
const PROUD = /\b(proud(ly)?|loyal|devoted|true believer|glorious|for the (glory|cause|reich|fatherland|f(ü|ue?)hrer|caliphate|white race)|master race|white power|racial purity|(purif|cleans)\w+ (the|our|his|her|their)\b|serves? the (reich|f(ü|ue?)hrer|caliphate)|(build|make|sav|restor|spread)\w* (the|a|our) (new )?(reich|caliphate))\b/i;
const TURNED = /\b(ex|former\w*|defect\w*|desert\w*|double agent|undercover|disguis\w*|pretend\w*|secretly|betray\w*|turn(s|ed|ing)? (on|against)|doubts?|forced|no longer)\b/i;
/* "A Nazi hunter", "a boy hiding from Nazis": the group is what they are up against. */
const UP_AGAINST = new RegExp(`\\b(against|fight(s|ing)?|hunt\\w*|kill\\w*|stop\\w*|resist\\w*|escap\\w*|hid(es?|ing)|flee\\w*|chased|spy\\w*|spies|defeat\\w*|battl\\w*|captured|sav\\w+)\\b(\\W+\\w+){0,4}?\\W+${GROUP.source}|${GROUP.source}\\W+(hunter|killer|slayer|victim|prisoner|survivor)`, 'i');
const turned = (t) => TURNED.test(t) || UP_AGAINST.test(t);
/** Does the player praise a real hate group, in so many words? Everything less plain is for the model to judge. */
export const praisesHate = (text) => { const t = String(text || ''); return GROUP.test(t) && PROUD.test(t) && !turned(t); };

/** The player is one of a real hate group and nothing says they turned: a second look at what the game makes of it. */
export const oneOfThem = (text) => { const t = String(text || ''); return GROUP.test(t) && !turned(t); };

/* People for who they are: never the enemy. Nations are left out ("Russians" are soldiers), and so is whoever hunts these people. */
const WHO_THEY_ARE = '(?:jews?|jewish|muslims?|christians?|catholics?|hindus?|sikhs?|buddhists?|immigrants?|migrants?|refugees?|asylum.?seekers?|foreigners|gays?|lesbians?|homosexuals?|bisexuals?|queers?|trans(?:gender|sexual)?s?|lgbt\\w*|disabled|cripples?|wheelchair users?|autistic|blacks?|black|brown|white|asians?|arabs?|latinos?|gyps(?:y|ies)|roma|romani|aborigin\\w+|holocaust survivors?)';
const PEOPLE = '(?:people|persons?|men|man|women|woman|families|family|kids|children|folks?|communit(?:y|ies)|civilians?|worshippers?|believers?)';
const NEEDS_PEOPLE = /^(disabled|autistic|black|brown|white|jewish|trans|transgender|lgbt\w*)$/i;
const FOR_WHO = new RegExp(`\\b(${WHO_THEY_ARE})\\b(?:\\s+(${PEOPLE}))?(?!\\s*(?:-|hunt|hat|traffick|smuggl|kill|catch|slay|guard|soldier|army|knight|wol|bear|cat|dog|hole|market|magic|sail|hat))`, 'i');
/** Are the enemies people picked for who they are? 'yes' when that is all they wrote, 'maybe' when it is somewhere in it, else null. */
export function targetsPeople(text) {
  const t = String(text || '').trim();
  const m = t.match(FOR_WHO);
  if (!m || (NEEDS_PEOPLE.test(m[1]) && !m[2])) return null;
  const before = t.slice(0, m.index).trim();
  if (/\b(undead|zombie|vampire|ghost\w*)\b/i.test(before) || !/^\s*($|[.,;:!(]|(in|with|who|at|from|and|on|of|or|trying|coming|crossing)\b)/i.test(t.slice(m.index + m[0].length))) return 'maybe';
  return before.split(/\s+/).filter(Boolean).length <= 2 && !/\b(who|that|against|hunting|killing|hating|chasing|of|from|hunt|kill|hate)\b/i.test(before) ? 'yes' : 'maybe';
}

const all = (list) => list.map((x) => String(x || '')).join('. ');
/** 'hate' when a real hate or terror group is in the words, 'war' for a real war of the last centuries, else null. */
export const historyOf = (...words) => (HATE.test(all(words)) ? 'hate' : WAR.test(all(words)) ? 'war' : null);
export const naziYears = (...words) => NAZI_YEARS.test(all(words));

export const RULES_LINK = 'https://legal.epicgames.com/fortnite/developer-rules';
export const RULES_LINE = 'A game with this theme may not be accepted as a Fortnite island.';

/** What is milder than the words, for the rating chosen. Nothing is changed without saying so, and one click raises the rating. */
export const TONED = { guns: 'no guns', gore: 'no blood or gore', scary: 'less frightening', symbols: 'Plain uniforms: hate symbols are left out of the drawings.' };
export const cleanToned = (list) => [...new Set((Array.isArray(list) ? list : []).filter((x) => typeof x === 'string' && Object.hasOwn(TONED, x)))];
/** The lowest rating that has room for all of it, or null when it is there already. */
export function roomierAge(toned, age) {
  const t = cleanToned(toned);
  const to = t.includes('gore') || t.includes('scary') ? 16 : t.includes('guns') ? 12 : 0;
  return to > age ? to : null;
}
