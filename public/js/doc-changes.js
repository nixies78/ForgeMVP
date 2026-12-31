/**
 * doc-changes.js - "Ask for changes" on the finished document, done to the real thing (2026-12-29). The old chat could only rewrite a few paragraphs:
 * asked for another title or another rule it pasted something into the nearest one and said it was done. Now everything a creator can point at is an
 * item with an id (the name, the players, each rule, each person, their own words), the AI answers with the items to change, they are changed where
 * they are kept, and the document is built again and looked at before anything is called done.
 *
 *   itemsOf(...)      the items, each { id, label, text }
 *   changeDesign(...) the answer put into { name, design }; returns what it did
 *   checkDone(...)    held against the document as it is now: what really changed, and what did not
 *
 * Pure: no DOM, no network.
 */
import { answerRows, ruleRows } from './gdd-own.js';
import { renamed } from './doc-front.js';
import { playersLine, saidFacts } from './own-words.js';
import { SKINS } from './look/lists.js';
import { lightSaid } from './look-words.js';
import { IDEA_PARTS, gapAnswers, ideaAnswers, ideaPlaces } from './idea-how.js';

const TEXTS = { typeLabel: 'Kind of game', tagline: 'Line on the cover', pitch: 'The pitch', overview: 'What the game is', audience: 'Who it is for', fun: 'What is fun', twist: 'Its own twist', coreLoop: 'The core loop', win: 'Rule: win', lose: 'Rule: lose', controls: 'Rule: controls', progression: 'Progression', place: 'The place, in its look', layout: 'Layout', goalLine: 'Goal on the screen', toast: 'Short notification', sound: 'Sound' };
/** Lists: [label, title key, line key, a mark for things added]. */
const LISTS = { rules: ['Rule', 'title', 'line'], parts: ['Level or part', 'name', 'line'], content: ['Things to make', 'what', 'count'], pillars: ['Pillar', 'title', 'line'], hud: ['On the screen', 'label', 'note'], systems: ['System', 'name', 'does'], devices: ['Device', 'name', 'why'], risks: ['Risk', 'title', 'line'], make: ['To model or find'], open: ['Still to decide'], firstMinute: ['First minute'] };
export const ADD_LISTS = Object.keys(LISTS).filter((k) => !['devices', 'hud'].includes(k));
const WORDS = { desc: 'Their own words: what you do in it', worldText: 'Their own words: where it is set', playText: 'Their own words: who the player is', castText: 'Their own words: who else is in it' };
const FACTS = { Players: 'players', Sides: 'sides', 'How long': 'session', View: 'view' };

const norm = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const str = (v) => String(v === undefined || v === null ? '' : v).trim();

/** The look that is said in words: the light and the menus. The document prints them in one list, and nothing else in it could change them. */
const LOOK_TITLE = 'The look, one choice at a time';
const lookRow = (doc, title) => str((((doc.sections || []).flatMap((s) => s.blocks || []).find((b) => b && b.title === LOOK_TITLE) || {}).items || []).reduce((t, x) => t || (x.title === title ? x.line : ''), ''));
const MENU_STYLES = Object.values(SKINS).map((x) => x.label);
/** For the reading back: what the document says about them now. */
export const lookLines = (doc) => [['Light', 'Light'], ['UI style', 'Style of the menus and HUD']].map(([row, label]) => [label, lookRow(doc, row)]).filter((x) => x[1]).map((x) => x.join(': '));

/** Everything that can be changed by asking. `own` and `sheet` are null for a game that is one of the setups. */
export function itemsOf({ name, design, doc, own, sheet }) {
  const out = [{ id: 'name', label: 'The name of the game', text: name || '(no name yet)' }];
  const add = (id, label, text) => { if (str(text)) out.push({ id, label, text: str(text) }); };
  if (own) {
    for (const [label, value] of ruleRows(own, sheet)) if (FACTS[label]) add(`f:${FACTS[label]}`, `Rule: ${label.toLowerCase()}`, value);
    for (const a of own.answers) if (answerRows({ answers: [a] }).length) add(`a:${a.key}`, `Rule: ${a.label.toLowerCase()}`, a.value);
    for (const [k, label] of Object.entries(WORDS)) add(`w:${k}`, label, design[k]);
  }
  if (sheet) {
    /* Only what the document prints: "Sound" is written down and shown nowhere, so changing it could never be seen. */
    const printed = ` ${norm(printedText(doc))} `;
    const shown = (t) => printed.includes(` ${norm(t).split(' ').slice(0, 14).join(' ')} `);
    for (const [k, label] of Object.entries(TEXTS)) if (str(sheet[k]) && shown(sheet[k])) add(`s:${k}`, label, sheet[k]);
    for (const [k, [label, a, b]] of Object.entries(LISTS)) (sheet[k] || []).forEach((x, i) => add(`s:${k}:${i}`, a && str(x[a]).length < 50 ? `${label} "${str(x[a])}"` : `${label} ${i + 1}`, a ? `${x[a]} | ${x[b] || ''}` : x));
    if (sheet.popup) add('s:popup', 'Message on the screen', `${sheet.popup.title} | ${sheet.popup.text}`);
  }
  /* What they answered on the page of last questions. */
  if (own) for (const x of gapAnswers(design)) if (own.asked.some((o) => o.question === x.question)) add(`g:${x.i}`, `Their own answer to "${x.question}"`, x.answer);
  /* How the special idea works: their answer, and the four parts of the rule made from it. */
  if (own) ideaAnswers(design).forEach((x, i) => {
    add(`i:${i}:said`, `${x.about || 'The special idea'}: what they said`, x.answer);
    for (const [k, label] of IDEA_PARTS) add(`i:${i}:${k}`, `${x.about || 'The special idea'}: ${label.toLowerCase()}`, ((((sheet || {}).special || [])[i]) || {})[k]);
  });
  if (own) {
    const said = (design.over || {}).look || {}, menus = lookRow(doc, 'UI style');
    add('l:light', 'The light in the game', said.light || lookRow(doc, 'Light').replace(/\s*Those are your words, and they lead\..*$/, ''));
    if (menus) add('l:menus', `Menus and HUD, "style | how they look". The style is one of ${MENU_STYLES.join(', ')}`, `${menus.split(/[.,]/)[0]} | ${said.menus || ''}`);
    const at = out.find((x) => x.id === 'l:menus');
    if (at) at.say = 'Style of the menus and HUD';
  }
  const w = design.walk || {};
  add('h:hero', 'The main character', w.hero);
  if (!w.foeSkip) add('h:foe', 'The boss or main rival', w.foe);
  if (!w.mobSkip && w.fight !== 'no') add('h:mobOwn', 'Who you are up against', w.mobOwn);
  if (!w.peopleSkip) add('h:peopleOwn', 'The people in it', w.peopleOwn);
  if (!w.peopleSkip) (w.people || []).forEach((p, i) => add(`p:people:${i}`, `Person ${i + 1}`, `${p.title || ''} | ${p.text || ''}`));
  if (!w.mobSkip) (w.mobs || []).forEach((p, i) => add(`p:mobs:${i}`, `Enemy ${i + 1}`, `${p.title || ''} | ${p.text || ''}`));
  /* The document's other paragraphs. One that only prints an item above is not offered twice. */
  const known = new Set(out.map((x) => norm(x.text)));
  for (const f of doc.editable) if (!known.has(norm(f.text)) || Object.hasOwn(design.edits || {}, f.id)) add(`d:${f.id}`, f.label, f.text);
  return out;
}

/**
 * "Call it Buoy Brawl" is a name and nothing else, so no AI is asked: one that was, turned the game into one against one on the way.
 * @returns {string} the name, or "" when more is asked than that
 */
export function askedName(text) {
  const m = /^(?:please\s+|can you\s+|could you\s+)*(?:(?:call|name|rename|retitle)\s+(?:it|this|the game|my game)(?:\s+(?:to|as))?|(?:change|set|make)\s+(?:the\s+|its\s+|my\s+)?(?:game'?s?\s+)?(?:name|title)(?:\s+of\s+(?:it|the game|my game))?\s+(?:to|be)?|(?:the|its)\s+(?:name|title)\s+(?:is|should be)|it'?s called|it should be called)\s*:?\s+(.+)$/i.exec(str(text).replace(/[\u2018\u2019]/g, "'"));
  if (!m) return '';
  const name = m[1].replace(/[,\s]*(?:please|instead)?[\s.!]*$/i, '').replace(/^["'\u201c\u201d]+|["'\u201c\u201d]+$/g, '').trim();
  if (!name || name.length > 60 || name.split(/\s+/).length > 8 || /^(?:something|anything|a |an |more|less|better|shorter|longer|funnier|sound)/i.test(name)) return '';
  return /[.;]\s|\b(?:and|then|but|also)\s+(?:make|change|add|set|take|remove|give|put|let|have)\b/i.test(name) ? '' : name;
}

/** What a rule about numbers may only be changed by: a request that is about it. */
const ABOUT = { players: /\b(?:\d+|one|two|three|four|five|six|eight|ten|players?|people|person|teams?|sides?|solo|alone|co-?op|together|multi-?player|friends?|against|versus|vs|v|pairs?|duos?|party|everyone)\b/i,
  session: /\b(?:min(?:ute)?s?|hours?|seconds?|long|longer|short|shorter|quick|quicker|length|time|timer|endless|rounds?|match(?:es)?|sittings?|goes)\b/i };
/** The answer without what nobody asked for: players, sides and length stay unless the request is about them, and so does every line that would then say otherwise. */
export function onlyAsked(instruction, items, answer) {
  const by = new Map(items.map((x) => [x.id, x]));
  const strayed = [];
  if (!ABOUT.players.test(instruction)) strayed.push('players', 'sides');
  if (!ABOUT.session.test(instruction)) strayed.push('minutes');
  if (!strayed.length) return answer;
  const counts = (t) => { const s = saidFacts(t); return JSON.stringify(strayed.map((k) => s[k] || null)); };
  const barred = new Set(strayed.map((k) => `f:${k === 'minutes' ? 'session' : k}`));
  return { ...answer, changes: (answer.changes || []).filter((c) => !barred.has(c.id) && (!by.has(c.id) || !c.text || counts(c.text) === counts(by.get(c.id).text))) };
}

const parts = (text) => { const i = String(text).indexOf('|'); return i < 0 ? [str(text), null] : [str(text.slice(0, i)), str(text.slice(i + 1))]; };
/** A heading the model put in front of the text it belongs to. */
const bare = (text, label) => { const t = str(text); const l = label.toLowerCase(); return t.toLowerCase().startsWith(`${l}:`) ? t.slice(l.length + 1).trim() : t; };

/**
 * The answer put where each thing is kept. `state` is { name, design }, both changed in place (the caller keeps a copy for Undo).
 * @returns {{ id, label, before, after }[]} what was changed, "" for what was taken out
 */
export function changeDesign(state, items, answer) {
  const { design } = state;
  const by = new Map(items.map((x) => [x.id, x]));
  const done = [];
  const sheet = design.front && design.front.data;
  const over = () => (design.over = design.over || {});
  const gone = [];
  for (const c of answer.changes || []) {
    const item = by.get(c.id);
    if (!item || typeof c.text !== 'string') continue;
    let text = bare(c.text, item.label);
    /* "2 players: two on two": the sum is done here. */
    if (c.id === 'f:players') { const now = saidFacts(text); if (now.sides) text = playersLine(now); }
    if (norm(text) === norm(item.text) && text === item.text) continue;
    const [kind, key, n] = c.id.split(':');
    const note = () => done.push({ id: c.id, label: item.say || item.label, before: item.text.replace(/\s*\|\s*$/, ''), after: text });
    if (c.id === 'name') {
      if (!text) continue;
      rename(state, state.name, text);
      state.name = text.slice(0, 60);
      note();
    } else if (kind === 'f') { if (text) { over()[key] = text; note(); } } else if (kind === 'a') { over().answers = { ...(over().answers || {}), [key]: text }; note(); } else if (kind === 'w') {
      if (!text) continue;
      design[key] = text;
      note();
    } else if (kind === 'd') { design.edits = { ...(design.edits || {}) }; if (text) { design.edits[key] = text; note(); } } else if (kind === 's' && sheet) {
      if (n === undefined && key !== 'popup') { sheet[key] = text; if (key === 'win' || key === 'lose') sheet.mine = { ...(sheet.mine || {}), [key]: true }; clearEdit(design, item.text); note(); } else if (key === 'popup') { const [title, line] = parts(text); sheet.popup = text ? { ...sheet.popup, title: line === null ? sheet.popup.title : title, text: line === null ? title : line } : null; note(); } else if (!text) { gone.push([sheet[key], Number(n)]); note(); } else {
        const [, a, b] = LISTS[key], i = Number(n);
        if (!a) sheet[key][i] = text; else { const [title, line] = parts(text); sheet[key][i] = { ...sheet[key][i], ...(line === null ? { [b]: title } : { [a]: title, [b]: line }), ...(sheet[key][i].from ? { from: 'said' } : {}) }; }
        note();
      }
    } else if (kind === 'g') {
      const { answers } = design.walk.how || {};
      if (!answers || !answers[Number(key)]) continue;
      /* Taken out, it is an open question again. */
      answers[Number(key)] = text ? { pick: null, own: text } : { pick: null, own: '', skip: true };
      note();
    } else if (kind === 'i') {
      if (!text) continue;
      if (n === 'said') {
        /* The numbers count the answered questions about the idea only. */
        const { answers } = design.walk.how, at = ideaPlaces(design)[Number(key)];
        if (at === undefined) continue;
        answers[at] = { pick: null, own: text };
      } else if (sheet && (sheet.special || [])[Number(key)]) sheet.special[Number(key)][n] = text; else continue;
      note();
    } else if (kind === 'l') {
      if (!text) continue;
      const look = (over().look = { ...(over().look || {}) });
      if (key === 'light') {
        look.light = text;
        const near = (lightSaid(text) || {}).id;
        if (near) Object.assign(design, { light: near, confirmed: { ...(design.confirmed || {}), light: false }, fromDesc: { ...(design.fromDesc || {}), light: 'said' } });
      } else {
        const [style, line] = parts(text), skin = Object.keys(SKINS).find((k) => norm(SKINS[k].label) === norm(style));
        look.menus = line === null ? (skin ? '' : text) : line;
        if (skin) { design.menus = SKINS[skin].kit; design.confirmed = { ...(design.confirmed || {}), menus: true }; design.walk = { ...(design.walk || {}), menus: { ...((design.walk || {}).menus || {}), skin } }; }
      }
      note();
    } else if (kind === 'h') { design.walk[key] = text; note(); } else if (kind === 'p') {
      const w = design.walk, i = Number(n), was = w[key][i], sk = key === 'people' ? 'peopleSketch' : 'mobSketch';
      const keptOf = (k) => k.of === `${was.title}: ${was.text}` || (was.title && k.name === was.title);
      if (!text) { gone.push([w[key], i]); if (w[sk] && w[sk].kept) w[sk] = { ...w[sk], kept: w[sk].kept.filter((k) => !keptOf(k)) }; } else {
        const [title, line] = parts(text), now = { ...was, title: title || was.title, text: line === null ? was.text : line };
        if (w[sk] && w[sk].kept) w[sk] = { ...w[sk], kept: w[sk].kept.map((k) => (keptOf(k) ? { ...k, name: now.title, of: `${now.title}: ${now.text}` } : k)) };
        if (was.title && now.title !== was.title) rename(state, was.title, now.title);
        design.walk[key][i] = now;
      }
      note();
    }
  }
  /* Taken out last and from the end, so the numbers of the others stay right. */
  gone.sort((x, y) => y[1] - x[1]).forEach(([list, i]) => list.splice(i, 1));
  for (const r of answer.rename || []) {
    if (!r || str(r.from).length < 3 || !str(r.to) || str(r.from) === str(r.to)) continue;
    if (rename(state, str(r.from), str(r.to))) done.push({ id: 'rename', label: `"${str(r.from)}" everywhere`, before: str(r.from), after: str(r.to) });
  }
  if (sheet) for (const a of answer.add || []) {
    if (!a || !ADD_LISTS.includes(a.list) || !str(a.title || a.line)) continue;
    /* "Grumpy goose | One goose…" as the line, with the title beside it already. */
    if (str(a.title) && norm(parts(a.line)[0]) === norm(a.title) && parts(a.line)[1]) a.line = parts(a.line)[1];
    const [label, t, l] = LISTS[a.list];
    /* "New", with the name of one that is there: that one, changed. Two rules called "Offering care", one with four kinds of help and one with five, is the old fact kept. */
    const at = t && str(a.line) ? (sheet[a.list] || []).findIndex((x) => norm(x[t]) === norm(a.title)) : -1;
    if (at >= 0) {
      const was = sheet[a.list][at];
      if (norm(was[l]) === norm(a.line)) continue;
      sheet[a.list][at] = { ...was, [l]: str(a.line), ...(was.from ? { from: 'said' } : {}) };
      clearEdit(design, was[l]);
      done.push({ id: `s:${a.list}:${at}`, label: `${label} "${str(was[t])}"`, before: `${was[t]} | ${was[l] || ''}`, after: `${was[t]} | ${str(a.line)}` });
      continue;
    }
    sheet[a.list] = [...(sheet[a.list] || []), t ? { [t]: str(a.title), [l]: str(a.line), ...(['rules', 'parts'].includes(a.list) ? { from: 'said' } : {}) } : str(a.title || a.line)];
    done.push({ id: `s:${a.list}:+`, label: `${label} (new)`, before: '', after: [str(a.title), str(a.line)].filter(Boolean).join(' | ') });
  }
  return done;
}
/** A paragraph edited by hand prints instead of the item it came from: once the item is changed, the item is what counts. */
function clearEdit(design, before) { for (const [k, v] of Object.entries(design.edits || {})) if (norm(v) === norm(before)) delete design.edits[k]; }

function rename(state, from, to) {
  if (str(from).length < 3) return false;
  const { design } = state;
  let hit = false;
  for (const k of ['desc', 'worldText', 'playText', 'castText', 'signature', 'edits', 'over', 'front', 'walk', 'business']) {
    if (!design[k]) continue;
    const next = renamed(design[k], from, to);
    if (JSON.stringify(next) !== JSON.stringify(design[k])) { design[k] = next; hit = true; }
  }
  return hit;
}

/**
 * What really changed in the document: `printed` is all of its text now. A change that cannot be read there is not called done.
 * @returns {{ done: object[], missed: object[] }}
 */
export function checkDone(changed, printed) {
  const now = ` ${norm(printed)} `;
  const seen = (t) => str(t).split('|').map(norm).filter(Boolean).every((x) => now.includes(` ${x.split(' ').slice(0, 14).join(' ')} `));
  const done = [], missed = [];
  for (const c of changed) {
    const whole = ` ${norm(c.before.replace('|', ' '))} `;
    const ok = c.after ? seen(c.after) : !c.before || !now.includes(whole);
    (ok ? done : missed).push(c);
  }
  return { done, missed };
}

const names = (list) => { const l = [...new Set(list)]; return l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`; };
const low = (t) => t.charAt(0).toLowerCase() + t.slice(1);
/**
 * What is said back: from what was checked, never from what the AI says it did. `parts` is each thing they asked for, read back in the finished
 * document ({ ask, there, missing }): the ones that are not there are named.
 */
export function sayDone({ done, missed }, couldnt = '', parts = [], old = []) {
  const out = [];
  if (done.length) out.push(`Changed: ${names(done.map((c) => low(c.label.replace(/^Rule: /, 'the rule for '))))}.`);
  if (missed.length) out.push(`I tried to change ${names(missed.map((c) => low(c.label)))}, but it does not show in the document, so count that as not done.`);
  /* Everything they asked for was found in the document: an excuse beside that is wrong ("some text is necessary", of screens without any). */
  if (parts.length && parts.every((p) => p.there === true)) couldnt = '';
  const no = str(couldnt).replace(/^(?:i\s+)?(?:couldn't|could not|can't|cannot)\s+/i, '');
  if (no) out.push(`I could not do this: ${no.replace(/[.\s]*$/, '')}.`);
  const left = parts.filter((p) => p.there === false && !(p.admitted && no));
  if (left.length) out.push(`Not done yet: ${left.map((p) => `“${str(p.ask).replace(/[.\s]*$/, '')}”${p.missing && !no ? ` (${str(p.missing).replace(/[.\s]*$/, '')})` : ''}`).join('; ')}. Ask for ${left.length > 1 ? 'those' : 'that'} again on ${left.length > 1 ? 'their' : 'its'} own, or change the paragraph with its Edit button.`);
  if (old.length) out.push(`${old.length > 1 ? 'These lines still say' : 'This line still says'} it the old way: ${old.slice(0, 3).map((l) => `“${l.length > 140 ? `${l.slice(0, 137).replace(/\s+\S*$/, '')}…` : l}”`).join(' ')}${old.length > 3 ? ` and ${old.length - 3} more` : ''}. Change ${old.length > 1 ? 'them' : 'it'} with the Edit button beside ${old.length > 1 ? 'each' : 'it'}.`);
  if (!out.length) out.push('Nothing was changed. Try saying which part you mean and what it should say.');
  return out.join(' ');
}

/** The items that print these lines of the document ("title: line"): the ones to put right when the lines still give the old fact. */
export function itemsIn(items, lines) {
  const said = lines.map((l) => ` ${norm(l)} `);
  return items.filter((x) => { const bits = x.text.split('|').map(norm).filter((b) => b.split(' ').length > 2); return bits.some((b) => said.some((l) => l.includes(` ${b.split(' ').slice(0, 12).join(' ')} `) || (l.trim().split(' ').length > 3 && b.includes(l.trim().replace(/^.*?: /, ''))))); });
}

/** All the words a document prints, for checkDone. */
export function printedText(doc) {
  const out = [doc.meta.name, doc.cover.tagline, doc.cover.strapline];
  const go = (v, k) => { if (typeof v === 'string') { if (!v.startsWith('data:') && !['type', 'editId', 'src', 'key', 'kind'].includes(k)) out.push(v); } else if (Array.isArray(v)) v.forEach((x) => go(x)); else if (v && typeof v === 'object') Object.entries(v).forEach(([x, y]) => go(y, x)); };
  for (const s of doc.sections) { out.push(s.lead); s.blocks.forEach((b) => go(b)); }
  return out.filter(Boolean).join(' \n ');
}
