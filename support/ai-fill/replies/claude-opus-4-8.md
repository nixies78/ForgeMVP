1. **Verdict in two sentences.**
Yes: the Business-lab pattern transfers cleanly, because most of the 25–35 screens are already rules-derived "best guesses" that a short description plus one cheap AI call can pre-fill as editable cards. Keep a handful of genuine taste and compliance choices as explicit decisions, and the guide collapses to a single description box plus a few card pages under 10 clicks.

2. **Drop / merge / derive**

| Screen | Action | Why |
|---|---|---|
| 1 Verbs, 5 What else, 6 Structure | Derive | Inferable from description; show as editable tags |
| 2 Players, 3 Age, 10 Session | Derive | Nouns/phrases in text map to bands; low-risk defaults |
| 4 Setup (of 66) | Derive | Pick best match by rules+embedding; editable dropdown |
| 7 Progress, 8 Together, 9 Big match | Merge+derive | Fold into one "Structure & progression" card; conditional rows |
| Camera, Controls | Merge | One "Feel" card, both best-guessed |
| How you win / How it plays | Merge | Summary card, derived from route |
| 11 Rules & winning | Split | Earning/rounds derive; scariness/violence/flashing stay (rating) |
| Art family -> Art style | Merge | One "Look" card, family filters styles |
| Colours (49) | Derive | Palette from setting+tone; keep "customise" |
| How it looks (8 sub-cards) | Merge | One card page, 8 editable rows (as today's tour, pre-filled) |
| HUD contents (18)/minimap | Derive | From HUD amount + verbs |
| Name (4 ideas) | Keep (AI) | Cheap generation, one click |
| About you | Keep | Facts only AI cannot know |
| Business case (outfit/payout) | Keep rules-only | Must never be model-written |

3. **AI-filled cards vs real choices**

*AI/rules pre-filled (editable):* verbs/what-else, player band, age guess, setup match, structure & progression, feel (camera/controls), win condition, look (art style), palette, the 8 look rows, HUD, name ideas, tone family, setting match.

*Stay real creator choices:* final content-rating answers (scariness, violence, flashing — safety), brand = original vs licensed (legal), "About you" (experience, team, logic/assets — factual), and final Accept/sign-off. These are either safety, legal, or facts the model cannot infer.

4. **Model and call plan**

| Call | Model class | Rough tokens | Latency | Cost |
|---|---|---|---|---|
| Main fill (all derivable cards from description) | small flash-lite | ~1.2k in / 1.2k out | ~5 s | <$0.001 |
| Setup/setting/tone match | embeddings + rules | ~300 in | <1 s | ~$0 |
| Name ideas (4) | small flash-lite | 200 in / 150 out | ~2 s | <$0.0005 |
| Per-card Regenerate (optional, on demand) | small flash-lite | 300 in / 300 out | ~2 s | ~$0.0002 each |
| Business case / payout wording | **rules only, no model** | — | instant | $0 |

Everything stays on the cheap flash-lite class; no big model is needed because outputs are short, bounded, and backed by rules. Deterministic matching (setup, palette, HUD) is pure rules/embeddings.

5. **Minimal route**

1. Start / describe your game (1 click to begin, type 1–2 sentences) — **1**
2. Core card page: verbs, players, age, setup, structure/progression, win, feel — pre-filled; glance, Accept all — **1** (or edit individual rows)
3. Look card page: art style, palette, 8 look rows, HUD — pre-filled, Accept all — **1**
4. Safety & brand card: scariness/violence/flashing + original vs licensed — real choices, radio defaults — **2**
5. Name: 4 ideas, pick one — **1**
6. About you: experience, team, logic, assets (4 quick tiles) — **2**
7. Sign-off: review document, Accept → PDF — **1**

**Total: ~9 clicks** on the accept-all path. Each card page has per-row edit and Regenerate for a deeper route; power users can open any merged card into its original sub-screens.

6. **Risks and mitigations**

- **Wrong AI guesses:** every AI value is an editable card labelled "AI draft" with Regenerate; nothing is final until Accept. Confidence-low guesses default to the safest/most generic option and are flagged for review.
- **Cost:** one cached call per answer-set (cache key = description + choices), so re-renders and back-navigation are free; flash-lite keeps unit cost sub-cent.
- **Privacy:** only the short description plus structured choices leave the device; no PII required (name is a game name). State who the processor is and retain nothing beyond the session; offer a "no-AI" toggle.
- **Offline / API failure:** fall back to rules-only fill (the existing best-guess engine) so the guide still produces a complete document, exactly like the Business lab.
- **Trust:** clear "AI draft" labels, visible rules-vs-AI distinction, Accept-all is explicit not automatic, and the document footer notes which sections were rule-derived.
- **Outfit/payout wording:** hard-coded rules section, never in any prompt or model output; add a build-time test asserting the string is byte-identical and unit-tested so a model can never overwrite it.

7. **Cost per game**

Per finished game, typical path: 1 main fill (~1.2k in + 1.2k out ≈ 2.4k tokens) + 1 name call (~0.35k) + say 3 Regenerates (~1.8k) ≈ **~4.5k tokens**. On a flash-lite class (~$0.10 / 1M in, ~$0.40 / 1M out, blended ≈ $0.25/1M), that is roughly **$0.001–$0.0015 per game**. Call it **~$0.0012**.

For **10,000 games: ~$12** (range $10–20 with heavy regeneration). Even if average usage triples (power users regenerating every card), you stay under ~$40 for 10,000 games. Caching per answer-set means repeat views and shared links cost nothing extra.

8. **The one thing you would build first.**
The **single main fill call behind one "Core card page,"** reusing the existing rules engine as the guaranteed fallback: take the description, produce the derivable Part-1 cards as editable "AI draft" rows with Regenerate/Accept-all, and prove the cache + rules-fallback path. This is the highest-leverage, lowest-risk piece — it collapses the longest stretch of click-through, mirrors the proven Business-lab pattern, and validates accuracy and cost before you extend the same template to the Look page and name ideas.