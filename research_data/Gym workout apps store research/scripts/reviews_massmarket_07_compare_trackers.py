#!/usr/bin/env python3
"""Compare mass-market review themes with the dedicated-tracker corpus, using ONE tagger.

The sibling job (reviews/trackers/reviews_trackers.jsonl.gz) holds reviews of dedicated gym
trackers (Hevy, Strong, JEFIT, Liftoff, StrongLifts, ...).  Its own theme matrix was built with
its own keyword extensions, so for a like-for-like comparison this script re-tags BOTH corpora
with the theme and flag patterns of reviews_massmarket_themes.py.

Samples compared (US feeds only):
  mass-market : the 15 named mass-market apps (Planet Fitness excluded), newest sample
  trackers    : all apps of the tracker corpus, core recent sample
                (sample == "recent" or "recent+helpful"; the "recent_ext" extension is left out so
                that no single app dominates)
Shares are pooled over reviews and, as a robustness check, averaged over apps (equal weight).

Output: ../reviews/massmarket/compare_with_trackers_massmarket.csv
"""
import collections
import csv
import gzip
import json
import os
import re
import statistics
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from reviews_massmarket_themes import THEMES, FLAGS, full_text  # noqa: E402

REV = os.path.normpath(os.path.join(HERE, "..", "reviews"))
ROSTER = json.load(open(os.path.join(HERE, "reviews_massmarket_roster.json"), encoding="utf-8"))["apps"]
CORE15 = {a["key"] for a in ROSTER if a["role"] == "core" and a["key"] != "planet_fitness"}


def words(t):
    return len(re.findall(r"[^\W_]+", t or "", re.UNICODE))


def load(path, keep):
    out = []
    for l in gzip.open(path, "rt", encoding="utf-8"):
        r = json.loads(l)
        if r["country"] != "us" or not keep(r):
            continue
        t = full_text(r)
        r["_tags"] = {k for k, p in THEMES.items() if p.search(t)} | {"flag:" + k for k, p in FLAGS.items() if p.search(t)}
        r["_w"] = words(r.get("text"))
        out.append(r)
    return out


mass = load(os.path.join(REV, "massmarket", "reviews_massmarket.jsonl.gz"),
            lambda r: r["app_key"] in CORE15 and r["sample"] in ("newest", "both"))
for r in mass:
    r["_app"] = r["app_key"]
track = load(os.path.join(REV, "trackers", "reviews_trackers.jsonl.gz"),
             lambda r: r["sample"] in ("recent", "recent+helpful"))
for r in track:
    r["_app"] = r["app"]

names = list(THEMES) + ["flag:" + k for k in FLAGS]
rows = []
for store in ("app_store", "google_play"):
    groups = {"massmarket_core15": [r for r in mass if r["store"] == store],
              "dedicated_trackers": [r for r in track if r["store"] == store]}
    meta = {}
    for g, rs in groups.items():
        low = [r for r in rs if r["rating"] <= 2]
        high = [r for r in rs if r["rating"] >= 4]
        by_app = collections.defaultdict(list)
        for r in rs:
            by_app[r["_app"]].append(r)
        meta[g] = (rs, low, high, by_app)
        rows.append({"store": store, "group": g, "metric": "_n_reviews", "share_all_pct": len(rs),
                     "share_low_1_2_pct": len(low), "share_high_4_5_pct": len(high), "mean_of_app_shares_all_pct": len(by_app)})
        rows.append({"store": store, "group": g, "metric": "_avg_rating_written_reviews",
                     "share_all_pct": round(statistics.mean(r["rating"] for r in rs), 2)})
        rows.append({"store": store, "group": g, "metric": "_pct_1_2_star", "share_all_pct": round(100 * len(low) / len(rs), 1)})
        rows.append({"store": store, "group": g, "metric": "_pct_5_star",
                     "share_all_pct": round(100 * sum(1 for r in rs if r["rating"] == 5) / len(rs), 1)})
        short = []
        for v in by_app.values():
            five = [r for r in v if r["rating"] == 5]
            if len(v) >= 100 and five:
                short.append(100 * sum(1 for r in five if r["_w"] <= 2) / len(five))
        rows.append({"store": store, "group": g, "metric": "_pct_of_5_star_reviews_with_le2_words_median_of_apps",
                     "share_all_pct": round(statistics.median(short), 1) if short else "", "mean_of_app_shares_all_pct": len(short)})
        rows.append({"store": store, "group": g, "metric": "_median_words", "share_all_pct": statistics.median(r["_w"] for r in rs),
                     "share_low_1_2_pct": statistics.median(r["_w"] for r in low) if low else "",
                     "share_high_4_5_pct": statistics.median(r["_w"] for r in high) if high else ""})
    for t in names:
        for g, (rs, low, high, by_app) in meta.items():
            pa = [100 * sum(1 for r in v if t in r["_tags"]) / len(v) for v in by_app.values() if len(v) >= 50]
            rows.append({"store": store, "group": g, "metric": t,
                         "share_all_pct": round(100 * sum(1 for r in rs if t in r["_tags"]) / len(rs), 1),
                         "share_low_1_2_pct": round(100 * sum(1 for r in low if t in r["_tags"]) / len(low), 1) if low else "",
                         "share_high_4_5_pct": round(100 * sum(1 for r in high if t in r["_tags"]) / len(high), 1) if high else "",
                         "mean_of_app_shares_all_pct": round(statistics.mean(pa), 1) if pa else ""})
out = os.path.join(REV, "massmarket", "compare_with_trackers_massmarket.csv")
with open(out, "w", newline="", encoding="utf-8") as fh:
    w = csv.DictWriter(fh, fieldnames=["store", "group", "metric", "share_all_pct", "share_low_1_2_pct", "share_high_4_5_pct",
                                       "mean_of_app_shares_all_pct"])
    w.writeheader()
    w.writerows(rows)
print("wrote", out, len(rows), "rows")

# console view
idx = {(r["store"], r["group"], r["metric"]): r for r in rows}
for store in ("app_store", "google_play"):
    print(f"\n== {store}: mass-market core 15 vs dedicated trackers  (all / 1-2 star / 4-5 star, % of reviews)")
    for m in ["_n_reviews", "_avg_rating_written_reviews", "_pct_1_2_star", "_pct_5_star", "_pct_of_5_star_reviews_with_le2_words_median_of_apps", "_median_words"] + names:
        a, b = idx[(store, "massmarket_core15", m)], idx[(store, "dedicated_trackers", m)]
        f = lambda r: f"{str(r.get('share_all_pct','')):>6} {str(r.get('share_low_1_2_pct','')):>6} {str(r.get('share_high_4_5_pct','')):>6}"
        print(f"{m:32s} MM {f(a)} | TR {f(b)}")
