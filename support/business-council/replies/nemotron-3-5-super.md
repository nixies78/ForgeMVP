1. Your approach in one paragraph.

Forge should treat the business case as a design input, not an afterthought: a small set of commercial questions are asked early and filter every later answer, while the full business case is built at the end for Standard, Full and Production projects. It should present a four-band revenue range—poor, typical, good, hit—built from comparable games selected by genre, platform, price and audience, not from a single forecast. The guide must say plainly that most games earn very little and that online multiplayer lives or dies by player density, so a teenager in a game jam sees a one-paragraph disclaimer while a studio planning a release sees a full market section.

2. Early questions.

Ask these before or during gameplay and art because they change what is possible.

- Platform and store. Wording: "Where will people play it?" Format: picture tiles, multiple allowed (PC, Console, Phone or tablet, VR headset, In a browser). Sits at step 3, immediately after player count. Changes: controls, session length, price ceiling, monetisation options, age-rating context and which storefronts are even available. Fortnite/Roblox should be added as options now that Forge covers UEFN.
- Monetisation. Wording: "How will it make money?" Format: single-choice tiles (Pay once, Free with cosmetic shop, Free with season pass, Free with energy, Free with paid random draws, It doesn't make money). Sits in step 3. Changes: session length design, difficulty, saving, art polish, whether cosmetic shops need character customisation, and whether energy or random-draw mechanics are even appropriate for the stated audience age.
- Age rating. Wording: "What is the youngest player you want to allow?" Format: slider PEGI 3 to 18 with ESRB equivalents and a "share of players too young" estimate. Sits at step 4. Changes: permitted violence, horror, themes, randomised-purchase legality in some regions, and which platforms will list the game.
- Player count and density. Wording: "How many play together?" Format: tiles (Just me, Together on one screen, 2 to 16 online, 50 to 100 online, Thousands in one world). Sits in step 3. Changes: netcode needs, matchmaking, session length, and the business-case warning that 2-to-16 online games need enough concurrent players or the lobby dies.
- Audience age. Wording: "Who is it for?" Format: age-band tiles (Under 13, 13–17, 18–34, 35–54, 55+). Sits at step 4, next to the rating slider. Changes: art style, monetisation acceptance, platform reach and marketing channels.
- Theme or IP. Wording: "What is it about?" Format: free text with suggested tiles (dinosaurs, vampires, space, fantasy, crime, historical, abstract). Sits at step 3 after the description box. Changes: art references, localisation needs and trend risk.
- Session length. Wording: "How long is one play session?" Format: tiles (Under 5 minutes, 5–15, 15–30, 30–60, 60+). Sits in step 3. Changes: mobile vs PC/console suitability, energy or battle-pass design, and store expectations.
- Localisation. Wording: "Which languages do you need at launch?" Format: multi-select tiles (English only, FIGS, EFIGS, plus Simplified Chinese, Japanese, Korean, Portuguese, Russian, Spanish LATAM). Sits at step 3 or the business case. Changes: budget, store requirements and addressable audience by region.

For game jams and learning projects, show only monetisation ("It doesn't make money") and age rating; hide the rest.

3. The business case section.

Asked at the end for Standard and above, in this order:

- Where will you publish? Multi-select tiles (Steam, Epic Games Store, console stores, App Store, Google Play, browser portals, Fortnite/UEFN, self-published website). Changes revenue split and discoverability.
- Price range. Tiles (Free, Under £5, £5–£10, £10–£20, £20–£30, £30+). For free-to-play, ask expected average revenue per user instead.
- Audience age and size. Pre-filled from earlier answers; editable. Bands plus a rough addressable-player estimate.
- Genre and type. Auto-filled from gameplay answers; editable theme tags.
- Languages and localisation. Pre-filled; cost estimate shown by word count and region.
- Publisher or self-publish? Single choice (Publisher, Self-publish, Undecided). If publisher, a note that the publisher usually takes a share of revenue and may fund marketing.
- Marketing budget. Tiles (None, Under £1,000, £1,000–£5,000, £5,000–£20,000, £20,000+, "Publisher will handle"). With a one-line rule of thumb: many indie teams spend as much on marketing as on development, or more.
- IP and theme risk. Single choice (Original, Trending theme, Licensed IP). With a warning that trending themes fade and licensed IP costs money.

The GDD business-case section contains: a one-sentence pitch; target platforms and stores; target audience and addressable audience; genre and theme; price and monetisation; localisation scope; publisher/self-publish decision; marketing budget; comparable games; a four-band revenue estimate (poor/typical/good/hit); a one-line market-difficulty rating; and a "go/no-go" note for the team, not a guarantee.

Worked outline example: "Co-op dinosaur horde on Steam."
- Publish: Steam.
- Price: £14.99.
- Audience: 16–35, co-op shooter fans.
- Genre: co-op action / horde survival.
- Theme: dinosaurs (trending, moderate risk).
- Languages: English, FIGS at launch.
- Publisher: Undecided.
- Marketing: £3,000–£8,000.
- Comparables: three recent £10–£20 co-op Steam shooters with 50–200 reviews.
- Revenue range over 24 months: poor £3,000, typical £25,000, good £90,000, hit £400,000+ gross before Steam's cut.
- Market difficulty: "Hard. Most paid Steam games sell only a few thousand copies lifetime; online co-op needs a steady player count or matches fill slowly."

4. Addressable audience.

Present it as a funnel with four filters and honest guesses labelled as estimates.

- Platform reach: how many active players exist on the chosen store or platform (e.g., Steam monthly active users in millions—well-known public figure; mobile app-store users—much larger, but source from public market sizing).
- Age and rating: the PEGI/ESRB filter removes players below the age line; Forge already shows "share of players too young" as a rough guess.
- Region and language: players in regions where the game is localised and sold.
- Genre share: the slice of platform players who buy or play this genre (a rough estimate from Gameopedia metadata plus public market reports).

Show the result as one number with a wide margin, for example "roughly 0.5 million to 3 million potential players on PC in English-speaking regions," and state clearly that addressable audience is not expected sales. For online multiplayer, add a second line: the game needs roughly X concurrent players at peak to fill matches, based on the player-count answer. This is the density test. Do not present a single precise addressable number; use low and high.

5. Revenue and market estimates.

Use a four-band method. For each comparable game, take public or cheap data (reviews, estimated sales, price history) and build a curve.

- Poor: bottom quartile of comparables or a few thousand units; many games sell only hundreds or a few thousand copies lifetime. This is well known from public Steam analyses.
- Typical: median of comparables.
- Good: upper quartile.
- Hit: top 5–10% of comparables, or a title that significantly overperformed.

For paid games on Steam, console, PC: use review counts multiplied by a rule-of-thumb Boxleiter-style multiplier (roughly 20–60, often near 30 for recent titles; this is a rule of thumb with wide error, can be 30–50% out for one game). Apply the platform revenue share (Steam 30%, falling to 25% at $10m net and 20% at $50m). State that median lifetime gross for a paid Steam game is only a few thousand dollars (public analyses put it around $1,000–$4,000 depending on cohort), so the "typical" band for an unknown indie should be modest.

For free-to-play on mobile/PC/console: use expected daily active users and average revenue per daily active user from AppMagic/Sensor Tower public reports or Gameopedia monetisation tags, but present as a range because ARPU varies enormously.

For Fortnite islands: use the public Fortnite Data API for comparable islands (recent days only: plays, minutes, peak players, favourites). Convert engagement into an earnings range using Epic's engagement-payout mechanics and the in-island transaction terms (about 74% of retail V-Bucks value until 31 January 2026? Actually the prompt says until 31 January 2027, at 100% of V-Bucks value, about 74% of retail spend; from 1 February 2027, 50%, about 37%). Note these terms may change and are not guaranteed income. Because UEFN islands are free, the revenue estimate should be framed as "creator payout range" not unit sales.

Show the four bands visually, not as a spreadsheet. Under each band, one plain sentence: "At this level you would earn roughly X after the store cut." Then a market-difficulty line: "Of 100 similar games, about Y reached the typical band or better." This avoids false precision while keeping the owner's want for realism.

6. The owner's factors.

- Genre: Gameopedia can compare games by genre, mechanics and theme, but it does not hold sales. Use it to find comparable titles, then check public sales estimators. Strength: moderate for structuring comparisons; weak for predicting revenue.
- Single-player vs couch co-op vs online multiplayer: The owner believes couch co-op does not sell well, single-player does well, and multiplayer is win-or-lose by density. This is broadly consistent with market observation but not a law. Forge should present it as a pattern, not a rule: couch co-op limits addressable audience to people in the same room; single-player has no density problem but faces discovery costs; online multiplayer needs concurrent players. The guide must show the density risk explicitly for 2-to-16 online and thousands-in-one-world answers.
- Localisation: More languages increase addressable audience and cost. Gameopedia lists supported languages; Forge can estimate localisation cost by word count and region. Strong logical link, weak sales guarantee.
- Store and platform choice: Steam, console stores, mobile stores and UEFN have different revenue splits, discovery mechanics and audiences. Platform choice is a hard constraint on price and monetisation. Strong.
- Publisher or self-publish: A publisher usually funds marketing and takes a revenue share; self-publish keeps more revenue but requires the team to market. Forge should not advise which to choose; it should show the trade-off in the business case. Moderate.
- Marketing budget: There is no fixed rule, but zero marketing usually means zero discoverability on crowded stores. Forge should present marketing spend as a lever, with the typical-band estimate assuming some spend. Moderate.
- Theme and IP trends: Dinosaurs and vampires come and go. Gameopedia tracks themes but not trend velocity. Forge should flag trending themes as higher risk and licensed IP as higher cost, without claiming a theme guarantees sales. Weak to moderate.

7. Data sources.

Gameopedia is good for: finding comparable games by genre, mechanics, mode, theme, art style, monetisation, session length and player motivation; listing price, platforms, release dates and supported languages; building the comparable list and the addressable-audience filters. It is not good for: revenue, player counts, engagement, price history or Fortnite/Roblox coverage.

The owner should ask internally for: API access to title metadata, attributes and supported languages; contract terms on usage in a customer-facing guide; whether Gameopedia can add estimated sales or revenue as a future field; and Fortnite/Roblox coverage plans.

Public and cheap sources:
- SteamDB: price history and facts, no sales estimates. Use to check price trajectory of comparables.
- Gamalytic/SteamSpy/Video Game Insights: sales estimates for Steam. Use only for bands, not precise figures; label as estimates.
- Sensor Tower/AppMagic: mobile estimates. Use for free-to-play benchmarks.
- Fortnite Data API: per-island engagement for UEFN comparables. Use for island benchmarks.
- Circana/Newzoo: market sizing, expensive. Use only if the owner needs region-level totals.
- Public annual reports (Sensor Tower, Matthew Ball): context only.

8. Project scope.

- Sketch (jams and learning): Skip the business case. Show one sentence: "This is a learning or jam project. No revenue forecast is shown."
- Standard: Show the early business filters and a short end-of-guide business case (platform, price, audience, comparables, one revenue range).
- Full: Full business case with four bands, marketing budget, localisation cost estimate, publisher note and market-difficulty line.
- Production: Everything in Full, plus a sensitivity table (what happens if sales are half or double the typical band), a competitor watch list and a note on when to revisit the case during development.

9. Pre-filling from "Describe your game".

The free-text description can pre-fill: likely genre, theme tags, player count hints, platform hints, monetisation hints and age-range hints. Each is tagged "From your description" and can be changed. It cannot reliably set: exact price, publisher decision, marketing budget, localisation scope, store choice or the revenue range. Those must be asked explicitly, because a description expresses intent, not a commercial plan.

10. Critique and biggest risk.

What is right: asking business questions early, because platform, monetisation and age rating genuinely shape design; skipping the case for jams; using ranges instead of one number; addressing the multiplayer density problem.

What is wrong or risky: the owner's beliefs about couch co-op, single-player and multiplayer are presented as facts when they are market patterns. Putting the full business case at the end still risks late-stage discovery that the idea is not commercially viable, though the early filters reduce this. The biggest risk is false precision: users will treat a revenue band as a promise, and studios may make spending decisions on an estimate. This creates legal and trust exposure. Mitigate by labelling every number as a rough estimate, showing the poor band prominently, adding a "this is not financial advice" note, and testing the guide with 10–15 real teams before launch to see whether the bands help or mislead decisions.

Second biggest risk: recommending a genre or theme because it is trending, when trends reverse quickly. Forge should flag trend risk, not chase it.