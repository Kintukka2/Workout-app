#!/usr/bin/env python3
"""Feature-claim scan of store descriptions: what mass-market "gym" apps say they offer a gym user,
next to three dedicated trackers / planners (Hevy, Strong, Fitbod) as a baseline.

Source text: App Store description (ios/ios_apps_master_full.json.gz, iTunes Lookup, 11 Dec 2026) and
Google Play description (raw listing cache written by gp_03_fetch_details.mjs / mm_02_fetch_play.mjs).
This is a keyword scan of what the listing CLAIMS, not a hands-on test: "0" means the description does
not mention the feature, not that the app lacks it.

Output: DATA/profiles/massmarket_gym_feature_claims.csv
"""
import csv
import gzip
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mm_config import DATA_DIR, OUT_DIR, RAW_DIR  # noqa: E402

MAIN_GP_RAW = "/tmp/claude-0/s/464126820108/scratchpad/raw/android/apps"

# (label, publisher key, role, iOS id or None, Play id or None)
APPS = [
    ("Hevy", "baseline", "dedicated tracker", "1458862350", "com.hevy"),
    ("Strong", "baseline", "dedicated tracker", "464254577", "io.strongapp.strong"),
    ("Fitbod", "baseline", "dedicated AI planner", "1041517543", "com.fitbod.fitbod"),
    ("Leap Gym Workout Tracker: Gym Log / Gym Workout Planner & Gym Log", "leap", "gym variant", "1602190236", "gymworkout.gym.gymlog.gymtrainer"),
    ("Leap Home Workout - No Equipment", "leap", "home flagship", "1313192037", "homeworkout.homeworkouts.noequipment"),
    ("Leap Dumbbell Workout at Home", "leap", "dumbbell variant", None, "dumbbellworkout.dumbbellapp.homeworkout"),
    ("Gymverse (Fitness22)", "fitness22", "gym planner", "1048454034", "com.fitness22.workout"),
    ("Muscle Booster (Welltech)", "welltech", "gym + home planner", "1446447749", "musclebooster.workout.home.gym.abs.loseweight"),
    ("FitCoach (Welltech)", "welltech", "home planner", "1438092960", "net.workout.lose.weight.fitness.fit.coach"),
    ("BetterMe Well-Being Coach", "betterme", "multi-programme", "1264546236", "com.gen.workoutme"),
    ("MadMuscles (AMO)", "amo", "gym + home planner", None, "com.amomedia.madmuscles"),
    ("JustFit (Enerjoy)", "enerjoy", "home planner", "1574460221", "fitness.home.workout.weight.loss"),
    ("LazyFit (Next Vision)", "nextvision", "home planner", "1669413773", "com.mejordailytracker.app"),
    ("MuscleFit (Next Vision)", "nextvision", "men's planner", "6479605427", None),
    ("Workout for Women: Home & Gym (Fast Builder)", "fastbuilder", "home + gym planner", "839285684", "net.workoutinc.seven_7minutesfitness_forwomen"),
    ("HerGym (Fast Builder)", "fastbuilder", "gym variant", "6756255956", None),
    ("Seven (Perigee)", "perigee", "7-minute bodyweight", "650276551", "se.perigee.android.seven"),
    ("30 Day Fitness (Mosaic / Bending Spoons)", "bendingspoons", "home challenges", "1099771240", None),
    ("Fitify", "fitify", "home + equipment planner", "1463386686", "com.fitifyworkouts.bodyweight.workoutapp"),
    ("Fitness & Bodybuilding (VGFIT)", "vgfit", "gym library + journal", "1362318909", "softin.my.fast.fitness"),
    ("ProFit (VGFIT)", "vgfit", "gym + home planner", "907081984", "com.vgfit.gofitness"),
    ("Simple", "simple", "weight-loss coach", "1467720176", "life.simple"),
    ("Muscle Monster (TechPioneers)", "musclemonster", "gym + home planner", "6471547318", "musclemonster.fitness.workout.home.gym.planner"),
    ("BodBot", "bodbot", "AI planner", "539362759", "com.bodbot.trainer"),
    ("Pro Gym Workout - AI Trainer (FitCraft)", "fitcraft", "gym plans", None, "com.workout.workout"),
    ("Fitness Coach - Workout Plan (Luni)", "luni", "gym + home planner", "1472638797", None),
    ("Gym Workout - Muscle Building (Takalogy)", "takalogy", "gym variant", "1499465356", None),
    ("Daily Workouts", "dailyworkouts", "home routines", "469068059", "com.tinymission.dailyworkoutsfree"),
    ("Sworkit", "sworkit", "home routines", "527219710", "sworkitapp.sworkit.com"),
]

FEATURES = [
    ("logs_sets_reps_weight", r"(log|track|record)[^.]{0,60}(sets?|reps?|weights?)|workout log|gym log|weight logging|built-in journal"),
    ("custom_routines", r"(create|build|make|add)[^.]{0,30}(your own|custom)[^.]{0,30}(routine|workout|plan)|custom (routine|workout plan)|unlimited[^.]{0,20}routines"),
    ("custom_exercises", r"custom exercise|add (new|your own) exercises|create[^.]{0,20}exercises"),
    ("progress_charts_prs", r"\bgraphs?\b|\bcharts?\b|statistic|personal (record|best)|\bprs?\b|1 ?rm|one[- ]rep max"),
    ("rest_timer", r"rest timer|rest (interval|period)|workout/rest timer|gym timer"),
    ("supersets_warmup_dropsets", r"superset|drop ?set|warm-?up sets?"),
    ("plate_calculator", r"plate calculator|warm-?up calculator"),
    ("progressive_overload_auto_weights", r"progressive overload|weight suggestions?|adjusts? (the )?weights?|ai-optimi[sz]ed weights|auto[- ]?progress|deload|periodi[sz]ation"),
    ("watch_app", r"apple watch|wear ?os|watchos|galaxy watch"),
    ("health_sync", r"apple health|healthkit|health connect|google fit|google health"),
    ("export_backup", r"\bexport|\bcsv\b|backup"),
    ("social_community", r"communit|friends|leaderboard|\bfeed\b|follow"),
    ("ai_personalised_plan", r"\bai\b|personali[sz]ed|tailored|adaptive|smart algorithm"),
    ("home_bodyweight", r"no equipment|bodyweight|at home|home workout"),
    ("weight_loss_or_meals", r"weight loss|lose weight|meal plan|diet|calorie|fasting|recipes"),
    ("soft_modalities", r"tai chi|chair (yoga|workout)|pilates|somatic|wall pilates|yoga"),
    ("offline", r"offline"),
]
NUM_PATTERNS = [
    ("exercise_count_claim", r"(\d[\d,\.]*\+?)\s*(?:\+ )?(?:professional |unique |different |home |exclusive )?exercises"),
    ("workout_count_claim", r"(\d[\d,\.]*\+?)\s*(?:\+ )?(?:unique |different |home |guided )?workouts"),
]


def main():
    with gzip.open(os.path.join(DATA_DIR, "ios", "ios_apps_master_full.json.gz"), "rt", encoding="utf-8") as f:
        ios = json.load(f)
    ios_apps = ios["apps"] if isinstance(ios, dict) else ios
    ios_desc = {str(a.get("app_id")): (a.get("description") or "") for a in ios_apps}

    def gp_desc(app_id):
        for d in (os.path.join(RAW_DIR, "gp_apps"), MAIN_GP_RAW):
            p = os.path.join(d, app_id + ".json")
            if os.path.exists(p):
                rec = json.load(open(p, encoding="utf-8"))
                if rec.get("status") == "ok":
                    return rec["data"].get("description") or ""
        return ""

    rows = []
    for label, key, role, ios_id, gp_id in APPS:
        for store, text in (("app_store", ios_desc.get(ios_id or "", "")), ("google_play", gp_desc(gp_id) if gp_id else "")):
            if not text:
                continue
            t = re.sub(r"\s+", " ", text.lower())
            row = dict(app=label, publisher_key=key, role=role, store=store,
                       listing_id=ios_id if store == "app_store" else gp_id, description_chars=len(text))
            for name, pat in FEATURES:
                row[name] = 1 if re.search(pat, t) else 0
            for name, pat in NUM_PATTERNS:
                m = re.findall(pat, t)
                row[name] = "; ".join(dict.fromkeys(m[:4])) if m else ""
            row["gym_tool_score_0_8"] = sum(row[n] for n in ("logs_sets_reps_weight", "custom_routines", "custom_exercises",
                                                             "progress_charts_prs", "rest_timer", "supersets_warmup_dropsets",
                                                             "plate_calculator", "progressive_overload_auto_weights"))
            rows.append(row)
    cols = (["app", "publisher_key", "role", "store", "listing_id", "description_chars", "gym_tool_score_0_8"]
            + [n for n, _ in FEATURES] + [n for n, _ in NUM_PATTERNS])
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(os.path.join(OUT_DIR, "massmarket_gym_feature_claims.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    print("wrote massmarket_gym_feature_claims.csv", len(rows))
    for r in rows:
        feats = "".join(str(r[n]) for n, _ in FEATURES)
        print("%-58s %-11s score=%d %s ex=%s wo=%s" % (r["app"][:58], r["store"], r["gym_tool_score_0_8"], feats,
                                                   r["exercise_count_claim"][:22], r["workout_count_claim"][:22]))


if __name__ == "__main__":
    main()
