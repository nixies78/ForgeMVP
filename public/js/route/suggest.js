/**
 * suggest.js - a best-fit answer, with a one-line reason, for every core design question v2, from the creator's own words
 * (2026-12-16, Edward: "I told it I wanted a Zelda-like game ... that should give a default answer for 90% of these questions").
 *
 * The cheap, safe layer; no AI and no network, so it works on every deployment and can never fail:
 *   1. The words are scored against a handful of ARCHETYPES (a Zelda-like quest game, a cosy village sim, a racer, a horror game,
 *      a team shooter, a platformer, a puzzle game, a management game, a card roguelike, a party game, a survival sandbox). Each
 *      has a full answer sheet in the same "question=answer+answer" form as question-answers.json (the 61 games laid out by
 *      hand), written from the games the archetype is named after.
 *   2. A few plain keywords then override single questions whatever the archetype ("turn-based", "first person", "co-op").
 *   3. Where the words show no signal (no archetype scores and no override matches) nothing is suggested, so the guide keeps
 *      the usual answer, unmarked. Every answer is checked against the question's own answers before it is handed back.
 *
 * The AI call that already exists (server/describe-answers.mjs, one call per description) still goes first and wins where it
 * answered; this fills what it left. Pure functions: nothing here reads the page or the route.
 */

const parseSheet = (s) => Object.fromEntries(String(s).split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
  const [k, v] = p.split('=').map((x) => x.trim());
  return [k, v.split('+').map((x) => x.trim()).filter(Boolean)];
}));

/* Each archetype: words that point at it (weight per hit), the pack it matches, what to call it in a reason, its sheet, and
 * reasons worth writing by hand (anything else reads "<ref> games usually: <the answer>"). */
export const ARCHETYPES = [
  {
    id: 'adventure-quest', ref: 'Zelda-like', pack: 'action-rpg',
    words: [[/\bzelda\b|breath of the wild|link'?s awakening/, 6], [/\bquests?\b/, 2], [/\bdungeons?\b/, 2], [/action[- ]adventure|\brpg\b|\bheroes?\b/, 2], [/open[- ]world|\bexplor/, 1], [/\bvillage\b|\btown\b|\bkingdom\b/, 1], [/\bswords?\b|\bboss(es)?\b|\bpuzzles? shrines?\b/, 1]],
    sheet: 'players=solo; sides=coop; view=third-person; camera=follow; session=open; win=finish; failure=checkpoint; save=anytime; world=save; saveRule=free; carry=unlocks+upgrades; difficulty=fixed; business=premium; time=realtime; timeControl=none; worldShape=open; worldMaking=handmade; activity=explore+fight+solve; control=one; movement=character; enemies=chase+paths; arrivals=placed+bosses; health=health; growMax=yes; powers=yes; hits=melee; damageTypes=no; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=pickups+slots; money=shop; making=craft; growth=gear; characters=talk; tasks=yes; scoring=none; records=no; rewards=none; vehicles=no; days=days+weather; crowd=few; enemyRespawn=on-rest; scaling=none',
    why: { health: 'health hearts', growMax: 'heart containers that raise your maximum', powers: 'abilities with a wait before reuse', tasks: 'quests that say what to do next', characters: 'villagers to talk to', money: 'a shop for items', areas: 'dungeons, towns and safe spots with their own rules', things: 'doors, switches and chests to use', enemyRespawn: 'enemies come back after you rest', win: 'a story to finish', failure: 'you restart from the last checkpoint', worldShape: 'one big open world', session: 'play as long as you like' }
  },
  {
    id: 'cozy-sim', ref: 'Stardew-like', pack: 'life-sim',
    words: [[/stardew|animal crossing|harvest moon|\bcosy\b|\bcozy\b/, 6], [/\bfarm(s|ing)?\b|\bcrops?\b|\bgarden/, 3], [/\bvillage\b|\bvillagers?\b|\btown\b/, 1], [/\bcraft(ing)?\b|\bdecorat/, 1], [/relax|chill|life sim/, 2]],
    sheet: 'players=solo; sides=coop; view=top-down; camera=follow; session=open; win=none; failure=none; save=end-of-day; world=save; saveRule=free; carry=base+unlocks; difficulty=fixed; business=premium; time=calendar; timeControl=none; worldShape=tiles; worldMaking=handmade; activity=manage+build+collect; control=one; movement=character; enemies=townsfolk; arrivals=placed; health=resources; growMax=yes; powers=no; hits=melee; hazards=no; areas=yes; things=yes; spawn=start; items=pickups+slots; money=shop+trade; making=craft; placement=plots; growth=levels; characters=bonds+talk; tasks=daily; scoring=none; records=no; rewards=none; vehicles=no; days=days+seasons+weather; crowd=few',
    why: { win: 'no winning, you keep a place going', failure: 'nothing is lost when something goes wrong', save: 'saved at the end of each day', time: 'days and seasons pass', tasks: 'daily jobs and requests', characters: 'neighbours to befriend', health: 'an energy bar that runs down during the day', placement: 'plots for crops and buildings' }
  },
  {
    id: 'racing', ref: 'Racer', pack: 'racing',
    words: [[/\brac(e|es|ing|er)\b/, 5], [/mario kart|forza|rocket league|\blaps?\b|drift|\bcars?\b|\bkarts?\b|\bbikes?\b/, 4], [/\btrack\b|speed ?run|\bfinish line\b/, 2]],
    sheet: 'players=solo+online-small; sides=ffa; view=third-person; camera=follow; session=match; win=race; failure=respawn; save=scores; world=match; carry=unlocks; difficulty=chosen; business=premium; time=realtime; timeControl=none; worldShape=track; worldMaking=handmade; activity=race; control=vehicle; movement=physics; enemies=rivals; arrivals=placed; health=none; hazards=yes; spawn=start; items=pickups; money=none; making=none; growth=none; characters=none; tasks=no; scoring=places; records=yes; rewards=grade; matchStructure=cup; tieBreak=stat; competitive=both; groupShape=any; vehicles=yes; crowd=dozens',
    why: { win: 'first across the line wins', control: 'you drive a vehicle', movement: 'driving is physics', worldShape: 'a track', scoring: 'points for finishing places', records: 'best lap and race times', health: 'no health, you race', matchStructure: 'races grouped into a cup', failure: 'you rejoin the track after a crash' }
  },
  {
    id: 'horror', ref: 'Horror', pack: 'horror-stealth',
    words: [[/\bhorror\b|scary|terrif|spooky|haunted|\bghosts?\b|zombies?/, 5], [/\bstealth\b|\bsneak(ing)?\b|\bhide\b|survival horror/, 3], [/resident evil|silent hill|phasmophobia|five nights|outlast/, 6], [/\bmonsters?\b|creepy|\bdark\b/, 1]],
    sheet: 'players=solo; sides=coop; view=first-person; camera=follow; session=run; win=finish; failure=checkpoint; save=checkpoint; world=save; saveRule=limited; carry=knowledge; difficulty=chosen; business=premium; time=realtime; timeControl=none; worldShape=connected; worldMaking=handmade; activity=sneak+explore+survive; control=one; movement=character; enemies=senses+chase; arrivals=encounters; health=health; growMax=no; powers=no; hits=melee; hazards=yes; areas=yes; things=yes; spawn=fixed; items=slots+pickups; money=none; making=none; growth=none; characters=none; tasks=yes; scoring=none; records=no; vehicles=no; days=none; crowd=few; enemyRespawn=never; vision=fog',
    why: { view: 'seen through the character\'s eyes so you cannot see around corners', enemies: 'monsters that listen and hunt you', arrivals: 'scares at set moments', vision: 'you only see what is near', health: 'you can only take a few hits', areas: 'safe rooms and dark areas with their own rules', failure: 'you restart at the last save point', worldShape: 'rooms and corridors that connect' }
  },
  {
    /* 2026-12-21: before this every shooter word meant Team shooter, so "Doom but with updated graphics" was called a team game.
     * Listed before the team shooter so a tie (e.g. "solo fps") goes to the single-player kind. */
    id: 'solo-shooter', ref: 'Doom-like', pack: 'solo-shooter',
    words: [[/\bdoom\b|wolfenstein|half-?life|\bquake\b|boomer shooter|bioshock|serious sam|ultrakill|duke nukem|\bhalo campaign/, 6], [/\bshooter\b|\bfps\b|\bguns?\b|\bshotguns?\b/, 3], [/single[- ]?player|\bsolo\b|\bcampaign\b|\bdemons?\b|\bsecrets?\b|\bkeycards?\b|\blevels?\b/, 2]],
    sheet: 'players=solo; sides=coop; view=first-person; camera=follow; session=run; win=finish; failure=checkpoint; save=checkpoint; world=save; saveRule=free; carry=nothing; difficulty=chosen; business=premium; time=realtime; timeControl=none; worldShape=levels; worldMaking=handmade; activity=shoot; control=one; movement=character; enemies=chase+paths; arrivals=placed+encounters+bosses; health=health; growMax=no; powers=no; hits=hitscan+projectile; damageTypes=no; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=pickups+slots; money=none; making=none; growth=gear; characters=none; tasks=no; scoring=none; records=no; rewards=none; vehicles=no; days=none; crowd=dozens; enemyRespawn=never; scaling=none',
    why: { players: 'one player against the computer', sides: 'you on your own against the game', win: 'reach the end of the last level', worldShape: 'a series of levels', failure: 'you restart at the last checkpoint', items: 'weapons, ammo and health lying around to pick up', things: 'keys, doors and switches', arrivals: 'enemies placed through each level, fights that lock you in, and bosses', hits: 'guns that hit instantly and rockets you can see' }
  },
  {
    id: 'shooter', ref: 'Team shooter', pack: 'team-shooter',
    words: [[/\bshooter\b|\bfps\b|counter-?strike|overwatch|valorant|call of duty|battle royale|fortnite/, 5], [/\bpvp\b|\bversus\b|\bdeathmatch\b|\bcapture the flag\b|ranked/, 3], [/\bteams?\b|\bguns?\b|\brifles?\b/, 1]],
    sheet: 'players=online-small; sides=teams; view=first-person; camera=follow; session=match; win=target; failure=respawn; save=server; world=match; carry=levels+unlocks; difficulty=fixed; business=cosmetics; time=realtime; timeControl=none; worldShape=arena; worldMaking=handmade; activity=shoot; control=one; movement=character; enemies=rivals; arrivals=placed; health=health; growMax=no; powers=yes; hits=hitscan; damageTypes=no; hazards=no; areas=yes; things=no; spawn=random; items=pickups+slots; money=round-buy; growth=gear; scoring=kills; records=yes; rewards=formula; matchStructure=rounds; tieBreak=sudden-death; competitive=both; groupShape=parties; talking=pings+chat; voting=no; vision=all; vehicles=no; days=none; crowd=dozens; scaling=none',
    why: { sides: 'two teams of the same size', win: 'the team that reaches the target wins', hits: 'shots land instantly where you aim', scoring: 'points for eliminations', competitive: 'ranked and casual play', failure: 'you come back after a short wait' }
  },
  {
    id: 'platformer', ref: 'Platformer', pack: 'platformer',
    words: [[/platformer|mario|celeste|hollow knight|sonic|metroidvania/, 6], [/\bjump(ing)?\b|\bplatforms?\b|side[- ]?scroll|\b2d\b|pixel art/, 2], [/\blevels?\b/, 1]],
    sheet: 'players=solo; sides=coop; view=side; camera=follow; session=minutes; win=finish; failure=checkpoint; save=checkpoint; world=run; carry=unlocks; difficulty=fixed; business=premium; time=realtime; timeControl=none; worldShape=levels; worldMaking=handmade; activity=explore+collect; control=one; movement=platformer; enemies=paths; arrivals=placed+bosses; health=health; growMax=no; powers=yes; hits=melee; hazards=yes; areas=no; things=yes; spawn=checkpoint; items=pickups; money=none; making=none; growth=unlock-moves; characters=none; tasks=no; scoring=collecting; records=yes; rewards=grade; vehicles=no; days=none; crowd=few; enemyRespawn=on-return',
    why: { view: 'a side-on view', movement: 'jumping and running between platforms', worldShape: 'a series of levels', failure: 'you restart at the last checkpoint', scoring: 'points for what you collect', growth: 'new moves unlocked along the way', hazards: 'spikes and drops that hurt' }
  },
  {
    id: 'puzzle', ref: 'Puzzle game', pack: 'board-puzzle',
    words: [[/\bpuzzles?\b|tetris|wordle|candy crush|match[- ]3|\bjigsaw\b|sudoku|crossword/, 5], [/\bmatch\b|\bbrain\b|\blogic\b|\btiles?\b/, 1]],
    sheet: 'players=solo; sides=coop; view=fixed-screen; camera=fixed; session=minutes; win=target; failure=none; save=checkpoint; world=run; carry=unlocks; difficulty=ladder; business=premium; time=turns; turnOrder=player-then-world; timeControl=none; worldShape=screen; worldMaking=generated; activity=solve; control=pieces; movement=steps; enemies=none; health=none; powers=no; hazards=no; areas=no; things=no; items=none; money=none; making=none; growth=none; characters=none; tasks=no; scoring=formula; records=yes; rewards=grade; vehicles=no; days=none; crowd=few',
    why: { view: 'the whole board on one screen', control: 'you move pieces', scoring: 'points worked out by a formula', health: 'no health, you solve', worldMaking: 'a new puzzle each time' }
  },
  {
    id: 'strategy', ref: 'Management game', pack: 'management',
    words: [[/\btycoon\b|city ?builder|\bmanage(ment)?\b|strategy|\brts\b|cities skylines|civilization|rimworld|factorio/, 5], [/\bbuild(ing)? (a |an |the )?(city|base|empire|factory|colony)|\bresources?\b|\bempire\b/, 2], [/\bbase\b|\bunits?\b|\beconom/, 1]],
    sheet: 'players=solo; sides=coop; view=isometric; camera=free; session=open; win=objectives; failure=reload; save=anytime; world=save; saveRule=free; carry=nothing; difficulty=chosen; business=premium; time=realtime; timeControl=speeds; worldShape=tiles; worldMaking=handmade; activity=manage+build; control=manager; enemies=rivals; arrivals=waves; health=none; powers=no; hazards=no; areas=yes; things=no; items=none; money=build+trade; making=machines+flows; placement=grid; growth=unlock-moves; characters=none; tasks=yes; scoring=formula; records=yes; rewards=formula; vehicles=no; days=days; crowd=hundreds',
    why: { control: 'you run things rather than play one character', timeControl: 'you can pause and speed time up', money: 'money spent to build and trade', making: 'production chains and machines', placement: 'buildings go on a grid', camera: 'you move the view over the map', crowd: 'many things moving at once' }
  },
  {
    id: 'card-roguelike', ref: 'Card roguelike', pack: 'card-game',
    words: [[/deck ?build|slay the spire|balatro|hearthstone|card game|\bcards?\b/, 5], [/roguelike|roguelite|\bhades\b|vampire survivors|\brun-based\b|procedural/, 4], [/\bpermadeath\b|\brandomi[sz]ed\b/, 2]],
    sheet: 'players=solo; sides=coop; view=fixed-screen; camera=fixed; session=run; win=finish; failure=run-over; save=checkpoint; world=run; saveRule=suspend-run; carry=unlocks+knowledge; difficulty=ladder; business=premium; time=turns; turnOrder=player-then-world; timeControl=none; worldShape=branching; worldMaking=generated; activity=cards+fight; control=one; movement=steps; enemies=paths; arrivals=encounters+bosses; health=health; growMax=yes; powers=no; hits=chance; hazards=no; areas=no; things=no; items=none; money=shop; making=none; growth=deck; cards=yes; characters=none; tasks=no; scoring=none; records=yes; rewards=none; vehicles=no; days=none; crowd=few',
    why: { cards: 'you act by playing cards', growth: 'you build a stronger deck as you go', failure: 'a failed run ends and you start over', carry: 'unlocks that help the next run', worldMaking: 'every run is different', worldShape: 'a map of branching paths', time: 'turns, one move at a time' }
  },
  {
    id: 'party', ref: 'Party game', pack: 'party',
    words: [[/\bparty game\b|fall guys|mario party|overcooked|\bmini-?games?\b|jackbox/, 6], [/\bfriends\b|\bfamily\b|\bcouch\b|\bsilly\b|\bchaos\b/, 1]],
    sheet: 'players=couch+online-small; sides=ffa; view=top-down; camera=fixed; session=match; win=last; failure=respawn; save=scores; world=match; carry=unlocks; difficulty=fixed; business=cosmetics; time=realtime; timeControl=none; worldShape=arena; worldMaking=handmade; activity=minigames; control=one; movement=physics; enemies=none; health=none; powers=no; hazards=yes; items=pickups; money=none; making=none; growth=none; tasks=no; scoring=formula; records=no; rewards=formula; matchStructure=show; competitive=casual; groupShape=drop-in; talking=chat; vehicles=no; days=none; crowd=dozens',
    why: { activity: 'a run of short mini-games', matchStructure: 'a show of rounds', competitive: 'casual fun, no ranking', groupShape: 'friends drop in any time', sides: 'everyone for themselves' }
  },
  {
    id: 'sandbox', ref: 'Survival sandbox', pack: 'build-sandbox',
    words: [[/minecraft|terraria|\bsandbox\b|survival craft|valheim|\bsurvival\b/, 5], [/\bcraft(ing)?\b|\bbuild(ing)?\b|\bresources?\b|\bgather/, 1]],
    sheet: 'players=solo+online-small; sides=coop; view=first-person; camera=follow; session=open; win=none; failure=respawn; save=anytime; world=save; saveRule=free; carry=base+unlocks; difficulty=chosen; business=premium; time=realtime; timeControl=none; worldShape=blocks; worldMaking=generated-once; activity=build+survive+explore; control=one; movement=character; enemies=chase; arrivals=waves; health=resources; growMax=no; powers=no; hits=melee; hazards=yes; areas=no; things=yes; spawn=start; items=slots+pickups; money=none; making=craft; placement=free; growth=gear; characters=none; tasks=no; scoring=none; records=no; vehicles=no; days=days+weather; crowd=few; enemyRespawn=timed',
    why: { worldShape: 'a world made of blocks', worldMaking: 'the world is generated once and kept', making: 'you craft what you need', placement: 'build anywhere', failure: 'you come back at the start after dying', days: 'day and night with weather', win: 'no winning, you make your own goals' }
  }
];

/** Plain keywords that decide one question whatever the archetype. [pattern, { question: [answers] }, reason]. */
const OVERRIDES = [
  [/\bsolo\b|single[- ]?player|\bby (my|them|your)self\b|\bone player\b/, { players: ['solo'], sides: ['coop'] }, 'you described a single-player game'],
  [/\bco-?op\b|\bwith (a )?friends?\b|\btogether\b/, { sides: ['coop'] }, 'you described playing together'],
  [/\bmultiplayer\b|\bonline\b/, { players: ['online-small'] }, 'you described an online game'],
  [/\b(vs|versus|against each other|pvp)\b/, { sides: ['ffa'] }, 'you described players against each other'],
  [/turn[- ]?based|\bturns\b/, { time: ['turns'] }, 'you described turn-based play'],
  [/first[- ]person|\bfps\b/, { view: ['first-person'] }, 'you described first person'],
  [/third[- ]person|over the shoulder/, { view: ['third-person'] }, 'you described third person'],
  [/top[- ]?down/, { view: ['top-down'] }, 'you described a top-down view'],
  [/isometric/, { view: ['isometric'] }, 'you described an isometric view'],
  [/side[- ]?scroll|\b2d\b platformer|side view/, { view: ['side'] }, 'you described a side view'],
  [/\bprocedural|randomly generated|\bgenerated\b/, { worldMaking: ['generated'] }, 'you described a generated world'],
  [/permadeath|\broguelike\b/, { failure: ['run-over'], session: ['run'] }, 'you described runs that end on death'],
  [/\bboss(es)?\b/, { arrivals: ['placed', 'bosses'] }, 'you mentioned bosses'],
  [/\bseasons?\b/, { days: ['days', 'seasons'] }, 'you mentioned seasons'],
  [/\bno (money|shops?)\b/, { money: ['none'] }, 'you said no money'],
  [/\bpause\b/, { timeControl: ['pause'] }, 'you mentioned pausing'],
  [/\bmotion|\btilt/, { controls: ['motion'] }, 'you mentioned motion controls']
];

const clean = (text) => ` ${String(text || '').toLowerCase().replace(/[^a-z0-9'+ -]+/g, ' ').replace(/\s+/g, ' ')} `;

/** The archetype the words point at (best score; pack hint only adds), or null when no word shows a signal. */
export function archetypeOf(text, { pack = null } = {}) {
  const hay = clean(text);
  let best = null;
  for (const arch of ARCHETYPES) {
    let score = 0;
    for (const [re, weight] of arch.words) if (re.test(hay)) score += weight;
    if (score > 0 && pack && arch.pack === pack) score += 3;
    if (score > 0 && (!best || score > best.score)) best = { arch, score };
  }
  return best && best.score >= 2 ? best.arch : null;
}

/* Whatever the archetype: no private copies of a dungeon or quest unless the words ask (no override does yet). */
const ALWAYS = { private: ['no'] };
const SHEETS = new Map(ARCHETYPES.map((a) => [a.id, { ...ALWAYS, ...parseSheet(a.sheet) }]));

/** Questions the guide itself never asks through askV2 (it has its own screens for them), so no suggestion is needed. */
export const NOT_ASKED = new Set(['platform', 'controls', 'orientation', 'playSpace']);
const lower = (s) => String(s || '').replace(/^./, (c) => c.toLowerCase());

/**
 * The suggestion for one question: { ids, why } or null. `q` is the question from questions.json. The words decide; the
 * question's own answers are the only ids that can come back. `context.answers` (answers so far) lets a rule read earlier
 * answers: a creator who already said "no combat" is not suggested a health bar.
 */
export function suggestFor(q, text, context = {}) {
  const hay = clean(text);
  if (!hay.trim() || !q || !Array.isArray(q.answers)) return null;
  const valid = new Set(q.answers.map((a) => a.id));
  const label = (id) => (q.answers.find((a) => a.id === id) || {}).label || id;
  const tidy = (ids) => {
    const picked = [...new Set(ids.filter((x) => valid.has(x)))];
    return picked.length ? (q.multi ? (q.max ? picked.slice(0, q.max) : picked) : picked.slice(0, 1)) : null;
  };
  for (const [re, answers, why] of OVERRIDES) {
    if (answers[q.id] && re.test(hay)) {
      const ids = tidy(answers[q.id]);
      if (ids) return { ids, why: `${why}: ${lower(ids.map(label).join(', '))}`.slice(0, 120), source: 'keyword' };
    }
  }
  const arch = archetypeOf(text, { pack: context.pack || null });
  if (!arch) return null;
  const sheet = SHEETS.get(arch.id);
  const ids = tidy(sheet[q.id] || []);
  if (!ids) return null;
  const said = arch.why && arch.why[q.id];
  const names = ids.map(label);
  const short = names.join(', ');
  const bare = names.length === 1 && /^(yes|no)\b[,:]?/i.test(names[0]);
  const line = said ? `${arch.ref}: ${said}` : bare ? `${arch.ref} games usually say ${lower(names[0].split(/[,:]/)[0])} to this` : `${arch.ref} games usually: ${lower(short)}`;
  return { ids, why: line.length > 110 ? `${line.slice(0, 107).replace(/\s+\S*$/, '')}...` : line, source: arch.id };
}

/** Suggestions for many questions at once: { key: { ids, why } }. Only keys with a suggestion are present. */
export function suggestAll(questions, text, context = {}) {
  const out = {};
  for (const q of questions) {
    if (!q || /\./.test(q.key || q.id || '')) continue; // a pack question (keyed "<pack>.<id>") keeps its usual answer
    const s = suggestFor({ ...q, id: q.id }, text, context);
    if (s) out[q.key || q.id] = s;
  }
  return out;
}

/** Every core question id the sheets can speak to: used by the tests to prove each question has a suggester. */
export const SUGGESTED_QUESTION_IDS = new Set([...SHEETS.values()].flatMap((s) => Object.keys(s)));
