#!/usr/bin/env python3
"""b2b_build_tables.py - build the B2B2C tables for the gym-chain / coaching-platform research job.

Outputs (DATA/b2b/):
  gym_chain_apps.csv         one row per gym-chain / club / access-network member app
  coaching_platforms.csv     one row per coaching or gym-management platform app
  whitelabel_platforms.csv   one row per white-label vendor, with counts of branded apps visible on store
                             developer pages and in the project's iOS dataset
  store_fetch_extras.csv     store metrics fetched for this job that are not in the harvest datasets

Inputs:
  ios/ios_universe.csv, ios/ios_apps_master.csv, ios/ios_apps_master.json, ios/ios_charts.csv
  android/gp_universe.csv, android/gp_apps_master.json, android/gp_charts.csv
  raw cache of this job (<scratchpad>/raw/b2b): Play listings / developer pages (b2b_gp_fetch.mjs), App Store
  lookups / developer lookups (b2b_ios_fetch.py), listing pages with in-app purchases (fetch_appstore_iap.py ->
  b2b_work/listing_out.jsonl).

Row scope:
  gym_chain_apps      = tier 1-2 apps of segment gym_chain_member in ios_universe.csv or gp_universe.csv, merged
                        when the same app is on both stores, plus the brief's named apps outside that set
                        (EGYM Fitness, Technogym, Smart Fit iOS, Play listings of Orangetheory, Life Time, ...).
  coaching_platforms  = tier 1-2 apps of segment coaching_platform_b2b, plus the brief's named platforms.

Labels: store metrics are store-reported on 11 Dec 2026. Feature flags are EITHER keyword tags on the store
listing text (feature_basis = listing_keywords; English, German and Portuguese patterns) OR set by hand after
reading the listing and the operator's page (feature_basis = reviewed). Platform vendor is inferred from the
bundle / package identifier unless stated otherwise. Prices and scale figures are company-stated; the source
URL is in the row. "not found" means looked for and not found; an empty cell means not collected.
"""
import csv
import glob
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, ".."))
RAW = os.environ.get("B2B_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/b2b")
WORK = os.environ.get("B2B_WORK_DIR", "/tmp/claude-0/s/464126820108/scratchpad/b2b_work")
OUT = os.path.join(DATA, "b2b")
AS_OF = "2026-12-11"


def rd(path):
    return list(csv.DictReader(open(os.path.join(DATA, path), newline="", encoding="utf-8")))


def num(x):
    try:
        return int(float(x))
    except Exception:
        return None


# ----------------------------------------------------------------------------------------------------------
# Load datasets
# ----------------------------------------------------------------------------------------------------------
IOS_U = {r["app_id"]: r for r in rd("ios/ios_universe.csv")}
IOS_M = {r["app_id"]: r for r in rd("ios/ios_apps_master.csv")}
IOS_J = {str(a["app_id"]): a for a in json.load(open(os.path.join(DATA, "ios/ios_apps_master.json"), encoding="utf-8"))["apps"]}
GP_U = {r["app_id"]: r for r in rd("android/gp_universe.csv")}
GP_J = {a["app_id"]: a for a in json.load(open(os.path.join(DATA, "android/gp_apps_master.json"), encoding="utf-8"))}

IOS_CH = {}
for r in rd("ios/ios_charts.csv"):
    if r["scope"] == "health_fitness":
        IOS_CH.setdefault(r["app_id"], []).append((r["country"], r["chart"].replace("top_", ""), int(r["rank"])))
GP_CH = {}
for r in rd("android/gp_charts.csv"):
    if r["scope"] == "health_fitness":
        GP_CH.setdefault(r["app_id"], []).append((r["country"], r["collection"].replace("top_", ""), int(r["rank"])))

# extra Play listings fetched for this job
GP_X = {}
for f in glob.glob(os.path.join(RAW, "gp_app", "*.json")):
    rec = json.load(open(f, encoding="utf-8"))
    if rec.get("status") == "ok":
        GP_X[rec["appId"]] = rec

# extra App Store lookups (per storefront)
IOS_X = {}  # (app_id, cc) -> record
for f in glob.glob(os.path.join(RAW, "ios_lookup", "*.json")):
    name = os.path.basename(f)
    m = re.match(r"lookup_([a-z]{2})_", name)
    try:
        res = json.load(open(f, encoding="utf-8")).get("results", [])
    except Exception:
        continue
    for r in res:
        if r.get("wrapperType", "software") != "software" and r.get("kind") != "software":
            continue
        cc = m.group(1) if m else ("br" if "totalpass" in name or "fitastic" in name or "tecnofit" in name else "in")
        IOS_X[(str(r.get("trackId")), cc)] = r

# listing pages (in-app purchases)
IAP = {}
p = os.path.join(WORK, "listing_out.jsonl")
if os.path.exists(p):
    for line in open(p, encoding="utf-8"):
        r = json.loads(line)
        if r.get("http") == "200":
            IAP[(r["id"], r["storefront"])] = r
for r in rd("pricing/appstore_iap_raw.csv"):
    key = (r["apple_id"], r["storefront"])
    if key not in IAP:
        IAP[key] = {"iap": [], "subtitle": None}
    if r["iap_name"]:
        IAP[key].setdefault("iap", []).append([r["iap_name"], r["iap_price_as_listed"]])


def iap_text(aid, ccs=("us", "gb", "au", "in", "br", "de")):
    out = []
    for cc in ccs:
        r = IAP.get((aid, cc))
        if r is None:
            continue
        items = r.get("iap") or []
        status = [a for a, b in items if a.startswith("(")]
        items = [(a, b) for a, b in items if not a.startswith("(")]
        if any("404" in a for a in status):
            continue  # app not published in that storefront
        if items:
            out.append("%s: %s" % (cc, "; ".join("%s %s" % (a, b) for a, b in items[:8])))
        else:
            out.append("%s: none listed" % cc)
    return " | ".join(out)


# ----------------------------------------------------------------------------------------------------------
# Feature tagging from listing text (English / German / Portuguese)
# ----------------------------------------------------------------------------------------------------------
FEATS = {
    "checkin_access": r"check[- ]?in|qr[- ]?code|digital (membership|key|pass|card|access)|contactless|barcode|access (to )?(the|your) (gym|club)|gym entry|\bdoor|unlock|entry (pin|code)|member(ship)? (id|card)|access key|zutritt|einchecken|studio-?zugang|catraca|acesso (à|a) academia|club pass",
    "class_booking": r"book(ing)?s? (a |your |in |into |onto |for |any |any of the )?(group |fitness |gym |favorite |favourite )?(class|session|court|workout|slot|activit|appointment)|class (schedul|booking|timetable|reservation|sign)|reserve|timetable|book classes|kurs(e)? (buchen|reserv)|kursbuchung|termin(e)? buchen|kursplan|agend(ar|amento)|reserv(ar|e) (sua|aulas)|register for classes|book and manage|scheduling|book activities|information and schedules",
    "on_demand_content": r"on[- ]demand|workout videos|video workouts|virtual class|live ?stream|digital workouts|classes at home|at[- ]home workout|home workouts|video library|streaming|online[- ]?(kurse|classes|courses)|aulas online",
    "workout_plans": r"workout (plan|program|routine)|training (plan|program|schedule)|personali[sz]ed (plan|workout|program|training)|curated routine|fitness plan|custom(i[sz]ed)? workout|workout builder|build (your own )?workout|trainingspl(a|ä)n|treino(s)? personalizado|ficha de treino|exercise sheet|your workouts|access your workouts|ai workouts|induction workouts|training routine",
    "workout_logging": r"log (your |an |a |each |the )?(workout|exercise|set|weight|lift|activit|rep)|track (your |all your |every |and log )?(workout|set|rep|weight|lift|exercise|training)|workout (log|tracker|history|diary|tracking)|activity tracker|record your (workout|set|training)|log exercises|logbook|track sets|performance tracking|capture all your workout data|track load|load (evolution|data|history)|note your weights|registr(e|ar) (suas )?cargas|carga|trainingsfortschritt|log results|log workouts|workout logging|each set is recorded|record and view your training",
    "exercise_library": r"exercise (library|tutorial|video|database|demo|guide|instruction)|equipment (tutorial|guide)|how to use|video demonstrations|explanatory videos|exercise technique|movement prep videos|übungs(katalog|videos)|vídeos (explicativos|dos exercícios)|demo video",
    "equipment_integration": r"egym|technogym|matrix|life fitness|precor|smart (equipment|strength)|connected equipment|scan (the|a) (machine|equipment|qr)|data from gym equipment|set up gym equipment|otbeat|myzone",
    "wearables_health_sync": r"apple (health|watch)|health ?connect|healthkit|google fit|fitbit|garmin|strava|heart[- ]rate|wearable|polar|samsung health|withings|\bhealth app\b",
    "crowd_meter": r"crowd meter|how busy|live (attendance|occupancy|capacity)|gym capacity|busy(ness)?|quieter times|real-time (club )?capacity|popular times|capacity utili[sz]ation|auslastung|ocupação|unit occupancy|club occupancy",
    "perks_discounts": r"perks|discount|rewards|exclusive offers|\bdeals\b|partner offers|savings|member benefits|bonus(programm| program)|vorteile|descontos|benefícios",
    "referral_guest": r"refer[- ]a[- ]friend|referral|invite (a |your )?friend|guest pass|bring a (friend|guest)|refer friends|club pass|freunde (einladen|werben)|indique|convide",
    "pt_booking_upsell": r"personal train(er|ing)|pt (session|taster)|book a (trainer|coach)|coaching|1[- ]on[- ]1|one[- ]on[- ]one|trainer appointment|trainertermin|personal online coach",
    "social_challenges": r"challenge|leaderboard|community|friends|social|compete|achievement|badge|streak|ranking|desafio|comunidade",
    "nutrition": r"nutrition|meal|recipe|calorie|\bdiet|ernährung|rezept|nutri|receitas|dieta",
    "ai_features": r"\bai\b|a\.i\.|artificial intelligence|machine learning|smart coach|genius|\bki\b|inteligência artificial|l•ai•c",
    "membership_mgmt": r"manage (your )?(membership|account)|payment|billing|freeze|upgrade (your )?membership|join (online|today|in the app)|sign up for (your|a) membership|direct debit|contract|membership details|mitgliedschaft|vertrag|kündig|mensalidade|plano|contrato|financeiro|account management",
    "body_scan": r"body (scan|composition|analysis)|inbody|evolt|styku|bio[- ]?age|body metrics|physical (assessment|evaluation)|avaliação física",
}
RX = {k: re.compile(v, re.I) for k, v in FEATS.items()}
FEAT_COLS = list(FEATS)


def listing_text(ios_id, gp_id):
    parts = []
    if ios_id and ios_id in IOS_J:
        a = IOS_J[ios_id]
        parts += [a.get("description", ""), a.get("release_notes", "")]
    if gp_id:
        a = GP_J.get(gp_id) or (GP_X.get(gp_id) or {}).get("data") or {}
        parts += [a.get("description", "") or "", a.get("summary", "") or "", a.get("recent_changes", "") or a.get("recentChanges", "") or ""]
    return " \n ".join(p for p in parts if p)


def auto_tags(text):
    return {k: ("y" if rx.search(text) else "") for k, rx in RX.items()}


# ----------------------------------------------------------------------------------------------------------
# White-label / technology platform inferred from bundle or package identifier
# ----------------------------------------------------------------------------------------------------------
PLATFORM_PATTERNS = [
    (r"^com\.netpulse\.", "EGYM branded member app (Netpulse)"),
    (r"^com\.innovatise\.", "Innovatise (myFitApp)"),
    (r"^(eu\.virtuagym\.|digifit\.android\.virtuagym\.|digifit\.virtuagym\.)", "Virtuagym"),
    (r"^com\.technogym\.mywellness\.", "Technogym Mywellness"),
    (r"^(com\.mysports\.branded\.|io\.noexcuse\.|de\.mysports\.)", "Sport Alliance (Magicline / MySports)"),
    (r"^com\.perfectgym", "Sport Alliance (PerfectGym)"),
    (r"^com\.sportable\.", "Sportable (white label)"),
    (r"^com\.membr\.", "Xplor (Membr / Xplor Gym)"),
    (r"^com\.marianatek\.", "Xplor (Mariana Tek)"),
    (r"^com\.fitnessmobileapps\.", "Mindbody branded app"),
    (r"^com\.trainerize\.", "ABC Trainerize custom branded app"),
    (r"^br\.com\.w12\.", "W12 (EVO)"),
    (r"^com\.shc\.", "Smart Health Clubs"),
    (r"^(com\.clubwise\.|clubwise\.com\.)", "ClubWise"),
    (r"^com\.daxko\.", "Daxko (Club Automation)"),
    (r"^com\.pushpress\.", "PushPress"),
    (r"^com\.ribbon\.", "Momence"),
    (r"^com\.treshna\.", "GymMaster (Treshna)"),
    (r"^ie\.zappy\.", "ABC Glofox"),
    (r"^com\.myperformanceiq\.", "Performance IQ"),
    (r"^com\.hapana\.", "Hapana"),
]


def platform_of(ids):
    for i in ids:
        if not i:
            continue
        for pat, name in PLATFORM_PATTERNS:
            if re.search(pat, i, re.I):
                return name, "identifier %s" % i
    return "", ""


# ----------------------------------------------------------------------------------------------------------
# Matching between stores (hand-made: the harvest match file has no rows for these segments)
# ----------------------------------------------------------------------------------------------------------
GP_TO_IOS = {
    "com.planetfitness": "399857015", "fit.cure.android": "1217794588", "com.gympass": "703761434",
    "com.eokoe.smartfitcoach": "1308265270", "com.totalpassmobile": "1506830649", "com.basicfit.trainingApp": "1588263601",
    "com.puregym": "588860938", "com.ideawork.icrunch": "398210959", "com.netpulse.mobile.thegymgroup": "1444707310",
    "com.innovatise.everyoneactive": "974698722", "co.uk.davidlloyd.mobileapp": "1037992616",
    "com.heroworkout.mamba.mcfit": "6479526965", "com.nomergy.snapjourney.lift": "1589180129",
    "com.mysports.branded.pfaustralia": "6772990905", "com.mindbodyonline.connect": "689501356",
    "com.lafitness.lafitness": "376098999", "com.classpass.classpass": "912947244", "com.anytimefitness.userapp": "1598355340",
    "io.a24go.android.dev": "1291447822", "com.urbansportsclub": "998362348", "com.vasafitness.members": "1486665906",
    "de.fitx.mobile": "6444621085", "clubwise.com.fitsense": "1134519201", "de.hansefit.mobileapp": "1501827013",
    "com.innovatise.placesleisureman": "6473368226", "digifit.android.virtuagym.pro.everlast": "6449838043",
    "com.vivaleisure.clublime_member": "1474760146", "com.sportable.sportable_white_label_app.allinclusive": "6748354574",
    "com.technogym.mywellness.fernwood": "1471097941", "com.mysports.branded.fitomat": "6742009670",
    "com.vivaleisure.plus_fitness_member_id": "1612191369", "digifit.android.virtuagym.pro.buzzgymsuperclub": "1446030164",
    "com.kieser.KieserKonnect": "1439378595",
    # named apps fetched for this job
    "com.orangetheoryfitness.orangetheory": "1424351827", "com.lifetimefitness.interests.fitness": "1192326768",
    "com.netpulse.mobile.netpulsefitness": "1322364290", "com.qualitrain.fitness": "1421025002",
    "com.netpulse.mobile.fitnessfirst": "1499842546", "com.flg.kubofitapp.ff": "1575821516",
    "com.dwfitnessfirstcore.core": "1587543992", "com.technogym.tgapp": "976506047",
    # coaching platforms
    "br.com.fitastic.appaluno": "1360859531", "io.noexcuse.android": "1206433997", "com.treshna.memberportal": "1297093746",
    "digifit.virtuagym.client.android": "808207399", "com.trainerize.Trainerize": "516851502", "com.everfit": "1438926364",
    "com.trainerfu.android": "807834256", "co.truecoach.client": "1439127794", "com.TrainHeroic.TrainHeroic": "955074569",
    "com.hevycoach.app": "6502961756", "app.coachrx.android": "1544150077", "com.wodify.client.prd": "1563729830",
    "com.pushpress.memberportal": "1309909578", "com.flatironssoftware.sugarwod": "665516348", "com.ribbon.mobileApp": "1577856009",
    "ie.zappy.fennec.oneapp_glofox": "916224471", "net.mypthub.kilo": "1473947709", "com.zenplanner.memberapp": "1065000091",
    "com.bridgeathletic.tracker": "1024299963", "app.mfit.personal": "1283273690",
}
IOS_TO_GP = {v: k for k, v in GP_TO_IOS.items()}

# App Store apps outside ios_universe tiers 1-2 that the brief names (or that pair with a Play tier 1-2 app)
EXTRA_IOS_CHAIN = ["1322364290", "976506047", "1308265270", "1506830649", "1587543992"]
EXTRA_GP_CHAIN = ["com.orangetheoryfitness.orangetheory", "com.lifetimefitness.interests.fitness",
                  "com.netpulse.mobile.netpulsefitness", "com.qualitrain.fitness", "com.netpulse.mobile.fitnessfirst",
                  "com.flg.kubofitapp.ff", "com.dwfitnessfirstcore.core", "com.technogym.tgapp"]
EXTRA_IOS_COACH = ["6502961756", "1473947709", "973466681", "1544150077", "665516348", "916224471", "1360859531", "1638377758"]
EXTRA_GP_COACH = ["co.truecoach.client", "com.TrainHeroic.TrainHeroic", "com.hevycoach.app", "app.coachrx.android",
                  "com.wodify.client.prd", "com.pushpress.memberportal", "com.flatironssoftware.sugarwod", "com.ribbon.mobileApp",
                  "ie.zappy.fennec.oneapp_glofox", "net.mypthub.kilo", "com.zenplanner.memberapp", "com.bridgeathletic.tracker",
                  "app.mfit.personal"]


# ----------------------------------------------------------------------------------------------------------
# Store metric helpers
# ----------------------------------------------------------------------------------------------------------
def ios_metrics(aid):
    u = IOS_U.get(aid) or IOS_M.get(aid) or {}
    j = IOS_J.get(aid, {})
    out = {
        "ios_app_id": aid, "ios_name": u.get("name", ""), "ios_developer": u.get("developer", ""),
        "ios_segment_tier": ("%s t%s" % (u.get("segment", ""), u.get("tier", ""))) if u.get("segment") else "",
        "ios_us_ratings": u.get("us_rating_count") if "us_rating_count" in u else u.get("rating_count_us", ""),
        "ios_us_rating": u.get("us_rating") if "us_rating" in u else u.get("avg_rating_us", ""),
        "ios_ratings_gb": u.get("rating_count_gb", ""), "ios_ratings_au": u.get("rating_count_au", ""),
        "ios_ratings_ca": u.get("rating_count_ca", ""), "ios_ratings_de": u.get("rating_count_de", ""),
        "ios_release_date": (u.get("release_date") or "")[:10],
        "ios_last_update": (u.get("last_update") or u.get("current_version_date") or "")[:10],
        "ios_bundle_id": (IOS_M.get(aid) or {}).get("bundle_id", "") or j.get("bundle_id", ""),
    }
    other = []
    for (xid, cc), r in sorted(IOS_X.items()):
        if xid != aid:
            continue
        if not out["ios_name"]:
            out["ios_name"] = r.get("trackName", "")
            out["ios_developer"] = r.get("artistName", "")
            out["ios_release_date"] = (r.get("releaseDate") or "")[:10]
            out["ios_last_update"] = (r.get("currentVersionReleaseDate") or "")[:10]
            out["ios_bundle_id"] = r.get("bundleId", "")
            out["ios_segment_tier"] = "not in ios_universe (lookup %s)" % cc
        cnt = r.get("userRatingCount")
        avg = r.get("averageUserRating")
        if cc == "de" and not out["ios_ratings_de"] and cnt is not None:
            out["ios_ratings_de"] = cnt
        if cc in ("br", "in", "fr", "nl") and cnt is not None:
            other.append("%s:%s (%.2f)" % (cc, cnt, avg or 0))
        if cc == "de" and cnt is not None:
            other.append("de:%s (%.2f)" % (cnt, avg or 0))
        if cc == "gb" and not out["ios_ratings_gb"] and cnt is not None:
            out["ios_ratings_gb"] = cnt
    out["ios_ratings_other_storefronts"] = "; ".join(other)
    ch = sorted(IOS_CH.get(aid, []), key=lambda t: t[2])
    out["ios_hf_chart_ranks"] = "; ".join("%s %s #%d" % c for c in ch)
    return out


def gp_metrics(gid):
    u = GP_U.get(gid)
    j = GP_J.get(gid)
    out = {"gp_app_id": gid}
    if u or j:
        s = u or j
        out.update({
            "gp_title": s.get("title", ""), "gp_developer": s.get("developer", ""),
            "gp_developer_country": s.get("developer_country", ""),
            "gp_segment_tier": "%s t%s" % (s.get("segment", ""), s.get("tier", "")),
            "gp_installs_bucket": s.get("installs_bucket", ""), "gp_max_installs": s.get("max_installs", ""),
            "gp_ratings": s.get("ratings", ""), "gp_score": str(s.get("score", "") or "")[:4],
            "gp_released": str(s.get("released_date") or s.get("released") or "")[:12],
            "gp_updated": str(s.get("updated_date") or s.get("updated") or "")[:10],
            "gp_offers_iap": (j or {}).get("iap_range", "") or s.get("offers_iap", ""),
            "gp_data_source": "gp_universe.csv" if u else "gp_apps_master.csv",
        })
        if j and j.get("hist_1") not in (None, ""):
            tot = sum(num(j.get("hist_%d" % i)) or 0 for i in range(1, 6))
            if tot:
                out["gp_share_1_star"] = round((num(j.get("hist_1")) or 0) / tot, 3)
    elif gid in GP_X:
        rec = GP_X[gid]
        d = rec["data"]
        hist = d.get("histogram") or {}
        tot = sum(hist.get(str(i), 0) or 0 for i in range(1, 6))
        import datetime
        upd = d.get("updated")
        out.update({
            "gp_title": d.get("title", ""), "gp_developer": d.get("developer", ""),
            "gp_developer_country": ((d.get("developerCountry") or {}).get("name") or ""),
            "gp_segment_tier": "not in gp_universe tiers (fetched %s storefront)" % rec["country"],
            "gp_installs_bucket": d.get("installs", ""), "gp_max_installs": d.get("maxInstalls", ""),
            "gp_ratings": d.get("ratings", ""), "gp_score": ("%.2f" % d["score"]) if d.get("score") else "",
            "gp_released": d.get("released", "") or "",
            "gp_updated": datetime.datetime.fromtimestamp(upd / 1000, datetime.timezone.utc).strftime("%Y-%m-%d") if upd else "",
            "gp_offers_iap": d.get("IAPRange") or ("true" if d.get("offersIAP") else "false"),
            "gp_data_source": "b2b_gp_fetch (%s)" % rec["country"],
        })
        if tot:
            out["gp_share_1_star"] = round((hist.get("1", 0) or 0) / tot, 3)
    ch = sorted(GP_CH.get(gid, []), key=lambda t: t[2])
    out["gp_hf_chart_ranks"] = "; ".join("%s %s #%d" % c for c in ch)
    return out


def store_urls(ios_id, gp_id):
    u = []
    if ios_id:
        cc = "us"
        if ios_id not in IOS_U:  # looked up in another storefront for this job
            cc = next((c for (i, c) in sorted(IOS_X) if i == ios_id and c != "us"), "us")
        u.append("https://apps.apple.com/%s/app/id%s" % (cc, ios_id))
    if gp_id:
        u.append("https://play.google.com/store/apps/details?id=%s" % gp_id)
    return u


# ----------------------------------------------------------------------------------------------------------
# Hand-made notes for the brief's closer-look gym apps. Keys: iOS id (or Play id when there is no iOS id).
# f = feature overrides (y / n / partial); every other field is free text with its source.
# ----------------------------------------------------------------------------------------------------------
Y, N, P = "y", "n", "partial"
CHAIN_NOTES = {
    "399857015": dict(brand="Planet Fitness", operator="Planet Fitness, Inc.", app_type="chain_or_club", home="US",
        f=dict(checkin_access=Y, class_booking=Y, on_demand_content=Y, workout_plans=Y, workout_logging=Y, exercise_library=Y,
               equipment_integration=N, wearables_health_sync=Y, crowd_meter=Y, perks_discounts=Y, referral_guest=Y,
               pt_booking_upsell=N, social_challenges=N, nutrition=N, ai_features=N, membership_mgmt=Y, body_scan=N),
        logger="Activity Tracker and 'log exercises' on a checked-in home screen; routines, videos and tutorials are open to non-members. Recent written reviews: 4% (App Store US, n=200) and 3% (Play US, n=200) mention workout tracking; 39% / 26% mention check-in or access, mean 1.8 / 1.5 stars. Reviewers call logging limited ('only 20 to choose from') and say the redesign put workouts ahead of the membership card.",
        pricing="Free with membership; routines and tracking free to non-members; no in-app purchases listed (US).",
        scale="~21.5M members, 2,962 clubs at 30 Sep 2026 (company-stated, via NOTES/09); app ~9M US active users (Sensor Tower estimate, Dec 2025, via NOTES/03)",
        src=["https://apps.apple.com/us/app/planet-fitness/id399857015", "NOTES/09_consumer_industry_trends.md", "NOTES/03_market_size_downloads_revenue.md"]),
    "1424351827": dict(brand="Orangetheory Fitness", operator="Orangetheory Fitness (Ultimate Fitness Group)", app_type="chain_or_club", home="US",
        f=dict(checkin_access=N, class_booking=Y, on_demand_content=N, workout_plans=N, workout_logging=P, exercise_library=N,
               equipment_integration=Y, wearables_health_sync=Y, crowd_meter=N, perks_discounts=Y, referral_guest=N,
               pt_booking_upsell=N, social_challenges=Y, nutrition=N, ai_features=N, membership_mgmt=N, body_scan=Y),
        logger="No set-and-rep logger: class summaries, long-term trends and challenge results from in-studio heart-rate tracking; 'manage out-of-studio workouts'; InBody scans. App Store review feed returned no entries on 11 Dec 2026.",
        pricing="Free with membership; in-app purchase 'Apple Watch In-Studio Enrollment' $99.00 (US).",
        scale="not found",
        src=["https://apps.apple.com/us/app/id1424351827"]),
    "1192326768": dict(brand="Life Time Digital", operator="Life Time, Inc.", app_type="chain_or_club", home="US",
        f=dict(checkin_access=Y, class_booking=Y, on_demand_content=Y, workout_plans=Y, workout_logging=Y, exercise_library=N,
               equipment_integration=N, wearables_health_sync=Y, crowd_meter=N, perks_discounts=N, referral_guest=N,
               pt_booking_upsell=Y, social_challenges=N, nutrition=Y, ai_features=Y, membership_mgmt=Y, body_scan=Y),
        logger="'Follow a training program and track every detail of your workouts'; L.AI.C AI concierge builds workouts and answers questions; trainer matching, cafe and spa ordering. Recent written reviews (App Store US, n=200): mean 1.8 stars; 34% about booking, 6% about tracking (mean 2.2), including 'I simply wanted to document my workout ... reps and weights ... I just have to keep using the Notes app'.",
        pricing="Free with membership; no in-app purchases listed (US).",
        scale="not found",
        src=["https://apps.apple.com/us/app/id1192326768"]),
    "398210959": dict(brand="Crunch Fitness", operator="Crunch Fitness", app_type="chain_or_club", home="US",
        f=dict(checkin_access=Y, class_booking=Y, on_demand_content=N, workout_plans=N, workout_logging=Y, exercise_library=N,
               equipment_integration=N, wearables_health_sync=Y, crowd_meter=N, perks_discounts=N, referral_guest=N,
               pt_booking_upsell=N, social_challenges=N, nutrition=N, ai_features=N, membership_mgmt=Y, body_scan=N),
        logger="Listing: 'Record your workouts and set personal fitness goals' and wearable connection. Recent written reviews (App Store US, n=200): mean 4.5 stars; 40% about class booking, 2% about tracking.",
        pricing="Free with membership; no in-app purchases listed (US).", scale="not found",
        src=["https://apps.apple.com/us/app/id398210959"]),
    "1598355340": dict(brand="AF App (Anytime Fitness)", operator="Anytime Fitness, LLC", app_type="chain_or_club", home="US (franchise; AU, CA, GB)",
        f=dict(checkin_access=Y, class_booking=N, on_demand_content=Y, workout_plans=Y, workout_logging=P, exercise_library=Y,
               equipment_integration=N, wearables_health_sync=Y, crowd_meter=Y, perks_discounts=N, referral_guest=N,
               pt_booking_upsell=Y, social_challenges=Y, nutrition=Y, ai_features=Y, membership_mgmt=N, body_scan=N),
        logger="Onboarding builds a plan (workouts, tips, weekly challenges); digital workouts; coach video chat and messaging; Apple Health data shared with the coach. Gym access, busyness and AI custom workouts are described in reviews, not in the listing. Recent written reviews: 12% (App Store US, n=200, mean 2.2) and 13% (AU, n=100, mean 1.9) mention tracking or plans; e.g. 'it lacks the ability to track workouts or nutrition. Instead it wants you to link to other apps'.",
        pricing="Free with membership; no in-app purchases listed (US). Apple Fitness+ included for UK and Ireland members from 4 Aug 2026, after Australia, Canada, Japan and the US (Athletech News).",
        scale="6,000+ clubs worldwide; 180 clubs in UK and Ireland (Athletech News, 4 Aug 2026)",
        src=["https://apps.apple.com/us/app/id1598355340", "https://athletechnews.com/anytime-fitness-apple-fitness-plus-uk-ireland/"]),
    "376098999": dict(brand="LA Fitness Mobile", operator="Fitness International, LLC", app_type="chain_or_club", home="US",
        f=dict(checkin_access=Y, class_booking=Y, on_demand_content=N, workout_plans=N, workout_logging=N, exercise_library=N,
               equipment_integration=N, wearables_health_sync=Y, crowd_meter=N, perks_discounts=N, referral_guest=N,
               pt_booking_upsell=Y, social_challenges=N, nutrition=N, ai_features=N, membership_mgmt=N, body_scan=N),
        logger="No workout feature: mobile membership card (also on Apple Watch), class and court booking, PT session booking, check-in history.",
        pricing="Free with membership; no in-app purchases listed (US).", scale="not found",
        src=["https://apps.apple.com/us/app/id376098999"]),
    "1291447822": dict(brand="24GO by 24 Hour Fitness", operator="24 Hour Fitness (developer of record: Your Trainer Inc. / Muuv Solutions LLC)", app_type="chain_or_club", home="US",
        f=dict(checkin_access=Y, class_booking=Y, on_demand_content=Y, workout_plans=Y, workout_logging=Y, exercise_library=Y,
               equipment_integration=N, wearables_health_sync=Y, crowd_meter=N, perks_discounts=N, referral_guest=N,
               pt_booking_upsell=Y, social_challenges=Y, nutrition=N, ai_features=N, membership_mgmt=N, body_scan=N),
        logger="24 Smart Start multi-week plan, daily picked workouts, thousands of workouts with partner content (Les Mills, Zumba), activity logging and badges, Apple Watch, Fitbit and heart-rate monitor support. Recent written reviews: 4% mention tracking on both stores (n=200 each); 36% (App Store) and 22% (Play) are about check-in or access, mean 1.5 / 1.7 stars.",
        pricing="Free with membership; in-app purchases '24 Hour Fitness Digital' $3.99 and '24GO Plus Monthly' $3.99 (US).", scale="not found",
        src=["https://apps.apple.com/us/app/id1291447822"]),
    "588860938": dict(brand="PureGym", operator="PureGym Limited", app_type="chain_or_club", home="GB",
        f=dict(checkin_access=Y, class_booking=Y, on_demand_content=Y, workout_plans=Y, workout_logging=P, exercise_library=N,
               equipment_integration=N, wearables_health_sync=N, crowd_meter=Y, perks_discounts=N, referral_guest=N,
               pt_booking_upsell=Y, social_challenges=N, nutrition=Y, ai_features=N, membership_mgmt=Y, body_scan=N),
        logger="Listing tracks attendance ('Track activity'); puregym.com/app adds 'Personalised training plans' and 'Build your bespoke workout plan'; no set-and-rep logging is described. A dedicated Personal Training tab was added in the Dec 2026 release notes. Recent written reviews (GB): tracking 2% (App Store, n=200) and 0% (Play, n=200); bugs 36% / 34%, login 31% / 6%, access 29% / 14%.",
        pricing="Free with membership; no in-app purchases listed (GB).",
        scale="2.1M members (EuropeActive/Deloitte for 2025, via NOTES/09)",
        src=["https://apps.apple.com/gb/app/id588860938", "https://www.puregym.com/app/", "NOTES/09_consumer_industry_trends.md"]),
    "1444707310": dict(brand="The Gym Group", operator="The Gym Group plc", app_type="chain_or_club", home="GB",
        f=dict(checkin_access=Y, class_booking=Y, on_demand_content=Y, workout_plans=Y, workout_logging=P, exercise_library=Y,
               equipment_integration=N, wearables_health_sync=Y, crowd_meter=Y, perks_discounts=Y, referral_guest=N,
               pt_booking_upsell=Y, social_challenges=N, nutrition=N, ai_features=N, membership_mgmt=Y, body_scan=N),
        logger="Workout Hub: recommended workouts, 'create your own workout' from an exercise library, how-to videos, HealthKit; Fiit on-demand videos for all members. Recent written reviews (GB): tracking 2% (App Store, n=200) and 0% (Play); one asks to 'log weight lifted against each workout, instead of just a fixed workout I can check off'.",
        pricing="Free with membership; no in-app purchases listed (GB).", scale="not found",
        src=["https://apps.apple.com/gb/app/id1444707310"]),
    "1588263601": dict(brand="Basic-Fit", operator="Basic-Fit N.V.", app_type="chain_or_club", home="NL (FR, BE, ES, DE)",
        f=dict(checkin_access=Y, class_booking=N, on_demand_content=Y, workout_plans=Y, workout_logging=P, exercise_library=Y,
               equipment_integration=N, wearables_health_sync=N, crowd_meter=Y, perks_discounts=N, referral_guest=N,
               pt_booking_upsell=Y, social_challenges=Y, nutrition=Y, ai_features=N, membership_mgmt=Y, body_scan=N),
        logger="QR entry pass, club and home workouts, training plans, audio coach, workout builder, equipment tutorials, progress page, badges and streaks; paid extras 'Personal Online Coach' and personal-training intro. Set-and-rep logging is not described on the listing or the app page; Play reviews (GB storefront, English, n=200) mention tracking in 3%.",
        pricing="Free for all members; paid extras sold with the membership (prices not on the app page).",
        scale="1,700+ clubs (company page, 11 Dec 2026); 5.8M members (EuropeActive/Deloitte for 2025, via NOTES/09)",
        src=["https://apps.apple.com/gb/app/id1588263601", "https://www.basic-fit.com/en-nl/fitness/basic-fit-app", "NOTES/09_consumer_industry_trends.md"]),
    "1037992616": dict(brand="David Lloyd Clubs", operator="David Lloyd Leisure", app_type="chain_or_club", home="GB (EU clubs)",
        f=dict(checkin_access=N, class_booking=Y, on_demand_content=Y, workout_plans=N, workout_logging=N, exercise_library=N,
               equipment_integration=N, wearables_health_sync=Y, crowd_meter=N, perks_discounts=Y, referral_guest=N,
               pt_booking_upsell=Y, social_challenges=Y, nutrition=N, ai_features=N, membership_mgmt=Y, body_scan=N),
        logger="No logger: bookings (courts, classes, PT), hundreds of on-demand workouts, Apple Health, partner discounts, food and drink ordering, in-app chat. Recent written reviews (App Store GB, n=100): 37% about booking, 1% about tracking.",
        pricing="Free with membership; no in-app purchases listed (GB).", scale="not found",
        src=["https://apps.apple.com/gb/app/id1037992616"]),
    "1589180129": dict(brand="Snap Fitness", operator="Lift Brands", app_type="chain_or_club", home="US (AU, GB)",
        f=dict(checkin_access=N, class_booking=Y, on_demand_content=Y, workout_plans=Y, workout_logging=Y, exercise_library=N,
               equipment_integration=N, wearables_health_sync=N, crowd_meter=N, perks_discounts=Y, referral_guest=N,
               pt_booking_upsell=N, social_challenges=Y, nutrition=Y, ai_features=N, membership_mgmt=Y, body_scan=N),
        logger="Listing: challenges, programs, 'Workout logging to track and celebrate your progress', on-demand content, custom meal plans, mindfulness. Recent written reviews: tracking 12% (App Store US, n=88, mean 4.3) and 3% (AU, n=66).",
        pricing="Free for members; no in-app purchases listed (US).", scale="not found",
        src=["https://apps.apple.com/us/app/id1589180129"]),
    "1499842546": dict(brand="Fitness First Germany", operator="LifeFit Group", app_type="chain_or_club", home="DE",
        f=dict(checkin_access=Y, class_booking=Y, on_demand_content=Y, workout_plans=Y, workout_logging=Y, exercise_library=Y,
               equipment_integration=Y, wearables_health_sync=N, crowd_meter=Y, perks_discounts=N, referral_guest=Y,
               pt_booking_upsell=Y, social_challenges=Y, nutrition=N, ai_features=N, membership_mgmt=Y, body_scan=Y),
        logger="EGYM branded member app: own training plans from 800+ exercises, trainer-made plans, activity tracking and levels, bio-age, club ranking and challenges, contract self-service, live capacity. Recent written reviews (App Store DE, n=100): mean 4.4 stars; 28% about class booking, 4% about tracking.",
        pricing="Free with membership.", scale="not found",
        src=["https://apps.apple.com/de/app/id1499842546"]),
    "1575821516": dict(brand="Fitness First Australia", operator="Fitness and Lifestyle Group", app_type="chain_or_club", home="AU",
        f={}, logger="Listing covers access, bookings, offers and referrals; no workout logging described.", pricing="Free with membership.", scale="not found",
        src=["https://apps.apple.com/au/app/id1575821516"]),
    "1587543992": dict(brand="Fitness First UK", operator="Fitness First Clubs Limited", app_type="chain_or_club", home="GB",
        f={}, logger="not reviewed (tier 3 on the App Store)", pricing="Free with membership.", scale="not found",
        src=["https://apps.apple.com/gb/app/id1587543992"]),
    "1612191369": dict(brand="Plus Fitness Member", operator="Viva Leisure", app_type="chain_or_club", home="AU",
        f=dict(checkin_access=Y, class_booking=Y, on_demand_content=N, workout_plans=N, workout_logging=N, exercise_library=N,
               equipment_integration=N, wearables_health_sync=N, crowd_meter=N, perks_discounts=N, referral_guest=N,
               pt_booking_upsell=N, social_challenges=N, nutrition=N, ai_features=N, membership_mgmt=Y, body_scan=N),
        logger="Access-key app only (phone unlocks doors, class booking, membership details). Recent written reviews (App Store AU, n=71): 46% about access, mean 1.6 stars.",
        pricing="Free with membership; no in-app purchases listed (AU).", scale="not found",
        src=["https://apps.apple.com/au/app/id1612191369"]),
    "1474760146": dict(brand="Club Lime", operator="Viva Leisure", app_type="chain_or_club", home="AU",
        f=dict(checkin_access=Y, class_booking=Y, on_demand_content=N, workout_plans=Y, workout_logging=P, exercise_library=Y,
               equipment_integration=N, wearables_health_sync=Y, crowd_meter=Y, perks_discounts=N, referral_guest=N,
               pt_booking_upsell=N, social_challenges=N, nutrition=N, ai_features=Y, membership_mgmt=Y, body_scan=N),
        logger="Door access, class booking, equipment guides, 'personalised AI workouts', real-time capacity, health scores from Health Connect. The AI coach is sold in the app. Recent written reviews (App Store AU, n=100): 39% about access, none about tracking.",
        pricing="Free with membership; in-app purchases 'Club Lime Coach AI' $9.99 monthly and $99.99 annual (AU storefront, AUD); Play lists $6.49-$64.99 per item.",
        scale="130+ Club Lime locations (store listing)",
        src=["https://apps.apple.com/au/app/id1474760146"]),
    "1217794588": dict(brand="cult.fit", operator="Curefit Healthcare Pvt. Ltd.", app_type="chain_or_club", home="IN",
        f=dict(checkin_access=N, class_booking=Y, on_demand_content=Y, workout_plans=Y, workout_logging=N, exercise_library=N,
               equipment_integration=N, wearables_health_sync=N, crowd_meter=N, perks_discounts=N, referral_guest=N,
               pt_booking_upsell=Y, social_challenges=Y, nutrition=Y, ai_features=N, membership_mgmt=Y, body_scan=N),
        logger="Class and sports booking, at-home workouts (1,200+ on the site), plans with trainers; 'Track calorie burn with energy meter' rather than a set-and-rep log. Recent written reviews (IN): tracking 2% on both stores (n=200 each); bugs 34% (App Store) and 16% (Play).",
        pricing="cultpass PRO from Rs 766/month and ELITE from Rs 1,198/month (cult.fit, 11 Dec 2026); in-app purchases Cultpass LIVE Rs 999 monthly, Rs 1,099 quarterly, Rs 1,999 yearly (IN storefront).",
        scale="not found on the site",
        src=["https://apps.apple.com/in/app/id1217794588", "https://www.cult.fit/"]),
    "1308265270": dict(brand="Smart Fit", operator="Smartfit Escola de Ginastica e Danca SA", app_type="chain_or_club", home="BR (Latin America)",
        f=dict(checkin_access=N, class_booking=N, on_demand_content=N, workout_plans=Y, workout_logging=Y, exercise_library=Y,
               equipment_integration=N, wearables_health_sync=N, crowd_meter=Y, perks_discounts=Y, referral_guest=N,
               pt_booking_upsell=N, social_challenges=Y, nutrition=Y, ai_features=N, membership_mgmt=N, body_scan=N),
        logger="Workout built from an intake questionnaire; members record loads, repetitions and comments, with graphs, exercise videos, unit occupancy, and social groups and challenges. Recent written reviews: tracking 11% on the App Store (BR, n=200, mean 2.2: rest timer stops in background, loads lost when the instructor updates the workout) and 2% on Play (BR, n=200, mean rating of the sample 4.7).",
        pricing="Free with membership; no in-app purchases listed (BR).",
        scale="not found (investor site unreachable)",
        src=["https://apps.apple.com/br/app/id1308265270", "https://play.google.com/store/apps/details?id=com.eokoe.smartfitcoach"]),
    "703761434": dict(brand="Wellhub (Gympass)", operator="Wellhub", app_type="access_aggregator_corporate", home="BR / US (global)",
        f=dict(checkin_access=Y, class_booking=Y, on_demand_content=Y, workout_plans=N, workout_logging=N, exercise_library=N,
               equipment_integration=N, wearables_health_sync=N, crowd_meter=N, perks_discounts=Y, referral_guest=Y,
               pt_booking_upsell=Y, social_challenges=Y, nutrition=Y, ai_features=N, membership_mgmt=Y, body_scan=N),
        logger="No logger: employer-paid access to gyms, studios, virtual trainers (Trainiac) and partner apps. Named apps on the US page: Apple Fitness, Headspace, Strava, Lifesum, Sleep Cycle, Nutrium; German catalogue (3 Nov 2026) names Barry's X, Asana Rebel, Strava, Komoot, Motosumo, MyFitnessPal and others. No gym workout tracker is named on the pages read.",
        pricing="Employer pays annually by team size; employee picks one of 11 plans from Digital $0.00/month (10 apps) to Diamond $344.99/month (US).",
        scale="120,000+ partners, 90+ apps, 3,800 virtual trainers (US home page); 20M+ employees with access and 60,000+ client companies (partner page); all company-stated, 11 Dec 2026",
        src=["https://wellhub.com/en-us/", "https://wellhub.com/en-us/partners/", "https://wellhub.com/de-de/blog/product-releases/wellbeing-app-katalog/"]),
    "912947244": dict(brand="ClassPass", operator="ClassPass (Playlist)", app_type="booking_marketplace_credits", home="US (global)",
        f=dict(checkin_access=N, class_booking=Y, on_demand_content=N, workout_plans=N, workout_logging=N, exercise_library=N,
               equipment_integration=N, wearables_health_sync=N, crowd_meter=N, perks_discounts=N, referral_guest=Y,
               pt_booking_upsell=N, social_challenges=Y, nutrition=N, ai_features=N, membership_mgmt=Y, body_scan=N),
        logger="No logger: credit-based booking of classes, gym visits, salons and spas; friends and badges.",
        pricing="Consumer credit plans (prices shown after sign-up); no in-app purchases listed (US).",
        scale="'2,500+ locations' in 30 countries (store listing wording)",
        src=["https://apps.apple.com/us/app/id912947244"]),
    "689501356": dict(brand="Mindbody", operator="Mindbody (Playlist)", app_type="booking_marketplace", home="US (global)",
        f=dict(checkin_access=N, class_booking=Y, on_demand_content=N, workout_plans=N, workout_logging=N, exercise_library=N,
               equipment_integration=N, wearables_health_sync=N, crowd_meter=N, perks_discounts=Y, referral_guest=N,
               pt_booking_upsell=N, social_challenges=N, nutrition=N, ai_features=N, membership_mgmt=N, body_scan=N),
        logger="No logger: booking marketplace for studios, salons and spas with intro offers and last-minute deals.",
        pricing="Free; consumer pays the studio; no in-app purchases listed (US).",
        scale="'40k+ studios' (store listing); '3M+ active users' of the Mindbody app (company page)",
        src=["https://apps.apple.com/us/app/id689501356", "https://www.mindbodyonline.com/business/branded-app"]),
    "1322364290": dict(brand="EGYM Fitness", operator="EGYM", app_type="equipment_platform_member_app", home="DE / US",
        f=dict(checkin_access=N, class_booking=Y, on_demand_content=N, workout_plans=Y, workout_logging=Y, exercise_library=N,
               equipment_integration=Y, wearables_health_sync=Y, crowd_meter=N, perks_discounts=N, referral_guest=N,
               pt_booking_upsell=N, social_challenges=Y, nutrition=N, ai_features=Y, membership_mgmt=N, body_scan=Y),
        logger="'Seamlessly capture all your workout data from gym equipment or manually enter it'; plans from the facility or trainer; activity levels and challenges. Machines log in by RFID wristband or card (MIFARE) or by phone NFC pass from the branded member app (Apple Wallet VAS, Google Smart Tap). Recent written reviews: tracking 17% (App Store US, n=41, mean 2.1) and 8% (Play US, n=200, mean 2.9); e.g. 'the machines are tracking every rep ... but we can't see that'.",
        pricing="Free to members of EGYM-equipped gyms; no in-app purchases listed (US).",
        scale="7.5M monthly active exercisers, 200+ partner brands (egym.com, 11 Dec 2026)",
        src=["https://apps.apple.com/us/app/id1322364290", "https://egym.com/int", "https://knowledge.egym.com/en/manuals-and-compliance-documentation/facility-preparation-guide/login-method"]),
    "1421025002": dict(brand="EGYM Wellpass", operator="EGYM Wellpass GmbH", app_type="access_aggregator_corporate", home="DE (US, AT, FR, NL, BE)",
        f=dict(checkin_access=Y, class_booking=N, on_demand_content=Y, workout_plans=N, workout_logging=N, exercise_library=N,
               equipment_integration=N, wearables_health_sync=Y, crowd_meter=N, perks_discounts=N, referral_guest=N,
               pt_booking_upsell=N, social_challenges=Y, nutrition=Y, ai_features=N, membership_mgmt=N, body_scan=N),
        logger="No logger: employer-only access to partner studios with Smart Check-in, online courses, challenges; connects Apple Health, Fitbit, Garmin, MapMyFitness and Strava.",
        pricing="Employer benefit; employee fee not shown.",
        scale="'more than 16,000' partners and 'More than 26,500 companies' (store listing); US site: 3,800 partner locations, 14,000 companies, 3M employees (company-stated)",
        src=["https://apps.apple.com/de/app/id1421025002", "https://egym-wellpass.com/"]),
    "976506047": dict(brand="Technogym", operator="Technogym S.p.A.", app_type="equipment_platform_member_app", home="IT (global)",
        f=dict(checkin_access=N, class_booking=N, on_demand_content=Y, workout_plans=Y, workout_logging=Y, exercise_library=Y,
               equipment_integration=Y, wearables_health_sync=Y, crowd_meter=N, perks_discounts=N, referral_guest=N,
               pt_booking_upsell=N, social_challenges=Y, nutrition=N, ai_features=Y, membership_mgmt=N, body_scan=N),
        logger="AI Technogym Coach builds a programme; workout builder; 1,000+ on-demand workouts; challenges. Club apps built on Mywellness 'connect to and automatically set up gym equipment ... via either Bluetooth or QR Code' (Village Gym listing). Recent written reviews: tracking 13% (App Store US, n=100, mean 3.1), 9% (GB, mean 2.6), 6% (Play GB, n=200, mean 3.6).",
        pricing="Free; Technogym Plus in-app purchases $8.99 monthly, $89.99 annual, 'Monthly Partnership' $5.99 (US).",
        scale="not found",
        src=["https://apps.apple.com/us/app/id976506047", "https://www.technogym.com/en-INT/technogym-app/", "https://apps.apple.com/gb/app/id1490428576"]),
    "1506830649": dict(brand="TotalPass", operator="TotalPass (Smart Fit group)", app_type="access_aggregator_corporate", home="BR",
        f={}, logger="No logger: employer-paid access to gyms and studios ('over 250 activities').", pricing="Employer benefit with employee plans.", scale="not found",
        src=["https://apps.apple.com/br/app/id1506830649", "https://play.google.com/store/apps/details?id=com.totalpassmobile"]),
}

AGGREGATOR_TYPES = {
    "1606897234": "consumer_training_app (filed under gym_chain_member by the harvest classifier)",
    "998362348": "access_aggregator_consumer_and_corporate", "1501827013": "access_aggregator_corporate", "6800712796": "access_aggregator_corporate",
    "1664126803": "access_aggregator_corporate", "953242760": "access_aggregator_consumer_passes", "946460861": "booking_marketplace",
    "com.india.fitpass": "access_aggregator_consumer_and_corporate", "com.totalpassmobile": "access_aggregator_corporate",
}


REVIEWS = {}
_rp = os.path.join(OUT, "gym_app_review_sample.csv")
if os.path.exists(_rp):
    for r in csv.DictReader(open(_rp, newline="", encoding="utf-8")):
        REVIEWS.setdefault(r["app_id"], []).append(
            "%s %s n=%s (%s to %s): mean %s stars, tracking %d%%, access %d%%, booking %d%%, bugs %d%%, login %d%%" % (
                "App Store" if r["store"] == "ios" else "Play", r["storefront"], r["n_reviews"], r["first_date"], r["last_date"],
                r["mean_rating"], round(100 * float(r["x_workout_tracking"])), round(100 * float(r["x_access_checkin"])),
                round(100 * float(r["x_class_booking"])), round(100 * float(r["bugs_crashes"])), round(100 * float(r["account_login"]))))


def review_text(ios_id, gp_id):
    out = []
    for i in (ios_id, gp_id):
        if i and i in REVIEWS:
            out += REVIEWS[i]
    return " | ".join(out)


def home_market(ios_id, gp_id):
    if gp_id and (GP_U.get(gp_id) or GP_J.get(gp_id)):
        c = (GP_U.get(gp_id) or GP_J.get(gp_id)).get("developer_country", "")
        if c:
            return c + " (developer country on Play)"
    if ios_id and ios_id in IOS_U:
        u = IOS_U[ios_id]
        counts = {"US": num(u.get("us_rating_count")) or 0, "GB": num(u.get("rating_count_gb")) or 0, "AU": num(u.get("rating_count_au")) or 0,
                  "CA": num(u.get("rating_count_ca")) or 0, "DE": num(u.get("rating_count_de")) or 0}
        ch = sorted(IOS_CH.get(ios_id, []), key=lambda t: t[2])
        if ch:
            return ch[0][0].upper() + " (best chart storefront)"
        best = max(counts, key=counts.get)
        if counts[best]:
            return best + " (most ratings among US/GB/AU/CA/DE)"
    return ""


def build_chain():
    ios_ids = [a for a, r in IOS_U.items() if r["segment"] == "gym_chain_member" and r["tier"] in ("1", "2")] + EXTRA_IOS_CHAIN
    gp_ids = [a for a, r in GP_U.items() if r["segment"] == "gym_chain_member" and r["tier"] in ("1", "2")] + EXTRA_GP_CHAIN
    pairs, seen_gp = [], set()
    for i in ios_ids:
        g = IOS_TO_GP.get(i)
        if g and (g in gp_ids or g in GP_X or g in GP_J):
            seen_gp.add(g)
        else:
            g = None
        pairs.append((i, g))
    for g in gp_ids:
        if g not in seen_gp:
            i = GP_TO_IOS.get(g)
            if i and any(p[0] == i for p in pairs):
                continue
            pairs.append((i if i and (i in IOS_U or any(k[0] == i for k in IOS_X)) else None, g))
            seen_gp.add(g)
    rows = []
    for ios_id, gp_id in pairs:
        key = ios_id or gp_id
        note = CHAIN_NOTES.get(key, {})
        im = ios_metrics(ios_id) if ios_id else {}
        gm = gp_metrics(gp_id) if gp_id else {}
        text = listing_text(ios_id, gp_id)
        tags = auto_tags(text)
        basis = "listing_keywords"
        if note.get("f"):
            tags = {k: note["f"].get(k, tags.get(k, "")) for k in FEAT_COLS}
            basis = "reviewed"
        elif not text.strip():
            basis = "no listing text on disk"
        plat, plat_ev = platform_of([im.get("ios_bundle_id"), gp_id])
        sub_i = (IOS_U.get(ios_id) or {}).get("subsegment", "") if ios_id else ""
        sub_g = (GP_U.get(gp_id) or {}).get("subsegment", "") if gp_id else ""
        app_type = note.get("app_type") or AGGREGATOR_TYPES.get(key) or AGGREGATOR_TYPES.get(gp_id or "") or \
            ("access_aggregator" if "aggregator" in sub_g or "access_network" in sub_i else "chain_or_club")
        row = {
            "brand": note.get("brand") or im.get("ios_name") or gm.get("gp_title"),
            "operator": note.get("operator") or im.get("ios_developer") or gm.get("gp_developer"),
            "app_type": app_type, "home_market": note.get("home") or home_market(ios_id, gp_id),
            "closer_look": "yes" if note else "",
            "platform_vendor": plat or "in-house or not identified", "platform_evidence": plat_ev,
        }
        row.update(im)
        row.update(gm)
        for k in FEAT_COLS:
            row[k] = tags.get(k, "")
        row["feature_basis"] = basis
        row["workout_logger_and_reception"] = note.get("logger", "")
        row["recent_review_sample"] = review_text(ios_id, gp_id)
        row["pricing_model"] = note.get("pricing", "")
        row["ios_in_app_purchases"] = iap_text(ios_id) if ios_id else ""
        if not gp_id:
            row["gp_data_source"] = "not in gp_universe.csv tiers 1-2; Play listing not fetched"
        if not ios_id:
            row["ios_segment_tier"] = "not in ios_universe.csv tiers 1-2; App Store listing not looked up"
        row["company_stated_scale"] = note.get("scale", "")
        row["sources"] = " ; ".join((note.get("src") or store_urls(ios_id, gp_id)) + ["DATA/ios/ios_universe.csv", "DATA/android/gp_universe.csv"])
        row["as_of"] = AS_OF
        rows.append(row)

    def sort_key(r):
        return (0 if r["closer_look"] else 1, -(num(r.get("gp_max_installs")) or 0) - 20 * (num(r.get("ios_us_ratings")) or 0))
    rows.sort(key=sort_key)
    cols = ["brand", "operator", "app_type", "home_market", "closer_look", "platform_vendor", "platform_evidence",
            "ios_app_id", "ios_name", "ios_developer", "ios_segment_tier", "ios_us_ratings", "ios_us_rating", "ios_ratings_gb",
            "ios_ratings_au", "ios_ratings_ca", "ios_ratings_de", "ios_ratings_other_storefronts", "ios_hf_chart_ranks",
            "ios_release_date", "ios_last_update", "ios_bundle_id",
            "gp_app_id", "gp_title", "gp_developer", "gp_developer_country", "gp_segment_tier", "gp_installs_bucket", "gp_max_installs",
            "gp_ratings", "gp_score", "gp_share_1_star", "gp_hf_chart_ranks", "gp_released", "gp_updated", "gp_offers_iap", "gp_data_source"] + \
        FEAT_COLS + ["feature_basis", "workout_logger_and_reception", "recent_review_sample", "pricing_model", "ios_in_app_purchases",
                     "company_stated_scale", "sources", "as_of"]
    write(os.path.join(OUT, "gym_chain_apps.csv"), cols, rows)
    return rows


# ----------------------------------------------------------------------------------------------------------
# Coaching and gym-management platforms: hand-made commercial data (all company-stated, read 11 Dec 2026)
# ----------------------------------------------------------------------------------------------------------
COACH = {
    "516851502": dict(platform="ABC Trainerize", owner="ABC Fitness (legal entity TSR Gym Technik Ltd.)", ptype="coach_client_platform", home="CA / US",
        who_pays="coach or club", entry="Free (1 client); Grow $9/month (2 clients); Pro from $23/month (5 clients)", p50="135", p50_note="FAQ: Pro '$135/month for up to 50 clients'",
        detail="Pro tiers 5/15/30/50/75/100/200 clients; Studio Plus $248/month per location (FAQ: $275 up to 500 members). Add-ons: Advanced Nutrition $20-$45, Business $25, Video Coaching $10, Stripe payments $10, FitMetrics $149 + $0.10 per AI action. Page shows small internal inconsistencies ($9 vs $10; $23 vs $25).",
        trial="30 days", branded="$169 one-time setup on Pro", client="workouts, on-demand classes, meal plans and calorie tracking, habits, messaging, groups and challenges, progress photos and measurements",
        logging=Y, habits=Y, nutrition=Y, messaging=Y, video="video coaching add-on (calls, streaming)", wearables="Apple Health, Apple Watch, Fitbit, Garmin, Withings", payments=Y, marketplace="none found",
        ai="AI Workout Builder (from Grow); FitMetrics AI actions and MCP calls", scale="400K+ trainers and coaches, 45k+ businesses, 1.6M+ clients (home page); parent ABC Fitness: 40M members, 100+ countries, 530M workouts tracked",
        src=["https://www.trainerize.com/pricing/", "https://www.trainerize.com/", "https://www.abcfitness.com/"]),
    "1439127794": dict(platform="TrueCoach", owner="Xplor Technologies", ptype="coach_client_platform", home="US",
        who_pays="coach", entry="Starter $26.34/month (5 clients)", p50="136.99", p50_note="Pro plan, up to 50 active clients",
        detail="Starter $26.34 (5), Standard $57.99 (20), Pro $136.99 (50); above 50 on request; clients free.", trial="14 days", branded="not offered on the pricing page",
        client="scheduled workouts with demo videos, messaging with photo and video upload, metrics, nutrition log (MyFitnessPal sync)",
        logging=Y, habits=N, nutrition="via MyFitnessPal", messaging=Y, video="client form videos; 3,000+ exercise videos", wearables="trackers sync (brands not named)", payments="Stripe", marketplace="none (public coach profiles only)",
        ai="none described", scale="16K+ coaches, 250K+ clients, 50M+ workouts delivered (home page; also 'over 20,000+' trainers in a testimonial block)",
        src=["https://truecoach.co/pricing/", "https://truecoach.co/"]),
    "1438926364": dict(platform="Everfit", owner="Everfit Technologies Inc.", ptype="coach_client_platform", home="US / VN",
        who_pays="coach", entry="Starter free (5 clients); Pro $19/month (5 clients)", p50="95", p50_note="Pro, 50 clients, monthly billing ($79 annual)",
        detail="Pro $19 (5) to $290 (300); Studio $105 (50) to $430 (500); Enterprise above 500. Add-ons: Automation from $29, On-demand from $25, Payments from $9, Meal plans from $39.",
        trial="free plan", branded="custom branding on Pro and Studio; white-label app via sales", client="workouts, meal plans and recipes, habits and tasks, messaging, body metrics, progress photos, Apple Health",
        logging=Y, habits=Y, nutrition=Y, messaging=Y, video="on-demand collections", wearables="Apple Health", payments="integrated; HSA/FSA", marketplace="Marketplace for lead generation (beta) with AI matchmaking",
        ai="AI Workout Builder, Smart Response reply assistant, MacroSnap meal scanning, 'AI Suite'", scale="'Trusted by over 430,000 coaches' (home page)",
        src=["https://everfit.io/pricing", "https://everfit.io/", "https://everfit.io/marketplace"]),
    "6502961756": dict(platform="Hevy Coach", owner="Hevy Studios S.L.", ptype="coach_client_platform (consumer tracker extension)", home="ES",
        who_pays="coach", entry="$25/month (1-10 clients)", p50="90", p50_note="26-50 clients tier",
        detail="$25 (1-10), $50 (11-25), $90 (26-50), $160 (51-100), $250 (101-200), $360 (201-300), $460 (301-400), $550 (401-500), $700 (501-1,000); clients pay nothing and get Hevy Pro free; billed through Paddle.",
        trial="30 days", branded="none (clients use the Hevy app)", client="the Hevy consumer app: assigned programs, logging, progress; chat with the coach",
        logging=Y, habits=N, nutrition=N, messaging=Y, video="400+ exercise videos", wearables="via Hevy (not detailed on the page)", payments=N, marketplace="none (contact form and invite link)",
        ai="none described", scale="coaches not stated; Hevy cites 685,000+ store ratings",
        src=["https://hevycoach.com/pricing/", "https://hevycoach.com/"]),
    "955074569": dict(platform="TrainHeroic", owner="Garmin (acquired with TrainingPeaks, 22 Jul 2026)", ptype="coach_client_platform + program marketplace", home="US",
        who_pays="coach (platform) and athlete (marketplace)", entry="$9.99/month (1 athlete)", p50="74.99", p50_note="up to 50 athletes",
        detail="$9.99 (1), $17.99 (5), $34.99 (15), $44.99 (25), $59.99 (35), $74.99 (50), $99.99 (100), $159.99 (250), $199.99 (500), $299.99 (750), $399.99 (1,000); assistant coach $9.99. Athlete in-app purchases: Athlete Pro $4.99 monthly / $29.99; team subscriptions $29.99 (US). Marketplace web prices $16-$49/month, one-time program $50.",
        trial="14 days", branded="none", client="workout log and planner, demo videos, PRs and volume charts, readiness insights, leaderboards",
        logging=Y, habits=N, nutrition=N, messaging=Y, video="exercise demos", wearables="not stated on the pages read", payments="marketplace checkout", marketplace="TrainHeroic Marketplace: team subscriptions and programs sold to athletes",
        ai="none described", scale="not readable on the site", src=["https://www.trainheroic.com/pricing/", "https://marketplace.trainheroic.com/", "NOTES/05_companies_funding_ma.md"]),
    "808207399": dict(platform="Virtuagym", owner="Virtuagym B.V.", ptype="gym_management + coaching + consumer app", home="NL",
        who_pays="club or trainer; consumer PRO upgrade", entry="not shown (demo)", p50="not found", p50_note="prices not public",
        detail="Business prices not shown. Consumer in-app purchases: PRO $6.99 for 4 weeks to $49.99 a year (US).", trial="not found", branded="white-label app (price not shown)",
        client="AI Coach plans from 5,000+ 3D exercises, video workouts, progress tracker, calendar, food app",
        logging=Y, habits=N, nutrition="companion food app", messaging=Y, video="video workouts", wearables="wearables and Neo Health scales", payments=Y, marketplace="none found",
        ai="'MAX AI Coach'", scale="10,000+ fitness businesses, 50,000+ personal trainers, 35M+ consumers, 80+ countries (business site)",
        src=["https://business.virtuagym.com/", "https://apps.apple.com/us/app/id808207399"]),
    "1473947709": dict(platform="My PT Hub", owner="Fitii", ptype="coach_client_platform", home="GB / US",
        who_pays="coach", entry="Lite free (1 client); Starter $25/month (3 clients)", p50="59", p50_note="Premium, unlimited clients (list price; promotional discount shown)",
        detail="Premium $59 unlimited clients; Ultimate $215 with all add-ons; extra trainers $10 each; Check-Ins AI $12; Zapier $19.", trial="30 days", branded="custom branded app $95 one-time; own App Store listing $145/month",
        client="workouts, nutrition, progress photos, Apple HealthKit, Apple Watch", logging=Y, habits=Y, nutrition=Y, messaging=Y, video="not detailed", wearables="Apple Health, Apple Watch", payments=Y, marketplace="none found",
        ai="AI workout builder, Nutrition AI, Check-Ins AI", scale="200,000+ fitness coaches, 170+ countries, 3m+ clients onboarded (home page)",
        src=["https://www.mypthub.net/pricing", "https://www.mypthub.net/"]),
    "973466681": dict(platform="PT Distinction", owner="PT Distinction Ltd", ptype="coach_client_platform", home="GB",
        who_pays="coach", entry="Basic $19.90/month (3 clients)", p50="89.90", p50_note="Master, 50 clients",
        detail="Basic $19.90 (3; +$6.00 per extra client), Pro $59.90 (25; +$2.40), Master $89.90 (50; +$1.60); unlimited trainers.", trial="1 month", branded="custom branded apps included in Pro and Master",
        client="programs, assessments, coaching, tracking, messages, technique video upload", logging=Y, habits=Y, nutrition=Y, messaging=Y, video="technique video upload", wearables="not stated", payments=Y, marketplace="none found",
        ai="AI Program Builder, AI meal planner, AI assistant (all plans)", scale="'thousands of trainers'", src=["https://www.ptdistinction.com/pricing"]),
    "1544150077": dict(platform="CoachRx", owner="OPEX Fitness", ptype="coach_client_platform", home="US",
        who_pays="coach", entry="$29/month (1-5 clients)", p50="79", p50_note="6-50 clients",
        detail="$29 (1-5), $79 (6-50), $199 (51-150), $249 + $1.25 per active client (150+); annual billing -15%.", trial="14 days", branded="not listed",
        client="workouts, coach messaging, nutrition and behaviour log, progress", logging=Y, habits=Y, nutrition=Y, messaging=Y, video="not stated", wearables="not stated", payments="not stated", marketplace="none found",
        ai="none on the pricing page", scale="'thousands of coaches in 40+ countries'", src=["https://www.coachrx.app/pricing"]),
    "807834256": dict(platform="Trainerfu", owner="Trainerfu LLC", ptype="coach_client_platform", home="US",
        who_pays="coach (web or in-app purchase)", entry="Free (2 clients); $29/month (10 clients)", p50="99", p50_note="up to 60 clients tier",
        detail="$29 (10), $49 (20), $79 (40), $99 (60), $119 (80), $139 (100), $189 (150), $250 (250). Coach plans also sold as in-app purchases ($29.99-$189.99, US).", trial="14 days", branded="$75/month",
        client="workout plans with 1,500+ videos, progress, assessments, fitness diary, news feed", logging=Y, habits=N, nutrition="diary", messaging=Y, video="exercise videos", wearables="not stated", payments="not stated", marketplace="none found",
        ai="none described", scale="not stated (page cites 3.2K App Store ratings)", src=["https://www.trainerfu.com/pricing"]),
    "1563729830": dict(platform="Wodify", owner="Wodify Technologies", ptype="gym_management_member_app", home="US",
        who_pays="gym", entry="not shown (Essentials / Accelerate / Ultimate)", p50="n/a", p50_note="priced per gym, not per client",
        detail="Performance Tracking is included in Ultimate and an add-on elsewhere; Branded App, 24/7 access, Workout Marketplace and heart-rate tracking are add-ons on every plan.", trial="not found", branded="add-on (price not shown)",
        client="class booking, class workout, performance tracking, attendance, leaderboard and social, appointments", logging=Y, habits=N, nutrition=N, messaging=Y, video="on-demand media library", wearables="heart-rate add-on", payments=Y,
        marketplace="Workout Marketplace (programming for gyms)", ai="Ask Wodify AI; MCP access", scale="5,000+ gyms and wellness businesses (home page)",
        src=["https://www.wodify.com/pricing", "https://www.wodify.com/"]),
    "1309909578": dict(platform="PushPress", owner="PushPress, Inc.", ptype="gym_management_member_app", home="US",
        who_pays="gym", entry="Free ($0, higher card fees); Pro $159/month; Max $229/month", p50="n/a", p50_note="priced per gym, unlimited members",
        detail="Train (workout tracking) $79/month; Grow $329/month; Branded App $97/month; card fees 2.75%-4.99% + $0.30.", trial="free plan", branded="$97/month",
        client="class reservation, purchases, account; Train adds workout logging, benchmarks, social feed and partner programming", logging="with Train", habits="with Train Pro", nutrition=N, messaging=Y, video="coach videos", wearables="not stated", payments=Y,
        marketplace="partner programming (NCFIT, PRVN, Mayhem)", ai="AI Assistant", scale="'over 5,000 fitness businesses'; 'Over 1M people have checked in' (home page)",
        src=["https://www.pushpress.com/pricing", "https://www.pushpress.com/"]),
    "665516348": dict(platform="SugarWOD", owner="Daxko", ptype="gym_workout_tracking_app", home="US",
        who_pays="gym (per registered athlete tier); athletes free", entry="price table is an image (not readable)", p50="not found", p50_note="",
        detail="'Pay only for your registered athletes'; base tier 250 athletes, then 100-athlete steps; 2-week trial.", trial="2 weeks", branded="none",
        client="WOD logging, PRs, leaderboards, comments, fist bumps, movement prep videos", logging=Y, habits=N, nutrition=N, messaging="comments", video="movement prep videos", wearables="not stated", payments=N,
        marketplace="programming marketplace (CompTrain, Mayhem, Invictus, PRVN, HWPO)", ai="none described", scale="'Over 500,000 affiliate athletes', '2900+ boxes' (store listing)",
        src=["https://www.sugarwod.com/pricing/", "https://apps.apple.com/us/app/id665516348"]),
    "1577856009": dict(platform="Momence", owner="Momence, Inc.", ptype="studio_management_member_app", home="US",
        who_pays="studio", entry="not found (pricing page not readable)", p50="n/a", p50_note="", detail="not found", trial="not found", branded="branded apps published under Momence, Inc. (price not found)",
        client="class and event booking, on-demand video, host messaging and feed", logging=N, habits=N, nutrition=N, messaging=Y, video="on-demand", wearables=N, payments=Y, marketplace="none found",
        ai="AI Inbox", scale="not found", src=["https://momence.com/", "https://apps.apple.com/us/app/id1577856009"]),
    "916224471": dict(platform="ABC Glofox", owner="ABC Fitness", ptype="studio_management_member_app", home="IE / US",
        who_pays="studio", entry="quote only", p50="n/a", p50_note="", detail="'Get a price quote'", trial="not found", branded="branded member app is the core product (price by quote)",
        client="schedule, booking, payments for memberships and products", logging=N, habits=N, nutrition=N, messaging=N, video="not stated", wearables=N, payments=Y, marketplace="none found",
        ai="not found", scale="not found for Glofox; ABC Fitness: 40M members, 100+ countries", src=["https://www.glofox.com/pricing/", "https://www.abcfitness.com/"]),
    "1206433997": dict(platform="MySports (Magicline)", owner="Sport Alliance GmbH (also owns PerfectGym)", ptype="gym_management_member_app", home="DE",
        who_pays="studio", entry="not shown", p50="n/a", p50_note="", detail="Basic and Branded member-platform packages; prices on a separate page not read.", trial="not found", branded="Branded package: app published under the studio's name",
        client="course and appointment booking, individual training plan and activity log, contract self-service, vouchers and referrals, studio messages", logging=Y, habits=N, nutrition=N, messaging=Y, video="not stated", wearables="not stated (reviews ask for Apple Health and Garmin)", payments=Y,
        marketplace="Magicline Open Marketplace for integrations (not consumer-facing)", ai="MagicAI (Engage, Chat)", scale="'more than 8,000 customers worldwide' (Magicline)",
        src=["https://www.magicline.com/en/", "https://www.mysports.com/business/de/branded", "https://apps.apple.com/de/app/id1206433997"]),
    "1297093746": dict(platform="GymMaster", owner="Treshna Enterprises", ptype="gym_management_member_app", home="NZ",
        who_pays="gym", entry="USD $89/month (up to 100 members)", p50="n/a", p50_note="priced by member band",
        detail="$89 (100 members), $129 (400), $209 (1,300); with 24/7 door access $129 / $169 / $249; yearly -10%.", trial="60-day money-back", branded="$150/month + $450 setup",
        client="class and PT booking, check-in, profile, memberships, notifications; phone or Bluetooth door access", logging=N, habits=N, nutrition=N, messaging="push", video=N, wearables=N, payments=Y, marketplace="none",
        ai="not found", scale="90+ countries, 180k+ weekly active users, 3m+ memberships managed (home page)", src=["https://www.gymmaster.com/pricing/", "https://www.gymmaster.com/"]),
    "1065000091": dict(platform="Zen Planner", owner="Daxko", ptype="gym_management_member_app", home="US",
        who_pays="gym", entry="Studio from $99/month", p50="n/a", p50_note="priced by active-member tier",
        detail="Studio from $99, Essentials from $198, Ultimate from $348; Engage from $249; website from $99.", trial="not found", branded="$99/month",
        client="calendar, reservations and waitlist, payments, workout tracking with leaderboard and comments", logging=Y, habits=N, nutrition=N, messaging="comments", video=N, wearables=N, payments=Y, marketplace="SugarWOD integration",
        ai="not found", scale="5,000+ fitness businesses", src=["https://zenplanner.com/pricing/"]),
    "1638377758": dict(platform="Kahunas", owner="Kahunas (UK)", ptype="coach_client_platform (white-label heavy)", home="GB",
        who_pays="coach", entry="$5 per seat/month (3-24 seats)", p50="100", p50_note="50-99 seats at $2.00 per seat",
        detail="$5.00 (3-24 seats), $2.50 (25-49), $2.00 (50-99), $1.50 (100-199), $1.00 (200-999), $0.50 (1,000+); yearly -20%; AI credit packs $10-$70.", trial="not found", branded="white label included from 200 seats",
        client="not reviewed", logging=Y, habits=Y, nutrition=Y, messaging=Y, video="not reviewed", wearables="not reviewed", payments="not reviewed", marketplace="none found",
        ai="AI insights and lab analysis on credits", scale="15,000+ coaches, 1,000,000+ users (pricing page)", src=["https://kahunas.io/pricing"]),
}
COACH_LIGHT = {  # tier 1-2 apps without a commercial deep-dive: type and owner only
    "1283273690": ("MFIT Personal", "MFIT Personal App Ltda", "coach_client_platform", "BR"),
    "1024299963": ("BridgeAthletic", "BridgeAthletic, Inc.", "team_training_platform", "US"),
    "1446699736": ("Active World", "Zappasoft Pty Ltd", "leisure_centre_member_app", "AU"),
    "6789417528": ("Coach Vault", "Coach Vault Pty Ltd", "coach_client_platform", "AU"),
    "6838277833": ("Rack and Stack", "Maxwell Fleming", "independent_gym_member_app (paid download $5.99)", "AU"),
    "1360859531": ("Next Fit", "DLG Tecnologia Ltda", "gym_management_member_app", "BR"),
    "br.com.w12.evobeta": ("Fiti (W12 EVO)", "W12", "gym_management_member_app", "BR"),
    "com.pacto": ("Treino (Pacto)", "Pacto Solucoes Tecnologicas", "gym_management_member_app", "BR"),
    "com.sistemasca.scaaluno": ("SCA Aluno", "ProSistemas", "gym_management_member_app", "BR"),
    "com.sistemasca.scafit": ("SCA Fit", "ProSistemas", "gym_management_member_app", "BR"),
    "br.com.tecnofit.mobileapp": ("Tecnofit", "Tecnofit", "gym_management_member_app", "BR"),
    "br.com.tecnofit.AppPersonal": ("Tecnofit para Personal Trainer", "Tecnofit", "coach_client_platform", "BR"),
    "com.codeapp.avaliacaofisica": ("Avaliacao Fisica PRO", "Code App Tecnologia", "coach_tool (assessments and workouts)", "BR"),
    "com.trei.no": ("Trei.no", "Actuar.group", "gym_management_member_app", "BR"),
    "com.personalgo.rnapp": ("PersonalGO", "PersonalGO", "coach_client_platform + trainer discovery", "BR"),
    "com.myhexfit.app": ("Hexfit Go", "Hexfit Solutions Inc.", "coach_client_platform", "CA"),
    "com.fliipmobileapp": ("FLiiP", "FLiiP Inc.", "gym_management_member_app", "CA"),
}
COACH_FEATS = {
    "client_workout_logging": r"log (your |their |an |a |each )?(workout|exercise|set|result|activit)|track (your |their |every |everything|all )?(workout|set|rep|weight|lift|progress|training)|workout (log|tracker|tracking)|performance tracking|each set is recorded|load (evolution|history)|track load|log results|record (your |their )?(workout|result)|registr",
    "client_habits": r"habit|check-?ins?\b|daily score|task",
    "client_nutrition": r"nutrition|meal|calorie|macro|recipe|food|diet",
    "client_messaging": r"messag|chat|comment",
    "client_video": r"video",
    "client_wearables": r"apple (health|watch)|health ?connect|healthkit|fitbit|garmin|withings|wearable",
    "booking_or_checkin": r"book (a |your |into |in to |into your hosts' )?(class|session|appointment|private)|class (schedul|booking|reserv)|reserve (your|their) (place|spot)|timetable|book classes|register for classes|sign into upcoming classes|schedule, cancel|check-?in to (the |your )?(gym|club|class)|performing check-in|check-in classes|agendar",
}
CRX = {k: re.compile(v, re.I) for k, v in COACH_FEATS.items()}


def dev_counts():
    """Counts of apps on store developer pages (App Store lookup cap 200, Play developer page cap about 100)."""
    ios, gp = {}, {}
    for f in glob.glob(os.path.join(RAW, "ios_dev", "dev_*.json")):
        try:
            res = json.load(open(f, encoding="utf-8")).get("results", [])
        except Exception:
            continue
        name = next((r.get("artistName") for r in res if r.get("wrapperType") == "artist"), None)
        apps = [r for r in res if r.get("wrapperType") == "software"]
        if name:
            ios[name] = (len(apps), sum(1 for a in apps if a.get("primaryGenreName") == "Health & Fitness"),
                         sum(a.get("userRatingCount") or 0 for a in apps), re.search(r"dev_(\d+)_", f).group(1))
    for f in glob.glob(os.path.join(RAW, "gp_dev", "*.json")):
        d = json.load(open(f, encoding="utf-8"))
        if d.get("n") is not None:
            gp[d["devId"]] = d["n"]
    return ios, gp


def build_coach():
    ios_ids = [a for a, r in IOS_U.items() if r["segment"] == "coaching_platform_b2b" and r["tier"] in ("1", "2")] + EXTRA_IOS_COACH
    gp_ids = [a for a, r in GP_U.items() if r["segment"] == "coaching_platform_b2b" and r["tier"] in ("1", "2")] + EXTRA_GP_COACH
    pairs, seen = [], set()
    for i in ios_ids:
        g = IOS_TO_GP.get(i)
        if g:
            seen.add(g)
        pairs.append((i, g))
    for g in gp_ids:
        if g in seen:
            continue
        i = GP_TO_IOS.get(g)
        if i and any(p[0] == i for p in pairs):
            continue
        pairs.append((i, g))
        seen.add(g)
    rows = []
    for ios_id, gp_id in pairs:
        key = ios_id if (ios_id in COACH or ios_id in COACH_LIGHT) else (gp_id if gp_id in COACH_LIGHT else ios_id or gp_id)
        c = COACH.get(key, {})
        light = COACH_LIGHT.get(key)
        im = ios_metrics(ios_id) if ios_id else {}
        gm = gp_metrics(gp_id) if gp_id else {}
        text = listing_text(ios_id, gp_id)
        auto = {k: ("y" if rx.search(text) else "") for k, rx in CRX.items()}
        m = IOS_M.get(ios_id or "", {})
        row = {
            "platform": c.get("platform") or (light[0] if light else (im.get("ios_name") or gm.get("gp_title"))),
            "owner": c.get("owner") or (light[1] if light else (im.get("ios_developer") or gm.get("gp_developer"))),
            "platform_type": c.get("ptype") or (light[2] if light else ""),
            "home_market": c.get("home") or (light[3] if light else home_market(ios_id, gp_id)),
            "closer_look": "yes" if c else "",
        }
        row.update(im)
        row.update(gm)
        row["ios_us_keywords_top10"] = m.get("kw_top10_us", "")
        row["ios_us_keywords_top50"] = m.get("kw_top50_us", "")
        row["ios_best_us_keyword"] = ("%s #%s" % (m.get("best_keyword_us"), m.get("best_kw_rank_us"))) if m.get("best_keyword_us") else ""
        row.update({
            "who_pays": c.get("who_pays", ""), "entry_price": c.get("entry", ""),
            "price_usd_month_at_50_clients": c.get("p50", ""), "price_at_50_basis": c.get("p50_note", ""),
            "price_per_client_month_at_50": ("%.2f" % (float(c["p50"]) / 50)) if c.get("p50", "").replace(".", "").isdigit() else "",
            "pricing_detail": c.get("detail", ""), "free_trial": c.get("trial", ""), "custom_branded_app_price": c.get("branded", ""),
            "client_app_features": c.get("client", ""),
            "client_workout_logging": c.get("logging", auto["client_workout_logging"]),
            "client_habits": c.get("habits", auto["client_habits"]),
            "client_nutrition": c.get("nutrition", auto["client_nutrition"]),
            "client_messaging": c.get("messaging", auto["client_messaging"]),
            "client_video": c.get("video", auto["client_video"]),
            "client_wearables": c.get("wearables", auto["client_wearables"]),
            "payments": c.get("payments", ""),
            "class_booking_or_gym_checkin": auto["booking_or_checkin"],
            "feature_basis": "reviewed (listing + official pages)" if c else "listing_keywords",
            "marketplace": c.get("marketplace", ""), "ai_features": c.get("ai", ""),
            "company_stated_scale": c.get("scale", ""),
            "ios_in_app_purchases": iap_text(ios_id) if ios_id else "",
            "recent_review_sample": review_text(ios_id, gp_id),
            "sources": " ; ".join((c.get("src") or []) + store_urls(ios_id, gp_id) + ["DATA/ios/ios_universe.csv", "DATA/android/gp_universe.csv"]),
            "as_of": AS_OF,
        })
        if not gp_id:
            row["gp_data_source"] = "not in gp_universe.csv tiers 1-2; Play listing not found or not fetched"
        if not ios_id:
            row["ios_segment_tier"] = "not in ios_universe.csv tiers 1-2; App Store listing not looked up"
        rows.append(row)
    rows.sort(key=lambda r: (0 if r["closer_look"] else 1, -(num(r.get("gp_max_installs")) or 0) - 20 * (num(r.get("ios_us_ratings")) or 0)))
    cols = ["platform", "owner", "platform_type", "home_market", "closer_look",
            "ios_app_id", "ios_name", "ios_developer", "ios_segment_tier", "ios_us_ratings", "ios_us_rating", "ios_ratings_gb", "ios_ratings_au",
            "ios_ratings_ca", "ios_ratings_de", "ios_ratings_other_storefronts", "ios_hf_chart_ranks", "ios_us_keywords_top10",
            "ios_us_keywords_top50", "ios_best_us_keyword", "ios_release_date", "ios_last_update", "ios_bundle_id",
            "gp_app_id", "gp_title", "gp_developer", "gp_developer_country", "gp_segment_tier", "gp_installs_bucket", "gp_max_installs", "gp_ratings",
            "gp_score", "gp_share_1_star", "gp_hf_chart_ranks", "gp_released", "gp_updated", "gp_offers_iap", "gp_data_source",
            "who_pays", "entry_price", "price_usd_month_at_50_clients", "price_at_50_basis", "price_per_client_month_at_50", "pricing_detail",
            "free_trial", "custom_branded_app_price", "client_app_features", "client_workout_logging", "client_habits", "client_nutrition",
            "client_messaging", "client_video", "client_wearables", "payments", "class_booking_or_gym_checkin", "feature_basis", "marketplace",
            "ai_features", "company_stated_scale", "ios_in_app_purchases", "recent_review_sample", "sources", "as_of"]
    write(os.path.join(OUT, "coaching_platforms.csv"), cols, rows)
    return rows


# ----------------------------------------------------------------------------------------------------------
# White-label vendors
# ----------------------------------------------------------------------------------------------------------
WL = [
    # vendor, owner, iOS developer name(s), Play developer id(s), iOS bundle prefix, Play package prefix, branded-app price, examples, source
    ("PushPress", "PushPress, Inc.", ["PushPress, Inc."], ["PushPress, Inc."], "com.pushpress.", "com.pushpress.", "$97/month", "CrossFit boxes and independent gyms", "https://www.pushpress.com/pricing"),
    ("Momence", "Momence, Inc.", ["Momence, Inc."], ["Momence"], "com.ribbon.", "", "not found", "boutique studios", "https://momence.com/"),
    ("GymMaster", "Treshna Enterprises (NZ)", ["Treshna Enterprises"], ["GymMaster"], "com.treshna.", "com.treshna.", "$150/month + $450 setup", "independent 24/7 gyms", "https://www.gymmaster.com/pricing/"),
    ("TeamUp", "TeamUp Sports", ["TeamUp Sports"], [], "com.goteamup.", "", "not researched", "studios and boxes", ""),
    ("LegitFit", "Legitfit Limited (ownership not verified)", ["Legitfit Limited"], [], "com.legitfit.", "", "not researched", "studios", ""),
    ("PerfectGym", "Sport Alliance GmbH", ["Perfect Gym Solutions Sp. z o.o."], ["PERFECT GYM SOLUTIONS SP. Z O. O."], "com.perfectgymsa.", "com.perfectgym.", "not found", "Lemon Gym (LT, LV); earlier Planet Fitness Australia app on Play", "https://www.mysports.com/"),
    ("Magicline / MySports", "Sport Alliance GmbH", ["MySports GmbH"], ["MySports GmbH"], "com.mysports.", "com.mysports.branded.", "Branded package (price not read)", "Planet Fitness Australia (2026 app), FITOMAT, clever fit 'cf', FITSEVENELEVEN", "https://www.mysports.com/business/de/branded"),
    ("EGYM branded member app (Netpulse)", "EGYM (merged with Playlist, 31 Mar 2026)", ["EGYM INC"], ["EGYM", "5753908859118848912"], "com.netpulse.", "com.netpulse.mobile.", "not found", "The Gym Group (Play), Fitness First Germany, EoS Fitness, Revo Fitness, Retro Fitness, clever fit", "https://egym.com/int"),
    ("Innovatise (myFitApp)", "Innovatise GmbH", [], ["Innovatise GmbH"], "com.innovatise.", "com.innovatise.", "not researched", "Everyone Active, Better, Places Leisure, Freedom Leisure, Derrimut, PureGym US", ""),
    ("Virtuagym", "Virtuagym B.V.", ["Virtuagym B.V."], ["Virtuagym Professional"], "eu.virtuagym.", "digifit.android.virtuagym.pro.", "white-label app (price not shown)", "Everlast Gyms, Buzz Gym, Jetts UK, several YMCAs", "https://business.virtuagym.com/"),
    ("Technogym Mywellness", "Technogym S.p.A.", ["Technogym"], ["Technogym SpA"], "com.technogym.mywellness.", "com.technogym.mywellness.", "not found", "Fernwood Fitness, Village Gym", "https://www.technogym.com/en-INT/technogym-app/"),
    ("ABC Trainerize custom branded app", "ABC Fitness", ["Trainerize.com"], ["Trainerize CBA-STUDIO 1", "Trainerize CBA-STUDIO 2", "Ignite Engagement"], "com.trainerize.", "com.trainerize.", "$169 one-time setup (Pro)", "CLUB4, The Edge Fitness, coaches' own apps", "https://www.trainerize.com/pricing/"),
    ("ABC Glofox", "ABC Fitness", ["Glofox"], ["Glofox Developers", "Glofox"], "ie.zappy.", "ie.zappy.fennec.", "quote", "F45 Training, STRONG Pilates", "https://www.glofox.com/pricing/"),
    ("Mindbody branded app", "Mindbody (Playlist)", ["MINDBODY Inc."], ["Branded Apps by MINDBODY", "MINDBODY Inc"], "com.fitnessmobileapps.", "", "by demo (price not shown)", "Burn Boot Camp", "https://www.mindbodyonline.com/business/branded-app"),
    ("Xplor Mariana Tek", "Xplor Technologies", [], [], "com.marianatek.", "", "not researched", "Barry's", ""),
    ("Xplor Membr / Xplor Gym", "Xplor Technologies (developer of record Fit Cloud Technology Limited)", ["Fit Cloud Technology Limited"], [], "com.membr.", "", "not researched", "JD Gyms (old app)", ""),
    ("Smart Health Clubs", "Smart Health Clubs", ["Smart Health Clubs"], ["Smart Health Clubs"], "com.shc.", "", "not researched", "FITT Lab Powered by Ochsner", ""),
    ("Daxko (Zen Planner, Club Automation)", "Daxko", ["Daxko LLC"], ["Zen Planner, LLC", "Daxko LLC"], "com.daxko.", "com.daxko.", "Zen Planner branded app $99/month", "YMCAs, Healthtrax", "https://zenplanner.com/pricing/"),
    ("Wodify", "Wodify Technologies", ["Wodify"], ["Wodify Technologies"], "wod.", "", "add-on (price not shown)", "CrossFit and martial-arts gyms", "https://www.wodify.com/pricing"),
    ("W12 (EVO)", "W12", [], ["W12 EVO"], "br.com.w12.", "br.com.w12.", "not researched", "Panobianco, Selfit, Skyfit, Bluefit, Academia Gavioes", ""),
    ("Kahunas", "Kahunas", [], [], "com.kahunas.", "", "white label from 200 seats ($1.00 per seat)", "individual online coaches", "https://kahunas.io/pricing"),
    ("Everfit white label", "Everfit Technologies Inc.", ["Everfit Technologies Inc."], [], "io.everfit.", "io.everfit.wl", "via sales", "individual coaches", "https://everfit.io/"),
    ("Harbiz", "Dudy Solutions S.L.", ["DUDY SOLUTIONS S.L."], [], "", "", "not researched", "trainers (ES)", ""),
    ("Gym Flow", "Gym Flow Limited", ["Gym Flow Limited"], [], "com.gymflow.", "", "not researched", "independent gyms (UK)", ""),
    ("Fisikal", "Fisikal Ltd", [], ["Fisikal Ltd"], "", "com.fisikal.", "not researched", "Fitness First UK studio app", ""),
]


def build_wl():
    ios_dev, gp_dev = dev_counts()
    # bundle prefix counts in the project's iOS master (apps found on charts or in 67 keyword searches)
    rows = []
    for vendor, owner, ios_names, gp_ids, ipre, gpre, price, examples, src in WL:
        n_ios = [ios_dev[n] for n in ios_names if n in ios_dev]
        n_gp = [(g, gp_dev[g]) for g in gp_ids if g in gp_dev]
        pre_apps = [r for r in IOS_M.values() if ipre and r["bundle_id"].lower().startswith(ipre)]
        pre_devs = {r["developer"] for r in pre_apps}
        gp_pre = [a for a in GP_J if gpre and a.lower().startswith(gpre.lower())]
        rows.append({
            "vendor": vendor, "owner": owner,
            "ios_developer_page_apps": "; ".join("%s: %s%s" % (n, ios_dev[n][0], "+ (lookup cap 200)" if ios_dev[n][0] >= 200 else "") for n in ios_names if n in ios_dev) or "not published under one vendor account / not looked up",
            "ios_developer_page_sum_us_ratings": sum(x[2] for x in n_ios) if n_ios else "",
            "play_developer_page_apps": "; ".join("%s: %s%s" % (g, n, "+ (page cap ~100)" if n >= 99 else "") for g, n in n_gp) or "not looked up",
            "ios_dataset_bundle_prefix": ipre, "ios_dataset_apps_with_prefix": len(pre_apps) if ipre else "",
            "ios_dataset_developer_accounts_with_prefix": len(pre_devs) if ipre else "",
            "play_dataset_apps_with_prefix": len(gp_pre) if gpre else "",
            "branded_app_price": price, "example_operators": examples,
            "count_basis": "developer pages: App Store lookup (entity=software, max 200) and Play developer page (max about 100), 11 Dec 2026; dataset counts: apps in ios_apps_master.csv / gp_apps_master.csv (found on charts or in 67 keyword searches), so they are lower bounds",
            "sources": " ; ".join(s for s in [src, "DATA/ios/ios_apps_master.csv", "DATA/android/gp_apps_master.csv"] if s),
            "as_of": AS_OF,
        })
    cols = list(rows[0].keys())
    write(os.path.join(OUT, "whitelabel_platforms.csv"), cols, rows)
    return rows


def build_extras():
    rows = []
    for (aid, cc), r in sorted(IOS_X.items()):
        rows.append({"store": "app_store", "storefront": cc, "app_id": aid, "name": r.get("trackName", ""), "developer": r.get("artistName", ""),
                     "ratings": r.get("userRatingCount", ""), "rating": round(r.get("averageUserRating") or 0, 2), "installs": "",
                     "released": (r.get("releaseDate") or "")[:10], "updated": (r.get("currentVersionReleaseDate") or "")[:10],
                     "source": "https://itunes.apple.com/lookup?id=%s&country=%s" % (aid, cc), "as_of": AS_OF})
    import datetime
    for gid, rec in sorted(GP_X.items()):
        d = rec["data"]
        upd = d.get("updated")
        rows.append({"store": "google_play", "storefront": rec["country"], "app_id": gid, "name": d.get("title", ""), "developer": d.get("developer", ""),
                     "ratings": d.get("ratings", ""), "rating": round(d.get("score") or 0, 2), "installs": d.get("maxInstalls", ""),
                     "released": d.get("released", "") or "", "updated": datetime.datetime.fromtimestamp(upd / 1000, datetime.timezone.utc).strftime("%Y-%m-%d") if upd else "",
                     "source": "https://play.google.com/store/apps/details?id=%s&gl=%s" % (gid, rec["country"]), "as_of": AS_OF})
    write(os.path.join(OUT, "store_fetch_extras.csv"), list(rows[0].keys()), rows)
    return rows


def write(path, cols, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        for r in rows:
            w.writerow({c: ("" if r.get(c) is None else r.get(c)) for c in cols})
    print("wrote %s: %d rows, %d columns" % (os.path.relpath(path, DATA), len(rows), len(cols)))


if __name__ == "__main__":
    a = build_chain()
    b = build_coach()
    c = build_wl()
    d = build_extras()
