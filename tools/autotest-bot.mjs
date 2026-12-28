/**
 * The auto-test's robot creator (tools/autotest.mjs): drives the real guide in headless Chrome over the DevTools protocol, the same
 * pages and buttons a person uses. It types a game's description, then answers as that game's creator would (the answer key in
 * tests/bench/games.json), counting every page and click until the design document appears. Nothing here is specific to a model.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KIND_BY_ID, defaultKindOf } from '../public/js/route/kinds.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find((p) => fs.existsSync(p));

export class Browser {
  static async launch(port = 9390) {
    if (!CHROME) throw new Error('Chrome was not found (set CHROME_PATH)');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-autotest-'));
    const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--disable-gpu', '--window-size=1280,1000', 'about:blank'], { stdio: 'ignore' });
    let tabs = null;
    for (let i = 0; i < 60 && !tabs; i += 1) {
      try { const t = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (t.length) tabs = t; } catch { /* not up yet */ }
      if (!tabs) await sleep(250);
    }
    if (!tabs) { proc.kill(); throw new Error('Chrome did not start'); }
    const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = r; });
    const b = new Browser(proc, ws, dir);
    await b.send('Page.enable');
    await b.send('Runtime.enable');
    return b;
  }
  constructor(proc, ws, dir) {
    this.proc = proc; this.ws = ws; this.dir = dir; this.id = 0; this.pend = new Map();
    ws.onmessage = (m) => { const j = JSON.parse(m.data); if (j.id && this.pend.has(j.id)) { this.pend.get(j.id)(j); this.pend.delete(j.id); } };
  }
  send(method, params = {}) { return new Promise((r) => { const i = (this.id += 1); this.pend.set(i, r); this.ws.send(JSON.stringify({ id: i, method, params })); }); }
  async ev(expr) { const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  async shot(file) { const r = await this.send('Page.captureScreenshot', { format: 'jpeg', quality: 70 }); fs.writeFileSync(file, Buffer.from(r.result.data, 'base64')); }
  close() { try { this.ws.close(); } catch { /* closed */ } this.proc.kill(); try { fs.rmSync(this.dir, { recursive: true, force: true }); } catch { /* in use */ } }
}

/** What is on the page now: its address, heading, buttons, choice groups and review tiles. Runs inside the page. */
const PROBE = `(() => {
  const txt = (e) => (e ? e.textContent.replace(/\\s+/g, ' ').trim() : '');
  const prim = [...document.querySelectorAll('button.g-btn-primary')].filter((b) => b.offsetParent !== null).pop();
  const fields = [...document.querySelectorAll('fieldset.g-route-options')].map((f) => ({
    legend: txt(f.querySelector('legend')),
    multi: Boolean(f.querySelector('input[type=checkbox]')),
    options: [...f.querySelectorAll('input')].map((i, n) => ({ n, label: txt(i.nextElementSibling && i.nextElementSibling.querySelector('.g-option-label')), checked: i.checked, disabled: i.disabled }))
  }));
  const tiles = [...document.querySelectorAll('[data-tile]')].map((t) => ({ key: t.getAttribute('data-tile'), off: t.classList.contains('is-off'), title: txt(t.querySelector('.g-review-title')), answer: txt(t.querySelector('.g-review-answer')) }));
  /* The kind of game is a tile like the others (2026-12-21, Edward): its data-id says which. */
  for (const t of tiles) if (t.key === 'pack') { t.key = 'kind'; const el = document.querySelector('[data-tile=pack]'); t.kind = el ? el.getAttribute('data-id') : null; }
  const choices = [...document.querySelectorAll('button.g-choice, button.g-look3-card, .g-choice[role=button], [aria-pressed]')].filter((e) => e.offsetParent !== null && !e.classList.contains('g-review-chip'));
  const links = [...document.querySelectorAll('button.g-link-button')].map((b) => txt(b));
  return JSON.stringify({ hash: location.hash, h1: txt(document.querySelector('h1')), primary: prim ? { text: txt(prim), disabled: prim.disabled || prim.classList.contains('is-disabled') } : null, fields, tiles, choiceCount: choices.length, cards: document.querySelectorAll('main button:not(.g-btn):not(.g-link-button):not(.sh-footer-link):not(.g-setting-extra):not(.g-crumb)').length, choicesPressed: choices.filter((c) => c.getAttribute('aria-pressed') === 'true').length, links, inputs: [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=hidden]),textarea')].filter((i) => i.offsetParent !== null && !i.value).length, ready: document.documentElement.dataset.appReady });
})()`;

export const probe = async (b) => { try { return JSON.parse(await b.ev(PROBE)); } catch { return null; } };

const norm = (v) => [...(Array.isArray(v) ? v : v === undefined || v === null ? [] : [v])].map(String).sort();
export const same = (a, b) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));
/** A list answer is compatible with the key when one holds the other (the guide may say more, or less, about a game that does
 *  all of it), except that "nothing" / "none" must never sit beside anything or stand where the key has something. */
export const compatible = (a, b) => {
  if (same(a, b)) return true;
  const x = norm(a); const y = norm(b);
  if (x.length < 2 && y.length < 2) return false;
  const none = (l) => l.some((v) => /^(none|nothing)$/.test(v));
  if (none(x) || none(y)) return false;
  const ys = new Set(y); const xs = new Set(x);
  const overlap = x.filter((v) => ys.has(v)).length;
  return overlap > 0 && (overlap === x.length || overlap === y.length) && xs.size > 0;
};

/** The guide's saved state (the route's v2 answers) as the page keeps it. */
async function routeState(b) {
  const raw = await b.ev("sessionStorage.getItem('forge.guide.session') || localStorage.getItem('forge.guide.session') || ''");
  try {
    const j = JSON.parse(raw);
    const find = (o, d = 0) => (o && typeof o === 'object' && d < 6 ? (o.v2 && o.v2.answers ? o : Object.values(o).map((x) => find(x, d + 1)).find(Boolean)) : null);
    return find(j);
  } catch { return null; }
}

/**
 * Play one game through the guide. `game` is a row of tests/bench/games.json; `qdata` is questions.json. Returns the numbers and the
 * transcript; never throws for a game that gets stuck (it says where).
 */
export async function playGame(b, base, game, qdata, { maxPages = 120, log = () => {}, depth = null } = {}) {
  const t0 = Date.now();
  const key = game.key;
  /* The tested setting the game's place hint maps to (public/data/library/world-lists.json placeMap), or null. */
  const worldWant = (g) => {
    if (!g.settingHint) return null;
    try {
      const w = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'library', 'world-lists.json'), 'utf8'));
      const sid = (w.placeMap[g.settingHint.split('/')[1]] || {}).setting;
      const group = w.settingGroups.find((x) => x.settings.includes(sid));
      return sid && group ? { setting: w.settings[sid], group } : null;
    } catch { return null; }
  };
  const askable = new Map(qdata.questions.map((q) => [q.prompt, q]));
  const BANDS = ['solo', 'small', 'lobby', 'big'];
  const BAND_FOR = { solo: 'solo', couch: 'small', 'online-small': 'lobby', 'online-large': 'big', massive: 'big' };
  const res = { id: game.id, name: game.name, description: game.description, pages: [], clicks: 0, transcript: [], review: null, stuck: null, doc: null, changes: 0, depth, asked: [] };
  await b.send('Page.navigate', { url: `${base}/index.html#/route/describe` });
  await sleep(1500);
  await b.ev('sessionStorage.clear(); localStorage.clear(); location.reload(); 1');
  for (let i = 0; i < 40; i += 1) { await sleep(300); const p = await probe(b); if (p && p.hash.includes('describe') && p.primary) break; }
  /* A chosen depth (--depth full), as a creator who picked it on the scope page would have: kept in the saved session, then reloaded. */
  if (depth) {
    await b.ev(`(() => { const k = 'forge.guide.session'; const j = JSON.parse(sessionStorage.getItem(k) || localStorage.getItem(k) || '{}'); j.design = { ...(j.design || {}), depth: ${JSON.stringify(depth)}, confirmed: { ...((j.design || {}).confirmed || {}), depth: true } }; sessionStorage.setItem(k, JSON.stringify(j)); location.reload(); return 1; })()`);
    for (let i = 0; i < 40; i += 1) { await sleep(300); const p = await probe(b); if (p && p.hash.includes('describe') && p.primary) break; }
  }
  const click = async (expr) => { const r = await b.ev(expr); res.clicks += 1; await sleep(220); return r; };
  /* The game list names games ("Doom but with..."), so the words go in the first box; a game with words of its own (`desc`) fills both. */
  const boxes = { '#like-text': game.like === undefined ? game.description : game.like, '#describe-text': game.desc || '' };
  let typed = true;
  for (const [id, words] of Object.entries(boxes)) if (words) typed = typed && await b.ev(`(() => { const t = document.querySelector('${id}'); if (!t) return false; t.value = ${JSON.stringify(words)}; t.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  if (!typed) { res.stuck = 'no description box'; return res; }
  res.clicks += 1;
  let waitStart = Date.now();
  await click(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Next').click(); 1`);
  /** On a page of picture answers: choose these, by id. A single answer moves on by itself; several want Next or Done. */
  const pick = async (what, want) => {
    const ids = norm(want);
    if (what === 'pack' && !(await b.ev(`Boolean(document.querySelector('.g-ask-card[data-value="${ids[0]}"]'))`))) {
      await click("(() => { const l = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Something else'); if (l) l.click(); return 1; })()");
      await click(`(() => { const f = document.querySelector('[data-family="${(KIND_BY_ID.get(ids[0]) || {}).family}"]'); if (f) f.click(); return 1; })()`);
      return Boolean(await click(`(() => { const i = document.querySelector('.g-kind-browser input[value="${ids[0]}"]'); if (!i) return 0; document.querySelector('label[for="' + i.id + '"]').click(); return 1; })()`));
    }
    let any = false;
    for (const id of ids) if (await click(`(() => { const c = document.querySelector('.g-ask-card[data-value="${id}"]'); if (!c || c.disabled) return 0; if (c.getAttribute('aria-pressed') !== 'true' || ${ids.length} === 1) c.click(); return 1; })()`)) any = true;
    if (any && Array.isArray(want)) for (let i = 0; i < 8; i += 1) if (!(await click(`(() => { const c = [...document.querySelectorAll('.g-ask-card[aria-pressed="true"]')].find((x) => !${JSON.stringify(ids)}.includes(x.dataset.value)); if (!c) return 0; c.click(); return 1; })()`))) break;
    return any;
  };
  const visited = new Set(['describe']);
  res.pages.push({ hash: '#/route/describe', title: 'How does it play?', ms: 0 });
  let last = '';
  let same_n = 0;
  for (let step = 0; step < maxPages; step += 1) {
    let p = await probe(b);
    if (!p) { await sleep(300); continue; }
    if (p.hash.includes('matching')) {
      for (let i = 0; i < 90 && p && p.hash.includes('matching'); i += 1) { await sleep(500); p = await probe(b); }
      res.aiWaitMs = Date.now() - waitStart;
      if (!p) break;
    }
    if (p.hash === last && same_n === 2) {
      /* The page did not move: it probably wants a pick (a card that is not a form control). Pick the first one. */
      await click("(document.querySelector('main button:not(.g-btn):not(.g-link-button):not(.sh-footer-link):not(.g-setting-extra):not(.g-crumb)') || { click() {} }).click(); 1");
      res.transcript.push({ page: p.hash, note: 'picked the first card (the page would not move on)' });
      /* Read the page again: the card may have moved on, and a stale reading would press the next page's button unseen. */
      same_n += 1;
      await sleep(400);
      continue;
    }
    if (p.hash === last) { same_n += 1; if (same_n > 6) {
        res.stuck = `stuck on ${p.hash} (${p.h1})`;
        res.stuckDom = await b.ev("[...document.querySelectorAll('main button, main input, main a, main [role=radio], main label')].slice(0, 40).map((e) => e.tagName + '.' + String(e.className || '').slice(0, 40) + ':' + (e.textContent || e.value || '').trim().slice(0, 40)).join(' | ')");
        break;
      } } else { same_n = 0; last = p.hash; }
    if (p.hash.includes('signoff')) { res.reached = true; break; }
    const page = p.hash.replace(/^#\/(route\/)?/, '');
    if (!visited.has(p.hash)) { visited.add(p.hash); res.pages.push({ hash: p.hash, title: p.h1, ms: Date.now() - t0 }); }
    const note = [];
    // ---- Where is it set: a creator picks a place that fits the game (the hint in games.json), not the first card
    if (/^#\/setting/.test(p.hash) && game.settingHint && (res.settingTries = (res.settingTries || 0) + 1) < 5) {
      const want = worldWant(game);
      let hit = 0;
      let label = '';
      if (want) {
        /* The tested lists (2026-12-21): the setting's own card if it is on the page (a best guess, or its group's page), else its group. */
        label = want.setting.label;
        hit = await b.ev(`(() => { const b = [...document.querySelectorAll('main button.g-choice, main .g-choice')].find((x) => (x.querySelector('h3, .g-choice-label, strong') || x).textContent.trim().startsWith(${JSON.stringify(label)})); if (!b) return 0; b.click(); return 1; })()`);
        if (!hit && p.hash === '#/setting') { label = want.group.label; hit = await b.ev(`(() => { const b = [...document.querySelectorAll('main button')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(label)})); if (!b) return 0; b.click(); return 1; })()`); }
      } else {
        const [gid, sid] = game.settingHint.split('/');
        const lib = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'library', 'setting-groups.json'), 'utf8'));
        const group = (lib.groups || lib).find((g) => g.id === gid);
        label = p.hash === '#/setting' ? group.label : (group.settings.find((s) => s.id === sid) || {}).label;
        hit = await b.ev(`(() => { const b = [...document.querySelectorAll('main button')].find((x) => x.textContent.includes(${JSON.stringify(label)})); if (!b) return 0; b.click(); return 1; })()`);
      }
      if (hit) { res.clicks += 1; res.transcript.push({ page, note: `picked the place that fits: ${label}` }); await sleep(350); continue; }
    }
    // ---- What is it about: the first best guess (the creator agrees with the top suggestion), then Continue
    if (p.hash === '#/theme' && !res.themePicked) {
      res.themePicked = await b.ev(`(() => { const c = document.querySelector('.g-theme-guesses button, .g-theme-cards button'); if (!c) return ''; c.click(); return (c.querySelector('h3, strong') || c).textContent.trim().slice(0, 60); })()`);
      res.clicks += 1;
      await sleep(300);
      res.transcript.push({ page, note: `picked the theme ${res.themePicked}` });
    }
    // ---- the review screen: measure the guesses, then untick what the key says is wrong
    if (p.hash.includes('/review') && !res.review) {
      const st = await routeState(b);
      const v = st && st.v2 ? st.v2 : { answers: {} };
      const rows = [];
      for (const t of p.tiles) {
        let got; let want; let known = true;
        if (t.key === 'kind') { got = t.kind; want = key.kind; } else if (t.key === 'pack') { got = v.pack; want = key.pack; } else if (t.key === 'players') { got = v.playersId; want = key.players; } else if (t.key === 'type') { rows.push({ key: t.key, got: t.answer, want: null, ok: null }); continue; } else { got = v.answers[t.key]; want = key[t.key]; }
        if (want === undefined) known = false;
        rows.push({ key: t.key, got, want: known ? want : null, ok: known ? compatible(got, want) : null, exact: known ? same(got, want) : null });
      }
      const right = rows.filter((r) => r.ok === true).length;
      const exactRight = rows.filter((r) => r.exact === true).length;
      const wrongRows = rows.filter((r) => r.ok === false);
      const keyed = Object.keys(key).filter((k) => k !== 'pack' && k !== 'kind' && k !== 'players').length + 2;
      /* The kind shown as a tile, else the guide's best guess (asked later on its own page). */
      const kindGot = (p.tiles.find((t) => t.key === 'kind') || {}).kind || v.kind || null;
      res.review = { tiles: rows.length, right, exactRight, wrong: wrongRows.length, notInKey: rows.filter((r) => r.ok === null).length, wrongList: wrongRows.map((r) => ({ key: r.key, got: r.got, want: r.want })), coverage: keyed ? right / keyed : 0, packGot: v.pack || null, packWant: key.pack || null, packMatch: key.pack ? v.pack === key.pack : null, kindGot: kindGot || null, kindWant: key.kind || null, kindMatch: key.kind ? kindGot === key.kind : null, world: v.world ? { setting: v.world.setting, themes: v.world.themes, styles: v.world.styles, sure: v.world.sure, tiles: (v.world.tiles || []).map((x) => x.key) } : null, worldSettingWant: worldWant(game) ? worldWant(game).setting.id : null, playersGot: v.playersId || null, playersWant: key.players || null };
      /* Each wrong tile is opened and put right, as a creator would. */
      for (const w of wrongRows) {
        const tile = w.key === 'kind' ? 'pack' : w.key;
        const opened = await click(`(() => { const t = document.querySelector('[data-tile="${tile}"]'); if (!t) return 0; t.click(); return 1; })()`);
        if (!opened) continue;
        await sleep(300);
        const done = await pick(tile, tile === 'players' ? BAND_FOR[[].concat(w.want)[0]] : w.want);
        res.changes += 1;
        note.push(`${done ? 'changed' : 'could not change'} ${w.key}`);
        for (let i = 0; i < 4 && !((await probe(b)) || { hash: '' }).hash.includes('/review'); i += 1) { await b.ev(`(() => { const x = [...document.querySelectorAll('button')].find((y) => y.textContent.trim() === '${done ? 'Done' : 'Back'}' && !y.disabled); if (x) x.click(); return 1; })()`); await sleep(350); }
      }
      res.transcript.push({ page: 'review', note: `${rows.length} tiles, ${right} right, ${wrongRows.length} wrong${note.length ? '; ' + note.join(', ') : ''}` });
      await click(`[...document.querySelectorAll('button')].find((x) => x.classList.contains('g-btn-primary') && /^(Next|Make my design document)/.test(x.textContent.trim())).click(); 1`);
      continue;
    }
    // ---- the design walk: PEGI 12, a suggested feeling, a place that fits and the first colours, no words for the look or the character
    if (/^#\/design\//.test(p.hash)) {
      const place = (worldWant(game) || { setting: {} }).setting.label;
      if (/design\/world$/.test(p.hash) && place) await b.ev(`(() => { const e = document.getElementById('walk-where'); if (e && !e.value) { e.value = ${JSON.stringify(place)}; e.dispatchEvent(new Event('input', { bubbles: true })); } return 1; })()`);
      if (p.primary && p.primary.disabled) {
        const chose = await b.ev(`(() => { const t = document.querySelector('.g-rating-tick[data-value="pegi12"]') || [...document.querySelectorAll('.g-tone-tile')].find((x) => x.querySelector('.g-tone-usual')) || document.querySelector('.g-tone-tile') || document.querySelector('.g-pal') || document.getElementById(${JSON.stringify(`walk-place-${(worldWant(game) || { setting: {} }).setting.id || ''}`)}) || document.querySelector('.g-place-card[id^="walk-place-"]'); if (!t) return 0; t.click(); return 1; })()`);
        if (chose) { res.clicks += 1; res.transcript.push({ page: p.hash.replace('#/design/', 'walk '), note: 'took the suggestion' }); }
        await sleep(chose ? 250 : 500);
        continue;
      }
      await click(`[...document.querySelectorAll('button.g-btn-primary')].filter((x) => x.offsetParent !== null).pop().click(); 1`);
      continue;
    }
    // ---- a question the guide still asks: the key's answer, or the guess that is highlighted
    if (/^#\/route\/(pack|players|q\.)/.test(p.hash) && !res[`set:${page}`]) {
      const k = page.replace(/^q\./, '');
      const w = k === 'pack' ? key.kind : k === 'players' ? BAND_FOR[[].concat(key.players || [])[0]] : key[k];
      res[`set:${page}`] = true;
      res.asked.push(p.h1);
      const did = w ? await pick(k, w) : false;
      res.transcript.push({ page, note: did ? `answered ${norm(w).join('+')}` : 'kept the guess' });
      await sleep(300);
      const now = await probe(b);
      if (now && now.hash !== p.hash) continue;
    }
    // ---- choice pages: set each group to the key's answer
    let acted = false;
    const tried = {};
    const notOffered = new Set();
    for (let guard = 0; guard < 14; guard += 1) {
      const q = await probe(b);
      if (!q) break;
      let move = null;
      for (let fi = 0; fi < q.fields.length && !move; fi += 1) {
        const f = q.fields[fi];
        let want = null;
        const question = askable.get(f.legend);
        if (question && key[question.id] !== undefined) want = { labels: norm(key[question.id]).map((id) => (question.answers.find((a) => a.id === id) || {}).label).filter(Boolean), q: question.id };
        else if (/How many players take part/.test(f.legend) && key.players) want = { index: BANDS.indexOf(BAND_FOR[key.players]), q: 'players' };
        else if (/closest to/i.test(f.legend) && (key.kind || key.pack)) { const k = KIND_BY_ID.get(key.kind) || defaultKindOf(key.pack); if (k) want = { labels: [k.name], q: 'pack' }; }
        if (!want) continue;
        if (want.index !== undefined) { if (want.index >= 0 && f.options[want.index] && !f.options[want.index].checked) move = { fi, n: want.index, q: want.q }; continue; }
        const on = (o) => want.labels.includes(o.label);
        const wantedOpts = f.options.filter(on);
        if (!wantedOpts.length) { notOffered.add(question ? question.id : '?'); continue; }
        // check what is wanted first (a list often cannot be emptied), then clear what is not
        const bad = f.options.find((o) => !o.checked && on(o) && !o.disabled) || f.options.find((o) => o.checked && !on(o) && !o.disabled);
        if (bad && !(f.multi === false && !on(bad))) move = { fi, n: bad.n, q: want.q, label: bad.label };
        else if (!bad && want.q === 'pack') continue;
        if (!move && want.q === 'pack' && !f.options.some(on) && q.links.some((l) => /Show every kind/.test(l))) move = { link: 'Show every kind of game', q: 'pack' };
      }
      if (move) { tried[move.q + '|' + (move.label || move.n || '')] = (tried[move.q + '|' + (move.label || move.n || '')] || 0) + 1; if (tried[move.q + '|' + (move.label || move.n || '')] > 2) { note.push(`could not set ${move.q}`); move = null; } }
      if (!move) break;
      if (move.link) await click(`[...document.querySelectorAll('button.g-link-button')].find((x) => /Show every kind/.test(x.textContent)).click(); 1`);
      else await click(`document.querySelectorAll('fieldset.g-route-options')[${move.fi}].querySelectorAll('input')[${move.n}].click(); 1`);
      res.changes += 1; acted = true;
      note.push(`set ${move.q}${move.label ? ` to ${move.label}` : ''}`);
    }
    if (notOffered.size) res.notOffered = [...new Set([...(res.notOffered || []), ...notOffered])];
    if (acted) res.transcript.push({ page, note: note.join('; ') });
    else res.transcript.push({ page, note: p.fields.length ? `kept the suggestion (${p.fields.map((f) => `${f.legend.slice(0, 40)}: ${f.options.filter((o) => o.checked).map((o) => o.label).join('/')}`).join(' | ').slice(0, 150)})` : 'continued' });
    // ---- anything else: make sure Next can be pressed, then press it
    let q = await probe(b);
    if (q && (!q.primary || q.primary.disabled) && q.cards) {
      await click(`(document.querySelector('main button:not(.g-btn):not(.g-link-button):not(.sh-footer-link):not(.g-setting-extra):not(.g-crumb)') || { click() {} }).click(); 1`);
      res.transcript.push({ page, note: 'picked the first choice' });
      await sleep(300);
      q = await probe(b);
      if (q && q.hash !== p.hash) continue;
    }
    if (q && q.inputs && (!q.primary || q.primary.disabled || /name/.test(q.hash))) { await b.ev(`document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=hidden]),textarea').forEach((i) => { if (!i.value && i.offsetParent !== null) { i.value = 'My game'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true })); } }); 1`); res.clicks += 1; await sleep(250); q = await probe(b);
      if (q && (!q.primary || q.primary.disabled)) { await click("(document.querySelector('.g-name-idea') || { click() {} }).click(); 1"); q = await probe(b); } }
    if (q && (!q.primary || q.primary.disabled)) {
      const did = await b.ev("(() => { const r = [...document.querySelectorAll('main input[type=radio],main input[type=checkbox]')].filter((x) => x.offsetParent !== null || x.closest('label')); if (!r.length || r.some((x) => x.checked)) return 0; r[0].click(); return 1; })()");
      if (did) { res.transcript.push({ page, note: 'picked the first option' }); res.clicks += 1; await sleep(300); q = await probe(b); }
    }
    if (!q || !q.primary || q.primary.disabled) { await sleep(500); q = await probe(b); }
    if (!q || !q.primary || q.primary.disabled) {
      res.stuck = `no usable button on ${p.hash} (${p.h1})`;
      res.stuckDom = await b.ev("[...document.querySelectorAll('main button, main [role=button], main input, main a')].slice(0, 30).map((e) => e.tagName + '.' + (e.className || '') + ':' + (e.textContent || e.value || '').trim().slice(0, 40)).join(' | ')");
      break;
    }
    await click(`[...document.querySelectorAll('button.g-btn-primary')].filter((x) => x.offsetParent !== null).pop().click(); 1`);
    await sleep(250);
  }
  if (res.reached) {
    await sleep(1200);
    /* The document's front page is written by one more AI call (server/gdd-front.mjs): wait for it, as a creator would see it. */
    const tf = Date.now();
    for (let i = 0; i < 80; i += 1) { const st = await b.ev('document.documentElement.dataset.gddFront || ""'); if (st && st !== 'working') { res.front = st; break; } await sleep(500); }
    res.frontMs = Date.now() - tf;
    await sleep(400);
    const doc = await b.ev("(document.querySelector('main') || document.body).innerText");
    res.doc = { chars: String(doc || '').length, text: String(doc || '').replace(/\n{3,}/g, '\n\n').slice(0, 6000) };
  } else if (!res.stuck) res.stuck = `no design document after ${maxPages} pages`;
  res.pageCount = res.pages.length;
  res.totalMs = Date.now() - t0;
  const routePages = res.pages.filter((x) => /#\/route\//.test(x.hash));
  res.routePages = routePages.length;
  res.questionPagesAfterReview = routePages.filter((x) => { const rest = x.hash.replace('#/route/', ''); return !/^(describe|matching|review)$/.test(rest); }).length;
  log(`${game.id}: ${res.pageCount} pages, ${res.clicks} clicks${res.stuck ? `, STUCK: ${res.stuck}` : ''}`);
  return res;
}
