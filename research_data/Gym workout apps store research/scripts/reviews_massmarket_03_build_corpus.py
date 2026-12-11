#!/usr/bin/env python3
"""Build the mass-market review corpus from the cached store responses.

Input : raw pages cached by reviews_massmarket_01_fetch_ios.py and
        reviews_massmarket_02_fetch_gp.mjs (outside the repo).
Output: ../reviews/massmarket/reviews_massmarket.jsonl.gz   (one JSON object per review)
        ../reviews/massmarket/collection_log_massmarket.csv (what was fetched, when)

Corpus fields (brief): store, country, app, app_id, rating, date, version, title,
text, thumbs_up, developer_reply, reply_date.
Extra fields: app_key, publisher, role (core|extra), sample (newest|helpful|both),
vote_count (App Store only: number of helpfulness votes cast), rid (hash used to
de-duplicate and to trace quotes).

No reviewer names, avatars, profile links or e-mail addresses are present: they were
removed at fetch time and e-mail addresses are blanked again here.
App Store reviews RSS does not carry developer responses, so developer_reply and
reply_date are always null for store == "app_store".
"""
import csv
import datetime as dt
import glob
import gzip
import hashlib
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROSTER = os.path.join(HERE, "reviews_massmarket_roster.json")
RAW_DIR = os.environ.get(
    "RM_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_massmarket")
OUT_DIR = os.path.normpath(os.path.join(HERE, "..", "reviews", "massmarket"))
CORPUS = os.path.join(OUT_DIR, "reviews_massmarket.jsonl.gz")
COLLECTION_LOG = os.path.join(OUT_DIR, "collection_log_massmarket.csv")

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+")


def clean(s):
    if s is None:
        return None
    s = str(s).replace("\r\n", "\n").replace("\r", "\n").strip()
    s = EMAIL_RE.sub("[email]", s)
    return s or None


def iso_utc(s):
    """Any ISO-8601 timestamp -> 'YYYY-MM-DDTHH:MM:SSZ' in UTC."""
    if not s:
        return None
    d = dt.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    if d.tzinfo is None:
        d = d.replace(tzinfo=dt.timezone.utc)
    return d.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def label(e, k):
    v = e.get(k)
    return v.get("label") if isinstance(v, dict) else None


def to_int(v):
    try:
        return int(v)
    except (TypeError, ValueError):
        return None


def main():
    roster = json.load(open(ROSTER, encoding="utf-8"))["apps"]
    os.makedirs(OUT_DIR, exist_ok=True)
    records = {}          # key -> record
    log_rows = []

    # ---------------- App Store ----------------
    for a in roster:
        if not a.get("ios_id"):
            continue
        for cc_dir in sorted(glob.glob(os.path.join(RAW_DIR, "ios", "*", a["ios_id"]))):
            cc = os.path.basename(os.path.dirname(cc_dir))
            for sort in ("mostrecent", "mosthelpful"):
                pages = sorted(glob.glob(os.path.join(cc_dir, f"{sort}_p*.json.gz")))
                n_pages = n_rev = 0
                t_first = t_last = None
                for p in pages:
                    with gzip.open(p, "rt", encoding="utf-8") as fh:
                        d = json.load(fh)
                    ft = d["_meta"]["fetched_utc"]
                    t_first = min(t_first or ft, ft)
                    t_last = max(t_last or ft, ft)
                    if d["entries"]:
                        n_pages += 1
                    for e in d["entries"]:
                        rid_src = label(e, "id") or json.dumps(e, sort_keys=True)
                        rid = hashlib.sha1(f"ios:{rid_src}".encode()).hexdigest()[:16]
                        key = ("app_store", cc, a["ios_id"], rid)
                        sample = "newest" if sort == "mostrecent" else "helpful"
                        n_rev += 1
                        if key in records:
                            if records[key]["sample"] != sample:
                                records[key]["sample"] = "both"
                            continue
                        records[key] = {
                            "store": "app_store", "country": cc, "app": a["app"], "app_id": a["ios_id"],
                            "rating": to_int(label(e, "im:rating")),
                            "date": iso_utc(label(e, "updated")),
                            "version": clean(label(e, "im:version")),
                            "title": clean(label(e, "title")),
                            "text": clean(label(e, "content")),
                            "thumbs_up": to_int(label(e, "im:voteSum")),
                            "developer_reply": None, "reply_date": None,
                            "app_key": a["key"], "publisher": a["publisher"], "role": a["role"],
                            "sample": sample, "vote_count": to_int(label(e, "im:voteCount")), "rid": rid,
                        }
                if pages:
                    log_rows.append({"store": "app_store", "country": cc, "app_key": a["key"], "app": a["app"],
                                     "app_id": a["ios_id"], "sort": sort, "pages_with_reviews": n_pages,
                                     "reviews_returned": n_rev, "fetched_utc_first": t_first, "fetched_utc_last": t_last})

    # ---------------- Google Play ----------------
    for a in roster:
        if not a.get("gp_id"):
            continue
        for sort in ("newest", "helpful"):
            pages = sorted(glob.glob(os.path.join(RAW_DIR, "gp", a["gp_id"], f"{sort}_p*.json")))
            n_pages = n_rev = 0
            t_first = t_last = None
            for p in pages:
                d = json.load(open(p, encoding="utf-8"))
                ft = d["_meta"]["fetched_utc"]
                t_first = min(t_first or ft, ft)
                t_last = max(t_last or ft, ft)
                if d["reviews"]:
                    n_pages += 1
                for r in d["reviews"]:
                    key = ("google_play", "us", a["gp_id"], r["rid"])
                    n_rev += 1
                    if key in records:
                        if records[key]["sample"] != sort:
                            records[key]["sample"] = "both"
                        continue
                    records[key] = {
                        "store": "google_play", "country": "us", "app": a["app"], "app_id": a["gp_id"],
                        "rating": to_int(r.get("score")),
                        "date": iso_utc(r.get("date")),
                        "version": clean(r.get("version")),
                        "title": clean(r.get("title")),
                        "text": clean(r.get("text")),
                        "thumbs_up": to_int(r.get("thumbsUp")),
                        "developer_reply": clean(r.get("replyText")),
                        "reply_date": iso_utc(r.get("replyDate")),
                        "app_key": a["key"], "publisher": a["publisher"], "role": a["role"],
                        "sample": sort, "vote_count": None, "rid": r["rid"],
                    }
            if pages:
                log_rows.append({"store": "google_play", "country": "us", "app_key": a["key"], "app": a["app"],
                                 "app_id": a["gp_id"], "sort": sort, "pages_with_reviews": n_pages,
                                 "reviews_returned": n_rev, "fetched_utc_first": t_first, "fetched_utc_last": t_last})

    order = {a["key"]: i for i, a in enumerate(roster)}
    recs = sorted(records.values(), key=lambda r: (order[r["app_key"]], r["store"], r["country"], r["date"] or ""),
                  reverse=False)
    tmp = CORPUS + ".tmp"
    with gzip.open(tmp, "wt", encoding="utf-8", compresslevel=9) as fh:
        for r in recs:
            fh.write(json.dumps(r, ensure_ascii=False) + "\n")
    os.replace(tmp, CORPUS)

    with open(COLLECTION_LOG, "w", newline="", encoding="utf-8") as fh:
        cols = ["store", "country", "app_key", "app", "app_id", "sort", "pages_with_reviews",
                "reviews_returned", "fetched_utc_first", "fetched_utc_last"]
        w = csv.DictWriter(fh, fieldnames=cols)
        w.writeheader()
        w.writerows(log_rows)

    by = {}
    for r in recs:
        by[(r["store"], r["country"])] = by.get((r["store"], r["country"]), 0) + 1
    print("reviews in corpus:", len(recs))
    for k, v in sorted(by.items()):
        print("  ", k, v)
    print("corpus bytes:", os.path.getsize(CORPUS))
    leftovers = sum(1 for r in recs for f in ("title", "text", "developer_reply")
                    if r[f] and EMAIL_RE.search(r[f]))
    print("e-mail addresses left in text fields:", leftovers)


if __name__ == "__main__":
    main()
