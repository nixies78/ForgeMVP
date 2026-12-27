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
 * priced at that model's table. It assumes every model uses tokens the way that one Opus session did, which is a guess.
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

/** Rough spend for one run: from reported tokens if there are any, else from run minutes. */
export function spendOf({ model, tokens, minutes, elapsed = null, overcounted = false, cost = null }) {
  if (cost > 0) return { usd: Math.round(cost * 100) / 100, basis: 'reported', note: 'the cost the run itself reported, not an estimate' };
  const p = priceFor(model);
  if (!p) return { usd: null, basis: 'none', note: 'unknown model or no list price, so no estimate' };
  if (tokens && (Number(tokens.input) || Number(tokens.output) || Number(tokens.cache_read) || Number(tokens.cache_write))) {
    const v = usd(tokens.input, p.in) + usd(tokens.output, p.out) + usd(tokens.cache_read, p.cache_read) + usd(tokens.cache_write, p.cache_write);
    return { usd: Math.round(v * 100) / 100, basis: 'tokens', note: `estimated from the tokens the agent reported, at ${p.label} list price (${p.source})${overcounted ? '. Too high: this run used an older reporter that counted most messages 2 to 3 times' : ''}`, ...(overcounted ? { overcounted: true } : {}) };
  }
  if (minutes == null) return { usd: null, basis: 'none', note: 'run still open and no tokens reported' };
  const h = minutes / 60, f = HOURLY_PROFILE;
  const v = h * (usd(f.in, p.in) + usd(f.out, p.out) + usd(f.cache_read, p.cache_read) + usd(f.cache_write, p.cache_write));
  const idle = elapsed != null && elapsed - minutes >= 5 ? ` (${Math.round(elapsed)} min elapsed, ${Math.round(elapsed - minutes)} min of long quiet gaps left out)` : '';
  return { usd: Math.round(v * 100) / 100, basis: 'minutes', active_min: minutes, elapsed_min: elapsed, note: `estimated from ${Math.round(minutes)} active minutes${idle} at ${p.label} price, assuming the token use of one measured Opus session (no tokens were reported). Likely too high: that session's tokens were over-counted` };
}
