#!/usr/bin/env python3
"""Hand-written narrative for massmarket_publishers_dossiers.md (assembled by mm_07_build_dossiers.py).

Every figure carries a label: [SR] store-reported (App Store / Google Play, 11 Dec 2026), [CS] company-stated,
[3P: name] third-party estimate, [REP] press-reported, [O] own observation of a public page, [INF] own inference.
Legal matters are allegations unless a ruling is cited.
"""

HEADER = """# Mass-market workout app publishers — dossiers

As of 11 December 2026. Companion to `research_notes/Gym workout apps store research/21_profiles_massmarket_publishers.md`.

**Labels.** [SR] store-reported (App Store or Google Play listing, developer page or chart, read 11 Dec 2026) · [CS] company-stated ·
[3P: name] third-party estimate · [REP] press-reported · [O] own observation of a public page · [INF] own inference.
Complaints and legal matters are reported as allegations with their status. "Not found" means looked for and not verified.

**How the store data was read.** Google Play: developer pages and listing details through `google-play-scraper` (US storefront;
`maxInstalls` is a lifetime worldwide counter, the rating count is worldwide). App Store: iTunes Lookup by developer id
(US storefront; rating counts are US only) and the public listing page (in-app purchases, last 25 versions, privacy labels, languages).
Scripts: `scripts/mm_*.py`, `scripts/mm_02_fetch_play.mjs`. Tables: `profiles/massmarket_*.csv` (list at the end).

## 1. Segment overview

- **App Store universe**: {ios_mm_apps} apps classified `massmarket_home_workout` with {ios_mm_ratings} US ratings in total; the ten largest hold 64.5% of those
  ratings; 509 developers, the top five (Fast Builder, BetterMe, Leap Health, Enerjoy, Welltech) hold 59.8%; 38% of the apps were updated in the
  last 90 days and 35% not for two years. [SR; own calculation from `ios/ios_universe.csv`]
- **Google Play universe**: {gp_mm_apps} apps with {gp_mm_installs} max installs; Leap Fitness Group alone 68.8% (13 apps), Simple Design 8.7%, Welltech 4.8%,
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
- **Gym keywords (US, 41 keywords, 11 Dec 2026)**: the core mass-market set holds {as_us[core]} of {as_us[slots]} App Store top-10 slots and {gp_us[core]} of {gp_us[slots]}
  Google Play slots; rank 1 on {as_us[r1core]} App Store and {gp_us[r1core]} Google Play keywords. [own calculation, section 3]
"""

MACHINE = """## 2. How the machine works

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
"""

A_ORDER = ["leap", "welltech", "betterme", "amo", "enerjoy", "fitness22", "nextvision", "fastbuilder", "perigee", "bendingspoons", "fitify", "vgfit", "simple"]

A_TEXT = {
    "leap": dict(
        title="Leap Fitness Group (Leap Health on the App Store) — with Simple Design Ltd. and EZ Health as look-alike portfolios",
        keys=["leap", "simpledesign", "ezhealth"], flag_keys=["leap"], gp_limit=16, ios_limit=12,
        identity="""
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
""",
        body="""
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
""",
    ),
    "welltech": dict(
        title="Welltech (Muscle Booster, FitCoach, Yoga-Go, WalkFit)",
        identity="""
**Identity and ownership.** WELLTECH APPS LIMITED on both stores, developer country Cyprus [SR]. Offices in Limassol, Kyiv, Warsaw and Barcelona
[3P: [DOU](https://jobs.dou.ua/companies/welltech/)]. Private; no outside funding found [note 05]. The site states "3+" products, "27M" subscriptions, "10+" years
and "500+ wellmakers" [CS, [welltech.com](https://welltech.com/)]; DOU lists 200–800 specialists and reported about 80 redundancies on 7 Mar 2025 [3P / REP].
A link to the Genesis group is not confirmed by any source read.
""",
        body="""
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
""",
    ),
    "betterme": dict(
        title="BetterMe",
        identity="""
**Identity and ownership.** BetterMe Limited on both stores, developer country Cyprus [SR]. Founded in Kyiv in 2017 by Victoria Repa; headquarters Paphos,
Cyprus; 800 employees [3P: [Wikipedia](https://en.wikipedia.org/wiki/BetterMe), citing WomenTech 2025]; about 989 [3P: Revelio Labs, Mar 2026, in note 05].
Genesis invested $5 million at the start, BetterMe separated operationally in 2019 and has taken no outside investment since; the beneficial owner was reported
as BetterMe Business Holdings Corp (British Virgin Islands); Horizon Capital and Genesis sat on the board [REP:
[Forbes Ukraine, 20 Dec 2022](https://forbes.ua/innovations/independentme-viktoriya-repa-pid-krilom-genesis-pobuduvala-odin-z-nayvidomishikh-startapiv-ukraini-chi-zmozhe-vona-dotyagnuti-yogo-do-statusu-edinoroga-20122022-10571),
partly citing BetterMe's press office]. BetterMe is not named in the FTC's June 2026 complaint against Genesis Tech-linked companies.
""",
        body="""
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
""",
    ),
    "amo": dict(
        title="AMO / AmoApps (MadMuscles, Harna, Unimeal)",
        identity="""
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
""",
        body="""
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
""",
    ),
    "enerjoy": dict(
        title="Enerjoy (JustFit, ShutEye, Me+, Eato)",
        identity="""
**Identity and ownership.** ENERJOY PTE. LTD., Singapore: "Leading Singapore Wellness App Developer", "A leading wellness app development studio", copyright
"2019–2026" [CS, [enerjoy.life](https://www.enerjoy.life/)]; JustFit's terms are governed by Singapore law [CS]. Owners, founders, headcount and funding: not found.
""",
        body="""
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
""",
    ),
    "fitness22": dict(
        title="Fitness22 (Gymverse, formerly \"Gym Workout Planner & Tracker\")",
        identity="""
**Identity and ownership.** FITNESS22 LTD, Petah Tikva, Israel; founded 2011, formerly Clear Sky Apps; 35 staff; no funding listed [3P: Startupim, in note 05].
"We Create the World's Smartest Fitness Apps"; 92M downloads, 2.4M five-star reviews, 11.4M fitness plans; downloads by region: North America 14.8M,
Europe 7.7M, Asia 3.1M [CS, [fitness22.com](https://www.fitness22.com/)].
""",
        body="""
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
""",
    ),
    "nextvision": dict(
        title="Next Vision Limited (LazyFit, MuscleFit, Calo)",
        identity="""
**Identity and ownership.** Next Vision Limited on both stores; Play developer country Hong Kong [SR]. Its site presents AI nature-identifier apps (Picture
Insect, Picture Bird, Picture Mushroom) under "Copyright © 2020 the Next Vision Limited LLC" and does not mention fitness [CS,
[thevisionext.com](https://www.thevisionext.com/)]. The same accounts publish CoinSnap (315K US ratings) and Rock Identifier [SR]. Parent, founders, headcount:
not found.
""",
        body="""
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
""",
    ),
    "fastbuilder": dict(
        title="Fast Builder Limited / 7M Fitness (Workout for Women: Home & Gym; 7 Minute Workout)",
        identity="""
**Identity and ownership.** App Store seller Fast Builder Limited; listings carry "© 7M Fitness Inc." [SR]. Site "7M Fitness", footer "7M fitness Inc." [CS,
[7mfitness.com](https://7mfitness.com)]. The Google Play twin is the account "7M Limited", developer country Hong Kong, package prefix `net.workoutinc` [SR];
treating the two as one publisher rests on the shared 7M brand and website. Owner and headcount: not found.
""",
        body="""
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
""",
    ),
    "perigee": dict(
        title="Perigee (Seven: 7 Minute Workout)",
        identity="""
**Identity and ownership.** Perigee AB, Malmö, Sweden: "Making apps for life"; products Seven, Cycles (period tracker) and Halo (journal), sold together as
"The Bundle" [CS, [perigee.se](https://www.perigee.se/)]. Owners, investors and headcount: not stated.
""",
        body="""
**Monetisation.** Freemium with the "7 Club" membership: monthly $9.99 and annual $79.99; further items at $4.99, $6.99, $39.99 and $59.99 whose periods are not
labelled; single workout packs $9.99 [SR]. No ads [SR].

**Acquisition.** Brand, long store history (2013) and Apple Watch ("Award Winning Watch App", standalone) [CS, [seven.app](https://seven.app)]. No web funnel found.

**Localisation and cadence.** 8 listing languages; 25 versions between 11 May and 1 Dec 2026 (median gap 7 days) [SR].

**Charts.** Germany App Store grossing #70; no US top-100 position [SR].

**Gym offer.** None: seven-minute bodyweight circuits, a choice of 12 instructors, challenges with friends [CS].

**Revenue.** "over 30 million" users and 4.7 from "Over 600K ratings" [CS]; about $50K a month on the App Store [3P: Adapty library].

**Reputation.** App Store 4.77 from 138,210 US ratings (0.9% one-star); Google Play 4.51 from 122K (5.0%) [SR]. No legal action found.
""",
    ),
    "bendingspoons": dict(
        title="Bending Spoons (30 Day Fitness – Home Workout)",
        identity="""
**Identity and ownership.** The App Store seller is Mosaic S.r.l.; the listing's copyright line reads "© Bending Spoons Operations S.p.A." and its website is on
`bendingspoonsapps.com`, which redirects to bendingspoons.com [SR, [listing](https://apps.apple.com/us/app/id1099771240)]. That confirms the link the first-wave
notes left open. Bending Spoons S.p.A. (Milan) listed on Nasdaq on 1 July 2026; 2025 revenue $1.31B; about 620 core staff [REP, in note 05]. The Mosaic S.r.l.
account holds 47 apps (weather, translation, scanner and photo tools); eight are Health & Fitness with 171K US ratings in total [SR].
""",
        body="""
**Monetisation.** Weekly premium $4.99 and content packs at $0.99–$4.99; a "Weekly Bundle with Free Trial" on the AU and UK lists [SR, note 04].

**Status.** Maintenance mode: two versions in the last 365 days, last update 30 March 2026; 58,580 US ratings at 4.28 with 12.0% one-star — the weakest rating
profile among the A-list flagships [SR]. No chart position and no top-10 gym keyword [SR]. Google Play: not found (`com.bendingspoons.thirtydayfitness` returned
404 and store search did not return the app); the Play app named "30 Day Fitness Challenge" belongs to Leap [SR].

**Gym offer.** None (30-day home challenges).

**Revenue.** Not found for this app.

**Reputation and legal status.** Nothing specific to 30 Day Fitness found.
""",
    ),
    "fitify": dict(
        title="Fitify",
        identity="""
**Identity and ownership.** Fitify Workouts s.r.o. (App Store seller; Play developer country Czechia) plus a second Play account, "Fitify Apps", with ten
single-equipment apps (kettlebell, resistance bands, TRX-style, BOSU) [SR]. "Join more than 20 million success stories" [CS,
[gofitify.com](https://gofitify.com/)]. Founders, headcount, funding: not found.
""",
        body="""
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
""",
    ),
    "vgfit": dict(
        title="VGFIT (Fitness & Bodybuilding, ProFit, Shapy)",
        identity="""
**Identity and ownership.** VGFIT LLC on both stores; Play developer country United States [SR]. The site lists seven apps and no company facts ("A Striking Way
To Progress") [CS, [vgfit.com](https://vgfit.com/)]. Founders, city, headcount: not found.
""",
        body="""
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
""",
    ),
    "simple": dict(
        title="Simple (Simple: AI Weight Loss Coach)",
        identity="""
**Identity and ownership.** App Store seller AM APPS LTD with the copyright line "© Simple.Life Apps Inc"; Google Play developer Simple.Life Apps Inc, United
States [SR]. A Google Play account named AM APPS LTD (Cyprus) publishes one app, DayClass (released 30 May 2026) [SR]. Launched in 2019 by Mike Prytkov, founder
and CEO; $35M Series B led by HartBeat Ventures with Liquidity, $45M raised in total [REP:
[TechCrunch, 1 Oct 2025](https://techcrunch.com/2025/10/01/kevin-harts-vc-firm-leads-35m-series-b-for-weight-loss-app-simple/)]; Palta's founder is quoted as "an
early investor in Simple" [CS: [release, 9 Oct 2025](https://tools.prnewswire.com/en-us/live/20813/release/20251009EN92272)]. Headcount "180 employees across 27
countries" appears only in secondary coverage [unverified].
""",
        body="""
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
""",
    ),
}

B_TEXT = """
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
"""

OTHER_TIER1_INTRO = """
Tier-1 `massmarket_home_workout` apps in `ios_universe.csv` or `gp_universe.csv` that are not profiled above, plus the sister portfolios discussed under Leap.
Several of the Google Play entries are 2026 releases that reached a top free chart within four months on ads alone (Chair Workout at Home, BLUEBASE,
Philippines: US free #3 and Canada #1 on about 1.4K ratings). All figures [SR], 11 Dec 2026.
"""

FOOTER = """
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
"""
