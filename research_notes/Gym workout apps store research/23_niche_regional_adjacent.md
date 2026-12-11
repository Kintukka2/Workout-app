# 23 — Adjacent and niche corners of the gym workout app market: disciplines, tools, regions, open source, wearables (App Store and Google Play, 11 December 2026)

As of 11 December 2026. Labels: **SR** store-reported (listing, chart feed or lookup read 11 Dec 2026) · **CS** company-stated · **TP** third-party · **INF** my inference or calculation. iOS "ratings" are lifetime rating counts for one storefront; Play "installs" are lifetime worldwide `maxInstalls`. Tables are in `"/home/user/Workout-app/research_data/Gym workout apps store research/adjacent/"`: `niche_leaders.csv` (118 rows), `regional_leaders.csv` (66), `open_source_apps.csv` (11), `wearable_platform_footprint.csv` (18), plus `keyword_supply_weakness.csv`, `au_gym_strength_top.csv`, `niche_subsegment_summary.csv`, `program_mentions_in_listings.csv`, `adjacent_stats.json` (every aggregate below) and `adjacent_data_dictionary.csv`. Scripts: `scripts/adjacent_*.py|mjs`. New fetches: 131 App Store listing pages, 67 Play listings, 55 Play discovery searches, 12 project pages; 2 web searches.

## Key findings

1. **Discipline niches are one to two orders of magnitude smaller than the core trackers.** US App Store rating totals [SR]: powerlifting 30,509 (65 apps), kettlebell 4,973 (70), lifting calculators 3,291 (99), Olympic weightlifting about 200, against 108,000+ each for Strong and Hevy — `niche_subsegment_summary.csv`, [lookup](https://itunes.apple.com/lookup?id=1062989244,1515756471&country=us).
2. **Each niche has one scaled leader and a tail**: SugarWOD 91,191 US ratings (CrossFit, paid by gyms), StrongLifts 77,003, Thenx 12,455 (calisthenics; Thenics has 8.2M Play installs), JuggernautAI 5,653 ($34.99/month), ROXFIT 4,959 (Hyrox) [SR] — `niche_leaders.csv`.
3. **Programme-specific apps are small utilities, and mainstream trackers do not market against them.** Ten 5/3/1, nSuns, GZCL, Starting Strength and 5x5 apps other than StrongLifts total 27,283 US ratings; 11 of 152 general apps with 1,000+ US ratings name a classic programme in their listing; only Boostcamp names 5/3/1, nSuns and GZCL together [SR/INF] — `program_mentions_in_listings.csv`.
4. **Hyrox is the only discipline with chart momentum**: ROXFIT is #1 free in Australia, #46 in the US (iOS) and #11 on Play AU; every other Hyrox app has under 200 US ratings [SR] — [AU free feed](https://itunes.apple.com/au/rss/topfreeapplications/limit=200/genre=6013/json).
5. **Tools are widely used and barely monetised**: interval timers hold 521,124 US ratings (376 apps) and 55.3M Play installs (48 apps), yet one tool app reaches any iOS grossing top 100 (Germany #100) [SR] — `adjacent_stats.json`, [DE grossing feed](https://itunes.apple.com/de/rss/topgrossingapplications/limit=200/genre=6013/json).
6. **Outside the US, gym operators and benefit networks out-rate consumer apps**: PureGym 233,267 GB ratings (Hevy 33,373), Urban Sports Club 79,787 DE; Brazil's Play free top 200 has 19 chain, access or gym-software apps [SR] — `regional_leaders.csv`.
7. **Germany and the UK have home-grown consumer leaders, Canada has none**: Gymondo 72,092 DE ratings (901 US), The Body Coach 39,800 GB (373 US); Canada's largest local-majority app has 1,269 ratings [SR] — [lookup DE](https://itunes.apple.com/lookup?id=1011796416&country=de).
8. **Australia**: Hevy leads trackers by AU ratings (20,535; Strong 13,420; Fitbod 9,948). Australian-built scale is in women's creator programmes (evvr. 29,083, Move With Us 10,921, KIC 10,913, Sweat 9,114) and Gravl; the largest Australian-seller logging tracker has 2,561 US ratings [SR/INF] — `au_gym_strength_top.csv`.
9. **Open source has attention, not store scale**: openGym shows 26.3k GitHub stars and 57 US ratings; wger 7.4k stars, 33,270 Play installs and a 2.78 Play score; Liftosaur is the largest on Play (109,611 installs) [SR] — `open_source_apps.csv`.
10. **Wearable and platform apps dwarf the category**: Samsung Health 2.30B installs, Google Health (Fitbit) 323.5M installs and 718,428 US iOS ratings, Peloton 820,550, Oura 334,216 [SR]. WHOOP, Garmin, Strava and Apple (beta) log sets and reps (note 08) — `wearable_platform_footprint.csv`.
11. **Women's strength is the best-monetised audience niche**: Sweat #28 and Alive #42 on US iOS grossing, $13–25 a month [SR] — [US grossing feed](https://itunes.apple.com/us/rss/topgrossingapplications/limit=200/genre=6013/json).
12. **Beginner gym apps barely exist by name**: ten gym apps carry "beginner" or "first time" in the title; the largest has 6 US ratings and still ranks #5 for "gym for beginners" (#1 in Australia) [SR] — `keyword_supply_weakness.csv`.
13. **Weakest search supply on both stores**: plate calculator, rep counter, progressive overload, barbell, 5x5, 1RM calculator, powerlifting, push pull legs, kettlebell workout [INF] — `keyword_supply_weakness.csv`.

## Discipline niches and programme-specific apps: leaders, pricing, what they do differently

### Takeaway
Each discipline is a small, loyal pocket served by one leader plus single-developer utilities; the value added is discipline logic (percentages of a training max, WOD scoring, race splits, skill progressions) that general trackers treat as free-form templates.

### Cited Findings
Leaders: US App Store ratings / Play installs [SR]. Segment totals use the harvesters' rule-based subsegments. — `niche_leaders.csv`, `niche_subsegment_summary.csv`, [lookup](https://itunes.apple.com/lookup?id=665516348,488580022,1192413645&country=us), [Play](https://play.google.com/store/apps/details?id=com.flatironssoftware.sugarwod&hl=en&gl=us)

| Niche (iOS apps, US ratings · Play apps, installs) | Leaders | Price [SR unless noted] |
|---|---|---|
| CrossFit / WOD (250, 116,175 · 7, 4.1M) | SugarWOD 91,191 / 600,861; SmartWOD Timer 54,034 / 2.50M; Wodify 17,069 / 409,161; CrossFit 3,786 / 552,402; btwb 1,531 / 368,462 | SugarWOD, Wodify, CrossFit: no in-app purchases; SmartWOD $2.99/month, $14.99/year |
| Programme-specific | StrongLifts 77,003 / 2.38M; 531 Strength 11,703 / 21,282; nSuns 4,905; 5/3/1 logger 3,254 / 250,066 (Play listing matched by inference); Starting Strength Legacy 2,561 / 32,599 | StrongLifts $11.99/month, $59.99/year (note 04); 531 Strength unlocks $1.99–6.99; KeyLifts $4.99 / $29.99 / $99.99 lifetime |
| Calisthenics (276, 101,958 · 37, 20.4M) | Thenx 12,455 / 3.59M; Heria Pro 7,554 / 2.71M; Hybrid Calisthenics 3,291 / 463,231; Calisteniapp 1,693 / 3.30M; Thenics 1,004 / 8.18M | $9–20/month, $60–120/year; Thenics $3.99/month, $39.99/year |
| Bodybuilding (name-based) | Bodybuilding.com 29,169 / 771,067; Muscle & Motion 7,806 / 1.86M; VGFIT Fitness & Bodybuilding 6,455 / 19.7M; Built With Science+ 6,283; STNDRD 5,155 | BodyFit $6.99–9.99/month; RP Hypertrophy $34.99/month (note 04) |
| Powerlifting (65, 30,509 · 68 with calculators, 1.26M) | JuggernautAI 5,653 / 103,635; Powerlift Pro 316; Sheiko Gold 192 / 23,152; Intensity 191 / 24,313 | JuggernautAI $34.99/month (note 04); Intensity $2.99/month, $34.99 lifetime |
| Hyrox / hybrid | ROXFIT 4,959 / 165,122; Hyro 166; Nonstop 162; ENDUR 139 / 10,311; FORMD 130 | ROXFIT Ultra $15.99/month, $79.99/year (A$23.99 / A$119.99); rivals $10–20/month |
| Kettlebell (70, 4,973 · 28, 1.39M) | Fitify Kettlebell – / 789,260; Axiom 1,749 / 208,920; Stark Kettlebell 548 / 56,635; KBMH 472 / 55,531 | Stark $4.99 up front; KBMH $11.99–29.99/month |
| Olympic weightlifting (8 dedicated apps found) | Super Weightlifting 136; WL Analysis 46; StrengthMark 15; Atlas 10 / 23 | WL Analysis $8.99 one-off |

- What they add: SugarWOD — box-published workouts, whiteboard leaderboards, "2900+ boxes", "500,000 affiliate athletes" [CS] — [listing](https://apps.apple.com/us/app/id665516348). btwb — fitness-level scoring, "100+ million results" [CS] — [listing](https://apps.apple.com/us/app/id583688662). ROXFIT — station splits, predicted finish, pacing against a past race, ticket alerts; "700,000+ athletes" on the listing, "600,000+" on its site [CS, conflicting] — [listing](https://apps.apple.com/us/app/id6476465403), [site](https://www.roxfit.app/). JuggernautAI — readiness-driven blocks and meet-day advisor [CS] — [listing](https://apps.apple.com/us/app/id1515756471). Thenics and Thenx — skill trees (muscle-up, planche) [CS] — [Play](https://play.google.com/store/apps/details?id=com.abad.thenics&hl=en&gl=us).
- Programme-specific scale: eleven dedicated apps total 104,286 US ratings, 74% of it StrongLifts; on Play they total 2.87M installs, 83% StrongLifts [SR/INF] — `niche_leaders.csv`.
- Absorption: of 152 general trackers, planners and programme apps with 1,000+ US ratings, 11 name a classic programme in their US description: Strong (Starting Strength, StrongLifts), Boostcamp (5/3/1, nSuns, GZCL, PPL, PHUL), Lyfta (PPL); Hevy, Liftoff and JEFIT name none [SR/INF] — `program_mentions_in_listings.csv`.
- Boostcamp: "nSuns, GZCLP, 5/3/1, Reddit PPL, PHUL, PHAT, or 130+ coach programs", "1,300,000 lifters" (listing); "14,000+ free programs", "1.5M+ lifters" (site) [CS]; 11,372 US ratings, 725,516 installs [SR] — [listing](https://apps.apple.com/us/app/id1529354455), [site](https://www.boostcamp.app/).
- Starting Strength Official (released 2026): $14.99/month, $89.99/year, $179.99 lifetime, coach form checks $24.99 each; 61 US ratings [SR] — [listing](https://apps.apple.com/us/app/id6753924510).
- Charts: ROXFIT is the only discipline app on any iOS free or grossing top 100 (grossing AU #55, GB #88); on Play, Hybrid Calisthenics is US grossing #52 and Calisteniapp BR grossing #43 [SR] — `ios/ios_charts.csv`, [Play US chart](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=us).
- TP: Adapty's Health & Fitness paywall library (384 apps, lowest band $5K a month) lists StrongLifts and JuggernautAI at $50K and GOWOD at $100K; no other discipline app appears — `market/adapty_paywall_library_hf_revenue_bands_2026-12.csv`, [Adapty](https://adapty.io/paywall-library/category/health-and-fitness/).
- Hyrox reports 1.5M+ athletes in 2025/26 [CS] — `09_consumer_industry_trends.md`.

### Inferences
- General trackers absorbed the function (templates, percentage calculators) but not the positioning; Boostcamp and Liftosaur now equal the largest 5/3/1 app.
- CrossFit is a B2B channel (gym software); Hyrox is consumer-led, new (every app dates from 2024–26) and has no dominant plan app.

### Gaps
- No iOS search was run for "hyrox", "olympic weightlifting" or "5/3/1" (Search API off limits); coverage comes from the 67 project keywords, name matching, Play searches and one web search.
- Bodybuilding was selected by name. In-app programme libraries were not inspected. No company-stated revenue found.

## Tools: interval timers, rep counters, 1RM and plate calculators

### Takeaway
Timers reach millions of users; rep counters and calculators are tiny. None shows evidence of being more than a one-person or portfolio product.

### Cited Findings
- Timers [SR]: Interval Timer (Float Tech) 87,632 US ratings (GB 44,293, AU 23,841); Tabata Timer (A. Seth) 73,746; Timer Plus 61,904 / 4.99M installs; SmartWOD Timer 54,034 / 2.50M; Seconds 23,870 plus Seconds Pro 12,214. Play: Interval Timer (dreamspark) 12.13M installs, 271k ratings, 4.94; Tabata Timer (Sharafan) 8.18M; Tabata Timer for HIIT 5.64M — `niche_leaders.csv`, [Play](https://play.google.com/store/apps/details?id=cc.dreamspark.intervaltimer&hl=en&gl=us).
- Prices [SR]: Float Tech pass $1.99–2.99, lifetime $14.99–19.99; Timer Plus $2.99/month or $9.99–19.99 lifetime; Seconds $7.99 upgrade or $7.99 paid edition; dreamspark $0.99–2.99 with ads — [listing](https://apps.apple.com/us/app/id1124297113), `base/ios_listing_iap_adjacent.csv`.
- Rep counters [SR]: 100 Pushups (BeStronger) 4.63M installs; 100 Push Ups (Lomakin) 9,478 US ratings; Push Up Counter (WSFU, camera counting) 3,624; PushFit 2,420 plus Pro 1,470 ($3.99; "475,000+ people" [CS]) — [listing](https://apps.apple.com/us/app/id551162217).
- Calculators [SR]: 1 Rep Max Calculator and Log 507,501 installs (2011); 1-RM by Bodybuilding.com 1,056 US ratings, $1.99, last updated May 2018; Bar Is Loaded 647 / 61,895 ($2.99 unlock); Barbell Plate Calculator 291 / 24,797, last updated June 2024, rank 1 for "plate calculator" on both stores — [listing](https://apps.apple.com/us/app/id1468808885).
- Charts [SR]: no tool app is on any iOS free top 100; one is on a grossing top 100 (Float Tech, DE #100); 23 hold 32 paid-chart places (Seconds Pro US #4, PushFit Pro US #15, bleep-test apps in GB and AU) — `ios/ios_charts.csv`, [US paid feed](https://itunes.apple.com/us/rss/toppaidapplications/limit=200/genre=6013/json).
- Supply [SR]: 55% of iOS calculator apps and 65% of rep-counter apps were first released in 2026; 30% of timers have had no update for a year — `niche_subsegment_summary.csv`.
- Ownership [SR/INF]: leaders are individuals or small portfolios — Runloop (Seconds, HeavySet), SmartWOD (timer, generator), VGFIT (Timer Plus), Vanderhoff (six single-purpose lifting apps) — `niche_leaders.csv`.
- TP: no workout timer, rep counter or lifting calculator appears among Adapty's 384 apps — [Adapty](https://adapty.io/paywall-library/category/health-and-fitness/).
- Automatic rep detection ended in an acquisition (Motra by WHOOP), not a business — `08_ai_technology_trends.md`.

### Inferences
- Tools work as features and as search side-doors, not products: rest timer, plate and 1RM calculators ship inside trackers.

### Gaps
- No revenue or active-user figure found for any tool. "Interval timer" was not an iOS keyword.

## Regional leaders outside the US and what differs

### Takeaway
English-language search is one market, but each country's scale sits with local operators, local-language content brands and local creators; global trackers (Hevy, Lyfta) travel, US coaching brands travel less.

### Cited Findings
Baseline [INF]: across 362 large apps the median storefront-to-US rating ratio is GB 13.3%, CA 11.2%, AU 6.5%, DE 5.0%; "index" = app ratio ÷ median — `adjacent_stats.json`.

| Market | Local leaders [SR] | Operators [SR] | Local price [SR] |
|---|---|---|---|
| Germany (iOS DE ratings vs US) | Gymondo 72,092 vs 901; Freeletics 53,163 vs 22,302; Alpha Progression 12,372 vs 2,367; performAll 6,220; GAINSFIRE 5,952; MyFitCoach 5,606; MCI 2,977 (DE grossing #6) | Urban Sports Club 79,787; Hansefit 47,848; MySports 38,864; EGYM Wellpass (free #3) | Gymondo €14.99/month, €83.99–89.99/year; Alpha Progression €12.99 / €79.99 |
| UK (GB vs US) | Fiit 40,700 vs none; The Body Coach 39,800 vs 373 (grossing #6); SHREDDY 12,521; EvolveYou 10,206; ROXFIT 3,347 | PureGym 233,267; The Gym Group 127,049; David Lloyd 83,521 | Body Coach £14.99 / £89.99; Fiit £19.99 / £119.99 |
| Canada | none above 1,300 CA ratings with a CA majority; Liftoff's Play developer country is Canada | GoodLife Fitness (free #10) | – |
| India (Play) | cult.fit 17.1M installs (free #33); FITTR 4.0M; FITPASS 4.8M; Pro Gym Workout 11.8M | cult.fit is itself a chain | cult.fit digital pass $9.99/month, $22.49/year (US storefront) |
| Brazil (Play) | Gym WP 10.2M (grossing #12); Befit 1.9M (grossing #3, released Oct 2025); Queima Diária 2.5M (grossing #23); BTFIT 3.0M, score 3.87, no chart | Smart Fit 14.4M; Wellhub (free #2); TotalPass (free #4); Next Fit (free #11) | BTFIT $9.99 / $59.99 (US storefront) |
| Asia | Keep (China) 16,542 US ratings; Keep Trainer 8.6M installs, no chart; Planfit 1.43M; BurnFit 591,069; BG.Studio tracker 11.2M (Vietnam) | – | Keep $2.99/month, $29.99/year (US storefront) |

Sources: `regional_leaders.csv`; [lookup GB](https://itunes.apple.com/lookup?id=1502129212,588860938&country=gb); [DE listing](https://apps.apple.com/de/app/id1011796416); [Play IN](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=in); [Play BR](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=br).

- Consumer training apps with 300+ local ratings and more local than US ratings: Germany 36, UK 30, Australia 9, Canada 4 [SR/INF] — `adjacent_stats.json`.
- Play free top 200, training apps / from home-country developers: Brazil 64 / 27, Australia 47 / 8, Canada 44 / 3, UK 37 / 9, Germany 35 / 13, India 33 / 6 (21 of India's are mass-market home-workout apps) [SR/INF] — `android/gp_charts.csv`.
- India's grossing list has 68 apps; nine of its ten training entries are foreign (Muscle Monster #3, Hevy #12, Arise #17) [SR] — [Play IN](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=in).
- German terms (DE storefront): Hevy ranks 1 for "krafttraining" and "trainingstagebuch" with a German title; Fitness Online ranks 1 for "trainingsplan" [SR] — `ios/ios_keyword_rankings.csv`.
- Hevy's index is 2.3 (GB), 2.9 (AU), 2.0 (CA), 2.7 (DE); Fitbod's 0.1–0.8; Ladder's 0.1–1.1 (DE: 746 ratings) [INF] — `base/ios_rating_counts_by_storefront.csv`.
- GymUp (Russia per Play listing): 1.05M installs against 28 US iOS ratings [SR] — [Play](https://play.google.com/store/apps/details?id=com.adaptech.gymup&hl=en&gl=us).
- Median monthly price is $9.99 in North America and $3–4 in India and South-East Asia [CS, all categories] — `09_consumer_industry_trends.md`.

### Inferences
- Germany rewards German content and corporate-benefit distribution; the UK low-cost chains and broadcast personalities; Brazil gym-operator software and employer benefits; India ad-funded reach with thin paid conversion.
- A logging tracker localised early (as Hevy is) faces little local competition outside Germany and Brazil.

### Gaps
- No iOS charts or rating counts for India, Brazil or Asia; no local-language Play searches. Publisher country is the Play developer address or a legal-form inference.

## Australia

### Takeaway
Australia is a US-like market by search, with heavier gym-chain presence, Hyrox at the top of the free chart, a domestic women's-programme sector, and no domestic lifting tracker of scale.

### Cited Findings
- iOS free chart [SR]: ROXFIT #1, Planet Fitness Australia #4, Zoo Fit #8, Hevy #9, Anytime Fitness #10, Revo #12, Fitness Passport #15, Lyfta #25, Liftoff #35, Ladder #44, Fitbod #73; 15 gym-chain apps in the top 100 against 10 in the US — [AU free feed](https://itunes.apple.com/au/rss/topfreeapplications/limit=200/genre=6013/json).
- iOS grossing [SR]: STNDRD #5, Ladder #6, Sweat #7, Centr #14, KIC #17, Hevy #18, Move With Us #23, Fitbod #24, Strong #32, Liftoff #36, Lyfta #46, Gravl #61, Transform by Fitaz #73. US same day: Ladder #2, STNDRD #12, Fitbod #24, Sweat #28, Hevy #34, Liftoff #36, Alive #42 — [AU grossing feed](https://itunes.apple.com/au/rss/topgrossingapplications/limit=200/genre=6013/json).
- Play AU [SR]: free Planet Fitness Australia #2, Lyfta #8, ROXFIT #11, Hevy #12, Gravl #36; grossing Sweat #8, Gravl #13, Hevy #14, Lyfta #15, Centr #21, Fitbod #23 — [Play AU](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=au).
- AU rating counts, gym / strength apps [SR]: Nike Training Club 32,448; evvr. 29,083; Hevy 20,535; FitOn 14,287; Strong 13,420; Ladder 12,121; Centr 12,022; Move With Us 10,921; KIC 10,913; Fitbod 9,948; Sweat 9,114; Transform 8,811; StrongLifts 6,751; Liftoff 6,309 — `au_gym_strength_top.csv`, [lookup AU](https://itunes.apple.com/lookup?id=1458862350,464254577,1041517543&country=au).
- Order differs from the US [SR/INF]: trackers and planners rank Hevy, Strong, Fitbod, StrongLifts, Liftoff in Australia; Fitbod (292,250), Strong, Hevy, Liftoff in the US. AU index: Hevy 2.9, Strong 1.9, Liftoff 0.9, Ladder 0.8, Fitbod 0.5 — `adjacent_stats.json`.
- Australian-built [SR/INF]: 282 universe apps have a "Pty" seller — 135 programme or coaching apps, 46 gym-chain apps, 27 trackers, 11 AI planners. Largest: Sweat, Centr (CH Digital Pty Ltd; US-owned since 2022, note 05), evvr., Move With Us, KIC, Tammy Fit, Transform, Gravl (GAINS COACH PTY LTD; US Play grossing #12), Emily Skye FIT; hardware: Vitruvian (1,220 US ratings). Largest "Pty" trackers: Starting Strength Legacy 2,561 US ratings, Zeno 496 — `adjacent_stats.json`, [Play Gravl](https://play.google.com/store/apps/details?id=com.liteup.getgains&hl=en&gl=us).
- CS: KIC "Community of 2.8M", "1 M+" downloads — [site](https://kicwellness.com/). evvr.: "28 is now evvr.", "over 1,000,000 people" — [site](https://evvrprogram.com/).
- AU prices [SR]: evvr. A$68.99/month, A$339/year; Move With Us A$24.99 / A$199.99; ROXFIT A$23.99 / A$119.99; Gravl A$22.99 / A$119.99 — `base/ios_listing_iap_adjacent.csv`, `pricing/appstore_iap_raw.csv`, [listing](https://apps.apple.com/au/app/id1343415654). AU prices run a median 1.5× the US numeral — `04_pricing_monetization_paywalls.md`.

### Inferences
- Australians buy the global trackers; local companies sell personality-led programmes. A locally built gym tracker would have no domestic rival.
- ROXFIT's #1 on a single day may reflect a ticket release; its listing sells ticket alerts.

### Gaps
- One-day snapshot. "Pty" detection misses Australian sole traders and catches foreign brands built by Australian studios (Starting Strength).

## Open-source and indie alternatives

### Takeaway
Open-source trackers win developer attention and privacy-minded users but have negligible store footprints; all are free or donation-funded except Liftosaur.

### Cited Findings
Repository figures as displayed on 11 Dec 2026; store figures SR — `open_source_apps.csv`.

| Project | Licence | Stars / forks | Last commit | App Store (US ratings) | Google Play | Money |
|---|---|---|---|---|---|---|
| [openGym](https://github.com/DuarteSantos8/openGym) | AGPL-3.0 | 26.3k / 3.6k | 30 Nov 2026 | 57 (4.96), since 23 Oct 2026 | closed testing | free; donations; sponsor sells hosting |
| [wger](https://github.com/wger-project/wger) | AGPL-3.0+ | 7.4k / 1.1k | 10 Dec 2026 | 4 | 33,270 installs, 2.78 | free; donations |
| [Liftosaur](https://github.com/astashov/liftosaur) | AGPL-3.0 | 806 / 135 | 9 Dec 2026 | 468 (4.85) | 109,611, 4.92 | $4.99/month, $39.99/year, $99.99 lifetime (note 04) |
| [LiftLog](https://github.com/LiamMorrow/LiftLog) | AGPL-3.0 | 623 / 107 | 1 Dec 2026 | 26 | 13,064, 4.61 | free; "Pro" $9.99 for the AI planner |
| [Flex](https://github.com/brandonp2412/Flex) (was Flexify) | MIT | 461 / 53 | 11 Dec 2026 | none | 2,717 | free; donations |
| [Massive](https://github.com/brandonp2412/Massive) | GPL-3.0 | 31 / 1 | archived 24 Sep 2026 | none | listing returns 404 | deprecated in favour of Flexify |
| [FitoTrack](https://codeberg.org/jannis/FitoTrack) | GPL-3.0 | 445 / 100 | 12 Nov 2026 | none | 36,241, 4.5 | free; donations; a GPS tracker, not a gym log |
| [Workout.cool](https://github.com/Snouzy/workout-cool) | MIT | 8.7k / 773 | not read | 2 | none | free; donations |

- openGym imports FitNotes, Strong and Hevy data, bundles 5,632 exercises, offers an optional bring-your-own-key AI coach and an MCP server; "free and stays free" [CS] — [site](https://opengym.ch). AlternativeTo still lists 8,317 stars [TP, conflicting] — [AlternativeTo](https://alternativeto.net/software/opengym/about/).
- F-Droid's Sports & Health category (9 pages) lists 18 gym, strength or bodyweight loggers and 10 workout timers [INF] — [F-Droid](https://f-droid.org/en/categories/sports-health/).
- LiftLog is not on F-Droid; its Play developer country is Australia [SR] — [Play](https://play.google.com/store/apps/details?id=com.limajuice.liftlog&hl=en&gl=us).

### Inferences
- Stars do not convert to store ratings. The threat to a new app is expectation-setting — free, no account, import and export, MCP — not share.

### Gaps
- Star counts are rounded; commits-per-month and contributor counts were not readable. GymMane (2.5k stars) and smaller projects were not profiled.

## Wearable, platform and connected-equipment apps

### Takeaway
These apps are the category's largest installed base and fill 7–12 of each iOS grossing top 100; several now log strength, but none is a lifting-first product in the stores except Peloton Strength+.

### Cited Findings
Store scale and chart ranks [SR] — `wearable_platform_footprint.csv`, [lookup](https://itunes.apple.com/lookup?id=462638897,792750948,1043837948&country=us), [Play](https://play.google.com/store/apps/details?id=com.sec.android.app.shealth&hl=en&gl=us). Strength status is quoted from `08_ai_technology_trends.md` and its `tech/ai_feature_table.csv`.

| App | US iOS ratings | Play installs | Chart ranks, 11 Dec 2026 | Strength logging (note 08) |
|---|---|---|---|---|
| Samsung Health | 36,028 | 2.30B | Play US free #106 | AI trainer announced, shipping unverified |
| Google Health (Fitbit) | 718,428 | 323.5M | iOS US free #41, grossing #10; Play US grossing #1 | coach builds plans, logs by dictation or photo |
| Garmin Connect | 60,508 | 52.6M | iOS free US #16, AU #7 | on-watch rep counting, phone editing |
| Zepp (Amazfit) | 84,527 | 39.9M | iOS DE grossing #74 | 25 auto-recognised exercises (vendor) |
| Polar Flow | 50,551 (DE 117,590) | 8.39M, score 2.79 | – | not covered |
| Peloton | 820,550 | 3.86M | iOS US grossing #6; Play #13 | generated workouts, weight suggestions; camera counting on hardware only |
| Technogym | 5,001 (GB 9,691) | 4.35M | iOS free GB #26, AU #27 | AI Coach in member gyms |
| iFIT | 75,176 | 2.49M | iOS US grossing #39; Play #21 | not covered as a set log |
| Oura | 334,216 | 1.52M | iOS US free #1 | none found |
| WHOOP | 101,932 | 1.36M | iOS US free #63 | Strength Trainer (manual); auto-detection due Feb 2027 |
| Bevel | 18,788 | no listing by its publisher | iOS US grossing #23 | not covered; listing names a "Strength Builder" |
| Peloton Strength+ | 17,410 | 8,029 (since Aug 2026) | – | not covered; gym strength app, $9.99/month |
| Apple Fitness | 11,787 (avg 2.86) | – | – | Fitness+ Gym Strength in beta |
| Athlytic | 11,392 | 1,310 (publisher unverified) | iOS DE grossing #65 | not covered |
| Tonal | 11,195 | 96,595 | – | machine tracks sets and load |
| Vitruvian | 1,220 | 13,236 | – | not established |
| Speediance | 20 | 49,676, score 3.35 | – | machine-side |

- Segment size [SR]: 121 iOS universe apps with 3.57M US ratings; 19 Play apps with 4.69B installs. They hold 12 free and 7 grossing places in the US iOS top 100 — `adjacent_stats.json`.
- Strava, for reference: 383,264 US ratings, 140.2M installs; sets, reps and weight since May 2026 (note 08) — [listing](https://apps.apple.com/us/app/id426826309).
- TP: Adapty bands Bevel and iFIT at $500K a month — `market/adapty_paywall_library_hf_revenue_bands_2026-12.csv`.

### Inferences
- Platform reach dwarfs any tracker (Hevy 9.1M installs); their strength features are secondary screens, so depth is the opening and integration the requirement.

### Gaps
- Ratings and installs are lifetime and device-driven (Samsung Health is preinstalled). Apple Fitness is rated as a system app.

## Audience sub-niches: women and beginners

### Takeaway
Women-focused strength is crowded, creator-led and priced like coaching. Beginner positioning is claimed by mass-market home apps, not by gym apps.

### Cited Findings
- Women, US iOS ratings / Play installs [SR]: Alive 45,062 / 147,582 ($19.99/month, $119.99/year); Sweat 43,405 / 10.2M ($24.99 / $134.99); EvolveYou 19,757 / 343,434 ($22.99–24.99 / $119.99–139.99; Play score 3.72); Tone It Up 14,432; obé 11,819; Move With Us 7,319 (AU 10,921); CGX $12.99 / $99.99; Stronger by the Day 3,609 ($16.99 / $99.99) — `niche_leaders.csv`, `04_pricing_monetization_paywalls.md`.
- Mass-market comparators [SR]: Workout for Women (Fast Builder) 532,750 US ratings; Workout for Women (Leap) 100.7M installs — [Play](https://play.google.com/store/apps/details?id=women.workout.female.fitness&hl=en&gl=us).
- "strength training for women", US iOS top 10 [SR]: Ladder, Sweat, Workout for Women, Nike Training Club, a new app with 4 ratings (#5), Alive, StrongEra (156 ratings, #7), Fitbod, Gym Workout Planner For Women, EvolveYou. Play rank 1 is EvolveYou — `keyword_supply_weakness.csv`.
- At least five of the 20 gym / strength apps on the US iOS grossing top 100 address women in their listing (Sweat #28, Alive #42, The Sculpt Society #61, Evlo #90, CGX #100) [SR/INF] — [US grossing feed](https://itunes.apple.com/us/rss/topgrossingapplications/limit=200/genre=6013/json).
- CS: SHREDDY "over 1M women"; Stronger by the Day "25,000+ users"; STNDRD "150,000+ Members" — [SHREDDY](https://apps.apple.com/us/app/id1480771638), [SBTD](https://apps.apple.com/us/app/id1591765440).
- Beginners [SR]: "gym for beginners" US top 10 is Gymverse, Planet Fitness, Gym Workout Planner For Women, Fitness Online, Beginner Workout Plans for Gym (6 ratings, last updated March 2024), Fitbod, The Gym Group, a 3,171-rating planner, SmartGym, LazyFit; in Australia the 2-rating app ranks #1 — `ios/ios_keyword_rankings.csv`.
- LazyFit: 82,817 US ratings, 7.95M installs, US grossing #86, "over 10 million women and seniors" [SR/CS] — [listing](https://apps.apple.com/us/app/id1669413773).
- 19 universe apps have "beginner" or "first time" in the name; 10 are gym apps; none has 100 US ratings [SR/INF] — `ios/ios_apps_master.csv`.
- Survey demand: 58% of lifters find conflicting advice a barrier; 50% of would-be lifters expect to feel out of place — `09_consumer_industry_trends.md`.

### Inferences
- Women's strength is sold as a person plus a programme at $100–140 a year; few of these apps are loggers.
- "First weeks in a gym" is unowned in store search.

### Gaps
- Women-focus was judged from titles and listing text. Subscriber counts not found.

## Which niches look underserved?

### Takeaway
Supply is weakest where the term names a method or tool; the gaps that also show demand are Hyrox / hybrid, beginner gym guidance, bodybuilding on Play and local-language markets.

### Cited Findings
Top-10 result quality by keyword [SR/INF] — `keyword_supply_weakness.csv`, [Play search](https://play.google.com/store/search?q=plate%20calculator&c=apps&hl=en&gl=us).

| Keyword | iOS US: median ratings in top 10 (apps under 100) | Play US: median installs (apps under 10k) | Note |
|---|---|---|---|
| plate calculator | 1 (8) | 99 (9) | rank-1 app last updated June 2024 |
| hypertrophy | 1 (6) | 375,678 (3) | RP Hypertrophy ranks 1 with 358 ratings |
| rep counter | 3 (8) | 707 (8) | rank 1 is a manual logger |
| progressive overload | 5 (7) | 998 (8) | six of ten iOS results released since 2025 |
| lift log | 15 (6) | 61,337 (4) | LiftLog (26 ratings) ranks 1 |
| rest timer | 18 (7) | 1.25M (3) | rank-1 app last updated 2021 |
| push pull legs | 25 (6) | 17,128 (4) | two iOS results rated under 4.3 |
| barbell | 37 (6) | 1,005 (7) | five iOS results not updated for a year |
| 1rm calculator | 64 (5) | 9,180 (5) | five iOS results stale |
| kettlebell workout | 64 (5) | 25,735 (3) | – |
| 5x5 | 103 (5) | 2,167 (7) | StrongLifts ranks 4 on Play |
| powerlifting | 253 (4) | 10,072 (5) | iOS rank 1 has no ratings |

- Play "crossfit" returned 13 results; 7 of the top 10 are box-specific white-label apps under 400 installs, and SugarWOD is absent [SR] — [Play search](https://play.google.com/store/search?q=crossfit&c=apps&hl=en&gl=us).
- Play "bodybuilding" rank 1, Bodybuilding.com, scores 1.21 from 8,425 ratings; three of the iOS top 10 have 0–1 ratings [SR] — [Play](https://play.google.com/store/apps/details?id=com.bodybuilding.rise&hl=en&gl=us).
- In Australia the same terms are thinner: iOS median AU ratings are 0 for "push pull legs" and "progressive overload", 2 for "hypertrophy" [SR] — `keyword_supply_weakness.csv`.
- Demand signals: Hyrox 1.5M+ athletes; Strava strength logging +50% — `09_consumer_industry_trends.md`.

### Inferences
- Underserved with demand evidence: Hyrox / hybrid planning (one leader, chart pull, consumer-paid); beginner gym onboarding; bodybuilding and hypertrophy on Play; German and Portuguese listings.
- Underserved but small: Olympic weightlifting, kettlebell, powerlifting meet preparation.
- Weak-supply tool terms are cheap entry points for a tracker's listing or a free companion utility, not markets.
- Not underserved: women's programmes, calisthenics, CrossFit box software, interval timers.

### Gaps
- No search-volume data: thin results can mean thin demand. Rankings are logged-out API or web results for one day; Play returns at most 30 results.
