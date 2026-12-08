# Build the Fortnite native UI kit in UEFN (steps for a UEFN MCP session)

You are given this folder. Read `kit.json` first: it lists every part, size, 9-slice margin, tint role and the HUD layout. The pictures are in `parts/png/` and `masks/png/`. Do not change the art; build the widgets from it.

Before you start, call `describe_tools` (or the equivalent) on the UEFN MCP and use the exact names and arguments it reports. The names below come from notes, not from a checked run.

## Steps

1. **Pick the route.** Prefer Route B (UMG widget blueprints) because it supports 9-slice. If the MCP cannot set a brush to Box with margins, say so and fall back to Route A (Verse UI) with parts baked at fixed sizes.
2. **Name things.** Textures: `T_UIArcade_<Part>_D` (for example `T_UIArcade_Panel_D`). Widgets: `WBP_UIArcade_<Name>`. ASCII letters, digits and underscore only. No spaces.
3. **Import the textures.** For every part in `kit.json` use the MCP texture import (`TextureToolset.ImportFile` in the notes) on `parts/png/<part>.png` (or the mask `masks/png/<part>__<role>.png` when you want tinting). Settings: no mipmaps, never stream, compression type user interface (editor icon). Import the icons from `icons/` the same way, and any ornament file listed under `ornaments`.
4. **Make the colour table.** Read `tokens.json`. Keep the 8 role colours in one place (a widget style or a Verse constants module) so a colour change is one edit.
5. **Build the small widgets first** with the UMG tool set: `WBP_UIArcade_Panel`, `_Strip`, `_Bar` (frame + fill), `_Slot` (slot + slot_ready), `_Button` (normal, hover, pressed), `_Prompt` (keycap + text), `_Marker`, `_Crosshair`, `_DamageFlash`. For each 9-slice part set the brush draw type to Box and enter the margins from `nineSlice` in `kit.json`. Tint mask images with the role colour.
6. **Compose the HUD** `WBP_UIArcade_Hud` from `hudLayout` in `kit.json`: each entry has an anchor (top-left, bottom-centre and so on), an offset from that anchor and a size, all in a 1280x720 frame. Use the anchor and scale the numbers to the real screen. Put the icons next to their bars (health, shield, ammo) and in the objective box (quest, pin).
7. **Compose the menus**: `WBP_UIArcade_PauseMenu` (menu type **slabs**, about 520 px wide, using the dialog part, buttons and divider) and `WBP_UIArcade_Popup` (about 660 px wide, dialog part plus two buttons).
8. **Text.** Use the font look in `fonts.md` (Heavy condensed caps, white with a dark outline and hard drop shadow (Burbank-like). Upper case. Letter spacing about 0.03 em). If the editor does not allow the target font, use the closest available one and say so.
9. **Test.** Add the HUD to the player screen, start a session, and check: bars shrink and grow, the ready slot glow shows, buttons change on hover and press, the damage flash fades, nothing overlaps at 16:9 and 21:9. Fix what is off and report what you changed.
10. **Report back** what worked, what you could not do and what you replaced.

## If something fails

- No Box brush margin through the MCP: use Route A and export each part at the exact size from the SVG (`parts/<part>.svg` scales without loss).
- Colours look wrong: check the texture is set to user interface compression and not treated as sRGB colour twice; masks should be imported as plain white shapes.
- Fonts: see `fonts.md`.

## Not verified

- That a 9-slice (Box margin) brush can be set through the UEFN MCP. UMG widgets and brushes are reachable, but no one has run this kit through it yet. If not, use Route A (Verse UI), where 9-slice does not exist, and bake each size you need.
- That custom fonts can be used for UI text in UEFN. Check which fonts the editor lets you assign. The pack only gives font looks and licences, not font files.
- Texture size limits and the cost of many UI textures on a published island. Keep every texture a power of two where you can and check the memory figure in UEFN.
- Whether the Verse UI route (texture_block) accepts every part (no 9-slice, no opacity on the block). Test one panel first.
- The exact tool and argument names of the UEFN MCP in your build. The steps name them from the notes in the project (UMGToolSet, TextureToolset.ImportFile and so on). Call describe_tools first and use what it reports.
