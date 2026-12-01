# The GDD content library: format

**Status: agreed (2026-12-01).** Companion to `support/gdd-design-record.md`, which says *what* the
GDD holds. This says *how the pre-written content is stored and combined*, so every GDD can be
assembled without run-time AI (decision 8 there). Nothing is built yet; section 9 records the decisions
made on it.

---

## 1. The idea

A GDD section such as "Art style" isn't written for each game. It's put together from a few short
pieces, each written once and owned by one thing the creator chose:

```
 Art style  =  the setting's direction       (Haunted house)
            +  the tone's lighting line      (Tense, then sudden)
            +  the setting's inspirations
            +  "moving away from the default look": two rows from the setting, one from the tone
```

So the library is a set of **entries**, one per choosable thing, and each entry holds **parts**: short,
self-contained pieces of text with a fixed shape. A **recipe** per GDD section says which parts go in,
in which order. Forge follows the recipe; nobody writes prose at run time.

Three rules keep the result readable:

1. **One owner per sentence.** A part is a whole sentence, list item or table row, written by one
   entry. Parts are placed next to each other, never spliced into each other's sentences. Splicing is
   where combined text goes ungrammatical.
2. **Tokens only for derived values.** Text may contain tokens such as `{type.noun}` or
   `{palette.objective}` that Forge fills from the record. That's the only way a number or a name from
   the record gets into prose, which keeps the template's no-numbers-in-prose gate intact.
3. **Every combination must assemble.** A test builds every GDD the library can make and fails on any
   missing part, unfilled token or blown word budget (section 7).

---

## 2. The files

```
public/data/library/
  game-types.json    24 entries, keyed by catalogue id      (party_prop_hunt)
  settings.json      24 entries, keyed by flavour slug      (haunted-house)
  brands.json         7 entries, keyed by brand id          (lego)
  tones.json         13 entries, keyed by hook slug         (tense-then-sudden)
  worlds.json         6 entries, keyed by world slug        (rooms-and-corridors)
  players.json        5 entries, keyed by players slug      (a-few-against-many)
  recipes.json       one recipe per assembled GDD section, plus the scope rules
```

- **In `public/data/`** because the browser assembles the GDD and the sign-off page re-assembles it on
  every change. Estimated size, all six files: about 150 KB.
- **Keys are the record's own ids**, so an entry is found by looking up the record field directly.
  Slugs follow the rule already in `randomiser.js` (`slugify`).
- **`players.json` is new.** The design record lists five kinds of entry; this adds a sixth, because the
  *Closing Time* pillars and risks show that "who plays against whom" changes the design as much as the
  game type does ("Better together", "Solo play has no rescue"). Agreed in decision 2.
- **Player count and session length have no entries.** They don't need prose of their own; they change
  the scope band (section 6) and the pacing labels (section 4).

---

## 3. What every entry carries

```json
{
  "id": "haunted-house",
  "label": "Haunted house",
  "version": 3,
  "status": "reviewed",
  "reviewedBy": "Edward Bennett",
  "reviewedOn": "2026-12-01",
  "parts": { … }
}
```

| Field | Rule |
|---|---|
| `version` | Goes up by one whenever any part changes. A GDD records the version of every entry it used, so an old GDD can say "the library has changed since you signed this". |
| `status` | `draft` or `reviewed`. Only `reviewed` entries appear outside dev mode (decision 4). |
| `reviewedBy` / `reviewedOn` | Who checked it. Writing an entry can use AI as a one-off job; a person signs it off before it ships. |
| `parts` | The content. The parts each kind must have are fixed, and listed below. |

---

## 4. The parts, per kind

Word budgets are maximums. "Sentence" means one sentence; "lines" means a short list. All text is UK
English, present tense, plain, and never says "fun", names another game, or promises numbers.

### Game type (24): owns the mechanics

| Part | Shape | Budget | Used in |
|---|---|---|---|
| `noun` | Phrase | 4 words | Strapline: "A **Prop Hunt**, …" |
| `defaults` | `{verb, players, playerCount, world, session, tone}` as record values | — | The shape confirm screen and the tone screen |
| `hook` | Sentences | 40 | Summary: the mechanic that makes this game type worth playing |
| `pillar` | `{title, line}` | 4 + 20 | Summary: one of three pillars |
| `colourRule` | Sentence using palette tokens | 35 | Type and colour |
| `pacing` | `{opening, early, middle, late, end}`, one sentence each | 20 each | Level design |
| `firstMinute` | 5 lines | 15 each | Rules: the first 60 seconds |
| `cues` | Sentence | 30 | Audio: the sounds the game depends on |
| `risks` | 2 × `{title, line}` | 4 + 20 | Scope |
| `scope` | `small`, `medium` or `large` | — | The scope band (section 6) |

*What it is*, the core loop and the layout tip are **not** in the library: they're already in
`uefn_device_logic.json` for the researched types, and the 12 draft types need them added there (as the
design record's decision 2 expects).

### Setting (24) and brand (7): own the look and the place

A brand entry has exactly the same parts as a setting, written to that brand's usage rules. When the
record has a brand, its entry is used in place of a setting (decision 3).

| Part | Shape | Budget | Used in |
|---|---|---|---|
| `phrase` | Phrase | 8 words | Strapline: "…, **set in a haunted house**." (already in `randomiser.json`) |
| `direction` | Sentences | 45 | Art style: the opening line |
| `inspirations` | 4 × `{title, line}` | 4 + 15 | Art style |
| `awayFromDefault` | 2 × `{fortnite, ours}` | 6 + 10 | Art style: the comparison table |
| `places` | 4 × `{name, line}` | 3 + 15 | Level design: key locations |
| `palette` | 6 colours, one per fixed role (below) | — | Type and colour |
| `fonts` | 3 faces, one per fixed voice (below) | — | Type and colour |
| `soundscape` | Sentence | 30 | Audio: the place's own sound |

**Palette roles** are fixed, so a game type's `colourRule` can point at a role without knowing the
setting: `ground` (most of every view), `structure` (trim, frames, edges), `light`, `signal` (signs and
posters), `objective` (what the player is after) and `danger` (the threat, and nothing else). Each
colour is `{role, name, hex, use}`.

**Font voices** are fixed the same way: `display` (titles, win and lose screens), `notes` (in-world
writing) and `machine` (HUD, timers, prompts). Each face is `{voice, font, why, rule}`, where `font` is an id from
`public/data/library/fonts.json`, the vetted shortlist (decision 1). The shortlist holds each face's family,
licence and whether its UEFN import has been tested, so those are recorded once, not per setting.

### Tone (13): owns the feel

| Part | Shape | Budget | Used in |
|---|---|---|---|
| `name` | The hook name | — | Strapline: "… **Tense, then sudden.**" (already in `randomiser.json`) |
| `hookLine` | Sentence | 30 | Summary: how the tone plays out |
| `pillar` | `{title, line}` | 4 + 20 | Summary: one of three pillars |
| `lighting` | Sentence | 30 | Art style |
| `awayFromDefault` | 1 × `{fortnite, ours}` | 6 + 10 | Art style |
| `pacingNote` | Sentence | 25 | Level design |
| `music` | Sentence | 30 | Audio |

### World (6): owns the layout

| Part | Shape | Budget | Used in |
|---|---|---|---|
| `layout` | Sentence | 35 | Level design: the opening line |
| `rules` | 4 lines | 15 each | Level design: layout rules |
| `greybox` | Sentence | 30 | Level design: what to build and test first |

### Players (5): owns the social shape

| Part | Shape | Budget | Used in |
|---|---|---|---|
| `pillar` | `{title, line}` | 4 + 20 | Summary: one of three pillars |
| `risk` | `{title, line}` | 4 + 20 | Scope |

---

## 5. The recipes

Each assembled GDD section, the parts it's built from, in order. This is the content of `recipes.json`.

| GDD section | Recipe |
|---|---|
| **The hook** | `type.hook` + `tone.hookLine` |
| **Pillars** | `type.pillar`, `players.pillar`, `tone.pillar` |
| **Art style** | `setting.direction` + `tone.lighting`; then `setting.inspirations`; then the table: `setting.awayFromDefault` (2 rows) + `tone.awayFromDefault` (1 row) |
| **Type and colour** | `setting.palette` (6 swatches); `type.colourRule`; `setting.fonts` (3 faces) |
| **Level design** | `world.layout`; `world.rules`; pacing table: the five `type.pacing` beats, then `tone.pacingNote`; key locations: `setting.places`; `world.greybox` |
| **First 60 seconds** | `type.firstMinute` |
| **Audio** | `setting.soundscape` + `tone.music` + `type.cues` |
| **Risks** | `type.risks` (2) + `players.risk` (1), plus the brand's rules line when a brand is chosen |

**Pacing without minutes.** The five pacing beats are printed against labels taken from the session
length, not invented times:

| Session | Labels |
|---|---|
| Under 5 minutes | The start · The first minute · Halfway · The last minute · The end |
| 5–15 minutes, 15–45 minutes | The start · The first few minutes · Halfway · The final stretch · The end |
| Longer than that, As long as you like | The first session · Early on · The middle game · The late game · The finish |

---

## 6. The scope band (derived, not written)

`recipes.json` also holds the rule for the GDD's rough size (decision 7), as data rather than prose:

```
points = { small: 1, medium: 2, large: 3 }[type.scope]
       + 1 if playerCount is 20–50
       + 1 if experienceLevel is beginner
       + 1 if team is Solo
band   = 1–2 → "A weekend"   3–4 → "A few weeks"   5+ → "Longer"
```

The numbers here are a starting point to tune once real builds have been timed.

---

## 7. How it's checked

A test (`tests/library.test.mjs`, to be written with the first entries) that fails when:

- an entry is missing a part its kind requires, or a part has the wrong shape;
- a part is over its word budget;
- text contains a digit, a "must not" phrase, or a token that isn't on the allowed list;
- a palette doesn't have exactly one colour per role, or a font has no licence;
- **any combination fails to assemble.** Every game type × every setting or brand × every tone ×
  every world × every players value: 24 × 31 × 13 × 6 × 5, about 290,000 GDDs, each checked for missing
  parts and unfilled tokens. That's seconds in Node, because assembling is only looking things up.

The last check is what makes "pre-written" safe: a new tone can't ship until it works with every game
type it might meet.

---

## 8. Worked example

**The record:** Prop Hunt (`party_prop_hunt`) · Haunted house · Tense, then sudden · A few against many ·
5–10 players · Rooms and corridors · 5–15 minutes · a beginner, team not given. The entries below are
illustrative, written to show the format.

### The entries (abridged)

```json
// game-types.json
"party_prop_hunt": {
  "version": 1, "status": "draft",
  "parts": {
    "noun": "Prop Hunt",
    "defaults": { "verb": "hiding", "players": "a-few-against-many", "playerCount": "5-10",
                  "world": "rooms-and-corridors", "session": "5-15-minutes", "tone": "chaotic-nobody-s-in-control" },
    "hook": "Hiders become the furniture. Seekers have to search rooms they think they know, where anything could be someone.",
    "pillar": { "title": "Hide in plain sight", "line": "The best spot is the obvious one nobody thinks to check." },
    "colourRule": "{palette.objective} marks the seekers' tools and the safe room. {palette.danger} is only ever a seeker's light.",
    "pacing": {
      "opening": "Hiders choose a disguise and a spot while seekers wait, blind.",
      "early":   "Seekers are released and sweep the rooms nearest the hall.",
      "middle":  "The obvious places are cleared. Hiders who moved too early are found.",
      "late":    "Seekers split up to cover the last rooms. Every prop gets a second look.",
      "end":     "Time runs out with hiders still unfound, or the last one is caught."
    },
    "firstMinute": [ "Everyone spawns in the hall and is told their side.", "…" ],
    "cues": "A short sound when a hider moves, so stillness is the skill, and a call when someone is found.",
    "risks": [ { "title": "Too many good spots", "line": "If every room hides everyone, seekers lose. Playtest the hiding density." }, "…" ],
    "scope": "small"
  }
}

// settings.json
"haunted-house": {
  "version": 1, "status": "draft",
  "parts": {
    "phrase": "set in a haunted house",
    "direction": "A Victorian house the family left in a hurry: dust sheets over the furniture, portraits on every wall, and more chairs than anyone needs.",
    "palette": [
      { "role": "ground",    "name": "Faded wallpaper", "hex": "#D9CFB8", "use": "Walls and floors" },
      { "role": "structure", "name": "Stained oak",     "hex": "#4A3426", "use": "Frames, banisters, furniture" },
      { "role": "light",     "name": "Candle glow",     "hex": "#F4D58D", "use": "Lamps and candles" },
      { "role": "signal",    "name": "Moonlight blue",  "hex": "#8FA9C7", "use": "Windows and mirrors" },
      { "role": "objective", "name": "Ectoplasm green", "hex": "#7CFC9A", "use": "What the player is after" },
      { "role": "danger",    "name": "Lantern red",     "hex": "#C2272D", "use": "The threat, and nothing else" }
    ],
    "fonts": [
      { "voice": "display", "family": "Creepster",        "licence": "OFL", "why": "…", "rule": "…" },
      { "voice": "notes",   "family": "IM Fell English",  "licence": "OFL", "why": "…", "rule": "…" },
      { "voice": "machine", "family": "Cutive Mono",      "licence": "OFL", "why": "…", "rule": "…" }
    ],
    "places": [ { "name": "Grand hall", "line": "Where every round starts. Open, echoing, nowhere to hide." }, "…" ],
    "soundscape": "Floorboards that answer every step, a clock in the hall, wind through a broken pane upstairs."
  }
}

// tones.json
"tense-then-sudden": {
  "version": 1, "status": "draft",
  "parts": {
    "hookLine": "Most of a round is silence and stillness, so the moment something moves, everyone hears it.",
    "pillar": { "title": "Quiet, then loud", "line": "Long still stretches make every reveal land." },
    "lighting": "Mostly dark, lit in pools: one lamp per room, so the eye knows where to look and where not to.",
    "awayFromDefault": { "fortnite": "Constant action", "ours": "Long stillness, then one burst" },
    "pacingNote": "Keep the music off once seekers are out, and let footsteps carry the tension.",
    "music": "No music while seekers hunt. One low sting when a hider is found, and nothing else."
  }
}
```

### What the GDD prints

**Strapline:** A Prop Hunt, set in a haunted house. Tense, then sudden.

**The hook:** Hiders become the furniture. Seekers have to search rooms they think they know, where
anything could be someone. Most of a round is silence and stillness, so the moment something moves,
everyone hears it.

**Pillars**

| Hide in plain sight | Outnumbered, not outmatched | Quiet, then loud |
|---|---|---|
| The best spot is the obvious one nobody thinks to check. | The small side has to be cleverer, not stronger. | Long still stretches make every reveal land. |

*(game type · players · tone)*

**Art style:** A Victorian house the family left in a hurry: dust sheets over the furniture, portraits
on every wall, and more chairs than anyone needs. Mostly dark, lit in pools: one lamp per room, so the
eye knows where to look and where not to.

**Colour rule:** Ectoplasm green marks the seekers' tools and the safe room. Lantern red is only ever a
seeker's light.

**Level pacing**

| | |
|---|---|
| The start | Hiders choose a disguise and a spot while seekers wait, blind. |
| The first few minutes | Seekers are released and sweep the rooms nearest the hall. |
| Halfway | The obvious places are cleared. Hiders who moved too early are found. |
| The final stretch | Seekers split up to cover the last rooms. Every prop gets a second look. |
| The end | Time runs out with hiders still unfound, or the last one is caught. |

Keep the music off once seekers are out, and let footsteps carry the tension.

**Audio:** Floorboards that answer every step, a clock in the hall, wind through a broken pane upstairs.
No music while seekers hunt. One low sting when a hider is found, and nothing else. A short sound when a
hider moves, so stillness is the skill, and a call when someone is found.

**Scope:** small (1) + beginner (1) = 2 points → **A weekend**.

Each printed section also records where it came from, for the sign-off page and for re-assembly:

```json
{ "section": "hook", "edited": false,
  "parts": [ "game-types/party_prop_hunt@1#hook", "tones/tense-then-sudden@1#hookLine" ] }
```

### What the example shows

- **It reads as one voice**, because every part is a whole sentence in the same plain style.
- **The audio paragraph is the weakest join:** three owners in one paragraph, and the type's cue repeats
  "when someone is found" after the tone's sting. Recipes with three owners need the style rule
  "each part says something the others don't", and the test can't check that. Reviewing an entry means
  reading it inside a few real combinations, not alone.
- **The colour rule worked without knowing the setting:** "objective" and "danger" mean the same thing
  in every palette, so the game type can write its rule once.

---

## 9. Decisions

Settled with the owner on 2026-12-01.

| # | Question | Agreed |
|---|---|---|
| 1 | Fonts | **A vetted shortlist** of about 15 open-licence fonts, each tested once for UEFN import. Every setting and brand picks its three faces from that list. |
| 2 | The sixth kind | **Add `players.json`**, five entries, each owning one pillar and one risk. |
| 3 | Pacing | **Stages, not minutes**, labelled from the session length as in section 5. |
| 4 | Draft entries | **Creators see reviewed entries only**; drafts appear in dev mode for testing. A choice with no reviewed entry isn't offered, so the randomiser's reels grow as entries are reviewed. |
| 5 | The first batch | **AI drafts, the owner reviews**, in batches. The first: six game types, the settings they're most likely to meet, all 13 tones, the six worlds and the five player setups, so the combination test has real material from the start. |
