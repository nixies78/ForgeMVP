# Tone review: six drafted tones and the new best guesses

Built 2026-12-06 from support/tone-proposal.md, approved by Edward ("1 yes, 2 one page, 3 one tone, 4 yes").
The six new tones are **drafted, not reviewed** (`public/data/library/tones-drafted.json`, source "drafted",
reviewed false), written in the voice of the 13 reviewed tones. A reviewed entry in `tones.json` always wins: to
approve one, move it into `tones.json` with status "reviewed" (or change the text first). The guide and the AI chat
offer them now; the randomiser does not (its hook reel reads reviewed tones only).

## The five families (tone-families.json)

- **Fast and testing:** So fast you barely think, Sweaty and competitive (new), Brutal but fair, Punishing, and proud of it
- **Funny and wild:** Loud and stupid, Chaotic — nobody's in control, Dry and deadpan, Weird, played straight
- **Dark and tense:** Tense, then sudden, Slow and creeping, Cute on the surface
- **Calm and friendly:** Cosy and unhurried, Gentle — you can't really lose, Steady and satisfying (new), Better with friends (new)
- **Big and curious:** Grand and serious, Feel like a hero (new), Full of wonder (new), Quiet and curious (new)

## The six drafted tones

Each tone writes six parts of the design document: the hook line, a pillar, the lighting, "away from the default"
(Fortnite's usual vs ours), a pacing note and the music. The pillar line is also the description on the tone screen.

### Sweaty and competitive (`sweaty-and-competitive`)

| Part | Drafted text |
|---|---|
| Hook line | It is players against players, every round is a test of skill, and getting better is the whole point. |
| Pillar | **Skill shows.** Better players win more, and everyone can see why. Practice pays off round after round. |
| Lighting | Clean, even light with sharp edges and no hiding places in shadow, so every player sees the same fight and nobody wins by the light. |
| Away from the default | Fortnite: Casual, anyone can win. Ours: Competitive, the better player wins. |
| Pacing | Get players back into the next round fast. A short gap to see the result, then straight in again. |
| Music | Driving, punchy music that builds through the round and cuts out for the final moments, with a clear sting for the winner. |

Review: [ ] OK  [ ] Change: ________

### Steady and satisfying (`steady-and-satisfying`)

| Part | Drafted text |
|---|---|
| Hook line | Every few seconds something goes up, and there is always one more upgrade within reach, so players keep saying just one more. |
| Pillar | **Always one more.** There is always a next upgrade in sight, and every one makes a visible difference. |
| Lighting | Warm, bright, even light with no dark corners, so every new machine, upgrade and pile of rewards is easy to see and admire. |
| Away from the default | Fortnite: Rounds that end. Ours: Progress that keeps going up. |
| Pacing | Space the upgrades so a new one comes into reach every minute or so. Never leave a player waiting with nothing to save for. |
| Music | Light, cheerful loops that stay out of the way, with a small, pleasing chime for every purchase and a bigger one for each milestone. |

Review: [ ] OK  [ ] Change: ________

### Better with friends (`better-with-friends`)

| Part | Drafted text |
|---|---|
| Hook line | The people you play with matter more than the score, so the game gives friends reasons to gather, chat and do things together. |
| Pillar | **Together first.** Everything is easier, funnier or only possible with someone else. Playing alone works, but playing together is the point. |
| Lighting | Friendly, warm light with gathering spots lit a little brighter, so players drift towards each other without being told. |
| Away from the default | Fortnite: Every player for themselves. Ours: Friends first, the score second. |
| Pacing | Leave room between activities for players to hang out. Not every minute needs a goal. |
| Music | Easy-going music that sits under conversation rather than over it, with a cheerful cue when a group finishes something together. |

Review: [ ] OK  [ ] Change: ________

### Feel like a hero (`feel-like-a-hero`)

| Part | Drafted text |
|---|---|
| Hook line | Players start strong and get stronger, and the game keeps handing them moments to show it off. |
| Pillar | **Power to show off.** Players feel powerful from the first minute, and every upgrade makes them visibly stronger. |
| Lighting | Bold, heroic light from behind and above, with bright highlights on the player's abilities, so every big move looks like a moment worth seeing. |
| Away from the default | Fortnite: Fragile, one mistake ends it. Ours: Strong from the start, and getting stronger. |
| Pacing | Build to a big moment every few minutes, a tough enemy or a crowd to clear, then give players a breather to enjoy it. |
| Music | Big, rousing music with brass and drums that swells for each big fight, and a triumphant cue when a boss goes down. |

Review: [ ] OK  [ ] Change: ________

### Full of wonder (`full-of-wonder`)

| Part | Drafted text |
|---|---|
| Hook line | The world is wide open and beautiful, and much of a round is spent stopping to look at what is over the next hill. |
| Pillar | **Worth the look.** Places are made to be looked at. Every view rewards players who stop and take it in. |
| Lighting | Rich, golden light with long views and a clear sky, so far-off landmarks catch the eye and pull players towards them. |
| Away from the default | Fortnite: Get to the action quickly. Ours: Slow down and look around. |
| Pacing | Let players set their own pace. Put a new view or discovery every short walk, and never rush them past one. |
| Music | Soft, sweeping music that rises gently when players reach a new view, and quiet natural sound in between. |

Review: [ ] OK  [ ] Change: ________

### Quiet and curious (`quiet-and-curious`)

| Part | Drafted text |
|---|---|
| Hook line | Clues are everywhere, and the game is about noticing them and working out what they mean. |
| Pillar | **Figure it out.** Every room hides something to notice. Players solve the game by looking closely and thinking, not by speed. |
| Lighting | Calm, clear light with a few details picked out a little brighter, so sharp eyes find the clues and nothing important is lost in the dark. |
| Away from the default | Fortnite: Fast, loud and obvious. Ours: Quiet, careful and full of clues. |
| Pacing | No timer pressure unless the puzzle needs it. Give each clue room, and reward a solved puzzle with a moment of quiet before the next. |
| Music | Soft, thoughtful music with space in it, and a small, clear chime when a clue clicks into place. |

Review: [ ] OK  [ ] Change: ________

## Best guesses moved (22 game types)

The tone pre-selected and shown at the top of the tone screen ("Usual" for a reviewed type, "Best guess" for one not
reviewed yet). Only the tone changed; the other defaults are as they were.

| Game type | Was | Now | File |
|---|---|---|---|
| Tycoon (`sim_tycoon_tycoon`) | Gentle — you can't really lose | Steady and satisfying | game-types.json |
| Escape Room (`puzzle_escape_room`) | Tense, then sudden | Quiet and curious | game-types.json |
| Box Fights (`combat_box_fights`) | So fast you barely think | Sweaty and competitive | game-types.json |
| Zone Wars (`combat_zone_wars`) | So fast you barely think | Sweaty and competitive | inferred-defaults.json |
| Action RPG (`adventure_action_rpg`) | Grand and serious | Feel like a hero | inferred-defaults.json |
| Open-World Questing (`adventure_rpg_open_world_questing`) | Grand and serious | Full of wonder | inferred-defaults.json |
| Exploration / Scavenger Hunt (`adventure_rpg_exploration_scavenger`) | Cosy and unhurried | Full of wonder | inferred-defaults.json |
| Boss Rush (`adventure_rpg_boss_rush`) | Punishing, and proud of it | Feel like a hero | inferred-defaults.json |
| Combat Gauntlet (`adventure_rpg_combat_gauntlet`) | Brutal but fair | Feel like a hero | inferred-defaults.json |
| Social Hangout (`social_roleplay_social_hangout`) | Cosy and unhurried | Better with friends | inferred-defaults.json |
| Life / Town Roleplay (`social_roleplay_life_town_roleplay`) | Cosy and unhurried | Better with friends | inferred-defaults.json |
| Job / Career Roleplay (`social_roleplay_job_career_roleplay`) | Cosy and unhurried | Better with friends | inferred-defaults.json |
| Character Roleplay (`social_roleplay_character_roleplay`) | Cosy and unhurried | Better with friends | inferred-defaults.json |
| Virtual Venue / Event (`social_roleplay_virtual_venue`) | Cosy and unhurried | Better with friends | inferred-defaults.json |
| Community Hub (`social_roleplay_community_hub`) | Cosy and unhurried | Better with friends | inferred-defaults.json |
| Just give me the basics (social) (`social_roleplay_custom`) | Cosy and unhurried | Better with friends | inferred-defaults.json |
| Incremental / Clicker (`sim_tycoon_incremental_clicker`) | Gentle — you can't really lose | Steady and satisfying | inferred-defaults.json |
| Idle Game (`sim_tycoon_idle_game`) | Cosy and unhurried | Steady and satisfying | inferred-defaults.json |
| Logic Puzzle (`puzzle_mystery_logic_puzzle`) | Cosy and unhurried | Quiet and curious | inferred-defaults.json |
| Investigation / Detective (`puzzle_mystery_investigation_detective`) | Slow and creeping | Quiet and curious | inferred-defaults.json |
| Team Sports (`sports_racing_team_sports`) | So fast you barely think | Sweaty and competitive | inferred-defaults.json |
| Individual Sports (`sports_racing_individual_sports`) | Cosy and unhurried | Sweaty and competitive | inferred-defaults.json |

Kept as they were: team and objective combat, survival and horror, platforming, party and minigames, strategy
and defence, racing, farming and life sims, and avatar dress-up and build-and-decorate in social.

## Not changed

- Tone ids: all 13 kept, so saved games and links still work.
- The randomiser: its hook reel is still the 13 reviewed tones (a test checks it).
- Punctuation: "Punishing, and proud of it" (with the comma) was already used everywhere in the app; only the proposal
  wrote it without, and that is fixed.
- The name ideas on "Name your game" are Silly, Serious and Epic banks per setting and game type; the play tone only
  shuffles their order, so the new tones need no banks of their own and work as they are.
