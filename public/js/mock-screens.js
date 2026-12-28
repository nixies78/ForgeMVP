/**
 * mock-screens.js - what the four mock-ups on the Colours page say (2026-12-28): a title screen, a main menu, the game with its HUD, and the
 * results. Pure: no DOM. The drawing is the UI kit code (style/kit/kitview.js) over the scene pictures (style/scene.js), so it is instant and free.
 *
 * The HUD follows the kind of game: a race shows the position and the lap, a shooter health and ammo, a puzzle its moves.
 */

import { ensureContrast } from './style/palette-logic.js';
import { CM } from './style/harmony.js';

export const MOCK_VIEWS = [['splash', 'Title screen'], ['main', 'Main menu'], ['play', 'In the game'], ['results', 'Results']];

const h = (els, chips, goal, done, rows, more = {}) => ({ els, chips, goal, done, rows, combat: false, map: 'none', ...more });
const SHOOT = ['health', 'ammo'];

/** By the pack a kind of game is built from (route/kinds.js). chips: [label, value], three at most. goal: the lines of the objective
 * box, and how far off it is. */
const PACKS = {
  'solo-shooter': h([...SHOOT, 'objective'], [], ['Find the red key', 'Reach the way out', '120 m'], 'Level complete', [['Time', '12:41'], ['Enemies beaten', '46 of 52'], ['Secrets', '2 of 5']], { combat: true, map: 'square' }),
  'team-shooter': h(SHOOT, [['Us', '32'], ['Time', '4:12'], ['Them', '27']], null, 'You win', [['Score', '32 : 27'], ['Knocked out', '11'], ['Captured', '3']], { combat: true, map: 'square' }),
  'battle-royale': h(SHOOT, [['Left', '12'], ['Zone', '1:30']], null, '2nd of 60', [['Knocked out', '7'], ['Lasted', '18:24'], ['Points', '+140']], { combat: true, map: 'square' }),
  'action-rpg': h(['health', 'abilities', 'objective'], [], ['Find the old gate', 'Beat its guard', '120 m'], 'Quest complete', [['Gold', '+240'], ['Experience', '+1,150'], ['Found', 'Iron shield']], { map: 'circle' }),
  'action-roguelike': h(['health', 'abilities'], [['Wave', '4'], ['Time', '6:12'], ['Coins', '86']], null, 'You lasted 6 waves', [['Time', '9:47'], ['Beaten', '212'], ['Coins', '+86']], {}),
  'horror-stealth': h(['health', 'objective', 'prompts'], [], ['Find a torch', 'Get out unseen'], 'You got away', [['Time', '14:08'], ['Seen', '3 times'], ['Notes found', '5 of 9']], { prompt: 'Hide' }),
  fighting: h(['health', 'abilities'], [['Round', '2 / 3'], ['Time', '48']], null, 'You win', [['Rounds', '2 : 1'], ['Best combo', '14'], ['Points', '+35']], {}),
  'story-rpg': h(['objective', 'prompts'], [], ['Meet the sailor', 'Find the lost map', '120 m'], 'Chapter 2 complete', [['Friends', '3'], ['Choices made', '11'], ['Places found', '6 of 14']], { map: 'compass', prompt: 'Talk' }),
  'turn-strategy': h(['abilities'], [['Turn', '7'], ['Gold', '480'], ['Units', '12']], null, 'Victory', [['Turns', '18'], ['Units lost', '4'], ['Land held', '61%']], { map: 'square' }),
  'rts-moba': h(['abilities'], [['Gold', '480'], ['Towers', '5 : 3'], ['Time', '16:20']], null, 'Victory', [['Time', '24:51'], ['Towers', '9 : 4'], ['Gold earned', '11,200']], { map: 'square' }),
  'tower-defence': h(['abilities'], [['Wave', '6 / 20'], ['Gold', '480'], ['Lives', '17']], null, 'Wave 20 beaten', [['Lives left', '14'], ['Towers built', '22'], ['Gold', '+350']], {}),
  'shared-world': h(['objective', 'prompts'], [['Coins', '480'], ['Friends', '3']], ['Meet the others', 'Open the big gate'], 'Day done', [['Coins', '+120'], ['Things found', '9'], ['Friends met', '3']], { map: 'circle', prompt: 'Wave' }),
  'life-sim': h(['objective', 'prompts'], [['Day', '4'], ['Coins', '480']], ['Water the garden', 'Visit a neighbour'], 'Day 4 done', [['Coins', '+120'], ['Picked', '14'], ['Friendships', '+2']], { prompt: 'Pick' }),
  platformer: h(['health', 'objective'], [['Coins', '48'], ['Time', '1:26'], ['Lives', '3']], ['Find the hidden key', 'Reach the flag'], 'Level complete', [['Time', '1:58'], ['Coins', '73 of 100'], ['Secrets', '1 of 3']], {}),
  'board-puzzle': h(['objective'], [['Moves', '14'], ['Score', '1,250'], ['Level', '7']], ['Clear the ice', 'Collect 20 berries'], 'Level 7 complete', [['Score', '4,820'], ['Moves left', '6'], ['Coins', '+25']], { board: true }),
  'puzzle-adventure': h(['objective', 'prompts'], [['Clues', '3 / 5']], ['Open the locked door', 'Work out the code'], 'Solved', [['Time', '8:33'], ['Hints used', '1'], ['Clues', '5 of 5']], { prompt: 'Look' }),
  'build-sandbox': h(['health', 'abilities'], [['Wood', '64'], ['Stone', '32'], ['Day', '4']], null, 'Night survived', [['Built', '38'], ['Gathered', '412'], ['Day', '5']], {}),
  management: h(['objective'], [['Money', '12,480'], ['Day', '9'], ['Happy', '86%']], ['Serve 20 guests', 'Open a second room'], 'Day 9 done', [['Earned', '+2,140'], ['Guests', '34'], ['Happy', '91%']], {}),
  'card-game': h(['health'], [['Energy', '3 / 3'], ['Deck', '18']], null, 'You win', [['Turns', '9'], ['Cards played', '31'], ['New card', '1']], {}),
  sports: h([], [['Home', '2'], ['Time', '71:20'], ['Away', '1']], null, 'Full time: 2 : 1', [['Shots', '9'], ['Passes', '214'], ['Points', '+3']], {}),
  racing: h(['objective'], [['Place', '2nd'], ['Lap', '2 / 3'], ['Speed', '142']], ['Hit three boosts', 'Finish first'], 'You came 2nd', [['Time', '1:42.6'], ['Best lap', '0:33.1'], ['Coins', '+120']], { map: 'circle' }),
  party: h(['objective'], [['Round', '2 / 5'], ['Left', '12'], ['Time', '0:38']], ['Grab the crown', 'Hold it 30 seconds'], 'Round won', [['Place', '1st'], ['Stars', '3'], ['Next round', '8 players']], {}),
  'social-deduction': h(['objective', 'prompts'], [['Players', '8']], ['Fix the lights', 'Watch the others'], 'You found them', [['Jobs done', '6 of 6'], ['Votes', '5 : 3'], ['Points', '+80']], { prompt: 'Report' }),
  rhythm: h(['objective'], [['Score', '48,250'], ['Combo', 'x24'], ['Hit', '96%']], ['Hit 20 in a row', 'No misses'], 'Song complete', [['Score', '91,400'], ['Best combo', 'x87'], ['Hit', '94%']], {})
};
const ANY = h(['health', 'objective'], [], ['Find the lost key', 'Open the far gate', '120 m'], 'Level complete', [['Time', '4:12'], ['Found', '7 of 10'], ['Coins', '+120']], {});

/** The HUD and the results for a pack; first person always shows what is held, and a view from above has no crosshair. */
export function mockGame(pack) {
  const g = PACKS[pack] || ANY;
  return { ...g, pack: PACKS[pack] ? pack : null };
}
export const MOCK_PACKS = Object.keys(PACKS);

/** The nearest version of a colour that can be read as words on `on`, made lighter or darker by as little as it takes. */
export function readable(hex, on, min = 4.5) {
  if (CM.contrast(hex, on) >= min) return hex;
  const tries = ['lighter', 'darker'].map((d) => ensureContrast(hex, on, min, d)).filter((c) => CM.contrast(c, on) >= min);
  const gap = (c) => Math.abs(CM.luminance(c) - CM.luminance(hex));
  return tries.sort((a, b) => gap(a) - gap(b))[0] || (CM.contrast('#FFFFFF', on) > CM.contrast('#111318', on) ? '#FFFFFF' : '#111318');
}

/** The palette's colours when they are used for words: on a panel, and on the page's own ground. The fills keep the palette's exact colours. */
export const inksOf = (roles) => inks(roles, roles.panel, roles.text);
/** The same for a frame drawn as pale paper: the kit takes the palette's text colour for the paper and the panel colour for the ink. */
export const paperInksOf = (roles) => inks(roles, roles.text, roles.panel, 5.5);
const inks = (roles, on, words, min = 4.5) => ({
  main: readable(roles.main, on, min), accent: readable(roles.accent, on, min), success: readable(roles.success, on, min), warning: readable(roles.warning, on, min),
  text: readable(words, on, min), title: readable(roles.main, roles.background, 4.5), ground: readable(roles.text, roles.background)
});
