#!/usr/bin/env python3
"""Per-app metadata via the public iTunes Lookup API.

  https://itunes.apple.com/lookup?id={comma-separated ids, <=150}&country={cc}

Every unique app id found in the chart and search caches is looked up in the
US storefront; ids that the US storefront does not return are looked up in the
storefront where they were seen.  The same id set is then looked up in the
other storefronts (default: au, gb, ca, de) to obtain storefront-specific
rating counts / prices.

Same rate limit as the search API (~20 calls/min): >= 4 s sleep after every
call, 60-120 s backoff on 403/429.  Each call is cached as one gzip batch
file whose meta lists the requested ids, so a rerun only requests ids that
were never requested before for that storefront.

Usage:  python3 ios_03_fetch_lookup.py [cc ...]      (default: us au gb ca de)
"""
import glob
import sys

from ios_common import (CHART_DIR, COUNTRIES, LOOKUP_DIR, SEARCH_DIR, Fetcher,
                        log, os, read_cache, sha1_hex, slim_app, write_cache)

BATCH = 150


def collect_ids():
    """app_id -> ordered list of storefronts where it was seen."""
    seen = {}
    for p in sorted(glob.glob(os.path.join(CHART_DIR, "*.json.gz"))):
        c = read_cache(p)
        cc = c["_meta"]["country"]
        for e in c["body"]["entry"]:
            seen.setdefault(int(e["id"]["attributes"]["im:id"]), [])
            if cc not in seen[int(e["id"]["attributes"]["im:id"])]:
                seen[int(e["id"]["attributes"]["im:id"])].append(cc)
    for p in sorted(glob.glob(os.path.join(SEARCH_DIR, "*", "*.json.gz"))):
        c = read_cache(p)
        cc = c["_meta"]["country"]
        for r in c["body"]["results"]:
            if "trackId" not in r:
                continue
            seen.setdefault(int(r["trackId"]), [])
            if cc not in seen[int(r["trackId"])]:
                seen[int(r["trackId"])].append(cc)
    return seen


def requested_and_found(cc):
    req, found = set(), set()
    for p in glob.glob(os.path.join(LOOKUP_DIR, cc, "batch_*.json.gz")):
        c = read_cache(p)
        req.update(c["_meta"]["requested_ids"])
        found.update(c["_meta"]["found_ids"])
    return req, found


def fetch_batches(f, cc, ids):
    ids = sorted(ids)
    os.makedirs(os.path.join(LOOKUP_DIR, cc), exist_ok=True)
    n_batches = (len(ids) + BATCH - 1) // BATCH
    for b in range(n_batches):
        chunk = ids[b * BATCH:(b + 1) * BATCH]
        url = f"https://itunes.apple.com/lookup?id={','.join(map(str, chunk))}&country={cc}"
        r, started = f.get(url, kind="lookup")
        if r.status_code != 200:
            log(f"FAILED lookup {cc} batch {b + 1}/{n_batches} -> HTTP {r.status_code}")
            continue
        d = r.json()
        results = [x for x in d.get("results", []) if x.get("trackId")]
        found = sorted({int(x["trackId"]) for x in results})
        meta = {
            "url": url if len(url) < 300 else url[:300] + "...", "country": cc,
            "fetched_at_utc": started, "http_status": r.status_code,
            "server_date": r.headers.get("date"), "raw_bytes": len(r.content),
            "raw_sha1": sha1_hex(r.content), "requested_ids": chunk, "found_ids": found,
            "resultCount": d.get("resultCount"), "stripped": "see ios_common.slim_app()",
        }
        body = {"resultCount": d.get("resultCount"), "results": [slim_app(x) for x in results]}
        name = f"batch_{started.replace(':', '').replace('-', '')}_{sha1_hex(','.join(map(str, chunk)).encode())[:8]}.json.gz"
        write_cache(os.path.join(LOOKUP_DIR, cc, name), meta, body)
        log(f"lookup {cc} batch {b + 1}/{n_batches}: requested {len(chunk)}, found {len(found)}")


def main():
    countries = [a for a in sys.argv[1:] if not a.startswith("-")] or ["us", "au", "gb", "ca", "de"]
    seen = collect_ids()
    all_ids = set(seen)
    log(f"unique app ids in charts + search: {len(all_ids)}")
    f = Fetcher(sleep_after=4.2)
    for cc in countries:
        req, found = requested_and_found(cc)
        todo = all_ids - req
        log(f"{cc}: {len(req)} ids already requested ({len(found)} found); {len(todo)} to request")
        if todo:
            fetch_batches(f, cc, todo)
        if cc == "us":
            # ids the US storefront does not carry: look them up where they were seen
            req, found = requested_and_found("us")
            missing = all_ids - found
            log(f"us: {len(missing)} ids not returned by the US storefront")
            by_cc = {}
            for i in missing:
                for c2 in seen[i]:
                    if c2 != "us":
                        by_cc.setdefault(c2, set()).add(i)
                        break
            for c2 in [c for c in COUNTRIES if c in by_cc]:
                req2, _ = requested_and_found(c2)
                todo2 = by_cc[c2] - req2
                if todo2:
                    log(f"fallback lookup in {c2}: {len(todo2)} ids")
                    fetch_batches(f, c2, todo2)
    for cc in COUNTRIES:
        req, found = requested_and_found(cc)
        log(f"SUMMARY {cc}: requested {len(req)}, found {len(found)}")


if __name__ == "__main__":
    sys.exit(main())
