# AI fill, stages 1 to 3: report (2026-12-07)

Local only. Nothing committed. `npm test` passes.

## What was built

**Stage 1, business case and the detailed document.** A new guide screen `#/business` ("Here is what we roughly think your
business case is") after the About-you steps: seven cards (name, audience, what is different, description and pitch, similar
games, making money, risks). The rules fill it at once from the few details ForgeMVP holds (`public/js/business/engine.js`,
data in `public/data/library/business.json`); one AI call (`server/business-fill.mjs`) improves the cards. Each card has
Regenerate and Accept. At the end, **Generate the detailed game design document** makes the fuller document: the existing
builder is the skeleton and `server/gdd-write.mjs` writes nine prose sections, marked "AI draft" and editable. PDF, sign-off,
saved games and links carry it. The verified outfit/payout wording stays rule-based and is never in a prompt.

**Stage 2, the chat fills every field.** `server/design-chat.mjs` now runs on GenMedia text (not OpenRouter). The opening asks
the creator to describe the game in their own words, naming other games if they like. Each turn the model returns the reply,
values for every field it can infer (game type and main verb, players, age band, session, win, camera, controls, progression,
setting or brand, tone, art style, characters, HUD, scariness, violence, flashing, name, audience, pitch, unique point, similar
games, money, risks, and the game type's own questions), a confidence per field (sure / likely / guess) and the next field to
ask about. The server checks every value against the guide's allowed lists, keeps `record.sure` only for what the creator said,
never lets a guess overwrite a stated value, and returns `changed`, `next` and `progress`. Reference games map through the
route's own examples (`route-examples.js`) plus the model's knowledge. The chat can now set every game type the guide's route
can reach, not only the six reviewed ones.

**Stage 3, "Your game so far".** The right-hand panel (`public/js/design-fields.js` is its field list): fields grouped How it
plays / How it looks / Business case, a guess or confirmed tag on each, the last answer's changes highlighted, click a line
to correct it (a correction counts as confirmed), a progress line ("Enough to generate" once the key things are known),
**Generate business case** and **Generate detailed design document** (they hand the record to the guide with `go=`), plus
Carry on in the guide and Start again. The panel and the screens read and write one record.

## Provider switch

`FORGE_AI_PROVIDER=openrouter-deepseek` (local development only, Edward's budget) sends the same three jobs to OpenRouter DeepSeek (`deepseek/deepseek-v4.1-flash` unless `FORGE_AI_OPENROUTER_MODEL`), key from `OPENROUTER_API_KEY` only. The default is GenMedia, then rules-only with no key; a key alone never switches provider. Not run against the real OpenRouter (no key in this environment); tested with mocks. DeepSeek cost per game is not measured: expect similar token counts to those below, which at DeepSeek flash prices should be a fraction of a cent. `.local/ai-cost-log.jsonl` records real token use once it runs.

## Models and rough cost per game (estimates: GenMedia returns no price)

| Job | Model | Per call |
| --- | --- | --- |
| Chat turn | `gemini-2.5-flash-lite` (about 6 s; the bigger `gemini-2.5-flash` took 25 to 30 s and sometimes ran out of tokens) | about 7k tokens in, 1k out: well under a tenth of a cent |
| Business case | `gemini-2.5-flash-lite` | about 1.5k tokens: well under a tenth of a cent |
| Detailed document | `gemini-2.5-flash` | about 3k tokens out: roughly a cent or less |

A game with 8 chat turns, one business fill and one document: about 2 cents; with several regenerates under 5 cents. Real calls
during building and testing: a few dozen, well under $5.

## What is weak

- The model sometimes ignores the business fields on the first turn (they are filled when the business case is generated).
- Reference games are mapped by the route's example table and the model's own knowledge; unusual games (Overcooked) land on
  the nearest type (it picked Business / Shopkeeper), not always the right one.
- The chat game type labels for route-only types come from the dataset, not the library, and a few have no sub-questions.
- `go=detailed` fills anything the chat did not settle with the guide's best guesses (camera, controls, look, experience), so the
  document may show guesses the creator never saw. The sign-off page still lets them change each one.
- The business page is long (about 2200 px at 1457 wide).
- Reference-game audience facts in `business.json` are guesses from the lab, not checked.
- The AI drafts are generic. Everything is marked "AI draft".
- **The live site (Cloud Run) cannot reach GenMedia**, which needs the company network or VPN. There the AI features will say
  they are off and fall back to rules. Only local copies on the network have AI.
- Replies sometimes run past the 70-word target and mention "the record".
- Not checked: 1024 and 1900 wide, other browsers, print layout.
