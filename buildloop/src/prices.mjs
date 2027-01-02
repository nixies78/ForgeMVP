/**
 * prices.mjs - the rough-spend price table (2026-12-18). EDIT THIS FILE to change a price; everything on the dashboard follows.
 * Dollars per million tokens (list price). Every figure the dashboard builds from this is labelled "estimated".
 *   Sonnet 5.5, Opus 5.5: Anthropic's published list prices (platform.claude.com/docs/en/about-claude/pricing, read 2026-12-18).
 *   Sonnet 5.6, Opus 5.6: the same page, read 2026-12-27.
 *   Every other model: the price in the model list (src/models-data.mjs: OpenRouter's list price when the snapshot was taken). A model with no price there is shown as unpriced, never guessed.
 * `per_hour` is the fallback when a run reported no tokens: the token volume of one measured Opus session
 * (Bellreach, 187.8 min: 349.4M cache read, 2.69M cache write, 1.11M output, 3k input = ~1.86M cache-read, 14k cache-write, 5.9k output tokens a minute)
 * THAT SESSION WAS COUNTED TOO HIGH: the reporter of the day (hooks 1.2.0) added a message's tokens once per transcript line, which reads
 * about 2 to 3 times over (fixed 2026-12-27). Its transcript is needed to measure it again, so the figure stands and is labelled as high.
 * priced at that model's table. It is a GUESS, it is marked as one wherever it is shown, and it is never used for a ForgeBench run or a test game. It assumes every model uses tokens the way that one Opus session did, which is a guess.
 */
export const PRICES = {
  'sonnet-5.5': { label: 'Sonnet 5.5', in: 2, cache_write: 2.5, cache_read: 0.1, out: 10, source: 'published list price' },
  'sonnet-5.6': { label: 'Sonnet 5.6', in: 2, cache_write: 2.5, cache_read: 0.1, out: 10, source: 'published list price' },
  'opus-5.6': { label: 'Opus 5.6', in: 4, cache_write: 5, cache_read: 0.2, out: 20, source: 'published list price' },
  'opus-5.5': { label: 'Opus 5.5', in: 4, cache_write: 5, cache_read: 0.2, out: 20, source: 'published list price' }
};

/** Tokens per hour of session, from the one measured session (see above). */
export const HOURLY_PROFILE = { in: 1000, cache_write: 860000, cache_read: 111600000, out: 355000 };

import { findModel } from './models.mjs';

/** The price row for whatever a run reported: a published one for Sonnet and Opus 5.5 and 5.6, else the model list's price, else null (unknown: no estimate). */
export function priceFor(raw) {
  const m = findModel(raw);
  if (!m) return null;
  const pub = PRICES[m.id.replace(/^claude-/, '')];
  if (pub) return pub;
  if (!m.price) return null;
  return { label: m.name, in: m.price.in, out: m.price.out, cache_read: m.price.cache_read != null ? m.price.cache_read : m.price.in * 0.1, cache_write: m.price.in * 1.25, source: m.price.source + ' (' + m.checked + ')' };
}
export const priceKeyOf = (raw) => (priceFor(raw) ? findModel(raw).id : null);

const usd = (tokens, perMillion) => (Number(tokens) || 0) * perMillion / 1e6;

const counted = (t) => Boolean(t && ['input', 'output', 'cache_read', 'cache_write'].some((k) => Number(t[k]) > 0));
/**
 * What one run has cost: its own final figure, else the last figure it sent while it ran (`so_far`: { cost, tokens }), else from its tokens, else, only
 * where `clock` allows it, a guess from its minutes. With none of these there is no figure, and `unknown` says why in words.
 * A figure sent while running is `so_far`; if the run then ended without a final one, it cost that much or more (`at_least`).
 */
export function spendOf({ model, tokens, minutes, elapsed = null, overcounted = false, cost = null, so_far = null, running = false, clock = true }) {
  if (cost > 0) return { usd: Math.round(cost * 100) / 100, basis: 'reported', note: 'the cost the run itself reported, not an estimate' };
  const unknown = running ? 'Not known yet' : 'Not recorded', open = running ? { so_far: true } : { at_least: true }, p = priceFor(model);
  if (so_far && so_far.cost > 0) {
    const end = !running && p && counted(tokens) ? spendOf({ model, tokens, overcounted }) : null;
    if (!end || end.usd <= so_far.cost) return { usd: Math.round(so_far.cost * 100) / 100, basis: 'reported', ...open, note: running ? 'the cost the run has reported so far' : 'the last cost the run reported before it ended. It sent no final cost, so it may be more' };
  }
  if (!counted(tokens) && so_far && counted(so_far.tokens)) { const s = spendOf({ model, tokens: so_far.tokens, clock: false }); return s.usd == null ? { ...s, unknown } : { ...s, ...open }; }
  if (!clock && !counted(tokens)) return { usd: null, basis: 'none', unknown, note: running ? 'the run has not reported a cost yet' : 'the run ended without reporting a cost' };
  if (!p) return { usd: null, basis: 'none', unknown, note: 'unknown model or no list price, so no estimate' };
  if (counted(tokens)) {
    const v = usd(tokens.input, p.in) + usd(tokens.output, p.out) + usd(tokens.cache_read, p.cache_read) + usd(tokens.cache_write, p.cache_write);
    return { usd: Math.round(v * 100) / 100, basis: 'tokens', note: `estimated from the tokens the agent reported, at ${p.label} list price (${p.source})${overcounted ? '. Too high: this run used an older reporter that counted most messages 2 to 3 times' : ''}`, ...(overcounted ? { overcounted: true } : {}) };
  }
  if (minutes == null) return { usd: null, basis: 'none', unknown, note: 'run still open and no tokens reported' };
  const h = minutes / 60, f = HOURLY_PROFILE;
  const v = h * (usd(f.in, p.in) + usd(f.out, p.out) + usd(f.cache_read, p.cache_read) + usd(f.cache_write, p.cache_write));
  const idle = elapsed != null && elapsed - minutes >= 5 ? ` (${Math.round(elapsed)} min elapsed, ${Math.round(elapsed - minutes)} min of long quiet gaps left out)` : '';
  return { usd: Math.round(v * 100) / 100, basis: 'minutes', guess: true, active_min: minutes, elapsed_min: elapsed, note: `guessed from ${Math.round(minutes)} active minutes${idle} at ${p.label} price, assuming the token use of one measured Opus session (no tokens were reported). Likely too high: that session's tokens were over-counted` };
}

const cents = (n) => Math.round(n * 100) / 100;
/**
 * Costs added up, from things with a `spend` and `assets_usd`. It always says what is in it: how many are guesses from the clock and how much they come
 * to, how many are estimates from tokens, still running, or cut off, and how many have no figure. A missing cost is never counted as $0.
 */
export function addCosts(xs) {
  const has = xs.filter((x) => x.spend.usd != null), n = (f) => has.filter((x) => f(x.spend)).length, guess = has.filter((x) => x.spend.guess);
  return { usd: has.length ? cents(has.reduce((t, x) => t + x.spend.usd, 0) + xs.reduce((t, x) => t + (x.assets_usd || 0), 0)) : null, of: xs.length, known: has.length,
    guesses: guess.length, guessed_usd: cents(guess.reduce((t, x) => t + x.spend.usd, 0)), estimates: n((s) => s.basis === 'tokens'), so_far: n((s) => s.so_far), at_least: n((s) => s.at_least), waiting: xs.filter((x) => x.spend.usd == null && x.spend.unknown === 'Not known yet').length };
}
/** The average of some builds' costs. Only builds whose whole cost is known are averaged; `of` and `known` say how many that was. */
export function averageCost(costs) {
  if (costs.length === 1) return costs[0];
  const whole = costs.filter((c) => c.usd != null && c.known === c.of), n = (k) => whole.filter((c) => c[k]).length;
  return { average: true, usd: whole.length ? cents(whole.reduce((t, c) => t + c.usd, 0) / whole.length) : null, of: costs.length, known: whole.length, guesses: n('guesses'), estimates: n('estimates'), so_far: n('so_far'), at_least: n('at_least'), waiting: costs.filter((c) => c.waiting).length };
}
