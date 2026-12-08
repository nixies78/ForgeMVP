# Question for the panel: where could AI fill in the guide, and what could be dropped?

You are an expert in product design, onboarding flows and applied LLM use. Answer in the fixed shape at the end, under about 1100 words.

## The product

**UEFN Game Guide ("Forge")** is a web tool for people who make games in UEFN (Unreal Editor for Fortnite). A creator with a game idea clicks through screens; the answers become a game design document (HTML and PDF), a sign-off page, and a build plan with devices. Most creators are not experts. The guide is entirely click-through today: no free text except the game name. Everything is rules and lookup tables; there is no AI in the flow (a separate optional AI chat exists).

## The pipeline today (in order)

**Part 1, How it plays (the question route, 4 to 11 screens depending on answers):**
1. What players do (9 verb tiles: Fight, Explore, Solve, Build, Race, ...)
2. How many players (4 bands)
3. What age it is for
4. Which fits closest (one of 66 "setups", skipped when only one fits)
5. What else is in the game (tick-list)
6. How it is structured
7. How players progress (nine choices, some locked by ticks)
8. How players play together (skipped for solo)
9. How a big match plays out (17 plus players only)
10. How long a session is
11. Rules and winning (the type's own questions, earning, rounds, how it is won, scariness, violence, flashing lights)

Then, each its own screen unless one choice fits: **Camera** (about 4 choices), **Controls** (about 3), **How you win** (when the route did not settle it), **How it plays** (shape summary: players, session, world), **Brand** (original or a licensed brand), **Setting** (71 places in 9 groups), **Tone** (about 5 families, ~30 tones).

**Part 2, How it looks:** Art style family (8) -> Art style (28, each a picture) -> Colours (49 palettes, or make your own) -> **How it looks** (a page of 8 cards, each with a best guess and its own page: Light, Characters, World, UI style (10 kits), HUD amount, HUD contents (18 elements, a minimap follow-up), Finish). A tour mode walks every card.

**Part 3, Finish:** Name your game (4 ideas or type one) -> About you: experience level, who is building it (team), how logic is made, how assets are made -> sign-off page (editable document, PDF) -> optional walkthrough.

Every screen already shows a "best guess" computed by rules from earlier answers (for example the UI style from the art style, setting and tone). A creator can accept all guesses, so a minimal path today is still roughly 25 to 40 clicks across 25 to 35 screens.

The document has a verified, rules-only "Business case" section for custom player outfits (islands that replace players' outfits are not eligible for engagement payouts; this wording must stay rule-based and never be written by a model).

## A comparable change we already made (the Business lab)

In a sister prototype, a long business-case question route was cut to: Start, Name, and ONE page of 7 editable cards. The cards are filled at once by rules plus one fast cheap AI text call (gemini-2.5-flash-lite, about 1000 words in and out, under a cent per case, about 5 seconds), cached per set of answers; each card has Regenerate and Accept, Accept all at the bottom; if the AI call fails the page shows the rules-only fill. Money and outfit rules stay fixed rules. AI text is labelled "AI draft".

## What we ask

The owner wants to know if the main guide could work the same way: the creator writes a sentence or two ("describe your game"), and the guide fills in as much as possible as editable cards instead of click-through questions.

Answer these, using the numbers above:

**(a) Drop, merge or derive:** which screens or questions can be dropped, merged, or derived from earlier answers? Name them.
**(b) AI fill-in:** which can be auto-filled by AI (or rules) from a short description and shown as editable cards? Which should stay real choices the creator makes?
**(c) Model fit:** which AI calls are fast and cheap (name a model class) and which should stay rules-only or a bigger model?
**(d) Minimal route:** what does a minimal route look like? Target: under 10 clicks to a first good document, with a deeper route optional. List the screens in order with click counts.
**(e) Risks:** wrong AI guesses, cost, privacy, offline use, trust, and the rules-only outfit/payout wording. How do you mitigate each?
**(f) Cost:** an honest estimate of AI cost per finished game (input and output tokens, calls, model), and for 10,000 games.

## Answer in exactly this shape

1. **Verdict in two sentences.**
2. **Drop / merge / derive** (table: screen, action, why).
3. **AI-filled cards vs real choices** (two short lists).
4. **Model and call plan** (table: call, model class, rough tokens, latency, cost).
5. **Minimal route** (numbered screens with clicks; total clicks).
6. **Risks and mitigations** (bullets).
7. **Cost per game** (a number with the working).
8. **The one thing you would build first.**
