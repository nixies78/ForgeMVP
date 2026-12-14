# Adviser reply: Claude Sonnet

## 1. Your route in one paragraph

**"Say it, show it, steer it."** The creator's own words and references are the source of truth; the tile lists are a fallback and a vocabulary, never the gate. We ask for the *feeling* first, collect *references* (with what to borrow and what to leave), then let an AI propose three complete **looks** built from those inputs, which the creator picks, mixes or rewrites. Setting, colour and the specifics are then confirmed against that look rather than chosen from scratch. Everything lands in one editable **style sheet** (the prompt style guide), and images are generated from it so the creator can steer by pointing at pictures. The principle: every screen has a free-text or "none of these" way through, and every pre-filled answer is visible, labelled and one click from being overruled. Beginners press "Best guess" and get a coherent look; people with a vision type it and get *their* look, not the nearest tile.

## 2. The questions, in order

**Q1. "How should players feel?"** Free text, one line, with a "Describe your game" echo above it if one exists. Underneath, up to three of the 19 tones as chips ("or tap what fits"), plus "None of these, I've said it above". Why first: feeling is the most portable answer and steers everything after. Feeds: GDD pillars, style sheet "mood", lighting and pacing best guesses, music notes. Beginner: taps one chip or presses Best guess (derived from game type).

**Q2. "What is it like?" (references).** A mood board: add up to eight cards. Each card is a title (typed), optionally a link or an uploaded image. Types are not forced: game, film, cartoon, artist, place, era, object, building, food, anything. Each card then asks two quick things, "Borrow:" (chips: colours, shapes, light, mood, world, characters, type and signs, movement) and "Leave:" (free text, e.g. "not the violence"). A separate box: **"What must it never look like?"** Feeds: style sheet "borrow/avoid", palette extraction, art-style best guess, image prompts (as described traits, never names, see section 3). Beginner: skip. The AI offers six suggested reference cards from the feeling and description ("fits a cosy, tense island: Studio Ghibli bathhouses, 1970s board-game boxes") that can be accepted with one tap.

**Q3. "Where is it set?"** Free text first, prefilled from the description and references; the existing 9 groups and 73 settings sit under "Browse settings". Choosing a setting adds its inspirations as *suggestions*, not locks. Why here: the creator now has a feeling and references, so the setting is usually a one-click confirm. Feeds: world section, colour starter set, world kit and enemy theming, inspirations. Beginner: confirm best guess.

**Q4. "Pick your look."** The AI writes three **looks**, each a short name, a two-line description and a small composite (swatches, sample type, mock scene, later a generated image): for example "Dusk Toy-Box: chunky plastic shapes, warm low light, soft glow", "Hand-inked Gothic", "Clean Fortnite Bright". Answer: pick one, "Mix two" (tick which parts from each), or "Write my own" (free text, which the AI reads into the fields). Beneath, a link "Choose the style from the lists" opens the current 8 families and 28 styles. Why: it replaces two list screens (family, style) with one judgement people can actually make, and it is where reference "borrow" choices become a style. Feeds: art style, finish, UI style, look words. Beginner: pick the first.

**Q5. "Colours."** A gradient bar built from references and setting, with 3 palette options plus the 8 mood sets and "make your own" (harmony rules kept). Free text accepted ("sunset over rusted metal, one hot pink"). Colour roles and the readability warning stay, but are tucked behind "Check readability". Feeds: hex codes, style sheet, mock scene, every image prompt. Beginner: accepts the best guess.

**Q6. "Anything specific?"** The current summary page of best-guess cards (light, characters, world build, UI, HUD, finish) plus a free-text box at the top: "Anything that must be true about how it looks?" Each card shows its source label. Feeds: respective GDD lines and "what is hard to build". Beginner: skip entirely.

**Q7. "Your style sheet."** One page showing the generated style guide (section 7) with every field editable. Button: "Looks right, lock it." Feeds: GDD "Art direction" and all image generation. Beginner: just locks it.

**Q8. "Your world."** (then the player and two to four common enemies, skippable for plain Fortnite outfits) Generates 4 images (landmark, ground-level view, interior or hero spot, wide shot). Steering controls in section 8. Feeds: world section of the style sheet, the visual benchmark for later images.



## 3. References

**How to ask.** "What is this like? Anything goes: games, films, cartoons, artists, places, eras, objects." Show example cards of *non-game* references first, so people don't think it's a games-only question. A single text box with search-as-you-type plus an optional image drop; no reference is mandatory and none needs to be "right".

**Non-game references** are the most valuable: they give *traits* games don't. A reference to "a 1960s Soviet space-race poster" yields flat colour, bold diagonals, limited palette. They are handled exactly like game references: the AI breaks each into traits and shows them.

**Turning a reference into direction.** Each card is expanded into a short trait list the creator can see and edit: palette tendencies, shape language, line and texture, lighting, level of detail, typography, mood, era. The "Borrow / Leave" chips filter this list. The traits go into the style sheet as *descriptions* ("flat gouache colour, thick uneven outlines, 1930s rubber-hose limb movement"), plus the origin as a provenance note ("inspired by: ...") that stays in the GDD for the team but is **not** sent to the image model.

**Avoiding copying.** Three rules. (1) Image prompts use traits, never the name of a game, character, studio or living artist. (2) Where two or more references are chosen the guide asks "what's *yours* that none of these have?" as a single optional line, which becomes the signature. (3) A soft warning when a single game reference has more than half of the borrow chips ticked: "This is close to a single existing game; add a second reference or change one thing so it's yours." Characters, logos, named maps and exact layouts are never borrowed; only style and mood. Existing brand rules (the Brand step) still override.

## 4. Pre-filling from the description

**Can usually be read with good confidence:** setting and world type, tone words ("cosy", "creepy"), named references (games, films, artists), era, anything that explicitly names a colour, a style ("cel shaded", "pixel art"), characters and enemies in broad terms, and "must never" lines. **Moderate confidence:** art style family, light and time of day, finish, how detailed the world is, whether it's UI-heavy. **Cannot be read, so we ask or best-guess:** exact palette, UI style, HUD amount, what the player character actually looks like, and anything the creator didn't think about.

**Naming a known game** fills that game's answers as *traits* and populates reference cards with its title in the Borrow/Leave format, so the creator sees what was assumed and can strike traits out. Anything else: an AI reads the text into the structured fields **and** into reference cards (it writes them as suggestions).

**Showing it.** Each pre-filled answer has a distinct chip, "From your description", in the accent colour, with a short quote of the words used ("you wrote: 'creepy fairground at night'") and a confidence mark: solid (stated), dotted (inferred). Two interactions: "Change" (opens the question) and a one-tap "That's wrong" that clears it and asks again. At the end of Q1 and again at Q7 a single review page lists every guess in one column, sorted so *inferred* ones come first. The chip disappears the moment the creator touches the answer.

## 5. Not limiting strong ideas

- **Free text is always on screen**, not behind a link: Q1, Q2, Q3, Q4, Q5 and Q6 all have it. Tiles are suggestions under the box.
- **"None of these" on every tile screen**, which opens a text box and asks the AI to read it into the closest structured fields **while keeping the original words** in the style sheet as a "creator's note". The note is passed to the prompt untouched, so an odd idea survives the translation.
- **Two-level storage:** structured fields (for best guesses, filters, tests) *and* the free-text original. The GDD prints the creator's words first, the nearest tile second.
- **Mix and overrule:** Q4 "mix two"; every card is editable; the style sheet is the final authority and any field can be typed over.
- **A "what we couldn't capture" line** in the GDD: where the AI had to approximate, it says so ("You asked for 'wet-paint noir'; closest style used: Painterly, dark").

## 6. How project scope changes it

- **Sketch (game jam, a week or less):** Q1 (chips only), Q3 confirm, Q4 first look, done. Colours and specifics take the best guess; the style sheet is auto-locked; images optional (one world image, one character). About two minutes.
- **Standard (for fun, learning, portfolio):** the full route but references optional, Q6 collapsed to the highest-impact cards (light, characters, UI).
- **Full (prototype or pitch, release):** references encouraged (prompted at least twice), Q4 mix, full Q6, and images for world, player and three enemies.
- **Production (studio, client, brand):** adds a required "avoid" list, mandatory provenance notes, a brand/IP check, multi-person sign-off on the style sheet, extra image sets (key props, UI mock, multiple lighting states), and a version history on the style sheet. Brand work starts with the brand step as now, and brand rules lock the fields they own.

## 7. The prompt style guide

**Fields:**
1. **One-line identity** (name and 20-word summary).
2. **Mood and pillars** (feeling words, what the player should feel in the first minute).
3. **Style description** (medium, shape language, line, texture, level of detail, rendering).
4. **Light** (time of day, direction, contrast, fog).
5. **Palette** (hex codes with roles, plus "proportions": 60% ground, 30% structure, 10% signal).
6. **World vocabulary** (materials, shapes, props always present, props never present).
7. **Character rules** (proportions, head-to-body ratio, face treatment, outline rule, colour roles for hero vs enemy).
8. **Camera and framing** (lens feel, angle, how close).
9. **Finish** (grain, glow, outlines).
10. **Always / Never lists** (positive and negative prompt terms).
11. **Provenance** (references and what was borrowed; kept out of prompts).
12. **Creator's note** (original words).
13. **Seed anchors** (the approved images, see below).

**Worked example (abridged).** *Identity:* "Rustwater Fair, an abandoned seaside funfair that comes alive at dusk." *Mood:* uneasy, playful, then sudden. *Style:* chunky hand-sculpted clay forms, visible thumbprints, matt finish, simple geometry, no sharp corners. *Light:* low warm sun from the left, long shadows, thin sea fog. *Palette:* teal #2B6F77 (ground), rust #B5532A (structure), cream #F2E3C6 (light), hot pink #FF3E7F (signal and objective only). *World:* fairground signs, peeling paint, rope, rides; never modern vehicles. *Characters:* squat, 2.5 heads tall, no outlines, eyes as dark ovals. *Never:* photorealism, glossy plastic, text in the image.

**How it is built.** An AI composes the fields from Q1 to Q6 plus the description, in a fixed order, then a template turns the fields into prompt text: a **fixed style block** (fields 3 to 6, 9, 10 as a paragraph) followed by a **subject line** that changes per image ("a wide shot of the ticket booth"). The block never changes between images; only the subject does. Reference names never enter the block.

**Consistency across many images.** (a) The same style block is prepended to every request. (b) Approved images are stored as **anchors** and passed as image references in later generations (the world anchors for the characters, the player anchor for the enemies). (c) Characters get a small **character sheet** (front, side, a closeup of the face) generated first and then reused as the reference, with the hero and enemies sharing proportion and outline rules but differing by colour role and silhouette. (e) If the creator edits a style field, the guide marks which images are now stale and offers "regenerate to match".

## 8. Where image generation fits

- **Q4: look cards.** Cheap, small, generated lazily; they turn the choice from words into pictures.
- **Q5: palette preview** on the mock scene (not generated, to keep it quick and honest to the hex codes).
- **Q8: world.** Four images (hero landmark, ground level, interior or special spot, wide view). Approved ones become anchors.
- **Q9: player, then enemies**, as a character sheet each.

**Steering.** Under each image: "More like this" (keeps it as an anchor and generates variants), "Less like this" (adds a short line to the Never list, the creator can say why in a few words), and "Change one thing" (a text box: "make it darker", "less cute"). Every steer writes back to the style sheet as a visible change ("added to Never: glossy shine"), so the guide improves rather than just the picture.

## 9. Critique

**Right in the draft:** emotion first; references as a driver of later answers; a reusable prompt style guide; images for world, then characters. These are the biggest improvements on the current guide.

**Wrong or risky in the draft:**
- **References before anything else is too much of a blank page for beginners.** A person with no idea can't name a reference. Fix: suggestions generated from the feeling, so the question is "which of these is close?"
- **"Specifics" is a bucket.** It will become the same long list of tiles. Better to make it the confirm step after a look has been chosen.
- **Palette before look is backwards for most people**; colour usually follows from style and reference. Offer extraction from references, then adjust.
- **No "never" question**, which does as much work as the positive ones.
- **Reference-driven art risks cloning**; it needs the trait-not-name rule.

**Current guide:** the lists are good vocabulary but a poor *entry point*. Strengths: Best guesses, settings with inspirations, colour roles, readability. **I would cut:** the separate family and style screens (merge into Q4 looks, keep the lists as a browse option); the separate Setting-then-Tone order (tone moves first); the 8 mood colour sets as a front-line screen (keep as options inside Q5); and the Finish, Menus/UI and HUD cards from the main path of Sketch and Standard projects. 19 tones in five families is too many to scan; show five family chips first and expand.

## 10. Biggest risk

**The AI's "three looks" in Q4 flatten unusual ideas** into a safe middle, or the creator trusts the confident wording of a wrong guess, so the GDD looks polished but is not *theirs*. A second risk is time: more free text and more images could slow beginners.

**Cheap check (a week, no build).** Recruit 8 people: 4 with a strong vision (ask them beforehand to sketch or describe their game in a paragraph) and 4 with no idea. Run a Wizard-of-Oz version: a person or a prompt writes the three looks from their description in a chat window, then they pick. Measure: (1) time to a locked style sheet (target under 6 minutes for beginners); (2) for the strong-vision group, ask them to rate "this is my game's look" from 1 to 5 and to circle anything wrong; anything under 4 is a failure of the route; (3) whether they noticed and corrected at least one "From your description" guess when we plant a deliberately wrong one. If wrong guesses go unnoticed, make the chips louder and put inferred answers first in the review.
