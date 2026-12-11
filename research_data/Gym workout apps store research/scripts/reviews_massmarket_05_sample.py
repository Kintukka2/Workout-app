#!/usr/bin/env python3
"""Draw the stratified reading sample (at most 60 reviews per app) from the corpus.

Strata per app (brief): the most helpful and the longest critical reviews, the most
helpful positive reviews, and the newest reviews.  Texts are truncated to 400
characters for reading.  Quotas (two-store apps; one-store apps get double):

  per store (US)  critical 1-2 star : 6 most helpful + 6 longest recent
                  positive 4-5 star : 7 most helpful
                  newest (>= 6 words): 9
  top-5 apps      GB and AU App Store feeds: 2 longest recent critical + 2 newest each
                  (taken out of the US quotas so that the total stays <= 60)

"Most helpful" = Google Play thumbs-up count / position in the App Store "most
helpful" feed; reviews from the last 24 months are preferred, older ones only fill
gaps.  "Recent" = last 12 months where available.

Outputs:
  <scratch>/sample/<app_key>.txt                 reading files (outside the repo)
  ../reviews/massmarket/reading_sample_massmarket.csv   index of what was read (rid, stratum)
"""
import csv
import datetime as dt
import gzip
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "reviews", "massmarket"))
CORPUS = os.path.join(OUT, "reviews_massmarket.jsonl.gz")
ROSTER = json.load(open(os.path.join(HERE, "reviews_massmarket_roster.json"), encoding="utf-8"))["apps"]
SCRATCH = sys.argv[1] if len(sys.argv) > 1 else "/tmp/claude-0/s/464126820108/scratchpad/rm-work/sample"
AS_OF = "2026-12-11"
CUT_24M = "2024-12-11"
CUT_12M = "2025-12-11"
TRUNC = 400


def nwords(t):
    return len(re.findall(r"[^\W_]+", t or "", re.UNICODE))


def one_line(r):
    t = ((r["title"] + " — ") if r.get("title") else "") + (r["text"] or "")
    t = re.sub(r"\s+", " ", t).strip()
    return t[:TRUNC] + ("…" if len(t) > TRUNC else "")


def pick(cands, keyf, n, chosen, reverse=False):
    out = []
    for r in sorted(cands, key=keyf, reverse=reverse):
        if r["rid"] in chosen:
            continue
        out.append(r)
        chosen.add(r["rid"])
        if len(out) >= n:
            break
    return out


def helpful_key(r):
    recent = 0 if r["date"][:10] >= CUT_24M else 1
    if r["store"] == "google_play":
        return (recent, -(r["thumbs_up"] or 0), -len(r["text"] or ""))
    rank = r.get("helpful_rank") or 10 ** 6
    return (recent, rank, -(r["thumbs_up"] or 0))


def long_key(r):
    recent = 0 if r["date"][:10] >= CUT_12M else 1
    return (recent, -len(r["text"] or ""))


def main():
    recs = [json.loads(l) for l in gzip.open(CORPUS, "rt", encoding="utf-8")]
    os.makedirs(SCRATCH, exist_ok=True)
    index = []
    for a in ROSTER:
        mine = [r for r in recs if r["app_key"] == a["key"]]
        stores = sorted({r["store"] for r in mine})
        mult = 1 if len(stores) == 2 else 2
        intl = a.get("top5") and any(r["country"] != "us" for r in mine)
        chosen = set()
        blocks = []
        for store in stores:
            us = [r for r in mine if r["store"] == store and r["country"] == "us"]
            crit = [r for r in us if r["rating"] <= 2] or [r for r in us if r["rating"] <= 3]
            pos = [r for r in us if r["rating"] >= 4]
            new = [r for r in us if r["sample"] in ("newest", "both")]
            q_help, q_long, q_pos, q_new = 6 * mult, 6 * mult, 7 * mult, 9 * mult
            if intl and store == "app_store":
                q_long, q_pos, q_new = q_long - 2, q_pos - 2, q_new - 4     # make room for GB / AU (8 reviews)
            sel = []
            sel += [("critical_most_helpful", r) for r in pick([r for r in crit if (r["thumbs_up"] or 0) > 0 or r.get("helpful_rank")], helpful_key, q_help, chosen)]
            sel += [("critical_longest_recent", r) for r in pick([r for r in crit if r["sample"] in ("newest", "both")] or crit, long_key, q_long + (q_help - sum(1 for s, _ in sel if s == "critical_most_helpful")), chosen)]
            sel += [("positive_most_helpful", r) for r in pick([r for r in pos if nwords(r["text"]) >= 8], helpful_key, q_pos, chosen)]
            sel += [("newest", r) for r in pick([r for r in new if nwords(r["text"]) >= 6], lambda r: r["date"], q_new, chosen, reverse=True)]
            blocks.append((store, "us", sel))
        if intl:
            for cc in ("gb", "au"):
                loc = [r for r in mine if r["store"] == "app_store" and r["country"] == cc]
                sel = [("critical_longest_recent", r) for r in pick([r for r in loc if r["rating"] <= 2], long_key, 2, chosen)]
                sel += [("newest", r) for r in pick([r for r in loc if nwords(r["text"]) >= 6], lambda r: r["date"], 2, chosen, reverse=True)]
                blocks.append(("app_store", cc, sel))
        total = sum(len(s) for _, _, s in blocks)
        assert total <= 60, (a["key"], total)
        with open(os.path.join(SCRATCH, a["key"] + ".txt"), "w", encoding="utf-8") as fh:
            fh.write(f"### {a['app']} [{a['key']}] — reading sample, {total} reviews, texts cut at {TRUNC} chars\n")
            for store, cc, sel in blocks:
                tag = ("GP" if store == "google_play" else "iOS") + "-" + cc.upper()
                last = None
                for stratum, r in sel:
                    if stratum != last:
                        fh.write(f"\n-- {tag} / {stratum}\n")
                        last = stratum
                    extra = f" 👍{r['thumbs_up']}" if (r["thumbs_up"] or 0) > 0 else ""
                    rep = ""
                    if r.get("developer_reply") and r["rating"] <= 2:
                        rep = "  ⟶DEV: " + re.sub(r"\s+", " ", r["developer_reply"])[:110]
                    fh.write(f"[{r['rid'][:8]}] {r['date'][:10]} ★{r['rating']} v{r['version'] or '?'}{extra} | {one_line(r)}{rep}\n")
                    index.append({"app_key": a["key"], "app": a["app"], "store": store, "country": cc, "stratum": stratum,
                                  "rid": r["rid"], "date": r["date"][:10], "rating": r["rating"]})
        print(f"{a['key']:28s} {total} reviews")
    with open(os.path.join(OUT, "reading_sample_massmarket.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=["app_key", "app", "store", "country", "stratum", "rid", "date", "rating"])
        w.writeheader()
        w.writerows(index)
    print("index rows:", len(index))


if __name__ == "__main__":
    main()
