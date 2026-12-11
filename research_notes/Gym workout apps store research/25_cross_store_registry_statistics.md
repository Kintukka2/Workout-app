# Cross-store registry and statistics: gym / strength workout apps on the App Store and Google Play (store data as of 11 December 2026)

Ratings, installs, scores, chart ranks and prices are **store-reported** (harvested 11 Dec 2026). Matches, canonical segments, the footprint score, shares, cohorts and skew labels are **my inference**, built on the harvesters' segments and tiers. iOS rating counts are per storefront (US unless stated); Google Play installs and ratings are worldwide, so the two are never added or compared directly. Data: `research_data/Gym workout apps store research/cross_store/`; scripts `scripts/xs_*`; charts `reports/figures/` (12 PNG + `captions.md`).

## Key findings

- **Registry**: 287 products; 175 on both stores (168 verified, 7 probable matches), 84 only on iOS, 28 only on Android as far as the data shows. 223 form the gym / strength set: 78 trackers, 32 AI planners, 106 programs / coaching, 7 gym variants of mass-market publishers (marked *).
- **Top 50** (mean of the app's share of iOS US ratings and of Play installs): Muscle Booster*, Nike Training Club, FitOn, Freeletics, Fitbod, BODi, Ladder, Gymverse*, Hevy lead. The 50 hold 83% of the set's iOS US ratings and 90% of its Play installs; 43 are on both stores.
- **Scale by store**: five iOS apps have 233K–299K US ratings (BODi, Fitbod, Nike Training Club, FitOn, Ladder), the three largest trackers about 108K each. On Play Muscle Booster has 52.7M installs, Freeletics 38.9M; five trackers sit at 9–12M.
- **Concentration**: the top 5 hold 71% of iOS tracker ratings and 58% of Play tracker installs (AI planners 74% and 86%); 93% of iOS trackers have under 100 US ratings.
- **The tail is new**: 2026 releases are 49.5% of iOS gym-segment apps (37.4% on Play) with 0.5% of iOS US ratings (1.3% of Play ratings). The top 50's median first-release year is 2017.
- **Platform skew**: 15 of 31 dual-store trackers are far stronger on Play and 1 on iOS; 15 of 65 programs / coaching apps are far stronger on iOS and 7 on Play. Extremes: Symmetry, Gym WP, BodBot, Lyfta (Play); FitnessAI, SHRED, Alive, Fitbod, BODi (iOS).
- **Missing from a store**: no Play listing surfaces for Ladder, SmartGym or ALO Wellness Club; FitNotes is Android-only and MadMuscles's iOS listing is dead; no iOS listing was found for FitAI or BG.Studio's tracker (9–11M installs).
- **Search**: Fitbod (47 of 67 keywords), Strong (34), Hevy (28) lead on iOS; Hevy and Leap's Home Workout (36 each) on Play. Ten apps hold 32.5% (iOS) and 30.1% (Play) of generic top-10 slots.
- **Grossing**: 73 gym / strength apps hold a grossing rank (47 iOS, 56 Play, 30 both). Best positions: Ladder #2 (iOS US, CA), Befit #3 (Play BR), Muscle Monster #3 (Play IN), STNDRD #5, MCI #6, The Body Coach #6, Sweat #7.
- **Free versus grossing**: trackers, AI planners, programs / coaching and niche-discipline apps (the four segments notes 01 and 02 count) hold 27 of 250 top-50 free slots but 45 of 250 grossing slots on iOS (10.8% vs 18.0%), 16 vs 41 on Play (6.4% vs 16.4%); grossing exceeds free in all 12 store-country lists.
- **Newcomers**: of 2,250 iOS and 125 Play gym-segment apps released since January 2025, 14 and 6 gather 100+ ratings a month. Leaders: Symmetry (22.2K Play ratings a month), Arise* (14.3K), Gymtone (10.5K); on iOS Arise* (1,034 US ratings a month), MacroFactor Workouts (474), Symmetry (408).
- **Money and ratings**: paid upfront is 2.6% (Play) and 1.3% (iOS) of gym-segment apps; 79% of Play listings offer IAP, 15% carry ads (mass-market 59%). Median rating: 4.75 iOS, 4.57 Play.
- **Cross-checks**: notes 01 and 02 differ in tiers, chart and search depth, "core" and publisher rules; 21 of 121 products classified by both carry different segments, 69 different tiers; three of note 02's "no same-publisher iOS app" cases do not hold.

## Method, files and cross-checks

- **Registry set**: tier 1–2 trackers, AI planners and programs / coaching apps (iOS 178, Play 98) plus the 40 largest mass-market apps per store: 218 iOS and 138 Play listings, 287 products. — `ios/ios_apps_master.csv`, `android/gp_apps_master.csv`, `cross_store/cross_store_registry.csv`
- **Matching** (`scripts/xs_01_match.py`): bundle id = package, shared id stem, website domain, developer or legal-entity name, brand in title, title similarity. 159 pairs automatic, 16 manual; 12 same-publisher pairs of different products rejected. — `cross_store/cross_store_match_table.csv`, `xs_match_decisions.csv`
- **Spot checks**: 210 requests (133 Play listing fetches, 27 Play searches, 48 iTunes lookups, 2 App Store pages) found 45 Play and 4 App Store listings outside the datasets. — `cross_store/spot_check_log.csv`, [Play listing](https://play.google.com/store/apps/details?id=com.skimble.workouts&hl=en&gl=us), [lookup](https://itunes.apple.com/lookup?bundleId=com.queimadiariaplay&country=br)
- **Canonical segment**: the single store label; on conflict the stronger evidence wins (manual override > name or publisher rule > description rule > fallback; ties to iOS). **Footprint score**: mean of the share of iOS US ratings and the share of Play installs inside the set; a missing store counts 0. **Skew**: Play ratings ÷ iOS ratings in five storefronts against the median of 118 dual-store apps (0.47); ≥4× is far stronger on Play, ≤¼ on iOS.
- **Files**: registry (129 columns; `cross_store_data_dictionary.csv`), `leaderboard_*.csv`, `leaderboards.md` (full tables), `stats_*.csv`, `stats_summary.json`, `crosscheck_segment_tier_conflicts.csv`. Charts: 01–02 top 25 per store, 03 keyword leaders, 04 free vs grossing, 05 chart composition, 06 release cohorts, 07 update recency, 08 ratings, 09 prices, 10 platform skew, 11 concentration, 12 newcomers.

Where notes 01 and 02 disagree or use different definitions:

- **Tiers**: iOS tier 1 starts at 50,000 ratings in any storefront, Play at 10M installs or 100K ratings; tier 2 at 2,000 ratings against 1M installs or 10K ratings. Of 121 products classified on both stores, 69 carry different tiers (26 are tier 2 on iOS, tier 1 on Play). iOS also promotes paid-chart apps with almost no ratings; Play has no usable paid chart. — `01_ios_app_store_landscape.md`, `02_google_play_landscape.md`, `crosscheck_segment_tier_conflicts.csv`
- **Segments**: 21 of 121 differ. Gymverse is mass-market on iOS (Fitness22 is on the iOS list of 24 high-volume publishers) and programs / coaching on Play (list of 20, without Fitness22); SHRED is AI planner / mass-market, Freeletics and Keep Trainer AI planner / programs, Arise mass-market / AI planner. "Gym / strength" chart and keyword shares therefore cover slightly different apps. — same files
- **"Core"**: note 01's is four segments (trackers, AI planners, programs / coaching, niche disciplines: 4,985 apps; top 10 hold 47% of ratings), note 02's adds mass-market home workout (606 apps; top 10 hold 60.6% of installs). On the four segments the top 10 hold 47.3% of iOS US ratings and 41.6% of Play installs. My registry set is narrower: three segments plus gym variants, without niche disciplines. — `stats_concentration.csv`
- **Charts**: iOS feeds stop at rank 100 (five storefronts); Play returns 200 free and 57–200 grossing apps (seven). Note 01's 8.6% of free vs 18.6% of grossing top-100 slots and note 02's 6.5% vs 19.5% of the US top 200 are not comparable; my recount reproduces both. — `stats_chart_composition.csv`
- **Search**: iOS ranks come from the iTunes Search API (median 191 results per keyword; 67 keywords in US, GB, AU), Play's from web search (median 29; five storefronts); Play's `keywords_top50` means "returned at all". — `ios/ios_keyword_rankings.csv`, `android/gp_keyword_rankings.csv`
- **Newcomers**: note 01 counts 396 (2025+ release with a US top-50 keyword rank or chart position), note 02 counts 74 (on a chart or in a core-keyword top 30); my leaderboard applies no visibility filter.
- **Android-to-iOS matches**: note 02 read an interim iOS file (10,192 apps; final 10,445). For the 138 Android registry apps I kept 95 results of `gp_android_vs_ios_match.csv`, re-pointed 16 (Leap's titles, Gym WP, GymDone), added 8 and rejected 19 (15 look-alikes by other publishers). Gym WP (id1524374229), GymDone (id1350534443) and Leap's gym planner (id1602190236; its seller, Leap Health Fitness Limited, is the legal name on Play) do have same-publisher iOS apps. — `cross_store_match_table.csv`
- **Coverage gap**: the Play universe holds only apps on charts or in the top 30 search results; 9 of the 45 Play listings found by spot check have 1M+ installs (Skimble 13.9M, V Shred 3.0M, Aaptiv 2.9M). — `spot_check_listings_gp.csv`

## Which 50 apps matter most, and how big is each on each store?

### Takeaway
A few free or cheap incumbents released before 2019 dominate both stores; programs / coaching brands are largest on iOS, mass-market gym variants and trackers on Play. Ranking by footprint is my convention; within-store ranks are in the CSV.

### Cited Findings
Top 50 by footprint score. Best ranks are Health & Fitness chart positions in any storefront. — [App Store lookup](https://itunes.apple.com/lookup?id=1041517543,464254577,1458862350&country=us), [Play listing](https://play.google.com/store/apps/details?id=com.hevy&hl=en&gl=us), `cross_store/leaderboard_top50_overall.csv`

| # | App | Seg | iOS US ratings | iOS best free / grossing | Play installs | Play ratings | Play best free / grossing | Top-10 keywords iOS / Play |
|---|---|---|---|---|---|---|---|---|
| 1 | Muscle Booster | MM* | 141K | – / 74 | 52.7M | 259K | 160 / 43 | 3 / 9 |
| 2 | Nike Training Club | PC | 284K | 72 / – | 29.1M | 372K | 111 / – | 6 / 16 |
| 3 | FitOn | PC | 283K | – / 73 | 10.5M | 97K | 171 / 73 | 1 / 0 |
| 4 | Freeletics | PC | 22K | – / 19 | 38.9M | 261K | 144 / 13 | 1 / 1 |
| 5 | Fitbod | AI | 292K | 34 / 15 | 5.0M | 32K | 43 / 11 | 47 / 16 |
| 6 | BODi | PC | 299K | – / 33 | 2.4M | 28K | – / 22 | 0 / 0 |
| 7 | Ladder | PC | 233K | 7 / 2 | – | – | – | 15 / – |
| 8 | Gymverse | MM* | 166K | – / 37 | 3.9M | 48K | 192 / 144 | 27 / 17 |
| 9 | Hevy | ST | 108K | 3 / 17 | 9.1M | 300K | 12 / 9 | 28 / 36 |
| 10 | Fitness & Bodybuilding (VGFIT) | MM* | 6,455 | – / – | 19.7M | 230K | – / – | 4 / 5 |
| 11 | Strong | ST | 109K | – / 31 | 4.4M | 43K | – / 48 | 34 / 18 |
| 12 | V Shred | PC | 108K | – / – | 3.0M | 11K | – / – | 0 / 0 |
| 13 | JEFIT | ST | 48K | – / – | 9.9M | 90K | – / 54 | 13 / 12 |
| 14 | Sweat | PC | 43K | – / 7 | 10.2M | 39K | 181 / 8 | 2 / 2 |
| 15 | Workout Trainer (Skimble) | AI | 7,676 | – / – | 13.9M | 98K | – / – | 2 / 0 |
| 16 | Liftoff | ST | 107K | 29 / 36 | 2.3M | 108K | 28 / 34 | 11 / 6 |
| 17 | Gym Workout Planner (Leap) | MM* | 1,433 | – / – | 14.1M | 237K | 104 / – | 4 / 19 |
| 18 | Fitness Online | PC | 38K | 55 / 62 | 9.6M | 83K | – / 24 | 17 / 14 |
| 19 | BodBot | AI | 2,913 | – / – | 12.5M | 76K | 129 / 33 | 1 / 8 |
| 20 | Pro Gym Workout (FitCraft) | ST | 4,522 | – / – | 11.8M | 80K | – / – | 0 / 0 |
| 21 | StrongLifts 5x5 | ST | 77K | – / – | 2.4M | 101K | – / 90 | 5 / 2 |
| 22 | BG.Studio Gym Tracker | ST | – | – | 11.2M | 66K | 16 / – | – / 0 |
| 23 | Gym WP | ST | 2,349 | – / – | 10.2M | 142K | 62 / 12 | 0 / 5 |
| 24 | Keep Trainer | AI | 14K | – / – | 8.6M | 110K | – / – | 0 / 0 |
| 25 | Aaptiv | PC | 58K | – / – | 2.9M | 11K | – / – | 0 / 0 |
| 26 | Muscle Monster | AI | 12K | – / – | 8.1M | 102K | 71 / 3 | 1 / 10 |
| 27 | FitAI (Social Tech) | AI | – | – | 9.4M | 488K | 78 / 36 | – / 15 |
| 28 | FitnessAI | AI | 56K | – / – | 99K | 1,377 | – / – | 10 / 3 |
| 29 | Lyfta | ST | 7,749 | 7 / 35 | 5.3M | 66K | 6 / 15 | 3 / 17 |
| 30 | Alive (W. Simmons) | PC | 45K | – / 42 | 148K | 959 | – / 114 | 3 / 0 |
| 31 | Playbook | PC | 38K | – / – | 519K | 12K | – / – | 0 / 1 |
| 32 | MadMuscles | MM* | – | – | 4.9M | 121K | – / 105 | – / 0 |
| 33 | SHRED | AI | 41K | – / – | 128K | 2,005 | – / – | 9 / 1 |
| 34 | Arise | MM* | 21K | – / – | 2.3M | 286K | 76 / 17 | 0 / 0 |
| 35 | Centr | PC | 21K | – / 14 | 2.2M | 17K | – / 21 | 1 / 0 |
| 36 | FITTR | PC | 2,422 | – / – | 4.0M | 21K | 169 / – | 0 / 0 |
| 37 | FitNotes | ST | – | – | 4.2M | 32K | 185 / – | – / 12 |
| 38 | Zing AI | AI | 31K | – / – | 620K | 8,635 | – / – | 4 / 2 |
| 39 | Bodybuilding.com | PC | 29K | – / – | 771K | 8,425 | – / 126 | 2 / 1 |
| 40 | ALO Wellness Club | PC | 35K | 69 / – | – | – | – | 0 / – |
| 41 | SmartGym | AI | 35K | – / – | – | – | – | 8 / – |
| 42 | Symmetry | ST | 7,436 | 72 / 99 | 3.0M | 405K | 91 / 148 | 0 / 2 |
| 43 | FitProSport | PC | 50 | – / – | 3.3M | 36K | – / – | 0 / 0 |
| 44 | Personal Virtual | PC | 49 | – / – | 3.1M | 10K | 172 / – | 0 / 0 |
| 45 | GymDone | ST | 386 | – / – | 3.0M | 11K | – / – | 0 / 14 |
| 46 | BTFIT | PC | 308 | – / – | 3.0M | 13K | – / – | 1 / 0 |
| 47 | Gymondo | PC | 901 | – / 48 | 2.9M | 25K | 150 / 19 | 0 / 0 |
| 48 | TRX | PC | 21K | – / – | 560K | 5,642 | – / – | 0 / 0 |
| 49 | Muscle & Motion | PC | 7,806 | – / – | 1.9M | 20K | – / – | 2 / 2 |
| 50 | Stronger | ST | 18K | – / – | 649K | 12K | – / – | 6 / 1 |

- The gym / strength set totals 3.47M iOS US ratings, 401.8M Play installs and 5.20M Play ratings; the top 50 are 21 programs / coaching, 13 trackers, 10 AI planners and 6 gym variants. — `cross_store/stats_summary.json`
- Per segment (top 25 each in `leaderboards.md`): the ten leaders of each gym segment are the first ten rows marked ST, AI and PC above. Largest mass-market apps: BetterMe (716K US ratings; 46.0M installs), Leap's Home Workout (132K; 304.9M), Workout for Women by Fast Builder (533K; 2.2M). — `cross_store/leaderboard_top25_by_segment.csv`
- Search, US top-10 placements of 67 keywords: iOS Fitbod 47, Strong 34, Hevy 28, Gymverse 27, Home Workout (Leap) 19, Fitness Online 17, Ladder 15, Workout for Women (Fast Builder) 15, RepCount 13, JEFIT 13; Play Hevy 36, Home Workout (Leap) 36, Leap's gym planner 19, Strong 18, Gymverse 17, Lyfta 17, Nike Training Club 16, Fitbod 16, FitAI 15, Fitness Online 14, GymDone 14. Rank-1 counts: Fitbod 10 and Strong 8 on iOS; Hevy 7 and Home Workout 7 on Play. — [Play search](https://play.google.com/store/search?q=workout%20tracker&c=apps&hl=en&gl=us), `cross_store/leaderboard_search_visibility.csv`
- Generic top-10 slots by segment are alike on both stores: trackers 29% / 29%, mass-market 22% / 22%, AI planners 17% / 12%, programs 11% / 15%; apps released since 2025 hold 17.5% (iOS) and 15.5% (Play). — `cross_store/stats_summary.json`
- Grossing ranks in US / GB / AU / CA / DE on iOS, then on Play with IN / BR added (all 73 apps in `leaderboard_top_grossing.csv`): — [iOS US grossing feed](https://itunes.apple.com/us/rss/topgrossingapplications/limit=200/genre=6013/json), [Play charts](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=us)

| App | iOS | Google Play |
|---|---|---|
| Ladder | 2 / 12 / 6 / 2 / 76 | no listing |
| STNDRD | 12 / 89 / 5 / 5 / – | 117 / – / – / – / – / – / – |
| Hevy | 34 / 17 / 18 / 23 / 34 | 20 / 14 / 14 / 13 / 23 / 12 / 9 |
| Fitbod | 24 / 22 / 24 / 15 / – | 11 / 33 / 23 / 11 / – / – / 28 |
| Sweat | 28 / 25 / 7 / 14 / 35 | 50 / 28 / 8 / 29 / – / – / – |
| Gravl | 52 / 70 / 61 / 53 / – | 12 / 24 / 13 / 21 / – / – / 49 |
| Lyfta | – / 84 / 46 / 35 / 55 | 40 / 38 / 15 / 17 / 58 / 46 / – |
| Strong | 55 / 31 / 32 / 62 / 67 | 77 / 55 / 48 / 50 / 83 / – / – |
| Liftoff | 36 / 44 / 36 / 51 / 81 | 45 / 66 / – / 34 / – / – / – |
| The Body Coach | – / 6 / – / – / – | – / 7 / – / – / – / – / – |
| MCI | – / – / – / – / 6 | – / – / – / – / 10 / – / – |
| Befit; Muscle Monster | not ranked | BR 3; IN 3 and BR 45 |

- Price model of the top 50: 34 free with IAP and no ads, 10 free with ads and IAP, 3 with neither (Nike Training Club and FitNotes are free; Personal Virtual's billing is not on its listing), 3 iOS-only with IAP. US median monthly / annual price: trackers $9.99 / $49.00, AI planners $15.49 / $79.99, programs $18.49 / $109.99 (pricing-matrix segments; 49 registry apps carry a matrix row). — `pricing/pricing_matrix.csv`, `cross_store/chart_price_points.csv`

### Inferences
- A new tracker faces three iOS incumbents near 108K US ratings and five Play incumbents near 10M installs; Hevy is the only tracker in both groups.
- Mass-market publishers reach gym keywords at scale on Play (Leap's gym planner: 19 top-10 keywords, 14.1M installs) but barely on iOS (1,433 US ratings).

### Gaps
- Footprint weighs the stores equally and uses lifetime counters; active users and revenue are not on the listings.
- Play figures for 45 products come from one listing fetch each, without chart or keyword history.

## How concentrated is each segment, and how long is the tail?

### Takeaway
Every segment is winner-take-most on both stores, AI planners most of all. The tail is long, new and unrated; leaders are old and updated constantly.

### Cited Findings
Whole store universes, all tiers (iOS: apps available in the US storefront). — [App Store lookup](https://itunes.apple.com/lookup?id=1041517543,464254577,1458862350&country=us), [Play listing](https://play.google.com/store/apps/details?id=je.fit&hl=en&gl=us), `cross_store/stats_concentration.csv`

| Segment | iOS apps | Top 5 / 10 / 20 share of US ratings | Apps holding 80% | Under 100 ratings | Play apps | Top 5 / 10 / 20 share of installs | Apps holding 80% | Under 10K installs |
|---|---|---|---|---|---|---|---|---|
| Strength tracker | 1,468 | 71% / 82% / 90% | 10 | 93% | 127 | 58% / 78% / 95% | 11 | 55% |
| AI planner | 568 | 74% / 87% / 96% | 7 | 90% | 55 | 86% / 98% / 100% | 5 | 58% |
| Programs / coaching | 1,601 | 60% / 71% / 81% | 19 | 85% | 88 | 65% / 80% / 94% | 11 | 30% |
| Mass-market | 795 | 49% / 65% / 79% | 21 | 68% | 117 | 50% / 73% / 90% | 13 | 16% |

- Fitbod alone holds 47.5% of iOS AI-planner ratings. The 20th tracker has 3,390 US ratings on iOS and 591K installs on Play; the 50th has 586 and 19K. — `cross_store/stats_concentration.csv`
- Cohorts (three gym segments): apps first released by 2018 are 7.7% of iOS apps with 70.2% of US ratings, and 16.7% of Play apps with 72.1% of installs. 2026 releases: 1,799 iOS apps (49.5%; trackers 67%) and 101 Play apps (37.4%). 2025 releases hold 17.0% of Play ratings (Symmetry, Arise) but 1.3% of iOS US ratings. — `cross_store/stats_release_cohorts.csv`
- Update recency, tier 1–2 gym-segment apps: updated within 30 days 60.8% on iOS and 70.4% on Play, within 90 days 77.8% and 85.7%. Mass-market on iOS: 35.2% untouched for over two years. For dual-store apps the two listings' update dates differ by a median 3.5 days. — `cross_store/stats_update_recency.csv`
- Monetisation, Play gym-segment apps (270): 2.6% paid upfront, 78.9% IAP, 14.8% ads (trackers 15.0%, AI planners 5.5%, programs 20.5%; mass-market 59.0%). iOS: 1.3% paid upfront; 88% of 178 gym / strength registry listings parsed show an IAP flag. — `cross_store/stats_monetisation.csv`, `ios_listing/ios_listing_teardown.csv`
- Average rating (apps with 50+ ratings): iOS median 4.75, 84% at 4.5+ (512 apps); Play median 4.57, 64% at 4.5+ (132 apps). By segment, iOS / Play means: trackers 4.71 / 4.57, AI planners 4.71 / 4.50, programs 4.63 / 4.35, mass-market 4.69 / 4.57. In 123 dual-store pairs the iOS US average is higher 89% of the time (mean 4.77 vs 4.40). — `cross_store/stats_rating_by_segment.csv`

### Inferences
- With the top 10 holding 80% of tracker ratings, rating volume is the moat; a 4.7 average differentiates nobody.
- Play's lower programs / coaching scores (15.8% below 4.0) point to weaker Android ports of iOS-first brands (Bodybuilding.com 1.21, V Shred 3.67, Aaptiv 3.63).

### Gaps
- The universes are built differently (200 search results on iOS, 30 on Play), so tail lengths are not comparable; only shares are.
- iOS IAP flags cover parsed listings only; ads are not flagged on the App Store.

## Which apps over- or under-perform on one platform, and which notable apps are missing from a store?

### Takeaway
The median dual-store app has 0.47 Play ratings per iOS rating (five storefronts). Trackers and Play-first AI planners sit far above it, US creator and coaching brands far below.

### Cited Findings
- Of 118 dual-store apps (100+ ratings each side), 31 are far stronger on Play, 19 on iOS, 68 balanced; 20 of the 31 come from developers outside the five iOS storefronts, whose home-market iOS ratings are not in the data. — `cross_store/stats_platform_skew.csv`
- Far stronger on Play (Play ratings vs iOS US ratings): Symmetry 405K vs 7,436; Gym WP 142K vs 2,349; BodBot 76K vs 2,913; Skimble 98K vs 7,676; Pro Gym Workout 80K vs 4,522; Muscle Monster 102K vs 12K; Lyfta 66K vs 7,749; Leap's gym planner 237K vs 1,433; Gravl and Planfit at 4.7×. — [Play listing Symmetry](https://play.google.com/store/apps/details?id=club.symmetry.application&hl=en&gl=us), same file
- Far stronger on iOS: FitnessAI 56K vs 1,377; Alive 45K vs 959; SHRED 41K vs 2,005; Fitbod 292K vs 32K; BODi 299K vs 28K; V Shred 108K vs 11K; Trainwell, Future, Daily Burn, Setgraph. — [App Store page FitnessAI](https://apps.apple.com/us/app/id1446224156), same file
- Balanced: Hevy (300K vs 108K; 3.2× the median), JEFIT, Liftoff, Nike Training Club; Strong (43K vs 109K) and Gymverse sit at half the median. Top-10 keywords, iOS vs Play: Fitbod 47 vs 16, Strong 34 vs 18, Hevy 28 vs 36, Lyfta 3 vs 17. — `cross_store/cross_store_registry.csv`
- No Play listing: Ladder (233K US ratings, #2 US grossing), SmartGym (35K), ALO Wellness Club (35K; four searches), Full Fitness, Top Challenger. Peloton Strength+ reached Play in August 2026 (8,029 installs against 17K iOS US ratings). — [Play search "ladder"](https://play.google.com/store/search?q=ladder&c=apps&hl=en&gl=us), [Play listing Peloton Strength+](https://play.google.com/store/apps/details?id=com.peloton.draper&hl=en&gl=us), `cross_store/spot_check_log.csv`
- No App Store listing: FitNotes (4.2M installs; site links only to Play), MadMuscles (4.9M; iOS id returns 404), FitAI (9.4M installs, 488K ratings), BG.Studio Gym Tracker (11.2M), GymRun (2.2M): lookups by package id are empty. Queima Diária has 53,790 ratings in the Brazilian App Store against 1,073 in the US. — `pricing/pricing_matrix.csv`, [lookup BR](https://itunes.apple.com/lookup?bundleId=com.queimadiariaplay&country=br)
- In the gym / strength set 138 products are on both stores, 70 iOS-only (5 backed by a search, 26 by a failed package guess, 39 unchecked) and 15 Android-only (3 confirmed). — `cross_store/cross_store_registry.csv`

### Inferences
- Free logging-first trackers win Android volume; paid AI planning and creator programs monetise iOS first and port late or weakly.
- Symmetry's 405K Play ratings on 3.0M installs suggest aggressive rating prompts rather than a larger audience.

### Gaps
- "iOS-only" is unverified for 65 smaller apps; Play ids often differ from bundle ids.
- An unverified possible iOS sibling of FitAI (id1665617526, another Turkish publisher) was not merged.

## Which newcomers since 2025 are gaining fastest?

### Takeaway
Very few 2025–26 releases gather ratings at pace, and the fastest do so on Play.

### Cited Findings
- iOS, US ratings per month of life: Arise* 1,034 (20,996 ratings; April 2025), MacroFactor Workouts 474 (5,181; January 2026), Symmetry 408 (7,436; June 2025), uFit AI 317, HealthMeter 262, Gymdex 216, Thelo 200, Gymtone 181, Liftly 160, Befit 135. — [lookup](https://itunes.apple.com/lookup?id=6474446718,6737156524&country=us), `cross_store/leaderboard_newcomers.csv`
- Play, worldwide ratings per month: Symmetry 22,234 (405K; June 2025), Arise* 14,254 (286K), Gymtone 10,513 (49,739 in under five months), Befit 930 (1.9M installs; #3 grossing in Brazil), MacroFactor Workouts 343; nothing else above 300. — [Play listing Gymtone](https://play.google.com/store/apps/details?id=gymtone.ai.android&hl=en&gl=us), same file
- Volume: 2,250 iOS gym-segment apps released since January 2025 hold 81K US ratings, 52% have none and 12 have 1,000+; 125 Play apps hold 764K ratings and 8.4M installs, 4 have 10,000+ ratings. — `cross_store/stats_summary.json`
- Mass-market newcomers rise on charts instead: DayClass (11.5K iOS US ratings in six months; Play free #10 in Brazil), Yolo Fitness (Play free #21). — same file

### Inferences
- The newcomers with traction bring a hook (Arise's game layer) or an existing audience (MacroFactor); plain trackers released in 2026 stay near zero.

### Gaps
- Ratings per month is a lifetime average, not current velocity; relaunches under a new id look new.

## What do the charts say about the share of gym / strength apps among top free versus top grossing?

### Takeaway
Gym / strength apps are a minor share of downloads and a clearly larger share of revenue ranks on both stores, in every storefront.

### Cited Findings
Trackers, AI planners, programs / coaching and niche-discipline apps (each store's own labels) in the Health & Fitness charts. — [iOS US free feed](https://itunes.apple.com/us/rss/topfreeapplications/limit=200/genre=6013/json), [Play charts GB](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=gb), `cross_store/stats_chart_composition.csv`

| Storefront | iOS free top 50 / 100 | iOS grossing top 50 / 100 | Play free top 50 / 100 | Play grossing top 50 / 100 |
|---|---|---|---|---|
| US | 6 / 9 | 7 / 20 | 4 / 8 | 7 / 21 |
| GB | 3 / 7 | 12 / 19 | 2 / 3 | 9 / 18 |
| AU | 7 / 11 | 11 / 19 | 5 / 8 | 8 / 10 of 65 |
| CA | 7 / 9 | 8 / 18 | 3 / 8 | 10 / 10 of 57 |
| DE | 4 / 7 | 7 / 17 | 2 / 6 | 7 / 15 |
| IN | – | – | 2 / 4 | 6 / 7 of 68 |
| BR | – | – | 3 / 7 | 12 / 13 of 89 |

- Five shared storefronts, top 50: iOS 27 free vs 45 grossing slots of 250; Play 16 vs 41 (without niche disciplines 25 vs 45 and 13 vs 41). Top 100: iOS 43 vs 93 of 500; Play 33 of 500 vs 74 of 422. US top 200 on Play: 13 free, 39 grossing. — same file
- Segment mix, US top 100: iOS free 4 trackers, 2 AI planners, 2 programs; iOS grossing 14 programs, 4 trackers, 2 AI planners; Play free 4 trackers, 3 AI planners, 8 mass-market; Play grossing 8 trackers, 7 programs, 4 AI planners. — same file
- Countries: iOS rating counts relative to the US are GB 14.9%, CA 13.9%, DE 10.2%, AU 9.2% for gym-segment apps (trackers: GB 21.1%). 21 gym / strength registry apps have their largest iOS storefront abroad: Gymondo (DE 72,092 vs US 901), Freeletics (DE 53,163), Fiit and The Body Coach (GB about 40K), Alpha Progression (DE). — [lookup DE](https://itunes.apple.com/lookup?id=1011796416&country=de), `cross_store/stats_country_rating_ratios.csv`
- Charts are national: apps shared with the US free top 100 are CA 55, AU 46, GB 41, DE 24 on iOS and CA 61, AU 48, GB 45, DE 29 on Play. Hevy's free rank is 25 / 6 / 9 / 3 / 15 on iOS (US / GB / AU / CA / DE) and 46 / 22 / 12 / 23 / 39 on Play. — `cross_store/stats_country_differences.csv`

### Inferences
- Subscriptions carry this category: programs dominate iOS grossing, while Play grossing is spread across trackers and AI planners (Fitbod #11, Gravl #12, Hevy #20 in the US).
- GB, AU and CA behave like the US with Hevy stronger; Germany has its own leaders (MCI, Freeletics, Gymondo, Alpha Progression) on both stores.

### Gaps
- One snapshot (11 Dec 2026); iOS ranks 101–200 and Play paid charts are unavailable.
