/**
 * The "Where is it set?" list (2026-12-05): nine groups of settings on a page above the settings themselves.
 *
 * Checks the groups and their settings, that every setting has a library entry and a picture, that the settings
 * people chose before still work, the two-page flow (groups, then one group, then the next step) and its way back,
 * "Not sure yet" and "Describe your own", and that the randomiser is exactly as it was.
 *
 * Run:  node tests/guide-settings.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { loadLibrary, assembleGdd, settingEntry, settingName, OWN_SETTING, OPEN_SETTING } from '../public/js/gdd-library.js';
import { offeredIds, recordFromQuery, recordToQuery, settingGroupOf, emptyRecord, applyDefaults } from '../public/js/design-record.js';
import { parseData } from '../public/js/guide/data.js';
import { parseHash, toHash } from '../public/js/guide/router.js';
import { buildReels } from '../public/concepts/randomiser-1-slots/randomiser.js';
import { filterReelsByLibrary } from '../public/js/randomise-page.js';
import { chatSettings } from '../server/design-chat.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const read = (rel) => readFile(path.join(root, rel), 'utf8');
const exists = (rel) => stat(path.join(root, rel)).then(() => true, () => false);

const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const groups = lib.settingGroups;
const allSettings = groups.flatMap((g) => g.settings);
const REVIEWED = ['haunted-house', 'space-station', 'medieval-fantasy', 'pirates', 'toy-box', 'ancient-egypt', 'neon-city', 'jungle'];

test('nine groups, each with its settings, and no setting in two groups', () => {
  assert.equal(groups.length, 9);
  for (const g of groups) {
    assert.ok(g.label && g.line && g.icon, `${g.id} needs a label, a line and an icon`);
    assert.ok(g.settings.length >= 6 && g.settings.length <= 10, `${g.id} has ${g.settings.length} settings (6 to 10 fit two rows)`);
  }
  const ids = allSettings.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length, 'a setting is in one group only');
  assert.equal(ids.length, 71, '72 proposed, less Medieval village (one medieval setting is enough)');
  assert.ok(groups.some((g) => g.id === 'modern-day') && groups.some((g) => g.id === 'industrial'), 'modern day and industrial are there');
});

test('every setting has a library entry and a picture on disk; every group has its picture', async () => {
  const missing = [];
  for (const s of allSettings) {
    const entry = lib.setting[s.id];
    assert.ok(entry, `${s.id} has no library entry`);
    assert.equal(entry.label, s.label, `${s.id}: the group file and the entry name it the same`);
    if (!(await exists(`public/concepts/_media/${s.icon}.webp`))) missing.push(s.icon);
    if (s.icon.startsWith('choice-icons/')) {
      for (const role of ['dark', 'main', 'light']) if (!(await exists(`public/concepts/_media/${s.icon}.mask-${role}.webp`))) missing.push(`${s.icon}.mask-${role}`);
    }
  }
  for (const g of groups) if (!(await exists(`public/concepts/_media/${g.icon}.webp`))) missing.push(g.icon);
  assert.deepEqual(missing, [], `pictures missing:\n  ${missing.join('\n  ')}`);
});

test('the settings people chose before keep working: same ids, same reviewed entries, same pictures', () => {
  for (const id of REVIEWED) {
    assert.equal(lib.setting[id].status, 'reviewed', `${id} keeps its reviewed entry`);
    assert.notEqual(lib.setting[id].source, 'drafted');
    const s = allSettings.find((x) => x.id === id);
    assert.ok(s, `${id} is in a group`);
    assert.equal(s.icon, `randomiser/flavours/${id}`, `${id} keeps the icon it always had`);
    const { record } = recordFromQuery(`?from=guided&setting=${id}`, { dataset, lib });
    assert.equal(record.setting, id, `a link with setting=${id} still resolves`);
  }
});

test('drafted entries are marked as drafts, and a reviewed entry wins', async () => {
  const file = await readJson('public/data/library/settings-drafted.json');
  for (const [id, e] of Object.entries(file.entries)) {
    assert.equal(e.source, 'drafted', id);
    assert.equal(e.reviewed, false, id);
    assert.equal(e.status, 'draft', id);
    assert.ok(!REVIEWED.includes(id), `${id} must not shadow a reviewed entry`);
  }
  assert.equal(Object.keys(file.entries).length, 63 + 2, 'every unreviewed setting, plus Not sure yet and Describe your own');
  const review = await read('support/setting-entries-review.md');
  for (const id of Object.keys(file.entries)) assert.match(review, new RegExp(`\\| ${file.entries[id].label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\|`), `${id} is in the review table`);
});

test('every setting assembles a full design document', () => {
  const record = applyDefaults({ ...emptyRecord(), gameTypeKey: Object.keys(lib.gameType)[0], brandKey: 'original', tone: Object.keys(lib.tone)[0] }, lib);
  for (const id of [...allSettings.map((s) => s.id), OPEN_SETTING, OWN_SETTING]) {
    const gdd = assembleGdd(lib, { ...record, setting: id, settingText: id === OWN_SETTING ? 'a floating market above the clouds' : '' });
    assert.deepEqual(gdd.missing, [], `${id}: ${gdd.missing}`);
    for (const section of ['strapline', 'art', 'typeAndColour', 'level', 'audio']) assert.ok(gdd.sections[section], `${id} has no ${section}`);
    assert.doesNotMatch(JSON.stringify(gdd.sections), /\{(type|setting|palette)\.[a-z]+\}/, `${id} left a token unfilled`);
  }
});

test('"Describe your own" puts the creator\'s words in, and they survive a link', () => {
  const record = { ...emptyRecord(), setting: OWN_SETTING, settingText: 'a floating market above the clouds' };
  const entry = settingEntry(lib, record);
  assert.equal(entry.label, 'A floating market above the clouds');
  assert.equal(entry.parts.phrase, 'set in a floating market above the clouds');
  assert.match(entry.parts.direction, /^A floating market above the clouds\. /);
  assert.equal(settingName(lib, record), 'A floating market above the clouds');
  const back = recordFromQuery(`?${recordToQuery({ ...record, source: 'guided' })}`, { dataset, lib }).record;
  assert.equal(back.setting, OWN_SETTING);
  assert.equal(back.settingText, 'a floating market above the clouds');
  assert.equal(settingName(lib, { setting: OPEN_SETTING }), 'Setting still open');
});

test('the guide offers every setting; the randomiser keeps its own list', () => {
  for (const dev of [false, true]) {
    const offered = offeredIds(lib, { dataset, devMode: dev });
    for (const s of allSettings) assert.ok(offered.settingChoices.has(s.id), `${s.id} is offered by the guide`);
    assert.ok(offered.settingChoices.has(OPEN_SETTING) && offered.settingChoices.has(OWN_SETTING));
    for (const id of offered.settings) assert.notEqual(lib.setting[id].source, 'drafted', `the randomiser list never takes a drafted setting (${id})`);
  }
  const chat = chatSettings(offeredIds(lib, { dataset }));
  assert.ok(chat.includes('suburbs') && chat.includes('haunted-house') && !chat.includes(OWN_SETTING), 'the chat may set any setting but "Describe your own"');
});

test('the randomiser is unchanged: same flavours, same reel, in normal and dev mode', async () => {
  const data = await readJson('public/data/randomiser.json');
  assert.deepEqual(
    data.flavours.map((f) => f.name),
    ['Vampires', 'Dinosaurs', 'Sci-fi future', 'Medieval fantasy', 'Wild West', 'Underwater', 'Space station', 'After the end', 'Ancient Egypt', 'Pirates', 'Cyberpunk', 'Haunted house', 'Jungle', 'Arctic', 'Neon city', 'Toy box', 'Kitchen', 'School', 'Prison', 'Circus', 'Superheroes', 'Ninjas', 'Zombies', 'Fairy tale']
  );
  const reels = buildReels(data, { imageRoot: 'concepts/_media/randomiser' });
  const spun = (devMode) => filterReelsByLibrary(reels, offeredIds(lib, { dataset, devMode })).f.map((e) => e.name);
  const eight = ['Medieval fantasy', 'Space station', 'Ancient Egypt', 'Pirates', 'Haunted house', 'Jungle', 'Neon city', 'Toy box'];
  assert.deepEqual(spun(false), eight);
  assert.deepEqual(spun(true), [...eight, 'Star Wars', 'LEGO', 'TMNT', 'Fall Guys', 'Squid Game', 'The Walking Dead', 'K-Pop Demon Hunters']);
  /* And the same as a library without the setting list at all. */
  const without = { ...lib, setting: Object.fromEntries(Object.entries(lib.setting).filter(([, e]) => e.source !== 'drafted')), settingGroups: [] };
  assert.deepEqual(filterReelsByLibrary(reels, offeredIds(without, { dataset })).f.map((e) => e.name), spun(false));
  for (const file of ['public/js/randomise-page.js', 'public/js/randomise-app.js', 'public/concepts/randomiser-1-slots/randomiser.js']) {
    assert.doesNotMatch(await read(file), /setting-groups|settings-drafted|settingChoices/, `${file} does not read the guide's setting list`);
  }
});

test('the flow: groups page, then a group page, then the next step; Back returns to the groups', async () => {
  assert.deepEqual(parseHash('#/setting'), { screen: 'setting', group: null });
  assert.deepEqual(parseHash('#/setting/modern-day'), { screen: 'setting', group: 'modern-day' });
  assert.equal(toHash({ screen: 'setting' }), '#/setting');
  assert.equal(toHash({ screen: 'setting', group: 'sci-fi' }), '#/setting/sci-fi');
  assert.equal(settingGroupOf(lib, 'neon-city').id, 'sci-fi');
  assert.equal(settingGroupOf(lib, 'not-a-setting'), null);

  const screen = await read('public/js/guide/screens/setting.js');
  assert.match(screen, /actions\.openSettingGroup\(g\.id\)/, 'a group tile opens its page');
  assert.match(screen, /actions\.chooseSetting\(s\.id\)/, 'a setting card picks it (and moves on)');
  assert.match(screen, /label: 'All kinds of place'[^\n]*actions\.back\(\)/, 'a group page has a way back to the groups');
  assert.match(screen, /Not sure yet/);
  assert.match(screen, /Describe your own/);
  const app = await read('public/js/guide/app.js');
  assert.match(app, /state\.screen === 'setting' && state\.settingGroup\)[\s\S]{0,80}navigate\(ctx, \{ screen: 'setting' \}\)/, 'Back on a group page goes to the groups');
  assert.match(app, /chooseSetting\(id, text = ''\) \{[\s\S]{0,300}goNext\(ctx\)/, 'choosing a setting moves on to the next step');
  assert.match(app, /withSettingGroup/, 'coming back with a setting chosen opens its group');
  /* One step on the progress bar: both pages are the setting screen. */
  const state = await read('public/js/guide/state.js');
  assert.match(state, /case 'setting':\s*\n\s*return PROGRESS\.setting;/);
});

test('the pages fit: five across, two rows of up to ten, wrapping on a narrow screen', async () => {
  const css = await read('public/css/guide.css');
  assert.match(css, /\.g-setting-grid \{[^}]*grid-template-columns: repeat\(5, minmax\(0, 1fr\)\)/);
  assert.match(css, /@media \(max-width: 760px\) \{ \.g-setting-grid \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \} \}/);
});
