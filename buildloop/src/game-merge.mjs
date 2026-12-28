/**
 * game-merge.mjs - one game is one row (2026-12-18). Runs that name the same project differently ("CrownAndCompass",
 * "Crown and Compass", "crown-and-compass") belong to one game. Matching is by the same person plus the same normalised name,
 * and an explicit game id always wins. Merging moves runs onto the older game; nothing is deleted and every merge is logged
 * (game_merges) so it can be undone.
 */
import crypto from 'node:crypto';

export const TEST_GAME = /^zz test|smoke test/i;
const PREFIX = /^\s*.{1,30}?\s+-\s+/;

/** "Sam - Crown and Compass", "CrownAndCompass", "crown-and-compass" -> "crownandcompass". */
export function normName(name) {
  let n = String(name == null ? '' : name);
  n = n.replace(PREFIX, '');
  return n.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');
}
/** The person a run belongs to: the reporter, else the "Name - " the game name starts with. */
export function personKey(build, game) {
  if (build && build.reporter) return String(build.reporter).trim().toLowerCase();
  const m = String((game && game.name) || '').match(/^(.{1,30}?)\s+-\s+/);
  return m ? m[1].trim().toLowerCase() : null;
}

export function createGameMerger(store, { now = () => new Date() } = {}) {
  const newId = () => 'GM-' + crypto.randomBytes(5).toString('hex').toUpperCase();
  const moves = async (fromId, intoId, how, codes) => {
    const from = await store.get('games', fromId), into = await store.get('games', intoId);
    if (into && into.description) for (const b of await store.list('builds', { game_id: intoId }, { limit: 5000 })) if (!b.what_building) await store.update('builds', b.build_code, { what_building: into.description });
    for (const code of codes) {
      const b = await store.get('builds', code);
      await store.update('builds', code, { game_id: intoId, what_building: b.what_building || (from && from.description) || null });
    }
    const left = await store.list('builds', { game_id: fromId });
    if (!left.length) await store.update('games', fromId, { merged_into: intoId });
    if (into && !into.description && from && from.description) await store.update('games', intoId, { description: from.description });
    const id = newId();
    await store.insert('game_merges', { id, from_game_id: fromId, into_game_id: intoId, from_name: from && from.name, from_description: from && from.description, build_codes: JSON.stringify(codes), how, at: now().toISOString(), undone_at: null });
    return id;
  };
  return {
    /** An existing game the new run should join: same person, same normalised name. Null when there is none (or no person to go by). */
    async findMatch(name, reporter, { bench = false } = {}) {
      const norm = normName(name), who = reporter ? String(reporter).trim().toLowerCase() : null;
      if (!norm || (!who && !bench) || TEST_GAME.test(String(name))) return null;
      const games = (await store.list('games', {}, { limit: 5000 })).filter((g) => norm === normName(g.name) && !TEST_GAME.test(g.name || ''));
      const cands = [];
      for (const g of games) {
        const target = g.merged_into ? await store.get('games', g.merged_into) : g;
        if (!target) continue;
        const bs = await store.list('builds', { game_id: target.game_id }, { limit: 500 });
        /* ForgeBench builds the same game on several computers: for those runs the computer is not what tells games apart. */
        if (bs.some((b) => (bench ? b.versions && b.versions.unattended : personKey(b, target) === who))) cands.push(target);
      }
      cands.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      return cands[0] || null;
    },
    /** Merge every set of games that one person reported under the same normalised name. Skips pairs already merged or undone. Safe to run again. */
    async autoMerge() {
      const games = new Map((await store.list('games', {}, { limit: 5000 })).map((g) => [g.game_id, g]));
      const builds = await store.list('builds', {}, { limit: 5000 });
      const logged = new Set((await store.list('game_merges', {}, { limit: 5000 })).map((m) => `${m.from_game_id}>${m.into_game_id}`));
      const groups = new Map();
      for (const b of builds) {
        const g = games.get(b.game_id); if (!g || g.merged_into || TEST_GAME.test(g.name || '')) continue;
        const who = personKey(b, g), norm = normName(g.name); if (!who || !norm) continue;
        const k = `${who}|${norm}`; if (!groups.has(k)) groups.set(k, new Map());
        const m = groups.get(k); if (!m.has(g.game_id)) m.set(g.game_id, []); m.get(g.game_id).push(b.build_code);
      }
      const out = [];
      for (const m of groups.values()) {
        if (m.size < 2) continue;
        const ids = [...m.keys()].sort((a, b) => new Date(games.get(a).created_at) - new Date(games.get(b).created_at));
        const into = ids[0];
        for (const from of ids.slice(1)) {
          if (logged.has(`${from}>${into}`)) continue;
          const mid = await moves(from, into, 'auto', m.get(from));
          out.push({ merge: mid, from, into, runs: m.get(from).length });
        }
      }
      return out;
    },
    /** Put some runs of one game under another. Logged like a merge, so it can be undone. */
    async move(fromId, intoId, codes) { return moves(fromId, intoId, 'label', codes); },
    async merge(fromId, intoId) {
      if (!fromId || !intoId || fromId === intoId) throw new Error('Choose two different games.');
      const from = await store.get('games', fromId), into = await store.get('games', intoId);
      if (!from || !into) throw new Error('Unknown game.');
      if (into.merged_into) throw new Error('That game was itself merged into another one. Pick that one.');
      const codes = (await store.list('builds', { game_id: fromId }, { limit: 5000 })).map((b) => b.build_code);
      if (!codes.length) throw new Error('That game has no runs to move.');
      return { merge: await moves(fromId, intoId, 'manual', codes), moved: codes.length };
    },
    async undo(mergeId) {
      const m = await store.get('game_merges', String(mergeId));
      if (!m) throw new Error('Unknown merge.');
      if (m.undone_at) throw new Error('That merge was already undone.');
      const codes = JSON.parse(m.build_codes);
      for (const c of codes) if (await store.get('builds', c)) await store.update('builds', c, { game_id: m.from_game_id });
      await store.update('games', m.from_game_id, { merged_into: null });
      await store.update('game_merges', m.id, { undone_at: now().toISOString() });
      return { undone: true, runs: codes.length };
    },
    async list(intoId) { return (await store.list('game_merges', { into_game_id: intoId }, { limit: 200 })).sort((a, b) => (a.at < b.at ? 1 : -1)); }
  };
}
