#!/usr/bin/env python3
"""Fetch App Store customer reviews (public RSS feed) for the AI-planner / human-coaching app set.

Endpoint (documented in the project README, section 2):
  https://itunes.apple.com/{cc}/rss/customerreviews/page={1..10}/id={app_id}/sortby={mostrecent|mosthelpful}/json
  (50 reviews per page, 10 pages at most)

Plan per app (reviews_ai_coaching_apps.json):
  US  : pages 1-10 sorted mostrecent, pages 1-4 sorted mosthelpful
  GB, AU (apps with ios_extra_countries): pages 1-4 sorted mostrecent

Politeness: one request at a time, >= 1.0 s between request starts, 60 s back-off on 403 / 429,
short back-off on other errors, every response cached so a rerun never refetches.

Privacy: the reviewer block (`author`: display name and profile URI) is removed from every entry
BEFORE the response is written to the cache.  Nothing that identifies a reviewer is stored.

Cache: RAW_DIR/ios/{app_id}_{cc}_{sort}_p{page}.json.gz  (outside the repo)
"""
import gzip
import json
import os
import sys
import time
import datetime as dt

import requests

HERE = os.path.dirname(os.path.abspath(__file__))
RAW_DIR = os.environ.get(
    "REVIEWS_AI_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_ai_coaching")
IOS_RAW = os.path.join(RAW_DIR, "ios")
MIN_GAP_S = max(1.0, float(os.environ.get("REVIEWS_AI_IOS_GAP_S", "1.0")))
URL = "https://itunes.apple.com/{cc}/rss/customerreviews/page={page}/id={app_id}/sortby={sort}/json"
# Same feed without the page segment (= page 1).  Used only when the page=1 URL answers with an empty feed
# although the app has reviews (seen for one app on 2026-12-11: page=1 empty, page=2 and the default URL full).
URL_DEFAULT_PAGE = "https://itunes.apple.com/{cc}/rss/customerreviews/id={app_id}/sortby={sort}/json"

RECHECK_EMPTY = "--recheck-empty" in sys.argv

_last = [0.0]


def now_utc():
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def log(msg):
    print(f"[{now_utc()}] {msg}", flush=True)


def gate():
    wait = _last[0] + MIN_GAP_S - time.time()
    if wait > 0:
        time.sleep(wait)
    _last[0] = time.time()


def cache_path(app_id, cc, sort, page):
    return os.path.join(IOS_RAW, f"{app_id}_{cc}_{sort}_p{page}.json.gz")


def strip_entries(feed):
    """Return the review entries of a feed with the reviewer block removed."""
    entries = feed.get("entry", [])
    if isinstance(entries, dict):
        entries = [entries]
    out = []
    for e in entries:
        if "im:rating" not in e:      # app-metadata entry of older feed layouts
            continue
        e = dict(e)
        e.pop("author", None)          # reviewer display name + profile URI
        out.append(e)
    return out


ATOM = "{http://www.w3.org/2005/Atom}"
IM = "{http://itunes.apple.com/rss}"


def parse_xml_entries(text):
    """Parse the Atom (XML) rendering of the same feed into the JSON entry shape, without the author."""
    import xml.etree.ElementTree as ET
    root = ET.fromstring(text)
    out = []
    for e in root.iter(ATOM + "entry"):
        rating = e.findtext(IM + "rating")
        if rating is None:
            continue
        content = ""
        for c in e.findall(ATOM + "content"):
            if c.get("type") == "text":
                content = c.text or ""
        out.append({
            "updated": {"label": e.findtext(ATOM + "updated") or ""},
            "im:rating": {"label": rating},
            "im:version": {"label": e.findtext(IM + "version") or ""},
            "id": {"label": e.findtext(ATOM + "id") or ""},
            "title": {"label": e.findtext(ATOM + "title") or ""},
            "content": {"label": content, "attributes": {"type": "text"}},
            "im:voteSum": {"label": e.findtext(IM + "voteSum") or "0"},
            "im:voteCount": {"label": e.findtext(IM + "voteCount") or "0"},
        })
    return out


def fetch_page_xml(session, app_id, cc, sort, page):
    """XML rendering of the same feed page.  Used only when the JSON rendering comes back empty for a page
    that should exist (Apple's JSON serialisation of some pages fails and returns an empty feed)."""
    url = URL.format(cc=cc, page=page, app_id=app_id, sort=sort)[:-len("json")] + "xml"
    gate()
    try:
        r = session.get(url, timeout=40)
        if r.status_code != 200:
            return [], r.status_code, url
        r.encoding = "utf-8"
        return parse_xml_entries(r.text), 200, url
    except Exception as exc:  # network or XML parse error: treat as empty, keep going
        log(f"  xml fallback failed: {str(exc)[:120]} — {url}")
        return [], -1, url


def fetch_page(session, app_id, cc, sort, page, default_page_url=False):
    """Fetch one page; returns (entries, status, url).  Raises after the retry budget is used up."""
    url = (URL_DEFAULT_PAGE if default_page_url else URL).format(cc=cc, page=page, app_id=app_id, sort=sort)
    attempt = 0
    while True:
        attempt += 1
        gate()
        try:
            r = session.get(url, timeout=40)
            status = r.status_code
        except requests.RequestException as exc:  # network / proxy error
            status, r = -1, None
            err = str(exc)[:160]
        if status == 200:
            try:
                feed = r.json().get("feed", {})
            except ValueError:
                feed = None
            if feed is not None:
                return strip_entries(feed), 200, url
            err = "invalid JSON"
        elif status in (403, 429):
            err = f"HTTP {status}"
        elif status == 400 and page > 1:
            # the feed answers 400 for pages past the end of the available reviews
            return [], 400, url
        elif status != -1:
            err = f"HTTP {status}"
        if attempt >= 5:
            raise RuntimeError(f"giving up on {url}: {err}")
        delay = 60 if status in (403, 429) else (5, 15, 30, 60)[attempt - 1]
        log(f"  retry {attempt}/4 in {delay}s — {err} — {url}")
        time.sleep(delay)


def main():
    cfg = json.load(open(os.path.join(HERE, "reviews_ai_coaching_apps.json"), encoding="utf-8"))
    os.makedirs(IOS_RAW, exist_ok=True)
    session = requests.Session()
    plan = []
    for a in cfg["apps"]:
        if not a.get("ios_id"):
            continue
        plan.append((a, "us", "mostrecent", 10))
        plan.append((a, "us", "mosthelpful", 4))
        for cc in a.get("ios_extra_countries", []):
            plan.append((a, cc, "mostrecent", 4))
    n_req = n_cached = n_rev = 0
    for a, cc, sort, max_page in plan:
        got = 0
        prev_n = 50
        for page in range(1, max_page + 1):
            path = cache_path(a["ios_id"], cc, sort, page)
            cached = None
            if os.path.exists(path):
                with gzip.open(path, "rt", encoding="utf-8") as f:
                    cached = json.load(f)
                # The feed sometimes answers HTTP 200 with an empty feed for a page that does exist.
                # With --recheck-empty an empty page that follows a full page (or is page 1) is
                # fetched again, at most twice.
                rechecks = cached["_meta"].get("rechecks", 0)
                if (RECHECK_EMPTY and not cached["entries"] and (page == 1 or prev_n == 50)
                        and (rechecks < 2 or not cached["_meta"].get("xml_tried"))):
                    cached = None
                else:
                    rechecks = 0
            if cached is not None:
                n_cached += 1
                n = len(cached["entries"])
            else:
                entries, status, url = fetch_page(session, a["ios_id"], cc, sort, page)
                n_req += 1
                if not entries and page == 1:
                    entries, status, url = fetch_page(session, a["ios_id"], cc, sort, page, default_page_url=True)
                    n_req += 1
                xml_tried = False
                if not entries and status == 200 and (page == 1 or prev_n == 50):
                    entries, status, url = fetch_page_xml(session, a["ios_id"], cc, sort, page)
                    n_req += 1
                    xml_tried = True
                meta = {"url": url, "fetched_at_utc": now_utc(), "status": status,
                        "app": a["app"], "app_id": a["ios_id"], "country": cc, "sort": sort,
                        "page": page, "n_entries": len(entries),
                        "rechecks": (rechecks + 1) if os.path.exists(path) else 0, "xml_tried": xml_tried,
                        "note": "reviewer (author) block removed before caching"}
                tmp = path + ".tmp"
                with gzip.open(tmp, "wt", encoding="utf-8") as f:
                    json.dump({"_meta": meta, "entries": entries}, f, ensure_ascii=False)
                os.replace(tmp, path)
                n = len(entries)
            got += n
            # Stop at the end of the feed: an empty page after a short page, or two empty pages in a row.
            # (A single empty page after a full one can be a feed hiccup, so the next page is still tried.)
            if n == 0 and (prev_n < 50 or page == 1):
                break
            prev_n = n
        n_rev += got
        log(f"{a['app']:<16} {cc} {sort:<11} reviews={got}")
    log(f"done: {n_req} requests, {n_cached} cached pages reused, {n_rev} review rows (before de-duplication)")


if __name__ == "__main__":
    sys.exit(main())
