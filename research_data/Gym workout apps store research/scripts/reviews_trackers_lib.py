#!/usr/bin/env python3
"""Shared helpers for the strength-tracker review mining job (notes 14):
corpus loader, the shared theme dictionary (README section 4) as regular
expressions, the feature-request catalogue, the competitor dictionary and the
switching-direction rules.

Everything here is keyword / pattern matching on English text.  It measures
how often a topic is MENTIONED, not sentiment; sentiment comes from splitting
by star rating.  Precision was spot-checked by hand on random hits per theme
(see notes 14, "Method"); ambiguous keywords of the README list are narrowed
as documented next to each pattern.
"""
import datetime as dt
import gzip
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, ".."))
OUT_DIR = os.path.join(DATA, "reviews", "trackers")
CORPUS = os.path.join(OUT_DIR, "reviews_trackers.jsonl.gz")
CFG = json.load(open(os.path.join(HERE, "reviews_trackers_apps.json"), encoding="utf-8"))
APP_ORDER = {a["app"]: a["order"] for a in CFG["apps"]}
COLLECTION_DATE = dt.datetime(2026, 12, 11, 23, 59, 59, tzinfo=dt.timezone.utc)  # reviews as collected on 11 Dec 2026


def load_corpus():
    rows = []
    with gzip.open(CORPUS, "rt", encoding="utf-8") as f:
        for line in f:
            r = json.loads(line)
            r["_dt"] = dt.datetime.strptime(r["date"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc) if r.get("date") else None
            r["_full"] = ((r.get("title") or "") + ". " + (r.get("text") or "")).strip() if r.get("title") else (r.get("text") or "")
            r["_recent"] = r["sample"].startswith("recent")            # any recency sample (core or extension)
            r["_core_recent"] = r["sample"] in ("recent", "recent+helpful")  # core recency sample
            r["_core"] = not r["sample"].startswith("recent_ext") or "helpful" in r["sample"]  # core union: recent + helpful
            r["_helpful"] = "helpful" in r["sample"]
            rows.append(r)
    return rows


def words(text):
    return len(re.findall(r"[^\W_]+", text or "", flags=re.UNICODE))


# ---------------------------------------------------------------------------
# Theme dictionary (README section 4).  Each theme: list of regexes (matched on
# lower-cased text unless flagged CS = case-sensitive) and an optional list of
# "strip" regexes that are removed from the text first (to kill known false
# positives, e.g. "free weights" for pricing or "lost 20 lbs" for data loss).
# ---------------------------------------------------------------------------
def _c(pats, flags=re.I):
    return [re.compile(p, flags) for p in pats]


THEMES = {
    "pricing_paywall": {
        "strip": _c([r"\bfree[- ]weights?\b", r"\bfeel free\b", r"\b(hands|bug|ad|ads|hassle|stress|clutter|distraction)[- ]free\b", r"\bfree of\b", r"\bfree (time|to (use|log|add|create|choose|do))\b", r"\bfree[- ]?(text|form|style|hand|standing|motion|flow)\b",
                     r"\bpay(ing)? attention\b", r"\bpay(s|ing)? off\b"]),
        "pats": _c([r"\bpric(e|es|ed|ing|ey|y)\b", r"\bexpensive\b", r"\boverpriced\b", r"\bsubscri\w+", r"\bpay ?wall\w*", r"\bpremium\b", r"\bpro (version|plan|tier|features?|membership|upgrade)\b",
                    r"\bpaid\b", r"\bpay(s|ing)?\b", r"\bfree\b", r"\bfreemium\b", r"\blifetime\b", r"\bone[- ]time (purchase|payment|fee|cost|price)\b", r"\bcost(s|ly)?\b",
                    r"\bworth (it|the|every|paying|a|your)\b", r"[$€£]\s?\d", r"\b\d+(\.\d\d)? ?(dollars|bucks|usd|eur|euros?)\b", r"\bmoney\b", r"\bpurchas\w+", r"\b(buy|bought|buying)\b",
                    r"\bcheap(er|est)?\b", r"\bafford\w+", r"\bfees?\b", r"\b(per|a|each|every) (month|year)\b.{0,40}[$€£]|[$€£].{0,25}\b(per|a|each|every|/) ?(month|year|mo|yr)\b",
                    r"\b(monthly|yearly|annual)(ly)? (fee|cost|price|plan|payment|subscription|charge)\b", r"\bupgrad(e|ed|ing) to (pro|premium|plus|elite|paid)\b", r"\blocked behind\b",
                    r"\bcash ?grab\b", r"\bmoney ?grab\b", r"\bgreed\w*"]),
    },
    "billing_cancel_refund": {
        "strip": _c([r"\bcharg(e|ing|ed) (my|the|your) (phone|watch|battery)\b"]),
        "pats": _c([r"\bcancel\w*", r"\brefund\w*", r"\bcharg(e|ed|es|ing)\b", r"\b(free )?trial\b", r"\bbill(ing|ed)\b", r"\b(auto[- ]?)?renew\w*", r"\bscam\w*", r"\bunauthori[sz]ed\b",
                    r"\brip[- ]?off\b", r"\bfraud\w*", r"\bmoney back\b", r"\btook my money\b", r"\bstole\b", r"\bwithout (my )?(permission|consent|warning|notice|asking)\b", r"\bdeceptive\b", r"\bmisleading\b",
                    r"\bbait and switch\b"]),
    },
    "ads": {
        "pats": _c([r"\bads?\b", r"\badvert\w*", r"\bcommercials?\b", r"\bad[- ]free\b", r"\bpop[- ]?ups?\b"]),
    },
    "bugs_crashes": {
        "strip": _c([r"\b(no|zero|0|without( any| a single)?|never (had|have|experienced|encountered)( any| an| a single)?|not (a single|one|any)|haven'?t (had|experienced|encountered|found|noticed)( any| an| a single)?|not had( any| an)?|free of|few|minimal|rarely any|hardly any) (major |real |big |significant |serious |technical )?(issues?|problems?|bugs?|crash\w*|glitch\w*|errors?|complaints?)\b"]),
        "pats": _c([r"\bcrash\w*", r"\bbug(s|gy)?\b", r"\bfreez\w*", r"\bfroze\w*", r"\bglitch\w*", r"\bbroken?\b", r"\bbroke\b", r"\berrors?\b", r"\b(doesn'?t|does not|don'?t|didn'?t|not|isn'?t|won'?t|wont|never|stopped|no longer) work(s|ing|ed)?\b",
                    r"\b(won'?t|wont|doesn'?t|does not|can'?t|cannot|unable to) (load|open|save|start|sync|log ?in|launch|update|connect)\b", r"\bunusable\b",
                    r"\bkeeps? (closing|crashing|stopping|resetting|logging me out|freezing|kicking)\b", r"\bforce[- ]clos\w+", r"\b(black|white|blank) screen\b", r"\bstuck (on|at|in)\b",
                    r"\b(please |pls )?fix\b", r"\bfixed\b", r"\bnot (saving|loading|syncing|opening|responding|showing|registering|updating|recording)\b", r"\bmalfunction\w*", r"\bfaulty\b",
                    r"\bissues?\b", r"\bproblems?\b"]),
    },
    "data_loss_sync": {
        "strip": _c([r"\blost (\w+ ){0,3}(weight|lbs?|pounds?|kgs?|kilos?|fat|inches|stone)\b", r"\blost \d+\b", r"\blost (track|count|interest|motivation|my way|a lot of weight)\b", r"\blose (weight|fat|track|count|interest|motivation)\b"]),
        "pats": _c([r"\blost\b", r"\blos(e|es|ing) (all |any )?(my|your|the|of my|everything|years|months|data|progress|workouts?|history)\b", r"\bsync\w*", r"\bback(ed|ing)?[- ]?ups?\b", r"\bdelet(ed|es|ing) (all (of )?(my|the)|everything|every (workout|routine|log)|(my|the|all|our|your) (data|workouts?|history|progress|routines?|logs?|entries|records|stats|templates?|programs?|plans?|exercises?|sessions?|notes|info\w*))\b",
                    r"\b(got|was|were|been|is|are) (all |completely |just |now )?(deleted|erased|wiped|gone)\b", r"\bdisappear\w*", r"\brestor\w*", r"\bwip(ed|es|ing)\b", r"\beras(ed|es|ing)\b", r"\bdata loss\b",
                    r"\b(didn'?t|doesn'?t|does not|did not|not|won'?t|never) sav(e|ed|ing)\b", r"\bcloud\b", r"\b(all|everything) (is |was |are |were )?gone\b", r"\bvanish\w*", r"\brecover\w* (my|the|data|workouts?|account)\b"]),
    },
    "export_import": {
        "pats": _c([r"\bexport(s|ed|ing|able)?\b", r"\bimport(s|ed|ing|er|able)?\b", r"\bcsv\b", r"\btransfer\w*", r"\bmigrat\w*", r"\bspreadsheets?\b", r"\b(to|into|in|an|as|from|google) (excel|sheets)\b", r"\bexcel (sheet|file|spreadsheet)s?\b",
                    r"\bdownload (my|your|all) (data|workouts|history)\b", r"\bdata portability\b", r"\bjson\b"]),
    },
    "logging_ux_speed": {
        "pats": _c([r"\beas(y|ier|iest|ily)\b", r"\buser[- ]?friendly\b", r"\bintuitive\w*", r"\bunintuitive\b", r"\bsimpl(e|er|est|y|icity|istic)\b", r"\bstraight ?forward\b", r"\bclunky\b", r"\bconfus\w+", r"\binterface\b",
                    r"\b(ui|ux)\b", r"\btoo many (taps|clicks|steps|buttons|screens|menus)\b", r"\bquick\b", r"\bquick(ly|er) (and|to|log|add|enter|input|track|record|start|create|see|find|access|switch|jot|check|view|edit|change)\b", r"\b(fast|faster|fastest) (to|and easy|logging|entry|way|input)\b", r"\bclean\b", r"\bcomplicated\b", r"\bclutter\w*", r"\bcumbersome\b",
                    r"\btedious\b", r"\bnavigat\w+", r"\blayout\b", r"\bdesign(ed)?\b", r"\b(hard|difficult|impossible|annoying|pain) to (use|navigate|figure|find|understand|log|track|edit|add|change|enter|input)\b",
                    r"\bseamless\w*", r"\bsmooth\w*", r"\bconvenient\w*", r"\blearning curve\b", r"\bminimal(ist|istic)?\b", r"\bno[- ](bs|nonsense|frills|fluff|bloat)\b", r"\bbloat\w*", r"\bstreamlined\b", r"\befficient\w* (to|way|logging|tracking|app|ui|interface|design|workflow)\b",
                    r"\bhassle\b", r"\beffortless\w*", r"\bfrustrat\w+", r"\bannoying\b"]),
    },
    "exercise_library": {
        "pats": _c([r"\bexercise (library|database|list|selection|catalog(ue)?|options|choices|bank)\b", r"\bcustom exercises?\b", r"\b(add|adding|create|creating|make|making) (my own |your own |our own |custom |new |an |a )?(exercises?|movements?|lifts?)\b",
                    r"\bvideos?\b", r"\banimat(ion|ions|ed)\b", r"\binstructions?\b", r"\bdemonstrat\w+", r"\bdemos?\b", r"\b(proper|correct|good|bad|right|exercise|lifting|your|my) form\b", r"\bform (tips|videos?|guides?|checks?|cues?)\b",
                    r"\btutorials?\b", r"\bhow to (do|perform|execute)\b", r"\bmuscle (groups?|map|diagram|heat ?map|chart)s?\b", r"\bmissing exercises?\b", r"\bexercises? (are|is|was|were)(n'?t| not)? (missing|listed|available|there|included|in the)\b",
                    r"\b(lots|tons|plenty|variety|number|range|selection|list|library|database|hundreds|thousands) of (different |available )?(exercises|workouts|movements)\b", r"\b(every|any|all the|so many|many|more|enough|few) exercises?\b",
                    r"\bgifs?\b", r"\b(images?|pictures?|photos?|illustrations?|diagrams?) (of|for|showing|on) (the |each |every )?(exercises?|muscles?|movements?|workouts?)\b", r"\bexercise (descriptions?|explanations?|guides?|info|details|images|pictures|photos)\b",
                    r"\bmuscles? (worked|targeted|used|hit|activated)\b", r"\btarget(s|ed|ing)? (muscles?|muscle groups?)\b"]),
    },
    "programs_plans": {
        "strip": _c([r"\b(subscription|payment|premium|pro|paid|free|annual|yearly|monthly|lifetime|family|pricing|data|phone|price|basic) plans?\b", r"\bplan(s|ning|ned)? (to|on) (use|buy|pay|subscribe|cancel|keep|continue|switch|stay|stick|upgrade|try|\w+ing)\b", r"\b(i|we|you|they|don'?t|do not) plan(ned)? (to|on)\b"]),
        "pats": _c([r"\bprogram(s|me|mes|ming)?\b", r"\broutines?\b", r"\bplan(s|ned|ning|ner)?\b", r"\btemplates?\b", r"\bsplits?\b", r"\bppl\b", r"\bpush[ /-]?pull[ /-]?legs?\b", r"\b5 ?x ?5\b", r"\b5/3/1\b|\b531\b", r"\bgzcl\w*", r"\bnsuns\b",
                    r"\bwendler\b", r"\bstarting strength\b", r"\bupper[ /-]lower\b", r"\bfull[- ]body\b", r"\bworkout builder\b", r"\b(pre[- ]?made|pre[- ]?built|built[- ]in|ready[- ]made|pre[- ]?set|preloaded) (workouts?|routines?|programs?|plans?)\b",
                    r"\bperiodi[sz]\w+", r"\bmesocycles?\b|\bmeso\b", r"\bdeload\w*", r"\bschedul\w+", r"\bregimen\w*", r"\bcycles?\b", r"\bbuild(ing)? (my|your|a|an|custom) (own )?(workouts?|routines?|programs?|plans?)\b",
                    r"\b(create|creating|make|making|customi[sz]e|customi[sz]ing|design|designing) (my|your|a|an|custom|new) (own )?(workouts?|routines?|programs?|plans?|splits?)\b"]),
    },
    "progress_analytics": {
        "strip": _c([r"\b(to|can|could|and|i|you|easily|just|quickly|will|would|helps?( me| you)?|lets?( me| you)?|able to) record\b", r"\brecord(s|ed|ing)? (my|your|the|a|an|each|every|all|what|sets?|reps?|weights?|workouts?|exercises?|it|them|everything|how)\b"]),
        "pats": _c([r"\bprogress(ion|ions|ing|ed|es)?\b", r"\bcharts?\b", r"\bgraphs?\b", r"\bstat(s|istics|istic)\b", r"\bpersonal (records?|bests?)\b", r"\brecords?\b", r"\bhistor(y|ies|ical)\b", r"\b1 ?rm\b|\be1rm\b|\bone[- ]rep[- ]max\w*|\b(rep )?max(es)?\b",
                    r"\banalytics\b", r"\banaly[sz]\w+", r"\bvolume\b", r"\btrends?\b", r"\binsights?\b", r"\bmetrics\b", r"\bimprov(e|ed|ing|ement|ements)\b", r"\b(previous|prior) (workouts?|sessions?|sets?|weights?|lifts?|numbers|time|performance|reps)\b", r"\b(last|past) (workouts?|sessions?|time|weeks?|weights?|lifts?|numbers|performance)\b",
                    r"\bcalendar\b", r"\bbody ?(measurements?|weight|fat|composition|stats)\b", r"\bmeasurements?\b", r"\bprogress (photos?|pics?|pictures?)\b", r"\boverload\w*", r"\bplateau\w*",
                    r"\bstrength (score|level|standards?)\b", r"\bsee (how|what|where|my|your) .{0,30}\b(progress|improv|lifted|did last|done|far)\w*"]),
        "pats_cs": [re.compile(r"\bPRs?\b"), re.compile(r"\bPBs?\b")],
    },
    "ai_recommendations": {
        "strip": _c([r"\bsmart ?(watch|phone)\w*", r"\b(i|i'd|id|i'll|we|we'd|would|will|can|could|do|definitely|highly|strongly|totally|absolutely|really|to|and|not|never|don'?t|wouldn'?t|can'?t|cannot)\s+(\w+\s+){0,2}?recommend(ed|ing|s)?\b(?! (weights?|reps|sets|exercises|a weight|what|when|how|increas|the next|next))", r"\b(highly |definitely |would |strongly |totally |100% |i |really |absolutely |can'?t |cannot |will |do |don'?t |wouldn'?t |not |never |to |and |5/5 |10/10 )+recommend(ed|ing|s)?\b(?! (weights?|reps|sets|exercises|a weight|what|when|how|increas|the next|next))",
                     r"\brecommend(ed|ing|s)? (this|it|the app|to (anyone|everyone|all|any|my|friends|others|people|a friend)|for (anyone|everyone|all|beginners|people)|hevy|strong|jefit|liftoff|lyfta|downloading|getting|trying|using|you|them|him|her|enough)\b",
                     r"\b(was|were|been|got|came) recommended\b", r"\brecommended (by|to me)\b"]),
        "pats": _c([r"\b(ai|a\.i\.)\b", r"\balgorithm\w*", r"\brecommendations?\b", r"\brecommend(s|ed|ing)?\b", r"\bsuggest(s|ed|ing)? (weights?|reps|sets|exercises|a weight|what|when|how|increas\w*|the next|next|i|you|me)\b", r"\b(weight|rep|exercise|workout|progression|smart|load) suggestions?\b",
                    r"\bauto(matic|matically)?[- ]?(progress\w*|adjust\w*|increas\w*|increment\w*|generat\w*|regulat\w*|suggest\w*|fill\w*|calculat\w*)\b", r"\bgenerat(e|es|ed|or|ing|ion)\b", r"\bpersonali[sz]\w+", r"\badapt(s|ed|ing|ive)?\b",
                    r"\bsmart (progression|suggest\w*|recommend\w*|workouts?|coach|plan\w*|rest|features?|trainer|routine)\b", r"\btailor\w*", r"\bbased on (my|your|the) (goals?|level|performance|equipment|recovery|previous|history|progress|experience|last|past|fitness|schedule|available)\b",
                    r"\bmachine learning\b", r"\bchat ?gpt\b", r"\b(tells?|telling|told|shows?) (me|you) (what|when|how much|how many|exactly what|which) (to|weight|exercises?|i should)\b", r"\brecovery (score|status|tracking|percent\w*|level)\b",
                    r"\bmuscle recovery\b", r"\bguess ?work\b", r"\b(does|do|did) the thinking\b", r"\bfor me to (think|plan|figure)\b"]),
    },
    "wearables": {
        "strip": _c([r"\bwatch(ing|ed)? (an? |the |some |these |those |this |that |it\b|them\b|out\b|for\b|how\b|as\b|what\b|ads?\b|videos?|tutorials?|youtube|tv\b|me\b|my progress|my weight|closely|yourself|myself|your|their)", r"\b(to|can|could|must|and|or|i|you) watch (a|an|the|ads?|videos?|how)\b"]),
        "pats": _c([r"\bapple ?watch\w*", r"\bwatch(es)?\b", r"\bwear ?os\b", r"\bgarmin\b", r"\bfitbit\b", r"\bwhoop\b", r"\bheart[- ]?rate\b", r"\bsmart ?watch\w*", r"\bgalaxy watch\w*", r"\bpixel watch\w*", r"\bwearables?\b", r"\bamazfit\b",
                    r"\boura\b", r"\bwatch ?os\b", r"\bon my wrist\b", r"\bcoros\b", r"\bsuunto\b", r"\bhuawei (watch|band)\b", r"\bmi ?band\b", r"\bxiaomi (watch|band)\b", r"\bultra (2|3)\b", r"\bhr (monitor|data|zone|tracking)s?\b", r"\bbpm\b"]),
    },
    "integrations_health": {
        "pats": _c([r"\bapple health\b", r"\bhealth ?kit\b", r"\bhealth ?connect\b", r"\bgoogle fit\b", r"\bstrava\b", r"\bmy ?fitness ?pal\b", r"\bmfp\b", r"\bsamsung health\b", r"\b(the |ios |iphone )?health app\b", r"\bintegrat\w+",
                    r"\bsync(s|ing|ed)? (with|to|from|into) (apple|google|samsung|garmin|fitbit|strava|health|my watch|other|whoop|oura)\b", r"\bcronometer\b", r"\blose ?it\b", r"\bapi\b", r"\bzapier\b",
                    r"\bconnect(s|ed|ing)? (with|to) (apple|google|samsung|garmin|fitbit|strava|health|whoop|oura|other apps|my ?fitness)\b", r"\bthird[- ]party\b", r"\bfitness\+", r"\bactivity rings?\b|\bclose my rings\b|\bmove ring\b|\bexercise ring\b",
                    r"\bapple fitness\b", r"\bhealth data\b", r"\bgoogle health\b"]),
    },
    "social_community": {
        "strip": _c([r"\bmuscle groups?\b", r"\bgroups? of muscles?\b", r"\b(fair|its|their|my|our) share of\b", r"\bshare of\b", r"\b(gym|equipment|exercise) profiles?\b"]),
        "pats": _c([r"\bfriends?\b", r"\bsocial\w*", r"\b(news ?|activity |home |main |workout )?feed\b", r"\bshar(e|es|ed|ing)\b", r"\bcommunit(y|ies)\b", r"\bleader ?boards?\b", r"\bfollowers?\b", r"\bfollow(ing)? (my |your |other |each )?(friends|buddies|people|others|other|users|athletes)\b",
                    r"\bbudd(y|ies)\b", r"\bgym ?bros?\b", r"\bcompet(e|es|ing|ition|itions|itive)\b", r"\brank(s|ed|ing|ings)?\b", r"\bpost(s|ing|ed)? (my |a |your |our )?(workouts?|pics?|photos?|lifts?|prs?)\b", r"\bworkout partners?\b",
                    r"\bwith (my |your |our )?(friends|buddies|partner|wife|husband|girlfriend|boyfriend|gf|bf|brother|sister|son|daughter|dad|mom|family|homies|boys)\b", r"\bgroup (chat|workouts?|challenges?)\b|\bfriend group\b|\bgroups\b",
                    r"\bchallenges?\b", r"\bduels?\b", r"\bprofiles?\b", r"\b(like|comment)s? (on|and) \b", r"\bsee what (my |your |other )?(friends|others|people)\b", r"\binstagram\b|\bfacebook\b|\btiktok\b", r"\bsocial media\b", r"\bkudos\b",
                    r"\btiers?\b", r"\bleagues?\b", r"\bmultiplayer\b", r"\b(gamif\w+|gamey|game[- ]like)\b"]),
    },
    "coaching_human": {
        "strip": _c([r"\b(ai|a\.i\.|virtual|digital|built[- ]in|in[- ]app|pocket|hevy) (personal |fitness |strength )?(trainer|coach)\w*", r"\b(trainer|coach) (app|apps|workouts?|mode|feature|tab|plans?)\b"]),
        "pats": _c([r"\bcoach(es|ed|ing)?\b", r"\b(personal )?trainers?\b", r"\baccountab\w+", r"\bclients?\b", r"\bmentor\w*"]),
        "pats_cs": [re.compile(r"\bPTs?\b")],
    },
    "motivation_results": {
        "strip": _c([r"\bstronger app\b"]),
        "pats": _c([r"\bmotivat\w+", r"\bresults?\b", r"\bgain(s|z|ed|ing)?\b", r"\bstronger\b", r"\blost (\w+ ){0,3}(weight|lbs?|pounds?|kgs?|kilos?|fat|inches|stone)\b", r"\bweight ?loss\b", r"\blos(e|ing) weight\b", r"\bconsisten\w+", r"\bstreaks?\b",
                    r"\blife[- ]?chang\w+", r"\bchanged my life\b", r"\bgame[- ]?changer\b", r"\bkeeps? (me|you) (on track|going|accountable|motivated|coming back|consistent|focused|honest|organi[sz]ed|engaged|disciplined)\b", r"\bdisciplin\w+",
                    r"\bhabits?\b", r"\b(seeing|see|seen|noticed?|noticing) (real |great |amazing |huge |big |good |actual |visible )?(results|gains|improvements?|a difference|changes)\b", r"\btransform\w+", r"\bpush(es|ed|ing)? (me|myself|you)\b",
                    r"\b(gotten|getting|got|get|become|became|feel|feeling) (so much |much |way |a lot )?(stronger|bigger|fitter|leaner|healthier|better shape)\b", r"\bencourag\w+", r"\binspir\w+", r"\baddict\w+", r"\bbest shape\b",
                    r"\bconfiden\w+", r"\bmuscle (growth|mass|gain|building)\b", r"\b(reach|reached|reaching|hit|hitting|achiev\w+|crush\w*|smash\w*) (my |your |new |those |fitness )?(goals?|prs?|personal records?)\b", r"\bgoals?\b",
                    r"\bjourney\b", r"\bbuild(ing)? muscle\b", r"\bphysique\b", r"\bfun\b", r"\benjoy\w*", r"\bexcited\b", r"\bhooked\b"]),
    },
    "content_quality": {
        "pats": _c([r"\bclasses\b", r"\b(an?|the|each|every|per|fitness|workout|gym|group|live|video|yoga|spin|hiit) class\b", r"\binstructors?\b", r"\bvideo quality\b", r"\bmusic\b", r"\bvariety\b", r"\bplaylists?\b", r"\bworkout videos?\b", r"\bfollow[- ]along\b", r"\bguided (workouts?|sessions?|routines?)\b", r"\bcontent\b",
                    r"\bspotify\b", r"\baudio (cues?|coach\w*|guid\w+)\b", r"\bvoice (over|coach\w*|guid\w+|cues?)\b"]),
    },
    "customer_support": {
        "pats": _c([r"\b(customer|tech|technical|user|app) support\b", r"\bsupport (team|staff|was|is|were|are|responded|replied|got back|never|didn'?t|ticket|email|person|people|line|chat|rep|agent|has|have|said|told)\b",
                    r"\b(contact|contacted|contacting|emailed|email|emailing|messaged|message|messaging|wrote|write|writing|reached out|reach out|reaching out|called|asked)( to)? (the |their |app |customer |tech )?(support|devs?|developers?|team|them|company|customer service|creator|owner|makers?|help ?desk)\b",
                    r"\bcustomer (service|care|experience)\b", r"\b(no|zero|never (got|received|heard)|without|still no|not a single|didn'?t (get|receive)) (a |any )?(response|reply|answer|help|word)\b", r"\bnever (responded|replied|answered|got back|heard back)\b",
                    r"\b(responded|replied|answered|got back|reply|response|respond|responds)( to (me|my (email|message|question|review|feedback|request)))? (so |very |really |super |extremely |pretty )?(quick\w*|fast|promptly|immediately|right away|within|in (a|an|less|under|\d+)|the (same|next) day|same day)\b",
                    r"\b(quick|fast|prompt|speedy|immediate|rapid|slow) (to )?(response|reply|respond|replies|responses|fix|support)\b", r"\bresponsive (devs?|developers?|team|support|customer|creator)\b",
                    r"\b(devs?|developers?|team|support|creators?|owner|staff|company|they)( (is|are|was|were|has been|have been|seems?|actually|really|always|genuinely))? (so |very |super |really |extremely |incredibly |quite |pretty |always )?(responsive|helpful|attentive|receptive|unresponsive|unhelpful|rude|friendly|kind|amazing|awesome|great|fantastic|quick to)\b",
                    r"\b(devs?|developers?|team|creators?|owner|they)( actually| really| clearly| genuinely| truly| always)? (listen\w*|care\w*|respond\w*|repl\w+|fix\w+ (it|this|the|my)|helped|got back|reached out|took (my|the|our) feedback|implement\w+ (my|the|a|our))\b",
                    r"\bhelp (center|desk|centre)\b", r"\bfeedback\b", r"\btickets?\b", r"\bdiscord\b", r"\b(email|e-mail)(ed|ing)? (them|support|the (devs?|developers?|team|company|creator|owner)|back|me back|response|reply)\b", r"\b(sent|send|sending|wrote|write|writing) (them |the \w+ |support )?(an? |several |multiple |two |three |\d+ )?(emails?|e-mails?|messages?)\b", r"\b(emails?|e-mails?|messages?) (to|from) (support|the (devs?|developers?|team|company))\b", r"\bfaq\b", r"\bshout ?out to\b", r"\bkudos to\b", r"\b(solo|indie|one[- ]man|single|small) (dev|developer|team)\b"]),
    },
    "account_login": {
        "pats": _c([r"\blog ?in\b", r"\blog(ged|ging|s)? (me |you |back )?(in|out|on|into)\b(?! (to |into )?(a|the|my|your) (workout|exercise|set|session))", r"\baccounts?\b", r"\bsign(ed|ing|s)?[- ]?(in|up|out|on)\b", r"\bpassword\w*", r"\bregistration\b", r"\bregister(ed|ing)? (an? |my |for an? |with (my |an? )?)?(account|email|e-mail|profile)\b", r"\bverif(y|ication|ied)\b",
                    r"\buser ?name\b", r"\bapple id\b", r"\bcreate an? (account|profile|login)\b", r"\blocked out\b", r"\bauthenticat\w+", r"\b(google|facebook|apple) (sign|log)\w*", r"\bcredentials\b", r"\bsso\b"]),
    },
    "performance_battery": {
        "pats": _c([r"\bslow(er|ed|s|ing|est)?\b", r"\b(runs?|loads?|opens?|works?|responds?|syncs?) (so |very |really |too |extremely )?slowly\b", r"\blag(s|gy|ging|ged)?\b", r"\bbattery\b", r"\bloading (screen|time|times|circle|icon|wheel|forever|spinner)\b", r"\b(load|loads|loaded|loading) (so |very |really |too |super |extremely )?(slow\w*|fast|quick\w*|instantly)\b",
                    r"\b(slow|forever|ages|long|time|seconds|minutes) to (load|open|start|launch|save|sync)\b", r"\b(keeps?|kept|just|still|constantly|always|endless\w*|infinite\w*) loading\b", r"\btakes? (forever|ages|too long|so long|a long time|a while|several|\d+ (seconds|minutes))\b",
                    r"\bunresponsive\b", r"\bdrain\w*", r"\boverheat\w*", r"\bstutter\w*", r"\bsluggish\b", r"\btakes? up (a lot of |too much |so much |lots of |tons of )?(space|storage|memory)\b", r"\bsnappy\b", r"\bperformance (issues?|problems?)\b",
                    r"\b(poorly|badly|well|not|better|needs?) optimi[sz]\w+", r"\boptimi[sz](ed|ation) (app|for (android|ios|iphone|tablet|ipad|pixel|samsung)|performance)\b", r"\bload times?\b", r"\b(storage|memory|ram) (usage|hog|leak|issues?|problems?|consumption)\b", r"\buses? (up )?(too much|a lot of|so much|all the|all my) (storage|memory|ram|data|battery)\b", r"\b(consum\w+|eat\w*|hog\w*) (all |so much |too much |a lot of )?(the |my )?(memory|ram|battery|storage|data)\b", r"\bhangs?\b", r"\bjanky?\b", r"\bbuffering\b"]),
    },
    "feature_requests": {
        "strip": _c([r"\b(all|everything|what|exactly what|anything|just what|all that|the only (thing|app)|features?|tools?|things?|options?|info\w*|data) (that )?(i|you|u|one|we|anyone|a lifter|someone)( could| would| will| might| may| ever| really| actually| possibly)* (need|want)(s|ed)?\b",
                     r"\b(don'?t|do not|didn'?t|won'?t|never|no|without) (even )?need(ing|ed|s)?\b", r"\bno need\b", r"\b(i|you|we) need(ed)? (to (go|get|be|do|work|lift|train|hit|lose|gain|start|stay|keep|know|see|track)|it|this|that)\b"]),
        "pats": _c([r"\bwish(es|ed|ing)?\b", r"\b(please|pls|plz) (add|include|make|bring|consider|allow|let|give|implement|enable|put|create|change|update|fix|support|have)\b", r"\bwould be (so |very |really |super |even )?(nice|great|good|cool|awesome|amazing|helpful|perfect|better|ideal|useful|neat|handy|lovely|fantastic)\b",
                    r"\b(would|i'?d|id) (really |absolutely |also |definitely )?(love|like|appreciate|prefer) (to (see|have|be able)|it if|an?\b|the (option|ability)|some|more|if)\b", r"\bneeds? (an?|to (add|have|be able|include|let|allow|support|show|give|offer|improve|make|fix|work|be)|more|better|some|the ability|the option|work|improvement|improving|fixing|updating)\b",
                    r"\bmissing\b", r"\black(s|ing)?\b", r"\b(should|could|must|ought to) (add|have|be able|include|allow|let|support|offer|make|give|show|consider|implement|provide|bring|at least)\b", r"\bhop(e|ing|efully) (you|they|to see|for|the devs?|the developers?|the team|this|it|that|in the future|future)\b",
                    r"\bfeature requests?\b", r"\b(can|could|will|would) you (please |guys |all )?(add|make|include|allow|implement|bring|fix|consider|enable|put)\b", r"\bif (only )?(it|there|the app|this app) (just |only |also )?(had|could|was|were|would|did|let|allowed|offered|included|supported)\b", r"\bif (you|they|the devs?|the developers?) (could|would|can) (just |please |only |also )?(add|make|include|fix|allow|implement|bring|let|give|put|change)\b",
                    r"\b(my |the |one |an? )?(only|one|main|biggest|single|small|minor) (thing|complaint|issue|problem|downside|gripe|suggestion|request|wish|criticism|drawback|con|negative|improvement|flaw|critique|feedback|nitpick|qualm)\b",
                    r"\b(my|one|a|an|only|few|some|couple|couple of|two|three|quick|small|minor) (small |minor |quick |little |more |other )?suggestions?\b", r"\bsuggest (adding|you add|to add|that you|they add|an? )\b", r"\bbetter (if|with)\b", r"\broom for improvement\b",
                    r"\b(no|not an|isn'?t an|without an?) (option|way|ability|setting|feature|function|possibility)\b", r"\b(doesn'?t|does not|don'?t|do not|didn'?t) (have|let|allow|support|offer|include|provide|give|show)\b", r"\b(there'?s|there is|there are|theres) no\b",
                    r"\bnot support(ed|ing)?\b", r"\b(unable|not able|not possible|impossible|no way) to (add|edit|change|create|reorder|delete|see|view|customi[sz]e|adjust|set|track|log|record|remove|switch|move|copy|share|export|import)\b",
                    r"\b(can'?t|cannot|can not|couldn'?t) (even )?(add|edit|change|create|reorder|customi[sz]e|see|view|adjust|set|track|log|record|remove|switch|move|copy|share|export|import|delete|find|choose|select|modify|rename|swap|replace|duplicate|pause|skip)\b",
                    r"\b(add|adding|bring|include|implement) (a|an|the|some|more|back) .{0,40}\b(option|feature|ability|setting|function|mode|support)\b", r"\bfuture updates?\b", r"\blooking forward to\b", r"\b(add|have|having|wish|need|needs|want|give|like|love|missing|lack\w*|no|without)\b.{0,25}\b(option|ability|feature) to\b",
                    r"\b(would|could|can) be (improved|better)\b", r"\b(want|wanted|wanting|like) to be able to\b", r"\b(i|we) (really |just |only |also |still |do )?(want|need) (an?|the|to be able|more|some|better)\b", r"\bit'?d be (nice|great|good|cool|awesome|helpful|better|useful)\b",
                    r"\bimprovements?\b", r"\b(isn'?t|is not|aren'?t|are not|not) (available|included|possible|supported|an option)\b"]),
    },
    "updates_redesign": {
        "strip": _c([r"\bchanged my life\b", r"\blife[- ]?chang\w+", r"\bgame[- ]?changer\b"]),
        "pats": _c([r"\bupdat(e|es|ed|ing)\b", r"\b(new|latest|recent|newest|current|last|old|older|previous|earlier|prior) (version|release|build|ui|design|layout|look|interface|app)\b", r"\bre-?design\w*", r"\b(they|you|devs?|developers?|app|it|update|version|ui|interface|layout|design|everything|things|something|that|this|which|who|have|has|had|got|recently|suddenly|completely|just|now|been|was|were) changed\b",
                    r"\b(changes?|changing) (to|in|of|with) (the|this|your|their)\b", r"\b(recent|latest|new|these|the|those|all the|constant|unnecessary|ui|design) changes\b", r"\bwhy (did|would|do|have|has) (you|they|u|the devs?|the developers?) (change|remove|get rid|take|move|make|mess|ruin)\w*",
                    r"\b(bring|put|change|go|went|going|roll|revert|switch|give|take|want|get|come|came) (it |them |us |me |the \w+ |this |that )?back\b", r"\bused to (be|work|have|love|like|let|show|allow|do|give|use|get|enjoy|recommend|think)\b",
                    r"\b(since|after|with|before|until|in|from|following) (the|this|that|a|an|your|their|its|every|each) (last|latest|recent|new|newest|most recent|previous|past|big|major)? ?(update|version|release|redesign|upgrade|patch)s?\b",
                    r"\boverhaul\w*", r"\brevamp\w*", r"\brevert\w*", r"\broll(ed|ing)? ?back\w*", r"\bdowngrad\w+", r"\bversion \d", r"\bv\d+(\.\d+)+\b", r"\bios ?\d\d\b", r"\bandroid \d\d\b", r"\bliquid glass\b", r"\bruin(ed|s|ing)?\b",
                    r"\bworse (since|after|with (each|every|the)|than (before|it (was|used)|the (old|previous|last))|and worse|now|every)\b", r"\b(got|gotten|getting|gets|become|became|made (it|things|the app)) (so much |much |way |even |far |a lot |progressively )?worse\b", r"\b(downhill|declin\w+|deteriorat\w+)\b", r"\bkeeps? (getting|updating|changing|improving|adding)\b", r"\b(constantly|always|regularly|frequently|continuously|continually) (updat\w+|improv\w+|adding|evolving)\b", r"\bremov(ed|ing|al) (the|a|an|this|that|my|feature|features|it)\b",
                    r"\btook (away|out)\b|\btaken (away|out)\b|\bgot rid of\b|\bno longer\b|\banymore\b", r"\bnew features?\b", r"\b(years?|months?|long time|while) (ago|now)\b.{0,60}\b(was|were|used)\b"]),
    },
    "offline": {
        "pats": _c([r"\boffline\b", r"\b(no|without|w/o|lack of|poor|bad|spotty|weak|limited|zero|losing|lose|lost) (an? |any |the |my )?(internet|wifi|wi-fi|signal|service|connection|reception|cell\w*|data connection|network|connectivity|coverage)\b",
                    r"\binternet connection\b", r"\bairplane mode\b", r"\brequir(es|ed|ing) (an? |the )?(internet|connection|wifi|wi-fi|network|data|online)\b", r"\b(need|needs|needed) (an? |the |to be )?(internet|connection|wifi|wi-fi|online|connected)\b", r"\bbasement\b",
                    r"\bwork(s|ed|ing)? (without|with no) (internet|wifi|wi-fi|connection|signal|service|data)\b", r"\bserver(s)? (is|are|was|were|down|error|issue|problem)\w*", r"\bconnection (error|issue|problem|lost|failed)s?\b", r"\bno service\b"]),
    },
    "timers_tools": {
        "strip": _c([r"\bfit ?notes\b", r"\b(apple |iphone |phone |my |the |a )notes app\b", r"\bnotes app\b"]),
        "pats": _c([r"\b(rest|workout|countdown|interval|set|exercise|stop) ?timers?\b", r"\btimers?\b", r"\bplate (calc\w*|math|loading|loader)\b", r"\bplates? (calculator|needed|to (load|put|use))\b|\bwhich plates\b|\bwhat plates\b", r"\bsuper ?sets?\b|\bsuper-sets?\b",
                    r"\bwarm[- ]?ups?\b", r"\b(rpe|rir)\b", r"\bdrop ?sets?\b", r"\bstopwatch\b", r"\brest (time|times|period|periods|interval|intervals|countdown|between|clock|alarm|notification|duration)s?\b", r"\bcalculators?\b",
                    r"\b(add|adding|write|leave|take|taking|make|making|keep|keeping|exercise|workout|set|session|per[- ]exercise|my|your|quick|personal) notes?\b", r"\bnotes? (for|on|per|to|about|in|section|field|feature) ?(each|every|an?|the|my|individual)? ?(exercise|set|workout|session|lift|day|movement)?s?\b",
                    r"\bcircuits?\b", r"\bintervals?\b|\bemom\b|\bamrap\b|\btabata\b|\bhiit\b", r"\btempo\b", r"\blive activit(y|ies)\b", r"\bdynamic island\b", r"\block ?screen\b", r"\bgiant sets?\b", r"\bfailure sets?\b|\bto failure\b", r"\bset types?\b",
                    r"\b(bar|barbell) weight\b", r"\bweight (increments?|conversion|converter)\b", r"\b(kg|lbs?) (conversion|converter|toggle)\b", r"\bbeep\w*|\balarm\b|\bvibrat\w+|\bhaptic\w*", r"\bauto[- ]?(start|rest|timer)\w*"]),
    },
    "nutrition": {
        "strip": _c([r"\bmacro ?factor\w*"]),
        "pats": _c([r"\bmeals?\b", r"\bcalori(e|es|c)\b", r"\bmacros?\b", r"\bdiet(s|ing|ary)?\b", r"\bnutrition\w*", r"\bfoods?\b", r"\bprotein\b", r"\brecipes?\b", r"\bfasting\b", r"\bwater (intake|tracking|tracker|log)\b", r"\bkcal\b", r"\bcarbs?\b",
                    r"\bsupplements?\b|\bcreatine\b", r"\beating\b", r"\bhydration\b"]),
    },
    "beginners": {
        "pats": _c([r"\bbeginners?\b", r"\bnew to (the gym|lifting|working out|weight ?lifting|fitness|strength training|weights|this|gym|training|exercise|exercising|bodybuilding|all this|the fitness|weight training|resistance)\b", r"\bjust start(ed|ing) (\w+ ){0,2}(lifting|working out|the gym|gym|training|exercising|weights|my (fitness|gym|lifting) journey|going to the gym|weight ?lifting|out)\b",
                    r"\bnewb(ie|ies|s)?\b|\bnoobs?\b|\bnovices?\b|\brookies?\b", r"\bfirst[- ]time\w*\b", r"\bnever (lifted|been to|worked out|gone to|used a gym|stepped|touched|trained|really)\b", r"\b(getting|get|got|gotten) (back )?into (the gym|lifting|fitness|shape|working out|weight ?lifting|weights|training|strength|exercise|exercising|bodybuilding)\b",
                    r"\bstarting out\b", r"\bgym anxiety\b", r"\bintimidat\w+", r"\bno idea (what|how|where)\b", r"\b(don'?t|didn'?t|did not|do not) know (what|how|where) (to|i)\b", r"\b(fitness|gym|lifting|weight ?lifting|health|strength) journey\b",
                    r"\b(just|recently|only|i|i'?ve|since i|when i|i have|have|who|since|after|before|and|am|i'?m|was|been) (just |recently |only |first )?start(ed|ing) (going to the gym|lifting|working out|my (fitness|gym|lifting)|the gym|weight ?lifting|strength training|training)\b", r"\b(a|an) (complete |total |absolute |gym |relative )?(beginner|newbie|novice|rookie)\b",
                    r"\b(first|1st) (app|tracker|gym app|workout app|fitness app)\b", r"\bback (in|to|at) the gym\b", r"\b(learn|learning|learned|learnt|teach|teaches|taught) (how|to|the|me|you|proper|about)\b"]),
    },
}
THEME_NAMES = list(THEMES.keys())


def tag_themes(text):
    """Return the set of theme names whose patterns match the text."""
    out = set()
    if not text:
        return out
    for name, spec in THEMES.items():
        t = text
        for s in spec.get("strip", []):
            t = s.sub(" ", t)
        hit = any(p.search(t) for p in spec["pats"])
        if not hit and "pats_cs" in spec:
            hit = any(p.search(t) for p in spec["pats_cs"])
        if hit:
            out.add(name)
    return out


def theme_match_span(text, theme):
    """First matching span (for validation print-outs)."""
    spec = THEMES[theme]
    t = text
    for s in spec.get("strip", []):
        t = s.sub(lambda m: " " * len(m.group(0)), t)
    for p in spec["pats"] + spec.get("pats_cs", []):
        m = p.search(t)
        if m:
            return m.start(), m.end()
    return None


# ---------------------------------------------------------------------------
# Feature catalogue for "most requested features".  A feature counts as
# REQUESTED in a review when its pattern occurs in a sentence that also holds
# a request / gap cue (the feature_requests theme patterns).
# ---------------------------------------------------------------------------
FEATURES = {
    "watch_app (Apple Watch / Wear OS / other watch)": r"\bapple ?watch\w*|\bwatch ?os\b|\bwear ?os\b|\bgalaxy watch\w*|\bpixel watch\w*|\bsmart ?watch\w*|\bwatch (app|version|support|integration|companion|sync)\b|\bgarmin\b|\bfitbit\b|\bwhoop\b|\bamazfit\b|\b(on|from|for|with|to) (my|the|a|your) watch\b",
    "health_platform_sync (Apple Health, Health Connect, Google Fit, Strava)": r"\bapple health\b|\bhealth ?kit\b|\bhealth ?connect\b|\bgoogle fit\b|\bsamsung health\b|\bstrava\b|\bhealth app\b|\bmy ?fitness ?pal\b|\bmfp\b",
    "export_backup": r"\bexport(s|ed|ing|able)?\b|\bcsv\b|\bback(ed|ing)?[- ]?ups?\b|\bspreadsheets?\b|\bexcel\b|\bcloud (sync|save|backup|storage)\b|\bdownload (my|your|all) data\b",
    "import_from_other_app": r"\bimport(s|ed|ing|er|able)?\b|\btransfer\w*|\bmigrat\w*",
    "supersets_circuits_dropsets": r"\bsuper[- ]?sets?\b|\bcircuits?\b|\bgiant sets?\b|\bdrop[- ]?sets?\b|\btri[- ]?sets?\b|\bmyo[- ]?reps?\b|\brest[- ]pause\b",
    "rest_timer": r"\brest timers?\b|\btimers?\b|\brest (time|period|interval|countdown)s?\b|\bstopwatch\b",
    "plate_calculator": r"\bplate (calc\w*|math|loading)\b|\bplates\b|\bbar(bell)? weight\b",
    "warmup_sets": r"\bwarm[- ]?ups?\b",
    "rpe_rir": r"\b(rpe|rir)\b|\breps in reserve\b|\bto failure\b",
    "custom_or_more_exercises": r"\bcustom exercises?\b|\b(add|adding|create|creating|make) (my own |your own |own |new |custom |an? )?(exercises?|movements?)\b|\bmore exercises\b|\bexercises? (isn'?t|aren'?t|is not|are not|not) (listed|there|available|included|in)\b|\bmissing exercises?\b|\bexercise (library|database|list)\b|\b(rename|renaming|edit|editing) (an? |the )?exercises?\b",
    "exercise_videos_instructions": r"\bvideos?\b|\banimat\w+|\bgifs?\b|\bdemonstrat\w+|\binstructions?\b|\btutorials?\b|\b(images?|pictures?|photos?|illustrations?)\b|\bform (tips|guides?|cues?)\b",
    "programs_templates_library": r"\bprograms?\b|\bpre[- ]?(made|built|set)\b|\btemplates?\b|\bworkout plans?\b|\broutines? (library|from|by)\b|\b5/3/1\b|\b531\b|\bgzcl\w*|\bnsuns\b|\bppl\b",
    "auto_progression_suggestions": r"\bauto(matic|matically)?[- ]?(progress\w*|increas\w*|increment\w*|adjust\w*|regulat\w*)\b|\bprogressive overload\b|\b(suggest|recommend)\w* (weights?|reps|increas\w*)\b|\bdeload\w*|\bprogression (scheme|rule|system|logic|setting)s?\b|\bdouble progression\b|\b(weight|rep) (targets?|goals?|ranges?)\b|\brep ranges?\b",
    "ai_coach_or_generated_workouts": r"\b(ai|a\.i\.)\b|\bchat ?gpt\b|\bgenerat\w+|\bpersonali[sz]ed (plan|program|workout|routine)s?\b",
    "charts_stats_analytics": r"\bgraphs?\b|\bcharts?\b|\bstat(s|istics)\b|\banalytics\b|\b1 ?rm\b|\bone rep max\b|\bvolume\b|\bprs?\b|\bpersonal records?\b|\b(progress|history) (tracking|view|page|screen|tab)\b|\bmuscle (heat ?map|distribution|split)\b|\bsets per (muscle|week)\b|\bweekly (summary|report|volume)\b",
    "body_weight_measurements_photos": r"\bbody ?(weight|fat|measurements?)\b|\bmeasurements\b|\bprogress (photos?|pics?|pictures?)\b|\bweigh[- ]?ins?\b|\bbmi\b",
    "calendar_scheduling_reminders": r"\bcalendar\b|\bschedul\w+|\bremind\w+|\bnotifications?\b|\bplan(ning)? (my|the|your) week\b|\bweekly (plan|schedule)\b",
    "cardio_tracking": r"\bcardio\b|\brunning\b|\btreadmill\b|\bruns?\b|\bcycling\b|\bbike\b|\belliptical\b|\bstair ?master\b|\bswim\w*|\bdistance\b|\bgps\b|\bwalk(s|ing)?\b|\browing\b|\bsteps\b",
    "mobility_yoga_stretching_calisthenics": r"\bstretch\w*|\byoga\b|\bmobility\b|\bpilates\b|\bcalisthenics\b|\bbody ?weight exercises?\b|\bhiit\b|\bcrossfit\b|\bwods?\b",
    "nutrition_tracking": r"\bcalori\w+|\bmacros?\b|\bnutrition\w*|\bmeals?\b|\bfood\b|\bdiet\w*|\bprotein\b|\bwater (intake|tracking)\b",
    "social_sharing_friends": r"\bfriends?\b|\bshar(e|ing)\b|\bsocial\b|\bleader ?boards?\b|\bfeed\b|\bcompet\w+|\bgroup (chat|workouts?|challenges?)\b|\bchallenges?\b|\bworkout (partner|buddy)\b",
    "privacy_or_turn_off_social": r"\bprivate\b|\bprivacy\b|\b(turn|switch|toggle) off (the )?(social|feed|sharing)\b|\bhide (my|the) (profile|workouts?|feed)\b|\bwithout (the )?social\b",
    "dark_mode_themes_customisation": r"\bdark (mode|theme)\b|\blight (mode|theme)\b|\bthemes?\b|\bcolou?rs?\b|\bamoled\b|\b(app )?icons?\b|\bfonts?\b",
    "widgets_lockscreen_live_activity": r"\bwidgets?\b|\blive activit(y|ies)\b|\bdynamic island\b|\block ?screen\b|\balways[- ]on\b|\bnotification (bar|shade|controls?)\b",
    "tablet_landscape_web_desktop": r"\bipad\b|\btablets?\b|\blandscape\b|\bweb (app|version|site|interface|portal|client)\b|\bwebsite\b|\bdesktop\b|\bbrowser\b|\b(on|from|for) (a |my |the )?(pc|mac|computer|laptop)\b|\bmac ?os\b",
    "units_kg_lb": r"\bkgs?\b|\blbs?\b|\bkilo(gram)?s?\b|\bpounds\b|\bmetric\b|\bimperial\b|\bunits?\b",
    "notes_per_exercise_or_set": r"\bnotes?\b|\bcomments?\b|\bjournal\w*",
    "reorder_edit_workouts": r"\bre-?order\w*|\brearrang\w+|\bdrag\w*|\b(edit|editing|change|changing|modify|modifying) (past|previous|completed|old|finished|logged|a|the|my) (workouts?|routines?|sessions?|sets?|exercises?|logs?|entries)\b|\bswap\w*|\breplace (an? |the )?exercises?\b|\bduplicate\b|\bcopy\b|\bundo\b",
    "folders_search_organisation": r"\bfolders?\b|\borgani[sz]\w+|\bcategor(y|ies|ize|ise)\b|\btags?\b|\bsearch\w*|\bfilter\w*|\bsort (by|order|options?)\b|\bsort(ing|ed|able)\b|\bfavou?rites?\b|\barchive\b",
    "equipment_variants_unilateral": r"\bunilateral\b|\b(per|each) (side|arm|leg|hand)\b|\bsingle[- ](arm|leg)\b|\bleft (and|/|&) right\b|\bassisted\b|\bweighted\b|\b(resistance )?bands?\b|\bmachines?\b|\bcables?\b|\bequipment\b|\bdumbbells? (weight|total|each)\b|\bkettlebells?\b|\bsmith\b|\bhome gym\b",
    "timed_or_duration_exercises": r"\bduration\b|\btimed\b|\btime[- ]based\b|\bisometric\w*|\bplanks?\b|\bholds?\b|\bseconds\b|\bemom\b|\bamrap\b|\btabata\b|\bintervals?\b",
    "offline_mode": r"\boffline\b|\bwithout (internet|wifi|wi-fi|connection|signal|service)\b|\bno (internet|wifi|wi-fi|signal|service)\b",
    "languages_localisation": r"\blanguages?\b|\bspanish\b|\bgerman\b|\bfrench\b|\bportuguese\b|\bitalian\b|\btranslat\w+|\benglish\b",
    "multi_user_coach_trainer_mode": r"\bmultiple (users|profiles|accounts|people)\b|\bclients?\b|\b(share|sharing|send|sending) .{0,25}\b(with|to) (my |a |the |your )?(trainer|coach|pt|clients?)\b|\b(trainer|coach) (mode|account|version|portal|dashboard)\b|\bfamily (plan|sharing|share)\b|\b(second|another|other) (user|profile|person)\b",
    "lifetime_or_one_time_purchase": r"\blifetime\b|\bone[- ]time\b|\b(buy|pay|purchase) (it )?(once|outright)\b|\bsingle (payment|purchase)\b",
    "cheaper_or_more_free_features": r"\bfree\b|\bcheap(er)?\b|\bprice\w*\b|\bsubscri\w+|\bpay ?wall\w*|\bpremium\b|\bpaid\b",
    "sound_haptics_voice": r"\bsounds?\b|\bhaptic\w*|\bvibrat\w+|\bvoice\b|\baudio\b|\bannounce\w*|\bbeep\w*|\balarm\b|\bvolume (control|setting)\b",
    "music_controls": r"\bmusic\b|\bspotify\b|\bapple music\b|\bpodcasts?\b|\bplaylist\b",
    "no_account_or_easier_login": r"\bwithout (an |creating an? |making an? )?account\b|\bno account\b|\bsign[- ]?up\b|\bguest\b|\blog ?in with\b|\b(google|apple) (sign|log)\w*",
    "accessibility_text_size": r"\bfont size\b|\b(bigger|larger|small|tiny) (text|font|buttons?|numbers)\b|\baccessib\w+|\bvoice ?over\b|\bleft[- ]handed\b|\bhard to (read|see)\b",
    "bodyweight_or_assisted_load_handling": r"\bbody ?weight\b|\bbw\b|\bpull[- ]?ups?\b|\bdips\b|\bpush[- ]?ups?\b|\bchin[- ]?ups?\b",
    "previous_performance_visible_while_logging": r"\b(previous|last|past|prior) (workouts?|sessions?|sets?|weights?|lifts?|numbers|time|performance|reps|values|entries)\b|\bwhat i (did|lifted|used) last\b|\bhistory (of|for) (each|an|the) exercise\b|\bauto[- ]?fill\w*|\bpre[- ]?fill\w*|\bpre[- ]?populat\w+",
}
FEATURE_RX = {k: re.compile(v, re.I) for k, v in FEATURES.items()}
SENT_SPLIT = re.compile(r"(?<=[.!?\n])\s+|\n+")


def request_sentences(text):
    """Sentences of a review that hold a request / gap cue."""
    out = []
    spec = THEMES["feature_requests"]
    for sent in SENT_SPLIT.split(text or ""):
        s = sent
        for st in spec.get("strip", []):
            s = st.sub(" ", s)
        if any(p.search(s) for p in spec["pats"]):
            out.append(sent)
    return out


def requested_features(text):
    feats = set()
    for sent in request_sentences(text):
        for k, rx in FEATURE_RX.items():
            if rx.search(sent):
                feats.add(k)
    return feats


# ---------------------------------------------------------------------------
# Competitor dictionary.  key = canonical name; value = (regex, flags).  Names
# that are ordinary English words (Strong, Stronger, Symmetry, Ladder, Future,
# Caliber, Push, Train) are matched only in app-like contexts.
# ---------------------------------------------------------------------------
_APPCTX = r"(?:app|apps|tracker|workout tracker|gym log|premium|pro)"
COMPETITORS = {
    # the 17 apps of this job
    "Strong": (r"(?<![A-Za-z])(?:the )?[Ss]trong(?: [Aa]pp| [Ww]orkout [Tt]racker)\b(?! ?[Ll]ifts)|\b(?:from|to|than|like|with|and|or|vs\.?|versus|used|use|using|tried|try|trying|of|on|in|between|over|against|at|by|beats?|replace[ds]?|replacing|left|ditched|ditching|leaving|deleted|uninstalled|prefer|preferred|recommend|love|loved|miss|missed|compared to|coming from|came from|switched from|switch from|switching from|moved from|converted from|back to|import(?:ed)? (?:my (?:data|workouts|history) )?from|export(?:ed)? from) Strong\b(?![ -]?(?:[Ll]ifts|[Ee]r\b|5x5|[a-z]))|\bStrong(?:'s|’s)\b|\bStrong (?:is|was|has|had|does|did|doesn'?t|didn'?t|user|users|import|export|and Hevy|or Hevy|but|for years|for \d+|since|charges|costs?|wants|only|just|also|to Hevy|→|->|>)\b", 0),
    "Hevy": (r"\bhev(?:y|ey|ie)\b(?! ?coach)|\bheavy app\b", re.I),
    "JEFIT": (r"\bje ?fit\b|\bjeffit\b", re.I),
    "Liftoff": (r"\blift ?off\b(?! (?:the|my|your|a|of))", re.I),
    "Lyfta": (r"\blyfta\b", re.I),
    "RepCount": (r"\bRep ?Count\b|\brepcount\b", 0),
    "Setgraph": (r"\bset ?graph\b", re.I),
    "Boostcamp": (r"\bboost ?camp\b", re.I),
    "StrongLifts 5x5": (r"\bstrong ?lifts?\b|\bSL ?5x5\b|\bSL5x5\b", re.I),
    "FitNotes": (r"\bfit ?notes\b", re.I),
    "Symmetry": (r"\bSymmetry(?: app)?\b(?= (?:app|is|was|has|does|and|or|to|but|for|did|because)\b)|\b(?:from|to|than|like|with|and|or|vs\.?|tried|use|used|using|try) Symmetry\b|\bsymmetry app\b", 0),
    "Alpha Progression": (r"\balpha ?progression\b", re.I),
    "StrengthLog": (r"\bstrength ?log\b(?!g)", re.I),
    "MacroFactor Workouts": (r"\bmacro ?factor workouts?\b|\bMF workouts?\b|\bMFW\b", re.I),
    "Gym WP": (r"\bgym ?wp\b", re.I),
    "Stronger": (r"\bStronger app\b|\b(?:from|to|than|like|tried|use|used|using|try) Stronger\b(?= (?:app|and|or|but|because|to|for|is|was)\b|[.,;!]|$)", 0),
    # other trackers, planners and substitutes named by reviewers
    "MacroFactor (nutrition app)": (r"\bmacro ?factor\b(?! workouts?)", re.I),
    "Fitbod": (r"\bfit ?bod\b", re.I),
    "Gravl": (r"\bgravl\b", re.I),
    "Liftosaur": (r"\bliftosaur\b", re.I),
    "LiftLog": (r"\blift ?log\b", re.I),
    "Liftin'": (r"\bliftin'?(?= (?:app|is|was|and|or|to)\b)|\bLiftin'", 0),
    "Caliber": (r"\bCaliber(?: app| Strength)?\b(?= (?:app|is|was|has|and|or|to|but|for|strength)\b|[.,;!]|$)", 0),
    "Ladder": (r"\bLadder app\b|\b(?:from|to|than|like|tried|use|used|using|try) Ladder\b", 0),
    "RP Hypertrophy": (r"\bRP (?:hypertrophy|app|strength)\b|\brenaissance periodization\b|\bRP's\b|\b(?:the )?RP (?:hypertrophy )?app\b", re.I),
    "Dr. Muscle": (r"\bdr\.? ?muscle\b", re.I),
    "Evolve AI": (r"\bevolve ?ai\b|\bEvolve app\b", re.I),
    "Juggernaut AI": (r"\bjuggernaut ?ai\b|\bJuggernautAI\b", re.I),
    "Fitness AI": (r"\bfitness ?ai\b", re.I),
    "MyFitnessPal": (r"\bmy ?fitness ?pal\b|\bmfp\b", re.I),
    "Strava": (r"\bstrava\b", re.I),
    "Nike Training Club": (r"\bnike (training|run|training club|app)\b|\bntc\b", re.I),
    "Peloton": (r"\bpeloton\b", re.I),
    "Apple Fitness / Fitness+": (r"\bapple fitness\b|\bfitness\+", re.I),
    "Planet Fitness app": (r"\bplanet fitness\b", re.I),
    "Gymshark Training": (r"\bgymshark\b", re.I),
    "Muscle Booster": (r"\bmuscle ?booster\b", re.I),
    "BetterMe": (r"\bbetter ?me\b", re.I),
    "Freeletics": (r"\bfreeletics\b", re.I),
    "Sweat": (r"\bSweat app\b|\bSWEAT\b", 0),
    "Centr": (r"\bcentr\b", re.I),
    "Future": (r"\bFuture app\b", 0),
    "Trainerize": (r"\btrainerize\b|\btrue ?coach\b|\beverfit\b", re.I),
    "Bodybuilding.com / BodySpace": (r"\bbodybuilding\.com\b|\bbody ?space\b", re.I),
    "Fitocracy": (r"\bfitocracy\b", re.I),
    "Gymaholic": (r"\bgymaholic\b", re.I),
    "GymBook": (r"\bgym ?book\b", re.I),
    "HeavySet": (r"\bheavy ?set\b", re.I),
    "Gym Streak": (r"\bgym ?streak\b", re.I),
    "SmartGym": (r"\bsmart ?gym\b", re.I),
    "Motra": (r"\bmotra\b", re.I),
    "Train Fitness": (r"\bTrain (?:Fitness|app)\b", 0),
    "FitHero": (r"\bfit ?hero\b", re.I),
    "GymUp": (r"\bgym ?up\b", re.I),
    "Pumped": (r"\bPumped app\b", 0),
    "Progression (app)": (r"\bProgression app\b", 0),
    "Simple Workout Log": (r"\bsimple workout log\b", re.I),
    "Fitness Point": (r"\bfitness point\b", re.I),
    "Daily Strength": (r"\bdaily strength\b", re.I),
    "Gym Geek / Workout Planner (other)": (r"\bgym ?geek\b", re.I),
    "Gymverse": (r"\bgymverse\b", re.I),
    "Tonal": (r"\btonal\b", re.I),
    "Garmin Connect": (r"\bgarmin connect\b", re.I),
    "Samsung Health": (r"\bsamsung health\b", re.I),
    "Google Fit": (r"\bgoogle fit\b", re.I),
    "Notes app / notebook / paper": (r"\bnotes app\b|\b(apple|iphone|ios|phone|my phone'?s?|samsung|google) notes\b|\b(in|on|using|used|use) (my|the) notes\b(?! (for|on|per|to|about|section|field|feature|tab|box))|\bnote ?pad\b|\bnote ?books?\b|\bpen (and|&|n) paper\b|\bpaper (and|&) pen\b|\bon paper\b|\bpaper (log|journal|notebook)\b|\bgoogle keep\b|\bwriting (it|them|everything|things|my workouts) down\b", re.I),
    "Spreadsheet (Excel / Google Sheets)": (r"\bspread ?sheets?\b|\bgoogle sheets\b|\bexcel\b(?! (at|in|ling|led|lent))", re.I),
    "ChatGPT / AI chatbot": (r"\bchat ?gpt\b|\bclaude\b|\bgemini\b|\bgrok\b|\bcopilot\b", re.I),
}
COMP_RX = {k: re.compile(v[0], v[1]) for k, v in COMPETITORS.items()}
# names that are also everyday words in other contexts: count only when not the app under review
SELF_ALIASES = {
    "MacroFactor Workouts": {"MacroFactor Workouts"},
}

# Direction cues, evaluated in a +-70 character window around the competitor name.
#   switched_from       explicit: the reviewer used / left the competitor and came to the reviewed app
#   prefers_reviewed    comparison only: reviewed app called better than the competitor
#   switched_to         explicit: the reviewer left (or is leaving) the reviewed app for the competitor
#   prefers_competitor  comparison only: competitor called better, or held up as having a feature
#   mixed               cues for both sides;   unclear  no cue (plain mention)
# Guard: a "switched_to" cue inside a 4-5 star review is downgraded to "unclear" - in happy reviews it is
# usually part of the reviewer's app history ("then I moved to X, but ... now I use this").
# Hand check of 44 random directional hits after tuning: 40 right (see notes 14, Method).
_X = "{X}"
FROM_SWITCH = [
    r"(switch|chang|mov|migrat|transfer|transition|convert|jump|upgrad|c[ao]m)\w* (over |here |to this |to \w+ |my \w+ |everything |all my \w+ )*from (the |using )?{X}",
    r"(coming|came|come|moved|moving|migrated|converted|switched|transferred) (over )?from (the )?{X}",
    r"(?<!have )(?<!ve )(?<!just )(used|using) {X} (for (years|months|a (while|long time|year|month|couple|few)|\d+|over|about|almost|several|many|the (last|past)|so long|ages)|before|previously|prior|until|but (switched|moved|changed|now|then)|and (then |now )?(switched|moved|found|tried|changed))",
    r"(used to use|previously used|was using|had been using|have been using|been using|was on|was a|were using|long[- ]?time|former|ex[- ]|years? (of|with|on|using)) (the )?{X}",
    r"(left|leaving|ditch\w*|dump\w*|drop\w*|abandon\w*|replac\w*|delet\w*|uninstall\w*|cancel\w*|quit|stopped using|(?:i'?m|am|i was|was) done with|gave up on|moved away from|switched away from|goodbye|bye) (my |the |from )?{X}",
    r"{X} (was|is|got|became|has become|started|kept|keeps|had|wanted|wants|charges?|costs?|went|just|felt|feels|lacks?|lacked|doesn'?t|didn'?t|did not|does not|couldn'?t|can'?t|would not|wouldn'?t|is too|was too|paywall\w*|locks?|locked|limits?|limited|forced|forces|ruined|removed)\b.{0,50}\b(so i|switched|moved|found this|tried this|came here|here i am|this app|this one|instead)",
    r"(import(?:s|ed|ing)?|transfer\w*|migrat\w*|brought|bring|moved?|carry|carried) (all )?(of )?(my |the |your )(data|workouts?|history|logs?|routines?|records|everything|stuff|info\w*) (over )?(from|out of) (the )?{X}",
    r"(after|tried|trying|tested|testing|went through|gone through|instead of|rather than|alternative to|replacement for|upgrade from|step up from) (the |using |years (of|with|on) )?{X}",
    r"{X} (refugee|convert|user (here|for|of|since)|veteran)",
]
FROM_PREF = [
    r"(better|easier|simpler|cleaner|nicer|faster|cheaper|superior|smoother|more \w+|way better|far better|much better|so much better|miles better|leagues) than (the )?{X}",
    r"(beats?|blows?|outperforms?|outshines?|destroys?|puts?|smokes?|tops?) (the )?{X}( out of the water| away| to shame)?",
    r"(unlike|prefer (this|it|\w+) (to|over)) (the )?{X}",
]
TO_SWITCH = [
    r"(switch|chang|mov|migrat|transfer|transition|jump|go|going|went|gone|head|return|revert|downgrad)\w* (back |over |straight |right )*(to|with) (the |using |my )?{X}",
    r"(back to|return(ing|ed)? to|stick(ing)? (with|to)|stay(ing)? (with|on)|staying on|sticking to|keep(ing)? (using|with)|remain(ing)? (with|on)) (the |my |using )?{X}",
    r"(switched|moved|went|gone|changed|migrated|transferred|jumped|left|leaving|moving|switching|going) .{0,25}\b(to|for) (the )?{X}",
    r"(time|ready|about|going|plan\w*|thinking|considering|tempted|might|may|will|gonna) (to |of |about |on )?(go|switch|move|try|download|migrat\w*|jump\w*|switching|moving|going) (over |back )?(to )?(the )?{X}",
    r"(delet\w+|uninstall\w+|cancel\w+).{0,40}\b(for|and (got|downloaded|installed|use|went with|moved to|switched to)) (the )?{X}",
]
TO_PREF = [
    r"(use|try|get|download|install|recommend|suggest|check out|look at|go with|choose|pick|prefer|buy|consider) (the |using |you (use|try|get) )?{X} instead",
    r"{X} (is|was|does|did|has|had|handles?|works?|looks?|feels?|lets?|allows?|offers?|gives?|shows?|seems?)( it| this| that| so| way| far| much| a lot| just| still| also| even| all of this| everything)* (better|free|for free|easier|simpler|cleaner|superior|cheaper|faster|smoother|nicer|more \w+|the same (thing )?for free)",
    r"(just |simply |better off |rather |instead |should |could |might as well |may as well )(use|get|download|go with|try) (the )?{X}",
    r"(prefer|preferred|miss|missed|missing) (the |using |how |my )?{X}",
    r"(like|liked|love|loved|enjoy|enjoyed) (the |using )?{X} (so much |much |way |a lot |far )?(more|better)",
    r"(not as good as|worse than|inferior to|can'?t compete with|no match for|nowhere near|not even close to|falls short of|behind) (the )?{X}",
    r"(like|unlike|as|than|compared to) {X} (does|has|did|offers|provides|allows|lets)",
    r"{X} (it is|for me|from now on|here i come|all the way|wins|ftw|> )",
]
SIBLINGS = {("MacroFactor Workouts", "MacroFactor (nutrition app)")}


def find_competitors(text, self_app, rating=None):
    """Return [(competitor, direction, context)] for every competitor named in text (see legend above)."""
    out = []
    if not text:
        return out
    for name, rx in COMP_RX.items():
        if name == self_app:
            continue
        ms = list(rx.finditer(text))
        if not ms:
            continue
        hit = {"fs": False, "fp": False, "ts": False, "tp": False}
        ctx, ctx_fired = None, False
        for m in ms:
            a, b = max(0, m.start() - 70), min(len(text), m.end() + 70)
            win = text[a:b]
            token = re.escape(m.group(0))
            fired = False
            for key, pats in (("fs", FROM_SWITCH), ("fp", FROM_PREF), ("ts", TO_SWITCH), ("tp", TO_PREF)):
                if not hit[key]:
                    for p in pats:
                        if re.search(p.replace("{X}", token), win, re.I):
                            hit[key] = True
                            fired = True
                            break
            if ctx is None or (fired and not ctx_fired):
                ctx = re.sub(r"\s+", " ", win)
                ctx_fired = fired
        if hit["ts"] and rating is not None and rating >= 4:
            hit["ts"] = False
        frm, to = hit["fs"] or hit["fp"], hit["ts"] or hit["tp"]
        if (self_app, name) in SIBLINGS:
            direction = "sibling"
        elif frm and to:
            direction = "mixed"
        elif hit["fs"]:
            direction = "switched_from"
        elif hit["fp"]:
            direction = "prefers_reviewed"
        elif hit["ts"]:
            direction = "switched_to"
        elif hit["tp"]:
            direction = "prefers_competitor"
        else:
            direction = "unclear"
        out.append((name, direction, ctx))
    return out


# ---------------------------------------------------------------------------
# Signals for the segment questions
# ---------------------------------------------------------------------------
SIGNALS = {
    # price and plan attitudes
    "subscription_mention": r"\bsubscri\w+",
    "anti_subscription": r"\b(hate|hates|hated|tired of|sick of|fed up with|another|yet another|no more|not another|don'?t (want|need|do)|refuse to|won'?t (pay|do)|against|done with|everything is a|every app (is|wants|has)) (a |an |the |these |more |monthly |yearly |paying (for )?)*subscriptions?\b|\bsubscription (fatigue|hell|trap|greed|scam|only|based|model)\b|\b(should(n'?t)?|don'?t|do not|not) (have to |need to )?(pay|paying) (a |for a )?(monthly|yearly|subscription)\b|\b(forced|forces|forcing|force|have|having|had|need|needs|needed|must|required?|requires|requiring|makes? (you|me|us)|made (you|me|us)) (you |me |us |users |everyone )?(to )?(get |buy |pay for |purchase |have )?(a |an |the )?(subscri(be|ption))\b|\b(can'?t|cannot|couldn'?t|unable to|won'?t let (me|you)) .{0,40}\bwithout (a |an |the )?(paid |premium |pro )?subscri\w+|\b(switched|changed|moved|went|gone|converted|turned|transitioned|switching|changing|moving|going) (over )?(to|into) (a |an |the )?(paid |monthly |yearly |annual )?subscri\w+|\bnow (it'?s |its |a |requires? (a )?|they want (a )?|wants? (a )?)?(paid |monthly |yearly )?subscri\w+|\bsubscri\w+ (for|to) (a |an )?(simple|basic|workout|gym|fitness|tracking|logging|notes?|spreadsheet)\b",
    "no_subscription_praise": r"\bno (monthly |yearly |annual |paid |forced |required |recurring )?(subscription|subscriptions|sub|fees?)\b(?! (was|were) required)|\bsubscription[- ]free\b|\bnot (a |another )?subscription\b|\bwithout (a |any |needing a |having a |paying for a |the )?(paid |premium |pro )?subscription (you|i|it|is|and|,|\.|still)\b|\bno (need|pressure|push|nagging) (to|for) (subscribe|subscription|subscribing|a subscription)\b|\b(don'?t|doesn'?t|do not|does not|didn'?t|never) (have to |need to |require |requires |force |forces |push |pushes |nag )(you |me |a |to )?(subscri\w+)\b",
    "lifetime_or_one_time_mention": r"\blifetime\b|\bone[- ]time (purchase|payment|fee|cost|price|buy)\b|\b(buy|pay|paid|bought|purchase[d]?) (it |for it )?(once|outright)\b|\bsingle (payment|purchase)\b|\bforever (plan|access|purchase)\b",
    "too_expensive": r"\b(too|so|very|way too|pretty|quite|really|ridiculously|insanely|extremely|a bit|bit|little) (expensive|pricey|pricy|costly|steep|much (money|for))\b|\boverpriced\b|\bnot worth (it|the (money|price|cost|subscription)|paying|\$)\b|\brip[- ]?off\b|\bcash ?grab\b|\bmoney ?grab\b|\bgreed\w*|\bprice gouging\b|\bhighway robbery\b|\b(outrageous|ridiculous|absurd|insane|crazy|steep|high|hefty) (price|prices|pricing|cost|fee|subscription)\b",
    "worth_the_money": r"\bworth (every|the (money|price|cost|subscription|premium|upgrade|investment)|it|paying|a subscription|buying)\b|\b(well|totally|definitely|absolutely|100%|so|easily) worth\b|\b(happy|glad|happily|gladly|willing) to pay\b|\b(great|good|excellent|amazing|best|fair|reasonable|affordable|cheap) (value|price|pricing|deal)\b|\bworth (the )?(penny|pennies|cent|dime)\b|\bbest (money|\$\d+) (i'?ve )?(ever )?spent\b|\b(reasonabl[ey]|fairly|affordabl[ey]) priced\b|\bmoney well spent\b",
    "free_tier_praise": r"\b(free version|free tier|free plan|free features?|for free|without paying|don'?t (have|need) to pay|no need to pay|not have to pay|haven'?t paid|never paid|completely free|totally free|100% free|is free|it'?s free|all free|free app|free to use)\b",
    "paywall_complaint": r"\bpay ?wall\w*|\b(locked|hidden|stuck|put|hide|hides|hiding|gated|gate|gates) behind\b|\b(have|having|need|forced|force[sd]?|make[s]?|made|want[s]?|require[sd]?|asking|asks|asked) (you |me |us |users? |people |everyone )?(to )?(pay|paying|subscribe|upgrade|buy|purchase)\b|\b(can'?t|cannot|couldn'?t|unable to) .{0,40}\b(without|unless) (paying|pay|premium|pro|subscri\w+|upgrad\w+|a subscription|buying)\b|\b(only|limited to|limit of|limits? you to|max(imum)? of|just) (\d+|one|two|three|four|five|a few|a couple) (free )?(routines?|workouts?|exercises?|templates?|programs?|plans?|custom)\b|\beverything (is|costs|requires)\b.{0,20}\b(premium|paid|money|pro|subscription|locked)\b|\bpay to (use|unlock|access|see|track|log|add)\b|\b(used to be|was|were) free\b|\bno longer free\b|\bnow (you have to pay|it'?s paid|paid|costs|charges|requires)\b",
    "price_increase": r"\bpric(e|es|ing) (increas\w+|hike[sd]?|went up|has gone up|going up|goes up|jump\w*|doubl\w+|tripl\w+|rais\w+|bump\w*)\b|\b(rais|increas|doubl|tripl|hik|jack|bump)\w+ (the |their |its |my |subscription )?(price|prices|pricing|cost|fee|subscription)s?\b|\b(more|twice|double|triple) (expensive|the price)\b.{0,30}\b(now|than (before|it was|last))\b|\bwent (up )?from [$€£]\d+.{0,15}to [$€£]?\d+|\bused to (cost|be) [$€£]\d+|\bused to (cost|be) \d+(\.\d\d)? ?(dollars|bucks|a (month|year)|per (month|year)|/ ?(mo|month|yr|year))\b|\bgrandfather\w*|\blegacy (price|pricing|plan|user)s?\b",
    "billing_dispute": r"\b(charged|billed|charging|billing) (me|my|us|twice|again|without|after|even|for (a|an|the) (year|full|annual|subscription|month))\b|\b(unauthori[sz]ed|unexpected|surprise|hidden|double|random|fraudulent) (charge|charges|payment|fee|fees|billing)s?\b|\brefund\w*|\b(couldn'?t|can'?t|cannot|unable to|impossible to|hard to|difficult to|no way to|won'?t let me|tried to|trying to|how (do|to) (i|you)) cancel\b|\bcancel(l?ed|l?ing)? (but|and) (still|they|was|got|it)\b|\bscam\w*|\bfraud\w*|\b(free )?trial\b.{0,60}\b(charged|charge|billed|money|took|taken)\b|\b(charged|charge|billed|took|taken)\b.{0,60}\b(free )?trial\b|\bauto[- ]?renew\w*|\btook (my|the) money\b|\bstole\b|\bmoney back\b",
    "ads_complaint": r"\b(too many|so many|constant|non[- ]?stop|full of|filled with|riddled with|nothing but|annoying|intrusive|endless|forced|unskippable|every (few|time|\d+)|bombard\w*|flood\w*|way too many|lot of|lots of|tons of|excessive|after every|between every|all the) (\w+ ){0,2}(ads|adverts?|advertisements?|commercials|pop[- ]?ups?)\b|\bads? (every|after|before|between|each|all the time|constantly|everywhere|pop\w*|keep\w*|are|is) \b",
    # data and reliability incidents
    "data_loss_incident": r"\b(lost|lose|losing|wiped|erased|deleted|gone|disappeared|vanished|missing|reset|cleared)\b.{0,40}\b(all|years?|months?|weeks?|everything|entire|whole|my) ?(of )?(my )?(data|workouts?|history|progress|logs?|routines?|records|entries|stats|sessions|templates|programs?|plans?|info\w*|account)\b|\b(all|years?|months?|weeks?) (of )?(my )?(data|workouts?|history|progress|logs?|routines?|records|entries|stats|sessions|templates) (is|are|was|were|got|has been|have been|just|all|completely)? ?(lost|gone|deleted|wiped|erased|disappeared|vanished|missing|reset|cleared)\b|\bdata loss\b",
    "update_broke": r"\b(since|after|with|following) (the |this |that |a |an |your |their |its )?(last |latest |recent |new |newest |most recent |previous |big |major )?(update|version|release|upgrade|redesign|patch)\b.{0,80}\b(crash\w*|broke\w*|bug\w*|can'?t|cannot|won'?t|doesn'?t|not work\w*|stopped|unusable|worse|slow\w*|lag\w*|freez\w*|glitch\w*|issue\w*|problem\w*|lost|gone|missing|removed|ruin\w*|terrible|awful|horrible|hate)\b|\b(update|version|redesign|new (ui|design|layout|look|interface))\b.{0,40}\b(broke|ruined|destroyed|killed|messed up|screwed up|is terrible|is awful|is horrible|is worse|made it worse|sucks)\b",
    "redesign_backlash": r"\b(bring|change|put|give|roll|revert|switch)\w* (it|us|me|them|the \w+( \w+)?|that|this|everything) back\b|\bbring back\b|\broll(ed|ing)? back\b|\brevert\w* (back|to the (old|previous|original|last))\b|\bgo(ing|ne)? back to the (old|previous|original|last|older) (version|ui|design|layout|app|way|interface|look)\b|\bwant (the |my )?(old|previous|original) .{0,25}back\b|\b(old|previous|original|older|last) (version|ui|design|layout|look|interface|app|one) (was|is|were|looked|felt|worked) (so much |much |way |far |a lot |just |simply |definitely )?(better|easier|cleaner|simpler|nicer|superior|fine|perfect|great)\b|\bmiss(ed|ing)? the (old|previous|original)\b|\b(hate|dislike|don'?t like|not a fan of|can'?t stand) the (new|latest|recent|updated) (ui|design|layout|look|interface|version|update|redesign|style|format)\b|\b(new|latest|recent|updated) (ui|design|layout|look|interface|redesign) (is|was|looks|feels|sucks|ruined)\b.{0,30}\b(terrible|awful|horrible|worse|ugly|confusing|clunky|bad|cluttered|unusable|a mess|hate|garbage|trash|sucks|downgrade|step back)\b|\bredesign\w*\b.{0,60}\b(terrible|awful|horrible|worse|ugly|confusing|clunky|bad|cluttered|unusable|mess|hate|garbage|trash|sucks|downgrade|step back(wards?)?)\b|\bif it (ain'?t|isn'?t|is not) broke\b|\b(a |huge |big |massive |major |total |complete )downgrade\b|\bstep back(wards?)?\b|\bwhy (did|would|do) (you|they) (change|ruin|mess|fix what)\b",
    # watches
    "apple_watch": r"\bapple ?watch\w*|\bwatch ?os\b|\b(series|se|ultra) \d\b",
    "wear_os_family": r"\bwear ?os\b|\bgalaxy watch\w*|\bpixel watch\w*|\bsamsung watch\w*|\bsmart ?watch\w*",
    "garmin": r"\bgarmin\b",
    "fitbit_whoop_other_bands": r"\bfitbit\b|\bwhoop\b|\bamazfit\b|\boura\b|\bcoros\b|\bpolar (watch|h\d+)\b|\bmi ?band\b|\bhuawei (watch|band)\b",
    "watch_generic": r"\b(my|the|a|your|on|from|with|to|for) watch\b|\bwatch (app|version|support|face|sync\w*|integration|companion|complication|connect\w*)\b|\bwrist\b",
    "watch_problem": r"\bwatch\w*\b.{0,80}\b(crash\w*|sync\w*|disconnect\w*|doesn'?t|does not|won'?t|not work\w*|stopped|bug\w*|glitch\w*|slow|lag\w*|freez\w*|unreliable|useless|broken|issue\w*|problem\w*|drain\w*|can'?t|cannot|never|fail\w*|lose|lost|wish|please|needs?|missing|no (way|option|support)|terrible|awful|horrible|clunky|limited|lacking|lacks|basic|half[- ]baked|buggy)\b|\b(no|without|lacks?|missing|needs?|wish|please add|add|want|waiting for|hoping for|doesn'?t have|there'?s no|there is no) (an? |the |any |proper |better |native |standalone )?(apple ?watch|wear ?os|watch|garmin|galaxy watch|smart ?watch|fitbit|pixel watch)\b|\b(issues?|problems?|bugs?|trouble|crash\w*|glitch\w*|errors?|difficult\w*|struggl\w+) (with|on|when using|using|syncing( with| to)?|connecting( to| with)?) (my |the |an? |its )?(apple ?watch|wear ?os|watch|garmin|galaxy watch|pixel watch|smart ?watch)\b",
    "watch_praise": r"\b(love|loving|great|awesome|amazing|perfect|excellent|fantastic|best|seamless|flawless|solid|good|nice|superb) (the |its |their |how (it|the) |that (it|the) )?(apple ?watch|wear ?os|watch|garmin|galaxy watch|pixel watch) (app|integration|support|sync\w*|version|companion|works?|connectivity|experience|functionality)\b|\b(apple ?watch|wear ?os|watch|garmin|galaxy watch|pixel watch)( app| integration| support| sync\w*| version| companion| connectivity| experience| functionality)? (is|are|works?|worked|has been|have been|syncs?|integrates?) (also |just |really |so |very |super |absolutely |pretty |incredibly |actually )*(great|awesome|amazing|perfect\w*|excellent|fantastic|the best|seamless\w*|flawless\w*|well|fine|good|nice|solid|smooth\w*|like a charm|a game ?changer|convenient|handy)\b|\b(works?|syncs?|integrates?|pairs?|connects?) (so |very |really |just )?(great|well|perfect\w*|seamless\w*|flawless\w*|nicely|fine|beautifully|smoothly) (with|on|to) (my |the |an? )?(apple ?watch|wear ?os|watch|garmin|galaxy watch|pixel watch)\b|\b(from|on|with|using) (my|the) (apple ?)?watch (is|makes?|made) .{0,30}\b(easy|easier|convenient|great|seamless|a breeze)\b",
    # prompted / inorganic review hints
    "incentive_or_prompt_mention": r"\b(ask|asks|asked|asking|prompt|prompts|prompted|prompting|nag|nags|nagged|nagging|pester\w*|beg|begs|begged|begging|bug|bugs|bugged|bugging|remind\w*|harass\w*|spam\w*)( me| us| you| users?)? (to |for |about )(a |an |leave (a |an )?|leaving (a |an )?|write (a |an )?|writing (a |an )?|give (a |an |it |them )?)?(rate|rating|ratings|review|reviews|reviewing|5[- ]?stars?|five[- ]?stars?)\b|\b(rate|rating|review|stars?) (pop[- ]?ups?|prompts?|requests?|nag\w*|reminders?|notifications?|beg\w*)\b|\b(pop[- ]?ups?|prompts?|requests?|reminders?|notifications?) (asking|to|for) (me |you |us )?(to |for )?(rate|rating|review\w*|stars?|5 stars?)\b|\b(free|bonus|extra|reward\w*|unlock\w*|premium|pro|coins?|gems?|points?|xp|discount) .{0,30}\b(for|if (you|i)|when (you|i)|by|in exchange for) (a |an |leaving (a |an )?|writing (a |an )?|giving (a |an |us |them )?|you )?(rate|rating|review\w*|5[- ]?stars?|five[- ]?stars?)\b|\b(rate|rated|rating|review|reviewed|reviewing|5[- ]?stars?) .{0,25}\b(to|and|in order to|so (that )?i (can|could)|in exchange for|for) (get|receive|unlock|earn|remove|access|claim|a free|free|more) .{0,20}\b(premium|pro|reward\w*|free|unlock\w*|coins?|gems?|points?|xp|feature\w*|bonus\w*|gift\w*|trial|month|week|days?|ads?)\b|\b(fake|bot|bots|paid|bought|incentivi[sz]ed|botted) (reviews?|ratings?)\b|\breviews? (are|is|look|seem|must be) (all )?(fake|bots?|paid|bought|botted)\b|\b(the app|it|they) (asked|told|made|prompted|wanted) me to (rate|review|leave)\b|\b(as requested|since you asked|because (it|you|the app) asked|happy now)\b",
}
SIGNAL_STRIP = {
    "paywall_complaint": [r"\b(no|don'?t|do not|didn'?t|did not|doesn'?t|does not|never|not|without|w/o|haven'?t|won'?t|wouldn'?t|shouldn'?t) (even |really |ever |actually )?(have|having|need|needed|needing|had|want|wanted) to (pay|subscribe|upgrade|buy|purchase)\b",
                          r"\bno need to (pay|subscribe|upgrade|buy|purchase)\b", r"\b(doesn'?t|does not|don'?t|never|not) (force|make|ask|require|push|nag)s? (you|me|us) (to )?(pay|subscribe|upgrade|buy|purchase)\b"],
    "ads_complaint": [r"\b(no|zero|0|without( any)?|free of|not (any|a single)|never (any|see|seen)|doesn'?t have( any)?|does not have( any)?|don'?t have( any)?|aren'?t( any)?|isn'?t( any)?|there are no|there'?s no) (\w+ ){0,2}(ads|adverts?|advertisements?|commercials|pop[- ]?ups?)\b"],
}
SIGNAL_RX = {k: re.compile(v, re.I | re.S) for k, v in SIGNALS.items()}


SIGNAL_STRIP_RX = {k: [re.compile(p, re.I) for p in v] for k, v in SIGNAL_STRIP.items()}


def tag_signals(text):
    out = set()
    if not text:
        return out
    for k, rx in SIGNAL_RX.items():
        t = text
        for st in SIGNAL_STRIP_RX.get(k, []):
            t = st.sub(" ", t)
        if rx.search(t):
            out.add(k)
    return out
