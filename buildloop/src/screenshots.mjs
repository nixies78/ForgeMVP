/**
 * screenshots.mjs - private screenshots pasted against a run or a game on the dashboard (2026-12-18).
 * Kept in the database (two small tables: details, and the image as base64 text). The browser shrinks each picture first
 * (about 1600 px wide, JPEG or WebP), so this only checks limits. Only the signed-in dashboard can list, see or delete them; nothing
 * is sent anywhere else and nothing about them goes into the kit or the repo. A reporting key may add pictures to runs it reported
 * (app.mjs, POST /api/run-pictures) and gets nothing back but "saved". Pictures sent by a program (`once`) get an id worked out from
 * the run and the picture itself, so sending the same one again changes nothing.
 */
import crypto from 'node:crypto';

export const LIMITS = { image_bytes: 700 * 1024, per_target: 20, caption: 200 };
export const MIMES = { 'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8, 'image/webp': (b) => b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP', 'image/png': (b) => b.slice(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) };

export const shotId = (target, sha256) => 'SS-' + crypto.createHash('sha256').update(`run|${target}|${sha256}`).digest('hex').slice(0, 12).toUpperCase();
/** When a picture was taken, in ms: a full date and time with its time zone, not in the future. Null when not given; throws a plain Error when wrong. */
export function takenAt(v, now) {
  if (v == null || v === '') return null;
  const t = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:?\d\d)$/.test(String(v)) ? Date.parse(v) : NaN;
  if (Number.isNaN(t)) throw new Error('taken_at must be a full date and time with its time zone.');
  if (t > now.getTime() + 60000) throw new Error('taken_at is in the future.');
  return t;
}

export class ShotError extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }

export function createScreenshots(store, { now = () => new Date(), changed = () => {} } = {}) {
  const meta = (r) => ({ id: r.id, kind: r.kind, target: r.target, caption: r.caption || '', mime: r.mime, bytes: r.bytes, created_at: new Date(r.created_at).toISOString() });
  async function add({ kind, target, caption, taken_at, mime, data, once }) {
    if (!['run', 'game'].includes(kind)) throw new ShotError('kind must be run or game');
    const check = MIMES[mime]; if (!check) throw new ShotError('Only JPEG, WebP or PNG pictures.');
    const b64 = String(data || '').replace(/^data:[^,]*,/, '');
    if (!/^[A-Za-z0-9+/=\s]+$/.test(b64) || !b64) throw new ShotError('The picture data is not valid.');
    const buf = Buffer.from(b64, 'base64');
    if (buf.length > LIMITS.image_bytes) throw new ShotError(`That picture is too big (${Math.round(buf.length / 1024)} KB; the limit is ${LIMITS.image_bytes / 1024} KB after shrinking).`, 413);
    if (buf.length < 100 || !check(buf)) throw new ShotError('That is not a real ' + mime.split('/')[1].toUpperCase() + ' picture.');
    let game_id = null;
    if (kind === 'run') { const b = await store.get('builds', String(target)); if (!b) throw new ShotError('Unknown run.', 404); game_id = b.game_id; }
    else { if (!(await store.get('games', String(target)))) throw new ShotError('Unknown game.', 404); game_id = String(target); }
    let taken; try { taken = takenAt(taken_at, now()); } catch (e) { throw new ShotError(e.message); }
    const id = once && kind === 'run' ? shotId(String(target), crypto.createHash('sha256').update(buf).digest('hex')) : 'SS-' + crypto.randomBytes(6).toString('hex').toUpperCase();
    const same = once ? await store.get('screenshots', id) : null;
    if (same) return { ...meta(same), already_there: true };
    const have = await store.list('screenshots', { kind, target: String(target) }, { limit: 500 });
    if (have.length >= LIMITS.per_target) throw new ShotError(`This ${kind} already has ${LIMITS.per_target} screenshots. Delete one first.`, 409);
    const row = await store.insert('screenshots', { id, kind, target: String(target), game_id, caption: String(caption || '').replace(/\s+/g, ' ').trim().slice(0, LIMITS.caption) || null, mime, bytes: buf.length, created_at: new Date(taken ?? now()).toISOString() });
    /* Never keep the details without the picture: it would look added and could not be sent again. */
    try { await store.insert('screenshot_blobs', { id, data: buf.toString('base64') }); } catch (e) { await store.remove('screenshots', id); throw e; }
    changed();
    return meta(row);
  }
  /* One at a time, so two sent together cannot both slip under the limit or save the same picture twice. */
  let line = Promise.resolve();
  const inLine = (fn) => { const p = line.then(fn); line = p.catch(() => {}); return p; };
  return {
    /** Details (never the image) for one run or game; a game also lists its runs' pictures. */
    async list(kind, target) {
      if (!['run', 'game'].includes(kind) || !target) throw new ShotError('kind must be run or game, and target is needed');
      let rows = await store.list('screenshots', { kind, target }, { orderBy: 'created_at', desc: true, limit: 200 });
      if (kind === 'game') rows = rows.concat(await store.list('screenshots', { kind: 'run', game_id: target }, { orderBy: 'created_at', desc: true, limit: 500 }));
      return rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map(meta);
    },
    add: (a) => inLine(() => add(a)),
    async image(id) {
      const m = await store.get('screenshots', String(id)); if (!m) return null;
      const b = await store.get('screenshot_blobs', m.id); if (!b) return null;
      return { mime: m.mime, buf: Buffer.from(b.data, 'base64') };
    },
    async remove(id) {
      const m = await store.get('screenshots', String(id)); if (!m) throw new ShotError('Unknown screenshot.', 404);
      await store.remove('screenshot_blobs', m.id); await store.remove('screenshots', m.id); changed();
      return { deleted: true };
    }
  };
}
