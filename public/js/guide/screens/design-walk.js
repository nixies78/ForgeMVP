/**
 * Screens - the design walk (2026-12-27): age rating, feeling, world, what the AI made of it, colours, character, enemies. One thing to a page, few words. What each page
 * means and keeps is in ../walk.js; this file only draws it.
 */

import { h, frag, svg } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { ageSlider } from '../render/age-slider.js';
import { lookIcon, worldIcon, toneFamilyIcon, toneIcon } from '../choice-icon.js';
import { isRealBrand, offeredIds } from '../../design-record.js';
import { MAX_TEXT } from '../../look-direction.js';
import { recordFromState } from '../state.js';
import { MAX_THEMES, themeGroupsFor, themeList, worldOf } from '../../world-lists.js';
import { OPEN_SETTING, OWN_SETTING } from '../../gdd-library.js';
import { lookList } from '../../design-looks.js';
import { MAX_CAST, MAX_PLAY, MAX_WHERE } from '../../world-words.js';
import { archOf } from '../../route/v2-route.js';
import { doesOf, jobOf } from '../../enemy-jobs.js';
import { RATINGS, ratingOf } from '../../age-rating.js';
import { RULES_LINE, RULES_LINK, TONED, cleanToned, roomierAge } from '../../real-history.js';
import { MAX_TITLES, SCENE_BOXES, SCENE_FIELD, SCENE_TITLE, ideaParts, isPicked, moreWords, ownLook, pickedIn, romanceIn, sceneExample, sceneOf, titleRows, titleTyped, titlesIn } from '../scene.js';
import { createPeek, searchUrl } from '../title-peek.js';
import { GENDERS, PLAY_ASKS, asksGender, genderFrom, heroOf, isGroup } from '../../who-plays.js';
import { briefOf, briefTitles, unknownLooks } from '../../look-brief.js';
import { MAX_ART, artIsOlder, artLines, artRows, canGoBack } from '../../art-style.js';
import { nameSaid } from '../../doc-front.js';
import { MAX_IDEA_OWN, answerText } from '../../idea-how.js';
import { artGroupPage, artStylePage } from './looks.js';
import { colourPage, logoPage, menusPage } from './walk-look.js';
import { titlePage } from './walk-title.js';
import { FOES, FOE_DIR, GROUPS } from '../../look/foes.js';
import { I } from '../../look/icons.js';
import { node } from '../../look/draw.js';
import { nameParts } from './name.js';
import { CAST, MAX_HERO, MAX_MOBS, ageShown, battlesIn, foeOf, fromIdea, hasBoss, hasHero, MAX_PEOPLE, castChanged, crowdChanged, crowdOf, meets, mobFits, mobTypes, needsReading, peopleTypes, typesOf, placeChoices, realHistory, walkMain, walkOf, walkReady, walkStepOf, walkSteps, placeSaid, worldAnswers, suggestedAge, hintsKey, suggestedTones } from '../walk.js';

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
  /* Under the heading: below the page it was behind the bar with the buttons. */
  const offer = actions.walkFoesOffer() ? h('p', { class: 'g-meta-line', id: 'walk-foes-offer' }, 'It looks like nobody fights the player here, so we skip that page. ', link('Is somebody against them? Add them', () => actions.walkFoesAdd(), 'walk-foes-add')) : null;
  return frag(
    /* `plain`: the age and the feeling, a page each in the look they had before, as asked. */
    ...(page.plain ? [eyebrow(`Your design · step ${at + 1}`), pageTitle(page.title, { className: 'is-oneline' }), page.help ? lead(page.help) : null, ...page.nodes] : [h('div', { class: `dl ${page.cls || 'px'}` },
      h('header', { class: 'ph' }, pageTitle(page.title, { className: 'is-oneline' }), page.help ? lead(page.help) : null, eyebrow(last ? 'Last step' : `Step ${at + 1} of ${steps.length}`)),
      offer, ...page.nodes)]),
    page.plain ? offer : null,
    buttonRow([
      h('div', { class: 'g-btnrow-inner' }, button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        page.skipLabel ? button({ label: page.skipLabel, variant: 'quiet', onClick: page.skip }) : null),
      h('div', { class: 'g-btnrow-inner' },
        ready && page.tip ? h('span', { class: 'g-meta-line g-walk-need' }, page.tip) : null,
        ready ? null : h('span', { class: 'g-meta-line g-walk-need' }, page.need || 'Pick one to go on'),
        page.skip && !page.skipLabel ? button({ label: 'Skip this question', variant: 'quiet', onClick: page.skip }) : null,
        button({ label: editing && !page.next ? 'Done' : page.next || (last && !(step === 'logo' && actions.walkHowAsking()) ? 'Make my design document' : 'Next'), variant: 'primary', iconName: 'arrow', disabled: !ready, onClick: () => actions.walkNext() }))
    ], { between: true, sticky: true })
  );
}

const lookPic = (field, id) => (field === 'light' ? lookIcon('l', id) : field === 'finish' ? lookIcon('f', id) : field === 'characters' ? lookIcon('c', id) : null);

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
  /* What it says now, to put right: the reader's words for the place ("a sinking research ship") stood on the page before, and only the kind of
     place could be changed (2026-12-30). */
  const now = d.worldSetting && w.settings[d.worldSetting] ? placeSaid(lib, state) : null;
  const words = now === null ? null : h('input', { id: 'walk-place-words', class: 'g-input', type: 'text', maxlength: '80', value: now, placeholder: w.settings[d.worldSetting].label, autocomplete: 'off', on: { input: () => actions.walkPlaceWords(words.value) } });
  return [
    words ? h('div', { class: 'g-field g-place-words' }, h('label', { class: 'g-field-label', for: 'walk-place-words' }, 'The place, in words. Change it if it is wrong'), words) : null,
    words ? h('p', { class: 'g-meta-line' }, 'And the kind of place nearest to it:') : null,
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

/** One look answer: the light, the fog, the finish or the kind of characters. A click picks it and goes back. */
function lookPicker({ state, actions, lib }, field, title) {
  const now = recordFromState(state)[field];
  const items = lookList(lib, field).filter((x) => x.id !== 'own');
  return { title, nodes: [pickGrid(title, items.map((x) => pickCard(field, x, x.id === now, false, () => actions.walkLookPick(field, x.id), lookPic(field, x.id) || h('span', {}))))] };
}

/** What a title is, as a small picture: a pad, a clapperboard, a screen, a book. Never the title's own logo. */
const KIND_NAME = { game: 'game', film: 'film', tv: 'TV series', book: 'book' };
const KIND_ICON = {
  game: ['M7 8h10a5 5 0 0 1 4.9 6l-.5 2.3a2.6 2.6 0 0 1-4.5 1.1L15 15H9l-1.9 2.4a2.6 2.6 0 0 1-4.5-1.1L2.1 14A5 5 0 0 1 7 8Z', 'M8 10.2v3M6.5 11.7h3M16 10.8h.01M17.6 12.6h.01'],
  film: ['M3 10h18v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z', 'M3 10l-.6-3.2L20 3.6l.6 3.1L3 10M7.6 5.9l2.2 2.9M13 4.9l2.2 2.9'],
  tv: ['M4 7h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z', 'M8.5 3 12 7l3.5-4M9 21.5h6'],
  book: ['M12 6.5C10 5 7 4.5 3.5 4.7v13.6C7 18 10 18.5 12 20c2-1.5 5-2 8.5-1.7V4.7C17 4.5 14 5 12 6.5Z', 'M12 6.5V20']
};
/** The two small buttons at the right of a title. */
const SIDE_ICON = { find: ['M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Z', 'M15.4 15.4 20.5 20.5'], eye: ['M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z', 'M3.5 16.5 9 11.5l4 3.5 2.6-2.3 5 4M15.6 9h.01'] };
const sideIcon = (k) => svg('svg', { viewBox: '0 0 24 24', width: 15, height: 15, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, ...SIDE_ICON[k].map((d) => svg('path', { d })));
const kindIcon = (k) => svg('svg', { class: 'g-likeness-kind', viewBox: '0 0 24 24', width: 17, height: 17, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, ...KIND_ICON[k].map((d) => svg('path', { d })));

const PAGES = {
  /* Always asked, even when Forge has a good idea of it: who can play is a business decision. The rating slider of 10 December, with
     nothing chosen until the creator does (2026-12-28). */
  age({ state, actions }) {
    return {
      plain: true,
      ...ageSlider({ value: ageShown(state), suggested: suggestedAge(state.design), onPick: (id) => actions.walkAge(id) }),
      ready: true
    };
  },

  feel({ data, state, actions, lib }) {
    const w = walkOf(state);
    const choices = offeredIds(lib, { devMode: state.devMode, dataset: data }).toneChoices;
    if (!w.hints || w.hintsKey !== hintsKey(state)) { w.hints = suggestedTones(lib, state, choices); w.hintsKey = hintsKey(state); }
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
      plain: true,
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

  /* The look, one page each: what they show and keep is in ../look-walk.js. */
  colour: colourPage,
  menus: menusPage,
  /* A page each, so there is time for both. Empty is an answer too: the document has a small box for the name. A real brand has its own logo. */
  logo: logoPage,
  name(ctx) {
    const { state, actions } = ctx;
    if (!isRealBrand(state.brandKey)) return titlePage(ctx);
    const d = state.design;
    if (!d.nameAsked && !d.nameLooked) { d.nameLooked = true; if (!state.gameName) state.gameName = nameSaid(d.desc, d.playsLike).slice(0, 60); }
    return { title: 'Name your game', help: 'Write your own or start from an idea. Leave it empty to name it later.', nodes: nameParts(ctx, { submit: () => actions.walkNext(), empty: () => {} }).nodes, ready: true };
  },

  /* The world in three short boxes, for the AI to read (2026-12-28, Edward: "have AI fill this out ... without asking them a whole bunch of
     questions", then "we need to specifically ask them who they play as"). Under each, four suggestions made from what they already told us
     (2026-12-29), and two rows of titles for the look. They stay as they are until "Four more" is pressed. The page can be used at once: the suggestions come when they come, and without the AI there are only the boxes. */
  world(ctx) {
    const { state, actions, lib } = ctx;
    const d = state.design;
    const w = walkOf(state);
    const EARLIER = 'From what you wrote earlier';
    /* Who they play was answered on "Here's your game": it decides what this box asks, and whether it is here at all. */
    const hero = heroOf(d);
    const nobody = hero === 'none';
    const boxes = {};
    if (ctx.titlePeek) ctx.titlePeek.close();
    const peek = ctx.titlePeek = createPeek({ h });
    const said = (id) => (id === 'look' ? ownLook(d) : d[SCENE_FIELD[id]] || '');
    /* Only asked when it matters: never forced, and shown already when their words say it. */
    const genders = h('span', { class: 'g-scene-gender', role: 'group', 'aria-label': 'Male or female' });
    function drawGender() {
      const got = genderFrom(d);
      const now = got && got.value;
      genders.hidden = !asksGender(d);
      const back = document.activeElement && genders.contains(document.activeElement) ? document.activeElement.id : null;
      genders.replaceChildren(...GENDERS.map(([id, label]) => h('button', { type: 'button', id: `walk-gender-${id}`, class: `g-scene-pill${now === id ? ' is-on' : ''}`, 'aria-pressed': now === id ? 'true' : 'false', on: { click: () => { actions.walkGender(id); drawGender(); } } }, label)), ...(got && got.from === 'guess' ? [h('span', { class: 'g-meta-line g-scene-guess' }, 'Our guess')] : []));
      if (back) document.getElementById(back)?.focus({ preventScroll: true });
    }
    const field = (id, label, note, max, onInput) => {
      const box = h('textarea', { id: `walk-${id}`, class: 'g-textarea g-describe-box', rows: '1', maxlength: String(max), placeholder: sceneExample(d, id), 'aria-describedby': `walk-${id}-note`, on: { input: () => { onInput(box.value); drawRow(id); if (id === 'play') drawGender(); actions.walkSceneSoon(); } } });
      box.value = said(id);
      /* The titles they clicked sit in the box as tags, before the typing space (2026-12-29, the owner: "add a kind of blue one into the chat box"). */
      const tags = id === 'look' ? h('span', { class: 'g-tags', role: 'group', 'aria-label': 'Titles in your answer' }) : null;
      const holder = tags ? h('div', { class: 'g-tagbox', on: { mousedown: (e) => { if (e.target === holder || e.target === tags) { e.preventDefault(); box.focus(); } } } }, tags, box) : box;
      if (tags) box.addEventListener('keydown', tagKeys);
      const aside = h('span', { class: 'g-meta-line g-twobox-aside', id: `walk-${id}-note` });
      const more = h('span', { class: 'g-meta-line g-scene-more' });
      const row = h('div', { class: id === 'look' ? 'g-scene-titles' : 'g-scene-row', id: `walk-${id}-ideas`, role: 'group', 'aria-label': `Suggestions: ${label}` });
      /* What is being waited for, or what went wrong, where the ideas will be. The words for a screen reader are in a line of their own that is always there. */
      const wait = h('div', { class: 'g-scene-wait', 'aria-hidden': 'true' });
      const tell = h('span', { class: 'g-sr-only', role: 'status', id: `walk-${id}-tell` });
      const place = h('div', { class: `g-scene-place${id === 'look' ? ' is-titles' : ''}` }, row, wait);
      boxes[id] = { box, aside, more, row, note, tags, wait, tell, place };
      return h('div', { class: 'g-twobox-field' }, h('div', { class: 'g-scene-head' }, h('label', { class: 'g-twobox-label', for: `walk-${id}` }, label), id === 'play' ? genders : null, aside, more), holder, place, tell);
    };
    /** Said to a screen reader once, not at every redraw. */
    const announce = (at, words) => { if (at.told !== words) { at.told = words; at.tell.textContent = words; } };
    /** The spinner and its words over the row. After eight seconds they say there is no need to wait. */
    function drawWait(id, busy) {
      const at = boxes[id];
      clearTimeout(at.later);
      at.place.classList.toggle('is-busy', busy);
      if (!busy) { if (at.wait.firstChild) at.wait.replaceChildren(); return; }
      const left = SLOW_MS - (Date.now() - actions.walkSceneSince(id));
      const words = left > 0 ? THINKING[id === 'play' && isGroup(hero) ? 'group' : id] : STILL;
      if (at.wait.textContent !== words) at.wait.replaceChildren(h('span', { class: 'g-scene-thinking' }, h('span', { class: 'g-spinner' }), h('span', {}, words)));
      announce(at, words);
      if (left > 0) at.later = setTimeout(() => { if (at.place.isConnected && actions.walkSceneBusy(id)) drawWait(id, true); }, left + 30);
    }
    function drawTags() {
      const at = boxes.look;
      const now = titlesIn(d);
      const key = JSON.stringify(now);
      at.box.placeholder = now.length ? 'Add more, or your own words' : sceneExample(d, 'look');
      if (at.tagged === key) return;
      at.tagged = key;
      at.tags.hidden = !now.length;
      at.tags.replaceChildren(...now.map((x) => h('span', { class: 'g-tag' }, kindIcon(x.k), h('span', {}, x.t), h('button', { type: 'button', class: 'g-tag-x', 'aria-label': `Remove ${x.t}, ${KIND_NAME[x.k]}`, on: { click: () => { dropTitle(x); at.box.focus(); } } }, '\u00d7'))));
    }
    function dropTitle(x) { actions.walkTitle(x); drawRow('look'); announce(boxes.look, `${x.t} removed`); }
    function addTitle(x) { actions.walkTitle(x); drawRow('look'); announce(boxes.look, isPicked(d, x) ? `${x.t}, ${KIND_NAME[x.k]}, added` : `${x.t} removed`); }
    /* Backspace in an empty typing space takes the last tag. Enter or a comma after a title that is on show makes it a tag; any other words stay words. */
    function tagKeys(e) {
      const { box } = boxes.look;
      if (e.isComposing) return;
      if (e.key === 'Backspace' && !box.value) { const x = titlesIn(d).slice(-1)[0]; if (x) { e.preventDefault(); dropTitle(x); } return; }
      if ((e.key !== 'Enter' && e.key !== ',') || e.shiftKey || box.selectionStart !== box.value.length) return;
      const hit = titleTyped(d, box.value, e.key === 'Enter');
      if (!hit) return;
      e.preventDefault();
      actions.walkLook(hit.rest);
      box.value = hit.rest;
      addTitle(hit.title);
    }
    function drawRow(id) {
      const at = boxes[id];
      if (!at) return;
      const now = sceneOf(d)[id] || {};
      const rows = id === 'look' ? titleRows(d) : null;
      const list = rows ? rows.flat() : now.list || [];
      const busy = actions.walkSceneBusy(id);
      const picked = pickedIn(d, id);
      const text = said(id);
      if (at.box.value !== text) at.box.value = text;
      if (id === 'look') drawTags(); else at.box.placeholder = sceneExample(d, id);
      /* What the four are answers to: "What kind of hell is it?" */
      at.aside.textContent = at.note() || (id === 'where' && list.length && !busy && now.open) || '';
      /* A refusal is about all three boxes, so it is said once; asking again would not change it. */
      const refused = now.why === 'unsafe';
      const why = busy || !now.why ? null : refused ? (id === SCENE_BOXES.find((x) => (sceneOf(d)[x] || {}).why === 'unsafe') ? NO_IDEAS.unsafe.text : null) : NO_SCENE[now.why];
      at.more.replaceChildren(...[
        why && (list.length || refused) ? h('span', {}, `${why} `) : null,
        list.length && !busy ? link(moreWords(d, id), () => actions.walkScene([id], { more: true }), `walk-${id}-more`) : null,
      ].filter(Boolean));
      if (!busy) announce(at, why || (at.told === THINKING[id] || at.told === THINKING.group || at.told === STILL ? 'Ideas ready' : at.told || ''));
      const focus = document.activeElement && at.row.contains(document.activeElement) ? document.activeElement.id : null;
      at.row.classList.toggle('is-busy', busy);
      const failed = Boolean(why) && !refused && !list.length;
      at.row.hidden = !list.length && !busy && !failed;
      at.row.classList.toggle('is-failed', failed);
      drawWait(id, busy);
      if (failed) { at.row.replaceChildren(h('p', { class: 'g-scene-failed' }, `${why} `, link('Try again', () => actions.walkScene([id]), `walk-${id}-again`))); return; }
      if (rows) drawTitles(at.row, rows, busy);
      else at.row.replaceChildren(...(list.length
        ? list.map((x, i) => { const on = Boolean(picked && picked.idea === x); return h('button', { type: 'button', id: `walk-${id}-idea-${i}`, class: `g-scene-idea${on ? ' is-on' : ''}`, 'aria-pressed': on ? 'true' : 'false', on: { click: () => { actions.walkScenePick(id, x); drawRow(id); if (id === 'play') drawGender(); } } }, ...ideaWords(x)); })
        : busy ? [0, 1, 2, 3].map(() => h('span', { class: 'g-scene-idea is-waiting', 'aria-hidden': 'true' }, h('i', {}))) : []));
      if (focus) { const back = document.getElementById(focus); if (back) back.focus({ preventScroll: true }); }
    }
    /* Two rows, however wide the page: a title that does not fit on its row is left out, except where there is room below (a phone). */
    function drawTitles(at, rows, busy) {
      peek.close();
      const full = titlesIn(d).length >= MAX_TITLES;
      const line = (list, name, r) => h('div', { class: 'g-likeness-row', role: 'group', 'aria-label': name }, ...(list.length ? list.map((x, i) => {
        const on = isPicked(d, x);
        const pics = Boolean(state.titlePictures && state.titlePictures.on);
        const chip = h('button', { type: 'button', id: `walk-title-${r}-${i}`, class: 'g-likeness-pick', ...(pics ? {} : { title: `${x.t} (${KIND_NAME[x.k]})` }), 'aria-pressed': on ? 'true' : 'false', disabled: full && !on, on: { click: () => addTitle(x) } }, kindIcon(x.k), h('span', {}, x.t), h('span', { class: 'g-sr-only' }, `, ${KIND_NAME[x.k]}${x.by ? `, pictures by ${x.by}` : ''}`));
        /* A mouse points and a keyboard stops at a title; a finger has a button for it. */
        const eye = pics ? h('button', { type: 'button', id: `walk-title-eye-${r}-${i}`, class: 'g-likeness-side is-eye', 'aria-label': `Show a picture of ${x.t}`, on: { click: () => (peek.isOpen(chip) ? peek.close() : peek.open(chip, x, { wait: 0 })) } }, sideIcon('eye')) : null;
        const find = h('a', { id: `walk-title-find-${r}-${i}`, class: 'g-likeness-side', href: searchUrl(x), target: '_blank', rel: 'noopener noreferrer', title: 'Search for images', 'aria-label': `Search for images of ${x.t}, opens in a new tab` }, sideIcon('find'));
        const whole = h('span', { class: `g-likeness${on ? ' is-on' : ''}${full && !on ? ' is-full' : ''}` }, chip, eye, find);
        if (pics) {
          whole.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') peek.open(chip, x); });
          whole.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') peek.leave(); });
          chip.addEventListener('focus', () => { if (chip.matches(':focus-visible')) peek.open(chip, x, { wait: 600 }); });
          whole.addEventListener('focusout', (e) => { if (!whole.contains(e.relatedTarget) && !peek.has(e.relatedTarget)) peek.leave(); });
        }
        return whole;
      }) : busy ? [0, 1, 2, 3, 4, 5, 6].map(() => h('span', { class: 'g-likeness is-waiting', 'aria-hidden': 'true' }, h('i', {}))) : []));
      at.replaceChildren(line(rows[0], 'The closest', 0), line(rows[1], 'More stylised', 1));
      fitTitles();
    }
    function fitTitles() {
      if (!boxes.look) return;
      const wraps = window.innerWidth <= 700;
      for (const line of boxes.look.row.children) {
        const all = [...line.children];
        for (const x of all) x.hidden = false;
        if (!wraps) for (const x of all) if (x.offsetTop > all[0].offsetTop + 4) x.hidden = true;
      }
    }
    const nodes = [
      h('div', { class: 'g-twobox is-three is-scene' },
        field('where', 'Where is it set?', () => (w.carried && w.carried === d.worldText ? EARLIER : null), MAX_WHERE, (v) => actions.walkWhere(v)),
        nobody ? null : field('play', PLAY_ASKS[hero], () => (w.carriedPlay && w.carriedPlay === d.playText ? EARLIER : null), MAX_PLAY, (v) => actions.walkPlay(v)),
        field('look', 'What should it look like?', () => (w.carriedLook && w.carriedLook === ownLook(d) ? EARLIER : null), MAX_TEXT, (v) => actions.walkLook(v)))
    ];
    drawGender();
    SCENE_BOXES.forEach(drawRow);
    if (typeof ResizeObserver === 'function') { let wide = 0; new ResizeObserver(([e]) => { const now = Math.round(e.contentRect.width); if (now && now !== wide) { wide = now; requestAnimationFrame(fitTitles); } }).observe(boxes.look.row); }
    ctx.onScene = () => SCENE_BOXES.forEach(drawRow);
    actions.walkSceneSoon(0);
    if (actions.walkTitlePictures) actions.walkTitlePictures();
    return { title: SCENE_TITLE, plain: true, tip: 'One box is enough', nodes, ready: true, skip: () => actions.walkWorldSkip() };
  },

  /* The art style: the one their words suggest first, then the groups. Ready-made pictures only; nothing here is drawn (2026-12-30). */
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
        title: 'Working out your world...', plain: true,
        nodes: [words, h('div', { class: 'g-matching' }, h('span', { class: 'g-spinner g-spinner-big', 'aria-hidden': 'true' }), readingLine(actions))],
        ready: false, need: ' '
      };
    }
    const w = walkOf(state);
    const { askPlace } = worldAnswers(lib, state, recordFromState(state));
    const page = artGroupPage(ctx);
    return {
      ...page, plain: true,
      nodes: [
        w.read.ai === 'off' || w.read.ai === 'failed' ? h('p', { class: 'g-notice g-notice-warn g-ai-line', role: 'status' }, w.read.ai === 'off' ? 'The AI is switched off, so Forge went by your words alone. ' : 'The AI didn\'t answer, so Forge went by your words alone. ', link('Try again', () => actions.walkRead({ again: true }), 'walk-again')) : null,
        w.read.ai === 'unsafe' ? h('p', { class: 'g-notice g-notice-warn g-ai-line', role: 'status' }, `${NO_IDEAS.unsafe.text} `, link('Change it', () => actions.walkGo('world'), 'walk-unsafe')) : null,
        ...page.nodes,
        askPlace ? h('p', { class: 'g-meta-line' }, 'We couldn\'t tell where it is set. ', link('Pick a place', () => actions.walkGo('edit-setting'), 'walk-place-ask'), ' or leave it open.') : null
      ],
      ready: true
    };
  },

  /* The second half of the same step: the styles in the group they picked. */
  'edit-artStyle': (ctx) => ({ ...artStylePage(ctx), plain: true }),

  /* What the names they typed look like, in words. Opened from "Here's your game". */
  'edit-art': (ctx) => ({ title: 'Your art style, in words', nodes: [artStyle(ctx) || h('p', {}, 'Nothing here yet. Name a film or a game on "Set the scene" first.')] }),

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
    ['light', 'What is the light like?'], ['fog', 'How much fog?'], ['finish', 'What finish?'], ['characters', 'What kind of characters?']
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
  idea: ideaPage,
  crowd: crowdPage,
  'crowd-sketch': crowdSketchPage,
  people: peoplePage,
  'people-sketch': (ctx) => castSketchPage(ctx, 'people'),
  mobs: mobsPage
};

/* ------------------------------- your art style ------------------------------- */

const both = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]);

/**
 * What the pictures and the document are made from, to read and to change (2026-12-30, the owner: "say this is what we're looking at as your art style
 * prompt"). The names they typed as we read them, what each looks like, and the one look made from them (../../art-style.js). A name nobody knows is
 * asked about, never guessed at. null when they named nothing.
 */
function artStyle({ state, actions, lib }) {
  const d = state.design;
  const record = recordFromState(state);
  const b = briefOf(d);
  const strange = unknownLooks(d);
  const card = (...nodes) => h('section', { class: 'g-art', id: 'walk-art', tabindex: '-1', 'aria-labelledby': 'walk-art-title' }, h('h2', { class: 'g-walk-h2', id: 'walk-art-title' }, 'Your art style'), ...nodes);
  if (actions.walkArtBusy() && !(b && b.edited)) return card(h('p', { class: 'g-meta-line', role: 'status' }, h('span', { class: 'g-spinner', 'aria-hidden': 'true' }), ' Looking up what you named. Up to half a minute. You can go on without it.'));
  if (!b && !strange.length) return null;
  const say = (x) => `“${x}”`;
  const asTyped = (d.lookNot || []).filter((x) => String(d.lookText || '').toLowerCase().includes(x.toLowerCase()));
  const notes = [
    ...((b && b.about) || []).filter((x) => x.fixed).map((x) => h('p', { class: 'g-art-note', role: 'status' }, `We read ${say(x.typed)} as `, h('b', {}, x.name), '. ', link('That\'s not it', () => actions.walkArtName(x.typed), 'walk-art-not'))),
    asTyped.length ? h('p', { class: 'g-art-note' }, `${both(asTyped.map(say))} ${asTyped.length > 1 ? 'are' : 'is'} kept as you typed it. `, link('Check the spelling again', () => actions.walkArtName(asTyped[0], false), 'walk-art-again')) : null
  ];
  const box = (id, value, rows, label, placeholder) => {
    const t = h('textarea', { id, class: 'g-textarea g-describe-box', rows: String(rows), maxlength: String(MAX_ART), 'aria-label': label, ...(placeholder ? { placeholder } : {}), on: { input: () => { state.artDraft = t.value; } } });
    t.value = state.artDraft === undefined || state.artDraft === null ? value : state.artDraft;
    return t;
  };
  const shut = () => { state.artEdit = false; state.artDraft = null; };
  const save = (t) => () => { const text = t.value; shut(); actions.walkArtSave(text); };
  if (!b) {
    const t = box('walk-art-words', '', 3, 'How it looks', 'For example: thick black ink lines, two flat colours, lots of empty space');
    return card(...notes, h('p', {}, `We don't know ${both(strange.map(say))}. How does it look? A few words about the colours, the light and how it is drawn are enough.`), t,
      h('div', { class: 'g-art-row' }, button({ label: 'Use these words', onClick: save(t) }), h('span', { class: 'g-meta-line' }, 'Leave it empty and Forge picks a look for you.')));
  }
  const rows = artRows(record, lib);
  if (state.artEdit) {
    const t = box('walk-art-text', artLines(rows), 11, 'Your art style');
    return card(...notes, h('p', { class: 'g-meta-line' }, 'Change anything. Your version leads the pictures and the design document.'), t,
      h('div', { class: 'g-art-row' }, button({ label: 'Keep my version', variant: 'primary', onClick: save(t) }), button({ label: 'Cancel', variant: 'quiet', onClick: () => { shut(); actions.walkRedraw(); } })));
  }
  const many = b.titles.length > 1;
  const others = b.titles.filter((x) => x !== b.lead);
  const from = (x) => (x.from ? `${x.what} (${x.from})` : x.what);
  const about = (b.about || []).filter((x) => x.style);
  return card(...notes,
    strange.length && !b.edited ? h('p', { class: 'g-art-note', id: 'walk-look-unknown', role: 'status' }, `We don't know ${both(strange.map(say))}, so ${strange.length > 1 ? 'they are' : 'it is'} left out. If you do, change the text below to say how ${strange.length > 1 ? 'they look' : 'it looks'}.`) : null,
    b.edited ? h('p', { class: 'g-art-note' }, artIsOlder(record) ? 'This is your own version, from before you changed your words. ' : 'This is your own version. ', canGoBack(record) ? link('Use Forge\'s version', () => actions.walkArtBack(), 'walk-art-back') : null)
      : h('p', { class: 'g-meta-line' }, !many ? `How ${briefTitles(b)} looks. Only the look is borrowed, not the setting or the story.` : b.clash ? `${both(b.titles)} are very different, so this follows ${b.lead}, with a touch of ${both(others)}.` : `What ${both(b.titles)} have in common, with a few touches of each.`),
    h('dl', { class: 'g-art-lines', id: 'walk-art-lines' }, ...rows.filter((r) => r.text).flatMap((r) => [h('dt', {}, r.label), h('dd', {}, r.key === 'touches' ? b.touches.map(from).join('; ') : r.text)])),
    h('div', { class: 'g-art-row' }, button({ label: 'Change the text', onClick: () => { state.artEdit = true; state.artDraft = null; actions.walkRedraw(); } }), null),
    about.length && many ? h('details', { class: 'g-review-all' }, h('summary', {}, 'What we took each one to be'), h('ul', { class: 'g-art-about' }, ...about.map((x) => h('li', {}, h('b', {}, x.name), x.is ? ` (${x.is.replace(/[\s.]+$/, '')}). ` : '. ', x.style)))) : about[0] && about[0].is ? h('p', { class: 'g-meta-line' }, `${about[0].name}: ${about[0].is.replace(/[\s.]+$/, '')}.`) : null);
}

/* ------------------------------- the last questions ------------------------------- */

/**
 * The last look before the document (2026-12-31, the owner: "we almost need to do this right at the very end ... are there some core questions that we still
 * need to ask in order to get this working?"). One question under another, each with a box: what is written there is theirs, and what is left empty is
 * listed as still to decide. No answers of ours to pick, only a few usual ones as an example in the empty box. With nothing to ask there is no page.
 */
function ideaPage(ctx) {
  const { state, actions } = ctx;
  if (!actions.walkHowAsking()) actions.walkHowCheck();
  const how = walkOf(state).how || {};
  if (actions.walkHowAsking()) {
    actions.walkHowWait();
    return { title: 'One last look', nodes: [h('div', { class: 'g-scene-wait g-last-wait' }, h('span', { class: 'g-scene-thinking', role: 'status' }, h('span', { class: 'g-spinner', 'aria-hidden': 'true' }), 'Checking that nothing important is missing...'))] };
  }
  /* Of the older questions only the ones they answered: the others are not worth asking any more. */
  const list = (how.list || []).map((q, i) => ({ q, i })).filter((x) => how.v === 4 || answerText(how.answers[x.i]));
  const title = list.length > 1 ? 'A few last questions' : 'One last question';
  if (!list.length) {
    return how.list || !how.why
      ? { title: 'One last look', nodes: [h('p', { class: 'g-notice g-ai-line', role: 'status' }, 'Nothing important is missing. Your document can be made.')] }
      : { title: 'One last look', nodes: [h('p', { class: 'g-notice g-notice-warn g-ai-line', role: 'status' }, how.why === 'off' ? 'AI is off, so there are no questions. You can go on.' : 'The check did not work this time. You can go on without it. ', how.why === 'off' ? null : link('Try again', () => actions.walkHowCheck({ again: true }), 'walk-how-again'))] };
  }
  how.seen = true;
  const one = ({ q, i }) => {
    const hints = q.hints || [];
    const box = h('textarea', { id: `walk-how-${i}`, class: 'g-textarea g-last-box', rows: '3', maxlength: String(MAX_IDEA_OWN), placeholder: hints.length ? `For example: ${hints.join(', ')}` : '', on: { input: () => actions.walkHowOwn(i, box.value) } });
    box.value = answerText(how.answers[i]) && !how.answers[i].pick ? how.answers[i].own : answerText(how.answers[i]);
    return h('div', { class: 'g-last' }, h('label', { class: 'g-last-q', for: `walk-how-${i}` }, q.question), box);
  };
  return {
    title,
    help: `Whoever builds your game would have to guess ${list.length > 1 ? 'these' : 'this'}. Write what you want, or leave a box empty: your document then lists it as still to decide.`,
    nodes: [h('div', { class: 'g-lasts' }, ...list.map(one)), actions.walkHowOld() ? h('p', { class: 'g-meta-line' }, 'You changed your game since these were written. ', link('Check again', () => actions.walkHowCheck({ again: true }), 'walk-how-again')) : null],
    skip: () => actions.walkHowSkip(), skipLabel: list.length > 1 ? 'Skip these' : 'Skip this'
  };
}

/* ------------------------------- the character and the enemy ------------------------------- */

const ROLE = {
  hero: { title: 'What does your character look like?', noun: 'your character', holder: 'For example: a tired space miner in a patched orange suit, with a lamp and a big wrench.' },
  enemy: { title: 'What does the boss look like?', noun: 'the boss', holder: 'For example: a rusty wind-up soldier, twice your size, with one glowing eye.' },
  rival: { title: 'What does the main rival look like?', noun: 'the rival', holder: 'For example: a smug badger in a gold racing suit, with a scarf that never sits still.' }
};
/** Several characters are drawn one at a time; one that players make is an example. */
const HERO_ROLE = { pick: { title: 'What does one of them look like?' }, team: { title: 'What does one of your team look like?' }, make: { title: 'What could a player\'s character look like?' } };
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
  const text = { ...ROLE[role], ...(role === 'hero' ? HERO_ROLE[heroOf(state.design)] || {} : {}) };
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
    nodes: [box, ideasBox, who === 'hero' && w.seen ? h('p', { class: 'g-meta-line' }, 'You said players see this character. ', link('They don\'t', () => actions.walkSeen(false), 'walk-seen-off')) : null],
    ...(who === 'foe' && (!instead || role === 'enemy') ? { skip: () => actions.walkFoeSkip(), skipLabel: role === 'rival' ? 'Skip the rival' : 'Skip the boss' } : {}),
    next: null
  };
}

/* ------------------------------- who players see the most ------------------------------- */

/**
 * The group: other students, customers, passengers (2026-12-29, the owner: "it's the uniforms really we'd be looking at"). Forge says who it thinks it is
 * and that can be changed; then four designs for how all of them dress, one of which is clicked. As everywhere, only "Four more" changes them.
 */
function crowdPage(ctx) {
  const { data, state, actions } = ctx;
  actions.walkCrowdStart();
  const arch = archOf(data);
  const love = romanceIn(state.design);
  const hidden = love && !hasHero(arch, state.design) && heroOf(state.design) !== 'none';
  const special = meets(arch, state.design);
  const w = walkOf(state);
  const who = h('input', { id: 'walk-crowd-who', class: 'g-input g-crowd-who', type: 'text', maxlength: '60', autocomplete: 'off', 'aria-label': 'Who players will mostly see', on: { input: () => { actions.walkCrowdWho(who.value); redrawIdeas(); }, blur: () => { who.value = walkOf(state).crowdWho || ''; redrawIdeas(); } } });
  who.value = w.crowdWho || '';
  const guess = h('span', { class: 'g-meta-line g-crowd-guess' });
  const box = h('textarea', { id: 'walk-crowd', class: 'g-textarea g-describe-box g-people-box', rows: '1', maxlength: String(MAX_HERO), 'aria-label': 'How do they all dress?', placeholder: 'How do they all dress? Your own words, or pick a design below', on: { input: () => { actions.walkPerson('crowd', box.value); if (!((walkOf(state).crowdIdeas || {}).list || []).length) actions.walkIdeasSoon('crowd'); } } });
  box.value = w.crowdOwn || '';
  let ideasBox = null;
  const ideasNode = () => {
    const now = walkOf(state);
    const ideas = now.crowdIdeas || {};
    const list = ideas.list || [];
    const pick = now.crowdPick;
    const busy = actions.walkThinking('crowd');
    const why = !busy && ideas.why ? NO_IDEAS[ideas.why] || NO_IDEAS.failed : null;
    guess.textContent = now.crowdBy === 'you' ? '' : 'Our guess. Change it if we are wrong.';
    const other = list.length && !busy && now.crowdBy === 'you' && ideas.forWho && ideas.forWho.trim().toLowerCase() !== String(now.crowdWho || '').trim().toLowerCase();
    const click = (x, id) => { actions.walkCrowdPick(x); redrawIdeas(); (document.getElementById(id) || box).focus({ preventScroll: true }); };
    const card = (x, i) => {
      const on = Boolean(pick && pick.text === x.text);
      const id = `walk-idea-${i}`;
      return h('button', { type: 'button', id, class: `g-idea g-mob g-person g-dress${on ? ' is-on' : ''}`, 'aria-pressed': on ? 'true' : 'false', ...(busy ? { disabled: true } : {}), on: { click: () => click(x, id) } },
        h('b', { class: 'g-idea-title' }, x.title), h('span', { class: 'g-idea-text' }, x.text), x.varies ? h('span', { class: 'g-person-look' }, h('b', {}, 'Differs: '), x.varies.charAt(0).toLowerCase() + x.varies.slice(1)) : null, on ? h('span', { class: 'g-walk-tick', 'aria-hidden': 'true' }, '✓') : null);
    };
    const wait = () => h('div', { class: 'g-idea g-person g-dress is-waiting', 'aria-hidden': 'true' });
    const away = pick && !list.some((x) => x.text === pick.text) ? pick : null;
    return h('section', { class: `g-ideas g-people${busy ? ' is-busy' : ''}`, 'aria-label': 'Designs' },
      h('div', { class: 'g-people-head' }, h('p', { class: 'g-meta-line g-ideas-head', role: 'status' }, why ? why.text : list.length || busy ? 'Pick how they all dress:' : ' ', why && why.again ? ' ' : null, why && why.again ? link('Try again', () => actions.walkIdeas('crowd'), 'walk-ideas-again') : null),
        away ? h('div', { class: 'g-people-kept' }, h('button', { type: 'button', id: 'walk-kept-0', class: 'g-scene-pill is-on', 'aria-label': `Take out ${away.title}`, title: away.text, on: { click: () => click(away, 'walk-kept-0') } }, away.title, h('span', { 'aria-hidden': 'true' }, ' ×'))) : null,
        h('span', { class: 'g-meta-line' }, list.length && !busy ? link(other ? 'New designs for them' : 'Four more', () => actions.walkIdeas('crowd', { more: !other }), 'walk-ideas-more') : null)),
      list.length || busy ? h('div', { class: 'g-people-place' },
        h('div', { class: 'g-idea-grid' }, ...(list.length ? list.map(card) : [wait(), wait(), wait(), wait()])),
        busy ? h('div', { class: 'g-scene-wait' }, h('span', { class: 'g-scene-thinking' }, h('span', { class: 'g-spinner', 'aria-hidden': 'true' }), 'Thinking of outfits for them...')) : null) : null,
      h('p', { class: 'g-meta-line g-place-more' },
        hidden ? h('span', {}, 'Does your own character show on screen too? ', link('Add them', () => actions.walkSeen(true), 'walk-seen')) : null,
        love ? null : special ? h('span', {}, 'Someone special comes after these. ', link('No one special', () => actions.walkSpecial(false), 'walk-special-off')) : link('Anyone special? Add them', () => actions.walkSpecial(true), 'walk-special')),
      list.length && !why ? tonedLine(ctx, ideas, 'crowd') : null);
  };
  function redrawIdeas() {
    const next = ideasNode();
    if (ideasBox.parentNode) ideasBox.replaceWith(next);
    ideasBox = next;
  }
  ideasBox = ideasNode();
  ctx.onIdeas = (x) => { if (x !== 'crowd') return; if (document.activeElement !== who) who.value = walkOf(state).crowdWho || ''; redrawIdeas(); };
  actions.walkIdeasSoon('crowd', 0);
  return {
    title: 'Who will players see the most?',
    nodes: [h('div', { class: 'g-crowd-line' }, h('label', { for: 'walk-crowd-who' }, 'You\'ll mostly see:'), who, guess), box, ideasBox],
    skip: () => actions.walkCrowdSkip(), skipLabel: 'Skip this'
  };
}

/** Several of them side by side, in the art style of the game. The sheet is kept or left out as a whole: the point is that they match. */
function crowdSketchPage(ctx) {
  const { state, actions } = ctx;
  const w = walkOf(state);
  const s = w.crowdSketch || {};
  const n = NUMBER[(state.sketches || {}).count] || 'six';
  const quote = h('p', { class: 'g-review-desc' }, h('span', {}, `${String(w.crowdWho || '').replace(/^./, (x) => x.toUpperCase())}: ${(w.crowdPick || {}).title || w.crowdOwn || ''}`), ' ', link('Change it', () => actions.walkGo('crowd'), 'walk-hero-edit'));
  if (actions.walkSketching('crowd')) {
    return { title: 'Drawing them...', nodes: [quote, h('div', { class: 'g-matching' }, h('span', { class: 'g-spinner g-spinner-big', 'aria-hidden': 'true' }), h('p', { role: 'status' }, 'About 15 seconds.'))], next: 'Skip' };
  }
  const pics = s.pics || [];
  const can = Boolean(state.sketches && state.sketches.on);
  const again = (label) => (can ? link(label, () => actions.walkSketch({ more: pics.length > 0, who: 'crowd' }), 'walk-sketch-more') : null);
  const why = s.why ? WHY_NOT[s.why] || WHY_NOT.failed : null;
  const changed = crowdChanged(state);
  return {
    title: pics.length ? 'Is this how they look?' : 'Draw them together',
    help: pics.length ? 'They go in your design document together. Quick AI pictures, not final art.' : null,
    nodes: [
      quote,
      why ? h('p', { class: 'g-notice g-notice-warn g-ai-line', role: 'status' }, why.text, ' ', why.again && can ? again('Try again') : null) : null,
      changed && !why ? h('p', { class: 'g-notice g-ai-line' }, 'You changed them since these were drawn. ', again(`Draw ${n} new ones`)) : null,
      pics.length ? h('div', { class: 'g-crowd-sheet', role: 'group', 'aria-label': 'Pictures' }, ...pics.map((src, i) => h('span', {}, h('img', { src, alt: `${i + 1}: ${(s.names || [])[i] || ''}` })))) : null,
      pics.length && !why ? tonedLine(ctx, s, 'crowd', true) : null,
      pics.length && !changed && !why ? h('p', { class: 'g-meta-line' }, again('Draw them again')) : null,
      !pics.length && !why ? h('p', {}, button({ label: `Draw ${n} of them`, onClick: () => actions.walkSketch({ who: 'crowd' }) })) : null
    ],
    ...(pics.length ? { skip: () => actions.walkCrowdLeave(), skipLabel: 'Leave them out' } : {}),
    next: pics.length ? null : 'Skip'
  };
}

/* ------------------------------- anyone special ------------------------------- */

/**
 * "Anyone special?", after the group: up to four people, each told by who they are before what they wear (2026-12-29, the owner, of "Who
 * will players see the most?": "I don't understand this one"). The four ideas are made once; only "Four more"
 * changes them, and whoever was picked stays in the line above.
 */
function peoplePage(ctx) {
  const { data, state, actions } = ctx;
  actions.walkPeopleStart();
  const arch = archOf(data);
  const asks = meets(arch, state.design);
  const w = walkOf(state);
  const box = h('textarea', { id: 'walk-people', class: 'g-textarea g-describe-box g-people-box', rows: '1', maxlength: String(MAX_HERO), 'aria-labelledby': 'screen-title', placeholder: asks.love ? 'For example: a shy baker who writes terrible poems, and the rival who secretly loves them' : 'For example: an old lighthouse keeper who tells the same story every day', on: { input: () => { actions.walkPerson('people', box.value); redrawIdeas(); if (!((walkOf(state).peopleIdeas || {}).list || []).length) actions.walkIdeasSoon('people'); } } });
  box.value = w.peopleOwn || '';
  let ideasBox = null;
  const ideasNode = () => {
    const now = walkOf(state);
    const ideas = now.peopleIdeas || {};
    const list = ideas.list || [];
    const picks = now.people || [];
    const chosen = peopleTypes(now);
    const full = chosen.length >= MAX_PEOPLE;
    const busy = actions.walkThinking('people');
    const why = !busy && ideas.why ? NO_IDEAS[ideas.why] || NO_IDEAS.failed : null;
    const pick = (x, id) => { actions.walkPeoplePick(x); redrawIdeas(); const b = document.getElementById(id) || document.querySelector('.g-person') || box; b.focus({ preventScroll: true }); };
    const card = (x, i) => {
      const on = picks.some((p) => p.text === x.text);
      const id = `walk-idea-${i}`;
      return h('button', { type: 'button', id, class: `g-idea g-mob g-person${on ? ' is-on' : ''}`, 'aria-pressed': on ? 'true' : 'false', ...((full && !on) || busy ? { disabled: true } : {}), on: { click: () => pick(x, id) } },
        h('b', { class: 'g-idea-title' }, x.title), x.nature ? h('span', { class: 'g-person-nature' }, x.nature) : null, h('span', { class: 'g-idea-text' }, x.text), x.look ? h('span', { class: 'g-person-look' }, x.look) : null, on ? h('span', { class: 'g-walk-tick', 'aria-hidden': 'true' }, '✓') : null);
    };
    const wait = () => h('div', { class: 'g-idea g-person is-waiting', 'aria-hidden': 'true' });
    const count = chosen.length ? `${chosen.length} of ${MAX_PEOPLE} chosen${chosen[0].own && picks.length ? ', with your own' : ''}.` : '';
    const away = picks.filter((p) => !list.some((x) => x.text === p.text));
    return h('section', { class: `g-ideas g-people${busy ? ' is-busy' : ''}`, 'aria-label': 'Ideas' },
      h('div', { class: 'g-people-head' }, h('p', { class: 'g-meta-line g-ideas-head', role: 'status' }, why ? why.text : list.length || busy ? `Or pick up to four. ${count}` : ' ',
        why && why.again ? ' ' : null, why && why.again ? link('Try again', () => actions.walkIdeas('people'), 'walk-ideas-again') : null),
        away.length ? h('div', { class: 'g-people-kept', role: 'group', 'aria-label': 'Chosen before' }, ...away.map((x, i) => h('button', { type: 'button', id: `walk-kept-${i}`, class: 'g-scene-pill is-on', 'aria-label': `Take out ${x.title}`, title: x.text, on: { click: () => pick(x, `walk-kept-${i}`) } }, x.title, h('span', { 'aria-hidden': 'true' }, ' ×')))) : null,
        h('span', { class: 'g-meta-line' }, list.length && !busy ? link('Four more', () => actions.walkIdeas('people', { more: true }), 'walk-ideas-more') : null)),
      list.length || busy ? h('div', { class: 'g-people-place' },
        h('div', { class: 'g-idea-grid' }, ...(list.length ? list.map(card) : [wait(), wait(), wait(), wait()])),
        busy ? h('div', { class: 'g-scene-wait' }, h('span', { class: 'g-scene-thinking' }, h('span', { class: 'g-spinner', 'aria-hidden': 'true' }), 'Thinking of people for your game...')) : null) : null,
      h('p', { class: 'g-meta-line g-place-more' },
        ideas.original && list.length && !why ? h('span', {}, 'These are originals, not the ones you named.') : null,
        null),
      list.length && !why ? tonedLine(ctx, ideas, 'people') : null);
  };
  function redrawIdeas() {
    const next = ideasNode();
    if (ideasBox.parentNode) ideasBox.replaceWith(next);
    ideasBox = next;
  }
  ideasBox = ideasNode();
  ctx.onIdeas = (x) => { if (x === 'people') redrawIdeas(); };
  actions.walkIdeasSoon('people', 0);
  return {
    title: asks.title,
    help: asks.help,
    nodes: [box, ideasBox],
    skip: () => actions.walkPeopleSkip(), skipLabel: 'No one special'
  };
}

/* ------------------------------- the everyday enemies ------------------------------- */

const tick = () => node(I.i('check'));
/** The ordinary ones on the levels: the ready-made kinds that fit, each with its picture; at the right who is in, up to four in all. One Forge is sure of is in already (walkMobsStart). A boss is one small link. */
function mobsPage(ctx) {
  const { state, actions } = ctx;
  const fights = battlesIn(archOf(ctx.data), state.design);
  actions.walkMobsStart();
  const w = walkOf(state);
  const box = h('textarea', { id: 'walk-mobs', class: 'g-textarea g-describe-box', rows: '2', maxlength: String(MAX_HERO), placeholder: fights ? 'For example: a rusty robot that guards, then hits very hard' : 'For example: small rusty patrol robots that roll in groups', on: { input: () => { actions.walkPerson('mobs', box.value); redrawAll(); } } });
  box.value = w.mobOwn || '';
  /* Worked out once for the page: the ones that fit this game, and the rest behind "See all". */
  const { best = [], rest = [], sure = false, fits = true, without = [] } = actions.walkFoes() || {};
  let everyone = Boolean(state.foesAll);
  /* A kind picked from "See all" stays on show with the ones that fit. */
  const shown = () => [...best, ...rest.filter((m) => (walkOf(state).mobs || []).some((p) => p.kind === m.id))];
  const focus = (id) => { const b = document.getElementById(id); if (b) b.focus({ preventScroll: true }); };
  const toggle = (x, id) => { actions.walkMobPick(x); redrawAll(); focus(id); };
  const asPick = (m) => ({ title: m.label, text: m.text, does: m.does, job: m.job, kind: m.id });

  /** One kind: its picture and its name. A picture that does not come leaves the name on a plain tile, never a blank one. */
  const tile = (m, i) => {
    const now = walkOf(state), pick = (now.mobs || []).find((p) => p.kind === m.id), on = Boolean(pick), id = `walk-kind-${m.id}`;
    const img = h('img', { src: `${FOE_DIR}/${m.pic}.webp`, alt: '', on: { error: () => img.replaceWith(h('span', { class: 'nopic' }, node(I.i('person')))) } });
    return h('button', { type: 'button', id, class: `foe${on ? ' on' : ''}`, title: `${m.text} ${doesOf({ ...m, kind: m.id }, fights)}.`, 'aria-pressed': on ? 'true' : 'false', ...(!on && !mobFits(now, asPick(m)) ? { disabled: true } : {}), on: { click: () => toggle(pick || asPick(m), id) } },
      img, sure && i === 0 && !everyone ? h('em', {}, 'Suggested') : null, h('strong', {}, m.label), on ? tick() : null);
  };
  const all = [...best, ...rest], groups = GROUPS.map(([id, label]) => [label, all.filter((m) => m.group === id)]).filter(([, list]) => list.length);
  const swap = () => { everyone = !everyone; state.foesAll = everyone; redrawAll(); const box = document.querySelector('.foeleft'); if (box) box.scrollTop = 0; focus('walk-foes-all'); };
  const foesNode = () => h('section', { class: 'foeset', 'aria-label': 'Ready-made kinds' },
    h('p', { class: 'foehead' }, h('span', {}, everyone ? 'All of them' : fits && !walkOf(ctx.state).addFoes ? 'These fit your game' : 'Some to start from'), rest.length ? link(everyone ? 'Only the ones that fit' : `See all ${all.length}`, swap, 'walk-foes-all') : null),
    without.length ? h('p', { class: 'fine', id: 'walk-foes-without' }, `We have no picture of ${both(without)} yet. What you write in “Your own words” counts just as much.`) : null,
    everyone ? groups.map(([label, list]) => h('div', { class: 'foegroup' }, h('h2', {}, label), h('div', { class: 'foes', role: 'group', 'aria-label': label }, ...list.map(tile)))) : h('div', { class: `foes few${shown().length > 8 ? '' : ' four'}`, role: 'group', 'aria-label': 'Kinds that fit your game' }, ...shown().map(tile)));
  const picksNode = () => {
    const now = walkOf(state), picks = now.mobs || [], n = mobTypes(now).length, mine = picks.filter((p) => p.auto);
    const row = (p, i) => { const f = FOES.find((x) => x.id === p.kind), job = jobOf(p.job); return h('div', { class: 'pk' }, f ? h('img', { src: `${FOE_DIR}/${f.pic}.webp`, alt: '' }) : h('span', { class: 'noimg' }, node(I.i('pencil'))), h('div', {}, h('strong', {}, p.title), h('p', {}, doesOf(p, fights) || (job ? job.label : ''))), h('button', { type: 'button', id: `walk-out-${i}`, class: 'ib', 'aria-label': `Take out ${p.title}`, on: { click: () => toggle(p, 'walk-mobs') } }, node(I.i('x')))); };
    return h('div', { class: 'inside' }, h('h2', {}, 'In your game ', h('span', { class: 'n' }, `${n} of ${MAX_MOBS}`)),
      mine.length ? h('p', { class: 'g-meta-line autoline', id: 'walk-auto' }, `Forge picked ${mine.length > 1 ? 'these' : mine.length < picks.length ? mine[0].title : 'this one'} from your idea. Take ${mine.length > 1 ? 'any' : 'it'} out with the ×.`) : null,
      h('div', { class: 'picked' }, ...picks.map(row), n ? null : h('p', { class: 'empty' }, 'Nobody yet. Pick some, or write your own.')));
  };
  const bossNode = () => h('p', { class: 'g-meta-line bossline' }, hasBoss(walkOf(state)) ? h('span', {}, 'A boss comes after these. ', link('No boss', () => actions.walkBoss(false), 'walk-boss-off')) : link('Add a boss', () => actions.walkBoss(true), 'walk-boss'));
  let parts = { foes: foesNode(), picks: picksNode() };
  function redrawAll() { const next = { foes: foesNode(), picks: picksNode() }; for (const k of Object.keys(next)) if (parts[k].parentNode) parts[k].replaceWith(next[k]); parts = next; }
  return {
    title: w.addFoes ? 'Who is against the player' : 'Who you fight', cls: 'p5',
    help: `${fights ? 'The ones you fight in your battles, again and again.' : 'The ones who fight, chase or get in your way again and again.'} Pick up to ${NUMBER[MAX_MOBS]} kinds.`,
    nodes: [h('div', { class: 'fit foefit' }, h('div', { class: 'foeleft', 'data-keep': 'foes' }, parts.foes, rulesLine(state)),
      h('aside', { class: 'card picks', 'data-keep': 'picks' }, parts.picks, h('div', { class: 'addown' }, h('label', { for: 'walk-mobs' }, 'Your own words'), box), bossNode()))],
    skip: () => actions.walkMobsSkip(), skipLabel: 'Nobody, skip this'
  };
}

const SHEET = {
  people: { many: 'the people', max: MAX_PEOPLE, upTo: 'four' }
};
/** One sheet of everybody you can romance or meet. A few are kept, each with who it is. The enemies have none: they come from an asset pack. */
function castSketchPage(ctx, who) {
  const { state, actions } = ctx;
  const w = walkOf(state);
  const { many, max, upTo } = SHEET[who];
  const s = w[CAST[who].sketch] || {};
  const n = NUMBER[(state.sketches || {}).count] || 'six';
  const names = typesOf(w, who).map((x) => x.title || x.text).join(', ');
  const quote = h('p', { class: 'g-review-desc' }, h('span', {}, names), ' ', link('Change them', () => actions.walkGo(who), 'walk-hero-edit'));
  if (actions.walkSketching(who)) {
    return {
      title: `Sketching ${many}...`,
      nodes: [quote, h('div', { class: 'g-matching' }, h('span', { class: 'g-spinner g-spinner-big', 'aria-hidden': 'true' }), h('p', { role: 'status' }, 'About 15 seconds.'))],
      next: 'Skip'
    };
  }
  const pics = s.pics || [];
  const kept = s.kept || [];
  const can = Boolean(state.sketches && state.sketches.on);
  const again = (label) => (can ? link(label, () => actions.walkSketch({ more: pics.length > 0, who }), 'walk-sketch-more') : null);
  const why = s.why ? WHY_NOT[s.why] || WHY_NOT.failed : null;
  const changed = castChanged(w, who);
  const full = kept.length >= max;
  const card = (src, i) => {
    const x = (s.info || [])[i] || {};
    const on = kept.some((k) => k.src === src);
    return h('button', { type: 'button', id: `walk-sketch-${i}`, class: `g-walk-look g-walk-sketch${on ? ' is-on' : ''}`, 'aria-pressed': on ? 'true' : 'false', 'aria-label': `Sketch ${i + 1}: ${x.name || ''}. ${x.does || ''}`, ...(full && !on ? { disabled: true } : {}), on: { click: () => actions.walkSketchPick(i, who) } },
      h('img', { src, alt: '' }), on ? h('span', { class: 'g-walk-tick', 'aria-hidden': 'true' }, '✓') : null);
  };
  const older = kept.filter((k) => !pics.includes(k.src));
  return {
    title: pics.length ? 'Which ones do you want?' : `Sketch ${many}`,
    help: pics.length ? `Keep up to ${upTo} for your design document. They are quick AI sketches, not final art.` : null,
    nodes: [
      quote,
      why ? h('p', { class: 'g-notice g-notice-warn g-ai-line', role: 'status' }, why.text, ' ', why.again && can ? again('Try again') : null) : null,
      changed && !why ? h('p', { class: 'g-notice g-ai-line' }, `You changed ${many} since these were drawn. `, again(`Draw ${n} new ones`)) : null,
      pics.length ? h('div', { class: 'g-walk-looks g-walk-sketches', role: 'group', 'aria-label': 'Sketches' }, ...pics.map(card)) : null,
      older.length ? h('div', { class: 'g-walk-kept' }, ...older.map((k) => h('button', { type: 'button', class: 'g-link-button g-walk-keptpic', 'aria-label': `Let ${k.name || 'this one'} go`, on: { click: () => actions.walkMobLetGo(k.src, who) } }, h('img', { src: k.src, alt: k.name || '' }))), h('span', {}, 'Kept from before. Click one to let it go.')) : null,
      pics.length && !why ? tonedLine(ctx, s, who, true) : null,
      pics.length && !changed && !why ? h('p', { class: 'g-meta-line' }, again(`Try ${n} more`)) : null,
      !pics.length && !why ? h('p', {}, button({ label: `Draw ${n} sketches`, onClick: () => actions.walkSketch({ who }) })) : null
    ],
    next: kept.length ? null : 'Skip'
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
      h('img', { src, alt: '' }), on ? h('span', { class: 'g-walk-tick', 'aria-hidden': 'true' }, '✓') : null);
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
/** While a row is on its way, and after eight seconds of it. */
/** "Prison factory" over how life there works. */
const ideaWords = (t) => { const { name, line } = ideaParts(t); return name ? [h('span', { class: 'g-scene-words' }, h('b', {}, name), h('span', { class: 'g-sr-only' }, ': '), h('span', {}, line))] : [line]; };
/** What the page says while the boxes are read: no promise it cannot keep once it takes longer. */
function readingLine(actions) {
  const say = () => { const ms = actions.walkReadFor(); return ms > 24000 ? 'Still working on it. It can take up to a minute.' : ms > 9000 ? 'Still working on it.' : 'A few seconds.'; };
  const p = h('p', { role: 'status', id: 'walk-reading' }, say());
  const look = () => { if (!p.isConnected) return; const t = say(); if (p.textContent !== t) p.textContent = t; setTimeout(look, 1000); };
  setTimeout(look, 1000);
  return p;
}
const THINKING = { where: 'Thinking of places for your game...', play: 'Thinking of characters for your game...', group: 'Thinking of characters for your game...', look: 'Thinking of films and games with the right look...' };
const STILL = 'Still thinking. You can type your own.';
const SLOW_MS = 8000;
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
