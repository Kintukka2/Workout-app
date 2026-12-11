# 05 — Companies, funding and M&A behind gym / strength-training apps

As of 11 December 2026. Every figure carries a label: **[CS]** company-stated, **[3P: source]** third-party estimate, **[REP]** press-reported, **[INF]** my inference, **[BK]** background knowledge not re-verified.

Detail tables (paths contain spaces, quote them):
- `"/home/user/Workout-app/research_data/Gym workout apps store research/companies/company_table.csv"` — 78 rows: every reference app plus added owners, with sources and as-of dates.
- `"/home/user/Workout-app/research_data/Gym workout apps store research/companies/deal_timeline.csv"` — 70 dated events, 2023 to December 2026.

Limit: the shared web-search budget ran out part-way through. Later facts come from directly fetched pages, so small indie apps and some H2-2026 news are thinly covered (see Gaps).

## Key findings

1. **Strength logging is a bootstrapped, tiny-team business.** Hevy (founders own 50/50, about 10 staff, $0 raised), JEFIT (17–22 staff, never raised), StrongLifts (one founder), Lyfta (two brothers), StrengthLog (seven people) and Liftosaur (one developer) show no institutional money. Strong's owner is an opaque "PTE. Ltd." entity with no investors found.
2. **Ladder is the only venture-scale gym app in the set**: $6.5M seed, $12M Series A, $15M Series B plus $90M General Catalyst go-to-market financing; more than 300,000 paid members [CS, Oct 2025]; still no Android app.
3. **Platforms are buying workout software.** WHOOP bought Motra (the renamed Train Fitness) and ships automatic set and rep detection in February 2027; Motra leaves the App Store on 31 March 2027. Garmin bought TrainingPeaks and TrainHeroic (July 2026). Strava bought Runna and The Breakaway (2025).
4. **Capital goes to wearables and B2B platforms, not apps**: WHOOP $575M at $10.1B, Oura $900M at $11B, Playlist–EGYM $7.5B merger with $785M of new money, Strava $3.2B tender. Fitness and wellness startups raised over $3.6B in H1 2026 [3P: Crunchbase], after 2025, the weakest year in at least six.
5. **Exits are uncertain.** Bending Spoons listed (1 July 2026); Oura postponed its IPO (29 September 2026); Strava filed confidentially in early 2026 and is still private; MyFitnessPal reportedly explored a sale (April 2026).
6. **AI-only coaching has not yet worked as a company.** Future scrapped its AI product (June 2026) and sells human coaching at $129–$399 a month; Flex AI ran out of money (March 2026); Y Combinator lists FitnessAI as "Acquired", team size 1; Fitbod has raised only about $4.7M–$5.3M [3P].
7. **Big tech is reshuffling.** The Fitbit app became Google Health (19 May 2026) and absorbs Google Fit; Apple cut Fitness+ staff (September 2026) [REP]; Meta spun out Supernatural (June 2026); Spotify opened a Fitness hub with 1,400+ Peloton classes (April 2026).
8. **Peloton shrank, then stabilised**: 6% and 11% layoffs (August 2025, January 2026), then a forecast beat and a $700M bond (November 2026), while moving into strength, Pilates and commercial gyms.
9. **Mass-market publishers are large, private, and based in Cyprus/Ukraine, Hong Kong or Israel**: Welltech (500+ staff, "27M subscriptions"), BetterMe (800–990 staff), AMO/MadMuscles (200–800), Leap (46 Android apps, about 1.39B installs), Fitness22 (35 staff, over 100M downloads).
10. **Billing is the main legal exposure**: FTC v. LA Fitness (August 2025), New York–Equinox $600,000 (May 2025), a new FTC subscription rulemaking (March 2026), and Apple's brief removal of Cal AI (April 2026) for paywall tactics.
11. **Complaint profiles differ sharply.** The one-star share on Trustpilot is 9% for BetterMe, 27% for MadMuscles and 32% for Zing Coach; the themes are unexpected renewals and refunds.
12. **Apps mostly die from a parent's change of strategy** (Endomondo, adidas Training, FATMAP, 8fit, Mirror, Supernatural under Meta, Google Fit) or from acquisition-cost economics (Flex AI).
13. **Dependency risk rose.** Strava now charges developers $11.99 a month and is retiring API endpoints (June 2026).

## 1. Who owns and funds each app?

### Takeaway
There are three tiers: bootstrapped indie trackers; lightly funded AI planners and coaching apps; and programs or platforms owned by private equity, public companies or big tech. All rows are in `company_table.csv`.

### Cited Findings
Strength trackers:
- Hevy: founded 2019 by Guillem Ros and Desmond McNamee, incorporated in Spain, bootstrapped, each owns 50%; 9 staff, about 1.5M users, 2023 revenue expected to reach $2M [CS, 17 Mar 2023] — [Ottawa Business Journal](https://obj.ca/fitness-app-entrepreneur-pumped-by-hevys-progress-to-2m-in-annual-revenue/)
- Hevy later: $160K MRR [CS founder-reported, 2024] — [Starter Story](https://www.starterstory.com/hevy-breakdown); about $800K MRR and about 400K downloads a month [3P: Systemaic from Sensor Tower data, 31 Jul 2026, unverified] — [Systemaic](https://www.systemaic.com/teardowns/hevy); "sustainably profitable" [CS, 28 Jun 2023] — [RevenueCat](https://revenuecat.com/blog/growth/guillem-ros-hevy-podcast)
- Strong: the footer names "Strong Fitness PTE. Ltd."; the site shows both "5M+" and "3M+" users [CS, 11 Dec 2026]; founder, staff and funding not found — [Strong](https://www.strong.app/)
- JEFIT: founder and CEO Ying Lin [3P: Crunchbase]; bootstrapped [3P: Wellfound]; 17–22 staff [3P: Prospeo, BounceWatch] — [Crunchbase](https://crunchbase.com/organization/jefit); [Wellfound](https://wellfound.com/company/jefit); [BounceWatch](https://bouncewatch.com/company/jefit-inc)
- Lyfta: Kristiansand, Norway, 2021; brothers Kolbjørn (CEO) and Kjell Roar Lindberg (CTO); "8M+ users who have tracked 600M+ lifts" [CS, Dec 2026] — [Lyfta about](https://www.lyfta.app/about); [Lyfta](https://www.lyfta.app/)
- StrengthLog: Sweden, "seven people" [CS] — [StrengthLog](https://www.strengthlog.com/about/). StrongLifts: Mehdi Hadim, Belgium, since 2007, funded from savings [CS] — [StrongLifts](https://stronglifts.com/about/). Liftosaur: one developer — [Liftosaur](https://www.liftosaur.com/about)
- RepCount "2M+ lifters" [CS] — [RepCount](https://www.repcountapp.com/); Setgraph "67,000+ Lifters" [CS] — [Setgraph](https://setgraph.app/); owners not stated.
- Gymverse is Fitness22's gym planner (App Store seller FITNESS22 LTD) — [App Store](https://apps.apple.com/us/app/id1048454034). Train Fitness is now Motra: its domain redirects to motra.com, which states "Motra acquired by WHOOP" — [Motra](https://www.motra.com/)

AI and adaptive planners:
- Fitbod: $4.66M [3P: CB Insights] or $5.3M [3P: Wellfound]; latest round 2020; no acquisition found — [CB Insights](https://www.cbinsights.com/company/fitbod); [Wellfound](https://wellfound.com/company/fitbod/funding)
- Zing Coach: CEO Tanya Parfenyuk; backed by Palta; $10M Series A in equity and debt (June 2024; Zubr Capital, Triple Point Capital); 1M+ downloads [CS, Jun 2024] — [Cyprus Mail](https://cyprus-mail.com/2024/06/26/cyprus-based-investor-zubr-capital-finances-ai-fitness-app-zing-coach)
- Planfit Inc. (Korea): founded 2021 by Hyeonwoo Baek; KRW 300M seed; cumulative revenue KRW 2.7B (about $1.9M) to November 2024 [CS] — [KED Global](https://www.kedglobal.com/newsView/ked202501070008); "4M+ people" [CS, Dec 2026] — [Planfit](https://planfit.ai/en/about)
- Freeletics (Munich): $45M (2018) and $25M (2020); 127 staff [3P: Tracxn, Dec 2022] — [Wikipedia](https://en.wikipedia.org/wiki/Freeletics); [Tracxn](https://tracxn.com/d/legal-entities/germany/freeletics-gmbh/__rvJRFxN2551L-1vPUloyuWtNHAPlrTVKNyTdqTdpUIk)
- MacroFactor Workouts launched January 2026, free for a year to nutrition-app subscribers [CS] — [MacroFactor](https://macrofactor.com/mm-jan-2026/)
- Small entities: Alpha Progression GmbH, Eschborn — [site](https://alphaprogression.com/en/about); Dr. Muscle, Quebec — [site](https://dr-muscle.com/about/); Juggernaut Apps LLC, "250,000+ athletes" [CS] — [site](https://www.juggernautai.app/); Evolve, "21,500+" users [CS] — [site](http://www.evolvetrainingapp.com/); Gravl, $310K raised [3P: PitchBook] — [PitchBook](https://pitchbook.com/profiles/company/590590-72); FitnessAI, "Acquired", team size 1 — [Y Combinator](https://www.ycombinator.com/companies/fitnessai)

Programs, coaching, hardware:
- Ladder (Austin; CEO Greg Stewart): Series B and General Catalyst financing — [BusinessWire](https://www.businesswire.com/news/home/20241120017577/en/Ladder-Secures-100-Million-New-Funding-Scale); "more than 300,000 paid members" at $29.99 a month or $179.99 a year [CS, 27 Oct 2025] — [TechCrunch](https://techcrunch.com/2025/10/27/workout-app-ladder-launches-nutrition-tracking-experience/); "There is no Android app" [11 Dec 2026] — [Ladder](https://www.joinladder.com/)
- Future: over $100M raised, last valued at $275M [3P: PitchBook, Jan 2025] — [TechCrunch](https://techcrunch.com/2025/01/23/tom-bradys-autograph-merges-with-digital-fitness-company-future/). Trainwell: about $16.5M [REP] — [TechCrunch](https://techcrunch.com/2023/10/04/copilot-app-pairs-users-with-one-on-one-remote-fitness-coaches-raises-6-3m). Caliber: $2.2M seed (2020) — [TechCrunch](https://techcrunch.com/2020/10/13/caliber-with-2-2-million-in-seed-funding-launches-a-fitness-coaching-platform)
- Centr: owned by HighPost Capital since 2022; 200,000+ subscribers then [REP] — [Athletech](https://athletechnews.com/highpost-capital-investments-centr-inspire-fitness/)
- Sweat: founders bought it back in November 2023; subscription revenue fell 14% to $61.35M (as printed; likely Australian dollars [INF]) in the year to May 2023 [REP, from filings] — [Forbes Australia](https://www.forbes.com.au/covers/entrepreneurs/im-the-boss-now-kayla-itsines-on-being-back-at-sweats-helm/)
- Tonal: "more than 175,000 members" [CS, Feb 2026]; third CEO since April 2023 — [Athletech](https://athletechnews.com/tonal-l-catterton-todd-bartee-new-ceo/)
- Playbook: 2,500+ earning creators, 300k+ subscribers, $233M+ paid out since 2016, creators keep 80% [CS, Dec 2026] — [Playbook](https://www.playbookapp.io/)

### Inferences
- Ladder's gross annual recurring revenue is roughly $54M–$108M [INF: 300,000 members at $179.99 to $359.88 a year]. It is the revenue benchmark for a strength-program app.
- A tracker can reach millions of users with about ten people. The barrier is product and distribution, not capital.
- Strong's "PTE. Ltd." suffix suggests Singapore registration [INF].

### Gaps
- Not found: owner, founder or staff for HeavySet, FitHero, Liftin', Liftoff, Burn.fit, GymBook, SensAI, Alive, CGX, Stronger by the Day, 28 by Sam Wood, EvolveYou; Fitbod's founders and headcount; Strong's founder.
- No private company here publishes audited revenue or a profit figure.

## 2. Which deals happened from 2023 to December 2026?

### Takeaway
2023–24 was repair: down rounds, buy-backs, divestitures. 2025–26 is consolidation by platforms and private equity, with very large rounds for wearables. Full list in `deal_timeline.csv`.

### Cited Findings
- Playlist (Mindbody, ClassPass, Booker) completed its merger with EGYM on 31 March 2026: combined value $7.5B, $785M new investment led by Affinity Partners — [TechCrunch](https://techcrunch.com/2026/03/31/the-company-behind-classpass-and-mindbody-just-got-a-lot-bigger-with-a-7-5b-merger/)
- WHOOP: $575M Series G at $10.1B (31 March 2026); 2.5M+ members, $1.1B bookings run-rate, cash-flow positive [CS] — [WHOOP](https://www.whoop.com/ae/en/press-center/whoop-announces-series-g-funding/); [Fitt Insider](https://insider.fitt.co/whoop-raises-575m-hits-10b-valuation/)
- Oura: $900M at $11B (October 2025); IPO postponed 29 September 2026 [3P] — [Wikipedia](https://en.wikipedia.org/wiki/Oura_Health)
- Strava: Runna and The Breakaway (April–May 2025; terms undisclosed; Runna stays standalone) — [TechCrunch](https://techcrunch.com/2025/05/22/strava-is-buying-up-athletic-training-apps-first-runna-and-now-the-breakaway/); $3.2B employee tender on 2 December 2026, up from $2.2B in May 2025 [CS] — [endurance.biz](https://endurance.biz/2026/industry-news/strava-reaches-250m-users-and-us3-2-billion-valuation/); confidential IPO filing in early 2026 [REP] — [TechCrunch](https://techcrunch.com/2026/06/01/strava-declares-war-on-scrapers-ahead-of-ipo/)
- Garmin acquired TrainingPeaks and TrainHeroic on 22 July 2026; terms undisclosed; 120 staff — [Bicycle Retailer](https://bicycleretailer.com/industry-news/2026/07/22/garmin-acquires-trainingpeaks-trainheroic-platforms)
- MyFitnessPal closed Cal AI in December 2025; price undisclosed; Cal AI had 15M+ downloads, over $30M annual revenue, seven employees [CS founders] — [TechCrunch](https://techcrunch.com/2026/03/02/myfitnesspal-has-acquired-cal-ai-the-viral-calorie-app-built-by-teens/). Reuters reported a sale exploration on 9 April 2026 — [Reuters](https://www.reuters.com/legal/transactional/fitness-health-app-myfitnesspal-explores-sale-sources-say-2026-04-09/)
- WHOOP–Motra was disclosed on 1 December 2026: detection ships in February and Motra's app is removed on 31 March (2027, year inferred from the article date) — [TechCrunch](https://techcrunch.com/2026/12/01/whoops-fitness-bands-can-now-detect-strength-exercises-automatically/)
- Ladder: $6.5M seed (November 2021) — [BusinessWire](https://www.businesswire.com/news/home/20211110005388/en); $12M (December 2023) — [BusinessWire](https://www.businesswire.com/news/home/20231206299897/en). EGYM: $225M (July 2023) — [TechCrunch](https://techcrunch.com/2023/07/05/egym-the-munich-based-smart-fitness-startup-raises-225m-from-jared-kushners-affinity-partners/). Tonal: $130M (April 2023) — [Retail Dive](https://www.retaildive.com/news/tonal-founder-ceo-aly-orady-steps-down-raises-130-million/647338)
- Buy-backs and divestitures: Sweat from iFIT (November 2023) — [Athletech](https://athletechnews.com/sweat-founders-buy-app-back-from-ifit/); MapMyFitness from Under Armour to Outside (September 2024) — [Axios](https://www.axios.com/2024/09/03/outside-acquires-mapmyfitness-apps-under-armour); Supernatural from Meta (June 2026) — [The Next Web](https://thenextweb.com/news/meta-spent-400-million-and-fought-the-us-government-to-buy-a-vr-fitness-app-then-let-its-creators-take-it-back)
- Peloton bought Breathwrk (2025) and Skōp (June 2026) [3P] — [Wikipedia](https://en.wikipedia.org/wiki/Peloton_Interactive). Bending Spoons bought Komoot (2025) and listed on Nasdaq on 1 July 2026 — [TechCrunch](https://techcrunch.com/2026/07/05/what-is-bending-spoons-everything-to-know-about-aols-acquirer/)
- H1 2026 funding exceeded $3.6B; Tonal and Hydrow "have not landed new investment in more than three years" [3P: Crunchbase, 13 Aug 2026] — [Athletech](https://athletechnews.com/fitness-wellness-startups-have-raised-3-6-billion-crunchbase/)

### Inferences
- Buyers pay for data-generating devices and for specialised planning or detection software. Nobody has bought a general-purpose gym logger.
- Automatic strength detection is moving into wearables, which weakens manual logging as a paid feature.

### Gaps
- Prices are undisclosed for Runna, Cal AI, Motra and TrainingPeaks; the WHOOP–Motra closing date was not found.
- Not verified: iFIT's current ownership, EGYM's earlier deals (Gymlib, Hussle), and the 2025 Strava–Garmin patent dispute [BK].
- No deal found for Hevy, Strong, Fitbod or Centr.

## 3. Which companies run many fitness apps, and how?

### Takeaway
Portfolio publishers are private, disclose no funding, employ hundreds, and sell through legal entities that differ from the brand names.

### Cited Findings
- Welltech (WELLTECH APPS LIMITED; Limassol, with Kyiv, Warsaw, Barcelona): Muscle Booster, Yoga-Go, WalkFit; "500+ wellmakers", "27M subscriptions" [CS] — [Welltech](https://welltech.com/); cut about 80 specialists on 7 March 2025 [REP] — [DOU](https://jobs.dou.ua/companies/welltech/)
- BetterMe (Paphos and Kyiv; founded 2017 by Victoria Repa): 800 staff [3P: WomenTech] — [Wikipedia](https://en.wikipedia.org/wiki/BetterMe); about 989 [3P: Revelio Labs, Mar 2026] — [Revelio Labs](https://www.reveliolabs.com/companies/betterme/employees)
- AMO (MadMuscles, Harna, Unimeal; Kyiv and Larnaca): 200–800 specialists [3P]; described as part of the Genesis holding; cut 30+ specialists in June 2023 [REP] — [DOU](https://jobs.dou.ua/companies/amo/)
- Leap Fitness Group (Hong Kong): 46 Android apps, about 1.39B installs; ten apps above 100M installs, two of them video downloaders [3P, Dec 2026] — [AndroidRank](https://androidrank.appspot.com/developer?id=Leap+Fitness+Group)
- Fitness22 LTD (Petah Tikva; 2011; formerly Clear Sky Apps): 35 staff [3P] — [Startupim](https://startupim.com/company/fitness22); "more than 100 million downloads"; $199.99 lifetime tier for Gymverse (18 June 2026) [CS, paid release] — [press release](https://smb.dailyleader.com/article/Gymverse-Launches-dollar19999-Lifetime-Membership-as-an-Alternative-to-Subscriptions/6a33fe24ff78370002b7a722)
- Bending Spoons (Milan): 2025 revenue $1.31B, about 620 core staff, says it has never sold an acquired business; heavy post-deal layoffs at Evernote, WeTransfer and Vimeo [REP] — [TechCrunch](https://techcrunch.com/2026/07/05/what-is-bending-spoons-everything-to-know-about-aols-acquirer/)
- JustFit is "Made by Enerjoy", "26.8 million JustFit users" [CS] — [JustFit](https://justfit.app/). VGFIT LLC lists seven apps — [VGFIT](https://vgfit.com/). Fitify Workouts s.r.o.: "more than 20 million" [CS] — [Fitify](https://gofitify.com/)
- BetterMe and MadMuscles answer 99–100% of negative Trustpilot reviews, often with templated text — [BetterMe](https://www.trustpilot.com/review/betterme.world); [MadMuscles](https://www.trustpilot.com/review/madmuscles.com)

### Inferences
- These are app factories, not fitness specialists: Leap ships video downloaders and Fitness22 ships note and password apps. They compete on acquisition spend and paywall design.
- A Zing Coach reviewer could not find the subscription among Apple subscriptions, which points to web-billed plans outside the stores [INF] — [Trustpilot](https://www.trustpilot.com/review/zing.coach)

### Gaps
- Simple Design, ABISHKKING and Nexoft: not verified. The link between 30 Day Fitness and Bending Spoons: not verified. No revenue found for any publisher.

## 4. Which apps died or changed drastically (2019–2026), and why?

### Takeaway
Most shutdowns follow an owner's change of strategy. Standalone AI trainers fail on unit economics.

### Cited Findings
- Endomondo: Under Armour paid $85M (2015), 20M+ users, service stopped 31 December 2020 — [Wikipedia](https://en.wikipedia.org/wiki/Endomondo)
- Mirror: lululemon paid $500M (2020), booked a $442.7M impairment — [Wikipedia](https://en.wikipedia.org/wiki/Lululemon); discontinued in the September 2023 Peloton partnership — [Wikipedia](https://en.wikipedia.org/wiki/Peloton_Interactive)
- adidas Training ended 31 March 2024 [3P] — [Wikipedia](https://en.wikipedia.org/wiki/Adidas_Runtastic)
- FATMAP: bought January 2023, retired 1 October 2024; only route lines moved to Strava — [TechCrunch](https://techcrunch.com/2024/06/26/strava-to-shutter-3d-mapping-platform-fatmap-18-months-after-acquisition/)
- Fitocracy: 12.5M users claimed (2017); website offline by August 2024 — [Wikipedia](https://en.wikipedia.org/wiki/Fitocracy)
- Flex AI: nearly 1M users (2022), $2M raised; ended operations March 2026 after a failed sale; the founder said some markets "are almost impossible to win in, economically" — [BetaKit](https://betakit.com/personal-training-app-flex-ai-is-shutting-down/)
- 8fit: Withings (owner since 2022) ended it on 26 June 2026 [REP, secondary source] — [7 Minute Workout blog](https://7minuteworkoutapp.com/blog/8fit_7_minute_workout_alternative.html); 8fit.com now redirects to withings.com — [8fit](https://8fit.com/); [TechCrunch](https://techcrunch.com/2022/02/02/withings-buys-workout-app-8fit/)
- Supernatural: maintenance mode January 2026, spun out June 2026, annual price $100 to $180 — [The Next Web](https://thenextweb.com/news/meta-spent-400-million-and-fought-the-us-government-to-buy-a-vr-fitness-app-then-let-its-creators-take-it-back)
- Fitbit app renamed Google Health on 19 May 2026; Google Fit users to be migrated — [Google](https://blog.google/products-and-platforms/products/google-health/google-health-app/)
- Future's AI coach: cancelled 19 June 2026; human coaching costs $129 or $399 a month; the article cites Les Mills: 10% of consumers prefer AI workout guidance — [Athletech](https://athletechnews.com/future-pulls-the-plug-on-ai-personal-training-commits-to-human-coaches/)
- BODi ended its multi-level marketing model on 1 November 2024 with about 33% layoffs [3P] — [Wikipedia](https://en.wikipedia.org/wiki/The_Beachbody_Company)

### Inferences
- Shutdowns strand user history. Open export is a trust feature a newcomer can offer.
- Acquired apps are often sunset fast: FATMAP in 20 months, Motra within months of disclosure.
- Founder ownership protects a product: Sweat and Supernatural were both bought back.

### Gaps
- Not verified: Daily Burn (Wikipedia lists it as operational), Amazon Halo, Aaptiv, obé, Fiit, Tempo.

## 5. Which controversies and legal problems has the category had?

### Takeaway
Regulators and app stores act on billing and cancellation. Data leaks and IP fights recur.

### Cited Findings
- The FTC sued LA Fitness's parent under ROSCA (August 2025) over print-and-mail cancellation; the company called it "without merit". New York's attorney general took $600,000 from Equinox (May 2025). A court voided the click-to-cancel rule in July 2025 — [Athletech](https://athletechnews.com/la-fitness-parent-ftc-lawsuit-gym-cancellations/)
- The FTC reopened negative-option rulemaking on 11 March 2026, citing over 100,000 complaints in five years — [FTC](https://www.ftc.gov/news-events/news/press-releases/2026/03/ftc-seeks-public-comment-response-advance-notice-proposed-rulemaking-regarding-negative-option)
- Apple briefly removed Cal AI (April 2026): an embedded Stripe flow with no in-app purchase option (guideline 3.1.1), a weekly price shown more prominently than the real charge and a trial toggle obscuring renewal (3.1.2(c)), a second offer after a decline (5.6) — [TechCrunch](https://techcrunch.com/2026/04/21/apples-cal-ai-crackdown-signals-its-still-policing-the-app-store/)
- Trustpilot, 11 December 2026: BetterMe 4.5 from 119,214 reviews (9% one-star); MadMuscles 3.9 from 31,599 (27%); Zing Coach 3.5 from 381 (32%) — links in section 3.
- Noom agreed to pay $62M (2022) over auto-renewal billing — [Wikipedia](https://en.wikipedia.org/wiki/Noom)
- Data: JEFIT 9.1M accounts (2020) — [Have I Been Pwned](https://haveibeenpwned.com/breach/Jefit); MyFitnessPal 150M (2018) — [Wikipedia](https://en.wikipedia.org/wiki/MyFitnessPal); Strava location leaks, latest a French aircraft carrier (March 2026) — [TechCrunch](https://techcrunch.com/2026/03/20/a-french-navy-officer-accidentally-leaked-the-location-of-an-aircraft-carrier-by-logging-his-run-on-strava/)
- WHOOP: upgrade-fee backlash reversed 10 May 2025; dispute with the FDA over a blood-pressure feature — [Wikipedia](https://en.wikipedia.org/wiki/Whoop_(company)); trade-dress suit against Shenzhen Lexqi — [Athletech](https://athletechnews.com/whoop-sues-china-based-rival-over-alleged-copycat-design/)
- Peloton: 2.2M-bike recall (May 2023) — [Wikipedia](https://en.wikipedia.org/wiki/Peloton_Interactive); investor suit revived (August 2025) — [Athletech](https://athletechnews.com/peloton-must-face-investor-lawsuit-as-it-pivots-to-wellness/). Fitbit: $12.25M penalty (January 2025) — [Wikipedia](https://en.wikipedia.org/wiki/Fitbit)
- IP: Ladder accused Peloton's Strength+ of copying, without suing (December 2024) — [TechCrunch](https://techcrunch.com/2024/12/05/fitness-startup-ladder-comes-after-peloton-for-allegedly-copying-their-app/); a judge held the Tracy Anderson method cannot be copyrighted (June 2024) — [Athletech](https://athletechnews.com/tracy-anderson-fitness-method-cant-be-copyrighted-judge-says/)
- Strava: $11.99 monthly developer fee, endpoint retirements, ban on AI training — [TechCrunch](https://techcrunch.com/2026/06/01/strava-declares-war-on-scrapers-ahead-of-ipo/)
- Allegations only: a critique of RP co-founder Mike Israetel's dissertation (September 2025, blog-sourced) — [Dr. Muscle](https://dr-muscle.com/mike-israetel-phd-controversy/); a New York Times report on Apple's fitness chief, denied by Apple (August 2025) — [Wikipedia](https://en.wikipedia.org/wiki/Apple_Fitness%2B)

### Inferences
- Weekly-equivalent pricing, trial toggles and second offers are common in mass-market fitness paywalls and are now explicit App Store removal grounds.
- US enforcement continues under ROSCA even without the vacated rule.

### Gaps
- No regulator action found against Welltech, BetterMe, AMO or Zing Coach.
- Not retrieved: Better Business Bureau profiles, class-action dockets, ACCC and CMA actions, fake-review allegations.

## 6. Who is hiring or laying off; momentum or distress in 2025–26?

### Takeaway
Wearable platforms and a few lean apps are expanding. Connected hardware, AI-coach start-ups and big-tech fitness services are cutting.

### Cited Findings
- Momentum: WHOOP plans 600+ hires — [Fitt Insider](https://insider.fitt.co/whoop-raises-575m-hits-10b-valuation/); Oura has about 1,200 staff [3P] — [Wikipedia](https://en.wikipedia.org/wiki/Oura_Health); Strava seeks 30+ hires [3P] — [the5krunner](https://the5krunner.com/2026/01/09/strava-ipo-filing-3-billion-valuation-analysis/)
- Distress: Peloton cut 6% — [CFO Dive](https://www.cfodive.com/news/peloton-shrink-workforce-cost-cutting-effort/757131/) — then 11% — [Retail Dive](https://www.retaildive.com/news/peloton-layoffs-eleven-percent-workforce/811216); Apple laid off a "handful" of Fitness+ staff [REP: Bloomberg] — [MacRumors](https://macrumors.com/2026/09/20/apple-fitness-plus-layoffs-reported); Gymshark put almost a third of roles at risk (April 2025) [3P] — [Wikipedia](https://en.wikipedia.org/wiki/Gymshark)
- Recovery: Peloton forecast revenue above analyst estimates, then sold $700M of notes at 8.63% (November 2026); Moody's said earnings "significantly improved following extensive restructuring" — [Athletech](https://athletechnews.com/peloton-draws-6-8-billion-demand-for-debut-junk-bond-sale/)
- New entrants: Spotify Fitness, with 1,400+ Peloton classes for Premium users (April 2026) — [TechCrunch](https://techcrunch.com/2026/04/27/spotifys-next-frontier-fitness-content/); Apple exploring a screenless tracker, not before 2028 [REP: Bloomberg] — [TechCrunch](https://techcrunch.com/2026/09/22/apple-could-take-on-whoop-with-a-new-fitness-tracker-report-says/)

### Inferences
- The larger threat to a new gym app is platforms bundling coaching and automatic logging (Google, WHOOP, Garmin, Spotify), not other trackers.
- Lean teams with organic growth (Hevy, Lyfta) are the durable model in this category.

### Gaps
- No headcount trends (LinkedIn not accessible). No 2026 news found for Fitbod, Freeletics, Caliber, Centr, Sweat, FitOn or iFIT.
