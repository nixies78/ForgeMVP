# Bellreach — asset list (Fortnite library first)

Part of the spec. **Use Fortnite's own library for everything you can** (Ed, 14 Dec 2026). Order of sources:

1. **Fortnite library** (free, in UEFN, safe to publish). Everything below was found on Ed's editor.
2. **Made in the build**: only what the library lacks (the gold material, a few effects and sounds, the UI).
3. Fab free or owned: only if 1 and 2 cannot do it; say why in BUILD-NOTES.md.
4. Fab paid, AI-generated 3D: not for this build.

Report every asset's source with `request_asset` (the library path as the source). New files in Content/ are
recorded automatically.

## How to find and place them

- **Search**: `SemanticSearchToolset.SemanticSearchToolset.Search` with an **empty classFilter** (that finds playsets
  and playset props, the richest source); a StaticMesh filter mostly finds basic shapes. SoundWave is excluded from
  the search: look for sounds with `EditorToolset.AssetToolset`.
- **Look first**: `SemanticSearchToolset.RenderToolset.RenderAsset`.
- **Place**: `EditorToolset.LevelToolset.AddToSceneFromAsset` with the path. Rotate and stack pieces freely: tilted,
  impossible stacks are the look.
- **Anything that moves** (balloons, cargo, crane jib) needs its StaticMesh on a Scene Graph entity: find the prop's
  mesh (AssetToolset dependencies), add the component class generated for that mesh (ListComponentClasses), then
  fg_mover_component.
- **Budget**: playsets bring everything in them. Delete what you do not use. Check memory after each zone
  (MemoryCalculationToolset); finish with 15% spare.

## By zone (verified paths)

### Start plaza and (1) Sunken Temple

| Asset | Path |
| --- | --- |
| Temple courtyard (start plaza) | `/CR_Legacy/Playsets/PID_CP_JungleTemple_M_Courtyard_a` |
| Temple | `/CR_Legacy/Playsets/PID_CP_JungleTemple_M_Temple_a` |
| Temple kit | `/CR_Legacy/Playsets/PID_CP_JungleTemple_Gallery_a` |
| Temple props | `/JungleTemple_Bound/SetupAssets/PID_CP_Props_S_JungleTemple_a` |
| Shrine | `/CR_Legacy/Playsets/PID_CP_JungleTemple_S_Shrine_a` |
| Stairs | `/CR_Legacy/Playsets/PlaysetProps/PPID_CR_Legacy_JungleTemple_Stairs_W` |
| Mossy stairs | `/CRP_Jungle/SetupAssets/Maps/PPIDs/PPID_CRP_Jungle_BP_Ancients_Stair_W_A` |
| Broken wall | `/CRP_Jungle/SetupAssets/Maps/PPIDs/PPID_CRP_Jungle_BP_Ancients_Brace_A_B_Flip_5a0adfa2` |
| Village ruins | `/CRP_Jungle/SetupAssets/Maps/PID_CP_Jungle_M_VillageRuins_a` |

### (2) Tumbled Village

| Asset | Path |
| --- | --- |
| Village houses | `/CitadelVillage_Bound/SetupAssets/PID_CP_CitadelVillage_Building_b`, `..._Building_d` |
| Cottage | `/CRP_CitadelVillage/SetupAssets/Maps/PID_CP_CitadelVillage_Building_c` |
| Village gallery (red roofs, turret) | `/CRP_CitadelVillage/SetupAssets/Maps/PID_CP_CVillage_Gallery_b2` |
| Roof pieces | `/CRP_CitadelVillage/SetupAssets/Maps/PPIDs/PPID_CRP_CitadelVillage_Asteria_AmberForestTown_Roof_O_76e26768`, `..._Roof_Top_A_02_83a0369c` |
| Red-tile roof tops | `/CR_Legacy/Playsets/PlaysetProps/PPID_CR_Legacy_BP_WV_Tudor_Tall_Roof_Wall_Top_22efc27c` |

### (3) Shipwreck Rigging

| Asset | Path |
| --- | --- |
| Pirate ship | `/CR_Legacy/Playsets/PID_CP_Pirates_XL_Ship_a` |
| Masts | `/CR_Legacy/Playsets/PlaysetProps/PPID_CR_Legacy_PirateShip_Mast_S`, `..._Mast_M` |
| Tall mast | `/CR_Legacy/Creative/Maps/Prefabs/Pirates/XLarge/PPIDs/PPID_CR_Legacy_PirateShip_Mast_L_5d6ee2bf` |
| Rigging | `/CR_Legacy/Creative/Maps/Prefabs/Pirates/XLarge/PPIDs/PPID_CR_Legacy_Pirate_Ship_Rigging_CP_8ca0a531` |

### (4) Crane Yard

| Asset | Path |
| --- | --- |
| Crane tower | `/OilRig_Comp/SetupAssets/Maps/PPIDs/PPID_OilRig_Comp_BP_Construction_LargeCraneVertical_A_db782865` |
| Scaffolding | `/CR_Legacy/Playsets/PlaysetProps/PPID_CR_Legacy_Concert_Scaffolding_Mid`, `..._Concert_Scaffolding_Cube_a3cc91e8`, `..._Concert_Scaffolding_Horizontal_End_4e9d48ce` |
| Pipes | `/CR_Legacy/Playsets/PlaysetProps/PPID_CR_Legacy_Pipe01_77abb8df`, `..._Pipe03_bb4e9294`, `..._MilitaryBase_Pipe_Triple_bfde6c78` |

### (5) Balloon Drift

| Asset | Path |
| --- | --- |
| Hot-air balloons | `/RWood_Comp/SetupAssets/Maps/PPIDs/PPID_RWood_Comp_FNEC_HotAirBalloon_A_d8918dec`, `..._B_18ed91c7`, `..._C_c08881d1` |
| More balloons | `/CRP_CondoCanyon/SetupAssets/Maps/PPIDs/PPID_CRP_CondoCanyon_CP_Artemis_Airborne_Balloon_A_7a5ac929` |
| Blimp | `/CRG_Props/SetupAssets/Maps/PPIDs/PPID_CRG_Props_Artemis_Celebration_InflatableBlimp_A_5aa0a7b6` |

### (6) The Sky Temple and summit

| Asset | Path |
| --- | --- |
| Floating island | `/CR_Legacy/Creative/Maps/Prefabs/Kevin/Large/PPIDs/PPID_CR_Legacy_CP_Cube_Floating_Island_01_aeaa9435` (hide its purple underglow) |
| Cliff undersides | `/FNEC_Nature_Ch6_Comp/SetupAssets/Maps/PPIDs/PPID_FNEC_Nature_Ch6_Comp_FNEC_Hermes_Cliff_Default_Large_A_B_NoRVT_f25cd62a` |
| Temple roof pieces | `/Temple_Comp/SetupAssets/Maps/PID_FNEC_Temple_Gallery_c` |
| **The bell** | `/CR_Legacy/Playsets/PlaysetProps/PPID_CR_Legacy_ChurchBell_cb66d2eb` (golden; or `PPID_CR_Legacy_ChurchBell`, bronze) |
| Summit gold | `/CR_Legacy/Playsets/PlaysetProps/PPID_CR_Legacy_CP_ArtDeco_Gold_Bar_Pile` |

### Everywhere

| Asset | Path |
| --- | --- |
| Rocks | `/FortniteFoliage/Meshes/CP_CH4_Rock_Boulder_Small_C_01` |
| Distant hills (far below, through the clouds) | `/FNEC_Biome_Assets/SetupAssets/Meshes/Vista/FNEC_SM_Biomes_VistaHills_A` |
| Burst effect (banner reached, back at banner) | `/Game/Effects/Niagara/Systems/CosmeticTemplates/Emote/PropSpawn/NS_Default_PropSpawn` |

## Still to find (queries to start from)

Banners and flags ("banner cloth", "flag pole"), vines ("hanging vines"), waterfalls ("waterfall"), cargo and crates
("cargo net crate", "barrel"), clouds ("cloud"), sounds (AssetToolset: "wind", "bell", "chime", "creak", "rope",
"steam"). If the library has nothing that fits: make it (below) and say so.

## Made in the build (only these)

| Asset | How |
| --- | --- |
| `MI_FG_Gold` | material instance: metallic 1, roughness 0.25, #FFD93D, small emissive (the bell, banner emblems) |
| `NS_FG_BannerGlow` | Niagara: a soft gold column when a banner is reached |
| `NS_FG_BellRing` | Niagara: gold rings and sparks from the bell |
| `MS_FG_*` | MetaSounds only where no library sound fits (AUDIO-FX.md) |
| `WBP_FG_*` | the UMG widgets (UI-AND-LOBBY.md) |
