# Tone: a broader list of play feelings (proposal)

Written 2026-12-06 for Edward: "I quite like how it should feel to play, but I don't feel like we cover everything.
Can you go through what might be the kind of more broad feelings that encompass all games? Can you give us a
suggestion of a list?" **Approved by Edward on 2026-12-06 and built** (one page, one tone, new best guesses; review the drafted text in
support/tone-review.md).

## First: there are already 13, not 8

The tone screen ("How should it feel to play?") offers **13** tones, all reviewed, all with icons and document
text (`public/data/library/tones.json`, the same 13 as the randomiser's hook reel). They sit four across, so a
laptop window shows the first eight and the other five are below the fold:

> Slow and creeping · So fast you barely think · Chaotic, nobody's in control · Grand and serious · Weird, played straight

So part of "we don't cover everything" is a layout problem, and the picker below fixes that whatever the list is.

## How I worked out what is missing

Three well-known ways designers sort the feelings players play for, checked against the kinds of island that fill
Fortnite's Discover rows (box fights and zone wars, tycoons and idle games, deathruns and parkour, horror maps,
prop hunt and party games, roleplay and hangouts, racing, escape rooms; from browsing, not a count):

- **MDA "aesthetics of play"** (Hunicke, LeBlanc and Zubek, 2004): sensation, fantasy, narrative, challenge,
  fellowship, discovery, expression, submission (pastime).
- **The four keys to fun** (Nicole Lazzaro, 2004): hard fun (mastery), easy fun (curiosity), serious fun
  (relaxation and purpose), people fun (being with others).
- **Gamer Motivation Model** (Quantic Foundry, Nick Yee): action, social, mastery, achievement, immersion,
  creativity.

Today's 13 are strong on **excitement, challenge, fear and humour**. They have nothing for six things those
models all name and that big UEFN genres lead with:

| Gap | Who plays for it | Today's nearest | Why that isn't enough |
|---|---|---|---|
| Satisfying, number-go-up loops | Tycoons, idle, clickers, simulators | Cosy and unhurried | Cosy is about wandering; a tycoon is about the steady pull of the next upgrade |
| Competition and bragging rights | Box fights, zone wars, 1v1s, sports | Brutal but fair | Brutal is about stakes; competitive is about beating *people* and climbing |
| Curiosity and discovery | Escape rooms, puzzles, exploration | (none) | Nothing says "figure it out" |
| Being together | Roleplay, hangouts, co-op, social games | (none) | Every tone is about the game; none is about the people |
| Awe and wonder | Exploration, adventure, sky and fantasy maps | Grand and serious | Grand is solemn; wonder is wide-eyed |
| Feeling powerful | PvE, boss rush, hero arenas, horde | Grand and serious | Grand is about the world; heroic is about the player |

I left out **nostalgic / retro** and **whimsical / magical** (they are looks, and the setting list already has
Retro arcade, Fairy tale and Candy land), **rebellious / edgy** (risky for the audience) and **story-led**
and **make it your own** (good, but they overlap Grand and serious and Cosy and unhurried, and 19 is plenty).

## The proposed list: 19 tones in five families

Six new tones (marked **new**); all 13 of today's kept with their ids and names, so saved games and the randomiser
keep working.

### Fast and testing

| Tone | One line (card text) | Status |
|---|---|---|
| So fast you barely think | Everything happens at speed, so players react rather than plan. | today |
| **Sweaty and competitive** | It's you against other players, and getting better is the whole point. | **new** |
| Brutal but fair | Mistakes cost a lot, but every one is visible and avoidable. | today |
| Punishing, and proud of it | The game is hard on purpose and says so up front. | today |

### Funny and wild

| Tone | One line | Status |
|---|---|---|
| Loud and stupid | Short, silly rounds where losing is part of the show. | today |
| Chaotic, nobody's in control | More happens at once than anyone can track. | today |
| Dry and deadpan | Nothing admits anything strange is happening. | today |
| Weird, played straight | One rule makes no sense, and the game treats it as normal. | today |

### Dark and tense

| Tone | One line | Status |
|---|---|---|
| Tense, then sudden | Long silence, then something moves and everyone hears it. | today |
| Slow and creeping | Nothing jumps out; the unease builds a little at a time. | today |
| Cute on the surface | It looks soft and friendly, until it doesn't. | today |

### Calm and friendly

| Tone | One line | Status |
|---|---|---|
| Cosy and unhurried | Somewhere to spend time rather than a race to win. | today |
| Gentle, you can't really lose | No failure worth worrying about, so players try anything. | today |
| **Steady and satisfying** | Every few seconds something goes up, and there's always one more upgrade. | **new** |
| **Better with friends** | The fun is the people you play with, more than the score. | **new** |

### Big and curious

| Tone | One line | Status |
|---|---|---|
| Grand and serious | Played completely straight and on a large scale. | today |
| **Feel like a hero** | Players start strong and get stronger, and the game lets them show it off. | **new** |
| **Full of wonder** | Wide open places worth stopping to look at. | **new** |
| **Quiet and curious** | Clues everywhere, and the fun is working out what they mean. | **new** |

## Overlaps worth knowing about

- **Cute on the surface vs Cosy and unhurried:** not too close. Cute is a twist (soft look, hard or dark game);
  Cosy is genuinely calm. They sit in different families, which makes the difference obvious.
- **Punishing, and proud of it vs Brutal but fair:** the closest pair. Punishing = hard is the identity (deathruns);
  Brutal = high stakes but readable (shooters). Keep both, side by side, so the difference reads.
- **Gentle vs Cosy:** close (both no pressure). Gentle is about not failing, Cosy about not hurrying. Keep both.
- **Loud and stupid vs Chaotic:** close; Loud is about silliness, Chaotic about too much happening at once. Keep.
- **Dry and deadpan vs Weird, played straight:** close; Weird has one absurd rule, Dry is a flat attitude. Keep.

No renames needed. Punctuation: on checking, the app, the randomiser and the thumbnail kit all already write
"Punishing, and proud of it" (with the comma); only this proposal left it out. Kept as it is everywhere; ids unchanged.

## Best guess per game category

The "Best guess" (the pre-selected tone with "Usual for this game type") would move for the genres that have
nothing that fits today. Proposed:

| Category | Best guess today (most common, from the library's defaults) | Proposed |
|---|---|---|
| Combat | Brutal but fair / So fast | **Sweaty and competitive** for box fights, zone wars, 1v1-style; Brutal but fair for team and objective modes |
| Survival and horror | Tense, then sudden / Slow and creeping | unchanged |
| Adventure and RPG | Grand and serious (some Brutal / Punishing) | **Feel like a hero** (action RPG, boss rush, gauntlet); **Full of wonder** (exploration, open world) |
| Simulation and tycoon | Gentle, you can't really lose / Cosy | **Steady and satisfying** (tycoon, idle, clicker); Cosy stays for farming / life sim |
| Platforming | Loud and stupid / Punishing / So fast | unchanged |
| Puzzle and mystery | Cosy (a mix of six others) | **Quiet and curious** (escape room, logic, detective) |
| Party and minigames | Loud and stupid / Chaotic | unchanged |
| Sports and racing | So fast / Loud and stupid | **Sweaty and competitive** for team and individual sports; So fast stays for racing |
| Social and roleplay | Cosy and unhurried | **Better with friends** |
| Strategy and defence | Brutal but fair / Grand and serious | unchanged |

## The screen: one page, five labelled rows (recommended)

With 19 tones a grid of big cards is four or five rows and always scrolls. Two options:

1. **One page, grouped (recommended).** The five family names down the left, their tones as compact tiles (icon and
   name) in a row each, and the best guess at the top with "Use this". The one-line description shows under the
   rows for the tile under the pointer or keyboard focus, like the Experience screen does. Five rows of about 64px
   fit at 1457x718 and 1024x768 without scrolling.
2. **Two steps, like Setting:** a family page, then that family's tones.

Why one page: tone is a feel, and people decide it by comparing across families ("tense... or actually silly?").
Two steps hides the alternatives and adds a click to every game, though most people just take the best guess.
Setting needed two steps because there are 71 settings; 19 tones fit on one screen.

**A second tone ("main feeling plus a flavour")? Not now.** Every part of the document the tone writes (hook,
pillar, lighting, pacing, music) comes from one tone, and mixing two either needs writing for each pair or produces
contradictions (Cosy plus Punishing). The family layout already gives most of the benefit: people can see the
neighbouring feelings. If it is wanted later, the cheapest version is a flavour that adds only a music and pacing
line, not a second hook.

## What each new tone needs, and the cost

The document reads six pieces of text per tone (`tones.json` parts), the same for every tone today:

- `hookLine` (one sentence), `pillar` (title and one line), `lighting`, `awayFromDefault` (Fortnite's usual vs ours),
  `pacingNote`, `music`.

So six new tones is about **700 words** of writing (about 110 each), drafted in the voice of today's 13 and marked
for review like the setting entries. Plus:

- **Icons:** 6 tone icons and 5 small family icons, two takes each: 22 images x about $0.03 = **about $0.66**
  (GenMedia, house style, under the $5 line).
- **Best guesses:** update the defaults for the game types listed above (data only).
- **Randomiser:** unchanged unless asked. Its hook reel is its own list of 13; new tones would not appear on it.

## Questions for Edward

1. Did the five tones below the fold already cover some of what you felt was missing? Is the list of 19 right:
   anything to drop, add or rename?
2. The screen: one page with five labelled rows (recommended), or a family page then the tones?
3. One tone per game (recommended), or a main feeling plus a flavour?
4. OK to move the best guess for tycoons, puzzles, social games and competitive combat to the new tones?
