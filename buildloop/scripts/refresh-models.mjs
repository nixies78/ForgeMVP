/**
 * refresh-models.mjs - rebuilds the model list snapshot (src/models-data.mjs) from its sources and shows a diff first.
 *   node scripts/refresh-models.mjs            show the diff only
 *   node scripts/refresh-models.mjs --write    save it
 * Sources: OpenRouter's public model list (no key, no account, a public read of names and list prices only; no model is called),
 * GenMedia's text models (only when GENMEDIA_API_KEY is set and the GenMedia address in GENMEDIA_BASE is reachable; the key goes only in
 * the X-API-Key header and is never printed), and a short hand-kept list of models used directly (below). The GenMedia address is read from
 * the environment and is never written to the repo.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normId } from '../src/models.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '..', 'src', 'models-data.mjs');
const TODAY = new Date().toISOString().slice(0, 10);

/* Which OpenRouter models to keep: mainstream vendors, text output, created since KEEP_SINCE; models that are also on GenMedia or used directly are kept whatever their age. */
export const VENDORS = { anthropic: 'Anthropic', openai: 'OpenAI', google: 'Google', deepseek: 'DeepSeek', qwen: 'Qwen', 'z-ai': 'Z.ai (GLM)', moonshotai: 'Moonshot (Kimi)', 'meta-llama': 'Meta (Llama)', mistralai: 'Mistral', 'x-ai': 'xAI' };
export const KEEP_SINCE = '2026-06-01';
const SKIP = /vision-exp|customtools|cyber|legal|multi-agent|omni|audio|embedding/i;
const DATED = /-(\d{4}|\d{8}|\d{2}-\d{2})$/;

/** Models used directly in Claude Code or seen in reports, which no list carries under the name people use. */
const DIRECT = [
  { id: 'claude-sonnet-5.6', name: 'Claude Sonnet 5.6', vendor: 'Anthropic', aliases: ['claude-sonnet-5-6'] },
  { id: 'claude-opus-5.6', name: 'Claude Opus 5.6', vendor: 'Anthropic', aliases: ['claude-opus-5-6'] },
  { id: 'claude-sonnet-5.5', name: 'Claude Sonnet 5.5', vendor: 'Anthropic', aliases: ['claude-sonnet-5-5'] },
  { id: 'claude-opus-5.5', name: 'Claude Opus 5.5', vendor: 'Anthropic', aliases: ['claude-opus-5-5'] },
  { id: 'claude-haiku-5.5', name: 'Claude Haiku 5.5', vendor: 'Anthropic', aliases: ['claude-haiku-5-5'] },
  { id: 'claude-fable-5.2', name: 'Claude Fable 5.2', vendor: 'Anthropic', aliases: ['claude-fable-5-2'] },
  { id: 'deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash', vendor: 'DeepSeek', aliases: ['cline-pass/deepseek-v4.1-flash'] }
];

const familyOf = (id) => (id.match(/^(claude-(?:opus|sonnet|haiku|fable|mythos)|gemini|gpt|deepseek|qwen|glm|kimi|grok|mistral|llama)/) || [])[1] || id.split('-')[0];
const nameFromOr = (n) => String(n || '').replace(/^[^:]*:\s*/, '').trim();
const perM = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Math.round(Number(v) * 1e6 * 1000) / 1000);

async function openrouter() {
  const r = await fetch('https://openrouter.ai/api/v1/models', { headers: { 'User-Agent': 'forge-buildloop-model-list' } });
  if (!r.ok) throw new Error('OpenRouter list: HTTP ' + r.status);
  return (await r.json()).data;
}
async function genmedia() {
  const key = process.env.GENMEDIA_API_KEY, base = process.env.GENMEDIA_BASE;
  if (!key || !base) return { skipped: 'GENMEDIA_API_KEY or GENMEDIA_BASE is not set, so GenMedia entries were kept as they are in the snapshot.' };
  try {
    const r = await fetch(base.replace(/\/+$/, '') + '/providers', { headers: { 'X-API-Key': key }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) return { skipped: 'GenMedia answered HTTP ' + r.status + ' (key or network).' };
    return { list: (await r.json()).providers.filter((p) => p.modality === 'text' && !String(p.id).startsWith('fal:')) };
  } catch (e) { return { skipped: 'GenMedia could not be reached (' + (e.cause && e.cause.code || e.message) + '). Is the VPN on?' }; }
}

export async function build({ previous = [] } = {}) {
  const [or, gm] = await Promise.all([openrouter(), genmedia()]);
  const byKey = new Map();
  const add = (e) => {
    const k = normId(e.id); const cur = byKey.get(k);
    if (!cur) { byKey.set(k, { aliases: [], via: [], price: null, ...e }); return; }
    if (e.via.includes('openrouter') && cur.id !== e.id) { cur.aliases.push(cur.id); cur.id = e.id; }
    cur.via = [...new Set([...cur.via, ...e.via])]; cur.aliases = [...new Set([...cur.aliases, ...e.aliases])];
    for (const f of ['name', 'created', 'price']) if (cur[f] == null && e[f] != null) cur[f] = e[f];
    if (e.deprecated === false) cur.deprecated = false; if (e.preferred) cur.preferred = true;
  };
  /* GenMedia (fresh if reachable, else the snapshot's GenMedia entries) */
  const gmEntries = gm.list ? gm.list.map((p) => ({ id: p.id, name: p.display_name, vendor: /^claude/.test(p.id) ? 'Anthropic' : /^gemini/.test(p.id) ? 'Google' : /^gpt/.test(p.id) ? 'OpenAI' : 'Other', via: ['genmedia'], aliases: [], created: p.first_added || null, deprecated: Boolean(p.deprecated), preferred: Boolean(p.preferred) }))
    : previous.filter((m) => m.via.includes('genmedia')).map((m) => ({ ...m, via: ['genmedia'], price: null }));
  for (const e of gmEntries) add(e);
  /* direct */
  for (const e of DIRECT) add({ ...e, via: ['direct'], created: null, deprecated: false });
  /* OpenRouter */
  const dt = (m) => new Date(m.created * 1000).toISOString().slice(0, 10);
  const orById = new Map(or.map((m) => [m.id, m]));
  const orRows = or.filter((m) => VENDORS[m.id.split('/')[0]] && !m.id.includes(':') && !m.id.startsWith('~') && !SKIP.test(m.id) && (m.architecture?.output_modalities || ['text']).join() === 'text');
  let orOnly = 0;
  for (const m of orRows) {
    const slug = m.id.split('/')[1], vendor = VENDORS[m.id.split('/')[0]], k = normId(slug);
    const known = byKey.has(k);
    if (!known && dt(m) < KEEP_SINCE) continue;
    const base = DATED.test(slug) && orById.has(m.id.replace(DATED, '')) ? m.id.replace(DATED, '') : null;
    if (base && !known) { const bk = normId(base.split('/')[1]); if (byKey.has(bk) || orRows.some((x) => x.id === base)) { add({ id: base.split('/')[1], name: nameFromOr(orById.get(base).name), vendor, via: ['openrouter'], aliases: [m.id, slug], created: dt(orById.get(base)), deprecated: false, price: priceOf(orById.get(base)) }); continue; } }
    if (!known) orOnly++;
    add({ id: slug, name: nameFromOr(m.name), vendor, via: ['openrouter'], aliases: [m.id], created: dt(m), deprecated: false, price: priceOf(m) });
  }
  const list = [...byKey.values()].map((e) => ({ ...e, family: familyOf(e.id), aliases: [...new Set(e.aliases)].sort(), checked: TODAY }))
    .sort((a, b) => a.vendor.localeCompare(b.vendor) || String(b.created || '').localeCompare(String(a.created || '')) || a.id.localeCompare(b.id));
  return { list, notes: { genmedia: gm.skipped || `${gm.list.length} text models read`, openrouter_read: or.length, openrouter_orOnly: orOnly } };
}
function priceOf(m) { const p = m.pricing || {}; const i = perM(p.prompt), o = perM(p.completion); return i == null || o == null ? null : { in: i, out: o, cache_read: perM(p.input_cache_read), source: 'OpenRouter list price' }; }

const text = (list) => `/** The model list snapshot, written by scripts/refresh-models.mjs on ${TODAY}. Do not edit by hand: change DIRECT in the script, or refresh. */\nexport const MODELS_CHECKED = '${TODAY}';\nexport const MODELS = ${JSON.stringify(list, null, 1)};\n`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let previous = [];
  try { previous = (await import('../src/models-data.mjs')).MODELS; } catch { /* first run */ }
  const { list, notes } = await build({ previous });
  const was = new Map(previous.map((m) => [m.id, m])), now = new Map(list.map((m) => [m.id, m]));
  const added = list.filter((m) => !was.has(m.id)), gone = previous.filter((m) => !now.has(m.id));
  const changed = list.filter((m) => was.has(m.id) && JSON.stringify({ ...was.get(m.id), checked: 0 }) !== JSON.stringify({ ...m, checked: 0 }));
  console.log(`Snapshot ${previous.length} models -> ${list.length}. Added ${added.length}, removed ${gone.length}, changed ${changed.length}.`);
  console.log('Notes:', JSON.stringify(notes));
  for (const m of added.slice(0, 80)) console.log('  + ' + m.id.padEnd(34) + m.vendor.padEnd(18) + m.via.join('+'));
  for (const m of gone.slice(0, 80)) console.log('  - ' + m.id);
  for (const m of changed.slice(0, 40)) console.log('  ~ ' + m.id);
  const per = (v) => list.filter((m) => m.via.includes(v)).length;
  console.log(`Per source: genmedia ${per('genmedia')}, openrouter ${per('openrouter')}, direct ${per('direct')} (a model can be on several).`);
  if (process.argv.includes('--write')) { fs.writeFileSync(OUT, text(list)); console.log('Saved ' + path.relative(process.cwd(), OUT)); } else console.log('Nothing saved. Add --write to save.');
}
