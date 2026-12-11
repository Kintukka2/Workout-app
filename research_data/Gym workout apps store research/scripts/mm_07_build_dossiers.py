#!/usr/bin/env python3
"""Assemble DATA/profiles/massmarket_publishers_dossiers.md.

Tables are generated from the files written by mm_04 / mm_05 / mm_06 (store-reported, 11 Dec 2026);
the narrative per publisher is hand-written in mm_dossier_text.py from the sources linked in the text.
"""
import csv
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mm_config import DATA_DIR, GYM_KEYWORDS, GYM_STRICT, OUT_DIR  # noqa: E402
from mm_dossier_text import A_ORDER, A_TEXT, B_TEXT, HEADER, MACHINE, OTHER_TIER1_INTRO, FOOTER  # noqa: E402


def read(rel):
    with open(os.path.join(DATA_DIR, rel), newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


gp_port = read("profiles/massmarket_portfolio_google_play.csv")
ios_port = read("profiles/massmarket_portfolio_app_store.csv")
summary = read("profiles/massmarket_portfolio_summary.csv")
comp = read("profiles/massmarket_publishers_comparison.csv")
kw_top = read("profiles/massmarket_gym_keyword_top10.csv")
kw_sum = read("profiles/massmarket_gym_keyword_summary.csv")
feats = read("profiles/massmarket_gym_feature_claims.csv")
ios_uni = read("ios/ios_universe.csv")
gp_uni = read("android/gp_universe.csv")


def n(x, d=0):
    try:
        return int(float(str(x).replace(",", "")))
    except Exception:  # noqa
        return d


def fm(x):
    v = n(x, None)
    if v is None:
        return str(x) if x not in (None, "") else "–"
    if v >= 1_000_000_000:
        return "%.2fB" % (v / 1e9)
    if v >= 1_000_000:
        return "%.1fM" % (v / 1e6)
    if v >= 10_000:
        return "%.0fK" % (v / 1e3)
    if v >= 1_000:
        return "%.1fK" % (v / 1e3)
    return str(v)


def pct(x):
    try:
        return "%.1f%%" % (float(x) * 100)
    except Exception:  # noqa
        return "–"


def md_table(cols, rows):
    out = ["| " + " | ".join(cols) + " |", "|" + "|".join("---" for _ in cols) + "|"]
    for r in rows:
        out.append("| " + " | ".join(str(c).replace("|", "/") if c not in (None, "") else "–" for c in r) + " |")
    return "\n".join(out)


def gp_table(keys, limit=12):
    rows = [r for r in gp_port if r["publisher_key"] in keys]
    rows.sort(key=lambda r: -n(r["max_installs"]))
    body = [[r["title"][:44], r["developer"][:22], r["genre"][:16], fm(r["max_installs"]), fm(r["ratings"]), r["score"],
             pct(r["hist_1_share"]) if r["hist_1_share"] else "–", "yes" if r["ad_supported"] == "True" else "no",
             (r["iap_range"].replace(" per item", "") or "none"), r["released"][-4:], r["updated"]] for r in rows[:limit]]
    more = "" if len(rows) <= limit else "\n\n(%d more apps in `massmarket_portfolio_google_play.csv`.)" % (len(rows) - limit)
    return md_table(["Play app", "Account", "Genre", "Max installs", "Ratings", "Score", "1★", "Ads", "IAP range (USD)", "Released", "Updated"], body) + more


def ios_table(keys, limit=12):
    rows = [r for r in ios_port if r["publisher_key"] in keys]
    rows.sort(key=lambda r: -n(r["us_rating_count"]))
    body = [[r["name"][:44], r["developer"][:20], r["primary_genre"][:16], fm(r["us_rating_count"]), r["us_rating"],
             r["release_date"][:7], r["current_version_date"], r["language_count"],
             (r["us_hf_free_rank"] or "–") + " / " + (r["us_hf_grossing_rank"] or "–"), r["kw_top10_us_core_gym"] or "–"] for r in rows[:limit]]
    more = "" if len(rows) <= limit else "\n\n(%d more apps in `massmarket_portfolio_app_store.csv`.)" % (len(rows) - limit)
    return md_table(["App Store app", "Account", "Genre", "US ratings", "US rating", "Released", "Last update", "Languages",
                     "US H&F free / grossing rank", "Gym keywords in US top 10"], body) + more


def summary_lines(keys):
    out = []
    for r in summary:
        if r["publisher_key"] not in keys:
            continue
        if r["store"] == "google_play":
            out.append("- Google Play account **%s** (%s): %s apps, %s in Health & Fitness; %s max installs in total (%s in Health & Fitness); "
                       "%s ratings; %s apps at 100M+, %s at 10M+, %s at 1M+; %s contain ads, %s offer IAP; %s updated in the last 90 days; "
                       "%s released in 2025–26. [SR]" % (
                           r["developer_account"], r["developer_country"] or "country not shown", r["apps_listed"], r["apps_health_fitness"],
                           fm(r["sum_max_installs"]), fm(r["sum_max_installs_health_fitness"]), fm(r["sum_ratings"]), r["apps_100m_plus"],
                           r["apps_10m_plus"], r["apps_1m_plus"], r["apps_ad_supported"], r["apps_with_iap"], r["apps_updated_90d"],
                           r["apps_released_2025_26"]))
        else:
            out.append("- App Store account **%s**: %s apps, %s in Health & Fitness; %s US ratings in total (%s in Health & Fitness); "
                       "%s apps with 100K+ US ratings, %s with 10K+; %s updated in the last 90 days; %s released in 2025–26; "
                       "median %s listing languages. [SR]" % (
                           r["developer_account"], r["apps_listed"], r["apps_health_fitness"], fm(r["sum_us_ratings"]),
                           fm(r["sum_us_ratings_health_fitness"]), r["apps_100k_plus_ratings"], r["apps_10k_plus_ratings"],
                           r["apps_updated_90d"], r["apps_released_2025_26"], r["median_language_count"]))
    return "\n".join(out)


def flagship_table(keys, lst=None):
    rows = [r for r in comp if r["publisher_key"] in keys and (lst is None or r["list"] == lst)]
    body = []
    for r in rows:
        body.append([
            r["flagship_app"][:52],
            (fm(r["ios_us_rating_count"]) if n(r["ios_us_rating_count"], None) is not None else (r["ios_us_rating_count"][:28] or "–")) + " / " + (r["ios_us_rating"][:4] or "–"),
            pct(r["ios_one_star_share"]) if r["ios_one_star_share"] else "–",
            fm(r["gp_max_installs"]) + " / " + fm(r["gp_ratings"]) + " / " + (r["gp_score"] or "–") if r["gp_max_installs"] else "–",
            pct(r["gp_one_star_share"]) if r["gp_one_star_share"] else "–",
            {"True": "yes", "False": "no"}.get(r["gp_ad_supported"], "–"),
            r["ios_releases_last_365d"] or "–", r["ios_language_count"] or "–",
            (r["ios_us_hf_free_rank"] or "–") + " / " + (r["ios_us_hf_grossing_rank"] or "–"),
            (r["gp_us_hf_free_rank"] or "–") + " / " + (r["gp_us_hf_grossing_rank"] or "–"),
            (r["ios_gym_keywords_top10_us"] or "–") + " (" + (r["ios_strict_gym_keywords_top10_us"] or "–") + ")",
            (r["gp_gym_keywords_top10_us"] or "–") + " (" + (r["gp_strict_gym_keywords_top10_us"] or "–") + ")",
        ])
    return md_table(["Flagship", "iOS US ratings / rating", "iOS 1★", "Play installs / ratings / score", "Play 1★", "Play ads",
                     "iOS releases, 365 d", "iOS languages", "iOS US H&F free / grossing", "Play US H&F free / grossing",
                     "iOS gym kw top 10 (strict)", "Play gym kw top 10 (strict)"], body)


def iap_lines(keys):
    out = []
    for r in comp:
        if r["publisher_key"] in keys and r["ios_iap_list"]:
            out.append("- %s — App Store in-app purchases shown (US, 11 Dec 2026): %s. [SR]" % (r["flagship_app"][:60], r["ios_iap_list"]))
    return "\n".join(out)


# ---------------------------------------------------------------------------------------------
# segment and keyword statistics (computed here so the text can quote exact figures)
# ---------------------------------------------------------------------------------------------
A_KEYS = {"leap", "welltech", "betterme", "amo", "enerjoy", "fitness22", "nextvision", "fastbuilder", "perigee",
          "bendingspoons", "fitify", "vgfit", "simple", "simpledesign", "ezhealth"}


def kw_stats(store, country):
    sub = [r for r in kw_top if r["store"] == store and r["country"] == country]
    core = [r for r in sub if r["dataset_segment"] == "massmarket_home_workout" or r["publisher_key"] in A_KEYS]
    wide = [r for r in sub if r["massmarket"] == "True"]
    strict = [r for r in sub if r["strict_gym_keyword"] == "True"]
    core_s = [r for r in core if r["strict_gym_keyword"] == "True"]
    r1 = [r for r in sub if r["rank"] == "1"]
    r1c = [r for r in core if r["rank"] == "1"]
    return dict(slots=len(sub), core=len(core), wide=len(wide), strict=len(strict), core_strict=len(core_s), r1=len(r1), r1core=len(r1c),
                r1list="; ".join("%s → %s" % (r["keyword"], r["app"][:34]) for r in r1c))


def kw_holder_table(store, country="us", min_strict=1):
    rows = [r for r in kw_sum if r["store"] == store and r["country"] == country and r["massmarket"] == "True"
            and n(r["strict_gym_keywords_top10"]) >= min_strict]
    rows.sort(key=lambda r: (-n(r["gym_keywords_top10"]), r["app"]))
    body = [[r["app"][:40], r["developer"][:24], r["gym_keywords_top10"], r["strict_gym_keywords_top10"], r["gym_keywords_rank1"],
             r["keywords"].replace("#", " #")] for r in rows]
    return md_table(["App", "Developer", "Gym kw in top 10 (of 41)", "Strict gym kw (of 27)", "Rank 1", "Keywords and ranks"], body)


def leaders_table(store, country="us", limit=14):
    rows = [r for r in kw_sum if r["store"] == store and r["country"] == country]
    rows.sort(key=lambda r: -n(r["gym_keywords_top10"]))
    body = [[r["app"][:40], r["developer"][:22], r["dataset_segment"], "yes" if r["massmarket"] == "True" else "no", r["gym_keywords_top10"],
             r["strict_gym_keywords_top10"], r["gym_keywords_top3"], r["gym_keywords_rank1"]] for r in rows[:limit]]
    return md_table(["App", "Developer", "Dataset segment", "Mass-market set", "Gym kw top 10", "Strict", "Top 3", "Rank 1"], body)


def feature_table():
    names = [("logs_sets_reps_weight", "Logs sets/reps/weight"), ("custom_routines", "Custom routines"), ("custom_exercises", "Custom exercises"),
             ("progress_charts_prs", "Charts / PRs / 1RM"), ("rest_timer", "Rest timer"), ("supersets_warmup_dropsets", "Supersets / drop sets"),
             ("plate_calculator", "Plate calc."), ("progressive_overload_auto_weights", "Auto weights / overload"), ("watch_app", "Watch"),
             ("ai_personalised_plan", "Personalised plan"), ("weight_loss_or_meals", "Weight loss / meals"), ("soft_modalities", "Yoga / tai chi / pilates")]
    body = []
    for r in feats:
        body.append([r["app"][:46], "iOS" if r["store"] == "app_store" else "Play", r["gym_tool_score_0_8"]] + [("●" if r[k] == "1" else "·") for k, _ in names]
                    + [r["exercise_count_claim"][:14] or "–"])
    return md_table(["App", "Store", "Gym-tool claims (0–8)"] + [t for _, t in names] + ["Exercise count claimed"], body)


def other_tier1_table():
    rows = [r for r in comp if r["publisher_key"] in ("other_tier1", "ezhealth", "simpledesign", "luni", "extramile", "fitcraft") or
            r["flagship_app"].startswith(("Butt Workout", "Home Fitness for Weight Loss", "7 Minute Workout"))]
    body = []
    for r in rows:
        body.append([r["flagship_app"][:54], r["gp_developer_country"] or "–",
                     (fm(r["ios_us_rating_count"]) + " / " + r["ios_us_rating"][:4]) if r["ios_us_rating_count"] else "–",
                     (fm(r["gp_max_installs"]) + " / " + fm(r["gp_ratings"]) + " / " + (r["gp_score"] or "–")) if r["gp_max_installs"] else "–",
                     {"True": "yes", "False": "no"}.get(r["gp_ad_supported"], "–"), r["gp_iap_range"].replace(" per item", "") or ("none" if r["gp_offers_iap"] == "False" else "–"),
                     r["gp_released"] or r["ios_release_date"], r["gp_last_update"] or r["ios_last_update"],
                     (r["gp_us_hf_free_rank"] or "–") + " / " + (r["gp_us_hf_grossing_rank"] or "–"), r["gp_best_hf_free"] or "–"])
    return md_table(["App (publisher)", "Play developer country", "iOS US ratings / rating", "Play installs / ratings / score", "Play ads", "Play IAP range",
                     "Released", "Last update", "Play US H&F free / grossing", "Best Play H&F free rank"], body)


def main():
    ks = {(s, c): kw_stats(s, c) for s in ("app_store", "google_play") for c in ("us", "gb", "au")}
    mm_ios = [r for r in ios_uni if r["segment"] == "massmarket_home_workout"]
    mm_gp = [r for r in gp_uni if r["segment"] == "massmarket_home_workout"]
    ctx = dict(
        ios_mm_apps=len(mm_ios), ios_mm_ratings=fm(sum(n(r["us_rating_count"]) for r in mm_ios)),
        gp_mm_apps=len(mm_gp), gp_mm_installs=fm(sum(n(r["max_installs"]) for r in mm_gp)),
        as_us=ks[("app_store", "us")], gp_us=ks[("google_play", "us")],
    )
    parts = [HEADER.format(**ctx), MACHINE]
    parts.append("## 3. Gym and strength keywords: who is in the top 10\n")
    parts.append("Keyword set: the 41 \"core gym\" keywords of the iOS harvest (`CORE_GYM` in `scripts/ios_common.py`), applied to both stores; "
                 "the 27-keyword \"strict\" subset drops generic terms such as \"workout\", \"workout app\", \"fitness coach\" and the AI terms "
                 "(lists in `scripts/mm_config.py`). \"Mass-market set\" = apps the datasets classify as `massmarket_home_workout` plus every app of a "
                 "publisher profiled here; the \"core\" count leaves out the AI planners on the B list (BodBot, Muscle Monster) and other B-list brands. "
                 "Ranks are logged-out store search results of 11 Dec 2026 (App Store: iTunes search ordering in the project dataset; Google Play: web search, 30 results at most). "
                 "All counts are own calculations from `massmarket_gym_keyword_top10.csv`.\n")
    rows = []
    for (s, c), v in ks.items():
        rows.append(["App Store" if s == "app_store" else "Google Play", c.upper(), v["slots"], "%d (%.1f%%)" % (v["core"], 100 * v["core"] / v["slots"]),
                     "%d (%.1f%%)" % (v["wide"], 100 * v["wide"] / v["slots"]), "%d of %d (%.1f%%)" % (v["core_strict"], v["strict"], 100 * v["core_strict"] / max(1, v["strict"])),
                     "%d of %d" % (v["r1core"], v["r1"])])
    parts.append(md_table(["Store", "Country", "Top-10 slots, 41 keywords", "Held by core mass-market set", "Held by wide set (incl. B-list AI planners)",
                           "Core set on the 27 strict keywords", "Rank-1 positions held by core set"], rows))
    parts.append("\nRank-1 positions of the core set in the US: App Store — %s. Google Play — %s.\n" % (ks[("app_store", "us")]["r1list"], ks[("google_play", "us")]["r1list"]))
    parts.append("### 3.1 Most visible apps on the 41 gym keywords, US (all segments)\n\n**App Store**\n\n" + leaders_table("app_store") + "\n\n**Google Play**\n\n" + leaders_table("google_play") + "\n")
    parts.append("### 3.2 Mass-market apps with at least one strict gym keyword in the US top 10\n\n**App Store**\n\n" + kw_holder_table("app_store") + "\n\n**Google Play**\n\n" + kw_holder_table("google_play") + "\n")
    parts.append("### 3.3 What the listings say a gym user gets (claim scan of store descriptions)\n\n"
                 "Keyword scan of App Store and Google Play description text (script `mm_05_feature_scan.py`). A dot means the description does not mention the feature; "
                 "it is not proof that the app lacks it. Hevy, Strong and Fitbod are the baseline.\n\n" + feature_table() + "\n")
    parts.append("## 4. Deep profiles (A list)\n")
    for key in A_ORDER:
        t = A_TEXT[key]
        keys = t.get("keys", [key])
        parts.append("### 4.%d %s\n" % (A_ORDER.index(key) + 1, t["title"]))
        parts.append(t["identity"].strip() + "\n")
        parts.append("**Store portfolio (developer pages, US storefront, 11 Dec 2026)**\n\n" + summary_lines(keys) + "\n")
        gp_rows = [r for r in gp_port if r["publisher_key"] in keys]
        if gp_rows:
            parts.append(gp_table(keys, t.get("gp_limit", 10)) + "\n")
        ios_rows = [r for r in ios_port if r["publisher_key"] in keys]
        if ios_rows:
            parts.append(ios_table(keys, t.get("ios_limit", 10)) + "\n")
        parts.append("**Flagships**\n\n" + flagship_table(t.get("flag_keys", [key]), "A") + "\n")
        il = iap_lines(t.get("flag_keys", [key]))
        if il:
            parts.append(il + "\n")
        parts.append(t["body"].strip() + "\n")
    parts.append("## 5. Brief profiles (B list)\n")
    parts.append(flagship_table({"dailyworkouts", "sworkit", "downdog", "sevenmin", "organic", "verv", "getfit", "luvu", "musclemonster", "bodbot"}, "B") + "\n")
    parts.append(B_TEXT.strip() + "\n")
    parts.append("## 6. Other tier-1 mass-market apps in the universes\n")
    parts.append(OTHER_TIER1_INTRO.strip() + "\n\n" + other_tier1_table() + "\n")
    parts.append(FOOTER.strip() + "\n")
    text = "\n".join(parts)
    os.makedirs(OUT_DIR, exist_ok=True)
    path = os.path.join(OUT_DIR, "massmarket_publishers_dossiers.md")
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)
    print("wrote", path, len(text.split()), "words")
    for k, v in ks.items():
        print(k, v["slots"], v["core"], v["wide"], v["strict"], v["core_strict"], v["r1core"], v["r1"])
    print("US r1 core: AS:", ks[("app_store", "us")]["r1list"])
    print("US r1 core: GP:", ks[("google_play", "us")]["r1list"])


if __name__ == "__main__":
    main()
