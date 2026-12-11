#!/usr/bin/env python3
"""Strength-tracker profiles (notes 18): turn the review-mining job's tables
(DATA/reviews/trackers/*.csv, notes 14, reviews collected 11 Dec 2026) into
  * one "Recent written reviews" paragraph per deep-profile app, and
  * the cross-app table used in Part 5 of strength_trackers_dossiers.md.

Nothing is fetched.  The script only reformats figures that the review job
computed; it does not read review texts.

Usage: python3 profiles_strength_05_review_lines.py <out_dir>
Writes <out_dir>/review_lines.json and <out_dir>/review_table.md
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
B_LIST = ["Stronger", "Gym WP", "Gym Workout Tracker & Fitness (BG.Studio)"]
SHORT = {"Gym Workout Tracker & Fitness (BG.Studio)": "Gym Workout Tracker & Fitness (BG.Studio, Android)",
         "Stronger": "Stronger - Gym Workout Planner"}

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
OTHER = {"Notes app / notebook / paper": "a notes app or paper", "Spreadsheet (Excel / Google Sheets)": "spreadsheets",
         "Bodybuilding.com / BodySpace": "Bodybuilding.com", "ChatGPT / AI chatbot": "an AI chatbot"}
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
    return 100.0 * int(hits) / int(n)


def truthy(x):
    return str(x).strip().lower() == "true"


STATS = {(r["app"], r["store"]): r for r in rows("review_stats_trackers.csv") if r["country"] == "us"}
THEMES = {}
for r in rows("theme_matrix_trackers.csv"):
    if r["country"] == "us" and r["store"] in ("app_store", "google_play"):
        THEMES.setdefault((r["app"], r["store"]), []).append(r)
FLOWS = [r for r in rows("switching_flows_trackers.csv") if r["store"] == "all_stores"]


def twelve_months(s):
    """(text, short): written-review average of the last 12 months; short=True when the sample starts later."""
    n = int(float(s["n_last_12m"]))
    if truthy(s["sample_covers_12m"]):
        return f'{f2(s["avg_last_12m"])} (n={n:,})', False
    return f'{f2(s["avg_last_12m"])} (n={n:,}, all written since {day(s["recent_first_date"])})', True


def low_themes(app, store):
    t = THEMES.get((app, store))
    if not t:
        return None
    n = int(t[0]["n_1_2_star"])
    if n < MIN_LOW:
        return f"too few 1-2-star reviews in the sample to rank themes (n={n})"
    top = sorted(t, key=lambda r: -share(r["hits_1_2_star"], n))[:4]
    return ", ".join(f'{THEME[r["theme"]]} {share(r["hits_1_2_star"], n):.0f}%' for r in top) + f" (n={n})"


def low_points(s):
    """Flagged versions and months dated 2025 or 2026 (at most two of each)."""
    out = []
    for m in re.finditer(r"([^;()]+?) \(n=(\d+), avg=([\d.]+), (\d{4}-\d{2})\)", s.get("lowest_rated_versions_flagged") or ""):
        v, n, avg, ym = m.group(1).strip(), int(m.group(2)), float(m.group(3)), m.group(4)
        if ym >= "2025-01":
            out.append((0, f"version {v} ({month(ym)}, {n} reviews, average {avg:.2f})"))
    out = out[:2]
    dips = []
    for m in re.finditer(r"(\d{4}-\d{2}) \(n=(\d+), avg=([\d.]+)\)", s.get("dip_months_flagged") or ""):
        ym, n, avg = m.group(1), int(m.group(2)), float(m.group(3))
        if ym >= "2025-01":
            dips.append((n, f"the month of {month(ym)} ({n} reviews, average {avg:.2f})"))
    dips = sorted(dips, key=lambda x: -x[0])[:2]
    return [x[1] for x in out] + [x[1] for x in dips]


def switching(app):
    out = []
    outbound = sorted([r for r in FLOWS if r["from_app"] == app and int(r["n_total"]) >= 2], key=lambda r: -int(r["n_total"]))[:3]
    inbound = sorted([r for r in FLOWS if r["to_app"] == app and int(r["n_total"]) >= 2], key=lambda r: -int(r["n_total"]))[:4]
    if inbound:
        out.append("towards it from " + ", ".join(f'{OTHER.get(r["from_app"], r["from_app"])} ({r["n_total"]})' for r in inbound))
    if outbound:
        out.append("away from it to " + ", ".join(f'{OTHER.get(r["to_app"], r["to_app"])} ({r["n_total"]})' for r in outbound))
    return "; ".join(out) if out else "fewer than two statements for any pair"


SIGNAL = {
    "paywall_complaint": "paywall complaints", "too_expensive": "'too expensive' statements", "billing_dispute": "billing disputes",
    "data_loss_incident": "reports of lost data", "update_broke": "reports that an update broke something", "redesign_backlash": "redesign backlash",
    "watch_problem": "watch problems", "free_tier_praise": "praise for the free tier", "worth_the_money": "'worth the money' statements",
    "lifetime_or_one_time_mention": "mentions of a lifetime or one-time purchase", "anti_subscription": "objections to subscriptions",
    "ads_complaint": "complaints about ads",
}
SIG = rows("segment_signals_trackers.csv")
SIG_ALL = {(r["store"], r["signal"]): share(r["hits_core"], r["n_reviews_core"]) for r in SIG if r["app"] == "ALL APPS"}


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
    for s, label, tail in ((ios, "US App Store", "against a store average of "), (gp, "Google Play US", "against ")):
        if s:
            txt, short = twelve_months(s)
            if short:  # the collected sample is younger than 12 months (App Store feed: at most 500 reviews)
                txt = txt.replace(")", "; the collected sample does not reach back further)")
            parts.append(f'{label} {txt} {tail}{f2(s["store_avg_rating_alltime"])}')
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
    return "\n".join(out)


def table():
    head = ("| App | App Store US, last 12 months: average of written reviews (n) | App Store US, last 90 days (n) | App Store US store average | "
            "Google Play US, last 12 months (n) | Google Play US, last 90 days (n) | Google Play store average | "
            "Written reviews a month, last 90 days: App Store US / Play US | Play: 1-2-star reviews with a developer reply |\n|---|---|---|---|---|---|---|---|---|\n")
    out, notes = [head], False
    for app in A_LIST + B_LIST:
        ios, gp = STATS.get((app, "app_store")), STATS.get((app, "google_play"))
        cells = [SHORT.get(app, app)]
        for s in (ios, gp):
            if s is None:
                cells += ["no app", "no app", "n/a"]
                continue
            txt, short = twelve_months(s)
            notes = notes or short
            cells.append(txt + (" †" if short else ""))
            if truthy(s["sample_covers_90d"]) and s["avg_last_90d"]:
                cells.append(f'{f2(s["avg_last_90d"])} (n={int(float(s["n_last_90d"])):,})')
            else:
                cells.append("same reviews †")
            cells.append(f2(s["store_avg_rating_alltime"]))
        vol = []
        for s in (ios, gp):
            vol.append("n/a" if s is None else f'{float(s["reviews_per_month_last_90d"]):.0f}')
        cells.append(" / ".join(vol))
        cells.append("n/a" if gp is None or gp["dev_reply_share_1_2_star_pct"] == "" else f'{float(gp["dev_reply_share_1_2_star_pct"]):.0f}%')
        out.append("| " + " | ".join(cells) + " |\n")
    return "".join(out)


def main():
    out_dir = sys.argv[1]
    os.makedirs(out_dir, exist_ok=True)
    lines = {app: paragraph(app) for app in A_LIST}
    json.dump(lines, open(os.path.join(out_dir, "review_lines.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    open(os.path.join(out_dir, "review_table.md"), "w", encoding="utf-8").write(table())
    for app in A_LIST:
        print("##", app)
        print(lines[app], "\n")
    print(table())


if __name__ == "__main__":
    main()
