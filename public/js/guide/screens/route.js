/**
 * Screen - the gameplay question route (ported from ForgeRouteLab, 2026-12-07).
 *
 * One screen with a step in the address (#/route/<step>): what players mostly do, how many take part, what age it is
 * for, which setup fits closest, what else is in the game, how it is structured, how players progress, how they play
 * together, how a big match plays out, how long a session is, and the rules. The logic (which setups fit a player
 * count, the tick-list, locked progress choices, the age limits on scariness) is route/engine.js, taken as it was in
 * the lab; this file only draws it in the guide's own cards and buttons.
 *
 * Every choice is a picture card. A suggestion is already selected (Suggested), a click only changes it, and Next moves on; a list (what else is
 * in the game, how players progress) and the pages with two questions on them wait for Continue. Nothing here asks
 * "not sure": where the logic needs a number it picks the most sensible one itself.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle, paragraph, sectionHeading } from '../render/ui.js';
import { RouteEngine as E, RouteData as D, connectRoute } from '../../route/apply.js';
import { routeSteps, routeStepOf, routeBatch, routeReviewTiles, routeReviewExtras } from '../state.js';
import { answerIcon, gameTypeIcon, routeIcon, packIcon, v2AnswerIcon, worldIcon, lookPicture } from '../choice-icon.js';
import { RATINGS, CATEGORIES, RATING_GUESS, ratingOf } from '../../age-rating.js';
import { MAX_WORDS, cleanWords } from '../described.js';
import { archOf, settleRoute, isGuessed, unguess, choosePack, chooseKind, chooseSetup, keyOf, kindChoices, kindOf, setupChoices, setupOf, stepDone, v2Of, v2Question, whyOf, isBatch } from '../../route/v2-route.js';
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
  const batchKeys = arch && isBatch(step) ? routeBatch(data, state, step) : [];
  const draw = key && arch ? (ctx2) => askV2(ctx2, key) : batchKeys.length ? (ctx2) => batchPage(ctx2, batchKeys) : STEPS[step] || (arch ? STEPS.describe : STEPS.verb);
  const body = draw({ a, actions, data, state, arch, ctx });
  const at = steps.indexOf(step);
  const last = at === steps.length - 1;
  const complete = arch ? stepDone(arch, a, step) : E.stepComplete(a, step);
  const missing = complete ? [] : key || step === 'pack' ? [] : E.missing(a, step);
  /* One rule on every question (2026-12-21, Edward): a suggestion is already selected and Next is always on; a step that still
   * has only its suggestion saves it when Next is pressed (body.commit). */
  const ready = body.ready !== undefined ? body.ready : complete;
  const needsButton = step !== 'describe' && step !== 'review' && step !== 'matching';
  const depth = depthOf(depthFor(state.design));

  return frag(
    eyebrow(`Part 1 · How it plays · ${step === 'review' ? 'Your game' : step === 'matching' ? 'Matching' : `Question ${at + 1}`}${depth ? ` · ${depth.label} depth` : ''}`),
    pageTitle(body.title, { className: 'is-oneline' }),
    body.help ? lead(body.help) : null,
    step === 'review' || step === 'matching' ? null : thinkingChip(ctx),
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
            ? button({ label: last ? 'Continue' : 'Next', variant: 'primary', iconName: 'arrow', disabled: !ready, onClick: () => (body.commit ? body.commit() : actions.routeNext()) })
            : null
        )
      ],
      { between: true, sticky: true }
    ),
    step === 'review' || step === 'matching' ? null : pathLine(a, actions)
  );
}


/** Words the chip cycles through while the AI reads the description in the background (2026-12-21, Edward). */
export const THINKING_WORDS = ['Reading your idea', 'Planning', 'Combobulating', 'Picking suggestions', 'Matching your game'];

/** A spinner with changing words, shown while ctx.busy says an AI call is still working; it stops itself once the page is replaced. */
function thinkingChip(ctx) {
  return ctx.busy ? waitingChip(' your answers are filling in as they arrive') : null;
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

/* ------------------------------- the design questions v2 ------------------------------- */

/**
 * One design question v2 (route/v2-route.js): a card per answer, with the games it is like. One answer moves on by itself;
 * is selected and marked Suggested when nothing was answered (from the description, else the usual one); Next takes it.
 */
function askV2({ a, actions, arch }, key) {
  const q = v2Question(arch, a, key);
  if (!q) return { title: 'This question is no longer asked', help: 'An earlier answer changed it. Go on to the next one.', nodes: [] };
  const v = v2Of(a);
  const got = v.answers[key];
  const stored = Array.isArray(got) ? got : got === undefined ? [] : [got];
  /* Every question has a usual answer; the few that a kind of game adds (route/questions.json packs) name none, so their first answer is the suggestion. */
  const usual = q.default || (q.answers[0] || {}).id || null;
  /* One rule on every design question (2026-12-21, Edward): the suggested answer (from the description, else the usual one) is
   * already selected and marked "Suggested", Next is always on and takes what is selected, and a click changes it. */
  const pending = !stored.length;
  const cur = pending && usual ? [usual] : stored;
  const atMax = q.multi && q.max && cur.length >= q.max;
  const guessed = isGuessed(a, key) && stored.length > 0;
  const reason = guessed ? whyOf(a, key) : '';
  const set = (r, value) => {
    unguess(r, key);
    const vv = v2Of(r);
    if (value === undefined || (Array.isArray(value) && !value.length)) delete vv.answers[key];
    else vv.answers[key] = value;
  };
  const nodes = [
    cards({
      name: q.prompt,
      multi: Boolean(q.multi),
      dense: q.answers.length > 6,
      advance: false,
      options: q.answers.map((o) => ({
        value: o.id,
        icon: v2AnswerIcon(key, o.id),
        label: o.label,
        note: o.help || '',
        like: (o.like || []).join(', '),
        tags: guessed ? (cur.includes(o.id) ? ['Suggested'] : []) : o.id === usual ? ['Suggested'] : [],
        why: guessed && reason && cur.includes(o.id) ? reason : '',
        checked: cur.includes(o.id),
        off: Boolean(atMax && !cur.includes(o.id)),
        onPick: (on) =>
          actions.routeChange((r) => {
            if (!q.multi) return set(r, o.id);
            const next = new Set(cur);
            if (on) next.add(o.id);
            else next.delete(o.id);
            /* "Nothing" and "None" stand alone: picking them clears the rest, picking anything else clears them. */
            if (on && EXCLUSIVE.has(o.id)) { next.clear(); next.add(o.id); }
            else if (on) for (const x of EXCLUSIVE) next.delete(x);
            set(r, [...next]);
          })
      }))
    })
  ];
  const help = [pending && usual ? 'The highlighted answer is a suggestion: change it, or press Next to keep it.' : guessed ? (reason ? 'Suggested from your description: change it if it is wrong.' : 'Picked from your description: change it if it is wrong.') : '', q.help, q.multi ? (q.max ? `Pick up to ${q.max}.` : 'Pick all that apply.') : ''].filter(Boolean).join(' ');
  /* Next takes what is selected; when it is only the suggestion, it is saved as the answer first. */
  const save = pending && cur.length ? (r) => set(r, q.multi ? [...cur] : cur[0]) : null;
  return { title: q.prompt, help, nodes, ready: cur.length > 0, save, commit: save ? () => actions.routeChange(save, { advance: true }) : null };
}

const EXCLUSIVE = new Set(['nothing', 'none']);

/**
 * Several of the questions the words did not settle on one page (2026-12-21, Edward: ask only what the AI was unsure of): each
 * one as on its own page, the suggestion highlighted, and Next takes what is selected on all of them.
 */
function batchPage(ctx, keys) {
  const parts = keys.map((k) => ({ k, part: askV2(ctx, k) }));
  const { actions } = ctx;
  const nodes = [];
  parts.forEach(({ part }, i) => {
    nodes.push(sectionHeading(part.title, { small: i > 0 }));
    if (part.help) nodes.push(h('p', { class: 'g-meta-line' }, part.help));
    nodes.push(...part.nodes);
  });
  return {
    title: 'A few quick questions',
    help: 'Our best guess is highlighted on each one. Change what is wrong, then press Next.',
    nodes,
    ready: true,
    commit: () => actions.routeChange((r) => parts.forEach(({ part }) => part.save && part.save(r)), { advance: true })
  };
}

const SHORT_LABEL = {
  sides: 'Playing together', view: 'View', camera: 'Camera', session: 'One sitting lasts', win: 'How it is won', failure: 'When you fail', save: 'Saving', world: 'How long a world lasts', saveRule: 'Loading old saves',
  carry: 'Carries over', difficulty: 'Difficulty', business: 'Money', time: 'Time', turnOrder: 'Who moves when', timeControl: 'Pause and speed', worldShape: 'The world', worldMaking: 'How worlds are made',
  activity: 'What you do', control: 'You control', movement: 'Movement', enemies: 'Enemies', arrivals: 'How enemies arrive', health: 'Health', growMax: 'Growing health', powers: 'Special powers', hits: 'How hits land',
  damageTypes: 'Resistances', hazards: 'Hazards', areas: 'Special areas', things: 'Doors and switches', spawn: 'Where things appear', items: 'Things to carry', money: 'Money in the game', making: 'Making things',
  placement: 'Where to build', growth: 'Getting stronger', cards: 'Playing cards', characters: 'Characters to talk to', tasks: 'Tasks and quests', scoring: 'Points', records: 'Records', rewards: 'Rewards',
  matchStructure: 'How a match works', tieBreak: 'Ties', competitive: 'Ranked play', groupShape: 'Getting into a game', private: 'Private copies', talking: 'Talking', voting: 'Voting', vision: 'What you can see',
  vehicles: 'Vehicles', days: 'Days and seasons', crowd: 'How busy it gets', enemyRespawn: 'Enemies coming back', scaling: 'More players, harder'
};
const shortQuestion = (q) => SHORT_LABEL[q.key] || String(q.trail || q.prompt || q.key).replace(/\?.*$/, '').split(/\s+/).slice(0, 5).join(' ');

/** The words of one answer or a list of them. */
const answerWords = (q, value) => (Array.isArray(value) ? value : [value]).map((id) => (q.answers.find((o) => o.id === id) || {}).label || id).join(', ');

/**
 * The loading screen between Describe and the review (2026-12-21, Edward: "a loading screen that says we're trying to match up
 * all of the different choices"). app.js describeUse sends the creator on to the review when the AI has answered.
 */
function matching() {
  return {
    title: 'Matching up your choices...',
    help: 'We are reading your description and lining it up with the questions that follow. A few seconds.',
    nodes: [h('div', { class: 'g-matching' }, h('span', { class: 'g-spinner g-spinner-big', 'aria-hidden': 'true' }), waitingChip(' working out your choices'))],
    ready: false,
    footer: []
  };
}

/** The picture of a review tile: an answer's own art, the kind of game's, or none. */
function tileIcon(kind, key, id) {
  try {
    if (kind === 'pack') return packIcon(id);
    if (kind === 'gametype') return gameTypeIcon(id);
    if (kind === 'v2') return v2AnswerIcon(key, id);
  } catch { /* no picture for this one */ }
  return null;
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

/**
 * The kind of game on the review screen: its picture, name and line, and "Change the kind" opens every kind by family right
 * below (2026-12-21, Edward). Before anything is settled it shows the closest kind as a best guess; a kind picked here is the
 * creator's own, so the kind-of-game page is not asked again.
 */
function kindPanel({ a, actions, arch }) {
  const v = v2Of(a);
  const rv = v.review || {};
  const settled = kindOf(a);
  const guess = settled || (arch ? kindChoices(arch, a).top[0] : null) || null;
  const picked = Boolean(rv.kindPicked);
  const sure = picked || Boolean(v.sure && v.sure.pack);
  const open = Boolean(rv.kindOpen);
  const pick = (id) => actions.routeChange((r) => {
    const vv = v2Of(r);
    unguess(r, 'pack');
    chooseKind(r, id);
    vv.review = { ...(vv.review || {}), kindPicked: true, kindOpen: false };
  });
  const toggle = button({ label: open ? 'Close the list' : 'Change the kind', variant: 'quiet', onClick: () => actions.routeChange((r) => { const vv = v2Of(r); vv.review = { ...(vv.review || {}), kindOpen: !open }; }) });
  const head = h(
    'div',
    { class: `g-kind-panel${sure ? '' : ' is-guess'}`, 'data-kind': guess ? guess.id : '' },
    guess ? packIcon(guess.id) : null,
    h('div', { class: 'g-review-text' },
      h('span', { class: 'g-review-title' }, sure ? 'Kind of game' : 'Kind of game: our best guess'),
      h('b', { class: 'g-review-answer' }, guess ? guess.name : 'Not settled yet'),
      guess ? h('span', { class: 'g-option-note' }, guess.line, ' ', h('span', { class: 'g-option-like' }, `Like: ${guess.examples.slice(0, 3).join(', ')}`)) : null,
      !sure && guess ? h('span', { class: 'g-meta-line' }, 'We will check this with you later, or change it now.') : null),
    h('div', { class: 'g-kind-panel-actions' }, toggle)
  );
  return h('section', { class: 'g-kind-section', 'aria-label': 'Kind of game' }, head, open ? kindBrowser({ a, actions, chosenId: guess && sure ? guess.id : null, openOn: guess ? guess.id : null, onPick: pick }) : null);
}

/**
 * "Here's your game" (2026-12-21, Edward): a grid of picture tiles, one per choice the creator's own words settled (or a game they
 * named), each ticked and each tickable off. The description is at the top, editable, and re-runs the match. Continue keeps the
 * ticked ones and asks only the rest (the unticked tiles and every question the words did not settle).
 */
function review({ a, actions, data, state, arch }) {
  const v = v2Of(a);
  const rv = (v.review = v.review && typeof v.review === 'object' ? v.review : { done: false, off: {}, skip: {} });
  rv.off = rv.off || {};
  const qTiles = routeReviewTiles(data, state);
  /* The kind of game has its own panel above the tiles (kindPanel), so it is not a tile too. */
  const extras = routeReviewExtras(data, state).filter((x) => x.key !== 'pack');
  const box = h('textarea', { id: 'review-text', class: 'g-textarea g-describe-box', rows: '3', maxlength: String(MAX_WORDS), 'aria-label': 'Your description' });
  box.value = a.desc || '';
  const update = button({ label: 'Update from my description', variant: 'quiet', onClick: () => {
    const words = cleanWords(box.value);
    if (words) actions.describeUse(words, { again: true });
  } });
  const toggle = (key) => actions.routeChange(() => { rv.off[key] = !rv.off[key]; });
  /* 2026-12-21, Edward: no reason line ("You named Doom", "Known from Doom") and no Change link. A tile is its picture, the
   * question, the answer and a tick; an unticked tile is asked later. */
  const shell = (key, iconNode, title, answer) => {
    const off = Boolean(rv.off[key]);
    const id = `rv-${key.replace(/\W+/g, '-')}`;
    return h(
      'div',
      { class: `g-review-tile${off ? ' is-off' : ''}`, 'data-tile': key },
      h('input', { type: 'checkbox', id, class: 'g-review-check', ...(off ? {} : { checked: true }), 'aria-label': `${title}: ${answer}. Tick means this is right`, on: { change: () => toggle(key) } }),
      h('label', { for: id, class: 'g-review-body' },
        iconNode || null,
        h('span', { class: 'g-review-text' }, h('span', { class: 'g-review-title' }, title), h('b', { class: 'g-review-answer' }, answer))),
      off ? h('span', { class: 'g-review-off' }, 'We will ask you') : null
    );
  };
  const extraTile = (x) => shell(x.key, tileIcon(x.iconKind, x.key, x.id), x.label, x.answer);
  /* Where it is set, what it is about and (from a named game) how it looks: the AI's sure guesses (2026-12-21, world-lists.js). */
  const worldList = (v.world && Array.isArray(v.world.tiles) ? v.world.tiles : []);
  const worldTile = (x) => shell(x.key, x.look ? h('span', { class: 'g-review-pic' }, lookPicture('styles', x.look, 'g-review-look')) : worldIcon(x.icon), x.label, x.answer);
  const qTile = (q) => {
    const value = v.answers[q.key];
    const first = Array.isArray(value) ? value[0] : value;
    return shell(q.key, v2AnswerIcon(q.key, first), shortQuestion(q), answerWords(q, value));
  };
  const keep = () => actions.routeChange((r) => {
    const vv = v2Of(r);
    const st = (vv.review = vv.review || { done: false, off: {}, skip: {} });
    st.skip = {};
    for (const q of qTiles) if (!st.off[q.key]) { st.skip[q.key] = true; if (vv.guessed) delete vv.guessed[q.key]; }
    for (const x of extras) if (!st.off[x.key]) st.skip[x.key] = true;
    for (const x of worldList) if (!st.off[x.key]) st.skip[x.key] = true;
    /* A kind the words settled (a named game), or one picked on this page, is not asked again. */
    if (st.kindPicked || (vv.sure && vv.sure.pack && vv.pack)) { st.skip.pack = true; if (vv.guessed) delete vv.guessed.pack; }
    st.done = true;
    st.pending = false;
  }, { advance: true });
  const any = qTiles.length + extras.length + worldList.length;
  return {
    title: "Here's your game",
    help: any ? 'This is what we understood from your words. Untick anything that is wrong and we will ask you about it. Whatever stays ticked is not asked again.' : 'Nothing in your words settled a question for certain, so we will ask them with our best guess ready.',
    nodes: [
      h('div', { class: 'g-review-desc' }, h('label', { class: 'g-meta-line', for: 'review-text' }, 'Your description: change it, then update'), box, h('div', { class: 'g-review-actions' }, update)),
      kindPanel({ a, actions, arch }),
      any ? h('div', { class: 'g-review-tiles' }, ...extras.map(extraTile), ...worldList.map(worldTile), ...qTiles.map(qTile)) : null
    ],
    ready: true,
    footer: [button({ label: 'Looks right, continue', variant: 'primary', iconName: 'arrow', onClick: keep })]
  };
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
   * guess at later questions (never over anything chosen). An empty box on Next, or Skip, moves on and costs nothing. */
  review,
  matching,

  describe({ a, actions }) {
    const box = h('textarea', { id: 'describe-text', class: 'g-textarea g-describe-box', rows: '6', maxlength: String(MAX_WORDS), placeholder: 'For example: you run a tiny pizza shop with friends, the oven keeps breaking, and customers get angrier every minute.', 'aria-describedby': 'describe-hint' });
    box.value = a.desc || '';
    const status = h('p', { class: 'g-meta-line', role: 'status', 'aria-live': 'polite' });
    const nextBtn = button({ label: 'Next', variant: 'primary', iconName: 'arrow', onClick: () => next() });
    const skipBtn = button({ label: 'Skip this question', variant: 'quiet', onClick: () => actions.describeUse('', { skip: true }) });
    async function next() {
      const words = cleanWords(box.value);
      for (const el of [nextBtn, skipBtn, box]) el.disabled = true;
      if (words) status.replaceChildren(waitingChip());
      await actions.describeUse(words, { skip: !words });
    }
    return {
      title: 'Describe your game',
      help: 'A few lines is plenty: what you do, where, and what makes it fun. It helps with the questions that follow, and nothing you pick later is changed by it.',
      nodes: [
        h('label', { class: 'g-sr-only', for: 'describe-text' }, 'Describe your game'),
        box,
        h('p', { id: 'describe-hint', class: 'g-meta-line' }, 'Optional. Your words are used just as you write them.'),
        status
      ],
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
    const start = Math.max(0, RATINGS.findIndex((r) => r.id === a.age));
    const box = h('div', { class: 'g-rating-box' });
    const tag = h('div', { class: 'g-rating-tag' });
    const esrb = h('p', { class: 'g-rating-esrb' });
    const line = h('p', { class: 'g-rating-line' });
    const lostText = h('p', { class: 'g-rating-lost-text' });
    const sug = h('span', { class: 'g-option-marker', style: 'margin-left:8px' }, 'Suggested');
    const lostBar = h('span', { class: 'g-rating-lost-fill' });
    const cells = Object.fromEntries(CATEGORIES.map(([k]) => [k, h('td')]));
    const save = (i) => { const id = RATINGS[i].id; if (id !== a.age) actions.routeChange((r) => (r.age = id)); };
    const slider = h('input', {
      type: 'range', id: 'g-rating-slider', class: 'g-rating-slider', min: '0', max: String(RATINGS.length - 1), step: '1', value: String(start),
      'aria-label': 'Age rating',
      on: { input: (e) => show(Number(e.target.value)), change: (e) => save(Number(e.target.value)) }
    });
    function show(i) {
      const r = RATINGS[i];
      box.className = `g-rating-box is-${r.colour}`;
      box.replaceChildren(h('span', { class: 'g-rating-age' }, String(r.age)), h('span', { class: 'g-rating-board' }, 'Age rating'));
      tag.className = `g-rating-tag${r.esrbShort.length > 2 ? ' is-long' : ''}`;
      tag.replaceChildren(h('span', { class: 'g-rating-tag-letter' }, r.esrbShort), h('span', { class: 'g-rating-tag-board' }, 'ESRB'));
      esrb.textContent = `About ESRB ${r.esrb}`;
      line.textContent = r.line;
      lostText.textContent = r.lost ? `About ${r.lost}% of players are too young for it (best guess).` : 'Nobody is too young for it.';
      lostBar.style.width = `${r.lost}%`;
      for (const [k] of CATEGORIES) cells[k].textContent = r.rules[k];
      sug.hidden = r.id !== RATING_GUESS;
      slider.setAttribute('aria-valuetext', `${r.pegi}, about ESRB ${r.esrb}`);
      ticks.forEach((t, n) => t.classList.toggle('is-on', n === i));
    }
    const ticks = RATINGS.map((r, i) =>
      h('button', { type: 'button', tabindex: '-1', class: 'g-rating-tick', on: { click: () => { slider.value = String(i); show(i); save(i); } } }, String(r.age)));
    show(start);
    return {
      ready: true,
      title: 'What age rating is it aiming for?',
      help: 'Drag to the rating you want. It sets how far later pages can go with scares, fighting and flashing lights, and how many players are old enough to play.',
      nodes: [
        h('div', { class: 'g-rating' },
          h('div', { class: 'g-rating-top' },
            h('div', { class: 'g-rating-badges', 'aria-hidden': 'true' }, box, tag),
            h('div', { class: 'g-rating-text' }, h('div', {}, esrb, sug), line,
              h('div', { class: 'g-rating-lost' }, h('span', { class: 'g-rating-lost-track', 'aria-hidden': 'true' }, lostBar), lostText))),
          h('div', { class: 'g-rating-scale' }, slider, h('div', { class: 'g-rating-ticks', 'aria-hidden': 'true' }, ...ticks)),
          h('table', { class: 'g-rating-rules' },
            h('caption', { class: 'g-sr-only' }, 'What the rating allows'),
            h('tbody', {}, ...CATEGORIES.map(([k, label]) => h('tr', {}, h('th', { scope: 'row' }, label), cells[k])))),
          h('p', { class: 'g-meta-line' }, 'PEGI and ESRB pairs are close, not exact. This is a target: the real rating comes from the rating questionnaire when the game is published. The share of players is a best guess, not a measurement.')
        )
      ]
    };
  },

  /* The kind of game (2026-12-14; kinds 2026-12-21): the three kinds closest to the answers so far, every kind by family on
   * the page, and "a mix". The kind brings its pack (route/kinds.js). */
  pack({ a, actions, arch }) {
    const { top } = kindChoices(arch, a);
    const v = a.v2 || {};
    const chosen = v.pack ? (v.pack === 'none' ? 'none' : (kindOf(a) || {}).id || null) : null;
    const fromWords = isGuessed(a, 'pack') && chosen && chosen !== 'none';
    const def = fromWords ? chosen : top[0] ? top[0].id : 'none';
    const pending = !v.pack;
    const shown = chosen || def;
    const pick = (id) => actions.routeChange((r) => { unguess(r, 'pack'); chooseKind(r, id); });
    const shortlist = top.some((p) => p.id === shown) || shown === 'none' || !KIND_BY_ID.get(shown) ? top : [KIND_BY_ID.get(shown), ...top].slice(0, 3);
    const option = (p, i) => kindOption(p, { checked: shown === p.id, tags: p.id === def ? ['Suggested'] : [], onPick: () => pick(p.id) });
    const nodes = [cards({ name: 'Closest kinds of game', options: shortlist.map(option) })];
    const showAll = Boolean(a.showPacks);
    if (showAll) nodes.push(sectionHeading('Every kind of game, by family', { small: true }), kindBrowser({ a, actions, chosenId: shown, onPick: pick, name: 'Every kind of game' }));
    else nodes.push(h('p', { class: 'g-meta-line' }, link('Show every kind of game, by family', () => actions.routeChange((r) => (r.showPacks = true)))));
    nodes.push(
      cards({
        name: 'None of these',
        options: [{ value: 'none', icon: packIcon('none'), label: 'None of these: it is a mix', note: 'Pick from every Fortnite setup next. The questions that belong to one kind of game are left out.', checked: shown === 'none', tags: def === 'none' ? ['Suggested'] : [], onPick: () => pick('none') }]
      })
    );
    return {
      ready: true,
      commit: pending ? () => actions.routeChange((r) => { unguess(r, 'pack'); chooseKind(r, def); }, { advance: true }) : null,
      title: 'Which kind of game is it closest to?',
      help: top.length ? 'These fit your answers best, or look through every kind. The kind you pick adds its own few questions and its usual starting numbers.' : 'Pick the closest, or a mix.',
      nodes
    };
  },

  type(ctx) {
    if (ctx.arch && ctx.a.v2 && ctx.a.v2.pack) return packSetups(ctx);
    return verbSetups(ctx);
  },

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

  rules({ a, actions, state }) {
    const nodes = [];
    /* The suggestion for a rules question nobody has answered yet is its first option (the most common one is listed first). Next saves them. */
    const askable = (q) => q.auto === undefined && !q.text && !q.optional && q.options && q.options.length;
    const unanswered = (q) => (q.multi ? !(a.q[q.id] || []).length : a.q[q.id] === undefined);
    const defOf = (q) => q.options[0].value;
    const open = E.questions(a).filter((q) => askable(q) && unanswered(q));
    for (const q of E.questions(a)) {
      /* An answer already settled by earlier choices needs no choice, so it is not shown (it still goes in the document). */
      if (q.auto !== undefined) continue;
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
              tags: def !== null && o.value === def ? ['Suggested'] : [],
              onPick: (on) =>
                actions.routeChange((r) => {
                  if (q.multi) {
                    const set = new Set(cur);
                    if (on) set.add(o.value);
                    else set.delete(o.value);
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

/**
 * The closest Fortnite setup for the kind of game picked (2026-12-14, v2-route.js PACK_SETUPS): the pack's own setups that
 * fit the player count, nearest first; or, for a mix or when asked, every setup grouped by what players mostly do.
 */
function packSetups({ a, actions, arch }) {
  const { list, all, ownCount, fitCount } = setupChoices(a);
  const packId = a.v2.pack;
  const packRow = packId !== 'none' ? arch.qdata.packs.find((p) => p.id === packId) : null;
  /* Named as the kind of game the creator picked (route/kinds.js); the setups are still the pack's. */
  const pack = packRow ? { ...packRow, name: (kindOf(a) || packRow).name } : null;
  const b = E.bandObj(a);
  const first = list.find((s) => !b || E.typeBandOk(s.t, a.band)) || list[0];
  const def = first ? first.t.id : null;
  const pending = !a.type && Boolean(def);
  const option = (s) => ({
    value: s.t.id,
    label: s.t.label,
    note: s.t.setup,
    like: s.t.like,
    tags: [...(s.t.id === def ? ['Suggested'] : []), ...(b && !E.typeBandOk(s.t, a.band) ? ['Does not fit'] : [])],
    icon: gameTypeIcon(s.t.maps[0]),
    checked: (a.type || def) === s.t.id,
    onPick: () => actions.routeChange((r) => chooseSetup(r, s.t.id))
  });
  const nodes = [];
  if (!all) {
    nodes.push(cards({ name: 'Closest setups', dense: true, options: list.map(option) }));
    nodes.push(h('p', { class: 'g-meta-line' }, link('Show every setup instead', () => actions.routeChange((r) => (r.showAll = true)))));
  } else {
    if (pack && !fitCount) nodes.push(note(ownCount ? `None of the setups for ${pack.name.toLowerCase()} fit ${b ? b.short.toLowerCase() : 'this player count'}, so every setup is shown.` : 'Every setup is shown.'));
    else if (pack) nodes.push(h('p', { class: 'g-meta-line' }, link(`Only show the setups for ${pack.name.toLowerCase()}`, () => actions.routeChange((r) => (r.showAll = false)))));
    for (const verb of D.VERBS) {
      const group = list.filter((s) => s.verb === verb.id);
      if (!group.length) continue;
      nodes.push(h('h2', { class: 'g-section is-small' }, verb.label), cards({ name: `Setups ${verb.label}`, dense: true, options: group.map(option) }));
    }
  }
  return {
    ready: true,
    commit: pending ? () => actions.routeChange((r) => chooseSetup(r, def), { advance: true }) : null,
    title: 'Which Fortnite setup fits closest?',
    help: `${pack ? `${pack.name}, ` : ''}${b ? b.short.toLowerCase() : ''}. This picks the island type the build starts from: the devices, the rules page and the document follow it.`,
    nodes
  };
}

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
    case 'loop_earn': return routeIcon('e', option.value);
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
