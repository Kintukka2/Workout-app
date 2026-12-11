#!/usr/bin/env python3
"""Build the cross-store registry and the leaderboards (step 2; run after xs_01_match.py).

One row per product.  A product enters the registry when its App Store listing or its Google Play
listing is in the registry set defined in xs_01_match.py (tier 1-2 strength_tracker / ai_planner /
programs_coaching, or one of the 40 largest mass-market home-workout apps of that store).

Metrics are store-reported (11 December 2026):
  iOS          rating count and average per storefront (US, GB, AU, CA, DE), Health & Fitness chart ranks (feeds stop at
               rank 100), keyword ranks from the iTunes Search API (67 keywords, up to 200 results each)
  Google Play  lifetime worldwide installs and ratings, US score, Health & Fitness chart ranks (free up to 200,
               grossing 57-200 depending on the storefront), keyword ranks from web search (67 keywords, <= 30 results)
iOS counts are per country and Play counts are worldwide: they are never added together.  Cross-store
ranking uses within-store shares only (see `footprint_score`).

Everything derived here (canonical segment, gym-variant flag, scores, ranks, price-model label) is analyst inference.

Outputs in ../cross_store
  cross_store_registry.csv, leaderboard_top50_overall.csv, leaderboard_top25_by_segment.csv,
  leaderboard_search_visibility.csv, leaderboard_top_grossing.csv, leaderboard_newcomers.csv
"""
import os
import re

import numpy as np
import pandas as pd

from xs_common import (DATA, GP, GYM_SEGMENTS, IOS, MM, OUT, PRICING, SEG_SHORT, SNAPSHOT, brand, months_between, norm_dev)


def read(path, **kw):
    return pd.read_csv(path, dtype=str, keep_default_na=False, **kw)


def n(s):
    return pd.to_numeric(s, errors="coerce")


# ----------------------------------------------------------------------------------------------- names
NAME_OVERRIDE = {  # ios id or play id -> short display name
    "1602190236": "Gym Workout Planner (Leap)", "1114387800": "Fitness Online", "1313192037": "Home Workout (Leap)",
    "839285684": "Workout for Women (Fast Builder)", "1446224156": "FitnessAI", "1502936453": "Ladder", "1031660123": "BODi",
    "488580022": "StrongLifts 5x5", "449810000": "JEFIT", "1488020055": "Alive (W. Simmons)", "1356230320": "Pro Gym Workout (FitCraft)",
    "1329435607": "Gym Exercises & Workouts (A. First)", "1350534443": "GymDone", "1524374229": "Gym WP", "1287964023": "Keep Trainer",
    "952694580": "Keep (China)", "1362318909": "Fitness & Bodybuilding (VGFIT)", "806995720": "7 Minute Workout (Fast Builder)",
    "650762525": "7 Minute Workout (Bytesize)", "1267324372": "Six Pack in 30 Days (Takalogy)", "1338655056": "Six Pack in 30 Days (Leap)",
    "860332805": "Six Pack in 30 Days (Fast Builder)", "1472638797": "Fitness Coach (Luni)", "1099771240": "30 Day Fitness (Mosaic)",
    "1167377348": "30 Day Fitness (Leap)", "1215301573": "Home Fitness for Weight Loss (Verv)", "1453964909": "Fitness Verv",
    "1357527742": "Workout for Women (Leap)", "1266612768": "Lose Weight in 30 Days (Leap)", "1401094894": "Lose Belly Fat (Leap)",
    "1460546771": "Lose Weight for Men (Leap)", "1502526521": "Lose Weight for Women (Leap)", "1357526464": "Arm Workout (Leap)",
    "1477793138": "Height Increase Workout (Leap)", "1475466470": "Workout for Women at Home (Leap)", "1564393838": "Fitness Coach (Leap)",
    "1438092960": "FitCoach (Welltech)", "1446447749": "Muscle Booster", "1264546236": "BetterMe", "650276551": "Seven",
    "1574460221": "JustFit", "1048454034": "Gymverse", "469068059": "Daily Workouts", "907081984": "ProFit (VGFIT)",
    "1188810254": "Organic Fit", "514780106": "Fitness Buddy", "443646748": "Fitness Buddy+ (paid)", "1273749004": "GetFit",
    "869170275": "Butt Workout (Fast Builder)", "1355257812": "Home Workout (Takalogy)", "1510332907": "Home Workout (Sharpster)",
    "1403698523": "Abs Workout (Veev)", "1499465356": "Gym Workout (Takalogy)", "6747844405": "Luvu", "882240858": "Fitness at Home (P. Mylnikau)",
    "1517356388": "UpFit Women (Nexoft)", "1041998247": "Gym Plan", "1039370458": "Gym Life", "1266077653": "Weightlifting App (G. Asel)",
    "1359084503": "5x5 Workout (Zen Labs)", "1519378548": "5x5 Workout Tracker (App Factory)", "6745454995": "5x5 Workout (SaraSoft)",
    "1473738446": "Fitness & Workout (Logic Fusion)", "773676355": "Gymnotize", "1665617526": "Fitness Planner Gym (Future Soft)",
    "6761923928": "Gym Workout Log - Reps", "6766647845": "Reps (TrackReps)", "1325495597": "Personal Training Coach",
    "395686735": "Workout Trainer (Skimble)", "1189345596": "Volt", "6476712925": "Peloton Strength+", "1107266414": "Playbook",
    "1389506691": "Bodybuilding.com", "6443740936": "Lyfta", "6474446718": "Symmetry", "6448081563": "Liftoff", "1458862350": "Hevy",
    "464254577": "Strong", "1041517543": "Fitbod", "301521403": "Nike Training Club", "1442473191": "FitOn", "1442111093": "V Shred",
    "869058995": "Aaptiv", "1049234587": "Sweat", "922744883": "SmartGym", "1439828095": "SHRED", "654810212": "Freeletics",
    "601617403": "ALO Wellness Club", "1552207792": "Zing AI", "1382530817": "Centr", "949905528": "TRX", "1446735127": "EvolveYou",
    "1621719397": "Stronger", "594982044": "RepCount", "1529354455": "Boostcamp", "6737156524": "MacroFactor Workouts",
    "6471547318": "Muscle Monster", "539362759": "BodBot", "6450921637": "Gravl", "1511876936": "Planfit", "1371187280": "GymStreak",
    "1484612659": "MyFitCoach", "1573298047": "STNDRD", "1462277793": "Alpha Progression", "6504535443": "Befit", "6743036247": "Arise",
    "1482405410": "Caliber", "1302056349": "Muscle & Motion", "1434229662": "StrengthLog", "1011796416": "Gymondo",
    "1502129212": "The Body Coach", "1645679272": "MCI", "1399707918": "Queima Diária", "1332568703": "FITTR", "1034954940": "BTFIT",
    "1272040622": "FitProSport", "1480959512": "Personal Virtual", "1609239189": "Gymnamic", "6772944583": "Gymtone",
    "1064119547": "Fitplan", "1288178982": "Future", "1466445684": "Trainwell", "1190148494": "Jillian Michaels",
    "1483001711": "Les Mills+", "1520242025": "Blogilates", "1436884946": "Good Fitness", "6479605427": "MuscleFit",
    # Google Play only
    "com.asianmobile.gymworkout": "BG.Studio Gym Tracker", "homeworkout.fitness.app": "FitAI (Social Tech)",
    "com.github.jamesgay.fitnotes": "FitNotes", "com.imperon.android.gymapp": "GymRun", "com.kg.app.sportdiary": "GymKeeper",
    "com.amomedia.madmuscles": "MadMuscles", "com.popularapp.sevenmins": "7 Minute Workout (Simple Design)",
    "dumbbellworkout.dumbbellapp.homeworkout": "Dumbbell Workout (Leap)",
    "weightloss.weightlossforwomen.workoutforwomen.womenworkout": "Weight Loss for Women (EZ Health)",
    "homeworkoutapp.homeworkout.fitness.workout.loseweight": "Home Workout App (EZ Health)",
    "absworkout.bellyfatworkout.waistworkout.abdominalworkout": "Abs Workout (Easy Fitness)",
    "com.home.workouts.professional": "Home Workout (TarrySoft)", "fityfor.me.buttlegs": "Buttocks & Legs (TarrySoft)",
    "com.pixsterstudio.exercise_app": "Home Workout (Cards)", "com.fitifyapps.bwcardio": "HIIT & Cardio (Fitify)",
    "net.female.fitness.women.workout": "Female Fitness (Captain Show)", "mint.woman.female.workout": "Women Workout (Min Fitness)",
    "fitness.workouts.home.workoutspro": "Fit in 28 Days (GeniusTools)", "com.gymworkout.workouttracker.gymlogapp": "GymWorkout (TOMODEV)",
    "com.r1.personaltrainer.app": "Personal Trainer - Gym Log (mobile-squad)", "com.kotlan.powerlog": "Power Log (Kotlan)",
    "com.fitnotesapp.fitnotessupporter": "FitNotes Supporter",
}
GENERIC_WORDS = set("""workout workouts gym fitness home tracker planner log app for women men weight lose loss days day 30 7 minute abs six
 pack coach personal trainer exercise exercises at in the and plan plans challenge body full belly fat arm legs butt hiit dumbbell height
 increase female training daily lifting strength muscle building build routine program programs free pro plus fit my with by of a to""".split())


def short_name(ios_id, gp_id, ios_name, gp_title, developer):
    for k in (ios_id, gp_id):
        if k in NAME_OVERRIDE:
            return NAME_OVERRIDE[k]
    title = ios_name or gp_title
    base = re.split(r"\s*[:\-–—|・,]\s+|\s*[:|・]\s*", title.strip())[0].strip()
    base = re.sub(r"\s+", " ", base)
    words = re.findall(r"[a-z0-9]+", base.lower())
    if not words or all(w in GENERIC_WORDS for w in words) or len(base) > 34:
        dev = re.sub(r"\s+", " ", re.sub(r"(?i)[,.]|\b(inc|llc|ltd|limited|gmbh|pty|co|corp|company|s\.?l\.?|ab|pte|apps?|studios?|technologies|labs?)\b", " ", developer)).strip()
        dev = " ".join(dev.split()[:2])
        return f"{base[:30]} ({dev})" if dev else base[:34]
    return base


# ------------------------------------------------------------------------------------- segment precedence
def ios_level(rule):
    if rule.startswith("manual"):
        return 3
    if rule.startswith(("name", "publisher", "dev_")):
        return 2
    if rule.startswith("desc"):
        return 1
    return 0


def gp_level(basis):
    last = basis.split(">")[-1]
    if basis.startswith("manual"):
        return 3
    if last == "high_volume_publisher" or last.startswith(("title", "brand")):
        return 2
    if last.startswith(("summary", "description")):
        return 1
    return 0


UNIVERSE = ["strength_tracker", "ai_planner", "programs_coaching", "massmarket_home_workout", "niche_discipline", "gym_chain_member",
            "wearable_platform_equipment", "coaching_platform_b2b", "nutrition_adjacent", "other_fitness"]


def canonical_segment(si, ri, sg, bg):
    """Returns (segment, rule).  A universe segment beats none; on conflict the stronger evidence level wins; ties go to iOS."""
    ui, ug = si in UNIVERSE, sg in UNIVERSE
    if ui and not ug:
        return si, "ios_only_label"
    if ug and not ui:
        return sg, "play_only_label"
    if not ui and not ug:
        return "", "unclassified"
    if si == sg:
        return si, "both_agree"
    li, lg = ios_level(ri), gp_level(bg)
    if lg > li:
        return sg, f"conflict: Play label kept (evidence level {lg} > {li})"
    return si, f"conflict: iOS label kept (evidence level {li} >= {lg})"


def best_rank(s):
    """'us:free#25;gb:free#6' -> {'free': (6, 'gb'), ...}"""
    out = {}
    for part in filter(None, s.split(";")):
        m = re.match(r"([a-z]{2}):([a-z]+)#(\d+)", part)
        if m:
            cc, chart, rk = m.group(1), m.group(2), int(m.group(3))
            if chart not in out or rk < out[chart][0]:
                out[chart] = (rk, cc)
    return out


def pct_rank(values):
    """Percentile (0-100] by descending value among non-missing entries: best = 100, ties share the average rank."""
    v = n(values)
    r = v.rank(ascending=False, method="average")
    cnt = v.notna().sum()
    return (100 * (cnt - r + 1) / cnt).round(1)


def main():
    I = read(os.path.join(IOS, "ios_apps_master.csv")).set_index("app_id")
    G = read(os.path.join(GP, "gp_apps_master.csv")).set_index("app_id")
    Ix = read(os.path.join(OUT, "spot_check_listings_ios.csv")).set_index("app_id")
    Gx = read(os.path.join(OUT, "spot_check_listings_gp.csv")).set_index("app_id")
    M = read(os.path.join(OUT, "cross_store_match_table.csv"))
    notes = {}
    for d in read(os.path.join(OUT, "xs_match_decisions.csv")).itertuples():
        if d.action == "note":
            notes[d.ios_app_id or d.gp_app_id] = d.evidence
    spot = read(os.path.join(OUT, "spot_check_log.csv"))
    gp_guess_ios = set(spot[(spot.store == "google_play") & spot.method.str.startswith("app")].checked_for_ios_app_id)
    gp_search_ios = set(spot[(spot.store == "google_play") & spot.method.str.startswith("search")].checked_for_ios_app_id)
    ios_lookup_gp = set(spot[(spot.store == "app_store") & spot.method.str.contains("bundleId")]["query"])

    # pricing matrix (US rows) keyed by Apple id / Play package
    PM = read(os.path.join(PRICING, "pricing_matrix.csv"))
    PM = PM[PM.currency_country.str.startswith("USD")]
    raw = read(os.path.join(PRICING, "appstore_iap_raw.csv"))
    app2apple = dict(zip(raw.app, raw.apple_id))
    pm_ios, pm_gp = {}, {}
    for r in PM.itertuples():
        ids = re.findall(r"apps\.apple\.com/[a-z]{2}/app/(?:[^/\s;]+/)?id(\d+)", r.source_url)
        aid = ids[0] if ids else app2apple.get(r.app, "")
        if aid:
            pm_ios.setdefault(aid, r)
        for p in re.findall(r"play\.google\.com/store/apps/details\?id=([\w.]+)", r.source_url):
            pm_gp.setdefault(p, r)
    # optional enrichment: IAP flag shown on the US App Store listing (listing teardown by another researcher)
    ios_iap = {}
    p = os.path.join(DATA, "ios_listing", "ios_listing_teardown.csv")
    if os.path.exists(p):
        T = read(p)
        T = T[(T.country == "us") & (T.fetch_status == "ok")]
        ios_iap = dict(zip(T.app_id, T.has_iap_flag))

    rows = []
    for m in M.itertuples():
        e = {"match_status": m.status, "match_confidence": m.confidence, "match_decision": m.decision_source, "match_evidence": m.evidence,
             "match_note": m.note, "vs_harvester_match_file": m.vs_harvester_file}
        iid, gid = m.ios_app_id, m.gp_app_id
        si = ri = sg = bg = ""
        # ------------------------------------------------------------------------------ iOS side
        if iid:
            if iid in I.index:
                a = I.loc[iid]
                br = best_rank(a.hf_chart_ranks)
                si, ri = (a.segment if a.in_universe == "1" else ""), a.class_rule
                e.update({
                    "ios_app_id": iid, "ios_name": a["name"], "ios_developer": a.developer, "ios_bundle_id": a.bundle_id,
                    "ios_segment": si, "ios_tier": a.tier, "ios_subsegment": a.subsegment, "ios_class_rule": a.class_rule,
                    "ios_us_rating_count": a.rating_count_us, "ios_us_rating": a.avg_rating_us,
                    "ios_rating_count_gb": a.rating_count_gb, "ios_rating_count_au": a.rating_count_au,
                    "ios_rating_count_ca": a.rating_count_ca, "ios_rating_count_de": a.rating_count_de,
                    "ios_us_hf_free_rank": a.us_hf_free_rank, "ios_us_hf_grossing_rank": a.us_hf_grossing_rank, "ios_us_hf_paid_rank": a.us_hf_paid_rank,
                    "ios_best_hf_free_rank": a.best_hf_free_rank, "ios_best_hf_free_country": br.get("free", ("", ""))[1],
                    "ios_best_hf_grossing_rank": a.best_hf_grossing_rank, "ios_best_hf_grossing_country": br.get("grossing", ("", ""))[1],
                    "ios_best_hf_paid_rank": a.best_hf_paid_rank, "ios_best_hf_paid_country": br.get("paid", ("", ""))[1],
                    "ios_hf_chart_ranks": a.hf_chart_ranks, "ios_best_overall_grossing_rank": a.best_overall_grossing_rank,
                    "ios_keywords_top10_us": a.kw_top10_us, "ios_keywords_top10_us_generic": a.kw_top10_us_generic,
                    "ios_keywords_top50_us": a.kw_top50_us, "ios_keywords_top10_gb": a.kw_top10_gb, "ios_keywords_top10_au": a.kw_top10_au,
                    "ios_best_keyword_rank_us": a.best_kw_rank_us, "ios_best_keyword_us": a.best_keyword_us,
                    "ios_release_date": a.release_date, "ios_last_update": a.current_version_date,
                    "ios_price_usd": a.price if a.currency == "USD" else "", "ios_available_us": a.available_us,
                    "ios_store_url": a.store_url or f"https://apps.apple.com/us/app/id{iid}", "ios_data_source": "ios_apps_master.csv"})
            else:
                a = Ix.loc[iid]
                e.update({
                    "ios_app_id": iid, "ios_name": a["name"], "ios_developer": a.developer, "ios_bundle_id": a.bundle_id,
                    "ios_us_rating_count": a.rating_count_us, "ios_us_rating": a.avg_rating_us, "ios_rating_count_gb": a.rating_count_gb,
                    "ios_rating_count_au": a.rating_count_au, "ios_rating_count_ca": a.rating_count_ca, "ios_rating_count_de": a.rating_count_de,
                    "ios_keywords_top10_us": "0", "ios_keywords_top10_us_generic": "0", "ios_keywords_top50_us": "0",
                    "ios_release_date": a.release_date, "ios_last_update": a.current_version_date, "ios_price_usd": "",
                    "ios_available_us": "1" if "us" in a.storefronts_found.split("|") else "0", "ios_store_url": a.store_url,
                    "ios_data_source": "spot check (iTunes lookup; not on charts or in keyword results)"})
            e["ios_has_iap_flag"] = ios_iap.get(iid, "")
        # ------------------------------------------------------------------------------ Play side
        if gid:
            if gid in G.index:
                a = G.loc[gid]
                sg, bg = (a.segment if a.in_universe == "true" else ""), a.class_basis
                e.update({
                    "gp_app_id": gid, "gp_title": a.title, "gp_developer": a.developer, "gp_developer_country": a.developer_country,
                    "gp_segment": sg, "gp_tier": a.tier, "gp_subsegment": a.subsegment, "gp_class_basis": a.class_basis,
                    "gp_max_installs": a.max_installs, "gp_installs_bucket": a.installs_bucket, "gp_ratings": a.ratings, "gp_score": a.score,
                    "gp_hf_free_us": a.hf_free_us, "gp_hf_grossing_us": a.hf_grossing_us,
                    "gp_best_hf_free_rank": a.best_hf_free_rank, "gp_best_hf_free_country": a.best_hf_free_country,
                    "gp_best_hf_grossing_rank": a.best_hf_grossing_rank, "gp_best_hf_grossing_country": a.best_hf_grossing_country,
                    "gp_keywords_top10_us": a.keywords_top10, "gp_keywords_top10_us_generic": a.keywords_top10_generic,
                    "gp_keywords_returned_us": a.keywords_top50, "gp_keywords_top10_gb": a.keywords_top10_gb,
                    "gp_keywords_top10_au": a.keywords_top10_au, "gp_keywords_top10_ca": a.keywords_top10_ca, "gp_keywords_top10_de": a.keywords_top10_de,
                    "gp_best_keyword_rank_us": a.best_keyword_rank_us, "gp_best_keyword_us": a.best_keyword_us,
                    "gp_released": a.released_date, "gp_updated": a.updated_date, "gp_free": a.free, "gp_price": a.price,
                    "gp_offers_iap": a.offers_iap, "gp_iap_range": a.iap_range, "gp_ad_supported": a.ad_supported,
                    "gp_url": f"https://play.google.com/store/apps/details?id={gid}&hl=en&gl=us", "gp_data_source": "gp_apps_master.csv"})
            else:
                a = Gx.loc[gid]
                e.update({
                    "gp_app_id": gid, "gp_title": a.title, "gp_developer": a.developer, "gp_max_installs": a.max_installs,
                    "gp_installs_bucket": a.installs_bucket, "gp_ratings": a.ratings, "gp_score": a.score,
                    "gp_keywords_top10_us": "0", "gp_keywords_top10_us_generic": "0", "gp_keywords_returned_us": "0",
                    "gp_released": a.released_date, "gp_updated": a.updated_date, "gp_free": a.free, "gp_price": a.price,
                    "gp_offers_iap": a.offers_iap, "gp_iap_range": a.iap_range, "gp_ad_supported": a.ad_supported, "gp_url": a.source_url,
                    "gp_data_source": "spot check (Play listing; not on charts or in keyword results)"})
        # ------------------------------------------------------------------------------ canonical fields
        seg, rule = canonical_segment(si, ri, sg, bg)
        e["segment"], e["segment_rule"] = seg, rule
        e["segment_conflict"] = int(rule.startswith("conflict"))
        e["developer"] = e.get("ios_developer") or e.get("gp_developer", "")
        e["canonical_name"] = short_name(iid, gid, e.get("ios_name", ""), e.get("gp_title", ""), e["developer"])
        # gym variant of a mass-market publisher: mass-market by the canonical rule, but labelled a gym variant by a
        # harvester (Play subsegment gym_variant, iOS subsegment gym_variant_high_volume_publisher) or put in a gym
        # segment (tracker / AI planner / programs) on the other store
        gv = seg == MM and (e.get("ios_subsegment") == "gym_variant_high_volume_publisher" or e.get("gp_subsegment") == "gym_variant"
                            or si in GYM_SEGMENTS or sg in GYM_SEGMENTS)
        e["gym_variant_of_massmarket"] = int(gv)
        e["registry_basis"] = "; ".join(x for x in (f"iOS {m.ios_in_registry_set}" if m.ios_in_registry_set else "",
                                                     f"Play {m.gp_in_registry_set}" if m.gp_in_registry_set else "") if x)
        # availability
        if m.status == "matched":
            e["availability"] = "both"
            e["availability_check"] = f"matched ({m.confidence})"
        elif m.status == "ios_unmatched":
            e["availability"] = "ios_only"
            if iid in notes and notes[iid].startswith(("Not on Google Play", "Not found on Google Play")):
                e["availability_check"] = "Play search returned no listing (spot check)"
            elif iid in gp_guess_ios:
                e["availability_check"] = "no counterpart in Play dataset; package guess 404 (inconclusive)"
            else:
                e["availability_check"] = "no counterpart in Play dataset; not checked"
        else:
            e["availability"] = "android_only"
            if gid in notes and notes[gid].startswith(("Android only", "No live App Store listing", "Donation companion")):
                e["availability_check"] = "absence confirmed by official site / dead listing (note 04)"
            elif gid in ios_lookup_gp:
                e["availability_check"] = "no counterpart in iOS dataset; bundle-id lookup empty (inconclusive)"
            else:
                e["availability_check"] = "no counterpart in iOS dataset; not checked"
        if not e["match_note"]:
            e["match_note"] = notes.get(iid, "") or notes.get(gid, "")
        # price model
        pm = pm_ios.get(iid) if iid else None
        if pm is None and gid:
            pm = pm_gp.get(gid)
        if pm is not None:
            e.update({"pm_app": pm.app, "pm_monthly_usd": pm.monthly, "pm_annual_usd": pm.annual, "pm_lifetime_usd": pm.lifetime,
                      "pm_trial": pm.trial, "pm_free_tier": pm.free_tier_limits, "pm_source": "pricing/pricing_matrix.csv"})
        paid_ios = (n(pd.Series([e.get("ios_price_usd", "")])).fillna(0).iloc[0] > 0)
        paid_gp = e.get("gp_free") == "false"
        iap = e.get("gp_offers_iap") == "true" or e.get("ios_has_iap_flag") in ("1", "1.0")
        ads = e.get("gp_ad_supported") == "true"
        if paid_ios or paid_gp:
            pmodel = "paid upfront" + (" + IAP" if iap else "")
        elif e.get("gp_app_id") and ads and iap:
            pmodel = "free + ads + IAP"
        elif e.get("gp_app_id") and ads:
            pmodel = "free + ads"
        elif iap:
            pmodel = "free + IAP, no ads" if e.get("gp_app_id") else "free + IAP (ads unknown: iOS only)"
        elif e.get("gp_app_id") or e.get("ios_has_iap_flag") in ("0", "0.0"):
            pmodel = "free, no IAP" + (", no ads" if e.get("gp_app_id") else " (ads unknown: iOS only)")
        else:
            pmodel = "free download (IAP not captured)"
        if pmodel.startswith("free, no IAP") and pm is not None:
            m_ = re.search(r"(\d+(?:\.\d+)?)", (pm.monthly + " " + pm.annual).replace(",", ""))
            if m_ and float(m_.group(1)) > 0:
                pmodel = "free download, no IAP (plan billed outside the store)"
        e["price_model"] = pmodel
        e["price_model_basis"] = "; ".join(x for x in (
            "iOS upfront price (lookup)" if iid else "", "iOS IAP flag (listing page)" if e.get("ios_has_iap_flag") not in ("", None) else "",
            "Play free / IAP / ads flags" if gid else "") if x)
        rows.append(e)

    R = pd.DataFrame(rows).fillna("")
    num_cols = ["ios_us_rating_count", "ios_us_rating", "ios_rating_count_gb", "ios_rating_count_au", "ios_rating_count_ca", "ios_rating_count_de",
                "gp_max_installs", "gp_ratings", "gp_score", "ios_keywords_top10_us", "gp_keywords_top10_us",
                "ios_best_hf_free_rank", "ios_best_hf_grossing_rank", "gp_best_hf_free_rank", "gp_best_hf_grossing_rank"]
    X = R.copy()
    for c in num_cols:
        X[c] = n(X[c])
    R["ios_rating_count_5_storefronts"] = X[["ios_us_rating_count", "ios_rating_count_gb", "ios_rating_count_au", "ios_rating_count_ca",
                                             "ios_rating_count_de"]].sum(axis=1, min_count=1).map(lambda v: "" if pd.isna(v) else int(v))
    # first release / newcomer / velocity
    rel_i, rel_g = pd.to_datetime(R.ios_release_date, errors="coerce"), pd.to_datetime(R.gp_released, errors="coerce")
    first = pd.concat([rel_i, rel_g], axis=1).min(axis=1)
    R["first_release_date"] = first.dt.strftime("%Y-%m-%d").fillna("")
    R["first_release_year"] = first.dt.year.map(lambda v: "" if pd.isna(v) else int(v))
    R["released_since_2025"] = (first >= "2025-01-01").astype(int)
    mi = R.ios_release_date.map(months_between)
    mg = R.gp_released.map(months_between)
    R["ios_months_live"] = mi.map(lambda v: "" if v is None or pd.isna(v) else round(v, 1))
    R["gp_months_live"] = mg.map(lambda v: "" if v is None or pd.isna(v) else round(v, 1))
    R["ios_us_ratings_per_month"] = (X.ios_us_rating_count / mi.astype(float).clip(lower=1)).round(1).map(lambda v: "" if pd.isna(v) else v)
    R["gp_ratings_per_month"] = (X.gp_ratings / mg.astype(float).clip(lower=1)).round(1).map(lambda v: "" if pd.isna(v) else v)
    upd_i, upd_g = pd.to_datetime(R.ios_last_update, errors="coerce"), pd.to_datetime(R.gp_updated, errors="coerce")
    last = pd.concat([upd_i, upd_g], axis=1).max(axis=1)
    R["last_update_any_store"] = last.dt.strftime("%Y-%m-%d").fillna("")
    R["days_since_update_any_store"] = (pd.Timestamp(SNAPSHOT) - last).dt.days.map(lambda v: "" if pd.isna(v) else int(v))

    # ------------------------------------------------------------- footprint score, percentiles, within-store ranks
    # footprint score = mean of the app's share of iOS US ratings and its share of Google Play installs, both taken
    # inside the same set (gym/strength set, or mass-market set).  A store without a listing contributes 0.
    # Shares are unit-free, so iOS counts (US) and Play counts (worldwide) are never added to each other.
    gym = R.segment.isin(GYM_SEGMENTS) | (R.gym_variant_of_massmarket == 1)
    mm = R.segment == MM
    R["in_gym_strength_set"] = gym.astype(int)
    for mask, tag in ((gym, "gym"), (mm, "mm")):
        vi = X.ios_us_rating_count.where(mask & (R.ios_app_id != ""))
        vg = X.gp_max_installs.where(mask & (R.gp_app_id != ""))
        si_, sg_ = 100 * vi / vi.sum(), 100 * vg / vg.sum()
        R[f"ios_share_of_us_ratings_{tag}_pct"] = si_.round(3).map(lambda v: "" if pd.isna(v) else v)
        R[f"gp_share_of_installs_{tag}_pct"] = sg_.round(3).map(lambda v: "" if pd.isna(v) else v)
        sc = ((si_.fillna(0) + sg_.fillna(0)) / 2).where(mask)
        R[f"footprint_score_{tag}"] = sc.round(3).map(lambda v: "" if pd.isna(v) else v)
        R[f"footprint_rank_{tag}"] = sc.rank(ascending=False, method="first").map(lambda v: "" if pd.isna(v) else int(v))
        R[f"ios_scale_pct_{tag}"] = pct_rank(vi).map(lambda v: "" if pd.isna(v) else v)
        R[f"gp_scale_pct_{tag}"] = pct_rank(vg).map(lambda v: "" if pd.isna(v) else v)
    for col, src in (("ios_rank_us_ratings_gym", X.ios_us_rating_count), ("gp_rank_installs_gym", X.gp_max_installs), ("gp_rank_ratings_gym", X.gp_ratings)):
        R[col] = src.where(gym).rank(ascending=False, method="min").map(lambda v: "" if pd.isna(v) else int(v))

    # --------------------------------------------------------------------------------------------- platform skew
    # Ratio of Play ratings (worldwide) to iOS ratings (sum of the five harvested storefronts), read against the
    # median ratio of the dual-store gym/strength apps with >= 100 ratings on each side.  The two counts differ in
    # geography, so only the position relative to the median is interpreted.
    ios5 = n(R.ios_rating_count_5_storefronts)
    dual = gym & (R.availability == "both") & (ios5 >= 100) & (X.gp_ratings >= 100)
    ratio = (X.gp_ratings / ios5).where(dual)
    med = ratio.median()
    R["gp_ratings_per_ios_rating_5_storefronts"] = ratio.round(3).map(lambda v: "" if pd.isna(v) else v)
    R["skew_vs_median_ratio"] = (ratio / med).round(2).map(lambda v: "" if pd.isna(v) else v)
    R["gp_ratings_per_ios_us_rating"] = (X.gp_ratings / X.ios_us_rating_count).where(dual).round(3).map(lambda v: "" if pd.isna(v) else v)
    five = {"United States", "United Kingdom", "Australia", "Canada", "Germany"}
    R["skew_caveat"] = [("developer based outside the five iOS storefronts (" + c + "): home-market iOS ratings are not in the data")
                        if (d and c and c not in five) else "" for d, c in zip(dual, R.gp_developer_country)]

    def skew_label(v):
        if v == "":
            return ""
        return "far stronger on Google Play" if v >= 4 else ("far stronger on iOS" if v <= 0.25 else "balanced")
    R["platform_skew"] = R.skew_vs_median_ratio.map(skew_label)
    print(f"dual-store gym/strength apps with >=100 ratings on both stores: {int(dual.sum())}; "
          f"median Play ratings per iOS rating (5 storefronts) {med:.3f}")

    R = R.sort_values(["in_gym_strength_set", "footprint_score_gym", "footprint_score_mm"], ascending=[False, False, False],
                      key=lambda s: n(s).fillna(-1)).reset_index(drop=True)
    R.insert(0, "registry_id", [f"XS{i + 1:03d}" for i in range(len(R))])
    R["data_as_of"] = SNAPSHOT
    cols = ["registry_id", "canonical_name", "developer", "segment", "segment_rule", "segment_conflict", "gym_variant_of_massmarket",
            "in_gym_strength_set", "registry_basis", "availability", "availability_check", "match_confidence", "match_decision",
            "match_evidence", "match_note", "vs_harvester_match_file",
            "ios_app_id", "ios_name", "ios_developer", "ios_bundle_id", "ios_segment", "ios_tier", "ios_subsegment", "ios_class_rule",
            "ios_us_rating_count", "ios_us_rating", "ios_rating_count_gb", "ios_rating_count_au", "ios_rating_count_ca", "ios_rating_count_de",
            "ios_rating_count_5_storefronts", "ios_us_hf_free_rank", "ios_us_hf_grossing_rank", "ios_us_hf_paid_rank",
            "ios_best_hf_free_rank", "ios_best_hf_free_country", "ios_best_hf_grossing_rank", "ios_best_hf_grossing_country",
            "ios_best_hf_paid_rank", "ios_best_hf_paid_country", "ios_hf_chart_ranks", "ios_best_overall_grossing_rank",
            "ios_keywords_top10_us", "ios_keywords_top10_us_generic", "ios_keywords_top50_us", "ios_keywords_top10_gb", "ios_keywords_top10_au",
            "ios_best_keyword_rank_us", "ios_best_keyword_us", "ios_release_date", "ios_last_update", "ios_price_usd", "ios_has_iap_flag",
            "ios_available_us", "ios_store_url", "ios_data_source",
            "gp_app_id", "gp_title", "gp_developer", "gp_developer_country", "gp_segment", "gp_tier", "gp_subsegment", "gp_class_basis",
            "gp_max_installs", "gp_installs_bucket", "gp_ratings", "gp_score", "gp_hf_free_us", "gp_hf_grossing_us",
            "gp_best_hf_free_rank", "gp_best_hf_free_country", "gp_best_hf_grossing_rank", "gp_best_hf_grossing_country",
            "gp_keywords_top10_us", "gp_keywords_top10_us_generic", "gp_keywords_returned_us", "gp_keywords_top10_gb", "gp_keywords_top10_au",
            "gp_keywords_top10_ca", "gp_keywords_top10_de", "gp_best_keyword_rank_us", "gp_best_keyword_us", "gp_released", "gp_updated",
            "gp_free", "gp_price", "gp_offers_iap", "gp_iap_range", "gp_ad_supported", "gp_url", "gp_data_source",
            "price_model", "price_model_basis", "pm_app", "pm_monthly_usd", "pm_annual_usd", "pm_lifetime_usd", "pm_trial", "pm_free_tier", "pm_source",
            "first_release_date", "first_release_year", "released_since_2025", "ios_months_live", "gp_months_live",
            "ios_us_ratings_per_month", "gp_ratings_per_month", "last_update_any_store", "days_since_update_any_store",
            "ios_share_of_us_ratings_gym_pct", "gp_share_of_installs_gym_pct", "footprint_score_gym", "footprint_rank_gym",
            "ios_rank_us_ratings_gym", "gp_rank_installs_gym", "gp_rank_ratings_gym", "ios_scale_pct_gym", "gp_scale_pct_gym",
            "ios_share_of_us_ratings_mm_pct", "gp_share_of_installs_mm_pct", "footprint_score_mm", "footprint_rank_mm",
            "gp_ratings_per_ios_rating_5_storefronts", "gp_ratings_per_ios_us_rating", "skew_vs_median_ratio", "skew_caveat", "platform_skew", "data_as_of"]
    for c in cols:
        if c not in R.columns:
            R[c] = ""
    R[cols].to_csv(os.path.join(OUT, "cross_store_registry.csv"), index=False, lineterminator="\n")
    print(f"wrote cross_store/cross_store_registry.csv: {len(R)} rows, {len(cols)} columns")
    print("availability:", R.availability.value_counts().to_dict())
    print("canonical segment:", R.segment.value_counts().to_dict())
    print("segment rule:", R.segment_rule.str.split(":").str[0].value_counts().to_dict())
    print("gym/strength set:", int(gym.sum()), "| of which gym variants of mass-market:", int((R.gym_variant_of_massmarket == 1).sum()))
    return R[cols]


DICT = [
    ("registry_id", "row id, ordered by footprint score (gym / strength set first)"),
    ("canonical_name", "short display name (analyst label)"), ("developer", "App Store developer name, else Google Play developer name"),
    ("segment", "canonical segment: the store label where only one store classifies the app; where the two harvesters disagree the label with the stronger evidence level wins (manual override > name / title / publisher rule > description rule > fallback), ties go to iOS"),
    ("segment_rule", "how `segment` was decided"), ("segment_conflict", "1 when the two stores carry different segment labels"),
    ("gym_variant_of_massmarket", "1 when the canonical segment is mass-market but a harvester marks a gym variant (Play subsegment gym_variant, iOS subsegment gym_variant_high_volume_publisher) or the other store puts the app in a gym segment"),
    ("in_gym_strength_set", "1 for canonical tracker / AI planner / programs-coaching apps and gym variants of mass-market publishers (the set behind the top 50)"),
    ("registry_basis", "why the row is in the registry (tier 1-2 gym segment and / or top-40 mass-market, per store)"),
    ("availability", "both | ios_only | android_only (as far as the datasets and spot checks show)"),
    ("availability_check", "evidence behind `availability`: matched (verified / probable), absence backed by a search or official-site check, id guess only (inconclusive), or not checked"),
    ("match_confidence", "verified | probable (see match_evidence); blank for single-store rows"), ("match_decision", "auto (rule in xs_01_match.py) or manual (xs_match_decisions.csv)"),
    ("match_evidence", "signals behind the match"), ("match_note", "manual note or spot-check finding"),
    ("vs_harvester_match_file", "comparison with android/gp_android_vs_ios_match.csv"),
    ("ios_app_id .. ios_data_source", "App Store fields from ios_apps_master.csv (or the iTunes lookup spot check): US rating count and average, rating counts for GB / AU / CA / DE and their sum, US and best Health & Fitness chart ranks with storefront (feeds stop at rank 100), US keyword counts out of 67 (top 10, generic top 10 out of 59, top 50), GB / AU top-10 counts, best keyword, release date, last update, upfront price, IAP flag from the US listing page (ios_listing teardown; blank when not parsed)"),
    ("gp_app_id .. gp_data_source", "Google Play fields from gp_apps_master.csv (or the listing spot check): lifetime worldwide installs and ratings, US score, US and best Health & Fitness chart ranks with storefront (free lists 200, grossing 57-200), US keyword counts out of 67 (top 10, generic top 10; `gp_keywords_returned_us` = returned at all, at most 30 results per query), GB / AU / CA / DE top-10 counts, release and update dates, free / price / IAP / ads flags"),
    ("price_model", "label derived from the iOS upfront price, the iOS IAP flag and the Play free / IAP / ads flags; 'free, no IAP' apps with a priced plan in the pricing matrix are labelled as billed outside the store; without a matrix row a 'free, no IAP' app may be free or billed elsewhere"), ("price_model_basis", "which of those inputs were available"),
    ("pm_*", "US row of pricing/pricing_matrix.csv where the app is in it: monthly, annual, lifetime price text, trial and free-tier notes"),
    ("first_release_date / first_release_year / released_since_2025", "earliest release date across the two stores"),
    ("ios_months_live / gp_months_live", "months between the store release date and 2026-12-11"),
    ("ios_us_ratings_per_month / gp_ratings_per_month", "rating count divided by months live (floor of one month); iOS = US ratings, Play = worldwide ratings"),
    ("last_update_any_store / days_since_update_any_store", "most recent update date on either store"),
    ("ios_share_of_us_ratings_gym_pct / gp_share_of_installs_gym_pct", "app's share of the gym / strength set's total iOS US ratings / Google Play installs"),
    ("footprint_score_gym / footprint_rank_gym", "mean of the two shares (a missing store counts 0) and the resulting rank; the ranking rule of the top 50"),
    ("ios_rank_us_ratings_gym / gp_rank_installs_gym / gp_rank_ratings_gym", "within-store ranks inside the gym / strength set"),
    ("ios_scale_pct_gym / gp_scale_pct_gym", "within-store percentile (100 = largest) inside the gym / strength set"),
    ("*_mm*", "the same shares, score and rank inside the mass-market set"),
    ("gp_ratings_per_ios_rating_5_storefronts", "Play worldwide ratings divided by iOS ratings summed over US, GB, AU, CA, DE (dual-store gym / strength apps with >= 100 ratings on each side)"),
    ("gp_ratings_per_ios_us_rating", "Play worldwide ratings divided by iOS US ratings (same apps)"),
    ("skew_vs_median_ratio", "the 5-storefront ratio divided by the median ratio of those apps"), ("platform_skew", "far stronger on Google Play (>= 4x the median), far stronger on iOS (<= 1/4), else balanced"),
    ("skew_caveat", "set when the Play developer is based outside the five iOS storefronts, so home-market iOS ratings are missing"),
    ("data_as_of", "2026-12-11"),
]


def write_dictionary():
    import csv
    with open(os.path.join(OUT, "cross_store_data_dictionary.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["file", "column", "description"])
        for col, desc in DICT:
            w.writerow(["cross_store_registry.csv", col, desc])
    print("wrote cross_store/cross_store_data_dictionary.csv:", len(DICT), "rows")


if __name__ == "__main__":
    main()
    write_dictionary()
