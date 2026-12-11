# Market research — overflow detail (companion to `03_market_size_downloads_revenue.md`)

Compiled 11 December 2026. Every figure carries its type and date; URLs are in the tables or in the CSV files in this folder.

## 1. Files in this folder

| File | Contents |
|---|---|
| `per_app_figures.csv` | 195 rows: app, segment, metric, value, date, type, source URL, notes — reference set plus a few context apps |
| `market_totals_by_source.csv` | Category totals, by source, with scope and type (who says what, and where they disagree) |
| `sensor_tower_us_top5_quarterly_2025.csv` | Sensor Tower's US top-5 Health & Fitness pages, Q1–Q4 2025 (weekly revenue, downloads, active users) |
| `us_store_charts_health_fitness_2026-12-11.csv` | US top-grossing Health & Fitness charts (iOS and Google Play, full as shown) and top-free charts (filtered to fitness entries), with my gym/strength flag |
| `subscription_benchmarks_health_fitness.csv` | RevenueCat 2025 and 2026, Adapty 2026: Health & Fitness value vs all-category value |
| `adapty_paywall_library_hf_revenue_bands_2026-12.csv` | First 384 of ~1,090 Health & Fitness entries in Adapty's Paywall Library, sorted by estimated monthly revenue band |

## 2. Access log and method limits

- **Web search stopped early.** The shared WebSearch budget for this session ran out after 21 queries. Everything after that came from fetching pages whose URLs were already known (company sites, press releases, report pages, chart mirrors). Apps and topics that needed discovery searches are marked "not found" or "not researched".
- **Blocked or failing pages (not worked around):** Business of Apps (HTTP 403), Statista (403), eMarketer (403), fitbod.me (403), Business Wire (403), whoop.com press centre (403), gameindustrylibrary.com copy of State of Mobile 2026 (403), appshunter.io (403), Adjust (429), hevyapp.com (bot-check page), burn.fit (503), AppGoblin app page (500), AppsFlyer benchmark page (renders no values without a browser). Sensor Tower's 2026 quarterly "top 5" pages returned 404 at the URL pattern used for 2025.
- **Figures seen only in a search-result summary, not on a fetched page** (flagged in the CSVs): eMarketer $5.98B; Business of Apps ">$5B in 2024"; Hevy "18+ million users" on hevyapp.com; Fitbod "State of Strength 2025" (71M workouts); AppGoblin estimates for JEFIT, StrongLifts and Boostcamp; Fitbod "300,000 paid subscribers".
- **Sensor Tower "top 5" pages** are short AI-written blog summaries (byline "Timothy, Your Friendly Neighborhood AI"). They give selected weekly values, not quarter totals, and do not define "active users".
- **Adapty Paywall Library** figures are bands ($5K, $50K, $100K, $500K, $1M, $3M, $10M). The estimator is not named; the pages cite App Store ranks and ratings, so the estimates appear to cover the App Store only. Header bands and "About" text sometimes disagree (Hevy $500K vs ~$1M). Check against company figures: Fitbod's band (~$1M/month) is about a third of its stated ARR ($38M, i.e. ~$3.2M/month); MyFitnessPal's band ($1M) is far below Sensor Tower's US-only weekly figure ($2–3.8M). Use these bands for rank order, not for size.

## 3. Most-downloaded Health & Fitness apps, 2025 (worldwide)

| Rank | AppTweak (Jan–Nov 2025, App Store + Google Play) | Downloads | YoY | Singular blog (2025; source unlabelled) | Downloads |
|---|---|---|---|---|---|
| 1 | Flo Period & Ovulation Tracker | 55.6M | +5.8% | Flo | 52M |
| 2 | Mi Fitness (Xiaomi Wear) | 36.8M | +22.9% | Strava | 50M |
| 3 | Home Workout – No Equipment | 27.0M | −16.7% | Mi Fitness | 38M |
| 4 | Da Fit | 26.2M | −16.5% | Home Workout No Equipment | 26M |
| 5 | Dash Analog Watch face | 25.5M | +40.0% | Sweatcoin | 24M |
| 6 | MyFitnessPal | 23.3M | +22.4% | fitpro | 24M |
| 7 | fitpro | 19.8M | −47.5% | Da Fit | 23M |
| 8 | Period Tracker Period Calendar | 19.4M | −3.7% | Hiwatch Pro | 22M |
| 9 | Weight Loss for Women: Workout | 18.9M | −5.1% | HryFine | 21M |
| 10 | Auto Clicker – Automatic tap | 18.9M | −43.5% | MyFitnessPal | 20M |

Sources: https://www.apptweak.com/en/reports/most-downloaded-health-fitness-apps ; https://www.singular.net/blog/top-apps/ . Both are third-party estimates. Strava is #2 for Singular and absent from AppTweak's top 10. AppTweak's top 10 sums to 271.4M, 14.8% of its 1.83B category total (own arithmetic). AppTweak's list includes non-fitness utilities (watch faces, an auto-clicker), which shows how loose store categories are.

## 4. Seasonality evidence (Sensor Tower weekly US figures)

| App | Observation | Change | Source page |
|---|---|---|---|
| MyFitnessPal | US active users 6.8M (mid-Jan 2025) → ~5.9M (end-Mar 2025) | −13% (own arithmetic) | Q1 2025 unified revenue |
| MyFitnessPal | US weekly downloads 166K (early Jan) → ~150K (end-Mar) → 114K (end-Jun) → 90K (end-Sep 2025) | −46% Jan→Sep (own arithmetic) | Q1, Q2, Q3 2025 unified revenue |
| MyFitnessPal | US weekly revenue peaks: ~$3.8M (week of 24 Feb 2025); ~$3.3M (late Apr); $2.8M→$2M (Q3); ~$2.8M (last week of Dec 2025, iOS only) | Revenue peak lags the January user peak by ~6 weeks | Q1–Q4 2025 |
| Peloton | US weekly downloads 27K (early Jan 2025) → 13K (end-Mar); weekly revenue $1.3M → $850K | −52% / −35% (own arithmetic) | Q1 2025 unified revenue |
| Planet Fitness | iOS weekly downloads ~200K (early Jan 2025); ~160K (final week of Dec 2025); unified ~217K (late Dec 2025) | Peak in the last week of December and first weeks of January | Q1 2025 iOS units; Q4 2025 iOS and unified units |
| LADDER | "Surge" to 72.7K weekly iOS downloads and ~$1.1M weekly revenue in late Dec 2025 | Late-December peak | Q4 2025 iOS revenue |
| Calm | US active users 4.6M (late Jan 2025) → 3.9M (end-Mar) | −15% (own arithmetic) | Q1 2025 unified revenue |
| Strava, AllTrails | Revenue and users rise through spring and summer (Strava weekly revenue $1.4M end-Jun, $1.5M late Sep 2025; AllTrails $866K → $1.8M over Q2) | Outdoor apps peak in summer, not January | Q2, Q3 2025 unified revenue |

URLs for each page are in `sensor_tower_us_top5_quarterly_2025.csv`. No source retrieved gives a category-wide January uplift percentage.

## 5. Analyst forecasts (low reliability)

| Source | Definition | Base | Forecast | CAGR | Reliability note |
|---|---|---|---|---|---|
| Grand View Research (pub. Jun 2026, upd. Dec 2026) | "Fitness apps market" | $12.1B (2025); $13.92B (2026) | $36.77B (2035) | 11.0% (2027–35) | Same page's FAQ says $33.6B by 2033 at 13.4% — internally inconsistent; base is ~2.7x Sensor Tower's store IAP figure |
| Mordor Intelligence (upd. 12 Aug 2026) | "Digital fitness apps market" | $15.35B (2026) | $28.30B (2031) | 13.01% | Includes fertility, meditation and B2B segments; method not public |
| Statista Market Insights (via CompaniesHistory, 20 Aug 2026) | "Health & Fitness" apps incl. advertising | $29.55B (2026) | $42.89B (2031) | 7.73% | Modelled; 22.29B downloads is ~5.6x Sensor Tower's measured count; a Statista country page snippet showed $8.18B for 2026 |
| Statista (same relay) | "Fitness Apps" excl. nutrition and ads | $9.12B (2026), +22.8% | — | — | Narrower segment of the same model |

URLs: https://grandviewresearch.com/industry-analysis/fitness-app-market ; https://www.mordorintelligence.com/industry-reports/digital-fitness-apps-market ; https://www.companieshistory.com/?p=51212 . Fortune Business Insights, Precedence and similar releases were not retrieved.

## 6. Reference-set identity corrections found during research

- **Train Fitness = Motra.** trainfitness.ai redirects to motra.com, whose banner says Motra was "acquired by WHOOP to accelerate exercise detection" (https://motra.com/, seen 11 Dec 2026; acquisition date not stated).
- **Gymverse = "Gym Workout Planner (Fitness22)".** The App Store title is "Gymverse: Gym Workout Planner", publisher FITNESS22 LTD (https://adapty.io/paywall-library/workout-planner-gym-tracker/). gymverse.com belongs to an unrelated company that has moved to gymius.ai.
- **28 by Sam Wood is now "evvr."** (https://evvrprogram.com/, page dated 12 Nov 2026).
- **Fitbit app is now "Google Health"** (renamed 19 May 2026; https://en.wikipedia.org/wiki/Fitbit). Charts list it as "Google Health (Fitbit)".
- **Kic** now lives at kicwellness.com; **Evolve AI** at evolvetrainingapp.com; **Trainwell** was CoPilot.
- **MyFitnessPal acquired Cal AI** (reported 2 Mar 2026; https://athletechnews.com/myfitnesspal-cal-ai-acquisition). **Strava owns Runna** (Apr 2025) and The Breakaway (May 2025) (https://sacra.com/c/strava/).
- **Stronger by the Day**: strongerbytheday.com is a parked domain; no figures located.

## 7. Reference apps with no company-stated usage or revenue figure

FitNotes, HeavySet, RepCount, GymBook, FitHero, Liftin', Burn.fit, Dr. Muscle (no numbers on site), Zing Coach, SensAI, Caliber (no member count), Centr (no member count), Nike Training Club, Apple Fitness+, Gymshark Training, Stronger by the Day, TrainHeroic, Tonal, 30 Day Fitness, Apple Fitness/Workout, Samsung Health (no MAU), Garmin Connect (no user count). Most of these were not researched because the search budget ran out; Apple, Garmin and Samsung do not publish app-level figures. Caliber, Centr and Garmin Connect still have chart ranks or Adapty bands in `per_app_figures.csv`.
