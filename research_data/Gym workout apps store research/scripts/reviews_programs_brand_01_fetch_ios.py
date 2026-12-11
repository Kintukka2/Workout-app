#!/usr/bin/env python3
"""App Store review harvest for the program-led / creator-led / brand training
app study (collection date 11 December 2026).

Endpoint (public, documented in the project README):
  https://itunes.apple.com/{cc}/rss/customerreviews/page={1..10}/id={app_id}/sortby={mostrecent|mosthelpful}/json
50 reviews per page, 10 pages at most.

Plan per app (see reviews_programs_brand_apps.json):
  US  : pages 1-10 mostrecent + pages 1-4 mosthelpful
  AU/GB ("big5", the five largest apps)      : pages 1-4 mostrecent
  home-market storefront ("home", extension) : pages 1-4 mostrecent
  home-market storefront ("home_full", ext.) : pages 1-10 mostrecent + 1-4 mosthelpful

Politeness: one connection, one request every MIN_GAP seconds (default 1.5 s),
60 s back-off on 403 / 429, raw pages cached (gzip) outside the repo so a
rerun never refetches.  Paging for a feed stops at the first empty page.

Privacy: the reviewer name / profile link (`author`) is removed from every
entry BEFORE the page is written to the cache.
"""
import gzip
import json
import os
import sys
import time
import datetime as dt

import requests

HERE = os.path.dirname(os.path.abspath(__file__))
RAW_DIR = os.environ.get("REV_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_programs_brand/ios")
MIN_GAP = float(os.environ.get("REV_MIN_GAP", "1.5"))
LOG = os.path.join(RAW_DIR, "fetch_log.jsonl")


def now():
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def plan(apps):
    out = []
    for a in apps:
        out += [(a, "us", "mostrecent", p) for p in range(1, 11)]
        out += [(a, "us", "mosthelpful", p) for p in range(1, 5)]
        for cc, kind in a.get("ios_extra", {}).items():
            if kind == "home_full":
                out += [(a, cc, "mostrecent", p) for p in range(1, 11)]
                out += [(a, cc, "mosthelpful", p) for p in range(1, 5)]
            else:
                out += [(a, cc, "mostrecent", p) for p in range(1, 5)]
    return out


def cache_path(app_id, cc, sort, page):
    return os.path.join(RAW_DIR, f"{app_id}__{cc}__{sort}__p{page:02d}.json.gz")


def main():
    os.makedirs(RAW_DIR, exist_ok=True)
    apps = json.load(open(os.path.join(HERE, "reviews_programs_brand_apps.json")))["apps"]
    s = requests.Session()
    s.headers["User-Agent"] = "Mozilla/5.0 (compatible; store-research-script/1.0)"
    s.headers["Accept"] = "application/json"
    exhausted = set()  # (app_id, cc, sort) feeds that returned an empty page
    prev_count = {}    # (app_id, cc, sort, page) -> number of reviews on that page
    n_fetch = n_cache = 0
    last = 0.0
    for a, cc, sort, page in plan(apps):
        key = (a["ios_id"], cc, sort)
        path = cache_path(a["ios_id"], cc, sort, page)
        if os.path.exists(path):
            n_cache += 1
            with gzip.open(path, "rt", encoding="utf-8") as f:
                n = len(json.load(f)["entries"])
            prev_count[key + (page,)] = n
            if not n:
                exhausted.add(key)
            continue
        if key in exhausted:
            continue
        url = f"https://itunes.apple.com/{cc}/rss/customerreviews/page={page}/id={a['ios_id']}/sortby={sort}/json"
        body = None
        # The feed occasionally answers 200 with an empty feed although more reviews exist.  An empty page
        # that follows a full page (or an empty page 1) is therefore re-requested up to 3 times, 6 s apart,
        # before it is accepted as the end of the feed.
        prev_full = page == 1 or prev_count.get(key + (page - 1,), 0) >= 50
        empty_retries = 3 if prev_full else 0
        for attempt in range(5 + empty_retries):
            wait = last + MIN_GAP - time.time()
            if wait > 0:
                time.sleep(wait)
            last = time.time()
            started = now()
            try:
                r = s.get(url, timeout=60)
            except requests.RequestException as e:
                with open(LOG, "a") as f:
                    f.write(json.dumps({"t": started, "url": url, "error": repr(e)[:200], "attempt": attempt}) + "\n")
                time.sleep(20 * (attempt + 1))
                continue
            with open(LOG, "a") as f:
                f.write(json.dumps({"t": started, "url": url, "status": r.status_code, "bytes": len(r.content), "attempt": attempt}) + "\n")
            if r.status_code in (403, 429):
                print(f"  HTTP {r.status_code} -> back off 60 s", flush=True)
                time.sleep(60)
                continue
            if r.status_code >= 500:
                time.sleep(15 * (attempt + 1))
                continue
            if r.status_code != 200:
                print(f"  HTTP {r.status_code} for {url} -> treated as empty", flush=True)
                body = {"feed": {}}
                break
            try:
                body = r.json()
            except ValueError:
                time.sleep(10)
                continue
            if not body.get("feed", {}).get("entry") and empty_retries > 0:
                empty_retries -= 1
                print(f"  empty page after a full one ({a['app']} {cc} {sort} p{page}) -> retry in 6 s", flush=True)
                time.sleep(6)
                continue
            break
        if body is None:
            print(f"GIVING UP {url}", flush=True)
            continue
        entries = body.get("feed", {}).get("entry", [])
        if isinstance(entries, dict):
            entries = [entries]
        for e in entries:
            e.pop("author", None)  # reviewer name + profile URI: never stored
        with gzip.open(path + ".tmp", "wt", encoding="utf-8") as f:
            json.dump({"_meta": {"url": url, "fetched_at": started, "app": a["app"], "app_id": a["ios_id"],
                                 "country": cc, "sort": sort, "page": page}, "entries": entries}, f, ensure_ascii=False)
        os.replace(path + ".tmp", path)
        n_fetch += 1
        prev_count[key + (page,)] = len(entries)
        if not entries:
            exhausted.add(key)
        print(f"[{started}] {a['app'][:24]:24s} {cc} {sort:11s} p{page:02d} -> {len(entries)} reviews", flush=True)
    print(f"done: fetched {n_fetch} pages, {n_cache} from cache", flush=True)


if __name__ == "__main__":
    sys.exit(main())
