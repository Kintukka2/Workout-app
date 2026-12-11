# 24 · Feature matrix and logging experience: 30 leading gym workout apps (as of 11 Dec 2026)

Datasets, all under `"/home/user/Workout-app/research_data/Gym workout apps store research/features/"`: `feature_matrix.csv` (30 apps × 74 features = 2,220 cells: app, feature, value, source, detail, evidence quote), `feature_matrix_wide.csv`, `feature_summary.csv`, `feature_sources.csv` (228 sources), `paywall_map.csv` (96 rows), `feature_velocity.csv` (100 dated releases). Coding files and scripts: `DATA/scripts/features_coding/`, `DATA/scripts/features_0*.py`.

Labels: **[S]** store listing (App Store page JSON or Google Play master file, 11 Dec 2026) · **[V]** vendor site, help centre or changelog · **[X]** competitor-stated (another vendor's comparison page) · **[R]** review-mining dataset from this project · **[I]** own count or inference.

## Key findings

1. **1,247 of 2,220 cells carry a value and a source; 973 are "unknown"** (789 yes, 201 partial, 125 no, 132 descriptive) [I]. "Unknown" means no statement was found, so every count below is a floor. Coverage is deep for Hevy (4 unknown), JEFIT (10), Strong (14), Gravl (14), Lyfta (15) and thin for Future (57), Freeletics (53), Peloton Strength+ (50).
2. **Tracker table stakes** (confirmed in at least 12 of 16 trackers): routine builder, per-exercise charts, custom exercises, PR tracking, 1RM estimate, supersets, Apple Health, Live Activities, cloud sync, previous values while logging, warm-up sets, automatic rest timer, body measurements [I].
3. **AI planners all generate plans and auto-progress load (9 of 9); none of the nine is confirmed to export CSV or to sell a verified lifetime plan**, and Gravl alone has an open API [I].
4. **Nobody advertises tempo logging (0 of 30) or a WHOOP link (0)**; Garmin set logging exists only in Gravl; Fitbit only in Fitbod; no app in the set advertises wrist-based automatic exercise or rep detection [I].
5. **Per-side (unilateral) logging is confirmed in two apps** (MacroFactor Workouts, Liftosaur), while "equipment variants / unilateral" is the third most frequent request in 21,355 tracker reviews [R].
6. **Logging converges on two models**: spreadsheet rows with a Previous column and a checkmark (Strong, Hevy, MacroFactor Workouts, Lyfta, RepCount, Boostcamp), and prescription-confirm where one tap accepts a planned set (StrongLifts, Gravl, Planfit, Liftosaur). Tap counts are vendor claims; no independent timing exists.
7. **Charts are the most common paywall**: fully or partly gated in 10 of 16 trackers. Ten of 30 apps have no usable free tier [I].
8. **Automatic progression is paid almost everywhere** (Hevy, JEFIT, Boostcamp, Alpha Progression, Symmetry); Liftosaur gives scripted progression away and StrengthLog gives linear progression away.
9. **2026 was the year trackers added planners**: Hevy Trainer, Boostcamp AI programs and Auto Progression, JEFIT periodization, Liftoff's generator, MacroFactor Workouts' launch.
10. **Watch support moved late in 2026**: Liftoff (Oct) and Boostcamp (Dec) shipped Apple Watch apps, Strong shipped Wear OS (Dec). Wear OS is confirmed in 7 of 30 apps.
11. **Assistant connectors replaced in-app chat among trackers**: Hevy, JEFIT, StrengthLog, Liftosaur and Caliber shipped ChatGPT / Claude / MCP links in Jul–Dec 2026; in-app AI chat exists in 4 apps (Symmetry, Zing, GymStreak, Dr. Muscle).
12. **The leaders' most requested items** [R]: Strong: lower price, program library, watch, custom exercises, rest timer; Hevy: lower price, social, unilateral or equipment variants, charts; JEFIT: lower price, watch, unilateral or equipment variants.
13. **Open space** [I]: fast set rows plus free, editable progression, per-side and tempo fields, Garmin or Wear OS logging, full export and import, on one free tier.

## Method and limits

Sources: App Store listing JSON for all 29 iOS apps (description, platform shelves, in-app purchases, latest 25 versions); Google Play master file (26 Android apps); cached vendor pages; 67 WebFetch calls (11 refused or not found) to help centres, pricing pages, changelogs and `llms.txt` files; 3 web searches. Hevy's site refused WebFetch, so 34 feature pages were fetched once with plain curl. Fitbod's site and help centre returned 403; `help.caliberstrong.com` did not resolve; `help.hevyapp.com` sits behind a bot check. Negative cells need an explicit statement (vendor, store shelf or competitor table). iPad and Mac cells follow the App Store platform flags. FitNotes is the Android app by James Gay; two unaffiliated iOS apps use the name.

## 1. Which features are universal, which differentiate, which are absent?

### Takeaway
A logging core of about 13 features is universal among trackers. Differentiation sits in platforms (Wear OS, web), programming depth, openness (API, export, import) and social. Sensor-, voice- and wearable-based capture is almost empty.

### Cited Findings

Condensed matrix (`y` yes, `p` partial, `n` no, `?` unknown). Column order — **Trackers (16):** Strong, Hevy, JEFIT, Liftoff, Lyfta, RepCount, Setgraph, Boostcamp, StrongLifts, FitNotes, Symmetry, Alpha Progression, StrengthLog, MacroFactor Workouts, Liftosaur, Gym WP · **AI planners (9):** Fitbod, FitnessAI, SmartGym, Zing, GymStreak, Gravl, Planfit, Dr. Muscle, JuggernautAI · **Programs / coaching (5):** Freeletics, Ladder, Caliber, Future, Peloton Strength+. Last column = confirmed "yes" of 30. Source for every cell: `feature_matrix.csv`.

| Feature | Trackers | AI planners | Coaching | Yes |
|---|---|---|---|---|
| Web app | `nyy?y??pnn?n??y?` | `??n?n??y?` | `?n???` | 5 |
| iPad | `nynyypyyynnnyyyn` | `nnynnnyyy` | `yynnn` | 15 |
| Apple Watch | `yyyyynyyynnnynyy` | `yyyyyyynn` | `yynyy` | 22 |
| Wear OS | `yyy?yn?n????y?n?` | `p?n?yy???` | `?n???` | 7 |
| Widgets | `yyyyyn??y?y????y` | `????yy???` | `?????` | 10 |
| Live Activities | `yyyyyyyypnyy?yy?` | `?yy?yyp?y` | `????y` | 18 |
| Offline use | `yyp?yy?y?yyyy?y?` | `??y??p???` | `?py??` | 12 |
| Account required | `yy??yn?y?n?n?yn?` | `?????????` | `?y?yy` | 8 |
| Previous values | `yyy?yyyyyypypyy?` | `yy??yyyyy` | `?p??p` | 19 |
| RPE / RIR | `yyp?yn?y??yyyyy?` | `?????p?yy` | `?????` | 11 |
| Tempo | `????????????????` | `?????????` | `?????` | 0 |
| Supersets | `yyy?yyyy?yyyyyy?` | `????y?y??` | `??y??` | 16 |
| Drop sets | `yyy?yyyy???yyyy?` | `????y????` | `?????` | 12 |
| Warm-up sets | `yyypyyyyy??yyyy?` | `??p?yy??y` | `?????` | 15 |
| Automatic rest timer | `yyypyyyyyyyppyyp` | `?pp?yyypy` | `?p??p` | 16 |
| Plate calculator | `yynpypyyyy?yyyy?` | `p????yp??` | `??y??` | 13 |
| 1RM estimate | `yyyyyyyyyyyyy?y?` | `?????yp?p` | `??y??` | 16 |
| Unilateral / assisted | `ppp?pp??p?pp?yy?` | `?????p?p?` | `????p` | 2 |
| Voice / camera logging | `?p??????????????` | `??yppp???` | `?????` | 1 |
| Custom exercises | `yyyyyy?yyyyyyyyy` | `??y?yy?y?` | `??y??` | 20 |
| Video / animation | `yyy?yppyy?yyyy?p` | `yyyyyyy??` | `?yyyy` | 21 |
| Folders | `yy????y?????????` | `?????????` | `?????` | 3 |
| Periodised programs | `??y????yp??yyyy?` | `p?p??ppyy` | `?p???` | 8 |
| Auto-progression | `nyypp??yy?yyyyyp` | `yyyyyyyyy` | `pp??p` | 18 |
| Plan generation | `nyyyp?yy??yypypy` | `yyyyyyyyy` | `ynpny` | 20 |
| Deload handling | `?yy????yy??y?yy?` | `?????y?y?` | `?????` | 9 |
| PR tracking | `yyyyyyyyyyyyyyy?` | `??y?yy??y` | `?yy??` | 21 |
| Volume per muscle | `?yy?y?yy??yyyyy?` | `??p?p????` | `??p??` | 10 |
| Muscle heat map | `yyyyp?yy??y?y??y` | `p?yp?yy??` | `?????` | 12 |
| Strength score | `?ypyy??y??ypyp??` | `p??ypy???` | `??y??` | 9 |
| Yearly recap | `?yy?y??y??ypy??y` | `??y??p?p?` | `?????` | 8 |
| Feed | `nyyy???y??y?y???` | `????nyy??` | `ppp??` | 8 |
| Leaderboards | `nyyyy???????????` | `????ny??p` | `?????` | 5 |
| Coach mode | `nyy?y??p??????p?` | `??y??????` | `?ppp?` | 4 |
| Apple Health | `yyyyyyyyynpyyyy?` | `yyyyyyyy?` | `yyy??` | 24 |
| Health Connect | `yyy?yy?y???yyyy?` | `???yyyy??` | `??y??` | 15 |
| Strava | `nyyyy???????ynn?` | `y?y??y???` | `?yy??` | 10 |
| Garmin | `?p??p????????nn?` | `?????y???` | `?????` | 1 |
| Public API / MCP | `?yy?????????p?y?` | `n??p?y???` | `??p??` | 4 |
| CSV export | `yyy?pyyn?y?y?yy?` | `?????????` | `??p??` | 9 |
| Import from other apps | `pynyy?????y??py?` | `??p??p???` | `?????` | 5 |
| AI chat coach | `npp????p?nynpnp?` | `nnpyyp?yn` | `pnpn?` | 4 |
| AI form feedback | `??????????p?????` | `?npy?yp??` | `?pp??` | 2 |
| Lifetime option | `yynnynynnpnnnnyn` | `nnnnpnnnn` | `nnnnn` | 5 |

- **Universal among trackers** (yes of 16): routine builder 16, charts 16, custom exercises 15, PRs 15, 1RM 14, supersets 13, Apple Health 13, Live Activities 12, cloud sync 12, previous values 12, warm-up sets 12, automatic rest timer 12 (plus 4 partial), body measurements 12; then Apple Watch, drop sets, plate calculator and calendar or streaks at 11 [I] — `feature_summary.csv`.
- **Apple Watch: 22 of 30.** No watch app: RepCount ("currently has no Apple Watch or Wear OS app" — [RepCount](https://www.repcountapp.com/llms.txt)), Symmetry, Alpha Progression, MacroFactor Workouts, Dr. Muscle, JuggernautAI, Caliber (no watch platform on their listings [S]) and FitNotes ("only available for Android" — [FitNotes](http://www.fitnotesapp.com/faq/)).
- **Wear OS (7):** Strong (Play notes "What's new in Strong 6.3: Wear OS App", 4 Dec 2026 — [Play](https://play.google.com/store/apps/details?id=io.strongapp.strong&hl=en_US&gl=US)), Hevy, JEFIT, Lyfta, StrengthLog, GymStreak, Gravl. **Garmin:** Gravl only, "log workouts from your watch with real-time sync" (v1.48, 11 Jul 2026 — [App Store](https://apps.apple.com/us/app/id6450921637)); Hevy takes heart rate over Bluetooth from Garmin, WHOOP, Polar and Fitbit devices ([Hevy](https://www.hevyapp.com/features/hevy-heart-rate/)).
- **Web app (5):** Hevy, JEFIT, Lyfta, Liftosaur, Dr. Muscle; Boostcamp offers a desktop program creator only ([Boostcamp](https://www.boostcamp.app/llms.txt)). Native Mac: SmartGym only [S].
- **Open data:** REST API or MCP in Hevy (Pro), JEFIT ("Open Training API", Elite — [JEFIT](https://www.jefit.com/llms.txt)), Liftosaur (Premium — [Liftosaur](https://www.liftosaur.com/llms.txt)), Gravl (OAuth API and hosted MCP — [Gravl](https://www.gravl.ai/llms.txt)); MCP only in StrengthLog (Premium) and Caliber.
- **Import (5):** Hevy and Lyfta take Strong CSV; Liftoff takes Strong and Hevy ([Liftoff](https://liftoffrank.com/)); Symmetry takes Hevy, Strong, Liftoff (v7.7.1 — [App Store](https://apps.apple.com/us/app/id6474446718)); Liftosaur takes Hevy CSV.
- **Unilateral:** "Track weights and reps on your right and left sides" ([MacroFactor](https://macrofactor.com/workouts/)); "reps per side" ([Liftosaur](https://www.liftosaur.com/llms.txt)). Eleven apps go no further than assisted or bodyweight exercise types.
- **Voice or camera:** SmartGym alone logs by voice, through Siri AI ("logging the next set", v8.0 — [App Store](https://apps.apple.com/us/app/id922744883)). Gravl turns a photo, PDF or social post into a workout ([Gravl](https://www.gravl.ai/)). AI form feedback is claimed by Zing and Gravl; note 08 found no independent test.
- **Social:** feed in 8 apps, leaderboards in 5 (Hevy, JEFIT, Liftoff, Lyfta, Gravl), coach platform in 4 (Hevy Coach, JEFIT Coach Mode [X], Lyfta Coach, SmartGym trainer mode). GymStreak says of itself "No feed or friends" ([GymStreak](https://www.gymstreak.com/)).
- **Library sizes** [V/S]: Lyfta 5,000+, JEFIT 1,400+, Fitbod 1,000+, MacroFactor Workouts 900+, Caliber 800+, Alpha Progression 795, SmartGym 730+, StrengthLog 600+, Hevy 400+, StrongLifts 100+. **Program libraries:** Boostcamp 11,000–14,000, JEFIT 400+ (Elite), StrengthLog 200+, Caliber 120+, Liftosaur about 60, Hevy 26 splits; Strong none [X].

### Inferences
- Counts understate reality where vendors do not document basics. Sensor capture, per-side logging, tempo and third-party watches are documented by so few vendors that the gaps look real.
- The planner feature set (generation, progression, recovery) is now common in trackers: 9 of 16 generate plans.

### Gaps
- Fitbod, Zing, FitnessAI, Planfit, Dr. Muscle, JuggernautAI, Gym WP and the coaching apps publish little about logging; 40–57 cells each are unknown.
- Android status of Future: not found. Peloton Strength+ reached Android on 20 Aug 2026 ([9to5Google](https://9to5google.com/2026/08/20/peloton-strength-plus-android-app-release/)).

## 2. How do the logging flows differ?

### Takeaway
The leaders log a set the same way: prefilled row, edit, tick, timer starts. Differences are in where the previous workout appears, how timers and supersets are configured, and which helpers are paid.

### Cited Findings
- **Row model.** Hevy: columns SET / PREVIOUS / weight / reps / optional RPE; "tap on a previous value to instantly add it"; the setting chooses last performance overall or within the current routine ([Hevy](https://www.hevyapp.com/features/track-exercises/)). MacroFactor Workouts: set number, previous performance, weight, reps, checkmark; the app advances to the next exercise automatically ([MacroFactor help](https://help.macrofactorapp.com/en/articles/310-how-to-log-a-workout)). Strong: enter weight and reps, tap the checkbox ([Strong help](https://help.strongapp.io/article/229-my-first-workout)).
- **Tap counts are claims.** Hevy states "2 tap set logging" for itself and "2-3 tap" for Strong, because Strong's RPE sits under reps [X] ([Hevy vs Strong, 13 Nov 2026](https://www.hevyapp.com/compare/strong/)). StrongLifts: "Log sets with just one tap", tap again to lower reps ([StrongLifts](https://stronglifts.com/app/)). Gravl: "Every set comes prefilled with reps and weight. Tap when it's done and the rest timer starts" ([Gravl](https://www.gravl.ai/)). Alpha Progression: "Weight, reps and RIR in two taps" ([App Store](https://apps.apple.com/us/app/id1462277793)). A forum user's "8 taps to log a single set" is the counter-case ([HN, 5 Feb 2026](https://news.ycombinator.com/item?id=46897058), note 06).
- **Other entry models.** FitNotes: one exercise per screen, +/- buttons, Save per set, fields "automatically populated with the values of the first set from the last workout" ([FitNotes](http://www.fitnotesapp.com/workout_tracking/)). JEFIT: side-scrolling, one exercise at a time, no empty workouts [X] ([Hevy vs Jefit](https://www.hevyapp.com/compare/jefit/)); an interval timer can auto-log sets (v17.2.6 — [App Store](https://apps.apple.com/us/app/id449810000)). Setgraph: "Swipe to replicate previous sets" ([App Store](https://apps.apple.com/us/app/id1209781676)). SmartGym added a one-set-at-a-time screen with a +/- keyboard (v7.11, Jul 2026).
- **Rest timers.** Strong: default 2:00, "triggers immediately after a set is completed", per exercise, separate warm-up and working durations ([Strong help](https://help.strongapp.io/article/231-rest-timer)). Hevy: 5 seconds to 5 minutes per exercise, ±15 s, not started before a drop set ([Hevy](https://www.hevyapp.com/features/workout-rest-timer/), [set types](https://www.hevyapp.com/features/workout-set-types/)); one duration per exercise, not per set [X]. StrongLifts lengthens rest after failed reps. RepCount made auto-start an option only in v10.5.0 (18 Jul 2026 — [App Store](https://apps.apple.com/us/app/id594982044)). JuggernautAI splits timers for main lifts and accessories (v3.0.3).
- **Lock screen.** Live Activities are confirmed in 18 apps. Sets can be completed from the Lock Screen in Lyfta (31 Oct 2026 — [Lyfta](https://www.lyfta.app/whats-new)), FitnessAI (v25.0), Peloton Strength+ (v1.10.0) and, through the timer notification, StrongLifts. Strong added a rest-timer Live Activity on 12 Aug 2026 (v6.5.0 — [App Store](https://apps.apple.com/us/app/id464254577)).
- **Supersets.** Strong builds them differently on iPhone (multi-select, Superset) and Android (… menu) and its Next button jumps to the paired exercise ([Strong help](https://help.strongapp.io/article/98-supersets-and-circuits)). Hevy uses "+ Add To Superset" and optional smart scrolling ([Hevy](https://www.hevyapp.com/features/what-are-supersets/)); on Apple Watch, Hevy needs them created on the phone, Strong does not [X]. JEFIT skips the timer between paired exercises (v17.3.5). Supersets are paid in RepCount and Caliber. Late arrivals: Setgraph (Jun 2026), Symmetry (Aug 2026).
- **Plate maths.** Strong: PRO, opened from the weight keyboard, not on Apple Watch ([Strong help](https://help.strongapp.io/article/169-plate-calculator)). Hevy: free, own plates and bar ([Hevy](https://www.hevyapp.com/features/weight-plate-calculator/)). StrongLifts: any bar or plates, also on the watch. Boostcamp: "10 free uses" ([Boostcamp](https://www.boostcamp.app/pro)). Gravl and Liftosaur round prescriptions to the plates of each gym. JEFIT: none [X].
- **Watch scope.** Standalone logging is stated by Strong, Hevy, StrongLifts, SmartGym, Gravl and Boostcamp; StrengthLog's watch workout must be saved on the phone ([StrengthLog](https://www.strengthlog.com/app/)); JEFIT's free tier allows 3 lifetime watch workouts ([JEFIT](https://www.jefit.com/elite)).

### Inferences
- "Prefill, tick, auto-timer" is parity. Remaining friction is per-set rest times, superset setup, per-side entry and helpers that must first be switched on in settings (Hevy's plate calculator and RPE column).

### Gaps
- No independent tap or time measurement was found (note 07). Screen-level flows for Fitbod, Liftoff, Symmetry and Lyfta are undocumented.

## 3. What sits behind the paywall?

### Takeaway
Free tiers give logging away and charge for insight, automation and convenience. Caps on routines and custom exercises remain the classic nudge.

### Cited Findings
- **No usable free tier (10 of 30)** [S/V]: StrongLifts, MacroFactor Workouts, Fitbod, FitnessAI, Dr. Muscle, JuggernautAI, Ladder, Future, Peloton Strength+ and GymStreak ("it is not a free workout logger" — [GymStreak](https://www.gymstreak.com/)). FitNotes is entirely free.
- **Charts gated in 10 of 16 trackers**: paid in Strong ([PRO](https://help.strongapp.io/article/132-strong-pro)), RepCount ([pricing](https://www.repcountapp.com/pricing)), Alpha Progression ([site](https://alphaprogression.com/en)), Boostcamp, Liftosaur; time-capped in Hevy (3 months) and JEFIT (14 days — [Elite](https://www.jefit.com/elite)); depth-capped in Lyfta, StrengthLog, Liftoff.
- **Caps** (`paywall_map.csv`): routines Strong 3, Hevy 4, JEFIT 2 plans, StrengthLog 5, SmartGym 2; custom exercises Hevy 7 ([Hevy](https://www.hevyapp.com/hevy-pricing-comparison/)), JEFIT 7. Unlimited free routines: Lyfta, RepCount, Boostcamp, Alpha Progression, Liftosaur, FitNotes, Caliber.
- **Automation is paid:** Hevy Trainer, JEFIT Adaptive Plan, Boostcamp Auto Progression, Alpha Progression recommendations, Symmetry suggestions. Free exceptions: Liftosaur's scripted progression and StrengthLog's linear progression ([StrengthLog](https://apps.apple.com/us/app/id1434229662)).
- **Tools:** plate calculator paid in Strong, Alpha Progression, Liftosaur, capped in Boostcamp, free in Hevy, StrengthLog, FitNotes; supersets and drop sets paid in RepCount; RIR paid in Alpha Progression and StrengthLog; Apple Watch app paid in Liftosaur, Gravl, Planfit.
- **Data:** API needs Hevy Pro, JEFIT Elite or Liftosaur Premium; CSV export is paid in RepCount and free in Alpha Progression, Liftosaur, FitNotes and JEFIT [V].
- **Lifetime plans (5):** Strong $99.99, Hevy $74.99, Liftosaur $99.99, Setgraph $199.99 [S], Lyfta $149 [X]. Details per app: `paywall_map.csv`.

### Inferences
- A free tier with full-history charts, plate maths and CSV export would undercut six of the ten most-used trackers.

### Gaps
- Free limits of Setgraph, Symmetry, Gym WP, Zing and Liftoff are not itemised by their vendors.

## 4. Feature velocity, 2025–2026

### Takeaway
Leaders ship weekly and spent 2026 on planners, watches, lock-screen logging, assistant connectors and social layers; several apps were still adding basics.

### Cited Findings
- **Cadence** [S]: the latest 25 versions span 86 days for Planfit, 116 for JEFIT, 141 for Hevy, 206 for Fitbod (notes say only "Bug fixes and improvements"), 510 for Strong. FitNotes was last updated on 24 Oct 2025.
- **Planners inside trackers:** Hevy Trainer (2026; "uses no AI" — [Hevy, Oct 2026](https://www.hevyapp.com/community-updates/october-26/)); Boostcamp "Create programs with AI" (14 Mar 2026) and Auto Progression (2 Oct 2026 — [App Store](https://apps.apple.com/us/app/id1529354455)); JEFIT periodization (Aug–Sep 2026); Liftoff plan generator (8 Dec 2026); MacroFactor Workouts launched in Jan 2026.
- **Watches:** Liftoff Apple Watch (11 Oct 2026), Boostcamp Apple Watch (2 Dec 2026; its site FAQ still says there is none), Strong Wear OS (4 Dec 2026), rebuilt watch apps in StrongLifts (Oct), Gravl (Sep), Hevy (Dec).
- **Assistant connectors:** Caliber MCP (23 Jul 2026 — [App Store](https://apps.apple.com/us/app/id1482405410)); Hevy to ChatGPT and Claude (Oct–Nov 2026); StrengthLog MCP (27 Oct 2026), with write access to the calendar from 28 Nov 2026; JEFIT Claude (26 Nov) and ChatGPT (3 Dec).
- **Social:** Boostcamp feed (25 Jul 2026), Hevy Gym Profiles (28 Oct), StrengthLog friends (27 Oct), Liftosaur friends who can edit your program (16 Nov), Gravl friend groups (8 Nov).
- **Basics arriving late:** Strong Live Activity (Aug 2026) and widgets (May 2026); RepCount auto rest timer (Jul 2026); Symmetry supersets (Aug) and RPE (Oct); Setgraph multisets (Jun); Liftosaur timed exercises (Jul); FitnessAI time-based exercises (Nov).
- **Recaps:** year-in-review releases from JEFIT, Symmetry, SmartGym, Gym WP, Boostcamp, Lyfta, Hevy. Novelties: Gravl "Workout Focus" blocks distracting apps (26 Sep 2026); SmartGym natural-language workouts on the watch (16 Sep 2026). Full list: `feature_velocity.csv`.

### Inferences
- Strong shipped Live Activities four weeks after the July 2026 forum complaint recorded in note 06, then Wear OS, so "Strong is stagnant" is weaker than it was.
- Hevy's stated roadmap, "a big wearables upgrade, better sharing, Annual PRs and Strength Level improvements" ([Hevy, Oct 2026](https://www.hevyapp.com/community-updates/october-26/)), points at the same gaps this matrix shows.

### Gaps
- App Store pages expose only 25 versions, so early-2025 history is missing for fast shippers; Fitbod, Lyfta, Freeletics, Future and Planfit publish generic notes.

## 5. What do users ask for that the leaders lack?

### Takeaway
Reviews ask first for a lower price and more programs, then for equipment or per-side variants, a watch app, better timers and organisation. Forums add progression on self-built routines, non-Apple watches and data control.

### Cited Findings
- **Trackers, 21,355 reviews, both stores** [R] (`DATA/reviews/trackers/feature_requests_trackers.csv`), requests per 1,000 reviews: cheaper or more free features 24.3; program or template library 14.4; equipment variants or unilateral 10.9; social sharing 10.2; custom or more exercises 9.6; rest timer 9.3; watch app 9.1; videos 9.1; charts 8.5; folders, search, organisation 8.1; cardio 6.5; reorder or edit workouts 5.2; notes 4.7. Lifetime purchase requests (3.0) average 2.92 stars.
- **Per leader** [R]: Strong (1,808 reviews): programs 35.4, watch 33.7, custom exercises 31.5, rest timer 27.7, social 23.8, unilateral 22.7, folders 22.1. Hevy (1,697): cheaper 19.4, social 17.7, unilateral 14.7, charts 12.4, watch 11.2. JEFIT (1,705): cheaper 21.1, watch 16.4, unilateral 15.2. Boostcamp (1,378): programs 54.4, cheaper 39.2, reorder or edit 12.3.
- **AI planners, 18,985 reviews** [R] (`DATA/reviews/ai_coaching/`): pricing or paywall appears in 26.9% of reviews and 61.3% of 1–2-star reviews; trial or billing disputes in 19.5% of 1–2-star reviews; swap or customisation in 8.9%; repetitive exercises in 1.7% (average 2.96 stars).
- **Forums (note 06):** Liftosaur's board is led by a Wear OS app (125 votes), then timed exercises (97, shipped 2026), supersets (59, shipped), API access (51, shipped), Strava (32), Garmin (29) ([GitHub](https://github.com/astashov/liftosaur/discussions?discussions_q=sort%3Atop)). With Hevy "you have to work out your own progression"; Garmin and Amazfit owners enter workouts twice; lock-in and export are recurring complaints.
- **Matrix cross-check** [I]: per-side logging 2 of 30; folders 3; Garmin 1; Wear OS 7; import 5; CSV export 9; tempo 0. Strong has no program library [X]; Hevy has no challenges and no progression on self-built routines.

### Inferences
- The most requested missing items are cheap to build (per-side fields, grip or equipment variants, folders, per-set rest, routine reordering) yet thinly covered. Wear OS or Garmin logging and free progression are the costly ones with clear demand.

### Gaps
- Review mining is keyword-based and covers trackers and AI planners only. Reddit could not be read (note 06).
