# Minecraft: judge's verdict (cheap-model trial)

**Better layout: Gemini (29/35) over Haiku (27/35).**

I re-ran both through the checker myself. Both have 0 errors, every scenario passes and every content table is
tuned. Gemini also has one Godot hidden-info warning.

**Why Gemini wins.** It covers much more of the game: smelting machines, placed structures, weather and sunlight
burn, hunger regeneration and starvation, armour and resistances, loot and XP, bed respawn, dimensions, the dragon
win and logout persistence. It also has the right server settings (save on the server, a shared world). It found
real core faults: GenerateChunk has no effect, RunMachines drifts in floating point (a 10 s smelt takes 11 s),
RunBlockUpdates ignores its tick, and nothing checks reach. Its weak spot is the score. It reports 78% with
0 extensions, but it gets 0 only by leaving light out, and it relies on a GenerateChunk link that does nothing.

**Why Haiku is close.** Its layout is narrower but more honest. It alone saw that abilities never apply
AbilityDefs.effects, and its light extension is the one extension this game really needs. Two claims were
overstated: that "flows" gives water for free (it does not), and that respawn has no place (Revive plus Teleport
works).

## Top disagreements
- **Light**: Haiku is right. Voxel light cannot be expressed in v1.2.
- **Score**: Haiku 55%, Gemini 78%. Merged: 64%.
- **Water and redstone**: only falling sand is built in. Flow and power need per-block trigger links.
- **Bed respawn**: it works through a link, so it is a low gap, not a missing feature.

## What both missed (judge-found)
- procgen claims to watch players and generate ahead (GenDefs.generateAhead), but it has no reaction. Both
  hand-wrote chunk-follow links, and Haiku's hard-codes player p1.
- BlockDefs.drops is never read by core. Both wrote their own drop link.
- PlaceBlock hard-codes a chunk size of 16 and ignores GenDefs.chunkSize.
- Neither layout drove water flow or redstone in any scenario.

## Claims checked
I checked 25 claims: 13 true, 10 partly true, 2 false. The false ones are Gemini's "homes.location forces
SubViewports" and Haiku's "flows gives water for free".

## Merged verdict
**6/10, fit 64%, fits with one extension (light).** There are 20 verified gaps (3 found by the judge). The high
ones are no light, instant mining with no tool tiers, the no-op GenerateChunk, and no hostile spawn rule.
