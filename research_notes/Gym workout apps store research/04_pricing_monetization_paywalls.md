# 04 — Pricing, monetization and paywalls: gym / strength-training apps (as of 11 Dec 2026)

## Key findings

Labels: **[S]** store-reported (App Store / Google Play listing, fetched 11 Dec 2026) · **[C]** company-stated · **[T:name]** third-party · **[I]** own inference or calculation. Full matrix (71 apps, 195 app-country rows, source URL per row): `"/home/user/Workout-app/research_data/Gym workout apps store research/pricing/pricing_matrix.csv"`; raw lists in `appstore_iap_raw.csv` and `google_play_listing_us.csv` (same folder).

- Strength trackers cluster near US$5/month, $30/year, $100 lifetime: Strong $4.99 / $29.99 / $99.99 [S], Hevy $2.99 / $23.99 / $74.99 [C], Liftin' $2.99 / $24.99 / $99.99 [S], Liftosaur $4.99 / $39.99 / $99.99 [S] — [Strong](https://apps.apple.com/us/app/id464254577), [Hevy](https://www.hevyapp.com/), [Liftin'](https://apps.apple.com/us/app/id1445041669), [Liftosaur](https://apps.apple.com/us/app/id1661880849).
- AI/adaptive planners charge 2–7× more and sell no lifetime: Fitbod $15.99 / $95.99, Gravl $14.99 / $79.99, MacroFactor Workouts $11.99 / $71.99, RP Hypertrophy $34.99 / $299.99 [S] — [Fitbod](https://apps.apple.com/us/app/id1041517543), [Gravl](https://apps.apple.com/us/app/id6450921637), [MacroFactor](https://macrofactor.com/workouts/price/), [RP](https://rpstrength.com/pages/hypertrophy-app).
- Own benchmark over 52 apps (US): median $12.99/month and $70.99/year; annual plans sit a median 50% below 12× monthly; lifetime median $99.99 ≈ 3.0× annual; 8 of 15 trackers sell lifetime, 0 of 26 AI and program apps [I].
- Market benchmark: Health & Fitness median $9.99/month, $39.94/year, $4.99/week across 115,000 apps [T:RevenueCat] — [State of Subscription Apps 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/).
- All 65 US App Store listings checked are free to download; nobody in the set charges upfront [S].
- Free-tier caps are the tracker norm (Strong 3 routines; Hevy 4 routines, 7 custom exercises, 3 months of graphs; JEFIT 7 custom exercises, 2 plans), while StrongLifts, Fitbod, Gravl, Ladder and MacroFactor Workouts are trial-then-pay — [Strong](https://apps.apple.com/us/app/id464254577), [Hevy](https://www.hevyapp.com/students/), [JEFIT](https://www.jefit.com/elite), [StrongLifts](https://apps.apple.com/us/app/id488580022), [T:Hevy table](https://www.hevyapp.com/hevy-pricing-comparison/).
- Documented increases: Peloton on 1 Oct 2025 (App One $12.99→$15.99, App+ $24→$28.99, All-Access $44→$49.99) [T:CNBC](https://www.cnbc.com/2025/10/01/peloton-revamps-equipment-raises-prices-ahead-of-holidays-.html); Fitbod and JEFIT keep "(Legacy Pricing)" products below current prices [S].
- Australian store prices run a median 1.5× the US numeral and UK prices 0.97× (61 product pairs) [I]; Ladder, Sweat, Centr and Peloton App One charge Australians roughly the US numeral.
- Web is cheaper only sometimes: Evolve AI is $14.99/month on web vs $20.99 in-app [C/S] — [site](https://www.evolvetrainingapp.com/), [listing](https://apps.apple.com/us/app/id1631174176); web is 3.2% of subscription revenue (4.9% in North America) [T:RevenueCat](https://www.revenuecat.com/state-of-subscription-apps-2026/).
- US link-outs carry no Apple commission today, but Apple has proposed 15% / 10% / 5% and the Supreme Court hears the case on 11 Jan 2027 — [9to5Mac](https://9to5mac.com/2026/08/13/apple-proposes-commissions-of-up-to-15-for-off-app-store-purchases-in-the-us/), [9to5Mac](https://9to5mac.com/2026/11/02/scotus-sets-hearing-date-for-apples-appeal-in-epic-games-case/).
- Google Play subscriptions now cost 10% plus 5% if Play Billing is used: US/UK/EEA from 30 Jun 2026, Australia from 30 Sep 2026 [C] — [Play Console Help](https://support.google.com/googleplay/android-developer/answer/112622?hl=en).
- Subscription rules tighten in 2027: UK regime "spring 2027", Australian unfair-trading laws 1 Jul 2027 if passed; the US federal click-to-cancel rule is vacated — [GOV.UK](https://www.gov.uk/government/consultations/consultation-on-the-implementation-of-the-new-subscription-contracts-regime/outcome/government-response-to-consultation-on-the-implementation-of-the-new-subscription-contracts-regime-web-accessible-version), [Treasury](https://consult.treasury.gov.au/c2026-739506), [FTC](https://www.ftc.gov/legal-library/browse/rules/negative-option-rule).
- Hard paywalls convert 10.7% of downloads to paid by day 35 vs 2.1% for freemium [T:RevenueCat], yet only 11% of apps use one [T:Adapty] — [RevenueCat](https://www.revenuecat.com/state-of-subscription-apps-2026/), [Adapty](https://adapty.io/state-of-paywalls/).

## Method and limits

WebSearch gave three result sets before the shared search budget ran out; the rest came from direct fetches: 65 US App Store listings plus AU and UK storefronts, 38 Google Play US listings, official pages, vendor reports, regulators. Reddit was unreachable. App Store lists show at most 10 products, mix current, promo and legacy items, and carry no duration or trial metadata.

## 1. Current price points

### Takeaway
Three price bands exist: trackers ($2–17/month), planners and creator programs ($12–35/month), human coaching ($99–379/month). Store lists show heavy price testing in the mass-market tier.

### Cited Findings
Prices as of 11 Dec 2026, monthly / annual / lifetime, [S] unless tagged; AU and UK figures come from the same listing ID on the `/au/` and `/gb/` storefronts.

| App | US$ | A$ | £ | Free tier · trial |
|---|---|---|---|---|
| [Strong](https://apps.apple.com/us/app/id464254577) | 4.99 / 29.99 / 99.99 | 7.49 / 44.99 / 149.99 | 4.99 / 29.49 / 99.99 | 3 routines · none stated |
| [Hevy](https://www.hevyapp.com/) [C] | 2.99 / 23.99 / 74.99 | 4.99 / 38.99 / 119.99 | 2.99 / 23.49 / 74.99 | caps above, no ads · none |
| [JEFIT](https://www.jefit.com/elite) [C] | 12.99 / 69.99 / – | 19.49 / 99.99–105.99 | 11.49–12.99 / 61.99–69.99 | capped · in-app offers only |
| [StrongLifts](https://apps.apple.com/us/app/id488580022) | 11.99 / 59.99 / 5-year 199.99–239.99 | 17.99 / 89.99 | 10.99 / 54.99 | none · 7-day (annual) |
| [Setgraph](https://apps.apple.com/us/app/id1209781676) | 9.99 / 59.99 / 199.99 | 9.99 / 59.99 / 209.99 | 5.99 / 39.99 / 129.99 | capped |
| [RepCount](https://www.repcountapp.com/pricing) [C] | 4.99 / 29.99 / – | 6.99 / 39.99 | 4.49 / 29.99 | unlimited logging · 1 week |
| [StrengthLog](https://apps.apple.com/us/app/id1434229662) | 16.90 / 109.00 / – | 24.90 / 159.00 | 14.90 / 98.90 | unlimited logging |
| [Fitbod](https://apps.apple.com/us/app/id1041517543) | 15.99 / 95.99 / – | 24.99 / 149.99 | 14.99 / 99.99 | none [T:Hevy] |
| [Alpha Progression](https://alphaprogression.com/en) [C] | 12.99 / 79.99 / – | 19.99 / 119.99 | 10.99 / 69.99 | free logging · 14-day |
| [MacroFactor Workouts](https://macrofactor.com/workouts/price/) [C] | 11.99 / 71.99 / – | 19.99 / 99.99 | 11.99 / 69.99 | none · 7-day |
| [Gravl](https://apps.apple.com/us/app/id6450921637) | 14.99 / 79.99 / – | 22.99 / 119.99 | 14.99 / 69.99 | none [T:Hevy] |
| [RP Hypertrophy](https://rpstrength.com/pages/hypertrophy-app) [C] | 34.99 / 299.99 / – | 59.99 / 499.99 | 34.99 / 299.99 | none · 30-day refund (web) |
| [JuggernautAI](https://www.juggernautai.app/pricing) [C] | 34.99 / 349.99 (web) | 50.99 / – | 30.99 / – | none · 2 weeks |
| [Boostcamp](https://www.boostcamp.app/pro) [C] | 14.99 / 59.99 / – | 22.99 / 99.99 | 14.99 / 59.99 | programs + tracker · 7-day |
| [Ladder PRO](https://www.joinladder.com/pricing) [C] | 29.99 / 179.99 / – | 24.99 / 149.99 | 14.99 / 89.99 | none · 7-day, no card |
| [Peloton](https://apps.apple.com/us/app/id792750948) One; App+ | 15.99 / 159; 28.99 / 289 | 16.99 / 169; 39.99 / 399 | 12.99 / 129; 28.99 / 289 | free tier · 30-day |
| [Sweat](https://apps.apple.com/us/app/id1049234587) | 24.99 / 134.99 / – | 24.99 / 134.99 | 18.99 / 99.99 | none · 7-day |
| [Centr](https://apps.apple.com/us/app/id1382530817) | 29.99 / 119.99 / – | 29.99 / 119.99 | 22.99 / 93.99 | none · 7-day |
| [Apple Fitness+](https://www.apple.com/apple-fitness-plus/) [C] | 9.99 / 79.99 | [14.99 / 119.99](https://www.apple.com/au/apple-fitness-plus/) | [9.99 / 79.99](https://www.apple.com/uk/apple-fitness-plus/) | 1 month · family of 5 |
| [Muscle Booster](https://apps.apple.com/us/app/id1446447749) | 19.99–24.99 / 59.99 / – | 32.99–39.99 / 97.99–99.99 | 19.99–24.99 / 58.99–59.99 | none |

- Human coaching (US$, [C]): Future Core $179/month or $1,188/year, Premium $379/month or $2,388/year — [Future](https://future.co/); Trainwell $149/month billed quarterly, 14-day trial — [Trainwell](https://www.trainwell.net/). Neither lists in-app purchases [S] — [Future](https://apps.apple.com/us/app/id1288178982), [Trainwell](https://apps.apple.com/us/app/id1466445684).
- Ladder also lists PRO+ $34.99, ELITE $44.99 and ELITE+ $49.99 monthly tiers [S] — [listing](https://apps.apple.com/us/app/id1502936453).
- Caliber Plus is $12/month or $72/year, with a $3/month "Caliber Supporter" product [S] — [listing](https://apps.apple.com/us/app/id1482405410).
- Weekly plans: StrongLifts $4.99, FitnessAI $3.99, SHRED $9.99, BetterMe $9.99 [S] — [FitnessAI](https://apps.apple.com/us/app/id1446224156), [SHRED](https://apps.apple.com/us/app/id1439828095), [BetterMe](https://apps.apple.com/us/app/id1264546236).
- Web vs in-app: Evolve AI web $14.99/month, $131.99/year vs in-app $20.99, $219.99 — [site](https://www.evolvetrainingapp.com/), [listing](https://apps.apple.com/us/app/id1631174176); JuggernautAI's annual plan is absent from its store list — [listing](https://apps.apple.com/us/app/id1515756471).
- Student and family: Hevy gives UK students 25% off the first payment, web only [C] — [Hevy](https://www.hevyapp.com/students/); Planfit lists a "Student Annual Plan" $79.99 [S] — [listing](https://apps.apple.com/us/app/id1511876936); SHRED offers up to 30% off for students, military and others [C] — [SHRED](https://www.shred.app/pricing); SmartGym lists Family Premium+ A$24.99/month [S] — [listing](https://apps.apple.com/au/app/id922744883).
- MacroFactor bundles both apps at $89.99/year [C] — [MacroFactor](https://macrofactor.com/workouts/price/).
- A competitor-compiled cross-check of 28 apps (as of 14 Oct 2026) matches most rows [T:Hevy] — [Hevy comparison](https://www.hevyapp.com/hevy-pricing-comparison/).

### Inferences
- Planfit's "Plan A/B/C/E" products and Home Workout's seven annual price points ($23.99–$69.99) indicate live price tests — [Planfit](https://apps.apple.com/us/app/id1511876936), [Home Workout](https://apps.apple.com/us/app/id1313192037).
- Reference names that are one product: Train Fitness is now Motra; Fitness22's Gym Workout Planner is now Gymverse; 28 by Sam Wood is now "evvr." — [Motra](https://apps.apple.com/us/app/id1548577496), [Gymverse](https://play.google.com/store/apps/details?id=com.fitness22.workout&hl=en_US&gl=US), [evvr](https://evvrprogram.com/faq/).

### Gaps
- Not found: Caliber coaching price, Planet Fitness membership price (site blocked), Kic and Tonal store listings, Fitbod's free-workout allowance, web-checkout prices for Muscle Booster, BetterMe and MadMuscles (shown only after the quiz).
- Lyfta, Motra, GymStreak, FitOn and Zing use one product name for every plan, so durations are not identifiable.
- Hevy's table conflicts with store lists for Setgraph, RP Hypertrophy, Liftoff and BeFit.
- Gymshark Training and MadMuscles listings returned HTTP 404 on US, AU and UK storefronts — [Gymshark](https://apps.apple.com/us/app/id1139151320), [MadMuscles](https://apps.apple.com/us/app/id1526814298).

## 2. Monetization taxonomy

### Takeaway
Ten models coexist; freemium with caps and trial-then-subscribe dominate, and lifetime is confined to trackers.

### Cited Findings
- **Freemium, usage caps**: Strong, Hevy, JEFIT; SmartGym (2 routines, 3 workouts) [S] — [SmartGym](https://apps.apple.com/us/app/id922744883).
- **Freemium, feature-gated**: RepCount and StrengthLog keep logging unlimited and free — [RepCount](https://www.repcountapp.com/pricing), [StrengthLog](https://apps.apple.com/us/app/id1434229662).
- **Hard paywall after onboarding**: StrongLifts "requires a subscription to use"; Muscle Booster "further use requires a subscription" [S] — [StrongLifts](https://apps.apple.com/us/app/id488580022), [Muscle Booster](https://apps.apple.com/us/app/id1446447749); FitnessAI [T:RevenueCat](https://www.revenuecat.com/blog/growth/hard-paywall-vs-soft-paywall/).
- **Lifetime or one-time**: Strong, Hevy, Liftin', Liftosaur, Setgraph $199.99; HeavySet is a single $19.99 unlock; GymBook sells features à la carte at $3.99–$5.99 plus $22.99 lifetime [S] — [HeavySet](https://apps.apple.com/us/app/id1171500310), [GymBook](https://apps.apple.com/us/app/id650113307).
- **Ad-supported**: "Contains ads" badge on Home Workout, Planfit, Freeletics, Gymverse, Playbook [S] — [Home Workout](https://play.google.com/store/apps/details?id=homeworkout.homeworkouts.noequipment&hl=en_US&gl=US), [Planfit](https://play.google.com/store/apps/details?id=com.mih.planfit&hl=en_US&gl=US).
- **Fully free**: Nike Training Club and Android FitNotes list no purchases and no ads [S] — [NTC](https://apps.apple.com/us/app/id301521403), [FitNotes](https://play.google.com/store/apps/details?id=com.github.jamesgay.fitnotes&hl=en_US&gl=US).
- **Donation-style**: Caliber Supporter $3/month [S] — [Caliber](https://apps.apple.com/us/app/id1482405410).
- **Human coaching**: Future $99–$379/month, Trainwell $149/month [C] — [Future](https://future.co/), [Trainwell](https://www.trainwell.net/).
- **Hardware-bundled**: Tonal $59.95/month with a 12-month commitment; Peloton All-Access $49.99/month [C] — [Tonal](https://tonal.com/pages/membership), [Peloton](https://www.onepeloton.com/membership).
- **B2B or coach-pays**: TrainHeroic $9.99–$399.99/month by athlete count; Playbook keeps 20% of creator revenue [C] — [TrainHeroic](https://www.trainheroic.com/pricing/), [Playbook](https://www.playbookapp.io/).

### Inferences
- "Supporter" as a donation tier is my reading of the product name.

### Gaps
- No verified pure-donation tracker; Hevy Coach pricing page was not readable.

## 3. Price-change history and user reaction, 2023–2026

### Takeaway
Increases are implemented by adding a new product and leaving old subscribers on a legacy one; users reward lifetime options and punish retroactive free-tier cuts.

### Cited Findings
- Peloton introduced Free, App One $12.99 and App+ $24 tiers on 23 May 2023 — [TechCrunch](https://techcrunch.com/2023/05/23/peloton-relaunches-workout-app-free-pricer-tiers/); it raised all three paid prices on 1 Oct 2025 — [CNBC](https://www.cnbc.com/2025/10/01/peloton-revamps-equipment-raises-prices-ahead-of-holidays-.html).
- Fitbod's list holds three generations: legacy $9.99 / $59.99, then $12.99 / $79.99, then $15.99 / $95.99 [S] — [listing](https://apps.apple.com/us/app/id1041517543).
- JEFIT lists legacy $6.99 / $39.99 beside $12.99 / $69.99 [S] — [listing](https://apps.apple.com/us/app/id449810000); a UK reviewer (11 Oct 2024, 1★) objects to "paywalling custom exercises" [S] — [listing](https://apps.apple.com/gb/app/id449810000).
- Alpha Progression's "[Legacy]" products ($24.99 / $99.99) are above today's $12.99 / $79.99 [S] — [listing](https://apps.apple.com/us/app/id1462277793).
- Sweat lists an older $19.99 monthly product beside $24.99; Centr an older $19.99 beside $29.99 [S] — [Sweat](https://apps.apple.com/us/app/id1049234587), [Centr](https://apps.apple.com/us/app/id1382530817).
- MacroFactor gave subscribers active before 1 Jan 2026 free Workouts access until 12 Jan 2027 [C] — [MacroFactor](https://macrofactor.com/workouts/price/).
- Hevy stated in October 2026 that "our prices stay the same" [C] — [Hevy](https://www.hevyapp.com/community-updates/october-26/).
- Reviews: Hevy (23 Dec 2024) "PLEASE don't ever remove" lifetime; Gravl (21 Nov 2024) asks for lifetime; Stronger (1 Dec 2026, 3★) "greed machine behind a pay wall" [S] — [Hevy](https://apps.apple.com/us/app/id1458862350), [Gravl](https://apps.apple.com/gb/app/id6450921637), [Stronger](https://apps.apple.com/au/app/id1621719397).
- Adjacent example: Lose It! doubled its annual price from $40 to $80 and exempted existing subscribers [T:RevenueCat](https://www.revenuecat.com/blog/growth/app-store-vs-web-pricing).

### Inferences
- Direction and timing of the Fitbod, JEFIT, Sweat and Centr changes are inferred from product names; dates were not found.
- StrongLifts appears to have replaced lifetime with a 5-year plan (2024 reviews mention "Lifetime Pro").

### Gaps
- No dated announcements for indie tracker price changes; no forum evidence (Reddit unreachable).

## 4. Paywall and onboarding patterns

### Takeaway
Long personalised onboarding, a multi-step paywall with a trial-reminder screen, annual pre-selected, and one moderate exit offer is the documented winning shape; quiz length trades completion for trial quality.

### Cited Findings
- Health & Fitness onboardings average 12 screens (all-app median 5), 88% personalise, completion is lowest at 65.1% [T:Adapty](https://adapty.io/state-of-onboarding/).
- Trial-to-paid rises from 19.7% (1–5 screens) to about 30% (11+ screens) [T:Adapty](https://adapty.io/state-of-onboarding/).
- Cutting an onboarding from 28 to 19 steps lifted completion 78.1%→86.7% but cut trial starts 3.83%→3.13% [T:RevenueCat](https://www.revenuecat.com/blog/growth/everlove-onboarding-experiment).
- Hard paywalls convert five times better than freemium by day 35 with "nearly identical" year-one retention [T:RevenueCat](https://www.revenuecat.com/state-of-subscription-apps-2026/); they win in 57% of apps that test them [T:Adapty](https://adapty.io/state-of-paywalls/).
- Multi-page onboarding paywalls convert 12.41% vs 9.07% single-page (about 40M opens) [T:Superwall](https://superwall.com/blog/new-postmulti-page-onboarding-paywalls-convert-37-better-than-single-page-heres-why).
- A trial-explanation screen with a reminder promise roughly doubled trial opt-in and cut first-day cancellations 25% [T:RevenueCat](https://www.revenuecat.com/blog/growth/multi-step-paywall).
- 93% of first purchases happen on install day; 62% of paywalls show two plans; 67% pre-select annual [T:Adapty](https://adapty.io/state-of-paywalls/).
- Trial length: 54% of Health & Fitness trials run 5–9 days; trial-to-paid is 25.5% for trials of 4 days or less, 37.4% for 5–9 days and 42.5% for 17–32 days [T:RevenueCat](https://www.revenuecat.com/state-of-subscription-apps-2026/).
- Free-trial toggles are reported as disallowed by Apple; one offer after an abandoned purchase is allowed [T:Superwall, unofficial](https://superwall.com/blog/external-checkout-a-b-testing-and-trial-toggles-confirmed-apples-rules-for-ios).
- Abandon offers convert 5–22% of entrants [T:Superwall](https://superwall.com/blog/growth-sessions-transaction-abandon-recap); practitioners use 25–33% off [T:Superwall](https://superwall.com/blog/the-paywall-tactics-behind-usd100k-month-apps).
- Median introductory discount is 50.1% (Health & Fitness 47%) [T:RevenueCat](https://www.revenuecat.com/state-of-subscription-apps-2026/).
- About three in four Black Friday percentage discounts are 50% or more; one in five paywalls adds a countdown; Health & Fitness apps with promotions gained 37% more new payers per day [T:RevenueCat](https://www.revenuecat.com/blog/growth/holiday-offers-subscription-apps).
- Win-back and second offers realistically return 5–10% of revenue [T:FunnelFox](https://blog.funnelfox.com/keeping-users-after-first-payment/).
- Apple retention messages save a median 13–21% of cancellers [T:Superwall](https://superwall.com/blog/apple-retention-messaging-benchmarks).
- Web funnels: 311 funnels from 213 brands, fitness a leading vertical [T:FunnelFox](https://funnelfox.com/webinar-what-i-found-spying-on-311-web-funnels); BetterMe runs "at least 12" [T:RevenueCat](https://www.revenuecat.com/blog/growth/web-to-app-funnels).
- Web funnels replace free trials with paid intro offers such as seven days for $1–2 [T:FunnelFox](https://blog.funnelfox.com/keeping-users-after-first-payment/).
- BetterMe's terms list weekly, 4-week, 12-week and yearly web periods and paid trials [C] — [BetterMe](https://betterme.world/en/subscription-terms).

### Inferences
- MadMuscles and Muscle Booster home pages open directly into "choose a program" quizzes, consistent with web-first acquisition — [MadMuscles](https://madmuscles.com/), [Muscle Booster](https://plan.muscle-booster.io/).

### Gaps
- No source found on "reverse trials"; no teardown with screen-level detail for Welltech or AmoApps funnels.

## 5. Platform economics and regulation

### Takeaway
Fees are falling everywhere except the US App Store's in-app rate, and web checkout is legal but not automatically profitable; cancellation rules converge on "exit as easily as you joined".

### Cited Findings
- Apple, US: links and buttons to outside purchases need no entitlement — [Guideline 3.1.1(a)](https://developer.apple.com/app-store/review/guidelines/); the Ninth Circuit (11 Dec 2025) kept the contempt finding but allowed a non-prohibitive fee — [9to5Mac](https://9to5mac.com/2025/12/11/apple-defeats-ban-on-charging-commission-on-linked-out-purchases-from-ios-apps/).
- The Supreme Court took the case on 30 Jun 2026 — [MacRumors](https://www.macrumors.com/guide/epic-games-vs-apple/); fee proceedings continue in the district court — [9to5Mac](https://9to5mac.com/guides/epic-games/).
- Small Business Program: 15% up to $1M proceeds [C] — [Apple](https://developer.apple.com/app-store/small-business-program/).
- EU from 1 Oct 2026: 26% in-app (15% reduced), 20% / 10% alternative payment, 15% / 10% link-outs within 7 days, 5% outside the App Store [C] — [Apple](https://developer.apple.com/support/dma-and-apps-in-the-eu/).
- Australia: the Federal Court ordered Apple to allow rival stores and alternative payments from 1 Mar 2027; Apple will appeal — [MacRumors](https://www.macrumors.com/2026/10/22/rival-app-stores-in-australia-ordered/).
- UK: the CMA consulted on a steering requirement for Apple (30 Jun–28 Jul 2026); no decision shown at 2 Dec 2026 — [CMA](https://www.gov.uk/cma-cases/sms-investigation-into-apples-mobile-platform).
- Google Play: other transactions pay 20% (new installs) or 25% (existing) plus 5% billing; external web links allowed [C] — [Play Console Help](https://support.google.com/googleplay/android-developer/answer/112622?hl=en).
- Web checkout tests: initial conversion 27.0% in-app vs 18.1% web-only; net proceeds per customer $2.09 vs $1.96 at a 30% fee and $2.53 vs $1.96 at 15% [T:RevenueCat](https://www.revenuecat.com/blog/growth/iap-vs-web-purchases-conversion-test/); a second test saw conversion −11.9% and proceeds +19.85% at 30% [T:Superwall](https://superwall.com/blog/initial-data-is-in-app-to-web-conversion-rates-after-the-app-store-ruling).
- Price rises: Apple needs subscriber consent only when an increase exceeds 50% and $5 per period ($50 per year); Google Play increases are opt-in with 37 days' notice [T:RevenueCat](https://www.revenuecat.com/blog/growth/app-store-vs-web-pricing).
- New Apple tools: monthly subscriptions with a 12-month commitment (27 Apr 2026, not US) and retention messages (4 Nov 2026) [C] — [Apple](https://developer.apple.com/news/?id=agq42lxe), [Apple](https://developer.apple.com/news/?id=fk9ps3gv).
- FTC: the 2024 rule was vacated on 8 Jul 2025 (*Custom Communications v. FTC*); an advance notice ran 13 Mar–13 Apr 2026; ROSCA and state laws (California, Colorado, Vermont, Virginia named) still apply — [Federal Register](https://www.federalregister.gov/documents/full_text/text/2026/03/13/2026-04952.txt).
- UK: reminder notices, 14-day cooling-off including after trials, online exit; "we anticipate that the regime will commence in spring 2027" — [GOV.UK](https://www.gov.uk/government/consultations/consultation-on-the-implementation-of-the-new-subscription-contracts-regime/outcome/government-response-to-consultation-on-the-implementation-of-the-new-subscription-contracts-regime-web-accessible-version).
- EU: the Commission adopted the Digital Fairness Act proposal on 11 Nov 2026, covering auto-renewals, cancellation and trial conversions — [European Commission](https://commission.europa.eu/law/law-topic/consumer-protection-law/digital-fairness-act_en).
- Australia: exposure draft (9–23 Feb 2026) adds protections against unfair subscription practices; "If the laws pass, they will start on 1 July 2027" — [Treasury](https://consult.treasury.gov.au/c2026-739506).

### Inferences
- For a developer under $1M, web checkout only beats in-app purchase if web trial-to-paid or pricing is materially better; the 15% tier removes most of the fee arbitrage.

### Gaps
- No district-court fee decision found; Australian bill introduction not verified; state-law texts and the EU withdrawal-button date not verified (pages blocked).
- No category-specific count of fitness apps using US link-outs.

## 6. Category benchmarks

### Takeaway
A new gym app priced at $9.99–$14.99/month and $59.99–$79.99/year sits at the category median; trackers undercut that by half.

### Cited Findings
- Own sample medians (US$, monthly / annual) [I], computed from the US rows of `pricing_matrix.csv` (store listings such as [Strong](https://apps.apple.com/us/app/id464254577), cross-checked with [Hevy's table](https://www.hevyapp.com/hevy-pricing-comparison/)): trackers 9.99 / 49.00 (n=15); AI planners 18.99 / 89.99 (n=13); programs and creators 16.99 / 119.99 (n=13); mass-market 9.99 / 59.99 (n=5).
- Lifetime (9 apps in that sample): $22.99–$199.99, median $99.99; 1.7–4.0× annual, median 3.0× [I].
- Cross-category lifetime multiples run 2× to 12× annual [T:RevenueCat](https://www.revenuecat.com/blog/growth/lifetime-subscriptions/); 23.2% of apps pair subscriptions with lifetime, and Health & Fitness has the lowest lifetime share of purchases (range 4–18% across categories) [T:RevenueCat](https://www.revenuecat.com/state-of-subscription-apps-2026/).
- Health & Fitness: annual plans are 60.6% of revenue [T:Adapty](https://adapty.io/state-of-in-app-subscriptions-2026); trial-to-paid median 37.7%, download-to-paid 2.9%, revenue per install $0.48 at day 14 [T:RevenueCat](https://www.revenuecat.com/state-of-subscription-apps-2026/).
- Typical all-category prices: $6.99/week, $9.99/month, $39.99/year [T:Adapty](https://adapty.io/state-of-paywalls/).
- Retention: year-one retention of yearly plans fell from 31% to 28% [T:RevenueCat](https://www.revenuecat.com/state-of-subscription-apps-2026/); Health & Fitness has the lowest first-renewal retention, 30.3% [T:Adapty](https://adapty.io/state-of-in-app-subscriptions-2026).

### Inferences
- Gym apps price annual plans at roughly 1.8× the Health & Fitness median ($70.99 vs $39.94); the two samples differ in composition, so treat this as indicative.

### Gaps
- No third-party benchmark isolates strength-training apps; my medians rest on judgment calls where lists mix price points.
