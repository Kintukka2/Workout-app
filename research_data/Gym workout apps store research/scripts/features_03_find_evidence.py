#!/usr/bin/env python3
"""Keyword evidence finder for the feature matrix (note 24).

Reads corpus.jsonl (features_02_build_corpus.py) and, for every app x feature, lists
the text snippets that match the feature's patterns. The output is a *draft* for human
review - a keyword hit is not a "yes": negations ("no Apple Watch app"), roadmap
language and competitor mentions on comparison pages must be read before a cell is set.

Usage:
  python3 features_03_find_evidence.py <corpus.jsonl> <out.jsonl> [--show feat1,feat2] [--apps a,b]
                                       [--width 150] [--max 2]
"""
import json
import re
import sys

# feature id -> list of regex patterns (case-insensitive)
FEATURES = {
    # platforms
    "web_app": [r"\bweb app\b", r"\bweb version\b", r"\bdesktop app\b", r"on the web\b", r"and the web\b", r"web editor",
                r"also on desktop", r"web dashboard", r"web platform", r"in (?:your|the|a) browser", r"on desktop\b"],
    "ipad": [r"\bipad\b"],
    "mac": [r"\bmac\b", r"\bmacos\b"],
    "apple_watch": [r"apple watch", r"\bwatchos\b"],
    "wear_os": [r"wear ?os", r"galaxy watch", r"pixel watch"],
    "widgets": [r"\bwidgets?\b"],
    "live_activities": [r"live activit", r"dynamic island", r"lock ?screen", r"live notifications?"],
    "siri_shortcuts": [r"\bsiri\b", r"\bshortcuts\b", r"app intents"],
    "offline_use": [r"\boffline\b", r"without (?:an? )?(?:internet|wi-?fi|signal|connection)", r"no internet"],
    "cloud_sync": [r"\bsync(?:s|ed|ing)?\b", r"\bback(?:ed)? ?up\b", r"\bbackups?\b", r"\bcloud\b"],
    "account_required": [r"no account", r"without (?:an )?account", r"account (?:is )?(?:not )?required", r"create an account",
                         r"sign in with", r"\bguest\b", r"optional account", r"no registration", r"no sign[- ]?up"],
    # logging
    "previous_values_prefill": [r"previous (?:workout|values?|sets?|weights?|performance|session|lifts?|numbers)",
                                r"last (?:workout|time|session)(?:'s)?", r"last-time", r"pre-?fill\w*", r"auto-?fill\w*",
                                r"pre-?populat\w*", r"automatically populated", r"copies your last", r"from last time",
                                r"last sets"],
    "rpe_rir": [r"\brpe\b", r"\brir\b", r"reps in reserve", r"rate of perceived", r"perceived exertion"],
    "tempo": [r"\btempo\b", r"time under tension"],
    "supersets_circuits": [r"super ?sets?\b", r"\bcircuits?\b", r"giant sets?", r"multisets?"],
    "drop_sets": [r"drop ?sets?\b"],
    "warmup_sets": [r"warm[- ]?ups?\b"],
    "other_set_types": [r"failure sets?", r"\bamrap\b", r"myo-?reps?", r"rest[- ]pause", r"cluster sets?", r"set types?",
                        r"partial reps?", r"\bemom\b", r"to failure", r"set labels?", r"back-?off sets?", r"top sets?",
                        r"or failure\b"],
    "exercise_notes": [r"\bnotes?\b"],
    "auto_rest_timer": [r"rest timers?", r"auto(?:matic)? (?:rest )?timer", r"countdown timer", r"auto countdown"],
    "plate_calculator": [r"plate calculat", r"plates? calculat", r"plate math", r"smart plates", r"which plates",
                         r"plate load", r"barbell calculat"],
    "one_rm_estimate": [r"\b1 ?rm\b", r"one[- ]rep[- ]max", r"\be1rm\b", r"estimated max", r"one rep max"],
    "unilateral_assisted_bodyweight": [r"unilateral", r"\bassisted\b", r"bodyweight exercises?", r"weighted (?:pull|chin|dip|bodyweight)",
                                       r"reps-only", r"each side", r"left and right", r"switch sides"],
    "cardio_timed": [r"\bcardio\b", r"timed (?:exercises?|holds?)", r"time-based", r"\bduration\b", r"\bdistance\b"],
    "voice_camera_logging": [r"\bvoice\b", r"dictat\w*", r"\bcamera\b", r"photo of", r"from (?:a )?photo", r"\bpast(?:e|ed|ing)\b",
                             r"natural language", r"auto[- ]?detect\w*", r"automatic(?:ally)? (?:detects?|counts?)", r"rep count(?:ing|er)"],
    # exercises
    "library_size": [r"[\d][\d,\.]*\+? (?:[\w-]+ ){0,3}exercises\b"],
    "custom_exercises": [r"custom exercises?", r"(?:create|add) (?:your )?(?:own|custom|new) exercises?", r"your own exercises?",
                         r"own exercises", r"add your own"],
    "video_animation": [r"\bvideos?\b", r"\banimat\w+", r"\bgifs?\b", r"illustrations?"],
    "muscle_maps": [r"muscles? (?:it|they) works?", r"muscles (?:worked|targeted|used|trained)", r"muscle (?:map|diagram)",
                    r"body ?graph", r"muscles trained"],
    "instructions": [r"instructions?", r"step[- ]by[- ]step", r"form (?:tips|cues|guides?|guidance)", r"technique",
                     r"how to (?:do|perform)"],
    "equipment_filters": [r"(?:filter|search|browse)\w* (?:\w+ ){0,6}equipment", r"available equipment",
                          r"equipment (?:you have|you own|profiles?|type|setup)", r"gym profiles?", r"multiple gyms"],
    # programming
    "routine_builder": [r"\broutines?\b", r"\btemplates?\b",
                        r"(?:create|build) (?:your own |custom )?(?:workouts?|programs?|plans?|routines?)"],
    "folders": [r"\bfolders?\b"],
    "program_library": [r"[\d][\d,\.]*\+? (?:[\w-]+ ){0,3}(?:programs|routines|plans|workouts)\b", r"program library",
                        r"pre-?(?:built|made) ", r"ready-?made", r"built-in (?:\w+ )?(?:routines|programs)"],
    "periodised_programs": [r"periodi[sz]\w*", r"mesocycles?", r"macrocycles?", r"5/3/1", r"\bgzcl\w*", r"\bnsuns\b",
                            r"training blocks?", r"\bdup\b"],
    "auto_progression": [r"progressive overload", r"auto(?:matic(?:ally)?)?[- ]?progress\w*",
                         r"(?:suggest|recommend)\w* (?:\w+ ){0,5}(?:weights?|reps|load)\b",
                         r"auto(?:matically)? (?:increase|add|adjust)\w*", r"smart progression", r"what to lift next",
                         r"next weights?", r"linear progression", r"double (?:and triple )?progression"],
    "ai_plan_generation": [r"\bai\b", r"artificial intelligence", r"plan generator", r"workout generator",
                           r"generat\w+ (?:\w+ ){0,3}(?:plan|program|workout|routine)s?",
                           r"builds? (?:you |your |a )(?:\w+ ){0,3}(?:plan|program)",
                           r"personali[sz]ed (?:workout |training |fitness )?(?:plan|program|routine)s?"],
    "deload_handling": [r"de-?loads?\b"],
    "adaptive_scheduling": [r"reschedul\w*", r"missed (?:a )?workouts?", r"skip\w* (?:a )?(?:workout|day)", r"schedul\w+",
                            r"readiness", r"muscle recovery", r"recovery (?:status|score|tracking|chart|map)", r"rest days?"],
    "coach_assigned_plans": [r"coaching clients?", r"your clients?", r"your coach", r"personal trainers?", r"1-on-1",
                             r"human coach", r"for coaches", r"from your (?:coach|trainer)", r"students"],
    # analytics
    "exercise_charts": [r"\bcharts?\b", r"\bgraphs?\b"],
    "pr_tracking": [r"\bprs?\b", r"personal records?", r"personal bests?"],
    "volume_per_muscle": [r"sets per muscle", r"per[- ]muscle", r"muscle[- ]group (?:volume|engagement|breakdown|set)",
                          r"muscle distribution", r"weekly sets", r"volume (?:by|per|for each) muscle",
                          r"sets (?:by|for each) muscle", r"muscle focus", r"muscle balance", r"muscles worked"],
    "muscle_heat_map": [r"heat ?maps?", r"body map", r"muscle map", r"muscle (?:recovery|fatigue|freshness)", r"recovery map",
                        r"body ?graph", r"body overview", r"muscles? fatigue"],
    "strength_score_standards": [r"strength (?:score|levels?|standards?|rating|balance)", r"\branks?\b", r"\branked\b",
                                 r"percentiles?", r"\bwilks\b", r"\bdots\b", r"rank(?:ing)? system"],
    "body_measurements": [r"measurements?", r"body ?weight (?:track|log)\w*", r"body fat", r"body stats", r"body tracker",
                          r"weigh-ins?", r"log your body ?weight"],
    "progress_photos": [r"progress (?:photos?|pictures?|pics)", r"photos?"],
    "calendar_streaks": [r"\bcalendars?\b", r"\bstreaks?\b"],
    "yearly_recap": [r"year[- ]in[- ]review", r"\bwrapped\b", r"year(?:ly)?[- ]end", r"yearly (?:recap|report|review|summar\w+)",
                     r"annual (?:recap|report|review|stats)", r"monthly (?:report|recap|summar\w+|review)",
                     r"weekly (?:report|recap|summar\w+|review)", r"relive your year"],
    # social
    "feed": [r"\bfeed\b", r"social network", r"\bcommunity\b"],
    "follow": [r"follow (?:friends|athletes|people|other|your friends)", r"\bfollowers?\b", r"\bfriends?\b"],
    "comments": [r"\bcomments?\b", r"\blikes?\b", r"fist bumps?", r"respetos"],
    "sharing_cards": [r"shar\w+ (?:\w+ ){0,6}(?:image|cards?|story|stories|stickers?|graphics?|instagram)", r"shareable",
                      r"share cards?", r"media cards?"],
    "leaderboards": [r"leaderboards?"],
    "challenges": [r"\bchallenges?\b", r"\bquests?\b"],
    "coach_mode": [r"hevy coach", r"for (?:coaches|personal trainers)\b", r"coach(?:ing)? (?:platform|mode|dashboard|app)\b",
                   r"manage (?:\w+ ){0,3}(?:clients|students)", r"coaching clients", r"trainer (?:mode|platform|dashboard)",
                   r"personal trainer only", r"programs of your cl"],
    # integrations
    "apple_health": [r"apple health", r"\bhealthkit\b", r"health app"],
    "health_connect": [r"health connect", r"google fit", r"samsung health", r"google health"],
    "strava": [r"\bstrava\b"],
    "garmin": [r"\bgarmin\b"],
    "fitbit": [r"\bfitbit\b"],
    "whoop": [r"\bwhoop\b"],
    "public_api": [r"\bapi\b", r"\bmcp\b", r"webhooks?", r"developer (?:docs|api|portal)", r"chatgpt", r"\bclaude\b"],
    "csv_export": [r"\bcsv\b", r"\bexport\w*", r"\bexcel\b"],
    "import_other_apps": [r"\bimport\w*", r"migrat\w+", r"switch(?:ing)? from", r"moves? your history"],
    # ai
    "ai_chat_coach": [r"\bchat\w*", r"ask (?:your |the |our )?(?:ai|coach|assistant|me)\b", r"ai (?:coach|trainer|assistant|agents?)",
                      r"\bassistant\b"],
    "ai_log_analysis": [r"ai (?:analysis|insights?|summary|review|coaching)",
                        r"analy[sz]es? your (?:\w+ ){0,3}(?:logs?|history|workouts?|performance|training)", r"plateaus?",
                        r"smart suggestions", r"feedback and tips", r"progress reviews?"],
    "ai_form_feedback": [r"form (?:feedback|check|analysis|correction|tracking|monitoring|reviews?)",
                         r"real[- ]time (?:feedback|form)", r"\bposture\b", r"computer vision", r"motion tracking",
                         r"body scan", r"augmented reality", r"zing vision", r"tracks? movements?"],
    # commercial
    "free_tier_limits": [r"free version", r"free (?:tier|plan|forever|to use|to start|features)", r"limited to", r"\btrial\b",
                         r"\bunlimited\b", r"\bfree\b"],
    "lifetime_option": [r"lifetime", r"one[- ]time (?:purchase|payment)", r"\bforever\b", r"pay once"],
}

NEG = re.compile(r"\b(no|not|without|isn't|doesn't|don't|won't|never|lack|lacks|coming soon|planned|soon|yet|unlike|missing)\b", re.I)
SRC_PRIORITY = ["ios_desc", "gp_desc", "site_", "help_", "ios_notes", "gp_notes"]


def prio(sid):
    for i, p in enumerate(SRC_PRIORITY):
        if sid.startswith(p):
            return i
    return 9


def snippets(text, pats, width):
    out = []
    used = []
    for p in pats:
        for m in re.finditer(p, text, re.I):
            a, b = m.start(), m.end()
            if any(abs(a - u) < width for u in used):
                continue
            used.append(a)
            s = max(0, a - width // 2)
            e = min(len(text), b + width // 2)
            snip = text[s:e].replace("\n", " / ")
            snip = re.sub(r"\s+", " ", snip).strip()
            out.append((m.group(0), snip))
            if len(out) >= 6:
                return out
    return out


def main():
    corpus, out = sys.argv[1], sys.argv[2]
    args = sys.argv[3:]
    show = None
    apps = None
    width = 150
    mx = 2
    i = 0
    while i < len(args):
        if args[i] == "--show":
            show = args[i + 1].split(","); i += 2
        elif args[i] == "--apps":
            apps = args[i + 1].split(","); i += 2
        elif args[i] == "--width":
            width = int(args[i + 1]); i += 2
        elif args[i] == "--max":
            mx = int(args[i + 1]); i += 2
        else:
            i += 1
    recs = [json.loads(l) for l in open(corpus, encoding="utf-8")]
    recs.sort(key=lambda r: prio(r["source_id"]))
    by_app = {}
    for r in recs:
        by_app.setdefault(r["app"], []).append(r)
    rows = []
    for app in sorted(by_app):
        for feat, pats in FEATURES.items():
            hits = []
            for r in by_app[app]:
                # at most two snippets per source so that every source keeps a quote;
                # on vendor pages skip the title / navigation block when the body also matches
                text = r["text"]
                found = snippets(text, pats, width)
                if r["source_id"].startswith("site_") and len(text) > 1500:
                    body = snippets(text[700:], pats, width)
                    if body:
                        found = body
                for kw, snip in found[:2]:
                    hits.append({"source_id": r["source_id"], "url": r["url"], "kw": kw, "snippet": snip,
                                 "neg": bool(NEG.search(snip))})
            rows.append({"app": app, "feature": feat, "n_hits": len(hits), "hits": hits})
    with open(out, "w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    if show:
        for feat in show:
            print("=" * 20, feat)
            for r in rows:
                if r["feature"] != feat or (apps and r["app"] not in apps):
                    continue
                if not r["hits"]:
                    print("%-20s -" % r["app"])
                    continue
                for h in r["hits"][:mx]:
                    print("%-20s [%s%s] %s" % (r["app"], h["source_id"], " NEG?" if h["neg"] else "", h["snippet"]))


if __name__ == "__main__":
    main()
