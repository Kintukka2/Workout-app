#!/usr/bin/env python3
"""Build the derived iOS datasets from the raw caches (no network access).

Outputs (in ../ios):
  ios_charts.csv                one row per chart entry (5 storefronts x 3 charts x 2 scopes);
                                `rank` is the position inside the feed (feeds return <= 100 entries)
  ios_keyword_rankings.csv      one row per (storefront, keyword, rank) from the iTunes Search API
  ios_apps_master.csv           one record per unique app found in charts or search (71 columns)
  ios_apps_master.json          same apps: core metadata + description / release notes
                                (text truncated for tier-3 and non-universe apps to stay < 15 MB)
  ios_apps_master_full.json.gz  every column, full description, release notes, languages, icon URL,
                                per-keyword and per-chart ranks
  ios_universe.csv              apps relevant to gym / strength / workout training (10 segments, 3 tiers)
  ios_collection_log.csv        what was fetched, when, and how many records came back

Classification comes from ios_classify.py (+ ios_segment_overrides.csv); tier rules are in build().
Run after ios_01..ios_03.  Safe to rerun; everything is rebuilt from cache.
"""
import collections
import csv
import gzip
import json
import sys

from ios_classify import CORE_SEGMENTS, SEGMENTS, classify, load_overrides
from ios_common import (ALL_KEYWORDS, BRAND_KEYWORDS, CORE15, CORE_GYM, COUNTRIES, HF_GENRE,
                        KEYWORD_GROUP, KEYWORD_LIST, OUT_DIR, os)
from ios_load import CHART_ORDER, load_charts, load_lookup, load_search

SNAPSHOT_DATE = "2026-12-11"


def clean(s):
    if s is None:
        return ""
    return " ".join(str(s).replace(" ", " ").split())


def write_csv(path, rows, cols):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore", lineterminator="\n")
        w.writeheader()
        for r in rows:
            w.writerow({c: ("" if r.get(c) is None else r.get(c)) for c in cols})
    print(f"wrote {os.path.basename(path)}: {len(rows)} rows, {os.path.getsize(path) / 1e6:.2f} MB")


def build():
    os.makedirs(OUT_DIR, exist_ok=True)
    chart_rows, feeds = load_charts()
    search_rows, smetas = load_search()
    lk, lk_when, lmetas = load_lookup()

    # ------------------------------------------------------------ 1. charts
    chart_cols = ["country", "chart", "scope", "rank", "app_id", "name", "developer",
                  "genre_id", "genre", "price", "currency", "feed_updated", "fetched_at_utc"]
    for r in chart_rows:
        r["name"], r["developer"] = clean(r["name"]), clean(r["developer"])
    write_csv(os.path.join(OUT_DIR, "ios_charts.csv"), chart_rows, chart_cols)

    # -------------------------------------------------- 2. keyword rankings
    kw_cols = ["country", "keyword", "rank", "app_id", "name", "developer",
               "primary_genre", "rating_count", "avg_rating", "keyword_group", "fetched_at_utc"]
    for r in search_rows:
        r["name"], r["developer"] = clean(r["name"]), clean(r["developer"])
        r["keyword_group"] = KEYWORD_GROUP[r["keyword"]]
        if isinstance(r["avg_rating"], float):
            r["avg_rating"] = round(r["avg_rating"], 2)
    write_csv(os.path.join(OUT_DIR, "ios_keyword_rankings.csv"), search_rows, kw_cols)

    # ------------------------------------------------------------ 3. master
    ids = {}
    for r in chart_rows:
        ids.setdefault(r["app_id"], {"charts": set(), "search": set()})["charts"].add(r["country"])
    for r in search_rows:
        ids.setdefault(r["app_id"], {"charts": set(), "search": set()})["search"].add(r["country"])

    # chart ranks
    chart_rank = collections.defaultdict(dict)  # app -> {(cc, chart, scope): rank}
    chart_fallback = {}
    for r in chart_rows:
        chart_rank[r["app_id"]][(r["country"], r["chart"], r["scope"])] = r["rank"]
        chart_fallback.setdefault(r["app_id"], r)
    # keyword ranks
    kw_rank = collections.defaultdict(lambda: collections.defaultdict(dict))  # app -> cc -> {kw: rank}
    search_fallback = {}
    for r in search_rows:
        kw_rank[r["app_id"]][r["country"]][r["keyword"]] = r["rank"]
        search_fallback.setdefault((r["app_id"], r["country"]), r)

    overrides = load_overrides()
    master = []
    for aid in sorted(ids):
        src_cc, rec, source = None, None, None
        for cc in COUNTRIES:
            if aid in lk[cc]:
                src_cc, rec, source = cc, lk[cc][aid], "lookup"
                break
        if rec is None:
            for cc in COUNTRIES:
                if (aid, cc) in search_fallback:
                    src_cc, rec, source = cc, search_fallback[(aid, cc)]["_rec"], "search"
                    break
        m = {"app_id": aid}
        if rec is not None:
            m.update({
                "name": clean(rec.get("trackName")), "developer": clean(rec.get("artistName")),
                "seller": clean(rec.get("sellerName")), "bundle_id": rec.get("bundleId", ""),
                "primary_genre": rec.get("primaryGenreName", ""),
                "genres": "|".join(rec.get("genres", []) or []),
                "price": rec.get("price", ""), "currency": rec.get("currency", ""),
                "formatted_price": rec.get("formattedPrice", ""),
                "release_date": (rec.get("releaseDate") or "")[:10],
                "current_version_date": (rec.get("currentVersionReleaseDate") or "")[:10],
                "version": rec.get("version", ""),
                "size_bytes": int(rec["fileSizeBytes"]) if str(rec.get("fileSizeBytes", "")).isdigit() else "",
                "min_os": rec.get("minimumOsVersion", ""),
                "content_rating": rec.get("trackContentRating") or rec.get("contentAdvisoryRating") or "",
                "language_count": len(rec["languageCodesISO2A"]) if "languageCodesISO2A" in rec else rec.get("_n_languageCodesISO2A", ""),
                "has_ipad_screenshots": int(rec.get("_n_ipadScreenshotUrls", 0) > 0),
                "iphone_screenshot_count": rec.get("_n_screenshotUrls", ""),
                "seller_url": rec.get("sellerUrl", ""),
                "store_url": (rec.get("trackViewUrl") or "").split("?")[0],
                "developer_id": rec.get("artistId", ""),
                "description": rec.get("description", ""), "release_notes": rec.get("releaseNotes", ""),
                "languages": rec.get("languageCodesISO2A", []), "icon_url": rec.get("artworkUrl512", ""),
            })
            m["size_mb"] = round(m["size_bytes"] / 1e6, 1) if m["size_bytes"] != "" else ""
        else:  # chart-only app that no storefront lookup returned
            cr = chart_fallback[aid]
            src_cc, source = cr["country"], "chart_feed"
            m.update({"name": cr["name"], "developer": cr["developer"], "seller": "", "bundle_id": cr["bundle_id"],
                      "primary_genre": cr["genre"], "genres": cr["genre"], "price": cr["price"], "currency": cr["currency"],
                      "formatted_price": "", "release_date": cr["release_date"], "current_version_date": "", "version": "",
                      "size_bytes": "", "size_mb": "", "min_os": "", "content_rating": "", "language_count": "",
                      "has_ipad_screenshots": "", "iphone_screenshot_count": "", "seller_url": "",
                      "store_url": f"https://apps.apple.com/{cr['country']}/app/id{aid}", "developer_id": "",
                      "description": "", "release_notes": "", "languages": [], "icon_url": ""})
        m["metadata_storefront"], m["metadata_source"] = src_cc, source
        m["available_us"] = int(aid in lk["us"])
        # storefront-specific ratings
        for cc in COUNTRIES:
            r = lk[cc].get(aid)
            if r is not None:
                m[f"rating_count_{cc}"] = r.get("userRatingCount", 0)
                ar = r.get("averageUserRating")
                m[f"avg_rating_{cc}"] = round(ar, 2) if isinstance(ar, (int, float)) else ""
            else:
                m[f"rating_count_{cc}"], m[f"avg_rating_{cc}"] = "", ""
        # chart ranks
        cr = chart_rank.get(aid, {})
        for scope, pre in (("health_fitness", "hf"), ("overall", "overall")):
            parts = []
            for chart in CHART_ORDER:
                short = chart.replace("top_", "")
                us = cr.get(("us", chart, scope), "")
                if scope == "health_fitness":
                    m[f"us_hf_{short}_rank"] = us
                vals = [(cr[(cc, chart, scope)], cc) for cc in COUNTRIES if (cc, chart, scope) in cr]
                m[f"best_{pre}_{short}_rank"] = min(vals)[0] if vals else ""
                parts += [f"{cc}:{short}#{rk}" for rk, cc in sorted(vals, key=lambda x: COUNTRIES.index(x[1]))]
            m[f"{pre}_chart_ranks"] = ";".join(parts)
        m["n_hf_chart_appearances"] = sum(1 for k in cr if k[2] == "health_fitness")
        # keyword ranks
        for cc in ("us", "gb", "au"):
            kr = kw_rank[aid].get(cc, {})
            m[f"kw_top10_{cc}"] = sum(1 for v in kr.values() if v <= 10)
            m[f"kw_top50_{cc}"] = sum(1 for v in kr.values() if v <= 50)
            m[f"kw_ranked_{cc}"] = len(kr)
        kr = kw_rank[aid].get("us", {})
        gen = {k: v for k, v in kr.items() if k not in BRAND_KEYWORDS}
        m["kw_top10_us_generic"] = sum(1 for v in gen.values() if v <= 10)
        m["kw_top10_us_core_gym"] = sum(1 for k, v in kr.items() if k in CORE_GYM and v <= 10)
        m["kw_top50_us_core_gym"] = sum(1 for k, v in kr.items() if k in CORE_GYM and v <= 50)
        if kr:
            bk = min(kr, key=lambda k: (kr[k], KEYWORD_LIST.index(k)))
            m["best_kw_rank_us"], m["best_keyword_us"] = kr[bk], bk
        else:
            m["best_kw_rank_us"], m["best_keyword_us"] = "", ""
        m["seen_in_charts"] = "|".join(c for c in COUNTRIES if c in ids[aid]["charts"])
        m["seen_in_search"] = "|".join(c for c in COUNTRIES if c in ids[aid]["search"])
        m["keyword_ranks"] = {cc: dict(sorted(v.items(), key=lambda kv: ALL_KEYWORDS.index(kv[0]))) for cc, v in kw_rank[aid].items()}
        m["chart_ranks"] = {f"{cc}:{chart}:{scope}": rk for (cc, chart, scope), rk in sorted(cr.items())}
        master.append(m)

    # ---------------------------------------------------- 4. classification
    for m in master:
        res = classify(m, overrides)
        m["category"], m["segment"], m["subsegment"], m["class_rule"] = res["category"], res["segment"], res["subsegment"], res["rule"]
    # high-volume publisher pass: developers with >= 5 generic home / weight-loss apps in the dataset
    # -> their remaining gym / strength apps are "gym variants from high-volume publishers"
    by_dev = collections.defaultdict(list)
    for m in master:
        by_dev[m["developer"].lower()].append(m)
    hv_publishers = {}
    for dev, apps in by_dev.items():
        n_mass = sum(1 for a in apps if a["segment"] == "massmarket_home_workout")
        if n_mass >= 5:
            hv_publishers[dev] = n_mass
            for a in apps:
                if a["segment"] in ("strength_tracker", "ai_planner", "programs_coaching") and a["class_rule"] != "manual_override":
                    a["segment"] = a["category"] = "massmarket_home_workout"
                    a["subsegment"] = "gym_variant_high_volume_publisher"
                    a["class_rule"] += "+high_volume_publisher"
    for m in master:
        m["in_universe"] = int(m["segment"] in SEGMENTS)
        m["high_volume_publisher"] = int(m["developer"].lower() in hv_publishers)

    # tiers (universe only)
    def num(x):
        return x if isinstance(x, (int, float)) else 0

    for m in master:
        if not m["in_universe"]:
            m["tier"] = ""
            continue
        rc_us = num(m["rating_count_us"])
        rc_max = max(num(m[f"rating_count_{cc}"]) for cc in COUNTRIES)
        hf_free, hf_gross, hf_paid = m["best_hf_free_rank"], m["best_hf_grossing_rank"], m["best_hf_paid_rank"]
        t1 = (rc_us >= 50000 or rc_max >= 50000
              or (hf_free != "" and hf_free <= 50) or (hf_gross != "" and hf_gross <= 50)
              or (hf_paid != "" and hf_paid <= 10)
              or m["kw_top10_us"] >= 8)
        t2 = (rc_max >= 2000 or m["n_hf_chart_appearances"] > 0
              or m["kw_top10_us"] >= 2 or m["kw_top50_us"] >= 10
              or m["kw_top10_gb"] >= 2 or m["kw_top10_au"] >= 2)
        m["tier"] = 1 if t1 else (2 if t2 else 3)

    master_cols = [
        "app_id", "name", "developer", "seller", "bundle_id", "primary_genre", "genres",
        "price", "currency", "formatted_price",
        "avg_rating_us", "rating_count_us", "rating_count_au", "rating_count_gb", "rating_count_ca", "rating_count_de",
        "avg_rating_au", "avg_rating_gb", "avg_rating_ca", "avg_rating_de",
        "release_date", "current_version_date", "version", "size_bytes", "size_mb", "min_os", "content_rating",
        "language_count", "has_ipad_screenshots", "iphone_screenshot_count", "seller_url", "store_url", "developer_id",
        "us_hf_free_rank", "us_hf_paid_rank", "us_hf_grossing_rank",
        "best_hf_free_rank", "best_hf_paid_rank", "best_hf_grossing_rank", "hf_chart_ranks",
        "best_overall_free_rank", "best_overall_paid_rank", "best_overall_grossing_rank", "overall_chart_ranks",
        "n_hf_chart_appearances",
        "kw_top10_us", "kw_top50_us", "kw_ranked_us", "kw_top10_us_generic", "kw_top10_us_core_gym", "kw_top50_us_core_gym",
        "best_kw_rank_us", "best_keyword_us",
        "kw_top10_gb", "kw_top50_gb", "kw_ranked_gb", "kw_top10_au", "kw_top50_au", "kw_ranked_au",
        "seen_in_charts", "seen_in_search", "available_us", "metadata_storefront", "metadata_source",
        "in_universe", "segment", "subsegment", "tier", "category", "high_volume_publisher", "class_rule",
    ]
    write_csv(os.path.join(OUT_DIR, "ios_apps_master.csv"), master, master_cols)

    # JSON.  Two files:
    #   ios_apps_master_full.json.gz  gzip; every CSV column plus full description, release notes,
    #                                 language codes, icon URL and per-keyword / per-chart ranks.
    #   ios_apps_master.json          plain JSON kept under 15 MB: the core metadata fields
    #                                 (JSON_CORE below) plus description and release notes.
    #                                 Empty fields are omitted.  Tier-1 / tier-2 universe apps keep
    #                                 full description + release notes; tier-3 universe apps keep the
    #                                 first N characters of the description, apps outside the universe
    #                                 the first 100 (description_truncated = true, description_chars =
    #                                 full length).  The untruncated text is in the .gz file.
    full_cols = master_cols + ["description", "release_notes", "languages", "icon_url", "keyword_ranks", "chart_ranks"]
    JSON_CORE = [
        "app_id", "name", "developer", "seller", "bundle_id", "primary_genre", "genres", "price", "currency",
        "avg_rating_us", "rating_count_us", "rating_count_au", "rating_count_gb", "rating_count_ca", "rating_count_de",
        "release_date", "current_version_date", "version", "size_bytes", "min_os", "content_rating", "language_count",
        "has_ipad_screenshots", "seller_url", "store_url",
        "us_hf_free_rank", "us_hf_paid_rank", "us_hf_grossing_rank", "best_hf_free_rank", "best_hf_paid_rank",
        "best_hf_grossing_rank", "best_overall_free_rank", "best_overall_paid_rank", "best_overall_grossing_rank",
        "kw_top10_us", "kw_top50_us", "available_us", "in_universe", "segment", "subsegment", "tier", "category",
        "description", "release_notes",
    ]
    limit = 14.6e6
    header = {"snapshot_date": SNAPSHOT_DATE, "n_apps": len(master),
              "note": "Store-reported metadata from the iTunes Lookup API (rating counts are per storefront); "
                      "see ios_collection_log.csv for collection timestamps. Empty fields are omitted."}

    def records(cols, tier3_chars):
        out = []
        for m in master:
            rec = {c: m.get(c) for c in cols if m.get(c) not in ("", None, [], {})}
            if tier3_chars is not None and not (m["in_universe"] and m["tier"] in (1, 2)):
                n = tier3_chars if m["in_universe"] else 100
                d = rec.get("description", "")
                if len(d) > n:
                    rec["description_chars"] = len(d)
                    rec["description"] = d[:n]
                    rec["description_truncated"] = True
                rec.pop("release_notes", None)
            out.append(rec)
        return out

    full_txt = json.dumps(dict(header, apps=records(full_cols, None)), ensure_ascii=False, separators=(",", ":"))
    with gzip.open(os.path.join(OUT_DIR, "ios_apps_master_full.json.gz"), "wt", encoding="utf-8", compresslevel=9) as f:
        f.write(full_txt)
    print(f"wrote ios_apps_master_full.json.gz: {len(master)} apps, "
          f"{os.path.getsize(os.path.join(OUT_DIR, 'ios_apps_master_full.json.gz')) / 1e6:.2f} MB gz ({len(full_txt.encode('utf-8')) / 1e6:.1f} MB raw)")
    trunc = None
    txt = json.dumps(dict(header, apps=records(JSON_CORE, None)), ensure_ascii=False, separators=(",", ":"))
    if len(txt.encode("utf-8")) > limit:
        for trunc in (2000, 1500, 1200, 1000, 900, 800, 700, 600, 500, 400, 300, 200, 100):
            hdr = dict(header, description_policy=f"tier 1-2 universe apps: full description and release notes; tier-3 universe apps: first "
                                                   f"{trunc} characters of the description; apps outside the universe: first 100 characters; "
                                                   f"release notes omitted for both (everything untruncated in ios_apps_master_full.json.gz)")
            txt = json.dumps(dict(hdr, apps=records(JSON_CORE, trunc)), ensure_ascii=False, separators=(",", ":"))
            if len(txt.encode("utf-8")) <= limit:
                break
    assert len(txt.encode("utf-8")) <= 15e6, "ios_apps_master.json exceeds 15 MB"
    with open(os.path.join(OUT_DIR, "ios_apps_master.json"), "w", encoding="utf-8") as f:
        f.write(txt)
    print(f"wrote ios_apps_master.json: {len(master)} apps, {len(txt.encode('utf-8')) / 1e6:.2f} MB "
          f"(tier-3 universe descriptions cut to {trunc} chars, non-universe to 100)")

    # ---------------------------------------------------------- 5. universe
    uni = [m for m in master if m["in_universe"]]
    for m in uni:
        m["us_rating_count"], m["us_rating"] = m["rating_count_us"], m["avg_rating_us"]
        m["keywords_top10"], m["keywords_top50"] = m["kw_top10_us"], m["kw_top50_us"]
        m["last_update"] = m["current_version_date"]
    uni.sort(key=lambda m: (SEGMENTS.index(m["segment"]), m["tier"], -num(m["rating_count_us"]), m["name"].lower()))
    uni_cols = ["app_id", "name", "developer", "segment", "tier", "us_rating_count", "us_rating",
                "us_hf_free_rank", "us_hf_paid_rank", "us_hf_grossing_rank",
                "best_hf_free_rank", "best_hf_paid_rank", "best_hf_grossing_rank", "hf_chart_ranks",
                "keywords_top10", "release_date", "last_update",
                "subsegment", "keywords_top50", "kw_top10_us_core_gym", "price", "currency",
                "rating_count_gb", "rating_count_au", "rating_count_ca", "rating_count_de",
                "size_mb", "seller", "high_volume_publisher", "available_us", "class_rule", "store_url"]
    write_csv(os.path.join(OUT_DIR, "ios_universe.csv"), uni, uni_cols)

    # --------------------------------------------------- 6. collection log
    log_rows = []
    for m in feeds:
        log_rows.append({"resource": "chart_feed", "country": m["country"], "key": f"{m['chart']}|{m['scope']}",
                         "fetched_at_utc": m["fetched_at_utc"], "http_status": m["http_status"],
                         "n_records": m["n_entries"], "feed_updated": m.get("feed_updated", ""), "url": m["url"]})
    for m in smetas:
        log_rows.append({"resource": "search", "country": m["country"], "key": m["keyword"],
                         "fetched_at_utc": m["fetched_at_utc"], "http_status": m["http_status"],
                         "n_records": m["n_results"], "feed_updated": "", "url": m["url"]})
    for m in sorted(lmetas, key=lambda x: x["fetched_at_utc"]):
        log_rows.append({"resource": "lookup", "country": m["country"], "key": f"{len(m['requested_ids'])} ids requested",
                         "fetched_at_utc": m["fetched_at_utc"], "http_status": m["http_status"],
                         "n_records": len(m["found_ids"]), "feed_updated": "", "url": "https://itunes.apple.com/lookup?id=<ids>&country=" + m["country"]})
    write_csv(os.path.join(OUT_DIR, "ios_collection_log.csv"), log_rows,
              ["resource", "country", "key", "fetched_at_utc", "http_status", "n_records", "feed_updated", "url"])

    print("universe:", len(uni), "of", len(master), "apps;",
          dict(collections.Counter(m["segment"] for m in uni)))
    print("tiers:", dict(collections.Counter(m["tier"] for m in uni)))
    print("high-volume publishers:", len(hv_publishers))
    return master


if __name__ == "__main__":
    build()
    sys.exit(0)
