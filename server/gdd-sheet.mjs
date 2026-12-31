/**
 * gdd-sheet.mjs - the design document's game parts written about the creator's own game (2026-12-29), and the read-through at the end.
 *
 * Used by gdd-front.mjs (POST /api/gdd-front) when somebody described a game. The page sends what they typed, their answers strongest first
 * (public/js/own-game.js ownFactsText) and the people and enemies they kept. One AI call writes everything that used to be a Fortnite setup's own
 * text: the loop, the rules, how it is won, the levels, what is on screen, what to build. What it adds beyond their words is marked as a
 * suggestion. A second call (POST /api/gdd-check) reads the finished document against the same facts and says which lines contradict them.
 */

import { callGenMedia, cleanStr, createCache, createLimiter, clientAddress, genmediaConfig, hashKey, parseJsonReply, readJsonBody, sendJson } from './genmedia.mjs';
import { SUBJECTS, withoutLiving } from './their-words.mjs';
import { IDEA_ASK, cleanIdeaAnswers, cleanIdeaRules, fillIdeaRules, ideaLines, ideaModel } from './idea-questions.mjs';
import { sentences } from '../public/js/own-words.js';

export const GDD_CHECK_PATH = '/api/gdd-check';

/** What a HUD can show, each drawn by the UI kits. */
export const HUD_KINDS = ['health', 'lives', 'ammo', 'score', 'team-scores', 'timer', 'round', 'objective', 'minimap', 'money', 'count', 'progress', 'prompt', 'players-left'];

/**
 * Who writes it. The quick model of the other reads gives a rule for each system and no more ("Players fight over fuel"); this one says how it
 * works, which is what somebody has to build. It takes 30 to 60 seconds, so the page asks while the name is being typed; when it is slow the second
 * good one starts beside it and the first answer is used, and the quick one is asked only when both failed.
 */
export const SHEET_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash'];

const row = (label, value) => (value ? `- ${label}: ${value}` : '');
const text = (v, n) => sentences(cleanStr(typeof v === 'string' ? v : '', n * 3), n);

/** Only strings of the right size get into a prompt, whatever the page sent. */
export function cleanSheetAsk(b) {
  const src = b && typeof b === 'object' ? b : {};
  const lines = (v, n, max) => (Array.isArray(v) ? v : []).map((x) => text(x, max)).filter(Boolean).slice(0, n);
  return {
    facts: String(typeof src.ownText === 'string' ? src.ownText : '').replace(/[ \t]+/g, ' ').trim().slice(0, 6000),
    name: text(src.name, 60), desc: text(src.desc, 1200), playsLike: text(src.playsLike, 600), world: text(src.world, 600), hero: text(src.hero, 500), cast: text(src.cast, 300), look: text(src.look, 1100),
    feel: text(src.feel, 120), age: text(src.age, 80), people: lines(src.people, 6, 260), enemies: lines(src.enemies, 8, 260), crowd: text(src.crowd, 200), boss: text(src.boss, 300),
    build: text(src.build, 200), devices: lines(src.devices, 90, 90), romance: src.romance === true, changes: lines(src.changes, 8, 300),
    idea: cleanIdeaAnswers(src.idea), clicked: lines(src.clicked, 2, 200)
  };
}

/** Their words without the suggestion they clicked. */
const typed = (v, a) => (a.clicked || []).reduce((t, x) => t.replace(x, ' '), String(v || '')).replace(/\s+/g, ' ').trim();
function theGame(a) {
  return [
    'THE CREATOR\'S OWN WORDS (these always win)',
    row('Name', a.name), row('What you do in it', a.desc), row('It plays most like (how it plays only, never its world, characters or look)', a.playsLike), row('Where it is set', typed(a.world, a)), row('Who the player is', typed(a.hero, a)), row('Picked from suggestions, for the place and the player (scenery only, never a rule)', (a.clicked || []).join(' | ')), row('Others in it', a.cast), row('How it looks (how it is drawn only; it says nothing about what is in the world)', a.look),
    row('How it should feel', a.feel), row('Age rating', a.age),
    a.changes.length ? `- Changes they have asked for since (do every one of them): ${a.changes.join(' | ')}` : '',
    a.people.length ? `- People they kept (friends or people to meet, NOT enemies): ${a.people.join(' | ')}` : '', a.enemies.length ? `- Enemies they kept: ${a.enemies.join(' | ')}` : '', row('Who players see most', a.crowd), row('The boss or main rival', a.boss),
    a.romance ? '- There is romance in it. Everyone who can be romanced is an adult.' : '- The player does not romance or date anyone in it.',
    a.idea && a.idea.length ? ideaLines(a.idea) : '',
    '', a.facts
  ].filter((x) => x !== '').join('\n');
}

/** Their game is full of moving things: the numbers have to get there, and it has to be built another way. A document once began with 10 and ended near 100 where they had written "hundreds". */
const bigCrowd = (a) => {
  const m = /^- Moving at once: (hundreds|thousands)/im.exec(a.facts || '');
  return m ? [`The facts say ${m[1].toLowerCase()} of things move at once at the busiest. That is the heart of the game: the number at the start, how fast it grows and the most there are at one time are in the rules, and they really reach it (${m[1].toLowerCase() === 'hundreds' ? 'at least 200' : 'at least 1000'} at the busiest). That many cannot each be a Fortnite guard or creature: they are light models that Verse code moves together in groups, so "code" is needed, and one of the "risks" is keeping it smooth, with the plan for it and the lowest number that still feels like the crowd they asked for.`] : [];
};

/** Asked at the end and left empty: no answer of the AI's may stand in the rules as if it were settled. */
const openOf = (a) => [...String(a.facts || '').matchAll(/^- STILL TO DECIDE[^\n]*?\): (.+)$/gm)].map((m) => m[1]);
const undecided = (a) => {
  const list = openOf(a);
  return list.length ? ['', `NOT DECIDED BY THE CREATOR: ${list.map((q) => `"${q}"`).join(' ')} Before you write each rule, system, step, part, screen, "progression" and "firstMinute", ask whether it gives an answer to one of these. If it does, leave that out completely, also when nearly every game of this kind has it: with "What happens when you die?" open, there is nothing about starting again, losing or keeping things, or upgrades between goes. Where a line cannot do without it, it says "still to decide". "win" or "lose" is "" when it is one of these.`] : [];
};
/** A suggestion of Forge's they clicked is a place or a person. "Every card is a memory of your guilt" once made a whole document of guilt cards. */
const scenery = (a) => (a.clicked.length ? [`They picked these from a list of suggestions, for the place and the player: ${a.clicked.map((t) => `"${t}"`).join(' ')} They are scenery and nothing more: use them for the place, the look and the mood. No rule, card, power, money, enemy or name of a thing in the game is made from them.`] : []);

/** What is asked for, a line for each key, so that what a cut-off reply left out can be asked for on its own. */
const keyLines = (a) => [
    '"typeLabel": what kind of game it is, 2 to 5 words, as a player would say it;',
    '"tagline": a line for the cover, at most 8 words, about this game;',
    '"pitch": 1 or 2 sentences that would make somebody want to play it, at most 40 words;',
    '"overview": 3 sentences: who you are, what you do, and what makes it this game and no other;',
    '"audience": 1 sentence: who it is for;',
    '"fun": 1 or 2 sentences: the moment that is fun, over and over;',
    '"twist": 1 sentence: what the game they named does not have;',
    '"similar": 2 or 3 real, well-known games that play most like it, by name only, the one they named first;',
    '"pillars": exactly 3 of {"title": 2 to 4 words, "line": 1 sentence}: what every decision must protect;',
    '"coreLoop": 3 sentences: what the player does over and over, and what changes as they go on;',
    '"loopSteps": 3 or 4 steps of the loop, each 1 to 4 words;',
    '"win": 1 sentence: how a go is won or finished, or that it never is;',
    '"lose": 1 sentence: how a go is lost, or "" when nobody can lose;',
    '"controls": 1 sentence: what the player presses or moves, and what each does;',
    `"rules": 6 to 10 of {"title","line","from"}: one for every system in the game, ${a.idea.length ? 'but NOT what "special" below explains: that is said there, once, with its numbers, and no rule repeats it or gives it other numbers' : 'the special idea first and in the most detail'}. "line" is 2 to 4 sentences: what starts it, what happens, step by step, with numbers, and what the player sees. Somebody has to build it from this line alone;`,
    a.idea.length ? `"special": exactly ${a.idea.length} of {"does","happens","limit","wrong"}, one for each answer under HOW THE SPECIAL IDEA WORKS, in that order. Keep all of the answer and its own words for things. ${IDEA_ASK}.` : '',
    '"progression": 1 or 2 sentences: what gets harder or better, and what is kept for next time;',
    '"firstMinute": 4 or 5 short sentences: what a new player sees and does in the first minute;',
    '"place": 2 sentences describing the place in the look they asked for, from their words;',
    '"layout": 2 or 3 sentences: how the space is laid out and what is where;',
    '"parts": the levels, rounds, places or stages of it, up to 9 of {"name","line","from"}; when they named a number of them, exactly that many. For a game on one board or in one endless place, what changes as it goes on;',
    '"content": 3 to 8 of {"what","count"}: the things to make and how many to start with ("count" is a short text like "7 shapes");',
    '"make": 6 to 14 short names of things to model or find for the place, the characters and the props, but not the enemies, which come from an asset pack;',
    `"hud": the 1 to 6 things on screen while playing, only what this game has, each {"kind": one of ${HUD_KINDS.join(' ')}, "label": 1 to 3 words, "value": an example value of at most 12 characters, "note": what it tells the player};`,
    '"goalLine": what the goal on screen says at the start, at most 7 words;',
    '"popup": {"title": at most 4 words, "text": at most 20 words, "button": 1 or 2 words}: a message this game really shows, such as the end of a go;',
    '"toast": a short message this game shows while playing, at most 5 words;',
    '"systems": 4 to 9 of {"name": 1 to 3 words, "does": 1 sentence}: the parts a programmer builds;',
    '"devices": up to 10 of {"name": exactly as in the list, "count": short text, "why": what it does in this game}. Only ones that really help;',
    '"code": {"needed": true or false, "why": 1 sentence}: whether it needs Verse code, because the devices alone cannot do its main mechanic;',
    '"risks": 3 of {"title": 2 to 5 words, "line": 1 or 2 sentences: what is hard about building THIS game, and what to do about it};',
    '"screens": 0 to 4 of {"name": 2 to 5 words, "shows": 1 or 2 sentences: everything on it and what the player presses}: the other whole screens this game needs besides the one while playing and the title screen, such as a choice to make, a shop between goes or the end of a go. Only what the rules above really use;',
    '"sound": 1 or 2 sentences: what it sounds like;',
    '"open": 2 to 5 questions the creator still has to decide, each one short sentence, about how this game works.'
];

export function buildSheetPrompt(a) {
  return withoutLiving([
    'You write the game parts of a design document for a hobby game maker. It will be built in Fortnite (UEFN). Somebody who has never heard of the game must be able to build THIS game from what you write.',
    'Use plain, concrete words and the creator\'s own names for things. No hype, no filler, no em dashes.',
    'Order of trust: the creator\'s own words, then what they said or picked, then what is known of the game they named, then guesses. Drop a guess that does not fit.',
    'Work out every system their words imply and say how it works, step by step, with numbers to start from. Take the way it plays from the game they named, wherever their words do not change it. Everything you add that they did not say has "from":"suggested"; what they said has "from":"said". Never present a suggestion as theirs.',
    'Keep cause and effect the way round they wrote it: what makes a thing move, stop, attack, win or lose is the heart of their game. Read that sentence of theirs again before you write the rule, and do not swap it for how such games usually work.',
    'Never add anything the facts rule out: no enemies, health, money, levels, timer, team or story where they say there is none. In a one-player game never write about teams, friends or other players. In a game that never ends, there is no last level and no finish line. Players on the same side win or lose together.',
    'Their words about rules, money and goods, and every place, person and thing they name, are each in what you write: a list of five places gives five parts, "you can go bankrupt" is how it is lost, "there is also a free-build mode" is a rule.',
    'Say each fact one way everywhere. A number, a yes or a no in one place (how many goals, whether chance plays a part, whether anything levels up, where trust starts) is the same in every other. When something is needed for every one of a number of things, there are enough of it.',
    ...bigCrowd(a),
    ...scenery(a),
    'What is known of UEFN: a character you import has no moving face. When reading a face matters in this game, never write rules that need one: the face changes by swapping between a few finished faces, together with colour, the way the body moves and sound; say so in the rule, and put it in "risks" with that way round it.',
    'Where the facts say nothing is written on the screen, "goalLine", "popup" and "toast" are "" and every "hud" item is a picture; what has to be told is said aloud.',
    'The feeling they chose decides how hard things go wrong: a gentle game has gentle setbacks. Never write suicide or self-harm.',
    'Keep it right for the age rating. Never use real brands, songs or the names of characters from other games (the names of games go in "similar" only).',
    SUBJECTS,
    '', theGame(a), a.build ? row('Who builds it', a.build) : '',
    a.devices.length ? `\nFORTNITE DEVICES THAT EXIST: ${a.devices.join(', ')}` : '',
    '',
    'Reply with ONE JSON object only, no markdown, with exactly these keys:',
    ...keyLines(a), ...undecided(a)
  ].filter((x) => x !== '').join('\n'));
}

const pairs = (v, n, keys) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x === 'object').map((x) => Object.fromEntries(Object.entries(keys).map(([k, max]) => [k, text(typeof x[k] === 'number' ? String(x[k]) : x[k], max)]))).filter((x) => Object.keys(keys).slice(0, 2).every((k) => x[k])).slice(0, n);
const from = (x) => ({ ...x, from: x.from === 'said' ? 'said' : 'suggested' });

/** The reply kept only in its own shape. Null when the parts nothing can do without are missing. */
export function checkSheet(obj, { devices = [] } = {}) {
  if (!obj || typeof obj !== 'object') return null;
  const out = { sheet: 2 };
  for (const [k, n] of Object.entries({ typeLabel: 50, tagline: 70, pitch: 320, overview: 800, audience: 300, fun: 400, twist: 300, coreLoop: 800, win: 300, lose: 300, controls: 360, progression: 500, place: 600, layout: 700, goalLine: 60, toast: 40, sound: 300 })) {
    const v = text(obj[k], n);
    if (v) out[k] = v;
  }
  const strings = (v, n, max) => (Array.isArray(v) ? v : []).map((x) => text(x, max)).filter(Boolean).slice(0, n);
  const steps = strings(obj.loopSteps, 4, 40);
  if (steps.length >= 3) out.loopSteps = steps;
  /* It comes as one piece of text as often as in a list. */
  out.firstMinute = typeof obj.firstMinute === 'string' ? strings(obj.firstMinute.replace(/\s+/g, ' ').match(/[^.!?]+(?:[.!?]+["')\]]*(?=\s|$)|[.!?]+(?=\S)|$)/g), 6, 220) : strings(obj.firstMinute, 6, 220);
  out.similar = strings(obj.similar, 3, 40);
  out.make = strings(obj.make, 14, 50);
  out.open = strings(obj.open, 5, 200);
  out.pillars = pairs(obj.pillars, 3, { title: 50, line: 220 });
  out.rules = pairs(obj.rules, 10, { title: 60, line: 700, from: 12 }).map(from);
  const special = cleanIdeaRules(obj.special);
  if (special.length) out.special = special;
  out.parts = pairs(obj.parts, 9, { name: 60, line: 300, from: 12 }).map(from);
  out.content = pairs(obj.content, 8, { what: 60, count: 40 });
  out.systems = pairs(obj.systems, 9, { name: 40, does: 240 });
  out.risks = pairs(obj.risks, 4, { title: 60, line: 280 });
  out.hud = pairs(obj.hud, 6, { kind: 16, label: 26, value: 16, note: 160 }).filter((h) => HUD_KINDS.includes(h.kind));
  out.screens = pairs(obj.screens, 4, { name: 50, shows: 320 });
  const known = new Map(devices.map((d) => [d.toLowerCase(), d]));
  out.devices = pairs(obj.devices, 10, { name: 90, why: 200, count: 40 }).filter((d) => known.has(d.name.toLowerCase())).map((d) => ({ ...d, name: known.get(d.name.toLowerCase()) }));
  if (obj.popup && typeof obj.popup === 'object' && text(obj.popup.title, 40) && text(obj.popup.text, 170)) out.popup = { title: text(obj.popup.title, 40), text: text(obj.popup.text, 170), button: text(obj.popup.button, 16) || 'OK' };
  if (obj.code && typeof obj.code === 'object' && typeof obj.code.needed === 'boolean') out.code = { needed: obj.code.needed, why: text(obj.code.why, 260) };
  return out.overview && out.coreLoop && out.rules.length >= 3 ? out : null;
}

/**
 * What a reply should have had and did not. The second model once stopped half way: the document came out with no money, no level and no letters on the
 * screen, no risks, and "no code" for a game that cannot be made without. `raw` is the reply as it came: an empty "goalLine" is an answer.
 */
export function sheetGaps(sheet, a, raw = {}) {
  const has = (k) => (Array.isArray(sheet[k]) ? sheet[k].length > 0 : Boolean(sheet[k]));
  const mayBeEmpty = new Set(['goalLine', 'popup', 'toast', 'screens', 'devices', 'content']);
  return ['typeLabel', 'tagline', 'pitch', 'audience', 'fun', 'similar', 'pillars', 'loopSteps', 'win', 'controls', 'progression', 'firstMinute', 'place', 'layout', 'parts', 'content', 'make', 'hud', 'goalLine', 'popup', 'toast', 'systems', 'devices', 'code', 'risks', 'screens', 'sound', 'open']
    .filter((k) => !has(k) && !(mayBeEmpty.has(k) && Object.hasOwn(raw || {}, k)) && !(k === 'devices' && !(a.devices || []).length));
}
/** Only the parts that are missing, for the same game, beside what is written already. */
export function buildGapPrompt(a, sheet, gaps) {
  const written = Object.fromEntries(Object.entries(sheet).filter(([k, v]) => k !== 'sheet' && v && (!Array.isArray(v) || v.length)));
  return buildSheetPrompt(a).split('Reply with ONE JSON object only')[0] + [
    'MOST OF IT IS WRITTEN ALREADY. Keep to it: the same names, the same numbers, nothing said twice.', JSON.stringify(written), '',
    'Only these parts are still missing. Reply with ONE JSON object only, no markdown, with exactly these keys:',
    ...keyLines(a).filter((l) => gaps.includes((/^"(\w+)"/.exec(l) || [])[1]))
  ].join('\n');
}

/* ------------------------------------------------ the read-through ------------------------------------------------ */

export const MAX_LINES = 140;
/** The quick model took out whole rules for "adding a timer"; this one tells more from other. */
export const CHECK_MODEL = 'gemini-3.8-flash';

export function buildCheckPrompt(a, lines) {
  return withoutLiving([
    'You are the last person to read a game design document before its creator does. Find the lines that CONTRADICT the creator, and only those.',
    'A line contradicts them when both cannot be true: they said two players and it says five; they said nothing fights you and it has an enemy; they said it never ends and it has a last level; it calls their friend an enemy; it is set somewhere else; it is about another game; it is too strong for the age rating.',
    'A document has to say more than its creator did: how many, how fast, how a mechanic works, what the levels are called, what the player does in a place they named. New detail is NOT a contradiction, however much of it there is. When you are not sure, leave the line alone. Most documents have 0 to 4 such lines.',
    'Look hardest at cause and effect: what makes a thing move, stop, attack, win or lose. A line that has it the other way round (they said the crew only moves when the light is on them, it says the light freezes them) turns their game upside down: always put that right, in every line that has it.',
    'For each one, quote the creator: the exact words from the facts below that the line cannot be true with. No quote, no fault.',
    SUBJECTS,
    '', theGame({ ...a, facts: a.facts.split('ONLY GUESSES')[0] }), '',
    'THE DOCUMENT, LINE BY LINE', ...lines.map((l, i) => `${i + 1}. ${l}`), '',
    ...(openOf(a).length ? [`SECOND JOB. The creator was asked these and has NOT decided: ${openOf(a).map((q) => `"${q}"`).join(' ')} List in "decided" every line that takes an answer to one of them for granted or suggests one, however usual it is, with "fix": the line with only that part taken out, or "" when nothing useful is left. A line that says it is still to decide, or asks it, is fine.`, ''] : []),
    'Reply with ONE JSON object only, no markdown: {"wrong": [{"line": its number, "quote": the exact words of theirs, 3 to 15 of them, "fix": the line with only the wrong part put right and everything else kept, or "" when nothing of it can stay}]}. An empty list when nothing is wrong.' + (openOf(a).length ? ' Beside "wrong", the same object has "decided": [{"line": its number, "fix": the line put right, or ""}].' : '')
  ].filter((x) => x !== '').join('\n'));
}

const flat = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** The creator's side of the facts, as plain values: not our labels, not what a game they named does. */
export function theirSide(facts) {
  let known = false;
  return String(facts || '').split('\n').map((line) => {
    if (/^KNOWN FROM/.test(line)) known = true; else if (/^[A-Z' ]{4,}(?: \(|$)/.test(line)) known = false;
    if (known || !line.startsWith('- ') || line.startsWith('- It plays most like')) return '';
    const at = line.indexOf(': ');
    return flat(at > 0 && at < 90 ? line.slice(at + 2) : line.slice(2));
  }).filter(Boolean);
}
/** What the reader found, with its quotes looked up: a line is only touched when the words it is said to go against are really theirs, and are not already in the line. */
export function checkWrong(obj, lines, facts = null) {
  const seen = new Set();
  const theirs = facts === null ? null : theirSide(facts);
  const real = (q) => q.length > 5 && theirs.some((v) => ` ${v} `.includes(` ${q} `) || (v.length > 5 && ` ${q} `.includes(` ${v} `)));
  const bare = (q) => { const at = q.indexOf(': '); return flat(at > 0 ? q.slice(at + 2) : q); };
  return (Array.isArray(obj && obj.wrong) ? obj.wrong : []).map((w) => ({ n: Number(w && w.line), fix: text(w && w.fix, 900).replace(/^\s*\d{1,3}\.\s+/, ''), why: text(w && w.quote, 120) }))
    .filter((w) => Number.isInteger(w.n) && w.n >= 1 && w.n <= lines.length)
    .filter((w) => theirs === null || (real(flat(w.why)) && !(bare(w.why) && ` ${flat(lines[w.n - 1])} `.includes(` ${bare(w.why)} `))))
    .filter((w) => !seen.has(w.n) && seen.add(w.n)).map((w) => ({ line: lines[w.n - 1], fix: w.fix, why: w.why })).filter((w) => w.fix !== w.line).slice(0, 12);
}

/** Lines that answer what the creator left open. Never the question itself, nor a line that says it is open. */
export function decidedLines(obj, lines, open) {
  if (!open.length) return [];
  return (Array.isArray(obj && obj.decided) ? obj.decided : []).map((w) => ({ n: Number(w && w.line), fix: text(w && w.fix, 900).replace(/^\s*\d{1,3}\.\s+/, '') }))
    .filter((w, i, all) => Number.isInteger(w.n) && w.n >= 1 && w.n <= lines.length && all.findIndex((x) => x.n === w.n) === i)
    .map((w) => ({ line: lines[w.n - 1], fix: w.fix, why: 'still to decide' })).filter((w) => w.fix !== w.line && !/still to decide/i.test(w.line) && !open.some((q) => flat(w.line).includes(flat(q)))).slice(0, 12);
}

/* ------------------------------------------------ the document against itself ------------------------------------------------ */

/**
 * The last reading for sense (2026-12-30, after a second group test): "combat has no luck" stood over a table that said "a chance to hit", people to talk
 * to were both there and not, and a money line they typed was nowhere. Every line is read beside the others; where two cannot both be true, the one
 * closer to the creator's own words stays. What they said that is in no line is written down as a rule.
 */
export function buildAgreePrompt(a, lines) {
  return withoutLiving([
    'You read a finished game design document for sense, before somebody builds from it. Two jobs.',
    'JOB 1. Find pairs of lines that CANNOT BOTH BE TRUE of the same game: one says there is no luck and another gives a chance to hit; one says nothing levels up and another says units level up; people talk in one and there is nobody to talk to in another; walking and jumping in a game where you only swim; "all the enemies" where there are none; a thing starts at 0 in one and at 50 in another; 42 of something are needed and only 18 exist; 40 levels in one and "not decided" in another.',
    'Of the two, change the one that is further from the creator. Closest first: their own words and what they asked for later; what they said or picked; the written rules; short table lines; anything only known from the game they named. Never change a line that says what they said or picked.',
    'Two lines that say different things about different moments, places or characters are fine, and so is more or less detail. When in doubt, leave it. Most documents have 0 to 5 such pairs.',
    'JOB 2. Go through the creator\'s own words and what they typed about rules, piece by piece. Find what says how the game WORKS (a way to win or lose, a mode, a rule, a place to play, how something is earned, that nothing is bought, that every trip is different) and is in no line at all, in any words. Leave out how it looks, who people are, and all that is there in other words. Usually 0 to 3.',
    SUBJECTS,
    '', theGame({ ...a, facts: a.facts.split('ONLY GUESSES')[0] }), '',
    'THE DOCUMENT, LINE BY LINE', ...lines.map((l, i) => `${i + 1}. ${l}`), '',
    'Reply with ONE JSON object only, no markdown: {"clash": [{"keep": number of the line that stays, "change": number of the line to change, "fix": that line with only the wrong part put right and everything else kept, or "" when nothing of it can stay}], "missing": [{"quote": the creator\'s exact words, 2 to 20 of them, "title": 2 to 5 words, "line": the rule in 1 to 3 plain sentences: what starts it, what happens and what the player sees}]}. Empty lists when there is nothing.'
  ].filter((x) => x !== '').join('\n'));
}

const SMALL_WORDS = new Set('the and that this with from have has are was were you your they their them when then there which what for not all can will its his her one into out only each every also some any more most than but'.split(' '));
const telling = (t) => [...new Set(flat(t).split(' ').filter((x) => (x.length > 3 || /\d/.test(x)) && !SMALL_WORDS.has(x)).map((x) => x.replace(/(?:ies|es|s|ing|ed)$/, '').slice(0, 7)))];
/** Pairs that name two real lines and do not touch what the creator said; and only things that are theirs and are really not there. */
export function checkAgree(obj, lines, facts, words) {
  const picked = theirSide(facts).filter((x) => x.length > 5), seen = new Set();
  const isTheirs = (l) => { const at = l.indexOf(': '), v = flat(at > 0 ? l.slice(at + 2) : l); return picked.includes(v); };
  const wrong = (Array.isArray(obj && obj.clash) ? obj.clash : []).map((c) => ({ keep: Number(c && c.keep), n: Number(c && c.change), fix: text(c && c.fix, 900).replace(/^\s*\d{1,3}\.\s+/, '') }))
    .filter((c) => [c.keep, c.n].every((n) => Number.isInteger(n) && n >= 1 && n <= lines.length) && c.keep !== c.n && !seen.has(c.n) && seen.add(c.n))
    .filter((c) => !isTheirs(lines[c.n - 1]) && c.fix !== lines[c.n - 1])
    /* A whole rule is put right, never thrown away or swapped for another. */
    .filter((c) => { const l = lines[c.n - 1], was = telling(l), now = new Set(telling(c.fix)); return l.length < 90 || (c.fix && was.filter((x) => now.has(x)).length >= was.length * 0.4); })
    .map((c) => ({ line: lines[c.n - 1], fix: c.fix, why: lines[c.keep - 1].slice(0, 200) })).slice(0, 10);
  const own = ` ${flat(words)} `, all = lines.map((l) => new Set(telling(l)));
  const missing = (Array.isArray(obj && obj.missing) ? obj.missing : []).map((m) => ({ quote: text(m && m.quote, 200), title: text(m && m.title, 60).replace(/[.\s]+$/, ''), line: text(m && m.line, 500) }))
    .filter((m) => { const q = telling(m.quote); return m.title && m.line.length > 20 && flat(m.quote).length > 5 && own.includes(` ${flat(m.quote)} `) && q.length > 0 && !all.some((l) => q.every((x) => l.has(x))) && telling(m.line).some((x) => q.includes(x)); }).slice(0, 4);
  return { wrong, missing };
}
/** All that they typed, for looking a quote up. */
const wordsOf = (a) => [a.desc, a.playsLike, typed(a.world, a), typed(a.hero, a), a.cast, ...(a.changes || []), ...(a.idea || []).map((x) => x.answer), ...a.facts.split('\n').filter((l) => /^- (?:Typed about|Answered when asked)/.test(l))].join(' . ');

export function createGddCheck({ env = process.env, fetchImpl = fetch, cacheFile = null, pollMs = 700 } = {}) {
  const cache = createCache(cacheFile);
  return async function check(body) {
    const cfg = genmediaConfig(env, 'read');
    if (!cfg.ready) return { ok: true, source: 'rules', wrong: [] };
    const a = cleanSheetAsk(body);
    const lines = (Array.isArray(body && body.lines) ? body.lines : []).map((l) => text(l, 700)).filter(Boolean).slice(0, MAX_LINES);
    if (!lines.length || !(a.desc || a.playsLike)) return { ok: false, error: 'Nothing to check.' };
    const prompt = buildCheckPrompt(a, lines);
    const careful = cfg.provider === 'genmedia' && !env.FORGE_AI_READ_MODEL && !env.FORGE_AI_MODEL ? CHECK_MODEL : cfg.model;
    const key = hashKey([careful, prompt]);
    /* Every answer about the special idea has to be a rule in it: one that is missing is written now. */
    const ideas = async (wrong) => {
      if (!a.idea.length) return {};
      const out = new Map(wrong.filter((w) => !w.fix).map((w) => [w.line, true]));
      const rules = cleanIdeaRules(body && body.special).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, [...out.keys()].some((l) => v && l.endsWith(v)) ? '' : v])));
      const special = await fillIdeaRules({ answers: a.idea, rules, game: theGame({ ...a, idea: [], facts: a.facts.split('ONLY GUESSES')[0] }), model: ideaModel(cfg, env), env, fetchImpl, pollMs });
      return special ? { special } : {};
    };
    /* Beside it, at the same time: the lines against each other, and what they typed that is in none of them. */
    const facts = theGame({ ...a, facts: a.facts.split('ONLY GUESSES')[0] });
    const agree = async () => {
      const ask = buildAgreePrompt(a, lines), k = hashKey([careful, ask]);
      if (cache.get(k)) return cache.get(k);
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const obj = parseJsonReply(await callGenMedia({ model: attempt ? cfg.model : careful, prompt: ask, env, fetchImpl, pollMs, maxTokens: 4000, temperature: 0.1, timeoutMs: attempt ? 20000 : 45000, reasoning: 'off', application: 'ForgeMVP document check' }));
          if (!Array.isArray(obj.clash) && !Array.isArray(obj.missing)) throw new Error('no lists in the reply');
          const got = checkAgree(obj, lines, facts, wordsOf(a));
          cache.set(k, got);
          return got;
        } catch (e) { if (attempt) console.error('[gdd-agree]', e && e.message ? e.message : e); }
      }
      return null;
    };
    const against = async () => {
      const hit = cache.get(key);
      if (hit) return { cached: true, wrong: hit };
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const obj = parseJsonReply(await callGenMedia({ model: attempt ? cfg.model : careful, prompt, env, fetchImpl, pollMs, maxTokens: 3000, temperature: 0.1, timeoutMs: attempt ? 20000 : 45000, reasoning: 'off', application: 'ForgeMVP document check' }));
          if (!Array.isArray(obj.wrong)) throw new Error('no list in the reply');
          const wrong = checkWrong(obj, lines, facts);
          for (const w of decidedLines(obj, lines, openOf(a))) if (!wrong.some((x) => x.line === w.line)) wrong.push(w);
          cache.set(key, wrong);
          return { wrong };
        } catch (e) {
          if (attempt) console.error('[gdd-check]', e && e.message ? e.message : e);
        }
      }
      return null;
    };
    const [one, two] = await Promise.all([against(), agree()]);
    if (!one && !two) return { ok: false, error: 'The check did not come back.', ...(await ideas([])) };
    /* What goes against the creator comes first; a line is put right once. */
    const wrong = [...((one || {}).wrong || [])];
    for (const w of (two || {}).wrong || []) if (!wrong.some((x) => x.line === w.line)) wrong.push(w);
    return { ok: true, source: 'ai', model: cfg.model, ...((one || {}).cached ? { cached: true } : {}), wrong, missing: (two || {}).missing || [], ...(await ideas(wrong)) };
  };
}

export function createGddCheckHandler(options = {}) {
  const check = options.check || createGddCheck(options);
  const limiter = options.limiter || createLimiter({ perMinute: 12 });
  return async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Use POST.' });
    if (!limiter(clientAddress(req))) return sendJson(res, 429, { ok: false, error: 'Too many AI calls this minute. Wait a moment.' });
    const { body, error, status } = await readJsonBody(req, 96 * 1024);
    if (error) return sendJson(res, status, { ok: false, error });
    try { return sendJson(res, 200, await check(body || {})); } catch (e) {
      console.error('[gdd-check]', e && e.message ? e.message : e);
      return sendJson(res, 200, { ok: false, error: 'The check did not come back.' });
    }
  };
}
