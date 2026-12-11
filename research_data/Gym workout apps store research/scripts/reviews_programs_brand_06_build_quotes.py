#!/usr/bin/env python3
"""Build quotes_programs_brand.csv from the analyst's quote selections
(reviews_programs_brand_quotes_selected.py: corpus row id, kind, topic, verbatim quote).

Every quote is checked against the corpus: it must be an exact substring (after collapsing whitespace) of
the review title, the review text or - for kind 'developer_reply' - the developer's reply.  Quotes that
fail the check are reported and NOT written.  No reviewer names are stored anywhere.
"""
import csv
import gzip
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from reviews_programs_brand_quotes_selected import Q  # noqa: E402

OUT_DIR = os.path.normpath(os.path.join(HERE, "..", "reviews", "programs_brand"))
CORPUS = os.path.join(OUT_DIR, "reviews_programs_brand.jsonl.gz")
norm = lambda s: " ".join((s or "").split())

rows = {}
with gzip.open(CORPUS, "rt", encoding="utf-8") as f:
    for line in f:
        r = json.loads(line)
        rows[r["rid"]] = r
apps = [a["app"] for a in json.load(open(os.path.join(HERE, "reviews_programs_brand_apps.json")))["apps"]]
out, bad = [], []
for rid, kind, topic, quote in Q:
    q = norm(quote)
    if rid is None:  # locate by unique substring
        hits = [r for r in rows.values() if q in norm(r["text"]) or q in norm(r["title"])]
        if len(hits) != 1:
            bad.append((rid, quote, f"{len(hits)} matches"))
            continue
        r = hits[0]
    else:
        r = rows.get(rid)
        if r is None:
            bad.append((rid, quote, "no such row"))
            continue
    field = "developer_reply" if kind == "developer_reply" else None
    if field:
        ok = q in norm(r.get("developer_reply"))
        where = "developer_reply"
    else:
        where = "title" if q in norm(r["title"]) else ("text" if q in norm(r["text"]) else None)
        ok = where is not None
    if not ok:
        bad.append((rid, quote, "not a verbatim substring"))
        continue
    out.append({"app": r["app"], "store": r["store"], "country": r["country"], "date": (r["reply_date"] if field else r["date"])[:10],
                "stars": r["rating"], "kind": kind, "topic": topic, "quote": q, "quoted_from": where,
                "review_date": r["date"][:10], "app_version": r["version"], "helpful_votes": r["thumbs_up"], "corpus_rid": r["rid"]})
out.sort(key=lambda x: (apps.index(x["app"]), x["kind"], x["date"]))
with open(os.path.join(OUT_DIR, "quotes_programs_brand.csv"), "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=list(out[0].keys()))
    w.writeheader()
    w.writerows(out)
print(f"{len(out)} quotes written, {len(bad)} rejected")
for b in bad:
    print("  REJECTED", b)
