# How it looks: what was built and what to check (2026-12-06)

Built from `support/art-style-route-proposal.md`, using its recommendations for the open questions.

## Flow
Part 1 How it plays (Camera, Controls, How you win, How it plays cards) -> Brand -> Part 2 How it looks (Setting, Tone, Art style family, Art style, Colours, How it looks) -> Part 3 Finish (Name, About you, AI, sign-off).

How it looks is 8 best-guess cards. "Go through each one" opens the detail pages in turn (Light, Characters, World, Menus, HUD amount, HUD contents, Finish); "These look right" accepts them. A brand locks style, colours and characters ("Set by <brand>").

## Decisions taken
- Styles: 28 in 8 families. The proposal said 30; two overlapped (same look under two names) and were merged. Say if you want them back.
- Every choice is tagged Ready in UEFN / Needs custom work / Hard in UEFN. Lights and fogs carry the UEFN recipe as text instead.
- Colours: 10 palettes, "Same as the setting", or your own six colours. A plain warning shows if the objective or danger colour is too close to the ground colour.
- The document has one "Art direction" section (rows, swatches, fonts, inspirations, away-from-default table, "Is it doable in UEFN?", an image prompt assembled from the answers, brand rules). Older links keep the old two sections.
- Sign-off lists a "How it looks" row and "Win" with Change links. The AI chat and links carry all the new fields.
- Bug found and fixed on the way: game types starting `adventure_action`, `puzzle_escape`, `party_prop` and `sports_circuit/time` had no look best guesses (category lookup missed them).

## Players' outfits (verified)
Wording verified by Edward on 2026-12-07 ("the claims to check ... are all correct"); no longer unverified. Custom outfits are now allowed. The Characters page offers three choices; the custom one carries the Business line (what you give up). Role-based swaps are exempt. A "Business case" section now appears in the design document, PDF and sign-off only when the picks use custom player outfits (wording in `public/data/library/looks.json`, `outfits.custom-everyone.businessCase`). It is marked as Edward's summary and tells the creator to check the current Fortnite Developer Rules before publishing: https://legal.epicgames.com/fortnite/developer-rules. No cutoff date is quoted. No financial advice.

## Image log (model gpt-image-2.6-flare, about $0.03 each, cap $10)
| Stage | Images | Cost |
|---|---|---|
| 4-image sample, style tiles stage and redo | 86 | about $2.58 |
| Icons (win, outfit, look) | 150 | about $4.50 |
| Icon redo (slot-machine mix-up, 22) | 22 | about $0.66 |
| **Total** | **258** | **about $7.74** |

Under the $10 cap. The redo was needed because the style phrase made the model draw slot machines on 11 icons.

## Not done
- No per-design pictures (needs a site key, not Edward's).
- Only tests and the browser at 1457x718 were checked; 1024x768 and 1900x900 not.
