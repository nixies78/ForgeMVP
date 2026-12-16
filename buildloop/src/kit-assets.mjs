/**
 * kit-assets.mjs - the "where this build's assets come from" section of the build kit (AGENTS.md).
 *
 * The creator answers one question in the Forge guide: "What assets do you want me to use for the initial build?" The answer
 * is a base (placeholder grey boxes, or a stand-in for everything) OR a set of sources they ticked (Fortnite library, safe
 * royalty-free assets, the Forge asset library, Blender, their own Fab library). It reaches the kit as two query words,
 * `base` and `assets`, and this module turns them into plain instructions telling the build agent exactly how to get hold of
 * assets from each source, and what to do when nothing is found (a placeholder plus an asset request).
 *
 * The ids below are the same ones public/js/assets-plan.js uses in the Forge app; a test keeps the two lists equal. This folder
 * is deployed on its own, so nothing here imports from the app.
 *
 * Written for UEFN first. Other engines get the general rules and a note that the engine steps are not written yet.
 */

export const ASSET_BASES = ['greybox', 'placeholder'];
export const ASSET_SOURCES = ['fortnite', 'royalty-free', 'library', 'blender', 'fab'];

/** Read the plan out of the kit's query string: ?base=greybox or ?assets=library,blender,fab (a base wins and clears the sources). */
export function parseAssetPlan(searchParams) {
  const base = String(searchParams.get('base') || '').toLowerCase().replace(/[^a-z-]/g, '');
  if (ASSET_BASES.includes(base)) return { base, sources: [] };
  const sources = [...new Set(String(searchParams.get('assets') || '').toLowerCase().split(',').map((s) => s.replace(/[^a-z-]/g, '')).filter((s) => ASSET_SOURCES.includes(s)))];
  return { base: null, sources: ASSET_SOURCES.filter((s) => sources.includes(s)) };
}

const FALLBACK = [
  '**When nothing is found (every source, every engine):** do not stop and do not invent a licence. Put in a **placeholder** (a grey box or a labelled stand-in, named `PH_<kind>_<name>` so it is easy to find and swap), carry on building, and call `request_asset` once for each distinct thing you stood in for (kind, a description of what it is and where it is used, a few lowercase tags). Those requests are how the asset library learns what games need.'
];

const GREYBOX = [
  '### Placeholder grey boxes (this build uses no real art)',
  '- Build everything in the world from basic grey-box shapes only: cubes, cylinders, spheres, ramps and planes, scaled to the right size, in one plain grey material. Do not search for, download or make any other art.',
  '- Name every shape for what it stands for (for example `PH_door_front`, `PH_tree_01`) so the real asset can replace it later.',
  '- Still call `request_asset` once for each distinct thing you stood in for, so the list of what this game needs builds up. Do not call `find_asset`.'
];

const PLACEHOLDER = [
  '### Placeholder for everything (this build uses no real art)',
  '- Every kind of asset gets a clearly labelled stand-in, not just the world: grey boxes for props, buildings and scenery; flat coloured panels with the name written on them for icons, UI pieces and thumbnails; the engine\'s default material for surfaces; the default engine sound (or silence) for audio and music; no custom animation.',
  '- Name every stand-in `PH_<kind>_<name>` and keep a list of them as you go.',
  '- Call `request_asset` once for each distinct thing you stood in for. Do not call `find_asset` and do not download or make real art in this build.'
];

const SOURCE_TEXT = {
  fortnite: [
    '### Fortnite / Epic library',
    '- Use what Fortnite and Epic already provide: the Content Browser\'s Fortnite folders (props, galleries, playsets and prefabs) and the devices, before anything else. These cost nothing and are cleared for UEFN.',
    '- If the design document names a brand or a licensed world, prefer that brand\'s own assets and follow Epic\'s current rules for it. The rules change, so check them rather than assume; the person you are building for is not asking you to settle brand questions, only to take the brand into account when choosing.',
    '- Always call `find_asset` first: the shared library already holds checked Fortnite library paths with a status and the engine version they were last seen working on. Place from there when it fits. Anything you find in the editor that the library did not return, add with `add_library_asset` (with `placed: true` once it loads).'
  ],
  'royalty-free': [
    '### Safe royalty-free assets',
    '- Use only assets whose licence clearly allows use in a game that may be published and sold, with no attribution you cannot give. Prefer **CC0 (public domain)**. Never use an asset whose licence you cannot read.',
    '- Good places to look (check the licence on every single file, because collections mix licences): Fab (fab.com, filter to free and check the licence on the listing, for trees, rocks, plants and similar), Kenney (kenney.nl, CC0 models, UI and audio), Poly Haven (polyhaven.com, CC0 models, textures and HDRIs), ambientCG (ambientcg.com, CC0 textures), Quaternius (quaternius.com, CC0 low-poly models). The person you are building for may also give you a ready-made starter set to download: if the design document or they point you to one, use it first.',
    '- Download only into the project folder, and only files you can use as they are. Never log in to an account, buy anything, or use a site that asks you to accept terms on their behalf: ask the person to download it and tell you where it is.',
    '- For each asset you use, call `add_library_asset` with `source: "fab-free"` for Fab items (or the nearest source) and put the licence or the listing link in `licence`, so the shared library records where it came from.'
  ],
  library: [
    '### Forge asset library (the shared library)',
    '- This is the shared catalogue of assets other builds have already placed and checked, kept in Forge\'s database. It may be small. Call `find_asset` before anything else for each thing you need: give it `tags`, a few `query` words, and the `zone` or `genre` where it fits, and your `build_code` so it can mark entries not yet checked on your engine version.',
    '- Results are asset paths (and, for requested assets that have been made and approved, a stored location). Place a result that fits. Status matters: `verified` is safe, `unverified` or `stale` ones you should place and then report, `flagged` comes with a warning to read, `broken` is hidden.',
    '- After placing one call `report_library_asset` with `used` (and `works` if it was marked stale, so it is re-checked for your engine version). If a path is gone or loads wrong, report `missing` or `broken`; wrong tags or size is `wrong-info`.',
    '- If nothing fits, follow the fallback rule below: placeholder plus `request_asset`. Never add paid assets to the library.'
  ],
  blender: [
    '### Make assets with Blender (requires Blender installed)',
    '- First check Blender is available: a connected Blender MCP server (tools such as `execute_blender_code`), or `blender --version` on the command line. If it is not installed, do not install it yourself: use a placeholder, log an asset request, and tell the person Blender is needed for this option.',
    '- Make simple, low-poly, game-ready props: clean geometry, sensible scale (1 Blender unit = 1 metre, which is 100 cm in Unreal), origin at the base of the object, transforms applied, one material per object, a name that matches the asset (`SM_<name>`). Keep to what the design document asks for.',
    '- Drive Blender by script: with the Blender MCP, send Python to `execute_blender_code`; otherwise run `blender --background --python make_asset.py` and write the script to the project folder so the build can be repeated. Return structured results (the object names, vertex counts, the exported file path).',
    '- Export as FBX (textures as PNG) into the project\'s import folder and import into the editor with its normal import. UEFN limits what imported content may cost (triangles, texture size, memory), and the limits change: check the editor\'s current limits and the import warnings, and stay well under them.',
    '- Add each made asset to the shared library with `add_library_asset` (`source: "made-in-build"`, `placed: true` once it loads) so later builds do not make it again.'
  ],
  fab: [
    '### The creator\'s own Fab assets',
    '- These are assets the person you are building for already owns or has saved on Fab. You cannot sign in for them or buy anything. Ask them to open their Fab library from the editor (the Fab window, My Library, or the Epic Games Launcher), to add the items you name to the project, and to tell you the names or folder when they are in.',
    '- To make that quick, give them a short list first: the kind of asset, what it is for, and a few words to search their library with. Then use what they added. Check how it appears in the Content Browser before placing it.',
    '- Record each one you place with `add_library_asset` with `source: "fab-owned"` and the listing link or licence in `licence`. Do not add anything marked paid to the shared library for others to use without saying it came from the creator\'s own account.',
    '- Marked unverified: how Fab content is added inside UEFN has changed between versions. If the Fab window is not in this editor version, ask the person where the files are instead.'
  ]
};

const ENGINE_NOTE = {
  uefn: null,
  other: 'The steps above are written for UEFN. For this engine the general rules still apply (placeholders, `request_asset`, `find_asset`), but the engine-specific import steps are not written yet: ask the person where assets should go.'
};

/** The whole section as Markdown. `plan` is { base, sources }. */
export function assetPlanText(plan, engine = 'uefn') {
  const out = ['## Where this build\'s assets come from', ''];
  const sources = (plan && plan.sources) || [];
  const base = plan && plan.base;
  if (!base && !sources.length) {
    out.push('The person you are building for has not said. Default order: the shared library (`find_asset`) first, then Fortnite\'s own library, then a placeholder with a `request_asset` for anything that does not fit.', '', ...FALLBACK);
    return out.join('\n');
  }
  out.push('The person you are building for was asked: "What assets do you want me to use for the initial build?" Their answer is below. Follow it exactly: use only the sources they chose.', '');
  if (base === 'greybox') out.push(...GREYBOX, '');
  else if (base === 'placeholder') out.push(...PLACEHOLDER, '');
  else {
    out.push(`Sources chosen (${sources.length}): ${sources.join(', ')}. When more than one is chosen, try them in this order: ${ASSET_SOURCES.filter((s) => sources.includes(s)).join(', ')}.`, '');
    for (const s of ASSET_SOURCES) if (sources.includes(s)) out.push(...SOURCE_TEXT[s], '');
    out.push(...FALLBACK, '');
  }
  if (engine !== 'uefn') out.push(ENGINE_NOTE.other, '');
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd();
}
