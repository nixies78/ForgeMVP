### 1. Verdict in two sentences

This is an excellent evolution for the guide, mirroring the success of your Business Lab prototype. Shifting from a long questionnaire to an AI-powered "draft and refine" model will dramatically shorten the time-to-value for creators and better align with a fluid, creative process.

### 2. Drop / merge / derive

The goal is to eliminate upfront questions, deriving answers from a user's description and presenting them for confirmation on summary cards.

| Screen / Question (from pipeline) | Action | Why |
| :--- | :--- | :--- |
| **Part 1: How it plays** (all 11 screens) | **Merge** | These screens force creators to deconstruct their idea into your taxonomy. Instead, merge them all into a single, AI-generated "How it Plays" summary card, derived from the user's initial description. |
| **Camera, Controls, How you win** | **Derive** | These are strong logical consequences of the game type. They can be derived as "best guess" settings on the "How it Plays" card, with options to change them. |
| **Brand, Setting, Tone** | **Derive** | These are core to a game's identity and are easily inferred from a natural language description (e.g., "a spooky horror game in a haunted hospital"). These become editable fields on a "World & Tone" card. |
| **Part 2: How it looks** (all screens) | **Merge** | The sequence of Art Style -> Colours -> individual cards (Light, Characters, etc.) is too granular for a first pass. Merge it all into one "How it Looks" summary page with 8 AI-generated cards, just as described in the prompt. |
| **Part 3: About you** | **Keep** | This is user-specific metadata, not game design content. It cannot be inferred and should remain a distinct, final step before sign-off. |
| **Part 3: Sign-off, Walkthrough** | **Keep** | These are terminal steps in the user journey and function as they are. The sign-off document is the key output. |

### 3. AI-filled cards vs real choices

**Can be AI-filled as editable cards:**
*   **Game Summary:** A prose description synthesising the user's idea with Forge's taxonomy.
*   **Game Loop:** Combines structure, progression, and player interaction.
*   **Core Mechanics:** Derived from verbs (Fight, Race) and context (e.g., "parkour" implies advanced traversal).
*   **Setup Suggestion:** Suggests the single best-fit from the 66 setups.
*   **World & Tone:** Setting, tone family, and specific tones.
*   **Art Direction:** A moodboard-style card suggesting Art Style, Colours, Light, and Character style.
*   **UI/HUD:** A card with a suggested UI kit, HUD density, and key elements.
*   **Game Name Ideas:** A list of 4-5 creative names based on the concept.

**Should remain real choices the creator makes:**
*   **The initial game description:** This is the foundational prompt and must come from the user.
*   **Player Count & Age Rating:** These are hard constraints, often with platform or legal implications. They are poor candidates for guessing and should be confirmed upfront.
*   **The "Business Case" section:** As specified, this must remain a 100% rules-based calculation to ensure compliance and accuracy for payouts.
*   **Final Acceptance:** Clicking "Accept", "Edit", or "Finish" is the ultimate user choice.

### 4. Model and call plan

The strategy is one main, cheap call for the initial draft, with smaller calls for regeneration.

| Call Name | Model Class | Rough Tokens (In/Out) | Latency Goal | Est. Cost (per call) |
| :--- | :--- | :--- | :--- | :--- |
| **1. Generate Full Draft** | Fast/Cheap (e.g., `claude-3-haiku`, `gemini-1.5-flash`) | ~500 in (description, player count, age) / ~2000 out (JSON for all cards) | < 5 seconds | ~$0.003 |
| **2. Regenerate Card** | Fast/Cheap (same) | ~600 in (original prompt + card context) / ~300 out (new card content) | < 3 seconds | ~$0.0005 |
| **3. Generate Names** | Fast/Cheap (same) | ~100 in (short description) / ~100 out (list of names) | < 2 seconds | ~$0.0001 |
| **Business Case** | **Rules-Only (No AI)** | N/A | < 50ms | $0 |

### 5. Minimal route

This "happy path" assumes the creator accepts most AI suggestions, targeting under 10 clicks.

1.  **Start Screen:** Creator writes their game idea (e.g., "a 16-player cyberpunk parkour race"). (**1 click** to continue).
2.  **Core Choices:** A single screen asks for **Player Count** and **Age Rating** (these could be pre-filled from the description if present). (**2 clicks** for choices, **1 click** to generate).
3.  **Generated Guide:** A single, scrollable page showing all the AI-generated cards (How it Plays, How it Looks, etc.). The creator reviews the draft. (**1 click** on "Continue to Finish").
4.  **Finalise & Sign Off:** A page showing the editable document. Creator gives it a name (accepting a suggestion) and fills in the "About You" section. (**1 click** on a name, **1 click** to sign off and get the PDF).

**Total minimal clicks: 7** (down from 25-40). The "deep dive" (the old questionnaire) for any section should be available via an "Edit in Detail" link on each card.

### 6. Risks and mitigations

*   **Wrong Guesses/Low Quality:** The AI draft may misunderstand nuance.
    *   **Mitigation:** Frame everything as an "AI Draft" on editable cards. Each card must have "Regenerate" and "Edit" buttons. Provide a clear "Start Over" or "Edit in Detail" (the old flow) escape hatch. Quality is managed by prompt engineering and showing the *best* guess, not a random one.
*   **Cost:** Uncontrolled generation calls could become expensive.
    *   **Mitigation:** Use cheap, fast models as planned. Aggressively cache the main generation call (hash of the initial description + core choices). Rate-limit the "Regenerate" button to prevent abuse.
*   **Privacy:** Users may worry about their game ideas being used.
    *   **Mitigation:** Be transparent in the Terms of Service that inputs are processed by an AI to generate the guide. Commit to not using creator ideas to train public models. Anonymize all data for internal analytics.
*   **Offline Use:** The AI-generation step requires an internet connection.
    *   **Mitigation:** This is an online tool; offline use is not a primary goal. If the AI call fails, the system should gracefully fall back to the rules-only "best guess" system that exists today, ensuring the tool never fails completely.
*   **Trust & Transparency:** Users may distrust AI-written content.
    *   **Mitigation:** Clearly label all AI-generated content (e.g., with a small icon or "AI Draft" title). The ability to edit or reject any suggestion is the single most important factor in building trust.
*   **Rules-Only Wording:** The AI might generate text that contradicts the verified business case rules.
    *   **Mitigation:** This is an architectural control. The "Business Case" section must be generated by a completely separate, non-AI module. The final document is an assembly of AI-generated parts and rules-generated parts; the two systems should not have knowledge of each other's sensitive domains.

### 7. Cost per game

This estimate assumes one main generation call and an average of two card regenerations per finished game. Using a model like Claude 3 Haiku (~$0.25/M in, ~$1.25/M out).

*   **Main Call (1):** (500 in / 1M * $0.25) + (2000 out / 1M * $1.25) = $0.000125 + $0.0025 = **$0.002625**
*   **Regen Calls (2):** 2 * [(600 in / 1M * $0.25) + (300 out / 1M * $1.25)] = 2 * [$0.00015 + $0.000375] = **$0.00105**
*   **Total:** $0.002625 + $0.00105 = $0.003675

A safe, rounded-up estimate is **$0.004 (0.4 cents) per game guide.**
For 10,000 games, the estimated cost would be **$40**.

### 8. The one thing you would build first

**A single-page prototype that takes a text input and generates the full page of editable cards.** Don't integrate it into the existing UI. This self-contained test will validate the most critical assumption: that a single, cheap AI call can produce a coherent and high-quality draft across all the different design domains (gameplay, art, UI). This de-risks the entire concept before you invest in restructuring the main application flow.