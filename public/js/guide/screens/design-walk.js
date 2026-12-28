/**
 * Screens - the design walk (2026-12-27): age rating, feeling, place, look, pictures, character. One thing to a page, few words. What each page
 * means and keeps is in ../walk.js; this file only draws it.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { toneFamilyIcon, toneIcon, worldIcon } from '../choice-icon.js';
import { ageSlider } from '../render/age-slider.js';
import { offeredIds } from '../../design-record.js';
import { MAX_TEXT } from '../../look-direction.js';
import { lookPicById, lookPicks, lookPicSrc } from '../../look-match.js';
import { recordFromState } from '../state.js';
import { MAX_THEMES, themeGroupsFor, themeList, worldOf } from '../../world-lists.js';
import { OPEN_SETTING, OWN_SETTING } from '../../gdd-library.js';
import { MAX_HERO, MAX_PICKS, matchKey, placeChoices, suggestedAge, suggestedTones, walkOf, walkReady, walkStepOf, walkSteps } from '../walk.js';

const link = (label, onClick, id = null) => h('button', { type: 'button', class: 'g-link-button', ...(id ? { id } : {}), on: { click: onClick } }, label);

export function renderWalk(ctx) {
  const { data, state, actions } = ctx;
  const steps = walkSteps(data, state);
  const step = walkStepOf(data, state);
  const page = PAGES[step](ctx);
  const last = steps.indexOf(step) === steps.length - 1;
  const ready = page.ready !== undefined ? page.ready : walkReady(state, step);
  return frag(
    eyebrow(`Your design · ${steps.indexOf(step) + 1} of ${steps.length}`),
    pageTitle(page.title, { className: 'is-oneline' }),
    page.help ? lead(page.help) : null,
    ...page.nodes,
    buttonRow([
      h('div', { class: 'g-btnrow-inner' }, button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() })),
      h('div', { class: 'g-btnrow-inner' },
        ready ? null : h('span', { class: 'g-meta-line g-walk-need' }, page.need || 'Pick one to go on'),
        button({ label: page.next || (last ? 'Make my design document' : 'Next'), variant: 'primary', iconName: 'arrow', disabled: !ready, onClick: () => actions.walkNext() }))
    ], { between: true, sticky: true })
  );
}

const PAGES = {
  /* Always asked, even when Forge has a good idea of it: who can play is a business decision. The rating slider of 10 December, with
     nothing chosen until the creator does (2026-12-28, Edward). */
  age({ state, actions }) {
    return {
      ...ageSlider({ value: walkOf(state).age ? (state.design.route || {}).age : null, suggested: suggestedAge(state.design), onPick: (id) => actions.walkAge(id) }),
      need: 'Choose a rating to go on'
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

  /* Where it is set and what it is about (2026-12-28, Edward: "these are questions that we need to do at the design, look and feel side
     of things"). A few pictures first, every one of them a click away. */
  place({ state, actions, lib }) {
    const w = worldOf(lib) || { settings: {}, themes: {}, settingGroups: [] };
    const d = state.design;
    const record = recordFromState(state);
    const { places, themes, hinted, said } = placeChoices(lib, state, record);
    const picked = themeList(d.themes);
    const own = d.setting === OWN_SETTING && !d.worldSetting;
    const card = (kind, x, on, onPick) => x && h('button', { type: 'button', id: `walk-${kind}-${x.id}`, class: `g-ask-card g-place-card${on ? ' is-on' : ''}`, 'data-place': x.id, title: x.line, 'aria-pressed': on ? 'true' : 'false', on: { click: onPick } },
      h('span', { class: 'g-ask-pic' }, worldIcon(x.icon)), h('span', { class: 'g-ask-label' }, x.label),
      said.has(x.id) ? h('span', { class: 'g-ask-guess is-said' }, 'You said') : hinted.has(x.id) ? h('span', { class: 'g-ask-guess is-said' }, 'Suggested') : null,
      on ? h('span', { class: 'g-ask-tick', 'aria-hidden': 'true' }, '✓') : null);
    const placeCard = (id) => card('place', w.settings[id], d.worldSetting === id, () => actions.walkPlace(id));
    const themeCard = (id) => card('theme', w.themes[id], picked.includes(id), () => actions.walkTheme(id));
    const grid = (name, cards) => h('div', { class: 'g-ask is-many g-place-grid', role: 'group', 'aria-label': name }, ...cards);
    const every = (name, groups, items, openId, pick, make) => {
      const open = groups.find((g) => g.id === openId) || groups.find((g) => g[items].some((id) => id === d.worldSetting || picked.includes(id))) || groups[0];
      return open ? frag(
        h('div', { class: 'g-chips g-theme-groups', role: 'group', 'aria-label': name }, ...groups.map((g) => h('button', { type: 'button', id: `walk-group-${g.id}`, class: `g-chip${g === open ? ' is-on' : ''}`, 'aria-pressed': g === open ? 'true' : 'false', on: { click: () => pick(g.id) } }, g.label))),
        grid(open.label, open[items].map(make))
      ) : null;
    };
    const box = state.placeOwn || own ? h('input', { id: 'walk-place-own', class: 'g-input', type: 'text', maxlength: '80', value: own ? d.settingText || '' : '', placeholder: 'For example: inside a giant clock', 'aria-label': 'Your own place', on: { input: () => { actions.walkPlaceOwn(box.value); for (const c of document.querySelectorAll('.g-place-card.is-on[id^="walk-place-"]')) c.classList.remove('is-on'); const next = document.querySelector('.g-btn-primary'); if (next) next.disabled = !box.value.trim(); } } }) : null;
    return {
      title: 'Where is it set?',
      help: 'Pick one. The setting and what it is about shape the look, the props and the characters.',
      nodes: [
        state.placeAll
          ? every('Kinds of place', w.settingGroups, 'settings', state.placeGroup, (id) => actions.walkPlaceShow({ placeGroup: id }), placeCard)
          : grid('Places', places.map(placeCard)),
        h('p', { class: 'g-meta-line g-place-more' },
          link(state.placeAll ? 'Show fewer' : 'See every place', () => actions.walkPlaceShow({ placeAll: !state.placeAll }), 'walk-place-all'),
          link('Somewhere else', () => actions.walkPlaceShow({ placeOwn: true }), 'walk-place-else'),
          h('button', { type: 'button', id: 'walk-place-open', class: `g-link-button${d.setting === OPEN_SETTING ? ' is-on' : ''}`, 'aria-pressed': d.setting === OPEN_SETTING ? 'true' : 'false', on: { click: () => actions.walkPlaceOpen() } }, d.setting === OPEN_SETTING ? '✓ Not sure yet' : 'Not sure yet')),
        box,
        h('h2', { class: 'g-world-section' }, 'What is it about?'),
        h('p', { class: 'g-meta-line' }, `Pick up to ${MAX_THEMES}, or leave it.`),
        state.themeAll
          ? every('Kinds of subject', themeGroupsFor(lib, { ...record, ageBand: (d.route || {}).age || record.ageBand }), 'themes', state.themeGroup, (id) => actions.walkPlaceShow({ themeGroup: id }), themeCard)
          : grid('Subjects', themes.map(themeCard)),
        h('p', { class: 'g-meta-line g-place-more' }, link(state.themeAll ? 'Show fewer' : 'See every subject', () => actions.walkPlaceShow({ themeAll: !state.themeAll }), 'walk-theme-all'))
      ],
      need: 'Pick a place to go on'
    };
  },

  look({ state, actions }) {
    const box = h('textarea', { id: 'walk-look', class: 'g-textarea g-describe-box', rows: '5', maxlength: String(MAX_TEXT), 'aria-labelledby': 'screen-title', placeholder: 'For example: dark and grimy, like an old horror film, with bright red lights.', on: { input: () => actions.setDirectionText('lookText', box.value) } });
    box.value = state.design.lookText || '';
    return {
      title: 'How should it look?',
      help: 'Describe how you want the game to look. Include any references: other games, films, art, anything.',
      nodes: [box]
    };
  },

  match({ state, actions, lib }) {
    const w = walkOf(state);
    const words = String(state.design.lookText || '').trim();
    const quote = h('p', { class: 'g-review-desc' }, words ? h('q', {}, words) : 'You left the look to us.', ' ', link(words ? 'Edit my words' : 'Describe it', () => actions.walkGo('look'), 'walk-edit'));
    /* Matched once per set of answers: coming back shows the same pictures. */
    const fresh = !w.match || w.match.key !== matchKey(recordFromState(state));
    if (fresh) {
      actions.walkMatch();
      return {
        title: 'Finding pictures that fit...',
        nodes: [quote, h('div', { class: 'g-matching' }, h('span', { class: 'g-spinner g-spinner-big', 'aria-hidden': 'true' }), h('p', { role: 'status' }, 'A few seconds.'))],
        ready: false, need: ' '
      };
    }
    const picks = lookPicks(lib, w.picks).map((x) => x.id);
    const full = picks.length >= MAX_PICKS;
    const card = (look) => {
      const on = picks.includes(look.id);
      return h('button', { type: 'button', id: `walk-look-${look.id}`, class: `g-walk-look${on ? ' is-on' : ''}`, 'data-look': look.id, 'aria-pressed': on ? 'true' : 'false', ...(full && !on ? { disabled: true } : {}), on: { click: () => actions.walkPick(look.id) } },
        h('img', { src: lookPicSrc(look.id), alt: '', width: 480, height: 360, loading: 'eager' }),
        h('span', { class: 'g-walk-look-name' }, look.label),
        on ? h('span', { class: 'g-walk-tick', 'aria-hidden': 'true' }, '✓') : null);
    };
    return {
      title: 'Are you happy with these?',
      help: `Pick up to ${MAX_PICKS} that look right. It is the style that counts, not the place.`,
      nodes: [
        quote,
        w.match.ai === 'ok' ? null : h('p', { class: 'g-notice g-notice-warn g-ai-line', role: 'status' }, w.match.ai === 'off' ? 'The AI is switched off, so Forge matched these by your words alone. ' : 'The AI didn\'t answer, so Forge matched these by your words alone. ', link('Try again', () => actions.walkMatch({ again: true }), 'walk-again')),
        h('div', { class: 'g-walk-looks', role: 'group', 'aria-label': 'Pictures' }, ...w.match.ids.map((id) => lookPicById(lib, id)).filter(Boolean).map(card)),
        h('p', { class: 'g-meta-line' }, link('Show different ones', () => actions.walkOthers(), 'walk-others'))
      ],
      next: picks.length ? null : 'Skip'
    };
  },

  hero({ state, actions }) {
    actions.walkSketchStatus();
    const draws = Boolean(state.sketches && state.sketches.on);
    const box = h('textarea', { id: 'walk-hero', class: 'g-textarea g-describe-box', rows: '5', maxlength: String(MAX_HERO), 'aria-labelledby': 'screen-title', 'aria-describedby': 'walk-hero-hint', placeholder: 'For example: a tired space miner in a patched orange suit, with a lamp and a big wrench.', on: { input: () => actions.walkHero(box.value) } });
    box.value = walkOf(state).hero || '';
    return {
      title: 'Who is your character?',
      help: 'Players will see them the whole time, so say what they look like.',
      nodes: [box, h('p', { id: 'walk-hero-hint', class: 'g-meta-line' }, 'Who are they? What do they wear? What do they carry? Optional.'),
        draws ? h('p', { class: 'g-meta-line' }, `Next, the AI draws ${NUMBER[state.sketches.count] || state.sketches.count} quick sketches of them for you to pick from.`) : null],
      next: draws ? 'Next' : null
    };
  },

  sketch({ state, actions }) {
    actions.walkSketchStatus();
    const s = walkOf(state).sketch || {};
    const words = String(walkOf(state).hero || '').trim();
    const n = NUMBER[(state.sketches || {}).count] || 'six';
    const quote = h('p', { class: 'g-review-desc' }, h('q', {}, words), ' ', link('Edit my words', () => actions.walkGo('hero'), 'walk-hero-edit'));
    if (actions.walkSketching()) {
      return {
        title: 'Sketching your character...',
        nodes: [quote, h('div', { class: 'g-matching' }, h('span', { class: 'g-spinner g-spinner-big', 'aria-hidden': 'true' }), h('p', { role: 'status' }, 'About 10 seconds.'))],
        next: 'Skip'
      };
    }
    const pics = s.pics || [];
    const can = Boolean(state.sketches && state.sketches.on);
    const again = (label) => (can ? link(label, () => actions.walkSketch({ more: pics.length > 0 }), 'walk-sketch-more') : null);
    const changed = pics.length > 0 && s.words !== words;
    const why = s.why ? WHY_NOT[s.why] || WHY_NOT.failed : null;
    const card = (src, i) => {
      const on = src === s.pick;
      return h('button', { type: 'button', id: `walk-sketch-${i}`, class: `g-walk-look g-walk-sketch${on ? ' is-on' : ''}`, 'aria-pressed': on ? 'true' : 'false', 'aria-label': `Sketch ${i + 1}`, on: { click: () => actions.walkSketchPick(i) } },
        h('img', { src, alt: '' }), on ? h('span', { class: 'g-walk-tick', 'aria-hidden': 'true' }, '✓') : null);
    };
    const kept = s.pick && !pics.includes(s.pick);
    return {
      title: pics.length ? 'Which one is closest?' : 'Sketch your character',
      help: pics.length ? 'Pick one for your design document. They are quick AI sketches, not final art.' : null,
      nodes: [
        quote,
        why ? h('p', { class: 'g-notice g-notice-warn g-ai-line', role: 'status' }, why.text, ' ', why.again && can ? again('Try again') : null) : null,
        changed && !why ? h('p', { class: 'g-notice g-ai-line' }, 'You changed the words since these were drawn. ', again(`Draw ${n} new ones`)) : null,
        s.original && pics.length ? h('p', { class: 'g-meta-line' }, 'These are an original character in that role, not the one you named.') : null,
        pics.length ? h('div', { class: 'g-walk-looks g-walk-sketches', role: 'group', 'aria-label': 'Sketches' }, ...pics.map(card)) : null,
        kept ? h('div', { class: 'g-walk-kept' }, h('img', { src: s.pick, alt: 'The sketch you picked before' }), h('span', {}, 'Your pick so far. Choose a new one to replace it.')) : null,
        pics.length && !changed && !why ? h('p', { class: 'g-meta-line' }, again(`Try ${n} more`)) : null,
        !pics.length && !why ? h('p', {}, button({ label: `Draw ${n} sketches`, onClick: () => actions.walkSketch() })) : null
      ],
      next: s.pick ? null : 'Skip'
    };
  }
};

const NUMBER = { 3: 'three', 4: 'four', 5: 'five', 6: 'six', 8: 'eight' };
/** Why there are no sketches, in one plain line each. */
const WHY_NOT = {
  off: { text: 'Sketches are switched off at the moment. Your words still go in the document.' },
  person: { text: 'We don\'t draw real people. Describe someone made up, or go on without a sketch.' },
  unsafe: { text: 'We can\'t draw that. Change the words, or go on without a sketch.' },
  age: { text: 'That doesn\'t suit the age rating you chose. Change the words, or go on without a sketch.' },
  daily: { text: 'Forge has drawn all its sketches for today. Try tomorrow, or go on without one.' },
  visitor: { text: 'You have had all your sketches for today. Try tomorrow, or go on without one.' },
  empty: { text: 'Say a little more about them first.' },
  grid: { text: 'The sketches didn\'t come out right, even on a second try.', again: true },
  busy: { text: 'A lot of sketches at once. Wait a minute.', again: true },
  failed: { text: 'The AI didn\'t answer, so there are no sketches.', again: true }
};
