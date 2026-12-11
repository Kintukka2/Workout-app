#!/usr/bin/env python3
"""Profiles (programs / coaching): export the App Store listing facts parsed by profiles_appstore_pages.py
into small CSV tables under DATA/profiles/.

Usage: python3 profiles_pc_export_listing_tables.py <appstore_us.jsonl> [<appstore_au.jsonl> ...]

Outputs:
  profiles/programs_coaching_appstore_listing.csv   one row per app x storefront (subtitle, seller, platforms,
                                                    Apple Watch, Editors' Choice, languages, rating histogram,
                                                    number of versions listed, releases in the last 365 days)
  profiles/programs_coaching_iap.csv                In-App Purchases as listed (name, price), per storefront
  profiles/programs_coaching_version_history.csv    version history as listed on the US page (max 25 entries)
All values are store-reported, pages fetched 11 Dec 2026.
"""
import csv
import datetime
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "profiles")
TODAY = datetime.date(2026, 12, 11)
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def scrub(text):
    """Remove e-mail addresses (support contacts in release notes) - no e-mail addresses are stored in the repo."""
    return EMAIL.sub("[email removed]", text or "")


def iap_name(key, name):
    """FITTR sells coaching packages named after individual coaches; keep the product type, drop the person's name."""
    if key == "fittr" and name and re.match(r"(?i)fittr\s*(with|-)\s", name):
        return "Fittr coaching package (coach name removed)"
    return name


def main():
    recs = []
    for p in sys.argv[1:]:
        recs += [json.loads(l) for l in open(p, encoding="utf-8")]
    os.makedirs(OUT, exist_ok=True)

    with open(os.path.join(OUT, "programs_coaching_appstore_listing.csv"), "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["key", "apple_id", "storefront", "http", "title", "subtitle", "seller", "platforms", "apple_watch_app",
                    "editors_choice_badge", "editors_note", "languages", "age_rating", "size", "rating_avg", "rating_count",
                    "ratings_5_4_3_2_1", "share_1_2_star", "iap_count_listed", "versions_listed", "oldest_version_listed",
                    "latest_version_date", "releases_last_365d", "in_app_events", "featured_in_stories", "page_fetched", "source_url"])
        for r in recs:
            vh = r.get("version_history") or []
            dates = [v["date"] for v in vh if v.get("date") and re.match(r"\d{4}-\d{2}-\d{2}", v["date"])]
            last365 = sum(1 for d in dates if (TODAY - datetime.date.fromisoformat(d)).days <= 365)
            capped = len(vh) >= 25 and dates and (TODAY - datetime.date.fromisoformat(min(dates))).days <= 365
            hist = r.get("rating_hist_5_to_1") or []
            hist = [int(round(x)) for x in hist]
            share12 = round((hist[3] + hist[4]) / sum(hist), 4) if len(hist) == 5 and sum(hist) else ""
            w.writerow([r["key"], r["id"], r["storefront"], r.get("http"), r.get("title"), r.get("subtitle"), r.get("seller"),
                        "|".join(r.get("platforms") or []), int("watch" in (r.get("platforms") or [])),
                        int(bool(r.get("editors_choice"))) if r.get("http") == "200" else "", scrub((r.get("editors_note") or "").strip()),
                        r.get("languages"), r.get("age_rating"), r.get("size"), r.get("rating_avg"), r.get("rating_count"),
                        "|".join(str(x) for x in hist), share12, len(r.get("iap") or []), len(vh), min(dates) if dates else "",
                        max(dates) if dates else "", ("%d+" % last365) if capped else last365,
                        "; ".join("%s (%s)" % (e.get("title"), e.get("kind")) for e in (r.get("in_app_events") or [])),
                        "; ".join(r.get("featured_in") or []), r.get("fetched"), r["url"]])

    with open(os.path.join(OUT, "programs_coaching_iap.csv"), "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["key", "apple_id", "storefront", "listing_title", "iap_name", "iap_price_as_listed", "page_fetched", "source_url"])
        for r in recs:
            for name, price in (r.get("iap") or []):
                w.writerow([r["key"], r["id"], r["storefront"], r.get("title"), iap_name(r["key"], name), price, r.get("fetched"), r["url"]])

    with open(os.path.join(OUT, "programs_coaching_version_history.csv"), "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["key", "apple_id", "listing_title", "version", "release_date", "release_notes", "source_url"])
        for r in recs:
            if r["storefront"] != "us":
                continue
            for v in (r.get("version_history") or []):
                w.writerow([r["key"], r["id"], r.get("title"), v.get("version"), v.get("date"),
                            scrub(re.sub(r"\s+", " ", v.get("notes") or "").strip()[:1500]), r["url"]])
    print("wrote 3 tables for", len(recs), "page records")


if __name__ == "__main__":
    main()
