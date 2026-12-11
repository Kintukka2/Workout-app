# Founder stories, disclosed numbers and build lessons: gym / strength-training apps

Research date: 11 December 2026. Labels on every figure: **FS** founder-stated · **CS** company site or store copy · **HS** podcast host or show notes · **PR** press-reported · **TP** third-party estimate · **TS** unattributed third-party summary · **repo** repository page.

Full figure log (198 rows, 42 apps and datasets): `"/home/user/Workout-app/research_data/Gym workout apps store research/founders/disclosed_figures.csv"`. Columns are as specified, plus `label` and `note`.

Method limits: the shared WebSearch budget ran out mid-task, so later evidence comes from direct fetches of known URLs. Indie Hackers, Medium, hevyapp.com, macrofactor.com and gymvisual.com refused automated fetches; Reddit was not accessed. "Snippet" marks a figure seen only in a search-result summary. Podcast quotes come from machine transcripts.

## Key findings

1. **The durable leaders were slow, bootstrapped builds.** Hevy launched around July 2019 at "five, 10 downloads a day", added subscriptions about 9 months in, took about 1.5 years to reach ramen profitability and reached 2M users only around May 2023 (FS, 2023-06, [Sub Club transcript](https://share.transistor.fm/s/3d93c35a/transcript)). Fitbod launched in 2015, monetised in mid-2016 and says it has "always been cash flow positive" (FS, 2025-12, [Subversive](https://www.buzzsprout.com/2432582/episodes/18398750-how-fitbod-uses-ai-to-hyperpersonalize-strength-workouts)).
2. **Largest disclosed revenue:** Ladder "approaching $100M in ARR" with 300,000+ paying members (HS, 2026-01, [Colossus](https://colossus.com/episode/building-the-worlds-best-fitness-app/)); Fitbod "$38 million, nearly $40 million dollars in ARR", growing 40% a year (FS, 2025-12, [Subversive](https://www.buzzsprout.com/2432582/episodes/18398750-how-fitbod-uses-ai-to-hyperpersonalize-strength-workouts)); Gravl "over 440K" in a month from 70,000 subscribers (FS, 2025-11, [Starter Story transcript](https://rosetta.to/u/starterstory/how-i-built-it-400k-month-mobile-app-gravl)); Hevy $2M expected for 2023 (FS, 2023-03, [OBJ](https://obj.ca/fitness-app-entrepreneur-pumped-by-hevys-progress-to-2m-in-annual-revenue)).
3. **Third-party revenue estimates are unreliable.** Gravl: FS $440K a month against a TP iOS estimate of about $100K ([Adapty](https://adapty.io/paywall-library/gravl/), 2026-12). Hevy: FS about $2M a year against a TP run rate of about $240K ([Latka](https://getlatka.com/companies/hevyapp.com), snippet). Estimators also contradict each other: StrongLifts is put at under $10K and at $50K a month ([AppGoblin](https://appgoblin.info/apps/488580022), TP, snippet).
4. **Newcomers from 2022-2025 did break through, on distribution rather than features:** Gravl (Aug 2023, paid social), Built With Science (Jan 2025, creator audience plus web quiz), Liftoff (Apr 2023, TikTok and Reels), Lyfta (Oct 2022) and Calistree (niche). Sources in sections 2, 3 and 8.
5. **Typical solo outcomes are small:** $36 in 16 months ([oboe](https://oboe.github.io/2024/02/17/Postmortems.html), FS, 2024-02), about $150 MRR ([RevenueCat](https://www.revenuecat.com/blog/growth/sebastian-rohl-habitkit-launched-podcast-2026), FS, 2026-01), and $1,000-1,300 a month for four years ([HN](https://news.ycombinator.com/item?id=45929621), FS, 2025-11).
6. **Three growth engines recur:** a social graph with a cheap plan (Hevy), paid short-form video into a web quiz (Ladder, Built With Science, Gravl), and community launches on Reddit (Boostcamp, Gravl, Liftosaur). Sources in section 4.
7. **Gym closures were the largest shock founders describe:** FitnessAI revenue fell about 80% ([Sub Club](https://share.transistor.fm/s/a8ef5168/transcript), FS, 2020-11), JEFIT "lost over half our users overnight" ([Our Story](https://www.jefit.com/our-story), FS, 2025-07), Alpha Progression revenue fell to nearly zero ([StartupValley](https://startupvalley.news/de/alpha-progression-krafttrainings-app/), FS, 2022-06).
8. **No stack consensus.** React Native (Hevy, Gravl), Flutter (Calistree), PWA (Liftosaur) and SwiftUI all ship. One developer rewrote a Flutter app in SwiftUI, which "made it easier to use stuff like Live Activities" ([HN](https://news.ycombinator.com/item?id=45929621), FS, 2025-11).
9. **Android health integration has a hard deadline:** Google Fit APIs are supported only "until the end of 2026" ([Android Developers](https://developer.android.com/health-and-fitness/guides/health-connect/migrate/migration-guide), 2026-12).
10. **Exercise media is the hidden cost and legal trap.** The open-source workout.lol was "sold due to video licensing hurdles"; its successor's author prices 3D animations at "€10–20 per animation" ([HN](https://news.ycombinator.com/item?id=44309320), FS, 2025-06).
11. **Sensor-based auto-tracking ended in an exit, not a standalone business:** WHOOP bought Motra in 2026 and the app leaves the App Store on 31 March 2027 ([TechCrunch](https://techcrunch.com/2026/12/01/whoops-fitness-bands-can-now-detect-strength-exercises-automatically/), PR, 2026-12-01).
12. **AI coding has collapsed build cost.** A tracker was built "this afternoon" to replace a $15 subscription ([HN](https://news.ycombinator.com/item?id=46187102), FS, 2025-12); another shipped with Apple Watch support in a month without hand-written code ([HN](https://news.ycombinator.com/item?id=47091822), FS, 2026-02).
13. **No founder-stated revenue was found** for Strong, JEFIT, StrongLifts, FitNotes, Setgraph, Lyfta, RepCount, HeavySet, Dr. Muscle, RP Hypertrophy, JuggernautAI, Boostcamp, StrengthLog or Alpha Progression.

## 1. Origin stories and trajectories

### Takeaway
Most trackers began as one or two lifters building for themselves and took two to four years to reach meaningful scale. The fastest climbs came from teams with a paid-acquisition engine or an existing audience.

### Cited Findings
**Bootstrapped trackers**
- **Hevy:** Guillem Ros (CEO) and Desmond McNamee met at 8fit and own 50% each. Apple "Apps We Love" feature in March 2020; turning point January 2022 (top five on Google Play); 1M users December 2022, 2M about May 2023; team of 10 — (FS/HS, 2023-06) [Sub Club](https://share.transistor.fm/s/3d93c35a/transcript); (FS/PR, 2023-03) [OBJ](https://obj.ca/fitness-app-entrepreneur-pumped-by-hevys-progress-to-2m-in-annual-revenue). Site claims 18M+ users (CS, 2026-12, snippet) — [hevyapp.com](https://www.hevyapp.com/)
- **Strong:** maker Cameron Chow; version 5.0 "rebuilt from scratch" (FS, about 2018) — [Product Hunt](https://www.producthunt.com/p/strong-workout-tracker-gym-log/strong-5). Site claims "over 5 million users", with an older 3M variant on the same page (CS, 2026-12) — [strong.app](https://www.strong.app/)
- **JEFIT:** solo side project, incorporated 15 July 2010, six bootstrapped years; 50+ VC firms passed at 20-30% yearly growth; "over 13 million users" (FS, 2025-07) — [Our Story](https://www.jefit.com/our-story)
- **StrongLifts:** Mehdi Hadim; site 1 May 2007, app 2011, savings-funded; "more than 100,000 5-star ratings" (FS, undated) — [About](https://stronglifts.com/about/)
- **FitNotes:** developer James Gay, Android since 2013 (TP, snippet) — [AppBrain](https://www.appbrain.com/dev/James+Gay/); "Free to use and no ads - ever!" (CS, 2026-12) — [site](https://www.fitnotesapp.com/)
- **RepCount:** Simon Persson, founder and developer (Siper Apps AB); launched 2013; 2M+ downloads; "a small team" (FS/CS, 2026-12) — [About](https://repcountapp.com/about)
- **HeavySet:** Runloop; 2,619 ratings; no people or figures disclosed (CS, 2026-12) — [heavyset.app](https://heavyset.app/)
- **Setgraph:** founder not found; claims 67,000+ lifters and 50M+ sets (CS, 2026-12-09) — [setgraph.app](https://setgraph.app/)
- **Liftosaur:** Anton Astashov built it alone "for coders" (FS, 2023-02) — [Show HN](https://news.ycombinator.com/item?id=34896643); started 2020, about $3K a month (TS, 2024-11) — [Starter Story](https://www.starterstory.com/liftosaur-breakdown)
- **StrengthLog:** Swedish strength blog (2011) turned app (2018); co-founders Daniel Richter (CEO), Philip Wildenstam and Nils Nordin (app creator); seven staff (CS, 2026-12) — [About](https://www.strengthlog.com/about/)
- **Lyfta:** founded 2021 in Kristiansand by Kolbjørn Lindberg (CEO) and Kjell Roar Lindberg (CTO) (CS, 2026-12) — [About](https://lyfta.app/about); released 10 October 2022 (TP, 2026-12) — [Adapty](https://adapty.io/paywall-library/lyfta/)
- **Boostcamp:** Patricia Wong built the MVP and Michael Liu recruited coaches, both part-time; a Reddit post brought "thousands of users overnight" (CS, undated) — [About](https://www.boostcamp.app/about); now "1.5M+" lifters (CS, 2026-12) — [home](https://www.boostcamp.app/)
- **Alpha Progression:** Marwin Sinapius (self-taught programmer) and Benjamin Schnabel (former personal trainer); founded 2019, launched January 2020, bootstrapped (FS, 2022-06) — [StartupValley](https://startupvalley.news/de/alpha-progression-krafttrainings-app/)

**Algorithm and AI plan apps**
- **Fitbod:** Allen Chen and Jesse Venticinque; side project; the two founders built alone for several years; $25K accelerator cheque; about 50 staff (FS/HS, 2025-12) — [Subversive](https://www.buzzsprout.com/2432582/episodes/18398750-how-fitbod-uses-ai-to-hyperpersonalize-strength-workouts); (FS, 2023-05) [Sub Club](https://share.transistor.fm/s/68380406/transcript)
- **FitnessAI:** Jake Mor, effectively solo; built on his earlier Lift Log data (40,000 users, 6M workouts); launched early 2019; above $100K MRR by March 2020 (FS, 2020-03) — [TechCrunch](https://techcrunch.com/2020/03/13/fitnessai-races-past-1m-arr-heading-into-yc-demo-day). Later sold; buyer not found (TP, 2025, snippet) — [Latka](https://getlatka.com/blog/superwall-revenue-ceo)
- **Dr. Muscle:** Carl Juneau, PhD, founder and CEO (CS, 2026-12); no figures found — [About](https://dr-muscle.com/about/)
- **Planfit:** Baek Hyeonwoo; first version May 2020, revenue only from February 2023; 2M+ downloads (FS/PR, 2025-01) — [KED Global](https://www.kedglobal.com/newsView/ked202501070008)
- **Gravl:** Julian Gargicevich and two co-founders pivoted from a games-marketing agency; MVP in 2-3 months (FS, 2025-11) — [Starter Story transcript](https://rosetta.to/u/starterstory/how-i-built-it-400k-month-mobile-app-gravl); iOS release 15 August 2023 (TP, 2026-12) — [Adapty](https://adapty.io/paywall-library/gravl/)
- **Zing Coach:** Tanya Parfenyuk (CEO) and Walter Gjergja; launched 2021, Palta-backed; $10M Series A; 1M+ downloads (PR/CS, 2024-06) — [Athletech News](https://athletechnews.com/zing-coach-raises-10m-for-feature-packed-ai-fitness-app/)
- **Train Fitness, renamed Motra:** Andrew Just (CEO); $2.5M seed led by Relay Ventures (PR, 2023-08) — [Alumni Ventures](https://av.vc/blog/train-fitness-powering-your-workout-revolution-with-ai); "more than 100,000 lifters" (CS, 2026-10) — [the5krunner](https://the5krunner.com/2026/10/29/whoop-motra-apple-watch/); acquired by WHOOP (finding 11).

**Coach and creator brands**
- **MacroFactor (Stronger By Science):** Greg Nuckols's spreadsheet, turned into an app by Cory Davis and Rebecca Kekelishvili; "closing in on 75,000 paying subscribers", adding 6-7,000 net a month (FS, 2023-06) — [FeastGood](https://feastgood.com/?p=32862)
- **RP Hypertrophy:** Renaissance Periodization, founded 2012 by Mike Israetel and Nick Shaw (TP, snippet) — [Foundry](https://www.builtbyfoundry.io/blog/dr-mike-israetel-rp-hypertrophy-app)
- **JuggernautAI:** Chad Wesley Smith (Juggernaut Training Systems, 2009) with technical co-founder Tim Arnold, who "wrote JuggernautAI's code"; 250,000+ athletes coached (CS, 2026-12) — [About](https://www.juggernautai.app/about)
- **Liftoff (formerly GymBros):** launched April 2023; founder name and revenue unverified (TS, 2025-05) — [Venture Radar](https://www.readventureradar.com/p/this-gym-app-built-by-college-students)

**Venture-backed coaching**
- **Ladder:** Tom Digan (co-founder) and Greg Stewart (CEO); seven years including creditor negotiations and a pandemic reset (HS, 2026-01) — [Colossus](https://colossus.com/episode/building-the-worlds-best-fitness-app/); 10K to 175K subscribers in two years; "not much more than 20 people" (HS/FS, 2025-01) — [Subversive](https://www.buzzsprout.com/2432582/episodes/16536290-how-ladder-nailed-product-channel-fit-on-tiktok-and-meta-to-grow-2-000)
- **Caliber:** Jared Cluff; a 2018 content newsletter that became 1:1 coaching; $2.2M seed (FS/PR, 2020-10) — [TechCrunch](https://techcrunch.com/2020/10/13/caliber-with-2-2-million-in-seed-funding-launches-a-fitness-coaching-platform)
- **Future:** Rishi Mandal; began about late 2017 with coaches and a spreadsheet (FS, 2022-05) — [Mixergy](https://mixergy.com/interviews/future-with-rishi-mandal/); $75M round, over $110M raised (PR, 2022-02) — [Fortune](https://fortune.com/2022/02/03/kate-hudson-backed-digital-fitness-company-future-raises-75-million-in-funding)

### Inferences
- Pure trackers are overwhelmingly bootstrapped; venture money concentrates in coaching and sensor products.

### Gaps
- No interviews found for Strong, FitNotes, Setgraph, HeavySet or Dr. Muscle. A MacroFactor workout app could not be verified this session.

## 2. Disclosed numbers

### Takeaway
Only about ten companies have put revenue on record. Everything else is store copy or estimates.

### Cited Findings
| App | Figure | Label, date | Source |
|---|---|---|---|
| Ladder | ~$100M ARR; 300,000+ members | HS, 2026-01 | [Colossus](https://colossus.com/episode/building-the-worlds-best-fitness-app/) |
| Ladder | ~150,000 subscribers; $30M equity; $90M marketing facility | PR, 2024-12 | [Fortune](https://www.fortune.com/2024/12/10/strength-training-ladder-app-users-growth) |
| Future | "approaching a hundred million in revenues"; $149 a month | FS, 2022-05 | [Mixergy](https://mixergy.com/interviews/future-with-rishi-mandal/) |
| Fitbod | $38M ARR; over $150M lifetime; 100M workouts | FS, 2025-12 | [Subversive](https://www.buzzsprout.com/2432582/episodes/18398750-how-fitbod-uses-ai-to-hyperpersonalize-strength-workouts) |
| Fitbod | $20M ARR, profitable; 5M downloads | HS, 2023-05 | [RevenueCat](https://www.revenuecat.com/blog/growth/podcast-jesse-venticinque) |
| Gravl | $440K a month; 70,000 subscribers; team 13-14 | FS, 2025-11 | [Starter Story transcript](https://rosetta.to/u/starterstory/how-i-built-it-400k-month-mobile-app-gravl) |
| Hevy | $2M expected 2023; 1.5M users; team 9 | FS/PR, 2023-03 | [OBJ](https://obj.ca/fitness-app-entrepreneur-pumped-by-hevys-progress-to-2m-in-annual-revenue) |
| Hevy | $160K MRR | TS, 2024-11 | [Starter Story](https://www.starterstory.com/hevy-breakdown) |
| FitnessAI | above $100K MRR; team 4 | FS, 2020-03 | [TechCrunch](https://techcrunch.com/2020/03/13/fitnessai-races-past-1m-arr-heading-into-yc-demo-day) |
| Caliber | "north of $1 million" ARR | FS, 2020-10 | [TechCrunch](https://techcrunch.com/2020/10/13/caliber-with-2-2-million-in-seed-funding-launches-a-fitness-coaching-platform) |
| Planfit | 2.7B won cumulative; 300M won record month | PR, 2025-01 | [KED Global](https://www.kedglobal.com/newsView/ked202501070008) |
| Calistree | ~$20K a month; ~4,000 subscribers | FS, 2026-12 | [Starter Story](https://www.starterstory.com/stories/calistree-com) |
| Lyfta | ~$500K a month | TP, 2026-12 | [Adapty](https://adapty.io/paywall-library/lyfta/) |
| Liftoff | $300K MRR vs $19K MRR | TS, 2025-05 / 2024-12 | [Social Launchpad](https://sociallaunchpad.beehiiv.com/p/liftoff-from-zero-to-300k-mrr-and-200k-downloads-powered-by-tiktok-reels); [Starter Story](https://www.starterstory.com/gym-bros-breakdown) |

- Conversion and retention: Built With Science trial-to-paid is 35-40% organic and about 25% from Meta (FS, 2026-09) — [RevenueCat](https://www.revenuecat.com/blog/growth/ethan-ethier-build-with-science-sub-club-podcast-2026). Fitbod has "users at 36 months, 48 months, even like 60 months that are still paying" (FS, 2023-05) — [Sub Club](https://share.transistor.fm/s/68380406/transcript)

### Inferences
- The Gravl gap suggests store-intelligence tools miss web-billed and Android revenue; treat every TP figure as order-of-magnitude at best.

### Gaps
- No free-to-paid conversion rate for any free-tier tracker was found. Future's cited retention figures were not confirmed by its founder.

## 3. Indie and solo accounts, 2023-2026

### Takeaway
Honest accounts show long plateaus at hobby income. The exceptions picked a niche and persisted for years.

### Cited Findings
- 5/3/1 app: 300-400 hours to build; $1,000 total after five months; Instagram outreach about 150 downloads, an SEO calculator about 200, plus Apple Search Ads credit (FS, 2022-05) — [HN](https://news.ycombinator.com/item?id=31508009). Still "$1000 - $1300" monthly four years on; a B2B pivot to gyms failed (FS, 2025-11) — [HN](https://news.ycombinator.com/item?id=45929621)
- Generic tracker: 34.7K impressions, 822 downloads, $36; "way too complicated", not "differentiated enough to have good distribution" (FS, 2024-02) — [oboe](https://oboe.github.io/2024/02/17/Postmortems.html)
- LiftBear plateaued near $150 MRR after six months; the developer's next app, a habit tracker, succeeded (FS, 2026-01) — [RevenueCat](https://www.revenuecat.com/blog/growth/sebastian-rohl-habitkit-launched-podcast-2026)
- Calistree: 18 months to first release, under 100 subscribers after two years, then about 4,000; ChatGPT now drives about one in eight iOS downloads (FS, 2026-12) — [Starter Story](https://www.starterstory.com/stories/calistree-com)
- Personal Best: $5K MRR while freelancing (FS, snippet; page blocked) — [Indie Hackers](https://www.indiehackers.com/post/building-a-5k-mrr-app-while-freelancing-to-keep-the-lights-on-JhX6p14De0nagI0j1Xg1)
- Show HN reception favours open source: Workout.cool 827 points (2025-06) — [HN](https://news.ycombinator.com/item?id=44309320); closed trackers such as Axletic drew 5 (2026-07) — [HN](https://news.ycombinator.com/item?id=48871138)

### Inferences
- Indie revenue correlates with niche focus (one programme, calisthenics) rather than build quality.

### Gaps
- Reddit build-in-public threads and most Indie Hackers posts could not be read.

## 4. Growth channels and mistakes

### Takeaway
Founders credit product-led word of mouth first and paid social second. Their regrets cluster around pricing, feature creep and listening only to engaged users.

### Cited Findings
- Hevy spent "under 15K in ads ever", copied competitors' keywords as a "good 80% approach", and avoids price tests because they erode trust in a social product; its first hire was support (FS, 2023-06) — [Sub Club](https://share.transistor.fm/s/3d93c35a/transcript)
- Ladder: $60 a month "seemed egregious" and was halved; an early agency campaign failed; feature work paused in 2022 to fix growth; no card required for trials (FS, 2025-01) — [Subversive](https://www.buzzsprout.com/2432582/episodes/16536290-how-ladder-nailed-product-channel-fit-on-tiktok-and-meta-to-grow-2-000)
- FitnessAI: monthly pricing "fell flat"; the first $20K of ads was lost; $90 a year converted better than $74.99 (FS, 2020-11) — [Sub Club](https://share.transistor.fm/s/a8ef5168/transcript)
- Fitbod: building for engaged subscribers hides why others never convert; three free workouts, six for referred friends (FS, 2023-05) — [Sub Club](https://share.transistor.fm/s/68380406/transcript)
- Gravl: paywall before sign-in; Spanish localisation for cheap Latin American ads; "UGC is king" (FS, 2025-11) — [Starter Story transcript](https://rosetta.to/u/starterstory/how-i-built-it-400k-month-mobile-app-gravl)
- Built With Science: 90% of traffic goes to a web quiz; showing annual first lifted annual share from 60% to 75-80%; "70% of the experiments" fail (FS, 2026-09) — [RevenueCat](https://www.revenuecat.com/blog/growth/ethan-ethier-build-with-science-sub-club-podcast-2026)
- Reddit launches: Gravl's build story drew about 300,000 impressions and its first couple of thousand users (FS, 2025-11) — [Starter Story transcript](https://rosetta.to/u/starterstory/how-i-built-it-400k-month-mobile-app-gravl); Liftosaur grew through r/gzcl and r/fitness (TS, 2024-11) — [Starter Story](https://www.starterstory.com/liftosaur-breakdown)
- JEFIT chased features while neglecting quality: "That's just Jefit being Jefit" (FS, 2025-07) — [Our Story](https://www.jefit.com/our-story)
- Platform: Hevy's breakout came on Google Play (FS, 2023-03) — [OBJ](https://obj.ca/fitness-app-entrepreneur-pumped-by-hevys-progress-to-2m-in-annual-revenue); Calistree's Android installs rose from 300 to 15,000 a month (FS, 2026-12) — [Starter Story](https://www.starterstory.com/stories/calistree-com)

### Inferences
- Low-price social trackers and high-price guided programmes are different businesses; paid acquisition only works for the second.

### Gaps
- Support volumes and costs are not quantified by anyone.

## 5. How the apps are built

### Takeaway
Cross-platform frameworks dominate small teams. Watch apps, Live Activities and health data still force native work.

### Cited Findings
- Hevy: React Native with MobX (TS, 2024-11) — [Starter Story](https://www.starterstory.com/hevy-breakdown). Gravl: React Native with Expo and a .NET back end (FS, 2025-11) — [Starter Story transcript](https://rosetta.to/u/starterstory/how-i-built-it-400k-month-mobile-app-gravl). Calistree: built after learning Flutter, on Firebase, "still our stack today" (FS, 2026-12) — [Starter Story](https://www.starterstory.com/stories/calistree-com)
- Liftosaur: Preact PWA in thin native wrappers on AWS Lambda and DynamoDB; "I'd prefer a relational database" (repo, 2026-12) — [GitHub](https://github.com/astashov/liftosaur). Offline uses IndexedDB, client-side migrations and a merge that prefers local state; CRDTs were rejected as too complex (FS, 2021-03) — [blog](https://www.liftosaur.com/blog/posts/offline-mode-in-liftosaur/). iOS PWAs lacked push and reliable timer sound (FS, 2021-02) — [blog](https://www.liftosaur.com/blog/posts/quirks-of-building-a-pwa-app/)
- LiftLog moved from .NET MAUI Blazor to React Native with Expo; local-first storage (repo, 2026-12) — [GitHub](https://github.com/LiamMorrow/LiftLog)
- Watches: an Apple Watch companion was "what people want the most", but Flutter lacked wearable support, so the developer had "to learn a bit more iOS stuff" (FS, 2022-05) — [HN](https://news.ycombinator.com/item?id=31508009). Boostcamp has "no Apple Watch or Wear OS app right now" (CS, 2026-12) — [home](https://www.boostcamp.app/). A Garmin-only planner launched because trackers are "designed with Apple Watch users in mind" (FS, 2024-11) — [HN](https://news.ycombinator.com/item?id=42262232)
- Health Connect reads only 30 days before first permission unless a history permission is granted; background reads need another permission; reinstalling resets the window (2026-12) — [Android Developers](https://developer.android.com/health-and-fitness/guides/health-connect/develop/read-data)

### Inferences
- Local-first storage with optional sync is the indie default; server-first appears where social or shared content matters.

### Gaps
- Stacks for Strong, Fitbod, JEFIT, MacroFactor and Lyfta were not verified. Apple's HealthKit page did not load; no founder account of HealthKit pitfalls or Wear OS effort was found.

## 6. Exercise content

### Takeaway
Free datasets cover text and still images. Video is produced in-house or licensed monthly.

### Cited Findings
- free-exercise-db: 800+ exercises with images, Unlicense; image provenance not stated (repo, 2026-12) — [GitHub](https://github.com/yuhonas/free-exercise-db)
- wger: code AGPL-3.0-or-later; exercise data "Creative Commons (see individual entries)" (repo, 2026-12) — [GitHub](https://github.com/wger-project/wger)
- ExerciseDB: 11,000+ exercises and 15,000+ videos; code AGPL-3.0; media licence not stated (repo, 2026-12) — [GitHub](https://github.com/ExerciseDB/exercisedb-api)
- wrkout.xyz: 2,700+ exercises, 3,500+ videos; commercial use from £100 a month, unwatermarked video from £650 a month (CS, 2026-12) — [wrkout.xyz](https://wrkout.xyz/)
- In-house: Alpha Progression has 795 exercises "each with a real demonstration video" (CS, 2026-09) — [llms.txt](https://alphaprogression.com/llms.txt)

### Inferences
- Unstated image provenance in "public domain" datasets is a licensing risk for a commercial app.

### Gaps
- Gym Visual terms and ExerciseDB prices could not be retrieved. No leader disclosed its video production cost.

## 7. Cost structure and unit economics

### Takeaway
At scale, paid acquisition is the dominant cost; infrastructure and AI are minor.

### Cited Findings
- Gravl: ads about one-third of revenue; Apple 15%; servers, AI and tools about $1,000 a month (FS, 2025-11, auto-captions) — [Starter Story transcript](https://rosetta.to/u/starterstory/how-i-built-it-400k-month-mobile-app-gravl)
- Ladder: General Catalyst funds 80% of planned monthly sales and marketing, repaid from the revenue it generates (PR, 2024-12) — [Fortune](https://www.fortune.com/2024/12/10/strength-training-ladder-app-users-growth)
- Built With Science: $100,000 a month of profitable Meta spend (FS, 2026-09) — [RevenueCat](https://www.revenuecat.com/blog/growth/ethan-ethier-build-with-science-sub-club-podcast-2026)
- Fitbod: Meta is the largest paid channel; Apple Search Ads perform but have "a finite number of search inquiries" (FS, 2025-12) — [Subversive](https://www.buzzsprout.com/2432582/episodes/18398750-how-fitbod-uses-ai-to-hyperpersonalize-strength-workouts)
- FitnessAI: "you can't make it in the ad world unless you're on annual plans" when bootstrapped (FS, 2020-11) — [Sub Club](https://share.transistor.fm/s/a8ef5168/transcript)
- Caliber coaches keep 60% of $200-400 monthly fees (PR, 2020-10) — [TechCrunch](https://techcrunch.com/2020/10/13/caliber-with-2-2-million-in-seed-funding-launches-a-fitness-coaching-platform)
- Liftosaur's whole back end cost about $2.50 a month (FS, 2021) — [blog](https://www.liftosaur.com/blog/posts/how-i-moved-liftosaur-from-cloudflare-workers-to-lambda/)

### Inferences
- Annual plans and web checkout exist largely to fund advertising payback.

### Gaps
- No founder disclosed customer acquisition cost, payback period or per-user AI inference cost.

## 8. The saturation debate

### Takeaway
The market is crowded for undifferentiated loggers and open for teams with a distribution edge.

### Cited Findings
- For: "weightlifting app as a whole is pretty saturated", so the developer chose a niche (FS, 2022-05) — [HN](https://news.ycombinator.com/item?id=31508009); the indie outcomes in section 3; a new open-source tracker targets users who find Strong and Hevy "heavily paywalled" (FS, 2026-07) — [HN](https://news.ycombinator.com/item?id=49036332)
- Against: about 80% of Ladder's users were not using a fitness app before (PR, 2024-12) — [Fortune](https://www.fortune.com/2024/12/10/strength-training-ladder-app-users-growth); Fitbod still grows 40% a year in year ten (FS, 2025-12) — [Subversive](https://www.buzzsprout.com/2432582/episodes/18398750-how-fitbod-uses-ai-to-hyperpersonalize-strength-workouts)
- Breakthroughs: Gravl, from a Reddit post to $440K a month in two years (FS, 2025-11) — [Starter Story transcript](https://rosetta.to/u/starterstory/how-i-built-it-400k-month-mobile-app-gravl); Built With Science, launched January 2025 on a 7M-subscriber channel (FS, 2026-09) — [RevenueCat](https://www.revenuecat.com/blog/growth/ethan-ethier-build-with-science-sub-club-podcast-2026); Liftoff, 112M short-video views (TS, 2025-05) — [Social Launchpad](https://sociallaunchpad.beehiiv.com/p/liftoff-from-zero-to-300k-mrr-and-200k-downloads-powered-by-tiktok-reels); Riven, launched May 2026 into the gap Motra leaves (PR, 2026-12) — [Fitt Insider](https://insider.fitt.co/press-release/riven-turns-the-apple-watch-into-an-automatic-strength-tracker/)

### Inferences
- Every verified breakthrough paired an ordinary feature set with one unfair channel: paid creative skill, a creator audience, a social loop or a niche community.
- AI coding raises the supply of trackers, so content rights, data and distribution matter more than code.

### Gaps
- Liftoff and Lyfta revenue remain unverified. No newcomer disclosed retention.
