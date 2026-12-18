/**
 * Screens - Camera (#/camera) and Controls (#/controls), after the game type's questions and before How it plays.
 *
 * 2026-12-06, Edward: "we're going to need to decide the camera view ... first person, like over the shoulder, above
 * view, side scroller, sort of isometric ... then we're going to need controls ... WASD, click to go to a place. Sort
 * of a constant runner ... or purely UI ... the other thing can be no player character might need to be put into how
 * the camera works."
 *
 * The values are the design record's (design-record.js VALUE_LABELS camera and controls). "No player character" is a
 * camera. The camera decides which controls fit (CONTROLS_FOR_CAMERA): a side-scroller offers left, right and jump or
 * an auto-runner, and with no player character the game is played through its UI, so the Controls page is skipped.
 * The game type narrows both (play-defaults.json allowedCameras and allowedControls): a tycoon is not offered an
 * auto-runner or driving.
 * Until the creator picks, the record holds the game type's best guess (play-defaults.json, drafted), marked "Best
 * guess" on its tile. Picking a tile moves straight on. Both come back as cards on How it plays, to change later.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { shapeIcon } from '../choice-icon.js';
import { VALUE_LABELS, controlsFor, camerasFor } from '../../design-record.js';

export const PLAY_SCREENS = {
  camera: {
    field: 'camera',
    title: 'How does the camera see the player?',
    lead: 'It shapes the level, the controls and how the game feels.',
    prompt: 'Point at a view to read what it means.',
    lines: {
      'first-person': "Through the player's own eyes. Good for aiming and for scares.",
      'over-the-shoulder': "Just behind the player, the usual Fortnite view. You see your character and what's ahead.",
      'top-down': 'Straight down from above. You see the whole room at once.',
      isometric: 'Down at an angle, like a model on a table. Good for tactics and building.',
      'side-on': 'From the side. The player runs left and right and jumps.',
      fixed: 'The camera stays put while players move in front of it. Good for party games and quizzes.',
      'no-character': 'No one to walk around as. The game is the board, the buttons and the menus.'
    }
  },
  controls: {
    field: 'controls',
    title: 'How do players control it?',
    lead: 'Only the controls that suit your camera and your game are shown.',
    prompt: 'Point at one to read what it means.',
    lines: {
      'move-and-look': 'WASD or a stick to move, the mouse or the other stick to look and aim.',
      'click-to-move': 'Click or tap a spot and the character goes there.',
      'left-right-jump': 'Left, right and jump, and nothing else.',
      'auto-run': 'The character runs on its own. Players steer, jump and slide to stay alive.',
      drive: 'Players steer a car, a boat or a plane.',
      'ui-only': 'Buttons and menus only. Nothing to walk around.'
    }
  }
};

export const renderCamera = (ctx) => renderPlay(ctx, PLAY_SCREENS.camera);
export const renderControls = (ctx) => renderPlay(ctx, PLAY_SCREENS.controls);

function renderPlay(ctx, screen) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const { field } = screen;
  const confirmed = Boolean((d.confirmed || {})[field]);
  const value = d[field] || null;
  const chosen = confirmed ? value : null;
  const guess = confirmed ? null : value;
  const ids = field === 'controls' ? controlsFor(d.camera, lib, state.gameTypeKey) : camerasFor(lib, state.gameTypeKey);
  const options = ids.map((id) => ({ id, label: VALUE_LABELS[field][id], line: screen.lines[id] || '' }));
  const explain = (o) => `${o.label}: ${o.line}`;
  const current = options.find((o) => o.id === chosen) || null;

  const line = h('p', { class: 'g-xp-explain', id: `g-${field}-explain`, 'aria-live': 'polite' }, current ? explain(current) : screen.prompt);
  const rest = () => (line.textContent = current ? explain(current) : screen.prompt);
  let leaving = false;

  const tiles = options.map((o) => {
    const isChosen = o.id === chosen;
    const tile = h(
      'button',
      {
        type: 'button',
        class: `g-xp-tile g-play-tile${isChosen ? ' is-selected' : ''}`,
        'aria-pressed': isChosen ? 'true' : 'false',
        'aria-describedby': `g-${field}-explain`,
        'data-value': o.id,
        on: {
          mouseenter: () => (line.textContent = explain(o)),
          focus: () => (line.textContent = explain(o)),
          mouseleave: rest,
          blur: rest,
          click: () => {
            if (leaving) return;
            leaving = true;
            tile.classList.add('is-selected');
            actions.choosePlay(field, o.id);
          }
        }
      },
      shapeIcon(field, o.id, 'g-xp-icon'),
      h('span', { class: 'g-xp-label' }, o.label),
      o.id === guess ? h('span', { class: 'g-option-marker g-guess' }, 'Best guess') : null,
      h('span', { class: 'g-xp-tick', 'aria-hidden': 'true' }, '✓')
    );
    return tile;
  });

  return frag(
    eyebrow(`How it plays · ${field === 'camera' ? 'Camera' : 'Controls'}`),
    pageTitle(screen.title, { className: 'is-oneline' }),
    lead(screen.lead),
    h('div', { class: `g-xp-row g-play-row g-xp-row-${options.length}`, role: 'group', 'aria-label': screen.title }, ...tiles),
    line,
    buttonRow([button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() })], { sticky: true })
  );
}
