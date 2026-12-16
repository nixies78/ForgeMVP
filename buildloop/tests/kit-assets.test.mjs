import test from 'node:test';
import assert from 'node:assert/strict';
import { ASSET_BASES, ASSET_SOURCES, parseAssetPlan, assetPlanText } from '../src/kit-assets.mjs';

const plan = (q) => parseAssetPlan(new URLSearchParams(q));

test('the plan is read from the query: a base wins, unknown words are dropped, order is fixed', () => {
  assert.deepEqual(plan('base=greybox&assets=library'), { base: 'greybox', sources: [] });
  assert.deepEqual(plan('assets=fab,bogus,library,fab'), { base: null, sources: ['library', 'fab'] });
  assert.deepEqual(plan(''), { base: null, sources: [] });
});

test('every source and base has its own instructions, and the fallback is always there for sources', () => {
  for (const s of ASSET_SOURCES) {
    const t = assetPlanText({ base: null, sources: [s] });
    assert.ok(t.includes('placeholder') && t.includes('request_asset'), `${s} falls back to a placeholder and an asset request`);
  }
  const all = assetPlanText({ base: null, sources: ASSET_SOURCES });
  for (const w of ['find_asset', 'report_library_asset', 'requires Blender installed', 'FBX', 'Fab', 'CC0', 'Fortnite']) assert.ok(all.includes(w), w);
  assert.ok(assetPlanText({ base: 'greybox', sources: [] }).includes('grey-box'));
  const ph = assetPlanText({ base: 'placeholder', sources: [] });
  assert.ok(ph.includes('PH_<kind>_<name>') && !ph.includes('Blender'));
  assert.ok(ASSET_BASES.length === 2);
});

test('with no answer the old default order applies; other engines get a note', () => {
  assert.ok(assetPlanText({ base: null, sources: [] }).includes('has not said'));
  assert.ok(assetPlanText({ base: null, sources: ['library'] }, 'unity').includes('written for UEFN'));
});
