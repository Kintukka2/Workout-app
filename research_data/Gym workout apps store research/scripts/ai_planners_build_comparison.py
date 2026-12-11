#!/usr/bin/env python3
"""Build profiles/ai_planners_comparison.csv: one row per app in the AI-planner
profile set (15 deep profiles, 16 brief profiles named in the brief, 10 further
tier-1/2 ai_planner apps).

Store columns are read from the project datasets (collected 11 Dec 2026):
  ios/ios_apps_master_full.json.gz, android/gp_apps_master.json
Five Google Play listings missing from gp_apps_master were read on 11 Dec 2026 with
google-play-scraper and are embedded below (GP_EXTRA).
Qualitative columns are the researcher's reading of the sources cited in
profiles/ai_planners_dossiers.md; each carries its evidence label there.

Usage: python3 ai_planners_build_comparison.py   (run from anywhere)
"""
import csv
import gzip
import json
import os

DATA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(DATA, "profiles", "ai_planners_comparison.csv")

# Google Play listings fetched 11 Dec 2026 (not in gp_apps_master.json)
GP_EXTRA = {
    "com.skynetcoaching.expertsystem": dict(title="Evolve Training App", developer="Skynet Coaching Inc", max_installs=14334, installs_bucket="10,000+", ratings=341, score=4.20, released_date="2022-10-18", updated_date="2026-10-19", ad_supported=False),
    "com.bws.appv2": dict(title="Built With Science+", developer="Built With Science", max_installs=185157, installs_bucket="100,000+", ratings=4248, score=4.89, released_date="2024-01-02", updated_date="2026-12-08", ad_supported=False),
    "com.aaptiv.android": dict(title="Aaptiv: Fitness for Everyone", developer="Pear Health Labs", max_installs=2863569, installs_bucket="1,000,000+", ratings=10944, score=3.63, released_date="2016-11-02", updated_date="2026-11-02", ad_supported=False),
    "com.skimble.workouts": dict(title="Workout Trainer AI", developer="Skimble Inc.", max_installs=13899767, installs_bucket="10,000,000+", ratings=98210, score=4.30, released_date="2011-06-29", updated_date="2026-09-16", ad_supported=True),
    "com.apexfitapp.apexfit": dict(title="HealthMeter", developer="Healthmeter Tech Inc.", max_installs=14784, installs_bucket="10,000+", ratings=817, score=4.80, released_date="2026-02-04", updated_date="2026-11-29", ad_supported=False),
    "com.todayfitness.coach": dict(title="hlth.coach", developer="TODAY Fitness", max_installs=12, installs_bucket="10+", ratings="", score="", released_date="2026-10-20", updated_date="2026-11-17", ad_supported=False),
}

NF = "not found"

# (app, depth, ios_id, gp_package, manual facts)
APPS = [
 dict(app="Fitbod", depth="A", ios="1041517543", gp="com.fitbod.fitbod",
  platforms="iPhone, Apple Watch; Android with Wear OS tile",
  positioning="Daily workout generator from equipment, goal, recovery and history ('AI Personal Trainer')",
  map_shape="session generator", engine="learned model: in-house LLM-based next-workout model plus neural-network load prediction (CEO, Dec 2025)",
  llm_chat="Coach Beta in user reviews since Jun 2026 (explains each target; chat overlay); 'Coach Chat' announced (search summary)",
  feedback="logged sets, user edits, per-muscle recovery estimate; no RPE/RIR prompt found", deloads=NF,
  user_control="swap/add/remove exercises, save own workouts, modifiers",
  free_tier="none; 3 free workouts historically; reviewers Nov-Dec 2026 report a card-required 7-day trial", trial="7 days (user-reported)",
  us_month="15.99", us_year="95.99", lifetime="none", au_month="24.99", au_year="149.99",
  company="Fitbod Inc.", hq="San Francisco, USA", founded="2015", team="about 50 (Dec 2025)", funding="$4.66M-5.3M (third-party); cash-flow positive (CEO)",
  scale_cs="$38M ARR, +40% YoY, 100M+ workouts (Dec 2025); 300K+ paid subscribers (Dec 2022)",
  scale_tp="Adapty ~$1M/month App Store, ~100K downloads/month (Oct 2026); Similarweb 556.9K visits (Nov 2026)",
  growth="word of mouth, referrals; Meta, Apple Search Ads, Google, TikTok; ASO; exercise-page SEO; in-app events",
  trajectory="weekly releases with empty notes; price $9.99 -> $12.99 -> $15.99; Coach Beta from mid-2026; sentiment falling",
  reviews="iOS US 90-day written average 3.69 (n=339) vs 4.81 all-time; Play US 12-month 2.97 (n=742)",
  strengths="zero-planning sessions; 1,000+ exercise videos; top search position; watch apps",
  weaknesses="no free tier; billing complaints; odd load suggestions; AI coach splits users (about 11 critical vs 6 favourable of 22 mentions since Jun 2026)",
  lesson="keep the generated-session loop predictable; make AI add-ons optional; publish what changes"),
 dict(app="FitnessAI", depth="A", ios="1446224156", gp="com.fitnessai.android",
  platforms="iPhone, Apple Watch; Android (since Nov 2024)",
  positioning="Algorithm sets sets, reps and weight for every exercise each workout",
  map_shape="session generator", engine="learned model trained on logged workouts (company-stated)", llm_chat="none found",
  feedback="logged performance; 'adaptive recovery'", deloads=NF, user_control="custom routines, exercise swaps",
  free_tier="none (hard paywall after onboarding)", trial="3 days (user-reported)",
  us_month="19.99", us_year="89.99", lifetime="none", au_month="29.99", au_year="149.99",
  company="FitnessAI Inc. (App Store); Appex Group (Google Play)", hq="USA", founded="2019", team="1 (YC directory)", funding="$150K (third-party); sold at ~4x EBITDA, ~$4M ARR (founder's account)",
  scale_cs="5M+ downloads, 100M+ workouts, 500K+ active users (undated)", scale_tp=NF,
  growth="hard paywall, weekly and annual plans, Superwall web funnel, 'AI' search terms, heavy rating prompts",
  trajectory="steady 2026 releases (achievements, light mode, timed exercises); written reviews dominated by billing",
  reviews="iOS US 12-month written average 2.69 (n=81); 26 of latest 50 reviews 1-2 stars, 18 on billing",
  strengths="simple guidance; #1-3 on three 'AI' search terms", weaknesses="billing and cancellation complaints; review nagging; regressions",
  lesson="hard paywalls lift revenue and poison recent reviews"),
 dict(app="SmartGym", depth="A", ios="922744883", gp="", gp_note="not on Google Play (search 2026-12-11)",
  platforms="iPhone, iPad, Mac, standalone Apple Watch; no Android",
  positioning="Apple-platform workout manager and log with Smart Trainer routines",
  map_shape="tracker with suggestions", engine="rule-based Smart Trainer (NSCA/ACSM periodisation, company-stated) plus Apple on-device and private-cloud language models",
  llm_chat="natural-language workout creation (Sep 2026); exercise Q&A", feedback="post-workout effort rating, performance, muscle fatigue", deloads="program rewritten at 'transition points'; no explicit deload rule",
  user_control="full manual routine builder", free_tier="2 routines, 3 workouts of history, 250 exercises", trial="7 days",
  us_month="9.99", us_year="59.99", lifetime="none", au_month="14.99", au_year="89.99",
  company="SmartGym Services LLC", hq=NF, founded="2014 (app release)", team=NF, funding="none found",
  scale_cs="70,000+ five-star reviews; #1 Health & Fitness in 30+ countries", scale_tp="Adapty $100K/month band",
  growth="first with Apple platform features; Apple awards and editorial; press", trajectory="large release every ~2 months; SmartGym 8 (Sep 2026) natural-language creation; iPhone Duo support",
  reviews="iOS US 12-month written average 4.14 (n=335); v8.1.2 averages 2.93 (n=15)",
  strengths="deepest Apple integration; light privacy label; family plan; low price", weaknesses="Apple-only; data-loss and sync complaints; no RPE/RIR in custom routines",
  lesson="platform-feature speed earns Apple featuring; data loss undoes it"),
 dict(app="Zing AI (Zing Coach)", depth="A", ios="1552207792", gp="coach.zing.fitness",
  platforms="iPhone, Apple Watch; Android", positioning="AI coach for home and gym beginners with chat, camera form tracking and body scan",
  map_shape="session generator", engine="'proprietary AI model' (company-stated); LLM chat coach", llm_chat="yes, four personalities (Aug 2025)",
  feedback="daily energy, mood and sleep check-ins; fitness and flexibility tests; body scan", deloads=NF, user_control="custom workout builder",
  free_tier=NF, trial=NF, us_month="18.99 (inferred)", us_year="59.99 (inferred)", lifetime="none", au_month="29.99 (inferred)", au_year="99.99 (inferred)",
  company="Zing Coach Inc. (Palta-backed)", hq="Munich per trade press; US entity", founded="2021", team=NF, funding="$10M Series A equity and debt (Jun 2024)",
  scale_cs="850,000+ paying users, 7.5M+ workouts (partner page, Dec 2026); 62% of users train in gyms (Mar 2026)", scale_tp="former growth lead: '$0 to $3.5M/mo' (unconfirmed)",
  growth="paid web-to-app funnels; Les Mills and PSG content; gym operators (NYSC 'MYCO', Apr 2026)", trajectory="consumer app maintained; emphasis moved to gyms and partners",
  reviews="iOS US 12-month written average 4.04 (n=150); Play US 3.69 (n=70); Trustpilot 3.5, 32% one-star",
  strengths="high rating; chat, body scan and vision in one app", weaknesses="unexpected renewals; camera feedback narrower than advertised; equipment coverage",
  lesson="gyms will offer members a branded AI coach; do not advertise half-delivered camera features"),
 dict(app="Freeletics", depth="A", ios="654810212", gp="com.freeletics.lite",
  platforms="iPhone, iPad, Apple Watch; Android (ads)", positioning="Europe's largest training app: bodyweight HIIT plus weights and running under an 'AI Coach'",
  map_shape="session generator within training journeys", engine="'human-augmented AI' using data from millions of users (company-stated)", llm_chat="Coach+ pilot (adviser only)",
  feedback="post-workout intensity (RPE-style) and technique ratings", deloads=NF, user_control="choose journey; Adapt Session for time or equipment limits",
  free_tier="34 bodyweight workouts, 100+ exercises", trial="none; 14-day money-back",
  us_month="not sold monthly (inferred)", us_year="74.99-79.99 (inferred)", lifetime="none", au_month="", au_year="119.99-124.99 (inferred)",
  company="Freeletics GmbH", hq="Munich, Germany", founded="2013", team="127 (Dec 2022, third-party)", funding="$45M (2018) + $25M (2020)",
  scale_cs="60M+ users", scale_tp="Adapty $100K/month band; Tracxn revenue EUR 10-50M FY2022",
  growth="brand and community; affiliates; partner bundles", trajectory="weekly releases without notes; no 2025-26 announcements found; Play sentiment falling",
  reviews="Play US 90-day written average 2.53 (n=45); iOS US 12-month 3.52 (n=33)",
  strengths="brand, breadth, community", weaknesses="cancellation and bundle complaints; heavy tracking label; replies to 6% of Play reviews",
  lesson="multi-month prepaid terms raise cash per sale and refund anger"),
 dict(app="GymStreak", depth="A", ios="1371187280", gp="com.gymstreak.GymStreakAI",
  platforms="iPhone, Apple Watch; Android (Wear OS mentioned)", positioning="AI trainer plus photo macro counter with chat coach 'Spot'",
  map_shape="session generator", engine="LLM chat coach builds and edits plan (model not named)", llm_chat="yes",
  feedback="logged sets; optional auto weight increases", deloads=NF, user_control="ask coach to change exercises, intensity, equipment; swap and shuffle",
  free_tier="plan preview, exercise library, body stats; logging needs Premium", trial=NF,
  us_month="not determinable", us_year="not determinable", lifetime="'Forever Plan' 22.99 as listed", au_month="", au_year="",
  company="GymStreak Ltd", hq="United Kingdom", founded="2018 (app release)", team=NF, funding="none found",
  scale_cs="4.7 from 74K App Store ratings worldwide (Sep 2026)", scale_tp=NF,
  growth="'AI personal trainer' search terms; SEO site", trajectory="14 AI-repair releases Mar-Aug 2026, none since 27 Aug 2026; sister app GymLevels launched Feb 2026",
  reviews="Play US 12-month written average 1.63 (n=131), 0.2% reply rate; 31 of latest 50 iOS reviews 1-2 stars",
  strengths="training and nutrition in one plan; conversational setup", weaknesses="LLM reliability; logging behind paywall; stalled releases",
  lesson="an LLM-run plan makes reliability the product"),
 dict(app="Gravl", depth="A", ios="6450921637", gp="com.liteup.getgains",
  platforms="iPhone, standalone Apple Watch; Android, standalone Wear OS; Garmin; API and MCP server",
  positioning="Tells you how much weight to lift next: automatic progressive overload for gym lifters",
  map_shape="session generator", engine="declared rule-based engine (e1RM, rep ladder, effort rating); AI only for photo import, summaries, technique",
  llm_chat="no coach chat; MCP server for external assistants", feedback="Easy/Ideal/Hard per exercise; readiness from sleep, HRV, RHR (Nov 2026)",
  deloads="user-scheduled deload periods, excluded from progression", user_control="split, muscles, duration, equipment, editable e1RM; reason shown for each load",
  free_tier="3 logged workouts (5 in South America)", trial="none stated",
  us_month="14.99", us_year="79.99", lifetime="web only, price after sign-in", au_month="22.99", au_year="119.99",
  company="GAINS COACH PTY LTD", hq="Australia", founded="2023", team="13-14 incl. contractors (Nov 2025)", funding="$310K (PitchBook)",
  scale_cs="1M+ users; $440K in a month, 70,000 subscribers (founder, Nov 2025)", scale_tp="Adapty ~$100K/month App Store (Oct 2026)",
  growth="Reddit launch; Meta and TikTok (~1/3 of revenue); paid creators; 8 languages; web checkout; comparison SEO",
  trajectory="25 substantive releases May-Nov 2026 (Garmin, levels, injuries, explanations, readiness); sentiment rising",
  reviews="90-day written averages 4.21 iOS (n=42) and 4.26 Play (n=145)",
  strengths="transparent method; watch coverage; openness; 4.9 rating", weaknesses="equipment coverage; repeats in recovery split; update bugs; no permanent free tier",
  lesson="explainable rules plus distribution beat 'AI' branding"),
 dict(app="Planfit", depth="A", ios="1511876936", gp="com.mih.planfit",
  platforms="iPhone, iPad, Apple Watch; Android (ads)", positioning="Free gym planner with machine guide; paid real-time coach",
  map_shape="session generator", engine="undisclosed 'AI' on logged-workout data and gym equipment map", llm_chat="none found",
  feedback="logged sets; muscle recovery (premium)", deloads=NF, user_control="alternative exercise when machine busy",
  free_tier="plan with reps and weights, machine guide, log, community", trial="7 days",
  us_month="11.99-14.99", us_year="79.99-89.99", lifetime="none", au_month="14.99-21.99", au_year="99.99-131.99",
  company="Planfit Inc.", hq="South Korea", founded="2021", team=NF, funding="KRW 300M seed (2021)",
  scale_cs="4M+ users; 245,000+ gyms mapped; KRW 2.7B cumulative revenue to Nov 2024", scale_tp="Adapty ~$200K/month (Sep 2026)",
  growth="free core; programmatic SEO; Apple App of the Day in 114 storefronts (2024); price tests", trajectory="two releases a week with boilerplate notes; no 2026 announcements found",
  reviews="12-month written averages 3.31 iOS (n=39), 3.36 Play (n=44); 96% Play reply rate",
  strengths="usable free tier; equipment mapping; beginner guides", weaknesses="trial-charge complaints; rating prompts; bugs",
  lesson="gym equipment data is a defensible asset"),
 dict(app="BodBot", depth="A", ios="539362759", gp="com.bodbot.trainer",
  platforms="web, iPhone, iPad, Apple Watch; Android", positioning="Long-running adaptive trainer and nutrition planner with assessments",
  map_shape="session generator", engine="undisclosed algorithm ('cutting edge research'); LLM adviser added 2026", llm_chat="adviser ('Signal', Jan 2026)",
  feedback="strength, flexibility and posture tests; soreness; wearable data; missed sessions", deloads=NF, user_control="pin or exclude exercises; joint controls; edit reps and weight",
  free_tier="yes (limits not stated)", trial=NF, us_month="19.99", us_year="59.99", lifetime="none", au_month="24.99", au_year="69.99",
  company="BodBot LLC", hq=NF, founded="2012 (app release)", team=NF, funding="none found",
  scale_cs="powering over 5 million people", scale_tp=NF,
  growth="Google Play 'AI' search terms; 33 languages", trajectory="2026: watch motion coaching, posture scanner, camera rep counting (beta), LLM insights",
  reviews="Play US 90-day written average 4.0 (n=123), 37% of 5-star reviews <=3 words; 16 of latest 50 iOS reviews 1-2 stars",
  strengths="assessment depth; adapts to missed sessions; Android reach", weaknesses="set-up burden; users doubt the 'AI'; food logging",
  lesson="Android 'AI workout' terms are held by a 2016-era product"),
 dict(app="Dr. Muscle", depth="A", ios="1073943857", gp="com.drmaxmuscle.dr_max_muscle",
  platforms="iPhone, iPad; Android; web app", positioning="Exercise-scientist-built hypertrophy coach automating DUP, rest-pause, RIR and deloads",
  map_shape="periodised programme engine", engine="rule-based automation of training methods; LLM chat with human review", llm_chat="yes (answers reviewed within one business day)",
  feedback="every logged set; RIR-based RPE", deloads="automatic", user_control="custom exercises and programs; AI logic applied to custom plans",
  free_tier="none after trial", trial="14 days, no payment details", us_month="49.99", us_year="399.99", lifetime="none", au_month="79.99", au_year="599.99",
  company="Dr. Muscle LLC", hq="Quebec, Canada", founded="2016 (app release)", team="small; freelancers", funding="none found",
  scale_cs="none published", scale_tp=NF, growth="content marketing against rivals' brand terms; e-mail; public changelog",
  trajectory="weekly builds; Dr. Muscle X web app preview (Oct 2026)", reviews="no written US App Store review since Nov 2025; 19 of latest 50 (2022-2025) 1-2 stars",
  strengths="automatic deloads and set types; human review of AI answers", weaknesses="price; crashes and lost history; tiny audience",
  lesson="$50/month software finds few buyers, yet its automation is what serious lifters ask for"),
 dict(app="JuggernautAI", depth="A", ios="1515756471", gp="com.jtsstrength.juggernautai",
  platforms="iPhone, iPad; Android", positioning="Powerlifting and powerbuilding coach by Juggernaut Training Systems",
  map_shape="periodised programme engine", engine="auto-regulating expert system (periodisation, MEV/MRV, weak-point analysis)", llm_chat="none found",
  feedback="daily readiness check-in; top-set and back-down RPE; weekly, block and programme reviews", deloads="within block structure; rule not published",
  user_control="custom lift settings; swap extent not documented", free_tier="none", trial="2 weeks",
  us_month="34.99", us_year="349.99 (web only)", lifetime="none", au_month="50.99", au_year="not in store",
  company="Juggernaut Apps, LLC", hq="USA (not stated)", founded="JTS 2009; app 2020", team=NF, funding="none found",
  scale_cs="250,000+ athletes coached", scale_tp="Adapty $50K/month band", growth="coach brand; affiliate roundups (7 lists)",
  trajectory="v3.0 ground-up rebuild (Aug 2026) followed by 12 fix releases", reviews="12-month written averages 3.48 iOS (n=21), 3.12 Play (n=26)",
  strengths="readiness-adjusted progression; meet tools", weaknesses="price; barbell required; crashes after rebuild",
  lesson="a named coach and visible auto-regulation support $35/month"),
 dict(app="Evolve AI (Evolve Training App)", depth="A", ios="1631174176", gp="com.skynetcoaching.expertsystem",
  platforms="iPhone, iPad; Android; web account portal", positioning="Powerlifter-built strength, nutrition and peaking engine",
  map_shape="periodised programme engine", engine="declared expert system ('Genesis' engine, Jun 2025)", llm_chat="none found",
  feedback="daily readiness (sleep, soreness, stress); weekly and block check-ins", deloads="user-triggered reactive deloads; taper to meet date",
  user_control="add/drop sets, drag-and-drop split, frequency per lift", free_tier="none (subscription after questionnaire)", trial="2 weeks on web monthly plan",
  us_month="20.99 in-app; 14.99 web", us_year="219.99 in-app; 131.99 web", lifetime="none", au_month="34.99", au_year="349.99-359.99",
  company="Skynet Coaching Inc.", hq="USA (inferred)", founded="2022 (app release)", team=NF, funding="none found",
  scale_cs="21,500+ users; 63M+ sets logged", scale_tp=NF, growth="powerlifting community; cheaper web checkout; named researchers",
  trajectory="7 iOS releases in 12 months; last 18 Aug 2026", reviews="19 of 45 US reviews (2022-2026) 1-2 stars",
  strengths="transparent method; meet peaking; 'Data Not Collected' label", weaknesses="trial-charge complaints; data resets; slow releases",
  lesson="web prices 29-40% below in-app are a lever for small teams"),
 dict(app="MyFitCoach", depth="A", ios="1484612659", gp="de.myfitcoach.tim.mfc",
  platforms="iPhone, Apple Watch; Android", positioning="German science-based muscle-building planner with nutrition",
  map_shape="periodised programme engine", engine="rule-based (RIR targets, 4+1 week cycles, volume rule)", llm_chat="none found",
  feedback="reps, weight and RIR per set; weekly recovery questions per muscle group", deloads="every fifth week; can be moved or disabled",
  user_control="swap or exclude exercises, add/remove sets, choose split, muscle focus", free_tier="none", trial="occasional store trial (e.g. 14 days)",
  us_month="9.99", us_year="59.99", lifetime="none", au_month="16.99-19.99", au_year="99.99",
  company="MyFitCoach GmbH", hq="Hannover, Germany", founded=NF, team=NF, funding="none found",
  scale_cs=NF, scale_tp=NF, growth="athlete endorsements; 8 languages; web checkout",
  trajectory="20 iOS releases in 12 months (follow-along workouts, new splits); sentiment sliding",
  reviews="90-day written averages 3.0 iOS (n=22), 2.85 Play (n=26); 97% Play reply rate",
  strengths="clear volume and deload logic at $9.99; RIR targets", weaknesses="web-versus-store cancellation confusion; few machine alternatives",
  lesson="weekly recovery questions plus fixed deload rhythm are simple to explain"),
 dict(app="RP Hypertrophy", depth="A", ios="1555614554", gp="com.rp.hypertrophy",
  platforms="web app; iPhone and Android shells (US, since Dec 2025)", positioning="Renaissance Periodization's mesocycle app for muscle growth",
  map_shape="periodised programme engine", engine="feedback-rule system (pump, soreness, workload)", llm_chat="none found",
  feedback="pump, soreness and workload ratings", deloads="not found (help centre blocked)", user_control="user picks exercises; custom Meso Builder; cannot rearrange days (user-reported)",
  free_tier="none", trial="none; 30-day refund on web", us_month="34.99", us_year="299.99", lifetime="none", au_month="59.99", au_year="499.99",
  company="RP Strength, LLC", hq="USA", founded="2012", team=NF, funding="none found",
  scale_cs="tens of thousands of users", scale_tp="Adapty $5K/month store band", growth="founders' YouTube audience; web sales; seasonal promos; Diet Coach bundle",
  trajectory="native store apps launched 21 Dec 2025; 21 releases, mostly sign-in and billing fixes", reviews="42 of latest 50 US reviews 4-5 stars",
  strengths="authority with evidence-minded lifters; strong recent reviews", weaknesses="price; no preview; needs internet; method cloned in free tools",
  lesson="a known voice can charge $35/month for a rule engine sold on the web"),
 dict(app="Arise", depth="A", ios="6743036247", gp="llc.sololeveling.Arise",
  platforms="iPhone; Android", positioning="Anime-RPG workout generator: quests, XP, E-to-S ranks",
  map_shape="gamified session generator", engine="undisclosed ('AI-powered' on Play)", llm_chat="none found",
  feedback=NF, deloads=NF, user_control=NF, free_tier="none (subscription required)", trial="none (user-reported)",
  us_month="not determinable", us_year="14.99 ('Arise Yearly @ 1499')", lifetime="none", au_month="", au_year="22.99",
  company="DIGITAL LIONS APPS S.L. (iOS); GOLDEN GATE MEDIA ENTERPRISE S.L. (Android)", hq="Spain", founded="2025 (app release)", team=NF, funding="none found",
  scale_cs="6,800+ community members", scale_tp="Adapty ~$80K/month App Store (Sep 2026)", growth="viral theme; hard paywall; heavy rating prompts",
  trajectory="no release since 28 Sep 2026; payment backend changed mid-2026", reviews="iOS US 90-day written average 1.86 (n=49); 37 of latest 50 reviews 1-2 stars",
  strengths="theme pulls installs without search rank", weaknesses="paywall, login and subscription failures",
  lesson="game framing is a cheap hook; ratings can hide an unusable product"),
 # ---- B-list named in the brief
 dict(app="Pro Gym Workout - AI Trainer", depth="B", ios="1356230320", gp="com.workout.workout", platforms="Android (ads); iPhone, iPad", positioning="Offline video plan library with survey-based 'AI' plan", map_shape="plan library", engine="undisclosed 'smart AI algorithm'", llm_chat="none found", us_month="18.99 per 3 months", us_year="", lifetime="31.99", company="FitCraft Technologies Pvt Ltd", hq="India", founded="2014 (app release)", free_tier="free with ads", lesson="decade-old content app relabelled 'AI'"),
 dict(app="Muscle Monster Workout Planner", depth="B", ios="6471547318", gp="musclemonster.fitness.workout.home.gym.planner", platforms="iPhone, iPad, Apple Watch; Android", positioning="Mass-market home and gym planner with 'AI coach'", map_shape="session generator", engine="undisclosed 'smart algorithm'", llm_chat="not verified", us_month="14.99-19.99", us_year="29.99-47.99", lifetime="none", company="TechPioneers Limited", hq="Hong Kong", founded="2023 (app release)", scale_cs="8.2M+ users", scale_tp="Adapty $100K/month band", reviews="~152 written iOS reviews/month averaging 4.7; a third of 5-star reviews <=3 words", lesson="mass-market playbook applied to gym planning"),
 dict(app="Workout Planner Gym Log - Fit AI (FitAI)", depth="B", ios="", ios_note="no same-publisher iOS listing in dataset; probable sibling id1665617526 (Future Soft)", gp="homeworkout.fitness.app", platforms="Android, Wear OS; probable iOS sibling by Future Soft", positioning="AI planner, gym log and chat coach", map_shape="session generator moving to tracker", engine="undisclosed; chat coach; RPE-based targets (FitAI 2.0)", llm_chat="yes", us_month="", us_year="", lifetime="", company="Social Tech.", hq="Türkiye", founded="2023 (app release)", scale_cs="9M+ users (listing); 7.5M (site)", lesson="largest Android-first planner by ratings"),
 dict(app="Thelo: AI Workout Planner", depth="B", ios="6739682904", gp="", platforms="iPhone, iPad", positioning="Body-scan-powered AI trainer", map_shape="session generator", engine="undisclosed", llm_chat="not verified", us_month="19.99", us_year="59.99", lifetime="'Unlimited' 149.99", company="One Labs LLC", hq=NF, founded="2025 (app release)", lesson="body scan plus weekly pricing = paid-social funnel"),
 dict(app="uFit AI: Gym Workout Planner", depth="B", ios="6752967140", gp="", platforms="iPhone", positioning="Planner plus nutrition scan, body scan and recovery rings", map_shape="session generator", engine="undisclosed; 'AI Coach' add-on", llm_chat="yes (add-on)", us_month="14.99-17.99", us_year="49.99-89.99", lifetime="none", company="uTech LLC", hq=NF, founded="2025 (app release)", lesson="fast follower bundling every 2026 feature"),
 dict(app="Motra (formerly Train Fitness)", depth="B", ios="1548577496", gp="", platforms="iPhone, Apple Watch", positioning="Automatic exercise and rep detection from Apple Watch motion", map_shape="tracker with suggestions", engine="motion-recognition model; AI coach", llm_chat="yes; ChatGPT read access", us_month="not determinable", us_year="not determinable", lifetime="", company="Train Fitness Inc. (owned by WHOOP)", hq="Toronto, Canada", founded="2021 (app release)", scale_cs="100,000+ lifters", trajectory="subscriptions stop renewing 1 Jan 2027; leaves App Store 31 Mar 2027", lesson="auto-tracking ended as an acquisition"),
 dict(app="Built With Science+", depth="B", ios="6446000532", gp="com.bws.appv2", platforms="iPhone, iPad, Apple Watch; Android", positioning="Creator-led science-backed training and nutrition coach", map_shape="human plus AI", engine="'advanced algorithm' (company-stated)", llm_chat="none found", us_month="29.99", us_year="189.00", lifetime="none", company="Built With Science Holdings Corp.", hq=NF, founded="2024-2025", growth="7M+ YouTube subscribers; 90% of paid traffic to web quiz; $100K/month Meta", lesson="audience and web funnel carry a premium price"),
 dict(app="Coachify AI: Workout Planner", depth="B", ios="6449539939", gp="", platforms="iPhone, iPad", positioning="AI matches users to trainer-vetted programs; paid access to coaches", map_shape="human plus AI", engine="program matching", llm_chat="not verified", us_month="7.99-29.99", us_year="59.99-79.99", lifetime="none", company="Coachify.AI Inc.", hq=NF, founded="2023 (app release)", lesson="2,000 ratings is enough for a top-3 'AI' search position"),
 dict(app="Flex AI Workout Trainer & Log", depth="B", ios="1446354547", gp="", platforms="iPhone, Apple Watch", positioning="LLM trainer 'Lex' with computer-vision form feedback", map_shape="session generator", engine="LLM chat plus vision", llm_chat="yes", us_month="12.99", us_year="79.99", lifetime="none", company="Flex Artificial Intelligence Inc.", hq="Vancouver, Canada", founded="2021 (app release)", funding="$2M (2020)", trajectory="reported shut down Mar 2026; one release 9 Apr 2026; none since", lesson="acquisition-cost economics killed a funded AI trainer"),
 dict(app="MCI - Personal Training AI", depth="B", ios="1645679272", gp="com.mci.mciApp", platforms="iPhone, iPad; Android; web app", positioning="German all-in-one plan with sports-scientist support", map_shape="human plus AI", engine="'KI' plan from questionnaire; human support", llm_chat="not verified", us_month="29.99", us_year="69.99-129.99", lifetime="none", company="MCI Solutions GmbH", hq="Stuttgart, Germany", founded="2023 (app release)", scale_cs="30,000+ users", lesson="human-plus-algorithm in one language out-grosses global apps at home"),
 dict(app="Aaptiv", depth="B", ios="869058995", gp="com.aaptiv.android", platforms="iPhone, Apple Watch; Android", positioning="Audio and video classes with 'SmartCoach' AI plan", map_shape="content plus AI", engine="questionnaire-based plan", llm_chat="none found", us_month="9.99-14.99", us_year="49.99-99.99", lifetime="none", company="AAPTIV INC. / Pear Health Labs", hq="USA", founded="2014 (app release)", reviews="iOS US 12-month written average 2.55 (n=49)", lesson="content library with an AI label"),
 dict(app="SensAI: Workout Planner", depth="B", ios="6738963099", gp="", platforms="iPhone, Apple Watch (iOS 26+)", positioning="Chat coach that builds and adapts the plan", map_shape="session generator", engine="LLM chat coach", llm_chat="yes", us_month="6.99", us_year="69.99", lifetime="none", company="Origami, Incorporated", hq=NF, founded="2024 (site data)", trial="7 days", lesson="chat as the only control surface was not enough"),
 dict(app="Workout Trainer AI", depth="B", ios="395686735", gp="com.skimble.workouts", platforms="iPhone, iPad, Apple Watch; Android (ads)", positioning="Legacy workout library with AI weekly plans and chat", map_shape="content plus AI", engine="weekly plans; LLM chat; video form feedback beta", llm_chat="yes (May 2025)", us_month="6.99-9.99", us_year="59.99", lifetime="none", company="Skimble, Inc.", hq="USA", founded="2010 (app release)", lesson="renaming to 'AI' bought search position"),
 dict(app="Stance: AI Workout Coach", depth="B", ios="6770570604", gp="com.stanceapp.app", platforms="iPhone, Apple Watch; Android", positioning="LLM coach with approval before any change", map_shape="session generator", engine="LLM chat coach", llm_chat="yes", us_month="7.99-12.99", us_year="49.99-69.99", lifetime="none", company="Ysamihal Labs", hq="France", founded="2026 (app release)", lesson="approval-before-change keeps trust"),
 dict(app="Impakt AI Health Fitness Gym", depth="B", ios="6443691204", gp="com.impakt.fitness", platforms="iPhone, iPad; Android", positioning="Camera rep counting, form feedback, social challenges", map_shape="gamified vision trainer", engine="computer vision; custom AI coach personalities", llm_chat="yes", us_month="12.99", us_year="not determinable", lifetime="", company="Impakt Inc.", hq="USA", founded="2023 (app release)", lesson="vision plus social has not found scale"),
 dict(app="Flex Aura - AI Fitness App", depth="B", ios="6753220467", gp="com.applotictech.flexaura", platforms="iPhone, iPad; Android", positioning="India-first all-in-one AI calories and workouts", map_shape="session generator plus nutrition", engine="undisclosed", llm_chat="not verified", us_month="3.99-6.99", us_year="22.99-29.99", lifetime="none", company="Applotic Technologies Pvt Ltd", hq="India", founded="2025 (app release)", lesson="India-first pricing at a fifth of US norms"),
 # ---- other tier-1/2 ai_planner apps
 dict(app="SHRED: Fitness & Gym Workouts", depth="extra", ios="1439828095", gp="app.shred.android", platforms="iPhone, iPad, Apple Watch; Android", positioning="Coach-built plans personalised with AI", map_shape="human plus AI", engine="coach cycles; AI suggests weight, rest, tempo weekly", llm_chat="none found", us_month="19.99", us_year="119.99", lifetime="none", company="Shred Labs, LLC", hq="Los Angeles, USA", founded="2018", funding="$4M seed (2020)", scale_cs="2.7M+ 'active users'", scale_tp="Adapty $100K/month band", free_tier="limited library, basic tracking", trial="7 days", lesson="coach-authored plans with an AI layer win affiliate lists"),
 dict(app="Volt: Strength Training Plans", depth="extra", ios="1189345596", gp="com.voltathletics.NativeApplication", platforms="iPhone, iPad; Android", positioning="Sport-specific strength and conditioning plans; 'Cortex AI' sets loads", map_shape="periodised programme engine", engine="coach-built plans plus load algorithm", llm_chat="none found", us_month="19.99", us_year="129.99", lifetime="none", company="Volt Athletics, Inc.", hq="USA", founded="2017 (app release)", scale_cs="2M+ athletes", lesson="team-sport heritage, consumer pricing"),
 dict(app="Keep Trainer: Gym Workout Log", depth="extra", ios="1287964023", gp="com.gotokeep.keep.intl", platforms="iPhone, iPad, Apple Watch, Apple TV; Android", positioning="International version of Keep with AI plans", map_shape="session generator", engine="undisclosed", llm_chat="not verified", us_month="", us_year="", lifetime="", company="Calorie Tech Ltd. (Keep)", hq="China", founded="2017 (app release)", lesson="large Android base, little US activity"),
 dict(app="HealthMeter", depth="extra", ios="6747552746", gp="com.apexfitapp.apexfit", platforms="iPhone, iPad, Apple Watch; Android", positioning="AI food scan, workout plans and body scan", map_shape="session generator plus nutrition", engine="undisclosed", llm_chat="not verified", us_month="14.99", us_year="24.99-39.99", lifetime="none", company="HealthMeter Tech Inc.", hq=NF, founded="2025 (app release)", trial="3 days", lesson="weekly-priced bundle growing fast in GB and AU"),
 dict(app="Gym Bot Workout Planner", depth="extra", ios="6474512372", gp="", platforms="iPhone", positioning="Chat trainer that builds workouts from requests", map_shape="session generator", engine="LLM chat", llm_chat="yes", us_month="12.99-19.99", us_year="29.99-99.99", lifetime="none", company="GymBot AI LLC", hq=NF, founded="2024 (app release)", lesson="chat-first generator with price tests"),
 dict(app="Top Challenger Workout & Train", depth="extra", ios="1608405896", gp="", platforms="iPhone, Apple Watch", positioning="Social fitness with XP, daily adaptive workouts and AI coach", map_shape="gamified tracker", engine="adaptive daily workouts; AI coach", llm_chat="yes", us_month="14.99", us_year="89.99", lifetime="none", company="Top Challenger, Inc.", hq=NF, founded="2022 (app release)", free_tier="free set tracking", lesson="social and XP layer charting on free downloads"),
 dict(app="REPP - AI Personal Trainer", depth="extra", ios="6804995618", gp="", platforms="iPhone, iPad", positioning="New indie AI trainer", map_shape="session generator", engine="undisclosed", llm_chat="not verified", us_month="11.99-17.99", us_year="99.99-149.99", lifetime="none", company="individual developer", hq=NF, founded="2026 (app release)", free_tier="Basic plan", trial="7 days", lesson="tier 2 only through early AU/GB search placings"),
 dict(app="hlth. coach", depth="extra", ios="6768482293", gp="com.todayfitness.coach", platforms="iPhone; Android", positioning="Paid-download readiness-led AI coach", map_shape="session generator", engine="undisclosed", llm_chat="not verified", us_month="", us_year="", lifetime="", company="Today Fitness (H's Business Investments Pty Limited)", hq="Australia", founded="2026 (app release)", lesson="Australian paid-download experiment"),
 dict(app="AI Fitness Coach: FitCraft", depth="extra", ios="1610650149", gp="com.FitCraftStudios.FitCraft", platforms="iPhone, iPad; Android", positioning="3D AI coach with streaks and quests", map_shape="gamified session generator", engine="LLM chat (Dec 2026)", llm_chat="yes", us_month="4.99-9.99", us_year="59.99-99.99", lifetime="none", company="FitCraft Studios Inc", hq="USA", founded="2024 (app release)", lesson="vendor of 'best apps per Reddit' comparison pages"),
 dict(app="Fitness Planner Gym - Workout AI", depth="extra", ios="1665617526", gp="", gp_note="none under this publisher; probable sibling homeworkout.fitness.app (Social Tech.)", platforms="iPhone, Apple Watch", positioning="Probable iOS sibling of FitAI", map_shape="session generator", engine="'FitAI artificial intelligence'", llm_chat="yes (AI Chat screen)", us_month="12.99", us_year="99.99", lifetime="159.00", company="Future Soft", hq="Türkiye", founded="2023 (app release)", trajectory="last update 19 May 2026", lesson="see FitAI"),
]

COLS = ["app", "profile_depth", "ios_app_id", "ios_title", "ios_seller", "ios_us_rating_count", "ios_us_rating",
        "ios_au_rating_count", "ios_gb_rating_count", "ios_release_date", "ios_last_update", "ios_us_hf_free_rank",
        "ios_us_hf_grossing_rank", "ios_hf_chart_ranks_all", "ios_kw_top10_us", "ios_kw_top50_us", "ios_kw_top10_au",
        "ios_best_keyword_us", "ios_segment", "ios_tier",
        "gp_package", "gp_title", "gp_developer", "gp_developer_country", "gp_max_installs", "gp_installs_band",
        "gp_ratings", "gp_score", "gp_released", "gp_updated", "gp_us_hf_free_rank", "gp_us_hf_grossing_rank",
        "gp_best_hf_grossing", "gp_kw_top10_us", "gp_kw_top10_au", "gp_ad_supported", "gp_segment", "gp_tier",
        "platforms", "positioning", "product_shape", "engine_as_stated", "llm_chat", "feedback_inputs", "deload_handling",
        "user_control", "free_tier", "trial", "us_price_monthly_usd", "us_price_annual_usd", "lifetime",
        "au_price_monthly_aud", "au_price_annual_aud", "company", "hq", "founded", "team", "funding",
        "company_stated_scale", "third_party_estimates", "growth_channels", "trajectory_2025_2026",
        "written_review_signal", "strengths", "weaknesses", "lesson_for_entrant", "as_of", "labels_and_sources"]


def main():
    full = json.load(gzip.open(os.path.join(DATA, "ios", "ios_apps_master_full.json.gz"), "rt", encoding="utf-8"))
    ios = {str(a["app_id"]): a for a in (full["apps"] if isinstance(full, dict) else full)}
    gp = {a["app_id"]: a for a in json.load(open(os.path.join(DATA, "android", "gp_apps_master.json"), encoding="utf-8"))}
    rows = []
    for m in APPS:
        r = {c: "" for c in COLS}
        r["app"], r["profile_depth"] = m["app"], m["depth"]
        a = ios.get(m["ios"]) if m["ios"] else None
        if a:
            r.update({
                "ios_app_id": a["app_id"], "ios_title": a.get("name", ""), "ios_seller": a.get("seller", ""),
                "ios_us_rating_count": a.get("rating_count_us", ""), "ios_us_rating": a.get("avg_rating_us", ""),
                "ios_au_rating_count": a.get("rating_count_au", ""), "ios_gb_rating_count": a.get("rating_count_gb", ""),
                "ios_release_date": a.get("release_date", ""), "ios_last_update": a.get("current_version_date", ""),
                "ios_us_hf_free_rank": a.get("us_hf_free_rank", ""), "ios_us_hf_grossing_rank": a.get("us_hf_grossing_rank", ""),
                "ios_hf_chart_ranks_all": a.get("hf_chart_ranks", ""), "ios_kw_top10_us": a.get("kw_top10_us", ""),
                "ios_kw_top50_us": a.get("kw_top50_us", ""), "ios_kw_top10_au": a.get("kw_top10_au", ""),
                "ios_best_keyword_us": ("#%s %s" % (a.get("best_kw_rank_us"), a.get("best_keyword_us"))) if a.get("best_keyword_us") else "",
                "ios_segment": a.get("segment", ""), "ios_tier": a.get("tier", ""),
            })
        g = gp.get(m["gp"]) if m["gp"] else None
        if g:
            best = ("#%s %s" % (g.get("best_hf_grossing_rank"), g.get("best_hf_grossing_country"))) if g.get("best_hf_grossing_rank") else ""
            r.update({
                "gp_package": g["app_id"], "gp_title": g.get("title", ""), "gp_developer": g.get("developer", ""),
                "gp_developer_country": g.get("developer_country", ""), "gp_max_installs": g.get("max_installs", ""),
                "gp_installs_band": g.get("installs_bucket", ""), "gp_ratings": g.get("ratings", ""),
                "gp_score": round(float(g["score"]), 2) if g.get("score") not in ("", None) else "",
                "gp_released": g.get("released_date", ""), "gp_updated": g.get("updated_date", ""),
                "gp_us_hf_free_rank": g.get("hf_free_us", ""), "gp_us_hf_grossing_rank": g.get("hf_grossing_us", ""),
                "gp_best_hf_grossing": best, "gp_kw_top10_us": g.get("keywords_top10", ""),
                "gp_kw_top10_au": g.get("keywords_top10_au", ""), "gp_ad_supported": g.get("ad_supported", ""),
                "gp_segment": g.get("segment", ""), "gp_tier": g.get("tier", ""),
            })
        elif m["gp"] in GP_EXTRA:
            x = GP_EXTRA[m["gp"]]
            r.update({"gp_package": m["gp"], "gp_title": x["title"], "gp_developer": x["developer"],
                      "gp_max_installs": x["max_installs"], "gp_installs_band": x["installs_bucket"],
                      "gp_ratings": x["ratings"], "gp_score": x["score"], "gp_released": x["released_date"],
                      "gp_updated": x["updated_date"], "gp_ad_supported": x["ad_supported"],
                      "gp_segment": "not in gp_apps_master (listing read 2026-12-11)"})
        elif not m["gp"]:
            r["gp_package"] = m.get("gp_note", "no Google Play listing found (search 2026-12-11)")
        if not m["ios"]:
            r["ios_title"] = m.get("ios_note", "no App Store listing found")
        manual = {"platforms": "platforms", "positioning": "positioning", "product_shape": "map_shape",
                  "engine_as_stated": "engine", "llm_chat": "llm_chat", "feedback_inputs": "feedback",
                  "deload_handling": "deloads", "user_control": "user_control", "free_tier": "free_tier",
                  "trial": "trial", "us_price_monthly_usd": "us_month", "us_price_annual_usd": "us_year",
                  "lifetime": "lifetime", "au_price_monthly_aud": "au_month", "au_price_annual_aud": "au_year",
                  "company": "company", "hq": "hq", "founded": "founded", "team": "team", "funding": "funding",
                  "company_stated_scale": "scale_cs", "third_party_estimates": "scale_tp",
                  "growth_channels": "growth", "trajectory_2025_2026": "trajectory",
                  "written_review_signal": "reviews", "strengths": "strengths", "weaknesses": "weaknesses",
                  "lesson_for_entrant": "lesson"}
        for col, key in manual.items():
            r[col] = m.get(key, "")
        r["as_of"] = "2026-12-11"
        r["labels_and_sources"] = ("ios_* and gp_* columns: store-reported (project datasets, 11 Dec 2026); prices: store-reported "
                                   "in-app purchase lists, plan length inferred where product names omit it; company_stated_scale: "
                                   "company-stated; third_party_estimates: estimator named; other columns: researcher's reading - "
                                   "see profiles/ai_planners_dossiers.md for per-fact labels and URLs")
        rows.append(r)
    with open(OUT, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLS)
        w.writeheader()
        w.writerows(rows)
    print("wrote", OUT, len(rows), "rows")


if __name__ == "__main__":
    main()
