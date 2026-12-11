# Part 3 — Trackers and AI planners: loggers turn coach, planners must explain

*Part 3 of five: strength-training trackers and AI / algorithmic workout planners on the App Store and Google Play, as of 11 December 2026. The store data is in Part 1, pricing and growth in Part 2, program and coaching apps in Part 4, companies and technology in Part 5.*

## Summary of this part

**Hevy and Gravl are the two apps a new gym workout app has to measure itself against.** Hevy is a free, ad-free logger that charges US$2.99 a month, ships every six days and is the app that reviewers of other trackers most often say they left for; Gravl is an Australian rule-based planner that shows the reason for every load and is the fastest riser on the charts (notes 14, 18, 19). The incumbents still hold search and revenue: Strong ranks first for seven tracker keywords on the US App Store and Fitbod's chief executive states about US$38 million of annual recurring revenue, yet recent written reviews of both run well below their store ratings (by about 0.6 to 1.5 stars, depending on the app and the store), where Hevy's stay within about a tenth of a star ([Fitbod CEO, December 2025](https://www.buzzsprout.com/2432582/episodes/18398750-how-fitbod-uses-ai-to-hyperpersonalize-strength-workouts)). During 2026 the two segments merged: nine of the sixteen leading trackers now generate plans, and the best-reviewed planners describe transparent rules while chat-based "AI coaches" draw complaints (notes 19, 24). Set logging is a commodity of about thirteen universal features, so apps separate on free-tier design, automatic progression, watch support, data portability and distribution. Reviews punish money and broken habits, not missing features: pricing or paywall appears in 57% of one-star tracker reviews, and price, paywall or billing in 68% of one- and two-star planner reviews against 7% for workout quality (notes 14, 15). The open position is a fast logger with free, explainable, user-editable progression, a watch app beyond Apple's, and a first charge that feels fair.

## Key numbers

| Number | What it is | Label | Source |
|---|---|---|---|
| 1,492 trackers, 628,207 US ratings | iOS tracker universe; Strong, Hevy and Liftoff hold 51.6% (the reconciled registry counts 1,468 trackers) | store-reported, classification inferred | notes 18, 25 |
| About 570 planners, median 2 US ratings | iOS planner universe; 83% released in 2025–2026; Fitbod holds 48% of the ratings | store-reported, classification inferred | note 19 |
| US$2.99 / $23.99 / $74.99 | Hevy month / year / lifetime: the price floor | store-reported | note 18 |
| 34 and 47 of 67 keywords | US App Store top-ten search positions of Strong and Fitbod | store-reported | notes 18, 19 |
| US$38M | Fitbod annual recurring revenue, December 2025 | company-stated | note 19 |
| #12; US$440K in a month | Gravl's US Google Play grossing rank; its revenue from 70,000 subscribers in November 2025 | store-reported; founder-stated | note 19 |
| 0, 2, 1 and 7 of 30 | Apps confirmed to log tempo, per-side loads or Garmin sets, or to have a Wear OS app | researchers' count (floor) | note 24 |
| 10 of 16; 10 of 30 | Trackers that gate charts; apps with no usable free tier | researchers' count | note 24 |
| 4.88 / 4.76; 3.85 / 3.69; 3.73 / 2.97; 4.01 / 4.04 | 12-month written-review averages, App Store / Google Play: Hevy; Strong; Fitbod; Gravl | computed from reviews | notes 14, 15 |
| 84 in, 15 out; 25 | Reviewers naming Hevy as destination or origin; reviewers who moved from Fitbod to Gravl | hand-coded mentions | notes 14, 15 |

## How to read this part

A *tracker* is a logging-first lifting app; a *planner* generates the plan and sets the loads. All store data is one day's snapshot. App Store rating counts are for the US storefront; Google Play installs and ratings are worldwide and lifetime, so the two are never like for like. Prices are US dollars on the US App Store unless marked A$ (Australia). Figures are labelled store-reported, company-stated, third-party estimate (named) or inference; segments and "momentum" are inference. A "written-review average" is the mean rating of recent reviews with text; it runs at or below the store rating for every app, so compare apps with each other. RIR is reps in reserve, RPE rate of perceived exertion, 1RM one-rep max, a deload a planned easy week, and MCP a connector that lets assistants such as ChatGPT or Claude read an app's data. Reddit could not be read; the few community remarks come from Hacker News, Lemmy and vendor-republished comments (note 06).

## Three trackers and one planner hold half of each segment

Both segments are long tails under a few leaders. Strong, Hevy and Liftoff hold **51.6% of the US ratings of all iOS trackers**, and only 41 trackers have 1,000 ratings or more; on Google Play the top five trackers hold 57.5% of 79.3 million installs (note 18). Fitbod alone holds **48% of the US ratings of iOS planners** (note 19). Supply is exploding without demand: 1,004 of the 1,492 iOS trackers were first released in 2026, and of those released since 2025 only Symmetry, MacroFactor Workouts, Befit and Liftly have passed 1,000 US ratings.

On the US Health & Fitness charts (iOS feeds list 100 positions) Hevy is #25 free and #34 grossing on iOS and #46 and #20 on Google Play; Strong has no free-chart position and is #55 grossing on iOS. Fitbod (#24 grossing on iOS, #11 on Play) and Gravl (#52 and #12) are the only planners in a US top-25 grossing list. In Australia Hevy is #9 free and #18 grossing on iOS, Fitbod #24 grossing on iOS and Gravl #13 grossing on Play (notes 18, 19). Search belongs to the old guard on iOS; on Google Play Hevy leads and BodBot is first for all three "ai" coaching terms.

![Search visibility leaders on each store](../figures/03_keyword_visibility_leaders.png)

*Figure 1. Keywords (of 67) for which each app ranks in the US top ten. App Store order comes from the iTunes Search API, an approximation; Google Play returns at most 30 results per query.*

Two questions place every tracker: who decides what you lift, and whether the product is a private utility or a social game (the researchers' reading, note 18). During 2026 Hevy, Boostcamp, Liftoff and Setgraph moved down this map by adding generated plans, and Boostcamp and StrengthLog moved right by adding friends; Strong, RepCount and FitNotes did not move.

| | Solo utility | Social or gamified |
|---|---|---|
| You bring the plan | Strong, RepCount, FitNotes, Setgraph | Hevy (free tier), Lyfta |
| You pick a program; the app progresses it | StrongLifts 5x5, Liftosaur | Boostcamp, StrengthLog |
| The app writes the plan and sets loads | Alpha Progression, MacroFactor Workouts, JEFIT Elite, Hevy Trainer | Liftoff, Symmetry |

## Fourteen trackers: Hevy sets the floor and each rival owns one idea

Price splits the trackers in two. Hevy, Strong and RepCount sell at US$3–5 a month and $24–30 a year; the median of the 13 paid apps profiled here is about $12 and $59.99 (note 18), while the wider pricing matrix behind Figure 2 gives $9.99 and $49 (note 04; Part 2 covers pricing and paywall economics). Australian App Store prices run about 1.5 times the US numeral. Release pace separates the leaders: JEFIT and Liftoff ship every 4.8 days and Hevy every 5.9, against 21.2 for Strong, 22.8 for StrongLifts and 25.5 for Setgraph (inference from the last 25 iOS versions).

![US price points by segment](../figures/09_price_points_by_segment.png)

*Figure 2. US list prices from the pricing matrix (note 04), one dot per app, log scale. The chart's planner median is $15.49 / $79.99; note 04 reports $18.99 / $89.99 for its 13 planners. The chart counts Alpha Progression and MacroFactor Workouts as planners.*

Scale and prices are store-reported (note 18); review averages are from note 14. Liftoff's and Lyfta's plan lengths are inferred from unlabelled store items.

| App | iOS US ratings (average) | Google Play installs (average) | US$ month / year / lifetime | A$ month / year | Free tier | Watch apps | Written reviews, 12 months: App Store / Play |
|---|---|---|---|---|---|---|---|
| Strong | 108,575 (4.86) | 4.38M (4.28) | 4.99 / 29.99 / 99.99 | 7.49 / 44.99 | 3 routines | Apple, Wear OS | 3.85 / 3.69 |
| Hevy | 108,325 (4.92) | 9.12M (4.88) | 2.99 / 23.99 / 74.99 | 4.99 / 38.99 | 4 routines, 7 custom exercises | Apple, Wear OS | 4.88* / 4.76 |
| JEFIT | 47,554 (4.76) | 9.89M (4.50) | 12.99 / 69.99 / – | 19.49 / 99.99 | 2 plans, 14 days of statistics | Apple, Wear OS | 3.55 / 3.97 |
| Liftoff | 107,075 (4.83) | 2.25M (4.75) | 12.99 / 79.99 / – | 19.99 / 119.99 | tracking and ranks | Apple | 3.86* / 4.41 |
| Lyfta | 7,749 (4.81) | 5.27M (4.73) | 9.99–12.99 / 49.99–59.99 / 149 | not determinable | unlimited routines | Apple, Wear OS | 3.92 / 4.25 |
| RepCount | 13,690 (4.85) | 592K (4.84) | 4.99 / 29.99 / – | 6.99 / 39.99 | unlimited logging | none | 4.81 / 4.33 |
| Setgraph | 6,285 (4.72) | 93K (3.97) | 9.99 / 59.99 / 199.99 | 9.99 / 59.99 | limited | Apple | 3.84 / 3.16 |
| Boostcamp | 11,372 (4.85) | 726K (4.76) | 14.99 / 59.99 / – | 22.99 / 99.99 | programs and tracker | Apple | 3.30 / 3.70 |
| StrongLifts 5x5 | 77,003 (4.85) | 2.38M (4.17) | 11.99 / 59.99 / five years 199.99 | 17.99 / 89.99 | none | Apple | 2.22 / 1.47 |
| FitNotes | no iOS app | 4.23M (4.81) | free | free | everything | none | – / 4.81 |
| Symmetry | 7,436 (4.80) | 3.04M (4.79) | 14.99 / 49.99–59.99 / – | 22.99 / 59.99–79.99 | 4 routines | none | 4.25 / 4.63 |
| Alpha Progression | 2,367 (4.92) | 2.10M (4.80) | 12.99 / 79.99 / – | 19.99 / 119.99 | logging, videos, export | none | 4.67 / 4.74 |
| StrengthLog | 3,829 (4.85) | 450K (4.65) | 16.90 / 109.00 / – | 24.90 / 159.00 | 5 programs | Apple, Wear OS | 4.52 / 4.29 |
| MacroFactor Workouts | 5,181 (4.84) | 134K (4.75) | 11.99 / 71.99 / – | 19.99 / 99.99 | none | none | 4.10 / 4.16 |

\* The App Store feed does not reach back 12 months (Hevy from 21 November 2026, Liftoff from May 2026).

In the profiles, revenue figures are Adapty's estimates of store purchases (September–October 2026), order of magnitude only. Feature dates are first appearances in App Store release notes; note 24 dates Liftoff's watch app and plans and StrengthLog's MCP one to five weeks later. Review shares are of four- and five-star reviews ("praise") or one- and two-star reviews ("low-star"). Sources: notes 14 and 18 and the pages linked.

### Strong: owns search, ships slowly

*Position.* "Think less. Lift more": a fast notebook for lifters who bring their own routine; no plans, AI or social layer ([Strong](https://www.strong.app/)). Strong Fitness PTE. Ltd., Singapore, since 2011; staff and funding not found. *Price.* The free tier stops at three routines; charts are paid. *Scale.* "over 5 million users" (company-stated; other pages say 1.2 and 3 million); about US$100K a month (Adapty). *Edge.* First for seven US tracker keywords, among them "workout tracker" and "gym log". *Momentum.* Flat: three releases in 90 days, though a lock-screen rest timer (12 August 2026, after note 06 recorded its absence) and a Wear OS app arrived. *Users.* Praise uncluttered logging (46%); fault Apple Watch sync (16% of App Store reviews), post-update bugs and the routine cap. *Lesson.* Slow shipping ceded the recommendation slot; beat Strong on guidance and Android quality, not head keywords.

### Hevy: the reference competitor

*Position.* A free logger with a follow graph; "the Strava of weightlifting", says its chief executive (note 10). Hevy Studios S.L., Spain, 2019, bootstrapped; 28 people on its [About page](https://www.hevyapp.com/about/), not the ten of note 05. *Price.* The segment's floor: "Our prices stay the same" ([October 2026 update](https://www.hevyapp.com/community-updates/october-26/)). *Scale.* "More than 18 million athletes" (company-stated); US$0.5–1M a month ([Adapty](https://adapty.io/paywall-library/hevy/)). *Edge.* Every platform including Wear OS and web; a public API; ChatGPT and Claude connectors that work with free accounts ([Hevy MCP](https://www.hevyapp.com/hevy-mcp/)). *Momentum.* Up: Trainer, a rule-based program generator that "uses no AI", launched on 18 February 2026; gym leaderboards on 28 October. *Users.* Only 2.1% of reviews are low-star; praise for easy logging (39%), graphs (31%) and the free tier (29%); complaints about a Discovery feed that cannot be switched off and watch disconnects. *Lesson.* A slightly nicer Hevy cannot win; the openings are users who reject social features or want their own progression rules automated.

### JEFIT: the first mover rebuilding around adaptive plans

*Position.* Promises "the deepest training analysis of any app" and now "a smart, AI-guided routine" ([JEFIT](https://www.jefit.com/)). Jefit Inc., United States, 2010, bootstrapped; 17–22 staff (third-party, note 05). *Price.* The tightest free caps in the set ([Elite](https://www.jefit.com/elite)). *Scale.* "13M+ members" (company-stated); about US$100K a month (Adapty). *Edge.* 1,400 exercises, a web client, a public routine library (33,143 sitemap URLs, note 10). *Momentum.* Rebuilding: the Adaptive Plan, a redesign (September 2026), Claude and ChatGPT connectors (November–December); absent from iOS charts. *Users.* "Updates or redesign" is in 59% of low-star App Store reviews, then upsell pop-ups and AI prompts; one writes of "13 years of workout history locked into this app". *Lesson.* Retroactive paywalls and feature sprawl turn a first mover into the app people say they left.

### Liftoff: ranks and short video

*Position.* "Get stronger with gym ranks": every set earns a 1–1000 rating on a nine-rank ladder, with leaderboards, streaks and quests ([Liftoff](https://liftoffrank.com/)). Liftoff Labs Inc., Montreal, 2023; 17 staff ([Simplify](https://simplify.jobs/c/Liftoffrank), third-party); founders and funding not found. *Price.* Unpublished; tracking and ranks are free. *Scale.* "over 4 million lifters" (company-stated); about US$600K a month ([Adapty](https://adapty.io/paywall-library/liftoff/)). *Edge.* The rank as the reason to log; TikTok and Reels distribution; first for "gym" in US App Store search. *Momentum.* Up: an Apple Watch app (8 September 2026) and a plan builder (27 November). *Users.* Praise ranks and streaks (21%); low-star App Store reviews centre on price (58%) and billing (38%), above all a seven-day trial that converts to $79.99 a year. *Lesson.* A rank answers "am I any good?" better than a chart and is cheap to build, but about ten apps now have one.

### Lyfta: the uncapped free tier, Android first

*Position.* Lets users "create unlimited routines for free, with no ads", with 5,000+ exercise videos ([Lyfta](https://www.lyfta.app/)). Lindberg Development AS, Norway, 2021; funding not stated. *Price.* Unpublished; the table combines unlabelled store items with a competitor's compilation. *Scale.* "8M+ users" (company-stated); about US$500K a month (Adapty). *Edge.* No routine cap, 37 languages, web and Wear OS; 17 top-ten keywords on Google Play against 3 on iOS. *Momentum.* Up in charts (Play top-ten free in Australia and Canada); its Play review average slid from about 4.45 to 4.0–4.2 during 2026. *Users.* Praise the free core; since mid-2026 low-star reviews describe a questionnaire, an account and a trial before first use (54%). *Lesson.* Free-tier generosity is positioning that capped rivals cannot copy; opaque prices are its cost.

### RepCount: free logging, paid insight

*Position.* Free "with no ads and no limit on workouts, routines or exercises" ([pricing](https://www.repcountapp.com/pricing)). Siper Apps AB, Sweden, since 2013; a small team. *Price.* Premium is analytical: charts, records, supersets, CSV export. *Scale.* "2M+ lifters" (company-stated); no revenue estimate found. *Edge.* Nothing capped; top-ten on 13 logging keywords in each store. *Momentum.* Steady polish; still no watch app. *Users.* Under 1% one-star ratings; the recurring complaint is charts behind $29.99 a year (49% of low-star reviews). *Lesson.* Free logging with paid insight sustains a small company for 13 years and earns near-perfect ratings, not chart positions.

### Setgraph: speed without distribution

*Position.* "Fastest Workout Tracker & Gym Log App", organised by exercise lists ([Setgraph](https://setgraph.app/)). Setgraph LLC, United States, 2017; founder not found. *Price.* Twice Strong's; a competitor's table lists half these prices. *Scale.* "67,000+ Lifters" (company-stated); revenue estimates conflict, from under US$10K to $30K a month (note 11). *Edge.* Swipe to repeat a set. *Momentum.* Flat; Android trails with 18.9% one-star ratings. *Users.* Praise quick logging (42%); 51% of low-star reviews object to paying to log at all. *Lesson.* Every tracker claims speed; without a channel it yields 67,000 users in nine years.

### Boostcamp: free coach programs as moat and channel

*Position.* "The free workout app lifters actually use": 14,000+ free programs (11,000+ in its store text), 130+ from named coaches ([Pro page](https://www.boostcamp.app/pro)). BPM Health Co., Brooklyn, 2020; pre-seed funding in 2021 (note 05). *Price.* Pro adds Auto Progression and analytics. *Scale.* "1.5M+ lifters" (company-stated). *Edge.* The library and its coaches. *Momentum.* Up in product: AI program creation (March 2026), a community feed (July), Auto Progression (October) and an Apple Watch app (2 December), which notes 07 and 11 say does not exist. *Users.* Praise free coach programs (37%); 46% of low-star reviews say free features moved to Pro. *Lesson.* Coach content converts spreadsheet users; charging to edit a free program loses them.

### StrongLifts 5x5: what a retroactive paywall costs

*Position.* "Take The Guesswork Out of Lifting": one barbell program with automatic progression and deloads ([StrongLifts](https://stronglifts.com/app/)). Stronglifts Limited; app since 2011. *Price.* It "requires a subscription to use"; a five-year plan replaced lifetime. *Scale.* "5m+ app downloads" (company-stated); US$50K a month (Adapty) against under $10K (AppGoblin). *Edge.* One-tap logging; the clearest beginner promise. *Momentum.* Falling: 22 of 25 releases are fixes. *Users.* Reviewers date the subscription-only switch to August 2025 on Android and January 2026 on iOS; 92% of low-star reviews concern the paywall, chiefly one-time purchases that reviewers say are no longer honoured: "I feel like historical data is being held hostage." (Google Play, 1 December 2026, one star). *Lesson.* Taking away what people bought is unrecoverable in reviews; the all-time 4.85 on iOS hides it.

### FitNotes: the free, private logger that iPhone lacks

*Position.* "Free to use and no ads - ever!": an Android notebook with no account and its data in a file ([FitNotes](https://www.fitnotesapp.com/)). An individual developer in the United Kingdom, since 2013; no plans for iOS ([FAQ](https://www.fitnotesapp.com/faq/)). *Price.* Free; an optional $6.99 supporter app. *Scale.* First on Google Play for "gym log", "workout log", "gym diary" and "workout journal". *Edge.* Privacy, offline use, CSV export. *Momentum.* Flat but durable: last updated on 24 October 2025. *Users.* Recent reviews average exactly its store rating; praise for simple, fast logging (56%). *Lesson.* Trust earns recommendations that advertising cannot buy. iPhone has no equivalent: Iron, unmaintained since 2022, still ranks third for "gym tracker" in the US.

### Symmetry: the Liftoff formula in Spanish

*Position.* A free generated routine, nine ranks and a feed, Spanish-speaking first ([comparison page](https://symmetry.club/en/comparisons/symmetry-vs-hevy)). Symmetry Club LLC, Delaware; three founders from Spain; launched June 2025. *Price.* Pro sets weights for every set. *Scale.* 405,420 Play ratings on 3.04M installs; "3.5 million downloads" and "50,000 paying subscribers" in 16 months (company-stated, [article](https://symmetry.club/en/articles/rc-app-week-ny)). *Edge.* The founders' YouTube audiences and "more than 60 content creators" on TikTok; imports from Hevy, Strong and Liftoff. *Momentum.* Steep; no watch app yet. *Users.* 47% of its Play reviews are five stars with three words or fewer; December 2026 App Store reviews average 2.83 (n=12) over a trial screen with no exit. *Lesson.* The beginner end is won on short video and status; a non-English home market can be the wedge.

### Alpha Progression: sell the thinking, keep the notebook free

*Position.* Pro "recommends weight and reps for every set", for hypertrophy-minded gym-goers ([Alpha Progression](https://alphaprogression.com/en)). Alpha Progression GmbH, Germany, 2019; bootstrapped. *Price.* Logging, 795 exercise videos and CSV export are free without an account; refunds on request. *Scale.* "5M+" downloads (company-stated); about US$65K a month on iOS (ScreensDesign snippet, note 11). *Edge.* The highest iOS rating in the set; RIR, deloads and several gym profiles. *Momentum.* Steady; 2026 went into localisation, from two languages to 13. *Users.* Praise progression advice (29%) and equipment-aware plans (27%); the few low-star reviews concern subscription-only pricing and trial billing (69%). *Lesson.* The clearest paid value in the segment earns the best ratings at four times Hevy's price.

### StrengthLog: generous, content-led, careful with social

*Position.* "The world's most generous workout tracker": unlimited logging, 200+ programs, free watch apps ([StrengthLog](https://www.strengthlog.com/app/)). Styrkelabbet AB, Sweden; seven people. *Price.* The dearest logger with the freest free tier. *Scale.* "100,000+ monthly users" (company-stated); its content site draws about 290K organic visits a month (Semrush, note 10). *Edge.* Friends capped at 25 with no public profiles ("We're not building an influencer platform"); MCP access read-only by default (19 October 2026), calendar writing opt-in (24 November). *Momentum.* Up in product; no chart presence. *Users.* Praise the free version (33%); the version 9 redesign pulled September 2026 down to 3.46 and 3.62. *Lesson.* Add social and AI as opt-in layers; a redesign costs months of ratings.

### MacroFactor Workouts: no free tier, borrowed trust

*Position.* "Workout tracker that auto-adjusts to maximize gains", with "rule-based logic, not generative AI" ([MacroFactor](https://macrofactor.com/workouts/)). Stronger By Science Technologies, United States; launched 12 January 2026; no outside funding (note 11). *Price.* Its nutrition-app subscribers have free access until 12 January 2027 ([price page](https://macrofactor.com/workouts/price/)). *Scale.* "200k+ downloads" (company-stated); about US$200K a month (Adapty). *Edge.* Equipment-aware generation across gym profiles; per-side logging; a privacy stance. No watch app and no import of past workouts. *Momentum.* Up, with 24 releases; the test comes when free access ends. *Users.* Launch-month reviews averaged about 4.3, then 3.3–3.9 on the App Store; half of low-star reviews call the interface over-engineered: "I paid for a tool and got a maze." (App Store, 31 January 2026, one star). *Lesson.* Only a brand with a paying audience can launch without a free tier; transparency and equipment-aware planning are transferable.

The second tier shows tactics, not threats (note 18): BG.Studio's ad-funded tracker (11.17M installs) and Brazil's Gym WP (10.16M) lead Android volume, Stronger and Logr follow Liftoff's recipe, and Liftosaur, open source at $4.99 a month, gives scripted progression away. A feature lead lasts about a quarter: Liftoff added a watch app and plans within three months.

![Platform skew: Google Play ratings against App Store ratings](../figures/10_platform_skew_scatter.png)

*Figure 3. Trackers lean to Google Play; Fitbod and FitnessAI lean to iOS. iOS-first brands score lower on Play: Strong 4.28 against 4.86, StrongLifts 4.17 against 4.85, Setgraph 3.97 against 4.72 (store-reported).*

## Fifteen planners: rule engines that explain themselves out-rate "AI"

"AI" covers four engines (note 19): declared rules or expert systems; learned or undisclosed models; language-model chat that edits the plan (GymStreak, Fitbod's Coach Beta); and language-model advisers that cannot change it (BodBot, Freeletics). The best-reviewed products describe rules; the chat coaches draw the complaints. Feedback depth tracks price: mass generators adjust from logged sets or a three-level effort rating and cost US$9.99–19.99 a month; coach-brand program engines add RIR or RPE, readiness check-ins and planned deloads and cost $20.99–34.99; Dr. Muscle asks $49.99.

| App | Engine and feedback, as the company describes it | US$ month / year (A$ month); free access | iOS US ratings (average); Play installs | US grossing rank, iOS / Play | Written reviews, 12 months: App Store / Play |
|---|---|---|---|---|---|
| Fitbod | Learned model; logged sets and edits; recovery map | 15.99 / 95.99 (24.99); none | 292,250 (4.81); 4.97M | #24 / #11 | 3.73* / 2.97 |
| FitnessAI | Learned model; logged sets | 19.99 / 89.99 (29.99); none | 56,041 (4.70); 99K | – / – | 2.69 / 3.56 |
| SmartGym | Rules plus Apple language models; effort rating | 9.99 / 59.99 (14.99); 2 routines | 35,290 (4.70); not on Play | – | 4.14 / – |
| Zing AI | "Proprietary AI"; daily check-ins; chat | 18.99 / 59.99 inferred (29.99); not found | 30,782 (4.77); 620K | – / – | 4.04 / 3.69 |
| Freeletics | "Human-augmented AI"; intensity rating | prepaid terms 34.99–79.99; 34 bodyweight workouts | 22,302 (4.64); 38.9M | – / – | 3.52 / 2.96 |
| GymStreak | Language-model coach edits the plan | unlabelled 9.99–100.99; plan preview only | 15,903 (4.70); 594K | – / – | 2.95 / 1.63 |
| Gravl | Declared rules; Easy / Ideal / Hard rating; readiness | 14.99 / 79.99 (22.99); 3 workouts | 6,928 (4.90); 1.52M | #52 / #12 | 4.01 / 4.04 |
| Planfit | Undisclosed AI on gym-equipment data | 11.99–14.99 / 79.99–89.99; free plan and log | 8,656 (4.76); 1.43M | – / #167 | 3.31 / 3.36 |
| BodBot | Undisclosed algorithm; assessments; adviser chat | 19.99 / 59.99 (24.99); free tier | 2,913 (4.76); 12.5M | – / – | 4.18 (n=11) / 4.28* |
| Dr. Muscle | Rules: periodisation, RIR, automatic deloads | 49.99 / 399.99 (79.99); 14-day trial | 380 (4.49); 100K | – / – | none / 2.50 (n=12) |
| JuggernautAI | Expert system; readiness and RPE | 34.99 / 349.99 on the web (50.99); two-week trial | 5,653 (4.85); 104K | – / #141 | 3.48 / 3.12 |
| Evolve | Expert system; readiness | 20.99 / 219.99, web 14.99 / 131.99; none | 438 (4.53); 14K | – / – | 19 of 45 US reviews low-star |
| MyFitCoach | Rules; RIR; weekly recovery questions; four weeks plus a deload | 9.99 / 59.99 (16.99–19.99); none | 6,909 (4.62); 936K | – / #184 | 3.22 / 3.33 |
| RP Hypertrophy | Feedback rules: pump, soreness, workload | 34.99 / 299.99 (59.99); none | 358 (4.41); 45K | – / #160 | 42 of latest 50 US reviews four or five stars |
| Arise | Undisclosed; quests and experience points | "Arise Pro" 4.99–59.99; none | 20,996 (4.76); 2.29M | – / #51 | 2.91* / 4.10* |

\* The feed does not reach back 12 months; Arise's Play feed spans 33 days and shows heavy prompting. Sources: notes 15 and 19. Australian prices are 1.5–1.7 times the US numeral (exchange rate not checked); UK App Store prices are £14.99 / £99.99 for Fitbod and £14.99 / £69.99 for Gravl. The reconciled registry (note 25) classes Freeletics as programs and coaching and Arise as a mass-market gym variant; both are profiled here because note 19 treats them as planners.

### Fitbod: most revenue, falling goodwill

*Position.* A daily generated session built from equipment, goal, history and muscle recovery ([listing](https://apps.apple.com/us/app/id1041517543)). Fitbod Inc., San Francisco, 2015; about 50 staff; US$4.66–5.3M raised; cash-flow positive (notes 05, 11). By its chief executive's account, a language-model-based system trained on about 100 million workouts picks the next workout and a neural network sets loads. *Price.* Three price generations coexist ($9.99, $12.99, $15.99). The old offer was three free workouts; reviewers now report "a 7 day trial, but you can't even open the app unless you give credit card info" (30 November 2026). *Scale.* About US$1M a month in App Store purchases (Adapty). *Edge.* The strongest search footprint in the category. *Momentum.* Split: 25 releases since May 2026 all read "Bug fixes and improvements"; of 22 reviews that mention the "Coach Beta" chat seen since 28 June, about 11 are critical and 6 favourable (the researcher's reading). *Users.* Praise a plan ready on arrival; pricing is in 61% of low-star App Store reviews and 76% on Play, then workouts that ignore stated equipment and Android lag. *Lesson.* Protect the core loop, make AI optional and say what each release changes.

### FitnessAI: a harvested funnel

*Position.* A set-by-set algorithm that tells beginners what to lift ([FitnessAI](https://www.fitnessai.com/)). Founded 2019; its founder says he sold it at about four times EBITDA with around US$4M of annual recurring revenue, buyer unnamed ([Latka](https://getlatka.com/blog/superwall-revenue-ceo)). *Price.* A hard paywall with a $3.99 weekly plan. *Scale.* Large on iOS only; no chart position. *Edge.* First for "ai fitness coach" in US App Store search. *Momentum.* Maintained, not developed. *Users.* 48% of low-star App Store reviews concern billing or cancellation; of its rating prompt one writes "It asks every time after I log a workout." (App Store, 23 October 2026, one star). *Lesson.* Hard paywalls lift revenue; cancellation friction and rating nags then fill the reviews.

### SmartGym: Apple-native, cheapest paid tier

*Position.* A workout manager for iPhone, iPad, Mac and Apple Watch whose Smart Trainer adjusts after each session and "rewrites the entire program" at transition points ([features](https://smartgymapp.com/features)). SmartGym Services LLC; team and funding not found. *Price.* The lowest in the set, with a family plan ([pricing](https://smartgymapp.com/pricing)). *Scale.* Adapty's US$100K-a-month band. *Edge.* Apple Watch App of the Year 2023; version 8 (16 September 2026) creates a workout from a description, on the watch too. *Momentum.* Up. *Users.* 24% of reviews mention the watch (70 with praise, 83 with a problem); version 8.1.2 averaged 2.93: "All workout data prior to February 2026 disappeared." (App Store, 8 December 2026, two stars). *Lesson.* Speed on platform features wins Apple's featuring; data loss undoes it.

### Zing AI: from consumer funnel to gym channel

*Position.* A beginner's "AI coach" with chat, daily check-ins, camera form tracking and a body scan ([listing](https://apps.apple.com/us/app/id1552207792)). Zing Coach Inc., backed by Palta; US$10M Series A in June 2024 (note 05). *Price.* Layered: the plan, then a $19.99 body-scan report. *Scale.* "850,000+ paying users" (company-stated, [partner page](https://partner.zing.coach/)). *Edge.* Gyms as a channel: New York Sports Club's "MYCO" coach runs on Zing ([Health & Fitness Association, 13 April 2026](https://www.healthandfitness.org/zing-coach-and-new-york-sports-club-partner-to-shape-the-future-of-health-club-member-experience/)). *Momentum.* Investment has moved to partners. *Users.* 35% of low-star reviews carry a trial or billing dispute; others say the plan ignores stated injuries. *Lesson.* Gym operators will brand their own AI coach; do not advertise camera features that reviewers find only in onboarding.

### Freeletics: a brand on prepaid terms

*Position.* Europe's bodyweight brand, now with gym "Training Journeys" run by an "AI Coach" ([listing](https://apps.apple.com/us/app/id654810212)). Freeletics GmbH, Munich, 2013; rounds of US$45M and $25M in 2018 and 2020 (note 05). *Price.* Multi-month prepaid terms; no trial. *Scale.* German grossing #19 on iOS and #13 on Play. *Edge.* Brand and community. *Momentum.* Flat. *Users.* Play reviews average 2.53 over 90 days; reviewers report silent annual renewals and plans that swing from too easy to too hard. *Lesson.* Prepaid terms raise cash per sale and refund anger with it.

### GymStreak: when the chat coach owns the plan

*Position.* A language-model coach, "Spot", that "builds and edits workouts, suggests your next weights" and logs meals from photos ([about](https://gymstreak.com/about)). GymStreak Ltd, United Kingdom; founders and funding not found. *Price.* Unlabelled items; logging a workout needs Premium. *Scale.* No revenue estimate found. *Edge.* Training and nutrition in one subscription. *Momentum.* Down: 14 releases from March to August 2026 mostly repair "assistant hangs" and "model errors"; none since 27 August. *Users.* 0.2% of Play reviews answered; "asks u questions for 20 minutes long and afterwards u need to pay before U see anything" (Google Play, 4 February 2026, one star). *Lesson.* When a language model holds the plan, reliability is the product; charging to log removes the reason to stay.

### Gravl: the product to beat

*Position.* It "tells you exactly how much weight to lift next time" ([listing](https://apps.apple.com/us/app/id6450921637)). GAINS COACH PTY LTD, Australia, 2023; 13–14 people; US$310K raised (PitchBook, note 05). Its published rules: equipment is a hard filter, loads work back from an estimated one-rep max, an Easy / Ideal / Hard rating is "the steering wheel", and the estimate rises at most about 10% a session ([Gravl, 16 July 2026](https://gravl.ai/blog/how-gravl-algorithm-works)); deloads are user-scheduled. *Price.* Three free workouts; lifetime only on the web ([help](https://gravl.ai/help/managing-your-subscription)). *Scale.* Founder-stated US$440K in a month against about $100K a month on iOS from Adapty. *Edge.* A reason shown for every target weight (18 August 2026), readiness from sleep and heart-rate variability (8 November), standalone Apple Watch and Wear OS apps, Garmin logging, an API and MCP server ([llms.txt](https://gravl.ai/llms.txt)). *Momentum.* Up fast: 25 substantive releases between May and November 2026; 90-day review averages of 4.21 and 4.26. *Users.* Praise gym equipment profiles and overload prompts; dislike the paywall after set-up, weights pushed too high and missing machines. *Lesson.* Copy the clarity; compete on free access and equipment data.

### Planfit: free plan, mapped gyms

*Position.* A free plan, log and machine guide; real-time coaching is paid ([listing](https://apps.apple.com/us/app/id1511876936)). Planfit Inc., South Korea, 2021; seed-funded. *Price.* "Plan A" to "Plan E" price tests; ads on Android. *Scale.* 30,223 ratings in South Korea against 8,656 in the US; "4M+ users" (company-stated); Adapty's US$100K-a-month band (its page shows about $200K). *Edge.* A map of "245,000+ gyms" so that plans "match what your gym actually has" ([about](https://planfit.ai/en/about)). *Momentum.* Steady. *Users.* Praise the free tier; 2026 reviews allege charges during the free trial and plans that ignore stated equipment. *Lesson.* Gym-equipment data is an asset; a free plan with paid live coaching is a workable split.

### BodBot: the old product that holds Android's "AI" search

*Position.* Workouts and nutrition planned around assessments, equipment and wearable data, adjusting for missed sessions and sore joints ([BodBot](https://www.bodbot.com/)). BodBot LLC; on iOS since 2012; funding not found. *Price.* A free tier with unstated limits. *Scale.* 12.5M Play installs against 2,913 US iOS ratings. *Edge.* First on Google Play for all three "ai …" search terms. *Momentum.* Active: an adviser chat (January 2026), camera rep counting in beta (September). *Users.* Play reviews average 4.0 over 90 days, though 37% of its five-star reviews there have three words or fewer; reviewers praise injury filters and resent the long set-up. *Lesson.* Android "AI" terms are winnable; onboarding must be short.

### Dr. Muscle: the right features at the wrong price

*Position.* Automates undulating periodisation, rest-pause sets, RIR and deloads, with human review of chat answers ([offer page](https://dr-muscle.com/discount)). Dr. Muscle, Quebec; founded by an exercise scientist. *Price.* The outlier; a 14-day trial without a card. *Scale.* Tiny: 380 US ratings. *Edge.* The most complete automation of deloads and set types. *Momentum.* Niche. *Users.* No written US App Store review since November 2025; "I just can't justify a price which is more than my gym membership" (Google Play, 20 December 2023, three stars). *Lesson.* Serious lifters want automatic deloads and RIR targets, which mass generators lack; US$50 a month finds few buyers.

### JuggernautAI: a coach brand at a premium

*Position.* A powerlifting expert system: a readiness check-in before each session, RPE within it, weekly and block reviews ([help centre](https://help.jtsstrength.com/en/articles/3-how-juggernautai-is-individualized-to-you)). Juggernaut Apps, LLC, from a coaching brand founded in 2009. *Price.* The annual plan is sold only on the web. *Scale.* "250,000+ athletes coached" (company-stated); Adapty's US$50K-a-month band. *Edge.* The most granular feedback loop in the set; seven reviewer roundups list it (note 07). *Momentum.* Rebuilt from the ground up on 11 August 2026, then twelve fix releases by 10 October. *Users.* Reviews that mention AI average 4.14 stars, the best in the set; the price appears after the questionnaire. *Lesson.* A named coach plus visible auto-regulation supports US$35 a month; a rewrite costs months of ratings.

### Evolve: publish the method, sell on the web

*Position.* "At the heart of Evolve is an Expert System" for meet preparation: volume landmarks, weak-point analysis, readiness ([Evolve, 4 February 2025](https://www.evolvetrainingapp.com/post/how-does-evolve-decide-your-training)). Skynet Coaching Inc. *Price.* The web is 29–40% cheaper than in-app. *Scale.* "21,500+ athletes" (company-stated). *Edge.* A transparent method. *Momentum.* Slow: seven iOS releases in 12 months. *Users.* Small samples; one reviewer alleges a "Deceptive free trial" (App Store, 8 January 2026). *Lesson.* The web-to-store price gap is a lever a small team can pull.

### MyFitCoach: the low-price template for progression logic

*Position.* A hypertrophy planner with RIR targets on every set and volume re-tuned after each scheduled deload ([help centre](https://intercom.help/myfitcoach/en/articles/8002088-how-does-myfitcoach-s-volume-adjustment-work)). MyFitCoach GmbH, Hannover. *Price.* A tracker's price for a program engine; no free use. *Scale.* German grossing #41 on iOS and #44 on Play. *Edge.* The clearest deload logic under US$10. *Momentum.* Sliding: 90-day averages of 3.0 and 2.85. *Users.* 64% of low-star App Store reviews concern billing; reviewers who cancel in the App Store report that web subscriptions keep running. *Lesson.* A fixed deload rhythm is simple to explain; billing split between web and store costs reviews.

### RP Hypertrophy: voice beats software

*Position.* Renaissance Periodization's mesocycle app, adjusting week by week "to your pump, soreness and workload feedback" ([RP](https://rpstrength.com/pages/hypertrophy-app)). RP Strength, LLC, United States. *Price.* No trial. *Scale.* Native apps only since 21 December 2025; sold mainly on the web, so store estimates understate it. *Edge.* First for "hypertrophy" on both stores; the founders' audience. *Momentum.* New in stores. *Users.* The best recent review mix in the set; complaints are price and that it "needs internet connection to log a workout" (App Store, 7 December 2026). *Lesson.* A known voice can charge US$35 a month for a feedback-rule engine that is easy to copy.

### Arise: gamified shell, collapsing reviews

*Position.* A workout generator dressed as an anime role-playing game ([listing](https://apps.apple.com/us/app/id6743036247)). Sold by two Spanish companies; founders not found. *Price.* Subscription required. *Scale.* 285,673 Play ratings on 2.29M installs, 125 per 1,000 installs against a norm near 10; about US$80K a month on iOS ([Adapty](https://adapty.io/paywall-library/arise/)). *Edge.* A theme that pulls installs without search rankings. *Momentum.* Down: no release since 28 September 2026. *Users.* iOS reviews average 1.86 over 90 days; reviewers describe a paywall after the questionnaire and a rating request before first use. *Lesson.* Gamify the habit, not the paywall; a 4.76 store rating can coexist with a product recent reviewers say they could not use.

Beyond these (note 19): on Google Play, FitAI (9.4M installs), Muscle Monster (8.1M) and FitCraft's ad-funded Pro Gym Workout (11.8M) each have more installs than Fitbod. Newer entrants hand control back: Stance promises "Nothing changes without you", and SensAI added manual editing on 5 December 2026.

## Feature by feature: logging is commodity; control, wearables and portability are not

The matrix behind this section covers 30 apps and 74 features; 973 of its 2,220 cells are "unknown", so every count is a floor (note 24). Among the 16 trackers a core is universal: routine builder and charts (16), custom exercises and records (15), 1RM estimate (14), supersets and Apple Health (13), then Live Activities, cloud sync, previous values, warm-up sets, an automatic rest timer and body measurements (12 each). All nine planners generate plans and progress loads; none is confirmed to export CSV. Logging has converged on two models: spreadsheet rows with a "previous" column and a tick (Strong, Hevy, MacroFactor Workouts, Lyfta, RepCount, Boostcamp) and prescription-confirm, where one tap accepts a planned set (StrongLifts, Gravl, Planfit, Liftosaur). Tap counts are vendor claims: Hevy states "2 tap set logging" for itself and "2-3 tap" for Strong ([Hevy](https://www.hevyapp.com/compare/strong/)); no independent timing exists.

| Feature | Strong | Hevy | JEFIT | Liftoff | Lyfta | RepCount | Boostcamp | Alpha Progression | StrengthLog | MacroFactor Workouts | Fitbod | SmartGym | Gravl |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Apple Watch app |Y|Y|Y|Y|Y|N|Y|N|Y|N|Y|Y|Y|
| Wear OS app |Y|Y|Y|–|Y|N|N|–|Y|–|P|N|Y|
| Web app |N|Y|Y|–|Y|–|P|N|–|–|–|N|–|
| RPE or RIR logging |Y|Y|P|–|Y|N|Y|Y|Y|Y|–|–|P|
| Per-side logging |P|P|P|–|P|P|–|P|–|Y|–|–|P|
| Plan generation |N|Y|Y|Y|P|–|Y|Y|P|Y|Y|Y|Y|
| Automatic load progression |N|Y|Y|P|P|–|Y|Y|Y|Y|Y|Y|Y|
| Deload handling |–|Y|Y|–|–|–|Y|Y|–|Y|–|–|Y|
| Social feed |N|Y|Y|Y|–|–|Y|–|Y|–|–|–|Y|
| Public API or MCP |–|Y|Y|–|–|–|–|–|P|–|N|–|Y|
| CSV export |Y|Y|Y|–|P|Y|N|Y|–|Y|–|–|–|
| Import from rival apps |P|Y|N|Y|Y|–|–|–|–|P|–|P|P|
| Lifetime purchase |Y|Y|N|N|Y|N|N|N|N|N|N|N|N|

Y = stated by the vendor or store; P = partial; N = stated absent; – = no statement found. Source: `feature_matrix_wide.csv` (note 24). Gravl sells a lifetime plan on its website only; Fitbod's Wear OS presence is a tile.

Plan generation, once the planners' preserve, is now in nine of the 16 trackers. Across all 30 apps, differentiation sits in four places. **Platforms:** an Apple Watch app in 22, Wear OS in seven, a web app in five, set logging on a Garmin watch in Gravl alone. **Programming depth:** deload handling in nine, periodised programs in eight. **Openness:** an API or MCP in Hevy, JEFIT, Liftosaur and Gravl; import from rivals in five. **Social:** a feed in eight, leaderboards in five; ranks and year-in-review recaps spread to about ten apps during 2026 and are now assumed (note 18). Trackers chose assistant connectors over in-app chat, which four apps have (Symmetry, Zing, GymStreak, Dr. Muscle); the matrix records none for Fitbod because its listing shows none, although reviewers have used its Coach Beta since June 2026 (note 15).

Free tiers give logging away and charge for insight, automation and convenience (`paywall_map.csv`, note 24).

| App | Free | Capped in the free tier | Paid |
|---|---|---|---|
| Strong | unlimited workouts, custom exercises, supersets, rest timer | 3 routines | charts, plate and warm-up calculators |
| Hevy | unlimited logging, plate calculator, leaderboards, assistant connectors | 4 routines; 7 custom exercises; 3 months of graphs | Trainer, full chart history, API |
| JEFIT | logging, exercise library, records | 7 custom exercises; 2 plans; 14 days of statistics; 3 lifetime watch workouts | Adaptive Plan, progression, analytics |
| RepCount | unlimited workouts, routines and exercises | none | charts, records, supersets, drop sets, CSV export |
| Boostcamp | programs, tracker, program builder | plate calculator 10 uses | Auto Progression, AI programs, analytics, charts |
| Alpha Progression | logging, 795 videos, own plans, CSV export | none | generator, per-set recommendations, RIR, deloads, charts |
| StrengthLog | logging, plate calculator, linear progression, watch apps | 5 programs or templates; 25 friends | RPE and RIR, advanced statistics, full library, MCP |
| No usable free tier | – | – | StrongLifts 5x5, MacroFactor Workouts and most planners (Fitbod, FitnessAI, GymStreak, Dr. Muscle, JuggernautAI, MyFitCoach, Evolve, RP Hypertrophy, Arise); Planfit, SmartGym, Gravl, BodBot and Freeletics give the limited free access shown in the planner table |

Charts are the most common paywall, gated in 10 of 16 trackers. Automatic progression is paid almost everywhere (Hevy, JEFIT, Boostcamp, Alpha Progression, Symmetry); Liftosaur's scripted progression and StrengthLog's linear progression are the free exceptions. A free tier with full-history charts, plate maths and CSV export would undercut six of the ten most-used trackers (inference, note 24).

What nobody does well is narrow and specific. **No app of 30 advertises tempo logging or a WHOOP link.** Per-side logging is confirmed only in MacroFactor Workouts and Liftosaur, although equipment variants and one-sided lifts are the third most frequent request in tracker reviews. Voice logging exists only in SmartGym, and none of the 30 advertises wrist-based automatic exercise or rep detection. Among planners the gaps are behavioural: only the program engines automate deloads, only Gravl shows a reason for each load, only Planfit maps real gym equipment, and none re-plans inside a session when a machine is taken or a set fails (note 19). The cheap gaps (per-side fields, equipment variants, folders, per-set rest) are thinly covered; the costly ones are Wear OS or Garmin logging and free progression.

## What reviews say: money and broken habits cost stars

The evidence is 35,224 written reviews of 17 trackers and 23,574 of 19 planner and coaching apps, recent and most-helpful, tagged by keyword, so shares are floors (notes 14, 15). In trackers, one-star reviews are about trust and five-star reviews about the daily loop working; feature requests appear almost equally in both (16% and 14%).

| Theme | Share of one-star reviews (%) | Share of five-star reviews (%) |
|---|---|---|
| Pricing or paywall | 57.0 | 19.8 |
| Updates or redesign | 27.0 | 6.8 |
| Bugs or crashes | 16.3 | 3.8 |
| Billing, cancellation or refund | 15.4 | 1.0 |
| Easy, fast logging | 14.6 | 29.0 |
| Progress and analytics | 7.9 | 20.1 |
| Motivation and results | 3.6 | 15.1 |

Pooled sample of 3,413 one-star and 13,545 five-star tracker reviews (note 14).

**Free-tier design matters more than price level.** Outside StrongLifts, praise for a free tier appears in 7.3% of tracker reviews and paywall complaints in 3.0%; the anger is about capped logging, not paid analytics. Reviews that name an amount average 4.86 stars for Hevy ($3 is named most) but 2.08 for Liftoff ($80), 1.84 for JEFIT and 1.41 for Lyfta ($60). Lifetime plans are liked where sold and requested where absent. Trial-to-annual conversion produces the billing disputes: Liftoff 48 reviews, Lyfta 31, Stronger and JEFIT 22 each, averaging 1.5 stars. Redesigns cost half a star to a star for months (Strong version 6, JEFIT in mid-2025, StrengthLog version 9).

**Planner reviews are about the first charge.** Of 5,069 low-star planner reviews, 68% mention price, paywall or billing, 29% bugs, log-in or lost data and 7% workout quality, though about a quarter of the long low-star reviews the researcher read raised quality (note 15). Where generated workouts fail, they ignore stated equipment, exclusions and injuries, swing in difficulty, repeat exercises or push weights too high. Users praise delegation, not "AI": "takes the thinking out" phrases (183 reviews) average 4.69 stars and "like a personal trainer" (122) 4.88, while reviews that name AI averaged 4.31 stars in 2021 and 2.85 in 2026, when 22% carried a distrust phrase. Trackers show the other side: the Hevy reviews that name its ChatGPT or Claude connection average 4.7 stars, while JEFIT, Stronger and Symmetry draw complaints about AI pop-ups (note 14).

**What users ask for.** Per 1,000 tracker reviews: cheaper or more free features 24.3; a program library 14.4; equipment variants or one-sided lifts 10.9; social sharing 10.2; custom exercises 9.6; rest-timer options 9.3; a watch app 9.1 (note 24). Planner reviewers ask for a demo tier, injury input, Wear OS and export. Automatic progression is requested in only 49 tracker reviews and export in 48, so those gaps are voiced mainly in enthusiast forums. Requests sit in happy reviews (averaging 4.0–4.3 stars): they signal engagement, not churn. On iOS the watch is the pain point: 27% of Strong's App Store reviews mention a watch and 16% describe a problem, most often sync; on Android the complaint is the missing watch app.

**Who is losing users to whom.** Named switching is rare (224 directional mentions in the tracker corpus, 250 in the planner corpus) and favours apps with more reviews, but it flows one way.

| App or substitute | Reviewers arriving | Reviewers leaving | Largest named flows |
|---|---|---|---|
| Hevy | 84 | 15 | from Strong 17, JEFIT 12, StrongLifts 8, paper or notes 8, Fitbod 6 |
| MacroFactor Workouts | 16 | 8 | from Fitbod 5, RP Hypertrophy 3; to Hevy 5 |
| Strong | 21 | 23 | to Hevy 17 |
| JEFIT | 14 | 25 | to Hevy 12, Strong 4 |
| StrongLifts 5x5 | 4 | 22 | to Hevy 8, paper 4, spreadsheets 3 |
| Fitbod (in tracker reviews) | 2 | 15 | to Hevy 6, MacroFactor Workouts 5 |
| Paper or a notes app | 12 | 31 | named in 364 reviews, more than any rival app |
| Spreadsheets | 6 | 18 | named in 201 reviews |

Explicit switches plus stated preferences, all stores (note 14). In the planner corpus Fitbod is the main donor: it is named in 99 reviews of other apps, 38 reviewers came from it and 25 moved to Gravl, which coincides with Gravl's comparative advertising. Leavers also go to plain trackers and free tools: Hevy is named in 24 planner reviews, ChatGPT-type assistants in 54 (average 2.46 stars) and YouTube in 93. Stated reasons are paywall changes, pop-ups and AI, cost and missing export. The substitutes cap what a logger can charge: "The notes app is free." (Setgraph, App Store, 30 September 2025, one star).

**Coaching against algorithms.** The human-coaching apps reviewed with the planners (Caliber, Future and Trainwell, profiled in Part 4) sell accountability to a person. The coach is mentioned in 81% of Future's and 77% of Trainwell's four- and five-star App Store reviews (`theme_matrix_ai_coaching.csv`): "No ai could do for me what she does!" (Future, App Store, 12 November 2026, five stars). Loyalty lasts until the price rises (reviewers cite Future's move from $150 to $200 a month in 2023), the coach changes ("my coach was reassigned and I was handed off like a ticket in a queue", Future, 21 October 2026) or automated messages show through. Leavers go to algorithms on price, from Trainwell to Fitbod and Gravl.

**Read star ratings with care.** Hevy asks for a rating at workout milestones and is tolerated; Liftoff, Symmetry, Stronger and Arise ask before the app has been used and are penalised in the text. Five-star Play reviews of three words or fewer make up 49% of BG.Studio's, 47% of Symmetry's and 39% of Liftoff's reviews. Short reviews are normal on Google Play, so this is a signal, not proof (notes 14, 15).

## Conclusion

The two segments are now one market with a single empty cell. "You bring the plan" belongs to Hevy at US$24 a year; "the app writes the plan" belongs to Fitbod on revenue and to Gravl on product; nobody combines Strong-level logging speed with free progression that the user can edit and that explains itself, on a watch other than Apple's. Because a feature lead lasts about a quarter, the durable advantages in this evidence are behaviours and channels: honouring what users bought, showing the plan before the paywall, one checkout with in-store cancellation, release notes that say what changed, AI that stays off until asked for, and a distribution channel the app owns. The costly but open assets are Wear OS and Garmin logging, real gym-equipment data and full import and export. Price is squeezed from both sides: paper and spreadsheets are named more often than any rival app, chat assistants are joining them as substitutes, and platform owners bundle basic adaptive plans at about $9.99 a month (note 08; Part 5).

What remains unknown limits these conclusions: no usage or retention data exists for any app, revenue is company-stated for a handful and banded estimates for the rest, and nobody has tested any engine's programming quality. Two dated events will test the picture early in 2027: MacroFactor Workouts' promotional access ends on 12 January, and Motra, the WHOOP-owned app with wrist-motion detection, leaves the App Store on 31 March.

## Sources

Research notes (in `research_notes/Gym workout apps store research/`): [14 — store reviews of strength trackers](../../research_notes/Gym%20workout%20apps%20store%20research/14_reviews_strength_trackers.md); [15 — store reviews of AI planners and coaching apps](../../research_notes/Gym%20workout%20apps%20store%20research/15_reviews_ai_planners_coaching.md); [18 — profiles of strength trackers](../../research_notes/Gym%20workout%20apps%20store%20research/18_profiles_strength_trackers.md); [19 — profiles of AI planners](../../research_notes/Gym%20workout%20apps%20store%20research/19_profiles_ai_planners.md); [24 — feature matrix](../../research_notes/Gym%20workout%20apps%20store%20research/24_feature_matrix.md). Cited through these: notes 03 (market), 04 (pricing), 05 (companies), 06 (community), 07 (expert reviews), 08 (technology), 10 (growth), 11 (founders) and 25 (cross-store registry); conventions and corrections from `00_writer_briefing.md`.

Data (in `research_data/Gym workout apps store research/`): `profiles/strength_trackers_dossiers.md`, `profiles/ai_planners_dossiers.md`, `profiles/strength_trackers_version_history.csv`, `features/feature_matrix_wide.csv`, `features/paywall_map.csv`, `reviews/trackers/`, `reviews/ai_coaching/`, `cross_store/leaderboard_top25_by_segment.csv`. Figures: `reports/figures/captions.md`.

Store listings (store-reported, read 11 December 2026): [Strong](https://apps.apple.com/us/app/id464254577), [Hevy](https://apps.apple.com/us/app/id1458862350), [JEFIT](https://apps.apple.com/us/app/id449810000), [Liftoff](https://apps.apple.com/us/app/id6448081563), [Lyfta](https://apps.apple.com/us/app/id6443740936), [RepCount](https://apps.apple.com/us/app/id594982044), [Setgraph](https://apps.apple.com/us/app/id1209781676), [Boostcamp](https://apps.apple.com/us/app/id1529354455), [StrongLifts 5x5](https://apps.apple.com/us/app/id488580022), [FitNotes](https://play.google.com/store/apps/details?id=com.github.jamesgay.fitnotes), [Symmetry](https://apps.apple.com/us/app/id6474446718), [Alpha Progression](https://apps.apple.com/us/app/id1462277793), [StrengthLog](https://apps.apple.com/us/app/id1434229662), [MacroFactor Workouts](https://apps.apple.com/us/app/id6737156524), [Fitbod](https://apps.apple.com/us/app/id1041517543), [FitnessAI](https://apps.apple.com/us/app/id1446224156), [SmartGym](https://apps.apple.com/us/app/id922744883), [Zing AI](https://apps.apple.com/us/app/id1552207792), [Freeletics](https://apps.apple.com/us/app/id654810212), [GymStreak](https://apps.apple.com/us/app/id1371187280), [Gravl](https://apps.apple.com/us/app/id6450921637), [Planfit](https://apps.apple.com/us/app/id1511876936), [BodBot](https://apps.apple.com/us/app/id539362759), [Dr. Muscle](https://apps.apple.com/us/app/id1073943857), [JuggernautAI](https://apps.apple.com/us/app/id1515756471), [Evolve](https://apps.apple.com/us/app/id1631174176), [MyFitCoach](https://apps.apple.com/us/app/id1484612659), [RP Hypertrophy](https://apps.apple.com/us/app/id1555614554), [Arise](https://apps.apple.com/us/app/id6743036247).

Further company pages and press (company-stated unless noted): [Hevy pricing comparison](https://www.hevyapp.com/hevy-pricing-comparison/); [Hevy Trainer announcement](https://www.hevyapp.com/announcing-hevy-trainer/); [JEFIT, Our Story](https://www.jefit.com/our-story); [Liftoff FAQ](https://liftoffrank.com/en/faq); [SensAI's Liftoff review](https://www.sensai.fit/blog/liftoff-review) (competitor); [Lyfta subscription page](https://www.lyfta.app/subscription); [Strong PRO help article](https://help.strongapp.io/article/132-strong-pro); [Boostcamp About](https://www.boostcamp.app/about); [StrengthLog About](https://www.strengthlog.com/about/); [Fitbod founders on Sub Club](https://share.transistor.fm/s/68380406/transcript); [Gravl deload help](https://gravl.ai/help/deload-weeks-everything-you-need-to-know); [Gravl lifetime plan](https://gravl.ai/help/gravl-lifetime-plan); [JuggernautAI pricing](https://www.juggernautai.app/pricing); [SmartGym and Apple Intelligence, 9to5Mac](https://9to5mac.com/2025/09/15/smart-gym-apple-intelligence-ios-26/). Third-party estimates (Adapty, ScreensDesign, AppGoblin, Semrush) are cited through notes 03, 10 and 11.
