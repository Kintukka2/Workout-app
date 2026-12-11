# Google Play listing teardown: data safety, permissions, similar apps, developer portfolios (store data as of 11 Dec 2026)

Harvested from Google Play (US storefront, English, signed out) on 11 Dec 2026, 08:12–08:49 UTC, with `google-play-scraper` 10.1.4; installs, ratings, prices and dates come from the first-wave listing fetch of 07:02–07:14 UTC. Listing fields are **store-reported**. Data safety entries are **developer-declared** and not verified by Google. Segments, tiers, publisher types, text classes and graph communities are **my inference**. Data: `research_data/Gym workout apps store research/gp_listing/`; scripts: `.../scripts/gp_06_listing_fetch.mjs`, `gp_07_listing_build.py`.

## Key findings

- **Coverage**: the selection rule gives 173 apps, not the "about 200" expected: 42 trackers, 15 AI planners, 41 program apps, 40 home-workout, 15 gym-chain, 10 B2B and 10 niche apps from 154 developers. Every data safety and permission call returned; 164 apps have a "Similar apps" cluster; no call was blocked.
- **Data safety**: 87% of apps declare collecting data and 51% sharing it. Among trackers 62% declare "No data shared with third parties"; among AI planners 7%. Gym-chain apps declare a median 17 data types, trackers 6.
- **Security practices**: 89% declare encryption in transit and 82% a deletion route. Eleven apps state data is not encrypted, 18 that it cannot be deleted, and none shows an independent security review.
- **Declarations are uneven**: 32 of 53 ad-supported apps declare no sharing, 29 of 50 apps with a location permission declare no location data, and Hevy plus nine other trackers declare no fitness data.
- **Permissions**: storage 73%, camera 59%, location 29% (gym chains 100%), microphone 27%, Bluetooth 18%, body sensors 14% (trackers 24%). Play's list exposes nothing for notifications, billing, advertising ID or activity recognition.
- **Monetisation**: 78% offer in-app purchases and 31% carry ads (home workout 72%, trackers 17%, AI planners 13%); one app is paid. The median highest IAP is $72 for trackers, $110 for AI planners and $135 for program apps; BODi lists $800.
- **Similar apps**: 164 apps link to 935 apps through 7,335 links; 35% of links stay inside the set. The most-listed apps are Fitonomy (115 of 164 lists), MyFitnessCoach (106), Fitbod (88), Dumbbell Training App (86) and StrengthLog (85).
- **Listing frequency is unrelated to size**: its rank correlation with installs is 0.06. Supafit (2,991 installs) is in 80 lists, FitNotes (4.2M) in none, and 91 of the 173 set apps are in no list.
- **Clusters**: one gym/strength core holds 26 trackers, 21 program apps and 8 AI planners and does not split by segment. Home workout splits into a men's muscle block and a women's weight-loss block. US gym chains sit among shopping, finance and food apps.
- **Universe gap**: 87 apps listed by ten or more set apps are missing from the first-wave universe, 63 of them from the whole first-wave dataset.
- **Scraper caveat**: stock `similar()` returns the first cluster on the page, which is "More by <developer>" for 87 of the 173 apps.
- **Portfolios**: the 154 developers list 1,169 apps with 7.55B installs. Leap Fitness has 46 apps and 2.18B installs, Simple Design 38 and 1.63B, and three generalist publishers show 100 or more apps. Sixty-four developers list one app, among them JEFIT, Fitbod, Strong and Lyfta.
- **Recency**: 68% were updated within 30 days, 86% within 90 and 97% within 365. Trackers have a median 4 days since update, and 24% of them were released in 2025–26.
- **Ratings**: the median 1-star share is 4.0% (programs 8.0%, gym chains 9.1%, trackers 2.9%). The median app has 1.08 ratings per 100 installs (trackers 1.45).
- **Listing text**: the median title uses 28 of 30 characters. 75% of home-workout titles carry no brand word against 12% of tracker titles. 62% show eight phone screenshots and 14% a video (trackers 5%).

## Collection, coverage and files

- **App set**: tier 1–2 apps of `strength_tracker`, `ai_planner` and `programs_coaching`, plus the top 40 / 15 / 10 / 10 by installs of home workout, gym chain, B2B and niche (`gp_listing_app_set.csv`). Six of the ten niche apps are interval timers. The "80 largest" are 37 home-workout apps, 10 chains, 9 programs, 9 niche, 7 trackers, 5 AI planners and 3 B2B, so the similar-apps lookup was run for all 173.
- **Calls**: 173 `datasafety`, 173 `permissions`, 173 similar-apps lookups, 154 `developer` pages plus 66 second-pass pages, 15 similar rechecks and 1,608 `app` listings (939 portfolio apps, 669 similar-app targets). About 2,600 requests at no more than 1.25 per second, with no 403 or 429 (`gp_listing_collection_log.csv`).
- **Repairs to scraper output** (script header): the "Similar apps" cluster is selected by title; numeric developer ids return at most 10 apps, so the name-addressed page was fetched as well; three developers without a US page and one parse error were resolved, three in the home storefront (BR, IN, GB). Developer lists stop at 100 apps.
- **Checks**: parsed data safety entries for [Strong](https://play.google.com/store/apps/datasafety?id=io.strongapp.strong&hl=en) and [Hevy](https://play.google.com/store/apps/datasafety?id=com.hevy&hl=en) match the live pages. Of 15 similar lists refetched 6–9 minutes later, 14 held the same apps and one (Pump Club) changed completely. Install counters were identical on a second view at 08:17–08:22 UTC for all 173 apps; rating counts had moved for 51.
- **Definitions**: "collected" means sent off the device; "shared" means transferred to a third party, with service providers, legal, user-initiated and anonymised transfers exempt; Google's review "is not designed to verify the accuracy and completeness" of declarations — [Play Console Help](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en).

| File | Rows | Content |
|---|---|---|
| `gp_listing_teardown.csv` | 173 | one row per app, 272 columns |
| `gp_data_safety.csv` | 2,474 | declared data types, purposes, practices |
| `gp_permissions.csv` | 2,146 | permission labels with class |
| `gp_similar_edges.csv` | 7,345 | source app, similar app, position |
| `gp_developer_portfolios.csv`, `gp_developer_portfolio_apps.csv` | 154, 1,169 | developers and their listed apps |

Summary tables: `gp_*_by_segment.csv`, `gp_*_by_publisher_type.csv`, `gp_similar_indegree.csv` (935), `gp_similar_communities.csv`, `gp_similar_hubs_outside_universe.csv` (87), `gp_iap_ceilings.csv`, `gp_release_cohorts.csv`, `gp_title_vocabulary.csv`, `gp_declared_vs_requested.csv`, `gp_listing_data_dictionary.csv`, `gp_listing_stats.json`.

## Data safety: what is declared as collected and shared, and which security practices?

### Takeaway
Trackers declare the leanest profile of the consumer segments: account, fitness and diagnostic data, with nothing shared by 62%. AI planners, program apps and timers declare sharing far more often, and gym-chain apps declare the most data.

### Cited Findings
Share of apps (%) by segment — [Play data safety pages](https://play.google.com/store/apps/datasafety?id=com.hevy&hl=en) (change `id`), `gp_data_safety_by_segment.csv`

| Declared (% of apps) | Tracker | AI planner | Programs | Home workout | Gym chain | B2B | Niche | All |
|---|---|---|---|---|---|---|---|---|
| Apps | 42 | 15 | 41 | 40 | 15 | 10 | 10 | 173 |
| "No data collected" | 12 | 7 | 10 | 15 | 7 | 20 | 30 | 13 |
| Collects personal info | 74 | 93 | 83 | 70 | 93 | 70 | 50 | 77 |
| Collects health and fitness | 64 | 67 | 66 | 78 | 73 | 60 | 30 | 66 |
| Collects device or other IDs | 62 | 80 | 68 | 82 | 80 | 70 | 60 | 72 |
| Collects photos and videos | 43 | 20 | 58 | 18 | 53 | 60 | 20 | 39 |
| Collects location | 14 | 20 | 17 | 8 | 53 | 10 | 30 | 18 |
| Collects for advertising or marketing | 21 | 40 | 46 | 22 | 73 | 10 | 50 | 35 |
| "No data shared with third parties" | 62 | 7 | 42 | 68 | 33 | 70 | 20 | 49 |
| Shares device or other IDs | 21 | 47 | 37 | 28 | 27 | 20 | 70 | 32 |
| Shares for advertising or marketing | 14 | 47 | 37 | 25 | 27 | 0 | 60 | 28 |
| Encrypted in transit | 86 | 93 | 85 | 98 | 87 | 80 | 90 | 89 |
| Deletion on request | 76 | 93 | 88 | 82 | 100 | 50 | 60 | 82 |
| Median data types collected | 6 | 7 | 8 | 7 | 17 | 11 | 6 | 7 |
| Median data types shared | 0 | 1 | 1 | 0 | 2 | 0 | 5.5 | 1 |

- Most-declared collected types: email address 72% of apps, device or other IDs 72%, fitness info 66%, crash logs 64%, name 60%, app interactions 60%, user IDs 44%, photos 39% (optional in 79% of cases), purchase history 24%, precise location 9%. Purposes: app functionality 81%, analytics 80%, account management 69%, personalisation 48%, advertising or marketing 35%. — same pages, `gp_data_safety_data_types.csv`, `gp_data_safety_purposes.csv`
- 22 apps declare "No data collected", eight of them ad-supported; 85 declare no sharing; 15 declare neither. FitNotes declares nothing collected or shared. BG.Studio's Gym Workout Tracker & Fitness (11.2M installs, ads and IAP) declares nothing collected, three types shared, "Data isn't encrypted" and "Data can't be deleted". — [FitNotes](https://play.google.com/store/apps/datasafety?id=com.github.jamesgay.fitnotes&hl=en), [BG.Studio](https://play.google.com/store/apps/datasafety?id=com.asianmobile.gymworkout&hl=en), `gp_listing_teardown.csv`
- Sharing among trackers is narrow: the 16 that share list device IDs (9 apps), crash logs (7) and app interactions (5). No tracker shares fitness or health info; 17 other apps do, among them BetterMe, VGFIT's Fitness & Bodybuilding, Gymverse, ClassPass and Playbook. — same pages, `gp_data_safety.csv`
- Publisher type: the 11 brand or creator apps all declare encryption and deletion, and 64% collect for advertising. The 11 apps from generalist publishers (10+ apps, mostly outside Health & Fitness) declare a median 1 data type, "No data collected" in 46% and deletion in 46%. — `gp_data_safety_by_publisher_type.csv`
- Leading gym apps (data safety page, permission list, listing) — `gp_listing_teardown.csv`

| App | Types collected / shared | Declares fitness info | Sensitive permissions listed | IAP range | Days since update | 1-star share |
|---|---|---|---|---|---|---|
| Hevy | 9 / 0 | no | camera, location, body sensors, Bluetooth, contacts, storage | $2.99–$74.99 | 2 | 0.5% |
| Strong | 9 / 0 | yes | none | $0.99–$99.99 | 7 | 9.6% |
| JEFIT | 12 / 0 | yes | camera, location, body sensors, contacts, storage | $0.99–$359.99 | 6 | 6.4% |
| Lyfta | 10 / 0 | yes | camera, location, body sensors, Bluetooth, contacts, storage | $4.99–$79.99 | 2 | 3.9% |
| FitNotes | 0 / 0 | no | none | none | 413 | 1.9% |
| Stronglifts | 9 / 0 | yes | none | $1.99–$299.99 | 56 | 18.5% |
| Liftoff | 11 / 0 | yes | camera, microphone, contacts, storage | $0.99–$99.99 | 4 | 1.7% |
| Symmetry | 13 / 0 | yes | camera, location, microphone, storage | $0.99–$49.99 | 3 | 0.2% |
| Fitbod | 10 / 1 | yes | location, body sensors, Bluetooth | $9.99–$179.99 | 2 | 8.2% |
| Gravl | 4 / 1 | no | camera, microphone, body sensors, Bluetooth, storage | $7.99–$149.99 | 21 | 1.4% |
| Planfit | 21 / 13 | yes | camera, location, body sensors, storage | $5.00–$159.99 | 3 | 2.4% |
| Boostcamp | 0 / 1 | no | camera, microphone, storage | $0.49–$199.99 | 2 | 1.4% |

- Cross-checks: of 53 ad-supported apps, 32 declare no data shared and 8 no data collected. Of 50 apps listing a location permission, 29 declare no location data. 100 of 135 IAP apps declare no financial info. Five of the 115 apps collecting health and fitness data state it is not encrypted in transit. — `gp_declared_vs_requested.csv`
- Outliers: Nike Training Club and FITTR declare 22 collected types, Planfit 21 collected and 13 shared, ClassPass 19 and 20. Six apps declare collecting sexual orientation: Nike Training Club, Smart Fit, Symmetry, The Gym Group, Bodybuilding.com and Pump Club. — [NTC](https://play.google.com/store/apps/datasafety?id=com.nike.ntc&hl=en), [Planfit](https://play.google.com/store/apps/datasafety?id=com.mih.planfit&hl=en), `gp_listing_teardown.csv`

### Inferences
- A new tracker that declares account, fitness and diagnostic data, no sharing, encryption and deletion matches Strong, JEFIT, Lyfta, Liftoff and Symmetry, and sits below the sharing profile of every AI planner but one.
- The uneven declarations mean the section measures how developers read the form as much as what apps do. Segment comparisons are indicative.
- The exemptions (on-device processing, service providers, purchases handled by Play) explain part of the cross-check gaps.

### Gaps
- Declarations were not tested against app behaviour. Play shows no history of declaration changes. US English pages only.

## Permissions: which sensitive permissions are requested?

### Takeaway
Trackers and home-workout apps list few sensitive permissions (median 2 and 1 classes). Gym-chain apps list seven, with location in every one. Four of the classes asked about are not exposed by Play's permission list.

### Cited Findings
Share of apps (%) whose permission list (listing → "About this app" → "App permissions") carries each class — [Play listings](https://play.google.com/store/apps/details?id=com.hevy&hl=en&gl=us) (change `id`), `gp_permissions_by_segment.csv`

| Permission (% of apps) | Tracker | AI planner | Programs | Home workout | Gym chain | B2B | Niche | All |
|---|---|---|---|---|---|---|---|---|
| Storage (legacy read / write) | 69 | 53 | 80 | 75 | 87 | 90 | 50 | 73 |
| Camera | 55 | 80 | 73 | 28 | 87 | 90 | 40 | 59 |
| Location (precise or approximate) | 19 | 20 | 34 | 10 | 100 | 50 | 10 | 29 |
| Microphone | 17 | 40 | 39 | 10 | 53 | 40 | 10 | 27 |
| Bluetooth | 10 | 33 | 24 | 5 | 40 | 40 | 0 | 18 |
| Body sensors | 24 | 27 | 15 | 2 | 13 | 10 | 10 | 14 |
| Contacts | 12 | 0 | 15 | 5 | 40 | 20 | 0 | 12 |
| Calendar | 2 | 13 | 17 | 2 | 60 | 40 | 0 | 14 |
| NFC | 0 | 0 | 5 | 0 | 40 | 10 | 0 | 5 |
| Median permission labels | 9 | 12 | 11 | 9 | 17 | 12.5 | 7 | 10 |

- Not exposed: none of the 173 lists carries a label for notifications, Play billing, advertising ID, activity recognition, nearby devices, foreground services or Health Connect. The 48 distinct labels are the older platform set ("read the contents of your USB storage", "run at startup"), so absence is not evidence. — same listings, `gp_permission_labels.csv`
- Proxies on the listing: 78% declare in-app purchases and 31% "Contains ads"; 72% declare collecting device or other IDs and 32% sharing them. — same listings, `gp_listing_teardown.csv`
- Range: cult.fit lists 31 labels and FITTR 29. Strong lists five (network, startup, vibration, wake lock) and FitNotes five; FitNotes Supporter lists none. — [cult.fit](https://play.google.com/store/apps/details?id=fit.cure.android&hl=en&gl=us), [Strong](https://play.google.com/store/apps/details?id=io.strongapp.strong&hl=en&gl=us), `gp_permissions.csv`
- Trackers with no sensitive class at all include Strong, Stronglifts, Alpha Progression, FitNotes, GymUp, Pumped and FitHero. Hevy, Lyfta and JEFIT list camera, location, body sensors and contacts. — same listings, `gp_listing_teardown.csv`
- Near-universal labels: full network access 99%, prevent sleep 98%, vibration 87%, run at startup 83%, Play licence check 38%. — `gp_permission_labels.csv`

### Inferences
- A tracker can compete without any sensitive class. Camera and storage follow progress photos; body sensors and Bluetooth follow watches and heart-rate straps.
- Location and contacts on Hevy, Lyfta and JEFIT fit social features. That link is my reading, not listing data.

### Gaps
- Notifications, billing, advertising ID and activity recognition cannot be measured from this call; only the proxies above exist. Manifest-level permissions would need the APKs, which were not examined.

## Monetisation signals: IAP ranges, ads, free versus paid

### Takeaway
Freemium without ads is the gym norm (74% of trackers, 87% of AI planners). Ads plus IAP is the home-workout norm (65%). IAP ceilings rise from trackers to AI planners to program apps.

### Cited Findings
Ranges are the listing's "per item" span in USD — [Play listings](https://play.google.com/store/apps/details?id=je.fit&hl=en&gl=us) (change `id`), `gp_monetization_by_segment.csv`

| Listing signal | Tracker | AI planner | Programs | Home workout | Gym chain | B2B | Niche | All |
|---|---|---|---|---|---|---|---|---|
| Offers in-app purchases (%) | 90 | 100 | 85 | 92 | 7 | 10 | 80 | 78 |
| Contains ads (%) | 17 | 13 | 20 | 72 | 7 | 10 | 50 | 31 |
| IAP, no ads (%) | 74 | 87 | 71 | 28 | 7 | 10 | 40 | 52 |
| IAP and ads (%) | 17 | 13 | 15 | 65 | 0 | 0 | 40 | 26 |
| Neither (%) | 7 | 0 | 10 | 0 | 87 | 80 | 10 | 17 |
| Median lowest IAP ($) | 3.49 | 6.49 | 8.99 | 3.99 | 3.99 | 6.99 | 1.24 | 4.99 |
| Median highest IAP ($) | 72.49 | 109.99 | 134.99 | 69.99 | 39.99 | 59.99 | 10.49 | 79.99 |
| Highest IAP ≥ $100 (% of IAP apps) | 21 | 53 | 63 | 16 | 0 | 0 | 25 | 34 |

- Models: 90 apps offer IAP without ads, 45 IAP with ads, 29 neither, 8 ads only, and 1 is paid upfront (FitNotes Supporter). — same listings, `gp_listing_teardown.csv`
- Highest ceilings: BODi $1.00–$800.00, Muscle & Motion $14.99–$499.99, Fitify and JEFIT up to $359.99, MyFitCoach $334.99, Stronglifts, MadFit and RP Hypertrophy $299.99, Gymproluxe $279.99, BodBot $249.99. — [BODi](https://play.google.com/store/apps/details?id=com.beachbody.bod&hl=en&gl=us), [JEFIT](https://play.google.com/store/apps/details?id=je.fit&hl=en&gl=us), `gp_iap_ceilings.csv`
- Ad-supported gym apps: seven trackers (BG.Studio's tracker, Gym WP, My Workout Plan, BurnFit, GAINSFIRE, GymWorkout, fin) and two AI planners (Pro Gym Workout, Planfit). — same listings, `gp_listing_teardown.csv`
- Publisher type: high-volume fitness publishers carry ads in 70% of apps with a median ceiling of $69.99; single-app specialists 21% and $99.99; brand and creator apps 9% and $145. — `gp_summary_by_publisher_type.csv`

### Inferences
- Ceilings match the bands in `04_pricing_monetization_paywalls.md`: tracker ceilings of $75–100 fit a lifetime unlock, planner ceilings of $150–250 an annual plan.
- Ads would place a new gym tracker with the mass-market publishers rather than with Hevy, Strong or Fitbod.

### Gaps
- The range gives no product names, durations or trial terms, and the lowest value may be a tip or consumable. Play exposes no IAP list.

## The competitive graph: which apps does Google list as "similar"?

### Takeaway
Google's lists revolve around a few dozen hub apps, several of them small and absent from the first-wave universe. Trackers, AI planners and program apps share one neighbourhood, home workout splits by audience, and US gym-chain apps link to non-fitness apps.

### Cited Findings
- Scale: 164 of 173 apps show a "Similar apps" cluster, including all of the 80 largest; 127 lists hold 50 apps. The 7,335 links reach 935 apps, 82 of them in the set. 35% of links stay in the set, 2.6% point to the same developer (home workout 9.3%), 40% of in-set links are reciprocated and 89% go to Health & Fitness apps (gym chains 65%). — [Play listings](https://play.google.com/store/apps/details?id=com.hevy&hl=en&gl=us) ("Similar apps"), `gp_similar_edges.csv`, `gp_similar_segment_matrix.csv`

| App | First-wave segment | Installs | In lists of all 164 | In lists of the 80 largest | On the listing rail |
|---|---|---|---|---|---|
| Fitonomy: Home & Gym Coach | not in first wave | 4,532,820 | 115 | 53 | 17 |
| MyFitnessCoach: AI Fitness App | not in first wave | 1,048,957 | 106 | 44 | 11 |
| Fitbod | AI planner | 4,972,518 | 88 | 44 | 5 |
| Dumbbell Training App | programs (tier 3) | 68,581 | 86 | 36 | 12 |
| StrengthLog | tracker | 449,616 | 85 | 30 | 5 |
| MyFitCoach | programs | 936,006 | 82 | 38 | 15 |
| Supafit: Gym & Workout Planner | not in first wave | 2,991 | 80 | 35 | 14 |
| Pumped Workout Tracker | tracker | 197,494 | 80 | 30 | 2 |
| MuscleFit: Chair Workout | not in first wave | 774,319 | 79 | 44 | 4 |
| Hevy | tracker | 9,120,035 | 78 | 36 | 15 |
| Boostcamp | programs | 725,516 | 77 | 31 | 2 |
| Strong | tracker | 4,376,401 | 74 | 30 | 10 |

- For the 80 largest sources the order is Fitonomy (53), 30 Day Fitness Challenge (50), then MyFitnessCoach, Fitbod and MuscleFit (44 each). On the six-app rail shown on the listing itself, Stronglifts appears on 40 listings and FitHero on 31. — `gp_similar_indegree.csv`
- Size does not drive listing: across the 935 apps the rank correlation between list count and installs is 0.06. Of 66 apps in 30 or more lists, 29 have under 1M installs. 91 set apps are in no list, among them FitNotes, GymUp, BG.Studio's tracker and eight AI planners; JEFIT is in 12. — `gp_similar_indegree.csv`, `gp_listing_teardown.csv`
- Positions 1–10: trackers list trackers in 26% of slots, home workout in 15%, programs in 11% and AI planners in 4%. AI planners list home workout in 28%, trackers in 17% and other AI planners in 1%. Home workout lists home workout in 49%, with 22% from the same developer. — `gp_similar_segment_matrix.csv`

Communities from the Louvain method on links weighted 1/√position (modularity 0.40; labels are mine) — `gp_similar_communities.csv`, `gp_similar_community_by_segment.csv`

| Community | Apps | Set apps | Set-app mix | Most-listed members |
|---|---|---|---|---|
| Gym / strength core | 155 | 68 | 26 trackers, 21 programs, 8 AI planners, 5 B2B, 4 home, 3 chains | Fitonomy, MyFitnessCoach, Fitbod, StrengthLog, Hevy |
| Men's muscle and home workout | 66 | 27 | 15 home, 4 AI planners, 3 trackers, 3 niche, 2 programs | Muscle Booster, Leap's Gym Workout Tracker, Lyfta, BodBot |
| Women's weight-loss home workout | 161 | 24 | 19 home, 5 programs | 30 Day Fitness Challenge, Plank Challenge, Female Fitness, Sworkit |
| Diet, weight loss and mixed | 149 | 13 | 4 programs, 3 trackers, 3 AI planners, 2 chains | FitMe, Symmetry, Calorii, Carbon |
| Timers and utilities | 130 | 9 | 6 niche, 2 chains, 1 tracker | parkrun, Interval Timer & Tabata Timer |
| Booking, aggregators, gym software | 65 | 9 | 4 chains, 3 B2B, 2 programs | ClassPass, Playbook, Mindbody |
| Wellness classes | 98 | 7 | 4 programs, 2 trackers, 1 B2B | Asana Rebel, Orangetheory |
| US gym chains and local services | 120 | 4 | Planet Fitness, Crunch, LA Fitness, 24GO | bank, grocery and pharmacy apps |

- The core does not split by segment: a second pass inside it finds five groups with modularity 0.16. One of them holds Hevy, Strong, JEFIT, FitNotes, Alpha Progression, Gym WP, GymUp and RepCount together with Fitbod, Boostcamp, Caliber, MyFitCoach and Gymverse. — `gp_similar_nodes.csv`
- Women: 11 of the 15 set apps that name women in the title or short description sit in the women's block, Sweat and MadFit among them; Courtney Black Fitness joins it, while Move With Us and Alive sit elsewhere. — `gp_listing_teardown.csv`
- US chains: none of the 50 apps listed for Crunch or the 27 for LA Fitness is a Health & Fitness app; Planet Fitness 28%, 24GO 10%. The block's 120 apps are mainly shopping (33), finance (25) and food and drink (23). — [Crunch](https://play.google.com/store/apps/details?id=com.ideawork.icrunch&hl=en&gl=us), [Planet Fitness](https://play.google.com/store/apps/details?id=com.planetfitness&hl=en&gl=us), `gp_similar_nodes.csv`
- Outside the universe: of the 87 apps in ten or more lists, 85 are Health & Fitness apps and 39 exceed 1M installs. Examples: Fitonomy, MyFitnessCoach, MuscleFit (released April 2025), GOWOD, HARNA, Leap's Plank Challenge (21M installs), Nexoft's Leg Workouts (14.5M). — [Fitonomy](https://play.google.com/store/apps/details?id=com.fitonomy.health.fitness&hl=en&gl=us), `gp_similar_hubs_outside_universe.csv`

### Inferences
- A new tracker's neighbours on Play will be the core hubs, not only the install leaders: 26 of the 35 trackers with a cluster sit in that core.
- Apps with a few thousand installs reach 50–80 lists, so list presence looks reachable early. What drives it is not visible in listing data.
- The first-wave universe (charts and keyword search) misses apps that Google treats as close substitutes. The hub file is a candidate list for a second pass.

### Gaps
- One storefront, one day, signed out, first page of each cluster (125 lists have further pages). One of 15 lists changed completely within six minutes.
- Communities depend on the weighting: weighted and unweighted partitions agree with an adjusted Rand index of 0.78.

## Developer portfolios and countries

### Takeaway
Installs concentrate in multi-app publishers, several of which are not fitness companies. The leading gym trackers come from developers with one or two apps.

### Cited Findings
"Combined installs" sums the store's install counter over every app on the developer page, any genre — [Play developer pages](https://play.google.com/store/apps/developer?id=Leap+Fitness+Group&hl=en&gl=us) (change `id`), `gp_developer_portfolios.csv`

| Developer | Country | Apps listed | Combined installs | Largest app (share) | Health & Fitness share of apps |
|---|---|---|---|---|---|
| Leap Fitness Group | Hong Kong | 46 | 2.18B | Home Workout - No Equipment (14%) | 85% |
| Simple Design Ltd. | Hong Kong | 38 | 1.63B | Video Downloader (21%) | 39% |
| TarrySoft | United States | 100+ | 869M | Pixel 4D Live Wallpapers (9%) | 6% |
| Cards | Israel | 100+ | 593M | PicsApp Photo Editor (15%) | 7% |
| GeniusTools Labs | Israel | 100+ | 349M | LED Scroller (7%) | 6% |
| Codeway Technologies | UAE | 31 | 299M | Learna (19%) | 26% |
| Nike, Inc. | United States | 4 | 212M | Nike (53%) | 50% |
| WELLTECH APPS | Cyprus | 10 | 141M | Muscle Booster (37%) | 90% |
| BG.Studio | Vietnam | 26 | 124M | Emoji Font Keyboard (20%) | 4% |
| EZ Health | Hong Kong | 13 | 98M | Weight Loss for Women (53%) | 100% |

- Size: 64 developers list one app, 70 list 2–9 and 20 list ten or more. Five hit the 100-app cap: TarrySoft, Cards, GeniusTools Labs and the white-label gym vendors W12 EVO and GymMaster. — same pages, `gp_developer_portfolios.csv`
- Leap Fitness: its 13 set apps hold 1.28B installs, 55% of the set's 2.32B. Its page adds two video downloaders (161M and 144M), a step counter (120M) and fasting, period and sleep apps; 43 of 46 apps carry ads. — same pages, `gp_developer_portfolio_apps.csv`
- Gym specialists: JEFIT, Fitbod, Strong, Lyfta, Stronglifts, Symmetry, Alpha Progression and Planfit list one app; Hevy, Liftoff, Gravl, Boostcamp, BodBot and FitNotes two. — `gp_developer_portfolios.csv`
- Publisher types (my rule): fitness portfolio publishers hold 30 apps and 68% of set installs, generalists 11 apps and 10%, 2–9-app specialists 49 and 7%, single-app specialists 47 and 5%, gym operators 15 and 5%, brand or creator 11 and 4%, B2B 10 and 1%. — `gp_listing_teardown.csv`
- Countries (address country, first-wave derivation): Hong Kong has 20 apps from 6 developers and 65.5% of set installs; the United States 41 apps and 8.3%; Cyprus 6 and 6.3%; Brazil 17 and 2.9%; Germany 11 and 2.5%; the United Kingdom 11 and 1.1%. US developers publish 8 of 42 trackers and 6 of 15 AI planners; Brazilian developers 6 of 10 B2B apps. — `gp_developer_countries.csv`, `gp_developer_countries_by_segment.csv`

### Inferences
- The tracker field is contested by focused single-product teams. Scale players arrive from home workout (Leap's Gym Workout Tracker, 14.1M installs since December 2021) and from generalist utility publishers (BG.Studio's tracker, 11.2M).
- Portfolio publishers cross-promote through the store itself: 22% of the first ten similar slots of home-workout apps go to the same developer.

### Gaps
- The store list stops at 100 apps, so five portfolios are lower bounds. Developers running several accounts are not linked. Installs are lifetime counters, not active users.

## Update recency and age

### Takeaway
Almost every app is maintained: 97% were updated within a year and 68% within 30 days. Trackers ship most often and, with AI planners, are the youngest set.

### Cited Findings
[Play listings](https://play.google.com/store/apps/details?id=com.lyfta&hl=en&gl=us) (change `id`), `gp_recency_by_segment.csv`

| Listing date signal | Tracker | AI planner | Programs | Home workout | Gym chain | B2B | Niche | All |
|---|---|---|---|---|---|---|---|---|
| Median days since update | 4 | 11 | 17 | 26 | 7 | 7 | 28 | 15 |
| Updated ≤ 30 days (%) | 71 | 73 | 68 | 55 | 80 | 90 | 50 | 68 |
| Updated ≤ 90 days (%) | 86 | 93 | 83 | 82 | 93 | 90 | 80 | 86 |
| Updated ≤ 365 days (%) | 95 | 100 | 95 | 98 | 100 | 100 | 90 | 97 |
| Median age (years) | 4.8 | 3.9 | 7.8 | 7.8 | 9.6 | 8.0 | 10.5 | 7.7 |
| Released 2023–24 (%) | 17 | 47 | 10 | 10 | 0 | 10 | 0 | 14 |
| Released 2025–26 (%) | 24 | 13 | 5 | 0 | 7 | 0 | 0 | 9 |

- 59 apps (34%) were updated in the last 7 days. Leading trackers: Hevy and Lyfta 2 days, Symmetry 3, Liftoff 4, JEFIT 6, Strong 7, Alpha Progression 29, Stronglifts 56, FitNotes 413. — same listings, `gp_listing_teardown.csv`
- Six apps exceed 365 days: Fitness Trainer FitProSport (737), Tabata Timer (624), Abs Workout (479), Personal Training Coach (426), FitNotes (413) and FitNotes Supporter (409). — same listings, `gp_listing_teardown.csv`
- By publisher type the median is 7 days for gym operators and B2B vendors, 10 for single-app specialists, 18 for fitness portfolio publishers and 44 for generalists. — `gp_summary_by_publisher_type.csv`
- Cohorts: 15 of the 173 apps were released in 2025–26, ten of them trackers. The largest are Basic-Fit (6.6M installs), Symmetry (3.0M), Arise (2.3M) and Befit (1.9M). Median installs fall from 4.9M for the 2019 cohort to 148,000 for 2024. — `gp_release_cohorts.csv`
- Release notes: 45 apps (26%) show none, including 60% of home-workout apps; 24% carry only fixes-and-performance boilerplate; 43% name a specific change (trackers 62%, AI planners 60%). Tracker notes use new-feature wording in 43%, mention logging, stats or history in 33%, social features in 26%, design in 19%, wearables in 10% and Health Connect or Strava in 10%. AI appears in 27% of AI-planner notes and 2% of tracker notes. — `gp_recent_changes_themes.csv`

### Inferences
- A weekly or fortnightly release rhythm is the visible norm among the trackers a new app would be compared with.
- Release notes are a cheap differentiator: the high-volume home-workout publishers leave them empty.

### Gaps
- Play shows only the latest update date and note, so cadence over time is not observable here. Two apps show no release date. Theme tags are keyword rules.

## Rating histograms: polarisation and ratings per install

### Takeaway
Trackers and home-workout apps draw few 1-star ratings. Program apps and gym-chain apps are the polarised segments. Trackers earn the most ratings per install.

### Cited Findings
US-storefront histograms for the 159 apps that show one — [Play listings](https://play.google.com/store/apps/details?id=com.stronglifts.app&hl=en&gl=us) (change `id`), `gp_ratings_by_segment.csv`

| Rating signal | Tracker | AI planner | Programs | Home workout | Gym chain | B2B | Niche | All |
|---|---|---|---|---|---|---|---|---|
| Median score | 4.71 | 4.54 | 4.50 | 4.77 | 4.36 | 4.66 | 4.71 | 4.65 |
| Median 1-star share (%) | 2.9 | 5.7 | 8.0 | 2.3 | 9.1 | 3.8 | 4.1 | 4.0 |
| 75th percentile 1-star share (%) | 5.7 | 7.9 | 12.5 | 5.1 | 18.8 | 6.4 | 12.4 | 8.9 |
| Apps with ≥ 10% 1-star (%) | 6 | 15 | 41 | 5 | 47 | 10 | 40 | 21 |
| Median 5-star share (%) | 84.2 | 78.6 | 78.6 | 89.4 | 76.2 | 86.0 | 84.4 | 81.8 |
| Median ratings per 100 installs | 1.45 | 1.39 | 0.88 | 1.06 | 0.76 | 1.05 | 1.26 | 1.08 |

- Highest 1-star shares: Bodybuilding.com 89% (score 1.21 on 8,425 ratings), Gymproluxe 41%, AF App 38%, LA Fitness 38%, MadFit 36%, Gymondo 32%. Nine apps exceed 20%: five program apps and four chains. — [Bodybuilding.com](https://play.google.com/store/apps/details?id=com.bodybuilding.rise&hl=en&gl=us), `gp_listing_teardown.csv`
- Trackers: Stronglifts 18.5%, Strong 9.6%, Gym WP 7.2%, JEFIT 6.4%, Lyfta 3.9%, Liftoff 1.7%, Hevy 0.5%, Symmetry 0.2%. — same listings, `gp_listing_teardown.csv`
- Ratings per 100 installs: Gymtone 16.7, Symmetry 13.3, Arise 12.5, Liftoff 4.8, Stronglifts 4.3, Hevy 3.3. At the low end: Giant Stopwatch 0.08, AF App 0.18, Sweat 0.39. — same listings, `gp_listing_teardown.csv`
- Written reviews per 100 ratings: programs 4.1, AI planners 3.1, trackers 2.5, home workout 1.6, chains 0.3. — `gp_ratings_by_segment.csv`

### Inferences
- A 1-star share above about 6% would put a tracker in the worst quartile of its segment.
- Very high ratings-per-install ratios (Gymtone, Symmetry, Arise) suggest heavy in-app rating prompts. That is a reading of the ratio, not a listing fact.

### Gaps
- 14 apps show no US histogram. Play gives no rating history, so trends cannot be read.

## Listing text and assets

### Takeaway
Gym apps fill the 30-character title with a brand plus two or three keywords and the 80-character short description with a benefit or keyword line. Eight phone screenshots are standard, and video is rare among trackers.

### Cited Findings
Limits: title 30 characters, short description 80, description 4,000, up to 8 screenshots per device type — [Play Console Help: listing](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en), [preview assets](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en). Listing data — [Play listings](https://play.google.com/store/apps/details?id=com.hevy&hl=en&gl=us) (change `id`), `gp_listing_text_by_segment.csv`

| Listing feature | Tracker | AI planner | Programs | Home workout | Gym chain | B2B | Niche | All |
|---|---|---|---|---|---|---|---|---|
| Median title length (chars) | 28 | 28 | 28 | 28 | 17 | 8 | 27 | 28 |
| Title ≥ 28 chars (%) | 62 | 60 | 54 | 50 | 33 | 10 | 40 | 50 |
| Generic-keyword title, no brand word (%) | 12 | 13 | 12 | 75 | 0 | 0 | 50 | 27 |
| Median short description (chars) | 75 | 77 | 72 | 75 | 63 | 62 | 67 | 74 |
| Median description (words) | 450 | 523 | 435 | 467 | 371 | 211 | 236 | 429 |
| 8 phone-shaped screenshots (%) | 62 | 80 | 63 | 72 | 33 | 40 | 60 | 62 |
| Has square (watch) screenshots (%) | 33 | 33 | 10 | 2 | 7 | 0 | 0 | 14 |
| Has promo video (%) | 5 | 20 | 24 | 5 | 13 | 20 | 40 | 14 |

- Titles: 38 apps use exactly 30 characters. Tracker titles contain "workout" (76%), "tracker" (62%), "gym" (57%) and "log" (38%); AI-planner titles "AI" (60%) and "planner" (40%); home-workout titles "workout" (75%) and "home" (38%). Most frequent pairs: "workout tracker" (20 titles), "gym workout" (19), "home workout" (11), "workout planner" (10), "gym log" (9). — same listings, `gp_title_vocabulary.csv`
- Short descriptions (my rule-based classes): descriptor statement 74 apps, imperative benefit 45 ("Plan & track gym workouts…"), keyword stack 31 ("Gym Log & Workout Tracker | Fitness Journal…"), superlative claim 10, brand statement 6, companion promise 5, question hook 2. Trackers lead with imperatives (16 of 42) and mention tracking in 83%. Home workout mentions "home" in 70%, weight loss in 55% and a time promise in 20%. AI planners mention AI in 67%. Two apps say "free" (FitNotes, Keep Trainer). — `gp_summary_formulas.csv`, `gp_summary_features_by_segment.csv`
- Assets: 14 trackers and 5 AI planners add square watch screenshots. 25 apps have a promo video, among them Lyfta, Planfit, BodBot and Boostcamp. — same listings, `gp_listing_teardown.csv`

### Inferences
- "Brand - Gym Log Workout Tracker" is the dominant tracker title formula, followed by Hevy, Strong, Lyfta, JEFIT and Symmetry.
- Watch screenshots signal Wear OS support on a third of trackers. A video would stand out, since only two of 42 trackers have one.

### Gaps
- Screenshot content, captions and store-listing experiments were not read. Device sets are merged on the listing, so phone and tablet sets cannot always be separated. Formula classes are approximate.
