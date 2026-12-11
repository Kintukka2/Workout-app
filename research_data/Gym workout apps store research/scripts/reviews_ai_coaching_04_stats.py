#!/usr/bin/env python3
"""Scripted statistics for the AI-planner / human-coaching review corpus (collected 11 December 2026).

Reads  ../reviews/ai_coaching/reviews_ai_coaching.jsonl.gz
Writes (all in ../reviews/ai_coaching/):
  review_stats_ai_coaching.csv          one row per app x store x storefront
  monthly_ratings_ai_coaching.csv       reviews and average rating per calendar month (recent feed only)
  version_ratings_ai_coaching.csv       rating by app version / minor version (recent feed only)
  theme_matrix_ai_coaching.csv          shared theme dictionary: share overall, in 1-2 star, in 4-5 star reviews
  segment_signals_ai_coaching.csv       finer signals (workout quality, AI trust, coaching, paywall, watch ...)
  competitor_mentions_ai_coaching.csv   competitor names mentioned, with direction where the text is explicit
  inorganic_signals_ai_coaching.csv     short 5-star bursts, duplicates, prompt / incentive mentions

Method notes
  * "Recent feed" = reviews returned by the newest-first pull (App Store mostrecent pages 1-10 US / 1-4 GB, AU;
    Google Play NEWEST, 6 pages of 150).  It is the complete set of text reviews of that storefront / language
    inside its date window, so every time-based figure (90 days, 12 months, per month, by version, reply share)
    uses the recent feed only.  The most-helpful pull over-samples old, long and critical reviews and is used
    only for theme / mention shares and for reading.
  * A window is "capped" when the pull hit its maximum (500 / 200 / 900 reviews); then it starts at the date of the
    oldest review returned and figures for longer periods are blank (not covered).
  * Averages of text reviews are NOT comparable one-to-one with the store's all-time average, which includes
    star-only ratings (mostly prompted in-app and skewed positive).  The gap is shown, not explained away.
"""
import collections
import csv
import datetime as dt
import os
import re
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reviews_ai_coaching_common import (  # noqa: E402
    COMP_RX, COMPETITORS, DATA_DIR, OUT_DIR, SELF_ALIASES, SIGNAL_RX, SIGNAL_STORE, THEME_RX, TODAY,
    load_config, load_corpus, mention_direction, mention_span)

csv.field_size_limit(10 ** 9)
CAPS = {("app_store", "us"): 500, ("app_store", "gb"): 200, ("app_store", "au"): 200, ("google_play", "us"): 900}
D90 = TODAY - dt.timedelta(days=90)
D365 = TODAY - dt.timedelta(days=365)
LAST3 = ["2026-09", "2026-10", "2026-11"]
LAST12 = ["2025-12"] + [f"2026-{m:02d}" for m in range(1, 12)]


def mean(xs, nd=2):
    xs = list(xs)
    return round(sum(xs) / len(xs), nd) if xs else ""


def pct(a, b, nd=1):
    return round(100.0 * a / b, nd) if b else ""


def mkey(d):
    return f"{d.year:04d}-{d.month:02d}"


def parse_ts(s):
    return dt.datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ")


def write_csv(name, cols, rows):
    path = os.path.join(OUT_DIR, name)
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        for r in rows:
            w.writerow(r)
    print(f"wrote {len(rows):>5} rows -> {name}")


def minor_version(v):
    m = re.match(r"^(\d+)\.(\d+)", v or "")
    return f"{m.group(1)}.{m.group(2)}" if m else ""


def store_figures(cfg):
    """Store-reported all-time averages (as of 2026-12-11) from the project datasets / config."""
    out = {}
    ios = {}
    with open(os.path.join(DATA_DIR, "ios", "ios_universe.csv"), encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            ios[r["app_id"]] = r
    gp = {}
    with open(os.path.join(DATA_DIR, "android", "gp_apps_master.csv"), encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            gp[r["app_id"]] = r
    for a in cfg["apps"]:
        if a.get("ios_id") and a["ios_id"] in ios:
            r = ios[a["ios_id"]]
            out[(a["app"], "app_store", "us")] = {"avg": float(r["us_rating"]), "count": int(float(r["us_rating_count"])),
                                                  "source": "ios/ios_universe.csv"}
        for cc, (avg, cnt) in (a.get("ios_store_ratings") or {}).items():
            out[(a["app"], "app_store", cc)] = {"avg": round(avg, 2), "count": cnt, "source": "iTunes Lookup cache 2026-12-11"}
        if a.get("gp_id"):
            if a["gp_id"] in gp:
                r = gp[a["gp_id"]]
                out[(a["app"], "google_play", "us")] = {
                    "avg": round(float(r["score"]), 2), "count": int(float(r["ratings"])),
                    "text_reviews": int(float(r["reviews"])) if r["reviews"] else "",
                    "max_installs": int(float(r["max_installs"])) if r["max_installs"] else "",
                    "source": "android/gp_apps_master.csv"}
            elif a.get("gp_store"):
                g = a["gp_store"]
                out[(a["app"], "google_play", "us")] = {
                    "avg": round(g["score"], 2), "count": g["ratings"], "text_reviews": g["reviews"],
                    "max_installs": g["max_installs"], "source": "Google Play listing fetched 2026-12-11"}
    return out


def load_direction_overrides():
    """Manual direction codes for mentions of named apps (analyst read every such snippet on 2026-12-11).
    Key: app, store, date, rating, competitor (+ optional text fragment).  direction: labels joined by '+',
    'none' (mention without a direction) or 'not_a_mention' (false positive of the name pattern)."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "reviews_ai_coaching_direction_overrides.csv")
    out = collections.defaultdict(list)
    if os.path.exists(path):
        with open(path, encoding="utf-8", newline="") as f:
            for r in csv.DictReader(f):
                out[(r["app"], r["store"], r["date"], int(r["rating"]), r["competitor"])].append((r["contains"].lower(), r["direction"]))
    return out


def main():
    cfg = load_config()
    rows = load_corpus()
    overrides = load_direction_overrides()
    prio = {a["app"]: a["priority"] for a in cfg["apps"]}
    group = {a["app"]: a["group"] for a in cfg["apps"]}
    figs = store_figures(cfg)
    for r in rows:
        r["themes"] = [k for k, rx in THEME_RX.items() if rx.search(r["full"])]
        r["signals"] = [k for k, rx in SIGNAL_RX.items()
                        if not (k in SIGNAL_STORE and SIGNAL_STORE[k] != r["store"]) and rx.search(r["full"])]

    by = collections.defaultdict(list)
    for r in rows:
        by[(r["app"], r["store"], r["country"])].append(r)
    keys = sorted(by, key=lambda k: (prio[k[0]], k[1], k[2] != "us", k[2]))

    # ------------------------------------------------------------------ review_stats + monthly + versions
    stats, monthly, versions = [], [], []
    for k in keys:
        app, store, cc = k
        v = by[k]
        rec = [r for r in v if "recent" in r["feeds"]]
        hel = [r for r in v if "helpful" in r["feeds"]]
        capped = len(rec) >= CAPS[(store, cc)]
        w0, w1 = min(r["d"] for r in rec), max(r["d"] for r in rec)

        def covers(since):
            return (not capped) or w0 <= since

        r90 = [r for r in rec if r["d"] >= D90]
        r365 = [r for r in rec if r["d"] >= D365]
        prior = [r for r in rec if D365 <= r["d"] < D90]
        fig = figs.get(k, {})
        row = {
            "app": app, "group": group[app], "store": store, "country": cc, "app_id": v[0]["app_id"],
            "n_reviews": len(v), "n_recent_feed": len(rec), "n_helpful_feed": len(hel),
            "date_first_any": min(r["d"] for r in v).isoformat(), "date_last_any": max(r["d"] for r in v).isoformat(),
            "recent_window_start": w0.isoformat(), "recent_window_end": w1.isoformat(),
            "recent_window_days": (w1 - w0).days + 1, "recent_feed_capped": capped,
            "avg_rating_recent_feed": mean(r["rating"] for r in rec),
            "avg_rating_helpful_feed": mean(r["rating"] for r in hel),
            "avg_rating_90d": mean(r["rating"] for r in r90), "n_90d": len(r90), "covers_90d": covers(D90),
            "avg_rating_12m": mean(r["rating"] for r in r365) if covers(D365) else "",
            "n_12m": len(r365) if covers(D365) else "", "covers_12m": covers(D365),
            "avg_rating_prior_9m": mean(r["rating"] for r in prior) if covers(D365) else "",
            "store_all_time_avg": fig.get("avg", ""), "store_rating_count": fig.get("count", ""),
            "store_figure_source": fig.get("source", ""),
        }
        for s in range(1, 6):
            n = sum(1 for r in rec if r["rating"] == s)
            row[f"stars_{s}"] = n
            row[f"pct_{s}"] = pct(n, len(rec))
        row["pct_low_1_2"] = pct(row["stars_1"] + row["stars_2"], len(rec))
        if row["avg_rating_90d"] != "" and fig.get("avg"):
            row["delta_90d_vs_store"] = round(row["avg_rating_90d"] - fig["avg"], 2)
        if row["avg_rating_12m"] != "" and fig.get("avg"):
            row["delta_12m_vs_store"] = round(row["avg_rating_12m"] - fig["avg"], 2)
        if row["avg_rating_90d"] != "" and row["avg_rating_prior_9m"] != "" and len(r90) >= 10 and len(prior) >= 10:
            row["trend_90d_vs_prior_9m"] = round(row["avg_rating_90d"] - row["avg_rating_prior_9m"], 2)

        # reviews per month
        mc = collections.Counter(mkey(r["d"]) for r in rec)
        if covers(dt.date(2026, 9, 1)):
            row["reviews_per_month_last3_full"] = round(sum(mc[m] for m in LAST3) / 3, 1)
        if covers(dt.date(2025, 12, 1)):
            row["reviews_per_month_last12_full"] = round(sum(mc[m] for m in LAST12) / 12, 1)
        row["reviews_per_month_window_runrate"] = round(len(rec) / max(1, (w1 - w0).days + 1) * 30.44, 1)

        # developer replies (Google Play only; the App Store RSS feed has no developer responses)
        if store == "google_play":
            rep = [r for r in rec if r["developer_reply"]]
            low = [r for r in rec if r["rating"] <= 2]
            high = [r for r in rec if r["rating"] >= 4]
            delays = []
            neg = 0
            for r in rep:
                if r["reply_date"]:
                    d = (parse_ts(r["reply_date"]) - parse_ts(r["date"])).total_seconds() / 86400
                    if d >= 0:
                        delays.append(d)
                    else:
                        neg += 1
            row.update({
                "gp_reply_share_pct": pct(len(rep), len(rec)), "gp_n_replies": len(rep),
                "gp_reply_share_low_pct": pct(sum(1 for r in low if r["developer_reply"]), len(low)),
                "gp_reply_share_high_pct": pct(sum(1 for r in high if r["developer_reply"]), len(high)),
                "gp_reply_share_12m_pct": pct(sum(1 for r in r365 if r["developer_reply"]), len(r365)) if covers(D365) else "",
                "gp_reply_share_90d_pct": pct(sum(1 for r in r90 if r["developer_reply"]), len(r90)),
                "gp_median_reply_delay_days": round(statistics.median(delays), 1) if delays else "",
                "gp_reply_within_2d_pct": pct(sum(1 for d in delays if d <= 2), len(delays)),
                "gp_reply_within_7d_pct": pct(sum(1 for d in delays if d <= 7), len(delays)),
                "gp_replies_older_than_review_edit": neg,
                "gp_store_text_reviews": fig.get("text_reviews", ""), "gp_max_installs": fig.get("max_installs", ""),
                "gp_ratings_per_1000_installs": round(1000 * fig["count"] / fig["max_installs"], 1) if fig.get("max_installs") else "",
            })
        row["median_review_chars"] = int(statistics.median(len(r["text"]) for r in rec))
        row["share_5star_le3words_pct"] = pct(sum(1 for r in rec if r["rating"] == 5 and r["words"] <= 3), len(rec))
        row["share_with_version_pct"] = pct(sum(1 for r in rec if r["version"]), len(rec))

        # monthly series (recent feed)
        mrows = collections.defaultdict(list)
        for r in rec:
            mrows[mkey(r["d"])].append(r)
        mlist = []
        for m in sorted(mrows):
            rs = mrows[m]
            y, mo = int(m[:4]), int(m[5:])
            first = dt.date(y, mo, 1)
            complete = covers(first) and m < mkey(TODAY)
            mr = {"app": app, "store": store, "country": cc, "month": m, "n_reviews": len(rs),
                  "avg_rating": mean(r["rating"] for r in rs), "pct_1_2_star": pct(sum(1 for r in rs if r["rating"] <= 2), len(rs)),
                  "pct_5_star": pct(sum(1 for r in rs if r["rating"] == 5), len(rs)), "complete_month": complete}
            if store == "google_play":
                mr["gp_reply_share_pct"] = pct(sum(1 for r in rs if r["developer_reply"]), len(rs))
            monthly.append(mr)
            mlist.append(mr)
        last12 = [m for m in mlist if m["month"] in LAST12 and m["complete_month"] and m["n_reviews"] >= 8]
        if last12:
            worst = min(last12, key=lambda m: m["avg_rating"])
            best = max(last12, key=lambda m: m["avg_rating"])
            row["worst_month_last12"] = f"{worst['month']} avg {worst['avg_rating']} (n={worst['n_reviews']})"
            row["best_month_last12"] = f"{best['month']} avg {best['avg_rating']} (n={best['n_reviews']})"
        peak = max(mlist, key=lambda m: m["n_reviews"])
        row["peak_month_by_volume"] = f"{peak['month']} n={peak['n_reviews']} avg {peak['avg_rating']}"

        # rating by version (recent feed)
        base = row["avg_rating_recent_feed"]
        flagged = []
        for level, fn in (("exact", lambda r: r["version"]), ("minor", lambda r: minor_version(r["version"]))):
            g = collections.defaultdict(list)
            for r in rec:
                if fn(r):
                    g[fn(r)].append(r)
            for ver, rs in g.items():
                if len(rs) < 5:
                    continue
                avg = mean(r["rating"] for r in rs)
                d0, d1 = min(r["d"] for r in rs), max(r["d"] for r in rs)
                flag = len(rs) >= 10 and avg <= base - 0.7
                versions.append({
                    "app": app, "store": store, "country": cc, "level": level, "version": ver, "n_reviews": len(rs),
                    "avg_rating": avg, "pct_1_2_star": pct(sum(1 for r in rs if r["rating"] <= 2), len(rs)),
                    "first_review": d0.isoformat(), "last_review": d1.isoformat(),
                    "median_review_date": sorted(r["d"] for r in rs)[len(rs) // 2].isoformat(),
                    "app_avg_recent_feed": base, "delta_vs_app_avg": round(avg - base, 2), "backlash_flag": flag})
                if flag:
                    flagged.append((d0, level, ver, len(rs), avg, d1))
        flagged.sort(reverse=True)
        row["backlash_versions"] = "; ".join(
            f"{lv} {ver}: n={n} avg {avg} ({d0.isoformat()}..{d1.isoformat()})" for d0, lv, ver, n, avg, d1 in flagged[:4])
        stats.append(row)

    stat_cols = ["app", "group", "store", "country", "app_id", "n_reviews", "n_recent_feed", "n_helpful_feed", "date_first_any",
                 "date_last_any", "recent_window_start", "recent_window_end", "recent_window_days", "recent_feed_capped",
                 "stars_1", "stars_2", "stars_3", "stars_4", "stars_5", "pct_1", "pct_2", "pct_3", "pct_4", "pct_5", "pct_low_1_2",
                 "avg_rating_recent_feed", "avg_rating_helpful_feed", "avg_rating_90d", "n_90d", "covers_90d", "avg_rating_12m",
                 "n_12m", "covers_12m", "avg_rating_prior_9m", "trend_90d_vs_prior_9m", "store_all_time_avg", "store_rating_count",
                 "store_figure_source", "delta_90d_vs_store", "delta_12m_vs_store", "reviews_per_month_last3_full",
                 "reviews_per_month_last12_full", "reviews_per_month_window_runrate", "peak_month_by_volume", "worst_month_last12",
                 "best_month_last12", "backlash_versions", "gp_reply_share_pct", "gp_n_replies", "gp_reply_share_low_pct",
                 "gp_reply_share_high_pct", "gp_reply_share_12m_pct", "gp_reply_share_90d_pct", "gp_median_reply_delay_days",
                 "gp_reply_within_2d_pct", "gp_reply_within_7d_pct", "gp_replies_older_than_review_edit", "gp_store_text_reviews",
                 "gp_max_installs", "gp_ratings_per_1000_installs", "median_review_chars", "share_5star_le3words_pct",
                 "share_with_version_pct"]
    write_csv("review_stats_ai_coaching.csv", stat_cols, stats)
    write_csv("monthly_ratings_ai_coaching.csv",
              ["app", "store", "country", "month", "n_reviews", "avg_rating", "pct_1_2_star", "pct_5_star", "complete_month",
               "gp_reply_share_pct"], monthly)
    versions.sort(key=lambda r: (prio[r["app"]], r["store"], r["country"] != "us", r["country"], r["level"], r["first_review"]))
    write_csv("version_ratings_ai_coaching.csv",
              ["app", "store", "country", "level", "version", "n_reviews", "avg_rating", "pct_1_2_star", "first_review",
               "last_review", "median_review_date", "app_avg_recent_feed", "delta_vs_app_avg", "backlash_flag"], versions)

    # ------------------------------------------------------------------ theme matrix + signals
    def matrix(tag_field, names, fname, label):
        out = []
        groups = collections.OrderedDict()
        for app in sorted(prio, key=prio.get):
            for store in ("app_store", "google_play"):
                rs = [r for r in rows if r["app"] == app and r["store"] == store]
                if rs:
                    groups[(app, group[app], store)] = rs
        for store in ("app_store", "google_play", "both"):
            for g in ("ai_planner", "human_coaching", "content_classes", "all"):
                rs = [r for r in rows if (store == "both" or r["store"] == store) and (g == "all" or r["group"] == g)]
                if rs:
                    groups[(f"ALL {g}", g, store)] = rs
        for (app, g, store), rs in groups.items():
            low = [r for r in rs if r["rating"] <= 2]
            high = [r for r in rs if r["rating"] >= 4]
            rec = [r for r in rs if "recent" in r["feeds"]]
            for t in names:
                n = sum(1 for r in rs if t in r[tag_field])
                nl = sum(1 for r in low if t in r[tag_field])
                nh = sum(1 for r in high if t in r[tag_field])
                nr = sum(1 for r in rec if t in r[tag_field])
                sl, sh = pct(nl, len(low)), pct(nh, len(high))
                sub = [r for r in rs if r["words"] >= 15]
                ns = sum(1 for r in sub if t in r[tag_field])
                out.append({
                    "app": app, "group": g, "store": store, label: t, "n_reviews": len(rs), "n_tagged": n, "share_all_pct": pct(n, len(rs)),
                    "n_recent_feed": len(rec), "share_recent_feed_pct": pct(nr, len(rec)),
                    "n_15plus_words": len(sub), "share_15plus_words_pct": pct(ns, len(sub)),
                    "n_low_1_2": len(low), "n_tagged_low": nl, "share_low_pct": sl,
                    "n_high_4_5": len(high), "n_tagged_high": nh, "share_high_pct": sh,
                    "low_minus_high_pts": round(sl - sh, 1) if sl != "" and sh != "" else "",
                    "avg_rating_tagged": mean(r["rating"] for r in rs if t in r[tag_field])})
        write_csv(fname, ["app", "group", "store", label, "n_reviews", "n_tagged", "share_all_pct", "n_recent_feed", "share_recent_feed_pct",
                          "n_15plus_words", "share_15plus_words_pct",
                          "n_low_1_2", "n_tagged_low", "share_low_pct", "n_high_4_5", "n_tagged_high", "share_high_pct",
                          "low_minus_high_pts", "avg_rating_tagged"], out)

    matrix("themes", list(THEME_RX), "theme_matrix_ai_coaching.csv", "theme")
    matrix("signals", list(SIGNAL_RX), "segment_signals_ai_coaching.csv", "signal")

    # ------------------------------------------------------------------ competitor mentions
    agg = collections.defaultdict(lambda: collections.defaultdict(list))   # (app, store) -> competitor -> [(review, labels, snippet)]
    for r in rows:
        text = r["full"]
        for comp, rx in COMP_RX.items():
            if comp in SELF_ALIASES.get(r["app"], []):
                continue
            labels, snippet, hit = set(), "", False
            for m in rx.finditer(text):
                s, e = mention_span(m)
                hit = True
                lab = mention_direction(text, s, e)
                if lab and not labels:
                    snippet = re.sub(r"\s+", " ", text[max(0, s - 110):e + 90]).strip()
                labels |= lab
                if not snippet:
                    snippet = re.sub(r"\s+", " ", text[max(0, s - 110):e + 90]).strip()
            basis = "pattern"
            for frag, direction in overrides.get((r["app"], r["store"], r["date"][:10], r["rating"], comp), []):
                if frag and frag not in text.lower():
                    continue
                basis = "manual"
                if direction == "not_a_mention":
                    hit = False
                elif direction == "none":
                    labels = set()
                else:
                    labels = set(direction.split("+"))
            if hit:
                agg[(r["app"], r["store"])][comp].append((r, labels, snippet, basis))
    comp_rows, snip_rows = [], []

    def comp_row(app, g, store, comp, items):
        items = [(r, l, sn) for r, l, sn, _ in items]
        n = len(items)
        ex = sorted(items, key=lambda x: (not x[1], -x[0]["thumbs_up"], -len(x[0]["text"])))[0]
        return {
            "app": app, "group": g, "store": store, "competitor": comp, "competitor_type": COMPETITORS[comp][0],
            "reviews_mentioning": n,
            "from_competitor_to_app": sum(1 for _, l, _ in items if "from_competitor" in l),
            "from_app_to_competitor": sum(1 for _, l, _ in items if "to_competitor" in l),
            "says_app_better": sum(1 for _, l, _ in items if "prefers_this" in l),
            "says_competitor_better": sum(1 for _, l, _ in items if "prefers_other" in l),
            "mentions_in_1_2_star": sum(1 for r, _, _ in items if r["rating"] <= 2),
            "mentions_in_4_5_star": sum(1 for r, _, _ in items if r["rating"] >= 4),
            "avg_rating_of_mentions": mean(r["rating"] for r, _, _ in items),
            "example_snippet": "…" + ex[2][:220] + "…",
            "example_store_date_stars": f"{ex[0]['store']} {ex[0]['country']} {ex[0]['date'][:10]} {ex[0]['rating']}★",
        }

    total = collections.defaultdict(list)
    for (app, store), comps in sorted(agg.items(), key=lambda kv: (prio[kv[0][0]], kv[0][1])):
        for comp, items in sorted(comps.items(), key=lambda kv: -len(kv[1])):
            comp_rows.append(comp_row(app, group[app], store, comp, items))
            total[comp] += items
            total[(comp, store)] += items
            for r, labels, snippet, basis in items:
                if labels:
                    snip_rows.append({"app": app, "store": store, "date": r["date"][:10], "rating": r["rating"], "competitor": comp,
                                      "competitor_type": COMPETITORS[comp][0], "direction": "+".join(sorted(labels)),
                                      "direction_basis": basis, "snippet": snippet})
    for comp in COMPETITORS:
        for store in ("app_store", "google_play"):
            if total.get((comp, store)):
                comp_rows.append(comp_row("ALL", "all", store, comp, total[(comp, store)]))
        if total.get(comp):
            comp_rows.append(comp_row("ALL", "all", "both", comp, total[comp]))
    write_csv("competitor_mentions_ai_coaching.csv",
              ["app", "group", "store", "competitor", "competitor_type", "reviews_mentioning", "from_competitor_to_app",
               "from_app_to_competitor", "says_app_better", "says_competitor_better", "mentions_in_1_2_star", "mentions_in_4_5_star",
               "avg_rating_of_mentions", "example_snippet", "example_store_date_stars"], comp_rows)
    write_csv("competitor_direction_snippets_ai_coaching.csv",
              ["app", "store", "date", "rating", "competitor", "competitor_type", "direction", "direction_basis", "snippet"], snip_rows)

    # ------------------------------------------------------------------ inorganic / prompted-review signals
    def norm(t):
        return re.sub(r"[^a-z0-9 ]+", "", t.lower()).strip()

    inorg = []
    for k in keys:
        app, store, cc = k
        rec = [r for r in by[k] if "recent" in r["feeds"]]
        five = [r for r in rec if r["rating"] == 5]
        low = [r for r in rec if r["rating"] <= 2]
        short5 = [r for r in five if r["words"] <= 5]
        w0, w1 = min(r["d"] for r in rec), max(r["d"] for r in rec)
        days = (w1 - w0).days + 1
        per_day = collections.Counter(r["d"] for r in rec)
        short_day = collections.Counter(r["d"] for r in short5)
        counts = sorted(per_day.get(w0 + dt.timedelta(days=i), 0) for i in range(days))
        med = statistics.median(counts)
        top = sorted(short_day.items(), key=lambda kv: -kv[1])[:3]
        # 7-day windows with the most short 5-star reviews
        best7, best7_start = 0, None
        for i in range(max(1, days - 6)):
            s = sum(short_day.get(w0 + dt.timedelta(days=i + j), 0) for j in range(7))
            if s > best7:
                best7, best7_start = s, w0 + dt.timedelta(days=i)
        texts = collections.Counter(norm(r["text"]) for r in five if norm(r["text"]))
        dup = sum(c for t, c in texts.items() if c >= 2)
        inc = [r for r in rec if "incentive_or_prompt_mention" in r["signals"]]
        early = [r for r in five if "early_use_review" in r["signals"]]
        fig = figs.get(k, {})
        inorg.append({
            "app": app, "store": store, "country": cc, "n_recent_feed": len(rec), "window_start": w0.isoformat(), "window_end": w1.isoformat(),
            "pct_5_star": pct(len(five), len(rec)), "pct_5star_le5words_of_all": pct(len(short5), len(rec)),
            "pct_of_5star_le5words": pct(len(short5), len(five)), "pct_of_5star_le3words": pct(sum(1 for r in five if r["words"] <= 3), len(five)),
            "median_words_5star": int(statistics.median(r["words"] for r in five)) if five else "",
            "median_words_1_2star": int(statistics.median(r["words"] for r in low)) if low else "",
            "pct_of_5star_duplicate_text": pct(dup, len(five)),
            "top_duplicate_texts": "; ".join(f"{t!r} x{c}" for t, c in texts.most_common(4) if c >= 3),
            "median_reviews_per_day": med, "max_reviews_in_a_day": max(counts), "max_day": max(per_day, key=per_day.get).isoformat(),
            "max_day_over_median": round(max(counts) / med, 1) if med else "",
            "top_days_short_5star": "; ".join(f"{d.isoformat()}: {n} of {per_day[d]}" for d, n in top if n >= 3),
            "max_short_5star_in_7_days": best7, "max_short_5star_7d_window_start": best7_start.isoformat() if best7_start else "",
            "share_of_short_5star_in_best_7d_pct": pct(best7, len(short5)),
            "n_incentive_or_prompt_mentions": len(inc), "pct_5star_early_use_wording": pct(len(early), len(five)),
            "store_all_time_avg": fig.get("avg", ""), "avg_rating_recent_feed": mean(r["rating"] for r in rec),
            "gp_ratings_per_1000_installs": round(1000 * fig["count"] / fig["max_installs"], 1) if fig.get("max_installs") else "",
            "gp_text_reviews_per_100_ratings": round(100 * fig["text_reviews"] / fig["count"], 1) if fig.get("text_reviews") and fig.get("count") else "",
        })
    write_csv("inorganic_signals_ai_coaching.csv", list(inorg[0].keys()), inorg)


if __name__ == "__main__":
    sys.exit(main())
