#!/usr/bin/env python3
"""Spot checks against the public iTunes Lookup API (documented endpoint, bundleId or id parameter).
Usage: spot_itunes.py <cache_dir> <jobs.tsv>   jobs.tsv lines: kind(bundleId|id) <TAB> value <TAB> country
Polite: one request every 1.6 s, 60 s back-off on 403/429, every response cached (rerun never refetches)."""
import json, os, sys, time
import requests
cache, jobs = sys.argv[1], sys.argv[2]
s = requests.Session(); s.headers["User-Agent"] = "store-research-script/1.0"
for line in open(jobs, encoding="utf-8"):
    line = line.strip()
    if not line or line.startswith("#"): continue
    kind, value, cc = line.split("\t")
    fn = os.path.join(cache, f"{kind}__{value.replace('/', '_')}__{cc}.json")
    if os.path.exists(fn):
        d = json.load(open(fn, encoding="utf-8"))
    else:
        for attempt in range(3):
            r = s.get("https://itunes.apple.com/lookup", params={kind: value, "country": cc, "entity": "software"}, timeout=60)
            if r.status_code in (403, 429):
                print("  back-off 60 s on", r.status_code, flush=True); time.sleep(60); continue
            break
        try:
            body = r.json()
        except Exception:
            body = {"resultCount": -1, "raw": r.text[:300]}
        d = {"_meta": {"kind": kind, "value": value, "country": cc, "http": r.status_code,
                       "fetched_at_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}, "body": body}
        json.dump(d, open(fn, "w", encoding="utf-8"), ensure_ascii=False)
        time.sleep(1.6)
    res = d["body"].get("results") or []
    if res:
        a = res[0]
        print(f"HIT  {kind}={value} [{cc}] -> id{a.get('trackId')} | {a.get('trackName')} | {a.get('artistName')} | seller={a.get('sellerName')} | bundle={a.get('bundleId')} | ratings={a.get('userRatingCount')} avg={a.get('averageUserRating')} | released={str(a.get('releaseDate'))[:10]} updated={str(a.get('currentVersionReleaseDate'))[:10]} | {a.get('sellerUrl')}", flush=True)
    else:
        print(f"MISS {kind}={value} [{cc}] http={d['_meta']['http']} count={d['body'].get('resultCount')}", flush=True)
