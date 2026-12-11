# 12 — iOS listing teardown: 242 gym and workout apps (as of 11 Dec 2026)

Labels: **[S]** read from an App Store listing page (store-reported) · **[I]** own count, median, share or inference across pages. All pages were fetched on 11 Dec 2026 from `https://apps.apple.com/{us|au|gb}/app/id{app_id}`; each row's URL is in `ios_listing_teardown.csv` (`page_url`). Datasets (41 files, indexed in `ios_listing_file_index.csv`): `"/home/user/Workout-app/research_data/Gym workout apps store research/ios_listing/"`.

## Key findings

- **Coverage.** 394 listing pages parsed (240 US, 76 AU, 78 GB) for 242 apps: 56 strength trackers, 28 AI planners, 94 program apps, 64 comparison apps. Output: 2,650 in-app purchase rows, 5,696 version rows, 1,586 privacy rows [I].
- **Price bands (US).** Median monthly / annual price point: trackers $9.49 / $39.99 (most common $4.99 and $29.99), AI planners $14.99 / $79.99, program apps $18.99 / $100.00, mass-market home apps $14.99 / $39.99 [I].
- **Annual discount.** The annual plan costs 6.0 monthly payments at the median in trackers, planners and program apps, and 3.5 in mass-market apps [I].
- **Lifetime is a tracker habit.** 10 of 43 trackers with a purchase list name a lifetime product (median $59.99, 3.1× annual), against 2 of 26 AI planners and 1 of 83 program apps [I].
- **Weekly plans** appear in 40% of mass-market lists and 23% of AI-planner lists, but 9% of tracker lists [I].
- **Price testing.** 58% of the 192 purchase lists fill all 10 slots; 67% of mass-market apps and 65% of AI planners show two or more prices for one billing period, against 40% of trackers [I].
- **Regional prices.** Australian numerals run a median 1.52× the US numeral, matching the exchange rate (1.519). UK numerals equal the US numeral in 48% of matched products, about 30% above the exchange rate [I].
- **Cadence.** The median app shipped 16 releases in 12 months; 63% of tier-1 core apps ship 24 or more, tier-2 apps a median 12. AI planners release every 8.9 days, trackers every 10.0, program apps every 14.8 [I].
- **Stale apps.** 37 apps (16%) had no release in six months, 23 (10%) none in twelve; Nike Training Club last shipped on 19 May 2026 [S/I].
- **Release notes.** 28.6% of 2026 releases carry a content-free "bug fixes" note (trackers 14%, gym chains 52%). Of trackers with 2026 notes, 63% mention programs, 53% social features, 39% AI, 39% Apple Watch, 37% Live Activities, 33% widgets [I].
- **Privacy.** "Data Used to Track You" is declared by 93% of mass-market apps, 75% of AI planners, 56% of program apps and 30% of trackers; six of nine tier-1 trackers, Strong and Hevy included, declare none [S/I].
- **Listing text.** 50 apps use all 30 title characters and 50 all 30 subtitle characters; 10% have no subtitle. "AI" is in the title or subtitle of 68% of AI planners and 2% of trackers. Median 8 screenshots; 8% show a preview video [I].
- **Product facts.** Median size 161 MB; 53% ship one language; 42% have an Apple Watch app (AI planners 71%, trackers 52%); 25% require iOS 17 or later; 14 charge upfront [I].
- **Ratings.** Median average 4.78, median 1-star share 1.8%, 72% of apps at 4.7 or higher; rating volume barely predicts the average (Spearman 0.10) [I].
- **Portfolios.** 226 developer accounts publish the 240 US apps and nine hold two or more; 97% of mass-market pages show other apps by the developer, against 55% of tracker pages [I].

## Method and limits

- **App set** from `ios/ios_universe.csv` (the 08:12 and 08:22 UTC versions give the same set): every tier-1 and tier-2 app in `strength_tracker`, `ai_planner` and `programs_coaching` (178), plus the top 30 mass-market, 12 gym-chain, 10 B2B-platform and 12 wearable apps by US rating count. AU and GB pages cover the 80 largest core apps.
- **Fetch and parse.** 404 requests, one every 3–5 seconds; 113 pages came from the pricing job's same-day cache. Ten returned 404: "6 Strong" and Fiit are not on the US store (their GB page is parsed instead); Peloton Strength+, Bold, obé and Future are absent from AU and GB [S]. The parser reads the `serialized-server-data` JSON. Scripts: `scripts/ios_listing_01_fetch.py`, `ios_listing_02_parse.py`, `ios_listing_03_analysis.py`. Raw pages: `/tmp/claude-0/s/464126820108/scratchpad/raw/ios_listing/pages/`.
- **Not exposed:** the billing period or trial of a purchase (except promoted products), more than 10 purchases, more than 25 versions, downloads, revenue, keywords, promotional text, first release date. The average rating is shown to one decimal; I recompute it from the histogram.
- **Billing period is inferred** [I] from the product name (62% of US rows), Apple's offer line on promoted products (2%), a price–period statement in the description (1%) or an exact match to a price verified in `04_pricing_monetization_paywalls.md` (1%). 33.5% of US rows stay unlabelled, so each "share offering period X" is a lower bound.
- Statistics describe the 240 US pages unless stated. Segments and tiers are the harvesters' classification.

## 1. In-app purchase prices

### Takeaway
Three price bands separate the segments, annual plans cost half of twelve months almost everywhere, and the heaviest price experimentation sits in the mass-market and AI tiers.

### Cited findings
US$ price points with a known period, one count per app and price [I] (`summary_iap_price_points_by_segment.csv`):

| Segment | Apps with list | Weekly: apps · median | Monthly: apps · median · most common (×apps) | Quarterly: apps · median | Annual: apps · median · most common (×apps) | Lifetime: apps · median |
|---|---|---|---|---|---|---|
| Strength tracker | 43 of 56 | 4 · 4.99 | 30 · 9.49 · 4.99×7, 9.99×6, 12.99×5 | 6 · 26.99 | 30 · 39.99 · 29.99×8, 59.99×7, 39.99×6 | 10 · 59.99 |
| AI planner | 26 of 28 | 6 · 9.99 | 19 · 14.99 · 19.99×7, 14.99×7, 12.99×6 | 8 · 32.49 | 21 · 79.99 · 59.99×7, 79.99×6, 89.99×6 | 2 · 91.00 |
| Programs / coaching | 83 of 92 | 1 · 7.99 | 66 · 18.99 · 19.99×19, 14.99×13, 29.99×10 | 27 · 49.99 | 60 · 100.00 · 99.99×14, 119.99×11, 179.99×5 | 1 · 199.99 |
| Mass-market home | 30 of 30 | 12 · 7.49 | 22 · 14.99 · 9.99×11, 19.99×10, 14.99×9 | 14 · 29.99 | 25 · 39.99 · 29.99×12, 39.99×11, 59.99×8 | 3 · 39.99 |
| All 7 segments | 192 of 240 | 23 · 7.24 | 145 · 14.99 · 19.99×37, 14.99×34, 9.99×33 | 56 · 39.99 | 143 · 69.99 · 59.99×26, 39.99×26, 29.99×25 | 16 · 59.99 |

- Lists appear on 7 of 12 wearable, 2 of 10 B2B-platform and 1 of 12 gym-chain pages [I].
- Highest listed monthly / annual price per app, 133 apps with both: trackers $9.99 / $54.99, AI planners $19.99 / $95.99, program apps $19.99 / $119.99, mass-market $15.99 / $59.99. The annual plan equals 6.0 monthly payments in the first three, 3.5 in mass-market, 8.9 in wearables [I] (`summary_iap_monthly_vs_annual_by_segment.csv`).
- Lifetime sellers, 16 apps [S]: [Strong](https://apps.apple.com/us/app/id464254577) $99.99 (3.3× annual), [Hevy](https://apps.apple.com/us/app/id1458862350) $74.99 (3.1×), [Setgraph](https://apps.apple.com/us/app/id1209781676) $199.99 (3.3×), [GymDone](https://apps.apple.com/us/app/id1350534443) $259.99 (3.7×), [GymBook](https://apps.apple.com/us/app/id650113307) $22.99 (2.6×), [MadFit](https://apps.apple.com/us/app/id1577283718) $199.99 (1.7×), [FitCoach](https://apps.apple.com/us/app/id1438092960) $29.99 (0.5×). Median multiple 2.25× over the 12 apps with both prices, 3.1× for the seven trackers [I] (`summary_iap_lifetime.csv`).
- SKU counts for trackers / AI planners / program apps / mass-market, apps with a list [I] (`summary_iap_sku_count_by_segment.csv`): median products 10 / 10 / 6 / 10; at the 10-item cap 51% / 81% / 45% / 93%; two or more prices for one period 40% / 65% / 37% / 67%; names such as "legacy", "offer" or "discount" 23% / 35% / 11% / 20%.
- Most prices for one period [S]: [Home Workout – No Equipments](https://apps.apple.com/us/app/id1313192037) lists seven annual prices ($23.99–$69.99); [EvolveYou](https://apps.apple.com/us/app/id1446735127), [Befit](https://apps.apple.com/us/app/id6504535443) and [uFit AI](https://apps.apple.com/us/app/id6752967140) five each. [Fitbod](https://apps.apple.com/us/app/id1041517543) keeps six "(Legacy Pricing)" products beside $15.99 monthly and $95.99 annual.
- Trials [S]: 26 promoted subscriptions carry Apple's offer line; 20 give one week free, 3 three days, 2 two weeks, 1 one month ([Alpha Progression](https://apps.apple.com/us/app/id1462277793): "Free for 1 month, then $79.99/year") (`ios_promoted_iap.csv`).
- Upfront price [S]: 14 of 240 apps, $0.49–$14.99, six of them trackers (`summary_paid_download_apps.csv`).
- AU and GB, products matched by a name unique in both lists [I] (`summary_iap_au_gb_vs_us_unique_name_pairs.csv`): AU 204 pairs in 53 apps, median 1.516× the US numeral (quartiles 1.47–1.63), 10% identical; GB 200 pairs, median 1.000× (0.89–1.00), 48% identical. Exchange rates on 10 Dec 2026: A$1.519 and £0.768 per US$ — [ECB](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml). In dollar terms the AU median is 1.00× and the GB median 1.30× the US price. Matching the highest price per app and period instead gives 1.50× and 1.00× (136 and 138 pairs).
- Most common pair [I]: US $19.99 monthly becomes A$29.99 in 8 apps and £19.99 in 9. Outliers [S]: [Sweat](https://apps.apple.com/au/app/id1049234587) and [Centr](https://apps.apple.com/au/app/id1382530817) charge Australians the US numeral; [BODi](https://apps.apple.com/au/app/id1031660123) lists A$12.99 monthly against US$35.00; [Setgraph](https://apps.apple.com/gb/app/id1209781676) £5.99 / £39.99 against $9.99 / $59.99.
- Apple generates other storefronts' prices from a base price; they "account for foreign exchange rates and certain taxes", and developers may set storefronts by hand — [Apple](https://developer.apple.com/help/app-store-connect/manage-app-pricing/set-a-price/).

### Inferences
- A tracker at $4.99–$9.99 monthly, $29.99–$39.99 annually and $59.99–$99.99 lifetime sits in the centre of its segment; $14.99 / $79.99 is the AI-planner centre.
- UK buyers pay more than Americans for the same product; Australians pay about the same. Identical numerals in Australia look like manual pricing.
- Weekly plans, many price points and offer-named products cluster in the same apps, consistent with the quiz-funnel publishers in `10_aso_growth_marketing.md`.

### Gaps
- The list stops at 10 products and carries no duration. 107 of 192 apps have an unlabelled product and 32 have no identifiable period (Lyfta, FitOn), so lifetime and weekly shares are lower bounds.
- Note 04 reports a $99.99 lifetime median and 8 of 15 trackers selling lifetime. Its hand-picked 52 apps include tier-3 trackers outside this set (Liftin', Liftosaur, Dropset); the samples differ, not the pages.
- The page does not say whether a second price for one period is a test, a tier or a legacy price.

## 2. Release cadence

### Takeaway
Leaders ship weekly or faster and laggards have stopped. A new tracker competes with apps that release every five to ten days.

### Cited findings
239 of 240 US pages expose a version history; 212 show the maximum of 25 versions, and for 75 apps all 25 fall inside the last 12 months, so their counts are floors [I] (`summary_release_cadence_by_segment.csv`):

| Segment | Apps | Median releases, last 365 days | Median days between releases | ≥24 a year % | ≥12 a year % | None in 6 months % | None in 12 months % |
|---|---|---|---|---|---|---|---|
| Strength tracker | 56 | 16.5 | 10.0 | 38 | 57 | 18 | 12 |
| AI planner | 27 | 23 | 8.9 | 48 | 82 | 11 | 0 |
| Programs / coaching | 92 | 13 | 14.8 | 25 | 53 | 17 | 11 |
| Mass-market home | 30 | 16 | 15.8 | 33 | 60 | 17 | 13 |
| Gym chain | 12 | 14.5 | 18.5 | 42 | 67 | 8 | 0 |
| Coaching platform B2B | 10 | 7 | 24.0 | 0 | 40 | 20 | 20 |
| Wearable / equipment | 12 | 25+ | 12.3 | 75 | 83 | 0 | 0 |
| Core segments, tier 1 | 38 | 25+ | 9.3 | 63 | 84 | 3 | 0 |
| Core segments, tier 2 | 137 | 12 | 13.9 | 24 | 52 | 20 | 12 |
| All | 239 | 16 | 13.9 | 34 | 60 | 16 | 10 |

- Fastest shippers, 25 releases since the date shown [S]: [Logr](https://apps.apple.com/us/app/id6809832168) 29 Sep 2026 (median gap 2.6 days), [Gript](https://apps.apple.com/us/app/id6760785452) 9 Sep (3.1), [fin](https://apps.apple.com/us/app/id6797734161) 1 Sep (3.4), [Planfit](https://apps.apple.com/us/app/id1511876936) 14 Sep (3.5), [JEFIT](https://apps.apple.com/us/app/id449810000) 11 Aug (4.9), [Liftoff](https://apps.apple.com/us/app/id6448081563) 14 Aug (5.1), [Hevy](https://apps.apple.com/us/app/id1458862350) 21 Jul (6.2). [Fitbod](https://apps.apple.com/us/app/id1041517543) ships every 7.9 days, [Strong](https://apps.apple.com/us/app/id464254577) every 19.1.
- No release in six months, 37 apps [S] (`summary_release_stale_apps.csv`): [Nike Training Club](https://apps.apple.com/us/app/id301521403) (19 May 2026), [30 Day Fitness](https://apps.apple.com/us/app/id1099771240) (30 Mar 2026), [Fitlist](https://apps.apple.com/us/app/id696350076) (27 Mar 2026), [Iron](https://apps.apple.com/us/app/id1479893244) (29 Sep 2022).
- Monday is the busiest release day: 742 of 3,490 releases in the last 12 months, against 487 on Fridays (UTC) [I].
- 2026 notes: 3,388 releases from 216 apps; 49% repeat an earlier note of the same app, leaving 1,714 distinct notes. Generic share: trackers 14%, AI planners 28%, program apps 28%, mass-market 35%, wearables 44%, gym chains 52% [I]. All 25 of Fitbod's exposed notes read "Bug fixes and improvements"; none of Strong's, JEFIT's or Liftoff's is generic [S].
- Themes in 2026 notes, keyword match, repeated notes counted once [I] (`summary_release_note_themes_2026.csv`):

| Theme | Distinct notes (of 1,714) | Apps (of 216) | Tracker apps % | AI planner apps % | Program apps % | Mass-market apps % |
|---|---|---|---|---|---|---|
| AI | 93 | 39 | 39 | 41 | 7 | 4 |
| Apple Watch | 153 | 45 | 39 | 37 | 12 | 4 |
| Widgets | 57 | 27 | 33 | 11 | 4 | 4 |
| Live Activities / Dynamic Island | 45 | 28 | 37 | 15 | 6 | 4 |
| HealthKit / Apple Health | 74 | 39 | 29 | 33 | 12 | 4 |
| Social (friends, feed, sharing, challenges) | 285 | 85 | 53 | 56 | 39 | 23 |
| Programs / routines / plans | 353 | 98 | 63 | 67 | 42 | 35 |
| Bug fixes / performance | 1,178 | 203 | 92 | 100 | 90 | 96 |

- Other tracker themes (share of tracker apps): exercises or library 76%, charts and stats 61%, timers 57%, export or import 49%, sync or backup 47%, iOS 26–27 or Liquid Glass 29% [I].
- Most notes per theme [S]: AI — [GymStreak](https://apps.apple.com/us/app/id1371187280) 12; Apple Watch — [GymBook](https://apps.apple.com/us/app/id650113307) 12, [SHRED](https://apps.apple.com/us/app/id1439828095) 11, Strong 8; Live Activities — [Styrka](https://apps.apple.com/us/app/id6761281378) 4, Strong 3.
- In-app events are live on 21 pages (32 cards). Year-end recaps lead among trackers: "Liftoff Recap 2026", JEFIT "Your 2026 Training Recap", Lyfta "Year in Gym 2026" [S] (`ios_app_events.csv`).

### Inferences
- Tracker roadmaps in 2026 centre on programs, exercise libraries, charts, social features and Apple surfaces (Watch, Live Activities, widgets).
- Generic notes go with high cadence in subscription-funnel apps; trackers use notes as marketing copy.

### Gaps
- The 25-version cap hides the full year for the 75 fastest apps. Theme counts rest on keywords, so they measure mentions, not shipped scope.

## 3. Privacy labels

### Takeaway
Tracking declarations follow the business model: nearly universal in mass-market apps, common in AI planners, a minority among trackers.

### Cited findings
Developer-declared labels, not verified by Apple [S/I] (`summary_privacy_by_segment.csv`):

| Segment | Apps | Used to track you % | Linked to you % | Not linked % | Not collected % | Health & fitness, any % | Health & fitness, linked % | Identifiers used to track % | Third-party advertising purpose % |
|---|---|---|---|---|---|---|---|---|---|
| Strength tracker | 56 | 30 | 64 | 62 | 12 | 57 | 46 | 20 | 14 |
| AI planner | 28 | 75 | 96 | 64 | 0 | 86 | 68 | 64 | 25 |
| Programs / coaching | 92 | 56 | 83 | 60 | 8 | 49 | 35 | 36 | 18 |
| Mass-market home | 30 | 93 | 83 | 67 | 0 | 87 | 67 | 80 | 47 |
| Gym chain | 12 | 33 | 92 | 67 | 8 | 42 | 42 | 17 | 8 |
| Coaching platform B2B | 10 | 20 | 80 | 50 | 10 | 50 | 50 | 10 | 0 |
| Wearable / equipment | 12 | 25 | 83 | 75 | 8 | 75 | 67 | 8 | 17 |
| All | 240 | 53 | 80 | 62 | 7 | 61 | 48 | 38 | 20 |

- Categories collected for any purpose, all apps: identifiers 78%, diagnostics 77%, usage data 75%, contact info 73%, health and fitness 61%, user content 49%, location 33%, purchases 29%. Location: trackers 14%, gym chains 67%, wearables 83% [I].
- Used to track, all apps: identifiers 38%, usage data 28%, purchases 13%, contact info 10%, location 6%, health and fitness 3% [I].
- Purposes: app functionality 88%, analytics 81%, product personalisation 56%, developer's advertising 48%, third-party advertising 20% [I].
- Tier-1 trackers [S]: [Strong](https://apps.apple.com/us/app/id464254577), [Hevy](https://apps.apple.com/us/app/id1458862350), [Liftoff](https://apps.apple.com/us/app/id6448081563), [StrongLifts](https://apps.apple.com/us/app/id488580022), [RepCount](https://apps.apple.com/us/app/id594982044) and fin declare no tracking; [JEFIT](https://apps.apple.com/us/app/id449810000), [Lyfta](https://apps.apple.com/us/app/id6443740936) and Logr do. Five of eight tier-1 AI planners track, [Fitbod](https://apps.apple.com/us/app/id1041517543) with usage data only.
- "Data Not Collected": 17 apps, among them [Orangetheory](https://apps.apple.com/us/app/id1424351827), [AutoSleep](https://apps.apple.com/us/app/id1164801111), [Momence](https://apps.apple.com/us/app/id1577856009), [GymBook](https://apps.apple.com/us/app/id650113307) and [Stronger by the Day](https://apps.apple.com/us/app/id1591765440) [S].
- Most declared data types (apps): crash data 180, product interaction 171, email address 167, user ID 163, fitness 135, health 99 [I] (`ios_privacy_labels_detail.csv`).

### Inferences
- A tracker can credibly ship without a tracking label: 70% of its segment does. Paid-acquisition apps almost never do.
- Hevy declares no health and fitness data while Strong declares it as linked, so developers read the categories differently and single-category comparisons are soft.

### Gaps
- Labels are self-declared; the pages show no audit or date.

## 4. Listing text

### Takeaway
Trackers and mass-market apps fill both 30-character fields with generic keywords; program apps lead with a brand. Screenshots are used heavily, video rarely.

### Cited findings
[I] (`summary_title_subtitle_by_segment.csv`, `summary_media_by_segment.csv`, `summary_description_by_segment.csv`):

| Segment | Median title chars | Title ≥28 chars % | Median subtitle chars | No subtitle % | "AI" in title or subtitle % | Median iPhone screenshots | All 10 screenshots % | Preview video % | Median description chars |
|---|---|---|---|---|---|---|---|---|---|
| Strength tracker | 29 | 55 | 29 | 4 | 2 | 8 | 36 | 14 | 2,920 |
| AI planner | 28 | 64 | 28 | 0 | 68 | 9 | 43 | 4 | 2,777 |
| Programs / coaching | 24 | 38 | 28 | 12 | 1 | 8 | 21 | 8 | 2,722 |
| Mass-market home | 29 | 77 | 28 | 0 | 3 | 8 | 20 | 7 | 2,870 |
| Gym chain | 15 | 17 | 27 | 33 | 0 | 6.5 | 17 | 17 | 1,359 |
| Coaching platform B2B | 16 | 30 | 26 | 40 | 0 | 6.5 | 0 | 0 | 1,035 |
| Wearable / equipment | 10 | 8 | 26 | 33 | 0 | 8.5 | 8 | 0 | 3,346 |
| All | 27 | 47 | 28 | 10 | 9 | 8 | 25 | 8 | 2,722 |

- Title pattern: brand then colon 35%, brand then dash 12% (trackers 30%), no separator 51% [I].
- Title words, apps using each, brand words removed [I] (`summary_title_subtitle_words.csv`): all — workout 77, fitness 47, gym 38, tracker 28, planner 24; trackers — workout 32 of 56, tracker 26, gym 20, log 10; AI planners — workout 16 of 28, planner 11, AI 11.
- Subtitle words: trackers — lifting 19, weight 17, log 15, gym 13, planner 12, tracker 12; all — fitness 49, workout 37, gym 34. Top pairs: "weight lifting" 18, "strength training" 15 [I].
- Subtitle formulas [I] (`summary_subtitle_formulas.csv`): paired keywords "A & B" 32% ([Fitbod](https://apps.apple.com/us/app/id1041517543): "AI Personal Trainer & Fitness"); keyword stack without connector 19%, 36% among trackers ([Hevy](https://apps.apple.com/us/app/id1458862350) and [Liftoff](https://apps.apple.com/us/app/id6448081563) both use "Weight Lifting Routine Planner"); comma list 17%; tagline or claim 10% ([Orangetheory](https://apps.apple.com/us/app/id1424351827): "The smartest one-hour workout"); phrase with preposition 8%; imperative 5% ([Centr](https://apps.apple.com/us/app/id1382530817): "Build Muscle. Get Fit."); none 10%.
- Media: 3 to 10 iPhone screenshots, all portrait. 20 apps show a preview video, 8 of them trackers ([Strong](https://apps.apple.com/us/app/id464254577), GymBook, Befit). iPad screenshots 56%, Apple Watch screenshots 42% (AI planners 71%) [I].
- Descriptions: median 434 words; 25% exceed 3,500 characters; 75% use bullet lists; none contains an emoji. Auto-renewal terms appear in 52%, a free trial in 37%, a price in 13%. Trackers mention Apple Health in 61%, Apple Watch 45%, "no ads" 41%, AI 30%; AI planners mention AI in 89% [I].
- Merchandising: Editors' Choice badge on 7 apps, an App Store story link on 9, a promoted in-app purchase on 26 [S/I].
- "You Might Also Like" on tracker pages most often shows [RepCount](https://apps.apple.com/us/app/id594982044) and [Setgraph](https://apps.apple.com/us/app/id1209781676) (16 pages each), Strong (13), GymBook and StrongLifts (12) [I] (`summary_similar_apps_most_shown.csv`).

### Inferences
- "Workout", "tracker", "gym", "log" and "weight lifting" are saturated in tracker metadata; differentiation has to come from the remaining characters or the first screenshots.
- AI planners claim "AI" in metadata; trackers add AI features (39% mention it in notes) without renaming.

### Gaps
- The page exposes neither the keyword field, custom product pages nor screenshot captions. The formula classes are my own rules.

## 5. Product facts

### Takeaway
The typical competitor is a 160 MB, English-only, free iPhone app in Health & Fitness; two in five have an Apple Watch app.

### Cited findings
[I] (`summary_product_facts_by_segment.csv`):

| Segment | Median size MB | Median languages | One language % | Min iOS 17 or later % | Min iOS 15 or earlier % | iPad build % | Apple Watch app % | Apple TV app % | Chart badge % |
|---|---|---|---|---|---|---|---|---|---|
| Strength tracker | 162 | 2 | 50 | 36 | 45 | 55 | 52 | 2 | 7 |
| AI planner | 186 | 4.5 | 43 | 36 | 39 | 54 | 71 | 4 | 7 |
| Programs / coaching | 120 | 1 | 74 | 17 | 63 | 60 | 29 | 16 | 6 |
| Mass-market home | 299 | 13 | 17 | 17 | 50 | 63 | 43 | 7 | 10 |
| Gym chain | 176 | 1 | 58 | 42 | 33 | 17 | 42 | 0 | 42 |
| Coaching platform B2B | 95 | 1 | 70 | 0 | 90 | 70 | 10 | 0 | 20 |
| Wearable / equipment | 459 | 17.5 | 0 | 42 | 33 | 50 | 50 | 8 | 75 |
| Core segments, tier 1 | 195 | 3.5 | 45 | 45 | 40 | 55 | 68 | 10 | 21 |
| All | 161 | 1 | 53 | 25 | 52 | 56 | 42 | 8 | 13 |

- Size runs from 2 MB (Skullset) to 1,126 MB ([Workout for Women](https://apps.apple.com/us/app/id839285684)); [Hevy](https://apps.apple.com/us/app/id1458862350) is 336 MB, [Strong](https://apps.apple.com/us/app/id464254577) 155 MB [S].
- Languages [S/I]: [Lyfta](https://apps.apple.com/us/app/id6443740936) 37, StrongLifts 20, Hevy 16, Strong 11, [Fitbod](https://apps.apple.com/us/app/id1041517543) 3, Liftoff 1. After English, Spanish is offered by 109 apps, French 105, German 105, Portuguese 93.
- Age rating [S/I]: 9+ 109 apps, 13+ 58, 4+ 47, 16+ 17, 18+ 9; 182 apps declare "Health or Wellness Topics".
- Minimum iOS [S/I]: 15.x 89 apps, 16.x 53, 17.x 29, 18.x 29, 26 or 27 three, 14 or older 37.
- Devices [S/I]: 135 apps ship an iPad build, 101 an Apple Watch app, 20 Apple TV, 2 a Mac build, 1 a Vision build. Compatibility lists Apple Vision for 194 apps and Apple-silicon Mac for 142.
- Category is Health & Fitness for 238 of 240; 226 are free downloads [S/I].
- A chart badge appears on 31 US pages. For free apps it matches the top-free Health & Fitness rank and reaches past the top 100 held in `ios/ios_charts.csv`: [Hevy](https://apps.apple.com/us/app/id1458862350) #25, [Liftoff](https://apps.apple.com/us/app/id6448081563) #33, [Fitbod](https://apps.apple.com/us/app/id1041517543) #34, [Lyfta](https://apps.apple.com/us/app/id6443740936) #44, [Symmetry](https://apps.apple.com/us/app/id6474446718) #70, [Nike Training Club](https://apps.apple.com/us/app/id301521403) #123 [S].
- Accessibility labels: 14 apps (8 trackers); Dark Interface 13, Larger Text 10, VoiceOver 5 [S/I].

### Inferences
- Localisation and accessibility labels are cheap ways to stand out among trackers: half ship one language and 86% declare no accessibility feature.
- Requiring iOS 17 or later is normal for leaders (45% of tier-1 core apps).

### Gaps
- The badge does not name the chart type. Sizes are download sizes as displayed; installed size is not shown.

## 6. Ratings

### Takeaway
Ratings are compressed near the ceiling, so the average says little; the 1-star share separates apps better.

### Cited findings
233 apps have ratings; star shares cover apps with 100 or more [I] (`summary_ratings_by_segment.csv`):

| Segment | Apps with ratings | Median rating count | Median average | Average ≥4.7 % | Median 5-star % | Median 1-star % | Spearman, count vs average |
|---|---|---|---|---|---|---|---|
| Strength tracker | 51 | 2,367 | 4.79 | 80 | 88.6 | 1.6 | 0.24 |
| AI planner | 27 | 6,908 | 4.74 | 63 | 84.8 | 2.3 | 0.05 |
| Programs / coaching | 91 | 5,403 | 4.78 | 71 | 89.0 | 1.9 | 0.17 |
| Mass-market home | 30 | 53,454 | 4.76 | 63 | 85.9 | 2.1 | 0.05 |
| Gym chain | 12 | 64,952 | 4.88 | 100 | 92.5 | 1.3 | 0.15 |
| Coaching platform B2B | 10 | 7,936 | 4.85 | 90 | 90.4 | 1.0 | 0.36 |
| Wearable / equipment | 12 | 93,270 | 4.66 | 33 | 79.3 | 3.2 | 0.23 |
| All | 233 | 7,436 | 4.78 | 72 | 87.9 | 1.8 | 0.10 |

- Median average by rating count: under 100 ratings 4.71 (21 apps), 100–999 4.79, 1,000–9,999 4.79, 10,000–99,999 4.76, 100,000 or more 4.84 (28 apps) [I].
- Leaders, 5-star / 1-star share [S]: [Hevy](https://apps.apple.com/us/app/id1458862350) 93.8% / 0.2% (average 4.92), [Ladder](https://apps.apple.com/us/app/id1502936453) 96.4% / 0.3%, [Strong](https://apps.apple.com/us/app/id464254577) 90.6% / 0.9%, [Liftoff](https://apps.apple.com/us/app/id6448081563) 88.3% / 1.1%, [Fitbod](https://apps.apple.com/us/app/id1041517543) 87.5% / 1.3%, [JEFIT](https://apps.apple.com/us/app/id449810000) 84.8% / 1.7%, [Fitness AI](https://apps.apple.com/us/app/id1446224156) 84.9% / 3.4%.
- High 1-star shares among apps with 1,000 or more ratings [S]: [30 Day Fitness](https://apps.apple.com/us/app/id1099771240) 12.0%, [Hume Health](https://apps.apple.com/us/app/id1477782599) 10.2%, [Garmin Connect](https://apps.apple.com/us/app/id583446403) 8.8%, [Bodybuilding.com](https://apps.apple.com/us/app/id1389506691) 6.8%.
- Other storefronts, 80-app subset [S/I] (`summary_country_comparison.csv`): the median AU rating count is 6.6% of the US count and GB 11.3%; the median displayed average is 4.8 in the US and 4.7 in AU and GB.

### Inferences
- With seven in ten apps at 4.7 or higher, a tracker needs about 4.8 and a 1-star share under 2% to look normal.
- Apps that sell hardware or bill aggressively carry the largest 1-star shares.

### Gaps
- The page gives the lifetime histogram only: no trend and no per-version ratings. Seven apps have no US ratings.

## 7. Developer portfolios

### Takeaway
Trackers and AI planners are mostly single-product companies; the mass-market tier is run by portfolio publishers.

### Cited findings
- 226 developer accounts publish the 240 US apps; nine hold two or more, 23 apps in all [S/I] (`summary_developer_portfolios.csv`): Fast Builder Limited 4 (Workout for Women, 7 Minute Workout, Butt Workout, Six Pack in 30 Days; 749,439 US ratings together), Leap Health 4 (Home Workout – No Equipments and three others), ZERO ONE GmbH 3 (Fitness Point), and two each for Peloton Interactive, Welltech Apps (Muscle Booster, FitCoach), Next Vision, Kodeon, Aflete and Postra.
- "More by this developer" appears on 134 pages and shows at most 15 apps. Share of pages with it / with five or more other apps [I]: mass-market 97% / 73%, B2B platforms 90% / 30%, wearables 83% / 33%, gym chains 58% / 17%, trackers 55% / 11%, AI planners 46% / 7%, program apps 38% / 11%.
- Hevy's page shows one other app and Strong's none [S] — [Hevy](https://apps.apple.com/us/app/id1458862350), [Strong](https://apps.apple.com/us/app/id464254577).

### Inferences
- Portfolio publishers reuse one template across goal-specific titles, which fits their many price points and near-universal tracking labels.

### Gaps
- The shelf caps at 15 apps and omits apps under other legal entities; parent ownership is covered in `05_companies_funding_ma.md`.
