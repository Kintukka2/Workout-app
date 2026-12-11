# Programs, coaching, creator and brand training apps — competitor dossiers

Gym / strength focus, App Store and Google Play. State as of **11 December 2026**. Companion files in this folder: `programs_coaching_comparison.csv` (one row per app), `programs_coaching_store_facts.csv`, `programs_coaching_appstore_listing.csv`, `programs_coaching_iap.csv`, `programs_coaching_version_history.csv`, `programs_coaching_profile_facts.json`. Condensed version and segment overview: `research_notes/Gym workout apps store research/20_profiles_programs_coaching.md`.

## How to read this file

**Evidence labels** (every figure carries one):

- **[S]** store-reported — App Store or Google Play listing, chart feed or search result captured on 11 Dec 2026 (project datasets `ios/ios_apps_master.csv`, `ios/ios_charts.csv`, `ios/ios_keyword_rankings.csv`, `android/gp_apps_master.json`; App Store pages fetched the same day; Google Play details through `google-play-scraper`).
- **[C]** company-stated — the company's own site, help centre, release notes, press release or earnings release.
- **[P]** press-reported.
- **[T: name]** third-party estimate, estimator named.
- **[R]** review dataset — App Store / Google Play reviews collected on 11 Dec 2026 by the parallel review-mining job (`reviews/programs_brand/review_stats_programs_brand.csv`, `theme_matrix_programs_brand.csv`, `reviews_programs_brand.jsonl.gz`). "Recent sample" = the newest 500 US App Store reviews; shares are of that sample. That job was still running when this file was written, so treat its numbers as provisional.
- **[I]** my inference. **[BK]** background knowledge not re-verified. **not found** = could not be verified.
- **N03 … N11** = first-wave notes `03_market_size…` to `11_founder_stories…` in the notes folder.

**Store conventions.** "Ratings" on the App Store are lifetime counts per storefront; "installs" on Google Play are the store's cumulative counter. Chart ranks are Health & Fitness (H&F) charts unless "overall" is stated; keyword counts are out of the project's 67 tracked keywords (US). "Releases in 12 months" comes from the App Store version history, which lists at most 25 versions ("25+" means the list was full inside the year).

**App set.** 16 deep profiles (Peloton includes Peloton Strength+), 18 brief profiles, and 6 added apps: five that the datasets class as tier-1 `programs_coaching` with a clear gym focus (V Shred, MARCHON, GymDone, MyFitCoach, Gymtone) and one tier-2 creator app of note (Pump Club). Two further Google Play tier-1 `programs_coaching` apps are profiled by other jobs because the iOS dataset classes them elsewhere: Gymverse (mass-market) and Freeletics (AI planner). Tier-1 apps left out as not gym-focused: Aaptiv, Studio Era, ShredFast, Courtney Black Fitness, HAUS BODY, Queima Diária, Gymproluxe. "6 Strong" (tier 1, no ratings) is a new gym-induction app with no measurable scale.

## Contents

1. Segment snapshot (map, price table, gym-usability matrix, review sentiment, direction and gaps)
2. Deep profiles: Ladder · Caliber · Future · Trainwell · Nike Training Club · Peloton (with Strength+) · Apple Fitness+ · Sweat · Centr · FitOn · BODi · SHRED · Alive by Whitney Simmons · EvolveYou · Playbook · Tonal
3. Brief profiles (B-list) and added apps
4. Source list

---

## 1. Segment snapshot

| Bucket | Apps | What is sold | Typical US price |
|---|---|---|---|
| Human 1:1 coaching | Future, Trainwell, Caliber Premium, FITTR | A named coach who writes and adjusts the plan | $99.99–$379 / month |
| Coach-team programs | Ladder, MARCHON, Stronger by the Day | A weekly plan written by a coach for a whole "team" | $17–$40 / month; $100–$230 / year |
| Coach-built + adaptive | SHRED, Built With Science+, MyFitCoach, Caliber Plus | Templates or algorithms that adjust load and exercises | $10–$30 / month; $60–$189 / year |
| Creator apps | Sweat, Alive, EvolveYou, STNDRD, CGX, Kic, Move With Us, MadFit, The Body Coach, Pump Club | A creator's (or small roster's) programs and community | $13–$25 / month; $100–$150 / year |
| Creator platform | Playbook | Infrastructure; 500+ creators inside one app | $14.99 / month; $99.99 / year |
| Brand libraries | Peloton, Apple Fitness+, BODi, Les Mills+, Centr, Gymondo, Bodybuilding.com | Video classes or program series under a brand | $9.99–$35 / month |
| Free libraries | Nike Training Club, FitOn, ALO Wellness Club | Free content paid for by brand marketing or B2B | $0 |
| Hardware | Tonal, Peloton All-Access | Machine plus membership | $50–$60 / month plus hardware |

Where the money is (iOS US H&F top-grossing chart, 11 Dec 2026 [S], `ios/ios_charts.csv` joined to `ios/ios_universe.csv`): 14 `programs_coaching` apps in the top 100 (Ladder #2, STNDRD #12, Sweat #28, Alive #42, BODi #51, Centr #54) against 4 strength trackers (Hevy #34, Liftoff #36, Strong #55, Symmetry #99) and 2 AI planners (Fitbod #24, Gravl #52). In Australia five program apps are in the top 20 (STNDRD #5, Ladder #6, Sweat #7, Centr #14, KIC #17); in the UK The Body Coach is #6 and Ladder #12.


### 1.1 Prices and store scale, all profiled apps

US list prices from the App Store purchase list unless the row says otherwise (see `programs_coaching_iap.csv`); A$ where the Australian page was read. Ranks are iOS H&F top-grossing. All store values [S], 11 Dec 2026.

| App | List | US monthly | US annual | AU monthly | AU annual | US iOS ratings | Play installs | Play score | US / AU grossing rank |
|---|---|---|---|---|---|---|---|---|---|
| Ladder | A | 29.99 | 179.99 | 24.99 | 149.99 | 233,436 | – | – | 2 / 6 |
| Caliber | A | 12.00 (Plus) | 72.00 (Plus) | 19.00 (Plus) | 99.00 (Plus) | 7,475 | 733,943 | 4.86 | – / – |
| Future | A | 179 (Core) / 379 (Premium) | 1,188 (Core) / 2,388 (Premium) | not available | not available | 10,862 | 15,567 | 4.4 | – / – |
| Trainwell | A | 149 (billed 447 per 3 months) | not offered | USD billing | not offered | 5,679 | 58,168 | 3.91 | – / – |
| Nike Training Club | A | 0 | 0 | 0 | 0 | 283,760 | 29,147,851 | 4.3 | – / – |
| Peloton | A | 15.99 (App One) / 28.99 (App+) / 9.99 (Strength+) | 159 / 289 | 16.99 / 39.99 | 169 / 399 | 820,550 | 3,858,652 | 4.0 | 6 / 65 |
| Peloton Strength+ | A | 9.99 | not offered | not available | not available | 17,410 | 8,029 | 4.15 | – / – |
| Apple Fitness+ (Fitness app) | A | 9.99 | 79.99 | 14.99 | 119.99 | 11,787 | – | – | – / – |
| Sweat | A | 24.99 | 134.99 | 24.99 | 134.99 | 43,405 | 10,190,078 | 4.37 | 28 / 7 |
| Centr | A | 29.99 | 119.99 | 29.99 | 119.99 | 21,475 | 2,166,961 | 4.38 | 54 / 14 |
| FitOn | A | not determinable | PRO price points 19.99-39.99 [S] | not determinable | 32.99-65.99 [S] | 282,650 | 10,499,624 | 4.41 | – / – |
| BODi | A | 35.00 | 179.00 | 12.99 | 119.00 | 299,445 | 2,412,260 | 4.54 | 51 / – |
| SHRED | A | 19.99 | 119.99 | 29.99-32.99 | 154.99-199.99 | 40,512 | 128,420 | 4.56 | – / – |
| Alive by Whitney Simmons | A | 19.99 | 119.99 | 29.99 | 194.99 | 45,062 | 147,582 | 3.45 | 42 / – |
| EvolveYou | A | 22.99-24.99 | 119.99-139.99 in app; 59.99 on web [C] | 34.99-39.99 | 179.99-199.99 in app; 80.00 on web [C] | 19,757 | 343,434 | 3.72 | – / 98 |
| Playbook | A | 14.99 | 99.99 | 22.99 | 154.99 | 38,037 | 519,290 | 4.83 | – / – |
| Tonal | A | 59.95 (12-month commitment) | n/a | not available | not available | 11,195 | 96,595 | 4.96 | – / – |
| Bodybuilding.com | B | 6.99-9.99 | 29.99-59.99 | 11.49-14.99 | 46.99-99.99 | 29,169 | 771,067 | 1.21 | – / – |
| Gymondo | B | 9.99 | 59.99-83.99 | 9.99-14.99 | 59.99-119.99 | 901 | 2,875,845 | 3.27 | – / – |
| The Body Coach | B | 19.99 | 119.99 | 19.99-22.99 | 119.99 | 373 | 930,299 | 4.47 | – / – |
| Keep Trainer | B | not listed on iOS | not listed on iOS | not listed | not listed | 14,038 | 8,563,042 | 4.61 | – / – |
| FITTR | B | n/a | n/a | n/a | n/a | 2,422 | 3,996,228 | 4.26 | – / – |
| CGX by Caroline Girvan | B | 12.99 | 99.99 | 18.99 | 144.99 | 1,019 | 145,601 | 4.96 | 100 / 92 |
| Kic | B | 19.99 | 119.99 | 29.99 | 134.99 | 667 | 97,171 | 3.78 | – / 17 |
| 28 by Sam Wood (now evvr.) | B | 39.99 | 199.00 | 68.99 | 339.00 | 72 | 106,201 | – | – / – |
| Move With Us | B | 18.99 | 149.99 | 24.99 | 199.99 | 7,319 | 85,637 | 4.58 | – / 23 |
| STNDRD | B | 19.99 | 119.99 | 22.99-29.99 | 199.99 | 5,155 | 119,123 | 4.48 | 12 / 5 |
| Strength by Mari | B | 11.99 | 99.99 | 19.99 | 149.99 | 6,290 | 29,385 | 4.03 | – / – |
| MadFit | B | 19.99 | 99.99-119.99 | 24.99-32.99 | 149.99-184.99 | 6,219 | 455,563 | 3.08 | – / – |
| Fitplan | B | 15.99-19.99 | 69.99-99.99 | 14.99-26.49 | 69.99-114.99 | 11,083 | 1,240,580 | 3.72 | – / – |
| Les Mills+ | B | 14.99 (Base) / 29.99 (Premium) | 89.99 / 179.99 | 25.49 / 52.90 | 159.00 / 319.00 | 9,675 | 621,619 | 4.63 | – / 89 |
| Stronger by the Day | B | 16.99 | 99.99 | 24.99 | 149.99 | 3,609 | 34,937 | 4.36 | – / – |
| Built With Science+ | B | 29.99 | 189.00 | 39.99 | 299.00 | 6,283 | 185,157 | 4.89 | – / – |
| ALO Wellness Club | B | 0 | 0 | 0 | 0 | 35,375 | – | – | – / – |
| Fitness App: Gym Workout Plan (Fitness Online) | B | 6.99 | 59.99 | not fetched | not fetched | 37,642 | 9,646,425 | 4.53 | – / – |
| V Shred | X | 19.99 (VSU) | n/a | 30.99 | n/a | 107,720 | 3,042,874 | 3.67 | – / – |
| MARCHON Training | X | 29.99 (Core) / 39.99 (Pro) | 229.00 (Pro) | 49.99 / 59.99 | 399.00 | 381 | 9,271 | 3.12 | – / – |
| GymDone / Gym Workout & Personal Trainer | X | 16.99 | 57.90-69.99 | not fetched | not fetched | 386 | 2,966,121 | 4.57 | – / – |
| MyFitCoach | X | 9.99 | 59.99-79.99 | not fetched | not fetched | 6,909 | 936,006 | 4.57 | – / – |
| Gymtone | X | 7.99-14.99 | 19.99-47.99 | not fetched | not fetched | 1,017 | 297,053 | 4.8 | – / – |
| Pump Club | X | 16.99 | 99.99-150.00 | not fetched | not fetched | 3,947 | 135,713 | 4.91 | – / – |

Price norm [I, from the table]: across 29 subscription program apps the median is $19.99 a month and $119.99 a year (eight apps charge exactly $119.99); the annual plan is a median 50% below twelve monthly payments; Australian annual numerals are a median 1.5× the US figure (23 pairs).


### 1.2 Gym usability matrix (deep profiles)

| App | Logs weight and reps | History | Progression targets | Exercise swaps | Watch app on listing [S] | iOS releases in 12 months [S] |
|---|---|---|---|---|---|---|
| Ladder | yes (Ladder Journal) [C] | yes (movement history, PR alerts) [C/S] | partial: coach-programmed progressive overload + plateau alerts (Jul 2026); no individual load prescription found [S/I] | yes; full pre-workout edit since Nov 2026 [S] | yes | 25+ |
| Caliber | yes [C] | yes; real-time personal bests, 1RM charts [S/C] | Strength Score and Strength Balance (Plus); coach sets weekly goals (Premium) [S/P] | yes [C] | no | 19 |
| Future | not found (workouts tracked in app and on Watch)  | yes (history carries over) [C] | set by the human coach [P] | via coach [P] | yes | 25+ |
| Trainwell | yes; watch motion tracking records sets, pacing and range of motion [C] | yes (Progress tab) [S] | set by the human trainer [C] | edit/swap in app and via trainer [S] | yes | 25+ |
| Nike Training Club | no — logs completed workouts only [S] | activity history only [S] | no [I] | no (skip movement on Watch) [S] | yes | 4 |
| Peloton | Strength+: yes [S] | Strength+: yes (May 2025) [S] | Strength+: personalised weight recommendations (Jun 2025) [S] | Strength+: swap/add/delete/reorder [C] | yes | 25+ |
| Peloton Strength+ | yes, incl. on Apple Watch [S] | yes, per exercise (May 2025) [S] | personalised weight recommendations (Jun 2025) [S] | swap, add, delete, reorder; custom workouts (Mar 2025); no custom exercises (user review, Aug 2026) | yes | 5 |
| Apple Fitness+ (Fitness app) | Gym Strength beta: yes, on Apple Watch (watchOS 27.3) [P] | not found | Gym Strength beta: next week adapts to logged reps and weight [P] | Gym Strength beta: swap equipment, alternative exercise, add sets, skip [P] | yes | 0 |
| Sweat | yes, in gym-based programs [S] | yes (weight history) [S/user reviews] | program-led; 1RM-style targets not verified | substitutions yes; cannot reorder or skip-and-return (user review, Feb 2026) | yes | 21 |
| Centr | yes, in self-guided workouts only [C] | last three sessions per exercise + Logbook [C] | no automatic targets [C/I] | skip/modify [C] | yes | 25+ |
| FitOn | no [I] | completed classes only [I] | no | no | yes | 10 |
| BODi | not found (My Progress logs weight, measurements, notes) [S] | program progress [S] | no [I] | modifier track in video [S] | yes | 25+ |
| SHRED | yes [C] | yes; charts and personal bests [C] | yes: suggests next weight, tempo and rest [C] | yes; alternates rebuilt Feb 2026 [S] | yes | 25+ |
| Alive by Whitney Simmons | yes; last weight pre-filled (Apr 2026) [S] | yes [S] | program-led progressive overload; no load suggestions found | yes; saved replacements [C] | yes | 25+ |
| EvolveYou | yes [C] | yes; personal bests, Activity tab (Nov 2026) [S] | program-led | equipment swaps [C] | no | 25+ |
| Playbook | partly: 'track your progress'; details not verified [S] | not verified | no | not verified | no | 25+ |
| Tonal | automatic on machine; custom off-Tonal moves (Dec 2026) [S] | yes [S] | yes: load set and raised automatically in 1 lb steps [C] | custom workouts [C] | yes | 18 |

### 1.3 Recent written-review sentiment [R]

Mean star rating of written reviews dated in the last 12 months against the lifetime store rating (US). Written reviews skew negative, so compare apps with each other rather than with the lifetime figure. Source: `reviews/programs_brand/review_stats_programs_brand.csv` (provisional).

| App | Store | Lifetime rating | 12-month written average (n) | Share of 1–2★ in collected sample |
|---|---|---|---|---|
| Ladder | App Store | 4.95 | 4.79 (500) | 4% |
| BODi | App Store | 4.88 | 4.74 (500) | 5% |
| Sweat | App Store | 4.63 | 4.68 (500) | 6% |
| Playbook | App Store | 4.92 | 4.36 (295) | 15% |
| Tonal | App Store | 4.90 | 4.24 (58) | 18% |
| Nike Training Club | App Store | 4.85 | 4.15 (251) | 18% |
| FitOn | App Store | 4.87 | 3.76 (67) | 36% |
| Alive by Whitney Simmons | App Store | 4.90 | 3.72 (75) | 16% |
| Centr | App Store | 4.75 | 3.62 (91) | 14% |
| SHRED | App Store | 4.82 | 3.56 (94) | 19% |
| EvolveYou | App Store | 4.84 | 3.25 (65) | 29% |
| Peloton Strength+ | App Store | 4.77 | 3.05 (83) | 24% |
| Peloton | App Store | 4.92 | 3.04 (365) | 44% |
| Apple Fitness | App Store | 2.86 | 2.18 (500) | 63% |
| Bodybuilding.com | App Store | 4.56 | 1.37 (129) | 92% |
| Playbook | Google Play | 4.83 | 4.51 (354) | 8% |
| The Body Coach | Google Play | 4.47 | 4.42 (93) | 18% |
| Tonal | Google Play | 4.96 | 4.36 (25) | 19% |
| BODi | Google Play | 4.54 | 4.16 (179) | 18% |
| Sweat | Google Play | 4.37 | 4.10 (77) | 23% |
| Alive by Whitney Simmons | Google Play | 3.45 | 3.43 (21) | 39% |
| Centr | Google Play | 4.38 | 3.35 (140) | 19% |
| FitOn | Google Play | 4.41 | 3.31 (144) | 36% |
| SHRED | Google Play | 4.56 | 3.21 (100) | 31% |
| Peloton | Google Play | 4.00 | 2.90 (223) | 42% |
| Nike Training Club | Google Play | 4.30 | 2.42 (211) | 43% |
| EvolveYou | Google Play | 3.72 | 2.40 (38) | 28% |
| Bodybuilding.com | Google Play | 1.21 | 1.31 (91) | 97% |

### 1.4 Direction of the segment and unserved gaps [I, from the profiles]

- **Bundling from above.** Apple's Gym Strength beta (adaptive four-week gym plans with weight logging inside a $9.99 subscription) and Peloton's Strength+ (free for members, on Android since Aug 2026) make plan generation a bundled feature; Peloton also resells Trainwell's human coaches at $99.99.
- **Free at the bottom.** Nike Training Club, ALO Wellness Club and FitOn give content away; BODi added a free tier in Oct 2026.
- **Premium moves to people.** The apps with momentum pair a human face with a fixed cadence (Ladder's Sunday drop; creators' challenges); human 1:1 coaching is moving up-market into health (Future's labs and DEXA).
- **Attach rates.** Nutrition tracking or meal plans are now standard (Ladder, Centr, Move With Us, The Body Coach, STNDRD); HYROX and hybrid programs are the 2026 content theme (Centr, MARCHON, BODi, Caliber).
- **Unserved.** (1) Android users of coach-led programs (Ladder absent; ten of 37 dual-store apps score below 4.0 on Play). (2) Individual load targets inside human-written programs. (3) Gym-floor flexibility: out-of-order logging, custom exercises, logging in video mode. (4) Coach-written gym programs with progression under $100 a year (only Caliber Plus, Apple's beta and low-end planners). (5) Clean billing and open data (only Caliber exports and offers an MCP connector). (6) Men and mixed audiences outside bodybuilding (most creator apps and 80% of Ladder's members are women). (7) Displaced users of Bodybuilding.com's old tracker and of dormant creator apps.

---

## 2. Deep profiles

### 2.1 Ladder

| Store facts (11 Dec 2026) | |
|---|---|
| App Store | [LADDER Strength Training Plans](https://apps.apple.com/us/app/id1502936453), seller Ladder Technologies, Inc.; subtitle "Fitness Workouts & Coaching" [S] |
| Ratings | US 233,436 at 4.95 (0.4% one- or two-star); GB 16,743; AU 12,121 [S] |
| Charts | US H&F #7 free, #2 grossing, #54 overall grossing; CA #2, AU #6, GB #12, DE #76 grossing [S] |
| Keywords | Top 10 for 15 of 67 US keywords (#1 "resistance training", "strength training for women"; #2 "strength training", "personal trainer", "fitness coach"; #3 "workout plan") [S] |
| Releases | First release 23 Jun 2020; v4.17.0 on 4 Dec 2026; 25+ releases in 12 months (25 since 25 Apr 2026) [S] |
| Google Play | No listing; Play search for the name returns no Ladder app [S]; the company's site states there is no Android app [C] |
| Badges | Editors' Choice; 2025 iPhone App of the Year finalist; five App Store editorial stories [S] |

**What it is and who it is for.** "Ladder — your daily strength training plan": "a premium strength training app, built first for iOS", for busy people who are already motivated and want structure instead of guesswork [C, [joinladder.com](https://www.joinladder.com/), [llms.txt](https://www.joinladder.com/llms.txt)]. Store copy: "a structured, coach-built workout plan for every day — new each week, easy to follow, and designed for home or gym" [S]. 80% of members are women [C, [press release, 21 Apr 2026](https://www.joinladder.com/hilary/press-release)] (Athletech's report of the same campaign says 90% [P]); about 80% of users were not using a fitness app before [P, Fortune, Dec 2024, N11].

**Platforms.** iPhone, iPad (since v4.15, 22 Oct 2026), Apple Watch; a web app covers workouts, Team Chat and the journal; nutrition is iOS only; English only [C/S].

**Content and coaching model.** 23 coach-led "teams" (the store description lists 20) [C/S]. Each coach designs a new seven-day plan that drops every Sunday ("The Drop"; moved from 8 pm to 9 am in v4.13.1, Sep 2026). Plans are written for the whole team, not for the individual [C]. Delivery is movement video plus in-ear audio coaching and per-movement pacing, with Team Chat for accountability. Styles span traditional bodybuilding with barbells and machines (Ascend, Forged, Evolve), kettlebell (Body & Bell, Resilient), hybrid (Versa, Project Alpha), Pilates- and yoga-strength (Define, Embody, Align) and dumbbell-only or minimal-equipment teams (Endure, Vitality, Movewell) [S/C]. BarBend describes series of about five to six weeks with rising intensity [P, [BarBend, upd. 24 Jun 2026](https://barbend.com/best-weightlifting-apps/)]. Higher tiers add 1:1 coach chat and form checks [C].

**Gym usability.** Logs reps and weight per movement; Ladder Journal charts rep and weight progress; personal-record alerts; movement history [C/S]. Plateau alerts since v4.10 (Jul 2026) "proactively let you know when it seems like you've hit a plateau with a movement" [S]. Exercise swaps exist; "expanded edit workout" (v4.16, Nov 2026) lets members customise a session before it starts and save their own blocks [S]. Apple Watch gives hands-free control; Strava upload; workouts from non-Apple wearables can be imported (v4.7, May 2026) [S]. No per-member load prescription was found: progression is the coach's programming plus the member's own log [I]. User friction in the recent sample [R]: swapped exercises keep the original narration (12 Nov 2026), Watch pairing fails for some (19 and 22 Nov 2026), the journal is "glitchy" when recording sets and the app drains battery (27 Nov 2026), no direct Garmin link (11 Nov 2026).

**Pricing and paywall (US).** Seven-day trial with no card; then PRO $29.99/month (one team, two switches a month) or $179.99/year (all teams) [C, [pricing](https://www.joinladder.com/pricing)]. Store list also shows PRO+ $34.99/month ($329.99/year), ELITE $44.99 ($449.99) and ELITE+ $49.99 ($479.99) [S]. Australia: A$24.99/month, A$149.99/year; UK £14.99, £89.99 [S, N04]. HSA/FSA payment through Flex since Dec 2025 [P, [Athletech](https://athletechnews.com/ladder-hsa-fsa-eligibility-through-flex/)]. No free tier. The monthly price was cut from $60 to about $30 in 2023 [C, N11].

**Scale.** 400,000 members worldwide [C, 21 Apr 2026; the release does not say "paid"]; "more than 300,000 paid members" [C via [TechCrunch, 27 Oct 2025](https://techcrunch.com/2025/10/27/workout-app-ladder-launches-nutrition-tracking-experience/)]; "approaching $100M in ARR" [podcast host, Jan 2026, [Colossus](https://colossus.com/episode/building-the-worlds-best-fitness-app/), N11]. About $1.1M US iOS revenue in its peak week and about 267K active users in Q4 2025 [T: [Sensor Tower](https://sensortower.com/blog/2025-q4-ios-top-5-health-and-fitness-revenue-us-600af518241bc16eb8dce802)]. 505.9K site visits in Nov 2026 [T: Similarweb, N10]. Review velocity: the newest 500 US reviews span only 36 days (about 420 a month) [R].

**Company.** Ladder Technologies, Inc., Austin, Texas; founded 2015 [C]; CEO Greg Stewart, co-founder Tom Digan; "not much more than 20 people" in Jan 2025 [C, N11]. Funding: $6.5M seed (Nov 2021), $12M Series A (Dec 2023), $15M Series B plus $90M General Catalyst go-to-market financing (Nov 2024) that funds about 80% of monthly sales and marketing and is repaid from the revenue it generates [P, N05, N11]. Subscription only.

**Growth.** Organic TikTok to find winning coach content, then paid TikTok and Meta into a web quiz whose answers are scored for predicted value [C, N10]; comparative advertising against Peloton and the Dec 2024 claim that Strength+ copied Ladder [P, N05]; ex-Peloton instructor Jennifer Jacobs signed Jun 2025; Diplo Run Club tour Jul 2025; first celebrity campaign with Hilary Duff, Apr 2026 [P, [Athletech](https://athletechnews.com/ladder-taps-hilary-duff-as-face-of-new-strength-training-campaign/)]; Apple editorial featuring [S].

**Recent trajectory.** Nutrition tracking (Oct 2025); HSA/FSA (Dec 2025); wearable import (May 2026); AI "smart log" for food (Jun 2026); plateau alerts (Jul 2026); food library and a flexible weekly plan (Aug 2026); iPad (Oct 2026); Edit Workout (Nov 2026); nutrition streaks (Dec 2026) [S, version history]. Momentum is up: #2 grossing in the US and Canada, top 12 in AU and GB.

**Strengths and weaknesses.** Reviewers: coach-led weekly plans and audio coaching; iOS only and pricey (N07); BarBend scores programming 5/5 and notes "someone new to weightlifting may struggle without feedback" [P]. Users [R]: 92% five-star in the recent sample; praise centres on coaches (43% of 4–5★ reviews), results (42%) and the plan (31%); the 4% of 1–2★ reviews cite login, price, forced post-workout rating prompts and navigation ("too convoluted", 4 Nov 2026). Own reading: the listing sells relief from planning, not tracking; nutrition is being added to raise retention.

**Threat and lesson.** The segment's benchmark and the reason program apps out-earn trackers. It owns "structured strength plan" search and creative on iOS. Its open flanks are Android (none), individual progression (none), price ($180 a year) and gym-floor polish (swaps, Watch, journal speed). Lesson: sell the plan and the coach relationship; make logging invisible but reliable.

### 2.2 Caliber

| Store facts (11 Dec 2026) | |
|---|---|
| App Store | [Caliber: Strength Training](https://apps.apple.com/us/app/id1482405410), seller Caliber Fitness, Inc.; subtitle "Workout Planner & Tracker"; iPhone only, no Watch or iPad app [S] |
| Ratings | US 7,475 at 4.85; GB 672; AU 486 [S] |
| Google Play | [com.caliberfitness.app](https://play.google.com/store/apps/details?id=com.caliberfitness.app&hl=en&gl=us): 733,943 installs, 4,848 ratings at 4.86; #68 US H&F grossing; top 10 for 7 keywords, #1 for "strength training" [S] |
| iOS keywords / charts | Top 10 for 3 keywords ("strength training" #7); no chart position [S] |
| Releases | First release 31 Jul 2020; v5.18.0 on 3 Nov 2026; 19 releases in 12 months [S] |

**What it is and who it is for.** "Transform your fitness with science-based training" [C, [caliberstrong.com](https://caliberstrong.com/)]; "a science-based strength training app that combines resistance training, cardio, nutrition, and habit formation" [S]. Three audiences in one app: self-directed lifters (free), plan followers (Plus) and people who want a human coach (Premium).

**Content and coaching model.** Free: unlimited workouts, 800+ exercises with coach tutorials, private "Workout Circles", Apple Health sync, AI connector. Caliber Plus: 120+ coach-designed plans, Strength Score, Strength Balance, lessons, nutrition targets, custom exercises, supersets, swaps, progress photos. Premium Coaching: a vetted personal trainer ("top 1% in their field" in store copy; the FAQ says about 1% of applicants are hired) writes a training and nutrition plan, messages and sends video, reviews form and holds weekly progress reviews; "at a minimum, your coach will check in with you several times a week" [S; C, [FAQ](https://caliberstrong.com/faqs/)]. Caliber states that it uses no AI inside the app and that coaching is done by humans [C, [MCP page](https://caliberstrong.com/mcp/)].

**Gym usability.** The strongest logger in this segment: fast set logging, exercise history at a glance, real-time personal bests (v5.12, Feb 2026), automatic rest timer, supersets, substitutions (improved Oct 2026), a plate calculator and offline mode (both fixed or extended in v5.17, Oct 2026), 1RM and volume charts (rebuilt May 2026), Strength Score by muscle group and Strength Balance [S; C, [workout app page](https://caliberstrong.com/workout-app/)]. Data export (Sep–Oct 2025), automatic Strava upload (Dec 2025) and a read-only MCP server for ChatGPT and Claude that works with free accounts (v5.15, Jul 2026) [S/C]. No Apple Watch app on the listing; wearables sync through Apple Health [S]. Progression targets come from the coach (Premium) or the strength metrics (Plus), not from automatic load suggestions [I].

**Pricing and paywall.** Free tier; Plus $12/month or $72/year, with discounted products at $9/month and $36–$54/year; Supporter $3/month [S]. Australia A$19/month, A$99/year; UK £12, £69 [S, N04]. Premium coaching is sold after a web consultation and its price is not published; BarBend reports "starting at $200" a month with a three-month commitment and a $19/month group tier [P, [BarBend review](https://barbend.com/caliber-fitness-app-review/), [list upd. 24 Jun 2026](https://barbend.com/best-weightlifting-apps/)]. 30-day money-back guarantee [C]; store copy adds a results guarantee (20% body-composition improvement in 12 weeks or a refund) [S].

**Scale.** "2M+ Lifters on Caliber", "20M+ Workouts Completed", Trustpilot 4.9 [C, Dec 2026]. Store revenue band about $50K a month [T: Adapty, N03], which excludes web-billed coaching [I]. 108.5K site visits in Nov 2026 [T: Similarweb, N10]. 2020: "north of $1 million" ARR, 7 staff and 41 trainers [C/P, N11].

**Company.** Caliber Fitness, Inc., New York; co-founder and CEO Jared Cluff; began in 2018 as a newsletter; $2.2M seed led by Trinity Ventures (Oct 2020); a later round in Sep 2023 is undisclosed [P/T, N05]. Coaches kept 60% of $200–$400 fees in 2020 [P, N11]. Current headcount: not found.

**Growth.** Affiliate review sites (best overall on four roundups, N07), Trustpilot badges on the first screenshot, organic and paid search, Reddit as top social referrer [T, N10]; on Google Play it is found through generic search [S]. The free app is the funnel for coaching.

**Recent trajectory.** Steady, product-led: Circles and Communities (Nov 2025), shareable cards (Dec 2025–Jan 2026), progress rebuild (May 2026), progress-photo gallery (Jun 2026), MCP server and HYROX exercises (Jul 2026), infrastructure rewrite (Aug–Sep 2026), exercise favourites (Oct 2026) [S].

**Strengths and weaknesses.** Reviewers: science-based plans, free tier, strength metrics; costly coaching tier, thin wearable sync (N07); form-video upload "one at a time" and general nutrition advice [P]. Community: a woman in her 40s "downloaded the app Caliber to help me figure out what to do" (N06). Own reading: small iOS footprint for its reputation; no Watch app in 2026 is a gap.

**Threat and lesson.** Direct competitor for a gym logger with plans: the free tier is generous and the data is open. Lesson: a free, open logger can feed a high-priced human tier; MCP and export cost little and earn trust with the audience that distrusts in-app AI (N06).

### 2.3 Future

| Store facts (11 Dec 2026) | |
|---|---|
| App Store | [Future: Health Coaching](https://apps.apple.com/us/app/id1288178982), seller Future Research, Inc.; subtitle "Personal Training, Labs & DEXA"; iPhone and Apple Watch; US storefront only [S] |
| Ratings | US 10,862 at 4.87 [S] |
| Google Play | [co.future.future](https://play.google.com/store/apps/details?id=co.future.future&hl=en&gl=us) "Future Pro: Personal Training": 15,567 installs, 388 ratings at 4.4; released 3 Jan 2023 [S] |
| Keywords / charts | #7 "personal trainer"; no chart position; no in-app purchases [S] |
| Releases | First release 1 Nov 2017; v2026.25 on 3 Dec 2026; 25+ releases in 12 months, all "minor bug fixes" [S] |

**What it is and who it is for.** Until November 2026, remote personal training with a dedicated human coach. Now "Health is human. Your care should be too." — "Get a clear picture of your health, then work with experts and a coach until the progress shows" [C, [future.co](https://www.future.co/)]. Target: affluent adults who want accountability and diagnostics.

**Content and coaching model.** A dedicated Health Coach builds fitness, nutrition, recovery and sleep plans; registered dietitians and a clinical team sit behind the coach; bloodwork (50–80+ biomarkers, twice a year) and DEXA scans are included; weekly workouts with video demos and form guidance; food logging [S/C]. Core: weekly check-ins and a monthly 1:1 call. Premium: daily support, weekly 1:1s, quarterly scans and dietitian sessions [C]. Most Future Pro coaches are retraining as Health Coaches and moving with their members [C, [blog, 30 Nov 2026](https://www.future.co/blog/future-pro-fitness-app-becomes-future-health-coach)].

**Gym usability.** Workouts are delivered and tracked in the app and on Apple Watch; reviewers note Apple Watch integration, daily follow-up and no live sessions [P, BarBend]. How weights and reps are logged on the current product: not found. Exercise changes go through the coach.

**Pricing and paywall.** Core $179/month, Premium $379/month, billed monthly [C]; "starts at $99/month on an annual plan" [S]; annual $1,188 and $2,388 [C, N04]. Legacy Future Pro $199/month; Pro members move across from December 2026 and default to Core in early 2027 [C]. HSA/FSA through Truemed [C]. No trial and no in-app purchase.

**Scale.** "Trusted by 100,000+ members" [C, Dec 2026]. Site traffic 40.9K visits in Nov 2026 [T: Similarweb, N10]. Raised more than $100M; last valued at $275M [T: PitchBook via TechCrunch, Jan 2025, N05]. Revenue claims of about $100M (2022–23) are founder-stated or third-party and unverified (N11). Headcount 118 [T, unverified, N05].

**Company.** Future Research, Inc., San Francisco; founded 2017; CEO Rishi Mandal; merged with Tom Brady's Autograph in Jan 2025 [P, N05].

**Growth.** Affiliate roundups (best overall on three BarBend lists, N07), paid search (36.9% of keywords paid) [T, N10], celebrity investors.

**Recent trajectory.** Feb 2026: split into Future Pro and a free AI app in beta; 19 Jun 2026: AI app cancelled after member feedback [P, [Athletech](https://athletechnews.com/future-pulls-the-plug-on-ai-personal-training-commits-to-human-coaches/)]; 30 Nov 2026: Future Pro becomes Future Health Coach [C]. Fitness is now one component of a health-coaching product.

**Strengths and weaknesses.** Reviewers: human coach, accountability, Apple Watch; price, limited Android, no live coaching (N07). Own reading: three repositionings in ten months signal that $149–$199 personal training alone was not growing.

**Threat and lesson.** Low direct threat. Lessons: human 1:1 coaching scales up in price (diagnostics, clinicians), not down; an AI-only substitute was rejected by the company's own members, consistent with the Les Mills finding that about 10% of consumers prefer AI guidance (N08, N09).

### 2.4 Trainwell

| Store facts (11 Dec 2026) | |
|---|---|
| App Store | [Trainwell: Personal Training](https://apps.apple.com/us/app/id1466445684), seller Delta Band Inc.; subtitle "Expert advice, custom workouts"; iPhone and Apple Watch [S] |
| Ratings | US 5,679 at 4.9; GB 211; AU 64 [S] |
| Google Play | [com.mycopilot.copilotapp](https://play.google.com/store/apps/details?id=com.mycopilot.copilotapp&hl=en&gl=us): 58,168 installs, 124 ratings at 3.9; released 27 Jun 2023 [S] |
| Keywords / charts | #4 "personal trainer"; no chart position; no in-app purchases [S] |
| Releases | First release 25 Sep 2019; v32.8.1 on 10 Dec 2026; 25+ releases in 12 months with detailed notes [S] |

**What it is and who it is for.** A certified human personal trainer for $149 a month. "Our system becomes your trainer's eyes and ears by automatically tracking your sets, pacing, and range of motion" [C, [FAQ](https://www.trainwell.net/faq)]. Marketing targets beginners and returners [I]; listed specialties include perimenopause and menopause, GLP-1 weight loss, pre- and postpartum and rehab [S].

**Content and coaching model.** Quiz-based trainer match, a 40-minute onboarding call, a first four-week plan, then the trainer "reviews your completed workouts and updates your plan"; unlimited messaging, video messages and calls, form-check video reviews; "near-daily contact during US time zone hours" [S/C]. Trainers need a degree, an accredited certification and three years of remote experience [C, [trainwell.net](https://www.trainwell.net/)].

**Gym usability.** Guided workout player with voice prompts; motion tracking on Apple Watch Series 5+ and Wear OS 3+ records sets, pacing and range of motion; a watch is optional [C]. Live Activities and AirPods Pro 3 heart rate (v31.5, Mar 2026), Bluetooth heart-rate monitors (Apr 2026), strength and measurements in one Progress tab (v32.0, Aug 2026), edit/swap button, 1,500+ exercises [S]. Progression is set by the trainer.

**Pricing and paywall.** "$149 USD/month (billed in 3-month increments)", i.e. $447 per cycle; 14-day free trial starting at the first call, card required; cancel in the app; paid cycles are not refundable; HSA/FSA reimbursement possible [C]. Billing is on the web. **Peloton Personal Trainer powered by Trainwell**: $99.99/month, 14-day trial, iOS only, US only, "limited-access beta" by waitlist, requires a Peloton All-Access or App+ membership, billed by Trainwell [C, [onepeloton.com](https://www.onepeloton.com/personal-trainer), [help article](https://help.trainwell.net/en/articles/5064768)].

**Scale.** "Loved by 52,000+ clients"; 4.9 from 5K ratings; in a survey of 1,200 clients 92% report more consistency [C, Dec 2026]. Revenue: not found.

**Company.** Delta Band Inc., trading as trainwell (CoPilot until 30 May 2024); Pittsburgh, a Carnegie Mellon spin-out [T/P]; founded 2018; Matt Spettel (CEO) and Gabe Madonna; about $16.5M raised, latest $6.5M Series A-1 in Oct 2023 [P, N05].

**Growth.** Affiliate roundups (Forbes, Fortune, Garage Gym Reviews); employer, gym and ambassador partnerships [C, [partnerships](https://www.trainwell.net/partnerships)]; the Peloton white-label.

**Recent trajectory.** Weekly-to-fortnightly releases: check-in surveys (Jun 2026), battery fixes (Aug 2026), transcripts for video messages (Oct 2026), voice memos (Oct 2026) [S]. The Peloton beta is the most important change: a large brand reselling Trainwell's coaches at a lower price.

**Strengths and weaknesses.** Lowest-priced 1:1 human coaching with sensor support and both watch platforms; quarterly billing, a 3.9 Android score from only 124 ratings, and a small base. Not covered by the review dataset.

**Threat and lesson.** Not a direct competitor to a self-serve app. Lesson: human coaching is becoming a white-label service inside platforms; the sensor layer (automatic set and range-of-motion tracking) is what makes a remote coach efficient.

### 2.5 Nike Training Club (NTC)

| Store facts (11 Dec 2026) | |
|---|---|
| App Store | [Nike Training Club](https://apps.apple.com/us/app/id301521403), seller Nike, Inc; subtitle "Training and Workouts"; iPhone and Apple Watch; 17 languages; Editors' Choice [S] |
| Ratings | US 283,760 at 4.85; GB 55,667; AU 32,448 [S] |
| Google Play | [com.nike.ntc](https://play.google.com/store/apps/details?id=com.nike.ntc&hl=en&gl=us): 29.1M installs, 372,467 ratings at 4.30; on the H&F free chart in all seven storefronts tracked (US #169); top 10 for 16 keywords [S] |
| iOS keywords / charts | Top 10 for 6 keywords ("strength training for women" #4, "strength training" #6, "hiit workout" #8); not in the US top 100 free or grossing; AU free #98, CA free #72 [S] |
| Releases | First release 15 Jan 2009; v6.72.1 on **19 May 2026**; 4 releases in 12 months, every note since Jan 2024 reads "Bug fixes and enhancements"; Play build updated 21 Oct 2026 [S] |

**What it is and who it is for.** "A portal to Nike's top trainers, athletes and experts… industry-leading workout programming and legit coaching for free" [S]; site headline "Training For Every Body and Mind" [C, [nike.com/ntc-app](https://www.nike.com/ntc-app)]. A brand-marketing product for Nike members of any level.

**Content and coaching model.** Trainer-led video-on-demand classes (12 countries), self-paced "whiteboard" workouts, and multi-week programs "for the gym or home"; categories include gym strength and conditioning, bodyweight, yoga, Pilates, recovery and mindfulness; NTC TV is US only [S]. A user review (29 Jan 2026) says that of about 600 workouts only about 100 are self-paced lists rather than video [R]. Release cadence of content: site claims "new content daily" [C]; not verified.

**Gym usability.** Logs completed workouts and manual activities only; Apple Watch advances, pauses and skips movements and shows heart rate [S]. No set, rep or weight logging and no progression targets are described on the listing or site [I]; reviewers agree: "no advanced logging" (N07).

**Pricing.** Free, no in-app purchases, no ads badge [S, N04].

**Scale.** Store counts only; Nike discloses no usage figure (N03). By lifetime ratings it is the largest free strength-capable library on both stores [S].

**Company.** Nike, Inc. (NYSE: NKE), Beaverton, Oregon [BK]. Nike's branded boutique studios stopped operating in April 2026 [P, [Athletech](https://athletechnews.com/nike-fitness-studios-closing/)].

**Growth.** Nike membership, brand reach and App Store editorial ("Apps We Love") [S].

**Recent trajectory.** Maintenance mode on iOS: four releases in a year and none since May 2026 [S]. Recent written reviews are far below the lifetime score: iOS US 12-month average 4.15 (n=251); Google Play US 2.42 (n=211), where 48% of 1–2★ reviews concern sign-in ("Cant sign in anymore", 27 Feb 2026; iPad landscape removed, 20 Jun 2026) [R].

**Strengths and weaknesses.** Free, polished, large guided library — "best free" on 13 of 25 roundups; weak accountability and no advanced logging (N07). Users dislike removed filters and the shift to video-only workouts [R].

**Threat and lesson.** NTC sets the price of generic workout content at zero but does not serve the gym-floor job. Lesson: do not compete on a content library; compete on logging, progression and reliability, where the free leader is absent and visibly neglected.

### 2.6 Peloton (including Peloton Strength+)

| Store facts (11 Dec 2026) | Peloton | Peloton Strength+ |
|---|---|---|
| App Store | [Peloton: Fitness & Workouts](https://apps.apple.com/us/app/id792750948); iPhone, iPad, Apple TV, Watch; Editors' Choice [S] | [Peloton Strength+](https://apps.apple.com/us/app/id6476712925); iPhone and Watch; US and Canada (AU page returns 404) [S] |
| Ratings | US 820,550 at 4.92; GB 49,886; AU 3,315 [S] | US 17,410 at 4.77 [S] |
| Charts | US H&F grossing #6; CA #6; GB #14; DE #43; AU #65 [S] | none [S] |
| Google Play | [com.onepeloton.callisto](https://play.google.com/store/apps/details?id=com.onepeloton.callisto&hl=en&gl=us): 3.86M installs, 15,414 ratings at 4.0; US grossing #13 [S] | [com.peloton.draper](https://play.google.com/store/apps/details?id=com.peloton.draper&hl=en&gl=us): 8,029 installs, 20 ratings at 4.15; released Aug 2026 [S] |
| Releases | 25+ in 12 months, all "Bug fixes" [S] | launched 4 Dec 2024; 5 releases in 12 months; last 26 Oct 2026 [S] |

**What it is and who it is for.** Peloton App: "Work out where you want, when you want… No equipment needed" — instructor-led classes for home, gym or outdoors [S]. Strength+: "designed to take the guesswork out of strength training", a self-paced gym companion, positioned as different from the class app [S].

**Content and coaching model.** 55+ instructors, thousands of live and on-demand classes of 5–90 minutes in 15+ types [C, [onepeloton.com/app](https://www.onepeloton.com/app)]. Strength+ has two modes: a workout generator (goal, muscle focus, time, experience, equipment) and six instructor-led multi-week programs (endurance, hypertrophy, maximal strength, strength and conditioning) with optional in-ear coaching and vertical demo video; workouts can use cables, racks and benches [C, [Peloton blog, upd. 20 Aug 2026](https://www.onepeloton.com/blog/peloton-strength-plus-app)]. On hardware, Peloton IQ generates workouts, suggests weights and counts reps by camera; live tracking classes are "not on the app" (N08). Peloton Personal Trainer (human 1:1, powered by Trainwell, $99.99/month) is in limited US beta [C].

**Gym usability.** Main app: classes plus Apple Watch metrics; "gym workouts" are class-style [S]. Strength+: log weights and reps (also on Apple Watch), per-exercise history (v1.10, May 2025), personalised weight recommendations (v1.11, Jun 2025), editable sets and reps and custom rest (v1.5), custom workouts (v1.6), notes (v1.8), Live Activity [S]. User gaps [R]: no custom exercises and previous lifts hard to see mid-workout (21 Aug 2026), few programs, repeated generator output (8 Jun 2025), Watch heart rate broke after iOS 26 (26 Sep 2025).

**Pricing and paywall.** Free tier; App One $15.99/month or $159/year; App+ $28.99 or $289; All-Access $49.99/month with hardware; 30-day trial [S/C]. Raised on 1 Oct 2025 (N04). Strength+ is $9.99/month (CAD 12.99) on its own and included for All-Access, Guide and App+ members [C]. Australia: App One A$16.99/A$169, App+ A$39.99/A$399 [S, N04].

**Scale.** 487,000 paid app subscriptions (−10% year on year), 2.475M connected-fitness subscriptions and 5.3M members at 30 Sep 2026; Q1 FY27 revenue $559.2M [C, [earnings release](https://finviz.com/news/416715/peloton-announces-q1-fy2027-financial-results), N03]. About $1.1M US iOS revenue in the last week of Dec 2025 [T: Sensor Tower, N03]. Strength+ usage: not disclosed.

**Company.** Peloton Interactive, Inc. (Nasdaq: PTON), New York; CEO Peter Stern since Jan 2025; workforce cuts of 6% (Aug 2025) and 11% (Jan 2026); $700M notes in Nov 2026 (N05).

**Growth.** Hardware base and instructors; Spotify Fitness hub with 1,400+ classes (Apr 2026); commercial "Pro Series" for hotels and gyms; Stern calls strength a "new and growing member acquisition opportunity" [P, [Athletech, 16 Jan 2026](https://athletechnews.com/peloton-ceo-strength-training-wellness-will-be-key-to-brands-growth/)].

**Recent trajectory.** App subscriptions keep falling while the company stabilises. Strength+ reached Canada (Jan 2026) and Android (20 Aug 2026) [P, [9to5Google](https://9to5google.com/2026/08/20/peloton-strength-plus-android-app-release/)] but ships slowly. Written reviews: main app iOS US 12-month average 3.04 (n=365), with redesign (41% of 1–2★) and price (30%) as top themes; Strength+ 3.05 (n=83) [R].

**Strengths and weaknesses.** Reviewers: instructors and variety; busy interface and hardware bias (N07). Users: January 2026 update broke navigation and loading; browser classes removed [R]. Strength+ is praised for programs and gym setting but criticised for missing basics.

**Threat and lesson.** Peloton validated "self-paced gym programs with in-ear coaching" and bundles it free for members, yet under-invests in it. A focused product can out-ship Strength+; the larger risk is Peloton IQ-style automatic tracking arriving in the phone app.

### 2.7 Apple Fitness+

| Store facts (11 Dec 2026) | |
|---|---|
| App | [Apple Fitness](https://apps.apple.com/us/app/id1208224953) (hosts Fitness+): US 11,787 ratings at 2.86; 33 languages; iPhone, iPad, Watch [S] |
| Keywords | #1 "fitness" and "fitness tracker"; #5 "workout" and "workout app"; #7 "workout tracker" [S] |
| Google Play | none |

**What it is and who it is for.** "Gets you moving. Keeps you going." — studio-produced workouts and meditations inside the pre-installed Fitness app; "All you need is an iPhone" [C, [apple.com](https://www.apple.com/apple-fitness-plus/)].

**Content and coaching model.** 12 workout types, 5–45 minutes, 28 trainers, new sessions weekly, Custom Plans (iOS 26) [C]. **Gym Strength** (announced 3 Nov 2026, beta on iOS 27.3): progressive four-week plans from goals, experience, schedule and equipment; 350+ exercises on 30+ equipment types; five or seven exercises a session; recommended reps, sets and weight; trainer demos from three angles; an optional Apple Intelligence "Training Note" [P, [9to5Mac](https://9to5mac.com/2026/11/03/apple-announces-fitness-gym-strength-program-with-personalized-workout-plans/), N08].

**Gym usability.** Before the beta: none (video classes, Watch metrics on screen). In the beta: reps and weight logged on Apple Watch (watchOS 27.3, optional); each new week adapts to the reps and weight logged; swap equipment, pick an alternative exercise, add sets or skip [P]. History views and iPhone logging: not found. General release date: not found.

**Pricing.** $9.99/month or $79.99/year; A$14.99/A$119.99; £9.99/£79.99; one month free (three with a device); shared with up to five family members; in Apple One Premier [C, N04]. Bundled free for Anytime Fitness members in Australia (Jun 2025) and the UK and Ireland (Aug 2026) [P].

**Scale.** Not disclosed (N03). 49 countries and regions after adding 28 markets in Dec 2025 [C/P].

**Company.** Apple Inc.; a "handful" of Fitness+ staff were laid off in Sep 2026 [P: Bloomberg via MacRumors, N05].

**Recent trajectory.** Mixed: cost cuts and a November 2025 report of an uncertain future, then the first gym-floor product in November 2026. Recent written reviews of the Fitness app average 2.18 (n=500) and mostly concern rings and data accuracy, not Fitness+ content [R].

**Strengths and weaknesses.** Price, family sharing, Watch integration and distribution; Apple-only, no Android, and no logging outside the beta. "For Apple users" on eight roundups (N07).

**Threat and lesson.** The most important platform move for this project: an adaptive gym plan with weight logging, bundled at $9.99 with family sharing. A plan generator alone is not defensible on iOS; depth (history, analytics, exercise control, Android, openness) is.

### 2.8 Sweat

| Store facts (11 Dec 2026) | |
|---|---|
| App Store | [Sweat: Fitness App For Women](https://apps.apple.com/us/app/id1049234587), seller The Bikini Body Training Company Pty Ltd; subtitle "Workout At Home Or In The Gym"; iPhone, iPad, Apple TV, Watch; 8 languages; Editors' Choice [S] |
| Ratings | US 43,405 at 4.63 (6.3% one- or two-star); AU 9,114; GB 5,713 [S] |
| Charts | iOS grossing: US #28, AU #7, CA #14, GB #25, DE #35 [S] |
| Google Play | [com.kaylaitsines.sweatwithkayla](https://play.google.com/store/apps/details?id=com.kaylaitsines.sweatwithkayla&hl=en&gl=us): 10.19M installs, 39,360 ratings at 4.37; grossing US #50, AU #8, GB #28 [S] |
| Keywords | #2 "strength training for women", #3 "workout for women" [S] |
| Releases | First release 20 Nov 2015; v8.4.1 on 3 Dec 2026; 21 releases in 12 months [S] |

**What it is and who it is for.** "Workout plans that actually fit your life"; "The Fitness App Trusted By Millions of Women" [C, [sweat.com](https://www.sweat.com/)]. Women from beginner to advanced, at home or in the gym.

**Content and coaching model.** 91 multi-week programs on the site (home page says "70+") by named trainers: Kayla Itsines, Kelsey Wells, Cass Olholm, Chontel Duncan, Britany Williams, Laura Roberts [C, [programs](https://sweat.com/programs)]. By tag: Strength 52, Low Impact 32, No Equipment 11, Barre 8, Pilates 7, post-pregnancy 6. Gym lines include PWR (24+ weeks), PWR Strength (20 weeks), FIERCE, BUILD, High Intensity Strength and Lift with Laura, usually with an at-home twin [C]. On-demand workouts, 500+ recipes, community challenges (in-app event: 4-week Sweat Challenge from 11 Jan 2027) [S].

**Gym usability.** "Log weights used during gym-based programs", exercise substitutions, equipment selection, planner, trainer audio cues, Apple Watch through Apple Health [S]. Gap named by a user (11 Feb 2026): "I can't skip or reorder exercises and return to them, which is frustrating when equipment is in use" [R]. Progression targets beyond the program's weekly structure: not found.

**Pricing and paywall.** $24.99/month, $54.99/quarter, $134.99/year; same numerals in Australian dollars; £18.99/£99.99; seven-day trial; no free tier [S, N04].

**Scale.** "39M+ Downloads", "2.7M+ Star Ratings" [C]; "more than one million active monthly users" [P, [The Nightly, 13 Mar 2026](https://thenightly.com.au/business/kayla-itsines-becomes-sole-owner-of-globally-renowned-fitness-app-sweat-after-previously-selling-it-c-21931161)]. Subscription revenue $61.35M (likely A$) in the year to May 2023, down 14%, with an after-tax loss of $10.7M [P, Forbes Australia, N05]. Store revenue band about $500K a month [T: Adapty, N03].

**Company.** Adelaide; founded 2015 by Kayla Itsines and Tobi Pearce; sold to iFIT in 2021, bought back in Nov 2023; Itsines announced sole ownership on 13 Mar 2026 [P]. Current chief executive and headcount: not found.

**Growth.** The founder's Instagram audience, seasonal challenges, App Store featuring; paid advertising was halved in 2023 (N05, N10).

**Recent trajectory.** Stable. A March 2026 update (v7.7) logged some users out and lost progress [R]; v8.0 followed in Sep 2026. Recent written reviews average 4.68 over 12 months (n=500), above the lifetime 4.63 [R].

**Strengths and weaknesses.** Depth of women's gym programs, weight logging, strong Australian position; price and billing are 55% and 38% of 1–2★ themes; rigid workout flow in busy gyms [R]. "Best for women" in 2023; on three lists now (N07).

**Threat and lesson.** A direct alternative for women who want gym programs. Lesson: creator apps endure when they become multi-trainer libraries; gym-floor flexibility (reorder, come back later) is an opening.

### 2.9 Centr

| Store facts (11 Dec 2026) | |
|---|---|
| App Store | [Centr: Strength & Fitness App](https://apps.apple.com/us/app/id1382530817), seller CH Digital Pty Ltd; subtitle "Build Muscle. Get Fit."; iPhone, iPad, Watch; English [S] |
| Ratings | US 21,475 at 4.76; AU 12,022; GB 5,326 [S] |
| Charts | iOS grossing: US #54, AU #14, GB #46, CA #75 [S] |
| Google Play | [com.centr.app](https://play.google.com/store/apps/details?id=com.centr.app&hl=en&gl=us): 2.17M installs, 17,475 ratings at 4.38; grossing US #80, AU #21 [S] |
| Releases | First release 10 Feb 2019; v10.9.1 on 16 Nov 2026; 25+ releases in 12 months [S] |

**What it is and who it is for.** Store: "the all-in-one Strength & Fitness App… whether you train at home or in the gym". Site: "Centr | The Home of Strength — Performance Equipment & Coaching", with the app renamed Centr Coach beside equipment, HYROX gear and commercial sales [S; C, [centr.com](https://centr.com/)].

**Content and coaching model.** A personalised plan selects the daily workout and meals; 15 named coaches led by Luke Zocchi; programs in strength, HIIT, Pilates, boxing, hybrid; "the first-ever HYROX-certified training plan" (12 weeks); meal plans and recipes [S]. Two modes: coached follow-along video and interactive self-guided workouts [C]. New programs arrive a few times a year: The Foundation, a 12-week women's strength series (Oct 2025), and Unbroken with Red Bull (Sep 2025) [P, [Athletech](https://athletechnews.com/centr-foundation-womens-strength-training-program/)].

**Gym usability.** A Weights Tracker "to log your weights, reps, and timed exercises during any self-guided workout"; each exercise starts with "the last weight you logged" and shows the last three sessions; a Logbook keeps the record; not available in coached video workouts [C, [help centre](https://help.centr.com/en-US/how-do-i-log-weights-and-reps-3233624)]. Apple Watch sync and TV casting (improved through 2026) [S]. No automatic load targets [I].

**Pricing and paywall.** $29.99/month, $59.99 for three months, $119.99/year (Black Friday $89.99); identical numerals in Australian dollars; £22.99/£93.99; seven-day trial [S, N04]. On the web a year lists at $189.99 ($84.99 holiday price) and equipment bundles include a year [C]. A reviewer objects that prices appear only after sign-up (14 Jan 2026) [R].

**Scale.** "More than 200,000 global subscribers" in April 2022 [P, N05]; no current figure found. Store revenue band about $100K a month [T: Adapty]; 151.3K site visits in Nov 2026 [T: Similarweb, N10].

**Company.** Founded by Chris Hemsworth (2019); owned by HighPost Capital since 2022 and merged with Inspire Fitness; CEO Andrew Sugerman [P]. Headquarters: not found.

**Growth.** Celebrity founder, equipment retail, official HYROX equipment and training centres (Fitnessmith as US East Coast partner, Mar 2026; Output Sports testing deal, Oct 2026) [P].

**Recent trajectory.** The business is moving toward equipment and HYROX, with the app as the attach. App work in 2026 is reliability, casting and iPad [S]. Recent written reviews average 3.62 on iOS US (n=91) and 3.35 on Google Play (n=140): price, billing and login lead complaints [R].

**Strengths and weaknesses.** Meal plans plus training in one plan (nutrition is 43% of praise themes [R]); Australian strength. Fell from "best overall" (2023) to niche labels (N07); logging limited to self-guided mode.

**Threat and lesson.** Moderate. Lesson: celebrity buys trial rather than retention, and the owner is hedging with hardware; HYROX is the current programming theme (also at MARCHON, BODi and Caliber).

### 2.10 FitOn

| Store facts (11 Dec 2026) | |
|---|---|
| App Store | [FitOn Workouts & Fitness Plans](https://apps.apple.com/us/app/id1442473191), seller FitOn Inc.; subtitle "Cardio, Yoga & Pilates classes"; iPhone, iPad, Apple TV, Watch; Editors' Choice [S] |
| Ratings | US 282,650 at 4.87; GB 30,095; AU 14,287 [S] |
| Google Play | [com.fiton.android](https://play.google.com/store/apps/details?id=com.fiton.android&hl=en&gl=us): 10.5M installs, 97,129 ratings at 4.41; US grossing #73 [S] |
| iOS keywords / charts | #9 "hiit workout"; not in the US top 100 (CA grossing #73) [S] |
| Releases | First release 4 Dec 2018; v7.6.2 on 2 Oct 2026; 10 releases in 12 months; identical release note since Dec 2024 [S] |

**What it is and who it is for.** "Stop paying to work out!"; "Fitness is always 100% free - no strings attached" [S]. A general audience, mostly women, training at home.

**Content and coaching model.** Free on-demand and live video classes with celebrity trainers (Gabrielle Union, Julianne Hough, Cassey Ho); personalised programs; meditations; categories cardio, strength, HIIT, yoga, Pilates, barre; "No equipment needed" [S; C, [fitonapp.com](https://fitonapp.com/)]. FitOn PRO adds meal plans, 500+ recipes, offline downloads, heart-rate zones with Fitbit and Garmin, and premium music [S].

**Gym usability.** None: follow-along video with heart rate; no set or weight logging [I from listing].

**Pricing.** Core free. PRO is billed annually; the store lists ten "FitOn PRO" products from $19.99 to $39.99 without durations (Google Play range $14.99–$119.99) [S, N04].

**Scale.** "15 million+ member community", "400K+ 5-star reviews" [C, Dec 2026; the same member figure appears in April 2024 press]. Store revenue band about $100K a month [T: Adapty].

**Company.** FitOn Inc., Los Angeles; founded 2018–19 by Lindsay Cook (CEO) and Russell Cook; $70M raised including a $40M Series C (Feb 2022); bought Peerfit, now FitOn Health for employers and health plans (CEO Ed Buckley) [P, N05].

**Growth.** Free content and celebrities for consumers; employers, brokers and health plans through FitOn Health; FitOn Rehab launched Aug 2025 [P].

**Recent trajectory.** The consumer app is in maintenance while the company builds B2B. Recent written reviews average 3.76 on iOS US (n=67) and 3.31 on Google Play (n=144); the PRO upsell is the top complaint (55% of 1–2★) [R].

**Strengths and weaknesses.** Free, broad and friendly; Editors' Choice. No gym use case.

**Threat and lesson.** Negligible for gym training. Lesson: free video is monetised through employers and insurers, not consumers; "free" is also the top praise theme and the top complaint once an upsell appears.

### 2.11 BODi (formerly Beachbody On Demand)

| Store facts (11 Dec 2026) | |
|---|---|
| App Store | [BODi Fitness: Home Workouts](https://apps.apple.com/us/app/id1031660123), seller Beachbody, LLC; subtitle "Workout tracker, gym, yoga"; iPhone, iPad, Apple TV, Watch [S] |
| Ratings | US 299,445 at 4.88; GB 8,310; AU 81 [S] |
| Charts | iOS grossing: US #51, CA #33 [S] |
| Google Play | [com.beachbody.bod](https://play.google.com/store/apps/details?id=com.beachbody.bod&hl=en&gl=us): 2.41M installs, 27,911 ratings at 4.54; US grossing #22; "Contains ads" [S] |
| Releases | First release 7 Nov 2015; v11.17.0 on 1 Dec 2026; 25+ releases in 12 months [S] |

**What it is and who it is for.** "Your complete fitness & nutrition app… at home, at the gym, or on the go", home of P90X, Insanity and 21 Day Fix [S]. Core audience: home exercisers who follow a finite program to the end.

**Content and coaching model.** "Over 225 step-by-step fitness & nutrition programs" and "over 9,500 workouts" led by named "Super Trainers", plus nutrition plans (Portion Fix, 2B Mindset) and supplements [S]. New flagship programs several times a year: P90X Generation Next (Feb 2026), MAX BUILT (Sep 2026), Insanity: Unhinged — a 100-day hybrid program fronted by a HYROX champion (Nov 2026) [P, [Athletech, 13 Nov 2026](https://athletechnews.com/bodi-takes-insanity-into-the-hyrox-era/)].

**Gym usability.** Follow-along video with a modifier track; My Progress logs weight, measurements, water and notes; Apple Watch playback control; casting [S, version history]. Set-by-set weight logging: not found.

**Pricing and paywall.** Free download with "120+ free workouts" (added Oct 2026); subscription $35/month, $89 for three months, $119 for six, $179 a year [S]. Australia: A$12.99/month, A$119/year [S] — far below the US price. The executive chairman said in Aug 2026 that the "shackles are gone" on pricing after the exit from multi-level marketing [P, Athletech teaser].

**Scale.** 0.69M digital subscriptions at 30 Sep 2026, down 23.3% from 0.90M; Q3 2026 revenue $45.2M (digital $27.8M, nutrition and other $17.4M); net income $3.3M; adjusted EBITDA $6.4M; cash $27.5M [C, [results, 10 Nov 2026](https://thebeachbodycompany.com/news/news-details/2026/Beachbody-BODi-Reports-Third-Quarter-Financial-Results/default.aspx)]. Month-over-month digital retention 95.4%, DAU/MAU 31.4%, 13.3M streams in the quarter [C, [company site](https://thebeachbodycompany.com/)].

**Company.** The Beachbody Company, Inc. (NYSE: BODI); co-founder and CEO Carl Daikeler; executive chairman Mark Goldston; ended its multi-level marketing model on 1 Nov 2024 with about 33% layoffs (N05).

**Growth.** Legacy program brands; since 2026 an "omni-channel" push for nutrition through retail (Sprouts, The Vitamin Shoppe, May 2026), direct and Amazon; P90X and Insanity supplement lines [C/P].

**Recent trajectory.** Subscriptions and revenue are shrinking but the company is profitable. App work in 2026: dark mode, reminders, sharing, free sample tier [S]. Written reviews stay strong: iOS US 12-month average 4.74 (n=500), Google Play 4.16 (n=179) [R].

**Strengths and weaknesses.** "Best overall" for home workouts at mindbodygreen (N07); program completion culture and motivation are the praise themes; price, billing and support lead the few complaints [R].

**Threat and lesson.** Low for gym use. Lesson: finite, named programs create commitment and reviews, but a video library without logging is losing a quarter of its subscribers a year.

### 2.12 SHRED

| Store facts (11 Dec 2026) | |
|---|---|
| App Store | [SHRED: Fitness & Gym Workouts](https://apps.apple.com/us/app/id1439828095), seller Shred Labs, LLC; subtitle "Personal Trainer & Tracker"; iPhone, iPad, Watch; 7 languages [S] |
| Ratings | US 40,512 at 4.82; AU 1,557; GB 1,006 [S] |
| Keywords | Top 10 for 9 of 67 US keywords (#1 "personal trainer", #2 "gym workout planner" and "gym app", #3 "weight lifting", #4 "gym workout" and "gym tracker"); top 50 for 33 [S] |
| Charts | not in any top-100 grossing chart tracked [S] |
| Google Play | [app.shred.android](https://play.google.com/store/apps/details?id=app.shred.android&hl=en&gl=us): 128,420 installs, 2,005 ratings at 4.56 [S] |
| Releases | First release 27 Nov 2018; v6.0.2 on 2 Dec 2026; 25+ releases in 12 months [S] |
| Dataset class | `ai_planner` tier 1 on iOS [project classification] |

**What it is and who it is for.** "Elite Training Plans, Built By Experts, Personalized With AI" [C, [shred.app](https://www.shred.app/)]; "takes the guess work out of your strength training" [S]. Gym-goers from beginner to advanced who want a ready plan that fits their equipment.

**Content and coaching model.** Coach-built program templates (site: Bulk, Cross-X, Athlete, Signature, Lean-X, Define; release notes also name Build, Vector, Essence, Pure) adapted to goal, schedule, experience and an equipment profile; guided strength with voice; studio classes; Build Your Own workouts (v5.5.2, Aug 2026); "AI Coach Chat" for members; leaderboards, challenges and friends [C/S, [llms.txt](https://www.shred.app/llms.txt)].

**Gym usability.** Logs weights, reps and sets; the site says its adaptive AI suggests the next weight, tempo and rest, and that coach-built cycles "auto-progress from day one to pro" [C]. Exercise alternates were rebuilt with muscle-level metadata (v5.3.11, Feb 2026) and can be saved (Sep 2026); dynamic warm-ups (Aug 2026); Apple Watch logs reps and weight; charts for volume and personal bests; circuits can be broken into straight sets [S/C]. Reviewer caveat: "circuit style may not suit everyone" in a busy gym [P, BarBend, N07].

**Pricing and paywall.** Free tier (limited library, basic tracking); $19.99/month, $119.99/year, $9.99/week; seven-day trial on annual; up to 30% off for students, military and others; older $12.99/$99.99 products still listed [S/C, N04]. Australia A$29.99–32.99/month, A$154.99–199.99/year [S].

**Scale.** "2.7M+ Active Users", "23.5M Workouts Completed" [C, Dec 2026]; llms.txt says "2M+ users". Store revenue band about $100K a month [T: Adapty, N03].

**Company.** Shred Labs, LLC, Los Angeles; founded 2018; $4M seed in Nov 2020 [P, N05]. Headcount: not found.

**Growth.** App Store search, affiliate roundups ("best overall" at Fortune and Beebom, seven lists in total, N07) and the free tier.

**Recent trajectory.** Heavy shipping (v6.0 redesign, Nov 2026) but falling sentiment: written reviews average 3.56 on iOS US over 12 months (n=94) and 3.21 on Google Play (n=100) [R]. Complaints: paywall (40% of 1–2★), billing (28%), bugs (28%), "the ai does not make adjustments to workouts despite that being advertised" (22 Jun 2026), workouts demanding equipment the user does not have (16 Jan 2026), setup seen as too demanding (18 Apr 2026) [R].

**Strengths and weaknesses.** The most gym-ready product among program apps: equipment-aware plans, load suggestions, Watch logging, strong search position. Weak execution in 2026 and a paid wall around the personalisation it advertises.

**Threat and lesson.** The closest functional competitor in this segment. Lesson: "coach-built, then adapted" wins reviewers and search, but reliability of the adaptation is what users judge.

### 2.13 Alive by Whitney Simmons

| Store facts (11 Dec 2026) | |
|---|---|
| App Store | [Alive by Whitney Simmons](https://apps.apple.com/us/app/id1488020055), seller Whitney Simmons App, LLC; subtitle "Workout and Fitness App"; iPhone and Watch [S] |
| Ratings | US 45,062 at 4.90; GB 1,661; AU 1,474 [S] |
| Charts | iOS grossing: US #42, CA #65 [S] |
| Keywords | #6 "strength training for women", #10 "workout" and "workout app" [S] |
| Google Play | [com.cc.alive](https://play.google.com/store/apps/details?id=com.cc.alive&hl=en&gl=us): 147,582 installs, 959 ratings at 3.45; US grossing #114 [S] |
| Releases | First release 24 Jan 2020; v1.36.6 on 10 Dec 2026; 25+ releases in 12 months [S] |

**What it is and who it is for.** "It's a beautiful day to be Alive!" — "a safe and empowering space for women to build strength, confidence, and lifelong habits" [S].

**Content and coaching model.** Six trainers led by Whitney Simmons; "20+ guided programs", "200+ daily workouts", 30-day challenges that pair training with journal prompts; gym and at-home equipment options; "new workouts added weekly" [S; C, [aliveapp.co](https://www.aliveapp.co/) — the site still says "10+ programs" and "100+ daily workouts"].

**Gym usability.** New workout screen (v1.25, Apr 2026): "Track weight, reps, and effort all in one place, with your last logged weight ready to go", plus tracking history after each exercise [S]. Replace an exercise and save the alternate; Apple Watch; Apple Health; cardio tracking (Aug 2026); weekly schedule on the home page (Nov 2026) [S/C]. No load suggestions found.

**Pricing and paywall.** $19.99/month or $119.99/year with a seven-day trial; A$29.99/A$194.99; £19.99/£116.99 [S, N04]. Sign-up is possible on the web as well as in the app.

**Scale.** "21,000+ community members", "48,000+ 5 star app reviews" [C]. Store revenue band about $100K a month [T: Adapty]. Subscribers: not found.

**Company.** Whitney Simmons App LLC, "est. 2020" [C]. Development partner, headquarters and headcount: not found.

**Growth.** The founder's social audience; Black Friday and New Year offers of 30% [C].

**Recent trajectory.** Steady releases: Learn section with form tutorials (Feb 2026), logging redesign (Apr 2026), cardio (Aug 2026), 2026 recap (Dec 2026) [S]. Written reviews average 3.72 on iOS US over 12 months (n=75) [R].

**Strengths and weaknesses.** Praise for programs (39%), gym setting (32%) and logging (31%) [R]; "best for positive motivation" (Women's Health, N07). Complaints are about money, not training: price (54% of 1–2★), billing and cancellation (41%), support (31%) — "Cancelled my membership right before the free trial ended and have now been charged two months in a row" (4 Aug 2026) [R]. Android is weak (3.45).

**Threat and lesson.** A single creator with 45K ratings holds a top-50 grossing position. Lesson: trust is lost at billing and cancellation; a clean cancellation path is a differentiator against creator apps.

### 2.14 EvolveYou

| Store facts (11 Dec 2026) | |
|---|---|
| App Store | [EvolveYou: Strength For Women](https://apps.apple.com/us/app/id1446735127), seller EvolveYou App Ltd; subtitle "Gym & Home Strength Training"; iPhone only [S] |
| Ratings | US 19,757 at 4.84; GB 10,206; AU 2,046 [S] |
| Charts | iOS grossing: GB #40, AU #98 [S] |
| Keywords | #9 "resistance training", #10 "strength training for women" [S] |
| Google Play | [com.celassimplicity.toneandsculptapp](https://play.google.com/store/apps/details?id=com.celassimplicity.toneandsculptapp&hl=en&gl=us): 343,434 installs, 6,391 ratings at 3.72 [S] |
| Releases | First release 1 Jan 2019; v9.10.2 on 8 Dec 2026; 25+ releases in 12 months [S] |

**What it is and who it is for.** "The strength training & wellbeing app for women with structured programs"; "We believe that every woman should feel confident lifting weights" [S].

**Content and coaching model.** Named coaches, each with a program line (Krissy Cela's Dedicate45, Mia Green's Gain, Charlotte Lamb's hybrid Perform, Donna Trana's Strong x Pilates); "20+ programs" on the annual plan and "5+" on monthly, "1,500+ workouts", "1,000+ recipes"; every program in gym, home or dumbbell-only form; a 40-week prenatal program; community groups, challenges and in-person events [C, [evolveyou.app](https://www.evolveyou.app/)].

**Gym usability.** Logs every set; weight and rep history; personal-best tracker and total weight lifted (v9.5.11, May 2026); planner with drag-and-drop, "shift program" and vacation pause (Jun 2026); Activity tab with history and badges (Nov 2026); equipment swaps [S/C]. No Apple Watch app [S].

**Pricing and paywall.** In-app: $22.99–24.99/month, $49.99–54.99/quarter, $119.99–139.99/year; A$34.99–39.99 and A$179.99–199.99; seven-day trial [S, N04]. On the web: $22.99/month or $59.99/year ("60% off, for life"), £47.99, A$80.00 [C] — half the in-app annual price.

**Scale.** "48,000+ App Store Reviews" [C]; other counters on the site did not render. Store revenue band about $100K a month [T: Adapty].

**Company.** EvolveYou App Ltd; "co-founded in 2019 by personal trainer Krissy Cela and fitness entrepreneur Jack Bullimore" (CEO) [C, [about](https://www.evolveyou.app/about-us)]; previously Tone & Sculpt [S: package name; R]. Funding and headcount: not found.

**Growth.** Founder audience, challenges, events and a discounted web checkout [C/I].

**Recent trajectory.** Active product work, weak sentiment: written reviews average 3.25 on iOS US (n=65) and 2.40 on Google Play (n=38) over 12 months [R]. Complaints: price (64% of 1–2★), billing and cancellation (49%), bugs (39%) — web subscriptions cannot be cancelled through Apple, and annual renewals come without a reminder (4 Feb and 13 Apr 2026) [R].

**Strengths and weaknesses.** Women-first gym strength with real logging and UK strength; renewal distrust, Android quality and no Watch app.

**Threat and lesson.** Direct alternative for women lifters in the UK. Lesson: web pricing at half the store price shows where creator apps make margin and where they create billing confusion.

### 2.15 Playbook

| Store facts (11 Dec 2026) | |
|---|---|
| App Store | [Playbook - Trainers & Workouts](https://apps.apple.com/us/app/id1107266414), seller Playbook Technologies Inc; iPhone only [S] |
| Ratings | US 38,037 at 4.92; GB 1,448; AU 1,045 [S] |
| Keywords / charts | No tracked keyword in the top 50 and no chart position [S] |
| Google Play | [io.playbookapp.android](https://play.google.com/store/apps/details?id=io.playbookapp.android&hl=en&gl=us): 519,290 installs, 12,193 ratings at 4.83; "Contains ads" [S] |
| Releases | First release 9 Sep 2016; v1.240.0 on 9 Dec 2026; 25 releases since 28 Aug 2026 (about two a week) [S] |

**What it is and who it is for.** For members: "support your favorite creators directly… over 56,000 workouts and more than 500 instructors" [S]. For creators: "Turn your audience into recurring income" [C, [playbookapp.io](https://www.playbookapp.io/)].

**Content and coaching model.** A creator platform: trainers and influencers publish programs, daily workouts, challenges with prizes and live classes; members pay one subscription and creators keep 80%; Playbook charges creators nothing and supplies landing pages, automations, analytics and ad creative [C/S]. Content mix depends on the creator (HIIT and strength, bodybuilding, Pilates) [C].

**Gym usability.** The listing promises to "track your progress" and offline downloads [S]; logging speed is the top praise theme (24% of 4–5★ reviews) [R]. Details of set logging, history and swaps: not verified (help centre refused automated access). No Apple Watch app [S].

**Pricing and paywall.** $14.99/month or $99.99/year after a seven-day trial; A$22.99/A$154.99; £13.99/£92.99 [S, N04].

**Scale.** "2,500+ earning creators", "300k+ active subscribers", "$233M+ paid to creators" since 2016, "80M+ workouts done"; "top creators make $40k+ per month" [C, Dec 2026, N05]. Named examples: Mackenzie Wells 30,000+ paid subscribers, Alicia Erickson 12,000+, Judd Lienhard 6,000+ [C].

**Company.** Playbook Technologies Inc; founded 2016; fully remote, 43 people in 23 cities; CEO Jeff Krahel [C, [about](https://www.playbookapp.io/about)]. Funding: not found.

**Growth.** Entirely creator-led: each creator brings an audience; the store listing has no search visibility [S].

**Recent trajectory.** Fast release cadence and healthy sentiment: written reviews average 4.36 on iOS US (n=295) and 4.51 on Google Play (n=354) over 12 months [R]. Complaints: price, billing and cancellation (49% and 41% of 1–2★) [R].

**Strengths and weaknesses.** A zero-cost path to a paid app for any creator; uneven quality and no shared progression model.

**Threat and lesson.** Structural: any creator can launch without building an app, so a newcomer faces 2,500 creators inside one listing — or can treat creators as a distribution channel (N09 suggests neutral trackers that host creator programs).

### 2.16 Tonal

| Store facts (11 Dec 2026) | |
|---|---|
| App Store | [Tonal](https://apps.apple.com/us/app/id1437460744), seller Tonal Systems, Inc; subtitle "Be Your Strongest"; iPhone and Watch; US only (AU page returns 404) [S] |
| Ratings | US 11,195 at 4.90 [S] |
| Google Play | [com.tonal.companion](https://play.google.com/store/apps/details?id=com.tonal.companion&hl=en&gl=us): 96,595 installs, 1,622 ratings at 4.96 [S] |
| Releases | First release 23 Apr 2019; v8.48.1 on 9 Dec 2026; 18 releases in 12 months [S] |

**What it is and who it is for.** "Your world. Stronger." — "the all-in-one home gym with up to 250 lb of digital weight, expert coaching, and programs that adapt to you" [C, [tonal.com](https://tonal.com/)]. Affluent home exercisers.

**Content and coaching model.** A wall-mounted cable machine whose motor sets resistance; "3,000+ expert-designed workouts", "340+ full-body moves", 16 workout types, multi-week programs, live classes [C, [membership](https://tonal.com/pages/membership)]. Daily Lift builds a daily AI workout (Jul 2025); Tia, a chat assistant that knows the member's training data, is in beta for all members (v8.28, Jul 2026); Pilates on Tonal (Nov 2025); Smart View camera form feedback on Tonal 2 [P/S, N08].

**Gym usability.** At home, automatic: the machine sets the weight for each move and raises it in one-pound steps, tracks every rep and offers a spotter mode [C]. The phone app plans and reviews training and, since v8.48.1 (Dec 2026), tracks Custom Moves done off the machine with the member's own equipment [S]. Not usable in a commercial gym [I].

**Pricing.** Membership $59.95/month with a 12-month commitment; Tonal 2 $4,295 (Glacier $4,795); certified refurbished Tonal 1 $2,495; Tonal Rent $279/month (Tonal 2) or $219 (refurbished) since Jul 2026 [C/P, [Athletech](https://athletechnews.com/tonal-launches-rental-program-first-major-move-under-new-ceo/)].

**Scale.** "More than 175,000 members" [C, Feb 2026, N05]. Revenue: not found.

**Company.** Tonal Systems, Inc., San Francisco; founded 2015; third chief executive since April 2023 (Todd Bartee from 25 Feb 2026, formerly of lead investor L Catterton); $130M round in April 2023 at about $550–600M against a $1.9B peak; no new investment in more than three years [P/T, N05].

**Growth.** Retail (100+ Johnson Fitness & Wellness stores), rental, a WeWork placement (Oct 2026), returning coach Tony Horton (Mar 2026) [P].

**Recent trajectory.** Stabilising by widening access (refurbished, rental, retail) and adding AI features [P/S]. Written reviews average 4.24 on iOS over 12 months (n=58) [R].

**Strengths and weaknesses.** Automatic load, spotter and tracking; price and home-only use (price is 37% of 1–2★ themes) [R].

**Threat and lesson.** Not a store competitor. Lesson: automatic load progression is what members pay the most for; software can approximate it from logged data at a fraction of the cost.

---

## 3. Brief profiles

Store numbers are [S] for 11 Dec 2026 (App Store US unless stated; Google Play = GP). Prices are US App Store list prices from the listing's in-app purchase list, with Australian prices where the AU page was fetched. Full fields are in `programs_coaching_comparison.csv`.

### 3.1 B-list

**Bodybuilding.com** — [App Store](https://apps.apple.com/us/app/id1389506691) · [GP](https://play.google.com/store/apps/details?id=com.bodybuilding.rise&hl=en&gl=us)
- Legacy bodybuilding brand's app ("Train, Track, Connect, Shop"); seller on the App Store is Dynamo Group LLC [S]; owner details not found.
- 29,169 US ratings at 4.56 lifetime; GP 771,067 installs but a score of **1.21** from 8,425 ratings; #1 for "bodybuilding" on iOS; GP US grossing #126.
- Coach-led guided workouts, multi-week programs, custom builder, social feed and a supplement shop; BodyFit $6.99–9.99/month, $29.99–59.99/year (A$11.49–14.99, A$46.99–99.99).
- A rebuilt app replaced the old BodyFit tracker; written reviews now average 1.4 (iOS, n=129) and 1.3 (GP, n=91) over 12 months [R]. Users: "5 different buttons to press just to log a set… doesn't even tell you what weight or reps you did" (19 May 2026); "once the best workout app for programs and tracking" (22 Jul 2026) [R].
- Lesson: breaking logging and history in a redesign destroys a program app; its former users are looking for a replacement.

**Gymondo** — [App Store](https://apps.apple.com/us/app/id1011796416) · [GP](https://play.google.com/store/apps/details?id=de.gymondo.app.gymondo&hl=en&gl=us)
- German home-video brand: "Train at home. Reach your goals."; "over 2,000 workouts", "over 175 programs", "over 1 million members" [C, [gymondo.com](https://www2.gymondo.com/en/)].
- 901 US ratings (4.66) but GP 2.88M installs with a 3.27 score; grossing #48 on iOS Germany and #19 on GP Germany.
- $9.99/month, $59.99–83.99/year; from €4.49 a month on the web [C]; 14-day trial. No gym logging.
- Lesson: local-language video libraries defend home markets; not a gym product.

**The Body Coach (Joe Wicks)** — [App Store](https://apps.apple.com/us/app/id1502129212) · [GP](https://play.google.com/store/apps/details?id=com.thebodycoach&hl=en&gl=us)
- "Your food and fitness plan, all in one place"; monthly 28-day cycles of follow-along workouts plus tailored meal plans; "Downloaded by 2.7 million" [C, [thebodycoach.com](https://www.thebodycoach.com)].
- UK-centred: 39,800 GB ratings against 373 in the US; **#6 grossing on iOS UK and #7 on GP UK**; GP 930,299 installs at 4.47.
- $19.99/month, $54.99/quarter, $119.99/year (same numerals in A$). In-app events on 26 Nov 2026 launch a "Get Strong" series and weekly Saturday strength classes [S].
- Weight logging: not found. Lesson: a national creator brand can out-gross global apps at home; it is now adding strength.

**Keep Trainer** — [App Store](https://apps.apple.com/us/app/id1287964023) · [GP](https://play.google.com/store/apps/details?id=com.gotokeep.keep.intl&hl=en&gl=us)
- International app of China's Keep (sellers Calorie Tech Ltd. / Calorie Technology HK) [S]; now "Your AI Personal Fitness Coach" with gym or bodyweight plans, set/rep/weight logging and 3D demos [S].
- 14,038 US ratings (4.77); GP 8.56M installs, 109,832 ratings at 4.61; no chart positions.
- No in-app purchases listed on iOS; GP items $0.99–69.99. Last iOS update 29 Jun 2026; GP 25 Aug 2026.
- Few recent reviews; bugs and login lead complaints [R]. Lesson: a large installed base without a current product yields little.

**FITTR** — [App Store](https://apps.apple.com/us/app/id1332568703) · [GP](https://play.google.com/store/apps/details?id=com.squats.fittr&hl=en&gl=us)
- Indian coaching marketplace (SQUATS Fitness Private Limited) repositioned as preventive health: own smart ring and scale, lab tests, human coaches [S].
- 2,422 US ratings (4.59); GP 4.0M installs, 21,155 ratings at 4.26; GP India free #169.
- Free tools and community; coaching sold per named coach ($79.99 per item in the US store, A$129.99 in Australia) [S].
- Lesson: human coaching scales where labour is cheaper; not a Western gym competitor.

**CGX by Caroline Girvan** — [App Store](https://apps.apple.com/us/app/id1624488454) · [GP](https://play.google.com/store/apps/details?id=com.carolinegirvan.mobile&hl=en&gl=us)
- "The home of strength training": "750+ exclusive workouts" and progressive follow-along programs (IRON, FUEL, Beastmode), new weekly; CGX Ltd, Northern Ireland [C, [cgxapp.com](https://cgxapp.com)].
- 1,019 US ratings (4.5); GP 145,601 installs with a 4.96 score; grossing US #100 (iOS) and #88 (GP), CA #69/#38, GB GP #45.
- $12.99/month, $99.99/year (A$18.99/A$144.99); 14-day trial; free YouTube content remains.
- Dumbbell and barbell follow-along video; calendar but no set logging found. Lesson: a YouTube strength creator converts part of a free audience at about $100 a year.

**Kic (KIC Wellness)** — [App Store](https://apps.apple.com/us/app/id1438803205) · [GP](https://play.google.com/store/apps/details?id=com.kic.kicapp&hl=en&gl=us)
- Australian creator wellness app: "Movement. Mindset. Rituals."; 1,000+ classes, 20+ PT-style strength and running programs, meditations, recipes [S]; "KIC Community of 2.8M" [C, N03].
- 10,913 AU ratings against 667 US; **AU grossing #17 (iOS), #29 (GP)**; GP 97,171 installs at 3.78.
- US $19.99/month, $119.99/year; AU A$29.99, A$69.99 for three months, A$134.99/year.
- Lesson: Australia supports several creator apps in its top 25 grossing; not a gym tool.

**28 by Sam Wood → evvr.** — [App Store](https://apps.apple.com/us/app/id1343415654) · [GP](https://play.google.com/store/apps/details?id=com.samwood28&hl=en&gl=us)
- Renamed "evvr. Program" (Australian Life Tech Pty Ltd); 28bysamwood.com redirects to evvrprogram.com; "1,000,000+" people have used the program [C, N03, N04].
- 29,083 AU ratings (4.8) against 72 US; GP 106,201 installs; no chart position.
- The most expensive consumer app in the set: US $39.99/month, $199/year; AU A$68.99/month, A$149.99/quarter, A$339/year.
- Home follow-along workouts, meal planning, mindfulness. Lesson: moving a creator app to a neutral brand risks the audience that came for the creator.

**Move With Us** — [App Store](https://apps.apple.com/us/app/id1523442465) · [GP](https://play.google.com/store/apps/details?id=com.appetiser.bbr.bodiesbyrachel&hl=en&gl=us)
- Australian women's training and nutrition app (Global Fitness Pty Ltd): "A clear plan for every workout and meal"; 25+ coach-led home and gym programs, meal guides, 1,500+ recipes; "200,000+ Transformations" [C, [movewithus.com](https://movewithus.com)].
- 7,319 US and 10,921 AU ratings (4.9); **AU grossing #23 (iOS), #51 (GP)**.
- $18.99/month, $149.99/year (A$24.99/A$199.99); one-off programs $49.99–79.99.
- "Track your weights, reps, sets and performance"; regression, progression and pregnancy-safe exercise swaps [S]. Lesson: meal guides are a standard attach in women's program apps.

**STNDRD (Chris Bumstead)** — [App Store](https://apps.apple.com/us/app/id1573298047) · [GP](https://play.google.com/store/apps/details?id=uni.cbum&hl=en&gl=us)
- "Coached by 6x Mr. Olympia Chris Bumstead"; "This is NOT AI-generated workouts"; gym bodybuilding programs by Bumstead and Justin King, paid challenges, nutrition tracking, leaderboard [S; C, [stndrd.app](https://stndrd.app)].
- Only 5,155 US ratings (4.65) yet **#12 grossing in the US, #5 in Australia and Canada** on iOS; on the AU and CA overall grossing charts (N01); GP 119,123 installs, US grossing #117.
- $19.99/month, $119.99/year (Black Friday $79.99); challenges $24.99–35; A$22.99–29.99/month, A$199.99/year. "150,000+ Members" [S listing] against "over 100,000 members" [C site].
- Store estimates: about $100K a month [T: Adapty, N03] and about $250K a month [T: screensdesign, unverified]. Lesson: the highest-grossing single-creator gym app; men's bodybuilding is a creator market too.

**Strength by Mari** — [App Store](https://apps.apple.com/us/app/id1524686854) · [GP](https://play.google.com/store/apps/details?id=com.bloomnu.slay&hl=en&gl=us)
- Mari Llewellyn's home-or-gym plan for women; 6,290 US ratings (4.55); GP 29,385 installs at 4.03.
- $11.99/month, $59.99 for six months, $99.99/year.
- **No iOS update since 19 Oct 2023** and none on GP since 28 Nov 2024 [S]. Lesson: creator apps lapse when the creator's attention moves on.

**MadFit** — [App Store](https://apps.apple.com/us/app/id1577283718) · [GP](https://play.google.com/store/apps/details?id=nz.co.madfit&hl=en&gl=us)
- Maddie Lymburner's follow-along programs, recipes and mindfulness; 6,219 US ratings (4.74); GP 455,563 installs with a 3.08 score; GP US grossing #193.
- $19.99/month, $99.99–119.99/year and a **$199.99 lifetime** product — the only lifetime price among the creator apps profiled.
- Seven iOS releases in 12 months. Home first; gym logging not found.

**Fitplan** — [App Store](https://apps.apple.com/us/app/id1064119547) · [GP](https://play.google.com/store/apps/details?id=com.fitplanapp.fitplan&hl=en&gl=us)
- "#1 Personal Trainer App": gym and home plans from a roster of athletes and influencers (MVMNT Inc.); 11,083 US ratings (4.75); GP 1.24M installs at 3.72.
- $15.99–19.99/month, $69.99–99.99/year.
- One iOS release in 12 months (13 Jan 2026); GP last updated 30 Oct 2025 [S]. Lesson: the multi-influencer catalogue has been overtaken by Playbook and single-creator apps.

**Les Mills+** — [App Store](https://apps.apple.com/us/app/id1483001711) · [GP](https://play.google.com/store/apps/details?id=com.lesmills.fitnessplus&hl=en&gl=us)
- Home versions of club classes: "2500+" workouts including BODYPUMP, 3–12 week plans [C, [lesmills.com](https://www.lesmills.com/ondemand/)].
- 9,675 US ratings (4.91); GP 621,619 installs at 4.63; AU grossing #89.
- Base $14.99/month or $89.99/year; Premium $29.99 or $179.99; Australia A$25.49/A$159 and A$52.90/A$319.
- "Best for strength" in two 2025–26 roundups (N07); no logging. Lesson: club brands extend into the home, not onto the gym floor.

**Stronger by the Day (Meg Gallagher)** — [App Store](https://apps.apple.com/us/app/id1591765440) · [GP](https://play.google.com/store/apps/details?id=com.play.strongerbytheday&hl=en&gl=us)
- "Download Today. PR Tomorrow.": one evolving weekly barbell program in Gym, Express and Bodyweight versions with 3-, 4- or 5-day options and 12–16-week phases; "25,000+ members" [C, [strongerbytheday.app](https://strongerbytheday.app/)].
- 3,609 US ratings (4.8); GP 34,937 installs at 4.36; iPhone and Watch.
- $16.99/month, $36.99/quarter, $99.99/year (A$24.99/A$149.99); first three workouts free on the web.
- "Smart Progress Tracking tools adjust your next workout" [S]. Lesson: one well-run progressive program retains a paying niche of women lifters.

**Built With Science+** — [App Store](https://apps.apple.com/us/app/id6446000532) · [GP](https://play.google.com/store/apps/details?id=com.bws.appv2&hl=en&gl=us)
- YouTube creator's "intelligent coach": algorithm-built workout and meal plans with "Progressive Overload Guidance" that says how to adjust weight and reps each session [S].
- 6,283 US ratings (4.84); GP 185,157 installs at 4.89; 23 iOS releases in 12 months; classed `ai_planner` on iOS.
- $29.99/month, $189/year (A$39.99/A$299); program unlocks $49.
- Growth: 7M-subscriber channel and $100K a month of Meta spend into a web quiz; trial-to-paid 35–40% organic, about 25% from Meta [P, N10, N11]. Store release dates are Jan 2024, while the company dates its launch to Jan 2025 [S vs P]. Lesson: creator trust plus algorithmic progression, priced like Ladder.

**ALO Wellness Club (formerly Alo Moves)** — [App Store](https://apps.apple.com/us/app/id601617403)
- "On-demand classes. In-demand trainers. Zero subscriptions." — "Always Free. No subscriptions, no credit card, no catch"; 4,000+ classes and 300 programs in yoga, Pilates, strength and mindfulness [S].
- 35,375 US ratings (4.9); US free chart #96, AU #69, GB #87; no Google Play listing found by search.
- Legacy one-off programs ($19.99–49.99) are still in the purchase list; the date of the switch to free: not found.
- Lesson: a second global brand (after Nike) now gives its library away as marketing.

**"Fitness App: Gym Workout Plan" (Fitness Online)** — [App Store](https://apps.apple.com/us/app/id1114387800) · [GP](https://play.google.com/store/apps/details?id=fitness.online.app&hl=en&gl=us)
- Ready-made gym and home plans with 3D animations, a workout diary, online coaches, diet tracker and an "AI Workout Generator" (in-app event, Dec 2026); FITNESS ONLINE MChJ, Uzbekistan; 17 languages [S].
- 37,642 US ratings (4.73); GP 9.65M installs, 83,471 ratings at 4.53; **top 10 for 17 of 67 US keywords on iOS and 14 on GP** (#2 "gym workout"); grossing #24 on GP Brazil, #62 on iOS Germany.
- $6.99/month, $59.99/year — the cheapest plan app profiled. "Best overall" in one low-quality roundup (N07).
- Lesson: low price plus multilingual store optimisation wins generic gym search.

### 3.2 Added apps

**V Shred** (tier 1) — [App Store](https://apps.apple.com/us/app/id1442111093) · [GP](https://play.google.com/store/apps/details?id=com.vshred&hl=en&gl=us)
- Quiz-led program seller: "Find out EXACTLY What Diet & Training is Best For Your Body Type!"; 5 free days, then one-off bundles ($46.99–84.99) or a $19.99/month membership [S].
- 107,720 US ratings (4.73); GP 3.04M installs at 3.67; no chart position; nine iOS releases in 12 months.
- Lesson: one-off program bundles persist beside subscriptions; gym logging not found.

**MARCHON Training** (tier 1) — [App Store](https://apps.apple.com/us/app/id6443470301) · [GP](https://play.google.com/store/apps/details?id=uk.co.marchon.bench&hl=en&gl=us)
- UK coach team: lifting, HYROX, running or hybrid blocks; "Log your sets, reps and weights as you train. Pull up your last session before your next lift"; ask a coach in the app [S].
- 381 US and 1,317 GB ratings; GB grossing #41; GP 9,271 installs at 3.12; Core $29.99/month, Pro $39.99/month or $229/year (A$49.99, A$59.99, A$399).
- Lesson: hybrid and HYROX programming is where coach-team apps are heading.

**GymDone / Gym Workout & Personal Trainer** (tier 1 on GP) — [App Store](https://apps.apple.com/us/app/id1350534443) · [GP](https://play.google.com/store/apps/details?id=com.gymdone.gymworkouttrainer&hl=en&gl=us)
- Armenian planner-logger: plans by muscle, duration, equipment and joint limits; 686 exercise demos [S]. GP 2.97M installs, 11,221 ratings at 4.57, top 10 for 14 keywords; only 386 US iOS ratings.
- $16.99/month, $57.90–69.99/year, lifetime $259.99. Competes as a tracker.

**MyFitCoach** (tier 1) — [App Store](https://apps.apple.com/us/app/id1484612659) · [GP](https://play.google.com/store/apps/details?id=de.myfitcoach.tim.mfc&hl=en&gl=us)
- German algorithmic planner: selects "the optimal exercises, sets, reps, and weights" and adapts weekly [S]. 6,909 US ratings (4.62); GP 936,006 installs at 4.57; grossing #41 (iOS) and #44 (GP) in Germany.
- $9.99/month, $59.99–79.99/year. Belongs with AI planners.

**Gymtone** (tier 1 on GP) — [App Store](https://apps.apple.com/us/app/id6772944583) · [GP](https://play.google.com/store/apps/details?id=gymtone.ai.android&hl=en&gl=us)
- New (Jun–Jul 2026) guided gym planner from Cyprus in 35 languages; GP 297,053 installs and 49,739 ratings at 4.80 within five months; grossing #50 in Brazil, #60 in Germany [S].
- Price-tested: $7.99–14.99/month, $19.99–47.99/year; AI body scan $19.99. A funnel-style entrant, closer to mass-market.

**Pump Club** (tier 2) — [App Store](https://apps.apple.com/us/app/id6443714593) · [GP](https://play.google.com/store/apps/details?id=com.the.pump&hl=en&gl=us)
- "100% owned and operated by Arnold and his team"; workouts, nutrition tracking, live meet-ups, AI coach, community; "No Upsells" [S]. 3,947 US ratings (4.88); GP 135,713 installs at 4.91, US grossing #91.
- $16.99/month, $99.99–150/year.

---

## 4. Source list

Store and dataset sources
- App Store listing pages `https://apps.apple.com/{us|au}/app/id{ID}` fetched 11 Dec 2026 (IDs in `programs_coaching_store_facts.csv`); parsed into `programs_coaching_appstore_listing.csv`, `programs_coaching_iap.csv`, `programs_coaching_version_history.csv`.
- Google Play details via `google-play-scraper` (`app`, `search`), 11 Dec 2026; project datasets `android/gp_apps_master.json`, `android/gp_universe.csv`.
- Project datasets `ios/ios_apps_master.csv`, `ios/ios_universe.csv`, `ios/ios_charts.csv`, `ios/ios_keyword_rankings.csv` (11 Dec 2026).
- Review dataset (parallel job, provisional): `reviews/programs_brand/`.
- First-wave notes 01–11 and their tables (`pricing/pricing_matrix.csv`, `companies/company_table.csv`, `market/per_app_figures.csv`, `founders/disclosed_figures.csv`, `tech/ai_feature_table.csv`, `expert/roundup_log.csv`, `aso/growth_case_study_log.csv`).

Official sites fetched 11 Dec 2026
- Ladder: [home](https://www.joinladder.com/), [pricing](https://www.joinladder.com/pricing), [llms.txt](https://www.joinladder.com/llms.txt), [press release 21 Apr 2026](https://www.joinladder.com/hilary/press-release)
- Caliber: [home](https://caliberstrong.com/), [workout app](https://caliberstrong.com/workout-app/), [MCP](https://caliberstrong.com/mcp/), [FAQ](https://caliberstrong.com/faqs/), [membership](https://caliberstrong.com/membership/)
- Future: [home](https://www.future.co/), [blog 30 Nov 2026](https://www.future.co/blog/future-pro-fitness-app-becomes-future-health-coach), [help centre](https://faq.future.co/health/en/)
- Trainwell: [home](https://www.trainwell.net/), [FAQ](https://www.trainwell.net/faq), [partnerships](https://www.trainwell.net/partnerships), [help centre](https://help.trainwell.net/), [Peloton switch article](https://help.trainwell.net/en/articles/5064768)
- Nike: [NTC page](https://www.nike.com/ntc-app)
- Peloton: [app](https://www.onepeloton.com/app), [Strength+ blog](https://www.onepeloton.com/blog/peloton-strength-plus-app), [Personal Trainer](https://www.onepeloton.com/personal-trainer)
- Apple: [Fitness+](https://www.apple.com/apple-fitness-plus/)
- Sweat: [home](https://www.sweat.com/), [programs](https://sweat.com/programs)
- Centr: [home](https://centr.com/), [help: log weights and reps](https://help.centr.com/en-US/how-do-i-log-weights-and-reps-3233624), [help: workouts and programs](https://help.centr.com/en-US/articles/workouts-and-programs-345223)
- FitOn: [home](https://fitonapp.com/)
- BODi: [bodi.com](https://www.bodi.com/), [Beachbody company site](https://thebeachbodycompany.com/), [Q3 2026 results](https://thebeachbodycompany.com/news/news-details/2026/Beachbody-BODi-Reports-Third-Quarter-Financial-Results/default.aspx)
- SHRED: [home](https://www.shred.app/), [llms.txt](https://www.shred.app/llms.txt)
- Alive: [home](https://www.aliveapp.co/); EvolveYou: [home](https://www.evolveyou.app/), [about](https://www.evolveyou.app/about-us); Playbook: [home](https://www.playbookapp.io/), [about](https://www.playbookapp.io/about); Tonal: [home](https://tonal.com/), [membership](https://tonal.com/pages/membership), [press](https://tonal.com/pages/press)
- B-list: [stndrd.app](https://stndrd.app), [thebodycoach.com](https://www.thebodycoach.com), [lesmills.com/ondemand](https://www.lesmills.com/ondemand/), [gymondo.com](https://www2.gymondo.com/en/), [cgxapp.com](https://cgxapp.com), [strongerbytheday.app](https://strongerbytheday.app/), [movewithus.com](https://movewithus.com), [fitnessonline.app](https://fitnessonline.app)

Press and third parties
- Athletech News: [Ladder × Hilary Duff](https://athletechnews.com/ladder-taps-hilary-duff-as-face-of-new-strength-training-campaign/), [Ladder HSA/FSA](https://athletechnews.com/ladder-hsa-fsa-eligibility-through-flex/), [Future and Caliber, 26 Feb 2026](https://athletechnews.com/age-of-ai-human-personal-trainers-might-become-a-luxury-future-caliber/), [Future drops AI](https://athletechnews.com/future-pulls-the-plug-on-ai-personal-training-commits-to-human-coaches/), [Peloton CEO on strength](https://athletechnews.com/peloton-ceo-strength-training-wellness-will-be-key-to-brands-growth/), [BODi Insanity: Unhinged and Q3](https://athletechnews.com/bodi-takes-insanity-into-the-hyrox-era/), [BODi post-MLM (teaser)](https://athletechnews.com/bodi-beachbody-stakes-post-mlm-future-on-retail-microdose-workouts-for-glp-1-users/), [Tonal Rent](https://athletechnews.com/tonal-launches-rental-program-first-major-move-under-new-ceo/), [Centr The Foundation](https://athletechnews.com/centr-foundation-womens-strength-training-program/), [Nike Studios closure](https://athletechnews.com/nike-fitness-studios-closing/)
- [9to5Mac on Gym Strength, 3 Nov 2026](https://9to5mac.com/2026/11/03/apple-announces-fitness-gym-strength-program-with-personalized-workout-plans/); [9to5Google on Strength+ for Android, 20 Aug 2026](https://9to5google.com/2026/08/20/peloton-strength-plus-android-app-release/); [The Nightly on Sweat ownership, 13 Mar 2026](https://thenightly.com.au/business/kayla-itsines-becomes-sole-owner-of-globally-renowned-fitness-app-sweat-after-previously-selling-it-c-21931161)
- BarBend: [weightlifting apps, upd. 24 Jun 2026](https://barbend.com/best-weightlifting-apps/), [Caliber review](https://barbend.com/caliber-fitness-app-review/)
- [Peloton Q1 FY27 results](https://finviz.com/news/416715/peloton-announces-q1-fy2027-financial-results); [TechCrunch on Ladder nutrition](https://techcrunch.com/2025/10/27/workout-app-ladder-launches-nutrition-tracking-experience/); [Sensor Tower Q4 2025](https://sensortower.com/blog/2025-q4-ios-top-5-health-and-fitness-revenue-us-600af518241bc16eb8dce802); [Colossus podcast](https://colossus.com/episode/building-the-worlds-best-fitness-app/)

Not reachable or not found (gaps): Sweat help centre (HTTP 403), Playbook help centre (HTTP 403), Centr join page (renders no text), Peloton Strength+ product page (HTTP 404), Caliber pricing page (HTTP 404), Nike help article on NTC (navigation only), Athletech's BODi earnings analysis (paywalled). Current subscriber counts for Sweat, Centr, Alive, EvolveYou, STNDRD, Caliber coaching, Apple Fitness+ and Nike Training Club were not found.
