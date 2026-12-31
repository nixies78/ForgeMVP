/**
 * describe-read.mjs - the prompt and the checking for the one AI read behind "Describe your game" (2026-12-27, Edward: "only pick out
 * the ones that we don't know the answers to").
 *
 * One call answers every question the guide has: the design questions v2, the kind of game's own questions, the closest Fortnite setup,
 * and the few facts in public/js/route/facts.js. For each answer the AI is unsure of it says so, with the other likely answer and a
 * short reason; the guide asks only about those that would change the design (public/js/route/decide.js).
 *
 * It replaces two calls (a reading that could answer only what the words said, and a second about the named game). The words the
 * creator wrote still count for more: `said` holds the exact words behind an answer, checked against the description here.
 *
 * Since 2026-12-28 it reads two boxes (public/js/two-boxes.js): the games it plays most like, and what you do in it. The second is the
 * creator's own game and wins where they disagree; the AI lists what it changed (`changed`), so the hand-written sheet of the game named
 * is not put back over it.
 *
 * Nothing the AI sends is trusted: every id is checked against the lists it came from.
 */
import { FAMILIES, KIND_BY_ID, defaultKindOf } from '../public/js/route/kinds.js';
import { PACK_SETUPS, setupOf } from '../public/js/route/v2-route.js';
import { EXTRA_FACTS } from '../public/js/route/facts.js';
import { saysPlayers } from '../public/js/route/decide.js';
import { saysAnswer } from '../public/js/route/said-about.js';
import { bothBoxes, boxesForAi, boxesOf } from '../public/js/two-boxes.js';
import { everyday, fixNames, gamesTyped, isNamed, sameGame } from '../public/js/route/game-names.js';
import { carriedLook, carriedWords, fixSpelling, isSomebody, lookPartOf, worldPartOf } from '../public/js/world-words.js';

export { isNamed };

/** Questions a Fortnite island has no choice about. */
export const SKIP = new Set(['platform', 'controls', 'orientation', 'playSpace']);
const NONE = /^(none|nothing)$/;
/** The questions whose answer shapes the whole design: the only ones an AI's doubt counts for. */
export const BIG = new Set(['players', 'sides', 'view', 'control', 'activity', 'time', 'worldShape', 'win', 'failure', 'session', 'hero', 'story']);

/**
 * What a question means where an AI reads it wrongly. Each was found by comparing its answers for 100 well-known games with their keys:
 * these are definitions of the question, never answers for one game.
 */
export const NOTES = {
  timeControl: 'A pause menu does not count: "pause" is only for games built around stopping time to plan, like FTL or Baldur\'s Gate.',
  health: '"health" = only a health bar. "resources" = health and also armour, shield, stamina, energy, mana or an ability meter. "none" = nothing to lose, as in most puzzle, racing, sport, party and card-table games. "needs" = hunger, sleep and the like.',
  scoring: 'Only points the game shows as a score. Story, adventure, role-playing, survival, farming and building games have "none"; experience points and money are not a score.',
  crowd: 'Everything moving on screen at the busiest moment. "few" = under ten. "dozens" = ten to a hundred: most action games. "hundreds" only for swarms and big armies.',
  making: '"none" unless players turn ingredients into things or run machines. Buying or upgrading is not making.',
  vision: '"all" unless a fog hides the map until units are near, or players hide a hand of cards. A first-person view is still "all".',
  tasks: '"yes" = quests, missions or a list of objectives. "daily" = also new ones every day or week, as in most mobile and live online games. "no" = the game is its own goal, as in most puzzle and arcade games.',
  hazards: 'Spikes, lava, pits, traps, saws, poison. "zone" = a closing storm or circle.',
  spawn: 'Where the player comes back or enemies appear. "checkpoint" for games with checkpoints or rest points; "fixed" for set spawn points in a match; "start" for boards and puzzles.',
  saveRule: '"limited" when the game saves at checkpoints or rest points and does not let players keep many saves; "free" when they can save and load at will; "suspend-run" for runs.',
  save: 'What is kept when you quit. "server" for always-online and mobile games with an account; "scores" when only a best score is kept.',
  growMax: '"yes" only when the maximum can be raised for good or for the run (hearts, levels, upgrades).',
  damageTypes: '"yes" only when some enemies or characters resist or are weak to certain kinds of attack (fire, ice, armour).',
  items: 'Things the player holds: "pickups" lie around to grab, "slots" = a few equipped at once, "carry" = an inventory. "none" for games without any.',
  money: 'Money or coins inside the game that players spend.',
  records: 'Best times, high scores, win counts or statistics the player can look at.',
  difficulty: '"chosen" only when there is an easy, normal, hard choice. "ladder" = harder tiers unlocked by winning. "fixed" = the same for everyone, even when later levels are harder.',
  enemies: 'Computer-controlled ones only. "none" when every opponent is a person or there is no opponent. Sensing by sight and sound ("senses") only matters where sneaking matters. "battles" when you fight them one battle at a time and they take their turn, as in deckbuilders, card battlers, turn-based role-playing games, turn-based tactics, monster collectors and auto battlers: then never "chase", unless they also walk around in the world between battles. An opponent who stands in for another player, with a deck, a team or pieces like yours (Hearthstone, chess), is "rivals".',
  arrivals: '"encounters" when you fight them one battle at a time. "placed" when enemies wait where the level puts them; add "bosses" for boss fights, and "waves" only when they come in groups one after another.',
  world: 'How long the place stays as the player left it: "match" = fresh every match; "run" = fresh every run; "save" = kept in the save file; "shared" = one online world.',
  competitive: '"both" when the game has casual and ranked playlists, as most competitive online games do.',
  powers: 'Abilities with a cooldown or a meter.',
  areas: 'Places with rules of their own: a safe room, a goal, a shop, a no-build zone.',
  characters: 'People to talk to in the game. Not other players, and not announcers.',
  hero: 'Who the player IS. "set" = one character the game gives everybody (Mario, Geralt). "pick" = players choose one of several before playing (fighters, racers, heroes with powers). "team" = one player has several and swaps between them (a party, a football team). "make" = players make or name their own (Skyrim, Minecraft, Stardew Valley, a school of magic you join as yourself). "none" = nobody: a puzzle, a card table, a city from above, a car on its own.',
  story: 'How set the story is, whoever the player is. "none" = whatever players do is the story (building, matches, puzzles, sport). "some" = characters and a world with a past, but no main story to follow. "main" = one main story, and players choose when and how to reach it (open worlds). "set" = told in order from start to end. A dating or romance game has at least "main".',
  rewards: 'What is handed out when a match, level or mission ends.',
  business: 'How the real game earns money: a paid game is "premium"; most free phone games are "energy", "gacha" or "cosmetics".',
  players: 'Every way it is usually played, the most usual first.',
  sides: 'Leave out for a game only one person plays.'
};

const answersOf = (q) => q.answers.map((a) => `${a.id} = ${a.label}`).join('; ');
const line = (q, key = q.id) => `${key}${q.multi ? ` (list${q.max ? `, up to ${q.max}` : ''})` : ''}: ${q.prompt} ${answersOf(q)}.${NOTES[key] ? ` NOTE: ${NOTES[key]}` : ''}`;

/** A kind of game's own questions, keyed as the guide keys them ("solo-shooter.fights", "feel.platformer.forgiving"). */
export function packQuestions(qdata) {
  const out = [];
  for (const p of qdata.packs || []) {
    for (const q of p.questions || []) out.push({ ...q, key: `${p.id}.${q.id}`, pack: p.id });
    for (const q of p.feel || []) out.push({ ...q, key: `feel.${p.id}.${q.id}`, pack: p.id });
  }
  return out;
}

/** The Fortnite setups of one group, a folded setup's arrangements each on their own: [{ id, label, base }]. */
export function setupsOf(packId) {
  const out = [];
  for (const id of PACK_SETUPS[packId] || []) {
    const s = setupOf(id);
    if (!s) continue;
    if (s.t.variants) for (const v of s.t.variants) out.push({ id: v.id, label: `${s.t.label}: ${v.label}`, base: id });
    else out.push({ id, label: s.t.label, base: id });
  }
  return out;
}

/** `input` is { like, text }, or a plain string: an old single description. A game's name is spelled out for the AI ("mario cart" is Mario Kart). */
export function buildReadPrompt(input, qdata) {
  input = fixNames(input);
  const { like, text } = boxesOf(input);
  const both = Boolean(like && text);
  const lines = [
    'You fill in a game design form for a creator who described their game in a few words. Answer EVERY question below for THEIR game, so they do not have to.',
    '',
    'How to answer:',
    '1. If the words name or plainly refer to a game you know ("a Doom clone", "like Stardew Valley", "elden ring but cute"), answer from how that game really plays: its own rules, not what is typical of its kind. Then apply whatever the creator changes.',
    '2. If they name two or more games ("X meets Y", "like X and Y"), design ONE game that mixes them: what players do comes from both, and every other answer is the one that makes the mix work. List both in "games". But when they take ONE thing from a second game ("X, but with the grappling hook from Y"), the game is X: answer everything from X, change only what that one thing changes, and set "base" to X.',
    '3. If no game is named, give the answer that fits the description best.',
    '4. The answers describe one game, so they must agree with each other: a game for one player has no team win and no shared world; an endless game has no ending; enemies cannot come in waves when there are no enemies.',
    '5. Say what is true, also when it is "none" or "no". "none" and "nothing" never sit in a list beside something else.',
    ...(like ? [`6. BOX 1 names games for how they PLAY. Take the mechanics from them: what players do, the view, the fights, getting stronger, how it ends.${both ? ' BOX 2 is the creator\'s own game. Where the two disagree, BOX 2 wins, and every other answer must then agree with it.' : ''}`] : []),
    ...(both ? ['In "changed", list the question ids (and "kind") where BOX 2 makes the answer different from the game named in BOX 1; at most 8, usually none to four. When it is no longer that kind of game, ["kind"] is enough. Saying more about what that game does already changes nothing. A game with nothing changed: [].'] : []), // with one box the AI listed changes that were none (28 December)
    '',
    'Be honest about what you do not know. "unsure" may hold ONLY these: kind, players, sides, view, control, activity, time, worldShape, win, failure, session, hero, story, and the first question of the kind\'s group; at most three, the most important first. List one only when the words and the games named truly leave two answers about as likely, with the other answer and a reason of at most 10 words. A well-known game with a small change leaves nothing unsure: send {}. A vague description ("a shooting game", "something with friends") leaves the kind and the players unsure.',
    'In "said", give the exact words (at most 8, copied from the description) for each question the description itself answers. The name of a game is not an answer to a question: leave those out.',
    'In "place", copy word for word, from either box, every part that says WHERE the creator\'s own game is set, such as "a kids bedroom", "a town run by cats" or, from "steal a painting from a museum in Paris", "a museum in Paris" (BOX 1 can say it too: "a racing game set in a volcano"). In "you", copy the words that say WHO THE PLAYER is, such as "a bug" or "a tired night guard with a robot dog". Give [] and "" when they do not say: rooms, levels, what players do, and the people they meet, fight, date or protect are not that, and neither is the name of a game or the world of a game that is only named.',
    'In "look", copy word for word every part that says what the creator\'s own game LOOKS like: its art style, colours, light or how real it is, such as "pixel art", "neon lights everywhere", "muddy, grim, realistic", "like a watercolour picture book", "golden autumn light". Keep each part whole, with the "like ..." after it. Leave out the camera view, sounds, what players do and how it feels to play. [] when they do not say.',
    'In "spelling", give every plainly misspelt word in both boxes with the right one, such as {"scool":"school","corse":"course"}. {} when there are none.',
    'In "otherKinds", give three other kinds of game the creator could just as well mean, the likeliest first.',
    '',
    'Reply with one JSON object only, no prose, in this shape:',
    `{"games":[{"name":"<title of a real, published game>","quote":"<the words that name it>"}],"kind":"<kind id>","base":"<only when one thing is borrowed from a second game: the title it mainly plays like>","otherKinds":["<kind id>","<kind id>","<kind id>"],${both ? '"changed":["<question id, or kind>"],' : ''}"place":["<their exact words>"],"you":"<their exact words, or empty>","look":["<their exact words>"],"spelling":{},"setup":"<setup id>","answers":{"<question id>":"<answer id>","<question id (list)>":["<answer id>","<answer id>"]},"said":{"<question id>":"<exact words>"},"unsure":{"<question id, or kind>":{"or":"<the other answer id>","why":"<short reason>"}}}`,
    '',
    boxesForAi(input),
    '',
    'Questions:'
  ];
  for (const q of qdata.questions) if (!SKIP.has(q.id)) lines.push(line(q));
  for (const f of EXTRA_FACTS) lines.push(`${f.id}: ${f.prompt} ${f.number ? 'A whole number.' : `${f.answers.map(([id, label]) => `${id} = ${label}`).join('; ')}.`}`);
  lines.push('', 'Kinds of game: pick "kind", the one closest, from these. A game for one player is never a team shooter or a battle royale. The group in [brackets] decides which extra questions and setups below apply.');
  for (const f of FAMILIES) {
    lines.push(`${f.name}:`);
    for (const id of f.kinds) {
      const k = KIND_BY_ID.get(id);
      if (k) lines.push(`  ${k.id} [${k.pack}] = ${k.name}: ${k.line} (like ${k.examples.slice(0, 3).join(', ')})`);
    }
  }
  lines.push('', 'Extra questions and setups by group. Answer only those of the group of the kind you picked, with the ids as written, and pick "setup" from that group:');
  const own = packQuestions(qdata);
  for (const p of qdata.packs || []) {
    lines.push(`[${p.id}]`);
    for (const q of own.filter((x) => x.pack === p.id)) lines.push(`  ${line(q, q.key)}`);
    lines.push(`  setup: ${setupsOf(p.id).map((s) => `${s.id} = ${s.label}`).join('; ')}`);
  }
  return lines.join('\n');
}

/** Words as they are compared: lower case, letters and digits only, single spaces. */
export const plain = (t) => ` ${String(t || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const short = (v, n) => String(v || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

/** Keep the ids that are real for one question; null when none is. */
function tidy(q, value) {
  const ids = new Set(q.answers.map((a) => a.id));
  let picked = [...new Set((Array.isArray(value) ? value : [value]).filter((v) => typeof v === 'string' && ids.has(v)))];
  if (picked.length > 1) picked = picked.filter((v) => !NONE.test(v));
  if (!picked.length) return null;
  if (!q.multi) return picked[0];
  return q.max ? picked.slice(0, q.max) : picked;
}

/** The group was given in place of a kind: the first other kind it thought of in that group says more than the group's usual one. */
const inGroup = (pack, others) => (Array.isArray(others) ? others : []).map((id) => KIND_BY_ID.get(id)).find((k) => k && k.pack === pack) || null;

/**
 * The AI's reply, checked: { answers, conf, alt, why, facts, kind, pack, kindConf, kindAlt, otherKinds, setup, arrange, games, game }.
 *   base       the game it mainly plays like, when only one thing is borrowed from another; changed: the ids the creator's words change
 *   conf[key]  'said'   the creator's own words say it (the quote is in the description)
 *              'game'   known from a game they named
 *              'likely' the AI's best answer, not in doubt
 *              'unsure' another answer is about as likely (alt[key] holds it)
 */
export function acceptRead(reply, qdata, input = '') {
  const text = bothBoxes(input);
  const boxes = boxesOf(input);
  const both = Boolean(boxes.like && boxes.text);
  const out = { base: null, changed: [], answers: {}, conf: {}, alt: {}, why: {}, facts: {}, kind: null, pack: null, kindConf: null, kindAlt: null, otherKinds: [], setup: null, arrange: null, games: [], game: null, world: '', who: '', look: '' };
  if (!reply || typeof reply !== 'object' || Array.isArray(reply)) return out;
  /* The AI read the names spelled out, so its quotes may be from either. */
  const hay = `${plain(text)}|${plain(bothBoxes(fixNames(input)))}`;
  const typed = gamesTyped(input);
  /* Where it is and who is in it, when they said so already: the design walk starts its first box with it. */
  const named = new Set((Array.isArray(reply.games) ? reply.games : []).map((g) => plain(typeof g === 'string' ? g : g && g.name)));
  const mine = (quotes) => carriedWords((Array.isArray(quotes) ? quotes : [quotes]).filter((x) => typeof x === 'string' && !typed.some((g) => sameGame(x, g.name)) && !named.has(plain(x))), text);
  /* Some models look for a place in the second box only. */
  out.world = fixSpelling(mine(reply.place || reply.world) || mine(worldPartOf('', [boxes.like, boxes.text].filter(Boolean).join('. '))), reply.spelling);
  /* Somebody you keep safe, meet or fight is not who you are. */
  const you = mine(reply.you);
  const before = you ? text.slice(0, Math.max(0, text.toLowerCase().indexOf(you.toLowerCase()))) : '';
  out.who = /^(my|your|our)\s/i.test(you) || /\b(keep\w*|protect\w*|sav(e|es|ing)|rescu\w*|help\w*|find\w*|feed\w*|defend\w*|guard\w*|romanc\w*|dat(e|es|ing)|marry|meet\w*|fight\w*|kill\w*|hunt\w*|chas\w*|escap\w*|with|against|from|of|for|by)(\s+(the|a|an|my|your|some))?\s*$/i.test(before) ? '' : fixSpelling(you, reply.spelling);
  /* "The British" and "up to 4 friends together" are a side and a head count, not somebody. */
  if (!isSomebody(out.who) || /\b(?:the )?other (?:team|side|players)\b/i.test(out.who)) out.who = '';
  out.spelling = Object.fromEntries(Object.entries(obj(reply.spelling)).filter(([x, y]) => typeof y === 'string' && fixSpelling(x, { [x]: y }) !== x).slice(0, 12));
  out.look = fixSpelling(carriedLook(reply.look, text) || lookPartOf(text), reply.spelling);
  for (const g of (Array.isArray(reply.games) ? reply.games : []).slice(0, 3)) {
    const name = short(typeof g === 'string' ? g : g && g.name, 60);
    if (!name) continue;
    /* A game Forge knows by name is called what we call it, however the AI wrote it. */
    const known = typed.find((g) => sameGame(name, g.name));
    if (known) { out.games.push(known.name); continue; }
    /* A title, not a description of one ("a shooting game"). */
    if (!/^[\p{Lu}0-9]/u.test(name) || (/\b(game|shooter|puzzle)$/i.test(name) && plain(name).trim().split(' ').every(everyday))) continue;
    if (isNamed(name, input)) out.games.push(name);
  }
  /* A name that is in the words is named, also when the AI left it out. */
  for (const g of typed) if (out.games.length < 3 && !out.games.some((x) => sameGame(x, g.name))) out.games.push(g.name);
  out.games = [...new Set(out.games)];
  out.game = out.games.length === 1 ? out.games[0] : null;
  if (out.games.length > 1 && typeof reply.base === 'string') out.base = out.games.find((g) => plain(g) === plain(short(reply.base, 60)) || sameGame(short(reply.base, 60), g)) || null;
  /* A small model sometimes gives the group instead of the kind. */
  const k = KIND_BY_ID.get(reply.kind) || (PACK_SETUPS[reply.kind] ? inGroup(reply.kind, reply.otherKinds) || defaultKindOf(reply.kind) : null);
  if (k) { out.kind = k.id; out.pack = k.pack; }
  out.otherKinds = [...new Set((Array.isArray(reply.otherKinds) ? reply.otherKinds : []).filter((id) => KIND_BY_ID.has(id) && id !== out.kind))].slice(0, 3);

  const byKey = new Map([...qdata.questions.filter((q) => !SKIP.has(q.id)).map((q) => [q.id, q]), ...packQuestions(qdata).filter((q) => q.pack === out.pack).map((q) => [q.key, q])]);
  const given = { ...obj(reply.answers), ...obj(reply.extra), ...obj(reply.pack) };
  for (const [key, value] of Object.entries(given)) {
    const q = byKey.get(key) || byKey.get(`${out.pack}.${key}`) || byKey.get(`feel.${out.pack}.${key}`);
    if (!q) continue;
    const v = tidy(q, value);
    if (v !== null) out.answers[q.key || q.id] = v;
  }
  out.changed = [...new Set((both && Array.isArray(reply.changed) ? reply.changed : []).filter((x) => typeof x === 'string').map((x) => (x === 'kind' ? x : [x, `${out.pack}.${x}`, `feel.${out.pack}.${x}`].find((y) => y in out.answers))).filter(Boolean))];
  for (const f of EXTRA_FACTS) {
    const v = given[f.id];
    if (f.number) { const n = Math.round(Number(v)); if (n >= 1 && n <= 50) out.facts[f.id] = n; }
    else if (f.answers.some(([id]) => id === v)) out.facts[f.id] = v;
  }
  if (out.pack) {
    const s = setupsOf(out.pack).find((x) => x.id === (reply.setup || given.setup));
    if (s) { out.setup = s.base; if (s.id !== s.base || (setupOf(s.base).t.variants || []).length) out.arrange = s.id; }
  }

  const base = out.games.length ? 'game' : 'likely';
  for (const key of Object.keys(out.answers)) {
    out.conf[key] = base;
    if (base === 'game') out.why[key] = out.game ? `From what the AI knows of ${out.game}` : `From what the AI knows of ${out.games.join(' and ')}`;
  }
  out.kindConf = out.kind ? base : null;
  const unsure = obj(reply.unsure);
  const firstOwn = packQuestions(qdata).find((q) => q.pack === out.pack);
  for (const [raw, u] of Object.entries(unsure)) {
    if (raw !== 'kind' && !BIG.has(raw) && !(firstOwn && (raw === firstOwn.key || raw === firstOwn.id))) continue;
    const or = typeof u === 'string' ? u : obj(u).or;
    const why = short(obj(u).why, 90);
    if (raw === 'kind') {
      const other = KIND_BY_ID.get(or);
      if (out.kind && other && other.id !== out.kind) { out.kindConf = 'unsure'; out.kindAlt = other.id; out.why.kind = why; }
      continue;
    }
    const q = byKey.get(raw) || byKey.get(`${out.pack}.${raw}`);
    const key = q && (q.key || q.id);
    if (!key || !(key in out.answers)) continue;
    const other = tidy(q, or);
    const now = [].concat(out.answers[key]);
    /* "Unsure" without another answer that differs is not a choice to put to anybody. */
    if (other === null || [].concat(other).every((x) => now.includes(x))) continue;
    out.conf[key] = 'unsure';
    out.alt[key] = other;
    if (why) out.why[key] = why; else delete out.why[key];
  }
  /* The creator's own words come last: they settle a question whatever the AI thought of it. A quote used for everything ("haunted
   * house") settles nothing. */
  const uses = new Map();
  const quotes = Object.entries(obj(reply.said)).filter(([key, w]) => key in out.answers && typeof w === 'string' && plain(w).trim().length >= 3 && hay.includes(plain(w)));
  for (const [, w] of quotes) uses.set(plain(w), (uses.get(plain(w)) || 0) + 1);
  for (const [key, w] of quotes) {
    if (uses.get(plain(w)) > 2 || out.conf[key] === 'unsure') continue;
    /* "A shooting game" does not say how many play. */
    if (key === 'players' && !saysPlayers(w)) continue;
    /* Words that are there, but about something else: "comic book look" is not a side view. */
    if (key !== 'players' && !saysAnswer(key, out.answers[key], w, Object.fromEntries((byKey.get(key) || { answers: [] }).answers.map((x) => [x.id, x.label])))) continue;
    out.conf[key] = 'said';
    out.why[key] = `You wrote "${short(w, 60)}"`;
  }
  return out;
}
