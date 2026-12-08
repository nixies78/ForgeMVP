# Storybook ornate - UI kit pack

Parchment panels in wooden and brass frames with curled corners, fat wooden bars with brass caps, scroll-shaped menus and round brass slots.

Made by ForgeStyleLab. Colour set: **Sunset Warm**. Shape language: **In between**.

## What is in this folder

- `parts/` the 17 building blocks as SVG (`parts/png/` the same as PNG), drawn in the colours above.
- `masks/` the same parts as greyscale masks, one per colour role. Tint a mask with a role colour and you get that part in any colour set. Fixed ink that must not change (outlines, black shadows) stays baked into the mask.
- `icons/` 8 game icons (health, shield, ammo, key, gem, quest, warning, pin), white on transparent: use as masks and tint them.
- `orn_corner.png` ornament masks (tint with the role named in kit.json).
- `kit.json` every part, its size, 9-slice margins, tint roles and mask files, plus the HUD layout (anchors in a 1280x720 frame), menu type, font and colours. **Start here if you are a tool.**
- `tokens.json` the colour roles and their hex values.
- `fonts.md` which font looks to use and the licences.
- `SETUP-FOR-UEFN-MCP.md` numbered steps for a UEFN MCP session.
- `verse/` an outline of the Verse UI code (not compiled; see the notes inside).

## Parts

| Part | Source size | 9-slice margin | Tint roles | Used for |
|---|---|---|---|---|
| panel | 256x192 | 30 px | secondary, text | HUD boxes, objective, timer, prompt backing |
| dialog | 320x320 | 44 px | secondary, text | Pause menu and pop-up frame |
| strip | 256x56 | 24 px | secondary, text | Compass strip, timer, prompt pill |
| bar_frame | 384x40 | 22 px | secondary | Bar background and frame (health, shield, ammo) |
| bar_fill | 384x40 | no | main | Bar fill, drawn at full width and cropped to the value |
| slot | 128x128 | no | secondary, text | Ability slot |
| slot_ready | 128x128 | no | accent | Overlay when an ability is ready (glow or ring) |
| map_round | 256x256 | no | secondary, accent | Round minimap frame (transparent hole) |
| map_square | 256x256 | no | secondary | Square minimap frame (transparent hole) |
| button | 256x64 | 24 px | secondary, accent | Button, normal |
| button_hover | 256x64 | 24 px | secondary, accent | Button, hovered or selected |
| button_pressed | 256x64 | 24 px | secondary, accent | Button, pressed |
| keycap | 64x64 | no | secondary | Key prompt cap |
| divider | 256x24 | no | secondary, accent | Divider line between menu sections |
| reticle | 128x128 | no | accent | Crosshair |
| marker | 64x64 | no | secondary, accent, panel | Objective marker |
| damage_flash | 512x288 | no | warning | Screen-edge flash when hurt (fade it with an overlay) |

7 parts are 9-slice: cut the picture into 3x3, keep the corners at their size and stretch the edges and middle. The margin is in pixels at the source size shown.

## Colour roles

- **main** `#E4572E`: main brand colour: fills, bars, big surfaces
- **secondary** `#F3A712`: frames, trims, outlines
- **accent** `#A33B8A`: buttons, highlights, ready states
- **background** `#FFE8CC`: screen-wide dark or light base
- **panel** `#3B1F2B`: panel and card faces
- **text** `#FFF7ED`: text and icon ink
- **warning** `#C1121F`: danger, damage, low health
- **success** `#5BA85B`: positive: done, ready, confirm
- **life** `#e0323c`: hearts and health icons: always red unless you change it (not part of the 8-colour sets)

## How this maps to UEFN

There are two ways to draw UI in UEFN. This kit works with both.

**Route A: Verse UI (code).** Each part becomes a `texture_block` in a Verse widget. Verse UI has no 9-slice and no opacity on a texture block, so import each part at the exact size you need (the SVGs draw crisp at any size: export a PNG at the size you want) and tint with the colour tokens only where the texture is a mask.

**Route B: UMG widget blueprints (WBP).** Build widgets in the editor with brushes. 9-slice works here by setting the brush draw type to Box and entering the margins above. This is the closer fit for this kit.

| Kit part | UMG widget | Suggested widget blueprint |
|---|---|---|
| panel, dialog, strip | Border (or Image) with a Brush set to Box draw-as and the margins above | WBP_..._Panel, _Dialog, _Strip |
| bar_frame + bar_fill | Overlay: bar_frame image under, bar_fill image over, fill cropped by a Progress Bar (or a Size Box with a clip) | WBP_..._Bar |
| slot, slot_ready | Overlay of two Images; show slot_ready when the ability is ready | WBP_..._Slot |
| map_round, map_square | Image over the map render; the middle is transparent | WBP_..._Map |
| button, button_hover, button_pressed | Button with the three images in its Normal, Hovered and Pressed styles (Box margins above) | WBP_..._Button |
| keycap, marker, reticle, divider | Plain Image widgets | WBP_..._Prompt, _Marker, _Crosshair |
| damage_flash | Full-screen Image at low opacity, faded up and down when the player is hurt | WBP_..._DamageFlash |
| icons | Image widgets with the icon as the texture and a colour tint from the text role | inside the HUD widgets |

## Using the masks for tinting

Import each mask as a texture. In the widget set the image Color and Opacity to the role hex from `tokens.json`. One mask texture then serves every colour set, and a colour change is a one-line edit. Where a part has two or more roles (for example panel face and frame), stack the masks in one overlay, one image per role.

## What could not be checked

- That a 9-slice (Box margin) brush can be set through the UEFN MCP. UMG widgets and brushes are reachable, but no one has run this kit through it yet. If not, use Route A (Verse UI), where 9-slice does not exist, and bake each size you need.
- That custom fonts can be used for UI text in UEFN. Check which fonts the editor lets you assign. The pack only gives font looks and licences, not font files.
- Texture size limits and the cost of many UI textures on a published island. Keep every texture a power of two where you can and check the memory figure in UEFN.
- Whether the Verse UI route (texture_block) accepts every part (no 9-slice, no opacity on the block). Test one panel first.
- The exact tool and argument names of the UEFN MCP in your build. The steps name them from the notes in the project (UMGToolSet, TextureToolset.ImportFile and so on). Call describe_tools first and use what it reports.

## Fonts

See `fonts.md`. The preview in ForgeStyleLab uses fonts installed on Windows as stand-ins; the target fonts are open-licence.

## Layout in this kit

framed boxes in the corners, round brass slots in a row, scroll menu. Exact anchors and sizes are in `kit.json` under `hudLayout`. Menu type: **scroll**, pause window about 440 px wide; pop-up about 640 px wide.
