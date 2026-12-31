/**
 * gdd-edit.mjs - the chat that edits the design document (POST /api/gdd-edit), 2026-12-08.
 *
 * The page sends everything in the document that can be changed as items ({ id, label, text }: the name, the rules, the people, their own
 * words, public/js/doc-changes.js) and one instruction ("make it for two players"). The model answers with the items to change, what to add
 * or rename, and what it could not do. Only ids the page sent come back. What is said to the creator is not the model's: the page makes the
 * changes, builds the document again and reads whether they are there (2026-12-29; before, it said "done" when nothing had changed).
 *
 * The provider is the same switch as the other AI routes (server/genmedia.mjs). Nothing the creator has not written goes in
 * as fact: the prompt says not to invent Epic rules, payouts or numbers.
 */

import { callGenMedia, cleanStr, genmediaConfig, parseJsonReply, clientAddress, createLimiter, readJsonBody, sendJson } from './genmedia.mjs';
import { CHECK_MODEL } from './gdd-sheet.mjs';
import { SUBJECTS, withoutLiving } from './their-words.mjs';

export const GDD_EDIT_PATH = '/api/gdd-edit';
const MAX_FIELDS = 150;
const MAX_TEXT = 1200;

export function buildPrompt({ name, fields, instruction, history, lists = [] }) {
  return withoutLiving([
    'You change a game design document for the person whose game it is. The document is made of the numbered items below; changing an item changes the real document.',
    'Do exactly what they ask, all of it, in plain, concrete, friendly words. Change EVERY item that has to change for the request to be true everywhere: asked for shorter matches, change the length and every other item that gives the old one; asked for another place, change where it is set and every item that describes the old place. Leave all other items out of your answer.',
    'A request to change one sentence into another is about the FACT in it: every other item that still gives the old fact is changed too. "One vicar" instead of "wardens and clergy" is one vicar in every rule, level, system and goal, and the wardens that are listed as enemies are taken out.',
    'Before you answer, go through all the items once more and look for the old fact in other words. A title stays a title of a few words: a sentence goes in the line after it. A rule, person or part that is there already is changed under its own id, never added a second time.',
    'Something new is said ONCE, in the item it belongs to (a new rule in the rules), worked into it: a number, a meter or a win that no longer fits is changed with it. Never put the same sentence at the end of several items.',
    'Give an item\'s whole new text, and only its text: never its label or a heading in front of it. Where an item is written "title | line", keep that shape. To take an item out, give "" as its text.',
    'The items "Their own words" are changed only where the request makes them untrue (another place, another number of players), and then only those few words. The name is changed only when they ask for another name. Change nothing the request is not about. Do not invent payouts or Epic rules.',
    'The light and the style of the menus have an item each: change those when the request is about them. You cannot change pictures, colours, fonts, chapters or the order of the document. Whatever part of the request you cannot do goes in "couldnt", in plain words. Never say that something is done that is not in your answer.',
    SUBJECTS,
    `Game: ${cleanStr(name, 80) || '(no name yet)'}`,
    '',
    'ITEMS, one JSON object a line',
    ...fields.map((f) => JSON.stringify({ id: f.id, what: f.label, text: f.text })),
    '',
    history.length ? `RECENT CHAT:\n${history.map((m) => `${m.role === 'you' ? 'Creator' : 'Editor'}: ${m.text}`).join('\n')}\n` : '',
    `REQUEST: ${cleanStr(instruction, 600)}`,
    '',
    'Reply with ONE JSON object only, no markdown, with exactly these keys:',
    '"changes": an array of {"id": the item\'s id exactly as given, "text": its full new text, or "" to take it out};',
    lists.length ? `"add": an array of new items {"list": one of ${lists.join(' ')}, "title": its short name, "line": what it says}, only when the request needs one that is not there;` : '',
    lists.length ? '"rename": an array of {"from","to"}: a person, place or thing that gets another name everywhere (not the game: that is the item "name");' : '',
    '"parts": the request split into each separate thing it asks for, also what it says must NOT be there, an array of {"ask": that one thing in at most 14 of their own words, "done": true only when your answer makes it true in the whole document, else false};',
    '"couldnt": what you could not do and why, one plain sentence, or "" when all of it is done.'
  ].filter((x) => x !== '').join('\n'));
}

/** The same new sentence in three or more items ("The monster learns to say its own feelings out loud." stood in twenty) stays in one: a rule before anything else. */
export function saidOnce(changes, fields) {
  const was = new Map(fields.map((f) => [f.id, f.text])), split = (t) => t.match(/[^.!?|]+[.!?]*\s*|\|\s*/g) || [], key = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const where = new Map();
  for (const c of changes) for (const k of new Set(split(c.text).map(key))) if (k.split(' ').length > 3 && !key(was.get(c.id) || '').includes(k)) where.set(k, [...(where.get(k) || []), c.id]);
  const keep = new Map([...where].filter(([, ids]) => ids.length > 2).map(([k, ids]) => [k, ids.find((id) => id.startsWith('s:rules')) || ids[0]]));
  if (!keep.size) return changes;
  return changes.map((c) => ({ ...c, text: c.text && split(c.text).filter((x) => !keep.has(key(x)) || keep.get(key(x)) === c.id || key(was.get(c.id) || '').includes(key(x))).join('').trim() }))
    .filter((c, i) => c.text ? c.text !== was.get(c.id) : !changes[i].text);
}
const askedParts = (list) => (Array.isArray(list) ? list : []).map((p) => ({ ask: cleanStr(p && p.ask, 140), done: Boolean(p && p.done === true) })).filter((p) => p.ask).slice(0, 8);

/**
 * Read the changed document once more for each thing they asked for (2026-12-30: "happily alone" and "nothing explicit" were left out of a request with five
 * things in it, and the chat said "Changed" about the other three). Another read, because the one that made the changes always thinks it did them all.
 */
export function buildPartsPrompt({ parts, lines, was = [] }) {
  return withoutLiving([
    'Below is a finished game design document, one numbered line each, and a list of things its owner asked to have changed in it. For each thing, say whether the document is now the way they asked.',
    '"yes" only when a line says it plainly, or, for something that should not be there, when no line has it any more. Give the number of the line that shows it. "no" when it is missing, only partly there, or another line still says the opposite; then say in at most 14 plain words what is missing.',
    'Something about pictures, colours, fonts or the order of chapters cannot be seen here: "no".',
    SUBJECTS,
    '', 'WHAT THEY ASKED FOR', ...parts.map((p, i) => `${i + 1}. ${p}`),
    ...(was.length ? ['', 'WHAT WAS CHANGED FOR IT, before and after', ...was.map((x) => JSON.stringify(x)), '', 'Then go through the document once more for the OLD facts these changes replaced: a line that still has the people, the number, the place, the light or the rule that is not true any more, also in other words. Not a line that is right now, and not one that only speaks of the same subject.'] : []),
    '', 'THE DOCUMENT', ...lines.map((l, i) => `[${i + 1}] ${l}`),
    '', `Reply with ONE JSON object only: {"parts": an array of exactly ${parts.length} {"n": its number, "there": "yes" or "no", "line": the line's number or 0, "missing": what is missing, or ""}${was.length ? ', "old": the numbers of the lines that still give an old fact, or []' : ''}}.`
  ].join('\n'));
}

/** What the read says, one for each thing asked. One it left out is not known (null), and nothing is claimed about it. */
export function checkParts(obj, parts, count) {
  const by = new Map((Array.isArray(obj && obj.parts) ? obj.parts : []).filter((p) => p && Number.isInteger(p.n)).map((p) => [p.n, p]));
  return parts.map((ask, i) => {
    const p = by.get(i + 1);
    const there = !p || !['yes', 'no'].includes(p.there) ? null : p.there === 'yes' && Number(p.line || 0) <= count;
    return { ask, there, missing: there === false ? cleanStr(p.missing, 140) : '' };
  });
}

/** The lines that still give the old fact, as they stand in the document. */
export const oldLines = (obj, lines) => [...new Set(Array.isArray(obj && obj.old) ? obj.old : [])].filter((n) => Number.isInteger(n) && lines[n - 1]).slice(0, 20).map((n) => lines[n - 1]);

export function checkReply(obj, fields, lists = []) {
  const ids = new Set(fields.map((f) => f.id));
  const seen = new Set();
  const changes = saidOnce((Array.isArray(obj && obj.changes) ? obj.changes : [])
    .filter((c) => c && typeof c.id === 'string' && ids.has(c.id) && !seen.has(c.id) && seen.add(c.id) && typeof c.text === 'string')
    .map((c) => ({ id: c.id, text: cleanStr(c.text, MAX_TEXT) })), fields);
  const add = lists.length ? (Array.isArray(obj && obj.add) ? obj.add : []).filter((a) => a && lists.includes(a.list)).map((a) => ({ list: a.list, title: cleanStr(a.title, 80), line: cleanStr(a.line, 500) })).filter((a) => a.title || a.line).slice(0, 8) : [];
  const rename = lists.length ? (Array.isArray(obj && obj.rename) ? obj.rename : []).map((r) => ({ from: cleanStr(r && r.from, 60), to: cleanStr(r && r.to, 60) })).filter((r) => r.from.length > 2 && r.to).slice(0, 6) : [];
  return { couldnt: cleanStr(obj && obj.couldnt, 300), changes, add, rename, parts: askedParts(obj && obj.parts) };
}

export function cleanFields(list) {
  return (Array.isArray(list) ? list : []).slice(0, MAX_FIELDS)
    .filter((f) => f && typeof f.id === 'string' && /^[a-z0-9_:.-]{1,60}$/i.test(f.id) && typeof f.text === 'string')
    .map((f) => ({ id: f.id, label: cleanStr(f.label, 60) || f.id, text: cleanStr(f.text, MAX_TEXT) }));
}

export function createGddEdit({ env = process.env, fetchImpl = fetch, pollMs = 700 } = {}) {
  return async function edit(body) {
    const cfg = genmediaConfig(env, 'fast');
    const instruction = cleanStr(body && body.instruction, 600);
    if (!instruction) return { ok: false, error: 'Say what you would like changed.' };
    if (!cfg.ready) return { ok: false, error: `The AI helper is not switched on for this copy of Forge (${String(cfg.why).replace(/\.$/, '')}). You can still change any paragraph with its Edit button.` };
    const careful = cfg.provider === 'genmedia' && !env.FORGE_AI_MODEL ? CHECK_MODEL : cfg.model;
    if (Array.isArray(body.verify)) {
      const parts = body.verify.map((p) => cleanStr(p, 140)).filter(Boolean).slice(0, 8), lines = (Array.isArray(body.lines) ? body.lines : []).map((l) => cleanStr(l, 700)).filter(Boolean).slice(0, 200);
      const was = (Array.isArray(body.was) ? body.was : []).filter((x) => x && typeof x === 'object').map((x) => ({ before: cleanStr(x.before, 300), after: cleanStr(x.after, 300) })).filter((x) => x.before).slice(0, 12);
      if (!parts.length || !lines.length) return { ok: false, error: 'There is nothing to read.' };
      try {
        const said = parseJsonReply(await callGenMedia({ model: careful, prompt: buildPartsPrompt({ parts, lines, was }), env, fetchImpl, pollMs, maxTokens: 1500, temperature: 0, timeoutMs: 45000, reasoning: 'off', application: 'ForgeMVP design document chat' }));
        return { ok: true, parts: checkParts(said, parts, lines.length), old: was.length ? oldLines(said, lines) : [] };
      } catch (e) { return { ok: false, error: cleanStr(e && e.message, 120) }; }
    }
    const fields = cleanFields(body.fields);
    if (!fields.length) return { ok: false, error: 'There is nothing to edit yet.' };
    const history = (Array.isArray(body.history) ? body.history : []).slice(-6).filter((m) => m && typeof m.text === 'string').map((m) => ({ role: m.role === 'you' ? 'you' : 'ai', text: cleanStr(m.text, 300) }));
    const lists = (Array.isArray(body.lists) ? body.lists : []).filter((l) => typeof l === 'string' && /^[a-zA-Z]{2,20}$/.test(l)).slice(0, 12);
    const prompt = buildPrompt({ name: body.name, fields, instruction, history, lists });
    /* The quick model changes things nobody asked about ("call it Buoy Brawl" made it one against one), so the careful one does this. */
    let why = '';
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const raw = await callGenMedia({ model: attempt ? cfg.model : careful, prompt: attempt ? `${prompt}\n\nIMPORTANT: reply with the JSON object only, starting with { and ending with }.` : prompt, env, fetchImpl, pollMs, maxTokens: 8000, temperature: 0.2, /* The careful model takes about 50 seconds for a full document. Cut off at 60 the quick one stepped in, and put the same words into ten lines. */ timeoutMs: attempt ? 60000 : 150000, reasoning: 'off', application: 'ForgeMVP design document chat' });
        const out = checkReply(parseJsonReply(raw), fields, lists);
        if (!out.couldnt && !out.changes.length && !out.add.length && !out.rename.length) throw new Error('the AI reply had nothing in it');
        return { ok: true, provider: cfg.provider, model: cfg.model, ...out };
      } catch (e) {
        why = cleanStr(e && e.message, 120);
        console.error('[gdd-edit]', attempt ? 'second try:' : 'first try:', why);
      }
    }
    return { ok: false, error: `The AI did not give a usable answer (${why}). Nothing was changed; try asking again.` };
  };
}

export function createGddEditHandler(options = {}) {
  const edit = options.edit || createGddEdit(options);
  const limiter = options.limiter || createLimiter({ perMinute: 20 });
  return async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Use POST.' });
    const address = clientAddress(req);
    if (!limiter(address)) return sendJson(res, 429, { ok: false, error: 'Too many AI calls this minute. Wait a moment.' });
    const { body, error, status } = await readJsonBody(req, 160 * 1024);
    if (error) return sendJson(res, status, { ok: false, error });
    try {
      return sendJson(res, 200, await edit(body || {}));
    } catch (e) {
      console.error('[gdd-edit]', e && e.message ? e.message : e);
      return sendJson(res, 200, { ok: false, error: 'The AI call did not work. Nothing was changed.' });
    }
  };
}
