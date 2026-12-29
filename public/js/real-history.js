/**
 * real-history.js - when a game is set in a real war, or its enemies are a real hate group (2026-12-28).
 *
 * Fighting Nazis is ordinary in games, so it works. What changes: no symbols of theirs are written or drawn, and the page and the document carry
 * one line from Epic's own rules for islands. Pure, used by the pages, the document and the server.
 *
 * The rule numbers and words were read on Epic's page on 2026-12-28 (last updated there 2026-12-05). It names no war and no group, so
 * nothing here says that a setting is allowed or not.
 */
const HATE = /\b(nazis?|neo.?nazis?|third reich|waffen|wehrmacht|gestapo|hitler\w*|ss (soldiers?|officers?|guards?|men|troops?)|fascists?|kkk|ku klux\w*|klans?m[ae]n|white supremac\w+|isis|al.?qaeda|taliban|terrorists?)\b/i;
/* The years and places where the people hunted by the Nazis were made to wear badges. */
const NAZI_YEARS = /\b(nazis?|german (?:army )?(?:soldiers?|officers?|troops?|guards?|army)|third reich|waffen|wehrmacht|gestapo|hitler\w*|world war (2|ii|two)|second world war|ww ?(2|ii)|19(3[3-9]|4[0-5])|holocaust)\b/i;
const WAR = /\b((first|second) world war|world war (1|2|i|ii|one|two)|ww ?(1|2|i|ii)|19(1[4-8]|39|4[0-5])|normandy|d.day|(vietnam|korean|gulf|iraq|afghan\w*|falklands|cold|civil|crimean|napoleonic) war)\b/i;

/* "A Nazi officer", but not "a Nazi hunter" or "a boy hiding from Nazis". */
const ONE_OF_THEM = /^\W*(?:you (?:are|play as|play)\s+)?(?:(?:an?|the|one of the|two|some|group of)\s+)?(?:[\w-]+\s+){0,3}?(?:(?:neo.?)?nazis?|waffen|wehrmacht|gestapo|ss|kkk|ku klux klan|klans?m[ae]n|white supremacists?|isis|al.?qaeda|taliban|terrorists?)\b(?!\s+(?:hunt|fight|kill|resist|prison|escap|victim|survivor))/i;
const AGAINST = /\b(against|fighting|fights?|hunting|hunts?|hiding|escap\w+|flee\w*|from|versus|vs|ex|former|undercover|disguised|pretending|kill\w*|shoot\w*|defeat\w*|stop\w*|battl\w*|beat\w*|resist\w*|captured?|attack\w*|sav\w+|spy\w*|by|who)\b/i;
/** Is the player one of them? Then there are no ideas and no sketches. */
export const playsHate = (text) => { const t = String(text || '').trim(); const m = t.match(ONE_OF_THEM); return Boolean(m) && !AGAINST.test(m[0]); };

const all = (list) => list.map((x) => String(x || '')).join('. ');
/** 'hate' when a real hate or terror group is in the words, 'war' for a real war of the last centuries, else null. */
export const historyOf = (...words) => (HATE.test(all(words)) ? 'hate' : WAR.test(all(words)) ? 'war' : null);
export const naziYears = (...words) => NAZI_YEARS.test(all(words));

export const RULES_LINK = 'https://legal.epicgames.com/fortnite/developer-rules';
export const RULES_LINE = 'Epic\'s rules for Fortnite islands bar hateful symbols (1.4) and content that depicts real-world violence against others (1.1).';

/** What was left out or toned down, one plain line each: nothing is ever changed without saying so. */
export const TONED = {
  symbols: 'Plain uniforms only: no hate symbols are shown.',
  guns: 'Toned down for your age rating: no realistic guns.',
  gore: 'Toned down for your age rating: no blood or gore.',
  scary: 'Toned down for your age rating: less frightening.'
};
export const cleanToned = (list) => [...new Set((Array.isArray(list) ? list : []).filter((x) => typeof x === 'string' && Object.hasOwn(TONED, x)))];
