### 1. Verdict in two sentences
Yes, you can replace the 25–35 screen interrogation with a single prompt ("Describe your game") that uses an LLM as a semantic router to select your existing IDs, followed by two "Accept All" card hubs. By letting AI map free text to your lookup tables while keeping your deterministic rule engine for device plans and payout compliance, you can cut the minimal path from ~30 clicks to 6.

---

### 2. Drop / merge / derive

| Screen | Action | Why |
| :--- | :--- | :--- |
| **1–2. Verbs (9) & Players (4 bands)** | **Merge** | Put on Screen 1 alongside the text prompt as quick-select pills to ground the AI or support blank-canvas users. |
| **3. Age & 11b. Scariness, violence, flashing** | **Merge & Derive** | Combine into one "Rating & Safety" card; AI derives defaults from Tone/Genre (e.g., Horror -> Scary), user edits if needed. |
| **4. Setup (66) & 6. Structure** | **Derive (AI)** | A 2-sentence prompt easily maps to 1 of 66 setups; the setup's rules then auto-derive Structure. Show as one editable card. |
| **5, 7, 8, 9, 10, 11a, How you win** | **Merge** | Collapse into 3 cards on the Gameplay Hub (*Core Loop*, *Match Rules*, *Progression*), pre-filled by AI + Setup rules. |
| **Camera (4) & Controls (3)** | **Derive (Rules)** | Almost entirely dictated by the 66 Setups. Bury as minor dropdowns inside the Core Loop card. |
| **"How it plays" summary** | **Drop** | Redundant when Part 1 is already a single-page card summary. |
| **Setting (71), Tone (~30), Art (8->28), Colours (49)** | **Derive (AI) & Merge** | LLMs excel at vibe-matching. Map prompt to exact IDs for Setting, Tone, Art Style, and Palette; show as top cards on the Visuals Hub. |
| **UI style, HUD amount/contents, Light, World, Finish** | **Derive (Rules)** | Already have high-accuracy rule guesses from Art/Tone/Setup. Keep as collapsed-by-default cards on the Visuals Hub; drop Tour Mode. |
| **Name your game (4 ideas)** | **Merge** | Generate 4 names during the initial AI call; display at the top of Screen 2 as 1-click pills. |
| **About you (4 screens) & Brand** | **Merge** | Combine into one compact profile bar on the Start screen (saved to browser local storage for next time) or Sign-off page. |

---

### 3. AI-filled cards vs real choices

**AI-filled editable cards (inferred from prompt + rules, accepted in bulk):**
* **Game Identity:** Generated Name (4 options), Setup (1 of 66), Setting (1 of 71), Tone (1 of 30).
* **Core Loop & Rules:** Session length, How you win, Structure, Progression (9), What else is in the game (tick-list), Camera, Controls.
* **Multiplayer & Scale:** How players play together, Big match rules (if 17+).
* **Visual Package:** Art style (1 of 28), Colour palette (1 of 49), plus rule-derived Light, World, UI kit (10), HUD (18 elements), and Finish.

**Real choices the creator must explicitly make or confirm:**
* **The Seed:** A 1–2 sentence description (or clicking a Verb + Player band if they have writer's block).
* **Payout-Critical & Legal Flags:** Custom Characters/Outfits toggle (triggers the strict payout warning), Licensed Brand vs. Original, and IARC safety flags (violence/flashing lights).
* **Builder Profile:** Experience level, team size, logic (Verse vs. Devices), and asset source (set once, remembered across sessions).

---

### 4. Model and call plan

| Call | Model Class | Rough Tokens | Latency | Cost |
| :--- | :--- | :--- | :--- | :--- |
| **1. Initial Seed-to-IDs Router + 4 Names** (maps prompt to JSON schema of your exact IDs) | Fast/Cheap (`gemini-2.5-flash-lite` or `gpt-4o-mini`) | ~2,500 in (prompt + compact ID list) / ~400 out | 1.5–2.5s | ~$0.0004 |
| **2. Single Card Regenerate** (optional, if user tweaks one card's text) | Fast/Cheap (`gemini-2.5-flash-lite`) | ~800 in / ~200 out | ~1.0s | ~$0.0001 |
| **3. Device Build Plan & Outfit Payout Case** | **Rules-Only (Deterministic)** | 0 | <0.05s | $0.00 |

*(Note: A bigger model is never needed because the LLM is classifying into fixed enums and writing short summaries, not inventing complex game mechanics from scratch.)*

---

### 5. Minimal route

1. **Screen 1: The Seed & Profile** — Type 1–2 sentences (or click 1 Verb + 1 Player count pill). Builder profile defaults to last-used settings. Click *"Generate Guide"*. **(2 clicks + typing)**
2. **Screen 2: "How It Plays" Card Hub (7 cards)** — Top bar has 4 AI-generated game names (1 click to pick, or keep default). Review AI-selected Setup, Rules, Progression, and Safety cards. Click *"Accept All & Continue"*. **(1 click)**
3. **Screen 3: "How It Looks" Card Hub (8 cards)** — Shows visual cards (Art Style picture, Palette, Setting, UI/HUD, plus explicit **Characters/Outfit** toggle). Click *"Accept All & Build Doc"*. **(1 click)**
4. **Screen 4: Sign-off & Export** — Full HTML GDD, deterministic Device Plan, and locked Business/Outfit Payout section. Click *"Sign Off"* and *"Download PDF"*. **(2 clicks)**

* **Total minimal route:** **6 clicks** across 4 screens (Deeper route: clicking into any card opens your existing visual pickers—e.g., the 28 Art Style pictures or 18 HUD ticks).

---

### 6. Risks and mitigations

* **Wrong AI guesses / Hallucinated IDs:** Use strict Structured Outputs (JSON Schema with enums matching your 66 setups, 71 settings, 28 art styles). If the prompt is vague ("a fun game"), the AI outputs a confidence score; low confidence falls back to your deterministic rule defaults based on the Verb pill.
* **Rules-only outfit/payout wording:** The LLM never generates the Business Case text. The AI only sets a boolean (`uses_custom_outfits: true/false`) on the Characters card. Your deterministic template injects the exact, verified legal wording into the HTML/PDF.
* **Trust & Novice overwhelm:** Label AI choices with an *"AI match — click to change"* badge, showing a 1-line rationale (e.g., *"Picked 'Dungeon Crawler' from 'fighting skeletons in caves'"*). Keep the visual gallery pickers 1 click away inside each card.
* **Offline use & API failure:** Maintain the existing rule engine as an instant fallback. If the 3-second AI timeout hits or the user is offline, Screen 2 and 3 populate using your current best-guess rules from the Verb/Player pills.
* **Privacy:** Strip PII (emails, Discord handles) via client-side regex before sending the prompt; use a zero-data-retention enterprise API endpoint and tell creators their ideas aren't used to train models.
* **Cost abuse (spamming Regenerate):** Debounce buttons, cache results by normalized prompt hash, and cap "Regenerate" at 5 per session before falling back to manual picker selection.

---

### 7. Cost per game

* **Assumptions:** `gemini-2.5-flash-lite` pricing (~$0.075 per 1M input tokens, ~$0.30 per 1M output tokens).
* **Average finished game:** 1.2 Initial Seed calls (accounting for 20% re-prompts) + 2 Card Regenerations = ~4,600 input tokens and ~880 output tokens total.
* **Math:** `(4,600 × $0.000000075) + (880 × $0.00000030) = $0.000345 + $0.000264 = $0.000609`.
* **Total Cost:** **~$0.0006 (six-tenths of a tenth of a cent) per game**, or **~$6.10 for 10,000 finished games** (well under $20 even if token usage triples).

---

### 8. The one thing you would build first
Build a **headless JSON-Schema Router prototype** that takes a 2-sentence game description and outputs a JSON object mapping to your exact internal IDs (1 of 66 Setups, 1 of 71 Settings, 1 of 28 Art Styles, 1 of 30 Tones), then test it against 50 real creator prompts to verify that feeding those AI-picked IDs into your *existing* deterministic rule engine produces a good GDD without changing a single line of your downstream logic.