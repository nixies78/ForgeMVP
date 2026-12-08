# Style merge (2026-12-07)

The ForgeStyleLab style-and-feel questions are merged into the MVP route, so nothing is asked twice.

## Final question order (Part 2, How it looks)
1. Setting  2. Tone (the guide's own, unchanged)
3. Art style family  4. Art style  (a family or style with one choice left is skipped; a brand sets them)
5. **Colours** - 49 palettes (suggested for the game, simple choices, the rest), or **Make my own**
6. How it looks (cards, each with a best guess): Light, Characters, World, **UI style**, HUD, HUD contents, Finish
7. **Minimap kind** - only when Minimap is ticked in HUD contents, asked once

New screens: Colours (rebuilt), UI style (the old Menus page), Minimap = 1 new route (`#/minimap`). The lab's 11 duplicate Style
screens are gone: their answers are derived by lookup tables in `public/data/library/style.json` (setting -> kind of backdrop,
art style -> pictured look and browser grade, camera -> angle and character, tone/setting/art style -> UI kit and palette guess).

## Decisions
- Sound mood is derived from Tone and not asked.
- The picture panel sits beside Colours, UI style and Minimap, not beside art family/style, tone or setting.
- Pictures are layered in the browser: backdrop (no UI) + character overlay + UI kit (code) + palette tint. Never a picture per UI combination.
- Palettes carry eight roles (main, secondary, accent, background, UI panel, text, warning, success) plus a red health token.
  Old six-colour palette ids still load; old menu ids map to a kit.
- Make my own: ColorHarmony maths ported to `public/js/style/harmony.js` (no server dependency). Saved as `paletteOwn` (8 hex) and
  `paletteMade` (`rule|#BASE|ryb`), in the share link, the document and the kit pack.
- `public/js/style/kit/*` is vendored lab code that uses innerHTML on fixed data; the guide screens themselves use the safe `h()` builder.

## Pictures
`.local/style-pics` (git-ignored) holds the generators. 20 proof pictures exist; `tools/build-scene-manifest.mjs` writes
`public/scenes/manifest.json`. Until the full set (about 310 more, about $9.30 via GenMedia) is made, the panel shows the nearest
picture and says so in its caption.
