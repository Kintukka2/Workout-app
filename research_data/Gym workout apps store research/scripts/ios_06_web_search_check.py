#!/usr/bin/env python3
"""One-off check of the public web App Store search page against the iTunes Search API order.

The brief asked to test ONCE whether
    https://apps.apple.com/us/iphone/search?term=gym%20workout
is fetchable and parseable.  It was fetched once on 2026-12-11T06:53:31Z with
    curl -sS -L "https://apps.apple.com/us/iphone/search?term=gym%20workout"
(HTTP 200, 525,716 bytes) and saved to RAW_DIR/web/.  Findings:
  * the page embeds its server-side data in <script id="serialized-server-data">;
  * that payload holds only the FIRST 12 result cards (10 apps + 2 editorial
    stories); the rest is loaded client-side from a private API
    (amp-api-search-edge.apps.apple.com), which this project does not touch;
  * https://apps.apple.com/robots.txt contains "Disallow: */search?*", so the
    search pages were NOT harvested for further keywords.
This script only parses the saved test page (no network access) and writes
../ios/ios_web_search_check.csv with the web order next to the API rank.
It also compares the saved public chart page (apps.apple.com/us/iphone/charts/6013,
allowed by robots.txt) with the RSS chart feeds as a freshness spot check.
"""
import csv
import glob
import json
import re

from ios_common import CHART_DIR, OUT_DIR, SEARCH_DIR, WEB_DIR, os, read_cache, slug


def server_data(path):
    t = open(path, encoding="utf-8").read()
    m = re.search(r'<script type="application/json" id="serialized-server-data">(.*?)</script>', t, re.S)
    return json.loads(m.group(1))["data"][0]["data"]


def main():
    rows = []
    for p in sorted(glob.glob(os.path.join(WEB_DIR, "us_search_*.html"))):
        data = server_data(p)
        term = data["searchTermContext"]["term"]
        api = read_cache(os.path.join(SEARCH_DIR, "us", f"{slug(term)}.json.gz"))
        api_rank = {int(r["trackId"]): i for i, r in enumerate(api["body"]["results"], 1)}
        pos_app = 0
        for pos, it in enumerate(data["shelves"][0]["items"], 1):
            lk = it.get("lockup") or {}
            aid = int(lk["adamId"]) if lk.get("adamId") else None
            if aid:
                pos_app += 1
            rows.append({"keyword": term, "web_card_position": pos, "web_app_position": pos_app if aid else "",
                         "result_kind": it.get("$kind"), "app_id": aid or "", "name": lk.get("title") or it.get("title", ""),
                         "developer": lk.get("developerName", ""), "api_rank": api_rank.get(aid, "") if aid else "",
                         "web_fetched_at_utc": re.search(r"_(\d{8}T\d{6}Z)", p).group(1),
                         "api_fetched_at_utc": api["_meta"]["fetched_at_utc"]})
    out = os.path.join(OUT_DIR, "ios_web_search_check.csv")
    with open(out, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {out}: {len(rows)} rows")
    for r in rows:
        print(r["web_card_position"], r["web_app_position"], r["result_kind"], r["name"], "| api rank", r["api_rank"])

    # chart freshness spot check: public web chart page vs RSS feed
    for p in sorted(glob.glob(os.path.join(WEB_DIR, "us_charts_6013_*.html"))):
        data = server_data(p)
        for seg in data["segments"]:
            chart = {"top-free": "top_free", "top-paid": "top_paid"}.get(seg["chart"])
            if not chart:
                continue
            web = [int(it["adamId"]) for it in seg["shelves"][0]["items"]]
            c = read_cache(os.path.join(CHART_DIR, f"us_{chart}_health_fitness.json.gz"))
            rss = [int(e["id"]["attributes"]["im:id"]) for e in c["body"]["entry"]]
            same = sum(1 for a, b in zip(web, rss) if a == b)
            missing = [a for a in web if a not in rss]
            web_wo_missing = [a for a in web if a in rss]
            same_adj = sum(1 for a, b in zip(web_wo_missing, rss) if a == b)
            print(f"chart spot check us {chart}: web top {len(web)} vs RSS -> identical positions {same}/{len(web)}; "
                  f"web apps absent from the RSS feed: {missing}; identical after dropping them: {same_adj}/{len(web_wo_missing)}")


if __name__ == "__main__":
    main()
