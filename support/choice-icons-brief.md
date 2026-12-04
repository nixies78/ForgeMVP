# Choice icons: brief for the Reel Image Forge

For the image tool in `C:\VibeCoding\MassIconGeneration`. The guided flow in ForgeMVP needs a picture on every
**choice card**: the cards a player clicks, not the question at the top. The picture sits in the card's top-right
corner, so it shows at about 64-96 px.

The question icons made earlier (`data/questions.source.json`, one per question) were the wrong target. Keep them,
but this set is separate: **one icon per choice**.

## What to make: 72 icons

| Set | Count | File name | Where it shows |
|---|---|---|---|
| Categories | 10 | `c-<categoryId>.webp` | "What type of game do you want to make?" |
| Answers | 62 | `a-<qId>-<value>.webp` | each answer button on the 28 question screens |

The IDs and values below come from ForgeMVP `public/data/uefn_device_logic.json` (`meta.game_categories`, and
`game_types[*].questions[*].options[*].value`). Use them exactly: the site finds the file from them.

The game type cards ("Which one exactly?", 23 researched, 97 in all) are **not** in this round. Ask the owner first
if you think they should be.

## How to draw them

- **The same style and kit as the reel icons and the question icons.** Flat logos in three colours (dark `#3B1F5C`,
  main `#C8102E`, light `#F4EDE4`). Transparent 512 × 512 WebP plus the three alpha masks (`.mask-dark`,
  `.mask-main`, `.mask-light`), so `reel-icon.css` / `reel-icon.js` can recolour them.
- **Simple enough to read at 64 px.** One clear subject, a bold silhouette and few small details. They sit on a
  card next to text, so they're smaller than the reel icons.
- **No words, letters or numbers.** Show "1v1", "2v2", "Duos" and so on with pawn counts, not digits.
- **No money.** No coins, banknotes, V-Bucks or gold bars. Draw Tycoon "currency" as gems or crates, as the question
  icons did.
- **No real brands, characters or logos**, and no Fortnite characters. Use the round game pawns the question icons
  use for players.
- **Each answer pictures that answer, in the context of its question.** About half the answers are a bare "Yes" or
  "No". Never draw a generic tick or cross. Draw what that choice means for the game: for `reboot`, "yes" is a
  pawn being lifted back up by a teammate, and "no" is a pawn left on a spectator bench. A player should be able to
  tell which answer is which from the picture alone.
- **The answers to one question look like a set.** Use the same motif or scene, changed to show each answer, so
  the two or three cards on one screen read as alternatives. Reuse the question icon's motif where it helps
  (`questions.source.json` has its `subject`).
- **Categories picture the whole genre** in one emblem, using the description below, e.g. a crossed sword and
  blaster for Combat.

## Workflow

1. Add the 72 items to a new source file, `data/choices.source.json`, in the same shape as
   `questions.source.json`. Each item gets `id` (the file name without `.webp`), `kind` (`category` or `answer`),
   `group`, its label, the question it belongs to, and a written `subject` (the picture brief) that follows the
   rules above. Show it in a new **Choices** reel.
2. **Before generating everything, make a sample** and show it to the owner: the 10 categories, plus the answers
   for `reboot`, `size`, `traversal` and `currency_source`. Generating costs money, so wait for their go-ahead
   before doing the rest.
3. Export the set as a handoff folder in ForgeMVP, `choice-icons-handoff/`, laid out like `question-icons-handoff/`:
   - `HANDOFF.md`
   - `demo.html`
   - `reel-icon.css` and `reel-icon.js`
   - `_media/choice-icons/icons.json`
   - `_media/choice-icons/categories/` and `_media/choice-icons/answers/`

   In `icons.json`, give each item its `kind`, its `categoryId` or `qId` + `value`, the label, and its paths:
   `/concepts/_media/choice-icons/...`.

## The list

### Categories (10)

| File | Category | Description |
|---|---|---|
| `c-combat` | Combat | Fight players or enemies using weapons, abilities, or melee combat. |
| `c-survival_horror` | Survival & Horror | Stay alive against enemies, hazards, limited resources, or a pursuing threat. |
| `c-adventure_rpg` | Adventure & RPG | Explore a world, complete quests, grow stronger, and progress through an adventure. |
| `c-social_roleplay` | Social & Roleplay | Socialise, express an identity, or create player-led stories. |
| `c-sim_tycoon` | Simulation & Tycoon | Earn, build, collect, manage, and optimise systems over time. |
| `c-platforming` | Platforming & Movement | Complete courses using jumping, traversal, timing, and precision. |
| `c-puzzle_mystery` | Puzzle & Mystery | Progress by solving clues, mechanisms, or logical challenges. |
| `c-party_minigames` | Party & Minigames | Play short, replayable multiplayer rounds with simple rules. |
| `c-sports_racing` | Sports & Racing | Compete through vehicles, sports rules, laps, scores, or timed performance. |
| `c-strategy_defense` | Strategy & Defense | Win through planning, positioning, placement, and resource decisions. |

### Answers (62), grouped by question

| Question (qId) | File | Answer |
|---|---|---|
| Free-for-all, or team-based? (`team_mode`) | `a-team_mode-ffa` | Free-for-all |
| | `a-team_mode-teams` | Team-based |
| Fixed loadout, or scavenge weapons from the map? (`loadout`) | `a-loadout-fixed` | Fixed loadout |
| | `a-loadout-scavenge` | Scavenge from the map |
| Do eliminated players respawn, or are they out for the round? (`respawns`) | `a-respawns-respawn` | Respawns allowed |
| | `a-respawns-out` | Out for the round |
| Fixed map boundary, or a shrinking storm/zone? (`zone`) | `a-zone-fixed` | Fixed boundary |
| | `a-zone-shrinking` | Shrinking zone/storm |
| What squad size? (`squad_size`) | `a-squad_size-solo` | Solos |
| | `a-squad_size-duo` | Duos |
| | `a-squad_size-squad` | Full squads |
| Allow teammates to be revived/rebooted? (`reboot`) | `a-reboot-yes` | Yes |
| | `a-reboot-no` | No |
| Single round decider, or best-of-series? (`rounds`) | `a-rounds-single` | Single round |
| | `a-rounds-series` | Best-of-series |
| What team size? (`size`) | `a-size-1v1` | 1v1 |
| | `a-size-2v2` | 2v2 |
| | `a-size-squad` | Larger squads |
| Infinite building materials, or a limited supply? (`materials`) | `a-materials-infinite` | Infinite |
| | `a-materials-limited` | Limited |
| Locked-door puzzles/clues? (`puzzles`) | `a-puzzles-yes` | Yes, puzzles |
| | `a-puzzles-no` | No puzzles |
| Narrative dialogue/clues delivered to the player? (`narrative`) | `a-narrative-yes` | Yes |
| | `a-narrative-no` | No |
| A monster/chaser NPC that hunts the player? (`chaser`) | `a-chaser-yes` | Yes |
| | `a-chaser-no` | No, puzzles/atmosphere only |
| Does the adventure include combat encounters? (`combat`) | `a-combat-yes` | Yes |
| | `a-combat-no` | No, exploration/story only |
| Shops/economy for gear or upgrades? (`economy`) | `a-economy-yes` | Yes |
| | `a-economy-no` | No |
| Areas gated behind keys, quests, or progression? (`gating`) | `a-gating-yes` | Yes |
| | `a-gating-no` | No, open world |
| Progress persists across sessions (save/load)? (`persistence`) | `a-persistence-yes` | Yes |
| | `a-persistence-no` | No, single-session only |
| How do players earn currency? (`currency_source`) | `a-currency_source-idle` | Idle generation over time |
| | `a-currency_source-collect` | Collecting resources |
| | `a-currency_source-combat` | Combat / eliminations |
| How do players spend currency? (`shop`) | `a-shop-vending` | Vending Machine shop |
| | `a-shop-custom` | Custom upgrade buttons |
| Do upgrades physically expand the base? (`base_expansion`) | `a-base_expansion-yes` | Yes, base changes physically |
| | `a-base_expansion-no` | No, only stat/loadout upgrades |
| Win by reaching a goal first, or highest at time limit? (`win_condition`) | `a-win_condition-goal` | First to reach a goal |
| | `a-win_condition-timelimit` | Highest total at time limit |
| Any special traversal mechanics? (`traversal`) | `a-traversal-none` | No, just jumping |
| | `a-traversal-rails` | Grind rails / vines |
| | `a-traversal-boost` | Boost pads / launchers |
| | `a-traversal-reset` | Teleport back to checkpoint on fail |
| Give hiders a head-start? (`hide_time`) | `a-hide_time-yes` | Yes, head-start |
| | `a-hide_time-no` | No, release together |
| Seekers get a weapon, or melee/interact only? (`seeker_weapon`) | `a-seeker_weapon-weapon` | Give seekers a weapon |
| | `a-seeker_weapon-melee` | Melee/interact only |
| Show on-screen round instructions? (`instructions`) | `a-instructions-yes` | Yes |
| | `a-instructions-no` | No |
| Vehicle-based race, or on-foot? (`vehicle_type`) | `a-vehicle_type-vehicle` | Vehicle-based |
| | `a-vehicle_type-onfoot` | On-foot |
| Speed boosts or hazards along the track? (`boosts`) | `a-boosts-boosts` | Yes, boosts |
| | `a-boosts-hazards` | Yes, hazards |
| | `a-boosts-none` | No, clean track |
| Does the vehicle need fuel management? (`fuel`) | `a-fuel-yes` | Yes |
| | `a-fuel-no` | No |
| Fixed number of laps, or point-to-point? (`format`) | `a-format-laps` | Fixed laps |
| | `a-format-pointtopoint` | Point-to-point |
