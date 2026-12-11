#!/usr/bin/env python3
"""Step 2 of the "adjacent and niche corners" job (notes 23_niche_regional_adjacent.md).

Builds the deliverables in ../adjacent/ from
  * the project datasets (ios/ and android/ folders, harvested 11 Dec 2026),
  * the base tables written by adjacent_01_base_tables.py (../adjacent/base/),
  * the analyst's curated lists in adjacent_curation.py,
  * pricing/pricing_matrix.csv (note 04) for prices already researched.

Outputs
  niche_leaders.csv                  leaders of each discipline / tool / audience niche on both stores
  regional_leaders.csv               apps that are strong outside the US, with per-storefront rating counts
  open_source_apps.csv               open-source and indie alternatives: repository and store presence
  wearable_platform_footprint.csv    store scale and chart positions of wearable / platform / equipment apps
  keyword_supply_weakness.csv        quality of the top-10 results for each of the 67 keywords (both stores)
  au_gym_strength_top.csv            top gym / strength apps by Australian rating count with AU chart ranks
  niche_subsegment_summary.csv       size of every niche_discipline subsegment in both universes
  program_mentions_in_listings.csv   which large general trackers name classic programmes in their listing
  adjacent_stats.json                every aggregate quoted in the notes

All store figures are store-reported (App Store / Google Play, 11 Dec 2026); indices, flags, niche
assignments and "what it does" texts are the analyst's inference.  No network calls.
"""
import csv
import datetime as dt
import gzip
import json
import os
import re
import statistics as st
import sys
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import adjacent_curation as cur  # noqa: E402

DATA = os.path.normpath(os.path.join(HERE, ".."))
ADJ = os.path.join(DATA, "adjacent")
BASE = os.path.join(ADJ, "base")
TODAY = dt.date(2026, 12, 11)
AS_OF = "2026-12-11"
CC = ["us", "gb", "au", "ca", "de"]
csv.field_size_limit(10 ** 9)
STATS = {}


def rd(rel):
    with open(os.path.join(DATA, rel), newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return 0.0


def inum(x):
    return int(num(x)) if x not in ("", None) else ""


def days_since(d):
    try:
        return (TODAY - dt.date.fromisoformat((d or "")[:10])).days
    except ValueError:
        return None


def write(name, cols, rows):
    path = os.path.join(ADJ, name)
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        for r in rows:
            w.writerow({k: ("" if r.get(k) is None else r.get(k)) for k in cols})
    print(f"{name}: {len(rows)} rows")


# ---------------------------------------------------------------------------------------------------------
# Load
# ---------------------------------------------------------------------------------------------------------
IOS_M = {r["app_id"]: r for r in rd("ios/ios_apps_master.csv")}
IOS_U = rd("ios/ios_universe.csv")
IOS_CH = rd("ios/ios_charts.csv")
IOS_KW = rd("ios/ios_keyword_rankings.csv")
GP_M = {r["app_id"]: r for r in rd("android/gp_apps_master.csv")}
GP_U = rd("android/gp_universe.csv")
GP_CH = rd("android/gp_charts.csv")
GP_KW = rd("android/gp_keyword_rankings.csv")
CNT = {r["app_id"]: r for r in rd("adjacent/base/ios_rating_counts_by_storefront.csv")}
GP_X = {r["app_id"]: r for r in rd("adjacent/base/gp_extra_apps.csv")}
IAP = defaultdict(list)
for r in rd("adjacent/base/ios_listing_iap_adjacent.csv"):
    IAP[(r["apple_id"], r["storefront"])].append(r)
# fall back to the pricing job's App Store IAP capture (note 04) for apps this job did not fetch
for r in rd("pricing/appstore_iap_raw.csv"):
    key = (r["apple_id"], r["storefront"])
    if key not in IAP or IAP[key] and IAP[key][0].get("_from_pricing"):
        IAP[key].append(dict(iap_name=r["iap_name"], iap_price_as_listed=r["iap_price_as_listed"], _from_pricing=True))
PRICING = defaultdict(list)
for r in rd("pricing/pricing_matrix.csv"):
    PRICING[r["app"]].append(r)

ios_chart = defaultdict(dict)   # app_id -> {(cc, chart, scope): rank}
for r in IOS_CH:
    ios_chart[r["app_id"]][(r["country"], r["chart"], r["scope"])] = int(r["rank"])
gp_chart = defaultdict(dict)
for r in GP_CH:
    gp_chart[r["app_id"]][(r["country"], r["collection"], r["scope"])] = int(r["rank"])


def chart_str(m, scope="health_fitness", order=("us", "gb", "au", "ca", "de", "in", "br")):
    out = []
    for cc in order:
        for ch, lab in (("top_free", "free"), ("top_grossing", "grossing"), ("top_paid", "paid")):
            rk = m.get((cc, ch, scope))
            if rk:
                out.append(f"{cc}:{lab}#{rk}")
    return ";".join(out)


def counts(app_id):
    c = CNT.get(str(app_id), {})
    return {cc: (int(num(c.get("ratings_" + cc))) if c.get("ratings_" + cc) not in ("", None) else None) for cc in CC}


def ios_fields(app_id):
    if not app_id:
        return {}
    c, m = CNT.get(app_id, {}), IOS_M.get(app_id, {})
    v = counts(app_id)
    out = dict(ios_app_id=app_id, ios_name=c.get("name") or m.get("name"), ios_seller=c.get("seller") or m.get("seller"),
               ios_segment=m.get("segment", ""), ios_subsegment=m.get("subsegment", ""),
               ios_us_ratings=v["us"], ios_us_avg=round(num(c.get("avg_us")), 2) if c.get("avg_us") else "",
               ios_gb_ratings=v["gb"], ios_au_ratings=v["au"], ios_ca_ratings=v["ca"], ios_de_ratings=v["de"],
               ios_released=c.get("release_date") or m.get("release_date", "")[:10],
               ios_last_update=c.get("last_update") or m.get("current_version_date", "")[:10],
               ios_upfront_price_usd=c.get("price") if c.get("price") not in ("", None) else m.get("price"),
               ios_hf_chart_ranks=chart_str(ios_chart.get(app_id, {})),
               ios_overall_chart_ranks=chart_str(ios_chart.get(app_id, {}), scope="overall"),
               ios_kw_top10_us=m.get("kw_top10_us", ""),
               ios_url=f"https://apps.apple.com/us/app/id{app_id}")
    return out


def gp_fields(app_id):
    if not app_id:
        return {}
    m, x = GP_M.get(app_id), GP_X.get(app_id)
    if m:
        out = dict(gp_app_id=app_id, gp_title=m["title"], gp_developer=m["developer"], gp_developer_country=m["developer_country"],
                   gp_max_installs=inum(m["max_installs"]), gp_ratings=inum(m["ratings"]),
                   gp_score=round(num(m["score"]), 2) if m["score"] else "", gp_released=m["released_date"],
                   gp_updated=m["updated_date"], gp_free=m["free"], gp_price=m["price"], gp_iap_range=m["iap_range"],
                   gp_ads=m["ad_supported"], gp_segment=m["segment"], gp_kw_top10_us=m.get("keywords_top10", ""))
    elif x and x.get("detail_status") == "ok":
        out = dict(gp_app_id=app_id, gp_title=x["title"], gp_developer=x["developer"], gp_developer_country=x["developer_country"],
                   gp_max_installs=inum(x["max_installs"]), gp_ratings=inum(x["ratings"]), gp_score=x["score"],
                   gp_released=x["released_date"], gp_updated=x["updated_date"], gp_free=x["free"].lower(),
                   gp_price=x["price_text"], gp_iap_range=x["iap_range"], gp_ads=x["ad_supported"].lower(),
                   gp_segment="(not in gp_apps_master; fetched by this job)", gp_kw_top10_us="")
    else:
        return dict(gp_app_id=app_id, gp_title="listing not found on 11 Dec 2026")
    out["gp_hf_chart_ranks"] = chart_str(gp_chart.get(app_id, {}))
    out["gp_overall_us_ranks"] = chart_str(gp_chart.get(app_id, {}), scope="overall", order=("us",))
    out["gp_url"] = f"https://play.google.com/store/apps/details?id={app_id}&hl=en&gl=us"
    return out


def iap_summary(apple_id, storefront="us", max_names=6):
    """Collapse the listing's in-app purchase list: one entry per product name with its distinct prices."""
    rows = [r for r in IAP.get((apple_id, storefront), []) if r["iap_name"]]
    if not rows:
        return ""
    by = defaultdict(list)
    for r in rows:
        name = re.sub(r"\s+", " ", r["iap_name"]).strip()
        price = r["iap_price_as_listed"].replace("\xa0", " ")
        if price not in by[name]:
            by[name].append(price)
    parts = [f"{n} {'/'.join(p)}" for n, p in list(by.items())[:max_names]]
    return "; ".join(parts)


# Only legal forms that point to one country (or a small group) are used; "Inc", "Ltd" and "Limited" are not.
SUFFIX = [(r"\bpty\.? ?ltd|pty limited|\bpty\b", "Australia"), (r"\bgmbh\b|gmbh & co", "Germany / Austria / Switzerland"),
          (r"\bab$", "Sweden"), (r"sociedad limitada|\bs\.l\.u?\.?$", "Spain"), (r"\boy$", "Finland"), (r"\bb\.v\.?$", "Netherlands"),
          (r"sp\. z o\.o\.", "Poland"), (r"pte\.? ?ltd", "Singapore"), (r"\bltda\b", "Brazil"), (r"\bkft\.?$", "Hungary"),
          (r"\bllc\b", "United States (likely)")]


def seller_country(seller):
    s = (seller or "").lower()
    for rx, c in SUFFIX:
        if re.search(rx, s):
            return c
    return ""


# ---------------------------------------------------------------------------------------------------------
# Baseline ratios for the regional skew index
# ---------------------------------------------------------------------------------------------------------
def baseline():
    rows = []
    for r in IOS_U:
        v = counts(r["app_id"])
        if v["us"] and v["us"] >= 5000 and all(v[c] is not None for c in CC):
            rows.append(v)
    base = {c: round(st.median(v[c] / v["us"] for v in rows), 4) for c in ["gb", "au", "ca", "de"]}
    STATS["regional_baseline"] = dict(n_apps=len(rows), definition="median of (storefront rating count / US rating count) over universe apps with >= 5,000 US ratings and a count in all five storefronts", median_ratio=base)
    return base


BASELINE = baseline()


def skew(v, cc):
    if not v.get("us") or v.get(cc) is None:
        return ""
    return round((v[cc] / v["us"]) / BASELINE[cc], 1)


# ---------------------------------------------------------------------------------------------------------
# 1. niche_leaders.csv
# ---------------------------------------------------------------------------------------------------------
def build_niche():
    out = []
    for niche, label, ios_id, gp_id, price, basis, differs, biz in cur.NICHE:
        row = dict(niche=niche, app=label, price_summary=price, price_basis=basis,
                   what_it_does_that_general_trackers_do_not=differs, business_note=biz, as_of=AS_OF)
        row.update(ios_fields(ios_id))
        row.update(gp_fields(gp_id))
        row["ios_iap_us_listed"] = iap_summary(ios_id, "us") if ios_id else ""
        if not row["ios_iap_us_listed"] and ios_id and IAP.get((ios_id, "au")):
            row["ios_iap_us_listed"] = "(AU storefront, AUD) " + iap_summary(ios_id, "au")
        pc = row.get("gp_developer_country") or ""
        row["publisher_country"] = pc or seller_country(row.get("ios_seller"))
        row["publisher_country_basis"] = ("Google Play listing (developer address)" if pc else
                                          ("inference from App Store seller legal form" if row["publisher_country"] else "not found"))
        src = []
        if ios_id:
            src.append(row["ios_url"])
        if gp_id and row.get("gp_url"):
            src.append(row["gp_url"])
        row["sources"] = " ; ".join(src)
        out.append(row)
    # rank inside each niche: by US App Store ratings, then by Play installs for Play-only rows
    by = defaultdict(list)
    for r in out:
        by[r["niche"]].append(r)
    for niche, lst in by.items():
        for i, r in enumerate(sorted(lst, key=lambda r: -(r.get("ios_us_ratings") or 0)), 1):
            r["rank_in_niche_by_ios_us_ratings"] = i if r.get("ios_app_id") else ""
        for i, r in enumerate(sorted([x for x in lst if x.get("gp_max_installs") not in ("", None)], key=lambda r: -r["gp_max_installs"]), 1):
            r["rank_in_niche_by_play_installs"] = i
    cols = ["niche", "app", "publisher_country", "publisher_country_basis", "rank_in_niche_by_ios_us_ratings", "rank_in_niche_by_play_installs",
            "ios_app_id", "ios_name", "ios_seller", "ios_segment", "ios_subsegment", "ios_us_ratings", "ios_us_avg", "ios_gb_ratings",
            "ios_au_ratings", "ios_ca_ratings", "ios_de_ratings", "ios_released", "ios_last_update", "ios_upfront_price_usd",
            "ios_iap_us_listed", "ios_hf_chart_ranks", "ios_kw_top10_us",
            "gp_app_id", "gp_title", "gp_developer", "gp_developer_country", "gp_max_installs", "gp_ratings", "gp_score", "gp_released",
            "gp_updated", "gp_free", "gp_price", "gp_iap_range", "gp_ads", "gp_hf_chart_ranks", "gp_kw_top10_us",
            "price_summary", "price_basis", "what_it_does_that_general_trackers_do_not", "business_note", "sources", "as_of"]
    write("niche_leaders.csv", cols, out)
    agg = {}
    for niche, lst in by.items():
        agg[niche] = dict(rows=len(lst), sum_ios_us_ratings=sum(r.get("ios_us_ratings") or 0 for r in lst),
                          sum_play_installs=sum(r.get("gp_max_installs") or 0 for r in lst if r.get("gp_max_installs") not in ("", None)))
    STATS["niche_leaders_curated"] = agg
    return out


# ---------------------------------------------------------------------------------------------------------
# 2. niche_subsegment_summary.csv (whole universes, harvester classification)
# ---------------------------------------------------------------------------------------------------------
def build_subsegment_summary():
    out = []
    by = defaultdict(list)
    for r in IOS_U:
        if r["segment"] == "niche_discipline":
            by[r["subsegment"]].append(r)
    for sub, lst in sorted(by.items()):
        cnts = sorted((num(r["us_rating_count"]) for r in lst), reverse=True)
        upd = [days_since(r["last_update"]) for r in lst]
        rel = [r["release_date"][:4] for r in lst]
        top = sorted(lst, key=lambda r: -num(r["us_rating_count"]))[:3]
        out.append(dict(store="App Store (US)", subsegment=sub, apps=len(lst), sum_us_ratings_or_installs=int(sum(cnts)),
                        apps_with_1000_plus=sum(1 for c in cnts if c >= 1000), apps_with_zero=sum(1 for c in cnts if c == 0),
                        top1_share_pct=round(100 * cnts[0] / sum(cnts), 1) if sum(cnts) else "",
                        released_2026_pct=round(100 * sum(1 for y in rel if y == "2026") / len(lst), 1),
                        not_updated_365d_pct=round(100 * sum(1 for u in upd if u is not None and u > 365) / len(lst), 1),
                        paid_upfront=sum(1 for r in lst if num(r["price"]) > 0),
                        top3="; ".join(f"{r['name']} ({int(num(r['us_rating_count'])):,})" for r in top), metric="US rating count"))
    byg = defaultdict(list)
    for r in GP_U:
        if r["segment"] == "niche_discipline":
            byg[r["subsegment"]].append(r)
    for sub, lst in sorted(byg.items()):
        inst = sorted((num(r["max_installs"]) for r in lst), reverse=True)
        rel = [(r["released"] or "")[:4] for r in lst]
        top = sorted(lst, key=lambda r: -num(r["max_installs"]))[:3]
        out.append(dict(store="Google Play", subsegment=sub, apps=len(lst), sum_us_ratings_or_installs=int(sum(inst)),
                        apps_with_1000_plus=sum(1 for c in inst if c >= 1_000_000), apps_with_zero=sum(1 for c in inst if c < 10_000),
                        top1_share_pct=round(100 * inst[0] / sum(inst), 1) if sum(inst) else "",
                        released_2026_pct=round(100 * sum(1 for y in rel if y == "2026") / len(lst), 1),
                        not_updated_365d_pct="", paid_upfront=sum(1 for r in lst if r["free"] == "false"),
                        top3="; ".join(f"{r['title']} ({int(num(r['max_installs'])):,})" for r in top),
                        metric="max installs (apps_with_1000_plus = apps with 1M+ installs; apps_with_zero = apps under 10k installs)"))
    cols = ["store", "subsegment", "apps", "sum_us_ratings_or_installs", "apps_with_1000_plus", "apps_with_zero", "top1_share_pct",
            "released_2026_pct", "not_updated_365d_pct", "paid_upfront", "top3", "metric"]
    write("niche_subsegment_summary.csv", cols, out)
    STATS["niche_subsegments"] = out


# ---------------------------------------------------------------------------------------------------------
# 3. program mentions
# ---------------------------------------------------------------------------------------------------------
PROGRAMS = {"5/3/1": r"5/3/1|\b531\b|wendler", "nSuns": r"n-?suns", "GZCL": r"gzcl", "Starting Strength": r"starting strength",
            "StrongLifts / 5x5": r"stronglifts|strong lifts|\b5 ?x ?5\b|5×5", "PPL": r"push[ ,/-]+pull[ ,/-]+legs|\bPPL\b",
            "PHUL / PHAT": r"\bPHUL\b|\bPHAT\b", "Candito / Texas / Madcow / Smolov / Sheiko / Greyskull": r"candito|texas method|madcow|smolov|sheiko|greyskull"}


def build_program_mentions():
    full = {str(a["app_id"]): a for a in json.load(gzip.open(os.path.join(DATA, "ios", "ios_apps_master_full.json.gz"), "rt", encoding="utf-8"))["apps"]}
    general = [m for m in IOS_M.values() if m["in_universe"] == "1" and m["segment"] in ("strength_tracker", "ai_planner", "programs_coaching")
               and m["subsegment"] != "single_program" and num(m["rating_count_us"]) >= 1000]
    out, any_hit = [], set()
    per_prog = Counter()
    for m in sorted(general, key=lambda m: -num(m["rating_count_us"])):
        txt = full.get(m["app_id"], {}).get("description") or ""
        found = [k for k, rx in PROGRAMS.items() if re.search(rx, txt, re.I)]
        for k in found:
            per_prog[k] += 1
        if found:
            any_hit.add(m["app_id"])
        out.append(dict(app_id=m["app_id"], name=m["name"], segment=m["segment"], us_ratings=int(num(m["rating_count_us"])),
                        programmes_named_in_us_listing="; ".join(found), n_named=len(found)))
    write("program_mentions_in_listings.csv", ["app_id", "name", "segment", "us_ratings", "programmes_named_in_us_listing", "n_named"], out)
    STATS["program_mentions"] = dict(general_apps_1000_plus_us_ratings=len(general), apps_naming_any_programme=len(any_hit),
                                     by_programme=dict(per_prog),
                                     named_by=[(r["name"], r["us_ratings"], r["programmes_named_in_us_listing"]) for r in out if r["n_named"]])


# ---------------------------------------------------------------------------------------------------------
# 4. regional_leaders.csv
# ---------------------------------------------------------------------------------------------------------
def find_ios(name):
    hits = [m for m in IOS_M.values() if m["name"].lower().startswith(name.lower())]
    hits.sort(key=lambda m: -max((x or 0) for x in counts(m["app_id"]).values()))
    return hits[0]["app_id"] if hits else ""


def find_gp(title):
    hits = [m for m in GP_M.values() if m["title"].lower().startswith(title.lower())]
    hits.sort(key=lambda m: -num(m["max_installs"]))
    return hits[0]["app_id"] if hits else ""


HOME_CC = {"DE": "de", "GB": "gb", "AU": "au", "CA": "ca"}


def build_regional():
    out = []
    for region, label, ios_id, gp_id, country, basis, kind, note in cur.REGIONAL:
        if label in cur.REGIONAL_LOOKUP:
            n_ios, n_gp = cur.REGIONAL_LOOKUP[label]
            if not ios_id and n_ios:
                ios_id = find_ios(n_ios)
            if not gp_id and n_gp:
                gp_id = find_gp(n_gp)
        if label == "Liftoff" and not gp_id:
            gp_id = find_gp("Liftoff")
        row = dict(region=region, app=label, publisher_country=country,
                   publisher_country_basis={"play": "Google Play listing (developer address)", "seller": "inference from App Store seller name / legal form",
                                            "known": "first-wave notes"}[basis], kind=kind, what_is_different=note, as_of=AS_OF)
        row.update(ios_fields(ios_id))
        row.update(gp_fields(gp_id))
        v = counts(ios_id) if ios_id else {}
        hc = HOME_CC.get(region)
        if ios_id and hc:
            row["home_storefront"] = hc
            row["home_ratings"] = v.get(hc)
            row["home_to_us_ratio"] = round(v[hc] / v["us"], 2) if v.get("us") and v.get(hc) is not None else ("no US count" if v.get(hc) else "")
            row["home_skew_index"] = skew(v, hc)
        if ios_id:
            tot = sum(x or 0 for x in v.values())
            row["non_us_share_of_5_storefronts_pct"] = round(100 * (tot - (v.get("us") or 0)) / tot, 1) if tot else ""
        # local price where this job fetched the home storefront
        sf = {"DE": "de", "GB": "gb", "AU": "au"}.get(region)
        row["ios_iap_home_storefront_listed"] = iap_summary(ios_id, sf) if (ios_id and sf) else ""
        row["ios_iap_us_listed"] = iap_summary(ios_id, "us") if ios_id else ""
        src = [x for x in (row.get("ios_url"), row.get("gp_url")) if x]
        row["sources"] = " ; ".join(src)
        out.append(row)
    cols = ["region", "app", "kind", "publisher_country", "publisher_country_basis", "what_is_different",
            "ios_app_id", "ios_name", "ios_seller", "ios_segment", "ios_us_ratings", "ios_gb_ratings", "ios_au_ratings", "ios_ca_ratings",
            "ios_de_ratings", "home_storefront", "home_ratings", "home_to_us_ratio", "home_skew_index", "non_us_share_of_5_storefronts_pct",
            "ios_hf_chart_ranks", "ios_last_update", "ios_iap_home_storefront_listed", "ios_iap_us_listed",
            "gp_app_id", "gp_title", "gp_developer", "gp_developer_country", "gp_max_installs", "gp_ratings", "gp_score", "gp_released",
            "gp_updated", "gp_iap_range", "gp_ads", "gp_hf_chart_ranks", "sources", "as_of"]
    write("regional_leaders.csv", cols, out)

    # data-driven context for the notes: top training apps by local count and local-majority apps
    train = ("strength_tracker", "ai_planner", "programs_coaching", "massmarket_home_workout", "niche_discipline")
    oper = ("gym_chain_member", "coaching_platform_b2b")
    reg = {}
    for cc in ["gb", "au", "ca", "de"]:
        rows = []
        for r in IOS_U:
            v = counts(r["app_id"])
            if v[cc]:
                rows.append((v[cc], r, v))
        rows.sort(key=lambda t: -t[0])
        cons = [t for t in rows if t[1]["segment"] in train]
        ops = [t for t in rows if t[1]["segment"] in oper]
        local = [t for t in cons if t[0] >= (t[2]["us"] or 0) and t[0] >= 300]
        reg[cc] = dict(
            top15_consumer=[(t[1]["name"], t[0], t[2]["us"], skew(t[2], cc)) for t in cons[:15]],
            top8_operator=[(t[1]["name"], t[0], t[2]["us"]) for t in ops[:8]],
            n_consumer_apps_with_more_local_than_us_ratings_min300=len(local),
            local_majority_top12=[(t[1]["name"], t[0], t[2]["us"]) for t in local[:12]],
            largest_operator_vs_largest_consumer=(ops[0][1]["name"], ops[0][0], cons[0][1]["name"], cons[0][0]) if ops and cons else None)
    STATS["regional_ios"] = reg
    # Google Play: home-country developers among training apps on IN / BR charts
    gp_reg = {}
    tr = set(train) | set(oper)
    for cc, home in (("in", "India"), ("br", "Brazil"), ("au", "Australia"), ("de", "Germany"), ("gb", "United Kingdom"), ("ca", "Canada"), ("us", "United States")):
        for coll in ("top_free", "top_grossing"):
            rows = sorted([r for r in GP_CH if r["country"] == cc and r["collection"] == coll and r["scope"] == "health_fitness"], key=lambda r: int(r["rank"]))
            tapps = [(int(r["rank"]), GP_M.get(r["app_id"], {})) for r in rows]
            tapps = [(rk, m) for rk, m in tapps if m.get("segment") in tr]
            segc = Counter(m["segment"] for _, m in tapps)
            gp_reg[f"{cc}_{coll}"] = dict(chart_size=len(rows), training_apps=len(tapps), home_country_training_apps=sum(1 for _, m in tapps if m.get("developer_country") == home),
                                          by_segment=dict(segc),
                                          first12=[(rk, m["title"], m["developer_country"], m["segment"]) for rk, m in tapps[:12]])
    STATS["regional_gp_charts"] = gp_reg
    # German-language keywords (DE storefront)
    de_kw = {}
    for kw in ["krafttraining", "trainingsplan", "trainingstagebuch", "fitnessstudio", "muskelaufbau"]:
        rows = sorted([r for r in IOS_KW if r["country"] == "de" and r["keyword"] == kw], key=lambda r: int(r["rank"]))[:6]
        de_kw[kw] = [r["name"] for r in rows]
    STATS["de_local_keywords_top6"] = de_kw
    return out


# ---------------------------------------------------------------------------------------------------------
# 5. au_gym_strength_top.csv
# ---------------------------------------------------------------------------------------------------------
def build_au():
    core = ("strength_tracker", "ai_planner", "programs_coaching", "niche_discipline")
    tool_subs = ("timer", "rep_counter", "calculator")
    rows = []
    for r in IOS_U:
        gym_variant = r["segment"] == "massmarket_home_workout" and re.search(r"gym", r["name"], re.I)
        if not (r["segment"] in core or gym_variant):
            continue
        if r["subsegment"] in tool_subs:
            continue
        v = counts(r["app_id"])
        if not v["au"]:
            continue
        rows.append((r, v))
    us_rank = {r["app_id"]: i for i, (r, v) in enumerate(sorted(rows, key=lambda t: -(t[1]["us"] or 0)), 1)}
    rows.sort(key=lambda t: -t[1]["au"])
    out = []
    for i, (r, v) in enumerate(rows[:60], 1):
        ch = ios_chart.get(r["app_id"], {})
        pty = bool(re.search(r"\bpty\b", r["seller"], re.I))
        gp_id = ""
        out.append(dict(rank_by_au_ratings=i, app=r["name"], seller=r["seller"], segment=r["segment"], subsegment=r["subsegment"],
                        au_ratings=v["au"], us_ratings=v["us"], gb_ratings=v["gb"], ca_ratings=v["ca"], de_ratings=v["de"],
                        rank_by_us_ratings_same_set=us_rank[r["app_id"]], au_skew_index=skew(v, "au"),
                        australian_seller_pty_ltd=pty,
                        au_hf_free_rank=ch.get(("au", "top_free", "health_fitness"), ""), au_hf_grossing_rank=ch.get(("au", "top_grossing", "health_fitness"), ""),
                        us_hf_free_rank=ch.get(("us", "top_free", "health_fitness"), ""), us_hf_grossing_rank=ch.get(("us", "top_grossing", "health_fitness"), ""),
                        last_update=r["last_update"], app_id=r["app_id"], source=f"https://apps.apple.com/au/app/id{r['app_id']}", as_of=AS_OF))
    cols = ["rank_by_au_ratings", "app", "seller", "segment", "subsegment", "au_ratings", "us_ratings", "rank_by_us_ratings_same_set", "au_skew_index",
            "australian_seller_pty_ltd", "au_hf_free_rank", "au_hf_grossing_rank", "us_hf_free_rank", "us_hf_grossing_rank", "gb_ratings",
            "ca_ratings", "de_ratings", "last_update", "app_id", "source", "as_of"]
    write("au_gym_strength_top.csv", cols, out)

    # chart comparison AU vs US (iOS H&F top 100; Play top 200 free / all grossing)
    tr = ("strength_tracker", "ai_planner", "programs_coaching", "niche_discipline")
    cmp_ = {}
    for chart in ("top_free", "top_grossing"):
        sets = {}
        for cc in ("au", "us"):
            lst = sorted([r for r in IOS_CH if r["country"] == cc and r["chart"] == chart and r["scope"] == "health_fitness"], key=lambda r: int(r["rank"]))
            sets[cc] = [(int(r["rank"]), r["name"], r["app_id"]) for r in lst if IOS_M.get(r["app_id"], {}).get("segment") in tr and IOS_M[r["app_id"]]["in_universe"] == "1"]
        us_ids = {a for _, _, a in sets["us"]}
        au_ids = {a for _, _, a in sets["au"]}
        cmp_[chart] = dict(au=[(rk, n) for rk, n, _ in sets["au"]], us=[(rk, n) for rk, n, _ in sets["us"]],
                           au_only=[(rk, n) for rk, n, a in sets["au"] if a not in us_ids], us_only=[(rk, n) for rk, n, a in sets["us"] if a not in au_ids])
    gc = {}
    for cc in ("au", "us"):
        lst = sorted([r for r in IOS_CH if r["country"] == cc and r["chart"] == "top_free" and r["scope"] == "health_fitness"], key=lambda r: int(r["rank"]))
        gc[cc] = [(int(r["rank"]), r["name"]) for r in lst if IOS_M.get(r["app_id"], {}).get("segment") == "gym_chain_member"]
    cmp_["gym_chain_apps_on_free_chart"] = {k: dict(n=len(v), first10=v[:10]) for k, v in gc.items()}
    # Play AU
    for coll in ("top_free", "top_grossing"):
        lst = sorted([r for r in GP_CH if r["country"] == "au" and r["collection"] == coll and r["scope"] == "health_fitness"], key=lambda r: int(r["rank"]))
        cmp_["play_au_" + coll] = [(int(r["rank"]), r["title"], GP_M.get(r["app_id"], {}).get("developer_country", "")) for r in lst
                                   if GP_M.get(r["app_id"], {}).get("segment") in tr][:20]
    # Australian-built
    pty = [(r, counts(r["app_id"])) for r in IOS_U if re.search(r"\bpty\b", r["seller"], re.I)]
    segc = Counter(r["segment"] for r, _ in pty)
    top_pty = sorted([(r["name"], r["segment"], v["au"] or 0, v["us"] or 0) for r, v in pty if r["segment"] in tr], key=lambda t: -(t[2] + t[3]))[:20]
    big_tracker = sorted([(r["name"], v["us"] or 0, v["au"] or 0) for r, v in pty if r["segment"] == "strength_tracker"], key=lambda t: -t[1])[:5]
    gp_au = [r for r in GP_U if r["developer_country"] == "Australia"]
    cmp_["australian_built"] = dict(ios_universe_apps_with_pty_seller=len(pty), by_segment=dict(segc), top20_core=top_pty,
                                    largest_pty_strength_trackers=big_tracker,
                                    play_universe_apps_developer_country_australia=len(gp_au),
                                    play_top=[(r["title"], r["segment"], int(num(r["max_installs"]))) for r in sorted(gp_au, key=lambda r: -num(r["max_installs"]))[:8]])
    # AU vs US order among trackers / planners
    def order(cc, segs, n=12):
        lst = [(r["name"], counts(r["app_id"])[cc] or 0) for r in IOS_U if r["segment"] in segs]
        return sorted(lst, key=lambda t: -t[1])[:n]
    cmp_["trackers_planners_by_ratings"] = dict(au=order("au", ("strength_tracker", "ai_planner")), us=order("us", ("strength_tracker", "ai_planner")))
    STATS["australia"] = cmp_


# ---------------------------------------------------------------------------------------------------------
# 6. open_source_apps.csv
# ---------------------------------------------------------------------------------------------------------
def build_open_source():
    out = []
    for (label, repo, lic, stars, forks, commits, last_commit, release, stack, ios_id, gp_id, fdroid, money, note) in cur.OPEN_SOURCE:
        row = dict(app=label, repository=repo, licence=lic, stars=stars, forks=forks, commits=commits, last_commit_or_status=last_commit,
                   latest_release=release, stack=stack, fdroid=fdroid, monetisation=money, notes=note,
                   repository_read_on=AS_OF, repository_figures_label="project-page figures as displayed on 11 Dec 2026 (rounded by the host)")
        row.update(ios_fields(ios_id))
        row.update(gp_fields(gp_id))
        row["ios_iap_us_listed"] = iap_summary(ios_id, "us") if ios_id else ""
        src = [repo] + [x for x in (row.get("ios_url"), row.get("gp_url")) if x]
        row["sources"] = " ; ".join(src)
        out.append(row)
    out.append(dict(app="(census) open-source gym apps on F-Droid", repository="https://f-droid.org/en/categories/sports-health/", notes=cur.FDROID_CENSUS,
                    repository_read_on=AS_OF, sources="https://f-droid.org/en/categories/sports-health/"))
    cols = ["app", "repository", "licence", "stars", "forks", "commits", "last_commit_or_status", "latest_release", "stack", "fdroid", "monetisation",
            "ios_app_id", "ios_us_ratings", "ios_us_avg", "ios_gb_ratings", "ios_au_ratings", "ios_ca_ratings", "ios_de_ratings", "ios_released",
            "ios_last_update", "ios_iap_us_listed", "gp_app_id", "gp_title", "gp_developer_country", "gp_max_installs", "gp_ratings", "gp_score",
            "gp_released", "gp_updated", "gp_iap_range", "gp_ads", "notes", "repository_read_on", "repository_figures_label", "sources"]
    write("open_source_apps.csv", cols, out)


# ---------------------------------------------------------------------------------------------------------
# 7. wearable_platform_footprint.csv
# ---------------------------------------------------------------------------------------------------------
def build_wearable():
    out = []
    for label, owner, typ, ios_id, gp_id, strength, basis in cur.WEARABLE:
        row = dict(app=label, owner=owner, type=typ, strength_logging=strength, strength_logging_basis=basis, as_of=AS_OF)
        row.update(ios_fields(ios_id))
        row.update(gp_fields(gp_id))
        ch = ios_chart.get(ios_id, {})
        for cc in CC:
            row[f"ios_{cc}_hf_free"] = ch.get((cc, "top_free", "health_fitness"), "")
            row[f"ios_{cc}_hf_grossing"] = ch.get((cc, "top_grossing", "health_fitness"), "")
        g = gp_chart.get(gp_id, {})
        for cc in ["us", "gb", "au", "ca", "de", "in", "br"]:
            row[f"gp_{cc}_hf_free"] = g.get((cc, "top_free", "health_fitness"), "")
            row[f"gp_{cc}_hf_grossing"] = g.get((cc, "top_grossing", "health_fitness"), "")
        row["ios_iap_us_listed"] = iap_summary(ios_id, "us") if ios_id else ""
        if label.startswith("Bevel"):
            row["gp_title"] = "no listing by the iOS publisher found; a same-named app by another publisher exists (com.performance.recovery.coach)"
        if label.startswith("Athlytic"):
            row["gp_title"] = (row.get("gp_title") or "") + " (publisher shown as 'Athlytic'; link to the iOS publisher not verified)"
        if label.startswith("Apple Fitness"):
            row["gp_title"] = "not on Google Play"
        src = [x for x in (row.get("ios_url"), row.get("gp_url")) if x]
        row["sources"] = " ; ".join(src)
        out.append(row)
    cols = (["app", "owner", "type", "ios_app_id", "ios_us_ratings", "ios_us_avg", "ios_gb_ratings", "ios_au_ratings", "ios_ca_ratings", "ios_de_ratings",
             "ios_last_update"]
            + [f"ios_{cc}_hf_{k}" for cc in CC for k in ("free", "grossing")] + ["ios_overall_chart_ranks", "ios_iap_us_listed",
             "gp_app_id", "gp_title", "gp_max_installs", "gp_ratings", "gp_score", "gp_released", "gp_updated", "gp_iap_range"]
            + [f"gp_{cc}_hf_{k}" for cc in ["us", "gb", "au", "ca", "de", "in", "br"] for k in ("free", "grossing")]
            + ["gp_overall_us_ranks", "strength_logging", "strength_logging_basis", "sources", "as_of"])
    write("wearable_platform_footprint.csv", cols, out)
    # segment totals
    we_ios = [r for r in IOS_U if r["segment"] == "wearable_platform_equipment"]
    we_gp = [r for r in GP_U if r["segment"] == "wearable_platform_equipment"]
    free100 = Counter()
    gross100 = Counter()
    for r in IOS_CH:
        if r["scope"] == "health_fitness" and IOS_M.get(r["app_id"], {}).get("segment") == "wearable_platform_equipment" and IOS_M[r["app_id"]]["in_universe"] == "1":
            if r["chart"] == "top_free":
                free100[r["country"]] += 1
            if r["chart"] == "top_grossing":
                gross100[r["country"]] += 1
    STATS["wearable_segment"] = dict(
        ios_universe_apps=len(we_ios), ios_sum_us_ratings=int(sum(num(r["us_rating_count"]) for r in we_ios)),
        ios_top10=[(r["name"], int(num(r["us_rating_count"]))) for r in sorted(we_ios, key=lambda r: -num(r["us_rating_count"]))[:10]],
        ios_apps_on_hf_top100_free=dict(free100), ios_apps_on_hf_top100_grossing=dict(gross100),
        gp_universe_apps=len(we_gp), gp_sum_installs=int(sum(num(r["max_installs"]) for r in we_gp)),
        gp_top10=[(r["title"], int(num(r["max_installs"]))) for r in sorted(we_gp, key=lambda r: -num(r["max_installs"]))[:10]],
        named_rows=[(r["app"], r.get("ios_us_ratings"), r.get("gp_max_installs")) for r in out])


# ---------------------------------------------------------------------------------------------------------
# 8. keyword_supply_weakness.csv
# ---------------------------------------------------------------------------------------------------------
def build_keywords():
    out = []
    kws = sorted({r["keyword"] for r in IOS_KW if r["country"] == "us"})
    groups = {r["keyword"]: r["keyword_group"] for r in IOS_KW if r["country"] == "us"}
    cut25 = (TODAY - dt.date(2025, 1, 1)).days
    for kw in kws:
        for cc in ("us", "au"):
            rows = sorted([r for r in IOS_KW if r["country"] == cc and r["keyword"] == kw], key=lambda r: int(r["rank"]))[:10]
            if not rows:
                continue
            cnt = [num(r["rating_count"]) for r in rows]
            ms = [IOS_M.get(r["app_id"], {}) for r in rows]
            upd = [days_since(m.get("current_version_date", "")) for m in ms]
            rel = [days_since(m.get("release_date", "")) for m in ms]
            rated = [num(r["avg_rating"]) for r in rows if num(r["rating_count"]) >= 20]
            out.append(dict(store="App Store", country=cc, keyword=kw, keyword_group=groups.get(kw, ""), results_in_top10=len(rows),
                            median_scale_top10=int(st.median(cnt)), min_scale_top10=int(min(cnt)), scale_metric=f"{cc.upper()} rating count",
                            n_tiny=sum(1 for c in cnt if c < 100), tiny_definition="under 100 ratings",
                            n_low_rated=sum(1 for r in rows if num(r["rating_count"]) >= 20 and num(r["avg_rating"]) < 4.3),
                            n_not_updated_365d=sum(1 for u in upd if u is not None and u > 365),
                            n_released_2025_or_later=sum(1 for x in rel if x is not None and x < cut25),
                            mean_rating_top10=round(st.mean(rated), 2) if rated else "",
                            rank1_app=rows[0]["name"], rank1_scale=int(cnt[0]),
                            top10_apps="; ".join(f"{r['name']} ({int(num(r['rating_count'])):,})" for r in rows)))
        rows = sorted([r for r in GP_KW if r["country"] == "us" and r["keyword"] == kw], key=lambda r: int(r["rank"]))
        nres = len(rows)
        rows = rows[:10]
        if rows:
            ms = [GP_M.get(r["app_id"], {}) for r in rows]
            inst = [num(m.get("max_installs")) for m in ms]
            upd = [num(m.get("days_since_update")) if m.get("days_since_update") not in ("", None) else None for m in ms]
            rel = [days_since(m.get("released_date", "")) for m in ms]
            rated = [num(m.get("score")) for m in ms if num(m.get("ratings")) >= 20]
            out.append(dict(store="Google Play", country="us", keyword=kw, keyword_group=groups.get(kw, ""), results_in_top10=len(rows),
                            results_returned=nres, median_scale_top10=int(st.median(inst)), min_scale_top10=int(min(inst)), scale_metric="max installs",
                            n_tiny=sum(1 for c in inst if c < 10000), tiny_definition="under 10,000 installs",
                            n_low_rated=sum(1 for m in ms if num(m.get("ratings")) >= 20 and num(m.get("score")) < 4.3),
                            n_not_updated_365d=sum(1 for u in upd if u is not None and u > 365),
                            n_released_2025_or_later=sum(1 for x in rel if x is not None and x < cut25),
                            mean_rating_top10=round(st.mean(rated), 2) if rated else "",
                            rank1_app=rows[0]["title"], rank1_scale=int(inst[0]),
                            top10_apps="; ".join(f"{r['title']} ({int(num(GP_M.get(r['app_id'], {}).get('max_installs'))):,})" for r in rows)))
    # weakness rank per store-country (1 = weakest supply)
    for key in {(r["store"], r["country"]) for r in out}:
        grp = [r for r in out if (r["store"], r["country"]) == key]
        for i, r in enumerate(sorted(grp, key=lambda r: (r["median_scale_top10"], -r["n_tiny"])), 1):
            r["weakness_rank_in_store_country"] = i
    cols = ["store", "country", "keyword", "keyword_group", "weakness_rank_in_store_country", "results_in_top10", "results_returned", "median_scale_top10",
            "min_scale_top10", "scale_metric", "n_tiny", "tiny_definition", "n_low_rated", "n_not_updated_365d", "n_released_2025_or_later",
            "mean_rating_top10", "rank1_app", "rank1_scale", "top10_apps"]
    out.sort(key=lambda r: (r["store"], r["country"], r["weakness_rank_in_store_country"]))
    write("keyword_supply_weakness.csv", cols, out)
    STATS["keyword_weakness"] = {
        f"{s}_{c}": [(r["keyword"], r["median_scale_top10"], r["n_tiny"], r["n_low_rated"], r["n_not_updated_365d"], r["n_released_2025_or_later"], r["rank1_app"], r["rank1_scale"])
                     for r in out if r["store"] == s and r["country"] == c][:18]
        for s, c in (("App Store", "us"), ("App Store", "au"), ("Google Play", "us"))}
    both = {}
    ios_us = {r["keyword"]: r for r in out if r["store"] == "App Store" and r["country"] == "us"}
    gp_us = {r["keyword"]: r for r in out if r["store"] == "Google Play"}
    for kw in kws:
        if kw in ios_us and kw in gp_us and ios_us[kw]["weakness_rank_in_store_country"] <= 16 and gp_us[kw]["weakness_rank_in_store_country"] <= 16:
            both[kw] = (ios_us[kw]["median_scale_top10"], gp_us[kw]["median_scale_top10"])
    STATS["keywords_weak_on_both_stores_top16"] = both


if __name__ == "__main__":
    os.makedirs(ADJ, exist_ok=True)
    build_niche()
    build_subsegment_summary()
    build_program_mentions()
    build_regional()
    build_au()
    build_open_source()
    build_wearable()
    build_keywords()
    json.dump(STATS, open(os.path.join(ADJ, "adjacent_stats.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("adjacent_stats.json written")
