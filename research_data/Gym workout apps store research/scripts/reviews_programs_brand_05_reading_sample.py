#!/usr/bin/env python3
"""Stratified reading sample for the program-led / creator-led / brand training app review study.

For each app at most N reviews (60 for the first twelve apps of the brief, 40 for the rest), each truncated
to 400 characters:
  critical (1-3 stars): the most helpful of all time, the most helpful of the last 18 months and the longest
                        of the last 18 months;
  positive (4-5 stars): the most helpful of all time and of the last 18 months;
  newest              : the newest reviews with at least 80 characters, any rating.
Quotas are split between the App Store (US, plus the home-market storefront where one was harvested) and
Google Play.  The sample is written OUTSIDE the repo (scratch folder); only the quotes selected from it go
into quotes_programs_brand.csv.  Nothing here is used for statistics.
"""
import gzip
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CORPUS = os.path.normpath(os.path.join(HERE, "..", "reviews", "programs_brand", "reviews_programs_brand.jsonl.gz"))
OUT = os.environ.get("REV_SCRATCH", "/tmp/claude-0/s/464126820108/scratchpad/work_programs_brand")
RECENT_FROM = "2025-06-11"  # last 18 months
QUOTA = {  # bucket -> reviews for a 60-review app
    "crit_helpful_all": 8, "crit_helpful_recent": 8, "crit_long_recent": 6,
    "pos_helpful_all": 7, "pos_helpful_recent": 7, "newest": 24,
}


def trunc(s, n=400):
    s = " ".join(s.split())
    return s if len(s) <= n else s[:n].rstrip() + "…"


def main():
    apps = json.load(open(os.path.join(HERE, "reviews_programs_brand_apps.json")))["apps"]
    by = {}
    with gzip.open(CORPUS, "rt", encoding="utf-8") as f:
        for line in f:
            r = json.loads(line)
            by.setdefault(r["app"], []).append(r)
    for i, a in enumerate(apps):
        total = 60 if i < 12 else 40
        scale = total / 60
        rs = by.get(a["app"], [])
        # source groups: App Store (all storefronts, US first) and Google Play
        groups = [[r for r in rs if r["store"] == "appstore"], [r for r in rs if r["store"] == "googleplay"]]
        groups = [g for g in groups if g]
        picked, seen = [], set()

        def take(pool, n, bucket):
            k = 0
            for r in pool:
                if k >= n:
                    break
                if r["rid"] in seen:
                    continue
                seen.add(r["rid"])
                picked.append((bucket, r))
                k += 1

        for bucket, q in QUOTA.items():
            q = max(2, round(q * scale))
            per = [q // len(groups) + (1 if j < q % len(groups) else 0) for j in range(len(groups))]
            for g, n in zip(groups, per):
                txt = lambda r: (r.get("title") or "") + " " + (r.get("text") or "")
                if bucket == "crit_helpful_all":
                    pool = sorted([r for r in g if r["rating"] <= 3 and len(txt(r)) >= 80], key=lambda r: (-r["thumbs_up"], -len(txt(r))))
                elif bucket == "crit_helpful_recent":
                    pool = sorted([r for r in g if r["rating"] <= 3 and r["date"] >= RECENT_FROM and len(txt(r)) >= 80], key=lambda r: (-r["thumbs_up"], -len(txt(r))))
                elif bucket == "crit_long_recent":
                    pool = sorted([r for r in g if r["rating"] <= 3 and r["date"] >= RECENT_FROM], key=lambda r: -len(txt(r)))
                elif bucket == "pos_helpful_all":
                    pool = sorted([r for r in g if r["rating"] >= 4 and len(txt(r)) >= 80], key=lambda r: (-r["thumbs_up"], -len(txt(r))))
                elif bucket == "pos_helpful_recent":
                    pool = sorted([r for r in g if r["rating"] >= 4 and r["date"] >= RECENT_FROM and len(txt(r)) >= 80], key=lambda r: (-r["thumbs_up"], -len(txt(r))))
                else:
                    pool = sorted([r for r in g if len(txt(r)) >= 80 and "recent" in r["sample"]], key=lambda r: r["date"], reverse=True)
                take(pool, n, bucket)
        path = os.path.join(OUT, f"sample_{i+1:02d}_{a['app'].replace(' ', '_').replace('.', '')}.txt")
        with open(path, "w", encoding="utf-8") as f:
            f.write(f"### {a['app']} — {len(picked)} reviews (rid|store-cc|date|stars|version|helpful votes)\n")
            last = None
            for bucket, r in picked:
                if bucket != last:
                    f.write(f"-- {bucket}\n")
                    last = bucket
                st = "ios" if r["store"] == "appstore" else "gp"
                title = (r.get("title") or "").strip()
                body = trunc((title + " // " if title else "") + (r.get("text") or ""))
                f.write(f"{r['rid']}|{st}-{r['country']}|{r['date'][:10]}|{r['rating']}*|v{r['version'] or '?'}|{r['thumbs_up']}| {body}\n")
                if r.get("developer_reply") and r["rating"] <= 3 and bucket.startswith("crit_helpful"):
                    f.write(f"      ↳ dev reply {r['reply_date'][:10] if r.get('reply_date') else '?'}: {trunc(r['developer_reply'], 140)}\n")
        print(path, len(picked))


if __name__ == "__main__":
    sys.exit(main())
