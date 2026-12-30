/**
 * own-words.js - the plain facts a creator types: how many play, on which sides, how long a go lasts, how many levels, that it never ends,
 * that nobody fights (2026-12-29, after a 20-game test in which "3 against 3" became "5 to 10 players"). Read by rules, no AI, so what
 * somebody typed always beats a guess. A number is taken only where the words say what it counts.
 */

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100 };
const NUM = `\\d{1,3}|(?:${Object.keys(TENS).join('|')})(?:[- ](?:${ONES.slice(1, 10).join('|')}))?|${ONES.slice(1).sort((a, b) => b.length - a.length).join('|')}`;

export function numberOf(text) {
  const t = String(text || '').toLowerCase().trim();
  if (/^\d+$/.test(t)) return Number(t);
  if (ONES.includes(t)) return ONES.indexOf(t);
  const [a, b] = t.split(/[- ]/);
  return TENS[a] ? TENS[a] + (b && ONES.includes(b) ? ONES.indexOf(b) : 0) : null;
}
/** A small number as a word, a bigger one in figures. */
export const saysNumber = (n) => (n > 0 && n < 11 ? ONES[n] : String(n));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const PEOPLE = '(?:players?|people|friends|contestants|racers|competitors)';
const SPAN = `(${NUM})(?:\\s*(?:-|–|to|or)\\s*(${NUM}))?`;
const re = (s) => new RegExp(s, 'i');
const SIDES = re(`\\b(${NUM})\\s*(?:-?v-?|vs\\.?|versus|against|on)\\s*(${NUM})\\b(?!\\s*(?:enem|monster|zombie|guard|goblin|bot))`);
const ASIDE = re(`\\b(${NUM})[- ]a[- ]side\\b`);
const TEAMS = re(`\\b(${NUM})\\s+(?:teams?|squads?|crews?)\\s+of\\s+(${NUM})\\b`);
const IN_GROUPS = re(`\\b(?:(?:in|as)\\s+(pairs|duos|twos|threes|trios|fours|fives)|(?:teams?|squads?|crews?|groups?)\\s+of\\s+(pairs|duos|twos|threes|trios|fours|fives|${NUM}))\\b`);
const GROUP = { pairs: 2, duos: 2, twos: 2, threes: 3, trios: 3, fours: 4, fives: 5 };
const PLAYERS = re(`\\b(?:up to\\s+)?${SPAN}[- ]+(?:[a-z]+\\s+)?${PEOPLE}\\b`);
/* "The last train out of a freezing city with sixty people on board" is a game for one. People and friends are players only where the words say that
 * they play: "for four people", "two people can share the pond", "up to six friends". Those the game has, carries or is about are not. */
const LOOSE_PLAYERS = /(?:people|friends|contestants|racers|competitors)$/i;
const IN_THE_GAME = /(?:\b(?:with|of|has|have|the|these|those|your|save|rescue|feed|carry(?:ing)?|serve|guide|meet|hire|help|lead|from|about|all|among|between|love)\s+(?:up to\s+)?|\bthere (?:are|were)\s+)$/i;
const AS_CARGO = /^\s*(?:on board|aboard|inside|in (?:the|a|your)|on (?:the|a) (?:train|ship|boat|bus|island)|who\b|whose\b|that\b|to (?:save|rescue|feed|meet|look after)|you can (?:fall|romance|date|meet|love)|live\b|living\b|are (?:trapped|hiding|waiting|living)|come to\b)/i;
const ALONE = /\b(?:single[- ]?player|one[- ]player|1[- ]player|for one player|just (?:me|one player)|solo game|on your own|playing alone)\b/i;
const MINUTES = [
  re(`\\b${SPAN}[- ]*min(?:ute)?s?(?:[- ]long)?\\s+(?:[a-z]+\\s+)?(match|matches|games?|rounds?|runs?|goes?|sessions?|sittings?|levels?|shifts?|nights?|races?)\\b`),
  re(`\\b(match|matches|games?|rounds?|runs?|goes?|sessions?|races?|shifts?|levels?)\\s+(?:[a-z]+\\s+)?(?:last|lasts|lasting|take|takes|taking|of|are|is|in)\\s+(?:about|around|only|up to|under)?\\s*${SPAN}\\s*min`),
  re(`\\b(?:survive|last|hold out|stay alive)\\s+(?:for\\s+)?(?:about\\s+)?${SPAN}[- ]*min`)
];
/** The whole of it: "about two hours, played in one evening". Only where the words say it is the game that takes them. */
const HOURS = [re(`\\b(?:about|around|roughly|lasts?|takes?|played (?:in|over))\\s+(?:about\\s+|around\\s+)?(an|${NUM})(?:\\s*(?:-|–|to|or)\\s*(${NUM}))?\\s+hours?\\b(?!\\s+(?:ago|before|later|after|away|of sleep|a day))`), re(`\\b(an|${NUM})(?:\\s*(?:-|–|to|or)\\s*(${NUM}))?[- ]hours?[- ](?:long|game|story|campaign|adventure|to (?:finish|play|complete))\\b`)];
const ENDLESS = /\b(?:endless(?:ly)?|never[- ]ending|never ends|goes on for ?ever|no end(?:ing)?\b(?! screen)|there(?:'s| is) no finish|infinite(?:ly)?|as far as you can|how far (?:you|i|they) can)\b/i;
const LEVELS = re(`\\b(${NUM})\\s+(?:[a-z]+\\s+){0,2}(levels|stages|floors|chapters|courses|tracks|islands|worlds|memories|rounds|nights|cases)\\b`);
const NO_FIGHT = /\b(?:no|without(?: any)?|zero)\s+(?:enemies|monsters|fighting|combat|violence|baddies|weapons or enemies)\b|\b(?:nothing|nobody|no one) to fight\b|\bnever fight\b/i;
const NO_LOSE = /\b(?:no (?:losing|way to lose|fail(?:ing|ure)?(?: state)?|game over)|(?:you )?(?:can't|cannot|can not|never) (?:lose|fail|die))\b/i;
const NO_SCORE = /\bno (?:score|scores|points|scoring)\b/i;
/** Nothing to read while playing: for the very young, or because everything is said aloud. */
const NO_TEXT = /\bno (?:reading|captions|(?:written |on-?screen )?(?:text|words|writing)(?: (?:at all|anywhere|on (?:the )?screen))?)\b(?! chat)|\bnothing to read\b|\bwithout (?:any )?(?:reading|words|text)\b|\b(?:can'?t|cannot|can not) read\b/i;
const ONE_BUTTON = /\b(?:one|1|single)[- ]button\b|\bonly (?:one|a single) button\b/i;

/** How many move at once: "hundreds of folded paper monsters". Only of what walks, flies or fights: hundreds of levels or coins are no crowd. */
const CROWD = /\b((dozens|hundreds|thousands|hordes?|swarms?|armies|crowds) of (?:[\p{L}'-]+ ){0,3}?(?:monsters?|enem(?:y|ies)|zombies?|undead|ghosts?|ghouls?|skeletons?|demons?|creatures?|beasts?|bugs?|insects?|ants?|bees|wasps|bats|rats|mice|birds?|crows?|spiders?|robots?|machines?|drones?|aliens?|goblins?|orcs?|soldiers?|warriors?|knights?|units|people|villagers?|citizens?|visitors?|fans|slimes?|critters?|animals?|fish|sheep|toys?|dolls?|puppets?))\b/iu;
/** What the words say: only what is there. `sides` { teams, each }, `players` { from, to }, `minutes` { from, to, of }, `levels` { n, what }. */
export function saidFacts(...texts) {
  const t = texts.map((x) => String(x || '').replace(/[’]/g, "'").replace(/\s+/g, ' ')).filter(Boolean).join(' . ');
  const out = {};
  let m = SIDES.exec(t);
  if (m) { const a = numberOf(m[1]), b = numberOf(m[2]); if (a && b && a < 51 && b < 51) out.sides = a === b ? { teams: 2, each: a } : { uneven: [a, b] }; }
  if (!out.sides && (m = ASIDE.exec(t))) out.sides = { teams: 2, each: numberOf(m[1]) };
  if (!out.sides && (m = TEAMS.exec(t))) out.sides = { teams: numberOf(m[1]), each: numberOf(m[2]) };
  const ALL = new RegExp(PLAYERS.source, 'gi');
  for (m = ALL.exec(t); m && LOOSE_PLAYERS.test(m[0]) && (numberOf(m[2] || m[1]) > 32 || AS_CARGO.test(t.slice(m.index + m[0].length)) || (IN_THE_GAME.test(t.slice(0, m.index)) && !/\b(?:play|played|playing|race|racing|share|team up|co-?op|multiplayer|online)\b[^.]{0,24}$/i.test(t.slice(0, m.index)))); m = ALL.exec(t));
  if (m) {
    if (LOOSE_PLAYERS.test(m[0])) out.loose = true;
    /* "You and three friends" is four. */
    const a = numberOf(m[1]) + (/\byou and (?:up to )?$/i.test(t.slice(0, m.index)) && LOOSE_PLAYERS.test(m[0]) ? 1 : 0), b = m[2] ? numberOf(m[2]) : null, upTo = /^up to/i.test(m[0]);
    /* "Two people can share the pond": one is fine as well. */
    const mayBe = !b && a > 1 && /^\s*(?:can|could|may)\b(?! only)/i.test(t.slice(m.index + m[0].length));
    if (a) out.players = b && b > a ? { from: a, to: b } : { from: upTo || mayBe ? 1 : a, to: a };
  } else if (ALONE.test(t)) out.players = { from: 1, to: 1 };
  if (!out.sides && (m = IN_GROUPS.exec(t))) { const g = m[1] || m[2], n = GROUP[g.toLowerCase()] || numberOf(g); if (n > 1 && n < 21) { out.group = n; if (/\balone or in\b/i.test(t)) out.orAlone = true; } }
  if (out.sides && out.sides.uneven) out.players = { from: out.sides.uneven[0] + out.sides.uneven[1], to: out.sides.uneven[0] + out.sides.uneven[1] };
  else if (out.sides) { const n = out.sides.teams * out.sides.each; out.players = { from: n, to: n }; }
  for (const [i, r] of MINUTES.entries()) {
    if (out.minutes || !(m = r.exec(t))) continue;
    const [a, b, of] = i === 0 ? [m[1], m[2], m[3]] : i === 1 ? [m[2], m[3], m[1]] : [m[1], m[2], 'run'];
    if (numberOf(a)) out.minutes = { from: numberOf(a), to: numberOf(b) || numberOf(a), of: of.toLowerCase().replace(/^matches$/, 'match').replace(/^goes$/, 'go').replace(/([a-z]{3,})s$/, '$1'), ...(i === 2 ? { outlast: m[0].trim() } : {}) };
  }
  if ((!out.minutes || ['level', 'round'].includes(out.minutes.of)) && (m = HOURS.map((r) => r.exec(t)).find(Boolean))) {
    const a = /^an$/i.test(m[1]) ? 1 : numberOf(m[1]), b = numberOf(m[2]) || a;
    if (a && a <= 40) out.minutes = { from: a * 60, to: b * 60, of: 'session' };
  }
  if (ENDLESS.test(t)) out.endless = true;
  if ((m = LEVELS.exec(t))) out.levels = { n: numberOf(m[1]), what: m[2].toLowerCase() };
  if (NO_FIGHT.test(t)) out.noFight = true;
  if (NO_LOSE.test(t)) out.noLose = true;
  if (NO_SCORE.test(t)) out.noScore = true;
  if (ONE_BUTTON.test(t)) out.oneButton = true;
  if (NO_TEXT.test(t)) out.noText = true;
  if ((m = CROWD.exec(t)) && !/\b(?:no|not|never|without)\s+(?:\w+\s+)?$/i.test(t.slice(0, m.index))) out.crowd = { n: { dozens: 'dozens', hundreds: 'hundreds', thousands: 'thousands' }[m[2].toLowerCase()] || '', words: m[1] };
  return out;
}

/** "6 players: two teams of three", "One player", "2 to 4 players". '' when the words give no number. */
export function playersLine(said) {
  const p = said && said.players;
  if (!p) return '';
  if (p.to === 1) return 'One player';
  const n = p.from === p.to ? `${p.to} players` : `${p.from} to ${p.to} players`;
  if (said.sides && said.sides.uneven) return `${n}: ${said.sides.uneven[0]} against ${said.sides.uneven[1]}`;
  if (said.sides) return `${n}: ${saysNumber(said.sides.teams)} teams of ${saysNumber(said.sides.each)}`;
  return said.group ? `${n}, ${said.orAlone ? 'alone or ' : ''}in teams of ${saysNumber(said.group)}` : n;
}
/** "About 5 minutes a match". */
export function minutesLine(said) {
  const m = said && said.minutes;
  if (m && m.of === 'session' && m.to >= 60 && m.to % 60 === 0) return `About ${m.from === m.to ? '' : `${m.from / 60} to `}${m.to / 60} ${m.to === 60 ? 'hour' : 'hours'} from start to finish`;
  return m ? `About ${m.from === m.to ? m.to : `${m.from} to ${m.to}`} minutes a ${m.of}` : '';
}

/**
 * Prose cut to a length without breaking a word or a sentence: whole sentences where they fill enough of it, or else whole words and "...".
 */
export function sentences(text, n = 400) {
  const t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  const ends = [...cut.matchAll(/[.!?]["')\]]?(?= |$)/g)];
  const last = ends.length ? ends[ends.length - 1].index + ends[ends.length - 1][0].length : 0;
  if (last > n * 0.35) return cut.slice(0, last);
  return `${cut.slice(0, n - 3).replace(/\s+\S*$/, '').replace(/[,;:\s-]+$/, '')}...`;
}
export { cap };
