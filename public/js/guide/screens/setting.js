/**
 * Screen - Setting: the world an original game is set in (design record C1).
 *
 * Only for an original game: a brand game is set in the brand's own world, so the brand screen's choice
 * skips this one (design-record decision 3, "one or the other").
 *
 * Two pages, one step (2026-12-05, Edward: "add a category page above this and then go into a subcategory"):
 *   #/setting          nine groups (Modern day, Nature and wild places, ...), plus "Not sure yet" and
 *                      "Describe your own";
 *   #/setting/<group>  that group's settings, as the same picture cards the screen always had.
 * The groups and their settings are public/data/library/setting-groups.json. Every setting has a library entry:
 * reviewed (settings.json) or drafted (settings-drafted.json, marked "Draft" in dev mode only). The randomiser
 * keeps its own short list and never reads the groups (offeredIds: `settings` vs `settingChoices`).
 *
 * 2026-12-21 (the tested lists, world-lists.js): the groups are the 7 groups of the 50 tested settings, each card reusing the
 * picture of the Forge place that maps to it. The AI's best guesses (up to three) come first as cards of their own. Picking a
 * setting keeps the Forge place where one place is the whole setting (world-lists.js placeForSetting).
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, choice, eyebrow, lead, pageTitle } from '../render/ui.js';
import { offeredIds, settingGroupOf } from '../../design-record.js';
import { OPEN_SETTING, OWN_SETTING } from '../../gdd-library.js';
import { worldOf, worldSettingOf, settingById } from '../../world-lists.js';

export const settingArt = (icon) => `concepts/_media/${icon}.webp`;

export function renderSetting(ctx) {
  const { data, state, lib } = ctx;
  if (worldOf(lib)) return renderWorld(ctx);
  const offered = offeredIds(lib, { devMode: state.devMode, dataset: data });
  const groups = (lib.settingGroups || [])
    .map((g) => ({ ...g, settings: g.settings.filter((s) => offered.settingChoices.has(s.id)) }))
    .filter((g) => g.settings.length);
  const group = groups.find((g) => g.id === state.settingGroup) || null;
  /* The trail names the group on its own page (state.js trailFor). */
  state.settingGroupLabel = group ? group.label : null;
  return group ? renderGroup(ctx, group) : renderGroups(ctx, groups, offered);
}

/** Page one: the groups, then "Not sure yet" and "Describe your own" sharing the last cell. */
function renderGroups(ctx, groups, offered) {
  const { state, actions, lib } = ctx;
  const chosen = state.design.setting;
  const chosenGroupId = (settingGroupOf(lib, chosen) || {}).id || null;
  const ownOpen = state.settingOwnOpen || chosen === OWN_SETTING;

  const extras = h(
    'div',
    { class: 'g-setting-extras' },
    offered.settingChoices.has(OPEN_SETTING)
      ? extraTile({
          label: 'Not sure yet',
          line: 'Decide later; build in the familiar look.',
          selected: chosen === OPEN_SETTING,
          onSelect: () => actions.chooseSetting(OPEN_SETTING)
        })
      : null,
    offered.settingChoices.has(OWN_SETTING)
      ? extraTile({
          label: 'Describe your own',
          line: 'A place not on the list.',
          selected: chosen === OWN_SETTING,
          expanded: ownOpen,
          onSelect: () => {
            state.settingOwnOpen = !ownOpen;
            state.settingOwnFocus = state.settingOwnOpen;
            actions.go({ screen: 'setting' }, { replace: true });
          }
        })
      : null
  );

  return frag(
    eyebrow('Setting'),
    pageTitle('Where is it set?', { className: 'is-oneline g-setting-title' }),
    lead('Pick the kind of place, then the place. It sets the look, the colours and the sound.'),
    h(
      'div',
      { class: 'g-setting-grid g-setting-groups' },
      ...groups.map((g) =>
        choice({
          label: g.label,
          description: g.id === chosenGroupId ? `Chosen: ${(g.settings.find((s) => s.id === chosen) || {}).label || ''}` : g.line,
          art: { src: settingArt(g.icon) },
          selected: g.id === chosenGroupId,
          onSelect: () => actions.openSettingGroup(g.id)
        })
      ),
      extras
    ),
    /* The text box shares the row with Back, so opening it does not push the page past the window. It is the
     * step's footer like any other, so it pins to the foot of the window too (is-sticky, guide.css). */
    h('div', { class: 'g-setting-foot is-sticky' }, button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }), ownOpen ? ownForm(ctx) : null)
  );
}

/** A small tile in the shared last cell. */
function extraTile({ label, line, selected, expanded, onSelect }) {
  const props = { type: 'button', class: `g-setting-extra${selected ? ' is-selected' : ''}`, 'aria-pressed': selected ? 'true' : 'false' };
  if (expanded !== undefined) props['aria-expanded'] = expanded ? 'true' : 'false';
  const el = h('button', props, h('span', { class: 'g-setting-extra-label' }, label, selected ? h('span', { class: 'g-choice-marker' }, '✓') : null), h('span', { class: 'g-setting-extra-line' }, line));
  el.addEventListener('click', onSelect);
  return el;
}

/** "Describe your own": one line of text, kept in the record as settingText. */
function ownForm(ctx) {
  const { state, actions } = ctx;
  const current = state.design.setting === OWN_SETTING ? state.design.settingText || '' : '';
  const input = h('input', {
    type: 'text',
    id: 'g-setting-own',
    class: 'g-input',
    maxlength: '80',
    value: current,
    placeholder: 'For example: a floating market above the clouds',
    autocomplete: 'off',
    'aria-label': 'Where is your game set? In your own words'
  });
  const use = () => {
    const text = input.value.trim();
    if (!text) {
      input.focus();
      return;
    }
    state.settingOwnOpen = false;
    actions.chooseSetting(OWN_SETTING, text);
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      use();
    }
  });
  /* Opened from its tile: the box takes the focus, so the creator can type at once. */
  if (state.settingOwnFocus) {
    state.settingOwnFocus = false;
    setTimeout(() => input.focus(), 0);
  }
  return h(
    'div',
    { class: 'g-setting-own' },
    h('div', { class: 'g-setting-own-row' }, input, button({ label: 'Use this', variant: 'primary', iconName: 'arrow', onClick: use }))
  );
}

/** Page two: one group's settings. */
function renderGroup(ctx, group) {
  const { state, actions, lib } = ctx;
  return frag(
    eyebrow('Setting'),
    pageTitle(group.label, { className: 'is-oneline g-setting-title' }),
    lead('Pick the place your game is set in.'),
    h(
      'div',
      { class: 'g-setting-grid' },
      ...group.settings.map((s) => {
        const entry = lib.setting[s.id];
        return choice({
          label: s.label,
          description: s.line || firstSentence(entry.parts.direction),
          art: { src: settingArt(s.icon) },
          selected: state.design.setting === s.id,
          badges: state.devMode && entry.status !== 'reviewed' ? [{ text: 'Draft', tone: 'neutral' }] : [],
          onSelect: () => actions.chooseSetting(s.id)
        });
      })
    ),
    buttonRow([button({ label: 'All kinds of place', iconName: 'arrowLeft', onClick: () => actions.back() })], { sticky: true })
  );
}

export function firstSentence(text) {
  const match = String(text || '').match(/^.*?[.!?](\s|$)/);
  return match ? match[0].trim() : String(text || '');
}

/* ------------------------------ the tested settings (2026-12-21) ------------------------------ */

/** The settings to suggest first: the AI's guesses, then the setting of the place the description pointed at. */
export function settingGuesses(lib, design) {
  const out = [];
  const add = (id) => { if (id && settingById(lib, id) && !out.includes(id)) out.push(id); };
  for (const id of ((design && design.worldGuess) || {}).settings || []) add(id);
  add(worldSettingOf(lib, design));
  return out.slice(0, 3);
}

const settingCard = (ctx, s, { selected }) =>
  choice({
    label: s.label,
    description: s.line,
    meta: s.examples.length ? `Like ${s.examples.slice(0, 2).join(', ')}` : undefined,
    art: { src: settingArt(s.icon) },
    selected,
    onSelect: () => ctx.actions.chooseWorldSetting(s.id)
  });

function renderWorld(ctx) {
  const { state, lib } = ctx;
  const w = worldOf(lib);
  const group = w.settingGroups.find((g) => g.id === state.settingGroup) || null;
  state.settingGroupLabel = group ? group.label : null;
  const chosen = state.design.confirmed && state.design.confirmed.setting ? worldSettingOf(lib, state.design) : null;
  if (group) {
    return frag(
      eyebrow('Setting'),
      pageTitle(group.label, { className: 'is-oneline g-setting-title' }),
      lead('Pick the place your game is set in.'),
      h('div', { class: 'g-setting-grid' }, ...group.settings.map((id) => settingCard(ctx, w.settings[id], { selected: chosen === id }))),
      buttonRow([button({ label: 'All kinds of place', iconName: 'arrowLeft', onClick: () => ctx.actions.back() })], { sticky: true })
    );
  }
  const guesses = settingGuesses(lib, state.design);
  const chosenGroup = chosen ? w.settingGroups.find((g) => g.settings.includes(chosen)) : null;
  const ownOpen = state.settingOwnOpen || state.design.setting === OWN_SETTING && !state.design.worldSetting;
  const extras = h(
    'div',
    { class: 'g-setting-extras' },
    extraTile({ label: 'Not sure yet', line: 'Decide later; build in the familiar look.', selected: state.design.setting === OPEN_SETTING, onSelect: () => ctx.actions.chooseSetting(OPEN_SETTING) }),
    extraTile({
      label: 'Describe your own',
      line: 'A place not on the list.',
      selected: state.design.setting === OWN_SETTING && !state.design.worldSetting,
      expanded: ownOpen,
      onSelect: () => {
        state.settingOwnOpen = !ownOpen;
        state.settingOwnFocus = state.settingOwnOpen;
        ctx.actions.go({ screen: 'setting' }, { replace: true });
      }
    })
  );
  return frag(
    eyebrow('Setting'),
    pageTitle('Where is it set?', { className: 'is-oneline g-setting-title' }),
    guesses.length
      ? frag(
          lead('Our best guesses from what you told us. Pick one, or pick a kind of place below.'),
          h('div', { class: 'g-setting-grid g-setting-guesses', 'data-guesses': guesses.join(' ') }, ...guesses.map((id) => settingCard(ctx, w.settings[id], { selected: chosen === id }))),
          h('h2', { class: 'g-world-section' }, 'Every kind of place')
        )
      : lead('Pick the kind of place, then the place. It sets the look, the colours, the sound and the starter pack.'),
    h(
      'div',
      { class: 'g-setting-grid g-setting-groups' },
      ...w.settingGroups.map((g) =>
        choice({
          label: g.label,
          description: chosenGroup && g.id === chosenGroup.id ? `Chosen: ${w.settings[chosen].label}` : g.line,
          art: { src: settingArt(g.icon) },
          selected: Boolean(chosenGroup && g.id === chosenGroup.id),
          onSelect: () => ctx.actions.openSettingGroup(g.id)
        })
      ),
      extras
    ),
    h('div', { class: 'g-setting-foot is-sticky' }, button({ label: 'Back', iconName: 'arrowLeft', onClick: () => ctx.actions.back() }), ownOpen ? ownForm(ctx) : null)
  );
}
