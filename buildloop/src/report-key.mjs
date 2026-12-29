/**
 * report-key.mjs - the reporting key (2026-12-18). A signed token that lets a coding agent use the reporting tools (/mcp) and nothing
 * else: no dashboard, no builds list, no admin writes. It carries the person's name and the group (control, test or benchmark), so a run is
 * attributed without any setup on the person's machine. Stateless: signed with a key derived from the team code, so rotating the team
 * code revokes every key, and one key can be switched off by id (BUILDLOOP_REVOKED_KEYS, a comma list of ids or "name:<Name>").
 * The key is not a secret worth much: the worst a leaked one does is add junk reports under a name; it reads nothing.
 * It may also add pictures to the runs reported with it, and only those: start_run keeps the key's fingerprint (never the key) on the run.
 * A ForgeBench key (`m`, 2026-12-27) reports for every ForgeBench computer: each run it starts names its own group and computer and gives
 * its true times. Only the signed-in dashboard makes one (POST /api/dash/report-key); it is still report-only. Since 2026-12-29 it may also add
 * problems, and entries to the asset library, for runs started with a ForgeBench key: add only, never change, delete or approve.
 */
import crypto from 'node:crypto';

const b64 = (s) => Buffer.from(s).toString('base64url');
/** Control (no asset services), control with an asset budget, and test (built with Forge) are compared with each other. Benchmark runs (ForgeBench) are listed and timed but never part of that comparison. */
export const GROUPS = ['control', 'control-assets', 'test', 'benchmark', 'ai-choice'];
/** AI's choice (2026-12-29): the same game with no Unreal and no UEFN, built with whatever the AI picks. A group of its own, never part of Control. */
export const COMPARED = ['control', 'control-assets', 'test', 'ai-choice'];
/** The groups a person's own key may carry. Anybody can make one of those keys, so AI's choice is only for ForgeBench keys and the signed-in dashboard. */
export const KEY_GROUPS = GROUPS.filter((g) => g !== 'ai-choice');
export const cleanName = (n) => String(n || '').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40);

export function createReportKeys({ secretParts = [], revoked = [], now = () => new Date() } = {}) {
  const secret = crypto.createHash('sha256').update(['forge-report-key-v1', ...secretParts].join('|')).digest();
  const enabled = secretParts.length > 0 && String(secretParts[0]).length > 0;
  const sign = (body) => crypto.createHmac('sha256', secret).update(body).digest('base64url').slice(0, 22);
  const revokedSet = new Set(revoked.map((r) => String(r).trim()).filter(Boolean));
  return {
    enabled,
    mint({ name, group, bench } = {}) {
      const n = cleanName(name) || 'Unknown';
      const body = b64(JSON.stringify({ n, g: !bench && KEY_GROUPS.includes(group) ? group : null, ...(bench === true ? { m: 1 } : {}), t: Math.floor(now().getTime() / 1000) }));
      return `fr1.${body}.${sign(body)}`;
    },
    /** { name, group, id, print, bench } for a good key, else null. */
    verify(token) {
      const m = /^fr1\.([A-Za-z0-9_-]{8,400})\.([A-Za-z0-9_-]{22})$/.exec(String(token || ''));
      if (!enabled || !m) return null;
      const want = sign(m[1]);
      if (want.length !== m[2].length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(m[2]))) return null;
      let p; try { p = JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8')); } catch { return null; }
      if (!p || typeof p.n !== 'string') return null;
      const id = m[2].slice(0, 8);
      if (revokedSet.has(id) || revokedSet.has(`name:${p.n}`)) return null;
      return { name: cleanName(p.n) || 'Unknown', group: KEY_GROUPS.includes(p.g) ? p.g : null, bench: p.m === 1, id, print: crypto.createHash('sha256').update('print|' + m[0]).digest('hex').slice(0, 16) };
    }
  };
}
