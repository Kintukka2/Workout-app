#!/usr/bin/env python3
"""Statistics for the mass-market review corpus (reviews_massmarket.jsonl.gz).

Writes into ../reviews/massmarket/ :
  review_stats_massmarket.csv        per app x store x country: volume, date span, star mix,
                                     recent averages vs the store's all-time average, review velocity,
                                     developer replies (Google Play)
  monthly_reviews_massmarket.csv     reviews and average rating per calendar month
  rating_by_version_massmarket.csv   rating by app version (versions with >= 10 reviews)
  theme_matrix_massmarket.csv        shared theme dictionary: share overall / in 1-2 star / in 4-5 star
  segment_flags_massmarket.csv       segment-specific flags, same layout as the theme matrix
  competitor_mentions_massmarket.csv competitor names in review text, with direction
  competitor_mention_snippets_massmarket.csv  one row per mention (snippet, stars, direction)
  inorganic_signals_massmarket.csv   prompted / inorganic review signals
  reply_templates_massmarket.csv     most frequent developer reply openings (Google Play)

Basis: unless a column says otherwise, shares are computed on the NEWEST sample
(App Store "mostrecent" feed, Google Play sort NEWEST).  The "most helpful" sample
is biased towards long critical reviews; it is used for reading and quotes and for
competitor mentions, not for shares.

All-time store averages are store-reported figures taken from the project datasets
harvested on 11 December 2026 (ios/ios_apps_master.csv, android/gp_apps_master.csv).
They cover every star rating, with or without text; the review samples cover written
reviews only.
"""
import collections
import csv
import datetime as dt
import gzip
import json
import os
import re
import statistics
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from reviews_massmarket_themes import (THEMES, FLAGS, COMPETITOR_RX, full_text)  # noqa: E402

DATA = os.path.normpath(os.path.join(HERE, ".."))
OUT = os.path.join(DATA, "reviews", "massmarket")
CORPUS = os.path.join(OUT, "reviews_massmarket.jsonl.gz")
ROSTER = json.load(open(os.path.join(HERE, "reviews_massmarket_roster.json"), encoding="utf-8"))["apps"]
OVERRIDES = os.path.join(HERE, "reviews_massmarket_competitor_overrides.csv")

AS_OF = dt.datetime(2026, 12, 11, 8, 30, tzinfo=dt.timezone.utc)
CUT_90 = AS_OF - dt.timedelta(days=90)
CUT_365 = AS_OF - dt.timedelta(days=365)
CAPS = {("app_store", "us"): 500, ("app_store", "au"): 200, ("app_store", "gb"): 200, ("google_play", "us"): 900}


# developer replies that ask the reviewer to give / change to a five-star rating
ASK_STARS = re.compile(r"(?:give|giving|rate|rating|leave|leaving|updat\w+|upgrad\w+|chang\w+|reconsider\w*|consider\w*|earn)\b.{0,60}(?:5[- ]?stars?|five[- ]stars?)"
                       r"|hopefully more stars", re.I)


def parse(s):
    return dt.datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc)


def pct(a, b, nd=1):
    return round(100.0 * a / b, nd) if b else ""


def mean(xs, nd=2):
    xs = list(xs)
    return round(statistics.mean(xs), nd) if xs else ""


def words(t):
    return len(re.findall(r"[^\W_]+", t or "", re.UNICODE))


def norm_text(t):
    t = (t or "").lower()
    t = re.sub(r"[^\w\s]", " ", t, flags=re.UNICODE)
    return re.sub(r"\s+", " ", t).strip()


def write_csv(name, cols, rows):
    path = os.path.join(OUT, name)
    with open(path, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {name}: {len(rows)} rows")


# ----------------------------------------------------------------------------------------------
# load
# ----------------------------------------------------------------------------------------------
recs = [json.loads(l) for l in gzip.open(CORPUS, "rt", encoding="utf-8")]
for r in recs:
    r["_dt"] = parse(r["date"])
    r["_txt"] = full_text(r)
    r["_themes"] = {t for t, p in THEMES.items() if p.search(r["_txt"])}
    r["_flags"] = {t for t, p in FLAGS.items() if p.search(r["_txt"])}
    r["_new"] = r["sample"] in ("newest", "both")
    r["_w"] = words(r["text"])

ios_master = {r["app_id"]: r for r in csv.DictReader(open(os.path.join(DATA, "ios", "ios_apps_master.csv"), encoding="utf-8"))}
gp_master = {r["app_id"]: r for r in csv.DictReader(open(os.path.join(DATA, "android", "gp_apps_master.csv"), encoding="utf-8"))}
roster_by_key = {a["key"]: a for a in ROSTER}
order = {a["key"]: i for i, a in enumerate(ROSTER)}


def fnum(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def alltime(store, country, app_id):
    """(average, rating count, extra dict) as reported by the store on 11 Dec 2026."""
    if store == "app_store":
        m = ios_master.get(app_id, {})
        return fnum(m.get(f"avg_rating_{country}")), fnum(m.get(f"rating_count_{country}")), {}
    m = gp_master.get(app_id, {})
    h = [fnum(m.get(f"hist_{i}")) or 0 for i in range(1, 6)]
    tot = sum(h)
    extra = {}
    if tot:
        extra = {"store_hist_pct_1_2": round(100 * (h[0] + h[1]) / tot, 1), "store_hist_pct_5": round(100 * h[4] / tot, 1)}
    extra["gp_ad_supported"] = m.get("ad_supported", "")
    extra["gp_max_installs"] = m.get("max_installs", "")
    return fnum(m.get("score")), fnum(m.get("ratings")), extra


groups = collections.defaultdict(list)
for r in recs:
    groups[(r["app_key"], r["store"], r["country"])].append(r)
gkeys = sorted(groups, key=lambda k: (order[k[0]], k[1], {"us": 0, "gb": 1, "au": 2}[k[2]]))

# ----------------------------------------------------------------------------------------------
# 1. review_stats
# ----------------------------------------------------------------------------------------------
stats_rows, monthly_rows, version_rows, reply_tpl_rows = [], [], [], []
for key in gkeys:
    app_key, store, cc = key
    a = roster_by_key[app_key]
    rs = groups[key]
    new = sorted((r for r in rs if r["_new"]), key=lambda r: r["_dt"])
    cap = CAPS[(store, cc)]
    capped = len(new) >= cap
    first, last = new[0]["_dt"], new[-1]["_dt"]
    span_days = max((last - first).total_seconds() / 86400.0, 1.0)
    stars = collections.Counter(r["rating"] for r in new)
    n = len(new)
    at_avg, at_n, extra = alltime(store, cc, rs[0]["app_id"])

    def window(cut, days):
        w = [r for r in new if r["_dt"] >= cut]
        covered = days if (not capped or first <= cut) else round((AS_OF - first).total_seconds() / 86400.0, 1)
        return mean(r["rating"] for r in w), len(w), covered

    a90, n90, c90 = window(CUT_90, 90)
    a365, n365, c365 = window(CUT_365, 365)
    row = {
        "app_key": app_key, "app": a["app"], "publisher": a["publisher"], "role": a["role"], "store": store,
        "country": cc, "app_id": rs[0]["app_id"],
        "reviews_collected": len(rs), "n_newest": n, "n_helpful_only": len(rs) - n, "newest_feed_capped": capped,
        "date_first_all": min(r["date"] for r in rs)[:10], "date_last_all": max(r["date"] for r in rs)[:10],
        "newest_date_first": first.strftime("%Y-%m-%d"), "newest_date_last": last.strftime("%Y-%m-%d"),
        "newest_span_days": round(span_days, 1),
        "reviews_per_month": round(n / span_days * 30.44, 1),
        "avg_rating_newest": mean(r["rating"] for r in new),
        "avg_rating_last_90d": a90, "n_last_90d": n90, "days_covered_90d": c90,
        "avg_rating_last_12m": a365, "n_last_12m": n365, "days_covered_12m": c365,
        "store_alltime_avg": at_avg if at_avg is not None else "", "store_alltime_ratings": int(at_n) if at_n else "",
        "diff_90d_vs_alltime": round(a90 - at_avg, 2) if (a90 != "" and at_avg) else "",
        "diff_12m_vs_alltime": round(a365 - at_avg, 2) if (a365 != "" and at_avg) else "",
        "pct_low_1_2": pct(stars[1] + stars[2], n), "pct_high_4_5": pct(stars[4] + stars[5], n),
        "median_text_words": statistics.median(r["_w"] for r in new),
        "pct_reviews_le3_words": pct(sum(1 for r in new if r["_w"] <= 3), n),
        "avg_rating_helpful_only": mean(r["rating"] for r in rs if not r["_new"]),
    }
    for s in range(1, 6):
        row[f"star{s}"] = stars[s]
        row[f"pct_star{s}"] = pct(stars[s], n)
    row.update(extra)
    # developer replies (Google Play only; the App Store RSS has no developer responses)
    if store == "google_play":
        rep = [r for r in new if r["developer_reply"]]
        low = [r for r in new if r["rating"] <= 2]
        high = [r for r in new if r["rating"] >= 4]
        delays = []
        for r in rep:
            if r["reply_date"]:
                d = (parse(r["reply_date"]) - r["_dt"]).total_seconds() / 3600.0
                if d >= 0:
                    delays.append(d)
        opening = collections.Counter(re.sub(r"\s+", " ", (r["developer_reply"] or "").replace("[name]", "").lower()).strip()[:60] for r in rep)
        templ = sum(c for k, c in opening.items() if c >= 5)
        ask = [r for r in rep if ASK_STARS.search(r["developer_reply"])]
        row.update({
            "n_replies_asking_for_5_stars": len(ask), "pct_replies_asking_for_5_stars": pct(len(ask), len(rep)),
            "replies_asking_5_stars_by_review_rating": "; ".join(f"{k}*:{v}" for k, v in sorted(collections.Counter(r["rating"] for r in ask).items())),
            "n_replies": len(rep), "pct_with_reply": pct(len(rep), n),
            "pct_low_with_reply": pct(sum(1 for r in low if r["developer_reply"]), len(low)),
            "pct_high_with_reply": pct(sum(1 for r in high if r["developer_reply"]), len(high)),
            "median_reply_delay_hours": round(statistics.median(delays), 1) if delays else "",
            "p90_reply_delay_hours": round(sorted(delays)[int(0.9 * (len(delays) - 1))], 1) if delays else "",
            "n_reply_delays_used": len(delays),
            "pct_replies_with_repeated_opening": pct(templ, len(rep)),
            "distinct_reply_texts": len({r["developer_reply"] for r in rep}),
        })
        for k, c in opening.most_common(5):
            reply_tpl_rows.append({"app_key": app_key, "app": a["app"], "n_replies": len(rep), "count": c,
                                   "share_of_replies_pct": pct(c, len(rep)), "reply_opening_first_60_chars": k})
    stats_rows.append(row)

    # monthly
    bym = collections.defaultdict(list)
    for r in new:
        bym[r["date"][:7]].append(r)
    for m in sorted(bym):
        v = bym[m]
        m_start = dt.datetime(int(m[:4]), int(m[5:7]), 1, tzinfo=dt.timezone.utc)
        complete = (not capped or first <= m_start) and m != AS_OF.strftime("%Y-%m")
        monthly_rows.append({"app_key": app_key, "app": a["app"], "store": store, "country": cc, "month": m,
                             "n_reviews": len(v), "avg_rating": mean(r["rating"] for r in v),
                             "pct_low_1_2": pct(sum(1 for r in v if r["rating"] <= 2), len(v)),
                             "month_complete_in_sample": complete})
    # versions
    byv = collections.defaultdict(list)
    for r in new:
        byv[r["version"] or "(none)"].append(r)
    app_mean = statistics.mean(r["rating"] for r in new)
    for v, lst in sorted(byv.items(), key=lambda kv: min(r["_dt"] for r in kv[1])):
        if len(lst) < 10:
            continue
        version_rows.append({"app_key": app_key, "app": a["app"], "store": store, "country": cc, "version": v,
                             "n_reviews": len(lst), "avg_rating": mean(r["rating"] for r in lst),
                             "pct_low_1_2": pct(sum(1 for r in lst if r["rating"] <= 2), len(lst)),
                             "diff_vs_app_sample_mean": round(statistics.mean(r["rating"] for r in lst) - app_mean, 2),
                             "first_review": min(r["date"] for r in lst)[:10], "last_review": max(r["date"] for r in lst)[:10]})

stat_cols = ["app_key", "app", "publisher", "role", "store", "country", "app_id", "reviews_collected", "n_newest",
             "n_helpful_only", "newest_feed_capped", "date_first_all", "date_last_all", "newest_date_first",
             "newest_date_last", "newest_span_days", "reviews_per_month", "star1", "star2", "star3", "star4", "star5",
             "pct_star1", "pct_star2", "pct_star3", "pct_star4", "pct_star5", "pct_low_1_2", "pct_high_4_5",
             "avg_rating_newest", "avg_rating_last_90d", "n_last_90d", "days_covered_90d", "avg_rating_last_12m",
             "n_last_12m", "days_covered_12m", "store_alltime_avg", "store_alltime_ratings", "diff_90d_vs_alltime",
             "diff_12m_vs_alltime", "store_hist_pct_1_2", "store_hist_pct_5", "gp_ad_supported", "gp_max_installs",
             "n_replies", "pct_with_reply", "pct_low_with_reply", "pct_high_with_reply", "median_reply_delay_hours",
             "p90_reply_delay_hours", "n_reply_delays_used", "pct_replies_with_repeated_opening", "distinct_reply_texts",
             "n_replies_asking_for_5_stars", "pct_replies_asking_for_5_stars", "replies_asking_5_stars_by_review_rating",
             "median_text_words", "pct_reviews_le3_words", "avg_rating_helpful_only"]
write_csv("review_stats_massmarket.csv", stat_cols, stats_rows)
write_csv("monthly_reviews_massmarket.csv", ["app_key", "app", "store", "country", "month", "n_reviews", "avg_rating",
                                             "pct_low_1_2", "month_complete_in_sample"], monthly_rows)
write_csv("rating_by_version_massmarket.csv", ["app_key", "app", "store", "country", "version", "n_reviews", "avg_rating",
                                               "pct_low_1_2", "diff_vs_app_sample_mean", "first_review", "last_review"], version_rows)
write_csv("reply_templates_massmarket.csv", ["app_key", "app", "n_replies", "count", "share_of_replies_pct",
                                             "reply_opening_first_60_chars"], reply_tpl_rows)

# ----------------------------------------------------------------------------------------------
# 2. theme matrix and segment flags (newest sample)
# ----------------------------------------------------------------------------------------------
MASS = [a["key"] for a in ROSTER if a["key"] != "planet_fitness"]
CORE15 = [a["key"] for a in ROSTER if a["role"] == "core" and a["key"] != "planet_fitness"]
PUBLISHERS = sorted({a["publisher"] for a in ROSTER})
QUIZ_FUNNEL = ["betterme", "muscle_booster", "fitcoach", "madmuscles", "justfit", "lazyfit", "fitness_coach_luni"]
LEAP = [a["key"] for a in ROSTER if a["publisher"] == "Leap Fitness"]


def scopes():
    """Yield (scope_type, scope_name, publisher, store, country, reviews)."""
    for key in gkeys:
        a = roster_by_key[key[0]]
        yield "app", a["app"], a["publisher"], key[1], key[2], key[0], [r for r in groups[key] if r["_new"]]
    for store in ("app_store", "google_play"):
        sel = lambda keys: [r for r in recs if r["_new"] and r["store"] == store and r["country"] == "us" and r["app_key"] in keys]
        yield "segment", "ALL mass-market core apps (15, excl. Planet Fitness)", "", store, "us", "_core15", sel(CORE15)
        yield "segment", "ALL mass-market apps incl. extras (excl. Planet Fitness)", "", store, "us", "_mass_all", sel(MASS)
        yield "segment", "Quiz-funnel subscription apps (BetterMe, Muscle Booster, FitCoach, MadMuscles, JustFit, LazyFit, Fitness Coach Luni)", "", store, "us", "_quiz_funnel", sel(QUIZ_FUNNEL)
        yield "segment", "Leap Fitness apps (ad-supported freemium)", "Leap Fitness", store, "us", "_leap", sel(LEAP)
        for p in PUBLISHERS:
            keys = [a["key"] for a in ROSTER if a["publisher"] == p]
            rs = sel(keys)
            if rs and len(keys) > 1:
                yield "publisher", p, p, store, "us", "_pub_" + re.sub(r"\W+", "_", p.lower()), rs


def matrix(tagset_name, names):
    rows = []
    for stype, sname, pub, store, cc, skey, rs in scopes():
        low = [r for r in rs if r["rating"] <= 2]
        high = [r for r in rs if r["rating"] >= 4]
        for t in names:
            ca = sum(1 for r in rs if t in r[tagset_name])
            cl = sum(1 for r in low if t in r[tagset_name])
            ch = sum(1 for r in high if t in r[tagset_name])
            rows.append({"scope_type": stype, "scope_key": skey, "scope": sname, "publisher": pub, "store": store,
                         "country": cc, "theme": t, "n_reviews": len(rs), "n_low_1_2": len(low), "n_high_4_5": len(high),
                         "count_all": ca, "share_all_pct": pct(ca, len(rs)), "count_low": cl, "share_low_pct": pct(cl, len(low)),
                         "count_high": ch, "share_high_pct": pct(ch, len(high))})
    return rows


mcols = ["scope_type", "scope_key", "scope", "publisher", "store", "country", "theme", "n_reviews", "n_low_1_2",
         "n_high_4_5", "count_all", "share_all_pct", "count_low", "share_low_pct", "count_high", "share_high_pct"]
theme_rows = matrix("_themes", list(THEMES))
flag_rows = matrix("_flags", list(FLAGS))
write_csv("theme_matrix_massmarket.csv", mcols, theme_rows)
write_csv("segment_flags_massmarket.csv", mcols, flag_rows)

# ----------------------------------------------------------------------------------------------
# 3. competitor mentions (all samples, all countries)
# ----------------------------------------------------------------------------------------------
TO_APP = re.compile(
    r"(?:switch(?:ed|ing)?|mov(?:ed|ing)|came|coming|chang(?:ed|ing)|migrat\w+|convert\w*) (?:over )?from|(?:better|easier|cheaper|simpler|more \w+) than"
    r"|(?:used|use) to use|(?:instead of|rather than|over|unlike|beats|replaced|replaces|ditched|dropped|cancel(?:l)?ed|deleted|left|quit|stopped using)"
    r"|(?:tried|used|had|was (?:using|on|with)|been (?:using|on)|after (?:using|trying)|previously|before (?:this|i)|years? (?:of|with|on))", re.I)
TO_COMP = re.compile(
    r"(?:switch(?:ed|ing)?|mov(?:ed|ing)|go(?:ing)?|went|back) (?:back )?(?:over )?to|(?:stick|sticking|stay|staying) with|(?:i'?ll|i will|just|rather|better off|might as well) (?:use|using|go|try|stick|watch)"
    r"|(?:is|are|was|were|it'?s) (?:so much |much |way |far |a lot |actually |still )?(?:better|easier|cheaper|free|superior)|(?:recommend|prefer|try|use|download|get) (?:the )?$"
    r"|(?:free|for free|cheaper|better) (?:on|with|at|from|in)|not as good as|(?:can'?t|doesn'?t|cannot|does not) (?:compare|compete)|(?:worse|less \w+) than", re.I)


YT_AD = re.compile(r"ads? on you ?tube|you ?tube ads?|advert\w+ on you ?tube|commercial on you ?tube|you ?tube advert|you ?tube platform with|you ?tube did me|you ?tuber\b", re.I)
YT_FEATURE = re.compile(r"you ?tube (?:links?|demo|tutorial|music|tv|vedi|videos? (?:for instruction|which show|that explain|to show|they hand))|link\w* (?:to )?(?:a )?you ?tube|redirects? you to you ?tube"
                        r"|is a you ?tube link|(?:love|like|appreciate) the you ?tube|from you ?tube videos they|have you ?tube to watch|casts? (?:fine )?from you ?tube|listening to you ?tube"
                        r"|on you ?tube while|sponsor on you ?tube|subscribe to \w+ on you ?tube|record a you ?tube|email, you ?tube|links to you ?tube", re.I)
YT_TO_APP = re.compile(r"better than (?:those |any |the )?you ?tube|unlike you ?tube|instead of you ?tube|used to (?:watch|follow|use|do)\b.{0,40}you ?tube|tried\b.{0,40}you ?tube"
                       r"|(?:drive|will|time|patience) to (?:find|search|look)\b.{0,40}you ?tube|trawling through you ?tube|trying to find the right you ?tube|looking at you ?tube"
                       r"|done lots of you ?tube|don'?t want to watch \w+ on you ?tube|stuck using you ?tube", re.I)
PT_TO_APP = re.compile(r"(?:like|as if|feels? like|felt like) (?:i |you |we )?(?:have|having|had|got|a|an|my|your|i'?m (?:with|working with))\b.{0,30}personal trainer"
                       r"|(?:my|your|his|her) (?:own |very own |pocket |new |back ?up |virtual )*personal trainer|personal trainer (?:in|at|on|right|by|with you|there|24|for \$|for a fraction|at home|incorporated)"
                       r"|(?:cheaper|better|easier|more effective|less expensive) th[ae]n (?:a |an |any |getting a |paying a |hiring a |my )?(?:gym or |gym membership or (?:actual )?)?personal trainer"
                       r"|fraction of (?:the cost|the price|what)|(?:can'?t|cannot|couldn'?t|could not|can not) afford (?:a |an )?personal trainer|(?:don'?t|no|without|not) (?:need|needing|want)(?: for)? (?:a |an )?personal trainer"
                       r"|(?:stopped paying|wasting money on|spend money on|enough money for|compared to (?:a |getting a |a gym membership or actual )?|transition from seeing|next best thing to having|mimics what|same to the one i had with|acts like|is like|virtual|free|best) (?:a |an |my )?personal trainer"
                       r"|personal trainer (?:app|for my close)|had (?:a |few |a few )?personal trainers? (?:before|come|years ago|that)|worked with personal trainers|exercised with a personal trainer|paid lots of money for a personal trainer", re.I)
PT_TO_COMP = re.compile(r"stick with my personal trainer|(?:needed|need) is a human personal trainer|would get a personal trainer|have a personal trainer for the same price|between a personal trainer|get a plan from an actual", re.I)
PT_SELF = re.compile(r"(?:i'?m|i am|as|was|i as) (?:a |an )?(?:professional |retired |really fit |certified |former |licensed )*personal trainer", re.I)


def direction(name, text, s, e, rating):
    """Return (direction, mention_type).  direction in favours_this_app / favours_competitor / unclear."""
    ctx = text[max(0, s - 120):e + 90]
    if name == "YouTube":
        if YT_AD.search(ctx):
            return "unclear", "where_the_app_was_advertised"
        if YT_FEATURE.search(ctx):
            return "unclear", "in_app_youtube_links_or_other"
        if YT_TO_APP.search(ctx):
            return "favours_this_app", "replaced_youtube_workouts"
        if rating <= 3:
            return "favours_competitor", "free_on_youtube"
        return "unclear", "other"
    if name == "Personal trainer (human)":
        if PT_SELF.search(ctx):
            return "unclear", "reviewer_is_or_was_a_trainer"
        if PT_TO_COMP.search(ctx):
            return "favours_competitor", "would_rather_have_a_human_trainer"
        if PT_TO_APP.search(ctx) and rating >= 3:
            return "favours_this_app", "app_as_personal_trainer_substitute"
        return "unclear", "other"
    before = text[max(0, s - 70):s].lower()
    after = text[e:e + 70].lower()
    to_app = bool(TO_APP.search(before))
    to_comp = bool(TO_COMP.search(before)) or bool(re.match(r"\s*(?:app )?(?:is|was|are|has|does|did|offers?|gives?|lets?) (?:so much |much |way |far |a lot |actually |still )?(?:better|easier|cheaper|free|superior|more|it)", after))
    if to_app and not to_comp:
        return "favours_this_app", "heuristic"
    if to_comp and not to_app:
        return "favours_competitor", "heuristic"
    return "unclear", "heuristic"


# manual direction codes for mentions that were read one by one (keyed by the first 8 characters of rid)
overrides = {}
if os.path.exists(OVERRIDES):
    for r in csv.DictReader(open(OVERRIDES, encoding="utf-8")):
        overrides[(r["rid8"], r["competitor"])] = (r["direction"], r.get("note", ""))

SELF = {"betterme": {"BetterMe"}, "justfit": {"JustFit"}, "muscle_booster": {"Muscle Booster"}, "madmuscles": {"MadMuscles"},
        "lazyfit": {"LazyFit"}, "fitcoach": {"FitCoach"}, "gymverse": {"Gymverse"},
        "fitify": {"Fitify"}, "seven": {"Seven (app)"}, "planet_fitness": {"Planet Fitness"},
        "home_workout": {"Leap Fitness apps"}, "six_pack": {"Leap Fitness apps"}, "gym_workout_tracker_leap": {"Leap Fitness apps"},
        "thirty_day_fitness_leap": {"Leap Fitness apps"}, "fitness_coach_leap": {"Leap Fitness apps"},
        "workout_for_women_leap": {"Leap Fitness apps"}}
snip_rows = []
for r in recs:
    txt = r["_txt"]
    for name, (p, kind) in COMPETITOR_RX.items():
        if name in SELF.get(r["app_key"], set()):
            continue
        m = p.search(txt)
        if not m:
            continue
        s, e = m.start(), m.end()
        d, mtype = direction(name, txt, s, e, r["rating"])
        src = "rule"
        if (r["rid"][:8], name) in overrides:
            d, note = overrides[(r["rid"][:8], name)]
            mtype = note or mtype
            src = "manual"
        snippet = re.sub(r"\s+", " ", txt[max(0, s - 110):e + 110]).strip()
        snip_rows.append({"app_key": r["app_key"], "app": r["app"], "store": r["store"], "country": r["country"],
                          "date": r["date"][:10], "rating": r["rating"], "competitor": name, "kind": kind,
                          "direction": d, "mention_type": mtype, "direction_source": src,
                          "snippet": snippet, "rid": r["rid"]})
snip_rows.sort(key=lambda x: (order[x["app_key"]], x["store"], x["competitor"], x["date"]))
write_csv("competitor_mention_snippets_massmarket.csv",
          ["app_key", "app", "store", "country", "date", "rating", "competitor", "kind", "direction", "mention_type", "direction_source", "snippet", "rid"],
          [x for x in snip_rows if x["direction"] != "not_a_mention"])
agg = collections.defaultdict(list)
for x in snip_rows:
    if x["direction"] == "not_a_mention":
        continue
    agg[(x["app_key"], x["app"], x["store"], x["competitor"], x["kind"])].append(x)
comp_rows = []
for (app_key, app, store, comp, kind), lst in sorted(agg.items(), key=lambda kv: (order[kv[0][0]], kv[0][2], -len(kv[1]))):
    c = collections.Counter(x["direction"] for x in lst)
    comp_rows.append({"app_key": app_key, "app": app, "store": store, "competitor": comp, "kind": kind, "mentions": len(lst),
                      "favours_this_app": c["favours_this_app"], "favours_competitor": c["favours_competitor"],
                      "unclear": c["unclear"], "avg_rating_of_mentioning_reviews": mean(x["rating"] for x in lst),
                      "manually_checked": sum(1 for x in lst if x["direction_source"] == "manual"),
                      "date_first": min(x["date"] for x in lst), "date_last": max(x["date"] for x in lst)})
# totals across the mass-market apps (Planet Fitness kept separate)
tot = collections.defaultdict(list)
for x in snip_rows:
    if x["direction"] == "not_a_mention":
        continue
    grp = "ALL mass-market apps (excl. Planet Fitness)" if x["app_key"] != "planet_fitness" else None
    if grp:
        tot[(grp, x["competitor"], x["kind"])].append(x)
for (grp, comp, kind), lst in sorted(tot.items(), key=lambda kv: -len(kv[1])):
    c = collections.Counter(x["direction"] for x in lst)
    comp_rows.append({"app_key": "_all_mass", "app": grp, "store": "both", "competitor": comp, "kind": kind, "mentions": len(lst),
                      "favours_this_app": c["favours_this_app"], "favours_competitor": c["favours_competitor"],
                      "unclear": c["unclear"], "avg_rating_of_mentioning_reviews": mean(x["rating"] for x in lst),
                      "manually_checked": sum(1 for x in lst if x["direction_source"] == "manual"),
                      "date_first": min(x["date"] for x in lst), "date_last": max(x["date"] for x in lst)})
write_csv("competitor_mentions_massmarket.csv",
          ["app_key", "app", "store", "competitor", "kind", "mentions", "favours_this_app", "favours_competitor", "unclear",
           "avg_rating_of_mentioning_reviews", "manually_checked", "date_first", "date_last"], comp_rows)

# ----------------------------------------------------------------------------------------------
# 4. prompted / inorganic review signals (newest sample)
# ----------------------------------------------------------------------------------------------
inorg_rows = []
for key in gkeys:
    app_key, store, cc = key
    a = roster_by_key[app_key]
    new = [r for r in groups[key] if r["_new"]]
    n = len(new)
    five = [r for r in new if r["rating"] == 5]
    short5 = [r for r in five if r["_w"] <= 5]
    vshort5 = [r for r in five if r["_w"] <= 2]
    le5 = [r for r in new if r["_w"] <= 5]
    # repeated phrasing: identical normalised texts of >= 3 words
    norm = collections.Counter(norm_text(r["text"]) for r in new if r["_w"] >= 3)
    dup = {t: c for t, c in norm.items() if c >= 2}
    dup_reviews = sum(dup.values())
    top_dup = sorted(dup.items(), key=lambda kv: -kv[1])[:5]
    # all lengths: the five most frequent normalised texts
    norm_all = collections.Counter(norm_text(r["text"]) for r in new if r["text"])
    top_all = norm_all.most_common(5)
    # daily bursts of short 5-star reviews
    by_day = collections.Counter(r["date"][:10] for r in short5)
    all_day = collections.Counter(r["date"][:10] for r in new)
    days = sorted(all_day)
    full_days = days[1:] if len(days) > 2 else days           # the oldest day of a capped window is partial
    counts = [by_day.get(d, 0) for d in full_days]
    med = statistics.median(counts) if counts else 0
    mx_day, mx = (max(((d, by_day.get(d, 0)) for d in full_days), key=lambda t: t[1]) if full_days else ("", 0))
    thr = max(8, 3 * med)
    burst_days = [(d, by_day[d]) for d in full_days if by_day.get(d, 0) >= thr]
    early5 = [r for r in five if "early_review" in r["_flags"]]
    prompt = [r for r in new if "rating_prompt_mention" in r["_flags"]]
    at_avg, at_n, extra = alltime(store, cc, new[0]["app_id"])
    w5 = [r["_w"] for r in five]
    inorg_rows.append({
        "app_key": app_key, "app": a["app"], "publisher": a["publisher"], "store": store, "country": cc, "n_newest": n,
        "pct_5star": pct(len(five), n), "median_words_5star": statistics.median(w5) if w5 else "",
        "pct_5star_reviews_le2_words": pct(len(vshort5), len(five)), "pct_5star_reviews_le5_words": pct(len(short5), len(five)),
        "pct_of_le5_word_reviews_that_are_5star": pct(sum(1 for r in le5 if r["rating"] == 5), len(le5)),
        "n_le5_word_reviews": len(le5),
        "pct_reviews_in_duplicate_texts_ge3_words": pct(dup_reviews, n),
        "top_repeated_texts_ge3_words": " | ".join(f"{t[:60]} x{c}" for t, c in top_dup),
        "top_texts_any_length": " | ".join(f"{t[:40]} x{c}" for t, c in top_all),
        "median_daily_short_5star": med, "max_daily_short_5star": mx, "max_day": mx_day,
        "burst_days_ge_max8_or_3x_median": "; ".join(f"{d}:{c}" for d, c in burst_days[:12]), "n_burst_days": len(burst_days),
        "n_days_in_window": len(full_days),
        "pct_5star_early_review_wording": pct(len(early5), len(five)),
        "n_rating_prompt_mentions": len(prompt), "pct_rating_prompt_mentions": pct(len(prompt), n, 2),
        "avg_rating_newest_written": mean(r["rating"] for r in new), "store_alltime_avg": at_avg if at_avg is not None else "",
        "gap_alltime_minus_written": round(at_avg - statistics.mean(r["rating"] for r in new), 2) if at_avg else "",
        "pct_5star_no_version_field": pct(sum(1 for r in five if not r["version"]), len(five)) if store == "google_play" else "",
    })
write_csv("inorganic_signals_massmarket.csv",
          ["app_key", "app", "publisher", "store", "country", "n_newest", "pct_5star", "median_words_5star",
           "pct_5star_reviews_le2_words", "pct_5star_reviews_le5_words", "pct_of_le5_word_reviews_that_are_5star",
           "n_le5_word_reviews", "pct_reviews_in_duplicate_texts_ge3_words", "top_repeated_texts_ge3_words",
           "top_texts_any_length", "median_daily_short_5star", "max_daily_short_5star", "max_day",
           "burst_days_ge_max8_or_3x_median", "n_burst_days", "n_days_in_window", "pct_5star_early_review_wording",
           "n_rating_prompt_mentions", "pct_rating_prompt_mentions", "avg_rating_newest_written", "store_alltime_avg",
           "gap_alltime_minus_written", "pct_5star_no_version_field"], inorg_rows)

# cross-app duplicates: the same >= 5-word normalised text under two or more apps
x = collections.defaultdict(set)
xc = collections.Counter()
for r in recs:
    if r["_new"] and r["_w"] >= 5:
        t = norm_text(r["text"])
        x[t].add((r["app_key"], r["store"]))
        xc[t] += 1
cross = [(t, sorted(v), xc[t]) for t, v in x.items() if len({k for k, _ in v}) >= 2]
cross.sort(key=lambda z: -z[2])
write_csv("cross_app_duplicate_texts_massmarket.csv", ["text_normalised", "n_reviews", "apps"],
          [{"text_normalised": t[:160], "n_reviews": c, "apps": "; ".join(f"{k}/{s}" for k, s in v)} for t, v, c in cross])

# ----------------------------------------------------------------------------------------------
# 5. small supporting cuts
# ----------------------------------------------------------------------------------------------
# (a) weekly review counts (newest sample, US feeds) - shows step changes in review volume
import datetime as _dt
wk = collections.defaultdict(lambda: [0, 0, 0, 0.0])
for r in recs:
    if r["_new"] and r["country"] == "us":
        d = r["_dt"].date()
        k = (r["app_key"], r["store"], (d - _dt.timedelta(days=d.weekday())).isoformat())
        wk[k][0] += 1
        wk[k][1] += r["rating"] == 5
        wk[k][2] += r["rating"] <= 2
        wk[k][3] += r["rating"]
write_csv("weekly_reviews_massmarket.csv", ["app_key", "store", "week_starting_monday", "n_reviews", "n_5_star", "n_1_2_star", "avg_rating"],
          [{"app_key": k[0], "store": k[1], "week_starting_monday": k[2], "n_reviews": v[0], "n_5_star": v[1], "n_1_2_star": v[2],
            "avg_rating": round(v[3] / v[0], 2)} for k, v in sorted(wk.items(), key=lambda kv: (order[kv[0][0]], kv[0][1], kv[0][2]))])

# (b) feed checks: currency words per store (is the Google Play feed US-only?) and what the most-helpful
#     1-2 star Google Play reviews are about
CUR = {"USD": r"\$ ?\d|\bUSD\b|\bdollars?\b|\bbucks\b", "GBP": r"£|\bGBP\b|\bquid\b", "INR": r"₹|\brupees?\b|\bRs\.? ?\d|\bINR\b",
       "EUR": r"€|\beuros?\b|\bEUR\b", "AUD_CAD_NZD": r"\bAUD\b|\bA\$|\bCAD\b|\bNZD\b|\bC\$", "PHP": r"₱|\bPHP\b|\bpesos?\b",
       "ZAR_NGN_KES": r"\bnaira\b|₦|\bKsh\b|\bKES\b|\brand\b"}
check_rows = []
for store, cc in (("google_play", "us"), ("app_store", "us"), ("app_store", "gb"), ("app_store", "au")):
    rs = [r for r in recs if r["store"] == store and r["country"] == cc]
    for name, pat in CUR.items():
        check_rows.append({"check": "currency_mentions", "store": store, "country": cc, "app_key": "", "item": name,
                           "n_base": len(rs), "count": sum(1 for r in rs if re.search(pat, r["text"] or ""))})
for a in ROSTER:
    hl = [r for r in recs if r["app_key"] == a["key"] and r["store"] == "google_play" and r.get("helpful_rank") and r["rating"] <= 2]
    if not hl:
        continue
    for name, test in (("ads_theme", lambda r: "ads" in r["_themes"]), ("in_app_ads_flag", lambda r: "in_app_ads" in r["_flags"]),
                       ("billing_theme", lambda r: "billing_cancel_refund" in r["_themes"]), ("pricing_theme", lambda r: "pricing_paywall" in r["_themes"])):
        check_rows.append({"check": "most_helpful_1_2_star_reviews", "store": "google_play", "country": "us", "app_key": a["key"],
                           "item": name, "n_base": len(hl), "count": sum(1 for r in hl if test(r))})
leap_new = [r for r in recs if r["publisher"] == "Leap Fitness" and r["store"] == "google_play" and r["_new"]]
check_rows.append({"check": "leap_google_play_newest_in_app_ads", "store": "google_play", "country": "us", "app_key": "_leap", "item": "all_reviews",
                   "n_base": len(leap_new), "count": sum(1 for r in leap_new if "in_app_ads" in r["_flags"])})
check_rows.append({"check": "leap_google_play_newest_in_app_ads", "store": "google_play", "country": "us", "app_key": "_leap", "item": "1_2_star_reviews",
                   "n_base": sum(1 for r in leap_new if r["rating"] <= 2), "count": sum(1 for r in leap_new if "in_app_ads" in r["_flags"] and r["rating"] <= 2)})
write_csv("feed_checks_massmarket.csv", ["check", "store", "country", "app_key", "item", "n_base", "count"], check_rows)

print("reviews:", len(recs), "| newest sample:", sum(1 for r in recs if r["_new"]))
