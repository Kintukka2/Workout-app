#!/usr/bin/env python3
"""Targeted cuts for the program-led / creator-led / brand training app review study.

Outputs (../reviews/programs_brand/):
  ios_vs_android_programs_brand.csv   like-for-like comparison of US App Store and Google Play reviewers per app
                                      (recent sample; last 12 and last 24 months), plus Android-parity complaints
  targeted_cuts_programs_brand.csv    share of an app's 1-2 star (or 4-5 star) reviews that match a specific
                                      keyword pattern (casting, class-video format, lost history, ...)
Windows use the collection date 11 Dec 2026, as in reviews_programs_brand_04_stats.py.
"""
import csv
import gzip
import json
import os
import re
import statistics
import datetime as dt

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.normpath(os.path.join(HERE, "..", "reviews", "programs_brand"))
REF = dt.datetime(2026, 12, 11, 23, 59, 59, tzinfo=dt.timezone.utc)
D365 = (REF - dt.timedelta(days=365)).strftime("%Y-%m-%dT%H:%M:%SZ")
D730 = (REF - dt.timedelta(days=730)).strftime("%Y-%m-%dT%H:%M:%SZ")

PARITY = re.compile(r"android.{0,120}(iphone|\bios\b|apple)|(iphone|\bios\b|apple).{0,120}android|android (version|app|users?).{0,60}(behind|worse|less|fewer|lacks?|missing|neglect|second|not as|no love|limited)|not available (on|for) android|(features?|parity).{0,40}android", re.I)

# (app, stars, store or None, since or None, label, pattern)
CUTS = [
    ("FitOn", (1, 2), None, None, "casting / TV", r"\bcast|chromecast|air ?play|\btv\b|roku|fire ?(tv|stick)|screen ?mirror|stream to"),
    ("FitOn", (1, 2), None, "2023-12-01", "casting / TV", r"\bcast|chromecast|air ?play|\btv\b|roku|fire ?(tv|stick)|screen ?mirror|stream to"),
    ("FitOn", (1, 2), None, None, "pop-ups, ads or forced workout rating", r"pop.?up|\bads?\b|rate (every|each|the)|forced? to (rate|review)|have to rate"),
    ("Nike Training Club", (1, 2), None, None, "class / video format, old format, preview", r"video|class format|classes|whiteboard|old (format|version|app)|preview"),
    ("Nike Training Club", (1, 2), None, None, "downloads / offline", r"download|offline|internet"),
    ("Nike Training Club", (1, 2), None, None, "plans or programs", r"\bplans?\b|program"),
    ("Nike Training Club", (1, 2), None, None, "history / progress not saved", r"history|activity|not (saving|recording|saved|recorded)|progress|sync|doesn'?t (save|record)|complet"),
    ("Nike Training Club", (1, 2), "googleplay", "2025-10-01", "history / progress not saved", r"history|activity|not (saving|recording|saved|recorded)|progress|sync|doesn'?t (save|record)|complet"),
    ("Peloton", (1, 2), None, None, "price or subscription", r"price|pricing|expensive|\$\s?\d|cost|increase|subscription"),
    ("Peloton", (1, 2), None, None, "watch / heart rate", r"watch|heart ?rate|wear ?os|\bhr\b|garmin"),
    ("Peloton", (1, 2), None, None, "crash / bug", r"crash|bug|glitch|freez|won'?t (open|load)|not working"),
    ("Sweat", (1, 2), None, None, "trial, preview or subscription before use", r"trial|preview|before (paying|i pay|you pay)|without paying|pay (first|up ?front|before)|can'?t (even )?(see|try|look|access)|subscription|charged"),
    ("Alive by Whitney Simmons", (1, 2), "googleplay", None, "crash, glitch or lost workout", r"crash|glitch|restart|lost|freez|kick(s|ed)? (me )?out|force clos|bug"),
    ("EvolveYou", (1, 2), None, None, "refund / cancel / charged / renew / trial", r"refund|cancel|charged|renew|trial|scam"),
    ("EvolveYou", (1, 2), None, None, "glitch / crash / slow / logged out", r"glitch|crash|bug|freez|slow|log(s|ged)? (me )?out"),
    ("Centr", (1, 2), None, None, "refund / cancel / charged / renew / trial", r"refund|cancel|charged|renew|trial|scam"),
    ("BODi", (1, 2), None, None, "renewal, refund, cancel or price", r"refund|cancel|charged|renew|trial|scam|price|increase"),
    ("Bodybuilding.com", (1, 2), None, None, "update / overhaul / old app", r"update|new (version|app)|overhaul|redesign|old (app|version)|used to|bodyfit|bodyspace"),
    ("Bodybuilding.com", (1, 2), None, None, "lost data, history or progress", r"lost|erase|delet|gone|disappear|history|progress"),
    ("SHRED", (1, 2), None, None, "glitch / crash / not working", r"glitch|crash|bug|freez|restart|not working|doesn'?t work|won'?t"),
    ("SHRED", (1, 2), "googleplay", None, "mentions Android", r"android"),
    ("Ladder", (4, 5), None, None, "team or coach", r"\bteam\b|coach"),
    ("Ladder", (1, 2), None, None, "support, refund, cancel or trial", r"support|customer service|response|email|refund|cancel|trial"),
]


def main():
    apps = [a["app"] for a in json.load(open(os.path.join(HERE, "reviews_programs_brand_apps.json")))["apps"]]
    R = []
    with gzip.open(os.path.join(OUT_DIR, "reviews_programs_brand.jsonl.gz"), "rt", encoding="utf-8") as f:
        for line in f:
            r = json.loads(line)
            r["_t"] = ((r.get("title") or "") + " " + (r.get("text") or "")).strip()
            R.append(r)
    rec = [r for r in R if "recent" in r["sample"]]

    def summ(rs):
        if not rs:
            return "", 0, ""
        return round(sum(r["rating"] for r in rs) / len(rs), 2), len(rs), round(sum(1 for r in rs if r["rating"] <= 2) / len(rs), 3)

    rows = []
    for a in apps + ["APPS IN BOTH STORES"]:
        both = [x for x in apps if x not in ("Ladder", "Apple Fitness")]
        sel = (lambda r: r["app"] == a) if a != "APPS IN BOTH STORES" else (lambda r: r["app"] in both)
        row = {"app": a}
        for st, tag in (("appstore", "ios_us"), ("googleplay", "play")):
            base = [r for r in rec if sel(r) and r["store"] == st and r["country"] == "us"]
            for label, d0 in (("12m", D365), ("24m", D730)):
                m, n, low = summ([r for r in base if r["date"] >= d0])
                row[f"{tag}_mean_{label}"], row[f"{tag}_n_{label}"], row[f"{tag}_share_1_2_star_{label}"] = m, n, low
            row[f"{tag}_median_chars"] = int(statistics.median(len(r["_t"]) for r in base)) if base else ""
            row[f"{tag}_short_5star_share"] = round(sum(1 for r in base if r["rating"] == 5 and len(r["_t"].split()) <= 5) / len(base), 3) if base else ""
        gp_all = [r for r in R if sel(r) and r["store"] == "googleplay"]
        row["play_reviews_collected"] = len(gp_all)
        row["play_android_parity_complaints"] = sum(1 for r in gp_all if PARITY.search(r["text"] or ""))
        rows.append(row)
    with open(os.path.join(OUT_DIR, "ios_vs_android_programs_brand.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print("ios_vs_android_programs_brand.csv:", len(rows), "rows")

    cuts = []
    for app, stars, store, since, label, pat in CUTS:
        rx = re.compile(pat, re.I)
        base = [r for r in rec if r["app"] == app and r["rating"] in stars and (store is None or r["store"] == store) and (since is None or r["date"][:10] >= since)]
        k = sum(1 for r in base if rx.search(r["_t"]))
        cuts.append({"app": app, "stars": "-".join(map(str, stars)), "store": store or "all", "since": since or "", "topic": label,
                     "matching_reviews": k, "base_reviews": len(base), "share": round(k / len(base), 3) if base else "", "pattern": pat})
    with open(os.path.join(OUT_DIR, "targeted_cuts_programs_brand.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(cuts[0].keys()))
        w.writeheader()
        w.writerows(cuts)
    print("targeted_cuts_programs_brand.csv:", len(cuts), "rows")


if __name__ == "__main__":
    main()
