#!/usr/bin/env python3
"""Fetch App Store customer reviews (public reviews RSS, JSON flavour) for the
strength-tracker app set (notes 14, data as of 11 December 2026).

Endpoint (documented in the project README, nothing else is called):
  https://itunes.apple.com/{cc}/rss/customerreviews/page={1..10}/id={app_id}/sortby={mostrecent|mosthelpful}/json

Plan (scripts/reviews_trackers_apps.json):
  * US: pages 1-10 sorted mostrecent, pages 1-4 sorted mosthelpful, every app on the App Store
  * AU and GB: pages 1-4 mostrecent for the five largest apps

Privacy: the feed carries the reviewer's display name and profile URI.  Both
are dropped BEFORE anything is written to disk (cache included).  The store's
review id is replaced by a 12-hex-digit SHA-1 prefix that is only used to
de-duplicate reviews that appear in both sort orders.

Politeness: one connection, about 0.7 requests per second, 60 s+ back-off on
403 / 429 (ios_common.Fetcher).  Every page is cached (gzip) under RAW so a
rerun never refetches.

Feed quirk (observed 11 Dec 2026): the JSON flavour sometimes answers HTTP 200
with an empty feed for a page that does hold reviews (e.g. Liftoff US
mosthelpful page 4, StrengthLog US mostrecent page 3, StrongLifts AU
mostrecent page 1), and the empty answer can persist for minutes.  An empty
JSON page is therefore re-requested in the feed's XML flavour (same public RSS
feed, ".../xml" instead of ".../json"); a series ends only when both flavours
are empty.

Usage: python3 reviews_trackers_01_fetch_ios.py
"""
import hashlib
import json
import os
import sys
import xml.etree.ElementTree as ET

RAW = os.environ.get("REVIEWS_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_trackers")
os.environ.setdefault("IOS_RAW_DIR", os.path.join(RAW, "ios"))  # fetch log of ios_common goes here

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ios_common import Fetcher, log, read_cache, write_cache  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
CFG = json.load(open(os.path.join(HERE, "reviews_trackers_apps.json"), encoding="utf-8"))
IOS_RAW = os.path.join(RAW, "ios")
URL = "https://itunes.apple.com/{cc}/rss/customerreviews/page={page}/id={app_id}/sortby={sort}/json"
FAILED = []  # (app, country, sort, page) that could not be fetched after retries


def lab(entry, key):
    v = entry.get(key)
    if isinstance(v, dict):
        return v.get("label")
    return None


def strip_entry(e):
    """Keep only non-personal fields of one feed entry."""
    rid = lab(e, "id") or ""
    return {
        "rid": hashlib.sha1(("ios:" + rid).encode()).hexdigest()[:12],
        "rating": lab(e, "im:rating"),
        "version": lab(e, "im:version"),
        "title": lab(e, "title"),
        "text": lab(e, "content"),
        "date": lab(e, "updated"),
        "vote_sum": lab(e, "im:voteSum"),
        "vote_count": lab(e, "im:voteCount"),
    }


NS = {"a": "http://www.w3.org/2005/Atom", "im": "http://itunes.apple.com/rss"}


def parse_xml(text):
    """Entries of the XML flavour, reduced to the same non-personal fields."""
    out = []
    try:
        root = ET.fromstring(text)
    except ET.ParseError:
        return out
    for e in root.findall("a:entry", NS):
        rating = e.findtext("im:rating", default=None, namespaces=NS)
        if rating is None:
            continue
        body = None
        for c in e.findall("a:content", NS):
            if c.get("type") == "text":
                body = c.text
        rid = e.findtext("a:id", default="", namespaces=NS)
        out.append({
            "rid": hashlib.sha1(("ios:" + rid).encode()).hexdigest()[:12],
            "rating": rating,
            "version": e.findtext("im:version", default=None, namespaces=NS),
            "title": e.findtext("a:title", default=None, namespaces=NS),
            "text": body,
            "date": e.findtext("a:updated", default=None, namespaces=NS),
            "vote_sum": e.findtext("im:voteSum", default=None, namespaces=NS),
            "vote_count": e.findtext("im:voteCount", default=None, namespaces=NS),
        })
    return out


def cache_path(app_id, cc, sort, page):
    return os.path.join(IOS_RAW, f"{app_id}__{cc}__{sort}__p{page:02d}.json.gz")


def fetch_series(fx, app, app_id, cc, sort, pages):
    total = 0
    for page in range(1, pages + 1):
        path = cache_path(app_id, cc, sort, page)
        if os.path.exists(path):
            c = read_cache(path)
            n = len(c["body"])
            total += n
            if n == 0:
                break
            continue
        url = URL.format(cc=cc, page=page, app_id=app_id, sort=sort)
        try:
            r, started = fx.get(url, kind="ios_reviews", sleep_after=1.4, max_retries=4)
        except RuntimeError as e:  # persistent 5xx / rate limit: record it, do not cache, move on
            log(f"  {app} {cc} {sort} p{page}: FAILED ({e}) - not cached, series stopped")
            FAILED.append((app, cc, sort, page))
            break
        meta = {"url": url, "fetched_at": started, "status": r.status_code, "app": app,
                "app_id": app_id, "country": cc, "sort": sort, "page": page}
        entries = []
        if r.status_code == 200:
            try:
                feed = r.json().get("feed", {})
            except ValueError:
                feed = {}
                meta["parse_error"] = True
            raw = feed.get("entry", [])
            if isinstance(raw, dict):
                raw = [raw]
            # the JSON feed lists reviews only; guard against a non-review entry anyway
            entries = [strip_entry(e) for e in raw if "im:rating" in e]
        else:
            meta["note"] = "non-200 treated as end of feed"
        if not entries:
            # JSON flavour empty: confirm with the XML flavour before calling it the end
            xurl = url[:-len("json")] + "xml"
            try:
                xr, xstarted = fx.get(xurl, kind="ios_reviews_xml", sleep_after=1.4, max_retries=4)
                meta["xml_check"] = {"url": xurl, "fetched_at": xstarted, "status": xr.status_code}
                if xr.status_code == 200:
                    entries = parse_xml(xr.text)
                    if entries:
                        meta["flavour"] = "xml"
            except RuntimeError as e:
                meta["xml_check"] = {"url": xurl, "error": str(e)[:200]}
        write_cache(path, meta, entries)
        total += len(entries)
        log(f"  {app} {cc} {sort} p{page}: HTTP {r.status_code}, {len(entries)} reviews")
        if not entries:
            break
    return total


def fetch_lookup(fx):
    """Store-reported rating average / count per storefront (iTunes lookup API), used as the
    all-time benchmark in the statistics.  Only non-personal app fields are kept."""
    ids = [a["ios_id"] for a in CFG["apps"] if a["ios_id"]]
    for cc in ("us", "gb", "au"):
        path = os.path.join(IOS_RAW, f"lookup_{cc}.json.gz")
        if os.path.exists(path):
            continue
        url = "https://itunes.apple.com/lookup"
        r, started = fx.get(url, params={"id": ",".join(ids), "country": cc}, kind="ios_lookup", sleep_after=1.4, max_retries=4)
        rows = []
        if r.status_code == 200:
            for x in r.json().get("results", []):
                rows.append({"app_id": str(x.get("trackId")), "name": x.get("trackName"),
                             "avg_rating": x.get("averageUserRating"), "rating_count": x.get("userRatingCount"),
                             "avg_rating_current_version": x.get("averageUserRatingForCurrentVersion"),
                             "rating_count_current_version": x.get("userRatingCountForCurrentVersion"),
                             "version": x.get("version"), "current_version_release_date": x.get("currentVersionReleaseDate")})
        write_cache(path, {"url": r.url, "fetched_at": started, "status": r.status_code, "country": cc}, rows)
        log(f"  lookup {cc}: HTTP {r.status_code}, {len(rows)} apps")


def main():
    os.makedirs(IOS_RAW, exist_ok=True)
    fx = Fetcher(sleep_after=1.4)
    fetch_lookup(fx)
    plan = CFG["ios_plan"]
    summary = []
    for a in CFG["apps"]:
        if not a["ios_id"]:
            continue
        for sort, pages in plan["us"].items():
            n = fetch_series(fx, a["app"], a["ios_id"], "us", sort, pages)
            summary.append((a["app"], "us", sort, n))
    # extra storefronts after all US work, so the priority data lands first
    for a in CFG["apps"]:
        if not a["ios_id"]:
            continue
        for cc in a.get("ios_extra_countries", []):
            for sort, pages in plan["extra"].items():
                n = fetch_series(fx, a["app"], a["ios_id"], cc, sort, pages)
                summary.append((a["app"], cc, sort, n))
    log("done")
    for row in summary:
        print("\t".join(str(x) for x in row))
    if FAILED:
        print("FAILED PAGES (rerun to retry):", FAILED)


if __name__ == "__main__":
    main()
