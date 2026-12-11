#!/usr/bin/env python3
"""Keyword search via the public iTunes Search API.

  https://itunes.apple.com/search?term={keyword}&entity=software&country={cc}&limit=200

Rate limit is ~20 calls/minute: the fetcher sleeps >= 4 s after every call and
backs off 60-120 s on HTTP 403/429.  One gzip cache file per (country, keyword);
a rerun skips everything already cached.

The order of `results` is kept exactly as returned (rank = position, 1-based).
"""
import sys

from ios_common import (SEARCH_DIR, SEARCH_PLAN, Fetcher, log, os, sha1_hex,
                        slim_app, slug, write_cache)

API = "https://itunes.apple.com/search"


def cache_path(cc, kw):
    return os.path.join(SEARCH_DIR, cc, f"{slug(kw)}.json.gz")


def main():
    f = Fetcher(sleep_after=4.2)
    todo = [(cc, kw) for cc, kws in SEARCH_PLAN for kw in kws if not os.path.exists(cache_path(cc, kw))]
    log(f"search: {len(todo)} calls to make")
    for i, (cc, kw) in enumerate(todo, 1):
        params = {"term": kw, "entity": "software", "country": cc, "limit": 200}
        r, started = f.get(API, params=params, kind="search")
        if r.status_code != 200:
            log(f"FAILED {cc} '{kw}' -> HTTP {r.status_code}")
            continue
        try:
            d = r.json()
        except ValueError:
            log(f"FAILED {cc} '{kw}' -> non-JSON body ({len(r.content)} bytes)")
            continue
        results = d.get("results", [])
        meta = {
            "url": r.url, "country": cc, "keyword": kw, "fetched_at_utc": started,
            "http_status": r.status_code, "server_date": r.headers.get("date"),
            "raw_bytes": len(r.content), "raw_sha1": sha1_hex(r.content),
            "resultCount": d.get("resultCount"), "n_results": len(results),
            "stripped": "see ios_common.slim_app(for_search=True)",
        }
        body = {"resultCount": d.get("resultCount"), "results": [slim_app(x, for_search=True) for x in results]}
        write_cache(cache_path(cc, kw), meta, body)
        log(f"[{i}/{len(todo)}] {cc} '{kw}' -> {len(results)} results")
    log("search done")


if __name__ == "__main__":
    sys.exit(main())
