# iOS App Store landscape for gym / strength-training workout apps (store data harvested 11 December 2026)

## Key findings

- **Coverage (11 Dec 2026, 06:52–08:11 UTC).** 30 chart feeds, 236 keyword searches and 355 lookup calls yielded 10,445 unique apps; 7,082 are fitness-relevant, of which 4,985 are gym/strength core (1,492 logging trackers, 571 AI planners, 1,667 program or coaching apps, 1,255 niche tools and disciplines) and 798 mass-market home-workout apps — [search API](https://itunes.apple.com/search?term=gym+workout&entity=software&country=us&limit=200), [lookup API](https://itunes.apple.com/lookup?id=1041517543,464254577,1458862350&country=us).
- **Charts stop at 100.** Feeds requested with `limit=200` return at most 100 entries; top-200 shares cannot be measured — [US free feed](https://itunes.apple.com/us/rss/topfreeapplications/limit=200/genre=6013/json).
- **A thin slice of downloads, a thicker slice of revenue.** Across five storefronts gym/strength apps hold 43 of 500 top-100 free slots (8.6%) but 93 of 500 top-100 grossing slots (18.6%); in the US 9 and 20 — [US grossing feed](https://itunes.apple.com/us/rss/topgrossingapplications/limit=200/genre=6013/json).
- **Few names carry the category.** US Health & Fitness: Ladder #7 free / #2 grossing (#54 on the overall grossing chart), Hevy #25 / #34, Liftoff #33 / #36, Fitbod #34 / #24, Lyfta #44 free, STNDRD #12 grossing, Strong #55 grossing. Only Hevy, Strong, Ladder, Liftoff, Lyfta and Sweat chart (free or grossing) in all five storefronts — [US overall grossing feed](https://itunes.apple.com/us/rss/topgrossingapplications/limit=200/json).
- **Keyword visibility is concentrated.** Of 59 generic keywords, Fitbod is in the US top 10 for 40 (#1 for 9), Strong 29 (#1 for 7), Gymverse 23, Hevy 21, Leap's Home Workout 18, Ladder 14; ten apps hold 32.5% of the 590 top-10 slots — [search "workout planner"](https://itunes.apple.com/search?term=workout+planner&entity=software&country=us&limit=200).
- **Tracker terms are a Strong/Hevy duopoly** (#1/#2 on "workout tracker", "gym tracker", "gym log"); planner and AI terms belong to Fitbod, head terms ("workout") to mass-market publishers — [search "workout tracker"](https://itunes.apple.com/search?term=workout+tracker&entity=software&country=us&limit=200).
- **Rivals rank on every brand term.** Each owner is #1 for its own name, but Fitbod and Hevy are each in the top 10 for six other brands' terms; Strong, JEFIT and Gymverse for four — [search "hevy"](https://itunes.apple.com/search?term=hevy&entity=software&country=us&limit=200).
- **Scale is extremely skewed.** Of 4,890 core apps in the US store, 41% have zero ratings and 88% fewer than 100; 224 have ≥1,000, 64 ≥10,000 and 9 ≥100,000; the ten largest hold 47% of all ratings — [lookup API](https://itunes.apple.com/lookup?id=1041517543,464254577,1458862350&country=us).
- **Rating average and price do not differentiate.** Median rating 4.75; 2.4% charge upfront — [lookup API](https://itunes.apple.com/lookup?id=1041517543,464254577,1458862350&country=us).
- **Supply exploded in 2026.** 47% of the core apps found (2,318) were first released in 2026 (trackers: 67%); the whole cohort has about 26,000 US ratings — [search "gym log"](https://itunes.apple.com/search?term=gym+log&entity=software&country=us&limit=200).
- **Leaders ship constantly.** 45% of core apps were updated within 30 days, seven of the nine apps above 100,000 ratings among them; mass-market home-workout apps are the stale segment (35% untouched for two years) — [lookup API](https://itunes.apple.com/lookup?id=1041517543,464254577,1458862350&country=us).
- **Breakthrough newcomers are rare.** 396 workout apps released since January 2025 hold a US top-50 keyword rank or a chart position, but only 12 have ≥1,000 US ratings (Symmetry, MacroFactor Workouts, Thelo, uFit AI among them) — [lookup](https://itunes.apple.com/lookup?id=6474446718,6737156524&country=us).
- **Countries.** Hevy ranks higher abroad (free: CA #3, GB #6, AU #9, DE #15) than in the US (#25); grossing charts are far more international than free charts; Germany has its own leaders (MCI, Freeletics, Gymondo, MyFitCoach, Alpha Progression, fin) — [CA free feed](https://itunes.apple.com/ca/rss/topfreeapplications/limit=200/genre=6013/json), [DE grossing feed](https://itunes.apple.com/de/rss/topgrossingapplications/limit=200/genre=6013/json).

## Data, files and method

All figures are store-reported values pulled by script from Apple's public endpoints on 2026-12-11, 06:52–08:11 UTC. Rating counts are lifetime and per storefront; they proxy scale and are not downloads. Segment codes (ST strength_tracker, AI ai_planner, PC programs_coaching, ND niche_discipline, MM massmarket_home_workout, GC gym_chain_member, WE wearable_platform_equipment, B2B coaching_platform_b2b, NU nutrition_adjacent, OF other_fitness, x = outside the universe) are my classification, not Apple's.

Files in `research_data/Gym workout apps store research/ios/`: `ios_charts.csv` (2,968 rows), `ios_keyword_rankings.csv` (43,919), `ios_apps_master.csv` (10,445 apps, 71 columns), `ios_apps_master.json` (core fields plus description; text cut for tier-3 and non-universe apps to stay under 15 MB), `ios_apps_master_full.json.gz` (untruncated), `ios_universe.csv` (7,082), `ios_collection_log.csv` (621 fetches with timestamps), helpers `ios_keyword_top10.csv`, `ios_chart_segment_shares.csv`, `ios_web_search_check.csv`. Scripts `ios_01`–`ios_07` (07 recomputes every figure below), `ios_classify.py` and `ios_segment_overrides.csv` are in `scripts/`.

- Charts: 5 storefronts × 3 charts × Health & Fitness and overall, fetched 06:57:02–06:58:30 UTC — [GB free feed](https://itunes.apple.com/gb/rss/topfreeapplications/limit=200/genre=6013/json).
- Search: 67 keywords in US, GB and AU; 15 core keywords in CA and DE; 5 German terms in DE (my addition). 84–199 results per call; no rate-limit errors — [search API](https://itunes.apple.com/search?term=gym&entity=software&country=gb&limit=200).
- Lookup: all ids in all five storefronts; found US 10,130, GB 9,910, AU 9,900, CA 9,962, DE 9,319 — [lookup API](https://itunes.apple.com/lookup?id=1458862350&country=de).
- Classification: ordered rules on name, then description, plus developer lists for white-label vendors and high-volume publishers, then 183 hand-reviewed overrides (chart apps, largest apps, keyword leaders). Per the brief, gym apps from 24 high-volume publishers (Gymverse, Muscle Booster, Leap's Gym Workout Planner) sit in MM.
- Tiers: tier 1 = ≥50,000 ratings in any storefront, Health & Fitness top 50 free/grossing or top 10 paid, or ≥8 US keywords in the top 10 (207 apps); tier 2 = ≥2,000 ratings, any chart appearance, ≥2 top-10 or ≥10 top-50 keywords (616); tier 3 = the rest (6,259).

## Which apps hold the Health & Fitness charts, and what share is gym or strength?

### Takeaway
Gym/strength apps take 3–7 of each storefront's top 50 free and 7–12 of the top 50 grossing; nutrition, wearables, gym-chain and non-fitness health apps fill most of the rest. Top-200 composition is unavailable.

### Cited Findings
- Category mix, apps in top 50 / top 100 — [US free](https://itunes.apple.com/us/rss/topfreeapplications/limit=200/genre=6013/json), [US grossing](https://itunes.apple.com/us/rss/topgrossingapplications/limit=200/genre=6013/json), [GB](https://itunes.apple.com/gb/rss/topgrossingapplications/limit=200/genre=6013/json), [AU](https://itunes.apple.com/au/rss/topgrossingapplications/limit=200/genre=6013/json), [CA](https://itunes.apple.com/ca/rss/topgrossingapplications/limit=200/genre=6013/json), [DE](https://itunes.apple.com/de/rss/topgrossingapplications/limit=200/genre=6013/json):

| Storefront, chart (apps in feed) | Gym/strength | Home workout (mass-market) | Gym chains / access | Wearables, equipment, B2B | Nutrition | Other fitness | Meditation, sleep, habit | Other health |
|---|---|---|---|---|---|---|---|---|
| US free (100) | 6/9 | 0/2 | 5/10 | 4/13 | 9/12 | 7/13 | 4/9 | 15/32 |
| GB free (100) | 3/7 | 0/1 | 7/11 | 3/9 | 11/13 | 9/13 | 4/12 | 13/34 |
| AU free (100) | 7/11 | 0/1 | 10/15 | 6/18 | 8/12 | 5/11 | 1/3 | 13/29 |
| CA free (100) | 7/9 | 0/3 | 5/7 | 8/12 | 10/16 | 7/10 | 1/13 | 12/30 |
| DE free (100) | 4/7 | 0/1 | 9/13 | 5/17 | 5/13 | 6/9 | 1/6 | 20/34 |
| US grossing (100) | 7/20 | 2/4 | 0/0 | 6/7 | 12/17 | 3/7 | 9/22 | 11/23 |
| GB grossing (100) | 12/19 | 1/3 | 0/0 | 6/7 | 10/18 | 7/13 | 8/20 | 6/20 |
| AU grossing (100) | 11/19 | 2/3 | 0/0 | 6/7 | 10/16 | 6/15 | 6/19 | 9/21 |
| CA grossing (100) | 8/18 | 1/6 | 0/0 | 6/9 | 13/18 | 3/8 | 9/20 | 10/21 |
| DE grossing (100) | 7/17 | 2/5 | 1/1 | 7/12 | 13/19 | 5/13 | 8/14 | 7/19 |

- US top 100 by segment: free ST 4, AI 2, PC 2, ND 1; grossing PC 14, ST 4, AI 2 — [US grossing](https://itunes.apple.com/us/rss/topgrossingapplications/limit=200/genre=6013/json).
- Paid charts are a different market: gym/strength entries (US 4, GB 11, AU 19, CA 12, DE 11) are almost all timers, bleep-test tools and equipment-specific exercise libraries; no tracker or AI planner is in the US paid feed — [US paid](https://itunes.apple.com/us/rss/toppaidapplications/limit=200/genre=6013/json).
- US snapshot, ranks 1–12 (ranks 1–100 for all storefronts in `ios_charts.csv`) — [US free](https://itunes.apple.com/us/rss/topfreeapplications/limit=200/genre=6013/json), [US paid](https://itunes.apple.com/us/rss/toppaidapplications/limit=200/genre=6013/json), [US grossing](https://itunes.apple.com/us/rss/topgrossingapplications/limit=200/genre=6013/json):

| # | Top free | Top paid | Top grossing |
|---|---|---|---|
| 1 | Oura (WE) | Streaks (x) | MyFitnessPal (NU) |
| 2 | BitePal (NU) | AutoSleep (WE) | Ladder (PC) |
| 3 | Planet Fitness (GC) | HeartWatch (WE) | Flo (x) |
| 4 | Flo (x) | Seconds Pro (ND) | Strava (OF) |
| 5 | AHEALTH (OF) | White Noise (x) | Calm (x) |
| 6 | Strava (OF) | Air & Space Fitness Calc. (ND) | Peloton (WE) |
| 7 | Ladder (PC) | Blood Type Diet (NU) | Hatch Sleep (x) |
| 8 | Rula (x) | Clock Yourself (x) | Hume Health (WE) |
| 9 | Cal AI (NU) | WorkOutDoors (WE) | Cal AI (NU) |
| 10 | Scrambly (OF) | BrainWave (x) | Google Health/Fitbit (WE) |
| 11 | Yuka (NU) | HealthFit (WE) | MacroFactor (NU) |
| 12 | Sweatcoin (OF) | Calm Harm (x) | STNDRD (PC) |

- Gym/strength apps and their ranks (free top 60, grossing top 40) — free feeds for [US](https://itunes.apple.com/us/rss/topfreeapplications/limit=200/genre=6013/json), [GB](https://itunes.apple.com/gb/rss/topfreeapplications/limit=200/genre=6013/json), [AU](https://itunes.apple.com/au/rss/topfreeapplications/limit=200/genre=6013/json), [CA](https://itunes.apple.com/ca/rss/topfreeapplications/limit=200/genre=6013/json), [DE](https://itunes.apple.com/de/rss/topfreeapplications/limit=200/genre=6013/json) and the grossing feeds above:

- **US**: free Ladder 7, Hevy 25, Liftoff 33, Fitbod 34, Lyfta 44, ROXFIT 46; grossing Ladder 2, STNDRD 12, Fitbod 24, Sweat 28, Hevy 34, Liftoff 36
- **GB**: free Hevy 6, Liftoff 29, Lyfta 35, Logr 53; grossing The Body Coach 6, Ladder 12, Hevy 17, Fitbod 22, Sweat 25, Strong 31, Courtney Black Fitness 33, ShredFast 38, EvolveYou 40
- **AU**: free ROXFIT 1, Hevy 9, Lyfta 25, 6 Strong 33, Liftoff 35, STNDRD 37, Ladder 44; grossing STNDRD 5, Ladder 6, Sweat 7, Centr 14, KIC Wellness 17, Hevy 18, Move With Us 23, Fitbod 24, Strong 32, Liftoff 36
- **CA**: free Hevy 3, Lyfta 7, Ladder 22, Liftoff 34, Logr 36, Fitbod 39, Top Challenger 47, STNDRD 58; grossing Ladder 2, STNDRD 5, Sweat 14, Fitbod 15, Hevy 23, BODi Fitness 33, Lyfta 35
- **DE**: free Hevy 15, fin 20, Lyfta 29, Logr 45, Fitness App (Fitness Online) 55; grossing MCI 6, Freeletics 19, Hevy 34, Sweat 35

- Overall charts (top 100, all genres): the only gym/strength app on an overall free chart is ROXFIT (AU #54); overall grossing has Ladder (US #54, CA #56) and STNDRD (AU #77, CA #81) — [US overall grossing](https://itunes.apple.com/us/rss/topgrossingapplications/limit=200/json), [AU overall free](https://itunes.apple.com/au/rss/topfreeapplications/limit=200/json).
- Freshness: each feed's `updated` stamp tracked the request second (`2026-12-10T22:57:02-07:00` for a 06:57:02 UTC request), so it is a generation time, not a chart-computation time. Ranks 1–25 of the US free feed matched Apple's public web chart exactly — [web chart](https://apps.apple.com/us/iphone/charts/6013).

### Inferences
- Program and coaching subscriptions (Ladder, STNDRD, Sweat, Centr) out-earn their download rank; trackers (Hevy, Liftoff, Lyfta) rank on downloads first. Strong grosses (#55) without charting on free.
- A new gym app competes for chart attention with gym-chain apps and calorie counters as much as with other trackers.

### Gaps
- Ranks 101–200 are not obtainable from the legacy RSS endpoint; no other endpoint was used.
- Paid feeds omit some store entries (two of the web chart's top 25 paid, apparently app bundles), so paid ranks can be a few places better than on the store.
- One snapshot (a Friday in December); no trend.

## Who ranks for each keyword, who has the broadest visibility, and who ranks on competitors' brand terms?

### Takeaway
A dozen incumbents own the first page for almost every generic term; new apps appear mainly from rank 11 down.

### Cited Findings
- US top 10 for 13 core keywords — [search API](https://itunes.apple.com/search?term=gym+workout&entity=software&country=us&limit=200) (all keywords and storefronts in `ios_keyword_top10.csv`):

| Keyword | US top 10, API order |
|---|---|
| gym workout | Gym Workout Planner (Leap); Fitness App (Fitness Online); Fitbod; SHRED; Gymverse; Workout for Women (Fast Builder); Fitness & Bodybuilding Pro (VGFIT); FitnessAI; Ladder; Home Workout (Leap) |
| gym | Liftoff; Home Workout (Leap); Planet Fitness; Fitbod; Hevy; Fitness App (Fitness Online); Gymverse; Gym Workout Planner (Leap); Strong; SmartGym |
| workout | Home Workout (Leap); Workout for Women (Fast Builder); Fitbod; Workout for Women (Leap); Apple Fitness; Ladder; Liftoff; Gymverse; Six Pack in 30 Days (Leap); Alive (W. Simmons) |
| workout tracker | Strong; Hevy; Habit Tracker; RepCount; Fitbod; Liftoff; Apple Fitness; Iron; Stronger; JEFIT |
| gym tracker | Strong; Hevy; Iron; SHRED; Habit Tracker; Liftoff; Fitbod; Stronger; RepCount; Forma |
| gym log | Strong; Hevy; Gript; Gym Log (M. Kim); Strive; RepCount; Gym Log+; GymNotes; Fitbod; GymBook |
| weight lifting | Hevy; Weightlifting App; SHRED; Fitbod; Strong; Ladder; Liftoff; StrongLifts 5x5; SmartGym; Gymverse |
| strength training | Muscle & Motion; Ladder; Strong; Hevy; Fitbod; Nike Training Club; Caliber; Workout for Women (Fast Builder); SmartGym; StrongLifts 5x5 |
| workout planner | Fitbod; Gymverse; Workout for Women (Fast Builder); Strong; Ladder; RoyalApp planner; Gym Life; Hevy; Home Workout (Leap); FitnessAI |
| workout plan | Fitbod; Fitness Coach (Luni); Ladder; Gymverse; Workout for Women (Fast Builder); Strong; Fitness App (Fitness Online); Home Workout (Leap); SHRED; RoyalApp planner |
| bodybuilding | Bodybuilding.com; Fitness & Bodybuilding Pro (VGFIT); Dumbbell & Barbell Workouts; Fitbod; Fitness & Bodybuilding Workout; Home Workout (Leap); BodySpace Studios; Fitness App (Fitness Online); Fitness - Bodybuilding; STNDRD |
| ai workout | Fitbod; FitnessAI; Coachify AI; Zing AI; BodBot; Workout Trainer AI (Skimble); Flex AI; Adapt; Motra; Gymverse |
| personal trainer | SHRED; Ladder; Fitbod; Trainwell; Gymverse; Gravl; Future; FitnessAI; Kickoff; TrueCoach |

- Broadest visibility (generic keywords in US top 10 / all 67 keywords in top 50): Fitbod 40/51; Strong 29/43; Gymverse 23/43; Hevy 21/36; Home Workout (Leap) 18/28; Ladder 14/26; Fitness App (Fitness Online) 13/29; RepCount 12/26; Workout for Women (Fast Builder) 12/20; FitnessAI 10/36; Liftoff 9/24; JEFIT 8/41; SHRED 8/33; SmartGym 7/29 — [search "gym tracker"](https://itunes.apple.com/search?term=gym+tracker&entity=software&country=us&limit=200).
- Generic top-10 slots by segment: ST 29%, MM 22%, AI 17%, ND 14%, PC 11%. Median US rating count by position: ranks 1–3 56,041; 4–10 10,739; 11–50 1,018; 51–200 105 — [search "gym log"](https://itunes.apple.com/search?term=gym+log&entity=software&country=us&limit=200).
- Brand terms, US ranks 1–5 — [search "fitbod"](https://itunes.apple.com/search?term=fitbod&entity=software&country=us&limit=200), [search "strong"](https://itunes.apple.com/search?term=strong&entity=software&country=us&limit=200):

- **strong**: Strong; Hevy; STRONG Pilates; STRNG; STRONG Pilates Global
- **hevy**: Hevy; Strong; Fitbod; Liftoff; Gymverse
- **fitbod**: Fitbod; Workout for Women (Fast Builder); Fitness App (Fitness Online); Gymverse; SHRED
- **jefit**: JEFIT; Hevy; Fitbod; Fitness App (Fitness Online); Gymverse
- **stronglifts**: StrongLifts 5x5; stronglifts; Strong; Simply5x5; Hevy
- **boostcamp**: Boostcamp; Fitbod; Strong; Gymverse; Fitness App (Fitness Online)
- **caliber**: Caliber; Fitbod; Hevy; Workout for Women (Fast Builder); Caliber [non-fitness]
- **ladder**: Ladder; LadderVPN [non-fitness]; Card Ladder [non-fitness]; Ladder suite [non-fitness]; Fitbod

- Irrelevant apps win generic slots: "Habit Tracker" is #3 for "workout tracker" and #1 for "exercise tracker"; 7 of the top 10 for "ladder" and 4 for "caliber" are non-fitness apps — [search "ladder"](https://itunes.apple.com/search?term=ladder&entity=software&country=us&limit=200).
- API order versus the store: on the one web search page tested ("gym workout") the top 3 apps were identical and 9 of the API's top 10 were among the page's 10 apps, alongside two editorial cards — [web search page](https://apps.apple.com/us/iphone/search?term=gym%20workout).

### Inferences
- The API ranking rewards title match plus rating volume, so a newcomer reaches page one only on exact long-tail phrases (Gript on "workout log", RP Hypertrophy on "hypertrophy").
- "Gym log", "progressive overload" and calculator or timer terms have the least defended first pages; "workout tracker", "workout planner" and "ai workout" the most.

### Gaps
- API order approximates but is not identical to in-app search (no ads, personalisation, app events or editorial cards).
- The web search page embeds only the first 10 apps and `apps.apple.com/robots.txt` disallows `*/search?*`, so the 15-keyword web capture was not run — [robots.txt](https://apps.apple.com/robots.txt).
- CA and DE cover 15 keywords; search volume is not available from these endpoints.

## What does the gym/strength universe look like (scale, ratings, price, age, recency, size, concentration)?

### Takeaway
Thousands of apps, almost all free, new and unrated; a few dozen incumbents hold nearly all the ratings.

### Cited Findings
- Segment profile, US storefront — [lookup API](https://itunes.apple.com/lookup?id=1041517543,464254577,1458862350&country=us) (`ios_universe.csv`):

| Segment | Apps (US store) | 0 ratings | ≥1k / ≥10k / ≥100k | Top-10 share of ratings | Median avg rating* | Paid upfront | Updated ≤30 / ≤90 / ≤365 d | First released 2025 / 2026 | Median size (MB) |
|---|---|---|---|---|---|---|---|---|---|
| strength_tracker | 1,468 | 45% | 41 / 9 / 3 | 82% | 4.78 | 1.3% | 57% / 75% / 91% | 11% / 67% | 59 |
| ai_planner | 568 | 39% | 27 / 10 / 1 | 87% | 4.73 | 0.4% | 50% / 66% / 90% | 19% / 64% | 75 |
| programs_coaching | 1,601 | 42% | 86 / 28 / 5 | 71% | 4.75 | 1.7% | 33% / 56% / 80% | 11% / 28% | 80 |
| niche_discipline | 1,253 | 38% | 70 / 17 / 0 | 61% | 4.75 | 5.3% | 43% / 59% / 79% | 11% / 42% | 48 |
| **gym/strength core (4 segments)** | 4,890 | 41% | 224 / 64 / 9 | 47% | 4.75 | 2.4% | 45% / 64% / 84% | 12% / 47% | 65 |
| massmarket_home_workout | 795 | 21% | 119 / 40 / 8 | 65% | 4.72 | 2.1% | 23% / 38% / 56% | 8% / 15% | 80 |

\* apps with ≥50 ratings.

- Top 40 gym/strength core apps by US rating count — [lookup API](https://itunes.apple.com/lookup?id=1041517543,464254577,1458862350&country=us); the product pages for [Hevy](https://apps.apple.com/us/app/id1458862350), [Strong](https://apps.apple.com/us/app/id464254577) and [Fitbod](https://apps.apple.com/us/app/id1041517543) showed the same counts:

| # | App | Seg | US ratings | Avg | First released | H&F free/grossing rank (US) | Keywords top10/top50 |
|---|---|---|---|---|---|---|---|
| 1 | BODi Fitness | PC | 299,445 | 4.88 | 2015 | –/51 | 0/6 |
| 2 | Fitbod | AI | 292,250 | 4.81 | 2015 | 34/24 | 47/51 |
| 3 | Nike Training Club | PC | 283,760 | 4.85 | 2009 | –/– | 6/16 |
| 4 | FitOn | PC | 282,650 | 4.87 | 2018 | –/– | 1/9 |
| 5 | Ladder | PC | 233,436 | 4.95 | 2020 | 7/2 | 15/26 |
| 6 | Strong | ST | 108,575 | 4.86 | 2011 | –/55 | 34/43 |
| 7 | Hevy | ST | 108,325 | 4.92 | 2019 | 25/34 | 28/36 |
| 8 | V Shred | PC | 107,720 | 4.73 | 2018 | –/– | 0/0 |
| 9 | Liftoff | ST | 107,075 | 4.83 | 2023 | 33/36 | 11/24 |
| 10 | SugarWOD | ND | 91,191 | 4.90 | 2013 | –/– | 1/1 |
| 11 | Interval Timer (Float Tech) | ND | 87,632 | 4.84 | 2016 | –/– | 1/3 |
| 12 | StrongLifts 5x5 | ST | 77,003 | 4.85 | 2011 | –/– | 5/22 |
| 13 | Tabata Timer (A. Seth) | ND | 73,746 | 4.81 | 2013 | –/– | 0/1 |
| 14 | Timer Plus | ND | 61,904 | 4.80 | 2017 | –/– | 0/1 |
| 15 | Aaptiv | PC | 57,662 | 4.70 | 2014 | –/– | 0/0 |
| 16 | FitnessAI | AI | 56,041 | 4.70 | 2018 | –/– | 10/36 |
| 17 | SmartWOD Timer | ND | 54,034 | 4.94 | 2017 | –/– | 1/1 |
| 18 | JEFIT | ST | 47,554 | 4.76 | 2011 | –/– | 13/41 |
| 19 | Alive (W. Simmons) | PC | 45,062 | 4.90 | 2020 | –/42 | 3/6 |
| 20 | Sweat | PC | 43,405 | 4.63 | 2015 | –/28 | 2/5 |
| 21 | SHRED | AI | 40,512 | 4.82 | 2018 | –/– | 9/33 |
| 22 | Playbook | PC | 38,037 | 4.92 | 2016 | –/– | 0/0 |
| 23 | Fitness App (Fitness Online) | PC | 37,642 | 4.73 | 2016 | –/– | 17/29 |
| 24 | ALO Wellness Club | PC | 35,375 | 4.90 | 2013 | 96/– | 0/0 |
| 25 | SmartGym | AI | 35,290 | 4.70 | 2014 | –/– | 8/29 |
| 26 | HIIT Workouts & Timer (Fast Builder) | ND | 31,092 | 4.83 | 2014 | –/– | 1/1 |
| 27 | Zing AI | AI | 30,782 | 4.77 | 2021 | –/– | 4/15 |
| 28 | Bodybuilding.com | PC | 29,169 | 4.56 | 2018 | –/– | 2/6 |
| 29 | Seconds Interval Timer | ND | 23,870 | 4.68 | 2011 | –/– | 0/2 |
| 30 | Freeletics | AI | 22,302 | 4.64 | 2013 | –/– | 1/6 |
| 31 | Centr | PC | 21,475 | 4.76 | 2019 | –/54 | 1/8 |
| 32 | TRX | PC | 20,714 | 4.64 | 2015 | –/– | 0/1 |
| 33 | EvolveYou | PC | 19,757 | 4.84 | 2019 | –/– | 2/6 |
| 34 | Interval Timer (Neo Pixel) | ND | 19,439 | 4.49 | 2010 | –/– | 1/1 |
| 35 | Pushscroll | ND | 18,397 | 4.69 | 2025 | –/– | 0/1 |
| 36 | Stronger | ST | 18,234 | 4.77 | 2022 | –/– | 6/26 |
| 37 | Tabata Pro | ND | 17,713 | 4.85 | 2010 | –/– | 0/1 |
| 38 | Peloton Strength+ | PC | 17,410 | 4.77 | 2024 | –/– | 0/2 |
| 39 | Volt | AI | 16,947 | 4.72 | 2017 | –/– | 0/5 |
| 40 | Keep (China) | PC | 16,542 | 4.84 | 2015 | –/– | 0/0 |

- Largest mass-market apps for comparison: BetterMe 716k; Workout for Women (Fast Builder) 533k; JustFit 216k; Gymverse 166k; Muscle Booster 141k; Seven 138k; Home Workout (Leap) 132k; 7 Minute Workout (Fast Builder) 124k; LazyFit 83k; FitMe 81k — [lookup](https://itunes.apple.com/lookup?id=1264546236,839285684,1048454034&country=us).
- Cohorts: trackers first released per year 65 (2023), 63 (2024), 163 (2025), 983 (2026); AI planners 24, 24, 108, 364. Of the 2,901 core apps released in 2025–2026, 18 have ≥1,000 ratings — [lookup API](https://itunes.apple.com/lookup?id=1041517543,464254577,1458862350&country=us).
- Recency by scale: updated within 30 days 44% of zero-rating core apps, 64% at 10k–100k, 78% at 100k+. Size: median 65 MB; tier 1–2 apps 111 MB — [lookup API](https://itunes.apple.com/lookup?id=1041517543,464254577,1458862350&country=us).
- Paid upfront: 115 core apps, median $2.99; the largest is Seconds Pro ($7.99; 12,214 ratings; US paid #4) — [lookup](https://itunes.apple.com/lookup?id=363978811&country=us).
- Concentration: 4,579 developers publish the 4,890 core apps (96% have one). In mass-market, 46 publishers with three or more apps hold 38% of 795 apps; 13 developers (mostly white-label vendors such as PushPress) hold 46% of gym-chain apps — [lookup API](https://itunes.apple.com/lookup?id=1041517543,464254577,1458862350&country=us).

### Inferences
- The 2026 jump (about 200 new core apps a month versus about 50 in 2025) points to much cheaper app production; discovery, not building, is the constraint.
- Ratings near 4.8 are table stakes; rating volume and update cadence separate leaders from the tail.

### Gaps
- Cohorts describe apps that are live and surfaced in the top 200 results of 72 keywords; delisted apps and deeper-ranked apps are missing, so older cohorts are understated.
- Rating counts can be reset by developers and are not downloads or revenue; in-app prices are not in these endpoints.
- Long-tail labels are rule-based; of roughly 1,300 apps checked by hand about one in seven needed an override, mostly between programs_coaching, health and other fitness.

## Which newcomers (first released since January 2025) already rank?

### Takeaway
Hundreds of new apps reach a top 50 on some keyword, but very few have traction.

### Cited Findings
- 396 workout apps (four core segments plus MM) released since 2025-01-01 hold a US top-50 rank on one of 41 gym-specific keywords or a chart position: ST 211, AI 98, PC 55, MM 16, ND 16; 310 are 2026 releases; 58 have a US top-10 rank; 16 are on a chart; 12 have ≥1,000 ratings — [search API](https://itunes.apple.com/search?term=gym+tracker&entity=software&country=us&limit=200).
- Apps released since 2025 hold 16% of US top-10 slots and 25% of top-50 slots on those keywords — [search "lift log"](https://itunes.apple.com/search?term=lift+log&entity=software&country=us&limit=200).
- Selected newcomers — [lookup](https://itunes.apple.com/lookup?id=6474446718,6737156524,6809832168,6797734161&country=us), [DE free feed](https://itunes.apple.com/de/rss/topfreeapplications/limit=200/genre=6013/json):

| App | Seg | Released | US ratings | Best US core-keyword rank | Core keywords US top10/top50 | H&F chart positions |
|---|---|---|---|---|---|---|
| Symmetry | ST | 2025-06 | 7,436 | 13 (gym) | 0/6 | us free 72, us grossing 99 |
| MacroFactor Workouts | ST | 2026-01 | 5,181 | 17 (workout tracker) | 0/6 | ca grossing 85 |
| Thelo | AI | 2025-01 | 4,626 | 16 (ai workout) | 0/4 | – |
| uFit AI | AI | 2025-10 | 4,371 | 19 (gym planner) | 0/8 | – |
| Gymtone | PC | 2026-06 | 1,017 | 26 (gym workout planner) | 0/6 | – |
| RP Hypertrophy | AI | 2025-12 | 358 | 1 (hypertrophy) | 1/3 | – |
| Gript | ST | 2026-06 | 83 | 2 (workout log) | 3/6 | – |
| openGym | ST | 2026-10 | 56 | 5 (gym routine) | 2/4 | – |
| Logr | ST | 2026-09 | 28 | 23 (gym workout) | 0/4 | gb free 53, ca free 36, de free 45, de grossing 94 |
| fin | ST | 2026-08 | 0 | – | 0/0 | de free 20, de grossing 42 |

### Inferences
- Symmetry (AI body scan plus free tracker) and MacroFactor Workouts (an existing nutrition audience) show two working routes: a novel hook or a transferred audience.
- Logr and fin chart with almost no ratings, which suggests paid acquisition or a launch spike rather than organic search.

### Gaps
- `releaseDate` is the first release of the app record; relaunches under a new id look new.
- Chart presence is a one-day snapshot; staying power is unknown.

## How do US, GB, AU, CA and DE differ?

### Takeaway
The same global leaders appear everywhere in a different order; revenue charts are shared, download charts are local, and Germany is the most distinct market.

### Cited Findings
- Overlap with the US top 100: free GB 41, AU 46, CA 55, DE 24 apps; grossing GB 67, AU 68, CA 79, DE 49 — [DE grossing feed](https://itunes.apple.com/de/rss/topgrossingapplications/limit=200/genre=6013/json).
- Keyword top 10 versus the US: GB 7.0 shared apps on average and the same #1 on 41 of 67 keywords; AU 6.6 and 35 of 67; CA 7.1 and 8 of 15; DE 5.3 and 6 of 15 — [search GB](https://itunes.apple.com/search?term=gym+tracker&entity=software&country=gb&limit=200).
- Store-reported rating counts by storefront — [lookup GB](https://itunes.apple.com/lookup?id=1458862350,464254577,1041517543&country=gb), [lookup DE](https://itunes.apple.com/lookup?id=1458862350,464254577,1041517543&country=de):

| App | US | GB | AU | CA | DE |
|---|---|---|---|---|---|
| Fitbod | 292,250 | 16,545 | 9,948 | 25,392 | 1,770 |
| Ladder | 233,436 | 16,743 | 12,121 | 27,944 | 746 |
| Strong | 108,575 | 23,932 | 13,420 | 13,032 | 10,139 |
| Hevy | 108,325 | 33,373 | 20,535 | 23,649 | 14,438 |
| Liftoff | 107,075 | 16,496 | 6,309 | 12,923 | 5,403 |
| Nike Training Club | 283,760 | 55,667 | 32,448 | 72,670 | 40,644 |
| Freeletics | 22,302 | 10,651 | 3,675 | 5,699 | 53,163 |
| Gymondo | 901 | 1,032 | 37 | 100 | 72,092 |
| The Body Coach | 373 | 39,800 | 645 | 166 | 177 |
| Centr | 21,475 | 5,326 | 12,022 | 3,964 | 1,160 |

- Summed over core apps, rating counts relative to the US are GB 17%, CA 14%, DE 11%, AU 10%; Hevy's are 31%, 22%, 13% and 19%, Fitbod's 6%, 9%, 1% and 3% — [lookup AU](https://itunes.apple.com/lookup?id=1458862350,1041517543&country=au), [lookup CA](https://itunes.apple.com/lookup?id=1458862350,1041517543&country=ca).
- Charting locally but not in the US: GB The Body Coach (grossing #6), Courtney Black, ShredFast, MARCHON; AU KIC Wellness (#17), Move With Us (#23); DE MCI (grossing #6), Freeletics (#19), MyFitCoach (#41), fin (free #20), Gymondo (#48). ROXFIT (Hyrox) is #1 free in AU versus #46 in the US — [GB grossing feed](https://itunes.apple.com/gb/rss/topgrossingapplications/limit=200/genre=6013/json), [AU free feed](https://itunes.apple.com/au/rss/topfreeapplications/limit=200/genre=6013/json).
- Gym-chain and gym-access apps hold 5 (US, CA), 7 (GB), 9 (DE) and 10 (AU) of the top 50 free, all local (Planet Fitness, PureGym, GoodLife, EGYM Wellpass, McFIT) — [GB free feed](https://itunes.apple.com/gb/rss/topfreeapplications/limit=200/genre=6013/json).
- German terms in DE: "trainingstagebuch" Hevy, GymBook, RepCount, Strong; "trainingsplan" Fitness Online, Hevy, Alpha Progression, MyFitCoach — [search DE](https://itunes.apple.com/search?term=trainingstagebuch&entity=software&country=de&limit=200).

### Inferences
- Hevy is the most internationally balanced tracker; Fitbod and Ladder are US-centred.
- English-language creator programs travel across US, GB, AU and CA; Germany rewards localised listings (Hevy, Lyfta and Logr ship German titles) and has home-grown planners.

### Gaps
- CA and DE keyword coverage is 15 English keywords plus 5 German terms; no French-Canadian terms.
- Rating counts are cumulative, so they lag current momentum in each country.
