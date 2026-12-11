# AI / algorithmic workout planners — competitor dossiers

State as of **11 December 2026**. Part of the "Gym workout apps store research" project. Condensed version and segment synthesis: `research_notes/Gym workout apps store research/19_profiles_ai_planners.md`. One row per app: `profiles/ai_planners_comparison.csv`.

## How to read this file

**Evidence labels** (every figure carries one):

- **[SR]** store-reported — App Store or Google Play listing, chart or search position. Unless another date is given, the value was read on 11 Dec 2026 from the project datasets (`ios/ios_universe.csv`, `ios/ios_apps_master_full.json.gz`, `android/gp_universe.csv`, `android/gp_apps_master.json`) or from the listing page itself (`profiles/ai_planners_appstore_extract.json`).
- **[CS]** company-stated — the company's site, help centre, listing copy, or a founder speaking on the record.
- **[TP]** third-party estimate — the estimator is named.
- **[PR]** press-reported.
- **[UR]** user review — App Store written review, quoted without the reviewer's name, with its date.
- **[INF]** my inference.
- **not found** — looked for and not verifiable from the sources reachable in this session.

**iOS rating counts are US-storefront counts** unless a country is named. **Google Play installs and ratings are worldwide.** Chart ranks are Health & Fitness category ranks on 11 Dec 2026. "Keyword top-10" counts how many of the project's 67 search terms return the app in the first ten US results.

**Sources added by this job**

| File | Content |
|---|---|
| `profiles/ai_planners_appstore_extract.json` | Parsed App Store pages — US for the 40 apps that have an App Store listing, AU for the A-list: subtitle, platforms, seller, in-app purchase list, up to 25 version-history entries, privacy labels, in-app events. E-mail addresses removed. |
| `profiles/ai_planners_release_cadence.csv` | Release dates and counts per app, from the version histories. |
| `profiles/ai_planners_recent_reviews_sample_stats.csv` | Star mix and theme counts of the latest 50 written US App Store reviews for each A-list app. No review text or names. |
| `profiles/ai_planners_comparison.csv` | Key facts, one row per app. |
| `scripts/ai_planners_appstore_pages.py`, `scripts/ai_planners_reviews_rss.py`, `scripts/ai_planners_gp_lookup.mjs`, `scripts/ai_planners_build_comparison.py` | Fetch, parse and build scripts. |

Larger review samples for many of these apps are in the parallel review-mining dataset `reviews/ai_coaching/review_stats_ai_coaching.csv` (same date); it is cited below as "review-mining dataset".

**Two cautions on review figures.** Written reviews are far more negative than star ratings for every app here (prompted star ratings carry no text), so a "written-review average" is a complaint barometer, not a satisfaction score. And samples are small for the niche apps.

**Access failures (not worked around):** fitbod.me, help.rpstrength.com, voltathletics.com and cbinsights.com returned HTTP 403; help.zing.coach does not resolve; TechRadar's Fitbod interview returned navigation only; Reddit is unreachable. The six-query web-search budget was used in full.

---

## Segment overview

### Size and concentration

- The iOS universe holds about 570 apps classed as `ai_planner`; 366 were released in 2026 and 109 in 2025, so **83% of the segment is less than two years old**. The median US rating count is 2, and 227 apps have none. Only 27 apps have 1,000 or more US ratings and 10 have 10,000 or more [SR, `ios/ios_universe.csv`; segment labels are the harvesters' classification].
- **Fitbod holds 48% of all US ratings in that segment** (292,250 of about 615,000) and is in the first ten results for 47 of the 67 US search terms; the next planners manage 10 (FitnessAI), 9 (SHRED), 8 (SmartGym) and 4 (Zing) [SR, `ios/ios_universe.csv`].
- Google Play is a different field. The 55 `ai_planner` apps there total about 54 million installs, led by BodBot (12.5M), Pro Gym Workout (11.8M), FitAI (9.4M), Muscle Monster (8.1M), Fitbod (5.0M), Arise (2.3M), Gravl (1.5M) and Planfit (1.4M). BodBot is first for "ai workout", "ai personal trainer" and "ai fitness coach"; Fitbod is not in the first ten for any of the three [SR, `android/gp_universe.csv`, `android/gp_keyword_rankings.csv`].
- Only two planners reach a US top-25 grossing position: Fitbod (#24 on iOS, #11 on Play) and Gravl (#12 on Play; #52 on iOS) [SR, `ios/ios_universe.csv`, `android/gp_universe.csv`].

### Positioning map

"AI" covers four different engines. The table places each app by what the company or its listing says, and marks what a reviewer or user says where that differs.

| Engine (how the next workout is decided) | Session generators (a fresh workout each day) | Periodised programme engines (multi-week blocks regulated by feedback) | Trackers with suggestions | Human plus AI |
|---|---|---|---|---|
| **Declared rules / expert system** | Gravl (its own blog describes fixed formulas and never says "AI") | JuggernautAI, Evolve ("Expert System"), RP Hypertrophy, MyFitCoach, Dr. Muscle, Volt (coach-built plans, "Cortex AI" sets loads) | SmartGym (Smart Trainer) | MCI (plan by "AI", sports scientists answer within 48 hours); JuggernautAI annual plan (one consultation with its head coach) |
| **Learned model or undisclosed "AI", no chat** (company-stated, not verifiable) | Fitbod's core engine (in-house LLM-based next-workout model and a neural network for loads), FitnessAI, Planfit, Zing, Freeletics; undisclosed: Muscle Monster, Thelo, Arise | — | Motra (wrist-motion detection; being shut down) | Built With Science+ (creator-led, "advanced algorithm"); SHRED (coach plans "personalized with AI") |
| **LLM chat that builds or edits the plan** | GymStreak ("Spot"), Gym Bot, Stance, SensAI, FitCraft, Flex AI ("Lex"), uFit AI, FitAI, Fitbod's Coach Beta (in reviews since Jun 2026) | Dr. Muscle AI Chat (answers reviewed by a human within one business day) | SmartGym 8 (natural-language workout creation; Apple on-device and private-cloud models), Workout Trainer AI, Top Challenger | Zing's coach inside gym-branded apps (NYSC "MYCO") |
| **LLM as adviser only** | BodBot Signal, Freeletics Coach+ (pilot; a tester reports it cannot change the plan) | — | — | — |

Sources: [Gravl blog, 16 Jul 2026](https://gravl.ai/blog/how-gravl-algorithm-works); [Evolve blog, 4 Feb 2025](https://www.evolvetrainingapp.com/post/how-does-evolve-decide-your-training); [Fitbod CEO, Subversive podcast, 26 Dec 2025](https://www.buzzsprout.com/2432582/episodes/18398750-how-fitbod-uses-ai-to-hyperpersonalize-strength-workouts); [SmartGym features](https://smartgymapp.com/features); [GymStreak about](https://gymstreak.com/about); [MCI site](https://mcisolutions.de); listings in `profiles/ai_planners_appstore_extract.json`; Freeletics tester report in `tech/ai_feature_table.csv`.

Reviewers' verdict on the label: BarBend and Fortune give "best AI" to TR[Ai]NER, Garage Gym Reviews and Women's Health to Fitbod (`07_expert_reviews_awards.md`). Users are blunter: a BodBot reviewer wrote "AI non-existant, just algorithms" (6 Nov 2025), a GymStreak reviewer "Does nothing a free ai app can't do" (17 May 2026), and a Fitbod subscriber "I'm not sure where the AI is in the app" (30 Nov 2026) [UR, App Store review feeds, see each dossier].

### Table stakes versus differentiators (December 2026)

**Table stakes** — present in nearly every A-list app:

1. A plan built from an onboarding quiz: goal, experience, days per week, session length, equipment.
2. Automatic weight and rep targets that rise with logged performance.
3. Exercise swaps and an equipment profile.
4. A per-muscle recovery or fatigue view.
5. A video or animation library of 300 to 1,100 exercises.
6. An Apple Watch app and Apple Health / Health Connect sync.
7. Streaks, levels or achievements — added or reworked in 2026 by FitnessAI (31 Aug), BodBot (7–10 Aug), Gravl (11 Jul), GymStreak (20 Jan) and Muscle Monster (13 Nov) [SR, version histories].
8. Lock-screen Live Activity for sets and rest timers — FitnessAI (9 Oct 2026), JuggernautAI (11 Aug 2026), BodBot (7 Nov 2026) [SR].
9. A trial of 3 to 14 days, and an annual plan priced at about five to seven months of the monthly plan in the mass generators and eight to ten months in the coach-brand engines [INF, computed from the in-app purchase lists].

**Differentiating** — held by one to three apps:

| Capability | Who has it | Source |
|---|---|---|
| Explains each target ("tap any target weight and Gravl tells you why") | Gravl (18 Aug 2026); Fitbod "Workout Insights" announced | [Gravl listing](https://apps.apple.com/us/app/id6450921637); TechRadar interview seen in a search summary only |
| Readiness score from sleep, HRV and resting heart rate | Gravl (8 Nov 2026), hlth. coach; questionnaire-based in JuggernautAI and Evolve | listings; [JuggernautAI](https://www.juggernautai.app/) |
| Injury-aware plans | Gravl (24 Aug 2026), GymStreak (18 Apr 2026), BodBot joint controls, Fitbod Injury Mode (search snippet) | listings; `tech/ai_feature_table.csv` |
| Standalone Apple Watch **and** Wear OS **and** Garmin logging | Gravl | [Gravl Play listing](https://play.google.com/store/apps/details?id=com.liteup.getgains) |
| Public REST API and hosted MCP server | Gravl; (Hevy outside this set; Motra read-only ChatGPT link) | [gravl.ai/llms.txt](https://gravl.ai/llms.txt); `08_ai_technology_trends.md` |
| Natural-language workout creation on the watch, on-device model | SmartGym 8 (16 Sep 2026) | [SmartGym listing](https://apps.apple.com/us/app/id922744883) |
| Gym equipment mapping (245,000+ gyms, 9M+ pieces) | Planfit; Gravl "find your gym" (23 May 2026) | [Planfit about](https://planfit.ai/en/about) |
| Camera rep counting and form feedback | BodBot (beta, 8 Sep 2026), Zing Vision, Impakt, Flex AI, Workout Trainer AI (beta) | listings |
| Scheduled deload weeks with volume rules | MyFitCoach (four weeks on, one deload), Dr. Muscle (automatic), JuggernautAI and Evolve (block-based) | [MyFitCoach help](https://intercom.help/myfitcoach/en/articles/8002088-how-does-myfitcoach-s-volume-adjustment-work) |
| Nutrition in the same subscription | GymStreak, uFit AI, HealthMeter, MyFitCoach, MCI, Built With Science+, Evolve; Gravl as a paid bundle | listings |
| Gyms as a sales channel | Zing (New York Sports Club, 13 Apr 2026) | [Health & Fitness Association](https://www.healthandfitness.org/zing-coach-and-new-york-sports-club-partner-to-shape-the-future-of-health-club-member-experience/) |

### Pricing norms

- First-wave median for AI planners: **$18.99 a month, $89.99 a year** (n=13) against $9.99 / $49.00 for trackers (`04_pricing_monetization_paywalls.md`).
- Three price bands in this set [SR, App Store in-app purchase lists, 11 Dec 2026]:
  - **Mass generators, $9.99–19.99 a month and $59.99–95.99 a year**: SmartGym $9.99 / $59.99, MyFitCoach $9.99 / $59.99, Planfit $11.99–14.99 / $79.99–89.99, Gravl $14.99 / $79.99, Fitbod $15.99 / $95.99, FitnessAI $19.99 / $89.99, BodBot $19.99 / $59.99, Zing $18.99 / $59.99 (inferred).
  - **Coach-brand programme engines, $20.99–34.99 a month and $219.99–349.99 a year**: Evolve $20.99 / $219.99 in-app ($14.99 / $131.99 on the web), JuggernautAI $34.99 / $349.99 (annual on the web only), RP Hypertrophy $34.99 / $299.99, Built With Science+ $29.99 / $189.
  - **Outlier**: Dr. Muscle $49.99 / $399.99.
- **Weekly plans mark the paid-funnel apps**: FitnessAI $3.99, Thelo $9.99, SHRED $9.99, Gym Bot $9.99–12.99, HealthMeter $12.99–14.99, Fitness Planner Gym・Workout AI $5.99.
- **Australian list prices are 1.5 to 1.7 times the US number**: Fitbod A$24.99 / A$149.99, Gravl A$22.99 / A$119.99, FitnessAI A$29.99 / A$149.99, SmartGym A$14.99 / A$89.99, JuggernautAI A$50.99 a month, RP Hypertrophy A$59.99 / A$499.99, MyFitCoach A$16.99–19.99 / A$99.99, Dr. Muscle A$79.99 / A$599.99 [SR, AU App Store pages]. The exchange rate was not checked, so how much of the gap is conversion and GST is not established.
- **Lifetime is rare and tucked away**: Gravl sells it only on its website; GymStreak lists a "Forever Plan" at $22.99; Thelo "Unlimited" $149.99; Fitness Planner Gym・Workout AI "Lifetime Pro" $159; Pro Gym Workout $31.99 [SR; [Gravl help](https://gravl.ai/help/gravl-lifetime-plan)].
- **Free tiers**: SmartGym (2 routines, 3 workouts of history), Planfit (plan, log and equipment guide free; ads on Android), BodBot, SHRED and Freeletics (limited libraries), Top Challenger (free logging), Gravl (3 logged workouts, 5 in South America). **Pay-first**: Fitbod (reviewers in Nov–Dec 2026 describe a 7-day trial that needs payment details), FitnessAI, MyFitCoach, Evolve, RP Hypertrophy, Arise; JuggernautAI and Dr. Muscle give 14-day trials.

### Where the segment is heading

1. **The adaptive plan is now bundled by platform owners.** Apple put Gym Strength into Fitness+ ($9.99 a month), Google's Health Coach costs $9.99 a month, and Hevy's Trainer sits in a tier of about $24 a year (`08_ai_technology_trends.md`). Fitbod's price went the other way, from $9.99 to $12.99 to $15.99 a month [SR].
2. **Incumbents are adding LLM coaches, and their own users are split.** Fitbod's "Coach Beta" appears in reviews from 28 Jun 2026. Some welcome it — "Per exercise messaging on why the ai has scheduled what it did. It's extremely helpful" (2 Sep 2026) — and more object: "There is no way to remove the AI ChatBot that shows up on top of the workout" (14 Aug 2026), "Too much AI nonsense now" (26 Nov 2026). Of 22 Fitbod reviews since June that mention the coach or the new AI features, about 11 are critical and 6 favourable (my reading of `reviews/ai_coaching/reviews_ai_coaching.jsonl.gz`). Fitbod's 90-day written-review average is 3.69 against 4.81 all-time. GymStreak's 2026 release notes are a list of fixes for "assistant hangs" and "model errors" [SR/UR].
3. **The quality frontier moved from "generates a plan" to "explains and can be steered".** Gravl publishes its formulas and shows the reason for each load; SensAI added manual editing "without asking Coach" on 5 Dec 2026; Stance promises "Nothing changes without you" [SR, listings].
4. **Distribution is shifting off the store.** Zing now leads with a gym-operator offer; Gravl, Evolve, MyFitCoach, RP and Built With Science sell on the web, where Evolve is 29–40% cheaper than in-app (`04_pricing_monetization_paywalls.md`).
5. **Openness is a new axis.** Gravl offers an API and an MCP server; Motra exposed logs to ChatGPT before WHOOP bought it (`08_ai_technology_trends.md`).
6. **Gamified shells bring installs, not loyalty.** Arise has 285,673 Play ratings on 2.3M installs and a 1.86 written-review average on iOS over the last 90 days [SR; review-mining dataset].

### Gaps nobody serves well [INF, from the evidence in the dossiers]

1. **Proof before payment.** The largest low-star theme for Fitbod, FitnessAI and Arise is being asked to pay before seeing a workout. In the review-mining dataset, pricing or paywall appears in 58–77% of one- and two-star App Store reviews of Fitbod, FitnessAI, Zing, Freeletics, MyFitCoach, JuggernautAI and Arise (`reviews/ai_coaching/theme_matrix_ai_coaching.csv`). Only SmartGym and Planfit let a user train for free indefinitely, and neither adapts loads well in the free tier.
2. **Control for lifters who know what they want.** Roundups fault Fitbod for "little manual control"; a SmartGym reviewer wants RPE or RIR in custom routines (27 Nov 2026); a JuggernautAI reviewer was given high-bar squats after choosing low-bar (20 May 2026). The programme engines have the control but cost $21–50 a month.
3. **Equipment truth.** "1/3rd of my gym equipment" (Gravl, 11 Oct 2026), "Half of the gym equipment does not exist here" (Zing, 22 Sep 2026), "Lacks Machine Options" (MyFitCoach, 21 Nov 2026). Planfit's mapping is the only systematic answer.
4. **Adaptation inside the session.** Fitbod's coach beta "cannot adapt mid workout" (9 Dec 2026); a Planfit feature for busy machines is the nearest thing.
5. **Deloads in generators.** Gravl's are user-scheduled; Fitbod's handling was not found; only the block-based engines automate them.
6. **Clean billing.** Cancellation and renewal complaints lead the low-star reviews of FitnessAI (18 of 26), MyFitCoach (12 of 20) and Arise in my samples, and appear in 64% of MyFitCoach's, 56% of Zing's and 48% of FitnessAI's and Freeletics' low-star App Store reviews in the review-mining dataset; Fitbod and Zing carry the same theme on Trustpilot (`05_companies_funding_ma.md`, `06_community_voice.md`).
7. **Android with a real watch app.** Fitbod's Play written-review average is 2.97 over twelve months (n=742) and its listing mentions only a Wear OS tile; Gravl's is the only A-list listing that describes a standalone Wear OS app.
8. **Offline and data ownership.** RP Hypertrophy "needs internet connection to log a workout" (7 Dec 2026); a FitnessAI user asks for "an API or an automated way to export" (27 Nov 2026).

---

## A-list dossiers

### 1. Fitbod

**What it is and who it is for.** A workout generator for strength training: each day it proposes a session built from the user's equipment, goal, training history and muscle recovery, with sets, reps and loads filled in. It suits gym-goers who do not want to write a programme. Listing: "Fitbod: Workout & Gym Planner — AI Personal Trainer & Fitness" [SR, [App Store](https://apps.apple.com/us/app/id1041517543)].

**Value proposition as stated.** "Each training session is custom-built for your fitness level and equipment"; "Adaptive AI learns from your edits to its workout recommendations"; "Non-linear periodization to optimize your workouts for sustained progress"; 1,000+ exercises with multi-angle video; "Pro fitness trainers available via email" [CS, listing].

**Platforms.** iPhone and Apple Watch (the App Store lists phone and watch, not iPad); Android since 22 May 2020, with a Wear OS tile; Apple Health, Strava and Fitbit integrations; a named Strava strength partner [SR, listings; `08_ai_technology_trends.md`]. No web app found.

**How the plan is generated and adapted.**
- *Inputs*: equipment, goal, time available, preferences, fitness level, then workout history, the user's edits (adding, removing, replacing exercises) and logged performance [CS, [CEO Allen Chen, Subversive podcast, 26 Dec 2025](https://www.buzzsprout.com/2432582/episodes/18398750-how-fitbod-uses-ai-to-hyperpersonalize-strength-workouts)].
- *Method*: the CEO describes three generations. It began as "an optimization problem" with machine-learning models (random forests) rating exercises; a rules layer followed for equipment, time limits and preferences; the current engine is an LLM-based model trained in-house on about 100 million logged workouts that predicts the next best workout, with a separate proprietary neural network recommending loads from recent sets and adjusting for substitutions such as incline barbell to flat dumbbell bench [CS, same podcast].
- *Recovery*: tracks when each muscle group was last trained and estimates recovery time [CS, same].
- *Feedback*: no RPE or reps-in-reserve prompt was found on the listings. *Deloads*: not found.
- *User control*: swap, add or remove exercises, save and build own workouts, apply "workout modifiers" [CS, listing].
- *Chat and explanations*: none on the listing. A TechRadar interview, seen only in a search summary, says a "Coach Chat" and "Workout Insights" (explaining why an exercise or weight was chosen) were coming [PR snippet]. Reviews show a "Coach Beta" in users' hands from 28 Jun 2026: "Having the coach explain why you are at the reps/ weight you are doing and letting you know how you did" (GB, 28 Jun 2026). Reviewers describe an "AI ChatBot that shows up on top of the workout" (14 Aug 2026); one Play reviewer reports that it could be disabled by 20 Aug 2026, another still asks on 14 Oct 2026 to "allow us to block 'coach beta'" [UR, `reviews/ai_coaching/reviews_ai_coaching.jsonl.gz`].
- *AI or rules?* The company says AI, and by its own account it now is a learned model. Reviewers on roundups call the load suggestions "odd" (`07_expert_reviews_awards.md`).

**Pricing and free tier.**

| Storefront | Monthly | Annual | Older points still listed |
|---|---|---|---|
| US | $15.99 | $95.99 | $12.99 / $79.99; "Legacy Pricing" $7.99–9.99 / $49.99–59.99 |
| AU | A$24.99 | A$149.99 | A$19.99 / A$119.99; legacy A$11.49–15.49 / A$69.99–91.99 |
| GB | £14.99 | £99.99 | £11.49 / £70.99 |

[SR, App Store in-app purchase lists, 11 Dec 2026; `pricing/pricing_matrix.csv`.] Google Play item range $9.99–179.99 [SR]. No lifetime plan. No permanent free tier. The founders' long-standing offer was three free workouts, six for referred friends [CS, [Sub Club, May 2023](https://share.transistor.fm/s/68380406/transcript)]. Reviews from 30 Nov to 9 Dec 2026 describe something stricter: "There is a 7 day trial, but you can't even open the app unless you give credit card info" [UR, 30 Nov 2026]. Whether this is a test or the new default is not established. HSA/FSA payment through Flex was added on 23 Sep 2025 [TP, Tracxn, `companies/company_table.csv`].

**Scale.**
- App Store: 292,250 US ratings, 4.81; AU 9,948 (4.75); GB 16,545; CA 25,392. US Health & Fitness free #34, grossing #24; AU free #73, grossing #24; CA grossing #15; GB grossing #22 [SR].
- Search: first ten for 47 of 67 US terms (36 in AU, 37 in GB); rank 1 for "workout planner", "gym workout planner", "workout plan", "workout routine", "ai workout", "ai personal trainer", "workout generator" and "weight training"; second or third under the brand searches "boostcamp", "caliber", "hevy" and "jefit" [SR, `ios/ios_apps_master_full.json.gz`].
- Google Play: 4,972,518 installs, 32,360 ratings, 4.45; US free #43, grossing #11; AU grossing #23; first ten for 16 US terms [SR].
- Company-stated: "$38 million, nearly $40 million dollars in ARR", growing 40% a year, over $150M lifetime revenue, 100M+ workouts (Dec 2025); $20M ARR and 5M+ downloads (May 2023); 300K+ paid subscribers (show notes, Dec 2022) [CS, `founders/disclosed_figures.csv`].
- Third-party: about $1M a month of App Store purchases and about 100K downloads a month (Adapty, Oct 2026); 556.9K site visits in Nov 2026 (Similarweb) [TP, `market/per_app_figures.csv`, `aso/web_presence_estimates.csv`].

**Company.** Fitbod Inc., San Francisco; launched 2015 by Allen Chen (CEO) and Jesse Venticinque; approaching 50 staff (Dec 2025); $4.66M–5.3M raised, last round 2020; "always been cash flow positive" [CS/TP, `05_companies_funding_ma.md`, `11_founder_stories_build_lessons.md`]. Subscription only.

**Growth.** Word of mouth and referrals first; paid as "an accelerant" — Meta is the largest channel, then Apple Search Ads, Google and TikTok; fifth most visible US Health & Fitness app in store search in 2025 (MobileAction); exercise pages that rank on the web (first for "core workouts"); recurring in-app events ("Exercise Drop: 54 New Moves", 11–24 Dec 2026) (`10_aso_growth_marketing.md`).

**Trajectory 2025–2026.** Twenty-five iOS releases between 18 May and 10 Dec 2026, every one noted only as "Bug fixes and improvements" [SR]. Three price generations coexist in the purchase list. 2026 additions reported in the founder interview: Focus Exercises, Exercise Percentiles, Injury Mode, Plate Calculator, Live Heart Rate (search snippet, `tech/ai_feature_table.csv`). The Coach Beta arrived by late June 2026 [UR]. Momentum is split: chart positions hold, user sentiment is falling.

**Strengths and weaknesses.**
- Roundups: "best AI" and "best for the gym"; praised for auto-generated sessions and ease; faulted for no free tier, odd load suggestions and little manual control; absent from all seven BarBend and Fortune lists (`07_expert_reviews_awards.md`).
- Forums: appears "mainly as an app people left"; "tired of paying for Fitbod and it seems to only get worse"; Trustpilot 3.2 from 39 reviews with billing complaints (`06_community_voice.md`).
- Review-mining dataset: iOS US written reviews average 3.69 over the last 90 days (n=339) against 4.81 all-time; Play US 2.97 over twelve months (n=742), 44% one or two stars; the developer replies to 91.8% of Play reviews.
- Latest 50 US reviews (25 Nov–9 Dec 2026): 14 are one or two stars; paywall and billing lead.
- The AI coach divides users. Favourable: "Good use of ai … Per exercise messaging on why the ai has scheduled what it did" (2 Sep 2026). Critical: "Had the 'AI Coach' just suggest I jump an excercise from last week by an extra 40 lbs" (1 Oct 2026); "Too much AI nonsense now … My workouts are no longer appropriately calibrated" (26 Nov 2026); "The coach beta … cannot adapt mid workout" (9 Dec 2026); "I don't personally find much value in the new AI features, and I wish it worked with Garmin" (5 Dec 2026). Among 22 reviews since June 2026 that mention it, about 11 are critical and 6 favourable (my reading). A daily rating prompt also draws one-star protests (29 Sep 2026) [UR, review corpus].
- My reading of the listing: the strongest search footprint in the category and an App Store Editors' Note, but release notes that tell users nothing.

**Threat and lesson.** The incumbent to beat on iOS search and the proof that a generator can reach about $38M ARR without a free tier. Its exposed flanks are Android quality, billing trust, opacity about what changed, and an AI coach that part of its core base wants to switch off. Lesson: keep the generated-session loop fast and predictable, make AI additions optional, and say what each release changes.

---

### 2. FitnessAI

**What it is and who it is for.** An algorithmic planner that sets sets, reps and weight for each exercise at each workout, for gym and home lifters who want simple guidance. Listing: "Fitness AI Gym Workout Planner — Personal Trainer: Muscle Coach" [SR, [App Store](https://apps.apple.com/us/app/id1446224156)].

**Value proposition as stated.** "Based on 5.9M workouts, our innovative algorithm is sure to out-perform any human personal trainer" (listing); "Built on 100M+ training sessions from real lifters" and "AI-driven progressive overload that adjusts in real time" [CS, [fitnessai.com](https://www.fitnessai.com/)].

**Platforms.** iPhone and Apple Watch; Android since 19 Nov 2024, published under the developer name "appexgroup" (legal name Appex Group) [SR, [Google Play](https://play.google.com/store/apps/details?id=com.fitnessai.android)].

**How the plan is generated and adapted.**
- *Inputs*: the site lists equipment and schedule (sessions of 5 to 30 minutes); onboarding questions are not published.
- *Method*: an algorithm trained on logged workouts — originally the founder's Lift Log dataset of 40,000 users and 6 million workouts [PR, [TechCrunch, 13 Mar 2020](https://techcrunch.com/2020/03/13/fitnessai-races-past-1m-arr-heading-into-yc-demo-day)]. It "automatically optimizes weight lifting sets, reps and weights for each exercise every time you work out", with "high rep modes" and "adaptive recovery" [CS].
- *Deloads and effort feedback*: not mentioned. *Chat*: none. Extras: 3D BodyScan, achievements, time-based exercises.
- *User control*: custom routines exist; the 2 Dec 2026 release restored custom routines that the previous update had replaced with a "3 Day Classic" template [SR, version history].

**Pricing and free tier.** US: weekly $3.99; monthly $19.99 (also $14.99, $9.99); quarterly $44.99 (also $24.99); annual $89.99 (also $59.99). AU: weekly A$6.49; monthly A$29.99 (also A$14.99); annual A$149.99 (also A$90.99) [SR; plan lengths inferred from product names]. Hard paywall: onboarding and a preview, then a trial or subscription ([RevenueCat](https://www.revenuecat.com/blog/growth/hard-paywall-vs-soft-paywall/), via `04_pricing_monetization_paywalls.md`). Web sign-up runs through a Superwall-hosted funnel [CS, site links]. Reviewers mention a "free 3 day trial" (25 Aug 2026) [UR].

**Scale.** App Store: 56,041 US ratings, 4.70; AU 1,711; GB 3,253; no chart position on 11 Dec 2026; first ten for 10 US terms, including #1 "ai fitness coach", #2 "ai workout", #3 "ai personal trainer" [SR]. Google Play: 98,836 installs, 1,377 ratings, 4.49 [SR]. Company-stated: 5M+ downloads, 100M+ workouts, 500K+ active users (period undefined) [CS]. Third-party revenue estimate: not found.

**Company.** FitnessAI Inc. is the App Store seller. Founded 2019 by Jake Mor, Y Combinator W20; over $100K MRR by March 2020; revenue fell about 80% when gyms closed (`11_founder_stories_build_lessons.md`). Mor says he later sold it at about 4x EBITDA with around $4M ARR, for $3–4M; the buyer is not named and the year is not stated [CS via [Latka, 16 Jun 2025](https://getlatka.com/blog/superwall-revenue-ceo)]. Y Combinator lists it as "Acquired", team size 1 (`05_companies_funding_ma.md`). The same App Store developer name now also carries StepBet, DietBet and Athli [SR, `ios/ios_universe.csv`], which points to a portfolio operator [INF].

**Growth.** Founder era: paid social with annual plans only ("you can't make it in the ad world unless you're on annual plans"), price tests from $35 to $90 a year, hard paywall (`11_founder_stories_build_lessons.md`). Now: AI-keyword search positions, a web funnel, and aggressive rating prompts — "It asks every time after I log a workout" (23 Oct 2026) [UR].

**Trajectory 2025–2026.** Actively shipped: redesigned Progress tab (12 Aug 2026), Achievements (31 Aug), Light Mode and richer Live Activities (9 Oct), typo-tolerant exercise search (13 Oct), time-based exercises (28 Nov) [SR]. Sentiment is poor: written reviews average 2.69 over twelve months (n=81) (review-mining dataset).

**Strengths and weaknesses.** Strengths: simple set-by-set guidance, strong "AI" search terms, steady 2026 releases. Weaknesses: 26 of the latest 50 US reviews (1 Apr–1 Dec 2026) are one or two stars, 18 of them about billing or cancellation — "I deleted my account and I keep getting charged" (5 Nov 2026) — plus a body scan that "quit working" (30 Oct 2026) [UR]. Roundups do not list it (`expert/roundup_log.csv`).

**Threat and lesson.** A harvested asset, not an innovator; it still occupies the "AI" search terms an entrant would want. Lesson: hard paywalls and weekly plans lift revenue, and cancellation friction and review nagging then show up in every recent review.

---

### 3. SmartGym

**What it is and who it is for.** A workout manager for Apple devices — routines, logging, HIIT, analytics — with "Smart Trainer", which builds and adjusts routines. It serves beginners through experienced lifters and has plans for personal trainers managing students. Listing: "SmartGym: Gym & Home Workouts — HIIT, Home, Gym Weight Lifting" [SR, [App Store](https://apps.apple.com/us/app/id922744883)].

**Value proposition as stated.** "Your ultimate gym companion"; "It's like having a Personal Trainer and a Motivator in your pocket or wrist"; Apple Watch App of the Year 2023, Apple Design Award finalist 2024 [CS, listing and [site](https://smartgymapp.com/); awards confirmed in `07_expert_reviews_awards.md`].

**Platforms.** iPhone, iPad, Mac and a standalone Apple Watch app. Not on Google Play (a Play search on 11 Dec 2026 returned no SmartGym listing).

**How the plan is generated and adapted.**
- *Inputs*: goals, equipment (up to five equipment lists, including which weights the user owns), target muscles, session length, frequency, experience level [CS, [features page](https://smartgymapp.com/features)].
- *Method*: after each session Smart Trainer "learns, adjusting weights, reps, and exercises based on your actual performance". At a "transition point" — a plateau, the end of a block, a change of goal — it "rewrites the entire program". The site says it follows periodisation models recommended by the NSCA and ACSM [CS].
- *Feedback*: an effort rating after each workout feeds training load; muscle fatigue is tracked [CS].
- *Language models*: since iOS 26 (Sep 2025) Apple's on-device model turns pasted text into routines and answers exercise questions [PR, [9to5Mac, 15 Sep 2025](https://9to5mac.com/2025/09/15/smart-gym-apple-intelligence-ios-26/)]. SmartGym 8 (16 Sep 2026) added "SmartGym Intelligence" — private-cloud processing, off by default — for creating a full workout from a description, on iPhone or directly on Apple Watch, plus deep Siri AI integration [SR, version history].
- *User control*: complete; it is a manual routine builder first. Whether Smart Trainer's automatic changes can be rejected is not stated.

**Pricing and free tier.** Free: 2 routines, 3 workouts of history, 2 measurements, 250 exercises. Premium+ $9.99 a month or $59.99 a year; Family Premium+ $16.99 or $99.99 for up to six people; trainer plans from $14.99 a month for ten students; 7-day trial; no lifetime [CS, [pricing page](https://smartgymapp.com/pricing), dated October 2026]. A discontinued "User Account" tier ($6.99 / $39.99) remains in the purchase list and excludes Smart Trainer [SR]. AU: Premium+ A$14.99 / A$89.99; Family A$24.99 / A$149.99 [SR].

**Scale.** 35,290 US ratings, 4.70; AU 1,283; GB 2,440; CA 2,150; first ten for 8 US terms [SR]. Company-stated: "70,000+ five-star reviews", "#1 Health & Fitness app in over 30 countries" [CS]. Third-party: $100K-a-month band, 50K+ downloads band (Adapty) [TP, `market/adapty_paywall_library_hf_revenue_bands_2026-12.csv`].

**Company.** SmartGym Services LLC; CEO Matt Abras; headquarters, team size and funding not found; the pricing page says part of revenue goes to a non-profit in Angola [CS].

**Growth.** Being first with each Apple platform feature and earning Apple's editorial attention: Apple Newsroom's Foundation Models showcase, Editors' Choice, support for the foldable iPhone Duo (18 Nov 2026), an in-app "2026 Year In Review" event [SR/CS].

**Trajectory 2025–2026.** Large releases about every two months: third-party workouts and Strava (16 Feb 2026), stretch suggestions, routine segments and training load (12 Apr), a new set-logging screen and custom keyboard (23 Jul), SmartGym 8 (16 Sep), iPhone Duo (18 Nov), Year in Review (10 Dec) [SR].

**Strengths and weaknesses.** Strengths: deepest Apple integration in the set, a light privacy label (only usage data and diagnostics, not linked to the user), a family plan, a low price. Weaknesses: Apple-only; 12 of the latest 50 US reviews (12 Oct–9 Dec 2026) are one or two stars — "All workout data prior to February 2026 disappeared" (8 Dec), watch sync failures (25 Nov), "no option for rate of perceived exertion (RPE) or reps in reserve" (27 Nov) [UR]. Version 8.1.2 averages 2.93 across 15 written reviews (review-mining dataset).

**Threat and lesson.** The strongest Apple-native tracker with planning attached, at a price below every generator. Lesson: platform-feature speed buys editorial placement that paid acquisition cannot, and private on-device AI is a selling point; data loss undoes both.

---

### 4. Zing AI (Zing Coach)

**What it is and who it is for.** An "AI Coach" for home and gym training aimed at beginners and returners: personalised plans, a chat coach, camera-based form tracking and a body scan. Listing: "Zing AI: Home & Gym Workouts — Fitness Tracker & Planner" [SR, [App Store](https://apps.apple.com/us/app/id1552207792)].

**Value proposition as stated.** "AI-powered, personalized workouts designed by top health and fitness experts"; the coach "checks in daily about your energy levels, mood, and sleep, adjusting your workout plan in real-time" [CS, listing].

**Platforms.** iPhone and Apple Watch; Android since 9 Jun 2023 [SR].

**How the plan is generated and adapted.**
- *Inputs*: body data, fitness background, lifestyle; an optional Fitness Test and Flexibility Test; an AI Body Scan from phone photos (body fat, lean mass) [CS, listing].
- *Method*: a "proprietary AI model" that adjusts to goals, energy, recovery and available time [CS, [Les Mills, 25 Mar 2026](https://www.lesmills.com/articles/zing-coach-integrates-les-mills-workouts-to-help-users-unlock-the-omnifitness-effect)]. Workouts are drawn from almost 500 exercises; muscle fatigue is tracked; a Strength Score sets targets.
- *Feedback*: daily check-ins on energy, mood and sleep. *Deloads*: not found.
- *Chat*: yes, with four coach personalities since 25 Aug 2025 [SR, version history]. *Camera*: "Zing Vision" tracks movement and gives technique feedback.
- *User control*: a custom workout builder and renaming of saved workouts.

**Pricing and free tier.** In-app products are nearly all named "Zing Premium": US $18.99, $29.99 (three months), $39.99, $59.99; Body Scan Report $19.99. AU: A$29.99, A$49.99 (three months), A$59.99, A$99.99; Body Scan A$29.99 [SR]. Press in 2024 gave $18.99 a month or $59.99 a year (`founders/disclosed_figures.csv`). Free tier and trial: not found. Some plans are billed outside the stores (`05_companies_funding_ma.md`).

**Scale.** App Store: 30,782 US ratings, 4.77; AU 1,718; GB 3,496; #2 "ai personal trainer", #3 "ai fitness coach", #4 "ai workout" [SR]. Google Play: 619,694 installs, 8,635 ratings, 4.70 [SR]. Company-stated: "over a million users" (listing); "Built on 7.5M+ real workouts from 850,000+ paying users" ([partner page](https://partner.zing.coach/), 11 Dec 2026); "62% of Zing Coach users train in the gym" (Les Mills, Mar 2026). A former growth lead describes "$0 to $3.5M/mo" (practitioner claim, unconfirmed; `aso/growth_case_study_log.csv`).

**Company.** Zing Coach Inc.; backed by Palta; $10M Series A in equity and debt, June 2024 (Zubr Capital, Triple Point Capital); bought Zenia in February 2024 (`05_companies_funding_ma.md`). Press in 2024 named Tanya Parfenyuk as co-founder and CEO; 2026 announcements quote Anton Marchanka as CEO [PR]. Headcount not found.

**Growth.** Paid web-to-app funnels built the base. In 2026 the emphasis moved to partners: Les Mills content inside the app (25 Mar 2026); New York Sports Club's "MYCO" coach "powered by Zing Coach", offered to members with a 30-day free trial [PR, [Health & Fitness Association, 13 Apr 2026](https://www.healthandfitness.org/zing-coach-and-new-york-sports-club-partner-to-shape-the-future-of-health-club-member-experience/)]; Paris Saint-Germain content (16 Nov 2026). The company domain now opens on "AI Fitness Coaching for Gyms and Apps" [CS].

**Trajectory 2025–2026.** Eighteen iOS releases in twelve months, few with substance: coach personalities (Aug 2025), Les Mills library of 19 programmes and 200+ workouts (16 Mar 2026), "PSG Inside" videos (16 Nov 2026) [SR]. The consumer app is maintained; investment is going into content partnerships and the gym channel [INF].

**Strengths and weaknesses.** Strengths: TechRadar's top overall pick in 2025 (search summary only, `07_expert_reviews_awards.md`); one of the milder written-review profiles — 12-month average 4.04 on iOS (n=150) (review-mining dataset). Weaknesses: Trustpilot 3.5 from 381 reviews, 32% one-star, on unexpected renewals (`05_companies_funding_ma.md`); camera feedback narrower than advertised — "the live stick-figure overlay is only active during the baseline assessment" (9 Sep 2026); "Half of the gym equipment does not exist here" (22 Sep 2026); body scan failures (10 Oct 2026) [UR]. Play written reviews average 3.69 (n=70).

**Threat and lesson.** Less a store rival than a sign of where coaching software is sold next: through gyms and brands. Lesson: an entrant aimed at gym-goers should expect operators to offer members a branded AI coach, and should not advertise camera features it only partly delivers.

---

### 5. Freeletics

**What it is and who it is for.** The largest European training app: bodyweight HIIT at its core, now with weights, gym machines, running and a nutrition add-on, organised as "Training Journeys" run by an "AI Coach". Listing: "Freeletics: Workouts & Fitness — Home & Gym AI Coach, Planner" [SR, [App Store](https://apps.apple.com/us/app/id654810212)].

**Value proposition as stated.** "Europe's #1 fitness app"; "Your AI Coach customizes each workout to your fitness level, adjusting in real time based on your feedback"; "a community of 60 million athletes"; 30 training journeys, 700+ exercises [CS, listing].

**Platforms.** iPhone, iPad, Apple Watch; Android (the Play listing carries the "Contains ads" badge) [SR].

**How the plan is generated and adapted.**
- *Inputs*: gender, age, goals, preferred training methods, then the chosen journey [CS, [Freeletics blog](https://www.freeletics.com/en/blog/posts/how-freeletics-coach-gets-you/), undated, "3 years ago"].
- *Method*: "human-augmented AI" drawing on "insights from millions of users"; a Daily Athlete Score uses "over 100 data points" from the past 90 days [CS, same].
- *Feedback*: the user rates each workout's intensity (an RPE-style scale) and their own technique [CS].
- *Adaptation*: "Adapt Session" rebuilds a workout for limited time, space or equipment. *Load recommendations for gym work*: not found. *Deloads*: not found.
- *Chat*: Coach+, a conversational pilot in English; a beta tester reports it cannot apply changes to the plan (`tech/ai_feature_table.csv`).

**Pricing and free tier.** Free version: 34 bodyweight workouts and 100+ exercises. No free trial; 14-day money-back guarantee. The Coach is sold in multi-month terms: US $34.99, $59.99 and $74.99–79.99; Training and Nutrition bundle $49.99 and $89.99. AU: A$54.99, A$82.99–89.99, A$119.99–124.99; six-month bundle A$134.99 [SR; term lengths inferred, `pricing/pricing_matrix.csv`].

**Scale.** App Store: 22,302 US ratings, 4.64; Germany 53,163; GB 10,651; AU 3,675; German grossing #19 [SR; DE count from an iTunes lookup, 11 Dec 2026]. Google Play: 38,930,465 installs, 260,917 ratings, 4.13; German grossing #13 [SR]. Company-stated: 60M+ users. Third-party: $100K-a-month band (Adapty); revenue EUR 10–50M in FY2022 (Tracxn) (`market/per_app_figures.csv`, `companies/company_table.csv`).

**Company.** Freeletics GmbH, Munich; founded 2013; $45M Series A (2018) and $25M Series B (2020); 127 staff at the end of 2022 [TP] (`05_companies_funding_ma.md`).

**Growth.** Brand and community from a 2013 YouTube launch; affiliates are its third web channel; bundle promotions with other apps — reviewers cite an Instagram "7-for-1 bundle" (15 Jun 2026) [UR] (`10_aso_growth_marketing.md`).

**Trajectory 2025–2026.** A release nearly every week, none with informative notes; no funding or product announcement found for 2025–2026; the blog publishes training articles, not product news [SR/CS]. Play written reviews average 2.53 over the last 90 days (n=45), down 0.54 on the prior nine months (review-mining dataset).

**Strengths and weaknesses.** Strengths: brand, community, breadth; "best for bodyweight training" and "best for outdoors" in roundups (`expert/roundup_log.csv`). Weaknesses: 19 of the latest 50 US reviews (Jun 2025–Nov 2026) are one or two stars — bundle promotions not honoured, "A Cash Grab with a Predatory Cancellation Process" (15 Sep 2026) [UR]; one of the heaviest tracking labels in the set (purchases, location, contact info, identifiers, usage data) [SR]; replies to 6.2% of Play reviews.

**Threat and lesson.** Low direct threat for gym lifting; it shows that an "AI Coach" label from 2013-era algorithms still sells in Europe. Lesson: multi-month prepaid terms raise cash per sale and raise refund anger with it.

---

### 6. GymStreak

**What it is and who it is for.** An "AI Personal Trainer" that pairs a generated weekly plan with photo-based calorie and macro logging and a chat coach called Spot. It targets beginners who want one app for training and food. Listing: "GymStreak: AI Personal Trainer — Fitness Planner, Macro Counter" [SR, [App Store](https://apps.apple.com/us/app/id1371187280)].

**Value proposition as stated.** "Personalized training at a fraction of traditional personal trainer costs"; "Simply photograph your meals and let our AI provide accurate macro and calorie counts" [CS, listing].

**Platforms.** iPhone and Apple Watch; Android, where the listing mentions "Wear OS & Widget Integration" [SR].

**How the plan is generated and adapted.**
- *Inputs*: a short chat on goal, training days, session length and equipment; since 18 Apr 2026 visual equipment and injury pickers and a choice of trainer personality [CS, [gymstreak.com](https://gymstreak.com/); SR, version history].
- *Output*: a weekly plan with training days, target muscles per session and a daily calorie and macro target [CS].
- *Method*: an LLM-style coach. Spot "takes typed or voice input", "builds and edits workouts, suggests your next weights, flags plateaus, and logs meals from a photo" [CS, [about page](https://gymstreak.com/about)]. The underlying model is not named. Release notes speak of "fallback handling for network and model errors" (6 May 2026) [SR].
- *Progression*: "Weight Progression Control: Toggle auto weight increases on/off per plan" (26 Mar 2026) [SR]. *Deloads*: not found.
- *User control*: ask the coach "to change specific exercises, adjust intensity, or swap equipment" (13 Apr 2026); swap and shuffle during a workout; custom exercises [SR].

**Pricing and free tier.** Free: answer the setup questions, see the plan, browse exercises, track body stats. Premium is required to log workouts, use the coach and log food [CS, site]. Product names do not state durations: US $9.99, $13.49, $19.99, $21.49, $29.99, $59.99, $76.99, $100.99, and a "GymStreak Forever Plan" at $22.99; AU A$14.99 to A$154.99 [SR, `pricing/pricing_matrix.csv`]. Trial: not found. Google Play item range $6.49–99.99 [SR].

**Scale.** App Store: 15,903 US ratings, 4.70; GB 5,118; AU 1,628; #4 for "ai personal trainer" [SR]. Company-stated: "4.7 from 74k ratings on the App Store worldwide" (29 Sep 2026). Google Play: 594,200 installs, 9,568 ratings, 4.29 [SR]. Users, revenue and third-party estimates: not found.

**Company.** GymStreak Ltd, United Kingdom (`05_companies_funding_ma.md`); founders, headcount and funding not found. The same publisher released "GymLevels: Ranked Gym Workouts" on 26 Feb 2026 (696 US ratings, last updated 4 Dec 2026) [SR, `ios/ios_universe.csv`].

**Growth.** Store search on "AI personal trainer"; an SEO site with exercise pages, tools and a coach blog [CS]. Paid channels: not found.

**Trajectory 2025–2026.** A Gym Ranking System (20 Jan 2026), then fourteen releases from 17 March to 27 August 2026 that mostly repair the AI features — "Fixed assistant hangs and clearer AI error messages" (28 Apr), "Improved AI coach reliability" (6 May), "Fixed an issue that could prevent the app from opening" (19 Aug). **No release on either store since 27 Aug 2026 (106 days)**, while GymLevels kept shipping [SR]. Momentum is down.

**Strengths and weaknesses.** Strengths: training and nutrition in one subscription; conversational setup; a high all-time rating. Weaknesses: the recent record. Google Play written reviews average 1.63 over twelve months (n=131), with January 2026 at 1.51 (n=39); the developer has replied to 0.2% of Play reviews (review-mining dataset). Of the latest 50 US App Store reviews, 31 are one or two stars: "The workouts are terrible. They include … exercises for equipment you don't put down that you have" (22 Jul 2026); "it freezes, and other times it just shuts down entirely" (19 Jun 2026); "Just use free ai" (17 May 2026) [UR]. On iOS 27.6% of five-star reviews are three words or fewer (review-mining dataset).

**Threat and lesson.** A fading competitor and a cautionary one. Lesson: putting the plan in an LLM's hands makes reliability the product, and charging to log a workout removes the reason to stay when the coach misfires.

---

### 7. Gravl

**What it is and who it is for.** A strength-training planner whose pitch is one sentence: it "tells you exactly how much weight to lift next time". It serves gym lifters from beginner to intermediate who want progressive overload handled for them, on either phone platform and on the wrist. Listing: "Gravl: AI Personal Trainer — Progressive Overload Tracker" [SR, [App Store](https://apps.apple.com/us/app/id6450921637)].

**Value proposition as stated.** "Built around your gym, not a generic template": the plan accounts for "the equipment you own, which muscles are still recovering, what you trained last session, and which lifts you've neglected" [CS, listing].

**Platforms.** iPhone with a standalone Apple Watch app; Android with a standalone Wear OS app and tiles; Garmin watch logging (11 Jul 2026); sync with Apple Health, Health Connect, Garmin and Strava; web checkout; a REST API with OAuth and a hosted MCP server that can read data and log workouts [SR, listings; CS, [gravl.ai/llms.txt](https://gravl.ai/llms.txt)].

**How the plan is generated and adapted.** Gravl's own post describes a rule-based pipeline and never uses the words "AI", "machine learning" or "LLM" [CS, ["Inside the Gravl algorithm", 16 Jul 2026](https://gravl.ai/blog/how-gravl-algorithm-works)]:
- *Inputs*: experience level (used only until the first logged session of each exercise), goal, split (push/pull/legs, upper/lower, full body, custom, or "Recovered muscles"), gym profile and equipment, session length, focused and excluded muscles.
- *Exercise choice*: equipment is a hard filter; candidates are ranked "by importance and your history" and picked "with a controlled amount of randomness"; near-identical variants are kept out of the same session; compounds go first.
- *Loads*: every logged set updates an estimated one-rep max, and prescriptions work backwards from it. Later slots in a session are discounted for fatigue ("about 7% less in the second slot"). Weights snap to loadable values.
- *Feedback*: after each exercise the user rates it Easy, Ideal or Hard — "the steering wheel for everything that follows". Hard means climb a rep ladder (8-7-6 to 8-8-8) before the weight steps up; Ideal nudges the estimate; Easy triggers "one decisive jump"; no rating is treated as Hard. The estimate "never rises more than about 10% in a single session".
- *Recovery and transfer*: progress is tracked per muscle; variants transfer "at about 90%", other same-muscle work at about half; after two weeks without training a muscle, targets ease by about 1% a week.
- *Deloads*: user-scheduled. The user adds a "Deload Period" with start date, end date and intensity; the help centre suggests one every four to eight weeks; deload sessions are excluded from all progression maths [CS, [help centre, updated 7 Aug 2026](https://gravl.ai/help/deload-weeks-everything-you-need-to-know)].
- *2026 additions*: Injuries (24 Aug), a reason shown for every target weight (18 Aug), Readiness from sleep, HRV and resting heart rate (8 Nov) [SR, version history].
- *Where real AI is used*: creating exercises from a photo or social link, reading machine weight ranges from a photo, summaries of finished workouts, technique analysis [SR/CS].
- *User control*: goal, split, muscles, duration, equipment, warm-ups and rest; the estimated one-rep max can be edited per exercise; an Insights sheet shows the data behind each weight [CS].

**Pricing and free tier.**

| Storefront | Monthly | Three months | Annual |
|---|---|---|---|
| US | $14.99 | $34.99 | $79.99 (variants $59.99, $89.99) |
| AU | A$22.99 | A$59.99 | A$119.99 (variant A$89.99) |
| GB | £14.99 | £34.99 | £69.99 |

[SR, 11 Dec 2026.] "Before subscribing you can log 3 workouts for free, or 5 if you are in South America" [CS, [help centre](https://gravl.ai/help/managing-your-subscription)]. A Lifetime plan and a Workouts-plus-Macros bundle are sold only through the website, with the price shown after sign-in [CS, [help centre, updated 27 Oct 2026](https://gravl.ai/help/gravl-lifetime-plan)]. The founder describes a paywall placed before sign-in (`11_founder_stories_build_lessons.md`).

**Scale.**
- App Store: 6,928 US ratings, 4.90; AU 449; Brazil 2,811; US grossing #52, CA #53, AU #61, GB #70 [SR].
- Google Play: 1,521,572 installs, 18,788 ratings, 4.87; US grossing #12 and free #76; AU grossing #13 and free #36; GB grossing #24; second for "ai personal trainer", third for "personal trainer", fifth under the search "fitbod" [SR].
- Company-stated: "Over a million people train with Gravl"; founder-stated "over 440K" revenue in a month from 70,000 subscribers (Nov 2025) (`founders/disclosed_figures.csv`).
- Third-party: about $100K a month on iOS (Adapty, Oct 2026) — the gap to the founder's figure is discussed in `11_founder_stories_build_lessons.md`.

**Company.** GAINS COACH PTY LTD, Australia (developer name GAINS AI); founded 2023 by Julian Gargicevich and two co-founders from a games-marketing agency; 13–14 people including contractors; $310K raised (PitchBook) [CS/TP] (`05_companies_funding_ma.md`, `11_founder_stories_build_lessons.md`). City not found; the About page says it "is still being written".

**Growth.** A Reddit build story (about 300,000 impressions, first few thousand users); Meta and TikTok ads at about a third of revenue; a paid creator programme in which Gravl edits creators' raw clips; eight languages, with Spanish chosen for cheap Latin American acquisition; web checkout; comparison pages ("Gravl vs Fitbod", 28 Jul 2026; "Best Fitbod alternatives", 30 Nov 2026) (`10_aso_growth_marketing.md`, `11_founder_stories_build_lessons.md`; [blog index](https://gravl.ai/blog)).

**Trajectory 2025–2026.** Twenty-five iOS releases between 4 May and 26 Nov 2026, each with specific notes: new onboarding with gym lookup (23 May), share editor and AI workout summaries (12 Jun), Garmin and Levels (11 Jul), custom equipment and offline videos (29 Jul), deload information (7 Aug), reasons for target weights (18 Aug), Injuries and monthly review (24 Aug), Workout Focus, rebuilt Watch app and creator plans (26 Sep), Readiness and friend groups (8 Nov) [SR]. Momentum is up: written reviews average 4.21 on iOS and 4.26 on Play over the last 90 days, both above the prior nine months (review-mining dataset).

**Strengths and weaknesses.** Strengths: the clearest account of its own method in the segment; wearable coverage; openness; a 4.9 rating. Weaknesses in the latest 50 US reviews (8 one or two stars): equipment coverage — "Wondering where a lot of planet fitness equipment is" (11 Oct 2026); exercise repeats in the recovery split — "it keeps recommending exercises I JUST did the day before … It's literally the reason I moved away from Fitbod" (12 Oct 2026); bugs after updates (24 Nov 2026) [UR]. Roundups have not yet picked it up (`expert/roundup_log.csv`). No permanent free tier.

**Threat and lesson.** The most direct and fastest-improving rival for a new gym app, and Australian. Lesson: an explainable rule engine with a three-level effort rating is enough to out-rate "AI" incumbents; the moat is distribution — paid creators, localisation, web checkout — plus watch and API coverage.

---

### 8. Planfit

**What it is and who it is for.** A gym planner from South Korea for people who "know your way around the machines, but your progress has plateaued". It gives a free plan, log and machine guide, and sells real-time coaching and analysis. Listing: "Planfit - Gym Workout Planner — Personal Trainer Fitness Plans" [SR, [App Store](https://apps.apple.com/us/app/id1511876936)].

**Value proposition as stated.** "Stop guessing your workout"; "Powered by 80 million+ gym workout data points, our planner creates a personalized workout plan tailored to your strength, goals, and even the equipment available at your gym" [CS, listing].

**Platforms.** iPhone, iPad, Apple Watch; Android, ad-supported [SR].

**How the plan is generated and adapted.**
- *Inputs*: fitness level, goals, available equipment or gym, schedule [CS, [planfit.ai](https://planfit.ai/)].
- *Method*: "AI-powered"; the model is not described. The company cites its logged-workout data and a map of "245,000+ gyms" and "9M+ pieces of equipment" so that plans "match what your gym actually has" [CS, [about page](https://planfit.ai/en/about)].
- *Loads*: "calculates the precise weight and repetitions"; the plan "adapts to your schedule and progress"; a long-term view maps the weeks ahead [CS, listing].
- *In the gym*: instant alternative when a machine is busy; rest timers that adjust to intensity; voice and video coaching (premium) [CS].
- *Recovery*: muscle recovery tracking (premium). *Effort feedback, deloads*: not found.

**Pricing and free tier.** Free "for a lifetime": personalised plan with reps and weights, machine guide, log, community. Premium, with a 7-day trial: real-time coach, recovery and performance analysis, Apple Watch [CS, listing]. US $11.99–14.99 a month, $79.99–89.99 a year, student annual $79.99; AU A$14.99–21.99 a month, A$99.99–131.99 a year [SR]. Products named "Plan A" to "Plan E" indicate live price tests (`04_pricing_monetization_paywalls.md`). Google Play item range $5.00–159.99 [SR].

**Scale.** App Store: 8,656 US ratings, 4.76; South Korea 30,223 (4.73); AU 1,120; GB 1,556; no first-ten US search position (best: #13 "gym planner") [SR; KR from an iTunes lookup]. Google Play: 1,429,723 installs, 27,725 ratings, 4.71; US grossing #167; first ten for 6 US terms [SR]. Company-stated: 4M+ users; "16M+ workouts logged" and "87M+ exercises logged" on the about page, though the home page says "Over 87 million workouts logged" — the two do not agree [CS]. Third-party: about $200K a month (Adapty, Sep 2026) (`market/per_app_figures.csv`).

**Company.** Planfit Inc., South Korea; founded June 2021 by Hyeonwoo Baek (first app version May 2020); KRW 300M seed from Springcamp; cumulative revenue KRW 2.7B to November 2024, 40% from abroad; head coach holds NSCA-CPT [CS/PR] (`05_companies_funding_ma.md`; about page).

**Growth.** A free core product; programmatic web pages (exercises, workouts, "AI workout generator", tools); App of the Day in 114 storefronts in 2024 [CS]; continuous price testing.

**Trajectory 2025–2026.** Twenty-five iOS releases since 14 Sep 2026 — more than two a week — with the same boilerplate note [SR]. No product or funding announcement found for 2026.

**Strengths and weaknesses.** Strengths: a usable free tier, equipment mapping, beginner-friendly machine guides, 96.4% reply rate on Play (review-mining dataset). Weaknesses: 20 of the latest 50 US reviews (Aug 2025–Nov 2026) are one or two stars — "I was charged for the subscription before the trial ended" (16 Sep 2026), repeated rating prompts (3 Aug 2026), onboarding that froze (1 Jun 2026) [UR]. Written reviews average 3.31 on iOS over twelve months (n=39).

**Threat and lesson.** A revenue-funded free alternative with real scale in Korea and little US search presence. Lesson: gym-specific equipment data is a defensible asset, and a free plan with paid live coaching is a workable split.

---

### 9. BodBot

**What it is and who it is for.** One of the oldest "AI personal trainer" products (iOS since 2012): workouts and nutrition planned around goals, equipment, schedule, assessments and daily activity. It is far larger on Android. Listing: "BodBot AI Workout Planner — Gym & Home Personal Trainer" [SR, [App Store](https://apps.apple.com/us/app/id539362759)].

**Value proposition as stated.** "Better AI, Better Workouts"; "Your training plan intelligently adjusts reps, sets, weight, and intensity"; "if you miss a session or add extra activity, your plan will automatically update" [CS, listing].

**Platforms.** Web app, iPhone, iPad, Apple Watch, Android; Fitbit integration [CS, [bodbot.com](https://www.bodbot.com/)].

**How the plan is generated and adapted.**
- *Inputs*: goals, biometrics, lifestyle, equipment, schedule; wearable data on movement, sleep and heart rate; strength and flexibility tests "designed to identify imbalances" [CS, site and [help page](https://www.bodbot.com/Help.html)].
- *Method*: "BodBot's algorithm is based on cutting edge research and tried-and-true techniques" and "greatly prefers compound exercises" [CS]. The engine type is not disclosed.
- *Adaptation*: adjusts for missed workouts, extra activity, soreness, sleep and stress; "joint controls" train around a joint [CS].
- *Sensing added in 2026*: Apple Watch motion-based rep-level feedback (4 Jan), a camera Posture Scanner (3 May), Camera Workout Mode in beta that "counts reps, tracks sets, and coaches your form" (8 Sep) [SR, version history].
- *Language models*: "BodBot Signal", an adviser across workouts, sleep, nutrition and health data (24 Jan 2026); "BodBot Insights is now powered by BodBot Frontier" (19 Mar 2026) [SR].
- *User control*: pin exercises, exclude exercises, edit reps and weight; the help page says exercises and sets cannot be added in the mobile app [CS].
- *What users say*: "AI non-existant, just algorithms" (6 Nov 2025) [UR].

**Pricing and free tier.** A free tier exists ("keep a strong free service tier"); BodBot Plus is $19.99 a month, $29.99 for three months, $59.99 a year, with sale products at $29.99–44.99. AU: A$24.99, A$39.99, A$69.99 [SR/CS]. Google Play item range $9.99–249.99 [SR]. Trial: not found.

**Scale.** App Store: 2,913 US ratings, 4.76; 33 languages [SR]. Google Play: 12,547,144 installs, 75,615 ratings, 4.53; first for "ai workout", "ai personal trainer" and "ai fitness coach"; fourth under the search "fitbod"; first ten for 8 US and 10 AU terms [SR]. Company-stated: "Powering over 5 million people". Revenue: not found.

**Company.** BodBot LLC; co-founders Edward Laux and Sergio Prado; location, headcount and funding not found [CS, [about page](https://www.bodbot.com/About.html)].

**Growth.** Google Play search on "AI" terms; long tenure; wide localisation. Paid channels: not found.

**Trajectory 2025–2026.** Seventeen iOS releases in twelve months, with the sensing and LLM features above and Live Workout on the lock screen (7 Nov 2026) [SR]. Play written reviews run at about 49 a month and average 4.0 over 90 days (n=123), but 36.9% of five-star reviews there are three words or fewer (review-mining dataset).

**Strengths and weaknesses.** Strengths: assessment depth, adaptation to missed sessions, Android reach, a free tier. Weaknesses: set-up burden — "Do not expect to start using this for the first time in the gym. The app requires a LOT of familiarization" (28 Jan 2026); nutrition logging (19 May 2026); 16 of the latest 50 US reviews are one or two stars [UR].

**Threat and lesson.** The app to displace on Google Play search, with little brand strength on iOS. Lesson: Android "AI workout" terms are held by a 2016-era product, and deep personalisation costs users their first session.

---

### 10. Dr. Muscle

**What it is and who it is for.** A hypertrophy and strength coach built by an exercise scientist, for committed lifters, with heavy use of training-science vocabulary; its listing leads with an older lifter's testimonial ("Stronger at 58 than I was at 27"). Listing: "Dr. Muscle AI Personal Trainer — Get in shape. Faster. With AI." [SR, [App Store](https://apps.apple.com/us/app/id1073943857)].

**Value proposition as stated.** "The World's First AI 'Pocket Personal Trainer'"; "Imagine ChatGPT, but for fitness"; "every time you complete a set, your program updates automatically" [CS, [dr-muscle.com](https://dr-muscle.com/), listing].

**Platforms.** iPhone, iPad, Android, web app; Apple Watch and Garmin Connect integrations marked "Beta" [CS, [offer page](https://dr-muscle.com/discount)].

**How the plan is generated and adapted.**
- *Inputs*: "a custom program in 5 minutes based on your age, goals, and experience" [CS, listing].
- *Method*: automation of named training methods — daily undulating periodisation, rest-pause sets, back-off sets, reps in reserve ("RIR-based RPE"), "and 18 more" [CS].
- *Deloads*: automatic — "When the weights get too heavy, it deloads your weights automatically" [CS, listing testimonial].
- *Chat*: AI Chat, AI workout analysis and AI progress reports, with "human review of AI chat answers within one business day" [CS, offer page].
- *User control*: add own exercises and workouts, customise reps, sets and rest; "The AI will apply its logic to your custom program" [CS].

**Pricing and free tier.** $49.99 a month and $399.99 a year in the App Store (the description says $48.99; the site says $49); meal-plan add-on $18.99 a month. AU A$79.99 a month, A$599.99 a year [SR]. A 14-day trial with no payment details; nothing free after it [CS].

**Scale.** App Store: 380 US ratings, 4.49. Google Play: 100,395 installs, 540 ratings, 4.25 [SR]. No user or revenue figure is published; the founder says he has helped about 10,000 people in person, in groups and online [CS].

**Company.** Dr. Muscle (Dr. Muscle LLC on Google Play), Quebec, Canada; founder and CEO Carl Juneau, PhD; a small editorial team plus freelancers; funding none found [CS] (`05_companies_funding_ma.md`).

**Growth.** Content: a blog that targets rivals' brand searches ("Fitbod Review Reddit", a post on an RP co-founder's dissertation) (`06_community_voice.md`, `05_companies_funding_ma.md`); e-mail; a public changelog of 306 app-update posts.

**Trajectory 2025–2026.** Weekly builds; visible 2026 posts are fixes (iOS 27 compatibility, 4 Nov 2026; dumbbell rounding, 8 Dec 2026) and a preview of "Dr. Muscle X", a redesigned web app with progress reviews (10 Oct 2026) [CS, [app updates](https://dr-muscle.com/tag/app-updates/)].

**Strengths and weaknesses.** Strengths: the most complete automation of deloads and set types; human review behind the chat. Weaknesses: price; thin audience — no written US App Store review since 17 Nov 2025; in the latest 50 (Aug 2022–Nov 2025), 19 are one or two stars, with crashes at launch and lost history — "After a year of using this app, the app just forgot about me" (28 Jul 2025) [UR].

**Threat and lesson.** Negligible commercial threat. Lesson: $50 a month for software alone finds few buyers, yet automatic deloads and reps-in-reserve targets are the features serious lifters ask for and the mass generators lack.

---

### 11. JuggernautAI

**What it is and who it is for.** A powerlifting and "powerbuilding" coach in an app, from Juggernaut Training Systems. It writes a periodised programme around the squat, bench press and deadlift and re-plans it from daily feedback. It is for barbell lifters, including competitors. Listing: "JuggernautAI — Strength Training Workouts" [SR, [App Store](https://apps.apple.com/us/app/id1515756471)].

**Value proposition as stated.** "The Smartest Program for You"; "like having the best strength coach in the world with you during every workout"; a comparison table sets it against a one-on-one coach at $200–400+ a month [CS, listing; [pricing page](https://www.juggernautai.app/pricing)].

**Platforms.** iPhone, iPad, Android [SR]. No watch app found.

**How the plan is generated and adapted.**
- *Inputs*: gender, age, height, weight, experience, strength levels, sticking points, lifestyle factors, goal (powerlifting or powerbuilding), training days, and a meet date if there is one. These form "an initial archetype of your needs" [CS, [help centre](https://help.jtsstrength.com/en/articles/3-how-juggernautai-is-individualized-to-you)].
- *Method*: "periodization, auto-regulation, and weak-point analysis" [CS, [about page](https://www.juggernautai.app/about)]. Individual volume landmarks — minimum effective and maximum recoverable volume — are set from the profile. Blocks "build through hypertrophy, strength, and peaking".
- *Feedback, at six time scales*: a readiness check-in before each session (sleep, nutrition, strength, recovery) modifies volume or weight; top-set and back-down-set RPE change the next sets; end-of-session data feeds a rolling readiness score; weekly and block reviews re-plan; meet or mock-meet results shape the next programme [CS, help centre]. Version 3.0 normalised readiness to a 0–100 scale [SR].
- *Deloads*: handled within the block structure; no separate rule published.
- *Meet tools*: a Meet Day Advisor recommends opener, second and third attempts [CS, [site](https://www.juggernautai.app/)].
- *AI or rules?* The company calls it an "AI-powered App"; what it describes is an auto-regulating expert system. No chat (`tech/ai_feature_table.csv`).
- *User control*: custom lift settings and units; the extent of exercise swapping is not documented on the pages reached. A reviewer who chose low-bar squats was given high-bar (20 May 2026) [UR].

**Pricing and free tier.** $34.99 a month in both stores; $349.99 a year, on the website only; two-week trial for eligible new users; the annual plan adds a 30-minute consultation with founder Chad Wesley Smith, six online seminars and squat, bench and deadlift manuals [CS, pricing page]. AU A$50.99 a month; GB £30.99 [SR]. No free tier.

**Scale.** App Store: 5,653 US ratings, 4.85; AU 203; third for "powerlifting" [SR]. Google Play: 103,635 installs, 2,619 ratings, 4.54; US grossing #141 [SR]. Company-stated: "250,000+ athletes coached". Third-party: $50K-a-month band on iOS (Adapty) (`market/per_app_figures.csv`).

**Company.** Juggernaut Apps, LLC. Juggernaut Training Systems was founded in 2009 by Chad Wesley Smith; Tim Arnold joined in 2018 as technical co-founder and "wrote JuggernautAI's code"; Marisa Inda is head coach [CS] (`11_founder_stories_build_lessons.md`). Location, headcount and funding not found.

**Growth.** The JTS coaching brand and its audience; affiliate roundups — it sits on seven lists, five of them BarBend's, as "best for powerlifters" and "best for strength training" (`07_expert_reviews_awards.md`).

**Trajectory 2025–2026.** "We completely rebuilt JuggernautAI from the ground up" — version 3.0.0 on 11 Aug 2026, with a new dashboard, block view, faster check-in and Live Activities. Twelve fix releases followed between 13 Aug and 10 Oct 2026. Version 3.1.0 (11 Nov 2026) fixed unit conversion, rest timers and saving [SR].

**Strengths and weaknesses.** Strengths: readiness-adjusted progression, the most granular feedback loop in the set, meet preparation. Weaknesses per roundups: a barbell is required, there is no human coach, and the price (`07_expert_reviews_awards.md`). In the latest 50 US reviews (Sep 2024–Oct 2026), 17 are one or two stars: "Not worth the price" (25 Oct 2026); "Can't even finish a workout without this app crashing and it cost 30+ a month" (4 Jul 2026) [UR]. Twelve-month written averages are 3.48 on iOS (n=21) and 3.12 on Play (n=26) (review-mining dataset).

**Threat and lesson.** Owns the competitive-strength niche and little else. Lesson: a named coach plus visible auto-regulation supports $35 a month; a ground-up rewrite costs months of ratings.

---

### 12. Evolve AI (now "Evolve Training App")

**What it is and who it is for.** A strength programme engine with nutrition, built by powerlifters, for lifters preparing for meets or training the three competition lifts. The store name is now "Evolve Training App — Strength Training"; the seller is Skynet Coaching Inc. [SR, [App Store](https://apps.apple.com/us/app/id1631174176)].

**Value proposition as stated.** "Complete strength training, nutrition, and peaking at the most affordable price"; "Your training. Infinitely adjustable." [CS, [evolvetrainingapp.com](https://www.evolvetrainingapp.com/)].

**Platforms.** iPhone, iPad, Android, and a web account portal where subscriptions are cheaper [SR/CS].

**How the plan is generated and adapted.**
- *Method*: "At the heart of Evolve is an Expert System", defined by the company as "a type of AI designed to mimic the decision-making abilities of a human expert" [CS, [blog, 4 Feb 2025](https://www.evolvetrainingapp.com/post/how-does-evolve-decide-your-training)].
- *Inputs*: "body mass, height, sex, goals, and training history" [CS].
- *Volume*: "Evolve estimates your Minimum Effective Volume (MEV) and Maximum Recoverable Volume (MRV)" and adjusts them from feedback and progress [CS].
- *Exercise choice*: weak-point analysis picks "the muscle most likely to limit your strength" for each lift; splits come from a database of "hundreds of possible splits" [CS].
- *Feedback*: daily readiness (sleep quality, soreness, stress); end-of-week and end-of-block check-ins "recalibrate key variables like volume and intensity" [CS].
- *Blocks*: three to eight weeks each — work capacity, hypertrophy, strength, peaking; a meet date sets the taper [CS].
- *Deloads*: "Reactive deloads" triggered by the user [CS, site].
- *The "Genesis" engine* (21 Jun 2025) uses "the latest logic developed by researchers Zac Robinson, PhD, and Josh Pelland, PhD-C" [SR, version history].
- *User control*: add or drop sets, drag-and-drop split, choose squat, bench and deadlift frequency from one to five times a week; "you have the final say" [CS; SR].

**Pricing and free tier.** Web: $14.99 a month with two free weeks, $77.99 for six months, $131.99 a year. In-app: $20.99 a month, $219.99 a year. AU in-app: A$34.99 a month, A$349.99–359.99 a year [CS/SR, `pricing/pricing_matrix.csv`]. No free tier: "After taking the onboarding questionnaire you are required to set up a paid subscription" [CS, listing].

**Scale.** App Store: 438 US ratings, 4.53. Google Play: 14,334 installs, 341 ratings, 4.20 [SR; Play figures fetched 11 Dec 2026]. Company-stated: "21,500+ athletes", "63,000,000+" sets logged, 472,500 personal records [CS].

**Company.** Skynet Coaching Inc.; CEO Garrett Blevins, described by the company as an IPF World Championships medallist; team size and funding not found [CS] (`05_companies_funding_ma.md`).

**Growth.** Powerlifting community and Discord; a cheaper web checkout; researcher names attached to the engine. Paid channels: not found.

**Trajectory 2025–2026.** Slow: seven iOS releases in twelve months, the last on 18 Aug 2026 ("Add a day or take a day away in real time"; Android updated 19 Oct 2026). Milestones: rebrand from Evolve AI and microcycle preferences (7 Feb 2025), Genesis engine (21 Jun 2025), real-time programme edits (28 Oct 2025) [SR].

**Strengths and weaknesses.** Strengths: transparent method, meet peaking, lowest price among the coach-brand engines when bought on the web, and a "Data Not Collected" privacy label [SR]. Weaknesses in 45 US reviews (Nov 2022–May 2026), 19 of them one or two stars: "Deceptive free trial … I was charged IMMEDIATELY" (8 Jan 2026); profile resets after updates (14 Aug 2024); loads set "too heavy" after a competition (29 Jun 2025) [UR].

**Threat and lesson.** Small and specialised. Lesson: the price gap between web and in-app (29–40%) is a lever a small team can pull; crediting named researchers buys credibility with expert users.

---

### 13. MyFitCoach

**What it is and who it is for.** A German-built muscle-building planner with integrated nutrition: it selects exercises, sets, reps, loads and reps in reserve, and tunes weekly volume from recovery feedback. It is for hypertrophy-minded gym users who want structure. Listing: "MyFitCoach - Workout Planner — Fitness & Strength Training" [SR, [App Store](https://apps.apple.com/us/app/id1484612659)].

**Value proposition as stated.** "Effective muscle building through science-based strength training"; "MyFitCoach gets to know you better with each workout to determine the optimal reps and weights for you"; testimonials from natural-bodybuilding champions [CS, listing].

**Platforms.** iPhone and Apple Watch; Android (on Play since December 2017) [SR].

**How the plan is generated and adapted.**
- *Inputs*: fitness level, available time and equipment, muscular strengths, weaknesses and priorities, goal [CS, [myfitcoach.app](https://www.myfitcoach.app/en/)].
- *Prescription*: each exercise carries targets for reps, weight and reps in reserve; a new exercise starts with no prescribed weight; users log reps, weight and RIR per set and are told to prioritise the RIR value [CS, [help centre](https://intercom.help/myfitcoach/en/articles/5433050-how-to-use-the-training-guidelines-for-reps-weight-and-rir-in-an-exercise)].
- *Cycle*: four training weeks followed by one deload week; deloads can be activated, rescheduled or disabled in the profile [CS, [help centre, 1 Oct 2025](https://intercom.help/myfitcoach/en/articles/8002088-how-does-myfitcoach-s-volume-adjustment-work)].
- *Volume rule*: about two weeks after each deload, each exercise's first two weeks are compared with the previous cycle. Progress means volume holds. No progress with poor recovery means less volume; no progress with good recovery means more [CS, same].
- *Recovery*: weekly questions "for each muscle group" [CS, site].
- *User control*: swap exercises (kept for future weeks), exclude movement patterns, add or remove sets, change order, choose or build a split, adjust muscle focus [CS, help centre article list].
- *AI or rules?* Listing and help centre describe rules; the word "AI" does not appear in the listing. No chat.

**Pricing and free tier.** US $9.99 a month, $22.99 for three months, $59.99 a year (a $79.99 annual product also exists). AU A$16.99–19.99, A$39.99, A$99.99 (also A$129.99) [SR]. No free use: "To use the app, an active subscription is required." Store trials are occasional ("e.g., 14 days"); the web checkout usually offers a discounted first period instead [CS, [help centre](https://intercom.help/myfitcoach/en/articles/4007178-how-does-the-myfitcoach-trial-work)]. Google Play item range $9.99–334.99 [SR].

**Scale.** App Store: 6,909 US ratings, 4.62; Germany 5,606 (4.45); GB 2,838; AU 1,097; German grossing #41; third for "fitness coach" in the US [SR; DE from an iTunes lookup]. Google Play: 936,006 installs, 9,318 ratings, 4.57; grossing #44 in Germany, #82 in Britain, #184 in the US [SR]. Users and revenue: not found.

**Company.** MyFitCoach GmbH, Hannover, Germany; managing directors Maximilian Hamann, Matteo Hamann and Tim Würth [CS, [imprint](https://www.myfitcoach.app/en/imprint)]. Founding year and funding not found; one business directory says it has never raised money (unverified).

**Growth.** Athlete endorsements; eight app languages, five added on 26 Jan 2026; web checkout through Stripe; a 96.9% reply rate to Play reviews (review-mining dataset). Paid channels: not found.

**Trajectory 2025–2026.** Twenty iOS releases in twelve months: pause and discard workout (6 May 2026), follow-along video workouts for travel and home (20 Jul), new training splits (8 Oct), workout summary (27 Nov), year in review and an in-app changelog (4 Dec) [SR]. Written reviews are sliding: 3.0 on iOS and 2.85 on Play over 90 days (review-mining dataset).

**Strengths and weaknesses.** Strengths: the clearest volume and deload logic among sub-$10 apps; RIR-based targets; nutrition included. Weaknesses in the latest 50 US reviews (1 Jul–25 Nov 2026), 20 of them one or two stars, 12 about billing: "I … cancelled via subscriptions in iOS … that doesn't actually cancel the subscription! You have to cancel on their website" (12 Oct 2026); few machine alternatives when swapping an exercise (21 Nov 2026); workouts not recorded (25 Nov 2026) [UR].

**Threat and lesson.** A serious hypertrophy engine at a tracker's price, strongest in German-speaking markets. Lesson: weekly per-muscle recovery questions plus a fixed deload rhythm are simple to explain; billing split between web and store confuses cancellation and costs reviews.

---

### 14. RP Hypertrophy

**What it is and who it is for.** Renaissance Periodization's muscle-growth app, "designed by Dr. Mike Israetel": the user picks a template or builds a mesocycle, and the app sets weights and reps week by week from feedback. It is for bodybuilding-style lifters who already follow RP's content. Listing: "RP Hypertrophy" [SR, [App Store](https://apps.apple.com/us/app/id1555614554)].

**Value proposition as stated.** "Progression planned just for you. Know exactly the weight and reps to hit every week"; "The app adjusts to your pump, soreness and workload feedback to create the perfect training plan week-by-week" [CS, listing].

**Platforms.** A browser web app at training.rpstrength.com that can be saved to the home screen; native iOS and Android apps "available in the US" [CS, [product page](https://rpstrength.com/pages/hypertrophy-app)]. The native apps appeared on 20–21 Dec 2025; the iOS app is iPhone-only and 4.7 MB, which indicates a thin shell around the web app [SR; INF].

**How the plan is generated and adapted.**
- *Set-up*: choose from "over 45 premade training plans" (listing) or "100+" (site — the two disagree), or use the Meso Builder to state priorities; "You get to choose the exercises" [CS].
- *Feedback*: pump, soreness and workload ratings adjust the following week [CS].
- *Reps-in-reserve targets, weekly set changes, deload weeks*: not described on the pages reached; RP's help centre returned HTTP 403. **Not found.**
- *User control*: exercises and workouts can be changed in the gym; a reviewer notes "you can't rearrange workout days" (3 Nov 2026) [UR].
- *AI or rules?* Neither listing nor site says "AI"; it is a feedback-rule system. No chat.

**Pricing and free tier.** $34.99 a month or $299.99 a year; bundle with RP Diet Coach $39.99 a month or $299.99 a year; Black Friday 2026 and New Year 2027 products at $24.99 a month and $199.99 a year. AU A$59.99 a month, A$499.99 a year. No free trial; 30-day money-back guarantee on website purchases [SR/CS, `pricing/pricing_matrix.csv`].

**Scale.** App Store (native app, since Dec 2025): 358 US ratings, 4.41; AU 17 (3.53). Google Play: 44,921 installs, 194 ratings, 4.29; US grossing #160. First for "hypertrophy" on both stores [SR]. Company-stated: "Tens of Thousands of People". Third-party: $5K-a-month store band (Adapty); the product is sold mainly on the web, so store estimates understate it (`market/per_app_figures.csv`).

**Company.** RP Strength, LLC (Renaissance Periodization), USA; founded 2012 by Mike Israetel and Nick Shaw [TP] (`11_founder_stories_build_lessons.md`). A public critique of Israetel's dissertation circulated in September–October 2025 (allegation; `05_companies_funding_ma.md`). Funding and headcount not found.

**Growth.** The founders' YouTube and book audience — "After consuming more grams of RP YouTube content than I do protein, I wanted to give this app a shot" (3 Nov 2026) [UR]; web sales with seasonal promotions; cross-sell to the Diet Coach app.

**Trajectory 2025–2026.** Native apps launched 21 Dec 2025; twenty-one releases since, mostly sign-in, subscription, deep-link and ad-attribution fixes [SR]. The move into the stores is a distribution step, not a product change [INF].

**Strengths and weaknesses.** Strengths: authority with evidence-minded lifters (`07_expert_reviews_awards.md`); the best recent written-review mix in the set — 42 of the latest 50 US reviews (22 Oct–9 Dec 2026) are four or five stars. Weaknesses: price; "there's no way to preview content, functionality, or just explore the app" (3 Nov 2026); "needs internet connection to log a workout" (7 Dec 2026) [UR]. Liftosaur users circulate free templates said to recreate "the subscription RP Hypertrophy system" (`community/thread_log.csv`, R26 and R53).

**Threat and lesson.** A premium niche held by audience, not software. Lesson: a web-first product with a known voice can charge $35 a month for a feedback-rule engine; the method itself is easy to copy.

---

### 15. Arise

**What it is and who it is for.** A workout generator dressed as an anime role-playing game: daily quests, experience points and ranks from E to S. It reaches young users who know the "Solo Leveling" theme. Store names: "Arise: Level Up Workout Game" (iOS) and "Arise: Workout & Fitness RPG" (Android) [SR, [App Store](https://apps.apple.com/us/app/id6743036247), [Google Play](https://play.google.com/store/apps/details?id=llc.sololeveling.Arise)].

**Value proposition as stated.** "The world's #1 gamified workout generator and tracker"; "level up in real life, gain real strength, aura farm, and evolve with each completed quest" [CS, listing].

**Platforms.** iPhone; Android [SR].

**How the plan is generated and adapted.**
- *Flow*: "1) Answer lifestyle questions to build your plan 2) Get your custom workout plan 3) Complete daily quests and earn rewards" [CS].
- *Inputs* (Play listing): goals, experience level, schedule, available equipment [CS].
- *Method*: called "AI-powered workout planning" on Google Play; no description of the engine anywhere reached. **Not found.**
- *Progression*: through quests, XP and a ranked workout library; load progression rules not found.
- *Extras*: progress photos, nutrition plans, a "Guild" community [SR/CS, [tryarise.app](https://tryarise.app)].

**Pricing and free tier.** "SUBSCRIPTION REQUIRED: Arise requires a subscription to access workout plans, quests, and app features" [CS, listing]. In-app products are all named "Arise Pro", without durations: $4.99, $12.99, $14.99, $19.99, $29.99, $39.99, $49.99, $59.99, plus "Arise Yearly @ 1499" at $14.99. AU A$7.99 to A$99.99, and A$22.99 for the yearly item [SR]. Trial: reviewers say none (6 Dec 2026) [UR].

**Scale.**
- App Store: 20,996 US ratings, 4.76; AU 1,189; GB 1,956; no chart position [SR].
- Google Play: 2,286,785 installs and 285,673 ratings — 125 ratings per 1,000 installs, against a norm near 10; score 4.57; on Health & Fitness charts in all seven storefronts tracked: US free #99 and grossing #51, AU free #85 and grossing #53, India grossing #17 [SR; `02_google_play_landscape.md`].
- Third-party: about $80K a month and 10K downloads a month on iOS (Adapty, Sep 2026) [TP, [Adapty](https://adapty.io/paywall-library/arise/)].
- Company-stated: "Join 6,800+ Hunters" in its community.

**Company.** iOS seller DIGITAL LIONS APPS, SOCIEDAD LIMITADA; Android legal entity GOLDEN GATE MEDIA ENTERPRISE, SOCIEDAD LIMITADA — both Spanish [SR]. Digital Lions' own site lists three other apps and not Arise. Founders, headcount and funding not found.

**Growth.** A viral theme, a hard paywall and very heavy rating prompts: on Play, 39.9% of five-star reviews are three words or fewer and the developer replies to 92.3% of reviews (review-mining dataset). Paid channels: not found.

**Trajectory 2025–2026.** Released April 2025. Through March 2026 every release note read "Bug fixes and improvements". From June 2026 the notes change voice and mention "upgraded our backend payment systems" (10 Jun–9 Jul 2026), simplified onboarding (14 Jul) and translations (6 Aug) [SR]. No release since 28 Sep 2026. A change of operator in mid-2026 would fit this pattern, but none is documented [INF].

**Strengths and weaknesses.** Strengths: a theme that pulls installs without search rankings (no first-fifty keyword position on iOS except "workout generator" at #44). Weaknesses: the written-review record on iOS is the worst in the set — 1.86 average over 90 days (n=49); 37 of the latest 50 US reviews (11 Sep–7 Dec 2026) are one or two stars: "Paywalls everywhere" (6 Dec); "about 3 hours after purchasing a subscription, it logged me out and now it won't recognize my subscription" (24 Nov); a starter quest that "never ends once you start it" (7 Nov) [UR].

**Threat and lesson.** A competitor for attention among teenagers and young men, not for serious lifters. Lesson: game framing is a cheap acquisition hook that incumbents are copying (Gravl Levels, GymStreak ranks, FitnessAI achievements); a store rating of 4.76 can coexist with a product that most recent reviewers say they could not use.

---

## B-list: brief profiles

Figures are [SR] from the project datasets and the App Store pages in `profiles/ai_planners_appstore_extract.json` (11 Dec 2026) unless labelled. Prices are US App Store in-app purchase points; plan lengths are inferred from product names where the name gives them.

### Named in the brief

**Pro Gym Workout – AI Trainer** (FitCraft Technologies Pvt Ltd, India)
- Google Play: 11,773,198 installs, 80,204 ratings, 4.68, ad-supported, items $0.99–45.99; live since 31 Dec 2014. No US chart or first-ten keyword position.
- iOS twin "Gym Workout: Trainer & Tracker": 4,522 US ratings, 4.76; moved from one-off purchases to subscriptions on 30 Aug 2026; lifetime $31.99, three months $18.99.
- A library of offline video plans for ten body parts. A survey plus a "smart AI algorithm" turns height, weight and goal into a day-by-day plan; the November 2026 Play update promises "Smarter AI plans … no near-identical moves on the same day".
- Play written reviews average 4.49 over twelve months (n=201), but 46.2% of five-star reviews are three words or fewer (review-mining dataset).
- Lesson: a decade-old content app relabelled "AI"; scale comes from low-price markets.

**Muscle Monster Workout Planner** (TechPioneers Limited, Hong Kong)
- Google Play: 8,083,333 installs, 101,675 ratings, 4.53; India grossing #3, US grossing #129; first ten for 10 US terms. App Store: 11,947 US ratings, 4.72; AU 974.
- "Your AI Personal Trainer": a "smart algorithm" uses goal, experience and equipment; 1,200+ movements, 500+ workouts. Company-stated "Over 8,200,000+" users ([site](https://www.musclemonster.fit/)).
- One month $14.99–19.99, six months $29.99–39.99, twelve months $29.99–47.99; a "LUCKY DRAW PRIZE" product at $29.99 points to a prize-wheel discount paywall [INF].
- About 152 written US App Store reviews a month, averaging 4.7; a third of five-star reviews are three words or fewer (62% on Play) (review-mining dataset). Adapty: $100K-a-month band.
- Lesson: the mass-market playbook applied to gym planning; the reviews say little about training quality.

**Workout Planner Gym Log・Fit AI ("FitAI")** (Social Tech., Türkiye) — Android
- 9,359,438 installs and 487,538 ratings (52 per 1,000 installs), 4.66; US free #158 and grossing #71, AU free #78 and grossing #49; on charts in all seven storefronts; first ten for 15 US terms, first for "workout generator" and second for "ai workout".
- An AI planner, gym log and chat coach with a Wear OS app and 3,000+ exercises. "FitAI 2.0" adds a coach giving "your next weight and reps, live", and "EFFORT (RPE): rate a set, targets adapt" [CS, Play listing]. Company-stated "9M+ people" (listing) or "7.5 million" ([site](https://fitaiapp.com/)).
- Items $5.99–179.00; no ads.
- No same-publisher iOS listing is in the dataset. "Fitness Planner Gym・Workout AI" by Future Soft (Türkiye; 2,005 US ratings; last updated 19 May 2026; weekly $5.99, monthly $12.99, yearly $99.99, lifetime $159) says it "uses FitAI artificial intelligence" and is a probable sibling [INF].
- Lesson: the largest Android-first planner by ratings is moving towards logging with effort-based targets.

**Thelo: AI Workout Planner** (One Labs LLC) — iOS only; no Play listing found
- Released 6 Jan 2025; 4,626 US ratings, 4.66; GB 700.
- "Body Scan–Powered AI Personal Trainer": a photo scan is said to find imbalances and weak points, and plans adjust daily to schedule, equipment and recovery [CS].
- Weekly $9.99, monthly $19.99, yearly $59.99, "Unlimited" $149.99; body-scan items $5.99–9.99.
- More than 25 releases since March 2026, none with informative notes.
- Lesson: body scan plus weekly pricing is the paid-social funnel template.

**uFit AI: Gym Workout Planner** (uTech LLC) — iPhone only; no matching Play listing found
- Released 17 Oct 2025; 4,371 US ratings in fourteen months, 4.74; AU 961.
- Plans, strength and volume tracking, AI meal-photo macros, AI body-composition estimates, friends, and recovery, strain and sleep rings (11 Sep 2026) [CS/SR].
- Monthly $14.99–17.99, yearly $49.99–89.99, "AI Coach" add-on $9.99 or $59.99.
- Twenty-four releases in 180 days.
- Lesson: a fast follower bundling every 2026 feature; unusually strong in Australia for its size.

**Motra** (Train Fitness Inc., Toronto; owned by WHOOP)
- 3,078 US ratings, 4.70; iPhone and Apple Watch; last release 10 Aug 2026.
- Detects exercises and counts reps from Apple Watch motion ("over 470 unique exercise types"), generates workouts, recommends loads, and lets ChatGPT read logs (`08_ai_technology_trends.md`).
- Subscriptions stop renewing on 1 Jan 2027 and the app leaves the App Store on 31 Mar 2027; the technology becomes WHOOP's MotionTrace (`05_companies_funding_ma.md`, `founders/disclosed_figures.csv`).
- A user puts detection accuracy at "perhaps 60-80%" (`06_community_voice.md`).
- Lesson: automatic tracking ended as an acquisition; Apple Watch lifters lose it in April 2027.

**Built With Science+** (Built With Science Holdings Corp.)
- App Store: 6,283 US ratings, 4.84; Google Play: 185,157 installs, 4,248 ratings, 4.89 [SR, Play fetched 11 Dec 2026]. The dataset shows an iOS release date of 29 Jan 2024; the company dates the launch to January 2025 (`11_founder_stories_build_lessons.md`).
- A creator-led "science-backed" coach: algorithmic plan, "exactly how to adjust your weights and reps each session", adaptive nutrition, cycle-phase training (23 Oct 2026).
- $29.99 a month, $189 a year, programme unlocks $49.
- About 90% of paid traffic goes to a web quiz; $100K a month of Meta spend; trial-to-paid 35–40% from its YouTube audience against about 25% from Meta (`10_aso_growth_marketing.md`).
- Lesson: an audience and a web funnel carry a premium price without novel technology.

**Coachify AI: Workout Planner** (Coachify.AI Inc.) — iOS only
- 2,027 US ratings, 4.63; third for "ai workout" in the US.
- The AI matches the user to one of "thousands of programs vetted by certified personal trainers"; calorie and macro tracking; an "Access to Coaches" product at $14.99; "SweatCoins" packs.
- Premium $7.99–29.99, six months $34.99, one year $59.99–79.99.
- Lesson: an app with about 2,000 ratings holds a top-three "AI" search position, so those terms are open to newcomers.

**Flex AI Workout Trainer & Log** (Flex Artificial Intelligence Inc., Vancouver)
- 2,418 US ratings, 4.64; first ten for 2 US terms.
- "Lex", an LLM trainer (11 Nov 2025), with patented computer-vision form feedback, automatic progression and deloading, and leaderboards.
- Premium $12.99 a month or $79.99 a year; Premium Plus $29.99 or $191.99; Family $69.99 or $499.99.
- Reported to have laid off its team and ended operations in March 2026 after a failed sale (`05_companies_funding_ma.md`). A release followed on 9 Apr 2026; none since; the website still offers the download with no notice (11 Dec 2026) [SR/CS].
- Lesson: the founder's verdict was that some markets "are almost impossible to win in, economically".

**MCI – Personal Training AI** (MCI Solutions GmbH, Stuttgart)
- German App Store Health & Fitness grossing #6 and free #71; 2,977 German ratings (4.36) against 8 in the US; Google Play 192,185 installs, German grossing #10.
- Strength, cardio, nutrition and mobility in one plan built by "die KI" from a questionnaire; strength tests, recovery inputs and periodisation; qualified sports scientists answer within 48 hours; a Discord community of 2,500+ [CS, listing and [site](https://mcisolutions.de)].
- One month $29.99, three months $39.99–49.99, twelve months $69.99–129.99; 7-day trial. Company-stated 30,000+ users; founder Tim Gabel.
- Lesson: a human-plus-algorithm product in one language out-grosses Freeletics (#19) in its home store.

**Aaptiv** (AAPTIV INC.; copyright Pear Health Labs)
- 57,662 US ratings, 4.70; Google Play 2,863,569 installs, 3.63.
- Audio and video classes with "SmartCoach", an AI plan built from a questionnaire.
- $9.99–14.99 a month, $49.99–99.99 a year. "Best for beginners" on three BarBend lists (`expert/roundup_log.csv`).
- Written reviews average 2.55 on iOS over twelve months (n=49) (review-mining dataset).
- Lesson: a content library with an AI label, not a gym-planning rival.

**SensAI: Workout Planner** (Origami, Incorporated) — iPhone and Apple Watch, iOS 26 or later
- Released 5 Sep 2025; 45 US ratings, 4.69; 23 releases in twelve months.
- A chat coach builds the plan and changes it "through conversation"; replies carry exercise cards, charts and proposed changes; meal-photo feedback.
- $6.99 a month, $69.99 a year, 7-day trial.
- On 5 Dec 2026 it added direct editing: "Your plan is now yours to change, without asking Coach."
- Lesson: chat as the only control surface was not enough.

**Workout Trainer AI** (Skimble, Inc.)
- On the App Store since 2010: 7,676 US ratings, 4.75; sixth for "ai workout". Google Play: 13,899,767 installs, 98,210 ratings, 4.30, ad-supported.
- A multimedia workout library with AI weekly plans, an "AI Trainer Chat" (27 May 2025) and video form feedback in beta (3 Dec 2025).
- PRO+ $6.99–9.99 a month, $59.99 a year.
- Last iOS release 2 Jan 2026.
- Lesson: adding "AI" to a fifteen-year-old title bought search position.

**Stance: AI Workout Coach** (Ysamihal Labs, France)
- iOS since 31 Jul 2026: 135 US ratings, 4.71. Google Play since 30 Sep 2026: 18,670 installs, 4.77. Sixteen languages; more than 25 releases in four months.
- An LLM coach takes requests in plain words; "Nothing changes without you: you approve every session"; working weights are adjusted from what was lifted.
- Active $7.99–9.99 a month or $49.99 a year; Elite $9.99–12.99 or $69.99.
- Lesson: approval before change is the pattern newer chat coaches use to keep trust.

**Impakt AI Health Fitness Gym** (Impakt Inc.)
- 239 US ratings, 4.74; Google Play 35,681 installs, 871 ratings, 4.55.
- Camera rep counting and live form feedback, user-built AI coach personalities, challenges, leaderboards, rewards.
- "Hero" products from $12.99 to $129.99. Weekly releases.
- Lesson: vision plus social has not found scale.

**Flex Aura - AI Fitness App** (Applotic Technologies Pvt Ltd, India)
- Google Play 301,522 installs, India grossing #68; 5 US App Store ratings.
- Calorie tracking by photo, AI workout plans, body-fat analysis, weekly "aura" leaderboards.
- Aura Plus $3.99–6.99 a month, $22.99–29.99 a year.
- Lesson: India-first pricing at a fifth of US norms.

### Other tier-1 and tier-2 `ai_planner` apps in the universes

**SHRED: Fitness & Gym Workouts** (Shred Labs, LLC, Los Angeles) — iOS tier 1
- 40,512 US ratings, 4.82; first ten for 9 US terms, first for "personal trainer". Google Play 128,420 installs, 4.56.
- "Elite Training Plans, Built By Experts, Personalized With AI": an assessment, coach-built cycles, and AI that "suggests weight, rest, and tempo each week" [CS, [shred.app](https://www.shred.app/)].
- Limited free tier; $19.99 a month, $119.99 a year, $9.99 a week; 7-day trial (`pricing/pricing_matrix.csv`). Company-stated 2.7M+ "active users". $4M seed in 2020.
- Fortune's best weightlifting app; faulted for circuits that are awkward in busy gyms and AI behind the paywall (`07_expert_reviews_awards.md`).
- Lesson: the affiliate-list favourite; coach-authored plans with an AI layer review better than pure generation.

**Volt: Strength Training Plans** (Volt Athletics, Inc.) — iOS tier 2
- 16,947 US ratings, 4.72; Google Play 548,977 installs, 4.24.
- Sport-specific strength and conditioning plans by certified coaches; "Cortex AI personalizes your weights and adapts your training"; "Trusted by 2M+ athletes" [CS, listing].
- $19.99 a month, $39.99 for three months, $129.99 a year.
- 2026: up to three concurrent programmes (29 Jul), rebuilt programmes with schedule and session-length choices (1 Oct).

**Keep Trainer: Gym Workout Log** (Calorie Tech Ltd.) — iOS tier 2
- 14,038 US ratings, 4.77; Google Play 8,563,042 installs, 109,832 ratings, 4.61.
- "Your AI fitness coach": personalised gym or bodyweight plans, set logging, 3D demonstrations.
- No in-app purchases shown on the US page; last iOS release 29 Jun 2026.

**HealthMeter** (HealthMeter Tech Inc.) — iOS tier 2
- Released 15 Sep 2025; 3,885 US ratings, 4.76; GB 1,739; AU 1,010. Google Play (since Feb 2026) 14,784 installs.
- AI food scanning, AI workout plans, body scanning, community feed.
- Weekly $12.99–14.99, monthly $14.99, yearly $24.99–39.99; 3-day trial. More than 25 releases since July 2026.

**Gym Bot Workout Planner** (GymBot AI LLC) — iOS tier 2, iPhone only
- 1,103 US ratings, 4.91; AU 460.
- A chat trainer that builds workouts from "Custom Requests", goals, daily readiness, equipment and injuries.
- Weekly $9.99–12.99, monthly $12.99–19.99, annual $29.99–99.99. Last release 30 Oct 2026.

**Top Challenger Workout & Train** (Top Challenger, Inc.) — iOS tier 1 on chart position
- US Health & Fitness free #82 (Canada #47); 346 US ratings, 4.79. Android "coming soon" [CS, [site](https://topchallenger.com)].
- A social fitness app: daily workouts that "adjust based on your progress, your personal records, and your current muscle recovery", free set tracking, XP, weekly arenas, an AI coach.
- Pro $14.99 a month or $89.99 a year; coin packs up to $99.99; streak freezes.

**REPP - AI Personal Trainer** (individual developer) — iOS tier 2
- Released 31 Oct 2026; 2 US ratings. Free Basic plan; Pro $11.99 a month or $99.99 a year; Elite $17.99 or $149.99. Tier 2 only through early search placings in Australia and Britain.

**hlth. coach** (Today Fitness, Australia) — iOS tier 2
- A paid download: #59 on Australia's paid Health & Fitness chart; 6 Australian ratings; released Aug 2026. Readiness-led AI coaching from HRV, sleep and resting heart rate.

**AI Fitness Coach: FitCraft** (FitCraft Studios Inc, USA) — Play tier 2
- Google Play 15,601 installs, 47 ratings, 4.07; 30 US App Store ratings.
- A 3D AI coach with streaks and quests; voice and text chat that builds workouts (4 Dec 2026).
- Premium $4.99–9.99 a month, $59.99–99.99 a year. Publishes "best apps according to Reddit" comparison pages (`06_community_voice.md`).

**Fitness Planner Gym・Workout AI** (Future Soft, Türkiye) — iOS tier 2: see FitAI above.

---

## Not found, conflicts and cautions

- **Fitbod**: current subscriber count; how deloads are handled; whether the card-required 7-day trial is universal; exact launch date, model and opt-out status of the Coach Beta; the TechRadar interview body. fitbod.me blocks automated access.
- **FitnessAI**: buyer and date of the sale; current owner's legal name (Google Play shows "Appex Group"; the App Store shows "FitnessAI Inc.").
- **SmartGym**: headquarters, team size, funding.
- **Zing**: current consumer prices by plan length; free-tier limits; headcount; the 850,000 "paying users" figure has no period.
- **Freeletics**: how loads are recommended for gym sessions; any 2025–2026 funding or headcount news.
- **GymStreak**: founders, funding, why releases stopped after 27 Aug 2026.
- **Gravl**: city, 2026 revenue, lifetime price.
- **Planfit**: the engine; "workouts logged" is given as 16M+ and as 87M on two company pages.
- **BodBot**: engine type, location, funding.
- **Dr. Muscle**: users and revenue.
- **JuggernautAI**: published deload rules; how far exercises can be swapped.
- **RP Hypertrophy**: reps-in-reserve targets, weekly set rules and deload mechanics (help centre blocked); template count is "45+" on the listing and "100+" on the site; Hevy's comparison page quotes a different price (`04_pricing_monetization_paywalls.md`).
- **Arise**: operator history, founders, plan lengths behind the "Arise Pro" products, how workouts are generated.
- **Built With Science+**: iOS release date in the dataset (29 Jan 2024) against the company's January 2025 launch.
- **Flex AI**: who operates the app since March 2026.
- **All review figures**: written reviews only; samples of 45–50 for my own reading, larger in the review-mining dataset; small for Dr. Muscle, Evolve, JuggernautAI and BodBot on iOS.
- **All Adapty figures**: banded, App Store only, estimator unnamed; the first-wave notes show they can be a third of company-stated revenue (`03_market_size_downloads_revenue.md`).

## Sources

Project datasets and notes (all dated 11 Dec 2026): `ios/ios_universe.csv`, `ios/ios_apps_master_full.json.gz`, `ios/ios_keyword_rankings.csv`, `android/gp_universe.csv`, `android/gp_apps_master.json`, `android/gp_keyword_rankings.csv`, `android/gp_android_vs_ios_match.csv`, `pricing/pricing_matrix.csv`, `companies/company_table.csv`, `market/per_app_figures.csv`, `market/adapty_paywall_library_hf_revenue_bands_2026-12.csv`, `founders/disclosed_figures.csv`, `tech/ai_feature_table.csv`, `expert/roundup_log.csv`, `community/thread_log.csv`, `aso/growth_case_study_log.csv`, `reviews/ai_coaching/review_stats_ai_coaching.csv`; notes `02`–`11`.

Store pages (fetched 11 Dec 2026): `https://apps.apple.com/{us|au}/app/id{id}` for every app listed in `profiles/ai_planners_comparison.csv`; review feeds `https://itunes.apple.com/us/rss/customerreviews/page=1/id={id}/sortby=mostrecent/json`; iTunes lookup for German and Korean rating counts; Google Play listings through `google-play-scraper`.

Official sites and help centres (fetched 11 Dec 2026):
- Fitbod: [Subversive podcast, 26 Dec 2025](https://www.buzzsprout.com/2432582/episodes/18398750-how-fitbod-uses-ai-to-hyperpersonalize-strength-workouts); [Sub Club transcript, May 2023](https://share.transistor.fm/s/68380406/transcript)
- FitnessAI: [site](https://www.fitnessai.com/); [Latka, 16 Jun 2025](https://getlatka.com/blog/superwall-revenue-ceo); [TechCrunch, 13 Mar 2020](https://techcrunch.com/2020/03/13/fitnessai-races-past-1m-arr-heading-into-yc-demo-day)
- SmartGym: [site](https://smartgymapp.com/); [pricing](https://smartgymapp.com/pricing); [features](https://smartgymapp.com/features); [9to5Mac, 15 Sep 2025](https://9to5mac.com/2025/09/15/smart-gym-apple-intelligence-ios-26/)
- Zing: [partner page](https://partner.zing.coach/); [Les Mills, 25 Mar 2026](https://www.lesmills.com/articles/zing-coach-integrates-les-mills-workouts-to-help-users-unlock-the-omnifitness-effect); [Health & Fitness Association, 13 Apr 2026](https://www.healthandfitness.org/zing-coach-and-new-york-sports-club-partner-to-shape-the-future-of-health-club-member-experience/)
- Freeletics: [How the Coach works](https://www.freeletics.com/en/blog/posts/how-freeletics-coach-gets-you/); [Coach+](https://www.freeletics.com/en/blog/posts/freeletics-coach-plus/)
- GymStreak: [site](https://gymstreak.com/); [about](https://gymstreak.com/about)
- Gravl: [algorithm post, 16 Jul 2026](https://gravl.ai/blog/how-gravl-algorithm-works); [deloads](https://gravl.ai/help/deload-weeks-everything-you-need-to-know); [subscription](https://gravl.ai/help/managing-your-subscription); [lifetime plan](https://gravl.ai/help/gravl-lifetime-plan); [llms.txt](https://gravl.ai/llms.txt); [blog index](https://gravl.ai/blog)
- Planfit: [site](https://planfit.ai/); [about](https://planfit.ai/en/about)
- BodBot: [site](https://www.bodbot.com/); [about](https://www.bodbot.com/About.html); [help](https://www.bodbot.com/Help.html)
- Dr. Muscle: [site](https://dr-muscle.com/); [about](https://dr-muscle.com/about/); [offer page](https://dr-muscle.com/discount); [app updates](https://dr-muscle.com/tag/app-updates/)
- JuggernautAI: [site](https://www.juggernautai.app/); [pricing](https://www.juggernautai.app/pricing); [about](https://www.juggernautai.app/about); [help centre](https://help.jtsstrength.com/en/articles/3-how-juggernautai-is-individualized-to-you)
- Evolve: [site](https://www.evolvetrainingapp.com/); [method post, 4 Feb 2025](https://www.evolvetrainingapp.com/post/how-does-evolve-decide-your-training)
- MyFitCoach: [site](https://www.myfitcoach.app/en/); [imprint](https://www.myfitcoach.app/en/imprint); [volume adjustment](https://intercom.help/myfitcoach/en/articles/8002088-how-does-myfitcoach-s-volume-adjustment-work); [RIR guidelines](https://intercom.help/myfitcoach/en/articles/5433050-how-to-use-the-training-guidelines-for-reps-weight-and-rir-in-an-exercise); [trial](https://intercom.help/myfitcoach/en/articles/4007178-how-does-the-myfitcoach-trial-work)
- RP Hypertrophy: [product page](https://rpstrength.com/pages/hypertrophy-app)
- Arise: [site](https://tryarise.app); [Adapty](https://adapty.io/paywall-library/arise/); [Digital Lions](https://www.digitallionssl.com/)
- B-list: [Muscle Monster](https://www.musclemonster.fit/); [FitAI](https://fitaiapp.com/); [MCI](https://mcisolutions.de); [SHRED](https://www.shred.app/); [Top Challenger](https://topchallenger.com); [Flex AI](https://flexfitnessapp.com/)
