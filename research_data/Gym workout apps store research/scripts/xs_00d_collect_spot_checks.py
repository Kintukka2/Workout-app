#!/usr/bin/env python3
"""Turn the raw spot-check cache (outside the repo) into three small tables in ../cross_store.

  spot_check_log.csv           every spot-check request: store, method, query, storefront, time, outcome
  spot_check_listings_gp.csv   Google Play listings fetched because the app was missing from gp_apps_master.csv
  spot_check_listings_ios.csv  App Store records fetched because the app was missing from ios_apps_master.csv

The spot checks were run on 11 December 2026 with xs_00a (iTunes Lookup API, by bundle id or app id),
xs_00b (google-play-scraper `app` with the iOS bundle id as package guess, and `search` by brand name) and
xs_00c (App Store listing page).  Developer e-mail and address fields are never cached or written.

Usage: python3 xs_00d_collect_spot_checks.py   (needs the raw cache; safe to rerun)
"""
import datetime as dt
import glob
import json
import os
import re

from xs_common import OUT, RAW_DIR, domain, write_csv

JOBS = os.path.join(RAW_DIR, "jobs")


def load_jobs(pattern):
    """query value -> the id of the app on the other store that the check was run for."""
    out = {}
    for fn in sorted(glob.glob(os.path.join(JOBS, pattern))):
        for line in open(fn, encoding="utf-8"):
            parts = line.rstrip("\n").split("\t")
            if len(parts) >= 2 and not line.startswith("#"):
                out.setdefault(parts[1], parts[0])
    return out


def iso_from_text(s):
    try:
        return dt.datetime.strptime(s, "%b %d, %Y").date().isoformat()
    except (TypeError, ValueError):
        return ""


def safe(s):
    return re.sub(r"[^A-Za-z0-9._-]+", "_", s)


def main():
    log, gp_rows, ios_rows = [], [], {}
    # ---------------------------------------------------------------- Google Play: app
    for_ios = {safe(k): v for k, v in load_jobs("jobs_gp_app_*.tsv").items()}
    for fn in sorted(glob.glob(os.path.join(RAW_DIR, "gp_app", "*.json"))):
        rec = json.load(open(fn, encoding="utf-8"))
        key = os.path.basename(fn)[:-5]
        d = rec.get("data") or {}
        log.append({"store": "google_play", "method": "app (listing by package id)", "query": rec["value"], "country": "us",
                    "fetched_at_utc": rec.get("fetched_at_utc", ""), "outcome": "hit" if rec["status"] == "ok" else rec["status"],
                    "result_id": d.get("appId", ""), "result_title": d.get("title", ""), "result_developer": d.get("developer", ""),
                    "checked_for_ios_app_id": for_ios.get(key, ""),
                    "url": f"https://play.google.com/store/apps/details?id={rec['value']}&hl=en&gl=us"})
        if rec["status"] == "ok":
            upd = d.get("updated")
            gp_rows.append({
                "app_id": d.get("appId"), "title": d.get("title"), "developer": d.get("developer"),
                "developer_website_domain": domain(d.get("developerWebsite") or ""), "genre": d.get("genre"),
                "installs_bucket": d.get("installs"), "max_installs": d.get("maxInstalls"),
                "ratings": d.get("ratings") if d.get("ratings") is not None else "",
                "score": round(d["score"], 3) if isinstance(d.get("score"), (int, float)) else "",
                "released_date": iso_from_text(d.get("released")),
                "updated_date": dt.datetime.fromtimestamp(upd / 1000, dt.timezone.utc).date().isoformat() if upd else "",
                "free": str(bool(d.get("free"))).lower(), "price": d.get("price"), "currency": d.get("currency"),
                "offers_iap": str(bool(d.get("offersIAP"))).lower(), "iap_range": d.get("IAPRange") or "",
                "ad_supported": str(bool(d.get("adSupported"))).lower(),
                "checked_for_ios_app_id": for_ios.get(key, ""), "fetched_at_utc": rec.get("fetched_at_utc", ""),
                "source_url": f"https://play.google.com/store/apps/details?id={d.get('appId')}&hl=en&gl=us"})
    # ------------------------------------------------------------- Google Play: search
    for_ios = {safe(k): v for k, v in load_jobs("jobs_gp_search_*.tsv").items()}
    for fn in sorted(glob.glob(os.path.join(RAW_DIR, "gp_search", "*.json"))):
        rec = json.load(open(fn, encoding="utf-8"))
        key = os.path.basename(fn)[:-5]
        res = rec.get("data") or []
        log.append({"store": "google_play", "method": "search (top 10)", "query": rec["value"], "country": "us",
                    "fetched_at_utc": rec.get("fetched_at_utc", ""), "outcome": f"{len(res)} results" if rec["status"] == "ok" else rec["status"],
                    "result_id": " ; ".join(x["appId"] for x in res[:6]),
                    "result_title": " ; ".join(x["title"] for x in res[:6]), "result_developer": " ; ".join(str(x["developer"]) for x in res[:6]),
                    "checked_for_ios_app_id": for_ios.get(key, ""),
                    "url": "https://play.google.com/store/search?q=" + rec["value"].replace(" ", "%20") + "&c=apps&hl=en&gl=us"})
    # ------------------------------------------------------------------ iTunes lookup
    for fn in sorted(glob.glob(os.path.join(RAW_DIR, "itunes_lookup", "*.json"))):
        rec = json.load(open(fn, encoding="utf-8"))
        m = rec["_meta"]
        res = (rec.get("body") or {}).get("results") or []
        a = res[0] if res else {}
        log.append({"store": "app_store", "method": f"lookup by {m['kind']}", "query": m["value"], "country": m["country"],
                    "fetched_at_utc": m["fetched_at_utc"], "outcome": "hit" if res else "not_found",
                    "result_id": a.get("trackId", ""), "result_title": a.get("trackName", ""), "result_developer": a.get("artistName", ""),
                    "checked_for_ios_app_id": "",
                    "url": f"https://itunes.apple.com/lookup?{m['kind']}={m['value']}&country={m['country']}"})
        if res:
            r = ios_rows.setdefault(str(a["trackId"]), {
                "app_id": str(a["trackId"]), "name": a.get("trackName"), "developer": a.get("artistName"), "seller": a.get("sellerName"),
                "bundle_id": a.get("bundleId"), "seller_url_domain": domain(a.get("sellerUrl") or ""),
                "primary_genre": a.get("primaryGenreName"), "price": a.get("price"), "currency_first_seen": a.get("currency"),
                "release_date": str(a.get("releaseDate") or "")[:10], "current_version_date": str(a.get("currentVersionReleaseDate") or "")[:10],
                "store_url": (a.get("trackViewUrl") or "").split("?")[0], "storefronts_found": "", "fetched_at_utc": m["fetched_at_utc"]})
            cc = m["country"]
            r[f"rating_count_{cc}"] = a.get("userRatingCount", 0)
            ar = a.get("averageUserRating")
            r[f"avg_rating_{cc}"] = round(ar, 2) if isinstance(ar, (int, float)) else ""
            r["storefronts_found"] = "|".join(sorted(set(filter(None, r["storefronts_found"].split("|") + [cc]))))
    # ------------------------------------------------------------- App Store listing page
    for fn in sorted(glob.glob(os.path.join(RAW_DIR, "appstore_page", "*.html"))):
        t = open(fn, encoding="utf-8").read(300)
        m = re.search(r"<!-- http (\d+) fetched (\S+) -->", t)
        cc, app = re.match(r"([a-z]{2})_app_id(\d+)\.html", os.path.basename(fn)).groups()
        log.append({"store": "app_store", "method": "listing page", "query": f"id{app}", "country": cc,
                    "fetched_at_utc": m.group(2) if m else "", "outcome": f"http {m.group(1)}" if m else "", "result_id": app,
                    "result_title": "", "result_developer": "", "checked_for_ios_app_id": app,
                    "url": f"https://apps.apple.com/{cc}/app/id{app}"})
    log.sort(key=lambda r: (r["store"], r["method"], r["fetched_at_utc"]))
    write_csv(os.path.join(OUT, "spot_check_log.csv"), log,
              ["store", "method", "query", "country", "fetched_at_utc", "outcome", "result_id", "result_title", "result_developer",
               "checked_for_ios_app_id", "url"])
    gp_rows.sort(key=lambda r: -(r["max_installs"] or 0))
    write_csv(os.path.join(OUT, "spot_check_listings_gp.csv"), gp_rows,
              ["app_id", "title", "developer", "developer_website_domain", "genre", "installs_bucket", "max_installs", "ratings", "score",
               "released_date", "updated_date", "free", "price", "currency", "offers_iap", "iap_range", "ad_supported",
               "checked_for_ios_app_id", "fetched_at_utc", "source_url"])
    cols = ["app_id", "name", "developer", "seller", "bundle_id", "seller_url_domain", "primary_genre", "price", "currency_first_seen",
            "rating_count_us", "avg_rating_us", "rating_count_gb", "rating_count_au", "rating_count_ca", "rating_count_de",
            "rating_count_br", "avg_rating_br", "release_date", "current_version_date", "storefronts_found", "store_url", "fetched_at_utc"]
    write_csv(os.path.join(OUT, "spot_check_listings_ios.csv"), list(ios_rows.values()), cols)
    by = {}
    for r in log:
        k = (r["store"], r["method"].split(" ")[0])
        by[k] = by.get(k, 0) + 1
    print("requests:", by, "| total", len(log))


if __name__ == "__main__":
    main()
