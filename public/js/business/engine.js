/**
 * business/engine.js - the simplified business case (2026-12-07), ported from ForgeBusinessLab and rebuilt on the design record.
 *
 * "Here is what we roughly think your business case is": seven short cards (name, audience, what makes it different,
 * description and pitch, similar games, making money, risks). Everything here is pure (no DOM, no network), so the page,
 * the server and the tests share it. The rules fill-in below is what shows first and what is used when there is no AI key or
 * the call fails; the AI result (server/business-fill.mjs) only ever replaces a card the creator has not edited.
 *
 * The record keeps it as `record.business`:
 *   { audience: [id], audienceWhy, usp, description, pitch, names: [text], similar: [text], money: [id], moneyNote,
 *     risks: [text], src: { [card]: 'rules' | 'ai' | 'you' }, accepted: { [card]: true }, done: bool }
 *
 * Money rules are fixed rules, never written by a model: custom player outfits and engagement payouts never go together, and
 * the outfit/payout wording is the library's own (looks.json outfits.custom-everyone.businessCase, Edward's confirmed summary).
 */

import { playerWords, withoutUsual } from '../who-plays.js';
import { VALUE_LABELS, isRealBrand, valueLabel, guideAnswers } from '../design-record.js';
import { lookEntry } from '../design-looks.js';
import { briefAnswer, pickedByHand } from '../look-brief.js';
import { lookForWriters, lookSaid } from '../look-words.js';
import { ratingId, ageGroupOf } from '../age-rating.js';
import { effectiveCoreLoop } from '../guide/data.js';
import { settingName } from '../gdd-library.js';

export const CARDS = ['name', 'audience', 'usp', 'pitch', 'similar', 'money', 'risks'];
export const CARD_TITLES = {
  name: 'Name', audience: 'Audience', usp: 'What makes it different', pitch: 'Description and sales pitch',
  similar: 'Similar games', money: 'Making money', risks: 'Risks to check'
};
export const RULES_URL = 'https://legal.epicgames.com/fortnite/developer-rules';
const KIDS = ['u10', '10-12'];

export const clean = (s, n = 400) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const uniq = (a) => [...new Set(a)];
const list = (a) => (a.length <= 1 ? a[0] || '' : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const lowFirst = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const capFirst = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const article = (s) => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s;

/** A fresh business object (nothing filled, nothing accepted). */
export const emptyBusiness = () => ({
  audience: [], audienceWhy: '', usp: '', description: '', pitch: '', names: [], similar: [], money: [], moneyNote: '', risks: [],
  src: {}, accepted: {}, done: false
});

/* ------------------------------------------------------------------------------------------------ */
/* What the record holds, as plain facts                                                             */
/* ------------------------------------------------------------------------------------------------ */

/** The age band the creator named, or the one the gameplay route recorded, or null. */
export const effectiveAge = (record) => ratingId(record.ageBand) || ratingId(record.route && record.route.age) || null;
/** The age group the rating stands nearest to, for the rules below that were written for age groups (age-rating.js). */
const ageGroup = (record) => ageGroupOf(effectiveAge(record));
export const effectiveScare = (record) => record.scare || (record.route && record.route.q && record.route.q.loop_scare) || null;
export const effectiveViolence = (record) => record.violence || (record.route && record.route.q && record.route.q.loop_violence) || null;

/** How many players, in words, from the record's player count. */
const playersPhrase = (record) => ({ 1: 'one player', '2-4': '2 to 4 players', '5-10': '5 to 10 players', '10-20': '10 to 20 players', '20-50': '20 to 50 players' }[record.playerCount] || 'players');

/**
 * The game as plain facts for the rules fill-in and for the model's prompt. Nothing in it is the outfit/payout wording: a
 * custom outfit is only the fact `customOutfits: true`.
 */
export function describeGame(record, dataset, lib) {
  const type = dataset.gameTypes[record.gameTypeKey] || {};
  const libType = (lib.gameType || {})[record.gameTypeKey] || null;
  const noun = (libType && libType.parts.noun) || type.label || 'game';
  const category = (dataset.gameCategories.find((c) => c.id === type.category) || {}).label || '';
  const tone = (lib.tone || {})[record.tone] || null;
  const style = record.artStyle ? lookEntry(lib, 'artStyle', record.artStyle) : null;
  const brand = isRealBrand(record.brandKey) ? dataset.brands.find((b) => b.id === record.brandKey) : null;
  const led = brand ? null : ((x) => (x && x.label ? x : null))(briefAnswer(record, 'artStyle'));
  const answers = guideAnswers(dataset, record);
  const loop = safeLoop(dataset, record, answers);
  const ageId = effectiveAge(record);
  const ownLook = brand || pickedByHand(record, 'artStyle') || !lookSaid(record) ? '' : clean(record.lookText, 120).replace(/[.,;\s]+$/, '');
  return {
    name: clean(record.name, 60),
    desc: clean(record.desc, 1200),
    playsLike: clean(record.playsLike, 600),
    world: brand ? '' : clean(record.worldText, 600),
    hero: clean(record.heroText || record.playText, 400),
    whoPlays: playerWords(record.route).hero,
    story: playerWords(record.route).story,
    cast: brand ? '' : clean(record.castText, 300),
    lookWords: brand ? '' : clean(lookForWriters(record), 1100),
    typeKey: record.gameTypeKey || '',
    type: type.label || '',
    noun,
    category,
    brand: brand ? brand.label : '',
    setting: brand ? '' : clean(settingName(lib, record) || '', 80),
    tone: tone ? tone.label : '',
    toneId: record.tone || '',
    toneLine: tone && tone.parts && tone.parts.pillar ? `${tone.parts.pillar.title}: ${tone.parts.pillar.line}` : '',
    /* What they typed about the look is the art style; Forge's nearest one is only that when nothing was typed or they picked it. */
    art: led ? led.label : ownLook || (style ? style.label : ''),
    artTyped: Boolean(!led && ownLook),
    artPhrase: led ? led.line : style ? style.line || style.label : '',
    /** How the titles they named really look, for the parts the AI writes. */
    lookLed: led ? ['artStyle', 'palette', 'light', 'finish'].map((f) => (briefAnswer(record, f) || {}).line).filter(Boolean).join(' ') : '',
    players: valueLabel('players', record.players),
    playerCount: valueLabel('playerCount', record.playerCount),
    playersPhrase: playersPhrase(record),
    session: valueLabel('session', record.session),
    camera: valueLabel('camera', record.camera),
    controls: valueLabel('controls', record.controls),
    win: valueLabel('win', record.win),
    age: ageId || '',
    ageLabel: ageId ? valueLabel('ageBand', ageId) : '',
    scare: effectiveScare(record) || '',
    violence: effectiveViolence(record) || '',
    flashing: record.flashing || '',
    customOutfits: record.outfit === 'custom-everyone',
    loop: loop && loop.entry ? clean(loop.entry, 240) : '',
    answers: answers.map((a) => `${a.qPrompt} ${a.optionLabel}`),
    experience: valueLabel('experienceLevel', record.experienceLevel),
    team: valueLabel('team', record.team),
    logicBy: valueLabel('logicBy', record.logicBy),
    assetsBy: valueLabel('assetsBy', record.assetsBy)
  };
}

function safeLoop(dataset, record, answers) {
  try {
    return effectiveCoreLoop(dataset, record.gameTypeKey, answers);
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------------------------------------ */
/* Reference games                                                                                   */
/* ------------------------------------------------------------------------------------------------ */

const bdata = (lib) => lib.business || { audiences: [], money: [], refs: [], flags: {}, refsByCategory: {}, refsByType: {} };
export const refById = (lib, id) => bdata(lib).refs.find((g) => g.id === id) || null;
const plainName = (g) => g.name.replace(/ \(.*\)$/, '');

/** Reference games shown by default for a game type (a few, guesses), none that is aimed at adults for a young audience. */
export function defaultSimilar(record, dataset, lib) {
  const b = bdata(lib), type = dataset.gameTypes[record.gameTypeKey] || {};
  const ids = (b.refsByType || {})[record.gameTypeKey] || (b.refsByCategory || {})[type.category] || [];
  const young = KIDS.includes(ageGroup(record));
  const list = ids.map((id) => refById(lib, id)).filter((g) => g && !(g.adult && young)).slice(0, 3).map(plainName);
  /* A game the creator named is the first game to compare with (2026-12-21: a Doom clone was "Like Zelda"). */
  const named = clean(record.namedGame, 60);
  if (!named) return list;
  const low = named.toLowerCase();
  return [named, ...list.filter((n) => !low.includes(n.toLowerCase().replace(/:.*$/, '')) && !n.toLowerCase().includes(low))].slice(0, 3);
}

/** The reference game record for a name the creator or the model typed (null for a game we have no facts for). */
export function refByName(lib, name) {
  const n = clean(name, 60).toLowerCase();
  return bdata(lib).refs.find((g) => plainName(g).toLowerCase() === n || g.name.toLowerCase() === n || g.id === n) || null;
}

/** What the similar games imply: usual age span, shared audience groups (guesses). */
export function similarInfo(lib, names) {
  const games = (names || []).map((n) => refByName(lib, n)).filter(Boolean);
  const info = { games, from: null, to: null, score: {} };
  if (!games.length) return info;
  info.from = Math.min(...games.map((g) => g.ageFrom));
  info.to = Math.max(...games.map((g) => g.ageTo));
  for (const g of games) for (const a of g.aud) info.score[a] = (info.score[a] || 0) + 1;
  return info;
}

/* ------------------------------------------------------------------------------------------------ */
/* Audience, money, risks: the rules                                                                 */
/* ------------------------------------------------------------------------------------------------ */

const AGE_AUDIENCE = { u10: ['kids_families'], '10-12': ['kids_families', 'teens'], teen: ['teens'], adult: ['young_adults'], all: ['kids_families', 'casual_friends'] };

export function suggestedAudience(record, lib, similar) {
  const score = { ...similarInfo(lib, similar).score };
  for (const a of AGE_AUDIENCE[ageGroup(record)] || []) score[a] = (score[a] || 0) + 1.5;
  if (/competitive/.test(record.tone || '')) score.competitive = (score.competitive || 0) + 1;
  const valid = new Set(bdata(lib).audiences.map((a) => a.id));
  let ids = Object.keys(score).filter((a) => valid.has(a)).sort((a, b) => score[b] - score[a]);
  if (KIDS.includes(ageGroup(record))) ids = ids.filter((a) => a !== 'young_adults');
  return ids.length ? ids.slice(0, 2) : ['casual_friends'];
}

const SHOP_CATEGORIES = ['combat', 'sim_tycoon', 'sports_racing', 'social_roleplay'];

/** The ways to earn ticked to start with: engagement payouts (and a shop for some kinds), or sales only with custom outfits. */
export function defaultMoney(record, dataset) {
  const category = (dataset.gameTypes[record.gameTypeKey] || {}).category;
  if (record.outfit === 'custom-everyone') return ['shop'];
  const out = ['engagement'];
  if (SHOP_CATEGORIES.includes(category)) out.push('shop');
  if (category === 'adventure_rpg') out.push('unlock');
  return out;
}

/** Apply the one hard rule: custom outfits and engagement payouts never go together. Keeps the library's order. */
export function fixMoney(ids, lib, customOutfits) {
  const valid = bdata(lib).money.map((m) => m.id);
  let out = uniq((ids || []).filter((x) => valid.includes(x)));
  if (customOutfits && !out.includes('custom_outfits')) out.push('custom_outfits');
  if (!customOutfits) out = out.filter((x) => x !== 'custom_outfits');
  if (out.includes('custom_outfits')) out = out.filter((x) => x !== 'engagement');
  return valid.filter((x) => out.includes(x));
}

/** The one line for what is ticked, and how serious it is (the lab's rule, in plain words). */
export function moneyLine(money, lib) {
  const b = bdata(lib), label = (id) => (b.money.find((m) => m.id === id) || {}).label || id;
  const sells = money.filter((x) => ['shop', 'unlock', 'power'].includes(x));
  if (!money.length) return { level: 'red', text: 'Nothing is ticked, so the game would earn nothing.' };
  if (money.includes('custom_outfits') && !sells.length) return { level: 'red', text: 'Custom outfits and nothing to sell: engagement payouts are off, so the game would earn nothing. Tick a shop or an unlock.' };
  if (money.includes('custom_outfits')) return { level: 'amber', text: `Engagement payouts are off. Income comes only from what you sell: ${list(sells.map((x) => label(x).toLowerCase()))}.` };
  return { level: 'ok', text: `You would earn from ${list(money.map((x) => label(x).toLowerCase()))}.` };
}

/** The verified outfit/payout wording for the money card, from the library; null when custom outfits are not ticked. */
export function outfitWording(lib) {
  const e = lookEntry(lib, 'outfit', 'custom-everyone');
  return e && e.businessCase ? e.businessCase : null;
}

/** Risk flags (plain rules): [{ id, level, text }], red first. */
export function flagsFor(record, biz, lib) {
  const b = bdata(lib), F = b.flags || {};
  const out = [], add = (id) => { if (F[id]) out.push({ id, level: F[id].level, text: F[id].text }); };
  const money = biz.money || [], has = (x) => money.includes(x);
  const sells = money.filter((x) => ['shop', 'unlock', 'power'].includes(x));
  const age = ageGroup(record), aud = biz.audience || [];
  const kids = KIDS.includes(age) || aud.includes('kids_families');
  const similar = (biz.similar || []).map((n) => refByName(lib, n)).filter(Boolean);
  if (!money.length) add('no_income');
  if (has('power') && kids) add('p2w_kids');
  if (has('unlock') && kids) add('paywall_kids');
  if (has('unlock') && ['10-20', '20-50'].includes(record.playerCount)) add('paywall_lobbies');
  if (has('custom_outfits') && !sells.length) add('custom_nosales');
  if (has('custom_outfits') && sells.length) add('custom_sales');
  if (has('power') && aud.includes('competitive')) add('power_competitive');
  if (similar.some((g) => g.adult) && KIDS.includes(age)) add('adult_ref');
  const only = (set) => aud.every((a) => set.includes(a));
  if (aud.length && ((age === 'u10' && !aud.includes('kids_families')) || (age === '10-12' && !aud.includes('kids_families') && !aud.includes('teens')) ||
      (age === 'teen' && only(['kids_families'])) || (age === 'adult' && only(['kids_families', 'teens'])))) add('audience_age');
  if (['scary', 'intense'].includes(effectiveScare(record)) && age === 'u10') add('scary_young');
  const nm = clean(record.name, 60).toLowerCase();
  if (nm && similar.some((g) => { const r = plainName(g).replace(/:.*$/, '').toLowerCase(); return r.length > 3 && (nm.includes(r) || r.includes(nm)); })) add('name_close');
  out.sort((a, b2) => (a.level === 'red' ? 0 : 1) - (b2.level === 'red' ? 0 : 1));
  return out;
}

/* ------------------------------------------------------------------------------------------------ */
/* The rules fill-in                                                                                  */
/* ------------------------------------------------------------------------------------------------ */

/** Description, pitch and usp from the facts alone (what shows first, and what stays when there is no AI). */
export function rulesText(facts, audienceLabels, similar) {
  const name = facts.name || 'This game';
  const where = facts.brand ? ` in the world of ${facts.brand}` : facts.setting ? ` set in ${lowFirst(facts.setting)}` : '';
  const usp = facts.toneLine
    ? facts.toneLine
    : `${capFirst(article(facts.noun))} with its own ${facts.tone ? lowFirst(facts.tone) : 'feel'}.`;
  const styled = facts.artTyped ? '' : facts.art;
  const bits = [`${name} is ${article(facts.noun)} for ${facts.playersPhrase}${where}.`];
  if (facts.loop) bits.push(`${facts.loop.replace(/[.!]+$/, '')}.`);
  if (styled || facts.tone) bits.push(`${[styled && `${capFirst(styled)} looks`, facts.tone && `a ${lowFirst(facts.tone)} mood`].filter(Boolean).join(' with ')}${audienceLabels.length ? `, made for ${list(audienceLabels)}` : ''}.`);
  /* The creator's own words are the pitch when they wrote some; the tone line is only for a game described by its feel. */
  const said = clean(facts.desc, 160).replace(/[.!?\s]+$/, '');
  const liked = similar.length && !(said && said.toLowerCase().includes(String(similar[0]).toLowerCase().replace(/:.*$/, '').replace(/\s*\(.*$/, '')));
  const pitch = said
    ? `${name}: ${lowFirst(said)}.${liked ? ` Like ${similar[0]}, with its own twist.` : ''}`
    : `${name}: ${lowFirst(usp.replace(/^[^:]+: /, '').replace(/[.!]+$/, ''))}.${similar.length ? ` Like ${similar[0]}, with its own twist.` : ''}`;
  return { usp: said ? `${capFirst(said)}.` : usp.replace(/[.!]+$/, '.'), description: bits.join(' '), pitch };
}

/**
 * The whole rules fill-in for a record: every card, with nothing from a model. `current` (an existing business object) keeps
 * the cards the creator edited ('you') and the ones the AI wrote ('ai'); the rest are refreshed from the rules.
 */
export function rulesFill(record, dataset, lib, current = null) {
  const cur = current && typeof current === 'object' ? { ...emptyBusiness(), ...current, src: { ...(current.src || {}) }, accepted: { ...(current.accepted || {}) } } : emptyBusiness();
  const facts = describeGame(record, dataset, lib);
  const keep = (card) => cur.src[card] === 'you' || cur.src[card] === 'ai';
  const out = { ...cur };
  const set = (card, apply) => { if (!keep(card)) { apply(); out.src[card] = 'rules'; } };
  set('similar', () => { out.similar = cur.similar && cur.similar.length && cur.src.similar ? cur.similar : defaultSimilar(record, dataset, lib); });
  set('audience', () => { out.audience = suggestedAudience(record, lib, out.similar); out.audienceWhy = ''; });
  const aud = out.audience.map((id) => ((bdata(lib).audiences.find((a) => a.id === id) || {}).label || id).toLowerCase());
  const text = rulesText(facts, aud, out.similar);
  set('usp', () => { out.usp = text.usp; });
  set('pitch', () => { out.description = text.description; out.pitch = text.pitch; });
  out.money = fixMoney(keep('money') ? cur.money : defaultMoney(record, dataset), lib, facts.customOutfits);
  out.src.money = keep('money') ? cur.src.money : 'rules';
  if (!keep('risks')) { out.risks = []; out.src.risks = 'rules'; }
  out.src.name = 'you';
  return out;
}

/** What a stored `business` object may hold: only known fields of the right shape, ids checked against the library. */
export function cleanBusiness(value, lib) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const b = bdata(lib), out = emptyBusiness();
  const aud = new Set(b.audiences.map((a) => a.id));
  const arr = (v, n, len) => (Array.isArray(v) ? v : []).map((x) => clean(x, len)).filter(Boolean).slice(0, n);
  out.audience = (Array.isArray(value.audience) ? value.audience : []).filter((x) => aud.has(x)).slice(0, 2);
  out.audienceWhy = clean(value.audienceWhy, 240);
  out.usp = clean(value.usp, 200);
  out.description = clean(value.description, 700);
  out.pitch = clean(value.pitch, 240);
  out.names = arr(value.names, 4, 40);
  out.similar = arr(value.similar, 5, 40);
  out.money = (Array.isArray(value.money) ? value.money : []).filter((x) => b.money.some((m) => m.id === x));
  out.moneyNote = clean(value.moneyNote, 280);
  out.risks = arr(value.risks, 3, 240);
  for (const card of CARDS) {
    if (['rules', 'ai', 'you'].includes((value.src || {})[card])) out.src[card] = value.src[card];
    if ((value.accepted || {})[card]) out.accepted[card] = true;
  }
  out.done = value.done === true;
  return out;
}

/** The business case as plain lines, for the design document and "copy as text": one entry per card. */
export function businessSummary(record, biz, lib) {
  const b = bdata(lib), label = (list2, id) => (list2.find((x) => x.id === id) || {}).label || id;
  const name = clean(record.name, 60);
  const lines = {
    name: [name || 'Not named yet'],
    audience: [
      biz.audience.length ? `Main audience: ${list(biz.audience.map((a) => label(b.audiences, a).toLowerCase()))}.` : '',
      biz.audienceWhy
    ].filter(Boolean),
    usp: [biz.usp].filter(Boolean),
    pitch: [biz.description, biz.pitch && `Pitch: ${biz.pitch}`].filter(Boolean),
    similar: biz.similar.map((n) => { const g = refByName(lib, n); return g ? `${n}: ${g.who}. Usual age about ${g.ageFrom} to ${g.ageTo} (a guess).` : `${n} (named by you)`; }),
    money: [moneyLine(biz.money, lib).text, biz.moneyNote && `Why this plan (AI draft, not checked): ${biz.moneyNote}`].filter(Boolean),
    risks: [...flagsFor(record, biz, lib).map((f) => `${f.level === 'red' ? 'Red flag: ' : 'Check: '}${f.text}`), ...biz.risks.map((r) => `AI suggestion, not checked: ${r}`)]
  };
  return CARDS.map((card) => ({ card, title: CARD_TITLES[card], lines: lines[card], source: biz.src[card] || 'rules' })).filter((s) => s.lines.length);
}

/**
 * A short fingerprint of the answers an AI draft was written from, so the page can say "the answers changed since this was
 * written". It ignores what does not change the game (flags, signatures, which business cards were accepted).
 */
export function stampOf(record) {
  const biz = record.business ? { ...record.business, accepted: undefined, done: undefined, src: undefined } : null;
  const text = JSON.stringify({ ...record, ...(record.route ? { route: withoutUsual(record.route) } : {}), confirmed: undefined, sure: undefined, source: undefined, business: biz });
  let h1 = 5381;
  for (let i = 0; i < text.length; i += 1) h1 = ((h1 << 5) + h1 + text.charCodeAt(i)) >>> 0;
  return h1.toString(36);
}
