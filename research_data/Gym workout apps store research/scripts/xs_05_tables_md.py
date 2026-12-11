#!/usr/bin/env python3
"""Render the leaderboards as markdown tables (step 5): ../cross_store/leaderboards.md

The notes file (25_cross_store_registry_statistics.md) carries condensed versions; this file holds the complete
tables next to the CSVs they are built from.  Data as of 11 December 2026.
"""
import os

import pandas as pd

from xs_common import OUT, compact

SEGNAME = {"strength_tracker": "Strength trackers", "ai_planner": "AI planners", "programs_coaching": "Programs / coaching",
           "massmarket_home_workout": "Mass-market home workout (40 largest per store)"}


def read(name):
    return pd.read_csv(os.path.join(OUT, name), dtype=str, keep_default_na=False)


def c(v):
    return compact(v) if v not in ("", None) else "–"


def d(v):
    return v if v not in ("", None) else "–"


def table(head, rows):
    out = ["| " + " | ".join(head) + " |", "|" + "|".join("---" for _ in head) + "|"]
    out += ["| " + " | ".join(str(x).replace("|", "/") for x in r) + " |" for r in rows]
    return "\n".join(out)


def main():
    L = []
    L.append("# Cross-store leaderboards: gym / strength workout apps (store data as of 11 December 2026)\n")
    L.append("Store values are store-reported: iOS rating counts and averages are for the US storefront unless a column says otherwise; "
             "Google Play installs and ratings are lifetime worldwide counters and the Play score is the US storefront value. "
             "The two stores are never added or compared as like for like. Segments (ST strength tracker, AI AI planner, PC programs / coaching, "
             "MM mass-market home workout, * = gym variant of a mass-market publisher), matches, scores and ranks are analyst inference.\n")
    L.append("Footprint score = mean of the app's share of iOS US ratings and its share of Google Play installs inside the same set "
             "(gym / strength set of 223 registry apps, or the 68 mass-market apps); a store without a listing counts as 0.\n")

    T = read("leaderboard_top50_overall.csv")
    L.append("## Top 50 gym / strength apps overall (by footprint score)\n")
    L.append(table(["#", "App", "Seg", "On", "Score", "iOS US ratings", "iOS avg", "iOS best free", "iOS best grossing", "iOS kw top 10",
                    "Play installs", "Play ratings", "Play score", "Play best free", "Play best grossing", "Play kw top 10", "Skew", "Price model", "First release"],
                   [[r.rank, r.canonical_name, r.seg, {"both": "both", "ios_only": "iOS", "android_only": "Android"}[r.availability], r.footprint_score_gym,
                     c(r.ios_us_rating_count), d(r.ios_us_rating), d(r.ios_best_free), d(r.ios_best_grossing), d(r.ios_keywords_top10_us),
                     c(r.gp_max_installs), c(r.gp_ratings), d(r.gp_score[:4]), d(r.gp_best_free), d(r.gp_best_grossing), d(r.gp_keywords_top10_us),
                     d(r.platform_skew.replace("far stronger on ", "→ ")), r.price_model, r.first_release_year] for r in T.itertuples()]))
    L.append("\nSource: `leaderboard_top50_overall.csv`. Keyword counts are US top-10 placements out of 67 keywords "
             "(App Store: iTunes Search API order, up to 200 results; Google Play: web search, at most 30 results).\n")

    S = read("leaderboard_top25_by_segment.csv")
    L.append("## Top 25 per segment\n")
    for seg in S.leaderboard.unique():
        x = S[S.leaderboard == seg]
        L.append(f"### {SEGNAME[seg]}\n")
        L.append(table(["#", "App", "On", "Score", "iOS US ratings", "iOS avg", "iOS best free", "iOS best grossing", "iOS kw", "Play installs", "Play ratings",
                        "Play score", "Play best free", "Play best grossing", "Play kw", "Price model", "First release"],
                       [[r.rank, r.canonical_name + ("*" if r.seg.endswith("*") and seg != "massmarket_home_workout" else ""),
                         {"both": "both", "ios_only": "iOS", "android_only": "Android"}[r.availability], r.score, c(r.ios_us_rating_count), d(r.ios_us_rating),
                         d(r.ios_best_free), d(r.ios_best_grossing), d(r.ios_keywords_top10_us), c(r.gp_max_installs), c(r.gp_ratings), d(r.gp_score[:4]),
                         d(r.gp_best_free), d(r.gp_best_grossing), d(r.gp_keywords_top10_us), r.price_model, r.first_release_year] for r in x.itertuples()]))
        L.append("")
    L.append("Source: `leaderboard_top25_by_segment.csv`. The mass-market table ranks the 68 mass-market registry apps by their own footprint score.\n")

    V = read("leaderboard_search_visibility.csv")
    L.append("## Most visible apps in search (US storefront, 67 keywords)\n")
    for store, name in (("app_store", "App Store"), ("google_play", "Google Play")):
        x = V[V.store == store].head(25)
        L.append(f"### {name}\n")
        L.append(table(["#", "App", "Store segment", "Top 10 (of 67)", "Generic top 10 (of 59)", "Top 3", "Rank 1", "Returned", "Top 10 GB", "Top 10 AU",
                        "Same app on the other store: top 10"],
                       [[r.rank, r.app, d(r.store_segment), r.keywords_top10_us_of_67, r.keywords_top10_us_generic_of_59, r.keywords_top3_us, r.keywords_rank1_us,
                         r.keywords_returned_us, r.keywords_top10_gb, r.keywords_top10_au,
                         (r.other_store_keywords_top10_us if r.other_store_status == "matched" else r.other_store_status.replace("_", " "))] for r in x.itertuples()]))
        L.append("")
    L.append("Source: `leaderboard_search_visibility.csv` (40 apps per store). 'Returned' counts keywords for which the app appears at all "
             "(up to 200 results on the App Store API, at most 30 on Google Play).\n")

    G = read("leaderboard_top_grossing.csv")
    G = G[G.best_grossing_any != ""]
    L.append("## Top-grossing chart positions (Health & Fitness, 11 Dec 2026)\n")
    L.append(table(["App", "Seg", "Best", "iOS US", "iOS GB", "iOS AU", "iOS CA", "iOS DE", "Play US", "Play GB", "Play AU", "Play CA", "Play DE", "Play IN", "Play BR"],
                   [[r.app, r.seg, r.best_grossing_any] + [d(getattr(r, f"ios_grossing_{cc}")) for cc in ("us", "gb", "au", "ca", "de")] +
                    [d(getattr(r, f"gp_grossing_{cc}")) for cc in ("us", "gb", "au", "ca", "de", "in", "br")] for r in G.itertuples()]))
    L.append(f"\nSource: `leaderboard_top_grossing.csv` ({len(G)} gym / strength registry apps with a grossing rank; the file also holds free and paid ranks). "
             "App Store feeds stop at rank 100; Google Play grossing lists returned 200 (US), 120 (GB), 105 (DE), 89 (BR), 68 (IN), 65 (AU) and 57 (CA) apps.\n")

    N = read("leaderboard_newcomers.csv")
    L.append("## Fastest-rising newcomers (first released since 1 January 2025)\n")
    for store, name, basis in (("app_store", "App Store", "US ratings"), ("google_play", "Google Play", "worldwide ratings")):
        for grp, gname in (("gym_strength", "gym / strength"), ("massmarket", "mass-market home workout")):
            x = N[(N.store == store) & (N.group == grp)]
            L.append(f"### {name}, {gname} ({basis} per month of life)\n")
            L.append(table(["#", "App", "Developer", "Store segment", "Released", "Months live", "Ratings", "Per month", "Avg", "Installs", "Best free", "Best grossing",
                            "Other store: ratings", "Other store status"],
                           [[r.rank, r.app, r.developer, r.store_segment, r.released, r.months_live, c(r.ratings), c(r.ratings_per_month), d(str(r.avg_rating)[:4]),
                             c(r.installs), d(r.best_free_rank), d(r.best_grossing_rank), c(r.other_store_ratings), r.other_store_status.replace("_", " ")]
                            for r in x.itertuples()]))
            L.append("")
    L.append("Source: `leaderboard_newcomers.csv`, built from the full store universes (all tiers). Months of life run from the release date on that store "
             "to 11 December 2026, with a floor of one month. Apps outside the registry carry the store's own segment label and were not matched across stores.\n")
    with open(os.path.join(OUT, "leaderboards.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(L))
    print("wrote cross_store/leaderboards.md", sum(len(x.split()) for x in L), "words")


if __name__ == "__main__":
    main()
