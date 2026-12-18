/**
 * dash-auth.mjs - the dashboard's sign-in (2026-12-18): the Forge PIN, a signed session cookie, and a lockout for wrong guesses.
 *
 * The PIN comes only from the environment (DASHBOARD_PIN, else SITE_PIN: the same one the Forge site uses). It is never in the
 * code, a log, a table or a response. With no PIN set, sign-in is switched off (the dashboard API then answers only to the team
 * code or view code, as before).
 *
 * A four-digit PIN has only 10,000 possibilities, so the protection is the lockout, not the PIN:
 *   - per address: 5 wrong in a row lock that address for 1 minute, then 2, 4, 8 ... up to 1 hour (the count resets on a right PIN);
 *   - overall: 100 wrong guesses from anywhere in 10 minutes lock sign-in for everyone for 1 minute (slows a spread-out guesser);
 *   - every wrong guess waits a third of a second before it is answered;
 *   - every attempt is written to the auth_events table (address and result, never the PIN) and wrong ones to the service log.
 * The cookie: HttpOnly, SameSite=Strict, Secure on https, signed with a key made from the PIN and the first team code (so it
 * survives restarts and works across instances, and changing the PIN signs everyone out), good for 12 hours.
 */
import crypto from 'node:crypto';

const COOKIE = 'forge_dash';
const SESSION_MS = 12 * 3600 * 1000;
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

export function createDashAuth({ pin = '', secretParts = [], store = null, now = () => Date.now(), delayMs = 300 } = {}) {
  const PIN = String(pin || '').trim();
  const enabled = /^[0-9]{4,12}$/.test(PIN);
  const key = crypto.createHash('sha256').update(`forge-dash:${PIN}:${secretParts.join('|')}`).digest();
  const sign = (v) => crypto.createHmac('sha256', key).update(v).digest('hex');
  const byIp = new Map();
  let recent = []; // wrong-guess times, newest last
  let allLockedUntil = 0;

  /** The address Cloud Run saw: the LAST entry of X-Forwarded-For (earlier entries can be written by the caller). */
  const ipOf = (req) => { const x = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean); return x.length ? x[x.length - 1] : String((req.socket && req.socket.remoteAddress) || ''); };
  const isHttps = (req) => String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';

  const cookieOf = (req) => { const m = String(req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`)); return m ? m[1] : ''; };
  function valid(req) {
    if (!enabled) return false;
    const [exp, mac] = cookieOf(req).split('.');
    if (!exp || !mac || !/^\d+$/.test(exp) || Number(exp) < now()) return false;
    const want = sign(exp);
    return mac.length === want.length && crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(want));
  }
  const setCookie = (req, value, maxAge) => `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`;

  async function record(ip, ok, note) {
    if (!ok) console.warn(`dashboard sign-in failed from ${ip || 'unknown'}${note ? ` (${note})` : ''}`);
    if (!store) return;
    try { await store.insert('auth_events', { id: crypto.randomUUID(), at: new Date(now()).toISOString(), ip: String(ip || '').slice(0, 64), ok, note: note ? String(note).slice(0, 100) : null }); } catch { /* the log must not break sign-in */ }
  }

  /** Returns { status, body, headers } for a POST /api/dash/login. */
  async function login(req, given) {
    if (!enabled) return { status: 503, body: { error: 'Sign-in is not set up on this server (no PIN configured).' } };
    const ip = ipOf(req);
    const t = now();
    recent = recent.filter((x) => t - x < 600000);
    const rec = byIp.get(ip) || { n: 0, level: 0, until: 0 };
    const wait = Math.max(rec.until, allLockedUntil) - t;
    if (wait > 0) { await record(ip, false, 'locked out'); return { status: 429, body: { error: `Too many wrong tries. Wait ${wait > 90000 ? Math.ceil(wait / 60000) + ' minutes' : Math.ceil(wait / 1000) + ' seconds'}.`, retry_after: Math.ceil(wait / 1000) }, headers: { 'Retry-After': String(Math.ceil(wait / 1000)) } }; }
    if (typeof given === 'string' && given.length <= 20 && same(given.trim(), PIN)) {
      byIp.delete(ip);
      const exp = String(t + SESSION_MS);
      await record(ip, true, null);
      return { status: 200, body: { ok: true, expires: new Date(Number(exp)).toISOString() }, headers: { 'Set-Cookie': setCookie(req, `${exp}.${sign(exp)}`, SESSION_MS / 1000) } };
    }
    rec.n++;
    recent.push(t);
    if (rec.n >= 5) { rec.level++; rec.n = 0; rec.until = t + Math.min(60000 * 2 ** (rec.level - 1), 3600000); }
    byIp.set(ip, rec);
    if (recent.length >= 100) { allLockedUntil = t + 60000; recent = []; }
    if (byIp.size > 5000) byIp.delete(byIp.keys().next().value);
    await record(ip, false, 'wrong PIN');
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
    return { status: 401, body: { error: 'That PIN is not right.' } };
  }

  const logout = (req) => ({ status: 200, body: { ok: true }, headers: { 'Set-Cookie': setCookie(req, '', 0) } });
  return { enabled, valid, login, logout };
}
