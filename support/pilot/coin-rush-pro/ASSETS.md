# Coin Rush: Sky Temple — asset list

Part of the spec. Every asset in the finished build comes from one of four sources, in this order:

1. **Fortnite library** (free, already in UEFN, safe for publishing). Find with the editor's semantic search.
2. **Fab, free or already owned** (install with `install_fab_listing`, format `uefn` first).
3. **Made in the build** (geometry toolset meshes, material instances, Niagara systems, MetaSounds, UMG widgets).
4. **Fab, paid**: never bought by the agent. List it in BUILD-NOTES.md as a suggestion for Ed with its Fab link.

Every asset you add is reported automatically (the hooks record new files in Content/ with their source). For library
and Fab assets, call `request_asset` with the asset path or Fab link as the source, so the build loop knows where each
came from.

## How to find assets (checked on Ed's editor, 14 Dec 2026)

- **Semantic search**: `SemanticSearchToolset.SemanticSearchToolset.Search` with `query`, `classFilter` (may be empty)
  and `pathRegexes` (may be empty). Searching with an **empty classFilter** finds playsets and playset props, which
  are the richest source: an unfiltered "jungle temple ruins gallery stone stairs bridge" returned the jungle temple
  playsets below. Filtering on StaticMesh returned mostly basic shapes. **SoundWave is excluded** from the search
  by the project's class filter: find sounds with `EditorToolset.AssetToolset` (search by path and name) instead.
- **Place a playset or playset prop**: `EditorToolset.LevelToolset.AddToSceneFromAsset` with its path (the same call
  placed the Player Spawner in the first build).
- **See it before you use it**: `SemanticSearchToolset.RenderToolset.RenderAsset` renders a thumbnail.
- **Moving or Verse-driven pieces need a mesh on an entity**, not a placed playset actor. Find the prop's StaticMesh
  (AssetToolset dependencies of the playset prop), then add the component class Verse generates for that mesh (named
  after the mesh asset; `SceneGraphEditorSubsystem.ListComponentClasses` finds it). A bare `mesh_component` shows
  nothing.

## Verified in the Fortnite library

Found with semantic search on Ed's editor. Use these first; render each before placing.

| For | Asset path | What it is |
| --- | --- | --- |
| Lobby courtyard | `/CR_Legacy/Playsets/PID_CP_JungleTemple_M_Courtyard_a` | temple courtyard, stone walkways, open centre |
| Sun Spire base, ruins | `/CR_Legacy/Playsets/PID_CP_JungleTemple_M_Temple_a` | compact temple with steps and archways |
| Kit of pieces | `/CR_Legacy/Playsets/PID_CP_JungleTemple_Gallery_a` | jungle temple gallery: walls, floors, trim |
| Props kit | `/JungleTemple_Bound/SetupAssets/PID_CP_Props_S_JungleTemple_a` | jungle temple prop gallery, gold accents |
| Bell shrine | `/CR_Legacy/Playsets/PID_CP_JungleTemple_S_Shrine_a` | small shrine, steps, green-topped pillars |
| Stairs | `/CR_Legacy/Playsets/PlaysetProps/PPID_CR_Legacy_JungleTemple_Stairs_W` and `..._Stairs_W_NoSides` | stone stairs, orange trim |
| Mossy stairs | `/CRP_Jungle/SetupAssets/Maps/PPIDs/PPID_CRP_Jungle_BP_Ancients_Stair_W_A` | weathered green stairs |
| Wall fragments | `/CRP_Jungle/SetupAssets/Maps/PPIDs/PPID_CRP_Jungle_BP_Ancients_Brace_A_B_Flip_5a0adfa2` | mossy broken wall piece |
| Village ruins | `/CRP_Jungle/SetupAssets/Maps/PID_CP_Jungle_M_VillageRuins_a` | ruins with wooden platforms |
| Roof pieces | `/Temple_Comp/SetupAssets/Maps/PID_FNEC_Temple_Gallery_c` | stone sanctum roof gallery |
| Floating rocks | `/CR_Legacy/Creative/Maps/Prefabs/Kevin/Large/PPIDs/PPID_CR_Legacy_CP_Cube_Floating_Island_01_aeaa9435` | floating rocky island with grass (its purple underglow is off-palette: hide or recolour) |
| Cliffs | `/FNEC_Nature_Ch6_Comp/SetupAssets/Maps/PPIDs/PPID_FNEC_Nature_Ch6_Comp_FNEC_Hermes_Cliff_Default_Large_A_B_NoRVT_f25cd62a` | rocky cliff with grassy top (undersides of floating pieces) |
| Rocks | `/FortniteFoliage/Meshes/CP_CH4_Rock_Boulder_Small_C_01` | small boulder (StaticMesh) |
| Distant hills | `/FNEC_Biome_Assets/SetupAssets/Meshes/Vista/FNEC_SM_Biomes_VistaHills_A` | vista hills (StaticMesh), far below or far away |
| Podium gold | `/CR_Legacy/Playsets/PlaysetProps/PPID_CR_Legacy_CP_ArtDeco_Gold_Bar_Pile` | pile of gold bars |
| Burst effect | `/Game/Effects/Niagara/Systems/CosmeticTemplates/Emote/PropSpawn/NS_Default_PropSpawn` | glowing burst: respawn poof, checkpoint burst |

Not to use: the pink-trimmed "Fortilla" floating floors (off palette); `PID_Collectibles_Object_V2` (it is a device).

## Still to find (search queries to start from)

| For | Query | If nothing fits |
| --- | --- | --- |
| Waterfalls off the edges | "waterfall", "water cascade niagara" | a Niagara system made in the build |
| Vines, moss, jungle plants | "hanging vines jungle", "fern bush tropical" | skip near the path |
| Logs for swing hazards | "log wooden beam", "tree trunk fallen" | a stone block from the temple kit |
| Spikes | "spikes", "spike floor", "thorns" | made: geometry toolset cones + trap red material |
| Bell | "bell", "gong", "temple bell" | made: geometry toolset (lathe/cylinder + sphere) + gold material |
| Banners and flags | "banner cloth temple", "flag" | made: a plane mesh + gold material, or Niagara |
| Clouds below | "cloud", "sky clouds", sky atmosphere cloud settings | a large plane with a soft cloud material |
| Sounds | AssetToolset search for "coin", "chime", "bell", "whoosh", "jungle ambience" in Fortnite content | MetaSounds made in the build (AUDIO-FX.md) |
| Music | AssetToolset search for music loops in Fortnite content | ask Ed (a Fab audio pack or the Audio Player's library) |

## Made in the build

| Asset | How |
| --- | --- |
| `SM_FG_Coin` | geometry toolset: a cylinder about 80 cm across, 10 cm thick, bevelled; a raised star on each face if the toolset allows. Saved as a StaticMesh. |
| `MI_FG_Gold` | material instance (ART-DIRECTION.md, Materials). |
| `MI_FG_TrapRed` | material instance, red with orange bands. |
| `MI_FG_Sandstone` | only if a blockout mesh survives: sandstone tint. |
| `NS_FG_CoinSparkle` | Niagara: small gold sparkles orbiting the coin; a burst when taken. |
| `NS_FG_CheckpointFlag` | Niagara: a gold column of light that rises when a checkpoint counts. |
| `MS_FG_*` | MetaSounds (AUDIO-FX.md) where no library sound fits. |
| `WBP_FG_*` | the UMG widgets (UI-AND-LOBBY.md). |

## Fab, for Ed to decide (not bought)

Found on Fab on 14 Dec 2026 (search "stylized platformer obstacle"); all **paid**, and their listings show a
"UEFN - Reference only" licence besides Personal and Professional, so Ed should check the licence before buying:

- Platformer Deathrun - Low Poly 3D Models Pack (ithappy): https://www.fab.com/listings/edab8b1f-1c65-4acf-8bec-e51b690699f0
- Stylized Lost Cave (StylArts): https://www.fab.com/listings/4cf6702a-7261-492b-8b10-bf88fda180fc

The build must not depend on them: the library list above is enough for a finished look.

## Budget

- Check `ValkyrieFortniteToolset.MemoryCalculationToolset` after `level-art` and again at the end; the island must be
  under its publishing memory budget with at least 15% to spare. Check `ValkyrieEditor.ValkyrieProjectSize` too.
- Playsets bring everything in them: delete pieces you placed and do not need.
