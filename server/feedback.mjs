/**
 * feedback.mjs - the team's feedback list: what was asked for, on which page, by whom, and where it got to.
 *
 * Anyone using Forge can send a note from the pop-out on every page (public/js/feedback-widget.js). Each
 * note carries enough about the page - its address, the screen it was on, the element pointed at and every
 * image on view, by file path - that whoever fixes it never needs a screenshot. A note goes either to the
 * review queue ("for review" ticked), where a designer rewrites, approves or rejects it on the review page
 * (public/feedback.html), or straight onto the to-do list. Claude works the to-do list with
 * `node tools/feedback.mjs` and ticks items off as fixed.
 *
 * Statuses:  review -> todo -> fixed     review -> rejected     (fixed or rejected can be reopened to todo)
 *
 * Who may do what (the owner's choice): anyone may add a note; reading the list and changing anything on it
 * needs the team code (FEEDBACK_TEAM_CODE, a secret on Cloud Run; .local/feedback.code locally).
 *
 * Where the list lives: one JSON object in a Cloud Storage bucket (FEEDBACK_BUCKET), written with a
 * generation precondition so two writers can never overwrite each other. A copy of Forge running anywhere
 * else (the local one) forwards every feedback request to the live site (FEEDBACK_UPSTREAM), so there is
 * one list for everyone. Tests use the in-memory store.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { clientAddress } from './genmedia.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const FEEDBACK_PATH = '/api/feedback';
export const DEFAULT_UPSTREAM = 'https://forgemvp-809636313428.us-central1.run.app';
export const STATUSES = ['review', 'todo', 'fixed', 'rejected'];
const OBJECT = 'feedback.json';
const LIMITS = { bodyBytes: 96 * 1024, text: 4000, field: 300, url: 2000, images: 40, items: 5000 };

/* ------------------------------------------------------------------------------------------------ */
/* Stores                                                                                           */
/* ------------------------------------------------------------------------------------------------ */

const emptyList = () => ({ version: 1, next: 1, items: [] });

/** A store keeps the whole list: `read()` -> { list, generation }, `write(list, generation)` -> true | false (lost a race). */
export function memoryStore(initial = emptyList()) {
  let list = JSON.parse(JSON.stringify(initial));
  let generation = 1;
  return {
    async read() {
      return { list: JSON.parse(JSON.stringify(list)), generation };
    },
    async write(next, expected) {
      if (expected !== generation) return false;
      list = JSON.parse(JSON.stringify(next));
      generation += 1;
      return true;
    }
  };
}

/** The live store: one object in a Cloud Storage bucket, authorised by the Cloud Run service account. */
export function bucketStore(bucket, { fetchImpl = fetch, object = OBJECT } = {}) {
  let token = null;
  let expires = 0;
  async function auth() {
    if (token && Date.now() < expires - 60_000) return token;
    const res = await fetchImpl('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', {
      headers: { 'Metadata-Flavor': 'Google' }
    });
    if (!res.ok) throw new Error(`metadata token: HTTP ${res.status}`);
    const data = await res.json();
    token = data.access_token;
    expires = Date.now() + (data.expires_in || 300) * 1000;
    return token;
  }
  const base = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucket)}/o/${encodeURIComponent(object)}`;
  return {
    async read() {
      const res = await fetchImpl(`${base}?alt=media`, { headers: { Authorization: `Bearer ${await auth()}` } });
      if (res.status === 404) return { list: emptyList(), generation: 0 };
      if (!res.ok) throw new Error(`read feedback: HTTP ${res.status}`);
      const generation = Number(res.headers.get('x-goog-generation')) || 0;
      return { list: await res.json(), generation };
    },
    async write(list, generation) {
      const url = `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(bucket)}/o?uploadType=media&name=${encodeURIComponent(object)}&ifGenerationMatch=${generation}`;
      const res = await fetchImpl(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await auth()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(list)
      });
      if (res.status === 412) return false;
      if (!res.ok) throw new Error(`write feedback: HTTP ${res.status}`);
      return true;
    }
  };
}

/** Read, change, write - retried when another writer got there first, so no note is ever lost. */
async function update(store, change) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { list, generation } = await store.read();
    const result = change(list);
    if (result && result.error) return result;
    if (await store.write(list, generation)) return result;
  }
  return { error: 'The list was busy. Try again.', status: 503 };
}

/* ------------------------------------------------------------------------------------------------ */
/* Checking what arrives                                                                            */
/* ------------------------------------------------------------------------------------------------ */

const str = (v, max = LIMITS.field) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : null);

/** A path inside the site, never a full URL to somewhere else: images are referenced by their file. */
function sitePath(value) {
  const s = str(value, LIMITS.url);
  if (!s) return '';
  try {
    const u = new URL(s, 'http://site.local');
    /* Only a page of this site: "javascript:" and "data:" addresses have no host, and the review page opens what is kept here. */
    if (!/^https?:$/.test(u.protocol) || !/^\/(?!\/)/.test(u.pathname)) return '';
    return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    return '';
  }
}

/** A new note, from the pop-out's payload. Returns { item } or { error }. */
export function readNewNote(body) {
  if (!body || typeof body !== 'object') return { error: 'The note must be a JSON object.' };
  const text = str(body.text, LIMITS.text);
  const author = str(body.author, 60);
  if (!author) return { error: 'Add your name, so the team knows who asked.' };
  if (text.length < 3) return { error: 'Say what you would like changed.' };
  const page = body.page || {};
  const target = body.target && typeof body.target === 'object' ? body.target : null;
  const image = (img) => (img && typeof img === 'object' ? { src: sitePath(img.src), alt: str(img.alt, 200), width: num(img.width), height: num(img.height) } : null);
  return {
    item: {
      text,
      author,
      forReview: body.forReview !== false,
      page: {
        path: sitePath(page.path),
        title: str(page.title),
        screen: str(page.screen, 60),
        heading: str(page.heading),
        viewport: str(page.viewport, 30)
      },
      target: target
        ? {
            selector: str(target.selector, 500),
            tag: str(target.tag, 30),
            text: str(target.text, 300),
            image: image(target.image)
          }
        : null,
      images: (Array.isArray(body.images) ? body.images : []).slice(0, LIMITS.images).map(image).filter((i) => i && i.src)
    }
  };
}

/* ------------------------------------------------------------------------------------------------ */
/* The operations                                                                                   */
/* ------------------------------------------------------------------------------------------------ */

const today = (now) => now().toISOString();

export async function addNote(store, payload, { now = () => new Date() } = {}) {
  const checked = readNewNote(payload);
  if (checked.error) return { error: checked.error, status: 400 };
  return update(store, (list) => {
    if (list.items.length >= LIMITS.items) return { error: 'The list is full. Clear out fixed items first.', status: 507 };
    const id = `FB-${String(list.next).padStart(4, '0')}`;
    list.next += 1;
    const status = checked.item.forReview ? 'review' : 'todo';
    const item = { id, createdAt: today(now), status, ...checked.item, instruction: '', history: [{ at: today(now), by: checked.item.author, action: 'added', status }] };
    list.items.push(item);
    return { item, status: 201 };
  });
}

/**
 * Change an item. Actions:
 *   approve  (review -> todo)  with an optional rewritten `instruction` - what should actually be done
 *   reject   (review -> rejected) with a `note` saying why
 *   edit     change the `instruction` (and/or the `text`) without moving it
 *   fix      (todo -> fixed)  with a `note` saying what was done, and optionally a `commit`
 *   reopen   (fixed | rejected -> todo)
 */
export async function changeNote(store, id, body, { now = () => new Date() } = {}) {
  const action = str(body && body.action, 20);
  const by = str(body && body.by, 60);
  if (!by) return { error: 'Say who is making the change.', status: 400 };
  const moves = { approve: ['review', 'todo'], reject: ['review', 'rejected'], fix: ['todo', 'fixed'], reopen: [null, 'todo'], edit: [null, null] };
  if (!moves[action]) return { error: `Unknown action "${action}".`, status: 400 };
  return update(store, (list) => {
    const item = list.items.find((x) => x.id === id);
    if (!item) return { error: `No feedback item ${id}.`, status: 404 };
    const [from, to] = moves[action];
    if (from && item.status !== from) return { error: `${id} is ${item.status}, so it cannot be ${action === 'fix' ? 'fixed' : `${action}d`} from here.`, status: 409 };
    if (action === 'reopen' && !['fixed', 'rejected'].includes(item.status)) return { error: `${id} is already open.`, status: 409 };
    if ('instruction' in (body || {})) item.instruction = str(body.instruction, LIMITS.text);
    if (action === 'edit' && 'text' in body) item.text = str(body.text, LIMITS.text) || item.text;
    const note = str(body.note, LIMITS.text);
    if (action === 'fix') item.fixed = { at: today(now), by, note, commit: str(body.commit, 60) };
    if (action === 'reject') item.rejected = { at: today(now), by, note };
    if (action === 'approve') item.reviewed = { at: today(now), by, note };
    if (action === 'reopen') {
      delete item.fixed;
      delete item.rejected;
    }
    if (to) item.status = to;
    item.history.push({ at: today(now), by, action, status: item.status, ...(note ? { note } : {}) });
    return { item, status: 200 };
  });
}

export async function listNotes(store, { status = null } = {}) {
  const { list } = await store.read();
  const items = status ? list.items.filter((x) => x.status === status) : list.items;
  const counts = Object.fromEntries(STATUSES.map((s) => [s, list.items.filter((x) => x.status === s).length]));
  return { items, counts };
}

/**
 * The to-do list as a Markdown file for Claude: every open item, oldest first, with everything about the
 * page it came from. `instruction` (the reviewer's rewrite) is what to do; `text` is what was asked.
 */
export function todoMarkdown(items, { site = DEFAULT_UPSTREAM, generatedAt = new Date().toISOString() } = {}) {
  const open = items.filter((x) => x.status === 'todo').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const lines = [
    '# Forge feedback: to-do list',
    '',
    `Generated ${generatedAt.slice(0, 16).replace('T', ' ')} UTC from ${site}. ${open.length} open item${open.length === 1 ? '' : 's'}.`,
    '',
    'Work through these one at a time. For each: read the page it came from (the path is in the repo under',
    '`public/`, the screen and element say where on it), make the change, run `npm test`, then mark it fixed:',
    '`node tools/feedback.mjs fix <id> "what was done"`. Images are listed by their file path under `public/`.',
    ''
  ];
  for (const item of open) {
    lines.push(`## ${item.id}: ${firstLine(item.instruction || item.text)}`, '');
    lines.push(`- **Logged** ${item.createdAt.slice(0, 10)} by ${item.author}${item.reviewed ? `; approved by ${item.reviewed.by} on ${item.reviewed.at.slice(0, 10)}` : ''}`);
    lines.push(`- **Page** \`${item.page.path || '?'}\`${item.page.screen ? ` (screen: ${item.page.screen})` : ''}${item.page.title ? ` - "${item.page.title}"` : ''}`);
    if (item.page.heading) lines.push(`- **Heading on screen** "${item.page.heading}"`);
    if (item.page.viewport) lines.push(`- **Window** ${item.page.viewport}`);
    if (item.target) {
      lines.push(`- **Pointed at** \`${item.target.selector}\` (${item.target.tag})${item.target.text ? `: "${item.target.text}"` : ''}`);
      if (item.target.image && item.target.image.src) lines.push(`- **Image pointed at** \`public${item.target.image.src.split('?')[0]}\`${item.target.image.alt ? ` (alt "${item.target.image.alt}")` : ''}`);
    }
    if (item.instruction) lines.push('', '**What to do (reviewed):**', '', quote(item.instruction), '', '**What was asked:**');
    lines.push('', quote(item.text));
    if (item.images && item.images.length) {
      lines.push('', `<details><summary>${item.images.length} image${item.images.length === 1 ? '' : 's'} on the page</summary>`, '');
      for (const img of item.images) lines.push(`- \`public${img.src.split('?')[0]}\`${img.alt ? ` - "${img.alt}"` : ''}${img.width ? ` (${img.width}×${img.height})` : ''}`);
      lines.push('', '</details>');
    }
    lines.push('');
  }
  return lines.join('\n');
}

const firstLine = (s) => String(s || '').split('\n')[0].slice(0, 90);
const quote = (s) => String(s || '').split('\n').map((l) => `> ${l}`).join('\n');

/* ------------------------------------------------------------------------------------------------ */
/* HTTP                                                                                             */
/* ------------------------------------------------------------------------------------------------ */

/** The team code: FEEDBACK_TEAM_CODE, or locally .local/feedback.code. */
export function resolveTeamCode(env = process.env, root = ROOT) {
  if (env.FEEDBACK_TEAM_CODE && env.FEEDBACK_TEAM_CODE.trim()) return env.FEEDBACK_TEAM_CODE.trim();
  try {
    return fs.readFileSync(path.join(root, '.local', 'feedback.code'), 'utf8').trim();
  } catch {
    return '';
  }
}

function codeMatches(given, expected) {
  if (!expected || !given) return false;
  const a = crypto.createHash('sha256').update(String(given)).digest();
  const b = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

function createLimiter({ perMinute = 10, now = () => Date.now() } = {}) {
  const hits = new Map();
  return (address) => {
    const t = now();
    const list = (hits.get(address) || []).filter((x) => t - x < 60_000);
    if (list.length >= perMinute) return false;
    list.push(t);
    hits.set(address, list);
    return true;
  };
}

/**
 * The request handler server.js mounts under FEEDBACK_PATH. With a bucket (the live site) it serves the
 * list itself; without one it forwards to the live site, so every copy shares one list.
 */
export function createFeedbackHandler({ env = process.env, store = null, fetchImpl = fetch, codeFor = resolveTeamCode, limiter = createLimiter() } = {}) {
  const local = store || (env.FEEDBACK_BUCKET ? bucketStore(env.FEEDBACK_BUCKET, { fetchImpl }) : null);
  const upstream = (env.FEEDBACK_UPSTREAM || DEFAULT_UPSTREAM).replace(/\/$/, '');

  const send = (res, status, body, type = 'application/json; charset=utf-8') => {
    const text = typeof body === 'string' ? body : JSON.stringify(body);
    res.writeHead(status, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(text), 'Cache-Control': 'no-store' });
    res.end(text);
  };
  const readBody = async (req) => {
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > LIMITS.bodyBytes) return { error: 'That note is too large.' };
    }
    try {
      return { body: JSON.parse(raw || '{}') };
    } catch {
      return { error: 'The request was not valid JSON.' };
    }
  };

  return async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const rest = url.pathname.slice(FEEDBACK_PATH.length).replace(/^\/+/, '');

    /* ---- not the live site: hand the request to it ---- */
    if (!local) {
      let body;
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        body = Buffer.concat(chunks);
      }
      try {
        const forwarded = await fetchImpl(`${upstream}${url.pathname}${url.search}`, {
          method: req.method,
          headers: {
            'Content-Type': req.headers['content-type'] || 'application/json',
            ...(req.headers['x-forge-team-code'] ? { 'X-Forge-Team-Code': req.headers['x-forge-team-code'] } : {})
          },
          body
        });
        const text = await forwarded.text();
        return send(res, forwarded.status, text, forwarded.headers.get('content-type') || 'application/json; charset=utf-8');
      } catch {
        return send(res, 502, { error: `This copy of Forge could not reach the shared feedback list at ${upstream}.` });
      }
    }

    const address = clientAddress(req);
    const teamOk = () => codeMatches(req.headers['x-forge-team-code'], codeFor(env));
    try {
      /* Anyone may add a note. */
      if (req.method === 'POST' && !rest) {
        if (!limiter(address)) return send(res, 429, { error: 'That is a lot of notes in a minute. Wait a moment and try again.' });
        const { body, error } = await readBody(req);
        if (error) return send(res, 400, { error });
        const out = await addNote(local, body);
        return send(res, out.status || 400, out.error ? { error: out.error } : { item: out.item });
      }
      /* Everything else needs the team code. */
      if (!codeFor(env)) return send(res, 503, { error: 'No team code is set up on this server yet, so the list cannot be read or changed.' });
      if (!teamOk()) return send(res, 401, { error: 'That team code is not right.' });
      if (req.method === 'GET' && (rest === '' || rest === 'list')) {
        const status = STATUSES.includes(url.searchParams.get('status')) ? url.searchParams.get('status') : null;
        return send(res, 200, await listNotes(local, { status }));
      }
      if (req.method === 'GET' && rest === 'todo.md') {
        const { items } = await listNotes(local);
        return send(res, 200, todoMarkdown(items), 'text/markdown; charset=utf-8');
      }
      if (req.method === 'POST' && /^FB-\d{4,}$/.test(rest)) {
        const { body, error } = await readBody(req);
        if (error) return send(res, 400, { error });
        const out = await changeNote(local, rest, body);
        return send(res, out.status || 400, out.error ? { error: out.error } : { item: out.item });
      }
      return send(res, 404, { error: 'Unknown feedback request.' });
    } catch (error) {
      console.error('[feedback]', error && error.message ? error.message : error);
      return send(res, 500, { error: 'The feedback list could not be reached. Try again.' });
    }
  };
}
