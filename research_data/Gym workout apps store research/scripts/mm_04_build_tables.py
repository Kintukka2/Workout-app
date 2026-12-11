#!/usr/bin/env python3
"""Build the derived tables for the mass-market publisher profiles (notes file 21).

Inputs
  * project datasets: ios/ios_universe.csv, ios/ios_apps_master.csv, ios/ios_keyword_rankings.csv,
    ios/ios_charts.csv, android/gp_universe.csv, android/gp_apps_master.csv,
    android/gp_keyword_rankings.csv, android/gp_charts.csv
  * raw caches written by mm_02_fetch_play.mjs and mm_03_fetch_ios.py (outside the repo)

Outputs (DATA/profiles/)
  massmarket_portfolio_google_play.csv   one row per app on each publisher's Play developer page (US)
  massmarket_portfolio_app_store.csv     one row per app on each publisher's App Store account (US)
  massmarket_portfolio_summary.csv       one row per developer account: app counts and sums
  massmarket_flagship_app_store_pages.csv  parsed listing pages (IAP, cadence, privacy, languages)
  massmarket_app_store_iap_items.csv     every in-app purchase item shown on those pages
  massmarket_gym_keyword_top10.csv       top-10 results for the 41 gym / strength keywords, both stores,
                                         with a mass-market flag and publisher key
  massmarket_gym_keyword_summary.csv     per app: number of gym keywords in the top 10, by store / country

All store figures are store-reported on 11 Dec 2026 unless a column says otherwise.
"""
import csv
import datetime as dt
import glob
import json
import os
import statistics
import sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mm_config import (DATA_DIR, GYM_KEYWORDS, GYM_STRICT, OUT_DIR, PUBLISHERS, RAW_DIR)  # noqa: E402

TODAY = dt.date(2026, 12, 11)
MAIN_GP_RAW = "/tmp/claude-0/s/464126820108/scratchpad/raw/android/apps"


def read_csv(rel):
    with open(os.path.join(DATA_DIR, rel), newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def write_csv(name, cols, rows):
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(os.path.join(OUT_DIR, name), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(cols)
        for r in rows:
            w.writerow([r.get(c, "") if r.get(c) is not None else "" for c in cols])
    print("wrote", name, len(rows))


def num(x, default=0):
    try:
        return int(float(x))
    except Exception:  # noqa
        return default


# ---------------------------------------------------------------------------------------------
# datasets
# ---------------------------------------------------------------------------------------------
gp_master = {r["app_id"]: r for r in read_csv("android/gp_apps_master.csv")}
gp_uni = {r["app_id"]: r for r in read_csv("android/gp_universe.csv")}
ios_master = {r["app_id"]: r for r in read_csv("ios/ios_apps_master.csv")}
ios_uni = {r["app_id"]: r for r in read_csv("ios/ios_universe.csv")}

# Play developer name -> publisher key ; iOS developer id -> publisher key
gp_dev_key = {}
ios_dev_key = {}
for p in PUBLISHERS:
    for d in p.get("gp_devs", []):
        gp_dev_key.setdefault(d, p["key"])
    for i in p.get("ios_dev_ids", []):
        ios_dev_key.setdefault(str(i), p["key"])
gp_dev_key.update({"Simple.Life Apps Inc": "simple", "Verv Inc": "verv", "Organic Apps Inc": "organic",
                   "Luvu, Inc.": "luvu", "TechPionners Team": "musclemonster",
                   "Fitify Apps": "fitify", "Simple Design Ltd.": "simpledesign"})
ios_dev_key.update({"896501517": "simpledesign", "1687443479": "simpledesign", "1850146775": "takalogy",
                    "983693693": "downdog", "1569375573": "verv", "1274051421": "luni",
                    "1698355411": "extramile", "1472196408": "nexoft", "1667269366": "zing",
                    "1849593778": "expoleap"})

# ---------------------------------------------------------------------------------------------
# 1. Google Play portfolios
# ---------------------------------------------------------------------------------------------
def gp_detail(app_id):
    for d, src in ((os.path.join(RAW_DIR, "gp_apps"), "fetched_for_profiles"), (MAIN_GP_RAW, "main_harvest")):
        f = os.path.join(d, app_id + ".json")
        if os.path.exists(f):
            rec = json.load(open(f, encoding="utf-8"))
            if rec.get("status") == "ok":
                return rec, src
    return None, None


gp_rows = []
gp_summary = []
for f in sorted(glob.glob(os.path.join(RAW_DIR, "gp_dev", "*.json"))):
    dev = json.load(open(f, encoding="utf-8"))
    name = dev["developer"]
    key = gp_dev_key.get(name, dev.get("key") or "other_tier1")
    rows = []
    for a in dev.get("results", []):
        rec, src = gp_detail(a["appId"])
        d = (rec or {}).get("data") or {}
        m = gp_master.get(a["appId"], {})
        u = gp_uni.get(a["appId"], {})
        upd = d.get("updated")
        upd_date = (dt.datetime.fromtimestamp(upd / 1000, dt.timezone.utc).date().isoformat()
                    if isinstance(upd, (int, float)) else "")
        country = (d.get("developerCountry") or {}).get("name", "")
        rows.append(dict(
            publisher_key=key, developer=name, developer_country=country or m.get("developer_country", ""),
            app_id=a["appId"], title=d.get("title") or a.get("title"), genre=d.get("genre", ""),
            max_installs=d.get("maxInstalls", ""), installs_band=d.get("installs", ""),
            ratings=d.get("ratings", ""), score=round(d["score"], 2) if d.get("score") else "",
            hist_1_share=(round(d["histogram"]["1"] / max(1, sum(d["histogram"].values())), 4)
                          if isinstance(d.get("histogram"), dict) and sum(d["histogram"].values()) else ""),
            free=d.get("free", ""), offers_iap=d.get("offersIAP", ""), iap_range=d.get("IAPRange", "") or "",
            ad_supported=d.get("adSupported", ""), released=d.get("released", ""), updated=upd_date,
            days_since_update=(TODAY - dt.date.fromisoformat(upd_date)).days if upd_date else "",
            developer_website=d.get("developerWebsite", "") or "", privacy_policy_host=(
                (d.get("privacyPolicy") or "").split("/")[2] if (d.get("privacyPolicy") or "").startswith("http") else ""),
            segment=u.get("segment", m.get("segment", "")), tier=u.get("tier", ""),
            hf_free_us=m.get("hf_free_us", ""), hf_grossing_us=m.get("hf_grossing_us", ""),
            best_hf_free=(m.get("best_hf_free_rank", "") + " " + m.get("best_hf_free_country", "")).strip(),
            best_hf_grossing=(m.get("best_hf_grossing_rank", "") + " " + m.get("best_hf_grossing_country", "")).strip(),
            keywords_top10_us=m.get("keywords_top10", ""), in_project_dataset=bool(m),
            detail_source=src or "missing", summary=(d.get("summary") or "")[:160],
        ))
    rows.sort(key=lambda r: -num(r["max_installs"]))
    gp_rows += rows
    hf = [r for r in rows if r["genre"] == "Health & Fitness"]
    gp_summary.append(dict(
        store="google_play", publisher_key=key, developer_account=name,
        developer_country=next((r["developer_country"] for r in rows if r["developer_country"]), ""),
        apps_listed=len(rows), apps_health_fitness=len(hf),
        sum_max_installs=sum(num(r["max_installs"]) for r in rows),
        sum_max_installs_health_fitness=sum(num(r["max_installs"]) for r in hf),
        sum_ratings=sum(num(r["ratings"]) for r in rows),
        apps_100m_plus=sum(1 for r in rows if num(r["max_installs"]) >= 100_000_000),
        apps_10m_plus=sum(1 for r in rows if num(r["max_installs"]) >= 10_000_000),
        apps_1m_plus=sum(1 for r in rows if num(r["max_installs"]) >= 1_000_000),
        apps_ad_supported=sum(1 for r in rows if r["ad_supported"] is True),
        apps_with_iap=sum(1 for r in rows if r["offers_iap"] is True),
        apps_updated_90d=sum(1 for r in rows if r["days_since_update"] != "" and r["days_since_update"] <= 90),
        apps_released_2025_26=sum(1 for r in rows if str(r["released"])[-4:] in ("2025", "2026")),
        top_app=rows[0]["title"] if rows else "", top_app_installs=rows[0]["max_installs"] if rows else "",
        basis="Play developer page (US storefront) + listing details", as_of="2026-12-11",
    ))
write_csv("massmarket_portfolio_google_play.csv",
          ["publisher_key", "developer", "developer_country", "app_id", "title", "genre", "max_installs",
           "installs_band", "ratings", "score", "hist_1_share", "free", "offers_iap", "iap_range", "ad_supported",
           "released", "updated", "days_since_update", "developer_website", "privacy_policy_host", "segment", "tier",
           "hf_free_us", "hf_grossing_us", "best_hf_free", "best_hf_grossing", "keywords_top10_us",
           "in_project_dataset", "detail_source", "summary"], gp_rows)

# ---------------------------------------------------------------------------------------------
# 2. App Store portfolios
# ---------------------------------------------------------------------------------------------
ios_rows = []
ios_summary = []
for f in sorted(glob.glob(os.path.join(RAW_DIR, "ios_dev", "*.json"))):
    dev = json.load(open(f, encoding="utf-8"))
    did = str(dev["developer_id"])
    key = ios_dev_key.get(did, "other")
    rows = []
    for a in dev.get("apps", []):
        aid = str(a.get("trackId"))
        m = ios_master.get(aid, {})
        u = ios_uni.get(aid, {})
        rel = (a.get("releaseDate") or "")[:10]
        cur = (a.get("currentVersionReleaseDate") or "")[:10]
        rows.append(dict(
            publisher_key=key, developer_id=did, developer=dev.get("artist_name") or dev.get("label"),
            seller=a.get("sellerName", ""), app_id=aid, name=a.get("trackName", ""),
            primary_genre=a.get("primaryGenreName", ""), us_rating_count=a.get("userRatingCount", 0) or 0,
            us_rating=round(a.get("averageUserRating") or 0, 2), price=a.get("formattedPrice", ""),
            release_date=rel, current_version_date=cur,
            days_since_update=(TODAY - dt.date.fromisoformat(cur)).days if cur else "",
            language_count=len(a.get("languageCodesISO2A") or []), seller_url=a.get("sellerUrl", "") or "",
            bundle_id=a.get("bundleId", ""), segment=u.get("segment", m.get("segment", "")), tier=u.get("tier", ""),
            us_hf_free_rank=m.get("us_hf_free_rank", ""), us_hf_grossing_rank=m.get("us_hf_grossing_rank", ""),
            best_hf_free_rank=m.get("best_hf_free_rank", ""), best_hf_grossing_rank=m.get("best_hf_grossing_rank", ""),
            kw_top10_us=m.get("kw_top10_us", ""), kw_top10_us_core_gym=m.get("kw_top10_us_core_gym", ""),
            in_project_dataset=bool(m),
        ))
    rows.sort(key=lambda r: -num(r["us_rating_count"]))
    ios_rows += rows
    hf = [r for r in rows if r["primary_genre"] == "Health & Fitness"]
    ios_summary.append(dict(
        store="app_store", publisher_key=key, developer_account="%s (id %s)" % (dev.get("artist_name") or dev.get("label"), did),
        developer_country="", apps_listed=len(rows), apps_health_fitness=len(hf),
        sum_us_ratings=sum(num(r["us_rating_count"]) for r in rows),
        sum_us_ratings_health_fitness=sum(num(r["us_rating_count"]) for r in hf),
        apps_100k_plus_ratings=sum(1 for r in rows if num(r["us_rating_count"]) >= 100_000),
        apps_10k_plus_ratings=sum(1 for r in rows if num(r["us_rating_count"]) >= 10_000),
        apps_updated_90d=sum(1 for r in rows if r["days_since_update"] != "" and r["days_since_update"] <= 90),
        apps_released_2025_26=sum(1 for r in rows if r["release_date"][:4] in ("2025", "2026")),
        median_language_count=statistics.median([r["language_count"] for r in rows]) if rows else "",
        top_app=rows[0]["name"] if rows else "", top_app_us_ratings=rows[0]["us_rating_count"] if rows else "",
        basis="iTunes Lookup API, developer id, entity=software, US storefront", as_of="2026-12-11",
    ))
write_csv("massmarket_portfolio_app_store.csv",
          ["publisher_key", "developer_id", "developer", "seller", "app_id", "name", "primary_genre", "us_rating_count",
           "us_rating", "price", "release_date", "current_version_date", "days_since_update", "language_count",
           "seller_url", "bundle_id", "segment", "tier", "us_hf_free_rank", "us_hf_grossing_rank", "best_hf_free_rank",
           "best_hf_grossing_rank", "kw_top10_us", "kw_top10_us_core_gym", "in_project_dataset"], ios_rows)

sum_cols = ["store", "publisher_key", "developer_account", "developer_country", "apps_listed", "apps_health_fitness",
            "sum_max_installs", "sum_max_installs_health_fitness", "sum_ratings", "apps_100m_plus", "apps_10m_plus",
            "apps_1m_plus", "apps_ad_supported", "apps_with_iap", "sum_us_ratings", "sum_us_ratings_health_fitness",
            "apps_100k_plus_ratings", "apps_10k_plus_ratings", "apps_updated_90d", "apps_released_2025_26",
            "median_language_count", "top_app", "top_app_installs", "top_app_us_ratings", "basis", "as_of"]
write_csv("massmarket_portfolio_summary.csv", sum_cols,
          sorted(gp_summary, key=lambda r: -r["sum_max_installs"]) + sorted(ios_summary, key=lambda r: -r["sum_us_ratings"]))

# ---------------------------------------------------------------------------------------------
# 3. Flagship App Store listing pages
# ---------------------------------------------------------------------------------------------
parsed = {}
pp = os.path.join(RAW_DIR, "appstore_pages_parsed.jsonl")
if os.path.exists(pp):
    for line in open(pp, encoding="utf-8"):
        try:
            r = json.loads(line)
        except Exception:  # noqa
            continue
        k = (r["id"], r["storefront"])
        if k not in parsed or r.get("http") == "200":
            parsed[k] = r
page_rows = []
iap_rows = []
flag_key = {}
for p in PUBLISHERS:
    for i in p.get("flag_ios", []):
        flag_key.setdefault(str(i), p["key"])
for (aid, cc), r in sorted(parsed.items()):
    m = ios_master.get(aid, {})
    key = flag_key.get(aid) or ios_dev_key.get(str(r.get("developer_id") or m.get("developer_id") or ""), "")
    vh = [v for v in (r.get("version_history") or []) if v.get("date")]
    dates = sorted((dt.date.fromisoformat(v["date"]) for v in vh), reverse=True)
    gaps = [(dates[i] - dates[i + 1]).days for i in range(len(dates) - 1)]
    n365 = sum(1 for d in dates if (TODAY - d).days <= 365)
    n90 = sum(1 for d in dates if (TODAY - d).days <= 90)
    generic_notes = sum(1 for v in vh if any(w in (v.get("notes") or "").lower() for w in
                                              ("bug", "performance", "improvement", "minor", "stability")))
    priv = r.get("privacy") or {}
    iaps = r.get("iap") or []
    if not r.get("languages") and r.get("languages_summary"):
        r["languages"] = [r["languages_summary"]]  # single-language listing (summary only)
    prices = []
    for name, price in iaps:
        try:
            prices.append(float(price.replace("$", "").replace(",", "")))
        except Exception:  # noqa
            pass
        iap_rows.append(dict(publisher_key=key, app_id=aid, app=r.get("title"), storefront=cc, iap_name=name,
                             iap_price=price, fetched=r.get("fetched"), source_url=r.get("url")))
    weekly = [n for n, _ in iaps if "week" in (n or "").lower()]
    lifetime = [n for n, _ in iaps if any(w in (n or "").lower() for w in ("lifetime", "forever", "life time"))]
    page_rows.append(dict(
        publisher_key=key, app_id=aid, storefront=cc, http=r.get("http"), title=r.get("title"),
        subtitle=r.get("subtitle"), seller=r.get("seller"), developer=r.get("developer"),
        developer_id=r.get("developer_id"), size=r.get("size"), age_rating=r.get("age_rating"),
        rating_average=r.get("rating_average"), rating_count=r.get("rating_count"),
        one_star_share=(round(r["rating_counts_5_to_1"][-1] / max(1, sum(r["rating_counts_5_to_1"])), 4)
                        if isinstance(r.get("rating_counts_5_to_1"), list) and r["rating_counts_5_to_1"]
                        and all(isinstance(x, (int, float)) for x in r["rating_counts_5_to_1"]) else ""),
        language_count=len(r.get("languages") or []), languages="; ".join(r.get("languages") or []),
        has_watch_app=r.get("has_watch_app"), editors_choice=r.get("editors_choice"),
        has_external_purchases_flag=r.get("has_external_purchases_flag"),
        iap_items_shown=len(iaps), iap_min=min(prices) if prices else "", iap_max=max(prices) if prices else "",
        iap_weekly_items="; ".join(weekly), iap_lifetime_items="; ".join(lifetime),
        iap_list=" | ".join("%s %s" % (n, pr) for n, pr in iaps),
        versions_listed=len(vh), latest_version=vh[0]["version"] if vh else "",
        latest_version_date=dates[0].isoformat() if dates else "",
        oldest_listed_version_date=dates[-1].isoformat() if dates else "",
        releases_last_365d=n365, releases_last_90d=n90,
        history_truncated_at_25=len(vh) >= 25,
        median_days_between_releases=statistics.median(gaps) if gaps else "",
        generic_release_notes_share=round(generic_notes / len(vh), 2) if vh else "",
        privacy_tracking=("; ".join(priv.get("DATA_USED_TO_TRACK_YOU", [])) if "DATA_USED_TO_TRACK_YOU" in priv else "none declared"),
        privacy_linked="; ".join(priv.get("DATA_LINKED_TO_YOU", [])),
        privacy_not_linked="; ".join(priv.get("DATA_NOT_LINKED_TO_YOU", [])),
        privacy_no_data="DATA_NOT_COLLECTED" in priv,
        in_app_events="; ".join("%s (%s, %s to %s)" % (e["title"], e["kind"], e["start"], e["end"]) for e in (r.get("events") or [])),
        more_by_developer="; ".join(x["title"] for x in (r.get("more_by_developer") or [])[:12]),
        copyright=r.get("copyright"), page_source=r.get("source"), fetched=r.get("fetched"), source_url=r.get("url"),
    ))
write_csv("massmarket_flagship_app_store_pages.csv",
          ["publisher_key", "app_id", "storefront", "http", "title", "subtitle", "seller", "developer", "developer_id",
           "size", "age_rating", "rating_average", "rating_count", "one_star_share", "language_count", "languages",
           "has_watch_app", "editors_choice", "has_external_purchases_flag", "iap_items_shown", "iap_min", "iap_max",
           "iap_weekly_items", "iap_lifetime_items", "iap_list", "versions_listed", "latest_version",
           "latest_version_date", "oldest_listed_version_date", "releases_last_365d", "releases_last_90d",
           "history_truncated_at_25", "median_days_between_releases", "generic_release_notes_share",
           "privacy_tracking", "privacy_linked", "privacy_not_linked", "privacy_no_data", "in_app_events",
           "more_by_developer", "copyright", "page_source", "fetched", "source_url"], page_rows)
write_csv("massmarket_app_store_iap_items.csv",
          ["publisher_key", "app_id", "app", "storefront", "iap_name", "iap_price", "fetched", "source_url"], iap_rows)

# ---------------------------------------------------------------------------------------------
# 4. Gym / strength keywords: who is in the top 10
# ---------------------------------------------------------------------------------------------
# mass-market flag = dataset segment massmarket_home_workout OR a developer account of a profiled publisher
ios_pub_devs = {}
for r in ios_rows:
    ios_pub_devs[r["app_id"]] = r["publisher_key"]
gp_pub_apps = {r["app_id"]: r["publisher_key"] for r in gp_rows}
kw_rows = []
for store, rel, idcol, namecol in (("app_store", "ios/ios_keyword_rankings.csv", "app_id", "name"),
                                   ("google_play", "android/gp_keyword_rankings.csv", "app_id", "title")):
    for r in read_csv(rel):
        if r["keyword"] not in GYM_KEYWORDS or num(r["rank"], 99) > 10:
            continue
        if store == "app_store":
            u = ios_uni.get(r["app_id"], {})
            key = ios_pub_devs.get(r["app_id"], "")
            seg = u.get("segment", ios_master.get(r["app_id"], {}).get("segment", ""))
            size = u.get("us_rating_count", r.get("rating_count", ""))
            size_label = "us_rating_count"
        else:
            u = gp_uni.get(r["app_id"], {})
            key = gp_pub_apps.get(r["app_id"], "")
            seg = u.get("segment", gp_master.get(r["app_id"], {}).get("segment", ""))
            size = u.get("max_installs", gp_master.get(r["app_id"], {}).get("max_installs", ""))
            size_label = "max_installs"
        mm = seg == "massmarket_home_workout" or (key not in ("", "other", "zing", "expoleap"))
        kw_rows.append(dict(store=store, country=r["country"], keyword=r["keyword"],
                            strict_gym_keyword=r["keyword"] in GYM_STRICT, rank=r["rank"], app_id=r["app_id"],
                            app=r[namecol], developer=r["developer"], dataset_segment=seg,
                            publisher_key=key, massmarket=mm, size=size, size_metric=size_label))
write_csv("massmarket_gym_keyword_top10.csv",
          ["store", "country", "keyword", "strict_gym_keyword", "rank", "app_id", "app", "developer",
           "dataset_segment", "publisher_key", "massmarket", "size", "size_metric"], kw_rows)

agg = defaultdict(lambda: dict(n=0, strict=0, top3=0, rank1=0, kws=[]))
for r in kw_rows:
    k = (r["store"], r["country"], r["app_id"])
    a = agg[k]
    a.update(app=r["app"], developer=r["developer"], dataset_segment=r["dataset_segment"],
             publisher_key=r["publisher_key"], massmarket=r["massmarket"], size=r["size"])
    a["n"] += 1
    a["strict"] += 1 if r["strict_gym_keyword"] else 0
    a["top3"] += 1 if num(r["rank"]) <= 3 else 0
    a["rank1"] += 1 if num(r["rank"]) == 1 else 0
    a["kws"].append("%s#%s" % (r["keyword"], r["rank"]))
sum_rows = []
for (store, country, app_id), a in agg.items():
    sum_rows.append(dict(store=store, country=country, app_id=app_id, app=a["app"], developer=a["developer"],
                         dataset_segment=a["dataset_segment"], publisher_key=a["publisher_key"],
                         massmarket=a["massmarket"], size=a["size"], gym_keywords_top10=a["n"],
                         strict_gym_keywords_top10=a["strict"], gym_keywords_top3=a["top3"],
                         gym_keywords_rank1=a["rank1"],
                         keywords="; ".join(sorted(a["kws"], key=lambda x: int(x.split("#")[1])))))
sum_rows.sort(key=lambda r: (r["store"], r["country"], -r["gym_keywords_top10"]))
write_csv("massmarket_gym_keyword_summary.csv",
          ["store", "country", "app_id", "app", "developer", "dataset_segment", "publisher_key", "massmarket", "size",
           "gym_keywords_top10", "strict_gym_keywords_top10", "gym_keywords_top3", "gym_keywords_rank1", "keywords"],
          sum_rows)
