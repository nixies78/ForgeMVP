/**
 * Screens - How you win (#/win) and Part 2, How it looks (2026-12-06, support/win-condition-proposal.md and
 * support/art-style-route-proposal.md, both approved by Edward).
 *
 * Quick route: Art style family (#/artfamily) -> Art style (#/artstyle) -> Colours (#/colours) -> How it looks (#/look),
 * a page of eight best-guess cards. Every card opens its own page (Light, Characters, World, Menus, HUD, HUD contents,
 * Finish, and the style and colour pages again), so anyone who wants detail has it and nobody else is asked.
 *
 * Every choice has a best guess, marked "Best guess" until the creator picks (design-looks.js lookGuess). A brand sets
 * the art style, the colours and the characters itself: those cards are shown locked, "Set by <brand>".
 *
 * No UEFN tags on the choices (2026-12-08): the guide is for writing a solid design document for any game, so
 * nothing is marked as harder to build. What a choice takes in UEFN is still in the data, for the build notes.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { shapeIcon, lookIcon, lookPicture } from '../choice-icon.js';
import { VALUE_LABELS, winsFor, winGuess, typeDefaults, isRealBrand } from '../../design-record.js';
import {
  lookEntry, lookList, familiesFor, familyOfStyle, stylesIn, lookGuess, hudList, hudGuess, paletteColours, ownPalette, readabilityWarning, RATING_LABELS, PALETTE_ROLES
} from '../../design-looks.js';
import { settingEntry } from '../../gdd-library.js';
import { recordFromState } from '../state.js';
import { walkOf } from '../walk.js';
import { briefOf, briefTitles } from '../../look-brief.js';

const typeName = (ctx) => ((ctx.lib.gameType || {})[ctx.state.gameTypeKey] || {}).label || (ctx.data.gameTypes[ctx.state.gameTypeKey] || {}).label || 'this game type';
const brandLabel = (ctx) => ((ctx.data.brands || []).find((b) => b.id === ctx.state.brandKey) || {}).label || 'the brand';
export const asRecord = (ctx) => ({ ...recordFromState(ctx.state), confirmed: { ...ctx.state.design.confirmed } });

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
  return frag(
    eyebrow(o.eyebrow),
    pageTitle(o.title, { className: 'is-oneline' }),
    o.lead ? lead(o.lead) : null,
    ...tileParts(ctx, o),
    o.footer || null,
    buttonRow([button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() })], { sticky: true })
  );
}

/** The tiles of such a page, with the best guess and the line under them. `guess`: { id, label, line, art } when it is not one of the tiles. */
function tileParts(ctx, o) {
  const explainOf = (it) => `${it.label}: ${it.line}`;
  const items = o.groups.flatMap((g) => g.items);
  const guess = o.guess || items.find((it) => it.id === o.guessId) || null;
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
      it.id === o.guessId && !isChosen ? h('span', { class: 'g-tone-usual' }, o.guessWord || 'Best guess') : null,
      h('span', { class: 'g-sr-only' }, `. ${it.line}`)
    );
    return node;
  };
  const guessPanel =
    guess && !o.noGuessPanel
      ? h(
          'div',
          { class: 'g-tone-guess' },
          (guess.art || o.art)(guess, 'g-tone-guess-icon'),
          h(
            'div',
            { class: 'g-tone-guess-text' },
            h('span', { class: 'g-tone-guess-kicker' }, o.guessFrom || `Best guess for ${typeName(ctx)}`),
            h('span', { class: 'g-tone-guess-name' }, guess.label),
            h('span', { class: 'g-tone-guess-line' }, guess.line),
            o.guessNote ? h('span', { class: 'g-tone-guess-line', role: 'status' }, o.guessNote) : null
          ),
          button({ label: 'Use this', variant: 'primary', iconName: 'arrow', onClick: () => (o.onGuess || ((id) => pick(id, null)))(guess.id) })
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
          h('div', { class: `g-tone-row${o.pictures ? ' is-pics' : ''}${o.pictures && g.items.length <= 5 ? ' is-few' : ''}${o.stack ? ' is-pics is-wide' : ''}` }, ...g.items.map(tile))
        )
      )
    );
  /* The picture pages (art style families and styles) put the best guess beside the grid, so both can show bigger pictures. */
  return [
    /* With no best guess on the page the grid takes the full width, not the narrow guess column. */
    o.pictures && guessPanel ? h('div', { class: 'g-pics-layout' }, guessPanel, familiesBox) : frag(guessPanel, familiesBox),
    line
  ];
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

const groupTiles = (lib, camera) => familiesFor(lib, camera).map((id) => {
  const f = lookEntry(lib, 'artFamily', id);
  return { id, label: f.label, line: `${f.line} Styles: ${f.styles.map((s) => lookEntry(lib, 'artStyle', s).label).join(', ')}.` };
});
const styleTiles = (lib, family, camera) => stylesIn(lib, family, camera).map((id) => {
  const s = lookEntry(lib, 'artStyle', id);
  return { id, label: s.label, line: s.line };
});
const familyArt = (it, cls) => lookPicture('families', it.id, cls ? `${cls} g-pic` : 'g-pic');
const styleArt = (it, cls) => lookPicture('styles', it.id, cls ? `${cls} g-pic` : 'g-pic');

/**
 * The same two pages as one step of the design walk (2026-12-30, the owner: "I like the one we had before, where you had them grouped together").
 * Ready-made pictures only. The style we suggest from their words comes first and one click takes it; else a group, then the closest style in it.
 */
export function artGroupPage(ctx) {
  const { state, actions, lib } = ctx;
  const { hint, picked, from, note } = artNow(ctx);
  const f = hint && lookEntry(lib, 'artFamily', familyOfStyle(lib, hint));
  const s = hint && lookEntry(lib, 'artStyle', hint);
  const mine = picked && lookEntry(lib, 'artStyle', picked);
  return {
    title: 'What should it look like?', ready: true, tip: mine ? `You picked ${mine.label}` : s ? 'Next takes our suggestion' : null,
    nodes: tileParts(ctx, {
      title: 'What should it look like?',
      groups: [{ id: 'families', label: '', items: groupTiles(lib, state.design.camera) }],
      guess: s ? { id: hint, label: s.label, /* "The Fortnite look" under old film posters reads as our having missed the words: that group is only where the style is kept. */
        line: f.id === 'fortnite-look' && !/fortnite/i.test(`${state.design.lookText || ''} ${state.design.playsLike || ''}`) ? s.line : `${s.line} It is in “${f.label}”.`, art: styleArt } : null,
      guessId: f ? f.id : null, guessWord: 'Suggested', guessFrom: from, guessNote: note, onGuess: (id) => actions.walkStyle(id),
      chosenId: picked ? familyOfStyle(lib, picked) : null, pictures: true, art: familyArt,
      onPick: (id) => actions.walkStyleGroup(id), prompt: 'Point at a group to read what it means.'
    })
  };
}

export function artStylePage(ctx) {
  const { state, actions, lib } = ctx;
  const { hint, picked, from, note } = artNow(ctx);
  const id = walkOf(state).artGroup || familyOfStyle(lib, picked || hint) || familiesFor(lib, state.design.camera)[0];
  const items = styleTiles(lib, id, state.design.camera), title = `Which kind of “${lookEntry(lib, 'artFamily', id).label}”?`;
  return {
    title, ready: items.some((x) => x.id === picked), next: 'Next',
    nodes: tileParts(ctx, {
      title, groups: [{ id: 'styles', label: '', items }], guessId: hint, guessWord: 'Suggested', guessFrom: from, guessNote: note,
      chosenId: picked, pictures: true, art: styleArt, onPick: (x) => actions.walkStyle(x)
    })
  };
}

/** The style suggested for their words, the one they picked themselves, and where the suggestion comes from. */
function artNow({ state, actions, lib }) {
  const d = state.design, w = walkOf(state), record = recordFromState(state), b = briefOf(record);
  const shown = familiesFor(lib, d.camera).flatMap((f) => stylesIn(lib, f, d.camera));
  const by = (d.confirmed || {}).lookPick && !w.pickedLook && shown.includes(d.artStyle);
  if (!by) { const now = shown.includes(d.artStyle) ? d.artStyle : record.artStyle; if (w.styleHint !== now) w.styleHint = now; }
  const some = [d.worldText, d.playText, d.lookText, d.desc].some((x) => String(x || '').trim());
  return {
    hint: shown.includes(w.styleHint) ? w.styleHint : null, picked: by ? d.artStyle : null,
    from: b && b.titles.length && !b.edited ? `Closest to ${briefTitles(b)}` : some ? 'Suggested from what you wrote' : 'Suggested for your game',
    note: actions.walkArtBusy && actions.walkArtBusy() ? 'Still looking up what you named, so this may change.' : null
  };
}

export function renderArtFamily(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const items = groupTiles(lib, d.camera);
  const ids = items.map((x) => x.id);
  const guess = lookGuess(lib, asRecord(ctx)).artFamily;
  const chosen = d.confirmed.artFamily ? d.artFamily : null;
  return tilePage(ctx, {
    eyebrow: 'How it looks · Art style',
    title: 'What should it look like?',
    groups: [{ id: 'families', label: '', items }],
    guessId: ids.includes(guess) ? guess : null,
    chosenId: chosen,
    pictures: true,
    art: familyArt,
    onPick: (id) => actions.chooseArtFamily(id),
    prompt: 'Point at a family to read what it means.'
  });
}

export function renderArtStyle(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const family = lookEntry(lib, 'artFamily', d.artFamily);
  const items = styleTiles(lib, d.artFamily, d.camera);
  const ids = items.map((x) => x.id);
  const guess = lookGuess(lib, asRecord(ctx)).artStyle;
  return tilePage(ctx, {
    eyebrow: 'How it looks · Art style',
    title: family ? `Which kind of “${family.label}”?` : 'Which style?',
    groups: [{ id: 'styles', label: '', items }],
    guessId: ids.includes(guess) ? guess : null,
    chosenId: d.confirmed.artStyle ? d.artStyle : null,
    pictures: true,
    art: styleArt,
    onPick: (id) => actions.chooseArtStyle(id)
  });
}

/** A strip of swatches for a six-colour list (the How it looks Colours card). */
const strip = (colours) => h('span', { class: 'g-swatch-strip', 'aria-hidden': 'true' }, ...colours.map((c) => h('span', { class: 'g-swatch', style: `background:${c.hex}` })));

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
    { id: 'menus', label: 'UI style', field: 'menus', prefix: 'm', entry: lookEntry(lib, 'menus', d.menus), mine: m('menus') },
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
      { between: true, sticky: true }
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
  const items = entries.map((e) => ({ id: e.id, label: e.label, line: e.line }));
  return tilePage(ctx, {
    eyebrow: `How it looks · ${eyebrowText}`,
    title,
    groups: groups ? groups(items) : [{ id: field, label: '', items }],
    guessId: guess,
    chosenId: d.confirmed[field] ? d[field] : null,
    stack: entries.some((e) => RATING_LABELS[e.uefn]),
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
export const renderFinish = (ctx) =>
  simplePage(ctx, { field: 'finish', prefix: 'f', eyebrowText: 'Finish', title: 'What finish should the picture have?' });
export const renderHud = (ctx) => {
  const page = simplePage(ctx, { field: 'hudAmount', prefix: 'h', eyebrowText: 'HUD', title: 'How much should be on screen?' });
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
        on: { mouseenter: () => (line.textContent = `${e.label}: ${e.line}`), focus: () => (line.textContent = `${e.label}: ${e.line}`), click: () => actions.toggleHud(id) }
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
      { between: true, sticky: true }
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
    const text = [`${e.label}: ${e.line}`, e.business || '', field === 'outfit' && e.id !== 'own-outfit' ? 'Epic’s Developer Rules apply.' : ''].filter(Boolean).join(' ');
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
      it === 'custom-everyone' ? h('span', { class: 'g-uefn-tag is-business' }, 'Business') : null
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
      { between: true, sticky: true }
    )
  );
}
