#!/usr/bin/env python3
"""Assemble per-app dossiers for the mass-market review mining job.

Inputs (all produced by the other reviews_massmarket_*.py scripts):
  review_stats_massmarket.csv, monthly_reviews_massmarket.csv, rating_by_version_massmarket.csv,
  theme_matrix_massmarket.csv, segment_flags_massmarket.csv, competitor_mentions_massmarket.csv,
  quotes_massmarket.csv (verified verbatim quotes picked while reading the stratified sample)
Output:
  ../reviews/massmarket/app_dossiers_massmarket.md

Numbers are computed on the newest sample of each feed (see review_stats for spans); the bullets
under "praised / complaints / requests / incidents" come from reading at most 60 reviews per app and
are ordered by the analyst's judgement of prevalence, supported by the theme shares printed above them.
Complaints are what reviewers say, not established facts about a company.
"""
import collections
import csv
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "reviews", "massmarket"))
ROSTER = json.load(open(os.path.join(HERE, "reviews_massmarket_roster.json"), encoding="utf-8"))["apps"]


def rd(name):
    return list(csv.DictReader(open(os.path.join(OUT, name), encoding="utf-8")))


stats = rd("review_stats_massmarket.csv")
monthly = rd("monthly_reviews_massmarket.csv")
versions = rd("rating_by_version_massmarket.csv")
themes = rd("theme_matrix_massmarket.csv")
flags = rd("segment_flags_massmarket.csv")
comps = rd("competitor_mentions_massmarket.csv")
quotes = rd("quotes_massmarket.csv")

STORE = {"app_store": "App Store", "google_play": "Google Play"}
FEED = {"app_store": "App Store US", "google_play": "Google Play (en)"}
SECTIONS = [("praise", "Most praised"), ("complaint", "Most common complaints"), ("request", "Most requested features"),
            ("incident", "Notable incidents"), ("segment", "Audience and prompted-review signals"),
            ("responsiveness", "Developer responsiveness (quotes)")]


def f(v, nd=2):
    try:
        return f"{float(v):.{nd}f}"
    except (TypeError, ValueError):
        return "n/a"


lines = ["# Mass-market workout apps: per-app review dossiers",
         "",
         "Collected 11 December 2026 from the App Store reviews RSS (US; GB and AU for the five largest apps) and Google Play "
         "(country us, language en; the feed returns English-language reviews from any country). Source of every figure: "
         "`reviews_massmarket.jsonl.gz` and the CSV tables in this folder; store all-time ratings are store-reported values from "
         "`ios/ios_apps_master.csv` and `android/gp_apps_master.csv` (11 December 2026). Shares are computed on the newest sample "
         "of each feed, which is not the app's whole history. Bullets and quotes come from a stratified reading sample of at most "
         "60 reviews per app (`reading_sample_massmarket.csv`); quotes are verbatim (`quotes_massmarket.csv`). Complaints are "
         "reported as what reviewers say, not as established facts about a company. Written reviews are more negative than "
         "all ratings, because star-only ratings are not in the feeds.",
         ""]

for a in ROSTER:
    key = a["key"]
    st = [r for r in stats if r["app_key"] == key]
    if not st:
        continue
    lines += [f"## {a['app']} ({a['publisher']}) - {'named in the brief' if a['role'] == 'core' else 'same-name variant added'}", ""]
    ids = []
    if a.get("ios_id"):
        ids.append(f"App Store id {a['ios_id']} \"{a['ios_name']}\"")
    if a.get("gp_id"):
        ids.append(f"Google Play `{a['gp_id']}` \"{a['gp_name']}\"")
    lines.append("- Listings: " + "; ".join(ids) + (f". {a['note']}" if a.get("note") else ""))
    # samples and trend
    lines.append("- Samples and rating trend (written reviews, newest sample; all-time = store-reported average of all ratings):")
    lines.append("")
    lines.append("| Feed | Reviews (newest / helpful-only) | Span of newest sample | Reviews per month | 1-2 star % | Avg written | Last 90 d (n) | Last 12 m (n) | Store all-time (ratings) |")
    lines.append("|---|---|---|---|---|---|---|---|---|")
    for r in st:
        cov90 = "" if f(r["days_covered_90d"], 0) == "90" else f", window {f(r['days_covered_90d'], 0)} d"
        cov12 = "" if f(r["days_covered_12m"], 0) == "365" else f", window {f(r['days_covered_12m'], 0)} d"
        a90 = f"{f(r['avg_rating_last_90d'])} ({r['n_last_90d']}{cov90})" if r["avg_rating_last_90d"] else "no reviews"
        a12 = f"{f(r['avg_rating_last_12m'])} ({r['n_last_12m']}{cov12})" if r["avg_rating_last_12m"] else "no reviews"
        feed = "Google Play (en)" if r["store"] == "google_play" else f"App Store {r['country'].upper()}"
        lines.append(f"| {feed} | {r['n_newest']} / {r['n_helpful_only']} | {r['newest_date_first']} to {r['newest_date_last']} | "
                     f"{r['reviews_per_month']} | {r['pct_low_1_2']} | {f(r['avg_rating_newest'])} | {a90} | {a12} | "
                     f"{f(r['store_alltime_avg'])} ({r['store_alltime_ratings'] or 'n/a'}) |")
    lines.append("")
    # monthly series, US
    for store in ("app_store", "google_play"):
        ms = sorted((m for m in monthly if m["app_key"] == key and m["store"] == store and m["country"] == "us"), key=lambda m: m["month"])[-9:]
        if ms:
            lines.append(f"- Monthly average, {FEED[store]} (n; * = month only partly in the sample): " +
                         ", ".join(f"{m['month']} {f(m['avg_rating'])} ({m['n_reviews']}){'' if m['month_complete_in_sample'] == 'True' else '*'}" for m in ms))
        vs = [v for v in versions if v["app_key"] == key and v["store"] == store and v["country"] == "us" and v["version"] != "(none)"][-8:]
        if vs:
            lines.append(f"- Rating by version, {FEED[store]} (first review month; n): " +
                         ", ".join(f"{v['version']} {f(v['avg_rating'])} ({v['first_review'][:7]}; {v['n_reviews']})" for v in vs))
    # themes
    for store in ("app_store", "google_play"):
        th = [t for t in themes if t["scope_key"] == key and t["store"] == store and t["country"] == "us"]
        if not th:
            continue
        low = sorted(th, key=lambda t: -float(t["share_low_pct"] or 0))[:6]
        high = sorted(th, key=lambda t: -float(t["share_high_pct"] or 0))[:6]
        lines.append(f"- Themes, {FEED[store]} - in 1-2 star reviews (n={th[0]['n_low_1_2']}): " +
                     ", ".join(f"{t['theme']} {t['share_low_pct']}%" for t in low) +
                     f"; in 4-5 star reviews (n={th[0]['n_high_4_5']}): " + ", ".join(f"{t['theme']} {t['share_high_pct']}%" for t in high))
    # developer replies
    for r in st:
        if r["store"] == "google_play" and r["n_replies"]:
            extra = (f"; {r['n_replies_asking_for_5_stars']} replies ({r['pct_replies_asking_for_5_stars']}%) ask for a five-star rating"
                     if r.get("n_replies_asking_for_5_stars") not in ("", "0", None) else "")
            lines.append(f"- Developer replies (Google Play, newest sample): {r['pct_with_reply']}% of reviews answered "
                         f"({r['pct_low_with_reply']}% of 1-2 star, {r['pct_high_with_reply']}% of 4-5 star); median delay "
                         f"{r['median_reply_delay_hours']} h; {r['pct_replies_with_repeated_opening']}% of replies share an opening used 5+ times{extra}. "
                         "App Store developer responses are not in the RSS feed.")
    # competitor mentions
    cm = sorted((c for c in comps if c["app_key"] == key), key=lambda c: -int(c["mentions"]))[:8]
    if cm:
        lines.append("- Names mentioned in reviews (all samples; mentions, favours this app / favours the other / unclear): " +
                     "; ".join(f"{c['competitor']} [{STORE[c['store']]}] {c['mentions']} ({c['favours_this_app']}/{c['favours_competitor']}/{c['unclear']})" for c in cm))
    lines.append("")
    # quotes by section and point
    qs = [q for q in quotes if q["app_key"] == key]
    for cat, title in SECTIONS:
        sel = [q for q in qs if q["category"] == cat]
        if not sel:
            continue
        lines.append(f"**{title}**")
        lines.append("")
        by_point = collections.OrderedDict()
        for q in sel:
            by_point.setdefault(q["point"], []).append(q)
        for i, (point, lst) in enumerate(by_point.items(), 1):
            parts = []
            for q in lst:
                src = "developer reply, " if q["source_field"] == "developer reply" else ""
                where = q["store"] if q["store"] == "Google Play" else f"{q['store']} {q['country']}"
                parts.append(f"\"{q['quote']}\" ({src}{where}, {q['date']}, {q['stars']} star{'s' if q['stars'] != '1' else ''})")
            lines.append(f"{i}. {point}: " + " / ".join(parts))
        lines.append("")
with open(os.path.join(OUT, "app_dossiers_massmarket.md"), "w", encoding="utf-8") as fh:
    fh.write("\n".join(lines) + "\n")
print("wrote app_dossiers_massmarket.md:", len(lines), "lines,", sum(len(l.split()) for l in lines), "words")
