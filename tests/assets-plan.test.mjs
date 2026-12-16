import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseData } from '../public/js/guide/data.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { BASE_IDS, SOURCE_IDS, normalizePlan, pickBase, toggleSource, legacyAssetsBy, describePlan, planIsAnswered } from '../public/js/assets-plan.js';
import { ASSET_BASES, ASSET_SOURCES } from '../buildloop/src/kit-assets.mjs';
import { emptyRecord, applyDefaults, recordToQuery, recordFromQuery } from '../public/js/design-record.js';
import { buildProDocument } from '../public/js/gdd-pro.js';

test('the guide and the build kit use the same asset ids', () => {
  assert.deepEqual(BASE_IDS, ASSET_BASES);
  assert.deepEqual(SOURCE_IDS, ASSET_SOURCES);
});

test('a placeholder and sources never both apply', () => {
  let p = normalizePlan({});
  assert.equal(planIsAnswered(p), false);
  p = toggleSource(p, 'library'); p = toggleSource(p, 'blender');
  assert.deepEqual(p.sources, ['library', 'blender']);
  p = pickBase(p, 'greybox');
  assert.deepEqual(p, { base: 'greybox', sources: [] });
  p = toggleSource(p, 'fab');
  assert.deepEqual(p, { base: '', sources: ['fab'] });
  assert.deepEqual(pickBase(pickBase(p, 'placeholder'), 'placeholder'), { base: '', sources: [] }, 'picking again un-picks');
  assert.deepEqual(normalizePlan({ base: 'greybox', sources: 'fab' }), { base: 'greybox', sources: [] });
  assert.deepEqual(normalizePlan({ sources: 'fortnite,library' }, { engine: 'unity' }).sources, ['library'], 'Fortnite only for UEFN');
  assert.deepEqual(normalizePlan({ sources: 'zzz,fab' }).sources, ['fab']);
});

test('the older single answer follows the plan, so tips and the business case still work', () => {
  assert.equal(legacyAssetsBy({ base: 'greybox' }), 'bought');
  assert.equal(legacyAssetsBy({ sources: ['fortnite'] }), 'fortnite');
  assert.equal(legacyAssetsBy({ sources: ['fortnite', 'fab'] }), 'fortnite-plus');
  assert.equal(legacyAssetsBy({ sources: ['library'] }), 'ai');
  assert.equal(legacyAssetsBy({ sources: ['fortnite', 'blender'] }), 'mix-ai');
  assert.equal(legacyAssetsBy({ sources: [] }), null);
  assert.equal(describePlan({ sources: ['library', 'blender'] }), 'The Forge asset library + Create assets with Blender');
});

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const doc = (over) => {
  const key = Object.keys(dataset.gameTypes)[0];
  const answers = (dataset.gameTypes[key].questions || []).filter((q) => !q.answered_by).map((q) => ({ qId: q.id, optionValue: q.options[0].value }));
  return buildProDocument({ dataset, lib, date: '2026-12-16', record: applyDefaults({ ...emptyRecord(), gameTypeKey: key, brandKey: 'original', name: 'Hide Out', ageBand: 'teen', team: 'solo', timeAvailable: 'a-few-weeks', logicBy: 'mix', assetsBy: 'fortnite', answers, ...over }, lib) });
};

test('the plan survives the link between tools', () => {
  const r = { ...emptyRecord(), gameTypeKey: Object.keys(dataset.gameTypes)[0], assetSources: 'library,fab', assetBase: '' };
  const q = recordToQuery(r);
  assert.match(String(q), /assetSources=library%2Cfab/);
  const back = recordFromQuery(`?${q}`, { dataset, lib });
  assert.equal(back.record.assetSources, 'library,fab');
  const bad = recordFromQuery(`?from=guided&assetSources=bogus&assetBase=nope`, { dataset, lib });
  assert.equal(bad.record.assetSources, null);
  assert.equal(bad.record.assetBase, null);
});

test('the document gets an Assets chapter after production, only once the creator has answered', () => {
  assert.ok(!doc({}).sections.some((s) => s.id === 'assets'));
  const d = doc({ assetSources: 'library,blender,fab', assetsBy: 'ai' });
  assert.deepEqual(d.sections.map((s) => s.id).slice(6, 9), ['production', 'assets', 'tech']);
  const ch = d.sections.find((s) => s.id === 'assets');
  const text = JSON.stringify(ch.blocks);
  for (const w of ['The Forge asset library', 'Blender', 'Fab', 'placeholder', 'nearly empty', 'installed']) assert.ok(text.includes(w), w);
  const g = doc({ assetBase: 'greybox', assetsBy: 'bought' }).sections.find((x) => x.id === 'assets');
  assert.ok(JSON.stringify(g.blocks).includes('Placeholder grey box'));
});

test('the Assets screen is wired in and downloads the kit with the plan', () => {
  const src = readFileSync(new URL('../public/js/guide/app.js', import.meta.url), 'utf8');
  assert.ok(src.includes("from './screens/assets.js'") && src.includes('chooseAssetPlan') && src.includes("q.set('assets'"));
});
