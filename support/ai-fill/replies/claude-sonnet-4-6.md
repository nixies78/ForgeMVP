## 1. Verdict in two sentences.

The main guide can follow the Business Lab pattern almost exactly: a two-sentence description plus the handful of choices that are genuinely personal (age rating, brand, team size) feeds one cheap AI call that fills 70–80 % of all cards at once, collapsing 25–35 screens to under 10 clicks for a first good document. The outfit/payout wording and a small set of safety-adjacent rules stay rules-only and are never touched by a model.

---

## 2. Drop / Merge / Derive

| Screen / question | Action | Why |
|---|---|---|
| What players do (verb tiles) | **AI-derive** from description | "a fast 1v1 shooting game" reliably signals Fight + Race; editable card confirms |
| How many players | **Keep as real choice** (merge to Step 1 UI) | One tap, high stakes for payout tiers, cheap to keep |
| Which fits closest (66 setups) | **AI-derive** | Setup is a lookup; AI picks the closest and shows the label; creator confirms or picks from a short list |
| What else is in the game (tick-list) | **AI-derive** | Secondary verbs fall out of the description; card shows ticked items |
| How it is structured | **AI-derive** | Follows naturally from setup + verb combo |
| How players progress | **AI-derive** | Derivable from structure + verb; card exposes it |
| How players play together | **AI-derive** (skip for solo) | Already conditional today; AI reads "co-op" or "team" in description |
| How a big match plays out | **Drop / conditional** | Only shown if player band > 17; pre-filled by rules then |
| How long a session is | **AI-derive** | Genre and player count strongly predict this; editable |
| Rules and winning (earning, rounds, scariness, violence, flashing) | **Split**: scariness/violence/flashing → keep as real choices; earning/rounds → AI-derive | Safety and content ratings must be creator-owned; mechanical detail is derivable |
| Camera | **AI-derive** | Genre + setup predicts camera with ~90 % accuracy |
| Controls | **AI-derive** | Same; 3 choices, genre-determined |
| How you win (if not settled) | **Merge into rules card** | One card covers win condition + rounds |
| How it plays (shape summary) | **Drop as screen** | Becomes a generated summary paragraph in the document |
| Brand (original / licensed) | **Keep as real choice** | Legal and commercial, not inferrable |
| Setting (71 places) | **AI-narrow + choose** | AI shortlists 5 from description; creator picks one (1 click) |
| Tone (5 families, ~30 tones) | **AI-narrow + choose** | AI picks a family; creator confirms or swaps (1 click) |
| Art style family (8) | **AI-derive** | Follows tone + setting reliably |
| Art style (28 + pictures) | **Keep as real choice** | Visual identity is personal; show pictures, pre-select AI guess |
| Colours (49 palettes) | **Keep as real choice** | Pre-select AI guess; creator swaps if wanted (1 click) |
| How it looks (8 cards) | **AI-fill all 8** | Same Business Lab pattern; Regenerate per card |
| Name your game (4 ideas) | **AI-generate** | Same as today's 4 ideas; creator picks or types |
| About you (experience, team, logic, assets) | **Keep as real choices** | Personal, not inferrable, affects build plan output |
| Sign-off / walkthrough | **Keep** | End gate, unchanged |

---

## 3. AI-Filled Cards vs Real Choices

**AI fills (shown as editable cards, labelled "AI draft"):**
- Primary and secondary verbs / what players do
- Setup match (66-item lookup, AI picks + labels it)
- Game structure, progression system, co-op mode
- Session length, win condition, rounds, earning mechanic
- Camera and controls
- Setting shortlist (AI picks 5; creator taps one)
- Tone family (AI picks; creator swaps)
- Art style family
- All 8 "How it looks" cards (Light, Characters, World, UI style, HUD amount, HUD contents, Finish)
- Game name (4 AI suggestions + free-type)
- Document narrative paragraphs (pitch, session summary, build notes)

**Real choices the creator makes (kept as clicks or explicit confirmation):**
- Game name (free type or pick from AI suggestions)
- Player count band (1 tap, high consequence)
- Age rating (content responsibility)
- Brand: original or licensed (legal)
- Art style with pictures (28 options, visual identity)
- Colour palette (49 options, visual identity)
- Scariness / violence / flashing lights (content safety, creator must own)
- Experience level, team composition, how logic is made, how assets are made (personal, affects build plan)
- Outfit/payout rules — **rules-only, no model, no card**

---

## 4. Model and Call Plan

| Call | Model class | Rough tokens (in / out) | Latency | Est. cost |
|---|---|---|---|---|
| **Main derive call**: verbs, setup, structure, progression, camera, controls, session, win, earning, tone family, art family, setting shortlist (5), all 8 look cards, name ideas, summary paragraphs | Gemini 2.5 Flash Lite (or GPT-4o-mini class) | 1 200 in / 1 400 out | 4–7 s | ~$0.0012 |
| **Regenerate single card** (on demand) | Same | 400 in / 200 out | 1–2 s | ~$0.0002 |
| **Setting shortlist refine** (if creator changes description) | Same | 300 in / 150 out | 1 s | ~$0.0001 |
| **Outfit / payout business case** | **Rules-only, no model** | — | <100 ms | $0 |
| **Fallback if call fails** | Rules-only pre-fill | — | <100 ms | $0 |

All calls cached by hash of (description + player count + age + brand flag). Cache hit = $0.

---

## 5. Minimal Route

| # | Screen | What happens | Clicks |
|---|---|---|---|
| 1 | **Start + describe** | Creator types 1–2 sentences; selects player count band (4 buttons) | 2 |
| 2 | **Age + brand** | Age tile (4 options); original or licensed toggle | 2 |
| 3 | **AI fills — confirm** | One page of ~12 editable cards (all derived fields); creator reviews, Regenerates anything odd; Accept All | 1 (Accept All) or more if editing |
| 4 | **Art style picker** | 28 pictures, AI pre-selects one; creator taps to confirm or change | 1 |
| 5 | **Colour palette** | 49 palettes, AI pre-selects; creator taps to confirm or change | 1 |
| 6 | **Safety ticks** | Scariness / violence / flashing (3 checkboxes) | 1–3 |
| 7 | **About you** | Experience, team, logic source, asset source (4 quick selects) | 4 |
| 8 | **Name + sign-off** | Pick one of 4 AI names or type; hit Generate Document | 2 |

**Total minimum clicks: ~14 (happy path, Accept All on card page).**
**Stretch target under 10:** collapse Age+Brand into Step 1, merge About You to 2 tiles → **~10 clicks achievable** with layout work.

Deeper route: any card opens its own detail screen (the original question set) on tap — optional, fully preserved.

---

## 6. Risks and Mitigations

- **Wrong AI guesses on setup / verbs:** Mitigation: every derived field is an editable card with a visible label ("AI draft"). The original 66-setup picker is one tap away. Confidence < threshold → show top 3 options instead of 1.
- **Wrong AI guesses on content ratings (scariness, violence):** Mitigation: these are **not AI-filled**. Creator always sets them. This is non-negotiable.
- **Outfit/payout wording corrupted by model:** Mitigation: this block is assembled entirely from rules strings, injected after the AI call, never passed through or generated by the model. Code review gate on this path.
- **Cost at scale:** Mitigation: aggressive caching (same description + same answers = same cache key). Most creators iterate slightly; cache hit rate expected 40–60 %. At full miss rate, 10 k games ≈ $14 (see §7).
- **Latency / offline use:** Mitigation: rules-only pre-fill renders instantly as fallback; AI result replaces it when it arrives. Tool remains fully functional offline or on API failure.
- **Privacy (description text sent to model):** Mitigation: description contains game concept only (no PII by design). Add a brief notice ("Your game description is sent to [provider] to generate suggestions"). Do not log descriptions beyond the session. Review provider DPA.
- **Creator trust / over-reliance:** Mitigation: "AI draft" label on every AI-generated field. Accept All is prominent but Regenerate and manual edit are equally visible. Document footer notes which fields were AI-generated vs creator-confirmed.
- **Model hallucinating UEFN-specific device names:** Mitigation: device names in the build plan come from the rules/lookup table only. AI generates narrative text; device IDs are injected by rules post-call.

---

## 7. Cost per Game

**Working:**
- Main call: 1 200 tokens in + 1 400 out = 2 600 tokens
- Gemini 2.5 Flash Lite pricing (mid-2025): ~$0.075 / 1 M input, ~$0.30 / 1 M output
- Input cost: 1 200 × $0.000000075 = **$0.000090**
- Output cost: 1 400 × $0.000000300 = **$0.000420**
- Main call subtotal: **~$0.00051**
- Average regenerate calls per session (estimated 2): 2 × $0.0002 = **$0.00040**
- **Total per game (no cache): ~$0.0009 ≈ under $0.001**
- With 50 % cache hit rate: **~$0.00045 per game**
- **10,000 games, no cache: ~$9–$14**
- **10,000 games, 50 % cache: ~$5–$7**

Well within the Business Lab benchmark (<$0.01/case). Budget $0.002 per game to be safe with retries.

---

## 8. The One Thing to Build First

**Build the single "AI derive" call and the 12-card confirm screen (Step 3 above), wired to the existing rules fallback.**

This is the highest-leverage change: it collapses the majority of the question route into one moment, proves the pattern works for the main guide exactly as it did in the Business Lab, and costs essentially nothing to run. Everything else — the deeper route, the art picker, the About You refinements — can be layered on top once this card page is validated with real creators.