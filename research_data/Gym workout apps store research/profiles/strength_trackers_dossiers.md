# Strength-training tracker apps: competitor dossiers

Segment: logging-first gym apps ("strength trackers") on the App Store and Google Play.
State as of **11 December 2026**. Part of the gym workout apps store research; the condensed version is in
`research_notes/Gym workout apps store research/18_profiles_strength_trackers.md`.

## How to read this file

**Labels on every figure**

- **[S]** store-reported: App Store or Google Play listing data, collected 11 Dec 2026.
- **[C]** company-stated: the publisher's own site, store description or release notes. Marketing counts are not audited.
- **[T: name]** third-party estimate; the estimator is named. Treat revenue estimates as order of magnitude at best (note 11 shows 4x gaps against founder-stated figures).
- **[I]** my own inference or calculation.
- "not found" means I looked and could not verify it.

**Where the store numbers come from**

| Short name | File or page | What it holds |
|---|---|---|
| iOS dataset | `DATA/ios/ios_apps_master_full.json.gz`, `DATA/ios/ios_universe.csv` | US and AU/GB/CA/DE rating counts, chart ranks, keyword ranks on 67 keywords, release and update dates, descriptions |
| Play dataset | `DATA/android/gp_apps_master.json`, `DATA/android/gp_universe.csv` | Installs (exact `max_installs` and display band), ratings, score, histogram, chart and keyword ranks, descriptions |
| App Store page | `https://apps.apple.com/{us,au,gb}/app/id{ID}`; parsed into `DATA/profiles/strength_trackers_appstore_pages.csv` | Subtitle, platforms, in-app purchase list, rating histogram, privacy labels, in-app events |
| Version history | `DATA/profiles/strength_trackers_version_history.csv` | Latest 25 App Store versions per app with dates and release notes (873 rows, 35 apps) |
| Comparison | `DATA/profiles/strength_trackers_comparison.csv` | One row per app (85 apps), 59 columns |
| Review tables | `DATA/reviews/trackers/*.csv` and `app_dossiers_trackers.md` (review-mining job, note 14) | Written-review statistics for 17 trackers: averages by period, themes, signals, switching statements, feature requests, dated incidents. Reformatted for this file by `DATA/scripts/profiles_strength_05_review_lines.py` |
| Notes 01-11 | `research_notes/Gym workout apps store research/` | First-wave research; cited as "note 04" and so on |

DATA = `/home/user/Workout-app/research_data/Gym workout apps store research`. App Store pages for the 14 deep-profile apps were read in the US, AU and GB storefronts; the brief-profile apps in the US storefront only. Australian prices are the Australian App Store's in-app purchase list. Google Play rating counts are worldwide; App Store rating counts are per storefront.

**Limits.** App Store in-app purchase lists show at most ten products, mix current, promotional and legacy items, and carry no duration, so some monthly/annual assignments are inferred from product names. The App Store shows only the latest 25 versions, which covers 4.5 months for Hevy and 17 months for Strong. hevyapp.com and macrofactor.com refused the fetch tool and were read with one plain request each. Reddit was unreachable, so user voice comes from note 06 (Hacker News, Lemmy, vendor-relayed Reddit quotes), note 07 (reviewer roundups), the reviews Apple features on each listing page and, added last, the review-mining job's tables for 17 of the apps (Part 5 explains how to read them). That job finished its tables and its note 14 while this file was being completed; its own write-up takes precedence where figures differ. Five of six permitted web searches were used. The universe files were still being updated by other jobs; counts are as read at about 08:30 UTC on 11 Dec 2026.

---

# Part 1. Segment overview

## 1.1 Size and concentration

- The iOS universe holds **1,492 strength trackers** (9 tier 1, 47 tier 2, 1,436 tier 3) with 628,207 US ratings between them [S, `ios/ios_universe.csv`]. Strong, Hevy and Liftoff hold 51.6% of those ratings, the top five 71.4% and the top ten 81.5% [I, same file].
- Only 41 iOS trackers have 1,000 or more US ratings and 678 have none [I, same file].
- 1,004 of the 1,492 were released in 2026 and 163 in 2025. Of those 1,167 newcomers, four have passed 1,000 US ratings: Symmetry (7,436), MacroFactor Workouts (5,181), Befit (3,124) and Liftly (1,217) [S/I, same file].
- Google Play holds 127 trackers with 79.3 million installs in total; the top five (BG.Studio's tracker, Gym WP, JEFIT, Hevy, Lyfta) hold 57.5% and the top ten 78.1% [S/I, `android/gp_universe.csv`]. 15% carry ads and 78% sell in-app purchases [I, same file].
- Chart presence, US Health & Fitness, 11 Dec 2026 [S, iOS and Play datasets]: Hevy #25 free and #34 grossing on iOS, #46 free and #20 grossing on Play; Liftoff #33 / #36 on iOS, #28 / #45 on Play; Lyfta #44 free on iOS, #31 / #40 on Play; Strong #55 grossing on iOS and #77 on Play; Symmetry #72 / #99 on iOS and #91 / #148 on Play. No other tracker appears on the US iOS Health & Fitness charts in the dataset.
- Australia [S, same datasets and `https://apps.apple.com/au/app/id1458862350`]: Hevy #9 free and #18 grossing on iOS, #12 / #14 on Play; Lyfta #25 free on iOS, #8 free and #15 grossing on Play; Liftoff #35 free and #36 grossing on iOS; Strong #32 grossing on iOS, #48 on Play.
- Search, US App Store, 67 tracked keywords [S, iOS dataset]: Strong is in the top 10 for 34, Hevy 28, JEFIT 13, RepCount 13, Liftoff 11, Stronger 6, StrongLifts 5, GymBook 5. On Google Play: Hevy 36, Strong 18, Lyfta 17, RepCount 13, JEFIT 12, FitNotes 12 [S, Play dataset].

## 1.2 Positioning map

Two questions separate these apps: who decides what you lift, and whether the product is a private utility or a social game. Placement is my reading of listings and sites [I]; sources are in each dossier.

| | Solo utility | Social or gamified |
|---|---|---|
| **You bring the plan (pure log)** | Strong, RepCount, FitNotes, Setgraph, GymBook, HeavySet, Iron, Gym Day | Hevy (free tier), Lyfta |
| **You pick a program, the app progresses it** | StrongLifts 5x5, Liftosaur, Gym WP, StrengthLog (programs) | Boostcamp (community since Jul 2026), StrengthLog (friends since Oct 2026) |
| **The app writes the plan and sets the loads** | Alpha Progression, MacroFactor Workouts, JEFIT Elite, Hevy Trainer (Pro), Gravitus Pro, Stronger | Liftoff (plans since Nov 2026), Symmetry, Logr |

Price overlay (US list prices, sources in section 1.4): the pure-log row mostly sells at $0-$5 a month with lifetime options (Setgraph and Lyfta sit near $10); the bottom row sells at $12-$15 a month with no lifetime option. Hevy is the exception that covers all three rows at $2.99.

Movement during 2026 [S, version histories]: Hevy, Boostcamp, Liftoff, Setgraph, Gravitus, Stronger and My Workout Plan all moved down the table by adding generated plans or automatic progression; Boostcamp, StrengthLog and Liftosaur moved right by adding friends. Strong, RepCount and FitNotes did not move.

## 1.3 Table stakes versus differentiators

**Table stakes** (present in nearly every deep-profile app; a new app without them will be marked down):

- Previous weights and reps prefilled next to each set; one-tap completion.
- Automatic rest timer, now on the Lock Screen and Dynamic Island: Strong added it on 12 Aug 2026, Alpha Progression on 23 Apr 2026, MacroFactor Workouts on 12 May 2026 [S, version histories]; RepCount, Setgraph, Boostcamp, Hevy and Gravitus already list it [S, store descriptions in the iOS dataset].
- Set types (warm-up, drop, failure), supersets, RPE or RIR, notes per exercise.
- Custom exercises, routines or templates, an exercise library with video or animation (Strong, Hevy, JEFIT 1,400+, Lyfta 5,000+, Alpha Progression 795, StrengthLog 600+, MacroFactor Workouts 900+) [C, sites cited in the dossiers].
- Personal records, estimated 1RM, progress charts (charts are the most common paywalled item), body measurements and progress photos.
- Cloud account and sync, Apple Health and Health Connect, CSV export somewhere in the product.
- Plate calculator and warm-up calculator (often paid).
- A December year-in-review: JEFIT, Hevy, Liftoff, Lyfta, Symmetry, Boostcamp, StrengthLog and Gym WP all ship one [S, version histories and App Store in-app events].
- Adaptation to iOS 26/27 Liquid Glass and to the foldable "iPhone Duo" within weeks (Hevy, JEFIT, Setgraph, RepCount, StrengthLog, Liftosaur, Gymaholic) [S, version histories].

**Differentiators in December 2026** (who has them):

| Capability | Has it | Notably lacks it (none listed) |
|---|---|---|
| Generated plan plus per-set load recommendations | Alpha Progression, MacroFactor Workouts, JEFIT Elite, Hevy Trainer, Symmetry Pro, Boostcamp Pro, Liftoff, Setgraph, Stronger, Gravitus | Strong, RepCount, FitNotes |
| Ranks or strength score against other lifters | Liftoff, Symmetry, Stronger, Logr, Liftly, StrengthLog (Strength Levels), Boostcamp (Strength Score), Hevy (Strength Level, partial), Gravitus, Lyfta Premium | Strong, RepCount, Alpha Progression, MacroFactor Workouts |
| Social graph and feed | Hevy, Liftoff, Symmetry, Lyfta, Boostcamp (2026), StrengthLog (2026, capped at 25 friends), Liftosaur (2026) | Strong, RepCount, Alpha Progression, MacroFactor Workouts, FitNotes |
| Assistant connectors (MCP) | Hevy (ChatGPT, Claude), JEFIT (Claude, ChatGPT), StrengthLog (Premium), Liftosaur | all others |
| Apple Watch app | Strong, Hevy, JEFIT, Lyfta, Setgraph, StrongLifts, StrengthLog, Liftoff (Sep 2026), Boostcamp (Dec 2026), Gym Day (Nov 2026) | RepCount, Alpha Progression, MacroFactor Workouts, Symmetry |
| Wear OS app | Hevy, Strong, JEFIT, Lyfta, StrengthLog, GymUp, My Workout Plan | Liftoff, Boostcamp, StrongLifts, FitNotes |
| Web app | Hevy, JEFIT, Lyfta, Liftosaur | Strong, Liftoff, Symmetry, Alpha Progression |
| Large free program library | Boostcamp (14,000+), StrengthLog (200+), JEFIT, Lyfta, Hevy | Strong, RepCount |
| Lifetime or one-time purchase | Strong $99.99, Hevy $74.99, Setgraph $199.99, Lyfta $149, Liftosaur $99.99, Gym Day $79.99, GymBook $22.99, HeavySet $19.99 | JEFIT, Liftoff, Boostcamp, Alpha Progression, StrengthLog, MacroFactor Workouts, Symmetry |
| Nutrition inside the tracker | Liftoff (Calorie Lens), Arrow, BurnFit; MacroFactor as a bundle | most |
| Coach or trainer product alongside | Hevy Coach, Lyfta Coach, JEFIT ("Coach" listed on site), Befit Coach | Strong, RepCount |

Sources: version histories, store descriptions and the official sites cited per app in Part 2.

## 1.4 Pricing norms

- Deep-profile apps, US list prices [S/C, rows in Part 2]: the median of the 13 paid apps is **about $12 a month and $59.99 a year** [I; the monthly median is $11.99 or $12.99 depending on which Lyfta price point is taken]. Two apps sit far below it and own the largest audiences: Hevy at $2.99 / $23.99 / $74.99 lifetime and Strong at $4.99 / $29.99 / $99.99 lifetime. RepCount matches Strong at $4.99 / $29.99.
- Entrants since 2022 price higher: Lyfta $9.99-$12.99 / $49.99-$59.99, Liftoff $12.99-$14.99 / $79.99, Symmetry $14.99 / $49.99-$59.99, Logr $12.99 / $39.99, MacroFactor Workouts $11.99 / $71.99 [S, App Store pages].
- The dearest logger is StrengthLog at $16.90 / $109.00, with the most generous free tier [S, `https://apps.apple.com/us/app/id1434229662`].
- Lifetime options sit with logging-first products (Strong, Hevy, Setgraph, Lyfta, Liftosaur, Gym Day, GymBook, HeavySet). None of the apps built around prescribing loads (Alpha Progression, MacroFactor Workouts, JEFIT, Liftoff, Symmetry, Boostcamp) sells one. StrongLifts replaced lifetime with a "5 Years" product at $199.99-$239.99 [S, `https://apps.apple.com/us/app/id488580022`; note 04].
- Free-tier design falls into four patterns: usage caps (Strong 3 routines; Hevy 4 routines, 7 custom exercises, 3 months of graphs; JEFIT 7 custom exercises, 2 plans, 14 days of stats; StrengthLog 5 programs); unlimited logging with analytics paid (RepCount, Lyfta, Alpha Progression, Boostcamp); fully free (FitNotes, Iron, Stacked); and no free tier (StrongLifts, MacroFactor Workouts). StrongLifts' reviewers date its move to subscription-only to August 2025 on Android and January 2026 on iOS, and its written reviews collapsed afterwards (section 2.9).
- Trials: 7 days on the annual plan (Boostcamp, StrongLifts, MacroFactor Workouts, RepCount iOS) or 14 days (Lyfta, Alpha Progression, StrengthLog). Hevy and Strong state none.
- Australia: the App Store price numeral runs about 1.5x the US numeral for the same product. Examples: Strong A$7.49 / A$44.99 / A$149.99; Hevy A$4.99 / A$38.99 / A$119.99; JEFIT A$19.49 / A$99.99-105.99; Alpha Progression A$19.99 / A$119.99; StrengthLog A$24.90 / A$159.00; MacroFactor Workouts A$19.99 / A$99.99 [S, Australian App Store pages, e.g. `https://apps.apple.com/au/app/id464254577`]. Setgraph is the exception at A$9.99 / A$59.99, the same numerals as in the US.
- Price testing is visible in the product lists of the newer apps: Symmetry lists annual products at $34.99, $49.99 and $59.99 plus a $6.99 weekly plan; Logr lists "Exit Offer" products at $19.99-$24.99 a year; Stronger lists annual products from $29.99 to $69.99; Liftoff lists ten unlabelled "Liftoff Pro" items from $3.99 to $79.99 [S, App Store pages]. Hevy says its "prices stay the same" [C, `https://www.hevyapp.com/community-updates/october-26/`].

## 1.5 Where the segment is heading

1. **Loggers are turning into coaches.** In 2026 Hevy shipped Trainer (announced 18 Feb 2026), JEFIT its Adaptive Plan, Boostcamp AI program creation (14 Mar), Auto Progression (2 Oct) and Smart Workouts (2 Dec), Liftoff a plan builder (27 Nov), Gravitus auto-progressing programs (2 Oct), Stronger a coached-plan rebuild (24 Nov), My Workout Plan AI plans (11 Dec) and Gymaholic an on-device generator (14 Sep) [S, version histories; C, `https://www.hevyapp.com/announcing-hevy-trainer/`].
2. **"Rules, not AI" has become a selling point.** Hevy: Trainer "is grounded in training science and uses no AI, so it doesn't make things up" [C, `https://www.hevyapp.com/community-updates/october-26/`]. MacroFactor: "rule-based logic, not generative AI" [C, `https://macrofactor.com/workouts/`]. JEFIT, Symmetry, Setgraph and Boostcamp use the AI label instead.
3. **The language model sits outside the app.** Hevy: "it's better to let you connect Hevy to the AI you already use" [C, same update]. JEFIT added Claude on 26 Nov and ChatGPT on 3 Dec 2026; StrengthLog added read-only MCP on 19 Oct and optional calendar write access on 24 Nov 2026 [S, version histories]. Reviewers reward it: 49 US reviews of Hevy name an AI assistant in November-December 2026 and the Hevy reviews that name one average 4.7 stars, while JEFIT, Stronger and Symmetry draw complaints about AI pop-ups and AI-broken updates [S, the review job's count and reading, note 14].
4. **Ranks spread from Liftoff to everyone.** After Liftoff (2023) and Symmetry (2025), StrengthLog added Strength Levels (17 Feb 2026), Stronger 18 ranks (24 Nov 2026), Logr launched with ranks (Sep 2026), and Hevy is "expanding" Strength Level [S, version histories; C, Hevy update].
5. **Social is being added carefully.** StrengthLog caps friends at 25 with no public profiles: "We're not building an influencer platform" [S, version 9.1 notes]. Hevy added gym profiles with leaderboards on 28 Oct 2026 and tells users who dislike social they can stay private [S; C].
6. **Wrist and lock screen.** Liftoff (8 Sep), Gym Day (3 Nov) and Boostcamp (2 Dec) shipped first Apple Watch apps in 2026; StrongLifts and Hevy rebuilt theirs [S, version histories].
7. **Adjacent expansion.** Nutrition (Liftoff Calorie Lens, Arrow Nutrition 13 Nov 2026), stretching (Gym Day, FitHero's FlexHero), coach back-offices (Hevy Coach, Lyfta Coach) and second consumer apps (Boostcamp's "Coach OS" plan app, Aug 2025) [S, listings and version histories].
8. **Localisation as growth.** Alpha Progression went from two to 13 app languages between June and September 2026; Hevy added Arabic, Hindi, Polish and Catalan; Lyfta lists 37 languages [S, version histories and App Store pages; C, Hevy update].
9. **A flood of small trackers.** Two-thirds of the iOS universe's trackers were released in 2026 and almost none have an audience (section 1.1), consistent with note 11's finding that AI coding has collapsed build cost.

## 1.6 Gaps nobody serves well

All points are my inference from the evidence cited.

1. **Editable automatic progression with fast logging and a real watch app.** Note 06 names this as the gap users describe most. Liftosaur has the progression but a "clunky" UI; Strong has speed and no progression; Hevy Trainer and MacroFactor progress their own plans, not the user's rules.
2. **A trustworthy free tier on iPhone.** Paywalled charts and routine caps are the main reason people leave apps (note 06). Android has FitNotes (free, 4.2M installs); iPhone has no equivalent with scale. Iron, a free, account-less app with no developer release since 2022, still ranks #3 for "gym tracker" and #8 for "workout tracker" in the US App Store [S, iOS dataset].
3. **Android quality from iOS-first brands.** Strong scores 4.28 on Play against 4.86 on iOS, StrongLifts 4.17 against 4.85, Setgraph 3.97 against 4.72 [S, both datasets]. Hevy (4.88) and Lyfta (4.73) took the Android share.
4. **Watch support beyond Apple.** Five deep-profile apps have Wear OS; none lists Garmin. Note 06 records Garmin and Amazfit owners logging twice.
5. **History you can move.** MacroFactor Workouts "cannot import past workout data from other apps" [C]; Boostcamp users cite missing export (note 06); a Lyfta user reverse-engineered the app to reach his data (note 06). Symmetry, Liftoff and Gript import competitor exports as an acquisition tactic.
6. **Plans that bend.** Missed sessions, illness and every-other-day schedules are poorly handled (note 06); JEFIT's "bridge week" and break screens (Nov 2026) and Hevy's one-session swaps (Jul 2026) are first attempts [S, version histories; C].
7. **Explaining the recommendation.** Rule-based progression is sold as trustworthy, but only JEFIT states why an exercise was swapped ("injury, difficulty, or equipment", 21 Sep 2026) [S, version history]. Note 08 flags explanation as the open quality gap.
8. **Beginners who are not gamers.** The beginner-facing entrants (Liftoff, Symmetry, Logr) lead with ranks and streaks; note 06 finds streaks are almost never requested and that beginners ask for direction and a free tier.

**Check against store reviews** [S, computed by the review-mining job; see Part 5]. Across 17 trackers the most frequent requests in 21,355 reviews are cheaper or more free features (484), a program or template library (266), equipment variants or unilateral logging (218), a watch app (190), exercise videos or instructions (175), a rest timer (173), more or custom exercises (173). That supports gaps 2 and 4. Automatic progression is requested in 49 reviews, export or backup in 48 and import from another app in 28, so gaps 1 and 5 are voiced mainly in the enthusiast forums behind note 06, not by the average reviewer [I].

---

# Part 2. Deep profiles (A-list)

Each dossier uses the same order: snapshot, positioning, platforms, pricing, features, scale, company, growth, 2025-2026 trajectory, strengths and weaknesses, threat and lesson. Store figures are as of 11 Dec 2026.

## 2.1 Strong

**Snapshot**

| Item | Value | Label and source |
|---|---|---|
| Listing | "Strong Workout Tracker Gym Log", subtitle "Strength Training Planner" | [S] [App Store](https://apps.apple.com/us/app/id464254577), [Google Play](https://play.google.com/store/apps/details?id=io.strongapp.strong) |
| iOS ratings | US 108,575 at 4.86 (90.6% five-star, 0.9% one-star); AU 13,420; GB 23,932; CA 13,032 | [S] iOS dataset; App Store page |
| Google Play | 4,376,401 installs (band 1M+); 42,823 ratings at 4.28; 9.6% one-star | [S] Play dataset |
| Charts | iOS grossing: US #55, GB #31, AU #32, CA #62, DE #67; no free-chart position. Play grossing: US #77, GB #55, AU #48, CA #50, DE #83 | [S] both datasets |
| Search | iOS US top 10 for 34 of 67 keywords; #1 for "workout tracker", "gym tracker", "gym log", "workout log", "training log", "workout journal", "weightlifting tracker". Play US top 10 for 18 | [S] both datasets |
| Dates | iOS release 15 Sep 2011, last update 8 Dec 2026 (v6.6.1). Android release 9 Apr 2017, last update 4 Dec 2026 (v6.3.1) | [S] both datasets |
| Release pace | 25 iOS versions between 16 Jul 2025 and 8 Dec 2026: one every 21 days; 3 in the last 90 days | [I] version history |

**Positioning and target user.** "Think less. Lift more. Strong is the simplest, most intuitive workout tracking experience" and "Workout. Notebook. Reinvented." [C, [strong.app](https://www.strong.app/)]. The store text says it "doesn't bog you down with distractions and unnecessary gimmicks" and is "optimized for a progressive barbell routine such as Starting Strength or StrongLifts 5x5" [C, iOS dataset description]. The buyer is a lifter who already has a routine; BarBend labels it "Best Weightlifting App for Experienced Weightlifters" and Zapier calls it "not the most beginner-friendly" (note 07, R01 and R08).

**Platforms.** iPhone and Apple Watch (the App Store page lists phone and watch only; no iPad screenshots) [S]. Android, with a Wear OS app arriving in "Strong 6.3" [S, Play "What's new" text in the Play dataset]. The site says "Strong is available on iPhone, Android, and Apple Watch" and mentions no web app [C].

**Pricing and free tier.**

- Free: unlimited workouts, three custom routines [C, store description]. PRO adds unlimited templates, body-part measurements, all charts, plate calculator, warm-up calculator, custom icons and themes [C, [help centre](https://help.strongapp.io/article/132-strong-pro), article dated 19 May 2021].
- US [S, App Store page]: $4.99 a month, $29.99 a year, $19.99 for six months, $99.99 "Strong PRO Forever". The list also shows $3.99, $23.99 and $79.99 items; whether these are promotions or legacy products is not verified.
- Australia [S, [AU page](https://apps.apple.com/au/app/id464254577)]: A$7.49 a month, A$44.99 a year (also A$45.99), A$27.49 for six months, A$149.99 forever; lower points A$5.49, A$32.99, A$129.99.
- Trial: not stated ("free trial period, if offered"). Purchases cannot be shared through Family Sharing [C, store description].

**Features and differentiators.**

- Core [C, store description]: Apple Watch app that logs "with or without your iPhone", automatic countdown timer, warm-up, failure and drop-set tags, supersets, volume and 1RM graphs, cloud sync, body measurements, warm-up and plate calculators, progress pictures, CSV export.
- AI and programming: none. No plan generation, no automatic progression (note 08; nothing in 25 release notes).
- Content: exercise library "with a growing library of animated videos" [C]; no programs.
- Social: none beyond share links.
- Integrations and export: Apple Health, Siri Shortcuts, "3rd Party Integrations" [C, site]; Health Connect on Android and a legacy MyFitnessPal link [C, [help centre](https://help.strongapp.io/category/138-integrations)]; CSV export in the free tier, measurements export added 8 Sep 2025, CSV import on Android 6.3 [S, version history; Play dataset].
- Distinctive: the watch app and "Live Sync" between watch and phone; the forever purchase.

**Scale.** Company: "Trusted by over 5 million users worldwide", "30M+ workouts logged"; older variants on the same page say 3M and 15M, the iOS description says 1.2 million and the Play description 3,000,000 [C, site and store text]. Third party: about $100K a month in App Store purchases and about 50K downloads a month [T: Adapty Paywall Library band, Oct 2026, via note 03]. Site traffic 72.6K visits in Nov 2026 [T: Similarweb, via note 10].

**Company.** Strong Fitness PTE. Ltd. [C, site footer]; Google Play lists the developer in Singapore [S]. Maker Cameron Chow per a Product Hunt launch post (note 11); the iOS bundle ID is `com.cameronchow.Strong` [S, iOS dataset]. Staff, funding and revenue: not found; presumed bootstrapped (note 05).

**Growth.** Search incumbency and word of mouth. It ranks first for seven tracker keywords and second under "hevy" [S]. The site quotes The Verge, Lifehacker, The Guardian, CNET and CNBC [C]. There is no content programme: the sitemap lists five URLs (note 10). Paid activity and founder accounts: not found (note 10).

**2025-2026 trajectory** [S, version history unless stated].

- Strong 6.0 was in public beta on Android in November 2024 [C, [help article](https://help.strongapp.io/article/254-google-fit-health-connect-integration), dated 21 Nov 2024]; iOS was on 6.1.2 by July 2025.
- Review dates place the public rollout of version 6 on Android in February-March 2025 and show the US App Store on 6.0.x by late May 2025; both drew low ratings (see "Recent written reviews" below).
- 2025: fixes for slow record calculation, upload failures and CSV format; measurements export (8 Sep 2025).
- 2026: template search (19 Mar), exercise-search ranking (16 Apr), calendar and activity widgets (28 May), Live Activity and Dynamic Island rest timers (12 Aug), formatted notes and faster Live Sync (19 Nov).
- Four of the five releases between 23 February and 16 April 2026 carry a fix for Strong PRO not unlocking ("requiring restore purchases"); sign-in and sync fixes recur through December.
- Momentum: flat. Three releases in the last 90 days against Hevy's 16; no free-chart position in any of five storefronts; still grossing in all five.

**Strengths.**

- Speed and minimalism: recommended in 7 of 38 direct community threads for being "fast, minimal", with Apple Watch and CSV export (note 06).
- One-time purchase is praised: "you can one time purchase it and not pay a damn subscription for ever" (note 06).
- Reviewers: "easy templates, library with demos, great analytics (paid)" (Zapier, note 07); "fast logging, strongest Apple Watch integration" (Boostcamp's own comparison, note 07).
- 4.86 on 108,575 US ratings with 0.9% one-star [S].

**Weaknesses.**

- No guidance: "there's really not much instruction", 3/5 (BarBend, note 07); "no automatic recommendations" (Credihealth, note 07).
- The three-routine cap is the standard complaint (JEFIT's comparison, note 07; a featured UK review calls it forcing "a subscription to get something as medial as being able to save more than 3 workout routines" [S, [GB page](https://apps.apple.com/gb/app/id464254577), 2018]).
- Perceived neglect: it "hasn't been keeping up-to-date with iOS features like live activities" (note 06, July 2026; shipped a month later).
- Watch sync after the 6.x rebuild: a featured Australian review (10 Dec 2025, one star) says "watch and phone no longer sync properly" [S, [AU page](https://apps.apple.com/au/app/id464254577)].
- Android: 4.28 with 9.6% one-star and a version number three minor releases behind iOS [S].
- "$100+ for such a simple app feels excessive" (note 06).

**Recent written reviews** [S, review-mining job tables, store reviews collected 11 Dec 2026; how to read them: Part 5].

- Average, last 12 months: US App Store 3.85 (n=287) against a store average of 4.86; Google Play US 3.69 (n=190) against 4.28.
- Most-mentioned themes in 1-2-star reviews: App Store, bugs or crashes 54%, updates or redesign 54%, watch or wearables 45%, logging experience 43% (n=132); Google Play, price or paywall 32%, account or login 31%, bugs or crashes 27%, updates or redesign 27% (n=258).
- Signals well above the 17-app rate: reports of lost data in 2.7% of Google Play reviews (rate 0.5%); watch problems in 16.2% of App Store reviews (rate 3.6%); reports that an update broke something in 2.4% of App Store reviews (rate 1.0%).
- Low points flagged in 2025-2026: App Store, version 6.3.2 (Apr 2026, 10 reviews, average 2.60), version 6.0.3 (May 2025, 16 reviews, average 2.88); Google Play, the month of Mar 2025 (131 reviews, average 3.15), the month of Jul 2026 (16 reviews, average 3.12).
- Switching statements (number of reviews, all stores): towards it from JEFIT (4), a notes app or paper (4), Bodybuilding.com (2), Hevy (2); away from it to Hevy (17).
- Incidents and complaints in the reviews (the review job's reading: note 14 and `DATA/reviews/trackers/app_dossiers_trackers.md`): version 6 reached Android in February-March 2025 (187 reviews in two months against about 20 a month before; 39 of March's 131 are 1-2-star complaints about the update, log-in or lost data) and drew lag and rest-timer complaints on iOS in May-June 2025; the newest reviews of the Wear OS app (November 2026) are positive.

**Threat and lesson.** Threat: high in search, low in product [I]. Strong owns the exact phrases a new logger wants and converts them without a free-chart presence. Lesson: a narrow, fast product with a fair one-time price keeps users for a decade, but slow shipping let Hevy take the recommendation slot. Do not fight Strong on head terms; beat it on guidance, Android quality and visible momentum.

---

## 2.2 Hevy

**Snapshot**

| Item | Value | Label and source |
|---|---|---|
| Listing | "Hevy - Workout Tracker Gym Log", subtitle "Weight Lifting Routine Planner" | [S] [App Store](https://apps.apple.com/us/app/id1458862350), [Google Play](https://play.google.com/store/apps/details?id=com.hevy) |
| iOS ratings | US 108,325 at 4.92 (93.8% five-star, 0.2% one-star); AU 20,535; GB 33,373 | [S] iOS dataset; App Store page |
| Google Play | 9,120,035 installs (band 5M+); 300,387 ratings at 4.88; 0.5% one-star | [S] Play dataset |
| Charts | iOS free: US #25, GB #6, AU #9, CA #3, DE #15; grossing: US #34, GB #17, AU #18, CA #23, DE #34. Play free: US #46, AU #12; grossing: US #20, GB #14, AU #14, IN #12, BR #9 | [S] both datasets |
| Search | iOS US top 10 for 28 of 67 keywords (#1 "weight lifting", "progressive overload"; #2 on six generic tracker terms). Play US top 10 for 36 (#1 "workout tracker", "gym tracker", "workout planner") | [S] both datasets |
| Dates | iOS release 1 Jul 2019, last update 9 Dec 2026 (v3.4.2); Android updated the same day | [S] both datasets |
| Release pace | 25 iOS versions between 21 Jul and 9 Dec 2026: one every 6 days; 16 in the last 90 days | [I] version history |

**Positioning and target user.** "Hevy is a free workout tracker for iOS and Android. Build routines and track progress with friends" [C, [hevyapp.com](https://www.hevyapp.com/)]. The company describes "a hands-off approach. We don't tell athletes how to work out" and three pillars: logging, analytics, community [C, [About](https://www.hevyapp.com/about/)]. Its chief executive calls it "the Strava of weightlifting" (note 10). Target: anyone who lifts, from beginners (free library, Trainer) to veterans; it is the mainstream default in community threads (note 06).

**Platforms.** iPhone, iPad, Apple Watch and iMessage [S, App Store page]; Android and Wear OS [S, Play description]; web at hevy.com for routines and analysis [C, site]. A separate "Hevy Coach" app serves personal trainers [S, iOS dataset; C, site].

**Pricing and free tier.**

- Free, no ads: unlimited logging; Pro is needed "to store more than 4 routines, create more than 7 custom exercises, get more advanced analytics, and access Trainer" [C, [pricing comparison](https://www.hevyapp.com/hevy-pricing-comparison/), 14 Oct 2026]; graphs are limited to three months (note 04).
- US: $2.99 a month, $23.99 a year, $74.99 lifetime [C, site FAQ; S, App Store page, which also lists a $3.99 monthly item].
- Australia: A$4.99 a month (also A$6.49), A$38.99 a year, A$119.99 lifetime [S, [AU page](https://apps.apple.com/au/app/id1458862350)].
- Trial: none stated. UK students get 25% off the first payment on the web (note 04). "Our prices stay the same, and we keep investing in the Free plan too" [C, [October 2026 update](https://www.hevyapp.com/community-updates/october-26/)].

**Features and differentiators.**

- Core [C, store description]: logs weight, reps, duration and RPE; previous session shown per set; supersets, drop, warm-up and failure sets; automatic rest timers; graphs and PRs per exercise; offline use; calendars and streaks.
- Plans and AI: Hevy Trainer, in Pro at no extra price, "is an algorithm-based feature that creates workout programs based on your fitness goals, experience, available equipment, workout frequency, and time constraints" with automatic weight progression [C, [announcement](https://www.hevyapp.com/announcing-hevy-trainer/), 18 Feb 2026]. It "uses no AI, so it doesn't make things up" [C, October update]. The free program library stays free [C, announcement].
- Assistants: an official ChatGPT plugin and Claude connector run on Hevy's MCP; they read history and create or update routines, and "work with free Hevy and free ChatGPT/Claude accounts" [C, [Hevy MCP](https://www.hevyapp.com/hevy-mcp/)]. Finished workouts can be sent to ChatGPT or Claude [S, version 3.1.12, 3 Sep 2026].
- Social: feed, follows, likes and comments, leaderboards, routine copying, shareables; gym tagging (28 Aug 2026) and gym profiles with a gym feed and leaderboards (28 Oct 2026) [S, version history].
- Integrations and export: full-detail Strava sync since June 2026 [C, [July 2026 update](https://www.hevyapp.com/community-updates/july-26/)]; Apple Health, Health Connect; a public API for Pro users (note 08); Strong import (note 06).
- Distinctive: lowest price in the segment, the widest platform set, and a social graph that drives return visits (note 10).

**Scale.** Company: "More than 18 million athletes are on Hevy" and "675,000+ ratings" [C, site, Dec 2026]; "We just passed 17M lifters" [C, October 2026 update]; "15M+ lifters" and "112M+ workouts logged in 2025 alone" [C, App Store description]; "10+ million athletes" at the Trainer announcement [C, 18 Feb 2026]. Earlier: 1.5M users and $2M expected revenue in 2023; $160K monthly recurring revenue in 2024 (notes 05 and 11). Third party: $0.5-1M a month in store purchases and about 500K downloads a month [T: Adapty, Sep-Oct 2026, [page](https://adapty.io/paywall-library/hevy/)]; about $800K monthly recurring revenue [T: Systemaic, Jul 2026, unverified, note 05]. Site traffic 792.8K visits in Nov 2026, 73% from search [T: Similarweb, note 10].

**Company.** Hevy Studios S.L., Spain [S, App Store seller; C, site footer]. Founded 2019 by Guillem Ros (chief executive) and Desmond McNamee (chief technology officer), "developed remotely all over the world" [C, About]. Bootstrapped, founders 50/50 (note 05). The About page lists 28 people: 2 founders, 9 engineers, 5 product and design, 6 marketing, 3 support, 3 operations [C, About page, modified 2 Dec 2026; my count]. That is up from 9-10 in 2023 (note 05).

**Growth.** About 2M downloads on roughly $15K of ads by 2023, through follow-graph loops and store algorithms (note 10). Search content: 523 sitemap URLs including 125 exercise pages and competitor comparisons; third in the US for "best workout apps" [T: Semrush, note 10]. Localisation: 16 App Store languages, localised titles in Germany, Brazil and Japan (note 10); Arabic, Hindi, Polish and Catalan added in 2026 [C, October update]. An ambassador programme and affiliate programme are listed on the site [C]. "We monitor Reddit and in-app feedback closely" [C, July update].

**2025-2026 trajectory** [S, version history unless stated].

- Feb 2026: Trainer launched [C].
- Jun-Jul 2026: full-detail Strava sync; Liquid Glass and Material 3 redesign; full program view in Trainer.
- Aug 2026: injury management and program variety in Trainer; redesigned set row with RPE colour scale; gym tagging; female templates and more splits.
- Sep-Oct 2026: send workouts to ChatGPT and Claude; five new languages; rebuilt notes on three levels; custom workout keyboard [C, October update]; gym profiles.
- Nov-Dec 2026: Claude connector in settings; opt-out of usage analytics; yearly PRs; redesigned Apple Watch app; 120 Hz scrolling.
- Announced next: watch notes and videos, "new wearable platforms", more Strength Level exercises; single versus double weight logging deferred to 2027 [C, October update].
- Momentum: up. Top-25 free in five iOS storefronts, 0.2% one-star, weekly releases.

**Strengths.**

- Most recommended app in the readable community sample (8 threads): "polish, animations, free tier, Strong import, lifetime plan"; "Hevy lifetime membership (around $70 I think) was a great price" (note 06).
- Reviewer labels: "Best Free Weightlifting App" with setup 5/5 (BarBend); picked by Zapier and BGR, the lists without affiliate disclosures (note 07).
- Product Hunt 4.9 from 66 reviews; praise tags tracking, ease of use, community (note 06).
- Openness: API, MCP and Strava make it the easiest log to connect to other tools (note 08).

**Weaknesses.**

- The social layer divides users: "It has a strong social media hook"; a four-star review says the community section feels pushed (note 06, paraphrase).
- No automatic progression for self-written routines: "you have to work out your own progression" (note 06); "no long-term programs" (BarBend) and "less sophisticated progression" (Alpha Progression's comparison) (note 07).
- "Interface is nothing special" (Zapier, note 07).
- Apple Watch reliability: a featured Australian review (1 Jul 2026, three stars) reports sync "breaking during almost every workout" for three months [S, [AU page](https://apps.apple.com/au/app/id1458862350)]; "none of these apps have provided a good experience on the Apple Watch" (note 06).
- Garmin reportedly blocks Hevy from pushing completed sets back (single source, note 08).

**Recent written reviews** [S, review-mining job tables, store reviews collected 11 Dec 2026; how to read them: Part 5].

- Average, last 12 months: US App Store 4.88 (n=500, all written since 21 Nov 2026; the collected sample does not reach back further) against a store average of 4.92; Google Play US 4.76 (n=7,416) against 4.88.
- Most-mentioned themes in 1-2-star reviews: App Store, too few 1-2-star reviews in the sample to rank themes (n=6); Google Play, logging experience 27%, updates or redesign 27%, bugs or crashes 20%, feature requests 20% (n=30).
- Signals well above the 17-app rate: 'worth the money' statements in 7.8% of App Store reviews (rate 4.2%); praise for the free tier in 16.5% of App Store reviews (rate 9.4%).
- Low points: no version or month in 2025-2026 is flagged.
- Switching statements (number of reviews, all stores): towards it from Strong (17), JEFIT (12), a notes app or paper (8), StrongLifts 5x5 (8); away from it to Lyfta (3), Alpha Progression (2), FitNotes (2).
- Incidents and complaints in the reviews (the review job's reading: note 14 and `DATA/reviews/trackers/app_dossiers_trackers.md`): six 1-2-star reviews between 2 and 8 Dec 2026 object to a new requirement to consent to health-data processing; low-star reviewers also say the Discovery feed cannot be turned off; 49 US reviews in November-December 2026 name an AI assistant (26 of the 500 newest App Store reviews), and the Hevy reviews that name one average 4.7 stars.

**Threat and lesson.** Threat: very high [I]. Hevy sets the price floor ($24 a year), ships weekly, is on every platform and is now adding the guidance its critics asked for. Lesson: generous free tier plus a social loop plus a low price compounds over seven years with almost no ad spend; a newcomer cannot win by being a slightly nicer Hevy. The openings are the users who reject social features, who want their own progression rules automated, or who want a private, account-less tool.

---

## 2.3 JEFIT

**Snapshot**

| Item | Value | Label and source |
|---|---|---|
| Listing | "JEFIT Workout Plan Gym Tracker", subtitle "Training Log Fitness Planner" | [S] [App Store](https://apps.apple.com/us/app/id449810000), [Google Play](https://play.google.com/store/apps/details?id=je.fit) |
| iOS ratings | US 47,554 at 4.76 (84.8% five-star, 1.7% one-star); AU 4,376; GB 6,210; CA 7,059 | [S] iOS dataset; App Store page |
| Google Play | 9,889,364 installs (band 5M+); 90,383 ratings at 4.50; 6.4% one-star | [S] Play dataset |
| Charts | Not on iOS charts. Play grossing: US #54, GB #81 | [S] both datasets |
| Search | iOS US top 10 for 13 of 67 keywords, top 50 for 41. Play US top 10 for 12 | [S] both datasets |
| Dates | Android release 15 Sep 2010; iOS 25 Jul 2011; both updated 5 Dec 2026 (iOS v17.4.3) | [S] both datasets |
| Release pace | 25 iOS versions between 11 Aug and 5 Dec 2026: one every 5 days; 18 in the last 90 days | [I] version history |

**Positioning and target user.** "Jefit is an all-in-one gym workout tracker with the deepest training analysis of any app. Log your workouts and Jefit turns them into smarter training" [C, [jefit.com](https://www.jefit.com/)]. The store text offers "a simple gym log" or "a smart, AI-guided routine that tells you exactly what to lift next" [C, iOS dataset]. Target: planners and data-lovers; increasingly beginners who want the app to program for them.

**Platforms.** "JEFIT runs on iPhone, Android, Apple Watch, Wear OS and the web" [C, site FAQ]. The App Store page lists phone and watch, no iPad [S].

**Pricing and free tier.**

- Free ("Basic") [C, [Elite page](https://www.jefit.com/elite)]: logging, supersets, rest timers, the 1,400+ exercise library, calendar, recovery map and PRs. Caps: 7 custom exercises, 2 plans kept, 14 days of progress-stats history, 3 lifetime Apple Watch workouts, 10 lifetime instant workouts.
- Elite adds advanced analytics, the Adaptive Plan, progressive overload, periodization, 400+ pro-created plans and watch heart rate.
- US: $12.99 a month, $69.99 a year (shown against a "regular price" of $155.88); no lifetime [C, Elite page]. Legacy products at $6.99 and $39.99 and promotional yearly items at $34.99-$35.99 remain listed [S, App Store page].
- Australia: A$19.49 a month, A$99.99-105.99 a year; legacy A$9.99-10.49 and A$60.99 [S, [AU page](https://apps.apple.com/au/app/id449810000)].
- Trial: "Some members are also offered a trial in the app" [C, Elite page].

**Features and differentiators.**

- Core [C, store description]: 1,400+ exercises with HD video, supersets, set tags, rest timers, notes, progress photos, "instant workout" by time, equipment and muscle focus, muscle-recovery chart, 1RM per exercise.
- Plans and AI: the Adaptive Plan (labelled "New in 2026") "builds a 12-week program around your goal, fitness level, schedule, equipment and any injuries. It runs in four-week blocks and updates every week from the workouts you log"; Load Progression suggests next weight and reps "usually by 2.5-5%" [C, site FAQ]. Mesocycle periodization for self-built plans (18 Aug 2026) and autoplay interval logging (5 Oct 2026) [S, version history].
- Assistants: "JEFIT now connects to Claude" (26 Nov 2026) and "ChatGPT is now available alongside Claude on the AI Connector sheet" (3 Dec 2026) [S, version history].
- Content: "Thousands of ready-made programmes" and 400+ pro plans in Elite [C]; 18,451 public routine pages (note 10).
- Social: community posts, friends, contests, badges, shareable routine images with a QR code (3 Nov 2026) [S, version history].
- Distinctive: breadth, the routine database, and a web client.

**Scale.** Company: "13M+ members", "20M+ downloads", "136,800+ ratings" [C, site]; "over 12+ million people" [C, store text]. Third party: about $100K a month [T: Adapty band, Sep 2026, note 03]; about 238K monthly active users on iOS [T: AppGoblin, low reliability, note 03]. Site traffic 216.1K visits in Nov 2026 [T: Similarweb, note 10].

**Company.** Jefit Inc., United States [S]. Incorporated 15 July 2010 by its founder as a side project in North Carolina, later moved to Silicon Valley; bootstrapped; "More than 50 VC firms passed on us" [C, [Our Story](https://www.jefit.com/our-story)]. 17-22 staff [T: Prospeo, BounceWatch, note 05]. The company calls itself "profitable" (note 06). A 2020 breach exposed 9.1M accounts [T: Have I Been Pwned, note 05].

**Growth.** Early mover on Android (2010) with a user-generated routine library: 33,143 sitemap URLs, the largest content footprint in the segment (note 10). In-app events: "Your 2026 Training Recap" runs 14 Dec 2026-14 Jan 2027 [S, App Store page; note 10]. A Strava strength partner (note 08). Paid activity: not found.

**2025-2026 trajectory** [S, version history unless stated].

- July 2025: the founder's letter admits "chasing features while neglecting quality" and promises a refreshed interface, faster logging and "a stronger foundation for AI-driven features" [C, Our Story]. COVID lockdowns had cost "over half our users overnight" [C].
- 2026: Adaptive Plan, Liquid Glass redesign (3 Sep), new onboarding (21 Aug), automatic cross-device sync (10 Nov), exercise-swap explanations (21 Sep), monthly recaps, assistant connectors.
- Momentum: product velocity is the highest among the old guard, but the app is absent from iOS charts and its rating is the lowest of the top five (4.76 iOS, 4.50 Play) [S].

**Strengths.**

- Exercise library and analytics: "1,400+ exercises, analytics" (note 07 consensus table); BarBend "Best Weightlifting App for Variety".
- Scheduling, rest timer, watch app and CSV named by its remaining advocates (note 06).
- Broadest platform coverage with Hevy, including web.

**Weaknesses.**

- More complaints than praise in community threads: "locking 'volume' charts behind a subscription", "really tired of the constant up-sell attempts", "many many bugs", "can't login to my account anymore", "hot garbage these days" (note 06).
- Reviewers: "ads in free tier" (BarBend), "cluttered free version, learning curve" (Startuprise), "ads, sync delays" (Credihealth) (note 07).
- Featured store reviews: "There is not A DAY that goes by without having to report a bug" (US, 25 Jul 2026, two stars); "Essentially got tricked into buying the subscription" (AU, 25 Jan 2025, one star); "It often doesn't save workouts, especially if you don't have internet connection" (GB, 11 Oct 2024, one star) [S, [US](https://apps.apple.com/us/app/id449810000), [AU](https://apps.apple.com/au/app/id449810000), [GB](https://apps.apple.com/gb/app/id449810000) pages].
- Three lifetime watch workouts and 14 days of stats are the tightest free caps in the segment [C].

**Recent written reviews** [S, review-mining job tables, store reviews collected 11 Dec 2026; how to read them: Part 5].

- Average, last 12 months: US App Store 3.55 (n=249) against a store average of 4.76; Google Play US 3.97 (n=712) against 4.50.
- Most-mentioned themes in 1-2-star reviews: App Store, updates or redesign 59%, logging experience 46%, price or paywall 40%, bugs or crashes 30% (n=217); Google Play, updates or redesign 39%, price or paywall 38%, bugs or crashes 31%, logging experience 22% (n=235).
- Signals well above the 17-app rate: redesign backlash in 2.4% of App Store reviews (rate 0.8%).
- Low points flagged in 2025-2026: App Store, version 14.2.0 (Jun 2025, 26 reviews, average 1.77), version 15.0.3 (Jul 2025, 15 reviews, average 2.47), the month of Jul 2025 (42 reviews, average 2.43), the month of Jun 2025 (31 reviews, average 2.26); Google Play, version 17.4.4 (Sep 2026, 8 reviews, average 3.00), version 17.0.1 (Apr 2026, 17 reviews, average 3.06).
- Switching statements (number of reviews, all stores): towards it from a notes app or paper (4), Fitbod (3); away from it to Hevy (12), Strong (4), MacroFactor Workouts (2).
- Incidents and complaints in the reviews (the review job's reading: note 14 and `DATA/reviews/trackers/app_dossiers_trackers.md`): App Store monthly averages of 2.26-2.71 in May-July 2025 after the redesign (versions 14.2.0 to 15.0.3); in 2026 reviewers mention pop-ups for the adaptive AI plans, and one October 2026 review says that switching to an AI plan erased years of routines.

**Threat and lesson.** Threat: medium [I]. JEFIT has the base and is rebuilding fast around adaptive plans, but it carries a reputation for upsell and bugs. Lesson: retroactive paywalls and feature sprawl turn a first-mover into the app people say they left; a public content library is a durable search asset; and even a 15-year-old logger now treats assistant connectors as mandatory.

---

## 2.4 Liftoff

**Snapshot**

| Item | Value | Label and source |
|---|---|---|
| Listing | "Liftoff - Ranked Gym Workouts", subtitle "Weight Lifting Routine Planner" | [S] [App Store](https://apps.apple.com/us/app/id6448081563), [Google Play](https://play.google.com/store/apps/details?id=com.gymbros.app) |
| iOS ratings | US 107,075 at 4.83 (88.3% five-star, 1.1% one-star); AU 6,309; GB 16,496 | [S] iOS dataset; App Store page |
| Google Play | 2,251,252 installs (band 1M+); 107,956 ratings at 4.75; 1.7% one-star | [S] Play dataset |
| Charts | iOS free: US #33, GB #29, AU #35, CA #34; grossing: US #36, GB #44, AU #36, CA #51, DE #81. Play free: US #28; grossing: US #45, CA #34 | [S] both datasets |
| Search | iOS US top 10 for 11 of 67 keywords; #1 for "gym", "gym app", "lifting app". Play US top 10 for 6 | [S] both datasets |
| Dates | Released 19-20 Apr 2023 on both stores; last update 8 Dec 2026 (iOS v2.18.7) | [S] both datasets |
| Release pace | 25 iOS versions between 14 Aug and 8 Dec 2026: one every 5 days; 19 in the last 90 days | [I] version history |

**Positioning and target user.** "Get stronger with gym ranks. Log your sets, earn your rank on every lift, build your workout streak, and compete with friends" [C, [liftoffrank.com](https://liftoffrank.com/)]. "A logged lift should tell you what it's worth"; "serious tracking underneath, a competitive layer on top" [C, [About](https://liftoffrank.com/about)]. The store text: "Gamified Workout Tracker | Ranks | Streaks | Accountability | Logger" [C, iOS dataset]. Target: younger, competitive lifters who want motivation; the brand lives on TikTok and Instagram (release notes point to both).

**Platforms.** iPhone, iPad and Apple Watch [S, App Store page]; Apple Watch support arrived on 8 Sep 2026 [S, version history]. Android. No Wear OS app and no web app, per Liftoff's own comparison table as relayed by a competitor [T: [SensAI review](https://www.sensai.fit/blog/liftoff-review), 17 Nov 2026]. English only [S].

**Pricing and free tier.**

- Free: "core workout tracking is free: logging, strength ranks, streaks, ranked leaderboards, friends, and the 600 exercise library"; Pro unlocks "deeper rank analytics, long-timeframe charts, and AI food scanning" [C, site, as quoted by SensAI and confirmed on the home page]. "Get your rank on 500+ exercises for free" [S, version 2.15, Aug 2026].
- Liftoff does not publish Pro prices. The US App Store lists ten items all named "Liftoff Pro": $12.99 (three times), $14.99, $39.99 (twice), $79.99 (three times), $3.99 [S, App Store page]. Most likely $12.99 a month and $79.99 a year [T: SensAI]; Hevy's table lists $14.99 and $89.99 [T: Hevy, 14 Oct 2026]. No lifetime.
- Australia: items at A$19.99, A$39.99, A$59.99, A$119.99, A$129.99, A$5.99; likely A$19.99 a month and A$119.99-129.99 a year [I, from the [AU page](https://apps.apple.com/au/app/id6448081563)].
- "Eggs" are a virtual currency earned by posting or bought in the shop, spent on streak restores and cosmetics [C, [FAQ](https://liftoffrank.com/en/faq)]. Play lists purchases from $0.99 to $99.99 [S].
- Trial: varies by store and region; reviewers report 7 days [T: SensAI].

**Features and differentiators.**

- Ranks: each set gets "a 1-1000 strength rating for your bodyweight and sex, placed on a nine-rank ladder" from Wood to Olympian; ranks "are calculated using your bodyweight and your 1RM"; seasons reset every four months [C, site and FAQ].
- Logging: tracker with drop and warm-up sets, rest timers, a per-muscle "Bodygraph", estimated 1RM and PR charts, 17 body measurements [C, site].
- Plans and AI: workout generator; from 27 Nov 2026 "Liftoff can now build you a workout plan and weekly schedule" with five named splits, warm-ups, finishers and "overload sets" [S, version history]. "Calorie Lens" scans a plate or barcode [C, site].
- Social: friends, private-by-default posts, a Discovery feed, friend, country and world leaderboards with weekly cohorts, daily quests, a mascot, streaks lost after three days without a workout [C, FAQ].
- Integrations: Apple Watch and Apple Health; "official Strava partner"; "CSV import from Strong or Hevy" [C, site]. Export: not found.
- Distinctive: the rank as the reason to log, and a game economy on top of a tracker.

**Scale.** Company: "join over 4 million lifters" [C, store description]; "150k+ ratings", "44.7M+ workouts completed", "546.7M+ sets logged" [C, site]. Third party: about $600K a month and about 200K downloads a month [T: Adapty, Sep 2026, [page](https://adapty.io/paywall-library/liftoff/); header band $500K]. Conflicting older summaries: $300K monthly recurring revenue in May 2025 against $19K in Dec 2024 [T, unattributed newsletters, note 11]. A jobs profile mentions iOS revenue estimates "near $5.1M monthly", which conflicts with every other estimate and is not used [T: Simplify].

**Company.** Liftoff Labs Inc. [S, seller]; the Play package is still `com.gymbros.app`, the app's original name. Canada [S, Play developer country]; Montreal, founded 2023, 11-50 employees with 17 as of Oct 2026 [T: [Simplify](https://simplify.jobs/c/Liftoffrank)]; "grown from five founders to a team of 15+" [T: [Built In](https://builtin.com/company/liftoff-1), a directory whose office list is unreliable]. Founders' names, funding and revenue: not found on the company's own pages. The seller also publishes "Fish AI - AI Fishing App" [S, App Store page].

**Growth.** Short-form video: 112M views across TikTok and Instagram Reels and 200K downloads by May 2025 [T, unattributed, note 11]. The site recruits creators for "UGC videos" [C, [work-with-us](https://liftoffrank.com/work-with-us)]. Store search: #1 for "gym" in the US [S]. Referral rewards ("Invite & Earn Together") and shareable rank cards [C, store description]. In-app events: "Liftoff Recap 2026", "Introducing Liftoff Journeys" [S, App Store page]. Free tools and "vs" pages on the site for search [C].

**2025-2026 trajectory** [S, version history unless stated].

- Aug 2026: ranks on 500+ exercises made free.
- 8 Sep 2026: Apple Watch app.
- 27 Nov 2026: plan and weekly-schedule builder with guided sessions.
- Nutrition tracking and Calorie Lens present by Nov 2026 [C, site].
- Most releases carry only a mascot line about bug fixes, so the full feature history is not visible.
- Momentum: up. US rating count level with Strong and Hevy after 3.5 years; charts free and grossing in four storefronts.

**Strengths.**

- Motivation: featured reviews say it makes lifting "a form of gaming" (US, 7 Sep 2025) [S, App Store page]; a reviewer quoted by SensAI is "excited to go to the gym again" [T].
- A complete free tier: "Literally everything you need is on the free tier" [T: SensAI].
- Fast to add what it lacked (watch, plans) within one quarter.

**Weaknesses.**

- Not covered by any reviewer roundup in note 07 and absent from the community threads in note 06, whose users rarely ask for gamification.
- Unlabelled prices and surprise charges: "they charged me $80 out the gate for the full year"; onboarding "makes you fill out a mountain of information and then wants you to start a free trial" [T: SensAI, quoting store reviews].
- Rank fairness: "based heavily on the weight rather than the reps" [T: SensAI].
- "To an experienced gym goer it seems useless" (featured US review, 28 Apr 2025); lag and bugs (featured GB review, 17 Jul 2026) [S, [US](https://apps.apple.com/us/app/id6448081563) and [GB](https://apps.apple.com/gb/app/id6448081563) pages].
- English only; no Wear OS, web or lifetime option.

**Recent written reviews** [S, review-mining job tables, store reviews collected 11 Dec 2026; how to read them: Part 5].

- Average, last 12 months: US App Store 3.86 (n=500, all written since 27 May 2026; the collected sample does not reach back further) against a store average of 4.83; Google Play US 4.41 (n=2,674) against 4.75.
- Most-mentioned themes in 1-2-star reviews: App Store, price or paywall 58%, billing, cancellation or refund 38%, social features 23%, account or login 23% (n=128); Google Play, price or paywall 48%, billing, cancellation or refund 28%, bugs or crashes 27%, feature requests 26% (n=94).
- Signals well above the 17-app rate: billing disputes in 5.4% of App Store reviews (rate 2.1%).
- Low points flagged in 2025-2026: App Store, version 2.15.5 (Sep 2026, 9 reviews, average 2.89); Google Play, version 2.9.9 (Nov 2025, 26 reviews, average 3.54), the month of Dec 2025 (60 reviews, average 3.75).
- Switching statements (number of reviews, all stores): towards it from Hevy (2); away from it to Hevy (2), a notes app or paper (2), Symmetry (2).
- Incidents and complaints in the reviews (the review job's reading: note 14 and `DATA/reviews/trackers/app_dossiers_trackers.md`): 2024 reviews describe the app as free, with Pro unlockable through in-app currency; from mid-2026 low-star reviews describe a paywall after a long onboarding questionnaire and a seven-day trial that converts to a $79.99 annual charge (10 low-star trial or charge reviews on the App Store in June 2026 alone); the December 2026 interface update (2.18.x) is called a downgrade in the newest reviews of both stores; 39% of its Google Play reviews are five-star reviews of three words or fewer, which lifts that store's average.

**Threat and lesson.** Threat: high for a beginner-to-intermediate audience under 25 [I]. Liftoff proved a third route into a "saturated" category: an ordinary tracker wrapped in status and distributed through short video. Lesson: a rank answers the beginner's question "am I any good?" better than a chart does, and it is cheap to build; but ranks are now copied by at least eight apps, and paywall friction is this app's main complaint.

---

## 2.5 Lyfta

**Snapshot**

| Item | Value | Label and source |
|---|---|---|
| Listing | "Lyfta: Gym & Workout Tracker", subtitle "Strength Training Planner"; on Play "Lyfta: Gym Log Workout Tracker" | [S] [App Store](https://apps.apple.com/us/app/id6443740936), [Google Play](https://play.google.com/store/apps/details?id=com.lyfta) |
| iOS ratings | US 7,749 at 4.81 (90.0% five-star, 1.8% one-star); AU 1,067; GB 1,484 | [S] iOS dataset; App Store page |
| Google Play | 5,269,331 installs (band 5M+); 65,902 ratings at 4.73; 3.9% one-star | [S] Play dataset |
| Charts | iOS free: US #44, GB #35, AU #25, CA #7, DE #29; grossing: AU #46, CA #35, DE #55, GB #84. Play free: US #31, AU #8, CA #6; grossing: US #40, AU #15, CA #17 | [S] both datasets |
| Search | iOS US top 10 for 3 of 67 keywords, top 50 for 21. Play US top 10 for 17 (#1 "exercise library", #3 "gym app", "gym planner", "lifting app") | [S] both datasets |
| Dates | Android release 30 May 2022; iOS 10 Oct 2022; both updated 9 Dec 2026 | [S] both datasets |
| Release pace | 25 iOS versions between 21 May and 9 Dec 2026: one every 8 days; 14 in the last 90 days | [I] version history |

**Positioning and target user.** "Lyfta: Free Workout Tracker | Think Less. Lift More." and "Smart Workout Tracking for Serious Gains" [C, [lyfta.app](https://www.lyfta.app/)]; the site title reuses Strong's tagline. Store text: "Track your workouts and create unlimited routines for free, with no ads" and a section headed "New to strength training?" [C, iOS dataset]. Target: the cost-conscious mainstream lifter, beginners included, especially on Android and outside the US.

**Platforms.** "iOS, Android, web, Apple Watch, and Wear OS" [C, [llms.txt](https://www.lyfta.app/llms.txt)]. The App Store page lists phone, iPad and watch, 37 languages [S]. A web login sits at my.lyfta.app and a trainer product at coach.lyfta.app [C, site].

**Pricing and free tier.**

- Free: workout tracking, the exercise library, saving and creating plans. Premium: premium programs, advanced analysis and recaps, all-time progress charts, strength standards and rankings, plate calculator and warm-up tools [C, [subscription page](https://www.lyfta.app/subscription)].
- Prices are not published: "pricing varies by country and is shown in the App Store and Google Play" [C]. The US App Store lists ten items all named "Lyfta Premium" at $5.99, $11.49, $12.99, $17.99, $29.99, $49.99, $59.99 and $79.99 [S, App Store page]. A competitor compiled $9.99 a month, $49.00 a year and $149.00 lifetime [T: [Hevy](https://www.hevyapp.com/hevy-pricing-comparison/), 14 Oct 2026].
- Australia: items at A$9.99, A$19.99, A$29.99, A$49.99, A$66.99, A$79.99 and A$99.99; durations not identifiable [S, [AU page](https://apps.apple.com/au/app/id6443740936)].
- Trial: "14-day Premium trial"; lifetime "Lyfta for Life ... when lifetime access is available" [C, subscription page].

**Features and differentiators.**

- Core [C, store description]: sets, reps, weight, RPE and notes; supersets, warm-ups, drop and failure sets; automatic rest timers; custom exercises; previous performance shown while training.
- Content: "5,000+ exercises with video demonstrations", "hundreds of free programs" [C, site and store text]; the largest library claim in the segment.
- Plans and AI: an "AI workout generator" [C, llms.txt]; ready-made beginner routines.
- Social: follow friends, share workouts, "monthly challenges, streaks and milestones", public or private profile [C, store description].
- Integrations: Apple Watch, Apple Health, Strava, widgets and Shortcuts [C, store description].
- Web tools: free 1RM, strength-level and exercise-comparison calculators [C, site].
- Distinctive: no routine cap in the free tier, where Strong allows three and Hevy four.

**Scale.** Company: "Join 8M+ users who have tracked 600M+ lifts" and "Over 70k 5-star ratings" [C, site]; "More than 700 million lifts" [C, [press page](https://www.lyfta.app/press), key figures updated 25 Nov 2026]; the store text still says "over 5 million gym-goers" [C]. Third party: about $500K a month and about 400K downloads a month [T: Adapty, Sep 2026, note 03].

**Company.** Lindberg Development AS, Kristiansand, Norway; founded 2021 by two brothers, "a scientist and an engineer, both lifters" (chief executive and chief technology officer); the chief executive "holds a PhD in Exercise Physiology"; "a small, independent team" that is "hiring across engineering, design, and growth" [C, [About](https://www.lyfta.app/about)]. Funding: not stated. The site has Press, Careers and Affiliate pages [C].

**Growth.** Android first: 17 top-10 keywords on Play against 3 on iOS, and 8.5 Play ratings for every US iOS rating [S, `android/gp_android_vs_ios_match.csv`]. Localisation into 37 languages [S]. Three live in-app events on the App Store page: "Year in Gym 2026", "50,000 lb in December", "Get Stronger with Recovery" [S]. Site content aimed at search: "Hevy alternatives", "vs" pages, an exercise library, calculators [C]. An affiliate programme and promo codes [C]. A data press release ("Busting five lifting myths", 3 Dec 2026, from 1.07 million users) [C, press page]. The privacy label declares identifiers and usage data "used to track you", which usually accompanies paid acquisition [S, App Store page; I].

**2025-2026 trajectory.** Release notes are boilerplate ("We're always improving Lyfta"), so feature history is not visible [S, version history]. Outcomes are: top-10 free on Play in Australia and Canada, free-chart positions in five iOS storefronts, and a grossing rank on Play US (#40) ahead of Strong (#77) [S]. Momentum: up in charts, while written-review averages drifted down during 2026 (see "Recent written reviews" below).

**Strengths.**

- The free tier: a featured UK reviewer "tried the free version and must admit it's better than most workout trackers" (17 Dec 2025) [S, [GB page](https://apps.apple.com/gb/app/id6443740936)].
- Breadth of platforms and languages; a developer reply on most featured reviews [S].
- Ranked fourth under the search "hevy" on Play, so it catches Hevy's overflow (note 02).

**Weaknesses.**

- Not in any reviewer roundup (note 07) and nearly absent from enthusiast threads (note 06).
- Data control: a user reverse-engineered the app because "I have no access or control over my data" (note 06).
- Featured reviews: onboarding asks about equipment and muscles and then gives no workouts (AU, 16 Sep 2026, one star); "Feels like AI based app" with vague muscle naming (US, 11 Oct 2026); the watch "doesn't treat it like a workout" (GB, Dec 2024) [S, App Store pages].
- Small US iPhone footprint: 7,749 ratings against Hevy's 108,325 [S].

**Recent written reviews** [S, review-mining job tables, store reviews collected 11 Dec 2026; how to read them: Part 5].

- Average, last 12 months: US App Store 3.92 (n=75) against a store average of 4.81; Google Play US 4.25 (n=1,048) against 4.73.
- Most-mentioned themes in 1-2-star reviews: App Store, price or paywall 50%, bugs or crashes 31%, updates or redesign 23%, billing, cancellation or refund 19% (n=26); Google Play, price or paywall 55%, billing, cancellation or refund 27%, account or login 16%, feature requests 15% (n=154).
- Signals well above the 17-app rate: billing disputes in 2.8% of Google Play reviews (rate 1.2%).
- Low points flagged in 2025-2026: App Store, the month of Oct 2026 (12 reviews, average 3.58), the month of Sep 2026 (11 reviews, average 3.82); Google Play, version 1.599 (Sep 2026, 8 reviews, average 3.38), version 1.610 (Oct 2026, 18 reviews, average 3.39).
- Switching statements (number of reviews, all stores): towards it from Hevy (3); away from it to Hevy (4).
- Incidents and complaints in the reviews (the review job's reading: note 14 and `DATA/reviews/trackers/app_dossiers_trackers.md`): since mid-2026 low-star reviews say the app asks for a questionnaire, an account and a trial before anything can be used; the Google Play monthly average drifted from about 4.45 (January-March 2026) to 4.0-4.2 (June-November 2026); App Store volume is thin (about 11 reviews a month since September 2026).

**Threat and lesson.** Threat: high on Android and outside the US [I]. Lyfta shows that a 2022 entrant could reach 5M Play installs by removing the free-tier cap the incumbents kept, localising widely and treating Android as the main platform. Lesson: generosity in the free tier is a positioning choice competitors with caps cannot easily copy; opaque pricing and uninformative release notes are the cost of that growth style.

---

## 2.6 RepCount

**Snapshot**

| Item | Value | Label and source |
|---|---|---|
| Listing | "RepCount - Gym Workout Tracker", subtitle "Weight Lifting & Exercise Log" | [S] [App Store](https://apps.apple.com/us/app/id594982044), [Google Play](https://play.google.com/store/apps/details?id=sp.repcount) |
| iOS ratings | US 13,690 at 4.85 (89.8% five-star, 0.8% one-star); AU 1,921; GB 5,283; CA 2,141 | [S] iOS dataset; App Store page |
| Google Play | 591,630 installs (band 500K+); 8,618 ratings at 4.84; 0.6% one-star | [S] Play dataset |
| Charts | None | [S] both datasets |
| Search | iOS US top 10 for 13 of 67 keywords (#1 "rep counter", #3 "weightlifting tracker", #4 "workout tracker"). Play US top 10 for 13 | [S] both datasets |
| Dates | iOS release 4 May 2013, last update 25 Nov 2026 (v10.15.0). Android release 30 Sep 2019, last update 10 Dec 2026 | [S] both datasets |
| Release pace | 25 iOS versions between 27 Mar and 25 Nov 2026: one every 10 days; 12 in the last 90 days | [I] version history |

**Positioning and target user.** "Your training, kept together. The workout tracker for getting stronger. Log your sets. Remember your lifts." and "Free to start. No account or card needed" [C, [repcountapp.com](https://www.repcountapp.com/)]. Store text: "It's free, with no ads and no limit on workouts, routines or exercises. Premium adds charts, personal records, supersets, drop sets and export" [C, iOS dataset]. Target: lifters who want a plain, fast log and resent caps.

**Platforms.** Native iPhone and Android apps that sync through one account [C, [features](https://www.repcountapp.com/features)]. Layouts for iPad, landscape and the foldable iPhone Duo [S, version history]. No Apple Watch or Wear OS app: the App Store page lists phone only [S]. Twelve languages [S].

**Pricing and free tier.**

- Free: unlimited workouts, routines and custom exercises, notes, body weight, rest timer with notifications, cloud sync, offline use, Apple Health and Health Connect [C, [pricing](https://www.repcountapp.com/pricing)].
- Premium: interactive charts, personal records across rep ranges, exercise history from the workout screen, supersets and drop sets, CSV export, duplicating routines [C, pricing page].
- US: $4.99 a month or $29.99 a year; no lifetime; "The annual plan includes a one-week free trial on iOS" [C]. The App Store list also shows $6.99 and $39.99 items [S].
- Australia: A$6.99 a month (also A$9.99), A$39.99 a year (also A$49.99 and A$52.99) [S, [AU page](https://apps.apple.com/au/app/id594982044)].
- One subscription unlocks both platforms [C].

**Features and differentiators.** Bodyweight, assisted, timed, carry and cardio exercise types; rest timer on the Lock Screen and Dynamic Island; Siri and Shortcuts; share a finished workout as an image; built-in beginner routines [C, store description]. No plan generation, no AI, no social feed. Distinctive: nothing is capped in the free tier, and the paid tier is purely analytical.

**Scale.** "Trusted by 2M+ lifters worldwide"; "downloaded more than 2 million times on iPhone and Android" [C, site and store text]. Third-party revenue estimate: not found.

**Company.** Siper Apps AB, Sweden [S]. Founded and developed by its founder, who "searched the App Store for a workout tracker that was fast to use" in 2013 and now leads "a small team" [C, [About](https://www.repcountapp.com/about)]. Funding: not found.

**Growth.** Search: top-10 positions on 13 logging keywords on each store, without a chart position [S]. The site carries calculators, an exercise-replacement finder, a home-gym planner, workout plans and app comparisons [C]. "We read and answer every message" [C, store description].

**2025-2026 trajectory** [S, version history]. Linking sign-in methods (27 Mar 2026); carry exercise types and export from Shortcuts (7 Jul); automatic rest timer on set completion (18 Jul); timed exercise types (12 Aug); post-workout summary with story sharing (10 Oct); redesigned statistics (15 Oct); calendar and foldable layouts (23 Oct); set type in CSV export (25 Nov). Momentum: steady, small-team polish.

**Strengths.** 4.85 on iOS and 4.84 on Play with under 1% one-star [S]. A featured UK review (30 Jan 2026) calls it "simple to use" and notes that Premium "only gives you stats" [S, [GB page](https://apps.apple.com/gb/app/id594982044)]. It is Apple's first "You Might Also Like" suggestion on Strong's page [S].

**Weaknesses.** Supersets, a table-stakes feature elsewhere, are paid [C]. No watch app, programs, progression or social layer. The 2020 move to subscription still shows: "I would happily pay a one-off $5 to even $20" (featured AU review, 16 Jan 2020) [S, [AU page](https://apps.apple.com/au/app/id594982044)]. Not covered in notes 06 or 07.

**Recent written reviews** [S, review-mining job tables, store reviews collected 11 Dec 2026; how to read them: Part 5].

- Average, last 12 months: US App Store 4.81 (n=100) against a store average of 4.85; Google Play US 4.33 (n=63) against 4.84.
- Most-mentioned themes in 1-2-star reviews: App Store, feature requests 38%, price or paywall 33%, logging experience 29%, bugs or crashes 21% (n=24); Google Play, price or paywall 60%, logging experience 20%, feature requests 17%, billing, cancellation or refund 14% (n=35).
- Low points: no version or month in 2025-2026 is flagged.
- Switching statements (number of reviews, all stores): towards it from a notes app or paper (4).
- Incidents and complaints in the reviews (the review job's reading: note 14 and `DATA/reviews/trackers/app_dossiers_trackers.md`): no large incident; two Google Play reviews in early December 2026 report entries disappearing after the latest update.

**Threat and lesson.** Threat: low to medium [I]. Lesson: "log free forever, pay for insight" at $30 a year sustains a small company for 13 years and earns near-perfect ratings; it does not produce chart positions. It is the cleanest example of the fair free tier that note 06 says users reward.

---

## 2.7 Setgraph

**Snapshot**

| Item | Value | Label and source |
|---|---|---|
| Listing | "Setgraph: Gym Workout Tracker", subtitle "Weight Lifting Strength Log"; "Setgraph: Workout Log" in AU, GB and on Play | [S] [App Store](https://apps.apple.com/us/app/id1209781676), [Google Play](https://play.google.com/store/apps/details?id=app.setgraph) |
| iOS ratings | US 6,285 at 4.72 (85.9% five-star, 3.4% one-star); AU 1,105; GB 1,595; CA 1,338 | [S] iOS dataset; App Store page |
| Google Play | 93,312 installs (band 50K+); 383 ratings at 3.97; 18.9% one-star | [S] Play dataset |
| Charts | None | [S] both datasets |
| Search | iOS US top 10 for 0 of 67 keywords, top 50 for 19 (best "workout tracker" #11); GB top 10 for 6, AU 7. Play US top 10 for 1 | [S] both datasets |
| Dates | iOS release 20 Jun 2017, last update 22 Nov 2026 (v27.1.1). Android release 17 Aug 2023, last update 23 Sep 2026 | [S] both datasets |
| Release pace | 25 iOS versions between 19 Mar 2025 and 22 Nov 2026: one every 25 days; 4 in the last 90 days | [I] version history |

**Positioning and target user.** "Fastest Workout Tracker & Gym Log App"; "Built for progressive overload. Log a set in seconds, instantly see what you did last time" [C, [setgraph.app](https://setgraph.app/)]. Target: lifters who organise training by exercise lists and want minimal taps.

**Platforms.** iPhone, iPad and Apple Watch [S, App Store page]; Android, which trails (Setgraph 3.0 arrived there in Sep 2026 with features iOS had earlier) [S, Play dataset].

**Pricing and free tier.**

- US: Pro $9.99 a month, $59.99 a year, $199.99 lifetime [S, App Store page]. A competitor's table lists $4.99 and $29.99, which conflicts with the store list [T: Hevy; note 04].
- Australia: A$9.99, A$59.99, A$209.99 [S, [AU page](https://apps.apple.com/au/app/id1209781676)].
- Free tier: limited ("Unlock unlimited access with a Pro Membership"); the exact caps were not found. Trial: not found.

**Features and differentiators** [C, store description; S, version history].

- Logging: swipe to repeat a set, "Next Set Due" notification, Smart Plates, rest timer on the Lock Screen, set labels and filters, multisets for supersets, drop sets and circuits (23 Jun 2026).
- Organisation: lists by workout, muscle group, program or weekday; custom colours; folder sharing by link (16 Feb 2026).
- Analysis: per-exercise graphs, 1RM percentage tables, personal records at every rep range (18 Aug 2026), muscle-recovery body view (29 Mar 2026).
- Plans and AI: an "AI Workout Planner" with aesthetic or performance goals, extended to powerlifting and Olympic lifting in March 2025 and redesigned in October 2026.
- Motivation: streaks with earned rest days (20 May 2026), share cards.
- Watch: sessions handed from iPhone to Apple Watch with heart-rate zones (8 Oct 2026).
- Export: CSV (16 Feb 2026); Apple Health.

**Scale.** "Trusted by 67,000+ Lifters", "50,000,000+" sets, "543,000+" sessions, "Over 10,000+ 5-star reviews" [C, site, 9 Dec 2026]. Third party: $30K a month (Adapty), $20K (ScreensDesign), under $10K (AppGoblin); the estimates conflict [T, note 11].

**Company.** Setgraph LLC, United States [S]; one storefront listing gives a Florida business address [T, search result]. Founder: not found (note 11). The seller also publishes an unrelated "Casino Analytics & Tracker" app [S, App Store page]. No open roles [C, [careers](https://setgraph.app/careers)].

**Growth.** Long-tail search (19 top-50 keywords in the US, top-10 positions in GB and AU) and a Product Hunt launch for the planner (search result). Press quotes from StrongFitness and Muscle & Fitness [C, site]. No chart presence.

**2025-2026 trajectory.** Steady monthly releases on iOS moving from a pure logger toward records, recovery, streaks and planning (dates above). Android is neglected. Momentum: flat.

**Strengths.** Speed and flexible organisation; "Best for flexible strength logging" in JEFIT's comparison (note 07). It appears in Apple's "You Might Also Like" list on 11 of the other 12 deep-profile App Store pages, so it is shown beside every leader [S, App Store pages].

**Weaknesses.** Reliability in featured UK reviews: "Nice App. Awful Backend Coding" with freezes and delayed taps (10 Oct 2025); sets recorded in "today" but missing from the exercise list after an update (9 Oct 2026) [S, [GB page](https://apps.apple.com/gb/app/id1209781676)]. One-star share of 3.4% on iOS and 18.9% on Play, the worst of the deep-profile set [S]. Twice Strong's price, with a $199.99 lifetime in a market where "$100+ lifetime" is attacked (note 06). No top-10 US keyword.

**Recent written reviews** [S, review-mining job tables, store reviews collected 11 Dec 2026; how to read them: Part 5].

- Average, last 12 months: US App Store 3.84 (n=55) against a store average of 4.72; Google Play US 3.16 (n=31) against 3.97.
- Most-mentioned themes in 1-2-star reviews: App Store, price or paywall 60%, updates or redesign 22%, logging experience 20%, feature requests 17% (n=82); Google Play, price or paywall 34%, logging experience 32%, bugs or crashes 22%, feature requests 17% (n=41).
- Low points flagged in 2025-2026: Google Play, version 2.0.0 (May 2026, 10 reviews, average 2.30).
- Switching statements (number of reviews, all stores): fewer than two statements for any pair.
- Incidents and complaints in the reviews (the review job's reading: note 14 and `DATA/reviews/trackers/app_dossiers_trackers.md`): low-star reviewers say logging itself stops after a trial or a set limit ('pay to log'); Android reviews from November 2025 to January 2026 complain about ads (the Play listing declares none on 11 Dec 2026); Android version 2.0.0, first reviewed in May 2026, averages 2.30 on 10 reviews; samples are small.

**Threat and lesson.** Threat: low [I]. Lesson: "fastest logging" is a claim every tracker makes; without distribution it yields 67,000 users in nine years. A second platform shipped late and left unmaintained drags the brand's rating down.

---

## 2.8 Boostcamp

**Snapshot**

| Item | Value | Label and source |
|---|---|---|
| Listing | "Boostcamp: Workout Tracker", subtitle "Gym & Strength Training Plans"; on Play "Boostcamp: Workout Programs" | [S] [App Store](https://apps.apple.com/us/app/id1529354455), [Google Play](https://play.google.com/store/apps/details?id=com.bpmhealth.boostcamp) |
| iOS ratings | US 11,372 at 4.85 (90.9% five-star, 1.3% one-star); AU 806; GB 1,308 | [S] iOS dataset; App Store page |
| Google Play | 725,516 installs (band 500K+); 14,017 ratings at 4.76; 1.4% one-star | [S] Play dataset |
| Charts | None on iOS. Play grossing US #134 | [S] both datasets |
| Search | iOS US top 10 for 1 of 67 keywords (its brand), top 50 for 16. Play US top 10 for 1 | [S] both datasets |
| Dates | iOS release 4 Oct 2020; Android 3 Nov 2020; both updated 9 Dec 2026 | [S] both datasets |
| Release pace | 25 iOS versions between 29 Oct 2025 and 9 Dec 2026: one every 17 days; 6 in the last 90 days | [I] version history |

**Positioning and target user.** "The free workout app lifters actually use. Track your workouts, follow proven programs, and build your own plans" [C, [boostcamp.app](https://www.boostcamp.app/)]. Store text: "a free workout tracker and gym logger with 11,000+ programs and an AI coach ... Run nSuns, GZCLP, 5/3/1, Reddit PPL, PHUL, PHAT, or 130+ coach programs. No spreadsheet" [C, iOS dataset]. Mission: "to make evidence-based fitness mainstream and accessible to everyone" [C, [About](https://www.boostcamp.app/about)]. Target: people who follow a named program; Pro is "built for intermediate and advanced lifters who care about training data" [C, [Pro page](https://www.boostcamp.app/pro)].

**Platforms.** iPhone, iPad and, since 2 December 2026, Apple Watch: "train right from your wrist. Log sets, see your heart rate and calories, even without your phone" [S, version 270 notes; App Store page]. Android. English only [S]. The site FAQ still says "there's no Apple Watch or Wear OS app right now" [C, site, fetched 11 Dec 2026], so the site lags the release; notes 07 and 11 relied on that statement.

**Pricing and free tier.**

- Free: "14,000+ workout programs", most of the 130+ coach programs, the full tracker, RPE logging, rest timers, a weekly report and an uncapped program builder; the plate calculator is limited to 10 uses [C, Pro page].
- Pro: 20+ exclusive coach programs, Personalized Programs, Auto Progression, Strength Score levels, Muscle Tracker, exercise analytics, records and charts, "unlimited plate calculator, warm-up sets, and custom exercises" [C, Pro page].
- US: $14.99 a month or $59.99 a year ("$4.99/mo"); 7-day trial on annual only; no lifetime [C, Pro page]. The App Store list also shows $11.99, $48.99 ("Limited-Time Offer"), $69.99 and $79.99 [S].
- Australia: A$22.99 a month, A$99.99 a year; other points A$7.99, A$18.49, A$108.99, A$129.99 [S, [AU page](https://apps.apple.com/au/app/id1529354455)].

**Features and differentiators.**

- Content: programs by Eric Helms, Alex Bromley, Cody Lefever (GZCL), Greg Nuckols, Jonnie Candito, Menno Henselmans and "50+ more"; community programs such as Reddit PPL ("26k lifters") [C, store description and site].
- Tracker: RPE, RIR, estimated 1RM, rest timer, plate calculator, supersets, drop sets, warm-up templates, form videos, in-session PR flags, offline mode, Live Activities [C, store description].
- Plans and AI: an "AI coach" questionnaire that produces a multi-week program; "Create programs with AI" (14 Mar 2026); Auto Progression in Pro: "personalized weight targets that adjust based on your performance" (2 Oct 2026); "Smart Workouts" built from history, goals and equipment (2 Dec 2026); an AI support assistant (28 Oct 2026) [S, version history].
- Analytics: Strength Score, "a 0-100 number based on the DOTS powerlifting formula" [C, Pro page].
- Social: a Community feed to follow friends and share workouts (25 Jul 2026), photos (5 Sep), comparing lifts with friends (6 Nov) [S, version history].
- Distinctive: the program library and the coaches behind it.

**Scale.** Company: "Loved by 1.5M+ lifters", "120M+ workouts logged", "14,000+ free programs", "4.9 stars - 20,000+ ratings" [C, site]. The store text says "over 1,300,000 lifters" and "300M+ workouts logged" [C]; the two workout counts disagree. Third party: 30.8K monthly active users, 534K installs, under $10K a month [T: AppGoblin, low reliability, note 03]. Site traffic 258.3K visits in Nov 2026 [T: Similarweb, note 10].

**Company.** BPM Health Co. [S, seller]. Two co-founders, a former software developer and a former finance professional, "Canadians now living in Brooklyn, NY"; Eric Helms is an advisor [C, About]. Founded 2020 and a pre-seed round in November 2021 from Hustle Fund, amount undisclosed [T: CB Insights, note 05]. The same seller released "Coach OS: Gym Workout System", a separate personalised-plan app, on 3 Aug 2025 (90 US ratings) [S, iOS dataset].

**Growth.** A Reddit launch that "quickly gained thousands of users overnight (and crashed our servers!)" [C, About]. Coaches bring their audiences; program pages show lifter counts [C]. Search content: 1,931 sitemap URLs including coach, user, "best", "vs" and "alternatives" pages; Reddit is the top social referrer (note 10). A 2025 transformation contest [C, site]. It quotes a "Best Workout App Overall in 2026" award from Garage Gym Reviews that note 07 could not verify.

**2025-2026 trajectory** [S, version history]. Year in review (16 Dec 2025); brand update and AI program creation (14 Mar 2026); resettable PR baseline (29 Jun); Community (25 Jul); redesigned Program Creator and Apple Health bodyweight (13 Aug); Auto Progression, similar exercises (2 Oct); AI support and improved personalised programs (28 Oct); history calendar (6 Nov); Apple Watch app and Smart Workouts (2 Dec). Momentum: up in product terms; store visibility beyond its brand term remains near zero, and written reviews of the last 12 months average 3.30 on the US App Store (see "Recent written reviews" below).

**Strengths.**

- Free coach programs: Fortune's "Best Free Weightlifting App", 4.5/5; BarBend's "Best App for Weightlifting Routines", ease of use 5/5 (note 07).
- Recommended in 7 community threads for its "free program library, animations" (note 06).
- A credible evidence-based roster that competitors cannot assemble quickly.

**Weaknesses.**

- "They wanted to charge me to make basic program modifications" and "app wouldn't prevent device sleep, lack of data export": two users who left for Liftosaur (note 06).
- BarBend scores accountability 2/5 and interactive features 1/5 (note 07).
- Upsell friction: a featured UK review (9 Nov 2024, one star) describes two "subscribe now" screens on every open [S, [GB page](https://apps.apple.com/gb/app/id1529354455)].
- Earlier reviews report lost entries without a connection (US, 2023) [S, App Store page].
- English only; no Wear OS.

**Recent written reviews** [S, review-mining job tables, store reviews collected 11 Dec 2026; how to read them: Part 5].

- Average, last 12 months: US App Store 3.30 (n=84) against a store average of 4.85; Google Play US 3.70 (n=243) against 4.76.
- Most-mentioned themes in 1-2-star reviews: App Store, price or paywall 53%, bugs or crashes 44%, updates or redesign 35%, programs or plans 25% (n=106); Google Play, price or paywall 43%, bugs or crashes 37%, updates or redesign 29%, programs or plans 25% (n=276).
- Signals well above the 17-app rate: reports of lost data in 2.3% of App Store reviews (rate 0.8%).
- Low points flagged in 2025-2026: Google Play, version 243 (Jun 2025, 19 reviews, average 2.63), the month of Jul 2025 (19 reviews, average 2.89), the month of Sep 2025 (13 reviews, average 2.77).
- Switching statements (number of reviews, all stores): towards it from a notes app or paper (4), spreadsheets (3); away from it to Hevy (2).
- Incidents and complaints in the reviews (the review job's reading: note 14 and `DATA/reviews/trackers/app_dossiers_trackers.md`): reviewers report personal records moving behind the paywall for free users in November 2026, the month in which others thank the developer for making the rest timer free again; the Google Play monthly average rose from 2.9-3.5 (January-May 2026) to 3.7-4.4 (June-November 2026).

**Threat and lesson.** Threat: medium to high among program followers [I]. Lesson: licensed or donated coach content is both moat and acquisition channel, and it converts spreadsheet users; charging for edits to a free program is the fastest way to lose them. Boostcamp's 2026 additions (community, progression, watch) show how quickly a content app can close feature gaps.

---

## 2.9 StrongLifts 5x5

**Snapshot**

| Item | Value | Label and source |
|---|---|---|
| Listing | "Stronglifts 5x5 Workout Plan", subtitle "Gym Strength Training Program" | [S] [App Store](https://apps.apple.com/us/app/id488580022), [Google Play](https://play.google.com/store/apps/details?id=com.stronglifts.app) |
| iOS ratings | US 77,003 at 4.85 (90.3% five-star, 1.1% one-star); AU 6,751; GB 14,512; CA 8,076 | [S] iOS dataset; App Store page |
| Google Play | 2,381,880 installs (band 1M+); 101,433 ratings at 4.17; 18.5% one-star | [S] Play dataset |
| Charts | None on iOS. Play grossing US #90 | [S] both datasets |
| Search | iOS US top 10 for 5 of 67 keywords (#1 "5x5" and its brand). Play US top 10 for 2 | [S] both datasets |
| Dates | iOS release 22 Dec 2011, last update 22 Oct 2026 (v4.4.4). Android release 23 Dec 2013, last update 16 Oct 2026 | [S] both datasets |
| Release pace | 25 iOS versions between 23 Apr 2025 and 22 Oct 2026: one every 23 days; none in the last 50 days | [I] version history |

**Positioning and target user.** "Take The Guesswork Out of Lifting" [C, [stronglifts.com/app](https://stronglifts.com/app/)]. "Get stronger with the world's simplest, most proven barbell program: the 5x5 workout ... made for lifters starting or returning to barbell strength training" [C, iOS dataset]. Target: barbell beginners who want to be told exactly what to lift three times a week.

**Platforms.** iPhone, iPad, Apple Watch, Mac with Apple silicon, Android phones and tablets [C, site; S, App Store page]. Twenty languages; Family Sharing is listed [S].

**Pricing and free tier.**

- "StrongLifts is free to download, but requires a subscription to use. All new users get a 7-day free trial for the yearly plan" [C, store description]. The marketing site says only "Download Stronglifts for free" [C].
- US: $11.99 a month, $29.99 a quarter, $59.99 a year, $4.99 a week, and "StrongLifts Pro 5 Years" at $199.99-$239.99 [S, App Store page].
- Australia: A$17.99 a month, A$44.99 a quarter, A$89.99 a year, A$7.99 a week, five years A$299.99-399.99 [S, [AU page](https://apps.apple.com/au/app/id488580022)].
- No lifetime; reviews from 2024 mention a former "Lifetime Pro" (note 04). The help centre has an article "What happened to StrongLifts Power Pack?" [C, [support](https://support.stronglifts.com/category/162-purchase)].

**Features and differentiators** [C, site].

- Programs: StrongLifts 5x5, 5x5 Intermediate, Madcow 5x5, with Lite, Mini, Plus and Ultra variations.
- Automatic progression "adds weight after successful sets" and automatic deload after repeated failures; both configurable.
- Warm-up and plate calculators, one-tap set logging, rest timer, logging from the notification, assistance work, exercise replacement, 100+ exercise videos.
- Charts for weight, estimated 1RM, volume and reps; Apple Health sync; iOS-Android sync.
- No AI, no social. Distinctive: it was "the first weightlifting app to automate progressive overload" [C].

**Scale.** "5m+ app downloads", "30m+ workouts logged", "100k+ five star reviews" [C, site]; "Over 3 million lifters" and "more than 200,000 five-star reviews" [C, store text]. Third party: about $50K a month [T: Adapty band, Oct 2026, note 03]; 4.6M installs, 230.8K monthly active users and under $10K a month [T: AppGoblin, note 03]. The estimates disagree fivefold.

**Company.** Seller Stronglifts Limited [S]; Google Play lists the developer in Hong Kong [S]. Founder Mehdi Hadim, "a lifter, coach and author from Belgium", started the site on 1 May 2007 and the app in 2011, funded from savings; the site once drew "more than 1.5 million unique visitors each month" [C, [About](https://stronglifts.com/about/)]. Staff: not stated.

**Growth.** A long-running content site and newsletter around one method; brand search ("5x5", "stronglifts"). No chart presence and no visible paid activity.

**2025-2026 trajectory** [S, version history]. Twenty-two of 25 releases list only fixes. Exceptions: Ukrainian localisation (9 May 2025); a new home screen and "a rebuilt Apple Watch app" with Digital Crown controls, complications and a Smart Stack card (5 Oct 2026); body-weight logging (16 Oct 2026). Momentum: down. The product barely changes, and written reviews have collapsed since the app became subscription-only (see "Recent written reviews" below).

**Strengths.** Clarity for beginners and automated progression; 77,003 US ratings at 4.85 [S]. It remains the reference implementation that Strong and Gym Day name in their own descriptions [C, store descriptions].

**Weaknesses.**

- The paywall: "dropping 60 bucks a year" is rejected in the app's own subreddit, and a documented switching path runs from the StrongLifts app to Hevy (note 06).
- Android sentiment: 18,803 one-star ratings, 18.5% of the total, against 1.1% on iOS [S].
- Rigidity: "This app used to be flexible, but now it's rigid" (featured AU review, 24 Oct 2026, three stars) [S, [AU page](https://apps.apple.com/au/app/id488580022)].
- One method; lifters outgrow it.

**Recent written reviews** [S, review-mining job tables, store reviews collected 11 Dec 2026; how to read them: Part 5].

- Average, last 12 months: US App Store 2.22 (n=416) against a store average of 4.85; Google Play US 1.47 (n=542) against 4.17.
- Most-mentioned themes in 1-2-star reviews: App Store, price or paywall 89%, updates or redesign 52%, billing, cancellation or refund 27%, logging experience 19% (n=313); Google Play, price or paywall 94%, updates or redesign 41%, billing, cancellation or refund 19%, programs or plans 16% (n=783).
- Signals well above the 17-app rate: mentions of a lifetime or one-time purchase in 29.0% of Google Play reviews (rate 2.5%); objections to subscriptions in 19.4% of Google Play reviews (rate 1.7%); 'too expensive' statements in 8.3% of Google Play reviews (rate 1.4%).
- Low points flagged in 2025-2026: App Store, version 4.3.2 (Sep 2026, 9 reviews, average 1.00), version 4.3.3 (Sep 2026, 45 reviews, average 1.47), the month of Sep 2026 (52 reviews, average 1.31).
- Switching statements (number of reviews, all stores): towards it from spreadsheets (2); away from it to Hevy (8), a notes app or paper (4), spreadsheets (3).
- Incidents and complaints in the reviews (the review job's reading: note 14 and `DATA/reviews/trackers/app_dossiers_trackers.md`): subscription-only on Android from August 2025 (version 4.0) and on iOS from version 4.1.x (January 2026), when the App Store monthly average fell from 4.0-4.5 (September-November 2025) to 2.72; reviewers say earlier one-time 'Power Pack' purchases are no longer honoured; a log-in requirement in May 2026 brought reports of users locked out of years of data (76 App Store reviews that month, average 1.99).

**Threat and lesson.** Threat: low [I]. Lessons: a single well-explained program still converts beginners; a hard paywall on a formerly free tool wrecks recent reviews (written reviews of the last 12 months average 2.22 on the US App Store and 1.47 on Google Play) while the all-time iOS average still shows 4.85; and a single-program app is easy to clone, as five tier-2 5x5 apps in the universes show (Part 4).

---

## 2.10 FitNotes

**Snapshot**

| Item | Value | Label and source |
|---|---|---|
| Listing | "FitNotes - Gym Workout Log"; summary "A clean, simple, powerful workout tracker. Free to use, and no ads - ever." | [S] [Google Play](https://play.google.com/store/apps/details?id=com.github.jamesgay.fitnotes) |
| iOS | None from this developer. Two unrelated iOS apps use the name (1,485 and 586 US ratings) | [S] iOS dataset; [C] [FAQ](https://www.fitnotesapp.com/faq/) |
| Google Play | 4,225,249 installs (band 1M+); 31,738 ratings at 4.81; 1.9% one-star | [S] Play dataset |
| Charts | Play free: AU #189, CA #185 | [S] Play dataset |
| Search | Play US top 10 for 12 of 67 keywords; #1 for "gym log", "workout log", "gym diary", "workout journal"; #2 for "workout tracker" and "gym tracker" | [S] Play dataset |
| Dates | Released 16 Mar 2013; last update 24 Oct 2025 (v25.1), 413 days before the snapshot | [S] Play dataset |

**Positioning and target user.** "A clean, simple, powerful workout tracking app only available on Android"; "Free to use and no ads - ever!" [C, [fitnotesapp.com](https://www.fitnotesapp.com/)]. Target: Android lifters who want a private notebook with no account, no subscription and their data in a file.

**Platforms.** Android only. "FitNotes is only available for Android devices" and "there aren't any plans to develop an iOS/iPhone version at the moment" [C, FAQ]. No watch app or web client is mentioned.

**Pricing and free tier.** Everything is free; the Play listing shows no in-app purchases and no ads [S; note 04]. Support is voluntary through a separate paid app, "FitNotes Supporter" ($6.99; 55,441 installs; 1,546 ratings at 4.80), which "also unlocks additional exercise types" [S, Play dataset; C, FAQ]. If every Supporter install had paid the US price, lifetime gross would be about $390K over ten years; the real figure is lower [I].

**Features and differentiators** [C, Play description].

- Daily log navigated by swiping; calendar with filters ("days where I did bench press and lifted more than 80kg for at least 5 reps").
- Exercise database with custom categories; resistance and cardio types; routines by day; rest timer; comments on sets.
- Backup to device, Dropbox or Google Drive; CSV export; Android automatic backup and a dark theme in version 25 ("Just 11 short years after the initial release") [C, [release notes](https://www.fitnotesapp.com/release_25/)].
- No exercise videos, programs, progression, AI, social features or cloud account.

**Scale.** The developer publishes no user figure. Store: 4.2M installs [S]. Third-party revenue: none found.

**Company.** An individual developer in the United Kingdom [S, Play developer country]. No company, staff or funding found (note 05).

**Growth.** Search and reputation only. It holds first place on four logging keywords on Play (note 02) and is recommended in 7 of 38 community threads (note 06).

**2025-2026 trajectory.** One release (version 25, October 2025) in the period. The release notes say the custom automatic backup "may be removed in a future update to allow technical efforts to be focused elsewhere" [C]. Momentum: flat but durable.

**Strengths.** "No subscription or account, offline, CSV" (note 06). 4.81 after 13 years [S]. Trust: nothing to cancel and nothing to lose.

**Weaknesses.** "The ui is old but effective" (note 06). No guidance, media, sync between devices or iPhone version. A single maintainer and a 13-month gap since the last update.

**Recent written reviews** [S, review-mining job tables, store reviews collected 11 Dec 2026; how to read them: Part 5].

- Average, last 12 months: Google Play US 4.81 (n=523) against a store average of 4.81.
- Most-mentioned themes in 1-2-star reviews: Google Play, feature requests 38%, price or paywall 31%, logging experience 23%, progress charts 15% (n=26).
- Low points: no version or month in 2025-2026 is flagged.
- Switching statements (number of reviews, all stores): towards it from a notes app or paper (3), Hevy (2).
- Incidents and complaints in the reviews (the review job's reading: note 14 and `DATA/reviews/trackers/app_dossiers_trackers.md`): none.

**Threat and lesson.** Threat: medium on Android [I]: it anchors the expectation that logging is free. Lesson: privacy, offline use and export earn recommendations that advertising cannot buy; a donation model does not fund development; and iPhone users who want this have nowhere obvious to go.

---

## 2.11 Symmetry

**Snapshot**

| Item | Value | Label and source |
|---|---|---|
| Listing | "Symmetry: Gym Workout Tracker", subtitle "Weight Training Fitness Log AI"; on Play "Symmetry: AI Gym Workout Log" | [S] [App Store](https://apps.apple.com/us/app/id6474446718), [Google Play](https://play.google.com/store/apps/details?id=club.symmetry.application) |
| iOS ratings | US 7,436 at 4.80 (89.0% five-star, 1.7% one-star); AU 210; GB 469 | [S] iOS dataset; App Store page |
| Google Play | 3,041,668 installs (band 1M+); 405,420 ratings at 4.79; 0.2% one-star; 759 written reviews | [S] Play dataset |
| Charts | iOS US free #72, grossing #99. Play US free #91, grossing #148; AU free #132 | [S] both datasets |
| Search | iOS US top 10 for 0 of 67 keywords, top 50 for 9 (best "gym" #13). Play US top 10 for 2 ("gym app" #6, "gym" #7) | [S] both datasets |
| Dates | Released 4-5 Jun 2025; last update 9 Dec 2026 (v8.1.0) | [S] both datasets |
| Release pace | 25 iOS versions between 12 May and 9 Dec 2026: one every 9 days; 12 in the last 90 days | [I] version history |

**Positioning and target user.** "Symmetry es la app de gimnasio que decide qué entrenas, cuánto peso mueves y cuándo subir" (the gym app that decides what you train, how much weight you move and when to go up) [C, [symmetry.club](https://www.symmetry.club/)]. Store text: "Get an aesthetic body with the world's #1 gym app! Free and ad-free ... replaces a personal trainer by creating 100% personalized workout plans powered by AI" [C, iOS dataset]. Target: young lifters who want a physique goal, a plan and a game; Spanish-speaking first.

**Platforms.** iPhone and Android. No Apple Watch app ("Not yet"), no Wear OS and no web app are listed [C, [Symmetry vs Hevy](https://symmetry.club/en/comparisons/symmetry-vs-hevy), updated 7 Nov 2026]. The App Store page lists English only, yet several product names are Spanish ("Plan Mensual", "Symmetry Pro Anual Oferta") [S].

**Pricing and free tier.**

- Free: logging, a custom AI routine, "up to 4 routines", ranks, no ads; Pro "adjusts weight and reps for every set from your last session" [C, comparison page]. The free plan "reportedly includes a custom routine, 4 routines, and 2 plans" [C, [llms-full.txt](https://symmetry.club/llms-full.txt)].
- Spain: "12,99 €/mes o 39,99 €/año" [C, site, checked 20 Oct 2026].
- US [S, App Store page]: monthly $14.99; annual $59.99 and $49.99; "Anual Oferta" $34.99; weekly $6.99. A competitor lists $14.99 and $49.99 [T: Hevy].
- Australia [S, [AU page](https://apps.apple.com/au/app/id6474446718)]: monthly A$22.99; annual A$59.99, A$74.99 and A$79.99; offers A$29.99 and A$39.99.
- Trial: an annual product is named "Free Trial", but featured reviewers say "There's no free trial" (AU, 25 Feb 2026) [S].

**Features and differentiators.**

- Plans and AI: "Tu rutina, creada por IA" in under a minute from experience, goal, days and equipment; automatic progressive overload in Pro; "Symmetry Intelligence", a chat assistant ("Pregúntame lo que quieras. Sé todo sobre ti") [C, site]. An "AI Body Scan" that "analyzes your body from a photo" [C, store description].
- Ranks: nine tiers from Iron to Symmetric, per exercise, muscle and overall, percentile-based by sex and bodyweight; "solo el 1 % llega al último" [C, site].
- Social: feed, kudos ("respetos"), friend discovery from contacts (31 Jul 2026), tags, head-to-head challenges (29 Jun 2026) [S, version history].
- Logging: supersets (17 Aug 2026), rep ranges and RPE (15 Oct 2026), offline workouts and routines (29 Jun and 25 Aug 2026), measurements and progress photos (26 Oct 2026) [S, version history].
- Imports: "Import your history from Hevy, Strong, or Liftoff in seconds" (29 Jun 2026) [S, version history]. Export: not found.
- Distinctive: the combination of a free generated routine, ranks and a feed, in Spanish and English.

**Scale.** Company [C, [llms.txt](https://symmetry.club/llms.txt) and [press article](https://symmetry.club/en/articles/rc-app-week-ny)]: "more than 3.5 million downloads in about 16 months after launch" (Oct 2026); 1M+ active users and 4.9M+ completed workouts (May 2026); "from zero to more than 50,000 subscribers in just over 16 months" ("50,000 paying subscribers"), marked by a RevenueCat plaque at its New York App Week (19-22 Oct 2026). Store: 405,420 Play ratings on 3.0M installs, a ratio of 13.3% against a segment median near 1% (note 02). Third-party revenue estimate: not found.

**Company.** Symmetry Club LLC, registered in Dover, Delaware; the team is remote [C, llms-full.txt]. Founded in 2024 by three friends from Spain who studied mathematics and computer engineering in the Netherlands; the About page names them as co-founders and lists 15 people [C, [Quiénes somos](https://www.symmetry.club/es/quienes-somos)]. Before the app all three ran YouTube channels, with more than 350,000, 50,000 and 20,000 subscribers; the channels are now paused [C, [press article](https://symmetry.club/en/articles/rc-app-week-ny)]. Funding: not mentioned. Stated aim: to become "la herramienta de desarrollo personal número 1 del mundo" [C].

**Growth.**

- Creator-led from the start: the founders already knew "what growing on YouTube feels like" [C, press article].
- "January 2026 was when everything changed. We found the way to tell the Symmetry story on TikTok, with content creators all over the world"; the team includes "more than 60 content creators" [C, press article].
- In-app virality: workouts and records appear in friends' feeds, "how Symmetry started spreading from one friend to the next" [C, press article].
- Rating volume on Play, which lifts store conversion [I].
- Comparison and "best apps" pages in two languages [C, llms.txt].
- Listing credibility: two of the four testimonials in the store description carry the same names as two of the co-founders named on the About page [S, iOS dataset description; C, About page]. I could not tell whether that is coincidence.

**2025-2026 trajectory** [S, version history]. Launched June 2025. In the seven months visible: imports and offline mode (June-August 2026), a redesigned ranking system (25 Aug), a Library tab and new guided workout (10 Sep), multi-angle technique videos and a rank calculator (26 Sep), a performance release (7 Oct), rep ranges and RPE (15 Oct), measurements (26 Oct), a "Show off" share flow (2 Dec), "Your 2026 on Symmetry" recap (9 Dec). Momentum: steep; it is one of four trackers released since 2025 with more than 1,000 US ratings (section 1.1).

**Strengths.** A generated routine in the free tier; ranks; fast shipping; 4.8 on both stores [S]. It imports from three competitors.

**Weaknesses.**

- Not covered in notes 06 or 07; its audience is outside those communities.
- Featured reviews: "just a worse version of liftoff" (AU, 18 Feb 2026); "Not good for advanced trainees", with onboarding called "irritatingly patronising" (GB, 12 Oct 2026); "dont even connect to Apple Watch" (GB, 2 Nov 2026); a paying user whose progress "se borró" (AU, 4 Sep 2026); "u can only select three workouts before it's maxed out" (GB, 7 Apr 2026) [S, [AU](https://apps.apple.com/au/app/id6474446718) and [GB](https://apps.apple.com/gb/app/id6474446718) pages].
- Thin English-market presence: 7,436 US and 210 Australian iOS ratings [S].
- No watch app, export or lifetime plan.

**Recent written reviews** [S, review-mining job tables, store reviews collected 11 Dec 2026; how to read them: Part 5].

- Average, last 12 months: US App Store 4.25 (n=118) against a store average of 4.80; Google Play US 4.63 (n=1,315) against 4.79.
- Most-mentioned themes in 1-2-star reviews: App Store, price or paywall 48%, billing, cancellation or refund 33%, bugs or crashes 24%, programs or plans 14% (n=21); Google Play, price or paywall 32%, bugs or crashes 17%, feature requests 17%, programs or plans 15% (n=60).
- Low points flagged in 2025-2026: App Store, version 7.20.0 (Nov 2026, 10 reviews, average 3.20), version 7.15.0 (Oct 2026, 9 reviews, average 3.33); Google Play, the month of Jul 2025 (18 reviews, average 3.89), the month of Jul 2026 (16 reviews, average 3.94).
- Switching statements (number of reviews, all stores): towards it from Liftoff (2).
- Incidents and complaints in the reviews (the review job's reading: note 14 and `DATA/reviews/trackers/app_dossiers_trackers.md`): 41% of its App Store reviews are in Spanish or Portuguese and the median Google Play review has three words, so English keyword themes under-count; Google Play volume swings between about 200 reviews a month (February-March and November 2026) and 13-16 (July-August 2026), and 17 February 2026 alone has 22 five-star reviews of three words or fewer; the 12 App Store reviews of December 2026 average 2.83 and several say the trial screen cannot be closed.

**Threat and lesson.** Threat: medium to high for young and Spanish-speaking lifters [I]. Lesson: the Liftoff formula travels; three founders with their own YouTube audiences reached 50,000 paying subscribers in 16 months by pairing ranks with a free generated plan and a creator network. For a new entrant it shows that the beginner end of the market is won on short video and status, and that a non-English home market can be the wedge.

---

## 2.12 Alpha Progression

**Snapshot**

| Item | Value | Label and source |
|---|---|---|
| Listing | "Alpha Progression Gym Tracker", subtitle "Workout Planner & Lifting Log" | [S] [App Store](https://apps.apple.com/us/app/id1462277793), [Google Play](https://play.google.com/store/apps/details?id=com.alphaprogression.alphaprogression) |
| iOS ratings | US 2,367 at 4.92 (95.2% five-star, 0.8% one-star); AU 412; GB 874 | [S] iOS dataset; App Store page |
| Google Play | 2,095,025 installs (band 1M+); 21,600 ratings at 4.80; 2.6% one-star | [S] Play dataset |
| Charts | iOS DE grossing #80. Play: DE free #63 and grossing #24; US grossing #78; GB grossing #86; AU free #157 | [S] both datasets |
| Search | iOS US top 10 for 0 of 67 keywords, top 50 for 5. Play US top 10 for 5 (#6 "hypertrophy" and "progressive overload") | [S] both datasets |
| Dates | iOS release 23 Sep 2019, last update 14 Nov 2026 (v7.7.1). Android release 16 Dec 2019, last update 12 Nov 2026 | [S] both datasets |
| Release pace | 25 iOS versions between 13 Dec 2025 and 14 Nov 2026: one every 14 days; 4 in the last 90 days | [I] version history |

**Positioning and target user.** "Build muscle, build strength" [C, [alphaprogression.com](https://alphaprogression.com/en)]. "Stop guessing. Pro builds your plan and recommends weight and reps for every set, adapting to how strong you are today. Free logging, no account"; "Most gym apps only record what you did. Alpha Progression plans what you should do next" [C, iOS dataset]. Target: hypertrophy-focused gym-goers who want evidence-based programming without a coach.

**Platforms.** iPhone and Android [C, site]. The App Store page lists phone only: no iPad layout and no watch app [S]. Thirteen app languages [S]. No web logger [C, [llms.txt](https://alphaprogression.com/llms.txt)].

**Pricing and free tier.**

- Free: "unlimited workout logging, all 795 exercise videos, your own plans, measurements, rest timer, records, achievements, plan sharing and CSV export. No ads" [C, store description]; no account needed.
- Pro: plan and workout generator, per-set progression recommendations, detailed charts, multiple gyms, RIR, periodization and deloads, plate and warm-up calculators, exercise evaluations [C, site].
- US: $12.99 a month or $79.99 a year; 14-day trial on the annual plan for new customers; no lifetime [C, site]. "[Legacy]" products at $24.99 and $99.99 remain listed [S].
- Refunds: "We offer a full refund on request, including payments after a trial or subscription renewal" [C, site FAQ]. I found no equivalent promise on the other apps' pages I read.
- Australia: A$19.99 a month, A$119.99 a year; legacy A$39.99 and A$149.99 [S, [AU page](https://apps.apple.com/au/app/id1462277793)].

**Features and differentiators** [C, store description].

- Plan generator: goal, days, session length, priority muscles and the gym's equipment produce a split, exercises, sets and rep ranges; beginners and advanced lifters "get fundamentally different plans".
- A recommendation for every set, "based on your previous workouts and what you have already done today"; "set 3 is not set 1".
- 795 exercises "filmed in a real gym with certified trainers", each with an evaluation of how well it builds muscle.
- Logging "in two taps" with RIR; Live Activity rest timer (23 Apr 2026); offline; multiple gym profiles with their own weights.
- Not labelled AI; no chat; no social feed; plans can be shared.
- Export: CSV by email, download or clipboard (Sep-Nov 2026) [S, version history]; Apple Health and Health Connect [C, site].

**Scale.** "5M+" downloads, "40K+ ratings" [C, site]; "25 million workouts logged" and "App of the Day on the App Store, twice" [C, store description]; 1M+ Play downloads and 795 exercises [C, llms.txt, verified 5 Sep 2026]. Third party: about $65K a month on iOS [T: ScreensDesign snippet, note 11].

**Company.** Alpha Progression GmbH, Eschborn, Germany (note 05). Two founders, a self-taught programmer and a former personal trainer; founded 2019, launched January 2020, bootstrapped; revenue "fell to nearly zero" in the 2020 lockdowns (note 11). "Small, independent team based in Germany" [C, site].

**Growth.** A German home market (Play grossing #24 in Germany) [S]. A blog, podcast and glossary in German and English; an affiliate programme for fitness creators [C, [press page](https://alphaprogression.com/en/press)]. A vendor roundup that discloses its conflict (note 07). Founders' Reddit accounts linked from the site (note 06). In 2026 the app went from two languages to 13 [S, version history].

**2025-2026 trajectory** [S, version history]. Plan-editor imports (13 Dec 2025); exercise database sorted by popularity (6 Mar 2026); Live Activity (23 Apr); Spanish, French and Brazilian Portuguese (1 Jul); Turkish, Italian, Polish (28 Jul); Dutch, Swedish, Danish, Norwegian (August); Japanese (2 Sep); more export options (24 Sep). Momentum: steady; the 2026 investment is distribution, not features.

**Strengths.** The highest iOS rating in the set, 4.92 with 95.2% five-star [S]. "Volume progression" and "auto-regulation" in vendor comparisons (note 07). A free tier that already contains logging, videos and export.

**Weaknesses.** "Learning curve" and "gym-oriented, steeper learning curve" (note 07). The generator is behind the paywall: "you can't generate a workout plan without being forced into a subscription" (featured AU review, 21 Jan 2025) [S, [AU page](https://apps.apple.com/au/app/id1462277793)]. No watch app, no iPad layout, no social layer. Low English-market visibility: no US top-10 keyword on iOS.

**Recent written reviews** [S, review-mining job tables, store reviews collected 11 Dec 2026; how to read them: Part 5].

- Average, last 12 months: US App Store 4.67 (n=58) against a store average of 4.92; Google Play US 4.74 (n=553) against 4.80.
- Most-mentioned themes in 1-2-star reviews: App Store, too few 1-2-star reviews in the sample to rank themes (n=12); Google Play, price or paywall 65%, logging experience 21%, feature requests 20%, billing, cancellation or refund 13% (n=71).
- Signals well above the 17-app rate: 'worth the money' statements in 4.7% of Google Play reviews (rate 2.0%); 'worth the money' statements in 8.0% of App Store reviews (rate 4.2%).
- Low points flagged in 2025-2026: Google Play, the month of Sep 2025 (46 reviews, average 4.09).
- Switching statements (number of reviews, all stores): towards it from Hevy (2), RP Hypertrophy (2).
- Incidents and complaints in the reviews (the review job's reading: note 14 and `DATA/reviews/trackers/app_dossiers_trackers.md`): one dip, September 2025 on Google Play (4.09 on 46 reviews against 4.7-4.8 in other months).

**Threat and lesson.** Threat: medium within hypertrophy and in German-speaking markets [I]. Lesson: keep the notebook free and sell the thinking. Per-set recommendations are the clearest paid value in the segment, and this app earns the best ratings while charging four times Hevy's price.

---

## 2.13 StrengthLog

**Snapshot**

| Item | Value | Label and source |
|---|---|---|
| Listing | "StrengthLog – Workout Tracker", subtitle "Workout Log & Programs" | [S] [App Store](https://apps.apple.com/us/app/id1434229662), [Google Play](https://play.google.com/store/apps/details?id=com.styrkelabbet.Styrkelabbet) |
| iOS ratings | US 3,829 at 4.85 (90.0% five-star, 0.8% one-star); AU 397; GB 811 | [S] iOS dataset; App Store page |
| Google Play | 449,616 installs (band 100K+); 12,066 ratings at 4.65; 5.1% one-star | [S] Play dataset |
| Charts | None | [S] both datasets |
| Search | iOS US top 10 for 1 of 67 keywords, top 50 for 15. Play US top 10 for 6 ("lift log" #6, "powerlifting" #7) | [S] both datasets |
| Dates | Android release 23 Oct 2018; iOS 7 Nov 2018; last update 9 Dec 2026 (v9.2.4) | [S] both datasets |
| Release pace | 25 iOS versions between 17 Feb and 9 Dec 2026: one every 12 days; 19 in the last 90 days | [I] version history |

**Positioning and target user.** "THE WORLD'S MOST GENEROUS WORKOUT TRACKER"; "100% gains, 0% ads"; "No trial that suddenly locks you out" [C, iOS dataset]. "Lift weights. Make progress. Repeat." and "Built by lifters, for lifters" [C, [strengthlog.com/app](https://www.strengthlog.com/app/)]. Target: serious recreational lifters and powerlifters who read the company's training content.

**Platforms.** iPhone, iPad and Apple Watch [S, App Store page]; Android and Wear OS; watch apps are in the free tier [C, site].

**Pricing and free tier.**

- Free [C, site]: unlimited logging, 600+ exercises, custom exercises, "up to five programs and workout templates combined" with linear progression, calendar, history, records, basic statistics, five goals or streaks, monthly challenges, up to 25 friends.
- Premium: unlimited programs and templates, double and triple progression, percentage-of-1RM and RPE/RIR programming, advanced statistics, muscle heat maps, premium programs, the MCP connector.
- US: $16.90 a month, $37.90 for three months, $109.00 a year; no lifetime [S, App Store page].
- Australia: A$24.90, A$55.90 and A$159.00 [S, [AU page](https://apps.apple.com/au/app/id1434229662)].
- Trial: "First-time Premium users can try it free for 14 days" [C, site].

**Features and differentiators.**

- Content: "200+ programs and workouts" for strength, bodybuilding and powerlifting [C, site]; exercise demonstrations filmed by the team, now one with a man and one with a woman per exercise [S, version 8.1 notes].
- Strength Levels (17 Feb 2026): compare overall and per-lift strength with other users on 200 exercises; later suggests "specific sets to get you to the next level" [S, version history].
- Planning: a calendar on the home screen, schedule programs, a new Program Builder with "Smart Blocks" (14 Sep 2026) [S].
- Social (19 Oct 2026): friends, feed, "fist bump", challenges. "We're starting with a limit of 25 friends and no public profiles. That's deliberate. We're not building an influencer platform" [S, version 9.1 notes].
- Assistants: Premium users can "connect StrengthLog to ChatGPT or Claude through MCP, giving your AI assistant read-only access"; from 24 Nov 2026 the user may allow it "to plan workouts directly in your calendar" but not edit history [S, version history]. No in-app AI.
- Integrations: Strava in both directions (19 Oct 2026), Apple Health, Health Connect [S; C].
- Seasonal engagement: a 24-door "Christmas Calendar" of challenges and an annual report on 1 January [S, version history].

**Scale.** "100,000+ monthly users" [C, site]. The content site draws about 290K organic visits a month [T: Semrush, Oct 2026, note 10]. Third-party revenue estimate: not found.

**Company.** Styrkelabbet AB, Sweden [S]. "A small, Sweden-based company of seven people"; three co-founders; a Swedish strength blog from 2011, the app from 2018, StrengthLog.com from 2020 [C, [About](https://www.strengthlog.com/about/)]. Funding: not stated; presumed bootstrapped (note 05).

**Growth.** Content: "over a thousand free blog articles and podcast episodes" [C, About], with 2,597 sitemap URLs (note 10). A newsletter and free PDF guides [C]. Release notes written with humour and candour, which get quoted.

**2025-2026 trajectory** [S, version history]. Version 8.0 Strength Levels (17 Feb 2026); menu split (April) reversed on 9 Dec 2026: "You disagreed. Loudly and clearly"; version 9.0 reorganisation, calendar and Program Builder (14 Sep); version 9.1 social, MCP and Strava (19 Oct); single-effort challenges and premium Strength Level filters (12 Nov); MCP write access and full-detail sharing (24 Nov). Momentum: up in product; no chart presence.

**Strengths.** A free tier that includes watch apps and unlimited logging; named in three community threads (note 06); "Best for powerlifting programs" in JEFIT's comparison (note 07). A developer that reverses unpopular changes publicly.

**Weaknesses.** The highest price in the set ($109 a year). Redesign fatigue: "Formerly great, now just OK ... changing things for the sake of changing things", with no opt-out from Strength Levels (featured US review, 27 Sep 2026) [S, App Store page]. Play score 4.65 with 5.1% one-star [S]. One iOS top-10 keyword in the US.

**Recent written reviews** [S, review-mining job tables, store reviews collected 11 Dec 2026; how to read them: Part 5].

- Average, last 12 months: US App Store 4.52 (n=75) against a store average of 4.85; Google Play US 4.29 (n=152) against 4.65.
- Most-mentioned themes in 1-2-star reviews: App Store, too few 1-2-star reviews in the sample to rank themes (n=18); Google Play, price or paywall 34%, bugs or crashes 24%, updates or redesign 23%, logging experience 20% (n=74).
- Signals well above the 17-app rate: praise for the free tier in 25.5% of App Store reviews (rate 9.4%); praise for the free tier in 13.1% of Google Play reviews (rate 6.8%).
- Low points flagged in 2025-2026: App Store, the month of Sep 2026 (13 reviews, average 3.46); Google Play, version 7.2.4 (Aug 2025, 9 reviews, average 3.33), the month of Sep 2026 (13 reviews, average 3.62), the month of Sep 2025 (10 reviews, average 3.70).
- Switching statements (number of reviews, all stores): fewer than two statements for any pair.
- Incidents and complaints in the reviews (the review job's reading: note 14 and `DATA/reviews/trackers/app_dossiers_trackers.md`): the version 9.0 redesign pulled September 2026 down to 3.46 on the App Store and 3.62 on Google Play (13 reviews each); reviewers date the five-template limit for free users to October 2026.

**Threat and lesson.** Threat: low to medium [I]. Lesson: an evidence-based content site is a slow but real acquisition channel for a logger. StrengthLog's 2026 choices are a template for adding social and AI without alienating a utility-minded base: friends capped at 25, no public profiles, assistant access read-only by default and opt-in for writing.

---

## 2.14 MacroFactor Workouts

**Snapshot**

| Item | Value | Label and source |
|---|---|---|
| Listing | "MacroFactor Workouts: Tracker", subtitle "Gym Planner, Fitness Coach" | [S] [App Store](https://apps.apple.com/us/app/id6737156524), [Google Play](https://play.google.com/store/apps/details?id=com.sbs.train) |
| iOS ratings | US 5,181 at 4.84 (90.7% five-star, 1.1% one-star); AU 340; GB 449 | [S] iOS dataset; App Store page |
| Google Play | 133,511 installs (band 100K+); 3,763 ratings at 4.75; 2.9% one-star | [S] Play dataset |
| Charts | iOS CA grossing #85. Play grossing: US #66, GB #84 | [S] both datasets |
| Search | iOS US top 10 for 1 of 67 keywords, top 50 for 8. Play US top 10 for 0 | [S] both datasets |
| Dates | Released 11-12 Jan 2026; last update 9 Dec 2026 (v1.5.1) | [S] both datasets |
| Release pace | 24 iOS versions in 11 months: one every 14 days; 7 in the last 90 days | [I] version history |

**Positioning and target user.** "Workout tracker that auto-adjusts to maximize gains"; "Premium by design"; "Ad-free, privacy-first experience" [C, [macrofactor.com/workouts](https://macrofactor.com/workouts/)]. It "is built to help you follow a structured training program, not just generate workouts day by day" [C]. Target: evidence-minded lifters, largely existing MacroFactor nutrition subscribers, willing to pay without a free tier.

**Platforms.** iPhone and iPad (large-screen layout, Aug-Sep 2026) [S, App Store page; version history]; Android. No watch app is listed. English, plus German from 19 Nov 2026 [S].

**Pricing and free tier.**

- "It does not offer a free subscription tier"; 7-day trial [C, store description].
- US: $11.99 a month, $47.99 a half year, $71.99 a year [C, [price page](https://macrofactor.com/workouts/price/)]. Bundle with the nutrition app: $89.99 a year.
- Subscribers to MacroFactor active before 1 Jan 2026 "receive free access to MacroFactor Workouts through January 12, 2027", then the bundle price [C, price page].
- Australia: A$19.99 a month, A$79.99 a half year, A$99.99 a year; bundle A$149.99 [S, [AU page](https://apps.apple.com/au/app/id6737156524)].

**Features and differentiators** [C, site unless stated].

- Smart Generation: a program from goals, schedule, experience, equipment and multiple gym profiles, with "clear targets for sets, reps, and RIR". Split options including PPL (30 Sep 2026) and ULUL plus accessories (5 Nov); four rep-progression schemes (static, linear, reverse linear, undulating); per-day duration and "Training Density" options (2 Dec) [S, version history].
- Smart Progression: "driven by rule-based logic, not generative AI ... changes in weight and reps follow clear rules versus black-box guidance".
- Library: "900+ strength training exercises", "600+ exercise demo videos with three camera angles", technique videos by Jeff Nippard; "Over 500 new exercise videos" in December 2026 [S, version history].
- Logging: supersets, partial reps, myoreps, RIR, left and right sides, smart warm-ups, plate calculator by available plates, exercise swaps; Live Activity (12 May 2026) [S].
- Imports: select Jeff Nippard programs (the user must own them) and spreadsheet programs; "You cannot import past workout data from other apps".
- Data: "Export your data any time"; "Data is private and will never be sold"; body metrics shared with the nutrition app, with "no shared coaching features" yet.
- No social features.

**Scale.** "★ 4.8 rating | 200k+ downloads" [C, site]. Third party: about $200K a month [T: Adapty, Sep 2026; header band $100K; note 03]. The sister nutrition app ranks #11 grossing on the US App Store and #8 on Play (note 03).

**Company.** Stronger By Science Technologies LLC, United States [S]. The nutrition app grew from a spreadsheet by a Stronger By Science co-founder and was "closing in on 75,000 paying subscribers" in June 2023; no outside funding [note 11; T]. Staff: not found.

**Growth.** Cross-sell: a free first year for the nutrition app's subscribers (note 05). A creator with a large audience supplies technique videos and importable programs (note 07). A monthly newsletter, a public roadmap, a subreddit and a Facebook group [C, [January 2026 newsletter](https://macrofactor.com/mm-jan-2026/)].

**2025-2026 trajectory** [S, version history]. Launch 12 Jan 2026; exercise search and wider rep ranges in Smart Progression (19 Jan); cardio (31 Jan); warm-up schemes (28 Mar); program-generation customisation and more importable programs (20 Apr); Live Activity and end-of-workout review (12 May); large-screen layout (25 Aug); revamped generation with PPL and periodization schemes (30 Sep); German (19 Nov); 500 exercise videos and advanced generation options (2 Dec). Apple Health was "the next major release" in January [C, newsletter]; its status is not verified. Momentum: up; the test comes on 12 January 2027, when promotional access ends for legacy subscribers [I].

**Strengths.** Trust: "No monetizing user data. No dark patterns"; "priced ok and included with MF subscription" (note 06). "Smart Progression, detailed periodisation, 900+ exercises and deep analytics" in Alpha Progression's comparison, which ranks it third (note 07). Equipment-aware generation: praise for "itemizing the equipment in my garage gym" (note 06).

**Weaknesses.** "Dense interface and no free tier" (note 07). A thread titled "am I the only person not liking what WO generates" (note 06). Featured reviews: "over engineered, unintuitive ... Way too many clicks to just see what I did on an exercise last session" (US, 12 Jun 2026, two stars); "if it were not included for free in the promotional bundle, I wouldn't pay for it" (AU, 28 Jan 2026) [S, [US](https://apps.apple.com/us/app/id6737156524) and [AU](https://apps.apple.com/au/app/id6737156524) pages]. No watch app, no history import, no social layer.

**Recent written reviews** [S, review-mining job tables, store reviews collected 11 Dec 2026; how to read them: Part 5].

- Average, last 12 months: US App Store 4.10 (n=308) against a store average of 4.84; Google Play US 4.16 (n=466) against 4.75.
- Most-mentioned themes in 1-2-star reviews: App Store, feature requests 56%, programs or plans 50%, logging experience 48%, price or paywall 33% (n=48); Google Play, logging experience 52%, feature requests 37%, price or paywall 33%, exercise library 28% (n=60).
- Low points flagged in 2025-2026: App Store, version 1.1.8 (Apr 2026, 11 reviews, average 2.82); Google Play, version 1.3.1 (Sep 2026, 8 reviews, average 3.25), the month of May 2026 (15 reviews, average 3.33), the month of Sep 2026 (12 reviews, average 3.08).
- Switching statements (number of reviews, all stores): towards it from Fitbod (5), RP Hypertrophy (3), Hevy (2), JEFIT (2); away from it to Hevy (5).
- Incidents and complaints in the reviews (the review job's reading: note 14 and `DATA/reviews/trackers/app_dossiers_trackers.md`): 385 reviews in the launch month (January 2026) at about 4.3; monthly averages of 3.3-3.7 in April-May 2026 on 9-21 reviews.

**Threat and lesson.** Threat: medium in the premium, evidence-based niche [I]. Lesson: a trusted brand with a paying audience can launch a tracker with no free tier at $72 a year and collect 5,181 US ratings in 11 months. For a newcomer without that audience the transferable parts are the transparency ("rules, not AI"), the privacy stance and equipment-aware planning.

---

# Part 3. Brief profiles (B-list)

Store facts are [S] from the iOS and Play datasets and from each US App Store page (links given), 11 Dec 2026. Quoted positioning is [C] from the store description. Prices are the US App Store in-app purchase list; durations are inferred from product names where the store gives none. "Read" lines are my inference [I]. "Releases in 90 days" comes from the version history file.

### 3.1 Stronger - Gym Workout Planner (Atlas Smart Technologies LTD, United Kingdom)
- Store: iOS 18,234 US ratings at 4.77, AU 1,798, GB 6,329; six US top-10 keywords; no chart position; [App Store](https://apps.apple.com/us/app/id1621719397). Play 648,577 installs, 11,588 ratings at 4.65, last updated 20 Apr 2026.
- Positioning: "The workout tracker that coaches your plan and shows how strong you really are"; "Over 2 million lifters have trained with Stronger".
- Product: version 7.0 (24 Nov 2026) is "a whole new app, rebuilt from the ground up": a plan coached week by week, daily insights "from your sleep and readiness", a strength score and 18 ranks. iPhone only on the App Store page.
- Price: monthly $12.99 (also $19.99); annual products at $29.99, $39.99, $49.99, $59.99 and $69.99. A competitor's table lists no free tier and a 7-day trial [T: Hevy]. Note 04 records reviews of a forced paywall ("greed machine behind a pay wall", 1 Dec 2026).
- Scale: about $50K a month [T: Adapty band, note 03].
- Reviews [S, review-mining job tables and its reading of the reviews, `DATA/reviews/trackers/`; how to read them: Part 5]: written reviews of the last 12 months average 3.06 on the US App Store (n=210) and 2.97 on Google Play US (n=202), against store averages of 4.77 and 4.65; price or paywall is mentioned in 62% and 54% of 1-2-star reviews; reviewers date a hard paywall to December 2025-January 2026 (Google Play, January 2026: 71 reviews averaging 2.51), describe an unskippable questionnaire that leads to a paid plan, and several say they arrived from TikTok.
- Read: converging on the Liftoff and Symmetry formula (ranks plus a coached plan) with visible price testing; the Android app has not been updated since 20 April 2026.

### 3.2 Gym WP (Leal Apps, Brazil)
- Store: Play 10,160,592 installs, 141,756 ratings at 4.53, ads; #12 grossing and #62 free in Brazil; five US top-10 keywords; [Google Play](https://play.google.com/store/apps/details?id=com.lealApps.pedro.gymWorkoutPlan). iOS 2,349 US ratings at 4.80, with an Apple Watch app; [App Store](https://apps.apple.com/us/app/id1524374229).
- Positioning: "Build muscle, lose weight and gain strength with Personalized Workout Plan optimized just for you - for free"; "join over 5 million users"; the iOS text claims "97.8% of users saw improved gym outcomes".
- Price: $9.99 a month, $23.99 a quarter, $49.99-$59.99 a year; Australia A$12.99 and A$59.99 (note 04 matrix).
- Recent: "Smart Suggestions" from workout history (18 Jul 2026); iOS 27 redesign (7 Dec 2026); a 2026 retrospective on Android.
- Reviews [S, review-mining job tables and its reading of the reviews, `DATA/reviews/trackers/`; how to read them: Part 5]: written reviews of the last 12 months average 3.83 on Google Play US (n=145) and 3.74 on the US App Store (n=35), against 4.53 and 4.80; price or paywall is mentioned in 55% of 1-2-star Google Play reviews and the developer replies to 76% of them; reviewers report that since October 2025 the free iOS version no longer runs saved workouts.
- Read: the second-largest tracker by Play installs, built on Brazil and on ads; little presence in English-speaking iPhone markets.

### 3.3 "Gym Workout Tracker & Fitness" (BG.Studio, Vietnam)
- Store: Play 11,165,817 installs, the most of any tracker; 65,831 ratings at 4.42; ads and purchases of $3.99-$79.99; released 16 Sep 2024; last update 27 Oct 2026; free charts India #16, Brazil #28, Canada #113, US #127; no US top-10 keyword; [Google Play](https://play.google.com/store/apps/details?id=com.asianmobile.gymworkout). No iOS app from this publisher.
- Positioning: "over 500 expertly curated gym exercises"; routines generated from age, goals and available equipment.
- Reviews [S, review-mining job tables and its reading of the reviews, `DATA/reviews/trackers/`; how to read them: Part 5]: the 2,100 written US reviews collected (all since 17 Jul 2026) average 3.67 against a store average of 4.42; ads are the leading theme in 1-2-star reviews (56% of 402); 49% of the reviews are five-star reviews of three words or fewer; October 2026 alone brought 730 reviews, 128 of them 1-2-star reviews about ads; reviewers treat it as an ad-funded workout app, not a tracker.
- Read: 11 million installs in 27 months with no search ranking points to paid or cross-promoted installs. It is evidence of large, low-revenue Android demand in India and Brazil, not a product benchmark.

### 3.4 Gym Day (individual developer, Canada)
- Store: Play 1,935,449 installs, 30,219 ratings at 4.77; iOS 1,401 US ratings at 4.78; 16 iOS releases in 90 days; [App Store](https://apps.apple.com/us/app/id1409190654), [Google Play](https://play.google.com/store/apps/details?id=com.anthonyng.workoutapp).
- Positioning: a "gym workout planner and tracker" with built-in plans: "Stronglifts, 5x5, Madcow, Push Pull Legs (PPL), Starting Strength".
- Price: Premium $5.99 a month, $29.99 a year, $79.99 lifetime; a separate "Coach" subscription at $4.99 a month or $34.99 a year.
- Recent: a new Apple Watch app (3 Nov 2026); per-exercise units (8 Nov); pausing workouts, target RPE and planned weights (10 Dec); 100+ stretching exercises (15 Sep).
- Read: one developer, nearly two million Android installs and Strong-level prices; a realistic picture of what a solo tracker can reach.

### 3.5 Befit (3Apps Solutions, Brazil)
- Store: iOS 3,124 US ratings at 4.79 (released 4 Jan 2025); Play 1,886,314 installs, 12,500 ratings at 4.41; #3 grossing and #22 free in Brazil; [App Store](https://apps.apple.com/us/app/id6504535443), [Google Play](https://play.google.com/store/apps/details?id=app.befit).
- Positioning: "Join +3.5 million users!" (the Play text says 2.5 million); "an intuitive workout tracker & workout planner built for gym and home training" with muscle-recovery tracking.
- Price: $19.99-$23.99 a month, $54.99 for six months, annual products from $34.99 to $69.99: the highest monthly price among trackers.
- Recent: in-app events "Befit 3.0 Is Here" and "Last PR of the Year"; import of workouts "from a photo, a document or straight from Befit Coach" (8 Dec 2026).
- Read: the fastest riser in Brazil; shows that a tracker can gross near the top of a national chart at planner prices.

### 3.6 My Workout Plan (MyWorkoutPlan LLC, United States)
- Store: Play 1,666,168 installs, 13,599 ratings at 4.75, ads, Wear OS; iOS 353 US ratings at 4.76 with iPad and Apple Watch; [App Store](https://apps.apple.com/us/app/id1444899366), [Google Play](https://play.google.com/store/apps/details?id=com.myworkoutplan.myworkoutplan).
- Positioning: "Plan your training, follow it set by set, and see which muscles you actually worked, against research-based weekly targets. 7,600+ exercises, 8,600+ videos".
- Price: Pro $2.99 a month or $19.99 a year, the cheapest subscription in the set.
- Recent: version 3.0 with a new design and "3x more" exercises (3 Nov 2026); Spanish (21 Nov); "personalized AI workout plans" (11 Dec 2026).
- Read: a 2016 Android planner relaunching itself; competes on price and library size.

### 3.7 GymUp (individual developer, Russia)
- Store: Play 1,045,277 installs, 12,576 ratings at 4.58, Wear OS; iOS 28 US ratings; [Google Play](https://play.google.com/store/apps/details?id=com.adaptech.gymup), [App Store](https://apps.apple.com/us/app/id1560475376).
- Positioning: "a workout notebook for those who are focused on the results"; "60+ curated programs from top coaches - more than half are free"; users discuss programs and exercises in the app.
- Price: single features at $1.99 each; Pro $4.99 a month, $12.99 for three months, $24.99 a year; "Full Access forever" $99.99. The privacy label says "Data Not Collected".
- Recent: heart rate and calories from a watch through Health Connect; export moved from Google Fit to Health Connect (Android).
- Read: an Android notebook from 2013 with pay-per-feature unlocks; small on iPhone.

### 3.8 BurnFit (Bunnit, South Korea)
- Store: Play 591,069 installs, 11,164 ratings at 4.65, ads; iOS 145 US ratings at 4.83; 24 iOS releases in 90 days; 17 languages; [App Store](https://apps.apple.com/us/app/id1503464984).
- Positioning: "What did you lift last time? You shouldn't have to remember"; logging "in as little as 10 seconds"; "2M+ users worldwide", "85M+ workout logs", "Consistent BurnFit users log workouts for an average of 22.8 months".
- Product: AI workout planner, meal tracking, body progress, Apple Watch.
- Price: PRO $9.99 a month; $49.99-$69.99 a year; Australia A$14.99 and A$69.99-99.99 (note 04 matrix).
- Read: a Korean leader; its "10-second log" framing and retention statistic are strong copy.

### 3.9 GymKeeper (GDev, Russia)
- Store: Play 552,453 installs, 8,816 ratings at 4.70; last update 30 Mar 2026; [Google Play](https://play.google.com/store/apps/details?id=com.kg.app.sportdiary). An iOS app with the same name belongs to another developer and has no ratings.
- Positioning: "No subscriptions & no ads - one-time purchase only!"; 300+ animated exercises, 20+ programs, resistance-band support.
- Price: one-time purchase; items from $0.99 to $39.99.
- Read: the Android one-time-purchase option; slow release pace.

### 3.10 Gymwork (South Korea)
- Store: Play 466,302 installs, 10,652 ratings at 4.72; purchases $7.49-$229.99; updated 1 Dec 2026; [Google Play](https://play.google.com/store/apps/details?id=pro.godok.gymwork). No iOS listing in the project dataset.
- Positioning: "Not sure what to do at the gym?"; "Chosen by over 1,000,000 users worldwide"; "Workout routines created by pro athletes - just follow along".
- Read: influencer and athlete routines as the hook; a Korean-market product.

### 3.11 Progression (individual developer, Sweden)
- Store: Play 407,618 installs, 4,080 ratings at 4.73; released 2013; last update 16 Jun 2026; tier 3; [Google Play](https://play.google.com/store/apps/details?id=workout.progression.lite). No iOS app from this developer.
- Positioning: "Zero ads. Zero interruptions. Just pure workout tracking"; "nearly 500,000 fitness enthusiasts"; 300+ exercises and programs.
- Read: a veteran Android log with a loyal base and little momentum.

### 3.12 GAINSFIRE (individual developer, Germany)
- Store: Play 288,606 installs, ads, #104 grossing in Germany; iOS 11 US ratings; one release in 2026 (9 Jun); [App Store](https://apps.apple.com/us/app/id1170920787).
- Positioning: "just like a pen and paper workout diary"; "We deliberately refrain from explaining the correct execution of individual exercises".
- Price: tips of $1.49-$9.99 and "Professional" packs at $44.99-$129.99; what the packs include was not verified.
- Read: a deliberate anti-feature stance for a German audience; low activity.

### 3.13 FitHero (FitHero, LLC, United States)
- Store: Play 115,894 installs, 1,053 ratings at 4.64, three US top-10 keywords; iOS 187 US ratings at 4.78; [App Store](https://apps.apple.com/us/app/id1465707550).
- Positioning: "Free to use and with no ads"; 400+ exercises with video demos; pre-made routines.
- Price: premium $5.99 a month, $12.99 a quarter, $39.99 a year (also $29.99), $1.99 a week.
- Recent: "Live workouts are here!" (12 Nov 2026); a sister stretching app, FlexHero (4 Sep 2026).
- Read: a small, honest free tracker; little reach.

### 3.14 Gravitus (Gravitus, Inc.)
- Store: iOS 3,390 US ratings at 4.83 since 2015, with Apple Watch; 11 releases in 90 days; [App Store](https://apps.apple.com/us/app/id965383840). Android launched on 30 Aug 2026: 3,491 installs, 28 ratings [S, own Play check, 11 Dec 2026, [Google Play](https://play.google.com/store/apps/details?id=com.gravitus.app)].
- Positioning: "a workout tracker built for lifting. Log a set in a tap, follow a program that adds the weight for you ... No ads".
- Price: "Gravitus Pro" items at $7.99-$12.99 and $49.99-$79.99.
- Recent: "Programs that progress for you ... With Pro, it happens automatically" (2 Oct 2026); weights prefilled for every lift (3 Nov); a new look with how-to tips and current training maxes (16 Nov); a Strength Score.
- Read: an old social lifting log relaunched around automatic progression; a small competitor in the gap described in section 1.6.

### 3.15 Gymaholic (individual developer)
- Store: iOS 3,475 US ratings at 4.58 since 2013; runs on iPhone, iPad, Apple Watch, Apple TV and Vision Pro; Family Sharing; [App Store](https://apps.apple.com/us/app/id648518560). No Android listing from this developer in a Play search on 11 Dec 2026.
- Positioning: "Log every set from your Apple Watch. No phone, no fumbling"; "850+ exercises with interactive 3D animations".
- Price: $3.99 a month, $31.99 a year; older one-time "Pro" ($4.99) and "Pro Gold" ($14.99) products remain.
- Recent: an "AI Workout Generator & Recommendations ... Powered by Apple Intelligence", also on the watch (14 Sep 2026).
- Read: the deepest Apple-platform coverage; on-device generation avoids server cost.

### 3.16 GymBook (Appwise GmbH)
- Store: iOS 2,461 US ratings at 4.79 since 2013; five US top-10 keywords (#3 "workout journal"); iPhone, iPad, Apple Watch; 11 releases in 90 days; [App Store](https://apps.apple.com/us/app/id650113307). No Android listing found.
- Positioning: "efficiently create, log and analyze your workouts at the gym - all in a beautiful and minimalist user interface"; 400+ exercises.
- Price: features sold singly at $3.99-$5.99 (export, assistant, cloud, timer, extra exercises); Pro $1.99 a month, $8.99 a year, $22.99 lifetime; Australia A$2.99, A$14.99, A$39.99 (note 04 matrix). Privacy label: "Data Not Collected".
- Community: "really worth it ... lifetime subscription is only ~24 EUR" (note 06).
- Read: the price floor for a paid iPhone tracker and proof that a private, Apple-only log survives 13 years.

### 3.17 Arrow (LevelUp App Studios LLC)
- Store: iOS 9,827 US ratings at 4.79, AU 1,132, GB 1,660; released 23 Dec 2023; iPhone only; 14 releases in 90 days; [App Store](https://apps.apple.com/us/app/id6451746641). No Android listing found.
- Positioning: "a workout tracker, macro tracker and calorie counter for iPhone that connects your training and your diet in one loop"; "When your training stalls, Arrow can update your calories".
- Price: "Gold Access" at $4.39-$5.99 and $29.99-$34.99; "Diamond Access" at $17.49-$79.99; a "Secret Discount" product.
- Recent: Nutrition, "a complete calorie and macro tracker built into Arrow" (13 Nov 2026); widgets and Liquid Glass (5 Dec).
- Read: training plus nutrition in one loop is its difference; nearly 10,000 US ratings in three years without Android.

### 3.18 Keep Trainer (Calorie Tech Ltd., Keep)
- Store: iOS 14,038 US ratings at 4.77, last update 29 Jun 2026 with bug-fix notes only; Play 8,563,042 installs, 109,832 ratings at 4.61, last update 25 Aug 2026; classed as an AI planner on iOS and as programs on Play; [App Store](https://apps.apple.com/us/app/id1287964023).
- Positioning: "your AI fitness coach for gym and home training" with set logging and 3D exercise demos; the Play text still leads with "Google Play Best App of 2018".
- Price: no purchases listed on the US App Store page; Play purchases $0.99-$69.99.
- Read: the international edition of a Chinese fitness platform, large by installs and barely maintained.

### 3.19 MuscleWiki (MuscleWiki SEZC)
- Store: iOS 4,168 US ratings at 4.82 with iPad and Apple Watch; [App Store](https://apps.apple.com/us/app/id1096827640). Android 3,065,994 installs, 19,463 ratings at 4.31, ads [S, own Play check, 11 Dec 2026, [Google Play](https://play.google.com/store/apps/details?id=com.musclewiki.macro); the app is not in the project's Play dataset].
- Positioning: "AI Workout Planner, Gym Log & Exercise Library. Simple, Ad-Free & Works Offline"; a body-map exercise finder; "Over 1,600+ exercises with clear video demonstrations".
- Price: $4.99 a month, $29.99 a year.
- Recent: Apple Watch and health sync plus strength benchmarks (18 Aug 2026); PDF, CSV and Excel export (24 Nov 2026).
- Read: an exercise directory that grew a tracker; its content is the acquisition channel.

### 3.20 Volt (Volt Athletics, Inc., United States)
- Store: iOS 16,947 US ratings at 4.72; Play 548,977 installs, 2,434 ratings at 4.24; classed as an AI planner on iOS; [App Store](https://apps.apple.com/us/app/id1189345596).
- Positioning: "a real strength & conditioning plan built for your sport ... Built by CSCS-certified coaches. Personalized by AI. Trusted by 2M+ athletes"; "Cortex AI personalizes your weights".
- Price: plans at $9.99-$19.99 a month, $39.99 for three months, $64.99-$129.99 a year.
- Recent: up to three concurrent programs (29 Jul 2026); new flexible programs (1 Oct 2026).
- Read: team-sport heritage with a coach product; adjacent to trackers, not a logger.

### 3.21 Liftosaur (Liftosaur, LLC, solo developer)
- Store: iOS 468 US ratings at 4.85, with Apple Watch; Play 109,611 installs, 1,242 ratings at 4.92; #1 for "weight lifting" in US Play search; [App Store](https://apps.apple.com/us/app/id1661880849), [site](https://www.liftosaur.com/).
- Positioning: "the most customizable weightlifting app"; Liftoscript, "a simple text language for building workouts like code"; built-in GZCLP and 5/3/1.
- Price: $4.99 a month, $39.99 a year, $99.99 lifetime; Australia A$6.49, A$49.99, A$129.99 (note 04 matrix).
- Recent: friends who can "optionally edit their programs", pitched at close circles and coaches (16 Nov 2026).
- Community: seven Hacker News threads; its MCP server is praised; "UI is a bit clunky"; a Wear OS app is its top-voted request with 125 votes (note 06). About $3K a month in 2024 [T, note 11].
- Read: small in volume, large in enthusiast mindshare; the reference for editable automatic progression.

### 3.22 HeavySet (Runloop Ltd)
- Store: iOS 1,275 US ratings at 4.56; iPhone only; [App Store](https://apps.apple.com/us/app/id1171500310).
- Positioning: a "gym log / workout tracker for weightlifting, bodybuilding and strength training" with rep ranges, AMRAP sets, RPE, a tempo metronome and plain-text routine import and export.
- Price: one "Lifetime Intermediate" purchase at $19.99 (A$29.99); free users are limited in how often they can run routines (note 04).
- Recent: one feature release in 2026 (25 Nov, accessibility and CSV import); the previous one was in 2022.
- Read: a one-time price anchor with little maintenance.

### 3.23 Bolt (nomtasticapps, LLC)
- Store: iOS 1,373 US ratings at 4.80; iPhone only; [App Store](https://apps.apple.com/us/app/id1439649927).
- Positioning: "Apple App of the Day 2021"; "the simplest workout tracker and discovery platform on iOS"; workouts over SharePlay.
- Price: "Bolt Pro" items from $1.99 to $99.99.
- Recent: one bug-fix release in 2026 (17 Sep); the last feature release was 16 Oct 2024.
- Read: a design-led indie that has stopped moving; 15 top-50 keywords and no top-10.

### 3.24 Iron (individual developer)
- Store: iOS 401 US ratings at 4.84; iPhone, iPad, Apple Watch; [App Store](https://apps.apple.com/us/app/id1479893244).
- Positioning: "A modern and completely free weightlifting workout tracker"; "There are no analytics, no tracking, no 3rd party SDKs and no account"; export as plain text or JSON.
- Price: free; "removed all in app purchases, Iron is now completely free" (31 Aug 2022).
- Recent: no developer release since 2022; the September 2022 entry carries an Apple compatibility note.
- Read: an unmaintained free app that still ranks #3 for "gym tracker" and #8 for "workout tracker" in the US. It shows both the demand for a free private logger on iPhone and how much an exact-match title is worth in App Store search.

### 3.25 Stacked (M4L, Inc.)
- Store: iOS 1,729 US ratings at 4.56; last update 7 Jun 2022; [App Store](https://apps.apple.com/us/app/id1116989938).
- Positioning: "FINALLY! A 100% FREE WEIGHTLIFTING APP ACTUALLY WORTH USING!"; a 2020 release added articles "from the Legion Athletics blog" to the home screen.
- Read: a brand-funded free tracker, now dormant.

### 3.26 Logr (Lurnex, Inc.)
- Store: iOS 28 US ratings at 4.96, released 17 Sep 2026, 25 releases in 72 days, 25 languages; free charts GB #53, CA #36, DE #45; [App Store](https://apps.apple.com/us/app/id6809832168). A Play listing with the same title (456 installs, released 8 Nov 2026) is under another publisher name; the link between the two is not verified.
- Positioning: "The gym log for lifters who train by the numbers"; ranks with "Top X%", suggested weight and reps, a focus mode.
- Price: $12.99 a month, $39.99 a year, $7.99 a week, plus "Exit Offer" products at $19.99-$24.99 a year and $6.99-$8.99 a month. The privacy label declares data used for tracking.
- Read: a paid-acquisition launch: chart positions in three countries with almost no ratings, exit-offer discounts and day-one localisation.

---

# Part 4. Other tier-1 and tier-2 strength trackers in the universes

These 45 apps are classed tier 1 or 2 in `ios/ios_universe.csv` or `android/gp_universe.csv` and are not profiled above. Facts are store-reported from the two datasets (11 Dec 2026); the note column quotes or paraphrases the store description. None was researched beyond the datasets. Publisher names are as the stores list them.

| App | Publisher (country where the store gives one) | Store facts [S] | Note |
|---|---|---|---|
| Fitlist | Fitmobi, LLC | iOS: 10,525 US ratings at 4.73; released 2013-09; updated 2026-03-27; 4 US top-10 keywords | Log and planner with 1,000+ exercises; shares workouts with coaches or clients; no update since 27 Mar 2026 |
| Gym Workout: Trainer & Tracker (FitCraft) | FitCraft Technologies | iOS: 4,522 US ratings at 4.76; released 2018-05; updated 2026-08-30 | Exercise-video library by body part with offline videos; a guide more than a log |
| Gym Exercises & Workouts (Adam First) | Adam First | iOS: 3,819 US ratings at 4.82; released 2018-01; updated 2026-10-12; 1 US top-10 keywords | Exercise dictionary with 140 predefined workouts and custom routines |
| Workout Planner - Gym Life | Nicola Eusebi | iOS: 2,754 US ratings at 4.58; released 2015-11; updated 2026-12-08; 2 US top-10 keywords | Simple planner-tracker; "2M+ people" [C]; #3 for "gym planner" in US App Store search |
| Corecircle | Connectful LLC | iOS: 2,700 US ratings at 4.76; released 2021-09; updated 2025-06-05 | Social fitness tracker; no update since 5 Jun 2025 |
| Starting Strength (Legacy) | Shabu Pty Ltd | iOS: 2,561 US ratings at 4.8; released 2015-09; updated 2026-07-09 | Paid ($14.99) single-program app; the description sends users to "Starting Strength Official" (released Feb 2026, 61 US ratings), which adds an AI coach chat |
| Weightlifting App (Gabriel Asel) | Gabriel Asel | iOS: 1,737 US ratings at 4.77; released 2017-08; updated 2026-11-03; 3 US top-10 keywords | Tracker "designed by workout enthusiasts"; #2 for "weight lifting" in US App Store search |
| 5x5 Workout - Zen Labs | Zen Labs | iOS: 1,636 US ratings at 4.72; released 2018-05; updated 2026-11-25; 1 US top-10 keywords | Free-to-start 5x5 program app |
| Fitness Point Pro | ZERO ONE GmbH | iOS: 1,431 US ratings at 4.38; released 2012-11; updated 2025-09-04; charts ca:paid#83, de:paid#34 | Paid ($6.99) edition of a 2012 tracker; "Over 9.000.000 downloads" [C]; no update since Sep 2025 |
| Fitness Point: Home & Gym | ZERO ONE GmbH | iOS: 1,164 US ratings at 4.39; released 2012-05; updated 2025-09-04 | Free edition of Fitness Point; no update since Sep 2025 |
| Liftly | WordLab Trading | iOS: 1,217 US ratings at 4.87; released 2026-04; updated 2026-11-29 | April 2026 entrant: free tracker with muscle ranks "from Newbie to GOAT" and programs |
| Strive (Gym Tracker & Log) | Artur Fijal (Poland) | iOS: 924 US ratings at 4.9; released 2023-06; updated 2026-11-07; 1 US top-10 keywords / Play: 102,779 installs; 3,687 ratings at 4.82; released 2023-06; updated 2026-11-04 | Solo developer; "no ads, no paywall spam"; #5 for "gym log" in US App Store search |
| Gym Workout Planner - Gym Plan | Gym Plan Limited | iOS: 678 US ratings at 4.73; released 2015-11; updated 2025-02-14 | Planner with recommended plans; no update since Feb 2025 |
| BAU5 Strength Workout Trainer | Gym Futuristic | iOS: 579 US ratings at 4.53; released 2014-04; updated 2024-07-22 | "Digital personal trainer"; no update since Jul 2024 |
| GymDone | Gor Aghavelyan (Armenia) | iOS: 386 US ratings at 4.78; released 2018-04; updated 2026-11-30 / Play: 2,966,121 installs; 11,221 ratings at 4.57; released 2018-04; updated 2026-12-05 | Planner-log with 686 exercise demos; its Play listing is classed as programs in the Play universe |
| 5x5 Workout Tracker (App Factory) | App Factory, LLC | iOS: 223 US ratings at 4.84; released 2020-06; updated 2026-07-10; 2 US top-10 keywords | 5x5 beginner program tracker |
| Gript | Gontech Ventures | iOS: 83 US ratings at 4.72; released 2026-06; updated 2026-12-02; 5 US top-10 keywords | June 2026 entrant; reads competitors' exports; #2 for "workout log" in US App Store search with 83 ratings |
| 5x5 Workout Lifting Tracker | Seetha Thangarasa | iOS: 74 US ratings at 4.73; released 2025-06; updated 2026-11-15; 1 US top-10 keywords | "5x5 without the subscription": free core, one-time Pro, no account |
| Reps: Workout Tracker Gym Log | KEVIN ROSENBERG | iOS: 60 US ratings at 4.95; released 2026-05; updated 2026-11-26 | May 2026 entrant: free, no ads, no account, no subscription |
| openGym | Duarte Lavouras Reis Santos | iOS: 56 US ratings at 4.96; released 2026-10; updated 2026-12-02; 2 US top-10 keywords | Oct 2026 app of the open-source openGym project (note 06): no account, ads, subscription or tracking; 5,600+ exercises |
| Gym Workout Log - Reps | Szymon Lukiewicz | iOS: 10 US ratings at 4.7; released 2026-08; updated 2026-12-04 | Aug 2026 entrant: no account, no paywall, offline |
| Styrka | Miki Piispanen | iOS: 9 US ratings at 4.56; released 2026-03; updated 2026-12-04; charts gb:paid#53, au:paid#33 | Paid ($0.99) minimal tracker; on paid charts in GB and AU |
| Simply5x5 | VOID (KR) | iOS: 7 US ratings at 4.43; released 2025-09; updated 2026-12-01; 2 US top-10 keywords | 5x5 tracker; #4 for "stronglifts" in US App Store search |
| Gym Arc | Irem Altunoz | iOS: 6 US ratings at 4.33; released 2026-09; updated 2026-12-08; 2 US top-10 keywords | Sep 2026 AI planner-tracker |
| Free Workout Planner: RoyalApp | Zurabi Devidze | iOS: 1 US ratings at 5; released 2026-04; updated 2026-04-07; 3 US top-10 keywords | Free planner, no account; #6 for "workout planner" in US App Store search with one rating |
| fin fitnesstracker | Tim Bodon (Germany) | iOS: no US ratings; released 2026-08; updated 2026-12-08; charts de:free#20, de:grossing#42 / Play: 14,679 installs; rating not shown; released 2026-09; updated 2026-12-07; ads; charts free:de#96, grossing:de#54 | German tracker launched Aug-Sep 2026; logging free; charts in Germany on both stores; the Play developer name suggests a creator brand [I] |
| ForgeFox | Craig Fox | iOS: no US ratings; released 2026-06; updated 2026-11-23; charts au:paid#74 | Paid ($2.99) training, nutrition and recovery dashboard |
| Lift Log: Workout Journal | Noah Wieser | iOS: no US ratings; released 2026-09; updated 2026-11-29; 2 US top-10 keywords | Sep 2026 gym journal; #7 for "workout journal" in US App Store search |
| PowerLog - Train smarter | JERNEJ KLANC1C | iOS: no US ratings; released 2026-10; updated 2026-12-10; charts de:paid#80 | Paid ($3.99) private training notebook; no account |
| Skullset | Kris Northfield | iOS: no US ratings; released 2026-10; updated 2026-10-19; charts de:paid#51 | Paid ($0.99) tracker for one program (Greyskull LP) |
| GymRun (Workout Tracker & Gym Plan Log) | GymRun Team (Germany) | Play: 2,184,341 installs; 17,346 ratings at 4.34; released 2015-03; updated 2026-12-10; charts grossing:de#93 | 2015 German Android tracker; highly customisable |
| Pumped Workout Tracker Gym Log | Tip Tap Apps (Latvia) | Play: 197,494 installs; 10,841 ratings at 4.62; released 2024-12; updated 2026-07-28 | Dec 2024 Android tracker; 10,841 ratings on 197K installs |
| 5x5 Workout Logger (SaraSoft) | SaraSoft (Netherlands) | Play: 73,253 installs; 1,064 ratings at 4.71; released 2015-07; updated 2026-12-05 | Android 5x5 logger with a single $9.99 purchase |
| BUFF - Gym Workout Tracker | B.U.F.F. Dudes (United States) | Play: 57,740 installs; 414 ratings at 4.7; released 2024-12; updated 2026-11-26; charts grossing:us#178 | Tracker from a fitness creator brand [I, from the publisher name] |
| FitNotes Supporter | James Gay (United Kingdom) | Play: 55,441 installs; 1,546 ratings at 4.8; released 2016-11; updated 2025-10-28; charts paid:in#4 | Paid ($6.99) donation app for FitNotes; #4 on India's paid chart |
| PuroFit | PuroFit (Hong Kong) | Play: 39,222 installs; rating not shown; released 2024-11; updated 2026-10-30; charts free:br#174 | All-in-one fitness app charting in Brazil |
| Gym Workout Tracker & Log (Yuri Koshiishi) | Yuri Koshiishi (Japan) | Play: 33,059 installs; 370 ratings at 4.71; released 2024-01; updated 2026-12-10 | Solo developer; "No ads"; 4 US top-10 keywords on Play |
| Kampp | Kampp (Brazil) | Play: 31,608 installs; rating not shown; released 2026-07; updated 2026-10-24; charts free:br#103 | Brazilian training app for combat-sport athletes (Jul 2026) |
| Sweatmates | KnightCollar Inc. (United States) | Play: 29,446 installs; 1,775 ratings at 4.79; released 2026-01; updated 2026-12-08; charts grossing:us#146 | Couples accountability app rather than a set logger (Jan 2026) |
| GymWorkout - Gym Log Tracker (TOMODEV) | TOMODEV JSC (Vietnam) | Play: 19,032 installs; rating not shown; released 2026-09; updated 2026-12-09; ads; charts free:in#108, free:br#175 | Sep 2026 ad-supported Android tracker charting in India and Brazil |
| Fitness Logbook | Fitness Logbook OÜ (Estonia) | Play: 16,695 installs; 202 ratings at 4.48; released 2022-04; updated 2026-12-06 | Minimalist planner and log |
| Power Log (Kotlan Apps) | Kotlan Apps (Russia) | Play: 7,369 installs; rating not shown; released 2025-07; updated 2026-11-09 | Android planner-tracker; free, no purchases listed |
| Hardn | Hardn Gym App (Brazil) | Play: 3,221 installs; rating not shown; released n/a; updated 2026-12-11; charts free:br#185 | Brazilian workout diary; free, no ads |
| Weightlifting Tracker - Vigor | Dev-Krsmanovic (Serbia) | Play: 1,775 installs; rating not shown; released 2026-05; updated 2026-12-10 | Offline, private Android tracker (May 2026); 3 US top-10 keywords on Play |
| Personal Trainer - Gym Log | mobile-squad (Australia) | Play: 809 installs; rating not shown; released 2026-04; updated 2026-12-08 | Offline tracker; one-off payment, "No subscriptions!" (Apr 2026) |

**Patterns in this group** [I, from the table]:

- **Single-program apps.** Five 5x5 trackers (Zen Labs, App Factory, Simply5x5, "5x5 Workout Lifting Tracker", SaraSoft), plus Starting Strength and Skullset. StrongLifts' method is a commodity; one clone sells itself as "5x5 without the subscription".
- **Anti-subscription and no-account positioning.** At least nine entrants lead with it: Reps, openGym, Gym Workout Log - Reps, the Seetha 5x5 app, Styrka, PowerLog, Vigor, Personal Trainer - Gym Log and Strive. This matches the community demand recorded in note 06, and none has more than 1,000 US ratings.
- **Long-tail search is open.** Gript ranks #2 for "workout log" with 83 ratings, RoyalApp #6 for "workout planner" with one rating, and Lift Log #7 for "workout journal" with none [S, iOS dataset]. Note 10 reached the same conclusion from other terms.
- **Dormant apps keep their ratings.** Fitlist (10,525 US ratings, no update since March 2026), Corecircle (June 2025), Gym Plan (February 2025), BAU5 (July 2024) and Fitness Point (September 2025).
- **National products chart locally.** fin in Germany; Kampp and Hardn in Brazil; a paid one-program app (Styrka) on the Australian and UK paid charts.

---

# Part 5. Summary tables for the deep-profile apps

Sources: iOS and Play datasets for ratings and installs; App Store pages (US and AU) for prices; version history file for releases. Lifetime and price ranges as explained in each dossier. Full row per app: `DATA/profiles/strength_trackers_comparison.csv`.

| App | iOS US ratings (score) | iOS AU ratings | Play installs (score) | US$ month / year / lifetime | A$ month / year / lifetime | Watch apps | iOS releases, last 90 days |
|---|---|---|---|---|---|---|---|
| Strong | 108,575 (4.86) | 13,420 | 4.38M (4.28) | 4.99 / 29.99 / 99.99 | 7.49 / 44.99 / 149.99 | Apple Watch, Wear OS | 3 |
| Hevy | 108,325 (4.92) | 20,535 | 9.12M (4.88) | 2.99 (also 3.99) / 23.99 / 74.99 | 4.99 (also 6.49) / 38.99 / 119.99 | Apple Watch, Wear OS | 16 |
| JEFIT | 47,554 (4.76) | 4,376 | 9.89M (4.50) | 12.99 / 69.99 / none | 19.49 / 99.99-105.99 / none | Apple Watch, Wear OS | 18 |
| Liftoff | 107,075 (4.83) | 6,309 | 2.25M (4.75) | 12.99 (also 14.99) / 79.99 / none | 19.99 / 119.99-129.99 / none | Apple Watch | 19 |
| Lyfta | 7,749 (4.81) | 1,067 | 5.27M (4.73) | 9.99-12.99 / 49.99-59.99 / 149 'Lyfta for Life' [T: Hevy table] | 19.99 (point) / 79.99-99.99 (points) / not determinable | Apple Watch, Wear OS | 14 |
| RepCount | 13,690 (4.85) | 1,921 | 592K (4.84) | 4.99 / 29.99 / none | 6.99 / 39.99 / none | none | 12 |
| Setgraph | 6,285 (4.72) | 1,105 | 93K (3.97) | 9.99 / 59.99 / 199.99 | 9.99 / 59.99 / 209.99 | Apple Watch | 4 |
| Boostcamp | 11,372 (4.85) | 806 | 726K (4.76) | 14.99 / 59.99 / none | 22.99 / 99.99 / none | Apple Watch (Dec 2026) | 6 |
| StrongLifts 5x5 | 77,003 (4.85) | 6,751 | 2.38M (4.17) | 11.99 / 59.99 / none; 5-year 199.99-239.99 | 17.99 / 89.99 / 5-year 299.99-399.99 | Apple Watch | 5 |
| FitNotes | no iOS app | n/a | 4.23M (4.81) | 0 / 0 / 0 (optional Supporter app 6.99) | 0 / 0 / 0 | none | n/a |
| Symmetry | 7,436 (4.80) | 210 | 3.04M (4.79) | 14.99 / 49.99-59.99 (offer 34.99) / none | 22.99 / 59.99-79.99 (offer 29.99-39.99) / none | none | 12 |
| Alpha Progression | 2,367 (4.92) | 412 | 2.10M (4.80) | 12.99 / 79.99 / none | 19.99 / 119.99 / none | none | 4 |
| StrengthLog | 3,829 (4.85) | 397 | 450K (4.65) | 16.90 / 109.00 / none | 24.90 / 159.00 / none | Apple Watch, Wear OS | 19 |
| MacroFactor Workouts | 5,181 (4.84) | 340 | 134K (4.75) | 11.99 / 71.99 (bundle 89.99) / none | 19.99 / 99.99 (bundle 149.99) / none | none | 7 |

| App | Free tier | Plans and AI | Social | Company-stated scale | Third-party revenue estimate |
|---|---|---|---|---|---|
| Strong | Unlimited workouts; 3 custom routines; charts, measurements, plate and warm-up calculators are PRO | None (no plan generation, no auto-progression, no AI) | None (share links only) | 5M+ users, 30M+ workouts [C site; older surfaces say 3M and 1.2M] | ~$100K/month [T: Adapty band, Oct 2026, App Store only] |
| Hevy | Unlimited logging, no ads; 4 routines, 7 custom exercises, 3 months of graphs | Hevy Trainer (Pro; algorithmic, 'uses no AI'); ChatGPT plugin and Claude connector on Hevy MCP; send workout to AI | Feed, follows, comments, leaderboards, gym profiles (Oct 2026), Strava posting | 18M+ athletes [C site Dec 2026]; 17M [C Oct 2026]; 15M+ and 112M+ workouts in 2025 [C store text] | $0.5-1M/month [T: Adapty, Sep 2026]; ~$800K MRR [T: Systemaic, Jul 2026] |
| JEFIT | Logging + 1,400+ exercises; 7 custom exercises, 2 plans, 14 days of progress stats, 3 lifetime watch workouts, 10 lifetime instant workouts | Adaptive Plan (AI, weekly re-planning), load progression, periodization, AI coach (Elite); Claude and ChatGPT connectors | Community posts, friends, contests, shareable recap | 13M+ members, 20M+ downloads [C site] | ~$100K/month [T: Adapty band, Sep 2026] |
| Liftoff | Core tracking, ranks, streaks, leaderboards, friends, ~600 exercises; Pro adds deeper rank analytics, long-range charts, AI food scanning | Workout generator; plan and weekly schedule builder (Nov 2026); Calorie Lens AI food scan (Pro) | Friends feed, friend/country/world leaderboards, seasons, quests, egg currency and shop | 4M+ lifters [C store text]; 44.7M+ workouts, 546.7M+ sets, 150k+ ratings [C site] | ~$600K/month, ~200K downloads/month [T: Adapty, Sep 2026] |
| Lyfta | Unlimited logging and routines, no ads; Premium: programs, advanced analysis, all-time charts, strength standards, plate and warm-up tools | AI workout generator; ready-made programs | Follow friends, share workouts, monthly challenges, streaks | 8M+ users, 600M+ lifts [C site]; 700M+ lifts [C press page, 25 Nov 2026] | ~$500K/month, ~400K downloads/month [T: Adapty, Sep 2026] |
| RepCount | Unlimited workouts, routines, custom exercises, sync, no ads; Premium: charts, PRs, supersets/drop sets, CSV export, in-workout history | None | None (share image) | 2M+ downloads [C] | not found |
| Setgraph | Limited free tier ('Unlock unlimited access with a Pro Membership'); exact caps not found | AI Workout Planner (goal, body-area priorities, activity types) | Folder sharing by link; share cards | 67,000+ lifters, 50M+ sets [C site] | $20-30K/month [T: Adapty/ScreensDesign snippets, conflicting] |
| Boostcamp | Programs, tracker, uncapped program builder; plate calculator 10 uses; Pro: personalised programs, auto progression, analytics, 20+ exclusive programs | AI coach questionnaire to program; create programs with AI (Mar 2026); Auto Progression (Pro, Oct 2026); Smart Workouts (Dec 2026); AI support assistant | Community feed (Jul 2026), photos, compare lifts with friends | 1.5M+ lifters, 120M+ workouts [C site]; 1.3M and 300M+ [C store text] | not found (<$10K/month AppGoblin snippet, low reliability) |
| StrongLifts 5x5 | None: 'requires a subscription to use' | Rule-based automatic progression and deload; no AI | None | 5M+ downloads, 30M+ workouts [C site]; 3M+ lifters [C store text] | ~$50K/month [T: Adapty band, Oct 2026]; <$10K [T: AppGoblin] |
| FitNotes | Everything free; no ads; no in-app purchases | None | None | not stated by the developer | not found |
| Symmetry | Logging, AI custom routine, up to 4 routines and 2 plans, ranks, no ads; Pro: weight and reps for every set, assistant | AI routine builder; AI body scan from a photo; Symmetry Intelligence assistant; automatic progressive overload (Pro) | Feed, friends, tags, head-to-head challenges, 9 ranks | 3.5M+ downloads, 50,000+ subscribers [C Oct 2026]; 1M+ active users [C May 2026] | not found |
| Alpha Progression | Unlimited logging, 795 exercise videos, own plans, records, CSV export, no ads, no account; Pro: generator, per-set recommendations, charts, periodization, calculators | Plan and workout generator; per-set progression recommendations; RIR, periodization, deloads (algorithmic, not labelled AI) | Plan sharing only | 5M+ downloads, 25M+ workouts, 40K+ ratings [C] | ~$65K/month iOS [T: ScreensDesign snippet] |
| StrengthLog | Unlimited logging, 600+ exercises, up to 5 programs/templates, linear progression, 25 friends, no ads; Premium: unlimited programs, double/triple progression, advanced stats, premium programs, MCP | No in-app AI; MCP connector for ChatGPT/Claude (read; optional calendar write) in Premium | Friends (max 25, no public profiles), fist bumps, challenges, Strength Levels | 100,000+ monthly users [C] | not found |
| MacroFactor Workouts | None ('premium by design') | Smart Generation and Smart Progression: 'rule-based logic, not generative AI' | None | 200k+ downloads [C site] | ~$200K/month [T: Adapty, Sep 2026] |

**Release pace, all profiled apps with an App Store page** [I, from `strength_trackers_version_history.csv`; the App Store lists at most 25 versions]:

| Average days between the last 25 iOS releases | Apps |
|---|---|
| Under 7 | Logr (3.0), BurnFit (3.8), JEFIT (4.8), Liftoff (4.8), Hevy (5.9) |
| 7 to 14 | Befit (7.5), Lyfta (8.4), Symmetry (8.8), GymBook (8.8), Gym Day (9.3), Volt (10.0), RepCount (10.1), Liftosaur (10.1), Gym WP (11.0), StrengthLog (12.3), Arrow (13.6), Stronger (13.8), Alpha Progression (14.0) |
| 14 to 30 | MacroFactor Workouts (14.4), MuscleWiki (15.7), Boostcamp (16.9), Gravitus (18.4), Gymaholic (18.7), FitHero (19.6), Strong (21.2), StrongLifts (22.8), Setgraph (25.5) |
| Over 30 or dormant | Bolt (61), GAINSFIRE (67), GymUp (76), Keep Trainer (115), My Workout Plan (118), HeavySet (132); Iron and Stacked have no developer release since 2022 |

**Recent written reviews, 17 trackers** [S, computed by the review-mining job from store reviews collected on 11 Dec 2026; tables in `DATA/reviews/trackers/` as last modified at 09:14 UTC, reformatted by `DATA/scripts/profiles_strength_05_review_lines.py`]. That job's own write-up is note 14 (`14_reviews_strength_trackers.md`), with a per-app file at `DATA/reviews/trackers/app_dossiers_trackers.md`. Both were completed while this file was being finished and take precedence where figures differ. I used its tables and its write-up; I did not read the review texts.

How to read these figures:

- **Sample.** 35,224 reviews of 17 apps: up to 500 most recent written reviews per app from the US App Store feed (plus 200 each from the Australian and UK feeds for the five largest apps), about 900 newest from Google Play US (more for Hevy, Liftoff, Symmetry, Lyfta and BG.Studio), and "most helpful" samples, which feed the theme, request and switching counts but not the averages.
- **A written review is not a rating.** Most star ratings arrive without text and written reviews skew critical, so the written-review average sits at or below the store average for every app here [I]. Compare the size of the gap between apps; do not read the written average as the "true" rating.
- **Themes and signals are keyword matches** on English text. They count mentions, not sentiment; within 1-2-star reviews a mention is a complaint in practice.
- **Switching counts** are reviews that state a move or a preference between two named products. They are rare (a few per thousand reviews) and show direction, not volume.
- **Flagged versions** have at least 8 reviews and average 0.7 stars below the app's sample average, or carry 25 points more 1-2-star reviews. **Flagged months** have at least 8 reviews and average 0.6 below the app's median month.
- **Store averages** in this section are the dataset values used in the snapshot tables.

| App | App Store US, last 12 months: average of written reviews (n) | App Store US, last 90 days (n) | App Store US store average | Google Play US, last 12 months (n) | Google Play US, last 90 days (n) | Google Play store average | Written reviews a month, last 90 days: App Store US / Play US | Play: 1-2-star reviews with a developer reply |
|---|---|---|---|---|---|---|---|---|
| Strong | 3.85 (n=287) | 3.95 (n=57) | 4.86 | 3.69 (n=190) | 3.68 (n=25) | 4.28 | 19 / 8 | 20% |
| Hevy | 4.88 (n=500, all written since 21 Nov 2026) † | same reviews † | 4.92 | 4.76 (n=7,416) | 4.79 (n=1,952) | 4.88 | 761 / 660 | 46% |
| JEFIT | 3.55 (n=249) | 3.55 (n=47) | 4.76 | 3.97 (n=712) | 3.79 (n=131) | 4.50 | 16 / 44 | 93% |
| Liftoff | 3.86 (n=500, all written since 27 May 2026) † | 3.81 (n=204) | 4.83 | 4.41 (n=2,674) | 4.57 (n=834) | 4.75 | 69 / 282 | 18% |
| Lyfta | 3.92 (n=75) | 3.59 (n=32) | 4.81 | 4.25 (n=1,048) | 4.10 (n=201) | 4.73 | 11 / 68 | 99% |
| RepCount | 4.81 (n=100) | 4.81 (n=31) | 4.85 | 4.33 (n=63) | 4.29 (n=21) | 4.84 | 10 / 7 | 100% |
| Setgraph | 3.84 (n=55) | 4.27 (n=11) | 4.72 | 3.16 (n=31) | 4.20 (n=5) | 3.97 | 4 / 2 | 98% |
| Boostcamp | 3.30 (n=84) | 3.12 (n=32) | 4.85 | 3.70 (n=243) | 3.94 (n=77) | 4.76 | 11 / 26 | 50% |
| StrongLifts 5x5 | 2.22 (n=416) | 1.90 (n=122) | 4.85 | 1.47 (n=542) | 1.42 (n=120) | 4.17 | 41 / 41 | 21% |
| FitNotes | no app | no app | n/a | 4.81 (n=523) | 4.81 (n=123) | 4.81 | n/a / 42 | 0% |
| Symmetry | 4.25 (n=118) | 4.04 (n=54) | 4.80 | 4.63 (n=1,315) | 4.60 (n=466) | 4.79 | 18 / 158 | 56% |
| Alpha Progression | 4.67 (n=58) | 4.39 (n=18) | 4.92 | 4.74 (n=553) | 4.58 (n=104) | 4.80 | 6 / 35 | 100% |
| StrengthLog | 4.52 (n=75) | 4.07 (n=27) | 4.85 | 4.29 (n=152) | 4.12 (n=51) | 4.65 | 9 / 17 | 88% |
| MacroFactor Workouts | 4.10 (n=308) | 3.84 (n=25) | 4.84 | 4.16 (n=466) | 3.86 (n=44) | 4.75 | 8 / 15 | 7% |
| Stronger - Gym Workout Planner | 3.06 (n=210) | 3.37 (n=35) | 4.77 | 2.97 (n=202) | 4.00 (n=29) | 4.65 | 12 / 10 | 5% |
| Gym WP | 3.74 (n=35) | 4.17 (n=6) | 4.80 | 3.83 (n=145) | 3.44 (n=18) | 4.53 | 2 / 6 | 76% |
| Gym Workout Tracker & Fitness (BG.Studio, Android) | no app | no app | n/a | 3.67 (n=2,100, all written since 17 Jul 2026) † | 3.59 (n=1,531) | 4.42 | n/a / 518 | 20% |

† The collected sample does not reach back 12 months, so the figure covers the period shown; Hevy's 500 US App Store reviews span 20 days.

What the review tables add to the profiles [I, from the table above and the files named]:

- **Healthy.** FitNotes (written average 4.81, store average 4.81), Hevy (4.88 on the US App Store, 4.76 on Play), RepCount on iOS (4.81), Alpha Progression (4.67 and 4.74) and Symmetry on Android (4.63).
- **Slipping.** StrongLifts (2.22 on iOS and 1.47 on Play over 12 months; 1.90 and 1.42 in the last 90 days), Stronger (3.06 and 2.97), Boostcamp on iOS (3.30; 3.12 in the last 90 days), JEFIT on iOS (3.55) and Strong (3.85 and 3.69).
- **Review volume tracks momentum.** Written reviews a month over the last 90 days: Hevy 761 on the US App Store and 660 on Play; BG.Studio's Android tracker 518; Liftoff 69 and 282; Symmetry 18 and 158; StrongLifts 41 and 41 (55% and 81% of its recent reviews are one-star); Strong 19 and 8.
- **Price or paywall is the leading low-star theme** on 16 of the 24 deep-profile listings that have at least 20 low-star reviews, covering 10 of the 14 apps [`theme_matrix_trackers.csv`]. Billing, cancellation or refund is among the four most-mentioned themes for Liftoff, Lyfta and StrongLifts on both stores; Symmetry on iOS; RepCount and Alpha Progression on Play.
- **Redesigns are the main self-inflicted wound.** "Updates or redesign" leads JEFIT's low-star reviews on both stores (59% on iOS, 39% on Play) and is among the four most-mentioned themes for Strong, JEFIT, Boostcamp and StrongLifts on both stores; Lyfta and Setgraph on iOS; Hevy and StrengthLog on Play. Strong's Android rollout of version 6 produced 131 written US reviews in March 2025 averaging 3.15, against about 20 a month in the four months before [`reviews_by_month_trackers.csv`].
- **Hevy is where switchers go.** Strong to Hevy 17 reviews, JEFIT to Hevy 12, a notes app or paper to Hevy 8, StrongLifts to Hevy 8, Fitbod to Hevy 6, MacroFactor Workouts to Hevy 5, spreadsheets to Hevy 5. The largest flow that does not end at Hevy is Fitbod to MacroFactor Workouts (5) [`switching_flows_trackers.csv`].
- **The most-named alternative is not an app.** A notes app, notebook or paper is named in 364 of 35,224 reviews (10.3 per 1,000) and a spreadsheet in 201 (5.7 per 1,000); Hevy is named in 113 reviews of other apps and Strong in 47. An AI chatbot is named in 131 reviews, 100 of them reviews of Hevy that average 4.76 stars [`competitor_mentions_trackers.csv`].
- **What reviewers ask for** (21,355 reviews in scope, 4,193 with a request cue) [`feature_requests_trackers.csv`]: cheaper or more free features 484 reviews (22.7 per 1,000); a program or template library 266; equipment variants or unilateral logging 218; a watch app 190 (18.7 per 1,000 on the App Store); exercise videos or instructions 175; a rest timer 173; more or custom exercises 173; charts and statistics 167; folders and search 142; cardio tracking 131; social features 123. Further down: a lifetime or one-time purchase 57, automatic progression suggestions 49, export or backup 48, import from another app 28.
- **Developer replies to 1-2-star reviews on Google Play** [`review_stats_trackers.csv`]: RepCount 100%, Alpha Progression 100%, Lyfta 99%, Setgraph 98%, JEFIT 93%, StrengthLog 88%, Gym WP 76%, Symmetry 56%, Boostcamp 50%, Hevy 46%, StrongLifts 21%, Strong 20%, BG.Studio's tracker 20%, Liftoff 18%, MacroFactor Workouts 7%, Stronger 5%, FitNotes 0%. The App Store review feed does not carry developer replies.
- **Very short five-star reviews lift some Android averages.** Share of the collected Google Play reviews that are five stars with three words or fewer [`review_stats_trackers.csv`]: BG.Studio's tracker 49%, Symmetry 47%, Liftoff 39%, Gym WP 24%, Lyfta 24%, Stronger 22%, Hevy 13%; at the other end MacroFactor Workouts 6%, Strong 5%, Setgraph 5%, StrongLifts 2%. The tables do not show why; in-app rating prompts are one possible cause [I].
- **Ads.** Complaints about ads appear in 8.9% of the reviews of BG.Studio's tracker, against 0.9% across the 17 apps on Google Play [`segment_signals_trackers.csv`].

---

# Part 6. Gaps and cautions

- **Not found:** founders, staff and funding for Strong (beyond the maker's name), Liftoff and Setgraph; revenue for every app except the third-party estimates quoted; Lyfta's and Liftoff's price-to-duration mapping; Setgraph's free-tier caps; a third-party revenue estimate for RepCount, FitNotes, Symmetry, Boostcamp and StrengthLog; MacroFactor's roadmap (page returned 404) and whether its Apple Health integration shipped.
- **Version history depth:** the App Store shows 25 versions, so 2025 is not visible for Hevy, JEFIT, Liftoff, Lyfta or Symmetry. Their 2025 changes come from company posts where available.
- **Release notes can be empty:** Lyfta and most Liftoff and StrongLifts notes are boilerplate, so their feature history is understated.
- **Company-stated user counts are marketing copy** and often inconsistent across surfaces (Strong 1.2M, 3M and 5M; Boostcamp 120M and 300M workouts; Lyfta 5M and 8M users). None is audited.
- **Third-party revenue estimates** are banded, usually App Store only, and conflict by up to fivefold (StrongLifts, Setgraph). Use them for rank order.
- **User voice** rests on notes 06 and 07, on the eight reviews Apple features per storefront page and, for 17 apps, on the review-mining job's tables and write-up (`DATA/reviews/trackers/`, note 14). I did not read the review texts. That job was still revising its tables while this file was written; the figures here come from the tables as last modified at 09:14 UTC on 11 Dec 2026. `profiles_strength_05_review_lines.py <out_dir>` regenerates the passages from the current tables (they were then placed in this file by hand); treat note 14 as the reference.
- **Google Play presence** for Gymaholic, GymBook, Arrow, HeavySet, Bolt, Iron and Stacked was checked with one Play search each on 11 Dec 2026; absence from those results is not proof that no Android app exists.
- **Tiers and segments** are the harvesters' classification. Keep Trainer and Volt are classed outside this segment in the universes and were profiled because the brief names them.
- **Possible conflicts of interest in sources:** price and feature comparisons published by Hevy, Symmetry, SensAI, JEFIT, Boostcamp and Alpha Progression are vendor pages; they are labelled [T] or attributed where used.

## Scripts and derived files

- `DATA/scripts/profiles_strength_01_store_facts.py`: builds per-app fact sheets from the datasets.
- `DATA/scripts/profiles_strength_02_appstore_pages.py`: parses cached App Store pages (fetches only missing ones; 15 US pages were fetched for this job at one request per six seconds, the rest came from the pricing job's cache).
- `DATA/scripts/profiles_strength_03_export_tables.py`: writes `strength_trackers_version_history.csv` and `strength_trackers_appstore_pages.csv` (e-mail addresses and @handles removed).
- `DATA/scripts/profiles_strength_04_build_comparison.py`: writes `strength_trackers_comparison.csv`; its `CURATED` block holds the researcher-entered fields with sources, and five written-review columns are copied from the review job's tables.
- `DATA/scripts/profiles_strength_05_review_lines.py`: reformats the review-mining job's tables into the "Recent written reviews" passages of this file and of notes 18, and checks that the phrases they rely on are still in that job's write-up. It fetches nothing and reads no review text.
