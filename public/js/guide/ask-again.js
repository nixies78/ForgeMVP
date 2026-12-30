/**
 * ask-again.js - one question to the server that is not given up on too soon (2026-12-30: "The AI didn't answer" stood on a page whose answer was only
 * late). A slow answer is still waited for while the question is asked a second time, and the first good one of the two counts. No connection at all
 * (the server is starting again) is tried a few times more. Every time something is given up on, `note` hears why and after how long.
 *
 *   askAgain((said) => post(...), { good, note, late })  ->  a good answer, or the last bad one, or null
 *   `said`   what went wrong with the one before, { why: 'slow' | 'lost' | 'failed' | 'busy', after: seconds }, for the server's log
 *   `late`   gets a good answer that came after all was given up on
 *
 * Pure: no DOM; the clock can be handed in.
 */
export const SLOW_MS = 26000;
export const CAP_MS = 62000;
/** A server that starts again is back in a few seconds. */
export const LOST_WAITS = [1500, 3000, 6000, 10000];

export function askAgain(ask, { good = (x) => Boolean(x && x.ok), note = () => {}, late = () => {}, slow = SLOW_MS, cap = CAP_MS, waits = LOST_WAITS, now = () => Date.now(), after = setTimeout, clear = clearTimeout } = {}) {
  return new Promise((resolve) => {
    const began = now();
    const seconds = (from) => Math.round((now() - from) / 100) / 10;
    const timers = new Set();
    const later = (fn, ms) => { const t = after(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
    let ended = false, asked = 0, lost = 0, open = 0, coming = 0, last = null;
    const end = (got) => { if (ended) return; ended = true; for (const t of timers) clear(t); timers.clear(); resolve(got); };
    const over = () => { if (!open && !coming) end(last); };
    const again = (said, ms) => { coming += 1; later(() => { coming -= 1; start(said); }, ms); };
    const start = (said = null) => {
      asked += 1; open += 1;
      const from = now();
      const waiting = asked < 2 + lost ? later(() => { const x = { why: 'slow', after: seconds(from) }; note(x); start(x); }, slow) : null;
      const closed = () => { open -= 1; const first = waiting !== null && timers.has(waiting); if (first) { clear(waiting); timers.delete(waiting); } return first; };
      (async () => ask(said))().then((got) => {
        const first = closed();
        if (good(got)) { if (ended) late(got); else end(got); return; }
        if (ended) return;
        last = got || last;
        const x = { why: got && got.ok === false && (!got.reason || got.reason === 'busy') ? 'busy' : 'failed', after: seconds(from) };
        note(x);
        if (first) again(x, x.why === 'busy' ? 5000 : 400); else over();
      }, () => {
        const first = closed();
        if (ended) return;
        const x = { why: 'lost', after: seconds(from) };
        note(x);
        if (lost < waits.length && (first || !open)) { lost += 1; again(x, waits[lost - 1]); } else over();
      });
    };
    later(() => { if (open || coming) note({ why: 'slow', after: seconds(began), last: true }); end(last); }, cap);
    start();
  });
}
