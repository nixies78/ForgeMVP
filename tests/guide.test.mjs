/**
 * Tests for the UEFN Game Guide.
 *
 * These run in plain node with no browser: everything worth asserting about the flow lives in the
 * pure modules beside the screens (data, state, resolve, store, router, share), which is precisely
 * why they were written that way.
 *
 * Run:  node --test tests/
 */

import test from 'node:test';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, readdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import {
  parseData,
  categorySummaries,
  gameTypesInCategory,
  effectiveCoreLoop,
  effectiveLayoutTip,
  isBaselineOnly,
  brandsForGameType,
  brandAssets
} from '../public/js/guide/data.js';
import { rebuildDevices, findOption, universalPolishDevices, clearResolveCache } from '../public/js/guide/resolve.js';
import {
  createState,
  recordAnswer,
  answerFor,
  clearAnswer,
  questions,
  nextUnanswered,
  progressFor,
  predecessor,
  trailFor,
  applySavedGame,
  savedGameNotice,
  walkthroughSteps
} from '../public/js/guide/state.js';
import { createStore, memoryStorage, MAX_SAVED, SCHEMA, STORAGE_KEY, LEGACY_STORAGE_KEY, SUMMARY_LAYOUT_KEY, SUMMARY_BAR_KEY } from '../public/js/guide/store.js';
import { parseShare, buildShare } from '../public/js/guide/share.js';
import { articleFor, buildPitch, factsLine, TYPE_VOICE } from '../public/js/guide/pitch.js';
import { parseHash, toHash, applyRoute } from '../public/js/guide/router.js';
import { WALKTHROUGH_STEPS, DESIGN_MODES, EXPERIENCE_LEVELS, PLACEHOLDER_NOTES } from '../public/js/guide/content.js';
import { stepped, nextMatch } from '../public/js/guide/render/dropdown.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(HERE, '..', 'public');
const GUIDE_DIR = path.join(PUBLIC_DIR, 'js', 'guide');

const raw = JSON.parse(await readFile(path.join(PUBLIC_DIR, 'data', 'uefn_device_logic.json'), 'utf8'));
const data = parseData(raw);

const researchedKeys = data.gameTypeKeys.filter((k) => data.gameTypes[k].status === 'live' && !data.gameTypes[k].is_custom);
const draftKeys = data.gameTypeKeys.filter((k) => data.gameTypes[k].status === 'draft');
/** The ten "Just give me the basics" entries: live, but with no questions of their own. */
const basicKeys = data.gameTypeKeys.filter((k) => data.gameTypes[k].is_custom);
const questionTypes = researchedKeys.filter((k) => (data.gameTypes[k].questions || []).length);
/** Game types that ask nothing at all, so the flow must skip straight past the question screen. */
const noQuestionTypes = basicKeys;

/** Every question in a type answered with its first option — a complete, valid answer set. */
function firstAnswers(key) {
  return (data.gameTypes[key].questions || []).map((q) => ({
    qId: q.id,
    qPrompt: q.prompt,
    optionValue: q.options[0].value,
    optionLabel: q.options[0].label
  }));
}

/** Create a session already pointed at a game type. `createState` only takes `devMode`. */
function sessionFor(key, extra = {}) {
  const state = createState(data, extra);
  state.gameTypeKey = key;
  state.categoryKey = data.gameTypes[key].category;
  return state;
}

/* ============================ data integrity ============================ */

test('the data file parses and keeps its shape', () => {
  assert.equal(data.gameTypeKeys.length, 97, 'ninety-seven game types, every one of them still present');
  assert.equal(researchedKeys.length, 13, 'thirteen researched game types');
  assert.equal(basicKeys.length, 10, 'ten "Just give me the basics" entries');
  assert.equal(draftKeys.length, 74, 'seventy-four drafts');
  assert.equal(data.liveCount + data.customCount, 23, 'twenty-three entries are offered with dev mode off');
  assert.equal(questionTypes.length, researchedKeys.length, 'every researched type asks its own questions');
  assert.ok(Object.keys(data.deviceLibrary).length >= 50, 'the device library is populated');
  assert.equal(data.brands.length, 8, 'eight brand templates');
  assert.equal(data.roles.length, 11, 'eleven device roles');
  assert.equal(data.gameCategories.length, 10, 'ten game categories');
});

test('every game type points at a real category, and every category is declared', () => {
  const known = new Set(data.gameCategories.map((c) => c.id));
  for (const key of data.gameTypeKeys) {
    const type = data.gameTypes[key];
    assert.ok(known.has(type.category), `${key} has a category that is not declared: ${type.category}`);
    assert.ok(type.label && type.description, `${key} has a label and a description`);
  }
});

test('every device a game type names exists in the device library', () => {
  const missing = [];
  const checkRefs = (refs, where) => {
    for (const ref of refs || []) {
      const name = typeof ref === 'string' ? ref : ref && ref.ref;
      if (!name) continue;
      if (!data.deviceLibrary[name]) missing.push(`${where} → ${name}`);
    }
  };

  for (const key of data.gameTypeKeys) {
    const type = data.gameTypes[key];
    checkRefs(type.devices, key);
    for (const question of type.questions || []) {
      for (const option of question.options || []) {
        checkRefs((option.effects || {}).add_devices, `${key}/${question.id}/${option.value}`);
      }
    }
  }
  for (const [catId, baseline] of Object.entries(data.baselines)) checkRefs(baseline.devices, `baseline ${catId}`);

  assert.deepEqual(missing, [], 'no dangling device references');
});

test('every setting override names a real device and a real setting', () => {
  const problems = [];
  const checkRows = (rows, where) => {
    for (const row of rows || []) {
      const device = data.deviceLibrary[row.device];
      if (!device) {
        problems.push(`${where}: unknown device ${row.device}`);
        continue;
      }
      if (!(device.settings || []).some((s) => s.name === row.setting)) {
        problems.push(`${where}: ${row.device} has no setting "${row.setting}"`);
      }
    }
  };

  for (const key of data.gameTypeKeys) {
    const type = data.gameTypes[key];
    checkRows(type.base_set_settings, `${key} base`);
    for (const question of type.questions || []) {
      for (const option of question.options || []) {
        checkRows((option.effects || {}).set_settings, `${key}/${question.id}/${option.value}`);
      }
    }
  }
  assert.deepEqual(problems, [], 'every override is applied to something that exists');
});

test('every question is answerable and every question id is unique within its type', () => {
  for (const key of questionTypes) {
    const ids = new Set();
    for (const question of data.gameTypes[key].questions) {
      assert.ok(question.id && question.prompt, `${key} question needs an id and a prompt`);
      assert.ok(!ids.has(question.id), `${key} repeats question id ${question.id}`);
      ids.add(question.id);
      assert.ok((question.options || []).length >= 2, `${key}/${question.id} needs at least two options`);
      const values = new Set();
      for (const option of question.options) {
        assert.ok(option.value && option.label, `${key}/${question.id} option needs a value and a label`);
        assert.ok(!values.has(option.value), `${key}/${question.id} repeats option value ${option.value}`);
        values.add(option.value);
      }
    }
  }
});

test('every brand can be shown, gated and credited', () => {
  for (const brand of data.brands) {
    assert.ok(brand.label && brand.description && brand.pitch, `${brand.id} has label, description and pitch`);
    const confirmation = brand.restriction_confirmation;
    assert.ok(confirmation, `${brand.id} has a restriction_confirmation block`);
    assert.ok((confirmation.sections || []).length, `${brand.id} has at least one rule section`);
    assert.match(confirmation.guidelines_url || '', /^https:\/\//, `${brand.id} links to its official guidelines`);
    for (const section of confirmation.sections) {
      assert.ok(section.title && (section.rules || []).length, `${brand.id} rule sections carry titles and rules`);
    }
  }
  assert.ok(data.defaultBrandId && data.brandsById.has(data.defaultBrandId), 'the default brand exists');
});

/* ============================ the pitch (the summary's first line) ============================ */

test('every researched game type has a voice to pitch with', () => {
  /* The pitch is only as good as this table: a researched type with no entry gets the flat fallback,
   * which is exactly the thing the rewrite exists to avoid on the 13 types people actually reach. */
  assert.equal(researchedKeys.length, 13, 'thirteen researched types');
  for (const key of researchedKeys) {
    const voice = TYPE_VOICE[key];
    assert.ok(voice, `${key} has a voice`);
    assert.ok(voice.noun && voice.noun.trim(), `${key} names itself inside the sentence`);
    assert.ok(voice.hook && voice.hook.name && voice.hook.description, `${key} has a hook and a description of it`);
    assert.ok(Array.isArray(voice.facts) && voice.facts.length >= 3, `${key} says what it means underneath`);
    assert.ok(voice.facts.every((fact) => typeof fact === 'string' && fact.trim()), `${key} facts are all readable`);
  }
  /* And nothing is written for a type that does not exist, which is how a table like this rots. */
  for (const key of Object.keys(TYPE_VOICE)) {
    assert.ok(data.gameTypes[key], `TYPE_VOICE names ${key}, which is not a game type in the data`);
  }
});

test('the pitch reads the way the randomiser reads', () => {
  const box = buildPitch({
    key: 'combat_box_fights',
    type: data.gameTypes.combat_box_fights,
    category: data.gameCategories.find((c) => c.id === 'combat'),
    brand: data.brandsById.get('star_wars')
  });

  assert.equal(box.strapline, 'A Box Fight, set in the world of Star Wars. So fast you barely think.');
  assert.equal(box.noun, 'Box Fight', 'the sentence uses the singular, not the list heading "Box Fights"');
  assert.equal(box.hook.name, 'So fast you barely think');
  assert.equal(box.voice, 'researched');
  assert.equal(factsLine(box.facts), 'Fighting · Teams against each other · 2–4 · One arena · Under 5 minutes');

  /* An unbranded game drops the clause rather than naming "Original" as a world. */
  const plain = buildPitch({
    key: 'combat_box_fights',
    type: data.gameTypes.combat_box_fights,
    category: null,
    brand: data.brandsById.get('original')
  });
  assert.equal(plain.strapline, 'A Box Fight. So fast you barely think.');
});

test('the article is right, and a type with no voice is not given one', () => {
  assert.equal(articleFor('Box Fight'), 'A');
  assert.equal(articleFor('Elimination / Deathmatch'), 'An');
  assert.equal(articleFor('Action RPG'), 'An');
  assert.equal(articleFor('Horror Chase'), 'A');

  for (const key of researchedKeys) {
    const type = data.gameTypes[key];
    const pitch = buildPitch({ key, type, category: null, brand: null });
    assert.match(pitch.strapline, /^(A|An) /, `${key}: the sentence opens with an article`);
    assert.ok(!/^A [AEIOU]/.test(pitch.strapline.slice(2)), `${key}: no "A" before a vowel`);
    assert.ok(pitch.strapline.endsWith('.'), `${key}: the sentence closes`);
  }

  /* A draft has no hook and no facts, and none are invented for it: the pitch is its own description
   * and nothing else. 74 of the 97 types are drafts, so this is the common case, not the edge case. */
  const draft = buildPitch({ key: draftKeys[0], type: data.gameTypes[draftKeys[0]], category: null, brand: null });
  assert.equal(draft.hook, null, 'a draft is not given a voice it has not earned');
  assert.deepEqual(draft.facts, [], 'and no facts row is invented for it');
  assert.equal(draft.voice, 'baseline');
  assert.equal(draft.description, data.gameTypes[draftKeys[0]].description);

  /* The ten "just give me the basics" entries are described rather than named, because "A Just give me
   * the basics" is not a sentence. */
  const basicsKey = basicKeys.find((k) => data.gameTypes[k].category === 'combat');
  const basics = buildPitch({
    key: basicsKey,
    type: data.gameTypes[basicsKey],
    category: data.gameCategories.find((c) => c.id === 'combat'),
    brand: data.brandsById.get('star_wars')
  });
  assert.equal(basics.voice, 'essentials');
  assert.equal(basics.strapline, `An essentials combat build, set in the world of Star Wars. ${data.gameTypes[basicsKey].description}`);
  assert.ok(!/Just give me the basics,/.test(basics.strapline), 'the entry is never named as though it were a game');

  assert.equal(buildPitch({ key: 'nope', type: null }), null, 'no game type means no pitch, rather than a throw');
});

test('a game type always has a core loop to show, from itself or its baseline', () => {
  for (const key of researchedKeys) {
    const loop = effectiveCoreLoop(data, key);
    assert.ok(loop, `${key} resolves to a core loop`);
    assert.ok(loop.entry, `${key} core loop names an entry point`);
    assert.ok((loop.loop || []).length >= 1, `${key} core loop has at least one step`);
    assert.ok((loop.outcomes || []).length >= 1, `${key} core loop has at least one outcome`);
  }
  /* The null-safe fallback is the normal path, not an edge case: 84 of 97 types are null here. */
  assert.ok(data.gameTypeKeys.filter((k) => !data.gameTypes[k].core_loop).length > 50, 'most types fall back to a baseline');
  assert.equal(effectiveCoreLoop(data, 'no_such_type'), null, 'an unknown type resolves to null, not a throw');
  assert.equal(effectiveLayoutTip(data, 'no_such_type'), '', 'an unknown type resolves to an empty tip');
});

test('the honesty badges describe what is actually behind a category', () => {
  const summaries = categorySummaries(data, false);
  const byId = new Map(summaries.map((s) => [s.id, s]));

  for (const summary of summaries) {
    assert.equal(summary.baselineOnly, summary.researched === 0, `${summary.id} is baseline-only exactly when nothing is researched`);
    if (summary.baselineOnly) {
      assert.equal(summary.researched, 0);
      assert.ok(summary.total > 0, `${summary.id} still offers its basics entry`);
    }
  }
  /* The two categories with no researched types are the ones v1 disguised. Both stay reachable. */
  const baselineOnly = summaries.filter((s) => s.baselineOnly);
  assert.ok(baselineOnly.length >= 1, 'at least one category is honestly baseline-only');
  for (const summary of baselineOnly) assert.equal(summary.visible, true, `${summary.id} is still reachable with dev mode off`);
  assert.ok(byId.get('combat').researched > 0, 'combat has researched types');
});

test('game types are ordered researched → draft → basics, and drafts hide without dev mode', () => {
  for (const cat of data.gameCategories) {
    const withDev = gameTypesInCategory(data, cat.id, true);
    const withoutDev = gameTypesInCategory(data, cat.id, false);
    assert.ok(withoutDev.every((t) => t.status === 'live'), `${cat.id}: dev mode off shows only live entries`);

    const rank = (t) => (t.is_custom ? 2 : t.status === 'draft' ? 1 : 0);
    const ranks = withDev.map(rank);
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b), `${cat.id}: ordering is researched, draft, basics`);
  }
});

test('the polish role is a data flag, not a hardcoded id in a screen', async () => {
  assert.equal(data.roles.find((r) => r.id === 'environment_atmosphere').polishOnly, true);
  assert.ok(data.universalPolish.length, 'the three universal polish devices are declared in the data');
  const source = await readFile(path.join(GUIDE_DIR, 'screens', 'walkthrough.js'), 'utf8');
  assert.ok(!source.includes("'environment_atmosphere'"), 'the walkthrough does not name the polish role inline');
});

/* ============================ resolution ============================ */

test('universal devices appear in every plan', () => {
  for (const key of researchedKeys.slice(0, 6)) {
    const plan = rebuildDevices(data, key, []);
    for (const name of data.universal) {
      assert.ok(plan.devices.some((d) => d.name === name), `${key} includes the universal device ${name}`);
    }
  }
});

test('the same answers always produce the same plan', () => {
  const key = questionTypes[0];
  const answers = data.gameTypes[key].questions.map((q) => {
    const option = q.options[0];
    return { qId: q.id, qPrompt: q.prompt, optionValue: option.value, optionLabel: option.label };
  });

  clearResolveCache();
  const first = rebuildDevices(data, key, answers);
  clearResolveCache();
  const second = rebuildDevices(data, key, answers);
  assert.equal(JSON.stringify(first), JSON.stringify(second), 'the plan is deterministic');
});

test('a draft game type resolves from its category baseline without throwing', () => {
  for (const key of draftKeys.slice(0, 20)) {
    const plan = rebuildDevices(data, key, []);
    assert.ok(plan.counts.devices >= 0);
    assert.deepEqual(plan.orphans, [], `${key} has no orphaned overrides`);
    assert.ok(plan.coreGroups.every((g) => g.devices.length), 'empty groups are not emitted');
  }
  /* A game type that does not exist at all still produces a well-formed plan: the always-on devices,
   * nothing else, and no crash. */
  const missing = rebuildDevices(data, 'definitely_not_a_type', []);
  assert.equal(missing.counts.devices, data.universal.length, 'only the universal devices survive');
  assert.ok(missing.devices.every((d) => data.universal.includes(d.name)));
  assert.deepEqual(missing.orphans, []);
  assert.deepEqual(missing.notes, []);
});

test('answers add their devices and label where they came from', () => {
  const key = questionTypes.find((k) => {
    const type = data.gameTypes[k];
    return type.questions.some((q) => q.options.some((o) => ((o.effects || {}).add_devices || []).length));
  });
  assert.ok(key, 'at least one question adds a device');

  const type = data.gameTypes[key];
  const question = type.questions.find((q) => q.options.some((o) => ((o.effects || {}).add_devices || []).length));
  const option = question.options.find((o) => ((o.effects || {}).add_devices || []).length);
  const addedName = option.effects.add_devices[0].ref || option.effects.add_devices[0];

  const without = rebuildDevices(data, key, []);
  const with_ = rebuildDevices(data, key, [
    { qId: question.id, qPrompt: question.prompt, optionValue: option.value, optionLabel: option.label }
  ]);

  const device = with_.devices.find((d) => d.name === addedName);
  assert.ok(device, `${addedName} is in the plan once the answer says so`);
  assert.ok(device.sources.includes(question.prompt), 'the chip names the question that asked for it');
  assert.ok(!without.devices.some((d) => d.name === addedName) || without.devices.find((d) => d.name === addedName).sources.length < device.sources.length);
});

test('a path-specific setting appends to the general advice instead of replacing it', () => {
  const found = [];
  for (const key of questionTypes) {
    for (const question of data.gameTypes[key].questions) {
      for (const option of question.options) {
        for (const row of (option.effects || {}).set_settings || []) found.push({ key, question, option, row });
      }
    }
  }
  assert.ok(found.length, 'the data contains at least one setting override');

  const { key, question, option, row } = found[0];
  const plan = rebuildDevices(data, key, [
    { qId: question.id, qPrompt: question.prompt, optionValue: option.value, optionLabel: option.label }
  ]);
  const device = plan.devices.find((d) => d.name === row.device);
  assert.ok(device, 'the device the override targets is in the plan');

  const setting = device.settings.find((s) => s.name === row.setting);
  assert.ok(setting, 'the setting is present');
  assert.equal(setting.rows[0].source, 'General guidance', 'general guidance stays first');
  assert.ok(setting.rows.length >= 2, 'the override is appended under it');
  assert.equal(setting.rows[1].text, row.value);
  assert.equal(setting.rows[1].isOverride, true, 'the override is marked as one');
  assert.equal(setting.rows[1].source, `${question.prompt} → ${option.label}`, 'the override says which answer caused it');
});

test('a dangling override is reported with its provenance rather than dropped in silence', () => {
  /* One game type in the reference data sets an option on a device it never lists. The engine keeps
   * it in `orphans` (with where it came from and what it wanted to set) so the walkthrough can say so
   * out loud. If the data is ever fixed, or another type acquires the same problem, this test is the
   * place that notices either way. */
  const withOrphans = data.gameTypeKeys.filter((key) => rebuildDevices(data, key, firstAnswers(key)).orphans.length);
  assert.deepEqual(withOrphans, ['platforming_deathrun_obby'], 'exactly one game type has a dangling override');

  const plan = rebuildDevices(data, 'platforming_deathrun_obby', firstAnswers('platforming_deathrun_obby'));
  const orphan = plan.orphans[0];
  assert.equal(orphan.device, 'Round Settings');
  assert.equal(orphan.setting, 'Last Standing Wins');
  assert.ok(orphan.source && orphan.value, 'the report says what it came from and what it wanted to set');
  assert.ok(!plan.devices.some((d) => d.name === 'Round Settings'), 'and the device really is absent from the list, so it is not a false alarm');
});

test('the three universal polish devices stay out of the core-loop list', () => {
  const polish = universalPolishDevices(data);
  assert.equal(polish.length, 3);
  const key = researchedKeys[0];
  const plan = rebuildDevices(data, key, []);
  for (const device of polish) {
    assert.ok(!plan.coreGroups.some((g) => g.devices.some((d) => d.name === device.name)), `${device.name} is not a core-loop device`);
  }
});

test('findOption only answers questions the game type actually asks', () => {
  const key = questionTypes[0];
  const type = data.gameTypes[key];
  const question = type.questions[0];
  assert.ok(findOption(type, question.id, question.options[0].value), 'a real option is found');
  assert.equal(findOption(type, 'nope', 'nope'), null);
  assert.equal(findOption(type, question.id, 'nope'), null);
  assert.equal(findOption(null, question.id, question.options[0].value), null);
});

/* ============================ state and progress ============================ */

test('answers are keyed by question id, edited in place, and clearable', () => {
  const state = createState(data);
  recordAnswer(state, { qId: 'a', qPrompt: 'A?', optionValue: '1', optionLabel: 'One' });
  recordAnswer(state, { qId: 'b', qPrompt: 'B?', optionValue: '2', optionLabel: 'Two' });
  recordAnswer(state, { qId: 'a', qPrompt: 'A?', optionValue: '3', optionLabel: 'Three' });

  assert.equal(state.answers.length, 2, 'editing an answer does not add a second one');
  assert.equal(answerFor(state, 'a').optionLabel, 'Three', 'the answer was replaced');
  assert.equal(state.answers[0].qId, 'a', 'and keeps its original position');
  clearAnswer(state, 'a');
  assert.equal(state.answers.length, 1);
  assert.equal(answerFor(state, 'a'), null);
});

test('nextUnanswered walks the game type’s own order and then stops', () => {
  const key = questionTypes[0];
  const state = sessionFor(key);
  const list = questions(data, state);
  assert.equal(nextUnanswered(data, state).id, list[0].id);

  recordAnswer(state, { qId: list[0].id, qPrompt: list[0].prompt, optionValue: list[0].options[0].value, optionLabel: list[0].options[0].label });
  assert.equal(nextUnanswered(data, state).id, list[1].id);

  for (const question of list) {
    recordAnswer(state, { qId: question.id, qPrompt: question.prompt, optionValue: question.options[0].value, optionLabel: question.options[0].label });
  }
  assert.equal(nextUnanswered(data, state), null, 'a finished list has nothing left to ask');
});

test('progress never goes backwards across a whole run, and ends at 100', () => {
  for (const key of [...questionTypes.slice(0, 3), noQuestionTypes[0]]) {
    const type = data.gameTypes[key];
    const state = sessionFor(key);
    const steps = walkthroughSteps('beginner', WALKTHROUGH_STEPS);
    const seen = [];

    const record = () => seen.push({ screen: state.screen, value: progressFor(data, state, { steps }) });

    state.screen = 'home';
    record();
    state.screen = 'category';
    record();
    state.screen = 'gametype';
    record();

    for (const question of type.questions || []) {
      state.screen = 'question';
      state.qId = question.id;
      record();
      recordAnswer(state, { qId: question.id, qPrompt: question.prompt, optionValue: question.options[0].value, optionLabel: question.options[0].label });
    }

    for (const screen of ['shape', 'brand', 'restriction', 'pictured', 'setting', 'theme', 'tone', 'refs', 'lookpick', 'keepnever', 'styleguide', 'experience', 'signoff']) {
      state.screen = screen;
      record();
    }
    state.screen = 'walkthrough';
    for (let i = 0; i < steps.length; i += 1) {
      state.stepIndex = i;
      record();
    }

    for (let i = 1; i < seen.length; i += 1) {
      assert.ok(
        seen[i].value >= seen[i - 1].value,
        `${key}: progress dropped from ${seen[i - 1].value} (${seen[i - 1].screen}) to ${seen[i].value} (${seen[i].screen})`
      );
    }
    assert.equal(seen[0].value, 0, 'home is zero');
    assert.equal(seen[seen.length - 1].value, 100, `${key}: the last build step is 100%`);
  }
});

test('progress lands inside its documented band', () => {
  const key = questionTypes[0];
  const type = data.gameTypes[key];
  const state = sessionFor(key);

  state.screen = 'category';
  assert.equal(progressFor(data, state), 4);
  state.screen = 'gametype';
  assert.equal(progressFor(data, state), 10);
  state.screen = 'question';
  state.qId = type.questions[0].id;
  assert.equal(progressFor(data, state), 16, 'the first question sits at the start of its band');
  /* Part 1 ends with How it plays, then Brand, then Part 2 (2026-12-21: what we pictured, setting, theme, tone, references, three looks, colours, keep and never, How it looks, the style guide). */
  for (const [screen, at] of [['camera', 38], ['controls', 39], ['win', 40], ['shape', 41], ['brand', 42], ['restriction', 43], ['pictured', 43], ['setting', 44], ['theme', 45], ['tone', 46], ['refs', 47], ['lookpick', 48], ['artfamily', 48], ['artstyle', 49], ['colours', 50], ['keepnever', 51], ['look', 53], ['light', 53], ['finish', 53], ['styleguide', 54]]) {
    state.screen = screen;
    assert.equal(progressFor(data, state), at, screen);
  }
  state.screen = 'summary';
  assert.equal(progressFor(data, state), 55);
  /* The end of the flow since 2026-12-06: name, then About you (experience, team, logic, assets), then the document. */
  for (const [screen, at] of [['name', 55], ['experience', 56], ['team', 57], ['logic', 58], ['assets', 59]]) {
    state.screen = screen;
    assert.equal(progressFor(data, state), at, screen);
  }
  state.screen = 'signoff';
  assert.equal(progressFor(data, state), 60);
  state.screen = 'walkthrough';
  state.stepIndex = 0;
  assert.equal(progressFor(data, state), 61, 'the walkthrough starts at 61');
});

test('back from the screen after the questions keeps every answer', () => {
  const key = questionTypes[0];
  const type = data.gameTypes[key];
  const state = sessionFor(key);
  for (const question of type.questions) {
    recordAnswer(state, { qId: question.id, qPrompt: question.prompt, optionValue: question.options[0].value, optionLabel: question.options[0].label });
  }
  const before = state.answers.length;

  /* The questions are followed by the Camera page (2026-12-06), then Controls and the shape-of-play confirm screen. */
  state.screen = 'camera';
  const route = predecessor(data, state);
  assert.equal(route.screen, 'question');
  assert.equal(route.qId, type.questions[type.questions.length - 1].id, 'back goes to the last question asked');
  assert.equal(state.answers.length, before, 'and nothing was popped off the answer list');
});

test('a game type with no questions never routes through the question screen', () => {
  const key = noQuestionTypes[0];
  const state = sessionFor(key);
  assert.equal((data.gameTypes[key].questions || []).length, 0, 'the basics entry really does ask nothing');

  state.screen = 'camera';
  assert.deepEqual(predecessor(data, state), { screen: 'gametype' }, 'the screen after the questions falls back to the game type');
  state.screen = 'question';
  assert.deepEqual(predecessor(data, state), { screen: 'gametype' }, 'and so does a stray question route');
});

test('predecessors are defined for every screen the router can reach', () => {
  const key = questionTypes[0];
  const state = sessionFor(key);
  for (const screen of ['category', 'gametype', 'question', 'shape', 'brand', 'restriction', 'setting', 'theme', 'starter', 'tone', 'pictured', 'refs', 'lookpick', 'keepnever', 'styleguide', 'signoff', 'summary', 'experience', 'walkthrough']) {
    state.screen = screen;
    const route = predecessor(data, state);
    assert.ok(route && route.screen, `${screen} has somewhere to go back to`);
  }
  state.screen = 'walkthrough';
  state.stepIndex = 1;
  assert.deepEqual(predecessor(data, state), { screen: 'walkthrough', stepIndex: 0 });
});

test('the experience level only changes the beginner step', () => {
  const beginner = walkthroughSteps('beginner', WALKTHROUGH_STEPS);
  assert.equal(beginner.length, WALKTHROUGH_STEPS.length);
  for (const level of ['some', 'experienced', 'expert']) {
    const steps = walkthroughSteps(level, WALKTHROUGH_STEPS);
    assert.equal(steps.length, WALKTHROUGH_STEPS.length - 1, `${level} skips exactly one step`);
    assert.ok(!steps.some((s) => s.id === 'basic_nav'), `${level} does not get Basic Navigation`);
  }
});

test('every walkthrough step is complete and names a Course lesson (or none) for its video', async () => {
  const course = JSON.parse(await readFile(path.join(PUBLIC_DIR, 'data', 'course.json'), 'utf8'));
  const lessonIds = new Set(course.lessons.map((l) => l.id));
  const ids = new Set();
  const used = new Set();
  for (const step of WALKTHROUGH_STEPS) {
    assert.ok(step.id && step.title, 'a step needs an id and a title');
    assert.ok(!ids.has(step.id), `duplicate step id ${step.id}`);
    ids.add(step.id);
    assert.ok(step.body.length, `${step.id} has body copy`);
    assert.ok(step.lesson === null || lessonIds.has(step.lesson), `${step.id}: lesson ${step.lesson} is in public/data/course.json`);
    if (step.lesson) {
      assert.ok(!used.has(step.lesson), `${step.lesson} is used by one step only`);
      used.add(step.lesson);
    }
    assert.equal(step.video, undefined, 'the file-name slots are gone: videos come from the Course list');
  }
  /* The step markup has no "drop the file" wording left, and reads the one Course list. */
  const src = await readFile(path.join(PUBLIC_DIR, 'js/guide/screens/walkthrough.js'), 'utf8');
  assert.doesNotMatch(src, /Drop the file|Video slot/);
  assert.match(src, /data\/course\.json/);
  assert.match(src, /Video coming soon/);
});

/* ============================ saved games ============================ */

test('a saved game round-trips through storage', () => {
  const store = createStore(memoryStorage());
  const result = store.save({
    name: 'Mosslight',
    categoryKey: 'adventure',
    gameTypeKey: 'adventure_action_rpg',
    brandKey: 'original',
    answers: [{ qId: 'q1', qPrompt: 'Q?', optionValue: 'a', optionLabel: 'A' }]
  });

  assert.equal(result.ok, true);
  assert.equal(result.record.schema, SCHEMA);

  const listed = store.list();
  assert.equal(listed.length, 1);
  assert.equal(listed[0].name, 'Mosslight');
  assert.equal(listed[0].answers.length, 1);
  assert.equal(store.get(result.record.id).gameTypeKey, 'adventure_action_rpg');
});

test('saving reports why it failed instead of failing quietly', () => {
  const store = createStore(memoryStorage());
  assert.deepEqual(store.save({ name: '   ' }), { ok: false, reason: 'name' }, 'a blank name is refused');
  assert.equal(store.save({ name: '  Trimmed  ' }).record.name, 'Trimmed', 'and a padded one is trimmed');

  const full = createStore(memoryStorage());
  for (let i = 0; i < MAX_SAVED; i += 1) {
    assert.equal(full.save({ name: `Game ${i}`, gameTypeKey: 'combat_zone_wars' }).ok, true);
  }
  const overflow = full.save({ name: 'One too many', gameTypeKey: 'combat_zone_wars' });
  assert.equal(overflow.ok, false);
  assert.equal(overflow.reason, 'cap');
  assert.equal(overflow.cap, MAX_SAVED);

  const noStorage = createStore(null);
  assert.deepEqual(noStorage.save({ name: 'Anywhere' }), { ok: false, reason: 'unavailable' });

  const throwing = createStore({
    getItem: () => null,
    setItem: () => {
      const error = new Error('full');
      error.name = 'QuotaExceededError';
      throw error;
    },
    removeItem: () => {}
  });
  assert.equal(throwing.save({ name: 'Big' }).reason, 'quota', 'a full quota is reported as quota');
});

test('saved games can be renamed and deleted, and listing is newest first', () => {
  let tick = 0;
  const store = createStore(memoryStorage(), { now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)) , newId: (() => { let n = 0; return () => `id${n++}`; })() });

  const a = store.save({ name: 'First', gameTypeKey: 'combat_zone_wars' });
  const b = store.save({ name: 'Second', gameTypeKey: 'combat_zone_wars' });
  assert.deepEqual(store.list().map((g) => g.name), ['Second', 'First'], 'newest first');

  assert.equal(store.rename(a.record.id, 'Renamed').ok, true);
  assert.equal(store.get(a.record.id).name, 'Renamed');
  assert.equal(store.rename('nope', 'X').reason, 'missing');
  assert.equal(store.rename(a.record.id, '  ').reason, 'name');

  assert.equal(store.remove(b.record.id).ok, true);
  assert.equal(store.list().length, 1);
  assert.equal(store.get(b.record.id), null);
});

test('the dev-mode preference persists', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  assert.equal(store.getDevMode(), false, 'off by default');
  store.setDevMode(true);
  assert.equal(createStore(storage).getDevMode(), true, 'and survives a reload');
});

test('the summary layout defaults to the one the app shipped with', () => {
  /* The redesign is opt-in while the two are being compared, so an existing session - or a cleared
   * storage - sees exactly the page it saw before. A stored value the app does not know is treated as
   * absent rather than trusted, because a stale key must not render a layout that no longer exists. */
  const storage = memoryStorage();
  const store = createStore(storage);
  assert.equal(store.getSummaryLayout(), 'classic', 'classic unless this browser says otherwise');

  store.setSummaryLayout('new');
  assert.equal(createStore(storage).getSummaryLayout(), 'new', 'and the choice survives a reload');
  assert.equal(store.getSummaryLayout('classic', ['classic']), 'classic', 'a layout the app no longer knows is ignored');

  const junk = createStore(memoryStorage({ [SUMMARY_LAYOUT_KEY]: JSON.stringify('sideways') }));
  assert.equal(junk.getSummaryLayout('classic'), 'classic', 'an unknown stored layout falls back');

  /* The state carries it too, and refuses anything but the two the screen can draw. */
  assert.equal(createState(data).summaryLayout, 'classic');
  assert.equal(createState(data, { summaryLayout: 'new' }).summaryLayout, 'new');
  assert.equal(createState(data, { summaryLayout: 'nonsense' }).summaryLayout, 'classic');

  /* The comparison bar is open unless this browser has rolled it up. It is the only way to reach the
   * other layout, so a session that has never touched it should find it; and it is a separate decision
   * from which layout is showing, because rolling the bar away is "stop showing me the tool", not
   * "stop comparing". */
  assert.equal(store.getSummaryBarOpen(), true, 'the bar starts open');
  assert.equal(createState(data).summaryBarOpen, true, 'and the state agrees');
  assert.equal(createState(data, { summaryBarOpen: false }).summaryBarOpen, false, 'and a rolled-up bar is carried too');

  store.setSummaryBarOpen(false);
  assert.equal(createStore(storage).getSummaryBarOpen(), false, 'rolled up survives a reload');
  assert.equal(store.getSummaryLayout(), 'new', 'and the layout it was comparing is untouched by that');
});

test('Start Building stands at the foot of the summary as well as at the top', async () => {
  /* The page is long — the pitch, the core loop, the plan and every answer to every question — and the
   * redesign puts the name field and Start Building at the top of it, so a reader who had just read the
   * plan had to scroll back past all of it to act on what they had read. The button now stands in the
   * row at the foot of the page as well.
   *
   * The one thing that cannot be done by rendering it twice is the *gate*. Start Building is disabled
   * until the project has a name, the field is wired to the copy it was built beside, and a second copy
   * rendered on its own would sit there dead with a name in the field — or, worse, be clickable with
   * none, which is the dead end this very button was fixed for once already. So the copies come from one
   * control and the field moves them all. */
  const parts = await readFile(path.join(GUIDE_DIR, 'render', 'summary-parts.js'), 'utf8');
  const redesigned = await readFile(path.join(GUIDE_DIR, 'render', 'summary-new.js'), 'utf8');
  const classic = await readFile(path.join(GUIDE_DIR, 'render', 'summary-classic.js'), 'utf8');

  assert.match(parts, /export function startButtons\(ctx\) \{/, 'the copies are made in one place');
  assert.match(parts, /sync\(name\) \{\s*set\(named\(name\)\);\s*\}/, 'and one keystroke moves every copy');
  assert.match(parts, /disabled: !named\(\),/, 'every copy is gated on the one name');

  assert.match(redesigned, /const start = startButtons\(ctx\);/, 'the redesign builds the control once');
  assert.match(redesigned, /pitchBand\(ctx, pitch, \{ type, cat, brand \}, start\)/, 'the first copy goes up in the pitch band');
  assert.match(redesigned, /backRow\(ctx, \{ start \}\)/, 'and the second into the row at the foot of the page');
  assert.match(parts, /if \(options\.start\) children\.push\(options\.start\.make\(\)\)/, 'which is the row that puts it there');
  /* `between` is what puts it at the opposite end of the row from Back, and `sticky` is what keeps the row
   * itself at the foot of the window on this, the longest screen in the app (guide.css, `.g-btnrow.is-sticky`). */
  assert.match(parts, /buttonRow\(children, \{ between: children\.length > 1, sticky: true \}\)/, 'at the opposite end of the row from Back, on a row that stays at the foot of the window');

  /* The classic layout keeps its one button: its name field sits in the panel just above that row, so a
   * second copy would be the same control twice in one viewport. That is what the two layouts differ in
   * — where the controls sit, not what the page offers. */
  assert.ok(!/startButtons/.test(classic), 'the classic layout is unchanged');
  assert.match(classic, /nameAndStart\(ctx\);/, 'and still builds its own button beside its own field');
});

test('the comparison bar is the one thing painted outside the palette', async () => {
  const guide = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  const tokens = await readFile(path.join(PUBLIC_DIR, 'css', 'tokens.css'), 'utf8');

  /* The whole app is one palette and one visual language, and this bar is the deliberate exception —
   * a temporary tool for comparing two designs, which must not read as part of the product. That is a
   * claim worth pinning, because it is the kind of exception that spreads: the moment a second
   * component consumes `--fn-compare`, the bar stops meaning "not the product" and starts being a
   * second accent.
   *
   * So: the colour is declared in tokens.css like every other, the bar is the only thing that consumes
   * it, and the bar is fixed across the top rather than sitting in the page's flow. */
  assert.match(tokens, /--fn-compare:\s*#[0-9A-Fa-f]{6}/, 'the exception colour is declared in tokens.css');

  const consumers = guide
    .split(/\n(?=\S)/)
    .flatMap((block) => (block.includes('var(--fn-compare)') ? block.match(/^[^{]*/)[0].trim().split(/,\s*/) : []));
  assert.ok(consumers.length > 0, 'the bar consumes the exception colour');
  for (const selector of consumers) {
    assert.ok(
      /\.g-compare/.test(selector),
      `${selector} consumes --fn-compare; only the comparison bar may, or the exception stops meaning anything`
    );
  }

  /* Fixed across the top of the window, above the site header's own layer, so it never pushes the
   * product down the page — a comparison tool that takes layout space has become part of the layout. */
  const bar = ruleBody(guide, '.g-compare');
  assert.match(bar, /position:\s*fixed/, 'the bar is fixed rather than in the page flow');
  assert.match(bar, /top:\s*0/, 'and sits at the very top of the window');
  assert.match(bar, /z-index:\s*(\d+)/, 'with a layer of its own');
  const layer = Number(bar.match(/z-index:\s*(\d+)/)[1]);
  const header = Number((await readFile(path.join(PUBLIC_DIR, 'css', 'shell.css'), 'utf8')).match(/\.sh-header\s*\{[^}]*z-index:\s*(\d+)/)[1]);
  assert.ok(layer > header, `the bar (${layer}) has to sit above the site header (${header})`);

  /* The guide's own button fills are the palette's, and none of them appear on the bar: it is drawn
   * from its own ink instead. */
  const barRules = guide.match(/\.g-compare[a-z-]*(?:\[[^\]]*\])?\s*\{[^}]*\}/g) || [];
  assert.ok(barRules.length >= 4, `the bar's rules were found to check (got ${barRules.length})`);
  for (const rule of barRules) {
    assert.ok(
      !/var\(--fn-(action|on-action|surface-|text|border)/.test(rule),
      `the bar borrows the guide's palette:\n${rule.trim()}`
    );
  }
});

test('switching layouts does not lay out a notice of its own', async () => {
  const app = await readFile(path.join(GUIDE_DIR, 'app.js'), 'utf8');

  /* The bar is fixed across the top of the summary and already says what it is and which layout is
   * showing, so a notice would be the same sentence a second time — pushed into the page's own content,
   * where it competes with the pitch for the first thing the eye lands on. The bar carries the
   * explanation permanently instead, which is also why it is not dismissible away to nothing. */
  const action = app.slice(app.indexOf('setSummaryLayout(layout)'), app.indexOf('setSummaryBar(open)'));
  assert.ok(action.length > 0, 'the action is found');
  assert.ok(!/state\.notice\s*=/.test(action), 'switching layouts sets no notice');

  /* And the bar's own explanation is in the markup, not in a notice. */
  const screen = await readFile(path.join(GUIDE_DIR, 'screens', 'summary.js'), 'utf8');
  assert.match(screen, /UI\.compareNote/, 'the bar carries the explanation itself');
  assert.match(screen, /data-open/, 'and has both an open and a rolled-up state');
  /* The rolled-up tab is a button like the other two, so the bar can always be brought back. */
  assert.match(screen, /g-compare-tab/, 'rolling it up leaves a way back to it');
});

test('the reader keeps their place while the document is edited, and a route still returns them to the top', async () => {
  const app = await readFile(path.join(GUIDE_DIR, 'app.js'), 'utf8');
  const start = app.indexOf('function renderScreen(');
  assert.ok(start > -1, 'renderScreen is found');
  const scrollAt = app.indexOf('window.scrollTo(0, 0)', start);
  assert.ok(scrollAt > -1, 'the render path still returns the reader to the top when they arrive somewhere');

  /* The report: every button on the sign-off page threw the reader back to the top of a 5000px document,
   * away from the box they were typing in. It was one unguarded `window.scrollTo(0, 0)` in renderScreen(),
   * which runs on every render — and `Rewrite the hook`, `Keep my text`, `Use Forge's text` and `Cancel` all
   * only change state and render again, changing neither the screen nor the hash. So the call has to sit
   * behind a comparison of where the reader is now against where they were last drawn, and that comparison
   * has to name both halves of a place: the screen, and the route under it. Which is also what makes the
   * other half true, since the next step of the walkthrough changes the hash and not the screen. */
  const guard = app.slice(start, scrollAt);
  assert.match(guard, /if \([^)]*!==[^)]*\)/, 'returning to the top is not guarded by a change of place');
  assert.match(guard, /state\.screen/, 'the guard would not notice a change of screen');
  assert.match(guard, /location\.hash/, 'the guard would not notice a move to the next question or step');
  assert.match(app.slice(0, start), /let drawnAt = null/, 'and nothing remembers where the reader was last drawn');
});

test('v1 saved games are imported once, reported, and mapped to the new taxonomy', () => {
  const storage = memoryStorage({
    [LEGACY_STORAGE_KEY]: JSON.stringify([
      { name: 'Old elimination game', genreKey: 'elimination', answers: [] },
      { name: 'Old deathrun', genreKey: 'parkour_deathrun', answers: [{ qId: 'mode', optionValue: 'deathrun' }] },
      { name: 'Old parkour', genreKey: 'parkour_deathrun', answers: [{ qId: 'mode', optionValue: 'parkour' }] },
      { name: 'Old escape room', genreKey: 'horror_escape', answers: [{ qId: 'chaser', optionValue: 'no' }, { qId: 'puzzles', optionValue: 'yes' }] },
      { name: 'Old chase', genreKey: 'horror_escape', answers: [{ qId: 'chaser', optionValue: 'yes' }] },
      { name: 'No genre at all', answers: [] },
      { name: 'Unknown genre', genreKey: 'mystery_meat' }
    ])
  });
  const store = createStore(storage);
  const report = store.migrateLegacy();

  assert.equal(report.imported, 5, 'five saves came across');
  assert.equal(report.dropped.length, 2, 'and two were reported, not silently lost');
  assert.ok(report.dropped.every((d) => d.name && d.reason), 'each drop says which game and why');

  const mine = new Map(store.list().map((g) => [g.name, g]));
  assert.equal(mine.get('Old elimination game').gameTypeKey, 'combat_elimination_deathmatch');
  assert.equal(mine.get('Old deathrun').gameTypeKey, 'platforming_deathrun_obby', 'the answer decided the destination');
  assert.equal(mine.get('Old parkour').gameTypeKey, 'platforming_parkour');
  assert.equal(mine.get('Old escape room').gameTypeKey, 'puzzle_escape_room');
  assert.equal(mine.get('Old chase').gameTypeKey, 'survival_horror_chase');
  assert.match(mine.get('Old deathrun').migratedFrom, /^genre:/);

  assert.equal(store.migrateLegacy().imported, 5, 'and a second run changes nothing');
});

test('importing is skipped when newer saves already exist', () => {
  const storage = memoryStorage({
    [STORAGE_KEY]: JSON.stringify([{ id: 'new', name: 'Newer', gameTypeKey: 'combat_zone_wars', answers: [] }]),
    [LEGACY_STORAGE_KEY]: JSON.stringify([{ name: 'Older', genreKey: 'elimination', answers: [] }])
  });
  const store = createStore(storage);
  assert.equal(store.migrateLegacy().imported, 0);
  assert.deepEqual(store.list().map((g) => g.name), ['Newer']);
});

test("v1's dev-mode preference is carried across once", () => {
  const storage = memoryStorage({ 'uefnGameCreatorGuide.devMode': 'true' });
  const store = createStore(storage);
  store.migrateLegacy();
  assert.equal(store.getDevMode(), true);
});

test('loading a saved game restores the session and reports what it could not use', () => {
  const key = questionTypes[0];
  const type = data.gameTypes[key];
  const state = createState(data);
  const info = applySavedGame(
    state,
    {
      id: 'saved1',
      name: 'Old plan',
      gameTypeKey: key,
      categoryKey: type.category,
      brandKey: 'original',
      answers: [
        { qId: type.questions[0].id, optionValue: type.questions[0].options[0].value, optionLabel: type.questions[0].options[0].label, qPrompt: type.questions[0].prompt },
        { qId: 'a_question_nobody_asks', optionValue: 'x', optionLabel: 'X', qPrompt: 'Gone?' }
      ]
    },
    data
  );

  assert.equal(state.gameTypeKey, key);
  assert.equal(state.categoryKey, type.category);
  assert.equal(state.gameId, 'saved1');
  assert.equal(state.gameName, 'Old plan');
  assert.equal(info.droppedAnswers, 1, 'the stale answer is counted, not silently kept');
  assert.equal(state.answers.length, 1);
});

test('a saved game that names a draft or missing type is explained, not broken', () => {
  const draftKey = draftKeys[0];
  const notice = savedGameNotice(data, { name: 'Draft game', gameTypeKey: draftKey });
  assert.ok(notice, 'a draft save produces a notice');
  assert.match(notice.text, /draft/i);

  const missing = savedGameNotice(data, { name: 'Gone', gameTypeKey: 'was_never_a_type' });
  assert.equal(missing.tone, 'warn');
  assert.match(missing.text, /no longer exists/);

  const fine = savedGameNotice(data, { name: 'Fine', gameTypeKey: questionTypes[0] });
  assert.equal(fine, null, 'a healthy save says nothing');
});

/* ============================ routing and sharing ============================ */

test('every screen has a route, and the route survives a round trip', () => {
  const routes = [
    { screen: 'home' },
    { screen: 'category' },
    { screen: 'gametype' },
    { screen: 'question', qId: 'team_mode' },
    { screen: 'brand' },
    { screen: 'restriction' },
    { screen: 'summary' },
    { screen: 'experience' },
    { screen: 'walkthrough', stepIndex: 3 },
    { screen: 'placeholder', mode: 'randomise' }
  ];
  for (const route of routes) {
    const parsed = parseHash(toHash(route));
    assert.equal(parsed.screen, route.screen, `${route.screen} round-trips`);
    if (route.qId) assert.equal(parsed.qId, route.qId);
    if (route.stepIndex !== undefined) assert.equal(parsed.stepIndex, route.stepIndex);
    if (route.mode) assert.equal(parsed.mode, route.mode);
  }
  assert.equal(parseHash('#/nonsense').screen, 'home', 'junk falls back to home');
  assert.equal(parseHash('').screen, 'home');
});

test('a deep link is refused rather than half-rendered when the session cannot support it', () => {
  const empty = createState(data);
  const refused = applyRoute(data, empty, { screen: 'summary' });
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, 'no-game-type');
  assert.equal(empty.screen, 'home', 'the session did not move');

  const state = createState(data);
  state.gameTypeKey = questionTypes[0];
  state.categoryKey = data.gameTypes[questionTypes[0]].category;
  assert.equal(applyRoute(data, state, { screen: 'summary' }).ok, true);
  assert.equal(state.screen, 'summary');

  const badQuestion = applyRoute(data, state, { screen: 'question', qId: 'not_a_question' });
  assert.equal(badQuestion.ok, false);
  assert.equal(badQuestion.reason, 'unknown-question');
});

test('picking a category reaches the game type screen', () => {
  /* The screen where a game type is chosen must not require one: requiring it bounced everyone who
   * picked a category back to the home screen, with the category screen still drawn underneath a home
   * hash. That is the whole wizard, so it is pinned here. */
  const state = createState(data);
  state.categoryKey = 'combat';
  const route = parseHash(toHash({ screen: 'gametype' }));
  const applied = applyRoute(data, state, route);
  assert.equal(applied.ok, true, 'the game type screen is reachable once a category is chosen');
  assert.equal(state.screen, 'gametype');

  /* With no category at all there is nothing to list, so it is refused by name rather than drawn empty. */
  const empty = createState(data);
  const refused = applyRoute(data, empty, { screen: 'gametype' });
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, 'no-category');
  assert.equal(empty.screen, 'home');

  /* And a refused route must leave the session on the screen the app will actually draw. */
  const half = createState(data);
  half.screen = 'gametype';
  assert.equal(applyRoute(data, half, { screen: 'home' }).ok, true);
  assert.equal(half.screen, 'home');
});

test('a shared link carries the session and rebuilds it exactly', () => {
  const key = questionTypes[0];
  const type = data.gameTypes[key];
  const answers = type.questions.map((q) => ({
    qId: q.id,
    qPrompt: q.prompt,
    optionValue: q.options[q.options.length - 1].value,
    optionLabel: q.options[q.options.length - 1].label
  }));

  const query = buildShare({ gameTypeKey: key, answers, brandKey: 'original', devMode: false });
  const parsed = parseShare(query, data);

  assert.equal(parsed.gameTypeKey, key);
  assert.equal(parsed.brandKey, 'original');
  assert.deepEqual(parsed.answers.map((a) => `${a.qId}=${a.optionValue}`), answers.map((a) => `${a.qId}=${a.optionValue}`));
  assert.deepEqual(parsed.ignored, []);

  /* Prompts and labels come back from the data, not from the link: a link cannot disagree with it. */
  assert.equal(parsed.answers[0].qPrompt, type.questions[0].prompt);
});

test('a stale or hand-edited link is trimmed with an explanation', () => {
  const key = questionTypes[0];
  const parsed = parseShare(`?play=${key}&a=nope:1,brand_only&brand=not_a_brand`, data);

  assert.equal(parsed.gameTypeKey, key, 'the good part of the link still works');
  assert.equal(parsed.brandKey, data.defaultBrandId, 'an unknown brand falls back to the default');
  assert.equal(parsed.answers.length, 0);
  assert.ok(parsed.ignored.some((line) => /nope/.test(line)), 'the unknown question is reported');
  assert.ok(parsed.ignored.some((line) => /brand/.test(line)), 'the unknown brand is reported');

  const unknownType = parseShare('?play=not_a_type&a=x:1', data);
  assert.equal(unknownType.gameTypeKey, null);
  assert.equal(unknownType.answers.length, 0);
  assert.ok(unknownType.ignored.length);
});

/* ============================ markup and content discipline ============================ */

test('no guide script can inject markup: the app never sets HTML from a string', async () => {
  const files = await walk(GUIDE_DIR);
  const offenders = [];
  for (const file of files.filter((f) => f.endsWith('.js'))) {
    /* Comments are stripped first: several of them quote the v1 anti-pattern in order to explain why
     * it is gone, and a test that cannot read prose is a test nobody can explain themselves in. */
    const source = (await readFile(file, 'utf8'))
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');
    const relative = path.relative(PUBLIC_DIR, file).replace(/\\/g, '/');
    for (const pattern of [
      /\.innerHTML\s*=/,
      /\.outerHTML\s*=/,
      /insertAdjacentHTML/,
      /document\.write/,
      /\beval\(/,
      /new Function\(/,
      /* The v1 anti-pattern, in the two shapes it can take: an attribute inside a string, or an
       * attribute name handed to setAttribute. `onClick:` in an object literal is a plain JS property
       * and is what the safe `h()`/`button()` helpers take, so it is not matched here. */
      /on(click|change|input|submit|load|error)\s*=\s*["'`]/i,
      /setAttribute\(\s*["'`]on/i
    ]) {
      if (pattern.test(source)) offenders.push(`${relative} matches ${pattern}`);
    }
  }
  assert.deepEqual(offenders, [], 'markup is only ever built as nodes');
});

test('the chat page keeps working as an interim entry point', async () => {
  /* The header used to carry the link. The architecture spec (v2) gives the header one item - Home -
   * and the footer one link, so the interim chat page is reached from the app instead: the "Chat with
   * AI" panel on the home screen leads to the stub, and the stub links to the page itself. */
  const html = await readFile(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  assert.ok(!/href="chat\.html"/.test(html), 'the shell no longer links the chat page from its header');
  const placeholder = await readFile(path.join(GUIDE_DIR, 'screens', 'placeholder.js'), 'utf8');
  assert.match(placeholder, /href: 'chat\.html'/, 'the stub screen links the working chat page');
  assert.match(html, /data\/uefn_device_logic\.json/, 'and the page exposes the data file for anyone without JavaScript');
  const header = await readFile(path.join(PUBLIC_DIR, 'admin.html'), 'utf8');
  assert.match(header, /href="chat\.html"/, 'and the admin page still reaches it directly');
});

test('the guide stays reachable without dev mode, and dev mode stays discoverable', async () => {
  const html = await readFile(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  assert.match(html, /id="devModeButton"[^>]*aria-pressed="false"/, 'the control is in the markup, not hidden behind a query param');
  assert.match(html, /id="devModeState"/, 'and it states its own on/off value, so colour is not the only signal');
  /* 1.2.0 moved it out of the header and into the utility footer, where it is styled as a link. It is
   * still the same control with the same state, which is why it is still a button: a plain link has
   * nowhere to say "off". */
  assert.ok(
    html.indexOf('id="devModeButton"') > html.indexOf('<footer class="sh-footer">'),
    'the control lives in the footer as of 1.2.0'
  );
  const app = await readFile(path.join(GUIDE_DIR, 'app.js'), 'utf8');
  assert.match(app, /devFromQuery/, 'and ?dev=1 still works for a shared link');
  assert.match(app, /devButton\.addEventListener\('click'/, 'and the footer link still toggles it');
});

test('the screen list in the router matches the screens that exist', async () => {
  const files = await readdir(path.join(GUIDE_DIR, 'screens'));
  const modules = files.filter((f) => f.endsWith('.js'));
  assert.equal(modules.length, 32, 'thirty-two screen modules (walk-title.js, the title on its own page, 2026-12-31; walk-look.js, the art style, colour, menu and logo pages, 2026-12-30; design-walk.js, the age rating, feeling, look and character, 2026-12-27; theme.js and starter.js, what it is about and the starter pack, 2026-12-21; assets.js, the initial-build assets question, 2026-12-16; direction.js, the creator’s own direction for the look, 2026-12-14; scope.js, why the game is made, 2026-12-10; document.js and downloads.js, the finished design document, 2026-12-08; business.js, the business case, 2026-12-07; style.js and scene-panel.js, the Style merge, 2026-12-07; Name your game 2026-12-05; profile.js, the team and AI screens, play.js, camera and controls, and looks.js, How you win and Part 2, 2026-12-06; route.js, the gameplay question route, 2026-12-07)');

  const app = await readFile(path.join(GUIDE_DIR, 'app.js'), 'utf8');
  for (const screen of ['home', 'scope', 'route', 'category', 'gametype', 'question', 'camera', 'controls', 'win', 'shape', 'brand', 'restriction', 'setting', 'tone', 'pictured', 'refs', 'lookpick', 'keepnever', 'styleguide', 'artfamily', 'artstyle', 'colours', 'look', 'light', 'characters', 'buildworld', 'menus', 'minimap', 'hud', 'hudcontents', 'finish', 'name', 'team', 'logic', 'assets', 'business', 'signoff', 'summary', 'experience', 'walkthrough', 'placeholder']) {
    assert.ok(app.includes(`${screen}: render`), `app.js wires the ${screen} screen`);
  }
});

test('the copy that promises something is backed by the behaviour', () => {
  /* "nothing you have answered is lost" — so answers must be kept per game type. */
  const state = sessionFor(questionTypes[0]);
  assert.deepEqual(state.answerHistory, {}, 'answers are stashed per game type');
  assert.equal(state.editing, false, 'and editing starts off');
  /* All three ways in are built: the randomiser and the chat are pages of their own that hand back to the
   * guide, so each names the page it opens and the page exists. */
  assert.equal(DESIGN_MODES.filter((m) => m.status === 'live').length, 3, 'all three design modes are live');
  for (const mode of DESIGN_MODES.filter((m) => m.href)) {
    assert.ok(existsSync(path.join(PUBLIC_DIR, mode.href)), `${mode.id} opens ${mode.href}, which exists`);
  }
  for (const mode of DESIGN_MODES.filter((m) => m.status === 'planned')) {
    assert.ok(PLACEHOLDER_NOTES[mode.id] && PLACEHOLDER_NOTES[mode.id].length, `${mode.id} says what is missing`);
  }
  assert.equal(EXPERIENCE_LEVELS.length, 4);
  assert.ok(EXPERIENCE_LEVELS.every((l) => l.effect), 'each level says what it actually changes');
});

test('an honest badge is shown for types that only inherit a baseline', () => {
  /* Drafts and the basics entries have no devices, questions or core loop of their own, so what they
   * show comes from the category baseline — and both screens say so. */
  assert.equal(isBaselineOnly(data.gameTypes[draftKeys[0]]), true, 'a draft is baseline advice');
  assert.equal(isBaselineOnly(data.gameTypes[researchedKeys[0]]), false, 'a researched type is not');
  assert.equal(isBaselineOnly(data.gameTypes[basicKeys[0]]), false, 'the basics entries are their own thing, not baseline-only');

  /* Every researched type carries its own core loop, which is what makes it "researched". */
  for (const key of researchedKeys) {
    assert.equal(effectiveCoreLoop(data, key), data.gameTypes[key].core_loop, `${key} uses its own core loop`);
  }
  /* And every one of them names devices of its own, so the plan is tailored rather than inherited. */
  for (const key of researchedKeys) {
    assert.ok((data.gameTypes[key].devices || []).length, `${key} lists its own devices`);
  }
});

/* ======================= the page shell (architecture spec) ======================= */

test('the breadcrumb trail has one definition, and every screen has a trail', async () => {
  const key = questionTypes[0];
  const state = sessionFor(key);
  const type = data.gameTypes[key];
  const category = data.gameCategories.find((c) => c.id === type.category);
  state.answers = firstAnswers(key);
  state.qId = type.questions[0].id;

  /* Every screen gets a trail that ends where the user actually is. */
  for (const screen of ['home', 'category', 'gametype', 'question', 'win', 'shape', 'brand', 'restriction', 'setting', 'tone', 'pictured', 'refs', 'lookpick', 'keepnever', 'styleguide', 'artfamily', 'artstyle', 'colours', 'look', 'light', 'characters', 'buildworld', 'menus', 'minimap', 'hud', 'hudcontents', 'finish', 'signoff', 'summary', 'experience', 'walkthrough', 'placeholder']) {
    state.screen = screen;
    const trail = trailFor(data, state);
    assert.ok(trail.length >= 1, `${screen} has a trail`);
    const last = trail[trail.length - 1];
    assert.equal(last.href, undefined, `${screen}: the last crumb is where you are, so it is not a link`);
    assert.ok(last.label, `${screen}: the last crumb is labelled`);
    for (const item of trail.slice(0, -1)) {
      assert.ok(item.href, `${screen}: every earlier crumb links somewhere (${item.label})`);
      assert.ok(item.label, `${screen}: every earlier crumb is labelled`);
    }
  }

  /* The trail names the real session, not a generic one. */
  state.screen = 'question';
  const questionTrail = trailFor(data, state).map((c) => c.label);
  assert.deepEqual(questionTrail, ['Home', category.label, type.label, 'Part 1 · How it plays · Question 1 of 4'], 'the question trail names the path taken');

  state.screen = 'walkthrough';
  state.experienceLevel = 'beginner';
  state.stepIndex = 0;
  const walkTrail = trailFor(data, state);
  assert.equal(walkTrail[walkTrail.length - 1].label, `Step 1 of ${WALKTHROUGH_STEPS.length}`, 'the walkthrough crumb counts real steps');
  assert.equal(walkTrail[0].href, '#/signoff', 'and it hangs off the design document it was started from');

  state.screen = 'placeholder';
  state.mode = DESIGN_MODES[0].id;
  assert.equal(trailFor(data, state)[1].label, DESIGN_MODES[0].label, 'a placeholder names the mode it is about');

  /* The screen modules no longer build their own: that is what let the summary screen ship with no
   * trail at all and the walkthrough's start somewhere different from the question screen's. */
  for (const file of await walk(path.join(GUIDE_DIR, 'screens'))) {
    const source = await readFile(file, 'utf8');
    assert.ok(!/\bcrumbs\(/.test(source), `${path.basename(file)} builds its own trail again`);
  }
});

test('the palette is declared once, and both layers consume it', async () => {
  const shell = await readFile(path.join(PUBLIC_DIR, 'css', 'shell.css'), 'utf8');
  const guide = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  const tokens = await readFile(path.join(PUBLIC_DIR, 'css', 'tokens.css'), 'utf8');

  /* 1.2.0 reconciled the palettes: the shell used to declare its own spec colours and the workspace
   * carried a second, Fortnite-derived set. There is one palette now, under the --ue-* names, and it
   * lives in tokens.css. These are its values - the library's neutrals, its white alphas, its accent,
   * 1.2.1's panel trio, and the two hue families the progress ramp runs between. */
  for (const colour of [
    '#101014', /* the canvas */
    '#18181C', /* an elevated, quiet surface: the footer band */
    '#202024', /* an elevated, raised surface: controls and wells */
    '#28282C', /* the box under the pointer, and what the store paints a current nav item with */
    '#1C1C20', /* 1.2.1: a panel, a card, a list row - at rest */
    '#343437', /* 1.2.1: and the subtle edge they all rest on */
    '#101014D9', /* the sticky material: the canvas at 85% */
    '#00000059', /* the inset scrim */
    '#FFFFFF', /* the headline white */
    '#FFFFFFF2', /* text, at 95% */
    '#FFFFFFBF', /* supporting text, at 75% */
    '#FFFFFFA6', /* the strong border's hover step */
    '#FFFFFF59', /* the accessible border step, and disabled text */
    '#FFFFFF26', /* a secondary control at rest */
    '#26BBFF', /* the accent */
    '#69D0FF', /* and its hover step */
    '#33BFFF', /* and its press step: the palette's blue-400 */
    '#868AFD', /* 1.2.1: the ramp's far end, the palette's indigo-400 */
    '#101014', /* the label the library puts on the accent */
    '#F7D82B' /* the warning hue */
  ]) {
    assert.ok(tokens.toUpperCase().includes(colour.toUpperCase()), `tokens.css declares ${colour} from the library`);
  }

  /* The Fortnite blueprint palette is retired, not merely unused: none of it may survive anywhere.
   * 1.2.1 retired the ramp's yellow as well - the progress bar runs between two published palette steps
   * now - so shell.css finally declares no colour of its own, and that is pinned rather than described. */
  const retired = ['#E2E2E3', '#C3C3C4', '#AEAEB0', '#3A3A3E', '#26262A', '#D2DA00', '#0A0A0D', '#F7FF19'];
  const shellHex = (shell.match(/#[0-9a-fA-F]{3,8}\b/g) || []).map((h) => h.toUpperCase());
  assert.deepEqual([...new Set(shellHex)], [], `shell.css declares no colour of its own: ${shellHex.join(', ')}`);
  for (const [name, source] of [['tokens.css', tokens], ['guide.css', guide], ['shell.css', shell]]) {
    for (const gone of retired) {
      assert.ok(
        !source.toUpperCase().includes(gone.toUpperCase()),
        `${name} still uses ${gone}, which 1.2.0 retired`
      );
    }
  }
  /* And so is the shell's own v2 palette, Panel Charcoal included. Its v1 navy and cyan are still gone. */
  for (const gone of ['#23253A', '#3A3D4D', '#B2B5C2', '#5B5B65', '#1e1e22', '#404043', '#0E1128', '#1CB0F6']) {
    for (const [name, source] of [['shell.css', shell], ['tokens.css', tokens], ['guide.css', guide]]) {
      assert.ok(!source.toUpperCase().includes(gone.toUpperCase()), `${name} still uses ${gone}`);
    }
  }

  /* The shell consumes the palette instead of declaring it, and keeps only its own geometry. */
  assert.match(shell, /--sh-primary:\s*var\(--ue-accent\)/, 'the shell takes the accent from the palette');
  assert.match(shell, /--sh-ink-on-primary:\s*var\(--ue-on-accent\)/, 'and the accent label with it');
  /* The footer's step is taken at 88% rather than whole, like every other surface, so the page's glow is not cut
   * off by a solid strip across the bottom. It still reads the palette's own step and still adds no colour of its
   * own, which is what this check is for - and the palette's step itself stays exactly as published. */
  assert.match(shell, /--sh-footer:\s*color-mix\(in srgb,\s*var\(--ue-elevated-low\)\s*88%,\s*transparent\)/, 'the footer is the palette\'s quiet surface, at the alpha the surfaces carry');
  assert.match(shell, /--sh-header-bg:\s*var\(--sh-material\)/, 'the header wears the chrome\'s one material');
  assert.match(shell, /--sh-header-base:\s*72px/, 'and its geometry - the 72px bar - is decided here');

  /* The workspace's roles alias the same palette, which is what "reconciled" means in practice. */
  assert.match(tokens, /--fn-action:\s*var\(--ue-accent\)/, 'the workspace action is the palette accent');
  assert.match(tokens, /--fn-on-action:\s*var\(--ue-on-accent\)/, 'with the palette\'s label on it');
  assert.match(tokens, /--fn-text:\s*var\(--ue-text\)/, 'and its text steps are the library\'s');

  /* guide.css carries no raw colours at all: everything is a token. */
  const hex = guide.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(hex, [], `guide.css uses raw colours: ${hex.join(', ')}`);
});

/** The body of one CSS rule, for the pins below. */
function ruleBody(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  assert.ok(match, `${selector} is declared`);
  return match[1];
}

test('the workspace stylesheet cannot reach into the shell', async () => {
  const guide = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  const shell = await readFile(path.join(PUBLIC_DIR, 'css', 'shell.css'), 'utf8');

  /* The bug this pins, found while landing 1.2.0: `body` carries the `g-app` class, so the workspace's
   * link rule `.g-app a` also matched the shell's header and footer links. It is one class more specific
   * than any of the shell's own link classes, so it won - and the Admin action's label, which the spec
   * and this suite both describe as the library's text colour, was painted in the workspace's muted one
   * instead. Loading order cannot beat a specificity gap; the selector has to be scoped. */
  /* The rule, not the mention: this test's own comment names the selector it forbids. */
  assert.ok(!/\.g-app\s+a\s*[,{]/.test(guide), 'the workspace styles its links by region, not by the body class');
  assert.match(guide, /\.g-main a\s*\{/, 'and the region is the app container');
  /* The shell answers with its own rules, and they are the ones that apply: nothing in the shell is
   * styled from the workspace's file, and the shell's controls state their own colours. */
  assert.match(shell, /\.sh-btn-secondary\s*\{[^}]*color:\s*var\(--sh-text\)/, 'the Admin control states its own label colour');
  assert.match(shell, /\.sh-footer-link\s*\{[^}]*color:\s*var\(--sh-gray\)/, 'and so do the footer links');
});

test('hover repaints an interactive surface by one library step, and controls do not lift', async () => {
  const guide = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  const tokens = await readFile(path.join(PUBLIC_DIR, 'css', 'tokens.css'), 'utf8');

  /* The bug this test exists for: `button:hover` from the older stylesheet outranked the card rules and
   * repainted every choice card light cyan, with white label text on it.
   *
   * 1.2.0 changed the hover language from "an edge and a lift, never a fill" to the library's: an
   * interactive surface repaints its whole fill. So the fills are pinned instead - a hover may only paint
   * a documented hover token, never a colour of its own - which is what keeps a repaint from ever being a
   * colour nobody measured. */
  const allowedFills = [
    'var(--fn-surface-panel-hover)', /* an interactive surface, a tracker row, a quiet action: the box under the pointer */
    'var(--fn-surface-subtle-hover)', /* a secondary control: 15% -> 35% */
    'var(--fn-action-hover)' /* the accent: default -> hover */
  ];
  const blocks = guide.match(/[^{}]*:hover[^{}]*\{[^}]*\}/g) || [];
  assert.ok(blocks.length >= 6, `hover rules were found to check (got ${blocks.length})`);
  for (const block of blocks) {
    /* A disabled control is the one documented exception: it removes a lift, it does not paint one. */
    if (/:disabled|is-disabled/.test(block)) continue;
    for (const paint of block.match(/(?:^|[;{]\s*)background(?:-color)?\s*:\s*([^;}]+)/g) || []) {
      const value = paint.replace(/^[;{\s]*background(?:-color)?\s*:\s*/, '').trim();
      assert.ok(
        allowedFills.includes(value),
        `a hover rule paints ${value}, which is not a documented hover fill:\n${block.trim()}`
      );
    }
    assert.ok(
      /* Geometry counts as a change the reader sees: the brand tile's marker unfolds by width and padding,
       * which is as visible as a repaint even though no colour moves. */
      /border-color|box-shadow|transform|color|opacity|text-decoration|background|padding|gap|max-width|width|height/.test(block),
      `a hover rule changes nothing visible:\n${block.trim()}`
    );
  }

  /* The surfaces you can act on repaint, lift, and strengthen their edge; a control repaints and stays put. */
  for (const selector of ['.g-choice:hover', '.g-option:hover', '.g-brandtile:hover']) {
    const body = ruleBody(guide, selector);
    assert.match(body, /background:\s*var\(--fn-surface-panel-hover\)/, `${selector} repaints its fill`);
    assert.match(body, /border-color:\s*var\(--fn-border-strong\)/, `${selector} strengthens its edge under the pointer`);
    assert.match(body, /translateY\(calc\(var\(--fn-lift\) \* -1\)\)/, `${selector} still lifts`);
  }
  const tracker = ruleBody(guide, '.g-tracker-link:hover');
  assert.match(tracker, /background:\s*var\(--fn-surface-panel-hover\)/, 'a tracker row steps up from the surface it sits on');
  assert.match(tracker, /translateY\(calc\(var\(--fn-lift\) \* -1\)\)/, 'and lifts with it');
  /* 1.2.1's card edge: the subtle step at rest, the accessible one on hover. That is the whole reason the
   * rest border is allowed to be a 1.5:1 value - it is never the only thing carrying the boundary, because
   * the pointer is what brings the strong one. */
  for (const selector of ['.g-choice', '.g-option', '.g-brandtile', '.g-tracker-link']) {
    assert.match(ruleBody(guide, selector), /border: 1px solid var\(--fn-border\)/, `${selector} rests on the subtle edge`);
  }

  for (const selector of ['.g-btn-primary:hover', '.g-btn-secondary:hover', '.g-btn-quiet:hover', '.g-btn-alert:hover']) {
    const body = ruleBody(guide, selector);
    assert.ok(
      !/transform|box-shadow/.test(body),
      `${selector} must not lift: a control brightens, it does not jump (1.2.0)`
    );
  }
  /* The primary action drops the hover border; the secondary keeps the library's brightness ramp. */
  const primaryHover = ruleBody(guide, '.g-btn-primary:hover');
  assert.match(primaryHover, /background:\s*var\(--fn-action-hover\)/, 'the primary action brightens on hover');
  assert.ok(!/border-color:\s*var\(--fn-(?!action\b)/.test(primaryHover), 'and no longer repaints a border to do it');
  assert.match(ruleBody(guide, '.g-btn-secondary'), /background:\s*var\(--fn-surface-subtle\)/, 'the secondary action rests at 15% white');
  assert.match(ruleBody(guide, '.g-btn-secondary:hover'), /background:\s*var\(--fn-surface-subtle-hover\)/, 'and brightens to 35%, the library\'s secondary step');

  /* A container is not an interactive surface: hovering a control inside a panel must not repaint the
   * panel, or the whole block flashes and claims to be clickable. */
  assert.ok(!/\.g-panel[^{]*:hover/.test(guide), 'a panel container does not repaint on hover');

  /* The lift itself, so "slightly more noticeable than a colour change" is a number. */
  assert.match(tokens, /--fn-lift:\s*3px/, 'the hover lift is defined');
  assert.match(tokens, /--fn-shadow-hover/, 'and comes with a shadow to read as raised');
  /* And the hover fills are the library's published steps, aliased rather than invented. */
  /* The alpha itself is the owner's to set, and it has already moved once (88% to 55%), so it is not pinned to a
   * number here: what is pinned is the shape - the role reads its palette step through a color-mix and names an
   * alpha - and the browser guard measures that the result really is translucent. */
  assert.match(tokens, /--fn-surface-panel-hover:\s*color-mix\(in srgb,\s*var\(--ue-surface-panel-hover\)\s*\d+%,\s*transparent\)/, 'the box hover is 1.2.1\'s panel step, at an alpha the surfaces carry');
  assert.match(tokens, /--ue-surface-panel:\s*#1C1C20/, 'and the box rests on 1.2.1\'s panel fill');
  /* None of that reaches the palette. The steps below stay the published, opaque values, and only the roles
   * mapped onto them carry an alpha - so "declared once, consumed by both layers" still means what it says. */
  assert.match(tokens, /--ue-surface-panel-hover:\s*#28282C/, 'the box hover step stays the published opaque value');
  assert.match(tokens, /--fn-surface-subtle-hover:\s*color-mix\(in srgb,\s*var\(--ue-fill-subtle-hover\)\s*\d+%,\s*transparent\)/, 'and the control hover is the published subtle step, at an alpha the surfaces carry');
  assert.match(tokens, /--fn-action-hover:\s*var\(--ue-accent-hover\)/, 'and the accent hover is the library\'s own');
});

test('the page follows the architecture spec it was rebuilt from', async () => {
  const html = await readFile(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  const chrome = await readFile(path.join(GUIDE_DIR, 'chrome.js'), 'utf8');
  const app = await readFile(path.join(GUIDE_DIR, 'app.js'), 'utf8');
  const shellCss = await readFile(path.join(PUBLIC_DIR, 'css/shell.css'), 'utf8');

  /* v2 removes the hero, so the shell has no headings at all: every <h1> on the page belongs to the
   * screen the app is showing, and render/ui.js builds it. */
  assert.equal((html.match(/<h1/g) || []).length, 0, 'the shell has no heading of its own');
  assert.ok(!/sh-hero|heroTitle|Hero--Video|Hero--Fallback/.test(html), 'and no trace of the hero it removed');
  assert.match(html, /UEFN Game Guide<\/p>/, 'the app container names the guide');

  /* Load order is the cascade: the older shared chrome first, then the workspace, then the frame. */
  const order = ['css/styles.css', 'css/tokens.css', 'css/guide.css', 'css/shell.css'].map((href) =>
    html.indexOf(`href="${href}"`)
  );
  assert.ok(order.every((i) => i > -1), 'all four stylesheets are linked');
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'and in the documented order');

  /* The header the spec describes: fixed, 72px in the stylesheet, and carrying the mark, three navigation
   * items and one action. 1.2.0 removed the search field and the Dev mode toggle from it; 1.2.1 swapped the
   * mark for the Epic logo and took the legacy pill class off it. The navigation was a single item - Home -
   * until the owner asked for the two tool pages to be reachable from the bar itself. */
  assert.match(html, /class="sh-header" id="siteHeader"/, 'a site header');
  assert.match(html, /class="sh-logo" href="#\/home"/, 'with the mark, which resets to the start');
  assert.match(html, /src="assets\/logo_epic\.svg"/, 'and it is the asset 1.2.1 names');
  assert.ok(
    !/class="logo-link/.test(html),
    'the app no longer carries the legacy class whose pill border and navy hover 1.2.1 removed'
  );
  assert.ok(!/navMore|navList/.test(html), 'and the legacy overflow-menu hooks are gone');
  assert.match(html, /id="menuToggle"[^>]*aria-controls="siteMenu"/, 'the phone menu is a hamburger wired to its panel');
  /* Named and ordered rather than counted. Wizard sits between Home and Randomiser: it is the app's own
   * journey, entered at its first step, so on this page it is a route like Home and carries no file. The two
   * pages where it does carry one are checked by their own test. */
  assert.deepEqual(
    (html.match(/class="sh-nav-link[^"]*" href="[^"]*">[^<]*/g) || []).map((link) => link.slice(link.indexOf('>') + 1)),
    ['Home', 'Wizard', 'Randomiser', 'AI Chat', 'Course'],
    'the navigation names Home, Wizard, Randomiser, AI Chat and Course, in that order'
  );
  assert.match(html, /class="sh-nav-link" href="#\/home">Home</, 'and Home is the app route');
  /* The two tool links carry a second class for the same reason the whole bar collapses on a phone: the
   * 64px row cannot hold the mark, the four stops and the action, so the responsive block moves every stop
   * and the action into the drop-down (.sh-menu) and leaves the mark and the hamburger in the row. The tool
   * class is the marker that shared collapse is keyed off, no longer a pair of links a phone drops. */
  assert.match(html, /class="sh-nav-link sh-nav-tool" href="randomise\.html">Randomiser</, 'Randomiser is the tool page');
  assert.match(html, /class="sh-nav-link sh-nav-tool" href="design-chat\.html">AI Chat</, 'and AI Chat is the design chat');
  /* Read straight out of the responsive block rather than through ruleBody: that helper stops at the media
   * query's first inner rule, which is the :root step above this one. */
  assert.match(
    shellCss,
    /@media \(max-width: 760px\) \{[\s\S]*?\.sh-burger\s*\{\s*display:\s*flex/,
    'on a phone the hamburger is shown in the row'
  );
  assert.match(
    shellCss,
    /@media \(max-width: 760px\) \{[\s\S]*?\.sh-menu\s*\{\s*position:\s*absolute/,
    'and the menu hangs under the bar rather than wrapping it'
  );
  assert.match(html, /id="appHead"/, 'the app container has its own header');
  assert.match(html, /src="js\/guide\/app\.js"/, 'and the app itself is one module');
  /* The search field is gone, markup and all - not hidden, and not left wired to a shortcut that would
   * focus nothing. */
  assert.ok(!/sh-search|searchInput|searchHint|searchPanel|sh-kbd|sh-break/.test(html), 'the search field left with its markup');
  /* chrome.js is allowed to say in a comment that the field once existed; what may not survive is the
   * wiring: the module, the field lookup, and the Ctrl/Cmd-K shortcut that focused it. */
  assert.ok(!/wireSearch|searchInput|searchPanel/.test(chrome), 'and its wiring left with it');
  assert.ok(!/ctrlKey \|\| event\.metaKey/.test(chrome), 'and so did the shortcut that focused it');
  assert.ok(!/wireSearch/.test(app), 'and the app no longer wires it');

  /* The header's one action is Admin, and as of 1.2.0 it is the library's secondary control: a
   * translucent fill, the library's default text colour, and no icon. */
  assert.match(html, /class="sh-btn sh-btn-secondary sh-btn-admin" href="admin\.html"/, 'Admin is the secondary action');
  assert.ok(!/admin-logo\.svg/.test(html), 'and it carries no icon');
  const shell = await readFile(path.join(PUBLIC_DIR, 'css', 'shell.css'), 'utf8');
  const tokens = await readFile(path.join(PUBLIC_DIR, 'css', 'tokens.css'), 'utf8');
  assert.match(shell, /--sh-primary:\s*var\(--ue-accent\)/, 'the accent is the palette\'s');
  assert.match(shell, /--sh-ink-on-primary:\s*var\(--ue-on-accent\)/, 'and its label is the palette\'s dark ink');
  assert.match(shell, /--sh-header-bg:\s*var\(--sh-material\)/, 'the header wears the chrome\'s one material');
  /* And that material is the library's own, declared once and taken through the chain rather than copied: the
   * header's tint and the sticky bar's are the same value, because where they met over a bright card the 5%
   * step between them drew a line across the page. Nothing here is a new colour - it is the library's
   * --color-material-100, which the library publishes with its own blur beside it. */
  assert.match(shell, /--sh-material:\s*var\(--ue-material\)/, 'the shell takes the material from the palette');
  assert.match(tokens, /--ue-material:\s*#101014D9\b/i, 'and the palette holds the library\'s 85% canvas');
  const library = await readFile(path.join(HERE, '..', 'support', 'library.html'), 'utf8');
  assert.match(library, /--color-material-100:\s*#101014d9/i, 'which is the library\'s own material step');
  /* 1.2.2: one blur, shared by the fixed header and the sticky app bar. Two copies of an effect are two
   * effects waiting to drift apart. */
  assert.match(shell, /--sh-blur:\s*blur\(12px\)/, 'the frame has one frosted depth');
  assert.match(shell, /backdrop-filter:\s*var\(--sh-blur\)/, 'the header frosts like the app bar');
  assert.match(shell, /position:\s*fixed/, 'the header is fixed');
  /* The header's own height is a minimum, and the page offset is a separate variable that chrome.js
   * publishes the measured height into. They are deliberately not the same property: a header sized
   * from the variable that holds its own measurement pins that measurement. */
  assert.match(shell, /--sh-header-base:\s*72px/, 'and 72px tall');
  /* The progress ramp runs between the palette's blue and indigo steps as of 1.2.1, replacing Forge's own
   * cyan-to-yellow: two published families, aliased, so the shell still declares no colour of its own. */
  assert.match(shell, /--sh-progress-from:\s*var\(--ue-palette-blue-400\)/, 'the ramp starts on the palette\'s blue');
  assert.match(shell, /--sh-progress-to:\s*var\(--ue-palette-indigo-400\)/, 'and ends on its indigo');
  assert.match(tokens, /--ue-palette-blue-400:\s*#33BFFF/, 'both of which the palette declares');
  assert.match(tokens, /--ue-palette-indigo-400:\s*#868AFD/, 'at the weight the library publishes them at');
  /* The mark's hover. 1.2.1 gave it a translucent wash; 1.2.2 took the box away and made the mark change
   * its own shade, because a wash on a 44px square reads as a grey button appearing under the pointer.
   * So the hover must paint nothing of its own at all, and it must not draw an edge in any state. */
  const logo = ruleBody(shell, '.sh-logo');
  assert.match(logo, /border:\s*0/, 'the mark has no border to begin with');
  const logoHover = ruleBody(shell, '.sh-logo:hover img');
  assert.match(logoHover, /opacity:\s*0\.8/, 'the mark answers the pointer by changing its own shade');
  assert.ok(!/background/.test(logoHover), 'and not by painting a box behind itself');
  assert.ok(
    !/--sh-logo-hover/.test(shell),
    'the wash token went with it, so nothing can quietly reinstate the box'
  );
  assert.ok(!/\.sh-logo:hover[^{]*\{[^}]*border/.test(shell), 'never by drawing an outline');
  /* 1.2.1 split the control heights: the header's controls are 32px, the body's 40px. */
  assert.match(ruleBody(shell, '.sh-btn'), /height:\s*32px/, 'a navigation CTA is 32px');
  const guideCss = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  assert.match(ruleBody(guideCss, '.g-btn'), /min-height:\s*40px/, 'and a body CTA is 40px');
  /* 1.2.2: the published container radius for boxes, the library's control radius for controls. Applied
   * to the tokens, because that is the only place a radius is decided - and to the selected states, which
   * must wear a 1px edge like every other box rather than growing a heavier one. */
  assert.match(tokens, /--fn-radius-card:\s*16px/, 'a box takes the published 16px container radius');
  assert.match(tokens, /--fn-radius-button:\s*8px/, 'a control keeps the library\'s 8px');
  assert.match(
    ruleBody(guideCss, '.g-choice.is-selected'),
    /border-width:\s*1px/,
    'a chosen card wears a 1px edge, not a 2px one'
  );
  assert.match(ruleBody(guideCss, '.g-brandtile.is-chosen'), /border-width:\s*1px/, 'and so does a chosen brand');
  assert.match(
    ruleBody(guideCss, '.g-tracker-item.is-current .g-tracker-link'),
    /border-width:\s*1px/,
    'and so does the current tracker row'
  );
  assert.ok(
    !/border-width:\s*2px/.test(guideCss.replace(/\/\*[\s\S]*?\*\//g, '')),
    'no selected box grew back to 2px'
  );
  /* The sticky app header is borderless and translucent as of 1.2.0: no rules above or below. */
  const appHead = ruleBody(shell, '.sh-app-head');
  assert.match(appHead, /border:\s*0/, 'the app container\'s sticky header carries no border');
  assert.ok(!/\d+px solid/.test(appHead), 'and no rule above or below it in its place');
  /* Its material is conditional now. The owner asked for the bar to be transparent over the top of the page, so
   * the artwork and the page's glow run to the top of the window uninterrupted, and to take the canvas material
   * only once the page has scrolled under it. Both halves are asserted - the resting rule and the state that
   * switches it - because a bar that never takes its material is as wrong as one that never lets the page show
   * through. The site header above it is the opposite case and stays tinted at all times. */
  assert.match(appHead, /background:\s*transparent/, 'and is transparent over the top of the page');
  assert.match(
    ruleBody(shell, '.sh-app-head.is-scrolled'),
    /background:\s*var\(--sh-material\)/,
    'and is painted with the canvas material once the page has scrolled, so content reads through it'
  );

  /* The page's background, which the owner asked for in two parts. First the flat canvas, and this one is a bug
   * fix rather than a preference. The background was a ramp with the light at the top and the canvas a screen
   * down, and the owner saw a hard line cut across the page while scrolling. The reason is that a background
   * propagated from the body to the canvas is tiled at the size of the viewport: the ramp restarted every
   * screen, ending on the canvas and beginning on the light, which is a 16-level step once per 900px of
   * document. It was measured off the page's own pixels. A ramp here can only ever be seamless if its two ends
   * match, and a page lit at the top and dark below cannot manage that - so no ramp, and the light belongs to
   * the glow below, which fades to transparent and has no edge to show. */
  assert.match(
    ruleBody(shell, 'body.g-app'),
    /background:\s*var\(--sh-body-1\)/,
    'the page is one flat canvas'
  );
  assert.ok(
    !/linear-gradient/.test(ruleBody(shell, 'body.g-app')),
    'with no ramp on it: a body background is tiled per viewport, so a ramp here restarts every screen'
  );
  assert.ok(!/--sh-body-2|--sh-body-3/.test(shell), 'and the ramp stops are gone with it');

  /* Then the glow. It was fixed to the window; the owner read that as strange - "a nice effect for the header or
   * the hero, weird when scrolling" - because a light that keeps station while the page slides under it reads as
   * a repeat. It is painted on the document now: one screen tall, the page's own width, at the top of the page.
   * A light that never appears is as wrong as one that follows the reader, so the breathing is still asserted. */
  const glow = ruleBody(shell, 'body.g-app::before');
  assert.match(glow, /position:\s*absolute/, 'the glow is painted on the document, not fixed to the window');
  assert.ok(!/position:\s*fixed/.test(glow), 'so it scrolls away with the page instead of keeping station');
  assert.match(glow, /inset:\s*0/, 'spans the page and no wider, so it cannot overflow sideways');
  /* The light is spent inside its box. The premise here used to be that the box is the page itself. What changed is what makes it
   * that tall: the box is one window tall, because html and body are height: 100% and the page scrolls inside them, and a gradient taller than that box is clipped at its bottom edge - a line across the page at the foot of the window. When the box was 140dvh it WAS the
   * page on a short screen - the owner photographed the wizard scrolling through empty space below its own
   * footer - so the size is asserted on the gradient and the stretch of the document is asserted gone. */
  assert.match(
    glow,
    /background-size:\s*100%\s*100%/,
    'fitted to its box, which is one window tall, so nothing is clipped at the box bottom edge'
  );
  assert.ok(
    !/height:\s*140dvh/.test(glow),
    'and the box no longer sizes the document, which is what made a short page scroll through blank space'
  );
  assert.match(
    shell,
    /body\.g-app\s*\{[\s\S]*?min-height:\s*100dvh/,
    'the body is a column floored at one window, so the footer holds the bottom of a short page'
  );
  assert.match(shell, /\.sh-main\s*\{[^}]*flex:\s*1/, 'and the content takes the slack above the footer');
  assert.match(glow, /animation:\s*sh-glow-breathe/, 'and it still breathes, which is the part that reads as alive');
  assert.ok(
    !/sh-glow-turn/.test(shell),
    'the slow turn is gone: it existed to drift a light that stays put, and a light that scrolls has nothing to drift across'
  );

  /* The footer is the utility bar, and only that: the status, and the two ways out. Dev mode moved
   * here from the header in 1.2.0. */
  const footerAt = html.indexOf('<footer class="sh-footer">');
  assert.ok(footerAt > -1, 'there is a utility footer');
  assert.ok(html.indexOf('id="devModeButton"') > footerAt, 'and Dev mode lives inside it now');
  assert.match(html, /class="sh-footer-link sh-footer-admin" href="admin\.html">Go to admin page</, 'with the admin link beside it');
  /* Nothing of the old footer content is left: no second navigation, and no guide credits. */
  assert.ok(!/class="sh-nav"/.test(html.slice(footerAt)), 'the footer carries no navigation of its own');

  /* The header height is measured, not assumed: the page offsets itself by it and the app's sticky bar
   * positions itself from it. */
  assert.match(chrome, /ResizeObserver/, 'the header height is measured');
  assert.match(app, /measureHeader/, 'and published for the layout to use');
  assert.ok(!/wirePriorityNav|wireHeroVideo/.test(chrome + app), 'the priority+ nav and hero video are gone with the hero');
});

test('every wizard screen carries a visible way back, and home does not', async () => {
  const dir = path.join(GUIDE_DIR, 'screens');
  const screens = await readdir(dir);
  const withBack = [];
  for (const file of screens.filter((f) => f.endsWith('.js'))) {
    /* A step's way back is either the shared previousStep() affordance or a button that calls
     * actions.back() - the stub screens walk back with go({screen:'home'}) instead, which is still a
     * way back. What matters is that the screen builds one.
     *
     * The check reads the screen's own module *and the guide modules it imports*, because the summary
     * has two layouts now and they share one Back row in render/summary-parts.js. Following the real
     * imports keeps the question the test was always asking - does this screen have a way back? - as
     * opposed to where in the module tree the string happens to be written. It is also stricter than
     * reading one file: a screen that imports its Back row from shared furniture still has to reach a
     * module that actually builds one. */
    const sources = await moduleSources(path.join(dir, file));
    const combined = [...sources.values()].join('\n');
    /* The check has to know the shared label as well as the old literal. Every step's Back is written
     * `label: UI.back` now, so a screen whose way back reads that constant and calls go({screen:'home'})
     * rather than actions.back() - which is exactly what the placeholder does - was reported as having no
     * Back control at all. It matched only because its label used to be the literal "Back to the three
     * modes". */
    if (/actions\.back\(\)/.test(combined) || /label:\s*(UI\.back|'(←\s*)?Back)/.test(combined)) withBack.push(file.replace('.js', ''));
  }
  for (const screen of ['category', 'gametype', 'question', 'brand', 'restriction', 'summary', 'experience', 'walkthrough', 'placeholder']) {
    assert.ok(withBack.includes(screen), `the ${screen} screen has no Back control`);
  }
  assert.ok(!withBack.includes('home'), 'home has no Back control, because there is nothing before it');
});

test('every brand hero the data names is on disk, with the exact case it is spelled with', async () => {
  /* A Windows filesystem is case-insensitive and the deployment is not, so a file named TMNT_hero.jpg
   * resolves in development and 404s in the container. The check is on the real directory entry. */
  const dataPath = path.join(PUBLIC_DIR, 'data', 'uefn_device_logic.json');
  const data = JSON.parse(await readFile(dataPath, 'utf8'));
  const dir = path.join(PUBLIC_DIR, 'images', 'brands');
  const entries = await readdir(dir).catch(() => []);
  const missing = [];
  for (const brand of data.brand_templates) {
    const rel = brand.images && brand.images.hero;
    if (!rel) continue;
    const name = path.basename(rel);
    if (!entries.includes(name)) missing.push(`${brand.id}: ${name}`);
  }
  assert.deepEqual(missing, [], `brand art is named differently on disk:\n  ${missing.join('\n  ')}`);
});

test('every brand logo the data names is on disk, and is the file the page asks for', async () => {
  /* The hero check above could not see the logo's fault, and could not have: the page built the logo's
   * path from the id convention and never read `images.logo` at all. Every brand could name a file that
   * really existed and the page would still request `<id>_logo.png` and show a monogram - which is what
   * the brand tiles did. So this asks both questions at once: is the declared file on disk, and does
   * brandAssets() hand back the path the data declares? */
  const dir = path.join(PUBLIC_DIR, 'images', 'brands');
  const entries = await readdir(dir).catch(() => []);
  const problems = [];
  for (const brand of data.brands) {
    const declared = brand.images && brand.images.logo;
    if (!declared) {
      problems.push(`${brand.id}: declares no images.logo`);
      continue;
    }
    if (!entries.includes(path.basename(declared))) problems.push(`${brand.id}: ${declared} is not on disk`);
    const built = brandAssets(data, brand).logo;
    if (built !== declared) problems.push(`${brand.id}: the page asks for ${built}, the data names ${declared}`);
  }
  assert.deepEqual(problems, [], `brand logos do not line up:\n  ${problems.join('\n  ')}`);
});

test('every way back in the wizard says Back, and only Back', async () => {
  /* Three names for one control: the walkthrough's later steps said "Previous", the placeholder screen
   * said "Back to the three modes", and the others said "Back". A reader comparing two screens could not
   * tell whether the two did the same thing, and the labels had already drifted apart once. One name,
   * taken from content.js, on every screen that has a step behind it. */
  for (const name of ['brand', 'restriction', 'walkthrough', 'placeholder']) {
    const source = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'screens', `${name}.js`), 'utf8');
    assert.match(source, /label:\s*UI\.back/, `${name}.js takes its way back from UI.back`);
    assert.ok(
      !/label:\s*'(Let's go back|Previous|Back to the)/i.test(source),
      `${name}.js has a second name for going back`
    );
  }
  const content = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'content.js'), 'utf8');
  assert.ok(!/letsGoBack/.test(content), 'the old "Let\'s go back" label is gone');
  assert.ok(!/previous:\s*'Previous'/.test(content), 'the old "Previous" label is gone');
});

test("a brand tile wears the wizard's own marker as a badge, and only when it is chosen", async () => {
  /* The marker is the pill the cards two screens earlier wear (`.g-choice-marker`), drawn as a badge in the
   * tile's corner and unfolded over the tile on hover or focus. What matters is that it is *positioned*: in
   * the flow it stood every tile a badge taller than the things in it, and because the rows are equalised,
   * choosing a brand grew the whole strip at once - the reader measured 315px of strip becoming 353px when
   * the chosen brand's label ran to two lines. Out of the flow it costs the row nothing in any state. */
  const source = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'screens', 'brand.js'), 'utf8');
  assert.match(
    source,
    /class: 'g-brandtile-marker g-choice-marker' \},\s*icon\('check', 12\),\s*h\('span', \{ class: 'g-brandtile-marker-words' \}, 'Selected'\)/,
    "the chosen tile renders the wizard's own pill, with its words still inside it"
  );
  assert.match(source, /state\.brandKey === brand\.id\s*\n?\s*\?\s*h\(/, 'and only the chosen tile renders it');
  assert.ok(!/is-hidden/.test(source), 'no tile holds a line open for a marker that is not there');

  /* Clicking a tile has to choose it, or the marker is unreachable: `chooseBrand` sets the key and leaves
   * for the gate in the same statement. */
  const app = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'app.js'), 'utf8');
  assert.match(
    app,
    /previewBrand\(brandId\) \{\s*state\.previewBrandKey = brandId;\s*state\.brandKey = brandId;/,
    'clicking a tile chooses the brand as well as showing its detail'
  );

  const css = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  assert.match(ruleBody(css, '.g-brandstrip'), /grid-auto-rows:\s*1fr/, 'every row of the strip is the same height');
  assert.match(ruleBody(css, '.g-brandtile'), /flex:\s*1 1 auto/, 'a tile fills its grid cell, not its own content');
  assert.match(ruleBody(css, '.g-brandtile'), /position:\s*relative/, 'the tile is what the badge is placed against');

  const marker = ruleBody(css, '.g-brandtile-marker');
  assert.match(marker, /position:\s*absolute/, 'the badge is out of the flow, so it cannot change the height');
  assert.match(marker, /top:\s*var\(--fn-space-2\)/, 'it sits in the tile\'s top corner');
  assert.match(marker, /right:\s*var\(--fn-space-2\)/, 'and its own width never pushes the tile wider');
  assert.ok(!/margin-top:\s*auto/.test(marker), 'nothing pins it into the tile\'s height any more');
  assert.match(ruleBody(css, '.g-brandtile-marker-words'), /max-width:\s*0/, 'its words are folded away at rest');
  assert.match(
    css,
    /\.g-brandtile:hover \.g-brandtile-marker-words\s*\{ max-width:\s*12ch/,
    'and unfold over the tile when it is hovered - scoped to real pointers, so a tap cannot leave it stuck open'
  );
  assert.match(
    css,
    /\.g-brandtile:focus-visible \.g-brandtile-marker-words\s*\{ max-width:\s*12ch/,
    'or focused, so a keyboard sees the same thing'
  );
  assert.match(
    css,
    /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.g-brandtile-marker-words \{ transition:\s*none/,
    'reduced motion gets the unfold without the growth'
  );
  assert.match(
    css,
    /@media print \{[\s\S]*?\.g-brandtile-marker \{ position:\s*static/,
    'and paper has no hover, so the badge prints open rather than as a tick with no words'
  );

  /* The chosen tile wears what the chosen card wears: the accent edge, the selected fill, the marker. */
  assert.match(ruleBody(css, '.g-brandtile.is-chosen'), /border-color:\s*var\(--fn-action\)/, 'the chosen tile takes the accent edge');
  assert.match(ruleBody(css, '.g-brandtile.is-chosen'), /background:\s*var\(--fn-selected\)/, 'and the selected fill');
  assert.match(
    ruleBody(css, '.g-brandtile.is-previewing'),
    /border-color:\s*var\(--fn-border-strong\)/,
    'the preview edge is a browsing cue, not the selection'
  );
  assert.match(
    ruleBody(css, '.g-brandtile-label'),
    /font-size:\s*var\(--fn-nav-size\)/,
    'the tile label is set at the navigation size rather than the body size'
  );
});

test('the brand strip is alphabetical, with the platform default first', () => {
  /* The reader arrives with a brand already in mind and hunts for it by name, so the strip is alphabetical.
   * The data file's order is the order the brands were researched in, which said nothing on screen; the one
   * override is the data file's own default, because "Original (No Brand Template)" is the template for
   * wanting no brand rather than one of the seven to hunt for. */
  const ordered = brandsForGameType(data, 'combat_elimination_deathmatch');
  assert.equal(ordered.length, data.brands.length, 'every brand is still on the screen');
  assert.equal(ordered[0].id, data.defaultBrandId, 'the no-brand template stays first');
  const labels = ordered.slice(1).map((brand) => brand.label);
  assert.deepEqual(
    labels,
    [...labels].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })),
    `the rest is alphabetical: ${labels.join(' | ')}`
  );
  assert.notEqual(labels[0], data.brands[0].label, 'and the strip is not simply the data file in its own order');
  assert.ok(
    ordered.every((brand) => typeof brand.suitsChosenType === 'boolean'),
    'the per-type fit is still computed for every brand'
  );
});

test('the honesty counts do not wear the colour of selection', async () => {
  /* Blue is what the wizard spends on actions and on the selected card. "4 researched", "Researched" and
   * "Essentials only" all used that fill, on the same card, beside the "✓ Selected" pill - so two identical
   * blue pills competed over which of them the reader had chosen, when one of them is only provenance. They
   * now sit at the weight of the drafts they are counted against, and the word carries the difference,
   * which is what the honesty badges have always done. */
  const category = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'screens', 'category.js'), 'utf8');
  const gametype = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'screens', 'gametype.js'), 'utf8');
  /* The category tiles carry no chips now (the owner asked for picture and name only): the counts are the tile's
   * tooltip and accessible text, written as plain counts. */
  assert.match(category, /counts\.push\(`\$\{cat\.researched\} researched`\)/, 'the researched count is a count');
  assert.match(category, /counts\.push\(`\$\{cat\.drafts\} drafts`\)/, 'and so is the drafts count beside it');
  /* The game type tiles carry no chips now either: "Essentials only" is a small grey note on the basics tile. */
  assert.match(gametype, /const BASICS_NOTE = 'Essentials only';/, 'the basics entry still says it is thinner');
  assert.ok(!/tone: 'accent'/.test(category), 'nothing on the category screen claims the accent');
  assert.ok(!/tone: 'accent'/.test(gametype), 'nor on the game-type screen');
});

test('the gate collapses its panels and indexes them from a rail that cannot navigate', async () => {
  /* The gate is the longest read in the wizard, so it collapses. The rail is what makes that safe: a
   * closed panel must never be a place a jump can land, which is why the rail opens its target first.
   *
   * And the rail must scroll rather than link. This app routes on the hash, and router.js answers a hash it
   * does not recognise by going home, so `href="#some-section"` would eject the reader from the wizard -
   * the failure mode that makes the sidebar a trap rather than a convenience. */
  const source = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'screens', 'restriction.js'), 'utf8');
  assert.match(source, /collapsible:\s*true/, 'the gate asks for collapsible panels');
  assert.match(source, /open:\s*index === 0/, 'the first panel is the one that starts open');
  assert.match(source, /scrollIntoView\(/, 'the rail scrolls to its panel');
  assert.match(source, /node\.open = true/, 'the rail opens the panel before scrolling to it');
  assert.ok(!/href:\s*'?#/.test(source), 'no rail entry uses a hash href, which the router would read as a route');
  assert.match(source, /disconnect\(\)/, 'the previous rail observer is disconnected, so a visit leaves nothing behind');

  const ui = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'render', 'ui.js'), 'utf8');
  assert.match(ui, /'details'/, 'a collapsible panel is a native details element');
  assert.match(ui, /'summary'/, 'with a summary as its control');

  const css = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  assert.match(
    css,
    /\.g-disclosure\[open\] > \.g-disclosure-head::before\s*\{[^}]*rotate\(90deg\)/,
    'the chevron turns to point down when the panel opens'
  );
  assert.match(ruleBody(css, '.g-gaterail'), /position:\s*sticky/, 'the rail stays with the reader');
  assert.match(ruleBody(css, '.g-disclosure'), /scroll-margin-top/, 'a jumped-to panel stops below the sticky bars');
  assert.match(
    css,
    /@media \(max-width: 900px\)\s*\{[^@]*\.g-gaterail\s*\{\s*display:\s*none/,
    'the rail is hidden below the width where two columns fit'
  );
  assert.match(css, /\.g-disclosure-body\s*\{\s*display:\s*block/, 'print shows a panel that was closed on screen');
});

test('a rule whose lead-in is half a sentence is not broken across two lines', async () => {
  /* 23 of the 121 rules are written as a clause plus the rest of the sentence, and promotion to its own
   * line would start the next line with the comma that joins the two halves. The comma right after the
   * bold is the signal, and the screen marks those rules so the stylesheet can leave them in the line. */
  const source = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'screens', 'restriction.js'), 'utf8');
  assert.match(source, /startsWith\(','\)/, 'the screen reads what follows the lead-in');
  assert.match(source, /is-runon/, 'and marks the rule whose sentence runs on');
  const css = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  assert.match(
    ruleBody(css, '.g-rules li.is-runon > b:first-child'),
    /display:\s*inline/,
    'a run-on lead-in stays inside its sentence'
  );
  assert.match(ruleBody(css, '.g-rules li > b:first-child'), /display:\s*block/, 'every other lead-in gets its own line');
});

test('a citation names the page it points at, and every link that leaves the app says so', async () => {
  /* The panel used to print the address. An address is a thing the reader has to decode before they can
   * decide whether to follow it, and the page's own title is the answer to "what is this, and do I trust
   * it?" — so the data carries the title, and every link that opens a new tab carries the standard mark
   * for that (a box with an arrow leaving it) instead of leaving the reader to discover it. */
  const json = JSON.parse(await readFile(path.join(PUBLIC_DIR, 'data', 'uefn_device_logic.json'), 'utf8'));
  let citations = 0;
  for (const brand of json.brand_templates) {
    const confirmation = brand.restriction_confirmation;
    const sources = confirmation.sources;
    assert.ok(Array.isArray(sources) && sources.length >= 2, `${brand.id} cites the pages its rules came from`);
    assert.equal(confirmation.source_urls, undefined, `${brand.id} no longer carries a bare list of addresses`);
    for (const source of sources) {
      assert.match(source.url, /^https:\/\//, `${brand.id}: "${source.label}" has a real address`);
      assert.ok(
        source.label && !/^https?:\/\//.test(source.label),
        `${brand.id}: "${source.label}" is the page's title, not its address`
      );
      assert.ok(
        !/Fortnite Documentation \| Epic Developer Community/.test(source.label),
        `${brand.id}: the citation site's own boilerplate is stripped from "${source.label}"`
      );
      citations += 1;
    }
  }
  assert.ok(citations >= 12, `the brands cite ${citations} pages between them`);

  const dom = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'dom.js'), 'utf8');
  assert.match(dom, /external:\s*\[/, 'the box-with-an-arrow mark is in the icon set');

  const ui = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'render', 'ui.js'), 'utf8');
  assert.match(ui, /export function externalLink/, 'one shared builder draws an outbound link');
  assert.match(ui, /target: '_blank'/, 'and it is where the new tab is opened');

  const screen = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'screens', 'restriction.js'), 'utf8');
  assert.match(screen, /externalLink\(source\.url, source\.label\)/, 'the panel links the title it fetched');
  assert.ok(!/href: url/.test(screen), 'and never prints the address as the words of the link');

  for (const name of ['restriction.js', 'brand.js']) {
    const src = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'screens', name), 'utf8');
    assert.ok(
      !/target: '_blank'/.test(src),
      `${name} uses externalLink rather than hand-rolling the new-tab attributes`
    );
  }
});

test("the research note names the page whose address it quotes", async () => {
  /* The note says one of Epic's pages is stale and quotes its address as the evidence. An address is not a
   * name: the data carries that page's title beside it, and the screen composes the sentence around a link,
   * so the reader is told what the page is before deciding whether the claim holds. */
  const json = JSON.parse(await readFile(path.join(PUBLIC_DIR, 'data', 'uefn_device_logic.json'), 'utf8'));
  const note = json.meta.brand_rules_research_note;
  const named = [...note.matchAll(/https?:\/\/\S+/g)].map((m) => m[0].replace(/[.,;]$/, ''));
  assert.ok(named.length >= 1, 'the note quotes at least one address');
  const links = json.meta.brand_rules_research_note_links || [];
  for (const url of named) {
    const link = links.find((l) => l.url === url);
    assert.ok(link, `${url} is named in the note, so it needs a label beside it in the data`);
    assert.ok(
      link.label && !/^https?:\/\//.test(link.label),
      `"${link.label}" is the page's title, not its address`
    );
  }

  const screen = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'screens', 'restriction.js'), 'utf8');
  assert.match(
    screen,
    /noteWithLinks\(data\.brandRulesNote, data\.brandRulesNoteLinks\)/,
    'the note is composed with the pages it names'
  );
  assert.ok(!/richText\(data\.brandRulesNote\)/.test(screen), 'and not printed as one flat string');
});

test('every control that holds a sentence wraps it', async () => {
  /* The UA stylesheet sets a form control's own white-space, so a button holding a sentence runs out of its
   * box unless it is told otherwise. The rail entry is a button, and it was missing from this list: its
   * titles ran over the panels beside it and its hover fill stopped short of its own text, which is how the
   * rail came to look like a fixed-width column with text spilling out of it. */
  const css = (await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = css.match(/([^{}]+)\{\s*white-space:\s*normal;\s*\}/);
  assert.ok(rule, 'the rule that makes a control wrap its own copy is still there');
  const selectors = rule[1].split(',').map((s) => s.trim());
  for (const name of [
    '.g-choice',
    '.g-option',
    '.g-brandtile',
    '.g-btn',
    '.g-gaterail-link',
    '.g-linkbtn',
    '.g-tracker-link',
    '.g-settings-summary'
  ]) {
    assert.ok(selectors.includes(name), `${name} holds a sentence, so it wraps it`);
  }
});

test('a text box gives its first line air, which a single-line field gets from the browser instead', async () => {
  /* The owner's report, on the answers in the design document: "the text boxes have no padding-top, i don't
   * think that looks very nice". Both of those boxes are textarea.g-input, and the shared field rule pads the
   * sides only - which is right for an <input>, since the browser centres its single line inside the box. A
   * <textarea> centres nothing, so with `padding: 0` the answer sat flush against the top edge with all of
   * the box's height empty below it. The text box therefore carries padding of its own, from the scale. */
  const css = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  const base = css.match(/^\.g-input\s*\{([^}]*)\}/m);
  assert.ok(base, 'the field rule is still there');
  assert.match(base[1], /padding:\s*0\s+var\(--fn-space-\d\)/, 'a single-line field pads its sides only');

  const box = css.match(/^textarea\.g-input\s*\{([^}]*)\}/m);
  assert.ok(box, 'the text box still has a rule of its own');
  const padding = box[1].match(/padding:\s*var\(--fn-space-(\d)\)\s+var\(--fn-space-(\d)\)/);
  assert.ok(padding, 'the text box pads above and below as well as at the sides');
  const [vertical, horizontal] = [Number(padding[1]), Number(padding[2])];
  assert.ok(vertical > 0, 'and the padding above the first line is not nothing');
  assert.ok(vertical <= horizontal, 'it is no more than the sides, since the line box adds its leading on top');
});

test('the line of counts is held away from the saved games under it', async () => {
  /* The owner, on the home screen: "the stats g-meta-line are squashed against the box and looks very bad,
   * makes you think the stats are related to the saved games, when they aren't". The shared rule gives a meta
   * line air above and none below, which is right everywhere it is a hint inside a panel and wrong here,
   * where the counts sit between the choices and the games panel. */
  const css = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  const shared = css.match(/^\.g-meta-line\s*\{([^}]*)\}/m);
  assert.ok(shared, 'the shared meta line rule is still there');
  const above = shared[1].match(/margin:\s*var\(--fn-space-(\d)\)\s+0\s+0/);
  assert.ok(above, 'it keeps the air above it and none below, which is what a hint inside a panel wants');

  const home = css.match(/^\[data-screen='home'\]\s*\.g-meta-line\s*\{([^}]*)\}/m);
  assert.ok(home, 'the home screen spaces its own counts line');
  const below = home[1].match(/margin-bottom:\s*var\(--fn-space-(\d)\)/);
  assert.ok(below, 'and gives it a margin below as well');
  assert.ok(Number(below[1]) >= Number(above[1]), `the gap below (${below[1]}) is not smaller than the one above (${above[1]})`);
});

test('the caution is drawn as a caution, and the small print as a box of its own', async () => {
  /* Three things a reader has to be able to tell apart at a glance on the gate: the sections, the rules a
   * licence adds on top of them, and the citations. The caution was drawn as a dashed line - which reads as
   * a placeholder - and the citations as nothing at all, so the panel that says where the rules come from
   * looked like the tail of the panel above it. */
  const css = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  const note = ruleBody(css, '.g-legalnote');
  assert.match(note, /background:\s*var\(--fn-warning-surface\)/, 'the standing-rules note is filled with the warning tint');
  assert.match(note, /border-left:\s*4px solid var\(--fn-warning\)/, 'and carries the warning down its edge');
  assert.ok(!/dashed/.test(note), 'the dashed placeholder edge is gone');
  assert.match(note, /color:\s*var\(--fn-text\)/, 'the words on the warning keep full contrast: it is the thing to read');

  const source = ruleBody(css, '.g-panel-source');
  assert.match(source, /background:\s*var\(--fn-canvas-inset\)/, 'the citations panel is an inset well');
  assert.match(source, /border-style:\s*solid/, 'with an edge of its own, not a dashed hint of one');

  const tokens = await readFile(path.join(PUBLIC_DIR, 'css', 'tokens.css'), 'utf8');
  assert.match(tokens, /--fn-warning:\s*var\(--ue-warning\)/, "the warning is the palette's own hue, not a new one");
  assert.match(
    tokens,
    /--fn-warning-surface:\s*color-mix\(in srgb, var\(--ue-warning\) 10%, var\(--fn-canvas\)\)/,
    'and its fill is a 10% tint of it over the canvas, so the text on it stays readable'
  );
});

test('the rail is the left column, and the small print is headed like everything else', async () => {
  /* Two things a reader meets before they read a word of the rules: which side the navigation is on, and
   * whether the fourth panel is a panel. The rail takes the narrow first column, as this app's other
   * two-column block does — navigation is the beginning of a document, not its end. And the citations
   * panel is headed by a real title, so its summary line is the same height as the three above it and the
   * chevron has something to line up with; the panel says "small print" with its material instead. */
  const source = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'screens', 'restriction.js'), 'utf8');
  assert.ok(
    source.indexOf('      rail,') < source.indexOf("class: 'g-gate-main'"),
    'the rail comes first in the markup, which is the order Tab and a screen reader follow'
  );
  assert.match(source, /title: 'Where this comes from'/, 'the citations panel is headed by a title');
  assert.ok(!/eyebrowText/.test(source), 'no panel in the gate is headed by an eyebrow any more');

  const css = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  const cols = ruleBody(css, '.g-gatecols');
  assert.match(cols, /grid-template-columns:\s*minmax\(0, 190px\)\s+minmax\(0, var\(--fn-measure\)\)/, 'the rail is the narrow first column');
  assert.ok(!/space-between/.test(cols), 'the two columns sit together, with the leftover width after them');

  const smallPrint = ruleBody(css, '.g-panel-source');
  assert.match(smallPrint, /background:\s*var\(--fn-canvas-inset\)/, 'the citations panel is an inset well of its own');
});

test('every asset the page promises is on disk', async () => {
  const html = await readFile(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  const referenced = [...html.matchAll(/(?:src|href|poster)="(assets\/[^"]+)"/g)].map((m) => m[1]);
  /* v2 removes the hero, so the shell references its two marks and the favicon rather than a poster, a
   * video and a logo. What is asserted is that nothing it references is missing. */
  assert.ok(referenced.length >= 2, 'the page references its own assets');
  for (const rel of new Set(referenced)) {
    const full = path.join(PUBLIC_DIR, rel);
    const info = await stat(full).catch(() => null);
    assert.ok(info && info.size > 0, `${rel} is missing or empty`);
  }
});



test('the focus ring is the library convention, in the palette\'s second hue', async () => {
  const guide = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  const tokens = await readFile(path.join(PUBLIC_DIR, 'css', 'tokens.css'), 'utf8');
  const shell = await readFile(path.join(PUBLIC_DIR, 'css', 'shell.css'), 'utf8');
  const library = await readFile(path.join(HERE, '..', 'support', 'library.html'), 'utf8');

  /* The owner, on a focused dropdown: "the outline ... is very thick and overbearing ... this value needs to
   * apply across the whole project", and then, having checked the ring on all three library properties: "let's
   * keep 2px but let's try making it our secondary color (purple) ... maybe we use a darker shade than 400
   * even".
   *
   * The thickness is not a preference of ours - the library states it, and the app had drifted to 3px of the
   * accent, which is a ring in the colour of the button it is drawn around. */
  const ring = ruleBody(guide, '.g-app :focus-visible');
  assert.match(ring, /outline:\s*2px solid var\(--fn-focus\)/, 'the workspace ring is 2px, in the focus colour');
  assert.match(ring, /outline-offset:\s*2px/, 'and sits 2px clear of the control');
  assert.ok(
    !/border-radius/.test(ring),
    'and leaves each control its own corner, which is the library\'s rule: "the focus radius is the control\'s radius plus the ring\'s offset, so a focus ring never fights the corner it wraps"'
  );
  assert.match(library, /outline:\s*2px solid #fff;/, 'the library states the same 2px');
  assert.match(library, /outline-offset:\s*2px;/, 'at the same 2px offset');
  assert.match(library, /focus radius\s+is the control's radius plus the ring's offset/, 'and that the ring takes the control\'s own corner');

  /* The hue is a published step of the library's indigo scale, and the step is the owner's: 300 is darker than
   * the ramp's 400 - "maybe we use a darker shade than 400 even" - and still clears the 3:1 a focus indicator is
   * held to (3.7:1 on the canvas, where 200 would be 2.0:1 and a ring nobody finds). */
  assert.match(tokens, /--fn-focus:\s*var\(--ue-palette-indigo-300\)/, 'the ring takes the indigo scale');
  assert.match(tokens, /--ue-palette-indigo-300:\s*#6265BA;/, 'at the library\'s published 300');
  assert.match(library, /--color-palette-indigo-300:#6265ba;/, 'which is the library\'s own value');

  /* One treatment, not two: the shell reads the same hue, and no ring anywhere in it is still the accent -
   * which is what the header's own button is filled with. */
  assert.match(shell, /--sh-focus:\s*var\(--ue-palette-indigo-300\)/, 'the shell reads the same hue');
  const shellRings = [...shell.matchAll(/outline:\s*2px solid var\(--sh-(\w+)\)/g)].map((m) => m[1]);
  assert.ok(shellRings.length >= 2, 'the shell draws its rings in more than one place');
  assert.deepEqual([...new Set(shellRings)], ['focus'], `every ring in the shell is the focus ring, not the accent: ${shellRings.join(', ')}`);
});

test('the dropdowns are the app\'s own, and shaped by the widget\'s tokens', async () => {
  const css = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  const tokens = await readFile(path.join(PUBLIC_DIR, 'css', 'tokens.css'), 'utf8');
  const sources = await moduleSources(path.join(GUIDE_DIR, 'screens', 'signoff.js'));
  const component = [...sources.entries()].find(([file]) => file.endsWith(`dropdown.js`));

  /* Nothing hands a choice to the browser's own list any more. That list is where the grey sheet and the
   * system-blue highlight come from - the two things the owner photographed - and no rule can reach inside it. */
  for (const [file, source] of sources) {
    assert.ok(!/['"]select['"]/.test(source), `${path.basename(file)} builds no <select>`);
  }
  assert.ok(component, 'the sign-off reaches the dropdown component');

  /* The field around the list is untouched: the trigger carries .g-input, so it takes the field's fill, edge,
   * radius and height - and its 16px of side padding, which is what holds the chevron off the edge. The system
   * arrow was drawn hard against the border; the owner asked for "at least 4px". */
  assert.match(component[1], /class:\s*'g-input g-dropdown-trigger'/, 'the trigger is the field itself');
  const trigger = ruleBody(css, '.g-dropdown-trigger');
  assert.ok(!/padding/.test(trigger), 'the trigger adds no inset of its own, so the field\'s padding holds the chevron clear');

  /* "the dropdown icon needs to point down when closed and up when open": the widget draws the down chevron and
   * the open state turns it over, which is what the library's own dropdown does with its own icon. */
  assert.match(component[1], /icon\('chevronDown'/, 'the widget draws a downward chevron');
  assert.match(
    css,
    /\.g-dropdown\.is-open \.g-dropdown-chevron\s*\{\s*transform:\s*rotate\(180deg\)/,
    'and turns it over while the list is open, so it points up'
  );

  /* The shape is the library dropdown's, and every measurement of it is the widget's own token rather than a
   * number written into the rule - "I want the dropdown change to be implemented as an actual widget/design
   * token that will be used consistently across the prototype". */
  const sheet = ruleBody(css, '.g-dropdown-sheet');
  assert.match(sheet, /padding:\s*var\(--fn-dropdown-gap\)/, 'the rows are inset from the sheet\'s edge by the gap');
  assert.match(sheet, /border-radius:\s*var\(--fn-dropdown-radius\)/, 'at the widget\'s own corner');
  assert.match(
    sheet,
    /background:\s*var\(--fn-dropdown-fill\)/,
    'in the field\'s own colour, which is what the owner asked for: the two read as one'
  );
  assert.match(sheet, /max-height:/, 'capped, so a long list scrolls instead of running off the screen');
  const item = ruleBody(css, '.g-dropdown-item');
  assert.match(item, /min-height:\s*var\(--fn-dropdown-row-h\)/, 'and every row is the widget\'s own height');
  /* The owner, with the UE site beside ours: "font in our dropdown is clearly bigger, also in UE the dropdown
   * font is not bold". The library publishes --font-weight-regular as 400 and --typography-text-size-md as 1rem,
   * and what carries weight is the value in the field, not the menu. */
  assert.match(item, /font-size:\s*var\(--fn-body-size\)/, 'a row reads at the body size, not at one of its own');
  assert.match(item, /font-weight:\s*400/, 'and in the library\'s regular weight, not a heading\'s');
  assert.match(css, /\.g-dropdown-value\s*\{[^}]*font-weight:\s*600/, 'while the value in the field stays semibold');
  /* A field's own text is a control's, not the label's above it: 13px is not a step in the library's scale.
   * Anchored to a line start, because `.g-input` is also the tail of other selectors. */
  assert.match(
    css,
    /\n\.g-input\s*\{[^}]*font-size:\s*var\(--fn-body-size\)/,
    'the field reads at the library\'s body size'
  );
  assert.match(css, /\n\.g-input\s*\{[^}]*font-weight:\s*400/, 'in regular weight, so the weight in it means value');
  assert.match(
    sheet,
    /top:\s*calc\(100%\s*\+\s*var\(--fn-dropdown-offset\)\)/,
    'and the sheet hangs off the field by the widget\'s own offset'
  );

  assert.match(tokens, /--fn-dropdown-radius:\s*12px/, 'the corner is 12px, read off the library dropdown');
  assert.match(tokens, /--fn-dropdown-gap:\s*2px/, 'the row is inset by 2px, which is what the UE site leaves');
  assert.match(tokens, /--fn-dropdown-offset:\s*-4px/, 'and the sheet sits 4px below the field, its own margin aside');
  /* The field's fill is the library's panel grey at 55%, so the sheet's fill is that grey at that strength over
   * the canvas: the same colour, painted solid, so the page cannot be read through the menu. */
  assert.match(
    tokens,
    /--fn-dropdown-fill:\s*color-mix\(in srgb, var\(--ue-surface-panel\) 55%, var\(--fn-canvas\)\)/,
    'the sheet is the field\'s fill composited over the canvas, in the widget\'s own token'
  );
  assert.match(tokens, /--fn-surface-panel:\s*color-mix\(in srgb, var\(--ue-surface-panel\) 55%, transparent\)/, 'which is the field\'s fill, translucent');
  assert.match(tokens, /--fn-dropdown-row-h:\s*40px/, 'the row is 40px, the height the library calls standard');

  /* The hover is the library's own value rather than a colour of ours: it publishes #ffffff26 as the hover fill
   * "for nav rows and dropdown items", and the app already declares it. The accent is then free to mean chosen,
   * and the tick says it again for anyone who cannot separate the two colours. */
  assert.match(css, /\.g-dropdown-item\.is-active\s*\{\s*background:\s*var\(--fn-dropdown-hover\)/, 'the pointer lightens the row it is over');
  assert.match(tokens, /--fn-dropdown-hover:\s*var\(--ue-fill-subtle\)/, 'with the library\'s own dropdown-item hover');
  assert.match(tokens, /--ue-fill-subtle:\s*#FFFFFF26;/, 'which is #ffffff26, white at 15%');
  assert.match(css, /\.g-dropdown-item\.is-chosen\s*\{\s*color:\s*var\(--fn-action\)/, 'and the chosen row is the accent');
  assert.match(component[1], /icon\('check'/, 'with a tick beside it');
});

test('a step through a list wraps at both ends, and a typed letter lands on the row it names', () => {
  assert.equal(stepped(0, -1, 4), 3, 'up from the first row lands on the last');
  assert.equal(stepped(3, 1, 4), 0, 'down from the last lands on the first');
  assert.equal(stepped(1, 1, 4), 2, 'and in between it is one step');
  assert.equal(stepped(0, 1, 0), -1, 'an empty list has nowhere to land');

  const labels = ['Not given', 'A weekend', 'A few weeks', 'Longer'];
  assert.equal(nextMatch(labels, 'l', 0), 3, 'a letter finds the next row that starts with it');
  assert.equal(nextMatch(labels, 'a', 0), 1, 'and does not care about case');
  assert.equal(nextMatch(labels, 'a', 2), 1, 'wrapping back to the top when there is nothing below');
  assert.equal(nextMatch(labels, 'z', 0), -1, 'and -1 when no row starts with it');
});

/* ------------------------------ helpers ------------------------------ */

/**
 * A module's own source, plus the source of every relative import it reaches inside js/guide.
 *
 * Used by the checks that ask a question about a screen rather than about a file — "does this screen
 * have a way back?" — where the answer may be assembled from shared furniture in the render/ folder.
 * Only paths under js/guide are followed, so the walk stays inside the app.
 */
async function moduleSources(entry, seen = new Map()) {
  if (seen.has(entry)) return seen;
  let source;
  try {
    source = await readFile(entry, 'utf8');
  } catch {
    return seen;
  }
  seen.set(entry, source);
  for (const match of source.matchAll(/from\s+'(\.[^']+)'/g)) {
    const target = path.resolve(path.dirname(entry), match[1]);
    if (target.startsWith(GUIDE_DIR)) await moduleSources(target, seen);
  }
  return seen;
}

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

test('the category screen is compact tiles: picture and name, two rows of three, no subtitle', async () => {
  const category = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'screens', 'category.js'), 'utf8');
  const css = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  assert.doesNotMatch(category, /lead\(/, 'no subtitle under the heading');
  assert.doesNotMatch(category, /badgeChip|description: cat\.description/, 'no chips and no description on the face');
  assert.match(category, /title: about/, 'the description and counts are the tooltip');
  assert.match(category, /'g-sr-only' \}, `\. \$\{about\}`/, 'and are read out after the name');
  assert.match(category, /pageTitle\('What type of game do you want to make\?', \{ className: 'is-oneline' \}\)/);
  assert.match(category, /if \(leaving\) return;[\s\S]*actions\.chooseCategory\(cat\.id\)/, 'one pick moves on');
  assert.match(css, /\.g-cat-grid \{[^}]*repeat\(3,/, 'three across on a laptop');
  assert.match(css, /max-width: 900px\) \{\s*\.g-cat-grid \{ grid-template-columns: repeat\(2,/, 'two on a tablet');
  assert.match(css, /max-width: 560px\) \{\s*\.g-cat-grid \{ grid-template-columns: 1fr;/, 'one on a phone');
});

test('the game type screen lists every type in the category, with the ones not ready under maintenance', async () => {
  const gametype = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'screens', 'gametype.js'), 'utf8');
  assert.match(gametype, /gameTypesInCategory\(data, state\.categoryKey, true\)/, 'drafts included, whatever dev mode says');
  assert.match(gametype, /offeredIds\(ctx\.lib, \{ devMode: false, dataset: data \}\)/, 'what works is the library call, as with dev mode off');
  assert.match(gametype, /\[\.\.\.all\.filter\(isWorking\), \.\.\.all\.filter\(\(t\) => !isWorking\(t\)\)\]/, 'working ones first');
  assert.match(gametype, /export const MAINTENANCE_LABEL = 'Under maintenance';/);
  assert.match(gametype, /export const MAINTENANCE_TIP = 'Under maintenance: not built yet';/);
  assert.doesNotMatch(gametype, /badgeChip|Showing \$\{|further game types are named/, 'no chips and none of the lines under the cards');
  const css = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  assert.doesNotMatch(css, /\.g-maint-tape|\.g-maint-text/, 'the hazard-tape strip is gone');
});

test('the maintenance sign is one small spanner in the top-right corner, with a tooltip', async () => {
  const gametype = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'screens', 'gametype.js'), 'utf8');
  assert.match(gametype, /h\('span', \{ class: 'g-maint', role: 'img', 'aria-label': MAINTENANCE_TIP, title: MAINTENANCE_TIP \}, icon\('wrench', 16\)\)/);
  const dom = await readFile(path.join(GUIDE_DIR, 'dom.js'), 'utf8');
  assert.match(dom, / wrench: '/, 'the icon set has a spanner');
  const css = await readFile(path.join(PUBLIC_DIR, 'css', 'guide.css'), 'utf8');
  const rule = css.match(/\.g-maint \{([^}]*)\}/);
  assert.ok(rule, 'the sign has a rule');
  assert.match(rule[1], /position:\s*absolute/);
  assert.match(rule[1], /top: var\(--fn-space-2\)/);
  assert.match(rule[1], /right: var\(--fn-space-2\)/);
  assert.match(rule[1], /width:\s*20px/, 'small: 20 px at most');
});

test('while ALLOW_UNBUILT_TYPES is on, the unbuilt game types can be picked by everyone', async () => {
  const content = await readFile(path.join(GUIDE_DIR, 'content.js'), 'utf8');
  assert.match(content, /export const ALLOW_UNBUILT_TYPES = (true|false);/, 'one switch, in content.js');
  const gametype = await readFile(path.join(PUBLIC_DIR, 'js', 'guide', 'screens', 'gametype.js'), 'utf8');
  assert.match(gametype, /const locked = maintenance && !state\.devMode && !ALLOW_UNBUILT_TYPES;/, 'locked only with the switch off and dev mode off');
  assert.match(gametype, /\.\.\.\(locked \? \{ 'aria-disabled': 'true' \} : \{\}\)/, 'a locked tile says so to assistive technology');
  assert.match(gametype, /if \(locked \|\| leaving\) return;/, 'and clicking it goes nowhere');
});

test('every game type, unbuilt ones included, can be followed through the guide without breaking', () => {
  for (const key of data.gameTypeKeys) {
    const type = data.gameTypes[key];
    assert.ok(type.label, `${key} has a name`);
    let plan;
    assert.doesNotThrow(() => (plan = rebuildDevices(data, key, [])), `${key} resolves its devices`);
    assert.ok(plan, `${key} gives a device plan`);
    for (const q of type.questions || []) {
      assert.ok(q.options && q.options.length, `${key}: question ${q.id || q.question} has options to pick`);
    }
  }
});

test("the game type screen's breadcrumb names the category, not 'Category' twice", () => {
  const state = createState(data);
  state.screen = 'gametype';
  state.categoryKey = 'combat';
  const labels = trailFor(data, state).map((c) => c.label);
  assert.deepEqual(labels, ['Home', 'Combat', 'Game type']);
});

/* The owner's rule for question wording: a question asks the thing only, and the answers live in the tiles under it.
 * "How do players earn currency - idle generation, collecting resources, or combat?" listed its three answers twice.
 * An answer counts as named in the question when the first word of its label that says something (not yes, no, just
 * or similar) appears there as a whole word; two such answers, or a "..., or ..." list, is the duplication. */
const ANSWER_FILLER = new Set(['yes', 'no', 'just', 'only', 'a', 'an', 'the', 'give', 'not']);
const answerWord = (label) =>
  String(label)
    .toLowerCase()
    .split(/[^a-z0-9-]+/)
    .find((w) => w && !ANSWER_FILLER.has(w));
const namedAnswers = (prompt, options) => {
  const words = prompt.toLowerCase().split(/[^a-z0-9-]+/);
  return new Set(options.map((o) => answerWord(o.label)).filter((w) => w && words.includes(w)));
};

/* Two answers named, a "..., or ..." list, or a list in brackets that names an answer ("(rails, boosters, teleport resets)"). */
const repeatsAnswers = (prompt, options) => {
  if (namedAnswers(prompt, options).size >= 2 || /,\s*or\b|\s-\s.*,/i.test(prompt)) return true;
  return (prompt.match(/\([^)]*,[^)]*\)/g) || []).some((list) => namedAnswers(list, options).size >= 1);
};

test('no question lists its own answers: the question asks, the tiles answer', () => {
  const offenders = [];
  for (const [key, t] of Object.entries(raw.game_types)) {
    for (const q of t.questions || []) {
      if (repeatsAnswers(q.prompt, q.options || [])) offenders.push(`${key}.${q.id}: "${q.prompt}"`);
    }
  }
  assert.deepEqual(offenders, [], 'questions that repeat their answers');
});

test('the duplicate-answer check catches the wording the owner pointed at', () => {
  const options = [{ label: 'Idle generation over time' }, { label: 'Collecting resources' }, { label: 'Combat / eliminations' }];
  assert.equal(namedAnswers('How do players earn currency - idle generation, collecting resources, or combat?', options).size, 3);
  assert.equal(namedAnswers('How do players earn currency?', options).size, 0);
  assert.ok(repeatsAnswers('Any special traversal mechanics (rails, boosters, teleport resets)?', [{ label: 'No, just jumping' }, { label: 'Teleport back to checkpoint on fail' }]), 'a list in brackets counts');
  assert.ok(!repeatsAnswers('Any special movement mechanics?', [{ label: 'No, just jumping' }, { label: 'Teleport back to checkpoint on fail' }]));
  assert.equal(namedAnswers('Does the experience include locked-door puzzles?', [{ label: 'Yes, puzzles' }, { label: 'No puzzles' }]).size, 1, 'one answer word, said once, is not a list');
});

/* "How it plays" opens with an answer in every group for every game type: reviewed defaults from the library, or
 * draft defaults inferred for the types not reviewed yet (public/data/library/inferred-defaults.json, reviewed in
 * support/inferred-defaults.md). The drafts say what they are and never replace a reviewed entry. */
test('every game type opens "How it plays" with a valid default in all four groups, and a tone', async () => {
  const { loadLibrary } = await import('../public/js/gdd-library.js');
  const { typeDefaults, applyDefaults, VALUE_LABELS, SHAPE_FIELDS } = await import('../public/js/design-record.js');
  const lib = await loadLibrary(async (file) => JSON.parse(await readFile(path.join(PUBLIC_DIR, 'data', 'library', file), 'utf8')));
  const blank = [];
  for (const key of data.gameTypeKeys) {
    const d = typeDefaults(lib, key);
    if (!d) { blank.push(`${key}: no defaults`); continue; }
    for (const field of SHAPE_FIELDS) if (!VALUE_LABELS[field][d[field]]) blank.push(`${key}.${field} = ${d[field]}`);
    if (!lib.tone[d.tone]) blank.push(`${key}.tone = ${d.tone}`);
    const filled = applyDefaults({ gameTypeKey: key, players: null, playerCount: null, world: null, session: null, tone: null }, lib);
    for (const field of SHAPE_FIELDS) if (!filled[field]) blank.push(`${key}.${field} not filled`);
  }
  assert.deepEqual(blank, [], 'game types left without a full set of defaults');
});

test('inferred defaults are marked as drafts, and a reviewed entry always wins', async () => {
  const inferred = JSON.parse(await readFile(path.join(PUBLIC_DIR, 'data', 'library', 'inferred-defaults.json'), 'utf8')).entries;
  const reviewed = JSON.parse(await readFile(path.join(PUBLIC_DIR, 'data', 'library', 'game-types.json'), 'utf8')).entries;
  for (const [key, e] of Object.entries(inferred)) {
    assert.equal(e.source, 'inferred', `${key} says where it came from`);
    assert.equal(e.reviewed, false, `${key} is not reviewed`);
    assert.ok(!reviewed[key], `${key} has a reviewed entry, so it needs no draft`);
  }
  const { typeDefaults } = await import('../public/js/design-record.js');
  const lib = { gameType: { x: { parts: { defaults: { players: 'on-your-own' } } } }, inferredDefaults: { x: { defaults: { players: 'a-few-against-many' } }, y: { defaults: { players: 'a-few-against-many' } } } };
  assert.equal(typeDefaults(lib, 'x').players, 'on-your-own');
  assert.equal(typeDefaults(lib, 'x').inferred, undefined);
  assert.equal(typeDefaults(lib, 'y').inferred, true);
  const shape = await readFile(path.join(GUIDE_DIR, 'screens', 'shape.js'), 'utf8');
  assert.match(shape, /defaults\.inferred \? 'Best guess' : 'Usual'/, 'a guess is labelled as one on the screen');
  assert.match(shape, /defaults\.inferred \? 'might play' : 'usually plays'/, 'and the heading does not call a guess usual');
  const md = await readFile(path.join(PUBLIC_DIR, '..', 'support', 'inferred-defaults.md'), 'utf8');
  for (const key of Object.keys(inferred)) assert.ok(md.includes(`| ${data.gameTypes[key].label} |`), `${key} is in the review table`);
});

/* Tycoon's third way to end: "Never ends: keep climbing". No finish line, so no session Timer and no round end; the
 * total keeps rising and is kept between sessions. The document says how it ends instead of naming a winner. */
test("Tycoon's endless answer is a real answer: devices, settings and the document all follow it", async () => {
  const q = data.gameTypes.sim_tycoon_tycoon.questions.find((x) => x.id === 'win_condition');
  assert.deepEqual(q.options.map((o) => o.value), ['goal', 'timelimit', 'endless'], 'three answers, the new one last');
  const option = q.options.find((o) => o.value === 'endless');
  assert.ok(option.label.split(/\s+/).length <= 5, 'a short label like the others');
  const answers = [{ qId: q.id, qPrompt: q.prompt, optionValue: 'endless', optionLabel: option.label }];
  const plan = rebuildDevices(data, 'sim_tycoon_tycoon', answers);
  const names = plan.devices.map((d) => d.name);
  assert.ok(!names.includes('Timer'), 'no session timer');
  assert.ok(names.includes('Save Point'), 'the total is kept between sessions');
  assert.ok(names.includes('Tracker'), 'the rising total is still shown');
  assert.deepEqual(plan.orphans || [], [], 'no setting is left pointing at a removed device');
  const tracker = plan.devices.find((d) => d.name === 'Tracker').settings.find((s) => s.name === 'When Target Is Reached');
  assert.ok(tracker.rows.some((r) => r.isOverride && /Do Nothing/.test(r.text)), 'reaching a target does not end the round');
  assert.ok(rebuildDevices(data, 'sim_tycoon_tycoon', []).devices.some((d) => d.name === 'Timer'), 'the other answers keep their Timer');
  const earn = (value) => ({ qId: 'currency_source', qPrompt: 'How do players earn currency?', optionValue: value, optionLabel: value });
  const idle = rebuildDevices(data, 'sim_tycoon_tycoon', [earn('idle'), ...answers]).devices.find((d) => d.name === 'Timer');
  assert.ok(idle, 'idle income keeps its repeating Timer even in a game that never ends');
  assert.match(idle.purpose, /idle income/, 'and the Timer says what it is for');
  assert.ok(!rebuildDevices(data, 'sim_tycoon_tycoon', [earn('collect'), ...answers]).devices.some((d) => d.name === 'Timer'), 'collecting needs no Timer');

  const { buildGddDocument } = await import('../public/js/gdd-document.js');
  const { loadLibrary } = await import('../public/js/gdd-library.js');
  const lib = await loadLibrary(async (file) => JSON.parse(await readFile(path.join(PUBLIC_DIR, 'data', 'library', file), 'utf8')));
  const record = { gameTypeKey: 'sim_tycoon_tycoon', answers: [{ qId: 'win_condition', optionValue: 'endless' }], players: 'on-your-own', playerCount: '1', world: 'a-hub-with-branches', session: 'longer-than-that', tone: 'gentle-you-can-t-really-lose', setting: 'ancient-egypt', brandKey: 'original', name: 'Test' };
  const doc = buildGddDocument({ dataset: data, lib, record });
  const rules = doc.sections.find((s) => s.id === 'rules').blocks[0].rows;
  const ends = rules.find((r) => r[0] === 'How it ends');
  assert.ok(ends && /no finish line/i.test(ends[1]), 'the rules say there is no end state');
  assert.ok(!rules.some((r) => r[0] === 'Win' || r[0] === 'Lose'), 'and name no winner or loser');
  const loop = doc.sections.find((s) => s.id === 'summary').blocks.find((b) => b.type === 'loop');
  assert.deepEqual(loop.outcomes.map((o) => o.label), ['ENDLESS']);
  const devices = doc.sections.find((s) => s.id === 'systems').blocks[0].phases.flatMap((p) => p.devices.map((d) => d.name));
  assert.ok(!devices.includes('Timer'), 'the build list has no timer');
});

/* "Who is building it" and "Time available" start as best guesses (design-record.js profileDefaults), worked out
 * with the same rule as the document's "Rough size", and never replace what the creator picked. */
test('every game type pre-fills "Who is building it" and "Time available" with values from the dropdowns', async () => {
  const { loadLibrary } = await import('../public/js/gdd-library.js');
  const { profileDefaults, typeScope, VALUE_LABELS } = await import('../public/js/design-record.js');
  const lib = await loadLibrary(async (file) => JSON.parse(await readFile(path.join(PUBLIC_DIR, 'data', 'library', file), 'utf8')));
  const bad = [];
  for (const key of data.gameTypeKeys) {
    if (!['small', 'medium', 'large'].includes(typeScope(lib, key))) bad.push(`${key}: no size`);
    for (const experienceLevel of ['beginner', 'expert']) {
      const g = profileDefaults(lib, { gameTypeKey: key, playerCount: '5-10', experienceLevel });
      if (!VALUE_LABELS.team[g.team]) bad.push(`${key}.team = ${g.team}`);
      if (!VALUE_LABELS.timeAvailable[g.timeAvailable]) bad.push(`${key}.timeAvailable = ${g.timeAvailable}`);
    }
  }
  assert.deepEqual(bad, []);
  /* The guess agrees with the document's rough size for the same record. */
  const { scopeBand } = await import('../public/js/gdd-library.js');
  const record = { gameTypeKey: 'combat_box_fights', playerCount: '2-4', experienceLevel: 'beginner', team: 'solo' };
  assert.equal(VALUE_LABELS.timeAvailable[profileDefaults(lib, record).timeAvailable], scopeBand(lib, record, lib.gameType.combat_box_fights).label);
  assert.equal(profileDefaults(lib, { ...record, gameTypeKey: 'combat_battle_royale', playerCount: '20-50' }).timeAvailable, 'longer', 'a big type takes longer');
});

test("a creator's pick of team or time is kept, \"Not given\" included, and a guess follows the game", async () => {
  const { loadLibrary } = await import('../public/js/gdd-library.js');
  const { applyProfileDefaults } = await import('../public/js/design-record.js');
  const lib = await loadLibrary(async (file) => JSON.parse(await readFile(path.join(PUBLIC_DIR, 'data', 'library', file), 'utf8')));
  const base = { gameTypeKey: 'combat_box_fights', playerCount: '2-4', experienceLevel: 'expert' };
  const fresh = applyProfileDefaults({ ...base, team: null, timeAvailable: null, confirmed: {} }, lib);
  assert.equal(fresh.team, 'solo');
  assert.equal(fresh.timeAvailable, 'a-weekend');
  const picked = applyProfileDefaults({ ...base, team: '4-or-more', timeAvailable: 'longer', confirmed: { team: true, timeAvailable: true } }, lib);
  assert.equal(picked.team, '4-or-more');
  assert.equal(picked.timeAvailable, 'longer');
  const notGiven = applyProfileDefaults({ ...base, team: null, timeAvailable: null, confirmed: { team: true, timeAvailable: true } }, lib);
  assert.equal(notGiven.team, null, 'a chosen "Not given" stays empty');
  assert.equal(notGiven.timeAvailable, null);
  const follows = applyProfileDefaults({ ...base, gameTypeKey: 'combat_battle_royale', playerCount: '20-50', team: 'solo', timeAvailable: 'a-weekend', confirmed: {} }, lib);
  assert.equal(follows.timeAvailable, 'longer', 'an unchosen guess follows a change of game type');

  /* Games saved before the guesses only held the creator's own picks. */
  const stateSrc = await readFile(path.join(GUIDE_DIR, 'state.js'), 'utf8');
  assert.equal((stateSrc.match(/\(saved\.confirmed \|\| \{\}\)\[field\] === undefined|\(record\.confirmed \|\| \{\}\)\[field\] === undefined/g) || []).length, 2, 'saved games and hand-over records keep old values as chosen');
  const app = await readFile(path.join(GUIDE_DIR, 'app.js'), 'utf8');
  assert.match(app, /state\.design\.confirmed = \{ \.\.\.state\.design\.confirmed, \[field\]: true \};/, 'picking on the sign-off page marks it chosen');
  const signoff = await readFile(path.join(GUIDE_DIR, 'screens', 'signoff.js'), 'utf8');
  assert.match(signoff, /'Best guess'/, 'a guess is marked on the page');
  assert.match(signoff, /\{ value: '', label: 'Not given' \}/, '"Not given" is still an option');
});

test('a data file whose request is lost is asked for again; one that answers no is not', async () => {
  const { fetchAgain } = await import('../public/js/guide/data.js');
  let n = 0;
  const lost = async () => { n += 1; if (n < 3) throw new TypeError('Failed to fetch'); return { ok: true }; };
  assert.equal((await fetchAgain('x', {}, { get: lost, waits: [1, 1, 1] })).ok, true);
  assert.equal(n, 3);
  n = 0;
  assert.equal((await fetchAgain('x', {}, { get: async () => { n += 1; return { ok: false }; }, waits: [1] })).ok, false);
  assert.equal(n, 1);
  await assert.rejects(() => fetchAgain('x', {}, { get: async () => { throw new TypeError('Failed to fetch'); }, waits: [1] }));
});
