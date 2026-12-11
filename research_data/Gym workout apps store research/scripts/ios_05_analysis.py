#!/usr/bin/env python3
"""Analysis tables for the iOS App Store notes (reads the derived CSVs only).

Prints markdown-ish tables to stdout and writes two small helper datasets:
  ../ios/ios_chart_segment_shares.csv   category mix of every H&F chart (top 25/50/100)
  ../ios/ios_keyword_top10.csv          top-10 apps per (storefront, keyword), long format with segment

Usage: python3 ios_05_analysis.py [section ...]   (default: all sections)
"""
import sys

import numpy as np
import pandas as pd

from ios_classify import CORE_SEGMENTS, SEGMENTS, STRENGTH_CORE
from ios_common import (BRAND_KEYWORDS, CORE15, CORE_GYM, COUNTRIES, GENERIC_KEYWORDS,
                        KEYWORD_LIST, OUT_DIR, os)

SNAPSHOT = pd.Timestamp("2026-12-11")
pd.set_option("display.width", 250, "display.max_columns", 40, "display.max_rows", 500, "display.max_colwidth", 60)

M = pd.read_csv(os.path.join(OUT_DIR, "ios_apps_master.csv"), dtype={"app_id": "int64"}, keep_default_na=False, na_values=[""])
C = pd.read_csv(os.path.join(OUT_DIR, "ios_charts.csv"), keep_default_na=False, na_values=[""])
K = pd.read_csv(os.path.join(OUT_DIR, "ios_keyword_rankings.csv"), keep_default_na=False, na_values=[""])
M["segment"] = M["segment"].fillna("")
M["category"] = M["category"].fillna("")
meta = M.set_index("app_id")
U = M[M.in_universe == 1].copy()
CORE = U[U.segment.isin(CORE_SEGMENTS)].copy()

# chart grouping used for the "share of chart" question
GROUP = {
    "strength_tracker": "gym_strength", "ai_planner": "gym_strength", "programs_coaching": "gym_strength",
    "niche_discipline": "gym_strength", "massmarket_home_workout": "home_workout_massmarket",
    "gym_chain_member": "gym_chain", "wearable_platform_equipment": "wearable_equipment",
    "coaching_platform_b2b": "coaching_b2b", "nutrition_adjacent": "nutrition_diet",
    "other_fitness": "other_fitness", "mind_sleep_habit": "meditation_sleep_habit",
    "womens_health": "womens_health", "health_medical": "medical_insurance", "health_other": "other_health",
    "non_fitness": "non_fitness",
}
GROUP_ORDER = ["gym_strength", "home_workout_massmarket", "gym_chain", "wearable_equipment", "coaching_b2b",
               "nutrition_diet", "other_fitness", "meditation_sleep_habit", "womens_health", "medical_insurance",
               "other_health", "non_fitness"]


def short(s, n=34):
    s = str(s)
    return s if len(s) <= n else s[: n - 1] + "…"


def md(df, index=False):
    """Print a data frame as a pipe table (no extra dependencies)."""
    df = df.copy()
    if index:
        df = df.reset_index()
    cols = [str(c) for c in df.columns]
    print("| " + " | ".join(cols) + " |")
    print("|" + "|".join("---" for _ in cols) + "|")
    for row in df.itertuples(index=False):
        cells = []
        for v in row:
            if v is None or (isinstance(v, float) and np.isnan(v)):
                cells.append("")
            elif isinstance(v, float) and float(v).is_integer():
                cells.append(str(int(v)))
            else:
                cells.append(str(v).replace("|", "/"))
        print("| " + " | ".join(cells) + " |")
    print()


def h(t):
    print("\n" + "=" * 100 + "\n" + t + "\n" + "=" * 100)


def sec_collection():
    h("COLLECTION")
    L = pd.read_csv(os.path.join(OUT_DIR, "ios_collection_log.csv"))
    print(L.groupby(["resource", "country"]).agg(n=("key", "size"), first=("fetched_at_utc", "min"), last=("fetched_at_utc", "max"),
                                                 records=("n_records", "sum")).to_string())
    print("\nfeeds with < 100 entries:\n", L[(L.resource == "chart_feed") & (L.n_records < 100)][["country", "key", "n_records"]].to_string(index=False))
    print("\nmaster apps:", len(M), "| universe:", len(U), "| core gym/workout:", len(CORE))
    print("available_us:", int(M.available_us.sum()), "| metadata_source:", M.metadata_source.value_counts().to_dict())
    print("search results per call: min/median/max", K.groupby(["country", "keyword"]).size().describe()[["min", "50%", "max"]].to_dict())


def chart_table():
    c = C[C.scope == "health_fitness"].merge(M[["app_id", "category", "segment", "subsegment"]], on="app_id", how="left")
    c["group"] = c.category.map(GROUP).fillna("non_fitness")
    return c


def sec_charts():
    h("CHARTS - category mix of H&F charts (count of apps; feeds return max 100)")
    c = chart_table()
    rows = []
    for cc in COUNTRIES:
        for chart in ["top_free", "top_paid", "top_grossing"]:
            x = c[(c.country == cc) & (c.chart == chart)]
            for topn in (25, 50, 100):
                y = x[x["rank"] <= topn]
                vc = y.group.value_counts()
                for g in GROUP_ORDER:
                    rows.append({"country": cc, "chart": chart, "top_n": topn, "group": g, "n_apps": int(vc.get(g, 0)),
                                 "n_in_feed": len(y), "share_pct": round(100 * vc.get(g, 0) / max(len(y), 1), 1)})
    S = pd.DataFrame(rows)
    S.to_csv(os.path.join(OUT_DIR, "ios_chart_segment_shares.csv"), index=False)
    for topn in (50, 100):
        print(f"\n-- top {topn}: apps per group --")
        p = S[S.top_n == topn].pivot_table(index=["country", "chart"], columns="group", values="n_apps", sort=False)[GROUP_ORDER]
        p = p.reindex([(cc, ch) for cc in COUNTRIES for ch in ["top_free", "top_paid", "top_grossing"]])
        print(p.astype(int).to_string())
    h("CHARTS - segment detail of the universe apps in US charts")
    for chart in ["top_free", "top_paid", "top_grossing"]:
        x = c[(c.country == "us") & (c.chart == chart) & (c.segment != "")]
        print(chart, x.segment.value_counts().to_dict())
    h("CHARTS - gym/strength + home-workout apps on H&F charts, per country")
    for cc in COUNTRIES:
        for chart in ["top_free", "top_paid", "top_grossing"]:
            x = c[(c.country == cc) & (c.chart == chart) & (c.group.isin(["gym_strength", "home_workout_massmarket"]))].sort_values("rank")
            print(f"{cc} {chart} ({len(x)}): " + "; ".join(f"#{r['rank']} {short(r['name'], 30)} [{r.segment[:4]}]" for _, r in x.iterrows()))
        print()
    h("CHARTS - US top 50 per chart")
    for chart in ["top_free", "top_paid", "top_grossing"]:
        x = c[(c.country == "us") & (c.chart == chart) & (c["rank"] <= 50)].sort_values("rank")
        print(f"\n{chart}: " + "; ".join(f"{r['rank']}. {short(r['name'], 28)} ({r.group})" for _, r in x.iterrows()))
    h("CHARTS - Health & Fitness apps inside the OVERALL top 100")
    o = C[(C.scope == "overall") & (C.genre_id == 6013)].merge(M[["app_id", "category"]], on="app_id", how="left")
    for cc in COUNTRIES:
        for chart in ["top_free", "top_paid", "top_grossing"]:
            x = o[(o.country == cc) & (o.chart == chart)].sort_values("rank")
            print(f"{cc} {chart} ({len(x)}): " + "; ".join(f"#{r['rank']} {short(r['name'], 30)} [{r.category}]" for _, r in x.iterrows()))
    h("CHARTS - cross-country overlap of H&F top-100 (free / grossing), Jaccard vs US and count of shared apps")
    for chart in ["top_free", "top_paid", "top_grossing"]:
        us = set(c[(c.country == "us") & (c.chart == chart)].app_id)
        print(chart, {cc: f"{len(us & set(c[(c.country == cc) & (c.chart == chart)].app_id))} shared" for cc in COUNTRIES[1:]})


def sec_keywords():
    h("KEYWORDS - US top 10 per keyword")
    k = K.merge(M[["app_id", "segment", "category", "tier"]], on="app_id", how="left")
    k["segment"] = k.segment.fillna("")
    out = k[k["rank"] <= 10][["country", "keyword", "rank", "app_id", "name", "developer", "rating_count", "segment", "category"]]
    out.to_csv(os.path.join(OUT_DIR, "ios_keyword_top10.csv"), index=False)
    us = k[k.country == "us"]
    for kw in KEYWORD_LIST:
        x = us[(us.keyword == kw) & (us["rank"] <= 10)].sort_values("rank")
        print(f"{kw}: " + "; ".join(f"{r['rank']}. {short(r['name'], 30)} [{(r.segment or r.category)[:6]}|{int(r.rating_count) if pd.notna(r.rating_count) else 0}]" for _, r in x.iterrows()))
    h("KEYWORDS - broadest visibility (US, 59 generic keywords): apps by # keywords in top 10")
    cols = ["name", "developer", "segment", "rating_count_us", "kw_top10_us_generic", "kw_top10_us", "kw_top50_us", "kw_ranked_us", "kw_top10_us_core_gym", "kw_top10_gb", "kw_top10_au", "release_date"]
    md(M.sort_values(["kw_top10_us_generic", "kw_top50_us"], ascending=False).head(40)[cols].assign(name=lambda d: d.name.map(lambda s: short(s, 36)), developer=lambda d: d.developer.map(lambda s: short(s, 22))))
    h("KEYWORDS - #1 positions (US generic keywords)")
    x = us[(us["rank"] == 1) & (~us.keyword.isin(BRAND_KEYWORDS))]
    print(x.groupby("name").keyword.apply(lambda s: ", ".join(s)).sort_values(key=lambda s: -s.str.count(",")).head(25).to_string())
    h("KEYWORDS - segment mix of top-10 slots (US generic keywords), by keyword group")
    x = us[(us["rank"] <= 10) & (~us.keyword.isin(BRAND_KEYWORDS))].copy()
    x["seg"] = np.where(x.segment == "", "not_in_universe", x.segment)
    print(pd.crosstab(x.keyword_group, x.seg, margins=True).to_string())
    h("KEYWORDS - brand terms (US top 10)")
    for kw in BRAND_KEYWORDS:
        x = us[(us.keyword == kw) & (us["rank"] <= 10)].sort_values("rank")
        print(f"{kw}: " + "; ".join(f"{r['rank']}. {short(r['name'], 32)} [{(r.segment or r.category)[:6]}]" for _, r in x.iterrows()))
    h("KEYWORDS - who ranks top-10 on other brands' terms")
    x = us[(us.keyword.isin(BRAND_KEYWORDS)) & (us["rank"] <= 10) & (us.segment != "")]
    print(x.groupby("name").apply(lambda d: ", ".join(f"{a}#{b}" for a, b in zip(d.keyword, d["rank"])), include_groups=False).sort_values(key=lambda s: -s.str.count("#")).head(30).to_string())
    h("KEYWORDS - US vs GB / AU overlap of top 10 (mean # shared apps over common keywords)")
    for cc in ("gb", "au", "ca", "de"):
        oc = k[k.country == cc]
        res = []
        for kw in oc.keyword.unique():
            a = set(us[(us.keyword == kw) & (us["rank"] <= 10)].app_id)
            b = set(oc[(oc.keyword == kw) & (oc["rank"] <= 10)].app_id)
            a1 = us[(us.keyword == kw) & (us["rank"] == 1)].app_id.tolist()
            b1 = oc[(oc.keyword == kw) & (oc["rank"] == 1)].app_id.tolist()
            res.append((kw, len(a & b), a1 == b1))
        r = pd.DataFrame(res, columns=["kw", "shared", "same1"])
        print(cc, "keywords", len(r), "| mean shared top-10 apps", round(r.shared.mean(), 2), "| same #1:", int(r.same1.sum()), "| lowest overlap:", r.sort_values("shared").head(6)[["kw", "shared"]].values.tolist())


def dist(s):
    s = pd.to_numeric(s, errors="coerce").dropna()
    if len(s) == 0:
        return {}
    return {"n": len(s), "median": float(s.median()), "p75": float(s.quantile(.75)), "p90": float(s.quantile(.9)), "p99": float(s.quantile(.99)), "max": float(s.max()), "sum": float(s.sum())}


def sec_universe():
    h("UNIVERSE - size by segment and tier")
    print(pd.crosstab(U.segment, U.tier, margins=True).reindex(SEGMENTS + ["All"]).to_string())
    us = U[U.available_us == 1].copy()
    us["rc"] = pd.to_numeric(us.rating_count_us, errors="coerce").fillna(0)
    us["ar"] = pd.to_numeric(us.avg_rating_us, errors="coerce")
    us["rel"] = pd.to_datetime(us.release_date, errors="coerce")
    us["upd"] = pd.to_datetime(us.current_version_date, errors="coerce")
    us["age_upd"] = (SNAPSHOT - us.upd).dt.days
    us["price_num"] = pd.to_numeric(us.price, errors="coerce").fillna(0)
    us["size"] = pd.to_numeric(us.size_mb, errors="coerce")
    h("UNIVERSE (US storefront) - rating-count distribution by segment")
    rows = []
    for seg in SEGMENTS + ["CORE(5 workout segs)", "STRENGTH_CORE(4)"]:
        x = us[us.segment == seg] if seg in SEGMENTS else (us[us.segment.isin(CORE_SEGMENTS)] if seg.startswith("CORE") else us[us.segment.isin(STRENGTH_CORE)])
        rc = x.rc
        rated = x[x.rc >= 50]
        rows.append({"segment": seg, "apps": len(x), "0 ratings": int((rc == 0).sum()), "1-99": int(((rc >= 1) & (rc < 100)).sum()),
                     "100-999": int(((rc >= 100) & (rc < 1000)).sum()), "1k-9.9k": int(((rc >= 1000) & (rc < 10000)).sum()),
                     "10k-99k": int(((rc >= 10000) & (rc < 100000)).sum()), "100k+": int((rc >= 100000).sum()),
                     "median": int(rc.median()) if len(rc) else 0, "total_ratings": int(rc.sum()),
                     "top10_share_%": round(100 * rc.nlargest(10).sum() / max(rc.sum(), 1), 1),
                     "median_avg_rating(>=50 ratings)": round(rated.ar.median(), 2) if len(rated) else None,
                     "share>=4.5(>=50)": round(100 * (rated.ar >= 4.5).mean(), 1) if len(rated) else None,
                     "share<4.0(>=50)": round(100 * (rated.ar < 4.0).mean(), 1) if len(rated) else None})
    md(pd.DataFrame(rows))
    h("UNIVERSE (US) - price model, recency, release cohorts, size by segment")
    rows = []
    for seg in SEGMENTS + ["CORE(5 workout segs)", "STRENGTH_CORE(4)"]:
        x = us[us.segment == seg] if seg in SEGMENTS else (us[us.segment.isin(CORE_SEGMENTS)] if seg.startswith("CORE") else us[us.segment.isin(STRENGTH_CORE)])
        n = max(len(x), 1)
        yr = x.rel.dt.year
        rows.append({"segment": seg, "apps": len(x), "paid_upfront_%": round(100 * (x.price_num > 0).mean(), 1),
                     "median_price_paid": round(x[x.price_num > 0].price_num.median(), 2) if (x.price_num > 0).any() else None,
                     "upd<=30d_%": round(100 * (x.age_upd <= 30).sum() / n, 1), "upd<=90d_%": round(100 * (x.age_upd <= 90).sum() / n, 1),
                     "upd<=365d_%": round(100 * (x.age_upd <= 365).sum() / n, 1), "upd>2y_%": round(100 * (x.age_upd > 730).sum() / n, 1),
                     "rel<=2019_%": round(100 * (yr <= 2019).sum() / n, 1), "rel2020-22_%": round(100 * ((yr >= 2020) & (yr <= 2022)).sum() / n, 1),
                     "rel2023_%": round(100 * (yr == 2023).sum() / n, 1), "rel2024_%": round(100 * (yr == 2024).sum() / n, 1),
                     "rel2025_%": round(100 * (yr == 2025).sum() / n, 1), "rel2026_%": round(100 * (yr == 2026).sum() / n, 1),
                     "median_size_mb": round(x["size"].median(), 1), "p90_size_mb": round(x["size"].quantile(.9), 1),
                     "ipad_shots_%": round(100 * pd.to_numeric(x.has_ipad_screenshots, errors="coerce").mean(), 1),
                     "median_langs": pd.to_numeric(x.language_count, errors="coerce").median()})
    md(pd.DataFrame(rows))
    core = us[us.segment.isin(CORE_SEGMENTS)]
    h("CORE - release-year cohorts (apps, and those with >=1k / >=10k US ratings)")
    core = core.assign(year=core.rel.dt.year)
    g = core.groupby("year").agg(apps=("app_id", "size"), ge1k=("rc", lambda s: int((s >= 1000).sum())), ge10k=("rc", lambda s: int((s >= 10000).sum())),
                                 total_ratings=("rc", "sum"), median_rc=("rc", "median"))
    print(g.to_string())
    h("CORE - recency by rating-count band")
    core = core.assign(band=pd.cut(core.rc, [-1, 0, 99, 999, 9999, 99999, 1e9], labels=["0", "1-99", "100-999", "1k-9.9k", "10k-99k", "100k+"]))
    print(core.groupby("band", observed=True).agg(apps=("app_id", "size"), upd30=("age_upd", lambda s: round(100 * (s <= 30).mean(), 1)),
                                                  upd90=("age_upd", lambda s: round(100 * (s <= 90).mean(), 1)),
                                                  upd365=("age_upd", lambda s: round(100 * (s <= 365).mean(), 1)),
                                                  paid_pct=("price_num", lambda s: round(100 * (s > 0).mean(), 1)),
                                                  med_size=("size", "median"), med_rating=("ar", "median")).to_string())
    h("CORE - developer concentration")
    d = core.groupby("developer").agg(apps=("app_id", "size"), total_rc=("rc", "sum"), top=("name", "first")).sort_values("apps", ascending=False)
    print("developers:", len(d), "| with 1 app:", int((d.apps == 1).sum()), "| 2-4:", int(((d.apps >= 2) & (d.apps <= 4)).sum()), "| 5+:", int((d.apps >= 5).sum()),
          "| apps from 5+ devs:", int(d[d.apps >= 5].apps.sum()), "| apps from 2+ devs:", int(d[d.apps >= 2].apps.sum()))
    print(d.head(40).to_string())
    print("\nby total US ratings (core):")
    print(d.sort_values("total_rc", ascending=False).head(25).to_string())
    h("TOP 60 core gym/workout apps by US rating count")
    cols = ["name", "developer", "segment", "tier", "rating_count_us", "avg_rating_us", "price", "release_date", "current_version_date",
            "us_hf_free_rank", "us_hf_grossing_rank", "kw_top10_us", "kw_top50_us", "rating_count_gb", "rating_count_au", "size_mb"]
    md(core.sort_values("rc", ascending=False).head(60)[cols].assign(name=lambda d: d.name.map(lambda s: short(s, 34)), developer=lambda d: d.developer.map(lambda s: short(s, 24))))
    h("TOP 30 strength_tracker + ai_planner by US rating count")
    md(core[core.segment.isin(["strength_tracker", "ai_planner"])].sort_values("rc", ascending=False).head(30)[cols].assign(name=lambda d: d.name.map(lambda s: short(s, 34)), developer=lambda d: d.developer.map(lambda s: short(s, 24))))
    h("Paid-upfront core apps with most ratings")
    md(core[core.price_num > 0].sort_values("rc", ascending=False).head(20)[["name", "developer", "segment", "price", "rating_count_us", "avg_rating_us", "us_hf_paid_rank", "release_date"]])


def sec_newcomers():
    h("NEWCOMERS - universe apps first released >= 2025-01-01 with a top-50 rank on a core gym keyword (any storefront searched) or any H&F chart position")
    k = K[K.keyword.isin(CORE_GYM)]
    best = k[k["rank"] <= 50].sort_values("rank").groupby("app_id").agg(best_core_rank=("rank", "min"), n_core_top50=("keyword", "nunique"),
                                                                       best_kw=("keyword", "first"), best_cc=("country", "first"))
    best10 = k[k["rank"] <= 10].groupby("app_id").keyword.nunique().rename("n_core_top10")
    x = U.merge(best, left_on="app_id", right_index=True, how="left").merge(best10, left_on="app_id", right_index=True, how="left")
    x["rel"] = pd.to_datetime(x.release_date, errors="coerce")
    x = x[(x.rel >= "2025-01-01") & (x.best_core_rank.notna() | (x.n_hf_chart_appearances > 0))] if "n_hf_chart_appearances" in x else x
    x["rc"] = pd.to_numeric(x.rating_count_us, errors="coerce").fillna(0)
    print("count:", len(x), "| by segment:", x.segment.value_counts().to_dict(), "| by release year:", x.rel.dt.year.value_counts().to_dict())
    cols = ["name", "developer", "segment", "release_date", "rating_count_us", "avg_rating_us", "best_core_rank", "best_kw", "best_cc", "n_core_top50", "n_core_top10", "hf_chart_ranks", "current_version_date"]
    md(x.sort_values(["rc"], ascending=False).head(70)[cols].assign(name=lambda d: d.name.map(lambda s: short(s, 36)), developer=lambda d: d.developer.map(lambda s: short(s, 22)), hf_chart_ranks=lambda d: d.hf_chart_ranks.fillna("").map(lambda s: short(s, 40))))
    print("-- newcomers with a top-10 core-keyword rank, sorted by # core keywords in top 10 --")
    md(x[x.n_core_top10 > 0].sort_values(["n_core_top10", "rc"], ascending=False).head(40)[cols].assign(name=lambda d: d.name.map(lambda s: short(s, 36)), developer=lambda d: d.developer.map(lambda s: short(s, 22)), hf_chart_ranks=lambda d: d.hf_chart_ranks.fillna("").map(lambda s: short(s, 40))))


def sec_countries():
    h("COUNTRIES - rating counts of leading core apps per storefront")
    core = CORE.copy()
    for cc in COUNTRIES:
        core[f"rc_{cc}"] = pd.to_numeric(core[f"rating_count_{cc}"], errors="coerce")
    top = core.sort_values("rc_us", ascending=False).head(30)
    md(top[["name", "segment", "rc_us", "rc_gb", "rc_au", "rc_ca", "rc_de"]].assign(name=lambda d: d.name.map(lambda s: short(s, 34)),
       gb_per_us=lambda d: (d.rc_gb / d.rc_us).round(3), au_per_us=lambda d: (d.rc_au / d.rc_us).round(3),
       ca_per_us=lambda d: (d.rc_ca / d.rc_us).round(3), de_per_us=lambda d: (d.rc_de / d.rc_us).round(3)))
    for cc in COUNTRIES[1:]:
        print(f"-- top 15 core apps by {cc} rating count --")
        md(core.sort_values(f"rc_{cc}", ascending=False).head(15)[["name", "segment", f"rc_{cc}", "rc_us"]].assign(name=lambda d: d.name.map(lambda s: short(s, 36))))
    h("COUNTRIES - universe apps on a non-US H&F chart that are absent from the US charts")
    c = C[C.scope == "health_fitness"].merge(M[["app_id", "segment", "available_us"]], on="app_id")
    us_ids = set(c[c.country == "us"].app_id)
    for cc in COUNTRIES[1:]:
        x = c[(c.country == cc) & (~c.app_id.isin(us_ids)) & (c.segment.isin(CORE_SEGMENTS + ["gym_chain_member"]))].sort_values("rank")
        print(f"{cc} ({x.app_id.nunique()}): " + "; ".join(f"{r.chart[4:]}#{r['rank']} {short(r['name'], 28)} [{r.segment[:5]}{'' if r.available_us else ',noUS'}]" for _, r in x.drop_duplicates('app_id').head(45).iterrows()))
    h("COUNTRIES - keyword top-10: apps in GB/AU top 10 (core15) that are not in the US top 10 for the same keyword")
    for cc in ("gb", "au", "ca", "de"):
        k = K[(K.country == cc) & (K["rank"] <= 10) & (K.keyword.isin(CORE15))]
        us = K[(K.country == "us") & (K["rank"] <= 10) & (K.keyword.isin(CORE15))]
        pairs = set(zip(us.keyword, us.app_id))
        x = k[[(a, b) not in pairs for a, b in zip(k.keyword, k.app_id)]]
        print(cc, x.groupby("name").keyword.nunique().sort_values(ascending=False).head(20).to_dict())


SECTIONS = {"collection": sec_collection, "charts": sec_charts, "keywords": sec_keywords,
            "universe": sec_universe, "newcomers": sec_newcomers, "countries": sec_countries}

if __name__ == "__main__":
    which = sys.argv[1:] or list(SECTIONS)
    for w in which:
        SECTIONS[w]()
