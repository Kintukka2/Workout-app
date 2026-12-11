#!/usr/bin/env python3
"""Build the review corpus for the program-led / creator-led / brand training
app study from the cached raw pages (see reviews_programs_brand_01_fetch_ios.py
and reviews_programs_brand_02_fetch_gp.mjs).

Output: ../reviews/programs_brand/reviews_programs_brand.jsonl.gz
One JSON object per review:
  rid            corpus row number (stable for a given build; used by the quote file)
  store          appstore | googleplay
  country        storefront (us / gb / au); Google Play: us (lang en)
  app, app_id    study name and store id
  rating         1-5
  date           review timestamp, UTC ISO 8601
  version        app version the review was written on ('' if not exposed)
  title          review title (App Store only)
  text           review body
  thumbs_up      App Store: im:voteSum (net helpful votes); Google Play: thumbsUp
  vote_count     App Store: im:voteCount (all helpful / not-helpful votes); Google Play: null
  developer_reply, reply_date   Google Play only (the App Store RSS feed does not carry developer responses)
  sample         recent | helpful | recent+helpful  (which feed(s) the review came from)

No reviewer names, avatars, profile links or store review ids are written.  Text fields pass through
reviews_programs_brand_scrub.py: first names in developer-reply greetings, e-mail addresses, @handles and
name sign-offs are replaced by [name] / [email] / [handle].
"""
import glob
import gzip
import json
import os
import datetime as dt

import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from reviews_programs_brand_scrub import scrub_reply, scrub_review  # noqa: E402

RAW = os.environ.get("REV_RAW_ROOT", "/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_programs_brand")
OUT_DIR = os.path.normpath(os.path.join(HERE, "..", "reviews", "programs_brand"))
OUT = os.path.join(OUT_DIR, "reviews_programs_brand.jsonl.gz")


def to_utc(s):
    if not s:
        return ""
    d = dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
    return d.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def lab(e, k):
    v = e.get(k)
    return v.get("label", "") if isinstance(v, dict) else ""


def main():
    apps = json.load(open(os.path.join(HERE, "reviews_programs_brand_apps.json")))["apps"]
    order = {a["app"]: i for i, a in enumerate(apps)}
    recs = {}  # key -> record
    # ---- App Store
    for path in sorted(glob.glob(os.path.join(RAW, "ios", "*.json.gz"))):
        with gzip.open(path, "rt", encoding="utf-8") as f:
            page = json.load(f)
        m = page["_meta"]
        sample = "recent" if m["sort"] == "mostrecent" else "helpful"
        for e in page["entries"]:
            if "im:rating" not in e:
                continue
            key = ("appstore", m["country"], m["app_id"], lab(e, "id"))
            r = recs.get(key)
            if r is None:
                recs[key] = {
                    "store": "appstore", "country": m["country"], "app": m["app"], "app_id": str(m["app_id"]),
                    "rating": int(lab(e, "im:rating")), "date": to_utc(lab(e, "updated")),
                    "version": lab(e, "im:version"), "title": lab(e, "title"), "text": lab(e, "content"),
                    "thumbs_up": int(lab(e, "im:voteSum") or 0), "vote_count": int(lab(e, "im:voteCount") or 0),
                    "developer_reply": None, "reply_date": None, "_samples": {sample},
                }
            else:
                r["_samples"].add(sample)
    # ---- Google Play
    for path in sorted(glob.glob(os.path.join(RAW, "gp", "*__p*.json"))):
        page = json.load(open(path, encoding="utf-8"))
        m = page["_meta"]
        sample = "recent" if m["sort"] == "newest" else "helpful"
        for e in page["data"]:
            if not e.get("score"):
                continue
            key = ("googleplay", "us", m["app_id"], e["id"])
            r = recs.get(key)
            if r is None:
                recs[key] = {
                    "store": "googleplay", "country": "us", "app": m["app"], "app_id": m["app_id"],
                    "rating": int(e["score"]), "date": to_utc(e.get("date")), "version": e.get("version") or "",
                    "title": "", "text": e.get("text") or "", "thumbs_up": int(e.get("thumbsUp") or 0), "vote_count": None,
                    "developer_reply": e.get("replyText") or None, "reply_date": to_utc(e.get("replyDate")) or None,
                    "_samples": {sample},
                }
            else:
                r["_samples"].add(sample)
    # ---- harvest log: one row per feed (what was requested, what came back, whether the feed ran out)
    feeds = {}
    for path in sorted(glob.glob(os.path.join(RAW, "ios", "*__p*.json.gz"))):
        with gzip.open(path, "rt", encoding="utf-8") as f:
            page = json.load(f)
        m = page["_meta"]
        k = ("appstore", m["country"], m["app"], str(m["app_id"]), "recent" if m["sort"] == "mostrecent" else "helpful")
        d = feeds.setdefault(k, {"pages": 0, "reviews": 0, "last_page_n": 0, "last_page": 0, "t0": m["fetched_at"], "t1": m["fetched_at"]})
        d["pages"] += 1
        d["reviews"] += len(page["entries"])
        if m["page"] > d["last_page"]:
            d["last_page"], d["last_page_n"] = m["page"], len(page["entries"])
        d["t0"], d["t1"] = min(d["t0"], m["fetched_at"]), max(d["t1"], m["fetched_at"])
    for path in sorted(glob.glob(os.path.join(RAW, "gp", "*__p*.json"))):
        page = json.load(open(path, encoding="utf-8"))
        m = page["_meta"]
        k = ("googleplay", "us", m["app"], m["app_id"], "recent" if m["sort"] == "newest" else "helpful")
        d = feeds.setdefault(k, {"pages": 0, "reviews": 0, "last_page_n": 0, "last_page": 0, "more": False, "t0": m["fetched_at"][:19] + "Z", "t1": m["fetched_at"][:19] + "Z"})
        d["pages"] += 1
        d["reviews"] += len(page["data"])
        if m["page"] > d["last_page"]:
            d["last_page"], d["last_page_n"], d["more"] = m["page"], len(page["data"]), bool(page.get("nextToken"))
        t = m["fetched_at"][:19] + "Z"
        d["t0"], d["t1"] = min(d["t0"], t), max(d["t1"], t)
    import csv
    with open(os.path.join(OUT_DIR, "harvest_log_programs_brand.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["store", "country", "app", "app_id", "feed", "pages_fetched", "reviews_returned", "feed_exhausted", "first_fetch_utc", "last_fetch_utc"])
        for k in sorted(feeds, key=lambda k: (order[k[2]], k[0], k[1], k[4])):
            d = feeds[k]
            exhausted = (d["last_page_n"] < 50) if k[0] == "appstore" else (not d["more"])
            w.writerow(list(k) + [d["pages"], d["reviews"], int(exhausted), d["t0"], d["t1"]])
    rows = sorted(recs.values(), key=lambda r: (order[r["app"]], r["store"], r["country"], r["date"]), reverse=False)
    os.makedirs(OUT_DIR, exist_ok=True)
    n_scrub = 0
    with gzip.open(OUT + ".tmp", "wt", encoding="utf-8", compresslevel=9) as f:
        for i, r in enumerate(rows, 1):
            # privacy scrub of text fields (names in reply greetings, e-mail addresses, handles, sign-offs)
            for k, fn in (("title", scrub_review), ("text", scrub_review), ("developer_reply", scrub_reply)):
                r[k], n = fn(r[k])
                n_scrub += n
            s = r.pop("_samples")
            r["sample"] = "recent+helpful" if len(s) == 2 else next(iter(s))
            out = {"rid": i}
            out.update(r)
            f.write(json.dumps(out, ensure_ascii=False) + "\n")
    os.replace(OUT + ".tmp", OUT)
    print(f"{len(rows)} reviews -> {OUT} ({os.path.getsize(OUT)/1e6:.2f} MB); {n_scrub} personal-data tokens scrubbed")
    from collections import Counter
    c = Counter((r["app"], r["store"], r["country"]) for r in rows)
    for a in apps:
        print(f"  {a['app']:26s}", "  ".join(f"{st[:2]}-{cc}:{n}" for (ap, st, cc), n in sorted(c.items()) if ap == a["app"]))


if __name__ == "__main__":
    main()
