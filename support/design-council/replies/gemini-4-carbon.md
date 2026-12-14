### 1. Your route in one paragraph

**Feel, Borrow, Build.** Art direction is not shopping from a list of rendering styles; it is deciding how a player should feel, anchoring that feeling in real-world touchstones, and turning those touchstones into rules an engine can actually build. This route puts **emotion and place first** (because you cannot choose colours in a vacuum), uses **deconstructed references** to capture original visions without copying IP, collapses bloated style menus into **surface and light**, and pauses at a plain-English **Style Lock** before generating world or character art. Every screen pairs a prominent free-text input with smart tiles, and grounds every flight of fancy in UEFN reality—especially the fact that most islands use Fortnite outfits and UEFN post-processing rather than bespoke AAA asset pipelines.

---

### 2. The questions, in order

*(Note: Current Step 1, **Brand**, is cut from the main flow. It only appears if the user chose "Client or brand work" in Project Scope; everyone else gets a tiny "Using an existing brand?" link at the top of Q1.)*

#### Q1. Emotion & Tone
* **On screen:** *"How should it feel to be on your island?"*
* **Format:** Free-text bar at the top (*"Describe the mood in your own words..."*) above the current 5 tone families and 19 tone tiles (keep these—the copy is superb).
* **Why here:** Feeling governs everything downstream: camera distance, contrast, fog, and pacing.
* **What it feeds:** GDD Art Pillars, lighting contrast, music/audio notes, and best guesses for Q4 and Q5.
* **Beginner skip?** Yes—pre-selected from game type or description.

#### Q2. Place (Setting)
* **On screen:** *"Where does the game take place?"*
* **Format:** Free-text bar (*"e.g. Inside a flooded Victorian department store"*) above the 9 setting groups (trimmed from 73 to ~40 distinct settings; hyper-specific ones work better typed).
* **Why here:** You cannot pick references or colours before knowing *where* you are. "Tense + submarine" and "Tense + supermarket" demand completely different palettes.
* **What it feeds:** GDD World section, prop lists, four non-game inspirations for Q3, and default palette for Q5.
* **Beginner skip?** No, unless already filled from their initial description—every game needs a place, even "Abstract arena".

#### Q3. Touchstones (References)
* **On screen:** *"What shares DNA with your look? Name up to three films, cartoons, places, eras, toys, or games—or pick from our sparks."*
* **Format:** Search/text entry that turns each reference into removable trait chips (see Section 3), an optional mood-image upload, *plus* the 4 non-game inspirations from Q2 offered as ready-made chips (e.g. *"Garden centre catalogues"*, *"1980s VHS sleeves"*).
* **Why here:** Sits right between *what* the place is and *how* it is rendered, bridging imagination and craft.
* **What it feeds:** Prompt Style Guide, Q4 surface guesses, Q5 colour harmony, and GDD visual pillars.
* **Beginner skip?** Yes—if skipped, Forge quietly uses the non-game sparks from Q2.

#### Q4. Surface & Build
* **On screen:** *"How is the world made to look?"*
* **Format:** Free-text bar (*"Describe the craft or rendering style..."*) above **14 visual style tiles** on a single page (cutting the 8 "families" middleman screen), paired with a simple UEFN build toggle at the bottom: *Mostly Fortnite pieces / Mix of Fortnite + custom / Built from scratch*.
* **Why here:** Translates Q3's references into 3D surfaces, outlines, and polygon budgets, grounded in how UEFN actually works (e.g. explaining that "Storybook watercolour" in 3D means painted textures + post-process outlines).
* **What it feeds:** Prompt Style Guide (medium/shapes), GDD technical feasibility warnings, and post-process Finish.
* **Beginner skip?** Yes—defaults to the style suggested by Q3 (or *The Fortnite look* for fast builds).

#### Q5. Light & Colour (Merged)
* **On screen:** *"What is the light and colour scheme?"*
* **Format:** A single live mock-up scene (kept from your current guide) controlled by two strips: **Atmosphere** (time of day + fog/weather) and **Palette** (setting palette, mood sets, or custom hexes mapped to functional roles: *ground, structure, light, objective, danger*).
* **Why here:** In a 3D engine like UEFN, light *is* colour. Choosing a pastel palette on one page and midnight fog on another creates broken art direction.
* **What it feeds:** GDD hex table + Lumen/Time-of-Day settings, readability warnings, and Prompt Style Guide colour rules.
* **Beginner skip?** Yes—pre-lit from Q1 (Tone) and coloured from Q2/Q3.

#### Q6. The Style Lock & Postcard (Checkpoint)
* **On screen:** *"Here is your look. Tweak the rules or steer the test shot."*
* **Format:** Left side: plain-English summary pills of their **Prompt Style Guide** (clickable to edit). Right side: **one generated "Postcard" image** of their empty world from the gameplay camera angle, with quick-steer buttons (*Darker, Brighter, Grittier, Chunkier shapes, Less clutter*) and a free-text tweak box.
* **Why here:** Fixes mistakes *before* generating multiple world landmarks or characters.
* **What it feeds:** Locks the master Prompt Style Guide and lead GDD concept image.
* **Beginner skip?** One click (*"Looks right, continue"*).

#### Q7. Cast, World & Screen (Specifics Board)
* **On screen:** *"Fine-tune the details."*
* **Format:** Summary board of best-guess cards (opened only if the user wants to change them or generate extra art):
  1. **Landmarks & Props** (generates 2–3 key environment callouts).
  2. **Cast & Enemies** (defaults players to *Fortnite outfits*; generates sheets for *NPCs, monsters, or bosses*—only offers custom player art if they untick Fortnite avatars).
  3. **Menus, HUD & Camera Finish** (screen grain, ink lines, UI vibe).
* **Why here:** Keeps granular production specs out of the creative flow while giving full teams total control.
* **What it feeds:** GDD Character, UI/HUD, and Asset List sections + callout images.
* **Beginner skip?** Yes—all cards start resolved with sensible defaults.

---

### 3. References

Ask for references with microcopy that steers people out of the gaming echo chamber: *"Games are fine, but outside sparks—a film, an illustrator, a real building, a toy line—give you a fresher island."*

Never feed a raw reference title into the GDD or image generator. When a user types *"Cuphead"* or *"Wes Anderson"* or uploads an image, an AI step immediately unpacks it into **three concrete, non-IP visual traits** shown as toggleable chips beneath the entry:
* User types **"Cuphead"** → Chips appear: `[✓ 1930s rubber-hose ink lines]` `[✓ Watercolour painted backgrounds]` `[✓ Film grain & vignette]` `[+ Add trait]`.
* User types **"Subnautica"** → Chips appear: `[✓ Bioluminescent accents in deep blue]` `[✓ Sleek white curved tech]` `[✓ Murky distance fog]`.

The user unticks what they want to leave behind (e.g. keeping Cuphead's ink outlines, dropping the 1930s grain) and keeps what they want to borrow. **IP safety rule:** proper nouns, franchise names, and trademarked characters are stripped the moment traits are extracted. Only the descriptive traits enter the GDD and Prompt Style Guide.

---

### 4. Pre-filling from the description

From **"Describe your game"**, an AI pass extracts art answers with strict confidence tiers:

* **High confidence (can pre-fill directly):** Setting/Place (Q2), named References (Q3, unpacked into traits), and explicit Art Style or Lighting words if written (e.g. *"noir black-and-white stealth game in a 1940s train station"* fills Q1, Q2, Q4, Q5). Naming a known game pulls a curated or AI-deconstructed trait profile—never its IP nouns.
* **Medium confidence (inferred):** Tone (Q1) and Atmosphere (Q5) inferred from mechanics (e.g. *"hide from a monster"* → *Slow and creeping*, *Night + heavy fog*).
* **Cannot answer from a normal description:** Functional colour roles (objective vs danger colours), UEFN build method (Fortnite pieces vs custom meshes), and HUD density. Leave these to system best guesses, *not* fake "From your description" tags.

**How the creator notices and corrects wrong guesses:**
Silent pre-filling across seven pages is dangerous—users click "Next" blindly and end up with hallucinated GDDs. Solve this in two ways:
1. **The Receipt Card at the start of Look & Feel:** Before Q1, show a compact card: *"Here's what we pictured from your description: **[Creepy]** mood · **[1940s station]** · **[Black & white + one glow]**. Edit any as we go, or jump straight to your Postcard."*
2. **Two-tier badges on pages:** Exact matches from their text get a calm blue `From your description` pill. Inferred guesses get an amber `Guessed from your description — check this` pill that vanishes once clicked or confirmed.

---

### 5. Not limiting strong ideas

Four mechanisms ensure a visionary never gets forced into the nearest Fortnite preset:

1. **Free-text parity on every screen:** Free text is never buried under an "Other..." tile at the bottom. It sits at the top of Q1–Q5.
2. **Text-to-structure translation:** When someone types *"Made entirely out of greasy corrugated cardboard and parcel tape under harsh fluorescent strip lights"*, the AI does not just paste that string into the GDD. It populates the structured fields behind the scenes: sets Surface to custom (`corrugated cardboard, visible tape seams, matte craft`), sets Light to `overhead cold fluorescent`, generates a 6-colour cardboard-and-neon-sticker hex palette with contrast checks, and adds a UEFN build note (*"Use custom box-mapped cardboard master material on simple blockout geometry"*).
3. **Contradiction freedom:** If a creator wants *Cosy and unhurried* tone inside a *Meat-packing plant* with *Bright toy* colours, Forge never overrides their explicit pick with a "Best guess". Best guesses only touch *unvisited* downstream fields.
4. **Direct Style Lock editing:** At Q6, every rule in the Prompt Style Guide is plain, editable text. The creator has the final word before batch image generation.

---

### 6. How project scope changes it

* **Sketch (Game jam / weekend / solo beginner):** Shows only **Q1 (Feel), Q2 (Place), Q5 (Light & Colour), and Q6 (Postcard)**—four screens total. Q3 and Q4 run silently on defaults. World Build locks to *Existing Fortnite pieces + UEFN lighting & post-process* (with a gentle warning if they type a custom claymation look: *"In a weekend jam, fake this with UEFN's Toon Outline post-process rather than custom models"*).
* **Standard (Learning / for fun / portfolio):** Full Q1–Q7 flow, with Q7 collapsed as optional summary cards.
* **Client or Brand work:** Inserts **Q0 (Brand Lock)** first—upload brand guidelines/hexes, lock palette and clean rendering, and restrict Q3 references to staging and lighting rather than reinventing the brand's style.
* **Full / Production (Studio / commercial release):** Full Q1–Q7, expanding Q7 into production specs: UEFN memory/texture budget notes, custom shader requirements, UI wireframe style, and full multi-angle callout sheets for landmarks, props, and enemy archetypes.

---

### 7. The prompt style guide

A single prose paragraph drifts across multiple images. Build the Prompt Style Guide as **six locked slots** assembled from Q1–Q5:

1. **Camera & Framing** (from gameplay camera + Q1 Tone)
2. **Medium & Surface** (from Q3 traits + Q4 Surface)
3. **Shape Language & Proportions** (from Q4 + Fortnite scale compatibility)
4. **Lighting & Atmosphere** (from Q5 Light)
5. **Colour Rules** (from Q5 Palette roles—named colours, *not* hex codes, as image models misread hexes)
6. **Hard Negatives** (auto-built opposites + IP exclusions + UEFN traps)

**Worked example** *(for a tense stealth game inside a giant clockwork tower, borrowing from 1990s stop-motion and brass instruments)*:
> * **Medium & Surface:** Tactile stop-motion miniature look; brushed tarnished brass, oiled dark walnut wood, visible thumbprints on painted metal surfaces, slight depth-of-field tilt-shift.
> * **Shape Language:** Chunky, readable Fortnite-compatible proportions; oversized interlocking gears, exaggerated rivets, slightly crooked silhouettes.
> * **Lighting:** Low-key dramatic chiaroscuro; warm amber shafts cutting through dusty air, deep slate-blue shadows.
> * **Colour Rules:** Dominated by dark walnut and slate shadow; warm brass structures; glowing verdigris green reserved strictly for objectives; sharp crimson glow for hazards.
> * **Camera & Finish:** Third-person gameplay view, subtle 16mm film grain, crisp inked crease lines.
> * **Hard Negatives:** Photorealistic modern sci-fi, chrome, flat bright daylight, clutter, unreadable micro-detail, copyrighted characters, HUD overlays.

**Keeping World, Players, and Enemies consistent:**
Every image prompt concatenates `[Subject & Action] + [Locked Medium, Shape & Colour slots] + [Context-specific Lighting/Framing]`.
* For **World shots**, keep full Lighting and Camera slots.
* For **Enemies and Props**, keep *Medium & Surface*, *Shape Language*, and *Colour Rules* verbatim, but swap Lighting and Camera for *"Three-quarter game concept sheet on neutral warm-grey backdrop, lit with soft rim light matching [amber/slate] world palette"*. Otherwise, dark atmospheric fog ruins character readability.
* For **Scale**, include a neutral grey human mannequin at Fortnite avatar proportions next to enemies/landmarks rather than inventing fake player skins.

---

### 8. Where image generation fits

Do not generate images on every question—latency kills momentum, and early guesses lack colour and surface rules. Generate at **two moments**:

1. **Q6 (The Postcard — mandatory 1 image):** One establisher shot of the world from the player's actual camera angle (e.g. top-down if top-down, third-person over-the-shoulder if standard Fortnite). The user steers via contrast chips (*"Less clutter"*, *"Stronger outlines"*, *"Warmer light"*) or a short note (*"Make the trees look cut out of flat plywood"*). Steering updates the **Style Guide slots first**, then regenerates the Postcard—so the GDD text and images never drift out of sync.
2. **Q7 (Callout Sheets — on demand):** Once the Postcard is locked, generate 1–3 Landmark/Prop concepts and Enemy/NPC concepts. Use *"More like this / Change one thing"* edits scoped only to that subject's prompt, leaving the master Style Guide intact.

---

### 9. Critique

**What is right in the owner's draft:**
* Putting **Emotion** first and **References** early is spot on.
* Building a **reusable Prompt Style Guide** *before* generating world and character art is essential.
* Pre-filling from "Describe your game" makes the tool feel magical if signposted clearly.

**What is wrong in the owner's draft:**
* **Putting World/Setting at Step 6, after Palette and Style Guide, is backwards.** You cannot choose a colour palette or build a meaningful style guide before knowing whether the game is set in a sweet shop or a trench. Place must come at Q2; *generating* world landmarks belongs at the end.
* **Step 7 ("The player character") ignores UEFN's core design reality.** Almost all Fortnite islands use the player's own Fortnite outfit—players paid for their skins and expect to wear them, and custom rigged player pawns in UEFN are rare, heavy production work. Generating bespoke protagonist art misleads beginners. Default to NPCs, monsters, and bosses.

**What to keep and cut in the current guide:**
* **Keep:** The 19 Tone tiles (brilliant UX writing), the 4 non-game inspirations per setting (pure gold—surface them in Q3!), and the functional colour roles + live mock-up scene.
* **Cut:** Brand as Step 1 for non-client users; the 8 "Art style families" extra click; half of the 73 granular settings (let free text handle edge cases); and misleading 2D style names like *Pixel art* unless explicitly framed as 3D voxel/low-res texture tricks achievable in UEFN.

---

### 10. Biggest risk and how to test it cheaply

**Biggest risk: The "Concept Art Catfish" (UEFN Reality Gap).** Image generators effortlessly paint lush Studio Ghibli meadows or 1930s hand-inked cartoons that a solo creator opening UEFN cannot build with Fortnite galleries, causing them to abandon the GDD the moment they open the editor.

**Cheap test (one afternoon, zero engineering):**
Run a concierge test with **6 UEFN creators** (3 weekend beginners, 3 experienced builders). Walk them through a static slide mock-up of Q1–Q6, manually run their answers through an LLM + image generator behind the scenes using your Prompt Style Guide template, and hand them the resulting 1-page Art GDD and Postcard image. Ask them to open a blank UEFN project for **15 minutes** while sharing their screen, and ask: *"Show me the first three things you place or change in UEFN to match this page."* If beginners immediately head to the Time of Day manager, Post Process Volume, and right galleries, the bridge works. If they stare at the generated image and say *"I have no idea how to make Fortnite look like that"*, tighten Q4 and the GDD to translate every style into specific UEFN tools.