# The gameplay question route in the guide (ported from ForgeRouteLab, 2026-12-07)

The guide's first questions (the category list, the game type list, then the type's own questions) are replaced by the route that
`C:\VibeCoding\ForgeRouteLab` tested. The lab stays as it is (it is the reference); this is the same logic running inside the guide.

## Where it lives

| Part | File |
|---|---|
| Data (verbs, 66 setups and their folds, tick-list, structures, progress, bands, ages, scare and violence scales) | `public/js/route/route-data.js` |
| "Like: ..." examples (one place to edit) | `public/js/route/route-examples.js` |
| Logic: which setups fit a player count, locked progress choices, age limits, the rules questions, the summary | `public/js/route/engine.js` |
| The glue: route answers -> game type, the type's own answers, who plays, how many, session, how it is won | `public/js/route/apply.js` |
| The screen (one screen, one step at a time, `#/route/<step>`) | `public/js/guide/screens/route.js` |
| Tests | `tests/route-logic.test.mjs` (the lab's checks, run on the guide's own types), `tests/route-guide.test.mjs` (the guide side) |

The three files in `public/js/route/` are the lab's, wrapped as modules, with three deliberate edits (see "What changed from the lab").
Everything else in the guide that the lab did not cover is untouched.

## The flow now

Home, **Start questions**, then (`#/route/<step>`):

1. What players do (9 tiles with "Like: ...")
2. How many players (Just one / 2 to 4 / 5 to 16 / 17 plus), each says how many setups fit
3. What age it is for
4. Which fits closest (skipped when only one setup fits: "picked for you", with a Change link on the next page)
5. What else is in the game (tick-list)
6. How it is structured
7. How players progress (nine choices; those you ticked earlier are locked on)
8. How players play together (skipped for solo and when only one way fits)
9. How a big match plays out (17 plus only)
10. How long a session is (and a match or mission length)
11. Rules and winning (the type's own questions plus earning, rounds, how it is won, scariness, violence, flashing lights, each limited by the age)

Then the guide goes on as before: Camera, Controls, How you win (only when the route could not settle it), How it plays, Brand, Setting,
Tone, the look pages, Name, About you, the design document. Between 4 and 11 route pages are shown depending on the answers.

## What the route settles for the rest of the guide

`applyRouteToState` runs when the last route page is finished (and again if the creator goes back and changes an answer):

- the **game type**: the first Forge type the chosen setup (or folded arrangement) maps to; the **category** follows from it;
- the type's own **answers**: every question of that type the route carried (some are answered for the creator from earlier ticks);
- **who plays** (teams, everyone for themselves, a few against many, together against the game, on your own), **how many** and **how long a
  session is**, shown on How it plays as the creator's own picks;
- **how it is won**: the nearest win condition the game type allows (so the guide's own How you win page is only asked when the route
  could not settle it).

Camera, controls, brand, setting, tone and the look pages are not in the route and still ask.

The route's answers are kept in `design.route` (a plain object), so a saved game, a session reload and a share link (`route=<json>`)
all carry it. A design that did not come through the route (the randomiser, the chat, an older link or save) has no `route` and
behaves exactly as before.

## The design document

A new section **How it plays** (after Summary) lists, from the route's own summary, every answer in words: how many players, the age, what
players do, what else is in it, structure, progress, how players play together, big match flow, session length, rules, rounds and
winning. Every line comes from an answer (the lab's rule), no line is empty, and a design with no route has no such section. The PDF
and the sign-off page draw it like any other section.

## What changed from the lab (and why)

1. **The lab's extra answers are now real answers.** The lab added answers to ForgeMVP's thin questions in code (a few lives; respawn in
   waves; a zone that moves; revive a limited number of times; no weapon, just a touch; a shop character; on foot and in vehicles;
   checkpoints in any order; pick a class or hero; buy gear each round). They are now options in `public/data/uefn_device_logic.json`
   with device effects (for example a moving zone adds the Advanced Storm Controller and Beacon), so the device plan and the document
   use them. Their labels were shortened to the guide's 26-character rule. The buy phase is still only offered when upgrades are
   ticked in a match game.
2. **How it is won is asked once.** The lab asked "How does a player or team win?" on the Rules page; the guide also has a How you win
   page. The route's answer wins: it is mapped to the nearest win condition the type allows, and the guide's page is skipped when that
   worked. (Tycoon's old "How does a player win?" question is still answered by the win condition, as before.)
3. **No lab summary page.** The lab ended on a summary; the guide ends on the design document, which now has the route's sections.
4. **The category and game type lists are no longer reachable from the start.** The screens are still in the code (old links and the
   "Change game type" paths keep working); a game that came through the route changes its type on the route's own page.
5. **Who plays against whom / how many / how long a session** are no longer guessed for a game that came through the route: the route
   chose them. If the creator changes one of those cards on How it plays afterwards, the document's "How it plays" lines still say what
   the route said (known gap: the route and that card are not linked back).

## Icons

Every choice on the route pages is a picture card. The 66 setups reuse the game type pictures; the answers to the types' own questions
reuse their answer pictures. Everything else is new, in `public/concepts/_media/choice-icons/route/<prefix>-<id>.webp` (three recolourable
masks each): v activity, b player count, g age, k tick-list, s structure, p progress, m playing together, h big match flow, d session length,
r match length, x scariness, y violence, f flashing lights, e what players earn, o rounds, w how it is won, z an arrangement that shares a
game type with its sibling. The list is generated by `node tools/route-icons-manifest.mjs` into `.local/route-icons/manifest.json`.

## Match or mission length

Asked on the session page only for a game built from matches or missions: the structure is one of those and the setup itself is (the 47 of 66 setups whose usual structure is matches or missions). A roam-the-world, hangout or tycoon-style setup (19 setups: structure world or base) never shows it, it is not in the document, and a stale answer is cleared when the setup changes. Only lengths that fit inside the visit are listed.

## Nothing to choose, nothing shown

A step or block with no real choice is not shown: the answer is still recorded and in the document. Session length is skipped for setups that fix it (tycoon, run a shop; the session page then disappears if match length is not asked either); the tick-list step is skipped when a setup has no extras; the structure step when one structure fits; rules questions already settled by earlier answers are hidden instead of shown as "Already answered". The guide's own Camera, Controls, How you win and look pages already skipped themselves when one choice fits.

## Not done / known gaps

- The lab's "describe it", "just the basics" and one-sentence pitch are switched off in `route-data.js` (`D.FEATURES`), as they were in the lab.
- Community hub and "a character in a story world" have no "Like: ..." example yet (same as the lab; listed in `route-examples.js` MISSING).
- The lab's Level 4 text for the 84 types with no questions of their own is the generic loop set.
- Not checked: a real creator using it; phone width; 1024 and 1900 wide; downloads.
