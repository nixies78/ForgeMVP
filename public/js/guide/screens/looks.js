/**
 * Screens - How you win (#/win) and Part 2, How it looks (2026-12-06, support/win-condition-proposal.md and
 * support/art-style-route-proposal.md, both approved by Edward).
 *
 * Quick route: Art style family (#/artfamily) -> Art style (#/artstyle) -> Colours (#/colours) -> How it looks (#/look),
 * a page of eight best-guess cards. Every card opens its own page (Light, Characters, World, Menus, HUD, HUD contents,
 * Finish, and the style and colour pages again), so anyone who wants detail has it and nobody else is asked.
 *
 * Every choice has a best guess, marked "Best guess" until the creator picks (design-looks.js lookGuess). A brand sets
 * the art style, the colours and the characters itself: those cards are shown locked, "Set by <brand>". Every art style
 * and a few other choices carry a tag for how they work in UEFN: Ready in UEFN, Needs custom work, Hard in UEFN.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { shapeIcon, lookIcon, lookPicture } from '../choice-icon.js';
import { VALUE_LABELS, winsFor, winGuess, typeDefaults, isRealBrand } from '../../design-record.js';
import {
  lookEntry, lookList, familiesFor, stylesIn, lookGuess, hudList, hudGuess, paletteColours, ownPalette, readabilityWarning, RATING_LABELS, PALETTE_ROLES
} from '../../design-looks.js';
import { settingEntry } from '../../gdd-library.js';
import { recordFromState } from '../state.js';

const DAGGER = 'Depends on a post-process effect we have not yet tried in a test island.';

/** The small UEFN tag: green Ready, amber Needs custom work, red Hard. A dagger marks an untested post-process effect. */
export function uefnTag(item) {
  if (!item || !RATING_LABELS[item.uefn]) return null;
  return h('span', { class: `g-uefn-tag is-${item.uefn}`, title: item.test ? DAGGER : null }, RATING_LABELS[item.uefn], item.test ? ' †' : '');
}

const typeName = (ctx) => ((ctx.lib.gameType || {})[ctx.state.gameTypeKey] || {}).label || (ctx.data.gameTypes[ctx.state.gameTypeKey] || {}).label || 'this game type';
const brandLabel = (ctx) => ((ctx.data.brands || []).find((b) => b.id === ctx.state.brandKey) || {}).label || 'the brand';
const asRecord = (ctx) => ({ ...recordFromState(ctx.state), confirmed: { ...ctx.state.design.confirmed } });

/* ------------------------------------------------------------------------------------------------ */
/* A page of tiles: one pick moves on                                                                */
/* ------------------------------------------------------------------------------------------------ */

/**
 * A page of picture tiles in labelled rows, like the tone page: the best guess at the top with "Use this", the rows
 * below, and the line for the tile under the pointer or focus underneath. `groups` is [{ id, label, items }], each item
 * { id, label, line, uefn, test, extra } and `art(item)` its picture. One pick per drawn page.
 */
function tilePage(ctx, o) {
  const { actions } = ctx;
  const explainOf = (it) => [`${it.label}: ${it.line}`, RATING_LABELS[it.uefn] ? `${RATING_LABELS[it.uefn]}${it.test ? ' †' : ''}.` : '', it.extra || ''].filter(Boolean).join(' ');
  const items = o.groups.flatMap((g) => g.items);
  const guess = items.find((it) => it.id === o.guessId) || null;
  const current = o.chosenId ? items.find((it) => it.id === o.chosenId) : null;
  const prompt = o.prompt || 'Point at one to read what it means.';
  const line = h('p', { class: 'g-tone-explain', id: 'g-look-explain', 'aria-live': 'polite' }, current ? explainOf(current) : prompt);
  const rest = () => (line.textContent = current ? explainOf(current) : prompt);
  let leaving = false;
  const pick = (id, node) => {
    if (leaving) return;
    leaving = true;
    if (node) node.classList.add('is-selected');
    o.onPick(id);
  };
  const tile = (it) => {
    const isChosen = it.id === o.chosenId;
    const node = h(
      'button',
      {
        type: 'button',
        class: `g-tone-tile${o.pictures || o.stack ? ' is-pic' : ''}${isChosen ? ' is-selected' : ''}`,
        'aria-pressed': isChosen ? 'true' : 'false',
        'aria-describedby': 'g-look-explain',
        'data-id': it.id,
        on: { mouseenter: () => (line.textContent = explainOf(it)), focus: () => (line.textContent = explainOf(it)), mouseleave: rest, blur: rest, click: () => pick(it.id, node) }
      },
      o.art(it),
      h('span', { class: 'g-tone-name' }, it.label),
      it.id === o.guessId && !isChosen ? h('span', { class: 'g-tone-usual' }, 'Best guess') : null,
      uefnTag(it),
      h('span', { class: 'g-sr-only' }, `. ${it.line}`)
    );
    return node;
  };
  const guessPanel =
    guess && !o.noGuessPanel
      ? h(
          'div',
          { class: 'g-tone-guess' },
          o.art(guess, 'g-tone-guess-icon'),
          h(
            'div',
            { class: 'g-tone-guess-text' },
            h('span', { class: 'g-tone-guess-kicker' }, `Best guess for ${typeName(ctx)}`),
            h('span', { class: 'g-tone-guess-name' }, guess.label),
            h('span', { class: 'g-tone-guess-line' }, guess.line)
          ),
          button({ label: 'Use this', variant: 'primary', iconName: 'arrow', onClick: () => pick(guess.id, null) })
        )
      : null;
  const familiesBox =
    h(
      'div',
      { class: `g-tone-families${o.pictures ? ' is-pics' : ''}`, role: 'group', 'aria-label': o.title },
      ...o.groups.map((g) =>
        h(
          'section',
          { class: 'g-tone-family', 'aria-labelledby': `g-look-group-${g.id}` },
          g.label ? h('h2', { class: 'g-tone-family-label', id: `g-look-group-${g.id}` }, h('span', {}, g.label)) : h('span'),
          h('div', { class: `g-tone-row${o.pictures ? ' is-pics' : ''}${o.stack ? ' is-pics is-wide' : ''}` }, ...g.items.map(tile))
        )
      )
    );
  /* The picture pages (art style families and styles) put the best guess beside the grid, so both can show bigger pictures. */
  return frag(
    eyebrow(o.eyebrow),
    pageTitle(o.title, { className: 'is-oneline' }),
    o.lead ? lead(o.lead) : null,
    o.pictures ? h('div', { class: 'g-pics-layout' }, guessPanel, familiesBox) : frag(guessPanel, familiesBox),
    line,
    o.footer || null,
    buttonRow([button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() })])
  );
}

/* ------------------------------------------------------------------------------------------------ */
/* How you win                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

export function renderWin(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const allowed = winsFor(lib, state.gameTypeKey, d);
  const guess = winGuess(lib, state.gameTypeKey, d);
  const wc = lib.winConditions;
  const byId = Object.fromEntries(wc.conditions.map((c) => [c.id, c]));
  const groups = wc.groups
    .map((g) => ({ id: g.id, label: g.label, items: g.conditions.filter((id) => allowed.includes(id)).map((id) => ({ id, label: VALUE_LABELS.win[id], line: byId[id].line })) }))
    .filter((g) => g.items.length);
  return tilePage(ctx, {
    eyebrow: 'How it plays · How you win',
    title: 'How does a player win?',
    groups,
    guessId: guess,
    chosenId: d.confirmed.win ? d.win : null,
    art: (it, cls) => shapeIcon('win', it.id, cls || 'g-tone-icon'),
    onPick: (id) => actions.choosePlay('win', id)
  });
}

/* ------------------------------------------------------------------------------------------------ */
/* Art style: a family, then a style in it                                                           */
/* ------------------------------------------------------------------------------------------------ */

export function renderArtFamily(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const ids = familiesFor(lib, d.camera);
  const items = ids.map((id) => {
    const f = lookEntry(lib, 'artFamily', id);
    return { id, label: f.label, line: `${f.line} Styles: ${f.styles.map((s) => lookEntry(lib, 'artStyle', s).label).join(', ')}.` };
  });
  const guess = lookGuess(lib, asRecord(ctx)).artFamily;
  const chosen = d.confirmed.artFamily ? d.artFamily : null;
  return tilePage(ctx, {
    eyebrow: 'How it looks · Art style',
    title: 'What should it look like?',
    groups: [{ id: 'families', label: '', items }],
    guessId: ids.includes(guess) ? guess : null,
    chosenId: chosen,
    pictures: true,
    art: (it, cls) => lookPicture('families', it.id, cls ? `${cls} g-pic` : 'g-pic'),
    onPick: (id) => actions.chooseArtFamily(id),
    prompt: 'Point at a family to read what it means.'
  });
}

export function renderArtStyle(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const family = lookEntry(lib, 'artFamily', d.artFamily);
  const ids = stylesIn(lib, d.artFamily, d.camera);
  const items = ids.map((id) => {
    const s = lookEntry(lib, 'artStyle', id);
    return { id, label: s.label, line: s.line, uefn: s.uefn, test: s.test, extra: s.takes };
  });
  const guess = lookGuess(lib, asRecord(ctx)).artStyle;
  return tilePage(ctx, {
    eyebrow: 'How it looks · Art style',
    title: family ? `Which kind of “${family.label}”?` : 'Which style?',
    groups: [{ id: 'styles', label: '', items }],
    guessId: ids.includes(guess) ? guess : null,
    chosenId: d.confirmed.artStyle ? d.artStyle : null,
    pictures: true,
    art: (it, cls) => lookPicture('styles', it.id, cls ? `${cls} g-pic` : 'g-pic'),
    onPick: (id) => actions.chooseArtStyle(id),
    footer: h('p', { class: 'g-meta-line' }, 'The tag says how it works in UEFN. Hard ones can still be picked: the design document says what you would get. † means it depends on an effect we have not tried in a test island yet.')
  });
}

/* ------------------------------------------------------------------------------------------------ */
/* Colours                                                                                           */
/* ------------------------------------------------------------------------------------------------ */

const strip = (colours) => h('span', { class: 'g-swatch-strip', 'aria-hidden': 'true' }, ...colours.map((c) => h('span', { class: 'g-swatch', style: `background:${c.hex}` })));

export function renderColours(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const place = settingEntry(lib, { setting: d.setting, settingText: d.settingText });
  const settingColours = place ? place.parts.palette : [];
  const style = lookEntry(lib, 'artStyle', d.artStyle) || {};
  const guessId = style.palette || 'setting';
  const chosen = d.confirmed.palette ? d.palette : null;
  const warnBox = h('p', { class: 'g-notice-text g-colour-warning', role: 'status', 'aria-live': 'polite' });
  const show = (colours) => (warnBox.textContent = readabilityWarning(colours));
  show(paletteColours(lib, d, settingColours));
  let leaving = false;
  const choose = (id, own) => {
    if (leaving) return;
    leaving = true;
    actions.chooseColours(id, own);
  };
  const options = lookList(lib, 'palette').filter((p) => !p.own);
  const card = (p) => {
    const colours = p.colours || settingColours;
    return h(
      'button',
      {
        type: 'button',
        class: `g-colour-card${p.id === chosen ? ' is-selected' : ''}`,
        'aria-pressed': p.id === chosen ? 'true' : 'false',
        'data-id': p.id,
        on: { mouseenter: () => show(colours), focus: () => show(colours), click: () => choose(p.id) }
      },
      strip(colours),
      h('span', { class: 'g-colour-name' }, p.label),
      h('span', { class: 'g-colour-line' }, p.line),
      p.id === guessId && p.id !== chosen ? h('span', { class: 'g-tone-usual' }, 'Best guess') : null
    );
  };
  /* Pick your own: six colour inputs, starting from what is in use now. */
  const startFrom = paletteColours(lib, d, settingColours);
  const inputs = PALETTE_ROLES.map((role, i) => h('input', { type: 'color', class: 'g-colour-input', 'aria-label': `${role} colour`, value: (ownPalette(d.paletteOwn) || startFrom.map((c) => c.hex))[i] || '#808080' }));
  const own = h(
    'div',
    { class: `g-colour-own${d.palette === 'own' ? ' is-selected' : ''}` },
    h('span', { class: 'g-colour-name' }, 'Pick your own'),
    h('span', { class: 'g-colour-line' }, 'Change any of the six: ground, structure, light, signal, objective, danger.'),
    h('span', { class: 'g-colour-inputs' }, ...inputs),
    button({ label: 'Use these', variant: 'primary', onClick: () => choose('own', inputs.map((i) => i.value.toUpperCase()).join(',')) })
  );
  return frag(
    eyebrow('How it looks · Colours'),
    pageTitle('Which colours?', { className: 'is-oneline' }),
    lead(style.palette ? 'The art style sets the colours for you, but you can still change them.' : 'Start from the setting’s colours, or pick a mood. The six colours are used for the ground, the buildings, the light, signs, the goal and the danger.'),
    h('div', { class: 'g-colour-grid' }, ...options.map(card), own),
    warnBox,
    buttonRow([button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() })])
  );
}

/* ------------------------------------------------------------------------------------------------ */
/* How it looks: eight cards                                                                         */
/* ------------------------------------------------------------------------------------------------ */

export function renderLook(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const c = d.confirmed;
  const m = (f) => Boolean(c[f] || c.look);
  state.fromLook = false;
  state.lookTour = null;
  const brand = isRealBrand(state.brandKey);
  const place = settingEntry(lib, { setting: d.setting, settingText: d.settingText });
  const colours = paletteColours(lib, d, place ? place.parts.palette : []);
  const hudCount = hudList(d.hudContents).length;
  const cards = [
    { id: 'artfamily', label: 'Art style', field: 'artStyle', locked: brand, art: () => lookPicture('styles', d.artStyle, 'g-look-pic'), entry: lookEntry(lib, 'artStyle', d.artStyle), mine: m('artStyle') },
    { id: 'colours', label: 'Colours', field: 'palette', locked: brand, art: () => strip(colours), entry: lookEntry(lib, 'palette', d.palette), mine: m('palette'), name: (e) => (e && e.id === 'setting' ? 'The setting’s colours' : e && e.label) },
    { id: 'light', label: 'Light', field: 'light', prefix: 'l', entry: lookEntry(lib, 'light', d.light), mine: m('light'), sub: (lookEntry(lib, 'fog', d.fog) || {}).label },
    { id: 'characters', label: 'Characters', field: 'characters', prefix: 'c', locked: brand, entry: lookEntry(lib, 'characters', d.characters), mine: m('characters'), sub: `Players: ${((lookEntry(lib, 'outfit', d.outfit) || {}).label || '').replace('Players keep their own Fortnite outfit', 'own outfit')}` },
    { id: 'buildworld', label: 'World', field: 'worldBuild', prefix: 'w', entry: lookEntry(lib, 'worldBuild', d.worldBuild), mine: m('worldBuild') },
    { id: 'menus', label: 'Menus', field: 'menus', prefix: 'm', entry: lookEntry(lib, 'menus', d.menus), mine: m('menus') },
    { id: 'hud', label: 'HUD', field: 'hudAmount', prefix: 'h', entry: lookEntry(lib, 'hudAmount', d.hudAmount), mine: m('hudAmount'), sub: `${hudCount} shown` },
    { id: 'finish', label: 'Finish', field: 'finish', prefix: 'f', entry: lookEntry(lib, 'finish', d.finish), mine: m('finish') }
  ];
  const card = (k) => {
    const e = k.entry;
    const name = k.name ? k.name(e) : e && e.label;
    const picture = k.art ? k.art() : lookIcon(k.prefix, d[k.field], 'g-look-icon');
    const body = [
      h('span', { class: 'g-look-card-label' }, k.label),
      h('span', { class: 'g-look-card-art' }, picture),
      h('span', { class: 'g-look-card-name' }, k.locked ? `Set by ${brandLabel(ctx)}` : name || 'Choose one'),
      k.sub && !k.locked ? h('span', { class: 'g-look-card-sub' }, k.sub) : null,
      !k.locked ? uefnTag(e) : null,
      !k.locked && !k.mine ? h('span', { class: 'g-tone-usual' }, 'Best guess') : null
    ];
    if (k.locked) return h('div', { class: 'g-look-card is-locked', 'data-card': k.id }, ...body);
    return h('button', { type: 'button', class: 'g-look-card', 'data-card': k.id, 'aria-label': `${k.label}: ${name || 'not chosen'}. Change`, on: { click: () => actions.openLook(k.id) } }, ...body);
  };
  return frag(
    eyebrow('Part 2 · How it looks'),
    pageTitle('How the game looks', { className: 'is-oneline' }),
    lead('Every one starts as a best guess for your kind of game. Click one to change it.'),
    h('div', { class: 'g-look-grid' }, ...cards.map(card)),
    buttonRow(
      [
        button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        h('span', { class: 'g-btnrow-group' },
          button({ label: 'Go through each one', onClick: () => actions.startLookTour() }),
          button({ label: c.look ? 'Continue' : 'These look right', variant: 'primary', iconName: 'arrow', onClick: () => actions.confirmLook() }))
      ],
      { between: true }
    )
  );
}

/* ------------------------------------------------------------------------------------------------ */
/* The detail pages                                                                                  */
/* ------------------------------------------------------------------------------------------------ */

/** A one-row-or-more page for a look field: the field's choices in one group, one pick moves on. */
function simplePage(ctx, { field, prefix, eyebrowText, title, collection = field, groups = null, prompt }) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const guess = lookGuess(lib, asRecord(ctx))[field];
  const entries = lookList(lib, field);
  const items = entries.map((e) => ({ id: e.id, label: e.label, line: e.line, uefn: RATING_LABELS[e.uefn] ? e.uefn : null, test: e.test, extra: e.recipe || (e.uefn && !RATING_LABELS[e.uefn] ? `UEFN: ${e.uefn}` : '') }));
  return tilePage(ctx, {
    eyebrow: `How it looks · ${eyebrowText}`,
    title,
    groups: groups ? groups(items) : [{ id: field, label: '', items }],
    guessId: guess,
    chosenId: d.confirmed[field] ? d[field] : null,
    stack: items.some((i) => i.uefn),
    art: (it, cls) => lookIcon(prefix, it.id, cls || 'g-tone-icon'),
    onPick: (id) => actions.chooseLook(field, id),
    prompt
  });
}

export function renderLightPage(ctx) {
  const d = ctx.state.design;
  const { actions, lib } = ctx;
  const page = simplePage(ctx, { field: 'light', prefix: 'l', eyebrowText: 'Light', title: 'What time of day, and how bright?' });
  /* The fog row sits under the light tiles: none, light, heavy. */
  const fogs = lookList(lib, 'fog');
  const row = h(
    'div',
    { class: 'g-fog-row', role: 'group', 'aria-label': 'Fog' },
    h('span', { class: 'g-fog-label' }, 'Fog'),
    ...fogs.map((f) =>
      h('button', { type: 'button', class: `g-fog-pill${d.fog === f.id ? ' is-selected' : ''}`, 'aria-pressed': d.fog === f.id ? 'true' : 'false', title: f.line, on: { click: () => actions.chooseLook('fog', f.id, { stay: true }) } }, f.label, d.fog === f.id && !d.confirmed.fog ? h('span', { class: 'g-option-marker g-guess' }, 'Best guess') : null)
    )
  );
  const explain = page.querySelector('#g-look-explain');
  explain.before(row);
  return page;
}

export const renderBuildWorld = (ctx) =>
  simplePage(ctx, { field: 'worldBuild', prefix: 'w', eyebrowText: 'World', title: 'What is the world built from?' });
export const renderMenus = (ctx) =>
  simplePage(ctx, { field: 'menus', prefix: 'm', eyebrowText: 'Menus', title: 'What should the menus look like?' });
export const renderFinish = (ctx) =>
  simplePage(ctx, { field: 'finish', prefix: 'f', eyebrowText: 'Finish', title: 'What finish should the picture have?' });
export const renderHud = (ctx) => {
  const page = simplePage(ctx, { field: 'hudAmount', prefix: 'h', eyebrowText: 'HUD', title: 'How much should be on screen?' });
  page.querySelector('#g-look-explain').after(h('p', { class: 'g-meta-line' }, 'The crosshair and the game-mode panel cannot be hidden in UEFN, whatever you pick.'));
  return page;
};

/** HUD contents: tick several; the best guess comes from how the game is won, who plays and how they control it. */
export function renderHudContents(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const rec = asRecord(ctx);
  const guess = hudGuess(lib, rec);
  const on = new Set(hudList(d.hudContents));
  const groups = [
    ['The built-in HUD', ['health', 'shields', 'ammo-items', 'minimap']],
    ['How the match is going', ['score', 'team-scores', 'timer', 'round', 'players-left']],
    ['The goal', ['objective-marker', 'progress', 'money', 'level']],
    ['Other', ['lap-position', 'speed', 'wave', 'personal-best', 'interaction-prompts']]
  ];
  const line = h('p', { class: 'g-tone-explain', id: 'g-look-explain', 'aria-live': 'polite' }, 'Tick what the player needs to see to play and to win, and nothing more.');
  const tile = (id) => {
    const e = lookEntry(lib, 'hudContents', id);
    const isOn = on.has(id);
    return h(
      'button',
      {
        type: 'button',
        class: `g-tone-tile${isOn ? ' is-selected' : ''}`,
        'aria-pressed': isOn ? 'true' : 'false',
        'data-id': id,
        on: { mouseenter: () => (line.textContent = `${e.label}: ${e.line} Drawn by: ${e.device}.`), focus: () => (line.textContent = `${e.label}: ${e.line} Drawn by: ${e.device}.`), click: () => actions.toggleHud(id) }
      },
      lookIcon('e', id, 'g-tone-icon'),
      h('span', { class: 'g-tone-name' }, e.label),
      guess.includes(id) && !d.confirmed.hudContents ? h('span', { class: 'g-tone-usual' }, 'Best guess') : null,
      h('span', { class: 'g-xp-tick', 'aria-hidden': 'true' }, isOn ? '✓' : '')
    );
  };
  return frag(
    eyebrow('How it looks · HUD contents'),
    pageTitle('What does the player need to see?', { className: 'is-oneline' }),
    h('div', { class: 'g-tone-families' }, ...groups.map(([label, ids], i) => h('section', { class: 'g-tone-family' }, h('h2', { class: 'g-tone-family-label' }, h('span', {}, label)), h('div', { class: 'g-tone-row' }, ...ids.map(tile))))),
    line,
    buttonRow(
      [
        button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        button({ label: 'Done', variant: 'primary', iconName: 'arrow', onClick: () => actions.finishLookPage() })
      ],
      { between: true }
    )
  );
}

/** Characters: the players (their outfit) and the characters you add, two rows, then Done. */
export function renderCharacters(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const noPlayer = d.camera === 'no-character';
  const rec = asRecord(ctx);
  const guess = lookGuess(lib, rec);
  const line = h('p', { class: 'g-tone-explain', id: 'g-look-explain', 'aria-live': 'polite' }, 'Point at one to read what it means.');
  const tileFor = (field, prefix, it) => {
    const e = lookEntry(lib, field, it);
    const isOn = d[field] === it;
    const text = [`${e.label}: ${e.line}`, RATING_LABELS[e.uefn] ? `${RATING_LABELS[e.uefn]}.` : '', e.business || '', field === 'outfit' && e.id !== 'own-outfit' ? 'Epic’s Developer Rules apply.' : ''].filter(Boolean).join(' ');
    return h(
      'button',
      {
        type: 'button',
        class: `g-tone-tile is-pic${isOn ? ' is-selected' : ''}`,
        'aria-pressed': isOn ? 'true' : 'false',
        'data-id': it,
        on: { mouseenter: () => (line.textContent = text), focus: () => (line.textContent = text), click: () => actions.chooseLook(field, it, { stay: true }) }
      },
      field === 'outfit' ? shapeIcon('outfit', it, 'g-tone-icon') : lookIcon(prefix, it, 'g-tone-icon'),
      h('span', { class: 'g-tone-name' }, e.label),
      guess[field] === it && !d.confirmed[field] ? h('span', { class: 'g-tone-usual' }, 'Best guess') : null,
      it === 'custom-everyone' ? h('span', { class: 'g-uefn-tag is-business' }, 'Business') : null,
      uefnTag(e)
    );
  };
  const outfit = lookEntry(lib, 'outfit', d.outfit) || {};
  return frag(
    eyebrow('How it looks · Characters'),
    pageTitle('Who is in the game, and what do they look like?', { className: 'is-oneline' }),
    h(
      'div',
      { class: 'g-tone-families' },
      h('section', { class: 'g-tone-family' }, h('h2', { class: 'g-tone-family-label' }, h('span', {}, 'The players')), h('div', { class: 'g-tone-row is-pics is-wide' }, ...Object.keys(lib.looks.outfits).map((id) => tileFor('outfit', 's', id)))),
      noPlayer ? null : h('section', { class: 'g-tone-family' }, h('h2', { class: 'g-tone-family-label' }, h('span', {}, 'Characters you add')), h('div', { class: 'g-tone-row is-pics is-wide' }, ...Object.keys(lib.looks.characters).map((id) => tileFor('characters', 'c', id))))
    ),
    outfit.business
      ? h('p', { class: 'g-notice-text g-business-line' }, h('strong', {}, 'Business. '), outfit.business, ' ', h('a', { href: 'https://legal.epicgames.com/fortnite/developer-rules', target: '_blank', rel: 'noopener' }, 'Fortnite Developer Rules'), '.')
      : null,
    line,
    buttonRow(
      [
        button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        button({ label: 'Done', variant: 'primary', iconName: 'arrow', onClick: () => actions.finishLookPage() })
      ],
      { between: true }
    )
  );
}
