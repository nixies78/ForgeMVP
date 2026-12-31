/**
 * doc-front.js - what the page sends for the document's written parts (server/gdd-sheet.mjs), and when it has to be asked again (2026-12-29).
 * In a test of 20 games five documents lost all of it for good after one failed call; the asking, the second tries and the last check are in
 * guide/app.js, everything they are made of is here. Pure: no DOM, no network.
 */
import { coloursAsked, lookForWriters } from './look-words.js';
import { plainColour } from './look-direction.js';
import { doesOf } from './enemy-jobs.js';
import { ownFactsText, ownGame } from './own-game.js';
import { ratingLabel } from './age-rating.js';
import { heroOf } from './who-plays.js';

const line = (...parts) => parts.map((x) => String(x || '').trim()).filter(Boolean).join('. ');
const LOGIC = { devices: 'by placing Fortnite devices, with no code', ai: 'an AI assistant writes the Verse code', mcp: 'an AI assistant helps with the Verse code', verse: 'they write Verse code themselves', mix: 'an AI assistant and the creator write the Verse code' };

/** The colours they picked on the colour page, so the text does not name others: "one neon colour" had become neon pink over an orange game. */
export function coloursPicked(record) {
  const own = record.palette === 'own' && (record.confirmed || {}).palette ? String(record.paletteOwn || '').split(',').map((x) => x.trim()) : [];
  if (own.length !== 8 || coloursAsked(record).basic.some((c) => !['black', 'white', 'grey'].includes(c))) return '';
  const [main, second, accent, ground] = own.map(plainColour);
  const list = [...new Set([main, accent, second, ground])];
  return `The game's colours, picked by them: ${list.join(', ')}. Where the text names a colour of the look, it is one of these.`;
}

/** Everything the AI is told, or null when nobody described a game (then the older, short first page is asked for). */
export function sheetAsk(record, dataset) {
  const own = ownGame(record, dataset);
  if (!own) return null;
  const hero = heroOf(record);
  return {
    ownText: ownFactsText(own), name: record.name || '', desc: record.desc || '', playsLike: record.playsLike || '', world: record.worldText || record.settingText || '',
    hero: hero === 'none' ? 'nobody: there is no character on screen' : record.playText || '', cast: record.castText || '', look: [lookForWriters(record).slice(0, 900), coloursPicked(record)].filter(Boolean).join('. '), feel: record.feelText || String(record.tone || '').replace(/-/g, ' '),
    age: record.ageBand ? ratingLabel(record.ageBand) || '' : '', people: (record.people || []).map((p) => line(p.title || p.name, p.text || p.who, p.look)), enemies: (record.enemies || []).map((e) => line(e.name || e.title, e.look || e.text, doesOf(e, own.battles))),
    crowd: (record.crowd || {}).who || '', boss: own.noFoes ? '' : record.foeText || '', build: LOGIC[record.logicBy] || '', devices: Object.keys(dataset.deviceLibrary || {}), romance: record.romance === true, changes: record.changes || [],
    /* Only when there are any: a document written before this page is not written again for nothing. */
    ...((record.ideaHow || []).length ? { idea: record.ideaHow } : {}), ...((record.clicked || []).length ? { clicked: record.clicked } : {})
  };
}

/** What the sheet was written from. The name and anything changed by "Ask for changes" are left out: those are put into the sheet itself. */
export function sheetFrom(record, dataset) {
  const a = sheetAsk(record, dataset);
  if (!a) return null;
  const { name, devices, changes, ...rest } = a;
  /* The words as typed: how Forge words the look for the AI is no change of theirs. Their own art style is. */
  return { ...rest, look: record.lookText || '', ...(record.artText ? { art: record.artText.parts } : {}) };
}

/** A new name in everything the AI wrote with the old one. */
export function renamed(value, from, to) {
  const old = String(from || '').trim(), now = String(to || '').trim();
  if (old.length < 3 || !now || old === now) return value;
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'gu');
  const go = (v) => (typeof v === 'string' ? (v.startsWith('data:') || v.length > 20000 ? v : v.replace(re, () => now)) : Array.isArray(v) ? v.map(go) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, go(x)])) : v);
  return go(value);
}

/** "A game called Scrapball": the name they gave it in their own words, or ''. */
export function nameSaid(...texts) {
  for (const t of texts) {
    const m = /\b(?:game|island|map|it(?:'s| is| will be)?)\s*(?:is\s+)?(?:called|named|titled)\s+(?:["“']([^"”']{2,40})["”']|((?:[A-Z0-9][\p{L}\p{N}'-]*)(?:\s+(?:(?:of|the|and|in|a|to|for)\s+)*[A-Z0-9][\p{L}\p{N}'-]*){0,4}))/u.exec(String(t || ''));
    if (m) return (m[1] || m[2]).trim();
  }
  return '';
}
