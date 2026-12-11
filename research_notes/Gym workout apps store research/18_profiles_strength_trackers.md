# 18 — Competitor profiles: strength-training tracker apps (as of 11 Dec 2026)

Labels: **[S]** store-reported (App Store / Google Play, 11 Dec 2026) · **[C]** company-stated · **[T: name]** third-party estimate · **[I]** own inference or calculation. Full dossiers (14 deep, 26 brief, 45 listed): `"/home/user/Workout-app/research_data/Gym workout apps store research/profiles/strength_trackers_dossiers.md"`. One row per app (85 apps, 59 columns): `strength_trackers_comparison.csv` in the same folder, with `strength_trackers_version_history.csv` (873 App Store releases) and `strength_trackers_appstore_pages.csv`. "iOS dataset" = `ios/ios_apps_master_full.json.gz`; "Play dataset" = `android/gp_apps_master.json`. Limits: the App Store shows only 25 versions and unlabelled price lists; Reddit was unreachable; hevyapp.com and macrofactor.com were read with one plain request each; five web searches used. Review statistics are the review-mining job's (`reviews/trackers/`, note 14), reformatted by `scripts/profiles_strength_05_review_lines.py`.

## Key findings

- **Three apps hold half the segment.** Strong (108,575 US iOS ratings), Hevy (108,325) and Liftoff (107,075) hold 51.6% of the US ratings of 1,492 iOS trackers; the top ten hold 81.5% [S/I, `ios/ios_universe.csv`].
- **Hevy is the reference competitor.** Free with no ads, $2.99 / $23.99 / $74.99 lifetime, on iPhone, iPad, Apple Watch, Android, Wear OS and web, 18M+ claimed users, a release every six days and 28 people on its team page [C, [site](https://www.hevyapp.com/), [About](https://www.hevyapp.com/about/); S, [listing](https://apps.apple.com/us/app/id1458862350)].
- **Strong lives on search, not momentum.** #1 for seven tracker keywords in the US App Store, no free-chart position in five storefronts, three releases in 90 days, 4.28 on Google Play [S, iOS and Play datasets].
- **Recent written reviews separate the healthy from the slipping.** Twelve-month averages of written US reviews: Hevy 4.88 (App Store) and 4.76 (Play), FitNotes 4.81, RepCount 4.81 (App Store); Strong 3.85 and 3.69, JEFIT 3.55 (App Store), Boostcamp 3.30 (App Store), StrongLifts 2.22 and 1.47 after it became subscription-only. Reviews that describe a move to Hevy: 17 from Strong, 12 from JEFIT, 8 from StrongLifts [S, computed by the review-mining job, `reviews/trackers/`].
- **Newcomers broke in on status and short video, not features.** Liftoff (2023, ranks) matches Strong's US rating count; Symmetry (launched 6 Jun 2025) claims 3.5M downloads and 50,000 paying subscribers in 16 months [S; C, [Symmetry](https://symmetry.club/en/articles/rc-app-week-ny)].
- **Every logger became a coach in 2026.** Hevy Trainer (18 Feb), JEFIT Adaptive Plan, Boostcamp Auto Progression (2 Oct), Liftoff plans (27 Nov), Stronger 7.0 (24 Nov) [C, [Hevy](https://www.hevyapp.com/announcing-hevy-trainer/); S, version history file]. Strong, RepCount and FitNotes did not.
- **"Rules, not AI" is a selling point.** Hevy Trainer "uses no AI"; MacroFactor uses "rule-based logic, not generative AI" [C, [Hevy](https://www.hevyapp.com/community-updates/october-26/), [MacroFactor](https://macrofactor.com/workouts/)]. Language models arrive as connectors: Hevy, JEFIT, StrengthLog and Liftosaur expose logs through MCP [S, version history file; note 06].
- **Price splits in two.** Hevy, Strong and RepCount sell at $3-$5 a month and $24-$30 a year; the median of the 13 paid deep-profile apps is about $12 a month and $59.99 a year [I, section 2 table]. Australian prices run about 1.5x the US numeral [S, AU App Store pages].
- **Ranks, feeds and year-in-review became table stakes during 2026**; at least ten apps now score lifters against others [S, version history file].
- **Android is under-served by iOS-first brands.** Strong 4.28, StrongLifts 4.17 and Setgraph 3.97 on Play against 4.7-4.9 on iOS; Hevy (9.1M installs) and Lyfta (5.3M) took that ground [S, both datasets].
- **A free, private iPhone logger is missing.** Iron, unmaintained since 2022, still ranks #3 for "gym tracker" in the US [S, iOS dataset]; FitNotes (4.2M installs) is Android-only with "no plans" for iOS [C, [FAQ](https://www.fitnotesapp.com/faq/)].
- **Corrections to first-wave notes.** Boostcamp shipped an Apple Watch app on 2 Dec 2026 (notes 07 and 11 say none); Strong shipped Live Activities on 12 Aug 2026 (note 06 records their absence); Hevy's team is about 28, not 10 (note 05) [S, version history file; C, Hevy About].
- **Supply is exploding without demand.** 1,004 of the 1,492 iOS trackers were released in 2026; four released since 2025 exceed 1,000 US ratings [S/I, `ios/ios_universe.csv`].

## 1. Segment overview

### Takeaway
A concentrated, bootstrapped segment in which a cheap social logger (Hevy) and an old minimalist (Strong) own search, gamified newcomers own the youngest users, and everyone is adding generated plans.

### Cited findings
- Size: 1,492 iOS trackers with 628,207 US ratings; 127 Play trackers with 79.3M installs, the top five holding 57.5% [S/I, `ios/ios_universe.csv`, `android/gp_universe.csv`].
- US charts: Hevy #25 free / #34 grossing (iOS) and #46 / #20 (Play); Liftoff #33 / #36 and #28 / #45; Lyfta #44 free (iOS), #31 / #40 (Play); Strong #55 grossing (iOS) [S, both datasets].
- Australia: Hevy #9 free / #18 grossing (iOS), #12 / #14 (Play); Lyfta #25 free (iOS), #8 / #15 (Play); Liftoff #35 / #36 (iOS); Strong #32 grossing (iOS) [S, both datasets].
- US top-10 keywords of 67: iOS Strong 34, Hevy 28, JEFIT 13, RepCount 13, Liftoff 11; Play Hevy 36, Strong 18, Lyfta 17 [S, both datasets].
- Positioning map [I, from listings and sites cited in section 3]:

| | Solo utility | Social or gamified |
|---|---|---|
| You bring the plan | Strong, RepCount, FitNotes, Setgraph, GymBook, Iron | Hevy (free tier), Lyfta |
| You pick a program; the app progresses it | StrongLifts, Liftosaur, Gym WP | Boostcamp, StrengthLog |
| The app writes the plan and sets loads | Alpha Progression, MacroFactor Workouts, JEFIT Elite, Hevy Trainer | Liftoff, Symmetry, Logr |

- Table stakes: previous values per set, automatic rest timer on the Lock Screen (Strong added it 12 Aug 2026, Alpha Progression 23 Apr 2026), set types, supersets, custom exercises, video library, records and 1RM, cloud sync, health-store sync, CSV export [S, version history file; C, store descriptions in the iOS dataset].
- Differentiators: per-set load recommendations; ranks; social graph; MCP connectors; Wear OS (Hevy, Strong, JEFIT, Lyfta, StrengthLog); web (Hevy, JEFIT, Lyfta); lifetime purchase; large free program library (Boostcamp 14,000+) [C, [Boostcamp](https://www.boostcamp.app/pro), [JEFIT](https://www.jefit.com/), [Lyfta](https://www.lyfta.app/llms.txt)].
- Free-tier patterns: caps (Strong 3 routines; Hevy 4 routines, 7 custom exercises; JEFIT 14 days of stats; StrengthLog 5 programs); unlimited logging with paid analytics (RepCount, Lyfta, Alpha Progression); fully free (FitNotes); none (StrongLifts, MacroFactor Workouts) [C, [Hevy](https://www.hevyapp.com/hevy-pricing-comparison/), [JEFIT](https://www.jefit.com/elite), [StrengthLog](https://www.strengthlog.com/app/), [RepCount](https://www.repcountapp.com/pricing)].
- Lifetime: Strong $99.99, Hevy $74.99, Setgraph $199.99, Liftosaur $99.99, GymBook $22.99, HeavySet $19.99; none among apps that prescribe loads [S, App Store pages via `strength_trackers_appstore_pages.csv`].

### Inferences
- Lyfta's lack of a routine cap is a deliberate wedge against Strong and Hevy.
- Price testing (Symmetry, Logr, Stronger, Liftoff list many unlabelled price points) marks the paid-acquisition entrants; Hevy states "our prices stay the same".

### Gaps
- Revenue is unknown for every app except banded third-party estimates. Tiers are the harvesters' classification.

## 2. Comparison table (deep-profile apps)

### Takeaway
Scale and price are inversely related: the two cheapest apps have the most ratings; the dearest (StrengthLog) has the most generous free tier.

### Cited findings
Ratings and installs [S, iOS and Play datasets]; prices [S, US and AU App Store pages; C where the dossier says so]; releases [I, version history file].

| App | iOS US ratings (score) | Play installs (score) | US$ month / year / lifetime | A$ month / year | Free tier | Watch |
|---|---|---|---|---|---|---|
| Strong | 108,575 (4.86) | 4.38M (4.28) | 4.99 / 29.99 / 99.99 | 7.49 / 44.99 | 3 routines | Apple, Wear OS |
| Hevy | 108,325 (4.92) | 9.12M (4.88) | 2.99 / 23.99 / 74.99 | 4.99 / 38.99 | 4 routines, 7 custom exercises | Apple, Wear OS |
| JEFIT | 47,554 (4.76) | 9.89M (4.50) | 12.99 / 69.99 / – | 19.49 / 99.99 | heavy caps | Apple, Wear OS |
| Liftoff | 107,075 (4.83) | 2.25M (4.75) | 12.99 / 79.99 / – | 19.99 / 119.99 | core free | Apple |
| Lyfta | 7,749 (4.81) | 5.27M (4.73) | 9.99-12.99 / 49.99-59.99 / 149 [T] | not determinable | unlimited routines | Apple, Wear OS |
| RepCount | 13,690 (4.85) | 592K (4.84) | 4.99 / 29.99 / – | 6.99 / 39.99 | unlimited logging | none |
| Setgraph | 6,285 (4.72) | 93K (3.97) | 9.99 / 59.99 / 199.99 | 9.99 / 59.99 | limited | Apple |
| Boostcamp | 11,372 (4.85) | 726K (4.76) | 14.99 / 59.99 / – | 22.99 / 99.99 | programs + tracker | Apple (Dec 2026) |
| StrongLifts | 77,003 (4.85) | 2.38M (4.17) | 11.99 / 59.99 / 5-yr 199.99 | 17.99 / 89.99 | none | Apple |
| FitNotes | no iOS app | 4.23M (4.81) | free | free | everything | none |
| Symmetry | 7,436 (4.80) | 3.04M (4.79) | 14.99 / 49.99-59.99 / – | 22.99 / 59.99-79.99 | 4 routines, AI routine | none |
| Alpha Progression | 2,367 (4.92) | 2.10M (4.80) | 12.99 / 79.99 / – | 19.99 / 119.99 | logging, videos, export | none |
| StrengthLog | 3,829 (4.85) | 450K (4.65) | 16.90 / 109.00 / – | 24.90 / 159.00 | 5 programs | Apple, Wear OS |
| MacroFactor Workouts | 5,181 (4.84) | 134K (4.75) | 11.99 / 71.99 / – | 19.99 / 99.99 | none | none |

- Company-stated scale [C, sites and store text cited in section 3]: Hevy 18M+ users; JEFIT 13M+; Lyfta 8M+; Strong 5M+; StrongLifts and Alpha Progression 5M+ downloads; Liftoff 4M+; Symmetry 3.5M+ downloads; RepCount 2M+; Boostcamp 1.5M+; MacroFactor Workouts 200k+ downloads; StrengthLog 100,000+ monthly users; Setgraph 67,000+.
- Third-party monthly store revenue [T: Adapty Paywall Library bands, Sep-Oct 2026, note 03]: Hevy $0.5-1M; Liftoff about $600K; Lyfta about $500K; MacroFactor Workouts about $200K; Strong and JEFIT about $100K; StrongLifts about $50K.
- Release pace, average days between the last 25 iOS versions [I, version history file]: JEFIT 4.8, Liftoff 4.8, Hevy 5.9, Lyfta 8.4, Symmetry 8.8, RepCount 10.1, StrengthLog 12.3, Alpha Progression 14.0, MacroFactor Workouts 14.4, Boostcamp 16.9, Strong 21.2, StrongLifts 22.8, Setgraph 25.5.

### Inferences
- Liftoff's and Lyfta's price-to-duration mapping is inferred from unlabelled store items and competitor tables.
- Company user counts are marketing copy and disagree across surfaces (Strong 1.2M, 3M and 5M); use them for order of magnitude only.

### Gaps
- Android prices were not collected per app; Play shows only a range.

## 3. Condensed profiles (A-list)

### Takeaway
Each leader owns one idea; none combines fast logging, user-editable automatic progression, a fair free tier and strong watch support.

### Cited findings
- **Strong** (Strong Fitness PTE. Ltd., Singapore; 2011). "Think less. Lift more" [C, [site](https://www.strong.app/)]. No plans, AI or social; Apple Watch with Live Sync; CSV export; Wear OS in Android 6.3 [S, Play dataset]. "5M+" users [C]; about $100K a month [T: Adapty, note 03]. Praised as fast with one-time purchase; faulted for the routine cap, "not much instruction" and neglect (notes 06, 07). [Listing](https://apps.apple.com/us/app/id464254577).
- **Hevy** (Hevy Studios S.L., Spain; 2019; bootstrapped). "Free workout tracker ... track progress with friends" [C]. Trainer in Pro; ChatGPT plugin and Claude connector that work with free accounts [C, [MCP page](https://www.hevyapp.com/hevy-mcp/)]; gym profiles (28 Oct 2026) [S]. "We just passed 17M lifters" [C, Oct 2026]; $0.5-1M a month [T: [Adapty](https://adapty.io/paywall-library/hevy/)]. Most recommended in note 06; criticised for the social "hook" and no self-defined progression.
- **JEFIT** (Jefit Inc., US; 2010). "The deepest training analysis of any app" [C, [site](https://www.jefit.com/)]. Adaptive Plan and load progression in Elite; Claude (26 Nov) and ChatGPT (3 Dec 2026) connectors [S]; web client. 13M+ members [C]. More complaints than praise: upsell, bugs, paywalled charts (note 06). [Listing](https://apps.apple.com/us/app/id449810000).
- **Liftoff** (Liftoff Labs Inc., Canada; 2023). "Get stronger with gym ranks": a 1-1000 rating per set on nine ranks, leaderboards, streaks, quests, an egg currency [C, [site](https://liftoffrank.com/), [FAQ](https://liftoffrank.com/en/faq)]. Apple Watch (8 Sep 2026), plan builder (27 Nov 2026) [S]. "Over 4 million lifters" [C, store text]; about $600K a month [T: [Adapty](https://adapty.io/paywall-library/liftoff/)]. Montreal, 17 staff [T: [Simplify](https://simplify.jobs/c/Liftoffrank)]. Complaints: unlabelled prices, paywall-first onboarding [T: [SensAI](https://www.sensai.fit/blog/liftoff-review)].
- **Lyfta** (Lindberg Development AS, Norway; 2021). "Create unlimited routines for free, with no ads"; 5,000+ exercises; iOS, Android, web, Apple Watch, Wear OS; 14-day trial [C, [site](https://www.lyfta.app/), [subscription](https://www.lyfta.app/subscription)]. "8M+ users" [C]; about $500K a month [T: Adapty, note 03]. Play top-10 free in Australia and Canada [S]. A user had "no access or control over my data" (note 06).
- **RepCount** (Siper Apps AB, Sweden; 2013). "No limit on workouts, routines or exercises"; Premium adds charts, records, supersets, CSV [C, [pricing](https://www.repcountapp.com/pricing)]. No watch app [S, [listing](https://apps.apple.com/us/app/id594982044)]. "2M+ lifters" [C]. Under 1% one-star on both stores [S].
- **Setgraph** (Setgraph LLC, US; 2017). "Fastest Workout Tracker & Gym Log App"; AI planner; "67,000+ Lifters" [C, [site](https://setgraph.app/)]. Play 3.97 with 18.9% one-star [S, Play dataset]. Founder not found.
- **Boostcamp** (BPM Health Co., US; 2020; pre-seed 2021 [T, note 05]). "14,000+ workout programs" free, 130+ from coaches; Pro adds Auto Progression [C, [Pro](https://www.boostcamp.app/pro)]. Community feed (25 Jul 2026), Apple Watch (2 Dec 2026) [S]. "1.5M+ lifters" [C]. Fortune 4.5/5; users left over paid program edits and missing export (notes 06, 07).
- **StrongLifts 5x5** (Stronglifts Limited; 2011). "Requires a subscription to use"; automatic progression and deload on one method [C, store text; [site](https://stronglifts.com/app/)]. 18.5% one-star on Play against 1.1% on iOS [S]. About $50K a month [T: Adapty, note 03].
- **FitNotes** (individual developer, UK; 2013). "Free to use and no ads - ever!", Android only, CSV export [C, [site](https://www.fitnotesapp.com/)]. #1 for "gym log" and "workout log" on Play; last update 24 Oct 2025 [S, Play dataset].
- **Symmetry** (Symmetry Club LLC, Delaware; founders from Spain; 2024). AI routine free, per-set weights in Pro, nine ranks, feed, imports from Hevy, Strong and Liftoff [C, [comparison](https://symmetry.club/en/comparisons/symmetry-vs-hevy)]. The founders ran YouTube channels (350,000+, 50,000+, 20,000+ subscribers); TikTok creators since January 2026 [C, [article](https://symmetry.club/en/articles/rc-app-week-ny)]. 405,420 Play ratings on 3.0M installs [S]. No watch app.
- **Alpha Progression** (Alpha Progression GmbH, Germany; 2019). "Recommends weight and reps for every set"; logging, 795 videos and CSV export free; full refund on request [C, [site](https://alphaprogression.com/en)]. 13 languages after a 2026 push [S]. Highest iOS score, 4.92 [S]. "Learning curve" (note 07).
- **StrengthLog** (Styrkelabbet AB, Sweden; seven people). "The world's most generous workout tracker"; 200+ programs; watch apps free [C, [site](https://www.strengthlog.com/app/), [About](https://www.strengthlog.com/about/)]. 2026: Strength Levels, friends capped at 25, MCP read access then opt-in calendar writing, Strava [S, version history file].
- **MacroFactor Workouts** (Stronger By Science Technologies, US; 12 Jan 2026). No free tier; "200k+ downloads"; "You cannot import past workout data from other apps" [C, [site](https://macrofactor.com/workouts/)]. Legacy nutrition subscribers have free access until 12 Jan 2027 [C, [price page](https://macrofactor.com/workouts/price/)]. About $200K a month [T: Adapty, note 03]. Praised for trust, faulted for a dense interface (notes 06, 07).
- **Recent written reviews** [S, computed by the review-mining job, `reviews/trackers/`; written reviews average at or below store ratings for every app, so compare the gaps]. Price or paywall is the leading theme in 1-2-star reviews on 16 of 24 listings. "Updates or redesign" is mentioned in 59% of JEFIT's low-star App Store reviews and 54% of Strong's, where 16.2% of reviews mention a watch problem (17-app rate 3.6%). Liftoff's low-star App Store reviews centre on price (58%) and billing (38%); StrongLifts' on price (89% App Store, 94% Play). Reviewers date StrongLifts' move to subscription-only to August 2025 on Android and January 2026 on iOS, and Stronger's hard paywall to December 2025-January 2026 [the review job's reading, note 14].

### Inferences
- Momentum up: Hevy, Liftoff, Lyfta, Symmetry, MacroFactor Workouts, StrengthLog, and Boostcamp in product though not in reviews. Flat: Strong, RepCount, Setgraph, Alpha Progression, FitNotes. Falling: StrongLifts. Rebuilding: JEFIT.
- Two of the four testimonials in Symmetry's store description carry the names of two co-founders listed on its About page; I could not tell whether that is coincidence.

### Gaps
- Founders, staff and funding for Strong, Liftoff and Setgraph: not found. No third-party revenue estimate for RepCount, FitNotes, Symmetry or StrengthLog.

## 4. Recent trajectory and growth channels (2025-2026)

### Takeaway
The leaders ship weekly and copy each other within a quarter; growth comes from a channel each app owns, not from paid search.

### Cited findings
Dates are App Store release dates [S, `strength_trackers_version_history.csv`] unless tagged.
- **Hevy:** Trainer (18 Feb 2026 [C]); full-detail Strava sync (June [C, [July update](https://www.hevyapp.com/community-updates/july-26/)]); injury management in Trainer (6 Aug); send workouts to ChatGPT and Claude (3 Sep); rebuilt notes (13 Oct); gym profiles (28 Oct); Claude connector and analytics opt-out (20 Nov); redesigned watch app (5 Dec).
- **Strong:** widgets (28 May 2026); Live Activity rest timers (12 Aug); formatted notes and faster Live Sync (19 Nov). Four of five releases from 23 Feb to 16 Apr fixed PRO not unlocking.
- **JEFIT:** periodization for self-built plans (18 Aug 2026); Liquid Glass redesign (3 Sep); swap explanations (21 Sep); automatic sync (10 Nov); Claude (26 Nov) and ChatGPT (3 Dec).
- **Liftoff:** ranks on 500+ exercises free (Aug 2026); Apple Watch (8 Sep); plan and schedule builder (27 Nov).
- **Boostcamp:** AI program creation (14 Mar 2026); Community (25 Jul); Auto Progression (2 Oct); Apple Watch and Smart Workouts (2 Dec).
- **Symmetry:** imports and offline mode (29 Jun 2026); supersets (17 Aug); rep ranges and RPE (15 Oct); year recap (9 Dec).
- **StrengthLog:** Strength Levels (17 Feb 2026); redesign and calendar (14 Sep); friends, MCP and Strava (19 Oct); a menu change reversed on 9 Dec after complaints.
- **MacroFactor Workouts:** 24 releases since 12 Jan 2026; Live Activity (12 May); new splits and periodization schemes (30 Sep); 500 exercise videos (2 Dec).
- **Growth channels credited:** follow graph and store algorithms on about $15K of lifetime ads (Hevy, note 10); TikTok and Reels (Liftoff, note 11; Symmetry [C]); a Reddit launch and coach programs (Boostcamp [C, [About](https://www.boostcamp.app/about)]); cross-sell to a nutrition audience (MacroFactor, note 05); content sites (StrengthLog, JEFIT with 33,143 sitemap URLs, note 10); Android search and 37 languages (Lyfta [S]).

### Inferences
- A feature lead lasts about a quarter: Liftoff added a watch app and plans within three months; Boostcamp added community, progression and a watch app in five.

### Gaps
- The 25-version limit hides 2025 for Hevy, JEFIT, Liftoff, Lyfta and Symmetry; Lyfta's release notes are boilerplate.

## 5. Brief profiles and the long tail

### Takeaway
The second tier is national, Android-heavy or indie; it shows prices and tactics rather than threats.

### Cited findings
Store facts [S, both datasets and US App Store pages listed in the dossier].
- **Android volume:** BG.Studio's "Gym Workout Tracker & Fitness" (Vietnam, ads) has 11.17M installs, the most of any tracker, with no US top-10 keyword; Gym WP (Brazil, ads) 10.16M; Gym Day (solo developer, Canada) 1.94M; My Workout Plan 1.67M at $2.99 / $19.99; GymUp 1.05M.
- **Brazil:** Befit ranks #3 grossing on Play Brazil at $19.99-$23.99 a month.
- **Rank-and-plan followers:** Stronger 7.0 (18 ranks, coached plan; 18,234 US ratings); Logr (released 17 Sep 2026, 25 releases in 72 days, "Exit Offer" prices, free charts in GB, CA and DE with 28 US ratings); Liftly.
- **Relaunches:** Gravitus (auto-progressing programs, Android from 30 Aug 2026); Arrow (workout plus macro tracker, 9,827 US ratings, iPhone only); MuscleWiki (1,600+ exercise videos; 3.07M Play installs [S, own Play check]).
- **Price anchors:** GymBook $1.99 / $8.99 / $22.99 lifetime; HeavySet $19.99 once; Liftosaur $4.99 / $39.99 / $99.99.
- **Dormant but ranking:** Iron (free since 2022), Stacked (last update June 2022), Keep Trainer (8.56M Play installs, bug fixes only), Bolt.
- **Long tail:** 45 further tier-1/2 apps are tabulated in the dossier; at least nine lead with "no account" or "no subscription" and none exceeds 1,000 US ratings.

### Inferences
- Gript (#2 for "workout log" with 83 ratings) and RoyalApp (#6 for "workout planner" with one rating) confirm note 10: long-tail phrases are open to exact-match titles.

### Gaps
- B-list apps were read from store pages only; their sites were not opened.

## 6. Where the segment is heading and what nobody serves well

### Takeaway
Convergence on "log plus coach plus ranks plus feed" leaves room at the edges: control, privacy, portability and non-Apple wearables.

### Cited findings
- Assistants outside the app: Hevy says "it's better to let you connect Hevy to the AI you already use" [C, [update](https://www.hevyapp.com/community-updates/october-26/)]; StrengthLog keeps AI access read-only by default [S, version 9.1 notes].
- Cautious social: StrengthLog, "We're not building an influencer platform" [S, version 9.1 notes].
- Localisation: Alpha Progression went from two to 13 languages in 2026; Lyfta lists 37 [S, App Store pages].
- First Apple Watch apps in 2026: Liftoff, Gym Day, Boostcamp [S, version history file].
- What reviewers ask for across 17 trackers (21,355 reviews): cheaper or more free features 484, a program or template library 266, equipment variants or unilateral logging 218, a watch app 190, exercise videos or instructions 175, a rest timer 173, more or custom exercises 173; automatic progression 49, export or backup 48. A notes app or paper is named in 364 reviews and spreadsheets in 201, more than any rival app [S, computed by the review-mining job, `reviews/trackers/feature_requests_trackers.csv`, `competitor_mentions_trackers.csv`].

### Inferences
Gaps, drawing on notes 06 and 08:
1. Automatic progression the user can edit, with Strong-level speed and a real watch app.
2. A free or one-time-price, account-optional logger on iPhone.
3. Android quality from a premium brand; Wear OS and Garmin support.
4. Full import and export; MacroFactor, Boostcamp and Lyfta are weak here.
5. Plans that absorb missed sessions and explain each load change.
6. Beginners who want direction without ranks and streaks.

Calibration: store reviews rank automatic progression (49 requests) far below free features, programs and exercise handling; gap 1 reflects enthusiast forums more than the average reviewer.

### Gaps
- No usage data shows how many users want each gap filled; the evidence is community comments and store reviews.

## 7. Threats and lessons for a new entrant

### Takeaway
Do not attack the middle: Hevy is cheaper, broader and faster than a new team can be.

### Inferences
- **Highest threats:** Hevy (price floor, weekly releases, openness); Liftoff and Symmetry (young beginners); Lyfta (Android, international); Strong (search).
- **Lessons:**
  1. A generous free tier is positioning (Hevy, Lyfta, RepCount, StrengthLog); retroactive paywalls cost reputation (JEFIT) and recent reviews (StrongLifts, Stronger; note 14).
  2. Sell the thinking, not the notebook: Alpha Progression earns 4.92 charging for recommendations while logging stays free.
  3. Distribution decides: social loops (Hevy), creators (Liftoff, Symmetry), coach content (Boostcamp), an existing audience (MacroFactor), content search (StrengthLog, JEFIT).
  4. Ship both platforms properly or one; a neglected second platform drags ratings (Setgraph, Strong).
  5. Add social and AI as opt-in layers (StrengthLog's template).
  6. Expect ranks, year-in-review and Live Activities to be assumed.
