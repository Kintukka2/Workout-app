#!/usr/bin/env python3
"""Step 1 of the "adjacent and niche corners" job (notes 23_niche_regional_adjacent.md).

Turns raw caches (outside the repo) into three small base tables under ../adjacent/base/ so that
step 2 (adjacent_02_build.py) can be rerun from the repo alone:

  ios_rating_counts_by_storefront.csv  per-storefront rating count and average (US, GB, AU, CA, DE) for every
                                       app the iOS harvester looked up, read from the harvester's raw
                                       itunes.apple.com/lookup cache (the CA / DE columns of ios_universe.csv
                                       were still mostly empty when this job started), plus a handful of ids
                                       this job looked up itself (Polar Flow, wger, Olympic-lifting and Hyrox apps)
  ios_listing_iap_adjacent.csv         in-app purchase names and prices parsed from App Store listing pages
                                       fetched by adjacent_ios_listing_fetch.py (one row per IAP item)
  gp_extra_apps.csv                    Google Play listing fields for packages that are not in
                                       gp_apps_master.csv, fetched by adjacent_gp_fetch.mjs

No network calls.  Store-reported values, collected 11 Dec 2026.
"""
import csv
import datetime as dt
import glob
import gzip
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, ".."))
OUT = os.path.join(DATA, "adjacent", "base")
SCRATCH = "/tmp/claude-0/s/464126820108/scratchpad"
IOS_LOOKUP = os.path.join(SCRATCH, "raw", "ios", "lookup")
ADJ_RAW = os.path.join(SCRATCH, "raw", "adjacent")
LISTINGS = os.path.join(SCRATCH, "adjacent", "run", "ios_listings.jsonl")
CC = ["us", "gb", "au", "ca", "de"]
csv.field_size_limit(10 ** 9)


def write(path, cols, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        for r in rows:
            w.writerow(r)
    print(os.path.relpath(path, DATA), len(rows))


def ios_counts():
    apps, fetched = {}, {}
    for cc in CC:
        for f in sorted(glob.glob(os.path.join(IOS_LOOKUP, cc, "*.json.gz"))):
            d = json.load(gzip.open(f, "rt", encoding="utf-8"))
            body = d.get("body")
            fetched[cc] = d["_meta"].get("fetched_at_utc")
            for a in (body.get("results", []) if isinstance(body, dict) else []):
                rec = apps.setdefault(str(a.get("trackId")), {"source": "harvester_lookup_cache"})
                rec["ratings_" + cc] = a.get("userRatingCount")
                rec["avg_" + cc] = a.get("averageUserRating")
                if cc == "us" or "name" not in rec:
                    rec.update(name=a.get("trackName"), seller=a.get("sellerName"),
                               release_date=(a.get("releaseDate") or "")[:10],
                               last_update=(a.get("currentVersionReleaseDate") or "")[:10],
                               price=a.get("price"), currency=a.get("currency"))
    # ids looked up by this job (same endpoint, 5 storefronts)
    for fn in ("extra_parsed.json", "oly_parsed.json", "hyrox_parsed.json"):
        p = os.path.join(ADJ_RAW, "ios_lookup", fn)
        if not os.path.exists(p):
            continue
        for aid, v in json.load(open(p)).items():
            rec = apps.setdefault(aid, {})
            rec.update(source="adjacent_lookup", name=v.get("name"), seller=v.get("seller"),
                       release_date=v.get("rel"), last_update=v.get("upd"), price=v.get("price"), currency="USD")
            for cc in CC:
                if v.get(cc):
                    rec["ratings_" + cc], rec["avg_" + cc] = v[cc][0], v[cc][1]
    seg = {}
    for r in csv.DictReader(open(os.path.join(DATA, "ios", "ios_apps_master.csv"), newline="", encoding="utf-8")):
        seg[r["app_id"]] = (r["segment"], r["subsegment"], r["in_universe"])
    rows = []
    for aid, rec in apps.items():
        s = seg.get(aid, ("", "", "0"))
        rows.append(dict(app_id=aid, segment=s[0], subsegment=s[1], in_universe=s[2], **rec))
    rows.sort(key=lambda r: -(r.get("ratings_us") or 0))
    cols = (["app_id", "name", "seller", "segment", "subsegment", "in_universe"]
            + ["ratings_" + c for c in CC] + ["avg_" + c for c in CC]
            + ["release_date", "last_update", "price", "currency", "source"])
    write(os.path.join(OUT, "ios_rating_counts_by_storefront.csv"), cols, rows)
    print("  lookup cache last fetch per storefront:", fetched)


def localized_iap(apple_id, storefront):
    """The project parser matches the English annotation title only; German pages use 'In-App-Kaeufe'."""
    import re
    path = os.path.join(ADJ_RAW, "ios_pages", "%s_%s.html" % (apple_id, storefront))
    if not os.path.exists(path):
        return []
    s = open(path, encoding="utf-8", errors="replace").read()
    m = re.search(r'<script type="application/json" id="serialized-server-data">(.*?)</script>', s, re.S)
    if not m:
        return []
    found = {}

    def walk(o):
        if isinstance(o, dict):
            if o.get("$kind") == "Annotation":
                found.setdefault("a", []).append(o)
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)

    walk(json.loads(m.group(1)))
    for an in found.get("a", []):
        if "In-App" in (an.get("title") or "").replace("\u2011", "-"):
            return [[it.get("leadingText"), it.get("trailingText")] for it in an.get("items", [])
                    if it.get("$kind") == "textPair"]
    return []


def ios_iap():
    rows = []
    if os.path.exists(LISTINGS):
        for line in open(LISTINGS, encoding="utf-8"):
            d = json.loads(line)
            if not d.get("iap") and d.get("storefront") not in ("us", "gb", "au", "ca"):
                d["iap"] = localized_iap(d.get("id"), d.get("storefront"))
            base = dict(key=d.get("key"), apple_id=d.get("id"), storefront=d.get("storefront"),
                        listing_title=d.get("title"), subtitle=d.get("subtitle"), seller=d.get("seller"),
                        upfront_price=d.get("price_formatted") or "Free", rating_count=d.get("rating_count"),
                        fetched_date="2026-12-11", source_url=d.get("url"), error=d.get("error", ""))
            items = d.get("iap") or []
            if not items:
                rows.append(dict(base, iap_name="", iap_price_as_listed=""))
            for name, price in items:
                rows.append(dict(base, iap_name=name, iap_price_as_listed=price))
    cols = ["key", "apple_id", "storefront", "listing_title", "subtitle", "seller", "upfront_price", "iap_name",
            "iap_price_as_listed", "rating_count", "fetched_date", "source_url", "error"]
    write(os.path.join(OUT, "ios_listing_iap_adjacent.csv"), cols, rows)


def gp_extra():
    rows = []
    for f in sorted(glob.glob(os.path.join(ADJ_RAW, "gp", "apps", "*.json"))):
        d = json.load(open(f))
        a = d.get("app")
        if not a:
            rows.append(dict(app_id=os.path.basename(f)[:-5], detail_status=d["_meta"].get("error", "error"),
                             fetched_at_utc=d["_meta"].get("fetched_at_utc")))
            continue
        upd = dt.datetime.fromtimestamp(a["updated"] / 1000, dt.timezone.utc).strftime("%Y-%m-%d") if a.get("updated") else ""
        rel = ""
        if a.get("released"):
            try:
                rel = dt.datetime.strptime(a["released"], "%b %d, %Y").strftime("%Y-%m-%d")
            except ValueError:
                rel = a["released"]
        rows.append(dict(app_id=a["appId"], title=a.get("title"), developer=a.get("developer"),
                         developer_country=a.get("developerCountry"), max_installs=a.get("maxInstalls"),
                         installs_bucket=a.get("installs"), ratings=a.get("ratings"),
                         score=round(a["score"], 2) if a.get("score") else "", free=a.get("free"),
                         price_text=a.get("priceText"), offers_iap=a.get("offersIAP"), iap_range=a.get("IAPRange"),
                         ad_supported=a.get("adSupported"), released_date=rel, updated_date=upd,
                         genre=a.get("genre"), summary=a.get("summary"), detail_status="ok",
                         fetched_at_utc=d["_meta"].get("fetched_at_utc"),
                         source_url="https://play.google.com/store/apps/details?id=%s&hl=en&gl=us" % a["appId"]))
    cols = ["app_id", "title", "developer", "developer_country", "max_installs", "installs_bucket", "ratings", "score",
            "free", "price_text", "offers_iap", "iap_range", "ad_supported", "released_date", "updated_date", "genre",
            "summary", "detail_status", "fetched_at_utc", "source_url"]
    write(os.path.join(OUT, "gp_extra_apps.csv"), cols, rows)


if __name__ == "__main__":
    ios_counts()
    ios_iap()
    gp_extra()
