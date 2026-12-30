/**
 * idea-how.js - how the game's special idea works (2026-12-29, the owner: "Yes, add them"). In a test of 20 games the thing that made each one special
 * (a farm on a tortoise that never stops, ghosts who scare off house buyers) got a sentence in the document and no rules. One short page of the design
 * walk now asks one or two questions written for that game (server/idea-questions.mjs), and the document says each answer as a rule in four parts:
 * what the player does, what happens, what limits it and how it goes wrong.
 *
 * Since 30 December (the owner: "Yes, add them") the same page also asks about the gaps: what somebody who builds the game would have to make up, because
 * it was never typed (how it is won, how many nights, who the captain is). It is one page and one set of questions, three at most, so nobody is asked
 * twice. An answer about the special idea becomes a rule in four parts; an answer about a gap is the creator's own word on it and beats every guess.
 *
 * What is kept, on state.design.walk.how (saved with the game):
 *   v         3 since the gaps are asked for too; an older game has none, and keeps its document as it was
 *   key       the words the questions were made from; kept: the people and enemies they had picked by then
 *   list      [{ kind: 'idea' | 'gap', topic, about, question, options: [{ title, text }] }], at most three; none when their words explain it already.
 *             One without a kind is about the special idea
 *   answers   [{ pick: { title, text } | null, own, skip }], one for each question
 *   why       'failed' or 'off' when there are none for another reason
 *   seen      the questions were on the screen; passed: they went on from them
 *   skip      "Skip all" was pressed: the answers stay on the page and out of the document
 *
 * Pure: no DOM, no network. Used by the pages, the document and the server.
 */
import { aboutChildren } from './grown-ups.js';

export const MAX_IDEA_QUESTIONS = 2;
/** All questions on the page together. */
export const MAX_LAST_QUESTIONS = 3;
/** What a gap can be about. */
export const GAP_TOPICS = ['win', 'lose', 'play', 'players', 'amount', 'who', 'place', 'change', 'secret', 'rule'];
export const MAX_IDEA_OWN = 300;
/** The four parts of a rule, as the document heads them. */
export const IDEA_PARTS = [['does', 'What the player does'], ['happens', 'What happens'], ['limit', 'What limits it'], ['wrong', 'How it goes wrong']];

const say = (v) => String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim();
const dot = (t) => (t && !/[.!?…]["')\]]?$/.test(t) ? `${t}.` : t);

/** The words of theirs a question is made from. An idea of ours they clicked says nothing new about how the game works. */
export function ideaWords(design) {
  const d = design || {}, w = d.walk || {};
  const typed = (words, from) => (say(w[words]) && w[words] !== w[from] ? say(w[words]) : '');
  return { desc: say(d.desc), like: say(d.playsLike || (d.route || {}).playsLike), world: say(d.worldText), play: say(d.playText), cast: say(d.castText), foes: w.mobSkip ? '' : typed('mobOwn', 'mobFrom'), people: w.peopleSkip ? '' : typed('peopleOwn', 'peopleFrom') };
}
export const ideaKey = (design) => JSON.stringify([ideaWords(design), (((design || {}).route) || {}).age || null, ...((design || {}).walk && design.walk.feel && design.tone ? [design.tone] : [])]);
/** The gaps also depend on what they picked and typed about the rules. */
export const lastKey = (design) => {
  const r = (design || {}).route || {}, v = r.v2 || {};
  return JSON.stringify([ideaKey(design), v.answers || null, v.own || null, (r.q || {}).loop_what || null, r.band || null]);
};
/** Were the questions made from other words than there are now? */
export const lastOld = (design) => { const how = ((design || {}).walk || {}).how; return Boolean(how && how.key && how.key !== (how.v === 3 ? lastKey(design) : ideaKey(design))); };
/** The people and enemies they picked: what a question about somebody may have been answered with since. */
export function lastKept(design) {
  const w = (design || {}).walk || {}, of = (list) => (Array.isArray(list) ? list : []).map((x) => `${say(x.title)}: ${say(x.text)}`);
  return [...(w.mobSkip ? [] : of(w.mobs)), ...(w.peopleSkip ? [] : of(w.people)), w.foeSkip ? '' : say(w.foe), say(w.hero)].filter(Boolean).join(' | ').slice(0, 900);
}

/** What was answered to question `i`, in one piece: the picked answer, then their own words. */
export function answerText(answer) {
  const a = answer || {};
  return [a.pick ? dot(say(a.pick.text)) : '', dot(say(a.own))].filter(Boolean).join(' ');
}
export const ideaAnswered = (how) => ((how || {}).answers || []).some((a) => answerText(a));

/** Every question with what was answered to it: [{ i, kind, topic, about, question, answer, by, skip }]. */
function asked(design) {
  const how = ((design || {}).walk || {}).how;
  if (!how || !Array.isArray(how.list)) return [];
  return how.list.slice(0, MAX_LAST_QUESTIONS).map((x, i) => {
    const a = (how.answers || [])[i] || {}, skip = Boolean(how.skip || a.skip);
    return { i, kind: x.kind === 'gap' ? 'gap' : 'idea', topic: say(x.topic), about: say(x.about), question: say(x.question), answer: skip ? '' : answerText(a), by: !a.pick ? 'said' : say(a.own) ? 'both' : 'picked', skip };
  });
}
/** Whether this answer may go into the game: never one that brings a child into a romance. */
const allowed = (design) => { const w = Object.values(ideaWords(design)); return (x) => x.answer && !aboutChildren(...w, x.answer); };

/** For the document and for the AI that writes it: [{ about, question, answer }], only what was answered. An answer that brings a child into a romance is left out. */
export function ideaAnswers(design) {
  return asked(design).filter((x) => x.kind === 'idea').slice(0, MAX_IDEA_QUESTIONS).filter(allowed(design)).map(({ about, question, answer, by }) => ({ about, question, answer, by }));
}
/** Where each of ideaAnswers() stands in the list of questions. */
export const ideaPlaces = (design) => asked(design).filter((x) => x.kind === 'idea').slice(0, MAX_IDEA_QUESTIONS).filter(allowed(design)).map((x) => x.i);

/** What they answered about the gaps: [{ i, topic, about, question, answer, by }]. As good as typed: it beats every guess. */
export const gapAnswers = (design) => asked(design).filter((x) => x.kind === 'gap').filter(allowed(design)).map(({ kind, skip, ...x }) => x);
/** What they were asked and did not answer: [{ topic, about, question }]. It is still open, and the document says so. Nothing for games from before. */
export function leftOpen(design) {
  const how = ((design || {}).walk || {}).how;
  return how && how.v === 3 && how.seen && how.passed ? asked(design).filter((x) => !x.answer).map(({ topic, about, question }) => ({ topic, about, question })) : [];
}

const SMALL = new Set('a an and the of in on at to with for from his her its their he she it they is are was be has have who that this as by or but my your i you when then each every if not no can only one two into out up down all some more less other them so than until while after before again'.split(' '));
const stem = (x) => x.replace(/(?:ies|es|s|ing|ed)$/, '').slice(0, 7);
const key = (t) => [...new Set((say(t).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((x) => x.length > 2 && !SMALL.has(x)).map(stem))];
/** Is the answer in these words? Most of what it names has to be there: a rule about something else is not their answer. */
export function saysAnswer(answer, text) {
  const want = key(answer), has = new Set(key(text));
  return !want.length || want.filter((x) => has.has(x)).length >= Math.max(1, Math.ceil(want.length * 0.35));
}

/**
 * Which answers are not rules yet: [{ i, why: 'missing' | 'part' | 'other' }]. `rules` is [{ does, happens, limit, wrong }] in the order of the answers.
 */
export function ideaGaps(answers, rules) {
  const list = Array.isArray(rules) ? rules : [];
  return answers.map((a, i) => {
    const r = list[i];
    if (!r || typeof r !== 'object') return { i, why: 'missing' };
    if (IDEA_PARTS.some(([k]) => say(r[k]).length < 12)) return { i, why: 'part' };
    return saysAnswer(a.answer, IDEA_PARTS.map(([k]) => r[k]).join(' ')) ? null : { i, why: 'other' };
  }).filter(Boolean);
}

/** The document's part: every answer in their own words first, then the rule. Without the AI their answer still stands there. */
export function ideaBlocks(answers, sheet) {
  const rules = (sheet && sheet.special) || [];
  if (!answers.length) return [];
  const blocks = answers.map((a, i) => {
    const r = rules[i] || {};
    /* Said openly, never left out in silence. */
    const left = IDEA_PARTS.filter(([k]) => !say(r[k])).map(([, title]) => title.toLowerCase());
    return { type: 'titled', idea: i, title: a.about ? `How it works: ${a.about.charAt(0).toLowerCase()}${a.about.slice(1)}` : 'How the special idea works',
      items: [{ title: { picked: 'You picked', both: 'You picked, and added' }[a.by] || 'You said', line: a.answer, said: true }, ...IDEA_PARTS.filter(([k]) => say(r[k])).map(([k, title]) => ({ title, line: r[k], part: k })), ...(left.length ? [{ title: 'Still to work out', line: `${left.join(', ').replace(/^./, (x) => x.toUpperCase())}.` }] : [])] };
  });
  return [...blocks, rules.length ? { type: 'para', text: 'The steps and numbers under your answers are suggestions to start from. Change any of them.', small: true } : null].filter(Boolean);
}

/** The rules as the finished document prints them, after every check: what the last check looks at. */
export function printedIdeas(sections, count) {
  const out = Array.from({ length: count }, () => ({}));
  for (const s of sections || []) for (const b of s.blocks || []) if (Number.isInteger(b.idea) && out[b.idea]) for (const x of b.items || []) if (x.part) out[b.idea][x.part] = x.line;
  return out;
}
