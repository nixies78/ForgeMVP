/**
 * models.mjs - the one canonical model list (snapshot in models-data.mjs, refreshed by scripts/refresh-models.mjs).
 * Whatever a run reports ("claude-sonnet-5-5", "anthropic/claude-sonnet-5.5", "cline-pass/deepseek-v4.1-flash") is mapped to one entry here
 * through its aliases, so the same model is never spelled two ways. Unmatched text is kept and shown as "unknown model (raw text)".
 */
import { MODELS, MODELS_CHECKED } from './models-data.mjs';

/** The comparison form of an id: lower case, vendor/route prefix and :variant dropped, every separator one dash. */
export function normId(raw) {
  let s = String(raw == null ? '' : raw).trim().toLowerCase();
  s = s.replace(/^~/, '').split(':')[0];
  s = s.split('/').pop();
  return s.replace(/[\s._]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
}

let index = null;
function idx() {
  if (index) return index;
  index = new Map();
  for (const m of MODELS) for (const a of [m.id, m.name, ...m.aliases]) { const k = normId(a); if (k && !index.has(k)) index.set(k, m); }
  return index;
}
const JUNK = /^(not known|unknown|null|undefined|test|m|claude-test)\b/i;
export const isJunk = (raw) => { const s = String(raw == null ? '' : raw).trim(); return !s || s.length < 3 || JUNK.test(s); };

/** The canonical entry for whatever was reported, or null. */
export function findModel(raw) {
  if (isJunk(raw)) return null;
  const k = normId(raw);
  const hit = idx().get(k);
  if (hit) return hit;
  /* a dated or suffixed spelling of a known model: claude-sonnet-5-5-20260301 */
  for (const [key, m] of idx()) if (k.startsWith(key + '-') && /^\d{4,8}$/.test(k.slice(key.length + 1))) return m;
  return null;
}
/** What the dashboard calls it: the canonical name, "unknown model" for nothing usable, "unknown model (raw)" for text that matches nothing. */
export function modelName(raw, { custom = false } = {}) {
  if (isJunk(raw)) return 'unknown model';
  const m = findModel(raw);
  if (m) return m.name;
  const t = String(raw).trim().slice(0, 40);
  return custom ? `${t} (custom)` : `unknown model (${t})`;
}
export const modelList = () => MODELS;
export { MODELS_CHECKED };
