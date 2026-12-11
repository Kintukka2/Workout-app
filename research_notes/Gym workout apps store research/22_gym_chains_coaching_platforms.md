# Gym-chain member apps, gym software and coaching platforms: the B2B2C channel (as of 11 Dec 2026)

Labels: **[SR]** store-reported on 11 Dec 2026 (project datasets plus fetches for this job); **[CS]** company-stated on an official page read 11 Dec 2026; **[TP]** third-party estimate; **[INF]** my inference. Prices are US$ per month unless stated. Segments and tiers are the harvesters' classification.

## Key findings

1. **Gym apps beat trackers on free charts.** The App Store Health & Fitness top-100 free list holds 10 gym-chain or access apps in the US against 4 strength trackers; GB 11 v 4, AU 15 v 3, DE 13 v 4, CA 7 v 4. Best ranks: Planet Fitness #3 (US), PureGym #4 (GB), Planet Fitness Australia #4 (AU), EGYM Wellpass #3 (DE) against Hevy #25, #6, #9, #15. Canada is the exception (Hevy #3) [SR].
2. **Scale is far above any tracker.** Planet Fitness has 816,719 US ratings and 21.4M Play installs; cult.fit 17.1M installs; Wellhub 17.0M; Smart Fit 14.4M. Hevy has 108,325 and 9.1M [SR].
3. **They are access and booking apps first.** Across 94 apps, listings most often describe class booking (60%) and check-in or door access (54%); 35% describe workout logging and 10% equipment integration [INF, keyword tags].
4. **Logging exists but is shallow.** Of 23 apps reviewed by hand, 9 describe a real logger, 6 a partial one, 8 none.
5. **Members do not review them as trainers.** In 4,325 recent written reviews of 17 gym apps, 3.9% mention workout tracking and 17.6% check-in or access; access reviews average 2.5 stars or less in 22 of 25 samples [INF].
6. **Star averages hide this.** PureGym shows 4.73 (GB); its 200 newest written reviews average 1.88.
7. **White-label vendors sit behind at least 40 of the 94 apps.** PushPress, Momence, GymMaster, TeamUp and LegitFit each list 200 or more apps on the App Store (lookup cap); twelve vendor accounts show Play's maximum of about 100 [SR].
8. **Coaching platforms charge the coach.** At 50 clients, ten platforms cost $59–$137 a month ($1.18–$2.74 per client); the client app is free and seven of nine checked list no in-app purchase [CS, SR].
9. **AI is spreading.** Five of 10 coach platforms and 5 of 9 gym-software products list AI features, and chains are starting to sell it: Club Lime Coach AI costs A$9.99 a month [CS, SR].
10. **Consumer trackers have little visible success here.** Hevy Coach has 37,670 Play installs and 6 US App Store ratings 26 months after release; JEFIT's coach mode is "temporarily unavailable"; Strong and StrengthLog show no coach product; TrainHeroic now belongs to Garmin.
11. **In Brazil the gym's software app is the workout tracker.** Next Fit (4.9M installs), Fiti (3.5M), Treino (3.0M) and Tecnofit (2.4M) deliver the trainer's workout sheet with load history; 19 gym-channel apps are in the Play top-200 free list there.
12. **Equipment pairing belongs to equipment makers.** EGYM uses RFID and phone NFC passes; Technogym club apps pair by Bluetooth or QR; Life Fitness by QR. Independent attempts are tiny.
13. **Doors are open but gated by partner programmes.** EGYM, Magicline (Sport Alliance) and ABC Fitness publish integration programmes; Wellhub lists 90+ partner apps and names no gym tracker.

Sources for every bullet are in the sections below.

## Collection, coverage and files

- **Tables** in `research_data/Gym workout apps store research/b2b/`: `gym_chain_apps.csv` (94 apps), `coaching_platforms.csv` (36), `whitelabel_platforms.csv` (25 vendors), `gym_app_review_sample.csv` (45 samples, aggregates only), `store_fetch_extras.csv` (60 extra store records).
- **Scope**: every tier-1 and tier-2 app of segments `gym_chain_member` and `coaching_platform_b2b` in `ios_universe.csv` and `gp_universe.csv`, merged across stores by hand, plus the named apps outside that set.
- **Extra fetches** (scripts `b2b_*` in `scripts/`): Play listings, developer pages and reviews; App Store developer lookups, storefront lookups (BR, IN, DE, FR, NL), 44 listing pages for in-app purchases and 71 review-feed pages.
- **Feature flags** come from listing text (English, German, Portuguese keywords) for 71 apps and from reading for 23. A missing flag means "not described".
- **Review samples** are the newest written reviews (up to 200 per app and store), tagged by keyword; they skew negative against star averages.
- Not reachable: `www.xplorgym.com` and `ri.smartfit.com.br` (not resolvable in this session); planetfitness.com and fitbod.me refused the fetch.

## Scale, ratings, chart positions and countries

### Takeaway
Gym-channel apps out-install and out-chart trackers in most countries checked (Canada and India are the chart exceptions), and each charts only in its operator's home markets.

### Cited Findings
Store-reported, 11 Dec 2026 — `b2b/gym_chain_apps.csv`, `ios/ios_charts.csv`, `android/gp_charts.csv`:

| App | App Store ratings (storefront, average) | Play installs, score | Best H&F free rank (iOS / Play) |
|---|---|---|---|
| [Planet Fitness](https://apps.apple.com/us/app/id399857015) | 816,719 (US, 4.87) | 21.4M, 4.50 | US #3 / US #4 |
| [Orangetheory](https://apps.apple.com/us/app/id1424351827) | 502,010 (US, 4.92) | 0.67M, 4.79 | – / – |
| [Mindbody](https://apps.apple.com/us/app/id689501356) | 276,083 (US, 4.90) | 6.7M, 4.85 | CA #29 / CA #73 |
| [ClassPass](https://apps.apple.com/us/app/id912947244) | 200,489 (US, 4.83) | 3.1M, 3.80 | US #24 / AU #95 |
| [Life Time](https://apps.apple.com/us/app/id1192326768) | 177,287 (US, 4.77) | 0.98M, 4.74 | US #62 / – |
| [PureGym](https://apps.apple.com/gb/app/id588860938) | 233,267 (GB, 4.73) | 3.6M, 4.38 | GB #4 / GB #13 |
| [The Gym Group](https://apps.apple.com/gb/app/id1444707310) | 127,049 (GB, 4.72) | 1.6M, 4.33 | GB #13 / GB #28 |
| [Basic-Fit](https://apps.apple.com/fr/app/id1588263601) | 44,046 (FR, 4.73) | 6.6M, 4.36 | DE #19 / DE #43 |
| [cult.fit](https://apps.apple.com/in/app/id1217794588) | 138,854 (IN, 4.81) | 17.1M, 4.48 | n/c / IN #33 |
| [Smart Fit](https://apps.apple.com/br/app/id1308265270) | 76,740 (BR, 4.77) | 14.4M, 4.74 | n/c / BR #18 |
| [Wellhub](https://apps.apple.com/br/app/id703761434) | 117,338 (BR, 4.72) | 17.0M, 4.24 | GB #36 / BR #2 |
| [TotalPass](https://apps.apple.com/br/app/id1506830649) | 354,147 (BR, 4.93) | 8.2M, 4.73 | n/c / BR #4 |

Charts cover US, GB, AU, CA and DE (Play adds IN and BR); "n/c" = home storefront not covered.

- Other named apps: Crunch 27,357 US ratings, US #14; AF App 15,100, AU #10; LA Fitness 322 (2.61) but 4.3M Play installs (3.06); 24GO 12,927; David Lloyd 83,521 GB; Snap 641; Plus Fitness 2,007 AU; Club Lime 7,993 AU; Fitness First Germany 7,763 DE; EGYM Wellpass 7,056 DE; EGYM Fitness 1,445 DE (3.39); Technogym 9,691 GB and 4.4M installs — `b2b/gym_chain_apps.csv`.
- App Store top-100 free: 10 gym-channel apps (US), 11 (GB), 15 plus 6 software apps (AU), 7 (CA), 13 plus MySports (DE); none is on a grossing chart except one misfiled consumer app — `ios/ios_charts.csv`.
- Play H&F top-200 free: 10 (US), 11 (GB), 10 (AU), 5 (CA), 9 (DE), 2 (IN), 10 plus 9 software apps (BR) — [Play charts BR](https://play.google.com/store/apps/category/HEALTH_AND_FITNESS?hl=en&gl=br), `android/gp_charts.csv`.
- Charting is national: Planet Fitness charts only in US and CA; PureGym, The Gym Group and David Lloyd only in GB; ClassPass in all five App Store storefronts — `ios/ios_charts.csv`.
- Ratings: median US App Store average 4.76 (40 apps with 100+ ratings); median Play score 4.31 (38 apps), 13 below 4.0 — `b2b/gym_chain_apps.csv`.
- Coaching and gym-software apps: SugarWOD 91,191 US ratings; ABC Trainerize 70,238 (4.91) and 1.3M installs; Momence 49,166; TrueCoach 36,218; Wodify 17,069; Virtuagym 7.8M installs; MFIT Personal 5.2M installs and 145,739 BR ratings — `b2b/coaching_platforms.csv`.
- Planet Fitness's app had about 9M US active users [TP, Sensor Tower, Dec 2025] — `03_market_size_downloads_revenue.md`.

### Inferences
- Installs follow memberships, not app quality: LA Fitness holds 4.3M installs at a 3.06 score.
- They take chart places, not search demand: top-10 places for only 9 of 67 US App Store keywords, mainly "gym", "gym for beginners" and "personal trainer" (`ios/ios_keyword_rankings.csv`).

### Gaps
- Member totals for most chains were not collected; active-user figures exist only for Planet Fitness.
- The App Store review feed for Orangetheory returned no entries.

## What gym-chain apps do, and how logging is received

### Takeaway
The app is the door key, the class booker and the membership desk. Workout features are widely listed and rarely discussed; when discussed, members ask for basic set-and-rep logging.

### Cited Findings
- Feature shares across 94 apps: class booking 60%, check-in or access 54%, social or challenges 52%, membership admin 43%, wearable or health sync 41%, plans 39%, logging 35%, PT booking 30%, on-demand 28%, perks 26%, nutrition 26%, exercise library 21%, body scan 16%, referral 15%, crowd meter 12%, equipment 10%, AI 10% — `b2b/gym_chain_apps.csv`.
- **Loggers**: Planet Fitness ("Log your workouts in the Activity Tracker", open to non-members) — [App Store](https://apps.apple.com/us/app/id399857015); Life Time ("track every detail of your workouts", AI concierge L.AI.C) — [App Store](https://apps.apple.com/us/app/id1192326768); Crunch, 24GO, Snap Fitness, Smart Fit (loads, repetitions, graphs) — [Play](https://play.google.com/store/apps/details?id=com.eokoe.smartfitcoach); Fitness First Germany (plans from 800+ exercises) — [App Store](https://apps.apple.com/de/app/id1499842546).
- **Partial**: PureGym ("Personalised training plans", attendance tracking) — [PureGym](https://www.puregym.com/app/); The Gym Group (Workout Hub, own workouts, Fiit videos) — [App Store](https://apps.apple.com/gb/app/id1444707310); Basic-Fit (plans, builder, audio coach; no set logging described) — [Basic-Fit](https://www.basic-fit.com/en-nl/fitness/basic-fit-app); AF App; Club Lime; Orangetheory (class summaries only).
- **None**: LA Fitness, David Lloyd, Plus Fitness, cult.fit, Wellhub, ClassPass, Mindbody, EGYM Wellpass — `b2b/gym_chain_apps.csv`.
- **Equipment**: EGYM Fitness captures "all your workout data from gym equipment" — [App Store](https://apps.apple.com/us/app/id1322364290); Village Gym's Technogym-built app sets up equipment "via either Bluetooth or QR Code" — [App Store](https://apps.apple.com/gb/app/id1490428576).
- **Upsells**: PureGym added a Personal Training tab (Dec 2026 release notes); Basic-Fit lists "Personal Online Coach" as an extra; Orangetheory sells "Apple Watch In-Studio Enrollment" at $99.00; 24GO sells "24GO Plus Monthly" at $3.99; Technogym Plus is $8.99; Club Lime sells "Club Lime Coach AI" at A$9.99 monthly or A$99.99 a year — [App Store AU](https://apps.apple.com/au/app/id1474760146), `b2b/gym_chain_apps.csv`.
- **Perks and referrals**: Planet Fitness offers brand discounts and a free month per referred friend — [App Store](https://apps.apple.com/us/app/id399857015).
- **Reception** (26 samples, 4,325 reviews): tracking 3.9%, access 17.6%, bugs 15.3%, redesign 14.0%, booking 10.4%, login 9.5%; mean 2.64 stars — `b2b/gym_app_review_sample.csv`.
- Planet Fitness: 4% tracking, 39% access (mean 1.76). One reviewer: "the developers have placed workouts and workout tracking front and center" ahead of the membership card; another: "Logging exercises, AWEFUL, only 20 to choose from" — [App Store reviews](https://itunes.apple.com/us/rss/customerreviews/page=1/id=399857015/sortby=mostrecent/json), [Play](https://play.google.com/store/apps/details?id=com.planetfitness).
- Life Time: "I just have to keep using the Notes app" — [reviews](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1192326768/sortby=mostrecent/json). The Gym Group: "I should be able to log weight lifted against each workout" — [reviews](https://itunes.apple.com/gb/rss/customerreviews/page=1/id=1444707310/sortby=mostrecent/json). EGYM: "the machines are tracking every rep ... but we can't see that" — [reviews](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1322364290/sortby=mostrecent/json).
- AF App: "it lacks the ability to track workouts or nutrition. Instead it wants you to link to other apps" — [reviews](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1598355340/sortby=mostrecent/json).

### Inferences
- A chain's logger competes with a tracker only for members who never look further; members who care are already describing the gap.
- Putting workouts ahead of the entry pass draws one-star reviews; any partner feature must not slow check-in.

### Gaps
- No usage data for the workout features of any chain app was found.
- Keyword tags miss features shown only in screenshots.

## White-label platforms and branded-app counts

### Takeaway
A dozen vendors publish most gym and trainer apps. Counts on developer pages are capped, so the figures are lower bounds.

### Cited Findings
- App Store developer pages (lookup, maximum 200): PushPress 200+, Momence 200+, Treshna (GymMaster) 200+, TeamUp Sports 200+, Legitfit 200+, Perfect Gym 171, Gym Flow 132, Dudy (Harbiz) 132, Smart Health Clubs 59, Daxko 58, Fit Cloud (Membr) 39, EGYM Inc 21 — [PushPress developer page](https://apps.apple.com/us/developer/id688595778), `b2b/whitelabel_platforms.csv`.
- Play developer pages (about 100 shown at most): PushPress, W12 EVO, Trainerize CBA-STUDIO 1 and 2, Ignite Engagement, Virtuagym Professional, GymMaster, Glofox Developers, Branded Apps by MINDBODY, Innovatise, Momence and EGYM each show 100; Perfect Gym 99; Smart Health Clubs 81; Wodify 58; Zen Planner 50 — [Play developer page](https://play.google.com/store/apps/developer?id=Virtuagym+Professional).
- Identifiers in the iOS dataset (apps seen on charts or in 67 keyword searches): `com.pushpress` 271 apps under 160 developer accounts; `com.trainerize` 230 under 229; `com.kahunas` 152; `com.fitnessmobileapps` (Mindbody) 61; `eu.virtuagym` 60; `ie.zappy` (Glofox) 34; `com.innovatise` 31; `com.netpulse` (EGYM) 24; `com.marianatek` 23; `io.everfit` 23; `com.mysports` 22 — `ios/ios_apps_master.csv`.
- Chains by vendor (identifier evidence): EGYM/Netpulse — The Gym Group (Play), Fitness First Germany, EoS, Revo, Retro Fitness, clever fit; Innovatise — Everyone Active, Better, Places Leisure, Freedom Leisure, Derrimut, PureGym US; Virtuagym — Everlast Gyms, Buzz Gym, Jetts UK, four YMCAs; Technogym Mywellness — Fernwood, Village Gym; W12 — Panobianco, Selfit, Skyfit, Bluefit, Gaviões — `b2b/gym_chain_apps.csv`.
- Planet Fitness Australia has had three apps: Virtuagym (`eu.virtuagym.bravofitcentral`), PerfectGym (Play) and, since June 2026, MySports (`com.mysports.branded.pfaustralia`), now #4 (iOS) and #2 (Play) in AU — [App Store](https://apps.apple.com/au/app/id6772990905).
- Sport Alliance lists Magicline, PerfectGym and MySports as its brands — [MySports](https://www.mysports.com/); Magicline cites "more than 8,000 customers" — [Magicline](https://www.magicline.com/en/).
- Branded-app prices: PushPress $97; GymMaster $150 plus $450 setup; Zen Planner $99; Trainerfu $75; My PT Hub $95 once or $145 for an own store listing; Trainerize $169 once — [PushPress](https://www.pushpress.com/pricing), [GymMaster](https://www.gymmaster.com/pricing/), [Zen Planner](https://zenplanner.com/pricing/), [Trainerfu](https://www.trainerfu.com/pricing), [My PT Hub](https://www.mypthub.net/pricing), [Trainerize](https://www.trainerize.com/pricing/).

### Inferences
- White-label apps crowd niche searches: branded CrossFit-box apps hold ranks 4–10 for "crossfit" on Play in five storefronts (`android/gp_keyword_rankings.csv`).
- Selling to one vendor reaches hundreds of gyms; selling gym by gym does not.

### Gaps
- True totals above the caps; Mindbody, Glofox and Trainerize publish iOS apps under each client's own account.

## Coaching platforms: pricing, client apps, marketplaces, AI, scale

### Takeaway
The coach pays a client-banded subscription on the web; the client app is free and includes logging, messaging and usually nutrition and habits.

### Cited Findings
| Platform | Entry price | 50 clients | Stated scale [CS] | AI |
|---|---|---|---|---|
| [ABC Trainerize](https://www.trainerize.com/pricing/) | free (1 client); $9 (2) | $135 | 400K+ coaches, 1.6M+ clients | AI Workout Builder; FitMetrics |
| [TrueCoach](https://truecoach.co/pricing/) | $26.34 (5) | $136.99 | 16K+ coaches, 250K+ clients, 50M+ workouts | none described |
| [Everfit](https://everfit.io/pricing) | free (5); $19 | $95 | "over 430,000 coaches" | builder, reply assistant, meal scan |
| [Hevy Coach](https://hevycoach.com/pricing/) | $25 (1–10) | $90 | not stated | none |
| [TrainHeroic](https://www.trainheroic.com/pricing/) | $9.99 (1) | $74.99 | not readable | none |
| [My PT Hub](https://www.mypthub.net/pricing) | free (1); $25 (3) | $59 (unlimited) | 200,000+ coaches, 3m+ clients | builder, nutrition, check-ins |
| [PT Distinction](https://www.ptdistinction.com/pricing) | $19.90 (3) | $89.90 | "thousands" | program builder, meal planner |
| [CoachRx](https://www.coachrx.app/pricing) | $29 (1–5) | $79 | "thousands", 40+ countries | none on page |
| [Trainerfu](https://www.trainerfu.com/pricing) | free (2); $29 (10) | $99 | not stated | none |
| [Kahunas](https://kahunas.io/pricing) | $5 per seat | $100 | 15,000+ coaches | AI credits |

- Hevy Coach tiers run to $700 for 501–1,000 clients; clients get "Free Hevy Pro" — [Hevy Coach](https://hevycoach.com/pricing/).
- Gym software is priced per gym: PushPress free, $159 or $229, with Train (member logging) at $79 — [PushPress](https://www.pushpress.com/pricing); GymMaster $89–$209 by member band — [GymMaster](https://www.gymmaster.com/pricing/); Zen Planner from $99 — [Zen Planner](https://zenplanner.com/pricing/); Wodify, Glofox, Virtuagym and MySports show no prices — [Wodify](https://www.wodify.com/pricing).
- Scale: Virtuagym 10,000+ businesses and 35M+ consumers — [Virtuagym](https://business.virtuagym.com/); PushPress "over 5,000 fitness businesses" — [PushPress](https://www.pushpress.com/); Wodify 5,000+ gyms — [Wodify](https://www.wodify.com/); GymMaster 180k+ weekly users — [GymMaster](https://www.gymmaster.com/); SugarWOD "Over 500,000 affiliate athletes" — [App Store](https://apps.apple.com/us/app/id665516348); ABC Fitness 40M members and "530M workouts tracked" — [ABC Fitness](https://www.abcfitness.com/).
- Client apps: all ten log workouts and offer coach messaging; eight cover nutrition (TrueCoach through MyFitnessPal) and six habits; Hevy Coach and TrainHeroic offer neither. Trainerize syncs Apple Health, Fitbit, Garmin and Withings — `b2b/coaching_platforms.csv`, [App Store](https://apps.apple.com/us/app/id516851502), [TrueCoach](https://truecoach.co/).
- Marketplaces: TrainHeroic sells team subscriptions at $16–$49 a month — [Marketplace](https://marketplace.trainheroic.com/); Everfit runs a beta lead marketplace with "AI-powered matchmaking" — [Everfit](https://everfit.io/marketplace); PersonalGO (Brazil) is free with no commission — [Play](https://play.google.com/store/apps/details?id=com.personalgo.rnapp).
- Store ratings: Trainerize 4.91, TrueCoach 4.86, Everfit 4.71, TrainHeroic 4.24, My PT Hub 4.14, CoachRx 3.66 (US App Store); Play scores are lower for PushPress (3.06), TrainHeroic (3.16) and Wodify (3.40) — `b2b/coaching_platforms.csv`.
- Of nine platforms checked, only Trainerfu sells coach plans in-app ($29.99–$189.99) and only TrainHeroic sells athlete subscriptions in-app ($4.99 monthly; teams $29.99) — `b2b/coaching_platforms.csv`.

### Inferences
- Per-client cost of $1.18–$2.74 at 50 clients sets the price ceiling for a coach tier.
- Web billing keeps the whole coach payment outside store fees.

### Gaps
- Momence, Glofox, Wodify, SugarWOD and Virtuagym prices; active coach counts (the stated figures are cumulative sign-ups or undefined).

## How consumer trackers enter this channel

### Takeaway
Three routes are visible: a coach tier beside the tracker, a marketplace inside it, and acquisition by a platform. None shows strong store traction.

### Cited Findings
- **Hevy Coach** (released 21 Oct 2024): 6 US and 7 GB App Store ratings, 37,670 Play installs, 79 ratings (4.43) — [App Store](https://apps.apple.com/us/app/id6502961756), [Play](https://play.google.com/store/apps/details?id=com.hevycoach.app). Clients use the Hevy app, so these counts cover coaches only [INF].
- **TrainHeroic**: Garmin acquired it with TrainingPeaks on 22 July 2026 — [Bicycle Retailer](https://bicycleretailer.com/industry-news/2026/07/22/garmin-acquires-trainingpeaks-trainheroic-platforms). Store position: 1,857 US ratings (4.24), 513,156 Play installs (3.16); recent written reviews average 2.4 (App Store) and 2.8 (Play) — `b2b/gym_app_review_sample.csv`.
- **JEFIT**: Personal Coach Mode is "temporarily unavailable" — [JEFIT](https://www.jefit.com/coach).
- **Strong** and **StrengthLog**: no coach or gym product on their home pages; Strong lists only "Workout Sharing" — [Strong](https://www.strong.app/), [StrengthLog](https://www.strengthlog.com/).
- **Trainerize** pulls consumer data in (wearables, Mindbody, Glofox, Zapier) — [App Store](https://apps.apple.com/us/app/id516851502); ABC's partner marketplace names EGYM and MyFitnessPal — [ABC Fitness](https://abcfitness.com/partners/).
- **Chains build or license instead**: Gold's Gym began piloting Hone, built with Demotu, in 46 company gyms on 10 Sep 2026, with a paid standalone tier planned for 2027 — [Athletech News](https://athletechnews.com/golds-gym-debuts-hone-a-training-app-with-designs-on-non-members/); Anytime Fitness UK and Ireland bundled Apple Fitness+ from 4 Aug 2026 — [Athletech News](https://athletechnews.com/anytime-fitness-apple-fitness-plus-uk-ireland/).
- An earlier independent developer's pivot to selling to gyms failed — `11_founder_stories_build_lessons.md`.

### Inferences
- Coach platforms rank for "personal trainer" terms, trackers for "workout tracker" terms; the two rarely meet in search.
- Chains treat training software as a retention feature or their own future revenue line.

### Gaps
- Hevy Coach's coach and client counts; whether any chain has licensed a consumer tracker.

## Opportunities and barriers for a new gym workout app

### Takeaway
The realistic entries are a coach tier, vendor integrations and corporate-wellness listing. Direct chain deals and equipment pairing are slow and controlled by others.

### Cited Findings
- **Demand signal**: members ask chain apps for per-machine logging; an ABC Ignite Engagement idea to "scan the QR code of the machine" has 8 votes since May 2025 — [ABC ideas](https://ideas.abcfitness.com/forums/940792-member-abc-ignite-engagement/suggestions/49861383-workout-builder-tracker-qr).
- **EGYM** documents an MMS API, Equipment API, Data Hub, webhooks and "Mobile app integration" for app vendors, through a "Become a partner" form — [EGYM developers](https://developer.egym.com/); it cites 7.5M monthly active exercisers — [EGYM](https://egym.com/int).
- **EGYM login**: "EGYM Series 3 machines support RFID login, NFC login, or both"; phone passes use Apple Wallet and Google Smart Tap and are generated in the EGYM branded member app — [EGYM knowledge base](https://knowledge.egym.com/en/manuals-and-compliance-documentation/facility-preparation-guide/login-method).
- **Other makers**: Life Fitness Connect tracks cardio by scanning "the QR Code on Life Fitness Cardio equipment" (4,174 US ratings) — [App Store](https://apps.apple.com/us/app/id6468623712); Matrix lists Magicline, EGYM, Myzone and Virtuagym integrations — [Matrix](https://us.matrixfitness.com/eng/connected-solutions).
- **Independent pairing**: AnyLift ("Scan the QR code on any machine") has 1 US rating — [App Store](https://apps.apple.com/us/app/id6762237207); LIFTAG (NFC or QR at partner gyms) has 4 followers on Product Hunt — [Product Hunt](https://www.producthunt.com/p/liftag).
- **Gym software**: Magicline offers an open platform, marketplace and developer portal — [Magicline](https://www.magicline.com/en/); ABC describes "an open API platform" with partner tiers and security review — [ABC Fitness](https://abcfitness.com/partners/); Wodify lists API and MCP access — [Wodify](https://www.wodify.com/pricing).
- **Corporate wellness**: Wellhub accepts "wellness apps" as partners, free to join, and reports 20M+ eligible employees, 60,000+ client companies and 90+ apps; gyms are paid per check-in, app payouts are not stated — [Wellhub partners](https://wellhub.com/en-us/partners/), [Wellhub](https://wellhub.com/en-us/). Its German catalogue (3 Nov 2026) names Strava, Komoot, Asana Rebel and MyFitnessPal but no gym tracker — [Wellhub DE](https://wellhub.com/de-de/blog/product-releases/wellbeing-app-katalog/).
- EGYM Wellpass: "more than 16,000" partners and "More than 26,500 companies" — [App Store](https://apps.apple.com/de/app/id1421025002).

### Inferences
- Best fit: be the logger that chain apps lack, and link to them (QR deep links, health-platform sync) rather than replace the entry pass.
- A coach tier needs web billing, a price near $25 for ten clients, and free client access.
- Barriers: partner approval and security review, multi-year software contracts, chains building their own tools, and the Playlist–EGYM group owning booking, access and equipment data (`05_companies_funding_ma.md`).
- NFC or QR stickers work without vendor consent but need the gym's permission for each site.

### Gaps
- Commercial terms of EGYM, ABC, Magicline and Wellhub app partnerships; Technogym's third-party access rules.

## Regional notes

### Takeaway
The channel is strongest in Brazil, Germany and Australia, and weakest in India.

### Cited Findings
- **US**: Planet Fitness #3, Crunch #14, EoS #21, ClassPass #24, Mindbody #37, LA Fitness #61, Life Time #62 on the App Store free chart — `ios/ios_charts.csv`. Planet Fitness had about 21.5M members at 30 Sep 2026 [CS] — `09_consumer_industry_trends.md`.
- **UK**: PureGym #4, The Gym Group #13, David Lloyd #16, JD Gyms #30, Wellhub #36, Everyone Active #38; council-leisure apps run on Innovatise — `b2b/gym_chain_apps.csv`.
- **Australia**: 21 gym-channel apps in the App Store top 100, led by Planet Fitness Australia #4, Zoo Fit #8, AF App #10, Revo #12, Fitness Passport #15 and GymMaster #20. Anytime Fitness's "6 Strong" induction app logs sets and scans meals — [Play](https://play.google.com/store/apps/details?id=com.modeaiconsulting.anytimefitness.prod).
- **Germany**: corporate passes lead: EGYM Wellpass #3, Urban Sports Club (79,787 DE ratings), Hansefit (47,848); MySports #12 (38,864); Basic-Fit #19, McFIT #21, FitX #28 — [App Store DE](https://apps.apple.com/de/app/id1206433997).
- **Brazil**: Wellhub #2, TotalPass #4, Next Fit #11, Smart Fit #18 on Play; Tecnofit lets members "Set and track load for training" — [Play](https://play.google.com/store/apps/details?id=br.com.tecnofit.mobileapp); Hevy has 27,200 BR App Store ratings against TotalPass's 354,147 — `b2b/store_fetch_extras.csv`.
- **India**: only cult.fit (#33) and FITPASS (#76) chart on Play; cult.fit sells cultpass PRO from ₹766 and ELITE from ₹1,198 a month — [cult.fit](https://www.cult.fit/); FITPASS claims "11M+" users and 12k+ gyms — [Play](https://play.google.com/store/apps/details?id=com.india.fitpass).

### Inferences
- In Brazil a new tracker competes with the gym's own free app; in India the gym channel is thin and consumer apps face little of it.

### Gaps
- No keyword data for BR or IN; Smart Fit and cult.fit member totals not found.
