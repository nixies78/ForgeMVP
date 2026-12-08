/**
 * The PIN gate (server/pin-gate.mjs): off without SITE_PIN; with it, nothing but the PIN page and /healthz without a cookie.
 * The gate is on by default with a hard-coded PIN (a deterrent, not a secret); SITE_PIN overrides it, SITE_PIN=off switches it off.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, PUBLIC_DIR } from '../server.js';
import { createPinGate, DEFAULT_PIN } from '../server/pin-gate.mjs';

const PIN = '4321';

async function start(opts) {
  const server = createServer(PUBLIC_DIR, opts);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, stop: () => new Promise((r) => server.close(r)) };
}
const post = (base, pin, headers = {}) => fetch(`${base}/__pin`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ pin }) });

test('on by default with the hard-coded PIN, overridden by SITE_PIN, off with SITE_PIN=off', async () => {
  assert.equal(DEFAULT_PIN, '5231');
  assert.ok(createPinGate({ pin: '' }), 'unset: on');
  assert.equal(createPinGate({ pin: 'off' }), null);
  assert.equal(createPinGate({ pin: 'OFF' }), null);
  const d = await start({ sitePin: '' });
  try {
    assert.equal((await fetch(`${d.base}/`, { headers: { Accept: 'text/html' } })).status, 401, 'default: gated');
    assert.equal((await post(d.base, '0000')).status, 401);
    assert.equal((await post(d.base, DEFAULT_PIN)).status, 200, 'the default PIN opens it');
  } finally { await d.stop(); }
  const o = await start({ sitePin: PIN });
  try {
    assert.equal((await post(o.base, DEFAULT_PIN)).status, 401, 'an override replaces the default');
    assert.equal((await post(o.base, PIN)).status, 200);
  } finally { await o.stop(); }
  const off = await start({ sitePin: 'off' });
  try {
    assert.equal((await fetch(`${off.base}/`, { headers: { Accept: 'text/html' } })).status, 200);
    assert.notEqual((await fetch(`${off.base}/api/design-chat`)).status, 401);
  } finally { await off.stop(); }
});

test('a --live (local development) server leaves the gate off unless SITE_PIN is given', async () => {
  const l = await start({ live: true, sitePin: '' });
  try {
    assert.equal((await fetch(`${l.base}/`, { headers: { Accept: 'text/html' } })).status, 200);
  } finally { await l.stop(); }
});

test('no cookie: pages show only the PIN card, assets and API are refused, healthz stays open', async () => {
  const s = await start({ sitePin: PIN });
  try {
    const page = await fetch(`${s.base}/`, { headers: { Accept: 'text/html' } });
    assert.equal(page.status, 401);
    const html = await page.text();
    assert.match(html, /Enter PIN number/);
    assert.match(html, /minimal viable product/);
    assert.ok(!html.includes(PIN), 'the PIN is never in the page');
    assert.equal((await fetch(`${s.base}/index.html`, { headers: { Accept: 'text/html' } })).status, 401);
    assert.equal((await fetch(`${s.base}/js/design-record.js`)).status, 401);
    assert.equal((await fetch(`${s.base}/css/tokens.css`)).status, 401);
    assert.equal((await fetch(`${s.base}/data/library/looks.json`)).status, 401);
    assert.equal((await fetch(`${s.base}/api/business-fill`)).status, 401);
    assert.equal((await fetch(`${s.base}/api/design-chat`, { method: 'POST', body: '{}' })).status, 401);
    assert.equal((await fetch(`${s.base}/healthz`)).status, 200);
    assert.equal((await fetch(`${s.base}/assets/logo.svg`)).status, 200, 'the logo the PIN card wears');
  } finally { await s.stop(); }
});

test('a wrong PIN is refused with no cookie; the right PIN sets a signed HttpOnly cookie that opens the site', async () => {
  const s = await start({ sitePin: PIN });
  try {
    const bad = await post(s.base, '0000');
    assert.equal(bad.status, 401);
    assert.equal(bad.headers.get('set-cookie'), null);
    assert.equal((await post(s.base, '')).status, 401);
    assert.equal((await post(s.base, '43210')).status, 401);
    const ok = await post(s.base, PIN);
    assert.equal(ok.status, 200);
    const set = ok.headers.get('set-cookie');
    assert.match(set, /HttpOnly/);
    assert.match(set, /SameSite=Lax/);
    assert.ok(!/Secure/.test(set), 'plain http: not Secure');
    assert.ok(!set.includes(PIN), 'the PIN is not in the cookie');
    const cookie = set.split(';')[0];
    const again = await fetch(`${s.base}/`, { headers: { Accept: 'text/html', Cookie: cookie } });
    assert.equal(again.status, 200);
    assert.equal((await fetch(`${s.base}/js/design-record.js`, { headers: { Cookie: cookie } })).status, 200);
    const tampered = cookie.replace(/.$/, (c) => (c === 'a' ? 'b' : 'a'));
    assert.equal((await fetch(`${s.base}/`, { headers: { Accept: 'text/html', Cookie: tampered } })).status, 401);
    assert.equal((await fetch(`${s.base}/`, { headers: { Accept: 'text/html', Cookie: 'forge_pin=9999999999999.abc' } })).status, 401);
  } finally { await s.stop(); }
});

test('the cookie is Secure behind https, and expires', async () => {
  let t = 1000;
  const gate = createPinGate({ pin: PIN, now: () => t });
  const mk = (headers) => {
    const out = {};
    const res = { writeHead: (st, h) => { out.status = st; out.h = h; }, end: () => {} };
    const req = { method: 'POST', headers, socket: {}, on(ev, fn) { if (ev === 'end') setImmediate(fn); else if (ev === 'data') setImmediate(() => fn(JSON.stringify({ pin: PIN }))); return req; }, resume() {} };
    return { req, res, out };
  };
  const a = mk({ 'x-forwarded-proto': 'https' });
  gate.handle(a.req, a.res, '/__pin');
  await new Promise((r) => setTimeout(r, 20));
  assert.match(a.out.h['Set-Cookie'], /; Secure/);
  const cookie = a.out.h['Set-Cookie'].split(';')[0];
  const probe = () => { const o = {}; return { handled: gate.handle({ method: 'GET', headers: { cookie, accept: 'text/html' }, socket: {} }, { writeHead: (st) => { o.st = st; }, end: () => {} }, '/'), o }; };
  assert.equal(probe().handled, false, 'valid now');
  t += 31 * 86400000;
  assert.equal(probe().handled, true, 'expired after 30 days');
});

test('five wrong tries in a row lock that address for a minute, even for the right PIN', async () => {
  const s = await start({ sitePin: PIN });
  try {
    for (let i = 0; i < 4; i += 1) assert.equal((await post(s.base, '1111')).status, 401);
    assert.equal((await post(s.base, '1111')).status, 429);
    const locked = await post(s.base, PIN);
    assert.equal(locked.status, 429);
    assert.equal(locked.headers.get('set-cookie'), null);
    assert.equal(locked.headers.get('retry-after'), '60');
    // another address is not affected
    assert.equal((await post(s.base, PIN, { 'X-Forwarded-For': '203.0.113.9' })).status, 200);
  } finally { await s.stop(); }
});
