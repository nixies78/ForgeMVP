1. **Verdict in two sentences.**
Replacing the 30-screen sequential survey with a single text prompt and AI-filled editable cards will transform Forge from a tedious form into a magical, high-speed accelerator. By using fast, cheap models strictly to select values from your existing lookup tables—while keeping monetization rules completely hardcoded—you can drop the onboarding to under 7 clicks while retaining absolute business safety.

2. **Drop / merge / derive**
| Screen / Question | Action | Why |
| :--- | :--- | :--- |
| **Camera & Controls** | Derive | A 5v5 First-Person Shooter automatically dictates camera and controls. No need to ask unless the user manually edits the setup card. |
| **Art Family, Style, Colors** | Merge | Combine into a single "Visuals" dashboard. AI can guess the exact style and palette from the prompt (e.g., "Cyberpunk" -> Neon colors, Sci-Fi art). |
| **UI, HUD, Light** | Derive | These are highly dependent on Art Style and Setup. Pre-fill them using existing rules, hidden behind an "Advanced Settings" toggle. |
| **Setup, Rules, Winning** | Merge | If AI extracts "Capture the Flag" (Setup), the rules and winning conditions are already known. Group these into one Setup card. |
| **Setting & Tone** | AI Fill / Merge | Extract directly from the prompt into two cards on the main Gameplay dashboard. |

3. **AI-filled cards vs real choices**
**AI-filled editable cards (Extracted from prompt):**
*   Game Name
*   Core Verb & Setup (e.g., Fight, Deathmatch)
*   Player Count & Session Length
*   Setting & Tone (e.g., Sci-Fi, Gritty)
*   Art Style & Colors
*   Mechanics / Features tick-list

**Real choices (User must manually select):**
*   The initial "Describe your game" prompt.
*   Age Rating (Legal/Safety).
*   Licensed Brand (IP/Legal).
*   Custom Player Outfits toggle (Triggers the hardcoded Payout rules).
*   About You (Experience, Team size).

4. **Model and call plan**
| Call | Model Class | Rough Tokens | Latency | Cost |
| :--- | :--- | :--- | :--- | :--- |
| **1. Gameplay & World Extraction** (Parses prompt into Verb, Setup, Players, Setting, Tone via strict JSON schema) | Fast/Lite (Gemini 2.5 Flash Lite, Claude 3 Haiku, or GPT-4o-mini) | 1000 in, 150 out | < 1.5s | < $0.00015 |
| **2. Visuals & Metadata Extraction** (Parses prompt into Art Style, UI, Name ideas via strict JSON schema) | Fast/Lite (Gemini 2.5 Flash Lite, Claude 3 Haiku, or GPT-4o-mini) | 1000 in, 150 out | < 1.5s | < $0.00015 |

*(Note: These can potentially be combined into a single asynchronous call depending on prompt complexity, but splitting them ensures the first dashboard paints instantly).*

5. **Minimal route**
**Target:** 6 Clicks to a finished document.
1.  **Start:** Text area: "Describe your game idea in a few sentences." -> Click *Generate* (1 click).
2.  **Gameplay Dashboard:** Shows AI-filled cards for Setup, Players, Setting, Tone, and Rules. -> Click *Accept All* (1 click).
3.  **Visuals Dashboard:** Shows AI-filled cards for Art Style, Colors, and Name. -> Click *Accept All* (1 click).
4.  **Compliance & Team:** Real-choice checkboxes for Age, Brand, Custom Outfits (Yes/No), and Team. -> Select options & Click *Submit* (3 clicks).
**Total clicks:** 6 clicks. (Users can optionally click "Regenerate" or click into any card for a deeper manual route).

6. **Risks and mitigations**
*   **Wrong AI guesses:** Constrain the AI using strict JSON Schema outputs mapped exactly to your existing 66 setups and 71 settings. The AI is not writing text; it is acting as a smart selector for your lookup tables. Allow users to click any card to see the old manual choices.
*   **Rules-only payout wording:** Completely decouple the AI from the Business Case. Place a manual "Uses Custom Outfits" toggle on the final compliance screen. That toggle directly triggers your verified, hardcoded legal text in the PDF. The AI never touches this text.
*   **Cost:** Utilize "Lite" class models (like Gemini 2.5 Flash Lite) which cost fractions of a cent. Cache prompt/response pairs so identical descriptions ("Zombies survival") bypass the API entirely.
*   **Privacy:** Strip any PII from the user prompt before sending. Ensure API data processing agreements explicitly state inputs are not used for model training.
*   **Offline use / Fallback:** If the API fails, times out, or the user is offline, default gracefully to the existing 30-screen click-through flow.
*   **Trust:** Clearly label the generated cards as "AI Draft." Highlight the "Regenerate" and "Edit" buttons so creators feel they have the final say.

7. **Cost per game**
Using a model like Gemini 2.5 Flash Lite:
*   **Input cost:** ~$0.075 per 1 million tokens.
*   **Output cost:** ~$0.300 per 1 million tokens.
*   **Working:** Passing your system prompt (containing the lists of verbs, setups, settings) plus the user prompt will take roughly 1,500 input tokens. Asking for a JSON object with 10 exact categories will take roughly 300 output tokens.
*   Input: (1500 / 1,000,000) * 0.075 = $0.0001125
*   Output: (300 / 1,000,000) * 0.30 = $0.00009
*   **Total per game:** ~$0.0002.
*   **For 10,000 games:** $2.02 (Let's estimate **$3 to $5** factoring in "Regenerate" clicks and API overhead).

8. **The one thing you would build first.**
The "Prompt-to-Variables" extraction script. Before touching any UI, write a strict JSON-schema system prompt and run 100 fake game descriptions through Gemini Flash Lite or GPT-4o-mini to prove the LLM can reliably and accurately select the correct variables from your existing 66 setups, 9 verbs, and 71 settings without hallucinating new ones. If the data maps perfectly, the rest of the UI flows naturally.