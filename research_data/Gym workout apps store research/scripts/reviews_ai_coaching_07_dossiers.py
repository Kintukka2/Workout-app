#!/usr/bin/env python3
"""Render the per-app review dossiers (Markdown) for the AI-planner / human-coaching study.

Numbers come from review_stats_ai_coaching.csv, quotes from quotes_ai_coaching.csv (verified verbatim against
the corpus by reviews_ai_coaching_06_quotes.py).  The bullet lists below are the analyst's reading of the
stratified sample (at most 60 reviews per app, 400 characters each) plus targeted look-ups of flagged months and
versions; they are qualitative and ordered by how often the point came up in the sample, not by a count.

Output: ../reviews/ai_coaching/app_dossiers_ai_coaching.md
"""
import collections
import csv
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reviews_ai_coaching_common import OUT_DIR, load_config  # noqa: E402

D = {
    "Fitbod": {
        "praise": ["Removes planning: a ready workout on arrival", "Adapts to the equipment at hand, including travel and home set-ups",
                   "Exercise videos and instructions for people unsure of form", "Feedback after sets (reps in reserve, muscle recovery) feeds the next workout",
                   "Seen as a cheaper stand-in for a trainer; insights, logging and Apple Watch integration liked by long-term users"],
        "complaints": ["Hard paywall after the onboarding questions; no free tier since about May-June 2026 and lapsed subscribers cannot reach their history",
                       "Price (about $15 a month, $80-100 a year quoted) judged high; calls for a one-time price",
                       "Generated workouts: 'shuffled', too easy or too hard, ignore equipment limits and excluded exercises; weak for advanced lifters",
                       "Android lags iOS (missing features, unreliable rest-timer notifications since 2025)",
                       "New AI 'coach beta' and plan-based AI (late 2026) overwrite custom workouts and cannot adapt mid-workout; daily rating prompts"],
        "requests": ["Free or demo tier, trial without card", "Save / repeat workouts and custom exercises on Android", "Per-exercise notes, moving a workout to another date, pause",
                     "Sport-specific and ab-region targeting", "Reliable timers and watch-only logging"],
        "incidents": ["Free tier removed and hard paywall (Google Play, May-June 2026; June 2026: 67 reviews averaging 2.31)",
                      "Algorithm change in December 2024 reported as 'confirmed by support'", "UK annual price rise £54.99 to £71.99 (reported January 2023)",
                      "Rating-prompt complaints September-November 2026", "AI coach beta backlash (November-December 2026)"],
        "trend_note": "About 119 App Store text reviews a month. Text-review averages sit far below the store average on both stores and are lowest on Google Play (2.77 over 90 days).",
        "reply_note": "Replies to 92% of Google Play reviews, two-thirds of them within a week; reviewers still report unresolved bugs after contact with support.",
    },
    "FitnessAI": {
        "praise": ["Tells beginners exactly what to do and how much to lift", "Feels like a personal trainer without the social pressure", "Plans the session for busy people",
                   "Gradual, automatic progression", "Simple interface; Apple Watch app liked by some long-term users"],
        "complaints": ["Billing disputes: charged after cancelling or outside the store, renewals after account deletion", "Stagnation: no new exercises or substantial updates for years",
                       "'An algorithm not an AI': random or erratic sets and weights, sessions wrongly marked as failed", "Android version (launched November 2024) freezes in onboarding, does not save workouts",
                       "Rating prompt after every logged workout; upsell banners; paid body-scan add-on"],
        "requests": ["Data export / API", "More exercises (functional, machines) and 0.5 kg steps", "Per-exercise notes", "Metric units on Android", "Cardio logging"],
        "incidents": ["Version 12.0 (November-December 2024): 13 of 17 reviews 1-2 stars, around a paid body scan and missing features", "Android launch November 2024 with onboarding and saving bugs",
                      "Charges through an off-store processor reported in 2025"],
        "trend_note": "Volume has fallen to about 5 App Store reviews a month; the last 12 months average 2.69 on iOS against a 4.70 store average.",
        "reply_note": "Some Google Play replies up to 2025, none in the last 12 months of the feed; one reviewer reports a refund after posting a review.",
    },
    "SmartGym": {
        "praise": ["Apple Watch app and phone-watch sync (the most-praised watch experience in the set)", "Guided exercise with text, picture and video, 'as if you had a trainer'",
                   "Workouts generated for level and equipment and easy to edit", "Replaces the notebook; manual routines for people with their own plan",
                   "Earlier one-time purchase option remembered fondly"],
        "complaints": ["Data loss and sync failures in version 8.1.x (November-December 2026)", "Free functions reduced and prices raised; little usable without premium",
                       "Smart Trainer / AI seen as a simple random generator; 'downhill with AI integration'", "Complex interface, steep learning curve for beginners",
                       "Cancellation and family-sharing confusion"],
        "requests": ["Lifetime ('forever') purchase", "RPE / RIR in custom routines", "Goal-based programme creation", "Circuits, left / right sides, skipping rest timers", "Editing workouts with the AI, not only creating them"],
        "incidents": ["Version 8.1.2 (20 November-9 December 2026): average 2.93 on 15 reviews, lost history and routines", "Subscription price change for $2.99-a-month subscribers (reported June 2024)",
                      "January-February 2026 paywall complaints from New Year installs"],
        "trend_note": "The healthiest AI-planner profile on iOS: 4.14 over 12 months, 4.01 over 90 days, with a dip in November 2026 (3.60 on 25 reviews).",
        "reply_note": "Apple-only; the feed carries no developer responses, but several reviews mention quick developer contact and fixes.",
    },
    "Zing AI": {
        "praise": ["Builds the programme so the user just follows the phone", "Adjustable session length, target muscles and equipment", "Muscle-fatigue display and recovery sessions",
                   "Swapping and reordering exercises when equipment is busy", "AI chat trainer useful for questions about splits and exercises"],
        "complaints": ["Layered paywall: subscription, then paid body scan, discount offers after each refusal", "Billing: web checkout prices differ, silent renewals, refunds refused",
                       "AI does not use stated injuries, level or equipment; chat cannot change the plan", "Advertised form check / motion tracking largely absent; body scan inaccurate",
                       "Glitches, small exercise and equipment library"],
        "requests": ["Skip an exercise and return to it", "Custom exercises and more equipment", "Log actual weights; countdown sounds", "Reschedule missed days", "Google Fit / Fitbit integration"],
        "incidents": ["Web-checkout price disputes (2025)", "Body-scan add-on complaints since 2023", "Review volume collapsed in 2026 (iOS: 108 reviews in August 2025, about 5 a month by autumn 2026)"],
        "trend_note": "US App Store text reviews stay near 4.0, but GB and AU feeds are lower (3.6) and Google Play averages 3.69 over 12 months.",
        "reply_note": "Replies to 84% of 1-2 star Google Play reviews, median two days; reviewers describe support tickets closed without resolution.",
    },
    "Freeletics": {
        "praise": ["Motivation and not having to think", "Balanced, adaptive sessions around soreness", "Fits level, goals, equipment and time; little or no equipment needed",
                   "Exercise videos and built-in stretching", "Long-term loyalty (users of up to ten years); good value as an 'automatic' coach"],
        "complaints": ["Annual auto-renewal without reminder, no refunds, renewal at list price while promotions run; purchases outside the store hard to cancel",
                       "The name suggests 'free' but the app is paywalled", "AI Coach swings between too easy and too hard, repetitive over time, unsuitable moves for beginners",
                       "No manual customisation or exclusion of exercises", "Weak watch app; scripted customer service"],
        "requests": ["Exclude or regress exercises for injuries", "Talk to the coach / suggest alternatives", "Dumbbell-only and gym journeys, dip-bar work", "Shorter sessions (30-40 minutes)", "Editable workouts and favourites"],
        "incidents": ["July 2026 on Google Play: 13 of 15 reviews 1-2 stars, mostly renewal and refund disputes", "December 2026: 'My Workout' creation broken after an update",
                      "Version 5.49 (December 2019) backlash on iOS"],
        "trend_note": "Google Play text reviews average 2.96 over 12 months and 2.53 over 90 days; GB App Store feed 2.83 over 12 months.",
        "reply_note": "Replies to 6% of Google Play reviews, none in the last 90 days.",
    },
    "GymStreak": {
        "praise": ["Pre-built weekly plan that removes guesswork", "Easy exercise swaps", "3D exercise demonstrations", "Solid tracking of sets and progress", "Beginner-friendly"],
        "complaints": ["Paywall straight after a long quiz with a countdown 'one-time' discount", "Account lock-out after changing phone; app not loading (2026)",
                       "No refunds and no response from the developer", "Generated workouts ignore equipment and goals (bodyweight only); 'AI slop'", "Crashes and long-standing audio bug; AI-only customer support"],
        "requests": ["Trial before payment", "Imperial units", "Working login / restore", "Analytics", "More machine exercises"],
        "incidents": ["January-March 2026 on Google Play: 105 reviews averaging about 1.6 after an advertising push met the hard paywall", "June 2022 on iOS: rating prompts every few seconds (36 reviews on one day)",
                      "Last app update 27 August 2026 (store data); later reviews report the app not opening"],
        "trend_note": "Collapsed: 1.63 over 12 months on Google Play (131 reviews), 2.95 on iOS (21 reviews).",
        "reply_note": "One developer reply in 511 Google Play reviews.",
    },
    "Gravl": {
        "praise": ["Gym profiles: workouts built only from the equipment and plates available", "Progressive-overload suggestions that users credit for strength gains",
                   "Makes lifting simple for people overwhelmed by programming", "Active developers, fast support, data import from the previous app", "AI assistant and form check; good value at about $60 a year"],
        "complaints": ["Paywall after the full set-up (3 free workouts or none); no trial", "Weight recommendations too aggressive or unrealistic", "Apple Watch connectivity and sync bugs",
                       "Bugs after updates (custom routines overwritten, iPad layout)", "Limited exercise / equipment list; strength score criticised; comparative advertising disliked"],
        "requests": ["Injury input that adjusts weights and exercise choice", "More bars, kettlebell, TRX and strongman equipment", "Percentage-of-1RM programming", "Wear OS / Android health sync", "Log-set button in the notification, yoga"],
        "incidents": ["Comparative advertising against Fitbod noticed by reviewers (2026)", "Promotional pricing ($6 offers) questioned by full-price subscribers (November 2026)", "Charged $89.98 instead of $59.99 (one report, August 2026)"],
        "trend_note": "Rising: 4.21 (iOS) and 4.26 (Google Play) over 90 days against about 4.0 over 12 months.",
        "reply_note": "Replies to 41% of 1-2 star Google Play reviews, median under a day.",
    },
    "Planfit": {
        "praise": ["Generous free tier (plans generated free, a day's workout unlocked by an ad)", "Gym selection sets the equipment automatically", "Guidance for people who do not know what to do in the gym",
                   "Adjusts to daily condition and feedback", "Exercise animations; analytics, recovery and chatbot in premium"],
        "complaints": ["Charged during the advertised 7-day free trial (several 2026 reports)", "Price shown only at the end of set-up", "AI ignores stated equipment, injuries, exclusions and goals",
                       "Crashes, login failures, data reset; needs a connection", "Buggy Apple Watch app that depends on the phone; no Wear OS app; review prompts"],
        "requests": ["Injury input", "Free exercise replacement", "Custom exercises and own dumbbell weights", "Monthly plan", "Stand-alone watch app, Wear OS"],
        "incidents": ["Free-trial charges reported April-September 2026", "Options removed (3-minute rest timer, December 2025)", "Data reset reported December 2026"],
        "trend_note": "Low volume (2-3 reviews a month per store); about 3.3 over 12 months on both stores.",
        "reply_note": "Replies to 96% of Google Play reviews (median 2.4 days) with a standard opening line.",
    },
    "BodBot": {
        "praise": ["Adapts within the workout, set by set", "Respects injuries and joints to avoid; mobility work", "Covers training, nutrition and sleep with fine-grained control",
                   "Equipment selection for home and gym", "Very long-tenured users (up to ten years)"],
        "complaints": ["Price shown only after a long set-up; past trial and billing errors", "Dated, complex interface that needs set-up time", "Algorithm favours some exercises, keeps weights stale",
                       "'Just algorithms', not AI", "Timer and background bugs; no offline mode"],
        "requests": ["Conversational editing of preferences", "Regressions for exercises beyond current ability", "One-off workouts without a weekly schedule", "Cycle-aware adjustments", "Custom exercises, offline mode"],
        "incidents": ["No clear incident in the window read; Google Play feed is dominated by very short 5-star reviews"],
        "trend_note": "Google Play: 4.0 over 90 days on about 49 reviews a month, 72% five-star and half of them three words or fewer.",
        "reply_note": "Replies to 9% of Google Play reviews; older reviews praise direct developer help.",
    },
    "MyFitCoach": {
        "praise": ["Takes decisions away in a commercial gym; gives beginners a plan", "Confidence with machines through demos", "Adjusts sets from the previous set and after breaks",
                   "Easy replacement with an exercise for the same muscle", "Results reported by year-long users"],
        "complaints": ["Subscriptions bought on the web cannot be cancelled in the store; charges after cancellation", "Money-back guarantee tied to proof of eight sessions",
                       "Payment required to see the plan after the questionnaire; intro price then higher renewal", "Chatbot customer service", "Workouts not recorded, freezes; few exercise options"],
        "requests": ["Warm-up sets", "Keep several plans", "More exercises and correct muscle groups for custom ones", "Abort an accidental start", "Flag workouts done in another gym"],
        "incidents": ["iOS versions 1.17.9-1.18 (May-October 2025): averages about 2.0, refund and renewal disputes", "Google Play versions 4.76-4.77 (February-May 2025): averages 2.2-2.4"],
        "trend_note": "3.22 (iOS) and 3.33 (Google Play) over 12 months; 90-day figures near 3.0.",
        "reply_note": "Replies to 97% of Google Play reviews, median 4.5 days.",
    },
    "Dr. Muscle": {
        "praise": ["Autopilot progression: show up and follow", "Breaks plateaus for experienced lifters", "Explains the science behind the programme", "Human check-ins on top of the algorithm; responsive developer",
                   "Works for older lifters"],
        "complaints": ["Price ($49.99 a month or $399.99 a year quoted in 2025)", "Crashes, lost history, app not opening (2025)", "Rarely changes exercises", "Odd jumps in weights and rep ranges",
                       "Web-page-like interface; AI bot instead of support"],
        "requests": ["Cheaper or tiered plan", "Exercise rotation", "Clearer interface and onboarding"],
        "incidents": ["History loss reports July-October 2025", "No App Store review in the US feed since 17 November 2025"],
        "trend_note": "Very low volume: 12 Google Play reviews in 12 months, averaging 2.5.",
        "reply_note": "Replies to 88% of 1-2 star Google Play reviews, median under a day.",
    },
    "JuggernautAI": {
        "praise": ["Programming quality for powerlifting and powerbuilding, 'like a coach'", "Replaces self-made spreadsheets", "Readiness and RPE-based autoregulation", "Adapts to a busy schedule",
                   "PRs for experienced and older lifters"],
        "complaints": ["$35 a month, revealed after a long questionnaire; trial only via the website", "Excess volume and 1.5-2 hour sessions", "'AI in name only'; no mid-session adaptation; no chat set-up",
                       "Crashes and glitches (2021-22 and version 3.0 in 2026)", "Injury inputs ignored; missing basics for the price"],
        "requests": ["Session-length limit", "Rearranging training days, adding sets", "Specialty bars, weighted dips and pull-ups, strongman events", "Cheaper tier", "Rest timer and plate calculator (older reviews)"],
        "incidents": ["Launch honeymoon in March 2021 (averages 4.9-5.0) followed by decline", "Version 2.5 (June 2025-May 2026) averages 2.9 on Google Play"],
        "trend_note": "About one review a month per store; 3.48 (iOS) and 3.12 (Google Play) over 12 months.",
        "reply_note": "Replies to 12% of Google Play reviews with a median delay of 25 days; one reviewer reports a sarcastic reply.",
    },
    "Arise": {
        "praise": ["RPG-style stats, quests and XP penalties keep users consistent", "Helps set up and stick to a routine", "Anime presentation", "Equipment-based generated workouts and alternatives for the same muscle",
                   "Fun for teenagers and people who dislike gyms"],
        "complaints": ["Hard paywall after a long questionnaire while ads and the listing read as free", "Full price first, cheaper offer after declining", "Asked to rate before any use",
                       "Login loops, subscription not recognised, lost progress", "Workouts ignore equipment and level; refund disputes"],
        "requests": ["Free tier with ads", "More quest types, rankings, duels", "Calorie and habit tracking", "Finer equipment and health-condition settings", "Remember last weights"],
        "incidents": ["iOS versions 1.4.8-1.4.10 (August-December 2026): averages 1.85-1.96", "Google Play: 900 reviews in 33 days, 63% five-star, most of them a few words",
                      "Release notes ask for a 5-star review (Google Play listing, version 1.4.10)"],
        "trend_note": "Split picture: 1.86 over 90 days on iOS (49 reviews) against a 4.76 store average; 4.10 on Google Play where short prompted reviews dominate.",
        "reply_note": "Replies to 99.7% of 4-5 star but 57% of 1-2 star Google Play reviews.",
    },
    "Muscle Monster": {
        "praise": ["Simple structured plans (21-day) for beginners", "Clear instructions, diagrams and voice", "Cheaper than a trainer", "Home and dumbbell workouts", "Creates the workout for people without time or knowledge"],
        "complaints": ["Reviews exchanged for a free trial or code", "Price drops each time checkout is cancelled; add-on e-book charged at checkout", "Refund only with proof of 15 days' use; cancellation by e-mail",
                       "Generator ignores equipment and chosen muscles", "Advertising does not match the product"],
        "requests": ["Equipment settings", "Set session length and move rest days", "Female demonstrator", "Reordering exercises", "Nutrition guidance"],
        "incidents": ["Incentivised 5-star reviews described by reviewers on both stores (2025-2026)", "Add-on e-book charge ($34.95) reported November 2026", "A long 5-star review of 11 July 2026 reappears almost verbatim on 12 October 2026 with filler characters appended"],
        "trend_note": "4.7 on both stores, driven by very short 5-star reviews (89% five-star on Google Play, median 10 characters).",
        "reply_note": "Replies to 29% of 4-5 star and none of the 1-2 star Google Play reviews in the feed.",
    },
    "Pro Gym Workout": {
        "praise": ["Clear exercise demonstrations for beginners", "Confidence in the gym", "Much usable free content (historically) and cheap ad removal", "Plans by weekday", "Short videos"],
        "complaints": ["2026 move to subscription and 'AI' plans; free plans and bought content locked", "No logging of weights or completed workouts", "Repetitive plans", "Ads and notifications (older reviews)", "Unanswered support and refund requests"],
        "requests": ["Bring back free plans", "Track weights and progress", "Replace exercises, adjust rest", "Warm-ups", "Voice guidance"],
        "incidents": ["Version 6.6 (July-November 2026): average 3.92 on 25 reviews, 'AI update' and subscription complaints"],
        "trend_note": "Google Play 4.49 over 12 months but 4.08 over 90 days; 83% five-star, mostly a few words.",
        "reply_note": "Replies to 2% of Google Play reviews.",
    },
    "Caliber": {
        "praise": ["Free version that feels like a paid app", "Structure and videos for nervous beginners", "Coach accountability and quick replies (paid coaching)", "Strength score and progress statistics motivate",
                   "Coaches adapt to age, surgery and minimal equipment"],
        "complaints": ["Features that were free moved behind a paywall (substitutions, custom exercises, timers, cardio, progress photos)", "Upsell pop-ups (2023)", "Coaching: generic messages, three-month commitment",
                       "Lag and no offline use", "No automatic progression"],
        "requests": ["Offline exercise library", "Automatic progression and generated workouts", "Equipment customisation", "Saving templates without starting a workout", "Flexible week start"],
        "incidents": ["Paywalling of formerly free features reported October 2024, August 2025, February and August 2026", "Pop-up backlash May-August 2023", "April 2026 dip on Google Play (2.92 on 12 reviews)"],
        "trend_note": "Rising: 4.66 (iOS) and 4.71 (Google Play) over 90 days against 4.28 and 4.11 over 12 months.",
        "reply_note": "Replies to 83% of 1-2 star Google Play reviews, median 4.3 days.",
    },
    "Future": {
        "praise": ["Accountability to a real person", "Coach adapts weekly plans to schedule, travel, injuries and age", "Consistency for people who never kept a routine", "Polished iOS app and video guidance",
                   "Saves programming time for experienced athletes"],
        "complaints": ["Price: rise from $150 to about $200 a month in 2023", "Coach reassignment and turnover", "Android app lacks iOS features at the same price; watch and heart-rate sync problems",
                       "Some coaches ignore feedback or cannot handle injuries remotely", "watchOS and app bugs"],
        "requests": ["Offline workouts", "Own workouts and exercise history", "Android parity (Health Connect, Garmin)", "iPad app", "Mid-session swaps on Android"],
        "incidents": ["Price increase and coach departures, July-October 2023 (version 3.21: average 2.4)", "Coach reassigned without notice (October 2026)", "A reviewer claiming to be a former coach alleges planted 5-star reviews (November 2023, unverified)"],
        "trend_note": "3.92 over 12 months on iOS (78 reviews); Google Play 2.69 on 13 reviews.",
        "reply_note": "Replies to 70% of 1-2 star Google Play reviews but with a median delay of four weeks.",
    },
    "Trainwell": {
        "praise": ["A human on the other end keeps users accountable", "Consistency over months", "Cheaper than in-person training", "Flexible rescheduling around life", "Apple Watch pacing and rep tracking"],
        "complaints": ["Trainers laid off or leaving; message history lost", "Automated check-in messages", "Price not shown in the listing; $179 a month billed quarterly (2025-26)", "Galaxy Watch / Wear OS and Garmin tracking broken",
                       "Mandatory onboarding call; paused accounts lose workout history"],
        "requests": ["Chest-strap heart rate", "Move a missed workout to today", "Text-based onboarding and a coach-less trial", "Keep chat history when the coach changes", "Set number on the watch screen"],
        "incidents": ["Price path in reviews: $25 (2020), $93-99 (2023), $129 (2023), $179 (2025)", "Trainer lay-off report June 2025", "Notification pop-up backlash May 2024 (58 thumbs-up)"],
        "trend_note": "Best iOS profile in the set: 4.86 over 12 months (36 reviews); Google Play has 7 reviews in 12 months (3.14).",
        "reply_note": "No developer replies in the Google Play feed.",
    },
    "Aaptiv": {
        "praise": ["Coach in the ear, no screen to watch", "No planning: pick a class and go", "Trainers, music and variety across modalities", "Long-term results", "Price compared with a gym month"],
        "complaints": ["Content and trainers removed without notice (2019)", "Music changes (2021 licensing, 2026)", "Trial and renewal charges, hard cancellation", "Slow loading, crashes, watch downloads failing",
                       "2026 gym-network membership: fees, unclear prices, AI support bot"],
        "requests": ["Calorie and weight tracking", "Filters by sub-category and body part", "More equipment classes (rowing, barbell)", "Restore curated music"],
        "incidents": ["May 2019 content removal (a 5-star-rated review with 341 helpful votes)", "April 2021 music change (version 11.2: average 2.0)", "2026 pivot to gym-network membership with activation fees",
                      "Version 14.2 on Google Play (June-September 2024): average 1.67"],
        "trend_note": "2.55 (iOS) and 2.10 (Google Play) over 12 months; volume down from 67 a month (April 2021) to about 4.",
        "reply_note": "Replies to 31% of Google Play reviews overall but 10% in the last 12 months.",
    },
}

KIND_ORDER = [("praise", "Praise quotes", 5), ("complaint", "Complaint quotes", 6), ("request", "Request quotes", 3), ("incident", "Incident quotes", 5),
              ("responsiveness", "Responsiveness quotes", 2), ("switching", "Switching quotes", 3), ("inorganic", "Prompted / inorganic review quotes", 4)]


def main():
    cfg = load_config()
    stats = collections.defaultdict(dict)
    with open(os.path.join(OUT_DIR, "review_stats_ai_coaching.csv"), encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            stats[r["app"]][(r["store"], r["country"])] = r
    quotes = collections.defaultdict(lambda: collections.defaultdict(list))
    with open(os.path.join(OUT_DIR, "quotes_ai_coaching.csv"), encoding="utf-8", newline="") as f:
        for q in csv.DictReader(f):
            quotes[q["app"]][q["kind"]].append(q)
    L = ["# Per-app review dossiers — AI workout planners and human-coaching apps",
         "",
         "Reviews collected 11 December 2026 from the App Store reviews RSS feed and Google Play (country us, lang en). "
         "Numbers: `review_stats_ai_coaching.csv`. Quotes: `quotes_ai_coaching.csv` (each checked verbatim against the corpus). "
         "Lists are the analyst's reading of a stratified sample of at most 60 reviews per app (400 characters each) plus look-ups of flagged "
         "months and versions; they are not counts. Averages are averages of text reviews in the newest-first feed and are not comparable "
         "one-to-one with the store's all-time rating average. 'n/c' = period not covered because the feed hit its cap.", ""]
    for a in cfg["apps"]:
        app = a["app"]
        d = D[app]
        L.append(f"## {app}")
        L.append("")
        links = []
        if a.get("ios_id"):
            links.append(f"[App Store reviews](https://apps.apple.com/us/app/id{a['ios_id']}?see-all=reviews)")
        if a.get("gp_id"):
            links.append(f"[Google Play listing](https://play.google.com/store/apps/details?id={a['gp_id']})")
        L.append("Sources: " + ", ".join(links) + (f". Note: {a['gp_note']}" if a.get("gp_note") else "") + (f" {a['ios_note']}" if a.get("ios_note") else ""))
        L.append("")
        L.append("| Store | Reviews (recent feed) | Recent-feed window | 1-2★ % | 5★ % | Avg 90 d (n) | Avg 12 m (n) | Store all-time avg (ratings) | Reviews / month, last 3 full months | Dev replies % (median days) | Flagged versions |")
        L.append("|---|---|---|---|---|---|---|---|---|---|---|")
        for (store, cc), r in stats[app].items():
            st = ("App Store " if store == "app_store" else "Google Play ") + cc.upper()
            win = f"{r['recent_window_start']} to {r['recent_window_end']}" + (" (capped)" if r["recent_feed_capped"] == "True" else " (all available)")
            a90 = f"{r['avg_rating_90d'] or '-'} ({r['n_90d']})" + ("" if r["covers_90d"] == "True" else " partial")
            a12 = f"{r['avg_rating_12m'] or '-'} ({r['n_12m'] or 0})" if r["covers_12m"] == "True" else "n/c"
            rep = f"{r['gp_reply_share_pct']} ({r['gp_median_reply_delay_days'] or '-'})" if store == "google_play" else "not in feed"
            cnt = f"{int(r['store_rating_count']):,}" if r["store_rating_count"] else "-"
            L.append(f"| {st} | {r['n_reviews']} ({r['n_recent_feed']}) | {win} | {r['pct_low_1_2']} | {r['pct_5']} | {a90} | {a12} | {r['store_all_time_avg'] or '-'} ({cnt}) | "
                     f"{r['reviews_per_month_last3_full'] or 'n/c'} | {rep} | {r['backlash_versions'] or '-'} |")
        L.append("")
        for title, key in (("Most praised", "praise"), ("Most common complaints", "complaints"), ("Most requested", "requests"), ("Notable incidents", "incidents")):
            L.append(f"**{title}**")
            for i, b in enumerate(d[key], 1):
                L.append(f"{i}. {b}")
            L.append("")
        L.append(f"**Recent rating trend.** {d['trend_note']}")
        L.append("")
        L.append(f"**Developer responsiveness.** {d['reply_note']}")
        L.append("")
        for kind, title, _ in KIND_ORDER:
            qs = quotes[app].get(kind, [])
            if not qs:
                continue
            L.append(f"**{title}**")
            for q in qs:
                st = "App Store" if q["store"] == "app_store" else "Google Play"
                cc = f" {q['country'].upper()}" if q["store"] == "app_store" else ""
                L.append(f"- \"{q['quote']}\" ({st}{cc}, {q['date']}, {q['stars']}★) — {q['topic'].replace('_', ' ')}")
            L.append("")
    path = os.path.join(OUT_DIR, "app_dossiers_ai_coaching.md")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(L) + "\n")
    print(f"wrote {path} ({len(' '.join(L).split())} words)")


if __name__ == "__main__":
    main()
