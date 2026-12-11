# Mass-market workout app publishers — dossiers

As of 11 December 2026. Companion to `research_notes/Gym workout apps store research/21_profiles_massmarket_publishers.md`.

**Labels.** [SR] store-reported (App Store or Google Play listing, developer page or chart, read 11 Dec 2026) · [CS] company-stated ·
[3P: name] third-party estimate · [REP] press-reported · [O] own observation of a public page · [INF] own inference.
Complaints and legal matters are reported as allegations with their status. "Not found" means looked for and not verified.

**How the store data was read.** Google Play: developer pages and listing details through `google-play-scraper` (US storefront;
`maxInstalls` is a lifetime worldwide counter, the rating count is worldwide). App Store: iTunes Lookup by developer id
(US storefront; rating counts are US only) and the public listing page (in-app purchases, last 25 versions, privacy labels, languages).
Scripts: `scripts/mm_*.py`, `scripts/mm_02_fetch_play.mjs`. Tables: `profiles/massmarket_*.csv` (list at the end).

## 1. Segment overview

- **App Store universe**: 798 apps classified `massmarket_home_workout` with 3.6M US ratings in total; the ten largest hold 64.5% of those
  ratings; 509 developers, the top five (Fast Builder, BetterMe, Leap Health, Enerjoy, Welltech) hold 59.8%; 38% of the apps were updated in the
  last 90 days and 35% not for two years. [SR; own calculation from `ios/ios_universe.csv`]
- **Google Play universe**: 117 apps with 1.86B max installs; Leap Fitness Group alone 68.8% (13 apps), Simple Design 8.7%, Welltech 4.8%,
  EZ Health 3.3%, BetterMe 2.5%; Hong Kong-registered publishers 81.0%; 69 apps (59%) contain ads and those hold 87.1% of the installs; 94 (80%)
  offer in-app purchases. [SR; own calculation from `android/gp_universe.csv`]
- **Two business models share the segment.** (a) *Ad-and-volume portfolios* (Leap Fitness Group, Simple Design, EZ Health, Easy Fitness, TarrySoft,
  BLUEBASE): dozens of free, ad-supported Android apps with keyword titles, a cheap optional subscription, and iOS ports. (b) *Funnel-and-subscription
  publishers* (Welltech, BetterMe, AMO, Simple, Enerjoy, Next Vision, Fast Builder / 7M): paid social and display into a long quiz, a paywall straight after it,
  payment on the web or by in-app purchase, no ads. A smaller third group are *older product studios* with one maintained app (Perigee, Fitify, Fitness22,
  VGFIT, Sworkit, Down Dog). [INF from the tables below]
- **Scale markers** (details and sources in the profiles): Leap 46 Play apps / 2.18B installs [SR]; Simple Design 38 / 1.63B [SR]; Welltech "27M subscriptions"
  and "500+" staff [CS]; BetterMe revenue above $100M in 2021 [CS] and 800–990 staff [3P]; Simple $100M revenue in 2024 [CS] and $160M ARR [REP, Oct 2025];
  AMO's three apps "over $32.7 million from U.S. consumers through PayPal" in 30 months [FTC complaint, allegation].
- **Gym keywords (US, 41 keywords, 11 Dec 2026)**: the core mass-market set holds 78 of 410 App Store top-10 slots and 99 of 408
  Google Play slots; rank 1 on 8 App Store and 11 Google Play keywords. [own calculation, section 3]

## 2. How the machine works

**2.1 Portfolios, clones and keyword variants**

- One codebase, many titles. Leap's 46 Play apps include separate listings for women, men, belly, arms, height, splits, plank, buttocks and dumbbells
  [SR, [Play developer page](https://play.google.com/store/apps/developer?id=Leap+Fitness+Group)]; Takalogy's 17 App Store apps cover chest, arm, legs,
  back-and-shoulder and butt, most of them listed in 35 languages [SR, [App Store developer page](https://apps.apple.com/us/developer/id1850146775)].
- Trend variants are shipped fast. Fast Builder released 26 of its 48 App Store apps in 2025–26: three "Military Calisthenics" apps, six tai chi / qigong apps, "Christian Fitness Workout", "FUPA Burn", "GLP-1 Tracker", "HYROX Training Plan: HyroxFit", "Gym Workout Planner | HerGym" and "AI Fitness Coach: FitCue"
  [SR, [developer page](https://apps.apple.com/us/developer/id596300475)]. EZ Health built 13 Play apps and 98M installs since 2023 with titles that mirror Leap's
  [SR, [developer page](https://play.google.com/store/apps/developer?id=EZ+Health)].
- Second listings of one brand. Welltech added "Muscle Booster Coach" (subtitle "Tai Chi & Weight Loss Tracker", June 2026), "YogaGo Flow" (July 2026) and
  "Walkfit Daily" (August 2026) beside the original apps [SR, [developer page](https://apps.apple.com/us/developer/id1450265454)]. The purpose is not stated;
  a keyword-and-audience variant is the likely reason [INF].
- Mirrored accounts. Leap Fitness Group and Simple Design Ltd. publish the same product lines (video downloader, QR scanner, pedometer, period tracker, buttocks
  workout) under two Play accounts and share the package prefix `com.popularapp`; on the App Store the equivalents sit under Leap Health, ABISHKKING and
  Simple Health, and some Leap Health listings give abishkking.com as their website [SR; link between the accounts is INF].
- Price testing in the open. Home Workout lists seven annual price points ($23.99–$69.99), JustFit five annual products at $29.99–$79.99, LazyFit ten items between $7.99 and $69.99
  all named "LazyFit Premium" [SR, `massmarket_app_store_iap_items.csv`].

**2.2 Onboarding quiz and paywall**

- Health & Fitness in-app onboardings average 12 screens and 88% personalise [3P: Adapty, in note 04]. Web funnels are longer: "20–60 screens" in five
  dissected funnels; Lasta Fit "30+ screens" with e-mail capture before the plan, Fastic "almost 60 screens" and prices shown as "$0.22–$0.86 per day"
  [3P: [FunnelFox, 21 Jan 2026](https://blog.funnelfox.com/web2app-funnel-patterns-2026/)].
- Order of a MadMuscles web funnel as captured by the FTC on 22 Dec 2025 (allegations in a complaint, not findings): quiz on age, gender, weight, experience,
  health concerns and goals with motivational images → loading bar "Suggesting workout program" → "personalized ... plan is ready!" → "Personal summary based on
  your answers" → prices shown per day (each under $1) for a 1-week trial, 4-week and 12-week plan → a discount wheel that "consistently lands on the 'biggest
  extra discount'" → reduced prices with a 10-minute countdown → fine print: auto-renewal "at the full price of 39.99 USD each month" → payment form (example total
  $15.19 for four weeks; PayPal, cards, Google Pay, Apple Pay) → upsells (meal plan, "additional 20% discount", a "5-in-1 pack" supplement subscription at about
  $30–$90 a month) [[FTC complaint, paras 131–153](https://www.ftc.gov/system/files/ftc_gov/pdf/Growthmind-Wisey-Complaint.pdf)].
- First screens observed on 11 Dec 2026: MadMuscles "SELECT YOUR AGE" with a consent line covering "Subscription terms (incl. pricing offers)"
  [O, [funnel step](https://madmuscles.com/funnel/default-uni-soft/step-one)]; Muscle Booster's landing is a single-page quiz app that loads Meta Pixel, PayPal,
  countdown-timer and consent modules [O, [plan.muscle-booster.io](https://plan.muscle-booster.io/)]. Quiz length for Muscle Booster, BetterMe, JustFit and Simple:
  not found (pages render client-side).
- In the app the paywall is hard for the funnel publishers: "Download the app at no initial cost. Further use requires a subscription" (Muscle Booster and
  Muscle Booster Coach) [SR, [listing](https://apps.apple.com/us/app/id1446447749)]. Leap, Fitify, Seven and Daily Workouts keep a free tier.

**2.3 Offers**

- Web paywalls have converged on three pricing options plus an introductory offer on the first subscription period; the most popular periods are one week and one
  month; Apple Pay lifts checkout conversion 20–30% [3P: [FunnelFox, 7 May 2026](https://blog.funnelfox.com/scaling-web2app-funnels-trends-data-patterns/)].
  Many teams skip free trials for a discounted first billing cycle priced $4–$13, and post-checkout upsells "often add 20–30% revenue"
  [3P: [FunnelFox, 26 Jun 2025](https://blog.funnelfox.com/753-funnels-mobile-app-growth/)].
- BetterMe's terms list weekly, 4-week, 12-week and yearly web periods and paid trials [CS, note 04]; its App Store list shows "Fat Loss Program. 3 days trial"
  $9.99 and a weekly plan at $9.99 [SR]. Simple's terms: an intro price, then the regular price shown at checkout, a 1- or 3-month pause, and refunds on request
  within 30 days of any web charge [CS, [terms, 3 Sep 2026](https://simple.life/subscription-terms)]. JustFit's terms: "We do not provide refunds for any charges
  billed to your account" [CS, [terms, Jul 2024](https://www.enerjoy.life/justfit-ios/TermsofService.html)].
- Weekly in-app plans appear on the App Store lists of BetterMe ($9.99), FitCoach ($9.99–$14.99), 30 Day Fitness ($4.99), ProFit ($2.99–$7.49), Shapy
  ($5.99–$6.99), Luni's Fitness Coach ($4.99–$6.99), FitMe ($9.99), Verv ($9.99), GetFit ($9.99) and Organic Fit ($19.99) [SR].

**2.4 Web-to-app routing**

- Why: store fees of 15–30% against "around 2%–3%" for web payments ("more like 6%" blended), simpler ad attribution after App Tracking Transparency, and
  freedom to sell paid trials, bundles and upsells [3P: [RevenueCat, 11 Dec 2025](https://www.revenuecat.com/blog/growth/web-to-app-funnels)].
- How: ad → quiz on the publisher's domain → e-mail capture → web checkout → app download with a login or deep link. BetterMe links its store badges through
  a OneLink redirect and its programmes through `quiz.betterme.world` flows [O, [betterme.world](https://betterme.world/)]; Simple's buttons go to
  `simple.life/survey` and cancellation of web plans runs through a web account [CS].
- Scale of the web side, November 2026 [3P: Similarweb]: simple.life 16.7M visits (display 58.5% leading, then paid social); muscle-booster.io 4.6M (paid social
  46.98%); betterme.world 3.8M (paid social 35.56%); yoga-go.io 706K (display 34.17%); madmuscles.com 653.1K (display 44.24%). justfit.app (43.9K), gymverse.app
  (13K) and lazyfit.ai (3.7K) are small: these three acquire inside the stores [INF].
- None of the US App Store listings fetched declares external purchases (`hasExternalPurchases` false on 40 listings) [O]; the web route starts from ads, not
  from links inside the apps [INF]. Store revenue estimates therefore miss most of the money: an unnamed fitness and nutrition app showed $2,000 a month in
  Sensor Tower against $10M actual [3P: FunnelFox, May 2026].

**2.5 Creative volume and ads**

- Creatives a year: BetterMe 687K, Simple 161K, Mad Muscles 160K [3P: FunnelFox, May 2026, in note 10]; BetterMe runs 12 core funnel topics, each split
  into 10–50+ flows, with 500–1,000 creatives per flow per month and about 1.5% reaching 100k impressions
  [3P: [FunnelFox, 25 Apr 2025](https://blog.funnelfox.com/betterme-web2app-ads-analysis/)].
- Ad income on Android: 43 of Leap's 46 Play apps, 35 of Simple Design's 38 and 10 of EZ Health's 13 carry the "contains ads" flag; none of Welltech's,
  BetterMe's, AMO's or Enerjoy's does [SR].

**2.6 Listing signals: privacy labels, Watch apps, in-app events**

- Of the 40 US App Store listings fetched for this file, 35 declare "Data Used to Track You"; 19 of them include purchase data, four include contact
  information (Muscle Booster, Muscle Booster Coach, Fitify, Simple) and four include Health & Fitness data (Gymverse, JustFit, Seven, Luni's Fitness Coach).
  No tracking is declared by Down Dog HIIT, Sworkit, BodBot, 7 Minute Workout (Bytesize) and ABISHKKING's Home Workout for Men
  [SR, `massmarket_flagship_app_store_pages.csv`].
- 17 of the 40 list an Apple Watch app (Gymverse, BetterMe, Home Workout, Muscle Booster, FitCoach, Fitify, Simple, JustFit, LazyFit, Seven among them) [SR].
- Eight had an in-app event live on 11 Dec 2026: Gymverse "Back in the Gym", Home Workout "Train Strong, Live Strong", Yoga-Go "20-Day December Reset",
  Muscle Booster "Protect Your Progress", Workout for Women "Christmas Workout for Women", 7 Minute Workout "Christmas Moves in 7 Minutes", Luni's
  "December Fitness Challenge" and Muscle Monster "Sweat Together" [SR].

**2.7 Android versus iOS in one table**

| Publisher | Play apps / max installs | Play apps with ads | App Store apps / US ratings | Flagship: Play ratings (world) vs App Store ratings (US) |
|---|---|---|---|---|
| Leap Fitness Group | 46 / 2.18B | 43 | 27 / 332K | Home Workout 4.07M vs 132K |
| Simple Design (ABISHKKING, Simple Health on iOS) | 38 / 1.63B | 35 | 16 / 227K | Lose Weight 1.25M vs – |
| EZ Health | 13 / 98M | 10 | not found | Weight Loss for Women 482K vs – |
| Welltech | 10 / 141M | 0 | 10 / 574K | Muscle Booster 259K vs 141K |
| BetterMe | 4 / 52M | 0 | 4 / 732K | 667K vs 716K |
| AMO | 3 / 6.8M | 0 | listing unavailable | MadMuscles 121K vs – |
| Enerjoy | 5 / 48M | 0 | 8 / 862K | JustFit 135K vs 216K |
| Fitness22 | 4 / 17M | 4 | 28 / 496K | Gymverse 48K vs 166K |
| Next Vision | 18 / 60M | 1 | 23 / 781K | LazyFit 112K vs 83K |
| Fast Builder / 7M | 10 / 3.7M | 1 | 48 / 953K | Workout for Women 35K vs 533K |
| Perigee | 1 / 12.9M | 0 | 3 / 167K | Seven 122K vs 138K |
| Fitify | 13 / 49M | 10 | 2 / 12K | Fitify 572K vs 12K |
| VGFIT | 7 / 27M | 2 | 7 / 147K | Fitness & Bodybuilding 230K vs 6K |
| Simple | 1 / 7.6M (+ DayClass 0.35M) | 1 | 1 / 413K | 148K vs 413K |

Source: `massmarket_portfolio_summary.csv`, `massmarket_publishers_comparison.csv` [SR]. Play counts are worldwide, App Store counts US only, so the last column
shows direction, not a like-for-like ratio.

## 3. Gym and strength keywords: who is in the top 10

Keyword set: the 41 "core gym" keywords of the iOS harvest (`CORE_GYM` in `scripts/ios_common.py`), applied to both stores; the 27-keyword "strict" subset drops generic terms such as "workout", "workout app", "fitness coach" and the AI terms (lists in `scripts/mm_config.py`). "Mass-market set" = apps the datasets classify as `massmarket_home_workout` plus every app of a publisher profiled here; the "core" count leaves out the AI planners on the B list (BodBot, Muscle Monster) and other B-list brands. Ranks are logged-out store search results of 11 Dec 2026 (App Store: iTunes search ordering in the project dataset; Google Play: web search, 30 results at most). All counts are own calculations from `massmarket_gym_keyword_top10.csv`.

| Store | Country | Top-10 slots, 41 keywords | Held by core mass-market set | Held by wide set (incl. B-list AI planners) | Core set on the 27 strict keywords | Rank-1 positions held by core set |
|---|---|---|---|---|---|---|
| App Store | US | 410 | 78 (19.0%) | 80 (19.5%) | 45 of 270 (16.7%) | 8 of 41 |
| App Store | GB | 410 | 83 (20.2%) | 85 (20.7%) | 47 of 270 (17.4%) | 8 of 41 |
| App Store | AU | 410 | 83 (20.2%) | 85 (20.7%) | 46 of 270 (17.0%) | 9 of 41 |
| Google Play | US | 408 | 99 (24.3%) | 113 (27.7%) | 59 of 269 (21.9%) | 11 of 41 |
| Google Play | GB | 408 | 103 (25.2%) | 116 (28.4%) | 60 of 268 (22.4%) | 10 of 41 |
| Google Play | AU | 409 | 102 (24.9%) | 118 (28.9%) | 62 of 270 (23.0%) | 11 of 41 |

Rank-1 positions of the core set in the US: App Store — gym workout → Gym Workout Planner & Gym Log; workout → Home Workout - No Equipments; gym planner → Gymverse: Gym Workout Planner; workout app → Home Workout - No Equipments; muscle building → Muscle Booster Workout Tracker; push pull legs → Push Pull Legs Workout・FitPPL; gym for beginners → Gymverse: Gym Workout Planner; fitness coach → Fitness Coach - Workout Plan. Google Play — gym workout → Gym Workout Tracker: Gym Log; gym → Gym Workout Tracker: Gym Log; workout → Home Workout - No Equipment; resistance training → Resistance Band Training App; gym workout planner → Gym Workout Tracker: Gym Log; workout app → Home Workout - No Equipment; gym app → Home Workout - No Equipment; muscle building → Home Workout - No Equipment; barbell → Barbell Workout at Home & Gym; gym for beginners → Gym Workout Tracker: Gym Log; fitness coach → Fitness Coach: Weight Loss.

### 3.1 Most visible apps on the 41 gym keywords, US (all segments)

**App Store**

| App | Developer | Dataset segment | Mass-market set | Gym kw top 10 | Strict | Top 3 | Rank 1 |
|---|---|---|---|---|---|---|---|
| Fitbod: Workout & Gym Planner | Fitbod Inc. | ai_planner | no | 36 | 23 | 18 | 9 |
| Strong Workout Tracker Gym Log | Strong Fitness PTE Lim | strength_tracker | no | 26 | 23 | 12 | 7 |
| Gymverse: Gym Workout Planner | FITNESS22 LTD | massmarket_home_workout | yes | 21 | 13 | 6 | 2 |
| Hevy - Workout Tracker Gym Log | Hevy Studios S.L. | strength_tracker | no | 20 | 19 | 12 | 2 |
| LADDER Strength Training Plans | Ladder Technologies, I | programs_coaching | no | 13 | 7 | 7 | 2 |
| Home Workout - No Equipments | Leap Health | massmarket_home_workout | yes | 13 | 8 | 5 | 2 |
| Fitness App: Gym Workout Plan | FITNESS ONLINE MChJ | programs_coaching | no | 11 | 7 | 3 | 0 |
| Fitness AI Gym Workout Planner | FitnessAI Inc. | ai_planner | no | 10 | 5 | 3 | 1 |
| RepCount - Gym Workout Tracker | Siper Apps AB | strength_tracker | no | 10 | 9 | 1 | 0 |
| Workout for Women: Home & Gym | Fast Builder Limited | massmarket_home_workout | yes | 9 | 4 | 5 | 0 |
| Liftoff - Ranked Gym Workouts | Liftoff Labs Inc. | strength_tracker | no | 9 | 7 | 3 | 3 |
| SHRED: Fitness & Gym Workouts | Shred Labs, LLC | ai_planner | no | 8 | 5 | 4 | 1 |
| JEFIT Workout Plan Gym Tracker | Jefit Inc. | strength_tracker | no | 8 | 7 | 0 | 0 |
| SmartGym: Gym & Home Workouts | SmartGym Services LLC | ai_planner | no | 7 | 5 | 0 | 0 |

**Google Play**

| App | Developer | Dataset segment | Mass-market set | Gym kw top 10 | Strict | Top 3 | Rank 1 |
|---|---|---|---|---|---|---|---|
| Hevy - Gym Log Workout Tracker | Hevy Gym Workout Track | strength_tracker | no | 28 | 22 | 19 | 6 |
| Home Workout - No Equipment | Leap Fitness Group | massmarket_home_workout | yes | 24 | 13 | 10 | 4 |
| Gym Workout Tracker: Gym Log | Leap Fitness Group | massmarket_home_workout | yes | 17 | 14 | 10 | 4 |
| Gymverse: Gym Workout Planner | Fitness22 | programs_coaching | yes | 14 | 11 | 5 | 0 |
| Strong Workout Tracker Gym Log | Strong Fitness PTE. LT | strength_tracker | no | 14 | 13 | 2 | 0 |
| Lyfta: Gym Log Workout Tracker | Lyfta Gym Workout Trac | strength_tracker | no | 14 | 12 | 5 | 1 |
| Gym Workout & Personal Trainer | BALANCED | programs_coaching | no | 13 | 6 | 1 | 0 |
| Workout Planner Gym Log・Fit AI | Social Tech. | ai_planner | no | 13 | 7 | 4 | 1 |
| RepCount: Gym Workout Tracker | Siper Apps | strength_tracker | no | 12 | 11 | 2 | 0 |
| Fitness App: Gym Workout Plan | FITNESS ONLINE LLC | programs_coaching | no | 11 | 6 | 4 | 3 |
| FitNotes - Gym Workout Log | James Gay | strength_tracker | no | 11 | 10 | 7 | 4 |
| JEFIT-Gym Workout Tracker | Jefit Inc. | strength_tracker | no | 11 | 9 | 1 | 0 |
| Fitbod: Workout & Gym Planner | Fitbod | ai_planner | no | 11 | 7 | 1 | 1 |
| Nike Training Club | Nike, Inc. | programs_coaching | no | 11 | 5 | 0 | 0 |

### 3.2 Mass-market apps with at least one strict gym keyword in the US top 10

**App Store**

| App | Developer | Gym kw in top 10 (of 41) | Strict gym kw (of 27) | Rank 1 | Keywords and ranks |
|---|---|---|---|---|---|
| Gymverse: Gym Workout Planner | FITNESS22 LTD | 21 | 13 | 2 | gym planner #1; gym for beginners #1; workout planner #2; gym routine #2; gym workout planner #3; workout routine #3; workout plan #4; workout generator #4; gym workout #5; muscle building #5; personal trainer #5; resistance training #6; gym #7; gym app #7; workout #8; workout app #8; lifting app #8; weight training #9; weight lifting #10; hypertrophy #10; ai workout #10 |
| Home Workout - No Equipments | Leap Health | 13 | 8 | 2 | workout #1; workout app #1; gym #2; resistance training #2; muscle building #2; workout routine #4; gym app #5; bodybuilding #6; fitness coach #6; weight training #7; workout plan #8; workout planner #9; gym workout #10 |
| Workout for Women: Home & Gym | Fast Builder Limited | 9 | 4 | 0 | workout #2; workout routine #2; workout app #2; workout planner #3; strength training for women #3; gym workout planner #5; workout plan #5; gym workout #6; strength training #8 |
| Gym Workout Planner & Gym Log | Leap Health | 4 | 4 | 1 | gym workout #1; gym workout planner #4; gym #8; gym app #9 |
| ProFit: Workout Planner | VGFIT LLC | 4 | 3 | 0 | muscle building #3; gym planner #7; gym workout planner #8; workout routine #9 |
| Fitness & Bodybuilding Pro | VGFIT LLC | 3 | 2 | 0 | bodybuilding #2; exercise library #3; gym workout #7 |
| Gym Workout Planner For Women | Shred Apps, LLC | 3 | 1 | 0 | gym for beginners #3; gym workout planner #9; strength training for women #9 |
| Barbell Exercises | powerpunch | 1 | 1 | 0 | barbell #8 |
| Barbell Workout Plan | Fitric | 1 | 1 | 0 | barbell #5 |
| Barbell Workout at Home & Gym | Axiom Mobile LLC | 1 | 1 | 0 | barbell #2 |
| Dumbbell & Barbell Workouts | Axiom Mobile LLC | 1 | 1 | 0 | bodybuilding #3 |
| Easy Workout Journal | Nathaniel Light | 1 | 1 | 0 | workout journal #5 |
| Gym Workout - Muscle Building | Takalogy Limited | 1 | 1 | 0 | muscle building #6 |
| Muscle Booster Workout Tracker | WELLTECH APPS LIMITED | 1 | 1 | 1 | muscle building #1 |
| Muscle Monster Workout Planner | TechPioneers Limited | 1 | 1 | 0 | muscle building #9 |
| Push Pull Legs Workout・FitPPL | Doga Bayram | 1 | 1 | 1 | push pull legs #1 |
| Resistance Bands Training | Loyal Health & Fitness,  | 1 | 1 | 0 | resistance training #4 |
| Weight Training: Muscle Growth | powerpunch | 1 | 1 | 0 | weight training #8 |

**Google Play**

| App | Developer | Gym kw in top 10 (of 41) | Strict gym kw (of 27) | Rank 1 | Keywords and ranks |
|---|---|---|---|---|---|
| Home Workout - No Equipment | Leap Fitness Group | 24 | 13 | 4 | workout #1; workout app #1; gym app #1; muscle building #1; workout plan #2; workout routine #2; fitness coach #2; gym workout #3; strength training #3; bodybuilding #3; gym #4; resistance training #4; exercise tracker #4; weight lifting #5; weight training #5; workout planner #5; gym for beginners #5; workout generator #5; gym routine #6; exercise library #7; personal trainer #7; workout tracker #8; gym workout planner #8; ai fitness coach #9 |
| Gym Workout Tracker: Gym Log | Leap Fitness Group | 17 | 14 | 4 | gym workout #1; gym #1; gym workout planner #1; gym for beginners #1; gym routine #2; exercise library #2; gym tracker #3; gym log #3; workout log #3; training log #3; workout tracker #6; workout planner #7; gym planner #8; bodybuilding #8; lifting app #9; workout journal #10; exercise tracker #10 |
| Gymverse: Gym Workout Planner | Fitness22 | 14 | 11 | 0 | gym workout #2; gym #2; workout planner #2; gym workout planner #2; gym for beginners #3; gym planner #4; gym routine #4; workout generator #6; strength training #7; workout plan #7; gym app #7; gym tracker #10; lifting app #10; bodybuilding #10 |
| BodBot AI Workout Planner | BodBot | 7 | 1 | 3 | ai workout #1; ai personal trainer #1; ai fitness coach #1; personal trainer #8; resistance training #9; fitness coach #9; workout generator #9 |
| Muscle Booster Workout Planner | WELLTECH APPS LIMITED | 7 | 6 | 0 | workout plan #3; muscle building #3; hypertrophy #5; gym workout planner #6; bodybuilding #6; workout planner #9; strength training #10 |
| Muscle Monster Workout Planner | TechPionners Team | 7 | 6 | 0 | muscle building #2; workout planner #3; gym workout planner #3; workout generator #8; gym workout #9; hypertrophy #9; gym planner #10 |
| Dumbbell Workout at Home | Leap Fitness Group | 6 | 5 | 0 | strength training for women #6; muscle building #7; weight training #8; strength training #8; weight lifting #9; resistance training #10 |
| Fitness & Bodybuilding | VGFIT LLC | 4 | 3 | 0 | bodybuilding #2; muscle building #6; fitness coach #8; hypertrophy #10 |
| 100 Squats: Butt & Leg Trainer | Foxyfitness GmbH | 1 | 1 | 0 | push pull legs #6 |
| Barbell Workout at Home & Gym | AxiomRun | 1 | 1 | 1 | barbell #1 |
| Dumbbell & Barbell Workouts | AxiomRun | 1 | 1 | 0 | barbell #5 |
| Home Workout - Fit in 28 Days | GeniusTools Labs | 1 | 1 | 0 | bodybuilding #9 |
| Home Workout - Push Pull Legs | D PRANEETH | 1 | 1 | 0 | push pull legs #3 |
| Leg Workout: Learn Exercises | Gryffindor apps | 1 | 1 | 0 | push pull legs #9 |
| Resistance Band Training App | Activefitapps | 1 | 1 | 1 | resistance training #1 |

### 3.3 What the listings say a gym user gets (claim scan of store descriptions)

Keyword scan of App Store and Google Play description text (script `mm_05_feature_scan.py`). A dot means the description does not mention the feature; it is not proof that the app lacks it. Hevy, Strong and Fitbod are the baseline.

| App | Store | Gym-tool claims (0–8) | Logs sets/reps/weight | Custom routines | Custom exercises | Charts / PRs / 1RM | Rest timer | Supersets / drop sets | Plate calc. | Auto weights / overload | Watch | Personalised plan | Weight loss / meals | Yoga / tai chi / pilates | Exercise count claimed |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Hevy | iOS | 7 | ● | ● | ● | ● | ● | ● | · | ● | ● | ● | · | · | – |
| Hevy | Play | 7 | ● | ● | ● | ● | ● | ● | · | ● | ● | · | ● | · | – |
| Strong | iOS | 5 | ● | ● | · | ● | · | ● | ● | · | ● | · | · | · | – |
| Strong | Play | 6 | ● | ● | ● | ● | · | ● | ● | · | · | · | · | · | – |
| Fitbod | iOS | 2 | · | ● | · | · | · | · | · | ● | ● | ● | ● | · | 1000; 1000+ |
| Fitbod | Play | 2 | ● | · | · | · | · | · | · | ● | ● | ● | ● | · | 1000+ |
| Leap Gym Workout Tracker: Gym Log / Gym Workou | iOS | 5 | ● | ● | · | ● | ● | · | · | ● | · | · | · | · | 500+ |
| Leap Gym Workout Tracker: Gym Log / Gym Workou | Play | 5 | ● | ● | · | ● | ● | · | · | ● | · | · | · | · | 500+ |
| Leap Home Workout - No Equipment | iOS | 0 | · | · | · | · | · | · | · | · | ● | ● | ● | ● | 500; 500+ |
| Leap Home Workout - No Equipment | Play | 1 | ● | · | · | · | · | · | · | · | · | ● | ● | ● | – |
| Leap Dumbbell Workout at Home | Play | 1 | ● | · | · | · | · | · | · | · | · | ● | ● | · | – |
| Gymverse (Fitness22) | iOS | 4 | ● | · | · | ● | ● | · | · | ● | ● | ● | ● | · | 500+ |
| Gymverse (Fitness22) | Play | 4 | ● | · | · | ● | ● | · | · | ● | · | ● | ● | · | 500+ |
| Muscle Booster (Welltech) | iOS | 1 | ● | · | · | · | · | · | · | · | ● | ● | ● | · | – |
| Muscle Booster (Welltech) | Play | 2 | · | ● | · | · | ● | · | · | · | ● | ● | ● | ● | – |
| FitCoach (Welltech) | iOS | 0 | · | · | · | · | · | · | · | · | · | ● | ● | · | – |
| FitCoach (Welltech) | Play | 0 | · | · | · | · | · | · | · | · | · | ● | ● | · | – |
| BetterMe Well-Being Coach | iOS | 0 | · | · | · | · | · | · | · | · | · | ● | ● | ● | – |
| BetterMe Well-Being Coach | Play | 1 | ● | · | · | · | · | · | · | · | · | ● | ● | ● | – |
| MadMuscles (AMO) | Play | 0 | · | · | · | · | · | · | · | · | · | ● | ● | ● | – |
| JustFit (Enerjoy) | iOS | 0 | · | · | · | · | · | · | · | · | · | ● | ● | ● | – |
| JustFit (Enerjoy) | Play | 0 | · | · | · | · | · | · | · | · | · | ● | ● | ● | – |
| LazyFit (Next Vision) | iOS | 0 | · | · | · | · | · | · | · | · | · | ● | ● | ● | – |
| LazyFit (Next Vision) | Play | 0 | · | · | · | · | · | · | · | · | · | ● | ● | ● | – |
| MuscleFit (Next Vision) | iOS | 0 | · | · | · | · | · | · | · | · | · | ● | ● | ● | – |
| Workout for Women: Home & Gym (Fast Builder) | iOS | 1 | · | ● | · | · | · | · | · | · | · | ● | · | ● | – |
| Workout for Women: Home & Gym (Fast Builder) | Play | 0 | · | · | · | · | · | · | · | · | · | ● | ● | · | – |
| HerGym (Fast Builder) | iOS | 0 | · | · | · | · | · | · | · | · | · | ● | ● | · | – |
| Seven (Perigee) | iOS | 1 | · | ● | · | · | · | · | · | · | · | ● | ● | · | 200 |
| Seven (Perigee) | Play | 0 | · | · | · | · | · | · | · | · | ● | ● | ● | · | 200 |
| 30 Day Fitness (Mosaic / Bending Spoons) | iOS | 0 | · | · | · | · | · | · | · | · | · | · | ● | · | – |
| Fitify | iOS | 2 | ● | ● | · | · | · | · | · | · | · | ● | ● | ● | 900 |
| Fitify | Play | 1 | · | ● | · | · | · | · | · | · | · | ● | · | ● | 900 |
| Fitness & Bodybuilding (VGFIT) | iOS | 4 | ● | ● | ● | ● | · | · | · | · | · | ● | · | · | – |
| Fitness & Bodybuilding (VGFIT) | Play | 4 | ● | ● | ● | ● | · | · | · | · | · | ● | · | · | – |
| ProFit (VGFIT) | iOS | 4 | ● | ● | ● | ● | · | · | · | · | · | ● | ● | · | – |
| ProFit (VGFIT) | Play | 4 | ● | ● | ● | ● | · | · | · | · | · | ● | ● | · | – |
| Simple | iOS | 2 | ● | · | · | ● | · | · | · | · | · | ● | ● | · | – |
| Simple | Play | 2 | ● | · | · | ● | · | · | · | · | · | ● | ● | · | – |
| Muscle Monster (TechPioneers) | iOS | 1 | ● | · | · | · | · | · | · | · | ● | ● | ● | · | – |
| Muscle Monster (TechPioneers) | Play | 0 | · | · | · | · | · | · | · | · | · | ● | ● | · | 300+ |
| BodBot | iOS | 1 | · | · | · | · | · | ● | · | · | · | ● | · | · | – |
| BodBot | Play | 3 | ● | ● | · | · | · | ● | · | · | · | ● | ● | · | – |
| Pro Gym Workout - AI Trainer (FitCraft) | Play | 3 | ● | ● | · | · | ● | · | · | · | · | ● | ● | · | 120+ |
| Fitness Coach - Workout Plan (Luni) | iOS | 1 | ● | · | · | · | · | · | · | · | · | ● | ● | · | – |
| Gym Workout - Muscle Building (Takalogy) | iOS | 1 | · | ● | · | · | · | · | · | · | · | ● | ● | · | – |
| Daily Workouts | iOS | 1 | · | ● | · | · | · | · | · | · | · | · | ● | ● | – |
| Daily Workouts | Play | 1 | · | ● | · | · | · | · | · | · | · | · | ● | ● | – |
| Sworkit | iOS | 1 | · | ● | · | · | · | · | · | · | · | ● | ● | ● | – |
| Sworkit | Play | 1 | · | ● | · | · | · | · | · | · | · | · | ● | ● | – |

## 4. Deep profiles (A list)

### 4.1 Leap Fitness Group (Leap Health on the App Store) — with Simple Design Ltd. and EZ Health as look-alike portfolios

**Identity and ownership.** Google Play account "Leap Fitness Group", developer country Hong Kong [SR]. App Store account "Leap Health", seller
Leap Health Fitness Limited [SR]. The company site is headed "Leap Apps", footer "© 2023 Leap Apps Group", and calls itself "a fitness and health mobile apps
development company" [CS, [leap.app](https://leap.app/)]. Owner, founders, headcount and funding: not found. An AppMagic chart published by Statista is titled for
"Simple Design (previously Leap Fitness Group)" [3P, search snippet of
[Statista](https://www.statista.com/statistics/1268215/top-grossing-leap-fitness-group-apps-worldwide/); the page itself returned HTTP 403]. Store evidence points
the same way: the two Play accounts share the package prefix `com.popularapp` (Leap's "30 Day Fitness Challenge", Simple Design's "Period Calendar" and
"7 Minute Workout") and several Leap Health App Store listings give `abishkking.com` as their website [SR]; that Leap, Simple Design, ABISHKKING and Simple Health
are one group is an inference, not a confirmed fact. EZ Health (Hong Kong, site ezhealth.app) uses the same title formulas; no link to Leap was found.

**Correction to the brief.** "Pro Gym Workout – AI Trainer" (`com.workout.workout`, 11.8M installs) is published by FitCraft Technologies, India, not by Leap [SR,
[listing](https://play.google.com/store/apps/details?id=com.workout.workout)]. Leap's gym app is "Gym Workout Tracker: Gym Log".

**Store portfolio (developer pages, US storefront, 11 Dec 2026)**

- Google Play account **Leap Fitness Group** (Hong Kong): 46 apps, 39 in Health & Fitness; 2.18B max installs in total (1.83B in Health & Fitness); 23.4M ratings; 10 apps at 100M+, 28 at 10M+, 42 at 1M+; 43 contain ads, 34 offer IAP; 31 updated in the last 90 days; 1 released in 2025–26. [SR]
- Google Play account **Simple Design Ltd.** (Hong Kong): 38 apps, 15 in Health & Fitness; 1.63B max installs in total (605.2M in Health & Fitness); 17.5M ratings; 5 apps at 100M+, 24 at 10M+, 34 at 1M+; 35 contain ads, 25 offer IAP; 24 updated in the last 90 days; 0 released in 2025–26. [SR]
- Google Play account **EZ Health** (Hong Kong): 13 apps, 13 in Health & Fitness; 98.2M max installs in total (98.2M in Health & Fitness); 1.0M ratings; 0 apps at 100M+, 3 at 10M+, 6 at 1M+; 10 contain ads, 12 offer IAP; 9 updated in the last 90 days; 3 released in 2025–26. [SR]
- App Store account **Leap Health (id 1687598595)**: 27 apps, 26 in Health & Fitness; 332K US ratings in total (332K in Health & Fitness); 1 apps with 100K+ US ratings, 7 with 10K+; 11 updated in the last 90 days; 0 released in 2025–26; median 17 listing languages. [SR]
- App Store account **ABISHKKING LIMITED. (id 896501517)**: 5 apps, 4 in Health & Fitness; 212K US ratings in total (211K in Health & Fitness); 1 apps with 100K+ US ratings, 2 with 10K+; 3 updated in the last 90 days; 0 released in 2025–26; median 18 listing languages. [SR]
- App Store account **Simple Health (id 1687443479)**: 11 apps, 5 in Health & Fitness; 15K US ratings in total (11K in Health & Fitness); 0 apps with 100K+ US ratings, 0 with 10K+; 2 updated in the last 90 days; 1 released in 2025–26; median 15 listing languages. [SR]

| Play app | Account | Genre | Max installs | Ratings | Score | 1★ | Ads | IAP range (USD) | Released | Updated |
|---|---|---|---|---|---|---|---|---|---|---|
| Video Downloader - Downloader | Simple Design Ltd. | Video Players &  | 334.5M | 600K | 4.68 | 4.9% | yes | $2.99 | 2018 | 2026-11-06 |
| Home Workout - No Equipment | Leap Fitness Group | Health & Fitness | 304.9M | 4.1M | 4.86 | 1.9% | yes | $2.99 - $69.99 | 2017 | 2026-12-03 |
| Period Calendar Period Tracker | Simple Design Ltd. | Health & Fitness | 227.6M | 4.9M | 4.88 | 1.1% | yes | $0.99 - $59.99 | 2012 | 2026-12-03 |
| Six Pack in 30 Days | Leap Fitness Group | Health & Fitness | 213.3M | 2.9M | 4.92 | 0.8% | yes | $4.99 - $79.99 | 2018 | 2026-11-26 |
| Downloader - Video Downloader | Leap Fitness Group | Video Players &  | 160.9M | 579K | 4.66 | 5.3% | yes | $3.99 | 2019 | 2026-12-11 |
| HD Video Downloader App - 2022 | Leap Fitness Group | Video Players &  | 143.8M | 358K | 4.65 | 5.3% | yes | $3.99 | 2019 | 2026-12-09 |
| Lose Weight - Weight Loss App | Simple Design Ltd. | Health & Fitness | 136.7M | 1.3M | 4.89 | 1.1% | yes | $0.58 - $47.99 | 2017 | 2026-11-18 |
| Lose Weight App for Women | Leap Fitness Group | Health & Fitness | 134.2M | 1.2M | 4.86 | 1.9% | yes | $4.99 - $69.99 | 2019 | 2026-11-09 |
| Lose Weight App for Men | Leap Fitness Group | Health & Fitness | 133.4M | 2.8M | 4.93 | 0.7% | yes | $4.99 - $79.99 | 2019 | 2026-12-07 |
| Step Counter - Pedometer | Leap Fitness Group | Health & Fitness | 119.9M | 1.7M | 4.83 | 2.6% | yes | $1.99 - $119.99 | 2017 | 2026-12-02 |
| QR Scanner: Barcode Scanner | Simple Design Ltd. | Productivity | 109.2M | 534K | 4.6 | 6.5% | yes | $2.99 | 2019 | 2026-12-07 |
| Lose Belly Fat  - Abs Workout | Leap Fitness Group | Health & Fitness | 108.8M | 518K | 4.76 | 3.0% | yes | $2.99 | 2018 | 2026-10-22 |
| Image to PDF - PDF Maker | Simple Design Ltd. | Productivity | 102.1M | 2.5M | 4.86 | 1.7% | yes | $1.99 | 2020 | 2026-10-29 |
| Workout for Women: Fitness App | Leap Fitness Group | Health & Fitness | 100.7M | 844K | 4.85 | 1.9% | yes | $2.99 - $69.99 | 2018 | 2026-11-24 |
| Height Increase Workout | Leap Fitness Group | Health & Fitness | 100.7M | 788K | 4.92 | 0.7% | yes | $4.99 | 2019 | 2026-12-09 |
| PDF Reader - PDF Editor | Simple Design Ltd. | Productivity | 94.8M | 792K | 4.59 | 7.5% | yes | $9.99 - $49.99 | 2021 | 2026-10-13 |

(81 more apps in `massmarket_portfolio_google_play.csv`.)

| App Store app | Account | Genre | US ratings | US rating | Released | Last update | Languages | US H&F free / grossing rank | Gym keywords in US top 10 |
|---|---|---|---|---|---|---|---|---|---|
| Period Tracker Period Calendar | ABISHKKING LIMITED. | Health & Fitness | 176K | 4.92 | 2014-09 | 2026-10-26 | 49 | 43 / – | 0 |
| Home Workout - No Equipments | Leap Health | Health & Fitness | 132K | 4.88 | 2017-11 | 2026-12-11 | 21 | 71 / – | 13 |
| Six Pack in 30 Days: Core, Abs | Leap Health | Health & Fitness | 39K | 4.84 | 2018-01 | 2026-11-20 | 17 | – / – | 2 |
| Workout for Women: Fit at Home | Leap Health | Health & Fitness | 31K | 4.84 | 2018-03 | 2026-12-11 | 17 | – / – | 2 |
| Intermittent Fasting Tracker - | Leap Health | Health & Fitness | 29K | 4.91 | 2020-03 | 2026-11-19 | 18 | – / – | 0 |
| 30 Day Fitness at Home | Leap Health | Health & Fitness | 29K | 4.91 | 2016-11 | 2026-11-14 | 31 | – / – | 0 |
| Lose Weight at Home in 30 Days | ABISHKKING LIMITED. | Health & Fitness | 22K | 4.83 | 2017-08 | 2026-10-30 | 19 | – / – | 0 |
| Lose Belly Fat at Home | Leap Health | Health & Fitness | 14K | 4.9 | 2018-07 | 2025-09-17 | 16 | – / – | 0 |
| Pedometer & Step Counter | Leap Health | Health & Fitness | 13K | 4.93 | 2017-12 | 2026-01-27 | 23 | – / – | – |
| Home Workout for Men | ABISHKKING LIMITED. | Health & Fitness | 9.4K | 4.85 | 2018-01 | 2026-05-20 | 16 | – / – | 0 |
| Sleep Tracker: Recorder, Sound | Leap Health | Health & Fitness | 8.1K | 4.74 | 2021-09 | 2026-12-10 | 17 | – / – | 0 |
| Female Fitness - Fit at Home | Simple Health | Health & Fitness | 6.8K | 4.83 | 2017-10 | 2025-09-09 | 18 | – / – | 0 |

(31 more apps in `massmarket_portfolio_app_store.csv`.)

**Flagships**

| Flagship | iOS US ratings / rating | iOS 1★ | Play installs / ratings / score | Play 1★ | Play ads | iOS releases, 365 d | iOS languages | iOS US H&F free / grossing | Play US H&F free / grossing | iOS gym kw top 10 (strict) | Play gym kw top 10 (strict) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Home Workout - No Equipment | 132K / 4.88 | 1.6% | 304.9M / 4.1M / 4.86 | 1.9% | yes | 16 | 22 | 71 / – | 57 / 69 | 13 (8) | 24 (13) |
| Gym Workout Tracker: Gym Log (App Store: Gym Workout | 1.4K / 4.86 | 1.9% | 14.1M / 237K / 4.82 | 2.1% | yes | 1 | 16 | – / – | – / – | 4 (4) | 17 (14) |
| Six Pack in 30 Days | 39K / 4.84 | 1.6% | 213.3M / 2.9M / 4.92 | 0.8% | yes | 15 | 17 | – / – | 194 / – | 2 (0) | 2 (0) |
| Lose Weight App for Women | 2.4K / 4.8 | 2.6% | 134.2M / 1.2M / 4.86 | 1.9% | yes | 1 | 17 | – / – | 197 / – | 0 (0) | 3 (0) |
| Lose Weight App for Men | 3.0K / 4.71 | 4.7% | 133.4M / 2.8M / 4.93 | 0.7% | yes | 1 | 17 | – / – | – / – | 0 (0) | 2 (0) |
| Dumbbell Workout at Home | – / – | – | 14.6M / 193K / 4.85 | 1.8% | yes | – | – | – / – | – / – | – (–) | 6 (5) |
| Lose Belly Fat - Abs Workout | – / – | – | 108.8M / 518K / 4.76 | 3.0% | yes | – | – | – / – | – / – | – (–) | 2 (0) |
| Workout for Women: Fitness App | – / – | – | 100.7M / 844K / 4.85 | 1.9% | yes | – | – | – / – | – / 200 | – (–) | 0 (0) |
| Height Increase Workout | – / – | – | 100.7M / 788K / 4.92 | 0.7% | yes | – | – | – / – | – / – | – (–) | 0 (0) |
| Arm Workout - Biceps Exercise | – / – | – | 73.6M / 513K / 4.93 | 0.8% | yes | – | – | – / – | – / – | – (–) | 0 (0) |
| 30 Day Fitness Challenge | – / – | – | 49.2M / 550K / 4.79 | 2.6% | yes | – | – | – / – | – / – | – (–) | 0 (0) |
| Workout for Women at home | – / – | – | 18.7M / 227K / 4.93 | 0.4% | yes | – | – | – / – | – / – | – (–) | 0 (0) |
| Fitness Coach: Weight Loss | – / – | – | 16.5M / 312K / 4.92 | 0.6% | yes | – | – | – / – | – / – | – (–) | 1 (0) |

- Home Workout - No Equipment — App Store in-app purchases shown (US, 11 Dec 2026): Premium Yearly $39.99 | One year $49.99 | Premium Monthly no free trial $9.99 | Premium Annual $23.99 | Premium Yearly $69.99 | Annual subscription $29.99 | Monthly subscription $14.99 | Yearly membership $59.99 | Premium Monthly $9.99 | Annual Premium $27.99. [SR]
- Gym Workout Tracker: Gym Log (App Store: Gym Workout Planner & Gym Log) — App Store in-app purchases shown (US, 11 Dec 2026): Premium Yearly $29.99. [SR]
- Six Pack in 30 Days — App Store in-app purchases shown (US, 11 Dec 2026): Premium Yearly $29.99 | Premium Yearly $59.99 | Premium Yearly $29.99 | Premium Yearly $39.99 | Premium Monthly $9.99 | Premium Monthly $19.99 | Premium Yearly $23.99 | Remove ads $5.99 | Premium Yearly $19.99 | Premium Yearly $59.99. [SR]
- Lose Weight App for Women — App Store in-app purchases shown (US, 11 Dec 2026): Premium Yearly $39.99 | Premium Yearly $39.99 | Roczna subskrypcja $23.99 | Premium Monthly $14.99 | Premium Monthly $9.99 | Premium Quarterly $24.99 |  Premium Yearly $39.99. [SR]
- Lose Weight App for Men — App Store in-app purchases shown (US, 11 Dec 2026): Premium Yearly $39.99 | Premium Yearly $49.99 | Premium Yearly $29.99 | Premium Monthly $9.99 | Premium Monthly $19.99 | Premium Quarterly $29.99 | Premium Yearly $49.99 | Remove Ads $5.99. [SR]

**Monetisation.** Android: free with ads plus optional premium — 43 of 46 Play apps contain ads and 34 offer in-app purchases; Home Workout's range is
$2.99–$69.99 [SR]. iOS: subscription with a free tier; Home Workout monthly $9.99 or $14.99 (one product named "Premium Monthly no free trial") and seven
annual price points from $23.99 to $69.99; Six Pack and Lose Weight also sell "Remove ads" at $5.99 [SR]. A 7-day trial on the annual plan is reported by a
competitor's comparison [3P: Hevy, in note 04]. Web funnel: none found; leap.app only links to Google Play [CS].

**Acquisition.** Store search and cross-promotion. Home Workout is in the US top 10 for 24 of 41 gym keywords on Google Play and 13 on the App Store; it is
rank 1 for "workout" and "workout app" on both stores [SR]. Paid acquisition: not found.

**Localisation and cadence.** Home Workout lists 22 languages on the App Store and shipped 16 versions in the last 365 days (median gap 17.5 days); the iOS
gym planner shipped one (last update 6 Aug 2026); 31 of 46 Play apps were updated in the last 90 days [SR].

**Charts (Health & Fitness, 11 Dec 2026).** Home Workout: Google Play US free #57 and grossing #69, India free #22, Brazil grossing #30; App Store US free #71,
Germany grossing #59. No other Leap app is in a US top 100 [SR, `gp_charts.csv`, `ios_charts.csv`].

**Gym offer.** "Gym Workout Tracker: Gym Log" (Play, 14.1M installs, 237K ratings, 4.82, ads, released Dec 2021) is a real tracker by its description:
1RM-based routines, per-set weight and rep logging "in succession or ... in one click", statistics and charts, "500+ exercises", and "no number limits" on custom
routines and exercises [SR, [listing](https://play.google.com/store/apps/details?id=gymworkout.gym.gymlog.gymtrainer)]. It ranks 1 on Google Play US for
"gym workout", "gym", "gym workout planner" and "gym for beginners" and 3 for "gym tracker", "gym log", "workout log" and "training log" — 17 of 41 gym keywords
in the top 10 [SR]. Its App Store twin ("Gym Workout Planner & Gym Log", $29.99 a year) has 1,433 US ratings yet ranks 1 for "gym workout" [SR]. "Dumbbell Workout
at Home" (14.6M installs) holds six strength keywords on Google Play [SR].

**Revenue.** Company-stated: not found. Estimates: Home Workout about $100K a month on the App Store with 100K+ downloads [3P: Adapty library, Dec 2026, in note 03];
27.0M downloads worldwide in 2025, −16.7% [3P: AppTweak, in note 03].

**Reputation.** Play scores 4.82–4.93 with one-star shares of 0.7–2.1% on the six lead apps (Home Workout, the gym tracker, Six Pack, the two Lose Weight
apps, Dumbbell Workout) [SR]. No regulator, court or platform action found.

**Simple Design Ltd. and EZ Health.** Simple Design: 38 Play apps, 1.63B installs, of which 605M in Health & Fitness (Period Calendar 228M, Lose Weight 137M,
Pedometer 65M, Buttocks Workout 63M, 7 Minute Workout 26M); the largest app is a video downloader (335M) [SR]. EZ Health: 13 apps released 2023–26, 98M installs;
Weight Loss for Women 51.5M (US free #90, grossing #79), Pilates Workout at Home 25.8M (US grossing #47, Germany grossing #8), Home Workout App 10.6M [SR].

### 4.2 Welltech (Muscle Booster, FitCoach, Yoga-Go, WalkFit)

**Identity and ownership.** WELLTECH APPS LIMITED on both stores, developer country Cyprus [SR]. Offices in Limassol, Kyiv, Warsaw and Barcelona
[3P: [DOU](https://jobs.dou.ua/companies/welltech/)]. Private; no outside funding found [note 05]. The site states "3+" products, "27M" subscriptions, "10+" years
and "500+ wellmakers" [CS, [welltech.com](https://welltech.com/)]; DOU lists 200–800 specialists and reported about 80 redundancies on 7 Mar 2025 [3P / REP].
A link to the Genesis group is not confirmed by any source read.

**Store portfolio (developer pages, US storefront, 11 Dec 2026)**

- Google Play account **WELLTECH APPS LIMITED** (Cyprus): 10 apps, 9 in Health & Fitness; 141.3M max installs in total (141.3M in Health & Fitness); 763K ratings; 0 apps at 100M+, 4 at 10M+, 5 at 1M+; 0 contain ads, 10 offer IAP; 10 updated in the last 90 days; 4 released in 2025–26. [SR]
- App Store account **WELLTECH APPS LIMITED (id 1450265454)**: 10 apps, 9 in Health & Fitness; 574K US ratings in total (574K in Health & Fitness); 2 apps with 100K+ US ratings, 6 with 10K+; 10 updated in the last 90 days; 4 released in 2025–26; median 10.0 listing languages. [SR]

| Play app | Account | Genre | Max installs | Ratings | Score | 1★ | Ads | IAP range (USD) | Released | Updated |
|---|---|---|---|---|---|---|---|---|---|---|
| Muscle Booster Workout Planner | WELLTECH APPS LIMITED | Health & Fitness | 52.7M | 259K | 4.37 | 8.9% | no | $2.99 - $129.99 | 2019 | 2026-12-09 |
| Home Fitness Coach: FitCoach | WELLTECH APPS LIMITED | Health & Fitness | 36.9M | 151K | 4.26 | 12.3% | no | $0.99 - $134.99 | 2019 | 2026-11-22 |
| Yoga Go Fitness & Yoga Workout | WELLTECH APPS LIMITED | Health & Fitness | 28.8M | 149K | 4.62 | 4.5% | no | $0.99 - $139.99 | 2019 | 2026-11-17 |
| WalkFit: Steps & Walking App | WELLTECH APPS LIMITED | Health & Fitness | 15.4M | 115K | 4.65 | 3.6% | no | $1.99 - $129.99 | 2020 | 2026-12-08 |
| Intermittent Fasting: FastEasy | WELLTECH APPS LIMITED | Health & Fitness | 6.6M | 56K | 4.51 | 5.9% | no | $2.08 - $40.99 | 2021 | 2026-11-10 |
| Omo: Healthy Weight Loss App | WELLTECH APPS LIMITED | Health & Fitness | 934K | 31K | 4.15 | 7.5% | no | $0.99 - $49.99 | 2020 | 2026-11-16 |
| YogaGo Flow | WELLTECH APPS LIMITED | Health & Fitness | 22K | 813 | 4.63 | 7.4% | no | $14.99 - $89.99 | 2026 | 2026-12-07 |
| Walkfit Daily | WELLTECH APPS LIMITED | Health & Fitness | 18K | 745 | 4.74 | 1.6% | no | $14.99 - $79.99 | 2026 | 2026-12-07 |
| Muscle Booster Coach | WELLTECH APPS LIMITED | Health & Fitness | 6.2K | 199 | 4.7 | 0.0% | no | $14.99 - $79.99 | 2026 | 2026-12-07 |
| Mindhook: Daily Microlearning | WELLTECH APPS LIMITED | Education | 33 | – | – | – | no | $19.99 - $74.99 | 2026 | 2026-12-07 |

| App Store app | Account | Genre | US ratings | US rating | Released | Last update | Languages | US H&F free / grossing rank | Gym keywords in US top 10 |
|---|---|---|---|---|---|---|---|---|---|
| WalkFit: Steps counter | WELLTECH APPS LIMITE | Health & Fitness | 166K | 4.73 | 2019-05 | 2026-12-09 | 26 | – / – | 0 |
| Muscle Booster Workout Tracker | WELLTECH APPS LIMITE | Health & Fitness | 141K | 4.54 | 2018-12 | 2026-11-23 | 11 | – / 74 | 1 |
| Yoga-Go: Tai Chi & Pilates | WELLTECH APPS LIMITE | Health & Fitness | 90K | 4.59 | 2018-04 | 2026-11-19 | 10 | – / – | 0 |
| FastEasy: Intermittent Fasting | WELLTECH APPS LIMITE | Health & Fitness | 79K | 4.65 | 2021-03 | 2026-11-09 | 8 | – / – | 0 |
| Home Fitness Coach: FitCoach | WELLTECH APPS LIMITE | Health & Fitness | 65K | 4.69 | 2018-10 | 2026-12-01 | 11 | – / – | 1 |
| Omo: Healthy Weight Loss App | WELLTECH APPS LIMITE | Health & Fitness | 33K | 4.48 | 2020-06 | 2026-12-02 | 11 | – / – | 0 |
| Walkfit Daily | WELLTECH APPS LIMITE | Health & Fitness | 505 | 4.74 | 2026-08 | 2026-12-09 | 10 | – / – | – |
| Muscle Booster Coach | WELLTECH APPS LIMITE | Health & Fitness | 374 | 4.7 | 2026-06 | 2026-12-09 | 10 | – / – | 0 |
| YogaGo Flow | WELLTECH APPS LIMITE | Health & Fitness | 251 | 4.64 | 2026-07 | 2026-12-09 | 10 | – / – | – |
| Mindhook | WELLTECH APPS LIMITE | Education | 0 | 0 | 2026-11 | 2026-12-09 | 10 | – / – | – |

**Flagships**

| Flagship | iOS US ratings / rating | iOS 1★ | Play installs / ratings / score | Play 1★ | Play ads | iOS releases, 365 d | iOS languages | iOS US H&F free / grossing | Play US H&F free / grossing | iOS gym kw top 10 (strict) | Play gym kw top 10 (strict) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Muscle Booster | 141K / 4.54 | 5.9% | 52.7M / 259K / 4.37 | 8.9% | no | 25+ | 11 | – / 74 | – / 43 | 1 (1) | 7 (6) |
| FitCoach | 65K / 4.69 | 3.8% | 36.9M / 151K / 4.26 | 12.3% | no | 4 | 11 | – / – | – / – | 1 (0) | 1 (0) |
| Yoga-Go | 90K / 4.59 | 5.0% | 28.8M / 149K / 4.62 | 4.5% | no | 25+ | 10 | – / – | – / 70 | 0 (0) | 0 (0) |

- Muscle Booster — App Store in-app purchases shown (US, 11 Dec 2026): 1 Month Subscription $19.99 | Muscle Booster Premium $59.99 | 3 Month Subscription $29.99 | Muscle Booster Workout Premium $19.99 | 3 Month Subscription $29.99 | 1 Year Premium $59.99 | Premium Bundle $29.99 | 1 Month Subscription $24.99 | 3 Months Subscription $39.99 | 1 Month Premium $14.99. [SR]
- FitCoach — App Store in-app purchases shown (US, 11 Dec 2026): Daily fitness: FitCoach $19.99 | 1 Year Premium $59.99 | 3 Month Daily Fitness $39.99 | 1 Week Subscription $14.99 | 1 Week Premium $9.99 | Premium Subscription $29.99 | 6 Month Subscription $42.99 | FitCoach Premium $19.99 | 1 Week Subscription $9.99 | Lifetime access $29.99. [SR]
- Yoga-Go — App Store in-app purchases shown (US, 11 Dec 2026): 1 Month subscription $14.99 | Premium Subscription $34.99 | 12 months subscription $52.99 | Premium Subscription $19.99 | 12 months subscription $59.99 | 1 Month Subscription $24.99 | 1 Month Subscription $14.99 | Forever subscription $149.99 | 12 Month Subscription $69.99 | 3 Month Subscription $44.99. [SR]

**Monetisation.** Hard paywall: "Download the app at no initial cost. Further use requires a subscription. A trial may be offered as indicated in the app"
[SR, App Store description]. No ads on any of the ten Play apps; Play in-app ranges reach $129.99–$139.99 [SR]. Web prices: not found (shown after the quiz).
The home page carried a pop-up for a "personal workout plan for 73% off" with a countdown on 11 Dec 2026 [CS].

**Acquisition and funnel.** Paid social and display into web quizzes: muscle-booster.io 4.6M visits in November 2026, 46.98% from paid social, 41.8% US
[3P: Similarweb, in note 10]; yoga-go.io 706K visits, display 34.17% leading, 78.86% US [3P: [Similarweb](https://www.similarweb.com/website/yoga-go.io/)].
`plan.muscle-booster.io` is a client-side quiz app that loads Meta Pixel, PayPal, a timer and a consent manager and is marked noindex [O]. Quiz length: not found.

**Localisation and cadence.** Muscle Booster: 11 listing languages; 25 versions between 26 Jan and 23 Nov 2026 (median gap 11.5 days), all with generic bug-fix notes; in-app event "Protect Your Progress" live 1–20 Dec 2026 [SR]. FitCoach shipped four versions in 365 days [SR].

**Charts.** Google Play US grossing: Muscle Booster #43, WalkFit #53, Yoga-Go #70. App Store US grossing: Muscle Booster #74 [SR].

**Gym offer.** Muscle Booster generates plans "for home or in the gym" from goals, target areas and equipment ("free weights, machines, resistance bands, or
bodyweight"), with a guided player, rest timer, Apple Watch support and "1,000+ workouts" [SR, [Play listing](https://play.google.com/store/apps/details?id=musclebooster.workout.home.gym.abs.loseweight)].
The description does not mention a free logging mode, custom exercises, charts of lifts or export. Keywords: rank 1 for "muscle building" on the App Store;
seven gym keywords in the Google Play top 10 ("workout plan" #3, "muscle building" #3, "hypertrophy" #5, "bodybuilding" #6) [SR].

**Revenue.** "27M subscriptions" (cumulative or active not stated) [CS]. App Store estimates: Muscle Booster about $100K a month, WalkFit $100K, FitCoach $50K
[3P: Adapty library, Oct–Dec 2026]; web billing is not in those figures.

**Reputation and legal status.** Store ratings: Muscle Booster 4.54 on the App Store (5.9% one-star) and 4.37 on Google Play (8.9%); FitCoach 4.26 on Google Play
(12.3% one-star) [SR]. Trustpilot, muscle-booster.io: 4.3 from 8,897 reviews (4,263 in the last 12 months), 13% one-star, replies to 99% of negative reviews;
recent one-star reviews allege a low introductory charge followed by a higher renewal and refused refunds (9–10 Dec 2026)
[3P: [Trustpilot](https://www.trustpilot.com/review/muscle-booster.io)]. The unclaimed welltech.com profile has 7 reviews, all one-star
[3P: [Trustpilot](https://www.trustpilot.com/review/welltech.com)]. Regulator or court action: none found (UK ASA search returned no case; one class-action
search returned none).

### 4.3 BetterMe

**Identity and ownership.** BetterMe Limited on both stores, developer country Cyprus [SR]. Founded in Kyiv in 2017 by Victoria Repa; headquarters Paphos,
Cyprus; 800 employees [3P: [Wikipedia](https://en.wikipedia.org/wiki/BetterMe), citing WomenTech 2025]; about 989 [3P: Revelio Labs, Mar 2026, in note 05].
Genesis invested $5 million at the start, BetterMe separated operationally in 2019 and has taken no outside investment since; the beneficial owner was reported
as BetterMe Business Holdings Corp (British Virgin Islands); Horizon Capital and Genesis sat on the board [REP:
[Forbes Ukraine, 20 Dec 2022](https://forbes.ua/innovations/independentme-viktoriya-repa-pid-krilom-genesis-pobuduvala-odin-z-nayvidomishikh-startapiv-ukraini-chi-zmozhe-vona-dotyagnuti-yogo-do-statusu-edinoroga-20122022-10571),
partly citing BetterMe's press office]. BetterMe is not named in the FTC's June 2026 complaint against Genesis Tech-linked companies.

**Store portfolio (developer pages, US storefront, 11 Dec 2026)**

- Google Play account **BetterMe Limited** (Cyprus): 4 apps, 2 in Health & Fitness; 51.8M max installs in total (51.8M in Health & Fitness); 734K ratings; 0 apps at 100M+, 1 at 10M+, 2 at 1M+; 0 contain ads, 3 offer IAP; 4 updated in the last 90 days; 2 released in 2025–26. [SR]
- App Store account **BetterMe Limited (id 1438422149)**: 4 apps, 2 in Health & Fitness; 732K US ratings in total (732K in Health & Fitness); 1 apps with 100K+ US ratings, 2 with 10K+; 4 updated in the last 90 days; 2 released in 2025–26; median 10.0 listing languages. [SR]

| Play app | Account | Genre | Max installs | Ratings | Score | 1★ | Ads | IAP range (USD) | Released | Updated |
|---|---|---|---|---|---|---|---|---|---|---|
| BetterMe Well-Being Coach | BetterMe Limited | Health & Fitness | 46.0M | 667K | 4.48 | 6.7% | no | $0.99 - $179.99 | 2017 | 2026-12-02 |
| BetterMe: Mental Health | BetterMe Limited | Health & Fitness | 5.8M | 67K | 4.45 | 5.2% | no | $2.99 - $144.99 | 2018 | 2026-10-07 |
| BetterMe Style | BetterMe Limited | Lifestyle | 3.9K | 65 | 4.76 | 0.0% | no | $29.99 - $59.99 | 2026 | 2026-12-07 |
| BetterMe Store | BetterMe Limited | Shopping | 1.2K | – | – | – | no | none | 2026 | 2026-11-13 |

| App Store app | Account | Genre | US ratings | US rating | Released | Last update | Languages | US H&F free / grossing rank | Gym keywords in US top 10 |
|---|---|---|---|---|---|---|---|---|---|
| BetterMe Well-Being Coach | BetterMe Limited | Health & Fitness | 716K | 4.67 | 2017-08 | 2026-12-04 | 35 | 65 / 29 | 0 |
| BetterMe: Mental Health | BetterMe Limited | Health & Fitness | 16K | 4.71 | 2018-03 | 2026-10-15 | 15 | – / – | – |
| BetterMe Style | BetterMe Limited | Lifestyle | 119 | 4.5 | 2026-05 | 2026-12-08 | 5 | – / – | – |
| BetterMe Store | BetterMe Limited | Shopping | 1 | 5 | 2026-06 | 2026-11-16 | 1 | – / – | – |

**Flagships**

| Flagship | iOS US ratings / rating | iOS 1★ | Play installs / ratings / score | Play 1★ | Play ads | iOS releases, 365 d | iOS languages | iOS US H&F free / grossing | Play US H&F free / grossing | iOS gym kw top 10 (strict) | Play gym kw top 10 (strict) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| BetterMe Well-Being Coach | 716K / 4.67 | 2.5% | 46.0M / 667K / 4.48 | 6.7% | no | 25+ | 35 | 65 / 29 | 135 / 23 | 0 (0) | 0 (0) |

- BetterMe Well-Being Coach — App Store in-app purchases shown (US, 11 Dec 2026): BetterMe 1 Month Subscription $19.99 | BetterMe Weight Loss (Weekly) $9.99 | 1-Month Workouts Plan $14.99 | BetterMe $41.99 | BetterMe Monthly Subscription $9.99 | BetterMe Annual Subscription $19.99 | BetterMe Monthly Subscription $6.99 | Fat Loss Program. 3 days trial $9.99 | BetterMe 1 Month Subscription $9.99 | BetterMe Annual Subscription $29.99. [SR]

**Monetisation.** Subscription with paid trials and weekly plans; no ads [SR]. Web periods: weekly, 4-week, 12-week and yearly [CS, terms in note 04]. Beyond the
app: an online store (activewear, home gym gear, Pilates kits), a fitness band and scales, and BetterMe Business for employers [CS,
[betterme.world](https://betterme.world/)].

**Acquisition and funnel.** Meta-led paid social into goal-specific web quizzes. The home page offers separate flows for Calisthenics, Home Pilates, Gym ("Build
muscle strength and endurance"), Chair Yoga and General Well-being on `quiz.betterme.world` [CS]. 12 core funnel topics, each run as 10–50+ flows; 500–1,000
creatives per flow per month; about 58% of creatives in English [3P: [FunnelFox, 25 Apr 2025](https://blog.funnelfox.com/betterme-web2app-ads-analysis/)]; 687K
creatives a year [3P: FunnelFox, May 2026]; betterme.world 3.8M visits in November 2026, 35.56% paid social [3P: Similarweb, in note 10]. DOU listed nine
vacancies on 11 Dec 2026, among them Google Ads Demand Gen, Creator Content, AI Creator and AI Content Producer roles [3P:
[DOU](https://jobs.dou.ua/companies/betterme/)].

**Localisation and cadence.** 35 listing languages; 25 versions between 19 Jun and 4 Dec 2026 (median gap 7 days) [SR].

**Charts.** App Store US free #65 and grossing #29 (Australia grossing #27, Germany #26); Google Play US free #135 and grossing #23 [SR].

**Gym offer.** A programme library ("Pilates, calisthenics, yoga" in the subtitle; "4,000+ workouts" [CS, description]); the listing does not claim set and weight
logging. BetterMe holds no top-10 position on the 41 gym keywords in either store [SR]; its gym reach is the paid "Gym" funnel, not search.

**Revenue.** Revenue above $100 million in 2021 [CS: founder, via Forbes Ukraine]; $80 million a year [3P: Sifted, Sep 2022, via Forbes Ukraine]; 720,000 paid
subscribers, 110M+ downloads and 5M+ monthly active users in December 2022 [CS via Forbes Ukraine]. App Store only: about $1M a month and 100K downloads in
October 2026 [3P: [Adapty library](https://adapty.io/paywall-library/betterme/)]. No later company figure found.

**Reputation and legal status.** App Store 4.67 from 715,525 US ratings (2.5% one-star); Google Play 4.48 from 667K (6.7% one-star) [SR]. Trustpilot 4.5 from
119,214 reviews, 9% one-star [3P, in note 05]. UK Advertising Standards Authority, ruling of 19 June 2024 against BetterMe Ltd: complaint **upheld** — a paid
TikTok ad for the 28-day Calisthenic Challenge ("I look like this and I didn't even go to the gym", small "*Actor portrayal" text) was misleading and exaggerated
the programme; "The ad must not appear again in the form complained of" [[ASA ruling](https://www.asa.org.uk/rulings/betterme-ltd-a24-1238625-betterme-ltd.html)];
one further case was informally resolved on 20 Dec 2023. No class action found in one search; BetterMe's terms contain mandatory arbitration and a class-action
waiver [CS].

### 4.4 AMO / AmoApps (MadMuscles, Harna, Unimeal)

**Identity and ownership.** Google Play account "AMO Apps", developer country Cyprus [SR]; website footers name "AmoApps Limited, Nicosia, Cyprus" [CS,
[madmuscles.com](https://madmuscles.com/), [harnafit.com](https://harnafit.com/)]. According to the FTC's complaint, AmoMedia Ltd (doing business as AMO) is the
sole shareholder of Amoapps Ltd, which owns AmoApp Inc. (Delaware), and Genesis Tech lists AMO in its active portfolio [FTC complaint]. DOU: 200–800 specialists,
offices in Kyiv and Larnaca; a headline of 27 Jun 2023 describes AMO as part of the Genesis holding and reports 30+ redundancies [3P / REP:
[DOU](https://jobs.dou.ua/companies/amo/)].

**App Store status.** The MadMuscles listing linked from madmuscles.com (id 1526814298) returned HTTP 404 and an empty lookup in 14 storefronts on 11 Dec 2026
(US, UA, PL, FR, ES, BR, MX, IT, NL, SE checked here; AU, CA, DE, GB by the parallel review job); a second id seen in search results ("MadMuscles: Mind&Body",
6761130645) was also unavailable. A third-party library marks the app "Removed from App Store" (page updated 6 Dec 2026, data last checked 24 Oct 2026) and shows
4.4 from 134,206 ratings [3P: [Adapty library](https://adapty.io/paywall-library/madmuscles/)]. Date and reason of the removal: not found; no source links it to the
FTC case.

**Store portfolio (developer pages, US storefront, 11 Dec 2026)**

- Google Play account **AMO Apps** (Cyprus): 3 apps, 3 in Health & Fitness; 6.8M max installs in total (6.8M in Health & Fitness); 179K ratings; 0 apps at 100M+, 0 at 10M+, 2 at 1M+; 0 contain ads, 3 offer IAP; 2 updated in the last 90 days; 0 released in 2025–26. [SR]

| Play app | Account | Genre | Max installs | Ratings | Score | 1★ | Ads | IAP range (USD) | Released | Updated |
|---|---|---|---|---|---|---|---|---|---|---|
| MadMuscles: Workouts & Diet | AMO Apps | Health & Fitness | 4.9M | 121K | 4.4 | 7.5% | no | $4.49 - $159.99 | 2020 | 2026-11-24 |
| Unimeal: Fasting and Diet | AMO Apps | Health & Fitness | 1.3M | 29K | 4.43 | 6.2% | no | $1.99 - $129.99 | 2020 | 2026-09-11 |
| HARNA: Workout & Fitness | AMO Apps | Health & Fitness | 615K | 30K | 4.54 | 5.7% | no | $4.99 - $99.99 | 2023 | 2026-10-27 |

**Flagships**

| Flagship | iOS US ratings / rating | iOS 1★ | Play installs / ratings / score | Play 1★ | Play ads | iOS releases, 365 d | iOS languages | iOS US H&F free / grossing | Play US H&F free / grossing | iOS gym kw top 10 (strict) | Play gym kw top 10 (strict) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| MadMuscles | 134,206 at last third-party  / 4.4  | – | 4.9M / 121K / 4.4 | 7.5% | no | – | – | – / – | – / 105 | 0 (0) | 0 (0) |

**Monetisation.** Web-billed subscriptions with introductory offers and upsells (flow in section 2.2). In-app purchases when the iOS app was listed: 1 month
$15.99–$19.99, 3 months $39.99, 6 months $59.99, 1 year $59.99, meal plan $9.99, workout and meal plan $29.99 [3P: Adapty library]. Google Play in-app range
$4.49–$159.99, no ads [SR].

**Acquisition and funnel.** madmuscles.com: 653.1K visits in November 2026, 44.24% display, then paid social and paid search [3P: Similarweb, in note 10];
"nearly 17,000 ads last quarter" [3P: FunnelFox, Jun 2025]; 160K creatives a year [3P: FunnelFox, May 2026]. The site claims "4+ Million" users and "Over 200 000
5-star ratings ... (App Store & Play Market, June 2026)", with the disclaimer "Reviews do not represent the typical user experience" [CS].

**Charts.** MadMuscles: Google Play US grossing #105 [SR]. Unimeal 1.28M installs, HARNA 0.62M [SR].

**Gym offer.** "work out at home or go to the gym", calisthenics and "Military workouts", tai chi and chair yoga, video tutorials, exercise swap, achievements [SR,
[Play listing](https://play.google.com/store/apps/details?id=com.amomedia.madmuscles)]. No lifting log, custom routine or chart is claimed. MadMuscles holds no
top-10 gym keyword on Google Play [SR].

**Revenue.** "From January 2023 to June 2025, the Amo Products collectively brought in over $32.7 million from U.S. consumers through PayPal" [FTC complaint,
allegation]. App Store only: about $100K a month in September 2026 [3P: Adapty library].

**Legal status (allegations).** *FTC v. GM UniverseApps Ltd. et al.*, U.S. District Court, Northern District of California, No. 4:26-cv-05232. Complaint dated
2 June 2026, announced 17 June 2026. Defendants: 15 companies, among them AmoMedia Ltd (AMO), Amoapps Ltd and AmoApp Inc., and eight individuals described as
owners and officers. Claims: Section 5 of the FTC Act and the Restore Online Shoppers' Confidence Act — offers presented as low one-time payments, renewal terms
"relegat[ed] ... to the smallest print on the page", unauthorised upsell and duplicate charges, and cancellation paths "that do not work". MadMuscles, Harna and
Unimeal are named as the "Amo Products" [[complaint](https://www.ftc.gov/system/files/ftc_gov/pdf/Growthmind-Wisey-Complaint.pdf)]. Status: a federal court
"temporarily halted" the enterprise at the FTC's request; "The case will be decided by the court"
[[FTC, 17 Jun 2026](https://www.ftc.gov/news-events/news/press-releases/2026/06/ftc-sues-stop-sprawling-enterprise-operating-unlawful-subscription-schemes)].
The subsidiaries gave no immediate comment [REP: [TechCrunch, 17 Jun 2026](https://techcrunch.com/2026/06/17/ftc-lawsuit-reveals-how-subscription-scam-networks-evade-app-store-enforcement/)].
No answer by the defendants and no later ruling was found as of 11 Dec 2026 (last commentary read:
[BakerHostetler, 11 Sep 2026](https://www.bakerlaw.com/insights/ftcs-genesis-tech-complaint-signals-more-than-another-rosca-case/)). The allegations are unproven.
The Google Play listings were live on 11 Dec 2026 [SR].

**Reputation.** Google Play 4.40 from 121K ratings, 7.5% one-star [SR]. Trustpilot 3.9 from 31,599 reviews, 27% one-star [3P, in note 05].

### 4.5 Enerjoy (JustFit, ShutEye, Me+, Eato)

**Identity and ownership.** ENERJOY PTE. LTD., Singapore: "Leading Singapore Wellness App Developer", "A leading wellness app development studio", copyright
"2019–2026" [CS, [enerjoy.life](https://www.enerjoy.life/)]; JustFit's terms are governed by Singapore law [CS]. Owners, founders, headcount and funding: not found.

**Store portfolio (developer pages, US storefront, 11 Dec 2026)**

- Google Play account **ENERJOY PTE. LTD.** (Singapore): 5 apps, 4 in Health & Fitness; 48.1M max installs in total (48.1M in Health & Fitness); 1.1M ratings; 0 apps at 100M+, 3 at 10M+, 4 at 1M+; 0 contain ads, 5 offer IAP; 3 updated in the last 90 days; 2 released in 2025–26. [SR]
- App Store account **Enerjoy Pte. Ltd. (id 1693552461)**: 8 apps, 7 in Health & Fitness; 862K US ratings in total (859K in Health & Fitness); 3 apps with 100K+ US ratings, 5 with 10K+; 4 updated in the last 90 days; 2 released in 2025–26; median 3.0 listing languages. [SR]

| Play app | Account | Genre | Max installs | Ratings | Score | 1★ | Ads | IAP range (USD) | Released | Updated |
|---|---|---|---|---|---|---|---|---|---|---|
| Me+ Lifestyle Routine | ENERJOY PTE. LTD. | Health & Fitness | 23.9M | 867K | 4.71 | 3.5% | no | $7.99 - $69.99 | 2023 | 2026-09-10 |
| JustFit - Lazy Workout | ENERJOY PTE. LTD. | Health & Fitness | 12.6M | 135K | 4.63 | 5.5% | no | $9.99 - $79.99 | 2022 | 2026-12-02 |
| ShutEye®: Sleep Tracker | ENERJOY PTE. LTD. | Health & Fitness | 10.5M | 110K | 4.37 | 9.7% | no | $1.49 - $79.99 | 2022 | 2026-09-23 |
| Eato®: Calorie Counter | ENERJOY PTE. LTD. | Health & Fitness | 1.1M | 8.6K | 4.46 | 8.8% | no | $9.99 - $99.99 | 2025 | 2026-06-24 |
| GrowMe: Micro Learning Daily | ENERJOY PTE. LTD. | Education | 2.4K | – | – | – | no | $12.99 - $89.99 | 2026 | 2026-11-13 |

| App Store app | Account | Genre | US ratings | US rating | Released | Last update | Languages | US H&F free / grossing rank | Gym keywords in US top 10 |
|---|---|---|---|---|---|---|---|---|---|
| ShutEye®: Sleep Tracker, Sound | Enerjoy Pte. Ltd. | Health & Fitness | 351K | 4.76 | 2019-12 | 2026-12-05 | 8 | – / 57 | 0 |
| Me+ Lifestyle Routine | Enerjoy Pte. Ltd. | Health & Fitness | 249K | 4.8 | 2022-01 | 2026-06-29 | 5 | – / – | 0 |
| JustFit: Lazy Workout & Fit | Enerjoy Pte. Ltd. | Health & Fitness | 216K | 4.79 | 2021-08 | 2026-12-01 | 10 | – / – | 0 |
| Eato®: Calorie Tracker | Enerjoy Pte. Ltd. | Health & Fitness | 23K | 4.75 | 2024-03 | 2026-09-02 | 10 | – / – | 0 |
| Light: Chair Yoga Plan | Enerjoy Pte. Ltd. | Health & Fitness | 13K | 4.7 | 2022-09 | 2026-07-01 | 1 | – / – | 0 |
| MindZone®: Brainwave for Sleep | Enerjoy Pte. Ltd. | Health & Fitness | 6.7K | 4.81 | 2020-01 | 2025-11-12 | 1 | – / – | – |
| GrowMe: Lazy Reading | Enerjoy Pte. Ltd. | Education | 3.1K | 4.67 | 2025-08 | 2026-12-04 | 1 | – / – | – |
| Grains - Nutrition Tracker | Enerjoy Pte. Ltd. | Health & Fitness | 1 | 5 | 2026-09 | 2026-12-08 | 1 | – / – | – |

**Flagships**

| Flagship | iOS US ratings / rating | iOS 1★ | Play installs / ratings / score | Play 1★ | Play ads | iOS releases, 365 d | iOS languages | iOS US H&F free / grossing | Play US H&F free / grossing | iOS gym kw top 10 (strict) | Play gym kw top 10 (strict) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| JustFit | 216K / 4.79 | 2.1% | 12.6M / 135K / 4.63 | 5.5% | no | 25+ | 10 | – / – | 179 / 63 | 0 (0) | 0 (0) |

- JustFit — App Store in-app purchases shown (US, 11 Dec 2026): JustFit Premium Annual 69 $69.99 | JustFit Premium Quarterly $29.99 | JustFit Premium Monthly $19.99 | JustFit plan with discount $39.99 | JustFit Premium Annual 29 $29.99 | JustFit Premium Annual 79 $79.99 | Enjoy VIP for One Year $39.99 | Yearly JustFit VIP $69.99 | 3-Month JustFit VIP $29.99 | JustFit Quarterly Vip $29.99. [SR]

**Monetisation.** Subscription, no ads [SR]. Terms: free trial of a length "outlined during registration", auto-renewal, and "We do not provide refunds for any
charges billed to your account, nor do we prorate the cost of canceled subscriptions" (statutory withdrawal rights for EEA and Swiss consumers excepted) [CS,
[terms, 8 Jul 2024](https://www.enerjoy.life/justfit-ios/TermsofService.html)].

**Acquisition and funnel.** justfit.app sends visitors to `quiz.justfit.app` [CS, [justfit.app](https://justfit.app/)]; the site drew 43.9K visits in November
2026, 52.9% direct [3P: [Similarweb](https://www.similarweb.com/website/justfit.app/)], so most users arrive inside the stores [INF].

**Localisation and cadence.** JustFit: 10 listing languages; 25 versions between 24 Dec 2025 and 10 Dec 2026 (median gap 9.5 days) [SR].

**Charts.** Google Play US: JustFit free #179 and grossing #63, ShutEye grossing #65, Me+ grossing #132. App Store: ShutEye US grossing #57; JustFit Canada
grossing #82 [SR].

**Gym offer.** None: "Lazy Workout", "Female Fitness and Exercise"; no gym keyword in the top 10 on either store [SR].

**Revenue.** "Join 26.8 million JustFit users" and "Over 12 millions 5-star ratings" [CS]; Enerjoy 80M+ downloads on iOS and Android (data collected 3 September 2024) [CS]. App Store estimates: JustFit, ShutEye and Me+ about $100K a month each [3P: Adapty library].

**Reputation and legal status.** App Store 4.79 (2.1% one-star); Google Play 4.63 (5.5%) [SR]. Trustpilot, justfit.app: 3.6 from 438 reviews, 54% one-star,
replies to 1% of negative reviews; recent reviews allege a cancellation path of five screens and charges after a pause (22 Nov–8 Dec 2026) [3P:
[Trustpilot](https://www.trustpilot.com/review/justfit.app)]. Regulator or court action: none found.

### 4.6 Fitness22 (Gymverse, formerly "Gym Workout Planner & Tracker")

**Identity and ownership.** FITNESS22 LTD, Petah Tikva, Israel; founded 2011, formerly Clear Sky Apps; 35 staff; no funding listed [3P: Startupim, in note 05].
"We Create the World's Smartest Fitness Apps"; 92M downloads, 2.4M five-star reviews, 11.4M fitness plans; downloads by region: North America 14.8M,
Europe 7.7M, Asia 3.1M [CS, [fitness22.com](https://www.fitness22.com/)].

**Store portfolio (developer pages, US storefront, 11 Dec 2026)**

- Google Play account **Fitness22** (Israel): 4 apps, 4 in Health & Fitness; 17.1M max installs in total (17.1M in Health & Fitness); 249K ratings; 0 apps at 100M+, 1 at 10M+, 3 at 1M+; 4 contain ads, 4 offer IAP; 1 updated in the last 90 days; 0 released in 2025–26. [SR]
- App Store account **FITNESS22 LTD (id 383171664)**: 28 apps, 24 in Health & Fitness; 496K US ratings in total (477K in Health & Fitness); 3 apps with 100K+ US ratings, 4 with 10K+; 3 updated in the last 90 days; 0 released in 2025–26; median 31.0 listing languages. [SR]

| Play app | Account | Genre | Max installs | Ratings | Score | 1★ | Ads | IAP range (USD) | Released | Updated |
|---|---|---|---|---|---|---|---|---|---|---|
| Running Distance Tracker + | Fitness22 | Health & Fitness | 10.6M | 152K | 4.54 | 6.6% | yes | $4.99 - $89.99 | 2016 | 2026-09-07 |
| Gymverse: Gym Workout Planner | Fitness22 | Health & Fitness | 3.9M | 48K | 4.24 | 12.6% | yes | $0.99 - $199.99 | 2016 | 2026-11-29 |
| 5K Runner: Couch potato to 5K | Fitness22 | Health & Fitness | 2.0M | 36K | 4.76 | 3.9% | yes | $2.99 - $4.99 | 2015 | 2026-08-27 |
| 10K Running: 0-5K-10K Training | Fitness22 | Health & Fitness | 625K | 12K | 4.6 | 8.0% | yes | $1.02 - $5.99 | 2015 | 2026-08-26 |

| App Store app | Account | Genre | US ratings | US rating | Released | Last update | Languages | US H&F free / grossing rank | Gym keywords in US top 10 |
|---|---|---|---|---|---|---|---|---|---|
| Gymverse: Gym Workout Planner | FITNESS22 LTD | Health & Fitness | 166K | 4.85 | 2015-12 | 2026-12-09 | 1 | – / 37 | 21 |
| 5K Runner® Couch to 5K Running | FITNESS22 LTD | Health & Fitness | 119K | 4.9 | 2011-07 | 2026-11-29 | 1 | – / – | 0 |
| Running Trainer: Tracker&Coach | FITNESS22 LTD | Health & Fitness | 114K | 4.9 | 2017-02 | 2022-10-28 | 19 | – / – | 0 |
| 10K Runner, Couch to 10K Run | FITNESS22 LTD | Health & Fitness | 39K | 4.91 | 2011-08 | 2026-11-29 | 1 | – / – | 0 |
| Meditation and Relaxation Pro | FITNESS22 LTD | Health & Fitness | 8.8K | 4.85 | 2017-08 | 2019-01-03 | 31 | – / – | – |
| SuperNote Notes Recorder&Photo | FITNESS22 LTD | Productivity | 8.4K | 4.8 | 2011-12 | 2017-11-21 | 31 | – / – | 0 |
| Push ups: 100 pushups pro | FITNESS22 LTD | Health & Fitness | 7.4K | 4.89 | 2012-09 | 2018-09-04 | 32 | – / – | 0 |
| Password Manager: Passible | FITNESS22 LTD | Productivity | 6.3K | 4.74 | 2014-07 | 2018-10-14 | 32 | – / – | – |
| Push ups: 100 pushups trainer | FITNESS22 LTD | Health & Fitness | 5.0K | 4.88 | 2012-09 | 2017-10-10 | 31 | – / – | 0 |
| SuperNote Notes Recorder+Photo | FITNESS22 LTD | Productivity | 4.5K | 4.85 | 2011-12 | 2017-11-21 | 31 | – / – | 0 |

(18 more apps in `massmarket_portfolio_app_store.csv`.)

**Flagships**

| Flagship | iOS US ratings / rating | iOS 1★ | Play installs / ratings / score | Play 1★ | Play ads | iOS releases, 365 d | iOS languages | iOS US H&F free / grossing | Play US H&F free / grossing | iOS gym kw top 10 (strict) | Play gym kw top 10 (strict) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Gymverse (formerly Gym Workout Planner & Tracker) | 166K / 4.85 | 1.7% | 3.9M / 48K / 4.24 | 12.6% | yes | 25+ | 1 | – / 37 | – / 144 | 21 (13) | 14 (11) |

- Gymverse (formerly Gym Workout Planner & Tracker) — App Store in-app purchases shown (US, 11 Dec 2026): Workout Premium $59.99 | Workout Premium $69.99 | Premium Upgrade $19.99 | Premium Upgrade $59.99 | Premium Upgrade $14.99 | Workout Premium $14.99 | Gym Workout Premium $19.99 | Workout Premium $89.99 | Monthly $19.99 | Gymverse Premium $119.99. [SR]

**Monetisation.** "Free 7-day trial · Cancel anytime" [CS, [gymverse.app](https://gymverse.app/)]; App Store items from $14.99 to $119.99, of which "Monthly" $19.99 and "Gymverse Premium" $119.99
(annual, per note 04) [SR]; lifetime membership $199.99 launched 18 June 2026 [CS release, in note 05] and visible as the top of the Play range ($0.99–$199.99) [SR].
All four Play apps contain ads [SR]. `join.gymverse.app` offers web onboarding [CS].

**Acquisition.** Search: Gymverse is in the US top 10 for 21 of 41 gym keywords on the App Store (rank 1 for "gym planner" and "gym for beginners", 2 for "workout
planner" and "gym routine") and for 14 on Google Play [SR]. Web traffic is small (gymverse.app 13K visits, November 2026) [3P: Similarweb].

**Localisation and cadence.** English only on the App Store; 25 versions between 7 Jun and 9 Dec 2026 (median gap 6 days), all with generic notes; in-app
event "Back in the Gym" 22 Nov–23 Dec 2026 [SR].

**Charts.** App Store grossing: US #37, Australia #49, Canada #66, UK #72. Google Play US grossing #144 [SR].

**Gym offer.** The most complete gym product in the mass-market set: "a fully managed, multi-week training plan", automatic adjustment of "weights, sets, and
reps", "deload weeks and periodization", weight logging, personal records, "500+" exercise videos including machine setup, leaderboards and badges [SR
description; CS site]. Not claimed: free-form custom programmes without the plan, plate calculator, export.

**Revenue.** About $500K a month on the App Store on roughly 5K downloads [3P: Adapty library, Oct 2026, in note 03] — a renewing base rather than new installs [INF].
Gymverse "is trusted by over 20 million people" and "has over 300K 5-star reviews globally" [CS, description].

**Reputation.** App Store 4.85 from 165,800 US ratings (1.7% one-star); Google Play 4.24 from 48K (12.6% one-star) [SR]. Regulator or court action: none found.

### 4.7 Next Vision Limited (LazyFit, MuscleFit, Calo)

**Identity and ownership.** Next Vision Limited on both stores; Play developer country Hong Kong [SR]. Its site presents AI nature-identifier apps (Picture
Insect, Picture Bird, Picture Mushroom) under "Copyright © 2020 the Next Vision Limited LLC" and does not mention fitness [CS,
[thevisionext.com](https://www.thevisionext.com/)]. The same accounts publish CoinSnap (315K US ratings) and Rock Identifier [SR]. Parent, founders, headcount:
not found.

**Store portfolio (developer pages, US storefront, 11 Dec 2026)**

- Google Play account **Next Vision Limited** (Hong Kong): 18 apps, 3 in Health & Fitness; 59.8M max installs in total (11.1M in Health & Fitness); 883K ratings; 0 apps at 100M+, 2 at 10M+, 8 at 1M+; 1 contain ads, 17 offer IAP; 11 updated in the last 90 days; 8 released in 2025–26. [SR]
- App Store account **Next Vision Limited (id 1532006906)**: 23 apps, 3 in Health & Fitness; 781K US ratings in total (119K in Health & Fitness); 1 apps with 100K+ US ratings, 12 with 10K+; 9 updated in the last 90 days; 11 released in 2025–26; median 10 listing languages. [SR]

| Play app | Account | Genre | Max installs | Ratings | Score | 1★ | Ads | IAP range (USD) | Released | Updated |
|---|---|---|---|---|---|---|---|---|---|---|
| CoinSnap - Coin Identifier | Next Vision Limited | Tools | 14.8M | 149K | 4.5 | 5.1% | no | $2.99 - $49.99 | 2022 | 2026-11-16 |
| Rock Identifier: Stone ID | Next Vision Limited | Lifestyle | 13.4M | 126K | 4.55 | 5.2% | no | $0.99 - $39.99 | 2021 | 2026-11-16 |
| LazyFit: Chair Yoga & Pilates | Next Vision Limited | Health & Fitness | 8.0M | 112K | 4.59 | 1.9% | no | $5.99 - $69.99 | 2022 | 2026-12-08 |
| Picture Insect: Bug Identifier | Next Vision Limited | Education | 7.4M | 40K | 4.23 | 14.0% | no | $2.99 - $39.99 | 2019 | 2026-04-20 |
| Picture Mushroom - Mushroom ID | Next Vision Limited | Education | 4.3M | 18K | 4.16 | 14.1% | no | $0.99 - $32.99 | 2019 | 2026-09-18 |
| Picture Bird - Bird Identifier | Next Vision Limited | Tools | 3.9M | 20K | 4.6 | 6.7% | no | $2.99 - $29.99 | 2020 | 2026-09-18 |
| Calo: AI Food Calorie Counter | Next Vision Limited | Health & Fitness | 2.4M | 254K | 4.7 | 0.5% | no | $9.99 - $39.99 | 2025 | 2026-11-09 |
| AntiqSnap: Antique Identifier | Next Vision Limited | Tools | 1.3M | 74K | 4.63 | 2.1% | no | $7.99 - $39.99 | 2026 | 2026-12-07 |
| NoteSnap - Banknote Identifier | Next Vision Limited | Tools | 863K | 6.8K | 4.37 | 8.2% | no | $2.99 - $29.99 | 2023 | 2026-09-18 |
| Picture Fish - Fish Identifier | Next Vision Limited | Tools | 844K | 3.7K | 4.13 | 13.8% | yes | $1.99 - $19.99 | 2020 | 2024-12-03 |

(8 more apps in `massmarket_portfolio_google_play.csv`.)

| App Store app | Account | Genre | US ratings | US rating | Released | Last update | Languages | US H&F free / grossing rank | Gym keywords in US top 10 |
|---|---|---|---|---|---|---|---|---|---|
| CoinSnap: Coin Identifier | Next Vision Limited | Reference | 315K | 4.71 | 2022-08 | 2026-12-02 | 20 | – / – | – |
| Rock Identifier: Stone ID | Next Vision Limited | Education | 84K | 4.65 | 2021-01 | 2026-12-08 | 14 | – / – | – |
| LazyFit: Workout For Beginners | Next Vision Limited | Health & Fitness | 83K | 4.68 | 2023-02 | 2026-12-08 | 23 | – / 86 | 1 |
| Picture Insect: Bug Identifier | Next Vision Limited | Education | 45K | 4.65 | 2019-05 | 2026-01-15 | 13 | – / – | – |
| Picture Bird: Bird identifier | Next Vision Limited | Reference | 41K | 4.73 | 2019-08 | 2026-03-06 | 13 | – / – | – |
| AntiqSnap: Antique Identifier | Next Vision Limited | Reference | 32K | 4.67 | 2025-10 | 2026-12-01 | 9 | – / – | – |
| Sports Card Scanner - StarSnap | Next Vision Limited | Sports | 30K | 4.68 | 2025-10 | 2026-12-01 | 12 | – / – | – |
| Calo: AI Food Calorie Counter | Next Vision Limited | Health & Fitness | 29K | 4.71 | 2023-04 | 2026-12-09 | 27 | – / 83 | 0 |
| WoodSense: Wood Plans & Guides | Next Vision Limited | Reference | 27K | 4.75 | 2025-10 | 2026-12-08 | 11 | – / – | – |
| Picture Mushroom: Identifier | Next Vision Limited | Education | 25K | 4.72 | 2019-08 | 2025-10-29 | 18 | – / – | – |

(13 more apps in `massmarket_portfolio_app_store.csv`.)

**Flagships**

| Flagship | iOS US ratings / rating | iOS 1★ | Play installs / ratings / score | Play 1★ | Play ads | iOS releases, 365 d | iOS languages | iOS US H&F free / grossing | Play US H&F free / grossing | iOS gym kw top 10 (strict) | Play gym kw top 10 (strict) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| LazyFit | 83K / 4.68 | 1.6% | 8.0M / 112K / 4.59 | 1.9% | no | 24 | 23 | – / 86 | – / 76 | 1 (0) | 0 (0) |
| Workout Planner MuscleFit | 7.5K / 4.56 | 2.0% | – | – | – | 6 | 11 | – / – | – / – | 0 (0) | – (–) |

- LazyFit — App Store in-app purchases shown (US, 11 Dec 2026): LazyFit Premium $39.99 | LazyFit Premium $39.99 | LazyFit Premium $9.99 | LazyFit Premium $19.99 | LazyFit Premium $39.99 | LazyFit Premium $7.99 | LazyFit Premium $39.99 | LazyFit Premium $69.99 | LazyFit Premium $39.99 | LazyFit Premium $29.99. [SR]
- Workout Planner MuscleFit — App Store in-app purchases shown (US, 11 Dec 2026): Musclefit Premium $39.99 | Musclefit Premium $39.99 | Musclefit Premium $9.99 | Musclefit Premium $59.99 | Musclefit Premium $39.99 | Musclefit Premium $19.99 | Musclefit Premium $59.99 | Musclefit Premium $19.99 | Musclefit Premium $29.99 | Musclefit Premium $9.99. [SR]

**Monetisation.** Subscription, no ads; ten App Store items all named "LazyFit Premium" from $7.99 to $69.99, durations not labelled [SR].

**Acquisition and funnel.** lazyfit.ai is a landing page with a `/survey` start and store links through an Adjust tracker; 3.7K visits in November 2026 [O;
3P: [Similarweb](https://www.similarweb.com/website/lazyfit.ai/)]. Acquisition is in-store and probably paid [INF]: LazyFit sits on grossing charts without holding
head keywords.

**Localisation and cadence.** LazyFit: 23 listing languages; 24 versions in the last 365 days (median gap 12.5 days) [SR].

**Charts.** LazyFit grossing: App Store US #86, Germany #37; Google Play US #76, Germany #28. Calo (calorie counter): Google Play US grossing #46 [SR].

**Gym offer.** None in LazyFit ("Chair Yoga & Tai Chi Walking"). "Workout Planner MuscleFit" (subtitle "Chair Workout For Men", 7.5K US ratings) and the Play
"MuscleFit: Chair Workout" are plan apps without a lifting log [SR].

**Revenue.** App Store estimates: LazyFit about $500K a month, Calo $500K, MuscleFit $50K [3P: Adapty library, Dec 2026].

**Reputation.** LazyFit: App Store 4.68 (1.6% one-star); Google Play 4.59 (1.9%) [SR]. No Trustpilot profile; no legal action found.

### 4.8 Fast Builder Limited / 7M Fitness (Workout for Women: Home & Gym; 7 Minute Workout)

**Identity and ownership.** App Store seller Fast Builder Limited; listings carry "© 7M Fitness Inc." [SR]. Site "7M Fitness", footer "7M fitness Inc." [CS,
[7mfitness.com](https://7mfitness.com)]. The Google Play twin is the account "7M Limited", developer country Hong Kong, package prefix `net.workoutinc` [SR];
treating the two as one publisher rests on the shared 7M brand and website. Owner and headcount: not found.

**Store portfolio (developer pages, US storefront, 11 Dec 2026)**

- Google Play account **7M Limited** (Hong Kong): 10 apps, 9 in Health & Fitness; 3.7M max installs in total (3.7M in Health & Fitness); 55K ratings; 0 apps at 100M+, 0 at 10M+, 1 at 1M+; 1 contain ads, 10 offer IAP; 9 updated in the last 90 days; 9 released in 2025–26. [SR]
- App Store account **Fast Builder Limited (id 596300475)**: 48 apps, 43 in Health & Fitness; 953K US ratings in total (953K in Health & Fitness); 3 apps with 100K+ US ratings, 7 with 10K+; 22 updated in the last 90 days; 26 released in 2025–26; median 1.0 listing languages. [SR]

| Play app | Account | Genre | Max installs | Ratings | Score | 1★ | Ads | IAP range (USD) | Released | Updated |
|---|---|---|---|---|---|---|---|---|---|---|
| Workout for Women: Fit & Sweat | 7M Limited | Health & Fitness | 2.2M | 35K | 4.78 | 1.9% | yes | $7.99 - $59.99 | 2017 | 2026-08-12 |
| Military Calisthenics Women | 7M Limited | Health & Fitness | 771K | 10K | 4.82 | 1.3% | no | $4.99 - $59.99 | 2026 | 2026-11-12 |
| Tai Chi for Beginners Seniors | 7M Limited | Health & Fitness | 539K | 8.0K | 4.47 | 9.6% | no | $4.59 - $79.99 | 2025 | 2026-10-26 |
| Military Workout: Muscle Max | 7M Limited | Health & Fitness | 82K | 920 | 4.87 | 1.9% | no | $9.99 - $59.99 | 2025 | 2026-10-16 |
| Chair Tai Chi for Seniors | 7M Limited | Health & Fitness | 78K | 1.2K | 4.74 | 3.7% | no | $12.99 - $49.99 | 2026 | 2026-12-09 |
| Dance Fitness For Seniors | 7M Limited | Health & Fitness | 27K | 129 | 4.7 | 3.2% | no | $9.99 - $39.99 | 2026 | 2026-11-27 |
| Christian Workout | 7M Limited | Health & Fitness | 9.3K | 16 | 5 | 0.0% | no | $19.99 - $49.99 | 2026 | 2026-11-10 |
| Military Calisthenics Workout | 7M Limited | Health & Fitness | 2.5K | 17 | 3.91 | 25.0% | no | $12.99 - $49.99 | 2026 | 2026-11-19 |
| Shadow Boxing Workout Women | 7M Limited | Health & Fitness | 205 | – | – | – | no | $9.99 - $39.99 | 2026 | 2026-11-27 |
| Simple Will Planning: EasyWill | 7M Limited | Tools | 31 | – | – | – | no | $19.99 - $39.99 | 2026 | 2026-11-02 |

| App Store app | Account | Genre | US ratings | US rating | Released | Last update | Languages | US H&F free / grossing rank | Gym keywords in US top 10 |
|---|---|---|---|---|---|---|---|---|---|
| Workout for Women: Home & Gym | Fast Builder Limited | Health & Fitness | 533K | 4.85 | 2014-03 | 2026-12-05 | 23 | – / – | 9 |
| 7 Minute Workout: Exercise App | Fast Builder Limited | Health & Fitness | 124K | 4.82 | 2014-02 | 2026-12-10 | 19 | – / – | 0 |
| Yoga Fit / Yoga for Beginners | Fast Builder Limited | Health & Fitness | 120K | 4.82 | 2018-07 | 2026-11-05 | 18 | – / – | 0 |
| Butt Workout: Fitness at Home | Fast Builder Limited | Health & Fitness | 62K | 4.84 | 2014-05 | 2026-10-13 | 2 | – / – | 0 |
| HIIT • Workouts & Timer | Fast Builder Limited | Health & Fitness | 31K | 4.83 | 2014-06 | 2025-11-30 | 1 | – / – | 0 |
| Six Pack in 30 Days:Get Muscle | Fast Builder Limited | Health & Fitness | 31K | 4.81 | 2014-04 | 2025-12-10 | 1 | – / – | 0 |
| Intermittent Fasting: PureFast | Fast Builder Limited | Health & Fitness | 15K | 4.8 | 2014-03 | 2025-10-24 | 1 | – / – | 0 |
| Workout for Seniors: SeniorFit | Fast Builder Limited | Health & Fitness | 8.7K | 4.74 | 2022-10 | 2026-09-29 | 22 | – / – | 0 |
| Tai Chi for Beginners Seniors | Fast Builder Limited | Health & Fitness | 8.2K | 4.75 | 2025-09 | 2026-12-07 | 25 | – / – | 0 |
| YogaFit: Yoga for Weight Loss | Fast Builder Limited | Health & Fitness | 3.1K | 4.76 | 2021-05 | 2025-07-08 | 1 | – / – | – |

(38 more apps in `massmarket_portfolio_app_store.csv`.)

**Flagships**

| Flagship | iOS US ratings / rating | iOS 1★ | Play installs / ratings / score | Play 1★ | Play ads | iOS releases, 365 d | iOS languages | iOS US H&F free / grossing | Play US H&F free / grossing | iOS gym kw top 10 (strict) | Play gym kw top 10 (strict) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Workout for Women: Home & Gym | 533K / 4.85 | 0.5% | 2.2M / 35K / 4.78 | 1.9% | yes | 25+ | 23 | – / – | – / – | 9 (4) | 0 (0) |
| Gym Workout Planner / HerGym | 1 / 5 | 0.0% | – | – | – | 4 | 1 | – / – | – / – | 0 (0) | – (–) |

- Workout for Women: Home & Gym — App Store in-app purchases shown (US, 11 Dec 2026): Get Yearly Premium! $39.99 | Female Focused Home Workouts  $19.99 | 7M Supporter $9.99 | Get Yearly Premium! $29.99 | Unlock all workout plans $59.99 | 7M Supporter $29.99 | Get Yearly Premium! $49.99 | 7M Supporter $19.99 | 7M Supporter $4.99 | 7M Supporter $5.99. [SR]
- Gym Workout Planner | HerGym — App Store in-app purchases shown (US, 11 Dec 2026): Get Yearly Premium! $79.99 | Get Monthly Premium! $11.99 | Get Monthly Premium! $19.99 | Get Yearly Premium! $39.99 | Get Yearly Premium! $29.99 | Get Yearly Premium! $39.99. [SR]
- 7 Minute Workout: Exercise App — App Store in-app purchases shown (US, 11 Dec 2026): Our best deal - 7M Workout Pro $29.99 | 7 Minute Workout Pro $49.99 | Get 40% Off Premium Plans $39.99 | 7M Supporter $9.99 | 7 Minute Workout - Unlock Pro $12.99 | 7 Minute Workout Pro $59.99 | 7M Workout Pro $29.99 | 7 Minute Workout Pro $19.99 | 7M Pro $19.99 | 7 Minute Workout Pro $9.99. [SR]

**Monetisation.** "7M Supporter" subscriptions from $4.99 to $29.99, "Get Yearly Premium!" $29.99–$49.99, "Unlock all workout plans" $59.99 [SR]. The Play
flagship contains ads [SR]. Site claims: "TRUSTED BY 9,000,000+ WOMEN", "8M+ Downloaded", and an "Editors' Choice" label for the Apple App Store [CS].

**Acquisition and funnel.** App Store search on women's and head terms: "Workout for Women: Home & Gym" ranks 2 for "workout", "workout app" and "workout
routine" and 3 for "workout planner" and "strength training for women" in the US — nine of 41 gym keywords [SR]. A "1-minute quiz" runs on
`fitness.workoutforwomen.app` [CS]. Seasonal in-app events (Christmas Workout for Women, Military Calisthenics Plan, Shadow Boxing) were live in December 2026 [SR].

**Localisation and cadence.** Workout for Women: 23 listing languages; 25 versions between 10 Feb and 5 Dec 2026 (median gap 8.5 days); app size 1.1 GB [SR].

**Charts.** No App Store Health & Fitness top-100 position on 11 Dec 2026 despite 532,755 US ratings; "Military Calisthenics Women" is Google Play US grossing #102 [SR].

**Gym offer.** The flagship added "& Gym" to its title and "Your Strength Training Planner" as subtitle; the description promises "customized workouts",
"video demos" and "progress tracking", not a set-and-weight log [SR]. "Gym Workout Planner | HerGym" (January 2026; "AI Personal Trainer for Women", 7-day trial,
one rating) is the dedicated gym variant [SR].

**Revenue.** Workout for Women: about $100K a month on the App Store [3P: Adapty library].

**Reputation.** App Store 4.85 with 0.5% one-star — the lowest one-star share among the large apps here [SR]. No legal action found.

### 4.9 Perigee (Seven: 7 Minute Workout)

**Identity and ownership.** Perigee AB, Malmö, Sweden: "Making apps for life"; products Seven, Cycles (period tracker) and Halo (journal), sold together as
"The Bundle" [CS, [perigee.se](https://www.perigee.se/)]. Owners, investors and headcount: not stated.

**Store portfolio (developer pages, US storefront, 11 Dec 2026)**

- Google Play account **Perigee AB** (Sweden): 1 apps, 1 in Health & Fitness; 12.9M max installs in total (12.9M in Health & Fitness); 122K ratings; 0 apps at 100M+, 1 at 10M+, 1 at 1M+; 0 contain ads, 1 offer IAP; 1 updated in the last 90 days; 0 released in 2025–26. [SR]
- App Store account **Perigee (id 577187670)**: 3 apps, 2 in Health & Fitness; 167K US ratings in total (166K in Health & Fitness); 1 apps with 100K+ US ratings, 2 with 10K+; 3 updated in the last 90 days; 0 released in 2025–26; median 8 listing languages. [SR]

| Play app | Account | Genre | Max installs | Ratings | Score | 1★ | Ads | IAP range (USD) | Released | Updated |
|---|---|---|---|---|---|---|---|---|---|---|
| Seven - 7 Minute Workout | Perigee AB | Health & Fitness | 12.9M | 122K | 4.51 | 5.0% | no | $0.99 - $99.99 | 2014 | 2026-12-04 |

| App Store app | Account | Genre | US ratings | US rating | Released | Last update | Languages | US H&F free / grossing rank | Gym keywords in US top 10 |
|---|---|---|---|---|---|---|---|---|---|
| Seven: 7 Minute Workout | Perigee | Health & Fitness | 138K | 4.77 | 2013-08 | 2026-12-01 | 8 | – / – | 0 |
| Cycles: Period & Cycle Tracker | Perigee | Health & Fitness | 28K | 4.7 | 2013-02 | 2026-11-18 | 11 | – / – | – |
| Halo: Journal & Mood Tracker | Perigee | Lifestyle | 1.2K | 4.77 | 2021-05 | 2026-10-29 | 1 | – / – | – |

**Flagships**

| Flagship | iOS US ratings / rating | iOS 1★ | Play installs / ratings / score | Play 1★ | Play ads | iOS releases, 365 d | iOS languages | iOS US H&F free / grossing | Play US H&F free / grossing | iOS gym kw top 10 (strict) | Play gym kw top 10 (strict) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Seven | 138K / 4.77 | 0.9% | 12.9M / 122K / 4.51 | 5.0% | no | 25+ | 8 | – / – | – / – | 0 (0) | 1 (0) |

- Seven — App Store in-app purchases shown (US, 11 Dec 2026): 7 Club Membership $4.99 | 7 Club Membership - Monthly $9.99 | 7 Club Membership - Monthly $9.99 | 7 Minute Workout $59.99 | 7 Minute Workout $39.99 | 7 Minute Workout $39.99 | 7 Minute Workout - Monthly $6.99 | Core Workout $9.99 | 7 Club Membership - Annual $79.99 | Fat Burn Workout $9.99. [SR]

**Monetisation.** Freemium with the "7 Club" membership: monthly $9.99 and annual $79.99; further items at $4.99, $6.99, $39.99 and $59.99 whose periods are not
labelled; single workout packs $9.99 [SR]. No ads [SR].

**Acquisition.** Brand, long store history (2013) and Apple Watch ("Award Winning Watch App", standalone) [CS, [seven.app](https://seven.app)]. No web funnel found.

**Localisation and cadence.** 8 listing languages; 25 versions between 11 May and 1 Dec 2026 (median gap 7 days) [SR].

**Charts.** Germany App Store grossing #70; no US top-100 position [SR].

**Gym offer.** None: seven-minute bodyweight circuits, a choice of 12 instructors, challenges with friends [CS].

**Revenue.** "over 30 million" users and 4.7 from "Over 600K ratings" [CS]; about $50K a month on the App Store [3P: Adapty library].

**Reputation.** App Store 4.77 from 138,210 US ratings (0.9% one-star); Google Play 4.51 from 122K (5.0%) [SR]. No legal action found.

### 4.10 Bending Spoons (30 Day Fitness – Home Workout)

**Identity and ownership.** The App Store seller is Mosaic S.r.l.; the listing's copyright line reads "© Bending Spoons Operations S.p.A." and its website is on
`bendingspoonsapps.com`, which redirects to bendingspoons.com [SR, [listing](https://apps.apple.com/us/app/id1099771240)]. That confirms the link the first-wave
notes left open. Bending Spoons S.p.A. (Milan) listed on Nasdaq on 1 July 2026; 2025 revenue $1.31B; about 620 core staff [REP, in note 05]. The Mosaic S.r.l.
account holds 47 apps (weather, translation, scanner and photo tools); eight are Health & Fitness with 171K US ratings in total [SR].

**Store portfolio (developer pages, US storefront, 11 Dec 2026)**

- App Store account **Mosaic S.r.l. (id 570748343)**: 47 apps, 8 in Health & Fitness; 4.5M US ratings in total (171K in Health & Fitness); 12 apps with 100K+ US ratings, 37 with 10K+; 14 updated in the last 90 days; 0 released in 2025–26; median 12 listing languages. [SR]

| App Store app | Account | Genre | US ratings | US rating | Released | Last update | Languages | US H&F free / grossing rank | Gym keywords in US top 10 |
|---|---|---|---|---|---|---|---|---|---|
| Clime: NOAA Weather Radar Live | Mosaic S.r.l. | Weather | 1.1M | 4.47 | 2013-11 | 2026-11-18 | 18 | – / – | – |
| iTranslate Translator | Mosaic S.r.l. | Productivity | 534K | 4.73 | 2019-02 | 2026-11-12 | 24 | – / – | – |
| Robokiller: Spam Call Blocker | Mosaic S.r.l. | Utilities | 415K | 4.5 | 2015-09 | 2026-11-20 | 3 | – / – | – |
| Weather Live° - Local Forecast | Mosaic S.r.l. | Weather | 401K | 4.62 | 2013-11 | 2026-11-27 | 20 | – / – | – |
| Speak & Translate - Translator | Mosaic S.r.l. | Productivity | 259K | 4.55 | 2014-02 | 2026-12-03 | 24 | – / – | – |
| Scan Hero: PDF Scanner | Mosaic S.r.l. | Business | 242K | 4.68 | 2016-02 | 2026-12-07 | 14 | – / – | – |
| Photo Collage Maker PicJointer | Mosaic S.r.l. | Photo & Video | 137K | 4.54 | 2012-03 | 2026-11-24 | 5 | – / – | – |
| Alarm Clock for Me - Wake Up! | Mosaic S.r.l. | Utilities | 124K | 4.59 | 2013-12 | 2026-08-18 | 21 | – / – | – |
| Live Wallpapers for Me | Mosaic S.r.l. | Entertainment | 118K | 4.5 | 2016-02 | 2025-07-04 | 15 | – / – | – |
| Storm Shield | Mosaic S.r.l. | Weather | 114K | 4.76 | 2012-05 | 2025-06-21 | 2 | – / – | – |

(37 more apps in `massmarket_portfolio_app_store.csv`.)

**Flagships**

| Flagship | iOS US ratings / rating | iOS 1★ | Play installs / ratings / score | Play 1★ | Play ads | iOS releases, 365 d | iOS languages | iOS US H&F free / grossing | Play US H&F free / grossing | iOS gym kw top 10 (strict) | Play gym kw top 10 (strict) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 30 Day Fitness | 59K / 4.28 | 12.0% | – | – | – | 2 | 13 | – / – | – / – | 0 (0) | – (–) |

- 30 Day Fitness — App Store in-app purchases shown (US, 11 Dec 2026): Home Workouts for Weight Loss $4.99 | Premium $4.99 | Bodyweight Workouts $4.99 | Home Workouts for Weight Loss $4.99 | Workout and Fitness Plans $2.99 | Ab and butt workout at home $4.99 | Workout and Fitness Plans $0.99 | Premium $4.99 | Weekly Premium Plan $4.99 | Fitness Plan $4.99. [SR]

**Monetisation.** Weekly premium $4.99 and content packs at $0.99–$4.99; a "Weekly Bundle with Free Trial" on the AU and UK lists [SR, note 04].

**Status.** Maintenance mode: two versions in the last 365 days, last update 30 March 2026; 58,580 US ratings at 4.28 with 12.0% one-star — the weakest rating
profile among the A-list flagships [SR]. No chart position and no top-10 gym keyword [SR]. Google Play: not found (`com.bendingspoons.thirtydayfitness` returned
404 and store search did not return the app); the Play app named "30 Day Fitness Challenge" belongs to Leap [SR].

**Gym offer.** None (30-day home challenges).

**Revenue.** Not found for this app.

**Reputation and legal status.** Nothing specific to 30 Day Fitness found.

### 4.11 Fitify

**Identity and ownership.** Fitify Workouts s.r.o. (App Store seller; Play developer country Czechia) plus a second Play account, "Fitify Apps", with ten
single-equipment apps (kettlebell, resistance bands, TRX-style, BOSU) [SR]. "Join more than 20 million success stories" [CS,
[gofitify.com](https://gofitify.com/)]. Founders, headcount, funding: not found.

**Store portfolio (developer pages, US storefront, 11 Dec 2026)**

- Google Play account **Fitify Workouts s.r.o.** (Czechia): 3 apps, 3 in Health & Fitness; 32.9M max installs in total (32.9M in Health & Fitness); 580K ratings; 0 apps at 100M+, 1 at 10M+, 1 at 1M+; 0 contain ads, 3 offer IAP; 1 updated in the last 90 days; 1 released in 2025–26. [SR]
- Google Play account **Fitify Apps** (Czechia): 10 apps, 10 in Health & Fitness; 15.7M max installs in total (15.7M in Health & Fitness); 125K ratings; 0 apps at 100M+, 0 at 10M+, 4 at 1M+; 10 contain ads, 10 offer IAP; 0 updated in the last 90 days; 0 released in 2025–26. [SR]
- App Store account **Fitify (id 1463386685)**: 2 apps, 2 in Health & Fitness; 12K US ratings in total (12K in Health & Fitness); 0 apps with 100K+ US ratings, 1 with 10K+; 1 updated in the last 90 days; 1 released in 2025–26; median 15.0 listing languages. [SR]

| Play app | Account | Genre | Max installs | Ratings | Score | 1★ | Ads | IAP range (USD) | Released | Updated |
|---|---|---|---|---|---|---|---|---|---|---|
| Fitify: Fitness, Home Workout | Fitify Workouts s.r.o. | Health & Fitness | 32.4M | 572K | 4.67 | 5.2% | no | $1.99 - $359.99 | 2018 | 2026-11-27 |
| Flexibility & Stretching | Fitify Apps | Health & Fitness | 4.7M | 25K | 4.56 | 4.2% | yes | $1.99 - $5.49 | 2017 | 2026-08-23 |
| HIIT & Cardio Workout | Fitify Apps | Health & Fitness | 4.1M | 43K | 4.74 | 1.3% | yes | $1.99 - $5.49 | 2017 | 2026-08-25 |
| Leg Workouts | Fitify Apps | Health & Fitness | 2.7M | 11K | 4.6 | 5.0% | yes | $1.99 - $6.99 | 2017 | 2026-08-25 |
| Abs, Core, Back - Home Workout | Fitify Apps | Health & Fitness | 1.1M | 12K | 4.7 | 0.0% | yes | $1.99 - $5.49 | 2017 | 2026-08-23 |
| Upper Body Training at Home | Fitify Apps | Health & Fitness | 950K | 3.6K | 4.6 | 2.0% | yes | $1.99 - $5.49 | 2017 | 2026-08-27 |
| Kettlebell | Fitify Apps | Health & Fitness | 789K | 21K | 4.73 | 0.6% | yes | $2.99 - $8.49 | 2016 | 2026-08-25 |
| Resistance Bands by Fitify | Fitify Apps | Health & Fitness | 721K | 3.6K | 4.44 | 6.9% | yes | $1.99 - $5.49 | 2017 | 2026-08-27 |
| Warm Up & Cool Down by Fitify | Fitify Apps | Health & Fitness | 513K | 5.4K | 4.69 | 2.0% | yes | $1.99 - $5.49 | 2017 | 2026-08-27 |
| Yoga Poses | Fitify Workouts s.r.o. | Health & Fitness | 384K | 5.4K | 4.57 | 5.8% | no | $3.99 - $23.99 | 2020 | 2026-01-28 |

(3 more apps in `massmarket_portfolio_google_play.csv`.)

| App Store app | Account | Genre | US ratings | US rating | Released | Last update | Languages | US H&F free / grossing rank | Gym keywords in US top 10 |
|---|---|---|---|---|---|---|---|---|---|
| Fitify: Home Workout, AI Coach | Fitify | Health & Fitness | 12K | 4.9 | 2019-08 | 2026-11-30 | 15 | – / – | 0 |
| Nutria: Calorie Counter | Fitify | Health & Fitness | 10 | 5 | 2026-01 | 2026-09-04 | 15 | – / – | – |

**Flagships**

| Flagship | iOS US ratings / rating | iOS 1★ | Play installs / ratings / score | Play 1★ | Play ads | iOS releases, 365 d | iOS languages | iOS US H&F free / grossing | Play US H&F free / grossing | iOS gym kw top 10 (strict) | Play gym kw top 10 (strict) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Fitify | 12K / 4.9 | 1.2% | 32.4M / 572K / 4.67 | 5.2% | no | 25+ | 15 | – / – | – / 86 | 0 (0) | 1 (0) |

- Fitify — App Store in-app purchases shown (US, 11 Dec 2026): Fitify Pro: Monthly $9.99 | Fitify Pro: Yearly $69.99 | Fitify Monthly $14.99 | Fitify Yearly $69.99 | Fitify Monthly $14.99 | Fitify Pro - Monthly $6.49 | Fitify Monthly $9.99 | Fitify Quarterly $34.99 | Fitify Quarterly $34.99 | Fitify Body Scanning $19.99. [SR]

**Monetisation.** Free download with selected workouts; Pro monthly $9.99–$14.99, quarterly $34.99, yearly $69.99; "Fitify Body Scanning" $19.99 [SR]. Web
sign-up and gift purchase on `join.gofitify.com`; a "For Business" page [CS]. The main Play app has no ads; the ten older single-equipment apps do and were last
updated in August 2026 [SR].

**Acquisition.** Android scale (32.4M installs, 572K ratings) against a small US App Store base (12,331 ratings) [SR]. Listed on Huawei AppGallery as well [CS].

**Localisation and cadence.** 15 listing languages; 25 versions between 28 Jan and 30 Nov 2026 (median gap 14 days), with specific release notes [SR].

**Charts.** Google Play grossing: India #16, US #86 [SR].

**Gym offer.** "over 900 exercises" with barbell, dumbbell, kettlebell, sandbag and gym machines among the equipment; plans adapt to the user; a human-coaching
feature [CS]. Plan-led; no per-set logging claimed [SR].

**Revenue.** Not found.

**Reputation.** App Store 4.90 (1.2% one-star); Google Play 4.67 (5.2%) [SR]. Trustpilot profile unclaimed, no reviews. No legal action found.

### 4.12 VGFIT (Fitness & Bodybuilding, ProFit, Shapy)

**Identity and ownership.** VGFIT LLC on both stores; Play developer country United States [SR]. The site lists seven apps and no company facts ("A Striking Way
To Progress") [CS, [vgfit.com](https://vgfit.com/)]. Founders, city, headcount: not found.

**Store portfolio (developer pages, US storefront, 11 Dec 2026)**

- Google Play account **VGFIT LLC** (United States): 7 apps, 7 in Health & Fitness; 27.4M max installs in total (27.4M in Health & Fitness); 283K ratings; 0 apps at 100M+, 1 at 10M+, 3 at 1M+; 2 contain ads, 5 offer IAP; 3 updated in the last 90 days; 1 released in 2025–26. [SR]
- App Store account **VGFIT LLC (id 1165327311)**: 7 apps, 7 in Health & Fitness; 147K US ratings in total (147K in Health & Fitness); 0 apps with 100K+ US ratings, 3 with 10K+; 4 updated in the last 90 days; 1 released in 2025–26; median 17 listing languages. [SR]

| Play app | Account | Genre | Max installs | Ratings | Score | 1★ | Ads | IAP range (USD) | Released | Updated |
|---|---|---|---|---|---|---|---|---|---|---|
| Fitness & Bodybuilding | VGFIT LLC | Health & Fitness | 19.7M | 230K | 4.43 | 9.6% | no | $0.99 - $59.99 | 2015 | 2026-07-24 |
| ProFit: Workout Planner | VGFIT LLC | Health & Fitness | 4.5M | 28K | 4.27 | 14.7% | no | $2.99 - $99.99 | 2015 | 2026-12-09 |
| Yoga - Poses & Classes | VGFIT LLC | Health & Fitness | 1.7M | 15K | 4.26 | 8.9% | no | $3.99 - $59.99 | 2016 | 2026-07-24 |
| Shapy Workout: Home Fitness | VGFIT LLC | Health & Fitness | 738K | 2.2K | 4.33 | 9.8% | no | $19.99 - $59.99 | 2018 | 2026-07-24 |
| Water Reminder - Daily Tracker | VGFIT LLC | Health & Fitness | 585K | 7.2K | 4.53 | 6.9% | yes | $4.99 | 2018 | 2026-07-27 |
| Clean Cal - AI Calorie Tracker | VGFIT LLC | Health & Fitness | 184K | 1.1K | 4.25 | 17.0% | yes | none | 2017 | 2026-11-23 |
| Walk Well: Step Tracker | VGFIT LLC | Health & Fitness | 162 | – | – | – | no | none | 2026 | 2026-11-25 |

| App Store app | Account | Genre | US ratings | US rating | Released | Last update | Languages | US H&F free / grossing rank | Gym keywords in US top 10 |
|---|---|---|---|---|---|---|---|---|---|
| Water Reminder - Daily Tracker | VGFIT LLC | Health & Fitness | 80K | 4.73 | 2017-04 | 2026-09-26 | 33 | – / – | – |
| ProFit: Workout Planner | VGFIT LLC | Health & Fitness | 43K | 4.57 | 2014-09 | 2026-12-10 | 20 | – / – | 4 |
| Shapy: Personal Fitness App | VGFIT LLC | Health & Fitness | 13K | 4.71 | 2013-09 | 2026-01-04 | 2 | – / – | 0 |
| Fitness & Bodybuilding Pro | VGFIT LLC | Health & Fitness | 6.5K | 4.72 | 2018-03 | 2026-01-04 | 17 | – / – | 3 |
| Clean Cal - AI Calorie Tracker | VGFIT LLC | Health & Fitness | 2.6K | 4.79 | 2016-12 | 2026-11-24 | 1 | – / – | – |
| Yoga - Poses & Classes at Home | VGFIT LLC | Health & Fitness | 1.3K | 4.68 | 2016-06 | 2026-02-10 | 15 | – / – | – |
| Walk Well: Step Tracker | VGFIT LLC | Health & Fitness | 0 | 0 | 2026-11 | 2026-11-26 | 25 | – / – | – |

**Flagships**

| Flagship | iOS US ratings / rating | iOS 1★ | Play installs / ratings / score | Play 1★ | Play ads | iOS releases, 365 d | iOS languages | iOS US H&F free / grossing | Play US H&F free / grossing | iOS gym kw top 10 (strict) | Play gym kw top 10 (strict) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Fitness & Bodybuilding (App Store: Fitness & Bodybui | 6.5K / 4.72 | 2.8% | 19.7M / 230K / 4.43 | 9.6% | no | 2 | 17 | – / – | – / – | 3 (2) | 4 (3) |
| ProFit: Workout Planner | 43K / 4.57 | 5.9% | 4.5M / 28K / 4.27 | 14.7% | no | 25+ | 20 | – / – | – / – | 4 (3) | 0 (0) |
| Shapy | 13K / 4.71 | 2.7% | 738K / 2.2K / 4.33 | 9.8% | no | 1 | 1 | – / – | – / – | 0 (0) | 0 (0) |

- Fitness & Bodybuilding (App Store: Fitness & Bodybuilding Pro) — App Store in-app purchases shown (US, 11 Dec 2026): Premium $9.99 | Premium $9.99 | Premium $59.99 | Premium $119.99. [SR]
- ProFit: Workout Planner — App Store in-app purchases shown (US, 11 Dec 2026): Weekly Plan (Try it now) $3.99 | Weekly Plan (Only now) $3.99 | Monthly Plan (GIVE IT A GO) $15.99 | 3 Months Plan (SEE RESULTS) $49.99 | Weekly Plan (One Time Offer) $2.99 | Yearly Plan (KEEP RESULTS) $79.99 | 3 Months Plan (See results) $49.99 | Weekly Plan (One Time Offer) $5.49 | Yearly Plan (Keep results) $79.99 | Weekly Plan (Try it now) $7.49. [SR]
- Shapy — App Store in-app purchases shown (US, 11 Dec 2026): Premium Weekly Plan $6.99 | Premium Weekly Plan $6.99 | Give it a go (Monthly Plan) $19.99 | Keep Results (Yearly Plan) $59.99 | Give it a go $19.99 | Premium Weekly Plan $5.99 | See results (3 Months Plan) $29.99 | Prolong Results(6 Months Plan) $99.00. [SR]

**Monetisation.** Weekly plans are the lead offer: ProFit "Weekly Plan (Try it now)" $3.99, "(One Time Offer)" $2.99–$5.49, monthly $15.99, three months $49.99,
yearly $79.99; Shapy weekly $5.99–$6.99; Fitness & Bodybuilding Pro "Premium" $9.99–$119.99 [SR]. No ads on the main Play apps [SR].

**Acquisition.** Search on bodybuilding terms: Fitness & Bodybuilding is rank 2 for "bodybuilding" on both stores; ProFit is rank 3 for "muscle building" on the App
Store [SR]. No web funnel found.

**Localisation and cadence.** ProFit: 20 languages and 25 versions between 18 Mar and 10 Dec 2026 (median gap 5.5 days). Fitness & Bodybuilding Pro: two versions
in 365 days (last 4 Jan 2026); the Play app was last updated 24 Jul 2026 [SR].

**Charts.** None in a US top 200 [SR].

**Gym offer.** Closest to a classic gym reference app: exercises by muscle group with photos and video, preset plans for "Bodybuilding, Strength-Training ...
and Powerlifting", "Built-in Journal for your workouts, for sets, reps, and weights", custom workouts and exercises [SR,
[Play listing](https://play.google.com/store/apps/details?id=softin.my.fast.fitness)].

**Revenue.** Not found.

**Reputation.** Google Play: Fitness & Bodybuilding 4.43 (9.6% one-star), ProFit 4.27 (14.7%) [SR]. No legal action found.

### 4.13 Simple (Simple: AI Weight Loss Coach)

**Identity and ownership.** App Store seller AM APPS LTD with the copyright line "© Simple.Life Apps Inc"; Google Play developer Simple.Life Apps Inc, United
States [SR]. A Google Play account named AM APPS LTD (Cyprus) publishes one app, DayClass (released 30 May 2026) [SR]. Launched in 2019 by Mike Prytkov, founder
and CEO; $35M Series B led by HartBeat Ventures with Liquidity, $45M raised in total [REP:
[TechCrunch, 1 Oct 2025](https://techcrunch.com/2025/10/01/kevin-harts-vc-firm-leads-35m-series-b-for-weight-loss-app-simple/)]; Palta's founder is quoted as "an
early investor in Simple" [CS: [release, 9 Oct 2025](https://tools.prnewswire.com/en-us/live/20813/release/20251009EN92272)]. Headcount "180 employees across 27
countries" appears only in secondary coverage [unverified].

**Store portfolio (developer pages, US storefront, 11 Dec 2026)**

- Google Play account **Simple.Life Apps Inc** (United States): 1 apps, 1 in Health & Fitness; 7.6M max installs in total (7.6M in Health & Fitness); 148K ratings; 0 apps at 100M+, 0 at 10M+, 1 at 1M+; 1 contain ads, 1 offer IAP; 1 updated in the last 90 days; 0 released in 2025–26. [SR]
- Google Play account **AM APPS LTD** (Cyprus): 1 apps, 1 in Health & Fitness; 347K max installs in total (347K in Health & Fitness); 11K ratings; 0 apps at 100M+, 0 at 10M+, 0 at 1M+; 0 contain ads, 1 offer IAP; 1 updated in the last 90 days; 1 released in 2025–26. [SR]
- App Store account **AM APPS (id 1467719875)**: 1 apps, 1 in Health & Fitness; 413K US ratings in total (413K in Health & Fitness); 1 apps with 100K+ US ratings, 1 with 10K+; 1 updated in the last 90 days; 0 released in 2025–26; median 13 listing languages. [SR]

| Play app | Account | Genre | Max installs | Ratings | Score | 1★ | Ads | IAP range (USD) | Released | Updated |
|---|---|---|---|---|---|---|---|---|---|---|
| Simple・AI Weight Loss & Health | Simple.Life Apps Inc | Health & Fitness | 7.6M | 148K | 4.51 | 4.9% | yes | $9.99 - $239.99 | 2019 | 2026-12-08 |
| DayClass | AM APPS LTD | Health & Fitness | 347K | 11K | 4.9 | 0.6% | no | $6.99 - $19.99 | 2026 | 2026-12-10 |

| App Store app | Account | Genre | US ratings | US rating | Released | Last update | Languages | US H&F free / grossing rank | Gym keywords in US top 10 |
|---|---|---|---|---|---|---|---|---|---|
| Simple: AI Weight Loss Coach | AM APPS | Health & Fitness | 413K | 4.69 | 2019-06 | 2026-12-09 | 13 | – / – | 1 |

**Flagships**

| Flagship | iOS US ratings / rating | iOS 1★ | Play installs / ratings / score | Play 1★ | Play ads | iOS releases, 365 d | iOS languages | iOS US H&F free / grossing | Play US H&F free / grossing | iOS gym kw top 10 (strict) | Play gym kw top 10 (strict) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Simple: AI Weight Loss Coach | 413K / 4.69 | 1.9% | 7.6M / 148K / 4.51 | 4.9% | yes | 25+ | 13 | – / – | – / 57 | 1 (0) | 0 (0) |
| DayClass (Play account AM APPS LTD) | – / – | – | 347K / 11K / 4.9 | 0.6% | no | – | – | – / – | 34 / – | – (–) | 0 (0) |

- Simple: AI Weight Loss Coach — App Store in-app purchases shown (US, 11 Dec 2026): Simple Pro $29.99 | Simple Pro $39.99 | Simple Pro $49.99 | Simple Pro $29.99 | Simple Premium $59.99 | Simple Pro $29.99 | Simple Pro $14.99 | Simple Pro $14.99 | Simple Premium $29.99 | Workbooks Bundle $29.99. [SR]

**Monetisation.** Free tier (answers from the AI coach, nutrition scores, trackers) plus Premium; prices "vary based on the subscription length" [CS,
[simple.life](https://simple.life/)]. App Store items "Simple Pro" $14.99–$49.99 and "Simple Premium" $29.99–$59.99; Play range $9.99–$239.99 [SR]. Web terms:
introductory price, then the regular price shown at checkout; pause for one or three months; a refund can be requested within 30 days after any subscription
charge on web purchases [CS, [terms, 3 Sep 2026](https://simple.life/subscription-terms)].

**Acquisition and funnel.** The largest web funnel in this set: simple.life 16.7M visits in November 2026, display 58.5% leading, then paid social; visits from the
US 29.11%, Japan 9.47%, Italy 8.97%, Brazil 7.51% [3P: [Similarweb](https://www.similarweb.com/website/simple.life/)]; 161K creatives a year [3P: FunnelFox, May 2026].
All site buttons lead to `simple.life/survey` [CS].

**Localisation and cadence.** 13 listing languages; 25 versions between 17 Jun and 9 Dec 2026 (median gap 7.5 days), with specific release notes [SR].

**Charts.** Google Play US grossing #57; no App Store US top-100 position on 11 Dec 2026 [SR].

**Gym offer.** None. A nutrition, fasting and habit coach with "Pilates, yoga, and walking plans"; one top-10 gym keyword on the App Store and none on Google Play
[SR]. It competes for the same paid audience, not for gym search.

**Revenue.** 2024 revenue $100 million, +64%, operating profitability; 800,000+ active subscribers; 20M+ downloads [CS, release of 9 Oct 2025]. $160M ARR
and 700,000 subscribers [REP: TechCrunch, 1 Oct 2025]. App Store only: about $100K a month [3P: Adapty library] — a small fraction of the stated revenue, consistent
with web billing [INF].

**Reputation.** App Store 4.69 from 413,126 US ratings (1.9% one-star); Google Play 4.51 from 148K (4.9%) [SR]. Trustpilot 4.3 from 47,465 reviews, 8% one-star,
replies to 100% of negative reviews [3P: [Trustpilot](https://www.trustpilot.com/review/simple.life)]. No regulator or court action found.

## 5. Brief profiles (B list)

| Flagship | iOS US ratings / rating | iOS 1★ | Play installs / ratings / score | Play 1★ | Play ads | iOS releases, 365 d | iOS languages | iOS US H&F free / grossing | Play US H&F free / grossing | iOS gym kw top 10 (strict) | Play gym kw top 10 (strict) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Daily Workouts | 44K / 4.71 | 1.1% | 15.3M / 146K / 4.14 | 13.1% | yes | 10 | 32 | – / – | – / – | 0 (0) | 0 (0) |
| Sworkit | 31K / 4.71 | 3.1% | 6.9M / 111K / 4.1 | 16.6% | no | 16 | 1 | – / – | – / – | 0 (0) | 0 (0) |
| HIIT / Down Dog | 48K / 4.89 | 0.2% | 1.6M / 71K / 4.86 | 0.9% | no | 19 | 13 | – / – | – / – | 0 (0) | 0 (0) |
| 7 Minute Workout (Bytesize) | 14K / 4.84 | 0.9% | – | – | – | 25+ | 1 | – / – | – / – | 0 (0) | – (–) |
| Organic Fit | 29K / 4.51 | 6.1% | 487K / 8.6K / 4.39 | 6.1% | no | 25+ | 7 | – / – | – / – | 0 (0) | 0 (0) |
| Fitness Verv: Daily Exercise | 43K / 4.67 | 2.8% | 1.4M / 2.1K / 3.66 | 30.8% | yes | 0 | 10 | – / – | – / – | 0 (0) | 0 (0) |
| Home Fitness for Weight Loss (MONTIBUS LTD) | 59K / 4.58 | 2.6% | – | – | – | 0 | 10 | – / – | – / – | 0 (0) | – (–) |
| Home Fitness Workout by GetFit | 19K / 4.48 | 7.0% | – | – | – | 0 | 5 | – / – | – / – | 0 (0) | – (–) |
| Home Workouts & Fitness / Luvu | 13K / 4.82 | 1.2% | 5.3K / 202 / 4.7 | 2.0% | no | 25+ | 18 | – / – | – / – | 0 (0) | 0 (0) |
| Muscle Monster Workout Planner | 12K / 4.73 | 3.6% | 8.1M / 102K / 4.53 | 7.7% | no | 20 | 11 | – / – | – / 129 | 1 (1) | 7 (6) |
| BodBot AI Workout Planner | 2.9K / 4.76 | 2.5% | 12.5M / 76K / 4.53 | 5.9% | no | 17 | 33 | – / – | – / – | 1 (0) | 7 (1) |

All store figures [SR], 11 Dec 2026; sources are the listings named in `massmarket_publishers_comparison.csv`.

- **Daily Workouts (Daily Workout Apps, LLC, US).** Seven Play apps from 2010–13 with 47.7M installs, all ad-supported; flagship 15.3M installs, 4.14 with 13.1%
  one-star. App Store: 44K US ratings, 4.71, 32 languages, ten versions in 365 days. Pro monthly $3.99–$5.99, annual $26.99–$39.99, lifetime $79.99. Home
  routines of 5–30 minutes; no gym content; no chart or gym-keyword presence. Company facts: not researched.
- **Sworkit (Nexercise, Inc., US).** App Store 30.7K US ratings, 4.71; Google Play 6.9M installs, 4.10 with 16.6% one-star. 7-day trial; monthly $9.99–$14.99,
  annual $59.99–$79.99; no ads. "Over 30 Million" users and 100M+ workouts [CS, notes 03 and 05]; now sold mainly to employers and health plans [CS]. English
  only; 16 versions in 365 days. No gym log.
- **Down Dog HIIT (Yoga Buddhi Co., US).** One of six Down Dog apps (yoga flagship 7.9M Play installs, 379K ratings). HIIT: App Store 48.4K US ratings, 4.89 with
  0.2% one-star; Google Play 1.6M installs, 4.86. HIIT-only $12.99 a month or $99.99 a year; All Access $12.99 / $99.99–$119.99. No ads, no tracking declared in
  the privacy label. No gym content.
- **7 Minute Workout (three publishers).** "7 Minute Workout: Exercise App" (Fast Builder, App Store, 123.9K US ratings, 4.82, 22 versions in 365 days);
  "7 Minute Workout" (Simple Design, Google Play, 25.6M installs, 396K ratings, ads only, no in-app purchases); "7 Minute Workout" (Bytesize Systems Pty Ltd, App
  Store, 14.5K US ratings, Pro $9.99 a month, $49.99 a year or $149.99 once). The title is a generic keyword, not a brand.
- **Organic Fit (Organic Apps Inc, US).** App Store 29.2K US ratings, 4.51 (6.1% one-star), 7 languages, 25+ versions in 365 days; Google Play 0.49M installs.
  Women's pilates and weight-loss plans; a weekly item at $19.99, premium $29.99–$59.99; Play range $14.99–$149.99. Sibling Organic Dance scores 3.33 on Google
  Play (32.8% one-star).
- **ProFit and Shapy (VGFIT).** See the VGFIT profile. ProFit: 43.3K US ratings, four gym keywords in the App Store top 10, weekly plans from $2.99. Shapy:
  13.4K US ratings, one version in 365 days.
- **Verv (Verv Inc.; second App Store account MONTIBUS LTD).** "75 548 376 people are already making healthier choices" [CS, verv.com]; web plan funnel on
  verv.health. App Store: Fitness Verv 43.0K US ratings (last update 3 Nov 2025) and Home Fitness for Weight Loss 58.5K (last update 14 Feb 2024). Google Play:
  four apps, 9.2M installs, scores 3.28–3.98 with 18–31% one-star, three with ads. Weekly $9.99, annual $39.99–$49.99. Effectively unmaintained on iOS.
- **GetFit (Appyfurious / TEBEPAKET INC.).** App Store 18.6K US ratings, 4.48; last update 16 Feb 2023; weekly $9.99, yearly $34.99–$49.99. Not found on Google
  Play. Dormant.
- **Luvu (Luvu, Inc., US).** Released August 2025; App Store 12.6K US ratings, 4.82, 18 languages, 25 versions in about 100 days and none since 25 Jul 2026;
  Google Play 5K installs. "Luvu Plus" $14.99–$79.99. "We build consumer apps reaching millions every day" [CS]. Home fitness, yoga, stretching.
- **Muscle Monster (TechPioneers Limited; Play account "TechPionners Team", Hong Kong).** Google Play 8.1M installs, 102K ratings, 4.53; India grossing #3, US
  grossing #129; seven gym keywords in the Play top 10 ("muscle building" #2, "workout planner" #3, "gym workout planner" #3). App Store 12.0K US ratings.
  One month $14.99–$19.99, twelve months $29.99–$47.99, an item named "LUCKY DRAW PRIZE" at $29.99. "Over 8,200,000+ Strong and Counting" [CS]. About $100K a month
  on the App Store [3P: Adapty library]. Home and gym plans by equipment; classified as an AI planner in the datasets.
- **BodBot (BodBot LLC, US).** Google Play 12.5M installs, 75.6K ratings, 4.53; rank 1 for "ai workout", "ai personal trainer" and "ai fitness coach" on Play US.
  App Store 2.9K US ratings, 33 languages. One month $19.99, three months $29.99, annual $59.99; no ads. "Powering over 5 million people" [CS]. Adaptive plans by
  equipment and time; Android-first.
- **Pro Gym Workout – AI Trainer (FitCraft Technologies, India).** Google Play 11.8M installs, 80K ratings, 4.68, ads, in-app range $0.99–$45.99; no US top-10
  keyword. Day-by-day gym plans with sets, reps, load and rest, custom plans, offline use. Not a Leap app.

## 6. Other tier-1 mass-market apps in the universes

Tier-1 `massmarket_home_workout` apps in `ios_universe.csv` or `gp_universe.csv` that are not profiled above, plus the sister portfolios discussed under Leap.
Several of the Google Play entries are 2026 releases that reached a top free chart within four months on ads alone (Chair Workout at Home, BLUEBASE,
Philippines: US free #3 and Canada #1 on about 1.4K ratings). All figures [SR], 11 Dec 2026.

| App (publisher) | Play developer country | iOS US ratings / rating | Play installs / ratings / score | Play ads | Play IAP range | Released | Last update | Play US H&F free / grossing | Best Play H&F free rank |
|---|---|---|---|---|---|---|---|---|---|
| 7 Minute Workout: Exercise App | – | 124K / 4.82 | – | – | – | 2014-02-14 | 2026-12-10 | – / – | – |
| 7 Minute Workout (Simple Design) | Hong Kong | – | 25.6M / 396K / 4.76 | yes | none | Mar 14, 2014 | 2026-10-28 | – / – | – |
| 7 Minute Workout (Bytesize) | – | 14K / 4.84 | – | – | – | 2013-05-25 | 2026-12-10 | – / – | – |
| Home Fitness for Weight Loss (MONTIBUS LTD) | – | 59K / 4.58 | – | – | – | 2017-03-24 | 2024-02-14 | – / – | – |
| Pro Gym Workout - AI Trainer | India | – | 11.8M / 80K / 4.68 | yes | $0.99 - $45.99 | Dec 31, 2014 | 2026-11-30 | – / – | – |
| Fitness Coach - Workout Plan | – | 73K / 4.48 | – | – | – | 2019-08-12 | 2026-12-07 | – / – | – |
| FitMe | Cyprus | 81K / 4.79 | 631K / 31K / 4.39 | no | $9.99 - $49.99 | Sep 28, 2023 | 2026-12-08 | – / 122 | – |
| Butt Workout: Fitness at Home | – | 62K / 4.84 | – | – | – | 2014-05-05 | 2026-10-13 | – / – | – |
| Lose Weight - Weight Loss App | Hong Kong | – | 136.7M / 1.3M / 4.89 | yes | $0.58 - $47.99 | Jul 31, 2017 | 2026-11-18 | – / – | 119 br |
| Home Workout for Men (ABISHKKING) | – | 9.4K / 4.85 | – | – | – | 2018-01-18 | 2026-05-20 | – / – | – |
| Weight Loss for Women: Workout | Hong Kong | – | 51.5M / 482K / 4.77 | yes | $8.33 - $79.99 | Mar 6, 2023 | 2026-10-30 | 90 / 79 | 58 br |
| Home Workout App: Fitness | Hong Kong | – | 10.6M / 148K / 4.81 | yes | $8.33 - $69.99 | Jan 24, 2024 | 2026-12-02 | 120 / 153 | 66 ca |
| Abs Workout - Burn Belly Fat (Easy Fitness App) | Canada | – | 25.3M / 148K / 4.84 | yes | $9.99 - $39.99 | Sep 29, 2017 | 2026-01-30 | – / – | – |
| Home Workout App: No Equipment (Sharpster) | United Kingdom | – | 14.2M / 108K / 4.84 | yes | $4.99 - $24.99 | Mar 5, 2019 | 2026-11-02 | – / – | – |
| Home Workout - Daily Workout (TarrySoft) | United States | – | 12.7M / 75K / 4.79 | yes | $0.99 - $99.99 | Aug 15, 2018 | 2026-10-30 | – / – | 79 br |
| Buttocks & Legs Workout Home (TarrySoft) | United States | – | 7.5M / 131K / 4.66 | yes | $0.99 - $99.99 | Feb 24, 2017 | 2025-12-29 | – / – | 94 br |
| Home Workout - Full Body Workout (Cards) | Israel | – | 11.9M / 72K / 4.77 | yes | $0.99 - $99.99 | Sep 30, 2021 | 2026-10-13 | – / – | 149 br |
| Chair Workout at Home (BLUEBASE) | Philippines | – | 1.1M / 1.4K / 4.02 | yes | none | Aug 13, 2026 | 2026-12-08 | 3 / – | 1 ca |
| Muscle Builder (BLUEBASE) | Philippines | – | 109K / 54 / 5 | yes | none | Aug 20, 2026 | 2026-12-10 | 29 / – | 29 us |
| HIIT Workout for Men Lite (HIIT Workout Soft) | China | – | 582K / 669 / 4.45 | yes | none | Jul 16, 2024 | 2026-05-14 | 35 / – | 26 ca |
| Workout Launcher for Women (PT POLEWALI DIGITAL LAUNCH | Indonesia | – | 1.7M / 1.5K / 3.78 | no | none | Aug 6, 2026 | 2026-11-27 | 176 / – | 8 br |
| Yolo Fitness: Lazy Workout (STARVIA) | Vietnam | – | 967K / 8.3K / 4.55 | yes | none | Aug 27, 2026 | 2026-11-04 | – / – | 21 br |
| RozFit: Daily Home Workout (Goodlife Labs) | India | – | 184K / – / – | no | none | – | 2026-12-09 | – / – | 12 in |
| Home Workout: Fitness App (TOMODEV JSC) | Vietnam | – | 164K / 838 / 4.8 | yes | $2.99 - $7.99 | Aug 26, 2026 | 2026-12-04 | – / – | 14 br |
| TapFit: Workout & Diet Plan (APPSTER Tecnologia) | Brazil | – | 61K / – / – | no | $5.99 - $119.99 | Nov 20, 2026 | 2026-12-09 | – / – | 99 br |

## 7. Files

| File (in `research_data/Gym workout apps store research/profiles/`) | Content |
|---|---|
| `massmarket_publishers_comparison.csv` | One row per publisher and flagship app (66 rows): store metrics, charts, gym keywords, prices, research fields with labels |
| `massmarket_portfolio_google_play.csv` | Every app on the profiled publishers' Play developer pages (293 rows) |
| `massmarket_portfolio_app_store.csv` | Every app on their App Store developer accounts (339 rows) |
| `massmarket_portfolio_summary.csv` | App counts and sums per developer account |
| `massmarket_flagship_app_store_pages.csv` | Parsed App Store listing pages: in-app purchases, release cadence, languages, privacy labels, events |
| `massmarket_app_store_iap_items.csv` | Every in-app purchase item shown on those pages |
| `massmarket_gym_keyword_top10.csv`, `massmarket_gym_keyword_summary.csv` | Top-10 results for the 41 gym keywords on both stores, with mass-market flags |
| `massmarket_gym_feature_claims.csv` | Feature-claim scan of store descriptions |

Scripts: `scripts/mm_config.py`, `mm_02_fetch_play.mjs`, `mm_03_fetch_ios.py`, `mm_04_build_tables.py`, `mm_05_feature_scan.py`, `mm_06_build_comparison.py`,
`mm_07_build_dossiers.py`, `mm_dossier_text.py`. Raw responses are cached outside the repository.

## 8. Limits

- Google Play developer pages and details were read on the US storefront; apps not published there are missing. `maxInstalls` is lifetime and worldwide.
- App Store rating counts are US only; the listing page shows at most ten in-app purchase items and the last 25 versions.
- Web funnels render client-side; quiz length and web prices could not be read for Muscle Booster, BetterMe, JustFit and Simple. The MadMuscles flow is taken from
  the FTC's complaint and is an allegation.
- Review mining for this segment is done by a separate job; this file uses rating levels, one-star shares and Trustpilot only.
- The web-search budget (six queries) was used on MadMuscles' store status, Leap's ownership, BetterMe and Welltech revenue, class actions, the FTC case and
  Simple. Not searched: owners of Enerjoy, Next Vision, Fast Builder and VGFIT; Welltech revenue.
