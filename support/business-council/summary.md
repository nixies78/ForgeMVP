# Business case council: how should the guide build a game's business case?

Run 2026-12-14 for Ed. **Research only. Nothing in the app has changed.**

**What we did.** One brief ([question.md](question.md)) went to five AI advisers from four makers: GPT-6 Astra and GPT-5.4 (OpenAI), Gemini 4 Carbon (Google), Nemotron 3.5 Super (NVIDIA) and Claude Sonnet (Anthropic). It described the guide as it is today (scope first, then "Describe your game", how it plays with its platform and money questions, the age slider), Ed's wish list, Ed's beliefs about co-op and multiplayer, and the facts we had gathered on Steam, Fortnite payouts, Gameopedia and other data sources. Replies are saved untouched in [replies/](replies/). Five text calls in all.

## The headline

**All five say: a reality check built from comparable games, not a forecast.** Show four bands (poor / typical / good / hit) drawn from real similar games, never a single number, always with where the figures came from and how sure they are. All five agree that some business questions belong early because they change the game, and the rest belong at the end.

**Gameopedia is the matching engine, not the money data.** It sells metadata and taxonomy (about 180,000 titles, 22,000+ attributes: genre, mechanics, modes, themes, art style, mood, monetisation, session length, player motivation, list price, platforms). It has **no sales, revenue, player counts or engagement**, and nothing on Fortnite or Roblox islands on its public pages. All five advisers use it the same way: turn a creator's GDD answers into a list of genuinely similar released games, then get the money side from a sales-estimate source joined on the Steam app ID.

## Where they agree

| | What they say | Who |
|---|---|---|
| 1 | **Comparables, then percentiles.** Pick 10 to 30 similar games (platform, money model, genre, player mode, price band, release in the last ~3 years), show the creator the list to keep or remove, and take the 25th / 50th / 75th / 90th-ish percentiles as poor / typical / good / hit. Percentiles, never averages, so one freak hit (Vampire Survivors among its dead clones) doesn't lie. | 5 of 5 |
| 2 | **Platform is really "where do people get it"**, and Fortnite and Roblox must be answers. They are ecosystems with their own money rules, not devices. Ask it first in How it plays. Today's platform question has no Fortnite answer at all. | 5 of 5 |
| 3 | **Ask early (they change the design):** where it is played, how it makes money (answers filtered by ecosystem), how people play together and how many must be online, the age ceiling, and theme or IP. | 5 of 5 (session length 3 of 5; languages early 2 of 5) |
| 4 | **Ask at the end:** price, publisher or self-publish, marketing, languages, comparables, and what success means. Never pre-fill price, budget, publisher or regions from the description: those are decisions, not descriptions. | 5 of 5 |
| 5 | **Density check for online games.** "Your game needs about N people online at once; similar games peak at about M", with bots, drop-in play or friend-hosted lobbies as the fix. Warn, don't forbid. | 5 of 5 |
| 6 | **Audience as a shrinking funnel, not a market-size figure.** Everyone on the platform, then those you can reach (age, region, language), then those who like this kind of game, then what similar games actually reached. "Millions own a PC" is never the addressable audience. | 5 of 5 |
| 7 | **Show the long tail, then what the winners did.** Half of games like this earn little; the top quarter usually had a demo, a festival slot, wishlists, a clear hook, creator coverage. Frame it as "a cheap first project, risky as a living", never "you will earn". | 5 of 5 |
| 8 | **Fortnite money is the weakest number.** Engagement payouts come from a pool nobody outside Epic can see. Show island activity bands (plays, minutes, peak players) from the Fortnite Data API, and money only as a broad, caveated band. Gemini adds: plan at the **post-February-2027 rate** (about 37% of retail spend on in-island purchases), since most projects will launch after it. | 5 of 5 |
| 9 | **Cut:** theme "hotness" forecasts, a marketing-spend-to-sales multiplier, any dollar "addressable market" figure, and a promised localisation uplift. | 4 of 5 (Nemotron keeps a theme-risk flag only) |
| 10 | **Biggest risk is official-looking false precision.** A GDD figure gets quoted to a bank, a publisher or a parent. Fix: ranges, the poor band shown prominently, assumptions next to results, "not enough evidence" when there are too few comparables, and licence checks on every data source. | 5 of 5 |
| 11 | **Jams and learning get nothing**, or a single line. | 5 of 5 |

## Ed's beliefs, as the council sees them

| Belief | Verdict |
|---|---|
| **Couch co-op tends not to sell** | Too strong. **Couch-only on PC** is weak (few PC players share a screen); it does better on Switch and console, and Steam Remote Play softens it. It sells *differently*, not never. |
| **Single-player does well** | Lowest-risk (no density problem) and most common, but most single-player games still earn little. Safe, not lucrative. |
| **Multiplayer is win or lose on density** | Right for **matchmade** games (dead lobbies kill reviews fast). But **online co-op with friends** is the opposite: Gemini calls it the hottest indie PC category right now (Lethal Company, Phasmophobia, R.E.P.O.), because one buyer brings three friends and there is no matchmaking to fill. The guide's players question should separate the two. |
| **Themes come and go** | Agreed, and that is the trap: a theme hot today is crowded in two years. Use theme to find comparables and to flag a crowded space, not to promise demand. |
| **Business case at the end** | The finished case at the end is right; **its assumptions can't wait** until then. |

## Where they split

- **Bands or break-even?** Four advisers show percentile bands. Astra won't attach odds to anything: it shows *scenarios* (2,000 / 8,000 / 20,000 / 80,000 units) against a **break-even line** from the team's costs, and says "unknown" beats an invented figure. Gemini and Sonnet do both (bands, then "a typical launch loses money at your cost").
- **How hard to state numbers.** Gemini gives the most specific figures (genre medians differing 5 to 10 times, Simplified Chinese at 20-35% of Steam units for some genres, console at 0.2 to 0.8 times Steam, publishers taking 30-50% after recoup, roughly $2,000-6,000 a month per ~100 average concurrent players on Fortnite). **None of these is verified**; treat them as leads to check, not facts. The others decline to give such numbers.
- **The age slider's "share too young".** Astra would remove it as misleading without a defined audience; the others keep it as a note, not a deduction.
- **Marketing.** GPT-5.4 calls marketing budget a very strong factor; Gemini says paid ads rarely pay back for small PC indies (demos, festivals and streamers matter more) but marketing *is* the business on mobile free-to-play. Both agree: no "spend £X, get Y" maths.
- **Costs.** Astra and Gemini ask what the game costs to finish (Gemini suggests a figure from team size times time from the scope screen) so the bands can be read against it; the others leave cost out.

## Good ideas only one adviser had

- **"What would success look like?"** inside the scope screen (Friends play it / a few thousand players / a living income / a studio-sized hit). It sets how loud the business case is. (Sonnet)
- **"Will it have a lot of text or voice?"** asked in How it plays, because text volume decides localisation cost and the design controls it. (Sonnet)
- **"What must be proved before you spend more?"** A next test with pass / change / stop criteria agreed before seeing the results. (Astra)
- **Self-published vs publisher columns** side by side in the revenue table. (Gemini)
- **A dot strip**: one dot per comparable, the creator's guess highlighted. (Sonnet)
- **Forge users' own results**, opt-in and anonymised, as the best data source in the long run. (Astra)

## Data sources: what to ask for, what to use

**What we found ourselves** (web research, not from the advisers):

- **Gameopedia** ([gameopedia.com](https://gameopedia.com/)): metadata and taxonomy by JSON or API, "within an agreed scope". Named customers are Discord and Komplett; Epic isn't mentioned, and no access tiers or prices are published. Its own pages disagree on coverage (180,000+ titles on one, 85,000 analysed on another).
- **Fortnite Data API**: public, no sign-in, every public island, opting out isn't allowed. It gives plays, minutes played, minutes per player, peak players, favourites and recommendations, but **only for the last 7 days**. To get distributions over time, Forge would have to save daily snapshots itself (check Epic's terms first).
- **Fortnite age limits are real design rules.** Every island needs an IARC rating; Epic's docs list maximums such as Teen in North America and PEGI 16 in Europe and the UK, and an island rated above the maximum everywhere can't be published. So choosing Fortnite should cap the age slider.
- **Steam language share swings a lot month to month** in Valve's survey (October 2026: English ~39%, Simplified Chinese ~22%; September: ~34% and ~31%). Any language advice needs a date on it.

**What Ed should ask for internally about Gameopedia** (all five advisers, merged):

1. **Store IDs**, above all **Steam app IDs** (plus iOS/Android bundle IDs and console IDs). Without them nothing can be joined to sales estimates. This is the one that matters most.
2. A **field dictionary and a sample export**, including how player modes are split (local co-op, online co-op, PvP and so on), supported languages, monetisation and session-length fields.
3. **Coverage**: by platform, year and region, and whether small and unsuccessful releases are in it (comparables need the failures too). Written confirmation on Fortnite and Roblox coverage.
4. **Licence terms** for showing **derived results** (comparable lists, percentile bands) in a tool used by people outside Epic, for caching, and for use in AI-written output. Several advisers flag this as the hard part: ask legal early.
5. Update cadence, whether tags are editorial or inferred, and whether price history exists.
6. Whether Gameopedia can add sales or engagement fields, or has a partner that does.

**Public or cheap sources to fill the gaps:**

| Source | Use | Cost |
|---|---|---|
| Steam Web API / store pages | Reviews, languages, regional prices, current players | Free |
| SteamDB | Price history, discounts, tags, player snapshots (no sales) | Free |
| **Gamalytic** | Estimated units and revenue per Steam game, joined on app ID. The advisers' first paid choice. | Free tier, about $25-75 a month (one August 2026 source; check) |
| Video Game Insights (now Sensor Tower), SteamSpy | Second opinion on Steam estimates | Varies |
| Fortnite Data API | Island activity comparables | Free |
| Sensor Tower, AppMagic | Mobile downloads and spend | Expensive at full scale: use their free annual reports for static tables first |
| Circana, Newzoo | Market context only, not per-game | Expensive |

## Biggest risk and the cheap test

The risk all five name is **authoritative-looking nonsense**: a tidy table built on biased comparables and modelled sales that someone treats as a promise. The cheapest checks they suggest:

1. **By hand first** (Gemini): take 10 real GDDs (Steam and Fortnite), spend about 30 minutes each pulling comparables from Gamalytic and island data into the proposed two-page layout, then watch the creators read it. Do they change scope, price or player mode, or misread the percentiles? Build only what survives.
2. **Back-test** (Sonnet, Astra): take 20 released games, hide their sales, run the method with only what was known before launch, and count how often the real result lands in the right band.
3. Have legal read the wording before anything ships.

## My recommendation

**Build it as a "Will it pay?" reality check with four bands from comparables, plus a break-even line, and ask five shaping questions early.**

**Early, in this order:**

1. **In the scope screen**, for release, client and production only: *"If it goes well, what does success look like?"* (Friends play it / a few thousand players / a living income / a studio-sized hit). This decides whether a business case appears and how loud it is.
2. **First in How it plays:** *"Where will people get it?"* Fortnite island / Roblox / standalone, and for standalone, the devices and stores. Choosing Fortnite caps the age slider at Epic's limits and hides the price questions.
3. **Players, split by how they find each other:** solo / same screen / online with friends / matchmade with strangers / huge shared world. For matchmade and huge worlds, add *"How many real players must be online for a good game?"* and *"Can bots or solo play fill the gaps?"* This is the density check, asked while the design can still change.
4. **Money, with answers filtered by where it's played** (Fortnite: engagement payouts and in-island purchases; add ads, subscriptions and paid expansions where they fit). Already asked; reword it and filter it.
5. **Theme and IP, just before How it looks:** original / a familiar theme (dinosaurs, vampires) / someone else's brand. A brand answer gets a rights warning.
6. Keep the **age slider** where it is, but show "share of players too young" as a rough note rather than a figure that reduces the audience. Add Sonnet's *"Will it have a lot of text or voice?"* to How it plays.

**At the end (Standard gets a short version; Full and Production get all of it):** comparable games to keep or remove, why players would pick yours, price, rough cost to finish (suggested from team size and time on the scope screen), self-publish or publisher, how people will find it (channels plus a cash band), launch languages, post-launch support, and the next thing to prove.

**What the GDD's business case shows:** the audience funnel (three or four bars), the comparables as a dot strip, the four bands at today's real rates (for Fortnite, the 2027 rate), the break-even line against the cost, the density check, what the top quarter of comparables did, three risks, and the next test. It says "not enough evidence" when there are fewer than about eight comparables, and it puts a source and a date on every number.

**By scope:** Sketch gets none of it. Standard gets the early questions plus a half-page check with about five comparables. Full gets the whole section. Production adds scenario switches (price, platforms, languages, publisher share) and a pitch-ready export.

**Order of work:** (1) Ed asks internally for the Gameopedia items above, Steam app IDs first. (2) Meanwhile, run the by-hand test on 10 GDDs using Gamalytic's free tier and the Fortnite Data API. (3) Add Fortnite and Roblox to the platform question and split the players question. That is worth doing now, whatever happens with the data. (4) Build the automated comparables only once the test shows creators read the bands correctly.

*Facts above marked as from the advisers are unverified unless this summary says we checked them. Sources we checked: gameopedia.com (home, metadata, custom taxonomy, data-usage policy, sample site), Epic's Fortnite Data API docs and launch post, Epic's IARC FAQ for Fortnite, Epic's in-island transactions announcement, and third-party reporting on the Steam hardware survey and Steam revenue estimates.*
