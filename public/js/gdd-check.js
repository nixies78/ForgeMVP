/**
 * gdd-check.js - the finished design document compared with what the creator said (2026-12-29). Two checks run on every document of a game
 * somebody described (own-game.js):
 *
 *   by rule   every sentence Forge or the AI wrote is held against the plain facts: how many play, how long, whether anyone is fought, whether it
 *             ends, what is kept, the age rating. A sentence that goes against one is taken out, doubled words and full stops are put right.
 *             The creator's own words are never touched.
 *   by an AI  the lines are read against the same facts (server/gdd-sheet.mjs, POST /api/gdd-check); what it finds is kept in `front.fixes` as
 *             { line, fix } and put in here, so the page and the PDF are always the same.
 *
 * Pure: no DOM, no network.
 */

import { ruleWords, stillOpen } from './own-game.js';
import { saysAnswer } from './idea-how.js';

const NOT = /\b(?:no|not|never|nothing|nobody|none|without|cannot|can't|isn't|aren't|don't|doesn't|instead of|rather than)\b/i;
const squash = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Chapters about the game. The others (business, team, risks) talk about real teams, players and monsters of work. */
const GAME_PARTS = new Set(['exec', 'mechanics', 'art', 'crowd', 'people', 'enemies', 'screens', 'levels']);
/** Too strong for the youngest, unless it is the creator's own word. */
const STRONG = /\b(?:blood\w*|gore|gory|hell|hellscape|hellish|demons?|demonic|satan\w*|pentagrams?|flesh|corpses?|severed|slaughter\w*|massacre)\b/gi;

/** The creator's own words in one string, squashed, to tell whether a word or a line is theirs. */
export const typedOf = (record) => squash([record.name, record.desc, record.playsLike, record.worldText, record.playText, record.castText, record.lookText, record.heroText, record.foeText, record.feelText, record.signature, record.keep, record.never,
  ...(record.ideaHow || []).map((x) => x.answer), ...(record.asked || []).map((x) => x.answer), ...ruleWords(record.route), ...(record.people || []).flatMap((p) => [p.name, p.who, p.nature, p.look]), ...(record.enemies || []).flatMap((e) => [e.name, e.look, e.does]), record.crowd && record.crowd.who].filter(Boolean).join(' . '));

/** The rules for one game: [{ test(sentence) -> bool }]. */
export function rulesFor(own, record) {
  const typed = typedOf(record);
  const says = (re) => (t) => re.test(t) && !NOT.test(t);
  const out = [];
  if (own.solo) out.push(says(/\b(?:teammates?|other players|another player|with (?:your )?friends|friends playing|play(?:ing|ed)? together|co-?op(?:erative)?|multiplayer|two teams|each team|spectat\w*|compare notes)\b/i));
  if (own.noFoes) out.push(says(/\b(?:enem(?:y|ies)|combat|hit points|boss fights?)\b/i));
  /* One battle at a time: a line that has them walking about is another game's. */
  if (own.battles && !own.roams) out.push(says(/\b(?:enem(?:y|ies)|monsters?|opponents?|foes|creatures)\b[^.]*\b(?:roam\w*|wander\w*|patrol\w*|chas(?:e|es|ing)|navmesh|line of sight)\b|\b(?:pathfind\w*|navmesh|patrol (?:routes?|paths?))\b/i));
  /* Lag and matchmaking are no worry of a game nobody plays online, and a sofa none of one nobody shares. */
  if (own.ways && own.waysKept && !own.online) out.push(says(/\b(?:lag(?:gy|s)?|latency|matchmaking|matchmake\w*|netcode|high ping|disconnect\w*|dedicated servers?|online (?:play|players?|multiplayer|co-?op|match\w*|lobby|lobbies)|lose (?:their|the) connection)\b/i));
  if (own.ways && own.waysKept && !own.couch) out.push(says(/\b(?:couch|split[- ]?screen|second controller|same (?:sofa|couch|screen together))\b/i));
  if (own.endless) out.push(says(/\b(?:finish line|last level|final level|next level|level \d+|complete (?:all|every) (?:the )?levels?)\b/i));
  if (own.said.noScore) out.push(says(/\b(?:high scores?|scor(?:e|es|ing)|leaderboards?)\b/i));
  if (own.said.noLose) out.push(says(/\b(?:game over|you lose|lose a life|lives left|start again from)\b/i));
  if (own.keeps) out.push((t) => /\bnothing (?:carries|is (?:kept|saved|carried)|stays)\b/i.test(t));
  /* "Romance novels that throw roses" are monsters, and the creator's own: a word they wrote themselves is never the fault in a line. */
  if (!record.romance) out.push((t) => !NOT.test(t) && (t.match(/\b(?:romanc\w*|love interests?|dating|flirt\w*)\b/gi) || []).some((w) => !` ${typed} `.includes(` ${squash(w).replace(/s$/, '')}`)));
  const age = Number((/\d+/.exec(String(record.ageBand || (record.route || {}).age || '')) || [])[0]) || 12;
  if (age < 12) out.push((t) => (t.match(STRONG) || []).some((w) => !` ${typed} `.includes(` ${w.toLowerCase()} `)));
  const firmCount = own.said.players || own.solo;
  if (firmCount && own.span) out.push((t) => [...t.matchAll(/\b(\d{1,3})(?:\s*(?:-|–|to)\s*(\d{1,3}))?[- ]players?\b/gi)].some((m) => Number(m[2] || m[1]) > own.span[1] || (m[2] && Number(m[1]) < own.span[0])));
  const min = own.said.minutes;
  if (min) out.push((t) => [...t.matchAll(/\b(\d{1,3})(?:\s*(?:-|–|to)\s*(\d{1,3}))?[- ]min(?:ute)?s?\s+(?:a |per |each |long )?(match|matches|round|run|session|game)s?\b/gi)].some((m) => m[3].toLowerCase().startsWith(min.of.slice(0, 3)) && (Number(m[2] || m[1]) > min.to || Number(m[1]) < min.from)));
  return out;
}

/** Doubled words, doubled full stops, stray spaces. */
export function tidyProse(text) {
  return String(text)
    .replace(/\b(\p{L}{2,})(\s+\1)+\b/giu, (m, w) => (/^(that|had|bye|ha|no|so|very|knock)$/i.test(w) ? m : w))
    .replace(/([^.])\.\.(?!\.)/g, '$1.').replace(/([!?])\./g, '$1').replace(/\s+([,.;:!?])(?=\s|$)/g, '$1').replace(/[ \t]{2,}/g, ' ').trim();
}

const split = (t) => t.match(/[^.!?]+(?:[.!?]+["')\]]*(?=\s|$)|[.!?]+(?=\S)|$)/g) || [t];
/** Text without the sentences that go against the facts. '' when nothing is left. */
export function fitText(text, rules) {
  const t = String(text || '');
  if (!t || !rules.some((bad) => bad(t))) return t;
  /* A sentence split at "1.5" or "Mr." is joined again by keeping what matches only as whole pieces. */
  return split(t).filter((x) => !rules.some((bad) => bad(x))).join('').trim();
}

const SCREEN_LINES = { goalLine: 'Goal shown on the screen', popup: 'Message shown on the screen', toast: 'Short notification on the screen' };
/** What the AI wrote about this game, without the parts the facts rule out. Null when it wrote no such thing (an older draft, or none). */
export function fitSheet(front, own) {
  if (!front || front.sheet !== 2 || !own) return null;
  const list = (k) => (Array.isArray(front[k]) ? front[k] : []);
  const firmNo = (key) => { const a = own.answer(key); return Boolean(a && a.from !== 'guess' && a.ids.every((x) => ['none', 'no'].includes(x))); };
  const gone = { health: firmNo('health') && own.at('failure')[0] !== 'lives', score: own.said.noScore || firmNo('scoring'), 'team-scores': own.solo || own.said.noScore, money: firmNo('money'), 'players-left': own.solo, lives: own.said.noLose, ammo: own.noFoes };
  /* What the last check put right in the messages on the screen. */
  const right = new Map((Array.isArray(front.fixes) ? front.fixes : []).filter((f) => f && typeof f.line === 'string').map((f) => [squash(f.line), String(f.fix || '').replace(/^[^:]{3,40}: /, '')]));
  const now = (label, t) => { const k = squash(`${label}: ${t}`); return t && right.has(k) ? right.get(k) : t; };
  const mute = Boolean(own.said.noText);
  const out = { ...front, hud: list('hud').filter((h) => !gone[h.kind] && !(mute && ['objective', 'prompt'].includes(h.kind))) };
  for (const [k, label] of [['goalLine', SCREEN_LINES.goalLine], ['toast', SCREEN_LINES.toast]]) if (front[k]) out[k] = mute ? '' : now(label, front[k]);
  if (front.popup) { const t = mute ? '' : now(SCREEN_LINES.popup, front.popup.text); out.popup = t ? { ...front.popup, text: t } : null; }
  /* How it is won and lost: what they answered when they were asked, unless the document says it already or they changed that line since. Left open, it
   * is marked as a suggestion. */
  for (const k of ['win', 'lose']) {
    const theirs = (own.asked || []).filter((x) => x.topic === k).map((x) => x.answer).join(' ');
    if (front.mine && front.mine[k]) continue;
    if (theirs && !(front[k] && saysAnswer(theirs, front[k]))) out[k] = theirs;
    else if (!theirs) { const t = stillOpen(own, k, front[k]); if (t) out[k] = t; }
  }
  if (stillOpen(own, 'change', front.progression)) out.progression = stillOpen(own, 'change', front.progression);
  for (const k of ['pillars', 'rules', 'parts', 'content', 'systems', 'risks', 'devices', 'make', 'open', 'firstMinute', 'screens']) out[k] = list(k);
  return out;
}

const drop = Symbol('drop');
/** One block with every string it prints passed through `fix(text, title)`; a string that comes back empty takes its item, row or block with it. */
function mend(b, fix) {
  const line = (t, title) => { const v = fix(t, title); return v ? v : drop; };
  const items = (list, f) => (list || []).map(f).filter((x) => x !== drop);
  switch (b.type) {
    case 'para': case 'callout': { if (b.edited) return b; const t = line(b.text, b.title); return t === drop ? null : { ...b, text: t }; }
    case 'titled': case 'cards': { const kept = items(b.items, (i) => { if (!i.line) return i; const t = line(i.line, i.title); return t === drop ? (i.keep ? { ...i, line: 'What happens here is still to decide.' } : drop) : { ...i, line: t }; }); return kept.length ? { ...b, items: kept } : null; }
    case 'list': { const kept = items(b.items, (i) => (typeof i === 'string' ? line(i, b.title) : i)); return kept.length ? { ...b, items: kept } : null; }
    case 'facts': { const kept = items(b.items, (i) => { const t = line(i.value, i.label); return t === drop ? drop : { ...i, value: t }; }); return kept.length ? { ...b, items: kept } : null; }
    case 'table': { const kept = items(b.rows, (r) => { const cells = r.map((c, n) => (n && typeof c === 'string' && c.length > 3 ? line(c, r[0]) : c)); return cells.includes(drop) ? drop : cells; }); return kept.length ? { ...b, rows: kept } : null; }
    case 'loop': return { ...b, outcomes: items(b.outcomes, (o) => { const t = line(o.detail, o.label); return t === drop ? drop : { ...o, detail: t }; }) };
    default: return b;
  }
}

/** Blocks that are the creator's own words, and never checked. */
const THEIRS = new Set(['pro_exec_name', 'pro_exec_words', 'pro_exec_like', 'pro_art_world', 'pro_art_cast', 'pro_art_group']);
const isTheirs = (b, typed) => Boolean(b.edited || (b.editId && THEIRS.has(b.editId)) || (b.type === 'para' && b.text && b.text.length > 12 && typed.includes(squash(b.text))));

/** The questions they were asked and left open: listed as asked, whatever an AI's last reading makes of them. */
const openAsked = (record) => new Set(((record && record.leftOpen) || []).map((x) => squash(x.question)));

/**
 * The last check of a document's sections: [{ id, blocks }] in, the same out without what contradicts the facts. `fixes` are the AI's.
 * Returns { sections, taken: how many lines were put right or taken out }.
 */
export function checkSections(sections, own, record, fixes = []) {
  const left = openAsked(record), typed = typedOf(record), rules = rulesFor(own, record);
  const said = new Map((fixes || []).filter((f) => f && typeof f.line === 'string').map((f) => [squash(f.line), String(f.fix || '')]));
  let taken = 0;
  const out = sections.map((s) => {
    const game = GAME_PARTS.has(s.id);
    const fix = (text, title) => {
      if (typeof text !== 'string' || !text) return text;
      if (typed.includes(squash(text)) && squash(text).length > 12) return tidyProse(text);
      const key = squash(text);
      if (left.has(key)) return text;
      let t = said.has(key) ? said.get(key) : said.has(squash(`${title || ''} ${text}`)) ? said.get(squash(`${title || ''} ${text}`)) : text;
      if (title && t.toLowerCase().startsWith(`${String(title).toLowerCase()}: `)) t = t.slice(String(title).length + 2);
      t = tidyProse(game ? fitText(t, rules) : t);
      if (t !== text) taken += 1;
      return t;
    };
    return { ...s, blocks: s.blocks.map((b) => (isTheirs(b, typed) ? b : mend(b, fix))).filter(Boolean) };
  });
  return { sections: out, taken };
}

/** Lines worth an AI's reading: everything about the game that is not the creator's own words, as "title: line", each once. */
export function linesToCheck(sections, record, max = 130, sheet = null) {
  const typed = typedOf(record), out = [], seen = openAsked(record);
  /* How it looks, sells and is built comes from other pages and from Forge itself: the reader only took harmless lines out of those. */
  const parts = new Set(['exec', 'mechanics', 'enemies', 'levels', 'appendix']);
  const put = (text, title) => {
    if (typeof text === 'string' && text.length > 14 && !typed.includes(squash(text)) && !seen.has(squash(text))) { seen.add(squash(text)); out.push(title ? `${title}: ${text}` : text); }
    return text;
  };
  if (sheet) { put(sheet.goalLine, SCREEN_LINES.goalLine); put((sheet.popup || {}).text, SCREEN_LINES.popup); put(sheet.toast, SCREEN_LINES.toast); }
  for (const s of sections) if (parts.has(s.id)) for (const b of s.blocks) {
    if (isTheirs(b, typed) || /Image prompt|Style block|Patterns|Classes|Widget list|Type$|How complete|^How to start/i.test(b.title || '') || ['fonts', 'swatches', 'pictures', 'meter', 'callout', 'classes'].includes(b.type)) continue;
    mend(b, put);
  }
  return out.slice(0, max);
}
