# 20 — Competitor profiles: program-led, human-coaching, creator and brand training apps (gym / strength focus)

As of 11 December 2026. Labels: **[S]** store-reported (listings, charts, search, 11 Dec 2026) · **[C]** company-stated · **[P]** press-reported · **[T: name]** third-party estimate · **[R]** review dataset of the parallel review-mining job (provisional; "12-month average" = mean star rating of written US reviews dated in the last 12 months, which runs below lifetime store ratings) · **[I]** inference · N01–N11 = first-wave notes.

Deliverables in `/home/user/Workout-app/research_data/Gym workout apps store research/profiles/`: `programs_coaching_dossiers.md` (16 deep and 24 brief profiles, about 12,000 words, with source list), `programs_coaching_comparison.csv` (41 rows × 55 columns), `programs_coaching_store_facts.csv`, `programs_coaching_appstore_listing.csv`, `programs_coaching_iap.csv`, `programs_coaching_version_history.csv`, `programs_coaching_profile_facts.json`. Scripts: `scripts/profiles_appstore_pages.py`, `profiles_pc_store_facts.py`, `profiles_pc_export_listing_tables.py`, `profiles_pc_build_comparison.py`.

Method: store facts from the project datasets; 62 App Store pages (41 US, 21 AU) parsed for purchase lists and version history, most from the shared cache; Google Play details for 12 packages missing from the dataset; about 85 official and press pages requested; 5 web searches. Sweat's and Playbook's help centres, Caliber's pricing page and Peloton's Strength+ product page were unreachable.

## Key findings

1. **Program apps, not trackers, hold the gym money on iOS.** 14 `programs_coaching` apps sit in the US Health & Fitness top-100 grossing chart against 4 trackers and 2 AI planners; Ladder is #2 and STNDRD #12 [S, `ios/ios_charts.csv`].
2. **Ladder is the benchmark**: 400,000 members [C, [press release, 21 Apr 2026](https://www.joinladder.com/hilary/press-release)], "approaching $100M in ARR" (host-stated, N11), 233,436 US ratings at 4.95, #2 grossing, still no Android app [S/C].
3. **One price norm**: across 29 subscription program apps the US median is $19.99 a month and $119.99 a year; eight charge exactly $119.99; annual plans are a median 50% below twelve monthly payments; none of the 16 deep-profile apps sells lifetime access [S, `programs_coaching_iap.csv`; I].
4. **Human 1:1 coaching costs $99.99–$379 a month and is moving away from pure fitness.** Future became "Health Coaching" with bloodwork and DEXA on 30 Nov 2026 [C, [Future blog](https://www.future.co/blog/future-pro-fitness-app-becomes-future-health-coach)]; Trainwell now powers a $99.99 Peloton Personal Trainer beta [C, [Peloton](https://www.onepeloton.com/personal-trainer)].
5. **Brand video libraries are shrinking or free.** Peloton's paid app subscriptions fell 10% to 487,000 (N03); BODi's digital subscriptions fell 23% to 0.69M [C, [Q3 2026 results](https://thebeachbodycompany.com/news/news-details/2026/Beachbody-BODi-Reports-Third-Quarter-Financial-Results/default.aspx)]; Nike Training Club and ALO Wellness Club cost nothing [S].
6. **Apple entered the gym floor.** Fitness+ Gym Strength (beta, 3 Nov 2026) builds four-week plans and adapts them to reps and weight logged on Apple Watch, inside a $9.99 subscription shared by up to five people [P, [9to5Mac](https://9to5mac.com/2026/11/03/apple-announces-fitness-gym-strength-program-with-personalized-workout-plans/)].
7. **Most program apps now log weights, but few set targets.** Software-set load targets were verified only in SHRED, Peloton Strength+, Apple's beta, Tonal, Built With Science+, MyFitCoach and Stronger by the Day; Ladder offers plateau alerts only (§3).
8. **A single creator can out-gross every tracker.** STNDRD (Chris Bumstead) has 5,155 US ratings yet ranks #12 grossing in the US and #5 in Australia and Canada; Alive (Whitney Simmons) is #42 [S].
9. **Creator apps lose trust at billing, not in the workout.** Price and billing or cancellation lead 1–2★ themes at Alive (54%, 41%), EvolveYou (64%, 49%) and Playbook (49%, 41%) [R, `reviews/programs_brand/theme_matrix_programs_brand.csv`].
10. **Android is the weak side.** Median score for the 37 apps on both stores is 4.81 on iOS and 4.40 on Google Play; ten score below 4.0 on Play; Ladder and ALO have no Play listing [S, `programs_coaching_store_facts.csv`].
11. **Redesigns are the main self-inflicted wound.** Bodybuilding.com's rebuilt app has a 1.21 Play score and written reviews averaging 1.4; Peloton's and SHRED's 12-month averages are 3.04 and 3.56 [S/R].
12. **Free leaders are neglected.** Nike Training Club shipped four iOS releases in 12 months, none since 19 May 2026, and 48% of its low Play reviews concern sign-in [S/R].
13. **HYROX and hybrid training are the shared programming theme of 2026** (Centr, MARCHON, BODi's Insanity: Unhinged, Caliber's exercise library) [P/S].
14. **Open data is rare and cheap to offer.** Of the apps profiled, only Caliber was found to ship data export and a read-only MCP server for ChatGPT and Claude, free [C, [Caliber](https://caliberstrong.com/mcp/)].

## 1. How is the segment laid out, and what does it charge?

### Takeaway
Eight business models share the segment. Price tracks the amount of human labour sold: free brand libraries, $10–$35 a month for programs, $100–$379 for a named coach.

### Cited Findings

| Bucket | Apps profiled | Sold | US price |
|---|---|---|---|
| Human 1:1 coaching | Future, Trainwell, Caliber Premium, FITTR | Coach writes and adjusts the plan | $99.99–$379/month |
| Coach-team programs | Ladder, MARCHON, Stronger by the Day | Weekly plan for a "team" | $17–$40/month |
| Coach-built + adaptive | SHRED, Built With Science+, MyFitCoach, Caliber Plus | Templates or algorithm that adjust load | $10–$30/month |
| Creator apps | Sweat, Alive, EvolveYou, STNDRD, CGX, Kic, Move With Us, MadFit, The Body Coach | Creator's programs and community | $13–$25/month |
| Creator platform | Playbook | 500+ creators in one app | $14.99/month |
| Brand libraries | Peloton, Apple Fitness+, BODi, Les Mills+, Centr, Gymondo, Bodybuilding.com | Classes or program series | $9.99–$35/month |
| Free libraries | Nike Training Club, FitOn, ALO Wellness Club | Marketing- or B2B-funded content | $0 |
| Hardware | Tonal, Peloton All-Access | Machine plus membership | $50–$60/month |

- List prices, US monthly / annual [S, `programs_coaching_iap.csv`, N04]: Ladder $29.99 / $179.99; Sweat $24.99 / $134.99; Centr $29.99 / $119.99; BODi $35 / $179; SHRED, Alive and STNDRD $19.99 / $119.99; EvolveYou $22.99 / $119.99; Playbook $14.99 / $99.99; Peloton App One $15.99 / $159; Apple Fitness+ $9.99 / $79.99; Caliber Plus $12 / $72; Fitness Online $6.99 / $59.99.
- Human coaching: Future Core $179 and Premium $379 a month [C, [future.co](https://www.future.co/)]; Trainwell "$149 USD/month (billed in 3-month increments)" [C, [FAQ](https://www.trainwell.net/faq)]; Caliber Premium "starting at $200" with a three-month commitment [P, [BarBend](https://barbend.com/best-weightlifting-apps/)].
- Ladder's store list adds PRO+ $34.99, ELITE $44.99 and ELITE+ $49.99 a month; ELITE includes 1:1 coach chat [S; C, [llms.txt](https://www.joinladder.com/llms.txt)].
- Trials: seven days is standard; Ladder takes no card [C, [pricing](https://www.joinladder.com/pricing)]; Trainwell and CGX give 14 days [C]. Free tiers: Caliber, SHRED, Peloton, BODi (120+ workouts since Oct 2026), FitOn, NTC, ALO and the low-price planners; Ladder and the creator apps have none [S].
- Australia: annual numerals are a median 1.5× the US figure (23 pairs); Sweat and Centr charge the same numeral, Ladder less (A$149.99), BODi A$119 against US$179 [S; I].
- Web is cheaper at EvolveYou: $59.99 a year on the site against $119.99–139.99 in the app [C, [evolveyou.app](https://www.evolveyou.app/); S].
- One-off sales persist: V Shred bundles $46.99–84.99, STNDRD challenges $24.99–35, Move With Us programs $49.99–79.99; MadFit lists a $199.99 lifetime plan [S].
- HSA/FSA payment: Ladder (Flex), Future (Truemed), Trainwell [P/C, [Athletech](https://athletechnews.com/ladder-hsa-fsa-eligibility-through-flex/)].

### Inferences
- $119.99 a year is the reference price a gym program app is judged against; trackers sit near $30–$50 (N04).
- Hard paywall after a trial is the norm here, the opposite of trackers' capped free tiers.

### Gaps
- Caliber's coaching price is unpublished; FitOn PRO durations are unlabelled; Peloton's site rendered $0 prices.

## 2. How large are these apps, and why do they out-earn trackers?

### Takeaway
A handful of program apps earn at a scale no tracker shows, on smaller audiences, because they charge four to six times more and acquire users who were not looking for a logger.

### Cited Findings
- iOS grossing ranks, 11 Dec 2026 [S, `ios/ios_charts.csv`]: US — Ladder #2 (#54 overall), Peloton #6, STNDRD #12, Sweat #28, Alive #42, BODi #51, Centr #54; trackers Hevy #34, Liftoff #36, Strong #55. Australia — STNDRD #5, Ladder #6, Sweat #7, Centr #14, KIC #17, Move With Us #23. UK — The Body Coach #6, Ladder #12, Sweat #25, EvolveYou #40, MARCHON #41.
- Google Play US grossing: BODi #22, Sweat #50, Caliber #68, FitOn #73, Centr #80, CGX #88, Pump Club #91 [S, `android/gp_apps_master.json`].
- Company-stated scale: Ladder 400,000 members, 80% women [C]; Peloton 487,000 paid app subscriptions, 5.3M members (N03); BODi 0.69M digital subscriptions, Q3 revenue $45.2M, 95.4% monthly digital retention [C, [results](https://thebeachbodycompany.com/news/news-details/2026/Beachbody-BODi-Reports-Third-Quarter-Financial-Results/default.aspx), [site](https://thebeachbodycompany.com/)]; Playbook "300k+ active subscribers", "$233M+ paid to creators" [C, [Playbook](https://www.playbookapp.io/)]; Caliber "2M+ Lifters" [C, [Caliber](https://caliberstrong.com/workout-app/)]; SHRED "2.7M+ Active Users" [C, [shred.app](https://www.shred.app/)]; Sweat "39M+ Downloads" [C, [sweat.com](https://www.sweat.com/)] and "more than one million active monthly users" [P, [The Nightly](https://thenightly.com.au/business/kayla-itsines-becomes-sole-owner-of-globally-renowned-fitness-app-sweat-after-previously-selling-it-c-21931161)]; Tonal 175,000 members (N05); Future "100,000+ members", Trainwell "52,000+ clients" [C].
- Third-party: Ladder about $1.1M US iOS revenue in its peak week of Q4 2025 [T: Sensor Tower, N03]; store revenue bands of $500K a month for Sweat and $100K for Centr, Alive, EvolveYou, SHRED and STNDRD [T: Adapty, N03].
- Store scale [S]: US ratings — Peloton 820,550; BODi 299,445; NTC 283,760; FitOn 282,650; Ladder 233,436; Alive 45,062; Sweat 43,405; SHRED 40,512. Play installs — NTC 29.1M; FitOn 10.5M; Sweat 10.2M; Fitness Online 9.6M; Keep 8.6M.
- Search: Ladder is top 10 for 15 of 67 US keywords, SHRED 9, Fitness Online 17; Playbook, Tonal and most creator apps for none [S, `ios/ios_keyword_rankings.csv`].
- Ladder's buyers: about 80% were not using a fitness app before [P, N11]; Playbook's creators "turn followers into paying subscribers" [C].

### Inferences
- Price × audience source explains the gap: at $120–$180 a year a program app can afford paid video acquisition (N10 puts an Apple Ads subscriber at $41–$48), which a $24 tracker cannot.
- Creator apps need no store search; they import demand from social audiences, which is why STNDRD grosses #12 with 5,155 ratings.
- The promise is "I will not have to decide what to do"; 54% of would-be lifters in the Les Mills survey "don't know where to start" (N09).

### Gaps
- No current subscriber counts for Sweat, Centr, Alive, EvolveYou, STNDRD, Caliber coaching, Apple Fitness+ or NTC. Ladder's ARR is host-stated, not company-confirmed.

## 3. How do these apps handle real gym training?

### Takeaway
Weight logging has become common, but it is an add-on to content. Individual load targets, flexible exercise order and reliable Watch logging are still rare.

### Cited Findings

| App | Logs weight and reps | History | Load targets | Swaps | Watch app [S] |
|---|---|---|---|---|---|
| Ladder | Yes, Ladder Journal [C] | Movement history, PR alerts | Plateau alerts only (Jul 2026) [S] | Yes; full edit since v4.16 (Nov 2026) [S] | Yes |
| Caliber | Yes [C] | Yes; real-time personal bests | Strength Score; coach in Premium | Yes | No |
| SHRED | Yes [C] | Charts, personal bests | Site says AI suggests next weight, tempo and rest [C] | Yes; rebuilt Feb 2026 | Yes |
| Peloton Strength+ | Yes [S] | Per exercise (May 2025) | Weight recommendations (Jun 2025) | Swap, add, reorder | Yes |
| Apple Gym Strength (beta) | On Watch [P] | not found | Next week adapts [P] | Yes [P] | Yes |
| Sweat | "Log weights used during gym-based programs" [S] | Yes | Program-led | Substitutions; no reorder [R] | Yes |
| Centr | Self-guided workouts only [C] | Last three sessions | No | Skip or modify | Yes |
| Alive | Yes; last weight pre-filled (Apr 2026) [S] | Yes | No | Yes; saved | Yes |
| EvolveYou | Yes, every set [C] | Yes; personal bests | No | Equipment swaps | No |
| Trainwell / Future | Sensor-tracked / not found | Yes | Set by human coach | Via coach | Yes |
| Tonal | Automatic on machine | Yes | Automatic, 1 lb steps [C] | Custom workouts | Yes |
| NTC, FitOn, BODi | No — completed workouts only [S/I] | Activity only | No | No | Yes |

- Sources: [Ladder llms.txt](https://www.joinladder.com/llms.txt); [Caliber](https://caliberstrong.com/workout-app/); [SHRED](https://www.shred.app/); [Peloton blog](https://www.onepeloton.com/blog/peloton-strength-plus-app); [Centr help](https://help.centr.com/en-US/how-do-i-log-weights-and-reps-3233624); [EvolveYou](https://www.evolveyou.app/); [Trainwell FAQ](https://www.trainwell.net/faq); [Tonal](https://tonal.com/pages/membership); version histories in `programs_coaching_version_history.csv`.
- Trainwell: watch motion tracking records "sets, pacing, and range of motion" on Apple Watch Series 5+ and Wear OS 3+ [C].
- User friction [R, `reviews_programs_brand.jsonl.gz`]: Sweat — "I can't skip or reorder exercises and return to them… when equipment is in use" (11 Feb 2026). Ladder — swapped exercises keep the original narration (12 Nov 2026); journal "glitchy… to record your sets" (27 Nov 2026). Strength+ — no custom exercises, previous lifts hard to see (21 Aug 2026). SHRED — "the ai does not make adjustments to workouts despite that being advertised" (22 Jun 2026).
- Watch apps: 14 of 17 deep-profile listings and 11 of 24 brief ones [S, `programs_coaching_appstore_listing.csv`].

### Inferences
- The gym-floor jobs users ask for — do exercises out of order, see last time's numbers at a glance, trust the suggested load — are where content-first apps are weakest.

### Gaps
- Playbook's and Future's logging details and Sweat's progression logic could not be verified.

## 4. Condensed deep profiles

### Takeaway
Momentum is with Ladder, STNDRD-style creators, Playbook and Built With Science+; brand libraries and several creator apps are flat or falling.

### Cited Findings

| App | Model and audience | Scale and rank | 2025–26 changes | Momentum | Lesson |
|---|---|---|---|---|---|
| Ladder | 23 coach teams; new 7-day plan every Sunday; iOS-first; 80% women [C] | 400K members; #2 US grossing [C/S] | Nutrition, plateau alerts, iPad, Edit Workout [S] | Up | Sell the plan and coach; its gaps are Android, individual progression, price |
| Caliber | Free logger + Plus + 1:1 coach [S] | 2M+ lifters; Play grossing #68 [C/S] | Export, MCP server, charts [S] | Steady | Free open logger feeds a $200 tier |
| Future | Human health coach, labs, DEXA [C] | 100K+ members; 40.9K site visits [C; T, N10] | AI app scrapped; pivot 30 Nov 2026 [P/C] | Repositioning | 1:1 scales up in price, not down |
| Trainwell | Human trainer + watch sensing [C] | 52K+ clients [C] | Peloton white-label beta [C] | Steady | Coaching becomes a platform service |
| Nike Training Club | Free video and whiteboard workouts [S] | 283,760 US ratings; 29.1M Play installs [S] | 4 iOS releases in 12 months [S] | Down | Free content, no gym tool |
| Peloton + Strength+ | Classes; Strength+ generator and 6 programs [C] | 487K app subs; #6 US grossing [C/S] | Price rise; Strength+ on Android (Aug 2026) [P] | App down | Big brand under-invests in gym logging |
| Apple Fitness+ | Video; Gym Strength beta [P] | not disclosed | 28 new markets; staff cuts; beta [P] | Mixed | Plan generation is bundled at $9.99 |
| Sweat | 91 programs, women; gym lines PWR, FIERCE [C] | 39M+ downloads; AU #7 grossing [C/S] | Founder sole owner (Mar 2026) [P] | Stable | Multi-trainer creator libraries last |
| Centr | Plan + meals; equipment brand [C] | US #54, AU #14 grossing [S] | HYROX, equipment-first site [P/C] | App flat | Celebrity buys trial, not retention |
| FitOn | Free classes; PRO upsell; B2B [S/P] | 15M+ members [C] | FitOn Health, Rehab [P] | Flat | Free video is paid by employers |
| BODi | 225+ video programs [S] | 0.69M subs, −23% [C] | Post-MLM retail; free tier [C/S] | Down, profitable | Video without logging declines |
| SHRED | Coach-built plans adapted to equipment; AI chat [C] | 2.7M+ users; 9 top-10 keywords [C/S] | Alternates, Build Your Own, v6 [S] | Sentiment down | Adaptation must be reliable |
| Alive | Six trainers, women [S] | 45,062 ratings; #42 US grossing [S] | Logging redesign, cardio [S] | Steady | Billing is where trust breaks |
| EvolveYou | Coach-led women's strength [C] | GB #40 grossing [S] | Planner, Activity tab [S] | Sentiment down | Web price half of app price |
| Playbook | Creator platform, 80% payout [C] | 300K+ subscribers [C] | Two releases a week [S] | Up | Creators need no app of their own |
| Tonal | Machine sets and tracks load [C] | 175K members (N05) | Tia, Tonal Rent $279/month [S/P] | Stabilising | Automatic load is the premium feature |

Sources for each row: dossier sections 2.1–2.16 and the URLs cited in sections 1–3 and 6 of these notes.

- Company facts not in N05: Ladder founded 2015, Austin [C]; EvolveYou "co-founded in 2019 by personal trainer Krissy Cela and fitness entrepreneur Jack Bullimore" [C, [about](https://www.evolveyou.app/about-us)]; Playbook founded 2016, 43 staff, CEO Jeff Krahel [C, [about](https://www.playbookapp.io/about)]; Kayla Itsines sole owner of Sweat from 13 Mar 2026 [P]; Centr CEO Andrew Sugerman [P, [Athletech](https://athletechnews.com/centr-foundation-womens-strength-training-program/)]; Tonal Rent $279 a month since Jul 2026 [P, [Athletech](https://athletechnews.com/tonal-launches-rental-program-first-major-move-under-new-ceo/)].
- Peloton Personal Trainer "powered by Trainwell": $99.99 a month, iOS, US, "limited-access beta", needs All-Access or App+ [C].

### Inferences
- The two best-performing models pair a human face with a fixed cadence (Ladder's Sunday drop, creators' challenges); pure libraries decay.

### Gaps
- Alive's builder and headquarters, Centr's headquarters, Sweat's current chief executive: not found.

## 5. Brief profiles (B-list and added apps)

### Takeaway
The long tail splits into national creator brands that gross well at home, stale catalogues, and low-price planners that win search.

### Cited Findings
All [S] unless marked; prices US monthly / annual.

| App | Key facts |
|---|---|
| STNDRD | Chris Bumstead; gym bodybuilding; $19.99 / $119.99; #12 US, #5 AU and CA grossing; "150,000+ Members" [S listing] |
| The Body Coach | Joe Wicks; 39,800 GB ratings; #6 UK grossing (iOS), #7 (Play); new strength classes Nov 2026 |
| Kic / Move With Us | AU grossing #17 and #23; Move With Us logs weights and sells meal guides |
| CGX | Caroline Girvan; follow-along; $12.99 / $99.99; Play score 4.96; US grossing #100 |
| Built With Science+ | Algorithmic progression; $29.99 / $189; 7M-subscriber channel (N10) |
| Stronger by the Day | One barbell program; "25,000+ members" [C, [site](https://strongerbytheday.app/)]; "Smart Progress Tracking tools adjust your next workout" |
| Fitness Online | $6.99 / $59.99; top 10 for 17 iOS and 14 Play keywords; 9.6M Play installs |
| Bodybuilding.com | Rebuilt app; Play score 1.21; 12-month review average 1.4 [R] |
| Les Mills+ / Gymondo | Home video; Les Mills Base $14.99, Premium $29.99; Gymondo "over 1 million members" [C, [site](https://www2.gymondo.com/en/)] |
| ALO Wellness Club | "Always Free. No subscriptions"; 4,000+ classes |
| Keep Trainer / FITTR | 8.6M and 4.0M Play installs; Keep last updated Jun–Aug 2026; FITTR sells coach packs ($79.99) |
| Strength by Mari / Fitplan | Dormant: no iOS update since Oct 2023; one release in 12 months |
| MadFit / 28 by Sam Wood (evvr.) | MadFit lifetime $199.99; evvr. $39.99 / $199, 29,083 AU ratings |
| Added tier-1: V Shred, MARCHON, GymDone, MyFitCoach, Gymtone | V Shred 107,720 ratings, one-off bundles; MARCHON hybrid/HYROX blocks, UK #41; MyFitCoach DE #41; Gymtone 49,739 Play ratings five months after launch |

### Inferences
- Creator apps cluster where creators are local celebrities (UK, Australia); this is distribution a newcomer cannot buy but can partner with.

### Gaps
- Owners and financials for most B-list apps were not found; details in the dossier.

## 6. What do reviewers and users praise and criticise?

### Takeaway
Reviewers reward coaching and instruction; users reward the plan and results and punish price, billing, redesigns and bugs.

### Cited Findings
- Reviewers (N07): Future "best overall" on three lists, Caliber on four, SHRED on two, Ladder at Women's Health; NTC on 13 lists, usually as "best free". Criticisms: Future price and no live coaching; Caliber costly coaching and thin wearable sync; SHRED circuits in busy gyms; Ladder iOS-only and pricey; NTC "no advanced logging".
- BarBend scores Ladder's programming 5/5 but warns "someone new to weightlifting may struggle without feedback" [P, [BarBend](https://barbend.com/best-weightlifting-apps/)]; its Caliber review scores accountability and instruction 5 and price 3.5 [P, [review](https://barbend.com/caliber-fitness-app-review/)].
- Pooled US App Store reviews of the mined apps that are on both stores (n=7,017) [R]: 4–5★ themes — programs 28%, results 22%, content quality 17%, logging ease 15%; 1–2★ themes — price or paywall 40%, updates or redesign 38%, bugs 27%, billing or cancellation 22%.
- 12-month written-review averages, iOS US [R, `review_stats_programs_brand.csv`]: Ladder 4.79, BODi 4.74, Sweat 4.68, Playbook 4.36, Tonal 4.24, NTC 4.15, FitOn 3.76, Alive 3.72, Centr 3.62, SHRED 3.56, EvolveYou 3.25, Strength+ 3.05, Peloton 3.04, Bodybuilding.com 1.37.
- Ladder's praise is about people: coaching 43%, results 42%, plan 31% of 4–5★ reviews [R].
- Billing voices [R]: Alive — "Cancelled my membership right before the free trial ended and have now been charged two months in a row" (4 Aug 2026); EvolveYou — cancelling through Apple does not stop a web subscription (4 Feb 2026).
- Bodybuilding.com: "5 different buttons to press just to log a set" (19 May 2026) [R].
- Community (N06): program apps are almost absent from lifter forums; one woman "downloaded the app Caliber to help me figure out what to do".

### Inferences
- Enthusiast forums and program apps serve different people; the program buyer is a beginner or returner, often a woman, who wants direction.

### Gaps
- No review data for Caliber, Future, Trainwell, STNDRD or the smaller B-list apps; the review job was still running.

## 7. Where is the segment heading?

### Takeaway
Platforms are bundling plans and coaching, content brands are giving libraries away, and the surviving premium is a human face plus accountability, with nutrition and diagnostics bolted on.

### Cited Findings
- Bundling: Apple Gym Strength inside Fitness+ [P]; Strength+ free for Peloton members and on Android since 20 Aug 2026 [C/P, [9to5Google](https://9to5google.com/2026/08/20/peloton-strength-plus-android-app-release/)]; Fitness+ free for Anytime Fitness members [P].
- Free libraries: NTC, ALO ("Zero subscriptions"), FitOn; BODi added a free tier in Oct 2026 [S].
- Up-market coaching: Future's bloodwork and DEXA; Trainwell specialties in GLP-1 and menopause [C/S].
- Nutrition attach: Ladder Nutrition (Oct 2025) with AI food logging [P, [TechCrunch](https://techcrunch.com/2025/10/27/workout-app-ladder-launches-nutrition-tracking-experience/)]; meal plans at Centr, Move With Us, The Body Coach [S].
- AI is used at the edges: Tonal's Tia, SHRED's chat, Ladder's food log; Future cancelled its AI coach (N05, N08); STNDRD advertises "This is NOT AI-generated workouts" [S]; Caliber states that it uses no AI inside its app [C, [Caliber](https://caliberstrong.com/mcp/)].
- Strength is the stated growth priority at Peloton — "new and growing member acquisition opportunity" [P, [Athletech](https://athletechnews.com/peloton-ceo-strength-training-wellness-will-be-key-to-brands-growth/)] — and The Body Coach and Centr launched strength series [S/P].
- Release cadence: 10 of 17 deep-profile apps shipped 25 or more iOS releases in 12 months; NTC 4, Strength+ 5, FitOn 10 [S].
- New funnel-style entrants still scale: Gymtone reached 297,053 Play installs within five months [S].

### Inferences
- Generic plan generation is heading to zero marginal price on iOS; value moves to trust (who wrote it), accountability and execution quality in the gym.
- HYROX content is a low-cost way for program apps to refresh demand.

### Gaps
- General-release date for Apple's Gym Strength and usage of Strength+ are unknown.

## 8. What is left unserved, and what should a new entrant learn?

### Takeaway
No app in this segment combines a trusted program, fast flexible logging, individual progression, both phone platforms and fair billing.

### Cited Findings
- Android: Ladder absent; several creator and coach apps score 3.1–3.8 on Play (Alive 3.45, EvolveYou 3.72, MadFit 3.08, MARCHON 3.12) [S].
- Individual progression inside a coach-led program: Ladder's plans are written for the whole team, not per member [C, [llms.txt](https://www.joinladder.com/llms.txt)].
- Gym-floor flexibility: reorder and return (Sweat), custom exercises (Strength+), logging in video mode (Centr) [R/C].
- Men and mixed audiences: Ladder is 80% women and most creator apps target women; STNDRD shows male demand [C/S].
- Price between tracker and program: under $100 a year the gym options are Caliber Plus ($72), Apple's beta ($79.99) and low-end planners (Fitness Online and MyFitCoach at $59.99); coach-team and creator programs start at $99.99 [S].
- Billing trust and openness: only Caliber offers export and MCP [C].
- Displaced users: Bodybuilding.com's former BodyFit users and Strength by Mari's and Fitplan's subscribers [S/R].

### Inferences
- Avoid: a content library (free elsewhere), a bare plan generator (Apple), web-only billing tricks, a redesign that slows logging.
- Copy: Ladder's fixed weekly cadence and coach voice; Caliber's free logger and open data; Alive's pre-filled last weight; Stronger by the Day's adjusting targets.
- Differentiate: Android parity, per-user load targets inside human-written programs, out-of-order logging, and a neutral home for creators' programs (N09).

### Gaps
- No evidence here on willingness to pay for a hybrid tracker-plus-program at $60–$90 a year; test before committing.
