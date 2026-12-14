## 1. Your route in one paragraph

**Route name: Vision → References → Rules.** Start with the intended feeling, then ask for reference anchors, then turn those into a small set of explicit visual rules before asking for world, characters and UI. The philosophy is simple: people do not think in art-history categories first; they think in vibes, things they have seen, and a few memorable details. Forge should capture that raw intent in the creator’s own words, then help shape it into a **usable style system** rather than a pile of isolated picks. For beginners, this route can collapse into fast defaults and best guesses. For people with a strong vision, it must always allow “say it in your own words” before forcing any list.

---

## 2. The questions, in order

### Q1. **What should the game feel like?**
**On screen:** “When someone plays this, what should they feel most of the time?”  
**Format:** 8–12 broad tiles plus a free-text box: tense, cosy, playful, heroic, eerie, funny, competitive, mysterious, plus “Something else”. Allow up to two picks, with one primary.  
**Why here:** Feeling is the right first anchor. It drives colour, lighting, motion, sound and even shape language better than setting does.  
**Feeds:** GDD tone section, initial style guide mood, best guesses for palette, lighting and references.  
**Skip for beginners:** Yes. Best guess can be preselected.

### Q2. **What is it visually like? Name anything.**
**On screen:** “What should it look like? Name games, films, cartoons, artists, places, eras, objects, materials or anything else.”  
**Format:** Free text first, with optional chips below: “Add a game”, “Add a film/show”, “Add an artist/style”, “Add a place/era”, “Add a material/object”. Can paste links or upload images if available.  
**Why here:** This is the richest question. It captures strong ideas without list limits. It also gives beginners a natural way to answer: “like Spider-Verse in a toy city” is more useful than picking from 28 styles.  
**Feeds:** GDD references section, style guide source influences, image prompt anchors, AI prefill for style, palette, world details.  
**Skip for beginners:** Yes, but not ideal. Offer “Use Forge suggestions”.

### Q3. **What are you borrowing from those references?**
**On screen:** “From those references, what do you want to borrow?”  
**Format:** Checklist with editable text tags. Defaults suggested by AI: colours, lighting, shapes, materials, line work, camera feel, scale, era details, humour, grime, cuteness, motion energy, UI feel. Also “What do you want to avoid?”  
**Why here:** This is the crucial anti-copying step. A reference is only useful when broken into parts.  
**Feeds:** Style guide “borrow / avoid” rules, safer prompting, later image generation constraints.  
**Skip for beginners:** Yes. Forge can suggest from the references.

### Q4. **Pick the visual rule set**
**On screen:** “Choose the visual rules that matter most.”  
**Format:** Short structured picks, each with “Best guess” plus “Something else” free text:
- **Shape language:** rounded / chunky / sharp / delicate / mixed
- **Surface feel:** clean / worn / glossy / matte / handmade / rough
- **Detail level:** simple / readable / rich / dense
- **Reality level:** stylised / semi-real / realistic / surreal
- **Movement feel:** calm / snappy / chaotic / weighty
**Why here:** These are the reusable bones of a style guide. They are more useful than style-family labels.  
**Feeds:** Style guide rules, prompt constraints, UI and character best guesses.  
**Skip for beginners:** Yes, via best guess.

### Q5. **Choose the colour mood**
**On screen:** “What colour mood fits this game?”  
**Format:** Large visual palette tiles first, then optional custom mode. Include 8–10 moods, plus “Build my own” and “Generate from references”. Also ask for one accent colour if relevant.  
**Why here:** Colour should come after mood and references, not before. Otherwise it becomes decorative rather than purposeful.  
**Feeds:** GDD colour section, style guide palette, world and character prompts, readability warnings.  
**Skip for beginners:** Yes.

### Q6. **What does the world look like?**
**On screen:** “Describe the world players move through.”  
**Format:** Start with one sentence free text, then supporting picks:
- setting / place
- time / era
- time of day
- weather / atmosphere
- scale: tiny / human / huge
- build method: Fortnite assets / modified assets / custom kits / from scratch / simple shapes  
**Why here:** World comes after the style rules, so “suburbs” can become eerie, toy-like, photoreal or comic rather than dragging the style by itself.  
**Feeds:** GDD art direction, production warnings, world image prompts.  
**Skip for beginners:** Partly. Setting can be guessed, specifics optional.

### Q7. **Who or what do we see most?**
**On screen:** “What characters, enemies or moving things define the look?”  
**Format:** Separate mini-cards for player, common enemy, friendly NPC, creatures/robots/none. Each has free text first, then structured prompts: silhouette, proportions, materials, facial style, threat level, animation feel.  
**Why here:** Characters should inherit the style system already chosen. This prevents the common mistake of generating a nice world and unrelated characters.  
**Feeds:** Character section in GDD, prompt sheets for player/enemy generation.  
**Skip for beginners:** Yes. “Use Fortnite characters” should remain a fast path.

### Q8. **How should the interface feel?**
**On screen:** “What should menus and HUD feel like?”  
**Format:** Few tiles plus one slider for HUD amount:
- invisible and minimal
- clean game-like
- bold and playful
- gritty/technical
- storybook/graphic  
Then ask what must always be visible.  
**Why here:** UI is part of look and feel, but should not dominate early art decisions.  
**Feeds:** GDD UI/HUD section, prompt style guide UI notes.  
**Skip for beginners:** Yes.

### Q9. **Anything important Forge has missed?**
**On screen:** “Any must-have visual details, or anything we should never do?”  
**Format:** Free text.  
**Why here:** This is the pressure valve that stops the system boxing people in.  
**Feeds:** GDD notes, style guide constraints, prompt negatives.  
**Skip for beginners:** Yes.

### Q10. **Review the visual direction**
**On screen:** A summary with editable cards marked by confidence: Confirmed / Best guess / From your description / Needs a decision.  
**Format:** Card review.  
**Why here:** Correction matters more than selection.  
**Feeds:** Final GDD and style guide.  
**Skip for beginners:** No; but it should be fast.

---

## 3. References

Ask for references as **anything visual or atmospheric**, not just games. Most people can describe “rusty playground at dusk” or “Aardman textures” better than “flat-shaded low-poly whimsy”. Non-game references are often safer and more original anyway.

Forge should turn each reference into:
1. **Type**: game, film, show, artist, place, era, material, object.
2. **What to borrow**: palette, lighting, shape, texture, camera, tone, detail, motion, UI.
3. **What not to copy**: named characters, logos, exact costume designs, signature layouts, distinctive iconography.

So instead of “Make it look like Cuphead”, Forge should rewrite it as:  
**Borrow:** 1930s rubber-hose animation, ink outlines, aged paper tones, bouncy exaggerated poses.  
**Avoid:** Cuphead character faces, enemy designs, logo style, exact props.

That rewritten form is what goes into the style guide and prompts. References are source material, not the answer.

---

## 4. Pre-filling from the description

A free-text description can often infer:
- intended feeling
- likely references if named
- likely setting/world
- probable reality level and detail level
- palette direction in broad terms
- likely UI density from genre

It **cannot reliably infer**:
- the exact palette the creator wants
- what they want to borrow versus avoid from a reference
- fine character design choices
- whether a strong phrase is literal or just mood-setting

Show every inferred answer with a clear tag: **From your description** and a confidence chip: High / Medium / Low. Low-confidence guesses should look provisional, not settled. Example:

- **Feeling:** Eerie but playful — *From your description, medium confidence*
- **Palette:** Dark with warm orange glow — *From your description, low confidence*

Also add a one-tap correction pattern: **Keep / Change / Clear**. If the user changes it, the tag disappears.

---

## 5. Not limiting strong ideas

My rule is: **free text first, structure second, tiles last** whenever the answer could be unusual.

Concrete mechanisms:
- Every major question has a **Something else** path.
- References are not limited to a catalogue.
- AI reads free text into structured fields, but never hides the original wording.
- Users can overrule any guess at any point.
- Summary cards include **“This is wrong”** and **“Add nuance”** actions.
- Prompt style guide has a **must keep / must avoid** section in the user’s own words.
- Image generation should support feedback language, not just re-rolls: “less glossy”, “more industrial”, “keep shape, change colours”.

That is how you avoid nearest-tile syndrome.

---

## 6. How project scope changes it

### Game jam / Sketch
Ask only:
- feeling
- references or one-line visual description
- colour mood
- world in one sentence
- use Fortnite characters or custom?

Then generate a lean art direction and one style guide paragraph.

### Standard / Full
Add:
- borrow / avoid from references
- visual rule set
- UI/HUD
- world build method
- player/enemy visual sheets

### Production
Require:
- explicit style rules
- accessibility/readability checks
- asset-source plan
- consistency notes across world, characters and UI
- risks: what is expensive, what needs concept art, what should be prototyped first

Scope should change **depth**, not the core route.

---

## 7. The prompt style guide

It should be a reusable internal document, not just one prompt.

### Fields
- **Core vision:** one sentence
- **Player feeling:** primary and secondary
- **Reference anchors:** each with borrow / avoid
- **Style rules:** shape, surface, detail, reality, motion
- **Palette:** core colours, accent, danger/highlight colours
- **Lighting:** time, contrast, fog, glow
- **World rules:** architecture, props, materials, scale, clutter level
- **Character rules:** silhouette, proportions, material, face treatment, animation feel
- **UI rules:** density, tone, typography feel, icon style
- **Negative rules:** what never appears
- **Consistency line:** “Across all images, always…”

### Worked example
**Core vision:** A playful but eerie hide-and-seek game in an abandoned mini-golf park at dusk.  
**Feeling:** eerie first, funny second.  
**References:** suburban signage, faded seaside attractions, stop-motion textures. Borrow faded paint, wonky shapes, sodium-orange dusk light. Avoid any recognisable mascots or brand logos.  
**Style rules:** chunky rounded forms; worn matte surfaces; medium detail; stylised not realistic; snappy movement.  
**Palette:** moss green, faded pink, dirty cream, dusk purple, warning orange accent.  
**World rules:** oversized novelty props, damp concrete, peeling fibreglass animals, shallow fog.  
**Character rules:** simple silhouettes, bead-like eyes, toy-scale accessories, slightly awkward poses.  
**Negative rules:** no glossy sci-fi metals, no clean modern UI, no realistic gore.  
**Consistency line:** everything should feel like a slightly haunted family attraction from twenty years ago.

This guide then seeds every world, character and enemy image so they belong together.

---

## 8. Where image generation fits

Use image generation at three points, not all at once.

1. **After references + feeling:** generate 3–4 **mood boards** or “visual direction cards”. This helps users react early.
2. **After style rules + palette + world:** generate **world keyframes**.
3. **After character rules:** generate **player and common enemy sheets** in the same style.

Steering should be conversational and comparative:
- “More like this”
- “Less realistic”
- “Keep the colours, change the shapes”
- “Make it friendlier”
- “Use fewer props”
- “Closer to stop-motion textures, further from plastic toy shine”

This is better than asking users to rewrite prompts.

---

## 9. Critique

### What is right in the owner’s draft
- Emotion first: correct.
- References early: very correct.
- Building a prompt style guide: essential.
- World before characters: usually right.

### What is wrong in the owner’s draft
- Colour palette is too early if it comes before style rules and “borrow/avoid”. People choose prettier colours than useful ones.
- “Specifics” is too vague. You need explicit visual-rule questions.
- It risks becoming an image-generation workflow rather than a design workflow. The GDD still matters.

### What is wrong in the current guide
- Setting comes too early and over-determines everything.
- Too many style labels, not enough original expression.
- Tone is over-written and a bit clever for fast decision-making.
- It lacks a place for references and anti-references.
- It produces a paragraph and one prompt, not a system.

### What I would cut
- Most of the current art-style family taxonomy.
- The long setting catalogue as the main driver.
- The named-tone phrasing that sounds editorial rather than useful.
Keep settings, but demote them to world specifics after mood and references.

---

## 10. Biggest risk, and how to check it cheaply

**Biggest risk:** this route may feel more open and therefore slower, especially for beginners who just want quick answers.

**Cheap test:** run five remote usability sessions each with:
- one beginner with no art vocabulary
- one confident creator with a strong visual idea
- one teenager doing a jam
- one experienced builder
- one studio-style user

Compare two prototypes:
1. current tile-heavy route
2. Vision → References → Rules route

Measure:
- time to complete
- number of corrections to prefilled answers
- confidence in the final art direction
- whether users say “this feels like my game”
- whether generated world and character images look consistent

If beginners stall on references, add stronger suggested examples and a “show me options” fast path. If strong-vision users still feel boxed in, your free-text path is not doing enough.