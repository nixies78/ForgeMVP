### 1. Your approach in one paragraph

Do not build a traditional top-down business case ("the games market is worth $180bn; if we capture 0.01%..."). Publishers laugh pitches out of the room for that. Instead, build a **comparables-driven viability check**. Split business questions in two: ask the **design-constraining** commercial questions early (ecosystem, monetisation, social structure, age rating, core hook) so Forge stops users designing a 60-player PvP game for a solo budget or a gore-heavy Fortnite island; ask the **go-to-market** questions at the end (pricing, publishing route, localisation, marketing). Power the numbers by matching the user's game tags (via Gameopedia) to 10–30 real released games, pulling sales or engagement distributions (via Gamalytic or the Fortnite API), and showing four realistic outcome tiers—Typical, Solid, Strong, Breakout—measured directly against the team's time and cost to build it.

---

### 2. Early questions

Five commercial choices fundamentally alter game loops, UI, netcode, and art. They must sit before or inside **How it plays** and **How it looks**.

1. **Ecosystem & Platform** (Move to start of *How it plays*; split UGC from standalone)
   * **Wording:** *Where will players get your game?*
   * **Format:** Picture tiles (single choice for UGC, multi-select for standalone): * Inside Fortnite (UEFN) / Inside Roblox / PC (Steam, Epic) / Console (Switch, PlayStation, Xbox) / Mobile (iOS, Android) / Web browser / VR headset*.
   * **Changes downstream:** Selecting Fortnite or Roblox locks age ceilings (IARC 12+ max for most Fortnite discovery), hides upfront pricing, enforces platform camera/control defaults, and switches the revenue engine to engagement + in-game items.
2. **Player & Social Mode** (Sit straight after Platform; fix the current player-count tiles)
   * **Wording:** *How do people play together?*
   * **Format:** Tiles: *Solo only / Couch only (same screen) / Online co-op with friends (2–8) / Small online lobbies (matchmaking, 2–16) / Massive lobbies or MMO (30+)*.
   * **Changes downstream:** Separates friend-group co-op (viral, low matchmaking risk) from matchmaking PvP (requires bots, drop-in/out design, free-to-play or rock-bottom pricing, and huge launch concurrency).
3. **Theme & Hook** (Sit before Genre packs)
   * **Wording:** *What worlds or topics pull players onto the store page?*
   * **Format:** Pick up to 3 visual tags (e.g., *Cosy farming, Vampires & gothic, Dinosaurs, Tactical military, Sci-fi horror, Cyberpunk*) or type custom; optional toggle: *Based on an existing brand or IP*.
   * **Changes downstream:** Pre-fills art mood/world references and anchors comparable-title searches.
4. **Monetisation Model** (Keep in *How it plays*, before systems/progression)
   * **Wording:** *How does the game make money?*
   * **Format:** Tiles filtered by Ecosystem (e.g., PC defaults to *Pay once + optional DLC*; Fortnite defaults to *Engagement payouts + V-Bucks items/passes*).
   * **Changes downstream:** Free-to-play forces economy sinks, shop UI, daily loops, and live-ops planning into the GDD systems section; Pay-once strips them out.
5. **Target Age & Rating** (Keep just before *How it looks*)
   * **Wording:** *Who is the youngest player this is made for?*
   * **Format:** Existing PEGI 3–18 / ESRB slider.
   * **Changes downstream:** Constrains gore, horror, gambling mechanics (paid random draws trigger PEGI 18 or platform bans in several territories), chat features, and art style.

---

### 3. The business case section

Asked at the very end for **Standard** (abbreviated), **Full**, and **Production** projects:

1. **Price point** (Skipped for F2P/UGC)
   * *Wording:* *What will a player pay at launch (before discounts)?*
   * *Format:* Tiles with typical indie brackets: *Impulse (£1–£4 / $1–$5) / Budget indie (£5–£12 / $6–$15) / Mid-tier (£15–£25 / $20–$30) / Premium (£30–£45 / $40–$50) / Full AAA (£55+ / $70+)*. "Best guess" pre-selected from genre/scope comps.
2. **Publishing route**
   * *Wording:* *How are you bringing it to market?*
   * *Format:* Tiles: *Self-published / Pitching to an indie publisher / Client or commissioned work / Undecided*.
3. **Marketing & community budget**
   * *Wording:* *How much cash (excluding staff wages) do you have to promote the launch?*
   * *Format:* Tiles: *Zero (organic, TikTok, festivals, streamers) / Shoestring (under £5k) / Modest (£5k–£25k) / Funded indie (£25k–£100k) / Major (£100k+)*.
4. **Localisation plan**
   * *Wording:* *Which languages will you launch with?*
   * *Format:* Tiered checkboxes: *English only / + Simplified Chinese (biggest Steam boost) / + FIGS (French, Italian, German, Spanish) / + Japanese, Korean, Brazilian Portuguese, Russian*.
5. **Team cost check** (Optional, private—not printed in external pitch exports unless ticked)
   * *Wording:* *Roughly what will this game cost you to finish (wages + contractors + tools)?*
   * *Format:* Slider or brackets from *£0 (sweat equity)* to *£2m+*, auto-suggested from team size × duration in Scope.

#### Worked GDD Business Case Outline: *Dino-Shift*
*(Full scope: 4-person studio, 12 months, 4-player online co-op extraction game with dinosaurs on Steam, PEGI 12, £12.99)*
* **Commercial Summary:** Pay-once PC online co-op (£12.99 / $14.99), self-published, targeting Steam friend groups.
* **Target Audience & Reach:** Core PC co-op players aged 14–30; English + Simplified Chinese + German/Spanish/Portuguese (covers ~75% of Steam co-op buyers). No matchmaking density cliff because 2–4 friends host private lobbies.
* **Comparable Games Snapshot:** 12 released Steam titles (2022–2025) matching *Online Co-op + Survival/Extraction + PvE + $10–$20* (e.g., *Content Warning*, *Murky Divers*, mid-tier dino survival indies—excluding mega-outliers like *ARK* from the median).
* **Market Reality & Revenue Ranges (First 24 Months, Net to Studio after VAT, refunds, and Steam's 30% cut):**
  * *25th Percentile (Struggling):* ~400 units | ~£3,100 net
  * *50th Percentile (Typical Indie):* ~2,500 units | ~£19,500 net
  * *75th Percentile (Solid):* ~18,000 units | ~£140,000 net
  * *90th Percentile (Hit):* ~110,000 units | ~£850,000 net
* **Viability Verdict:** At an estimated £160k studio burn, a *Typical* launch loses money; *Dino-Shift* needs a **top-20% execution** (~7,000+ launch wishlists) to break even self-published, or a publisher advance covering development (which pushes the studio's recoup breakeven to ~40,000 units).
* **Go-to-Market Risks:** Streamer-bait spectacle is mandatory; Simplified Chinese localisation and clean ping-tolerant peer-to-peer netcode are non-negotiable at launch.

---

### 4. Addressable audience

Never show global device counts ("1.5 billion PC gamers") as the addressable audience; non-experts misread hardware reach as likely buyers. Show a **4-step visual funnel** alongside a plain-English **Player Card**:

1. **Ecosystem ceiling:** Active monthly users on the chosen platform (e.g., ~130m+ Steam MAU, well-known public Valve figure; ~110m+ Fortnite ecosystem MAU, public Epic figure).
2. **Language & Age slice:** Deduct players locked out by language or age rating (e.g., English-only on Steam immediately forfeits roughly half of platform spend—Simplified Chinese and English together account for ~60–65% of Steam users per Valve's public Hardware & Software Survey).
3. **Genre & Mode appetite:** Share of comparable releases over the past 3 years that cleared 1,000+ reviews (roughly ~30,000+ copies), indicating an active, hungry niche vs a saturated graveyard.
4. **Realistic Comps Ceiling:** The median and 90th-percentile player count of the 15 closest comparable games. **Label this final bar "Your Real Addressable Market".**

Display this as four shrinking horizontal bars with one sentence underneath: *"Millions own a PC, but typical successful games like yours reach between 15,000 and 120,000 players."*

---

### 5. Revenue and market estimates

Your facts on Steam and Fortnite are accurate, with two vital nuances to bake into the maths:
* **Steam Net vs Gross:** Before Steam takes its 30% cut, VAT/sales tax, regional pricing (selling in Brazil or China at ~45–55% of USD price), discounts, and refunds typically shave **35%–45% off MSRP × units** (standard indie publishing rule of thumb; GameDiscoverCo / Chris Zukowski). Multiply Steam gross estimates by **~0.55 to ~0.60** to show honest net cash to the developer (before publisher splits).
* **Fortnite UEFN 2027 Cliff:** Your prompt notes in-island transactions drop from ~74% of retail spend to ~37% on **1 February 2027**. Any project scoped at "a few months" or longer starting now will earn most of its lifetime money under the **37% rate**. Forge must calculate long-term UEFN revenue at the post-January 2027 rate, not the temporary promotional rate.

#### Two estimation methods
* **Standalone (Steam / Console / Mobile):** Filter comparable games released in the last 36 months matching genre, player mode, and price bracket. Drop unlicensed AAA outliers ($50m+ budgets). Rank the remaining comps by estimated gross revenue and display the **25th (Poor), 50th (Typical), 75th (Good), and 90th (Hit)** percentiles. (Console indies lack public sales trackers; apply a rough rule of thumb of **0.2x to 0.8x Steam revenue** unless genre-favoured on Switch like cosy/local multiplayer, and state clearly that console figures are directional estimates.)
* **Fortnite Islands (UEFN):** Pull the past 30 days of active islands in the matching tag/genre from the **Fortnite Data API**. Bucket them into the same percentiles by Minutes Played and Peak CCU. Convert engagement to rough monthly payout brackets using creator-reported rules of thumb (historically on the order of ~$2,000–$6,000 per month per ~100 average concurrent players, varying heavily by retention and new-player acquisition—explicitly flag this as a rough community benchmark, plus optional V-Bucks item upside).

#### Showing the long tail without crushing morale
Do not hide the ~$2,000–$4,000 Steam median, because thousands of unmarketed weekend prototypes drag that median down. Frame it constructively: *"Half of all Steam releases earn under £3,000 because most are hobbyist or unmarketed projects. For serious commercial indies, the **75th percentile** is the benchmark to beat."* Pair the chart with *"What top-25% games in this genre have in common"* (e.g., playable demo in Steam Next Fest, localized into 5+ languages, sub-£15 price).

---

### 6. The owner's factors

1. **Genre:** **Strong evidence** (VG Insights / Gamalytic / HowToMarketAGame). Genre heavily dictates Steam median revenue. Crafty/systems-rich genres (colony sims, deckbuilders, factory builders, horror, tactical RPGs) consistently outperform 2D puzzle-platformers, twin-stick shooters, and visual novels by **5x–10x at the median** (well-documented indie market research). *Use in Forge:* Flag oversupplied, low-median genres early with a gentle "Hard mode genre" badge, not a block.
2. **Single-player vs Couch Co-op vs Online Multiplayer:** **Strong evidence—and the owner is half-right, half-wrong.**
   * *Couch-only co-op* indeed sells poorly on Steam (few PC players share a monitor), though better on Switch.
   * *Online PvE co-op (2–6 friends)* is currently the **single hottest commercial category in indie PC gaming** (e.g., *Lethal Company*, *Phasmophobia*, *Chained Together*, *R.E.P.O.*), because one enthusiastic buyer persuades three friends to buy copies.
   * *Online matchmaking PvP* has the brutal **player-density cliff** the owner describes: winner-takes-all, dead lobbies kill launch reviews within 48 hours.
   * *Single-player* is dependable with zero concurrency risk, though lower viral upside than online co-op.
   * *Use in Forge:* Warn fiercely against *couch-only* on PC ("Add online co-op or Steam Remote Play Together") and *matchmaking PvP* on small budgets; actively encourage *friend-hosted online co-op*.
3. **Localisation:** **Strong evidence.** Simplified Chinese regularly accounts for 20%–35% of Steam units for simulation, strategy, action, and co-op games (Valve public data & publisher post-mortems). Translation into 6–8 core languages costs £2k–£10k for word-light games—easily the highest-ROI spend in publishing. *Use in Forge:* Recommend language tiers based on word count and genre.
4. **Store & Platform choice:** **Strong evidence.** PC (Steam) is open, cheap ($100 fee), and transparent. Consoles require devkits, certification, porting (£15k–£50k+ per platform via external porters), and store featuring to get noticed. Mobile is dominated by user-acquisition (UA) ad spend; organic discovery on iOS/Android is near zero. *Use in Forge:* Advise PC-first (or UEFN-first) for small teams; warn against simultaneous multi-console launches without publisher backing, and warn against F2P mobile without a UA testing budget.
5. **Publisher vs Self-publish:** **Moderate, nuanced evidence.** Publishers take 30%–50% of net revenue *after* recouping 100% of advances and marketing (standard contract terms). If a game doesn't need dev funding or console ports, self-publishing keeps far more cash on modest hits. *Use in Forge:* Show both columns in the revenue table—"Self-published Net" vs "Publisher Recoup Model"—so creators see the trade-off.
6. **Marketing budget:** **Weak correlation for small indies; strong for AA/mobile.** Under £25k, paid ads rarely pay back on Steam; product-market fit, streamers, demos, and festivals drive 80%+ of wishlists (rule of thumb from indie marketing surveys). On mobile, marketing budget *is* the entire business model. *Use in Forge:* Stop low-budget PC creators worrying about ad spend; warn mobile creators they cannot succeed on £0.
7. **Theme & IP trends (dinosaurs, vampires):** **Moderate evidence, high timing trap.** Appealing hooks lift store click-through rates, and micro-trends (*Vampire Survivors* clones, dinosaur parks) spike periodically. However, if a game takes two years to build, chasing today's trend lands you in a flooded market at launch. *Use in Forge:* Show *current supply growth* alongside demand ("Releases with this theme rose 140% last year—crowded") rather than promising easy trend money.

---

### 7. Data sources

* **What Gameopedia is good for:** It is your **Rosetta Stone**. Its 22,000+ structured attributes map directly onto Forge's gameplay, theme, mood, complexity, and session-length questions, letting you translate a user's GDD choices into an exact list of released commercial games.
* **What Gameopedia is NOT good for:** Sales, wishlists, player concurrency, discounts, or UGC islands.
* **What the owner must ask for internally regarding Gameopedia:**
  1. **External store IDs:** Crucial—does the feed include **Steam AppIDs**, iOS/Android bundle IDs, and IGDB/PlayStation/Xbox IDs so you can join Gameopedia records to sales APIs?
  2. **Fields:** Sub-genres, mechanics, themes, art styles, player modes (specifically distinguishing local vs online co-op vs PvP), MSRP, release date, developer/publisher.
  3. **Contractual terms:** Does the licence permit *derived aggregate benchmarking* inside a customer-facing web tool (not exposing raw Gameopedia taxonomies, just using them server-side to pick comps)?
* **Cheap/public sources to fill the gaps:**
  * **Gamalytic API (~$25–$75/month):** Join via Steam AppID for estimated copies sold, gross revenue, review counts, and historical cohorts. Best bang-for-buck in the business.
  * **Steam Web API (Free):** Live review counts, current CCU, supported languages, regional prices.
  * **Epic Fortnite Data API (Free/Public):** Per-island plays, peak CCU, minutes played, and retention signals for UEFN comps.
  * **Mobile caveat:** Sensor Tower and AppMagic enterprise APIs cost tens of thousands per year (industry standard pricing). Do not license them on day one; curate static quarterly benchmark tables by mobile genre from free Sensor Tower *State of Gaming* reports until mobile user volume justifies paid APIs.

---

### 8. Project scope

* **Sketch (Jam / Learning):** Skip the business case completely. Keep only Platform, Player Mode, and Age Rating if targeting a public UGC portal.
* **Standard (Portfolio / Prototype / Small release):** Ask the 5 early questions + Price Point only. Output a **1-paragraph Market Sanity Check** in the GDD: 5 comparable titles to study, typical genre price, and one primary commercial risk (e.g., *"Online PvP requires high launch player counts; add bots for portfolio playability"*).
* **Full (Commercial indie / Pitch):** Full early + end questions. Output the complete **2-page Business Case**: Audience funnel, 10–20 matched comps, 4-tier net revenue table vs team burn, localisation checklist, and self-publish vs publisher comparison.
* **Production (Studio / Funded / Brand):** Everything in Full, plus editable assumptions (custom Steam/Epic/console split, post-launch DLC tail, UEFN post-2027 rate toggle, publisher royalty share, and localisation cost vs uplift table) formatted ready to paste into an investment deck.

---

### 9. Pre-filling from "Describe your game"

An LLM parsing *"A cosy 2-player split-screen dinosaur café game for Switch and Steam"* can reliably pre-fill (tagged *"From your description"*):
* **Ecosystem/Platform** (PC, Console)
* **Player Mode** (Couch only—triggering Forge's gentle suggestion to consider online co-op)
* **Theme/Hook** (Dinosaurs, Cosy/Café)
* **Genre & Mood** (Management/Sim, Relaxing)
* **Best-guess Age Rating & Monetisation** (PEGI 3/7, Pay once)

It **must still ask** (never silently assume): **Price point, Publishing route, Marketing budget, Localisation languages, and Team cost**. Users rarely state financial constraints in creative pitches, and guessing them undermines trust in the GDD's numbers.

---

### 10. Critique and biggest risk

* **What the owner got right:** Moving commercial constraints (age, monetisation, platform) *ahead* of gameplay and art is spot on—bolt-on monetisation ruins games. Showing the brutality of the market alongside upside is genuinely valuable and rare.
* **What the owner got wrong (and what to cut):**
  1. Conflating *couch co-op* with *all co-op* misses the biggest indie success story of the decade (online friend-group PvE).
  2. Expecting **marketing budget** and **trending themes** (vampires/dinosaurs) to act as clean multipliers on revenue. Cut any attempt to calculate "£10k marketing = +X% sales"—that is pure fiction on PC/console. Treat marketing budget purely as a sanity check (especially to flag underfunded mobile F2P).
* **Biggest risk of my approach:** **False precision and outlier distortion.** If a user tags *Action + Vampires + Bullet Heaven* and the comp pool includes *Vampire Survivors* ($50m+ freak hit) alongside six dead clones, naive averages lie wildly, and users either lose trust or make reckless financial bets (creating reputational—and if phrased carelessly, legal—risk). Mitigate this by **using percentiles (never means)**, showing the named comparable games so users can untick obvious mismatches, and labeling every table *"Historical benchmarks of similar games, not a financial forecast."*
* **How to test it cheaply:** Before integrating Gameopedia or writing backend pipelines, take **10 real user GDDs** across Steam and UEFN. Have an analyst spend 30 minutes per GDD manually pulling comps from Gamalytic ($25 tier) and Fortnite.gg into the proposed 2-page template. Watch the 10 creators read it on a call. See if they change their scope, pricing, or player mode—or if they misunderstand the percentiles. Build only what survives those 10 conversations.