#!/usr/bin/env python3
"""Cross-app cuts quoted in the notes (long format): ../reviews/ai_coaching/cross_cuts_ai_coaching.csv

cut names
  low_star_mix        share of 1-2 star reviews that carry a money / reliability / workout-quality / support tag
  ai_by_year          AI-planner reviews of 15+ words: share that mention AI, their mean rating, share with a distrust phrase
  ai_by_app           AI mentions per app: count, share of the app's reviews, mean rating, praise and distrust counts
  ai_vs_rest          mean rating of AI-mentioning reviews against other 15+ word reviews (AI planners)
  watch_by_app        watch mentions per app and store, with problem / praise phrase counts
  platform_basics     newest-first US feeds of the 16 apps on both stores: length and star mix per store
  platform_12m        last-12-month mean of text reviews per app and store (newest-first feed, n >= 10)
  parity_complaints   Google Play reviews with an iOS-parity complaint phrase, per app
  price_points        dollar amounts quoted in reviews since 2025-01-01, per app (amount, count)
  near_duplicates     long (150+ characters) review texts that appear twice for the same app

Tags are keyword patterns (reviews_ai_coaching_common.py); "money" = pricing_paywall or billing_cancel_refund theme,
or a paywall-before-value / trial-billing / price-too-high signal; "reliability" = bugs_crashes, data_loss_sync,
account_login or performance_battery theme; "workout_quality" = too easy, too hard, repetitive, wrong weights,
ignores equipment or AI-distrust signal; "support" = customer_support theme.
"""
import collections
import csv
import datetime as dt
import os
import re
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reviews_ai_coaching_common import OUT_DIR, SIGNAL_RX, SIGNAL_STORE, THEME_RX, TODAY, load_config, load_corpus  # noqa: E402

D365 = TODAY - dt.timedelta(days=365)
PRICE_RX = re.compile(r"\$\s?(\d{1,3}(?:[.,]\d{2})?)")
PARITY_RX = re.compile(
    r"\b(ios|iphone|apple) (version|app|users|counterpart)\b|compared to (the )?(ios|iphone|apple)"
    r"|\bandroid (version|app|users?)\b[^.!?]{0,60}\b(lack|missing|behind|afterthought|worse|inferior|not as|doesn|don't|less|fewer|buggy|broken|neglect|underdeveloped)"
    r"|afterthought|\bparity\b|favou?r (apple|ios|iphone)", re.I)


def main():
    cfg = load_config()
    apps = [a["app"] for a in cfg["apps"]]
    rows = load_corpus()
    for r in rows:
        r["themes"] = {k for k, rx in THEME_RX.items() if rx.search(r["full"])}
        r["signals"] = {k for k, rx in SIGNAL_RX.items() if not (k in SIGNAL_STORE and SIGNAL_STORE[k] != r["store"]) and rx.search(r["full"])}
    out = []

    def add(cut, scope, store, metric, value, n=""):
        out.append({"cut": cut, "scope": scope, "store": store, "metric": metric, "value": value, "n": n})

    def money(r):
        return bool(r["themes"] & {"pricing_paywall", "billing_cancel_refund"} or r["signals"] & {"paywall_before_value", "trial_billing_dispute", "price_too_high"})

    def reliab(r):
        return bool(r["themes"] & {"bugs_crashes", "data_loss_sync", "account_login", "performance_battery"})

    def wq(r):
        return bool(r["signals"] & {"workout_too_easy", "workout_too_hard", "repetitive_same_exercises", "wrong_weights_reps", "ignores_equipment", "ai_distrust"})

    def support(r):
        return "customer_support" in r["themes"]

    # ---- low_star_mix
    scopes = [("all", lambda r: True)] + [(g, (lambda g: lambda r: r["group"] == g)(g)) for g in ("ai_planner", "human_coaching", "content_classes")]
    for name, f in scopes:
        for store in ("both", "app_store", "google_play"):
            low = [r for r in rows if f(r) and r["rating"] <= 2 and (store == "both" or r["store"] == store)]
            if not low:
                continue
            n = len(low)
            add("low_star_mix", name, store, "money_pct", round(100 * sum(map(money, low)) / n, 1), n)
            add("low_star_mix", name, store, "reliability_pct", round(100 * sum(map(reliab, low)) / n, 1), n)
            add("low_star_mix", name, store, "workout_quality_pct", round(100 * sum(map(wq, low)) / n, 1), n)
            add("low_star_mix", name, store, "support_pct", round(100 * sum(map(support, low)) / n, 1), n)
            add("low_star_mix", name, store, "money_without_reliability_or_quality_pct",
                round(100 * sum(1 for r in low if money(r) and not reliab(r) and not wq(r)) / n, 1), n)
            add("low_star_mix", name, store, "none_of_these_pct",
                round(100 * sum(1 for r in low if not (money(r) or reliab(r) or wq(r) or support(r))) / n, 1), n)

    # ---- AI cuts
    planners = [r for r in rows if r["group"] == "ai_planner"]
    by_year = collections.defaultdict(list)
    for r in planners:
        if r["words"] >= 15:
            by_year[r["d"].year].append(r)
    for y in sorted(by_year):
        rs = by_year[y]
        ai = [r for r in rs if "ai_mentioned" in r["signals"]]
        if len(rs) >= 100 and ai:
            add("ai_by_year", "ai_planner", "both", f"{y}_ai_mention_pct", round(100 * len(ai) / len(rs), 1), len(rs))
            add("ai_by_year", "ai_planner", "both", f"{y}_mean_rating_of_ai_mentions", round(statistics.mean(r["rating"] for r in ai), 2), len(ai))
            add("ai_by_year", "ai_planner", "both", f"{y}_distrust_pct_of_ai_mentions", round(100 * sum(1 for r in ai if "ai_distrust" in r["signals"]) / len(ai), 1), len(ai))
    ai = [r for r in planners if "ai_mentioned" in r["signals"]]
    rest = [r for r in planners if "ai_mentioned" not in r["signals"] and r["words"] >= 15]
    add("ai_vs_rest", "ai_planner", "both", "mean_rating_ai_mentions", round(statistics.mean(r["rating"] for r in ai), 2), len(ai))
    add("ai_vs_rest", "ai_planner", "both", "mean_rating_other_15plus_words", round(statistics.mean(r["rating"] for r in rest), 2), len(rest))
    add("ai_vs_rest", "ai_planner", "both", "low_star_pct_ai_mentions", round(100 * sum(1 for r in ai if r["rating"] <= 2) / len(ai), 1), len(ai))
    for app in apps:
        rs = [r for r in rows if r["app"] == app]
        a = [r for r in rs if "ai_mentioned" in r["signals"]]
        if a:
            add("ai_by_app", app, "both", "ai_mentions", len(a), len(rs))
            add("ai_by_app", app, "both", "ai_mention_pct", round(100 * len(a) / len(rs), 1), len(rs))
            add("ai_by_app", app, "both", "mean_rating_ai_mentions", round(statistics.mean(r["rating"] for r in a), 2), len(a))
            add("ai_by_app", app, "both", "ai_praised", sum(1 for r in a if "ai_praised" in r["signals"]), len(a))
            add("ai_by_app", app, "both", "ai_distrust", sum(1 for r in a if "ai_distrust" in r["signals"]), len(a))

    # ---- watch
    for scope in apps + ["ALL"]:
        for store, sig in (("app_store", "apple_watch"), ("google_play", "wear_os_android_watch")):
            rs = [r for r in rows if r["store"] == store and (scope == "ALL" or r["app"] == scope)]
            if not rs:
                continue
            w = [r for r in rs if sig in r["signals"]]
            add("watch_by_app", scope, store, "watch_mentions", len(w), len(rs))
            add("watch_by_app", scope, store, "watch_mention_pct", round(100 * len(w) / len(rs), 1), len(rs))
            add("watch_by_app", scope, store, "with_problem_phrase", sum(1 for r in w if "watch_pain" in r["signals"]), len(w))
            add("watch_by_app", scope, store, "with_praise_phrase", sum(1 for r in w if "watch_praise" in r["signals"]), len(w))
            if w:
                add("watch_by_app", scope, store, "mean_rating_watch_mentions", round(statistics.mean(r["rating"] for r in w), 2), len(w))

    # ---- platform comparison
    both = [a["app"] for a in cfg["apps"] if a.get("ios_id") and a.get("gp_id") and a["app"] not in ("FitnessAI", "Pro Gym Workout")]
    for store in ("app_store", "google_play"):
        rs = [r for r in rows if r["store"] == store and r["country"] == "us" and r["app"] in both and "recent" in r["feeds"]]
        n = len(rs)
        add("platform_basics", "16 apps on both stores", store, "mean_rating", round(statistics.mean(r["rating"] for r in rs), 2), n)
        add("platform_basics", "16 apps on both stores", store, "median_words", statistics.median(r["words"] for r in rs), n)
        add("platform_basics", "16 apps on both stores", store, "pct_5_words_or_fewer", round(100 * sum(1 for r in rs if r["words"] <= 5) / n, 1), n)
        add("platform_basics", "16 apps on both stores", store, "pct_50_words_or_more", round(100 * sum(1 for r in rs if r["words"] >= 50) / n, 1), n)
        add("platform_basics", "16 apps on both stores", store, "pct_1_2_star", round(100 * sum(1 for r in rs if r["rating"] <= 2) / n, 1), n)
        add("platform_basics", "16 apps on both stores", store, "pct_5_star", round(100 * sum(1 for r in rs if r["rating"] == 5) / n, 1), n)
        for app in apps:
            a = [r for r in rows if r["store"] == store and r["country"] == "us" and r["app"] == app and "recent" in r["feeds"] and r["d"] >= D365]
            if len(a) >= 10:
                add("platform_12m", app, store, "mean_rating_last_12m_text_reviews", round(statistics.mean(r["rating"] for r in a), 2), len(a))
    c = collections.Counter(r["app"] for r in rows if r["store"] == "google_play" and PARITY_RX.search(r["full"]))
    for app, n in c.most_common():
        add("parity_complaints", app, "google_play", "reviews_with_ios_parity_phrase", n)
    add("parity_complaints", "ALL", "google_play", "reviews_with_ios_parity_phrase", sum(c.values()))

    # ---- price points
    for app in apps:
        cnt = collections.Counter()
        for r in rows:
            if r["app"] == app and r["d"] >= dt.date(2025, 1, 1):
                for m in set(PRICE_RX.findall(r["full"])):
                    cnt[m.replace(",", ".")] += 1
        for amount, n in sorted(cnt.items(), key=lambda kv: (-kv[1], float(kv[0])))[:8]:
            add("price_points", app, "both", f"${amount}", n)

    # ---- near duplicates
    c = collections.defaultdict(list)
    for r in rows:
        t = re.sub(r"[^a-z0-9 ]", "", re.sub(r"\s+", " ", r["text"].strip().lower()))
        if len(t) >= 150:
            c[(r["app"], t[:120])].append(r)
    for (app, t), v in c.items():
        if len(v) >= 2:
            add("near_duplicates", app, v[0]["store"], "; ".join(f"{x['date'][:10]} {x['rating']}*" for x in v) + " | " + t[:60], len(v))

    path = os.path.join(OUT_DIR, "cross_cuts_ai_coaching.csv")
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["cut", "scope", "store", "metric", "value", "n"])
        w.writeheader()
        w.writerows(out)
    print(f"wrote {len(out)} rows -> {path}")


if __name__ == "__main__":
    main()
