/**
 * look-direction.js - the creator's own direction for how the game looks (2026-12-14, the design council,
 * support/design-council/summary.md, approved by Edward: "build art questions").
 *
 * The look pages used to be lists only. This module holds what the lists could not: the feeling in the creator's own
 * words, the references (anything: games, films, cartoons, places, eras, objects) each with what to borrow and what to
 * leave, what makes the game theirs, what the look must keep and must never be, and the style guide built from all of it.
 *
 * It also reads the "Describe your game" words for the look (without AI: plain word rules; the server's AI reading, when
 * there is one, is folded in the same way) and turns references and words into hints for the art style, colours and
 * light (`lookHints`), which design-looks.js lookGuess uses before its own defaults.
 *
 * Rules the council agreed and this module keeps:
 *   - the creator's words are kept as written, beside any list value they are read into;
 *   - a reference's name never goes into an image prompt: only the traits borrowed from it do;
 *   - anything taken from the description is a guess, marked where it came from (`fromDesc`), and never replaces a choice.
 *
 * Pure module: no DOM, no fetch, so it is unit-testable in plain node.
 */

import { agreesWith, colourLine, coloursAsked, lightAsked, lightSaid, lookSaid, saysHowMade, saysLight } from './look-words.js';
import { briefText, ledName, pickedByHand, promptBrief, touchLine } from './look-brief.js';

/** The record fields this module owns. */
export const DIRECTION_FIELDS = ['feelText', 'refs', 'signature', 'lookText', 'keep', 'never', 'fromDesc'];

export const MAX_REFS = 8;
export const MAX_TEXT = 400;

/** What a reference is. The first one that matches the name is the guess; the creator can change it. */
export const REF_KINDS = [
  { id: 'game', label: 'Game' },
  { id: 'film', label: 'Film or show' },
  { id: 'cartoon', label: 'Cartoon or animation' },
  { id: 'art', label: 'Artist or art style' },
  { id: 'place', label: 'Place' },
  { id: 'era', label: 'Era' },
  { id: 'object', label: 'Object or material' },
  { id: 'other', label: 'Something else' }
];

/** What can be borrowed from a reference (the chips under each card). */
export const BORROW = [
  { id: 'colours', label: 'Colours' },
  { id: 'shapes', label: 'Shapes' },
  { id: 'light', label: 'Light' },
  { id: 'mood', label: 'Mood' },
  { id: 'texture', label: 'Materials and texture' },
  { id: 'lines', label: 'Lines and outlines' },
  { id: 'world', label: 'Places and buildings' },
  { id: 'characters', label: 'Characters' },
  { id: 'type', label: 'Lettering and signs' },
  { id: 'movement', label: 'Movement' }
];

/** Examples on the references page, non-game first so nobody thinks it is about games only. */
export const REF_EXAMPLES = ['1930s rubber-hose cartoons', 'Seaside piers at dusk', 'Stop-motion films', 'Soviet space posters', 'Japanese woodblock prints', 'A toy shop window'];

const clean = (text, max = MAX_TEXT) => String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, max);

/* ------------------------------------------------------------------------------------------------ */
/* Word rules: what the creator's words say about the look, without AI                              */
/* ------------------------------------------------------------------------------------------------ */

/** [pattern, art style id, the traits that words like these bring]. First match wins. */
const STYLE_WORDS = [
  [/\brubber[- ]?hose|1930s cartoon|old[- ]school cartoon|vintage cartoon/i, 'hand-drawn', ['1930s rubber-hose animation', 'thick ink outlines', 'bouncy, exaggerated poses', 'aged paper tones']],
  [/\bclay(mation)?\b|plasticine|stop[- ]?motion/i, 'clay', ['sculpted clay forms', 'visible thumbprints', 'slightly lumpy shapes', 'stepped stop-motion movement']],
  [/\bwatercolou?r/i, 'storybook-watercolour', ['soft watercolour washes', 'ink bleeding into paper', 'gentle edges']],
  [/\bpixel[- ]?art|\bpixel(ated)?\b|8[- ]?bit|16[- ]?bit/i, 'pixel-art', ['visible square pixels', 'a strict, small palette', 'chunky readable sprites']],
  [/\bvoxel|blocky|made of cubes/i, 'blocky-voxel', ['everything built from cubes', 'flat colour per block']],
  [/\blow[- ]?poly/i, 'low-poly', ['few faces', 'flat colour', 'mood carried by the light']],
  [/\banime|manga|ghibli/i, 'anime', ['anime faces and expressive poses', 'clean rim light', 'painted skies']],
  [/\bcomic[- ]?book|\bcomics?\b|halftone|graphic novel/i, 'comic-book', ['thick ink lines', 'halftone dots', 'printed colour']],
  [/\bcel[- ]?shad|\btoon\b|cartoon/i, 'cel-shaded-toon', ['flat bands of shadow', 'crisp ink outlines', 'bright cartoon colour']],
  [/\bpainterly|oil[- ]paint|brush ?strokes?|impressionis|\bpainted (?:\w+ ){0,2}posters?\b|\bposters?(?: that (?:are|were))? painted\b|\bposters?\b[^.]{0,30}\bpainted\b|\bgouache\b/i, 'painterly', ['visible brushstrokes', 'paper or canvas grain']],
  [/\bhand[- ]?painted/i, 'hand-painted', ['light and shadow painted onto the surfaces']],
  [/\bhand[- ]?drawn|sketch(y|ed)|pencil|ink drawing|woodblock|woodcut|linocut/i, 'hand-drawn', ['drawn ink lines', 'flat printed colour']],
  [/\bpaper[- ]?(craft|cut)|cardboard|origami|pop[- ]?up book/i, 'paper-card', ['folded card and creased paper', 'layered cut-out shapes']],
  [/\blego|\btoys?\b|plastic|action figure|diorama|miniature/i, 'toy-plastic', ['glossy plastic', 'visible seams', 'a miniature world']],
  [/\bphoto[- ]?real|realistic|real[- ]?world look|lifelike|(updated|modern|better|improved|next[- ]?gen|hd) graphics|modern(ised|ized)? look|remaster/i, 'photoreal', ['real-world materials and light']],
  [/\bcinematic|blockbuster/i, 'cinematic', ['dramatic light', 'heavy colour grading', 'particles in the air']],
  [/\bps1|playstation 1|n64|nineties 3d|90s 3d|low[- ]?res textures?/i, 'nineties-3d', ['chunky blurry textures', 'thick distance fog', 'simple meshes']],
  [/\bvhs|crt|old tv|scan ?lines|found footage/i, 'old-tv-vhs', ['scanlines', 'colour fringing', 'tape noise']],
  [/\bnoir|black[- ]and[- ]white|monochrome|greyscale|grayscale/i, 'black-and-white', ['greyscale', 'hard shadows', 'silhouettes']],
  [/\bneon|synthwave|vaporwave|cyberpunk|outrun/i, 'neon-night', ['a dark world', 'glowing pinks and blues', 'wet reflective streets']],
  [/\bminimal(ist)?\b|clean shapes|abstract shapes/i, 'clean-minimal', ['plain shapes', 'no texture', 'strong contrast']],
  [/\bflat (vector|design|shapes)|vector art|cut[- ]?out shapes/i, 'flat-shapes', ['clean cut-out shapes in layers']],
  [/\b(?<!dark |creepy |gothic |spooky )(?:story ?book|picture ?book)/i, 'storybook-watercolour', ['soft painted pages', 'gentle edges', 'simple, friendly shapes']],
  [/\bstorybook|fairy ?tale|gothic|tim burton|creepy cute/i, 'dark-storybook', ['pushed, crooked shapes', 'worn surfaces', 'moody colour']],
  [/\bcosy|cozy|snug|wholesome/i, 'cosy-toy-box', ['soft, rounded shapes', 'warm low light', 'a little diorama feel']]
];

/** "Antique tin toys" and "painted miniature figures" are not plastic, whatever a toy is made of today. */
export const notPlastic = (text) => /\b(?:tin|metal|iron|steel|wood|wooden|glass|felt|felted|wool|woollen|knitted|crochet|painted|paper|porcelain|china|clay|clockwork)\b/i.test(String(text || '')) && !/\b(?:plastic|lego)\b/i.test(String(text || ''));
const suitsWords = (text) => (rule) => rule[1] !== 'toy-plastic' || !notPlastic(text);
/** Every art style the words name, the surest first. A mood word (cosy, gothic) is not the name of one. */
export const stylesNamed = (text) => [...new Set(STYLE_WORDS.filter(suitsWords(text)).filter(([re, id]) => !['cosy-toy-box', 'dark-storybook'].includes(id) && re.test(String(text || ''))).map((x) => x[1]))];

/** Feeling words to tones. First match wins. */
const TONE_WORDS = [
  [/\bjump ?scares?|sudden|ambush/i, 'tense-then-sudden'],
  [/\bcreepy|scary|spooky|horror|haunted|dread|unsettling|eerie/i, 'slow-and-creeping'],
  [/\bcute (but|on the surface)|creepy cute|dark cute/i, 'cute-on-the-surface'],
  [/\bcosy|cozy|relax|chill|calm|peaceful|wholesome|unhurried/i, 'cosy-and-unhurried'],
  [/\bchaos|chaotic|mayhem|madness/i, 'chaotic-nobody-s-in-control'],
  [/\bsilly|funny|goofy|daft|hilarious|ridiculous/i, 'loud-and-stupid'],
  [/\bdeadpan|dry humou?r|absurd/i, 'dry-and-deadpan'],
  [/\bcompetitive|sweaty|esports|ranked/i, 'sweaty-and-competitive'],
  [/\bepic|heroic|hero\b|powerful/i, 'feel-like-a-hero'],
  [/\bwonder|magical|awe|dreamy|whimsical/i, 'full-of-wonder'],
  [/\bmyster(y|ious)|curious|explore quietly|lonely/i, 'quiet-and-curious'],
  [/\bgrand|serious|war|history|solemn/i, 'grand-and-serious'],
  [/\bfast|speed|frantic|rush|racing/i, 'so-fast-you-barely-think'],
  [/\bhard(core)?|punishing|souls[- ]?like|brutal/i, 'brutal-but-fair'],
  [/\bsatisfying|steady|tidy|grow|build up/i, 'steady-and-satisfying'],
  [/\bfriends|together|co-?op|party/i, 'better-with-friends']
];

const PALETTE_WORDS = [
  [/\bpastel/i, 'pastel'],
  [/\bneon|synthwave|cyberpunk/i, 'neon-black'],
  [/\bsunset|warm colou?rs|orange and pink/i, 'warm-sunset'],
  [/\bearth(y)? (tones|colou?rs)|muted|faded|dusty/i, 'muted-earth'],
  [/\bblack[- ]and[- ]white|monochrome|one colou?r/i, 'mono-one'],
  [/\bicy|cold colou?rs|clinical|clean white/i, 'cold-clean'],
  [/\bgloomy|dark colou?rs|one glow|pitch black/i, 'dark-one-glow'],
  [/\bbright|colou?rful|vibrant|saturated|candy/i, 'bright-toy']
];

const LIGHT_WORDS = [
  [/\bneon\b/i, 'neon-night'],
  [/\bpitch[- ]?dark|torch|flashlight|in the dark\b/i, 'pitch-dark'],
  [/\bcandle ?li(?:gh)?t|\b(?:by|only) candles?\b|lamp ?li(?:gh)?t|underground|basement|cellar/i, 'lamps-only'],
  [/\bsunset|golden hour|evening sun/i, 'golden-hour'],
  [/\bdusk|twilight/i, 'dusk'],
  [/\bnight|moon/i, 'moonlit-night'],
  [/\bovercast|rain(y)?|grey sky|gray sky|fog(gy)?|mist/i, 'overcast'],
  [/\bsunny|daytime|summer|midday|bright day/i, 'bright-midday']
];

/** Words that point at a reference: "like X", "inspired by X", "X meets Y", "in the style of X". */
const REF_LEADS = /\b(?:like|a la|à la|think|similar to|meets|crossed with|mixed with)\s+([A-Z0-9][\w'’.&:-]*(?:\s+(?:[A-Z0-9][\w'’.&:-]*|of|the|and|de|la|on|in)){0,5})/g;
/** After these, a reference may be plain words too ("inspired by old seaside postcards"). */
const REF_LEADS_LOOSE = /\b(?:inspired by|in the style of|reminds me of|influenced by|the look of|looks like|feel of)\s+((?:[\w'’&-]+)(?:\s+(?!and\b|but\b|with\b|where\b|that\b|which\b)[\w'’&-]+){0,4})/gi;
const NOT_A_REF = /^(I|It|This|That|The|A|An|You|We|They|He|She|Fortnite|UEFN)$/;

function firstMatch(rules, text) {
  for (const rule of rules) if (rule[0].test(text)) return rule;
  return null;
}

/** The kind of thing a reference name most likely is. */
export function guessKind(name) {
  const t = String(name || '');
  if (/\bcartoons?\b|animation|anime|stop[- ]?motion|claymation/i.test(t)) return 'cartoon';
  if (/\b(19|20)\d0s\b|\bera\b|century|victorian|medieval|art deco|baroque|renaissance|soviet/i.test(t)) return 'era';
  if (/\bfilms?\b|movies?\b|show\b|series\b|tv\b/i.test(t)) return 'film';
  if (/\bprints?\b|painting|painter|illustrat|artist|poster|woodblock|comic/i.test(t)) return 'art';
  if (/\bgame\b/i.test(t)) return 'game';
  if (/\b(pier|street|city|town|village|forest|beach|mall|station|school|museum|market|shop|park|fairground|island)s?\b/i.test(t)) return 'place';
  if (/\b(toy|plastic|glass|metal|wood|paper|clay|fabric|ceramic|porcelain|neon sign|window)s?\b/i.test(t)) return 'object';
  return 'other';
}

/** The traits a reference name brings by word rules alone (no AI): the style's words when one matches, else none. */
export function traitsFor(name) {
  const rule = firstMatch(STYLE_WORDS.filter(suitsWords(name)), String(name || ''));
  if (!rule && /\b(?:miniatures?|diorama)\b/i.test(String(name || ''))) return ['a miniature world'];
  return rule ? rule[2].slice() : [];
}

/** A new reference card. */
export function newRef({ name = '', kind = null, link = '', image = '', credit = null, borrow = null, leave = '', traits = null, from = 'you' } = {}) {
  const n = clean(name, 80);
  const t = Array.isArray(traits) && traits.length ? traits.map((x) => clean(x, 80)).filter(Boolean).slice(0, 8) : traitsFor(n);
  return {
    id: `r${Math.random().toString(36).slice(2, 9)}`,
    name: n,
    kind: REF_KINDS.some((k) => k.id === kind) ? kind : guessKind(n),
    link: /^https?:\/\//i.test(String(link || '')) ? String(link).slice(0, 500) : '',
    image: typeof image === 'string' && (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(image) || /^https:\/\//i.test(image)) ? image : '',
    credit: credit && typeof credit === 'object' ? { title: clean(credit.title, 120), creator: clean(credit.creator, 80), license: clean(credit.license, 40), source: clean(credit.source, 40), url: /^https?:\/\//i.test(credit.url || '') ? String(credit.url).slice(0, 500) : '' } : null,
    traits: t,
    /** The traits the creator keeps (all, until they untick one). */
    keepTraits: t.slice(),
    borrow: Array.isArray(borrow) ? borrow.filter((b) => BORROW.some((x) => x.id === b)) : defaultBorrow(kind || guessKind(n)),
    leave: clean(leave, 200),
    from
  };
}

/** What is usually worth borrowing from a kind of reference. */
export function defaultBorrow(kind) {
  switch (kind) {
    case 'game': return ['colours', 'shapes', 'light'];
    case 'film': return ['light', 'mood', 'colours'];
    case 'cartoon': return ['lines', 'shapes', 'movement'];
    case 'art': return ['colours', 'lines', 'texture'];
    case 'place': return ['world', 'mood', 'light'];
    case 'era': return ['world', 'type', 'colours'];
    case 'object': return ['texture', 'colours', 'shapes'];
    default: return ['mood'];
  }
}

/** A reference with its fields checked (from a saved game, a link or the AI). Null when it has no name or picture. */
export function tidyRef(ref) {
  if (!ref || typeof ref !== 'object') return null;
  const r = newRef(ref);
  if (ref.id && /^r[a-z0-9]{1,12}$/.test(ref.id)) r.id = ref.id;
  if (Array.isArray(ref.keepTraits)) r.keepTraits = ref.keepTraits.map((x) => clean(x, 80)).filter((x) => r.traits.includes(x));
  if (!r.name && !r.image) return null;
  return r;
}

export const tidyRefs = (list) => (Array.isArray(list) ? list.map(tidyRef).filter(Boolean).slice(0, MAX_REFS) : []);

/** References named in free text ("like Cuphead", "inspired by 1930s cartoons"), in order, once each. */
export function refsInText(text) {
  const out = [];
  const t = String(text || '');
  const found = [...t.matchAll(REF_LEADS), ...t.matchAll(REF_LEADS_LOOSE)].sort((a, b) => a.index - b.index);
  for (const m of found) {
    const name = m[1].replace(/[.,;:!?]+$/, '').trim();
    if (!name || NOT_A_REF.test(name) || out.some((x) => x.toLowerCase() === name.toLowerCase())) continue;
    out.push(name);
  }
  /* Style words with an era or medium are references too ("1930s rubber-hose cartoons"). */
  const era = t.match(/\b((?:19|20)\d0s\s+[a-z][\w-]*(?:\s+[a-z][\w-]*){0,2})/i);
  if (era) out.push(era[1].replace(/[.,;:!?]+$/, '').trim());
  /* Keep the longest of names that contain one another ("1930s" inside "1930s rubber-hose cartoons"). */
  const low = out.map((x) => x.toLowerCase());
  return out.filter((x, i) => !low.some((y, j) => j !== i && y.length > low[i].length && y.includes(low[i])) && low.indexOf(low[i]) === i).slice(0, MAX_REFS);
}

/**
 * What the description's words say about the look, by word rules alone. Each value comes with how it was found:
 * 'said' when the words name it ("pixel art", "pastel"), 'guess' when it is read from mood words.
 */
export function readLookWords(text) {
  const t = String(text || '');
  const out = {};
  if (!t.trim()) return out;
  const style = firstMatch(STYLE_WORDS.filter(suitsWords(t)), t);
  if (style) out.artStyle = { value: style[1], how: 'said' };
  const tone = firstMatch(TONE_WORDS, t);
  if (tone) out.tone = { value: tone[1], how: 'guess' };
  const pal = firstMatch(PALETTE_WORDS, t);
  if (pal) out.palette = { value: pal[1], how: /colou?r|pastel|neon|monochrome|black[- ]and[- ]white/i.test(t) ? 'said' : 'guess' };
  /* The light by its own name first ("soft daylight"), then what else in the words points at one. */
  const named = lightSaid(t), light = named ? [null, named.id] : firstMatch(LIGHT_WORDS, t);
  if (light) out.light = { value: light[1], how: named ? 'said' : 'guess' };
  const refs = refsInText(t);
  if (refs.length) out.refs = { value: refs, how: 'said' };
  const never = t.match(/\b(?:never|no|not|without|avoid)\s+((?:gore|blood|realistic|guns?|violence|text|swearing|jump ?scares?|neon|cartoon(?:y)?|cute(?:ness)?)(?:\s*(?:,|or|and)\s*(?:gore|blood|realistic|guns?|violence|text|swearing|jump ?scares?|neon|cartoon(?:y)?|cute(?:ness)?))*)/i);
  if (never) out.never = { value: never[1], how: 'said' };
  return out;
}

/* ------------------------------------------------------------------------------------------------ */
/* Folding the description in                                                                       */
/* ------------------------------------------------------------------------------------------------ */

const theirs = (design, field) => Boolean((design.sure || {})[field] || (design.confirmed || {})[field] || (design.picked || {})[field]);

/**
 * Fold the look read from the description into the session as guesses. `read` is readLookWords' shape, or the AI's
 * (server/describe-look.mjs), which wins where both say something. Nothing the creator chose is replaced. Each field
 * taken is noted in design.fromDesc as 'said' or 'guess', so the page can say where it came from.
 * Returns the fields taken.
 */
export function applyLookGuesses(design, read, lib = null) {
  const taken = [];
  if (!read || typeof read !== 'object') return taken;
  design.fromDesc = { ...(design.fromDesc || {}) };
  const valid = (field, id) => {
    if (!lib) return true;
    if (field === 'tone') return Boolean((lib.tone || {})[id]);
    const col = { artStyle: 'styles', palette: 'palettes', light: 'lights' }[field];
    return Boolean(lib.looks && lib.looks[col] && lib.looks[col][id]);
  };
  for (const field of ['tone', 'artStyle', 'palette', 'light']) {
    const got = read[field];
    if (!got || !got.value || theirs(design, field) || !valid(field, got.value)) continue;
    if (field === 'tone' && design.tone) continue;
    design.lookHints = { ...(design.lookHints || {}) };
    if (field === 'tone') design.tone = got.value;
    else design.lookHints[field] = got.value;
    design.fromDesc[field] = got.how === 'said' ? 'said' : 'guess';
    taken.push(field);
  }
  if (read.feel && read.feel.value && !design.feelText && !theirs(design, 'feelText')) {
    design.feelText = clean(read.feel.value);
    design.fromDesc.feelText = read.feel.how === 'said' ? 'said' : 'guess';
    taken.push('feelText');
  }
  if (read.refs && Array.isArray(read.refs.value) && read.refs.value.length && !theirs(design, 'refs')) {
    const have = tidyRefs(design.refs);
    for (const r of read.refs.value) {
      const ref = typeof r === 'string' ? newRef({ name: r, from: 'description' }) : tidyRef({ ...r, from: 'description' });
      if (!ref || have.some((x) => x.name.toLowerCase() === ref.name.toLowerCase())) continue;
      if (have.length >= MAX_REFS) break;
      have.push(ref);
    }
    design.refs = have;
    design.fromDesc.refs = 'said';
    taken.push('refs');
  }
  for (const field of ['never', 'keep']) {
    const got = read[field];
    if (!got || !got.value || design[field] || theirs(design, field)) continue;
    design[field] = clean(got.value);
    design.fromDesc[field] = got.how === 'said' ? 'said' : 'guess';
    taken.push(field);
  }
  return taken;
}

/** How a page names where an answer came from: null when it did not come from the description, or the creator changed it. */
export function descTag(design, field) {
  const how = (design.fromDesc || {})[field];
  if (!how || theirs(design, field)) return null;
  return how === 'said' ? 'From your description' : 'Guessed from your description';
}

/** The creator changed or confirmed this: it is theirs from now on, and no longer tagged. */
export function markTheirs(design, field) {
  design.confirmed = { ...(design.confirmed || {}), [field]: true };
  if (design.fromDesc) delete design.fromDesc[field];
}

/* ------------------------------------------------------------------------------------------------ */
/* Hints for the art style, colours and light                                                       */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The art style, palette and light the creator's own words point at: the description (design.lookHints), the
 * references' names and traits, and the "write your own look" text. Later and more specific sources win:
 * own look text, then references, then the description. Used by lookGuess before its own defaults.
 */
export function lookHints(record) {
  const { by, ...out } = record.lookHints || {};
  /* The two boxes were read as a whole (world-words.js): that reading is better than single words. */
  if (by === 'reading') return out;
  const refText = tidyRefs(record.refs).map((r) => `${r.name} ${r.keepTraits.join(' ')}`).join(' . ');
  for (const text of [refText, record.lookText]) {
    if (!text) continue;
    const read = readLookWords(text);
    for (const field of ['artStyle', 'palette', 'light']) if (read[field]) out[field] = read[field].value;
  }
  return out;
}

/* ------------------------------------------------------------------------------------------------ */
/* The three looks                                                                                  */
/* ------------------------------------------------------------------------------------------------ */

const lookOf = (lib, col, id) => (lib && lib.looks && lib.looks[col] && lib.looks[col][id]) || null;

/**
 * Three complete looks to pick from, written from what the creator has said so far: the style their words point at,
 * the style their feeling suggests, and the usual one for their kind of game, then the closest others for variety.
 * Each look is { id (the art style), style, family, light, finish, palette, why }. `guess` is lookGuess's result,
 * `allowed` the styles the camera allows (in order).
 */
export function threeLooks(lib, record, { guess = {}, allowed = [] } = {}) {
  if (!lib || !lib.looks) return [];
  const looks = lib.looks;
  const hints = lookHints(record);
  const nudge = looks.toneNudges[record.tone] || {};
  const toneLabel = ((lib.tone || {})[record.tone] || {}).label;
  const ok = (id) => id && looks.styles[id] && (!allowed.length || allowed.includes(id));
  const picks = [];
  const add = (id, why) => {
    if (!ok(id) || picks.some((p) => p.id === id)) return;
    picks.push({ id, why });
  };
  if (hints.artStyle) add(hints.artStyle, record.lookText ? 'From your own words' : tidyRefs(record.refs).length ? 'From your references' : 'From your description');
  /* The AI's style guesses from the description (2026-12-21, from the world of a game Forge knows): after the creator's own words. */
  for (const id of guess.aiStyles || []) add(id, guess.aiGame ? `Like ${guess.aiGame}` : 'Our best guess');
  if (nudge.style) add(nudge.style, toneLabel ? `Suits “${toneLabel}”` : 'Suits the feeling');
  if (guess.artStyle) add(guess.artStyle, 'Usual for this kind of game');
  /* Variety: then a style from another family, nearest first in the camera's order. */
  const families = new Set(picks.map((p) => looks.styles[p.id].family));
  for (const id of allowed.length ? allowed : Object.keys(looks.styles)) {
    if (picks.length >= 3) break;
    if (families.has(looks.styles[id].family)) continue;
    add(id, 'Something different');
    families.add(looks.styles[id].family);
  }
  for (const id of allowed.length ? allowed : Object.keys(looks.styles)) {
    if (picks.length >= 3) break;
    add(id, 'Something different');
  }
  return picks.slice(0, 3).map(({ id, why }) => {
    const style = looks.styles[id];
    const light = (id === hints.artStyle && hints.light) || nudge.light || style.light;
    const finish = style.palette ? style.finish : nudge.finish || style.finish;
    const palette = style.palette || hints.palette || null;
    return {
      id,
      style,
      family: looks.families[style.family] || null,
      light: lookOf(lib, 'lights', light),
      finish: lookOf(lib, 'finishes', finish),
      palette: palette ? lookOf(lib, 'palettes', palette) : null,
      why
    };
  });
}

/** A look's two lines, for its card. */
export function lookLines(look) {
  const bits = [look.style.line];
  const tail = [look.light && look.light.label, look.finish && look.finish.id !== 'clean' ? look.finish.label : null, look.palette ? look.palette.label : null].filter(Boolean);
  if (tail.length) bits.push(`${tail.join(', ')}.`);
  return bits.join(' ');
}

/* ------------------------------------------------------------------------------------------------ */
/* The style guide                                                                                  */
/* ------------------------------------------------------------------------------------------------ */

const lower = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : '');
const endDot = (s) => (s ? String(s).trim().replace(/([^.!?])$/, '$1.') : '');

/** The light as they wrote it, with Forge's nearest to build it from. */
export const lightLine = (asked, preset) => `${asked.words.charAt(0).toUpperCase()}${asked.words.slice(1)}. Those are your words, and they lead.${preset && preset.id === asked.id && preset.label.toLowerCase() !== asked.words.toLowerCase() ? ` The nearest to start from: ${lower(preset.label)}.` : ''}`;

/**
 * The style guide: one readable page of the look's rules, and the fixed block that goes into every image prompt.
 * `parts` is what design-looks.js already knows: { style, family, light, fog, finish, colours: [{ role, name, hex }],
 * world, characters, outfit, placePhrase, tone (the tone entry), camera view words }.
 * Returns { sections: [{ id, title, text, from }], block, negatives, prompts: { world, character, enemy } }.
 * `from` is where a section came from: 'yours', 'description' or 'guess'.
 */
export function styleGuide(record, parts = {}) {
  const sections = [];
  const fromDesc = record.fromDesc || {};
  const c = record.confirmed || {};
  const fromOf = (field) => (c[field] ? 'yours' : fromDesc[field] ? 'description' : 'guess');
  const refs = tidyRefs(record.refs);
  const tone = parts.tone || null;
  /* How what they named really looks (look-brief.js), and which answers it still speaks for. */
  const brief = parts.brief || null;
  /* The same without a name in it, for the prompts. */
  const drawn = promptBrief(brief);
  /* In their own version, what they left out is left out: Forge's guess does not fill it in. */
  const ownWay = (field) => Boolean(brief && brief.edited && !pickedByHand(record, field));
  const led = parts.led || {};
  /* Their own words lead; Forge's nearest style, light and colours fill what they left open (look-words.js). */
  const said = lookSaid(record);
  const byHand = (field) => pickedByHand(record, field);
  const described = (r) => Boolean(brief && r.from === 'world' && brief.titles.some((t) => t.toLowerCase() === String(r.name || '').toLowerCase()));

  const feel = [tone ? tone.label : '', record.feelText ? `In your words: “${record.feelText}”` : ''].filter(Boolean).join('. ');
  if (feel) sections.push({ id: 'feel', title: 'How it should feel', text: endDot(feel), from: fromOf(record.feelText ? 'feelText' : 'tone') });

  if (refs.length) {
    const lines = refs.map((r) => {
      if (described(r)) return `${r.name}: borrow how it is made, its colours, its light and its shapes; leave its characters, places and story.`;
      /* What they wrote beside the name is what they like about it. */
      const kept = r.keepTraits.filter((x) => !said || agreesWith(said, x));
      if (!kept.length && said && !r.leave && String(record.lookText).toLowerCase().includes(String(r.name).toLowerCase())) return `${r.name}: borrow the look only, as you wrote it: ${endDot(said).replace(/\.$/, '')}.`;
      const borrow = kept.length ? kept.join(', ') : r.borrow.map((b) => lower((BORROW.find((x) => x.id === b) || {}).label || b)).join(', ');
      return `${r.name || 'Your picture'}: borrow ${borrow || 'the mood'}${r.leave ? `; leave ${r.leave}` : ''}.`;
    });
    sections.push({ id: 'refs', title: 'References', text: lines.join(' '), from: fromOf('refs') });
  }
  if (record.signature) sections.push({ id: 'signature', title: 'What makes it yours', text: endDot(record.signature), from: 'yours' });

  const style = parts.style;
  if (led.style) sections.push({ id: 'style', title: 'Art style', text: `${ledName(led.style) ? `${endDot(ledName(led.style))} ` : ''}${led.style.line} ${endDot(brief.shapes)}${touchLine(brief) ? ` Touches: ${endDot(touchLine(brief))}` : ''}${record.lookText ? ` In your words: “${record.lookText}”.` : ''}`, from: fromOf('artStyle') });
  else if (style) sections.push({ id: 'style', title: 'Art style', text: `${style.label}${parts.family ? ` (${parts.family.label})` : ''}. ${endDot(style.line)}${record.lookText ? ` In your words: “${record.lookText}”.` : ''}`, from: fromOf('artStyle') });
  if (parts.placePhrase || parts.world) sections.push({ id: 'world', title: 'The world', text: endDot([parts.placePhrase ? `A place ${parts.placePhrase}` : '', parts.world ? parts.world.label : ''].filter(Boolean).join('. ')), from: fromOf('setting') });
  const later = Boolean((lightAsked(record) || {}).later);
  if (led.light && !later) sections.push({ id: 'light', title: 'Light', text: [ledName(led.light) ? endDot(ledName(led.light)) : '', led.light.line].filter(Boolean).join(' '), from: fromOf('light') });
  else if (parts.light && lightAsked(record) && (later || !byHand('light'))) sections.push({ id: 'light', title: 'Light', text: lightLine(lightAsked(record), parts.light), from: 'description' });
  else if (parts.light) sections.push({ id: 'light', title: 'Light', text: endDot(`${parts.light.label}${parts.fog && parts.fog.id !== 'none' ? `, ${lower(parts.fog.label)}` : ''}. ${parts.light.line || ''}`), from: fromOf('light') });
  const colours = parts.colours || [];
  if (colours.length) sections.push({ id: 'colours', title: 'Colours', text: (led.palette ? `${led.palette.line} The nearest set to start from: ` : '') + colours.map((x) => `${x.name} ${x.hex} (${x.role})`).join(', ') + '.', from: fromOf('palette') });
  const cast = [parts.outfit ? parts.outfit.label : '', parts.characters ? `Characters you add: ${lower(parts.characters.label)}` : ''].filter(Boolean).join('. ');
  if (cast) sections.push({ id: 'characters', title: 'Characters', text: endDot(cast), from: fromOf('characters') });
  if (led.finish) sections.push({ id: 'finish', title: 'Finish', text: led.finish.line, from: fromOf('finish') });
  else if (parts.finish && parts.finish.id !== 'clean') sections.push({ id: 'finish', title: 'Finish', text: endDot(`${parts.finish.label}. ${parts.finish.line || ''}`), from: fromOf('finish') });
  if (record.keep) sections.push({ id: 'keep', title: 'Must keep', text: endDot(record.keep), from: fromOf('keep') });
  if (record.never) sections.push({ id: 'never', title: 'Never', text: endDot(record.never), from: fromOf('never') });

  /* The fixed block: traits, never names. Colour names, not hex codes (image models misread hex). */
  const traits = [...new Set(refs.filter((r) => !described(r)).flatMap((r) => r.keepTraits))];
  const byRole = Object.fromEntries(colours.map((x) => [x.role, x]));
  /* Some sets have only the job for a name ("ground", "light"), which tells a picture model nothing: then the colour itself is named. */
  const wordFor = (x) => (lower(x.name) === x.role ? plainColour(x.hex) : lower(x.name));
  const saidWords = new Set();
  const colourWords = ['ground', 'structure', 'light', 'objective', 'danger']
    /* Two jobs in one colour are said once. */
    .filter((role) => byRole[role] && (!['ground', 'structure'].includes(role) || !saidWords.has(wordFor(byRole[role]))) && saidWords.add(wordFor(byRole[role])))
    .map((role) => byRole[role] && `${wordFor(byRole[role])}${role === 'objective' ? ' for what the player is after' : role === 'danger' ? ' for danger only' : role === 'light' ? ' for the lights' : ''}`)
    .filter(Boolean);
  const word = (role) => (byRole[role] ? wordFor(byRole[role]) : '');
  const usualColours = led.palette ? `colours: ${drawn.colours}` : colourWords.length ? `colours: ${colourWords.join(', ')}` : '';
  /* A style they picked by hand still says how it is made, without the parts that go against their words. */
  const madeAs = led.style ? drawn.made : !style ? '' : !said ? style.look : byHand('artStyle') || !saysHowMade(said) ? agreesWith(said, style.look) : '';
  const fits = (t) => (said ? agreesWith(said, t) : t);
  const blockParts = [
    said,
    madeAs,
    brief ? drawn.shapes : '',
    traits.length ? fits(traits.filter((x) => !said.toLowerCase().includes(x.toLowerCase())).join(', ')) : '',
    led.light ? drawn.light : ownWay('light') && saysLight(briefText(brief)) ? '' : parts.light && (!said || byHand('light') || !saysLight(said)) ? parts.light.words : '',
    led.fog ? drawn.air : ownWay('fog') ? '' : parts.fog && parts.fog.id !== 'none' ? parts.fog.words : '',
    said ? colourLine(coloursAsked(record), { ground: word('ground'), light: word('light'), objective: word('objective') }, usualColours) : usualColours,
    led.finish ? [drawn.surfaces, drawn.materials].filter(Boolean).join('. ') : ownWay('finish') ? '' : parts.finish && parts.finish.id !== 'clean' && (!said || byHand('finish') || byHand('artStyle')) ? fits(parts.finish.words) : '',
    brief ? touchLine(drawn) : '',
    record.keep ? `always: ${clean(record.keep, 200)}` : ''
  ].filter(Boolean).map((x) => x.replace(/[.\s]+$/, ''));
  const block = blockParts.join('; ');
  const negatives = ['text', 'logos', 'watermarks', 'existing game characters', record.never ? clean(record.never, 200) : ''].filter(Boolean).join(', ');
  const view = parts.view || 'Wide view';
  const place = parts.placePhrase ? ` of a place ${parts.placePhrase}` : '';
  const prompts = {
    world: `${view}${place}. ${block}. Avoid: ${negatives}.`,
    enemy: `A common enemy from this game, three-quarter view on a plain warm-grey background with soft rim light, next to a plain grey mannequin for scale. ${block}. Avoid: ${negatives}.`,
    character: `A character the creator adds to this game (not the player's own Fortnite outfit), three-quarter view on a plain warm-grey background. ${block}. Avoid: ${negatives}.`
  };
  return { sections, block, negatives, prompts };
}

const HUES = [[14, 'red'], [40, 'orange'], [64, 'yellow'], [90, 'lime green'], [160, 'green'], [195, 'teal'], [215, 'sky blue'], [250, 'blue'], [285, 'purple'], [325, 'pink'], [346, 'rose'], [361, 'red']];
/** "#1B2748" as a person would say it: "dark blue". Picture models read words, not codes. */
export function plainColour(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ''));
  if (!m) return 'grey';
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, c = max - min;
  const sat = c === 0 ? 0 : c / (1 - Math.abs(2 * l - 1));
  if (l > 0.95) return 'white';
  if (l < 0.07) return 'black';
  if (sat < 0.1) return l > 0.75 ? 'pale grey' : l < 0.3 ? 'dark grey' : 'grey';
  const hue = ((max === r ? (g - b) / c : max === g ? 2 + (b - r) / c : 4 + (r - g) / c) * 60 + 360) % 360;
  const name = HUES.find(([to]) => hue < to)[1];
  if (name === 'orange' && l < 0.45) return l < 0.25 ? 'dark brown' : 'brown';
  return `${l > 0.8 ? 'pale ' : l < 0.25 ? 'very dark ' : l < 0.4 ? 'dark ' : sat < 0.35 ? 'soft ' : ''}${name}`;
}
