1. **Your route in one paragraph**

**Route name: “Feel first, then shape.”**

The guide treats “look and feel” as a single decision, split into two directions at once: the emotion the player should feel, and the real-world things that already look like that emotion. We ask for feeling first, then let the user anchor it with references—games, films, places, objects, eras—before we ever ask for genre or camera. Every choice is translated into a reusable “prompt style guide” rather than a single GDD paragraph, so the same words can steer image generation for the world, the player, and the enemies. Beginners click through best guesses; people with a strong vision can type free text at every step, upload their own mood images, and overrule anything the AI guesses.

2. **The questions, in order**

**Q1. How do you want players to feel?**
*Wording:* “How should it feel to play?”  
*Format:* Five feeling tiles with short examples (Tense, Joyful, Calm, Bold, Strange), plus a “Something else” tile that opens a one-line free-text box.  
*Why first:* Emotion is the only thing that survives when every other detail changes. It also gives the AI a strong prior for pre-filling references and palette later.  
*Feeds:* Tone pillar, lighting line, pacing notes in the GDD; the “mood” layer of the prompt style guide; best guesses for references and colours.  
*Skip:* Yes—best guess from the “Describe your game” text or project scope.

**Q2. What does it remind you of?**
*Wording:* “What does your game remind you of? Games, films, cartoons, artists, places, eras, objects—anything.”  
*Format:* A free-text search box that suggests tiles as the user types (e.g. typing “Studio Ghibli” offers a Studio Ghibli tile), an optional “Add image” upload, and a row of quick-pick reference tiles drawn from Q1 and the setting.  
*Why second:* References make abstract feeling concrete. Asking them before setting or style stops the user from forcing Fortnite’s default look onto a game that should look like a 1970s picture book or a neon night-market.  
*Feeds:* The reference list in the GDD; the “borrow / leave” notes; the core of the prompt style guide; best guesses for art style, palette, and world build.  
*Skip:* Yes—best guess from Q1 and scope.

**Q3. Where is it set? (optional)**
*Wording:* “Where is it set?”  
*Format:* Nine setting groups with picture tiles; inside each, 73 named settings. Each tile shows a photo (not in-game art), four non-game inspirations, six colours, and two fonts.  
*Why third:* Now that we have feeling and references, setting becomes a localisation of the mood rather than the source of it.  
*Feeds:* GDD “Setting” section; colour and font starting points; world-build best guess.  
*Skip:* Yes—common for abstract games, pure arena fighters, or UI-heavy experiences.

**Q4. What is the art style?**
*Wording:* “What is the art style?”  
*Format:* Eight family tiles (Fortnite look, Real world, Cartoon and comic, Simple shapes, Retro 3D, Flat and drawn, Made by hand, Bold colour). Picking one reveals 28 specific styles as image tiles (e.g. Low-poly, Cosy toy-box, Dark storybook). The user may also type “None of these” and describe the style in one sentence.  
*Why fourth:* Style is now constrained by feeling, references, and setting, so the shortlist is relevant instead of overwhelming.  
*Feeds:* GDD “Art style”; the “medium” layer of the prompt style guide; character and world build defaults.  
*Skip:** Yes—best guess from Q2 and Q3.

**Q5. Colours**
*Wording:* “Colours.”  
*Format:* The setting’s six colours as swatches, or eight mood palettes (Bright toy, Warm sunset, Cold and clean, Pastel, Muted earth, Dark with one glow, Black white and one colour, Neon on black), or a colour-picker with harmony rules. A live mini-scene shows ground, structure, light, signal, danger, and health swatches together.  
*Why fifth:* Colour should express the feeling from Q1 and the references from Q2, not just match the setting.  
*Feeds:* GDD “Colours” with hex codes and roles; the “palette” layer of the prompt style guide; readability warnings.  
*Skip:* Yes—best guess from Q2–Q4.

**Q6. Specifics**
*Wording:* “Anything else the look must have?”  
*Format:* Free text with suggested chips (rain, neon signs, hand-drawn outlines, floating islands, mud, glass, fabric).  
*Why sixth:* This is the escape hatch for strong ideas that the tiles cannot express.  
*Feeds:* GDD “Visual specifics”; the “must-have / must-not” layer of the prompt style guide.  
*Skip:* Yes.

**Q7. How does the world look?**
*Wording:* “How does the world look?”  
*Format:* World-build source tiles (Fortnite pieces, imported kits, from scratch, simple shapes) plus a “Generate a reference image” button that creates one establishing shot from the prompt style guide so far.  
*Why seventh:* The world is the biggest asset; seeing it early prevents expensive rework.  
*Feeds:* GDD “World build”; first image prompt.  
*Skip:** Only for games with no persistent space (pure menus, abstract arena).

**Q8. Who is the player, and who are the common enemies?**
*Wording:* “Player and enemies.”  
*Format:* Tiles for Fortnite outfits, custom humanoid, creature, robot, shadows, none; plus “Generate reference images” for player and for one enemy type.  
*Why eighth:* Characters inherit the style and palette already locked in Q1–Q5, so they stay consistent with the world.  
*Feeds:* GDD “Characters”; character image prompts.  
*Skip:* Yes (Fortnite keeps player outfits by default).

3. **References**

We ask for references in Q2 as free text first, with tile suggestions appearing as the user types. Non-game references are encouraged explicitly: films, cartoons, painters, places, eras, and objects are typed into the same box or uploaded as images. A known game name (e.g. “Cuphead”) auto-fills that game’s documented answers—feeling, palette, style, finish—tagged “From Cuphead.” Anything else is read by the AI.

To turn a reference into direction, the guide asks one micro-question per major reference: “What to borrow?” and “What to leave?” For a film, the borrow might be “colour grading and fog”; the leave might be “live-action proportions and aspect ratio.” For Cuphead, the borrow is “rubber-hose animation and inked outlines”; the leave is “1930s jazz music and the exact characters.” This prevents IP copying: the guide extracts visual attributes, never character names, logos, or copyrighted designs, and the GDD warns the user if a reference is too specific (e.g. “Do not recreate Spider-Man’s suit; borrow the red-and-blue web pattern and high-contrast inks instead”). The user can edit any borrow/leave line before it enters the prompt style guide.

4. **Pre-filling from the description**

The optional “Describe your game” free-text is scanned before Q1 appears. The AI can pre-select:

- Feeling (medium confidence; from mood words like “creepy,” “cosy,” “frantic”).
- References (low confidence; only if a named game, film, artist, or place appears).
- Setting (medium confidence; from nouns like “suburbs,” “jungle,” “space station”).
- Art style (low confidence; from adjectives like “pixel,” “watercolour,” “realistic”).
- Colours (low confidence; from explicit colour words only).

Each pre-filled answer is shown on its page with a badge: “From your description — change if you want.” The badge sits on the tile itself, not in a sidebar, so the user cannot miss it. Below the tile, a one-line reason explains the guess (“Picked ‘Dark and tense’ because you wrote ‘creepy forest at night’”). The user clicks any other tile to replace it, which removes the badge. If confidence is low, the page shows two or three plausible tiles instead of one, labelled “Maybe this?” so the beginner is not locked into a wrong guess.

5. **Not limiting strong ideas**

Every page has “None of these” or a free-text override. If a user types a style that does not exist in the 28-style list, the AI writes a one-line definition and adds “look words” for image prompts, effectively creating a new style on the fly. Uploaded reference images are treated as equal to named references. The prompt style guide is editable as plain text at any time, so a user with a vivid vision can hand-write prompts and lock them. Best guesses are defaults, not walls: changing any earlier answer re-runs the downstream best guesses, but never deletes a manual override unless the user chooses to reset.

6. **How project scope changes it**

- **Game jam / a week or less:** Q1–Q4 are collapsed into one screen. The user picks a feeling, sees three ready-made “vibe packs” (feeling + reference + style + palette), chooses one, and skips to Q7. The prompt style guide is one paragraph.
- **Learning / for fun / portfolio:** Full route, but the reference step offers tutorial examples (“Try ‘Studio Ghibli forests’ or ‘Cuphead cartoons’”). The world image is generated once; character images are optional.
- **Prototype or pitch / release and earn:** Full route with extra rigour: two world images (day and night), two character images, and a “consistency check” that compares the player image against the world image for clashing colours or line weight.
- **Client or brand work / full production:** Full route, plus a brand-lock step if Q1 selects “Brand,” and a style-guide export (PDF) with hex codes, fonts, dos and don’ts, and versioned prompts for each asset type.

7. **The prompt style guide**

The guide is a structured text block, not a paragraph. Fields:

- **Mood** (from Q1): e.g. “Tense then sudden.”
- **References and borrow/leave** (from Q2): e.g. “Borrow: 1930s rubber-hose stretch, inked outlines, limited palette. Leave: exact characters, music, story.”
- **Setting** (from Q3): e.g. “Suburban cul-de-sac at dusk.”
- **Style** (from Q4): e.g. “Hand-drawn storybook.”
- **Palette** (from Q5): roles with hex codes (Ground #2d3a2d, Structure #8a6d3b, Light #f4d17f, Signal #e84118, Danger #ff2e63, Health #4caf50).
- **Visual specifics** (from Q6): e.g. “Overgrown hedges, flickering streetlamps, puddles.”
- **Lighting / finish** (from Q1 and Q4): e.g. “Long shadows, soft glow, slight film grain.”
- **Negative prompts** (auto-generated): what to avoid (photorealistic textures, modern HUD elements, logos).

**Worked example:**  
Feeling: “Tense then sudden.” Reference: “Dark storybook illustration” (borrow: cross-hatching, deep shadows; leave: colour). Setting: “Woods.” Style: “Dark storybook.” Palette: “Muted earth with one glow.” Specifics: “Fog, jack-o’-lanterns, bare trees.”  
Resulting prompt: “A dark storybook illustration of a suburban wood at dusk, cross-hatched textures, deep shadows, muted earth tones with one orange glow from jack-o’-lanterns, fog between bare trees, long shadows, soft glow, slight film grain. No photorealistic textures, no modern HUD, no logos.”

This same block is reused with a subject prefix for the world (“An establishing shot of…”), the player (“The player character, a…”), and the enemy (“A common enemy, a…”), keeping line weight, palette, and lighting identical across every generated image.

8. **Where image generation fits**

Images appear after Q7 (one world establishing shot), after Q8 (one player image and one enemy image), and optionally after any colour or style change (“Regenerate with new palette”). Each generated image has “More like this” and “Less like this” buttons that tweak the prompt style guide (strengthening or weakening a reference, shifting a hex code) and re-render. The user can upload their own image at any point and say “Match this,” which sets that image as the visual anchor and rewrites the style guide to match its colours and line work.

9. **Critique**

**Owner’s draft:** Emotion first is correct and we keep it. References second is also correct; we make them concrete with borrow/leave instead of letting them float. Splitting colour into a standalone palette step before “specifics” is good because palette anchors the image generator. However, the owner leaves the GDD output until the end and does not show images until after the world and characters are defined. That is too late: a beginner cannot tell if “Cosy toy-box” and “Neon night” clash until they see them together. We move one world image earlier, right after the palette, so the look is validated before assets are planned.

**Current guide:** The biggest flaw is the sequence: setting before tone. A user picks “Suburbs” and gets pastel colours before they have decided the game is horror. The second flaw is that everything is a tile; there is no way to bring in an outside reference or upload a mood image. The third is the output: one paragraph and one prompt is not a reusable style guide. We would cut the separate “Brand” question and fold it into Q2 as a reference type; we would cut the standalone “Tone” page and merge it into Q1 as “feeling”; we would cut the “Art style family” then “Art style” two-step and show the eight families with their specific styles inside, so the user does not make two choices for one decision.

10. **Biggest risk** and cheap check

**Risk:** The AI misreads a free-text description and pre-fills a wrong feeling or reference. A beginner clicks through without noticing, and the GDD captures the AI’s idea, not theirs. The hard constraint is violated because the system quietly substitutes its own vision.

**Cheap check:** Recruit ten Fortnite creators, five beginners and five with strong ideas. Give them the same three vague descriptions (e.g. “a spooky school,” “a bright race,” “a calm garden”) and watch them click through. Measure how many badge pre-fills they change, how long they spend, and whether the final prompt style guide matches what they said they wanted. If more than 30% accept a wrong pre-fill without editing, make the badges larger and force an active choice on the first page before allowing skip.