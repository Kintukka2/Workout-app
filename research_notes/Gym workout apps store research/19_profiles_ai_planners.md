# 19 — Competitor profiles: AI / algorithmic workout planners

State as of 11 Dec 2026. Labels: **[SR]** store-reported (project datasets or listing pages read that day) · **[CS]** company-stated · **[TP]** third-party estimate, estimator named · **[PR]** press · **[UR]** App Store user review, quoted without names · **[I]** my inference. iOS rating counts are US counts; Google Play installs and ratings are worldwide; chart ranks are Health & Fitness.

Full dossiers (15 deep, 26 brief, about 15,000 words): `research_data/Gym workout apps store research/profiles/ai_planners_dossiers.md`. One row per app, 68 columns: `profiles/ai_planners_comparison.csv`. Supporting extracts: `profiles/ai_planners_appstore_extract.json` (purchase lists, version histories), `profiles/ai_planners_release_cadence.csv`, `profiles/ai_planners_recent_reviews_sample_stats.csv`. "Review-mining dataset" below means `reviews/ai_coaching/review_stats_ai_coaching.csv`. Written reviews run far below star ratings for every app, so written-review averages measure complaints, not satisfaction.

## Key findings

1. **The segment is young and top-heavy.** About 570 iOS apps are classed `ai_planner`; 83% were released in 2025–2026; the median has 2 US ratings. Fitbod holds 48% of the segment's US ratings and a first-ten place on 47 of 67 search terms [SR, `ios/ios_universe.csv`].
2. **Fitbod still earns the most and is losing goodwill.** $38M ARR (Dec 2025) [CS, [CEO on Subversive](https://www.buzzsprout.com/2432582/episodes/18398750-how-fitbod-uses-ai-to-hyperpersonalize-strength-workouts)]; US grossing #24 on iOS and #11 on Play [SR]. Written reviews average 3.69 over 90 days against 4.81 all-time on iOS, and 2.97 over twelve months on Play (review-mining dataset). Its "Coach Beta", in reviews since June 2026, splits users about two to one against [UR, my reading of 22 reviews].
3. **Gravl is the riser, and it is Australian.** Play US grossing #12, rating 4.9, 25 substantive releases between May and November 2026, standalone Apple Watch and Wear OS apps, Garmin logging, a public API and MCP server; written reviews are rising [SR; [gravl.ai/llms.txt](https://gravl.ai/llms.txt)].
4. **"AI" hides four engines**: declared rules, learned models, LLM chat that edits the plan, and LLM advisers. The best-reviewed products (Gravl, RP Hypertrophy, SmartGym) describe rules; the LLM coaches (GymStreak, Fitbod's Coach Beta) draw the complaints.
5. **Feedback depth tracks price.** Mass generators adjust from logged sets, at most a three-level effort rating. Programme engines add reps in reserve or RPE, readiness check-ins and planned deloads, and charge $21–50 a month.
6. **Deloads are automated only in the programme engines** (MyFitCoach, Dr. Muscle, JuggernautAI, Evolve). Gravl's are user-scheduled; Fitbod's handling was not found.
7. **Price bands**: mass generators $9.99–19.99 a month and $59.99–95.99 a year; coach-brand engines $20.99–34.99 and $219.99–349.99; Dr. Muscle $49.99. Australian list prices are 1.5–1.7 times the US number [SR].
8. **Free tiers are thin.** Only SmartGym and Planfit can be used free indefinitely; Gravl allows three workouts; Fitbod, FitnessAI, MyFitCoach, Evolve, RP and Arise are pay-first. Being asked to pay before seeing a workout is the leading low-star theme [UR; `reviews/ai_coaching/theme_matrix_ai_coaching.csv`].
9. **Billing friction is the second.** It dominates recent low-star reviews of FitnessAI (18 of 26) and MyFitCoach (12 of 20) and recurs for Arise, Fitbod and Zing [UR; `06_community_voice.md`, `05_companies_funding_ma.md`].
10. **Google Play is a different contest.** BodBot is first for all three "ai …" terms; FitAI has 9.4M installs and 488K ratings; Fitbod is outside the first ten for those terms [SR, `android/gp_keyword_rankings.csv`].
11. **Several names are fading.** GymStreak has shipped nothing since 27 Aug 2026; Arise's written reviews average 1.86; Motra closes on 31 Mar 2027; Flex AI was reported shut; Zing has turned to gyms [SR/PR; `05_companies_funding_ma.md`].
12. **Star ratings mislead.** Arise has 125 Play ratings per 1,000 installs against a norm near 10, and 40% of its five-star Play reviews are three words or fewer (review-mining dataset).
13. **Distribution separates winners more than algorithms**: Fitbod (search, referrals, Meta), Gravl (paid creators, localisation, web checkout), Built With Science (YouTube and a web quiz), RP and JuggernautAI (coach audiences), SmartGym (Apple featuring) (`10_aso_growth_marketing.md`, `11_founder_stories_build_lessons.md`).
14. **Open gaps**: proof before payment, control and explanation at a mass price, accurate equipment, in-session adaptation, automatic deloads in generators, clean billing, a strong Android and Wear OS product.

## Segment overview

### Takeaway
A crowded label over a small real field: two apps earn at chart level, about ten have a working adaptive engine, and the rest are funnels or new entrants. Platform owners now bundle the basic adaptive plan, so the contest has moved to explanation, control, wearables and distribution.

### Cited Findings
- Size: 366 of about 570 iOS `ai_planner` apps were released in 2026 and 109 in 2025; 227 have no ratings; 27 have 1,000 or more — [SR, `ios/ios_universe.csv`].
- Google Play: 55 `ai_planner` apps, about 54M installs; leaders BodBot 12.5M, Pro Gym Workout 11.8M, FitAI 9.4M, Muscle Monster 8.1M, Fitbod 5.0M — [SR, `android/gp_universe.csv`].
- Positioning map (engine as the company describes it):

| Engine | Session generators | Programme engines | Trackers with suggestions | Human plus AI |
|---|---|---|---|---|
| Declared rules / expert system | Gravl | JuggernautAI, Evolve, RP Hypertrophy, MyFitCoach, Dr. Muscle, Volt | SmartGym | MCI |
| Learned model or undisclosed "AI" | Fitbod (core), FitnessAI, Planfit, Zing, Freeletics, Muscle Monster, Thelo, Arise | — | Motra | Built With Science+, SHRED |
| LLM chat that edits the plan | GymStreak, Gym Bot, Stance, SensAI, FitCraft, Flex AI, uFit, FitAI, Fitbod Coach Beta | Dr. Muscle chat | SmartGym 8, Workout Trainer AI | Zing inside gym apps |
| LLM adviser only | BodBot Signal, Freeletics Coach+ | — | — | — |

  Sources: [Gravl](https://gravl.ai/blog/how-gravl-algorithm-works), [Evolve](https://www.evolvetrainingapp.com/post/how-does-evolve-decide-your-training), [Fitbod CEO](https://www.buzzsprout.com/2432582/episodes/18398750-how-fitbod-uses-ai-to-hyperpersonalize-strength-workouts), [SmartGym](https://smartgymapp.com/features), [GymStreak](https://gymstreak.com/about), [MCI](https://mcisolutions.de), listings in `profiles/ai_planners_appstore_extract.json`.
- Table stakes: quiz-built plan, automatic load and rep targets, swaps and equipment profile, muscle-recovery view, 300–1,100 exercise videos, Apple Watch app, health-store sync, streaks or levels (added or reworked in 2026 by FitnessAI, BodBot, Gravl, GymStreak), lock-screen Live Activity — [SR, version histories in the extract].
- Differentiators held by one to three apps: a reason for each load (Gravl, 18 Aug 2026); wearable readiness (Gravl, 8 Nov 2026); injury-aware plans (Gravl, GymStreak); standalone Wear OS and Garmin (Gravl); API and MCP (Gravl); on-watch natural-language creation (SmartGym 8, 16 Sep 2026); gym equipment mapping (Planfit: 245,000+ gyms); camera rep counting (BodBot beta, Zing, Impakt); scheduled deloads (MyFitCoach, Dr. Muscle); gyms as a channel (Zing) — [listings](https://apps.apple.com/us/app/id6450921637); [Planfit](https://planfit.ai/en/about); [Health & Fitness Association, 13 Apr 2026](https://www.healthandfitness.org/zing-coach-and-new-york-sports-club-partner-to-shape-the-future-of-health-club-member-experience/).
- Direction: Apple's Gym Strength and Google's Health Coach bundle adaptive plans at $9.99 a month, Hevy at about $24 a year (`08_ai_technology_trends.md`); Fitbod's list shows three price generations — $9.99 labelled legacy, $12.99 (quoted by a 2023 roundup), $15.99 now — [SR, [listing](https://apps.apple.com/us/app/id1041517543); `expert/roundup_log.csv`].
- Users on the "AI" label: "AI non-existant, just algorithms" (BodBot, 6 Nov 2025); "Just use free ai" (GymStreak, 17 May 2026); "I'm not sure where the AI is" (Fitbod, 30 Nov 2026) — [UR, App Store review feeds].

### Inferences
- [I] The label no longer differentiates; the rule engines that explain themselves are winning reviews.
- [I] Unserved needs, each backed by reviews in the dossiers: (1) a free period long enough to feel adaptation; (2) RIR or RPE and editable progression at $10–15 a month; (3) equipment lists that match real gyms; (4) re-planning when a machine is taken or a set fails; (5) automatic deloads in a generator; (6) cancellation that works where the user bought; (7) Android with a standalone Wear OS app; (8) offline logging and export.

### Gaps
- No independent test of any engine's programming quality. Segment labels are the harvesters'. fitbod.me, RP's and Volt's sites were blocked; the search budget (six queries) is spent.

## Comparison table (A-list)

Prices are US App Store monthly / annual, with the Australian monthly price in brackets [SR]. "W-avg" is the written-review average from the review-mining dataset (store, window, n) or, where marked †, the share of one- and two-star reviews in my latest-50 sample.

| App | Engine and feedback | Price; free tier | iOS US ratings; Play installs | US grossing iOS / Play | W-avg | Momentum |
|---|---|---|---|---|---|---|
| Fitbod | Learned model; logged sets and edits; recovery map | $15.99 / $95.99 (A$24.99); none | 292,250 (4.81); 4.97M | #24 / #11 | iOS 90d 3.69 (339) | Revenue up, sentiment down |
| FitnessAI | Learned model; logged sets | $19.99 / $89.99 (A$29.99); none | 56,041 (4.70); 99K | – / – | iOS 12m 2.69 (81) | Harvested |
| SmartGym | Rules plus Apple language models; effort rating | $9.99 / $59.99 (A$14.99); 2 routines | 35,290 (4.70); not on Play | – | iOS 12m 4.14 (335) | Up |
| Zing AI | "Proprietary AI"; daily check-ins; chat | $18.99 / $59.99 inferred (A$29.99); not found | 30,782 (4.77); 620K | – / – | iOS 12m 4.04 (150) | Pivot to gyms |
| Freeletics | "Human-augmented AI"; intensity rating | multi-month $34.99–79.99; 34 workouts | 22,302 (4.64); 38.9M | – / – (DE #19 / #13) | Play 90d 2.53 (45) | Flat |
| GymStreak | LLM coach edits plan | unlabelled $9.99–100.99; preview only | 15,903 (4.70); 594K | – / – | Play 12m 1.63 (131) | Down |
| Gravl | Declared rules; Easy/Ideal/Hard; readiness | $14.99 / $79.99 (A$22.99); 3 workouts | 6,928 (4.90); 1.52M | #52 / #12 | Play 90d 4.26 (145) | Up fast |
| Planfit | Undisclosed AI on gym data | $11.99–14.99 / $79.99–89.99; free plan and log | 8,656 (4.76); 1.43M | – / #167 | iOS 12m 3.31 (39) | Steady |
| BodBot | Undisclosed algorithm; tests; LLM adviser | $19.99 / $59.99 (A$24.99); free tier | 2,913 (4.76); 12.5M | – / – | Play 90d 4.0 (123) | Active |
| Dr. Muscle | Rules (DUP, RIR, auto-deload); reviewed chat | $49.99 / $399.99 (A$79.99); 14-day trial | 380 (4.49); 100K | – / – | 38% low† | Niche |
| JuggernautAI | Expert system; readiness and RPE | $34.99 / $349.99 web (A$50.99); 2-week trial | 5,653 (4.85); 104K | – / #141 | iOS 12m 3.48 (21) | Rebuilt Aug 2026 |
| Evolve | Expert system; readiness | $20.99 / $219.99, web $14.99 / $131.99; none | 438 (4.53); 14K | – / – | 42% low† | Slow |
| MyFitCoach | Rules; RIR; weekly recovery; 4+1 deload | $9.99 / $59.99 (A$16.99–19.99); none | 6,909 (4.62); 936K | – / #184 (DE #41 / #44) | iOS 12m 3.22 (106) | Sliding |
| RP Hypertrophy | Feedback rules (pump, soreness, workload) | $34.99 / $299.99 (A$59.99); none | 358 (4.41); 45K | – / #160 | 8% low† | New in stores |
| Arise | Undisclosed; quests and XP | "Arise Pro" $4.99–59.99; none | 20,996 (4.76); 2.29M | – / #51 | iOS 90d 1.86 (49) | Down |

Sources: `ios/ios_universe.csv`, `android/gp_universe.csv`, `pricing/pricing_matrix.csv`, `profiles/ai_planners_appstore_extract.json`, `reviews/ai_coaching/review_stats_ai_coaching.csv`, `profiles/ai_planners_recent_reviews_sample_stats.csv`.

## How plans are generated and adapted

### Takeaway
Companies that publish their method describe rules. Fitbod alone documents a learned model at the core. LLMs sit on top as chat, and where they hold the plan, reliability becomes the product.

### Cited Findings
- **Fitbod**: began as "an optimization problem" with random-forest models, added rules, and now runs an in-house LLM-based model trained on about 100M workouts to pick the next workout, plus a neural network for loads; recovery is estimated per muscle — [CS, [CEO, 26 Dec 2025](https://www.buzzsprout.com/2432582/episodes/18398750-how-fitbod-uses-ai-to-hyperpersonalize-strength-workouts)].
- **Gravl**: equipment as a hard filter, ranked candidates "with a controlled amount of randomness", loads from an estimated one-rep max, a rep ladder before each weight step, an Easy / Ideal / Hard rating as "the steering wheel", a cap of about 10% per session — [CS, [16 Jul 2026](https://gravl.ai/blog/how-gravl-algorithm-works)]. Deloads are user-set periods excluded from the maths — [help centre](https://gravl.ai/help/deload-weeks-everything-you-need-to-know).
- **MyFitCoach**: reps, weight and RIR targets per set; four training weeks then a deload; after each deload volume holds if the lifter progressed, falls if recovery was poor, rises if recovery was good without progress — [CS, [help centre, 1 Oct 2025](https://intercom.help/myfitcoach/en/articles/8002088-how-does-myfitcoach-s-volume-adjustment-work)].
- **JuggernautAI**: questionnaire "archetype", individual volume landmarks, readiness check-in before each session, top-set and back-down RPE within it, weekly, block and programme reviews — [CS, [help centre](https://help.jtsstrength.com/en/articles/3-how-juggernautai-is-individualized-to-you)].
- **Evolve**: "At the heart of Evolve is an Expert System"; MEV and MRV estimates, weak-point analysis, readiness, blocks of three to eight weeks — [CS, [4 Feb 2025](https://www.evolvetrainingapp.com/post/how-does-evolve-decide-your-training)].
- **SmartGym**: adjusts after each session and "rewrites the entire program" at transition points; version 8 creates workouts from a description, on the watch too — [CS, [features](https://smartgymapp.com/features); SR, [listing](https://apps.apple.com/us/app/id922744883)].
- **GymStreak**: the coach "builds and edits workouts, suggests your next weights, flags plateaus" — [CS, [about](https://gymstreak.com/about)]; 2026 notes cite "model errors" and "assistant hangs" — [SR, [listing](https://apps.apple.com/us/app/id1371187280)].
- **Dr. Muscle** automates undulating periodisation, rest-pause, RIR and deloads, with human review of chat answers — [CS, [offer page](https://dr-muscle.com/discount)]. **RP Hypertrophy** adjusts weekly from pump, soreness and workload — [CS, [RP](https://rpstrength.com/pages/hypertrophy-app)].
- **Planfit, Zing, Freeletics, FitnessAI, BodBot, Arise** name data or "AI" without method — [Planfit](https://planfit.ai/), [Freeletics](https://www.freeletics.com/en/blog/posts/how-freeletics-coach-gets-you/), [FitnessAI](https://www.fitnessai.com/), [BodBot](https://www.bodbot.com/Help.html).

### Inferences
- [I] A three-level effort rating is the cheapest feedback users accept; RIR entry belongs behind an "advanced" switch.
- [I] Chat works as an editor with approval (Stance, SensAI's December change), not as the only control.

### Gaps
- RP's RIR and deload rules, Fitbod's deload handling, and the engines of Planfit, Zing, BodBot and Arise: not found.

## Pricing, free tiers and paywalls

### Takeaway
The mass price is $10–20 a month and $60–96 a year behind a short trial; proof-before-payment is scarce and resented.

### Cited Findings
- Fitbod $15.99 / $95.99 with $12.99 / $79.99 and "Legacy Pricing" $9.99 / $59.99 still listed; AU A$24.99 / A$149.99 — [SR, [US](https://apps.apple.com/us/app/id1041517543), [AU](https://apps.apple.com/au/app/id1041517543)].
- Fitbod's old offer was three free workouts — [CS, [Sub Club](https://share.transistor.fm/s/68380406/transcript)]; reviewers now report "a 7 day trial, but you can't even open the app unless you give credit card info" (30 Nov 2026) — [UR].
- Gravl: "you can log 3 workouts for free, or 5 if you are in South America"; lifetime only on the web — [CS, [help](https://gravl.ai/help/managing-your-subscription), [lifetime](https://gravl.ai/help/gravl-lifetime-plan)].
- SmartGym free: 2 routines, 3 workouts of history; Premium+ $9.99 / $59.99; family $16.99 / $99.99 — [CS, [pricing](https://smartgymapp.com/pricing)].
- Web undercuts in-app at Evolve ($14.99 against $20.99) and JuggernautAI sells its annual plan only on the web — (`04_pricing_monetization_paywalls.md`; [JuggernautAI](https://www.juggernautai.app/pricing)).
- Weekly plans: FitnessAI $3.99, Thelo $9.99, SHRED $9.99, HealthMeter $12.99–14.99 — [SR, extract].
- Planfit runs "Plan A" to "Plan E" price tests and ads on Android — [SR, [listing](https://apps.apple.com/us/app/id1511876936)].

### Inferences
- [I] A generous free tier is the cheapest differentiator against Fitbod, at the cost of paid-funnel economics.
- [I] Web checkout improves margin and confuses cancellation (MyFitCoach).

### Gaps
- Zing's and GymStreak's plan lengths; Arise's; exchange rate not checked for the AU comparison.

## Scale, companies and growth

### Takeaway
One company has scale (Fitbod), one has velocity (Gravl); most others are small private firms with no disclosed numbers.

### Cited Findings
- Fitbod: about 50 staff, $4.66–5.3M raised, cash-flow positive; Meta is its largest paid channel — (`11_founder_stories_build_lessons.md`).
- Gravl: founder-stated $440K in a month from 70,000 subscribers (Nov 2025), 13–14 people, ads about a third of revenue, paid creators — (`11_founder_stories_build_lessons.md`, `10_aso_growth_marketing.md`).
- Zing: "850,000+ paying users" — [CS, [partner page](https://partner.zing.coach/)]; New York Sports Club's "MYCO" coach runs on Zing — [PR, [13 Apr 2026](https://www.healthandfitness.org/zing-coach-and-new-york-sports-club-partner-to-shape-the-future-of-health-club-member-experience/)].
- FitnessAI: sold at about 4x EBITDA with around $4M ARR, buyer unnamed — [CS via [Latka](https://getlatka.com/blog/superwall-revenue-ceo)]; its developer name now also carries StepBet and DietBet — [SR, `ios/ios_universe.csv`].
- Planfit: 4M+ users, 245,000+ gyms mapped; South Korea has 30,223 ratings against 8,656 in the US — [CS, [about](https://planfit.ai/en/about); SR, iTunes lookup].
- MyFitCoach GmbH, Hannover — [CS, [imprint](https://www.myfitcoach.app/en/imprint)]; SmartGym's CEO is Matt Abras — [CS, [site](https://smartgymapp.com/)]; Arise is sold by two Spanish companies — [SR, listings].
- Adapty bands: Fitbod $1M a month, Gravl, Planfit, SmartGym, Muscle Monster $100K, JuggernautAI and Arise $50K — [TP, `market/adapty_paywall_library_hf_revenue_bands_2026-12.csv`].
- Australia: App Store rating counts are Fitbod 9,948, Freeletics 3,675, Zing 1,718, FitnessAI 1,711, GymStreak 1,628, SHRED 1,557, SmartGym 1,283, Arise 1,189, Planfit 1,120, MyFitCoach 1,097, uFit AI 961, Gravl 449. Fitbod is grossing #24 on iOS and #23 on Play there; Gravl #61 on iOS and #13 on Play, where it is also free #36 — [SR, `ios/ios_apps_master_full.json.gz`, `android/gp_apps_master.json`].

### Inferences
- [I] No A-list company besides Zing and Freeletics is venture-scaled; a small team can match feature breadth.

### Gaps
- Revenue for every app except Fitbod, Gravl and Planfit; headcount for most.

## Recent trajectory and user verdict

### Takeaway
Release notes and written reviews agree: Gravl and SmartGym are improving, Fitbod is drifting from its core users, GymStreak and Arise are in trouble.

### Cited Findings
- Fitbod: 25 releases from 18 May to 10 Dec 2026, all "Bug fixes and improvements" — [SR, [listing](https://apps.apple.com/us/app/id1041517543)]. A "Coach Beta" that explains each target is in reviews from 28 Jun 2026. Of 22 reviews mentioning it since June, about 11 are critical and 6 favourable: "Per exercise messaging on why the ai has scheduled what it did … extremely helpful" (2 Sep) against "There is no way to remove the AI ChatBot" (14 Aug) and "Too much AI nonsense now" (26 Nov) — [UR, `reviews/ai_coaching/reviews_ai_coaching.jsonl.gz`; my count].
- Gravl: Garmin and Levels (11 Jul), Injuries (24 Aug), reasons for loads (18 Aug), Readiness (8 Nov); 90-day written averages 4.21 iOS, 4.26 Play — [SR; review-mining dataset].
- SmartGym: version 8 (16 Sep), foldable iPhone support (18 Nov); "All workout data prior to February 2026 disappeared" (8 Dec) — [SR/UR].
- GymStreak: fourteen releases from 17 Mar to 27 Aug 2026, then none; Play written average 1.63 over twelve months, 0.2% of reviews answered — [SR; review-mining dataset].
- JuggernautAI: "completely rebuilt" on 11 Aug 2026, twelve fix releases by 10 Oct — [SR, [listing](https://apps.apple.com/us/app/id1515756471)].
- RP Hypertrophy: native apps since 21 Dec 2025; 42 of the latest 50 US reviews are four or five stars — [SR/UR].
- Arise: no release since 28 Sep 2026; 37 of the latest 50 US reviews are one or two stars — [SR/UR].
- Low-star themes at scale: pricing or paywall appears in 58–77% of one- and two-star App Store reviews of Fitbod, FitnessAI, Zing, Freeletics, MyFitCoach, JuggernautAI and Arise; billing or cancellation in 64% for MyFitCoach, 56% for Zing, 48% for FitnessAI and Freeletics; bugs lead only for Gravl (39%) and Dr. Muscle (65%) — [`reviews/ai_coaching/theme_matrix_ai_coaching.csv`].
- Roundups: Fitbod "best AI" at two publishers, absent from BarBend and Fortune; JuggernautAI on seven lists; SHRED Fortune's best overall — (`07_expert_reviews_awards.md`).

### Inferences
- [I] Explanations are welcome; a chat layer that cannot be dismissed is not. Ship AI coaching as opt-in.

### Gaps
- Fitbod's coach model, launch date and opt-out status; why GymStreak stopped; Arise's operator history.

## Condensed profiles

**A-list**
- **Fitbod** — daily generated sessions, 1,000+ videos, Watch and Wear OS tile; top of iOS search. Weak on free access, billing trust, Android and release transparency. *Lesson*: protect the core loop; make AI optional.
- **FitnessAI** — set-by-set algorithm, hard paywall, weekly plan; sold by its founder. *Lesson*: funnels monetise and sour reviews.
- **SmartGym** — Apple-only log with Smart Trainer, cheapest paid tier, award record. *Lesson*: platform speed wins featuring.
- **Zing AI** — beginner coach with chat, camera and body scan; now sold through gyms. *Lesson*: operators will brand their own AI coach.
- **Freeletics** — bodyweight brand with gym journeys, 38.9M Play installs, German strength. *Lesson*: prepaid terms breed refund anger.
- **GymStreak** — LLM coach plus food photos; stalled since August. *Lesson*: reliability and free logging matter more than chat.
- **Gravl** — explainable progression, every wearable, API; fastest riser. *Lesson*: copy the clarity; compete on free access and equipment data.
- **Planfit** — free plan and machine guide, equipment map, Korean base. *Lesson*: gym data is an asset.
- **BodBot** — assessments and adaptation; leads Play "AI" search. *Lesson*: Android terms are winnable; onboarding must be short.
- **Dr. Muscle** — automates advanced methods at $49.99. *Lesson*: the features are wanted, the price is not.
- **JuggernautAI** — powerlifting auto-regulation at $34.99. *Lesson*: coach brand plus readiness earns a premium.
- **Evolve** — expert system for meet prep; web cheaper. *Lesson*: publish the method, sell on the web.
- **MyFitCoach** — RIR, recovery questions, 4+1 deloads at $9.99. *Lesson*: best low-price template for progression logic.
- **RP Hypertrophy** — audience-led mesocycle app at $34.99. *Lesson*: voice beats software.
- **Arise** — anime quest shell, hard paywall, collapsing reviews. *Lesson*: gamify the habit, not the paywall.

**B-list and other tier-1/2 apps** (details in the dossier)

| App | Key facts [SR unless noted] | Note |
|---|---|---|
| Pro Gym Workout | 11.8M Play installs, ads; iOS twin 4,522 ratings | Old plan library relabelled AI |
| Muscle Monster | 8.1M installs; India grossing #3; 11,947 iOS ratings | 62% of Play five-stars ≤3 words |
| FitAI (Social Tech) | 9.4M installs, 488K ratings; Play US grossing #71 | Adds RPE-based targets; probable iOS sibling by Future Soft |
| Thelo | iOS only; 4,626 ratings since Jan 2025; weekly $9.99 | Body-scan funnel |
| uFit AI | iPhone only; 4,371 ratings in 14 months; AU 961 | Bundles every 2026 feature |
| Motra | 3,078 ratings; owned by WHOOP | Leaves the App Store 31 Mar 2027 |
| Built With Science+ | 6,283 ratings; $29.99 / $189 | YouTube audience, web quiz |
| Coachify AI | 2,027 ratings; #3 "ai workout" | Small apps can rank on AI terms |
| Flex AI | 2,418 ratings; last release 9 Apr 2026 | Reported shut in March 2026 |
| MCI | German grossing #6 iOS, #10 Play | AI plan plus sports scientists |
| Aaptiv | 57,662 ratings; Play 3.63 | Audio classes, AI label |
| SensAI | 45 ratings; $6.99 a month | Added manual editing 5 Dec 2026 |
| Workout Trainer AI | 13.9M Play installs | Legacy library renamed |
| Stance | 135 ratings since Jul 2026 | Approval before any change |
| Impakt | 239 ratings | Camera reps and social |
| Flex Aura | 302K Play installs | India-first pricing |
| SHRED | 40,512 ratings; 9 first-ten terms; $19.99 | Coach plans plus AI; affiliate favourite |
| Volt | 16,947 ratings | Sport-specific plans |
| Keep Trainer | 8.6M Play installs | Little US activity |
| HealthMeter | 3,885 ratings since Sep 2025 | Weekly-priced bundle |
| Gym Bot | 1,103 ratings, 4.91 | Chat-first generator |
| Top Challenger | US free #82 | Social XP layer |
| REPP, hlth. coach, FitCraft | under 50 ratings each | New entrants |

## Threats and lessons for a new entrant

### Takeaway
Gravl is the product to beat and Fitbod the position to take; neither serves users who want to try before paying or to steer their own progression.

### Cited Findings
- Evidence for each point is in the sections above and, with URLs and labels, in `profiles/ai_planners_dossiers.md`; key store facts are in `profiles/ai_planners_comparison.csv`.

### Inferences
- [I] **Build**: a transparent rule engine (estimated one-rep max, effort rating, optional RIR, automatic deload weeks) with a reason shown for every change.
- [I] **Offer**: unlimited free logging and a free plan; charge for adaptation depth, watch apps and analysis; one checkout per store with in-app cancellation.
- [I] **Avoid**: an LLM that owns the plan, camera claims that hold only in onboarding, rating prompts after every workout, silent release notes.
- [I] **Open flanks**: Android and Wear OS, real gym equipment lists, Apple Watch auto-detection after Motra closes, Australian users who already pay A$23–25 a month.
- [I] **Expect**: platform coaches at $9.99 a month, gyms offering branded AI coaches, and a new "AI planner" listing roughly every day.

### Gaps
- No usage or retention data for any app; lessons rest on listings, company statements and written reviews.
