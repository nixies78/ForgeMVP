/**
 * problem-sort.mjs - the three answers for each problem (2026-12-30): what broke, why it took so long, where the fix goes. Pure functions.
 *
 * The names live in public/problem-lists.json, which is also served at /problem-lists.json so other reporters can use the same ones.
 * Who said it is kept with every answer: a person beats the builder, and the builder beats the AI that reads old problems. Nothing is guessed from words
 * in the text: an answer nobody gave is "Not sorted yet".
 */
import fs from 'node:fs';

export const LISTS = JSON.parse(fs.readFileSync(new URL('../public/problem-lists.json', import.meta.url), 'utf8'));
export const KINDS = ['problem', 'auto', 'follow-up', 'measurement'];
export const UNSORTED = 'unsorted';
const BROKE = new Map(LISTS.what_broke.map((g) => [g.id, g]));
const GROUP_OF = new Map(LISTS.what_broke.flatMap((g) => g.details.map((d) => [d.id, g.id])));
const SLOW = new Set(LISTS.why_slow.map((x) => x.id)), WHERE = new Set(LISTS.fix_where.map((x) => x.id));
export const BROKE_IDS = [...BROKE.keys()], DETAIL_IDS = [...GROUP_OF.keys()], SLOW_IDS = [...SLOW], WHERE_IDS = [...WHERE];
const titles = new Map([...LISTS.what_broke.flatMap((g) => [[g.id, g.title], ...g.details.map((d) => [d.id, d.title])]), ...LISTS.why_slow.map((x) => [x.id, x.title]), ...LISTS.fix_where.map((x) => [x.id, x.title])]);
export const titleOf = (id) => titles.get(id) || null;

const word = (v) => (v === undefined || v === null || v === '' ? null : String(v).toLowerCase().trim().replace(/[\s_]+/g, '-').slice(0, 40));
const mins = (v) => { const n = Number(v); return v === undefined || v === null || v === '' || !Number.isFinite(n) || n < 0 ? null : Math.min(n, 100000); };

/**
 * Answers as somebody sent them, checked against the lists: { row, ignored }. An unknown name is left out and named in `ignored`, never an error, so a
 * report is never lost over it. A detail brings its own group; a detail from another group is dropped.
 */
export function cleanAnswers(a = {}, { person = false } = {}) {
  const ignored = [], row = { kind: null, broke: null, detail: null, slow: null, fix_where: null, minutes_finding: mins(a.minutes_finding), minutes_fixing: mins(a.minutes_fixing) };
  const take = (key, ok) => { const v = word(a[key]); if (!v) return null; if (v === UNSORTED) return person ? UNSORTED : null; if (ok(v)) return v; if (!['unsure', 'not-sure', 'none', 'unknown', 'other'].includes(v)) ignored.push(key); return null; };
  row.broke = take('what_broke', (v) => BROKE.has(v));
  const detail = take('what_detail', (v) => GROUP_OF.has(v));
  if (detail && detail !== UNSORTED) { if (!row.broke) row.broke = GROUP_OF.get(detail); if (GROUP_OF.get(detail) === row.broke) row.detail = detail; else ignored.push('what_detail'); }
  row.slow = take('why_slow', (v) => SLOW.has(v));
  row.fix_where = take('fix_where', (v) => WHERE.has(v));
  const kind = word(a.kind); if (kind) { if (KINDS.includes(kind)) row.kind = kind; else ignored.push('kind'); }
  return { row, ignored };
}
export const hasAnswer = (row) => ['kind', 'broke', 'slow', 'fix_where', 'minutes_finding', 'minutes_fixing'].some((k) => row[k] !== null);

/** What sort of entry it is, from the entry itself: only a problem goes in the main counts. */
export function plainKind(p) {
  const cause = String(p.cause || '');
  if (/follow-up/i.test(cause)) return 'follow-up';
  if (/\(recorded automatically\)/i.test(cause) && p.minutes_lost == null) return 'auto';
  if (/^\s*measure(ment)?s?\s*\.?\s*$/i.test(cause)) return 'measurement';
  return 'problem';
}
/** ForgeBench puts its own type in front of the text. The ones that say clearly what broke become the builder's answer. */
export function typeInText(p) {
  const m = /^\[([A-Za-z' ]{3,40})\]/.exec(String(p.error || '')), t = m && LISTS.forgebench_types[m[1].toLowerCase()];
  return t && typeof t === 'object' ? { broke: t.what_broke, detail: t.detail || null } : null;
}

const newest = (rows, by) => rows.filter((r) => r.sorted_by === by).reduce((a, b) => (!a || new Date(b.at) >= new Date(a.at) ? b : a), null);
const num = (v) => (v === null || v === undefined ? null : Number(v));
/**
 * The answers that count for one problem, from everything said about it: { kind, broke, detail, slow, where, finding, fixing, by: { kind, broke, slow, where }, read }.
 * `by` says who gave each answer. A person may also say that something can't be sorted; that stays too. `read`: an AI has read it.
 */
export function answersFor(p, sorts = []) {
  const person = newest(sorts, 'person'), ai = newest(sorts, 'ai'), said = newest(sorts, 'builder'), typed = typeInText(p);
  const builder = said || typed ? { ...(said || {}), ...(!(said && said.broke) && typed ? typed : {}) } : null;
  const order = [['person', person], ['builder', builder], ['ai', ai]], by = {}, out = {};
  const pick = (key, name) => { for (const [who, r] of order) if (r && r[key]) { by[name] = who; return r[key]; } return null; };
  const broke = pick('broke', 'broke'), from = by.broke && order.find(([w]) => w === by.broke)[1];
  out.broke = broke === UNSORTED || !BROKE.has(broke) ? null : broke;
  out.detail = out.broke && from.detail && GROUP_OF.get(from.detail) === out.broke ? from.detail : null;
  const slow = pick('slow', 'slow'), where = pick('fix_where', 'where');
  out.slow = SLOW.has(slow) ? slow : null; out.where = WHERE.has(where) ? where : null;
  /* Follow-ups and automatic entries are known from the entry itself; whether something is a measurement may need a reader. */
  const plain = plainKind(p);
  out.kind = person && person.kind ? person.kind : plain !== 'problem' ? plain : (ai && ai.kind === 'measurement') || (said && said.kind === 'measurement') ? 'measurement' : 'problem';
  by.kind = person && person.kind ? 'person' : 'entry';
  const time = (k) => { for (const [, r] of order) if (r && r[k] !== null && r[k] !== undefined) return num(r[k]); return null; };
  return { ...out, finding: time('minutes_finding'), fixing: time('minutes_fixing'), by, read: Boolean(ai) };
}

/** Automatic tool errors that are the same error: the tool, and its message with paths, numbers and names taken out. */
export function autoGroup(p) {
  const text = String(p.error || '').replace(/\s+/g, ' ').trim(), m = /^Tool (\S+) failed: (.*)$/i.exec(text);
  const tool = m ? m[1].split('__').pop() : null, said = (m ? m[2] : text).replace(/^\{"?(?:error|message)"?:\s*/i, '');
  const plain = said.replace(/\\[nrt"]/g, ' ').replace(/[A-Za-z]:[\\/][^\s"']+|\/[\w.-]+\/[^\s"']+/g, '...').replace(/\b[0-9a-f]{8,}\b/gi, '...').replace(/\d+(\.\d+)?/g, '#').replace(/\s+/g, ' ').trim();
  return { id: `${tool || ''}|${plain.slice(0, 60).toLowerCase()}`, tool, title: said.length > 160 ? `${said.slice(0, 157)}...` : said };
}
