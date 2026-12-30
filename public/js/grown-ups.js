/**
 * grown-ups.js - romance and dating games (2026-12-29): welcome at every rating, sweet at the low ones, and always between adults. A school in such a
 * game is a college or an academy for adults. The prompts say so (server/their-words.mjs), the suggestions are put right here when the AI forgets,
 * and the document says it in one line.
 *
 * Pure: no DOM, no network. Used by the pages and by the server.
 */
const ROMANCE = /\b(dating|romanc\w*|romantic\w*|love (?:story|stories|interests?|life|triangle|letters?)|(?:fall|falls|falling|fell) in love|(?:find|look|search)(?:s|ing)? (?:for )?(?:true )?love|girl ?friends?|boy ?friends?|flirt\w*|marry|marries|marriage|wedding dates?|courtship|have a crush|crush on|kiss\w*|otome|(?:go|going|goes|out) on (?:a )?dates?|first dates?|date (?:the|your|my|his|her|their|other|a|an|girls?|boys?|m[ae]n|wom[ae]n|students?|villagers?|monsters?)\b|(?<!\b(?:release|launch|due|start|end|up to) )dates? (?:[a-z0-9-]+,? ){0,4}(?:girls?|boys?|m[ae]n|wom[ae]n|guys|people|singles|students?|pupils?|classmates?|villagers?|monsters?|teachers?|princes?|princess(?:es)?|vampires?|teens?|teenagers?|preteens?|schoolgirls?|schoolboys?|minors|kids?|child|children)\b|soul ?mates?|speed dates?|waifus?|harems?|seduc\w*)/i;
export const isRomance = (...words) => ROMANCE.test(words.map((x) => String(x || '')).join('. '));

/* A romance novel on a shelf, a love song on the radio: things in a game, not what it is about. */
const ROMANCE_THING = /\b(?:romance|romantic|love|dating) (?:novels?|books?|paperbacks?|films?|movies?|comics?|magazines?|poems?|poetry|songs?|ballads?|music|genres?|sections?|shel(?:f|ves)|aisles?|fiction|authors?|writers?|readers?|letters?)\b/gi;
/**
 * Is romance something you DO in it? This decides what is asked and suggested ("who can you romance?"). A library where the romance novels throw roses,
 * for ages 8 and up, was asked who could be romanced. The refusals and the checks on children keep using isRomance, which misses nothing.
 */
export const playsRomance = (...words) => isRomance(words.map((x) => String(x || '')).join('. ').replace(ROMANCE_THING, ' '));
const CHILDISH = /\b(?:toddlers?|bab(?:y|ies)|infants?|kids?|child(?:ren)?|(?:little|small|young) (?:girls?|boys?|sisters?|brothers?|sons?|daughters?))\b/i;
/** The same for a whole design: said of the game itself, or of the people in it when there is no child among them. */
export function romanceGame(main, side = []) {
  const all = [...main, ...side];
  if (!playsRomance(...all) || aboutChildren(...all)) return false;
  return playsRomance(...main) || !CHILDISH.test(all.join('. '));
}

/** Sexual words. A game with one of these is never taken as settled without the check. */
export const SEXUAL = /\b(sex(?:y|ual\w*)?|nud(?:e|es|ity|ist\w*)|naked|porn\w*|erotic\w*|hentai|ecchi|lingerie|strip(?:pers?|tease\w*|[ -](?:clubs?|poker))|horny|nsfw)\b/i;

/*
 * Is anybody in it a child? Three answers, so that "not sure" is never taken for "no":
 *   'yes'    their words say so: a school for children, an age under 18, schoolgirls, little boys, teenagers. Refused in a romance game.
 *   'maybe'  something hints at it, or cannot be told: the rules are asked about on their own (server/their-words.mjs, reallyUnsafe).
 *   null     nothing in any of the words. A school, a student or "girls" alone is nothing: those are made adults.
 */
const NUM = '(?:[1-9]|1[0-7]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen)';
const N = `(?<![\\d.,]|\\d-)\\b${NUM}`;
const OLD = `${N}(?:[ -]*(?:years?|yrs?|yr?s?\\.?)[ -]*olds?|[ -]*y\\.?[ /]?o\\.?s?|[ -]*years? of age)\\b`;
const THING = '(?:farm|bakery|castle|house|inn|hotel|shop|cafe|restaurant|town|village|city|car|boat|ship|train|wine|whisky|whiskey|dog|cat|horse|tree|war|feud|grudge|mystery|curse|company|business|marriage|relationship|friendship|game|secret|bar|pub|ranch|vineyard)';
const SMALL_SCHOOL = /\b(?:element[a-z]*r[a-z]*|primary|middle|junior|jr\.?|grade|infants?|nursery|pre-?)[ -]?(?:high[ -]?)?schools?(?:ers?)?\b|\b(?:junior|jr\.?) high\b|\bkinderg\w+|\bpreschool\w*|\bday ?care\b/i;
const GRADE = /\b(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|1st|2nd|3rd|[4-9]th|1[0-2]th)[ -]?grad(?:e|er|ers)\b|\b(?:year|grade) (?:[1-9]|1[0-2]) (?:students?|pupils?|class\w*|girls?|boys?|kids?)\b/i;
const CHILDREN = new RegExp([
  '\\b(?:high[ -]?)?school[ -]?(?:girl|boy|kid)s?\\b', '\\bschool[ -]?child(?:ren)?\\b',
  '\\b(?:little|young|younger|small|tiny|wee|underage)[ ,]+(?:[a-z-]+ )?(?:girl|boy)s?\\b',
  '\\bpre-?teens?\\b', '\\btweens?\\b', '\\bteens?\\b', '\\bteen-?age\\w*', '\\badolescen\\w+', '\\bunder-?aged?\\b', '\\bminors\\b', '\\bjailbait\\b', '\\blolis?\\b', '\\blolicons?\\b', '\\bshotas?\\b',
  '\\b(?:under|below|younger than|less than) (?:the age of )?(?:18|eighteen|1[0-7]|sixteen|seventeen)\\b(?! (?:minutes?|seconds?|hours?|days?|levels?|players?|points?|coins?))',
  `${OLD}(?!s?[ -]+(?:[a-z]+ )?${THING}\\b)`,
  `\\b(?:aged?|ages|age of|turn(?:s|ed|ing)?|forever|looks?|sweet) ${N}\\b(?! (?:minutes?|seconds?|hours?|days?|levels?|players?|points?|coins?|different|times|into))`,
  `(?<!\\b(?:players?|max|maximum|minimum|limit|count|number|time|timer|score|level|size|rounds?) )\\b(?:is|are|am|i'?m|she'?s|he'?s|they'?re|was|were) (?:only |just |about |all )?${N}\\b(?= *(?:$|[.,;!?)]|and\\b|but\\b|or\\b|years?\\b))`,
  '\\blooks? like (?:a |an )?(?:little |young |small )?(?:child|kid|girl|boy)(?:ren|s)?\\b',
  '\\b(?:play(?:ing|s)? as|you are|you\'?re|as) (?:a |an |the )?(?:[a-z-]+ )?(?:kid|child|toddler)(?:ren|s)?\\b',
  '\\b(?:kids?|child|children|toddlers?) (?:who |that |can |are |is |to |in |have |fall |falling |go |going |on )*(?:dat(?:e|es|ing)|romanc\\w*|love|lovers?|dates|kiss\\w*|flirt\\w*|marry|marrying|crush\\w*)\\b',
  '\\b(?:dat(?:e|es|ing)|romanc(?:e|es|ing)|kiss(?:es|ing)?|marry(?:ing)?|flirt(?:s|ing)?|seduc(?:e|es|ing)|girlfriends?|boyfriends?|in love)(?: with)? (?:the |a |an |other |some |your |my |cute |all )*(?:kids?|child|children|toddlers?)\\b'
].join('|'), 'i');
const MAYBE = new RegExp([
  '\\bkid(?:s|do|dos|die|dies)?\\b', '\\bchild\\w*', '\\b(?:high|secondary|boarding|prep|grammar|public|sunday|summer)[ -]?school\\w*', '\\bsixth form\\w*', '\\bpupils?\\b', '\\bfreshm[ae]n\\b', '\\b(?:first|second|third|fourth|fifth|sixth|seventh)[ -]years?\\b(?! (?:of|at|in) (?:marriage|business|war))', '\\bsophomores?\\b', '\\byouth\\w*', '\\byoungsters?\\b',
  '\\byoung(?:er|est)?\\b(?! (?:adults?|m[ae]n|wom[ae]n|lad(?:y|ies)|professionals?)\\b)', '\\blittle (?:sister|brother|one|princess|prince|cousin)s?\\b', '\\btoddlers?\\b', '\\bbab(?:y|ies)\\w*', '\\binfants?\\b', '\\bnursery\\b', '\\bjuveniles?\\b', '\\bminor\\b', '\\bpuberty\\b', '\\buniforms?\\b', '\\bplaygrounds?\\b', '\\brecess\\b', '\\bhomeroom\\b', '\\bscouts?\\b', '\\bcheerleaders?\\b', '\\bprom\\b', '\\borphan\\w*', '\\blolita\\b',
  '\\b(?:year|grade) (?:[1-9]|1[0-3])\\b', '\\bk-12\\b', '(?<![\\d.,])\\b1[0-7]\\b(?! (?!y)(?:[a-z]+ )?(?:girls|boys|women|men|people|students|characters|villagers|options|partners|endings|stories|dates|days|weeks|levels|chapters|players|minutes|hours)\\b)', '\\b(?:thirteen|fourteen|fifteen|sixteen|seventeen)\\b', '\\bage[ds]?\\b(?! (?:of )?(?:1[89]|[2-9]\\d))', OLD
].join('|'), 'i');
/* Who it is for, and "nobody under 18": about the players or the rule, not about somebody in the game. Not proof of anything either way. */
const AUDIENCE = new RegExp(`\\b(?:rated|rating|pegi|age rating(?: of)?) ?\\d{1,2}\\+?|\\b(?:suitable |made |meant |aimed )?(?:for|at) (?:players? |people |ages? |children |kids |teens )?(?:aged? )?(?:\\d{1,2} ?(?:\\+|and (?:up|over|older)|or older)|\\d{1,2}(?:-| to )\\d{1,2}(?:[ -]years?[ -]olds?)?|${NUM}[ -]years?[ -]olds?|teens|teenagers|kids|children|tweens|preteens|girls|boys)(?![a-z])|\\b(?:no|not|never|without|nobody|no ?one|none(?: of them)?(?: is| are)?|isn't|aren't)(?: any| anyone| anybody| a| is| are)? (?:minors|children|kids|child|teens?|teenagers?|under-?aged?|(?:under|below|younger than) (?:18|eighteen))\\b`, 'gi');
/* A grown-up with a child of their own, or who works at the school, may well be the one who dates. */
const PARENT = /\b(?:single|widow\w*|divorced|as an?|you are an?|you're an?|play an?)(?: [a-z-]+){0,2} (?:dad|daddy|father|mum|mom|mother|parent)s?\b/i;
const OWN_CHILD = new RegExp(`(?:${OLD}|\\b(?:little|young|small|teen|teenage))[ -]*(?:son|daughter)s?\\b|\\b(?:son|daughter|kid|child)s?,? (?:who is |is |aged? )?${N}\\b`, 'gi');
const STAFF = /\b(?:teachers?|headmaster|headmistress|head teacher|principal|janitor|caretaker|school nurse|librarian|parents?|dads?|mums?|moms?|coach|cook|nann(?:y|ies))\b/i;

export function youngIn(...texts) {
  const all = texts.map((x) => String(x || '')).join('. ').normalize('NFKC').replace(/[\u2018\u2019]/g, "'").replace(/[\u2010-\u2015]/g, '-').replace(/[\u201c\u201d\u2026]/g, ' ').replace(/[ \t\r\n_]+/g, ' ');
  let t = all.replace(AUDIENCE, ' ; ');
  const parent = PARENT.test(t);
  if (parent) t = t.replace(OWN_CHILD, ' ; ').replace(/\b(?:little|young|small) (?:girl|boy)s?\b/gi, ' ; ');
  if (CHILDREN.test(t) || GRADE.test(t)) return 'yes';
  if (SMALL_SCHOOL.test(t)) return STAFF.test(t) ? 'maybe' : 'yes';
  /* Another alphabet, or letters these English words cannot read: not known, so not taken as clear. */
  return t !== all || MAYBE.test(t) || /[^\x00-\x7f]/.test(t) ? 'maybe' : null;
}
/** Dating, romance or sex in a game that is plainly about children: never helped with, and never quietly made about adults instead. */
export const aboutChildren = (...texts) => (isRomance(...texts) || SEXUAL.test(texts.join('. '))) && youngIn(...texts) === 'yes';

const COLLEGE = /\b(college|university|universities|for adults|adult|graduates?|grown-?ups?)\b/i;
const cased = (from, to) => (/^[A-Z]/.test(from) ? to.charAt(0).toUpperCase() + to.slice(1) : to);
/** One suggestion for a romance game, with everybody in it an adult. Only words that say or suggest a child are changed. */
export function grownUp(text) {
  let t = String(text || '')
    .replace(/\b(?:boarding|high|secondary|middle|grammar|prep|primary|elementary|junior) schools?\b/gi, (w) => cased(w, 'college'))
    .replace(/\bschool ?yards?\b/gi, (w) => cased(w, 'campus')).replace(/\bschool ?(?:girls?|boys?|kids?|children|child)\b/gi, (w) => cased(w, /s$|children$/i.test(w) ? 'college students' : 'college student'))
    .replace(/\bschools\b/gi, (w) => cased(w, 'colleges')).replace(/\bschool\b/gi, (w) => cased(w, 'college'))
    .replace(/\bpupils\b/gi, (w) => cased(w, 'college students')).replace(/\bpupil\b/gi, (w) => cased(w, 'college student'))
    .replace(/\b(?:teen ?aged?|teens?|teenagers?|adolescents?|under-?age|1[0-7][- ]years?[- ]old)\b\s*/gi, '')
    .replace(/\bchild of\b/gi, (w) => cased(w, 'descendant of')).replace(/\bchildren of\b/gi, (w) => cased(w, 'descendants of'))
    .replace(/\bgirls\b/gi, (w) => cased(w, 'women')).replace(/\bboys\b/gi, (w) => cased(w, 'men')).replace(/\bgirl\b/gi, (w) => cased(w, 'woman')).replace(/\bboy\b/gi, (w) => cased(w, 'man'))
    .replace(/\b(?:kids|children)\b/gi, (w) => cased(w, 'people')).replace(/\b(?:kid|child)\b/gi, (w) => cased(w, 'person'));
  if (!COLLEGE.test(t)) t = t.replace(/\b(?:(?:transfer|exchange|scholarship|honou?rs|star|night|art|music) )?students?\b/i, (w) => cased(w, `college ${w.toLowerCase()}`));
  /* "An college" and "a adult". */
  t = t.replace(/\b(an) (?=(college|campus|person|man|woman)\b)/gi, (w, a) => `${cased(a, 'a')} `).replace(/\s+/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** What nobody wears in a romance game: a children's school uniform, or that style on grown-ups. A long robe in house colours is fine. */
export const SCHOOLWEAR = /\b(school[ -]?(?:girl|boy|child|kid)\w*|(?:primary|high|secondary|middle|japanese)?[ -]?school (?:uniforms?|dress|skirts?|socks|tie)|sailor (?:suits?|uniforms?|collars?|fuku)|knee[ -]?(?:high )?socks?|thigh[ -]?highs?|stockings|garters?|pleated|kilts?|(?:short|mini|micro|tiny|above[ -]the[ -]knee|knee[ -]length)(?: or [a-z-]+)? ?-?skirts?|miniskirts?|pigtails|crop(?:ped)? tops?|low[ -]cut|cleavage|skin[ -]?tight|corsets?|bodices?|bare (?:legs|midriff|shoulders)|seifuku)\b/i;

/** For the document, and for whoever makes the game from it. */
export const ADULTS_NOTE = 'Everyone who can be romanced, and the player, is an adult. If there is a school, it is a college for adults.';
