# ASO, user acquisition and growth playbooks: gym and strength-training apps

As of 11 December 2026. Labels: **[C]** company-stated; **[T]** third-party estimate or benchmark (source named); **[O]** own measurement from store or site pages fetched 11 Dec 2026; **[I]** own inference. Access note: the shared web-search budget ran out after ten queries, so sourcing relied on fetching known vendor pages, store listings, sitemaps and one podcast feed. Overflow tables are in `/home/user/Workout-app/research_data/Gym workout apps store research/aso/`.

## Key findings

1. The category is mature and concentrated. Health & Fitness downloads grew 0.8% in 2025 (3.96B) while in-app revenue grew 13% ($4.5B) [T, [Sensor Tower via MMR](https://mobilemarketingreads.com/?p=50285), Mar 2026]; the top 10% of apps take 92.6% of subscription revenue [T, [Adapty](https://adapty.io/blog/health-fitness-app-subscription-benchmarks/), Mar 2026].
2. No public source gives current store search volume for "gym log", "weight lifting", "workout planner" or "ai workout". The available figures are vendor estimates: "workout" popularity 69 and difficulty 80 [T, [RespectASO](https://respectaso.com/aso/category/health-fitness/), Oct 2026], "workout tracker" difficulty 72 [T, [Sonar](https://trysonar.app/aso-guides/health-fitness/ios), 2026]. Observed rankings show Strong, Hevy and Fitbod holding the core gym terms, with openings only in long-tail phrases [O].
3. Listings follow one formula: brand first, then generic keywords filling the 30-character title and subtitle. All 16 leaders do this [O].
4. Apple Ads is costly per tap but converts best downstream: Health & Fitness median cost per install $3.77 with the lowest tap-to-install rate of 22 categories (50.3%) [T, [AppTweak](https://www.apptweak.com/en/aso-blog/apple-ads-benchmarks), US, 2025], yet the highest install-to-paid rate (7.8%) [T, [Adapty](https://adapty.io/blog/apple-ads-install-to-paid-rate-benchmarks/), Jul 2026].
5. Meta is the default paid channel. One fitness-app test put Meta cost per install at $4.77 against TikTok's $30.50 [practitioner, [RevenueCat](https://www.revenuecat.com/blog/growth/when-to-give-up-a-paid-channel), Oct 2026]. No category-level Meta, TikTok or Google benchmark was found.
6. Quiz-funnel publishers buy paid social into web funnels at a scale no tracker matches: muscle-booster.io drew 4.6M visits in November 2026, 47% from paid social [T, [Similarweb](https://www.similarweb.com/website/muscle-booster.io/)]; BetterMe ran about 687K ad creatives in a year [T, [FunnelFox](https://blog.funnelfox.com/scaling-web2app-funnels-trends-data-patterns/), May 2026].
7. Three growth engines recur: social graph plus search (Hevy), coach content recycled into paid ads and a web quiz (Ladder), and paid creator armies (Cal AI).
8. Long-tail web content is a defensible asset for trackers: JEFIT exposes 33,143 sitemap URLs, Boostcamp 1,931, Hevy 523 [O]. One fitness publisher reports search traffic falling as AI answers grow [C, [Sub Club](https://subclub.com/episode/scaling-meta-ads-from-zero-to-100k-a-month-ethan-ethier-built-with-science), Sep 2026].
9. Store featuring is reused as creative: 12 of 16 apps put a laurel or user count on the first two screenshots; one uses a preview video [O].
10. Localisation separates global from US-only players: Hevy localises keywords in German, Portuguese and Japanese; Ladder, Boostcamp, Caliber and Centr list English only [O].
11. Apple tightened enforcement in 2026: rating prompts in onboarding are being rejected [[RevenueCat](https://www.revenuecat.com/blog/engineering/dont-prompt-ratings-during-onboarding), Jun 2026], Cal AI was briefly removed over paywall tactics [[TechCrunch](https://techcrunch.com/2026/04/21/apples-cal-ai-crackdown-signals-its-still-policing-the-app-store/), Apr 2026], and search results gained a second ad slot from March [[Adapty](https://adapty.io/blog/in-app-events-protect-organic-apple-search-ads/)].
12. Retention evidence from the leaders is qualitative. Quantified effects come only from analogues such as Duolingo and Strava.
13. Practitioners describe mainstream fitness web funnels and Meta as crowded, and organic short video, creators, niche audiences and lower-competition countries as open [[FunnelFox recap](https://blog.funnelfox.com/health-fitness-app-growth-playbook-expert-talk-recap/), Oct 2025].

## 1. Keyword landscape

### Takeaway
Head terms are generic and crowded rather than brand-owned, vendor difficulty scores sit between 72 and 84 out of 100, and demand peaks from the last week of December through January. Reliable volume data for the target long-tail terms is not public.

### Cited findings
- US App Store, 6 Oct 2026 [T, [RespectASO](https://respectaso.com/aso/category/health-fitness/), own model on a 1-100 scale]: "fitness" popularity 72, difficulty 84; "workout" 69/80, with 6 of the top 10 apps using the word in their name; "home workout" 63/75; "build muscle" 44/45, with none of the top 10 using it; "workout plan for beginners" 32/43.
- [Sonar](https://trysonar.app/aso-guides/health-fitness/ios) difficulty, US iOS, 2026 (date and method not stated) [T]: "workout tracker" 72, "gym workout planner" 76, "push up counter" 36.
- [AppTweak](https://www.apptweak.com/en/aso-blog/most-downloaded-fitness-and-workouts-apps) volume scores, Jan-Oct 2022 [T, dated]: fitness 63, workout 60, gym 47, home workout 46; the segment is "not dominated by big brand names".
- Brand terms drive 49% of US App Store search traffic across all categories (data about 2022) [T, [AppTweak](https://www.apptweak.com/en/aso-blog/brand-vs-generic-breakdown-in-app-store-search)].
- AI terms: 28% of Health & Fitness apps bid on AI-themed keywords, up from 19% in Q4 2024, and listings average 8 AI-related keywords [T, [Sensor Tower via MMR](https://mobilemarketingreads.com/?p=50285), 2 Mar 2026]. In a 41-app gym and strength corpus, 11 carry "AI" in title or subtitle [O, `ios_title_subtitle_corpus_us_2026-12-11.csv`].
- The same corpus shows which words are saturated: "gym" in 32 listings, "workout" 31, "fitness" 23, "planner" 22, "tracker" 20, "log" 11 [O].
- Who ranks, US App Store organic results, 11 Dec 2026 [O, project dataset `ios/ios_keyword_top10.csv` in the same research_data folder, summarised in `ios_target_keyword_top5_us_2026-12-11.csv`]: Strong is first and Hevy second for "workout tracker", "gym tracker" and "gym log"; Fitbod is in the top 10 for 17 of 18 generic terms checked, Hevy and Strong for 11 each. Fitbod and Home Workout are the only workout apps among the ten most visible US category apps of 2025 [T, [MobileAction](https://www.mobileaction.co/report/2026-aso-report/top-ranked-apps-by-aso-visibility-3/)]. Head terms ("workout", "gym", "workout tracker") have no top-10 app under 100 ratings; long-tail terms do ("progressive overload" 7 of 10, "ai personal trainer" 4, "gym log" 3). On brand queries the brand ranks first and rivals second ("hevy" returns Strong, "jefit" returns Hevy, "boostcamp" returns Fitbod).
- Seasonality: many top apps peaked in the last week of December 2025 [T, [ASOWorld](https://asoworld.com/en/blog/new-year-2027-aso-plan-for-health-fitness-apps-a-6-week-ratings-and-keyword-schedule/) citing Sensor Tower, Nov 2026]. January 2025 downloads were the highest January since 2022 and January in-app revenue hit $385M, up 10% [T, [Sensor Tower](https://sensortower.com/blog/state-of-mobile-health-and-fitness-in-2025), Feb 2025]. Google searches for "fitness" rise 23% on average from December to January, and January 2026 was the highest point since 2022 [T, [Surfshark](https://surfshark.com/research/chart/ai-fitness), 7 Apr 2026]. Category refund rates jump 20% in January, peaking at 2.4% in week three [T, [RevenueCat](https://www.revenuecat.com/blog/growth/how-to-tackle-new-year-subscription-churn), Dec 2024].

### Inferences
- Head terms are held by apps with tens or hundreds of thousands of ratings; an entrant can reach the top 10 only on exact-match long-tail phrases at first (Iron, with 401 ratings, is eighth for "workout tracker") [I].
- "AI" terms are crowded with near-identical new titles but still led by Fitbod and Zing [I].

### Gaps
- Apple Search Ads popularity scores and any Google Play volumes for the target terms: not found. AppGoblin's keyword pages returned HTTP 402 and 500.
- Brand share of search within Health & Fitness: not found.
- Full table: `keyword_landscape.csv`.

## 2. Listing conventions

### Takeaway
Leaders differ little on metadata and compete on proof: laurels, rating counts and seasonal in-app events. Preview videos are rare and localisation depth varies widely.

### Cited findings
- Titles and subtitles [O, `ios_listing_snapshot_us_2026-12-11.csv`]: "Hevy - Workout Tracker Gym Log" with "Weight Lifting Routine Planner"; "Strong Workout Tracker Gym Log" with "Strength Training Planner"; "Gravl: AI Personal Trainer" with "Progressive Overload Tracker". Median title 28.5 characters, subtitle 27.5; Hevy, Strong and JEFIT repeat no word across the two fields.
- Google Play [O, `google_play_listing_snapshot_us_2026-12-11.csv`]: median short description 77.5 of 80 characters, for example Hevy's "Gym Log & Workout Tracker | Fitness Journal, Training & Weight Lifting Planner". Play ratings sit at least 0.2 below the US iOS rating for 8 of 14 apps (Strong 4.28 against 4.9).
- Screenshots and icons [O, `screenshot_icon_teardown.md`]: 12 of 16 show a laurel or user count early (Hevy "Apps We Love", Ladder "App of the Year 2025 Finalist", Fitbod "Editor's Choice, 274,000+ Reviews"); captions run two to five words; 7 use dark backgrounds; 8 icons are dark with a single flat glyph. Only Strong has a preview video; most top-grossing category apps also skipped video in 2021 [T, [SplitMetrics](https://splitmetrics.com/blog/top-health-fitness-apps-trends/)].
- In-app events live on 11 Dec 2026 [O]: JEFIT "Your 2026 Training Recap", Fitbod "Exercise Drop: 54 New Moves", Sweat "4-Week Sweat Challenge", Muscle Booster "Protect Your Progress", Runna "Sleigh Your 2027 Goals". In an App Store web search for "gym workout", 4 of the 10 app results were returned as in-app event results [O, project dataset `ios/ios_web_search_check.csv`]. Across the top 1,000 US apps, 38% ran more than five events in 2025 [T, [AppTweak](https://www.apptweak.com/en/aso-blog/aso-app-store-trends-benchmarks-report), Jul 2026].
- Custom product pages: Apple allows 70 per app and lets keywords be assigned so a page appears in search [[Apple](https://developer.apple.com/app-store/custom-product-pages/), fetched 11 Dec 2026]. Health & Fitness advertisers used 6.8 a year on average and 61% of all apps used none [T, AppTweak, same report]. Keyword-matched pages produced 23% more downloads at equal spend [T, [Adapty](https://adapty.io/blog/do-apple-ads-custom-product-pages-work/), Jul 2026].
- Localisation [O, `ios_localisation_check_us_de_br_jp_2026-12-11.csv`]: languages listed range from 35 (BetterMe) and 16 (Hevy) to one (Ladder, Boostcamp, Caliber, Centr). Hevy and Muscle Booster localise titles in Germany, Brazil and Japan; Ladder has no localised subtitle and 746 German ratings against 233,436 in the US.
- Ratings: Apple permits three prompts per 365 days, after a completed task [[Apple](https://developer.apple.com/app-store/ratings-and-reviews/)]; by June 2026 it had begun rejecting apps that prompt during onboarding, under guideline 5.6.3 [[RevenueCat](https://www.revenuecat.com/blog/engineering/dont-prompt-ratings-during-onboarding), 18 Jun 2026]. The set sits between 4.5 and 5.0 on iOS [O].
- Platform changes: a second search ad slot, global from 17 March 2026 [[Adapty](https://adapty.io/blog/in-app-events-protect-organic-apple-search-ads/), 9 Mar 2026]; product page headers and search-result creative announced at WWDC 2026 [[SplitMetrics](https://splitmetrics.com/blog/wwdc-2026-what-latest-changes-mean-for-you/), 29 Jun 2026].

### Inferences
- Metadata alone will not differentiate a new entrant; rating volume, proof badges and events carry conversion [I].

### Gaps
- Per-app custom product page use and rating-prompt timing are not observable from outside. Recent fitness-specific teardown articles: not found.

## 3. Paid acquisition benchmarks and web-to-app buying

### Takeaway
Search ads cost about $3 to $4 per install in this category and, across categories, convert to paid at about twice the rate of other paid channels. Meta dominates social spend. The quiz-funnel publishers win on creative volume and web checkout, not on store tactics.

### Cited findings
- Apple Ads, US, 2025, Health & Fitness medians [T, [AppTweak](https://www.apptweak.com/en/aso-blog/apple-ads-benchmarks), 19 Aug 2026]: cost per tap $1.68, cost per install $3.77, tap-to-install 50.3%, tap-through 7.5%.
- Fitness & Workouts niche [T, [Adapty](https://adapty.io/blog/apple-ads-benchmarks-2026/), Jul 2026; geography not stated]: cost per tap $1.60, cost per download $3.20, conversion 49.95%. Install-to-paid for US Health & Fitness apps is 7.80% [T, [Adapty](https://adapty.io/blog/apple-ads-install-to-paid-rate-benchmarks/)]; across categories Apple Ads converts 1.92% to paid against 0.91% for other paid channels [T, [Adapty](https://adapty.io/apple-ads-for-subscription-apps/)].
- Category funnel, 2025 [T, [RevenueCat](https://www.revenuecat.com/state-of-subscription-apps-2026/)]: download-to-trial 6.9%; trial-to-paid median 37.7%, top quartile above 51.4%; download-to-paid by day 35 median 2.9%, top quartile above 6.2%.
- Meta against TikTok, one fitness app, 30-day test [practitioner, [RevenueCat](https://www.revenuecat.com/blog/growth/when-to-give-up-a-paid-channel), 12 Oct 2026]: cost per install $4.77 on Meta and $30.50 on TikTok; Meta CPM $7-8 against $2-3 on YouTube Shorts.
- Built With Science sends about 90% of paid traffic to a web quiz; cold Meta traffic converts trial-to-paid at about 25% against 35-40% from its YouTube audience [C, [Sub Club](https://subclub.com/episode/scaling-meta-ads-from-zero-to-100k-a-month-ethan-ethier-built-with-science), 2 Sep 2026].
- Funnel publishers [T, Similarweb, Nov 2026, `web_presence_estimates.csv`]: [muscle-booster.io](https://www.similarweb.com/website/muscle-booster.io/) 4.6M visits, 46.98% paid social; [betterme.world](https://www.similarweb.com/website/betterme.world/) 3.8M, 35.56% paid social; [madmuscles.com](https://www.similarweb.com/website/madmuscles.com/) (AMO Apps) 653.1K, 44.24% display. Welltech states 27M subscriptions [C, [welltech.com](https://welltech.com/)].
- BetterMe creative [T, [FunnelFox](https://blog.funnelfox.com/betterme-web2app-ads-analysis/), Apr 2025]: 75,000+ Meta creatives in 90 days, 500-1,000 per funnel per month, about 1.5% reaching 100k impressions. Annual volume 687K, Simple 161K, Mad Muscles 160K [T, [FunnelFox](https://blog.funnelfox.com/scaling-web2app-funnels-trends-data-patterns/), 7 May 2026].
- Creative practice: time-bound hooks ("Starting Monday"), user-style video, AI voiceovers (same analysis); Runna produces 400 AI-assisted variations a month [T, [FunnelFox recap](https://blog.funnelfox.com/health-fitness-app-growth-playbook-expert-talk-recap/), Oct 2025]; clickbait raised trial starts and cut trial-to-paid at Built With Science [C].
- Network mix: Instagram and Facebook took 25% and 22% of US ad spend for a fitness-app cohort in 2024 [T, [Sensor Tower](https://sensortower.com/blog/ai-features-strengthen-fitness-apps), Sep 2024].
- Creators: a minimum network costs $15-20K a month [T, [Adapty](https://adapty.io/blog/creators-vs-paid-ads-for-subscription-apps/), Jul 2026]. Cal AI pays $10 per affiliate sale and signs only creators whose cost per thousand views is below its revenue per thousand [C, [Sub Club](https://subclub.com/episode/how-cal-ai-turned-creators-into-a-growth-machine-jake-castillo-cal-ai), 14 Oct 2026].

### Inferences
- Cost per paying subscriber through Apple Ads is roughly $41 to $48 ($3.20-$3.77 divided by 7.8%) [I]. Hevy's Pro plan costs about $24 a year [T, [Starter Story](https://www.starterstory.com/hevy-breakdown), Nov 2024], so low-priced trackers cannot recover that in year one, whereas Ladder at $179.99 can.
- Store-intelligence revenue estimates undercount funnel publishers; one fitness and nutrition app showed $2,000 a month in Sensor Tower against $10M actual [T, [FunnelFox](https://blog.funnelfox.com/scaling-web2app-funnels-trends-data-patterns/), May 2026, unnamed app].

### Gaps
- Category benchmarks for Meta, TikTok and Google App Campaigns, and cost per trial: not found (Liftoff, AppsFlyer, Adjust, Business of Apps pages gated or blocked). Transformation-claim policy write-ups: not found. Full table: `paid_benchmarks.csv`.

## 4. Growth case studies

### Takeaway
Evidence is strong for Hevy, Ladder, Fitbod, Runna and Cal AI, partial for the funnel publishers, and thin for Strong, JEFIT, Caliber, Future, Zing, Centr and Gymshark. The 76-row log with every URL is `growth_case_study_log.csv`.

### Cited findings
- **Hevy**: about 2M downloads on roughly $15k of ads, growth from follow-graph loops and store algorithms [C, [RevenueCat](https://www.revenuecat.com/blog/growth/guillem-ros-hevy-podcast), Jun 2023]; early ASO meant copying competitors' keywords [C, [Sub Club](https://subclub.com/episode/cultivating-organic-growth-with-viral-loops-guillem-ros-salvador-hevy)]; "more than 18 million athletes" today [C, [hevyapp.com](https://www.hevyapp.com/)]; US top-free rank 25 [O].
- **Ladder**: revenue-share micro-influencers, then organic TikTok to find winners, then paid TikTok into a web quiz [C, [Sub Club](https://subclub.com/episode/how-ladder-cracked-tiktok-and-grew-500-greg-stewart-ladder), Nov 2023]; grew 500% in 2023 [C, [RevenueCat](https://www.revenuecat.com/blog/growth/sub-club-podcast-greg-stewart-ladder-fitness-app-growth)]; $105M round including $90M for go-to-market [[TechCrunch](https://techcrunch.com/2024/12/05/fitness-startup-ladder-comes-after-peloton-for-allegedly-copying-their-app/), Dec 2024]; 300,000+ paid members [C, [TechCrunch](https://techcrunch.com/2025/10/27/workout-app-ladder-launches-nutrition-tracking-experience/), Oct 2025]; App of the Year finalist [[Apple](https://www.apple.com/newsroom/2025/11/apple-announces-finalists-for-the-2025-app-store-awards/)]; US top-free rank 7 [O].
- **Fitbod**: profitable at $20M ARR on word of mouth, referrals and paid as "an accelerant" [C, [Sub Club](https://subclub.com/episode/product-lessons-from-a-profitable-20m-arr-subscription-app-jesse-venticinque-fitbod), May 2023].
- **Boostcamp**: a Reddit post "gained thousands of users overnight"; a library of coach programmes [C, [about page](https://www.boostcamp.app/about)].
- **Gravl**: paid creator programme where Gravl edits creators' raw clips; one creator produced 410K views in five weeks [C, [gravl.ai](https://www.gravl.ai/creators)].
- **Runna**: subscriptions grew 30x during 2023; refocusing Apple Search Ads raised US trial conversion 56% [C, [RevenueCat](https://www.revenuecat.com/customers/runna)]; acquired by Strava in April 2025 [[TechCrunch](https://techcrunch.com/2025/05/22/strava-is-buying-up-athletic-training-apps-first-runna-and-now-the-breakaway/)].
- **Cal AI**: 15M+ downloads, 50-70 influencers posting daily at peak [C, [Sub Club](https://subclub.com/episode/how-cal-ai-turned-creators-into-a-growth-machine-jake-castillo-cal-ai), Oct 2026]; over $30M revenue in two years and a March 2026 sale to MyFitnessPal [[TechCrunch](https://techcrunch.com/2026/10/15/when-it-came-to-cal-ais-viral-success-a-small-army-of-influencers-paid-off/)]; briefly removed by Apple in April 2026 [[TechCrunch](https://techcrunch.com/2026/04/21/apples-cal-ai-crackdown-signals-its-still-policing-the-app-store/)].
- **Muscle Booster, BetterMe**: paid social into web funnels; figures and sources in section 3.
- **Sweat, Freeletics, Gymshark**: audience-led; Sweat's founder had 12.5M Instagram followers in 2016, Freeletics launched from a YouTube video, Gymshark paid 125 influencers in 2020 [tertiary, Wikipedia: [Itsines](https://en.wikipedia.org/wiki/Kayla_Itsines), [Freeletics](https://en.wikipedia.org/wiki/Freeletics), [Gymshark](https://en.wikipedia.org/wiki/Gymshark)]. Gymshark's app page now describes a shopping app only [O, [gymshark.com](https://www.gymshark.com/pages/gymshark-app)].
- **Centr**: equipment sales, official HYROX competition equipment and sales to gyms sit alongside the app [O, [centr.com](https://centr.com/)].
- **Future, Zing**: Future now sells health coaching from $179 a month [C, [future.co](https://www.future.co/)] and lists as "Future: Health Coaching" with 10,862 US ratings [O]; zing.coach redirects to a business offer for gyms [O, [partner.zing.coach](https://partner.zing.coach/)].

### Inferences
- Ladder's 300,000 members at list price imply revenue above $50M a year [I].
- Company user counts differ between website, screenshots and store copy (Strong shows 5M, 3M and 1.2M), so treat them as approximate [O].

### Gaps
- Strong, JEFIT, Caliber, Future, Centr: founder accounts and channel data not found. Zing funding, Sweat ownership history and Gymshark training app status: not verified.

## 5. Retention and engagement mechanics

### Takeaway
Leaders ship the same toolkit, but none publishes impact figures; treat the mechanics as table stakes rather than proven levers.

### Cited findings
- Hevy documents a social feed, friend leaderboards, live personal-record alerts, Live Activity, widgets, a monthly report and a December year in review [C, [feature pages](https://www.hevyapp.com/features/social-features/)]; no impact data.
- Ladder: team chats drive consistency; trial users completing two workouts convert far more; a journal and widget reinforce habit [C, Sub Club episodes of Nov 2023, [Mar 2025](https://subclub.com/episode/how-to-use-segmentation-to-maximize-ltv-greg-stewart-ladder) and Mar 2026].
- Built With Science: about 15% of trial starts add a discounted "Gym Buddy" [C, [Sub Club](https://subclub.com/episode/scaling-meta-ads-from-zero-to-100k-a-month-ethan-ethier-built-with-science), Sep 2026].
- Analogues: Duolingo leaderboards raised learning time 17%, and users with seven-day streaks grew to over half of daily users [C, [Lenny's Newsletter](https://www.lennysnewsletter.com/p/how-duolingo-reignited-user-growth), Feb 2023]; Strava users open the app 35+ times a month against under 15 for rivals [T, [Sensor Tower](https://sensortower.com/blog/beyond-workouts-stravas-social-transformation-of-fitness-tracking), Sep 2023].
- "Not enough usage" is 26-40% of cancellation reasons by category; one practitioner argues badges and streaks often fail in behaviour-change apps [T, [RevenueCat](https://www.revenuecat.com/blog/growth/not-enough-usage-churn), 22 Sep 2026].

### Gaps
- Measured effects of streaks, widgets, Live Activities, wearables or year-in-review in workout apps: not found. Table, including Apple retention-message benchmarks: `retention_mechanics_evidence.csv`.

## 6. Web presence

### Takeaway
Trackers earn most site traffic from organic search on brand and exercise queries; funnel publishers' sites are paid landing surfaces.

### Cited findings
- Monthly visits and leading channel, November 2026 [T, Similarweb, `web_presence_estimates.csv`]: Runna 1.7M (search 41.64%); [Hevy](https://www.similarweb.com/website/hevyapp.com/) 792.8K (search 73.41%); [Fitbod](https://www.similarweb.com/website/fitbod.me/) 556.9K (search 55.86%); [Ladder](https://www.similarweb.com/website/joinladder.com/) 505.9K (search 29.33%, paid social third); Boostcamp 258.3K (direct 36.95%); JEFIT 216.1K; Strong 72.6K; Gravl 57.6K; ten more sites in the CSV.
- Ranking pages [T, Semrush, Oct 2026]: [Hevy](https://www.semrush.com/website/hevyapp.com/overview/) ranks third for "best workout apps" (201,000 monthly searches); [Fitbod](https://www.semrush.com/website/fitbod.me/overview/) first for "core workouts" (27,100); [JEFIT](https://www.semrush.com/website/jefit.com/overview/) seventh for "gastrocnemius" (49,500).
- Content footprint [O, `website_sitemap_url_counts.csv`]: JEFIT 18,451 routine and 12,537 community pages; Boostcamp 1,240 user and 321 coach pages plus "best", "vs" and "alternatives" pages; Hevy 125 exercise pages, 23 keyword landing pages and 9 competitor comparisons; Runna 101 pace-chart pages; Ladder 28 URLs; Strong 5.
- Reddit is the top social referrer for Hevy, Boostcamp, Strong and Caliber [T, Similarweb, same CSV].

### Gaps
- Top landing pages by traffic need a paid tool; fitbod.me's sitemap was blocked.

## 7. Saturated and open channels for a 2027 entrant

### Takeaway
Practitioners say channels are rarely exhausted but formats are. Generic keywords, Meta quiz funnels for mainstream fitness and paid TikTok look hardest; creators, organic short video, localisation and community seeding look most accessible.

### Cited findings
- Saturated: "Running separate web funnels for different user goals isn't a trend anymore"; BetterMe dominates Pilates, walking and calisthenics funnels [Kirill Makarov, [FunnelFox recap](https://blog.funnelfox.com/health-fitness-app-growth-playbook-expert-talk-recap/), Oct 2025]. New funnels rose 33% in a year [T, [FunnelFox](https://blog.funnelfox.com/scaling-web2app-funnels-trends-data-patterns/), May 2026]. Subscription app launches rose 31% in 2025 while median revenue per new app fell 22% [T, [Adapty](https://adapty.io/blog/health-fitness-app-subscription-benchmarks/), Mar 2026, all categories].
- Open: TikTok, Shorts and user-generated video "still offer room"; lower-tier countries; niche audiences (same recap). Fitness is the largest creator niche with few competing sponsors, though creator prices are rising [C, Cal AI, [Sub Club](https://subclub.com/episode/how-cal-ai-turned-creators-into-a-growth-machine-jake-castillo-cal-ai), Oct 2026].
- Counterpoint: "What teams usually exhaust is their strategy" [Jessica Gotti, Bend, [FunnelFox](https://blog.funnelfox.com/paid-ua-saturation/), 20 May 2026].
- Search-led content is weakening: Built With Science saw it fall from 30-40% of traffic [C, [Sub Club](https://subclub.com/episode/scaling-meta-ads-from-zero-to-100k-a-month-ethan-ethier-built-with-science), Sep 2026].
- Featuring is a spike: App of the Year lifted Tiimo's downloads about 68 times, with weaker-converting users [C, [RevenueCat](https://www.revenuecat.com/blog/growth/tiimo-app-of-the-year), 2026].
- Paid lifts organic rank only while spend continues [T, [RevenueCat](https://www.revenuecat.com/blog/growth/how-paid-campaigns-affect-your-apps-organic-traffic), Jan 2025].

### Inferences
- A low-priced tracker should plan on organic loops, Reddit seeding, localisation and Apple Ads on exact-match terms; a higher-priced coaching app can fund creators and a web quiz [I].

### Gaps
- No practitioner source addressed gym-chain or coach partnerships, Discord, or 2027 specifically.
