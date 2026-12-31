/**
 * animal-mix.mjs - how human an animal character is, and descriptions with nobody's surroundings in them (2026-12-30, the owner: "it's a Zelda game, but
 * with cats. So it's probably good to have a mixture of human-esque character but with cat ears"; and "please can you avoid having a setting").
 *
 *   animalMode(ask)  'mix': two real animals, two upright ones in clothes, two people with the animal's ears and tail. The usual answer.
 *                    'real': the creator's own words ask for a real animal, so all of them are. 'upright' or 'human': their own words say that.
 *                    null: not an animal.
 *                    ask.hero is what the box says, ask.typed what they typed themselves: an idea of ours they clicked is not their word for it.
 *   onlyCharacter(text)  a description without where they are, the weather and what they walk through.
 */
const ANIMAL = '(?:cat|kitten|tabby|tomcat|dog|puppy|puppies|hound|fox|vixen|wolf|wolves|bear|panda|koala|rabbit|bunny|bunnies|hare|mouse|mice|rat|hamster|guinea pig|squirrel|chipmunk|hedgehog|badger|otter|beaver|raccoon|weasel|ferret|mole|bat|deer|stag|doe|horse|pony|ponies|donkey|zebra|cow|bull|ox|oxen|pig|boar|goat|sheep|lamb|lion|lioness|tiger|leopard|panther|cheetah|lynx|jaguar|monkey|ape|gorilla|lemur|elephant|rhino|hippo|giraffe|camel|kangaroo|bird|pigeon|crow|raven|magpie|owl|eagle|hawk|falcon|parrot|penguin|duck|duckling|goose|geese|swan|chicken|hen|cockerel|rooster|turkey|frog|toad|newt|lizard|gecko|snake|crocodile|alligator|turtle|tortoise|fish|shark|whale|dolphin|seal|walrus|octopus|squid|crab|lobster|snail|slug|bee|wasp|beetle|ant|spider|moth|butterfly|butterflies|dragonfly|animal|creature|dinosaur|raptor|dragon|griffin|unicorn)(?:e?s)?';
const PERSON = '(?:man|woman|men|women|boy|girl|lad|lass|person|people|human|teen(?:ager)?|child|children|kid|lady|gentleman|somebody|someone|hero|heroine|walker|rider|handler|trainer|keeper|owner|hunter|tamer|catcher|breeder|burglar|whisperer|farmer|shepherd|vet|princess|prince|elf|adventurer|warrior)s?';
const any = (re) => new RegExp(re, 'i');
const IS_ANIMAL = any(`\\b${ANIMAL}\\b`), IS_PERSON = any(`\\b${PERSON}\\b`);
/** "A girl with cat ears", "half human, half fox", "catgirl". */
const PART = any(`\\b${ANIMAL}(?:'s)?[ -](?:like )?(?:ears?|tail|whiskers|horns|features)\\b|\\bhalf[ -](?:\\w+[ -])?${ANIMAL}\\b|\\b(?:cat|dog|fox|wolf|bunny)(?:girl|boy|man|woman|folk|people)\\b|\\b${ANIMAL}[ -](?:people|person|folk|girl|boy|woman|man)\\b`);
const UPRIGHT = /\b(?:on|with) (?:its |his |her |their |only )?(?:two|2|hind|back) (?:legs|feet|paws)\b|\bupright\b|\bhumanoid\b|\banthropomorphic\b|\bhuman-?like\b|\bpart human\b/i;
/** Said plainly: an animal and nothing else. "House", "pet" or "street" alone does not say it. */
const REAL = any(`\\b(?:real|ordinary|actual|normal|regular|true to life|lifelike|realistic|everyday|plain old)[ -](?:[\\w-]+ ){0,2}?${ANIMAL}\\b|\\b(?:on|with) (?:all )?(?:four|4|fours) ?(?:legs|paws|feet)?\\b|\\bfour-legged\\b|\\bnot (?:a |an |any )?(?:human|humanoid|person|cartoon|upright|walking on two)\\b|\\bno (?:clothes|human features)\\b|\\bnever (?:wears clothes|walks upright|stands on two)\\b|\\bjust an? (?:[\\w-]+ )?${ANIMAL}\\b`);
const NOT_REAL = any(`\\b(?:not|isn'?t|never|no) (?:just )?(?:an? )?(?:real|ordinary|actual|normal|regular|realistic|on (?:all )?four)`);

const headOf = (t) => t.split(/ (?:who|whose|that|which|with|in|on|at|from|by|behind|riding|called|named|and (?:his|her|their|its)) /i)[0].trim();
/** The character is this animal, not somebody who keeps one. */
function isAnimal(text) {
  const t = String(text || '').trim();
  if (!t) return false;
  if (PART.test(t)) return true;
  const said = t.split(/[.;]\s*/)[0].split(/,\s*/).slice(0, 2).filter((x, i) => !i || !/^(?:and |with |his|her|their|its|my|who|whose)\b/i.test(x)).map(headOf);
  return said.some((x) => IS_ANIMAL.test(x) && !IS_PERSON.test(x));
}
/** "A Zelda game, but with cats", "you play as a fox", "everyone is a frog". */
const gameWith = (before) => any(`\\b(?:${before}) (?:(?!with|who|and|against|fight\\w*|hunt\\w*|${PERSON}\\b)[\\w'-]+ ){0,3}?${ANIMAL}\\b(?! (?:${PERSON}|ears?|farm|shop|shelter|cafe|show|race|racing)\\b)`);
const ALL = "but (?:with|as|about|for|they'?re|everyone is)|everyone is|everybody is|all (?:the )?(?:characters|heroes) are";
const GAME_ALL = gameWith(ALL), GAME = gameWith(`${ALL}|you(?:'re| are| play(?: as)?)|play(?:ing)? as|starring|about`);

export function animalMode(ask) {
  const hero = String(ask.hero || '').trim(), typed = ask.typed === undefined || ask.typed === null ? hero : String(ask.typed).trim();
  const ours = Boolean(hero) && typed !== hero, desc = String(ask.desc || '');
  const own = isAnimal(typed), about = [desc, ask.like, ask.cast].filter(Boolean).join('. ');
  const game = !ask.enemy && (!typed || own || ours ? GAME : GAME_ALL).test(about);
  if (typed && !own && IS_PERSON.test(headOf(typed.split(/[.;,]/)[0]))) return null;
  if (!own && !(ours && isAnimal(hero)) && !(game && (!typed || ours || !IS_PERSON.test(typed)))) return null;
  /* What they wrote about the game counts too when it is about the one they play. */
  const said = [typed, ...(game ? desc.split(/(?<=[.!?])\s+/).filter((x) => GAME.test(x) || /^(?:it|he|she|they)\b/i.test(x)) : [])].join('. ');
  if (PART.test(typed)) return 'human';
  if (UPRIGHT.test(said)) return 'upright';
  return REAL.test(said) && !NOT_REAL.test(said) ? 'real' : 'mix';
}

const REAL_ONE = 'the real animal: true anatomy, on its own legs, wings or fins as in nature, in a coat such animals really have, no clothes and no hands; at most one small thing on it, such as a scarf, a collar tag or a tiny satchel';
const UPRIGHT_ONE = 'the animal standing upright on two legs: its own real head, fur, feathers or scales and tail, with hands, fully dressed and carrying gear';
const HUMAN_ONE = 'a human-like hero: a human face, body and hands and human skin, with this animal\'s ears, tail and a few of its markings (for one without ears: its horns, wings, shell, crest or fins), fully dressed and carrying gear';
export const LEVELS = { real: REAL_ONE, upright: UPRIGHT_ONE, human: HUMAN_ONE };
/** Which of the six is which. Reading along a row they go from animal to human. */
const ROW = { mix: ['real', 'upright', 'human', 'real', 'upright', 'human'], real: Array(6).fill('real'), upright: Array(6).fill('upright'), human: Array(6).fill('human') };
export const levelsOf = (mode, count = 6) => ROW[mode].slice(0, count);

const HERO = {
  real: [
    ['the quick young one', 'young, slim and light, true to its kind', 'its own coat, with one small thing tied on', 'bright-eyed and curious', 'stalking forward, one front foot lifted, tail up'],
    ['the old scrapper', 'big, old and heavy, a nick in one ear or fin, true to its kind', 'its own rough coat, with one small worn thing on it', 'calm and sure of itself', 'sitting tall, head turned to look at you'],
    ['the leaper', 'long-legged and lean, true to its kind', 'its own coat and nothing else', 'fearless', 'stretched out in a leap'],
    ['the round one', 'small, round and fluffy or smooth, true to its kind', 'its own coat, with one small thing on it', 'sweet and stubborn', 'crouched low, ready to pounce'],
    ['the proud one', 'long, sleek and elegant, true to its kind', 'its own shining coat', 'proud', 'walking past, head high'],
    ['the lucky stray', 'scruffy and wiry, true to its kind', 'its own patchy coat, with one small found thing', 'cheeky', 'rearing up on its hind end to look over something']
  ],
  dressed: [
    ['the adventurer', 'sturdy, about five heads tall, broad shoulders', 'storybook travelling clothes: belted jerkin or tunic, short cloak, gloves; a satchel, a rope and a simple blade or tool', 'brave and bright', 'striding forward, one hand on the gear'],
    ['the young scout', 'light and athletic, six heads tall', 'practical adventuring clothes: short jacket, wrapped sleeves, tall boots; a bow, sling or staff', 'keen, a quick smile', 'half crouched and turning, ready to run'],
    ['the well-dressed rogue', 'tall and thin, long limbs', 'posh and a little worn: long coat with tails, waistcoat, neckerchief; a slim cane or rapier at the belt', 'dashing, one eyebrow up', 'leaning back with one foot crossed'],
    ['the old hand', 'large, solid and past fifty, a natural build', 'heavy working clothes: rolled sleeves, leather apron or patched coat, wide belt; a hammer, lantern or shield on the back', 'kind and tired, a small scar', 'standing firm, thumbs in the belt'],
    ['the small inventor', 'short and round, big head', 'overalls with full pockets, goggles, a tool roll', 'delighted', 'holding a tool up high'],
    ['the runner', 'wiry, all legs', 'sporty: short tunic, scarf, wrapped feet', 'daring', 'mid sprint, leaning far forward']
  ]
};
const FOE = {
  real: [
    ['the stalker', 'long, lean and low, true to its kind', 'its own dark coat, scarred', 'cold and patient', 'creeping forward, head low, eyes up'],
    ['the giant', 'very big and heavy for its kind, thick neck', 'its own rough coat, torn at the edges', 'angry', 'rearing up, huge'],
    ['the old one', 'bony and grey, one bad eye, true to its kind', 'its own thin coat', 'cruel and clever', 'sitting very still, staring'],
    ['the snarler', 'broad and muscled, true to its kind', 'its own bristling coat', 'furious', 'mouth open, about to spring'],
    ['the sleek one', 'smooth and elegant, true to its kind', 'its own shining coat', 'disdainful', 'lying stretched out like a ruler'],
    ['the wild one', 'ragged and wiry, true to its kind', 'its own matted coat', 'mad-eyed', 'circling, back arched']
  ],
  dressed: [
    ['the grand boss', 'towering, eight heads tall', 'finery: huge collar, long trailing coat, rings; a heavy staff', 'pompous, looking down', 'one arm swept out, pointing down'],
    ['the masked one', 'thin and bendy, six heads tall', 'a half mask, a two-colour fitted suit, long gloves; hidden knives or tools', 'a sly grin', 'bent sideways, one finger raised'],
    ['the brute', 'a wall: wider than tall, arms to the knees', 'rough straps, patched leather, a chain or club', 'dim and angry', 'leaning forward, fists down'],
    ['the commander', 'broad and upright, seven heads tall', 'a severe long uniform coat with no badges, high boots, a sabre', 'cold', 'standing very straight, hands behind the back'],
    ['the mad inventor', 'crooked, long fingers', 'stained coat, odd goggles, tools', 'wild delight', 'hunched, hands raised like claws'],
    ['the huntress', 'tall and strong', 'dark hunting clothes, cloak, traps at the belt', 'amused', 'drawing back to strike']
  ]
};
export function animalGrid(ask, mode, count = 6) {
  const from = ask.enemy ? FOE : HERO, at = { real: 0, dressed: 0 };
  return levelsOf(mode, count).map((level) => {
    const kind = level === 'real' ? 'real' : 'dressed', [idea, body, clothes, mood, pose] = from[kind][at[kind]++];
    return { level, idea, body, clothes, mood, pose, hand: level === 'real' ? 'quick true-to-life strokes, a real animal\'s eyes and head' : 'lively character-design strokes, a face with its own clear shape' };
  });
}

/** For the plan of a page of sketches. */
export function animalRules(ask, mode, count = 6) {
  const levels = levelsOf(mode, count), of = (l) => levels.map((x, i) => (x === l ? i + 1 : 0)).filter(Boolean).join(' and ');
  return [
    `HOW HUMAN EACH ONE IS, and this comes before everything else here: ${mode === 'mix' ? `this is about animals, so the page goes from the real animal to a person with its ears. Sketches ${of('real')}: ${REAL_ONE}. Sketches ${of('upright')}: ${UPRIGHT_ONE}. Sketches ${of('human')}: ${HUMAN_ONE}.` : `all of them: ${LEVELS[mode]}.${mode === 'real' ? ' The creator asked for exactly that.' : ''}`}`,
    'All are the same kind of animal as the one written about, and no two have the same coat: unless a colour was written, use six that such animals really have (for cats ginger, black, grey, white, tortoiseshell, cream), and say it in "who" and in the face. Different markings, sizes, ages and sexes too. "who" says which it is in plain words: "a grey tabby cat, a real cat on four legs", "an upright ginger cat, a grown male", "a young woman with black cat ears and a tail". For a real animal clothes is its coat and markings first and holds is "nothing".',
    'What they said of clothes, weapons and gear is on the dressed ones, cut differently each time; on a real animal it becomes one small thing it can wear, or nothing.',
    'The human-like ones follow the same rules of age and dress as any person: practical clothes that cover the whole body, shirt to waistband.'
  ];
}
/** For the four written ideas. */
export const animalIdeas = (mode) => (mode === 'mix'
  ? `THIS ONE IS AN ANIMAL, AND THE FOUR GO FROM THE REAL ANIMAL TO A PERSON WITH ITS EARS. Idea 1 is ${REAL_ONE}. Ideas 2 and 3 are ${UPRIGHT_ONE}; one of them is a daring adventurer. Idea 4 is ${HUMAN_ONE}. Say in each text which it is ("A real grey cat on four legs", "A ginger cat who walks on two legs", "A young woman with black cat ears and a striped tail"). All the same kind of animal, each with another coat that such animals really have, and other sizes, ages and sexes.`
  : `THIS ONE IS AN ANIMAL, and the creator said how: all four are ${LEVELS[mode]}. The same kind of animal, with different coats, sizes, ages and sexes.`);

export const NO_PLACE = 'ONLY THE CHARACTER: body, face, clothes, what they carry, colours, pose and expression. Never where they are, the weather, the time of day, a background, or what they stand on or walk through, whatever the creator wrote about it. The world only decides which clothes and gear make sense: its name and its places ("forest", "temple", "village") are in no title, label or text.';

const PLACES = '(?:rain|rainstorm|snow|snowstorm|storm|wind|fog|mist|sun|sunlight|sunshine|moonlight|starlight|shadows?|night|dusk|dawn|sky|skies|clouds?|forests?|woods?|woodland|jungle|undergrowth|meadows?|fields?|gardens?|streets?|alleys?|alleyways?|rooftops?|roofs?|cit(?:y|ies)|towns?|villages?|castles?|ruins?|temples?|caves?|caverns?|dungeons?|deserts?|dunes?|mountains?|hills?|hillsides?|rivers?|lakes?|sea|ocean|waves|beach(?:es)?|shore|swamps?|marsh|roads?|paths?|trails?|bridges?|corridors?|halls?|hallways?|market|kingdom|realm|valleys?|islands?|landscape|scenery|background)';
const THROUGH = '(?:through|across|among|amid|along|amongst|between)';
const MOVES = '(?:(?:who |that )?(?:is |are )?(?:always |often |quietly |slowly )?(?:stand|walk|run|creep|pad|wander|roam|explor|strid|sit|perch|prowl|leap|trek|stroll|sneak|liv|climb|wad|look|gaz|star|silhouett|fram|lit|set|travel|dash|sprint|march)\\w*(?: (?:out|up|down|back|tall|proudly|quietly|bravely))?\\s+)?';
const TAIL = '(?=\\s*(?:[,.;:!]|$|\\band\\b|\\bwith\\b|\\bwhile\\b))';
const cuts = (moves) => [
  new RegExp(`,?\\s*(?:\\band )?\\b${moves}\\b(?:in|on|over|under|against|beside|near|at|into|from|down|past|by|above|beneath|${THROUGH})\\s+(?:(?:the|a|an|its|his|her|their|some|this)\\s+)?(?:[\\w'-]+\\s+){0,3}?${PLACES}(?:\\s+(?:of|at)\\s+(?:the\\s+)?\\w+)?${TAIL}`, 'gi'),
  new RegExp(`,?\\s*(?:\\band )?\\b${moves}\\b${THROUGH}\\s+(?:(?:the|a|an|its|his|her|their|some)\\s+)?(?:[\\w'-]+\\s+){0,3}?(?:grass(?:es)?|leaves|flowers|trees|reeds|floors?|mud|water|sand|dust|smoke|crowds?|flames)${TAIL}`, 'gi')
];
const CUTS = cuts(MOVES), SHORT = cuts('');
/** Is this nothing but a place or the weather? */
export const isPlace = (text) => trim(` ${text}`).replace(/[\W_]+/g, '').length < 2;
export function onlyCharacter(text) {
  const all = String(text || ''), enough = Math.min(20, all.length * 0.5), t = trim(all);
  return t.length >= enough ? t : trim(all, SHORT) || all.trim();
}
function trim(text, list = CUTS) {
  let t = String(text || '');
  for (const cut of list) t = t.replace(cut, '');
  return t.replace(/\s+([,.;:!])/g, '$1').replace(/,\s*(?=[.;]|$)/g, '').replace(/\s{2,}/g, ' ').trim();
}
