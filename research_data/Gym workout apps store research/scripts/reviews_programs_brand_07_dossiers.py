#!/usr/bin/env python3
"""Write app_dossiers_programs_brand.md: one dossier per app that joins
  * the scripted statistics (review_stats / monthly / version / bursts / theme matrix / competitor CSVs),
  * the analyst's reading notes (INSIGHTS below; based on a stratified sample of at most 60 reviews per app,
    truncated to 400 characters, plus short targeted looks at flagged versions and burst days), and
  * the verified verbatim quotes (quotes_programs_brand.csv).
Numbers are read from the CSVs at run time, so the dossier cannot drift from the tables.
"""
import csv
import json
import os
import re
from collections import defaultdict, OrderedDict

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.normpath(os.path.join(HERE, "..", "reviews", "programs_brand"))


def rd(name):
    with open(os.path.join(OUT_DIR, name), newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


FILES = [
    ("reviews_programs_brand.jsonl.gz", "the corpus, one JSON object per review: rid (row id used by the quote file), store, country, app, app_id, rating, date (UTC), version, title, text, thumbs_up (App Store: net helpful votes; Play: thumbs up), vote_count (App Store), developer_reply and reply_date (Play only), sample (recent / helpful / recent+helpful). No reviewer names; greeting names, e-mail addresses and handles inside text are masked as [name] / [email] / [handle]."),
    ("harvest_log_programs_brand.csv", "one row per feed requested: pages, reviews returned, whether the feed was exhausted, fetch times."),
    ("review_stats_programs_brand.csv", "one row per app x store x storefront: reviews collected, recent-sample span, star distribution, mean rating of the recent and helpful samples, averages over the last 90 days and 12 months with a flag saying whether the feed reaches back that far, store-reported all-time rating, reviews per month, Google Play reply share / reply share for 1-2 star reviews / median reply delay, short five-star share, largest five-star burst, complaints about forced ratings, incentive mentions."),
    ("monthly_ratings_programs_brand.csv", "reviews, mean rating and 1-2 star share per calendar month (recent sample)."),
    ("version_ratings_programs_brand.csv", "rating by app version (versions with at least 8 reviews); backlash_flag = at least 12 reviews and a mean 0.6 or more below the app's recent mean."),
    ("review_bursts_programs_brand.csv", "days with at least 8 reviews, at least 6 times the average day and at least 85% five-star."),
    ("theme_matrix_programs_brand.csv", "theme share overall, within 1-2 star and within 4-5 star reviews, per app x store, per app pooled, per store and overall; basis = recent_sample or all_collected."),
    ("competitor_mentions_programs_brand.csv", "reviews naming another app, service, creator or tool, with direction (from_competitor = reviewer came from it or prefers the reviewed app; to_competitor = reviewer leaves for it or prefers it; unclear) and a coarse competitor_type."),
    ("ios_vs_android_programs_brand.csv", "US App Store vs Google Play per app: last-12- and last-24-month means, 1-2 star shares, median review length, short five-star share, Android-parity complaints."),
    ("targeted_cuts_programs_brand.csv", "share of an app's 1-2 star (or 4-5 star) reviews matching a specific keyword pattern."),
    ("quotes_programs_brand.csv", "verbatim quotes selected while reading, each checked as an exact substring of the corpus: app, store, country, date, stars, kind, topic, quote, corpus_rid."),
    ("app_dossiers_programs_brand.md", "this file."),
]

INSIGHTS = {
    "Ladder": {
        "praised": [
            "Coach-led 'teams': a new week of workouts every Sunday from a named coach; reviewers name their team and coach",
            "No planning: the week is laid out, 'takes the guesswork out', works at home or in a gym",
            "In-ear coaching, timers and form cues during the session ('a friend with me to the gym')",
            "Logging of weights with visible set-by-set and week-by-week progression (progressive overload)",
            "Community: teammates cheer during workouts, team chat; own-music integration, Apple Watch auto start/stop, newer nutrition / step tracking",
        ],
        "complaints": [
            "Forced rating of every workout and a repeated music prompt before starting",
            "After swapping an exercise the audio narration still follows the original plan",
            "Pace too fast and transitions confusing for true beginners; must keep looking at the screen",
            "Customer service: trial and voucher activation failures (benefit codes), refusal to pause an annual plan, slow answers, a mis-stated Black Friday deadline",
            "Price and navigation ('too convoluted to navigate'); Apple Watch pairing and audio-timer bugs",
        ],
        "requests": ["Restart or join a program at week one", "Sign-in with e-mail instead of Apple ID", "Audio that follows swapped exercises", "A true beginner track", "Pause membership for injury"],
        "incidents": [
            "None detected: in the 37-day US window there are 20 one- or two-star reviews out of 500 and no day with more than three",
            "No price-change, content-removal or redesign backlash is visible; older history is covered only by the 200 most-helpful reviews (2021-2025)",
        ],
        "trend": "US feed: the 500 newest written reviews cover only 4 Nov - 10 Dec 2026 (about 410 a month), 92 % five-star. AU and GB feeds (200 each) reach back to March / June 2026 at 4.84.",
        "responsiveness": "The App Store feed carries no developer replies. Reviewers describe e-mail support as slow or unhelpful; no Google Play listing exists.",
    },
    "Nike Training Club": {
        "praised": [
            "Completely free and ad-free",
            "Quality of the Nike trainers and their cues ('trained professionals rather than fitness influencers')",
            "Variety: strength, HIIT, yoga, mobility, pre/post-natal programs",
            "Works at home with little or no equipment; reminders and badges",
            "Programs for all levels",
        ],
        "complaints": [
            "2022 conversion of workouts to follow-along class videos: self-paced format, exercise preview and own music / podcasts lost",
            "Offline downloads removed (reported 2023-24)",
            "Plans / custom programs removed; no search or filter; categories disappear",
            "Activity history and program progress not saved (2025-26), log-outs, verification e-mails not arriving",
            "Casting to TV broken, no iPad / TV app, Apple Watch glitches",
        ],
        "requests": ["Old self-paced / whiteboard format back (some would pay)", "Downloads for offline use", "Search, filters and favourites", "Spotify and wearable sync on Android", "Reorder workouts in a plan, video resolution setting"],
        "incidents": [
            "2019: training programs moved to a paid Premium tier; 2020: Premium made free",
            "Spring 2022 class-format update (AU App Store v6.32-6.33: mean 2.1-2.2, two thirds 1-2 star)",
            "Downloads removed (helpful 1-star reviews dated Oct 2024 and Jan 2023)",
            "Oct 2025 - Mar 2026 on Google Play: activity sync / history failures; 'feels like the app has been abandoned'",
        ],
        "trend": "Sharp platform split: last-12-month written reviews average 4.15 on the US App Store but 2.42 on Google Play (61 % 1-2 star).",
        "responsiveness": "0 developer replies in the 900 newest Google Play reviews.",
    },
    "FitOn": {
        "praised": [
            "Large free workout library ('if all you want are workout programs it's all free')",
            "Pick by time, type and intensity; calendar to plan the week",
            "Motivating trainers who explain each move; suits beginners and older users",
            "Cheap Pro tier (a reviewer cites $29 a year); recipes and meal plans in Pro",
            "Workouts with friends, challenges, Roku / TV apps",
        ],
        "complaints": [
            "Casting to a TV moved behind Pro (Dec 2023 - Jan 2024) and later replaced by screen mirroring",
            "Upgrade pop-ups and mandatory rating of every workout",
            "Charges continuing after cancellation; e-mail-only support",
            "Instructors talk too much; workouts do not list their exercises",
            "No structured programs for full gym equipment; 2026 video re-editing and cheaper-looking sets",
        ],
        "requests": ["Exercise breakdown per workout", "Own music in the free tier", "Cycling, pelvic-floor and post-partum content", "Rewind / restart controls, repeat button"],
        "incidents": [
            "Dec 2023 - Feb 2024: casting paywalled (App Store v6.2.0 / v6.3.0: 62 % and 78 % 1-2 star)",
            "2022: friends could be added without consent (most-helpful Play review, 689 votes)",
        ],
        "trend": "Low recent volume (about 6 App Store and 13 Play reviews a month); last-12-month averages 3.76 (iOS, 67 reviews) and 3.31 (Play, 144).",
        "responsiveness": "Google Play replies on 18 % of recent reviews (38 % of 1-2 star), median 2.9 days; replies ask the user to e-mail support.",
    },
    "Peloton": {
        "praised": [
            "Instructors (reviewers follow named instructors)",
            "Breadth and length options of classes: strength, yoga, running, meditation as well as cycling",
            "Useful without Peloton hardware (other bikes and treadmills)",
            "Filters, scheduling, streaks and history",
            "Motivation and community feel",
        ],
        "complaints": [
            "Price and tiering: class caps on the cheaper app tier (2023-24), 'USD 50 a month' All-Access in late 2026",
            "Updates that break watch / heart-rate connections (Wear OS Aug 2025 and Apr 2026; Apple Watch Oct 2025 - Feb 2026) or crash on launch (Jul 2026)",
            "Redesigns that hide things (Oct 2025, Jan 2026, Nov 2026 profile)",
            "Android feature parity (85 Play reviews compare unfavourably with iOS)",
            "In-app hardware ads and social pop-ups for paying members; support; explicit language",
        ],
        "requests": ["Stacking and favourite instructors on Android", "Search by music / playlist", "Home-screen widgets on iOS", "Manual workout entry and file export", "Hide activity types in the feed, edit distance"],
        "incidents": [
            "Early Oct 2025: new app version plus price increase (App Store v15.115.1: 81 % 1-2 star)",
            "30 Jun - 2 Jul 2026: crash-on-launch update (v15.127.0: 21 reviews in three days, 71 % 1-2 star)",
            "Google Play v3.56.0 (Aug 2025, 82 % 1-2 star) and v3.67.0 (Apr 2026): Wear OS heart-rate link broken",
            "Around Jan 2024: cheaper app tier limited to three equipment classes a month (Play review of 1 Jan 2024 with 122 helpful votes)",
        ],
        "trend": "Written reviews average 3.04 (iOS) and 2.90 (Play) over the last 12 months; the last 90 days are lower still (2.80 / 2.78).",
        "responsiveness": "Google Play replies on 6 % of recent reviews (10 % of 1-2 star), median 11.8 days; replies name the fixed version.",
    },
    "Peloton Strength+": {
        "praised": [
            "Workout generator that respects the equipment you select",
            "Instructor-designed gym programs ('autopilot at the gym')",
            "Clean interface, little talking, own music",
            "Custom workouts that can be saved",
            "Fits people who already pay for Peloton",
        ],
        "complaints": [
            "Missing machines and movements; no custom exercises",
            "Rigid logging: one weight for all sets, no extra set or exercise mid-workout, edits to saved workouts revert, no editing after 'finish', previous lifts hard to see",
            "Synthetic voice and 'no personality'; phone must be touched for every set",
            "Apple Watch heart rate / calories broken after OS and app updates; battery drain; no heart-rate link on Android",
            "Slow development ('Abandoned App', Jun 2026) and classes marked 'exclusive' to sell a higher tier",
        ],
        "requests": ["Custom exercises", "Add sets / exercises during a workout", "Supersets and circuits, exercise exclusion list", "Weight suggestions and performance tracking like Fitbod", "Hyrox equipment, reorder exercises, tablet landscape"],
        "incidents": [
            "Launch on 4 Dec 2024 (10 reviews that day, 9 five-star)",
            "Feb 2026 update removed Apple Watch heart-rate tracking for some users",
            "Jun 2026: regular strength classes flagged 'exclusive' (upsell complaint)",
            "Google Play listing only since Aug 2026 (12 reviews)",
        ],
        "trend": "Quarterly mean fell from 3.9-4.0 (Dec 2024 - Mar 2025) to 2.9-3.4 through 2026; all 464 App Store reviews since launch were collected.",
        "responsiveness": "No replies on Google Play (0 of 12); App Store replies are not in the feed.",
    },
    "Sweat": {
        "praised": [
            "Breadth of programs for home and gym with named trainers",
            "Pick a program and 'don't have to think'",
            "Exercise substitutions when equipment is missing or taken",
            "Tracking of weights and reps; visible long-term results",
            "Annual price seen as fair; no ads; beginner friendly",
        ],
        "complaints": [
            "Hard paywall: nothing can be previewed; annual plan has no trial",
            "Billing: charged after cancelling a trial, double charges, unclear annual vs monthly",
            "Lift history deleted or not recorded (Android)",
            "Fixed exercise order: cannot skip a set and return when a machine is taken; supersets hard in crowded gyms",
            "No audio coaching in strength sessions; few new programs; Apple Watch app crashes",
        ],
        "requests": ["Skip / reorder sets and exercises", "Notes field per workout", "Shorter versions of program workouts", "Offline mode", "More straight-set lifting programs"],
        "incidents": [
            "Mar 2026 update (App Store v7.7.1: mean 3.77 vs 4.68) logged users out and lost program data for some",
            "Older most-helpful reviews: lifetime purchase still billed monthly (2017), meal plans removed",
        ],
        "trend": "US App Store: 500 newest reviews (6 Feb - 7 Dec 2026) average 4.68, level with the all-time 4.63. Google Play last 12 months 4.10 (77 reviews) vs 4.37.",
        "responsiveness": "Google Play replies on 11 % of recent reviews (9 % of 1-2 star), median 19.8 days, generic wording.",
    },
    "SHRED": {
        "praised": [
            "Guided gym workouts that adapt to equipment and available time",
            "Equipment profiles for different gyms",
            "Weight / rep / set tracker with built-in rest timer",
            "Helps beginners who feel lost or judged in a gym",
            "Progress tracking and light social encouragement",
        ],
        "complaints": [
            "Glitches: sets repeat, entered weights lost, workout restarts when the app is left",
            "Equipment settings ignored after 2026 updates",
            "Android far behind iOS (no watch support, fewer features)",
            "Support does not answer; renewal price jump (USD 60 to 160 cited); AI chatbot prioritised over basics",
            "Generated programming repetitive or impractical (supersets across distant machines)",
        ],
        "requests": ["Adjust rounds, sets and reps", "Notes per exercise", "Preview the next exercise during rest", "Muscle-group heatmaps", "Switch between gym and home within a week; audio on timers"],
        "incidents": [
            "Nov 2023: CEO e-mail moving most free features to premium; 16 five-star reviews followed on 22 Nov 2023",
            "2026 Android releases (v3.0.5: 53 % 1-2 star) ignoring equipment settings",
        ],
        "trend": "Last-12-month averages 3.56 (iOS, 94 reviews) and 3.21 (Play, 100) against all-time 4.82 and 4.56.",
        "responsiveness": "Google Play replies on 8 % of reviews (16 % of 1-2 star), median 1.5 days; many reviewers report unanswered e-mails.",
    },
    "Alive by Whitney Simmons": {
        "praised": [
            "Walking into the gym with a plan removes awkwardness",
            "'Hit start and go' programs",
            "In-app weight and rep tracking, Apple Watch support",
            "Swap and reorder exercises for a busy gym",
            "Affinity with the creator; attractive design",
        ],
        "complaints": [
            "Android version much worse for the same price: crashes, workout lost on app exit, sets not saved, no Galaxy Watch or Health Connect",
            "Billing: charged for a year after cancelling a trial, no-refund policy, charges years later",
            "Silent demo clips, no coaching cues; constant phone checking",
            "Too many taps to log a set; limited swaps and exercise library",
            "Programs feel similar across coaches and easy for experienced lifters",
        ],
        "requests": ["Build your own workout; add / remove exercises", "Search by machine or exercise", "Target RPE shown inside the set", "Form tips and narrated videos", "Health Connect, calendar view"],
        "incidents": [
            "Jan - Apr 2024 Android updates (v1.12.2 / v1.12.5: 50-58 % 1-2 star): workout restarts when leaving the screen",
            "Jul 2025 Android update fixed some issues and created others (review edits)",
        ],
        "trend": "App Store last 12 months 3.72 (75 reviews) vs all-time 4.90; Google Play all-time 3.45 from 959 ratings.",
        "responsiveness": "Google Play replies on 40 % of reviews (48 % of 1-2 star), median 11 days; replies are specific (name the fix or ask for details).",
    },
    "Centr": {
        "praised": [
            "All-in-one planner: workouts, meals with shopping lists, meditation",
            "Variety of trainers and styles; home or full gym",
            "Level progression from beginner to advanced",
            "Long-term members who keep returning",
            "Recipes used daily",
        ],
        "complaints": [
            "Billing: no refund once a trial lapses, charges after cancelling, website vs store price differences",
            "Pivot to selling equipment: web access removed, upsell banners, bundled-equipment coupons that fail",
            "Fewer coached workouts and a faded community",
            "Bugs: log-outs, weights / reps not saved, workout lost when switching apps, missing beeps",
            "Uncoached demo workouts; music ducking",
        ],
        "requests": ["Lift tracking for progressive overload", "Show last weights before starting", "Turn off built-in music", "More coached workouts", "Restore laptop / browser access"],
        "incidents": [
            "25-27 Sep 2025: update locked out paying members and produced duplicate charges",
            "6-10 Oct 2025: 182 App Store reviews in four flagged days (129 on 6 Oct, 123 five-star) and 38 on Google Play on 6 Oct",
            "Aug 2026: desktop / browser access shut off (Play v10.3.0: 83 % 1-2 star)",
            "Earlier five-star bursts on 11 May and 15-16 Jun 2024",
        ],
        "trend": "App Store last 12 months 3.62 (91 reviews) vs all-time 4.76; Google Play last 90 days 2.71 (21), 12 months 3.35 (140) vs 4.38.",
        "responsiveness": "Google Play replies on 93 % of reviews (93 % of 1-2 star), median 2.6 days; mostly an apology plus a support e-mail address.",
    },
    "EvolveYou": {
        "praised": [
            "Makes the gym less daunting for women new to lifting",
            "Workouts planned out; no time wasted deciding",
            "Tracking of weights and reps",
            "Community and challenges",
            "Trainers, especially the founder; exercise alternatives",
        ],
        "complaints": [
            "Billing and cancellation: annual plan charged on day one of a 'trial', app cancellation does not cancel web subscriptions, renewals without reminder, refunds refused",
            "Unreliable logging: previous weights forgotten, sets lost when the app reloads, log-outs asking to re-subscribe",
            "Slow, freezing app",
            "Price increases and departing trainers / removed programs",
            "No history view of earlier sessions",
        ],
        "requests": ["Reliable history of past sessions", "Turn circuits into straight sets", "Smarter exercise alternatives", "Lock-screen and Apple Watch control", "iPad layout"],
        "incidents": [
            "14-15 May 2025: five-star burst on both stores (38 App Store US, 10 App Store GB, 19 Google Play reviews in two days)",
            "2025-26: reviewers report trainers leaving and prices up 'over 100 %'",
            "Jan 2024 (Play v7.1.5) and Jul-Aug 2024 (iOS v8.0.2) buggy releases",
        ],
        "trend": "Last-12-month averages 3.25 (iOS US, 65 reviews), 3.00 (iOS GB, 28) and 2.40 (Play, 38) vs all-time 4.84 / 4.79 / 3.72.",
        "responsiveness": "Google Play replies on 100 % of recent reviews, median 3.2 days; replies restate subscription policy.",
    },
    "BODi": {
        "praised": [
            "Deep library of legacy programs (P90X, Insanity and successors)",
            "Trainers and their cues",
            "Workouts, nutrition containers and meditation in one place",
            "Home convenience; short and long options",
            "Loyalty over 10-18 years",
        ],
        "complaints": [
            "Annual auto-renewal (USD 179-200 cited) without effective notice; refunds refused",
            "2025 renewal price increase",
            "No place to log weights in lifting programs",
            "Roku / TV app faults, casting from the phone removed, app failing to open",
            "Promotions that enrol users in a supplement subscription; accountability groups missed",
        ],
        "requests": ["Weight tracking", "Reset a completed program", "Casting, Galaxy Watch and Samsung TV support", "More new 30-40 minute workouts", "Android widgets, finer nutrition-container tracking"],
        "incidents": [
            "2023: 'BODi Blocks' format criticised by long-time users",
            "2025: renewal price 'gone up almost $100' / 'pay double'; a reviewer says prices were 'more reasonable' again by Aug 2026",
            "Jul 2025: app would not open for days (Play)",
        ],
        "trend": "US App Store: 500 newest reviews (10 Mar - 9 Dec 2026) average 4.74 vs all-time 4.88; Google Play last 12 months 4.16 (179) vs 4.54.",
        "responsiveness": "Google Play replies on 2 % of reviews (6 % of 1-2 star).",
    },
    "Playbook": {
        "praised": [
            "Following a specific creator (reviews are often about the creator, not the app)",
            "Low price",
            "Guesswork removed; calendar of workouts",
            "Simple tracking; manual advance suits a busy gym",
            "Video demos with each exercise",
        ],
        "complaints": [
            "Support unreachable (chatbots, no reply)",
            "Double charges and access not granted after paying",
            "Logs not saving; cannot edit the date of a workout",
            "Nov 2026 full-screen rest timer blocks logging and video",
            "Uneven quality across creators; casting faults",
        ],
        "requests": ["Pause subscription", "Option to disable the new rest timer", "In-app feedback channel", "Any start day for the week", "Narrated demonstrations"],
        "incidents": [
            "Late Nov 2026 timer redesign",
            "26-27 Nov 2025 blank-screen outage (resolved per developer reply)",
            "Jun 2026 (App Store v1.221.6: mean 3.67 vs 4.29)",
        ],
        "trend": "Stable and high: last 12 months 4.36 (iOS, 295) and 4.51 (Play, 354) - the only app in the set rated higher on Google Play.",
        "responsiveness": "Google Play replies on 10 % of all recent reviews but 79 % of 1-2 star reviews, median 1.3 days; replies name fixes.",
    },
    "Bodybuilding.com": {
        "praised": [
            "The well-known program library with tracking (mainly before 2025)",
            "Old BodyFit / BodySpace app described as a reliable, simple tracker",
            "A minority see the developer fixing issues in 2026",
        ],
        "complaints": [
            "Dec 2024 overhaul: history and program progress lost, forced follow-along flow, overview and manual set completion removed",
            "Logging basics missing: supersets, drop sets, decimals, rest timer",
            "Social feed and supplement upsell inside a training app",
            "Recurring data loss, log-outs, subscription not recognised, outages lasting days",
            "Support answered by an AI bot; no new programs",
        ],
        "requests": ["Old app back", "Swap exercises mid-workout", "Rest-pause / drop sets, supersets, decimal weights", "New programs", "Watch app and Apple Health sync (2020)"],
        "incidents": [
            "v5.0 relaunch in late Dec 2024: 439 Google Play reviews between 20 Dec 2024 and 31 Jan 2025, 412 of them one-star",
            "Recipes and bonus videos removed in the migration",
            "2026: outages and expired-certificate error reported",
        ],
        "trend": "Written reviews average 1.37 (iOS, 129 reviews) and 1.31 (Play, 91) over the last 12 months; the Google Play all-time rating is 1.21, while the App Store all-time average still shows 4.56.",
        "responsiveness": "Google Play replies on 6 % of reviews.",
    },
    "Tonal": {
        "praised": ["Automatic tracking, streaks and strength scores", "Coaches and programs", "No commute: gym replaced at home", "Custom workouts planned from the phone", "Results after years of use"],
        "complaints": ["Mandatory membership on top of hardware; no easy pause", "No Android / Wear OS watch support, no Health Connect", "Custom moves do not keep the weight", "Apple Health energy sync bug", "AI assistant seen as half-baked (May 2026); short programs"],
        "requests": ["Pause membership", "Wear OS heart rate and Health Connect", "Spotify", "Partner mode", "More custom-workout options"],
        "incidents": ["7 Jan 2021: 13 five-star reviews in one day", "May 2026: AI assistant launch criticised"],
        "trend": "Low volume (about 3-5 reviews a month); last 12 months 4.24 (iOS, 58) and 4.36 (Play, 25). All reviews since 2019 were collected.",
        "responsiveness": "Google Play replies on 4 % of reviews.",
    },
    "Keep Trainer": {
        "praised": ["Free sessions without a card (2018-21)", "Simple, no-equipment follow-along workouts", "Clean interface"],
        "complaints": ["Cannot log in / 'check your network' since 2023", "Completed workouts not counted; premium not recognised (2019)", "Purchases and history lost", "2026 version full of ads and cross-promotion", "No support"],
        "requests": ["One-time purchase", "Old version and voice back"],
        "incidents": ["A Jan 2023 reviewer says the service was shut down; log-in failures follow through 2024", "Jun 2026: relaunch with ads promoting a Pilates app"],
        "trend": "Effectively dormant in English: the 500 newest US App Store reviews stretch back to March 2020 and only 2 are from the last 12 months; Google Play has 7.",
        "responsiveness": "0 developer replies in 900 Google Play reviews.",
    },
    "Apple Fitness": {
        "praised": ["Fitness+ trainers, variety and music", "Ring-closing motivation and awards", "Custom plans and stacks", "Tight Apple Watch integration"],
        "complaints": ["Tracking and sync faults (steps, rings, awards), blank screen after the Sept 2026 version", "Needs an Apple Watch; cannot edit recorded workouts", "Trainers talk too much", "Casting to non-Apple TVs unreliable", "No community, challenges or history comparisons"],
        "requests": ["Rest / sick days that keep streaks", "Search and filter saved workouts and stacks", "Playback speed", "Mac access", "Editable workouts, treadmill incline"],
        "incidents": ["v8.5 (from Sept 2026): app stays blank / does not sync for some users", "Oct 2025: custom Plans tab disappeared for a reviewer"],
        "trend": "App Store only. 500 newest reviews (12 Apr - 9 Dec 2026) average 2.18 against an all-time 2.86; most criticism is about activity tracking, not Fitness+ classes.",
        "responsiveness": "No replies in the App Store feed; no Google Play listing.",
    },
    "Gymondo": {
        "praised": ["Training schedule with progress tests", "Encouraging trainers", "Home classes for people too shy for a studio"],
        "complaints": ["App switches to German and cannot be set back", "Auto-renewal without notice; refunds refused", "Paying members locked out after a plan rename (2026)", "Workouts not counted as completed", "Support silent"],
        "requests": ["Show when an exercise was last done", "Persistent music choice"],
        "incidents": ["2023: English sign-ups flipped to German", "Spring 2026: access locked despite active subscription"],
        "trend": "Thin English data: 78 US and 84 GB App Store reviews in total (mostly 2020) and 404 English Google Play reviews; 11 Play reviews in the last 12 months average 2.0. German-language reviews were not analysed.",
        "responsiveness": "Google Play replies on 33 % of reviews (73 % of 1-2 star), median 0.8 days.",
    },
    "The Body Coach": {
        "praised": ["The coach's personality and encouragement", "Recipes and meal plans without calorie counting", "Home workouts with a mat and dumbbells", "Monthly cycles that progress", "Mental-health and weight-loss results"],
        "complaints": ["Paywall with no trial or refund", "Monthly workouts become repetitive", "Overlap with the free YouTube channel; no offline downloads", "Support bot; lock-outs", "Nothing for very unfit seniors; meal planner rigid"],
        "requests": ["Copy days / weeks in the planner", "Next-exercise preview", "Printable recipes", "Combine programs", "Dietary exclusions"],
        "incidents": ["10 Dec 2021, first days of the Android listing: 36 reviews in one day, 32 five-star", "Play v1.29.0 (Apr 2023) and v1.47.0 (winter 2023-24) rated about 2.5-2.9"],
        "trend": "Home market is the UK: GB App Store last 12 months 4.55 (150 reviews) vs all-time 4.82; Google Play 4.42 (93) vs 4.47. The US App Store feed holds only 14 reviews.",
        "responsiveness": "Google Play replies on 19 % of reviews (38 % of 1-2 star), median 2.4 days.",
    },
}


def main():
    apps = [a["app"] for a in json.load(open(os.path.join(HERE, "reviews_programs_brand_apps.json")))["apps"]]
    cfg = {a["app"]: a for a in json.load(open(os.path.join(HERE, "reviews_programs_brand_apps.json")))["apps"]}
    stats, monthly, versions = rd("review_stats_programs_brand.csv"), rd("monthly_ratings_programs_brand.csv"), rd("version_ratings_programs_brand.csv")
    bursts, themes, comp, quotes = rd("review_bursts_programs_brand.csv"), rd("theme_matrix_programs_brand.csv"), rd("competitor_mentions_programs_brand.csv"), rd("quotes_programs_brand.csv")
    L = []
    L.append("# App dossiers - program-led, creator-led and brand training apps (store reviews as collected on 11 December 2026)\n")
    L.append("Generated by `scripts/reviews_programs_brand_07_dossiers.py`. Figures come from the CSV files in this folder "
             "(`review_stats_`, `monthly_ratings_`, `version_ratings_`, `review_bursts_`, `theme_matrix_`, `competitor_mentions_`, `quotes_programs_brand.csv`). "
             "'Recent sample' = the chronological feed (App Store RSS mostrecent, at most 500 per storefront; Google Play NEWEST, at most 900). "
             "Averages are averages of **written reviews**, which run well below the store's all-time rating average because star-only ratings are not in the feeds. "
             "Reading notes (praised / complaints / requests / incidents) rest on a stratified sample of at most 60 reviews per app, truncated to 400 characters, "
             "plus short looks at flagged versions and burst days - they are not counts. Quotes are verbatim, checked against the corpus; no reviewer names are stored.\n")
    L.append("Theme tags are keyword-based (shared dictionary of the project README plus `seg_` tags); see `scripts/reviews_programs_brand_themes.py`.\n")
    L.append("### Files in this folder\n")
    for name, what in FILES:
        L.append(f"- `{name}` - {what}")
    L.append("")
    for app in apps:
        ins = INSIGHTS[app]
        c = cfg[app]
        L.append(f"\n## {app}\n")
        L.append(f"App Store id {c['ios_id']}; Google Play id {c['gp_id'] or 'none (not on Google Play)'}.\n")
        L.append("| store | collected | recent sample (span) | feed cut off | mean | last 90 d (n) | last 12 m (n) | store all-time (ratings) | reviews / month | 1-2 star |")
        L.append("|---|---|---|---|---|---|---|---|---|---|")
        for s in stats:
            if s["app"] != app:
                continue
            st = ("App Store " if s["store"] == "appstore" else "Google Play ") + s["country"].upper()
            L.append(f"| {st} | {s['reviews_collected']} | {s['recent_sample']} ({s['recent_first_date']} to {s['recent_last_date']}) | {'yes' if s['recent_feed_truncated']=='1' else 'no (all reviews)'} | "
                     f"{s['mean_rating_recent_sample']} | {s['avg_last_90d'] or '-'} ({s['n_last_90d']}) | {s['avg_last_12m'] or '-'} ({s['n_last_12m']}) | "
                     f"{s['store_alltime_avg']} ({s['store_alltime_ratings']}) | {s['reviews_per_month']} | {float(s['share_1_2_star'])*100:.0f} % |")
        # quarterly trend, US (and GB for The Body Coach)
        q = OrderedDict()
        for m in monthly:
            if m["app"] != app or not (m["country"] == "us" or (app == "The Body Coach" and m["country"] == "gb")):
                continue
            y, mo = m["month"].split("-")
            if m["month"] < "2025-01":
                continue
            key = (("iOS" if m["store"] == "appstore" else "Play") + "-" + m["country"].upper(), f"{y[2:]}Q{(int(mo)-1)//3+1}")
            a = q.setdefault(key, [0, 0.0])
            a[0] += int(m["reviews"])
            a[1] += float(m["mean_rating"]) * int(m["reviews"])
        by_store = defaultdict(list)
        for (st, qq), (n, tot) in q.items():
            by_store[st].append(f"{qq} {tot/n:.1f} ({n})")
        for st, vals in by_store.items():
            L.append(f"\nQuarterly mean rating of written reviews, {st}: " + "; ".join(vals) + ".")
        # themes
        def top(col, k=7):
            rs = [t for t in themes if t["app"] == app and t["store"] == "all" and t["basis"] == "recent_sample" and t[col] != ""]
            rs.sort(key=lambda t: -float(t[col]))
            return ", ".join(f"{t['theme']} {float(t[col])*100:.0f} %" for t in rs[:k])
        n_low = next(t["reviews_1_2_star"] for t in themes if t["app"] == app and t["store"] == "all" and t["basis"] == "recent_sample")
        n_high = next(t["reviews_4_5_star"] for t in themes if t["app"] == app and t["store"] == "all" and t["basis"] == "recent_sample")
        L.append(f"\nThemes in 1-2 star reviews (n={n_low}, all storefronts, recent sample): {top('share_within_1_2_star')}.")
        L.append(f"\nThemes in 4-5 star reviews (n={n_high}): {top('share_within_4_5_star')}.")
        fv = [v for v in versions if v["app"] == app and v["backlash_flag"] == "1"]
        if fv:
            L.append("\nVersions rated well below the app's own average: " + "; ".join(
                f"{'iOS' if v['store']=='appstore' else 'Play'}-{v['country'].upper()} v{v['version']} ({v['first_review']} to {v['last_review']}): {v['reviews']} reviews, mean {v['mean_rating']}, {float(v['share_1_2_star'])*100:.0f} % 1-2 star"
                for v in fv) + ".")
        fb = [b for b in bursts if b["app"] == app]
        if fb:
            L.append("\nFive-star burst days: " + "; ".join(
                f"{b['date']} {'iOS' if b['store']=='appstore' else 'Play'}-{b['country'].upper()}: {b['reviews']} reviews, {b['five_star']} five-star ({b['ratio_to_average_day']}x an average day)" for b in fb) + ".")
        gp = [s for s in stats if s["app"] == app and s["store"] == "googleplay"]
        if gp:
            g = gp[0]
            L.append(f"\nGoogle Play developer replies (recent sample): {float(g['reply_share'])*100:.0f} % of reviews, {float(g['reply_share_1_2_star'] or 0)*100:.0f} % of 1-2 star reviews, "
                     f"{float(g['reply_share_last_12m'] or 0)*100:.0f} % in the last 12 months; median delay {g['median_reply_delay_days'] or 'n/a'} days.")
        cm = [x for x in comp if x["app"] == app and x["store"] == "all"][:8]
        if cm:
            L.append("\nNames mentioned in reviews (reviews; came from / leaving for): " + "; ".join(
                f"{x['competitor']} {x['reviews_mentioning']} ({x['from_competitor']}/{x['to_competitor']})" for x in cm) + ".")
        for head, key in (("Most praised", "praised"), ("Most common complaints", "complaints"), ("Requested features", "requests"), ("Notable incidents", "incidents")):
            L.append(f"\n**{head}**\n")
            for i, x in enumerate(ins[key], 1):
                L.append(f"{i}. {x}")
        L.append(f"\n**Recent trend.** {ins['trend']}")
        L.append(f"\n**Developer responsiveness.** {ins['responsiveness']}")
        L.append("\n**Verbatim quotes**\n")
        order = ["praise", "complaint", "request", "incident", "switching", "inorganic", "developer_reply"]
        for kind in order:
            qs = [x for x in quotes if x["app"] == app and x["kind"] == kind]
            for x in qs:
                st = ("App Store " if x["store"] == "appstore" else "Google Play ") + x["country"].upper()
                who = "developer reply" if kind == "developer_reply" else f"{x['stars']} stars"
                L.append(f"- [{kind}: {x['topic']}] \"{x['quote']}\" - {st}, {x['date']}, {who}")
    path = os.path.join(OUT_DIR, "app_dossiers_programs_brand.md")
    with open(path, "w", encoding="utf-8") as f:
        f.write(re.sub(r"(\d) %", r"\1%", "\n".join(L)) + "\n")
    print(path, f"{os.path.getsize(path)/1000:.0f} kB", sum(len(x.split()) for x in L), "words")


if __name__ == "__main__":
    main()
