#!/usr/bin/env python3
"""Build DATA/profiles/strength_trackers_comparison.csv (job 18, strength-tracker profiles).

One row per profiled app. Store-reported columns come from the fact sheets written by
profiles_strength_01_store_facts.py (datasets collected 11 Dec 2026); release cadence comes
from strength_trackers_version_history.csv; everything in CURATED below was entered by the
researcher from the sources named in `key_sources` (official sites, App Store pages, first-wave
notes) and is labelled in the column `curated_label`.  For the 17 apps covered by the review-mining
job, five written-review columns are copied from DATA/reviews/trackers/*.csv when those files exist.

Usage: python3 profiles_strength_04_build_comparison.py <store_facts.json> <out.csv>
"""
import csv
import datetime as dt
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)
ASOF = dt.date(2026, 12, 11)

# Curated fields. Prices are list prices seen on 11 Dec 2026; "/" separates alternatives.
# Labels inside values: [S] store-reported, [C] company-stated, [T] third-party, [I] inference.
CURATED = {
    "strong": dict(
        positioning="Minimal, fast notebook-replacement logger for lifters who already have a routine; no programs, no social",
        hq="Singapore [S: Play developer country; entity Strong Fitness PTE. Ltd.]", first_release="2011 (App Store)",
        platforms="iPhone; Apple Watch; Android; Wear OS (Android v6.3 notes); no iPad UI; no web app",
        free_tier="Unlimited workouts; 3 custom routines; charts, measurements, plate and warm-up calculators are PRO",
        trial="not stated", usd_month="4.99", usd_year="29.99", usd_lifetime="99.99", aud_month="7.49", aud_year="44.99",
        aud_lifetime="149.99", plan_ai="None (no plan generation, no auto-progression, no AI)",
        social="None (share links only)", export="CSV export free; CSV import on Android 6.3; Apple Health; Health Connect",
        company_scale="5M+ users, 30M+ workouts [C site; older surfaces say 3M and 1.2M]",
        revenue_3p="~$100K/month [T: Adapty band, Oct 2026, App Store only]",
        company="Strong Fitness PTE. Ltd.; maker Cameron Chow; staff and funding not found",
        momentum="Steady maintenance; Live Sync, widgets and Live Activity added 2025-26; Android rated 4.28",
        threat="High on iOS search incumbency, low on innovation [I]",
        sources="https://www.strong.app/ ; https://apps.apple.com/us/app/id464254577 ; https://help.strongapp.io/article/132-strong-pro"),
    "hevy": dict(
        positioning="Free social workout tracker ('Strava of weightlifting') with the cheapest Pro tier; rule-based Trainer added 2026",
        hq="Spain [S/C: Hevy Studios S.L.; remote team]", first_release="2019",
        platforms="iPhone; iPad; Apple Watch; Android; Wear OS; web (hevy.com)",
        free_tier="Unlimited logging, no ads; 4 routines, 7 custom exercises, 3 months of graphs",
        trial="none", usd_month="2.99 (also 3.99)", usd_year="23.99", usd_lifetime="74.99", aud_month="4.99 (also 6.49)",
        aud_year="38.99", aud_lifetime="119.99",
        plan_ai="Hevy Trainer (Pro; algorithmic, 'uses no AI'); ChatGPT plugin and Claude connector on Hevy MCP; send workout to AI",
        social="Feed, follows, comments, leaderboards, gym profiles (Oct 2026), Strava posting",
        export="Public API (Pro); Strava full-detail sync; Apple Health; Health Connect; Strong import",
        company_scale="18M+ athletes [C site Dec 2026]; 17M [C Oct 2026]; 15M+ and 112M+ workouts in 2025 [C store text]",
        revenue_3p="$0.5-1M/month [T: Adapty, Sep 2026]; ~$800K MRR [T: Systemaic, Jul 2026]",
        company="Hevy Studios S.L.; founders Guillem Ros, Desmond McNamee; bootstrapped; 28 people listed on About page",
        momentum="Up: about weekly releases; top-25 free in 5 iOS storefronts", threat="Very high: default recommendation, price floor [I]",
        sources="https://www.hevyapp.com/ ; https://www.hevyapp.com/about/ ; https://www.hevyapp.com/community-updates/october-26/ ; https://apps.apple.com/us/app/id1458862350"),
    "jefit": dict(
        positioning="All-in-one planner and tracker with a large routine database, repositioning around an AI Adaptive Plan and deep analysis",
        hq="United States [S/C: Jefit Inc.]", first_release="2010 (Android)",
        platforms="iPhone; Apple Watch; Android; Wear OS; web",
        free_tier="Logging + 1,400+ exercises; 7 custom exercises, 2 plans, 14 days of progress stats, 3 lifetime watch workouts, 10 lifetime instant workouts",
        trial="offered to some users in-app", usd_month="12.99", usd_year="69.99", usd_lifetime="none", aud_month="19.49",
        aud_year="99.99-105.99", aud_lifetime="none",
        plan_ai="Adaptive Plan (AI, weekly re-planning), load progression, periodization, AI coach (Elite); Claude and ChatGPT connectors",
        social="Community posts, friends, contests, shareable recap", export="Apple Health; Strava partner; web sync; public API not found",
        company_scale="13M+ members, 20M+ downloads [C site]",
        revenue_3p="~$100K/month [T: Adapty band, Sep 2026]",
        company="Jefit Inc.; founder-CEO; bootstrapped; 17-22 staff [T]; 2020 breach of 9.1M accounts",
        momentum="Rebuilding: releases every ~5 days; Adaptive Plan 2026; mixed community reputation",
        threat="Medium: large base, heavy caps and price [I]",
        sources="https://www.jefit.com/ ; https://www.jefit.com/elite ; https://www.jefit.com/our-story ; https://apps.apple.com/us/app/id449810000"),
    "liftoff": dict(
        positioning="Gamified, ranked gym tracker: a 1-1000 rating and rank on every lift, leaderboards, streaks, quests; adding plans and nutrition",
        hq="Canada [S: Play developer country]; Montreal [T: Simplify]", first_release="2023 (as GymBros)",
        platforms="iPhone; iPad; Apple Watch (since Sep 2026); Android; no Wear OS; no web app",
        free_tier="Core tracking, ranks, streaks, leaderboards, friends, ~600 exercises; Pro adds deeper rank analytics, long-range charts, AI food scanning",
        trial="varies (7-day reported)", usd_month="12.99 (also 14.99)", usd_year="79.99", usd_lifetime="none",
        aud_month="19.99", aud_year="119.99-129.99", aud_lifetime="none",
        plan_ai="Workout generator; plan and weekly schedule builder (Nov 2026); Calorie Lens AI food scan (Pro)",
        social="Friends feed, friend/country/world leaderboards, seasons, quests, egg currency and shop",
        export="CSV import from Strong and Hevy; Strava posting; Apple Health; export not found",
        company_scale="4M+ lifters [C store text]; 44.7M+ workouts, 546.7M+ sets, 150k+ ratings [C site]",
        revenue_3p="~$600K/month, ~200K downloads/month [T: Adapty, Sep 2026]",
        company="Liftoff Labs Inc.; founded 2023; 15-17 staff [T]; founders and funding not found",
        momentum="Up: releases every ~5 days; top-40 free and grossing on US iOS", threat="High with younger lifters [I]",
        sources="https://liftoffrank.com/ ; https://liftoffrank.com/en/faq ; https://apps.apple.com/us/app/id6448081563 ; https://simplify.jobs/c/Liftoffrank"),
    "lyfta": dict(
        positioning="Generous free tracker (unlimited routines, no ads) with a 5,000+ exercise library; strongest on Android and outside the US",
        hq="Norway [C: Kristiansand; Lindberg Development AS]", first_release="2022",
        platforms="iPhone; iPad; Apple Watch; Android; Wear OS; web",
        free_tier="Unlimited logging and routines, no ads; Premium: programs, advanced analysis, all-time charts, strength standards, plate and warm-up tools",
        trial="14-day Premium trial", usd_month="9.99-12.99", usd_year="49.99-59.99", usd_lifetime="149 'Lyfta for Life' [T: Hevy table]",
        aud_month="19.99 (point)", aud_year="79.99-99.99 (points)", aud_lifetime="not determinable",
        plan_ai="AI workout generator; ready-made programs", social="Follow friends, share workouts, monthly challenges, streaks",
        export="Apple Health; Strava; Health Connect; export not verified (a user reverse-engineered access, note 06)",
        company_scale="8M+ users, 600M+ lifts [C site]; 700M+ lifts [C press page, 25 Nov 2026]",
        revenue_3p="~$500K/month, ~400K downloads/month [T: Adapty, Sep 2026]",
        company="Lindberg Development AS; two founder brothers; small independent team; no funding found",
        momentum="Up: charts free in 5 iOS storefronts; top-10 free on Play in AU and CA; written-review averages drifted down during 2026", threat="High on Android and internationally [I]",
        sources="https://www.lyfta.app/ ; https://www.lyfta.app/subscription ; https://www.lyfta.app/about ; https://www.lyfta.app/press"),
    "repcount": dict(
        positioning="No-frills fast logger: unlimited workouts, routines and exercises free; analytics in a $30/year Premium",
        hq="Sweden [S: Play developer country; Siper Apps AB]", first_release="2013",
        platforms="iPhone (foldable layouts); Android; no watch app; no web app",
        free_tier="Unlimited workouts, routines, custom exercises, sync, no ads; Premium: charts, PRs, supersets/drop sets, CSV export, in-workout history",
        trial="1 week on annual (iOS)", usd_month="4.99", usd_year="29.99", usd_lifetime="none", aud_month="6.99",
        aud_year="39.99", aud_lifetime="none", plan_ai="None", social="None (share image)",
        export="CSV export (Premium); Apple Health; Health Connect; Shortcuts", company_scale="2M+ downloads [C]",
        revenue_3p="not found", company="Siper Apps AB; founder-developer plus small team; funding not found",
        momentum="Steady: 12 releases in 90 days; statistics redesign Oct 2026", threat="Low-medium [I]",
        sources="https://www.repcountapp.com/ ; https://www.repcountapp.com/pricing ; https://www.repcountapp.com/about"),
    "setgraph": dict(
        positioning="'Fastest' set logging built around progressive overload and flexible lists, plus an AI planner",
        hq="United States [S: Play developer country; Setgraph LLC]", first_release="2017",
        platforms="iPhone; iPad; Apple Watch; Android (rated 3.97)",
        free_tier="Limited free tier ('Unlock unlimited access with a Pro Membership'); exact caps not found", trial="not found",
        usd_month="9.99", usd_year="59.99", usd_lifetime="199.99", aud_month="9.99", aud_year="59.99", aud_lifetime="209.99",
        plan_ai="AI Workout Planner (goal, body-area priorities, activity types)", social="Folder sharing by link; share cards",
        export="CSV export; Apple Health", company_scale="67,000+ lifters, 50M+ sets [C site]",
        revenue_3p="$20-30K/month [T: Adapty/ScreensDesign snippets, conflicting]",
        company="Setgraph LLC; founder not found", momentum="Steady on iOS (monthly releases); Android last updated Sep 2026",
        threat="Low [I]", sources="https://setgraph.app/ ; https://apps.apple.com/us/app/id1209781676"),
    "boostcamp": dict(
        positioning="Free library of 14,000+ programs (130+ from named coaches) with a built-in tracker; 'no spreadsheet' for program followers",
        hq="United States [C: Brooklyn, NY; BPM Health Co.]", first_release="2020",
        platforms="iPhone; iPad; Apple Watch (since 2 Dec 2026); Android; web program pages",
        free_tier="Programs, tracker, uncapped program builder; plate calculator 10 uses; Pro: personalised programs, auto progression, analytics, 20+ exclusive programs",
        trial="7 days on annual", usd_month="14.99", usd_year="59.99", usd_lifetime="none", aud_month="22.99", aud_year="99.99",
        aud_lifetime="none",
        plan_ai="AI coach questionnaire to program; create programs with AI (Mar 2026); Auto Progression (Pro, Oct 2026); Smart Workouts (Dec 2026); AI support assistant",
        social="Community feed (Jul 2026), photos, compare lifts with friends", export="Apple Health; export not found (users cite its absence, note 06)",
        company_scale="1.5M+ lifters, 120M+ workouts [C site]; 1.3M and 300M+ [C store text]",
        revenue_3p="not found (<$10K/month AppGoblin snippet, low reliability)",
        company="BPM Health Co.; two co-founders; pre-seed 2021 (Hustle Fund) [T]; Eric Helms advisor",
        momentum="Up in product: watch app, community, auto progression all shipped in H2 2026; recent written reviews are weak on iOS (see written_reviews columns)", threat="Medium-high for program followers [I]",
        sources="https://www.boostcamp.app/ ; https://www.boostcamp.app/pro ; https://www.boostcamp.app/about ; https://apps.apple.com/us/app/id1529354455"),
    "stronglifts": dict(
        positioning="Single-method guided 5x5 barbell app for beginners and returners with automatic progression and deloads; hard paywall",
        hq="Founder in Belgium [C]; Play developer country Hong Kong [S]", first_release="2011 (site 2007)",
        platforms="iPhone; iPad; Apple Watch; Mac (Apple silicon); Android",
        free_tier="None: 'requires a subscription to use'", trial="7 days on yearly", usd_month="11.99", usd_year="59.99",
        usd_lifetime="none; 5-year 199.99-239.99", aud_month="17.99", aud_year="89.99", aud_lifetime="5-year 299.99-399.99",
        plan_ai="Rule-based automatic progression and deload; no AI", social="None",
        export="Apple Health; iOS-Android sync; export not verified", company_scale="5M+ downloads, 30M+ workouts [C site]; 3M+ lifters [C store text]",
        revenue_3p="~$50K/month [T: Adapty band, Oct 2026]; <$10K [T: AppGoblin]",
        company="Stronglifts Limited; founder Mehdi Hadim; self-funded", momentum="Down: subscription-only since Aug 2025 on Android and Jan 2026 on iOS per reviewers, and recent written reviews have collapsed (see written_reviews columns); rebuilt watch app Oct 2026; Play rating 4.17 with 18.5% one-star",
        threat="Low (niche); a paywall warning [I]", sources="https://stronglifts.com/app/ ; https://stronglifts.com/about/ ; https://apps.apple.com/us/app/id488580022"),
    "fitnotes": dict(
        positioning="Free, ad-free, offline Android notebook with CSV export and no account", hq="United Kingdom [S: Play developer country]",
        first_release="2013", platforms="Android only ('no plans' for iOS)", free_tier="Everything free; no ads; no in-app purchases",
        trial="n/a", usd_month="0", usd_year="0", usd_lifetime="0 (optional Supporter app 6.99)", aud_month="0", aud_year="0",
        aud_lifetime="0", plan_ai="None", social="None", export="CSV export; device, Drive or Dropbox backup; Android automatic backup",
        company_scale="not stated by the developer", revenue_3p="not found", company="Individual developer; donations via Supporter app",
        momentum="Slow: last update 24 Oct 2025; still #1 for 'gym log' and 'workout log' on Play US", threat="Medium: the free benchmark on Android [I]",
        sources="https://www.fitnotesapp.com/ ; https://www.fitnotesapp.com/faq/ ; https://play.google.com/store/apps/details?id=com.github.jamesgay.fitnotes"),
    "symmetry": dict(
        positioning="AI-built routine, per-set weights (Pro), ranks and a social feed for aesthetics-minded young lifters; Spanish-speaking origin",
        hq="United States (Dover, Delaware registration) [C]; founders from Spain; remote", first_release="2025 (6 Jun 2025)",
        platforms="iPhone; Android; no watch app; no web app",
        free_tier="Logging, AI custom routine, up to 4 routines and 2 plans, ranks, no ads; Pro: weight and reps for every set, assistant",
        trial="annual trial product listed; reviewers report none", usd_month="14.99", usd_year="49.99-59.99 (offer 34.99)",
        usd_lifetime="none", aud_month="22.99", aud_year="59.99-79.99 (offer 29.99-39.99)", aud_lifetime="none",
        plan_ai="AI routine builder; AI body scan from a photo; Symmetry Intelligence assistant; automatic progressive overload (Pro)",
        social="Feed, friends, tags, head-to-head challenges, 9 ranks", export="Import from Hevy, Strong, Liftoff; Apple Health; Health Connect; export not found",
        company_scale="3.5M+ downloads, 50,000+ subscribers [C Oct 2026]; 1M+ active users [C May 2026]",
        revenue_3p="not found", company="Symmetry Club LLC; three co-founders who previously ran YouTube channels (350K+, 50K+, 20K+ subscribers) [C]; 15 people listed; funding not found",
        momentum="Steep: 0 to 3.5M downloads and 50,000 paying subscribers in 16 months; TikTok creators since Jan 2026", threat="Medium-high with young and Spanish-speaking lifters [I]",
        sources="https://www.symmetry.club/ ; https://symmetry.club/en/articles/rc-app-week-ny ; https://symmetry.club/llms.txt ; https://apps.apple.com/us/app/id6474446718"),
    "alpha": dict(
        positioning="Evidence-based hypertrophy planner that recommends weight and reps for every set; logging itself stays free",
        hq="Germany [C: Eschborn; Alpha Progression GmbH]", first_release="2019 (launch Jan 2020)",
        platforms="iPhone; Android; no watch app; no web logger",
        free_tier="Unlimited logging, 795 exercise videos, own plans, records, CSV export, no ads, no account; Pro: generator, per-set recommendations, charts, periodization, calculators",
        trial="14 days on yearly", usd_month="12.99", usd_year="79.99", usd_lifetime="none", aud_month="19.99", aud_year="119.99",
        aud_lifetime="none", plan_ai="Plan and workout generator; per-set progression recommendations; RIR, periodization, deloads (algorithmic, not labelled AI)",
        social="Plan sharing only", export="CSV export (free); Apple Health; Health Connect",
        company_scale="5M+ downloads, 25M+ workouts, 40K+ ratings [C]", revenue_3p="~$65K/month iOS [T: ScreensDesign snippet]",
        company="Alpha Progression GmbH; two founders; bootstrapped; small team",
        momentum="Steady: 2 to 13 app languages in 2026; Live Activity Apr 2026", threat="Medium in hypertrophy niche and in Germany [I]",
        sources="https://alphaprogression.com/en ; https://alphaprogression.com/llms.txt ; https://apps.apple.com/us/app/id1462277793"),
    "strengthlog": dict(
        positioning="'The world's most generous workout tracker' from a Swedish evidence-based content brand: free unlimited logging, 200+ programs, premium analytics",
        hq="Sweden [C: Styrkelabbet AB]", first_release="2018 (blog 2011)",
        platforms="iPhone; iPad; Apple Watch; Android; Wear OS",
        free_tier="Unlimited logging, 600+ exercises, up to 5 programs/templates, linear progression, 25 friends, no ads; Premium: unlimited programs, double/triple progression, advanced stats, premium programs, MCP",
        trial="14 days (first-time Premium)", usd_month="16.90", usd_year="109.00", usd_lifetime="none", aud_month="24.90",
        aud_year="159.00", aud_lifetime="none", plan_ai="No in-app AI; MCP connector for ChatGPT/Claude (read; optional calendar write) in Premium",
        social="Friends (max 25, no public profiles), fist bumps, challenges, Strength Levels", export="Strava both ways; Apple Health; Health Connect; MCP",
        company_scale="100,000+ monthly users [C]", revenue_3p="not found", company="Styrkelabbet AB; three co-founders; seven people; no funding found",
        momentum="Up: v8 Strength Levels (Feb 2026), v9 redesign and social/AI/Strava (Sep-Oct 2026)", threat="Low-medium [I]",
        sources="https://www.strengthlog.com/app/ ; https://www.strengthlog.com/about/ ; https://apps.apple.com/us/app/id1434229662"),
    "mfworkouts": dict(
        positioning="Premium rule-based program generator and detailed tracker from Stronger By Science, bundled with the MacroFactor nutrition app",
        hq="United States [S: Play developer country]", first_release="2026 (12 Jan 2026)",
        platforms="iPhone; iPad; Android; no watch app",
        free_tier="None ('premium by design')", trial="7 days", usd_month="11.99", usd_year="71.99 (bundle 89.99)", usd_lifetime="none",
        aud_month="19.99", aud_year="99.99 (bundle 149.99)", aud_lifetime="none",
        plan_ai="Smart Generation and Smart Progression: 'rule-based logic, not generative AI'", social="None",
        export="'Export your data any time'; spreadsheet program import; no import of history from other apps; shared metrics with MacroFactor",
        company_scale="200k+ downloads [C site]", revenue_3p="~$200K/month [T: Adapty, Sep 2026]",
        company="Stronger By Science Technologies LLC; no outside funding [T]", momentum="Up: 24 releases in 11 months; German added Nov 2026",
        threat="Medium in the premium, evidence-based niche [I]",
        sources="https://macrofactor.com/workouts/ ; https://macrofactor.com/workouts/price/ ; https://apps.apple.com/us/app/id6737156524"),
    # ---- B-list (brief) ----
    "stronger": dict(positioning="Coached plan + strength score and 18 ranks; rebuilt as v7.0 in Nov 2026", hq="United Kingdom [S]", first_release="2022",
        platforms="iPhone; Android (last updated Apr 2026)", free_tier="Disputed: description says logging free; reviews report a forced paywall (note 04)", trial="7 days on annual [T: Hevy table]",
        usd_month="12.99 (also 19.99)", usd_year="39.99-69.99", usd_lifetime="none", aud_month="19.99", aud_year="59.99-99.99", aud_lifetime="none",
        plan_ai="Coach plan sets weekly weights; readiness insights", social="Ranks", export="not found", company_scale="2M+ lifters [C store text]",
        revenue_3p="~$50K/month [T: Adapty band]", company="Atlas Smart Technologies LTD", momentum="Relaunch Nov 2026 (v7.0) after a hard paywall that reviewers date to Dec 2025-Jan 2026 and rate poorly (see written_reviews columns)", threat="Low-medium [I]",
        sources="https://apps.apple.com/us/app/id1621719397"),
    "gymwp": dict(positioning="Brazilian planner-tracker with ready plans by goal; huge Android base, ad-supported", hq="Brazil [S]", first_release="2016 (Android)",
        platforms="Android; iPhone; Apple Watch", free_tier="Free tier with ads on Android", trial="not found", usd_month="9.99", usd_year="49.99-59.99",
        usd_lifetime="none", aud_month="12.99", aud_year="59.99", aud_lifetime="none", plan_ai="Personalised plan; Smart Suggestions (Jul 2026)", social="Year retrospective",
        export="not found", company_scale="5M+ users [C Play text]", revenue_3p="not found", company="Leal Apps LTDA", momentum="Stable; #12 grossing on Play Brazil",
        threat="Low outside Brazil [I]", sources="https://play.google.com/store/apps/details?id=com.lealApps.pedro.gymWorkoutPlan ; https://apps.apple.com/us/app/id1524374229"),
    "bgstudio": dict(positioning="Ad-supported Android tracker with generated routines; volume play in India and Brazil", hq="Vietnam [S]", first_release="2024",
        platforms="Android only", free_tier="Free with ads; IAP $3.99-$79.99", trial="not found", usd_month="not found", usd_year="not found", usd_lifetime="not found",
        aud_month="", aud_year="", aud_lifetime="", plan_ai="Routine generated from profile and equipment", social="not found", export="not found", company_scale="not found",
        revenue_3p="not found", company="BG.Studio", momentum="11.2M installs in 27 months; no update since 27 Oct 2026", threat="Low for a paid product; shows Android demand [I]",
        sources="https://play.google.com/store/apps/details?id=com.asianmobile.gymworkout"),
    "gymday": dict(positioning="Planner and log with built-in classic programs (StrongLifts, Madcow, PPL); solo developer", hq="Canada [S]", first_release="2017 (Android)",
        platforms="Android; iPhone; Apple Watch (new Nov 2026)", free_tier="Free core; Premium unlocks extras", trial="not found", usd_month="5.99", usd_year="29.99",
        usd_lifetime="79.99", aud_month="", aud_year="", aud_lifetime="", plan_ai="None; 'Coach' subscription $4.99/month", social="None", export="not found",
        company_scale="not found", revenue_3p="not found", company="Individual developer (Daily Strength)", momentum="Active: 16 iOS releases in 90 days", threat="Low [I]",
        sources="https://apps.apple.com/us/app/id1409190654 ; https://play.google.com/store/apps/details?id=com.anthonyng.workoutapp"),
    "befit": dict(positioning="Brazilian planner-tracker with tailored plans and muscle recovery; #3 grossing on Play Brazil", hq="Brazil [S]", first_release="2025",
        platforms="iPhone; iPad; Apple Watch; Android", free_tier="Free start; subscription for plans", trial="not found", usd_month="19.99-23.99", usd_year="34.99-69.99",
        usd_lifetime="none", aud_month="", aud_year="", aud_lifetime="", plan_ai="Tailored plan; import workouts from a photo or document (Dec 2026)", social="In-app events", export="not found",
        company_scale="3.5M+ users [C iOS text]; 2.5M+ [C Play text]", revenue_3p="not found", company="3APPS SOLUTIONS AND ADVISORY LTDA", momentum="Fast in Brazil; Befit 3.0",
        threat="Low outside Brazil [I]", sources="https://apps.apple.com/us/app/id6504535443 ; https://play.google.com/store/apps/details?id=app.befit"),
    "myworkoutplan": dict(positioning="Customisable plan player and log; 7,600+ exercises; cheapest subscription in the set", hq="United States [S]", first_release="2016 (Android)",
        platforms="Android; Wear OS; iPhone; iPad; Apple Watch", free_tier="Free with ads on Android; Pro removes limits", trial="not found", usd_month="2.99", usd_year="19.99",
        usd_lifetime="none", aud_month="", aud_year="", aud_lifetime="", plan_ai="AI plans (11 Dec 2026); hypertrophy targets per muscle", social="Shared plans", export="not found",
        company_scale="not found", revenue_3p="not found", company="MyWorkoutPlan LLC", momentum="Relaunched as 3.0 in Nov 2026", threat="Low [I]",
        sources="https://apps.apple.com/us/app/id1444899366 ; https://play.google.com/store/apps/details?id=com.myworkoutplan.myworkoutplan"),
    "gymup": dict(positioning="Workout notebook with 60+ coach programs and community discussion; Russian-origin, Android-first", hq="Russia [S]", first_release="2013 (Android)",
        platforms="Android; Wear OS; iPhone; Apple Watch", free_tier="Free core; features sold a la carte ($1.99) or Pro", trial="not found", usd_month="4.99", usd_year="24.99 (also 9.99)",
        usd_lifetime="99.99", aud_month="", aud_year="", aud_lifetime="", plan_ai="'AI Analysis' in iOS subtitle", social="Program and exercise discussions", export="Health Connect; backup",
        company_scale="not found", revenue_3p="not found", company="Individual developer (Iron Lab)", momentum="Active on Android; iOS small (28 US ratings)", threat="Low [I]",
        sources="https://play.google.com/store/apps/details?id=com.adaptech.gymup ; https://apps.apple.com/us/app/id1560475376"),
    "burnfit": dict(positioning="Korean '10-second' logger with AI planner, meals and body tracking", hq="South Korea [S]", first_release="2020",
        platforms="iPhone; Apple Watch; Android", free_tier="Free with ads on Android; PRO subscription", trial="not found", usd_month="9.99", usd_year="49.99-69.99",
        usd_lifetime="none", aud_month="14.99", aud_year="69.99-99.99", aud_lifetime="none", plan_ai="AI workout planner", social="not found", export="not found",
        company_scale="2M+ users, 85M+ workout logs [C]", revenue_3p="not found", company="Bunnit Co Ltd.", momentum="Very active: 24 iOS releases in 90 days", threat="Low outside Korea [I]",
        sources="https://apps.apple.com/us/app/id1503464984 ; https://play.google.com/store/apps/details?id=com.bunnit.haja.android"),
    "gymkeeper": dict(positioning="Android log with one-time purchase, no subscription, no ads", hq="Russia [S]", first_release="2018", platforms="Android only (iOS app of that name is another developer)",
        free_tier="Free core; one-time unlock", trial="n/a", usd_month="none", usd_year="none", usd_lifetime="one-time (IAP $0.99-$39.99)", aud_month="", aud_year="", aud_lifetime="",
        plan_ai="None", social="None", export="TXT and CSV export", company_scale="not found", revenue_3p="not found", company="GDev", momentum="Slow: last update 30 Mar 2026",
        threat="Low [I]", sources="https://play.google.com/store/apps/details?id=com.kg.app.sportdiary"),
    "gymwork": dict(positioning="Korean tracker with routines from pro athletes and influencers", hq="South Korea [S]", first_release="2022", platforms="Android (store text also cites App Store)",
        free_tier="not found", trial="not found", usd_month="not found", usd_year="not found", usd_lifetime="not found", aud_month="", aud_year="", aud_lifetime="",
        plan_ai="Custom routine builder", social="not found", export="not found", company_scale="1M+ users [C Play text]", revenue_3p="not found", company="Gymwork (Korea)",
        momentum="Active (updated 1 Dec 2026)", threat="Low outside Korea [I]", sources="https://play.google.com/store/apps/details?id=pro.godok.gymwork"),
    "progression": dict(positioning="Decade-old ad-free Android gym log with programs", hq="Sweden [S]", first_release="2013", platforms="Android only (iOS 'Progression' is another developer)",
        free_tier="Unlimited sessions free; IAP $3.49-$159.99", trial="not found", usd_month="not found", usd_year="not found", usd_lifetime="not found", aud_month="", aud_year="", aud_lifetime="",
        plan_ai="None", social="None", export="not found", company_scale="~500,000 users [C]", revenue_3p="not found", company="Individual developer", momentum="Slow: last update 16 Jun 2026",
        threat="Low [I]", sources="https://play.google.com/store/apps/details?id=workout.progression.lite"),
    "gainsfire": dict(positioning="Deliberately bare pen-and-paper style logger; tip-jar monetisation", hq="Germany [S]", first_release="2021", platforms="Android; iPhone; iPad",
        free_tier="Free with ads on Android; tips and 'Professional' packs", trial="n/a", usd_month="none", usd_year="none", usd_lifetime="tips 1.49-9.99; Professional 44.99-129.99",
        aud_month="", aud_year="", aud_lifetime="", plan_ai="None", social="None", export="Apple Health", company_scale="not found", revenue_3p="not found", company="Individual developer",
        momentum="Slow: one release in 2026", threat="Low [I]", sources="https://apps.apple.com/us/app/id1170920787 ; https://play.google.com/store/apps/details?id=one.mygym.app"),
    "fithero": dict(positioning="Free, ad-free tracker with 400+ video exercises; optional premium", hq="United States [S]", first_release="2019", platforms="iPhone; Android",
        free_tier="'Free to use and with no ads'", trial="not found", usd_month="5.99", usd_year="39.99 (also 29.99)", usd_lifetime="none", aud_month="9.99", aud_year="44.99",
        aud_lifetime="none", plan_ai="None", social="Live workouts (Nov 2026)", export="not found", company_scale="not found", revenue_3p="not found", company="FitHero, LLC",
        momentum="Active; sister app FlexHero (Sep 2026)", threat="Low [I]", sources="https://apps.apple.com/us/app/id1465707550 ; https://fithero.app"),
    "gravitus": dict(positioning="2015 lifting log relaunched in 2026 with auto-progressing programs and a Strength Score", hq="United States [I]", first_release="2015",
        platforms="iPhone; Apple Watch; Android (launched 30 Aug 2026)", free_tier="Free logging, no ads; Pro automates progression", trial="not found", usd_month="7.99-12.99",
        usd_year="49.99-79.99", usd_lifetime="none", aud_month="", aud_year="", aud_lifetime="", plan_ai="Programs that add weight automatically (Pro)", social="not found", export="not found",
        company_scale="not found", revenue_3p="not found", company="Gravitus, Inc.", momentum="Relaunch: 11 releases in 90 days", threat="Low [I]",
        sources="https://apps.apple.com/us/app/id965383840 ; https://play.google.com/store/apps/details?id=com.gravitus.app"),
    "gymaholic": dict(positioning="Apple-ecosystem tracker centred on Apple Watch with 850+ 3D-animated exercises", hq="not found", first_release="2013",
        platforms="iPhone; iPad; Apple Watch; Apple TV; Vision Pro; no Android found", free_tier="Free core; subscription or legacy one-time unlocks", trial="not found", usd_month="3.99",
        usd_year="31.99", usd_lifetime="legacy one-time 4.99 / 14.99", aud_month="", aud_year="", aud_lifetime="", plan_ai="AI workout generator on Apple Intelligence (Sep 2026)", social="None",
        export="iCloud; Apple Health", company_scale="not found", revenue_3p="not found", company="Individual developer", momentum="Moderate: 3 releases in 90 days", threat="Low [I]",
        sources="https://apps.apple.com/us/app/id648518560"),
    "gymbook": dict(positioning="Minimalist iOS log with a la carte features and a $22.99 lifetime; collects no data", hq="Germany [I: GmbH]", first_release="2013",
        platforms="iPhone; iPad; Apple Watch; no Android found", free_tier="Free core; features $3.99-$5.99 each or Pro", trial="not found", usd_month="1.99", usd_year="8.99",
        usd_lifetime="22.99", aud_month="2.99", aud_year="14.99", aud_lifetime="39.99", plan_ai="None; ready-made templates (Nov 2026)", social="None", export="Export add-on $3.99",
        company_scale="not found", revenue_3p="not found", company="Appwise GmbH", momentum="Active: 11 releases in 90 days", threat="Low; price reference [I]",
        sources="https://apps.apple.com/us/app/id650113307"),
    "arrow": dict(positioning="Workout tracker joined to a macro tracker: training and diet in one loop; iPhone only", hq="United States [I: LLC]", first_release="2023",
        platforms="iPhone only; no Android found", free_tier="not found; Gold and Diamond tiers", trial="not found", usd_month="4.39-5.99 (Gold)", usd_year="29.99-34.99 (Gold); 49.99-79.99 (Diamond)",
        usd_lifetime="none", aud_month="", aud_year="", aud_lifetime="", plan_ai="AI workout planner; meal photo scan; adaptive macro targets", social="not found", export="Apple Health",
        company_scale="15,000+ ratings worldwide [C]", revenue_3p="not found", company="LevelUp App Studios LLC", momentum="Nutrition added Nov 2026; 14 releases in 90 days",
        threat="Low-medium [I]", sources="https://apps.apple.com/us/app/id6451746641"),
    "keeptrainer": dict(positioning="International edition of China's Keep: AI plans, 3D demos and a gym log; low maintenance", hq="China / Hong Kong [S]", first_release="2017",
        platforms="iPhone; iPad; Apple Watch; Apple TV; Android", free_tier="Free download; premium plans", trial="not found", usd_month="not found (Play IAP $0.99-$69.99)", usd_year="not found",
        usd_lifetime="none", aud_month="", aud_year="", aud_lifetime="", plan_ai="AI personalised plans", social="not found", export="not found", company_scale="not found", revenue_3p="not found",
        company="Calorie Technology HK / Keep", momentum="Down: bug-fix updates only; last iOS update 29 Jun 2026", threat="Low [I]",
        sources="https://apps.apple.com/us/app/id1287964023 ; https://play.google.com/store/apps/details?id=com.gotokeep.keep.intl"),
    "musclewiki": dict(positioning="Exercise directory (body-map finder, 1,600+ videos) extended into a tracker and routine generator", hq="Cayman Islands [I: SEZC entity]", first_release="2016",
        platforms="iPhone; iPad; Apple Watch; Android (3.07M installs, own Play check); website", free_tier="Ad-free core on iOS, works offline; subscription for extras", trial="not found",
        usd_month="4.99", usd_year="29.99", usd_lifetime="none", aud_month="", aud_year="", aud_lifetime="", plan_ai="AI routine generator", social="None",
        export="PDF, CSV and Excel export (Nov 2026)", company_scale="not found", revenue_3p="not found", company="MuscleWiki SEZC", momentum="Moderate", threat="Low-medium: content moat [I]",
        sources="https://apps.apple.com/us/app/id1096827640 ; https://play.google.com/store/apps/details?id=com.musclewiki.macro"),
    "volt": dict(positioning="Sport-specific strength and conditioning plans by certified coaches, personalised by 'Cortex AI'; team/B2B roots", hq="United States [S]", first_release="2017",
        platforms="iPhone; iPad; Android", free_tier="Subscription", trial="not found", usd_month="9.99-19.99", usd_year="64.99-129.99", usd_lifetime="none", aud_month="", aud_year="", aud_lifetime="",
        plan_ai="Cortex AI load personalisation", social="Team features", export="not found", company_scale="2M+ athletes [C]", revenue_3p="not found", company="Volt Athletics, Inc.",
        momentum="New flexible programs Oct 2026", threat="Low for a logger; adjacent [I]", sources="https://apps.apple.com/us/app/id1189345596"),
    "liftosaur": dict(positioning="Most customisable tracker: scriptable progression (Liftoscript), built-in GZCLP and 5/3/1, open source", hq="United States [S]", first_release="2020",
        platforms="iPhone; iPad; Apple Watch; Android; web (PWA)", free_tier="Core tracking free; premium adds extras", trial="not found", usd_month="4.99", usd_year="39.99",
        usd_lifetime="99.99", aud_month="6.49", aud_year="49.99", aud_lifetime="129.99", plan_ai="Scripted automatic progression; MCP server", social="Friends with program editing (Nov 2026)",
        export="Open source; API and MCP", company_scale="not found", revenue_3p="~$3K/month [T: Starter Story summary, 2024]", company="Liftosaur, LLC; solo developer",
        momentum="Active: Apple Watch app, friends", threat="Low in volume, high in enthusiast mindshare [I]", sources="https://www.liftosaur.com/ ; https://apps.apple.com/us/app/id1661880849"),
    "heavyset": dict(positioning="iPhone gym log with a single $19.99 lifetime unlock", hq="United Kingdom [I: Ltd]", first_release="2017", platforms="iPhone only", free_tier="Free with a cap on routine runs",
        trial="n/a", usd_month="none", usd_year="none", usd_lifetime="19.99", aud_month="none", aud_year="none", aud_lifetime="29.99", plan_ai="Suggested values", social="None",
        export="CSV import/export; plain-text routines", company_scale="not found", revenue_3p="not found", company="Runloop Ltd", momentum="Low: one feature release in 2026 after years of SDK updates",
        threat="Low; price reference [I]", sources="https://apps.apple.com/us/app/id1171500310 ; https://www.heavyset.app"),
    "bolt": dict(positioning="Simple iPhone workout journal and discovery; 'App of the Day 2021'", hq="United States [I: LLC]", first_release="2018", platforms="iPhone only",
        free_tier="Free core; Bolt Pro", trial="not found", usd_month="4.99-11.99 (points)", usd_year="29.99-49.99 (points)", usd_lifetime="89.99-99.99 (points)", aud_month="", aud_year="", aud_lifetime="",
        plan_ai="None", social="SharePlay workouts", export="Cloud backup", company_scale="not found", revenue_3p="not found", company="nomtasticapps, LLC",
        momentum="Low: one bug-fix release in 2026; last feature release Oct 2024", threat="Low [I]", sources="https://apps.apple.com/us/app/id1439649927"),
    "iron": dict(positioning="Free, private, account-less iPhone tracker; unmaintained since 2022 yet still top-10 for 'gym tracker'", hq="not found", first_release="2019",
        platforms="iPhone; iPad; Apple Watch", free_tier="Completely free since Aug 2022", trial="n/a", usd_month="0", usd_year="0", usd_lifetime="0", aud_month="0", aud_year="0", aud_lifetime="0",
        plan_ai="None", social="None", export="Plain-text and JSON export; Apple Health", company_scale="not found", revenue_3p="none", company="Individual developer",
        momentum="Dormant: no developer release since 2022", threat="Low; evidence of unmet demand for a free private logger [I]", sources="https://apps.apple.com/us/app/id1479893244"),
    "stacked": dict(positioning="100% free iPhone tracker tied to a supplement brand's blog; dormant", hq="United States [I]", first_release="2017", platforms="iPhone only", free_tier="Fully free",
        trial="n/a", usd_month="0", usd_year="0", usd_lifetime="0", aud_month="0", aud_year="0", aud_lifetime="0", plan_ai="None", social="None", export="not found", company_scale="not found",
        revenue_3p="none", company="M4L, Inc.", momentum="Dormant: last update 7 Jun 2022", threat="None [I]", sources="https://apps.apple.com/us/app/id1116989938"),
    "logr": dict(positioning="New (Sep 2026) numbers-first log with strength ranks, suggested sets and aggressive paywall testing", hq="United States [I: Inc.]", first_release="2026 (17 Sep 2026)",
        platforms="iPhone; iPad; Android listing under another publisher name", free_tier="not found", trial="not found", usd_month="12.99 (exit offers 6.99-8.99)",
        usd_year="39.99 (exit offers 19.99-24.99)", usd_lifetime="none", aud_month="", aud_year="", aud_lifetime="", plan_ai="Suggested weight and reps from recent sessions; ranks with 'Top X%'",
        social="Share cards", export="not found", company_scale="not found", revenue_3p="not found", company="Lurnex, Inc.",
        momentum="Launch burst: 25 releases in 72 days; free charts in GB, CA, DE with 28 US ratings", threat="Low now; shows paid-acquisition entry [I]",
        sources="https://apps.apple.com/us/app/id6809832168 ; https://getlogr.app"),
}

COLS = ["app", "list", "ios_app_id", "gp_app_id", "ios_developer", "gp_developer", "hq", "first_release", "positioning",
        "platforms", "free_tier", "trial", "usd_month", "usd_year", "usd_lifetime", "aud_month", "aud_year", "aud_lifetime",
        "plan_and_ai_features", "social_features", "integrations_export",
        "ios_us_rating_count", "ios_us_rating", "ios_au_rating_count", "ios_gb_rating_count", "ios_hf_chart_ranks",
        "ios_kw_top10_us", "ios_kw_top50_us", "ios_best_keyword_us", "ios_release_date", "ios_last_update",
        "ios_releases_last_90d", "ios_avg_days_between_releases",
        "gp_max_installs", "gp_ratings", "gp_score", "gp_one_star_share_pct", "gp_chart_ranks", "gp_kw_top10_us",
        "gp_best_keyword_us", "gp_released", "gp_last_update", "gp_ads", "gp_iap_range",
        "written_reviews_12m_avg_ios_us", "written_reviews_12m_avg_gp_us", "top_theme_in_low_star_reviews_ios_us",
        "top_theme_in_low_star_reviews_gp_us", "gp_dev_reply_share_low_star_pct", "written_review_label",
        "company_stated_scale", "third_party_revenue_estimate", "company_facts", "momentum_2025_2026", "threat_to_new_entrant",
        "key_sources", "store_data_label", "curated_label", "as_of"]


def load_reviews():
    """Written-review statistics of the review-mining job (US storefronts), keyed by (store, store app id).

    avg   = average stars of written reviews dated within 12 months of 11 Dec 2026 (n = reviews);
    theme = most-mentioned theme among 1-2-star reviews (keyword match; needs at least 20 such reviews);
    reply = share of 1-2-star Google Play reviews that carry a developer reply.
    """
    d = os.path.join(DATA, "reviews", "trackers")
    try:
        stats = [r for r in csv.DictReader(open(os.path.join(d, "review_stats_trackers.csv"), encoding="utf-8")) if r["country"] == "us"]
        themes = [r for r in csv.DictReader(open(os.path.join(d, "theme_matrix_trackers.csv"), encoding="utf-8")) if r["country"] == "us"]
    except OSError:
        return {}
    top = {}
    for r in themes:
        k = (r["app"], r["store"])
        if int(r["n_1_2_star"]) >= 20 and (k not in top or int(r["hits_1_2_star"]) > int(top[k]["hits_1_2_star"])):
            top[k] = r
    out = {}
    for r in stats:
        short = "" if r["sample_covers_12m"] == "True" else "; sample starts %s" % r["recent_first_date"]
        t = top.get((r["app"], r["store"]))
        out[(r["store"], str(r["app_id"]))] = {
            "avg": "%.2f (n=%d%s)" % (float(r["avg_last_12m"]), int(float(r["n_last_12m"])), short),
            "theme": ("%s %.0f%% (n=%s)" % (t["theme"], 100.0 * int(t["hits_1_2_star"]) / int(t["n_1_2_star"]), t["n_1_2_star"])) if t else "too few 1-2-star reviews to rank",
            "reply": r.get("dev_reply_share_1_2_star_pct", ""),
        }
    return out


def main():
    facts = json.load(open(sys.argv[1], encoding="utf-8"))
    rev = load_reviews()
    out = sys.argv[2]
    cad = {}
    vh = os.path.join(DATA, "profiles", "strength_trackers_version_history.csv")
    if os.path.exists(vh):
        by = {}
        for r in csv.DictReader(open(vh, encoding="utf-8")):
            if r["release_date"]:
                by.setdefault(r["app_key"], []).append(dt.date.fromisoformat(r["release_date"]))
        for k, ds in by.items():
            ds.sort()
            cad[k] = (sum(1 for d in ds if (ASOF - d).days <= 90),
                      round((ds[-1] - ds[0]).days / max(1, len(ds) - 1), 1))
    rows = []
    for r in facts:
        i = r.get("ios") or {}
        g = r.get("gp") or {}
        c = CURATED.get(r["key"], {})
        h = [g.get("hist_%d" % k) or 0 for k in range(1, 6)] if g else []
        one = round(100.0 * h[0] / sum(h), 1) if h and sum(h) else ""
        gp_charts = "; ".join("%s#%s" % (k.replace("health_fitness|", "").replace("top_", "").replace("|", ":"), v)
                              for k, v in (g.get("chart_ranks") or {}).items()) if g else ""
        row = {
            "app": r["name"], "list": r["list"], "ios_app_id": r["ios_id"] or "", "gp_app_id": r["gp_id"] or "",
            "ios_developer": i.get("developer", ""), "gp_developer": g.get("developer", ""),
            "hq": c.get("hq", g.get("developer_country", "") and "%s [S: Play developer country]" % g.get("developer_country")),
            "first_release": c.get("first_release", (i.get("release_date") or g.get("released_date") or "")[:4]),
            "positioning": c.get("positioning", ""), "platforms": c.get("platforms", ""),
            "free_tier": c.get("free_tier", ""), "trial": c.get("trial", ""),
            "usd_month": c.get("usd_month", ""), "usd_year": c.get("usd_year", ""), "usd_lifetime": c.get("usd_lifetime", ""),
            "aud_month": c.get("aud_month", ""), "aud_year": c.get("aud_year", ""), "aud_lifetime": c.get("aud_lifetime", ""),
            "plan_and_ai_features": c.get("plan_ai", ""), "social_features": c.get("social", ""),
            "integrations_export": c.get("export", ""),
            "ios_us_rating_count": i.get("rating_count_us", ""), "ios_us_rating": i.get("avg_rating_us", ""),
            "ios_au_rating_count": i.get("rating_count_au", ""), "ios_gb_rating_count": i.get("rating_count_gb", ""),
            "ios_hf_chart_ranks": i.get("hf_chart_ranks", "") or "",
            "ios_kw_top10_us": i.get("kw_top10_us", ""), "ios_kw_top50_us": i.get("kw_top50_us", ""),
            "ios_best_keyword_us": ("%s #%s" % (i.get("best_keyword_us"), i.get("best_kw_rank_us"))) if i.get("best_keyword_us") else "",
            "ios_release_date": i.get("release_date", ""), "ios_last_update": i.get("current_version_date", ""),
            "ios_releases_last_90d": cad.get(r["key"], ("", ""))[0], "ios_avg_days_between_releases": cad.get(r["key"], ("", ""))[1],
            "gp_max_installs": g.get("max_installs", ""), "gp_ratings": g.get("ratings", ""), "gp_score": g.get("score", ""),
            "gp_one_star_share_pct": one, "gp_chart_ranks": gp_charts, "gp_kw_top10_us": g.get("keywords_top10", ""),
            "gp_best_keyword_us": ("%s #%s" % (g.get("best_keyword_us"), g.get("best_keyword_rank_us"))) if g.get("best_keyword_us") else "",
            "gp_released": g.get("released_date", ""), "gp_last_update": g.get("updated_date", ""),
            "gp_ads": g.get("ad_supported", ""), "gp_iap_range": g.get("iap_range", ""),
            "written_reviews_12m_avg_ios_us": rev.get(("app_store", str(r["ios_id"])), {}).get("avg", ""),
            "written_reviews_12m_avg_gp_us": rev.get(("google_play", str(r["gp_id"])), {}).get("avg", ""),
            "top_theme_in_low_star_reviews_ios_us": rev.get(("app_store", str(r["ios_id"])), {}).get("theme", ""),
            "top_theme_in_low_star_reviews_gp_us": rev.get(("google_play", str(r["gp_id"])), {}).get("theme", ""),
            "gp_dev_reply_share_low_star_pct": rev.get(("google_play", str(r["gp_id"])), {}).get("reply", ""),
            "written_review_label": ("store reviews collected 11 Dec 2026, statistics computed by the review-mining job (reviews/trackers/*.csv); "
                                     "written reviews average below the store rating for every app"
                                     if (("app_store", str(r["ios_id"])) in rev or ("google_play", str(r["gp_id"])) in rev) else ""),
            "company_stated_scale": c.get("company_scale", ""), "third_party_revenue_estimate": c.get("revenue_3p", ""),
            "company_facts": c.get("company", ""), "momentum_2025_2026": c.get("momentum", ""),
            "threat_to_new_entrant": c.get("threat", ""), "key_sources": c.get("sources", ""),
            "store_data_label": "store-reported: ios/ios_apps_master_full.json.gz, android/gp_apps_master.json, App Store pages (11 Dec 2026)",
            "curated_label": ("researcher-curated from key_sources; [S]/[C]/[T]/[I] tags inside cells" if c
                              else "store datasets only; not researched further"),
            "as_of": "2026-12-11",
        }
        rows.append(row)
    with open(out, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=COLS)
        w.writeheader()
        for row in rows:
            w.writerow(row)
    print("wrote", out, len(rows), "rows;", sum(1 for r in rows if r["positioning"]), "curated")


if __name__ == "__main__":
    main()
