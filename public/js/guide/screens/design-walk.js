/**
 * Screens - the design walk (2026-12-27): age rating, feeling, world, what the AI made of it, colours, character, enemies. One thing to a page, few words. What each page
 * means and keeps is in ../walk.js; this file only draws it.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { lookIcon, lookPicture, toneFamilyIcon, toneIcon, worldIcon } from '../choice-icon.js';
import { ageSlider } from '../render/age-slider.js';
import { offeredIds } from '../../design-record.js';
import { MAX_TEXT } from '../../look-direction.js';
import { lookPicById, lookPicks, lookPicSrc } from '../../look-match.js';
import { recordFromState } from '../state.js';
import { MAX_THEMES, themeGroupsFor, themeList, worldOf } from '../../world-lists.js';
import { OPEN_SETTING, OWN_SETTING } from '../../gdd-library.js';
import { familiesFor, looksOf, lookList, stylesIn } from '../../design-looks.js';
import { MAX_CAST, MAX_PLAY, MAX_WHERE } from '../../world-words.js';
import { archOf } from '../../route/v2-route.js';
import { jobOf } from '../../enemy-jobs.js';
import { RATINGS, ratingOf } from '../../age-rating.js';
import { RULES_LINE, RULES_LINK, TONED, cleanToned, roomierAge } from '../../real-history.js';
import { SCENE_BOXES, SCENE_FIELD, SCENE_TITLE, pickedIn, sceneExample, sceneOf } from '../scene.js';
import { colourPage } from './walk-colour.js';
import { CAST, MAX_HERO, MAX_MOBS, MAX_PICKS, ageShown, foeOf, fromIdea, hasBoss, mobTypes, mobsChanged, needsReading, placeChoices, realHistory, suggestedAge, suggestedTones, walkMain, walkOf, walkReady, walkStepOf, walkSteps, worldAnswers } from '../walk.js';

const link = (label, onClick, id = null) => h('button', { type: 'button', class: 'g-link-button', ...(id ? { id } : {}), on: { click: onClick } }, label);

export function renderWalk(ctx) {
  const { data, state, actions } = ctx;
  actions.walkSketchStatus();
  const steps = walkSteps(data, state);
  const step = walkStepOf(data, state);
  const page = PAGES[step](ctx);
  const editing = walkMain(step) !== step;
  const at = steps.indexOf(walkMain(step));
  const last = at === steps.length - 1;
  const ready = page.ready !== undefined ? page.ready : walkReady(state, step);
  return frag(
    eyebrow(`Your design · ${at + 1} of ${steps.length}`),
    pageTitle(page.title, { className: 'is-oneline' }),
    page.help ? lead(page.help) : null,
    ...page.nodes,
    buttonRow([
      h('div', { class: 'g-btnrow-inner' }, button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        page.skipLabel ? button({ label: page.skipLabel, variant: 'quiet', onClick: page.skip }) : null),
      h('div', { class: 'g-btnrow-inner' },
        ready && page.tip ? h('span', { class: 'g-meta-line g-walk-need' }, page.tip) : null,
        ready ? null : h('span', { class: 'g-meta-line g-walk-need' }, page.need || 'Pick one to go on'),
        page.skip && !page.skipLabel ? button({ label: 'Skip this question', variant: 'quiet', onClick: page.skip }) : null,
        button({ label: editing ? 'Done' : page.next || (last ? 'Make my design document' : 'Next'), variant: 'primary', iconName: 'arrow', disabled: !ready, onClick: () => actions.walkNext() }))
    ], { between: true, sticky: true })
  );
}

/** Where an answer came from. Guesses say so. */
const SOURCE = { you: 'You picked', said: 'You said', guess: 'Guess' };

const lookPic = (field, id) => (field === 'artStyle' ? lookPicture('style', id) : field === 'light' ? lookIcon('l', id) : field === 'finish' ? lookIcon('f', id) : field === 'characters' ? lookIcon('c', id) : null);
const answerPicture = (x) => (!x.icon ? null : x.icon.kind === 'world' ? worldIcon(x.icon.id) : x.icon.kind === 'look' ? lookIcon(x.icon.prefix, x.icon.id) : lookPic(x.icon.kind, x.icon.id));

/* ------------------------------- picking one answer by hand ------------------------------- */

const pickCard = (kind, x, on, hinted, onPick, pic = null) => x && h('button', { type: 'button', id: `walk-${kind}-${x.id}`, class: `g-ask-card g-place-card${on ? ' is-on' : ''}`, 'data-place': x.id, title: x.line, 'aria-pressed': on ? 'true' : 'false', on: { click: onPick } },
  h('span', { class: 'g-ask-pic' }, pic || worldIcon(x.icon)), h('span', { class: 'g-ask-label' }, x.label),
  hinted ? h('span', { class: 'g-ask-guess is-said' }, 'Suggested') : null,
  on ? h('span', { class: 'g-ask-tick', 'aria-hidden': 'true' }, '✓') : null);
const pickGrid = (name, cards) => h('div', { class: 'g-ask is-many g-place-grid', role: 'group', 'aria-label': name }, ...cards);
const everyGroup = (ctx, name, groups, items, now, openId, pick, make) => {
  const open = groups.find((g) => g.id === openId) || groups.find((g) => g[items].some((id) => now.includes(id))) || groups[0];
  return open ? frag(
    h('div', { class: 'g-chips g-theme-groups', role: 'group', 'aria-label': name }, ...groups.map((g) => h('button', { type: 'button', id: `walk-group-${g.id}`, class: `g-chip${g === open ? ' is-on' : ''}`, 'aria-pressed': g === open ? 'true' : 'false', on: { click: () => pick(g.id) } }, g.label))),
    pickGrid(open.label, open[items].map(make))
  ) : null;
};

/** Every place there is, a few first. On its own page, and on "Here's your world" when nobody could tell. */
function placePicker(ctx) {
  const { state, actions, lib } = ctx;
  const w = worldOf(lib) || { settings: {}, settingGroups: [] };
  const d = state.design;
  const { places, hinted } = placeChoices(lib, state, recordFromState(state));
  const own = d.setting === OWN_SETTING && !d.worldSetting;
  const card = (id) => pickCard('place', w.settings[id], d.worldSetting === id, hinted.has(id), () => actions.walkPlace(id));
  const box = state.placeOwn || own ? h('input', { id: 'walk-place-own', class: 'g-input', type: 'text', maxlength: '80', value: own ? d.settingText || '' : '', placeholder: 'For example: inside a giant clock', 'aria-label': 'Your own place', on: { input: () => { actions.walkPlaceOwn(box.value); for (const c of document.querySelectorAll('.g-place-card.is-on[id^="walk-place-"]')) c.classList.remove('is-on'); } } }) : null;
  return [
    state.placeAll
      ? everyGroup(ctx, 'Kinds of place', w.settingGroups, 'settings', [d.worldSetting], state.placeGroup, (id) => actions.walkPlaceShow({ placeGroup: id }), card)
      : pickGrid('Places', places.map(card)),
    h('p', { class: 'g-meta-line g-place-more' },
      link(state.placeAll ? 'Show fewer' : 'See every place', () => actions.walkPlaceShow({ placeAll: !state.placeAll }), 'walk-place-all'),
      link('Somewhere else', () => actions.walkPlaceShow({ placeOwn: true }), 'walk-place-else'),
      h('button', { type: 'button', id: 'walk-place-open', class: `g-link-button${d.setting === OPEN_SETTING ? ' is-on' : ''}`, 'aria-pressed': d.setting === OPEN_SETTING ? 'true' : 'false', on: { click: () => actions.walkPlaceOpen() } }, d.setting === OPEN_SETTING ? '✓ Not sure yet' : 'Not sure yet')),
    box
  ];
}

/** One look answer: the style, the light, the fog, the finish or the kind of characters. A click picks it and goes back. */
function lookPicker({ state, actions, lib }, field, title) {
  const now = recordFromState(state)[field];
  /* Only the styles this view can show. */
  const items = field === 'artStyle'
    ? familiesFor(lib, state.design.camera).flatMap((f) => stylesIn(lib, f, state.design.camera)).map((id) => looksOf(lib).styles[id]).filter(Boolean)
    : lookList(lib, field).filter((x) => x.id !== 'own');
  return { title, nodes: [pickGrid(title, items.map((x) => pickCard(field, x, x.id === now, false, () => actions.walkLookPick(field, x.id), lookPic(field, x.id) || h('span', {}))))] };
}

const PAGES = {
  /* Always asked, even when Forge has a good idea of it: who can play is a business decision. The rating slider of 10 December, with
     nothing chosen until the creator does (2026-12-28, Edward). */
  age({ state, actions }) {
    return {
      ...ageSlider({ value: ageShown(state), suggested: suggestedAge(state.design), onPick: (id) => actions.walkAge(id) }),
      ready: true
    };
  },

  feel({ data, state, actions, lib }) {
    const w = walkOf(state);
    const choices = offeredIds(lib, { devMode: state.devMode, dataset: data }).toneChoices;
    if (!w.hints) w.hints = suggestedTones(lib, state, choices);
    const picked = w.feel ? state.design.tone : null;
    const families = (lib.toneFamilies || []).length
      ? lib.toneFamilies.map((f) => ({ ...f, tones: f.tones.filter((id) => choices.has(id)) })).filter((f) => f.tones.length)
      : [{ id: 'all', label: 'Feelings', tones: [...choices] }];
    const say = (e) => `${e.label}: ${e.parts.pillar.line}`;
    const now = picked && lib.tone[picked] ? say(lib.tone[picked]) : ' ';
    const line = h('p', { class: 'g-tone-explain', id: 'walk-tone-line', 'aria-live': 'polite' }, now);
    const tile = (e) => h('button', {
      type: 'button', id: `walk-tone-${e.id}`, class: `g-tone-tile${e.id === picked ? ' is-selected' : ''}`, 'aria-pressed': e.id === picked ? 'true' : 'false', 'data-tone': e.id,
      on: { mouseenter: () => { line.textContent = say(e); }, focus: () => { line.textContent = say(e); }, mouseleave: () => { line.textContent = now; }, blur: () => { line.textContent = now; }, click: () => actions.walkFeel(e.id) }
    }, toneIcon(e), h('span', { class: 'g-tone-name' }, e.label), w.hints.includes(e.id) ? h('span', { class: 'g-tone-usual' }, 'Suggested') : null, h('span', { class: 'g-sr-only' }, `. ${e.parts.pillar.line}`));
    return {
      title: 'How should it make you feel?',
      help: 'Pick the one feeling you want players to leave with.',
      nodes: [
        h('div', { class: 'g-tone-families', role: 'group', 'aria-label': 'Feelings' }, ...families.map((f) => h('section', { class: 'g-tone-family', 'aria-labelledby': `walk-family-${f.id}` },
          h('h2', { class: 'g-tone-family-label', id: `walk-family-${f.id}` }, toneFamilyIcon(f.id), h('span', {}, f.label)),
          h('div', { class: 'g-tone-row' }, ...f.tones.map((id) => tile(lib.tone[id])))))),
        line
      ]
    };
  },

  /* The world in three short boxes, for the AI to read (2026-12-28, Edward: "have AI fill this out ... without asking them a whole bunch of
     questions", then "we need to specifically ask them who they play as"). Under each, four suggestions made from what they already told us
     (2026-12-29). The page can be used at once: the suggestions come when they come, and without the AI there are only the boxes. */
  world(ctx) {
    const { state, actions } = ctx;
    const d = state.design;
    const w = walkOf(state);
    const EARLIER = 'From what you wrote earlier';
    const nobody = actions.walkSceneNobody();
    const boxes = {};
    const field = (id, label, note, max, onInput) => {
      const box = h('textarea', { id: `walk-${id}`, class: 'g-textarea g-describe-box', rows: '1', maxlength: String(max), placeholder: sceneExample(d, id), 'aria-describedby': `walk-${id}-note`, on: { input: () => { onInput(box.value); drawRow(id); actions.walkSceneSoon(); } } });
      box.value = d[SCENE_FIELD[id]] || '';
      const aside = h('span', { class: 'g-meta-line g-twobox-aside', id: `walk-${id}-note` });
      const more = h('span', { class: 'g-meta-line g-scene-more' });
      const row = h('div', { class: 'g-scene-row', id: `walk-${id}-ideas`, role: 'group', 'aria-label': `Suggestions: ${label}` });
      boxes[id] = { box, aside, more, row, note };
      return h('div', { class: 'g-twobox-field' }, h('div', { class: 'g-scene-head' }, h('label', { class: 'g-twobox-label', for: `walk-${id}` }, label), aside, more), box, row);
    };
    function drawRow(id) {
      const at = boxes[id];
      const now = sceneOf(d)[id] || {};
      const list = now.list || [];
      const busy = actions.walkSceneBusy(id);
      const picked = pickedIn(d, id);
      const waits = actions.walkSceneWaits(id);
      const text = String(d[SCENE_FIELD[id]] || '');
      if (at.box.value !== text) at.box.value = text;
      at.box.placeholder = sceneExample(d, id);
      at.aside.textContent = at.note() || '';
      /* A refusal is about all three boxes, so it is said once; asking again would not change it. */
      const refused = now.why === 'unsafe';
      const why = busy || !now.why ? null : refused ? (id === SCENE_BOXES.find((x) => (sceneOf(d)[x] || {}).why === 'unsafe') ? NO_IDEAS.unsafe.text : null) : NO_SCENE[now.why];
      at.more.replaceChildren(...[
        busy && list.length ? 'Thinking...' : null,
        why ? h('span', { role: 'status' }, `${why} `) : null,
        list.length && !busy ? link('Four more', () => actions.walkScene([id], { more: true }), `walk-${id}-more`) : null,
        why && !refused && !list.length ? link('Try again', () => actions.walkScene([id]), `walk-${id}-again`) : null].filter(Boolean));
      const focus = document.activeElement && at.row.contains(document.activeElement) ? document.activeElement.id : null;
      at.row.classList.toggle('is-busy', busy || waits);
      at.row.hidden = !list.length && !busy;
      at.row.replaceChildren(...(list.length
        ? list.map((x, i) => { const on = Boolean(picked && picked.idea === x); return h('button', { type: 'button', id: `walk-${id}-idea-${i}`, class: `g-scene-idea${on ? ' is-on' : ''}`, 'aria-pressed': on ? 'true' : 'false', disabled: waits, on: { click: () => { actions.walkScenePick(id, x); drawRow(id); } } }, x); })
        : busy ? [0, 1, 2, 3].map(() => h('span', { class: 'g-scene-idea is-waiting', 'aria-hidden': 'true' }, h('i', {}))) : []));
      if (focus) { const back = document.getElementById(focus); if (back) back.focus({ preventScroll: true }); }
    }
    const nodes = [
      h('div', { class: 'g-twobox is-three is-scene' },
        field('where', 'Where is it set?', () => (w.carried && w.carried === d.worldText ? EARLIER : null), MAX_WHERE, (v) => actions.walkWhere(v)),
        field('play', 'Who do you play as?', () => (w.carriedPlay && w.carriedPlay === d.playText ? EARLIER : nobody && !d.playText ? 'Leave it empty if there is no character' : null), MAX_PLAY, (v) => actions.walkPlay(v)),
        field('look', 'What should it look like?', () => null, MAX_TEXT, (v) => actions.walkLook(v)))
    ];
    SCENE_BOXES.forEach(drawRow);
    ctx.onScene = () => SCENE_BOXES.forEach(drawRow);
    actions.walkSceneSoon(0);
    return { title: SCENE_TITLE, tip: 'One box is enough', nodes, ready: true, skip: () => actions.walkWorldSkip() };
  },

  /* What the AI made of the boxes, with pictures of the style. Anything can be changed; only what nobody could tell is asked. */
  found(ctx) {
    const { state, actions, lib } = ctx;
    const d = state.design;
    if (needsReading(state)) actions.walkRead();
    const where = String(d.worldText || '').trim();
    const play = String(d.playText || '').trim();
    const look = String(d.lookText || '').trim();
    const some = where || play || look;
    const words = h('p', { class: 'g-review-desc g-walk-words' }, where ? h('q', {}, where) : null, where && play ? ' ' : null, play ? h('span', { class: 'g-review-like' }, 'You play ', h('q', {}, play)) : null, (where || play) && look ? ' ' : null, look ? h('span', { class: 'g-review-like' }, 'Looks like ', h('q', {}, look)) : null, some ? ' ' : 'You left the world to us. ', link(some ? 'Change it' : 'Describe it', () => actions.walkGo('world'), 'walk-edit'));
    if (needsReading(state)) {
      return {
        title: 'Working out your world...',
        nodes: [words, h('div', { class: 'g-matching' }, h('span', { class: 'g-spinner g-spinner-big', 'aria-hidden': 'true' }), h('p', { role: 'status' }, 'A few seconds.'))],
        ready: false, need: ' '
      };
    }
    actions.walkPictures();
    const w = walkOf(state);
    const { main, more, askPlace } = worldAnswers(lib, state, recordFromState(state));
    const guess = (x) => x.source === 'guess';
    const tile = (x) => h('button', { type: 'button', id: `walk-tile-${x.key}`, class: `g-review-tile${guess(x) ? ' is-guess' : ''}`, 'data-tile': x.key, 'aria-label': `${x.label}: ${x.answer}. ${SOURCE[x.source] || ''}. Change it`, on: { click: () => actions.walkGo(x.edit) } },
      h('span', { class: 'g-review-art' }, answerPicture(x)),
      h('span', { class: 'g-review-title' }, x.label),
      h('b', { class: 'g-review-answer' }, x.answer.length > 70 ? `${x.answer.slice(0, 67).trimEnd()}...` : x.answer),
      guess(x) ? h('span', { class: 'g-review-guess' }, 'Guess') : null);
    const line = (x) => h('button', { type: 'button', class: `g-review-row${guess(x) ? ' is-guess' : ''}`, 'data-row': x.key, on: { click: () => actions.walkGo(x.edit) } },
      h('span', { class: 'g-review-row-label' }, x.label), h('span', { class: 'g-review-row-answer' }, x.note ? `${x.answer} (${x.note})` : x.answer), h('span', { class: 'g-review-row-source' }, SOURCE[x.source] || 'Add'));
    const all = [...main, ...more];
    const unsure = all.filter(guess).length;
    const picks = lookPicks(lib, w.picks).map((x) => x.id);
    const full = picks.length >= MAX_PICKS;
    const card = (x) => {
      const on = picks.includes(x.id);
      return h('button', { type: 'button', id: `walk-look-${x.id}`, class: `g-walk-look${on ? ' is-on' : ''}`, 'data-look': x.id, 'aria-pressed': on ? 'true' : 'false', ...(full && !on ? { disabled: true } : {}), on: { click: () => actions.walkPick(x.id) } },
        h('img', { src: lookPicSrc(x.id), alt: '', width: 480, height: 360, loading: 'eager' }),
        h('span', { class: 'g-walk-look-name' }, x.label),
        on ? h('span', { class: 'g-walk-tick', 'aria-hidden': 'true' }, '✓') : null);
    };
    return {
      title: 'Here\'s your world',
      nodes: [
        words,
        w.read.ai === 'off' || w.read.ai === 'failed' ? h('p', { class: 'g-notice g-notice-warn g-ai-line', role: 'status' }, w.read.ai === 'off' ? 'The AI is switched off, so Forge went by your words alone. ' : 'The AI didn\'t answer, so Forge went by your words alone. ', link('Try again', () => actions.walkRead({ again: true }), 'walk-again')) : null,
        w.read.ai === 'unsafe' ? h('p', { class: 'g-notice g-notice-warn g-ai-line', role: 'status' }, `${NO_IDEAS.unsafe.text} `, link('Change it', () => actions.walkGo('world'), 'walk-unsafe')) : null,
        askPlace ? h('section', { class: 'g-walk-ask' }, h('h2', { class: 'g-walk-h2' }, 'Where is it set?'), h('p', { class: 'g-meta-line' }, 'We couldn\'t tell. Pick one, or leave it open.'), ...placePicker(ctx)) : null,
        h('div', { class: 'g-review-tiles' }, ...main.map(tile)),
        h('details', { class: 'g-review-all', ...(state.worldOpen ? { open: true } : {}), on: { toggle: (e) => { state.worldOpen = e.target.open; } } },
          h('summary', {}, `See all ${all.length} answers${unsure ? ` (${unsure} ${unsure === 1 ? 'guess' : 'guesses'})` : ''}`),
          h('div', { class: 'g-review-groups' }, h('section', { class: 'g-review-group' }, ...all.map(line)))),
        h('h2', { class: 'g-walk-h2', id: 'walk-looks-title' }, 'Which of these looks right?'),
        h('p', { class: 'g-meta-line' }, `Pick up to ${MAX_PICKS}. They are examples of the style, not pictures of your game.`),
        h('div', { class: 'g-walk-looks', role: 'group', 'aria-labelledby': 'walk-looks-title' }, ...(w.match ? w.match.ids : []).map((id) => lookPicById(lib, id)).filter(Boolean).map(card)),
        h('p', { class: 'g-meta-line' }, link('Show different ones', () => actions.walkOthers(), 'walk-others'))
      ],
      ready: true
    };
  },

  'edit-setting': (ctx) => ({ title: 'Where is it set?', nodes: placePicker(ctx) }),

  'edit-subject'(ctx) {
    const { state, actions, lib } = ctx;
    const w = worldOf(lib) || { themes: {} };
    const record = recordFromState(state);
    const { themes, hinted } = placeChoices(lib, state, record);
    const picked = themeList(state.design.themes);
    const make = (id) => pickCard('theme', w.themes[id], picked.includes(id), hinted.has(id), () => actions.walkTheme(id));
    return {
      title: 'What is it about?',
      help: `Pick up to ${MAX_THEMES}, or leave it.`,
      nodes: [
        state.themeAll
          ? everyGroup(ctx, 'Kinds of subject', themeGroupsFor(lib, { ...record, ageBand: (state.design.route || {}).age || record.ageBand }), 'themes', picked, state.themeGroup, (id) => actions.walkPlaceShow({ themeGroup: id }), make)
          : pickGrid('Subjects', themes.map(make)),
        h('p', { class: 'g-meta-line g-place-more' }, link(state.themeAll ? 'Show fewer' : 'See every subject', () => actions.walkPlaceShow({ themeAll: !state.themeAll }), 'walk-theme-all'))
      ]
    };
  },

  'edit-cast'({ state, actions }) {
    const field = (id, label, value, max, placeholder, onInput) => {
      const box = h('textarea', { id, class: 'g-textarea g-describe-box', rows: '3', maxlength: String(max), placeholder, on: { input: () => onInput(box.value) } });
      box.value = value || '';
      return h('div', { class: 'g-twobox-field' }, h('label', { class: 'g-twobox-label', for: id }, label), box);
    };
    return {
      title: 'Who is in it?',
      nodes: [h('div', { class: 'g-twobox' },
        field('walk-hero-short', 'Who does the player play?', walkOf(state).hero, MAX_HERO, 'For example: a beetle with a dented shell', (v) => actions.walkHero(v)),
        field('walk-cast', 'Who else is in it?', state.design.castText, MAX_CAST, 'For example: toys that have come alive', (v) => actions.walkCast(v)))]
    };
  },

  ...Object.fromEntries([
    ['artStyle', 'What is the art style?'], ['light', 'What is the light like?'], ['fog', 'How much fog?'], ['finish', 'What finish?'], ['characters', 'What kind of characters?']
  ].map(([field, title]) => [`edit-${field}`, (ctx) => lookPicker(ctx, field, title)])),

  colour: colourPage,

  hero: (ctx) => personPage(ctx, 'hero'),
  sketch: (ctx) => sketchPage(ctx, 'hero'),
  foe: (ctx) => personPage(ctx, 'foe'),
  'foe-sketch': (ctx) => sketchPage(ctx, 'foe'),

  /* Only when neither the gameplay answers nor the words can tell. */
  fight({ state, actions }) {
    const now = walkOf(state).fight;
    const card = (id, label, line) => h('button', { type: 'button', id: `walk-fight-${id}`, class: `g-idea g-yesno${now === id ? ' is-on' : ''}`, 'aria-pressed': now === id ? 'true' : 'false', on: { click: () => actions.walkFight(id) } }, h('b', { class: 'g-idea-title' }, label), h('span', { class: 'g-idea-text' }, line));
    return {
      title: 'Are there enemies to fight?',
      nodes: [h('div', { class: 'g-idea-grid is-two', role: 'group', 'aria-label': 'Are there enemies to fight?' }, card('yes', 'Yes', 'Something on the levels is out to stop you.'), card('no', 'No', 'Nobody to fight.'))],
      next: now === 'no' ? null : 'Next'
    };
  },
  mobs: mobsPage,
  'mobs-sketch': mobSketchPage
};

/* ------------------------------- the character and the enemy ------------------------------- */

const ROLE = {
  hero: { title: 'What does your character look like?', noun: 'your character', holder: 'For example: a tired space miner in a patched orange suit, with a lamp and a big wrench.' },
  enemy: { title: 'What does the boss look like?', noun: 'the boss', holder: 'For example: a rusty wind-up soldier, twice your size, with one glowing eye.' },
  rival: { title: 'What does the main rival look like?', noun: 'the rival', holder: 'For example: a smug badger in a gold racing suit, with a scarf that never sits still.' },
  other: { title: 'Who will players see the most?', noun: 'this character', holder: 'For example: an old lighthouse keeper with a white beard and a yellow coat.' }
};
const roleOf = ({ data, state }, who) => (who === 'hero' ? { role: 'hero', instead: false } : foeOf(archOf(data), state.design) || { role: 'enemy', instead: false });

/** What is milder than their words for the rating chosen, in one line, with one click to raise the rating. `drawn` is a page of sketches. */
function tonedLine({ state, actions }, x, who, drawn = false) {
  const t = cleanToned(x && x.toned);
  const softer = t.filter((k) => k !== 'symbols');
  const now = ratingOf(ageShown(state));
  const to = softer.length && now ? RATINGS.find((r) => r.age === roomierAge(softer, now.age)) : null;
  return !t.length ? null : h('p', { class: 'g-meta-line g-toned', role: 'status' }, t.includes('symbols') ? `${TONED.symbols} ` : null,
    softer.length ? `Milder for ${now.label}: ${softer.map((k) => TONED[k]).join(', ')}. ` : null,
    to ? link(drawn ? `Raise it to ${to.label} and draw again` : `Raise it to ${to.label}`, () => actions.walkRaiseAge(to.id, who, drawn), 'walk-raise-age') : null);
}
/** A real war or a real hate group: one quiet line, with the link. It never stops anything. */
const rulesLine = (state) => (realHistory(state.design) ? h('p', { class: 'g-meta-line g-epic-rules' }, `${RULES_LINE} `, h('a', { href: RULES_LINK, target: '_blank', rel: 'noopener' }, 'Read Epic\'s rules')) : null);

/** The words, with four ideas under them. A click puts an idea's words in the box; one more click brings their own back. */
function personPage(ctx, who) {
  const { state, actions } = ctx;
  if (who === 'foe') actions.walkFoeStart();
  const { role, instead } = roleOf(ctx, who);
  const text = ROLE[role];
  const at = CAST[who];
  const w = walkOf(state);
  const box = h('textarea', { id: `walk-${who}`, class: 'g-textarea g-describe-box', rows: '4', maxlength: String(MAX_HERO), 'aria-labelledby': 'screen-title', placeholder: text.holder, on: { input: () => { actions.walkPerson(who, box.value); redrawIdeas(); actions.walkIdeasSoon(who); } } });
  box.value = w[at.words] || '';
  const fill = () => { box.value = walkOf(state)[at.words] || ''; redrawIdeas(); };
  let ideasBox = null;
  const ideasNode = () => {
    const ideas = walkOf(state)[at.ideas] || {};
    const list = ideas.list || [];
    const now = String(walkOf(state)[at.words] || '');
    const busy = actions.walkThinking(who);
    const exact = list.find((x) => x.text === now);
    const from = exact || fromIdea(now, ideas);
    const why = !busy && ideas.why ? NO_IDEAS[ideas.why] || NO_IDEAS.failed : null;
    const card = (x, i) => h('button', { type: 'button', id: `walk-idea-${i}`, class: `g-idea${x === from ? ' is-on' : ''}`, 'aria-pressed': x === from ? 'true' : 'false', on: { click: () => { actions.walkIdeaPick(who, i); fill(); const b = document.getElementById(`walk-idea-${i}`); if (b) b.focus({ preventScroll: true }); } } },
      h('b', { class: 'g-idea-title' }, x.title), h('span', { class: 'g-idea-text' }, x.text));
    const wait = () => h('div', { class: 'g-idea is-waiting', 'aria-hidden': 'true' }, h('i', {}), h('i', {}), h('i', {}));
    return h('section', { class: `g-ideas${busy ? ' is-busy' : ''}`, 'aria-label': 'Ideas' },
      h('p', { class: 'g-meta-line g-ideas-head', role: 'status' }, busy ? 'Thinking of four ideas...' : why ? why.text : list.length ? 'Or start from an idea:' : ' ',
        why && why.again ? ' ' : null, why && why.again ? link('Try again', () => actions.walkIdeas(who), 'walk-ideas-again') : null),
      (list.length && !why) || busy ? h('div', { class: 'g-idea-grid' }, ...(list.length ? list.map(card) : [wait(), wait(), wait(), wait()])) : null,
      h('p', { class: 'g-meta-line g-place-more' },
        from && String(ideas.own || '').trim() ? link('Use my own words again', () => { actions.walkIdeaBack(who); fill(); }, 'walk-idea-own') : null,
        list.length && !busy && !why ? link('Four more', () => actions.walkIdeas(who, { more: true }), 'walk-ideas-more') : null,
        ideas.original && list.length && !why ? h('span', {}, 'These are originals in that role, not the one you named.') : null),
      list.length && !why ? tonedLine(ctx, ideas, who) : null);
  };
  function redrawIdeas() {
    const next = ideasNode();
    if (ideasBox.parentNode) ideasBox.replaceWith(next);
    ideasBox = next;
  }
  ideasBox = ideasNode();
  ctx.onIdeas = (x) => {
    if (x !== who) return;
    const now = walkOf(state)[at.words] || '';
    if (box.value !== now) box.value = now;
    redrawIdeas();
  };
  actions.walkIdeasSoon(who, 0);
  return {
    title: text.title,
    help: instead && role !== 'enemy' ? 'Players look through their own eyes, so this is who they see.' : null,
    nodes: [box, ideasBox],
    ...(who === 'foe' && (!instead || role === 'enemy') ? { skip: () => actions.walkFoeSkip(), skipLabel: role === 'rival' ? 'Skip the rival' : 'Skip the boss' } : {}),
    next: state.sketches && state.sketches.on ? 'Next' : null
  };
}

/* ------------------------------- the everyday enemies ------------------------------- */

/** The ordinary ones on the levels: their own words, four ideas to click, up to three in all. A boss is one small link. */
function mobsPage(ctx) {
  const { state, actions } = ctx;
  actions.walkMobsStart();
  const w = walkOf(state);
  const box = h('textarea', { id: 'walk-mobs', class: 'g-textarea g-describe-box', rows: '2', maxlength: String(MAX_HERO), 'aria-labelledby': 'screen-title', placeholder: 'For example: small rusty patrol robots that roll in groups', on: { input: () => { actions.walkPerson('mobs', box.value); redrawIdeas(); actions.walkIdeasSoon('mobs'); } } });
  box.value = w.mobOwn || '';
  let ideasBox = null;
  const ideasNode = () => {
    const now = walkOf(state);
    const ideas = now.mobIdeas || {};
    const list = ideas.list || [];
    const picks = now.mobs || [];
    const chosen = mobTypes(now);
    const full = chosen.length >= MAX_MOBS;
    const busy = actions.walkThinking('mobs');
    const why = !busy && ideas.why ? NO_IDEAS[ideas.why] || NO_IDEAS.failed : null;
    /* A pick stays on show when the ideas around it change. */
    const all = [...picks.filter((p) => !list.some((x) => x.text === p.text)), ...list];
    const card = (x, i) => {
      const on = picks.some((p) => p.text === x.text);
      return h('button', { type: 'button', id: `walk-idea-${i}`, class: `g-idea g-mob${on ? ' is-on' : ''}`, 'aria-pressed': on ? 'true' : 'false', ...(full && !on ? { disabled: true } : {}), on: { click: () => { actions.walkMobPick(x); redrawIdeas(); const b = [...document.querySelectorAll('.g-mob')].find((e) => e.dataset.text === x.title); if (b) b.focus({ preventScroll: true }); } }, 'data-text': x.title },
        h('b', { class: 'g-idea-title' }, x.title), h('span', { class: 'g-idea-text' }, x.text), x.does ? h('span', { class: 'g-idea-does' }, x.does) : null, on ? h('span', { class: 'g-walk-tick', 'aria-hidden': 'true' }, '✓') : null);
    };
    const wait = () => h('div', { class: 'g-idea is-waiting', 'aria-hidden': 'true' }, h('i', {}), h('i', {}), h('i', {}));
    const count = chosen.length ? `${chosen.length} of ${MAX_MOBS} chosen${chosen[0].own && picks.length ? ', with your own' : ''}.` : '';
    return h('section', { class: `g-ideas${busy ? ' is-busy' : ''}`, 'aria-label': 'Ideas' },
      h('p', { class: 'g-meta-line g-ideas-head', role: 'status' }, busy ? 'Thinking of four enemies...' : why ? why.text : list.length ? `Or pick up to three. ${count}` : ' ',
        why && why.again ? ' ' : null, why && why.again ? link('Try again', () => actions.walkIdeas('mobs'), 'walk-ideas-again') : null),
      (all.length && !why) || picks.length || busy ? h('div', { class: 'g-idea-grid' }, ...(all.length ? all.map(card) : [wait(), wait(), wait(), wait()])) : null,
      h('p', { class: 'g-meta-line g-place-more' }, list.length && !busy && !why ? link('Four more', () => actions.walkIdeas('mobs', { more: true }), 'walk-ideas-more') : null,
        hasBoss(now) ? h('span', {}, 'A boss comes after these. ', link('No boss', () => actions.walkBoss(false), 'walk-boss-off')) : link('Add a boss', () => actions.walkBoss(true), 'walk-boss'),
        ideas.original && list.length && !why ? h('span', {}, 'These are originals, not the ones you named.') : null),
      list.length && !why ? tonedLine(ctx, ideas, 'mobs') : null, rulesLine(state));
  };
  function redrawIdeas() {
    const next = ideasNode();
    if (ideasBox.parentNode) ideasBox.replaceWith(next);
    ideasBox = next;
  }
  ideasBox = ideasNode();
  ctx.onIdeas = (x) => { if (x === 'mobs') redrawIdeas(); };
  actions.walkIdeasSoon('mobs', 0);
  return {
    title: 'What do you fight?',
    help: 'The ordinary enemies you meet on every level.',
    nodes: [box, ideasBox],
    skip: () => actions.walkMobsSkip(), skipLabel: 'Skip the enemies',
    next: (state.sketches && state.sketches.on) || hasBoss(w) ? 'Next' : null
  };
}

/** One sheet of the whole side. Up to three are kept, each with what it does. */
function mobSketchPage(ctx) {
  const { state, actions } = ctx;
  const w = walkOf(state);
  const s = w.mobSketch || {};
  const n = NUMBER[(state.sketches || {}).count] || 'six';
  const names = mobTypes(w).map((x) => x.title || x.text).join(', ');
  const quote = h('p', { class: 'g-review-desc' }, h('span', {}, names), ' ', link('Change them', () => actions.walkGo('mobs'), 'walk-hero-edit'));
  if (actions.walkSketching('mobs')) {
    return {
      title: 'Sketching the enemies...',
      nodes: [quote, h('div', { class: 'g-matching' }, h('span', { class: 'g-spinner g-spinner-big', 'aria-hidden': 'true' }), h('p', { role: 'status' }, 'About 15 seconds.'))],
      next: 'Skip'
    };
  }
  const pics = s.pics || [];
  const kept = s.kept || [];
  const can = Boolean(state.sketches && state.sketches.on);
  const again = (label) => (can ? link(label, () => actions.walkSketch({ more: pics.length > 0, who: 'mobs' }), 'walk-sketch-more') : null);
  const why = s.why ? WHY_NOT[s.why] || WHY_NOT.failed : null;
  const changed = mobsChanged(w);
  const full = kept.length >= MAX_MOBS;
  const card = (src, i) => {
    const x = (s.info || [])[i] || {};
    const on = kept.some((k) => k.src === src);
    const job = jobOf(x.job);
    return h('button', { type: 'button', id: `walk-sketch-${i}`, class: `g-walk-look g-walk-sketch${on ? ' is-on' : ''}`, 'aria-pressed': on ? 'true' : 'false', 'aria-label': `Sketch ${i + 1}: ${x.name || ''}. ${x.does || ''}`, ...(full && !on ? { disabled: true } : {}), on: { click: () => actions.walkSketchPick(i, 'mobs') } },
      h('img', { src, alt: '' }), h('span', { class: 'g-walk-look-name' }, x.name || (s.names || [])[i] || '', job ? h('span', { class: 'g-walk-job' }, job.label) : null), on ? h('span', { class: 'g-walk-tick', 'aria-hidden': 'true' }, '✓') : null);
  };
  const older = kept.filter((k) => !pics.includes(k.src));
  return {
    title: pics.length ? 'Which ones do you want?' : 'Sketch the enemies',
    help: pics.length ? 'Keep up to three for your design document. They are quick AI sketches, not final art.' : null,
    nodes: [
      quote,
      why ? h('p', { class: 'g-notice g-notice-warn g-ai-line', role: 'status' }, why.text, ' ', why.again && can ? again('Try again') : null) : null,
      changed && !why ? h('p', { class: 'g-notice g-ai-line' }, 'You changed the enemies since these were drawn. ', again(`Draw ${n} new ones`)) : null,
      pics.length ? h('div', { class: 'g-walk-looks g-walk-sketches', role: 'group', 'aria-label': 'Sketches' }, ...pics.map(card)) : null,
      older.length ? h('div', { class: 'g-walk-kept' }, ...older.map((k) => h('button', { type: 'button', class: 'g-link-button g-walk-keptpic', 'aria-label': `Let ${k.name} go`, on: { click: () => actions.walkMobLetGo(k.src) } }, h('img', { src: k.src, alt: k.name }))), h('span', {}, 'Kept from before. Click one to let it go.')) : null,
      pics.length && !why ? tonedLine(ctx, s, 'mobs', true) : null,
      pics.length && !changed && !why ? h('p', { class: 'g-meta-line' }, again(`Try ${n} more`)) : null,
      !pics.length && !why ? h('p', {}, button({ label: `Draw ${n} sketches`, onClick: () => actions.walkSketch({ who: 'mobs' }) })) : null
    ],
    next: kept.length ? (hasBoss(w) ? 'Next' : null) : 'Skip'
  };
}

function sketchPage(ctx, who) {
  const { state, actions } = ctx;
  const at = CAST[who];
  const text = ROLE[roleOf(ctx, who).role];
  const s = walkOf(state)[at.sketch] || {};
  const words = String(walkOf(state)[at.words] || '').trim();
  const n = NUMBER[(state.sketches || {}).count] || 'six';
  const quote = h('p', { class: 'g-review-desc' }, h('q', {}, words), ' ', link('Edit my words', () => actions.walkGo(at.page), 'walk-hero-edit'));
  if (actions.walkSketching(who)) {
    return {
      title: `Sketching ${text.noun}...`,
      nodes: [quote, h('div', { class: 'g-matching' }, h('span', { class: 'g-spinner g-spinner-big', 'aria-hidden': 'true' }), h('p', { role: 'status' }, 'About 15 seconds.'))],
      next: 'Skip'
    };
  }
  const pics = s.pics || [];
  const names = s.names || [];
  const can = Boolean(state.sketches && state.sketches.on);
  const again = (label) => (can ? link(label, () => actions.walkSketch({ more: pics.length > 0, who }), 'walk-sketch-more') : null);
  const changed = pics.length > 0 && s.words !== words;
  const why = s.why ? WHY_NOT[s.why] || WHY_NOT.failed : null;
  const card = (src, i) => {
    const on = src === s.pick;
    return h('button', { type: 'button', id: `walk-sketch-${i}`, class: `g-walk-look g-walk-sketch${on ? ' is-on' : ''}`, 'aria-pressed': on ? 'true' : 'false', 'aria-label': `Sketch ${i + 1}${names[i] ? `: ${names[i]}` : ''}`, on: { click: () => actions.walkSketchPick(i, who) } },
      h('img', { src, alt: '' }), names[i] ? h('span', { class: 'g-walk-look-name' }, names[i]) : null, on ? h('span', { class: 'g-walk-tick', 'aria-hidden': 'true' }, '✓') : null);
  };
  const kept = s.pick && !pics.includes(s.pick);
  return {
    title: pics.length ? 'Which one is closest?' : `Sketch ${text.noun}`,
    help: pics.length ? 'Pick one for your design document. They are quick AI sketches, not final art.' : null,
    nodes: [
      quote,
      why ? h('p', { class: 'g-notice g-notice-warn g-ai-line', role: 'status' }, why.text, ' ', why.again && can ? again('Try again') : null) : null,
      changed && !why ? h('p', { class: 'g-notice g-ai-line' }, 'You changed the words since these were drawn. ', again(`Draw ${n} new ones`)) : null,
      s.original && pics.length ? h('p', { class: 'g-meta-line' }, 'These are an original character in that role, not the one you named.') : null,
      pics.length ? h('div', { class: 'g-walk-looks g-walk-sketches', role: 'group', 'aria-label': 'Sketches' }, ...pics.map(card)) : null,
      kept ? h('div', { class: 'g-walk-kept' }, h('img', { src: s.pick, alt: 'The sketch you picked before' }), h('span', {}, 'Your pick so far. Choose a new one to replace it.')) : null,
      pics.length && !why ? tonedLine(ctx, s, who, true) : null,
      pics.length && !changed && !why ? h('p', { class: 'g-meta-line' }, again(`Try ${n} more`)) : null,
      !pics.length && !why ? h('p', {}, button({ label: `Draw ${n} sketches`, onClick: () => actions.walkSketch({ who }) })) : null
    ],
    next: s.pick ? null : 'Skip'
  };
}

/** Why there are no ideas, in one plain line each. */
const NO_IDEAS = {
  off: { text: 'The AI is switched off, so there are no ideas to click. Your own words are all we need.' },
  person: { text: 'No ideas for real people. The one exception is a villain or enemy who died at least 50 years ago.' },
  unsure: { text: 'We can\'t tell whether that person died at least 50 years ago, so we leave them out.' },
  unsafe: { text: 'We can\'t suggest ideas for that. Change the words.' },
  busy: { text: 'A lot of ideas at once. Wait a minute.', again: true },
  unlike: { text: 'The ideas that came back weren\'t what you wrote, so we left them out.', again: true },
  failed: { text: 'The AI didn\'t answer.', again: true }
};
/** Under the boxes the page stays quiet: they work without suggestions. Only what a second try may fix is said. */
const NO_SCENE = { busy: 'A lot of ideas at once. Wait a minute.', failed: 'No ideas came back.' };
const NUMBER = { 3: 'three', 4: 'four', 5: 'five', 6: 'six', 8: 'eight' };
/** Why there are no sketches, in one plain line each. */
const WHY_NOT = {
  off: { text: 'Sketches are switched off at the moment. Your words still go in the document.' },
  person: { text: 'We don\'t draw real people, except a villain or enemy who died at least 50 years ago. Describe someone made up, or go on without a sketch.' },
  unsure: { text: 'We can\'t tell whether that person died at least 50 years ago, so we don\'t draw them. Your words stay.' },
  face: { text: 'The picture service wouldn\'t draw that real person. Your words still go in the document.' },
  unsafe: { text: 'We can\'t draw that. Change the words, or go on without a sketch.' },
  daily: { text: 'Forge has drawn all its sketches for today. Try tomorrow, or go on without one.' },
  visitor: { text: 'You have had all your sketches for today. Try tomorrow, or go on without one.' },
  empty: { text: 'Say a little more about them first.' },
  symbols: { text: 'The drawings came out with badges or symbols on them, so we don\'t show them.', again: true },
  grid: { text: 'The sketches didn\'t come out right, even on a second try.', again: true },
  busy: { text: 'A lot of sketches at once. Wait a minute.', again: true },
  failed: { text: 'The AI didn\'t answer, so there are no sketches.', again: true }
};
