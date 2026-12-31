/**
 * look-words.js - the creator's own words for the look, put first (2026-12-30). In a second group test the words were right and the picture instructions
 * were not: "blown glass" and "antique tin toys" started with "glossy toy plastic", an engraving was said to have flat colours, "black and white with one
 * neon colour" ended in "no colour at all", because Forge's nearest style, light and palette spoke before, or against, what was typed. Now:
 *
 *   lookSaid(record)          their words, without the names of the films, games and artists in them: only the look is borrowed
 *   coloursSaid(words)        the colours they name, and how few they want
 *   agreesWith(words, text)   a line of Forge's without the parts that say something else than their words do
 *   coloursAsked(record)      the same for the whole game: the look they wrote, and where it names none, the place
 *   paletteMisses(...)        colours they named that the chosen set does not have
 *   lightAsked(record)        the light they wrote down, in their own words, and the nearest of Forge's
 *
 * Pure: no DOM, no network.
 */
import { briefOf, promptBrief, touchLine } from './look-brief.js';

const clean = (t, max = 260) => { const s = String(t || '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim(); return s.length <= max ? s : s.slice(0, max).replace(/\s+\S*$/, ''); };
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* "Doré" is "Dore" to somebody with an English keyboard. */
const loose = (name) => [...name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')].map((c) => (/[a-z]/i.test(c) ? `${esc(c)}[\\u0300-\\u036f]?` : /\s|-/.test(c) ? '[\\s-]+' : esc(c))).join('');
/** Words in a title that are a way of making things, not somebody's name: they stay. */
const CRAFT = /\s+(?:design|style|posters?|paintings?|engravings?|prints?|films?|cartoons?|animations?|claymation|art|zines?|photographs?|wallpaper|toys?)$/i;

/** A way of drawing, a people or a time ("Soviet posters", "Memphis design", "1930s cartoons"), not somebody's name or title: it stays. */
const MANNER = /\b(?:memphis|bauhaus|art (?:deco|nouveau)|pop art|ukiyo-?e|impressionis\w+|expressionis\w+|cubis\w+|constructivis\w+|surrealis\w+|baroque|gothic|victorian|edwardian|medieval|soviet|russian|japanese|chinese|korean|french|german|italian|spanish|mexican|polish|persian|indian|egyptian|greek|roman|celtic|nordic|african|american|british|english|old|hollywood|wild west|golden age|\d{2,4}s)\b/i;
/** "Antique tin toys", "Soviet-era matchbox labels": ordinary words, a thing or a way of making it. A title has its capitals, or none of these words. */
const plainWords = (name) => { const rest = name.split(/\s+/).slice(1); return rest.some((x) => /^[a-z]/.test(x) && x.length > 3) && saysHowMade(name.replace(CRAFT, '')) || /\b(?:labels?|stamps?|packaging|postcards?|covers?)\b/.test(name); };
const aManner = (name) => plainWords(name) || MANNER.test(name) && (CRAFT.test(name) || /^(?:\S+\s*){1,2}$/.test(name) || /\d0s\b/.test(name));

export function lookSaid(record) {
  /* "(book, pictures by Gustave Doré)" says which book Forge offered; none of it is the creator's words. */
  const raw = clean(String((record || {}).lookText || '').replace(/\s*\(book, pictures by [^()]*\)/gi, ''), 400);
  if (!raw) return '';
  const brief = (record.lookBrief && record.lookBrief.look === String(record.lookText || '').trim() ? record.lookBrief : null) || {};
  let t = raw.normalize('NFKD');
  const refs = (Array.isArray(record.refs) ? record.refs : []).filter((r) => r && r.name);
  const sure = new Set(refs.filter((r) => ['game', 'film'].includes(r.kind)).map((r) => r.name));
  const names = [...new Set([...(brief.titles || []), ...(brief.about || []).map((x) => x.typed), ...(brief.unknown || []), ...refs.filter((r) => sure.has(r.name) || ['world', 'text'].includes(r.from)).map((r) => r.name)])].filter((n) => sure.has(n) || !aManner(String(n || '')));
  /* Nobody has read the words yet (no AI, or it is not back): a name after "like" or before "paintings" goes as well. */
  for (const m of raw.matchAll(/(?:\b(?:[Ll]ike|[Ss]tyle of|[Bb]y|[Ff]rom|[Ii]nspired by)\s+)((?:[A-Z][\p{L}'.-]+\s?){2,4})|((?:[A-Z][\p{L}'.-]+\s){2,3})(?=(?:paintings?|engravings?|films?|movies?|cartoons?|posters?|humou?r|drawings?|illustrations?|photographs?|books?|style)\b)/gu)) {
    const n = (m[1] || m[2]).trim();
    if (!aManner(n) && !names.includes(n)) names.push(n);
  }
  for (const full of names) {
    const name = String(full || '').replace(CRAFT, '').trim();
    if (name.length < 3) continue;
    const words = name.split(/\s+/);
    for (const n of words.length > 1 && /^[A-Z]/.test(words.at(-1)) && words.at(-1).length > 4 ? [name, words.at(-1)] : [name]) {
      const re = new RegExp(`(?:\\b(?:(?:in|with)\\s+the\\s+(?:style|look|manner)\\s+of|inspired\\s+by|straight\\s+out\\s+of|such\\s+as|a\\s+la|like|from)\\s+)?(?:\\bthe\\s+)?(?<![\\p{L}\\p{N}])${loose(n)}(?:'s)?(?![\\p{L}\\p{N}])`, n === name ? 'giu' : 'gu');
      t = t.replace(re, ' ');
    }
  }
  t = t.normalize('NFC').replace(/\s+/g, ' ').replace(/\b(?:in the style of|inspired by|like)\s*(?=[,.;:]|$)/gi, '').replace(/\s+([,.;:])/g, '$1').replace(/[,;]\s*(?:films?|movies?|cartoons?|books?|paintings?|style|art)\s*(?=[,.;]|$)/gi, '').replace(/(^|[,;:])\s*(?:and|or|but|with)\s*(?=[,.;:]|$)/gi, '$1').replace(/(?:[,;]\s*)+(?=[,.;:])/g, '').replace(/:\s*[,.;:]+/g, ':').replace(/^[\s,.;:-]+|[\s,;:-]+$/g, '').replace(/^(?:(?:but|and|or|with|mixed with|crossed with|like)\s+)+/i, '').trim();
  /* A title and nothing else ("Corpse Bride") leaves no words of theirs. */
  return (t.match(/[\p{L}]{3,}/gu) || []).filter((w) => !/^(?:and|but|the|with|like|look|looks|style|game|film)$/i.test(w)).length > 1 ? clean(t) : '';
}

/** What is left of `words` without the titles a description was made from. */
export const wordsLeft = (words, brief) => lookSaid({ lookText: words, lookBrief: { ...brief, look: String(words || '').trim() } });

/**
 * The look for an AI that writes or invents something: how it is drawn, in words, and never the title. "Trench Crusade" beside a vegetable garden had put gas
 * masks on the gardeners and barbed wire round the beans (2026-12-30): a title brings its world along, and only its look was asked for. Their words as they
 * typed them when nothing they named is known.
 */
export function lookForWriters(record) {
  const b = promptBrief(briefOf(record));
  if (!b) return clean((record || {}).lookText, 400);
  return [b.edited && record.artText && !b.titles.length ? '' : lookSaid(record), ...['made', 'colours', 'light', 'shapes', 'surfaces'].map((k) => b[k]), touchLine(b)].filter(Boolean).map((x) => x.replace(/[.\s]+$/, '')).join('. ').slice(0, 1100);
}

const COLOURS = ['black', 'white', 'grey', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'violet', 'purple', 'pink', 'brown', 'cream', 'gold', 'silver'];
const SAME = { gray: 'grey', turquoise: 'teal', cyan: 'teal', scarlet: 'red', crimson: 'red', golden: 'gold', beige: 'cream', ivory: 'cream', magenta: 'pink', navy: 'blue', lilac: 'purple' };
const COLOUR = new RegExp(`\\b(?:(deep|dark|very dark|pale|light|bright|soft|dull|warm|cold|neon|faded|muted)\\s+)?(${[...COLOURS, ...Object.keys(SAME)].join('|')})s?\\b(?! (?:sea|sails|magic|friday|humou?r|comedy))`, 'gi');
const FEW = /\b(one|a single|only one|two|three|two or three|two to three|two to four|a touch of|a splash of)\s+(?:(?:flat|bright|neon|strong|other|single|bold)\s+)*(colou?rs?|inks?|tones?|black|white|grey|red|orange|yellow|green|teal|blue|violet|purple|pink|brown|cream|gold)\b/i;

/** { named: ['deep red', 'cream'], basic: ['red', 'cream'], few: 'one' | 'two or three' | '' , neon } */
export function coloursSaid(words) {
  const t = String(words || ''), named = [], basic = [], touch = [];
  for (const m of t.matchAll(COLOUR)) {
    if (/\b(?:no|not|without|never|less)\s+(?:\w+\s+)?$/i.test(t.slice(0, m.index))) continue;
    const c = SAME[m[2].toLowerCase()] || m[2].toLowerCase();
    if (!basic.includes(c)) { basic.push(c); (/\b(?:touch|touches|splash|splashes|hint|hints|bit|spot|spots) of (?:\w+ )?$/i.test(t.slice(0, m.index)) ? touch : named).push(`${m[1] ? `${m[1].toLowerCase()} ` : ''}${m[2].toLowerCase()}`); }
  }
  const f = FEW.exec(t);
  return { named, basic, touch, few: f && /colou?r|ink|tone/i.test(f[2]) ? f[1].toLowerCase().replace(/^(?:a single|only one)$/, 'one') : '', neon: /\bneon colou?r/i.test(t) };
}

const GREY = ['black', 'white', 'grey'];
const strong = (said) => said.basic.filter((c) => !GREY.includes(c));
/** The colours of the whole game. One colour in the place is a thing in it ("a red door"); two or more are its colours. */
export function coloursAsked(record) {
  const look = coloursSaid(lookSaid(record));
  if (strong(look).length || look.few) return look;
  const place = coloursSaid((record || {}).worldText);
  if (strong(place).length < 2) return look;
  const all = (k) => [...new Set([...place[k], ...look[k]])];
  return { ...place, named: all('named'), basic: all('basic'), touch: all('touch') };
}
const HUE = { red: '#D0342C', orange: '#EE7B30', yellow: '#F7C93B', green: '#3E8E50', teal: '#1FA8A0', blue: '#2F6FC4', violet: '#7A4FC0', purple: '#7B3FA0', pink: '#F0609E', brown: '#8A5A3B', cream: '#F3E7CF', gold: '#D9A52C', silver: '#B9BEC6', black: '#141316', white: '#FAF8F4', grey: '#7D8086' };
const shader = (said, mix) => {
  const tone = Object.fromEntries([...said.named, ...said.touch].map((x) => { const p = x.split(' '), c = SAME[p.at(-1)] || p.at(-1); return [c, p.slice(0, -1).join(' ')]; }));
  return (c) => { const a = tone[c] || ''; return /deep|dark/.test(a) ? mix(HUE[c], '#101014', 0.38) : /pale|light|soft/.test(a) ? mix(HUE[c], '#FFFFFF', 0.4) : /dull|faded|muted/.test(a) ? mix(HUE[c], HUE.grey, 0.42) : HUE[c]; };
};
/** The strong colour they name first, or '' */
export const colourSaid = (said, mix) => { const c = strong(said).find((x) => x !== 'cream'); return c ? shader(said, mix)(c) : ''; };
/** Their colours as a list of five (dark, main, light, highlight, second), or null when they name fewer than two, or none but black, white and grey. */
export function paletteSaid(said, mix) {
  const hues = strong(said).filter((c) => c !== 'cream');
  if (!hues.length || said.basic.length < 2) return null;
  const shade = shader(said, mix);
  const [a, b, c] = hues, has = (x) => said.basic.includes(x);
  const dark = has('black') ? HUE.black : mix(shade(a), '#0C0C12', 0.8);
  const light = has('cream') ? HUE.cream : has('white') ? HUE.white : b ? mix(shade(b), '#FFFFFF', 0.88) : '#F6F2EC';
  /* One strong colour with black, white or grey: the strong one is for what matters. */
  if (!b) return [dark, has('grey') || !has('cream') ? HUE.grey : mix(HUE.cream, HUE.black, 0.5), light, shade(a)];
  return [dark, shade(a), light, shade(b), ...(c ? [shade(c)] : [])];
}
const NEAR = { violet: ['purple', 'violet', 'blue'], purple: ['purple', 'violet'], cream: ['cream', 'pale yellow', 'pale orange', 'pale brown', 'white'], gold: ['gold', 'yellow', 'orange'], silver: ['silver', 'grey', 'white'], white: ['white', 'pale grey', 'cream'], black: ['black', 'very dark', 'dark grey'], brown: ['brown', 'orange'], pink: ['pink', 'rose'], red: ['red', 'rose'], teal: ['teal', 'sky blue'], grey: ['grey', 'gray'] };
/** Which of the named colours are in none of the set's (`plain`: the set's colours as words). */
export const paletteMisses = (said, plain) => said.basic.filter((c) => !GREY.includes(c) && !plain.some((p) => (NEAR[c] || [c]).some((n) => String(p).toLowerCase().includes(n))));

const STUFF = [['plastic', 'moulding seams', 'visible seams', 'glossy'], ['metal', 'tin', 'steel', 'iron', 'brass'], ['glass'], ['felt', 'wool', 'woollen', 'knitted', 'knit', 'quilt', 'fabric', 'cloth'], ['wood', 'wooden'], ['clay', 'plasticine'], ['ink', 'engraving', 'engravings', 'woodcut', 'pen'], ['watercolour', 'watercolor'], ['paper', 'card', 'cardboard'], ['pixel', 'pixels'], ['photo', 'photos', 'photograph', 'photographs', 'photorealistic', 'photocopy', 'photocopies']];
/* Ink sits on paper, and an ink outline can go round anything drawn or cut. */
const goTogether = (s, theirs) => (s.includes('ink') && theirs.some((x) => x.includes('paper') || x.includes('watercolour'))) || (s.includes('paper') && theirs.some((x) => x.includes('ink') || x.includes('watercolour')));
const has = (t, words) => words.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(t));
/** Do their words say how the picture is made (a material, a kind of drawing)? If not, Forge's nearest style fills that in. */
const MEDIUM = /\b(?:cartoons?|anime|manga|comics?|paint\w*|poster\w*|prints?|printed|illustrat\w*|sketch\w*|drawn|drawings?|cel|low.?poly|voxels?|puppets?|stop.?motion|claymation|collage|cut.?out|realistic|realism|diorama|miniatures?|stained|mosaic|toys?|origami|etching|linocut|embroider\w*|tapestry|animation|animated|blocky|claylike|dolls?|wallpaper|patterns?|designs?|gradients?|geometric|letterpress)\b/i;
export const saysHowMade = (words) => MEDIUM.test(String(words || '')) || STUFF.some((s) => has(String(words || ''), s));
const LIGHT = /\b(?:lights?|lit|lamplight|lamps?|moonlit|moonlight|sun\w*|daylight|nights?|dark\w*|glow\w*|shadows?|dusk|dawn|candle\w*|spotlights?|neon|midday)\b/i;
export const saysLight = (words) => LIGHT.test(String(words || ''));

/* What they call the light, and the nearest of Forge's to build it from. Only words for light itself: a game about lamps is not lit by lamps. */
const LIT = [
  [/\b(?:pitch[- ]?dark(?:ness)?|pitch[- ]black|torch ?light|(?:lit )?by (?:torch|flashlight))\b/i, 'pitch-dark'],
  [/\b(?:candle ?lights?|candlelit|lamp ?light|lamplit|(?:lit |lit only )?by (?:candles?|lamps?|gas ?light|firelight)|fire ?light|(?:lamps|candles) only|only (?:lamps|candles))\b/i, 'lamps-only'],
  [/\b(?:golden hour|(?:evening|low|late|morning) sun(?:light)?|sunset|sunrise|afternoon (?:sun|light))\b/i, 'golden-hour'],
  [/\b(?:dusk|twilight|sundown|nightfall)\b/i, 'dusk'],
  [/\b(?:moon ?light|moonlit|(?:at|by) (?:night|midnight)|night ?time|starlight)\b(?! ?(?:club|market|shift|watch))/i, 'moonlit-night'],
  [/\b(?:overcast|gr[ae]y (?:sky|skies|light))\b/i, 'overcast'],
  [/\bneon (?:lights?|glow|signs?)\b/i, 'neon-night'],
  [/\b(?:day ?light|sun ?light|sunny|sunshine|sunlit|midday|noon|broad day|(?:bright|clear|summer) (?:day|sky|skies))\b/i, 'bright-midday']
];
const ADJ = /(?:\b(?:very|soft|warm|cold|cool|bright|harsh|hard|pale|gentle|dim|low|golden|clear|strong|deep|lonely|dappled|hazy|white|blue|early|late|winter|summer|morning|evening|pools? of|shafts? of)[\s,]+)+$/i;
const NOT_LIT = /\b(?:no|not|without|never|less|any|instead of|rather than)\s+(?:\w+\s+)?$/i;
/** { id, words: "soft daylight" } for the light named first in these words, or null. Dark places by day and by night (both named) are neither. */
export function lightSaid(words) {
  const t = String(words || '').replace(/\s+/g, ' ');
  const found = [];
  for (const [re, id] of LIT) {
    const m = re.exec(t);
    /* "At night there is no sun" is a part of the game, not how it is lit. */
    if (!m || NOT_LIT.test(t.slice(0, m.index)) || (/^at night/i.test(m[0]) && /(?:^|[.!?]\s*)$/.test(t.slice(0, m.index)))) continue;
    const before = ADJ.exec(t.slice(0, m.index));
    found.push({ id, at: m.index, words: `${before ? before[0] : ''}${m[0]}`.trim() });
  }
  found.sort((a, b) => a.at - b.at);
  return found.length ? { id: found[0].id, words: found[0].words } : null;
}
/** The look first, then the place. "It" is told apart from a title: "Neon Nights" is a film. */
export function lightAsked(record) {
  const r = record || {};
  /* Asked for on the finished document (doc-changes.js): the last thing they said. */
  const later = String(((r.over || {}).look || {}).light || '').trim().replace(/[.\s]+$/, '');
  if (later) return { id: (lightSaid(later) || {}).id || null, words: later, later: true };
  return lightSaid(lookSaid(r)) || lightSaid(r.worldText);
}
/** Would lamps be the only light here? Somewhere with no daylight, or their words speak of lamps, candles, darkness or night. Being indoors is not enough: a room has a window. */
export const lampsFit = (words) => /\b(?:lamps?|lanterns?|candles?|lamplight|candlelight|torch\w*|fireplace|hearth|dark\w*|gloom\w*|night\w*|midnight|underground|caves?|caverns?|cellars?|basements?|crypts?|dungeons?|mines?|tombs?|bunkers?|sewers?)\b/i.test(String(words || ''));

/** `text` (a list with commas) without the parts that go against `words`: another material, no colour where they name one, shading where they want none. */
export function agreesWith(words, text) {
  const w = String(words || '');
  if (!w || !text) return text || '';
  const c = coloursSaid(w), coloured = c.basic.some((x) => !GREY.includes(x)) || Boolean(c.few);
  const theirs = STUFF.filter((s) => has(w, s));
  const parts = String(text).split(/,\s*/).filter((p) => {
    if (coloured && /\bno colou?r|greyscale|monochrome\b/i.test(p)) return false;
    if (theirs.length && STUFF.some((s) => has(p, s) && !theirs.includes(s) && !goTogether(s, theirs))) return false;
    if (/\bflat|no shading|no shadows?\b/i.test(w) && /\b(?:3D|depth of field|shading|soft shadows?)\b/i.test(p)) return false;
    if (saysLight(w) && /\b(?:light|sunlight|sun|daylight)\b/i.test(p) && !/\bflat\b/i.test(p)) return false;
    if (c.basic.length && /\b(?:saturated|muted|flat|bold|strong) colou?r\b/i.test(p) && /engrav|ink wash|black/i.test(w) && c.basic.every((x) => GREY.includes(x) || c.few)) return false;
    return true;
  });
  return parts.join(', ');
}

/** The colours, in a line for a picture: theirs first; the chosen set only fills what they left open. `set` is { ground, light, objective } as plain words. */
export function colourLine(said, set, rest) {
  const list = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
  const fill = [...new Set([set.light, set.objective, set.ground].filter((x) => x && !/\b(?:black|white|grey)\b/.test(x)))];
  if (said.few === 'one' && said.basic.every((c) => GREY.includes(c))) return `colours: ${list(said.named.length ? said.named : ['black', 'white'])}, and one other colour only${fill.length ? `, ${said.neon ? 'neon ' : ''}${fill[0].replace(/^(?:accent|neon|(?:very )?(?:dark|pale|soft)) /, '')}` : ''}`;
  if (said.basic.length) return `colours: ${[said.named.length ? `${list(said.named)} above all` : '', said.touch.length ? `${said.named.length ? 'with ' : ''}a touch of ${list(said.touch)}` : ''].filter(Boolean).join(', ')}${said.few ? `, ${said.few} colours and no more` : ''}`;
  if (said.few) return `colours: only ${said.few}${said.few === 'one' ? '' : ', flat'}: ${[...new Set([set.ground, set.light, set.objective].filter(Boolean))].slice(0, 3).join(', ')}`;
  return rest;
}

/**
 * For the pictures the server draws: `own` is what they wrote about the look apart from the titles, `chosen` what they picked by hand. Where their words
 * say how it is made, Forge's nearest style is only a guess and stays out ("blown glass" was drawn as toy plastic). "" when the style may speak.
 */
export function madeInWords(own, chosen = [], names = []) {
  if (chosen.includes('style')) return '';
  const said = lookSaid({ lookText: own, lookBrief: { look: String(own || '').trim(), titles: names } });
  return saysHowMade(said) ? said : '';
}
