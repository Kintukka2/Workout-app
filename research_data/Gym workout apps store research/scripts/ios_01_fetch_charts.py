#!/usr/bin/env python3
"""Fetch the legacy iTunes RSS top charts (JSON) for 5 storefronts.

  https://itunes.apple.com/{cc}/rss/{chart}/limit=200/genre=6013/json   (Health & Fitness)
  https://itunes.apple.com/{cc}/rss/{chart}/limit=200/json              (overall)

chart in topfreeapplications | toppaidapplications | topgrossingapplications.
One gzip cache file per feed; existing cache files are never refetched.
Note: the feed is requested with limit=200 as specified, but the endpoint
returns at most 100 entries (observed 11 Dec 2026); the number returned is
stored in the cache meta and in ios_collection_log.csv.
"""
import sys

from ios_common import (CHART_DIR, CHARTS, COUNTRIES, HF_GENRE, Fetcher, log,
                        os, read_cache, sha1_hex, write_cache)


def feed_url(cc, chart, scope):
    genre = f"/genre={HF_GENRE}" if scope == "health_fitness" else ""
    return f"https://itunes.apple.com/{cc}/rss/{chart}/limit=200{genre}/json"


def slim_entry(e):
    e = dict(e)
    e.pop("im:image", None)
    e.pop("summary", None)
    links = e.get("link")
    if isinstance(links, list):  # keep the store link, drop the screenshot preview link
        e["link"] = [l for l in links if l.get("attributes", {}).get("rel") == "alternate"]
    return e


def main():
    f = Fetcher(sleep_after=2.0)
    n_new = 0
    for cc in COUNTRIES:
        for chart, chart_name in CHARTS.items():
            for scope in ("health_fitness", "overall"):
                path = os.path.join(CHART_DIR, f"{cc}_{chart_name}_{scope}.json.gz")
                if os.path.exists(path):
                    continue
                url = feed_url(cc, chart, scope)
                r, started = f.get(url, kind="chart")
                if r.status_code != 200:
                    log(f"FAILED {url} -> HTTP {r.status_code}")
                    continue
                feed = r.json().get("feed", {})
                entries = feed.get("entry", [])
                if isinstance(entries, dict):
                    entries = [entries]
                meta = {
                    "url": url, "country": cc, "chart": chart_name, "scope": scope,
                    "fetched_at_utc": started, "http_status": r.status_code,
                    "server_date": r.headers.get("date"), "raw_bytes": len(r.content),
                    "raw_sha1": sha1_hex(r.content), "n_entries": len(entries),
                    "feed_updated": feed.get("updated", {}).get("label"),
                    "feed_title": feed.get("title", {}).get("label"),
                    "x_cache": r.headers.get("x-cache"),
                    "stripped": "entry.im:image, entry.summary, entry.link[rel=enclosure]",
                }
                body = {k: v for k, v in feed.items() if k != "entry"}
                body["entry"] = [slim_entry(e) for e in entries]
                write_cache(path, meta, body)
                n_new += 1
                log(f"{cc} {chart_name:12s} {scope:14s} n={len(entries):3d} updated={meta['feed_updated']}")
    log(f"charts done; {n_new} new feeds fetched")
    # summary
    for fn in sorted(os.listdir(CHART_DIR)):
        if fn.endswith(".json.gz"):
            m = read_cache(os.path.join(CHART_DIR, fn))["_meta"]
            print(f"{fn:45s} n={m['n_entries']:3d} fetched={m['fetched_at_utc']} updated={m['feed_updated']}")


if __name__ == "__main__":
    sys.exit(main())
