#!/usr/bin/env python3
"""Statistics for the program-led / creator-led / brand training app review corpus
(reviews as collected on 11 December 2026).

Input : ../reviews/programs_brand/reviews_programs_brand.jsonl.gz
Output (same folder):
  review_stats_programs_brand.csv        one row per app x store x storefront
  monthly_ratings_programs_brand.csv     reviews and mean rating per calendar month ("recent" feed only)
  version_ratings_programs_brand.csv     rating by app version, with a backlash flag
  review_bursts_programs_brand.csv       days with an abnormal number of five-star reviews
  theme_matrix_programs_brand.csv        theme share overall / within 1-2 star / within 4-5 star
  competitor_mentions_programs_brand.csv competitor names in reviews, with direction
  competitor_snippets (scratch only)     short context windows for validating the direction rules

Definitions
  recent sample  = reviews that came from the chronological feed (App Store mostrecent, Play NEWEST).
                   All trend figures (90-day / 12-month averages, reviews per month, star mix) use it.
  helpful sample = reviews from the helpfulness-sorted feed (all-time, skews old and critical); it is
                   never used for trend figures.
  window covered = the recent sample reaches back to the start of the window (or the feed was
                   exhausted). If not, the average covers only the span given in the row.
"""
import csv
import gzip
import json
import os
import statistics
import sys
import datetime as dt
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import reviews_programs_brand_themes as T  # noqa: E402

DATA = os.path.normpath(os.path.join(HERE, ".."))
OUT_DIR = os.path.join(DATA, "reviews", "programs_brand")
CORPUS = os.path.join(OUT_DIR, "reviews_programs_brand.jsonl.gz")
RAW = os.environ.get("REV_RAW_ROOT", "/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_programs_brand")
SCRATCH = os.environ.get("REV_SCRATCH", "/tmp/claude-0/s/464126820108/scratchpad/work_programs_brand")
REF = dt.datetime(2026, 12, 11, 23, 59, 59, tzinfo=dt.timezone.utc)  # collection date
D90 = REF - dt.timedelta(days=90)
D365 = REF - dt.timedelta(days=365)


def pdate(s):
    return dt.datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc)


def mean(xs):
    return round(sum(xs) / len(xs), 3) if xs else ""


def share(n, d):
    return round(n / d, 4) if d else ""


def wcsv(name, cols, rows):
    path = os.path.join(OUT_DIR, name)
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        for r in rows:
            w.writerow(r)
    print(f"{name}: {len(rows)} rows")


def store_alltime():
    """Store-reported all-time average rating and rating count per (store, country, app_id)."""
    out = {}
    for cc in ("us", "gb", "au"):
        p = os.path.join(RAW, "ios", f"lookup__{cc}.json")
        if os.path.exists(p):
            for x in json.load(open(p))["results"]:
                out[("appstore", cc, str(x["trackId"]))] = (x.get("averageUserRating"), x.get("userRatingCount"), "iTunes Lookup API, 11 Dec 2026")
    with open(os.path.join(DATA, "ios", "ios_universe.csv"), newline="", encoding="utf-8") as f:
        for x in csv.DictReader(f):
            k = ("appstore", "us", x["app_id"])
            if k not in out and x["us_rating"]:
                out[k] = (float(x["us_rating"]), int(float(x["us_rating_count"] or 0)), "ios/ios_universe.csv")
    with open(os.path.join(DATA, "android", "gp_apps_master.csv"), newline="", encoding="utf-8") as f:
        for x in csv.DictReader(f):
            if x["score"]:
                out[("googleplay", "us", x["app_id"])] = (float(x["score"]), int(float(x["ratings"] or 0)), "android/gp_apps_master.csv")
    for fn in os.listdir(os.path.join(RAW, "gp")):
        if fn.startswith("app__"):
            d = json.load(open(os.path.join(RAW, "gp", fn)))
            out[("googleplay", "us", d["appId"])] = (d.get("score"), d.get("ratings"), "gplay.app, 11 Dec 2026")
    return out


def main():
    apps = json.load(open(os.path.join(HERE, "reviews_programs_brand_apps.json")))["apps"]
    app_order = [a["app"] for a in apps]
    rows = []
    with gzip.open(CORPUS, "rt", encoding="utf-8") as f:
        for line in f:
            r = json.loads(line)
            r["_d"] = pdate(r["date"])
            r["_text"] = T.full_text(r)
            r["_tags"] = T.tag_review(r["_text"])
            r["_recent"] = "recent" in r["sample"]
            r["_words"] = len(r["_text"].split())
            rows.append(r)
    alltime = store_alltime()
    exhausted = {}
    with open(os.path.join(OUT_DIR, "harvest_log_programs_brand.csv"), newline="", encoding="utf-8") as f:
        for x in csv.DictReader(f):
            exhausted[(x["store"], x["country"], x["app"], x["feed"])] = x["feed_exhausted"] == "1"
    groups = defaultdict(list)
    for r in rows:
        groups[(r["app"], r["store"], r["country"])].append(r)
    keys = sorted(groups, key=lambda k: (app_order.index(k[0]), k[1], 0 if k[2] == "us" else 1, k[2]))

    # ------------------------------------------------------------------ per app x store x country
    stats, monthly, versions, bursts = [], [], [], []
    for key in keys:
        app, store, cc = key
        g = groups[key]
        rec = sorted([r for r in g if r["_recent"]], key=lambda r: r["_d"])
        hel = [r for r in g if "helpful" in r["sample"]]
        truncated = not exhausted.get((store, cc, app, "recent"), True)  # feed still had older reviews
        first = rec[0]["_d"] if rec else None
        last = rec[-1]["_d"] if rec else None
        span_days = (last.date() - first.date()).days + 1 if rec else 0  # calendar days covered, inclusive
        cov90 = bool(rec) and (not truncated or first <= D90)
        cov365 = bool(rec) and (not truncated or first <= D365)
        r90 = [r["rating"] for r in rec if r["_d"] >= D90]
        r365 = [r["rating"] for r in rec if r["_d"] >= D365]
        at = alltime.get((store, cc, r_app_id := g[0]["app_id"]), ("", "", ""))
        dist = Counter(r["rating"] for r in rec)
        # reviews per month: full calendar months inside the recent span (first and last month are partial)
        bym = defaultdict(list)
        for r in rec:
            bym[r["date"][:7]].append(r["rating"])
        months = sorted(bym)
        full = months[1:-1] if truncated else months[:-1]  # if the feed is complete the first month is whole
        full12 = [m for m in full if m >= "2025-12"]
        per_month = round(sum(len(bym[m]) for m in full12) / len(full12), 1) if full12 else (round(len(rec) / max(span_days, 1) * 30.44, 1) if rec else "")
        for m in months:
            monthly.append({"app": app, "store": store, "country": cc, "month": m, "reviews": len(bym[m]), "mean_rating": mean(bym[m]),
                            "share_1_2_star": share(sum(1 for x in bym[m] if x <= 2), len(bym[m])),
                            "partial_month": int(m == months[-1] or (truncated and m == months[0]))})
        # developer replies (Google Play)
        rep = [r for r in rec if r.get("developer_reply")]
        delays = []
        neg = 0
        for r in rep:
            if r.get("reply_date"):
                d = (pdate(r["reply_date"]) - r["_d"]).total_seconds() / 86400
                if d >= 0:
                    delays.append(d)
                else:
                    neg += 1  # review edited after the reply
        low = [r for r in rec if r["rating"] <= 2]
        # prompted / inorganic signals
        short5 = [r for r in rec if r["rating"] == 5 and r["_words"] <= 5]
        byday = Counter(r["date"][:10] for r in rec)
        byday5s = Counter(r["date"][:10] for r in short5)
        med_day = statistics.median(byday.values()) if byday else 0
        burst_day, burst_n = (byday5s.most_common(1)[0] if byday5s else ("", 0))
        incent = [r for r in g if T.INCENTIVE.search(r["_text"])]
        nag = [r for r in g if T.PROMPT_NAG.search(r["_text"])]
        # bursts: days with >= 8 reviews, >= 6x the average daily volume of the recent sample and >= 85 % five-star
        base = len(rec) / max(span_days, 1)
        day_rows = defaultdict(list)
        for r in rec:
            day_rows[r["date"][:10]].append(r)
        app_bursts = []
        for d, rs_ in sorted(day_rows.items()):
            n5 = sum(1 for r in rs_ if r["rating"] == 5)
            if len(rs_) >= 8 and len(rs_) >= 6 * base and n5 / len(rs_) >= 0.85:
                app_bursts.append({"app": app, "store": store, "country": cc, "date": d, "reviews": len(rs_), "five_star": n5,
                                   "five_star_share": round(n5 / len(rs_), 3), "median_words": statistics.median(r["_words"] for r in rs_),
                                   "avg_reviews_per_day_recent_sample": round(base, 2), "ratio_to_average_day": round(len(rs_) / base, 1) if base else ""})
        bursts.extend(app_bursts)
        lens = [len(r["_text"]) for r in rec]
        stats.append({
            "app": app, "store": store, "country": cc, "app_id": r_app_id,
            "reviews_collected": len(g), "recent_sample": len(rec), "helpful_sample": len(hel),
            "helpful_only": sum(1 for r in g if r["sample"] == "helpful"),
            "recent_first_date": first.strftime("%Y-%m-%d") if first else "", "recent_last_date": last.strftime("%Y-%m-%d") if last else "",
            "recent_span_days": span_days, "recent_feed_truncated": int(truncated),
            "all_first_date": min(r["_d"] for r in g).strftime("%Y-%m-%d"), "all_last_date": max(r["_d"] for r in g).strftime("%Y-%m-%d"),
            **{f"star{i}": dist.get(i, 0) for i in range(1, 6)},
            **{f"star{i}_share": share(dist.get(i, 0), len(rec)) for i in range(1, 6)},
            "mean_rating_recent_sample": mean([r["rating"] for r in rec]),
            "mean_rating_helpful_sample": mean([r["rating"] for r in hel]),
            "avg_last_90d": mean(r90), "n_last_90d": len(r90), "window_90d_covered": int(cov90),
            "avg_last_12m": mean(r365), "n_last_12m": len(r365), "window_12m_covered": int(cov365),
            "store_alltime_avg": round(at[0], 3) if at[0] not in ("", None) else "", "store_alltime_ratings": at[1] if at[1] is not None else "",
            "store_alltime_source": at[2],
            "delta_90d_vs_alltime": round(mean(r90) - at[0], 2) if r90 and at[0] not in ("", None) else "",
            "delta_12m_vs_alltime": round(mean(r365) - at[0], 2) if r365 and at[0] not in ("", None) else "",
            "reviews_per_month": per_month,
            "reply_share": share(len(rep), len(rec)) if store == "googleplay" else "",
            "reply_share_1_2_star": share(sum(1 for r in low if r.get("developer_reply")), len(low)) if store == "googleplay" else "",
            "reply_share_last_12m": share(sum(1 for r in rec if r["_d"] >= D365 and r.get("developer_reply")), len(r365)) if store == "googleplay" else "",
            "median_reply_delay_days": round(statistics.median(delays), 1) if delays else "",
            "replies_dated_before_review": neg if store == "googleplay" else "",
            "share_1_2_star": share(len(low), len(rec)),
            "median_review_chars": int(statistics.median(lens)) if lens else "",
            "short_5star_share": share(len(short5), len(rec)),
            "short_5star_share_of_5star": share(len(short5), dist.get(5, 0)),
            "max_short_5star_per_day": burst_n, "max_short_5star_day": burst_day, "median_reviews_per_day": med_day,
            "five_star_burst_days": len(app_bursts),
            "largest_five_star_burst": (lambda b: f"{b['date']}: {b['reviews']} reviews, {b['five_star']} five-star")(max(app_bursts, key=lambda b: b["reviews"])) if app_bursts else "",
            "forced_rating_or_review_prompt_complaints": len(nag),
            "incentive_mentions": len(incent),
        })
        # rating by version (recent sample; versions with >= 8 reviews)
        byv = defaultdict(list)
        for r in rec:
            if r["version"]:
                byv[r["version"]].append(r)
        base = sum(r["rating"] for r in rec) / len(rec) if rec else 0
        for v, vs in byv.items():
            if len(vs) < 8:
                continue
            mv = sum(r["rating"] for r in vs) / len(vs)
            lowv = sum(1 for r in vs if r["rating"] <= 2) / len(vs)
            versions.append({"app": app, "store": store, "country": cc, "version": v, "reviews": len(vs), "mean_rating": round(mv, 2),
                             "share_1_2_star": round(lowv, 3), "first_review": min(r["date"] for r in vs)[:10], "last_review": max(r["date"] for r in vs)[:10],
                             "app_recent_mean": round(base, 2), "delta_vs_app_mean": round(mv - base, 2),
                             "backlash_flag": int(len(vs) >= 12 and (mv - base) <= -0.6)})
    versions.sort(key=lambda r: (app_order.index(r["app"]), r["store"], r["country"], r["first_review"]))
    wcsv("review_stats_programs_brand.csv", list(stats[0].keys()), stats)
    wcsv("monthly_ratings_programs_brand.csv", list(monthly[0].keys()), monthly)
    wcsv("version_ratings_programs_brand.csv", list(versions[0].keys()), versions)
    wcsv("review_bursts_programs_brand.csv", list(bursts[0].keys()), bursts)

    # ------------------------------------------------------------------ theme matrix
    themes = list(T.THEMES) + list(T.SEG_TAGS)
    tm = []

    def theme_rows(label_app, label_store, label_cc, basis, rs):
        n = len(rs)
        lo = [r for r in rs if r["rating"] <= 2]
        hi = [r for r in rs if r["rating"] >= 4]
        for th in themes:
            a = sum(1 for r in rs if th in r["_tags"])
            b = sum(1 for r in lo if th in r["_tags"])
            c = sum(1 for r in hi if th in r["_tags"])
            tm.append({"app": label_app, "store": label_store, "country": label_cc, "basis": basis, "theme": th,
                       "reviews": n, "theme_reviews": a, "share_all": share(a, n),
                       "reviews_1_2_star": len(lo), "theme_reviews_1_2_star": b, "share_within_1_2_star": share(b, len(lo)),
                       "reviews_4_5_star": len(hi), "theme_reviews_4_5_star": c, "share_within_4_5_star": share(c, len(hi)),
                       "mean_rating_of_theme_reviews": mean([r["rating"] for r in rs if th in r["_tags"]])})

    for key in keys:
        app, store, cc = key
        theme_rows(app, store, cc, "recent_sample", [r for r in groups[key] if r["_recent"]])
        theme_rows(app, store, cc, "all_collected", groups[key])
    for app in app_order:  # app pooled over stores / storefronts
        rs = [r for r in rows if r["app"] == app]
        theme_rows(app, "all", "all", "recent_sample", [r for r in rs if r["_recent"]])
        theme_rows(app, "all", "all", "all_collected", rs)
    for store in ("appstore", "googleplay"):
        rs = [r for r in rows if r["store"] == store]
        theme_rows("ALL APPS", store, "all", "recent_sample", [r for r in rs if r["_recent"]])
        theme_rows("ALL APPS", store, "all", "all_collected", rs)
    # like-for-like store comparison: apps present in both stores, US storefront, recent sample
    both = {a["app"] for a in apps if a["gp_id"]}
    for store in ("appstore", "googleplay"):
        theme_rows("APPS IN BOTH STORES", store, "us", "recent_sample", [r for r in rows if r["store"] == store and r["country"] == "us" and r["app"] in both and r["_recent"]])
    theme_rows("ALL APPS", "all", "all", "recent_sample", [r for r in rows if r["_recent"]])
    theme_rows("ALL APPS", "all", "all", "all_collected", rows)
    wcsv("theme_matrix_programs_brand.csv", list(tm[0].keys()), tm)

    # ------------------------------------------------------------------ competitor mentions
    cm = defaultdict(lambda: {"mentions": 0, "from_competitor": 0, "to_competitor": 0, "mixed": 0, "unclear": 0, "ratings": []})
    snippets = []
    for r in rows:
        for name, direction, snip in T.competitor_mentions(r["app"], r["_text"]):
            for k in ((r["app"], r["store"], name), (r["app"], "all", name), ("ALL APPS", r["store"], name), ("ALL APPS", "all", name)):
                c = cm[k]
                c["mentions"] += 1
                c[direction] += 1
                c["ratings"].append(r["rating"])
            snippets.append({"rid": r["rid"], "app": r["app"], "store": r["store"], "rating": r["rating"], "date": r["date"][:10],
                             "competitor": name, "direction": direction, "snippet": snip})
    cmr = []
    for (app, store, name), c in cm.items():
        cmr.append({"app": app, "store": store, "competitor": name, "competitor_type": T.COMPETITOR_TYPE[name], "reviews_mentioning": c["mentions"],
                    "from_competitor": c["from_competitor"], "to_competitor": c["to_competitor"], "mixed": c["mixed"], "unclear": c["unclear"],
                    "mean_rating_of_mentioning_reviews": mean(c["ratings"]),
                    "share_1_2_star": share(sum(1 for x in c["ratings"] if x <= 2), len(c["ratings"]))})
    order = {a: i for i, a in enumerate(["ALL APPS"] + app_order)}
    cmr.sort(key=lambda r: (order[r["app"]], {"all": 0, "appstore": 1, "googleplay": 2}[r["store"]], -r["reviews_mentioning"], r["competitor"]))
    wcsv("competitor_mentions_programs_brand.csv", list(cmr[0].keys()), cmr)
    os.makedirs(SCRATCH, exist_ok=True)
    with open(os.path.join(SCRATCH, "competitor_snippets.jsonl"), "w", encoding="utf-8") as f:
        for s in snippets:
            f.write(json.dumps(s, ensure_ascii=False) + "\n")
    print(f"corpus: {len(rows)} reviews; recent sample {sum(1 for r in rows if r['_recent'])}; competitor mentions {len(snippets)}")


if __name__ == "__main__":
    main()
