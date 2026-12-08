/**
 * gdd-mockups.js - the "Screens and mock-ups" part of the design document (2026-12-08).
 *
 * From the creator's own picks (UI kit, palette, HUD contents, minimap, camera, setting) this draws three pictures of the
 * game as plain SVG text: the in-game HUD, the title screen and a pop-up with a notification. Every interface part is made by the
 * UI kit library (public/js/style/kit/kitlib.js, no DOM, same code the Style stage uses) at the exact size it is drawn, so the
 * picture is sharp at any scale. The backdrop is drawn from shapes in the palette (the Style stage's scene photographs are
 * not used here, so the same picture builds in a browser, in Node and in the PDF).
 *
 * Each picture has numbered callouts naming its elements; the list of callouts doubles as the widget list for the build.
 * With no kit loaded (or an unknown one) the pictures are left out and the callouts are still listed, so the document
 * says what the screens will contain even when it cannot draw them.
 *
 * Pure: no DOM, no network. `kitLib` is window.KitLib in the browser, require('kitlib.js') in Node, or null.
 */

import { sceneModel } from './style/style.js';
import { hudList } from './design-looks.js';
import { mix, onColour } from './gdd-pro-art.js';

export const MOCK_W = 1280;
export const MOCK_H = 720;
const FONT = '"Trebuchet MS","Segoe UI",Arial,sans-serif';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const b64 = (s) => (typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64'));

/* what each HUD element is called in the build (the UMG widget list) */
const WIDGET = {
  health: ['Health bar', 'Progress Bar', 'Shows current health; fills from the left and flashes when low.'],
  ammo: ['Ammo counter', 'Text Block', 'Current and spare ammo or item count.'],
  objective: ['Objective panel', 'Border + Text Block', 'The current goal in one line, top left.'],
  timer: ['Timer', 'Text Block', 'Round or match time, top centre.'],
  minimap: ['Minimap', 'Image + Overlay', 'A map of the area with the player and the goal.'],
  prompts: ['Interaction prompt', 'Horizontal Box (key + Text Block)', 'Appears near something the player can use; names the key.'],
  stat: ['Score and counters', 'Text Block', 'Score, round, money or other running totals.'],
  reticle: ['Crosshair', 'Image', 'Centre aim point; hidden when the camera has no aim.']
};

const PIECE = (id, label, widget, note) => ({ id, label, widget, note });

/** The text of each screen's callouts, from the creator's picks. Always available, with or without a kit. */
export function mockSpec(lib, record) {
  const m = lib && lib.style ? sceneModel(lib, record, null) : null;
  const hud = m ? m.els : [];
  const stats = m ? m.stats : [];
  const hasMap = m ? m.minimap !== 'none' : false;
  const camera = record.camera || 'over-the-shoulder';
  const aims = ['first-person', 'over-the-shoulder'].includes(camera) && m && m.combat;
  const kitLabel = m && lib.looks && lib.looks.menus && lib.looks.menus[m.kit] ? lib.looks.menus[m.kit].label : (m ? m.kit : 'the chosen kit');
  const play = [];
  if (hud.includes('health')) play.push(PIECE('health', ...WIDGET.health));
  if (hud.includes('ammo')) play.push(PIECE('ammo', ...WIDGET.ammo));
  if (hud.includes('objective')) play.push(PIECE('objective', ...WIDGET.objective));
  if (hud.includes('timer')) play.push(PIECE('timer', ...WIDGET.timer));
  if (hasMap) play.push(PIECE('minimap', ...WIDGET.minimap));
  if (hud.includes('prompts')) play.push(PIECE('prompts', ...WIDGET.prompts));
  if (stats.length) play.push(PIECE('stat', ...WIDGET.stat));
  if (aims) play.push(PIECE('reticle', ...WIDGET.reticle));
  if (!play.length) play.push(PIECE('objective', ...WIDGET.objective));
  const title = [
    PIECE('logo', 'Game title', 'Text Block', 'The game name, large, over the backdrop.'),
    PIECE('play', 'Play button', 'Button', 'Starts the game; the first button and the default focus.'),
    PIECE('options', 'Options button', 'Button', 'Opens settings (sound, controls).'),
    PIECE('quit', 'Quit button', 'Button', 'Leaves the island.'),
    PIECE('credit', 'Version line', 'Text Block', 'Small line at the foot: version and creator.')
  ];
  const popup = [
    PIECE('dialog', 'Pop-up frame', 'Border / Canvas Panel', 'The box that holds a message in the middle of the screen.'),
    PIECE('ptitle', 'Pop-up title and message', 'Text Block', 'What happened and what to do next.'),
    PIECE('confirm', 'Confirm button', 'Button', 'Closes the pop-up and carries on.'),
    PIECE('toast', 'Notification', 'Horizontal Box (icon + Text Block)', 'A short message that appears, then fades (item found, objective done).')
  ];
  return {
    ok: Boolean(m), kit: m ? m.kit : null, kitLabel,
    screens: [
      { id: 'hud', title: 'In-game HUD', caption: `What the player sees while playing${m ? `, in the ${kitLabel} style` : ''}${hasMap ? ', with the minimap' : ''}. The numbers match the widget list below.`, callouts: play },
      { id: 'title', title: 'Title screen', caption: 'The first screen: the name, then the choices, over the game world.', callouts: title },
      { id: 'popup', title: 'Pop-ups and notifications', caption: 'A message box in the middle and a short notification at the side.', callouts: popup }
    ].map((s) => ({ ...s, callouts: s.callouts.map((c, i) => ({ n: i + 1, ...c })) }))
  };
}

/** The three pictures, as { id: svg text }. Empty when there is no kit (or no style data), and the callouts still stand. */
export function buildMockups({ lib, record, kitLib, name = 'Untitled game' }) {
  const spec = mockSpec(lib, record);
  const m = lib && lib.style ? sceneModel(lib, record, null) : null;
  const kit = kitLib && m && kitLib.kits ? kitLib.kits[m.kit] : null;
  const screens = spec.screens.map((s) => ({ ...s, svg: null }));
  if (!kit || !m) return { ...spec, hasKit: false, screens };
  const roles = { life: kitLib.LIFE || '#e0323c', ...m.roles };
  const resolve = kitLib.colorResolver(roles);
  const part = (id, x, y, w, h, o) => {
    try {
      const svg = kitLib.partSvg(kit, id, Math.round(w), Math.round(h), resolve, { shape: 'between', ...(o || {}) });
      return `<image x="${x}" y="${y}" width="${w}" height="${h}" href="data:image/svg+xml;base64,${b64(svg)}"/>`;
    } catch (e) {
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${roles.panel}" stroke="${roles.main}" stroke-width="2"/>`;
    }
  };
  const text = (t, x, y, size, o = {}) => `<text x="${x}" y="${y}" font-family='${FONT}' font-size="${size}" font-weight="${o.weight || 700}" fill="${o.fill || roles.text}" text-anchor="${o.anchor || 'start'}"${o.spacing ? ` letter-spacing="${o.spacing}"` : ''}>${esc(t)}</text>`;
  const ink = onColour(roles.panel);
  const backdrop = (dim) => {
    const sky = mix(roles.background, roles.main, 0.28);
    const far = mix(roles.background, roles.secondary, 0.35);
    const near = mix(roles.background, roles.main, 0.12);
    const top = m.camera === 'top-down' || m.camera === 'isometric';
    let g = `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky}"/><stop offset="1" stop-color="${roles.background}"/></linearGradient></defs><rect width="${MOCK_W}" height="${MOCK_H}" fill="url(#bg)"/>`;
    if (top) {
      for (let i = 0; i < 12; i += 1) g += `<rect x="${(i * 97) % 1100 + 20}" y="${(i * 151) % 560 + 30}" width="${90 + (i % 4) * 30}" height="${70 + (i % 3) * 30}" rx="6" fill="${i % 2 ? far : near}" opacity=".85"/>`;
    } else {
      g += `<polygon points="0,470 160,300 300,430 470,260 650,440 840,290 1010,430 1160,320 1280,440 1280,720 0,720" fill="${far}"/>`;
      g += `<polygon points="0,560 220,450 420,540 640,440 900,550 1100,470 1280,560 1280,720 0,720" fill="${near}"/>`;
      g += `<rect y="600" width="${MOCK_W}" height="120" fill="${mix(roles.background, '#000000', 0.25)}"/>`;
      if (['over-the-shoulder', 'side-on'].includes(m.camera)) g += `<ellipse cx="${m.camera === 'side-on' ? 420 : 640}" cy="600" rx="60" ry="10" fill="#000" opacity=".3"/><rect x="${m.camera === 'side-on' ? 395 : 615}" y="470" width="50" height="120" rx="22" fill="${roles.secondary}"/><circle cx="${m.camera === 'side-on' ? 420 : 640}" cy="450" r="26" fill="${roles.accent}"/>`;
    }
    if (dim) g += `<rect width="${MOCK_W}" height="${MOCK_H}" fill="#000" opacity="${dim}"/>`;
    return g;
  };
  /* callout marker: a numbered disc with a light ring so it reads on any backdrop */
  const dot = (n, x, y) => `<g><circle cx="${x}" cy="${y}" r="17" fill="#ffffff" stroke="#14161a" stroke-width="3"/><text x="${x}" y="${y + 6.5}" font-family='${FONT}' font-size="19" font-weight="800" fill="#14161a" text-anchor="middle">${n}</text></g>`;
  const wrapSvg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MOCK_W} ${MOCK_H}" width="${MOCK_W}" height="${MOCK_H}">${inner}</svg>`;

  /* ---------- 1. the HUD ---------- */
  const call = (id) => spec.screens[0].callouts.find((c) => c.id === id);
  let hud = backdrop(0);
  const dots = [];
  const mark = (id, x, y) => { const c = call(id); if (c) dots.push(dot(c.n, x, y)); };
  if (call('health')) {
    hud += part('bar_frame', 40, 628, 380, 44);
    hud += `<g><clipPath id="hf"><rect x="40" y="628" width="${Math.round(380 * 0.72)}" height="44"/></clipPath><g clip-path="url(#hf)">${part('bar_fill', 40, 628, 380, 44, { role: 'life' })}</g></g>`;
    hud += text('HEALTH 72', 56, 656, 18, { fill: onColour(roles.life), spacing: 1 });
    mark('health', 430, 618);
  }
  if (call('ammo')) {
    hud += part('strip', 1040, 628, 200, 44) + text('24 / 90', 1140, 659, 24, { anchor: 'middle', fill: onColour(roles.panel) });
    mark('ammo', 1240, 618);
  }
  if (call('objective')) {
    hud += part('panel', 40, 36, 340, 104) + text('OBJECTIVE', 62, 68, 15, { fill: roles.accent, spacing: 2 }) + text('Find the iron key', 62, 100, 24, { fill: onColour(roles.panel) }) + text('0 of 1 found', 62, 124, 16, { weight: 400, fill: onColour(roles.panel) });
    mark('objective', 390, 40);
  }
  if (call('timer')) {
    hud += part('strip', 560, 30, 160, 48) + text('2:45', 640, 66, 28, { anchor: 'middle', fill: onColour(roles.panel) });
    mark('timer', 730, 30);
  }
  if (call('minimap')) {
    const sq = m.minimap === 'square' || m.minimap === 'square-corner';
    hud += part(sq ? 'map_square' : 'map_round', 1060, 30, 190, 190);
    hud += `<circle cx="1155" cy="125" r="6" fill="${roles.accent}" stroke="#fff" stroke-width="2"/><circle cx="1195" cy="95" r="5" fill="${roles.warning}"/>`;
    mark('minimap', 1052, 40);
  }
  if (call('prompts')) {
    hud += part('strip', 520, 540, 240, 48) + part('keycap', 534, 544, 40, 40) + text('E', 554, 572, 22, { anchor: 'middle', fill: onColour(roles.accent) }) + text('Open the door', 588, 572, 20, { fill: onColour(roles.panel), weight: 600 });
    mark('prompts', 770, 536);
  }
  if (call('stat')) {
    const chips = (lib.style.statChips ? m.stats : []).slice(0, 3).map((id) => lib.style.statChips[id]);
    chips.forEach(([label, value], i) => {
      hud += part('strip', 40 + i * 190, 160, 180, 44) + text(`${label} ${value}`, 130 + i * 190, 190, 18, { anchor: 'middle', fill: onColour(roles.panel) });
    });
    mark('stat', 28, 150);
  }
  if (call('reticle')) {
    hud += part('reticle', 600, 320, 80, 80);
    mark('reticle', 700, 330);
  }
  hud += dots.join('');

  /* ---------- 2. the title screen ---------- */
  const tcall = (id) => spec.screens[1].callouts.find((c) => c.id === id);
  let title = backdrop(0.35);
  const big = String(name).length > 14 ? 76 : 96;
  title += text(String(name), 640, 220, big, { anchor: 'middle', fill: '#ffffff', weight: 800 });
  title += `<rect x="440" y="244" width="400" height="6" rx="3" fill="${roles.accent}"/>`;
  const buttons = [['Play', 'play', true], ['Options', 'options', false], ['Quit', 'quit', false]];
  buttons.forEach(([label, id, hot], i) => {
    const y = 330 + i * 92;
    title += part(hot ? 'button_hover' : 'button', 480, y, 320, 72) + text(label.toUpperCase(), 640, y + 47, 28, { anchor: 'middle', fill: onColour(hot ? roles.accent : roles.panel), spacing: 3 });
    const c = tcall(id); if (c) title += dot(c.n, 480 - 28, y + 36);
  });
  title += text('v0.1 draft · made in UEFN with Forge', 640, 690, 17, { anchor: 'middle', fill: '#ffffff', weight: 400 });
  title += dot(tcall('logo').n, 330, 190) + dot(tcall('credit').n, 400, 684);

  /* ---------- 3. pop-ups ---------- */
  const pcall = (id) => spec.screens[2].callouts.find((c) => c.id === id);
  let pop = backdrop(0.45);
  pop += part('dialog', 400, 150, 480, 380);
  pop += text('Objective complete', 640, 250, 36, { anchor: 'middle', fill: onColour(roles.panel) });
  pop += text('You found the iron key.', 640, 306, 22, { anchor: 'middle', fill: onColour(roles.panel), weight: 400 });
  pop += text('Take it to the tower to open the gate.', 640, 340, 22, { anchor: 'middle', fill: onColour(roles.panel), weight: 400 });
  pop += part('button_hover', 520, 420, 240, 68) + text('CONTINUE', 640, 463, 26, { anchor: 'middle', fill: onColour(roles.accent), spacing: 3 });
  pop += part('strip', 900, 48, 330, 56) + `<circle cx="934" cy="76" r="14" fill="${roles.success}"/>` + text('✓', 934, 83, 20, { anchor: 'middle', fill: onColour(roles.success) }) + text('New item: Iron key', 962, 84, 22, { fill: onColour(roles.panel), weight: 600 });
  pop += dot(pcall('dialog').n, 396, 154) + dot(pcall('ptitle').n, 880, 240) + dot(pcall('confirm').n, 508, 410) + dot(pcall('toast').n, 890, 52);

  const svgs = { hud: wrapSvg(hud), title: wrapSvg(title), popup: wrapSvg(pop) };
  return { ...spec, hasKit: true, screens: spec.screens.map((s) => ({ ...s, svg: svgs[s.id] })) };
}

/** The widget list as table rows for the document: [screen, number, element, widget, what it does]. */
export function widgetRows(mock) {
  return mock.screens.flatMap((s) => s.callouts.map((c) => [s.title, String(c.n), c.label, c.widget, c.note]));
}
