// Sends question.md to each text model via the GenMedia API (key from env GENMEDIA_API_KEY only, never printed).
// node support/ai-fill/run-panel.mjs model1 model2 ...   -> replies/<model>.md
import fs from 'node:fs';
const BASE = (process.env.GENMEDIA_BASE_URL || '').replace(/\/+$/, '');
const KEY = process.env.GENMEDIA_API_KEY;
if (!KEY || !BASE) { console.log('GENMEDIA_API_KEY and GENMEDIA_BASE_URL must be set in this process'); process.exit(1); }
const H = { 'X-API-Key': KEY, 'Content-Type': 'application/json' };
const dir = new URL('./', import.meta.url);
fs.mkdirSync(new URL('replies/', dir), { recursive: true });
const q = fs.readFileSync(new URL('question.md', dir), 'utf8');
async function text(provider_id, prompt) {
  const r = await fetch(BASE + '/generate', { method: 'POST', headers: H, body: JSON.stringify({ provider_id, prompt, params: { max_output_tokens: 12000 }, metadata: { application: 'ForgeMVP-ai-fill-panel' } }) });
  if (!r.ok) throw new Error('generate ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const { id } = await r.json();
  const t0 = Date.now();
  while (Date.now() - t0 < 600000) {
    await new Promise((s) => setTimeout(s, 4000));
    const j = await (await fetch(BASE + '/jobs/' + id, { headers: H })).json();
    if (j.status === 'completed') return (await (await fetch(BASE + '/media/' + j.media_item_ids[0], { headers: H })).json()).text;
    if (j.status === 'failed') throw new Error('failed ' + JSON.stringify(j).slice(0, 200));
  }
  throw new Error('timeout');
}
await Promise.all(process.argv.slice(2).map(async (m) => {
  const t0 = Date.now();
  try { const t = await text(m, q); fs.writeFileSync(new URL(`replies/${m}.md`, dir), t); console.log('ok', m, t.length, 'chars', Math.round((Date.now() - t0) / 1000) + 's'); }
  catch (e) { console.log('FAIL', m, String(e.message).slice(0, 200)); }
}));
