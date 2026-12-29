/**
 * gdd-edit.mjs - the chat that edits the design document (POST /api/gdd-edit), 2026-12-08.
 *
 * The page sends the document's editable paragraphs ({ id, label, text }) and one instruction ("make the pitch shorter").
 * The model answers with a short reply and replacement text for the paragraphs it changed. Every change is checked: only ids
 * the page sent, plain text, a sensible length. The page shows each change as before and after, keeps what it replaced, and
 * can undo it. No key, or a reply that cannot be used, changes nothing and says so.
 *
 * The provider is the same switch as the other AI routes (server/genmedia.mjs). Nothing the creator has not written goes in
 * as fact: the prompt says not to invent Epic rules, payouts or numbers.
 */

import { callGenMedia, cleanStr, genmediaConfig, parseJsonReply, clientAddress, createLimiter, readJsonBody, sendJson } from './genmedia.mjs';
import { SUBJECTS, withoutLiving } from './their-words.mjs';

export const GDD_EDIT_PATH = '/api/gdd-edit';
const MAX_FIELDS = 24;
const MAX_TEXT = 1200;

export function buildPrompt({ name, fields, instruction, history }) {
  return withoutLiving([
    'You edit a game design document for a Fortnite (UEFN) island, for the person who wrote it. Do exactly what they ask, in plain, concrete, friendly prose.',
    'Change only the paragraphs the request needs. Keep everything else as it is. Keep the creator\'s facts; do not invent features, numbers, device names, payouts or Epic rules. If the request cannot be done with these paragraphs, say so in the reply and change nothing.',
    SUBJECTS,
    `Game: ${cleanStr(name, 80) || 'Untitled game'}`,
    '',
    'PARAGRAPHS (id, label, current text):',
    ...fields.map((f) => `[${f.id}] ${f.label}: ${f.text}`),
    '',
    history.length ? `RECENT CHAT:\n${history.map((m) => `${m.role === 'you' ? 'Creator' : 'Editor'}: ${m.text}`).join('\n')}\n` : '',
    `REQUEST: ${cleanStr(instruction, 600)}`,
    '',
    'Reply with ONE JSON object only, no markdown, with exactly these keys:',
    '"reply": one or two plain sentences saying what you changed, or why you changed nothing;',
    '"changes": an array of { "id": the paragraph id exactly as given, "text": the full new text of that paragraph }. Empty array when nothing changes.'
  ].filter((x) => x !== '').join('\n'));
}

export function checkReply(obj, fields) {
  const ids = new Set(fields.map((f) => f.id));
  const seen = new Set();
  const changes = (Array.isArray(obj && obj.changes) ? obj.changes : [])
    .filter((c) => c && typeof c.id === 'string' && ids.has(c.id) && !seen.has(c.id) && seen.add(c.id) && typeof c.text === 'string' && c.text.trim())
    .map((c) => ({ id: c.id, text: cleanStr(c.text, MAX_TEXT) }))
    .filter((c) => c.text);
  return { reply: cleanStr(obj && obj.reply, 400), changes };
}

export function cleanFields(list) {
  return (Array.isArray(list) ? list : []).slice(0, MAX_FIELDS)
    .filter((f) => f && typeof f.id === 'string' && /^[a-z0-9_]{1,40}$/i.test(f.id) && typeof f.text === 'string')
    .map((f) => ({ id: f.id, label: cleanStr(f.label, 60) || f.id, text: cleanStr(f.text, MAX_TEXT) }));
}

export function createGddEdit({ env = process.env, fetchImpl = fetch, pollMs = 700 } = {}) {
  return async function edit(body) {
    const cfg = genmediaConfig(env, 'fast');
    const instruction = cleanStr(body && body.instruction, 600);
    if (!instruction) return { ok: false, error: 'Say what you would like changed.' };
    if (!cfg.ready) return { ok: false, error: `The AI helper is not switched on for this copy of Forge (${String(cfg.why).replace(/\.$/, '')}). You can still change any paragraph with its Edit button.` };
    const fields = cleanFields(body.fields);
    if (!fields.length) return { ok: false, error: 'There is nothing to edit yet.' };
    const history = (Array.isArray(body.history) ? body.history : []).slice(-6).filter((m) => m && typeof m.text === 'string').map((m) => ({ role: m.role === 'you' ? 'you' : 'ai', text: cleanStr(m.text, 300) }));
    const prompt = buildPrompt({ name: body.name, fields, instruction, history });
    let why = '';
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const raw = await callGenMedia({ model: cfg.model, prompt: attempt ? `${prompt}\n\nIMPORTANT: reply with the JSON object only, starting with { and ending with }.` : prompt, env, fetchImpl, pollMs, maxTokens: 3000, temperature: 0.4, timeoutMs: 60000, application: 'ForgeMVP design document chat' });
        const out = checkReply(parseJsonReply(raw), fields);
        if (!out.reply && !out.changes.length) throw new Error('the AI reply had nothing in it');
        return { ok: true, provider: cfg.provider, model: cfg.model, ...out };
      } catch (e) {
        why = cleanStr(e && e.message, 120);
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
    const { body, error, status } = await readJsonBody(req, 64 * 1024);
    if (error) return sendJson(res, status, { ok: false, error });
    try {
      return sendJson(res, 200, await edit(body || {}));
    } catch (e) {
      console.error('[gdd-edit]', e && e.message ? e.message : e);
      return sendJson(res, 200, { ok: false, error: 'The AI call did not work. Nothing was changed.' });
    }
  };
}
