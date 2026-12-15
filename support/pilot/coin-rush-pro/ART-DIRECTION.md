# Coin Rush: Sky Temple — art direction

Part of the spec. Where `GDD.md` section 3 (Art style) differs from this file, this file wins: the guide's generator
mixed its library text for "jungle" (a dark rainforest under a canopy) into the creator's choices. This game is
**sunny ruins in the sky**, not a dark jungle floor.

## The picture in one line

A ruined sandstone temple, broken into pieces that float above a sea of golden cloud at the end of the day, with a
golden bell shining on top of the tallest spire.

## Rules every screen must pass

1. **Readable first.** Safe path = warm sandstone (beige, orange trim). Danger = red and orange (spikes, sweeper arms
   painted with red bands, logs with red ends). Goals = gold and glowing (coins, checkpoint flags, the bell). Nothing
   else in the level uses saturated red or glowing gold.
2. **The bell is always in sight.** From every checkpoint, the bell on the Sun Spire is on screen when the player faces
   the course. Check it with a screenshot at each checkpoint (QUALITY-GATE.md).
3. **No grey.** No untextured block, default grid or BasicShapes mesh anywhere a player can see. Blockout meshes are
   replaced or given a sandstone or moss material before `level-art` is done.
4. **Bright, not murky.** Golden-hour sun from low and to the side of the course direction, so jumps cast long clear
   shadows (shadows help judge landings). Light fog only in the distance, to separate the floating pieces in depth.
5. **Dense where players look, light where they don't.** Dress the edges of the path and the landing spots; keep the
   path itself clean. Spend memory on what is near the path.

## Palette (from the guide: Warm Sunset)

| Use | Colour | Where |
| --- | --- | --- |
| Main | #FF7B54 | trap paint, UI headers |
| Secondary | #FFB26B | sandstone trim, panel trim |
| Accent / gold | #FFD93D | coins, bell, checkpoint flags, the Play button |
| Background | #2B1B2E | UI panels' darkest tone, sky top at dusk |
| UI panel | #3A2538 | HUD boxes, menu panels (80% opacity) |
| Text | #FFF1E6 | all UI text |
| Warning | #FF5C5C | "back to checkpoint" flash |
| Success | #7BD389 | checkpoint reached, finish |

## Materials

- **Sandstone** (floors, steps, walls): the jungle temple kit's own materials. Where a blockout piece stays, give it a
  material instance of a sandstone or Fortnite stone master with the kit's colours.
- **Moss and vines**: on edges and walls, never on landing surfaces (players should not wonder if moss is slippery).
- **Gold** (coins, bell, trim on checkpoints): a material instance with metallic 1, roughness 0.25, base #FFD93D and a
  small emissive (about 2) so it glows in shade. Make it once (`MI_FG_Gold`) and reuse it.
- **Trap red**: a material instance with base #FF5C5C and orange #FF7B54 bands where the material allows.
- **Cloud sea**: a large plane or the sky's cloud layer far below the course, warm-lit; the course must not look like it
  hangs over nothing.

## Lighting

- Directional light (sun) low, warm (around 3500 K), from behind the start looking toward the spire, slightly to one
  side, so the spire is rim-lit and the bell catches the light.
- Sky light and atmosphere tuned warm; light exponential height fog far below the course.
- Small point lights (warm) in the lobby courtyard and around the bell, and a glow under each checkpoint flag.
- Fixed time of day. No night.

## Camera and characters

- Fortnite's own third-person camera and characters in their own outfits. No custom characters.

## Proof

The `level-art` and `polish` stages end with the screenshots QUALITY-GATE.md asks for, taken in a play session from
the player's view, and compared against this file line by line.
