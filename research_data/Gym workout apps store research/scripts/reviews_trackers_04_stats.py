#!/usr/bin/env python3
"""Statistics over the strength-tracker review corpus (notes 14; reviews as
collected on 11 December 2026).

Reads  ../reviews/trackers/reviews_trackers.jsonl.gz and store_ratings_trackers.csv
Writes ../reviews/trackers/
  review_stats_trackers.csv        one row per app x store x storefront
  rating_by_version_trackers.csv   rating by app version (exact and major.minor)
  reviews_by_month_trackers.csv    monthly volume and rating
  theme_matrix_trackers.csv        shared theme dictionary: share overall / in 1-2 star / in 4-5 star
  competitor_mentions_trackers.csv competitor names in reviews, with direction
  switching_flows_trackers.csv     from-app -> to-app pairs derived from the directional mentions
  feature_requests_trackers.csv    feature catalogue counted in request / gap sentences
  segment_signals_trackers.csv     price, billing, data-loss, redesign, watch and prompt signals

Which reviews feed which statistic
  * volume, date span, star mix, 90-day / 12-month averages, monthly series, version table,
    developer replies, short-5-star share: the RECENCY samples (App Store "mostrecent"; Google Play
    "newest" incl. the extension for five high-volume apps).  The "helpful" samples are excluded
    because they over-represent old, long and critical reviews.
  * theme shares "recent": the CORE recency sample (<= 500 App Store US, <= 900 Google Play).
  * theme shares within 1-2 star and 4-5 star reviews, feature requests, signals: the CORE union
    (core recency + helpful), so that the scarce low-star reviews of highly rated apps are used.
  * competitor mentions and switching flows: every review in the corpus (rare events).
All windows are counted back from the collection date, 11 December 2026.
"""
import collections
import csv
import datetime as dt
import os
import re
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reviews_trackers_lib import (APP_ORDER, CFG, COLLECTION_DATE, OUT_DIR, THEME_NAMES, FEATURES, SIGNALS,  # noqa: E402
                                  find_competitors, load_corpus, requested_features, tag_signals, tag_themes, words)

D90 = COLLECTION_DATE - dt.timedelta(days=90)
D365 = COLLECTION_DATE - dt.timedelta(days=365)
STORE_LABEL = {"app_store": "app_store", "google_play": "google_play"}
IOS_CAPS = {"us": 500}  # other storefronts: 200
GP_EXT = CFG["gp_plan"].get("newest_extended", {})


def mean(xs):
    xs = list(xs)
    return sum(xs) / len(xs) if xs else None


def r2(x, nd=2):
    return "" if x is None else round(x, nd)


def pct(a, b, nd=1):
    return "" if not b else round(100.0 * a / b, nd)


def write_csv(name, rows, fields=None):
    path = os.path.join(OUT_DIR, name)
    fields = fields or list(rows[0].keys())
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {len(rows):5d} rows -> {path}")


def key_sort(k):
    return (APP_ORDER.get(k[0], 99), k[1], k[2] != "us", k[2])


def load_store_ratings():
    out = {}
    path = os.path.join(OUT_DIR, "store_ratings_trackers.csv")
    if os.path.exists(path):
        for r in csv.DictReader(open(path, encoding="utf-8")):
            out[(r["app"], r["store"], r["country"])] = r
    return out


def major_minor(v):
    if not v:
        return None
    m = re.match(r"^(\d+)(?:\.(\d+))?", v)
    if not m:
        return v
    return m.group(1) + ("." + m.group(2) if m.group(2) is not None else "")


def main():
    rows = load_corpus()
    print(f"{len(rows)} reviews loaded")
    for r in rows:
        r["_themes"] = tag_themes(r["_full"])
        r["_w"] = words(r.get("text") or "")
        r["_short5"] = (r["rating"] == 5 and r["_w"] <= 3)
    groups = collections.defaultdict(list)
    for r in rows:
        groups[(r["app"], r["store"], r["country"])].append(r)
    store_ratings = load_store_ratings()

    # ------------------------------------------------------------------ review_stats
    stats, by_version, by_month = [], [], []
    for key in sorted(groups, key=key_sort):
        app, store, cc = key
        g = groups[key]
        rec = sorted([r for r in g if r["_recent"]], key=lambda r: r["_dt"])
        core_rec = [r for r in g if r["_core_recent"]]
        hlp = [r for r in g if r["_helpful"]]
        app_id = g[0]["app_id"]
        if store == "app_store":
            cap = IOS_CAPS.get(cc, 200)
        else:
            cap = 150 * ((GP_EXT.get(app_id, CFG["gp_plan"]["newest"]) + 149) // 150)
        capped = len(rec) >= cap
        first, last = rec[0]["_dt"], rec[-1]["_dt"]
        span_days = max((COLLECTION_DATE - first).days, 1)
        covers90 = (first <= D90) or not capped
        covers365 = (first <= D365) or not capped
        r90 = [r for r in rec if r["_dt"] >= D90]
        r365 = [r for r in rec if r["_dt"] >= D365]
        prior = [r for r in rec if D365 <= r["_dt"] < D90]
        older = [r for r in rec if r["_dt"] < D365]
        sr = store_ratings.get(key, {})
        store_avg = float(sr["store_avg_rating"]) if sr.get("store_avg_rating") else None
        a_all = mean(r["rating"] for r in rec)
        a90, a365, aprior = mean(r["rating"] for r in r90), mean(r["rating"] for r in r365), mean(r["rating"] for r in prior)
        dist = collections.Counter(r["rating"] for r in rec)
        low = [r for r in rec if r["rating"] <= 2]
        high = [r for r in rec if r["rating"] >= 4]
        # developer replies (Google Play only; the App Store RSS does not carry them)
        rep = [r for r in rec if r.get("developer_reply")]
        delays = []
        neg = 0
        for r in rep:
            if r.get("reply_date"):
                d = (dt.datetime.strptime(r["reply_date"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc) - r["_dt"]).total_seconds() / 86400.0
                if d >= 0:
                    delays.append(d)
                else:
                    neg += 1
        # months
        months = collections.defaultdict(list)
        for r in rec:
            months[r["_dt"].strftime("%Y-%m")].append(r)
        first_full_month = (first.replace(day=1) + dt.timedelta(days=32)).replace(day=1) if first.day > 1 else first.replace(day=1)
        mrows = []
        for m in sorted(months):
            mm = months[m]
            mstart = dt.datetime.strptime(m + "-01", "%Y-%m-%d").replace(tzinfo=dt.timezone.utc)
            complete = (mstart >= first_full_month.replace(hour=0, minute=0, second=0) or not capped) and m != COLLECTION_DATE.strftime("%Y-%m")
            mrows.append({"app": app, "store": store, "country": cc, "month": m, "n_reviews": len(mm), "avg_rating": r2(mean(x["rating"] for x in mm)),
                          "pct_1_2_star": pct(sum(x["rating"] <= 2 for x in mm), len(mm)), "pct_5_star": pct(sum(x["rating"] == 5 for x in mm), len(mm)),
                          "n_short_5star": sum(x["_short5"] for x in mm), "month_fully_inside_sample": complete})
        by_month.extend(mrows)
        full = [m for m in mrows if m["month_fully_inside_sample"] and m["n_reviews"] >= 8]
        med_month = statistics.median([m["avg_rating"] for m in full]) if full else None
        dips = [f'{m["month"]} (n={m["n_reviews"]}, avg={m["avg_rating"]})' for m in full if med_month is not None and m["avg_rating"] <= med_month - 0.6]
        # versions
        vers = collections.defaultdict(list)
        vers_mm = collections.defaultdict(list)
        for r in rec:
            if r.get("version"):
                vers[r["version"]].append(r)
                vers_mm[major_minor(r["version"])].append(r)
        low_share = len(low) / len(rec)
        vflag = []
        for level, table in (("exact", vers), ("major.minor", vers_mm)):
            for v, vv in table.items():
                av = mean(x["rating"] for x in vv)
                pl = sum(x["rating"] <= 2 for x in vv) / len(vv)
                flag = len(vv) >= 8 and (av <= a_all - 0.7 or pl >= low_share + 0.25)
                ds = sorted(x["_dt"] for x in vv)
                by_version.append({"app": app, "store": store, "country": cc, "level": level, "version": v, "n_reviews": len(vv), "avg_rating": r2(av),
                                   "pct_1_2_star": pct(sum(x["rating"] <= 2 for x in vv), len(vv)), "first_review": ds[0].strftime("%Y-%m-%d"),
                                   "last_review": ds[-1].strftime("%Y-%m-%d"), "app_avg_in_sample": r2(a_all), "backlash_flag": flag})
                if flag and level == "exact":
                    vflag.append((av, f"{v} (n={len(vv)}, avg={av:.2f}, {ds[0].strftime('%Y-%m')})"))
        vflag.sort()
        # short 5-star bursts
        days = collections.Counter(r["_dt"].strftime("%Y-%m-%d") for r in rec if r["_short5"])
        n_short5 = sum(days.values())
        mean_daily = n_short5 / span_days
        top_days = days.most_common(3)
        burst_days = [f"{d}:{n}" for d, n in days.most_common(8) if n >= max(5, 4 * mean_daily)]
        row = {
            "app": app, "store": store, "country": cc, "app_id": app_id,
            "n_unique_reviews": len(g), "n_recent_core": len(core_rec), "n_recent_extension": len(rec) - len(core_rec), "n_helpful_sample": len(hlp),
            "n_helpful_only": sum(1 for r in g if not r["_recent"]),
            "recent_first_date": first.strftime("%Y-%m-%d"), "recent_last_date": last.strftime("%Y-%m-%d"), "recent_span_days": span_days,
            "recent_sample_hit_cap": capped,
            "helpful_first_date": min(r["_dt"] for r in hlp).strftime("%Y-%m-%d") if hlp else "", "helpful_last_date": max(r["_dt"] for r in hlp).strftime("%Y-%m-%d") if hlp else "",
            "n_1": dist[1], "n_2": dist[2], "n_3": dist[3], "n_4": dist[4], "n_5": dist[5],
            "pct_1": pct(dist[1], len(rec)), "pct_2": pct(dist[2], len(rec)), "pct_3": pct(dist[3], len(rec)), "pct_4": pct(dist[4], len(rec)), "pct_5": pct(dist[5], len(rec)),
            "avg_rating_recent_sample": r2(a_all), "avg_rating_helpful_sample": r2(mean(r["rating"] for r in hlp)),
            "avg_last_90d": r2(a90), "n_last_90d": len(r90), "sample_covers_90d": covers90,
            "avg_last_12m": r2(a365), "n_last_12m": len(r365), "sample_covers_12m": covers365,
            "avg_days_91_to_365": r2(aprior), "n_days_91_to_365": len(prior), "avg_older_than_12m": r2(mean(r["rating"] for r in older)), "n_older_than_12m": len(older),
            "store_avg_rating_alltime": r2(store_avg, 3), "store_rating_count": sr.get("store_rating_count", ""), "store_hist_mean_gp": sr.get("hist_mean", ""),
            "delta_90d_vs_store": r2(a90 - store_avg) if (a90 is not None and store_avg is not None) else "",
            "delta_12m_vs_store": r2(a365 - store_avg) if (a365 is not None and store_avg is not None) else "",
            "trend_90d_minus_prior_9m": r2(a90 - aprior) if (a90 is not None and aprior is not None) else "",
            "reviews_per_month_last_90d": r2(len(r90) / (min(90, span_days) / 30.44), 1), "reviews_per_month_last_12m": r2(len(r365) / (min(365, span_days) / 30.44), 1),
            "reviews_per_month_whole_sample": r2(len(rec) / (span_days / 30.44), 1),
            "dev_reply_share_pct": pct(len(rep), len(rec)) if store == "google_play" else "",
            "dev_reply_share_1_2_star_pct": pct(sum(1 for r in low if r.get("developer_reply")), len(low)) if store == "google_play" else "",
            "dev_reply_share_4_5_star_pct": pct(sum(1 for r in high if r.get("developer_reply")), len(high)) if store == "google_play" else "",
            "dev_reply_share_last_12m_pct": pct(sum(1 for r in r365 if r.get("developer_reply")), len(r365)) if store == "google_play" else "",
            "median_reply_delay_days": r2(statistics.median(delays), 1) if delays else "", "pct_replies_within_2_days": pct(sum(d <= 2 for d in delays), len(delays)) if delays else "",
            "n_replies": len(rep) if store == "google_play" else "", "n_replies_dated_before_review_edit": neg if store == "google_play" else "",
            "median_words": statistics.median(r["_w"] for r in rec), "pct_5star_3_words_or_fewer": pct(n_short5, len(rec)),
            "pct_of_5star_that_are_3_words_or_fewer": pct(n_short5, dist[5]),
            "short5_top_days": "; ".join(f"{d}:{n}" for d, n in top_days), "short5_mean_per_day": r2(mean_daily, 2), "short5_burst_days": "; ".join(burst_days),
            "pct_reviews_without_version": pct(sum(1 for r in rec if not r.get("version")), len(rec)),
            "lowest_rated_versions_flagged": "; ".join(x[1] for x in vflag[:4]), "dip_months_flagged": "; ".join(dips[:6]),
        }
        stats.append(row)
    write_csv("review_stats_trackers.csv", stats)
    by_version.sort(key=lambda r: (APP_ORDER[r["app"]], r["store"], r["country"] != "us", r["country"], r["level"], r["first_review"], r["version"]))
    write_csv("rating_by_version_trackers.csv", by_version)
    write_csv("reviews_by_month_trackers.csv", by_month)

    # ------------------------------------------------------------------ theme matrix
    both_store_apps = {a["app"] for a in CFG["apps"] if a["ios_id"] and a["gp_id"]}
    tgroups = collections.OrderedDict()

    def add(label, sel):
        tgroups[label] = sel

    for key in sorted(groups, key=key_sort):
        add(key, groups[key])
    us = [r for r in rows if r["country"] == "us"]
    for a in sorted(APP_ORDER, key=APP_ORDER.get):
        sel = [r for r in us if r["app"] == a]
        if len({r["store"] for r in sel}) == 2:
            add((a, "both_stores", "us"), sel)
    add(("ALL APPS", "app_store", "us"), [r for r in us if r["store"] == "app_store"])
    add(("ALL APPS", "google_play", "us"), [r for r in us if r["store"] == "google_play"])
    add(("ALL APPS", "both_stores", "us"), us)
    # robustness row: the pooled picture without the two outliers (StrongLifts' paywall backlash, BG.Studio's ad complaints)
    outliers = {"StrongLifts 5x5", "Gym Workout Tracker & Fitness (BG.Studio)"}
    add(("ALL APPS EXCEPT STRONGLIFTS AND BG.STUDIO", "both_stores", "us"), [r for r in us if r["app"] not in outliers])
    add(("APPS IN BOTH STORES", "app_store", "us"), [r for r in us if r["store"] == "app_store" and r["app"] in both_store_apps])
    add(("APPS IN BOTH STORES", "google_play", "us"), [r for r in us if r["store"] == "google_play" and r["app"] in both_store_apps])
    tm = []
    for (app, store, cc), sel in tgroups.items():
        core_rec = [r for r in sel if r["_core_recent"]]
        core = [r for r in sel if r["_core"]]
        low = [r for r in core if r["rating"] <= 2]
        high = [r for r in core if r["rating"] >= 4]
        one = [r for r in core if r["rating"] == 1]
        five = [r for r in core if r["rating"] == 5]
        for t in THEME_NAMES:
            h = lambda xs: sum(1 for r in xs if t in r["_themes"])  # noqa: E731
            sl, sh = (h(low) / len(low) if low else None), (h(high) / len(high) if high else None)
            tm.append({"app": app, "store": store, "country": cc, "theme": t,
                       "n_recent": len(core_rec), "hits_recent": h(core_rec), "share_recent_pct": pct(h(core_rec), len(core_rec)),
                       "n_1_2_star": len(low), "hits_1_2_star": h(low), "share_1_2_star_pct": pct(h(low), len(low)),
                       "n_4_5_star": len(high), "hits_4_5_star": h(high), "share_4_5_star_pct": pct(h(high), len(high)),
                       "low_minus_high_pp": r2(100 * (sl - sh), 1) if (sl is not None and sh is not None) else "",
                       "n_1_star": len(one), "share_1_star_pct": pct(h(one), len(one)), "n_5_star": len(five), "share_5_star_pct": pct(h(five), len(five))})
    write_csv("theme_matrix_trackers.csv", tm)

    # ------------------------------------------------------------------ competitor mentions and switching flows
    DIRS = ("switched_from", "prefers_reviewed", "switched_to", "prefers_competitor", "mixed", "sibling", "unclear")
    cm = collections.defaultdict(lambda: dict({d: 0 for d in DIRS}, n=0, ratings=[], r_from=[], r_to=[]))
    flows = collections.defaultdict(lambda: {"switch": 0, "pref": 0})
    for r in rows:
        scope_store = "app_store_au_gb" if (r["country"] != "us" and r["store"] == "app_store") else r["store"]
        for comp, direction, _ctx in find_competitors(r["_full"], r["app"], r["rating"]):
            for k in ((r["app"], scope_store, comp), (r["app"], "all_stores", comp), ("ALL APPS", scope_store, comp), ("ALL APPS", "all_stores", comp)):
                c = cm[k]
                c["n"] += 1
                c[direction] += 1
                c["ratings"].append(r["rating"])
                if direction in ("switched_from", "prefers_reviewed"):
                    c["r_from"].append(r["rating"])
                if direction in ("switched_to", "prefers_competitor"):
                    c["r_to"].append(r["rating"])
            pair = {"switched_from": (comp, r["app"], "switch"), "prefers_reviewed": (comp, r["app"], "pref"),
                    "switched_to": (r["app"], comp, "switch"), "prefers_competitor": (r["app"], comp, "pref")}.get(direction)
            if pair:
                for st in (scope_store, "all_stores"):
                    flows[(pair[0], pair[1], st)][pair[2]] += 1
    n_by = collections.Counter()
    for r in rows:
        ss = "app_store_au_gb" if (r["country"] != "us" and r["store"] == "app_store") else r["store"]
        for k in ((r["app"], ss), (r["app"], "all_stores"), ("ALL APPS", ss), ("ALL APPS", "all_stores")):
            n_by[k] += 1
    cmrows = []
    for (app, store, comp), c in cm.items():
        cmrows.append({"reviewed_app": app, "store": store, "competitor_named": comp, "n_reviews_in_scope": n_by[(app, store)], "n_reviews_naming_it": c["n"],
                       "per_1000_reviews": r2(1000 * c["n"] / n_by[(app, store)], 1),
                       "n_switched_from_it": c["switched_from"], "n_prefers_reviewed_app": c["prefers_reviewed"],
                       "n_switched_to_it": c["switched_to"], "n_prefers_competitor": c["prefers_competitor"],
                       "n_mixed_cues": c["mixed"], "n_sibling_product": c["sibling"], "n_direction_unclear": c["unclear"],
                       "avg_rating_of_mentioning_reviews": r2(mean(c["ratings"])), "avg_rating_when_from_or_prefers_reviewed": r2(mean(c["r_from"])),
                       "avg_rating_when_to_or_prefers_competitor": r2(mean(c["r_to"]))})
    store_rank = {"all_stores": 0, "app_store": 1, "google_play": 2, "app_store_au_gb": 3}
    cmrows.sort(key=lambda r: (APP_ORDER.get(r["reviewed_app"], 0), store_rank[r["store"]], -r["n_reviews_naming_it"], r["competitor_named"]))
    write_csv("competitor_mentions_trackers.csv", cmrows)
    frows = [{"from_app": f, "to_app": t, "store": s, "n_explicit_switch": v["switch"], "n_preference_only": v["pref"], "n_total": v["switch"] + v["pref"]}
             for (f, t, s), v in flows.items()]
    frows.sort(key=lambda r: (store_rank[r["store"]], -r["n_total"], r["from_app"], r["to_app"]))
    write_csv("switching_flows_trackers.csv", frows)

    # ------------------------------------------------------------------ feature requests (core union, US)
    fr = []
    fgroups = collections.OrderedDict()
    for a in sorted(APP_ORDER, key=APP_ORDER.get):
        for st in ("app_store", "google_play"):
            sel = [r for r in us if r["app"] == a and r["store"] == st and r["_core"]]
            if sel:
                fgroups[(a, st)] = sel
        fgroups[(a, "both_stores")] = [r for r in us if r["app"] == a and r["_core"]]
    for st in ("app_store", "google_play"):
        fgroups[("ALL APPS", st)] = [r for r in us if r["store"] == st and r["_core"]]
    fgroups[("ALL APPS", "both_stores")] = [r for r in us if r["_core"]]
    for r in us:
        if r["_core"]:
            r["_feat"] = requested_features(r["_full"]) if "feature_requests" in r["_themes"] else set()
    for (app, st), sel in fgroups.items():
        n_req = sum(1 for r in sel if r["_feat"])
        for f in FEATURES:
            hit = [r for r in sel if f in r["_feat"]]
            if not hit:
                continue
            fr.append({"app": app, "store": st, "feature": f, "n_reviews_in_scope": len(sel), "n_reviews_with_any_request_cue": sum(1 for r in sel if "feature_requests" in r["_themes"]),
                       "n_reviews_requesting": len(hit), "per_1000_reviews": r2(1000 * len(hit) / len(sel), 1), "avg_rating": r2(mean(r["rating"] for r in hit)),
                       "pct_1_2_star": pct(sum(r["rating"] <= 2 for r in hit), len(hit)), "n_apps_with_3plus_requests": ""})
    # across apps: in how many apps does a feature gather >= 3 requesting reviews (both stores)
    napps = collections.Counter(x["feature"] for x in fr if x["store"] == "both_stores" and x["app"] != "ALL APPS" and x["n_reviews_requesting"] >= 3)
    for x in fr:
        if x["app"] == "ALL APPS":
            x["n_apps_with_3plus_requests"] = napps.get(x["feature"], 0)
    fr.sort(key=lambda r: (APP_ORDER.get(r["app"], 0), {"both_stores": 0, "app_store": 1, "google_play": 2}[r["store"]], -r["n_reviews_requesting"]))
    write_csv("feature_requests_trackers.csv", fr)

    # ------------------------------------------------------------------ segment signals (core union, US; plus all-data counts)
    sg = []
    for r in us:
        r["_sig"] = tag_signals(r["_full"])
    sgroups = collections.OrderedDict()
    for a in sorted(APP_ORDER, key=APP_ORDER.get):
        for st in ("app_store", "google_play"):
            sel = [r for r in us if r["app"] == a and r["store"] == st]
            if sel:
                sgroups[(a, st)] = sel
    for st in ("app_store", "google_play"):
        sgroups[("ALL APPS", st)] = [r for r in us if r["store"] == st]
        sgroups[("APPS IN BOTH STORES", st)] = [r for r in us if r["store"] == st and r["app"] in both_store_apps]
    for (app, st), sel_all in sgroups.items():
        sel = [r for r in sel_all if r["_core"]]
        for s in SIGNALS:
            hit = [r for r in sel if s in r["_sig"]]
            hit_all = [r for r in sel_all if s in r["_sig"]]
            sg.append({"app": app, "store": st, "signal": s, "n_reviews_core": len(sel), "hits_core": len(hit), "share_core_pct": pct(len(hit), len(sel), 2),
                       "avg_rating_hits": r2(mean(r["rating"] for r in hit)), "pct_hits_1_2_star": pct(sum(r["rating"] <= 2 for r in hit), len(hit)),
                       "pct_hits_4_5_star": pct(sum(r["rating"] >= 4 for r in hit), len(hit)),
                       "n_reviews_all_incl_extension": len(sel_all), "hits_all_incl_extension": len(hit_all),
                       "hits_last_12m": sum(1 for r in hit_all if r["_dt"] >= D365)})
    write_csv("segment_signals_trackers.csv", sg)
    print("done")


if __name__ == "__main__":
    main()
