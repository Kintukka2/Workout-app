#!/usr/bin/env python3
"""Export derived tables for the strength-tracker profiles (job 18).

Inputs (JSON written by profiles_strength_02_appstore_pages.py):
  argv[1] = parsed A-list pages (US, AU, GB), argv[2] = parsed B-list pages (US)
Outputs (argv[3] = output folder, normally DATA/profiles):
  strength_trackers_version_history.csv  one row per App Store version (latest 25 per app, US page)
  strength_trackers_appstore_pages.csv   one row per app and storefront: listing facts and IAP list
No network access. Review text and reviewer names are not exported; e-mail addresses in
release notes are replaced with "[email removed]" and @handles with "[handle removed]".
"""
import csv
import json
import os
import re
import sys

EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


HANDLE = re.compile(r"(?<![A-Za-z0-9])@[A-Za-z0-9_.]{2,}")


def clean(t):
    """Remove e-mail addresses and @handles (project rule: none in any file)."""
    return HANDLE.sub("[handle removed]", EMAIL.sub("[email removed]", t or ""))

NAMES = {}


def main():
    a, b, outdir = sys.argv[1], sys.argv[2], sys.argv[3]
    pages = {}
    for f in (a, b):
        pages.update(json.load(open(f, encoding="utf-8")))
    os.makedirs(outdir, exist_ok=True)
    vh_path = os.path.join(outdir, "strength_trackers_version_history.csv")
    with open(vh_path, "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["app_key", "listing_title", "apple_id", "storefront", "version", "release_date",
                    "release_notes", "source_url", "page_fetched", "label"])
        n = 0
        for k, r in pages.items():
            if not k.endswith("|us"):
                continue
            for v in r.get("version_history") or []:
                w.writerow([r["key"], r.get("title"), r["id"], "us", v.get("version"), v.get("date"),
                            clean((v.get("notes") or "").replace("\r", " ").strip()), r.get("page_url"),
                            r.get("page_file_mtime"), "store-reported (App Store version history)"])
                n += 1
    pg_path = os.path.join(outdir, "strength_trackers_appstore_pages.csv")
    with open(pg_path, "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["app_key", "apple_id", "storefront", "listing_title", "subtitle", "seller", "platforms",
                    "rating_avg", "rating_count", "rating_hist_5_to_1", "chart_badge", "editors_choice",
                    "size", "languages", "iap_items", "capabilities", "privacy_labels", "in_app_events",
                    "developer_website", "copyright", "versions_listed", "oldest_listed_version_date",
                    "latest_version_date", "you_might_also_like", "source_url", "page_fetched", "label"])
        m = 0
        for k, r in sorted(pages.items()):
            if r.get("error"):
                continue
            vh = r.get("version_history") or []
            dates = [v.get("date") for v in vh if v.get("date")]
            priv = "; ".join("%s: %s" % (t, ", ".join(c)) for t, c in (r.get("privacy") or {}).items())
            w.writerow([r["key"], r["id"], r["storefront"], r.get("title"), r.get("subtitle"), r.get("seller"),
                        "|".join(r.get("platforms") or []), r.get("rating_avg"), r.get("rating_count"),
                        "|".join(str(x) for x in (r.get("rating_hist_5_to_1") or [])), r.get("chart_badge"),
                        r.get("editors_choice"), r.get("size"), r.get("languages_summary"),
                        " | ".join("%s = %s" % (n_, p_) for n_, p_ in (r.get("iap") or [])),
                        "|".join(r.get("capabilities") or []), priv,
                        " | ".join(r.get("in_app_events") or []), r.get("developer_website"), r.get("copyright"),
                        len(vh), min(dates) if dates else "", max(dates) if dates else "",
                        " | ".join(r.get("you_might_also_like") or []), r.get("page_url"),
                        r.get("page_file_mtime"), "store-reported (App Store listing page)"])
            m += 1
    print("wrote", vh_path, n, "rows;", pg_path, m, "rows")


if __name__ == "__main__":
    main()
