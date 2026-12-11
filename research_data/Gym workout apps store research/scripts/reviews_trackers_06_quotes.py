#!/usr/bin/env python3
"""Build quotes_trackers.csv for the strength-tracker review job (notes 14).

Input : reviews_trackers_quotes_selected.jsonl (next to this script) — the analyst's hand-picked
        quotes, one JSON object per line: {"rid": "...", "topic": "...", "theme": "...", "quote": "..."}
        rid joins to the corpus; topic is one of praise / complaint / request / incident / pricing /
        billing / watch / switching / support / prompted / trend; theme is a name from the shared
        theme dictionary (README section 4) or "".
Output: ../reviews/trackers/quotes_trackers.csv

Every quote is checked against the corpus: it must be a verbatim, contiguous excerpt of the review's
title or text (white-space runs collapsed, typographic apostrophes / quotes treated as their ASCII
forms).  A quote that fails the check is NOT written and the script exits with an error, so the CSV can
never contain an invented or altered quote.  No reviewer names are stored (the corpus has none).
"""
import csv
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reviews_trackers_lib import APP_ORDER, OUT_DIR, THEME_NAMES, load_corpus  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
SEL = os.path.join(HERE, "reviews_trackers_quotes_selected.jsonl")
TOPICS = {"praise", "complaint", "request", "incident", "pricing", "billing", "watch", "switching", "support", "prompted", "trend"}


def norm(s):
    s = (s or "").replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"').replace("…", "...")
    return re.sub(r"\s+", " ", s).strip()


def main():
    corpus = {}
    for r in load_corpus():
        corpus.setdefault(r["rid"], r)
    # where the analyst saw the review: in the stratified reading sample, or as a short keyword-in-context
    # snippet printed by a validation / incident script (reviews_trackers_validate.py, _08_extra_checks.py)
    sample = set()
    sp = os.path.join(OUT_DIR, "reading_sample_trackers.csv")
    if os.path.exists(sp):
        sample = {r["rid"] for r in csv.DictReader(open(sp, encoding="utf-8"))}
    out, bad = [], []
    seen = set()
    for ln, line in enumerate(open(SEL, encoding="utf-8"), 1):
        line = line.strip()
        if not line or line.startswith("//"):
            continue
        q = json.loads(line)
        r = corpus.get(q["rid"])
        if r is None:
            bad.append((ln, q["rid"], "rid not in corpus"))
            continue
        quote = norm(q["quote"])
        hay = norm(r.get("title")) + " ‖ " + norm(r.get("text"))
        if quote not in hay:
            bad.append((ln, q["rid"], "quote is not a verbatim excerpt: " + quote[:70]))
            continue
        if q.get("topic") not in TOPICS:
            bad.append((ln, q["rid"], f"unknown topic {q.get('topic')}"))
            continue
        if q.get("theme") and q["theme"] not in THEME_NAMES:
            bad.append((ln, q["rid"], f"unknown theme {q.get('theme')}"))
            continue
        key = (q["rid"], quote)
        if key in seen:
            continue
        seen.add(key)
        out.append({"app": r["app"], "store": r["store"], "country": r["country"], "date": r["date"][:10], "stars": r["rating"], "version": r.get("version") or "",
                    "topic": q["topic"], "theme": q.get("theme", ""), "quote": quote, "quote_chars": len(quote),
                    "thumbs_up": r.get("thumbs_up") if r.get("thumbs_up") is not None else "", "sample": r["sample"],
                    "seen_in": "reading_sample" if r["rid"] in sample else "keyword_context", "rid": r["rid"]})
    if bad:
        for b in bad:
            print("REJECTED line %d rid %s: %s" % b)
        sys.exit(f"{len(bad)} quote(s) failed verification - nothing written")
    out.sort(key=lambda x: (APP_ORDER[x["app"]], x["topic"], x["store"], x["date"]))
    path = os.path.join(OUT_DIR, "quotes_trackers.csv")
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0].keys()))
        w.writeheader()
        w.writerows(out)
    print(f"wrote {len(out)} verified quotes -> {path}")


if __name__ == "__main__":
    main()
