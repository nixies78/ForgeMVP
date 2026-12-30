/**
 * feeling-shows.mjs - how a chosen feeling shows in a place, in a person and in a look (2026-12-29, the owner, who had chosen "Cosy and unhurried" and
 * was offered a campus in dense fog and an academy on desert dunes: "I feel like cosy and unhurried could probably be worked into at least one of
 * these sort of scenes"). Said by what is there and what people do, never by the feeling's own name.
 *
 * `eg` is the same place each time, a railway station, so it shows the feeling and gives no idea away. `place` and `person` are the sort of thing, for the AI; `not` is what works against it; `clash` the plainest of those, thrown away unless the
 * creator wrote it.
 */
const SOFT_CLASH = /\b(fog\w*|abandoned|haunted|cursed|dead(?:ly)?|death|blood\w*|graves?|graveyard|cemetery|ruin(?:s|ed)?|war|battlefields?|prison|asylum|murder\w*|crumbling|collaps\w*|sinking|doomed|shadow\w*|dark(?:est|ness)?|storm\w*|poison\w*|dangerous|deserted|forgotten|banned|exiled|expelled|disgraced|revenge|assassins?)\b/i;
const LIGHT_CLASH = /\b(funeral|mourning|massacre|haunted|cursed|graves?|blood\w*|doomed|murder\w*|sorrow\w*|tragic)\b/i;
const HEAVY_CLASH = /\b(cos(?:y|ie\w*)|coz(?:y|ie\w*)|cuddly|fluffy|cute|bak(?:es?|ery|ing)|cupcakes?|cakes?|pancakes?|puppy|puppies|kittens?|bouncy|candy|sweets|giant (?:rubber )?duck|custard|trampolines?|tea ?(?:shop|room|party))\b/i;
const GRAND_CLASH = new RegExp(`${HEAVY_CLASH.source}|\\b(ghost\\w*|haunt\\w*|creepy|blood)\\b`, 'i');
export const FEELING_SHOWS = {
  'cosy-and-unhurried': { place: 'warmth, food and drink, soft seats, small animals, weather kept outside, people pottering about with time to spare', eg: 'A station with armchairs and a cat on every ticket desk', person: 'takes their time, feeds people, mends or grows things, knows everybody by name, is glad to be here', look: 'warm, soft and homely', not: 'danger, ruins, fog, emptiness, deserts, coldness, anything grand or lonely', clash: SOFT_CLASH },
  'gentle-you-can-t-really-lose': { place: 'soft landings, kind helpers, things that put themselves right again', eg: 'A station where missed trains come back for you', person: 'kind, curious, new at it and welcome, with friends who help', look: 'round, soft and friendly', not: 'danger, loss, punishment, strangers who mean harm', clash: SOFT_CLASH },
  'better-with-friends': { place: 'things made for a group: shared meals, shared homes, jobs that need several pairs of hands', eg: 'A station where every ticket is for four', person: 'the one others rally round, half of a famous pair, new in a close crew', look: 'lively, with groups of characters', not: 'loneliness, places for one' },
  'full-of-wonder': { place: 'something lovely and impossible, far bigger, smaller or further than it should be', eg: 'A station where the trains leave for the moon', person: 'the first to see it, hears or sees what others cannot, wants to know what is over the next hill', look: 'luminous, vast and strange in a lovely way', not: 'gloom, routine, offices' },
  'quiet-and-curious': { place: 'few people, small unanswered questions, things kept, hidden or left behind', eg: 'A station with a locked drawer for every passenger', person: 'notices what others miss, collects, keeps notes, asks one question too many', look: 'still, sparse and detailed', not: 'crowds, noise, battles' },
  'steady-and-satisfying': { place: 'something small that grows, things sorted, stacked, mended and running well', eg: 'A station you build up from a single bench', person: 'builds it up from one tool, makes things work again, keeps the best-run place in the county', look: 'neat, clear and tidy', not: 'chaos, disaster, waste' },
  'feel-like-a-hero': { place: 'people who look to you, somewhere that needs saving today', eg: 'A station where the whole town waits for your train', person: 'the one they send for, braver than the odds, stands between the town and what is coming', look: 'bold, bright and larger than life', not: 'helplessness, chores' },
  'grand-and-serious': { place: 'rulers, oaths, wars and endings, things built to last a thousand years, where what is decided changes many lives', eg: 'A station where an emperor boards his last train', person: 'carries a crown, a name or an oath, decides what happens to thousands', look: 'vast, solemn and painterly', not: 'jokes, clutter, cuteness, ghosts, shivers, mere silence, anything small and homely', clash: GRAND_CLASH },
  'slow-and-creeping': { place: 'an ordinary place with one small thing quietly wrong, the sort that makes your neck prickle: somebody is missing, watching, or not quite a person', eg: 'A station where every clock stopped at the same minute', person: 'came back to a place that remembers them, took the night shift, hears it before the others do', look: 'dim, still and uneasy', not: 'jokes, pretty magic, bright crowds, comfort, loud action', clash: HEAVY_CLASH },
  'tense-then-sudden': { place: 'silence, bad light, one way out, something else in there', eg: 'A station where the lights go out one by one', person: 'has to keep quiet, knows it is in here with them, has one way out', look: 'dark, with hard light and deep shadow', not: 'jokes, comfort, wide safe spaces', clash: HEAVY_CLASH },
  'brutal-but-fair': { place: 'hard clear rules, everybody knows what it takes and few manage it', eg: 'A station where only the first ten get on the train', person: 'has lost here before and is back, earned every scar', look: 'stark, sharp and easy to read', not: 'luck, comfort, silliness', clash: HEAVY_CLASH },
  'punishing-and-proud-of-it': { place: 'a place that boasts of how many it has beaten', eg: 'A station with a wall of names who never made it', person: 'too stubborn to stop, chasing the record nobody has beaten', look: 'harsh, spiky and bold', not: 'comfort, help, second chances', clash: HEAVY_CLASH },
  'sweaty-and-competitive': { place: 'rivals side by side, scores on show, one prize', eg: 'A station where two crews race for one platform', person: 'has a rival, a title or a ranking to take, trains when others sleep', look: 'crisp, fast and bright', not: 'peace, solitude' },
  'so-fast-you-barely-think': { place: 'everything already moving, and no way to slow it', eg: 'A station where no train ever stops', person: 'faster than the signal, always one second ahead, never learned to brake', look: 'streaked, bright and in motion', not: 'waiting, stillness, long talks' },
  'chaotic-nobody-s-in-control': { place: 'several things going wrong at the same moment, and everybody in the way', eg: 'A station where every train took the wrong track', person: 'has too many jobs, makes it worse by helping, set the whole thing off', look: 'crowded, colourful and messy', not: 'calm, order, silence' },
  'loud-and-stupid': { place: 'something that makes people laugh out loud and hurts nobody: the wrong animal, food or tool in charge of the job, taken much too far', eg: 'A station where the trains are pulled by geese', person: 'cheerfully wrong about everything, world champion of something useless, armed with the wrong tool', look: 'bright, rubbery and ridiculous', not: 'gloom, dignity, mourning, mystery, pretty wonders, anything sharp or deadly', clash: LIGHT_CLASH },
  'dry-and-deadpan': { place: 'something absurd handled like office work: queues, forms, permits, polite notices', eg: 'A station with a form to fill in for every ghost', person: 'polite and unimpressed, fills in the form while it burns, follows a silly rule to the letter', look: 'flat, tidy and muted', not: 'shouting, slapstick, wonder' },
  'weird-played-straight': { place: 'one impossible rule that nobody there finds odd', eg: 'A station where passengers are posted, not seated', person: 'an ordinary job with one impossible part, and no fuss about it', look: 'surreal but drawn with a straight face', not: 'winking jokes, plain ordinary places' },
  'cute-on-the-surface': { place: 'sweet and small at first look, with something wrong underneath', eg: 'A toy station that never lets anybody back out', person: 'small, round and much more dangerous than they look, smiles a little too long', look: 'cute shapes with something wrong in them', not: 'plain horror, plain comfort' }
};

/** The feeling a tone is, by its label: the prompts are given the tone itself ({ id, label }). */
export const showsOf = (tone) => (tone && FEELING_SHOWS[tone.id]) || null;

/** What every question about the scene says about it, or ''. `box`: 'where', 'play' or 'look'. `most`: how many of the first ones carry it plainly. */
export function feelingLine(tone, box, most = '') {
  const x = showsOf(tone);
  if (!x) return tone ? `The feeling they want players to leave with: ${tone.label}` : '';
  const what = { where: `In a place it is this sort of thing: ${x.place}. If the place were a railway station: "${x.eg}" (only to show how; never use it).`, play: `In a person it is this sort of thing: ${x.person}.`, look: `It looks ${x.look}.` }[box];
  return `THE FEELING THEY CHOSE: "${tone.label}". ${what} ${most} Show it by what is there and what people do, never by naming it, and with your own ideas, not these. Nothing works against it: no ${x.not}. Only the creator's own words come before it.`;
}
/** Does an idea plainly work against the feeling, or only say its name? Never when the creator wrote that word. */
export function againstFeeling(tone, t, theirs) {
  const x = showsOf(tone);
  if (!x) return false;
  const names = new RegExp(`\\b(${(tone.label.toLowerCase().match(/[a-z]{4,}/g) || []).filter((w) => !/^(like|with|feel|full|then|barely|think|friends|hero|played|surface|lose|really|control|nobody|fair|better|fast|can)$/.test(w)).join('|') || '-'}|coz(y|ie\\w*))\\b`, 'i');
  const hit = t.match(names) || (x.clash && t.match(x.clash));
  return Boolean(hit) && !new RegExp(`\\b${hit[0]}\\b`, 'i').test(theirs);
}
