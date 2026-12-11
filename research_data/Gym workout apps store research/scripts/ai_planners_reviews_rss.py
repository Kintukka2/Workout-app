#!/usr/bin/env python3
"""Fetch the most recent US App Store reviews (public RSS feed, 50 per page) for the
AI-planner profile set and summarise them: star mix of the latest reviews, date span,
and counts for the project's shared review themes (README section 4).

Endpoint: https://itunes.apple.com/{cc}/rss/customerreviews/page={n}/id={id}/sortby=mostrecent/json
Politeness: one request every PAUSE seconds, raw responses cached, 60 s back-off on
403 / 429. Reviewer names are never written to the output.

Usage:
  python3 ai_planners_reviews_rss.py <targets.tsv> <cache_dir> <out.json> [pages] [cc]
    targets.tsv : lines of "<key>\t<apple_id>[\t...]"
"""
import json
import os
import re
import subprocess
import sys
import time

PAUSE = float(os.environ.get("RSS_PAUSE", "2.5"))

THEMES = {
    "pricing_paywall": r"price|expensive|subscription|paywall|premium|pay |paid|free version|lifetime|cost|worth",
    "billing_cancel_refund": r"cancel|refund|charged|trial|billing|renew|scam|unauthori",
    "bugs_crashes": r"crash|bug|freez|glitch|broken|error|doesn.t work|won.t load|not working",
    "data_loss_sync": r"lost|sync|backup|deleted|disappear|restore",
    "logging_ux_speed": r"easy to use|intuitive|simple|clunky|confusing|interface|too many taps|quick",
    "exercise_library": r"exercise library|custom exercise|video|animation|instruction|form",
    "programs_plans": r"program|routine|plan|template|split|ppl|5x5",
    "progress_analytics": r"progress|chart|graph|stats|\bpr\b|record|history|1rm",
    "ai_recommendations": r"\bai\b|algorithm|recommend|generated|personali|adaptive|suggest",
    "wearables": r"apple watch|watch|wear os|garmin|fitbit|whoop|heart rate",
    "coaching_human": r"coach|trainer|accountab",
    "motivation_results": r"motivat|results|gains|stronger|lost weight|consisten|streak",
    "customer_support": r"support|customer service|response|email",
    "updates_redesign": r"update|new version|redesign|changed|used to",
    "feature_requests": r"wish|please add|would be nice|missing|need",
    "beginners": r"beginner|new to the gym|just started",
}


def fetch(url, dest):
    r = subprocess.run(["curl", "-sS", "-L", "-m", "45", "-o", dest, "-w", "%{http_code}", url],
                       capture_output=True, text=True)
    return (r.stdout or "").strip()


def main():
    targets, cache_dir, out_file = sys.argv[1], sys.argv[2], sys.argv[3]
    pages = int(sys.argv[4]) if len(sys.argv) > 4 else 1
    cc = sys.argv[5] if len(sys.argv) > 5 else "us"
    os.makedirs(cache_dir, exist_ok=True)
    out = {}
    for line in open(targets, encoding="utf-8"):
        line = line.rstrip("\n")
        if not line or line.startswith("#"):
            continue
        key, aid = line.split("\t")[:2]
        reviews = []
        for p in range(1, pages + 1):
            dest = os.path.join(cache_dir, "%s_%s_recent_p%d.json" % (aid, cc, p))
            if not (os.path.exists(dest) and os.path.getsize(dest) > 200):
                url = ("https://itunes.apple.com/%s/rss/customerreviews/page=%d/id=%s/"
                       "sortby=mostrecent/json" % (cc, p, aid))
                code = fetch(url, dest)
                if code in ("403", "429"):
                    time.sleep(60)
                    code = fetch(url, dest)
                time.sleep(PAUSE)
                if code != "200":
                    print(key, "http", code, flush=True)
                    break
            try:
                feed = json.load(open(dest, encoding="utf-8")).get("feed", {})
            except Exception:
                break
            entries = feed.get("entry") or []
            if isinstance(entries, dict):
                entries = [entries]
            for e in entries:
                if "im:rating" not in e:
                    continue
                reviews.append({
                    "rating": int(e["im:rating"]["label"]),
                    "date": (e.get("updated") or {}).get("label", "")[:10],
                    "version": (e.get("im:version") or {}).get("label"),
                    "title": (e.get("title") or {}).get("label", ""),
                    "text": (e.get("content") or {}).get("label", ""),
                })
            if len(entries) < 40:
                break
        n = len(reviews)
        stars = {s: sum(1 for r in reviews if r["rating"] == s) for s in (1, 2, 3, 4, 5)}
        low = [r for r in reviews if r["rating"] <= 2]
        themes_low = {}
        themes_all = {}
        for t, pat in THEMES.items():
            rx = re.compile(pat, re.I)
            themes_all[t] = sum(1 for r in reviews if rx.search(r["title"] + " " + r["text"]))
            themes_low[t] = sum(1 for r in low if rx.search(r["title"] + " " + r["text"]))
        out[key] = {
            "apple_id": aid, "storefront": cc, "n_reviews": n,
            "newest": max((r["date"] for r in reviews), default=None),
            "oldest": min((r["date"] for r in reviews), default=None),
            "stars": stars,
            "share_1_2_star": round(len(low) / n, 3) if n else None,
            "mean_rating": round(sum(r["rating"] for r in reviews) / n, 2) if n else None,
            "themes_all": themes_all, "themes_in_1_2_star": themes_low,
            "reviews": reviews,  # no reviewer names
        }
        print(key, n, out[key]["oldest"], out[key]["newest"], stars, flush=True)
    json.dump(out, open(out_file, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
