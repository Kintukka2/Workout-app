# 14 · Store reviews of strength-training trackers (App Store + Google Play, collected 11 Dec 2026)

Corpus: 35,224 unique reviews of 17 logging-first gym apps (reviewer names, reply greetings and self-signatures removed, best effort): `"/home/user/Workout-app/research_data/Gym workout apps store research/reviews/trackers/reviews_trackers.jsonl.gz"`. Tables in the same folder, cited by tag: [RS] stats · [RM] by month · [RV] by version · [TM] themes · [CM] competitor mentions · [SF] switching flows · [FR] feature requests · [SG] price and incident signals · [IC] incident checks · [WS] watches · [PP] price points · [PM] prompt mentions · [SC] other checks · [Q] 337 verified quotes · [D] per-app dossiers. Scripts: `DATA/scripts/reviews_trackers_*`. Labels: **[S]** store-reported · **[C]** counted by script · **[R]** read in the stratified sample · **[I]** inference. All figures as of 11 Dec 2026.

## Key findings

1. **Money and change separate 1★ from 5★; missing features do not** [C]. Pricing or paywall appears in 57% of 1★ reviews against 20% of 5★; updates or redesign 27% vs 7%; billing 15% vs 1%; bugs 16% vs 4%; log-in 12% vs 1%. Feature requests (16% vs 14%) and watches (2% vs 2%) do not discriminate. 5★ reviews talk about easy logging (29%) and progress (20%) [TM].
2. **Taking away what people already had is the worst trigger** [C]. StrongLifts went subscription-only: 12-month review average 1.47 on Google Play (n=542) and 2.22 on the App Store (n=416) against store ratings of 4.17 and 4.85 [S]; 414 of its 1,682 core reviews mention a lifetime or one-time purchase [RS][SG].
3. **Hevy is the benchmark and the destination** [C]: 4.76 across 7,416 Google Play reviews in 12 months, 600–760 reviews a month per store, 2.1% of core reviews at 1–2★; named as the app people left for in 37 reviews of other apps (next: paper or notes, 12) [RS][CM].
4. **Free-tier design matters more than price level** [C][R]. Outside StrongLifts, free-tier praise appears in 7.3% of reviews (4.26★), paywall complaints in 3.0% (2.71★); the anger is about capped logging, not paid analytics [SG].
5. **Lifetime plans are liked where sold and requested where absent**: 169 mentions at 4.17★ outside StrongLifts (Hevy 60 at 4.9★); reviewers of five other apps ask to pay once [SG][Q].
6. **Trial-to-annual conversion produces the billing disputes** [C]: Liftoff 48 core reviews ("$80" named 17 times), Lyfta 31, Stronger 22, JEFIT 22; they average 1.5★ [SG][PP].
7. **Redesigns cost half a star to a star for months** [C]: Strong v6 (Google Play, March 2025: 131 reviews at 3.15), JEFIT (App Store, May–July 2025: 2.26–2.71), StrengthLog v9 (September 2026: 3.46 and 3.62) [RM][RV].
8. **Apple Watch is the iOS pain point** [C]: 27% of Strong's App Store reviews mention a watch and 16% describe a watch problem; sync appears in 44% of App Store watch-problem reviews. Wear OS shows up mostly as a request [WS].
9. **The same gaps recur in 14–15 of 17 apps** [C]: equipment and per-side variants, custom exercises, exercise videos, cardio, finer rest timers, charts, folders [FR].
10. **AI is welcome as an analyst, resented as a pushy coach** [C][R]: Hevy's ChatGPT / Claude connection is named in 49 US reviews in November–December 2026 (the 86 Hevy reviews naming an assistant average 4.7★); JEFIT, Stronger and Symmetry draw complaints about AI pop-ups, AI-broken updates or "AI slop" [IC][SC][Q].
11. **iOS and Android reviewers rate alike but write differently** [C]: app-weighted averages 3.99 vs 3.95; median 32 vs 14 words; 5★ reviews of three words or fewer 4.7% vs 17.5% [RS].
12. **Prompting is visible, incentives are not** [C][R]: 39 reviews mention rating prompts or fake reviews, none a reward. Three-word-or-shorter 5★ reviews are 49% of BG.Studio's, 47% of Symmetry's and 39% of Liftoff's Google Play reviews [PM][RS].
13. **Developer replies range from 0.2% to 100% of Google Play reviews and do not track ratings** [C]: Alpha Progression 100%, Setgraph 97%, StrengthLog 93%; Hevy 3%, Liftoff 2%, FitNotes 0.2% [RS].

## 0. Method, coverage and limits

### Takeaway
Each app is represented by its newest and its most helpful reviews: a recent window, not its history. Windows run from 20 days (Hevy, App Store) to nine years (RepCount, App Store).

### Cited Findings
- App Store reviews RSS: US pages 1–10 most recent and 1–4 most helpful for 15 apps; AU and GB pages 1–4 for the five largest (Strong, Hevy, Liftoff, StrongLifts, JEFIT): 8,311 reviews. Google Play (us / en): about 900 newest and 300 most helpful per app, deepened for Hevy, Liftoff, BG.Studio, Symmetry and Lyfta to cover 90 days: 26,913 reviews. Review dates: 30 Mar 2017 to 10 Dec 2026 [C][RS].
- FitNotes (James Gay) and BG.Studio's "Gym Workout Tracker & Fitness" are Android-only; iOS apps named FitNotes are other publishers — `android/gp_android_vs_ios_match.csv`.
- Trend, star and reply statistics use recency samples only; theme shares use the core sample (21,355 US reviews) [RS][TM].
- Themes are regex versions of the README dictionary: 112 of 130 random hits were on-theme (86%) in a hand check; direction of competitor mentions 40 of 44. 35% of Google Play and 12% of App Store reviews are too short to carry a theme [C][TM][CM].
- Reading: 804 reviews, at most 56 per app, cut at 400 characters — `reading_sample_trackers.csv`. Every quote was checked verbatim against the corpus by script [Q].

| App · links | App Store US: n, from | 12-m avg (n) | Google Play: n, from | 12-m avg (n) | Store rating AS / GP [S] | GP replies: all (1–2★), median days | GP 5★ ≤3 words |
|---|---|---|---|---|---|---|---|
| Strong [AS][a1] [GP][g1] | 500, May 2025 | 3.85 (287) | 900, Oct 2023 | 3.69 (190) | 4.86 / 4.28 | 9% (20%), 13.6 | 5% |
| Hevy [AS][a2] [GP][g2] | 500, 21 Nov 2026 | 4.88 (500)* | 8,100, Oct 2025 | 4.76 (7,416) | 4.92 / 4.88 | 3% (46%), 5.5 | 13% |
| JEFIT [AS][a3] [GP][g3] | 500, Jan 2025 | 3.55 (249) | 900, Sep 2025 | 3.97 (712) | 4.76 / 4.50 | 30% (93%), 1.0 | 9% |
| Liftoff [AS][a4] [GP][g4] | 500, May 2026 | 3.86 (500)* | 3,900, Nov 2024 | 4.41 (2,674) | 4.83 / 4.75 | 2% (18%), 2.4 | 39% |
| Lyfta [AS][a5] [GP][g5] | 340, Feb 2023 | 3.92 (75) | 1,200, Oct 2025 | 4.25 (1,048) | 4.81 / 4.73 | 27% (99%), 4.5 | 24% |
| RepCount [AS][a6] [GP][g6] | 500, Mar 2017 | 4.81 (100) | 532, Oct 2019 | 4.33 (63) | 4.85 / 4.84 | 73% (100%), 1.7 | 12% |
| Setgraph [AS][a7] [GP][g7] | 339, Jun 2017 | 3.84 (55) | 94, Aug 2023 | 3.16 (31) | 4.72 / 3.97 | 97% (98%), 6.8 | 5% |
| Boostcamp [AS][a8] [GP][g8] | 386, Oct 2020 | 3.30 (84) | 900, Aug 2023 | 3.70 (243) | 4.85 / 4.76 | 54% (50%), 6.8 | 12% |
| StrongLifts 5x5 [AS][a9] [GP][g9] | 500, Aug 2025 | 2.22 (416) | 900, Aug 2025 | 1.47 (542) | 4.85 / 4.17 | 21% (21%), 0.6 | 2% |
| FitNotes [GP][g10] | – | – | 900, May 2025 | 4.81 (523) | – / 4.81 | 0.2% (0%), – | 9% |
| Symmetry [AS][a11] [GP][g11] | 135, Jun 2025 | 4.25 (118) | 1,487, Jun 2025 | 4.63 (1,315) | 4.80 / 4.79 | 30% (56%), 0.3 | 47% |
| Alpha Progression [AS][a12] [GP][g12] | 263, Apr 2021 | 4.67 (58) | 900, Jun 2025 | 4.74 (553) | 4.92 / 4.80 | 100% (100%), 0.7 | 13% |
| StrengthLog [AS][a13] [GP][g13] | 251, Jun 2021 | 4.52 (75) | 794, Dec 2018 | 4.29 (152) | 4.85 / 4.65 | 93% (88%), 3.6 | 7% |
| MacroFactor Workouts [AS][a14] [GP][g14] | 308, Jan 2026 | 4.10 (308) | 466, Jan 2026 | 4.16 (466) | 4.84 / 4.75 | 1% (7%), 3.3 | 6% |
| Gym WP [AS][a15] [GP][g15] | 89, Aug 2021 | 3.74 (35) | 900, Jul 2022 | 3.83 (145) | 4.80 / 4.53 | 79% (76%), 5.9 | 24% |
| BG.Studio [GP][g16] | – | – | 2,100, Jul 2026 | 3.67 (2,100)* | – / 4.42 | 7% (20%), 5.7 | 49% |
| Stronger [AS][a17] [GP][g17] | 389, May 2022 | 3.06 (210) | 746, May 2022 | 2.97 (202) | 4.77 / 4.65 | 10% (5%), 0.1 | 22% |

\* sample does not reach back 12 months. Source: [RS]; store ratings from `store_ratings_trackers.csv` (iTunes lookup, Play listing).

### Inferences
- Review averages sit 0.1–3 stars below store ratings because star-only ratings never reach the feeds; read trends review-against-review.

### Gaps
- The App Store RSS carries no developer replies and at most 500 recent reviews; Hevy's and Liftoff's iOS reviews before mid-2026 are not covered. Its JSON flavour returned empty pages for three series that the XML flavour served (handled in `reviews_trackers_01_fetch_ios.py`).

## 1. Per app: praise, complaints, requests, incidents

### Takeaway
Apps that kept logging free and stable (Hevy, FitNotes, RepCount, Alpha Progression) hold 4.3–4.9 in reviews; apps that tightened the free tier, pushed AI or redesigned (StrongLifts, Stronger, JEFIT, Boostcamp, Lyfta, StrengthLog) sit 0.3–2.5 stars lower.

### Cited Findings
Percentages are theme shares within 4–5★ (praise) or 1–2★ (complaints) core reviews [C][TM]; wording from reading [R]; request counts [FR]; incidents [RM][RV][IC]. Five-item lists, trends and 13–29 quotes per app: [D].

| App | Praised most | Complained about most | Asked for | Dated incident |
|---|---|---|---|---|
| Strong | Uncluttered logging 46%; history and PRs 33% | Apple Watch sync (16% of iOS reviews); post-update bugs 36%; 3-template cap, $99 lifetime 32%; log-in 25% | Watch 58; custom exercises 49; rest timer 41; pause | v6 on Google Play, Feb–Mar 2025: March 3.15. Wear OS app Nov 2026 |
| Hevy | Easy logging 39%; graphs 31%; free tier, low price 29% | Forced social feed; watch disconnects; Health Connect sync (36 low reviews) | Per-set rest timer; notes that carry over | Health-data consent required from 2 Dec 2026: 6 reviews, all 1–2★ |
| JEFIT | Exercise library, plans, progress 24% | Constant UI changes 49%; upsell pop-ups, price 39%; AI prompts | Watch 28, equipment 25; sliders; pause | App Store May–Jul 2025: 2.26–2.71 |
| Liftoff | Ranks and streaks 21%; friends 16% | Trial then $79.99 a year without reminder (billing 33%); paywall after "free" ads 54%; lag | Nutrition 21; log afterwards | Billing wave from June 2026; Dec 2026 UI update |
| Lyfta | Free core 19%; videos | Questionnaire, account and trial before use 54%; refunds refused 26% | Per-set timer; custom exercises | Google Play 4.45 (Jan–Mar 2026) to 4.0–4.2 (Jun–Nov) |
| RepCount | Simplicity 44%; stats 25%; no ads | Charts behind $29.99 a year 49% (59 low reviews) | Charts 13; folders 11 | None |
| Setgraph | Quick set logging 42%; progress 35% | "Pay to log" 51%; Android behind iPhone, with ads | Charts 16; timer 13; swap exercise | Sep 2022 feature removals (3.15) |
| Boostcamp | Free coach-written programs 37% | Free features moved to Pro 46%; slow, buggy 39% | Reorder 14; lifetime licence | Rest timer paywalled Dec 2022, free again Nov 2026 |
| StrongLifts 5x5 | The 5x5 plan 49%; simple 45% | Lifetime "Power Pack" voided 92%; history locked | Legacy access; export | Android v4.0 Aug 2025; iOS Jan 2026; Sep 2026: 1.31 (n=52) |
| FitNotes | Simple, fast 56%; graphs 27%; no ads 18% | Supporter app needed for some entry types (26 low reviews) | Charts 18; folders 17; backup 14 | None; flat at 4.8 |
| Symmetry | Muscle ranks, motivation 8% (41% of iOS reviews Spanish or Portuguese [SC]) | Trial screen with no exit 36%; ads that promised a free app | Supersets; reminders | App Store Dec 2026: 2.83 (n=12) |
| Alpha Progression | Progression advice 29%; equipment-aware plans 27% | Subscription only, trial billing 69% (83 low reviews) | Equipment 23; cardio 16; export | None |
| StrengthLog | Generous free version 33%; programs 23% | v9 redesign 28%; $16–17 a month | One-time payment | v9, Sep 2026: 3.46 / 3.62; 5-template cap Oct 2026 |
| MacroFactor Workouts | Auto-progression; equipment profiles | Over-engineered UX 50%; rigid generator 38% | Equipment 26; videos 23; watch 18 | Launch Jan 2026: 385 reviews at 4.3; App Store 3.3–3.9 since April |
| Gym WP | Animations, plans | Growing paywall 54%; rating prompts | RIR; pause | iOS free tier cut Oct 2025 |
| BG.Studio | Free offline workouts | Ads before any use 56% | Fewer ads | Oct 2026: 730 reviews at 3.43 |
| Stronger | Strength score 17%; friends | Card needed before any use 57%; freezes | Social 16; cardio 14; pause | Google Play Jan 2026: 71 reviews at 2.51; AI update Dec 2026 |

One quote per app (more in [D]):
- Strong: "The Apple Watch <-> iPhone sync engine is *terrible*." (App Store, 2026-06-03, 1★)
- Hevy: "fire app, crazy value, nothing else comes close to the amount of features this app has" (Google Play, 2026-12-09, 5★)
- JEFIT: "with every update they seem to manage to make the UI just a bit more unbearable" (Google Play, 2026-12-07, 3★)
- Liftoff: "Accepted the 7-day free trial and was immediately charged for a full year of Pro." (Google Play, 2026-05-27, 1★)
- Lyfta: "once I get to the last page it says it’s free for 2 weeks and then $60/year" (App Store, 2026-10-04, 1★)
- RepCount: "Statistics are a pay feature, so a notepad has the same functionality as this app." (Google Play, 2019-12-07, 1★)
- Setgraph: "Block the other features, not the ability to record a single set." (App Store, 2023-06-04, 2★)
- Boostcamp: "Used to be great and now ruined by greed" (App Store, 2025-05-25, 1★)
- StrongLifts: "I feel like historical data is being held hostage." (Google Play, 2026-12-01, 1★)
- FitNotes: "no subscription and just the right features you need to track progress" (Google Play, 2026-11-27, 5★)
- Symmetry: "the advertisment on tiktok said it was free but it isnt free at all" (Google Play, 2026-08-03, 1★)
- Alpha Progression: "this app makes progressive overload so easy!" (App Store, 2026-11-24, 5★)
- StrengthLog: "they made what was working worse by pushing social & gamification features to the top" (App Store, 2026-09-18, 2★)
- MacroFactor Workouts: "I paid for a tool and got a maze." (App Store, 2026-01-31, 1★)
- Gym WP: "I'd pay $40 for this once to own it, but yearly?" (Google Play, 2023-11-02, 2★)
- BG.Studio: "It feels less like an app and more like an advertising platform." (Google Play, 2026-08-13, 1★)
- Stronger: "There's zero option to use this app for free." (Google Play, 2026-01-10, 1★)

### Inferences
- Replies do not rescue a rating: Setgraph (97% replied) sits at 3.2 on Google Play, FitNotes (0.2%) at 4.8. Replies stopped during crises: StrongLifts 5%, Stronger 0% in the last 12 months [RS].

### Gaps
- Complaint profiles of Hevy, RepCount, FitNotes, Alpha Progression and Symmetry rest on fewer than 100 low-star reviews each.

## 2. What separates 5-star from 1-star experiences

### Takeaway
One-star reviews are about trust: charges, lost access or data, an update breaking a habit. Five-star reviews are about the daily loop working.

### Cited Findings
- Pooled core sample, 3,413 one-star and 13,545 five-star reviews, share mentioning each theme (1★ vs 5★): pricing_paywall 57.0 vs 19.8; updates_redesign 27.0 vs 6.8; bugs_crashes 16.3 vs 3.8; billing_cancel_refund 15.4 vs 1.0; account_login 11.8 vs 1.2; ads 11.1 vs 3.2; data_loss_sync 7.6 vs 1.9 [C][TM].
- Reverse: logging_ux_speed 14.6 vs 29.0; progress_analytics 7.9 vs 20.1; motivation_results 3.6 vs 15.1; exercise_library 3.5 vs 10.1 [C][TM].
- Without the two outliers (StrongLifts, BG.Studio): pricing 47.5 vs 20.4, bugs 23.4 vs 3.7 [C][TM].
- Pricing is the top low-star theme in 11 of 17 apps; updates in JEFIT and Hevy; bugs in Strong; UX in MacroFactor Workouts; requests in FitNotes; ads in BG.Studio [C][TM].

### Inferences
- Requests sit in happy reviews (most requested features average 4.0–4.3★ [FR]): they signal engagement, not churn.

### Gaps
- Patterns measure mentions, not sentiment inside a review.

## 3. Unmet needs that recur across apps

### Takeaway
Users ask every tracker for the same things: real equipment and one-sided lifts, better exercise handling, finer timers, cardio and organisation.

### Cited Findings
- Reviews naming a feature beside a request or gap cue (core sample; apps with three or more such reviews in brackets): equipment variants and unilateral lifts 218 (15); watch app 190 (14); exercise videos 175 (15); rest-timer options 173 (14); custom or more exercises 173 (15); charts 167 (14); folders or search 142 (14); cardio 131 (14); reorder or edit 89 (11); notes per set 88 (9); timed sets 79 (12); supersets 78 (11) [C][FR].
- Watch requests are four times as frequent on iOS (18.7 vs 4.7 per 1,000 reviews) [C][FR].
- From reading [R][Q]: a pause button (Strong, JEFIT, Gym WP, Stronger); rest timers per set or exercise (Hevy, Lyfta, FitNotes, Setgraph); logging after the workout (Liftoff, Symmetry, Stronger); export or API access for AI assistants (Strong, RepCount, Alpha Progression): "Needs an api or ChatGPT interface" (Strong, App Store, 2026-12-02, 4★).
- History without export is felt as lock-in: "if I didn’t have 13 years of workout history locked into this app I would have ditched it a few years ago" (JEFIT, App Store, 2026-12-01, 1★) [Q].

### Inferences
- None of these gaps is exotic; per-side loads, custom exercises with media, flexible timers and painless edits cover most requests.

### Gaps
- Pattern counts; generic categories (programs, cheaper) are left out.

## 4. Switching flows between named competitors

### Takeaway
Named switching is rare (224 directional mentions in 35,224 reviews) and flows one way: towards Hevy, and away from paper, spreadsheets, JEFIT, StrongLifts and Fitbod.

### Cited Findings
- Inflow / outflow (explicit switches plus stated preferences): Hevy 84 / 15; MacroFactor Workouts 16 / 8; Alpha Progression 12 / 2; FitNotes 8 / 1; Strong 21 / 23; JEFIT 14 / 25; StrongLifts 4 / 22; Fitbod 2 / 15; BodySpace 0 / 8; RP Hypertrophy 0 / 6; paper or notes 12 / 31; spreadsheets 6 / 18 [C][SF].
- Largest pairs: Strong→Hevy 17, JEFIT→Hevy 12, StrongLifts→Hevy 8, paper→Hevy 8, Fitbod→Hevy 6 [C][SF].
- Reviews of other apps that name Hevy average 2.88★: it is cited as the exit [C][CM]. "I just switched to Hevy. it does everything I need it to and it's free." (StrongLifts, Google Play, 2026-07-14, 2★) [Q].
- Paper and notes are named 364 times, also as a threat: "The notes app is free." (Setgraph, App Store, 2025-09-30, 1★) [C][CM][Q].
- Stated reasons for leaving [R]: paywall changes (StrongLifts, Stronger), pop-ups and AI (JEFIT), cost (RP Hypertrophy), no export: "Leaving for Hevy which HAS data export." (Gym WP, Google Play, 2024-02-02, 1★).

### Inferences
- Import from Strong, a free tier and export explain Hevy's inflow in reviewers' own words.

### Gaps
- Counts favour apps with more reviews in the corpus (Hevy has 26%) and only capture people who name the other app.

## 5. Price sensitivity, subscriptions and lifetime plans

### Takeaway
Reviewers accept paying a few dollars for a logger and resent subscriptions for "a glorified spreadsheet"; $60–80 a year after a trial and $99–100 lifetime are the named pain points, $2.99 a month and lifetime options are praised.

### Cited Findings
- Core sample without StrongLifts (19,673 reviews): "subscription" in 4.5% (3.16★); anti-subscription statements 0.5% (2.97★); too-expensive 1.2% (2.88★); worth-the-money 2.6% (4.52★); lifetime or one-time 0.9% (4.17★); billing disputes 1.0% (1.54★) [C][SG].
- Average rating of reviews that name an amount: Hevy 4.86★ ($3 most named), RepCount 3.44★ ($30), Alpha Progression 3.41★ ($80), Strong 3.37★ ($100, $30), Boostcamp 2.40★ ($60), Setgraph 2.36★ ($30), Stronger 2.19★ ($20, $40), Liftoff 2.08★ ($80), JEFIT 1.84★ ($40, $70), StrongLifts 1.42★ ($10 once, now $60), Lyfta 1.41★ ($60) [C][PP].
- "Subscriptions should be for services that are offering new content daily or weekly." (RepCount, Google Play, 2021-09-11, 2★) · "I bought the lifetime membership (PLEASE don’t ever remove this option" (Hevy, App Store, 2024-12-23, 5★) [Q].
- Pricing theme share on the App Store is the same in the US, GB and AU for Strong (26–28%) and Hevy (26–27%) despite higher Australian prices (notes 04) [C][TM].
- AI joins paper as a substitute: "I asked Claude to remake this app and it did it in like 10 minutes. the pro features in this are way overpriced" (Strong, Google Play, 2026-11-15, 2★) [Q].

### Inferences
- Consistent with notes 04 and 06: about $30 a year is tolerated, a paywall before first use is not, and voiding a lifetime purchase is unrecoverable in reviews.

### Gaps
- Reviews do not reveal conversion; satisfied payers rarely state what they pay.

## 6. Apple Watch and Wear OS pain points

### Takeaway
On iOS the watch is core for a sizeable minority and sync is where it fails; on Android the complaint is mostly the missing watch app.

### Cited Findings
- App Store core sample: Apple Watch named in 343 of 6,364 reviews (5.4%); 232 reviews describe a watch problem (3.38★), 46 praise the watch app (4.48★) [C][SG][WS].
- Watch mentions / problems by app (App Store): Strong 185 / 110; StrongLifts 66 / 28; Hevy 65 / 16; JEFIT 59 / 33; MacroFactor Workouts 24 / 13 [C][WS].
- Inside the 232 problem reviews: sync 102; starting or editing workouts on the watch 52; asks for watch app or support 51; calories, rings or Health 51; timers and haptics 39; previous values not visible 36; lost or unsaved workout 34; disconnects 20; phone must be nearby 10 [C][WS].
- Google Play: Wear OS or smartwatch named in 80 of 14,991 reviews (0.5%), Garmin in 26; 51 watch-problem reviews, 18 asking for an app [C][WS].
- "since the update, my workouts only sync with my applewatch about 50% of the time" (StrengthLog, App Store, 2026-12-08, 3★) · "it even has a free, perfectly set up Android Wear app too" (Hevy, Google Play, 2025-03-01, 5★) · "You can no longer use your smart watch. You have to pay to do that." (JEFIT, App Store, 2026-04-16, 1★) [Q].

### Inferences
- A watch app raises expectations more than ratings: Strong's watch reviewers average 3.39★ against 3.76 for its recent sample.

### Gaps
- Garmin, Fitbit and WHOOP mentions are too few (under 30 each) to analyse.

## 7. iOS versus Android reviewers

### Takeaway
Same verdicts, different texture: App Store reviews are longer and more about watches, updates and billing; Google Play has far more one-line five-star reviews.

### Cited Findings
- Fifteen apps in both stores, core recency sample: mean rating 3.93 (App Store, n=5,500) vs 3.99 (Google Play, n=11,632); 1–2★ share 22.3% vs 21.0%; median words 32 vs 14; 5★ with ≤3 words 4.7% vs 17.5% [C][RS].
- Theme shares in recent reviews, same fifteen apps, App Store vs Google Play: logging UX 34% vs 19%; pricing 32% vs 26%; progress 24% vs 12%; updates 17% vs 10%; wearables 6.1% vs 1.3%; billing 5.9% vs 3.2%; ads 2.6% vs 2.6% [C][TM].
- 12-month averages diverge most for StrongLifts (2.22 vs 1.47), Setgraph (3.84 vs 3.16), Liftoff (3.86 vs 4.41) and RepCount (4.81 vs 4.33) [C][RS].
- Parity complaints run both ways: Setgraph and Stronger on Android ("feels as if it was abandoned for the apple version", Stronger, Google Play, 2026-12-06, 2★), Gym WP on iPhone [R][Q][SC].

### Inferences
- Short Android reviews dilute theme shares; share differences partly reflect length, not opinion.

### Gaps
- Google Play us/en returns English-language reviews, not strictly US users.

## 8. Signs of prompted or inorganic reviews

### Takeaway
Prompts at milestones or during onboarding are common and openly discussed; no reviewer mentions a reward. Three apps show volumes of wordless five-star reviews.

### Cited Findings
- 39 US reviews match the rating-prompt or fake-review patterns: Liftoff 10, Hevy 8, StrongLifts 6, Gym WP 5, Stronger 4, Setgraph 3 [C][PM].
- Hevy asks at workout milestones: "I completed my 50th workout today, and hevy asked me to give a review" (Google Play, 2026-03-21, 5★); the App Store feed's 500 newest Hevy reviews span 20 days [R][Q][RS].
- Liftoff, Symmetry and Stronger ask before the app has been used: "asking for a review before app setup is even finished is wild" (Liftoff, Google Play, 2026-03-18, 1★) [Q].
- Share of recent Google Play reviews that are 5★ with three words or fewer: BG.Studio 49% (88% of its 5★), Symmetry 47%, Liftoff 39%, Lyfta 24%, Gym WP 24%, Stronger 22%; Strong 5%, StrongLifts 2% [C][RS].
- Bursts: Symmetry 22 such reviews on 17 Feb 2026 (daily mean 1.3); Liftoff 12–16 a day in mid-September 2026 (mean 2.0); BG.Studio 22–25 a day in mid-October 2026 (mean 7.0) [C][RS].
- One BG.Studio review begins "Here's a polished feedback you can use for a fitness app:" (Google Play, 2026-06-13, 4★) [Q].

### Inferences
- Milestone prompts probably feed Hevy's volume and are tolerated; onboarding prompts are penalised in the text.

### Gaps
- Feeds cannot show whether short reviews are solicited or bought; "inorganic" is not proven for any app.

[RS]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/trackers/review_stats_trackers.csv
[RM]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/trackers/reviews_by_month_trackers.csv
[RV]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/trackers/rating_by_version_trackers.csv
[TM]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/trackers/theme_matrix_trackers.csv
[CM]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/trackers/competitor_mentions_trackers.csv
[SF]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/trackers/switching_flows_trackers.csv
[FR]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/trackers/feature_requests_trackers.csv
[SG]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/trackers/segment_signals_trackers.csv
[IC]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/trackers/incident_checks_trackers.csv
[WS]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/trackers/watch_stats_trackers.csv
[PP]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/trackers/price_points_trackers.csv
[PM]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/trackers/prompt_mentions_trackers.csv
[SC]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/trackers/segment_checks_trackers.csv
[Q]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/trackers/quotes_trackers.csv
[D]: ../../research_data/Gym%20workout%20apps%20store%20research/reviews/trackers/app_dossiers_trackers.md
[a1]: https://apps.apple.com/us/app/id464254577?see-all=reviews
[g1]: https://play.google.com/store/apps/details?id=io.strongapp.strong&hl=en_US&gl=US
[a2]: https://apps.apple.com/us/app/id1458862350?see-all=reviews
[g2]: https://play.google.com/store/apps/details?id=com.hevy&hl=en_US&gl=US
[a3]: https://apps.apple.com/us/app/id449810000?see-all=reviews
[g3]: https://play.google.com/store/apps/details?id=je.fit&hl=en_US&gl=US
[a4]: https://apps.apple.com/us/app/id6448081563?see-all=reviews
[g4]: https://play.google.com/store/apps/details?id=com.gymbros.app&hl=en_US&gl=US
[a5]: https://apps.apple.com/us/app/id6443740936?see-all=reviews
[g5]: https://play.google.com/store/apps/details?id=com.lyfta&hl=en_US&gl=US
[a6]: https://apps.apple.com/us/app/id594982044?see-all=reviews
[g6]: https://play.google.com/store/apps/details?id=sp.repcount&hl=en_US&gl=US
[a7]: https://apps.apple.com/us/app/id1209781676?see-all=reviews
[g7]: https://play.google.com/store/apps/details?id=app.setgraph&hl=en_US&gl=US
[a8]: https://apps.apple.com/us/app/id1529354455?see-all=reviews
[g8]: https://play.google.com/store/apps/details?id=com.bpmhealth.boostcamp&hl=en_US&gl=US
[a9]: https://apps.apple.com/us/app/id488580022?see-all=reviews
[g9]: https://play.google.com/store/apps/details?id=com.stronglifts.app&hl=en_US&gl=US
[g10]: https://play.google.com/store/apps/details?id=com.github.jamesgay.fitnotes&hl=en_US&gl=US
[a11]: https://apps.apple.com/us/app/id6474446718?see-all=reviews
[g11]: https://play.google.com/store/apps/details?id=club.symmetry.application&hl=en_US&gl=US
[a12]: https://apps.apple.com/us/app/id1462277793?see-all=reviews
[g12]: https://play.google.com/store/apps/details?id=com.alphaprogression.alphaprogression&hl=en_US&gl=US
[a13]: https://apps.apple.com/us/app/id1434229662?see-all=reviews
[g13]: https://play.google.com/store/apps/details?id=com.styrkelabbet.Styrkelabbet&hl=en_US&gl=US
[a14]: https://apps.apple.com/us/app/id6737156524?see-all=reviews
[g14]: https://play.google.com/store/apps/details?id=com.sbs.train&hl=en_US&gl=US
[a15]: https://apps.apple.com/us/app/id1524374229?see-all=reviews
[g15]: https://play.google.com/store/apps/details?id=com.lealApps.pedro.gymWorkoutPlan&hl=en_US&gl=US
[g16]: https://play.google.com/store/apps/details?id=com.asianmobile.gymworkout&hl=en_US&gl=US
[a17]: https://apps.apple.com/us/app/id1621719397?see-all=reviews
[g17]: https://play.google.com/store/apps/details?id=com.atlassmarttech.stronger&hl=en_US&gl=US
