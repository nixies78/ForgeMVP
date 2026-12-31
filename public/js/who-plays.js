/**
 * who-plays.js - the player's character: male, female or the player's choice (2026-12-29, the owner: "it's good if we know the gender at this point.
 * If not, I'd like you to offer options for the gender"). What their own words say, what they clicked, and how it is told to the AI and the document.
 *
 * Pure: no DOM, no network. Used by the pages and by the server.
 */
import { isSomebody } from './world-words.js';
import { playsRomance } from './grown-ups.js';

export const GENDERS = [['male', 'Male'], ['female', 'Female'], ['choice', 'Player chooses']];
export const genderId = (v) => (GENDERS.some(([id]) => id === v) ? v : null);
export const genderLabel = (v) => (v === 'choice' ? 'The player chooses male or female' : v === 'male' ? 'Male' : v === 'female' ? 'Female' : '');

const HE = 'man|men|boys?|guy|lad|male|king|prince|father|dad|daddy|grandfather|grandpa|brother|uncle|son|husband|widower|gentleman|lord|duke|emperor|monk|cowboy|fisherman|policeman|fireman|postman|swordsman|hitman|strongman|businessman|mr|mister|sir';
const SHE = 'woman|women|girls?|lady|female|queen|princess|mother|mum|mom|mummy|grandmother|grandma|granny|sister|aunt|daughter|wife|widow|duchess|empress|nun|heroine|witch|priestess|cowgirl|policewoman|businesswoman|waitress|actress|goddess|mermaid|mrs|ms|miss|madam';
const him = new RegExp(`\\b(?:${HE})\\b(?!'s)`, 'i'), her = new RegExp(`\\b(?:${SHE})\\b(?!'s)`, 'i');
/** Where the words stop being about the character: "a knight who saves the princess" is not a princess. */
const REST = /\b(?:who|whose|that|which|with|to|and|looking|searching|hunting|saving|trying|running|finding|rescuing|from|for|of|in|at|on)\b|[.,;:]/i;

function ofOne(text) {
  const t = String(text || '').trim();
  if (!t || /\b(?:man|boy|male|he|his|king|prince)s? (?:or|and|\/) (?:a |an )?(?:woman|girl|female|she|her|queen|princess)|\b(?:woman|girl|female|she|her)s? (?:or|and|\/) (?:a |an )?(?:man|boy|male|he|his)/i.test(t)) return null;
  const at = t.search(REST);
  const head = at < 0 ? t : t.slice(0, at);
  if (him.test(head) !== her.test(head)) return him.test(head) ? 'male' : 'female';
  if (at < 0 || him.test(head)) return null;
  /* "A detective looking for his wife": the first he or she after it, when nobody else has been named before it. */
  const rest = t.slice(at);
  const p = rest.match(/\b(he|him|his|himself|she|her|hers|herself)\b/i);
  if (!p || him.test(rest.slice(0, p.index)) || her.test(rest.slice(0, p.index))) return null;
  return /^h(e|im|is|imself)$/i.test(p[1]) ? 'male' : 'female';
}
/** What the words say: 'male', 'female' or null. `who` is about the character alone; in `more` only "you are a ..." counts. */
export function genderIn(who, ...more) {
  return ofOne(who) || more.map((x) => { const m = String(x || '').match(/\b(?:you are|you're|you play as|you play|play as|playing as) (?:an? |the )?([^.;!?]+)/i); return m ? ofOne(m[1]) : null; }).find(Boolean) || null;
}
/**
 * "Who does the player play?" and "How much story is there?" (2026-12-29, the owner: "this is going to inform the who you play as"). Two design
 * questions (hero and story in questions.json), kept with the others on route.v2.answers and shown on "Here's your game".
 */
export const HEROES = ['set', 'pick', 'team', 'make', 'none'];
export const STORIES = ['none', 'some', 'main', 'set'];
const answersOf = (route) => ((route || {}).v2 || {}).answers || {};
const guessedOf = (route) => ((route || {}).v2 || {}).guessed || {};
/** Who the player plays. A game from before the question, or that did not come through it, has one set character, as every game had then. */
export function heroOf(design) {
  const d = design || {};
  const h = answersOf(d.route).hero;
  if (!HEROES.includes(h)) return 'set';
  /* "No character" was only our guess, and they wrote who it is. */
  const said = String(d.playText || '').trim();
  return h === 'none' && guessedOf(d.route).hero && isSomebody(said) ? 'set' : h;
}
export const storyOf = (design) => { const s = answersOf((design || {}).route).story; return STORIES.includes(s) ? s : null; };
/** The player has several people, not one. */
export const isGroup = (hero) => hero === 'pick' || hero === 'team';
/** "You are never seen", "simple shapes that players put together": nobody whose being a man or a woman would show. */
export const NEVER_SHOWN = /\b(?:never|not|isn'?t|aren'?t|can(?:'t|not) be) (?:\w+ )?(?:seen|shown|visible|on (?:the )?screen)\b|\b(?:un-?seen|invisible|off[- ]?screen|faceless|bodiless|disembodied)\b|\bno body\b|\bnever see (?:yourself|them|him|her|the player)\b|^\W*(?:\w+ ){0,2}(?:shapes?|blobs?|cubes?|squares?|circles?|triangles?|balls?|cursors?|hands?)\b(?=\W*$|[,.;:]| (?:that|which|who|with|on|of|made|moving|rolling|floating)\b)/i;
/** Is male or female worth asking here? Not of a side, a river, a shape, or somebody nobody sees; their own click still counts. */
export const asksGender = (design) => { const t = String((design || {}).playText || '').trim(); return !isGroup(heroOf(design)) && heroOf(design) !== 'none' && !(t && (!isSomebody(t) || NEVER_SHOWN.test(t))); };
/** What the box on "Set the scene" asks. With no character it is not there. */
export const PLAY_ASKS = { set: 'Who do you play as?', pick: 'Who can players pick from?', team: 'Who is in your team?', make: 'What sort of person do players start as?' };
const HERO_SAYS = { set: 'One set character.', pick: 'Players pick from a few characters.', team: 'A team the player swaps between.', make: 'Players make their own character.', none: 'No character: the player acts on the game directly.' };
const STORY_SAYS = { none: 'No set story: players make their own.', some: 'A world with some story in it, but no main story to follow.', main: 'One main story, and players find their own route through it.', set: 'A set story, told in order.' };
/** Both answers in words for the document and the AI: { hero, story }, '' where there is none. */
export const playerWords = (route) => { const a = answersOf(route); return { hero: HERO_SAYS[a.hero] || '', story: STORY_SAYS[a.story] || '' }; };
/** A route without the two answers when they are only what is usual for the kind of game, so a document written before they existed is not called out of date. */
export function withoutUsual(route) {
  const v = (route || {}).v2;
  if (!v || !v.answers) return route;
  const drop = ['hero', 'story'].filter((k) => (v.guessed || {})[k] && ['kind', undefined].includes((v.conf || {})[k]));
  if (!drop.length) return route;
  const less = (o) => (o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k]) => !drop.includes(k))) : o);
  return { ...route, v2: { ...v, ...Object.fromEntries(['answers', 'guessed', 'conf', 'why', 'suggested', 'sure', 'alt'].filter((f) => v[f]).map((f) => [f, less(v[f])])) } };
}

/*
 * Our guess at male, female or the player's choice (2026-12-29, the owner: "if it can, try to select one automatically. In this case, I said that we
 * were romancing girls"). Only ever the player's own gender, only a start, and one click changes it. Said nowhere else: not who anybody loves.
 */
const EITHER = /\b(?:play as (?:either|anyone|any gender)|either gender|any gender|(?:pick|choose|select) (?:your |their |a |the |his or her )?(?:own )?(?:gender|sex)|male or female|female or male|man or (?:a )?woman|woman or (?:a )?man|boy or (?:a )?girl|girl or (?:a )?boy|he or she|she or he)\b/i;
const MAKES = /\b(?:make|makes|create|creates|design|designs|customi[sz]e|customi[sz]es|build|builds) (?:your|their|an?|the player'?s?) (?:own )?(?:(?!world|town|island|house|farm)\w+ )?(?:character|avatar|hero|wizard|witch|person)\b|\bcharacter creat(?:or|ion)\b/i;
const LEAD_IS = /\b(?:the |our |your )?(?:players?|hero|main character|protagonist|lead|character)(?:'s| is| are| plays(?: as)?| play as) (?:an? |the )?([^.,;!?]+)/i;
/* Romance between two women or two men, said in so many words. */
const TWO_WOMEN = /\b(?:lesbians?|sapphic|yuri|wlw|girls'? love|women who love women|(?:between|about) two (?:women|girls|ladies)|two (?:women|girls|ladies) (?:\w+ )?(?:fall|falling|in) (?:in )?love)\b/i, TWO_MEN = /\b(?:yaoi|bara|mlm|achillean|boys'? love|men who love men|(?:between|about) two (?:men|boys|guys)|two (?:men|boys|guys) (?:\w+ )?(?:fall|falling|in) (?:in )?love)\b/i;
const GAY = /\b(?:gay|same[- ]sex|homosexual)\b/i, QUEER = /\b(?:gay|same[- ]sex|homosexual|queer|lgbt\w*|bi|bisexual|pansexual|polyamor\w*|non-?binary|trans(?:gender)?)\b/i;
const WOMEN = '(?:girls?|women|woman|lad(?:y|ies)|females?|princess(?:es)?|witches|waitress(?:es)?|goddess(?:es)?|heroines|mermaids?|daughters?|girl ?friends?|waifus?)', MEN = '(?:boys?|men|man|guys?|gentlem[ae]n|males?|princes?|gods|boy ?friends?|husbandos?|bachelors)';
const women = new RegExp(`\\b${WOMEN}\\b`, 'i'), men = new RegExp(`\\b${MEN}\\b`, 'i');
const COURT = '(?:romanc(?:e|es|ing)|dat(?:e|es|ing)|lov(?:e|es|ing)|fall(?:s|ing)? in love with|flirt(?:s|ing)?(?: with)?|seduc(?:e|es|ing)|marry(?:ing)?|marries|kiss(?:es|ing)?|woo(?:s|ing)?|charm(?:s|ing)?|court(?:s|ing)?|(?:win|wins|winning)(?: over)?(?: the)? hearts? of|crush(?:es)? on|(?:find|get|gets|getting|have|has|win|meet|choose|pick)(?:s|ing)? (?:an? |your |the |my )?(?=girl ?friend|boy ?friend|waifu|wife|husband))';
/* The words after are looked at, not used up: "a dating game where you romance girls" says it twice. */
const COURTED = new RegExp(`\\b${COURT}\\b(?=([^.;:!?]{0,70}))`, 'gi');
const TO_COURT = new RegExp(`\\b(${WOMEN}|${MEN})((?: (?:and|or|&) (?:${WOMEN}|${MEN}))?) (?:\\w+ ){0,3}?(?:to|can|could) (?:be )?(?:romance|date|love|marry|kiss|woo|flirt|dated|romanced)`, 'gi');
/** Who is romanced: 'female', 'male', 'both' or null when it is not said. Who the game is FOR is not who is in it. */
export function romancedIn(...texts) {
  const t = texts.map((x) => String(x || '')).filter(Boolean).join('. ').replace(/\bfor (?:\w+ )?(?:girls|boys|women|men|ladies|guys)\b/gi, ' ; ');
  const said = [...[...t.matchAll(COURTED)].map((m) => m[1]), ...[...t.matchAll(TO_COURT)].map((m) => `${m[1]} ${m[2]}`)];
  const f = said.some((x) => women.test(x) || /\bwife\b/i.test(x)), m = said.some((x) => men.test(x) || /\bhusband\b/i.test(x));
  return f && m ? 'both' : f ? 'female' : m ? 'male' : null;
}
/** Who is romanced, when it is more than girls or men: "handsome princes", or ''. */
export function courtedAs(...texts) {
  const t = texts.map((x) => String(x || '')).filter(Boolean).join('. ');
  for (const m of t.matchAll(COURTED)) {
    const who = m[1].split(/\b(?:in|at|on|from|who|that|which|with|while|and|or|to|by|inside|during|across|around|of|as|before|after|until|if|when)\b|,/i)[0].replace(/^\s*(?:with |all |some |many |the |your |an? )+/i, '').trim();
    if (who.length > 3 && who.split(/\s+/).length <= 5 && !/^(?:(?:other|fellow|cute|pretty|beautiful|hot|handsome|nice|different|several|\w+ of) )*(?:girls?|wom[ae]n|boys?|m[ae]n|guys?|lad(?:y|ies)|people|persons?|anyone|everyone|somebody|someone|them|her|him|characters?|each other|it|others?|npcs?|sims?|games?)$/i.test(who) && !/\b(?:game|sim|sims|simulator)\b/i.test(who)) return who;
  }
  return '';
}
/** "Romance girls. She has to pass her exams too": a he or she who is nobody named before it is the player. */
function subjectOf(desc) {
  const m = desc.match(/(?:^|[.;!?]\s*)(she|he)\s/i);
  const before = m ? desc.slice(0, m.index).replace(/\b(?:girls|women|ladies|boys|men|guys|princes|princesses)\b/gi, '') : '';
  return !m || him.test(before) || her.test(before) ? null : m[1].toLowerCase() === 'she' ? 'female' : 'male';
}
const OTHER_WAY = { female: 'male', male: 'female' };
/** Games and characters with one lead everybody knows. Any with a choice, or two leads, is left out. */
const LED = {
  male: /\b(?:super mario|mario(?! (?:kart|cart|party|maker))|luigi|zelda|god of war|kratos|uncharted|nathan drake|the witcher|geralt|red dead|sonic(?: the hedgehog)?|metal gear|batman|spider-?man|superman|iron man|wolverine|john wick|james bond|007|indiana jones|doom(?: eternal)?|max payne|ghost of tsushima|sekiro|persona (?:3|4|5)|yakuza|like a dragon|devil may cry|assassin'?s creed (?:2|ii|iv|black flag|brotherhood|unity|origins)|half-?life|death stranding|god hand|duke nukem|crash bandicoot|harry potter(?! games?)|professor layton|phoenix wright|ace attorney|firewatch|bully|leisure suit larry)\b/i,
  female: /\b(?:tomb raider|lara croft|metroid|samus|horizon (?:zero dawn|forbidden west)|aloy|bayonetta|celeste|hellblade|senua|mirror'?s edge|life is strange|princess peach|ghost of yotei|stellar blade|gris|wonder woman|captain marvel|little witch academia|sailor moon|coraline|kiki'?s delivery service|cooking mama|nancy drew|barbie|parasite eve|a plague tale|stray gods|beyond good (?:and|&) evil)\b/i
};

/**
 * The one that counts, and where it comes from: { value, from: 'you' | 'words' | 'guess' } or null. What they clicked (also when they clicked it
 * away) comes first and stays. Then what their words say about the player. Then our guess: how players get their character, a named lead,
 * and who is romanced.
 */
export function genderFrom(design) {
  const d = design || {};
  const w = d.walk || {};
  const hero = heroOf(d);
  if (hero === 'none' || isGroup(hero)) return null;
  /* A river is not male or female. */
  if (!asksGender(d)) return null;
  if (w.gender === 'clear') return null;
  if (genderId(w.gender)) return { value: w.gender, from: 'you' };
  const as = (value, from) => (value ? { value, from } : null);
  const who = String(d.playText || w.hero || '').trim();
  const like = String(d.playsLike || (d.route || {}).playsLike || '');
  const desc = String(d.desc || '');
  const told = `${desc}. ${like}`;
  if (EITHER.test(who)) return as('choice', 'words');
  const said = genderIn(who);
  if (said) return as(said, 'words');
  if (EITHER.test(told)) return as('choice', 'words');
  const lead = genderIn('', desc, like) || ofOne((told.match(LEAD_IS) || [])[1]) || (/\bheroine\b/i.test(told) ? 'female' : null) || subjectOf(desc);
  if (lead) return as(lead, 'words');
  const all = `${who}. ${told}`;
  const romance = playsRomance(all) || all.search(TO_COURT) >= 0;
  const court = romance ? romancedIn(desc, like, who, d.castText) : null;
  if (TWO_WOMEN.test(all) !== TWO_MEN.test(all)) return as(TWO_WOMEN.test(all) ? 'female' : 'male', 'words');
  if (romance && GAY.test(all) && (court === 'female' || court === 'male')) return as(court, 'words');
  if (court === 'female' && /\b(?:other|fellow) (?:girls|women|ladies)\b/i.test(all)) return as('female', 'words');
  if (court === 'male' && /\b(?:other|fellow) (?:boys|men|guys)\b/i.test(all)) return as('male', 'words');
  if (w.noGuess) return null;
  /* From here on it is a guess. A game from before the question is left as it was. */
  const answered = HEROES.includes(answersOf(d.route).hero);
  const firm = hero === 'make' && (!guessedOf(d.route).hero || MAKES.test(told));
  if (firm) return as('choice', 'guess');
  if (!answered) return null;
  const led = LED.male.test(told) !== LED.female.test(told) ? (LED.male.test(told) ? 'male' : 'female') : null;
  /* "A frog", like Mario: somebody else, so the named lead says nothing. */
  if (led && !who && !/\b(?:you are|you're|you play as|play as) /i.test(desc)) return as(led, 'guess');
  if (romance) return as(/\botome\b/i.test(all) ? 'female' : QUEER.test(all) ? 'choice' : OTHER_WAY[court] || 'choice', 'guess');
  return as(hero === 'make' ? 'choice' : null, 'guess');
}
export const genderOf = (design) => (genderFrom(design) || {}).value || null;

/** For the prompts that describe or draw the character; '' when nobody said. */
export const genderLine = (g, n = 'All') => (g === 'choice' ? `MALE OR FEMALE: the player chooses in the game, so half of them are plainly male and half plainly female, unless they are a creature or a thing.` : g ? `MALE OR FEMALE: the creator said ${g}. ${n} of them are ${g}, and it shows.` : '');
