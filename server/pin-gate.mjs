/**
 * The PIN gate: a light access gate for the prototype. NOT strong security (a four-digit PIN, a signed cookie).
 *
 * ON BY DEFAULT with a PIN that is hard-coded on purpose (DEFAULT_PIN below): it is an immediate deterrent, not a secret, and
 * nothing behind it is secret, so it needs no setup on the live service. SITE_PIN overrides the PIN; SITE_PIN=off switches the
 * gate off (the tests, and createServer when it runs with --live for local development). Until a visitor holds a valid signed cookie the
 * server answers every request except /healthz with only the small PIN page (401), so pages, scripts, pictures and /api calls are
 * all refused, not merely hidden behind a pop-up. A right PIN sets an HttpOnly, SameSite=Lax cookie (Secure on https) for 30 days.
 * Wrong guesses are limited: 5 in a row from one address, then a one-minute wait.
 */
import crypto from 'node:crypto';
import path from 'node:path';
import { clientAddress } from './genmedia.mjs';

/** The PIN, on purpose in the repository. Change it here, or set SITE_PIN on the server. */
export const DEFAULT_PIN = '5231';
export const PIN_PATH = '/__pin';
const COOKIE = 'forge_pin';
const DAYS = 30;
const MAX_TRIES = 5;
const WAIT_MS = 60 * 1000;
/* Open before the PIN: the Cloud Run probe, and the logo and fonts the PIN page itself wears. */
const OPEN = (raw) => {
  let p;
  /* Read the address the way the file server will, so "/assets/fonts/..%2f..%2findex.html" is not taken for a font. */
  try { p = path.posix.normalize(decodeURIComponent(raw).replace(/\\/g, '/')); } catch { return false; }
  return p === '/healthz' || p === '/assets/logo.svg' || p.startsWith('/assets/fonts/');
};

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

export function pinPage() {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Forge - enter PIN number</title><meta name="robots" content="noindex"><link rel="icon" href="/assets/logo.svg">
<style>
@font-face{font-family:"Inter";src:url("/assets/fonts/inter-latin-variable.woff2") format("woff2");font-weight:100 900;font-display:swap}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:16px;background:#101014;color:#f4f4f6;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
.card{width:100%;max-width:380px;background:#1b1b22;border:1px solid #34343f;border-radius:14px;padding:28px 24px;box-shadow:0 18px 50px rgba(0,0,0,.5);text-align:center}
.logo{width:44px;height:44px;margin:0 auto 12px;display:block}
h1{margin:0 0 6px;font-size:1.4rem}
.mvp{margin:0 0 20px;font-size:.92rem;line-height:1.45;color:#b9b9c6}
input{width:100%;font:inherit;font-size:1.8rem;letter-spacing:.5em;text-align:center;padding:10px 6px 10px 14px;border-radius:10px;border:1px solid #4a4a58;background:#101014;color:inherit}
input:focus{outline:2px solid #6b8cff;outline-offset:2px}
button{margin-top:14px;width:100%;font:inherit;font-weight:600;padding:12px;border:0;border-radius:10px;background:#6b8cff;color:#0b0b10;cursor:pointer}
button:disabled{opacity:.6;cursor:default}
.err{margin:12px 0 0;color:#ff8a8a;font-size:.92rem}
</style></head><body>
<main class="card">
<img class="logo" src="/assets/logo.svg" alt="">
<h1>Enter PIN number</h1>
<p class="mvp">This is a minimal viable product: a little early version, so things may be rough around the edges. Thanks for trying it.</p>
<form id="f" autocomplete="off">
<input id="pin" name="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" autofocus aria-label="PIN number">
<button id="go" type="submit">Enter</button>
<p class="err" role="alert" hidden></p></form>
</main>
<script>
(function () {
  var f = document.getElementById('f'), i = document.getElementById('pin'), b = document.getElementById('go'), e = f.querySelector('.err');
  function say(t) { e.textContent = t; e.hidden = !t; }
  i.addEventListener('input', function () { i.value = i.value.replace(/\\D/g, '').slice(0, 4); say(''); });
  f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (i.value.length !== 4) { say('The PIN is four digits.'); i.focus(); return; }
    b.disabled = true;
    fetch('${PIN_PATH}', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: i.value }), credentials: 'same-origin' })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) { if (x.ok) { location.reload(); return; } say(x.j.error || 'That PIN is not right.'); i.value = ''; b.disabled = false; i.focus(); })
      .catch(function () { say('Could not reach the server. Try again.'); b.disabled = false; });
  });
  i.focus();
})();
</script></body></html>`;
}

/** Returns null when the gate is off (SITE_PIN=off). Otherwise { handle(req, res, pathname) -> true when it answered }. */
export function createPinGate({ pin = process.env.SITE_PIN, secret = process.env.SITE_PIN_SECRET, now = () => Date.now() } = {}) {
  const given = String(pin == null ? '' : pin).trim();
  if (/^(off|none|false|0)$/i.test(given)) return null;
  const PIN = given || DEFAULT_PIN;
  const key = secret ? String(secret) : `forge-pin-gate:${PIN}`;
  const sign = (v) => crypto.createHmac('sha256', key).update(v).digest('hex');
  const tries = new Map(); // ip -> { n, until }

  const ipOf = clientAddress;
  const cookieOf = (req) => {
    const m = String((req.headers && req.headers.cookie) || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
    return m ? m.slice(COOKIE.length + 1) : '';
  };
  const valid = (req) => {
    const [exp, mac] = cookieOf(req).split('.');
    if (!exp || !mac || !/^\d+$/.test(exp) || Number(exp) < now()) return false;
    return same(mac, sign(exp));
  };
  const secure = (req) => Boolean(req.socket && req.socket.encrypted) || String((req.headers && req.headers['x-forwarded-proto']) || '').split(',')[0].trim() === 'https';
  const json = (res, status, obj, extra = {}) => {
    const body = JSON.stringify(obj);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra });
    res.end(body);
  };
  const WAIT_MSG = 'Too many wrong tries. Wait a minute, then try again.';

  function guess(req, res) {
    const ip = ipOf(req);
    const t = tries.get(ip) || { n: 0, until: 0 };
    if (t.until > now()) {
      req.resume();
      return json(res, 429, { error: WAIT_MSG }, { 'Retry-After': '60' });
    }
    let raw = '';
    let over = false;
    req.on('data', (c) => {
      if (over) return;
      raw += c;
      if (raw.length <= 1024) return;
      /* Nothing more is kept: this route is open to anyone, so a huge post must not fill the server's memory. */
      over = true;
      raw = '';
      json(res, 413, { error: 'Too much data.' }, { Connection: 'close' });
      req.destroySoon ? req.destroySoon() : req.pause();
    });
    req.on('end', () => {
      if (over) return;
      let given = '';
      try {
        given = String(JSON.parse(raw || '{}').pin ?? '');
      } catch {
        given = '';
      }
      if (given.length === PIN.length && same(given, PIN)) {
        tries.delete(ip);
        const exp = String(now() + DAYS * 86400000);
        return json(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE}=${exp}.${sign(exp)}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; SameSite=Lax${secure(req) ? '; Secure' : ''}` });
      }
      t.n += 1;
      if (t.n >= MAX_TRIES) {
        t.n = 0;
        t.until = now() + WAIT_MS;
      }
      tries.set(ip, t);
      if (tries.size > 5000) tries.clear();
      return t.until > now() ? json(res, 429, { error: WAIT_MSG }, { 'Retry-After': '60' }) : json(res, 401, { error: 'That PIN is not right.' });
    });
  }

  return {
    handle(req, res, pathname) {
      if (OPEN(pathname)) return false;
      if (pathname === PIN_PATH && req.method === 'POST') {
        guess(req, res);
        return true;
      }
      if (valid(req)) return false;
      const wantsPage = (req.method === 'GET' || req.method === 'HEAD') && String((req.headers && req.headers.accept) || '').includes('text/html');
      if (wantsPage) {
        const body = pinPage();
        res.writeHead(401, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body) });
        res.end(req.method === 'HEAD' ? undefined : body);
      } else {
        json(res, 401, { error: 'PIN needed.' });
      }
      return true;
    }
  };
}
