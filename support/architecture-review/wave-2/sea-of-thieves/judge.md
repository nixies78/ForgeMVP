# Sea of Thieves: judge's review (wave 2)

**Better layout: Haiku, narrowly (26 to 25 of 35).** Both files have 0 errors and all their scenarios pass (Haiku 9 of 9, Gemini 6 of 6), with every content table tuned.

**Haiku** is thin but accurate. It covers cannons (with a real cost and cooldown), plank repairs, digging, the shop, respawning, a Tall Tale and instances. Every refusal it shows is real, and its 5/50 "strains" matches the model. It gets the view wrong (third-person) and respawns you at an outpost. It also says selling and a crew limit are impossible, which links and the groups module disprove.

**Gemini** covers far more: the voyage vote, a sale built from links, a repeating flood timer with plank repair, Skeleton Fort waves, a crew with ranks, storms and instances. It found the deepest fault: Revive never fires for a knocked-down entity. But it also:
- invents a knockdown-and-revive system and Tall Tale lockouts, neither of which the game has;
- stores reputation where it is wiped at the end of each session;
- pays every player on the server and lets the whole server vote;
- rates the game "fits" at 78% while sailing has no effect at all.

## Top disagreements
- **Death:** Haiku has no revive, which is right. Gemini's respawn on the ship is closer to the game.
- **Ship damage:** Gemini's flood timer shows the model can sink a ship by water if you build it by hand. Haiku uses a health bar.
- **Score:** Haiku 5/50, Gemini 7.5/78. I put it at 5/55.

## What both missed (judge's probes)
- **Crew voyages:** objectives are per player or for everyone. Dealing "all" gives the voyage to rival crews too.
- **Leaving:** when a crew leaves the shared world, its ship and hold stay behind.
- **Respawn:** SpawnEntity accepts a ship that has sunk as the respawn point.
- **Revive:** a revived pirate stays at 0 health and can then never be hurt.
- **Healing:** an and/or precedence slip in zero-health means healing a downed entity kills it.
- **Repair credit:** item-use effects name the planks, not the pirate, as the source.
- **Time skips:** jumping several days rolls the weather once.

## Merged verdict: 5/10, 55%, strains
The model fits combat, interaction, the shop, groups, voting, waves and instances. It strains on the game's core:
- sailing (no effects, no crew stations, no walking on a moving deck);
- holes and water;
- voyages owned by a crew;
- selling;
- reputation levels;
- local weather.

17 verified gaps (9 involve the judge). Two need real extensions: a crewed ship, and hull water.
