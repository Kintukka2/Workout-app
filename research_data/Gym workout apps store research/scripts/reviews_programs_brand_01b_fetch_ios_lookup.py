#!/usr/bin/env python3
"""Store-reported all-time rating (average + count) per storefront for the study apps, from the public
iTunes Lookup API (one request per storefront, all ids at once). Cached outside the repo.
Usage: python3 reviews_programs_brand_01b_fetch_ios_lookup.py   (storefronts us, gb, au)"""
import json, os, time, datetime as dt
import requests
HERE = os.path.dirname(os.path.abspath(__file__))
RAW_DIR = os.environ.get("REV_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_programs_brand/ios")
apps = json.load(open(os.path.join(HERE, "reviews_programs_brand_apps.json")))["apps"]
ids = ",".join(str(a["ios_id"]) for a in apps)
s = requests.Session(); s.headers["User-Agent"] = "Mozilla/5.0 (compatible; store-research-script/1.0)"
for cc in ("us", "gb", "au"):
    path = os.path.join(RAW_DIR, f"lookup__{cc}.json")
    if os.path.exists(path):
        continue
    r = s.get("https://itunes.apple.com/lookup", params={"id": ids, "country": cc}, timeout=60)
    r.raise_for_status()
    res = [{k: x.get(k) for k in ("trackId", "trackName", "averageUserRating", "userRatingCount", "version", "currentVersionReleaseDate", "releaseDate")} for x in r.json().get("results", [])]
    json.dump({"_meta": {"fetched_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "country": cc}, "results": res}, open(path, "w"))
    print(cc, len(res), "apps")
    time.sleep(3)
