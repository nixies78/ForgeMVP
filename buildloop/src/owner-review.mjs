/**
 * owner-review.mjs - the owner's own review of a build (2027-01-02): ten scores from 1 to 10, notes under each, and a sign-off. One row for each build in
 * the reviews table, with its own kind. It is separate from the agreed answer sheet (test-games.mjs, kind "sheet"). Only the PIN sign-in reads or writes
 * it (app.mjs): no reporting tool touches it, so nothing else can fill in a score. Not rated is never 0.
 */
import crypto from 'node:crypto';

export const OWNER_REVIEW = 'owner-review';
export const PARTS = [
  ['gameplay', 'Gameplay', 'Is it fun, fair and clear what to do?'], ['controls', 'Controls', 'Does moving, aiming and acting feel right?'], ['environment', 'Environment', 'How the world looks: places, light and mood.'],
  ['level_layout', 'Level layout', 'Where things are, the way through, and the pace.'], ['music', 'Music', 'Does it suit the game and change when it should?'], ['sound_effects', 'Sound effects', 'Hits, steps, weapons and the world around you.'],
  ['fx', 'FX', 'Sparks, smoke, magic, flashes and impacts.'], ['ui', 'UI', 'Menus, health, prompts and text on screen.'], ['skeletal_meshes', 'Skeletal meshes', 'The character and creature models.'], ['animations', 'Animations', 'How characters and creatures move.']
].map(([id, name, hint]) => ({ id, name, hint }));
export const MOST_TEXT = 8000;
const plain = (v) => Boolean(v && typeof v === 'object' && !Array.isArray(v)), known = (k) => PARTS.some((p) => p.id === k);

/** One review as the pages show it. */
export function viewOf(row) {
  const s = (row && row.scores) || {}, scores = s.scores || {}, all = Object.values(scores);
  return { scores, notes: s.notes || {}, rated: all.length, of: PARTS.length, average: all.length ? Math.round(all.reduce((n, x) => n + x, 0) / all.length * 10) / 10 : null, signed_off_at: s.signed_off_at || null, updated_at: s.updated_at || null };
}

/** A save that was not made because of what is already there. `review` is what is there. */
export class ReviewConflict extends Error { constructor(msg, review, notes = []) { super(msg); this.review = review; this.notes = notes; } }

export function createOwnerReviews(store, { now = () => new Date() } = {}) {
  const idOf = (code) => 'OR-' + crypto.createHash('sha256').update(`${code}|${OWNER_REVIEW}`).digest('hex').slice(0, 24), turns = new Map();
  /** One at a time for each build, so two saves at once can't undo each other. */
  async function change(build, fn) {
    const id = idOf(build.build_code), turn = (turns.get(id) || Promise.resolve()).catch(() => {}).then(async () => {
      const row = await store.get('reviews', id), was = (row && row.scores) || {}, at = now().toISOString(), scores = { ...fn(was, row, at), updated_at: at };
      if (row) return viewOf(await store.update('reviews', id, { scores }));
      return viewOf(await store.insert('reviews', { id, build_code: build.build_code, kind: OWNER_REVIEW, reviewer: 'owner', gate_passed: null, gate_total: null, gate_skipped: null, scores, overall: null, note: null, created_at: at }));
    });
    turns.set(id, turn); try { return await turn; } finally { if (turns.get(id) === turn) turns.delete(id); }
  }

  /** Save some scores (1 to 10, or null to clear) and notes. `was` is what each note said when it was last read: if it has changed since, nothing is saved. */
  async function save(build, { scores = {}, notes = {}, was: seen = {} } = {}) {
    if (!plain(scores) || !plain(notes) || !plain(seen)) throw new Error('scores and notes must be lists by name.');
    for (const k of [...Object.keys(scores), ...Object.keys(notes)]) if (!known(k)) throw new Error(`"${String(k).slice(0, 40)}" is not one of the ten.`);
    for (const v of Object.values(scores)) if (v !== null && !(Number.isInteger(v) && v >= 1 && v <= 10)) throw new Error('A score is a whole number from 1 to 10.');
    for (const v of Object.values(notes)) if (typeof v !== 'string' || v.length > MOST_TEXT) throw new Error(`A note is text, up to ${MOST_TEXT} letters.`);
    return change(build, (s, row) => {
      if (s.signed_off_at) throw new ReviewConflict('This review is signed off. Reopen it to change it.', viewOf(row));
      const next = { scores: { ...s.scores }, notes: { ...s.notes } }, clash = Object.keys(notes).filter((k) => typeof seen[k] === 'string' && (next.notes[k] || '') !== seen[k] && (next.notes[k] || '') !== notes[k]);
      if (clash.length) throw new ReviewConflict('That note was changed somewhere else.', viewOf(row), clash);
      for (const [k, v] of Object.entries(scores)) if (v === null) delete next.scores[k]; else next.scores[k] = v;
      for (const [k, v] of Object.entries(notes)) if (v.trim()) next.notes[k] = v.replace(/\u0000/g, '').toWellFormed(); else delete next.notes[k];
      return { ...s, ...next };
    });
  }
  /** Sign off, or reopen. Signing off twice keeps the first date. */
  const sign = (build, on) => change(build, (s, _, at) => ({ ...s, signed_off_at: on ? s.signed_off_at || at : null }));
  return {
    save, sign, get: async (code) => viewOf(await store.get('reviews', idOf(code))),
    async all() { return new Map((await store.list('reviews', { kind: OWNER_REVIEW }, { limit: 5000 })).map((r) => [r.build_code, viewOf(r)])); }
  };
}
