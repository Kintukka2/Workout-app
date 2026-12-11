#!/usr/bin/env python3
"""Shared configuration for the mass-market publisher profiles (notes file 21).

Publisher set, store identifiers and paths used by the mm_*.py / mm_*.mjs scripts.
Everything here is a research configuration (which developer accounts are read
together as one "publisher"); the grouping basis is given per entry and is either
store-reported (same developer account / seller URL) or an explicit inference.

Collection date: 11 December 2026.
"""
import os

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.normpath(os.path.join(SCRIPTS_DIR, ".."))
OUT_DIR = os.path.join(DATA_DIR, "profiles")
RAW_DIR = os.environ.get(
    "MM_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/massmarket")
# App Store listing pages already fetched today by the pricing job (reused, never refetched)
SHARED_HTML_DIR = "/tmp/claude-0/s/464126820108/scratchpad/html"

# --------------------------------------------------------------------------
# Publishers.  list = "A" (deep profile) or "B" (brief profile).
#   ios_dev_ids : App Store developer (artist) ids read together
#   gp_devs     : Google Play developer names (as shown on listings) read together
#   flag_ios / flag_gp : flagship listing ids (first = main flagship)
#   group_basis : why several accounts are read as one publisher
# --------------------------------------------------------------------------
PUBLISHERS = [
    dict(key="leap", name="Leap Fitness Group", list="A",
         ios_devs=["Leap Health"], ios_dev_ids=[1687598595],
         ios_related=["ABISHKKING LIMITED."],
         gp_devs=["Leap Fitness Group"], gp_related=["Simple Design Ltd."],
         flag_ios=[1313192037, 1602190236, 1338655056, 1502526521, 1460546771],
         flag_gp=["homeworkout.homeworkouts.noequipment", "gymworkout.gym.gymlog.gymtrainer",
                  "sixpack.sixpackabs.absworkout",
                  "loseweightapp.loseweightappforwomen.womenworkoutathome",
                  "menloseweight.loseweightappformen.weightlossformen",
                  "dumbbellworkout.dumbbellapp.homeworkout"],
         group_basis="Play account 'Leap Fitness Group'; App Store account 'Leap Health' "
                     "(seller Leap Health Fitness Limited)"),
    dict(key="welltech", name="Welltech", list="A",
         ios_devs=["WELLTECH APPS LIMITED"], ios_dev_ids=[1450265454],
         gp_devs=["WELLTECH APPS LIMITED"],
         flag_ios=[1446447749, 1438092960, 1361619409],
         flag_gp=["musclebooster.workout.home.gym.abs.loseweight",
                  "net.workout.lose.weight.fitness.fit.coach",
                  "net.beginners.weight.loss.workout.women.yoga.go"],
         group_basis="same developer account on both stores"),
    dict(key="betterme", name="BetterMe", list="A",
         ios_devs=["BetterMe Limited"], ios_dev_ids=[1438422149],
         gp_devs=["BetterMe Limited"],
         flag_ios=[1264546236], flag_gp=["com.gen.workoutme"],
         group_basis="same developer account on both stores"),
    dict(key="amo", name="AMO / AmoApps (MadMuscles)", list="A",
         ios_devs=[], ios_dev_ids=[],
         gp_devs=["AMO Apps"],
         flag_ios=[1526814298], flag_gp=["com.amomedia.madmuscles"],
         group_basis="Play account 'AMO Apps'; App Store account resolved from the listing"),
    dict(key="enerjoy", name="Enerjoy (JustFit)", list="A",
         ios_devs=["Enerjoy Pte. Ltd."], ios_dev_ids=[1693552461],
         gp_devs=["ENERJOY PTE. LTD."],
         flag_ios=[1574460221], flag_gp=["fitness.home.workout.weight.loss"],
         group_basis="same developer account on both stores"),
    dict(key="fitness22", name="Fitness22 (Gymverse)", list="A",
         ios_devs=["FITNESS22 LTD"], ios_dev_ids=[383171664],
         gp_devs=["Fitness22"],
         flag_ios=[1048454034], flag_gp=["com.fitness22.workout"],
         group_basis="same developer account on both stores"),
    dict(key="nextvision", name="Next Vision Limited (LazyFit)", list="A",
         ios_devs=["Next Vision Limited"], ios_dev_ids=[1532006906],
         gp_devs=["Next Vision Limited"],
         flag_ios=[1669413773], flag_gp=["com.mejordailytracker.app"],
         group_basis="same developer account on both stores"),
    dict(key="fastbuilder", name="Fast Builder Limited / 7M (Workout for Women: Home & Gym)", list="A",
         ios_devs=["Fast Builder Limited"], ios_dev_ids=[596300475],
         gp_devs=["7M Limited"],
         flag_ios=[839285684, 806995720], flag_gp=["net.workoutinc.seven_7minutesfitness_forwomen"],
         group_basis="App Store seller URLs 7mfitness.com / workoutinc.net match the Play account "
                     "'7M Limited' and its package prefix net.workoutinc (inference)"),
    dict(key="perigee", name="Perigee (Seven)", list="A",
         ios_devs=["Perigee"], ios_dev_ids=[577187670],
         gp_devs=["Perigee AB"],
         flag_ios=[650276551], flag_gp=["se.perigee.android.seven"],
         group_basis="same developer account on both stores"),
    dict(key="bendingspoons", name="Bending Spoons (30 Day Fitness)", list="A",
         ios_devs=["Mosaic S.r.l."], ios_dev_ids=[570748343],
         gp_devs=["Bending Spoons"],
         flag_ios=[1099771240], flag_gp=["com.bendingspoons.thirtydayfitness"],
         group_basis="App Store seller 'Mosaic S.r.l.'; seller URL bendingspoonsapps.com"),
    dict(key="fitify", name="Fitify", list="A",
         ios_devs=["Fitify"], ios_dev_ids=[1463386685],
         gp_devs=["Fitify Workouts s.r.o.", "Fitify Apps"],
         flag_ios=[1463386686], flag_gp=["com.fitifyworkouts.bodyweight.workoutapp"],
         group_basis="two Play accounts sharing the Fitify brand"),
    dict(key="vgfit", name="VGFIT", list="A",
         ios_devs=["VGFIT LLC"], ios_dev_ids=[1165327311],
         gp_devs=["VGFIT LLC"],
         flag_ios=[1362318909, 907081984, 698172579], flag_gp=["softin.my.fast.fitness"],
         group_basis="same developer account on both stores"),
    dict(key="simple", name="Simple (Simple: AI Weight Loss Coach)", list="A",
         ios_devs=["AM APPS"], ios_dev_ids=[1467719875],
         gp_devs=["AM APPS LTD"],
         flag_ios=[1467720176], flag_gp=["com.amapps.msga"],
         group_basis="App Store seller AM APPS LTD; Play account AM APPS LTD"),
    # ---------------- B list ----------------
    dict(key="dailyworkouts", name="Daily Workout Apps (Daily Workouts)", list="B",
         ios_devs=["Daily Workout Apps, LLC"], ios_dev_ids=[329427288], gp_devs=["Daily Workout Apps, LLC"],
         flag_ios=[469068059], flag_gp=["com.tinymission.dailyworkoutsfree"], group_basis="brand"),
    dict(key="sworkit", name="Nexercise (Sworkit)", list="B",
         ios_devs=["Nexercise"], ios_dev_ids=[417348704], gp_devs=["Nexercise Inc"],
         flag_ios=[527219710], flag_gp=["sworkitapp.sworkit.com"], group_basis="brand"),
    dict(key="downdog", name="Yoga Buddhi (Down Dog HIIT)", list="B",
         ios_devs=["Yoga Buddhi Co."], ios_dev_ids=[], gp_devs=["Yoga Buddhi Co."],
         flag_ios=[1491068090], flag_gp=["com.downdogapp.hiit"], group_basis="brand"),
    dict(key="sevenmin", name="7 Minute Workout (several publishers)", list="B",
         ios_devs=["Bytesize Systems Pty Ltd"], ios_dev_ids=[650762528], gp_devs=["Simple Design Ltd."],
         flag_ios=[806995720, 650762525], flag_gp=["com.popularapp.sevenmins"], group_basis="title"),
    dict(key="organic", name="Organic Apps (Organic Fit)", list="B",
         ios_devs=["OrganicApps"], ios_dev_ids=[1188810253], gp_devs=[],
         flag_ios=[1188810254], flag_gp=[], group_basis="brand"),
    dict(key="verv", name="Verv", list="B",
         ios_devs=["Verv Inc.", "MONTIBUS LTD"], ios_dev_ids=[583901247], gp_devs=[],
         flag_ios=[1453964909, 1215301573], flag_gp=[],
         group_basis="MONTIBUS LTD apps list the seller URL verv.com"),
    dict(key="getfit", name="Appyfurious (GetFit)", list="B",
         ios_devs=["Appyfurious"], ios_dev_ids=[825856737], gp_devs=[],
         flag_ios=[1273749004], flag_gp=[], group_basis="brand"),
    dict(key="luvu", name="Luvu", list="B",
         ios_devs=["Luvu"], ios_dev_ids=[1823093740], gp_devs=[],
         flag_ios=[6747844405], flag_gp=[], group_basis="brand"),
    dict(key="musclemonster", name="TechPioneers (Muscle Monster)", list="B",
         ios_devs=["TechPioneers Limited"], ios_dev_ids=[1760674678], gp_devs=[],
         flag_ios=[6471547318], flag_gp=[], group_basis="brand"),
    dict(key="bodbot", name="BodBot", list="B",
         ios_devs=["BodBot"], ios_dev_ids=[539362762], gp_devs=["BodBot"],
         flag_ios=[539362759], flag_gp=["com.bodbot.trainer"], group_basis="brand"),
    dict(key="luni", name="Luni (Fitness Coach - Workout Plan)", list="B",
         ios_devs=["Luni"], ios_dev_ids=[], gp_devs=[],
         flag_ios=[1472638797], flag_gp=[], group_basis="brand"),
    dict(key="extramile", name="Extramile (FitMe)", list="B",
         ios_devs=["EXTRAMILE LIMITED"], ios_dev_ids=[], gp_devs=["Extramile Limited"],
         flag_ios=[6463793132], flag_gp=["home.fitness.challenge"], group_basis="brand"),
    dict(key="simpledesign", name="Simple Design Ltd.", list="B",
         ios_devs=["ABISHKKING LIMITED.", "Simple Health"], ios_dev_ids=[], gp_devs=["Simple Design Ltd."],
         flag_ios=[1323917721], flag_gp=["loseweight.weightloss.workout.fitness", "com.popularapp.sevenmins"],
         group_basis="Play account; iOS link is an inference from titles and seller URLs"),
    dict(key="ezhealth", name="EZ Health", list="B",
         ios_devs=[], ios_dev_ids=[], gp_devs=["EZ Health"],
         flag_ios=[], flag_gp=["weightloss.weightlossforwomen.workoutforwomen.womenworkoutathome",
                               "homeworkoutapp.homeworkout.fitness.workout.loseweight"],
         group_basis="Play account"),
    dict(key="fitcraft", name="FitCraft Technologies (Pro Gym Workout - AI Trainer)", list="B",
         ios_devs=[], ios_dev_ids=[], gp_devs=["FitCraft Technologies"],
         flag_ios=[], flag_gp=["com.workout.workout"], group_basis="Play account"),
]

# Other tier-1 massmarket_home_workout publishers on Google Play (brief table only)
GP_OTHER_TIER1_DEVS = ["Easy Fitness App", "Sharpster", "TarrySoft", "Cards", "BLUEBASE",
                       "PT POLEWALI DIGITAL LAUNCHER", "STARVIA COMPANY LIMITED", "HIIT Workout Soft",
                       "Goodlife Labs", "TOMODEV JSC", "APPSTER Tecnologia"]

# "Gym and strength" keyword set = the iOS harvest's CORE_GYM definition (41 keywords),
# applied to both stores.
GYM_KEYWORDS = [
    "gym workout", "gym", "workout", "workout app", "gym app",
    "workout tracker", "gym tracker", "gym log", "workout log", "lift log", "training log",
    "gym diary", "workout journal", "weightlifting tracker", "exercise tracker",
    "weight lifting", "weight training", "strength training", "resistance training", "lifting app",
    "bodybuilding", "muscle building", "hypertrophy", "progressive overload", "push pull legs", "barbell",
    "workout planner", "gym workout planner", "gym planner", "workout plan", "workout routine",
    "gym routine", "exercise library",
    "ai workout", "ai personal trainer", "ai fitness coach", "workout generator",
    "personal trainer", "fitness coach", "gym for beginners", "strength training for women",
]
# Narrow set: keywords that name the gym, lifting or logging explicitly (no generic "workout")
GYM_STRICT = [
    "gym workout", "gym", "gym app", "workout tracker", "gym tracker", "gym log", "workout log",
    "lift log", "training log", "gym diary", "workout journal", "weightlifting tracker",
    "weight lifting", "weight training", "strength training", "resistance training", "lifting app",
    "bodybuilding", "muscle building", "hypertrophy", "progressive overload", "push pull legs",
    "barbell", "workout planner", "gym workout planner", "gym planner", "gym routine",
]
