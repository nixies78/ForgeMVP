/**
 * What somebody wrote, or picked themselves, comes before Forge's guess: the light, the colours and the menu style (2026-12-31, the third group test:
 * "soft daylight" became "Lamps only" in the document, a pink, teal and yellow court was given denim and rust, and "Historic" was printed as "Gothic grimdark").
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadLibrary } from '../public/js/gdd-library.js';
import { artDirection } from '../public/js/design-looks.js';
import { applyWorld } from '../public/js/world-words.js';
import { coloursAsked, lightAsked, lightSaid } from '../public/js/look-words.js';
import { missing, suggestedPalette } from '../public/js/look/model.js';
import { SKINS } from '../public/js/look/lists.js';
import { coloursPicked } from '../public/js/doc-front.js';

const lib = await loadLibrary(async (f) => JSON.parse(await readFile(new URL(`../public/data/library/${f}`, import.meta.url), 'utf8')));
const LAMPS = { settings: [], themes: [], refs: [], said: {}, light: 'lamps-only' };
const design = (worldText, lookText) => ({ worldText, lookText, confirmed: {}, walk: {}, refs: [], route: {} });
const read = (d) => { applyWorld(d, lib, { ...LAMPS }); return d.lookHints.light; };
const COURT = { worldText: 'A bright white tennis court with pink, teal and yellow Memphis squiggles everywhere.', lookText: '' };

test('the light they wrote is the light, and a room is not lit by lamps for being a room', () => {
  assert.equal(read(design('A cosy little bedroom made of felt and wool, in soft daylight', 'Wool felt: visible fluff, soft daylight')), 'bright-midday');
  assert.equal(read(design('A snowed-in ski hotel in the French Alps, winter 1966.', 'Like 1960s film posters: flat bold colour')), undefined, 'the style and the feeling decide');
  assert.equal(read(design('A palace that never sleeps, with dark rooms and candles', 'Black cut-out shapes on glowing paper')), 'lamps-only', 'it stays where the words are about it');
  assert.equal(read(design('A station office', 'lonely pools of lamplight, deep green shadow')), 'lamps-only');
});

test('light is told by its own name, not by a lamp in the game', () => {
  assert.deepEqual(lightSaid('Wool felt, soft daylight, buttons'), { id: 'bright-midday', words: 'soft daylight' });
  assert.equal(lightSaid('At night there is no sun, and when it rains the bottom row floods.'), null);
  assert.equal(lightSaid('you put up lamps to keep the moths away'), null);
  assert.equal(lightSaid('no daylight down here'), null);
  assert.equal(lightAsked({ worldText: 'Sleeping towns at dusk', lookText: '' }).id, 'dusk');
});

test('the document says the light as they wrote it, and says so when what they picked is something else', () => {
  const at = (more) => artDirection(lib, { gameTypeKey: 'adventure_rpg', camera: 'over-the-shoulder', lookText: 'wool felt, soft daylight', artStyle: 'clay', light: 'lamps-only', confirmed: {}, ...more });
  const line = (d) => d.rows.find((r) => r.title === 'Light').line;
  assert.match(line(at({})), /^Soft daylight\. Those are your words/);
  assert.doesNotMatch(line(at({})), /lamps/i);
  assert.match(at({}).guide.sections.find((s) => s.id === 'light').text, /^Soft daylight/);
  assert.match(line(at({ confirmed: { light: true } })), /^Lamps only, which you picked\..*You also wrote “soft daylight”/);
});

test('the suggested colours are the ones they wrote, in the look or in the place', () => {
  const asked = coloursAsked(COURT);
  for (const range of ['full', 'limited']) {
    const p = suggestedPalette(lib, range, 'muted-earth', asked);
    assert.equal(p.name, 'From your words');
    assert.deepEqual(missing(asked, p), []);
  }
  assert.equal(suggestedPalette(lib, 'single', 'muted-earth', asked).id, 's-rose');
  assert.deepEqual(coloursAsked({ worldText: 'A house with a red door', lookText: '' }).basic, [], 'one colour in the place is a thing in it');
  assert.equal(suggestedPalette(lib, 'limited', 'muted-earth', coloursAsked({ lookText: 'cosy knitted wool' })).id, suggestedPalette(lib, 'limited', 'muted-earth').id, 'nothing said, nothing changed');
  assert.ok(missing(asked, { c: ['#15202E', '#3B5E8C', '#F1ECE2', '#D8672E'] }).includes('pink'), 'a set of another colour is said to be one');
});

test('a menu style has one name: what they pressed is what the document prints', () => {
  for (const s of Object.values(SKINS)) assert.equal(lib.looks.menus[s.kit].label, s.label);
  assert.doesNotMatch(JSON.stringify(lib.looks.menus), /grimdark/i);
});

test('the text of the document is told the colours they picked, unless they wrote their own', () => {
  const own = { palette: 'own', paletteOwn: '#FF5A1C,#7D7D80,#FF5A1C,#0A0A0B,#222222,#F5F5F5,#D8D8DA,#B9B9BC', confirmed: { palette: true } };
  assert.match(coloursPicked({ ...own, lookText: 'black and white with one neon colour' }), /orange/);
  assert.equal(coloursPicked({ ...own, lookText: 'pink and green' }), '');
  assert.equal(coloursPicked({ ...own, confirmed: {} }), '');
});
