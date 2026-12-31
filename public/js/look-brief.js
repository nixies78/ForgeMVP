/**
 * look-brief.js - what a named film, game or artist really looks like, for the page and the document (2026-12-29, the owner, of a game that should look
 * like "Corpse Bride": "the Dark Storybook has sort of taken over too much control, much more than the references provided"). server/look-brief.mjs writes the description; here it is kept with
 * the design (`design.lookBrief`) and asked one question: does it still speak for this answer?
 *
 * It speaks for the art style, the colours, the light, the fog and the finish until the creator picks that one by hand, and only while the words it
 * was made from are still the words for the look. Pure: no DOM, no network.
 *
 * `design.artText` is the creator's own version of it, written on the world page (art-style.js, 2026-12-30). It is theirs: it leads everywhere the
 * description did, and no later look-up touches it.
 */
const TEXTS = ['surfaces', 'made', 'colours', 'light', 'shapes', 'materials', 'detail', 'air', 'avoid', 'label', 'lightLabel'];
/** The answers it settles: the name in the description, and on the design. */
export const BRIEF_FIELDS = { style: 'artStyle', palette: 'palette', light: 'light', fog: 'fog', finish: 'finish' };

const PART_MAX = 420;
const text = (v, max) => (typeof v === 'string' ? v.replace(/[<>]/g, ' ').trim().slice(0, max) : '');
const names = (v) => (Array.isArray(v) ? v : []).map((x) => text(x, 60)).filter(Boolean).slice(0, 6);
const same = (t) => String(t || '').trim();
const touchesOf = (v) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x === 'object').map((x) => ({ from: text(x.from, 60), what: text(x.what, 160) })).filter((x) => x.what).slice(0, 5);

/** `t` without the names: one in it would send a picture service to the title itself. Short ones ("Limbo", "Up") are words too, so only as a name is written. */
export const withoutNames = (t, list, instead = 'this look') => list.filter((n) => n && n.length > 1).sort((a, b) => b.length - a.length)
  .reduce((s, n) => s.replace(new RegExp(`(?<![\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:'s)?(?![\\p{L}])`, n.includes(' ') ? 'giu' : 'gu'), instead), String(t || ''));
/** The description for an image prompt: no name in it, whoever wrote it. */
export function promptBrief(b) {
  if (!b || !b.edited) return b;
  const list = [...b.titles, ...b.unknown, ...(b.about || []).map((x) => x.typed), ...(b.names || [])];
  return { ...b, ...Object.fromEntries(TEXTS.map((k) => [k, withoutNames(b[k], list)])), touches: b.touches.map((x) => ({ ...x, what: withoutNames(x.what, list) })) };
}

/** As it is kept, or null: from the server, a saved game or a link. `look` is the words it was made from. */
export function cleanLookBrief(b, look = null) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
  const out = { look: same(look === null ? text(b.look, 500) : look), titles: names(b.titles), unknown: names(b.unknown) };
  const theirs = b.edited === true && Boolean(b.made);
  if (!out.look || (!out.titles.length && !out.unknown.length && !theirs)) return null;
  if (!out.titles.length && !theirs) return out;
  for (const k of TEXTS) out[k] = text(b[k], PART_MAX);
  out.about = (Array.isArray(b.about) ? b.about : []).filter((x) => x && typeof x === 'object' && text(x.name, 60)).slice(0, 6)
    .map((x) => ({ name: text(x.name, 60), typed: text(x.typed, 60), is: text(x.is, 90), style: text(x.style, 400), ...(x.fixed === true ? { fixed: true } : {}) }));
  out.touches = touchesOf(b.touches);
  out.clash = b.clash === true;
  out.lead = out.clash ? text(b.lead, 60) : '';
  out.ids = nearestIds(b.ids);
  if (theirs) return { ...out, edited: true };
  return out.made && out.colours && out.light && out.shapes ? out : null;
}

/** Forge's nearest answer to each part of a description. */
const nearestIds = (ids) => Object.fromEntries(Object.keys(BRIEF_FIELDS).map((k) => [k, text((ids || {})[k], 40)]).filter(([, v]) => v));
/** The touches as one line, each once: what the picture hears and the page shows. */
export const touchLine = (b) => ((b && b.touches) || []).map((x) => x.what).filter(Boolean).join('; ');
/** All of a description as one text, for reading it over. */
export const briefText = (b) => ['made', 'colours', 'light', 'air', 'shapes', 'surfaces', 'materials', 'detail', 'avoid'].map((k) => (b || {})[k]).concat(touchLine(b)).filter(Boolean).join('. ');

/** The parts somebody can write in their own version; anything else that is stored is dropped. */
const OWN_PARTS = ['made', 'colours', 'light', 'shapes', 'surfaces', 'touches', 'avoid'];
export function cleanArtText(v) {
  if (!v || typeof v !== 'object' || !v.parts || typeof v.parts !== 'object') return null;
  const parts = Object.fromEntries(OWN_PARTS.map((k) => [k, text(v.parts[k], PART_MAX)]));
  const near = nearestIds(v.ids);
  return Object.values(parts).some(Boolean) ? { parts, look: text(v.look, 500), names: names(v.names), ...(Object.keys(near).length ? { ids: near } : {}) } : null;
}
/** Their version over Forge's: the titles and what they are come from the look-up, every word about the look is theirs. */
function theirVersion(b, art) {
  const base = b || { look: art.look, titles: [], unknown: [] };
  const from = (what) => ((base.touches || []).find((x) => x.what === what) || {}).from || '';
  const p = art.parts;
  const same = (k, whole) => p[k] === whole;
  return { ...base, about: base.about || [], ids: art.ids || base.ids || {}, ...p, made: p.made || p.shapes || p.surfaces || p.colours || p.light || p.touches, air: '', materials: '', detail: '', touches: p.touches.split(';').map((x) => x.trim()).filter(Boolean).slice(0, 5).map((what) => ({ from: from(what), what })),
    label: same('made', base.made) && base.label ? base.label : firstWords(p.made), lightLabel: base.light && p.light.startsWith(base.light) && base.lightLabel ? base.lightLabel : firstWords(p.light), clash: Boolean(base.clash), lead: base.lead || '', names: art.names, edited: true };
}
const firstWords = (t) => { const s = String(t || '').split(/[.,;:]/)[0].trim(); return s.length <= 44 ? s : s.slice(0, 44).replace(/\s+\S*$/, ''); };

const looked = (r) => { const b = (r || {}).lookBrief; return b && b.look && b.look === same(r.lookText) ? b : null; };
/** Forge's own description, whatever they made of it. */
export const forgeBrief = (record) => { const b = looked(record); return b && b.made ? b : null; };
const current = (r) => { const b = looked(r), art = (r || {}).artText; return art && art.parts ? theirVersion(b, art) : b; };
/** The description that leads, or null when nothing they named is known. */
export const briefOf = (record) => { const b = current(record); return b && b.made ? b : null; };
/** The names nobody could picture. */
export const unknownLooks = (record) => (current(record) || {}).unknown || [];

/**
 * Picked by the creator themselves? Going on to the document settles every answer nobody gave (acceptReview), and those counted as picked: how Hopper's
 * paintings really look was switched off the moment the document was made. `record.settled` names them (guide/state.js).
 */
export const pickedByHand = (record, field) => Boolean(((record || {}).confirmed || {})[field]) && !((record || {}).settled || []).includes(field) && !tookNearest(record, field);
/**
 * The colours page cannot be passed without a click, and the set it suggests is the nearest one to the description. Taking that one is agreeing with the
 * description, not going against it: their own "pale mint green and coral" became "white, purple for the lights" in the document (2026-12-30).
 * The art style is the same: the one we suggest for their words is the nearest to them.
 */
function tookNearest(record, field) {
  const b = field === 'palette' || field === 'artStyle' ? briefOf(record) : null, id = b && b.ids && b.ids[field === 'palette' ? 'palette' : 'style'];
  return Boolean(id && id === record[field]);
}
/** The look answers picked by hand: those win over the description. */
export const chosenLook = (record) => Object.entries(BRIEF_FIELDS).filter(([, field]) => pickedByHand(record, field)).map(([k]) => k);
/** "Hopper's paintings look", "Corpse Bride looks". */
export const looksVerb = (b) => (b.titles.length > 1 || /\s[a-z]+s$/.test(b.titles[0] || '') ? 'look' : 'looks');
/** Where the look comes from, after "It looks": "the way Corpse Bride looks"; their own version is theirs. */
export function briefSource(b) {
  if (b.edited || !b.titles.length) return 'the way you described it';
  const rest = b.titles.filter((t) => t !== b.lead);
  if (b.clash && b.lead && rest.length) return `the way ${b.lead} looks, with touches of ${briefTitles({ titles: rest })}`;
  return `the way ${briefTitles(b)} ${looksVerb(b)}`;
}

const end = (s) => (s ? s.replace(/([^.!?])$/, '$1.') : '');
const start = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** One answer in the description's words, { label, line }, or null where Forge's own list still speaks. */
export function briefAnswer(record, field) {
  const b = briefOf(record);
  if (!b || pickedByHand(record, field)) return null;
  const line = (...parts) => parts.filter(Boolean).map((p) => end(start(p))).join(' ');
  if (field === 'artStyle') return b.made ? { label: b.label, line: line(b.made) } : null;
  if (field === 'light') return b.light ? { label: b.lightLabel, line: line(b.light) } : null;
  if (field === 'palette') return b.colours ? { label: '', line: line(b.colours) } : null;
  if (field === 'fog') return b.air ? { label: '', line: line(b.air) } : null;
  if (field === 'finish') return b.surfaces || b.materials ? { label: '', line: line(b.surfaces, b.materials) } : null;
  return null;
}
/** The name of an answer before its line, unless the line starts with the same words (their own version has no name of its own). */
export const ledName = (a) => (a.label && !a.line.toLowerCase().startsWith(a.label.toLowerCase()) ? a.label : '');
/** "Corpse Bride and Coraline". For the page and the document only: a name never goes to the picture service. */
export const briefTitles = (b) => (b.titles.length > 1 ? `${b.titles.slice(0, -1).join(', ')} and ${b.titles.at(-1)}` : b.titles[0]);

/**
 * Put it on the design. The nearest of Forge's own answers go along as guesses, so the swatches, the building notes and the buttons under the picture
 * start from the right place; one the creator said in words, or picked, stays.
 */
export function putLookBrief(design, got) {
  const b = cleanLookBrief(got, design.lookText);
  design.lookBrief = b;
  readRefs(design);
  /* Their own version says it differently, so its nearest answers stand. */
  if (b && b.ids && !design.artText) putNearest(design, b.ids);
  return b;
}
/** "trench cursade" among the references is Trench Crusade, for as long as it is read that way. */
export function readRefs(design) {
  const b = looked(design);
  if (!b || !Array.isArray(design.refs)) return;
  const low = (x) => String(x || '').toLowerCase();
  for (const x of b.about || []) if (x.fixed) design.refs = design.refs.map((r) => (r && r.from !== 'you' && low(r.name) === low(x.typed) ? { ...r, name: x.name, typed: x.typed } : r));
  for (const u of b.unknown) design.refs = design.refs.map((r) => (r && r.typed && low(r.typed) === low(u) ? { ...r, name: r.typed } : r));
}
/** The nearest of Forge's own answers to a description, as guesses. */
export function putNearest(design, ids) {
  if (!ids || typeof ids !== 'object') return;
  if (design.artText) design.artText = { ...design.artText, ids: nearestIds({ ...((looked(design) || {}).ids || {}), ...ids }) };
  design.lookHints = { ...(design.lookHints || {}) };
  design.fromDesc = { ...(design.fromDesc || {}) };
  for (const [k, field] of Object.entries(BRIEF_FIELDS)) {
    if (typeof ids[k] !== 'string' || !ids[k] || (design.fromDesc[field] === 'said' && !design.artText)) continue;
    design.lookHints[field] = ids[k];
    design.fromDesc[field] = 'guess';
  }
}
