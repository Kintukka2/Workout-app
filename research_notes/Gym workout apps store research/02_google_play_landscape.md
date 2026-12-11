# Google Play landscape: gym / strength-training workout apps (store data as of 11 Dec 2026)

All numbers were harvested from Google Play on 11 Dec 2026 (06:58–07:27 UTC) with `google-play-scraper` 10.1.4. Installs, ratings and scores are **store-reported**. Segments, tiers, chart classes and the iOS cross-check are **my inference** (ordered text rules plus 121 documented manual overrides). Data: `research_data/Gym workout apps store research/android/` (files `gp_*`). Scripts: `.../scripts/gp_*.mjs`.

## Key findings

- **Dataset**: 2,046 unique apps (909 on Health & Fitness charts, 807 in keyword results); 2,045 listings fetched. 778 apps are relevant to gym / strength / workout training; 606 are consumer training apps ("core": 127 strength trackers, 55 AI planners, 88 programs/coaching, 117 mass-market home workout, 219 niche tools).
- **Paid charts are almost empty**: H&F top paid returned 2 apps in the US, 8 in India and none in GB/AU/CA/DE/BR. Top grossing returned 200 in the US but only 57–120 elsewhere. Web search returns at most 30 apps per query (median 29, minimum 8).
- **Gym/strength apps are a small part of the free chart and a larger part of grossing**: US top free holds 4 in the top 50 and 13 in the top 200 (6.5%); US top grossing holds 7 in the top 50 and 39 in the top 200 (19.5%). Health/medical trackers take 16 of the US free top 50.
- **Best US chart ranks**: free — Liftoff #28, Lyfta #31, Fitbod #43, Hevy #46; grossing — Fitbod #11, Gravl #12, Hevy #20, BODi #22, Lyfta #40, Liftoff #45, Sweat #50. No gym/strength app is in the overall US top 200 of any chart.
- **Hevy has the broadest keyword reach**: top 10 for 36 of 67 US keywords, tied with Leap Fitness's Home Workout. Leap Fitness holds 81 of the 588 top-10 slots on generic keywords (14%) and rank 1 on 15 of 59 generic keywords.
- **Installs are extremely concentrated**: core apps sum to 2.24B installs; Leap Fitness alone has 1.28B (57%) and the top 10 publishers 80%. Hong Kong-registered publishers account for 68%.
- **The gym/strength subset is far smaller**: 489 apps, 376M installs, nothing above 100M; Freeletics (39M) and Nike Training Club (29M) lead; Hevy, JEFIT, Gym WP and FitAI sit at 9–10M.
- **Long tail**: 277 of 606 core apps (46%) show under 10k installs and 285 show no rating count.
- **2026 release flood**: 229 of 606 core apps (38%) were first released in 2026, with median installs of 96.
- **Monetisation**: 76% of core apps offer in-app purchases, 29% carry ads (home workout 59%, trackers 15%, AI planners 5%), only 14 are paid upfront ($0.99–$18.99). Median top IAP price is $59.99.
- **Ratings are high and thin**: mean score 4.51, 65% at 4.5+; median ratings per install 1.07%. Symmetry (13.3%) and Arise (12.5%) are far above that.
- **Platform skew**: FitNotes has no same-publisher iOS app in the project's iOS dataset; Leap's gym tracker, FitAI, GymDone, Gym WP and BG.Studio's tracker were not found there. Fitbod and Strong are much stronger on iOS; Ladder is absent from Play.
- **Newcomers**: 74 apps released since January 2025 already chart or rank top 30 on a core keyword; 7 have at least 1M installs.
- **Countries**: keyword results are near-identical across US/GB/AU/CA/DE (84–88% top-10 overlap), charts are not (GB shares 45 of its free top 100 with the US, DE 29, IN 22, BR 26). Brazil is the most training-heavy grossing chart.

## Collection, coverage and files

- Calls: `list` (H&F top free / paid / grossing for us, gb, au, ca, de, in, br; overall for us), `search` (67 keywords × us, gb, au, ca, de, `lang: 'en'`, `num: 50`), `app` (US storefront, English). Throttle 2.2–2.5 requests/s; nine HTTP 429s during search were retried successfully; no call failed. A rerun makes zero requests (cache in the session scratchpad).
- Timestamps (UTC): charts 06:58:24–06:58:33, searches 06:58–07:01, listings 07:02:31–07:17:54, second chart snapshot 07:26. Per-call times are in `gp_collection_log.csv`.
- The second chart snapshot returned the same list sizes (±1) and 48–50 of the same top 50 apps; ranks inside the lists move within half an hour.
- One app had no listing in any storefront (`com.getaxivora.Daybreak`); four were fetched from GB or BR because the US storefront returned 404.
- The rating count is identical across storefronts while score, histogram and review count differ (checked on Hevy and Strong); scores here are US-storefront values.

| File | Rows | Content |
|---|---|---|
| `gp_charts.csv` | 2,627 | country, collection, scope, rank, app_id, title, developer |
| `gp_keyword_rankings.csv` | 8,142 | country, keyword, rank, app_id, title, developer |
| `gp_apps_master.csv` / `.json` | 2,046 | 70 listing, rank and classification fields; JSON adds description, recent changes, all ranks |
| `gp_universe.csv` | 778 | segment, tier, installs, ratings, chart ranks, keywords_top10, dates |
| `gp_charts_top50_classified.csv` | 710 | top 50 of every H&F chart with class and segment |
| `gp_keyword_top10.csv` | 3,344 | top 10 per keyword and storefront |
| `gp_chart_composition.csv`, `gp_newcomers.csv`, `gp_android_vs_ios_match.csv`, `gp_universe_stats.json`, `gp_keywords.csv`, `gp_collection_log.csv`, `gp_high_volume_publishers.csv` | 800 / 74 / 206 / – / 67 / 383 / 20 | supporting tables and every aggregate quoted here |

## Which apps hold the H&F top charts, and what share is gym or strength?

### Takeaway
Free charts are led by health trackers, wearables, step-reward and nutrition apps; gym/strength apps hold 4–10% of free lists and 14–24% of grossing top 50s.

### Cited Findings
Counts of apps in the top 50 / 100 / 200 (grossing: top 50 / all returned). "Gym-strength" = tracker + AI planner + programs + niche. — [Play H&F category charts](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=us) (change `gl`), `gp_chart_composition.csv`

| Country | Free: gym-strength | Free: home workout | Free: gym chain / club software | Free: health-medical | Grossing returned | Grossing: gym-strength | Grossing: home workout | Grossing: nutrition | Grossing: mind-sleep |
|---|---|---|---|---|---|---|---|---|---|
| US | 4 / 8 / 13 | 4 / 8 / 14 | 2 / 3 / 11 | 16 / 40 / 75 | 200 | 7 / 39 | 2 / 11 | 14 / 38 | 10 / 41 |
| GB | 2 / 3 / 14 | 1 / 5 / 11 | 5 / 5 / 12 | 20 / 37 / 78 | 120 | 9 / 18 | 1 / 4 | 13 / 19 | 7 / 23 |
| AU | 5 / 8 / 19 | 3 / 7 / 15 | 3 / 8 / 13 | 14 / 31 / 64 | 65 | 8 / 10 | 1 / 1 | 11 / 13 | 11 / 13 |
| CA | 3 / 8 / 20 | 5 / 8 / 16 | 1 / 3 / 8 | 15 / 37 / 64 | 57 | 10 / 10 | 1 / 1 | 10 / 11 | 8 / 10 |
| DE | 2 / 6 / 16 | 1 / 5 / 9 | 3 / 8 / 10 | 27 / 43 / 81 | 105 | 7 / 16 | 3 / 6 | 10 / 21 | 11 / 19 |
| IN | 2 / 4 / 10 | 2 / 6 / 21 | 1 / 2 / 2 | 23 / 40 / 74 | 68 | 6 / 7 | 2 / 3 | 8 / 10 | 10 / 15 |
| BR | 3 / 7 / 16 | 5 / 16 / 29 | 7 / 12 / 19 | 20 / 33 / 64 | 89 | 12 / 13 | 4 / 5 | 8 / 17 | 7 / 12 |

- US top free 1–10: AHEALTH (step rewards), Health Care – Heart & Sleep, Chair Workout at Home, Planet Fitness, healow, Health Tracker: BP Monitor, Blood Pressure: BP Tracker, BitePal, CurioArc, Yuka. — [Play charts US](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=us), `gp_charts.csv`
- US top grossing 1–12: Google Health (Fitbit), MyFitnessPal, Strava, Finch, AllTrails, Flo, Calm, MacroFactor, BitePal, Lose It!, Fitbod, Gravl. — same source
- US free top 200 also holds 16 wearable/platform, 24 nutrition, 22 running/walking/outdoor, 21 mind/sleep and 4 yoga-type apps. — `gp_chart_composition.csv`
- Training apps in the US free top 50: Chair Workout at Home #3, Liftoff #28, Muscle Builder #29, Lyfta #31, DayClass #34, HIIT Workout for Men Lite #35, Fitbod #43, Hevy #46. — `gp_charts_top50_classified.csv`
- Top paid H&F returned White Noise and QZ Fitness (US); India adds a thermometer app, FitNotes Supporter, Health Connect Webhook, SyncMyTracks, Couch to 5K and Stark Kettlebell. — [Play charts IN](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=in), `gp_charts.csv`
- H&F apps in the overall US top 200: grossing — Fitbit #68, MyFitnessPal #72, Strava #111, Finch #114, AllTrails #137, Flo #138, Calm #171, MacroFactor #179; free — AHEALTH #114, Health Care #190. — [Play top charts](https://play.google.com/store/apps?hl=en&gl=us), `gp_universe_stats.json`

### Inferences
- Trackers and AI planners rank better on grossing than on free in every English-speaking storefront; they monetise above their download rank.
- Gym-chain apps (Planet Fitness #4 US, PureGym, The Gym Group, Smart Fit) out-rank every tracker on free charts.

### Gaps
- A paid-app ranking for the category cannot be built: the store returned empty or near-empty lists in both snapshots.
- Grossing lists outside the US stop at 57–120 apps, so "top 100 / 200" shares there use what was returned.

## Who ranks for each keyword, who is most visible, who ranks on brand terms?

### Takeaway
A dozen apps occupy most first screens: Hevy and Leap Fitness lead, followed by Strong, Gymverse, Lyfta, Nike Training Club, Fitbod and FitAI. Brand searches return competitors directly under the brand owner.

### Cited Findings
US top 10 for 12 core keywords (results returned in brackets). — [Play search, e.g. "gym log"](https://play.google.com/store/search?q=gym%20log&c=apps&hl=en&gl=us), `gp_keyword_top10.csv`

| Keyword | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| gym workout (30) | Leap Gym Tracker | Gymverse | Home Workout (Leap) | Fitness Online | GymDone (Balanced) | FitAI (Social Tech) | Hevy | Gym Exercises (AF X) | Muscle Monster | Planfit |
| gym (30) | Leap Gym Tracker | Gymverse | Hevy | Home Workout (Leap) | Liftoff | Planet Fitness | Symmetry | GymDone | Fitness Online | Gym WP |
| workout (30) | Home Workout (Leap) | Six Pack 30 Days (Leap) | Lose Weight Women (Leap) | Lose Weight Men (Leap) | Google Fit | Hevy | Home Workout App (EZ Health) | Strava | Lose Belly Fat (Leap) | GymDone |
| workout tracker (30) | Hevy | FitNotes | Strong | RepCount | Lyfta | Leap Gym Tracker | Google Fit | Home Workout (Leap) | MapMyFitness | FitHero |
| gym log (9) | FitNotes | Hevy | Leap Gym Tracker | Lyfta | Strong | RepCount | Strive | FitAI | JEFIT | – |
| weight lifting (30) | Liftosaur | Hevy | Liftoff | Vigor | Home Workout (Leap) | Fitbod | Strong | JEFIT | Dumbbell (Leap) | Nike TC |
| strength training (15) | Caliber | Muscle & Motion | Home Workout (Leap) | Nike TC | Hevy | Strong | Gymverse | Dumbbell (Leap) | JEFIT | Muscle Booster |
| workout planner (13) | Hevy | Gymverse | Muscle Monster | FitAI | Home Workout (Leap) | RepCount | Leap Gym Tracker | Planfit | Muscle Booster | FitNotes |
| workout app (30) | Home Workout (Leap) | Six Pack 30 Days | Lose Weight Women | Home Workout App (EZ) | Fitness Online | Lose Belly Fat | Hevy | Lose Weight Men | Fitbit | Strava |
| bodybuilding (11) | Bodybuilding.com | Fitness & Bodybuilding (VGFIT) | Home Workout (Leap) | GymDone | Hevy | Muscle Booster | Fitness Online | Leap Gym Tracker | Fit in 28 Days | Gymverse |
| personal trainer (9) | Personal Training Coach | GymDone | Gravl | Nike TC | Personal Trainer – Gym Log | Trainerize | Home Workout (Leap) | BodBot | Trainerfu | – |
| ai workout (30) | BodBot | FitAI | Zing | FitnessAI | Planfit | Gravl | GymStreak | AI Workout Log | FitCraft | Nike TC |

Broadest visibility, US, 67 keywords. — `gp_apps_master.csv`

| App | Segment | Rank 1 | Top 3 | Top 10 | Ranked | Top 10 GB / AU | Max installs |
|---|---|---|---|---|---|---|---|
| Hevy | tracker | 7 | 23 | 36 | 45 | 38 / 39 | 9.1M |
| Home Workout – No Equipment (Leap) | home | 7 | 17 | 36 | 43 | 38 / 36 | 305M |
| Gym Workout Tracker: Gym Log (Leap) | home, gym variant | 4 | 10 | 19 | 31 | 19 / 20 | 14M |
| Strong | tracker | 1 | 4 | 18 | 31 | 19 / 18 | 4.4M |
| Gymverse (Fitness22) | programs | 0 | 5 | 17 | 32 | 19 / 19 | 3.9M |
| Lyfta | tracker | 1 | 5 | 17 | 31 | 19 / 20 | 5.3M |
| Nike Training Club | programs | 0 | 2 | 16 | 36 | 16 / 16 | 29M |
| Fitbod | AI planner | 2 | 2 | 16 | 33 | 10 / 13 | 5.0M |
| FitAI – Workout Planner Gym Log (Social Tech) | AI planner | 1 | 4 | 15 | 30 | 16 / 15 | 9.4M |
| Fitness App: Gym Workout Plan (Fitness Online) | programs | 4 | 5 | 14 | 19 | 14 / 14 | 9.6M |
| GymDone – Gym Workout & Personal Trainer (Balanced) | programs | 0 | 2 | 14 | 23 | 11 / 12 | 3.0M |
| RepCount | tracker | 1 | 3 | 13 | 22 | 12 / 15 | 592k |
| FitNotes | tracker | 4 | 7 | 12 | 16 | 13 / 9 | 4.2M |
| JEFIT | tracker | 1 | 2 | 12 | 32 | 15 / 18 | 9.9M |

- US top-10 slots on the 59 generic keywords (588) by segment: strength trackers 171 (29%), home workout 131 (22%), programs 89 (15%), niche 79 (13%), AI planners 70 (12%). — `gp_universe_stats.json`
- By publisher: Leap Fitness 81, Hevy 30, Strong 15, Fitness22 14, Fitness Online 14, Balanced 14, Lyfta 14, Nike 14, Social Tech 13, Siper (RepCount) 13, James Gay (FitNotes) 12, Fitbod 12, JEFIT 11. — same
- Rank 1 on generic keywords: Home Workout 7, Hevy 6, Leap Gym Tracker 4, FitNotes 4 (gym log, workout log, gym diary, workout journal), Fitness Online 4, Google Fit 3, BodBot 3 (all three "ai …" terms). — `gp_keyword_top10.csv`
- Brand terms (US): each owner ranks 1 for strong, hevy, fitbod, jefit, stronglifts, boostcamp and caliber. Hevy is in the top 10 for five rival brands (jefit #2, boostcamp #3, caliber #4, stronglifts #5, fitbod #6); Home Workout and Fitbit for four; Lyfta, Gymverse and Fitbod for three. — [Play search "jefit"](https://play.google.com/store/search?q=jefit&c=apps&hl=en&gl=us), `gp_universe_stats.json`
- Under "hevy": Hevy Coach #2, Lyfta #4, Strong #8. Under "fitbod": SHRED #2, BodBot #4, Gravl #5, Hevy #6. Under "stronglifts": 5x5 Workout Logger #2, Strong #3.
- "ladder" returned no fitness app in the US or GB (finance, word-game and board-game apps); "ladder strength training" and "ladder workout app" did not return it either. — [Play search "ladder"](https://play.google.com/store/search?q=ladder&c=apps&hl=en&gl=us)

### Inferences
- "Top 50" visibility cannot be measured on Play web search; `keywords_top50` equals "returned at all".
- Queries with short lists (gym log 9, personal trainer 9, workout log 12, workout planner 13) are winner-take-most.

### Gaps
- These are logged-out web results; on-device results and paid placements are not captured.
- DE was searched with English terms only.

## What does the gym / strength universe look like?

### Takeaway
A few mass-market publishers own the installs, while hundreds of small trackers, AI planners and calculators, most of them new in 2026, own the tail. Subscription pricing clusters at $20–$100 for the top purchase.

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

- Installs, core: under 10k 277 apps, 10k–100k 107, 100k–1M 107, 1M–10M 78, 10M–100M 29, 100M+ 8; the top 10 apps hold 60.6% of summed installs. — `gp_universe_stats.json`
- Rating counts, core: none shown 285, under 1k 111, 1k–10k 93, 10k–100k 76, 100k–1M 36, 1M+ 5.
- Scores, core: mean 4.51, median 4.62, 64.8% at 4.5+, 8.7% below 4.0. Pooled histogram: 89.4% five-star, 5.6% four, 1.5% three, 0.7% two, 2.9% one. Gym/strength subset: 80.4% five-star, 5.3% one-star.
- Ratings per install (apps with 10k+ installs): median 1.07%, quartiles 0.61–1.59%. Among 1M+ gym/strength apps: Symmetry 13.3%, Arise 12.5%, FitAI 5.2%, Liftoff 4.8%, StrongLifts 4.3%, Hevy 3.3%; lowest Sweat 0.4%, GymDone 0.4%. Gymtone (50k ratings on 297k installs) and Rise New Hero (46k on 231k) are higher still.
- Monetisation, core: 592 free, 14 paid upfront, 461 with IAP, 173 with ads (130 both), 88 free with neither.
- IAP ranges (460 USD listings): median lowest item $4.54, median highest $59.99, quartiles of the highest $19.99–$99.99; 37 apps list an item at $200+. Examples: Hevy $2.99–$74.99, Strong $0.99–$99.99, Fitbod $9.99–$179.99, JEFIT $0.99–$359.99, Lyfta $4.99–$79.99. — [Play listing Fitbod](https://play.google.com/store/apps/details?id=com.fitbod.fitbod&hl=en&gl=us)
- Release cohorts, core: 2015 or earlier 41 apps (198M installs), 2016–18 68 (1.27B), 2019–21 96 (613M), 2022–23 71 (106M), 2024 42 (33M), 2025 52 (9.2M), 2026 229 (7.1M); 7 undated.
- Update recency, core: 58% updated within 30 days, 76% within 90, 92% within 365; 24 untouched for two years.
- Concentration, core: 524 developers, 478 with one app, 13 with three or more. Leap Fitness (Hong Kong, 13 apps) 57.2% of installs; top 5 73.3%; top 10 79.8%. Next: Simple Design (HK) 162M, Welltech (Cyprus) 90M, EZ Health (HK) 62M, BetterMe (Cyprus) 46M, Freeletics (Germany) 39M, Fitify (Czechia) 32M, Nike (US) 29M.
- Developer country, core installs: Hong Kong 68%, Cyprus 7%, United States 6%, Germany 3%. By app count: United States 121, Germany 39, India 37, United Kingdom 35, Netherlands 26, Hong Kong 24.

Top 40 gym / strength apps by installs (tracker, AI planner, programs, niche, plus gym variants of mass-market publishers marked *). — `gp_universe.csv`, [Play listings](https://play.google.com/store/apps/details?id=je.fit&hl=en&gl=us)

| # | App (developer, country) | Segment | Max installs | Ratings | Score | Released | Keywords top 10 | Ads | Top IAP |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Muscle Booster (Welltech, CY) | home* | 53M | 259k | 4.37 | 2019 | 9 | no | $129.99 |
| 2 | Freeletics (DE) | programs | 39M | 261k | 4.13 | 2014 | 1 | yes | $210 |
| 3 | Nike Training Club (US) | programs | 29M | 372k | 4.30 | 2012 | 16 | no | none |
| 4 | Fitness & Bodybuilding (VGFIT, US) | home* | 20M | 230k | 4.43 | 2015 | 5 | no | $59.99 |
| 5 | Dumbbell Workout at Home (Leap, HK) | home* | 15M | 193k | 4.85 | 2020 | 9 | yes | $5.99 |
| 6 | Gym Workout Tracker: Gym Log (Leap, HK) | home* | 14M | 237k | 4.83 | 2021 | 19 | yes | $29.99 |
| 7 | BodBot (US) | AI | 13M | 76k | 4.53 | 2016 | 8 | no | $249.99 |
| 8 | Interval Timer (dreamspark, TW) | niche | 12M | 271k | 4.94 | 2015 | 1 | yes | $2.99 |
| 9 | Pro Gym Workout – AI Trainer (FitCraft, IN) | AI | 12M | 80k | 4.68 | 2014 | 0 | yes | $45.99 |
| 10 | Gym Workout Tracker & Fitness (BG.Studio, VN) | tracker | 11M | 66k | 4.42 | 2024 | 0 | yes | $79.99 |
| 11 | FitOn (US) | programs | 10M | 97k | 4.41 | 2018 | 0 | no | $119.99 |
| 12 | Sweat (AU) | programs | 10M | 39k | 4.37 | 2016 | 2 | no | $134.99 |
| 13 | Gym WP (Leal Apps, BR) | tracker | 10M | 142k | 4.53 | 2016 | 5 | yes | $194.99 |
| 14 | JEFIT (US) | tracker | 9.9M | 90k | 4.50 | 2010 | 12 | no | $359.99 |
| 15 | Fitness App: Gym Workout Plan (Fitness Online, UZ) | programs | 9.6M | 83k | 4.53 | 2018 | 14 | no | $59.99 |
| 16 | FitAI – Workout Planner Gym Log (Social Tech, TR) | AI | 9.4M | 488k | 4.66 | 2023 | 15 | no | $179 |
| 17 | Hevy (ES) | tracker | 9.1M | 300k | 4.88 | 2019 | 36 | no | $74.99 |
| 18 | Keep Trainer (CN) | programs | 8.6M | 110k | 4.61 | 2017 | 0 | no | $69.99 |
| 19 | Thenics (DE) | niche | 8.2M | 39k | 4.68 | 2016 | 1 | no | $109.99 |
| 20 | Tabata Timer (E. Sharafan, UA) | niche | 8.2M | 230k | 4.90 | 2016 | 1 | yes | $9.99 |
| 21 | Muscle Monster (TechPionners, HK) | AI | 8.1M | 102k | 4.53 | 2023 | 10 | no | $129.99 |
| 22 | Giant Stopwatch (US) | niche | 7.6M | 6k | 4.02 | 2019 | 0 | no | none |
| 23 | Tabata Timer for HIIT (Simple Vision, TW) | niche | 5.6M | 90k | 4.77 | 2014 | 0 | yes | none |
| 24 | Lyfta (NO) | tracker | 5.3M | 66k | 4.73 | 2022 | 17 | no | $79.99 |
| 25 | Timer Plus (CY) | niche | 5.0M | 64k | 4.10 | 2018 | 0 | no | $9.99 |
| 26 | Fitbod (US) | AI | 5.0M | 32k | 4.45 | 2020 | 16 | no | $179.99 |
| 27 | MadMuscles (AMO, CY) | home* | 4.9M | 121k | 4.40 | 2020 | 0 | no | $159.99 |
| 28 | 100 Pushups (BeStronger, UA) | niche | 4.6M | 74k | 4.34 | 2014 | 1 | yes | $3.99 |
| 29 | Strong (SG) | tracker | 4.4M | 43k | 4.28 | 2017 | 18 | no | $99.99 |
| 30 | FitNotes (James Gay, UK) | tracker | 4.2M | 32k | 4.81 | 2013 | 12 | no | none |
| 31 | FITTR (IN) | programs | 4.0M | 21k | 4.26 | 2018 | 0 | no | none |
| 32 | Gymverse (Fitness22, IL) | programs | 3.9M | 48k | 4.24 | 2016 | 17 | yes | $199.99 |
| 33 | Thenx (US) | niche | 3.6M | 17k | 4.00 | 2017 | 1 | no | $119.99 |
| 34 | Calisteniapp (ES) | niche | 3.3M | 41k | 4.73 | 2017 | 1 | no | $69.99 |
| 35 | Fitness Trainer FitProSport (RU) | programs | 3.3M | 36k | 4.52 | 2014 | 0 | no | $6.49 |
| 36 | Personal Virtual (BR) | programs | 3.1M | 10k | 4.46 | 2016 | 0 | no | none |
| 37 | Symmetry (US) | tracker | 3.0M | 405k | 4.79 | 2025 | 2 | no | $49.99 |
| 38 | BTFIT (BR) | programs | 3.0M | 13k | 3.87 | 2017 | 0 | yes | $59.99 |
| 39 | GymDone (Balanced, AM) | programs | 3.0M | 11k | 4.57 | 2018 | 14 | no | $159.99 |
| 40 | Gymondo (DE) | programs | 2.9M | 25k | 3.27 | 2016 | 0 | no | $83.99 |

- By rating count the same set orders: FitAI 488k, Symmetry 405k, Nike Training Club 372k, Hevy 300k, Arise 286k, Interval Timer 271k, Freeletics 261k, Muscle Booster 259k, Leap Gym Tracker 237k, Tabata Timer 230k, Fitness & Bodybuilding 230k, Dumbbell (Leap) 193k, Gym WP 142k, MadMuscles 121k, Keep 110k, Liftoff 108k, Muscle Monster 102k, StrongLifts 101k, FitOn 97k, JEFIT 90k; ranks 21–40 are in `gp_universe_stats.json`.
- Largest home-workout apps: Home Workout – No Equipment 305M, Six Pack in 30 Days 213M, Lose Weight (Simple Design) 137M, Lose Weight App for Women 134M, for Men 133M, Lose Belly Fat 109M.
- Largest adjacent apps: Samsung Health 2.30B, Health Connect 987M, Google Fit 377M, Fitbit 324M; MyFitnessPal 138M; Strava 140M; Planet Fitness 21M, cult.fit 17M, Wellhub 17M, Smart Fit 14M.

### Inferences
- Tiering: tier 1 = 10M+ installs, 100k+ ratings, top 50 on any H&F chart, or 8+ US top-10 keywords; tier 2 = 1M+ installs, 10k+ ratings, any chart presence, or 2+ top-10 keywords.
- Ratings-per-install far above the 1% norm (Symmetry, Arise, Gymtone, Rise New Hero) suggests aggressive rating prompts; the data cannot show the cause.
- "Home*" rows follow the brief's rule that gym variants of high-volume publishers count as mass-market; functionally Leap's Gym Workout Tracker competes with Hevy and Strong.

### Gaps
- `maxInstalls` is a lifetime, worldwide, store-reported counter; active users and revenue are not on the listing.
- 13 universe apps show no release date and 335 show no rating count.
- Long-tail classifications were not individually reviewed.

## Which notable apps are Android-only or far stronger on Android?

### Takeaway
The strongest Android-skewed players are FitNotes, Leap Fitness's gym tracker, FitAI, GymDone, Lyfta and BodBot; Fitbod, Strong and Gymverse lean the other way and Ladder is not on Play.

### Cited Findings
- Of 206 leading Android training apps, 108 matched a same-publisher app in the project's iOS dataset (10,192 apps, file time 07:39 UTC), 22 matched by brand under another legal name, 47 only matched a look-alike title from another publisher and 29 matched nothing. — `gp_android_vs_ios_match.csv`, `ios/ios_apps_master.csv`
- FitNotes (4.2M installs, rank 1 for four logging keywords) is published by James Gay on Play; the iOS "FitNotes – Workout Tracker" belongs to a different developer. — [Play listing FitNotes](https://play.google.com/store/apps/details?id=com.github.jamesgay.fitnotes&hl=en&gl=us)
- No same-publisher iOS match for: Gym Workout Tracker: Gym Log (Leap, 14M, 19 top-10 keywords), FitAI (9.4M, 15), GymDone (3.0M, 14), Gym WP (10M, 5), BG.Studio's Gym Workout Tracker & Fitness (11M), MadMuscles (4.9M), FitProSport (3.3M).
- Same publisher on both stores, US top-10 keywords Play versus iOS (same 67 terms): Lyfta 17 vs 3, Muscle Monster 10 vs 1, BodBot 8 vs 1, Planfit 6 vs 0, StrengthLog 6 vs 1, Alpha Progression 5 vs 0, Caliber 7 vs 3, Nike Training Club 16 vs 6, Hevy 36 vs 28, JEFIT 12 vs 13, RepCount 13 vs 13, Fitness Online 14 vs 17.
- Stronger on iOS: Fitbod 16 vs 47, Strong 18 vs 34, Gymverse 17 vs 27, Liftoff 6 vs 11, StrongLifts 2 vs 5.
- Publisher share of US top-10 slots on the 59 generic keywords: Leap 81 on Play versus 43 on iOS (Leap Health 39 + Abishkking 4); Fitbod 12 vs 40; Strong 15 vs 29; Hevy 30 vs 21; Ladder 0 vs 14; SmartGym 0 vs 7. — `gp_universe_stats.json`, `ios/ios_keyword_rankings.csv`

### Inferences
- "Not found in the iOS dataset" is not proof of absence from the App Store; matching used names, developers and bundle ids only.
- iOS returns up to 200 results per keyword against 30 on Play, so a top-10 slot is harder to win on iOS.

### Gaps
- The iOS dataset carried no rating counts when read, so installs-versus-ratings comparisons across stores were not possible.

## Which newcomers (released since January 2025) already rank?

### Takeaway
74 universe apps released since January 2025 are on a chart or in a core-keyword top 30; AI planners (21) and trackers (19) are the largest groups, and most chart entries are ad-funded home-workout apps from Asian publishers.

### Cited Findings
— `gp_newcomers.csv`, [Play listing Symmetry](https://play.google.com/store/apps/details?id=club.symmetry.application&hl=en&gl=us)

| App (developer, country) | Segment | Released | Max installs | Ratings | Best free rank | Best grossing rank | Core keywords top 30 (US / any) |
|---|---|---|---|---|---|---|---|
| Symmetry (US) | tracker | 2025-06-04 | 3.0M | 405k | 91 US | 148 US | 6 / 9 |
| Arise (Golden Gate Media, ES) | AI | 2025-04-10 | 2.3M | 286k | 76 CA | 17 IN | 0 / 0 |
| Befit (3Apps, BR) | tracker | 2025-10-28 | 1.9M | 13k | 22 BR | 3 BR | 0 / 3 |
| Workout Launcher for Women (ID) | home | 2026-08-06 | 1.7M | 1k | 8 BR | – | 0 / 0 |
| Chair Workout at Home (BLUEBASE, PH) | home | 2026-08-13 | 1.1M | 1k | 1 CA | – | 0 / 0 |
| Yolo Fitness (VN) | home | 2026-08-27 | 967k | 8k | 21 BR | – | 0 / 0 |
| DayClass (AM Apps, CY) | home | 2026-05-30 | 347k | 11k | 10 BR | – | 0 / 0 |
| Gymtone (T-Shaped, CY) | programs | 2026-07-20 | 297k | 50k | 89 DE | 50 BR | 0 / 2 |
| Rise New Hero (BR) | niche | 2026-03-27 | 231k | 46k | 46 BR | 13 BR | 0 / 0 |
| MacroFactor Workouts (US) | tracker | 2026-01-11 | 134k | 4k | – | 66 US | 0 / 0 |
| Muscle Builder (BLUEBASE, PH) | home | 2026-08-20 | 109k | 54 | 29 US | – | 0 / 0 |
| RP Hypertrophy (US) | programs | 2025-12-21 | 45k | 194 | – | 160 US | 0 / 0 |

- By segment: AI planner 21, tracker 19, home workout 15, niche 5, programs 4, gym chain 4, other 6; 52 of the 74 were released in 2026.
- 307 universe apps were released in 2025–26; 233 of them neither chart nor reach a core top 30.
- Small newcomers already in a US core top 30: AI Workout Log ("ai workout" #8), Power Log ("workout log" #9), FitDuel ("ai workout" #12), LoadMuscle, UltraFit360, TrainMate.

### Inferences
- Chart entry within weeks of release (Chair Workout at Home, Muscle Builder, Workout Launcher) with ads and few ratings points to paid acquisition.
- "ai …" keywords are the easiest generic terms for a new app to enter.

### Gaps
- Release date is the listing's "Released on"; relaunches under a new package would look new.

## How do US, GB, AU, CA, DE, IN and BR differ?

### Takeaway
English-language search is one market; charts are national, shaped by local health insurers, gym chains and gym-software member apps.

### Cited Findings
- Apps shared with the US free top 100: CA 61, AU 48, GB 45, DE 29, BR 26, IN 22. Shared with the US grossing top 50: CA 37, AU 35, GB 33, DE 22, BR 15, IN 14. — `gp_universe_stats.json`
- Keyword top-10 overlap with the US: GB 87.8%, CA 87.9%, AU 86.4%, DE 84.3%; same rank-1 app on 49, 54, 54 and 45 of 67 keywords. Hevy is top 10 on 37–39 keywords in every storefront.
- Developer country of each free top 100: US list 54 US / 14 Hong Kong; GB 25 UK / 21 US / 15 HK; AU 28 US / 21 AU; DE 37 German / 15 HK; IN 39 Indian / 21 HK; BR 35 Brazilian / 18 HK.
- GB: PureGym #13, The Gym Group #28, Everyone Active #40, David Lloyd #42 on free; The Body Coach #7 on grossing with Hevy #14 and Gravl #24. — [Play charts GB](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=gb)
- AU: Planet Fitness Australia #2, Lyfta #8, ROXFIT #11, Hevy #12 on free; Sweat #8, Gravl #13, Hevy #14, Lyfta #15, Centr #21 on grossing. — [Play charts AU](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=au)
- CA: Chair Workout at Home #1 and Lyfta #6 on free; Fitbod #11, Hevy #13, Lyfta #17, Gravl #21 on grossing.
- DE: insurers lead free (27 health-medical in the top 50); MySports #21, McFIT #34, Lyfta #38, Hevy #39; grossing has MCI #10, Freeletics #13, Gymondo #19, Hevy #23, Alpha Progression #24. — [Play charts DE](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=de)
- IN: NoiseFit, boAt and Fastrack wearables and insurers lead; Gym Workout Tracker & Fitness #16 and Hevy #24 on free; Muscle Monster #3, Hevy #12, Arise #17 on grossing.
- BR: Wellhub #2, TotalPass #4, Next Fit #11, Smart Fit #18, Befit #22 on free; grossing top 50 has 16 training apps, led by Befit #3, Hevy #9, Gym WP #12. — [Play charts BR](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=br)

### Inferences
- Hevy and Lyfta are the only trackers charting in all seven storefronts.
- Brazil's 19 gym-chain and club-software apps in the free top 200 (India 2) indicate that gym-operator software is the main route to gym-goers there.

### Gaps
- IN and BR were covered by charts only; no keyword searches were run there.
