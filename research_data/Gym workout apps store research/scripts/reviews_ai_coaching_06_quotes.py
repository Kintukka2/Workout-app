#!/usr/bin/env python3
"""Build quotes_ai_coaching.csv from the analyst's quote picks.

Input : reviews_ai_coaching_quote_picks.tsv  (app, review_key, kind, topic, quote) — picked while reading the
        stratified sample (reviews_ai_coaching_05_sample.py) and a few targeted look-ups.
Check : every quote must be a verbatim substring of the review's title or text in the corpus (white space
        normalised, nothing else changed).  A quote that fails the check stops the script.
Output: ../reviews/ai_coaching/quotes_ai_coaching.csv with store, country, date, stars, version taken from the
        corpus row.  No reviewer names are stored (the corpus has none) and quotes were picked to avoid the
        names of coaches or support staff.
kind  : praise / complaint / request / incident / responsiveness / switching / inorganic
"""
import csv
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reviews_ai_coaching_common import OUT_DIR, load_config, load_corpus  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))


def norm(s):
    return re.sub(r"\s+", " ", s or "").strip()


def main():
    cfg = load_config()
    prio = {a["app"]: a["priority"] for a in cfg["apps"]}
    by_key = {r["review_key"]: r for r in load_corpus()}
    out, bad = [], []
    with open(os.path.join(HERE, "reviews_ai_coaching_quote_picks.tsv"), encoding="utf-8", newline="") as f:
        for p in csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE):
            r = by_key.get(p["review_key"])
            q = norm(p["quote"])
            if r is None or r["app"] != p["app"]:
                bad.append((p["app"], p["review_key"], "review not found"))
                continue
            where = "text" if q in norm(r["text"]) else ("title" if q in norm(r["title"]) else "")
            if not where:
                bad.append((p["app"], p["review_key"], q[:70]))
                continue
            out.append({
                "app": r["app"], "group": r["group"], "store": r["store"], "country": r["country"], "date": r["date"][:10],
                "stars": r["rating"], "app_version": r["version"], "thumbs_up": r["thumbs_up"], "kind": p["kind"],
                "topic": p["topic"], "quote": q, "quote_from": where, "review_chars": len(r["text"]), "review_key": r["review_key"]})
    if bad:
        for b in bad:
            print("NOT VERBATIM:", b)
        sys.exit(f"{len(bad)} quote(s) failed the verbatim check — nothing written")
    kinds = ["praise", "complaint", "request", "incident", "responsiveness", "switching", "inorganic"]
    out.sort(key=lambda r: (prio[r["app"]], kinds.index(r["kind"]) if r["kind"] in kinds else 9, r["date"]))
    path = os.path.join(OUT_DIR, "quotes_ai_coaching.csv")
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0].keys()))
        w.writeheader()
        w.writerows(out)
    print(f"wrote {len(out)} verified quotes -> {path}")


if __name__ == "__main__":
    main()
