# Fortnite native - UI kit pack

This is what Fortnite shows by default, so nothing needs to be built; leave the HUD as it is. An exact copy of the standard in-game HUD: bold white outlined text, a small square minimap with compass top right, shield over health bars with numbers, a numbered hotbar with materials and build pieces bottom right.

Made by ForgeStyleLab. Colour set: **Bright Pop**. Shape language: **In between**.

## What is in this folder

- `parts/` the 17 building blocks as SVG (`parts/png/` the same as PNG), drawn in the colours above.
- `masks/` the same parts as greyscale masks, one per colour role. Tint a mask with a role colour and you get that part in any colour set. Fixed ink that must not change (outlines, black shadows) stays baked into the mask.
- `icons/` 8 game icons (health, shield, ammo, key, gem, quest, warning, pin), white on transparent: use as masks and tint them.
- `kit.json` every part, its size, 9-slice margins, tint roles and mask files, plus the HUD layout (anchors in a 1280x720 frame), menu type, font and colours. **Start here if you are a tool.**
- `tokens.json` the colour roles and their hex values.
- `fonts.md` which font looks to use and the licences.
- `SETUP-FOR-UEFN-MCP.md` numbered steps for a UEFN MCP session.
- `verse/` an outline of the Verse UI code (not compiled; see the notes inside).

## Parts

| Part | Source size | 9-slice margin | Tint roles | Used for |
|---|---|---|---|---|
| panel | 256x192 | 22 px | panel | HUD boxes, objective, timer, prompt backing |
| dialog | 320x320 | 28 px | accent, panel | Pause menu and pop-up frame |
| strip | 256x56 | 22 px | panel | Compass strip, timer, prompt pill |
| bar_frame | 384x40 | 20 px |  | Bar background and frame (health, shield, ammo) |
| bar_fill | 384x40 | no | main | Bar fill, drawn at full width and cropped to the value |
| slot | 128x128 | no | panel | Ability slot |
| slot_ready | 128x128 | no | accent | Overlay when an ability is ready (glow or ring) |
| map_round | 256x256 | no |  | Round minimap frame (transparent hole) |
| map_square | 256x256 | no |  | Square minimap frame (transparent hole) |
| button | 256x64 | 24 px | accent | Button, normal |
| button_hover | 256x64 | 24 px | accent | Button, hovered or selected |
| button_pressed | 256x64 | 24 px | accent | Button, pressed |
| keycap | 64x64 | no | text | Key prompt cap |
| divider | 256x24 | no | accent | Divider line between menu sections |
| reticle | 128x128 | no |  | Crosshair |
| marker | 64x64 | no | accent | Objective marker |
| damage_flash | 512x288 | no | warning | Screen-edge flash when hurt (fade it with an overlay) |

7 parts are 9-slice: cut the picture into 3x3, keep the corners at their size and stretch the edges and middle. The margin is in pixels at the source size shown.

## Colour roles

- **main** `#2F80ED`: main brand colour: fills, bars, big surfaces
- **secondary** `#F2C94C`: frames, trims, outlines
- **accent** `#FF6B35`: buttons, highlights, ready states
- **background** `#BFE3FF`: screen-wide dark or light base
- **panel** `#1B2A49`: panel and card faces
- **text** `#FFFFFF`: text and icon ink
- **warning** `#E53935`: danger, damage, low health
- **success** `#2EC46D`: positive: done, ready, confirm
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

## Choosing this kit means no custom UI work

This kit is a copy of what Fortnite already shows by default. UEFN islands run inside Fortnite, so leave the standard HUD as it is and build nothing. The parts in this pack are only for the pop-up and menu screens you may still add. If you want to hide or show pieces of the standard HUD (health and shield, minimap, hotbar, materials, build pieces), the HUD Controller device is the tool for that: it has settings for showing or hiding the standard pieces. UNVERIFIED: the exact setting names, which pieces it can toggle in your UEFN build, and whether it can restyle them. Check the device in the editor before relying on this. The HUD Message, Tracker and Timer devices can add messages, objectives and timers on top (also not checked here).

## What could not be checked

- That a 9-slice (Box margin) brush can be set through the UEFN MCP. UMG widgets and brushes are reachable, but no one has run this kit through it yet. If not, use Route A (Verse UI), where 9-slice does not exist, and bake each size you need.
- That custom fonts can be used for UI text in UEFN. Check which fonts the editor lets you assign. The pack only gives font looks and licences, not font files.
- Texture size limits and the cost of many UI textures on a published island. Keep every texture a power of two where you can and check the memory figure in UEFN.
- Whether the Verse UI route (texture_block) accepts every part (no 9-slice, no opacity on the block). Test one panel first.
- The exact tool and argument names of the UEFN MCP in your build. The steps name them from the notes in the project (UMGToolSet, TextureToolset.ImportFile and so on). Call describe_tools first and use what it reports.

## Fonts

See `fonts.md`. The preview in ForgeStyleLab uses fonts installed on Windows as stand-ins; the target fonts are open-licence.

## Layout in this kit

Fortnite default: compass top centre, minimap top right, shield and health bottom centre, hotbar, materials and build pieces bottom right. Exact anchors and sizes are in `kit.json` under `hudLayout`. Menu type: **slabs**, pause window about 520 px wide; pop-up about 660 px wide.
