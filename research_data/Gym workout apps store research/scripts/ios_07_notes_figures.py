#!/usr/bin/env python3
"""Recompute the figures quoted in research_notes/.../01_ios_app_store_landscape.md.

Reads only the derived CSVs in ../ios (no network).  Sections: collection summary,
chart category mix (top 50 / top 100), keyword concentration and brand terms,
universe statistics by segment (rating-count distribution, ratings, price, recency,
release cohorts, size, developer concentration), newcomers, storefront comparisons.

Usage: python3 ios_07_notes_figures.py > figures.txt
"""
import os

import numpy as np
import pandas as pd

from ios_classify import CORE_SEGMENTS, SEGMENTS, STRENGTH_CORE
from ios_common import (BRAND_KEYWORDS, CORE15, CORE_GYM, COUNTRIES, DE_LOCAL_KEYWORDS,
                        KEYWORD_LIST, OUT_DIR)

pd.set_option("display.width", 250, "display.max_columns", 40, "display.max_rows", 500, "display.max_colwidth", 50)
M = pd.read_csv(os.path.join(OUT_DIR, "ios_apps_master.csv"), keep_default_na=False, na_values=[""], low_memory=False)
C = pd.read_csv(os.path.join(OUT_DIR, "ios_charts.csv"), keep_default_na=False, na_values=[""])
K = pd.read_csv(os.path.join(OUT_DIR, "ios_keyword_rankings.csv"), keep_default_na=False, na_values=[""])
L = pd.read_csv(os.path.join(OUT_DIR, "ios_collection_log.csv"))
M["segment"] = M.segment.fillna(""); M["category"] = M.category.fillna("")
U = M[M.in_universe == 1]
SNAP = pd.Timestamp("2026-12-11")
print("== collection ==")
print(L.groupby("resource").agg(n=("key", "size"), first=("fetched_at_utc", "min"), last=("fetched_at_utc", "max"), rec=("n_records", "sum")).to_string())
print(L[L.resource == "search"].groupby("country").agg(n=("key", "size"), first=("fetched_at_utc", "min"), last=("fetched_at_utc", "max"), med=("n_records", "median")).to_string())
print(L[L.resource == "lookup"].groupby("country").agg(n=("key", "size"), first=("fetched_at_utc", "min"), last=("fetched_at_utc", "max"), found=("n_records", "sum")).to_string())
print("charts rows", len(C), "| H&F rows", (C.scope == "health_fitness").sum(), "| unique H&F chart apps", C[C.scope == "health_fitness"].app_id.nunique(), "| unique overall", C[C.scope == "overall"].app_id.nunique())
print("keyword rows", len(K), "| (country,keyword) pairs", K.groupby(["country", "keyword"]).ngroups, "| unique apps", K.app_id.nunique(), {cc: K[K.country == cc].app_id.nunique() for cc in COUNTRIES})
print("master", len(M), "| available_us", int(M.available_us.sum()), "| universe", len(U), "| by segment", U.segment.value_counts().to_dict())
print("tiers", pd.crosstab(U.segment, U.tier).to_string())
print("class rules: manual overrides", (M.class_rule == "manual_override").sum(), "| universe manual", (U.class_rule == "manual_override").sum())
print("high volume publishers:", M[M.high_volume_publisher == 1].developer.nunique(), "| apps", int((M.high_volume_publisher == 1).sum()))
print("non-universe categories:", M[M.in_universe == 0].category.value_counts().to_dict())

print("\n== charts ==")
c = C[C.scope == "health_fitness"].merge(M[["app_id", "category", "segment"]], on="app_id", how="left")
G = {"strength_tracker": "gym_strength", "ai_planner": "gym_strength", "programs_coaching": "gym_strength", "niche_discipline": "gym_strength",
     "massmarket_home_workout": "home_mm", "gym_chain_member": "gym_chain", "wearable_platform_equipment": "wearable_equip", "coaching_platform_b2b": "wearable_equip",
     "nutrition_adjacent": "nutrition", "other_fitness": "other_fitness", "mind_sleep_habit": "mind_sleep", "womens_health": "other_health", "health_medical": "other_health",
     "health_other": "other_health", "non_fitness": "other_health"}
c["g"] = c.category.map(G).fillna("other_health")
order = ["gym_strength", "home_mm", "gym_chain", "wearable_equip", "nutrition", "other_fitness", "mind_sleep", "other_health"]
for topn in (50, 100):
    print(f"-- top {topn} --")
    rows = []
    for cc in COUNTRIES:
        for ch in ("top_free", "top_grossing", "top_paid"):
            x = c[(c.country == cc) & (c.chart == ch) & (c["rank"] <= topn)]
            vc = x.g.value_counts()
            rows.append([cc, ch, len(x)] + [int(vc.get(g, 0)) for g in order])
    print(pd.DataFrame(rows, columns=["cc", "chart", "n"] + order).to_string(index=False))
print("-- US segment detail top 50 / top 100 --")
for ch in ("top_free", "top_grossing", "top_paid"):
    for topn in (50, 100):
        x = c[(c.country == "us") & (c.chart == ch) & (c["rank"] <= topn)]
        print(ch, topn, {s: int((x.segment == s).sum()) for s in SEGMENTS})
print("-- all 5 countries pooled: gym_strength share of top 50 / top 100 by chart --")
for ch in ("top_free", "top_grossing", "top_paid"):
    for topn in (50, 100):
        x = c[(c.chart == ch) & (c["rank"] <= topn)]
        print(ch, topn, "gym_strength", round(100 * (x.g == "gym_strength").mean(), 1), "% | by seg", {s: int((x.segment == s).sum()) for s in STRENGTH_CORE}, "| n", len(x))

print("\n== keywords ==")
us = K[K.country == "us"]
gen = us[~us.keyword.isin(BRAND_KEYWORDS)]
n1 = gen[gen["rank"] == 1].groupby("app_id").keyword.apply(list)
print("#1 positions (US, 59 generic):")
for aid, kws in sorted(n1.items(), key=lambda x: -len(x[1]))[:12]:
    print("  ", M.set_index("app_id").name.get(aid), len(kws), kws)
t10 = gen[gen["rank"] <= 10]
print("distinct apps in generic top-10 slots:", t10.app_id.nunique(), "of", len(t10), "slots; top 10 apps hold", round(100 * t10.app_id.value_counts().head(10).sum() / len(t10), 1), "% ; top 5:", round(100 * t10.app_id.value_counts().head(5).sum() / len(t10), 1))
t10 = t10.merge(M[["app_id", "segment", "release_date", "rating_count_us"]], on="app_id", how="left")
print("segment mix of generic top-10 slots:", (t10.segment.replace("", "not_universe").value_counts(normalize=True) * 100).round(1).to_dict())
print("top-10 slots held by apps released >=2025:", round(100 * (pd.to_datetime(t10.release_date) >= "2025-01-01").mean(), 1), "% | by apps with <1000 US ratings:", round(100 * (pd.to_numeric(t10.rating_count_us).fillna(0) < 1000).mean(), 1), "%")
core15 = us[us.keyword.isin(CORE15) & (us["rank"] <= 10)].merge(M[["app_id", "segment", "release_date", "rating_count_us"]], on="app_id", how="left")
print("CORE15 top-10 slots: distinct apps", core15.app_id.nunique(), "| released>=2025:", round(100 * (pd.to_datetime(core15.release_date) >= "2025-01-01").mean(), 1), "% | <1000 ratings:", round(100 * (pd.to_numeric(core15.rating_count_us).fillna(0) < 1000).mean(), 1))
print("median US rating count of #1-#3 for generic keywords:", pd.to_numeric(gen[gen["rank"] <= 3].rating_count).median(), "| of #4-10:", pd.to_numeric(gen[(gen["rank"] > 3) & (gen["rank"] <= 10)].rating_count).median(), "| of #11-50:", pd.to_numeric(gen[(gen["rank"] > 10) & (gen["rank"] <= 50)].rating_count).median(), "| #51-200:", pd.to_numeric(gen[gen["rank"] > 50].rating_count).median())
for cc in COUNTRIES[1:]:
    oc = K[K.country == cc]
    res = []
    for kw in [k for k in oc.keyword.unique() if k in KEYWORD_LIST]:
        a = us[(us.keyword == kw) & (us["rank"] <= 10)].app_id.tolist(); b = oc[(oc.keyword == kw) & (oc["rank"] <= 10)].app_id.tolist()
        res.append((len(set(a) & set(b)), a[:1] == b[:1]))
    print(cc, "keywords", len(res), "| mean shared top-10 with US", round(np.mean([r[0] for r in res]), 2), "| same #1", sum(r[1] for r in res))
print("brand terms: owner rank and # other universe apps in top 10")
for kw in BRAND_KEYWORDS:
    x = us[(us.keyword == kw) & (us["rank"] <= 10)].merge(M[["app_id", "segment"]], on="app_id")
    print("  ", kw, "| universe apps in top10:", int((x.segment != "").sum()), "| non-fitness:", int((x.segment == "").sum()))

print("\n== universe (US storefront) ==")
usU = U[U.available_us == 1].copy()
usU["rc"] = pd.to_numeric(usU.rating_count_us, errors="coerce").fillna(0)
usU["ar"] = pd.to_numeric(usU.avg_rating_us, errors="coerce")
usU["rel"] = pd.to_datetime(usU.release_date, errors="coerce"); usU["upd"] = pd.to_datetime(usU.current_version_date, errors="coerce")
usU["age"] = (SNAP - usU.upd).dt.days; usU["price_num"] = pd.to_numeric(usU.price, errors="coerce").fillna(0); usU["size"] = pd.to_numeric(usU.size_mb, errors="coerce")
def block(x, label):
    n = len(x); rc = x.rc; rated = x[x.rc >= 50]
    yr = x.rel.dt.year
    print(f"{label}: apps {n} | 0 ratings {100*(rc==0).mean():.1f}% | <100 {100*(rc<100).mean():.1f}% | >=1k {int((rc>=1000).sum())} ({100*(rc>=1000).mean():.1f}%) | >=10k {int((rc>=10000).sum())} | >=100k {int((rc>=100000).sum())} | median {rc.median():.0f} | mean {rc.mean():.0f} | total {int(rc.sum()):,} | top10 share {100*rc.nlargest(10).sum()/max(rc.sum(),1):.1f}% | top1% share {100*rc.nlargest(max(n//100,1)).sum()/max(rc.sum(),1):.1f}%")
    print(f"    avg rating (apps with >=50 ratings, n={len(rated)}): median {rated.ar.median():.2f} | >=4.5: {100*(rated.ar>=4.5).mean():.1f}% | <4.0: {100*(rated.ar<4.0).mean():.1f}% | rating-count-weighted mean {np.average(rated.ar, weights=rated.rc):.2f}")
    print(f"    paid upfront {100*(x.price_num>0).mean():.1f}% (n={int((x.price_num>0).sum())}; median price {x[x.price_num>0].price_num.median()}) | updated <=30d {100*(x.age<=30).mean():.1f}% | <=90d {100*(x.age<=90).mean():.1f}% | <=365d {100*(x.age<=365).mean():.1f}% | >730d {100*(x.age>730).mean():.1f}%")
    print(f"    released: <=2019 {100*(yr<=2019).mean():.1f}% | 2020-22 {100*((yr>=2020)&(yr<=2022)).mean():.1f}% | 2023 {100*(yr==2023).mean():.1f}% | 2024 {100*(yr==2024).mean():.1f}% | 2025 {100*(yr==2025).mean():.1f}% | 2026 {100*(yr>=2026).mean():.1f}%")
    print(f"    size MB: median {x['size'].median():.0f} | p25 {x['size'].quantile(.25):.0f} | p75 {x['size'].quantile(.75):.0f} | p90 {x['size'].quantile(.9):.0f} | iPad screenshots {100*pd.to_numeric(x.has_ipad_screenshots).mean():.1f}% | languages median {pd.to_numeric(x.language_count).median():.0f}, >=5 langs {100*(pd.to_numeric(x.language_count)>=5).mean():.1f}%")
    d = x.groupby("developer").size()
    print(f"    developers {len(d)} | single-app {100*(d==1).mean():.1f}% | devs with >=3 apps {int((d>=3).sum())} holding {int(d[d>=3].sum())} apps ({100*d[d>=3].sum()/n:.1f}%) | >=5 apps: {int((d>=5).sum())} devs / {int(d[d>=5].sum())} apps")
for s in SEGMENTS:
    block(usU[usU.segment == s], s)
block(usU[usU.segment.isin(STRENGTH_CORE)], "GYM/STRENGTH CORE (ST+AI+PC+ND)")
block(usU[usU.segment.isin(CORE_SEGMENTS)], "CORE5 (+MM)")
sc = usU[usU.segment.isin(STRENGTH_CORE)]
print("-- strength core: by rating band --")
sc = sc.assign(band=pd.cut(sc.rc, [-1, 0, 99, 999, 9999, 99999, 1e9], labels=["0", "1-99", "100-999", "1k-9.9k", "10k-99k", "100k+"]))
print(sc.groupby("band", observed=True).agg(apps=("app_id", "size"), upd30=("age", lambda s: round(100 * (s <= 30).mean(), 1)), upd90=("age", lambda s: round(100 * (s <= 90).mean(), 1)), upd365=("age", lambda s: round(100 * (s <= 365).mean(), 1)),
      paid=("price_num", lambda s: round(100 * (s > 0).mean(), 1)), size=("size", "median"), rating=("ar", "median"), rel_ge2025=("rel", lambda s: round(100 * (s >= "2025-01-01").mean(), 1))).to_string())
print("-- strength core: release year cohorts --")
sc = sc.assign(year=sc.rel.dt.year)
print(sc.groupby("year").agg(apps=("app_id", "size"), ge1k=("rc", lambda s: int((s >= 1000).sum())), ge10k=("rc", lambda s: int((s >= 10000).sum())), total=("rc", "sum"), top=("name", lambda s: "")).drop(columns="top").T.to_string())
for seg in ["strength_tracker", "ai_planner"]:
    y = usU[usU.segment == seg].assign(year=lambda d: d.rel.dt.year)
    print(seg, "apps by year:", y.groupby("year").size().to_dict())
print("-- strength core developers with most apps --")
d = sc.groupby("developer").agg(apps=("app_id", "size"), rc=("rc", "sum")).sort_values("apps", ascending=False)
print(d.head(15).to_string())
print("-- paid-upfront strength core apps by ratings --")
print(sc[sc.price_num > 0].sort_values("rc", ascending=False).head(12)[["name", "segment", "price", "rc", "us_hf_paid_rank"]].to_string(index=False))
print("-- size by segment/tier: tier1+2 strength core median size", sc[sc.tier <= 2]["size"].median(), "| tier3", sc[sc.tier == 3]["size"].median())

print("\n== newcomers (core 5 segments, US) ==")
kc = us[us.keyword.isin(CORE_GYM)]
b = kc.groupby("app_id").agg(best_us=("rank", "min"), top10=("rank", lambda s: int((s <= 10).sum())), top50=("rank", lambda s: int((s <= 50).sum())))
bk = kc.sort_values("rank").groupby("app_id").keyword.first().rename("best_kw")
anyc = K[K.keyword.isin(CORE_GYM)].groupby("app_id")["rank"].min().rename("best_any")
x = usU.merge(b, left_on="app_id", right_index=True, how="left").merge(bk, left_on="app_id", right_index=True, how="left").merge(anyc, left_on="app_id", right_index=True, how="left")
new = x[(x.rel >= "2025-01-01") & (x.segment.isin(CORE_SEGMENTS)) & ((x.best_us <= 50) | (x.n_hf_chart_appearances > 0))]
print("count", len(new), "| by segment", new.segment.value_counts().to_dict(), "| by year", new.rel.dt.year.value_counts().to_dict(), "| with >=1k ratings", int((new.rc >= 1000).sum()), "| on a chart", int((new.n_hf_chart_appearances > 0).sum()), "| with a US top-10 core rank", int((new.top10 > 0).sum()))
print("all-universe newcomers (any segment) with top50 any storefront or chart:", len(x[(x.rel >= "2025-01-01") & ((x.best_any <= 50) | (x.n_hf_chart_appearances > 0))]))
cols = ["name", "developer", "segment", "release_date", "rc", "avg_rating_us", "best_us", "best_kw", "top10", "top50", "hf_chart_ranks"]
print(new.sort_values("rc", ascending=False).head(25)[cols].to_string(index=False))
print("-- with chart presence --")
print(new[new.n_hf_chart_appearances > 0].sort_values("rc", ascending=False)[cols].to_string(index=False))
print("-- most US core keywords in top 10 --")
print(new[new.top10 > 0].sort_values(["top10", "rc"], ascending=False).head(15)[cols].to_string(index=False))
# share of top-50 core keyword slots held by >=2025 releases
s50 = kc[kc["rank"] <= 50].merge(M[["app_id", "release_date", "segment"]], on="app_id")
print("share of US core-keyword top-50 slots held by apps released >=2025:", round(100 * (pd.to_datetime(s50.release_date) >= "2025-01-01").mean(), 1), "% | top-10 slots:", round(100 * (pd.to_datetime(s50[s50['rank'] <= 10].release_date) >= "2025-01-01").mean(), 1), "%")

print("\n== countries ==")
core = M[(M.in_universe == 1) & (M.segment.isin(STRENGTH_CORE))].copy()
for cc in COUNTRIES:
    core[f"rc_{cc}"] = pd.to_numeric(core[f"rating_count_{cc}"], errors="coerce").fillna(0)
top = core.sort_values("rc_us", ascending=False).head(25)
print(top[["name", "segment", "rc_us", "rc_gb", "rc_au", "rc_ca", "rc_de"]].to_string(index=False))
tot = {cc: core[f"rc_{cc}"].sum() for cc in COUNTRIES}
print("total strength-core ratings by storefront:", {k: int(v) for k, v in tot.items()}, "| ratio to US:", {k: round(v / tot["us"], 3) for k, v in tot.items()})
for name in ["Hevy", "Strong Workout", "Fitbod", "LADDER", "Liftoff", "JEFIT", "Lyfta", "Stronglifts", "Freeletics", "Sweat:", "Centr", "Alpha Progression", "Gymverse"]:
    r = M[M.name.str.startswith(name)].head(1)
    if len(r):
        r = r.iloc[0]
        print(f"  {r['name'][:32]:32s} us {r.rating_count_us} gb {r.rating_count_gb} au {r.rating_count_au} ca {r.rating_count_ca} de {r.rating_count_de} | ratings avg us {r.avg_rating_us} gb {r.avg_rating_gb} de {r.avg_rating_de} | charts {r.hf_chart_ranks}")
for cc in COUNTRIES[1:]:
    t = core.sort_values(f"rc_{cc}", ascending=False).head(12)
    print(cc, "top strength-core by local ratings:", "; ".join(f"{r['name'][:24]} {int(r[f'rc_{cc}'])}" for _, r in t.iterrows()))
hf = C[C.scope == "health_fitness"].merge(M[["app_id", "segment", "available_us", "category"]], on="app_id")
us_ids = set(hf[hf.country == "us"].app_id)
for cc in COUNTRIES[1:]:
    x = hf[(hf.country == cc) & (~hf.app_id.isin(us_ids)) & (hf.segment.isin(CORE_SEGMENTS + ["gym_chain_member"]))].sort_values("rank").drop_duplicates("app_id")
    print(cc, "universe apps on local H&F charts but not US charts:", len(x), "|", "; ".join(f"{r['name'][:26]} ({r.chart[4:]}#{r['rank']},{r.segment[:4]}{'' if r.available_us else ',not in US store'})" for _, r in x.head(30).iterrows()))
for ch in ("top_free", "top_paid", "top_grossing"):
    usset = set(hf[(hf.country == "us") & (hf.chart == ch)].app_id)
    print(ch, "apps shared with US top-100:", {cc: len(usset & set(hf[(hf.country == cc) & (hf.chart == ch)].app_id)) for cc in COUNTRIES[1:]})
print("DE local keywords top 5:")
for kw in DE_LOCAL_KEYWORDS:
    x = K[(K.country == "de") & (K.keyword == kw) & (K["rank"] <= 8)]
    print("  ", kw, "|", "; ".join(f"{r['rank']} {r['name'][:28]}" for _, r in x.iterrows()))
