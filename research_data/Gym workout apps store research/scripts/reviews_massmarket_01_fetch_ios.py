#!/usr/bin/env python3
"""Fetch App Store customer reviews (public reviews RSS) for the mass-market
workout apps in reviews_massmarket_roster.json.  Collection date 11 Dec 2026.

Plan per app (see the research brief):
  * US storefront: pages 1-10 sorted mostrecent, pages 1-4 sorted mosthelpful
  * the five largest apps ("top5" in the roster): AU and GB pages 1-4 mostrecent

Endpoint (documented, public):
  https://itunes.apple.com/{cc}/rss/customerreviews/page={p}/id={app_id}/sortby={sort}/json

Politeness: sequential, one request every ~1.2 s, 60 s back-off on 403/429.
Raw pages are cached OUTSIDE the repo (RAW_DIR) so a rerun never refetches.
Reviewer names and profile links ("author") are removed BEFORE a page is
written to the cache; nothing personal is stored anywhere.
"""
import datetime as dt
import gzip
import json
import os
import re
import sys
import time

import requests

HERE = os.path.dirname(os.path.abspath(__file__))
ROSTER = os.path.join(HERE, "reviews_massmarket_roster.json")
RAW_DIR = os.environ.get(
    "RM_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_massmarket")
IOS_DIR = os.path.join(RAW_DIR, "ios")
FETCH_LOG = os.path.join(RAW_DIR, "fetch_log_ios.jsonl")
GAP_S = float(os.environ.get("RM_IOS_GAP_S", "1.2"))

US_RECENT_PAGES = range(1, 11)
US_HELPFUL_PAGES = range(1, 5)
INTL_COUNTRIES = ["au", "gb"]
INTL_RECENT_PAGES = range(1, 5)


def now_utc():
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def log(msg):
    print(f"[{now_utc()}] {msg}", flush=True)


def cache_path(cc, app_id, sort, page):
    return os.path.join(IOS_DIR, cc, app_id, f"{sort}_p{page:02d}.json.gz")


EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+")


def scrub_entry(e):
    """Drop author name / profile uri and blank e-mail addresses in the text."""
    e = dict(e)
    e.pop("author", None)
    e.pop("link", None)
    for k in ("title", "content"):
        v = e.get(k)
        if isinstance(v, dict) and isinstance(v.get("label"), str):
            v = dict(v)
            v["label"] = EMAIL_RE.sub("[email]", v["label"])
            e[k] = v
    return e


def strip_personal(feed_json):
    """Return the list of review entries without author name / profile uri."""
    feed = (feed_json or {}).get("feed", {})
    entries = feed.get("entry", [])
    if isinstance(entries, dict):
        entries = [entries]
    out = []
    for e in entries:
        if "im:rating" not in e:      # the app's own metadata entry (old feed format)
            continue
        out.append(scrub_entry(e))
    return out


def sanitize_cache():
    """Re-apply scrub_entry() to every cached page (idempotent)."""
    n = 0
    for root, _dirs, files in os.walk(IOS_DIR):
        for fn in files:
            if not fn.endswith(".json.gz"):
                continue
            path = os.path.join(root, fn)
            with gzip.open(path, "rt", encoding="utf-8") as fh:
                d = json.load(fh)
            new = [scrub_entry(e) for e in d["entries"]]
            if new != d["entries"]:
                d["entries"] = new
                tmp = path + ".tmp"
                with gzip.open(tmp, "wt", encoding="utf-8") as fh:
                    json.dump(d, fh, ensure_ascii=False)
                os.replace(tmp, path)
                n += 1
    log(f"sanitize_cache: rewrote {n} cached pages")


class Fetcher:
    def __init__(self):
        self.s = requests.Session()
        self.s.headers["User-Agent"] = "Mozilla/5.0 (compatible; store-research-script/1.0)"
        self.s.headers["Accept"] = "application/json, */*;q=0.5"
        self.n = 0

    def _log(self, rec):
        with open(FETCH_LOG, "a", encoding="utf-8") as f:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

    def get_json(self, url):
        backoffs = [60, 90, 120, 120]
        for attempt in range(5):
            started = now_utc()
            t0 = time.time()
            try:
                r = self.s.get(url, timeout=90)
            except requests.exceptions.ProxyError as e:
                self._log({"url": url, "started": started, "error": f"ProxyError {e}"[:300]})
                raise
            except requests.RequestException as e:
                self._log({"url": url, "started": started, "error": repr(e)[:300], "attempt": attempt})
                time.sleep(15 * (attempt + 1))
                continue
            self.n += 1
            self._log({"url": url, "started": started, "status": r.status_code,
                       "bytes": len(r.content), "elapsed_s": round(time.time() - t0, 2),
                       "attempt": attempt})
            if r.status_code in (403, 429):
                wait = backoffs[min(attempt, len(backoffs) - 1)]
                log(f"  HTTP {r.status_code} -> backing off {wait}s")
                time.sleep(wait)
                continue
            if r.status_code >= 500:
                time.sleep(15 * (attempt + 1))
                continue
            time.sleep(GAP_S)
            if r.status_code != 200:
                return r.status_code, None, started
            try:
                return 200, r.json(), started
            except ValueError:
                return 200, None, started
        return -1, None, now_utc()


def fetch_feed(f, cc, app_id, sort, pages):
    """Fetch consecutive pages; stop at the first empty page."""
    total = 0
    for p in pages:
        path = cache_path(cc, app_id, sort, p)
        if os.path.exists(path):
            with gzip.open(path, "rt", encoding="utf-8") as fh:
                cached = json.load(fh)
            n = len(cached["entries"])
            total += n
            if n == 0:
                break
            continue
        url = (f"https://itunes.apple.com/{cc}/rss/customerreviews/page={p}/id={app_id}"
               f"/sortby={sort}/json")
        # The feed occasionally returns an empty page for no reason: ask up to 3 times
        # (5 s apart) before accepting "no more reviews".
        for attempt in range(3):
            status, body, started = f.get_json(url)
            entries = strip_personal(body) if body else []
            if entries:
                break
            time.sleep(5)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        tmp = path + ".tmp"
        with gzip.open(tmp, "wt", encoding="utf-8") as fh:
            json.dump({"_meta": {"url": url, "fetched_utc": started, "status": status,
                                 "country": cc, "app_id": app_id, "sort": sort, "page": p},
                       "entries": entries}, fh, ensure_ascii=False)
        os.replace(tmp, path)
        total += len(entries)
        if not entries:
            break
    return total


def main():
    roster = json.load(open(ROSTER, encoding="utf-8"))["apps"]
    if sys.argv[1:] == ["--sanitize-cache"]:
        sanitize_cache()
        return
    if sys.argv[1:] == ["--drop-empty-pages"]:
        # forget cached empty pages so that the next run asks for them again
        n = 0
        for root, _dirs, files in os.walk(IOS_DIR):
            for fn in files:
                if fn.endswith(".json.gz"):
                    path = os.path.join(root, fn)
                    with gzip.open(path, "rt", encoding="utf-8") as fh:
                        if not json.load(fh)["entries"]:
                            os.remove(path)
                            n += 1
        log(f"dropped {n} cached empty pages")
        return
    only = set(sys.argv[1:])
    f = Fetcher()
    for a in roster:
        if not a.get("ios_id"):
            continue
        if only and a["key"] not in only:
            continue
        aid = a["ios_id"]
        n1 = fetch_feed(f, "us", aid, "mostrecent", US_RECENT_PAGES)
        n2 = fetch_feed(f, "us", aid, "mosthelpful", US_HELPFUL_PAGES)
        msg = f"{a['key']:28s} us recent={n1} helpful={n2}"
        if a.get("top5"):
            for cc in INTL_COUNTRIES:
                n = fetch_feed(f, cc, aid, "mostrecent", INTL_RECENT_PAGES)
                msg += f" {cc}={n}"
        log(msg + f"  (requests so far {f.n})")
    log(f"done, {f.n} HTTP requests this run")


if __name__ == "__main__":
    main()
