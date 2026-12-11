# 15 — What users say in store reviews of AI / algorithmic workout planners and human-coaching apps (collected 11 December 2026)

Data: `DATA/reviews/ai_coaching/` (file list: [dict]); scripts: `DATA/scripts/reviews_ai_coaching_*`. Full per-app dossiers and 352 script-verified quotes: [dossiers], [quotes].

## Key findings

- **Corpus.** 23,574 written reviews of 19 apps: 10,607 App Store (8,481 US, 1,152 GB, 974 AU) and 12,967 Google Play; 20,679 come from the newest-first feeds and carry every trend figure. SmartGym is Apple-only. Written-review averages mostly sit far below store averages (Fitbod on Play: 2.97 against 4.45) because star-only ratings are not in the feeds; compare apps with each other. — [stats]
- **Users praise delegation, not "AI".** In AI-planner reviews, "takes the thinking out" phrases (183 reviews) average 4.69★ and "like a personal trainer" (122) 4.88★. Reviews naming AI (1,123) average 3.37★, the same as other reviews of 15+ words (3.39). In 2026 AI mentions average 2.85★ and 22 % carry a distrust phrase (2021: 4.31★, 8 %). — [signals], [cuts]
- **Money, not workout quality, fills 1-2★ reviews of AI planners** (5,069): price, paywall or billing 68 %; bugs, login or lost data 29 %; support 15 %; workout-quality phrases 7 % (conservative patterns). — [cuts]
- **Where generated workouts fail** (reading): stated equipment, exclusions and injuries ignored; difficulty swings; repetition; over-aggressive weights; no override. BodBot (injury filters) and Gravl (equipment profiles) are praised for the opposite. — [dossiers]
- **Fitbod is the reference point and main donor**: named in 99 reviews of other apps; 38 reviewers came from it, 8 go back; 25 state a move to Gravl. Its Play reviews average 2.97 over 12 months; June 2026, after the free tier ended, brought 67 averaging 2.31. — [comp], [flows], [monthly]
- **People leave for plain trackers and free tools**: Hevy is named in 24 reviews (mean 2.42★; 8 leaving for it, 1 arriving), ChatGPT-type assistants in 54 (2.46★), YouTube in 93 (2.69★). — [comp]
- **Human coaching sells accountability to a person**: coach-value phrases sit in 20 % of 4-5★ coaching reviews and 5 % of 1-2★. Trainwell holds 4.86 on iOS over 12 months, Caliber 4.28 / 4.11, Future 3.92 on iOS but 2.69 on Play. Price rises, coach turnover, automated messages and weak Android apps disappoint. — [signals], [stats]
- **Last-12-month text averages**: best planners SmartGym 4.14 and Gravl 4.01 / 4.04; weakest GymStreak 1.63 (Play), FitnessAI 2.69 (iOS), Freeletics 2.96 and Fitbod 2.97 (Play); Aaptiv 2.55 / 2.10. — [stats]
- **Incidents that moved ratings**: free tiers narrowed (Fitbod, Caliber, Pro Gym Workout), ads read as free before a hard paywall (GymStreak, Arise), price rises (Future 2023), data loss (SmartGym 8.1.2), content removal (Aaptiv 2019), web billing that store cancellation does not stop (MyFitCoach, FitnessAI, Zing, Freeletics). — [dossiers], [versions]
- **New AI chat features and AI support bots drew complaints in 2026** at Fitbod, SmartGym, Pro Gym Workout, GymStreak and MyFitCoach. — [quotes]
- **Watches.** 5.8 % of App Store reviews mention a watch (616; 329 with a problem phrase, 147 with praise); SmartGym alone 23.7 %. On Play 0.6 % do, plus 44 iOS-parity complaints (Fitbod 20, Zing 11, Future 7). — [cuts]
- **Android reviewers write less (median 13 words against 33)** and Play's 12-month mean is at least 0.15 lower than iOS for 8 of 14 apps with 10+ reviews on both. — [cuts]
- **Prompted reviews are visible.** Muscle Monster reviewers say they reviewed to unlock a trial; Arise asks for a rating before first use and shows 125 ratings per 1,000 installs (other apps 2–25); GymStreak took 36 iOS reviews on 3 June 2022. Coaching apps show none. — [inorganic], [quotes]

## 1. Per app: praise, complaints, requests, incidents, trend, developer responsiveness

### Takeaway

Praise is about not having to plan and, in coaching apps, a person who notices. Complaints are about money first, reliability second and ignored inputs third. Only SmartGym, Gravl, Caliber and Trainwell (iOS) pair recent averages above 4 with organic-looking feeds.

### Cited Findings

- **Method.** App Store reviews RSS: US newest pages 1–10 and most-helpful pages 1–4; GB and AU newest pages 1–4 for Fitbod, FitnessAI, SmartGym, Zing AI, Freeletics and Aaptiv. Google Play: up to 900 newest and 300 most helpful, country us, lang en; this feed returns English reviews worldwide (₹, £ and € prices appear). Four empty JSON pages were refetched, two from the feed's XML rendering. No reviewer names are stored. Themes are keyword tags. Per app I read a stratified sample of at most 60 reviews (400 characters each) plus flagged months and versions: lists below are readings, not counts. — [dict], [scripts]
- **Identifiers.** Play IDs for Future, Trainwell and Aaptiv are missing from the project datasets and were resolved on the day; FitnessAI's Play listing is published by "appexgroup" with the iOS description; iOS titles of Arise and Pro Gym Workout differ. — [apps]
- **Coverage and ratings.** "12-m" = mean of written reviews of the last 12 months in the newest-first feed (n); * = feed does not reach back 12 months, whole-feed mean shown; "all" = the feed returned every review available. All-time figures are store-reported. — [stats], [universe], [gp-master]

| App | Reviews iOS US / Play | iOS US newest feed since | iOS 12-m vs all-time | Play 12-m vs all-time | Play replies %: all / 1-2★ (median days) |
|---|---|---|---|---|---|
| Fitbod | 690 / 1,043 | Aug 2026 | 3.73* (500) vs 4.81 | 2.97 (742) vs 4.45 | 92 / 83 (4.1) |
| FitnessAI | 656 / 96 all | Aug 2023 | 2.69 (81) vs 4.70 | 3.56 (27) vs 4.49 | 34 / 38 (10.1) |
| SmartGym | 640 / not on Play | Jan 2025 | 4.14 (335) vs 4.70 | – | – |
| Zing AI | 663 / 982 | Jul 2025 | 4.04 (150) vs 4.77 | 3.69 (70) vs 4.70 | 68 / 84 (2.0) |
| Freeletics | 561 / 1,124 | Dec 2019 | 3.52 (33) vs 4.64 | 2.96 (226) vs 4.13 | 6 / 6 (0.7) |
| GymStreak | 584 / 511 all | Mar 2022 | 2.95 (21) vs 4.70 | 1.63 (131) vs 4.29 | 0 / 0 (1.5) |
| Gravl | 219 all / 796 all | Sep 2023 | 4.01 (148) vs 4.90 | 4.04 (526) vs 4.87 | 12 / 41 (0.9) |
| Planfit | 149 all / 387 all | Jul 2020 | 3.31 (39) vs 4.76 | 3.36 (44) vs 4.71 | 96 / 97 (2.4) |
| BodBot | 434 all / 1,123 | Aug 2012 | 4.18 (11) vs 4.76 | 4.28* (900) vs 4.53 | 9 / 13 (2.8) |
| MyFitCoach | 222 all / 635 all | Apr 2022 | 3.22 (106) vs 4.62 | 3.33 (175) vs 4.57 | 97 / 97 (4.5) |
| Dr. Muscle | 94 all / 186 all | Jun 2017 | none in 12 m vs 4.49 | 2.50 (12) vs 4.25 | 59 / 88 (0.8) |
| JuggernautAI | 288 all / 488 all | Dec 2020 | 3.48 (21) vs 4.85 | 3.12 (26) vs 4.54 | 12 / 39 (25.3) |
| Arise | 573 / 1,115 | May 2026 | 2.91* (500) vs 4.76 | 4.10* (900) vs 4.57 | 92 / 57 (4.1) |
| Muscle Monster | 671 / 1,117 | Aug 2026 | 4.69* (500) vs 4.72 | 4.66* (900) vs 4.53 | 26 / 0 (0.6) |
| Pro Gym Workout | 38 all / 1,174 | Jun 2018 | 3.75 (4) vs 4.76 | 4.49 (201) vs 4.68 | 2 / 13 (0.1) |
| Caliber | 546 / 957 | Jan 2023 | 4.28 (124) vs 4.85 | 4.11 (161) vs 4.86 | 25 / 83 (4.3) |
| Future | 560 / 116 all | Dec 2021 | 3.92 (78) vs 4.87 | 2.69 (13) vs 4.40 | 27 / 70 (28.5) |
| Trainwell | 225 all / 69 all | Sep 2019 | 4.86 (36) vs 4.90 | 3.14 (7) vs 3.91 | 0 / 0 (–) |
| Aaptiv | 668 / 1,048 | Apr 2021 | 2.55 (49) vs 4.70 | 2.10 (30) vs 3.63 | 31 / 52 (2.3) |

Play feeds of Arise and Muscle Monster span 33 and 37 days. GB and AU feeds (99–200 reviews each) run lower than the US for Zing (12-m 3.59, 3.62) and Freeletics (GB 2.83); Fitbod GB 3.64, AU 3.41. The App Store feed carries no developer responses. — [stats]

Per-app lines; quotes are verbatim with store, date and stars; more per app in [dossiers]. — [quotes]

- **Fitbod** ([iOS][fitbod-ios], [Play][fitbod-gp]). Praised: plan ready on arrival, equipment-aware, videos, post-set feedback. Disliked: paywall after onboarding (no free tier since mid-2026; lapsed subscribers locked out of history), price ($15 a month quoted), workouts ignoring equipment, Android lag, AI coach beta. Wanted: demo tier, saved workouts on Android, notes. Play 90-day mean 2.77. "App walks you through 5 minutes of questions and then hits you with the pay-to-play screen." (Play, 2026-12-07, 2★); "the “AI” just shuffles workouts with no rhyme or reason" (iOS, 2026-08-17, 1★); "If you hate planning, it does for you. You come to the gym and your plan is ready" (Play, 2026-12-05, 5★); "The coach beta is one of the dumbest AIs out there. It cannot adapt mid workout" (iOS, 2026-12-09, 4★).
- **FitnessAI** ([iOS][fitnessai-ios], [Play][fitnessai-gp]). Praised: tells beginners exactly what to lift, gradual progression. Disliked: charges after cancelling or outside the store, no new exercises for years, erratic weights, broken Android app, constant rating prompts. Wanted: data export. Version 12.0 (late 2024): 13 of 17 reviews 1-2★. About 5 iOS reviews a month. "First and foremost this is an algorithm not an AI." (iOS, 2024-03-24, 2★); "0 new exercises added in the 3 full years ive used this app" (iOS, 2024-12-27, 2★); "Like a personal trainer but you don’t need to make conversation with anyone" (iOS, 2021-01-05, 5★).
- **SmartGym** ([iOS][smartgym-ios]). Praised: watch app and sync, guided exercise, editable generated workouts. Disliked: lost history and sync failures in 8.1.x (late 2026), free functions cut, Smart Trainer seen as random, complexity. Wanted: lifetime purchase, RPE / RIR. November 2026 mean 3.60 (25). "it always stays perfectly in sync" (2026-01-03, 5★); "All workout data prior to February 2026 disappeared." (2026-12-08, 2★); "Major downhill with AI integration" (2026-11-06, 1★); "Wish they had a forever version. Been a customer for 3+ years." (2026-11-25, 3★).
- **Zing AI** ([iOS][zing-ios], [Play][zing-gp]). Praised: programme built for you, adjustable length and target, swaps when equipment is busy. Disliked: layered paywall (paid body scan, discount after each refusal), web-checkout billing, AI ignoring injuries and level, advertised motion tracking missing. iOS volume fell from 108 reviews (August 2025) to about 5 a month. "I said I have a shoulder injury but it jeeps adding extremely rigorous explosive shoulder exercises." (Play, 2025-07-03, 1★); "I payed the 3 month plan just to realise I have to pay 23 euros more for the body scan??" (Play, 2024-07-22, 2★); "This app building a workout program for you is what makes it awesome." (Play, 2026-06-26, 5★).
- **Freeletics** ([iOS][freeletics-ios], [Play][freeletics-gp]). Praised: motivation without thinking, sessions fitted to level, equipment and time. Disliked: silent annual renewal without refund, Coach too easy or too hard, no manual changes, weak watch app. Wanted: exclude or regress exercises. July 2026 on Play: 13 of 15 reviews 1-2★. "The 'coach' oscillates between workouts that are far too easy or so hard they'll leave you unable to train for a week after" (Play, 2025-12-21, 1★, 188 thumbs-up); "You pick your goals and then do what computer man says." (iOS AU, 2024-10-01, 4★); "my 1 year subscription was renewed for approximately 110€, whilst there is a black friday offer for 40€" (Play, 2026-12-02, 1★).
- **GymStreak** ([iOS][gymstreak-ios], [Play][gymstreak-gp]). Praised (2019–22): weekly plan, swaps, 3D demos. Disliked: quiz, then paywall with countdown discount; lock-out after a phone change; no refunds or replies. January–March 2026 on Play: 105 reviews averaging about 1.6. Last update 27 August 2026 [universe]. "asks u questions for 20 minutes long and afterwards u need to pay before U see anything" (Play, 2026-02-04, 1★); "They then flash a one time sale price at you with a 3 minute expiry time before you have even used the app!" (Play, 2022-07-28, 1★); "when it works its mostly ai slop" (Play, 2026-08-19, 1★).
- **Gravl** ([iOS][gravl-ios], [Play][gravl-gp]). Praised: gym profiles (equipment, plates), overload prompts, developers who import data, value at $60 a year. Disliked: paywall after set-up, weights pushed too high, watch sync, attack ads. Wanted: injury input, Wear OS. 90-day means 4.21 / 4.26. "it builds my daily workout using only the equipment I have available at the time" (iOS, 2025-01-31, 5★); "It regularly attempts to push me into weights I can’t handle." (iOS, 2026-07-12, 1★); "after you go through the entire setup process, THEN they hit you with the sign up for the payment plan" (Play, 2025-02-06, 3★, 116 thumbs-up).
- **Planfit** ([iOS][planfit-ios], [Play][planfit-gp]). Praised: free tier (an ad unlocks the day's workout), equipment set by choosing the gym. Disliked: charges during the "free trial" (2026), AI ignoring equipment and injuries, no offline use, buggy watch app. Wanted: injury input, Wear OS. "you can still get everything you need with the free plan and not have to pay like $120 for other apps" (Play, 2023-09-20, 5★); "It said 7 day free trial and it charged me $86.89 the same day I started the free trial." (iOS, 2026-08-25, 1★); "I told it Bodyweight exercises but it kept giving me dumbell and machine exercises" (Play, 2025-10-26, 2★).
- **BodBot** ([iOS][bodbot-ios], [Play][bodbot-gp]). Praised: set-by-set adaptation, injury and joint filters. Disliked: price after a 20-minute set-up, dated interface, "just algorithms". Wanted: conversational editing, regressions, offline. "none of them could take into account the injuries I have that can prevent me from doing certain exercises" (Play, 2019-01-02, 5★, 134 thumbs-up); "Needs a chatgpt or similar chatbot api to allow conversationally editing exercise preferences." (Play, 2026-11-18, 1★).
- **MyFitCoach** ([iOS][mfc-ios], [Play][mfc-gp]). Praised: decisions removed for beginners, set-to-set adjustment. Disliked: web subscriptions that store cancellation does not stop, refund tied to proof of eight sessions, payment to see the plan, chatbot support. iOS 1.17.9–1.18 (May–October 2025) averaged about 2.0. "cancelled via subscriptions in IOS…well that doesn’t actually cancel the subscription! You have to cancel on their website." (iOS, 2026-10-12, 1★); "it takes the out the complicated decision making at commercial gyms" (Play, 2024-02-09, 5★).
- **Dr. Muscle** ([iOS][drmuscle-ios], [Play][drmuscle-gp]). Praised: autopilot overload, human check-ins. Disliked: price ($49.99 a month quoted), lost history (2025), rare exercise changes. "all I have to do is show up and do what I'm told" (Play, 2021-02-14, 5★); "In 7 months the app changed exercises twice." (iOS, 2023-01-30, 2★).
- **JuggernautAI** ([iOS][jai-ios], [Play][jai-gp]). Praised: coach-like powerlifting programming, replaces spreadsheets. Disliked: $35 a month shown after the questionnaire, excess volume, glitches. "the powerbuilding app CRUSHES me with volume no matter what parameters I set up" (iOS, 2022-03-07, 1★); "AI in moniker only" (iOS, 2023-10-11, 1★).
- **Arise** ([iOS][arise-ios], [Play][arise-gp]). Praised: RPG stats and quests keep people consistent. Disliked: paywall after the questionnaire while ads read as free, decline-for-discount pricing, rating request before use, login loops. iOS 1.4.8–1.4.10 (August–December 2026) averaged 1.85–1.96. "Tracking my stats (Strength, Agility, etc.) like an RPG makes real-life progress addictive." (Play, 2026-09-12, 5★); "only to reveal a hidden paywall at the final step. (but not before asking you to rate them 5 stars)" (Play, 2026-11-03, 1★, 55 thumbs-up).
- **Muscle Monster** ([iOS][mm-ios], [Play][mm-gp]). Praised: 21-day plans, clear instructions. Disliked: reviews traded for trials, prices that fall with each cancelled checkout, e-book add-on, refund conditions. "Every time you cancel,they drop the price." (Play, 2026-07-17, 1★); "I was charged an additional 34.95 for an ebook I did not purchase!" (Play, 2026-11-05, 1★).
- **Pro Gym Workout** ([iOS][pgw-ios], [Play][pgw-gp]). Praised: exercise demos, free content. Disliked: the 2026 switch to subscription and AI plans locked free and purchased content; no logging. "it used to be very simple app.. but now everything is ads and ai thing" (Play, 2026-09-12, 1★); "where are all the workouts that I bought" (Play, 2026-07-27, 1★).
- **Caliber** ([iOS][caliber-ios], [Play][caliber-gp]). Praised: free tier, structure and videos, coach accountability. Disliked: free features paywalled (2024–26), pop-ups (2023), generic coach messages, lag, no auto-progression. 90-day means 4.66 / 4.71, rising. "The free version is so good it feels like a premium version." (iOS, 2026-12-02, 5★); "Substitutions on workouts are not free. Creating a custom exercise is NOT free. These features used to be free." (Play, 2025-08-05, 1★); "The trainer, while nice, offered very generic messages 1-2x per week." (iOS, 2023-12-06, 1★).
- **Future** ([iOS][future-ios], [Play][future-gp]). Praised: accountability, weekly adaptation to schedule, injury and age. Disliked: the 2023 rise from $150 to $200 a month, coach reassignment, Android behind at the same price, watch bugs. "I don’t want to let my trainer down!" (iOS, 2021-05-20, 5★); "my coach was reassigned and I was handed off like a ticket in a queue" (iOS, 2026-10-21, 1★); "I am paying the same amount as Apple users and I get less features" (Play, 2024-04-05, 1★).
- **Trainwell** ([iOS][trainwell-ios], [Play][trainwell-gp]). Praised: a human to answer to, consistency, cheaper than in-person. Disliked: trainer lay-offs, automated check-ins, price missing from the listing ($179 a month billed quarterly), Galaxy Watch tracking, mandatory call. "Having an actual human trainer to be accountable to plus wanting to maintain my streak have kept me in the game." (Play, 2025-06-11, 5★); "suddenly out of nowhere my trainer was laid off without any notice to me" (iOS, 2025-06-05, 1★); "So you realize it was not your nice caring trainer all this time" (iOS, 2024-12-11, 3★).
- **Aaptiv** ([iOS][aaptiv-ios], [Play][aaptiv-gp]). Praised: coach in the ear, no planning, trainers and music. Disliked: content removed (2019), music changes (2021, 2026), trial charges, slow app, 2026 gym-network fees. "I love that it's a coach in your ear rather than having to look at my phone." (Play, 2020-06-08, 4★); "they pulled ALL my favorite classes and my two favorite trainers. They did not give notice." (iOS, 2019-05-19, 5★, 341 helpful votes).

### Inferences

- Rating collapses follow commercial decisions (paywall moves, renewals, ad promises) more often than algorithm changes; SmartGym's data loss and Aaptiv's content removal are the exceptions.
- Reply rates do not track ratings: MyFitCoach and Planfit answer almost everything and sit near 3.3; Gravl answers 12 % and rises.
- Volumes of a few reviews a month (FitnessAI, Zing, GymStreak, Dr. Muscle, JuggernautAI) suggest shrinking use or withdrawn prompts; the feeds cannot tell which.

### Gaps

- Fitbod's US App Store feed covers four months and the Arise and Muscle Monster Play feeds five weeks; older sentiment comes from the most-helpful pages only.
- App Store developer responses, Play reviewer country and exact dates of price or paywall changes are not in the feeds; incident dates are review dates.
- A 60-review sample cannot rank complaints precisely.

## 2. Across the segment

### Takeaway

Reviewers judge these apps on whether the plan respects their inputs and whether the first charge felt fair. "AI" earns no credit by itself; a human coach earns loyalty until the price rises or the coach changes.

### Cited Findings

- **Workout quality and progression.** Phrase tags in AI-planner reviews of 15+ words (11,126): repetitive 2.8 % (mean 2.96★), too hard 0.8 %, too easy 0.5 %, ignores equipment 0.5 % (2.91★), wrong weights 0.3 %; equipment is mentioned in 12.7 % (3.84★), swapping or customising in 14.4 % (3.91★), progression in 3.5 % (4.02★). Patterns under-count: roughly a quarter of the 1-2★ reviews I read raised workout quality (my estimate). — [signals]
- **Trust in "AI".** AI is named in 9.4 % of those reviews; praise phrases 317, distrust phrases 223. Mean rating of AI mentions by app: Arise 1.71, GymStreak 1.81, Freeletics 2.86, Fitbod 3.19, JuggernautAI 4.14. Expectations now include conversation: "I was under the impression that you could chat with the AI to set up your workouts based on what equipment you have but that's not the case." (JuggernautAI, Play, 2026-03-25, 1★). Compare `08_ai_technology_trends.md`. — [cuts], [quotes]
- **Human coaching.** In coaching apps the coach theme sits in 41 % of 4-5★ reviews; injury, age or limitation phrases in 5.1 % (AI planners 2.3 %). Coach-turnover or unresponsive phrases sit in 5.1 % of 1-2★ reviews; price-too-high phrases in 19.5 % of Future's. Trainwell prices quoted in reviews rise from $25 (2020) to $99–129 (2023) and $179 (2025). "No ai could do for me what she does!" (Future, iOS, 2026-11-12, 5★). — [themes], [signals], [dossiers]
- **Paywall and trial.** Share of 1-2★ reviews with a trial or billing dispute phrase: Zing 35 %, Muscle Monster 34 %, MyFitCoach 32 %, Freeletics 28 %, FitnessAI 27 %; with a paywall-before-value phrase: Arise 23 %, Fitbod 21 %, JuggernautAI 19 %, Caliber 18.5 %, Freeletics 18 %. Mechanics named: quiz then price, countdown or decline-to-discount offers, web checkout, paid add-ons, refunds tied to proof of use. — [signals], [dossiers]
- **Switching** (explicit statements; every mention of a named app coded by hand): Fitbod→Gravl 25, Fitbod→Dr. Muscle 4, Fitbod→FitnessAI 3 and back 3. Hevy takes leavers from Fitbod (2), FitnessAI, SmartGym, Freeletics, Gravl, Planfit and Caliber; Strong 4 in, 3 out; JEFIT 5 in, 0 out. Coaching: Future→Trainwell and Future→Ladder on price (2023); Trainwell→Gravl and Trainwell→Fitbod on cost and exercise swaps. Apple Fitness+ takes leavers from Freeletics (2), Aaptiv, Planfit and Trainwell. Spreadsheets, notes or paper appear in 103 reviews (3.93★), mostly as what the app replaced. Compare `06_community_voice.md` on leaving Fitbod. — [comp], [flows]
- **Price sensitivity.** Amounts quoted since 2025: Fitbod $15 a month and $80–100 a year; SmartGym, Gravl and BodBot $60 a year; JuggernautAI $35 a month; Future $199–200; Trainwell $179 (list prices: `04_pricing_monetization_paywalls.md`). Price-too-high phrases sit in 6.9 % of AI-planner and 8.5 % of coaching 1-2★ reviews. Anchors are the gym fee, Hevy, a trainer and ChatGPT: "I just can't justify a price which is more than my gym membership" (Dr. Muscle, Play, 2023-12-20, 3★). Lifetime or one-time purchase is raised in 62 AI-planner reviews. — [cuts], [signals]
- **Watches.** iOS watch mentions by app: SmartGym 23.7 % (83 problems, 70 praise), Future 10.4 %, Trainwell 10.2 %, Freeletics 6.3 %, Fitbod 6.1 %. Problems: lost connection, sets not logged, phone dependence. Play reviewers ask for Wear OS apps (Planfit, Gravl) and report broken Galaxy Watch tracking (Trainwell, Future). Garmin is named in 62 reviews. — [cuts]
- **iOS versus Android.** Same 16 apps, US newest feeds: App Store 6,131 reviews, 12 % of five words or fewer, 35 % of fifty or more; Play 10,388, 31 % and 17 %; means 3.76 and 3.70. In AI-planner 1-2★ reviews, reliability tags sit in 37 % on iOS against 23 % on Play, support in 21 % against 11 %, money alone in 41 % against 51 %. Play's 12-month mean is lower for Fitbod, Zing, Freeletics, GymStreak, JuggernautAI, Caliber, Future and Aaptiv; about equal for Gravl, Planfit, MyFitCoach and BodBot. — [cuts]

### Inferences

- The scarce capability is constraint-keeping: equipment, exclusions, injuries, time and level visibly honoured, with an easy override.
- Showing the generated plan before payment would remove the largest source of 1-star reviews here; Planfit and Caliber are praised for it, and Fitbod and Caliber lost goodwill when they narrowed free use.
- Thin human contact (check-ins, form review) is valued; automation presented as a coach is noticed and resented.
- Android parity and a working watch app are stated reasons for choosing or leaving.

### Gaps

- Keyword tags miss paraphrase and non-English text; shares are lower bounds, best read as low-star against high-star contrasts.
- Directional switching rests on 250 mentions by people who chose to write; Gravl's arrivals from Fitbod coincide with its comparative advertising.
- No reviewer-level data: tenure, plan paid and platform switching cannot be measured.

## 3. Signs of prompted or inorganic reviews

### Takeaway

Four mass-market planners show feeds shaped by prompts or incentives; established planners show nagging; coaching apps look organic.

### Cited Findings

- **Stated incentives.** Muscle Monster: "this is compulsory to post 5 star in order to get premium service for 7 days free" (Play, 2026-12-02, 5★); "Stupid app made me give a review for free trial" (iOS, 2026-10-16, 1★); 22 of its reviews mention a prompt or incentive. Its Play feed is 89 % five-star, 82 % of those five words or fewer; a long 5★ review of 11 July 2026 reappears almost verbatim on 12 October; it replies to 29 % of 4-5★ and none of the 1-2★ reviews. — [signals], [inorganic], [cuts], [stats]
- **Rating before use.** Arise: "Asks for a Google review before ever showing a price or asking for money." (Play, 2026-07-29, 1★); 42 such mentions. Its Play feed holds 900 reviews in 33 days, 76 % of 5★ reviews five words or fewer; 124.9 ratings per 1,000 installs against 2.1–25.3 for the other apps; its release notes ask for a 5-star review [gp-master]. Its iOS 90-day mean is 1.86. Apple's prompt limits: `10_aso_growth_marketing.md`. — [signals], [inorganic], [stats]
- **Bursts and nagging.** GymStreak: 36 iOS reviews on 3 June 2022 amid complaints that it "asks you to review it every time you click something" (iOS, 2022-06-07, 2★); 54 % of its 5★ iOS reviews are five words or fewer. Fitbod and FitnessAI users complain of prompts after every workout in 2026: "I’ve probably given the app 50 meaningless five-star reviews. It asks every time after I log a workout." (FitnessAI, iOS, 2026-10-23, 1★). — [inorganic], [quotes]
- **Short 5★ shares.** 5★ reviews of five words or fewer, Play: GymStreak 76 %, Pro Gym Workout 73 %, BodBot 67 %; iOS: Freeletics 6 %, Aaptiv 3 %, Caliber 2 %, Future 2 %, Trainwell 0 %. — [inorganic]
- **Claim, unverified.** A reviewer describing themselves as a former Future coach alleges planted reviews: "Don’t trust the 5 star recent reviews" (iOS, 2023-11-05, 1★). — [quotes]

### Inferences

- For Arise, Muscle Monster, BodBot and Pro Gym Workout the Play star average says little about satisfaction; App Store text means (Arise 1.86 over 90 days) are closer to what paying users report.
- Per-workout rating prompts lift star counts but now generate their own 1-star reviews.

### Gaps

- Star-only ratings, where prompting has most effect, are not in the feeds; incentives are known only where reviewers mention them.
- Short reviews are normal on Google Play; the short-review share is a signal, not proof.

[stats]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/ai_coaching/review_stats_ai_coaching.csv
[monthly]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/ai_coaching/monthly_ratings_ai_coaching.csv
[versions]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/ai_coaching/version_ratings_ai_coaching.csv
[themes]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/ai_coaching/theme_matrix_ai_coaching.csv
[signals]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/ai_coaching/segment_signals_ai_coaching.csv
[cuts]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/ai_coaching/cross_cuts_ai_coaching.csv
[comp]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/ai_coaching/competitor_mentions_ai_coaching.csv
[flows]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/ai_coaching/competitor_direction_snippets_ai_coaching.csv
[inorganic]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/ai_coaching/inorganic_signals_ai_coaching.csv
[quotes]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/ai_coaching/quotes_ai_coaching.csv
[dossiers]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/ai_coaching/app_dossiers_ai_coaching.md
[dict]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/ai_coaching/data_dictionary_ai_coaching.csv
[scripts]: ../../research_data/Gym%20workout%20apps%20store%20research/scripts/reviews_ai_coaching_04_stats.py
[apps]: ../../research_data/Gym%20workout%20apps%20store%20research/scripts/reviews_ai_coaching_apps.json
[universe]: ../../research_data/Gym%20workout%20apps%20store%20research/ios/ios_universe.csv
[gp-master]: ../../research_data/Gym%20workout%20apps%20store%20research/android/gp_apps_master.json
[fitbod-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=1041517543/sortby=mostrecent/json
[fitbod-gp]: https://play.google.com/store/apps/details?id=com.fitbod.fitbod&hl=en&gl=us
[fitnessai-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=1446224156/sortby=mostrecent/json
[fitnessai-gp]: https://play.google.com/store/apps/details?id=com.fitnessai.android&hl=en&gl=us
[smartgym-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=922744883/sortby=mostrecent/json
[zing-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=1552207792/sortby=mostrecent/json
[zing-gp]: https://play.google.com/store/apps/details?id=coach.zing.fitness&hl=en&gl=us
[freeletics-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=654810212/sortby=mostrecent/json
[freeletics-gp]: https://play.google.com/store/apps/details?id=com.freeletics.lite&hl=en&gl=us
[gymstreak-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=1371187280/sortby=mostrecent/json
[gymstreak-gp]: https://play.google.com/store/apps/details?id=com.gymstreak.GymStreakAI&hl=en&gl=us
[gravl-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=6450921637/sortby=mostrecent/json
[gravl-gp]: https://play.google.com/store/apps/details?id=com.liteup.getgains&hl=en&gl=us
[planfit-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=1511876936/sortby=mostrecent/json
[planfit-gp]: https://play.google.com/store/apps/details?id=com.mih.planfit&hl=en&gl=us
[bodbot-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=539362759/sortby=mostrecent/json
[bodbot-gp]: https://play.google.com/store/apps/details?id=com.bodbot.trainer&hl=en&gl=us
[mfc-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=1484612659/sortby=mostrecent/json
[mfc-gp]: https://play.google.com/store/apps/details?id=de.myfitcoach.tim.mfc&hl=en&gl=us
[drmuscle-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=1073943857/sortby=mostrecent/json
[drmuscle-gp]: https://play.google.com/store/apps/details?id=com.drmaxmuscle.dr_max_muscle&hl=en&gl=us
[jai-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=1515756471/sortby=mostrecent/json
[jai-gp]: https://play.google.com/store/apps/details?id=com.jtsstrength.juggernautai&hl=en&gl=us
[arise-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=6743036247/sortby=mostrecent/json
[arise-gp]: https://play.google.com/store/apps/details?id=llc.sololeveling.Arise&hl=en&gl=us
[mm-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=6471547318/sortby=mostrecent/json
[mm-gp]: https://play.google.com/store/apps/details?id=musclemonster.fitness.workout.home.gym.planner&hl=en&gl=us
[pgw-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=1356230320/sortby=mostrecent/json
[pgw-gp]: https://play.google.com/store/apps/details?id=com.workout.workout&hl=en&gl=us
[caliber-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=1482405410/sortby=mostrecent/json
[caliber-gp]: https://play.google.com/store/apps/details?id=com.caliberfitness.app&hl=en&gl=us
[future-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=1288178982/sortby=mostrecent/json
[future-gp]: https://play.google.com/store/apps/details?id=co.future.future&hl=en&gl=us
[trainwell-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=1466445684/sortby=mostrecent/json
[trainwell-gp]: https://play.google.com/store/apps/details?id=com.mycopilot.copilotapp&hl=en&gl=us
[aaptiv-ios]: https://itunes.apple.com/us/rss/customerreviews/page=1/id=869058995/sortby=mostrecent/json
[aaptiv-gp]: https://play.google.com/store/apps/details?id=com.aaptiv.android&hl=en&gl=us
