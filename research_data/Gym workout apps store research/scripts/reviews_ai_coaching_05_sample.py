#!/usr/bin/env python3
"""Draw the reading sample: for each app at most 60 reviews, stratified, truncated to 400 characters.

Strata (target counts, filled alternately from the App Store and Google Play where both exist):
  A  10  critical (1-2 stars), most helpful votes
  B   8  critical (1-2 stars), longest
  C   6  mixed (3 stars), most helpful, then longest
  D  12  positive (4-5 stars), most helpful votes
  E   6  positive 4-star reviews, longest (these usually carry the feature requests)
  F  14  newest reviews of any rating (at least 60 characters)
  G   4  reviews that mention a rating prompt / incentive, or the most recent 1-star reviews

The sample is for reading only (insights and quotes); all counts in the notes come from the full corpus.
Output: one text file per app in SAMPLE_DIR (scratch, outside the repo) plus sample_keys.csv listing the
review keys drawn, so the reading sample can be reproduced.
"""
import csv
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reviews_ai_coaching_common import OUT_DIR, SIGNAL_RX, load_config, load_corpus  # noqa: E402

SAMPLE_DIR = os.environ.get("REVIEWS_AI_SAMPLE_DIR", "/tmp/claude-0/s/464126820108/scratchpad/reviews_ai_work/samples")
TARGETS = [("A", 10), ("B", 8), ("C", 6), ("D", 12), ("E", 6), ("F", 14), ("G", 4)]
MAXLEN = 400


def alternate(cands, n, taken):
    """Pick n items from cands (already sorted by priority), alternating stores, skipping taken keys."""
    pools = {"app_store": [r for r in cands if r["store"] == "app_store"],
             "google_play": [r for r in cands if r["store"] == "google_play"]}
    out, order, i = [], ["app_store", "google_play"], 0
    while len(out) < n and (pools["app_store"] or pools["google_play"]):
        st = order[i % 2]
        i += 1
        while pools[st]:
            r = pools[st].pop(0)
            if r["review_key"] not in taken:
                taken.add(r["review_key"])
                out.append(r)
                break
    return out


def main():
    cfg = load_config()
    rows = load_corpus()
    os.makedirs(SAMPLE_DIR, exist_ok=True)
    keys_out = []
    inc = SIGNAL_RX["incentive_or_prompt_mention"]
    for a in cfg["apps"]:
        rs = [r for r in rows if r["app"] == a["app"] and len(r["text"]) >= 25]
        taken = set()
        by_help = lambda r: (-r["thumbs_up"], -len(r["text"]))  # noqa: E731
        by_len = lambda r: -len(r["text"])  # noqa: E731
        by_new = lambda r: r["date"]  # noqa: E731
        low = [r for r in rs if r["rating"] <= 2]
        mid = [r for r in rs if r["rating"] == 3]
        high = [r for r in rs if r["rating"] >= 4]
        strata = {
            "A": sorted(low, key=by_help),
            "B": sorted(low, key=by_len),
            "C": sorted(mid, key=by_help),
            "D": sorted(high, key=by_help),
            "E": sorted([r for r in rs if r["rating"] == 4], key=by_len),
            "F": sorted([r for r in rs if len(r["text"]) >= 60], key=by_new, reverse=True),
            "G": sorted([r for r in rs if inc.search(r["full"])], key=by_new, reverse=True)
                 + sorted([r for r in rs if r["rating"] == 1], key=by_new, reverse=True),
        }
        lines = []
        n_total = 0
        for name, n in TARGETS:
            picked = alternate(strata[name], n, taken)
            n_total += len(picked)
            for r in picked:
                txt = re.sub(r"\s+", " ", ((r["title"] + " — ") if r["title"] else "") + r["text"]).strip()
                if len(txt) > MAXLEN:
                    txt = txt[:MAXLEN] + "…"
                st = "iOS" if r["store"] == "app_store" else "GP"
                lines.append(f"[{name}|{r['review_key']}|{st}-{r['country']}|{r['date'][:10]}|{r['rating']}★|v{r['version'] or '?'}|+{r['thumbs_up']}] {txt}")
                keys_out.append({"app": a["app"], "stratum": name, "review_key": r["review_key"], "store": r["store"],
                                 "country": r["country"], "date": r["date"][:10], "rating": r["rating"]})
        fn = os.path.join(SAMPLE_DIR, re.sub(r"[^A-Za-z0-9]+", "_", a["app"]) + ".txt")
        with open(fn, "w", encoding="utf-8") as f:
            f.write(f"# {a['app']} — reading sample, {n_total} reviews, max {MAXLEN} chars each\n" + "\n".join(lines) + "\n")
        print(f"{a['app']:<16} {n_total} reviews -> {fn} ({sum(len(x) for x in lines)} chars)")
    with open(os.path.join(OUT_DIR, "reading_sample_keys_ai_coaching.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(keys_out[0].keys()))
        w.writeheader()
        w.writerows(keys_out)


if __name__ == "__main__":
    sys.exit(main())
