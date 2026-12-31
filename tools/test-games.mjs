/**
 * The test games: plays made-up games, in the words people really type, through the real guide from the description to the colours page, and
 * marks every answer Forge showed against a key written from the words alone (tests/bench/test-games.json). Run it before and after a change
 * to how Forge reads or suggests, and compare the two scores.
 *
 *   node tools/test-games.mjs --tag before
 *   node tools/test-games.mjs --tag after --against before
 *   node tools/test-games.mjs --only nans-allotment,duck-count
 *
 * --tag      the name the score is saved under;  --against  an earlier one to compare with, game by game
 * --only     some of the games;  --at-once  how many play together (3)
 * --base     a site that is running already, instead of a private one on port 8818
 * --keep     also save what every page showed
 *
 * Needs Chrome, the company network, and GENMEDIA_API_KEY with GENMEDIA_BASE_URL in the environment or the address in .local/settings.ini
 * (never printed or stored). Text only, about a dollar for the lot: the sketches are off, so no picture is drawn, and OpenRouter is never used.
 * Not more than 24 idea requests a minute. Saved in .local/test-games/ (git-ignored). An AI answers differently each time, so one or two
 * points up or down between runs mean nothing: read the misses.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Browser } from './autotest-bot.mjs';
import { contradictionsIn } from '../public/js/route/facts.js';
import { v2Resolve } from '../public/js/route/v2-route.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8818;
const IDEAS_A_MINUTE = 24;
/** The most idea requests one game makes on "Set the scene". */
const IDEAS_A_GAME = 5;
const IDEAS = /\/api\/(?:scene-ideas|character-ideas)/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const js = JSON.stringify;

/* ------------------------------- the marks ------------------------------- */

const ROW_OF = { character: 'cast' };
const archFile = (f) => JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'architecture', f), 'utf8'));
const ARCH = { qdata: archFile('questions.json'), core: archFile('core.json'), sheets: archFile('question-answers.json') };
/**
 * One game marked: [{ game, topic, level, want, shown, source, ok }]. `g` is the game with its key, `r` what the robot saw. A fact is "stated",
 * "strongly implied" or "open" (Forge may guess, but never says "You said"). `boxes` are what must stand in a box on "Set the scene", `never`
 * what no page may say.
 */
export function markGame(g, r) {
  const page = (h) => r.pages.filter((p) => p && p.hash.includes(h)).pop() || {};
  const found = page('found'), rev = page('review'), scene = page('world').scene || {}, d = found.state || {}, v = (d.route || {}).v2 || { answers: {} };
  const rowIn = (p, k) => (p.rows || []).find((x) => x.key === k);
  const out = [];
  const add = (x, m) => out.push({ game: g.id, topic: x.topic, level: x.level, want: x.want, ...m });
  for (const x of g.facts) {
    let shown = '', source = null, ok = null;
    if (x.topic === 'age') { shown = page('age').suggested || 'nothing'; source = 'Suggested'; ok = x.ids.includes(shown); }
    else if (x.topic === 'feeling') {
      /* `ids` are the feelings it may suggest first, `not` the ones it may never suggest: the start of their names. */
      const got = page('feel').suggested || [], is = (name, ids) => ids.some((id) => String(name || '').startsWith(id));
      shown = got.join(' / ') || 'none suggested'; source = 'Suggested';
      ok = (!x.ids || is(got[0], x.ids)) && !got.some((n) => is(n, x.not || []));
    } else if (x.topic === 'gender') {
      const y = scene.gender;
      shown = y && y.shown ? (y.on || 'nothing chosen') : 'not asked';
      source = y && y.on ? (y.guess ? 'Guess' : 'You said') : 'Asked';
      ok = x.ids ? x.ids.includes(String(y && y.on).toLowerCase()) : source !== 'You said';
    } else if (['setting', 'subject', 'character', 'artStyle', 'light'].includes(x.topic)) {
      const y = rowIn(found, ROW_OF[x.topic] || x.topic);
      shown = y ? y.answer : 'nothing';
      source = y ? y.source : null;
      /* A place the robot took from the ideas is right when it is there at all. */
      const said = shown !== 'nothing' && !/^not said/i.test(shown);
      ok = x.pattern ? new RegExp(x.pattern, 'i').test(shown) || (x.topic === 'setting' && g.scene.where === 'idea' && said) : null;
    } else {
      const y = rowIn(rev, x.topic === 'kind' ? 'pack' : x.topic);
      const got = x.topic === 'kind' ? v.kind : x.topic === 'players' ? (d.route || {}).band : v.answers[x.topic];
      shown = y ? y.answer : 'not shown';
      source = y ? y.source : null;
      if (x.topic === 'players' && x.bands) ok = x.bands.includes(got);
      else if (x.ids && x.topic !== 'players') ok = [].concat(got).some((a) => x.ids.includes(a));
    }
    if (x.level === 'open') ok = !(source && /^You said/.test(source));
    add(x, { shown, source, ok: ok === true });
  }
  for (const [id, pattern] of Object.entries(g.boxes || {})) {
    const shown = ((scene.boxes || {})[id] || {}).value || '';
    add({ topic: `box:${id}`, level: 'boxes and pages', want: pattern || 'empty' }, { shown, source: null, ok: pattern ? new RegExp(pattern, 'i').test(shown) : !shown });
  }
  const clash = v.pack && contradictionsIn(v2Resolve(ARCH, d.route).effective, { solo: (d.route || {}).band === 'solo', kind: v.kind, words: `${g.like || ''}. ${g.desc}` });
  if (clash) add({ topic: 'answers agree', level: 'boxes and pages', want: 'no two answers that cannot both be true' }, { shown: clash.map((c) => c.say).join('; ') || 'they do', source: null, ok: !clash.length });
  for (const pattern of g.never || []) {
    const at = r.pages.map((p) => String((p && p.text) || '').match(new RegExp(pattern, 'i'))).find(Boolean);
    add({ topic: `never:${pattern}`, level: 'boxes and pages', want: 'not on any page' }, { shown: at ? at[0] : 'not there', source: null, ok: !at });
  }
  add({ topic: 'finished', level: 'boxes and pages', want: 'the colours page, no errors' }, { shown: r.reached ? [...(r.problems || []), ...(r.errors || [])].join('; ') || 'yes' : `stopped: ${(r.problems || []).join('; ')}`, source: null, ok: Boolean(r.reached) && !(r.problems || []).length && !(r.errors || []).length });
  return out;
}
export const LEVELS = ['stated', 'strongly implied', 'open', 'boxes and pages'];
/** { stated: [right, all], ..., total: [right, all] } */
export function tally(marks) {
  const of = (list) => [list.filter((x) => x.ok).length, list.length];
  return { ...Object.fromEntries(LEVELS.map((l) => [l, of(marks.filter((x) => x.level === l))])), total: of(marks) };
}
/** What changed between two runs, for the games in both. */
export function compare(before, after) {
  const key = (x) => `${x.game}.${x.topic}`;
  const was = new Map(before.map((x) => [key(x), x]));
  const both = after.filter((x) => was.has(key(x)));
  return { better: both.filter((x) => x.ok && !was.get(key(x)).ok), worse: both.filter((x) => !x.ok && was.get(key(x)).ok), before: both.filter((x) => was.get(key(x)).ok).length, after: both.filter((x) => x.ok).length, of: both.length };
}

/* ------------------------------- the robot ------------------------------- */

/** A private window of its own (cookies and saved session apart), with network answers watched for "too many requests". */
async function openWindow({ chrome, port }) {
  const c = await chrome.send('Target.createBrowserContext');
  const t = await chrome.send('Target.createTarget', { url: 'about:blank', browserContextId: c.result.browserContextId, width: 1280, height: 1000 });
  const ws = new WebSocket(`ws://127.0.0.1:${port}/devtools/page/${t.result.targetId}`);
  await new Promise((r) => { ws.onopen = r; });
  const b = new Browser({ kill() {} }, ws, '');
  const own = ws.onmessage; b.net = []; b.errors = []; const asked = new Map();
  ws.onmessage = (m) => { own(m); const j = JSON.parse(m.data);
    if (j.method === 'Network.requestWillBeSent' && /\/api\//.test(j.params.request.url)) asked.set(j.params.requestId, { url: new URL(j.params.request.url).pathname, at: Date.now() });
    if (j.method === 'Network.responseReceived' && asked.has(j.params.requestId)) { const a = asked.get(j.params.requestId); b.net.push({ url: a.url, status: j.params.response.status, ms: Date.now() - a.at }); }
    if (j.method === 'Runtime.exceptionThrown') b.errors.push(String((j.params.exceptionDetails.exception || {}).description || j.params.exceptionDetails.text).slice(0, 300)); };
  for (const d of ['Page.enable', 'Runtime.enable', 'Network.enable']) await b.send(d);
  await b.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
  b.end = async () => { ws.close(); await chrome.send('Target.disposeBrowserContext', { browserContextId: c.result.browserContextId }); };
  return b;
}

const LOOK = `(() => { const t = (e) => (e ? e.innerText.replace(/\\s+/g, ' ').trim() : ''), vis = (e) => e && e.offsetParent !== null, all = (s) => [...document.querySelectorAll(s)];
  const main = document.querySelector('main') || document.body;
  return JSON.stringify({ hash: location.hash, h1: t(document.querySelector('h1')), eyebrow: t(document.querySelector('.g-eyebrow, .eyebrow')), help: t(document.querySelector('.g-lead')), text: main.innerText.replace(/\\n{2,}/g, '\\n').slice(0, 5000),
    notices: all('.g-notice').filter(vis).map(t),
    next: (() => { const b = all('button.g-btn-primary').filter(vis).pop(); return b ? { text: t(b), off: b.disabled } : null; })(),
    cards: all('.g-ask-card').map((c) => ({ id: c.dataset.value || c.dataset.place, label: t(c.querySelector('.g-ask-label')), on: c.getAttribute('aria-pressed') === 'true', guess: t(c.querySelector('.g-ask-guess')) })),
    tiles: all('.g-review-tile').map((x) => ({ key: x.dataset.tile, id: x.dataset.id || null, label: t(x.querySelector('.g-review-title')), answer: t(x.querySelector('.g-review-answer')), guess: x.classList.contains('is-guess') })),
    rows: all('.g-review-row').map((x) => { const q = (s) => (x.querySelector(s) || {}).textContent || ''; return { key: x.dataset.row, label: q('.g-review-row-label'), answer: q('.g-review-row-answer'), source: q('.g-review-row-source') }; }),
    looks: all('.g-walk-look').map((x) => ({ id: x.dataset.look, label: t(x.querySelector('.g-walk-look-name') || x) })) }); })()`;

async function play(g, { base, room, ...at }) {
  const b = await openWindow(at);
  const r = { id: g.id, typed: { like: g.like, desc: g.desc }, pages: [], waits: {}, asked: [], problems: [] };
  const look = async () => { try { return JSON.parse(await b.ev(LOOK)); } catch { return null; } };
  const click = (sel) => b.ev(`(() => { const e = document.querySelector(${js(sel)}); if (!e || e.disabled) return false; e.click(); return true; })()`);
  const next = () => b.ev(`(() => { const e = [...document.querySelectorAll('button.g-btn-primary')].filter((x) => x.offsetParent !== null).pop(); if (!e || e.disabled) return false; e.click(); return true; })()`);
  const type = (sel, words) => b.ev(`(() => { const e = document.querySelector(${js(sel)}); if (!e) return false; e.focus(); e.value = ${js(words)}; e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  const until = async (test, ms, name) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await b.ev(test); if (v) break; await sleep(150); } const s = (Date.now() - t) / 1000; if (name) r.waits[name] = Math.round(s * 10) / 10; return s * 1000 < ms; };
  const start = Date.now();
  try {
    await b.send('Page.navigate', { url: `${base}/index.html#/route/describe` });
    if (!await until("Boolean(document.querySelector('#describe-text'))", 20000)) throw new Error('no description box');
    await sleep(500);
    r.pages.push(await look());
    if (g.like) await type('#like-text', g.like);
    await type('#describe-text', g.desc);
    await sleep(200);
    await b.ev("[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Next').click(); 1");
    await sleep(400);
    await until("!/describe|matching/.test(location.hash)", 90000, 'reading the description');
    let last = '', stuck = 0;
    for (let step = 0; step < 40; step += 1) {
      await sleep(350);
      const p = await look();
      if (!p) continue;
      if (p.hash === last) { stuck += 1; if (stuck > 4) { r.problems.push(`would not move on from ${p.hash} (${p.h1})`); break; } } else { stuck = 0; last = p.hash; }
      const name = p.hash.replace(/^#\/(route|design)\//, '').replace(/\W+/g, '-');
      if (/^#\/route\/review/.test(p.hash)) {
        await b.ev("(() => { const d = document.querySelector('details.g-review-all'); if (d) d.open = true; })()"); await sleep(200);
        r.pages.push(await look()); await next(); continue;
      }
      if (/^#\/route\//.test(p.hash)) {
        r.pages.push(p);
        const key = name.replace(/^q-/, ''), topic = key === 'pack' ? 'kind' : key;
        const fact = g.facts.find((f) => f.topic === topic), want = (fact && fact.ids) || [];
        const ids = p.cards.map((c) => c.id), hit = want.find((w) => ids.includes(w));
        const bands = { solo: 'solo', couch: 'small', 'online-small': 'lobby', 'online-large': 'big', massive: 'big' };
        const pick = hit || (key === 'players' && want.map((w) => bands[w]).find((x) => ids.includes(x))) || null;
        r.asked.push({ page: name, question: p.h1, help: p.help, offered: p.cards.map((c) => c.label), level: fact ? fact.level : 'not in the key', answered: pick || 'Pick for me' });
        if (pick) { await click(`.g-ask-card[data-value="${pick}"]`); await sleep(300); const q = await look(); if (q && q.hash === p.hash) await next(); }
        else if (!await b.ev("(() => { const e = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Pick for me'); if (!e) return false; e.click(); return true; })()")) { if (!await next()) await click('.g-ask-card'); }
        continue;
      }
      if (/design\/age$/.test(p.hash)) {
        p.shown = await b.ev("(document.querySelector('.g-rating-tick.is-on') || {}).dataset?.value"); p.suggested = await b.ev("(() => { const t = [...document.querySelectorAll('.g-rating-tick')].find((x) => x.querySelector('.g-rating-tick-mark') && !x.querySelector('.g-rating-tick-mark').hidden); if (t) return t.dataset.value; const s = [...document.querySelectorAll('.g-option-marker')].find((x) => !x.hidden); return s ? (document.querySelector('.g-rating-tick.is-on') || {}).dataset?.value : null; })()");
       
        const want = (g.facts.find((f) => f.topic === 'age') || {}).ids; p.picked = want ? want[0] : p.shown; r.pages.push(p);
        await click(`.g-rating-tick[data-value="${p.picked}"]`); await sleep(200); await next(); continue;
      }
      if (/design\/feel$/.test(p.hash)) {
        await room();
        p.suggested = JSON.parse(await b.ev("JSON.stringify([...document.querySelectorAll('.g-tone-tile')].filter((x) => x.querySelector('.g-tone-usual')).map((x) => x.querySelector('.g-tone-name').textContent))") || '[]');
        p.picked = await b.ev("(() => { const e = [...document.querySelectorAll('.g-tone-tile')].find((x) => x.querySelector('.g-tone-usual')) || document.querySelector('.g-tone-tile'); e.click(); return e.querySelector('.g-tone-name').textContent; })()");
        r.pages.push(p); await sleep(250); if (/feel$/.test(await b.ev('location.hash'))) await next(); continue;
      }
      if (/design\/world$/.test(p.hash)) {
        await sleep(500);
        const ok = await until("!document.querySelector('.g-scene-place.is-busy')", 60000, 'ideas on Set the scene'); if (!ok) r.problems.push('ideas never arrived');
        await sleep(300);
        const read = async () => JSON.parse(await b.ev(`JSON.stringify({ boxes: Object.fromEntries(['where','play','look'].map((id) => { const e = document.getElementById('walk-' + id); if (!e) return [id, null]; const t = (x) => (x ? x.textContent.trim() : ''); return [id, { label: t(document.querySelector('label[for=walk-' + id + ']')), value: e.value, placeholder: e.placeholder, note: t(document.getElementById('walk-' + id + '-note')), tags: [...document.querySelectorAll('#walk-' + id + ' ~ .g-tags .g-tag, .g-tagbox .g-tag')].map((x) => x.textContent), ideas: [...document.querySelectorAll('#walk-' + id + '-ideas .g-scene-idea')].map(t) }]; })), titles: [...document.querySelectorAll('#walk-look-ideas .g-likeness-row')].map((r) => [...r.querySelectorAll('.g-likeness')].map((x) => x.title + (x.hidden ? ' [hidden]' : ''))), gender: (() => { const e = document.querySelector('.g-scene-gender'); return e ? { shown: !e.hidden, on: [...e.querySelectorAll('.is-on')].map((x) => x.textContent)[0] || null, guess: Boolean(e.querySelector('.g-scene-guess')) } : null; })() })`));
        Object.assign(p, { h1: (await look()).h1, text: (await look()).text, scene: await read() });
        p.did = {};
        for (const id of ['where', 'play', 'look']) {
          const how = g.scene[id]; if (!p.scene.boxes[id]) { p.did[id] = 'the box is not on the page'; continue; }
          if (how === 'idea') p.did[id] = (await click(id === 'look' ? '#walk-title-0-0' : `#walk-${id}-idea-0`)) ? 'clicked the first idea' : 'no idea to click';
          else if (how === 'empty') { await type(`#walk-${id}`, ''); p.did[id] = 'left empty'; }
          else if (how.startsWith('own:')) { const had = p.scene.boxes[id].value; await type(`#walk-${id}`, id === 'look' || !had ? how.slice(4) : `${had}. ${how.slice(4)}`); p.did[id] = `typed: ${how.slice(4)}`; }
          else p.did[id] = 'left as it was';
          await sleep(150);
        }
        p.after = await read(); r.pages.push(p); await next(); continue;
      }
      if (/design\/found$/.test(p.hash)) {
        const ok = await until("document.querySelectorAll('.g-review-tile, .g-walk-ask').length > 0", 60000, "reading for Here's your world"); if (!ok) r.problems.push('the world was never read');
        /* No pictures to choose from when the look was given. */
        await until("document.querySelectorAll('.g-walk-look').length > 0", 3000); await sleep(600);
        await b.ev("(() => { const d = document.querySelector('details.g-review-all'); if (d) d.open = true; })()"); await sleep(250);
        const q = await look(); q.state = await b.ev("(() => { try { const j = JSON.parse(sessionStorage.getItem('forge.guide.session') || localStorage.getItem('forge.guide.session')); return j.design || null; } catch { return null; } })()");
        q.asksPlace = await b.ev("Boolean(document.querySelector('.g-walk-ask'))"); r.pages.push(q); await next(); continue;
      }
      if (/design\/colour$/.test(p.hash)) {
        await sleep(900);
        Object.assign(p, JSON.parse(await b.ev("JSON.stringify({ palettes: [...document.querySelectorAll('.g-pal')].map((x) => x.querySelector('.g-pal-name').textContent + (x.querySelector('.g-tone-usual') ? ' (Suggested)' : '')), lettering: [...document.querySelectorAll('.g-letter')].map((x) => x.querySelector('.g-letter-name').textContent + (x.querySelector('.g-tone-usual') ? ' (Suggested)' : '')) })")));
        r.pages.push(p);
        await click('.g-pal'); await sleep(300); await next(); await sleep(600);
        const after = await look(); r.after = { hash: after.hash, h1: after.h1, text: after.text.slice(0, 600) }; r.reached = true; break;
      }
      r.pages.push(p); await next();
    }
  } catch (e) { r.problems.push(`the robot failed: ${e.message}`); }
  r.seconds = Math.round((Date.now() - start) / 1000); r.net = b.net; r.errors = b.errors;
  await b.end();
  console.log(`${g.id}: ${r.reached ? 'reached the colours page' : 'STOPPED'} in ${r.seconds}s, ${r.asked.length} asked, waits ${js(r.waits)}${r.problems.length ? ` PROBLEMS ${js(r.problems)}` : ''}${b.net.some((n) => n.status >= 400) ? ` HTTP ${js(b.net.filter((n) => n.status >= 400))}` : ''}`);
  return r;
}

/* ------------------------------- the run ------------------------------- */

/** The site under test, on its own port: GenMedia text only, no pictures, no PIN, so it answers this computer alone. */
async function startSite() {
  if (await fetch(`http://127.0.0.1:${PORT}/`).then(() => true, () => false)) throw new Error(`Port ${PORT} is in use. Stop what runs there, or pass --base.`);
  const env = { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', SITE_PIN: 'off' };
  for (const k of Object.keys(env)) if (/OPENROUTER/i.test(k) || ['FORGE_AI_PROVIDER', 'FORGE_SKETCHES', 'CLAUDE_PROJECT_DIR'].includes(k)) delete env[k];
  const ini = path.join(root, '.local', 'settings.ini');
  if (!env.GENMEDIA_BASE_URL && fs.existsSync(ini)) { const m = /^\s*GENMEDIA_BASE_URL\s*=\s*([^\s;]+)/im.exec(fs.readFileSync(ini, 'utf8')); if (m) env.GENMEDIA_BASE_URL = m[1]; }
  if (!env.GENMEDIA_API_KEY || !env.GENMEDIA_BASE_URL) throw new Error('GENMEDIA_API_KEY and GENMEDIA_BASE_URL must be set in the environment.');
  const child = spawn(process.execPath, ['server.js'], { cwd: root, env, stdio: 'ignore', windowsHide: true });
  for (let i = 0; i < 60; i += 1) { await sleep(500); if (child.exitCode !== null) break; if (await fetch(`http://127.0.0.1:${PORT}/`).then((x) => x.ok, () => false)) return child; }
  child.kill();
  throw new Error('The site did not start.');
}

async function main() {
  const arg = (n, d = '') => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] || d : d; };
  const name = arg('tag', new Date().toISOString().slice(0, 16).replace(/\W/g, '-'));
  const only = arg('only').split(',').filter(Boolean);
  const dir = path.join(root, '.local', 'test-games');
  const load = (t) => JSON.parse(fs.readFileSync(path.join(dir, `${t}.json`), 'utf8'));
  const against = arg('against') ? load(arg('against')) : null;
  const games = JSON.parse(fs.readFileSync(path.join(root, 'tests/bench/test-games.json'), 'utf8')).games.filter((g) => !only.length || only.includes(g.id));
  if (!games.length) throw new Error('No game with that id.');
  const site = arg('base') ? null : await startSite();
  const base = arg('base', `http://127.0.0.1:${PORT}`);
  const port = 9450 + Math.floor(Math.random() * 40);
  let chrome = null;
  const marks = [], runs = [];
  try {
    const first = await Browser.launch(port);
    const top = new WebSocket((await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl);
    await new Promise((r) => { top.onopen = r; });
    chrome = new Browser(first.proc, top, first.dir);
    /* A game books its ideas before it opens the page that asks for them, so all of them together stay under the limit. */
    let booked = [];
    const room = async () => {
      for (;;) {
        booked = booked.filter((t) => Date.now() - t < 60000);
        if (booked.length + IDEAS_A_GAME <= IDEAS_A_MINUTE) { booked.push(...Array(IDEAS_A_GAME).fill(Date.now())); return; }
        await sleep(1000);
      }
    };
    const queue = [...games];
    await Promise.all(Array.from({ length: Number(arg('at-once', '3')) }, async (_, i) => {
      await sleep(i * 1500);
      while (queue.length) { const g = queue.shift(); const r = await play(g, { base, room, chrome, port }); runs.push(r); marks.push(...markGame(g, r)); }
    }));
  } finally {
    if (chrome) chrome.close();
    if (site) site.kill();
  }
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(marks, null, 1));
  if (process.argv.includes('--keep')) fs.writeFileSync(path.join(dir, `${name}-pages.json`), JSON.stringify(runs, null, 1));
  const t = tally(marks);
  console.log(`\n${LEVELS.map((l) => `${l} ${t[l].join(' of ')}`).join(', ')}. In all ${t.total.join(' of ')}. Idea requests: ${runs.flatMap((r) => r.net || []).filter((n) => IDEAS.test(n.url)).length}.`);
  for (const x of marks.filter((y) => !y.ok)) console.log(`  ${x.game}.${x.topic} (${x.level}): want "${x.want}", got "${x.shown}"${x.source ? ` <${x.source}>` : ''}`);
  if (against) {
    const c = compare(against, marks);
    console.log(`\nAgainst ${arg('against')}, the same questions: ${c.before} then ${c.after} of ${c.of}.`);
    for (const [word, list] of [['better', c.better], ['worse', c.worse]]) for (const x of list) console.log(`  ${word}: ${x.game}.${x.topic}, now "${x.shown}"`);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main().then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); });
