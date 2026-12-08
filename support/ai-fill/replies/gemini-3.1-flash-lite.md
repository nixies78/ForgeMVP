1. **Verdict in two sentences.**
Transitioning from a rigid click-through funnel to a descriptive "Drafting" interface will drastically increase conversion by reducing friction while maintaining structural integrity. By treating the AI output as an "Editable Blueprint" rather than a final product, you preserve creator agency while leveraging the power of generative synthesis.

2. **Drop / merge / derive**
| Screen | Action | Why |
| :--- | :--- | :--- |
| 1-11 (Game Logic) | Merge into "Core Concept" | AI can infer progress, pacing, and win conditions from a premise. |
| Camera / Controls | Derive | Highly correlated with "What players do" and "Setting". |
| HUD / UI | Merge into "Visual Identity" | Most choices are aesthetic subsets; best handled as a single style block. |
| Tone/Brand/Setting | Merge into "Art/Mood" | Natural language synthesis handles atmosphere better than checkboxes. |

3. **AI-filled cards vs real choices**
*   **AI-filled cards:** Core game loop (progress, winning, roles), Visual Style (HUD, Lighting, Palette), Narrative tone, Device/build plan summaries.
*   **Real choices (Human-led):** Game Name, Target Audience/Age, Business Model/Outfit rules (Non-negotiable), Creator experience level.

4. **Model and call plan**
| Call | Model Class | Tokens (I/O) | Latency | Cost (Est.) |
| :--- | :--- | :--- | :--- | :--- |
| Prompt Synthesis | Flash/Lite | 1500/2000 | <2s | $0.0002 |
| Doc Formatting | Rules-Engine | N/A | <0.1s | $0.0000 |
| Asset/Device Logic| Rules-Lookup | N/A | <0.1s | $0.0000 |

5. **Minimal route**
1. **The Brief:** Input "Describe your game" (1 click to submit).
2. **The Blueprint:** 7 Editable Cards (Core, Visuals, Progression, HUD, Logic, Build, Business) (1 click to accept all).
3. **Identity:** Name and Creator details (1 click to submit).
4. **Final Review:** Sign-off document (1 click to export).
*Total: 4 clicks (vs 25+ today).*

6. **Risks and mitigations**
*   **Hallucinations:** Use "Structured Output" (JSON Schema) to force AI to pick from your existing approved lookup tables, not hallucinated features.
*   **Cost/Scale:** Cache results based on embedding similarity; if a user types a similar prompt to a past session, serve the cached JSON.
*   **Privacy:** Anonymize all input prompts before processing; store only the final "Accept" state, not the raw chat history.
*   **Trust/Rules:** Hard-code the "Business Case" section into the final document template as a non-editable injected block that the AI cannot touch.
*   **Offline/Failure:** Always maintain the "Rules-Only" fallback mode; if the AI call times out, render default empty template cards for manual filling.

7. **Cost per game**
Estimated **$0.0005 per game**. Calculation: 1 Flash-lite call per session (approx. 3,500 total tokens at $0.075/1M in, $0.30/1M out). 10,000 games = **$5.00 total infrastructure spend**.

8. **The one thing you would build first.**
The **"Constraint Layer"**. Before building the UI, implement a system where your existing 71 settings and 66 setups are indexed as vectors. When a user types their prompt, the AI must map the response to these specific, verified tags. This ensures the output is always compatible with your existing rule-based build-plan database.