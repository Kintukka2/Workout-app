#!/usr/bin/env python3
"""Build the strength-tracker review corpus from the cached store responses
(notes 14, reviews as collected on 11 December 2026).

Input : RAW/ios/*.json.gz (reviews_trackers_01_fetch_ios.py)
        RAW/gp/*.json     (reviews_trackers_02_fetch_gp.mjs)
Output: ../reviews/trackers/reviews_trackers.jsonl.gz

One JSON object per unique review with the fields required by the brief
  store, country, app, app_id, rating, date, version, title, text, thumbs_up,
  developer_reply, reply_date
plus three helper fields
  sample      which sort order(s) returned the review: "recent", "helpful" or
              "recent+helpful".  Statistics about volume, trend and star mix
              use the recency samples only; the "helpful" sample is biased
              towards old, long and critical reviews.
              Google Play only: "recent_ext" (or "recent_ext+helpful") marks
              reviews beyond the first 900 newest, fetched for five
              high-volume apps (Hevy, Liftoff, Symmetry, Lyfta, BG.Studio) so
              that the 90-day / 12-month windows are covered.  They are used
              for time series, version and trend statistics, NOT for theme
              shares or pooled cross-app statistics (those use the core
              "recent" sample so that no app dominates).
  vote_count  App Store only: total helpfulness votes (thumbs_up holds
              im:voteSum, the feed's net helpful-vote figure).
  rid         12-hex content hash (store|app_id|country|date|text) used to
              join quotes_trackers.csv back to the corpus.  It is NOT the
              store's review id.

No reviewer names, avatars, profile links or store review ids are written.
E-mail addresses inside review or reply text are replaced by "[email]".
The App Store reviews RSS does not expose developer responses, so
developer_reply / reply_date are always null for store == "app_store".
"""
import datetime as dt
import glob
import gzip
import hashlib
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.environ.get("REVIEWS_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_trackers")
OUT_DIR = os.path.normpath(os.path.join(HERE, "..", "reviews", "trackers"))
OUT = os.path.join(OUT_DIR, "reviews_trackers.jsonl.gz")
CFG = json.load(open(os.path.join(HERE, "reviews_trackers_apps.json"), encoding="utf-8"))
CORE_NEWEST = 900  # Google Play: size of the core "newest" sample per app (6 requests of 150)
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def scrub(s):
    if s is None:
        return None
    s = EMAIL.sub("[email]", str(s))
    s = s.replace("\r\n", "\n").replace("\r", "\n").strip()
    return s or None


def to_utc(s):
    """ISO timestamp with offset -> 'YYYY-MM-DDTHH:MM:SSZ' (UTC)."""
    if not s:
        return None
    d = dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
    return d.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def to_int(x):
    try:
        return int(x)
    except (TypeError, ValueError):
        return None


def content_rid(store, app_id, country, date, text):
    return hashlib.sha1(f"{store}|{app_id}|{country}|{date}|{text}".encode("utf-8")).hexdigest()[:12]


def load_ios():
    by_id = {a["ios_id"]: a for a in CFG["apps"] if a["ios_id"]}
    merged = {}  # (app_id, country, store_rid) -> record
    order = []
    for path in sorted(glob.glob(os.path.join(RAW, "ios", "*__p*.json.gz"))):
        with gzip.open(path, "rt", encoding="utf-8") as f:
            c = json.load(f)
        m = c["_meta"]
        app = by_id[m["app_id"]]
        tag = "recent" if m["sort"] == "mostrecent" else "helpful"
        for e in c["body"]:
            key = (m["app_id"], m["country"], e["rid"])
            if key in merged:
                merged[key]["_tags"].add(tag)
                continue
            text = scrub(e.get("text"))
            date = to_utc(e.get("date"))
            rec = {
                "store": "app_store",
                "country": m["country"],
                "app": app["app"],
                "app_id": m["app_id"],
                "rating": to_int(e.get("rating")),
                "date": date,
                "version": e.get("version") or None,
                "title": scrub(e.get("title")),
                "text": text,
                "thumbs_up": to_int(e.get("vote_sum")),
                "developer_reply": None,
                "reply_date": None,
                "vote_count": to_int(e.get("vote_count")),
                "_tags": {tag},
            }
            merged[key] = rec
            order.append(key)
    return [merged[k] for k in order]


def load_gp():
    by_id = {a["gp_id"]: a for a in CFG["apps"] if a["gp_id"]}
    merged = {}
    order = []
    # newest first so that record order inside an app is recency order, then helpful, then extensions
    paths = sorted(glob.glob(os.path.join(RAW, "gp", "*__newest.json"))) + sorted(glob.glob(os.path.join(RAW, "gp", "*__helpful.json")))
    for path in paths:
        c = json.load(open(path, encoding="utf-8"))
        m = c["meta"]
        app = by_id[m["app_id"]]
        for i, e in enumerate(c["reviews"]):
            if m["sort"] == "newest":
                tag = "recent" if i < CORE_NEWEST else "recent_ext"
            else:
                tag = "helpful"
            key = (m["app_id"], e["rid"])
            if key in merged:
                merged[key]["_tags"].add(tag)
                continue
            rec = {
                "store": "google_play",
                "country": m["country"],
                "app": app["app"],
                "app_id": m["app_id"],
                "rating": to_int(e.get("score")),
                "date": to_utc(e.get("date")),
                "version": e.get("version") or None,
                "title": None,
                "text": scrub(e.get("text")),
                "thumbs_up": to_int(e.get("thumbs_up")),
                "developer_reply": scrub(e.get("reply_text")),
                "reply_date": to_utc(e.get("reply_date")),
                "vote_count": None,
                "_tags": {tag},
            }
            merged[key] = rec
            order.append(key)
    return [merged[k] for k in order]


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    recs = load_ios() + load_gp()
    order = {a["app"]: a["order"] for a in CFG["apps"]}
    n = 0
    counts = {}
    with gzip.open(OUT, "wt", encoding="utf-8", compresslevel=9) as f:
        for r in sorted(recs, key=lambda r: (order[r["app"]], r["store"], r["country"] != "us", r["country"], r["date"] or ""), reverse=False):
            tags = r.pop("_tags")
            rec_tag = "recent" if "recent" in tags else ("recent_ext" if "recent_ext" in tags else None)
            r["sample"] = "+".join(t for t in (rec_tag, "helpful" if "helpful" in tags else None) if t)
            r["rid"] = content_rid(r["store"], r["app_id"], r["country"], r["date"], r["text"])
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
            n += 1
            k = (r["app"], r["store"], r["country"])
            counts[k] = counts.get(k, 0) + 1
    size = os.path.getsize(OUT)
    print(f"wrote {n} reviews -> {OUT} ({size/1e6:.2f} MB)")
    for k in sorted(counts, key=lambda k: (order[k[0]], k[1], k[2])):
        print(f"  {k[0]:45s} {k[1]:12s} {k[2]}  {counts[k]}")


if __name__ == "__main__":
    sys.exit(main())
