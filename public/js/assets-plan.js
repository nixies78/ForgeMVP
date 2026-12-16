/**
 * The assets plan: the answer to "What assets do you want me to use for the initial build?" (2026-12-16).
 *
 * Two parts that must not contradict:
 *  - base: '' | 'greybox' | 'placeholder'. A placeholder stand-in the creator will replace later. Picking one means
 *    nothing real is fetched or made, so it clears every source.
 *  - sources: any of SOURCE_IDS, ticked together. Ticking one un-picks the base.
 * Either way a placeholder is the fallback when a source finds nothing (the build kit says so, and logs an asset request).
 *
 * The ids are the same ones buildloop/src/kit-assets.mjs uses for the build kit (a test keeps the two lists equal).
 * Pure module: no DOM. Stored on the design record as assetBase and assetSources (comma-joined ids).
 */

export const BASES = [
  { id: 'greybox', label: 'Placeholder grey box', line: 'Basic grey-box shapes only. You replace them with real art later.' },
  { id: 'placeholder', label: 'Placeholder for everything', line: 'Every kind of asset gets a labelled stand-in, so you can swap each one later.' }
];

export const SOURCES = [
  { id: 'fortnite', label: 'Fortnite and brand assets', line: "Epic's own props, galleries and devices. If your game uses a brand, its assets too: don't worry about the brand rules here, they are taken into account when assets are chosen.", uefnOnly: true },
  { id: 'royalty-free', label: 'Safe royalty-free assets', line: 'A set you can download, plus Fab for trees, rocks and the like. Only assets whose licence allows a published game.' },
  { id: 'library', label: 'The Forge asset library', line: 'A shared library of pre-built assets, many made with AI, stored in the cloud. It may be nearly empty at first: whatever is missing becomes a request, and a placeholder stands in.' },
  { id: 'blender', label: 'Create assets with Blender', line: '(requires Blender installed)' },
  { id: 'fab', label: 'Use my own Fab assets', line: 'Things you already own or saved on Fab. You add them to the project when asked.' }
];

export const BASE_IDS = BASES.map((b) => b.id);
export const SOURCE_IDS = SOURCES.map((s) => s.id);

/** Clean a plan from anything (strings from a URL, old records): known ids only, a base clears the sources, order fixed. */
export function normalizePlan(input, { engine = 'uefn' } = {}) {
  const base = BASE_IDS.includes(input && input.base) ? input.base : '';
  const raw = Array.isArray(input && input.sources) ? input.sources : String((input && input.sources) || '').split(',');
  const ids = new Set(raw.map((s) => String(s).trim()));
  const sources = base ? [] : SOURCES.filter((s) => ids.has(s.id) && (engine === 'uefn' || !s.uefnOnly)).map((s) => s.id);
  return { base, sources };
}

export const planIsAnswered = (plan) => Boolean(plan && (plan.base || (plan.sources || []).length));

/** Pick a base: it replaces any ticks. Picking the same one again un-picks it. */
export function pickBase(plan, id) {
  return plan.base === id ? { base: '', sources: [] } : normalizePlan({ base: id });
}

/** Tick or untick a source: ticking one drops the base. */
export function toggleSource(plan, id, opts) {
  const has = plan.sources.includes(id);
  return normalizePlan({ base: '', sources: has ? plan.sources.filter((s) => s !== id) : [...plan.sources, id] }, opts);
}

/** The legacy single answer (design-record VALUE_LABELS.assetsBy) derived from the plan, so tips and the business case keep working. */
export function legacyAssetsBy(plan) {
  const { base, sources } = normalizePlan(plan);
  if (base) return 'bought';
  const has = (id) => sources.includes(id);
  const ai = has('library') || has('blender');
  const bought = has('fab') || has('royalty-free');
  if (ai) return has('fortnite') ? 'mix-ai' : 'ai';
  if (has('fortnite')) return bought ? 'fortnite-plus' : 'fortnite';
  return bought ? 'bought' : null;
}

/** One line for the sign-off and the document. */
export function describePlan(plan) {
  const { base, sources } = normalizePlan(plan);
  if (base) return BASES.find((b) => b.id === base).label;
  if (!sources.length) return '';
  return sources.map((id) => SOURCES.find((s) => s.id === id).label).join(' + ');
}

/** How each choice works, for the document's Assets chapter (plain language; the build kit holds the exact steps). */
export const HOW = {
  greybox: 'The build uses basic grey shapes for the world and props. Nothing is downloaded or made. Each shape is named for what it stands for, so the real asset can replace it later, and each is logged as an asset request.',
  placeholder: 'Every kind of asset gets a labelled stand-in: grey shapes for props and scenery, flat labelled panels for icons and UI, default materials, and default or silent audio. Each is named PH_<kind>_<name> and logged as an asset request.',
  fortnite: "The build uses Epic's own props, galleries, prefabs and devices first. If the game uses a brand, the brand's assets are preferred and its current rules are taken into account when choosing.",
  'royalty-free': 'The build uses only assets whose licence clearly allows a published, sold game (CC0 first): Fab filtered to free, Kenney, Poly Haven, ambientCG, Quaternius, or a ready-made starter set. It records the licence of each.',
  library: 'The build asks the Forge asset library first (find_asset) and places what fits. What is missing is asked for with request_asset, and a placeholder stands in until it exists. The library may be small at first.',
  blender: 'The build makes simple low-poly props in Blender (it needs Blender installed), exports them as FBX at the right scale and imports them into the editor, then adds each to the library for later builds.',
  fab: 'The build gives you a short list of what it needs. You add those items from your own Fab library to the project, and it places them. It never signs in or buys anything for you.'
};

export const FALLBACK_LINE = 'When a chosen source has nothing that fits, the build puts in a placeholder, carries on, and logs an asset request so the gap is on record.';
