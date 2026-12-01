# The design record: one set of fields for all three tools

**Status: proposal, for sign-off (2026-12-01).** Nothing in the app has changed yet. Section 7 lists the
decisions needed before any tool is changed.

## The problem in one paragraph

Forge has three ways in: the **multiple-choice questions** (`public/js/guide/`), the **randomiser**
(`public/data/randomiser.json`) and the **AI chat** (mockups only). Every one of them has to end in the
same game design document (GDD), and the GDD has to carry enough for Forge to generate a course from it.
Today the three tools collect different things, in different words, and none of them collects
everything the GDD needs. So the proposal is to stop thinking "three tools, one document" and to define
**one record** in the middle: the **design record**. Each tool's only job is to fill the record. The GDD
is generated from the record, and the course from the signed-off GDD.

```
 Questions ─┐
 Randomiser ├──▶  design record  ──▶  GDD (signed off)  ──▶  course / lessons
 AI chat ───┘     (this document)      gdd-template.json      walkthrough steps
```

The rule that makes it work: **every field in the record uses one vocabulary, with fixed ids and fixed
values, whichever tool filled it.** Two people who reach the same game by different tools get the
same record, the same GDD and the same course.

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
   type and 12 on a draft, and six of the 24 are only loose matches. See the table in section 7, decision 1.
3. **Two copies of the "facts" already disagree.** Zone Wars is "Squads · A shrinking zone" in
   `pitch.js` and "Everyone for themselves · One arena" in `randomiser.json`.

---

## 2. How to read the field tables

Every field has a **kind**, using the three kinds `gdd-template.json` already defines plus one more:

| Kind | Meaning | Who fills it |
|---|---|---|
| **chosen** | A decision the creator makes, from a fixed list. *New: the template had no name for this.* | The creator, through whichever tool |
| **derived** | Computed from the catalogue and the chosen fields. Never generated, never typed. | Forge |
| **proposed** | Drafted by AI from the chosen and derived fields, marked as a draft until the creator accepts or rewrites it | AI, then the creator |
| **authored** | Only the creator can answer it. AI must never fill it. | The creator, or left as an open question |

**Required** means the GDD cannot be signed off without it. **Default** means Forge pre-fills it from
the game type and the creator only has to confirm it.

---

## 3. The design record

### A. The anchor (decides everything else)

| # | Field | Kind | Values | Required | Questions | Randomiser | AI chat |
|---|---|---|---|---|---|---|---|
| A1 | `gameTypeKey` | chosen | A catalogue id, e.g. `party_prop_hunt` | **Yes** | Category, then type screens (as now) | The game type reel, mapped to an id | AI picks from the catalogue list and confirms it with the creator |
| A2 | `categoryKey` | derived | From A1 | Yes | — | — | — |
| A3 | `brandKey` | chosen | `original` or one of the 7 brand ids | **Yes** (default `original`) | Brand screen (as now) | A brand landing on the flavour reel | AI asks; default Original |
| A4 | `brandRulesAccepted` | chosen | true / false, plus the date | **Yes** if A3 ≠ `original` | Restriction screen (as now) | Must show the same screen before the GDD | Must show the same screen before the GDD |
| A5 | `answers` | chosen | `[{qId, optionValue}]`, one per question the type has in the catalogue | **Yes**, every question answered | Question screens (as now) | **New:** asked after the spin, or the type's defaults offered for confirmation | **New:** AI must ask the type's real catalogue questions, not its own |

### B. The shape of play (one row of facts, the same for every game)

These are the randomiser's facts and the GDD's `identity.facts`, made into proper fields with fixed
values. Each game type supplies a **default** for each, so a creator who just accepts them still gets
a complete record. The GDD's level-design, pacing and pitch drafts lean on these more than on anything
else.

| # | Field | Kind | Values | Required | Default from |
|---|---|---|---|---|---|
| B1 | `verb` | derived | Fighting, Getting through, Hiding, Hunting, Solving, Surviving, Building, Collecting, Defending, Scoring, Exploring, Sneaking, Hanging out | Yes | Game type |
| B2 | `players` | chosen | Teams against each other, Everyone for themselves, A few against many, Together against the game, On your own | **Yes** | Game type |
| B3 | `playerCount` | chosen | 1, 2–4, 5–10, 10–20, 20–50 | **Yes** | Game type |
| B4 | `world` | chosen | One arena, A course, A tower, Rooms and corridors, A hub with branches, A big open space | **Yes** | Game type |
| B5 | `session` | chosen | Under 5 minutes, 5–15 minutes, 15–45 minutes, Longer than that, As long as you like | **Yes** | Game type |

How each tool fills B2–B5:

- **Questions:** one new screen after the type questions: "Here's how this game usually plays," showing
  the four defaults, each one changeable.
- **Randomiser:** the defaults come with the game type, and the same confirm screen follows the spin.
- **AI chat:** AI extracts them from the conversation ("four of us, ten-minute rounds") and must map
  them onto these values. Anything it can't map stays at the default and is shown to the creator.

### C. The fiction and the feel

| # | Field | Kind | Values | Required | Questions | Randomiser | AI chat |
|---|---|---|---|---|---|---|---|
| C1 | `setting` | chosen | One of the 24 flavours (Vampires … Fairy tale), or `brand` when A3 is a real brand | **Yes** | **New screen** | The flavour reel | AI maps the conversation to a flavour and confirms it |
| C2 | `tone` | chosen | One of the 13 hooks (Dry and deadpan … Weird, played straight). Each carries mood tags | **Yes** | **New screen** (default from the type) | The hook reel | AI maps "spooky, but nothing that jumps out" to a hook and confirms it |
| C3 | `name` | authored | Free text, up to 60 characters | **Yes**, at sign-off | Summary (as now) | Asked at the summary | Asked at the summary |

### D. About the creator (decides the course, not the game)

| # | Field | Kind | Values | Required | Notes |
|---|---|---|---|---|---|
| D1 | `experienceLevel` | chosen | beginner, some, experienced, expert | **Yes** | Already asked, but **never saved** today. The course needs it, so it moves into the record and into the GDD. |
| D2 | `team` | authored | Solo, 2–3, 4 or more | No | Scales the build plan and timings. Optional; left as a question if blank. |
| D3 | `timeAvailable` | authored | A weekend, A few weeks, Longer | No | Same. |

D2 and D3 are **authored**: they're the creator's facts, and AI must not guess them.

---

## 4. What the GDD then contains, and where each part comes from

The sections follow the *Closing Time* reference GDD (`Downloads\Closing-Time-GDD.pdf`, 8 pages). The
"from" column shows which record fields feed each part.

| GDD section | Part | Kind | From |
|---|---|---|---|
| **Cover** | Name, strapline, facts strip, version, date | derived | C3, A1, B1–B5, C1, C2 |
| **1. Summary** | What it is | derived | Catalogue description for A1 |
| | The hook (one sentence on why it's worth playing) | proposed | A1, B2–B5, C1, C2, A5 |
| | Core loop, win and lose | derived | Catalogue `core_loop` for A1, plus A5 |
| | Pillars (three) | proposed | A1, C2, A5 |
| | Who it is for | authored | — |
| **2. Art style** | Direction and inspirations | proposed | C1, C2, A3, A1 |
| | Brand rules that apply | derived | A3, A4 |
| **3. Type and colour** | Fonts and palette | authored (or proposed, see decision 6) | C1, C2 |
| **4. Level design** | Layout tip | derived | Catalogue `layout_tip` |
| | Layout and pacing | proposed | B3, B4, B5, A5, core loop |
| **5. Rules** | Rules of play (players, session, win, lose, respawn …) | derived | B2–B5, A5, core loop |
| | The first 60 seconds | proposed | Core loop entry, B4, C2 |
| **6. Systems** | Device plan, settings, what each answer changed | derived | `rebuildDevices(A1, A5)` |
| | Audio | proposed | C2, C1, A1 |
| **7. Build plan** | Phases and modules | derived | The device plan grouped by build phase (`tools/gdds/model.mjs`) |
| | Time per phase | derived *(needs data, see decision 7)* | Device plan, D1, D2 |
| | Market and monetisation | authored | — |
| | Risks | proposed | A1, A5, B2–B5 |
| **Sign-off** | Signed off by, date, version; what is still a draft | derived + authored | Section 6 |

Everything marked **derived** is exactly what the questions tool can already compute, which is why the
record keeps its game types and answers in the catalogue's own ids.

---

## 5. What the course needs from the signed-off GDD

The lesson pages (`support/lessons-concepts-brief.md`) and the walkthrough (`WALKTHROUGH_STEPS` in
`public/js/guide/content.js`) need:

| Course needs | From |
|---|---|
| Breadcrumb: category › game type · brand | A2, A1, A3 |
| Which steps to include, and how much to explain | D1 (beginner gets Basic Navigation) |
| The device list for "Add your core game loop devices" | The device plan |
| The layout tip for "Block out your island" | Catalogue `layout_tip` |
| Brand and polish devices for "Make it look good" | A3, the art direction (once accepted) |
| The AI-agent prompt for each step | Generated from the GDD: the signed-off GDD is the context the prompt hands to the agent |
| Module order and time per module | The build plan (GDD section 7) |

The course reads the GDD, never the conversation or the reels. That's the guarantee the three tools
produce the same course.

---

## 6. When a GDD can be signed off

Every tool shows the same summary screen, and **Sign off** is enabled only when:

1. Every **required** field in section 3 is set (A1–A5, B2–B5, C1–C3, D1).
2. Every **proposed** section has been looked at and marked **accepted** or **rewritten**. A section
   left as a draft blocks sign-off, or prints as a draft (decision 8).
3. **Authored** sections are either filled by the creator or printed as open questions. They never
   block, and AI never fills them.
4. The gates in `gdd-template.json` pass: no numbers in AI prose, every draft says what it was drafted
   from, word budgets, and the must-not lists.

The signed-off GDD gets a version number. Changing any chosen field afterwards makes a new version and
regenerates the derived parts, and any AI section that depended on that field goes back to draft.

---

## 7. Decisions needed

My recommendation is first in each.

1. **One list of game types.** Use the catalogue (`uefn_device_logic.json`) as the only list, and give
   each randomiser game type a `gameTypeKey`. The current mapping:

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

   *Choice:* (a) keep all 24 on the reel and let draft types produce a "baseline only" GDD, (b) spin
   only researched types until more are written, or (c) add the missing types to the catalogue.
2. **Draft game types in a GDD.** Allow them, with the device plan clearly marked "baseline only", or
   require a researched type before sign-off.
3. **Setting and brand together?** On the randomiser a brand *replaces* the flavour. Keep that rule
   everywhere (C1 = `brand` when a brand is chosen), or allow both (e.g. LEGO + Haunted house).
4. **Shape fields: defaults or questions?** Show B2–B5 as defaults to confirm (one screen), or ask each
   one as its own question.
5. **Tone: chosen, or proposed?** Make the hook a choice for everyone (my recommendation, since the
   randomiser already does), or let AI propose it from the rest of the record.
6. **Type and colour.** Keep it authored (the template's current position), or let AI propose a palette
   from the setting and tone, as *Closing Time* has one.
7. **Build times.** The build plan needs a time per module. This is a data job (a time cost per device
   and per experience level), not a layout one. Do we want it in v1, or print modules without hours?
8. **Unreviewed drafts at sign-off.** Block sign-off, or allow it with the drafts printed as drafts.
9. **Which GDD layout is the signed-off one.** The repo has three (Brief, Sprint Pack, Ledger). I'd
   sign off one full document in the *Closing Time* order (section 4), and keep the Brief as its
   one-page cover.

---

## 8. What this means for each tool (follow-on work, not started)

- **Shared:** move the per-type defaults (B1–B5, default C2) out of `pitch.js` `TYPE_VOICE` and
  `randomiser.json` into the catalogue, so there is one copy. Fix the Zone Wars disagreement while
  doing it. Rename the GDD template's answer inputs to the record's field names. Save `experienceLevel`.
- **Questions:** add the setting, tone and shape screens.
- **Randomiser:** add `gameTypeKey` to each game type and use brand ids. After the spin, hand over to
  the same type-question, shape and brand-rules screens as the questions tool.
- **AI chat:** give the model the record as a structured-output schema with these exact values, and the
  catalogue's questions for the chosen type. It is finished when the record is complete (the
  workbench mockup's "nothing owed" rule), and it hands over to the same summary screen.
