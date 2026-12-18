/**
 * Screen - "What assets do you want me to use for the initial build?" (#/assets), 2026-12-16. It replaced the
 * "How do you want to create the assets?" tiles. Two groups on one page: pick a placeholder (grey box, or a stand-in for
 * everything) that you swap later, OR tick the sources to use (they can be combined). The two cannot both apply:
 * picking a placeholder clears the ticks and ticking a source un-picks the placeholder, and the page says so.
 * The plan (assets-plan.js) is written into the document's Assets chapter and into the build kit, which tells the
 * build how to get assets from each ticked source.
 */

import { h, frag } from '../dom.js';
import { assetIcon } from '../choice-icon.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { BASES, SOURCES, normalizePlan, pickBase, toggleSource, planIsAnswered, describePlan } from '../../assets-plan.js';

export function renderAssets(ctx) {
  const { state, actions } = ctx;
  const d = state.design;
  const engine = 'uefn';
  let plan = normalizePlan({ base: d.assetBase, sources: d.assetSources }, { engine });
  const root = h('div', { class: 'g-assets' });
  const status = h('p', { class: 'g-assets-status', 'aria-live': 'polite' });
  const next = button({ label: 'Continue', variant: 'primary', iconName: 'arrowRight', onClick: () => actions.chooseAssetPlan(plan) });

  function draw() {
    const baseRows = BASES.map((b) => row('radio', 'g-assets-base', b, plan.base === b.id, () => { plan = pickBase(plan, b.id); draw(); }));
    const sourceRows = SOURCES.filter((s) => engine === 'uefn' || !s.uefnOnly).map((s) => row('checkbox', 'g-assets-source', s, plan.sources.includes(s.id), () => { plan = toggleSource(plan, s.id, { engine }); draw(); }));
    root.replaceChildren(
      h('fieldset', { class: 'g-assets-group' }, h('legend', {}, 'Use a placeholder for now'), h('p', { class: 'g-note' }, 'Pick one if you will swap in your own assets later.'), ...baseRows),
      h('p', { class: 'g-assets-or' }, 'or'),
      h('fieldset', { class: 'g-assets-group' }, h('legend', {}, 'Use real assets from'), h('p', { class: 'g-note' }, 'Tick as many as you like.'), ...sourceRows)
    );
    status.textContent = plan.base
      ? `Placeholders only: nothing real is fetched or made, so the sources are cleared.`
      : plan.sources.length
        ? `${describePlan(plan)}. If a source has nothing that fits, a placeholder stands in and the gap is logged.`
        : 'Choose a placeholder or tick at least one source to continue.';
    next.disabled = !planIsAnswered(plan);
  }

  draw();
  return frag(
    eyebrow('About you · 4 of 4'),
    pageTitle('What assets do you want me to use for the initial build?'),
    lead('This goes into your design document and tells the build how to get hold of each kind of asset.'),
    root,
    status,
    buttonRow([button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }), next], { sticky: true })
  );
}

function row(type, name, item, checked, onChange) {
  const input = h('input', { type, name, id: `g-asset-${item.id}`, on: { change: onChange } });
  input.checked = checked;
  return h('label', { class: `g-assets-row${checked ? ' is-on' : ''}`, for: `g-asset-${item.id}` }, input, assetIcon(item.id), h('span', {}, h('strong', {}, item.label), h('span', { class: 'g-assets-line' }, ` ${item.line}`)));
}
