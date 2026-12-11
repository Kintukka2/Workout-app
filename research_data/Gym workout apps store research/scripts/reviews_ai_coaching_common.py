#!/usr/bin/env python3
"""Shared definitions for the AI-planner / human-coaching review study (data as of 11 December 2026):
corpus loader, the shared theme dictionary (README section 4, keyword lists extended), finer "signal"
patterns used for the cross-app questions, and the competitor-name dictionary.

All patterns are regular expressions matched on "title + text" of a review; a review can carry several
themes.  Matching is case-insensitive unless a pattern is marked case-sensitive (cs=True).
"""
import datetime as dt
import gzip
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.normpath(os.path.join(HERE, ".."))
OUT_DIR = os.path.join(DATA_DIR, "reviews", "ai_coaching")
CORPUS = os.path.join(OUT_DIR, "reviews_ai_coaching.jsonl.gz")
CONFIG = os.path.join(HERE, "reviews_ai_coaching_apps.json")
TODAY = dt.date(2026, 12, 11)          # collection date


def load_config():
    with open(CONFIG, encoding="utf-8") as f:
        return json.load(f)


def load_corpus():
    rows = []
    with gzip.open(CORPUS, "rt", encoding="utf-8") as f:
        for line in f:
            r = json.loads(line)
            r["d"] = dt.date.fromisoformat(r["date"][:10])
            r["full"] = (r.get("title") or "") + " \n " + (r.get("text") or "")
            r["words"] = len(re.findall(r"\w+", r.get("text") or ""))
            rows.append(r)
    return rows


# ---------------------------------------------------------------------------------------------------
# Shared theme dictionary (exact theme names from the README; keyword lists extended)
# ---------------------------------------------------------------------------------------------------
THEMES = {
    "pricing_paywall": r"\bpric(e|es|ed|ey|ing)\b|expensive|\bsubscri(be|bed|ption|ptions|bing)\b|pay\s?wall|\bpremium\b"
                       r"|\bpa(y|id|ying|yment|yments)\b(?! attention)|free version|(?<!pain )(?<!pain-)(?<!feel )(?<!hands )(?<!injury )\bfree\b"
                       r"|life[\s-]?time|\bcosts?\b|\bworth\b|\bmoney\b|\$\s?\d|\bfees?\b|overpriced|\bcheap(er)?\b|afford|\bpurchas",
    "billing_cancel_refund": r"\bcancel|\brefund|\bcharg(e|ed|es|ing)\b|\btrial\b|\bbilling\b|\bbilled\b|\brenew|\bscam|unauthori[sz]ed"
                             r"|rip[\s-]?off|\bfraud|money back|took (my|the) money|bait and switch|credit card|debit card|\bdeceptive|misleading",
    "ads": r"\bads?\b|\badvert|\bcommercials?\b",
    "bugs_crashes": r"\bcrash|\bbug(s|gy)?\b|\bfreez|\bfroze|\bglitch|\bbroken\b|\bbroke (the|my|it|every)|\berrors?\b|doesn['’]?t work|does not work"
                    r"|not working|won['’]?t (load|open|work|let|save|start|sync|log)|stopped working|keeps? (closing|crashing|freezing|loading|kicking)"
                    r"|unusable|\bstuck\b|(black|white|blank) screen|force clos",
    "data_loss_sync": r"\blost (all|my|the|every|data|progress|history|workouts?|access|account|months|years|weeks|\d+ (days|weeks|months|years) of)"
                      r"|\blos(e|ing) (my|all|the|your) (data|progress|history|workouts?|streak|account)|\bsync|\bback(ed)?[\s-]?up|(workouts?|data|history|progress|account|everything|routines?|plans?|logs?) (was |were |got |is |are |been |has been |have been )?deleted|deleted (all |my )+(workouts?|data|history|progress|routines?|plans?|logs?)|disappear"
                      r"|\brestor|\bwiped|\berased|(all|is|are|was|were|data|history|progress|workouts?) gone|data loss|(didn['’]?t|doesn['’]?t|not|won['’]?t) sav(e|ing)"
                      r"|reset (my|all)",
    "export_import": r"\bexport|\bimport(?!an)|\bcsv\b|\btransfer|\bmigrat",
    "logging_ux_speed": r"easy to (use|follow|navigate|understand|log|track)|ease of use|user[\s-]friendly|intuitive|\bsimple\b|\bsimplicity\b|clunky|confus"
                        r"|\binterface\b|\bUI\b|\bUX\b|too many (taps|clicks|steps|screens)|\bquick(ly)?\b|straight\s?forward|cumbersome|complicated"
                        r"|(hard|difficult) to (use|navigate|figure|find|follow|understand)|\bnavigat|seamless|well[\s-]designed|\blayout\b|tedious|convenient",
    "exercise_library": r"exercise (library|database|selection|list|options|catalog)|custom exercises?|add (my own|custom|an|new|your own) exercises?"
                        r"|\bvideos?\b|\banimations?\b|\binstructions?\b|\bform\b|\bdemonstrat|\bdemos?\b|\btutorials?\b|how to (do|perform)"
                        r"|(number|variety|range|lots|tons|plenty) of exercises|(different|new|more) exercises|missing exercises?|\bgifs?\b|illustrations?",
    "programs_plans": r"\bprograms?\b|\bprogramming\b|\broutines?\b|(?<!payment )(?<!subscription )(?<!pricing )(?<!annual )(?<!yearly )(?<!monthly )(?<!meal )(?<!diet )(?<!data )\bplans?\b"
                      r"|\btemplates?\b|\bsplits?\b|\bPPL\b|push[\s/-]*pull|\b5x5\b|5/3/1|\bschedul|\bregimen|upper[\s/-]lower|full[\s-]body",
    "progress_analytics": r"\bprogress\b|\bcharts?\b|\bgraphs?\b|\bstat(s|istics)\b|\bPRs?\b|personal (record|best)s?|\brecords?\b|\bhistory\b|\b1\s?RM\b"
                          r"|one[\s-]rep[\s-]max|\banalytics\b|\bmetrics\b|\btrends?\b|\binsights?\b|strength score|\btrack(s|ed|ing)? (my |your )?(progress|gains|weights?|lifts|strength)",
    "ai_recommendations": r"\bA\.?I\.?\b|\balgorithm|\brecommendations?\b|recommended (weights?|reps?|sets?|exercises?|workouts?)"
                          r"|(it|app|ai|algorithm|which|that|and|workouts?|weights?|exercises?|program) recommend(s|ed)\b|\bgenerat(e|es|ed|ing|or)\b"
                          r"|\bpersonali[sz]ed?\b|\badapt(s|ed|ive|ing)?\b|\btailor(ed|s)?\b|\bsmart\b|\bsuggest(s|ed|ion|ions|ing)?\b"
                          r"|\bcustomi[sz]ed (workouts?|plans?|programs?)|machine learning|\bautomat(ic|ically|ed)\b|\bchat\s?bot\b|\bGPT\b|\bintelligen(t|ce)\b",
    "wearables": r"apple watch|\b(my|the|apple|galaxy|pixel|samsung|smart|garmin|wear os|a|your|on|with|from)\s?watch\b(?! (the|a|an|videos?|ads?|how|it|them|out|this|that))"
                 r"|\bwatch (app|face|support|integration|version|sync|companion|complication|connect|compatib)|\bwatch\s?os|\bwatches\b|wear\s?os|\bgarmin\b|\bfitbit\b"
                 r"|\bwhoop\b|heart[\s-]?rate|galaxy watch|pixel watch|\boura\b|\bwearable|smart\s?watch|\bpolar\b|\bcoros\b|\bamazfit\b|chest strap|\bBPM\b",
    "integrations_health": r"apple health|health\s?kit|health connect|google fit|\bstrava\b|my\s?fitness\s?pal|\bMFP\b|samsung health|health app|\bintegrat"
                           r"|sync(s|ed|ing)? (to|with) (apple|google|samsung|garmin|fitbit|strava|health|my)|cronometer",
    "social_community": r"\bfriends?\b|\bsocial\b|\bfeed\b|\bshar(e|es|ed|ing)\b|\bcommunity\b|\bleader\s?boards?\b|\bfollowers\b|\bbudd(y|ies)\b|\bcompet(e|ing|ition)\b",
    "coaching_human": r"\bcoach(es|ed|ing)?\b|\btrainers?\b|\baccountab|\bPT\b|check[\s-]?ins?\b",
    "motivation_results": r"\bmotivat|\bresults?\b|\bgains?\b|\bstronger\b|lost (weight|\d+|a few|some|over|about|almost|nearly)|\bconsisten(t|cy|tly)\b|\bstreaks?\b"
                          r"|\bin shape\b|\btransform|muscle (gain|growth|mass)|getting (fit|stronger|in shape)|feel(ing)? (great|better|stronger|amazing)"
                          r"|\bhabit|changed my life|life[\s-]chang|\bdown \d+ ?(lbs?|pounds?|kg)|\bconfiden|\bseeing (a )?(difference|changes?|improvement)",
    "content_quality": r"\bclass(es)?\b|\binstructors?\b|video quality|\bmusic\b|\bvariety\b|\bplaylists?\b|\bcontent\b|\baudio\b|\bvoice\b|\bcues?\b",
    "customer_support": r"customer (service|care|support)|tech(nical)? support|(contact(ed|ing)?|their|the|to|from|by|with|emailed|messaged) support\b"
                        r"|\bsupport (team|staff|is|was|has|never|didn|did|does|doesn|won|would|could|can|responded|replied|got|helped|ticket|email|chat|agent|rep|person|people|said|told)"
                        r"|\brespon(se|ses|d|ded|ds|sive)\b|\be-?mail(ed|s|ing)?\b|\bcontact(ed|ing)?\b|no (reply|answer)|never (heard|replied|answered|responded|got back)"
                        r"|reached out|\bdevelopers? (respond|replied|reply|answered|listen|are|is|was)|\bdevs?\b",
    "account_login": r"\blog(ged|ging)?[\s-]?(in|out)\b|\blogin\b|\baccounts?\b|sign(ed|ing)?[\s-]?(in|up|out)\b|\bpasswords?\b|\bregist(er|ration)|verification code|verify my",
    "performance_battery": r"\bslow(ly|er)?\b|\blag(s|gy|ging)?\b|\bbattery\b|\bloading\b|(takes|took) (forever|ages|too long|so long)|slow to (load|open|start)|\bspinning\b|\bunresponsive\b|\bdrain",
    "feature_requests": r"\bwish\b|please add|would be (nice|great|good|cool|awesome|helpful|better|amazing|perfect)|\bmissing\b"
                        r"|\bneeds? (to (add|have|fix|improve|include|allow|let|make|update)|more (exercises|options|features|variety|customi[sz]ation)|better|an option|the ability|work)\b"
                        r"|\bshould (have|add|be able|allow|include|let)|would (love|like) (to|it|if|a|an|the|more)|\badd (a|an|the|more|some|option|ability|support|feature)"
                        r"|hope (they|you|to see)|feature request|\blacks?\b|\blacking\b|if only|(could|can) (you|we|they) (add|please|make)|it['’]?d be (nice|great|good|cool)"
                        r"|ability to|option to|no (way|option|ability) to|(doesn['’]?t|does not) (have|allow|let)"
                        r"|can['’]?t (even )?(add|change|edit|swap|customi[sz]e|create|adjust|select|choose|log|skip|reorder)|unable to (add|change|edit)"
                        r"|\bonly (complaint|issue|gripe|downside|thing|wish|problem|con)\b",
    "updates_redesign": r"\bupdat(e|es|ed|ing)\b|(new|latest|recent|newest|current) (version|update|changes?|release)|\bredesign|\bchanged\b(?! my life)|\bused to\b"
                        r"|\bold(er)? (version|app|design|interface|layout|ui)|\bnew (design|interface|layout|ui|look|app)\b|bring (it )?back|\brevert|(went|gone|going) downhill"
                        r"|\bremoved\b|took away|no longer|ever since|since the (last|latest|new|recent)|\boverhaul|roll(ed)?\s?back|\bdowngrad",
    "offline": r"\boffline\b|no (internet|wifi|wi-fi|service|signal|connection|reception)|without (internet|wifi|wi-fi|service|signal|a connection|connection)"
               r"|internet connection|\bwi-?fi\b|airplane mode|cell(ular)? (service|signal|reception)|(poor|bad|spotty) (signal|reception|connection|service)",
    "timers_tools": r"rest timer|\btimers?\b|plate calc|\bsuper\s?sets?\b|warm[\s-]?ups?\b|\bRPE\b|\bRIR\b|rest (time|period|between)|\bdrop\s?sets?\b|\bcircuits?\b"
                    r"|\bstopwatch\b|\bcountdown\b|\bintervals?\b|\btempo\b|cool[\s-]?downs?\b",
    "nutrition": r"\bmeals?\b|\bcalori|\bmacros?\b|\bdiets?\b|\bnutrition|\bfood\b|\brecipes?\b|\bprotein\b|\beating\b|\bfasting\b",
    "beginners": r"\bbeginners?\b|new to (the gym|working out|lifting|fitness|weight|exercise|this|strength|gym)|just start(ed|ing)|\bnewbie|\bnovice|\bnoob"
                 r"|never (been to|lifted|worked out|used a gym|exercised)|first time|getting back into|starting out|gym anxiety|intimidat"
                 r"|(don['’]?t|didn['’]?t) know (what|where|how)|no idea (what|where|how)|out of shape",
}
THEME_RX = {k: re.compile(v, re.I) for k, v in THEMES.items()}


def tag_themes(text):
    return [k for k, rx in THEME_RX.items() if rx.search(text)]


# ---------------------------------------------------------------------------------------------------
# Finer signals for the cross-app questions (not part of the shared dictionary)
# ---------------------------------------------------------------------------------------------------
_WATCH = r"(?:apple watch|galaxy watch|pixel watch|samsung watch|smart\s?watch|wear\s?os|watch\s?os|\b(?:my|the|a|on|your|with) watch\b|\bwatch (?:app|face|version|support|integration|companion|sync))"
_BAD = r"(?:crash|bug|\bsync|freez|disconnect|doesn['’]?t|does not|won['’]?t|not work|broken|glitch|\blag|\bslow|drain|unreliable|missing|no support|\bwish|please|\bneeds?\b|useless|terrible|awful|\bfail|\bstops?\b|stopped|can['’]?t|cannot|\bnever\b|\bissues?\b|\bproblems?\b|limited|clunky|frustrat|\bno\b|\bnot\b)"
SIGNALS = {
    # ---- quality of generated workouts and progression
    "workout_too_easy": r"\btoo easy\b|not (challenging|hard|difficult|intense) enough|barely (broke|break) a sweat|\bweights? (is |are |was |were )?(way |far |much )?too (light|low)\b|\bunderestimat|not (enough of )?a challenge\b",
    "workout_too_hard": r"\btoo (hard|difficult|heavy|intense|advanced|much weight|many (sets|reps|exercises))\b|\bunrealistic|\boverestimat|\bimpossible (weights?|workouts?|to (do|complete|finish))|way (more|heavier) than i can",
    "repetitive_same_exercises": r"\brepetitive|\bsame (exercises?|workouts?|routine|things?|moves?|few exercises|\d+ exercises)\b|\bover and over\b|\bmonoton|\bno variety|lack of variety|not (enough|much|a lot of) variety|\bgets? (boring|old|stale)\b|\bredundant",
    "variety_praised": r"\b(love|like|great|good|nice|lots of|plenty of|so much|enjoy(ing)? the)\W+(the\W+)?variety|\bnever (the same|boring|bored|get bored)|\balways (different|changing|something new|new)\b|\bmix(es|ing)? (it|things) up|\bkeeps? (it|things) (fresh|interesting)",
    "wrong_weights_reps": r"\b(weights?|loads?|reps?) (recommendations?|suggestions?)[^.!?]{0,40}\b(off|wrong|too|inaccurate|unrealistic|random|all over|crazy|ridiculous|no sense)\b"
                          r"|\b(recommend|suggest|assign|give|prescrib|program|start)(s|ed|ing|es)? (me |you )?(off )?(with |at )?(weights? |loads? )?(that (are|were|is|was) )?(way |far |much )?too (heavy|light|much|little|low|high)\b"
                          r"|\bwrong weights?\b|\b(weights?|numbers|loads?) (is|are|was|were) (way |completely |totally |always |often )?(off|wrong|too (heavy|light|high|low))\b"
                          r"|\b(increase|jump|bump|up)(s|ed|ing)? (the )?weights? too (fast|quickly|much)\b|\b(doesn['’]?t|won['’]?t|never|didn['’]?t) (increase|progress|adjust|change|update)[^.!?]{0,20}\bweights?\b"
                          r"|\bstarting weights?\b|\b(over|under)estimat",
    "ignores_equipment": r"\bequipment (i|that i|we|my gym) (don['’]?t|do not|doesn['’]?t|does not) have|\b(don['’]?t|do not|doesn['’]?t|does not) have (the |that |this |those |any |access to )?(equipment|machines?)\b"
                         r"|\bignor(e|es|ed|ing) (my |the )?(equipment|settings|preferences)|\b(still|keeps?|kept|always|constantly) (giv(es|ing)|suggest(s|ing)|recommend(s|ing)|add(s|ing)|includ(es|ing)|assign(s|ing)|program(s|ming)?)[^.!?]{0,60}\b(equipment|machines?|barbells?|cables?|bench|pull[\s-]?up bar|kettlebells?)\b"
                         r"|\b(not|isn['’]?t|aren['’]?t) available (at|in) my gym|\beven though i (selected|said|told|chose|picked|only have|have only|don['’]?t have)|\bdespite (selecting|telling|saying|choosing|having)",
    "equipment_mentioned": r"\bequipment\b|\bmachines?\b|\bdumbbells?\b|\bbarbells?\b|\bkettlebells?\b|\bresistance bands?\b|\bcables?\b|\bhome gym\b|\bhotel gym\b|\bbodyweight\b|\bbody weight\b",
    "injury_age_limitations": r"\binjur|\bbad (knees?|back|shoulders?|hips?|wrists?|elbows?|ankles?)\b|\b(knee|back|shoulder|hip|wrist|elbow|neck|ankle|joint) (pain|problems?|issues?|surgery|replacement|injur)|\bsurger|\bdisabilit|\bhandicap"
                              r"|\b(physical|my|mobility) limitations?\b|physical therap|\brehab|\bhernia|\barthritis|\bpregnan|post[\s-]?partum|chronic (pain|illness)|\bscoliosis|\bsciatica|\bwheelchair|mobility (issues?|problems?)"
                              r"|\bolder (adult|person|people|guy|man|woman|lady|gentleman|folks|users?|body)|\b(i['’]?m|i am|at|age|aged|turned) (5\d|6\d|7\d|8\d)\b|\bseniors?\b|\bover (50|60|70)\b|\b(5\d|6\d|7\d)[\s-]?(years?[\s-]old|yo|y/o)\b",
    "progression_overload": r"progressive overload|\bprogression\b|\bdeload|\bplateau|periodi[sz]ation|\bincreas(e|es|ed|ing) (the |my )?(weights?|reps|load)\b|auto[\s-]?regulat|\bRPE\b|\bRIR\b|\bprogress(es|ed|ing)? (me|the weights?|you)\b|\bpushes me\b|\bmesocycle|\b1\s?RM\b|\bone[\s-]rep[\s-]max",
    "customization_swap": r"\bswap|\breplac(e|ing) (an |the |any )?exercises?|\bsubstitut|\bcustomi[sz]|\bedit(ing)? (the |my |a )?(workouts?|plans?|routines?|programs?|exercises?)|\bcan['’]?t (change|edit|swap|modify|adjust|remove|skip|reorder)|\bcannot (change|edit|swap|modify|adjust|remove|skip)"
                          r"|\bmodif(y|ied|ication)|\bflexib|\b(my|your) own (workouts?|routines?|exercises?|programs?)|\badjust(s|ed|able|ing)?\b|\bexclude (an |the )?exercises?|\bremove (an |the )?exercises?",
    # ---- trust in "AI"
    "ai_mentioned": r"\bA\.?I\.?\b|\bartificial intelligence\b|\balgorithm|machine learning",
    "ai_praised": r"(\bA\.?I\.?\b|\balgorithm)[^.!?]{0,60}\b(great|amazing|awesome|smart|accurate|spot on|impress\w*|love|excellent|helpful|perfect|works|well|good|fantastic|incredible|brilliant|game[\s-]?changer|best)\b"
                  r"|\b(great|amazing|awesome|smart|accurate|impressive|love|excellent|helpful|perfect|good|fantastic|incredible|brilliant|best)\b[^.!?]{0,40}(\bA\.?I\.?\b|\balgorithm)",
    "ai_distrust": r"\bnot (really |actually |even |truly )?(an? )?(real |true |actual )?A\.?I\.?\b|\b(isn['’]?t|is not|no|zero|nothing) (real|actual|true|really|actually) (A\.?I\.?\b|intelligen)|so[\s-]called \W?A\.?I\.?\b|[\"“”‘’']A\.?I\.?[\"“”‘’']"
                   r"|\bA\.?I\.?\b[^.!?]{0,50}\b(gimmick|joke|fake|useless|dumb|stupid|bad|terrible|wrong|nonsens\w*|garbage|trash|hallucinat\w*|buzzword|marketing|lazy|lacking|broken|doesn['’]?t|does not|can['’]?t|cannot|isn['’]?t|is not|sucks|slop|misleading|laughable|horrible|awful|worst)\b"
                   r"|\b(gimmick|joke|fake|useless|dumb|stupid|terrible|garbage|trash|buzzword|marketing|lazy|worst|horrible|awful|misleading)\b[^.!?]{0,30}\bA\.?I\.?\b|\bcookie[\s-]?cutter|\bgeneric (workouts?|plans?|programs?|routines?|responses?|answers?|advice)\b"
                   r"|\b(just|simply|basically|only|merely) (a |an )?(random|generic|templates?|pre[\s-]?(made|set|built|determined|written)|canned)\b|\brandom (exercises|workouts)\b|\bnot (really |actually |truly |at all )?(personali[sz]ed|tailored|customi[sz]ed)\b",
    "takes_thinking_out": r"\btakes? (all )?the (guess\s?work|thinking|planning|stress|decision)s? out|\b(don['’]?t|do not|without) hav(e|ing) to (think|plan|figure)|\bno (thinking|planning|guess\s?work)\b|\btells? me (exactly )?what to do|\bwhat to do (at|in) the gym|\bjust (show up|follow)\b",
    "like_a_personal_trainer": r"\blike (having )?(a|my own|your own|my) (personal |pocket )?(trainer|coach|pt)\b|\b(trainer|coach) in (my|your) pocket|\b(cheaper|less|more affordable|better) than (a |my |hiring a )?(personal )?(trainer|coach)\b|\b(replace[sd]?|instead of|without|no need for) (a |my |hiring a |paying (for )?a )?(personal )?trainer\b|can['’]?t afford (a )?(personal )?trainer",
    "llm_assistant_mentioned": r"\bchat\s?gpt\b|\bGPT\b|\bgemini\b|\bclaude\b|\bgrok\b|\bopenai\b",
    # ---- human coaching
    "coach_value": r"\baccountab|\bcheck(s|ed|ing)?[\s-]?ins?\b|\bmy (coach|trainer)[^.!?]{0,80}\b(great|amazing|awesome|best|love|fantastic|incredible|wonderful|responsive|knowledgeable|supportive|attentive|helpful|listens?|adjusts?|tailors?|motivat\w*|encourag\w*|pushes|understands?|personal)\b"
                   r"|\b(form|video) (check|feedback|review|critique|correction)s?\b|\b(real|actual|human|live) (person|coach|trainer|human)\b|\bresponds? (quickly|fast|promptly|right away|within)|\bpersonal(ized)? attention|\bkeeps? me (accountable|on track|motivated|going|consistent)",
    "coach_turnover_or_unresponsive": r"\b(coach|trainer)\b[^.!?]{0,70}\b(never|didn['’]?t|did not|doesn['’]?t|does not|stopped|slow to|ghost\w*|unrespons\w*|generic|copy|canned|automated|bot|changed|left|quit|switched|reassign\w*|replac\w*|ignored|no response|not respon\w*|rarely|barely|took (days|a week|weeks|forever)|days to|cookie)\b"
                                      r"|\b(new|different|another|second|third|fourth|multiple|several) (coach|trainer)s?\b|\b(coach|trainer) (left|quit|was let go|got fired|no longer|moved on)\b|\blost my (coach|trainer)\b"
                                      r"|\b(same|generic|cookie[\s-]?cutter|copy[\s-]?(and[\s-]?)?paste|recycled)[^.!?]{0,30}\b(workouts?|plans?|programs?)\b[^.!?]{0,40}\b(coach|trainer)\b",
    # ---- paywall, trial, price
    "paywall_before_value": r"\b(pay|paying|subscri\w+|credit card|payment|card (info|details|number)|pay\s?wall|purchase)\b[^.!?]{0,60}\b(before|up\s?front|just to|to (even )?(see|try|use|start|access|view|get|do anything))\b"
                            r"|\b(can['’]?t|cannot|couldn['’]?t|unable to) (even )?(see|try|use|start|access|view|do anything|get past)\b[^.!?]{0,60}\b(pay\w*|subscri\w+|credit card|trial|premium|purchase)\b"
                            r"|\b(not|isn['’]?t|nothing is|nothing['’]?s) (actually |really |even )?free\b|\b(says?|claims?|advertis\w+|listed as|labell?ed)\b[^.!?]{0,20}\bfree\b|\bfree to download\b|\bbait|\btrick(ed|s)?\b|\bdecepti|\bmislead|\bhidden (fees?|costs?|charges?|subscription)"
                            r"|\b(after|spent|wasted?|waste of|took|answer(ed|ing)?|fill(ed|ing)? out|went through|complet(ed|ing))\b[^.!?]{0,50}\b(quiz|questions?|survey|questionnaire|onboarding|set\s?up|minutes)\b[^.!?]{0,80}(\bpay|\bsubscri|\btrial|\$|\bpremium|\bpurchase|\bprice|\bmoney)"
                            r"|\bwaste of (my )?time\b|\beverything (is |['’]s )?(locked|behind)\b|\bbehind (a )?pay\s?wall|\blocked behind",
    "free_tier_praised": r"\bfree (version|tier|plan|features?)\b[^.!?]{0,50}\b(great|good|enough|plenty|generous|amazing|all (you|i) need|works|fine|awesome|solid|excellent)\b|\b(great|good|enough|plenty|generous|amazing|awesome|solid|excellent)\b[^.!?]{0,30}\bfree (version|tier|plan)\b"
                         r"|\b(don['’]?t|do not|didn['’]?t|without) (even )?(need|have|having|paying)\b[^.!?]{0,20}\b(to pay|premium|subscri\w+|pro)\b|\b(completely|totally|actually|100%|truly) free\b",
    "trial_billing_dispute": r"\bcharged\b[^.!?]{0,60}\b(without|after cancel\w*|before|even though|twice|again|full|year|annual|anyway|immediately|during|trial)\b|\b(cancel(l)?ed|cancel)\b[^.!?]{0,60}\b(still|charged|anyway|couldn['’]?t|can['’]?t|impossible|difficult|hard|no way|won['’]?t let)\b"
                             r"|\brefund|auto[\s-]?renew|\bunauthori[sz]ed|\bscam|\brip[\s-]?off|\bfraud|\bdouble[\s-]?charg|\btook (my|the) money|\bstole\b|\bdispute|\b(free )?trial\b[^.!?]{0,60}\b(charged|charge me|billed|no way to cancel|can['’]?t cancel)\b|\bcharged? (me|my (card|account))\b",
    "price_too_high": r"\btoo (expensive|pricey|costly|much (money|for))\b|\bover[\s-]?priced|\bpricey\b|\bnot worth (the |it|\$|that|paying)|\b(price|cost|subscription)\b[^.!?]{0,25}\b(increase|hike|went up|gone up|going up|doubled|tripled|jump|raised|ridiculous|outrageous|insane|crazy|steep|too high|absurd)"
                      r"|\braised? (the |their )?prices?\b|\bexpensive for what|\bcan['’]?t afford|\bgreedy|\bmoney grab|\bcash grab|\bexpensive\b",
    "price_worth_it": r"\bworth (it|every|the (money|price|cost|subscription|investment))\b|\bwell worth\b|\b(good|great|excellent|best|amazing) value\b|\baffordable|\bcheap(er)? than[^.!?]{0,30}\b(trainer|coach|gym|pt)\b|\breasonabl[ey] (priced|price)|\bbargain|\bfraction of the (cost|price)|\bbest (money|investment|purchase)|\b(happily|gladly|happy to|glad to) pay",
    "lifetime_onetime": r"\blife[\s-]?time\b|\bone[\s-]time (purchase|payment|fee|price|cost)|\b(buy|pay|purchase) (it )?once\b|\bno subscription|subscription[\s-]free|tired of subscriptions|not another subscription|everything is a subscription",
    "price_points_mentioned": r"\$\s?\d+(\.\d\d)?|\b\d+ ?(dollars|bucks|usd|eur|euros|gbp)\b|[£€]\s?\d+",
    # ---- watches and platforms
    "apple_watch": r"apple watch|\bwatch\s?os\b|\b(my|the|a|on|with|from|your)\s?watch\b(?! (the|a|an|videos?|ads?|how|it|them|out|this|that))|\bwatch (app|face|support|integration|version|sync|companion|complication|connect)|\biwatch\b",
    "wear_os_android_watch": r"wear\s?os|galaxy watch|pixel watch|samsung watch|android watch|\b(my|the|a|on|with|from|your|smart)\s?watch\b(?! (the|a|an|videos?|ads?|how|it|them|out|this|that))|\bwatch (app|face|support|integration|version|sync|companion|connect)",
    "watch_pain": _WATCH + r"[^.!?]{0,90}" + _BAD + r"|" + _BAD + r"[^.!?]{0,60}" + _WATCH,
    "watch_praise": _WATCH + r"[^.!?]{0,60}\b(great|love|awesome|amazing|perfect|seamless|works (well|great|perfectly|flawlessly)|excellent|fantastic|best|convenient|game[\s-]?changer)\b|\b(great|love|awesome|amazing|perfect|seamless|excellent|fantastic|best)\b[^.!?]{0,30}" + _WATCH,
    "other_wearables": r"\bgarmin\b|\bfitbit\b|\bwhoop\b|\boura\b|\bpolar\b|\bcoros\b|\bamazfit\b|\bsamsung health\b",
    "health_platform_sync": r"apple health|health\s?kit|health connect|google fit|samsung health|\bstrava\b|\bhealth app\b",
    # ---- beginners / guidance
    "beginner_guidance": r"\bbeginners?\b|\bnew to (the gym|working out|lifting|fitness|weight|exercise|strength|gym)|\bnever (been to|lifted|worked out|used a gym)|gym anxiety|\bintimidat|\b(don['’]?t|didn['’]?t) know (what|where|how)|\bno idea (what|where|how)|\bnewbie|\bnovice",
    # ---- inorganic / prompted review cues
    "incentive_or_prompt_mention": r"\b(asks?|asked|asking|prompt(s|ed|ing)?|beg(s|ged|ging)?|nag(s|ged|ging)?|pester(s|ed|ing)?|bug(s|ged|ging)?|forc(e|es|ed|ing)|mak(e|es|ing)|made|requir(e|es|ed|ing)|wants?|wanted|push(es|ed|ing)?)\b (me|us|you|users?|people)( \w+){0,3}? to (rate|review|leave (a |an )?(review|rating)|give (a |it |them |this |the app )?((5|five)[\s-]?stars?|a (good |5[\s-]star )?(review|rating)|stars))\b"
                                   r"|\b(stop|quit) (asking|begging|nagging|bugging|prompting|forcing)\b[^.!?]{0,30}\b(rat(e|ing)|reviews?)\b|\b(asks?|asked|asking|asking me|begging|nagging)\b[^.!?]{0,15}\b(to rate|to review|for (a |an )?(review|rating|stars))\b"
                                   r"|\ba?(rate|review|rating|(5|five)[\s-]?stars?)\b[^.!?]{0,40}\b(to (unlock|get|access|continue|remove|use the app|see my|open|start|proceed|claim)|for (a |an |the |my |some |\d+ (days?|weeks?) (of )?)?(free|reward|bonus|coins?|gems?|xp|points?|premium|discount|trial|extra|unlock|ebook|e-book))\b"
                                   r"|\bin (exchange|return) for\b[^.!?]{0,40}\b(review|rating|stars?)\b|\b(review|rating|stars?)\b[^.!?]{0,40}\bin (exchange|return) for\b"
                                   r"|\b(rate|review|rating)\b[^.!?]{0,30}\bbefore\b[^.!?]{0,30}\b(us(e|ed|ing)|try(ing)?|tried|start(ed|ing)?|seeing|even)\b|\b(pop[\s-]?ups?|prompts?)\b[^.!?]{0,40}\b(rat(e|ing)|reviews?)\b"
                                   r"|\b(had|have|has|having|forced|made|required|must|needed) to (rate|review|write (a |this )?review|leave (a |this )?review)\b|\b(fake|paid|bought|bot|incentivi[sz]ed) (reviews?|ratings?)\b|\breviews? (are|is|seem|look|must be) (fake|paid|bought|bots)\b",
    "early_use_review": r"\bjust (downloaded|installed|started|got|began|signed up|joined)\b|\b(haven['’]?t|have not|havent) (even )?(used|tried|started|done)\b|\bfirst (day|workout|impression|time using|week)\b|\bday (one|1|2|two)\b|\bonly (used|been using|had)\b[^.!?]{0,20}\b(day|week|once|twice|couple)"
                        r"|\bso far\b|\bwill update\b|\bwe['’]?ll see\b|\blet['’]?s see\b|\blooks (good|promising|great|cool)\b|\bseems (good|promising|great|cool|nice|ok|okay|fine)\b",
}
SIGNAL_RX = {k: re.compile(v, re.I) for k, v in SIGNALS.items()}
# which store a platform-specific signal applies to
SIGNAL_STORE = {"apple_watch": "app_store", "wear_os_android_watch": "google_play"}


def tag_signals(text, store):
    out = []
    for k, rx in SIGNAL_RX.items():
        if k in SIGNAL_STORE and SIGNAL_STORE[k] != store:
            continue
        if rx.search(text):
            out.append(k)
    return out


# ---------------------------------------------------------------------------------------------------
# Competitor / alternative dictionary:  name -> (type, pattern, case_sensitive)
# "self" mentions are excluded per app through SELF_ALIASES.
# ---------------------------------------------------------------------------------------------------
_CTX = r"(?:from|to|than|like|using|used|use|tried|try|of|vs\.?|versus|with|by|and|or)"
COMPETITORS = {
    # AI / algorithmic planners
    "Fitbod": ("ai_planner", r"\bfit\s?bod\b", False),
    "FitnessAI": ("ai_planner", r"\bFitnessAI\b|\bFitness AI\b|\bFitness Ai\b", True),
    "SmartGym": ("ai_planner", r"\bsmart\s?gym\b", False),
    "Zing": ("ai_planner", r"\bZing\b|\bzing (ai|coach)\b", True),
    "Freeletics": ("ai_planner", r"\bfreeletics\b", False),
    "GymStreak": ("ai_planner", r"\bgym\s?streak\b", False),
    "Gravl": ("ai_planner", r"\bgravl\b", False),
    "Planfit": ("ai_planner", r"\bplanfit\b|\bPlan Fit\b", False),
    "BodBot": ("ai_planner", r"\bbod\s?bot\b", False),
    "MyFitCoach": ("ai_planner", r"\bmy\s?fit\s?coach\b", False),
    "Dr. Muscle": ("ai_planner", r"\bdr\.?\s?muscle\b", False),
    "JuggernautAI": ("ai_planner", r"\bjuggernaut\b|\bJAI\b", False),
    "Arise": ("ai_planner", rf"(?P<name>\bArise\b)(?= app)|\b{_CTX} (?P<name2>Arise\b)", True),
    "Muscle Monster": ("ai_planner", r"\bmuscle monster\b", False),
    "Alpha Progression": ("ai_planner", r"\balpha progression\b", False),
    "RP Hypertrophy": ("ai_planner", r"\bRP\b|renaissance periodization|\brp hypertrophy\b", True),
    "MacroFactor": ("ai_planner", r"\bmacro\s?factor\b", False),
    "Evolve AI": ("ai_planner", r"\bevolve\s?ai\b", False),
    "Muscle Booster": ("ai_planner", r"\bmuscle booster\b", False),
    "Tonal": ("hardware", r"\bTonal\b", True),
    # trackers / program libraries
    "Hevy": ("tracker", r"\bhevy\b", False),
    "Strong": ("tracker", rf"(?P<name>\bStrong\b)(?= (app|App)\b)|\b{_CTX} (?P<name2>Strong\b)(?![\s-]?(lifts|Lifts|er|ly|est))(?! (and|or|enough|core|body|foundation|emphasis|focus|suit|point|man|woman|person|women|men|start|base|legs|back|arms))", True),
    "StrongLifts": ("tracker", r"\bstrong\s?lifts?\b", False),
    "JEFIT": ("tracker", r"\bjefit\b|\bje fit\b", False),
    "Boostcamp": ("tracker", r"\bboost\s?camp\b", False),
    "Lyfta": ("tracker", r"\blyfta\b", False),
    "FitNotes": ("tracker", r"\bfit\s?notes\b", False),
    "Gymshark": ("tracker", r"\bgymshark\b", False),
    "Setgraph": ("tracker", r"\bsetgraph\b", False),
    "Liftoff": ("tracker", r"\bLiftoff\b", True),
    "Ladder": ("programs_coaching", rf"(?P<name>\bLadder\b)(?= (app|App|team|teams)\b)|\b{_CTX} (?P<name2>Ladder\b)", True),
    "Peloton": ("content_classes", r"\bpeloton\b", False),
    "Nike Training Club": ("content_classes", r"\bnike training( club)?\b|\bNTC\b|\bnike\b", False),
    "Apple Fitness+": ("content_classes", r"apple fitness(\s?\+| plus)?|\bfitness\s?\+|\bfitness plus\b", False),
    "Beachbody/BODi": ("content_classes", r"\bbeach\s?body\b|\bBODi\b", False),
    "Centr": ("content_classes", r"\bCentr\b", True),
    "Sweat": ("content_classes", r"\bSweat app\b|\bSWEAT\b(?= app)|\bKayla\b", True),
    "Aaptiv": ("content_classes", r"\baaptiv\b", False),
    "Les Mills": ("content_classes", r"\bles mills\b", False),
    "iFit": ("content_classes", r"\bifit\b", False),
    "Sworkit": ("content_classes", r"\bsworkit\b", False),
    "BetterMe": ("massmarket", r"\bbetter\s?me\b", False),
    "Noom": ("nutrition", r"\bnoom\b", False),
    "MyFitnessPal": ("nutrition", r"\bmy\s?fitness\s?pal\b|\bMFP\b", False),
    "Cronometer": ("nutrition", r"\bcronometer\b", False),
    "Lose It": ("nutrition", r"\blose\s?it!?(?= app)|\bLose It\b", True),
    # human coaching
    "Caliber": ("human_coaching", r"\bCaliber\b", True),
    "Future": ("human_coaching", rf"(?P<name>\bFuture\b)(?= (app|App|coach|trainer|fitness)\b)|\b{_CTX} (?P<name2>Future\b)(?! (updates?|versions?|releases?|plans?|workouts?|reference|use|me|self|goals?|features?))", True),
    "Trainwell/CoPilot": ("human_coaching", r"\btrainwell\b|\bco-?pilot\b", False),
    "Noom/other coach apps": ("human_coaching", r"\btrainerize\b|\btrue\s?coach\b|\beverfit\b|\bmy\s?pt\s?hub\b", False),
    "Human trainer (generic)": ("human_trainer_generic", r"(a|my|an|real|human|actual|in[\s-]person|hiring a|private|live) (personal )?trainer\b(?! (app|ai))|\bpersonal trainers? (is|are|was|were|cost|would|at|in|who|for \$|charges?)|(real|human|actual) coach", False),
    # general-purpose LLM assistants used as planners
    "ChatGPT / LLM assistant": ("llm_assistant", r"\bchat\s?gpt\b|\bGPT\b|\bgemini\b|\bclaude\b|\bgrok\b|\bopenai\b", False),
    # plain tools
    "Spreadsheet / notes / paper": ("plain_tools", r"\bspread\s?sheets?\b|\bexcel\b|\bgoogle sheets?\b|\bnotes app\b|\bnote\s?book\b|pen and paper|\bon paper\b|paper (log|notebook|journal)|\bapple notes\b", False),
    "YouTube / free videos": ("free_content", r"\byou\s?tube\b", False),
    # gym chains with their own apps
    "Planet Fitness": ("gym_chain", r"\bplanet fitness\b", False),
}
COMP_RX = {k: re.compile(p, 0 if cs else re.I) for k, (t, p, cs) in COMPETITORS.items()}


def mention_span(m):
    """Span of the competitor name inside a match (patterns with context words mark the name with a group)."""
    gd = m.groupdict()
    for g in ("name", "name2"):
        if gd.get(g) is not None:
            return m.span(g)
    return m.span()
SELF_ALIASES = {
    "Fitbod": ["Fitbod"], "FitnessAI": ["FitnessAI"], "SmartGym": ["SmartGym"], "Zing AI": ["Zing"], "Freeletics": ["Freeletics"],
    "GymStreak": ["GymStreak"], "Gravl": ["Gravl"], "Planfit": ["Planfit"], "BodBot": ["BodBot"], "MyFitCoach": ["MyFitCoach"],
    "Dr. Muscle": ["Dr. Muscle"], "JuggernautAI": ["JuggernautAI"], "Arise": ["Arise"], "Muscle Monster": ["Muscle Monster"],
    "Pro Gym Workout": [], "Caliber": ["Caliber"], "Future": ["Future"], "Trainwell": ["Trainwell/CoPilot"], "Aaptiv": ["Aaptiv"],
}

# Direction of a competitor mention, judged from the words right before / after the name.
_SW = r"(switch(ed|ing)?|swap(ped|ping)?|mov(ed|ing)|came|come|coming|convert(ed|ing)?|migrat(ed|ing)|transition(ed|ing)?|chang(ed|ing)|jump(ed|ing)?( ship)?)"
DIR_FROM_BEFORE = re.compile(
    rf"({_SW}( over| here)?( to (this|it|here)( app| one)?)? from|after (leaving|quitting|cancel(l)?ing|ditching|dropping)|used to use|was using|had been using|previously used|"
    r"left|ditch(ed|ing)|dropp(ed|ing)|cancel(l)?ed( my)?|delet(ed|ing)|uninstall(ed|ing)|replac(ed|es|ing)|instead of|rather than|years? (of|with|on|using)|months? (of|with|on|using)|"
    r"former|ex[\s-]|long[\s-]?time|convert from|refugee from)( the| my| using| a)?( app)?\s*$", re.I)
DIR_FROM_AFTER = re.compile(r"^\s*(app )?(user|subscriber|member|customer|convert|refugee)\b", re.I)
DIR_TO_BEFORE = re.compile(
    r"((switch(ed|ing)?|swap(ped|ping)?|mov(ed|ing)|go(ing)?|went|gone|head(ed|ing)|chang(ed|ing)|migrat(ed|ing)|jump(ed|ing)|return(ed|ing)?|revert(ed|ing)?|"
    r"stick(ing)?|stay(ing)?|stuck)( back| over)?( to| with)|back to|(cancel(l)?(ed|ing)|uninstall(ed|ing)|delet(ed|ing)) (this |it |and )?(for|to use|to go (back )?to|and (got|bought|downloaded|went (back )?(to|with)|use|using|am using))|"
    r"just (use|get|download)|better off (with|using)|(should have|should['’]?ve|wish i['’]?d?) (stayed|stuck) with)( the| my| using| a)?( app)?( called| like)?\s*$", re.I)
DIR_TO_AFTER = re.compile(r"^\s*(app )?(instead|it is\b)", re.I)
DIR_PREF_THIS_BEFORE = re.compile(
    r"((much |way |far |so much |a lot |even |miles |leagues |infinitely |definitely |significantly )?(better|superior|nicer|smarter|easier|simpler|cheaper|more [\w-]+( [\w-]+)?) (than|to)|beats|blows|ahead of|"
    r"(chose|choose|picked|pick|recommend( this| it)?|prefer( this| it)?|like( this| it)?) (this |it |this app |this one )?(over|to)|unlike|outperforms|puts)( the| my| using| a| apps like)?( app)?\s*$", re.I)
DIR_PREF_THIS_NEG = re.compile(r"(expensive|pricey|costly|buggy|complicated|confusing|clunky|limited|worse|slower|restrictive) (than|to)\s*(the |my )?$", re.I)
DIR_PREF_OTHER_BEFORE = re.compile(
    r"(not as good as|worse than|inferior to|no match for|(doesn['’]?t|does not|can['’]?t|cannot) (compare|compete) (to|with)|pales? in comparison to|recommend|go with|prefer|miss(ing)?|"
    r"(more expensive|pricier|costlier|buggier|clunkier|more limited|worse|slower) than)( the| my| using| a)?( app)?\s*$", re.I)
DIR_PREF_OTHER_AFTER = re.compile(
    r"^\s*(app )?((is|was|['’]s|are) (so |much |way |far |a lot |just |simply |still |honestly |actually |definitely |miles |leagues |infinitely )*(better|superior|cheaper|easier|free|the better|more)|"
    r"(does|did|has|have|had|offers?|gives?|lets?|allows?|provides?) (it|this|that|the same|all|more|better|a better|you|everything)|for free|(is|was) free)", re.I)


def mention_direction(text, start, end):
    """Classify one competitor mention.  Returns a set of labels out of
    from_competitor / to_competitor / prefers_this / prefers_other (may be empty)."""
    before = text[max(0, start - 90):start]
    after = text[end:end + 70]
    out = set()
    if DIR_PREF_THIS_BEFORE.search(before) and not DIR_PREF_THIS_NEG.search(before):
        out.add("prefers_this")
    if DIR_PREF_OTHER_BEFORE.search(before) or DIR_PREF_OTHER_AFTER.search(after) or DIR_PREF_THIS_NEG.search(before):
        out.add("prefers_other")
    if DIR_TO_BEFORE.search(before) or DIR_TO_AFTER.search(after):
        out.add("to_competitor")
    if (DIR_FROM_BEFORE.search(before) or DIR_FROM_AFTER.search(after)) and "to_competitor" not in out:
        out.add("from_competitor")
    return out
