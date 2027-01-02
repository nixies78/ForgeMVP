/**
 * recordings.mjs - links to video recordings of a build (2027-01-02). The video stays in its owner's Google Drive: only a link, a title and a day are
 * kept here, as rows of dash_settings (key "recording:<id>"), so there is no table of their own. The id is worked out from the build and the Drive
 * file, so the same video sent twice is one row. Only the PIN sign-in may see them (app.mjs).
 */
import crypto from 'node:crypto';
import { scrub } from './scrub.mjs';
import { forgeDateOf } from './test-games.mjs';

const KEY = 'recording:', HOST = 'drive.google.com';
export const MOST = 20;

/** A Google Drive link to one file or folder as { url, file }, or null for anything else. */
export function driveLink(v) {
  const s = typeof v === 'string' ? v.trim() : ''; if (!s || s.length > 500 || /[\s\\<>"'`]/.test(s)) return null;
  let u; try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'https:' || u.hostname !== HOST || u.port || u.username || u.password) return null;
  const file = (/\/(?:d|folders)\/([\w-]{10,200})(?:\/|$)/.exec(u.pathname) || [])[1] || (/^\/(?:open|uc)$/.test(u.pathname) && /^[\w-]{10,200}$/.test(u.searchParams.get('id') || '') ? u.searchParams.get('id') : null);
  u.hash = ''; return file ? { url: u.href, file } : null;
}

export function createRecordings(store, { now = () => new Date() } = {}) {
  const idOf = (code, file) => 'RC-' + crypto.createHash('sha256').update(`${code}|${file}`).digest('hex').slice(0, 12).toUpperCase();
  const linkOf = (v) => { const l = driveLink(v); if (!l) throw new Error('The link must be a Google Drive link to the video: https://drive.google.com/...'); return l; };
  /** Every recording, newest first. A row that is not a good Drive link is never given out. */
  async function all() {
    const out = [];
    for (const r of await store.list('dash_settings', {}, { limit: 5000 })) if (r.key.startsWith(KEY)) { try { const x = JSON.parse(r.value); if (driveLink(x.url)) out.push({ id: r.key.slice(KEY.length), ...x }); } catch { /* not one of ours */ } }
    return out.sort((a, b) => (a.recorded_on === b.recorded_on ? a.title.localeCompare(b.title) : a.recorded_on < b.recorded_on ? 1 : -1));
  }
  /** Those of one build. The first build of a game also shows those of its later changes. */
  const of = (list, code) => list.filter((x) => x.build_code === code || x.first === code);

  async function add(build, { url, title, recorded_at } = {}, by) {
    const link = linkOf(url), id = idOf(build.build_code, link.file), v = build.versions || {};
    const words = (scrub(typeof title === 'string' ? title.slice(0, 1000) : '') || '').replace(/[\s\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim().slice(0, 120); if (!words) throw new Error('title is required');
    const day = forgeDateOf(recorded_at); if (!day) throw new Error('recorded_at is required: the day it was recorded, as YYYY-MM-DD');
    /* It can already be tomorrow where the person is. */
    if (day > new Date(now().getTime() + 14 * 3600000).toISOString().slice(0, 10)) throw new Error('recorded_at is in the future');
    const there = { recorded: true, id, note: 'already recorded' };
    if (await store.get('dash_settings', KEY + id)) return there;
    if ((await all()).filter((x) => x.build_code === build.build_code).length >= MOST) throw new Error(`This build already has ${MOST} recordings. Take one off first.`);
    const value = JSON.stringify({ build_code: build.build_code, first: v.change_of || build.build_code, ...(v.change_of && v.request ? { change: String(v.request) } : {}), url: link.url, title: words, recorded_on: day });
    try { await store.insert('dash_settings', { key: KEY + id, value, updated_by: by, updated_at: now().toISOString() }); } catch (e) { if (await store.get('dash_settings', KEY + id)) return there; throw e; }
    return { recorded: true, id };
  }
  /** Takes the link off. The video itself is not touched. Asking again changes nothing. */
  const removeId = async (id) => ({ removed: /^RC-[A-F0-9]{12}$/.test(String(id)) && Boolean(await store.remove('dash_settings', KEY + id)) });
  return { all, of, add, removeId, remove: (build, { url } = {}) => removeId(idOf(build.build_code, linkOf(url).file)) };
}
