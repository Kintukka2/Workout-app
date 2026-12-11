#!/usr/bin/env python3
"""Leaderboards, category statistics and cross-checks for the cross-store registry (step 3).

Reads cross_store_registry.csv plus the two store universes, chart files and keyword files.
All counts are store-reported values of 11 December 2026; every ranking, share, cohort and
label computed here is analyst inference built on the harvesters' segments and tiers.

Outputs in ../cross_store
  leaderboard_top50_overall.csv      top 50 gym / strength apps by footprint score
  leaderboard_top25_by_segment.csv   top 25 per canonical segment (ST, AI, PC by the gym-set score; MM by the MM-set score)
  leaderboard_search_visibility.csv  40 most visible apps per store (US keywords in the top 10, of 67)
  leaderboard_top_grossing.csv       Health & Fitness grossing (and free) ranks of gym / strength apps per store and country
  leaderboard_newcomers.csv          apps first released since 2025-01-01, ranked by ratings per month of life, per store
  stats_concentration.csv, stats_platform_skew.csv, stats_release_cohorts.csv, stats_update_recency.csv,
  stats_monetisation.csv, stats_rating_by_segment.csv, stats_chart_composition.csv, stats_country_differences.csv,
  stats_country_rating_ratios.csv, crosscheck_segment_tier_conflicts.csv, stats_summary.json
"""
import json
import os

import numpy as np
import pandas as pd

from xs_common import GP, GYM_SEGMENTS, IOS, MM, OUT, SEG_SHORT, SNAPSHOT

BRAND_KW = ["strong", "hevy", "fitbod", "jefit", "stronglifts", "boostcamp", "caliber", "ladder"]
SEGS4 = GYM_SEGMENTS + [MM]
S = {}  # headline numbers for the notes


def read(path):
    return pd.read_csv(path, dtype=str, keep_default_na=False)


def n(s):
    return pd.to_numeric(s, errors="coerce")


def save(df, name):
    df.to_csv(os.path.join(OUT, name), index=False, lineterminator="\n")
    print(f"wrote cross_store/{name}: {len(df)} rows")


def seg_label(r):
    return SEG_SHORT.get(r.segment, r.segment) + ("*" if str(r.gym_variant_of_massmarket) == "1" else "")


def rk(rank, cc):
    return f"{int(float(rank))} {cc.upper()}" if rank not in ("", None) and cc else (f"{int(float(rank))}" if rank not in ("", None) else "")


# =============================================================================================== leaderboards
def leaderboards(R, I, G, IU, GU):
    gym = R[R.in_gym_strength_set == "1"].copy()
    gym["seg"] = gym.apply(seg_label, axis=1)
    gym["ios_best_free"] = [rk(a, b) for a, b in zip(gym.ios_best_hf_free_rank, gym.ios_best_hf_free_country)]
    gym["ios_best_grossing"] = [rk(a, b) for a, b in zip(gym.ios_best_hf_grossing_rank, gym.ios_best_hf_grossing_country)]
    gym["gp_best_free"] = [rk(a, b) for a, b in zip(gym.gp_best_hf_free_rank, gym.gp_best_hf_free_country)]
    gym["gp_best_grossing"] = [rk(a, b) for a, b in zip(gym.gp_best_hf_grossing_rank, gym.gp_best_hf_grossing_country)]
    cols = ["rank", "canonical_name", "developer", "seg", "availability", "footprint_score_gym",
            "ios_us_rating_count", "ios_us_rating", "ios_rank_us_ratings_gym", "ios_share_of_us_ratings_gym_pct",
            "ios_us_hf_free_rank", "ios_us_hf_grossing_rank", "ios_best_free", "ios_best_grossing", "ios_keywords_top10_us",
            "gp_max_installs", "gp_ratings", "gp_score", "gp_rank_installs_gym", "gp_share_of_installs_gym_pct",
            "gp_hf_free_us", "gp_hf_grossing_us", "gp_best_free", "gp_best_grossing", "gp_keywords_top10_us",
            "platform_skew", "price_model", "first_release_year", "last_update_any_store", "match_confidence",
            "ios_app_id", "gp_app_id", "registry_id"]
    top = gym.assign(fr=n(gym.footprint_rank_gym)).sort_values("fr").head(50).copy()
    top["rank"] = range(1, len(top) + 1)
    save(top[cols], "leaderboard_top50_overall.csv")
    S["top50_availability"] = top.availability.value_counts().to_dict()
    S["top50_segments"] = top.seg.value_counts().to_dict()
    S["top50_share_ios_us_ratings_of_gym_set_pct"] = round(float(n(top.ios_share_of_us_ratings_gym_pct).sum()), 1)
    S["top50_share_gp_installs_of_gym_set_pct"] = round(float(n(top.gp_share_of_installs_gym_pct).sum()), 1)
    S["gym_set_total_ios_us_ratings"] = int(n(gym.ios_us_rating_count).sum())
    S["gym_set_total_gp_installs"] = int(n(gym.gp_max_installs).sum())
    S["gym_set_total_gp_ratings"] = int(n(gym.gp_ratings).sum())
    S["gym_set_n"] = len(gym)
    S["gym_set_availability"] = gym.availability.value_counts().to_dict()

    # top 25 per canonical segment
    out = []
    for seg in GYM_SEGMENTS:
        x = gym[gym.segment == seg].assign(fr=n(gym.footprint_rank_gym)).sort_values("fr").head(25).copy()
        x["rank"] = range(1, len(x) + 1)
        x["leaderboard"] = seg
        x["score"] = x.footprint_score_gym
        out.append(x)
    mm = R[R.segment == MM].copy()
    mm["seg"] = mm.apply(seg_label, axis=1)
    for c, (a, b) in {"ios_best_free": ("ios_best_hf_free_rank", "ios_best_hf_free_country"), "ios_best_grossing": ("ios_best_hf_grossing_rank", "ios_best_hf_grossing_country"),
                      "gp_best_free": ("gp_best_hf_free_rank", "gp_best_hf_free_country"), "gp_best_grossing": ("gp_best_hf_grossing_rank", "gp_best_hf_grossing_country")}.items():
        mm[c] = [rk(u, v) for u, v in zip(mm[a], mm[b])]
    x = mm.assign(fr=n(mm.footprint_rank_mm)).sort_values("fr").head(25).copy()
    x["rank"] = range(1, len(x) + 1)
    x["leaderboard"] = MM
    x["score"] = x.footprint_score_mm
    out.append(x)
    seg_cols = ["leaderboard", "rank", "canonical_name", "developer", "seg", "availability", "score", "ios_us_rating_count", "ios_us_rating",
                "ios_best_free", "ios_best_grossing", "ios_keywords_top10_us", "gp_max_installs", "gp_ratings", "gp_score", "gp_best_free",
                "gp_best_grossing", "gp_keywords_top10_us", "platform_skew", "price_model", "first_release_year", "ios_app_id", "gp_app_id", "registry_id"]
    save(pd.concat(out)[seg_cols], "leaderboard_top25_by_segment.csv")

    # ---------------------------------------------------------------------------------- search visibility
    KI = read(os.path.join(IOS, "ios_keyword_rankings.csv"))
    KI = KI[KI.country == "us"].assign(rank=lambda d: n(d["rank"]))
    KI = KI[~KI.keyword.isin(["krafttraining", "trainingsplan", "trainingstagebuch", "fitnessstudio", "muskelaufbau"])]
    KG = read(os.path.join(GP, "gp_keyword_rankings.csv"))
    KG = KG[KG.country == "us"].assign(rank=lambda d: n(d["rank"]))
    S["ios_keywords_us"] = int(KI.keyword.nunique())
    S["gp_keywords_us"] = int(KG.keyword.nunique())
    S["ios_results_per_keyword_median"] = float(KI.groupby("keyword").size().median())
    S["gp_results_per_keyword_median"] = float(KG.groupby("keyword").size().median())

    def vis(K, idcol="app_id"):
        g = K[~K.keyword.isin(BRAND_KW)]
        return pd.DataFrame({
            "kw_rank1": K[K["rank"] == 1].groupby(idcol).size(), "kw_top3": K[K["rank"] <= 3].groupby(idcol).size(),
            "kw_top10": K[K["rank"] <= 10].groupby(idcol).size(), "kw_top10_generic": g[g["rank"] <= 10].groupby(idcol).size(),
            "kw_rank1_generic": g[g["rank"] == 1].groupby(idcol).size(), "kw_returned": K.groupby(idcol).size()}).fillna(0).astype(int)
    vi, vg = vis(KI), vis(KG)
    ios2reg = {a: r for a, r in zip(R.ios_app_id, R.itertuples()) if a}
    gp2reg = {a: r for a, r in zip(R.gp_app_id, R.itertuples()) if a}
    Ii, Gi = I.set_index("app_id"), G.set_index("app_id")
    rows = []
    for store, v, meta, reg, other_v in (("app_store", vi, Ii, ios2reg, vg), ("google_play", vg, Gi, gp2reg, vi)):
        t = v.sort_values(["kw_top10", "kw_top3", "kw_returned"], ascending=False).head(40)
        for pos, (aid, r) in enumerate(t.iterrows(), 1):
            m = meta.loc[aid]
            rr = reg.get(aid)
            other_id = (rr.gp_app_id if store == "app_store" else rr.ios_app_id) if rr is not None else ""
            o = other_v.loc[other_id] if other_id and other_id in other_v.index else None
            rows.append({
                "store": store, "rank": pos, "app": rr.canonical_name if rr is not None else (m["name"] if store == "app_store" else m.title),
                "developer": m.developer, "store_segment": m.segment, "canonical_segment": rr.segment if rr is not None else "",
                "keywords_top10_us_of_67": r.kw_top10, "keywords_top10_us_generic_of_59": r.kw_top10_generic, "keywords_top3_us": r.kw_top3,
                "keywords_rank1_us": r.kw_rank1, "keywords_rank1_us_generic": r.kw_rank1_generic, "keywords_returned_us": r.kw_returned,
                "keywords_top10_gb": m.kw_top10_gb if store == "app_store" else m.keywords_top10_gb,
                "keywords_top10_au": m.kw_top10_au if store == "app_store" else m.keywords_top10_au,
                "scale_metric": m.rating_count_us if store == "app_store" else m.max_installs,
                "scale_metric_name": "iOS US rating count" if store == "app_store" else "Google Play installs",
                "other_store_app_id": other_id,
                "other_store_keywords_top10_us": (int(o.kw_top10) if o is not None else (0 if other_id else "")),
                "other_store_status": ("matched" if other_id else (rr.availability if rr is not None else "not in registry")),
                "app_id": aid})
    V = pd.DataFrame(rows)
    save(V, "leaderboard_search_visibility.csv")
    # slot shares on generic keywords
    for store, K, meta in (("ios", KI, Ii), ("gp", KG, Gi)):
        g = K[(~K.keyword.isin(BRAND_KW)) & (K["rank"] <= 10)]
        seg = g.app_id.map(meta.segment).replace("", "outside universe")
        S[f"{store}_generic_top10_slots"] = int(len(g))
        S[f"{store}_generic_top10_slots_by_segment_pct"] = (100 * seg.value_counts() / len(g)).round(1).head(8).to_dict()
        top10apps = g.groupby("app_id").size().sort_values(ascending=False).head(10)
        S[f"{store}_generic_top10_slots_top10_apps_pct"] = round(100 * top10apps.sum() / len(g), 1)
        new = g.app_id.map(meta.release_date if store == "ios" else meta.released_date)
        S[f"{store}_generic_top10_slots_released_since_2025_pct"] = round(100 * (new >= "2025-01-01").sum() / len(g), 1)

    # --------------------------------------------------------------------------------------- chart positions
    CI = read(os.path.join(IOS, "ios_charts.csv"))
    CI = CI[CI.scope == "health_fitness"]
    CG = read(os.path.join(GP, "gp_charts.csv"))
    CG = CG[CG.scope == "health_fitness"].rename(columns={"collection": "chart"})
    wide = {}
    for store, C in (("ios", CI), ("gp", CG)):
        for r in C.itertuples():
            wide.setdefault((store, r.app_id), {})[f"{store}_{r.chart.replace('top_', '')}_{r.country}"] = int(r.rank)
    rows = []
    for r in gym.itertuples():
        d = {}
        d.update(wide.get(("ios", r.ios_app_id), {}))
        d.update(wide.get(("gp", r.gp_app_id), {}))
        if not d:
            continue
        g_i = [v for k, v in d.items() if k.startswith("ios_grossing")]
        g_g = [v for k, v in d.items() if k.startswith("gp_grossing")]
        f_i = [v for k, v in d.items() if k.startswith("ios_free")]
        f_g = [v for k, v in d.items() if k.startswith("gp_free")]
        rows.append(dict({"app": r.canonical_name, "seg": r.seg, "availability": r.availability,
                          "best_grossing_any": min(g_i + g_g) if g_i + g_g else "", "ios_best_grossing": min(g_i) if g_i else "",
                          "gp_best_grossing": min(g_g) if g_g else "", "ios_grossing_storefronts": len(g_i), "gp_grossing_storefronts": len(g_g),
                          "best_free_any": min(f_i + f_g) if f_i + f_g else "", "ios_free_storefronts": len(f_i), "gp_free_storefronts": len(f_g),
                          "ios_us_rating_count": r.ios_us_rating_count, "gp_max_installs": r.gp_max_installs, "price_model": r.price_model,
                          "registry_id": r.registry_id}, **d))
    T = pd.DataFrame(rows)
    rank_cols = [f"ios_{c}_{cc}" for c in ("grossing", "free", "paid") for cc in ("us", "gb", "au", "ca", "de")] + \
                [f"gp_{c}_{cc}" for c in ("grossing", "free") for cc in ("us", "gb", "au", "ca", "de", "in", "br")]
    for c in rank_cols:
        if c not in T.columns:
            T[c] = np.nan
    T = T.sort_values(["best_grossing_any", "best_free_any"], key=lambda s: n(s).fillna(999))
    for c in rank_cols:
        T[c] = T[c].map(lambda v: "" if pd.isna(v) else int(v))
    save(T[["app", "seg", "availability", "best_grossing_any", "ios_best_grossing", "gp_best_grossing", "ios_grossing_storefronts",
            "gp_grossing_storefronts", "best_free_any", "ios_free_storefronts", "gp_free_storefronts"] + rank_cols +
           ["ios_us_rating_count", "gp_max_installs", "price_model", "registry_id"]], "leaderboard_top_grossing.csv")
    S["gym_set_apps_on_any_grossing_chart"] = int((T.best_grossing_any != "").sum())
    S["gym_set_apps_on_ios_grossing_chart"] = int((T.ios_best_grossing != "").sum())
    S["gym_set_apps_on_gp_grossing_chart"] = int((T.gp_best_grossing != "").sum())
    S["gym_set_apps_on_grossing_both_stores"] = int(((T.ios_best_grossing != "") & (T.gp_best_grossing != "")).sum())
    S["gym_set_apps_on_any_free_chart"] = int((T.best_free_any != "").sum())

    # --------------------------------------------------------------------------------------------- newcomers
    rows = []
    iu = IU[IU.segment.isin(SEGS4) & (IU.available_us == "1") & (IU.release_date >= "2025-01-01")].copy()
    iu["months"] = (pd.Timestamp(SNAPSHOT) - pd.to_datetime(iu.release_date)).dt.days / 30.4375
    iu["per_month"] = n(iu.us_rating_count).fillna(0) / iu.months.clip(lower=1)
    gu = GU[GU.segment.isin(SEGS4) & (GU.released >= "2025-01-01")].copy()
    gu["months"] = (pd.Timestamp(SNAPSHOT) - pd.to_datetime(gu.released)).dt.days / 30.4375
    gu["per_month"] = n(gu.ratings).fillna(0) / gu.months.clip(lower=1)
    S["ios_newcomers_universe_n"] = {s: int((iu.segment == s).sum()) for s in SEGS4}
    S["gp_newcomers_universe_n"] = {s: int((gu.segment == s).sum()) for s in SEGS4}
    S["ios_newcomers_ge1000_us_ratings"] = {s: int(((iu.segment == s) & (n(iu.us_rating_count) >= 1000)).sum()) for s in SEGS4}
    S["gp_newcomers_ge10000_ratings"] = {s: int(((gu.segment == s) & (n(gu.ratings) >= 10000)).sum()) for s in SEGS4}
    # group: gym/strength (registry gym set, or the store's own tracker / AI planner / programs label when the app is
    # outside the registry) versus mass-market home workout
    def group_of(rr, store_segment):
        if rr is not None:
            return "gym_strength" if str(rr.in_gym_strength_set) == "1" else ("massmarket" if rr.segment == MM else "other")
        return "gym_strength" if store_segment in GYM_SEGMENTS else "massmarket"
    iu["group"] = [group_of(ios2reg.get(a), s_) for a, s_ in zip(iu.app_id, iu.segment)]
    gu["group"] = [group_of(gp2reg.get(a), s_) for a, s_ in zip(gu.app_id, gu.segment)]
    for grp, top in (("gym_strength", 30), ("massmarket", 15)):
        for pos, r in enumerate(iu[iu.group == grp].sort_values("per_month", ascending=False).head(top).itertuples(), 1):
            rr = ios2reg.get(r.app_id)
            rows.append({"store": "app_store", "group": grp, "rank": pos, "app": rr.canonical_name if rr is not None else r.name, "developer": r.developer,
                         "store_segment": r.segment, "tier": r.tier, "released": r.release_date, "months_live": round(r.months, 1),
                         "ratings": r.us_rating_count, "ratings_basis": "iOS US rating count", "ratings_per_month": round(r.per_month, 1),
                         "avg_rating": r.us_rating, "installs": "", "best_free_rank": r.best_hf_free_rank, "best_grossing_rank": r.best_hf_grossing_rank,
                         "keywords_top10_us": r.keywords_top10,
                         "other_store_ratings": (rr.gp_ratings if rr is not None else ""), "other_store_installs": (rr.gp_max_installs if rr is not None else ""),
                         "other_store_released": (rr.gp_released if rr is not None else ""),
                         "other_store_status": (rr.availability if rr is not None else "not in registry (no match attempted)"), "app_id": r.app_id})
        for pos, r in enumerate(gu[gu.group == grp].sort_values("per_month", ascending=False).head(top).itertuples(), 1):
            rr = gp2reg.get(r.app_id)
            rows.append({"store": "google_play", "group": grp, "rank": pos, "app": rr.canonical_name if rr is not None else r.title, "developer": r.developer,
                         "store_segment": r.segment, "tier": r.tier, "released": r.released, "months_live": round(r.months, 1),
                         "ratings": r.ratings, "ratings_basis": "Google Play ratings (worldwide)", "ratings_per_month": round(r.per_month, 1),
                         "avg_rating": r.score, "installs": r.max_installs, "best_free_rank": r.best_hf_free_rank, "best_grossing_rank": r.best_hf_grossing_rank,
                         "keywords_top10_us": r.keywords_top10,
                         "other_store_ratings": (rr.ios_us_rating_count if rr is not None else ""), "other_store_installs": "",
                         "other_store_released": (rr.ios_release_date if rr is not None else ""),
                         "other_store_status": (rr.availability if rr is not None else "not in registry (no match attempted)"), "app_id": r.app_id})
    S["ios_gym_newcomers_n"] = int((iu.group == "gym_strength").sum())
    S["gp_gym_newcomers_n"] = int((gu.group == "gym_strength").sum())
    S["ios_gym_newcomers_ge_100_per_month"] = int(((iu.group == "gym_strength") & (iu.per_month >= 100)).sum())
    S["gp_gym_newcomers_ge_100_per_month"] = int(((gu.group == "gym_strength") & (gu.per_month >= 100)).sum())
    S["ios_gym_newcomers_ge_1000_ratings"] = int(((iu.group == "gym_strength") & (n(iu.us_rating_count) >= 1000)).sum())
    S["gp_gym_newcomers_ge_10000_ratings"] = int(((gu.group == "gym_strength") & (n(gu.ratings) >= 10000)).sum())
    S["ios_gym_newcomers_zero_ratings_pct"] = round(100 * float(((iu.group == "gym_strength") & (n(iu.us_rating_count).fillna(0) == 0)).sum()) / max(int((iu.group == "gym_strength").sum()), 1), 1)
    S["ios_gym_newcomers_rating_sum"] = int(n(iu[iu.group == "gym_strength"].us_rating_count).sum())
    S["gp_gym_newcomers_rating_sum"] = int(n(gu[gu.group == "gym_strength"].ratings).sum())
    S["gp_gym_newcomers_install_sum"] = int(n(gu[gu.group == "gym_strength"].max_installs).sum())
    save(pd.DataFrame(rows), "leaderboard_newcomers.csv")
    return gym


# ================================================================================================= statistics
def gini(v):
    v = np.sort(np.asarray(v, dtype=float))
    if len(v) == 0 or v.sum() == 0:
        return np.nan
    k = np.arange(1, len(v) + 1)
    return float((2 * (k * v).sum() / (len(v) * v.sum())) - (len(v) + 1) / len(v))


def conc_row(store, scope, seg, metric, v):
    v = np.sort(np.asarray(v, dtype=float))[::-1]
    tot = v.sum()
    cs = np.cumsum(v) / tot if tot else np.zeros(len(v))
    need = lambda p: int(np.searchsorted(cs, p) + 1) if tot else ""
    return {"store": store, "scope": scope, "segment": seg, "metric": metric, "apps": len(v), "total": int(tot),
            "top1_share_pct": round(100 * v[:1].sum() / tot, 1) if tot else "", "top5_share_pct": round(100 * v[:5].sum() / tot, 1) if tot else "",
            "top10_share_pct": round(100 * v[:10].sum() / tot, 1) if tot else "", "top20_share_pct": round(100 * v[:20].sum() / tot, 1) if tot else "",
            "top50_share_pct": round(100 * v[:50].sum() / tot, 1) if tot else "",
            "apps_for_50pct": need(0.5), "apps_for_80pct": need(0.8), "apps_for_90pct": need(0.9),
            "median": float(np.median(v)) if len(v) else "", "apps_with_zero": int((v == 0).sum()), "zero_share_pct": round(100 * (v == 0).mean(), 1) if len(v) else "",
            "rank20_value": int(v[19]) if len(v) >= 20 else "", "rank50_value": int(v[49]) if len(v) >= 50 else "", "gini": round(gini(v), 3)}


def statistics(R, I, G, IU, GU, gym):
    ius = IU[IU.available_us == "1"].copy()
    ius["rc"] = n(ius.us_rating_count).fillna(0)
    GU = GU.copy()
    GU["inst"], GU["rat"] = n(GU.max_installs).fillna(0), n(GU.ratings).fillna(0)
    # ------------------------------------------------------------------------------------ 1. concentration
    rows = []
    groups = [(s, [s]) for s in SEGS4 + ["niche_discipline"]] + [("gym_core_3_segments", GYM_SEGMENTS),
                                                                 ("gym_strength_4_segments", GYM_SEGMENTS + ["niche_discipline"])]
    for name, segs in groups:
        rows.append(conc_row("app_store", "ios_universe (US storefront, all tiers)", name, "US rating count", ius[ius.segment.isin(segs)].rc))
        x = GU[GU.segment.isin(segs)]
        rows.append(conc_row("google_play", "gp_universe (all tiers)", name, "installs (worldwide)", x.inst))
        rows.append(conc_row("google_play", "gp_universe (all tiers)", name, "ratings (worldwide)", x.rat))
    for seg in GYM_SEGMENTS + [MM]:
        x = R[R.segment == seg]
        rows.append(conc_row("app_store", "registry (canonical segment)", seg, "US rating count", n(x.ios_us_rating_count).dropna()))
        rows.append(conc_row("google_play", "registry (canonical segment)", seg, "installs (worldwide)", n(x.gp_max_installs).dropna()))
        rows.append(conc_row("google_play", "registry (canonical segment)", seg, "ratings (worldwide)", n(x.gp_ratings).dropna()))
    C = pd.DataFrame(rows)
    save(C, "stats_concentration.csv")
    S["concentration"] = {f"{r.store}|{r.segment}|{r.metric}": [r.apps, r.top5_share_pct, r.top10_share_pct, r.top20_share_pct, r.apps_for_80pct, r.zero_share_pct]
                          for r in C[C.scope.str.contains("universe")].itertuples()}
    # tail description
    S["ios_tail"] = {s: {"apps": int((ius.segment == s).sum()), "zero_ratings_pct": round(100 * ((ius.segment == s) & (ius.rc == 0)).sum() / max((ius.segment == s).sum(), 1), 1),
                         "under_100_pct": round(100 * ((ius.segment == s) & (ius.rc < 100)).sum() / max((ius.segment == s).sum(), 1), 1),
                         "ge_1000": int(((ius.segment == s) & (ius.rc >= 1000)).sum()), "ge_10000": int(((ius.segment == s) & (ius.rc >= 10000)).sum()),
                         "ge_100000": int(((ius.segment == s) & (ius.rc >= 100000)).sum())} for s in SEGS4}
    S["gp_tail"] = {s: {"apps": int((GU.segment == s).sum()), "under_10k_installs_pct": round(100 * ((GU.segment == s) & (GU.inst < 10000)).sum() / max((GU.segment == s).sum(), 1), 1),
                        "ge_1m": int(((GU.segment == s) & (GU.inst >= 1e6)).sum()), "ge_10m": int(((GU.segment == s) & (GU.inst >= 1e7)).sum()),
                        "no_rating_count_pct": round(100 * ((GU.segment == s) & (GU.rat == 0)).sum() / max((GU.segment == s).sum(), 1), 1)} for s in SEGS4}

    # ------------------------------------------------------------------------------------ 2. platform skew
    d = gym[gym.skew_vs_median_ratio != ""].copy()
    d["skew_x"] = n(d.skew_vs_median_ratio)
    sk = d.sort_values("skew_x", ascending=False)[["canonical_name", "seg", "developer", "gp_developer_country", "ios_us_rating_count",
                                                   "ios_rating_count_5_storefronts", "gp_ratings", "gp_max_installs", "gp_ratings_per_ios_rating_5_storefronts",
                                                   "gp_ratings_per_ios_us_rating", "skew_vs_median_ratio", "platform_skew", "skew_caveat",
                                                   "ios_keywords_top10_us", "gp_keywords_top10_us", "ios_best_hf_grossing_rank", "gp_best_hf_grossing_rank",
                                                   "ios_us_rating", "gp_score", "registry_id"]]
    save(sk, "stats_platform_skew.csv")
    S["skew_dual_n"] = len(d)
    S["skew_median_ratio_gp_per_ios5"] = round(float(n(d.gp_ratings_per_ios_rating_5_storefronts).median()), 3)
    S["skew_median_ratio_gp_per_ios_us"] = round(float(n(d.gp_ratings_per_ios_us_rating).median()), 3)
    S["skew_counts"] = d.platform_skew.value_counts().to_dict()
    S["skew_play_with_caveat"] = int(((d.platform_skew == "far stronger on Google Play") & (d.skew_caveat != "")).sum())
    S["skew_by_segment"] = {s: d[d.segment == s].platform_skew.value_counts().to_dict() for s in GYM_SEGMENTS}
    dd = gym[(gym.availability == "both")]
    S["dual_gym_ios_rating_sum_us"] = int(n(dd.ios_us_rating_count).sum())
    S["dual_gym_gp_rating_sum"] = int(n(dd.gp_ratings).sum())
    kw = gym[(gym.availability == "both") & ((n(gym.ios_keywords_top10_us) > 0) | (n(gym.gp_keywords_top10_us) > 0))]
    S["dual_gym_kw_more_on_ios"] = int((n(kw.ios_keywords_top10_us) > n(kw.gp_keywords_top10_us)).sum())
    S["dual_gym_kw_more_on_gp"] = int((n(kw.ios_keywords_top10_us) < n(kw.gp_keywords_top10_us)).sum())
    # availability summary
    av = gym.groupby(["segment", "availability"]).size().unstack(fill_value=0)
    S["gym_availability_by_segment"] = {k: v for k, v in av.to_dict("index").items()}
    S["gym_availability_check"] = gym.availability_check.value_counts().to_dict()
    S["match_confidence"] = R.match_confidence.value_counts().to_dict()
    S["vs_harvester_file"] = R[R.vs_harvester_match_file != ""].vs_harvester_match_file.value_counts().to_dict()
    ha = R[(R.gp_app_id != "") & R.registry_basis.str.contains("Play")]
    M = read(os.path.join(OUT, "cross_store_match_table.csv"))
    M = M[M.gp_in_registry_set != ""]
    S["harvester_file_crosstab"] = {f"{a or 'not in file'} -> {b_}": int(v) for (a, b_), v in
                                    M.groupby(["harvester_match_type", "vs_harvester_file"]).size().items()}
    S["android_registry_apps"] = len(M)
    S["registry_rows"] = len(R)
    S["registry_availability"] = R.availability.value_counts().to_dict()
    S["registry_segments"] = R.segment.value_counts().to_dict()
    S["gp_counterparts_from_spot_checks"] = int(R.gp_data_source.str.startswith("spot").sum())
    S["ios_counterparts_from_spot_checks"] = int(R.ios_data_source.str.startswith("spot").sum())
    S["gp_spot_counterparts_ge_1m_installs"] = int((R.gp_data_source.str.startswith("spot") & (n(R.gp_max_installs) >= 1e6)).sum())

    # ---------------------------------------------------------------------------------- 3. release cohorts
    def bucket(y):
        if pd.isna(y):
            return "undated"
        y = int(y)
        return "2015 or earlier" if y <= 2015 else "2016-2018" if y <= 2018 else "2019-2021" if y <= 2021 else "2022-2023" if y <= 2023 else str(y)
    rows = []
    ius["year"] = pd.to_datetime(ius.release_date, errors="coerce").dt.year
    GU["year"] = pd.to_datetime(GU.released, errors="coerce").dt.year
    order = ["2015 or earlier", "2016-2018", "2019-2021", "2022-2023", "2024", "2025", "2026", "undated"]
    for store, U, val, vname in (("app_store", ius, "rc", "US rating count"), ("google_play", GU, "inst", "installs"), ("google_play", GU, "rat", "ratings")):
        for name, segs in [(s, [s]) for s in SEGS4] + [("gym_core_3_segments", GYM_SEGMENTS)]:
            x = U[U.segment.isin(segs)].assign(b=lambda d_: d_.year.map(bucket))
            for b in order:
                y = x[x.b == b]
                rows.append({"store": store, "segment": name, "cohort": b, "apps": len(y), "apps_share_pct": round(100 * len(y) / max(len(x), 1), 1),
                             "metric": vname, "metric_sum": int(y[val].sum()), "metric_share_pct": round(100 * y[val].sum() / max(x[val].sum(), 1), 1),
                             "median_metric": float(y[val].median()) if len(y) else ""})
    Cx = pd.DataFrame(rows)
    save(Cx, "stats_release_cohorts.csv")
    yrs = []
    for store, U in (("app_store", ius), ("google_play", GU)):
        x = U[U.segment.isin(GYM_SEGMENTS)]
        for y, c in x.groupby("year").size().items():
            yrs.append({"store": store, "segment": "gym_core_3_segments", "year": int(y), "apps": int(c)})
        for seg in SEGS4:
            for y, c in U[U.segment == seg].groupby("year").size().items():
                yrs.append({"store": store, "segment": seg, "year": int(y), "apps": int(c)})
    save(pd.DataFrame(yrs), "stats_release_years.csv")
    reg_c = gym.assign(b=n(gym.first_release_year).map(bucket)).groupby("b").size().reindex(order).fillna(0).astype(int)
    S["registry_gym_first_release_cohorts"] = reg_c.to_dict()
    top50 = gym.assign(fr=n(gym.footprint_rank_gym)).sort_values("fr").head(50)
    S["top50_first_release_cohorts"] = top50.assign(b=n(top50.first_release_year).map(bucket)).groupby("b").size().reindex(order).fillna(0).astype(int).to_dict()
    S["top50_median_first_release_year"] = float(n(top50.first_release_year).median())
    S["cohort_2025_26_share"] = {f"{r.store}|{r.segment}|{r.metric}": [r.cohort, r.apps_share_pct, r.metric_share_pct]
                                 for r in Cx[Cx.cohort.isin(["2025", "2026"]) & Cx.segment.isin(["gym_core_3_segments"])].itertuples()}

    # ---------------------------------------------------------------------------------- 4. update recency
    rows = []
    ius["age"] = (pd.Timestamp(SNAPSHOT) - pd.to_datetime(ius.last_update, errors="coerce")).dt.days
    GU["age"] = (pd.Timestamp(SNAPSHOT) - pd.to_datetime(GU.updated, errors="coerce")).dt.days

    def rec(store, scope, seg, a):
        a = a.dropna()
        return {"store": store, "scope": scope, "segment": seg, "apps_dated": len(a),
                "le30d_pct": round(100 * (a <= 30).mean(), 1), "d31_90_pct": round(100 * ((a > 30) & (a <= 90)).mean(), 1),
                "d91_365_pct": round(100 * ((a > 90) & (a <= 365)).mean(), 1), "d366_730_pct": round(100 * ((a > 365) & (a <= 730)).mean(), 1),
                "gt730d_pct": round(100 * (a > 730).mean(), 1), "le90d_pct": round(100 * (a <= 90).mean(), 1), "median_days": float(a.median()) if len(a) else ""}
    for name, segs in [(s, [s]) for s in SEGS4] + [("gym_core_3_segments", GYM_SEGMENTS)]:
        rows.append(rec("app_store", "universe, all tiers", name, ius[ius.segment.isin(segs)].age))
        rows.append(rec("app_store", "universe, tier 1-2", name, ius[ius.segment.isin(segs) & ius.tier.isin(["1", "2"])].age))
        rows.append(rec("google_play", "universe, all tiers", name, GU[GU.segment.isin(segs)].age))
        rows.append(rec("google_play", "universe, tier 1-2", name, GU[GU.segment.isin(segs) & GU.tier.isin(["1", "2"])].age))
    ai = (pd.Timestamp(SNAPSHOT) - pd.to_datetime(gym.ios_last_update, errors="coerce")).dt.days
    ag = (pd.Timestamp(SNAPSHOT) - pd.to_datetime(gym.gp_updated, errors="coerce")).dt.days
    rows.append(rec("app_store", "registry gym/strength set", "all", ai))
    rows.append(rec("google_play", "registry gym/strength set", "all", ag))
    rows.append(rec("app_store", "top 50 by footprint", "all", ai.loc[top50.index]))
    rows.append(rec("google_play", "top 50 by footprint", "all", ag.loc[top50.index]))
    both = gym[(gym.ios_last_update != "") & (gym.gp_updated != "")]
    lag = (pd.to_datetime(both.ios_last_update) - pd.to_datetime(both.gp_updated)).dt.days
    S["dual_update_gap_abs_median_days"] = float(lag.abs().median())
    S["dual_ios_updated_more_recently"] = int((lag > 0).sum())
    S["dual_gp_updated_more_recently"] = int((lag < 0).sum())
    S["dual_same_day_update"] = int((lag == 0).sum())
    S["dual_one_store_stale_gt365_other_le90"] = int((((ai.loc[both.index] > 365) & (ag.loc[both.index] <= 90)) | ((ag.loc[both.index] > 365) & (ai.loc[both.index] <= 90))).sum())
    save(pd.DataFrame(rows), "stats_update_recency.csv")

    # ------------------------------------------------------------------------------------ 5. monetisation
    rows = []
    for name, segs in [(s, [s]) for s in SEGS4] + [("gym_core_3_segments", GYM_SEGMENTS)]:
        x = GU[GU.segment.isin(segs)]
        f, iap, ads = x.free == "true", x.offers_iap == "true", x.ad_supported == "true"
        rows.append({"store": "google_play", "scope": "universe, all tiers", "segment": name, "apps": len(x), "paid_upfront_pct": round(100 * (~f).mean(), 1),
                     "offers_iap_pct": round(100 * iap.mean(), 1), "ad_supported_pct": round(100 * ads.mean(), 1),
                     "free_iap_no_ads_pct": round(100 * (f & iap & ~ads).mean(), 1), "free_iap_and_ads_pct": round(100 * (f & iap & ads).mean(), 1),
                     "free_ads_no_iap_pct": round(100 * (f & ~iap & ads).mean(), 1), "free_no_iap_no_ads_pct": round(100 * (f & ~iap & ~ads).mean(), 1)})
        x = GU[GU.segment.isin(segs) & GU.tier.isin(["1", "2"])]
        f, iap, ads = x.free == "true", x.offers_iap == "true", x.ad_supported == "true"
        rows.append({"store": "google_play", "scope": "universe, tier 1-2", "segment": name, "apps": len(x), "paid_upfront_pct": round(100 * (~f).mean(), 1),
                     "offers_iap_pct": round(100 * iap.mean(), 1), "ad_supported_pct": round(100 * ads.mean(), 1),
                     "free_iap_no_ads_pct": round(100 * (f & iap & ~ads).mean(), 1), "free_iap_and_ads_pct": round(100 * (f & iap & ads).mean(), 1),
                     "free_ads_no_iap_pct": round(100 * (f & ~iap & ads).mean(), 1), "free_no_iap_no_ads_pct": round(100 * (f & ~iap & ~ads).mean(), 1)})
        y = ius[ius.segment.isin(segs)]
        paid = n(y.price).fillna(0) > 0
        rows.append({"store": "app_store", "scope": "universe, all tiers (US)", "segment": name, "apps": len(y), "paid_upfront_pct": round(100 * paid.mean(), 1)})
        y = ius[ius.segment.isin(segs) & ius.tier.isin(["1", "2"])]
        paid = n(y.price).fillna(0) > 0
        rows.append({"store": "app_store", "scope": "universe, tier 1-2 (US)", "segment": name, "apps": len(y), "paid_upfront_pct": round(100 * paid.mean(), 1)})
    # iOS listing flags (optional file from the listing teardown)
    for seg in GYM_SEGMENTS + [MM]:
        x = R[(R.segment == seg) & (R.ios_has_iap_flag != "")]
        if len(x):
            iap = n(x.ios_has_iap_flag) == 1
            paid = n(x.ios_price_usd).fillna(0) > 0
            rows.append({"store": "app_store", "scope": "registry apps with a parsed US listing page", "segment": seg, "apps": len(x),
                         "paid_upfront_pct": round(100 * paid.mean(), 1), "offers_iap_pct": round(100 * iap.mean(), 1),
                         "free_no_iap_no_ads_pct": ""})
    # registry price model by canonical segment
    pmod = R[R.segment.isin(SEGS4)].groupby(["segment", "price_model"]).size().rename("apps").reset_index()
    pmod["share_of_segment_pct"] = (100 * pmod.apps / pmod.groupby("segment").apps.transform("sum")).round(1)
    for r in pmod.itertuples():
        rows.append({"store": "registry (both stores)", "scope": "price_model label", "segment": r.segment, "apps": r.apps,
                     "price_model": r.price_model, "share_of_segment_pct": r.share_of_segment_pct})
    Mo = pd.DataFrame(rows)
    save(Mo, "stats_monetisation.csv")
    onp = gym[gym.gp_app_id != ""]
    f, iap, ads = onp.gp_free == "true", onp.gp_offers_iap == "true", onp.gp_ad_supported == "true"
    S["registry_gym_on_play_monetisation"] = {"apps": len(onp), "paid_upfront": int((~f).sum()), "iap_pct": round(100 * iap.mean(), 1),
                                              "ads_pct": round(100 * ads.mean(), 1), "free_iap_no_ads_pct": round(100 * (f & iap & ~ads).mean(), 1),
                                              "free_iap_ads_pct": round(100 * (f & iap & ads).mean(), 1), "free_ads_only_pct": round(100 * (f & ~iap & ads).mean(), 1),
                                              "free_nothing_pct": round(100 * (f & ~iap & ~ads).mean(), 1)}
    S["registry_gym_on_play_monetisation_by_segment"] = {
        s: {"apps": int((onp.segment == s).sum()), "iap_pct": round(100 * (iap & (onp.segment == s)).sum() / max((onp.segment == s).sum(), 1), 1),
            "ads_pct": round(100 * (ads & (onp.segment == s)).sum() / max((onp.segment == s).sum(), 1), 1)} for s in GYM_SEGMENTS}
    t50 = top50[top50.gp_app_id != ""]
    S["top50_on_play_ads_pct"] = round(100 * (t50.gp_ad_supported == "true").mean(), 1)
    S["top50_on_play_iap_pct"] = round(100 * (t50.gp_offers_iap == "true").mean(), 1)
    S["top50_price_model"] = top50.price_model.value_counts().to_dict()
    oni = gym[gym.ios_app_id != ""]
    S["registry_gym_ios_paid_upfront"] = int((n(oni.ios_price_usd).fillna(0) > 0).sum())
    S["registry_gym_ios_apps"] = len(oni)
    S["registry_gym_ios_iap_flag_known"] = int((oni.ios_has_iap_flag != "").sum())
    S["registry_gym_ios_iap_flag_yes"] = int((n(oni.ios_has_iap_flag) == 1).sum())
    pm = gym[gym.pm_app != ""]
    S["registry_gym_with_pricing_matrix"] = len(pm)

    # ---------------------------------------------------------------------------- 6. average rating by segment
    rows = []
    ius["ar"] = n(ius.us_rating)
    GU["sc"] = n(GU.score)
    for name, segs in [(s, [s]) for s in SEGS4 + ["niche_discipline"]] + [("gym_core_3_segments", GYM_SEGMENTS)]:
        for scope, x in (("universe, >=50 US ratings", ius[ius.segment.isin(segs) & (ius.rc >= 50)]),
                         ("universe, tier 1-2, >=50 US ratings", ius[ius.segment.isin(segs) & ius.tier.isin(["1", "2"]) & (ius.rc >= 50)])):
            rows.append({"store": "app_store", "scope": scope, "segment": name, "apps": len(x), "mean_rating": round(x.ar.mean(), 3),
                         "median_rating": round(x.ar.median(), 2), "ratings_weighted_mean": round((x.ar * x.rc).sum() / max(x.rc.sum(), 1), 3),
                         "share_ge_4_5_pct": round(100 * (x.ar >= 4.5).mean(), 1), "share_lt_4_0_pct": round(100 * (x.ar < 4.0).mean(), 1)})
        for scope, x in (("universe, >=50 ratings", GU[GU.segment.isin(segs) & (GU.rat >= 50)]),
                         ("universe, tier 1-2, >=50 ratings", GU[GU.segment.isin(segs) & GU.tier.isin(["1", "2"]) & (GU.rat >= 50)])):
            rows.append({"store": "google_play", "scope": scope, "segment": name, "apps": len(x), "mean_rating": round(x.sc.mean(), 3),
                         "median_rating": round(x.sc.median(), 2), "ratings_weighted_mean": round((x.sc * x.rat).sum() / max(x.rat.sum(), 1), 3),
                         "share_ge_4_5_pct": round(100 * (x.sc >= 4.5).mean(), 1), "share_lt_4_0_pct": round(100 * (x.sc < 4.0).mean(), 1)})
    save(pd.DataFrame(rows), "stats_rating_by_segment.csv")
    d2 = gym[(gym.availability == "both") & (n(gym.ios_us_rating_count) >= 50) & (n(gym.gp_ratings) >= 50)]
    diff = n(d2.ios_us_rating) - n(d2.gp_score)
    S["dual_rating_pairs"] = len(d2)
    S["dual_ios_minus_gp_score_mean"] = round(float(diff.mean()), 3)
    S["dual_ios_minus_gp_score_median"] = round(float(diff.median()), 3)
    S["dual_ios_higher_share_pct"] = round(100 * float((diff > 0).mean()), 1)
    S["dual_mean_ios_rating"] = round(float(n(d2.ios_us_rating).mean()), 3)
    S["dual_mean_gp_score"] = round(float(n(d2.gp_score).mean()), 3)

    # --------------------------------------------------------------------------------- 7. chart composition
    group_ios = {"strength_tracker": "strength_tracker", "ai_planner": "ai_planner", "programs_coaching": "programs_coaching",
                 "niche_discipline": "niche_discipline", "massmarket_home_workout": "home_workout_massmarket", "gym_chain_member": "gym_chain",
                 "wearable_platform_equipment": "wearable_equipment_b2b", "coaching_platform_b2b": "wearable_equipment_b2b",
                 "nutrition_adjacent": "nutrition", "other_fitness": "other_fitness"}
    CI = read(os.path.join(IOS, "ios_charts.csv"))
    CI = CI[CI.scope == "health_fitness"].assign(rank=lambda d_: n(d_["rank"]))
    CI["group"] = CI.app_id.map(I.set_index("app_id").category).map(group_ios).fillna("other_health_or_non_fitness")
    CG = read(os.path.join(GP, "gp_charts.csv"))
    CG = CG[CG.scope == "health_fitness"].rename(columns={"collection": "chart"}).assign(rank=lambda d_: n(d_["rank"]))
    CG["group"] = CG.app_id.map(G.set_index("app_id").segment).map(group_ios).fillna("other_health_or_non_fitness")
    order = ["strength_tracker", "ai_planner", "programs_coaching", "niche_discipline", "home_workout_massmarket", "gym_chain",
             "wearable_equipment_b2b", "nutrition", "other_fitness", "other_health_or_non_fitness"]
    rows = []
    for store, C, tops in (("app_store", CI, (25, 50, 100)), ("google_play", CG, (25, 50, 100, 200))):
        for (cc, chart), x in C.groupby(["country", "chart"]):
            for top in tops:
                y = x[x["rank"] <= top]
                if len(y) == 0:
                    continue
                vc = y.group.value_counts()
                row = {"store": store, "country": cc, "chart": chart, "top_n": top, "apps_in_slice": len(y), "list_length_returned": len(x)}
                for g_ in order:
                    row[g_] = int(vc.get(g_, 0))
                row["gym_core_3_segments"] = row["strength_tracker"] + row["ai_planner"] + row["programs_coaching"]
                row["gym_strength_4_segments"] = row["gym_core_3_segments"] + row["niche_discipline"]
                row["gym_strength_4_share_pct"] = round(100 * row["gym_strength_4_segments"] / len(y), 1)
                row["gym_core_3_share_pct"] = round(100 * row["gym_core_3_segments"] / len(y), 1)
                rows.append(row)
    CC = pd.DataFrame(rows)
    save(CC, "stats_chart_composition.csv")

    def cc_get(store, cc, chart, top, col):
        x = CC[(CC.store == store) & (CC.country == cc) & (CC.chart == chart) & (CC.top_n == top)]
        return (x[col].iloc[0] if len(x) else None)
    S["chart_gym4_counts"] = {f"{st}|{cc}|{ch}|top{t}": [int(cc_get(st, cc, ch, t, "gym_strength_4_segments")), int(cc_get(st, cc, ch, t, "apps_in_slice"))]
                              for st, ccs in (("app_store", ["us", "gb", "au", "ca", "de"]), ("google_play", ["us", "gb", "au", "ca", "de", "in", "br"]))
                              for cc in ccs for ch in ("top_free", "top_grossing") for t in (50, 100) if cc_get(st, cc, ch, t, "apps_in_slice") is not None}
    S["chart_gym3_counts"] = {f"{st}|{cc}|{ch}|top{t}": [int(cc_get(st, cc, ch, t, "gym_core_3_segments")), int(cc_get(st, cc, ch, t, "apps_in_slice"))]
                              for st, ccs in (("app_store", ["us", "gb", "au", "ca", "de"]), ("google_play", ["us", "gb", "au", "ca", "de", "in", "br"]))
                              for cc in ccs for ch in ("top_free", "top_grossing") for t in (50, 100) if cc_get(st, cc, ch, t, "apps_in_slice") is not None}
    for st in ("app_store", "google_play"):
        five = ["us", "gb", "au", "ca", "de"]
        for ch in ("top_free", "top_grossing"):
            x = CC[(CC.store == st) & CC.country.isin(five) & (CC.chart == ch) & (CC.top_n == 50)]
            S[f"{st}|5 storefronts|{ch}|top50 gym4 slots"] = [int(x.gym_strength_4_segments.sum()), int(x.apps_in_slice.sum())]
            x = CC[(CC.store == st) & CC.country.isin(five) & (CC.chart == ch) & (CC.top_n == 100)]
            S[f"{st}|5 storefronts|{ch}|top100 gym4 slots"] = [int(x.gym_strength_4_segments.sum()), int(x.apps_in_slice.sum())]
    S["gp_us_top200"] = {ch: [int(cc_get("google_play", "us", ch, 200, "gym_strength_4_segments")), int(cc_get("google_play", "us", ch, 200, "apps_in_slice"))]
                         for ch in ("top_free", "top_grossing")}
    S["chart_segment_detail_top100"] = {f"{st}|us|{ch}": {g_: int(cc_get(st, "us", ch, 100, g_)) for g_ in order}
                                        for st in ("app_store", "google_play") for ch in ("top_free", "top_grossing")}

    # ------------------------------------------------------------------------------- 8. country differences
    rows = []
    # (a) iOS rating counts by storefront relative to the US
    for name, mask in [("gym_core_3_segments universe", ius.segment.isin(GYM_SEGMENTS))] + [(s + " universe", ius.segment == s) for s in SEGS4]:
        x = ius[mask]
        us = x.rc.sum()
        for cc in ("gb", "au", "ca", "de"):
            v = n(x[f"rating_count_{cc}"]).fillna(0).sum()
            rows.append({"measure": "iOS rating count as % of US", "store": "app_store", "set": name, "country": cc, "value": round(100 * v / us, 1),
                         "numerator": int(v), "denominator": int(us)})
    gi = gym[gym.ios_app_id != ""]
    us = n(gi.ios_us_rating_count).sum()
    for cc in ("gb", "au", "ca", "de"):
        v = n(gi[f"ios_rating_count_{cc}"]).sum()
        rows.append({"measure": "iOS rating count as % of US", "store": "app_store", "set": "registry gym/strength set", "country": cc,
                     "value": round(100 * v / us, 1), "numerator": int(v), "denominator": int(us)})
    # (b) chart overlap with the US and gym apps per chart
    for store, C, ccs in (("app_store", CI, ["gb", "au", "ca", "de"]), ("google_play", CG, ["gb", "au", "ca", "de", "in", "br"])):
        for ch, top in (("top_free", 100), ("top_grossing", 50)):
            usset = set(C[(C.country == "us") & (C.chart == ch) & (C["rank"] <= top)].app_id)
            for cc in ccs:
                o = set(C[(C.country == cc) & (C.chart == ch) & (C["rank"] <= top)].app_id)
                rows.append({"measure": f"apps shared with US {ch} top {top}", "store": store, "set": "Health & Fitness chart", "country": cc,
                             "value": len(usset & o), "numerator": len(usset & o), "denominator": len(o)})
    # (c) gym-set apps charting per country
    ios_ids, gp_ids = set(gym.ios_app_id) - {""}, set(gym.gp_app_id) - {""}
    name_i, name_g = dict(zip(gym.ios_app_id, gym.canonical_name)), dict(zip(gym.gp_app_id, gym.canonical_name))
    for store, C, ids, nm, ccs in (("app_store", CI, ios_ids, name_i, ["us", "gb", "au", "ca", "de"]),
                                   ("google_play", CG, gp_ids, name_g, ["us", "gb", "au", "ca", "de", "in", "br"])):
        for ch in ("top_free", "top_grossing"):
            for cc in ccs:
                x = C[(C.country == cc) & (C.chart == ch) & C.app_id.isin(ids) & (C["rank"] <= 100)].sort_values("rank")
                rows.append({"measure": f"registry gym/strength apps in {ch} top 100", "store": store, "set": "registry gym/strength set", "country": cc,
                             "value": len(x), "numerator": len(x), "denominator": int((C[(C.country == cc) & (C.chart == ch)]["rank"] <= 100).sum()),
                             "detail": "; ".join(f"{nm[a]} {int(r_)}" for a, r_ in zip(x.app_id.head(8), x["rank"].head(8)))})
    save(pd.DataFrame(rows), "stats_country_differences.csv")
    # per-app country ratios (iOS)
    cr = gi[n(gi.ios_us_rating_count) >= 2000].copy()
    for cc in ("gb", "au", "ca", "de"):
        cr[f"{cc}_pct_of_us"] = (100 * n(cr[f"ios_rating_count_{cc}"]) / n(cr.ios_us_rating_count)).round(1)
    cr["non_us_4_pct_of_us"] = cr[[f"{cc}_pct_of_us" for cc in ("gb", "au", "ca", "de")]].sum(axis=1).round(1)
    save(cr.sort_values("non_us_4_pct_of_us", ascending=False)[["canonical_name", "seg", "ios_us_rating_count", "ios_rating_count_gb", "ios_rating_count_au",
                                                                "ios_rating_count_ca", "ios_rating_count_de", "gb_pct_of_us", "au_pct_of_us", "ca_pct_of_us",
                                                                "de_pct_of_us", "non_us_4_pct_of_us", "gp_developer_country", "registry_id"]],
         "stats_country_rating_ratios.csv")
    # apps whose largest iOS storefront is not the US
    big = gi.copy()
    cols = ["ios_us_rating_count", "ios_rating_count_gb", "ios_rating_count_au", "ios_rating_count_ca", "ios_rating_count_de"]
    vals = big[cols].apply(n).fillna(0)
    big["top_storefront"] = vals.idxmax(axis=1).str.replace("ios_rating_count_", "").str.replace("ios_us_rating_count", "us")
    big["top_storefront_ratings"] = vals.max(axis=1)
    nonus = big[(big.top_storefront != "us") & (big.top_storefront_ratings >= 1000)].sort_values("top_storefront_ratings", ascending=False)
    S["ios_gym_apps_largest_storefront_not_us"] = [f"{a} ({b.upper()} {int(c):,} vs US {int(float(d or 0)):,})" for a, b, c, d in
                                                   zip(nonus.canonical_name, nonus.top_storefront, nonus.top_storefront_ratings, nonus.ios_us_rating_count)][:15]
    S["ios_gym_apps_largest_storefront_counts"] = big[big.top_storefront_ratings >= 1000].top_storefront.value_counts().to_dict()

    # ------------------------------------------------------------------ cross-check: segment and tier conflicts
    b = R[(R.ios_segment != "") & (R.gp_segment != "")].copy()
    b["segment_agree"] = (b.ios_segment == b.gp_segment).astype(int)
    b["tier_agree"] = (b.ios_tier == b.gp_tier).astype(int)
    save(b[["canonical_name", "ios_segment", "ios_tier", "ios_class_rule", "gp_segment", "gp_tier", "gp_class_basis", "segment", "segment_rule",
            "segment_agree", "tier_agree", "ios_us_rating_count", "gp_max_installs", "gp_ratings", "ios_keywords_top10_us", "gp_keywords_top10_us",
            "registry_id"]].sort_values(["segment_agree", "tier_agree"]), "crosscheck_segment_tier_conflicts.csv")
    S["pairs_classified_on_both_stores"] = len(b)
    S["pairs_segment_disagree"] = int((b.segment_agree == 0).sum())
    S["pairs_tier_disagree"] = int((b.tier_agree == 0).sum())
    S["pairs_tier_crosstab_ios_gp"] = {f"ios{a}_gp{c}": int(v) for (a, c), v in b.groupby(["ios_tier", "gp_tier"]).size().items()}
    S["segment_conflict_pairs"] = {f"{a} / {c}": int(v) for (a, c), v in b[b.segment_agree == 0].groupby(["ios_segment", "gp_segment"]).size().sort_values(ascending=False).items()}


def main():
    R = read(os.path.join(OUT, "cross_store_registry.csv"))
    I = read(os.path.join(IOS, "ios_apps_master.csv"))
    G = read(os.path.join(GP, "gp_apps_master.csv"))
    IU = read(os.path.join(IOS, "ios_universe.csv"))
    GU = read(os.path.join(GP, "gp_universe.csv"))
    S["data_as_of"] = SNAPSHOT
    S["ios_master_apps"], S["ios_universe_apps"], S["gp_master_apps"], S["gp_universe_apps"] = len(I), len(IU), len(G), len(GU)
    S["ios_universe_tiers"] = IU.tier.value_counts().to_dict()
    S["gp_universe_tiers"] = GU.tier.value_counts().to_dict()
    S["ios_universe_segment_tier12"] = {s: int(((IU.segment == s) & IU.tier.isin(["1", "2"])).sum()) for s in SEGS4}
    S["gp_universe_segment_tier12"] = {s: int(((GU.segment == s) & GU.tier.isin(["1", "2"])).sum()) for s in SEGS4}
    S["ios_universe_segment_all"] = {s: int((IU.segment == s).sum()) for s in SEGS4}
    S["gp_universe_segment_all"] = {s: int((GU.segment == s).sum()) for s in SEGS4}
    gym = leaderboards(R, I, G, IU, GU)
    statistics(R, I, G, IU, GU, gym)
    with open(os.path.join(OUT, "stats_summary.json"), "w", encoding="utf-8") as f:
        json.dump(S, f, indent=1, ensure_ascii=False, default=lambda o: o.item() if hasattr(o, "item") else str(o))
    print("wrote cross_store/stats_summary.json:", len(S), "entries")


if __name__ == "__main__":
    main()
