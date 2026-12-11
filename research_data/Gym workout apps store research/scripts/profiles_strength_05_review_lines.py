#!/usr/bin/env python3
"""Strength-tracker profiles (notes 18): turn the review-mining job's tables
(DATA/reviews/trackers/*.csv, notes 14, store reviews collected 11 Dec 2026)
into the review passages of strength_trackers_dossiers.md and of notes 18:

  review_lines.json     one "Recent written reviews" block per deep-profile app
  review_table.md       cross-app table (Part 5 of the dossier file)
  review_crossapp.md    cross-app readings under that table
  review_blist.json     one bullet each for the three brief-profile apps the review job covers
  review_notes.json     the sentences used in notes 18
  review_keys.json      the individual figures quoted elsewhere in the dossier file
  review_checks.txt     phrases of the review job's own write-up that the hand-condensed
                        INCIDENTS texts rely on, each marked FOUND or MISSING

Nothing is fetched and no review text is opened: every number is read from the
review job's tables at run time, so the passages can be regenerated when those
tables change.  Shares are recomputed from the counts in the tables.

Usage: python3 profiles_strength_05_review_lines.py <out_dir>
"""
import csv
import datetime as dt
from decimal import Decimal, ROUND_HALF_UP
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REV = os.path.normpath(os.path.join(HERE, "..", "reviews", "trackers"))

A_LIST = ["Strong", "Hevy", "JEFIT", "Liftoff", "Lyfta", "RepCount", "Setgraph", "Boostcamp", "StrongLifts 5x5",
          "FitNotes", "Symmetry", "Alpha Progression", "StrengthLog", "MacroFactor Workouts"]
BG = "Gym Workout Tracker & Fitness (BG.Studio)"
B_LIST = ["Stronger", "Gym WP", BG]
SHORT = {BG: "Gym Workout Tracker & Fitness (BG.Studio, Android)", "Stronger": "Stronger - Gym Workout Planner"}
NICK = {BG: "BG.Studio's tracker", "StrongLifts 5x5": "StrongLifts"}

THEME = {
    "pricing_paywall": "price or paywall", "billing_cancel_refund": "billing, cancellation or refund", "ads": "ads",
    "bugs_crashes": "bugs or crashes", "data_loss_sync": "data loss or sync", "export_import": "export or import",
    "logging_ux_speed": "logging experience", "exercise_library": "exercise library", "programs_plans": "programs or plans",
    "progress_analytics": "progress charts", "ai_recommendations": "AI or recommendations", "wearables": "watch or wearables",
    "integrations_health": "health integrations", "social_community": "social features", "coaching_human": "human coaching",
    "motivation_results": "motivation or results", "content_quality": "content quality", "customer_support": "customer support",
    "account_login": "account or login", "performance_battery": "performance or battery", "feature_requests": "feature requests",
    "updates_redesign": "updates or redesign", "offline": "offline use", "timers_tools": "timers and tools",
    "nutrition": "nutrition", "beginners": "beginner guidance",
}
FEATURE = {
    "cheaper_or_more_free_features": "cheaper or more free features", "programs_templates_library": "a program or template library",
    "equipment_variants_unilateral": "equipment variants or unilateral logging", "custom_or_more_exercises": "more or custom exercises",
    "rest_timer": "a rest timer", "watch_app (Apple Watch / Wear OS / other watch)": "a watch app",
    "exercise_videos_instructions": "exercise videos or instructions", "charts_stats_analytics": "charts and statistics",
    "folders_search_organisation": "folders and search", "cardio_tracking": "cardio tracking", "social_sharing_friends": "social features",
    "reorder_edit_workouts": "reordering and editing workouts", "notes_per_exercise_or_set": "notes per exercise or set",
    "nutrition_tracking": "nutrition tracking", "supersets_circuits_dropsets": "supersets, circuits and drop sets",
    "timed_or_duration_exercises": "timed exercises", "ai_coach_or_generated_workouts": "an AI coach or generated workouts",
    "lifetime_or_one_time_purchase": "a lifetime or one-time purchase", "export_backup": "export or backup",
    "auto_progression_suggestions": "automatic progression suggestions", "import_from_other_app": "import from another app",
}
OTHER = {"Notes app / notebook / paper": "a notes app or paper", "Spreadsheet (Excel / Google Sheets)": "spreadsheets",
         "Bodybuilding.com / BodySpace": "Bodybuilding.com", "ChatGPT / AI chatbot": "an AI chatbot"}
SIGNAL = {
    "paywall_complaint": "paywall complaints", "too_expensive": "'too expensive' statements", "billing_dispute": "billing disputes",
    "data_loss_incident": "reports of lost data", "update_broke": "reports that an update broke something", "redesign_backlash": "redesign backlash",
    "watch_problem": "watch problems", "free_tier_praise": "praise for the free tier", "worth_the_money": "'worth the money' statements",
    "lifetime_or_one_time_mention": "mentions of a lifetime or one-time purchase", "anti_subscription": "objections to subscriptions",
    "ads_complaint": "complaints about ads",
}

# Dated incidents: condensed by hand from the review job's own per-app write-up
# (DATA/reviews/trackers/app_dossiers_trackers.md, "Trend" and "Incidents" blocks).  Month counts and
# averages were re-checked against reviews_by_month_trackers.csv; what reviewers said is that job's
# reading of the review texts, which this script does not open.  CHECKS lists the phrases of that
# write-up each text relies on; main() reports any that have disappeared from it.
INCIDENTS = {
    "Strong": "version 6 reached Android in February-March 2025 (187 reviews in two months against about 20 a month before; 39 of March's 131 are "
              "1-2-star complaints about the update, log-in or lost data) and drew lag and rest-timer complaints on iOS in May-June 2025; the newest "
              "reviews of the Wear OS app (November 2026) are positive",
    "Hevy": "six 1-2-star reviews between 2 and 8 Dec 2026 object to a new requirement to consent to health-data processing; low-star reviewers also "
            "say the Discovery feed cannot be turned off; 49 US reviews in November-December 2026 name an AI assistant (26 of the 500 newest App Store "
            "reviews), and the Hevy reviews that name one average 4.7 stars",
    "JEFIT": "App Store monthly averages of 2.26-2.71 in May-July 2025 after the redesign (versions 14.2.0 to 15.0.3); in 2026 reviewers mention pop-ups "
             "for the adaptive AI plans, and one October 2026 review says that switching to an AI plan erased years of routines",
    "Liftoff": "2024 reviews describe the app as free, with Pro unlockable through in-app currency; from mid-2026 low-star reviews describe a paywall "
               "after a long onboarding questionnaire and a seven-day trial that converts to a $79.99 annual charge (10 low-star trial or charge reviews on "
               "the App Store in June 2026 alone); the December 2026 interface update (2.18.x) is called a downgrade in the newest reviews of both stores; "
               "39% of its Google Play reviews are five-star reviews of three words or fewer, which lifts that store's average",
    "Lyfta": "since mid-2026 low-star reviews say the app asks for a questionnaire, an account and a trial before anything can be used; the Google "
             "Play monthly average drifted from about 4.45 (January-March 2026) to 4.0-4.2 (June-November 2026); App Store volume is thin (about 11 "
             "reviews a month since September 2026)",
    "RepCount": "no large incident; two Google Play reviews in early December 2026 report entries disappearing after the latest update",
    "Setgraph": "low-star reviewers say logging itself stops after a trial or a set limit ('pay to log'); Android reviews from November 2025 to January "
                "2026 complain about ads (the Play listing declares none on 11 Dec 2026); Android version 2.0.0, first reviewed in May 2026, averages 2.30 "
                "on 10 reviews; samples are small",
    "Boostcamp": "reviewers report personal records moving behind the paywall for free users in November 2026, the month in which others thank the "
                 "developer for making the rest timer free again; the Google Play monthly average rose from 2.9-3.5 (January-May 2026) to 3.7-4.4 "
                 "(June-November 2026)",
    "StrongLifts 5x5": "subscription-only on Android from August 2025 (version 4.0) and on iOS from version 4.1.x (January 2026), when the App Store "
                       "monthly average fell from 4.0-4.5 (September-November 2025) to 2.72; reviewers say earlier one-time 'Power Pack' purchases are no "
                       "longer honoured; a log-in requirement in May 2026 brought reports of users locked out of years of data (76 App Store reviews "
                       "that month, average 1.99)",
    "FitNotes": "none",
    "Symmetry": "41% of its App Store reviews are in Spanish or Portuguese and the median Google Play review has three words, so English keyword themes "
                "under-count; Google Play volume swings between about 200 reviews a month (February-March and November 2026) and 13-16 (July-August "
                "2026), and 17 February 2026 alone has 22 five-star reviews of three words or fewer; the 12 App Store reviews of December 2026 average "
                "2.83 and several say the trial screen cannot be closed",
    "Alpha Progression": "one dip, September 2025 on Google Play (4.09 on 46 reviews against 4.7-4.8 in other months)",
    "StrengthLog": "the version 9.0 redesign pulled September 2026 down to 3.46 on the App Store and 3.62 on Google Play (13 reviews each); reviewers "
                   "date the five-template limit for free users to October 2026",
    "MacroFactor Workouts": "385 reviews in the launch month (January 2026) at about 4.3; monthly averages of 3.3-3.7 in April-May 2026 on 9-21 reviews",
    "Stronger": "reviewers date a hard paywall to December 2025-January 2026 (Google Play, January 2026: 71 reviews averaging 2.51), describe an "
                "unskippable questionnaire that leads to a paid plan, and several say they arrived from TikTok",
    "Gym WP": "reviewers report that since October 2025 the free iOS version no longer runs saved workouts",
    BG: "October 2026 alone brought 730 reviews, 128 of them 1-2-star reviews about ads; reviewers treat it as an ad-funded workout app, not a tracker",
}
CHECKS = {
    "Strong": ["187 reviews in two months", "39 of its 131 reviews", "lag and changed rest timers", "Wear OS watch app released"],
    "Hevy": ["requires consent to health-data processing", "6 reviews between 2 and 8 December", "26 of the 500 newest App Store reviews",
             "feed cannot be turned off", "49 US reviews in November-December 2026", "average 4.7 stars"],
    "JEFIT": ["averages of 2.26-2.71 for three months", "adaptive AI plans and pop-ups", "erased years of routines"],
    "Liftoff": ["Pro unlockable by in-app currency", "10 low-star trial / charge reviews in June 2026", "interface update called a downgrade",
                "paywall after a long onboarding questionnaire", "converts to a $79.99 annual charge",
                "39% of all reviews are five stars with three words or fewer"],
    "Lyfta": ["from about 4.45 (January-March 2026) to 4.0-4.2 (June-November 2026)", "about 11 reviews a month",
              "asks for a questionnaire, an account and a trial before anything can be used"],
    "RepCount": ["two Google Play reviews in early December 2026 report entries disappearing"],
    "Setgraph": ["ads added", "averages 2.30 (n=10)", "Logging itself stops after a trial or a set limit"],
    "Boostcamp": ["records / PRs paywalled for free users", "rest timer free again", "from 2.9-3.5 (January-May 2026) to 3.7-4.4 (June-November 2026)"],
    "StrongLifts 5x5": ["August 2025 (Android v4.0): subscription-only model", "January 2026 (iOS v4.1.x)", "to 2.72 (January 2026)",
                        "log-in required", "76 App Store reviews that month, average 1.99", "lifetime purchases no longer honoured"],
    "Symmetry": ["41% of the App Store reviews are in Spanish or Portuguese", "median Google Play review has 3 words",
                 "22 five-star reviews of three words or fewer", "12 reviews, average 2.83", "trial screen cannot be closed"],
    "Alpha Progression": ["monthly average 4.09 (n=46)"],
    "StrengthLog": ["September averages 3.46 on the App Store (n=13) and 3.62 on Google Play (n=13)", "limited to five"],
    "MacroFactor Workouts": ["385 reviews in January", "monthly averages 3.3-3.7 on 9-21 reviews"],
    "Stronger": ["hard paywall", "71 reviews at 2.51", "arriving from TikTok", "unskippable questionnaire"],
    "Segment (note 14)": ["JEFIT, Stronger and Symmetry draw complaints about AI pop-ups"],
    "Gym WP": ["free version no longer runs saved workouts"],
    BG: ["730 reviews in the month", "128 of them are 1-2 star reviews about ads", "ad-funded workout app"],
}
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
MIN_LOW = 20  # fewer 1-2-star reviews than this: themes are not ranked


def rows(name):
    with open(os.path.join(REV, name), encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def day(s):
    d = dt.datetime.strptime(s, "%Y-%m-%d")
    return f"{d.day} {MONTHS[d.month - 1]} {d.year}"


def month(s):
    y, m = s.split("-")
    return f"{MONTHS[int(m) - 1]} {y}"


def f2(x):
    """Two decimals, halves rounded up (the store tables carry three decimals, e.g. 4.645 -> 4.65)."""
    return str(Decimal(str(x)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def share(hits, n):
    """Percentage recomputed from the counts, so that the tables' own rounding is not rounded again."""
    return 100.0 * int(float(hits)) / int(float(n))


def truthy(x):
    return str(x).strip().lower() == "true"


def nint(x):
    return int(float(x))


def join_and(items):
    items = list(items)
    return items[0] if len(items) == 1 else ", ".join(items[:-1]) + " and " + items[-1]


STATS = {(r["app"], r["store"]): r for r in rows("review_stats_trackers.csv") if r["country"] == "us"}
THEMES = {}
for _r in rows("theme_matrix_trackers.csv"):
    if _r["country"] == "us" and _r["store"] in ("app_store", "google_play"):
        THEMES.setdefault((_r["app"], _r["store"]), []).append(_r)
FLOWS = [r for r in rows("switching_flows_trackers.csv") if r["store"] == "all_stores"]
SIG = rows("segment_signals_trackers.csv")
SIG_ALL = {(r["store"], r["signal"]): share(r["hits_core"], r["n_reviews_core"]) for r in SIG if r["app"] == "ALL APPS"}
MENTIONS = [r for r in rows("competitor_mentions_trackers.csv") if r["store"] == "all_stores"]
REQUESTS = [r for r in rows("feature_requests_trackers.csv") if r["app"] == "ALL APPS"]
BYMONTH = {(r["app"], r["store"], r["country"], r["month"]): r for r in rows("reviews_by_month_trackers.csv")}


# Store averages: the datasets behind the dossier's snapshot tables (via strength_trackers_comparison.csv), so that one
# file does not show two roundings of the same store figure; the review job's own reading is the fallback.
STORE_AVG = {}
_comp = os.path.normpath(os.path.join(HERE, "..", "profiles", "strength_trackers_comparison.csv"))
if os.path.exists(_comp):
    for _r in csv.DictReader(open(_comp, encoding="utf-8", newline="")):
        if _r.get("ios_app_id") and _r.get("ios_us_rating"):
            STORE_AVG[("app_store", _r["ios_app_id"])] = _r["ios_us_rating"]
        if _r.get("gp_app_id") and _r.get("gp_score"):
            STORE_AVG[("google_play", _r["gp_app_id"])] = _r["gp_score"]


def savg(s):
    """Store-reported average rating of the listing behind one review_stats row, two decimals."""
    return f2(STORE_AVG.get((s["store"], str(s["app_id"])), s["store_avg_rating_alltime"]))


def a12(app, store):
    return f2(STATS[(app, store)]["avg_last_12m"])


def a90(app, store):
    return f2(STATS[(app, store)]["avg_last_90d"])


def store_avg(app, store):
    return savg(STATS[(app, store)])


def vol(app, store):
    return f'{float(STATS[(app, store)]["reviews_per_month_last_90d"]):.0f}'


def twelve_months(s):
    """(text, short): written-review average of the last 12 months; short=True when the sample starts later."""
    n = nint(s["n_last_12m"])
    if truthy(s["sample_covers_12m"]):
        return f'{f2(s["avg_last_12m"])} (n={n:,})', False
    return f'{f2(s["avg_last_12m"])} (n={n:,}, all written since {day(s["recent_first_date"])})', True


def ranked_themes(app, store):
    """Themes of one listing ordered by their share among 1-2-star reviews, or None when there are too few such reviews."""
    t = THEMES.get((app, store))
    if not t or int(t[0]["n_1_2_star"]) < MIN_LOW:
        return None
    return sorted(t, key=lambda r: -int(r["hits_1_2_star"]))


def low_share(app, store, theme):
    t = [r for r in THEMES[(app, store)] if r["theme"] == theme][0]
    return share(t["hits_1_2_star"], t["n_1_2_star"])


def low_themes(app, store):
    t = THEMES.get((app, store))
    if not t:
        return None
    n = int(t[0]["n_1_2_star"])
    top = ranked_themes(app, store)
    if top is None:
        return f"too few 1-2-star reviews in the sample to rank themes (n={n})"
    return ", ".join(f'{THEME[r["theme"]]} {share(r["hits_1_2_star"], n):.0f}%' for r in top[:4]) + f" (n={n})"


def low_points(s):
    """Flagged versions and months dated 2025 or 2026 (at most two of each)."""
    out = []
    for m in re.finditer(r"([^;()]+?) \(n=(\d+), avg=([\d.]+), (\d{4}-\d{2})\)", s.get("lowest_rated_versions_flagged") or ""):
        v, n, avg, ym = m.group(1).strip(), int(m.group(2)), float(m.group(3)), m.group(4)
        if ym >= "2025-01":
            out.append(f"version {v} ({month(ym)}, {n} reviews, average {avg:.2f})")
    out = out[:2]
    dips = []
    for m in re.finditer(r"(\d{4}-\d{2}) \(n=(\d+), avg=([\d.]+)\)", s.get("dip_months_flagged") or ""):
        ym, n, avg = m.group(1), int(m.group(2)), float(m.group(3))
        if ym >= "2025-01":
            dips.append((n, f"the month of {month(ym)} ({n} reviews, average {avg:.2f})"))
    return out + [x[1] for x in sorted(dips, key=lambda x: -x[0])[:2]]


def switching(app):
    out = []
    outbound = sorted([r for r in FLOWS if r["from_app"] == app and int(r["n_total"]) >= 2], key=lambda r: -int(r["n_total"]))[:3]
    inbound = sorted([r for r in FLOWS if r["to_app"] == app and int(r["n_total"]) >= 2], key=lambda r: -int(r["n_total"]))[:4]
    if inbound:
        out.append("towards it from " + ", ".join(f'{OTHER.get(r["from_app"], r["from_app"])} ({r["n_total"]})' for r in inbound))
    if outbound:
        out.append("away from it to " + ", ".join(f'{OTHER.get(r["to_app"], r["to_app"])} ({r["n_total"]})' for r in outbound))
    return "; ".join(out) if out else "fewer than two statements for any pair"


def signals(app):
    """Signals at least 1.75 times the 17-app rate, in at least 2% of the app's reviews and at least 8 reviews; top three by ratio."""
    out = []
    for r in SIG:
        if r["app"] != app or r["signal"] not in SIGNAL:
            continue
        pct, base, hits = share(r["hits_core"], r["n_reviews_core"]), SIG_ALL[(r["store"], r["signal"])], int(r["hits_core"])
        if pct >= 2.0 and hits >= 8 and base > 0 and pct / base >= 1.75:
            store = "App Store" if r["store"] == "app_store" else "Google Play"
            out.append((pct / base, f'{SIGNAL[r["signal"]]} in {pct:.1f}% of {store} reviews (rate {base:.1f}%)'))
    return [x[1] for x in sorted(out, key=lambda x: -x[0])[:3]]


def paragraph(app):
    """Markdown block (heading line plus bullets) for one deep-profile app."""
    ios, gp = STATS.get((app, "app_store")), STATS.get((app, "google_play"))
    parts = []
    for s, label in ((ios, "US App Store"), (gp, "Google Play US")):
        if s:
            txt, short = twelve_months(s)
            if short:  # the collected sample is younger than 12 months (App Store feed: at most 500 reviews)
                txt = txt.replace(")", "; the collected sample does not reach back further)")
            parts.append(f'{label} {txt} against {"" if parts else "a store average of "}{savg(s)}')
    out = ["**Recent written reviews** [S, review-mining job tables, store reviews collected 11 Dec 2026; how to read them: Part 5].", "",
           "- Average, last 12 months: " + "; ".join(parts) + "."]
    th = []
    for store, label in (("app_store", "App Store"), ("google_play", "Google Play")):
        t = low_themes(app, store)
        if t:
            th.append(f"{label}, {t}")
    out.append("- Most-mentioned themes in 1-2-star reviews: " + "; ".join(th) + ".")
    sg = signals(app)
    if sg:
        out.append("- Signals well above the 17-app rate: " + "; ".join(sg) + ".")
    lp = []
    for s, label in ((ios, "App Store"), (gp, "Google Play")):
        if s:
            x = low_points(s)
            if x:
                lp.append(f"{label}, " + ", ".join(x))
    out.append(("- Low points flagged in 2025-2026: " + "; ".join(lp) + ".") if lp else "- Low points: no version or month in 2025-2026 is flagged.")
    out.append("- Switching statements (number of reviews, all stores): " + switching(app) + ".")
    out.append("- Incidents and complaints in the reviews (the review job's reading: note 14 and `DATA/reviews/trackers/app_dossiers_trackers.md`): "
               + INCIDENTS[app] + ".")
    return "\n".join(out)


def blist_bullets():
    """One bullet for each brief-profile app that the review job covers."""
    src = "[S, review-mining job tables and its reading of the reviews, `DATA/reviews/trackers/`; how to read them: Part 5]"
    out = {}
    out["Stronger"] = (
        f"- Reviews {src}: written reviews of the last 12 months average {a12('Stronger', 'app_store')} on the US App Store "
        f"(n={nint(STATS[('Stronger', 'app_store')]['n_last_12m'])}) and {a12('Stronger', 'google_play')} on Google Play US "
        f"(n={nint(STATS[('Stronger', 'google_play')]['n_last_12m'])}), against store averages of {store_avg('Stronger', 'app_store')} and "
        f"{store_avg('Stronger', 'google_play')}; price or paywall is mentioned in {low_share('Stronger', 'app_store', 'pricing_paywall'):.0f}% and "
        f"{low_share('Stronger', 'google_play', 'pricing_paywall'):.0f}% of 1-2-star reviews; {INCIDENTS['Stronger']}.")
    out["Gym WP"] = (
        f"- Reviews {src}: written reviews of the last 12 months average {a12('Gym WP', 'google_play')} on Google Play US "
        f"(n={nint(STATS[('Gym WP', 'google_play')]['n_last_12m'])}) and {a12('Gym WP', 'app_store')} on the US App Store "
        f"(n={nint(STATS[('Gym WP', 'app_store')]['n_last_12m'])}), against {store_avg('Gym WP', 'google_play')} and {store_avg('Gym WP', 'app_store')}; "
        f"price or paywall is mentioned in {low_share('Gym WP', 'google_play', 'pricing_paywall'):.0f}% of 1-2-star Google Play reviews and the "
        f"developer replies to {float(STATS[('Gym WP', 'google_play')]['dev_reply_share_1_2_star_pct']):.0f}% of them; {INCIDENTS['Gym WP']}.")
    s = STATS[(BG, "google_play")]
    top = ranked_themes(BG, "google_play")[0]
    lead_txt = "ads are" if top["theme"] == "ads" else THEME[top["theme"]] + " is"
    out[BG] = (
        f"- Reviews {src}: the {nint(s['n_last_12m']):,} written US reviews collected (all since {day(s['recent_first_date'])}) average "
        f"{f2(s['avg_last_12m'])} against a store average of {savg(s)}; {lead_txt} the leading theme in 1-2-star "
        f"reviews ({share(top['hits_1_2_star'], top['n_1_2_star']):.0f}% of {top['n_1_2_star']}); "
        f"{float(s['pct_5star_3_words_or_fewer']):.0f}% of the reviews are five-star reviews of three words or fewer; {INCIDENTS[BG]}.")
    return out


def table():
    head = ("| App | App Store US, last 12 months: average of written reviews (n) | App Store US, last 90 days (n) | App Store US store average | "
            "Google Play US, last 12 months (n) | Google Play US, last 90 days (n) | Google Play store average | "
            "Written reviews a month, last 90 days: App Store US / Play US | Play: 1-2-star reviews with a developer reply |\n|---|---|---|---|---|---|---|---|---|\n")
    out = [head]
    for app in A_LIST + B_LIST:
        ios, gp = STATS.get((app, "app_store")), STATS.get((app, "google_play"))
        cells = [SHORT.get(app, app)]
        for s in (ios, gp):
            if s is None:
                cells += ["no app", "no app", "n/a"]
                continue
            txt, short = twelve_months(s)
            cells.append(txt + (" †" if short else ""))
            if truthy(s["sample_covers_90d"]) and s["avg_last_90d"]:
                cells.append(f'{f2(s["avg_last_90d"])} (n={nint(s["n_last_90d"]):,})')
            else:
                cells.append("same reviews †")
            cells.append(savg(s))
        cells.append(" / ".join("n/a" if s is None else vol(s["app"], s["store"]) for s in (ios, gp)))
        cells.append("n/a" if gp is None or gp["dev_reply_share_1_2_star_pct"] == "" else f'{float(gp["dev_reply_share_1_2_star_pct"]):.0f}%')
        out.append("| " + " | ".join(cells) + " |\n")
    return "".join(out)


def crossapp():
    """Cross-app readings; returns (markdown bullets, dict of the figures reused in the notes)."""
    k = {}
    b = []
    b.append(f"- **Healthy.** FitNotes (written average {a12('FitNotes', 'google_play')}, store average {store_avg('FitNotes', 'google_play')}), "
             f"Hevy ({a12('Hevy', 'app_store')} on the US App Store, {a12('Hevy', 'google_play')} on Play), RepCount on iOS ({a12('RepCount', 'app_store')}), "
             f"Alpha Progression ({a12('Alpha Progression', 'app_store')} and {a12('Alpha Progression', 'google_play')}) and Symmetry on Android "
             f"({a12('Symmetry', 'google_play')}).")
    b.append(f"- **Slipping.** StrongLifts ({a12('StrongLifts 5x5', 'app_store')} on iOS and {a12('StrongLifts 5x5', 'google_play')} on Play over 12 months; "
             f"{a90('StrongLifts 5x5', 'app_store')} and {a90('StrongLifts 5x5', 'google_play')} in the last 90 days), Stronger ({a12('Stronger', 'app_store')} and "
             f"{a12('Stronger', 'google_play')}), Boostcamp on iOS ({a12('Boostcamp', 'app_store')}; {a90('Boostcamp', 'app_store')} in the last 90 days), "
             f"JEFIT on iOS ({a12('JEFIT', 'app_store')}) and Strong ({a12('Strong', 'app_store')} and {a12('Strong', 'google_play')}).")
    b.append(f"- **Review volume tracks momentum.** Written reviews a month over the last 90 days: Hevy {vol('Hevy', 'app_store')} on the US App Store and "
             f"{vol('Hevy', 'google_play')} on Play; BG.Studio's Android tracker {vol(BG, 'google_play')}; Liftoff {vol('Liftoff', 'app_store')} and "
             f"{vol('Liftoff', 'google_play')}; Symmetry {vol('Symmetry', 'app_store')} and {vol('Symmetry', 'google_play')}; StrongLifts "
             f"{vol('StrongLifts 5x5', 'app_store')} and {vol('StrongLifts 5x5', 'google_play')} "
             f"({float(STATS[('StrongLifts 5x5', 'app_store')]['pct_1']):.0f}% and {float(STATS[('StrongLifts 5x5', 'google_play')]['pct_1']):.0f}% of its recent "
             f"reviews are one-star); Strong {vol('Strong', 'app_store')} and {vol('Strong', 'google_play')}.")

    # leading low-star themes on the listings of the deep-profile apps
    ranked = {(a, s): ranked_themes(a, s) for a in A_LIST for s in ("app_store", "google_play")}
    ranked = {key: v for key, v in ranked.items() if v}
    price_top = [key for key, v in ranked.items() if v[0]["theme"] == "pricing_paywall"]
    k["listings_ranked"], k["price_top_listings"], k["price_top_apps"] = len(ranked), len(price_top), len({a for a, _ in price_top})

    def where(theme):
        """'App on both stores / on iOS / on Play' for listings with the theme among the four most mentioned."""
        both, ios_only, gp_only = [], [], []
        for a in A_LIST:
            hit = {s for s in ("app_store", "google_play") if (a, s) in ranked and theme in [r["theme"] for r in ranked[(a, s)][:4]]}
            name = NICK.get(a, a)
            if len(hit) == 2:
                both.append(name)
            elif hit == {"app_store"}:
                ios_only.append(name)
            elif hit == {"google_play"}:
                gp_only.append(name)
        parts = []
        if both:
            parts.append(join_and(both) + " on both stores")
        if ios_only:
            parts.append(join_and(ios_only) + " on iOS")
        if gp_only:
            parts.append(join_and(gp_only) + " on Play")
        return "; ".join(parts)

    b.append(f"- **Price or paywall is the leading low-star theme** on {k['price_top_listings']} of the {k['listings_ranked']} deep-profile listings that "
             f"have at least {MIN_LOW} low-star reviews, covering {k['price_top_apps']} of the 14 apps [`theme_matrix_trackers.csv`]. Billing, cancellation or "
             f"refund is among the four most-mentioned themes for {where('billing_cancel_refund')}.")
    k["jefit_redesign_ios"] = f"{low_share('JEFIT', 'app_store', 'updates_redesign'):.0f}"
    k["jefit_redesign_gp"] = f"{low_share('JEFIT', 'google_play', 'updates_redesign'):.0f}"
    mar = BYMONTH[("Strong", "google_play", "us", "2025-03")]
    before = [int(BYMONTH[("Strong", "google_play", "us", m)]["n_reviews"]) for m in ("2024-10", "2024-11", "2024-12", "2025-01")]
    jefit_leads = all(ranked.get(("JEFIT", st)) and ranked[("JEFIT", st)][0]["theme"] == "updates_redesign" for st in ("app_store", "google_play"))
    jefit_txt = (f"\"Updates or redesign\" leads JEFIT's low-star reviews on both stores ({k['jefit_redesign_ios']}% on iOS, {k['jefit_redesign_gp']}% on Play)"
                 if jefit_leads else
                 f"\"Updates or redesign\" is mentioned in {k['jefit_redesign_ios']}% of JEFIT's low-star reviews on iOS and {k['jefit_redesign_gp']}% on Play")
    b.append(f"- **Redesigns are the main self-inflicted wound.** {jefit_txt} and is among the four most-mentioned themes for {where('updates_redesign')}. "
             f"Strong's Android rollout of version 6 produced {mar['n_reviews']} written US reviews in March 2025 averaging {f2(mar['avg_rating'])}, against "
             f"about {sum(before) / len(before):.0f} a month in the four months before [`reviews_by_month_trackers.csv`].")

    flows = sorted(FLOWS, key=lambda r: -int(r["n_total"]))
    to_hevy = [r for r in flows if r["to_app"] == "Hevy"][:7]
    other = [r for r in flows if r["to_app"] != "Hevy"][0]
    k["strong_to_hevy"] = [r["n_total"] for r in flows if r["from_app"] == "Strong" and r["to_app"] == "Hevy"][0]
    k["jefit_to_hevy"] = [r["n_total"] for r in flows if r["from_app"] == "JEFIT" and r["to_app"] == "Hevy"][0]
    k["stronglifts_to_hevy"] = [r["n_total"] for r in flows if r["from_app"] == "StrongLifts 5x5" and r["to_app"] == "Hevy"][0]
    b.append("- **Hevy is where switchers go.** " + ", ".join(f'{OTHER.get(r["from_app"], NICK.get(r["from_app"], r["from_app"]))} to Hevy {r["n_total"]} reviews'
                                                             if i == 0 else f'{OTHER.get(r["from_app"], NICK.get(r["from_app"], r["from_app"]))} to Hevy {r["n_total"]}'
                                                             for i, r in enumerate(to_hevy)).replace("a notes app", "A notes app", 0)
             + f'. The largest flow that does not end at Hevy is {OTHER.get(other["from_app"], other["from_app"])} to '
             f'{OTHER.get(other["to_app"], other["to_app"])} ({other["n_total"]}) [`switching_flows_trackers.csv`].')

    allm = {r["competitor_named"]: r for r in MENTIONS if r["reviewed_app"] == "ALL APPS"}
    hevy_ai = [r for r in MENTIONS if r["reviewed_app"] == "Hevy" and r["competitor_named"] == "ChatGPT / AI chatbot"][0]
    notes_r, sheet_r, ai_r = allm["Notes app / notebook / paper"], allm["Spreadsheet (Excel / Google Sheets)"], allm["ChatGPT / AI chatbot"]
    k.update(notes_n=notes_r["n_reviews_naming_it"], sheet_n=sheet_r["n_reviews_naming_it"], corpus=f'{int(notes_r["n_reviews_in_scope"]):,}',
             ai_n=ai_r["n_reviews_naming_it"], hevy_ai_n=hevy_ai["n_reviews_naming_it"], hevy_ai_avg=f2(hevy_ai["avg_rating_of_mentioning_reviews"]))
    b.append(f"- **The most-named alternative is not an app.** A notes app, notebook or paper is named in {k['notes_n']} of {k['corpus']} reviews "
             f"({float(notes_r['per_1000_reviews']):.1f} per 1,000) and a spreadsheet in {k['sheet_n']} ({float(sheet_r['per_1000_reviews']):.1f} per 1,000); "
             f"Hevy is named in {allm['Hevy']['n_reviews_naming_it']} reviews of other apps and Strong in {allm['Strong']['n_reviews_naming_it']}. An AI chatbot "
             f"is named in {k['ai_n']} reviews, {k['hevy_ai_n']} of them reviews of Hevy that average {k['hevy_ai_avg']} stars [`competitor_mentions_trackers.csv`].")

    both = sorted([r for r in REQUESTS if r["store"] == "both_stores"], key=lambda r: -int(r["n_reviews_requesting"]))
    req = {r["feature"]: r for r in both}
    ios_watch = [r for r in REQUESTS if r["store"] == "app_store" and r["feature"].startswith("watch_app")][0]
    k.update(req_scope=f'{int(both[0]["n_reviews_in_scope"]):,}', req_cue=f'{int(both[0]["n_reviews_with_any_request_cue"]):,}',
             req_top=[(FEATURE.get(r["feature"], r["feature"].replace("_", " ")), r["n_reviews_requesting"]) for r in both[:7]],
             req_auto=req["auto_progression_suggestions"]["n_reviews_requesting"], req_export=req["export_backup"]["n_reviews_requesting"],
             req_import=req["import_from_other_app"]["n_reviews_requesting"], req_lifetime=req["lifetime_or_one_time_purchase"]["n_reviews_requesting"])
    top = []
    for i, r in enumerate(both[:11]):
        t = f'{FEATURE.get(r["feature"], r["feature"].replace("_", " "))} {r["n_reviews_requesting"]}'
        if i == 0:
            t += f' reviews ({float(r["per_1000_reviews"]):.1f} per 1,000)'
        if r["feature"].startswith("watch_app"):
            t += f' ({float(ios_watch["per_1000_reviews"]):.1f} per 1,000 on the App Store)'
        top.append(t)
    b.append(f"- **What reviewers ask for** ({k['req_scope']} reviews in scope, {k['req_cue']} with a request cue) [`feature_requests_trackers.csv`]: "
             + "; ".join(top) + ". Further down: "
             + ", ".join(f"{FEATURE[f]} {req[f]['n_reviews_requesting']}" for f in sorted(
                 ("lifetime_or_one_time_purchase", "export_backup", "auto_progression_suggestions", "import_from_other_app"),
                 key=lambda f: -int(req[f]["n_reviews_requesting"]))) + ".")

    rep = sorted([(float(s["dev_reply_share_1_2_star_pct"]), NICK.get(a, a)) for (a, st), s in STATS.items()
                  if st == "google_play" and s["dev_reply_share_1_2_star_pct"] != ""], key=lambda x: -x[0])
    b.append("- **Developer replies to 1-2-star reviews on Google Play** [`review_stats_trackers.csv`]: " + ", ".join(f"{n} {p:.0f}%" for p, n in rep)
             + ". The App Store review feed does not carry developer replies.")

    short5 = sorted([(float(s["pct_5star_3_words_or_fewer"]), NICK.get(a, a)) for (a, st), s in STATS.items() if st == "google_play"], key=lambda x: -x[0])
    b.append("- **Very short five-star reviews lift some Android averages.** Share of the collected Google Play reviews that are five stars with three "
             "words or fewer [`review_stats_trackers.csv`]: " + ", ".join(f"{n} {p:.0f}%" for p, n in short5[:7]) + "; at the other end "
             + ", ".join(f"{n} {p:.0f}%" for p, n in short5[-4:]) + ". The tables do not show why; in-app rating prompts are one possible cause [I].")

    ads = [r for r in SIG if r["app"] == BG and r["store"] == "google_play" and r["signal"] == "ads_complaint"][0]
    b.append(f"- **Ads.** Complaints about ads appear in {share(ads['hits_core'], ads['n_reviews_core']):.1f}% of the reviews of BG.Studio's tracker, "
             f"against {SIG_ALL[('google_play', 'ads_complaint')]:.1f}% across the 17 apps on Google Play [`segment_signals_trackers.csv`].")
    return "\n".join(b) + "\n", k


def notes_sentences(k):
    """Sentences for notes 18 (numbers come from the same tables)."""
    n = {}
    n["key_finding"] = (
        "- **Recent written reviews separate the healthy from the slipping.** Twelve-month averages of written US reviews: Hevy "
        f"{a12('Hevy', 'app_store')} (App Store) and {a12('Hevy', 'google_play')} (Play), FitNotes {a12('FitNotes', 'google_play')}, RepCount "
        f"{a12('RepCount', 'app_store')} (App Store); Strong {a12('Strong', 'app_store')} and {a12('Strong', 'google_play')}, JEFIT "
        f"{a12('JEFIT', 'app_store')} (App Store), Boostcamp {a12('Boostcamp', 'app_store')} (App Store), StrongLifts {a12('StrongLifts 5x5', 'app_store')} "
        f"and {a12('StrongLifts 5x5', 'google_play')} after it became subscription-only. Reviews that describe a move to Hevy: {k['strong_to_hevy']} from "
        f"Strong, {k['jefit_to_hevy']} from JEFIT, {k['stronglifts_to_hevy']} from StrongLifts [S, computed by the review-mining job, `reviews/trackers/`].")
    wp = [r for r in SIG if r["app"] == "Strong" and r["store"] == "app_store" and r["signal"] == "watch_problem"][0]
    n["profiles"] = (
        "- **Recent written reviews** [S, computed by the review-mining job, `reviews/trackers/`; written reviews average at or below store ratings "
        f"for every app, so compare the gaps]. Price or paywall is the leading theme in 1-2-star reviews on {k['price_top_listings']} of {k['listings_ranked']} "
        f"listings. \"Updates or redesign\" is mentioned in {k['jefit_redesign_ios']}% of JEFIT's low-star App Store reviews and "
        f"{low_share('Strong', 'app_store', 'updates_redesign'):.0f}% of Strong's, where {share(wp['hits_core'], wp['n_reviews_core']):.1f}% of reviews mention a "
        f"watch problem (17-app rate {SIG_ALL[('app_store', 'watch_problem')]:.1f}%). Liftoff's low-star App Store reviews centre on price "
        f"({low_share('Liftoff', 'app_store', 'pricing_paywall'):.0f}%) and billing ({low_share('Liftoff', 'app_store', 'billing_cancel_refund'):.0f}%); "
        f"StrongLifts' on price ({low_share('StrongLifts 5x5', 'app_store', 'pricing_paywall'):.0f}% App Store, "
        f"{low_share('StrongLifts 5x5', 'google_play', 'pricing_paywall'):.0f}% Play). Reviewers date StrongLifts' move to subscription-only to August 2025 on "
        "Android and January 2026 on iOS, and Stronger's hard paywall to December 2025-January 2026 [the review job's reading, "
        "note 14].")
    top = k["req_top"]
    n["requests"] = (
        f"- What reviewers ask for across 17 trackers ({k['req_scope']} reviews): " + ", ".join(f"{name} {cnt}" for name, cnt in top)
        + f"; automatic progression {k['req_auto']}, export or backup {k['req_export']}. A notes app or paper is named in {k['notes_n']} reviews and "
        f"spreadsheets in {k['sheet_n']}, more than any rival app [S, computed by the review-mining job, `reviews/trackers/feature_requests_trackers.csv`, "
        "`competitor_mentions_trackers.csv`].")
    n["calibration"] = (
        f"- Store reviews rank automatic progression ({k['req_auto']} requests) far below free features, programs and exercise handling; gap 1 reflects "
        "enthusiast forums more than the average reviewer.")
    return n


TABLES_READ = ["review_stats_trackers.csv", "theme_matrix_trackers.csv", "switching_flows_trackers.csv", "segment_signals_trackers.csv",
               "competitor_mentions_trackers.csv", "feature_requests_trackers.csv", "reviews_by_month_trackers.csv"]


def tables_stamp():
    """Latest modification time of the review tables this script reads."""
    return max(os.path.getmtime(os.path.join(REV, f)) for f in TABLES_READ)


def check_incidents():
    """Report whether the phrases behind the hand-condensed incident texts are still in the review job's write-up."""
    note14 = os.path.normpath(os.path.join(HERE, "..", "..", "..", "research_notes", "Gym workout apps store research", "14_reviews_strength_trackers.md"))
    try:
        text = open(os.path.join(REV, "app_dossiers_trackers.md"), encoding="utf-8").read()
        text += "\n" + open(note14, encoding="utf-8").read()
    except OSError as e:
        return [f"MISSING FILE {e.filename}"], 1
    lines, missing = [], 0
    for app, phrases in CHECKS.items():
        for p in phrases:
            ok = p in text
            missing += 0 if ok else 1
            lines.append(f'{"FOUND  " if ok else "MISSING"} {app}: {p}')
    return lines, missing


def main():
    out_dir = sys.argv[1]
    os.makedirs(out_dir, exist_ok=True)
    lines = {app: paragraph(app) for app in A_LIST}
    cross, k = crossapp()
    checks, missing = check_incidents()
    json.dump(lines, open(os.path.join(out_dir, "review_lines.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump(blist_bullets(), open(os.path.join(out_dir, "review_blist.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump(notes_sentences(k), open(os.path.join(out_dir, "review_notes.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    k.update(stronglifts_ios_12m=a12("StrongLifts 5x5", "app_store"), stronglifts_gp_12m=a12("StrongLifts 5x5", "google_play"),
             stronglifts_ios_store=store_avg("StrongLifts 5x5", "app_store"), boostcamp_ios_12m=a12("Boostcamp", "app_store"),
             hevy_ios_span_days=STATS[("Hevy", "app_store")]["recent_span_days"],
             written_at_or_below_store=all(float(s["avg_last_12m"]) <= float(savg(s)) + 1e-9 for s in STATS.values()),
             tables_modified_utc=dt.datetime.fromtimestamp(tables_stamp(), dt.timezone.utc).strftime("%H:%M"))
    json.dump(k, open(os.path.join(out_dir, "review_keys.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    open(os.path.join(out_dir, "review_table.md"), "w", encoding="utf-8").write(table())
    open(os.path.join(out_dir, "review_crossapp.md"), "w", encoding="utf-8").write(cross)
    open(os.path.join(out_dir, "review_checks.txt"), "w", encoding="utf-8").write("\n".join(checks) + "\n")
    print("review tables read here were last modified (UTC):", dt.datetime.fromtimestamp(tables_stamp(), dt.timezone.utc).strftime("%Y-%m-%d %H:%M:%S"))
    print("incident phrases missing from the review job's write-up:", missing)
    for c in checks:
        if c.startswith("MISSING"):
            print("  ", c)


if __name__ == "__main__":
    main()
