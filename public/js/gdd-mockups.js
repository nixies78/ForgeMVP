/**
 * gdd-mockups.js - the "Screens and mock-ups" part of the design document (2026-12-08).
 *
 * From the creator's own picks (UI kit, palette, HUD contents, minimap, camera, setting) this describes three screens of the game: the in-game
 * HUD, the title screen and a pop-up with a notification. The pictures are drawn in the browser by gdd-scene-render.js on the same scene
 * pictures and UI kit code the Style stage uses; this file holds the text side (titles, numbered callouts, the widget list) and has no DOM.
 *
 * Each picture has numbered callouts naming its elements; the list of callouts doubles as the widget list for the build.
 * With no style data the pictures are left out and the callouts are still listed, so the document says what the screens will contain.
 *
 * Pure: no DOM, no network.
 */

import { sceneModel } from './style/style.js';
import { hudList } from './design-looks.js';

export const MOCK_W = 1280;
export const MOCK_H = 720;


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

/* the same for a game of their own (gdd-own.js hudOf): what each kind is built with */
const OWN_WIDGET = { health: 'Progress Bar', progress: 'Progress Bar', lives: 'Horizontal Box (icons)', minimap: 'Image + Overlay', objective: 'Border + Text Block', prompt: 'Horizontal Box (key + Text Block)', talk: 'Border + Text Block', choices: 'Vertical Box (Buttons)', cards: 'Horizontal Box (Buttons)' };

const PIECE = (id, label, widget, note) => ({ id, label, widget, note });

/** The text of each screen's callouts, from the creator's picks. Always available, with or without a kit. */
export function mockSpec(lib, record, own = null) {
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
  if (own) play.splice(0, play.length, ...own.hud.map((h, i) => PIECE(`own-${i}`, h.label, OWN_WIDGET[h.kind] || 'Text Block', h.note || 'What it says now.')));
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
  if (own) {
    /* A screen this game does not have is left out, rather than showing one from another game. */
    const { words, picture } = own;
    const over = picture ? ', over the picture of their world' : '';
    const pops = [...(words.popup ? popup.slice(0, 3) : []), ...(words.toast ? [popup[3]] : [])];
    return {
      ok: Boolean(m), kit: m ? m.kit : null, kitLabel, own,
      screens: [
        play.length ? { id: 'hud', title: 'In-game HUD', caption: `What the player sees while playing${m ? `, in the ${kitLabel} style` : ''}${over}. The numbers match the widget list below.`, callouts: play } : null,
        { id: 'title', title: 'Title screen', caption: `The first screen: the name, then the choices${over}.`, callouts: title },
        pops.length ? { id: 'popup', title: 'Pop-ups and notifications', caption: [words.popup ? `A message this game shows: "${words.popup.title}".` : '', words.toast ? `A short notification: "${words.toast}".` : ''].filter(Boolean).join(' '), callouts: pops } : null
      ].filter(Boolean).map((s) => ({ ...s, callouts: s.callouts.map((c, i) => ({ n: i + 1, ...c })) }))
    };
  }
  return {
    ok: Boolean(m), kit: m ? m.kit : null, kitLabel,
    screens: [
      { id: 'hud', title: 'In-game HUD', caption: `What the player sees while playing${m ? `, in the ${kitLabel} style` : ''}${hasMap ? ', with the minimap' : ''}. The numbers match the widget list below.`, callouts: play },
      { id: 'title', title: 'Title screen', caption: 'The first screen: the name, then the choices, over the game world.', callouts: title },
      { id: 'popup', title: 'Pop-ups and notifications', caption: 'A message box in the middle and a short notification at the side.', callouts: popup }
    ].map((s) => ({ ...s, callouts: s.callouts.map((c, i) => ({ n: i + 1, ...c })) }))
  };
}

/**
 * The three screens of the document: their titles, captions and numbered callouts. The pictures themselves are drawn in the browser on
 * the Style stage's own scene pictures (gdd-scene-render.js), so here every screen has `svg: null`. `hasKit` says whether the
 * game has the look data to draw them from (a document built without it still lists the elements).
 */
export function buildMockups({ lib, record, own = null }) {
  const spec = mockSpec(lib, record, own);
  return { ...spec, hasKit: Boolean(spec.ok), screens: spec.screens.map((s) => ({ ...s, svg: null })) };
}

/** The widget list as table rows for the document: [screen, number, element, widget, what it does]. */
export function widgetRows(mock) {
  return mock.screens.flatMap((s) => s.callouts.map((c) => [s.title, String(c.n), c.label, c.widget, c.note]));
}
