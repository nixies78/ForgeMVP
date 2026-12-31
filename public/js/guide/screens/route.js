/**
 * Screen - the gameplay question route (ported from ForgeRouteLab, 2026-12-07).
 *
 * One screen with a step in the address (#/route/<step>): what players mostly do, how many take part, what age it is
 * for, which setup fits closest, what else is in the game, how it is structured, how players progress, how they play
 * together, how a big match plays out, how long a session is, and the rules. The logic (which setups fit a player
 * count, the tick-list, locked progress choices, the age limits on scariness) is route/engine.js, taken as it was in
 * the lab; this file only draws it in the guide's own cards and buttons.
 *
 * With the design questions v2 loaded (always, unless their file could not be read) the guide answers what it can itself and asks only
 * what is left (2026-12-27, route/decide.js): one question to a page, big pictures, short answers, one click and on. What each answer
 * means is behind "What do these mean?". Then "Here's your game" shows the main answers as pictures and everything else behind "See
 * all answers"; clicking one opens its page and comes back. Without that file the route asks its own questions, as it did before.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle, paragraph, sectionHeading } from '../render/ui.js';
import { RouteEngine as E, RouteData as D, connectRoute } from '../../route/apply.js';
import { recordFromState, routeSteps, routeStepOf } from '../state.js';
import { walkOf, worldAnswers } from '../walk.js';
import { briefOf, unknownLooks } from '../../look-brief.js';
import { answerIcon, gameTypeIcon, routeIcon, packIcon, v2AnswerIcon } from '../choice-icon.js';
import { RATING_GUESS, ratingOf } from '../../age-rating.js';
import { ageSlider } from '../render/age-slider.js';
import { MAX_LIKE, MAX_WORDS, bothBoxes, boxesOf, cleanWords } from '../../two-boxes.js';
import { archOf, settleRoute, isFirm, stepOfKey, chooseKind, chooseModes, chooseSetup, playModes, keyOf, kindOf, kindsToOffer, setupChoices, stepDone, unguess, v2Of, v2Question, v2Resolve } from '../../route/v2-route.js';
import { isDerivedRule, isGuess, reviewAnswers } from '../../route/review.js';
import { isRealBrand, valueLabel } from '../../design-record.js';
import { fixNames, gamesTyped } from '../../route/game-names.js';
import { PLAY_MODES, hasOnline, onlySolo } from '../../play-modes.js';
import { FAMILIES, KIND_BY_ID } from '../../route/kinds.js';
import { depthOf, depthFor } from '../../project-scope.js';

/** The route's answers, created on first use (with the design questions v2 answers when the guide loaded them). */
function ensure(state, data) {
  if (!state.design.route || typeof state.design.route !== 'object') state.design.route = E.newState();
  else state.design.route = Object.assign(E.newState(), state.design.route);
  if (archOf(data)) v2Of(state.design.route);
  return state.design.route;
}

export function renderRoute(ctx) {
  const { data, state, actions } = ctx;
  connectRoute(data);
  const a = ensure(state, data);
  E.normalize(a);
  settleRoute(archOf(data), a);
  const step = routeStepOf(data, state);
  const steps = routeSteps(data, state);
  const arch = archOf(data);
  const key = keyOf(step);
  const draw = key && arch ? (ctx2) => askV2(ctx2, key) : (arch && ASK[step]) || STEPS[step] || (arch ? STEPS.describe : STEPS.verb);
  const body = draw({ a, actions, data, state, arch, ctx, lib: ctx.lib, busy: ctx.busy });
  const at = steps.indexOf(step);
  const last = at === steps.length - 1;
  const editing = arch && (at < 0 || state.routeEdit) && step !== 'review';
  const complete = arch ? stepDone(arch, a, step) : E.stepComplete(a, step);
  const missing = complete ? [] : key || step === 'pack' ? [] : E.missing(a, step);
  /* One rule on every question (2026-12-21, Edward): a suggestion is already selected and Next is always on; a step that still
   * has only its suggestion saves it when Next is pressed (body.commit). */
  const ready = body.ready !== undefined ? body.ready : complete;
  const needsButton = step !== 'describe' && step !== 'review' && step !== 'matching';
  const depth = depthOf(depthFor(state.design));

  return frag(
    eyebrow(`Part 1 · How it plays · ${step === 'review' ? 'Your game' : step === 'matching' ? 'Matching' : editing ? 'Change an answer' : arch ? (step === 'describe' ? 'Your game' : `Question ${at}`) : `Question ${at + 1}`}${depth && !arch ? ` · ${depth.label} depth` : ''}`),
    pageTitle(body.title, { className: 'is-oneline' }),
    body.help ? lead(body.help) : null,
    step === 'review' || step === 'matching' ? null : thinkingChip(ctx),
    step === 'describe' || step === 'matching' ? null : aiLine({ a, actions }),
    ...body.nodes,
    buttonRow(
      [
        h('div', { class: 'g-btnrow-inner' }, button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() })),
        h(
          'div',
          { class: 'g-btnrow-inner' },
          ...(body.footer || []),
          !ready && !body.footer
            ? h('span', { class: 'g-meta-line' }, missing.length === 1 ? `Still to answer: ${missing[0]}` : missing.length ? `${missing.length} questions still to answer on this page` : step === 'progress' ? 'Pick at least one' : '')
            : null,
          needsButton && !body.footer
            ? button({ label: editing ? 'Done' : last ? 'Continue' : 'Next', variant: 'primary', iconName: 'arrow', disabled: !ready, onClick: () => (body.commit ? body.commit() : actions.routeNext()) })
            : null
        )
      ],
      { between: true, sticky: true }
    ),
    arch ? null : pathLine(a, actions)
  );
}


/** Words the chip cycles through while the AI reads the description in the background (2026-12-21, Edward). */
export const THINKING_WORDS = ['Reading your idea', 'Planning', 'Combobulating', 'Picking suggestions', 'Matching your game'];

/** A spinner with changing words, shown while ctx.busy says an AI call is still working; it stops itself once the page is replaced. */
function thinkingChip(ctx) {
  return ctx.busy ? waitingChip(' your answers are filling in as they arrive') : null;
}

/** One plain line on every page after the AI was off or did not answer, with a way to ask it again. */
function aiLine({ a, actions }) {
  const rv = a.v2 && a.v2.review;
  if (!rv || !rv.ai || !bothBoxes(a)) return null;
  return h('p', { class: 'g-notice g-notice-warn g-ai-line', role: 'status' }, rv.ai === 'off' ? 'The AI is switched off, so Forge had less to go on. ' : 'The AI didn\'t answer, so Forge had less to go on. ', link('Try again', () => actions.describeUse(boxesOf(a), { again: true })));
}

/** The spinner with changing words (also shown on the Describe page and the review screen while the AI reads the description). */
function waitingChip(noteText = ' reading your description, a few seconds') {
  const word = h('span', { class: 'g-thinking-word' }, `${THINKING_WORDS[0]}...`);
  const chip = h('p', { class: 'g-thinking', role: 'status', 'aria-live': 'polite' }, h('span', { class: 'g-spinner', 'aria-hidden': 'true' }), word, h('span', { class: 'g-thinking-note' }, noteText));
  let i = 0;
  const timer = setInterval(() => {
    if (!chip.isConnected && i > 0) return clearInterval(timer);
    i += 1;
    word.textContent = `${THINKING_WORDS[i % THINKING_WORDS.length]}...`;
    if (i > 400) clearInterval(timer);
  }, 1400);
  return chip;
}

/** What has been picked so far, each part a link back to its page. */
function pathLine(a, actions) {
  const crumbs = E.pathCrumbs(a);
  if (!crumbs.length) return null;
  const done = crumbs.filter((c) => E.stepComplete(a, c.step));
  if (!done.length) return null;
  return h(
    'p',
    { class: 'g-meta-line g-small g-route-path' },
    'Your path: ',
    ...done.flatMap((c, i) => [i ? ' › ' : null, h('button', { type: 'button', class: 'g-link-button', on: { click: () => actions.routeGo(c.step) } }, c.label)])
  );
}

/* ----------------------------------- option cards ----------------------------------- */

/**
 * A group of cards. `options`: { value, label, note, like, tags, icon, checked, locked, off, onPick }. Radios for one choice
 * (a click moves on when `advance`), checkboxes for a list. `onPick(checked)` does the work.
 */
function cards({ name, options, multi = false, dense = false, advance = false }) {
  return h(
    'fieldset',
    { class: `g-options g-route-options${dense ? ' g-options-dense' : ''}${options.length === 2 ? ' g-options-2' : ''}` },
    h('legend', { class: 'g-sr-only' }, name),
    ...options.map((o, i) => {
      const id = `rt-${name.replace(/\W+/g, '-')}-${i}`;
      const input = h('input', {
        type: multi ? 'checkbox' : 'radio',
        id,
        name: `rt-${name}`,
        value: o.value,
        ...(o.checked ? { checked: true } : {}),
        ...(o.locked || o.off ? { disabled: true } : {}),
        on: multi
          ? { change: (event) => o.onPick(event.target.checked) }
          : {
              click: (event) => {
                o.onPick(true, false);
              }
            }
      });
      return frag(
        input,
        h(
          'label',
          { class: `g-option${o.locked ? ' is-locked' : ''}${o.off ? ' is-off' : ''}`, for: id },
          o.icon || null,
          h(
            'span',
            { class: 'g-option-row' },
            h('span', { class: 'g-option-label' }, o.label),
            ...(o.tags || []).map((t) => h('span', { class: 'g-option-marker' }, t)),
            h('span', { class: 'g-option-tick', 'aria-hidden': 'true' }, '✓')
          ),
          o.why ? h('span', { class: 'g-option-why' }, o.why) : null,
          o.note || o.like
            ? h('span', { class: 'g-option-note' }, o.note || '', o.note && o.like ? ' ' : '', o.like ? h('span', { class: 'g-option-like' }, `Like: ${o.like}`) : null)
            : null
        )
      );
    })
  );
}

const note = (text) => (text ? h('p', { class: 'g-meta-line' }, text) : null);
const link = (label, onClick) => h('button', { type: 'button', class: 'g-link-button', on: { click: onClick } }, label);

/* ------------------------------- one question, big pictures ------------------------------- */

/**
 * The answers to one question as big picture buttons (direction A of the 2026-12-27 review). `options`: { value, label, icon, note, on,
 * off, onPick }. The label is all that shows; the notes come up with "What do these mean?".
 */
function pictures({ options, name, multi = false, notes = false }) {
  const plain = !options.some((o) => o.icon);
  return h(
    'div',
    { class: `g-ask${plain ? ' is-plain' : ''}${options.length > 8 ? ' is-many' : ''}`, role: 'group', 'aria-label': name },
    ...options.map((o) =>
      h(
        'button',
        { type: 'button', class: `g-ask-card${o.on ? ' is-on' : ''}`, id: `ask-${String(o.value).replace(/\W+/g, '-')}`, 'data-value': o.value, 'aria-pressed': o.on ? 'true' : 'false', ...(o.off ? { disabled: true } : {}), on: { click: () => o.onPick() } },
        o.icon ? h('span', { class: 'g-ask-pic' }, o.icon) : null,
        h('span', { class: 'g-ask-label' }, o.label),
        o.guess ? h('span', { class: 'g-ask-guess' }, 'Our guess') : null,
        multi && o.on ? h('span', { class: 'g-ask-tick', 'aria-hidden': 'true' }, '✓') : null,
        notes && o.note ? h('span', { class: 'g-ask-note' }, o.note) : null
      )
    )
  );
}

/** "What do these mean?": opens the notes of every answer on the page; it stays open from page to page. */
function notesLink(options, { state, actions }) {
  if (!options.some((o) => o.note)) return null;
  return h('p', { class: 'g-meta-line' }, h('button', { type: 'button', class: 'g-link-button', id: 'ask-notes', 'aria-expanded': state.askNotes ? 'true' : 'false', on: { click: () => { state.askNotes = !state.askNotes; actions.routeChange(() => {}); } } }, state.askNotes ? 'Hide what these mean' : 'What do these mean?'));
}

/**
 * Is this page a question the guide needs an answer to, and not one opened to change an answer? Then no answer is highlighted: if we
 * had a good guess it would be on "Here's your game" already (2026-12-29, Edward: a question with "Our guess" on it is not a question).
 */
const isAsking = ({ a, state, data }, key) => !state.routeEdit && !isFirm(a, key) && routeSteps(data, state).includes(stepOfKey(key));

/** Why the guide asks this at all, in one short line, so it never looks like a questionnaire. */
function whyAsked(a, key) {
  const games = v2Of(a).games || [];
  if (!bothBoxes(a)) return key === 'pack' ? 'You skipped the description, so we need to know this much.' : 'This changes the game a lot, and we have nothing to go on yet.';
  if (key === 'pack') return games.length > 1 ? `${games.slice(0, 2).join(' and ')} are different kinds of game. Pick the one yours is closest to.` : 'What you wrote fits several kinds of game. Pick one and we fill in the rest.';
  if (key === 'players') return "You didn't say how many play, and it changes the game a lot.";
  return 'What you wrote could go two ways here.';
}

/** A whole question page: its answers, and Next keeping what is highlighted. Where we need to know, "Pick for me" takes our best guess. */
function askPage(ctx, { key, title, options, multi = false, max = 0, extra = [] }) {
  const asking = isAsking(ctx, key);
  const some = options.some((o) => o.on);
  if (asking) options = options.map((o) => ({ ...o, on: false, guess: false }));
  const how = multi ? (max ? `Pick up to ${max}.` : 'Pick all that fit.') : '';
  return {
    title,
    help: [asking ? whyAsked(ctx.a, key) : '', how].filter(Boolean).join(' '),
    ...(asking && some ? { footer: [notSure(() => ctx.actions.routeAnswer(key))] } : {}),
    nodes: [pictures({ options, name: title, multi, notes: Boolean(ctx.state.askNotes) }), notesLink(options, ctx), ...extra],
    ready: some,
    commit: () => ctx.actions.routeAnswer(key)
  };
}

const notSure = (onClick) => button({ label: 'Pick for me', variant: 'secondary', iconName: 'arrow', onClick });

const noteOf = (help, like) => [help, like ? `Like ${like}.` : ''].filter(Boolean).join(' ');

/** One design question v2 (route/v2-route.js). A click on the one answer saves it and goes on; a list waits for Next. */
function askV2(ctx, key) {
  const { a, actions, arch } = ctx;
  const q = v2Question(arch, a, key);
  if (!q) return { title: 'This question is no longer asked', help: 'An earlier answer changed it.', nodes: [], ready: true };
  const got = v2Of(a).answers[key];
  const stored = Array.isArray(got) ? got : got === undefined ? [] : [got];
  /* Not stored: what the design uses all the same (the review screen and the document show it too). */
  const asking = isAsking(ctx, key);
  const best = stored.length ? stored : (v2Resolve(arch, a).asked.find((x) => x.key === key) || {}).chosen || [];
  const cur = asking && q.multi ? [] : best;
  const atMax = q.multi && q.max && cur.length >= q.max;
  const guessed = !isFirm(a, key);
  const options = q.answers.map((o) => ({
    value: o.id,
    label: o.label,
    icon: v2AnswerIcon(key, o.id),
    note: noteOf(o.help, (o.like || []).slice(0, 3).join(', ')),
    on: cur.includes(o.id),
    guess: guessed && cur.includes(o.id),
    off: Boolean(atMax && !cur.includes(o.id)),
    onPick: () => {
      /* "A rule of my own" stays on the page: the rule has to be written down. */
      if (!q.multi && o.id === 'rule' && key === 'win') { actions.routeChange((r) => { v2Of(r).answers[key] = o.id; unguess(r, key); }); return toOwnRule(); }
      if (!q.multi) return actions.routeAnswer(key, (r) => { v2Of(r).answers[key] = o.id; });
      const next = new Set(cur);
      if (next.has(o.id)) next.delete(o.id);
      else if (EXCLUSIVE.has(o.id)) { next.clear(); next.add(o.id); }
      else { next.add(o.id); for (const x of EXCLUSIVE) next.delete(x); }
      if (!next.size) return undefined;
      actions.routeChange((r) => { v2Of(r).answers[key] = [...next]; unguess(r, key); });
      if (key === 'win' && o.id === 'rule' && next.has('rule')) toOwnRule();
      return undefined;
    }
  }));
  const page = askPage(ctx, { key, title: SHORT_ASK[key] || q.prompt.replace(/\?.*$/, '?'), options, multi: Boolean(q.multi), max: q.max || 0, extra: key === 'win' && cur.includes('rule') ? [ownRule(ctx)] : [] });
  /* Next on an answer nobody gave yet saves what is highlighted. */
  const commit = () => actions.routeAnswer(key, (r) => { if (v2Of(r).answers[key] === undefined && best.length) v2Of(r).answers[key] = q.multi ? [...best] : best[0]; });
  return { ...page, commit, ...(asking && best.length ? { footer: [notSure(commit)] } : {}) };
}

/** The box is under a long list: go to it once it is there. */
const toOwnRule = () => { setTimeout(() => { const box = document.getElementById('route-own-win'); if (box) { box.scrollIntoView({ block: 'center' }); box.focus({ preventScroll: true }); } }, 0); };
/** The box for "A rule of my own" (2026-12-30: there was none, so nobody could say what the rule was). */
function ownRule({ a, actions }) {
  const box = h('textarea', { id: 'route-own-win', class: 'g-input', rows: '2', maxlength: '300', placeholder: 'For example: the first to guess three words wins', on: { input: () => actions.routeQuiet((r) => { const v = v2Of(r); v.own = { ...(v.own || {}), win: box.value.slice(0, 300) }; }) } }, (v2Of(a).own || {}).win || '');
  return h('div', { class: 'g-field g-own-rule' }, h('label', { class: 'g-field-label', for: 'route-own-win' }, 'Your rule, in your own words'), box);
}

const EXCLUSIVE = new Set(['nothing', 'none']);

/** The question in fewer words, where questions.json has to spell it out. */
const SHORT_ASK = { win: 'How does a game end?', session: 'How long is one sitting?', failure: 'What happens when you fail?', activity: 'What do you mostly do?', sides: 'Who plays with or against whom?' };

/** A page whose every change is the creator's: `mark` notes it on route.v2, so no guess is put over it. */
const marking = (ctx, mark) => ({ ...ctx, actions: { ...ctx.actions, routeChange: (mutate, options) => ctx.actions.routeChange((r) => { mutate(r); mark(v2Of(r)); }, options) } });

/** A picture for each way to play: the ones the design questions have already. */
const MODE_ICON = {
  solo: () => v2AnswerIcon('players', 'solo'), 'couch-coop': () => v2AnswerIcon('players', 'couch'), 'couch-versus': () => v2AnswerIcon('camera', 'split'),
  'online-coop': () => v2AnswerIcon('players', 'online-small'), 'online-pvp': () => v2AnswerIcon('sides', 'duel')
};

/** The route's own questions, drawn the same way. Each is asked when it is open, or opened from the review screen. */
const ASK = {
  pack(ctx) {
    const { a, actions, arch, state } = ctx;
    const v = v2Of(a);
    /* Nothing written: there is nothing to guess from, so nothing is highlighted and every kind is on the page. */
    const blank = !bothBoxes(a) && !isFirm(a, 'pack');
    const chosen = blank || !v.pack ? null : v.pack === 'none' ? 'none' : (kindOf(a) || {}).id || null;
    const ids = blank ? [] : kindsToOffer(arch, a);
    const pick = (id) => actions.routeAnswer('pack', (r) => chooseKind(r, id));
    const guessed = !isFirm(a, 'pack');
    const options = ids.map((id) => KIND_BY_ID.get(id)).map((k) => ({ value: k.id, label: k.name, icon: packIcon(k.id), note: noteOf(k.line, k.examples.slice(0, 3).join(', ')), on: k.id === chosen, guess: guessed && k.id === chosen, onPick: () => pick(k.id) }));
    const open = Boolean(a.showPacks) || !options.length;
    return askPage(ctx, {
      key: 'pack',
      title: 'What kind of game is it closest to?',
      options,
      extra: [
        open
          ? frag(sectionHeading('Every kind of game', { small: true }), kindBrowser({ a, actions, chosenId: chosen, onPick: pick, name: 'Every kind of game' }), h('p', { class: 'g-meta-line' }, link('It is a mix of kinds', () => pick('none'))))
          : h('p', { class: 'g-meta-line' }, link('Something else', () => actions.routeChange((r) => { r.showPacks = true; })))
      ]
    });
  },

  players(ctx) {
    const { a, actions } = ctx;
    const v = v2Of(a), theirs = v.modesGuess === false, asking = isAsking(ctx, 'players') && !theirs;
    const { modes, guess } = playModes(a);
    const on = asking ? [] : modes;
    const options = PLAY_MODES.map((m) => ({
      value: m.id, label: m.label, icon: MODE_ICON[m.id](), note: noteOf(m.note, m.like), on: on.includes(m.id), guess: guess && on.includes(m.id),
      onPick: () => { const next = on.includes(m.id) ? on.filter((x) => x !== m.id) : [...on, m.id]; actions.routeChange((r) => { if (next.length) chooseModes(r, next); else { chooseModes(r, on); v2Of(r).modesNote = 'One of them has to stay on. Tick another one first.'; } }); }
    }));
    /* One player is one player, and a crowd is not on one sofa. */
    const sizes = !on.length || onlySolo(on) ? [] : D.BANDS.filter((b) => !b.hidden && b.id !== 'solo' && (b.id !== 'big' || hasOnline(on)));
    const guessed = !isFirm(a, 'players');
    const setBand = (r, id) => { if (r.band !== id) Object.assign(r, { band: id, showAll: false, phases: null }); r.bandGuess = false; chooseModes(r, on); };
    const amount = sizes.map((b) => ({ value: b.id, label: b.label, icon: routeIcon('b', b.id), note: b.sub, on: a.band === b.id, guess: guessed && a.band === b.id, onPick: () => actions.routeChange((r) => setBand(r, b.id)) }));
    const save = () => actions.routeAnswer('players', (r) => { chooseModes(r, playModes(r).modes); });
    const notes = Boolean(ctx.state.askNotes);
    return {
      title: 'Who plays, and how many?',
      help: [asking ? whyAsked(a, 'players') : '', 'Tick every way it can be played.'].filter(Boolean).join(' '),
      ...(asking ? { footer: [notSure(save)] } : {}),
      nodes: [
        pictures({ options, name: 'Ways to play', multi: true, notes }),
        theirs && v.modesNote ? h('p', { class: 'g-meta-line g-modes-note', role: 'status' }, v.modesNote) : null,
        amount.length ? sectionHeading('How many play at once?', { small: true }) : null,
        amount.length ? h('div', { class: 'g-modes-size' }, pictures({ options: amount, name: 'How many play at once?', notes })) : null,
        notesLink([...options, ...amount], ctx)
      ],
      ready: on.length > 0,
      commit: save
    };
  },

  type(ctx) {
    const { a, actions } = ctx;
    const { list, all } = setupChoices(a);
    const options = list.map((s) => ({ value: s.t.id, label: s.t.label, icon: gameTypeIcon(s.t.maps[0]), note: noteOf(s.t.setup, s.t.like), on: a.type === s.t.id, guess: !isFirm(a, 'type') && a.type === s.t.id, onPick: () => actions.routeAnswer('type', (r) => chooseSetup(r, s.t.id)) }));
    return askPage(ctx, { key: 'type', title: 'Which Fortnite setup is it closest to?', options, extra: [all ? null : h('p', { class: 'g-meta-line' }, link('See every setup', () => actions.routeChange((r) => { r.showAll = true; })))] });
  },

  phases(ctx) {
    const { a, actions } = ctx;
    const options = D.PHASES.map(([id, label]) => ({ value: id, label, icon: routeIcon('h', id), on: a.phases === id, guess: Boolean(v2Of(a).phaseGuess) && a.phases === id, onPick: () => actions.routeAnswer('phases', (r) => { r.phases = id; v2Of(r).phaseGuess = false; }) }));
    return askPage(ctx, { key: 'phases', title: 'How does a big match play out?', options });
  },

  age(ctx) {
    const page = STEPS.age(marking(ctx, (v) => { v.ageGuess = false; }));
    return { ...page, commit: () => ctx.actions.routeAnswer('age') };
  },

  who(ctx) {
    const page = STEPS.who(marking(ctx, (v) => { v.whoPicked = true; }));
    return { ...page, commit: () => ctx.actions.routeAnswer('who', (r) => { v2Of(r).whoPicked = true; }) };
  },

  rules(ctx) {
    const page = STEPS.rules(ctx);
    return { ...page, title: 'Rules', help: 'Change what is wrong, then press Done.', commit: () => ctx.actions.routeAnswer('rules') };
  }
};
/**
 * The loading screen between Describe and what follows (2026-12-21, Edward: "a loading screen that says we're trying to match up
 * all of the different choices"). app.js describeUse moves on when the AI has answered.
 */
function matching({ a, actions }) {
  const rv = (a.v2 && a.v2.review) || {};
  if (rv.stopped) {
    return {
      title: rv.ai === 'off' ? 'The AI is switched off' : 'The AI didn\'t answer',
      help: 'Without it, Forge has less to go on and may ask you more.',
      nodes: [],
      footer: [
        button({ label: 'Carry on without it', variant: 'quiet', onClick: () => actions.describeCarryOn() }),
        button({ label: 'Try again', variant: 'primary', onClick: () => actions.describeUse(boxesOf(a), { again: true }) })
      ]
    };
  }
  return {
    title: 'Working out your game...',
    help: 'We answer what we can from your words, and only ask what is left. A few seconds.',
    nodes: [h('div', { class: 'g-matching' }, h('span', { class: 'g-spinner g-spinner-big', 'aria-hidden': 'true' }), waitingChip(' filling in your answers'))],
    ready: false,
    footer: []
  };
}

/* ------------------------------- the kind of game ------------------------------- */

/** One kind of game (route/kinds.js) as a picture card. */
const kindOption = (p, { checked = false, tags = [], onPick }) => ({ value: p.id, label: p.name, note: p.line, like: p.examples.slice(0, 3).join(', '), icon: packIcon(p.id), tags, checked, onPick });

/**
 * Every kind of game, by family (2026-12-21, Edward: "the ability to select between them"): a row of family buttons, and the
 * picture cards of the family picked, on the page itself (no pop-up). Opens on the family of the kind chosen.
 */
function kindBrowser({ a, actions, chosenId, openOn = chosenId, onPick, name = 'Kinds of game' }) {
  const chosen = KIND_BY_ID.get(openOn);
  const famId = FAMILIES.some((f) => f.id === a.kindFamily) ? a.kindFamily : chosen ? chosen.family : FAMILIES[0].id;
  const fam = FAMILIES.find((f) => f.id === famId);
  return h(
    'div',
    { class: 'g-kind-browser' },
    h('div', { class: 'g-chips g-kind-families', role: 'group', 'aria-label': 'Families of games' },
      ...FAMILIES.map((f) => h('button', {
        type: 'button',
        class: `g-chip${f.id === famId ? ' is-on' : ''}`,
        'aria-pressed': f.id === famId ? 'true' : 'false',
        'data-family': f.id,
        on: { click: () => actions.routeChange((r) => { r.kindFamily = f.id; }) }
      }, f.name, h('span', { class: 'g-kind-count' }, ` ${f.kinds.length}`)))),
    cards({ name: `${name}: ${fam.name}`, dense: true, options: fam.kinds.map((id) => KIND_BY_ID.get(id)).filter(Boolean).map((p) => kindOption(p, { checked: p.id === chosenId, onPick: () => onPick(p.id) })) })
  );
}

/* ------------------------------- "Here's your game" ------------------------------- */

/** How the game is made, as review rows (route/review.js answerRows `world`): from the design itself. The place, the subject and the look are
 * asked in the design walk (walk.js), so they are not here (2026-12-28, Edward: "I don't want to worry people about the setting at this point"). */
function designRows({ state, data }) {
  const d = state.design;
  const c = d.confirmed || {};
  const rows = [];
  const make = (key, label, answer, picked) => (answer ? rows.push({ group: 'make', key, screen: key, label, answer, source: picked ? 'you' : 'usual' }) : 0);
  const brand = isRealBrand(state.brandKey) ? (data.brands.find((b) => b.id === state.brandKey) || {}).label : 'Original game';
  make('brand', 'Brand', brand, Boolean(state.brandKey));
  make('controls', 'Controls', valueLabel('controls', d.controls), c.controls);
  make('experience', 'Your UEFN experience', valueLabel('experienceLevel', state.experienceLevel || 'beginner'), state.experienceChosen);
  make('logic', 'Who makes the game logic', valueLabel('logicBy', d.logicBy), c.logicBy);
  make('assets', 'Who makes the art', valueLabel('assetsBy', d.assetsBy), c.assetsBy);
  return rows;
}

/** What was made of "Set the scene", once it has been read: the place, who is in it, the art style and the light, each with its own page. */
function worldRows({ state, lib }) {
  if (isRealBrand(state.brandKey) || !walkOf(state).read) return [];
  const record = recordFromState(state), { main, more } = worldAnswers(lib, state, record);
  const words = briefOf(record) || unknownLooks(record).length;
  return [...main, ...more].map((x) => ({ key: `world-${x.key}`, label: x.label, answer: x.answer, edit: x.key === 'artStyle' ? 'found' : x.edit, source: x.source || 'none' }))
    .concat(words ? [{ key: 'world-art', label: 'The art style in words', answer: 'Read or change it', edit: 'edit-art', source: 'none' }] : []);
}

/** The picture of one review row, or null. */
function rowPicture(row, a) {
  switch (row.icon) {
    case 'pack': return packIcon(row.id);
    case 'band': return routeIcon('b', row.id);
    case 'who': return v2AnswerIcon('players', row.id);
    case 'gametype': return gameTypeIcon(row.id);
    case 'v2': return v2AnswerIcon(row.key, row.id);
    case 'mode': return routeIcon('m', row.id);
    case 'phase': return routeIcon('h', row.id);
    case 'age': { const r = ratingOf(row.id); return r ? h('span', { class: `g-review-age is-${r.colour}`, 'aria-hidden': 'true' }, String(r.age)) : null; }
    default: return null;
  }
}

/** Where an answer came from, in a word or two. Guesses say so. */
const sourceText = (row, games) => (row.source === 'none' ? '' : row.source === 'you' ? 'You picked' : row.source === 'said' ? 'You said' : row.source === 'game' ? `${fromAi(row) ? 'AI on' : 'From'} ${games.length === 1 ? games[0] : 'your games'}` : 'Guess');
/** Known from the AI's memory of a game, not from the answers written down by hand for it: said so, as it can be wrong. */
const fromAi = (row) => !/^Known from/.test(row.why || '');

/**
 * "Here's your game" (2026-12-27): the one screen that replaces the pages of guesses to confirm. The main answers are picture tiles; click
 * one to change it. Every other answer is behind "See all answers", each with where it came from. Next leads into the design walk (walk.js):
 * the age rating, the feeling, the place, the look and the character are asked there, never guessed here. The document comes after it.
 */
function review(ctx) {
  const { a, actions, state, arch } = ctx;
  const v = v2Of(a);
  const games = v.games || [];
  const { main, groups } = reviewAnswers(arch, a, { world: designRows(ctx) });
  const world = worldRows(ctx);
  if (world.length) groups.push({ id: 'look', title: 'Your world and how it looks', rows: world });
  const open = (row) => (row.edit ? actions.walkEdit(row.edit) : row.screen ? actions.go({ screen: row.screen }) : actions.routeEdit(row.step));
  const tile = (row) => h(
    'button',
    { type: 'button', class: `g-review-tile${isGuess(row) ? ' is-guess' : ''}`, 'data-tile': row.key, 'data-id': row.id || '', 'aria-label': `${row.label}: ${row.full || row.answer}. ${sourceText(row, games)}. Change it`, on: { click: () => open(row) } },
    h('span', { class: 'g-review-art' }, rowPicture(row, a)),
    h('span', { class: 'g-review-title' }, row.label),
    h('b', { class: 'g-review-answer' }, row.answer),
    isGuess(row) ? h('span', { class: 'g-review-guess' }, 'Guess') : null
  );
  const line = (row) => h(
    'button',
    { type: 'button', class: `g-review-row${isGuess(row) ? ' is-guess' : ''}`, 'data-row': row.key, on: { click: () => open(row) } },
    h('span', { class: 'g-review-row-label' }, row.label),
    h('span', { class: 'g-review-row-answer' }, row.answer),
    h('span', { class: 'g-review-row-source' }, sourceText(row, games))
  );
  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  /* The list is closed at first, so its line says how many guesses are inside. */
  const unsure = groups.reduce((n, g) => n + g.rows.filter(isGuess).length, 0);
  const all = h('details', { class: 'g-review-all', ...(state.reviewOpen ? { open: true } : {}), on: { toggle: (e) => { state.reviewOpen = e.target.open; } } },
    h('summary', {}, `See all ${total} answers${unsure ? ` (${unsure} ${unsure === 1 ? 'guess' : 'guesses'})` : ''}`),
    h('p', { class: 'g-meta-line' }, 'Click an answer to change it. "AI on" is what the AI remembers of the game you named, so it can be wrong.'),
    /* The optional parts nobody can guess: reference pictures, what it must always keep and never be. */
    h('p', { class: 'g-meta-line' }, link('Add reference pictures or rules for the look', () => actions.go({ screen: 'styleguide' })), ' (optional)'),
    h('div', { class: 'g-review-groups' }, ...groups.map((g) => h('section', { class: 'g-review-group' }, h('h2', { class: 'g-section is-small' }, g.title), ...g.rows.map(line)))));
  const guessed = main.filter(isGuess).length;
  return {
    title: "Here's your game",
    help: guessed ? 'Click anything that is wrong. The ones marked Guess are worth a look.' : 'Click anything that is wrong.',
    nodes: [ctx.busy ? thinkingChip(ctx) : null, h('div', { class: 'g-review-top' }, describeAgain(ctx)), h('div', { class: 'g-review-tiles' }, ...main.map(tile)), all],
    ready: true,
    footer: [button({ label: 'Next', variant: 'primary', iconName: 'arrow', onClick: () => actions.walkStart() })]
  };
}

/** The two boxes the guide opens with (two-boxes.js): the games it plays like, and what you do in it. `id` names them on the page. */
function twoBoxes(a, { id = '', rows = ['2', '5'] } = {}) {
  const make = (name, value, max, n, placeholder) => {
    const box = h('textarea', { id: `${id}${name}`, class: 'g-textarea g-describe-box', rows: n, maxlength: String(max), placeholder });
    box.value = value || '';
    return box;
  };
  const like = make('like-text', a.playsLike, MAX_LIKE, rows[0], 'For example: Doom, but with the wall-running from Titanfall');
  const desc = make('describe-text', a.desc, MAX_WORDS, rows[1], 'For example: clear each room of enemies, grab better weapons and find the way out');
  const field = (box, label) => h('div', { class: 'g-twobox-field' }, h('label', { class: 'g-twobox-label', for: box.id }, label), box);
  return {
    like,
    desc,
    node: h('div', { class: 'g-twobox' }, field(like, 'Which games play most like yours?'), field(desc, 'What do you do in your game?')),
    read: () => ({ like: cleanWords(like.value, MAX_LIKE), text: cleanWords(desc.value) })
  };
}

/** "Plays like Mario Kart": the games by their right names, however they were typed. More than a name is shown as they wrote it. */
function playsLikeLine(a) {
  const games = v2Of(a).games || [];
  const like = String(a.playsLike || '').trim();
  const alone = gamesTyped({ like, text: '' });
  const names = !like || (alone.length === 1 && alone[0].from === 0 && alone[0].to === like.length) || (!alone.length && games.length === 1 && like.split(/\s+/).length < 5) ? games : [];
  if (!like && !names.length) return null;
  return h('span', { class: 'g-review-like' }, 'Plays like ', names.length ? h('b', {}, names.join(' and ')) : h('q', {}, fixNames({ like, text: '' }).like), ' ');
}

/** The creator's words, with a way to change them: that starts the answers again. */
function describeAgain({ a, actions, state }) {
  if (!state.reviewDesc) {
    const any = bothBoxes(a);
    return h('p', { class: 'g-review-desc' }, playsLikeLine(a), a.desc ? h('q', {}, a.desc) : any ? null : 'No description.', ' ', link(any ? 'Change it' : 'Describe it', () => { state.reviewDesc = true; actions.routeChange(() => {}); }));
  }
  const boxes = twoBoxes(a, { id: 'review-', rows: ['2', '3'] });
  return h('div', { class: 'g-review-desc' }, boxes.node, h('div', { class: 'g-review-actions' },
    button({ label: 'Update my game', variant: 'secondary', onClick: () => { const words = boxes.read(); state.reviewDesc = false; if (words.like || words.text) actions.describeUse(words, { again: true }); } }),
    button({ label: 'Cancel', variant: 'quiet', onClick: () => { state.reviewDesc = false; actions.routeChange(() => {}); } })));
}

/* ----------------------------------- the steps ----------------------------------- */

const STEPS = {
  verb({ a, actions }) {
    const def = D.VERBS[0].id;
    const pending = !a.verb;
    const setVerb = (r, id) => { if (r.verb !== id) { r.verb = id; r.type = null; r.q = {}; r.showAll = false; } };
    return {
      ready: true,
      commit: pending ? () => actions.routeChange((r) => setVerb(r, def), { advance: true }) : null,
      title: 'What will players mostly be doing in your game?',
      help: 'Pick the one that fits best. You can mix in the rest in a moment.',
      nodes: [
        cards({
          name: 'What players do',
          advance: true,
          options: D.VERBS.map((v) => ({
            value: v.id,
            label: v.label,
            note: v.line,
            like: v.like,
            icon: routeIcon('v', v.id),
            checked: (a.verb || def) === v.id,
            tags: v.id === def ? ['Suggested'] : [],
            onPick: () => actions.routeChange((r) => setVerb(r, v.id))
          }))
        })
      ]
    };
  },

  /* Describe your game (2026-12-11, Edward; simplified 2026-12-21, Edward): a text box, optional. The words are used exactly as typed
   * (the "Tidy it up" step confused people and is gone). Next saves them as the game's description and asks the AI once for a best
   * guess at later questions (never over anything chosen). An empty page on Next, or Skip, moves on and costs nothing.
   * Two boxes since 2026-12-28 (Edward: "I don't want to worry people about the setting at this point"): how it plays, and nothing else. */
  review,
  matching,

  describe({ a, actions }) {
    const boxes = twoBoxes(a);
    const status = h('p', { class: 'g-meta-line', role: 'status', 'aria-live': 'polite' });
    const nextBtn = button({ label: 'Next', variant: 'primary', iconName: 'arrow', onClick: () => next() });
    const skipBtn = button({ label: 'Skip this question', variant: 'quiet', onClick: () => actions.describeUse('', { skip: true }) });
    async function next() {
      const words = boxes.read();
      const none = !words.like && !words.text;
      for (const el of [nextBtn, skipBtn, boxes.like, boxes.desc]) el.disabled = true;
      if (!none) status.replaceChildren(waitingChip());
      await actions.describeUse(words, { skip: none, clear: none });
    }
    return {
      title: 'How does it play?',
      help: 'Just the gameplay for now. The setting and the look come later.',
      nodes: [boxes.node, h('p', { class: 'g-meta-line' }, 'One box is enough. Both is better.'), status],
      /* Next and Skip live in the step's footer (renderRoute), on the right beside Back, not under the box. */
      footer: [skipBtn, nextBtn]
    };
  },

  players({ a, actions }) {
    const v = E.verbObj(a);
    const def = 'solo';
    const pending = !a.band;
    const setBand = (r, id) => { r.bandGuess = false; if (r.band !== id) { r.band = id; r.showAll = false; r.phases = null; } };
    return {
      ready: true,
      commit: pending ? () => actions.routeChange((r) => setBand(r, def), { advance: true }) : null,
      title: 'How many players take part at once?',
      help: `This trims the setups and questions that follow.${v ? ` You picked: ${v.label}.` : ''}${a.bandGuess ? ' The one ticked is a guess from your description: change it if it is wrong.' : ''}`,
      nodes: [
        cards({
          name: 'How many players',
          advance: true,
          options: D.BANDS.filter((b) => !b.hidden || D.FEATURES.notSure).map((b) => {
            const n = b.id === 'any' || !a.verb ? null : E.countFor(a.verb, b.id);
            return {
              value: b.id,
              label: b.label,
              note: `${b.sub} ${n === null ? '' : `${n} ${n === 1 ? 'setup fits' : 'setups fit'} for this activity${n < 3 ? ' (few)' : ''}.`}`.trim(),
              icon: routeIcon('b', b.id),
              checked: (a.band || def) === b.id,
              tags: (pending && b.id === def) || (a.bandGuess && a.band === b.id) ? ['Suggested'] : [],
              onPick: () => actions.routeChange((r) => setBand(r, b.id))
            };
          })
        })
      ]
    };
  },

  /* The age rating (2026-12-10, age-rating.js): a slider from PEGI 3 to PEGI 18. Dragging it changes the rating box, what each
   * kind of content may include, and the share of players too young for it; letting go saves it. Starts on PEGI 12. */
  age({ a, actions }) {
    if (!a.age) a.age = RATING_GUESS;
    return { ready: true, ...ageSlider({ value: a.age, suggested: RATING_GUESS, onPick: (id) => actions.routeChange((r) => (r.age = id)) }) };
  },

  type: verbSetups,

  also({ a, actions }) {
    const t = E.typeObj(a);
    const nodes = [];
    if (E.isAuto(a)) {
      nodes.push(
        h(
          'p',
          { class: 'g-meta-line' },
          `${t.label} picked for you (only one setup fits ${E.bandObj(a).short.toLowerCase()} for this activity). `,
          link('Change', () => actions.routeChange((r) => (r.showAll = true), { go: 'type' }))
        )
      );
    }
    nodes.push(
      cards({
        name: 'What else is in your game',
        multi: true,
        dense: true,
        options: E.tickList(a).map((tk) => {
          const sug = (t.pre || []).includes(tk.id);
          return {
            value: tk.id,
            label: tk.label,
            tags: sug ? ['Suggested'] : [],
            icon: routeIcon('k', tk.id),
            checked: !!a.also[tk.id],
            onPick: (on) =>
              actions.routeChange((r) => {
                if (on) r.also[tk.id] = true;
                else delete r.also[tk.id];
              })
          };
        })
      })
    );
    return {
      title: 'What else is in your game?',
      help: `Tick anything that is part of it, or nothing.${(t.pre || []).length ? ` Some are already ticked because they usually come with "${t.label}"; change them if they are wrong.` : ''}`,
      nodes
    };
  },

  structure({ a, actions }) {
    const t = E.typeObj(a);
    const opts = E.structureOptions(a);
    const def = (opts.find((x) => x.id === t.st) || opts[0] || {}).id;
    const pending = !a.structure && Boolean(def);
    return {
      ready: true,
      commit: pending ? () => actions.routeChange((r) => (r.structure = def), { advance: true }) : null,
      title: 'How is it structured?',
      help: 'Pick the one that is closest.',
      nodes: [
        cards({
          name: 'How it is structured',
          options: opts.map((s) => ({
            value: s.id,
            label: s.label,
            note: `${s.line[0].toUpperCase()}${s.line.slice(1)}.`,
            tags: s.id === def ? ['Suggested'] : [],
            icon: routeIcon('s', s.id),
            checked: (a.structure || def) === s.id,
            onPick: () => actions.routeChange((r) => (r.structure = s.id))
          }))
        })
      ]
    };
  },

  progress({ a, actions }) {
    const derived = E.derivedProgress(a);
    const blockNone = Object.keys(derived).length > 0;
    return {
      title: 'How do players progress?',
      help: 'Pick all that apply. Anything you ticked on "What else is in your game?" is already here.',
      nodes: [
        cards({
          name: 'How players progress',
          multi: true,
          dense: true,
          options: E.progressOptions(a).map((p) => {
            const isDerived = !!derived[p.id];
            const off = p.id === 'none' && blockNone;
            return {
              value: p.id,
              label: p.label,
              like: p.like,
              note: isDerived ? 'Already on, because of what you ticked earlier. Go back to change it.' : off ? 'Not possible while other progress is on.' : '',
              icon: routeIcon('p', p.id),
              checked: isDerived || !!a.progress[p.id],
              locked: isDerived,
              off,
              onPick: (on) =>
                actions.routeChange((r) => {
                  if (on) {
                    if (p.id === 'none') r.progress = { none: true };
                    else {
                      delete r.progress.none;
                      r.progress[p.id] = true;
                    }
                  } else delete r.progress[p.id];
                })
            };
          })
        })
      ]
    };
  },

  who({ a, actions }) {
    const eb = E.effBand(a);
    const t = E.typeObj(a);
    const modes = E.allowedModes(a);
    const nodes = [];
    const defMode = modes.includes(t.mode) ? t.mode : modes[0];
    const shownMode = a.mode || defMode;
    /* Next keeps the suggested way of playing together and fills in any team or lobby size the page still needs. */
    const commitWho = () => actions.routeChange((r) => {
      if (!r.mode) r.mode = defMode;
      const tc = E.teamChoices(r);
      if (r.mode === 'teams') {
        if (E.effBand(r) === 'big') { if (!r.teamSize) r.teamSize = tc.squads[0]; }
        else { if (!r.numTeams) r.numTeams = tc.nums[0]; if (!r.teamSize) r.teamSize = tc.sFor(+r.numTeams)[0]; }
      } else if (r.mode !== 'solo' && E.effBand(r) === 'any' && !r.size) r.size = D.SIZES[0][0];
    }, { advance: true });
    if (modes.length > 1) {
      nodes.push(sectionHeading('Who plays with or against whom?', { small: true }));
      nodes.push(
        cards({
          name: 'Playing together',
          options: modes.map((id) => {
            const m = D.MODES.find((x) => x.id === id);
            return {
              value: id,
              label: m.label,
              tags: id === defMode ? ['Suggested'] : [],
              icon: routeIcon('m', id),
              checked: shownMode === id,
              onPick: () => actions.routeChange((r) => (r.mode = id))
            };
          })
        })
      );
    } else if (modes.length === 1) {
      nodes.push(note(`${D.MODES.find((x) => x.id === modes[0]).label}: the only way this setup is played.`));
    }
    const select = (label, value, opts, on) =>
      h(
        'label',
        { class: 'g-route-select' },
        h('span', { class: 'g-route-select-label' }, label),
        h('select', { on: { change: (event) => on(event.target.value) } }, ...opts.map(([v, l]) => h('option', { value: v, ...(v === value ? { selected: true } : {}) }, l)))
      );
    if (shownMode === 'teams') {
      const tc = E.teamChoices(a);
      if (eb === 'big') {
        nodes.push(select('Squad size', a.teamSize, tc.squads.map((x) => [x, x === '1' ? 'Solos' : x === '2' ? 'Duos' : x === '3' ? 'Trios' : 'Squads of 4']), (v) => actions.routeChange((r) => (r.teamSize = v))));
      } else {
        nodes.push(
          h(
            'div',
            { class: 'g-route-selects' },
            select('How many teams?', a.numTeams, tc.nums.map((x) => [x, `${x} teams`]), (v) => actions.routeChange((r) => (r.numTeams = v))),
            select('Players per team', a.teamSize, tc.sFor(+(a.numTeams || tc.nums[0])).map((x) => [x, x]), (v) => actions.routeChange((r) => (r.teamSize = v)))
          ),
          a.numTeams && a.teamSize ? note(`That makes ${E.teamsText(a)}, ${a.numTeams * a.teamSize} players. Only shapes that fit the player count are listed.`) : null
        );
      }
    } else if (shownMode !== 'solo' && eb === 'any') {
      nodes.push(select('How many players in a game?', a.size, D.SIZES.map((s) => [s[0], s[1]]), (v) => actions.routeChange((r) => (r.size = v))));
    }
    return { ready: true, commit: E.stepComplete(a, 'who') ? null : commitWho, title: 'How do players play together?', help: `Who is on whose side. Only the ways that fit ${E.bandObj(a).short.toLowerCase()} and this setup are offered.`, nodes };
  },

  phases({ a, actions }) {
    const def = D.PHASES[0][0];
    const pending = !a.phases;
    return {
      ready: true,
      commit: pending ? () => actions.routeChange((r) => (r.phases = def), { advance: true }) : null,
      title: 'How does a big match play out?',
      help: 'With 17 or more players the match needs a shape. Pick the closest.',
      nodes: [
        cards({
          name: 'Big match flow',
          options: D.PHASES.map(([id, label]) => ({
            value: id,
            label,
            icon: routeIcon('h', id),
            tags: id === def ? ['Suggested'] : [],
            checked: (a.phases || def) === id,
            onPick: () => actions.routeChange((r) => (r.phases = id))
          }))
        })
      ]
    };
  },

  session({ a, actions }) {
    const nodes = [];
    const defVisit = D.VISITS[1][0];
    const defRound = (E.roundLenOptions(a)[0] || [])[0];
    const needVisit = E.sessionNeeded(a) && !a.visit;
    const needRound = E.usesRoundLen(a) && !a.roundLen && defRound;
    if (!E.whoNeeded(a)) nodes.push(note(E.whoNote(a)));
    if (E.sessionNeeded(a)) {
      nodes.push(
        cards({
          name: 'Session length',
          options: D.VISITS.map(([id, label]) => ({ value: id, label, icon: routeIcon('d', id), tags: id === defVisit ? ['Suggested'] : [], checked: (a.visit || defVisit) === id, onPick: () => actions.routeChange((r) => (r.visit = id)) }))
        })
      );
    }
    if (E.usesRoundLen(a)) {
      if (E.sessionNeeded(a)) nodes.push(sectionHeading(a.structure === 'matches' ? 'How long is one match?' : 'How long is one mission?', { small: true }));
      nodes.push(
        cards({
          name: 'Match length',
          options: E.roundLenOptions(a).map(([id, label], i) => ({ value: id, label, icon: routeIcon('r', id), tags: id === defRound ? ['Suggested'] : [], checked: (a.roundLen || defRound) === id, onPick: () => actions.routeChange((r) => (r.roundLen = id)) }))
        }),
        note('Only lengths that fit inside a visit are shown.')
      );
    }
    const sessionGate = { ready: true, commit: needVisit || needRound ? () => actions.routeChange((r) => { if (E.sessionNeeded(r) && !r.visit) r.visit = defVisit; if (E.usesRoundLen(r) && !r.roundLen) r.roundLen = (E.roundLenOptions(r)[0] || [])[0] || null; }, { advance: true }) : null };
    return E.sessionNeeded(a)
      ? { ...sessionGate, title: 'How long is a play session?', help: 'How long a player usually stays in one visit.', nodes }
      : { ...sessionGate, title: a.structure === 'matches' ? 'How long is one match?' : 'How long is one mission?', help: 'The play session length is already fixed by this setup.', nodes };
  },

  rules({ a, actions, arch }) {
    const nodes = [];
    /* The suggestion for a rules question nobody has answered yet is its first option (the most common one is listed first). Next saves them. */
    const askable = (q) => q.auto === undefined && !q.text && !q.optional && q.options && q.options.length;
    const unanswered = (q) => (q.multi ? !(a.q[q.id] || []).length : a.q[q.id] === undefined);
    const defOf = (q) => q.options[0].value;
    const open = E.questions(a).filter((q) => askable(q) && unanswered(q));
    for (const q of E.questions(a)) {
      /* An answer already settled by earlier choices needs no choice, so it is not shown (it still goes in the document). */
      if (q.auto !== undefined || (arch && isDerivedRule(a, q))) continue;
      const block = [sectionHeading(q.prompt, { small: true })];
      if (q.note) block.push(note(q.note));
      if (q.auto !== undefined) {
        const o = q.options.find((x) => x.value === q.auto);
        block.push(h('p', { class: 'g-route-auto' }, `Already answered: ${o ? o.label : q.auto} (${q.autoWhy})`));
      } else if (q.text) {
        const input = q.multiline ? h('textarea', { rows: 4, class: 'g-route-text', placeholder: 'One per line' }) : h('input', { type: 'text', class: 'g-route-text' });
        input.value = a.q[q.id] || '';
        input.addEventListener('input', () => actions.routeQuiet((r) => (r.q[q.id] = input.value)));
        block.push(input);
      } else {
        const def = askable(q) ? defOf(q) : null;
        const cur = q.multi ? (unanswered(q) && def !== null ? [def] : a.q[q.id] || []) : [a.q[q.id] === undefined && def !== null ? def : a.q[q.id]];
        block.push(
          cards({
            name: q.prompt,
            multi: Boolean(q.multi),
            dense: true,
            options: q.options.map((o) => ({
              value: o.value,
              label: o.label,
              like: o.like,
              icon: ruleIcon(q, o, a),
              checked: cur.includes(o.value),
              tags: def !== null && o.value === def && !arch ? ['Suggested'] : [],
              onPick: (on) =>
                actions.routeChange((r) => {
                  /* Picked here: it no longer follows the design's own answers. */
                  if (r.v2 && r.v2.ruleGuess) delete r.v2.ruleGuess[q.id];
                  if (q.multi) {
                    const set = new Set(cur);
                    if (on) set.add(o.value);
                    else set.delete(o.value);
                    const none = q.options.some((x) => x.value === 'none');
                    /* "Nothing" goes with no other; and the last one taken away is "nothing", not our guess back again. */
                    if (none && on) { if (o.value === 'none') { set.clear(); set.add('none'); } else set.delete('none'); }
                    if (none && !set.size) set.add('none');
                    r.q[q.id] = [...set];
                    if (!r.q[q.id].length) delete r.q[q.id];
                  } else r.q[q.id] = o.value;
                })
            }))
          })
        );
      }
      nodes.push(h('div', { class: 'g-route-question' }, ...block));
    }
    return {
      ready: true,
      commit: open.length ? () => actions.routeChange((r) => { for (const q of open) if (q.multi ? !(r.q[q.id] || []).length : r.q[q.id] === undefined) r.q[q.id] = q.multi ? [defOf(q)] : defOf(q); }, { advance: true }) : null,
      title: 'Rules and winning',
      help: 'The last questions: how it is arranged, what players earn, how rounds and winning work, and how scary or violent it gets. Anything your earlier answers already settled is shown as answered.',
      nodes
    };
  }
};

/** The setups for one activity: the route before the design questions v2 (the architecture data was not loaded). */
function verbSetups({ a, actions }) {
  const v = E.verbObj(a);
  const b = E.bandObj(a);
  const ageText = (ratingOf(a.age) || {}).pegi || 'any age rating';
  const fit = E.fitting(a).length;
  const total = D.TYPES[a.verb].filter((t) => !t.basics).length;
  const filtered = !a.showAll && a.band !== 'any';
  const bar = [];
  if (a.band === 'any') bar.push(`${total} setups (all of them).`);
  else if (filtered) {
    bar.push(`${fit} ${fit === 1 ? 'setup fits' : 'setups fit'} (${b.short.toLowerCase()}, out of ${total} for this activity). `);
    if (fit === 0) bar.push('Nothing fits this combination, so everything for this activity is shown below. ');
    else if (fit < 3) bar.push('Only a few fit this combination. ');
    if (fit > 0 && fit < 3) bar.push(link('Show everything instead', () => actions.routeChange((r) => (r.showAll = true))));
  } else bar.push(`${total} setups shown, including ones that do not fit ${b.short.toLowerCase()}. `, link('Only show the ones that fit', () => actions.routeChange((r) => (r.showAll = false))));
  const list = E.typeOptions(a).filter((t) => !t.basics);
  const noneFit = fit === 0;
  const firstT = list.find((t) => noneFit || E.typeBandOk(t, a.band)) || list[0];
  const def = firstT ? firstT.id : null;
  const pending = !a.type && Boolean(def);
  const nodes = [h('p', { class: 'g-meta-line' }, ...bar)];
  let group = null;
  let bucket = [];
  const flush = () => {
    if (!bucket.length) return;
    if (group) nodes.push(h('h2', { class: 'g-section is-small' }, group));
    nodes.push(cards({ name: `Setups${group ? ` ${group}` : ''}`, dense: true, options: bucket }));
    bucket = [];
  };
  for (const t of list) {
    if ((t.g || '') !== (group || '')) {
      flush();
      group = t.g || '';
    }
    const fits = noneFit || E.typeBandOk(t, a.band);
    bucket.push({
      value: t.id,
      label: t.label,
      note: t.setup,
      like: t.like,
      tags: [...(t.id === def ? ['Suggested'] : []), ...(t.n ? ['New'] : []), ...(fits ? [] : ['Does not fit'])],
      icon: gameTypeIcon(t.maps[0]),
      checked: (a.type || def) === t.id,
      onPick: () => actions.routeChange((r) => E.selectType(r, r.verb, t.id))
    });
  }
  flush();
  return {
    ready: true,
    commit: pending ? () => actions.routeChange((r) => E.selectType(r, r.verb, def), { advance: true }) : null,
    title: 'Which fits closest?',
    help: `You picked: ${v.label}, ${b.short.toLowerCase()}, ${ageText}. Pick the nearest setup.`,
    nodes
  };
}

/** The picture for one answer on the rules page: the route's own sets, a folded setup's arrangement, or the type's own answer picture. */
function ruleIcon(q, option, a) {
  switch (q.id) {
    case 'loop_earn': return routeIcon('e', option.value === 'none' ? 'fun' : option.value);
    case 'loop_rounds': return routeIcon('o', option.value);
    case 'loop_win': return routeIcon('w', option.value);
    case 'loop_scare': return routeIcon('x', option.value);
    case 'loop_violence': return routeIcon('y', option.value);
    case 'loop_flicker': return routeIcon('f', option.value);
    case 'loop_rounds_n':
    case 'loop_target':
      return null;
    case 'arrange': {
      const t = E.typeObj(a);
      const v = t && t.variants && t.variants.find((x) => x.id === option.value);
      /* An arrangement that shares its game type with a sibling has its own picture (z-<id>); the rest use the type's. */
      if (!v) return null;
      const earlier = t.variants.slice(0, t.variants.indexOf(v)).some((x) => x.maps[0] === v.maps[0]);
      return earlier || v.maps.length > 1 ? routeIcon('z', v.id) : gameTypeIcon(v.maps[0]);
    }
    default:
      return answerIcon(q.id, option.value);
  }
}
