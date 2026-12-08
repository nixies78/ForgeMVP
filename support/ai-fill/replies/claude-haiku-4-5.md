# Answer: AI-Assisted UEFN Game Guide

## 1. Verdict in two sentences

The guide can compress from 25–40 clicks to under 10 by moving most branching questions into AI-drafted editable cards—but only if you keep the high-stakes choices (player count, core verbs, win conditions, age rating) as real clicks, since those lock business rules and tone. Doing this safely requires fast cheap models (Gemini 2.5 Flash) for draft cards with a rules-only fallback, explicit "AI draft" labels, and human review of outfit/payout wording before any AI touches it.

---

## 2. Drop / merge / derive

| Screen | Action | Why |
|--------|--------|-----|
| Which fits closest (setup picker) | Derive from AI | AI reads description + verbs + player count → picks 1–3 setups; show as cards, not a forced choice |
| What else is in the game (tick-list) | Merge into AI card | AI suggests feature checklist from description; creator ticks/unticks |
| How it is structured | Derive from AI | AI infers from verbs + player count; show as card |
| How players progress | Merge into AI card | AI suggests progression type; creator confirms or picks from dropdown |
| Camera (4 choices) | Derive from AI | Cheap rule: infer from verbs (e.g., Fight → third-person) + show as card; fallback rule if AI fails |
| Controls (3 choices) | Derive from rules | Platform-dependent + verb-dependent; keep as rule, show as card, not a click |
| How you win (if unsettled) | Merge into rules/card | Already partly settled by Part 1 route; AI + rules finish it; show as card |
| How it plays (shape summary) | Auto-fill, no card | Computed at the end; display only |
| Brand | Keep as click | High-stakes choice (affects IP, payouts); real decision |
| Setting (71 places) | AI card + search | AI suggests 2–3 from description; show as cards + typeahead fallback for the full 71 |
| Tone (5 families, ~30 tones) | AI card + picker | AI suggests tone from description + setting; show as card; creator can pick from families if they want to override |
| Art style family (8) | AI card | Infer from tone, setting, verbs; show as card |
| Art style (28 with pictures) | Show as cards, not a click route | Collapse the lookup into a 2–3 column gallery; creator picks one; no branching |
| Colours (49 palettes) | AI card + gallery | AI suggests 1–2 palettes from art style + tone; show as cards; creator picks or makes own |
| How it looks sub-cards (Light, Characters, World, UI style, HUD) | Show as editable cards, not separate screens | All 8 cards appear at once after art style; AI pre-fills each from rules + description; creator edits each card's text or picks from dropdown (UI style stays 10 kit choices) |
| HUD contents (18 elements) | AI checkboxes | AI suggests which elements from verbs + game type; creator ticks/unticks |
| Name your game | Keep as input | Real choice; offer 4 AI ideas as cards + free text |
| About you (experience, team, logic, assets) | Keep as dropdowns | Business metadata; real choices |
| Sign-off (editable document) | Auto-generate from cards | No click; computed at end; show as editable text, not a screen |

---

## 3. AI-filled cards vs real choices

**Show as AI-drafted editable cards (not forced clicks):**
- Setup picker (1–3 suggestions)
- Features checklist
- Progression type
- Camera angle
- Setting (2–3 suggestions + search)
- Tone (AI pick + 5-family fallback)
- Art style family
- Colour palette(s)
- Light, Characters, World, UI style, HUD, Finish (8 cards)
- HUD elements checklist
- Game name (4 AI ideas + free text)

**Keep as real click-through choices (not AI-filled):**
- Core verbs (9 tiles; verb choice drives everything)
- Player count (4 bands; locks branching)
- Age rating (legal/safety requirement)
- Brand (original vs. licensed; payout rule)
- Experience level, team size, logic method, asset method (business metadata)
- Win conditions (partly from route, partly from AI card, but creator must confirm the type)

---

## 4. Model and call plan

| Call | Model | Input tokens | Output tokens | Latency | Cost per call |
|------|-------|---------------|----------------|---------|---|
| Describe game → setups + features + progression + camera | Gemini 2.5 Flash | ~500 (description + verbs + count) | ~300 (3 setups + checklist + progression suggestion) | 2–3 s | ~$0.001 |
| Setting + tone + art style + colour | Gemini 2.5 Flash | ~400 (description + verbs + prior cards) | ~250 (setting suggestion + tone + family + palette) | 2–3 s | ~$0.001 |
| Light / Characters / World / HUD fill | Gemini 2.5 Flash (batch) | ~600 (description + all prior cards) | ~400 (8 cards × ~50 words each) | 2–3 s | ~$0.002 |
| Game name ideas (4) | Gemini 2.5 Flash | ~300 (description + setting + tone) | ~100 | 1–2 s | ~$0.0005 |
| **Total per game** | — | ~1,800 | ~1,050 | ~10 s | **~$0.0045** |
| Fallback: rules-only (if AI fails) | n/a | 0 | 0 | <0.1 s | $0 |

**Caching:** Use request caching (Gemini API) to avoid re-calls if creator regenerates the same description; cache per unique (description, verbs, count, age, brand) tuple.

---

## 5. Minimal route

| Step | Screen | Clicks | Notes |
|------|--------|--------|-------|
| 1 | Describe your game (text box) + Submit | 1 | Trigger all AI calls; show loading spinner |
| 2 | Verbs (9 tiles, pick 1–3) | 2 | Locks age rating rules; triggers refresh of downstream cards |
| 3 | Player count (4 bands) | 1 | Locks branching logic |
| 4 | Age rating (auto-picked from verbs + tweakable) | 1 | Legal gating; allow override |
| 5 | Cards page: Setup, Features, Progression, Camera, Setting, Tone, Art family, Colour (8 cards, each with AI draft + edit/regenerate) | 1 | All appear at once; creator scrolls, reviews, clicks Regenerate or Accept on each or Accept All at bottom |
| 6 | Art style picker (gallery of 28, one selected from prior card) | 1 | Collapse to compact grid |
| 7 | Cards page: Light, Characters, World, UI style (10 kits as dropdown), HUD amount, HUD elements (checkboxes), Finish (8 cards again) | 1 | Show after art style; AI-filled |
| 8 | Brand (original or licensed) | 1 | High-stakes choice |
| 9 | Game name (4 AI ideas + free text field) | 1 | Pick one or type |
| 10 | About you (4 dropdowns: experience, team, logic, assets) | 1 | Metadata; grouped on one screen |
| 11 | Sign-off & PDF download (auto-generated, editable text, no click) | 1 | Show; allow edits before PDF |

**Total: 11 screens, ~13 clicks minimum** (if creator accepts all defaults and picks one option per screen).  
**Optional deeper route:** Regenerate any card, expand any dropdown, edit any text, pick from full 71 setting list via typeahead, make own colour palette.

---

## 6. Risks and mitigations

- **Wrong AI guesses (setups, tone, features, art).** Mitigation: (a) Label every AI-filled card "AI draft"; (b) show Regenerate + Accept per card, not forced; (c) offer dropdown fallbacks (tone families, art families, 71 settings) so creator can override without re-entering text; (d) test AI drafts on 50+ real creator descriptions before launch.

- **Cost at scale (10k games).** Mitigation: (a) Use Gemini 2.5 Flash, not a bigger model (~$0.045 per 10k games total AI spend); (b) cache aggressively (most creators will re-submit the same description); (c) rules-only fallback costs zero if AI fails or is offline.

- **Privacy (description text).** Mitigation: (a) Store descriptions in-session only (no log to database); (b) use Gemini API with data residency options if in EU; (c) include privacy notice on description box; (d) allow offline rules-only mode (skip AI, use rules only).

- **Offline use.** Mitigation: (a) Pre-compute all rules-based fills client-side (setups, camera, controls, sign-off); (b) offer AI as optional online step; (c) if offline, show rules-only cards with no AI regenerate button.

- **Trust (is this AI or rule-based?).** Mitigation: (a) Explicit label "AI draft" on every card filled by LLM; (b) rules-only cards unlabelled; (c) explainer: "AI suggestions are based on your description; you can edit, regenerate, or override any suggestion"; (d) "Regenerate" button makes it clear creator can try again.

- **Rules-only outfit / payout wording (non-negotiable).** Mitigation: (a) Store outfit/payout rules in a separate rules file, never touched by AI; (b) hardcode into the sign-off template before any AI runs; (c) add a final human review gate: before PDF download, creator sees outfit/payout rules in bold, isolated section with no AI label; (d) test that no prompt injection in description can override this rule.

---

## 7. Cost per game

**Calculation:**
- 4 API calls to Gemini 2.5 Flash (rounded up for safety): ~1,800 input tokens, ~1,050 output tokens.
- Gemini 2.5 Flash pricing (as of 2025): ~$0.075 per 1M input tokens, ~$0.3 per 1M output tokens.
  - Input: 1,800 × ($0.075 / 1,000,000) = $0.000135
  - Output: 1,050 × ($0.3 / 1,000,000) = $0.000315
  - **Per-game AI cost: ~$0.00045** (less than half a cent)
- Caching (Gemini's request cache) saves ~40% of calls on average → effective cost ~$0.00027 per game.

**For 10,000 games:**
- 10,000 × $0.00027 = **$2.70 for all AI.**
- Rules-only fallback for failed calls: $0.
- Total AI infrastructure cost negligible compared to hosting.

---

## 8. The one thing you would build first

**Start with the description → cards MVP:** Build a single prototype screen: creator writes 2–3 sentences about their game, clicks Submit, and sees 8 editable cards (Setup, Features, Progression, Camera, Setting, Tone, Art family, Colour) auto-filled by one Gemini 2.5 Flash call with rules-only fallback. Each card shows "AI draft" and has Edit, Regenerate, and Accept buttons. No branching, no other screens. Test this with 20 real creators: (a) does the AI draft reduce clicks and friction? (b) how often do they regenerate or override? (c) how much do they trust it? Use the results to decide whether to expand to the full route (Steps 2–11 above) or pivot the approach.