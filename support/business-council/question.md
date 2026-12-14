# Council question: how should Forge build a game's business case?

You are one of several expert advisers (games business analysts, publishing producers, market researchers, game designers) asked the same question independently. Give your own view; do not hedge towards a consensus. Plain UK English.

## What Forge is

Forge is a web guide that helps people design a game and writes a **game design document (GDD)** from their answers. It started with Fortnite islands built in UEFN (Unreal Editor for Fortnite) and now also covers games for PC, console, phone, VR and browser. Users range from a teenager doing a weekend game jam to a studio planning a full release. The guide asks one short question per page, with picture tiles and a "Best guess" already chosen from earlier answers. An optional free-text **"Describe your game"** answer pre-fills later answers (each tagged "From your description" until the creator changes it).

The order today:

1. **Project scope** (asked first): why it is being made (game jam, learning, just for fun, portfolio, prototype or pitch, release and earn, client or brand work, full production), how long there is (a week or less, a few weeks, a few months, about a year, several years), team size, and so the depth: **Sketch** (jam and learning), **Standard**, **Full**, **Production**.
2. **Describe your game** (optional free text).
3. **How it plays**: players ("Just me / Together on one screen or sofa / 2 to 16 online / 50 to 100 online / Thousands in one world"), together or against, view, camera, **platform** ("PC / Console / Phone or tablet / VR headset / In a browser", several allowed; there is no Fortnite or Roblox answer yet), controls, session length, how you win, failure, saving, difficulty, and a **business** question ("Pay once / Free with a cosmetic shop / Free with a season pass / Free with energy / Free with paid random draws / It doesn't make money"). Then genre packs and systems.
4. An **age rating** slider (PEGI 3 to 18, with ESRB equivalents) that says what content each rating allows and shows "the share of players too young for it" as a rough guess. It shapes art and content.
5. **How it looks** (being redesigned: feeling, references, colour, style, world, characters).

## What the owner wants

A **business case** in the GDD for bigger projects. In the owner's words, it should cover where you publish, the price range, the topics or themes, how old or young the audience is, the genre and type of game, localisation into several regions, the choice of storefront or platform, whether you use a publisher, what marketing budget usually looks like, and IP or theme use ("people like dinosaurs and vampires, and these come and go"). It should show the **addressable audience** (who we target and who we think would play it) and give people a **realistic view of how much a game could make if it succeeds, and how hard the market is**, so they can judge whether an idea is worth doing.

The owner's beliefs, to test rather than accept: couch co-op tends not to sell well; single-player games tend to do well; multiplayer games do brilliantly *if* they reach the player density they need, and fail otherwise, so it is win or lose.

The owner first wanted the business case **at the end**, but thinks some business questions must be **peppered in at the start**, because they shape gameplay and art (age range already decides what the art may show; platform and monetisation change the design). For game jams and solo learning projects the business case should be skipped or minimal.

## Facts we have gathered (check and correct them if you know better)

- **Steam**: a common rough estimate is lifetime units = reviews x a multiplier (the "Boxleiter number"), about 20 to 60, often ~30 for recent games; it can be 30-50% out for one game. Several analyses put the **median paid Steam game's lifetime gross at only a few thousand dollars** (figures from ~$1,000 to ~$4,000 depending on cohort). Steam takes 30% (falling to 25% and 20% above $10m and $50m).
- **Fortnite (UEFN)**: no price; creators earn from **engagement payouts** (Epic puts ~40% of eligible Fortnite net revenue into a monthly pool shared by engagement) and, since January 2026, **in-island transactions** (100% of V-Bucks value, about 74% of retail spend, until 31 January 2027; 50%, about 37%, from 1 February 2027). Epic reported over $1bn paid to creators since 2023. Epic's public **Fortnite Data API** gives per-island plays, minutes played, peak players, favourites and recommendations for every public island (recent days only), so comparable islands can be measured.
- **Gameopedia** (the owner's company may have query access): sells **metadata and taxonomy**, not sales. About 180,000 titles, 22,000+ attributes (genres, mechanics, modes, themes, art styles, mood, complexity, monetisation, session length, player motivation), list price (MSRP), platforms, release dates, developer and publisher, relationships, media; JSON or API, scope agreed by contract. No revenue, player counts, engagement or price history, and no Fortnite or Roblox coverage on its public pages.
- **Public or cheap sources**: SteamDB (facts and price history, no sales estimates), Gamalytic (free tier, sales estimates, ~$25-75 a month paid), Video Game Insights (now part of Sensor Tower), SteamSpy, Sensor Tower and AppMagic (mobile), Circana (US retail), Newzoo (expensive market sizing), plus annual reports (Matthew Ball, Sensor Tower State of Gaming).

## What we want from you

Propose **one coherent approach**. Be opinionated, and be honest about uncertainty: **do not invent precise statistics**. Where you give a number, say whether it is well known, a rule of thumb, or your estimate, and name the source type. Use these headings:

1. **Your approach in one paragraph.**
2. **Early questions.** Which business questions must be asked *before or during* the gameplay and art questions because they change the design (consider age rating, platform and store, monetisation, player count, audience, theme or IP, session length, localisation). For each: wording on screen, answer format, where in the order it sits, and what it changes downstream.
3. **The business case section.** The questions asked at the end, in order, with wording and format, and what the GDD's business case section contains (a worked outline for one example game).
4. **Addressable audience.** How to estimate and present it: who the players are, how many could play it (platform reach, age, region and language, genre share, player-count needs), and how to show it simply to a non-expert.
5. **Revenue and market estimates.** A method that gives a *range* (for example, poor / typical / good / hit) rather than a single number, separately for **Fortnite islands** and **paid or free-to-play games on Steam, console and mobile**. How comparables are chosen, how the estimate is shown, and how to show how hard the market is (the long tail) without discouraging everyone.
6. **The owner's factors.** For each of: genre, single-player vs couch co-op vs online multiplayer (the density problem), localisation, store and platform choice, publisher or self-publish, marketing budget, theme and IP trends (dinosaurs, vampires): what the evidence says, how strongly, and how the guide should use it.
7. **Data sources.** What Gameopedia is good for here and what it is not; what the owner should ask for internally (fields, coverage, terms); and the public or cheap sources that would fill the gaps, with how each would be used.
8. **Project scope.** What Sketch, Standard, Full and Production each get.
9. **Pre-filling from "Describe your game".** What a description can set for the business case, and what must be asked.
10. **Critique and biggest risk.** What is right and wrong in the owner's plan and beliefs, what you would cut, the biggest risk of your approach (for example false precision, or legal and trust problems with revenue forecasts), and how to test it cheaply.

Keep it under about 2,500 words. Do not write code.
