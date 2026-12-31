/**
 * logo-draw.mjs - six logos for the creator's game, six more like the one they picked, and the finished one (2026-12-31, the design walk's logo page).
 *
 * GPT Image 2.6 Flare draws all of it. Six logos are ONE picture, cut apart here (logo-cut.mjs): four in one ink and two in the game's colours, each a
 * fixed kind (logo-words.mjs). About $0.07 a set and half a minute, with the plan and both spelling checks. "More like this" is such a sheet too, made
 * from the picked logo, and the finished one is that logo again, large.
 *
 * Every name is read twice, on a dark ground and on a white one: each lets through what the other shows, and together they found every mistake of a test
 * with none of 42 good logos refused (a stronger reader on one ground missed some, and took up to 28 seconds). A flat one is also asked about letter by letter. A logo that is misspelt, has a letter of its neighbour beside it, touches its neighbour or cannot be cut out is
 * never shown: it is drawn again by itself, once, for two of a set at most, and if that is wrong too the set shows without it.
 *
 * It costs real money, so:
 *   - FORGE_LOGOS is the switch: 'on' draws, anything else does not, and without it nothing is drawn. Only the local --live copy draws without being told
 *     (FORGE_LOGOS=off stops that). Where it is off, or past a limit, the page offers its own lettered logos, which cost nothing;
 *   - everyone together has FORGE_LOGO_DOLLARS a day (4). What a press can cost at most is set aside before it starts and put right when it is done, so
 *     presses at the same moment cannot go over together. The count is one small file in the site's own storage bucket (FEEDBACK_BUCKET), so it
 *     holds over restarts and over several copies of the server; a live copy without a bucket, or that cannot read it, does not draw;
 *   - one visitor has FORGE_LOGO_FIRST first sets a day (3), FORGE_LOGO_MORE more-like-this (2) and FORGE_LOGO_FINISH finished ones (1);
 *   - the page starts the first set once for a name, and every other drawing is a press. A page that was reloaded picks up the drawing that is going on
 *     (`job`), so it is never paid for twice.
 * Which service draws follows the site's own provider switch (genmedia.mjs): GenMedia, or OpenRouter, and that one only on the live site (K_SERVICE).
 *
 * GET  /api/logo -> { on }
 * POST /api/logo { step: 'first' | 'more' | 'finish', name, about, feel, world, look, player, foes, age, palette: ['#...'], single, image, style, mono, shown, seen, change, why, kind, job, resume }
 *   style and mono: how the picked logo was made, as it was sent; shown and seen: the ways and ideas this game was shown before.
 *   -> one JSON object a line, as each thing is ready:
 *      { ideas: [6] }   { i, wrong: 'letters' | 'cut' } (not shown, it is drawn again)   { i, image: null } (it did not come out)   { done: true, left }
 *      { i, image: 'data:image/png;base64,...', style: 'ink' | 'flat' | 'full', mono, way }. ink is white on nothing: the page turns it black on a pale ground.
 *   job is a word of the page's own for this drawing; with resume: true it only picks that one up, or says { ok: false, reason: 'gone' }.
 *   or { ok: false, reason: 'off' | 'busy' | 'empty' | 'unsafe' | 'daily' | 'visitor' | 'more' | 'finish' | 'failed' } when nothing was drawn.
 * No error or log line says where the picture service is, what it answered, or anything of a key.
 */
import crypto from 'node:crypto';
import { clientAddress, createLimiter, genmediaBase, genmediaConfig, parseJsonReply, readJsonBody, sendJson } from './genmedia.mjs';
import { bucketStore } from './feedback.mjs';
import { cutSheet, oneInk, onBlack, onGrey, onPaper, solid } from './logo-cut.mjs';
import { KINDS, READ_PROMPT, clean, finishPrompt, inkOf, letterColour, lostLetter, moreOnePrompt, moreSheetPrompt, onePrompt, outlinePrompt, planPrompt, same, sheetPrompt, stepsFor, strayLetter, versionsPrompt, waysFor } from './logo-words.mjs';

export const LOGO_PATH = '/api/logo';
export const LOGO_MODEL = 'gpt-image-2.6-flare', LOGOS = 6;
const PLAN_MODEL = 'gemini-3.8-flash', READ_MODEL = 'gemini-3.5-flash-lite';
const SHEET = { size: '1536x1024', quality: 'high' }, ALONE = { size: '1024x1024', quality: 'medium' }, FINISH = { size: '3840x2160', quality: 'high' };
/* The same as a shape, for a service that turns the size in pixels down. */
const SHAPE = { '1536x1024': '3:2', '1024x1024': '1:1', '3840x2160': '16:9' };
const MAX_BODY = 6 * 1024 * 1024;
/* How many of a set are drawn again, so that a press cannot creep up. */
const REDRAWN = 2;
/* A sheet with fewer good logos than this is drawn again whole, once: cheaper than one by one. */
const ENOUGH = 4;
/* Dollars, as listed on 31 December 2026: used where the service does not say itself what a call cost. more: with the picked logo sent along. */
const COST = { sheet: 0.05, more: 0.06, one: 0.02, finish: 0.13, plan: 0.01, read: 0.0007 };
const READ = 3 * COST.read, up = (v) => Math.ceil(v * 100 - 1e-6) / 100, SET = (sheet) => up(2 * COST.plan + 2 * sheet + REDRAWN * COST.one + (LOGOS + REDRAWN) * READ);
/** The most one press can cost, everything that may be done twice included: set aside before it starts. */
export const MOST = { first: SET(COST.sheet), more: SET(COST.more), finish: up(3 * COST.finish + 2 * READ) };

export const logosOn = (env = process.env, local = false) => {
  const v = String(env.FORGE_LOGOS || '').trim().toLowerCase();
  return v ? v === 'on' : Boolean(local && !env.K_SERVICE);
};

/* ------------------------------- the two services ------------------------------- */

/* text and image take a last argument, paid(dollars), called when the service says what it cost. */
function genmediaStudio({ env, fetchImpl, pollMs, timeoutMs }) {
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
    throw Object.assign(new Error('it took too long'), { mayCost: true });
  }
  return {
    async text(model, prompt, refs = [], maxTokens = 4000) { return parseJsonReply((await run({ provider_id: model, prompt, params: { thinking_level: 'LOW', max_output_tokens: maxTokens }, ...(refs.length ? { reference_images: refs } : {}) })).text); },
    async image(prompt, params, refs = []) {
      const m = await run({ prompt, provider_id: LOGO_MODEL, params: { ...params, background: 'transparent', output_format: 'png' }, ...(refs.length ? { reference_images: refs } : {}) });
      const d = await call(`/media/download?gcs_uri=${encodeURIComponent(m.gcsuri || m.gcs_uri)}`);
      return Buffer.from(await d.arrayBuffer());
    },
    async upload(buf) { const f = new FormData(); f.append('file', new Blob([buf], { type: 'image/png' }), 'logo.png'); return (await (await call('/media/upload', { method: 'POST', body: f })).json()).gcs_uri; }
  };
}

/* Only ever on the live site: createStudio does not hand it out anywhere else. */
function openrouterStudio({ env, fetchImpl, timeoutMs }) {
  async function call(path, body, paid) {
    let r;
    try {
      r = await fetchImpl(`https://openrouter.ai/api/v1${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${String(env.OPENROUTER_API_KEY || '').trim()}`, 'X-Title': 'ForgeMVP logos' }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
    } catch (e) { throw Object.assign(new Error('the picture service could not be reached'), { mayCost: Boolean(e && e.name === 'TimeoutError') }); }
    /* 402 and 403: the account or the key has nothing left to spend. */
    if (r.ok === false) throw Object.assign(new Error(`the picture service answered ${r.status}`), { status: r.status, spent: r.status === 402 || r.status === 403 });
    let j; try { j = await r.json(); } catch { throw Object.assign(new Error('the picture service sent something unreadable'), { mayCost: true }); }
    const cost = j && j.usage && j.usage.cost;
    if (paid && Number.isFinite(cost)) paid(cost);
    return j;
  }
  const seen = (url) => ({ type: 'image_url', image_url: { url } });
  return {
    async text(model, prompt, refs = [], maxTokens = 4000, paid = null) {
      const j = await call('/chat/completions', { model: `google/${model}`, max_tokens: maxTokens, reasoning: { effort: 'low' }, usage: { include: true }, messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, ...refs.map(seen)] }] }, paid);
      return parseJsonReply(((((j.choices || [])[0] || {}).message) || {}).content || '');
    },
    async image(prompt, params, refs = [], paid = null) {
      const flare = { model: `openai/${LOGO_MODEL}`, prompt, quality: params.quality, background: 'transparent', output_format: 'png', ...(refs.length ? { input_references: refs.map(seen) } : {}) };
      let j;
      /* This family takes pixels in `size` (its guide, 2026-12-31), but its listing names shapes only. A field that is turned down costs nothing: the shape is
         asked for then, which gives 1536 by 1024 for the sheet, and after that nothing but the words. */
      try { j = await call('/images', { ...flare, size: params.size }, paid); } catch (e) {
        if (e.status !== 400) throw e;
        try { j = await call('/images', { ...flare, aspect_ratio: SHAPE[params.size] }, paid); } catch (e2) { if (e2.status !== 400) throw e2; const { quality, ...bare } = flare; j = await call('/images', bare, paid); }
      }
      const b = ((j.data || [])[0] || {}).b64_json;
      if (!b) throw Object.assign(new Error('no picture came back'), { mayCost: true });
      return Buffer.from(b, 'base64');
    },
    async upload(buf) { return `data:image/png;base64,${buf.toString('base64')}`; }
  };
}

/** The service this server may draw with, or null. */
export function createStudio({ env = process.env, fetchImpl = fetch, pollMs = 600, timeoutMs = 150000 } = {}) {
  const c = genmediaConfig(env, 'read');
  if (!c.ready) return null;
  if (c.provider === 'genmedia') return genmediaStudio({ env, fetchImpl, pollMs, timeoutMs });
  return env.K_SERVICE ? openrouterStudio({ env, fetchImpl, timeoutMs }) : null;
}

/* ------------------------------- the money ------------------------------- */

const cents = (v) => Math.round(v * 1e5) / 1e5;
/**
 * What was spent today by everyone, and how often each visitor pressed. shared: a store with read() and write(list, generation), for more than one server.
 * A visitor is a code made for that day, never an address.
 */
export function createMoneyCount({ dollars = 4, visitor = { first: 3, more: 2, finish: 1 }, shared = null, now = () => Date.now(), waitMs = 400 } = {}) {
  let own = null;
  const today = () => new Date(now()).toISOString().slice(0, 10);
  const change = async (fn, tries = 6) => {
    for (let i = 0; i < tries; i += 1) {
      const day = today();
      if (!shared) { if (!own || own.day !== day) own = { day, spent: 0, by: {} }; return fn(own, day); }
      let got; try { got = await shared.read(); } catch (e) { if (i === tries - 1) throw e; await new Promise((done) => { setTimeout(done, waitMs * (i + 1)); }); continue; }
      const c = got.list && got.list.day === day ? { day, spent: Number(got.list.spent) || 0, by: { ...got.list.by } } : { day, spent: 0, by: {} };
      const out = fn(c, day);
      if (out.stop || out.same) return out;
      /* Somebody else wrote first, or the store asks for a moment between two writes. */
      let ok = false; try { ok = await shared.write(c, got.generation); } catch { ok = false; }
      if (ok) return out;
      await new Promise((done) => { setTimeout(done, waitMs * (i + 1) * (0.6 + Math.random())); });
    }
    throw new Error('the logo count could not be kept');
  };
  return {
    /** Sets the most a press can cost aside: { ok, left, day } or { stop: 'daily' | 'visitor' | 'more' | 'finish' }. */
    take: (who, step) => change((c, day) => {
      const k = crypto.createHash('sha256').update(`${day}|logo|${who}`).digest('hex').slice(0, 16), mine = { ...(c.by[k] || {}) };
      if ((mine[step] || 0) >= visitor[step]) return { stop: step === 'first' ? 'visitor' : step };
      if (c.spent + MOST[step] > dollars + 1e-9) return { stop: 'daily' };
      c.spent = cents(c.spent + MOST[step]); mine[step] = (mine[step] || 0) + 1; c.by[k] = mine;
      return { ok: true, left: visitor[step] - mine[step], day };
    }),
    /** The press is done and cost this much. If it cannot be written the full amount stays set aside, never less. */
    settle: (took, step, cost) => change((c, day) => { if (day !== took.day) return { same: true }; c.spent = cents(Math.max(0, c.spent - MOST[step] + cost)); return { ok: true }; }).catch(() => ({ ok: false })),
    spent: () => change((c) => ({ same: true, spent: c.spent }))
  };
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
  o.style = ['ink', 'flat', 'full'].includes(b.style) ? b.style : 'full';
  o.mono = o.style === 'ink' || b.mono === true;
  o.shown = (Array.isArray(b.shown) ? b.shown : []).filter((x) => /^[a-z]+-\d{1,2}$/.test(String(x))).slice(-80);
  o.seen = (Array.isArray(b.seen) ? b.seen : []).map((x) => clean(x, 70)).filter(Boolean).slice(-24);
  o.age = [3, 7, 12, 16, 18].includes(b.age) ? b.age : 12;
  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ''));
  o.image = m ? Buffer.from(m[1], 'base64') : null;
  if (o.image && (o.image.length < 60 || o.image.readUInt32BE(0) !== 0x89504e47)) o.image = null;
  return o;
}

const num = (v, or) => { const n = Number(v); return String(v ?? '').trim() !== '' && Number.isFinite(n) && n >= 0 ? n : or; };

export function createLogoDraw({ env = process.env, local = false, fetchImpl = fetch, pollMs = 600, limits = null, shared = null, studio = createStudio({ env, fetchImpl, pollMs }) } = {}) {
  const live = Boolean(env.K_SERVICE), store = shared || (env.FEEDBACK_BUCKET ? bucketStore(env.FEEDBACK_BUCKET, { fetchImpl, object: 'logo-count.json' }) : null), easy = local && !live;
  const counter = limits || createMoneyCount({ shared: store, dollars: num(env.FORGE_LOGO_DOLLARS, easy ? 15 : 4), visitor: { first: num(env.FORGE_LOGO_FIRST, easy ? 40 : 3), more: num(env.FORGE_LOGO_MORE, easy ? 25 : 2), finish: num(env.FORGE_LOGO_FINISH, easy ? 25 : 1) } });
  /* A count that a restart forgets is no stop: a live server without its store does not draw. */
  const on = () => logosOn(env, local) && Boolean(studio) && genmediaConfig(env, 'read').ready && (!live || Boolean(store || limits));
  const twice = async (fn) => { try { return await fn(); } catch (e) { if (e && e.spent) throw e; return fn(); } };
  const png = (b) => `data:image/png;base64,${b.toString('base64')}`;

  /** What a press has cost so far: what the service says, or the list price. A call that failed is not billed, unless we stopped waiting for it. */
  const purse = () => {
    const t0 = Date.now();
    const p = { cost: 0, out: false, took: [], mark(what) { p.took.push(`${what} ${Math.round((Date.now() - t0) / 1000)}s`); }, async pay(price, fn) { let said = null; try { const got = await fn((v) => { said = v; }); p.cost += said ?? price; return got; } catch (e) { if (said !== null) p.cost += said; else if (e && e.mayCost) p.cost += price; if (e && e.spent) p.out = true; throw e; } } };
    return p;
  };

  /** A flat logo with clean edges, and one in one ink as pure white; an illustrated one as it came. */
  const tidy = (b, style) => (style === 'ink' ? oneInk(b) : style === 'flat' ? solid(b) : null) || b;

  /** Is the name wrong? Read on dark and on white at once, and a flat one asked about letter by letter; a reading that does not come has no say. One in one ink is white on nothing, so black on the white ground. */
  async function misspelt(b, style, name, p, step = 1) {
    const ink = style === 'ink', dark = () => onGrey(b, step, 22), white = () => (ink ? onGrey(onBlack(b), step, 255) : onGrey(b, step, 243)), blind = (r) => Boolean(r && r.read) && (!same(r.read, name) || strayLetter(r));
    const ask = async (on, prompt, wrong) => { try { const seen = await studio.upload(on()); return wrong(await p.pay(COST.read, (paid) => studio.text(READ_MODEL, prompt, [seen], 2000, paid))); } catch { return false; } };
    return (await Promise.all([ask(dark, READ_PROMPT, blind), ask(white, READ_PROMPT, blind), ...(style === 'flat' ? [ask(white, outlinePrompt(name), lostLetter)] : [])])).some(Boolean);
  }

  /** One sheet of six, cut, read and said. job: { sheet: the request, alone(i): the request for one, looks: [{ style, mono, way }], refs, price } */
  async function drawSheet(o, job, p, say) {
    let cut = null, last = null;
    const good = (l) => (l ? l.filter((x) => x.png).length : -1);
    for (let i = 0; i < 2 && good(cut) < ENOUGH; i += 1) {
      try { const now = cutSheet(await p.pay(job.price, (paid) => studio.image(job.sheet, SHEET, job.refs, paid))); if (good(now) > good(cut)) cut = now; } catch (e) { if (e && e.spent) throw e; last = e; }
    }
    p.mark('drawn');
    if (!cut) throw last || new Error('the sheet was not see-through');
    let drawn = 0, again = 0;
    const made = (i, b) => tidy(b, job.looks[i].style), show = (i, b) => { drawn += 1; say({ i, image: png(b), ...job.looks[i] }); };
    const read = await Promise.all(cut.map(async (x, i) => { const b = x.png ? made(i, x.png) : null; return { b, wrong: b ? (await misspelt(b, job.looks[i].style, o.name, p) ? 'letters' : '') : 'cut' }; }));
    p.mark('read');
    read.forEach((x, i) => { if (!x.wrong) show(i, x.b); });
    await Promise.all(read.map(async (x, i) => {
      if (!x.wrong) return;
      if (again >= REDRAWN) { say({ i, image: null }); return; }
      again += 1; say({ i, wrong: x.wrong });
      let b = null;
      try { const [one] = cutSheet(await p.pay(COST.one, (paid) => studio.image(job.alone(i), ALONE, job.refs, paid)), 1, 1) || []; b = one && one.png ? made(i, one.png) : null; if (b && await misspelt(b, job.looks[i].style, o.name, p, 2)) b = null; } catch (e) { console.error('[logo]', e.message); b = null; }
      if (b) show(i, b); else say({ i, image: null });
    }));
    return drawn;
  }

  /** What both kinds of plan must have: six briefs. */
  const six = (r) => { const l = r && r.logos; if (!Array.isArray(l) || l.length < LOGOS || l.some((x) => !x || !x.brief)) throw new Error('the plan came back incomplete'); return l.slice(0, LOGOS).map((x) => ({ way: String(x.way || '').trim().toLowerCase()[0], idea: clean(x.idea, 70).replace(/\.$/, ''), brief: clean(x.brief, 600) })); };

  async function first(o, p, say) {
    const ways = KINDS.map(([k]) => waysFor(k, o.name, o.shown)), ink = inkOf(o), mono = !letterColour(o.palette, o.single);
    const plan = await twice(async () => { const r = await p.pay(COST.plan, (paid) => studio.text(PLAN_MODEL, planPrompt(o, ways, o.seen), [], 6000, paid)); return r && r.no === true ? null : { line: clean(r && r.line, 260), logos: six(r) }; });
    if (!plan) return null;
    p.mark('planned'); say({ ideas: plan.logos.map((x) => x.idea) });
    const looks = plan.logos.map((x, i) => ({ style: ink.includes(i) ? 'ink' : i === 1 ? 'flat' : 'full', mono: mono || ink.includes(i), way: (ways[i]['abc'.indexOf(x.way || '-')] || ways[i][0]).id }));
    return drawSheet(o, { sheet: sheetPrompt(o, plan), alone: (i) => onePrompt(o, plan, i), looks, refs: [], price: COST.sheet }, p, say);
  }

  async function more(o, p, say, refs) {
    const plan = await twice(async () => { const r = await p.pay(COST.plan, (paid) => studio.text(PLAN_MODEL, versionsPrompt(o, o.change), refs, 6000, paid)); return { colour: Boolean(o.change) && r && r.colour === true, logos: six(r) }; });
    p.mark('planned'); say({ ideas: plan.logos.map((x) => x.idea) });
    const looks = stepsFor(o.style).map(([, , style]) => ({ style: style === 'ink' && plan.colour ? 'flat' : style, mono: style === 'ink' ? !plan.colour : o.mono && !plan.colour }));
    return drawSheet(o, { sheet: moreSheetPrompt(o, plan), alone: (i) => moreOnePrompt(o, plan, i), looks, refs, price: COST.more }, p, say);
  }

  /** The picked one again, large. A misspelt one is drawn once more; if that is no better the first stays, as the picked one was right. */
  async function finish(o, p, say, refs) {
    const look = { style: o.style, mono: o.mono }, draw = async () => { const b = await p.pay(COST.finish, (paid) => studio.image(finishPrompt(o), FINISH, refs, paid)); return tidy(b, o.style); };
    const b = await twice(draw);
    if (!(await misspelt(b, o.style, o.name, p, 5))) { say({ i: 0, image: png(b), ...look }); return 1; }
    say({ i: 0, wrong: 'letters' });
    let next = null; try { next = await draw(); if (await misspelt(next, o.style, o.name, p, 5)) next = null; } catch { next = null; }
    say({ i: 0, image: png(next || b), ...look });
    return 1;
  }

  async function work(step, o, p, say) {
    if (step === 'first') { const n = await first(o, p, say); return n === null ? { ok: false, reason: 'unsafe' } : n ? null : { ok: false, reason: 'failed' }; }
    const refs = [await studio.upload(o.style === 'full' ? o.image : onPaper(o.image, o.style === 'ink'))];
    return (await (step === 'finish' ? finish : more)(o, p, say, refs)) ? null : { ok: false, reason: 'failed' };
  }

  return {
    status: () => ({ on: on() }),
    /** say(line) is told each thing as it is ready. Resolves to the last line. */
    async make(body, who, say) {
      if (!on()) return { ok: false, reason: 'off' };
      /* 'nine' is what a page from before the change still asks for. */
      const said = body && body.step === 'nine' ? 'first' : body && body.step, step = ['first', 'more', 'finish'].includes(said) ? said : null;
      const o = cleanLogoAsk(body);
      if (!step || !o || (step !== 'first' && !o.image)) return { ok: false, reason: 'empty' };
      let took; try { took = await counter.take(who, step); } catch (e) { console.error('[logo]', e.message); return { ok: false, reason: 'off' }; }
      if (took.stop) return { ok: false, reason: took.stop };
      const p = purse();
      let end = null;
      try { end = await work(step, o, p, say); } catch (e) { console.error('[logo]', e.message); end = { ok: false, reason: 'failed' }; } finally { await counter.settle(took, step, p.cost); }
      console.log(`[logo] ${step} cost $${p.cost.toFixed(4)}${p.took.length ? `, ${p.took.join(', ')}` : ''}`);
      return end ? (p.out ? { ok: false, reason: 'daily' } : end) : { done: true, left: took.left };
    }
  };
}

export function createLogoHandler(options = {}) {
  const maker = options.maker || createLogoDraw(options);
  const limiter = options.limiter || createLimiter({ perMinute: 6 });
  /* Drawings going on or just done: { lines, tell: who is reading along }. Kept a few minutes, and only a few: six logos are some 5 MB, more of them 10. */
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
