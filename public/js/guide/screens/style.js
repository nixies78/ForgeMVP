/**
 * Screens - the Style merge (2026-12-07): Colours (49 palettes and "Make my own", live on a mock-up scene), UI style (the ten
 * UI kits, code drawn over the scene) and the minimap follow-up. Merged from ForgeStyleLab; see support/style-merge.md.
 *
 * Nothing the guide already asks is asked again: the setting, tone, art style and camera pick the backdrop, the figure, the
 * grade and the best guesses; these pages only ask what the guide did not have (the colours, the UI style, the kind of map).
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { asRecord, uefnTag } from './looks.js';
import { scenePanel } from './scene-panel.js';
import { lookEntry, lookList, hudList, RATING_LABELS, artDirection } from '../../design-looks.js';
import { settingEntry } from '../../gdd-library.js';
import { CM } from '../../style/harmony.js';
import {
  ROLES8, ROLE_INFO, rankPalettes, rolesOfEntry, rolesFor, parseOwn, ownToRoles, rolesToOwn, parseMade, harmonyRoles, harmonySwatches,
  harmonyVerdict, HARMONY_RULES, roleWarnings, DEFAULT_LIFE
} from '../../style/palette-logic.js';
import { uiKitList, uiKitGuess } from '../../style/style.js';
import { loadKits } from '../../style/kit-loader.js';
import { sceneModel } from '../../style/style.js';
import { loadManifest } from '../../style/kit-loader.js';

const layout = (ctx, content, panel) => h('div', { class: 'g-scene-layout' }, h('div', { class: 'g-scene-main' }, content), panel.host);

/* ------------------------------------------------------------------------------------------------ */
/* Colours                                                                                           */
/* ------------------------------------------------------------------------------------------------ */

const strip = (colors) => h('span', { class: 'g-pal-strip', 'aria-hidden': 'true' }, ...ROLES8.map((r) => h('i', { style: `background:${colors[r]}` })));

export function renderColours(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const rec = asRecord(ctx);
  const P = lib.looks.palettes;
  const rank = rankPalettes(lib, rec);
  const place = settingEntry(lib, { setting: d.setting, settingText: d.settingText });
  const settingSix = place ? place.parts.palette : [];
  const rolesOf = (id) => (P[id] && P[id].colors ? rolesOfEntry(P[id]) : rolesFor(lib, { ...rec, palette: id }, settingSix));
  const labelOf = (id) => (id === 'own' ? 'Your own colours' : (P[id] || {}).label || id);

  let selected = d.palette && (d.palette === 'own' || (P[d.palette] && P[d.palette].colors)) ? d.palette : rank.best;
  let ownState = null;
  let mode = 'list';

  const legend = h('ul', { class: 'g-role-list', 'aria-label': 'The colours in use' });
  const warn = h('p', { class: 'g-notice-text g-colour-warning', role: 'status', 'aria-live': 'polite' });
  const now = h('p', { class: 'g-pal-now', 'aria-live': 'polite' });
  const panel = scenePanel(ctx, { tabs: true, rich: true, extra: h('div', { class: 'g-scene-extra' }, now, legend, warn) });

  function show(roles, text) {
    panel.refresh({ roles });
    legend.replaceChildren(...[...ROLES8, 'life'].map((r) => h('li', {}, h('i', { style: `background:${roles[r]}` }), h('span', {}, r === 'life' ? 'Health' : ROLE_INFO[r].label), h('code', {}, roles[r]))));
    warn.textContent = roleWarnings(roles);
    now.textContent = text;
  }
  const currentRoles = () => (selected === 'own' && ownState ? ownState.roles : rolesOf(selected));
  const restore = () => show(currentRoles(), `${labelOf(selected)}${selected === rank.best ? ' (best pick)' : ''}`);

  const useBtn = button({ label: 'Use these colours', variant: 'primary', iconName: 'arrow', onClick: () => finish() });
  function finish() {
    if (selected === 'own' && ownState) actions.chooseColours('own', rolesToOwn(ownState.roles), ownState.made);
    else actions.chooseColours(selected);
  }
  function syncUse() {
    useBtn.querySelector('.g-btn-label') ? null : null;
    useBtn.setAttribute('aria-label', `Use ${labelOf(selected)}`);
  }

  /* ----- the list ----- */
  const chips = new Map();
  const chip = (p) => {
    const node = h(
      'button',
      {
        type: 'button', class: `g-pal${p.id === selected ? ' is-selected' : ''}`, 'aria-pressed': p.id === selected ? 'true' : 'false', 'data-id': p.id, title: p.line,
        on: { mouseenter: () => show(rolesOf(p.id), `${p.label}: ${p.line}`), focus: () => show(rolesOf(p.id), `${p.label}: ${p.line}`), mouseleave: restore, blur: restore, click: () => pick(p.id) }
      },
      strip(p.colors),
      h('span', { class: 'g-pal-name' }, p.label),
      p.id === rank.best ? h('span', { class: 'g-tone-usual' }, 'Best pick') : null
    );
    chips.set(p.id, node);
    return node;
  };
  function pick(id) {
    selected = id;
    mode = 'list';
    chips.forEach((n, key) => { n.classList.toggle('is-selected', key === id); n.setAttribute('aria-pressed', key === id ? 'true' : 'false'); });
    ownBtn.classList.toggle('is-selected', false);
    restore();
    syncUse();
    renderMode();
  }
  const sug = rank.suggested.map((id) => P[id]);
  const generic = rank.generic.map((id) => P[id]);
  const rest = rank.themed.filter((t) => !rank.suggested.includes(t.id)).map((t) => P[t.id]);
  const moreBox = h('div', { class: 'g-pal-grid', hidden: true }, ...rest.map(chip));
  const moreBtn = h('button', { type: 'button', class: 'g-pal-more', 'aria-expanded': 'false', on: { click: () => { moreBox.hidden = !moreBox.hidden; moreBtn.setAttribute('aria-expanded', String(!moreBox.hidden)); moreBtn.textContent = moreBox.hidden ? `Show ${rest.length} more colour sets` : 'Hide the rest'; } } }, `Show ${rest.length} more colour sets`);
  const ownBtn = h('button', { type: 'button', class: `g-pal g-pal-own${selected === 'own' ? ' is-selected' : ''}`, on: { click: () => startMaker() } }, h('span', { class: 'g-pal-make', 'aria-hidden': 'true' }, '+'), h('span', { class: 'g-pal-name' }, 'Make my own'), h('span', { class: 'g-pal-sub' }, 'Pick a base colour and a harmony rule'));
  const listNode = h(
    'div',
    { class: 'g-pal-list' },
    h('section', { class: 'g-pal-section' }, h('h2', { class: 'g-tone-family-label' }, h('span', {}, 'Suggested for your game')), h('div', { class: 'g-pal-grid' }, ...sug.map(chip))),
    h('section', { class: 'g-pal-section' }, h('h2', { class: 'g-tone-family-label' }, h('span', {}, 'Simple choices')), h('div', { class: 'g-pal-grid' }, ...generic.map(chip), ownBtn)),
    h('section', { class: 'g-pal-section' }, moreBtn, moreBox)
  );

  /* ----- "Make my own": a base colour, a harmony rule, then every colour can be tweaked ----- */
  const makerNode = h('div', { class: 'g-maker' });
  function startMaker() {
    mode = 'own';
    const made = parseMade(d.paletteMade);
    const own = parseOwn(d.paletteOwn);
    const base = made ? made.base : rolesOf(selected === 'own' && ownState ? 'simple' : selected).main;
    const roles = ownState ? ownState.roles : d.palette === 'own' && own && own.length === 8 ? ownToRoles(own) : null;
    buildMaker({ base, rule: made ? made.rule : 'complementary', model: made ? made.model : 'ryb', roles });
    renderMode();
  }
  function buildMaker(init) {
    let { base, rule, model } = init;
    let roles = init.roles || harmonyRoles(base, rule, model);
    const made = () => `${rule}|${base.toUpperCase()}|${model}`;
    const commit = () => {
      ownState = { roles, made: made() };
      selected = 'own';
      chips.forEach((n) => { n.classList.remove('is-selected'); n.setAttribute('aria-pressed', 'false'); });
      show(roles, 'Your own colours');
      syncUse();
    };
    const hexInput = h('input', { type: 'text', class: 'g-maker-hex', maxlength: 7, value: base, 'aria-label': 'Base colour as a hex code', spellcheck: 'false' });
    const picker = h('input', { type: 'color', class: 'g-maker-pick', value: base.toLowerCase(), 'aria-label': 'Base colour' });
    const sliders = {};
    const slider = (id, label, max) => {
      const input = h('input', { type: 'range', min: 0, max, value: 0, 'aria-label': label, class: `g-maker-range is-${id}` });
      sliders[id] = input;
      input.addEventListener('input', () => {
        const hsv = { h: CM.wheelToHue(+sliders.hue.value, model), s: +sliders.sat.value / 100, v: +sliders.bri.value / 100 };
        setBase(CM.hsvToHex(hsv), 'sliders');
      });
      return h('label', { class: 'g-maker-row' }, h('span', {}, label), input);
    };
    const swatchRow = h('div', { class: 'g-maker-swatches', 'aria-label': 'The five harmony colours' });
    const verdict = h('p', { class: 'g-maker-verdict', 'aria-live': 'polite' });
    const roleBox = h('div', { class: 'g-maker-roles' });
    const ruleBtns = HARMONY_RULES.map((r) => h('button', { type: 'button', class: 'g-maker-rule', title: r.desc, 'data-rule': r.id, on: { click: () => { rule = r.id; regen(); } } }, r.label));
    const modelBtns = [['ryb', 'Artist wheel'], ['rgb', 'Screen wheel']].map(([id, text]) => h('button', { type: 'button', class: 'g-maker-rule', 'data-model': id, title: id === 'ryb' ? 'Opposites as a painter sees them: blue and orange' : 'Opposites as a screen mixes light: blue and yellow', on: { click: () => { model = id; regen(); } } }, text));
    function syncSliders() {
      const hsv = CM.hexToHsv(base);
      sliders.hue.value = Math.round(CM.hueToWheel(hsv.h, model));
      sliders.sat.value = Math.round(hsv.s * 100);
      sliders.bri.value = Math.round(hsv.v * 100);
      hexInput.value = base.toUpperCase();
      picker.value = base.toLowerCase();
    }
    function paintRoles() {
      roleBox.replaceChildren(...ROLES8.map((r) => {
        const input = h('input', { type: 'color', value: roles[r].toLowerCase(), 'aria-label': `${ROLE_INFO[r].label} colour` });
        input.addEventListener('input', () => { roles = { ...roles, [r]: input.value.toUpperCase() }; code.textContent = roles[r]; commit(); });
        const code = h('code', {}, roles[r]);
        return h('label', { class: 'g-maker-role', title: ROLE_INFO[r].use }, input, h('span', {}, ROLE_INFO[r].label), code);
      }));
    }
    function paintSwatches() {
      const sw = harmonySwatches(base, rule, model);
      swatchRow.replaceChildren(...sw.map((s) => h('span', { class: 'g-maker-sw', style: `background:${s.hex};color:${CM.textOn(s.hex).color}` }, s.hex)));
      const v = harmonyVerdict(sw);
      verdict.textContent = `${v.verdict.text}. ${(v.checks.find((c) => c.id === 'hue') || {}).text || ''}`;
    }
    function regen() {
      roles = harmonyRoles(base, rule, model);
      ruleBtns.forEach((b) => { b.classList.toggle('is-selected', b.dataset.rule === rule); b.setAttribute('aria-pressed', String(b.dataset.rule === rule)); });
      modelBtns.forEach((b) => { b.classList.toggle('is-selected', b.dataset.model === model); b.setAttribute('aria-pressed', String(b.dataset.model === model)); });
      syncSliders();
      paintSwatches();
      paintRoles();
      commit();
    }
    function setBase(hex, from) {
      base = hex.toUpperCase();
      roles = harmonyRoles(base, rule, model);
      if (from !== 'sliders') syncSliders(); else { hexInput.value = base; picker.value = base.toLowerCase(); }
      paintSwatches();
      paintRoles();
      commit();
    }
    picker.addEventListener('input', () => setBase(picker.value));
    hexInput.addEventListener('input', () => { const v = hexInput.value.startsWith('#') ? hexInput.value : `#${hexInput.value}`; if (/^#[0-9a-fA-F]{6}$/.test(v)) setBase(v); });
    const random = h('button', { type: 'button', class: 'g-maker-rule', on: { click: () => setBase(CM.hsvToHex({ h: Math.random() * 360, s: 0.55 + Math.random() * 0.4, v: 0.65 + Math.random() * 0.3 })) } }, 'Random colour');
    makerNode.replaceChildren(
      h('h2', { class: 'g-tone-family-label' }, h('span', {}, 'Make my own colours')),
      h('div', { class: 'g-maker-top' }, h('label', { class: 'g-maker-base' }, h('span', {}, 'Base colour'), picker, hexInput), random),
      h('div', { class: 'g-maker-rules', role: 'group', 'aria-label': 'Harmony rule' }, ...ruleBtns),
      h('div', { class: 'g-maker-sliders' }, slider('hue', 'Hue', 359), slider('sat', 'Strength', 100), slider('bri', 'Brightness', 100), h('div', { class: 'g-maker-wheel', role: 'group', 'aria-label': 'Colour wheel' }, ...modelBtns)),
      swatchRow,
      verdict,
      h('h3', { class: 'g-maker-sub' }, 'Tweak any colour'),
      roleBox
    );
    ruleBtns.forEach((b) => { b.classList.toggle('is-selected', b.dataset.rule === rule); b.setAttribute('aria-pressed', String(b.dataset.rule === rule)); });
    modelBtns.forEach((b) => { b.classList.toggle('is-selected', b.dataset.model === model); b.setAttribute('aria-pressed', String(b.dataset.model === model)); });
    syncSliders();
    paintSwatches();
    paintRoles();
    commit();
  }

  const mainBox = h('div', { class: 'g-pal-main' });
  const backToList = button({ label: 'Back to the list', onClick: () => { mode = 'list'; if (selected === 'own') { selected = rank.best; } chips.forEach((n, key) => { n.classList.toggle('is-selected', key === selected); }); restore(); renderMode(); } });
  function renderMode() {
    mainBox.replaceChildren(mode === 'own' ? h('div', {}, makerNode, h('div', { class: 'g-maker-back' }, backToList)) : listNode);
    ownBtn.classList.toggle('is-selected', selected === 'own');
  }
  renderMode();
  restore();

  const content = frag(
    eyebrow('How it looks · Colours'),
    pageTitle('Which colours?', { className: 'is-oneline' }),
    lead(mode === 'list' ? 'Point at a set to see it on the game, click to choose, or make your own.' : ''),
    mainBox,
    buttonRow([button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }), useBtn], { between: true })
  );
  return layout(ctx, content, panel);
}

/* ------------------------------------------------------------------------------------------------ */
/* UI style: the ten kits                                                                            */
/* ------------------------------------------------------------------------------------------------ */

function kitSpec(ctx) {
  const rec = asRecord(ctx);
  const place = settingEntry(ctx.lib, { setting: rec.setting, settingText: rec.settingText });
  const dir = artDirection(ctx.lib, rec, { place: { colours: place ? place.parts.palette : [], phrase: place ? place.parts.phrase : '' } });
  if (!dir) return '';
  return `# Style spec (from the Forge guide)\n\n${dir.rows.map((r) => `## ${r.title}\n\n${r.line}\n`).join('\n')}\n## Colours\n\n${dir.colours.map((c) => `- ${c.name}: ${c.hex}`).join('\n')}\n`;
}

export function renderUiStyle(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const rec = asRecord(ctx);
  const kits = uiKitList(lib);
  const guess = uiKitGuess(lib, rec);
  let selected = kits.some((k) => k.id === d.menus) ? d.menus : guess;
  const chosen = () => (d.confirmed.menus ? d.menus : null);
  const note = h('p', { class: 'g-pal-now', 'aria-live': 'polite' });
  const toast = h('span', { class: 'g-notice-text', role: 'status' });
  const packBtn = button({ label: 'Download UI kit pack', onClick: () => download() });
  const panel = scenePanel(ctx, { tabs: true, rich: true, extra: h('div', { class: 'g-scene-extra' }, note, h('div', { class: 'g-pack' }, packBtn, toast), h('p', { class: 'g-meta-line' }, 'The kit pack is a zip of the parts (SVG and PNG with colour masks), 9-slice margins and setup notes, in your colours. It is not tested in UEFN yet.')) });
  const tiles = new Map();
  const explain = (k) => `${k.label}: ${k.line} ${RATING_LABELS[k.uefn] ? `${RATING_LABELS[k.uefn]}.` : ''}`;
  const restore = () => { panel.refresh({ kit: selected }); note.textContent = explain(kits.find((k) => k.id === selected)); };
  async function download() {
    packBtn.disabled = true;
    toast.textContent = 'Building the pack...';
    try {
      const { KitLib, KitPack } = await loadKits();
      const kit = KitLib.kits[selected];
      const roles = rolesFor(lib, rec, null);
      const entry = lookEntry(lib, 'palette', rec.palette) || {};
      const n = await KitPack.downloadWith(kit, { colors: roles, paletteLabel: rec.palette === 'own' ? 'Your own colours' : entry.label || 'Custom', spec: kitSpec(ctx) });
      toast.textContent = `Saved ${n} files in ui-kit-${kit.id}.zip`;
    } catch (e) {
      toast.textContent = 'The pack could not be built here. ' + (e && e.message ? e.message : '');
    } finally {
      packBtn.disabled = false;
    }
  }
  const tile = (k) => {
    const thumb = h('span', { class: 'g-kit-thumb', 'aria-hidden': 'true' });
    const node = h(
      'button',
      {
        type: 'button', class: `g-kit${k.id === selected ? ' is-selected' : ''}`, 'aria-pressed': k.id === selected ? 'true' : 'false', 'data-id': k.id,
        on: { mouseenter: () => { panel.refresh({ kit: k.id }); note.textContent = explain(k); }, focus: () => { panel.refresh({ kit: k.id }); note.textContent = explain(k); }, mouseleave: restore, blur: restore, click: () => pick(k.id) }
      },
      thumb,
      h('span', { class: 'g-kit-text' }, h('span', { class: 'g-kit-name' }, k.label, k.id === guess && k.id !== chosen() ? h('span', { class: 'g-tone-usual' }, 'Best guess') : null), h('span', { class: 'g-kit-line' }, k.line.split('. ')[0].replace(/\.$/, ''))),
      uefnTag(k)
    );
    tiles.set(k.id, { node, thumb });
    return node;
  };
  function pick(id) {
    selected = id;
    tiles.forEach(({ node }, key) => { node.classList.toggle('is-selected', key === id); node.setAttribute('aria-pressed', String(key === id)); });
    restore();
  }
  const grid = h('div', { class: 'g-kit-grid', role: 'group', 'aria-label': 'UI styles' }, ...kits.map(tile));
  /* each tile's little picture: the kit's own HUD, drawn live over the backdrop in the current colours */
  Promise.all([loadKits(), loadManifest()]).then(([{ KitView, KitLib }, manifest]) => {
    const m = sceneModel(lib, rec, manifest);
    if (!m) return;
    const quiet = { colors: m.roles, shape: 'between', els: m.els.length ? m.els : ['health', 'objective'], mm: m.minimap === 'none' ? 'circle' : m.minimap, combat: m.combat, camera: 'third', view: 'popup', questText: 'Find the key.' };
    kits.forEach((k) => {
      const { thumb } = tiles.get(k.id);
      if (m.backdrop) thumb.style.backgroundImage = `url(${m.backdrop})`;
      KitView.mount(thumb).set(KitLib.kits[k.id], quiet);
    });
  });
  restore();
  const content = frag(
    eyebrow('How it looks · UI style'),
    pageTitle('Which UI style?', { className: 'is-oneline' }),
    lead('How the health bar, the map, the menus and the pop-ups look. Point at one to see it on the game.'),
    grid,
    buttonRow([button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }), button({ label: 'Use this style', variant: 'primary', iconName: 'arrow', onClick: () => actions.chooseLook('menus', selected) })], { between: true })
  );
  return layout(ctx, content, panel);
}

/* ------------------------------------------------------------------------------------------------ */
/* Minimap: the follow-up when Minimap is ticked in the HUD contents                                 */
/* ------------------------------------------------------------------------------------------------ */

const MAP_ICON = {
  none: '<path d="M8 8 L32 32 M32 8 L8 32" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round"/>',
  circle: '<circle cx="20" cy="20" r="13" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="20" cy="20" r="3" fill="currentColor"/>',
  square: '<rect x="7" y="7" width="26" height="26" rx="3" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="20" cy="20" r="3" fill="currentColor"/>',
  compass: '<path d="M4 20h32M12 14v12M20 11v18M28 14v12" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round"/>',
  fullmap: '<path d="M6 10l9-3 10 3 9-3v23l-9 3-10-3-9 3z M15 7v23 M25 10v23" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/>'
};
function mapIcon(id) {
  const wrap = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  wrap.setAttribute('viewBox', '0 0 40 40');
  wrap.setAttribute('class', 'g-map-icon');
  wrap.setAttribute('aria-hidden', 'true');
  const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${MAP_ICON[id] || ''}</svg>`, 'image/svg+xml');
  for (const n of doc.documentElement.childNodes) wrap.append(document.importNode(n, true));
  return wrap;
}

export function renderMinimap(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const kinds = lookList(lib, 'minimap').filter((m) => m.id !== 'none');
  const rec = asRecord(ctx);
  const guess = rec.minimap;
  const panel = scenePanel(ctx, { tabs: false });
  const note = h('p', { class: 'g-tone-explain', 'aria-live': 'polite' }, 'Point at one to read what it means.');
  const tiles = kinds.map((k) => h(
    'button',
    {
      type: 'button', class: `g-tone-tile is-pic${k.id === d.minimap && d.confirmed.minimap ? ' is-selected' : ''}`, 'data-id': k.id,
      on: {
        mouseenter: () => { panel.refresh({ minimap: k.id }); note.textContent = `${k.label}: ${k.line} ${RATING_LABELS[k.uefn] || ''}.`; },
        focus: () => { panel.refresh({ minimap: k.id }); note.textContent = `${k.label}: ${k.line} ${RATING_LABELS[k.uefn] || ''}.`; },
        click: () => actions.chooseLook('minimap', k.id)
      }
    },
    mapIcon(k.id),
    h('span', { class: 'g-tone-name' }, k.label),
    k.id === guess && !d.confirmed.minimap ? h('span', { class: 'g-tone-usual' }, 'Best guess') : null,
    uefnTag(k)
  ));
  const content = frag(
    eyebrow('How it looks · HUD contents · Minimap'),
    pageTitle('What kind of map?', { className: 'is-oneline' }),
    lead('You ticked the minimap. This is the one question about it.'),
    h('div', { class: 'g-tone-families' }, h('section', { class: 'g-tone-family' }, h('div', { class: 'g-tone-row is-pics' }, ...tiles))),
    note,
    buttonRow([button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() })])
  );
  return layout(ctx, content, panel);
}
