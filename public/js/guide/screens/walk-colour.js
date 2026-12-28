/**
 * Screens - the Colours page of the design walk (2026-12-28, Edward: "pick the colors manually ... have a demo of how it would look on the
 * menus, a HUD"). One large mock-up and all four small ones follow every click: palettes on one side, lettering under them. Drawn live by the UI
 * kit code over the scene pictures, so nothing is made or paid for.
 */

import { h } from '../dom.js';
import { createScene } from '../../style/scene.js';
import { ROLES8, rolesOfEntry } from '../../style/palette-logic.js';
import { LETTERING_SHOWN, fontStack, letteringById, letteringCss, letteringStyle } from '../../lettering.js';
import { MOCK_VIEWS, inksOf, paperInksOf } from '../../mock-screens.js';
import { colourChoices } from '../walk.js';
import { recordFromState } from '../state.js';

const loaded = new Set();
/** The faces on show, from Google Fonts. Offline, the mock-ups keep their fall-back faces. */
function loadLettering(pairs) {
  const href = letteringCss(pairs);
  if (!href || loaded.has(href) || typeof document === 'undefined') return;
  loaded.add(href);
  document.head.append(h('link', { rel: 'stylesheet', href, 'data-lettering': '1' }));
}

/** Kept between redraws of the page, so a click changes the colours in place and nothing flashes. */
let stage = null;
function scenes() {
  if (stage) return stage;
  const make = () => { const host = h('div', {}); return { host, scene: createScene(host, { tabs: false, label: false }) }; };
  stage = { big: make(), small: MOCK_VIEWS.map(([id, label]) => ({ id, label, ...make() })) };
  return stage;
}

export function colourPage({ state, actions, lib }) {
  const d = state.design;
  const c = colourChoices(lib, state, recordFromState(state));
  const P = lib.looks.palettes;
  const picked = (d.confirmed || {}).palette && P[d.palette] && P[d.palette].colors ? d.palette : null;
  const shown = picked || c.first;
  const roles = rolesOfEntry(P[shown]);
  const pair = letteringById(d.lettering) || c.pairs[0];
  const pairs = state.lettersAll ? c.pairs : [...new Set([...c.pairs.slice(0, LETTERING_SHOWN), pair])];
  loadLettering(pairs);

  const view = MOCK_VIEWS.some(([id]) => id === state.mockView) ? state.mockView : 'splash';
  const all = scenes();
  const over = {
    roles, kit: c.kit, minimap: c.game.map, els: c.game.els, chips: c.game.chips, figure: false,
    model: { lettering: letteringStyle(pair), inks: inksOf(roles), paperInks: paperInksOf(roles), goal: c.game.goal || undefined, chips: c.game.chips.length > 0, prompt: c.game.prompt, combat: c.game.combat, board: c.game.board, results: { done: c.game.done, rows: c.game.rows }, gameName: String(state.gameName || '').trim() || 'Your game' }
  };
  /* The title, the menu and the results stand in front of the view from the ground, whatever the game's own camera is. */
  const eye = { ...c.record, camera: 'no-character' };
  const draw = (scene, id) => scene.update(lib, id === 'play' ? c.record : eye, { ...over, view: id, model: { ...over.model, camera: undefined, ...(id === 'play' ? {} : { camera: 'none' }) } });
  draw(all.big.scene, view);
  all.big.scene.stage.setAttribute('aria-label', `${MOCK_VIEWS.find(([id]) => id === view)[1]} in the colours of ${P[shown].label}, with ${pair.label.toLowerCase()} lettering`);
  for (const s of all.small) draw(s.scene, s.id);

  const tabs = h('div', { class: 'g-mock-tabs', role: 'group', 'aria-label': 'Screens' }, ...all.small.map((s) => h('button', {
    type: 'button', id: `walk-mock-${s.id}`, class: `g-mock-tab${s.id === view ? ' is-on' : ''}`, 'aria-pressed': s.id === view ? 'true' : 'false', on: { click: () => actions.walkPlaceShow({ mockView: s.id }) }
  }, s.host, h('span', {}, s.label))));

  const palette = (id) => h('button', { type: 'button', id: `walk-colour-${id}`, class: `g-pal${id === picked ? ' is-selected' : ''}`, 'data-palette': id, 'aria-pressed': id === picked ? 'true' : 'false', title: P[id].line, on: { click: () => actions.walkColour(id) } },
    h('span', { class: 'g-pal-strip', 'aria-hidden': 'true' }, ...ROLES8.map((r) => h('i', { style: `background:${P[id].colors[r]}` }))),
    h('span', { class: 'g-pal-name' }, P[id].label),
    id === c.first ? h('span', { class: 'g-tone-usual' }, 'Suggested') : null);
  const ids = state.coloursAll ? [...c.ids, ...c.every.filter((id) => !c.ids.includes(id))] : c.ids;
  const more = (label, what, id) => h('button', { type: 'button', id, class: 'g-link-button', on: { click: () => actions.walkPlaceShow(what) } }, label);
  const letter = (x) => h('button', { type: 'button', id: `walk-letter-${x.id}`, class: `g-letter${x.id === d.lettering ? ' is-on' : ''}`, 'data-letter': x.id, 'aria-pressed': x.id === d.lettering ? 'true' : 'false', on: { click: () => actions.walkLettering(x.id) } },
    h('span', { class: 'g-letter-big', 'aria-hidden': 'true', style: `font-family:${fontStack(x.title)};font-weight:${x.weight};font-size:${(1.7 * x.size).toFixed(2)}rem;text-transform:${x.caps ? 'uppercase' : 'none'};font-style:${x.slant ? 'italic' : 'normal'}` }, 'Play now'),
    h('span', { class: 'g-letter-name' }, x.label),
    x === c.pairs[0] ? h('span', { class: 'g-tone-usual' }, 'Suggested') : null);

  return {
    title: 'Pick your colours',
    need: 'Pick your colours to go on',
    nodes: [h('div', { class: 'g-colour' },
      h('div', { class: 'g-colour-see' },
        h('div', { class: 'g-colour-big' }, all.big.host),
        tabs,
        h('p', { class: 'g-meta-line', 'aria-live': 'polite', id: 'walk-colour-now' }, picked ? `${P[shown].label}, ${pair.label.toLowerCase()} lettering.` : `Shown in ${P[shown].label}. Click any colours to try them.`)),
      h('div', { class: 'g-colour-pick' },
        h('h2', { class: 'g-walk-h2', id: 'walk-colours-title' }, 'Colours'),
        h('div', { class: 'g-pal-grid', role: 'group', 'aria-labelledby': 'walk-colours-title' }, ...ids.map(palette)),
        h('p', { class: 'g-meta-line' }, more(state.coloursAll ? 'Show fewer' : `See all ${c.every.length}`, { coloursAll: !state.coloursAll }, 'walk-colours-all')),
        h('h2', { class: 'g-walk-h2', id: 'walk-letters-title' }, 'Lettering'),
        h('div', { class: 'g-letters', role: 'group', 'aria-labelledby': 'walk-letters-title' }, ...pairs.map(letter)),
        h('p', { class: 'g-meta-line' }, more(state.lettersAll ? 'Show fewer' : `See all ${c.pairs.length}`, { lettersAll: !state.lettersAll }, 'walk-letters-all'))))]
  };
}
