# Claude Sonnet

## 1. Approach in one paragraph

Build the business case as **a reality check, not a forecast**. Ask four or five "shaping" questions early (ambition, platform and store, money model, audience age, player count), because they change the design. Ask the rest at the end, only for Standard depth and above. At the end, show every revenue figure as a **four-band range (poor / typical / good / hit) with an honest "most games land here" marker**, built from comparables the creator can see and edit, and always labelled as an estimate with a stated confidence. Do not sell a number; sell an understanding of the odds. The guide's main job is to tell a creator the three things they most need to hear: how crowded their slot is, whether their player-count needs fit their reach, and what has to be true for the hit band. Skip it almost entirely for jams and learning projects.

## 2. Early questions

Project scope already asks "why". Add these, in this order, inside the gameplay section.

1. **Ambition (inside Project scope).** "If this goes well, what would success look like?" Tiles: *Friends play it / A few thousand players / A living income / A studio-sized hit*. Single choice. Placed right after "why it is being made". It sets how loud the business case is and how much the guide should push on audience size. Changes: whether the business case exists at all, and how much marketing and scope the guide warns about.
2. **Platform and store (replace the platform question).** "Where will people play it?" Add **Fortnite (UEFN)** and **Roblox** as tiles, since they are different businesses from "PC". Multi-select, but ask "which one first?" Follow-ups: for PC, "Steam / Epic / itch.io / your own site"; for phone, "App Store / Google Play / both"; for console, "which ones". Early, as the first How-it-plays question. Changes: controls, session length, UI size, input assumptions, certification effort, whether a price even exists.
3. **Player count (existing question), plus "how many do you need online?"** Keep the existing tiles. Add a one-line consequence under "2 to 16 online" and above: "Needs other people online at the same time. Games like this stall if players cannot find a match." Changes: it flags the density problem now, when the design can still change (bots, AI fill, drop-in single-player mode, asynchronous play).
4. **Money model (existing business question), reworded.** "How will it make money?" Tiles as today, plus *Fortnite payouts* when Fortnite is selected. Place it after platform, before progression and economy questions. Changes: progression pacing, session length, onboarding, whether there are energy timers or random draws, how much content must exist at launch, and the age-rating limit (paid random draws push toward 12+ or 16+ in many regions, and in some places are restricted for minors; I am confident the regulatory pressure is real, less sure of the exact current rules by country).
5. **Age rating (existing slider).** Keep it, but surface two linked warnings: the "too young" share, and "stores and platforms differ on what they accept". It already shapes art.
6. **Theme or IP (placed before "How it looks").** "Is your theme original, a well-known type (dinosaurs, vampires, space marines), or someone else's property?" Tiles: *Original / Common theme / Licensed or fan-made*. Changes: the "references" step of art, and a legal warning if it is somebody else's IP (a trademark and copyright caution, not legal advice). Fan-made content on someone else's IP cannot usually be sold.
7. **Languages and regions** can wait until the end, except where it changes design: ask only "Will it have a lot of text or voice?" in How it plays. Localisation cost is mostly decided by text volume, which the design controls.

I would not ask audience, price or marketing budget early. They do not change the design; they only colour the business case.

## 3. The business case section

Asked at the end, Standard depth and above. Each page is one question, with "Best guess" prefilled and tagged where known from earlier answers.

1. **Who is it for?** Pick a player type: casual, core, competitive, family, collector, social. Multi-select, up to two. Pre-filled from genre and rating.
2. **Where in the world?** Tiles: *Mainly UK/US/English / Europe / Asia including China, Japan and Korea / Global*. Tells the guide what translation and platform rules apply.
3. **Languages.** "Which would you add?" Tiles: *English only / Add the big five (French, German, Spanish, Brazilian Portuguese, Japanese) / Add simplified Chinese and Korean too*. These are common first choices; I am giving a rule of thumb, not a ranking from data.
4. **Price and money.** Premium: *Free / under $5 / $5 to $15 / $15 to $30 / $30+*. Free-to-play: no price, but "What will players pay for?" Fortnite: skip price, ask "payouts, in-island purchases, or both?".
5. **Self-publish or publisher?** Tiles: *Self-publish / Publisher or platform deal / Not sure*. Add a short, plain text on what each does.
6. **Marketing.** "How will people find it?" Tiles: *Only friends and socials / Creators and streamers / Paid advertising / A publisher does it*. A budget slider is optional and prefilled with a typical share (see section 6).
7. **Time to payback.** "How many months of full-time work does it represent?" (free numeric). Used for the "worth it?" check.
8. **Comparable games.** Show five to ten pre-selected comparables; the creator removes or adds some.

**The GDD section contains:** (a) one-paragraph summary and a traffic-light verdict (fits / stretches / risky); (b) target audience card; (c) platform and store plan; (d) money model and price; (e) four-band revenue range with the comparables used; (f) the density check; (g) localisation plan; (h) marketing and publisher plan; (i) IP and theme notes; (j) the top three risks.

**Worked example.** A 2D roguelite for PC, premium at $12, solo developer, a year of work, PEGI 12, English plus five languages. Audience: players who buy roguelite games on Steam, mostly 16 to 34, in English-speaking and European markets (my estimate, not a measured figure). Comparables: ten released games with a similar genre, price and art style. Range: most comparables earned very little; a few earned a lot. "Poor" is a low four-figure sum, "typical" is low five figures, "good" is mid six figures, "hit" is seven figures (illustrative, to be filled from real comparables, not from me). Verdict: *stretches*, since a year of solo wage costs more than the typical band.

## 4. Addressable audience

Use a **funnel in plain words, not a market size**: "People who play this kind of game on this platform, in these regions and languages, at your price, and old enough." Four steps:

1. **Platform reach.** Who owns the device or storefront account. Use rounded public figures, labelled as such (Steam has well over 100 million monthly users, which is widely reported; I cannot give a precise current number).
2. **Genre share.** What fraction of that platform plays or buys the genre, from comparable games, not a percentage I could invent.
3. **Region and language.** Which of those can play it with your languages.
4. **Age.** The existing "share too young" note, shown as a note, not a deduction.

Present it as **three stacked bars** (everyone on platform, people who like the genre, people you can reach this year) with one honest line: "You will realistically reach a small fraction of the third bar, mostly through the store's recommendations or your own marketing." Add a **density check** for multiplayer: needed concurrent players against the realistic peak of comparable games. Show only the answer ("your game needs about N people online at once; similar games peak at about M"), with a green, amber or red mark.

## 5. Revenue and market estimates

**Method.** For a premium or free-to-play game on a store:

1. Pick **comparables** by matching genre, mechanics, price band, art style, platform, and release year (within about three years). Use Gameopedia for matching, and a sales-estimate source for outcomes.
2. Convert reviews to units with a **range**, not the single Boxleiter multiplier. Use low, mid and high multipliers (roughly 20, 30, 50 per the facts supplied; widely used, wide error).
3. Convert units to net revenue using price, an assumed discount factor, and the store's cut (Steam's 30% falls with scale, as stated).
4. Take percentiles across the comparables: roughly the 25th, 50th, 75th and 95th. Name them **poor, typical, good, hit**.
5. Show **confidence**: "based on 14 comparables, wide margin". If fewer than about eight comparables, say "not enough evidence" and show only the shape.

**Fortnite islands.** There is no price. Use the public **Fortnite Data API** to select comparable islands (same genre tag, similar creator size, similar age of island) and read plays, minutes and peak players. The same four bands apply to **minutes played per month**. Convert to a payout range *only with wide caveats*, since payouts depend on a pool whose size and share change monthly, and I do not know the per-minute rate. Add in-island transactions as a second, separate line, and show the 74% to 37% rate change at 1 February 2027 as a dated warning.

**Showing the long tail without discouraging.** Show the **whole distribution as a simple dot strip**: one dot per comparable, the creator's guess highlighted. Under it: "Half of games like this earn less than X. Games that earn more usually had Y." Then show **what the top tier did differently** (wishlists, a demo, a festival, a distinctive hook, creator coverage). Frame the data as a *fit* result: "this is a cheap project for a first game, risky as a living". Never write "you will earn". Never show a single figure.

## 6. The owner's factors

- **Genre.** Strong effect, but mostly through competition, not demand. Crowded genres (platformers, survival, deck-builders) have many comparables but a hard fight for attention; small genres can be better. Use it to choose comparables and flag crowding.
- **Single-player vs couch co-op vs online.** The owner's beliefs are roughly right, with caveats. Single-player is the lowest-risk model and dominates premium Steam sales, I am fairly confident. Local co-op has a real but small audience (party and family games on console and Switch do well, and "Steam Remote Play" blurs the picture), so "does not sell well" is too strong: it sells *differently*. Online multiplayer is high-variance: it needs a community, and a dead lobby kills it. The guide should compute a **density check**, offer mitigation (bots, drop-in, co-op with AI), and warn, not forbid.
- **Localisation.** Evidence points to modest but real gains, mostly from a few languages (rule of thumb: Simplified Chinese matters on Steam; large because of the user base, though I cannot quantify it). Use as a checklist and cost warning, not as a promised uplift.
- **Store and platform.** Large effect. Steam is crowded but the default; consoles have gatekeeping and higher fixed costs; mobile free-to-play is expensive to market and dominated by a few firms; itch.io is low-revenue but low-barrier; Fortnite and Roblox are audience-first with a distinct payout model. The guide should show a one-line trade-off table per store.
- **Publisher vs self-publish.** A publisher gives funding, marketing and platform access, and takes a share (often a large one; terms vary a lot and I will not quote one). Self-publishing keeps the share but needs marketing skill. The guide should only recommend a publisher where the project is Full or Production and the creator lacks a marketing channel.
- **Marketing budget.** A common rule of thumb in the industry is that marketing is a meaningful fraction of development cost, often compared with it for commercial games. I cannot give a defensible percentage. Present "wishlists and followers before launch" as the key lever for Steam, since that is widely held advice.
- **Theme and IP trends.** Weak and fast-changing evidence. Themes help search and "fit" more than they create demand, and trends are slow for development cycles of a year or more. Use theme as a *tag* for comparables and a legal caution, not as a forecast. I would not show "dinosaurs are hot" in the guide unless a live source supports it.

## 7. Data sources

**Gameopedia is good for:** matching comparables (genres, mechanics, art style, mood, session length, monetisation), list price, platform, release date, publisher; building the *taxonomy* that Forge's questions map onto; filling "Best guess" for themes and genre. **It is not for:** revenue, players, engagement, or Fortnite and Roblox.

**Ask internally for:** the full attribute list with definitions; a stable game ID mappable to Steam app IDs (the key to joining sales estimates); coverage by year and platform; bulk or API access with a licence that permits showing derived aggregates to external users (this is the hard part; ask legal early); update frequency; and whether free-to-play and user-generated content are covered.

**Public or cheap sources:** Steam store data and SteamDB for reviews, price history, tags; Gamalytic or Video Game Insights for unit and revenue estimates, with clear caveats and licence checks; SteamSpy for rough ownership; Sensor Tower and AppMagic for mobile, which are expensive at full scale; Epic's Fortnite Data API for islands; annual reports for context. Join everything on the Steam app ID. Confirm each source's terms before using its numbers in a product.

## 8. Project scope

- **Sketch:** no business case. One optional line: "If you ever want to release this, come back."
- **Standard:** the early shaping questions, plus a half-page "reality check": audience card, platform, money model, one range from a small set of comparables.
- **Full:** the full eight questions, comparables editor, density check, localisation, marketing and publisher notes, three risks.
- **Production:** everything in Full, plus scenario toggles (price, platform, languages), a publisher-pitch export, and a clear note that the figures are screening estimates, to be replaced by the studio's own data.

## 9. Pre-filling from "Describe your game"

A description can reasonably set: genre, theme and whether it is a common or distinctive theme, likely player count, platform mentions, single or multiplayer, and a rough money model if stated ("free with skins"). It can *suggest* comparables. It must **not** set: price, publisher decision, budget, regions and languages, ambition, or the verdict. Those should be asked, since inferring them risks confident nonsense. Everything pre-filled stays tagged "From your description" and the creator can change it, as now.

## 10. Critique and biggest risk

**Right:** asking some business questions early; skipping it for jams; wanting a realistic range and an honest view of difficulty; testing beliefs, not accepting them.

**Wrong or too strong:** "couch co-op doesn't sell" (it is a niche, not a dead one); "single-player does well" (it dominates by count, but most still earn little, and the long tail is the real point); "multiplayer is win or lose" (broadly true for games that depend on live matches, less so with bots or asynchronous play).

**What I would cut:** theme-trend forecasts, a numeric marketing-budget recommendation, any "addressable market" figure in dollars, and a localisation uplift number.

**Biggest risk: false precision and trust.** A confident revenue figure in a document that looks official can be quoted to a bank, investor, family or publisher, and then be wrong. Sales estimates from reviews can be 30 to 50% out, as stated, and a Fortnite payout is set by a pool you cannot see. There is also a data-licensing risk (using third-party estimates in a product may breach terms).

**Cheap tests.** (1) Back-test: pick twenty released games, hide their sales, run the method, and see how often the real outcome falls in the right band. (2) Show five creators the section and ask what they would do next; if they quote a single number, the design is too precise. (3) Have a legal reviewer read the wording before launch. (4) Start with ranges only for Steam and Fortnite, and delay mobile until the data is affordable.
