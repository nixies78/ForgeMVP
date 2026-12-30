/**
 * art-style.js - "Your art style" on the world page (2026-12-30, the owner: "we probably need to see this step", "so that the human can edit it"): the
 * description every picture and the document are made from, as a few short lines somebody can read and change.
 *
 * What is shown is what is used. A light, a finish or a style picked by hand stands in its line, as it does in the pictures. Changed lines are the
 * creator's own words: they are kept in `design.artText`, lead from then on, and no later look-up touches them. Pure: no DOM, no network.
 */
import { BRIEF_FIELDS, briefOf, cleanArtText, forgeBrief, pickedByHand, touchLine } from './look-brief.js';
import { lookEntry } from './design-looks.js';

/** The lines, in the order they stand, and the answer below each one speaks for. */
const LINES = [['made', 'How it\'s made', ['artStyle']], ['colours', 'Colours', ['palette']], ['light', 'Light', ['light', 'fog']], ['shapes', 'Shapes', []], ['surfaces', 'Surfaces', ['finish']], ['touches', 'Touches', []], ['avoid', 'Never', []]];
export const MAX_ART = 1800;

const dot = (s) => (s ? `${s.charAt(0).toUpperCase()}${s.slice(1)}`.replace(/[\s.]+$/, '') : '');
const join = (...parts) => parts.filter(Boolean).map(dot).join('. ');

/** What the pictures hear, a line for each part: [{ key, label, text, picked }]. `own` is the text without the answers picked by hand. */
export function artRows(record, lib) {
  const b = briefOf(record);
  if (!b) return [];
  const has = (f) => pickedByHand(record, f);
  const say = (f) => { const e = has(f) ? lookEntry(lib, f, record[f]) : null; return e ? join(e.label, e.line) : ''; };
  const anyPick = Object.values(BRIEF_FIELDS).some(has);
  const air = has('fog') || has('finish') ? '' : b.air;
  const text = {
    made: say('artStyle') || b.made,
    colours: (record.palette === 'own' && has('palette') ? 'Your own colours' : say('palette')) || b.colours,
    light: join(say('light') || b.light, say('fog') || air),
    shapes: b.shapes,
    surfaces: join(...(has('artStyle') ? [] : [b.surfaces, b.materials]), b.detail, say('finish')),
    touches: touchLine(b),
    avoid: anyPick ? '' : b.avoid
  };
  const own = { made: b.made, colours: b.colours, light: join(b.light, b.air), shapes: b.shapes, surfaces: join(b.surfaces, b.materials, b.detail), touches: touchLine(b), avoid: b.avoid };
  return LINES.map(([key, label, fields]) => ({ key, label, text: dot(text[key]), own: dot(own[key]), picked: fields.some(has) }));
}
/** The lines as one text to change: "Light: cold blue moonlight". */
export const artLines = (rows) => rows.filter((r) => r.text).map((r) => `${r.label}: ${r.text}`).join('\n');

const LABEL = new RegExp(`^\\s*(${LINES.map(([, l]) => l.replace('\'', '[\'’]')).join('|')}|Made)\\s*:\\s*`, 'i');
const keyOf = (label) => { const l = label.toLowerCase().replace('’', '\''); return l === 'made' ? 'made' : LINES.find(([, x]) => x.toLowerCase() === l)[0]; };
/** A changed text back into its parts. A line without a name belongs to the one above it; words with no names at all say how it is made. */
export function readArt(text) {
  const parts = {};
  let at = 'made';
  for (const line of String(text || '').slice(0, MAX_ART).split(/\n/)) {
    const m = LABEL.exec(line);
    if (m) at = keyOf(m[1]);
    const said = (m ? line.slice(m[0].length) : line).replace(/\s+/g, ' ').trim();
    if (said) parts[at] = parts[at] ? `${parts[at]}. ${said}`.replace('..', '.') : said;
  }
  return Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v.replace(/[\s.]+$/, '')]));
}

/**
 * Keep what they wrote. Only the lines they changed take back an answer picked by hand; a pick in a line they left alone still stands. Returns false when
 * nothing was changed, or nothing is left.
 */
export function putArtText(design, record, lib, text) {
  const rows = artRows(record, lib);
  const said = readArt(text);
  const changed = LINES.map(([key]) => key).filter((key) => (said[key] || '') !== ((rows.find((r) => r.key === key) || {}).text || ''));
  if (!changed.length || !Object.values(said).some(Boolean)) return false;
  const parts = Object.fromEntries(LINES.map(([key]) => { const r = rows.find((x) => x.key === key); return [key, changed.includes(key) || !r ? said[key] || '' : r.own]; }));
  const art = cleanArtText({ parts, look: String(design.lookText || '').trim() });
  if (!art) return false;
  design.artText = art;
  for (const [key, , fields] of LINES) if (changed.includes(key)) for (const f of fields) if (pickedByHand(record, f)) design.confirmed = { ...design.confirmed, [f]: false };
  return true;
}

/** Did they write it for other words than the ones in the box now? It still stands; Forge's own version is a click away. */
export const artIsOlder = (record) => Boolean(record.artText && record.lookBrief && record.artText.look !== String(record.lookText || '').trim());
export const canGoBack = (record) => Boolean(record.artText && forgeBrief(record));
