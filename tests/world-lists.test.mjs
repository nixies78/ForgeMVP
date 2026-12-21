/**
 * The tested setting, theme, style and kit lists (public/js/world-lists.js, public/data/library/world-lists.json, 2026-12-21):
 * the lists themselves and their pictures, the Forge places and styles mapped onto them, the new page order (where it is set and
 * what it is about first, colours never asked, the starter pack after Assets), the starter pack and its five swaps, the review
 * screen's world tiles, links, the document, and the server's world guess.
 *
 * Run:  node tests/world-lists.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadLibrary } from '../public/js/gdd-library.js';
import { parseData } from '../public/js/guide/data.js';
import { emptyRecord, applyDefaults, lookPages, settingDone, recordToQuery, recordFromQuery } from '../public/js/design-record.js';
import { createState, applyRecordToState, nextDesignStep, recordFromState, predecessor } from '../public/js/guide/state.js';
import { KINDS } from '../public/js/route/kinds.js';
import {
  MAX_SWAPS, worldOf, settingOfPlace, placeForSetting, worldSettingOf, suggestedThemes, themeSuits, themeGroupsFor, styleBaseOf, kitOf,
  starterPack, nextSwap, addSwap, swapList, setWorldSetting, worldTiles, applyWorldReview, worldDocLines
} from '../public/js/world-lists.js';
import { acceptWorld, buildWorldPrompt } from '../server/describe-world.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const lib = await loadLibrary(async (file) => readJson(`public/data/library/${file}`));
const dataset = parseData(readJson('public/data/uefn_device_logic.json'));
const w = worldOf(lib);
const media = (stem) => path.join(root, 'public', 'concepts', '_media', `${stem}.webp`);

test('50 settings in 7 groups and 65 themes in 11 groups, each listed once, each with a line and a picture', () => {
  assert.ok(w, 'the library loads world-lists.json');
  assert.equal(Object.keys(w.settings).length, 50);
  assert.equal(w.settingGroups.length, 7);
  assert.equal(Object.keys(w.themes).length, 65);
  assert.equal(w.themeGroups.length, 11);
  const inGroups = w.settingGroups.flatMap((g) => g.settings);
  assert.equal(new Set(inGroups).size, 50);
  assert.equal(new Set(w.themeGroups.flatMap((g) => g.themes)).size, 65);
  for (const s of Object.values(w.settings)) {
    assert.ok(s.label && s.line && s.examples.length, s.id);
    assert.ok(fs.existsSync(media(s.icon)), `${s.id} has its picture (${s.icon})`);
    for (const slot of ['environment', 'props', 'enemies', 'characters', 'ui']) assert.ok((s.assets[slot] || []).length >= 3, `${s.id} has ${slot} for the starter pack`);
  }
  for (const t of Object.values(w.themes)) {
    assert.ok(t.label && t.line, t.id);
    for (const r of ['', '.mask-dark', '.mask-main', '.mask-light']) assert.ok(fs.existsSync(media(`${t.icon}${r}`)), `${t.id} icon${r}`);
  }
  for (const g of w.settingGroups) assert.ok(fs.existsSync(media(g.icon)), `${g.id} group picture`);
  assert.ok(fs.existsSync(media('choice-icons/look/f-painterly')), 'the painterly finish has its icon');
});

test('every Forge place maps to a real setting, the poor fits have a better home, and every style to a main style and a base', () => {
  const places = lib.settingGroups.flatMap((g) => g.settings.map((s) => s.id));
  assert.equal(Object.keys(w.placeMap).length, 71);
  for (const id of places) {
    const m = w.placeMap[id];
    assert.ok(m && w.settings[m.setting], `${id} maps to a setting`);
    if (m.theme) assert.ok(w.themes[m.theme], `${id} theme ${m.theme}`);
  }
  assert.equal(Object.values(w.placeMap).filter((m) => m.fit === 'poor').length, 0, 'no place is left on a poor fit');
  assert.equal(settingOfPlace(lib, 'beach-town'), 'seaside-town');
  assert.equal(settingOfPlace(lib, 'future-city'), 'bright-future-city');
  assert.equal(settingOfPlace(lib, 'oil-rig'), 'industrial-outdoors');
  assert.equal(settingOfPlace(lib, 'victorian-streets'), 'industrial-steampunk');
  for (const id of Object.keys(lib.looks.styles)) {
    const b = styleBaseOf(lib, id);
    assert.ok(b && w.mainStyles[b.main] && w.bases[b.base], `${id} has a main style and a base`);
  }
  assert.equal(styleBaseOf(lib, 'painterly').addon, 'painterly', 'Forge\'s painterly style gets the new finish');
  assert.equal(lib.looks.styles.painterly.finish, 'painterly');
  assert.ok(lib.looks.finishes.painterly);
  for (const k of KINDS) assert.ok(w.kits[w.kindKit[k.id]], `${k.id} has a gameplay kit`);
});

test('a setting keeps its one Forge place, a place it already has, or becomes "Describe your own" with its name', () => {
  assert.equal(placeForSetting(lib, 'wild-west'), 'wild-west');
  assert.equal(placeForSetting(lib, 'institutional-facility', 'prison'), 'prison', 'the creator\'s place stays');
  assert.equal(placeForSetting(lib, 'institutional-facility'), null, 'a wide setting has no one place');
  const d = { ...emptyRecord(), setting: 'prison' };
  setWorldSetting(d, lib, 'institutional-facility');
  assert.equal(d.setting, 'prison');
  assert.equal(d.worldSetting, 'institutional-facility');
  assert.equal(d.confirmed.setting, true);
  const e = emptyRecord();
  setWorldSetting(e, lib, 'military-warzone');
  assert.equal(e.setting, 'your-own');
  assert.equal(e.settingText, 'Military base and warzone');
  assert.equal(worldSettingOf(lib, { setting: 'jungle' }), 'wilderness', 'an older record\'s place still names its setting');
});

test('themes: guesses first, the setting\'s usual themes next; grown-up themes are not offered to young players', () => {
  const r = { ...emptyRecord(), worldSetting: 'medieval-fantasy', setting: 'medieval-fantasy' };
  const s = suggestedThemes(lib, r, ['pirates']);
  assert.equal(s[0], 'pirates');
  assert.ok(s.includes('knights-and-chivalry') || s.includes('magic-and-wizards'), s.join(' '));
  assert.ok(s.length <= 5);
  assert.equal(themeSuits({ ageBand: 'pegi7' }, 'zombies-outbreak'), false);
  assert.equal(themeSuits({ ageBand: 'pegi18' }, 'zombies-outbreak'), true);
  assert.equal(themeSuits({}, 'zombies-outbreak'), true);
  const young = themeGroupsFor(lib, { ageBand: 'pegi7' }).flatMap((g) => g.themes);
  assert.ok(!young.includes('war-military') && young.includes('pirates'));
});

test('the look pages: where it is set, then what it is about, before the feeling; colours are never asked', () => {
  const r = applyDefaults({ ...emptyRecord(), gameTypeKey: 'party_prop_hunt', brandKey: 'original' }, lib);
  const order = lookPages(r, lib).map((p) => p.screen);
  assert.deepEqual(order.slice(0, 3), ['setting', 'theme', 'tone']);
  assert.ok(!order.includes('colours'), 'colours stay a best-guess card on How it looks');
  assert.ok(order.includes('lookpick'));
  assert.equal(settingDone({ ...r, setting: 'jungle' }, lib), false, 'a guessed place alone does not settle it');
  assert.equal(settingDone({ ...r, setting: 'jungle', source: 'randomiser' }, lib), true, 'a spin\'s place does');
  assert.equal(settingDone({ ...r, confirmed: { ...r.confirmed, setting: true } }, lib), true);
  const brand = lookPages({ ...r, brandKey: 'lego' }, lib).map((p) => p.screen);
  assert.ok(!brand.includes('setting') && !brand.includes('theme'), 'a brand brings its own world');
});

test('the starter pack: about 26 pieces from the setting, the themes and the kit; five swaps, then no more', () => {
  const route = { v2: { kind: 'solo-shooter', answers: {} } };
  const r = { ...emptyRecord(), worldSetting: 'hellscape', themes: 'demons-and-occult', route, artStyle: 'nineties-3d' };
  const pack = starterPack(lib, r);
  assert.deepEqual(pack.map((g) => g.id), ['places', 'props', 'enemies', 'characters', 'ui']);
  const n = pack.reduce((a, g) => a + g.items.length, 0);
  assert.ok(n >= 22 && n <= 26, `${n} pieces`);
  assert.equal(kitOf(lib, r).id, 'shooter');
  assert.ok(pack.find((g) => g.id === 'props').items.some((x) => x.from === 'Shooter kit'), 'the kit brings pickups');
  assert.ok(pack.find((g) => g.id === 'enemies').items.some((x) => x.from === 'Demons and the occult'), 'the theme brings enemies');
  /* No enemies in the game: no enemy slots. */
  assert.ok(!starterPack(lib, { ...r, route: { v2: { kind: 'solo-shooter', answers: { enemies: 'none' } } } }).some((g) => g.id === 'enemies'));
  let value = '';
  let current = pack;
  for (let i = 0; i < MAX_SWAPS; i += 1) {
    const item = current[i % current.length].items[0];
    const swap = nextSwap(current, item.id);
    value = addSwap(value, swap);
    assert.ok(value, `swap ${i + 1}`);
    const after = starterPack(lib, { ...r, starterSwaps: value });
    assert.ok(!after.flatMap((g) => g.items).some((x) => x.id === item.id), 'the swapped piece is gone');
    assert.ok(after.flatMap((g) => g.items).some((x) => x.id === swap[1]), 'its replacement is in');
    current = after;
  }
  assert.equal(swapList(value).length, MAX_SWAPS);
  const sixth = nextSwap(current, current[1].items[1].id);
  assert.equal(addSwap(value, sixth), null, 'a sixth swap is refused');
  const doc = worldDocLines(lib, { ...r, starterSwaps: value });
  assert.ok(doc.some((x) => /^Set in: Hellscape/.test(x.title)));
  assert.ok(doc.some((x) => /^Asset base: /.test(x.title)));
  assert.ok(doc.some((x) => /^Starter pack, enemies/.test(x.title)));
  assert.ok(doc.some((x) => x.title === 'Swapped by you'));
});

test('the starter pack comes right after Assets, once; Back from the document goes to it', () => {
  const state = createState(dataset, {});
  const base = applyDefaults({ ...emptyRecord(), gameTypeKey: 'combat_box_fights', brandKey: 'original', worldSetting: 'modern-city', setting: 'city-centre', themes: 'heist-and-crime', tone: 'brutal-but-fair', experienceLevel: 'beginner', name: 'X', confirmed: { shape: true, tone: true, setting: true, theme: true, team: true, logicBy: true, assetsBy: true, pictured: true, refs: true, lookPick: true, artStyle: true, keepNever: true, look: true, styleGuide: true } }, lib);
  base.answers = (dataset.gameTypes.combat_box_fights.questions || []).map((q) => ({ qId: q.id, optionValue: q.options[0].value }));
  applyRecordToState(state, base, dataset);
  state.design.nameAsked = true;
  assert.equal(nextDesignStep(dataset, state, lib).screen, 'starter');
  state.design.confirmed.starter = true;
  assert.equal(nextDesignStep(dataset, state, lib).screen, 'signoff');
  state.screen = 'signoff';
  assert.equal(predecessor(dataset, state, lib).screen, 'starter');
  state.screen = 'starter';
  assert.equal(predecessor(dataset, state, lib).screen, 'assets');
});

test('links carry the setting, the themes and the swaps, and drop ones the lists do not know', () => {
  const r = { ...emptyRecord(), gameTypeKey: 'combat_box_fights', brandKey: 'original', worldSetting: 'wild-west', setting: 'wild-west', themes: 'outlaws-and-bounty-hunters,racing', starterSwaps: 'props:a>props:b' };
  const back = recordFromQuery(recordToQuery(r), { dataset, lib });
  assert.equal(back.record.worldSetting, 'wild-west');
  assert.equal(back.record.themes, 'outlaws-and-bounty-hunters,racing');
  assert.equal(back.record.starterSwaps, 'props:a>props:b');
  const bad = recordFromQuery(recordToQuery({ ...r, worldSetting: 'atlantis', themes: 'not-a-theme' }), { dataset, lib });
  assert.equal(bad.record.worldSetting, null);
  assert.ok(bad.ignored.includes('worldSetting=atlantis') && bad.ignored.includes('themes=not-a-theme'));
  const s = recordFromState(Object.assign(createState(dataset, {}), { design: { ...createState(dataset, {}).design, worldSetting: 'wild-west', themes: 'racing', confirmed: {} } }));
  assert.equal(s.worldSetting, 'wild-west');
  assert.equal(s.themes, 'racing');
});

test('the review screen: the AI\'s sure guesses are tiles; ticked ones are the creator\'s, and their pages are skipped', () => {
  const got = { setting: 'hellscape', settings: ['hellscape', 'spaceship-and-station'], themes: ['demons-and-occult'], styles: ['nineties-3d', 'grounded'], game: 'Doom', sure: { setting: true, themes: true, style: true } };
  const tiles = worldTiles(lib, got);
  assert.deepEqual(tiles.map((t) => t.key), ['world-setting', 'world-theme', 'world-style']);
  assert.equal(worldTiles(lib, { ...got, sure: { setting: false, themes: true, style: false } }).length, 1, 'only what the AI is sure of');
  const route = { v2: { world: { ...got, tiles }, review: { done: true, skip: { 'world-setting': true, 'world-style': true } } } };
  const d = emptyRecord();
  applyWorldReview(d, route, lib);
  assert.equal(d.worldSetting, 'hellscape');
  assert.equal(d.confirmed.setting, true);
  assert.equal(d.confirmed.theme, false, 'an unticked theme tile is asked');
  assert.equal(d.themes, '');
  assert.equal(d.artStyle, 'nineties-3d');
  assert.equal(d.confirmed.artStyle, true);
  assert.deepEqual(d.worldGuess.themes, ['demons-and-occult'], 'the guesses still lead the theme page');
  const order = lookPages({ ...applyDefaults({ ...emptyRecord(), gameTypeKey: 'party_prop_hunt', brandKey: 'original' }, lib), ...d }, lib).filter((p) => !p.done).map((p) => p.screen);
  assert.ok(!order.includes('setting') && !order.includes('lookpick') && order.includes('theme'), order.join(' '));
});

test('the server\'s world guess keeps only real ids, and is sure of a style only from a named game', () => {
  const lists = { world: readJson('public/data/library/world-lists.json'), styles: lib.looks.styles };
  const prompt = buildWorldPrompt('a Doom clone', lists);
  assert.match(prompt, /hellscape = Hellscape/);
  assert.match(prompt, /demons-and-occult = /);
  assert.match(prompt, /nineties-3d = /);
  const ok = acceptWorld({ setting: ['hellscape', 'atlantis', 'spaceship-and-station'], themes: ['demons-and-occult', 'nope'], styles: ['nineties-3d', 'x'], game: 'Doom', conf: { setting: 'sure', themes: 'likely', style: 'sure' } }, lists, 'I want to make a Doom clone');
  assert.deepEqual(ok.settings, ['hellscape', 'spaceship-and-station']);
  assert.deepEqual(ok.themes, ['demons-and-occult']);
  assert.deepEqual(ok.styles, ['nineties-3d']);
  assert.equal(ok.game, 'Doom');
  assert.deepEqual(ok.sure, { setting: true, themes: false, style: true });
  const noGame = acceptWorld({ setting: 'hellscape', styles: ['nineties-3d'], game: 'Doom', conf: { style: 'sure' } }, lists, 'a shooter in hell');
  assert.equal(noGame.game, null, 'a game the words do not name does not count');
  assert.equal(noGame.sure.style, false);
  assert.deepEqual(acceptWorld('nonsense', lists).settings, []);
});
