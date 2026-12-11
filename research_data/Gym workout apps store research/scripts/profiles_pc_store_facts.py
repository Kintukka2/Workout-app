#!/usr/bin/env python3
"""Profiles (programs / coaching / creator / brand apps): pull every store-reported fact for the target
apps from the project datasets and write one row per app.

Inputs (all inside DATA):
  ios/ios_apps_master.csv|json   ratings, dates, descriptions, release notes (store-reported, 11 Dec 2026)
  ios/ios_charts.csv             Health & Fitness + overall charts, US / GB / AU / CA / DE
  ios/ios_keyword_rankings.csv   67 keywords, US / GB / AU (+ CA / DE subset)
  android/gp_apps_master.json    installs, ratings, score, IAP range, chart and keyword ranks
Optional: a folder of google-play-scraper `app` JSON files (<package>__us.json) for packages that are not
in gp_apps_master (argv[2]); these were fetched on 11 Dec 2026 with scripts outside the repo.

Output:
  profiles/programs_coaching_store_facts.csv
  <argv[1]>/store_facts_long.json   (descriptions + release notes, for reading; kept outside the repo)

Usage: python3 profiles_pc_store_facts.py <scratch_out_dir> [gp_app_json_dir]
"""
import csv
import datetime
import json
import os
import sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)

# key, list (A = deep profile, B = brief, X = added tier-1 gym/strength app), display name, iOS id, Play package
TARGETS = [
    ("ladder", "A", "Ladder", "1502936453", ""),
    ("caliber", "A", "Caliber", "1482405410", "com.caliberfitness.app"),
    ("future", "A", "Future", "1288178982", "co.future.future"),
    ("trainwell", "A", "Trainwell", "1466445684", "com.mycopilot.copilotapp"),
    ("ntc", "A", "Nike Training Club", "301521403", "com.nike.ntc"),
    ("peloton", "A", "Peloton", "792750948", "com.onepeloton.callisto"),
    ("peloton_strength_plus", "A", "Peloton Strength+", "6476712925", "com.peloton.draper"),
    ("apple_fitness", "A", "Apple Fitness+ (Fitness app)", "1208224953", ""),
    ("sweat", "A", "Sweat", "1049234587", "com.kaylaitsines.sweatwithkayla"),
    ("centr", "A", "Centr", "1382530817", "com.centr.app"),
    ("fiton", "A", "FitOn", "1442473191", "com.fiton.android"),
    ("bodi", "A", "BODi", "1031660123", "com.beachbody.bod"),
    ("shred", "A", "SHRED", "1439828095", "app.shred.android"),
    ("alive", "A", "Alive by Whitney Simmons", "1488020055", "com.cc.alive"),
    ("evolveyou", "A", "EvolveYou", "1446735127", "com.celassimplicity.toneandsculptapp"),
    ("playbook", "A", "Playbook", "1107266414", "io.playbookapp.android"),
    ("tonal", "A", "Tonal", "1437460744", "com.tonal.companion"),
    ("bodybuilding_com", "B", "Bodybuilding.com", "1389506691", "com.bodybuilding.rise"),
    ("gymondo", "B", "Gymondo", "1011796416", "de.gymondo.app.gymondo"),
    ("body_coach", "B", "The Body Coach", "1502129212", "com.thebodycoach"),
    ("keep_trainer", "B", "Keep Trainer", "1287964023", "com.gotokeep.keep.intl"),
    ("fittr", "B", "FITTR", "1332568703", "com.squats.fittr"),
    ("cgx", "B", "CGX by Caroline Girvan", "1624488454", "com.carolinegirvan.mobile"),
    ("kic", "B", "Kic", "1438803205", "com.kic.kicapp"),
    ("evvr_28", "B", "28 by Sam Wood (now evvr.)", "1343415654", "com.samwood28"),
    ("move_with_us", "B", "Move With Us", "1523442465", "com.appetiser.bbr.bodiesbyrachel"),
    ("stndrd", "B", "STNDRD", "1573298047", "uni.cbum"),
    ("strength_by_mari", "B", "Strength by Mari", "1524686854", "com.bloomnu.slay"),
    ("madfit", "B", "MadFit", "1577283718", "nz.co.madfit"),
    ("fitplan", "B", "Fitplan", "1064119547", "com.fitplanapp.fitplan"),
    ("les_mills_plus", "B", "Les Mills+", "1483001711", "com.lesmills.fitnessplus"),
    ("stronger_by_the_day", "B", "Stronger by the Day", "1591765440", "com.play.strongerbytheday"),
    ("built_with_science", "B", "Built With Science+", "6446000532", "com.bws.appv2"),
    ("alo_wellness_club", "B", "ALO Wellness Club", "601617403", ""),
    ("fitness_online", "B", "Fitness App: Gym Workout Plan (Fitness Online)", "1114387800", "fitness.online.app"),
    ("v_shred", "X", "V Shred", "1442111093", "com.vshred"),
    ("marchon", "X", "MARCHON Training", "6443470301", "uk.co.marchon.bench"),
    ("gymdone", "X", "GymDone / Gym Workout & Personal Trainer", "1350534443", "com.gymdone.gymworkouttrainer"),
    ("myfitcoach", "X", "MyFitCoach", "1484612659", "de.myfitcoach.tim.mfc"),
    ("gymtone", "X", "Gymtone", "6772944583", "gymtone.ai.android"),
    ("pump_club", "X", "Pump Club", "6443714593", "com.the.pump"),
]


def norm_date(s):
    """'Jan 3, 2023' -> '2023-01-03' (google-play-scraper format); other strings are returned unchanged."""
    try:
        return datetime.datetime.strptime(s, "%b %d, %Y").strftime("%Y-%m-%d")
    except Exception:
        return s


def read_csv(path):
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def main():
    scratch = sys.argv[1]
    gp_extra_dir = sys.argv[2] if len(sys.argv) > 2 else None
    os.makedirs(scratch, exist_ok=True)

    ios_master = {r["app_id"]: r for r in read_csv(os.path.join(DATA, "ios", "ios_apps_master.csv"))}
    ios_json = {str(a["app_id"]): a for a in json.load(open(os.path.join(DATA, "ios", "ios_apps_master.json"), encoding="utf-8"))["apps"]}
    ios_univ = {r["app_id"]: r for r in read_csv(os.path.join(DATA, "ios", "ios_universe.csv"))}

    charts = defaultdict(dict)  # app_id -> {"us|health_fitness|top_grossing": rank}
    for r in read_csv(os.path.join(DATA, "ios", "ios_charts.csv")):
        charts[r["app_id"]]["%s|%s|%s" % (r["country"], r["scope"], r["chart"])] = int(r["rank"])

    kw = defaultdict(lambda: defaultdict(dict))  # app_id -> country -> {keyword: rank}
    for r in read_csv(os.path.join(DATA, "ios", "ios_keyword_rankings.csv")):
        kw[r["app_id"]][r["country"]][r["keyword"]] = int(r["rank"])

    gp = {a["app_id"]: a for a in json.load(open(os.path.join(DATA, "android", "gp_apps_master.json"), encoding="utf-8"))}
    gp_univ = {r["app_id"]: r for r in read_csv(os.path.join(DATA, "android", "gp_universe.csv"))}

    rows, long = [], {}
    for key, lst, name, ios_id, pkg in TARGETS:
        m = ios_master.get(ios_id, {})
        j = ios_json.get(ios_id, {})
        u = ios_univ.get(ios_id, {})
        c = charts.get(ios_id, {})
        k = kw.get(ios_id, {})

        def crank(country, scope, chart):
            return c.get("%s|%s|%s" % (country, scope, chart), "")

        us_kw = k.get("us", {})
        top10 = sorted([(r, w) for w, r in us_kw.items() if r <= 10])
        row = {
            "key": key, "list": lst, "app": name,
            "ios_app_id": ios_id, "ios_name": m.get("name", ""), "ios_seller": m.get("seller", ""),
            "ios_segment": u.get("segment", m.get("segment", "")), "ios_tier": u.get("tier", m.get("tier", "")),
            "ios_us_rating_count": m.get("rating_count_us", ""), "ios_us_rating": m.get("avg_rating_us", ""),
            "ios_rating_count_au": m.get("rating_count_au", ""), "ios_rating_count_gb": m.get("rating_count_gb", ""),
            "ios_rating_count_ca": m.get("rating_count_ca", ""), "ios_rating_count_de": m.get("rating_count_de", ""),
            "ios_release_date": m.get("release_date", ""), "ios_last_update": m.get("current_version_date", ""),
            "ios_version": m.get("version", ""), "ios_language_count": m.get("language_count", ""),
            "ios_us_hf_free": crank("us", "health_fitness", "top_free"),
            "ios_us_hf_grossing": crank("us", "health_fitness", "top_grossing"),
            "ios_us_overall_grossing": crank("us", "overall", "top_grossing"),
            "ios_au_hf_free": crank("au", "health_fitness", "top_free"),
            "ios_au_hf_grossing": crank("au", "health_fitness", "top_grossing"),
            "ios_gb_hf_free": crank("gb", "health_fitness", "top_free"),
            "ios_gb_hf_grossing": crank("gb", "health_fitness", "top_grossing"),
            "ios_ca_hf_grossing": crank("ca", "health_fitness", "top_grossing"),
            "ios_de_hf_grossing": crank("de", "health_fitness", "top_grossing"),
            "ios_kw_top10_us": len(top10), "ios_kw_top50_us": len([1 for r in us_kw.values() if r <= 50]),
            "ios_kw_ranked_us": len(us_kw),
            "ios_kw_top10_us_list": "; ".join("%s #%d" % (w, r) for r, w in top10),
            "ios_kw_top10_au": len([1 for r in k.get("au", {}).values() if r <= 10]),
            "ios_kw_top10_gb": len([1 for r in k.get("gb", {}).values() if r <= 10]),
            "ios_store_url": "https://apps.apple.com/us/app/id%s" % ios_id,
        }
        g = gp.get(pkg) if pkg else None
        gsrc = "gp_apps_master.json" if g else ""
        if pkg and not g and gp_extra_dir:
            p = os.path.join(gp_extra_dir, "%s__us.json" % pkg)
            if os.path.exists(p):
                a = json.load(open(p, encoding="utf-8"))
                if not a.get("error"):
                    hist = a.get("histogram") or {}
                    g = {
                        "title": a.get("title"), "developer": a.get("developer"), "max_installs": a.get("maxInstalls"),
                        "installs_bucket": a.get("installs"), "ratings": a.get("ratings"), "score": a.get("score"),
                        "hist_1": hist.get("1"), "hist_5": hist.get("5"), "iap_range": a.get("IAPRange") or "",
                        "ad_supported": a.get("adSupported"), "released_date": norm_date(a.get("released") or ""),
                        "updated_date": datetime.datetime.fromtimestamp(a["updated"] / 1000, datetime.timezone.utc).strftime("%Y-%m-%d") if a.get("updated") else "",
                        "version": a.get("version"), "description": a.get("description"), "recent_changes": a.get("recentChanges"),
                        "summary": a.get("summary"), "chart_ranks": {}, "keyword_ranks": {}, "offers_iap": a.get("offersIAP"),
                    }
                    gsrc = "google-play-scraper app(), fetched 2026-12-11 (not in gp_apps_master)"
        gu = gp_univ.get(pkg, {}) if pkg else {}
        if g:
            cr = g.get("chart_ranks") or {}
            kr = (g.get("keyword_ranks") or {}).get("us", {})
            gtop10 = sorted([(r, w) for w, r in kr.items() if r <= 10])
            row.update({
                "gp_app_id": pkg, "gp_title": g.get("title", ""), "gp_developer": g.get("developer", ""),
                "gp_segment": gu.get("segment", g.get("segment", "")), "gp_tier": gu.get("tier", g.get("tier", "")),
                "gp_installs_bucket": g.get("installs_bucket", ""), "gp_max_installs": g.get("max_installs", ""),
                "gp_ratings": g.get("ratings", ""), "gp_score": round(float(g["score"]), 2) if g.get("score") not in (None, "") else "",
                "gp_iap_range": g.get("iap_range", ""), "gp_ad_supported": g.get("ad_supported", ""),
                "gp_released": g.get("released_date", ""), "gp_updated": g.get("updated_date", ""),
                "gp_us_hf_grossing": cr.get("health_fitness|top_grossing|us", ""),
                "gp_us_hf_free": cr.get("health_fitness|top_free|us", ""),
                "gp_au_hf_grossing": cr.get("health_fitness|top_grossing|au", ""),
                "gp_gb_hf_grossing": cr.get("health_fitness|top_grossing|gb", ""),
                "gp_other_chart_ranks": "; ".join("%s #%s" % (k2, v2) for k2, v2 in sorted(cr.items()) if not k2.endswith("|us")),
                "gp_kw_top10_us": len(gtop10) if kr else g.get("keywords_top10", ""),
                "gp_kw_top10_us_list": "; ".join("%s #%d" % (w, r) for r, w in gtop10),
                "gp_source": gsrc, "gp_store_url": "https://play.google.com/store/apps/details?id=%s&hl=en&gl=us" % pkg,
            })
        else:
            row.update({"gp_app_id": pkg, "gp_source": "no Google Play listing found (dataset + Play search, 11 Dec 2026)" if not pkg else "not found"})
        rows.append(row)
        long[key] = {
            "app": name, "ios_description": j.get("description"), "ios_release_notes": j.get("release_notes"),
            "ios_seller_url": j.get("seller_url") or m.get("seller_url"), "ios_hf_chart_ranks": u.get("hf_chart_ranks") or m.get("hf_chart_ranks"),
            "ios_kw_us": dict(sorted(us_kw.items(), key=lambda x: x[1])),
            "gp_description": (g or {}).get("description"), "gp_recent_changes": (g or {}).get("recent_changes"),
            "gp_summary": (g or {}).get("summary"), "gp_chart_ranks": (g or {}).get("chart_ranks"),
            "gp_keyword_ranks_us": ((g or {}).get("keyword_ranks") or {}).get("us"),
        }

    cols = []
    for r in rows:
        for c in r:
            if c not in cols:
                cols.append(c)
    out = os.path.join(DATA, "profiles", "programs_coaching_store_facts.csv")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        for r in rows:
            w.writerow(r)
    json.dump(long, open(os.path.join(scratch, "store_facts_long.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("wrote", out, len(rows), "rows,", len(cols), "columns")


if __name__ == "__main__":
    main()
