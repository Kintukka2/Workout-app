#!/usr/bin/env python3
"""Verify hand-picked quotes against the corpus and write quotes_massmarket.csv.

Input : reviews_massmarket_quote_picks.csv (pipe-separated; app_key | rid8 | category | point | field | quote)
        - the picks were made while reading the stratified sample (reviews_massmarket_05_sample.py);
        - field = text | title | reply (developer reply).
Output: ../reviews/massmarket/quotes_massmarket.csv

Every quote must be an exact substring of the stored review (after normalising white space and
typographic quote marks); the script stops if one is not found.  The quote written to the output is
cut from the corpus text itself, so it is verbatim.  No reviewer names are involved.
"""
import collections
import csv
import gzip
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "reviews", "massmarket"))
PICKS = os.path.join(HERE, "reviews_massmarket_quote_picks.csv")
FIELD = {"text": "text", "title": "title", "reply": "developer_reply"}
STORE = {"app_store": "App Store", "google_play": "Google Play"}


def norm_map(t):
    """Normalised text plus, for each normalised character, its index in the original."""
    out, idx = [], []
    prev_space = True
    for i, ch in enumerate(t or ""):
        ch = {"’": "'", "‘": "'", "“": '"', "”": '"'}.get(ch, ch)
        if ch.isspace():
            if prev_space:
                continue
            ch = " "
            prev_space = True
        else:
            prev_space = False
        out.append(ch)
        idx.append(i)
    return "".join(out), idx


def main():
    recs = [json.loads(l) for l in gzip.open(os.path.join(OUT, "reviews_massmarket.jsonl.gz"), "rt", encoding="utf-8")]
    by = collections.defaultdict(list)
    for r in recs:
        by[(r["app_key"], r["rid"][:8])].append(r)
    rows, bad = [], 0
    for p in csv.DictReader(open(PICKS, encoding="utf-8"), delimiter="|"):
        q, _ = norm_map(p["quote"])
        q = q.strip()
        hit = None
        for r in by.get((p["app_key"], p["rid8"]), []):
            t, idx = norm_map(r[FIELD[p["field"]]])
            pos = t.find(q)
            if pos >= 0:
                orig = r[FIELD[p["field"]]]
                verbatim = re.sub(r"\s+", " ", orig[idx[pos]:idx[pos + len(q) - 1] + 1])
                hit = (r, verbatim)
                break
        if not hit:
            bad += 1
            print("NOT FOUND:", p["app_key"], p["rid8"], p["quote"][:70])
            continue
        r, verbatim = hit
        rows.append({"app": r["app"], "app_key": r["app_key"], "publisher": r["publisher"], "store": STORE[r["store"]],
                     "country": r["country"].upper(), "date": (r["reply_date"] if p["field"] == "reply" else r["date"])[:10],
                     "stars": r["rating"], "version": r["version"] or "", "category": p["category"], "point": p["point"],
                     "source_field": {"text": "review text", "title": "review title", "reply": "developer reply"}[p["field"]],
                     "quote": verbatim, "thumbs_up": r["thumbs_up"] if r["thumbs_up"] is not None else "", "rid": r["rid"]})
    if bad:
        sys.exit(f"{bad} quotes could not be verified - fix the picks file")
    cols = ["app", "app_key", "publisher", "store", "country", "date", "stars", "version", "category", "point",
            "source_field", "quote", "thumbs_up", "rid"]
    with open(os.path.join(OUT, "quotes_massmarket.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=cols)
        w.writeheader()
        w.writerows(rows)
    c = collections.Counter(r["app_key"] for r in rows)
    print(f"quotes verified and written: {len(rows)} for {len(c)} apps")
    print(dict(c))
    print("longest quote:", max(len(r["quote"]) for r in rows), "chars")


if __name__ == "__main__":
    main()
