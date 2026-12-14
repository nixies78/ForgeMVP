# Design council: how should the guide ask about the look and feel?

Run 2026-12-14 for Ed. **Research only. Nothing in the app has changed.**

**What we did.** One brief ([question.md](question.md)) went to five AI advisers from four makers. It described how the guide asks about the look today, Ed's draft pipeline (feeling, references, colour, specifics, prompt style guide, world, player and enemies), the "Describe your game" pre-fill requirement, and the hard rule that the questions must never limit a strong idea. Each adviser proposed one route. Their replies are saved untouched in [replies/](replies/).

**Advisers:** GPT-6 Astra and GPT-5.4 (OpenAI), Gemini 4 Carbon (Google), Nemotron 3.5 Super (NVIDIA), Claude Sonnet (Anthropic). Six text calls in all (Nemotron's first reply was cut short and was run again); no images.

## The headline

**All five back feeling first, and all five want references of any kind, broken down before use.** Four of five put references straight after feeling, as Ed has it; Gemini puts the place first ("tense in a submarine and tense in a supermarket need different colours"). On the rest of the draft they say three things:

1. **Colour comes later than in Ed's draft.** It needs a look to colour. All five put it after the style decision; Gemini merges it with light ("in a 3D engine, light is colour").
2. **"Specifics" is too vague** (three say so outright). The most useful specific is a **"never"** list: what the look must not be.
3. **Each reference must be broken into "borrow" and "leave"** before it is used, and image prompts use the traits, never the game or artist's name. That keeps generated art on target *and* stops it copying an existing game.

## Where they agree

| | What they say | Who |
|---|---|---|
| 1 | **Feeling first**, before style. Today Setting comes before Tone, which lets "Suburbs" decide the colours before anyone has said it is a horror game. | 5 of 5 |
| 2 | **References of any kind** (films, cartoons, places, eras, materials, objects, uploads), as free text, never limited to a catalogue. Non-game references are the most useful. Gemini would offer each setting's four non-game inspirations as ready-made reference chips ("pure gold"). | 5 of 5 (4 put them second; Gemini third, after place) |
| 3 | **Borrow / leave per reference.** "Like Cuphead" becomes *borrow: 1930s rubber-hose animation, ink outlines, aged paper; leave: its characters, enemies, logo*. The AI proposes the split (Gemini: as tickable trait chips); the creator edits it. | 5 of 5 |
| 4 | **Never put a game, studio or living artist name in an image prompt.** Names stay in the GDD as "inspired by". | 5 of 5 |
| 5 | **Colour after style**, offered as palettes from the references, mood sets, or your own. Keep today's colour roles and readability warning. | 5 of 5 |
| 6 | **Free text on every page**, beside or above the tiles, not hidden under "Other". | 5 of 5 |
| 7 | **Drop the two-step "style family, then style".** One decision, one screen (how to replace it is where they split, below). | 5 of 5 |
| 8 | **Style guide = a fixed style block + a changing subject line.** The same block goes into every world, character and enemy image; only "a wide shot of the ticket booth" or "a common enemy" changes. Sonnet and Astra also keep approved images and feed them back as references so later images match. | 5 of 5 |
| 9 | **A "must keep / never include" question** in the creator's own words, carried into the style guide and the image prompts' negatives. | 4 of 5 (Gemini builds the negatives automatically instead) |
| 10 | **Keep the creator's own words** next to every structured answer, and print them in the GDD. Never quietly turn a custom answer into the nearest tile. | 4 of 5 (Gemini turns the words into the fields, and never overrides an explicit pick) |
| 11 | **Setting moves after references** and becomes a confirmation, with the 73 settings as a browse-and-inspire list. | 4 of 5 (Gemini keeps it early, with free text on top and about half the settings cut) |
| 12 | **Be honest that players keep their own Fortnite outfits.** Ask about the characters the creator adds (enemies, NPCs); a player-character image only where the game really has one. Gemini: "generating bespoke protagonist art misleads beginners". | 4 of 5 (GPT-5.4 asks for a player card) |
| 13 | **Check the look on one picture before making many.** One world image after the look is confirmed, then characters. | 4 of 5 (GPT-5.4 also shows mood boards early) |

## Pre-filling from "Describe your game"

All five say the description should pre-fill the art answers, and roughly agree on what it can and cannot do.

| A description can fill (fairly sure) | Only a guess | Should not be tagged as from the description |
|---|---|---|
| Feeling words ("creepy", "cosy"), setting, named references, era, any named colour or style ("pixel art"), the enemies in broad terms, "never" lines | Art style, light and time of day, level of detail, finish | Exact palette and colour roles, what to borrow versus leave, the player character, UI and HUD, build method. These stay ordinary best guesses (Gemini, GPT-5.4) |

How to show it, combining their ideas:

- **A "receipt" before the first look question** (Gemini): *"Here's what we pictured from your description: Creepy mood · 1940s station · Black and white with one glow. Edit any as we go."*
- **Two kinds of tag, not one.** "From your description" for what they actually wrote, and a louder "Guessed from your description, check this" for an inference. Each shows the words it came from: *you wrote "creepy fairground at night"*. (Gemini, Astra, Sonnet, GPT-5.4; Nemotron puts the tag on the tile itself so it can't be missed.)
- **A low-confidence guess shows two or three options, not one** ("Maybe this?"), so a wrong guess never looks settled. (Astra, Nemotron)
- **One review page** at the end listing every guess, inferred ones first. (Sonnet, GPT-5.4, Astra, Gemini)
- **A named game is a reference, not the whole answer.** Someone who says "like Slay the Spire" may mean its structure, not its look. Fill it as reference traits the creator can strike out. (Astra, Sonnet, Gemini)
- Once the creator touches an answer it is theirs, and later guesses never overwrite it. (Astra, Nemotron, Gemini)

## Where they split

| Decision | Options | Who |
|---|---|---|
| **How to choose the style** (replacing family + style) | **The AI writes three complete "looks"** from the feeling and references (name, two lines, swatches, later a picture): pick one, mix two, or write your own. The 28 styles stay as "browse the list". | Sonnet |
| | **A few plain style rules**: shape (rounded, chunky, sharp), surface (clean, worn, glossy, handmade), detail (simple to dense), realism (stylised to realistic), movement (calm to chaotic). | GPT-5.4 |
| | **The same little scene drawn in different treatments**: pick the closest or describe your own. | Astra |
| | **One page of styles** with free text above (Gemini trims to 14 tiles plus a Fortnite pieces / mix / from scratch switch; Nemotron keeps all 28). | Gemini, Nemotron |
| **Place before or after references and style** | Place straight after feeling (Gemini). World before style: "sci-fi" could be clean plastic or battered steel (Astra). | Gemini, Astra |
| | References, then style, then world, so "suburbs" can come out eerie, toy-like or comic. | GPT-5.4, Sonnet, Nemotron |
| **When to show images** | Early: small "look" cards or mood boards right after feeling and references, to react to. | Sonnet, GPT-5.4 |
| | One world "postcard" after light and colour, from the game's own camera, with steer buttons (darker, chunkier shapes, less clutter), before any characters. | Gemini, Nemotron |
| | Not during the questions at all: one gameplay-view scene after the review page. Pictures during questions make a wrong guess look convincing. | Astra |
| **Brand** | Fold it into references. | Nemotron |
| | Only for client or brand projects (a small link for everyone else). | Gemini |
| | Keep it, but ask "do you have the brand's guidelines and permission?" before it locks anything. | Astra |
| **Today's tone names** | "A bit clever" for a fast decision; split feelings from play properties. | GPT-5.4 (Astra agrees on the split) |
| | "Superb" copy, keep the 19 tiles as they are. | Gemini |

## Good ideas only one adviser had

- **Astra:** a feeling can have a **contrast** ("welcoming at first, increasingly unsettling"). Allow **mixed rules** ("the buildings are paper, the machines are real iron"). **Flag contradictions as questions**: "near-darkness but fast target spotting: where does the contrast come from?" Ask whether a steer applies to **this image or the whole project**. For a game jam, a "handmade ceramic city" becomes a few signature props, proposed openly, not quietly swapped for generic Fortnite scenery.
- **Sonnet:** "**What's yours that none of these have?**" as one optional line when several references are given; it becomes the game's signature. A soft warning when one game reference has most of the "borrow" boxes ticked. Steering buttons that **write back to the style guide** ("added to Never: glossy shine"). Images marked **stale** when a style field changes.
- **Gemini:** **light and colour on one page**, on the live mock-up scene. In image prompts use **colour names, not hex codes** (image models misread hexes). Draw enemies on a **neutral backdrop with rim light** so the world's fog doesn't swallow them, with a **grey Fortnite-sized mannequin** beside them for scale instead of an invented player skin. Warns about the "**concept art catfish**": a lovely generated picture nobody can build in UEFN.
- **GPT-5.4:** **"Generate from references"** as a palette option. A fixed **consistency line** in the style guide: "Across all images, always…".
- **Nemotron:** a typed style that isn't in the list gets **its own definition and look words on the fly**. "**Match this**": upload an image and the style guide is rewritten to match it. For a game jam, three ready-made "**vibe packs**" (feeling + reference + style + palette) on one screen.

## Project scope

Astra and GPT-5.4 put it best: **scope changes how much is asked, never what ambition is allowed.** The others' depth plans fit this:

| Scope | What the look questions become |
|---|---|
| **Sketch** (game jam, a week) | Feeling, references or one line, then a ready-made look and the postcard. Everything else best-guessed. A one-page style guide, one image. A few minutes. |
| **Standard** (fun, learning, portfolio) | The full route with skips; the detail cards only if opened. |
| **Full** (pitch, release) | References encouraged, borrow/leave, the full detail cards, world plus two or three enemy images. |
| **Production** (studio, client) | Adds a required "never" list, a sources-and-rights note per reference, brand permission, a versioned style guide, sign-off, extra image sets (props, UI, lighting states), UEFN memory and custom-material notes. |

## Biggest risk

Four of five: **a polished AI interpretation that isn't the creator's idea**, made worse by good-looking pictures. GPT-5.4 adds that more free text slows beginners down. Gemini names a different one: **pictures nobody can build in UEFN**, so the creator drops the GDD as soon as they open the editor.

**Cheap check, a week, no build** (merging Astra's, Sonnet's and Gemini's tests): eight people, four with a strong idea and four with none. Before they start, the strong-idea four write down three must-keeps and three never-wants. Run a clickable mock-up where a prompt fills the answers from their description, with **one deliberately wrong guess planted**. Measure: did they spot and fix it, did the final style guide keep their must-keeps, how long beginners took (aim under six minutes), and could a stranger read the style guide and describe the look. Then fifteen minutes in a blank UEFN project: "show me the first three things you'd place or change to match this page".

---

## My recommendation

Ed's pipeline is right at the front and needs reordering at the back. This is the route I'd build, taking the strongest piece from each adviser:

| # | Page | Answer | Notes |
|---|---|---|---|
| 0 | **What we pictured** | Gemini's receipt: what the description gave us, exact and guessed answers marked differently | Only when there is a description |
| 1 | **How should it feel?** | Free text above today's tones (five families first), optional "and then…" contrast | Pre-filled from the description. Move "Better with friends" and similar play properties out of the tone list |
| 2 | **What's it like?** | Reference cards: type anything, paste a link or drop an image. For anyone with none, suggestions from the feeling and description. Each card shows its **borrow / leave** as tickable trait chips | Names go to the GDD's "Inspired by", traits to the style guide. One optional line: "What's yours that none of these have?" |
| 3 | **Where is it?** | Free text first, the settings as browse; their inspirations offered back as reference chips | Usually a one-click confirm by now |
| 4 | **Pick your look** | Three looks written from pages 1 to 3 (Sonnet), each shown on **the same little scene** (Astra): pick, mix or write your own; the 28 styles as "browse the list" | Replaces the family and style pages |
| 5 | **Light and colour** | One page on the live scene: time of day and fog, then palettes from the references, the mood sets or your own; roles and readability warning kept | Gemini's merge; Light leaves the detail cards |
| 6 | **Must keep, and never** | Two short free-text boxes | Feeds the prompt negatives |
| 7 | **How it looks** | Today's detail cards (characters you add, world build, UI, HUD, finish), all best-guessed | Sketch and Standard skip it unless opened |
| 8 | **Your style guide** | The guide on one page, every field editable, guesses tagged, inferred ones first; "Looks right" locks it | This is the review page |
| 9 | **See it** | One world postcard from the game's own camera, then the characters you add on a neutral backdrop (enemies first, a player only if the game has one); "more like this / less like this / change one thing", each change written back to the guide | Ed's separate image-gen test plugs in here. Prompts use colour names, not hex codes |

Why, where the advisers split:

- **References before place**, as Ed has it, over Gemini's place-first: references often name the place anyway ("a seaside funfair"), and the description has usually filled the setting already, so page 3 is a quick confirm. Place still comes before the look, which covers Astra's and Gemini's point that you need to know what exists before choosing how it is drawn.
- **No generated images until the style guide is confirmed**, apart from small pictures on the look cards. Astra's warning is the one to heed most: a lovely picture makes a wrong guess look right. The look cards need a picture to be judged at all, so they get small ones (premade for the 28 styles, as already planned).
- **Keep the brand step**, with Astra's permission question, rather than folding it into references: a brand that locks the look is a different thing from a reference.
- **Keep "can it be built?" in the guide's output, not on the tiles.** Gemini's UEFN worry is real, but the guide dropped UEFN tags on choices on 8 December on purpose. The style guide page and the GDD's "Is it doable?" section carry it instead.

**What it reuses:** tones, settings and their inspirations, the 28 styles (as a browse list and the source of look words), the palettes, colour roles, readability check, live scene and every detail card. **What's new:** the receipt, reference cards with borrow/leave, the three-looks page, the never box, the style guide page, and the creator's own words stored beside each answer.

**Suggested next step:** the one-week check above, with pages 0, 2 and 4 as a clickable mock-up, before building anything.
