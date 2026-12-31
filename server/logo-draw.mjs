/**
 * logo-draw.mjs - nine logos for the creator's game, nine more like the one they picked, and the finished one (2026-12-30, the design walk's last page).
 *
 * It costs real money (about $0.41 for nine, $0.12 for the finished one), so:
 *   - it is OFF unless FORGE_LOGOS=on; the local --live copy has it on (FORGE_LOGOS=off stops that). The live site cannot reach the picture service,
 *     so there the page offers its own lettered logos, which cost nothing;
 *   - FORGE_LOGO_DAILY pictures a day from everyone together, FORGE_LOGO_VISITOR presses a day for one visitor;
 *   - the page starts the nine once for a name, and every other drawing is a press. A page that was reloaded picks up the drawing that is going on
 *     (`job`), so it is never paid for twice.
 *
 * GET  /api/logo -> { on }
 * POST /api/logo { step: 'nine' | 'more' | 'finish', name, about, feel, world, look, player, foes, age, palette: ['#...'], single, image, change, why, kind, job, resume }
 *   -> one JSON object a line, as each thing is ready, so the page can show a logo the moment it is drawn:
 *      { ideas: [9] }   { i, image: 'data:image/png;base64,...' }   { i, wrong: true } (misspelt, a new one is coming)   { done: true, left }
 *   job is a word of the page's own for this drawing; with resume: true it only picks that one up, or says { ok: false, reason: 'gone' }.
 *   or { ok: false, reason: 'off' | 'busy' | 'empty' | 'unsafe' | 'daily' | 'visitor' | 'failed' } when nothing was drawn.
 * No error says where the picture service is or what it answered.
 */
import zlib from 'node:zlib';
import { clientAddress, createLimiter, genmediaBase, genmediaConfig, parseJsonReply, readJsonBody, sendJson } from './genmedia.mjs';
import { createSketchCount } from './character-sketch.mjs';
import { READ_PROMPT, clean, cleanFacts, factsPrompt, finishPrompt, nineFor, same, versionPrompt, versionsPrompt } from './logo-words.mjs';

export const LOGO_PATH = '/api/logo';
export const LOGO_MODEL = 'gpt-image-2.6-flare';
const PLAN_MODEL = 'gemini-3.8-flash', READ_MODEL = 'gemini-3.5-flash-lite';
const ONE = { size: '1536x1024', quality: 'high', background: 'transparent', output_format: 'png' };
const FINISH = { ...ONE, size: '3840x2160' };
const MAX_BODY = 6 * 1024 * 1024, MAX_REDRAWN = 3;

export const logosOn = (env = process.env, local = false) => {
  const v = String(env.FORGE_LOGOS || '').trim().toLowerCase();
  return v ? v === 'on' : Boolean(local && !env.K_SERVICE);
};

/* ------------------------------- the service ------------------------------- */

export function createStudio({ env = process.env, fetchImpl = fetch, pollMs = 600, timeoutMs = 150000 } = {}) {
  const key = () => String(env.GENMEDIA_API_KEY || '').trim();
  async function call(path, opt = {}) {
    let r;
    try { r = await fetchImpl(`${genmediaBase(env)}${path}`, { ...opt, headers: { 'X-API-Key': key(), ...(opt.headers || {}) }, signal: AbortSignal.timeout(60000) }); } catch { throw new Error('the picture service could not be reached'); }
    if (r.ok === false) throw new Error(`the picture service answered ${r.status}`);
    return r;
  }
  async function run(body) {
    const t0 = Date.now();
    const { id } = await (await call('/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ metadata: { application: 'ForgeMVP logos' }, ...body }) })).json();
    while (Date.now() - t0 < timeoutMs) {
      await new Promise((done) => { setTimeout(done, pollMs); });
      let j; try { j = await (await call(`/jobs/${id}`)).json(); } catch { continue; }
      if (j.status === 'failed') throw new Error('it was not made');
      if (j.status === 'completed') return (await call(`/media/${j.media_item_ids[0]}`)).json();
    }
    throw new Error('it took too long');
  }
  return {
    async text(model, prompt, refs = [], maxTokens = 4000) { return parseJsonReply((await run({ provider_id: model, prompt, params: { thinking_level: 'LOW', max_output_tokens: maxTokens }, ...(refs.length ? { reference_images: refs } : {}) })).text); },
    async image(prompt, params = ONE, refs = []) {
      const m = await run({ provider_id: LOGO_MODEL, prompt, params, ...(refs.length ? { reference_images: refs } : {}) });
      const d = await call(`/media/download?gcs_uri=${encodeURIComponent(m.gcsuri || m.gcs_uri)}`);
      return Buffer.from(await d.arrayBuffer());
    },
    async upload(buf) { const f = new FormData(); f.append('file', new Blob([buf], { type: 'image/png' }), 'logo.png'); return (await (await call('/media/upload', { method: 'POST', body: f })).json()).gcs_uri; }
  };
}

/* ------------------------------- a logo on grey, so that white letters can be read ------------------------------- */

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, body) { const head = Buffer.from(type, 'latin1'), out = Buffer.alloc(12 + body.length); out.writeUInt32BE(body.length, 0); head.copy(out, 4); body.copy(out, 8); out.writeUInt32BE(crc(out.subarray(4, 8 + body.length)), 8 + body.length); return out; }

/** An RGBA PNG laid on middle grey and made smaller, as an RGB PNG. The picture itself when it cannot be read. */
export function onGrey(buf, step = 2, grey = 110) {
  if (!Buffer.isBuffer(buf) || buf.length < 60 || buf.readUInt32BE(0) !== 0x89504e47 || buf[24] !== 8 || buf[25] !== 6 || buf[28] !== 0) return buf;
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20), data = [];
  if (w * h > 12e6) return buf;
  for (let at = 8; at + 12 <= buf.length;) { const n = buf.readUInt32BE(at); if (buf.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(buf.subarray(at + 8, at + 8 + n)); at += 12 + n; }
  let raw; try { raw = zlib.inflateSync(Buffer.concat(data)); } catch { return buf; }
  const row = w * 4, W = Math.floor(w / step), H = Math.floor(h / step), out = Buffer.alloc((W * 3 + 1) * H);
  if (raw.length < (row + 1) * h) return buf;
  let prev = new Uint8Array(row);
  for (let y = 0; y < h; y += 1) {
    const kind = raw[y * (row + 1)], line = Uint8Array.from(raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1)));
    for (let i = 0; i < row; i += 1) {
      const a = i >= 4 ? line[i - 4] : 0, b = prev[i], c = i >= 4 ? prev[i - 4] : 0;
      if (kind === 1) line[i] += a; else if (kind === 2) line[i] += b; else if (kind === 3) line[i] += (a + b) >> 1;
      else if (kind === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); line[i] += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
    }
    prev = line;
    if (y % step || y / step >= H) continue;
    for (let x = 0, o = (y / step) * (W * 3 + 1) + 1; x < W; x += 1) { const i = x * step * 4, al = line[i + 3] / 255; for (let k = 0; k < 3; k += 1) out[o++] = Math.round(line[i + k] * al + grey * (1 - al)); }
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([buf.subarray(0, 8), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(out, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

/* ------------------------------- the three presses ------------------------------- */

/** What the page sent, made safe. null when there is no name. */
export function cleanLogoAsk(b) {
  const o = { name: clean(b && b.name, 32) };
  if (!/[\p{L}\p{N}]/u.test(o.name)) return null;
  for (const [k, n] of [['about', 400], ['feel', 80], ['world', 240], ['look', 240], ['player', 240], ['foes', 240], ['change', 200], ['why', 300], ['kind', 80]]) o[k] = clean(b[k], n);
  o.palette = (Array.isArray(b.palette) ? b.palette : []).filter((x) => /^#[0-9a-f]{6}$/i.test(String(x))).slice(0, 6);
  if (o.palette.length < 3) o.palette = ['#101014', '#2F6FED', '#F5F7FA', '#FFB020'];
  o.single = b.single === true;
  o.age = [3, 7, 12, 16, 18].includes(b.age) ? b.age : 12;
  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ''));
  o.image = m ? Buffer.from(m[1], 'base64') : null;
  if (o.image && (o.image.length < 60 || o.image.readUInt32BE(0) !== 0x89504e47)) o.image = null;
  return o;
}

export function createLogoDraw({ env = process.env, local = false, fetchImpl = fetch, pollMs = 600, limits = null, studio = createStudio({ env, fetchImpl, pollMs }) } = {}) {
  const counter = limits || createSketchCount({ daily: Number(env.FORGE_LOGO_DAILY) || 400, visitor: Number(env.FORGE_LOGO_VISITOR) || (local ? 25 : 3) });
  const on = () => { const c = genmediaConfig(env, 'read'); return logosOn(env, local) && c.ready && c.provider === 'genmedia'; };
  const twice = async (fn) => { try { return await fn(); } catch { return fn(); } };
  const png = (b) => `data:image/png;base64,${b.toString('base64')}`;
  const allowed = async () => !(await counter.again()).stop;

  /** Draws every ask at once and says each as it comes. A misspelt one is drawn once more, for up to three of them. */
  async function drawAll(name, asks, params, refs, say) {
    let redrawn = 0, drawn = 0;
    const draw = async (ask) => { if (!(await allowed())) return null; return studio.image(ask, params, refs); };
    const wrong = async (b) => { try { const r = await studio.text(READ_MODEL, READ_PROMPT, [await studio.upload(onGrey(b, params === FINISH ? 5 : 2))], 1000); return Boolean(r && r.read) && !same(r.read, name); } catch { return false; } };
    await Promise.all(asks.map(async (ask, i) => {
      let b = null;
      try { b = await twice(() => draw(ask)); } catch (e) { console.error('[logo]', e.message); }
      if (!b) { say({ i, image: null }); return; }
      drawn += 1;
      say({ i, image: png(b) });
      if (!(await wrong(b)) || redrawn >= MAX_REDRAWN) return;
      redrawn += 1;
      say({ i, wrong: true });
      try { const again = await draw(ask); say({ i, image: again && !(await wrong(again)) ? png(again) : png(b) }); } catch { say({ i, image: png(b) }); }
    }));
    return drawn;
  }

  return {
    status: () => ({ on: on() }),
    /** say(line) is told each thing as it is ready. Resolves to the last line. */
    async make(body, who, say) {
      if (!on()) return { ok: false, reason: 'off' };
      const step = ['nine', 'more', 'finish'].includes(body && body.step) ? body.step : null;
      const o = cleanLogoAsk(body);
      if (!step || !o || (step !== 'nine' && !o.image)) return { ok: false, reason: 'empty' };
      const took = await counter.take(who);
      if (took.stop) return { ok: false, reason: took.stop };
      let asks, params = ONE, refs = [];
      if (step === 'nine') {
        let no = false;
        const facts = await twice(async () => { const r = await studio.text(PLAN_MODEL, factsPrompt(o)); if (r && r.no === true) { no = true; return null; } const f = cleanFacts(r, o.name); if (!f) throw new Error('the facts came back incomplete'); return f; });
        if (no) return { ok: false, reason: 'unsafe' };
        const nine = nineFor(facts);
        say({ ideas: nine.map((x) => x.idea) });
        asks = nine.map((x) => x.ask);
      } else {
        refs = [await studio.upload(o.image)];
        if (step === 'finish') { asks = [finishPrompt(o)]; params = FINISH; } else {
          const list = await twice(async () => { const r = await studio.text(PLAN_MODEL, versionsPrompt(o, o.change), refs, 6000), l = r && r.logos; if (!Array.isArray(l) || l.length < 9 || l.some((x) => !x || !x.brief)) throw new Error('the versions came back incomplete'); return l.slice(0, 9); });
          say({ ideas: list.map((x) => clean(x.idea, 70).replace(/\.$/, '')) });
          asks = list.map((x) => versionPrompt(o, clean(x.brief, 600)));
        }
      }
      const drawn = await drawAll(o.name, asks, params, refs, say);
      return drawn ? { done: true, left: took.left } : { ok: false, reason: 'failed' };
    }
  };
}

export function createLogoHandler(options = {}) {
  const maker = options.maker || createLogoDraw(options);
  const limiter = options.limiter || createLimiter({ perMinute: 6 });
  /* Drawings going on or just done: { lines, tell: who is reading along }. Kept a few minutes, and only a few: nine logos are some 15 MB. */
  const jobs = new Map(), KEEP = options.keepMs || 4 * 60000;
  return async (req, res) => {
    if (req.method === 'GET') return sendJson(res, 200, maker.status());
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Use POST.' });
    if (!maker.status().on) return sendJson(res, 200, { ok: false, reason: 'off' });
    const who = clientAddress(req);
    const { body, error, status } = await readJsonBody(req, MAX_BODY);
    if (error) return sendJson(res, status, { ok: false, error });
    const word = /^[\w-]{8,40}$/.test(String((body || {}).job || '')) ? `${who} ${body.job}` : '';
    let job = word ? jobs.get(word) : null;
    if (!job) {
      if (body && body.resume === true) return sendJson(res, 200, { ok: false, reason: 'gone' });
      if (!limiter(who)) return sendJson(res, 200, { ok: false, reason: 'busy' });
      job = { lines: [], tell: new Set(), over: null };
      if (word) { jobs.set(word, job); while (jobs.size > 6) { const old = [...jobs].find(([, x]) => x.over); if (!old) break; jobs.delete(old[0]); } }
      const mine = job;
      const say = (x) => { mine.lines.push(x); for (const t of mine.tell) t(x); };
      job.end = maker.make(body || {}, who, say).catch((e) => { console.error('[logo]', e.message); return { ok: false, reason: 'failed' }; })
        .then((last) => { mine.over = last; if (word) { const t = setTimeout(() => jobs.delete(word), KEEP); if (t.unref) t.unref(); } return last; });
    }
    let open = false;
    const write = (x) => { if (res.destroyed) return; if (!open) { open = true; res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' }); } res.write(`${JSON.stringify(x)}\n`); };
    for (const x of job.lines) write(x);
    job.tell.add(write);
    const last = await job.end;
    job.tell.delete(write);
    if (!open) return sendJson(res, 200, last);
    write(last);
    return res.end();
  };
}
