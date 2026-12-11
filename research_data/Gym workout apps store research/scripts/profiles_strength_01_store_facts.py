#!/usr/bin/env python3
"""Build per-app store fact sheets for the strength-tracker competitor profiles (job 18).

Reads the harvested datasets only (no network):
  ios/ios_apps_master_full.json.gz, ios/ios_universe.csv, ios/ios_charts.csv,
  android/gp_apps_master.json, android/gp_universe.csv, android/gp_charts.csv,
  android/gp_android_vs_ios_match.csv
Writes a JSON with one record per profiled app to the path given as argv[1]
(default: scratch work folder), used by the dossier and comparison builders.

Usage: python3 profiles_strength_01_store_facts.py [out.json]
"""
import csv
import gzip
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)

# key: (display name, list, ios_id or None, gp_id or None)
APPS = [
    # A-list
    ("strong", "Strong", "A", 464254577, "io.strongapp.strong"),
    ("hevy", "Hevy", "A", 1458862350, "com.hevy"),
    ("jefit", "JEFIT", "A", 449810000, "je.fit"),
    ("liftoff", "Liftoff", "A", 6448081563, "com.gymbros.app"),
    ("lyfta", "Lyfta", "A", 6443740936, "com.lyfta"),
    ("repcount", "RepCount", "A", 594982044, "sp.repcount"),
    ("setgraph", "Setgraph", "A", 1209781676, "app.setgraph"),
    ("boostcamp", "Boostcamp", "A", 1529354455, "com.bpmhealth.boostcamp"),
    ("stronglifts", "StrongLifts 5x5", "A", 488580022, "com.stronglifts.app"),
    ("fitnotes", "FitNotes", "A", None, "com.github.jamesgay.fitnotes"),
    ("symmetry", "Symmetry", "A", 6474446718, "club.symmetry.application"),
    ("alpha", "Alpha Progression", "A", 1462277793, "com.alphaprogression.alphaprogression"),
    ("strengthlog", "StrengthLog", "A", 1434229662, "com.styrkelabbet.Styrkelabbet"),
    ("mfworkouts", "MacroFactor Workouts", "A", 6737156524, "com.sbs.train"),
    # B-list (named in the brief)
    ("stronger", "Stronger - Gym Workout Planner", "B", 1621719397, "com.atlassmarttech.stronger"),
    ("gymwp", "Gym WP", "B", 1524374229, "com.lealApps.pedro.gymWorkoutPlan"),
    ("bgstudio", "Gym Workout Tracker & Fitness (BG.Studio)", "B", None, "com.asianmobile.gymworkout"),
    ("gymday", "Gym Day", "B", 1409190654, "com.anthonyng.workoutapp"),
    ("befit", "Befit", "B", 6504535443, "app.befit"),
    ("myworkoutplan", "My Workout Plan", "B", 1444899366, "com.myworkoutplan.myworkoutplan"),
    ("gymup", "GymUp", "B", 1560475376, "com.adaptech.gymup"),
    ("burnfit", "BurnFit", "B", 1503464984, "com.bunnit.haja.android"),
    ("gymkeeper", "GymKeeper", "B", None, "com.kg.app.sportdiary"),
    ("gymwork", "Gymwork", "B", None, "pro.godok.gymwork"),
    ("progression", "Progression", "B", None, "workout.progression.lite"),
    ("gainsfire", "GAINSFIRE", "B", 1170920787, "one.mygym.app"),
    ("fithero", "FitHero", "B", 1465707550, "com.fnp.fithero"),
    ("gravitus", "Gravitus", "B", 965383840, None),
    ("gymaholic", "Gymaholic", "B", 648518560, None),
    ("gymbook", "GymBook", "B", 650113307, None),
    ("arrow", "Arrow", "B", 6451746641, None),
    ("keeptrainer", "Keep Trainer", "B", 1287964023, "com.gotokeep.keep.intl"),
    ("musclewiki", "MuscleWiki", "B", 1096827640, None),
    ("volt", "Volt", "B", 1189345596, "com.voltathletics.NativeApplication"),
    ("liftosaur", "Liftosaur", "B", 1661880849, "com.liftosaur.www.twa"),
    ("heavyset", "HeavySet", "B", 1171500310, None),
    ("bolt", "Bolt", "B", 1439649927, None),
    ("iron", "Iron", "B", 1479893244, None),
    ("stacked", "Stacked", "B", 1116989938, None),
    ("logr", "Logr", "B", 6809832168, "app.logr"),
    # Other tier-1/2 strength_tracker apps in the universes ("C" = added)
    ("fitlist", "Fitlist", "C", 696350076, None),
    ("fitcraft_gymworkout", "Gym Workout: Trainer & Tracker (FitCraft)", "C", 1356230320, None),
    ("gymexercises", "Gym Exercises & Workouts (Adam First)", "C", 1329435607, None),
    ("gymlife", "Workout Planner - Gym Life", "C", 1039370458, None),
    ("corecircle", "Corecircle", "C", 1553742219, None),
    ("startingstrength", "Starting Strength (Legacy)", "C", 1008697836, None),
    ("weightliftingapp", "Weightlifting App (Gabriel Asel)", "C", 1266077653, None),
    ("zen5x5", "5x5 Workout - Zen Labs", "C", 1359084503, None),
    ("fitnesspoint", "Fitness Point Pro", "C", 573916046, None),
    ("fitnesspoint_free", "Fitness Point: Home & Gym", "C", 525094310, None),
    ("liftly", "Liftly", "C", 6762517196, None),
    ("strive", "Strive (Gym Tracker & Log)", "C", 6449553638, "com.koalasoft.gymnasium"),
    ("gymplan", "Gym Workout Planner - Gym Plan", "C", 1041998247, None),
    ("bau5", "BAU5 Strength Workout Trainer", "C", 861552342, None),
    ("gymdone", "GymDone", "C", 1350534443, "com.gymdone.gymworkouttrainer"),
    ("appfactory5x5", "5x5 Workout Tracker (App Factory)", "C", 1519378548, None),
    ("gript", "Gript", "C", 6760785452, None),
    ("seetha5x5", "5x5 Workout Lifting Tracker", "C", 6745454995, None),
    ("reps", "Reps: Workout Tracker Gym Log", "C", 6766647845, None),
    ("opengym", "openGym", "C", 6822275400, None),
    ("gymlogreps", "Gym Workout Log - Reps", "C", 6761923928, None),
    ("styrka", "Styrka", "C", 6761281378, None),
    ("simply5x5", "Simply5x5", "C", 6752772279, None),
    ("gymarc", "Gym Arc", "C", 6811191591, None),
    ("royalapp", "Free Workout Planner: RoyalApp", "C", 6760329960, None),
    ("fin", "fin fitnesstracker", "C", 6797734161, "de.gymmittim.trainingstracker"),
    ("forgefox", "ForgeFox", "C", 6780181078, None),
    ("liftlogjournal", "Lift Log: Workout Journal", "C", 6809027728, None),
    ("powerlog_ios", "PowerLog - Train smarter", "C", 6824495053, None),
    ("skullset", "Skullset", "C", 6819404778, None),
    ("gymrun", "GymRun (Workout Tracker & Gym Plan Log)", "C", None, "com.imperon.android.gymapp"),
    ("pumped", "Pumped Workout Tracker Gym Log", "C", None, "app.pumped.workout.log.tracker.strong.gym.exercise"),
    ("sarasoft5x5", "5x5 Workout Logger (SaraSoft)", "C", None, "com.sarasoft.es.fivebyfive"),
    ("buff", "BUFF | Gym Workout Tracker", "C", None, "com.buffdudes.android"),
    ("fitnotes_supporter", "FitNotes Supporter", "C", None, "com.fitnotesapp.fitnotessupporter"),
    ("purofit", "PuroFit", "C", None, "fit.staytrue.android.app"),
    ("workoutwise", "Gym Workout Tracker & Log (Yuri Koshiishi)", "C", None, "com.yurikoshiishi.workoutwise"),
    ("kampp", "Kampp", "C", None, "com.amnadigital.kampp"),
    ("sweatmates", "Sweatmates", "C", None, "com.sweatmates.app"),
    ("tomodev", "GymWorkout - Gym Log Tracker (TOMODEV)", "C", None, "com.gymworkout.workouttracker.gymlogapp"),
    ("fitnesslogbook", "Fitness Logbook", "C", None, "com.fitnesslogbook.app"),
    ("powerlog_gp", "Power Log (Kotlan Apps)", "C", None, "com.kotlan.powerlog"),
    ("hardn", "Hardn", "C", None, "fit.hardn"),
    ("vigor", "Weightlifting Tracker - Vigor", "C", None, "com.krsmanovic.vigor"),
    ("ptgymlog", "Personal Trainer - Gym Log", "C", None, "com.r1.personaltrainer.app"),
]


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else "/tmp/claude-0/s/464126820108/scratchpad/work18/store_facts.json"
    ios = {a["app_id"]: a for a in json.load(gzip.open(os.path.join(DATA, "ios/ios_apps_master_full.json.gz")))["apps"]}
    gp = {a["app_id"]: a for a in json.load(open(os.path.join(DATA, "android/gp_apps_master.json")))}
    iu = {int(r["app_id"]): r for r in csv.DictReader(open(os.path.join(DATA, "ios/ios_universe.csv"), encoding="utf-8"))}
    gu = {r["app_id"]: r for r in csv.DictReader(open(os.path.join(DATA, "android/gp_universe.csv"), encoding="utf-8"))}
    match = {r["app_id"]: r for r in csv.DictReader(open(os.path.join(DATA, "android/gp_android_vs_ios_match.csv"), encoding="utf-8"))}
    ios_charts = {}
    for r in csv.DictReader(open(os.path.join(DATA, "ios/ios_charts.csv"), encoding="utf-8")):
        ios_charts.setdefault(int(r["app_id"]), []).append(
            "%s:%s:%s#%s" % (r["country"], r["scope"], r["chart"], r["rank"]))
    gp_charts = {}
    for r in csv.DictReader(open(os.path.join(DATA, "android/gp_charts.csv"), encoding="utf-8")):
        gp_charts.setdefault(r["app_id"], []).append(
            "%s:%s:%s#%s" % (r["country"], r["scope"], r["collection"], r["rank"]))
    recs = []
    for key, name, lst, iid, gid in APPS:
        rec = {"key": key, "name": name, "list": lst, "ios_id": iid, "gp_id": gid}
        if iid:
            a = ios.get(iid)
            if a:
                rec["ios"] = a
                rec["ios_universe"] = iu.get(iid)
                rec["ios_charts"] = ios_charts.get(iid, [])
            else:
                rec["ios_missing"] = True
        if gid:
            g = gp.get(gid)
            if g:
                rec["gp"] = g
                rec["gp_universe"] = gu.get(gid)
                rec["gp_charts"] = gp_charts.get(gid, [])
                rec["gp_match"] = match.get(gid)
            else:
                rec["gp_missing"] = True
        recs.append(rec)
    json.dump(recs, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("wrote", out, len(recs))
    for r in recs:
        i = r.get("ios") or {}
        g = r.get("gp") or {}
        print("%-22s %s ios=%s r=%s/%s kw10=%s | gp=%s inst=%s r=%s/%s kw10=%s" % (
            r["key"], r["list"], r["ios_id"], i.get("rating_count_us"), i.get("avg_rating_us"), i.get("kw_top10_us"),
            r["gp_id"] and r["gp_id"][:28], g.get("max_installs"), g.get("ratings"), g.get("score"), g.get("keywords_top10")),
            "IOS_MISSING" if r.get("ios_missing") else "", "GP_MISSING" if r.get("gp_missing") else "")


if __name__ == "__main__":
    main()
