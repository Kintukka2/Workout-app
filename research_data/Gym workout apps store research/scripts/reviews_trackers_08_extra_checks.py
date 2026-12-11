#!/usr/bin/env python3
"""Extra scripted checks behind notes 14 (strength-tracker reviews, collected 11 December 2026):
incident dating by month, watch statistics, price points named by reviewers, review-prompt
mentions, language mix and a few counts quoted in the notes.

Reads  ../reviews/trackers/reviews_trackers.jsonl.gz
Writes ../reviews/trackers/
  incident_checks_trackers.csv   keyword hits per month for named incidents (hits / reviews that month)
  watch_stats_trackers.csv       watch mentions, problems and praise per app and store; co-occurring issue words
  price_points_trackers.csv      money amounts named in reviews, per app
  prompt_mentions_trackers.csv   reviews that mention being asked to rate / review (with a short context)
  segment_checks_trackers.csv    long-format odds and ends (language mix, AI-assistant mentions, parity)

All counts are keyword / pattern counts on the US storefront (App Store US + Google Play us/en).
Monthly incident counts use the recency samples only.  Nothing here is a sentiment model.
"""
import collections
import csv
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reviews_trackers_lib import APP_ORDER, COMP_RX, OUT_DIR, SIGNAL_RX, load_corpus, tag_signals  # noqa: E402


def mean(xs):
    xs = list(xs)
    return round(sum(xs) / len(xs), 2) if xs else ""


def write(name, rows):
    path = os.path.join(OUT_DIR, name)
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {len(rows):5d} rows -> {path}")


SUB = r"not free|free trial|\btrial\b|subscri|pay ?wall|charged|refund|questionnaire|sign ?up"
INCIDENTS = [
    # (check name, app, regex, first month, low-star only)
    ("stronglifts_lifetime_or_subscription", "StrongLifts 5x5", r"lifetime|power ?pack|one[- ]time|already (paid|purchased|bought)|subscription", "2025-01", False),
    ("hevy_health_data_consent", "Hevy", r"\bconsent\b|health data|\bPHI\b|data[- ]sharing|share (all of )?(your|my) (health )?data|data processing|privacy (policy|notice)|sensitive (health )?data|agree(ing)? to (share|the new|their)|data collection|opt[- ]out", "2026-06", False),
    ("hevy_ai_assistant_mentions", "Hevy", COMP_RX["ChatGPT / AI chatbot"].pattern, "2025-10", False),
    ("liftoff_trial_charge_low_star", "Liftoff", r"\btrial\b|charged|refund|\$ ?(79|80)|80 ?(dollars|bucks|€)|79\.99", "2025-01", True),
    ("lyfta_not_free_or_trial_low_star", "Lyfta", SUB, "2025-06", True),
    ("stronger_paywall_or_trial_low_star", "Stronger", SUB, "2025-01", True),
    ("symmetry_paywall_or_trial_low_star", "Symmetry", SUB, "2025-06", True),
    ("strong_update_account_data_low_star", "Strong", r"update|logged (me )?out|log ?in|sign(ed)? ?(in|out)|password|lost (all|my)|my (data|history|workouts) (is|are|was|were)? ?(gone|lost|deleted)|reset", "2024-10", True),
    ("jefit_update_or_ui_low_star", "JEFIT", r"update|new (ui|version|design|layout|interface)|redesign|used to|pop ?up|\bai\b", "2025-01", True),
    ("strengthlog_update_or_limit_low_star", "StrengthLog", r"update|new (ui|layout|design|interface)|limit|used to|old (ui|interface|layout)", "2025-06", True),
    ("bgstudio_ads_low_star", "Gym Workout Tracker & Fitness (BG.Studio)", r"\bad(d)?s?\b|advert\w*", "2026-07", True),
    ("boostcamp_paywall_low_star", "Boostcamp", r"pay ?wall|behind|pro\b|subscri|premium|used to be free|no longer", "2024-10", True),
    ("gymwp_paywall_or_free_version_low_star", "Gym WP", r"pay|premium|subscri|free version|locked", "2024-10", True),
]

ISSUES = {
    "sync": r"\bsync\w*",
    "disconnect_or_connection": r"disconnect\w*|connect(ion|ivity)|not connect\w*|lose[s]? connection|pair\w*",
    "needs_phone_nearby_or_standalone": r"without (my |the )?phone|standalone|independent\w*|phone (nearby|close|in (my|the) locker)|leave my phone|close to my phone|lte|cellular",
    "crash_or_freeze": r"crash\w*|freez\w*|froze",
    "heart_rate": r"heart[- ]?rate|\bhr\b",
    "lost_or_unsaved_workout": r"lost|didn'?t save|not sav\w+|not record\w*|disappear\w*|missing|gone",
    "timer_haptics_notifications": r"timer|vibrat\w+|haptic\w*|notif\w+",
    "asks_for_a_watch_app_or_support": r"\b(no|need\w*|wish|please|add|want\w*|would (love|like)|hop\w+|waiting)\b.{0,30}\b(watch|wear ?os|garmin)\b",
    "previous_values_or_history_on_watch": r"previous|last (weight|set|time|workout)|history",
    "start_or_edit_workout_on_watch": r"start (a |the |my )?workout|edit|add (an? )?exercise|reorder|custom",
    "calories_rings_health_app": r"calorie\w*|rings?\b|apple health|health app|fitness app|health connect|samsung health",
}
AMT = re.compile(r"(?:[$€£]\s?(\d{1,3}(?:[.,]\d{2})?)|\b(\d{1,3}(?:\.\d{2})?) ?(?:dollars|bucks|usd)\b)", re.I)
ES_PT = re.compile(r"\b(que|muy|para|pero|esta|est[aá]|con|los|las|una|por|m[aá]s|n[aã]o|muito|bom|[oó]timo|bueno|buena|mejor|gracias|aplicaci[oó]n|aplicativo|ejercicios?|treinos?|excelente|me encanta|recomiendo|obrigad[oa])\b", re.I)
PARITY = re.compile(r"\b(android|iphone|ios|apple) (version|app|users?|one|side)\b.{0,80}\b(better|worse|more|less|missing|lack\w*|behind|ahead|doesn'?t|features?|updates?|abandon\w*|same|parity|free|pay)\b|\b(on|for|with|has an?|have an?|my) (android|iphone|ios)\b.{0,60}\b(but|while|whereas|not|only|missing|lack\w*|doesn'?t|can'?t|free|pay|behind|ahead)\b.{0,40}\b(android|iphone|ios|apple)\b|\b(ios|iphone|android) (has|gets|got|have) (more|all|the|significantly)\b", re.I | re.S)


def main():
    rows = [r for r in load_corpus() if r["_full"] and r["country"] == "us"]
    core = [r for r in rows if r["_core"]]
    apps = sorted(APP_ORDER, key=APP_ORDER.get)

    # ---------------------------------------------------------------- incidents by month
    out = []
    for name, app, rx, first, low_only in INCIDENTS:
        rxc = re.compile(rx, re.I | re.S)
        for st in ("app_store", "google_play"):
            tot, hit, ratings = collections.Counter(), collections.Counter(), collections.defaultdict(list)
            for r in rows:
                if r["app"] != app or r["store"] != st or not r["_recent"]:
                    continue
                m = r["date"][:7]
                if m < first:
                    continue
                tot[m] += 1
                if (not low_only or r["rating"] <= 2) and rxc.search(r["_full"]):
                    hit[m] += 1
                    ratings[m].append(r["rating"])
            for m in sorted(tot):
                out.append({"check": name, "app": app, "store": st, "month": m, "hits": hit[m], "reviews_in_month": tot[m],
                            "share_pct": round(100 * hit[m] / tot[m], 1), "avg_rating_of_hits": mean(ratings[m]), "low_star_only": low_only})
    write("incident_checks_trackers.csv", out)

    # ---------------------------------------------------------------- watches
    out = []
    for a in apps + ["ALL APPS"]:
        for st in ("app_store", "google_play"):
            g = [r for r in core if (a == "ALL APPS" or r["app"] == a) and r["store"] == st]
            if not g:
                continue
            sig = [tag_signals(r["_full"]) for r in g]
            pick = lambda key: [r for r, t in zip(g, sig) if (t & key if isinstance(key, set) else key in t)]  # noqa: E731
            anyw = pick({"apple_watch", "wear_os_family", "garmin", "fitbit_whoop_other_bands", "watch_generic"})
            prob, praise = pick("watch_problem"), pick("watch_praise")
            row = {"app": a, "store": st, "n_reviews_core": len(g), "any_watch_mention": len(anyw), "any_watch_share_pct": round(100 * len(anyw) / len(g), 1),
                   "avg_rating_any_watch": mean(r["rating"] for r in anyw), "apple_watch": len(pick("apple_watch")), "wear_os_family": len(pick("wear_os_family")),
                   "garmin": len(pick("garmin")), "fitbit_whoop_other": len(pick("fitbit_whoop_other_bands")), "watch_problem": len(prob),
                   "watch_problem_share_pct": round(100 * len(prob) / len(g), 1), "avg_rating_watch_problem": mean(r["rating"] for r in prob), "watch_praise": len(praise)}
            for k, v in ISSUES.items():
                row["problem_with_" + k] = sum(1 for r in prob if re.search(v, r["_full"], re.I))
            out.append(row)
    write("watch_stats_trackers.csv", out)

    # ---------------------------------------------------------------- price points
    out = []
    for a in apps:
        g = [r for r in core if r["app"] == a]
        cnt, rat = collections.Counter(), collections.defaultdict(list)
        named = []
        for r in g:
            found = set()
            for m in AMT.finditer(r["_full"]):
                v = (m.group(1) or m.group(2)).replace(",", ".")
                try:
                    f = float(v)
                except ValueError:
                    continue
                if 0.99 <= f <= 400:
                    found.add(str(int(round(f))) if (abs(f - round(f)) < 0.011 or f > 20) else f"{f:.2f}")
            for v in found:
                cnt[v] += 1
                rat[v].append(r["rating"])
            if found:
                named.append(r["rating"])
        out.append({"app": a, "amount": "ANY", "n_reviews_naming_it": len(named), "avg_rating": mean(named), "n_reviews_core": len(g)})
        for v, n in sorted(cnt.items(), key=lambda kv: (-kv[1], float(kv[0])))[:12]:   # deterministic order for ties
            out.append({"app": a, "amount": v, "n_reviews_naming_it": n, "avg_rating": mean(rat[v]), "n_reviews_core": len(g)})
    write("price_points_trackers.csv", out)

    # ---------------------------------------------------------------- prompt mentions
    out = []
    for r in sorted(rows, key=lambda r: (APP_ORDER[r["app"]], r["date"])):
        m = SIGNAL_RX["incentive_or_prompt_mention"].search(r["_full"])
        if m:
            out.append({"app": r["app"], "store": r["store"], "date": r["date"][:10], "rating": r["rating"], "rid": r["rid"],
                        "context": re.sub(r"\s+", " ", r["_full"][max(0, m.start() - 70):m.end() + 60])})
    write("prompt_mentions_trackers.csv", out)

    # ---------------------------------------------------------------- odds and ends
    out = []
    for a in apps:
        for st in ("app_store", "google_play"):
            g = [r for r in core if r["app"] == a and r["store"] == st]
            if not g:
                continue
            es = sum(1 for r in g if len(ES_PT.findall(r["_full"])) >= 2)
            out.append({"check": "spanish_or_portuguese_reviews_heuristic", "app": a, "store": st, "metric": "share_pct", "value": round(100 * es / len(g), 1), "n": len(g)})
            par = sum(1 for r in rows if r["app"] == a and r["store"] == st and PARITY.search(r["_full"]))
            out.append({"check": "ios_vs_android_parity_mentions", "app": a, "store": st, "metric": "reviews", "value": par, "n": sum(1 for r in rows if r["app"] == a and r["store"] == st)})
    ai = COMP_RX["ChatGPT / AI chatbot"]
    for a in apps:
        g = [r for r in rows if r["app"] == a]
        h = [r for r in g if ai.search(r["_full"])]
        out.append({"check": "ai_assistant_named (ChatGPT, Claude, Gemini, Grok, Copilot)", "app": a, "store": "both", "metric": "reviews", "value": len(h), "n": len(g)})
        out.append({"check": "ai_assistant_named (ChatGPT, Claude, Gemini, Grok, Copilot)", "app": a, "store": "both", "metric": "avg_rating", "value": mean(r["rating"] for r in h), "n": len(h)})
    write("segment_checks_trackers.csv", out)


if __name__ == "__main__":
    main()
