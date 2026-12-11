# Google Play landscape: gym / strength-training workout apps (store data as of 11 Dec 2026)

Harvested from Google Play on 11 Dec 2026, 06:58–07:27 UTC, with `google-play-scraper` 10.1.4. Installs, ratings and scores are **store-reported**. Segments, tiers, chart classes and the iOS cross-check are **my inference** (ordered text rules plus 121 documented overrides). Data: `research_data/Gym workout apps store research/android/gp_*`; scripts: `.../scripts/gp_*.mjs`.

## Key findings

- **Dataset**: 2,046 unique apps (909 on Health & Fitness charts, 807 in keyword results). 778 are relevant to gym / strength / workout training; 606 are consumer training apps ("core": 127 strength trackers, 55 AI planners, 88 programs/coaching, 117 home workout, 219 niche tools).
- **Paid charts are almost empty**: H&F top paid returned 2 apps in the US, 8 in India, none elsewhere. Top grossing returned 200 in the US and 57–120 elsewhere. Web search returned at most 30 apps in 334 of 335 queries.
- **Gym/strength is small on free charts, larger on grossing**: 13 of the US free top 200 (6.5%) against 39 of the grossing top 200 (19.5%). Health/medical apps take 16 of the US free top 50.
- **Best US ranks**: free — Liftoff #28, Lyfta #31, Fitbod #43, Hevy #46; grossing — Fitbod #11, Gravl #12, Hevy #20. None is in the overall US top 200.
- **Keyword reach**: Hevy is top 10 for 36 of 67 US keywords, level with Leap Fitness's Home Workout. Leap Fitness holds 81 of 588 generic top-10 slots (14%) and rank 1 on 15 of 59 generic keywords.
- **Installs are concentrated**: core apps sum to 2.24B installs; Leap Fitness has 1.28B (57%), the top 10 publishers 80%, Hong Kong-registered publishers 68%.
- **The gym/strength subset is far smaller**: 489 apps, 376M installs, none above 39M; Hevy, JEFIT, Gym WP and FitAI sit at 9–10M.
- **Long tail and a 2026 flood**: 277 of 606 core apps show under 10k installs; 229 (38%) were first released in 2026, with median installs of 96.
- **Monetisation**: 76% offer in-app purchases, 29% carry ads (home workout 59%, trackers 15%, AI planners 5%), 14 are paid upfront. Median top IAP price is $59.99.
- **Ratings**: mean score 4.51, 65% at 4.5 or higher; median ratings per install 1.07%, with Symmetry (13.3%) and Arise (12.5%) far above.
- **Platform skew**: FitNotes, Leap's gym tracker, FitAI, GymDone and Gym WP have no same-publisher app in the project's iOS dataset. Fitbod and Strong are stronger on iOS; Ladder is absent from Play.
- **Newcomers**: 74 apps released since January 2025 already chart or rank top 30 on a core keyword; 7 have 1M+ installs. New apps fill long-tail results (22 of 30 for "rep counter") but none of the results for 15 head terms such as "gym log".
- **Countries**: keyword results are near-identical across US/GB/AU/CA/DE (84–88% top-10 overlap); charts are national (GB shares 45 of its free top 100 with the US, DE 29, IN 22, BR 26).

## Collection, coverage and files

- Calls: `list` (H&F top free / paid / grossing for us, gb, au, ca, de, in, br; overall for us), `search` (67 keywords × us, gb, au, ca, de; `num: 50`, `lang: 'en'`), `app` (US storefront). Throttled to 2.2–2.5 requests/s; three searches hit HTTP 429 and succeeded on retry; no call failed.
- Times (UTC): charts 06:58, searches 06:58–07:01, listings 07:02–07:18, second chart snapshot 07:26 (same list sizes ±1, 48–50 of the same top 50 apps). Per-call times are in `gp_collection_log.csv`.
- One app had no listing anywhere; four were fetched from GB or BR after a US 404.
- Only the developer's country is kept from listing contact details; addresses, e-mails and phone numbers are removed from the raw cache and never reach the datasets.
- The rating count is identical across storefronts; score and histogram are storefront-specific (checked on Hevy and Strong). Scores here are US values.

| File | Rows | Content |
|---|---|---|
| `gp_charts.csv` | 2,627 | country, collection, scope, rank, app_id, title, developer |
| `gp_keyword_rankings.csv` | 8,142 | country, keyword, rank, app_id, title, developer |
| `gp_apps_master.csv` / `.json` | 2,046 | 70 fields; JSON adds description, recent changes, all ranks |
| `gp_universe.csv` | 778 | segment, tier, installs, ratings, ranks, dates |

Supporting files: `gp_charts_top50_classified.csv` (710 rows), `gp_keyword_top10.csv` (3,344), `gp_chart_composition.csv`, `gp_newcomers.csv` (74), `gp_android_vs_ios_match.csv` (206), `gp_collection_log.csv` (383), `gp_keywords.csv` (67), `gp_data_dictionary.csv` (column meanings) and `gp_universe_stats.json` (every aggregate quoted here).

## Which apps hold the H&F top charts, and what share is gym or strength?

### Takeaway
Free charts are led by health trackers, wearables, step-reward and nutrition apps. Gym/strength apps hold 4–10% of free lists and 12–24% of grossing top 50s.

### Cited Findings
Apps in the top 50 / 100 / 200 (grossing: top 50 / all returned). Gym-strength = tracker + AI planner + programs + niche. — [Play H&F charts](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=us) (change `gl`), `gp_chart_composition.csv`

| Country | Free: gym-strength | Free: home workout | Free: gym chain / club software | Free: health-medical | Grossing returned | Grossing: gym-strength | Grossing: home workout | Grossing: nutrition | Grossing: mind-sleep |
|---|---|---|---|---|---|---|---|---|---|
| US | 4 / 8 / 13 | 4 / 8 / 14 | 2 / 3 / 11 | 16 / 40 / 75 | 200 | 7 / 39 | 2 / 11 | 14 / 38 | 10 / 41 |
| GB | 2 / 3 / 14 | 1 / 5 / 11 | 5 / 5 / 12 | 20 / 37 / 78 | 120 | 9 / 18 | 1 / 4 | 13 / 19 | 7 / 23 |
| AU | 5 / 8 / 19 | 3 / 7 / 15 | 3 / 8 / 13 | 14 / 31 / 64 | 65 | 8 / 10 | 1 / 1 | 11 / 13 | 11 / 13 |
| CA | 3 / 8 / 20 | 5 / 8 / 16 | 1 / 3 / 8 | 15 / 37 / 64 | 57 | 10 / 10 | 1 / 1 | 10 / 11 | 8 / 10 |
| DE | 2 / 6 / 16 | 1 / 5 / 9 | 3 / 8 / 10 | 27 / 43 / 81 | 105 | 7 / 16 | 3 / 6 | 10 / 21 | 11 / 19 |
| IN | 2 / 4 / 10 | 2 / 6 / 21 | 1 / 2 / 2 | 23 / 40 / 74 | 68 | 6 / 7 | 2 / 3 | 8 / 10 | 10 / 15 |
| BR | 3 / 7 / 16 | 5 / 16 / 29 | 7 / 12 / 19 | 20 / 33 / 64 | 89 | 12 / 13 | 4 / 5 | 8 / 17 | 7 / 12 |

- US top free 1–10: AHEALTH, Health Care – Heart & Sleep, Chair Workout at Home, Planet Fitness, healow, two blood-pressure trackers, BitePal, CurioArc, Yuka. — [Play charts US](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=us), `gp_charts.csv`
- US top grossing 1–12: Google Health (Fitbit), MyFitnessPal, Strava, Finch, AllTrails, Flo, Calm, MacroFactor, BitePal, Lose It!, Fitbod, Gravl. — same source
- Training apps in the US free top 50: Chair Workout at Home #3, Liftoff #28, Muscle Builder #29, Lyfta #31, DayClass #34, HIIT Workout for Men Lite #35, Fitbod #43, Hevy #46. In the grossing top 50: Fitbod #11, Gravl #12, Hevy #20, BODi #22, BetterMe #23, Lyfta #40, Muscle Booster #43, Liftoff #45, Sweat #50. — `gp_charts_top50_classified.csv`
- Top paid H&F returned White Noise and QZ Fitness in the US; India's eight include FitNotes Supporter, Couch to 5K and Stark Kettlebell. — [Play charts IN](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=in), `gp_charts.csv`
- Overall US top 200: eight H&F apps on grossing (Fitbit #68 highest), two on free; none is a training app. — `gp_universe_stats.json`

### Inferences
- Gym/strength apps hold more of the grossing top 50 than of the free top 50 in every storefront (US 7 vs 4, GB 9 vs 2, CA 10 vs 3, BR 12 vs 3): they monetise above their download rank.
- The best-ranked gym-chain app beats the best-ranked tracker on the free chart in US, GB, AU, DE and BR (Planet Fitness #4 vs Liftoff #28 in the US), but not in CA or IN.

### Gaps
- No paid-app ranking can be built (empty or near-empty lists in both snapshots); grossing lists outside the US stop at 57–120 apps.

## Who ranks for each keyword, who is most visible, who ranks on brand terms?

### Takeaway
About a dozen apps occupy most first screens: Hevy and Leap Fitness lead, then Strong, Gymverse, Lyfta, Nike Training Club, Fitbod and FitAI. Brand searches list competitors directly under the owner.

### Cited Findings
US top 10 for 11 core keywords (results returned in brackets; all 67 are in the CSV). — [Play search, e.g. "gym log"](https://play.google.com/store/search?q=gym%20log&c=apps&hl=en&gl=us), `gp_keyword_top10.csv`

| Keyword | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| gym workout (30) | Leap Gym Tracker | Gymverse | Home Workout | Fitness Online | GymDone | FitAI | Hevy | Gym Exercises (AF X) | Muscle Monster | Planfit |
| gym (30) | Leap Gym Tracker | Gymverse | Hevy | Home Workout | Liftoff | Planet Fitness | Symmetry | GymDone | Fitness Online | Gym WP |
| workout (30) | Home Workout | Six Pack 30 Days | Lose Weight Women | Lose Weight Men | Google Fit | Hevy | Home Workout App (EZ) | Strava | Lose Belly Fat | GymDone |
| workout tracker (30) | Hevy | FitNotes | Strong | RepCount | Lyfta | Leap Gym Tracker | Google Fit | Home Workout | MapMyFitness | FitHero |
| gym log (9) | FitNotes | Hevy | Leap Gym Tracker | Lyfta | Strong | RepCount | Strive | FitAI | JEFIT | – |
| weight lifting (30) | Liftosaur | Hevy | Liftoff | Vigor | Home Workout | Fitbod | Strong | JEFIT | Dumbbell Workout | Nike TC |
| strength training (15) | Caliber | Muscle & Motion | Home Workout | Nike TC | Hevy | Strong | Gymverse | Dumbbell Workout | JEFIT | Muscle Booster |
| workout planner (13) | Hevy | Gymverse | Muscle Monster | FitAI | Home Workout | RepCount | Leap Gym Tracker | Planfit | Muscle Booster | FitNotes |
| bodybuilding (11) | Bodybuilding.com | Fitness & Bodybuilding | Home Workout | GymDone | Hevy | Muscle Booster | Fitness Online | Leap Gym Tracker | Fit in 28 Days | Gymverse |
| personal trainer (9) | Personal Training Coach | GymDone | Gravl | Nike TC | Personal Trainer – Gym Log | Trainerize | Home Workout | BodBot | Trainerfu | – |
| ai workout (30) | BodBot | FitAI | Zing | FitnessAI | Planfit | Gravl | GymStreak | AI Workout Log | FitCraft | Nike TC |

Leap Gym Tracker = Gym Workout Tracker: Gym Log; Home Workout, Six Pack, Lose Weight, Lose Belly Fat and Dumbbell Workout are also Leap Fitness apps. Fitness Online = Fitness App: Gym Workout Plan; GymDone = Gym Workout & Personal Trainer (Balanced); FitAI = Workout Planner Gym Log・Fit AI (Social Tech).

- Broadest visibility (top-10 placements out of 67 US keywords): Hevy 36, Home Workout 36, Leap Gym Tracker 19, Strong 18, Gymverse 17, Lyfta 17, Nike Training Club 16, Fitbod 16, FitAI 15, Fitness Online 14, GymDone 14, RepCount 13, FitNotes 12, JEFIT 12, Muscle Monster 10. Hevy is returned for 45 of the 67 keywords, Home Workout for 43. — `gp_apps_master.csv`
- US top-10 slots on the 59 generic keywords (588) by segment: trackers 171 (29%), home workout 131 (22%), programs 89 (15%), niche 79 (13%), AI planners 70 (12%). By publisher: Leap Fitness 81, Hevy 30, Strong 15, then Fitness22, Fitness Online, Balanced, Lyfta and Nike with 14 each. — `gp_universe_stats.json`
- Rank 1 on generic keywords: Home Workout 7, Hevy 6, Leap Gym Tracker 4, FitNotes 4 (gym log, workout log, gym diary, workout journal), Fitness Online 4, Google Fit 3, BodBot 3 (all three "ai …" terms). — `gp_keyword_top10.csv`
- Brand terms (US): each owner ranks 1 for strong, hevy, fitbod, jefit, stronglifts, boostcamp and caliber. Hevy is top 10 on five rival brands (jefit #2, boostcamp #3, caliber #4, stronglifts #5, fitbod #6); Home Workout and Fitbit on four; Lyfta, Gymverse and Fitbod on three. Lyfta is #4 and Strong #8 under "hevy". — [Play search "jefit"](https://play.google.com/store/search?q=jefit&c=apps&hl=en&gl=us), `gp_universe_stats.json`
- "ladder" returned no Health & Fitness app in any storefront; "ladder strength training" and "ladder workout app" (US) did not return the Ladder app either. — [Play search "ladder"](https://play.google.com/store/search?q=ladder&c=apps&hl=en&gl=us)

### Inferences
- "Top 50" cannot be measured on Play web search; `keywords_top50` means "returned at all".
- Short result lists (gym log 9, personal trainer 9, workout log 12) leave little room for a new entrant.

### Gaps
- These are logged-out web results; on-device results and paid placements are not captured. DE was searched with English terms only.

## What does the gym / strength universe look like?

### Takeaway
A few mass-market publishers own the installs; hundreds of small trackers, AI planners and calculators, most released in 2026, form the tail. The top in-app price usually sits between $20 and $100.

### Cited Findings
Universe by segment. — [Play listings, e.g. Hevy](https://play.google.com/store/apps/details?id=com.hevy&hl=en&gl=us), `gp_universe.csv`, `gp_universe_stats.json`

| Segment | Apps | Tier 1 / 2 / 3 | Sum max installs | Median installs | Mean score | Ads | IAP | Updated ≤90 days | Released 2025+ |
|---|---|---|---|---|---|---|---|---|---|
| strength_tracker | 127 | 13 / 29 / 85 | 79M | 7k | 4.58 | 15% | 78% | 83% | 72 |
| ai_planner | 55 | 8 / 7 / 40 | 54M | 3k | 4.48 | 5% | 91% | 91% | 33 |
| programs_coaching | 88 | 18 / 23 / 47 | 152M | 108k | 4.33 | 20% | 73% | 69% | 21 |
| massmarket_home_workout | 117 | 39 / 37 / 41 | 1.86B | 631k | 4.58 | 59% | 80% | 77% | 29 |
| niche_discipline | 219 | 6 / 26 / 187 | 90M | 3k | 4.52 | 29% | 70% | 71% | 126 |
| gym_chain_member | 75 | 15 / 32 / 28 | 126M | 87k | 4.20 | 8% | 5% | 73% | 14 |
| coaching_platform_b2b | 28 | 9 / 9 / 10 | 34M | 424k | 4.50 | 11% | 29% | 89% | 1 |
| wearable_platform_equipment | 19 | 16 / 1 / 2 | 4.69B | 53M | 3.77 | 16% | 47% | 89% | 0 |
| nutrition_adjacent | 19 | 7 / 2 / 10 | 313M | 893k | 4.43 | 32% | 84% | 79% | 6 |
| other_fitness | 31 | 18 / 4 / 9 | 981M | 14M | 4.57 | 48% | 81% | 97% | 5 |
| Core (first five) | 606 | 84 / 122 / 400 | 2.24B | 18k | 4.51 | 29% | 76% | 76% | 281 |

The bullets below cover the 606 core apps unless stated; source for all of them: [Play listings](https://play.google.com/store/apps/details?id=com.hevy&hl=en&gl=us) aggregated in `gp_universe_stats.json`.
- Installs: under 10k 277 apps, 10k–100k 107, 100k–1M 107, 1M–10M 78, 10M–100M 29, 100M+ 8; the top 10 apps hold 60.6% of the sum.
- Rating counts: none shown 285, under 1k 111, 1k–10k 93, 10k–100k 76, 100k–1M 36, 1M+ 5.
- Scores: mean 4.51, median 4.62, 64.8% at 4.5+, 8.7% below 4.0. Pooled histogram: 89.4% five-star, 5.6% four, 1.5% three, 0.7% two, 2.9% one.
- Ratings per install (apps with 10k+ installs): median 1.07%, quartiles 0.61–1.59%. Among 1M+ gym/strength apps: Symmetry 13.3%, Arise 12.5%, FitAI 5.2%, Liftoff 4.8%, Hevy 3.3%; Sweat and GymDone 0.4%.
- Monetisation: 592 free, 14 paid upfront ($0.99–$18.99), 461 with IAP, 173 with ads (130 both), 88 free with neither.
- IAP ranges (460 USD listings): median lowest item $4.54, median highest $59.99 (quartiles $19.99–$99.99); 37 apps list an item at $200+. Highest item: Hevy $74.99, Strong $99.99, Fitbod $179.99, JEFIT $359.99. — [Play listing Fitbod](https://play.google.com/store/apps/details?id=com.fitbod.fitbod&hl=en&gl=us)
- Release cohorts: 2015 or earlier 41 apps (198M installs), 2016–18 68 (1.27B), 2019–21 96 (613M), 2022–23 71 (106M), 2024 42 (33M), 2025 52 (9.2M), 2026 229 (7.1M); 7 undated.
- Update recency: 58% updated within 30 days, 76% within 90, 92% within 365; 24 untouched for two years.
- Concentration: 524 developers, 478 with one app, 13 with three or more. Leap Fitness (Hong Kong, 13 apps) holds 57.2% of installs, the top 5 73.3%, the top 10 79.8%. Next: Simple Design (HK) 162M, Welltech (Cyprus) 90M, EZ Health (HK) 62M.
- Developer country by installs: Hong Kong 68%, Cyprus 7%, United States 6%, Germany 3%; by app count the United States leads (121 of 606).

Top 40 gym / strength apps by installs: tracker, AI planner, programs, niche, plus gym variants of mass-market publishers (*). — `gp_universe.csv`, [Play listings](https://play.google.com/store/apps/details?id=je.fit&hl=en&gl=us)

| # | App (developer country) | Segment | Max installs | Ratings | Score | Released | US keywords top 10 |
|---|---|---|---|---|---|---|---|
| 1 | Muscle Booster (CY) | home* | 53M | 259k | 4.37 | 2019 | 9 |
| 2 | Freeletics (DE) | programs | 39M | 261k | 4.13 | 2014 | 1 |
| 3 | Nike Training Club (US) | programs | 29M | 372k | 4.30 | 2012 | 16 |
| 4 | VGFIT Fitness & Bodybuilding (US) | home* | 20M | 230k | 4.43 | 2015 | 5 |
| 5 | Leap Dumbbell Workout (HK) | home* | 15M | 193k | 4.85 | 2020 | 9 |
| 6 | Leap Gym Tracker (HK) | home* | 14M | 237k | 4.83 | 2021 | 19 |
| 7 | BodBot (US) | AI | 13M | 76k | 4.53 | 2016 | 8 |
| 8 | Interval Timer, dreamspark (TW) | niche | 12M | 271k | 4.94 | 2015 | 1 |
| 9 | Pro Gym Workout, FitCraft (IN) | AI | 12M | 80k | 4.68 | 2014 | 0 |
| 10 | BG.Studio Gym Workout Tracker (VN) | tracker | 11M | 66k | 4.42 | 2024 | 0 |
| 11 | FitOn (US) | programs | 10M | 97k | 4.41 | 2018 | 0 |
| 12 | Sweat (AU) | programs | 10M | 39k | 4.37 | 2016 | 2 |
| 13 | Gym WP, Leal Apps (BR) | tracker | 10M | 142k | 4.53 | 2016 | 5 |
| 14 | JEFIT (US) | tracker | 9.9M | 90k | 4.50 | 2010 | 12 |
| 15 | Fitness Online (UZ) | programs | 9.6M | 83k | 4.53 | 2018 | 14 |
| 16 | FitAI (TR) | AI | 9.4M | 488k | 4.66 | 2023 | 15 |
| 17 | Hevy (ES) | tracker | 9.1M | 300k | 4.88 | 2019 | 36 |
| 18 | Keep Trainer (CN) | programs | 8.6M | 110k | 4.61 | 2017 | 0 |
| 19 | Thenics (DE) | niche | 8.2M | 39k | 4.68 | 2016 | 1 |
| 20 | Tabata Timer, E. Sharafan (UA) | niche | 8.2M | 230k | 4.90 | 2016 | 1 |
| 21 | Muscle Monster (HK) | AI | 8.1M | 102k | 4.53 | 2023 | 10 |
| 22 | Giant Stopwatch (US) | niche | 7.6M | 6k | 4.02 | 2019 | 0 |
| 23 | Tabata Timer for HIIT (TW) | niche | 5.6M | 90k | 4.77 | 2014 | 0 |
| 24 | Lyfta (NO) | tracker | 5.3M | 66k | 4.73 | 2022 | 17 |
| 25 | Timer Plus (CY) | niche | 5.0M | 64k | 4.10 | 2018 | 0 |
| 26 | Fitbod (US) | AI | 5.0M | 32k | 4.45 | 2020 | 16 |
| 27 | MadMuscles (CY) | home* | 4.9M | 121k | 4.40 | 2020 | 0 |
| 28 | 100 Pushups (UA) | niche | 4.6M | 74k | 4.34 | 2014 | 1 |
| 29 | Strong (SG) | tracker | 4.4M | 43k | 4.28 | 2017 | 18 |
| 30 | FitNotes (UK) | tracker | 4.2M | 32k | 4.81 | 2013 | 12 |
| 31 | FITTR (IN) | programs | 4.0M | 21k | 4.26 | 2018 | 0 |
| 32 | Gymverse (IL) | programs | 3.9M | 48k | 4.24 | 2016 | 17 |
| 33 | Thenx (US) | niche | 3.6M | 17k | 4.00 | 2017 | 1 |
| 34 | Calisteniapp (ES) | niche | 3.3M | 41k | 4.73 | 2017 | 1 |
| 35 | FitProSport (RU) | programs | 3.3M | 36k | 4.52 | 2014 | 0 |
| 36 | Personal Virtual (BR) | programs | 3.1M | 10k | 4.46 | 2016 | 0 |
| 37 | Symmetry (US) | tracker | 3.0M | 405k | 4.79 | 2025 | 2 |
| 38 | BTFIT (BR) | programs | 3.0M | 13k | 3.87 | 2017 | 0 |
| 39 | GymDone (AM) | programs | 3.0M | 11k | 4.57 | 2018 | 14 |
| 40 | Gymondo (DE) | programs | 2.9M | 25k | 3.27 | 2016 | 0 |

- Twelve of the 40 carry ads (`gp_universe.csv`): Freeletics, both Leap apps, Interval Timer, Pro Gym Workout, BG.Studio's tracker, Gym WP, both Tabata timers, 100 Pushups, Gymverse, BTFIT.
- Top 10 of the same set by rating count: FitAI 488k, Symmetry 405k, Nike Training Club 372k, Hevy 300k, Arise 286k, Interval Timer 271k, Freeletics 261k, Muscle Booster 259k, Leap Gym Tracker 237k, Tabata Timer 230k (ranks 11–40 in `gp_universe_stats.json`).

### Inferences
- Tiers: tier 1 = 10M+ installs, 100k+ ratings, top 50 on any H&F chart, or 8+ US top-10 keywords; tier 2 = 1M+ installs, 10k+ ratings, any H&F chart presence, 2+ top-10 keywords (US, GB or AU) or 10+ ranked US keywords.
- Ratings per install far above the 1% norm (Symmetry, Arise, also Gymtone with 50k ratings on 297k installs) suggests aggressive rating prompts; the data cannot show the cause.
- "Home*" follows the brief's rule that gym variants of high-volume publishers count as mass-market; functionally the Leap Gym Tracker competes with Hevy and Strong.

### Gaps
- `maxInstalls` is a lifetime, worldwide counter; active users and revenue are not on the listing.
- 13 universe apps show no release date, 335 no rating count; long-tail classifications were not reviewed one by one.

## Which notable apps are Android-only or far stronger on Android?

### Takeaway
FitNotes, Leap Fitness's gym tracker, FitAI, GymDone and BodBot skew to Android. Fitbod, Strong and Gymverse skew to iOS, and Ladder is not on Play.

### Cited Findings
- Of 206 leading Android training apps, 108 matched a same-publisher app in the project's iOS dataset (10,192 apps, read 07:55 UTC), 22 matched by brand under another legal name, 47 only a look-alike title and 29 nothing. — `gp_android_vs_ios_match.csv`, `ios/ios_apps_master.csv`
- FitNotes (4.2M installs, rank 1 on four logging keywords) is published by James Gay on Play; the iOS "FitNotes – Workout Tracker" belongs to another developer. — [Play listing FitNotes](https://play.google.com/store/apps/details?id=com.github.jamesgay.fitnotes&hl=en&gl=us)
- No same-publisher iOS match: Leap Gym Tracker (14M installs, 19 top-10 keywords), FitAI (9.4M, 15), GymDone (3.0M, 14), Gym WP (10M, 5), BG.Studio's tracker (11M). — `gp_android_vs_ios_match.csv`
- Same app on both stores, US top-10 keywords on Play versus iOS (same 67 terms): Lyfta 17 vs 3 (though it reaches #7 on an iOS free chart), Muscle Monster 10 vs 1, BodBot 8 vs 1, Planfit 6 vs 0, Alpha Progression 5 vs 0, Hevy 36 vs 28, JEFIT 12 vs 13. — same file
- Stronger on iOS: Fitbod 16 vs 47, Strong 18 vs 34, Gymverse 17 vs 27, Liftoff 6 vs 11. — same file
- Play worldwide rating count versus iOS US rating count: Symmetry 405k vs 7k, BodBot 76k vs 3k, Muscle Monster 102k vs 12k, Lyfta 66k vs 8k, Hevy 300k vs 108k, JEFIT 90k vs 48k, Liftoff 108k vs 107k; Strong 43k vs 109k, Gymverse 48k vs 166k, Fitbod 32k vs 292k. — `gp_android_vs_ios_match.csv`
- Publisher share of US top-10 slots on the 59 generic keywords: Leap 81 on Play versus 43 on iOS (listed there as Leap Health 39 and Abishkking 4); Hevy 30 vs 21; Strong 15 vs 29; Fitbod 12 vs 40; Ladder 0 vs 14; SmartGym 0 vs 7. — `gp_universe_stats.json`, `ios/ios_keyword_rankings.csv`

### Inferences
- "Not found in the iOS dataset" is not proof of absence from the App Store; matching used names, developers and bundle ids. Treating Leap Health and Abishkking as Leap Fitness is an assumption.

### Gaps
- Rating counts are not like-for-like: Play shows one worldwide count, the iOS dataset the US count. The iOS dataset was still being updated when read.

## Which newcomers (released since January 2025) already rank?

### Takeaway
74 universe apps released since January 2025 are on a chart (33) or only in a core-keyword top 30 (41). Chart entrants are led by home-workout apps (13, ten with ads, mostly from Vietnamese, Philippine and other Asian publishers); keyword entrants are mostly AI planners (19) and trackers (12).

### Cited Findings
— `gp_newcomers.csv`, [Play listing Symmetry](https://play.google.com/store/apps/details?id=club.symmetry.application&hl=en&gl=us)

| App (developer country) | Segment | Released | Max installs | Ratings | Best free rank | Best grossing rank | Core keywords top 30 (US / any) |
|---|---|---|---|---|---|---|---|
| Symmetry (US) | tracker | 2025-06-04 | 3.0M | 405k | 91 US | 148 US | 6 / 9 |
| Arise (ES) | AI | 2025-04-10 | 2.3M | 286k | 76 CA | 17 IN | 0 / 0 |
| Befit (BR) | tracker | 2025-10-28 | 1.9M | 13k | 22 BR | 3 BR | 0 / 3 |
| Workout Launcher for Women (ID) | home | 2026-08-06 | 1.7M | 1k | 8 BR | – | 0 / 0 |
| Chair Workout at Home, BLUEBASE (PH) | home | 2026-08-13 | 1.1M | 1k | 1 CA | – | 0 / 0 |
| DayClass (CY) | home | 2026-05-30 | 347k | 11k | 10 BR | – | 0 / 0 |
| Gymtone (CY) | programs | 2026-07-20 | 297k | 50k | 89 DE | 50 BR | 0 / 2 |
| Rise New Hero (BR) | niche | 2026-03-27 | 231k | 46k | 46 BR | 13 BR | 0 / 0 |
| Muscle Builder, BLUEBASE (PH) | home | 2026-08-20 | 109k | 54 | 29 US | – | 0 / 0 |

- 52 of the 74 were released in 2026. Of 307 universe apps released in 2025–26, 233 neither chart nor reach a core top 30. — `gp_newcomers.csv`, `gp_universe.csv`
- Apps released since 2025 take 22 of 30 US results for "rep counter", 21 of 30 for "plate calculator", 18 of 30 for "progressive overload", 17 of 30 for "1rm calculator" and 11 of 30 for "ai personal trainer". They take none for 15 head terms, including gym tracker, gym log, strength training, workout planner, workout plan, gym routine and home workout. — `gp_universe_stats.json`

### Inferences
- Chart entry within four months of release with few ratings (Chair Workout at Home #1 in Canada on about 1k ratings, Muscle Builder #29 in the US on 54) points to paid acquisition.
- New apps enter through tool and niche keywords; head terms are held by apps released before 2025.

### Gaps
- Release date is the listing's "Released on"; a relaunch under a new package would look new.

## How do US, GB, AU, CA, DE, IN and BR differ?

### Takeaway
English-language search is one market. Charts are national, shaped by local health insurers, gym chains and gym-software member apps.

### Cited Findings
- Apps shared with the US free top 100: CA 61, AU 48, GB 45, DE 29, BR 26, IN 22. Shared with the US grossing top 50: CA 37, AU 35, GB 33, DE 22, BR 15, IN 14. — `gp_universe_stats.json`
- Keyword top-10 overlap with the US: CA 87.9%, GB 87.8%, AU 86.4%, DE 84.3%. Hevy is top 10 on 36–39 keywords in every storefront. — `gp_universe_stats.json`, `gp_apps_master.csv`
- Home-country developers in each free top 100: US 54, IN 39, DE 37, BR 35, GB 25, AU 21, CA 8; Hong Kong publishers hold 12–21 places in every list. — `gp_charts_top50_classified.csv`, `gp_apps_master.csv`
- Hevy is the only strength tracker on H&F charts in all seven storefronts (Lyfta in six); FitAI, Arise and Nike Training Club also appear in all seven. — `gp_charts.csv`
- GB: PureGym #13, The Gym Group #28, David Lloyd #42 on free; The Body Coach #7, Hevy #14, Gravl #24 on grossing. — [Play charts GB](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=gb)
- AU: Planet Fitness Australia #2, Lyfta #8, ROXFIT #11, Hevy #12 on free; Sweat #8, Gravl #13, Hevy #14, Lyfta #15 on grossing. — [Play charts AU](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=au)
- DE: insurers lead free (27 health-medical apps in the top 50); MySports #21, McFIT #34, Lyfta #38, Hevy #39; grossing has MCI #10, Freeletics #13, Gymondo #19, Hevy #23, Alpha Progression #24. — [Play charts DE](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=de)
- IN: a government health app, step counters and wearable companions lead free; Gym Workout Tracker & Fitness #16, Hevy #24; grossing has Muscle Monster #3, Hevy #12, Arise #17. — [Play charts IN](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=in)
- BR: Wellhub #2, TotalPass #4, Next Fit #11, Smart Fit #18, Befit #22 on free; the grossing top 50 has 16 training apps, led by Befit #3, Hevy #9, Gym WP #12. — [Play charts BR](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=br)

### Inferences
- Brazil has 19 gym-chain and club-software apps in its free top 200 against 2 in India: gym-operator software is a main route to gym-goers there.

### Gaps
- IN and BR were covered by charts only; no keyword searches were run there.
