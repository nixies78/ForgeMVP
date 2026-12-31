/**
 * said-about.js - did the creator's words really say this answer? (2026-12-29, after 20 test games: "comic book look" had become "You said: from the
 * side", and "tower defence" never earned "You said" for the kind of game.)
 *
 * One table of what people write when they mean an answer. It is read two ways: a quote the AI gives counts only when it is about that
 * question and that answer, and an answer the AI only called likely is the creator's when their words plainly say it. It never picks an answer.
 *
 * Pure: no DOM, no network. Used by the pages and by the server.
 */

/** question id -> { answer id: words that say it }. `$` in front of a rule: the rule has its own "no" in it. */
const SAYS = {
  sides: {
    coop: /\bco-?op\b|\bcooperat\w*|\b(?:us|we|friends|mates|players|everyone) (?:all )?(?:against|vs\.?|versus) (?!each|one)|\bsame (?:side|team)\b|\bfriends together\b|\b(?:play|work|fight|build|survive|explore|escape|cook|team)\w* (?:\w+ ){0,2}together\b/,
    ffa: /\bfree[- ]for[- ]all\b|\beveryone for themsel\w+|\bagainst each other\b|\bpvp\b|\brac(?:e|ing) (?:\w+ )?(?:other|each|real) |\b(?:who|everyone) (?:gets|wins|races|is first)\b/,
    teams: /\b(?!1 ?v)\d+ ?(?:v|vs\.?|versus) ?\d+\b|\b(?:two|2|three|3|four|4|rival|both|opposing) teams\b|\bteams of\b|\bteam (?:game|sport|shooter|vs|versus|against)\b|\bother team\b|\bmy team\b/,
    duel: /\b1 ?(?:v|vs\.?|versus|on) ?1\b|\bone[- ](?:on|against|versus|vs)[- ]one\b|\bduels?\b/,
    asymmetric: /\bone (?:hunter|killer|monster|player|seeker) (?:against|vs\.?|versus|hunts|chases)\b|\b1 ?(?:v|vs\.?) ?[2-9]\b|\bone team\b.*\bother team\b|\basymmetric\w*|\bhide[- ]and[- ]seek\b/,
    secret: /\bimpost[eo]rs?\b|\btraitors?\b|\bsecretly\b|\bhidden roles?\b|\bbetray\w*/,
    crews: /\bcrews\b|\bguilds?\b|\bclans?\b/, social: /\bhang(?:ing)? out\b|\bsocial (?:game|space|hub)\b|\bno teams\b|\bvisit each other\b/
  },
  view: {
    side: /\bside[- ]?(?:on|scroll\w*|view)\b|\bfrom the side\b|\b2d platform\w*/, 'top-down': /\btop[- ]?down\b|\b(?:from|seen from|look(?:ing)? (?:down )?from) (?:high )?above\b|\bbird'?s?[- ]?eye\b|\boverhead (?:view|camera)\b/,
    isometric: /\bisometric\b/, 'third-person': /\b(?:third|3rd)[- ]person\b|\bover[- ]the[- ]shoulder\b|\b(?:camera|view|seen) (?:\w+ )?(?:from )?behind\b/,
    'first-person': /\b(?:first|1st)[- ]person\b|\bfps\b|\bthrough (?:the |your |their |his |her |my )?(?:\w+ )?(?:own )?eyes\b/, vr: /\bvr\b|\bvirtual reality\b/, 'fixed-screen': /\b(?:fixed|one|single|static) (?:screen|camera)\b/
  },
  camera: { split: /\bsplit[- ]?screen\b/, fixed: /\bfixed camera\b/ },
  session: {
    minutes: /\b(?:quick|short) (?:goes|go|games?|rounds?|match(?:es)?|sessions?|levels?)\b|\b(?:a few|couple of|[1-9]|two|three|four|five)[- ]min\w*/, match: /\b(?:1\d|20|25|30|ten|fifteen|twenty)[- ]min\w*/,
    run: /\broguel?\w*|\b(?:each|every|one|per|a single) run\b|\b(?:45|60)[- ]min\w*|\ban hour\b/, open: /\bas long as (?:you|they) (?:like|want)\b|\bendless\w*|\bnever ends?\b/
  },
  win: {
    last: /\blast (?:one|man|woman|player|person|kart|car|snail) (?:standing|alive|left)\b|\bbattle royale\b/, 'last-team': /\blast (?:team|squad)\b/, timer: /\b(?:when|before|until) (?:the )?(?:time|clock|timer) (?:runs|is|goes)\b|\bmost (?:points|goals|kills|coins) wins?\b/,
    target: /\bfirst (?:one |team |player )?to (?:\d+|get|score|reach|win)\b|\b(?:first|race) to (?:three|five|ten|twenty)\b/, finish: /\b(?:reach|get to|make it to|get out|escape)\b(?! up)|\b(?:proper|happy|an?|the|real) ending\b/,
    objectives: /\b(?:complete|finish) (?:the |all |your )?(?:\w+ )?(?:mission|job|tasks?|objectives?|quests?)\b|\bget (?:your|my|the|their) \w+ out\b|\bbreak into\b|\bsteal\b|\brescue\b/, waves: /\bhold out\b|\b(?:surviv\w*|last|stay alive) (?:for )?(?:\w+ )?(?:\d+|[a-z]+(?:teen|ty)|five|six|seven|eight|nine|ten|eleven|twelve)[- ]min\w*|\bsurviv\w* (?:\w+ ){0,3}waves?\b|\b\d+ waves\b|\bevery wave\b/,
    race: /\bfirst (?:one )?(?:to|across|over|past) (?:the )?(?:finish|line|top|end|flag)\b|\bfinish line\b|\bgets? (?:to|there|over) .{0,24}\bf(?:ir|ri)st\b|\brac(?:e|es|er|ers|ing)\b/, sides: /\bone team\b.*\bother team\b/, vote: /\bvot(?:e|es|ing)\b/,
    'lives-out': /\b(?:run out of|out of|lose all) (?:\w+ )?lives\b/, 'board-full': /\bboard (?:fills|is full)\b/, none: /$\bno (?:goals?|winning|ending|end)\b|\bno way to (?:win or )?lose\b|\b(?:can'?t|cannot|no way to|never|nothing to) win\b|\bsandbox\b|\bendless\w*|\bnever ends?\b|\bplay forever\b/
  },
  failure: {
    'run-over': /\bstart\w* (?:the (?:whole )?run |all )?(?:over|again)\b|\bperma[- ]?death\b|\bpermanent death\b|\bone life\b|\blose everything\b|\broguel?ikes?\b/, 'room-restart': /\bback to the start of the (?:room|level)\b/, checkpoint: /\bcheck ?-?po?i?nts?\b/,
    lives: /\b(?:\d|two|three|five|extra|few|out of|lose a) (?:lives|life)\b|\bgame over\b/, knocked: /\bknocked down\b|\breviv\w*|\bbring (?:you|them|him|her|each other) back\b/, respawn: /\brespawn\w*/, out: /\beliminat\w*|\bknocked out\b|\bout for the round\b/,
    'drop-currency': /\bdrop\w* (?:your |all )?(?:money|coins|souls)\b/, none: /$\b(?:can'?t|cannot|can not|no way to|never|nothing to|impossible to) (?:really )?(?:lose|fail|die)\b|\bno (?:losing|failing|dying|death|game over)\b/
  },
  time: { turns: /\bturn[- ]?based\b|\b(?:take|takes|taking|in) turns\b/, music: /\brhythm\b|\bto the (?:beat|music)\b|\bthe beats?\b/, calendar: /\bseasons?\b|\bday by day\b|\bcalendar\b/, realtime: /\breal[- ]?time\b/, narrative: /\bchoices matter\b|\bvisual novel\b/ },
  timeControl: { pause: /\bpaus\w+\b/, loop: /\btime loop\w*/ },
  worldShape: {
    open: /\bopen[- ]world\b|\bbig world\b/, levels: /\blevels\b|\bmissions\b|\bchapters\b/, arena: /\barenas?\b/, track: /\b(?:race ?)?tracks?\b|\bcircuits?\b|\bobst?a?b?s?t?acle co?u?rse?s?\b/, hub: /\bhub\b/, connected: /\bmetroidvania\b|\bconnected rooms\b/, lanes: /\blanes?\b|\btower defen[cs]e\b/,
    tiles: /\btiles?\b/, blocks: /\bblocks\b|\bvoxels?\b/, screen: /\b(?:one|single) screen\b|\bon a board\b/, branching: /\bbranching (?:map|path)s?\b/, shared: /\bmmo\w*|\bshared world\b/
  },
  worldMaking: { generated: /\bprocedural\w*|\b(?:randomly )?generated\b|\brandom(?:i[sz]ed)? (?:levels?|maps?|rooms?|dungeons?|worlds?)\b|\bdifferent every time\b/, handmade: /\bhand[- ]?(?:made|built|crafted)\b/, daily: /\b(?:new|different) (?:\w+ )?(?:every|each) day\b/ },
  activity: {
    fight: /\bfight\w*|\bcombat\b|\bbattles?\b|\bbrawl\w*|\bbeat(?:ing)? (?:up|'?em)\b|\bswords?\b|\bslash\w*/, shoot: /\bshoot\w*|\bguns?\b|\bfps\b|\bsnip\w+/, race: /\brac(?:e|es|er|ers|ing)\b|\bwho gets to\b/, score: /\bgoals\b|\bbasketball\b|\bfootball\b|\bsoccer\b|\bhockey\b|\btennis\b|\bhoops\b|\bscor(?:e|es|ing)\b/,
    solve: /\bpuzzl\w*|\bsolv\w+|\briddles?\b/, deduce: /\bclues?\b|\bdetectives?\b|\bmyster\w+|\bsuspects?\b|\binvestigat\w*|\bmurders?\b|\bwhodunn?it\b|\bdeduc\w+/, build: /\bbuild\w*|\bconstruct\w*/, manage: /\bmanag\w+|\btycoon\b|\bgrow (?:veg\w*|crops|plants|food|flowers|your|the)\b|\brun (?:an?|your|the) (?:\w+ ){0,2}(?:hotel|shop|cafe|farm|restaurant|zoo|park|bar|business|bakery|hospital|town|city|school|inn|theme park)\b|\bfarm(?:ing)?\b/,
    talk: /\btalk\w*|\bnatter\b|\bchat(?:s|ting)?\b|\bchoices\b|\bdialogue\b|\bdat(?:e|es|ing)\b|\bromanc\w*|\bfall (?:for|in love)\b|\bconversations?\b/, survive: /\bsurviv\w*|\byou hide\b|\bhid(?:e|ing) from\b/, music: /\brhythm\b|\bmusic game\b|\bthe beats?\b|\bdrum\w*|\bdanc(?:e|ing)\b/,
    collect: /\bcollect\w*|\bgather\w*|\bscaveng\w*|\bloot\w*|\bfind (?:clues|items|things|treasure)\b/, explore: /\bexplor\w*/, sneak: /\bsneak\w*|\bstealth\w*|\bhid(?:e|ing)\b|\bwithout (?:\w+ ){0,3}(?:seeing|noticing|being seen)\b/, defend: /\bdefen[cd]\w*|\bhold(?:ing)? (?:out|off|the line|a trench)\b|\bagainst waves\b/,
    cards: /\bcards?\b/, minigames: /\bmini[- ]?games?\b|\bobst?a?b?s?t?acle co?u?rse?s?\b|\bobby\b/
  },
  control: { vehicle: /\bdriv(?:e|es|ing|er)\b|\bkarts?\b|\bpilot\w*|\bracing\b|\bfly(?:ing)? an?\b/, party: /\bparty of\b/, 'team-switch': /\b(?:swap|switch|change)\w* between\b/, army: /\barm(?:y|ies)\b/, squad: /\bsquads?\b/, manager: /\btycoon\b|\bmanag\w+\b|\bno characters?\b/ },
  movement: { platformer: /\bplatform\w*|\bjump\w*|\bparkour\b/, physics: /\bphysics\b|\bragdoll\w*|\bwobbl\w*/, steps: /\btile by tile\b/ },
  hero: {
    set: /\b(?:you are|you'?re|ur|you play(?: as)?|play as|playing as) (?:an? |the )?(?!going|trying|not|on|in|all|able|free|just|holding|against|a team)[a-z]+(?!ing)\b/, pick: /\b(?:pick|choose|select|choice of|roster of)\b.{0,24}\b(?:characters?|heroes|hero|fighters?|classes|champions?|racers?|snails?)\b|\bthe (?:fighters|heroes|racers|characters) are\b/,
    team: /\b(?:swap|switch|change)\w* between\b|\b(?:crew|party|team) of (?:three|four|five|two|\d|heroes|adventurers)\b/, make: /\b(?:make|create|customi[sz]e|design) (?:your|their|my|a|an)(?: own)?(?: \w+)? (?:character|avatar|hero|person|wizard|witch)\b/, none: /$\bno (?:characters?|hero|protagonist|player character)\b/
  },
  story: { none: /$\bno (?:set |real )?(?:story|plot|narrative)\b/, set: /\b(?:one|a|set|linear|proper) (?:\w+ )?story\b|\bstory (?:driven|with a)\b|\bproper ending\b/, main: /\bmain story\b|\bchoices matter\b/, some: /\blittle stories\b|\bstories\b|\blore\b|\bback ?stor(?:y|ies)\b/ },
  enemies: {
    none: /$\bno (?:enem\w+|fight\w*|combat|monsters?|baddies|violence)\b|\bnothing (?:to fight|scary)\b|\bwithout (?:any )?(?:enem\w+|fighting|combat)\b/, chase: /\benem\w+|\bmonsters?\b|\bzombies?\b|\bghosts?\b|\bdemons?\b|\baliens?\b|\bbandits?\b|\bbugs\b|\bsharks?\b|\bvillains?\b|\b(?:hunt|chas|attack)\w*|\bagainst waves\b/,
    battles: /\bturn[- ]?based\b|\b(?:fights?|battles?|combat) (?:is |are )?in turns\b|\btakes? turns\b|\b(?:one|each|every|next) (?:battle|fight)\b|\b(?:battle|fight) (?:after|by) (?:battle|fight)\b|\b(?:card|random) (?:battles?|battlers?|fights?|encounters?)\b|\brun of (?:battles|fights)\b/,
    paths: /\bwaves? of\b|\btower defen[cs]e\b/, senses: /\bwithout (?:\w+ ){0,3}(?:seeing|noticing|hearing|being seen)\b|\b(?:see|hear|spot|notice|catch) you\b|\bguards?\b|\bhunting you\b/, townsfolk: /\bvillagers?\b|\btowns ?(?:folk|people)\b|\bneighbou?rs?\b|\bplot holders\b|\blocals\b/, rivals: /\bbots\b|\brivals?\b|\bcomputer (?:players|racers|opponents)\b/
  },
  arrivals: { waves: /\bwaves of\b|\b\d+ waves\b|\bin waves\b|\b(?:each|every|next) wave\b/, bosses: /\bboss(?:es)?\b/, endless: /\bendless\w*/ },
  health: { 'one-hit': /\bone (?:hit|touch)\b/, health: /\bhealth\b|\bhearts\b/, needs: /\bhung(?:er|ry)\b|\bthirst\w*/, resources: /\bstamina\b|\bmana\b|\barmou?r\b|\bshields?\b/, none: /$\bno (?:health|damage)\b/ },
  powers: { yes: /\b(?:special|super|big super) (?:moves?|powers?|attacks?|abilit\w+)\b|\bpowers\b|\babilit(?:y|ies)\b|\bspells?\b/, no: /$\bno (?:special )?powers\b/ },
  hits: { melee: /\bswords?\b|\bfists?\b|\bmelee\b|\bpunch\w*|\baxes?\b/ },
  hazards: { yes: /\bspikes?\b|\blava\b|\btraps?\b|\bhazards?\b|\bsaws\b/, zone: /\b(?:shrinking|closing) (?:zone|circle|storm)\b/ },
  items: { pickups: /\bpick[- ]?ups?\b|\bpower[- ]?ups?\b/, carry: /\binventory\b|\bbackpack\b/, none: /$\bno items\b/ },
  money: { shop: /\bshop\b|\bcoins?\b|\bmoney\b|\bbuy\b/, build: /\bbuy more\b|\bupgrades?\b|\btycoon\b/, none: /$\bno (?:money|shops?)\b/ },
  making: { craft: /\bcraft\w*/, machines: /\bmachines\b|\bfactor(?:y|ies)\b|\bautomat\w*/, none: /$\bno crafting\b/ },
  placement: { free: /\bbuild (?:whatever|anything|anywhere)\b/, grid: /\bgrid\b/, plots: /\bplots\b/ },
  growth: { levels: /\blevel(?:ling|ing|s)? up\b|\bexperience points\b|\bxp\b/, gear: /\bbetter (?:gear|weapons|kit)\b|\bloot\b/, 'unlock-moves': /\bunlock\w* (?:new )?(?:moves|powers|abilities)\b/, deck: /\bdeck\b/, none: /$\bno (?:upgrades|levelling|leveling)\b/ },
  cards: { yes: /\bcards?\b|\bdeck\w*/ },
  characters: { none: /$\bno (?:characters?|npcs|people|one to talk to|dialogue)\b/, talk: /\btalk(?:ing)? (?:to|with)\b|\bnatter\b|\bchat (?:to|with)\b|\bconversations?\b|\bdialogue\b|\bsuspects?\b/, bonds: /\bromanc\w*|\bdat(?:e|es|ing)\b|\bfall (?:for|in love)\b|\brelationships?\b|\bbefriend\w*|\bmarr(?:y|iage)\b/ },
  tasks: { yes: /\bquests?\b|\bmissions?\b|\btasks\b|\bobjectives?\b/, daily: /\bdaily (?:quests?|missions?|tasks?|challenges?)\b/, no: /$\bno (?:goals?|quests?|tasks?|missions?)\b/ },
  scoring: { goals: /\bgoals\b|\bbasketball\b|\bfootball\b|\bhoops\b/, none: /$\bno (?:score|scoring|points)\b/ },
  matchStructure: { rounds: /\bbest of\b|\brounds\b/, cup: /\bcups?\b|\btournaments?\b/, halves: /\bhalves\b|\bhalf[- ]?time\b/, show: /\beach round\b.*\bout\b/ },
  competitive: { ranked: /\branked\b|\besports?\b/, casual: /\bjust for fun\b|\bcasual\b/ },
  groupShape: { 'drop-in': /\bdrop[- ]?in\b/ },
  voting: { yes: /\bvot(?:e|es|ing)\b/ }, vision: { fog: /\bfog of war\b/ },
  vehicles: { yes: /\bdriv(?:e|es|ing)\b|\bkarts?\b|\bcars?\b|\btrucks?\b|\b(?:motor)?bikes?\b|\bboats?\b|\bplanes?\b|\bvehicles?\b|\brid(?:e|ing) (?:an?|your|horses)\b/ },
  days: { days: /\bday(?:s)? (?:and|\/) nights?\b|\bby (?:day|night)\b/, seasons: /\bseasons\b/, weather: /\bweather\b/ },
  difficulty: { chosen: /\bdifficulty (?:settings?|levels?|options?)\b|\beasy,? (?:normal|medium)\b/, ladder: /\bharder (?:and harder|levels)\b/ },
  business: { premium: /\bpay once\b|\bpaid game\b/, none: /\bgame jam\b|\bschool project\b/ },
  talking: { pings: /\bpings?\b|\bemotes?\b/, chat: /\bvoice chat\b|\btext chat\b/, proximity: /\bproximity (?:chat|voice)\b/ }
};

const low = (t) => ` ${String(t || '').toLowerCase().normalize('NFKC').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ')} `;
const REFUSED = /\b(?:no|not|without|never|don'?t|doesn'?t|isn'?t|aren'?t|can'?t|cannot|nothing|non|neither|nor)[ -](?:\w+ ){0,2}$/;
const RULES = new Map();
/** The rule of one answer, once: a "$" in front says that "no" is part of what it looks for. */
function ruleOf(key, id) {
  const re = SAYS[key] && Object.hasOwn(SAYS[key], id) ? SAYS[key][id] : null;
  if (!re) return null;
  const at = `${key}.${id}`;
  if (!RULES.has(at)) RULES.set(at, { own: re.source.startsWith('$'), re: new RegExp(re.source.replace(/^\$/, ''), 'g') });
  return RULES.get(at);
}
const says = (key, id, hay) => {
  const rule = ruleOf(key, id);
  return Boolean(rule) && [...hay.matchAll(rule.re)].some((m) => rule.own || !REFUSED.test(hay.slice(0, m.index)));
};
const STOP = new Set('with that this from they them their have your what when does each more most some into only over after before where which while there game games player players play yes and the for'.split(' '));
const stems = (t) => new Set(low(t).split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !STOP.has(w)).map((w) => w.replace(/(?:ing|ed|es|s)$/, '')));

/**
 * Do these words say this answer to this question? `value` is one id or a list, of which the first counts: the rest came along with it. A question
 * with no words of its own here (a kind of game's special ones) goes by the answer's own label.
 */
export function saysAnswer(key, value, words, labels = null) {
  const ids = [].concat(value);
  if (!ids.length || !String(words || '').trim()) return false;
  if (SAYS[key]) return ids.slice(0, ids.length > 2 ? 1 : 2).some((id) => says(key, id, low(words)));
  if (!key.includes('.')) return false;
  const label = labels && labels[ids[0]];
  if (!label || /^(?:yes|no|none)\b/i.test(label)) return false;
  const has = stems(words);
  return [...stems(label)].some((w) => has.has(w));
}
/** Everything the table can speak to, for the tests. */
export const SAID_ABOUT = Object.fromEntries(Object.entries(SAYS).map(([k, v]) => [k, Object.keys(v)]));

/** The description without the names of games in it: "Street Fighter" does not say fight. */
export const withoutNames = (text, names = []) => names.reduce((t, n) => (n && String(n).length > 3 ? t.split(new RegExp(String(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')).join(' ; ') : t), String(text || ''));

/**
 * How they said it is seen, where they were writing about the look ("fixed camera angles", "seen from above"): { view, camera } or null. Old horror
 * games with a camera in each room show the character from outside; the page used to keep the guess "through the character's eyes".
 */
export function viewIn(text) {
  const t = String(text || '').toLowerCase().replace(/[\u2018\u2019]/g, "'");
  if (/\bfixed camera angles?\b|\bcamera (?:angle )?in (?:each|every) room\b|\bcamera (?:jumps|cuts) from room to room\b/.test(t)) return { view: 'third-person', camera: 'room' };
  const hits = Object.keys(SAYS.view).filter((id) => SAYS.view[id].test(t));
  return hits.length === 1 ? { view: hits[0], camera: null } : null;
}
