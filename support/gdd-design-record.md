# The design record: one set of fields for all three tools

**Status: agreed direction (2026-12-01).** The nine decisions in section 7 were made with the owner.
Nothing in the app has changed yet. Section 8 is the work this implies.

## The problem in one paragraph

Forge has three ways in: the **multiple-choice questions** (`public/js/guide/`), the **randomiser**
(`public/data/randomiser.json`) and the **AI chat** (mockups only). Every one of them has to end in the
same game design document (GDD), and the GDD has to carry enough for Forge to generate a course from it.
Today the three tools collect different things, in different words, and none of them collects
everything the GDD needs. So the three tools share **one record** in the middle: the **design record**.
Each tool's only job is to fill the record. The GDD is assembled from the record, the creator signs it
off, and the course is generated from the signed-off GDD.

```
 Questions ─┐
 Randomiser ├──▶  design record  ──▶  sign-off page  ──▶  GDD + one-page brief  ──▶  course
 AI chat ───┘     (section 3)         (section 6)         (section 4)                (section 5)
```

Two rules make it work:

1. **One vocabulary.** Every field in the record has fixed ids and fixed values, whichever tool filled
   it. Two people who reach the same game by different tools get the same record, GDD and course.
2. **Pre-written, not generated.** The GDD is assembled from a library of content written once, ahead
   of time, and picked by logic from the record. **AI runs at run time in two places only:** in the AI
   chat (to turn what people type into the record) and after sign-off (to break the GDD into build
   steps). That keeps model costs down and makes every GDD reproducible.

---

## 1. What exists today

| | Questions | Randomiser | AI chat |
|---|---|---|---|
| **Live?** | Yes, the shipped flow | Reels work; not wired to the flow | Test page only, no data model |
| **Game type** | Catalogue id (97 types, 13 researched) | Its own 24 names, no ids | Free text ("Prop Hunt") |
| **Brand** | Brand id (8, incl. Original) | Name only; two names differ ("TMNT", "K-Pop") | Optional slot, never filled |
| **Per-type questions** | Yes, 1–4 per researched type | None | Three hardcoded ones, not from the data |
| **Players / count / world / session** | Not asked. Fixed per type in `pitch.js` `TYPE_VOICE` | Fixed per type, named fields | "4 · ten-minute rounds", free text |
| **Setting (flavour)** | Not asked | 24 flavours | Not asked |
| **Tone (hook)** | Not asked. Fixed per type in `TYPE_VOICE` | 13 hooks with mood tags | "Feel: spooky, silly or tense?" |
| **Name** | Yes, on the summary | No | No |
| **Experience level** | Asked after the summary, never saved | No | No |

Three mismatches worth calling out:

1. **The GDD template asks for answers no tool collects.** `support/gdd-template.json` takes
   `answers.mood`, `map_size`, `player_count`, `round_end` and `spawn_style`. No question in
   `uefn_device_logic.json` has any of those ids.
2. **The randomiser's game types are not the catalogue's.** Of its 24, 12 land on a researched catalogue
   type and 12 on a draft, and six of the 24 are only loose matches (table in section 7, decision 1).
3. **Two copies of the "facts" already disagree.** Zone Wars is "Squads · A shrinking zone" in
   `pitch.js` and "Everyone for themselves · One arena" in `randomiser.json`.

---

## 2. How to read the field tables

Every field and every GDD section has a **kind**:

| Kind | Meaning | Who fills it |
|---|---|---|
| **chosen** | A decision the creator makes, from a fixed list | The creator, through whichever tool |
| **derived** | Computed from the catalogue and the chosen fields | Forge |
| **assembled** | Pre-written content from the content library (section 8), picked and combined by logic from the record. No run-time AI. Editable on the sign-off page | Forge, then the creator |
| **authored** | Only the creator can answer it, e.g. who the game is for | The creator, on the sign-off page, or left as an open question |

**Assembled** replaces the template's old **proposed** kind (AI-drafted text). The template's rules
still apply to it: it is marked as Forge's suggestion until the creator signs off, and it never states a
number a derived field already holds.

**Required** means the GDD cannot be signed off without it. **Default** means Forge pre-fills it from
the game type and the creator only has to confirm it.

---

## 3. The design record

### A. The anchor (decides everything else)

| # | Field | Kind | Values | Required | Questions | Randomiser | AI chat |
|---|---|---|---|---|---|---|---|
| A1 | `gameTypeKey` | chosen | One of the **24 shared game types** (decision 1), each a catalogue id, e.g. `party_prop_hunt` | **Yes** | Category, then type screens, limited to the 24 | The game type reel, mapped to an id | AI picks from the 24 and confirms with the creator |
| A2 | `categoryKey` | derived | From A1 | Yes | — | — | — |
| A3 | `brandKey` | chosen | `original` or one of the 7 brand ids | **Yes** (default `original`) | Brand screen (as now) | A brand landing on the first reel | AI asks; default Original |
| A4 | `brandRulesAccepted` | chosen | true / false, plus the date | **Yes** if A3 ≠ `original` | Restriction screen (as now) | The same screen, before sign-off | The same screen, before sign-off |
| A5 | `answers` | chosen | `[{qId, optionValue}]`, one per question the type has in the catalogue. Draft types have none yet | **Yes** where the type has questions | Question screens (as now) | **New:** asked after the spin | **New:** AI asks the type's real catalogue questions, not its own |

### B. The shape of play (one row of facts, the same for every game)

These are the randomiser's facts and the GDD's facts strip, made into proper fields with fixed values.
Each game type supplies a **default** for each. All three tools show them on **one confirm screen**
(decision 4): "Here's how this game usually plays," with each value changeable.

| # | Field | Kind | Values | Required | Default from |
|---|---|---|---|---|---|
| B1 | `verb` | derived | Fighting, Getting through, Hiding, Hunting, Solving, Surviving, Building, Collecting, Defending, Scoring, Exploring, Sneaking, Hanging out | Yes | Game type |
| B2 | `players` | chosen | Teams against each other, Everyone for themselves, A few against many, Together against the game, On your own | **Yes** | Game type |
| B3 | `playerCount` | chosen | 1, 2–4, 5–10, 10–20, 20–50 | **Yes** | Game type |
| B4 | `world` | chosen | One arena, A course, A tower, Rooms and corridors, A hub with branches, A big open space | **Yes** | Game type |
| B5 | `session` | chosen | Under 5 minutes, 5–15 minutes, 15–45 minutes, Longer than that, As long as you like | **Yes** | Game type |

In the AI chat, the model extracts these from the conversation ("four of us, ten-minute rounds") and
must map them onto these values. Anything it can't map stays at the default, and the confirm screen
shows it.

### C. The fiction and the feel

| # | Field | Kind | Values | Required | Questions | Randomiser | AI chat |
|---|---|---|---|---|---|---|---|
| C1 | `setting` | chosen | One of the 24 flavours (Vampires … Fairy tale), **or** the brand's own world when A3 is a brand (decision 3: one or the other) | **Yes** | **New screen**, skipped when a brand is chosen | The first reel | AI maps the conversation to a flavour and confirms it |
| C2 | `tone` | chosen | One of the 13 hooks (Dry and deadpan … Weird, played straight) | **Yes** | **New screen**, with the game type's usual tone pre-selected (decision 5) | The hook reel | AI maps "spooky, but nothing that jumps out" to a hook and confirms it |
| C3 | `name` | authored | Free text, up to 60 characters | **Yes**, at sign-off | Sign-off page | Sign-off page | Sign-off page |

### D. About the creator (decides the course, not the game)

| # | Field | Kind | Values | Required | Notes |
|---|---|---|---|---|---|
| D1 | `experienceLevel` | chosen | beginner, some, experienced, expert | **Yes** | Already asked, but **never saved** today. The course needs it, so it moves into the record. |
| D2 | `team` | authored | Solo, 2–3, 4 or more | No | Feeds the size estimate and the course's pacing. |
| D3 | `timeAvailable` | authored | A weekend, A few weeks, Longer | No | Same. |

---

## 4. What the GDD contains, and where each part comes from

Two outputs from the same content (decision 9): the **full GDD**, in the *Closing Time* order
(`Downloads\Closing-Time-GDD.pdf`), and a **one-page brief** used as its cover and for sharing. The
"from" column shows which record fields pick each part from the content library.

| GDD section | Part | Kind | From |
|---|---|---|---|
| **Cover / brief** | Name, strapline, facts strip, version, date | derived | C3, A1, B1–B5, C1, C2 |
| **1. Summary** | What it is | derived | Catalogue description for A1 |
| | The hook | assembled | The strapline rule (already in `randomiser.json`) from A1, C1, C2, plus the tone's line |
| | Core loop, win and lose | derived | Catalogue `core_loop` for A1, adjusted by A5 |
| | Pillars (three) | assembled | Pre-written per game type, worded by tone |
| | Who it is for | authored | — |
| **2. Art style** | Direction, inspirations, "moving away from the default look" | assembled | Per setting (or brand), adjusted by tone |
| | Brand rules that apply | derived | A3, A4 |
| **3. Type and colour** | Palette and fonts, with their rules | assembled | **Pre-made set per setting and per brand** (decision 6) |
| **4. Level design** | Layout tip | derived | Catalogue `layout_tip` |
| | Layout and pacing | assembled | Per game type and world (B4), scaled by session (B5) and player count (B3) |
| **5. Rules** | Rules of play (players, session, win, lose, respawn …) | derived | B2–B5, A5, core loop |
| | The first 60 seconds | assembled | Per game type, worded by tone |
| **6. Systems** | Device plan, settings, what each answer changed | derived | `rebuildDevices(A1, A5)`. Draft types get their category's starter plan, labelled as such (decision 2) |
| | Audio | assembled | Per setting, adjusted by tone |
| **7. Scope** | Rough size: "a weekend", "a few weeks", "longer" | derived | Game type, B3, D1, D2 (decision 7). No hours: real times come with the course |
| | Market and monetisation | authored | — |
| | Risks | assembled | Per game type |
| **Sign-off** | Signed off by, date, version | authored | The sign-off page |

---

## 5. What the course needs from the signed-off GDD

The step-by-step build plan is worked out **after** sign-off, from the GDD, using AI (decision 2). That's
one of the two places run-time AI is used. It applies to every game type, including the 12 drafts, and
it's where real build times get estimated. Building, testing and refining that breakdown is its own
piece of work, to be designed next.

What the course reads from the GDD:

| Course needs | From |
|---|---|
| Breadcrumb: category › game type · brand | A2, A1, A3 |
| Which steps to include, and how much to explain | D1 (beginner gets Basic Navigation) |
| The device list for "Add your core game loop devices" | The device plan |
| The layout for "Block out your island" | Level design, layout tip |
| The look for "Make it look good" | Art style, type and colour, audio, brand |
| The AI-agent prompt for each step | The signed-off GDD, handed to the agent as context |

The course reads the GDD, never the conversation or the reels. That's the guarantee the three tools
produce the same course.

---

## 6. The sign-off page

One page, the same for all three tools. It shows the whole GDD as it will print, and lets the creator:

- **name** the game and **rename** it;
- **change any chosen field** (game type, brand, answers, the four shape values, setting, tone,
  experience level). The derived and assembled parts update straight away;
- **edit any assembled section** in place (the hook, pillars, art, palette, level, first 60 seconds,
  audio, risks). An edited section is kept as the creator's own and is not overwritten by later changes;
- **fill the authored sections** (who it's for, market, team, time) or leave them as open questions;
- press **Sign off**, which records who signed, the date and a version number.

Sign off is enabled when every **required** field in section 3 is set. There is no per-section ticking
(decision 8): the page itself is the review.

Changing a chosen field after sign-off makes a new version. Assembled sections the creator hasn't
edited are re-picked; edited ones are kept and flagged so the creator can check they still fit.

---

## 7. The decisions

| # | Decision | Agreed |
|---|---|---|
| 1 | One list of game types | **The randomiser's 24.** The questions tool is cut down to the same 24, and more are added to both over time. |
| 2 | Game types without questions yet | **Allowed.** They get their category's starter device plan; the build steps are worked out from the GDD afterwards for every type. The GDD's job is to be a solid, complete description. |
| 3 | Setting and brand together? | **One or the other**, as the randomiser does now. |
| 4 | How the shape of play is set | **One confirm screen** with the game type's defaults. |
| 5 | Tone | **The creator picks it**, in every tool. |
| 6 | Type and colour | **A pre-made palette and font set per setting and per brand**, editable on the sign-off page. |
| 7 | Build time | **A rough size only** in the GDD. Hours come with the course. |
| 8 | AI at run time, and review | **Run-time AI only in the chat and the post-sign-off build plan.** Everything else is pre-written. Review happens on **one sign-off page** where the creator can change anything and signs once. |
| 9 | What the creator takes away | **The full GDD** in the *Closing Time* order, **plus a one-page brief**. |

The game type mapping behind decision 1:

| Randomiser | Catalogue | Status |
|---|---|---|
| Box Fight, Zone Wars, Deathrun, Prop Hunt, Escape Room, Tycoon | same name | researched |
| Red vs Blue | Team Elimination | researched |
| Gun Game | Elimination / Deathmatch | researched, **loose** (no weapon-progression question) |
| Parkour Obby | Parkour | researched |
| Racing | Circuit Racing | researched |
| Hide and Seek | Prop Hunt / Hide-and-Seek | researched (shares with Prop Hunt) |
| Horror Map | Horror Chase | researched |
| Infection, Tower Defence, Horde Survival, Open World Adventure, Social Hub, Sports Game | Infection, Tower Defense, Wave / Horde Survival, Open-World Questing, Social Hangout, Team Sports | draft |
| Murder Mystery | Social Deduction | draft |
| Simulator | Incremental / Clicker | draft, **loose** |
| Boss Fight | Boss Rush | draft, **loose** (one boss vs several) |
| Capture the Flag | Objective Shooter | draft, **loose** |
| Metroidvania | Exploration / Scavenger Hunt | draft, **poor match** |
| Heist | Stealth Escape | draft, **loose** |

The six loose matches may be better as their own catalogue entries, which is part of "add more over
time".

---

## 8. The work this implies (not started)

### The content library (the biggest new piece)

Written once, ahead of time, and stored as data in the repo. Writing it can use AI as a one-off job;
what matters is that it's checked once and served to everyone.

| Written per | How many | Content |
|---|---|---|
| Game type | 24 | Shape defaults (B1–B5), default tone, pillars, first 60 seconds, layout and pacing per world, risks, size band. *What it is*, the core loop and the layout tip already exist for the researched types. |
| Setting | 24 | Art direction, inspirations, "away from the default look", palette and fonts, audio |
| Brand | 7 | The same as a setting, written to the brand's rules |
| Tone | 13 | The hook line, plus how it shifts the pillars, art, audio and first 60 seconds |
| World | 6 | Level layout notes |

Each piece needs fixed slots so pieces combine cleanly (for example, a setting's art direction with a
gap the tone fills), and a word budget so the printed page doesn't overflow.

### Changes to the tools

- **Shared:** move the per-type defaults out of `pitch.js` `TYPE_VOICE` and `randomiser.json` into one
  place, and fix the Zone Wars disagreement while doing it. Give the randomiser's game types their
  `gameTypeKey` and use brand ids. Save `experienceLevel`. Update `gdd-template.json`: rename its
  answer inputs to the record's field names, and change its proposed slots to assembled.
- **Questions:** limit the type screens to the 24. Add the shape confirm, setting and tone screens.
- **Randomiser:** after the spin, hand over to the same type-question, shape, brand-rules and sign-off
  screens.
- **AI chat:** give the model the record as a structured-output schema with these exact values, and the
  catalogue's questions for the chosen type. It's finished when the record is complete, and it hands
  over to the same sign-off page.
- **New:** the sign-off page (section 6), the GDD and brief renderers reading the record, and the
  post-sign-off build-plan breakdown (section 5).
