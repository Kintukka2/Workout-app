#!/usr/bin/env python3
"""Build the feature-matrix deliverables for note 24 from the manual coding files.

Inputs
  scripts/features_coding/cells_*.txt        manual coding, app|feature|value|sources|detail
                                             (cells_9*.txt are read last and override earlier cells)
  scripts/features_coding/paywall_*.txt      manual coding, app|item|tier|sources|detail
  scripts/features_coding/sources_registry.txt
  <work>/corpus/corpus.jsonl, evidence.jsonl  (features_02 / features_03 output; optional -
                                              used only to attach a verbatim evidence quote)
  scripts/features_coding/vendor_page_manifest.tsv   cached vendor pages (app, source id, URL)
Outputs (DATA/features/)
  feature_matrix.csv      one row per app x feature (30 x 74), "unknown" where nothing was found
  feature_matrix_wide.csv one row per feature, one column per app (y / p / n / ? or text)
  feature_summary.csv     counts per feature and a table-stakes / differentiator / gap label
  feature_sources.csv     every source id used, with URL, type and number of cells it supports
  paywall_map.csv         what is free, capped or paid in each app
  feature_velocity.csv    notable features shipped in 2025-2026 (from features_coding/velocity.txt)

Usage
  python3 features_05_build_matrix.py <work_dir> <out_dir> [--check]
"""
import csv
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CODING = os.path.join(HERE, "features_coding")
AS_OF = "2026-12-11"

# key, display name, App Store id, Google Play id, segment used in the notes
APPS = [
    ("strong", "Strong", "464254577", "io.strongapp.strong", "tracker"),
    ("hevy", "Hevy", "1458862350", "com.hevy", "tracker"),
    ("jefit", "JEFIT", "449810000", "je.fit", "tracker"),
    ("liftoff", "Liftoff", "6448081563", "com.gymbros.app", "tracker"),
    ("lyfta", "Lyfta", "6443740936", "com.lyfta", "tracker"),
    ("repcount", "RepCount", "594982044", "sp.repcount", "tracker"),
    ("setgraph", "Setgraph", "1209781676", "app.setgraph", "tracker"),
    ("boostcamp", "Boostcamp", "1529354455", "com.bpmhealth.boostcamp", "tracker"),
    ("stronglifts", "StrongLifts 5x5", "488580022", "com.stronglifts.app", "tracker"),
    ("fitnotes", "FitNotes", "", "com.github.jamesgay.fitnotes", "tracker"),
    ("symmetry", "Symmetry", "6474446718", "club.symmetry.application", "tracker"),
    ("alphaprogression", "Alpha Progression", "1462277793", "com.alphaprogression.alphaprogression", "tracker"),
    ("strengthlog", "StrengthLog", "1434229662", "com.styrkelabbet.Styrkelabbet", "tracker"),
    ("macrofactorworkouts", "MacroFactor Workouts", "6737156524", "com.sbs.train", "tracker"),
    ("liftosaur", "Liftosaur", "1661880849", "com.liftosaur.www.twa", "tracker"),
    ("gymwp", "Gym WP", "1524374229", "com.lealApps.pedro.gymWorkoutPlan", "tracker"),
    ("fitbod", "Fitbod", "1041517543", "com.fitbod.fitbod", "ai_planner"),
    ("fitnessai", "FitnessAI", "1446224156", "com.fitnessai.android", "ai_planner"),
    ("smartgym", "SmartGym", "922744883", "", "ai_planner"),
    ("zing", "Zing AI", "1552207792", "coach.zing.fitness", "ai_planner"),
    ("gymstreak", "GymStreak", "1371187280", "com.gymstreak.GymStreakAI", "ai_planner"),
    ("gravl", "Gravl", "6450921637", "com.liteup.getgains", "ai_planner"),
    ("planfit", "Planfit", "1511876936", "com.mih.planfit", "ai_planner"),
    ("drmuscle", "Dr. Muscle", "1073943857", "com.drmaxmuscle.dr_max_muscle", "ai_planner"),
    ("juggernautai", "JuggernautAI", "1515756471", "com.jtsstrength.juggernautai", "ai_planner"),
    ("freeletics", "Freeletics", "654810212", "com.freeletics.lite", "programs_coaching"),
    ("ladder", "Ladder", "1502936453", "", "programs_coaching"),
    ("caliber", "Caliber", "1482405410", "com.caliberfitness.app", "programs_coaching"),
    ("future", "Future", "1288178982", "", "programs_coaching"),
    ("pelotonstrength", "Peloton Strength+", "6476712925", "", "programs_coaching"),
]

# id, group, label, kind (bool / text)
FEATURES = [
    ("ios", "platform", "iOS app", "bool"),
    ("android", "platform", "Android app", "bool"),
    ("web_app", "platform", "Web app", "bool"),
    ("ipad", "platform", "iPad", "bool"),
    ("mac", "platform", "Mac", "bool"),
    ("apple_watch", "platform", "Apple Watch", "bool"),
    ("wear_os", "platform", "Wear OS", "bool"),
    ("widgets", "platform", "Home-screen widgets", "bool"),
    ("live_activities", "platform", "Live Activities / lock-screen", "bool"),
    ("siri_shortcuts", "platform", "Siri or Shortcuts", "bool"),
    ("offline_use", "platform", "Offline use", "bool"),
    ("cloud_sync", "platform", "Cloud sync", "bool"),
    ("account_required", "platform", "Account required", "bool"),
    ("entry_model", "logging", "Entry model for sets / reps / weight", "text"),
    ("previous_values_prefill", "logging", "Previous values shown or prefilled", "bool"),
    ("rpe_rir", "logging", "RPE or reps in reserve", "bool"),
    ("tempo", "logging", "Tempo", "bool"),
    ("supersets_circuits", "logging", "Supersets and circuits", "bool"),
    ("drop_sets", "logging", "Drop sets", "bool"),
    ("warmup_sets", "logging", "Warm-up sets", "bool"),
    ("other_set_types", "logging", "Other set types", "bool"),
    ("exercise_notes", "logging", "Per-exercise notes", "bool"),
    ("auto_rest_timer", "logging", "Automatic rest timer", "bool"),
    ("plate_calculator", "logging", "Plate calculator", "bool"),
    ("one_rm_estimate", "logging", "1RM estimate", "bool"),
    ("unilateral_assisted_bodyweight", "logging", "Unilateral / assisted / bodyweight handling", "bool"),
    ("cardio_timed", "logging", "Cardio and timed exercises", "bool"),
    ("voice_camera_logging", "logging", "Voice or camera logging", "bool"),
    ("library_size", "exercises", "Exercise library size", "text"),
    ("custom_exercises", "exercises", "Custom exercises", "bool"),
    ("video_animation", "exercises", "Video or animation", "bool"),
    ("muscle_maps", "exercises", "Muscle maps per exercise", "bool"),
    ("instructions", "exercises", "Written instructions", "bool"),
    ("equipment_filters", "exercises", "Equipment filters / gym profiles", "bool"),
    ("routine_builder", "programming", "Routine builder", "bool"),
    ("folders", "programming", "Folders", "bool"),
    ("program_library", "programming", "Program library (count)", "text"),
    ("periodised_programs", "programming", "Periodised programs", "bool"),
    ("auto_progression", "programming", "Auto-progression rules", "bool"),
    ("ai_plan_generation", "programming", "AI / algorithmic plan generation", "bool"),
    ("deload_handling", "programming", "Deload handling", "bool"),
    ("adaptive_scheduling", "programming", "Adaptive scheduling", "bool"),
    ("coach_assigned_plans", "programming", "Coach-assigned plans", "bool"),
    ("exercise_charts", "analytics", "Per-exercise charts", "bool"),
    ("pr_tracking", "analytics", "PR tracking", "bool"),
    ("volume_per_muscle", "analytics", "Volume per muscle", "bool"),
    ("muscle_heat_map", "analytics", "Muscle heat map / recovery map", "bool"),
    ("strength_score_standards", "analytics", "Strength score or standards", "bool"),
    ("body_measurements", "analytics", "Body measurements", "bool"),
    ("progress_photos", "analytics", "Progress photos", "bool"),
    ("calendar_streaks", "analytics", "Calendar or streaks", "bool"),
    ("yearly_recap", "analytics", "Yearly recap", "bool"),
    ("feed", "social", "Social feed", "bool"),
    ("follow", "social", "Follow / friends", "bool"),
    ("comments", "social", "Comments / likes", "bool"),
    ("sharing_cards", "social", "Sharing cards", "bool"),
    ("leaderboards", "social", "Leaderboards", "bool"),
    ("challenges", "social", "Challenges", "bool"),
    ("coach_mode", "social", "Coach mode / coach platform", "bool"),
    ("apple_health", "integrations", "Apple Health", "bool"),
    ("health_connect", "integrations", "Health Connect", "bool"),
    ("strava", "integrations", "Strava", "bool"),
    ("garmin", "integrations", "Garmin", "bool"),
    ("fitbit", "integrations", "Fitbit", "bool"),
    ("whoop", "integrations", "WHOOP", "bool"),
    ("public_api", "integrations", "Public API / MCP", "bool"),
    ("csv_export", "integrations", "CSV export", "bool"),
    ("import_other_apps", "integrations", "Import from other apps", "bool"),
    ("ai_chat_coach", "ai", "AI chat coach", "bool"),
    ("ai_log_analysis", "ai", "AI log analysis", "bool"),
    ("ai_form_feedback", "ai", "AI form feedback", "bool"),
    ("free_tier_limits", "commercial", "Free-tier limits", "text"),
    ("price", "commercial", "Price (US)", "text"),
    ("lifetime_option", "commercial", "Lifetime option", "bool"),
]
EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
# snippets that carry a user testimonial (store description quotes, review walls) are dropped
TESTIMONIAL = re.compile(r"(App Store [Rr]eview|Google Play [Rr]eview|on Appstore|\"author\"|[”\"] ?[–-] ?[A-Z]\w+|— ?[A-Z]\w+ [A-Z]\w+|[A-Z]\w+ [A-Z]\w+ - [A-Z][\w-]+ |★★)")
FEAT = {f[0]: f for f in FEATURES}
APP = {a[0]: a for a in APPS}
BOOL_VALUES = {"yes", "partial", "no", "unknown"}
CORPUS_KEY = {"ios": "ios_desc", "iosn": "ios_notes", "gp": "gp_desc", "gpn": "gp_notes"}
AUTO_TYPES = {
    "ios": ("App Store listing: description", "public listing page (cached HTML, embedded JSON)"),
    "iosn": ("App Store listing: version history (latest 25 versions)", "public listing page (cached HTML, embedded JSON)"),
    "iosm": ("App Store listing: platforms, compatibility, in-app purchase list", "public listing page (cached HTML, embedded JSON)"),
    "gp": ("Google Play listing: description", "DATA/android/gp_apps_master.json (google-play-scraper)"),
    "gpn": ("Google Play listing: what's new", "DATA/android/gp_apps_master.json (google-play-scraper)"),
    "gpm": ("Google Play listing: metadata (installs, ads flag, IAP range)", "DATA/android/gp_apps_master.json (google-play-scraper)"),
}


def read_lines(pattern):
    for path in sorted(glob.glob(os.path.join(CODING, pattern))):
        for n, line in enumerate(open(path, encoding="utf-8"), 1):
            line = line.rstrip("\n")
            if not line.strip() or line.lstrip().startswith("#"):
                continue
            yield path, n, line


def load_registry():
    reg = {}
    for path, n, line in read_lines("sources_registry.txt"):
        p = line.split("|")
        if len(p) < 6:
            raise SystemExit("bad registry line %s:%d" % (path, n))
        reg[p[0]] = {"app": p[1], "type": p[2], "url": p[3], "title": p[4], "access": p[5]}
    return reg


def load_manifest(work):
    """Cached vendor pages: (app, source id) -> URL. The work-dir manifest also holds the
    local cache paths; a path-free copy is kept in features_coding/ so that the matrix can
    be rebuilt (without evidence quotes) when the scratch cache is gone."""
    man = {}
    for p in (os.path.join(CODING, "vendor_page_manifest.tsv"), os.path.join(work, "manifest_all.tsv")):
        if os.path.exists(p):
            for line in open(p, encoding="utf-8"):
                q = line.rstrip("\n").split("\t")
                if len(q) >= 3:
                    man[(q[0], q[1])] = q[2]
    return man


def resolve(app, key, reg, man):
    """-> (source_id, url, type, access)"""
    a = APP[app]
    if key in ("ios", "iosn", "iosm"):
        if not a[2]:
            raise SystemExit("%s has no App Store id but cites %s" % (app, key))
        return ("%s:%s" % (app, key), "https://apps.apple.com/us/app/id%s" % a[2]) + AUTO_TYPES[key]
    if key in ("gp", "gpn", "gpm"):
        if not a[3]:
            raise SystemExit("%s has no Google Play id but cites %s" % (app, key))
        return ("%s:%s" % (app, key),
                "https://play.google.com/store/apps/details?id=%s&hl=en_US&gl=US" % a[3]) + AUTO_TYPES[key]
    if key == "site":
        for sid in ("site_home", "site_app"):
            if (app, sid) in man:
                return ("%s:%s" % (app, sid), man[(app, sid)], "vendor site", "cached page (plain fetch)")
        raise SystemExit("%s cites 'site' but no cached vendor page is in the manifest" % app)
    if key.startswith("site_"):
        if (app, key) in man:
            return ("%s:%s" % (app, key), man[(app, key)], "vendor site / feature page",
                    "cached page (plain fetch)")
        raise SystemExit("%s cites %s which is not in the manifest" % (app, key))
    if key in reg:
        r = reg[key]
        if r["app"] not in ("*", app):
            raise SystemExit("%s cites %s which belongs to %s" % (app, key, r["app"]))
        return (key, r["url"], r["type"], r["access"])
    raise SystemExit("unknown source key %r for %s" % (key, app))


def corpus_sid(app, key, man):
    if key in CORPUS_KEY:
        return CORPUS_KEY[key]
    if key == "site":
        for sid in ("site_home", "site_app"):
            if (app, sid) in man:
                return sid
    if key.startswith("site_"):
        return key
    return None


def main():
    work, out = sys.argv[1], sys.argv[2]
    check = "--check" in sys.argv
    os.makedirs(out, exist_ok=True)
    reg = load_registry()
    man = load_manifest(work)
    ev = {}
    evp = os.path.join(work, "corpus", "evidence.jsonl")
    if os.path.exists(evp):
        for line in open(evp, encoding="utf-8"):
            r = json.loads(line)
            ev[(r["app"], r["feature"])] = r["hits"]

    cells = {}
    for path, n, line in read_lines("cells_*.txt"):
        p = line.split("|")
        if len(p) != 5:
            raise SystemExit("bad cell line %s:%d (%d fields)" % (os.path.basename(path), n, len(p)))
        app, feat, value, srcs, detail = [x.strip() for x in p]
        if app not in APP or feat not in FEAT:
            raise SystemExit("unknown app/feature %s:%d %s %s" % (os.path.basename(path), n, app, feat))
        if (app, feat) in cells and not os.path.basename(path).startswith("cells_9"):
            # only the override files (cells_9*.txt, read last) may replace an earlier cell
            raise SystemExit("duplicate cell %s %s" % (app, feat))
        if FEAT[feat][3] == "bool" and value not in BOOL_VALUES:
            raise SystemExit("bad value %r for %s %s" % (value, app, feat))
        keys = [k for k in srcs.split(";") if k]
        if value != "unknown" and not keys:
            raise SystemExit("cell without source: %s %s" % (app, feat))
        cells[(app, feat)] = (value, keys, detail)

    used = {}
    rows = []
    problems = []
    for a in APPS:
        for f in FEATURES:
            value, keys, detail = cells.get((a[0], f[0]), ("unknown", [], ""))
            sids, urls, quote = [], [], ""
            for k in keys:
                sid, url, typ, access = resolve(a[0], k, reg, man)
                sids.append(sid)
                if url not in urls:
                    urls.append(url)
                u = used.setdefault(sid, {"app": a[1] if ":" in sid or reg.get(k, {}).get("app") != "*" else "(shared)",
                                          "type": typ, "url": url, "access": access,
                                          "title": reg.get(k, {}).get("title", typ), "n": 0})
                u["n"] += 1
                cs = corpus_sid(a[0], k, man)
                if cs and not quote:
                    for h in ev.get((a[0], f[0]), []):
                        if h["source_id"] == cs:
                            quote = h["snippet"]
                            break
            if check and value in ("yes", "partial") and keys and not quote:
                cs_keys = [k for k in keys if corpus_sid(a[0], k, man)]
                if cs_keys and len(cs_keys) == len(keys):
                    problems.append("NOQUOTE %s %s (%s) %s" % (a[0], f[0], ";".join(keys), detail[:60]))
            # privacy rule (README section 2): no e-mail addresses, no reviewer names in files
            quote = EMAIL.sub("[email removed]", quote)
            if TESTIMONIAL.search(quote):
                quote = ""
            if value == "unknown" and not detail:
                detail = "No statement found in the store listings, vendor pages or help articles checked"
            rows.append({"app": a[1], "feature": f[0], "value": value, "source": " ; ".join(urls),
                         "feature_group": f[1], "feature_label": f[2], "source_ids": ";".join(sids),
                         "detail": detail, "evidence_quote": quote, "as_of": AS_OF, "app_key": a[0]})

    if check:
        specific = ["web_app", "wear_os", "widgets", "live_activities", "siri_shortcuts", "offline_use", "rpe_rir",
                    "tempo", "supersets_circuits", "drop_sets", "warmup_sets", "plate_calculator", "one_rm_estimate",
                    "custom_exercises", "folders", "periodised_programs", "deload_handling", "volume_per_muscle",
                    "muscle_heat_map", "strength_score_standards", "body_measurements", "progress_photos",
                    "calendar_streaks", "yearly_recap", "leaderboards", "challenges", "apple_health", "health_connect",
                    "strava", "garmin", "fitbit", "whoop", "public_api", "csv_export", "import_other_apps",
                    "lifetime_option", "exercise_notes", "pr_tracking", "feed", "follow", "comments", "sharing_cards",
                    "account_required", "cloud_sync", "auto_rest_timer", "video_animation", "exercise_charts",
                    "equipment_filters", "muscle_maps", "coach_mode", "ai_chat_coach", "ai_form_feedback",
                    "ai_log_analysis", "other_set_types", "unilateral_assisted_bodyweight", "cardio_timed",
                    "voice_camera_logging", "previous_values_prefill", "instructions", "adaptive_scheduling"]
        for a in APPS:
            for feat in specific:
                if (a[0], feat) in cells:
                    continue
                hits = [h for h in ev.get((a[0], feat), []) if not h["source_id"].startswith("x_")]
                if hits:
                    h = hits[0]
                    problems.append("UNCODED %s %s [%s%s] %s" % (a[0], feat, h["source_id"],
                                                                 " NEG" if h["neg"] else "", h["snippet"][:150]))
        for p in problems:
            print(p)
        print("cells coded: %d of %d" % (len(cells), len(APPS) * len(FEATURES)))
        return

    cols = ["app", "feature", "value", "source", "feature_group", "feature_label", "source_ids", "detail",
            "evidence_quote", "as_of"]
    with open(os.path.join(out, "feature_matrix.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)

    short = {"yes": "y", "partial": "p", "no": "n", "unknown": "?"}
    with open(os.path.join(out, "feature_matrix_wide.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["feature_group", "feature", "feature_label"] + [a[1] for a in APPS])
        for f in FEATURES:
            line = [f[1], f[0], f[2]]
            for a in APPS:
                v = cells.get((a[0], f[0]), ("unknown", [], ""))[0]
                line.append(short.get(v, v) if f[3] == "bool" else v)
            w.writerow(line)

    with open(os.path.join(out, "feature_summary.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["feature_group", "feature", "feature_label", "yes", "partial", "no", "unknown",
                    "yes_trackers_of_16", "yes_ai_planners_of_9", "yes_programs_coaching_of_5",
                    "class", "apps_yes", "apps_partial"])
        for f in FEATURES:
            if f[3] != "bool":
                continue
            c = {"yes": 0, "partial": 0, "no": 0, "unknown": 0}
            seg = {"tracker": 0, "ai_planner": 0, "programs_coaching": 0}
            yes_apps, part_apps = [], []
            for a in APPS:
                v = cells.get((a[0], f[0]), ("unknown", [], ""))[0]
                c[v] += 1
                if v == "yes":
                    seg[a[4]] += 1
                    yes_apps.append(a[1])
                elif v == "partial":
                    part_apps.append(a[1])
            y = c["yes"]
            if f[0] in ("ios", "android", "account_required"):
                cls = "context"
            elif y >= 20:
                cls = "table stakes (20+ of 30)"
            elif y >= 12:
                cls = "common (12-19)"
            elif y >= 5:
                cls = "differentiator (5-11)"
            elif y >= 1:
                cls = "rare (1-4)"
            else:
                cls = "gap (0 confirmed)"
            w.writerow([f[1], f[0], f[2], y, c["partial"], c["no"], c["unknown"], seg["tracker"],
                        seg["ai_planner"], seg["programs_coaching"], cls, "; ".join(yes_apps),
                        "; ".join(part_apps)])

    with open(os.path.join(out, "feature_sources.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["source_id", "app", "type", "title", "url", "access_method", "accessed", "cells_supported"])
        for sid in sorted(used):
            u = used[sid]
            w.writerow([sid, u["app"], u["type"], u["title"], u["url"], u["access"], AS_OF, u["n"]])

    prow = []
    for path, n, line in read_lines("paywall_*.txt"):
        p = [x.strip() for x in line.split("|")]
        if len(p) != 5:
            raise SystemExit("bad paywall line %s:%d" % (os.path.basename(path), n))
        app, item, tier, srcs, detail = p
        if app not in APP:
            raise SystemExit("unknown app in paywall file: %s" % app)
        urls = []
        for k in [k for k in srcs.split(";") if k]:
            sid, url, typ, access = resolve(app, k, reg, man)
            if url not in urls:
                urls.append(url)
        prow.append([APP[app][1], item, tier, detail, " ; ".join(urls), AS_OF])
    with open(os.path.join(out, "paywall_map.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["app", "item", "tier", "detail", "source", "as_of"])
        w.writerows(prow)

    vrow = []
    for path, n, line in read_lines("velocity.txt"):
        p = [x.strip() for x in line.split("|")]
        if len(p) != 5:
            raise SystemExit("bad velocity line %s:%d" % (os.path.basename(path), n))
        app, date, version, feature, srcs = p
        urls = []
        for k in [k for k in srcs.split(";") if k]:
            sid, url, typ, access = resolve(app, k, reg, man)
            if url not in urls:
                urls.append(url)
        vrow.append([APP[app][1], date, version, feature, " ; ".join(urls), AS_OF])
    with open(os.path.join(out, "feature_velocity.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["app", "date", "version", "feature_shipped", "source", "as_of"])
        w.writerows(vrow)

    n_known = sum(1 for r in rows if r["value"] != "unknown")
    print("feature_matrix.csv rows: %d (%d with a value and source, %d unknown)" % (len(rows), n_known,
                                                                                    len(rows) - n_known))
    print("sources: %d ; paywall rows: %d" % (len(used), len(prow)))


if __name__ == "__main__":
    main()
