/**
 * Screens - the look pages of the design walk (2026-12-30, from the mock-up that was signed off): colours, menus and
 * HUD, and the logo (the title has a page of its own, walk-title.js). Each fits one screen on a computer. This file only draws them: what is kept is in ../look-walk.js, what the example
 * screens show is in ../../look/.
 */

import { h } from '../dom.js';
import { fontStack, letteringCss } from '../../lettering.js';
import { recordFromState } from '../state.js';
import { ownGame } from '../../own-game.js';
import { walkOf } from '../walk.js';
import { logoOf, lookNow } from '../look-walk.js';
import { C } from '../../look/colour.js';
import { I } from '../../look/icons.js';
import { HUD } from '../../look/hud.js';
import { KIT } from '../../look/kit.js';
import { LOGO } from '../../look/logo.js';
import { TITLE } from '../../look/title.js';
import { node, paint, picture } from '../../look/draw.js';
import { pictureOfLettering, pngOf, turned } from '../../look/logo-picture.js';
import { LAYOUTS, RANGES, RANGE_NOTE, SKINS } from '../../look/lists.js';
import { mineOf, palettesOf, suiting } from '../../look/model.js';
import { S, use } from '../../look/now.js';

const ic = (name) => node(I.i(name));
const btn = (label, onClick, { cls = 'b2', icon = null, id = null, ...more } = {}) => h('button', { type: 'button', class: cls, ...(id ? { id } : {}), ...more, on: { click: onClick } }, icon ? ic(icon) : null, label);
const pressed = (on) => ({ 'aria-pressed': on ? 'true' : 'false' });
const group = (cls, label, ...items) => h('div', { class: cls, role: 'group', 'aria-label': label }, ...items);
/** Two or three choices side by side. */
const tabs = (label, now, list, onPick, id) => group('tabs small', label, ...list.map(([k, t]) => h('button', { type: 'button', id: `${id}-${k}`, class: k === now ? 'on' : '', ...pressed(k === now), on: { click: () => onPick(k) } }, t)));

const loaded = new Set();
/** The lettering on show, from Google Fonts. Offline, the pages keep their fall-back faces. */
function faces(pairs, extra = []) {
  if (typeof document === 'undefined') return;
  const plain = extra.length ? `https://fonts.googleapis.com/css2?${extra.map((x) => `family=${x.replace(/ /g, '+')}`).join('&')}&display=swap` : null;
  for (const href of [letteringCss(pairs), plain]) if (href && !loaded.has(href)) { loaded.add(href); document.head.append(h('link', { rel: 'stylesheet', href, 'data-lettering': '1' })); }
}
/** An example screen. edit: a part can be clicked to hide it. */
function stage(screen, { edit = false, onPart = null, w = 960 } = {}) {
  const host = h('div', { class: 'stage' }, node(HUD.stage(screen, { edit, w })));
  if (onPart) host.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-a]'); if (b) onPart(b.dataset.a.replace(/^part:/, '')); });
  paint(host);
  return host;
}
const strip = (c) => h('span', { class: 'sw', 'aria-hidden': 'true' }, ...c.map((x) => h('i', { style: `background:${x}` })));

/* ------------------------------- your colours ------------------------------- */

const FILTERS = { suits: 'Suits your game', all: 'All', dark: 'Dark', light: 'Light', warm: 'Warm', cool: 'Cool', bright: 'Bright', muted: 'Muted', mine: 'Made by you' };
const ROLE = ['Dark', 'Main', 'Light', 'Highlight', 'Second', 'Extra'], ONE = ['Black', 'Grey', 'White', 'The colour'];
const SCREENS = [['title', 'Title'], ['menu', 'Menu'], ['play', 'Playing']];

const list2 = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
export function colourPage(ctx) {
  const { state, actions, lib } = ctx, w = walkOf(state), { model, choices } = lookNow(ctx);
  use(model);
  faces([model.pair], model.range === 'single' ? ['Anton', 'Press Start 2P', 'Black Ops One', 'Permanent Marker'] : []);
  const { range, pal, suggested, missing, betterSet } = model, screen = SCREENS.some(([id]) => id === state.lookShow) ? state.lookShow : 'title', name = (k) => (range === 'single' ? ONE : ROLE)[k];
  const mine = mineOf(w, range), filter = state.palFilter || 'suits';
  const host = h('div', { id: 'walk-stage' }, stage(screen));
  const roles = h('div', { class: 'roles' }), called = h('strong', { id: 'walk-colour-now', 'aria-live': 'polite' });
  const showRoles = (p) => { called.textContent = p.name; roles.replaceChildren(...p.c.map((x, k) => h('span', { style: `background:${x};color:${C.on(x)}` }, h('b', {}, name(k))))); };
  showRoles(pal);
  const r = C.roles(pal.c);

  const segment = ([id, [label, line]]) => h('button', { type: 'button', id: `walk-range-${id}`, class: `seg${id === range ? ' on' : ''}`, ...pressed(id === range), on: { click: () => actions.walkRange(id) } }, h('span', { class: `segpic s-${id}`, 'aria-hidden': 'true' }), h('span', {}, h('strong', {}, label), id === model.usual ? h('em', {}, 'Fits your style') : null, h('small', {}, line)));

  const fits = suiting(lib, range, suggested);
  const list = filter === 'mine' ? mine : filter === 'all' ? [suggested, ...palettesOf(lib, range).filter((p) => p !== suggested)] : filter === 'suits' ? (fits.includes(pal) || mine.includes(pal) ? fits : [pal, ...fits.slice(0, 11)]) : palettesOf(lib, range).filter((p) => C.traits(p.c).has(filter));
  const over = (c) => { const q = C.roles(c), a = range === 'single' ? { d: q.dark, one: c[3] || q.light, two: q.main, three: '#6C6C70' } : { d: q.dark, one: q.accent, two: q.main, three: q.second }; return [h('span', { class: 'mini', style: `background:${a.d};border-color:${a.one}` }, h('i', { style: `background:${a.one}` }), h('i', { style: `background:${a.two}` }), h('i', { style: `background:${a.three}` })), h('span', { class: 'minib', style: `background:${a.two};border-color:${q.light}` }, h('i', { style: `background:${a.one};width:70%` }))]; };
  const tile = (p) => h('button', { type: 'button', id: `walk-colour-${p.id}`, 'data-palette': p.id, class: `pal${p.id === pal.id ? ' on' : ''}`, ...pressed(p.id === pal.id), title: p.line || '', on: { click: () => actions.walkPalette(p.id) } }, h('span', { class: 'palpic' }, picture(model.playSmall, { c: p.c, mode: range, w: 240 }), ...(range === 'limited' ? [] : over(p.c)), p === suggested ? h('em', {}, 'Suggested') : null), strip(p.c), h('strong', { class: 'pn' }, p.name));

  const pick = h('section', { class: 'pick' },
    h('div', { class: 'pickh' },
      group('tabs small', 'Where colours come from', h('button', { type: 'button', id: 'walk-pal-ready', class: state.palOwn ? '' : 'on', ...pressed(!state.palOwn), on: { click: () => actions.walkPlaceShow({ palOwn: false }) } }, 'Ready-made ', h('small', {}, String(palettesOf(lib, range).length))), h('button', { type: 'button', id: 'walk-pal-own', class: state.palOwn ? 'on' : '', ...pressed(state.palOwn), on: { click: () => actions.walkPlaceShow({ palOwn: true, palHsv: null }) } }, ic('picker'), 'Make your own')),
      state.palOwn ? null : group('chips', 'Show', ...Object.entries(FILTERS).filter(([id]) => id !== 'mine' || mine.length).map(([id, t]) => h('button', { type: 'button', id: `walk-filter-${id}`, class: `chip sm${filter === id ? ' on' : ''}`, ...pressed(filter === id), on: { click: () => actions.walkPlaceShow({ palFilter: id }) } }, t)))),
    state.palOwn ? h('div', { class: 'own', 'data-keep': 'own' }, maker(ctx, { model, name, onLive(c) { const p = { ...pal, name: 'Your own colours', c }; use({ ...model, pal: p }); showRoles(p); const fresh = stage(screen, { w: 480 }); host.replaceChildren(fresh); } }))
      : h('div', { class: 'pals', 'data-keep': 'pals', role: 'group', 'aria-label': 'Palettes' }, ...(list.length ? list.map(tile) : [h('p', { class: 'fine' }, 'None of these. Try another word above.')])));
  paint(pick);

  const look = TITLE.look();
  return {
    title: 'Your colours', help: RANGE_NOTE[range], cls: 'p3', ready: true,
    nodes: [
      group('segs', 'How many colours', ...Object.entries(RANGES).map(segment)),
      /* Above the picture: under it, on a low screen, they were behind the bar with the buttons. */
      missing.length ? h('p', { class: 'warn fine', id: 'walk-colour-words' }, `You wrote ${list2(missing)}, and these colours have ${missing.length > 1 ? 'none of those' : 'none of that'}. You can keep them. `, betterSet && h('button', { type: 'button', id: 'walk-colour-mine', class: 'link', on: { click: () => actions.walkPalette(suggested.id) } }, `Use “${suggested.name}” instead`)) : null,
      C.contrast(r.light, r.dark) < 4.5 ? h('p', { class: 'warn' }, 'The dark and light colours are too close, so words may be hard to read. We use white or black for words instead.') : null,
      h('div', { class: 'fit cfit' }, h('div', { class: 'cgrid' },
        h('section', { class: 'cleft' }, host,
          h('div', { class: 'cbar' }, tabs('Example screen', screen, SCREENS, (id) => actions.walkPlaceShow({ lookShow: id }), 'walk-show'),
            range === 'single' ? group('tlooks', 'Title lettering', ...Object.entries(TITLE.LOOKS).map(([id, t]) => h('button', { type: 'button', id: `walk-tlook-${id}`, class: id === look ? 'on' : '', ...pressed(id === look), 'aria-label': t, title: t, on: { click: () => actions.walkTitleLook(id) } }, node(TITLE.single(id, '#FFFFFF', true))))) : null),
          h('div', { class: 'curpal' }, called, roles)),
        pick))
    ],
    kit: choices.kit
  };
}

/** "Make your own": the wells, the colour square, and some help. onLive(c) is told each step of a drag. */
function maker({ state, actions }, { model, name, onLive }) {
  const single = model.range === 'single', base = model.pal.c, locks = state.palLocks || (state.palLocks = {});
  const c = single && base.length < 4 ? [...base.slice(0, 3), '#E5121F'] : [...base];
  const at = single ? 3 : Math.min(state.palWell === undefined ? 1 : state.palWell, c.length - 1);
  let hsv = state.palHsv && C.fromHsv(...state.palHsv) === c[at] ? state.palHsv : C.toHsv(c[at]);
  const put = (list) => { state.palHsv = null; actions.walkPaletteDraft(list); }, set = (hex) => put(c.map((x, k) => (k === at ? hex : x)));
  const swatch = h('span', { class: 'wellb', style: `background:${c[at]}` });
  const well = (x, k) => (single && k < 3 ? h('div', { class: 'well fixed' }, h('span', { class: 'wellb', style: `background:${x}` }), h('span', {}, name(k)))
    : h('div', { class: `well${k === at ? ' on' : ''}` }, h('button', { type: 'button', id: `walk-well-${k}`, class: 'wellw', ...pressed(k === at), 'aria-label': `${name(k)}: ${x}`, on: { click: () => actions.walkPlaceShow({ palWell: k, palHsv: null }) } }, k === at ? swatch : h('span', { class: 'wellb', style: `background:${x}` })), h('span', {}, name(k)),
      single ? null : h('button', { type: 'button', id: `walk-lock-${k}`, class: `lk${locks[k] ? ' on' : ''}`, ...pressed(locks[k]), 'aria-label': `Keep ${name(k)} when shuffling`, title: 'Keep this one when shuffling', on: { click: () => { locks[k] = !locks[k]; actions.walkRedraw(); } } }, ic(locks[k] ? 'lock' : 'open'))));
  const dot = h('i', {}), square = h('div', { class: 'sq', id: 'walk-square', tabindex: '0', role: 'slider', 'aria-label': 'Strength and brightness. Use the arrow keys.' }, dot);
  const hue = h('input', { type: 'range', id: 'walk-hue', class: 'hue', min: '0', max: '360', step: '1' }), code = h('input', { id: 'walk-hex', maxlength: '7', spellcheck: 'false', autocomplete: 'off' }), rgb = [0, 1, 2].map((k) => h('input', { type: 'number', min: '0', max: '255', id: `walk-rgb-${k}` }));
  const draw = (from = null) => {
    const hex = C.fromHsv(...hsv);
    if (square.style.setProperty) square.style.setProperty('--h', C.fromHsv(hsv[0], 1, 1));
    dot.style.cssText = `left:${hsv[1] * 100}%;top:${(1 - hsv[2]) * 100}%;background:${hex}`;
    square.setAttribute('aria-valuetext', hex); swatch.style.background = hex;
    if (from !== hue) hue.value = String(Math.round(hsv[0]));
    if (from !== code) code.value = hex;
    C.rgb(hex).forEach((v, k) => { if (from !== rgb[k]) rgb[k].value = String(v); });
    return hex;
  };
  draw();
  let waiting = false;
  const live = (from) => { const hex = draw(from); c[at] = hex; actions.walkPaletteDraft(c, { soft: true }); if (waiting) return; waiting = true; requestAnimationFrame(() => { waiting = false; onLive([...c]); }); };
  const settle = () => { state.palHsv = hsv; actions.walkPaletteDraft([...c]); };
  const point = (e) => { const b = square.getBoundingClientRect(); hsv = [hsv[0], C.clamp((e.clientX - b.left) / b.width), C.clamp(1 - (e.clientY - b.top) / b.height)]; live(); };
  let drag = false;
  square.addEventListener('pointerdown', (e) => { drag = true; if (square.setPointerCapture) square.setPointerCapture(e.pointerId); e.preventDefault(); square.focus({ preventScroll: true }); point(e); });
  square.addEventListener('pointermove', (e) => { if (drag) point(e); });
  for (const x of ['pointerup', 'pointercancel']) square.addEventListener(x, () => { if (drag) { drag = false; settle(); } });
  square.addEventListener('keydown', (e) => { const step = e.shiftKey ? 0.1 : 0.02, d = { ArrowRight: [step, 0], ArrowLeft: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key]; if (!d) return; e.preventDefault(); hsv = [hsv[0], C.clamp(hsv[1] + d[0]), C.clamp(hsv[2] + d[1])]; live(); });
  square.addEventListener('blur', () => { if (C.fromHsv(...hsv) !== base[at]) state.palHsv = hsv; });
  hue.addEventListener('input', () => { hsv = [Number(hue.value), hsv[1], hsv[2]]; live(hue); });
  code.addEventListener('input', () => { const t = code.value.trim().replace('#', ''); if (/^[0-9a-f]{6}$/i.test(t)) { hsv = C.toHsv(`#${t}`); live(code); } });
  rgb.forEach((x) => x.addEventListener('input', () => { hsv = C.toHsv(C.hex(...rgb.map((q) => C.clamp(Number(q.value) || 0, 0, 255)))); live(x); }));
  for (const x of [hue, code, ...rgb]) x.addEventListener('change', settle);

  const [H, s, v] = C.toHsv(c[single ? 3 : 1]);
  const harmony = (d) => { const n = [...c]; while (n.length < 5) n.push('#888888'); [3, 4, 5].forEach((k, q) => { if (n[k] && !locks[k]) n[k] = C.fromHsv((H + d[q] + 360) % 360, Math.max(0.45, s * (q === 1 ? 0.8 : 1)), Math.max(0.62, v)); }); if (!locks[0]) n[0] = C.fromHsv(H, 0.45, 0.1); if (!locks[2]) n[2] = C.fromHsv((H + d[0] + 360) % 360, 0.07, 0.98); put(n); };
  const any = () => Math.random();
  const shuffle = () => { const a = any() * 360, g = [28, 40, 120, 150, 180, 210][Math.floor(any() * 6)]; if (single) { put([...c.slice(0, 3), C.fromHsv(a, 0.7 + any() * 0.3, 0.9 + any() * 0.1)]); return; } const n = [C.fromHsv((a + 200 * any()) % 360, 0.3 + any() * 0.4, 0.06 + any() * 0.12), C.fromHsv(a, 0.45 + any() * 0.45, 0.5 + any() * 0.4), C.fromHsv((a + g) % 360, 0.04 + any() * 0.1, 0.97), C.fromHsv((a + g) % 360, 0.65 + any() * 0.35, 0.88 + any() * 0.12), C.fromHsv((a + g / 2) % 360, 0.4 + any() * 0.4, 0.5 + any() * 0.35), C.fromHsv((a + g * 1.5) % 360, 0.6, 0.9)]; put(c.map((x, k) => (locks[k] ? x : n[k]))); };
  const fromPicture = async () => { try { const g = await C.fromPicture(model.colourful, Math.max(3, c.length)); put(single ? [...c.slice(0, 3), C.fromHsv(...C.toHsv(g[3] || g[1]).map((q, k) => (k ? Math.max(0.75, q) : q)))] : c.map((x, k) => (locks[k] ? x : g[k] || x))); } catch { /* the picture is not there: nothing changes */ } };
  const chip = (id, label, icon, run) => h('button', { type: 'button', id: `walk-help-${id}`, class: 'chip', on: { click: run } }, icon ? ic(icon) : null, label);
  const q = C.roles(c), check = (label, a, b, need = 4.5) => { const ok = C.contrast(a, b) >= need; return h('span', { class: `ck ${ok ? 'ok' : 'no'}` }, ic(ok ? 'check' : 'x'), h('b', { style: `background:${b};color:${a}` }, 'Aa'), `${label}: ${ok ? 'easy to read' : 'hard to read'}`); };
  const called = h('input', { id: 'walk-pal-name', maxlength: '40', 'aria-label': 'Name your colours', placeholder: 'Name your colours', autocomplete: 'off' });
  return h('div', { class: 'card maker' },
    group('wells', 'Your colours', ...c.map(well), single ? null : h('div', { class: 'wellx' }, c.length < 6 ? btn(null, () => { state.palWell = c.length; put([...c, [null, null, null, q.accent, q.second, C.mix(q.accent, q.light, 0.5)][c.length]]); }, { cls: 'ib', icon: 'plus', id: 'walk-well-add', 'aria-label': 'Add a colour', title: 'Add a colour' }) : null, c.length > 3 ? btn(null, () => put(c.slice(0, -1)), { cls: 'ib', icon: 'minus', id: 'walk-well-less', 'aria-label': 'Take the last colour away', title: 'Take the last colour away' }) : null)),
    h('div', { class: 'pickrow' }, square, h('div', { class: 'pside' }, h('label', {}, 'Colour', hue), h('div', { class: 'codes' }, h('label', {}, 'Code', code), ...['Red', 'Green', 'Blue'].map((t, k) => h('label', {}, t, rgb[k]))),
      group('shades', 'Lighter and darker', ...[-0.55, -0.35, -0.17, 0.17, 0.35, 0.55, 0.75].map((k) => { const x = k < 0 ? C.mix(c[at], '#000000', -k) : C.mix(c[at], '#FFFFFF', k); return h('button', { type: 'button', style: `background:${x}`, 'aria-label': `Use ${x}`, on: { click: () => set(x) } }); })),
      typeof window !== 'undefined' && 'EyeDropper' in window ? btn('Pick from the screen', async () => { try { const got = (await new window.EyeDropper().open()).sRGBHex; set(got[0] === '#' ? got.toUpperCase() : C.hex(...got.match(/\d+/g).map(Number))); } catch { /* closed without a pick */ } }, { icon: 'picker', id: 'walk-eye' }) : null)),
    h('div', { class: 'help' }, h('span', { class: 'klab' }, 'Let us help'), h('div', { class: 'chips' }, ...(single ? [] : [chip('near', 'Close colours', null, () => harmony([28, -28, 50])), chip('opp', 'Opposites', null, () => harmony([180, 25, 205])), chip('three', 'Three-way', null, () => harmony([120, 240, 60]))]), chip('shuffle', 'Shuffle', 'dice', shuffle), chip('picture', 'Take from the picture', 'picture', fromPicture))),
    h('div', { class: 'checks' }, ...(single ? [check('Stands out on black', c[3], c[0], 3)] : [check('Words on dark', q.light, q.dark), check('Buttons on dark', q.accent, q.dark, 3)])),
    h('div', { class: 'acts' }, called, btn('Keep these colours', () => actions.walkPaletteSave(called.value), { cls: 'b1', icon: 'check', id: 'walk-pal-save' })));
}

/* ------------------------------- menus and HUD ------------------------------- */

/** A small drawing of each layout: what sits where. */
const WIRE = { shooter: 'c18,11 l2,18,8 l30,18,8 t14,2,12 t2,2,8', adventure: 't12,2,16 t29,6,9 l2,17,10 l2,20,7 s34,17', abilities: 's10,18 s14,18 s18,18 s22,18 s26,18 o4,17 o36,17', command: 't4,2,32 b2,14,9,8 b13,17,14,5 b29,14,9,8', cards: 'k11,14 k16,13 k21,13 k26,14 s3,18 s35,18', turns: 's12,2 s16,2 s20,2 s24,2 b2,13,9,9 b27,14,11,8', arcade: 's2,2 s5,2 t17,2,6 s36,2', versus: 'l2,3,15 l23,3,15 o20,4 l2,19,9 l29,19,9', vehicle: 'O34,17 b2,14,8,8 t2,2,6 t32,2,6', survival: 'l17,13,5 t24,15,4', story: 'b4,16,32,6 b5,8,6,7 t25,7,12 t25,10,12' };
const wire = (id) => node(`<svg viewBox="0 0 40 24" aria-hidden="true"><rect width="40" height="24" rx="2" class="wb"/>${WIRE[id].split(' ').map((q) => { const k = q[0], [x, y, w, t] = q.slice(1).split(',').map(Number); return k === 'c' ? `<path d="M${x} ${y + 1}h4M${x + 2} ${y - 1}v4" class="ws"/>` : k === 'o' || k === 'O' ? `<circle cx="${x}" cy="${y}" r="${k === 'O' ? 4.5 : 2.8}" class="wa"/>` : k === 's' ? `<rect x="${x}" y="${y}" width="3" height="3" rx=".6" class="wa"/>` : k === 'k' ? `<rect x="${x}" y="${y}" width="4.4" height="9" rx=".8" class="wa"/>` : k === 'b' ? `<rect x="${x}" y="${y}" width="${w}" height="${t}" rx="1" class="wp"/>` : `<rect x="${x}" y="${y}" width="${w}" height="${k === 'l' ? 2 : 1.6}" rx=".8" class="${k === 'l' ? 'wa' : 'wp'}"/>`; }).join('')}</svg>`);

export function menusPage(ctx) {
  const { state, actions } = ctx, { model, choices } = lookNow(ctx);
  use(model);
  faces(choices.pairs);
  const screen = SCREENS.some(([id]) => id === state.menuShow) ? state.menuShow : 'play', parts = HUD.parts(screen), open = state.lookOpen || null;
  const paints = S.popRoles() || S.hudRoles();
  const sample = (id) => node(`<span class="hud skin-${id} ${KIT(id, paints)} swatch" style="${HUD.vars(paints)}"><span class="hbtn a">Play</span></span>`);
  const skin = ([id, x]) => h('button', { type: 'button', id: `walk-skin-${id}`, class: `mskin${id === model.skin ? ' on' : ''}`, ...pressed(id === model.skin), title: `${x.label}. ${x.line}`, on: { click: () => actions.walkSkin(id) } }, sample(id), h('strong', {}, x.label), id === model.usualSkin ? h('i', { class: 'dot', role: 'img', 'aria-label': 'Fits your game', title: 'Fits your game' }) : null);
  /* A small button that opens a list over the page. */
  const drop = (id, label, now, list) => {
    const head = h('button', { type: 'button', id: `walk-open-${id}`, class: 'dropb', 'aria-expanded': open === id ? 'true' : 'false', on: { click: () => actions.walkPlaceShow({ lookOpen: open === id ? null : id }) } }, h('span', { class: 'klab' }, label), ...now, ic('down'));
    const box = h('div', { class: `drop d${id}${open === id ? ' open' : ''}` }, head, open === id ? h('div', { class: 'dropl', 'data-keep': `drop-${id}`, role: 'group', 'aria-label': label }, ...list()) : null);
    if (open === id) {
      box.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { e.preventDefault(); actions.walkPlaceShow({ lookOpen: null }); const b = document.getElementById(`walk-open-${id}`); if (b) b.focus({ preventScroll: true }); return; }
        const all = [...box.querySelectorAll('.dropl button')], i = all.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowUp: i < 0 ? all.length - 1 : i - 1, Home: 0, End: all.length - 1 }[e.key];
        if (to === undefined || !all.length) return; e.preventDefault(); all[(to + all.length) % all.length].focus();
      });
      const away = (e) => { if (!box.isConnected) { document.removeEventListener('pointerdown', away, true); return; } if (!box.contains(e.target)) { document.removeEventListener('pointerdown', away, true); setTimeout(() => { if (state.lookOpen === id && box.isConnected) actions.walkPlaceShow({ lookOpen: null }); }, 250); } };
      if (document.addEventListener) document.addEventListener('pointerdown', away, true);
    }
    return box;
  };
  const face = (x) => h('span', { class: 'ftn', style: `font-family:${fontStack(x.title)};font-weight:${x.weight}` }, x.label);
  const option = (id, on, best, run, ...inside) => h('button', { type: 'button', id, class: `opt${on ? ' on' : ''}`, ...pressed(on), on: { click: run } }, ...inside, best ? h('em', { class: 'fit1' }, 'Suggested') : null, on ? ic('check') : null);
  const letters = () => choices.pairs.map((x, i) => option(`walk-letter-${x.id}`, x.id === model.pair.id, i === 0, () => { state.lookOpen = null; actions.walkLettering(x.id); }, face(x)));
  const layouts = () => Object.entries(LAYOUTS).sort((a, b) => (b[0] === model.usualLayout) - (a[0] === model.usualLayout)).map(([id, [label]]) => option(`walk-layout-${id}`, id === model.layout, id === model.usualLayout, () => actions.walkLayout(id), wire(id), h('span', {}, label)));
  const turn = (key) => { const p = parts.find((x) => x.key === key); if (p) actions.walkPart(key, !p.on); };
  return {
    title: 'Menus and HUD', help: 'Click a part on the picture to hide it.', cls: 'p6', ready: true,
    nodes: [
      h('div', { class: 'mctl' }, group('mskins', 'Style', h('span', { class: 'klab' }, 'Style'), ...Object.entries(SKINS).map(skin)),
        drop('font', 'Lettering', [face(model.pair)], letters), drop('layout', 'Layout', [wire(model.layout), h('span', { class: 'dn' }, LAYOUTS[model.layout][0])], layouts)),
      h('div', { class: 'mfit fit' }, h('div', { class: 'mgrid' }, stage(screen, { edit: true, onPart: turn }),
        h('aside', { class: 'card mside', 'data-keep': 'mside' }, tabs('Screen', screen, [['title', 'Title screen'], ['menu', 'Menu'], ['play', 'Playing']], (id) => actions.walkPlaceShow({ menuShow: id }), 'walk-menu'),
          h('h3', {}, 'On this screen'), h('div', { class: 'togs' }, ...parts.map((p) => h('button', { type: 'button', id: `walk-part-${p.key.replace(/:/g, '-')}`, class: `tog${p.on ? ' on' : ''}`, role: 'switch', 'aria-checked': p.on ? 'true' : 'false', on: { click: () => turn(p.key) } }, h('span', {}, p.name), h('i', {})))))))
    ]
  };
}

/** What these pages add to the design document: { logo, logoInk (it is in one ink, kept white), look: [{ title, line }] }. Nothing from pages nobody has seen, as in a game from before them. */
export function lookForDocument(ctx) {
  const w = walkOf(ctx.state), logo = logoOf(ctx.state), look = [];
  let screens = null;
  if (w.palNow && w.palNow.c) look.push({ title: `Colours: ${w.palNow.name}`, line: `${RANGES[w.palNow.range][0]}: ${RANGE_NOTE[w.palNow.range]} ${w.palNow.c.join(', ')}.` });
  if (w.menus && w.menus.seen) {
    const { model } = lookNow(ctx); use(model);
    screens = { layout: model.layout, parts: HUD.parts('play').map((p) => { const set = ((w.menus || {}).parts || {})[p.key]; return { id: p.key.split(':').pop(), name: p.name, on: p.on, picked: set === undefined ? null : Boolean(set) }; }) };
    const all = HUD.parts('play'), names = (on) => all.filter((p) => p.on === on).map((p) => p.name).join(', ');
    look.push({ title: `Menus and HUD: ${SKINS[model.skin].label.toLowerCase()} style`, line: `${SKINS[model.skin].line}. Lettering: ${model.pair.label}.` });
    look.push({ title: `Layout: ${LAYOUTS[model.layout][0].toLowerCase()}`, line: `On screen while playing: ${names(true) || 'nothing'}.${names(false) ? ` Left out: ${names(false)}.` : ''}` });
  }
  return { logo: logo ? logo.src : null, logoInk: Boolean(logo && logo.style === 'ink'), look, screens };
}

/* ------------------------------- the logo ------------------------------- */

const EMBLEM = [['skull', /zombie|undead|skelet|death|grave|horror/i], ['sword', /sword|knight|blade|warrior|samurai|duel/i], ['crown', /king|queen|castle|kingdom|royal/i], ['wave', /sea|ocean|surf|pirate|ship|boat|river/i], ['leaf', /garden|farm|forest|plant|nature|grow/i], ['paw', /cat|dog|animal|pet|wolf|bear|fox/i], ['moon', /night|moon|dream|sleep/i], ['gear', /robot|machine|factory|engine|steam/i], ['flame', /fire|hell|dragon|volcano|lava/i], ['mountain', /mountain|climb|peak|snow/i], ['bolt', /race|speed|electric|storm|power/i], ['heart', /love|romance|friend|cosy/i], ['key', /mystery|detective|escape|secret/i], ['tree', /island|jungle|survive|wild/i]];
const WHY = { busy: 'A lot of logos at once. Wait a minute, then try again.', daily: 'That is all the logos Forge can draw today. The simple lettering below still works.', visitor: 'You have had all your new logos for today. The simple lettering below still works.', more: 'You have had all your changes for today. The logos you have still work, and there are more tomorrow.', finish: 'You have finished a logo today. You can finish another tomorrow. This one works as it is.', unsafe: 'We can’t draw a logo for that name. Try another.', empty: 'Type a name first.', failed: 'The logos did not come out. Try again.', off: 'Forge can’t draw logos here. The simple lettering below still works.', gone: 'The drawing was cut off before it was done. Start it again when you like.' };
const SIX = [0, 1, 2, 3, 4, 5];
/* One that is not right is not shown. */
const AGAIN = { letters: 'A letter was wrong. Drawing it again.', cut: 'This one did not come out. Drawing it again.', gone: 'This one did not come out' };

/** Why it has this name, as long as it is this name. */
const r0 = (d, state) => (d.nameWhy && d.nameWhyFor === String(state.gameName || '').trim() ? d.nameWhy : '');
/** What the artist is told about the game. */
function brief({ state, data }, model) {
  const d = state.design, w = walkOf(state), r = recordFromState(state), foes = [...(w.mobs || []).map((x) => x.title), w.mobOwn].filter(Boolean).join(', ');
  return { about: d.desc, why: r.nameWhy || '', kind: (ownGame(r, data) || {}).kind || '', feel: ((r.tone || '').replace(/-/g, ' ')), world: d.worldText || d.settingText || '', look: [d.lookText, String(d.artStyle || '').replace(/-/g, ' ')].filter(Boolean).join('. '), player: w.hero || d.playText || '', foes, age: model.age, palette: model.pal.c, single: model.range === 'single' };
}

export function logoPage(ctx) {
  const { state, actions } = ctx, d = state.design, w = walkOf(state);
  actions.walkLogoStatus();
  const { model, choices } = lookNow(ctx, { logo: true }), l = w.logo || {}, sets = l.sets || [], name = String(state.gameName || '').trim(), canDraw = Boolean(state.logos && state.logos.on);
  use(model);
  faces(choices.pairs);
  /* The first six start by themselves, once for a name; what was going on when the page was left or reloaded is picked up. */
  const starting = name && canDraw ? actions.walkLogoArrive(brief(ctx, model)) : '';
  const busy = actions.walkLogoBusy() || (starting ? { step: (l.job || {}).step || 'first', ideas: [], got: [], wrong: {}, soon: true } : null);
  /* Lettering made from a typeface is no logo: only where there are no drawn ones to be had, and it says so. */
  const letters = !canDraw || ['daily', 'visitor', 'off'].includes(state.logoWhy), waiting = Boolean(state.logos && state.logos.asking);
  const at = busy ? -1 : !letters && !l.at ? sets.length : Math.min(l.at || 0, sets.length), set = sets[at - 1] || null, ground = state.logoOn || 'dark', picked = logoOf(state), turn = w.logoTurn || 0;

  const toTitle = (label, id, cls = 'link') => btn(label, () => actions.walkGo('name'), { cls, id });
  /* the name */
  const names = h('section', { class: 'card' }, h('b', { class: 'lnm' }, name || 'No name yet'), r0(d, state) ? h('p', { class: 'fine' }, r0(d, state)) : null, h('div', { class: 'lrow' }, toTitle(name ? 'Change the title' : 'Name your game', 'walk-logo-title')));

  /* the six on show */
  const fonts = [model.pair, ...choices.pairs.filter((x) => x !== model.pair)].slice(0, 7).map((x) => x.title);
  const roles = S.roles(), emblem = (EMBLEM.find(([, re]) => re.test(`${name} ${d.desc || ''}`)) || ['star'])[0];
  const lettered = name && letters && !waiting && !busy && !set ? LOGO.nine({ name, roles: model.range === 'single' ? { ...roles, main: '#9B9B9E', second: '#6C6C70' } : roles, fonts, emblem, skin: model.skin, turn }).slice(0, 6) : [];
  const isOn = (i) => Boolean(l.pick && l.pick.set === at && l.pick.i === i && (at || l.pick.turn === undefined || l.pick.turn === turn));
  const cell = (i, inside, idea, run) => h('button', { type: 'button', id: `walk-logo-${i}`, class: `lgt${isOn(i) ? ' on' : ''}`, ...pressed(isOn(i)), title: idea || `Logo ${i + 1}`, on: { click: run } }, inside, idea ? h('span', {}, idea.replace(/^./, (q) => q.toUpperCase())) : null);
  const ink = (x) => (x && x.style === 'ink' ? 'ink' : '');
  const drawnCell = (x, i) => (x ? cell(i, h('img', { class: ink(x), src: x.src, alt: `Logo ${i + 1} for ${name}` }), x.idea, () => actions.walkLogoPick(at, i, async () => ((state.logoLarge || {})[at] || [])[i] || x.src)) : h('div', { class: 'lgt gone' }, h('span', {}, 'This one did not come out')));
  const letterCell = (x, i) => cell(i, node(x.svg), null, () => actions.walkLogoPick(0, i, () => pictureOfLettering(x.svg, fonts[(i + turn * 4) % fonts.length])));
  const waitCell = (i) => { const g = busy.got[i]; return h('div', { class: `lgt${g ? '' : ' waiting'}`, 'data-wait': String(i) }, g ? h('img', { class: ink(g), src: g.small, alt: '' }) : null, h('span', {}, AGAIN[busy.wrong[i]] || busy.ideas[i] || '')); };
  const grid = (inner, cls = '') => group(`lnine${inner.length > 6 ? '' : ' six'} on-${ground}${isOn((l.pick || {}).i) ? ' lpicked' : ''}${cls}`, 'Logos', ...inner);
  let main;
  if (busy) {
    const cells = busy.step === 'finish' ? [] : SIX.map(waitCell), left = h('div', { class: 'lwait', role: 'status' }, h('b', {}, busy.step === 'finish' ? 'Drawing the finished logo' : busy.ideas.length ? busy.step === 'more' ? 'Drawing six versions' : 'Drawing six logos' : busy.soon && l.job ? 'Picking up your drawing' : busy.step === 'more' ? 'Thinking about your logo' : 'Thinking about your game'), h('span', {}, busy.step === 'finish' ? 'About a minute.' : 'All six come together, in about half a minute. You can go on: they will be here when you are back.'));
    if (busy.step === 'finish') { left.className = 'lfinwait'; if (picked) left.prepend(h('img', { src: picked.src, alt: '' })); main = left; } else main = h('div', { class: `lnine six on-${ground}` }, ...cells, busy.got.some(Boolean) ? null : left);
    ctx.onLogo = () => { if (busy.step === 'finish') return; const old = [...main.querySelectorAll('[data-wait]')]; old.forEach((x, i) => { if (busy.got[i] && !x.querySelector('img')) x.replaceWith(waitCell(i)); }); if (busy.got.some(Boolean)) left.remove(); };
  } else if (!name) main = h('div', { class: 'lnone' }, h('h2', {}, 'A logo needs a name first'), h('p', {}, canDraw ? 'Name your game, and Forge draws six logos for it. You can also go on without one.' : 'Name your game to see it in six kinds of simple lettering. You can also go on without one.'), toTitle('Go to the title', 'walk-logo-name', 'b1'));
  else if (waiting) main = h('div', { class: 'lnone' });
  else if (!set && !letters) main = h('div', { class: 'lnone' }, h('h2', {}, `Six logos for ${name}`), h('p', {}, state.logoWhy ? WHY[state.logoWhy] || WHY.failed : 'They come together, in about half a minute.'), btn(state.logoWhy ? 'Try again' : 'Draw six logos', () => actions.walkLogoDraw('first', brief(ctx, model)), { cls: 'b1', icon: 'pencil', id: 'walk-logo-draw' }));
  else main = grid(set ? set.items.map(drawnCell) : lettered.map(letterCell));

  /* what they picked */
  const change = h('input', { id: 'walk-logo-change', maxlength: '200', placeholder: 'Make the R a sword, less gold', autocomplete: 'off', on: { input: () => { state.logoSay = change.value; const b = document.getElementById('walk-logo-more'); if (b) b.textContent = change.value.trim() ? 'Make this change' : 'More like this'; } } });
  change.value = state.logoSay || '';
  const again = async (step) => { const say = step === 'more' ? change.value.trim() : ''; state.logoSay = ''; actions.walkLogoDraw(step, { ...brief(ctx, model), image: await pngOf(picked.src) }, { change: say }); };
  /* One in one ink is saved as it is on show: white for a dark ground, black for a pale one. */
  const save = async () => { const big = state.logoFull && picked.finished, own = big ? state.logoFull : picked.src; const a = h('a', { href: picked.style === 'ink' && ground === 'white' ? await turned(own, big ? 'image/png' : 'image/webp').catch(() => own) : own, download: `${name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'logo'}.${state.logoFull && picked.finished ? 'png' : 'webp'}` }); a.click(); };
  const pick = h('section', { class: 'card lpk' }, ...(picked && !busy ? [
    h('div', { class: `lsee on-${ground}` }, h('img', { class: ink(picked), src: picked.src, alt: `Your logo for ${name}` })),
    canDraw ? h('label', { for: 'walk-logo-change' }, h('b', {}, 'Change something?')) : null, canDraw ? change : null,
    canDraw ? btn(state.logoSay ? 'Make this change' : 'More like this', () => again('more'), { cls: 'b1', id: 'walk-logo-more' }) : null,
    canDraw && !picked.finished ? btn('Finish this one', () => again('finish'), { icon: 'check', id: 'walk-logo-finish' }) : null,
    h('div', { class: 'lrow' }, btn('Save the picture', save, { cls: 'link', id: 'walk-logo-save' }), btn('No logo', () => actions.walkLogoNone(), { cls: 'link', id: 'walk-logo-none' }))
  ] : picked && busy ? [h('div', { class: `lsee on-${ground}` }, h('img', { class: ink(picked), src: picked.src, alt: `Your logo for ${name}` })), h('p', { class: 'fine' }, busy.step === 'more' ? 'Six new versions of this one are on their way.' : 'This is still your pick.')] : [h('p', { class: 'lempty' }, name ? 'Click the logo that is closest to what you want. It goes on your title screen and in your design document.' : 'Your pick will show here.')]));
  const other = canDraw && name && !busy && set && set.name !== name;

  const all = [...(letters ? [['0', 'Simple lettering']] : []), ...sets.map((x, i) => [String(i + 1), x.kind !== 'more' ? `Drawn ${i + 1}` : `Changed ${i + 1}`])];
  const said = busy || (!set && !letters) ? null : other ? h('p', { class: 'fine lsaid', role: 'status' }, `These were drawn for ${set.name}. Your game is now called ${name}.`) : name && !waiting && !set && letters && !state.logoWhy ? h('p', { class: 'fine lsaid' }, 'Simple lettering, not finished logos. Forge can’t draw logos here yet.') : state.logoWhy ? h('p', { class: 'fine warn', role: 'status' }, WHY[state.logoWhy] || WHY.failed) : set && set.change ? h('p', { class: 'fine lsaid' }, `“${set.change}”`) : set && set.name !== name ? h('p', { class: 'fine lsaid' }, `Drawn for ${set.name}`) : null;
  return {
    title: 'Your logo', help: !name ? 'It goes on your title screen and in your design document.' : letters && !waiting ? 'Pick the lettering that is closest to what you want.' : 'Pick the one that is closest to what you want. You can change it after.', cls: 'p7', ready: true,
    nodes: [h('div', { class: 'fit lfit' }, h('div', { class: 'lg7' }, h('aside', { class: 'lside7' }, names, pick),
      h('section', { class: 'lmain' },
        h('div', { class: 'lbar7' }, all.length > 1 && !busy ? tabs('Every set so far', String(at), all, (k) => actions.walkLogoShow(Number(k)), 'walk-set') : null, said, h('span', { class: 'grow' }),
          name && !busy && !set && letters && !waiting ? btn('Six others', () => { w.logoTurn = turn + 1; actions.walkRedraw(); }, { cls: 'link', icon: 'dice', id: 'walk-logo-others' }) : null,
          canDraw && name && !busy && (set || letters) ? btn(other ? `Draw six for ${name}` : sets.length ? 'Six others' : 'Draw six logos', () => actions.walkLogoDraw('first', brief(ctx, model)), { cls: sets.length && !other ? 'b2' : 'b1', icon: 'pencil', id: 'walk-logo-draw' }) : null,
          tabs('Show them on', ground, [['dark', 'Dark'], ['white', 'Light'], ['title', 'Title screen']], (id) => actions.walkPlaceShow({ logoOn: id }), 'walk-ground')),
        h('div', { class: 'lstage7' }, ground === 'title' && picked && !busy ? h('div', { class: 'lfin' }, stage('title')) : main))))]
  };
}
