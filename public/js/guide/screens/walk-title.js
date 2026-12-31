/**
 * Screens - the title page of the design walk (2026-12-31, the owner: "a page just for the title, where they need to justify the title and some
 * suggestions"). A name, why it is that name, and six names made from the whole idea, each with its reason (server/title-ideas.mjs). One that is picked
 * puts its reason in the box as a start. Nothing here is needed to go on. What is kept is in ../walk.js; the logo has the next page (walk-look.js).
 */
import { h } from '../dom.js';
import { I } from '../../look/icons.js';
import { node } from '../../look/draw.js';
import { nameSaid } from '../../doc-front.js';
import { MAX_NAME_WHY, walkOf } from '../walk.js';

/** As long as the logo's page takes. */
export const MAX_TITLE = 32;
const SAID = { off: 'AI is off, so there are no suggestions here.', unsafe: 'Forge can’t suggest names for this game.', busy: 'A lot of people are asking at once. Wait a minute, then try again.' };

export function titlePage(ctx) {
  const { state, actions } = ctx, d = state.design, w = walkOf(state);
  if (!d.nameAsked && !d.nameLooked) { d.nameLooked = true; if (!state.gameName) state.gameName = nameSaid(d.desc, d.playsLike).slice(0, MAX_TITLE); }
  actions.walkTitles();
  const list = () => (walkOf(state).titles || {}).list || [];

  const name = h('input', { type: 'text', id: 'g-name-input', class: 'bigin', maxlength: String(MAX_TITLE), placeholder: 'Type a name', autocomplete: 'off', spellcheck: 'false', on: { input: () => { actions.walkTitleType(name.value); mark(); }, keydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); why.focus(); } } } });
  name.value = state.gameName || '';
  const why = h('textarea', { id: 'walk-title-why', class: 'ttwhy', rows: '4', maxlength: String(MAX_NAME_WHY), 'aria-describedby': 'walk-title-note', placeholder: 'For example: it sounds like the last call at a bus stop, so you know it is late and somebody is about to be left behind.', on: { input: () => { actions.walkTitleWhy(why.value); mark(); } } });
  why.value = d.nameWhy || '';
  const nudge = h('p', { class: 'fine', id: 'walk-title-nudge', 'aria-live': 'polite' });

  const spot = h('div', { class: 'ttlist', role: 'group', 'aria-label': 'Suggested names' });
  const line = h('p', { class: 'fine ttsaid', role: 'status' });
  const more = h('button', { type: 'button', class: 'b2', id: 'walk-title-more', on: { click: () => actions.walkTitles({ more: true }) } }, node(I.i('refresh')), h('span', {}, 'More names'));
  let cards = [];
  function mark() {
    const now = String(state.gameName || '').trim();
    for (const [c, x] of cards) { const on = x.name === now; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    nudge.textContent = now && !String(d.nameWhy || '').trim() ? 'Can you say why? It helps you see if the name works, and your logo is made from it. You can also go on without.' : '';
  }
  /** Drawn on its own when the names come, so nobody typing loses their place. */
  function fill() {
    const all = list(), busy = actions.walkTitlesBusy(), said = (walkOf(state).titles || {}).why;
    cards = busy ? [] : all.map((x, i) => [h('button', { type: 'button', id: `walk-title-${i}`, class: 'tti', on: { click: () => actions.walkTitlePick(x.name) } }, h('b', {}, x.name), h('span', {}, x.why)), x]);
    spot.replaceChildren(...(busy ? [0, 1, 2, 3, 4, 5].map(() => h('div', { class: 'tti waiting', 'aria-hidden': 'true' })) : cards.map(([c]) => c)));
    line.textContent = busy ? 'Thinking of names for your game. About 20 seconds.' : said ? SAID[said] || 'No names came this time. Try again, or write your own.' : all.length ? 'Forge can’t check if a name is taken. Search for it before you use it.' : '';
    more.querySelector && more.querySelector('span') && (more.querySelector('span').textContent = all.length ? 'More names' : 'Suggest names');
    more.disabled = Boolean(busy || said === 'off' || said === 'unsafe');
    mark();
  }
  fill();
  ctx.onTitles = () => { if (spot.isConnected === false) return; fill(); };

  return {
    title: 'Name your game', help: 'Write your own, or start from a suggestion. You can also name it later.', cls: 'p7', ready: true,
    nodes: [h('div', { class: 'tt' },
      h('section', { class: 'card ttown' }, h('label', { for: 'g-name-input' }, h('b', {}, 'Your game is called')), name,
        h('label', { for: 'walk-title-why' }, h('b', {}, 'Why this name?')), h('p', { class: 'fine', id: 'walk-title-note' }, 'What does it tell players about your game, and why would they remember it?'), why, nudge),
      h('section', { class: 'ttside', 'aria-labelledby': 'walk-title-head' }, h('div', { class: 'tthead' }, h('h2', { id: 'walk-title-head' }, 'Suggestions'), more), spot, line))]
  };
}
