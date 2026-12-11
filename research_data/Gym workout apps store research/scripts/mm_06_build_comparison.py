#!/usr/bin/env python3
"""Build DATA/profiles/massmarket_publishers_comparison.csv — one row per publisher and flagship app.

Store columns are read from the project datasets and from the tables written by mm_04_build_tables.py
(all store-reported, 11 Dec 2026).  The research columns (ownership, monetisation, funnel, revenue,
reputation / legal status) are hand-entered below from the sources named in each cell; labels:
[SR] store-reported, [CS] company-stated, [3P: name] third-party estimate, [REP] press-reported,
[O] own observation of a public page, [INF] own inference.  "not found" means searched and not verified.
"""
import csv
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mm_config import DATA_DIR, OUT_DIR  # noqa: E402


def read(rel):
    with open(os.path.join(DATA_DIR, rel), newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


gp_port = {r["app_id"]: r for r in read("profiles/massmarket_portfolio_google_play.csv")}
ios_port = {r["app_id"]: r for r in read("profiles/massmarket_portfolio_app_store.csv")}
pages = {r["app_id"]: r for r in read("profiles/massmarket_flagship_app_store_pages.csv") if r["storefront"] == "us"}
summary = read("profiles/massmarket_portfolio_summary.csv")
kw = {(r["store"], r["country"], r["app_id"]): r for r in read("profiles/massmarket_gym_keyword_summary.csv")}
gp_master = {r["app_id"]: r for r in read("android/gp_apps_master.csv")}
gp_uni = {r["app_id"]: r for r in read("android/gp_universe.csv")}
ios_master = {r["app_id"]: r for r in read("ios/ios_apps_master.csv")}
ios_uni = {r["app_id"]: r for r in read("ios/ios_universe.csv")}
feat = {}
for r in read("profiles/massmarket_gym_feature_claims.csv"):
    feat[(r["store"], r["listing_id"])] = r["gym_tool_score_0_8"]

# ---------------------------------------------------------------------------------------------
# publisher-level research facts
# ---------------------------------------------------------------------------------------------
PUB = {
    "leap": dict(
        publisher="Leap Fitness Group (Play) / Leap Health Fitness Limited (App Store)",
        ownership="Private; owner not found. Site: 'Leap Apps', '(c) 2023 Leap Apps Group' [CS]. AppMagic chart on Statista labels the publisher 'Simple Design (previously Leap Fitness Group)' [3P, search snippet; page returned 403]. Shares the package prefix com.popularapp and mirrored product lines with Simple Design Ltd.; several Leap Health listings give abishkking.com as seller URL [SR] -> sister accounts [INF]",
        hq="Hong Kong [SR: Play developer country]", headcount="not found",
        monetisation="Android: ads plus IAP (43 of 46 Play apps contain ads, 34 offer IAP) [SR]. iOS: subscription, monthly 9.99-14.99, annual 23.99-69.99 (seven annual price points on Home Workout), 'Remove ads' 5.99 on Six Pack / Lose Weight [SR]; 7-day trial on annual [3P: Hevy comparison, note 04]",
        web_funnel="none found; leap.app is a brochure site linking to Google Play [CS]",
        acquisition="Store search and cross-promotion inside a 46-app portfolio of keyword-titled variants [INF from store data]",
        revenue_company="not found",
        revenue_estimate="Home Workout: USD 100K/month App Store band, 100K+ downloads/month [3P: Adapty library, Dec 2026]; 27.0M downloads worldwide in 2025, -16.7% [3P: AppTweak, note 03]",
        reputation_legal="No regulator or court action found. Six lead Play apps score 4.82-4.93 with one-star shares of 0.7-2.1% [SR]",
        sources="https://play.google.com/store/apps/developer?id=Leap+Fitness+Group ; https://apps.apple.com/us/developer/id1687598595 ; https://leap.app/ ; https://www.statista.com/statistics/1268215/top-grossing-leap-fitness-group-apps-worldwide/ ; notes 03, 04"),
    "welltech": dict(
        publisher="Welltech (WELLTECH APPS LIMITED)",
        ownership="Private; no outside funding found [note 05]",
        hq="Limassol, Cyprus; offices Kyiv, Warsaw, Barcelona [3P: DOU]", headcount="'500+ wellmakers' [CS]; 200-800 specialists [3P: DOU]; about 80 cut on 7 Mar 2025 [REP: DOU]",
        monetisation="Hard paywall: 'Further use requires a subscription' [SR]. iOS IAP Muscle Booster 1 month 14.99-24.99, 3 months 29.99-39.99, 1 year 59.99; FitCoach 1 week 9.99-14.99, lifetime 29.99; Yoga-Go 'Forever' 149.99 [SR]. Play IAP up to 129.99-139.99; no ads on any of its 10 Play apps [SR]",
        web_funnel="plan.muscle-booster.io: React quiz app loading Meta Pixel, PayPal, timer and consent modules [O]; muscle-booster.io 4.6M visits Nov 2026, 46.98% paid social [3P: Similarweb, note 10]; yoga-go.io 706K visits, display 34.17% [3P: Similarweb]; welltech.com pop-up 'personal workout plan for 73% off' [CS]",
        acquisition="Paid social and display into web quiz funnels with web checkout; the app is the fulfilment surface [INF from traffic mix]",
        revenue_company="'27M subscriptions' across its apps (cumulative or active not stated) [CS]",
        revenue_estimate="App Store bands: Muscle Booster 100K, WalkFit 100K, FitCoach 50K USD/month [3P: Adapty library]; web billing not included",
        reputation_legal="No regulator or court action found (ASA search: no result; one class-action search: none). Trustpilot muscle-booster.io 4.3 from 8,897 reviews, 13% one-star, replies to 99% of negative reviews; welltech.com 2.3 from 7 reviews [3P: Trustpilot, 11 Dec 2026]",
        sources="https://welltech.com/ ; https://plan.muscle-booster.io/ ; https://www.similarweb.com/website/yoga-go.io/ ; https://www.trustpilot.com/review/muscle-booster.io ; https://jobs.dou.ua/companies/welltech/ ; notes 04, 05, 10"),
    "betterme": dict(
        publisher="BetterMe (BetterMe Limited)",
        ownership="Private. Founded 2017 in Kyiv by Victoria Repa; Genesis invested USD 5M at the start and BetterMe separated operationally in 2019; beneficial owner reported as BetterMe Business Holdings Corp (BVI); Horizon Capital and Genesis on the board [REP: Forbes Ukraine, 20 Dec 2022, partly citing BetterMe PR]",
        hq="Paphos, Cyprus and Kyiv [3P: Wikipedia, DOU]", headcount="800 [3P: WomenTech 2025 via Wikipedia]; about 989 [3P: Revelio Labs, Mar 2026, note 05]; 227 in Dec 2022 [REP: Forbes Ukraine]",
        monetisation="Subscription with paid trials and weekly plans. iOS IAP: weekly 9.99, monthly 6.99-19.99, annual 19.99-29.99, 'Fat Loss Program. 3 days trial' 9.99, 41.99 item [SR]. Play IAP 0.99-179.99, no ads [SR]. Web: weekly, 4-week, 12-week, yearly periods and paid trials [CS terms, note 04]. Also sells apparel, equipment, a band and corporate programmes [CS]",
        web_funnel="quiz.betterme.world flows per programme (calisthenics, home pilates, gym, chair yoga) [CS]; 12 core funnel topics, each 10-50+ flows, 500-1,000 creatives per flow per month, about 1.5% reach 100k impressions [3P: FunnelFox, Apr 2025]; 687K creatives a year [3P: FunnelFox, May 2026]; betterme.world 3.8M visits Nov 2026, 35.56% paid social [3P: Similarweb, note 10]",
        acquisition="Meta-led paid social at very high creative volume into goal-specific web funnels; about 58% of creatives in English [3P: FunnelFox, Apr 2025]",
        revenue_company="Revenue above USD 100M in 2021 [founder, via Forbes Ukraine]; 720,000 paid subscribers and 110M+ downloads in Dec 2022 [CS via Forbes Ukraine]",
        revenue_estimate="USD 80M annual revenue [3P: Sifted, Sep 2022, via Forbes Ukraine]; about 1M USD/month and 100K downloads on the App Store, Oct 2026 [3P: Adapty library]",
        reputation_legal="UK ASA ruling upheld on 19 Jun 2024 against BetterMe Ltd (paid TikTok ad, misleading physique claim); one informally resolved case 20 Dec 2023. No class action found in one search; terms carry arbitration and class waiver. Trustpilot 4.5 from 119,214 reviews, 9% one-star [note 05]",
        sources="https://forbes.ua/innovations/independentme-viktoriya-repa-pid-krilom-genesis-pobuduvala-odin-z-nayvidomishikh-startapiv-ukraini-chi-zmozhe-vona-dotyagnuti-yogo-do-statusu-edinoroga-20122022-10571 ; https://www.asa.org.uk/rulings/betterme-ltd-a24-1238625-betterme-ltd.html ; https://betterme.world/ ; https://blog.funnelfox.com/betterme-web2app-ads-analysis/ ; https://adapty.io/paywall-library/betterme/ ; notes 04, 05, 10"),
    "amo": dict(
        publisher="AMO / AmoApps (MadMuscles, Harna, Unimeal)",
        ownership="AmoMedia Ltd (d/b/a AMO, Cyprus) owns Amoapps Ltd (Cyprus), which owns AmoApp Inc. (Delaware) [FTC complaint]; described as part of the Genesis holding [REP: DOU, 27 Jun 2023] and listed by the FTC in Genesis Tech's active portfolio [FTC complaint, allegation]",
        hq="Kyiv and Cyprus (Larnaca / Nicosia) [3P: DOU; CS site footer]", headcount="200-800 specialists [3P: DOU]",
        monetisation="Web-billed subscriptions with intro offers and upsells. As alleged by the FTC: 1-week trial, 4-week and 12-week plans shown below USD 1 a day, renewal 'at the full price of 39.99 USD each month', meal-plan and supplement upsells. iOS IAP when listed: 1 month 15.99-19.99, 3 months 39.99, 6 months 59.99, 1 year 59.99, meal plan 9.99 [3P: Adapty library]. Play IAP 4.49-159.99, no ads [SR]",
        web_funnel="madmuscles.com/funnel/... first step 'SELECT YOUR AGE' [O]; 653.1K visits Nov 2026, 44.24% display [3P: Similarweb, note 10]; 'nearly 17,000 ads last quarter' [3P: FunnelFox, Jun 2025]; 160K creatives a year [3P: FunnelFox, May 2026]",
        acquisition="Display and paid social into web quiz funnels with web checkout (PayPal, cards, Apple Pay, Google Pay) [FTC complaint; Similarweb]",
        revenue_company="'4+ Million' users started [CS]",
        revenue_estimate="MadMuscles, Harna and Unimeal together 'over $32.7 million from U.S. consumers through PayPal', Jan 2023-Jun 2025 [FTC complaint, allegation]; App Store band 100K USD/month, Sep 2026 [3P: Adapty library]",
        reputation_legal="FTC v. GM UniverseApps Ltd. et al., N.D. Cal. No. 4:26-cv-05232 (complaint dated 2 Jun 2026, announced 17 Jun 2026): alleges FTC Act and ROSCA violations and names MadMuscles, Harna and Unimeal; court 'temporarily halted' the enterprise at the FTC's request; allegations unproven, no defendant response and no later ruling found as of 11 Dec 2026. MadMuscles App Store listing unavailable on 11 Dec 2026 (reason not found). Trustpilot 3.9 from 31,599 reviews, 27% one-star [note 05]",
        sources="https://www.ftc.gov/system/files/ftc_gov/pdf/Growthmind-Wisey-Complaint.pdf ; https://www.ftc.gov/news-events/news/press-releases/2026/06/ftc-sues-stop-sprawling-enterprise-operating-unlawful-subscription-schemes ; https://techcrunch.com/2026/06/17/ftc-lawsuit-reveals-how-subscription-scam-networks-evade-app-store-enforcement/ ; https://madmuscles.com/ ; https://adapty.io/paywall-library/madmuscles/ ; https://jobs.dou.ua/companies/amo/ ; notes 05, 10"),
    "enerjoy": dict(
        publisher="Enerjoy (ENERJOY PTE. LTD.)", ownership="Private; owners, founders and funding not found",
        hq="Singapore [CS, SR]", headcount="not found",
        monetisation="Subscription, no ads on Play [SR]. iOS IAP JustFit: monthly 19.99, quarterly 29.99, five annual products at 29.99-79.99 [SR]; Play IAP 9.99-79.99. Terms: 'We do not provide refunds for any charges billed to your account' [CS terms, Jul 2024]",
        web_funnel="quiz.justfit.app linked from justfit.app (JS app, not readable) [O]; justfit.app 43.9K visits Nov 2026, 52.9% direct [3P: Similarweb]",
        acquisition="Mostly in-app (store) acquisition; small web funnel [INF from Similarweb]",
        revenue_company="'26.8 million JustFit users' [CS]; Enerjoy '80M+ downloads' on iOS and Android (data 3 Sep 2024) [CS]",
        revenue_estimate="App Store bands: JustFit 100K, ShutEye 100K, Me+ 100K USD/month [3P: Adapty library]",
        reputation_legal="No regulator or court action found. Trustpilot justfit.app 3.6 from 438 reviews, 54% one-star, replies to 1% of negative reviews [3P: Trustpilot, 11 Dec 2026]",
        sources="https://justfit.app/ ; https://www.enerjoy.life/ ; https://www.enerjoy.life/justfit-ios/TermsofService.html ; https://www.trustpilot.com/review/justfit.app ; https://www.similarweb.com/website/justfit.app/"),
    "fitness22": dict(
        publisher="Fitness22 (FITNESS22 LTD)", ownership="Private; no funding listed; formerly Clear Sky Apps [note 05]",
        hq="Petah Tikva, Israel [note 05]", headcount="35 [3P: Startupim, note 05]",
        monetisation="Trial then subscription: 'Free 7-day trial' [CS]; iOS IAP items 14.99-119.99 incl. 'Monthly' 19.99 and 'Gymverse Premium' 119.99 [SR]; lifetime 199.99 (Play IAP range 0.99-199.99; launched 18 Jun 2026) [SR, CS release in note 05]; Play listing contains ads [SR]",
        web_funnel="join.gymverse.app web onboarding [CS]; gymverse.app 13K visits Nov 2026 [3P: Similarweb]",
        acquisition="App Store search (21 of 41 gym keywords in the US top 10) and a long-lived rating base [SR]",
        revenue_company="92M downloads and 2.4M five-star reviews across all apps [CS]; Gymverse 'trusted by over 20 million people' [CS, store description]",
        revenue_estimate="About 500K USD/month on the App Store, about 5K downloads/month, Oct 2026 [3P: Adapty library, note 03]",
        reputation_legal="No regulator or court action found. Play score 4.24 with 12.6% one-star; App Store 4.85 with 1.7% one-star [SR]",
        sources="https://www.fitness22.com/ ; https://gymverse.app/ ; https://adapty.io/paywall-library/workout-planner-gym-tracker/ ; notes 03, 05"),
    "nextvision": dict(
        publisher="Next Vision Limited (LazyFit, MuscleFit, Calo)", ownership="Private; parent or affiliation not found. Same accounts publish CoinSnap, Rock Identifier and the 'Picture ...' identifier apps [SR]",
        hq="Hong Kong [SR: Play developer country]", headcount="not found",
        monetisation="Subscription, no ads [SR]. iOS IAP 'LazyFit Premium' 7.99-69.99 (durations not labelled); Play IAP 5.99-69.99 [SR]",
        web_funnel="lazyfit.ai landing with /survey; store links through Adjust [O]; 3.7K visits Nov 2026 [3P: Similarweb]",
        acquisition="In-app (store) acquisition, probably paid; web presence negligible [INF]",
        revenue_company="not found",
        revenue_estimate="App Store bands: LazyFit about 500K, Calo 500K, MuscleFit 50K USD/month [3P: Adapty library]",
        reputation_legal="No regulator or court action found; no Trustpilot profile for lazyfit.ai",
        sources="https://lazyfit.ai/ ; https://www.thevisionext.com/ ; https://adapty.io/paywall-library/home-workout/ ; https://www.similarweb.com/website/lazyfit.ai/"),
    "fastbuilder": dict(
        publisher="Fast Builder Limited / 7M Fitness (App Store); 7M Limited (Play)", ownership="Private; owner not found. Listing copyright '(c) 7M Fitness Inc.'; site footer '7M fitness Inc.' [SR, CS]",
        hq="Hong Kong for the Play account [SR]; App Store entity country not found", headcount="not found",
        monetisation="'7M Supporter' subscriptions 4.99-29.99, yearly premium 29.99-49.99, 'Unlock all workout plans' 59.99 [SR]; Play main app contains ads, IAP 7.99-59.99 [SR]",
        web_funnel="fitness.workoutforwomen.app/get-start-page, a '1-minute quiz' [CS]; traffic not measurable",
        acquisition="App Store search on women's and trend keywords; 26 of 48 App Store apps released in 2025-26 [SR]",
        revenue_company="'TRUSTED BY 9,000,000+ WOMEN', '8M+ Downloaded' [CS]",
        revenue_estimate="Workout for Women: 100K USD/month App Store band [3P: Adapty library]",
        reputation_legal="No regulator or court action found. App Store 4.85 with 0.5% one-star [SR]",
        sources="https://7mfitness.com ; https://apps.apple.com/us/developer/id596300475 ; https://adapty.io/paywall-library/workout-for-women/"),
    "perigee": dict(
        publisher="Perigee AB (Seven)", ownership="Private; owners and investors not stated", hq="Malmo, Sweden [CS]", headcount="not found",
        monetisation="Freemium with '7 Club' membership: monthly 9.99, annual 79.99; further items 4.99, 6.99, 39.99, 59.99 (periods not labelled); workout packs 9.99 [SR]; Play IAP 0.99-99.99, no ads [SR]",
        web_funnel="none found (seven.app is a product site)", acquisition="Organic, brand and Apple Watch featuring [INF]",
        revenue_company="'over 30 million' users; 4.7 from 'Over 600K ratings' [CS]", revenue_estimate="50K USD/month App Store band [3P: Adapty library]",
        reputation_legal="No regulator or court action found. App Store one-star share 0.9% [SR]",
        sources="https://seven.app ; https://www.perigee.se/ ; https://adapty.io/paywall-library/seven-7-minute-workout/"),
    "bendingspoons": dict(
        publisher="Bending Spoons (App Store seller Mosaic S.r.l.)", ownership="Bending Spoons S.p.A., Nasdaq-listed since 1 Jul 2026 [note 05]. 30 Day Fitness: seller Mosaic S.r.l., copyright '(c) Bending Spoons Operations S.p.A.', seller URL on bendingspoonsapps.com [SR]",
        hq="Milan, Italy [note 05]", headcount="about 620 core staff [REP: TechCrunch, note 05]",
        monetisation="Weekly subscription 4.99 with free-trial bundle; content packs 0.99-4.99 [SR, note 04]", web_funnel="none found", acquisition="Legacy rating base; no active investment visible (2 releases in 365 days) [INF]",
        revenue_company="Company-wide 2025 revenue USD 1.31B [REP, note 05]; no figure for 30 Day Fitness", revenue_estimate="not found",
        reputation_legal="No action specific to 30 Day Fitness found. App Store 4.28 with 12.0% one-star [SR]",
        sources="https://apps.apple.com/us/app/id1099771240 ; https://apps.apple.com/us/developer/id570748343 ; note 05"),
    "fitify": dict(
        publisher="Fitify (Fitify Workouts s.r.o.; Fitify Apps)", ownership="Private; founders and funding not found", hq="Czechia [SR: Play developer country]", headcount="not found",
        monetisation="iOS IAP monthly 9.99-14.99 (also 6.49), quarterly 34.99, yearly 69.99, Body Scanning 19.99 [SR]; Play IAP 1.99-359.99, no ads on the main app; ten single-equipment Play apps carry ads [SR]",
        web_funnel="join.gofitify.com web sign-up and gift purchase [CS]", acquisition="Android installs (32.4M) and web sign-up; B2B page [SR, CS]",
        revenue_company="'more than 20 million success stories' [CS]", revenue_estimate="not found",
        reputation_legal="No regulator or court action found; Trustpilot profile unclaimed with no reviews",
        sources="https://gofitify.com/ ; https://play.google.com/store/apps/details?id=com.fitifyworkouts.bodyweight.workoutapp"),
    "vgfit": dict(
        publisher="VGFIT LLC", ownership="Private; founders not found", hq="United States per Play listing [SR]; city not found", headcount="not found",
        monetisation="Weekly plans: ProFit weekly 2.99-7.49, monthly 15.99, 3 months 49.99, yearly 79.99; Fitness & Bodybuilding Pro 'Premium' 9.99-119.99; Shapy weekly 5.99-6.99 [SR]. Play: no ads on Fitness & Bodybuilding, IAP 0.99-59.99 [SR]",
        web_funnel="none found (vgfit.com lists seven apps)", acquisition="Store search on bodybuilding terms [SR]",
        revenue_company="not found", revenue_estimate="not found",
        reputation_legal="No regulator or court action found. Play one-star share 9.6% (Fitness & Bodybuilding), 14.7% (ProFit) [SR]",
        sources="https://vgfit.com/ ; https://play.google.com/store/apps/dev?id=7036987662108625953"),
    "simple": dict(
        publisher="Simple (Simple Life; App Store seller AM APPS LTD; Play developer Simple.Life Apps Inc)",
        ownership="Venture-backed. Launched 2019 by Mike Prytkov; USD 35M Series B led by HartBeat Ventures with Liquidity, total raised USD 45M [REP: TechCrunch, 1 Oct 2025]; Palta's founder an early investor [CS release, 9 Oct 2025]",
        hq="London dateline on company release; legal entities Simple.Life Apps Inc (US) and AM APPS LTD (Cyprus on Play) [CS, SR]", headcount="180 employees across 27 countries [secondary coverage, unverified]",
        monetisation="Freemium plus Premium. iOS IAP 'Simple Pro' 14.99-49.99, 'Simple Premium' 29.99-59.99, Workbooks Bundle 29.99 [SR]; Play IAP 9.99-239.99 [SR]. Web: intro price then regular price, pause 1 or 3 months, refund on request within 30 days of any web charge [CS terms, 3 Sep 2026]",
        web_funnel="simple.life/survey; simple.life 16.7M visits Nov 2026, display 58.5% then paid social [3P: Similarweb]; 161K creatives a year [3P: FunnelFox, May 2026]",
        acquisition="Display and paid social into a web survey funnel in many countries (US 29%, Japan 9%, Italy 9%, Brazil 8% of visits) [3P: Similarweb]",
        revenue_company="2024 revenue USD 100M, +64%, operating profitability; 800,000+ active subscribers; 20M+ downloads [CS release, 9 Oct 2025]",
        revenue_estimate="USD 160M ARR and 700,000 subscribers [REP: TechCrunch, 1 Oct 2025]; App Store band 100K USD/month [3P: Adapty library]",
        reputation_legal="No regulator or court action found. Trustpilot 4.3 from 47,465 reviews, 8% one-star, replies to 100% of negative reviews [3P: Trustpilot, 11 Dec 2026]",
        sources="https://techcrunch.com/2025/10/01/kevin-harts-vc-firm-leads-35m-series-b-for-weight-loss-app-simple/ ; https://tools.prnewswire.com/en-us/live/20813/release/20251009EN92272 ; https://simple.life/ ; https://simple.life/subscription-terms ; https://www.similarweb.com/website/simple.life/ ; https://www.trustpilot.com/review/simple.life"),
    # ---------------- brief profiles ----------------
    "dailyworkouts": dict(publisher="Daily Workout Apps, LLC", ownership="Private; not researched further", hq="United States [SR]", headcount="not found",
                          monetisation="Play: ads on all 7 apps, IAP on 2; iOS Pro monthly 3.99-5.99, annual 26.99-39.99, lifetime 79.99 [SR]", web_funnel="none found", acquisition="Legacy store installs (apps from 2010-13) [INF]",
                          revenue_company="not found", revenue_estimate="not found", reputation_legal="Play flagship 4.14 with 13.1% one-star [SR]", sources="https://play.google.com/store/apps/details?id=com.tinymission.dailyworkoutsfree ; https://apps.apple.com/us/app/id469068059"),
    "sworkit": dict(publisher="Nexercise, Inc. (Sworkit)", ownership="Private [note 05]", hq="United States [SR]", headcount="not found",
                    monetisation="7-day trial; monthly 9.99-14.99, annual 59.99-79.99 [SR, note 04]; no ads", web_funnel="none; site sells to employers and health plans [note 05]", acquisition="B2B wellness contracts plus legacy consumer base [CS, note 05]",
                    revenue_company="'Over 30 Million' users; 100M+ workouts [CS, notes 03, 05]", revenue_estimate="not found", reputation_legal="Play 4.10 with 16.6% one-star [SR]", sources="https://sworkit.com/ ; notes 03, 04, 05"),
    "downdog": dict(publisher="Yoga Buddhi Co. (Down Dog)", ownership="Private; not researched further", hq="United States [SR]", headcount="not found",
                    monetisation="All Access 12.99 monthly, 99.99-119.99 annual; HIIT-only 12.99 / 99.99 [SR]; no ads", web_funnel="none found", acquisition="Brand and yoga flagship cross-sell [INF]",
                    revenue_company="not found", revenue_estimate="Yoga | Down Dog 100K USD/month App Store band [3P: Adapty library]", reputation_legal="HIIT app 4.86 on Play, 0.9% one-star [SR]", sources="https://apps.apple.com/us/app/id1491068090 ; https://play.google.com/store/apps/details?id=com.downdogapp.hiit"),
    "sevenmin": dict(publisher="'7 Minute Workout' title used by several publishers", ownership="Fast Builder Limited (iOS 806995720), Simple Design Ltd. (Play com.popularapp.sevenmins), Bytesize Systems Pty Ltd (iOS 650762525) [SR]", hq="see rows", headcount="not found",
                     monetisation="see rows", web_funnel="none found", acquisition="Generic title match on '7 minute workout' [INF]", revenue_company="not found", revenue_estimate="not found", reputation_legal="none found", sources="store listings"),
    "organic": dict(publisher="Organic Apps Inc (Organic Fit)", ownership="Private; not researched further", hq="United States [SR]", headcount="not found",
                    monetisation="Weekly 19.99 item; monthly 9.99-24.99; premium 29.99-59.99 [SR]; Play IAP 14.99-149.99", web_funnel="not checked", acquisition="not found",
                    revenue_company="not found", revenue_estimate="not found", reputation_legal="Organic Dance on Play 3.33 with 32.8% one-star [SR]", sources="https://apps.apple.com/us/app/id1188810254 ; https://play.google.com/store/apps/details?id=com.organicapps.fit"),
    "verv": dict(publisher="Verv Inc. (also MONTIBUS LTD on the App Store)", ownership="Private; MONTIBUS LTD listings give verv.com as seller URL [SR]", hq="United States per Play listing [SR]", headcount="not found",
                 monetisation="Weekly 9.99, monthly 9.99-19.99, annual 39.99-49.99 [SR]; Play apps contain ads", web_funnel="verv.health/plan/ linked from verv.com [CS]", acquisition="Web plan funnel; apps largely unmaintained on iOS (last updates Nov 2025 and Feb 2024) [SR]",
                 revenue_company="'75 548 376 people are already making healthier choices' [CS]", revenue_estimate="not found", reputation_legal="Play scores 3.28-3.98 with 18-31% one-star [SR]", sources="https://verv.com/ ; https://apps.apple.com/us/app/id1453964909"),
    "getfit": dict(publisher="Appyfurious / TEBEPAKET INC. (GetFit)", ownership="Private; not researched further", hq="not found", headcount="not found",
                   monetisation="Weekly 9.99, monthly 9.99-24.99, yearly 34.99-49.99 [SR]", web_funnel="none found", acquisition="Dormant: last iOS update 16 Feb 2023; not found on Google Play [SR]",
                   revenue_company="not found", revenue_estimate="not found", reputation_legal="none found", sources="https://apps.apple.com/us/app/id1273749004"),
    "luvu": dict(publisher="Luvu, Inc.", ownership="Private; 'We build consumer apps reaching millions every day' [CS]", hq="United States per Play listing [SR]", headcount="not found",
                 monetisation="'Luvu Plus' 14.99-79.99, family plan 79.99 [SR]", web_funnel="none found", acquisition="New entrant (released Aug 2025): 12.6K US ratings on iOS, 5K installs on Play [SR]",
                 revenue_company="not found", revenue_estimate="not found", reputation_legal="none found", sources="https://www.luvufit.com ; https://apps.apple.com/us/app/id6747844405"),
    "musclemonster": dict(publisher="TechPioneers Limited (Muscle Monster)", ownership="Private; Play account 'TechPionners Team', Hong Kong [SR]", hq="Hong Kong [SR]", headcount="not found",
                          monetisation="1 month 14.99-19.99, 6 months 29.99-39.99, 12 months 29.99-47.99, 'LUCKY DRAW PRIZE' 29.99 [SR]; Play IAP 5.99-129.99, no ads", web_funnel="musclemonster.fit 'Get My Personalized Plan' [CS]", acquisition="Android-led (8.1M installs; India grossing #3) [SR]",
                          revenue_company="'Over 8,200,000+ Strong and Counting' [CS]", revenue_estimate="100K USD/month App Store band [3P: Adapty library]", reputation_legal="none found", sources="https://www.musclemonster.fit/ ; https://adapty.io/paywall-library/muscle-monster-workout-planner/"),
    "bodbot": dict(publisher="BodBot LLC", ownership="Private; not researched further", hq="United States [SR]", headcount="not found",
                   monetisation="1 month 19.99, 3 months 29.99, annual 59.99, sale items 29.99-44.99 [SR]; Play IAP 9.99-249.99, no ads", web_funnel="none found", acquisition="Android search: rank 1 for 'ai workout', 'ai personal trainer', 'ai fitness coach' on Play US [SR]",
                   revenue_company="'Powering over 5 million people' [CS]", revenue_estimate="not found", reputation_legal="none found", sources="https://www.bodbot.com/ ; https://play.google.com/store/apps/details?id=com.bodbot.trainer"),
    "luni": dict(publisher="Luni (Fitness Coach - Workout Plan)", ownership="Private; 15 App Store apps, mostly scanner and video tools [SR]", hq="not found", headcount="not found",
                 monetisation="Weekly 4.99-6.99, monthly 15.99-19.99, quarterly 29.99-49.99 [SR]", web_funnel="none found", acquisition="App Store search ('fitness coach' #1, 'workout plan' #2 in the US) [SR]",
                 revenue_company="not found", revenue_estimate="not found", reputation_legal="App Store one-star share 7.6% [SR]", sources="https://apps.apple.com/us/app/id1472638797"),
    "extramile": dict(publisher="Extramile Limited (FitMe)", ownership="Private; one sibling app lists gismart.com as developer website [SR]", hq="Cyprus [SR: Play developer country]", headcount="not found",
                      monetisation="Weekly 9.99, monthly 14.99-29.99, quarterly 38.99, yearly 24.99 [SR]; no ads on Play", web_funnel="not found", acquisition="iOS-led (80.9K US ratings against 0.63M Play installs) [SR]",
                      revenue_company="not found", revenue_estimate="100K USD/month App Store band [3P: Adapty library]", reputation_legal="none found", sources="https://apps.apple.com/us/app/id6463793132"),
    "simpledesign": dict(publisher="Simple Design Ltd. (Play) / ABISHKKING LIMITED, Simple Health Limited (App Store)", ownership="Private; owner not found; see Leap row for the evidence linking the accounts [INF]", hq="Hong Kong [SR]", headcount="not found",
                         monetisation="Ads on 35 of 38 Play apps; IAP on 25 [SR]; iOS (ABISHKKING Home Workout for Men) monthly 14.99, yearly 35.99-59.99, lifetime 89.99 [SR]", web_funnel="none found", acquisition="Play search and cross-promotion [INF]",
                         revenue_company="not found", revenue_estimate="not found", reputation_legal="none found", sources="https://play.google.com/store/apps/developer?id=Simple+Design+Ltd."),
    "ezhealth": dict(publisher="EZ Health", ownership="Private; owner not found", hq="Hong Kong [SR]", headcount="not found",
                     monetisation="Ads on 10 of 13 Play apps plus IAP up to 79.99-84.99 [SR]", web_funnel="none found", acquisition="Fast-rising Play portfolio launched 2023-26 (98M installs) [SR]",
                     revenue_company="not found", revenue_estimate="not found", reputation_legal="none found", sources="https://play.google.com/store/apps/developer?id=EZ+Health"),
    "fitcraft": dict(publisher="FitCraft Technologies (Pro Gym Workout - AI Trainer)", ownership="Private; this app is not a Leap Fitness app [SR]", hq="India [SR]", headcount="not found",
                     monetisation="Ads plus IAP 0.99-45.99 [SR]", web_funnel="none found", acquisition="Play installs (11.8M); zero US top-10 keywords [SR]",
                     revenue_company="not found", revenue_estimate="not found", reputation_legal="none found", sources="https://play.google.com/store/apps/details?id=com.workout.workout"),
    "other_tier1": dict(publisher="", ownership="not researched", hq="", headcount="not found", monetisation="", web_funnel="not checked", acquisition="",
                        revenue_company="not found", revenue_estimate="not found", reputation_legal="not checked", sources="Google Play listing"),
}

# ---------------------------------------------------------------------------------------------
# rows: (publisher key, list, label, iOS id, Play id, gym offer note)
# ---------------------------------------------------------------------------------------------
ROWS = [
    ("leap", "A", "Home Workout - No Equipment", "1313192037", "homeworkout.homeworkouts.noequipment", "Bodyweight plans by muscle group; no set/weight log. Ranks for gym head terms through generic keywords"),
    ("leap", "A", "Gym Workout Tracker: Gym Log (App Store: Gym Workout Planner & Gym Log)", "1602190236", "gymworkout.gym.gymlog.gymtrainer", "Real tracker: 1RM-based routines, per-set weight/rep log, charts, 500+ exercises, unlimited custom routines and exercises [SR description]; iOS annual 29.99"),
    ("leap", "A", "Six Pack in 30 Days", "1338655056", "sixpack.sixpackabs.absworkout", "30-day abs plan; no gym content"),
    ("leap", "A", "Lose Weight App for Women", "1502526521", "loseweightapp.loseweightappforwomen.womenworkoutathome", "Weight-loss home plans; no gym content"),
    ("leap", "A", "Lose Weight App for Men", "1460546771", "menloseweight.loseweightappformen.weightlossformen", "Weight-loss home plans; no gym content"),
    ("leap", "A", "Dumbbell Workout at Home", "", "dumbbellworkout.dumbbellapp.homeworkout", "30-day dumbbell plans; no per-set logging claimed"),
    ("leap", "A", "Lose Belly Fat - Abs Workout", "", "losebellyfat.flatstomach.absworkout.fatburning", "Body-part home plan; no gym content (iOS counterpart in massmarket_portfolio_app_store.csv)"),
    ("leap", "A", "Workout for Women: Fitness App", "", "women.workout.female.fitness", "Women's home plans; no gym content"),
    ("leap", "A", "Height Increase Workout", "", "increaseheightworkout.heightincreaseexercise.tallerexercise", "Stretching plan marketed for height; no gym content"),
    ("leap", "A", "Arm Workout - Biceps Exercise", "", "armworkout.armworkoutformen.armexercises", "Body-part home plan; no gym content"),
    ("leap", "A", "30 Day Fitness Challenge", "", "com.popularapp.thirtydayfitnesschallenge", "30-day home challenges; not the Bending Spoons app of similar name"),
    ("leap", "A", "Workout for Women at home", "", "workoutforwomen.femalefitness.womenworkout.loseweight", "Women's home plans; ads only, no IAP"),
    ("leap", "A", "Fitness Coach: Weight Loss", "", "fitnesscoach.workoutplanner.weightloss", "Plan-led weight-loss coach; rank 1 for 'fitness coach' on Google Play US"),
    ("welltech", "A", "Muscle Booster", "1446447749", "musclebooster.workout.home.gym.abs.loseweight", "Generated plans for gym or home by equipment; guided player with rest timer and Apple Watch; no free logging tier"),
    ("welltech", "A", "FitCoach", "1438092960", "net.workout.lose.weight.fitness.fit.coach", "Home weight-loss plans; no gym content"),
    ("welltech", "A", "Yoga-Go", "1361619409", "net.beginners.weight.loss.workout.women.yoga.go", "Yoga, tai chi, pilates; no gym content"),
    ("betterme", "A", "BetterMe Well-Being Coach", "1264546236", "com.gen.workoutme", "Programme library (pilates, calisthenics, yoga, 'Gym' funnel); '4,000+ workouts'; no lifting log claimed"),
    ("amo", "A", "MadMuscles", "1526814298", "com.amomedia.madmuscles", "Home or gym plans, calisthenics, 'military' workouts, tai chi, exercise swap; no lifting log claimed"),
    ("enerjoy", "A", "JustFit", "1574460221", "fitness.home.workout.weight.loss", "'Lazy' home workouts for women; no gym content"),
    ("fitness22", "A", "Gymverse (formerly Gym Workout Planner & Tracker)", "1048454034", "com.fitness22.workout", "Multi-week gym plan, auto-adjusted weights/sets/reps, deload and periodisation, weight logging, PRs, 500+ videos, leaderboards [SR, CS]"),
    ("nextvision", "A", "LazyFit", "1669413773", "com.mejordailytracker.app", "Chair yoga, tai chi walking, somatic; no gym content"),
    ("nextvision", "A", "Workout Planner MuscleFit", "6479605427", "", "Chair and home workouts for men; no gym log"),
    ("fastbuilder", "A", "Workout for Women: Home & Gym", "839285684", "net.workoutinc.seven_7minutesfitness_forwomen", "Short guided routines; 'Your Strength Training Planner' subtitle; no set/weight log claimed"),
    ("fastbuilder", "A", "Gym Workout Planner | HerGym", "6756255956", "", "AI gym plan for women beginners, cycle-aware; released Jan 2026, 1 rating"),
    ("perigee", "A", "Seven", "650276551", "se.perigee.android.seven", "7-minute bodyweight circuits; no gym content"),
    ("bendingspoons", "A", "30 Day Fitness", "1099771240", "", "30-day home challenges; no gym content"),
    ("fitify", "A", "Fitify", "1463386686", "com.fitifyworkouts.bodyweight.workoutapp", "900 exercises incl. barbell, dumbbell and gym machines; plan-led, no per-set log claimed"),
    ("vgfit", "A", "Fitness & Bodybuilding (App Store: Fitness & Bodybuilding Pro)", "1362318909", "softin.my.fast.fitness", "Exercise library by muscle group, preset bodybuilding and powerlifting plans, journal for sets/reps/weights, custom exercises [SR description]"),
    ("vgfit", "A", "ProFit: Workout Planner", "907081984", "com.vgfit.gofitness", "Gym and home plans, journal and exercise tracker, custom workouts [SR description]"),
    ("vgfit", "A", "Shapy", "698172579", "com.vgfit.shefit", "Women's home fitness; no gym content"),
    ("simple", "A", "Simple: AI Weight Loss Coach", "1467720176", "life.simple", "Nutrition and fasting coach with pilates, yoga and walking plans; not a gym app"),
    ("simple", "A", "DayClass (Play account AM APPS LTD)", "", "com.amapps.msga", "Low-impact daily workout plans, no equipment; released 30 May 2026"),
    ("dailyworkouts", "B", "Daily Workouts", "469068059", "com.tinymission.dailyworkoutsfree", "5-30 minute home routines; no gym content"),
    ("sworkit", "B", "Sworkit", "527219710", "sworkitapp.sworkit.com", "Custom-length home workouts; no gym log"),
    ("downdog", "B", "HIIT | Down Dog", "1491068090", "com.downdogapp.hiit", "Generated HIIT sessions; no gym content"),
    ("fastbuilder", "B", "7 Minute Workout: Exercise App", "806995720", "", "7-minute circuits; no gym content"),
    ("simpledesign", "B", "7 Minute Workout (Simple Design)", "", "com.popularapp.sevenmins", "7-minute circuits, ad-supported, no IAP"),
    ("sevenmin", "B", "7 Minute Workout (Bytesize)", "650762525", "", "7-minute circuits; Pro upgrade"),
    ("organic", "B", "Organic Fit", "1188810254", "com.organicapps.fit", "Women's pilates and weight-loss plans; no gym content"),
    ("verv", "B", "Fitness Verv: Daily Exercise", "1453964909", "verv.health.fitness.workout.weight.loss", "Home workouts and diet; no gym content"),
    ("verv", "B", "Home Fitness for Weight Loss (MONTIBUS LTD)", "1215301573", "", "Home workouts; last updated Feb 2024"),
    ("getfit", "B", "Home Fitness Workout by GetFit", "1273749004", "", "Home workouts; dormant since Feb 2023"),
    ("luvu", "B", "Home Workouts & Fitness | Luvu", "6747844405", "com.luvufit.luvu", "Home fitness, yoga, stretching; no gym content"),
    ("musclemonster", "B", "Muscle Monster Workout Planner", "6471547318", "musclemonster.fitness.workout.home.gym.planner", "Home and gym plans by equipment, dumbbell programmes, 'AI coach'; tracks strength gains per site [CS]"),
    ("bodbot", "B", "BodBot AI Workout Planner", "539362759", "com.bodbot.trainer", "Adaptive plans by equipment and time; logging and custom routines claimed on Play [SR description]"),
    ("fitcraft", "B", "Pro Gym Workout - AI Trainer", "", "com.workout.workout", "Day-by-day gym plans with sets, reps, load and rest; custom plans; offline [SR description]"),
    ("luni", "B", "Fitness Coach - Workout Plan", "1472638797", "", "'Gym & At Home Exercise App'; plan-led"),
    ("extramile", "B", "FitMe", "6463793132", "home.fitness.challenge", "Easy home workouts and pilates; no gym content"),
    ("fastbuilder", "B", "Butt Workout: Fitness at Home", "869170275", "", "Body-part home plan"),
    ("simpledesign", "B", "Lose Weight - Weight Loss App", "", "loseweight.weightloss.workout.fitness", "Weight-loss home plans; ad-supported"),
    ("simpledesign", "B", "Home Workout for Men (ABISHKKING)", "1323917721", "", "Home plans for men"),
    ("ezhealth", "B", "Weight Loss for Women: Workout", "", "weightloss.weightlossforwomen.workoutforwomen.womenworkoutathome", "Weight-loss home plans; ad-supported"),
    ("ezhealth", "B", "Home Workout App: Fitness", "", "homeworkoutapp.homeworkout.fitness.workout.loseweight", "Home plans; ad-supported"),
    ("other_tier1", "B", "Abs Workout - Burn Belly Fat (Easy Fitness App)", "", "absworkout.bellyfatworkout.waistworkout.abdominalworkout", "Body-part home plan"),
    ("other_tier1", "B", "Home Workout App: No Equipment (Sharpster)", "", "com.fitzeee.menworkout", "Home plans"),
    ("other_tier1", "B", "Home Workout - Daily Workout (TarrySoft)", "", "com.home.workouts.professional", "Home plans"),
    ("other_tier1", "B", "Buttocks & Legs Workout Home (TarrySoft)", "", "fityfor.me.buttlegs", "Body-part home plan"),
    ("other_tier1", "B", "Home Workout - Full Body Workout (Cards)", "", "com.pixsterstudio.exercise_app", "Home plans"),
    ("other_tier1", "B", "Chair Workout at Home (BLUEBASE)", "", "chairworkout.homeworkout.seniorsworkout.easy.loseweight", "Chair workouts; ads only, released Aug 2026"),
    ("other_tier1", "B", "Muscle Builder (BLUEBASE)", "", "home.workout.muscles.builder.gym.pro.plan", "Muscle plans; ads only, released Aug 2026"),
    ("other_tier1", "B", "HIIT Workout for Men Lite (HIIT Workout Soft)", "", "com.hiit.home.workout.men.jian048lite", "HIIT; ads only"),
    ("other_tier1", "B", "Workout Launcher for Women (PT POLEWALI DIGITAL LAUNCHER)", "", "homeworkout.launcher.forwomen.keepfit", "Launcher-style workout app"),
    ("other_tier1", "B", "Yolo Fitness: Lazy Workout (STARVIA)", "", "ai.starvia.lazyworkout", "Lazy workout plans; ads"),
    ("other_tier1", "B", "RozFit: Daily Home Workout (Goodlife Labs)", "", "ai.rozfit.app", "Home plans"),
    ("other_tier1", "B", "Home Workout: Fitness App (TOMODEV JSC)", "", "com.fitness.gym.homeworkout", "Home plans; ads"),
    ("other_tier1", "B", "TapFit: Workout & Diet Plan (APPSTER Tecnologia)", "", "com.modus.fitness", "Workout and diet plans"),
]


def find_gp(app_id):
    """Play ids in ROWS are written out in full; a few long ids are matched by prefix."""
    if not app_id:
        return None
    if app_id in gp_port or app_id in gp_master:
        return app_id
    cands = [k for k in list(gp_port) + list(gp_master) if k.startswith(app_id) or app_id.startswith(k)]
    return cands[0] if cands else app_id


def pub_summary(key):
    gp = [r for r in summary if r["store"] == "google_play" and r["publisher_key"] == key]
    io = [r for r in summary if r["store"] == "app_store" and r["publisher_key"] == key]
    def tot(rows, col):
        return sum(int(float(r[col] or 0)) for r in rows)
    return dict(
        publisher_gp_accounts="; ".join(r["developer_account"] for r in gp),
        publisher_gp_apps=tot(gp, "apps_listed") if gp else "",
        publisher_gp_installs_sum=tot(gp, "sum_max_installs") if gp else "",
        publisher_gp_ratings_sum=tot(gp, "sum_ratings") if gp else "",
        publisher_gp_apps_with_ads=tot(gp, "apps_ad_supported") if gp else "",
        publisher_gp_apps_released_2025_26=tot(gp, "apps_released_2025_26") if gp else "",
        publisher_ios_accounts="; ".join(r["developer_account"] for r in io),
        publisher_ios_apps=tot(io, "apps_listed") if io else "",
        publisher_ios_us_ratings_sum=tot(io, "sum_us_ratings") if io else "",
        publisher_ios_apps_released_2025_26=tot(io, "apps_released_2025_26") if io else "",
    )


out = []
for key, lst, label, ios_id, gp_id, gym in ROWS:
    p = PUB[key]
    gp_id = find_gp(gp_id)
    g = gp_port.get(gp_id) or {}
    gm = gp_master.get(gp_id) or {}
    gu = gp_uni.get(gp_id) or {}
    i = ios_port.get(ios_id) or {}
    im = ios_master.get(ios_id) or {}
    iu = ios_uni.get(ios_id) or {}
    pg = pages.get(ios_id) or {}
    kio = kw.get(("app_store", "us", ios_id)) or {}
    kgp = kw.get(("google_play", "us", gp_id)) or {}
    row = dict(
        publisher_key=key, list=lst, publisher=p["publisher"] or (g.get("developer") or gm.get("developer", "")),
        flagship_app=label, ios_app_id=ios_id, gp_app_id=gp_id or "",
        ios_seller=pg.get("seller") or i.get("seller", ""), gp_developer=g.get("developer") or gm.get("developer", ""),
        gp_developer_country=g.get("developer_country") or gm.get("developer_country", ""),
        ownership=p["ownership"], hq=p["hq"] or (g.get("developer_country") or gm.get("developer_country", "")), headcount=p["headcount"],
        ios_us_rating_count=pg.get("rating_count") or i.get("us_rating_count") or iu.get("us_rating_count", ""),
        ios_us_rating=i.get("us_rating") or iu.get("us_rating", ""), ios_one_star_share=pg.get("one_star_share", ""),
        gp_max_installs=g.get("max_installs") or gm.get("max_installs", ""), gp_ratings=g.get("ratings") or gm.get("ratings", ""),
        gp_score=g.get("score") or (gm.get("score", "")[:4]), gp_one_star_share=g.get("hist_1_share", ""),
        ios_release_date=i.get("release_date") or iu.get("release_date", ""), gp_released=g.get("released") or gm.get("released", ""),
        ios_last_update=i.get("current_version_date") or iu.get("last_update", ""), gp_last_update=g.get("updated") or gm.get("updated_date", ""),
        ios_releases_last_365d=(("25+" if pg.get("history_truncated_at_25") == "True" and pg.get("releases_last_365d") == "25" else pg.get("releases_last_365d", ""))),
        ios_median_days_between_releases=pg.get("median_days_between_releases", ""),
        ios_language_count=pg.get("language_count") or i.get("language_count", ""),
        ios_iap_min=pg.get("iap_min", ""), ios_iap_max=pg.get("iap_max", ""), ios_iap_list=pg.get("iap_list", ""),
        ios_weekly_iap=pg.get("iap_weekly_items", ""), ios_lifetime_iap=pg.get("iap_lifetime_items", ""),
        ios_privacy_tracking=pg.get("privacy_tracking", ""), ios_has_watch_app=pg.get("has_watch_app", ""),
        gp_ad_supported=g.get("ad_supported") or gm.get("ad_supported", ""), gp_offers_iap=g.get("offers_iap") or gm.get("offers_iap", ""),
        gp_iap_range=g.get("iap_range") or gm.get("iap_range", ""),
        ios_us_hf_free_rank=im.get("us_hf_free_rank", ""), ios_us_hf_grossing_rank=im.get("us_hf_grossing_rank", ""),
        ios_best_hf_free_rank=im.get("best_hf_free_rank", ""), ios_best_hf_grossing_rank=im.get("best_hf_grossing_rank", ""),
        gp_us_hf_free_rank=gm.get("hf_free_us", ""), gp_us_hf_grossing_rank=gm.get("hf_grossing_us", ""),
        gp_best_hf_free=(gm.get("best_hf_free_rank", "") + " " + gm.get("best_hf_free_country", "")).strip(),
        gp_best_hf_grossing=(gm.get("best_hf_grossing_rank", "") + " " + gm.get("best_hf_grossing_country", "")).strip(),
        ios_gym_keywords_top10_us=kio.get("gym_keywords_top10", "0" if ios_id and im else ""),
        ios_strict_gym_keywords_top10_us=kio.get("strict_gym_keywords_top10", "0" if ios_id and im else ""),
        ios_gym_keywords_rank1_us=kio.get("gym_keywords_rank1", ""), ios_gym_keywords=kio.get("keywords", ""),
        gp_gym_keywords_top10_us=kgp.get("gym_keywords_top10", "0" if gp_id and gm else ""),
        gp_strict_gym_keywords_top10_us=kgp.get("strict_gym_keywords_top10", "0" if gp_id and gm else ""),
        gp_gym_keywords_rank1_us=kgp.get("gym_keywords_rank1", ""), gp_gym_keywords=kgp.get("keywords", ""),
        dataset_segment_ios=iu.get("segment", ""), dataset_tier_ios=iu.get("tier", ""),
        dataset_segment_gp=gu.get("segment", ""), dataset_tier_gp=gu.get("tier", ""),
        gym_offer=gym, gym_tool_claims_ios_0_8=feat.get(("app_store", ios_id), ""), gym_tool_claims_gp_0_8=feat.get(("google_play", gp_id), ""),
        monetisation=p["monetisation"], web_funnel=p["web_funnel"], acquisition_model=p["acquisition"],
        revenue_company_stated=p["revenue_company"], revenue_third_party_estimate=p["revenue_estimate"],
        reputation_legal_status=p["reputation_legal"], sources=p["sources"], as_of="2026-12-11",
    )
    for c in ("gp_ad_supported", "gp_offers_iap"):
        row[c] = {"true": "True", "false": "False"}.get(str(row[c]).lower(), row[c])
    if gp_id and not kgp:
        # not returned in the top 10 for any of the 41 gym keywords (US web search, 30 results at most)
        row["gp_gym_keywords_top10_us"] = "0"
        row["gp_strict_gym_keywords_top10_us"] = "0"
    if ios_id and not kio:
        row["ios_gym_keywords_top10_us"] = "0"
        row["ios_strict_gym_keywords_top10_us"] = "0"
    if pg.get("http") and pg.get("http") != "200":
        for c in ("ios_releases_last_365d", "ios_median_days_between_releases", "ios_language_count", "ios_iap_list",
                  "ios_iap_min", "ios_iap_max", "ios_privacy_tracking", "ios_has_watch_app", "ios_one_star_share"):
            row[c] = ""
    if ios_id == "1526814298":
        row.update(ios_seller="Amoapps Limited [3P: Adapty library]", ios_us_rating_count="134,206 at last third-party check, 24 Oct 2026 [3P: Adapty library]",
                   ios_us_rating="4.4 [3P: Adapty library]", ios_last_update="listing unavailable on 11 Dec 2026 (HTTP 404; lookup empty in 14 storefronts)")
    if key == "bendingspoons":
        row.update(gp_app_id="not found on Google Play (com.bendingspoons.thirtydayfitness returned 404; store search did not return it)")
    if "Adapty library" in row["revenue_third_party_estimate"] and "adapty_paywall_library" not in row["sources"]:
        # revenue bands were read from the library's listing pages by the market-size job (note 03)
        row["sources"] += " ; market/adapty_paywall_library_hf_revenue_bands_2026-12.csv"
    row.update(pub_summary(key) if key != "other_tier1" else {})
    out.append(row)

cols = list(out[0].keys())
for r in out:
    for c in r:
        if c not in cols:
            cols.append(c)
os.makedirs(OUT_DIR, exist_ok=True)
with open(os.path.join(OUT_DIR, "massmarket_publishers_comparison.csv"), "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=cols, lineterminator="\n")
    w.writeheader()
    w.writerows(out)
print("wrote massmarket_publishers_comparison.csv", len(out), "rows,", len(cols), "columns")
missing = [(r["flagship_app"], r["gp_app_id"]) for r in out if r["gp_app_id"] and not r["gp_max_installs"] and "not found" not in r["gp_app_id"]]
print("rows with a Play id but no installs:", missing)
missing = [(r["flagship_app"], r["ios_app_id"]) for r in out if r["ios_app_id"] and not r["ios_us_rating_count"]]
print("rows with an iOS id but no rating count:", missing)
