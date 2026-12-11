#!/usr/bin/env python3
"""Profiles (programs / coaching / creator / brand apps): build the one-row-per-app comparison table.

Merges
  profiles/programs_coaching_store_facts.csv        (store-reported numbers from the project datasets)
  profiles/programs_coaching_appstore_listing.csv   (App Store page facts: platforms, Watch app, release cadence)
  profiles/programs_coaching_profile_facts.json     (hand-curated qualitative facts with evidence labels)
into
  profiles/programs_coaching_comparison.csv

Usage: python3 profiles_pc_build_comparison.py
"""
import csv
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(os.path.dirname(HERE), "profiles")


def read(path):
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def main():
    store = read(os.path.join(P, "programs_coaching_store_facts.csv"))
    listing = {r["key"]: r for r in read(os.path.join(P, "programs_coaching_appstore_listing.csv")) if r["storefront"] == "us"}
    facts = json.load(open(os.path.join(P, "programs_coaching_profile_facts.json"), encoding="utf-8"))

    cols = [
        ("key", "key"), ("list", "list (A deep, B brief, X added)"), ("app", "app"), ("map_bucket", "positioning_map_bucket"),
        ("owner", "owner"), ("hq", "hq"), ("founded", "founded"), ("platforms", "platforms"),
        ("positioning", "positioning_as_stated"), ("content_model", "content_and_coaching_model"),
        ("content_cadence", "new_content_cadence"), ("gym_share", "gym_strength_vs_home"),
        ("logs_weights_reps", "logs_weights_and_reps"), ("history", "shows_history"),
        ("progression_targets", "progression_targets"), ("exercise_swaps", "exercise_swaps"),
        ("apple_watch_app", "apple_watch_app_on_listing (store-reported)"),
        ("free_tier", "free_tier"), ("trial", "trial"), ("us_monthly", "us_monthly_usd"), ("us_annual", "us_annual_usd"),
        ("au_monthly", "au_monthly_aud"), ("au_annual", "au_annual_aud"), ("other_tiers", "other_tiers"), ("paywall", "paywall_position"),
        ("ios_us_rating_count", "ios_us_rating_count (store, 11 Dec 2026)"), ("ios_us_rating", "ios_us_rating"),
        ("ios_rating_count_au", "ios_au_rating_count"), ("ios_rating_count_gb", "ios_gb_rating_count"),
        ("gp_max_installs", "google_play_installs (store, 11 Dec 2026)"), ("gp_ratings", "google_play_ratings"), ("gp_score", "google_play_score"),
        ("ios_us_hf_free", "ios_us_hf_top_free_rank"), ("ios_us_hf_grossing", "ios_us_hf_top_grossing_rank"),
        ("ios_au_hf_grossing", "ios_au_hf_top_grossing_rank"), ("ios_gb_hf_grossing", "ios_gb_hf_top_grossing_rank"),
        ("gp_us_hf_grossing", "google_play_us_hf_top_grossing_rank"), ("gp_au_hf_grossing", "google_play_au_hf_top_grossing_rank"),
        ("ios_kw_top10_us", "ios_us_keywords_in_top10_of_67"), ("gp_kw_top10_us", "google_play_us_keywords_in_top10_of_67"),
        ("ios_release_date", "ios_release_date"), ("ios_last_update", "ios_last_update"), ("releases_last_365d", "ios_releases_last_365_days"),
        ("editors_choice_badge", "app_store_editors_choice"),
        ("scale_company", "company_stated_scale"), ("scale_third_party", "third_party_estimates"),
        ("funding_financials", "funding_or_financials"), ("growth", "growth_channels"),
        ("recent_changes", "recent_changes_2025_2026"), ("momentum", "momentum"),
        ("strength", "main_strength"), ("weakness", "main_weakness"), ("lesson", "threat_or_lesson"),
        ("ios_store_url", "app_store_url"), ("gp_store_url", "google_play_url"),
    ]
    out = os.path.join(P, "programs_coaching_comparison.csv")
    missing = []
    with open(out, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow([c[1] for c in cols])
        for s in store:
            k = s["key"]
            fct = facts.get(k)
            if fct is None:
                missing.append(k)
                fct = {}
            lst = listing.get(k, {})
            row = []
            for src, _ in cols:
                if src in fct:
                    v = fct[src]
                elif src in ("apple_watch_app", "editors_choice_badge", "releases_last_365d"):
                    v = lst.get(src, "")
                    if src in ("apple_watch_app", "editors_choice_badge") and v != "":
                        v = "yes" if v == "1" else "no"
                else:
                    v = s.get(src, "")
                row.append(v)
            w.writerow(row)
    print("wrote", out, len(store), "rows;", "no profile facts for:", missing)


if __name__ == "__main__":
    main()
