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
                      r"|\blos(e|ing) (my|all|the|your) (data|progress|history|workouts?|streak|account)|\bsync|\bback(ed)?[\s-]?up|\bdeleted\b|disappear"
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
    "wearables": r"apple watch|(my|the|apple|galaxy|pixel|samsung|smart|garmin|wear os|a|your|on|with|from)\s?watch\b(?! (the|a|an|videos?|ads?|how|it|them|out|this|that))"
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
    "performance_battery": r"\bslow(ly|er)?\b|\blag(s|gy|ging)?\b|\bbattery\b|\bloading\b|\bloads?\b|takes forever|\bspinning\b|\bunresponsive\b|\bdrain",
    "feature_requests": r"\bwish\b|please add|would be (nice|great|good|cool|awesome|helpful|better|amazing|perfect)|\bmissing\b"
                        r"|\bneeds? (to (add|have|fix|improve|include|allow|let|make|update)|more (exercises|options|features|variety|customi[sz]ation)|better|an option|the ability|work)\b"
                        r"|\bshould (have|add|be able|allow|include|let)|would (love|like) (to|it|if|a|an|the|more)|\badd (a|an|the|more|some|option|ability|support|feature)"
                        r"|hope (they|you|to see)|feature request|\blacks?\b|\blacking\b|if only|(could|can) (you|we|they) (add|please|make)|it['’]?d be (nice|great|good|cool)"
                        r"|ability to|option to|no (way|option|ability) to|(doesn['’]?t|does not) (have|allow|let)"
                        r"|can['’]?t (even )?(add|change|edit|swap|customi[sz]e|create|adjust|select|choose|log|skip|reorder)|unable to (add|change|edit)"
                        r"|\bonly (complaint|issue|gripe|downside|thing|wish|problem|con)\b",
    "updates_redesign": r"\bupdat(e|es|ed|ing)\b|(new|latest|recent|newest|current) (version|update|changes?|release)|\bredesign|\bchang(ed|es)\b(?! my life)|\bused to\b"
                        r"|\bold(er)? (version|app|design|interface|layout|ui)|\bnew (design|interface|layout|ui|look|app)\b|bring (it )?back|\brevert|(went|gone|going) downhill"
                        r"|\bremoved?\b|took away|no longer|ever since|since the (last|latest|new|recent)|\boverhaul|roll(ed)?\s?back|\bdowngrad",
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
SIGNALS = {
    # quality of generated workouts and progression
    "workout_too_easy": r"too easy|not (challenging|hard|difficult) enough|barely (broke|break) a sweat|weights? (is|are|was|were)? ?(way |far |much )?too (light|low)|\bunderestimat|not (enough of )?a challenge",
    "workout_too_hard": r"too (hard|difficult|heavy|intense|advanced|much weight|many (sets|reps|exercises))|unrealistic|\boverestimat|impossible (weights?|workouts?|to (do|complete|finish))|way (more|heavier) than i can",
    "repetitive_same_exercises": r"\brepetitive|same (exercises?|workouts?|routine|things?|moves?|few exercises)( over and over| every)?|over and over|\bmonoton|no variety|lack of variety|not (enough|much) variety|gets? (boring|old|stale)|same \d+ exercises",
    "variety_praised": r"(love|like|great|good|nice|lots of|plenty of|so much|enjoy(ing)? the|keeps? (it|things) (fresh|interesting))\W+(the\W+)?variety|never (the same|boring|bored|get bored)|always (different|changing|something new|new)|mix(es|ing)? (it|things) up|keeps? (it|things) (fresh|interesting)",
    "wrong_weights_reps": r"(weights?|loads?|reps?) (recommendations?|suggestions?)[^.!?]{0,40}(off|wrong|too|inaccurate|unrealistic|random|all over|crazy|ridiculous|make no sense)"
                          r"|(recommend|suggest|start)(s|ed|ing)?[^.!?]{0,30}(too (heavy|light|much|little|low|high)|way (more|less)|(\d+) ?(lbs?|kg|pounds))|wrong weights?|weights? (is|are|was|were) (way |completely |totally )?(off|wrong)"
                          r"|(increase|jump|bump)(s|ed|ing)? (the )?weights? too (fast|quickly|much)|(doesn['’]?t|won['’]?t|never) (increase|progress|adjust)[^.!?]{0,20}weights?",
    "ignores_equipment": r"equipment (i|that i|we|my gym) (don['’]?t|do not|doesn['’]?t|does not) have|(don['’]?t|do not|doesn['’]?t|does not) have (the |that |this |those |any |access to )?(equipment|machines?)"
                         r"|ignor(e|es|ed|ing) (my |the )?(equipment|settings|preferences)|(still|keeps?|kept|always|constantly) (giv(es|ing)|suggest(s|ing)|recommend(s|ing)|add(s|ing)|includ(es|ing)|assign(s|ing)|program(s|ming)?)[^.!?]{0,60}(equipment|machines?|barbells?|cables?|bench|pull[\s-]?up bar|kettlebells?)"
                         r"|(not|isn['’]?t|aren['’]?t) available (at|in) my gym|even though i (selected|said|told|chose|picked|only have|have only|don['’]?t have)|despite (selecting|telling|saying|choosing|having)",
    "equipment_fit_praised": r"(based on|with|around|using|for|to) (the |my |whatever |what )?(equipment|machines)( i| you| that)?( have| available| own)?|whatever equipment|(hotel|home|garage|apartment|planet fitness|travel(l)?ing)[^.!?]{0,40}(gym|equipment|workouts?)|equipment (i|you) have|adjust(s|ed)? (to|for) (my|the|your) (equipment|gym)",
    "injury_limitations": r"\binjur|bad (knees?|back|shoulders?|hips?|wrists?|elbows?|ankles?)|(knee|back|shoulder|hip|wrist|elbow|neck|ankle|joint) (pain|problems?|issues?|surgery|replacement|injur)|\bsurger|\bdisab|\blimitations?\b"
                          r"|physical therap|\brehab|\bhernia|arthritis|pregnan|post[\s-]?partum|chronic (pain|illness)|\bscoliosis|\bsciatica|wheelchair|mobility (issues?|problems?|limitations?)|\bolder\b|over (50|60|70)|senior",
    "progression_overload": r"progressive overload|\bprogression\b|\bdeload|\bplateau|periodi[sz]ation|increas(e|es|ed|ing) (the |my )?(weights?|reps|load)|auto[\s-]?regulat|\bRPE\b|\bRIR\b|\bprogress(es|ed|ing)? (me|the weights?|you)|\bpushes me\b|\bvolume\b|\bmesocycle|\b1\s?RM\b",
    "customization_swap": r"\bswap|replac(e|ing) (an |the |any )?exercises?|\bsubstitut|\bcustomi[sz]|\bedit(ing)? (the |my |a )?(workouts?|plans?|routines?|programs?|exercises?)|can['’]?t (change|edit|swap|modify|adjust|remove|skip|reorder)|cannot (change|edit|swap|modify|adjust|remove|skip)"
                          r"|\bmodif(y|ied|ication)|\bflexib|own (workouts?|routines?|exercises?|programs?)|\badjust(s|ed|able|ing)?\b|exclude (an |the )?exercises?|\bremove (an |the )?exercises?",
    # trust in "AI"
    "ai_praised": r"(\bA\.?I\.?\b|algorithm)[^.!?]{0,60}(great|amazing|awesome|smart|accurate|spot on|impress|love|excellent|helpful|perfect|works|well|good|fantastic|incredible|brilliant|game[\s-]?changer|best)"
                  r"|(great|amazing|awesome|smart|accurate|impressive|love|excellent|helpful|perfect|good|fantastic|incredible|brilliant|best)[^.!?]{0,40}(\bA\.?I\.?\b|algorithm)|takes? (all )?the (guess\s?work|thinking|planning) out"
                  r"|(don['’]?t|do not|without) hav(e|ing) to (think|plan)|no (thinking|planning|guess\s?work)|like (having )?(a|my own|your own) (personal )?trainer",
    "ai_distrust": r"not (really |actually |even |truly )?(an? )?(real |true |actual )?A\.?I\.?\b|(isn['’]?t|is not|no|zero|nothing) (real|actual|true|really|actually) (A\.?I\.?|intelligen)|so[\s-]called \W?A\.?I|[\"“”']A\.?I\.?[\"“”']"
                   r"|\bA\.?I\.?\b[^.!?]{0,50}(gimmick|joke|fake|useless|dumb|stupid|bad|terrible|wrong|nonsens|garbage|trash|hallucinat|buzzword|marketing|lazy|lacking|broken|doesn|does not|can['’]?t|cannot|isn['’]?t|is not|not (very |that )?(smart|intelligent|good|helpful|useful)|sucks|slop|misleading|laughable|horrible|awful|worst)"
                   r"|(gimmick|joke|fake|useless|dumb|stupid|terrible|garbage|trash|buzzword|marketing|lazy|worst|horrible|awful|misleading)[^.!?]{0,30}\bA\.?I\.?\b|cookie[\s-]?cutter|\bgeneric (workouts?|plans?|programs?|routines?|responses?|answers?|advice)"
                   r"|(just|simply|basically|only|merely) (a |an )?(random|generic|templates?|pre[\s-]?(made|set|built|determined|written)|canned)|random (exercises|workouts)|not (really |actually |truly |at all )?(personali[sz]ed|tailored|customi[sz]ed)|chat\s?gpt|\bGPT\b|\bchat\s?bot",
    # human coaching
    "coach_value": r"\baccountab|check(s|ed|ing)?[\s-]?ins?\b|my (coach|trainer)[^.!?]{0,80}(great|amazing|awesome|best|love|fantastic|incredible|wonderful|responsive|knowledgeable|supportive|attentive|helpful|listens?|adjust|tailor|motivat|encourag|pushes|understands?|personal)"
                   r"|(form|video) (check|feedback|review|critique|correction)s?|(real|actual|human|live) (person|coach|trainer|human)|responds? (quickly|fast|promptly|right away|within)|personal(ized)? attention|keeps? me (accountable|on track|motivated|going|consistent)",
    "coach_disappointment": r"(coach|trainer)[^.!?]{0,70}(never|didn['’]?t|did not|doesn['’]?t|does not|stopped|slow to|ghost|unrespons|generic|copy|canned|automated|\bbot\b|changed|left|quit|switched|reassign|replac|ignored|no response|not respon|rarely|barely|took (days|a week|weeks|forever)|days to|cookie)"
                            r"|(new|different|another|second|third|fourth|multiple|several) (coach|trainer)s?|(coach|trainer) (left|quit|was let go|got fired|no longer|moved on)|lost my (coach|trainer)|(same|generic|cookie[\s-]?cutter|copy[\s-]?(and[\s-]?)?paste|recycled)[^.!?]{0,30}(workouts?|plans?|programs?)[^.!?]{0,40}(coach|trainer)"
                            r"|not worth (the money|it)[^.!?]{0,60}(coach|trainer)|(coach|trainer)[^.!?]{0,60}not worth",
    # paywall, trial, price
    "paywall_before_value": r"(pay|subscri|credit card|payment|card (info|details|number)|pay\s?wall|purchase)[^.!?]{0,60}(before|up\s?front|just to|to (even )?(see|try|use|start|access|view|get|do anything))"
                            r"|(can['’]?t|cannot|couldn['’]?t|unable to) (even )?(see|try|use|start|access|view|do anything|get past)[^.!?]{0,60}(pay|subscri|credit card|trial|premium|purchase)"
                            r"|(not|isn['’]?t|nothing is|nothing['’]?s) (actually |really |even )?free|(says?|claims?|advertis\w+|listed as|labell?ed)[^.!?]{0,20}free|free to download|\bbait|\btrick(ed|s|y)?\b|\bdecepti|\bmislead|hidden (fees?|costs?|charges?|subscription)"
                            r"|(after|spent|wasted?|waste of|took|answer(ed|ing)?|fill(ed|ing)? out|went through|complet(ed|ing))[^.!?]{0,50}(quiz|questions?|survey|questionnaire|onboarding|set\s?up|minutes)[^.!?]{0,80}(pay|subscri|trial|\$|premium|purchase|price|money)|waste of (my )?time|everything (is |['’]s )?(locked|behind)|behind (a )?pay\s?wall|locked behind",
    "free_tier_praised": r"free (version|tier|plan|features?)[^.!?]{0,50}(great|good|enough|plenty|generous|amazing|all (you|i) need|works|fine|awesome|solid|excellent)|(great|good|enough|plenty|generous|amazing|awesome|solid|excellent)[^.!?]{0,30}free (version|tier|plan)"
                         r"|(don['’]?t|do not|didn['’]?t|without) (even )?(need|have|having|paying)[^.!?]{0,20}(to pay|premium|subscri|pro\b)|(completely|totally|actually|100%|truly) free|for free\b|no (pay\s?wall|subscription|ads)",
    "trial_billing_dispute": r"charged[^.!?]{0,60}(without|after cancel|before|even though|twice|again|full|year|annual|anyway|immediately|during|trial)|(cancel(l)?ed|cancel)[^.!?]{0,60}(still|charged|anyway|couldn['’]?t|can['’]?t|impossible|difficult|hard|no way|won['’]?t let)"
                             r"|\brefund|auto[\s-]?renew|unauthori[sz]ed|\bscam|rip[\s-]?off|\bfraud|double[\s-]?charg|took (my|the) money|stole|\bdispute|(free )?trial[^.!?]{0,60}(charged|charge me|billed|didn['’]?t|no way to cancel|can['’]?t cancel)|charge(d)? (me|my (card|account))",
    "price_too_high": r"too (expensive|pricey|costly|much (money|for))|over[\s-]?priced|\bpricey\b|not worth (the |it|\$|that|paying)|(price|cost|subscription)[^.!?]{0,25}(increase|hike|went up|gone up|going up|doubled|tripled|jump|raised|ridiculous|outrageous|insane|crazy|steep|too high|absurd)"
                      r"|raised? (the |their )?prices?|expensive for what|can['’]?t afford|(way|far) too much|\bgreedy|money grab|cash grab",
    "price_worth_it": r"worth (it|every|the (money|price|cost|subscription|investment))|well worth|(good|great|excellent|best|amazing) value|\baffordable|cheap(er)? than[^.!?]{0,30}(trainer|coach|gym|pt\b)|reasonabl[ey] (priced|price)|\bbargain|fraction of the (cost|price)|best (money|investment|purchase)|(happily|gladly|happy to|glad to) pay",
    "lifetime_onetime": r"life[\s-]?time|one[\s-]time (purchase|payment|fee|price|cost)|(buy|pay|purchase) (it )?once|\bno subscription|subscription[\s-]free|tired of subscriptions|not another subscription|everything is a subscription",
    "price_points_mentioned": r"\$\s?\d+(\.\d\d)?|\d+ ?(dollars|bucks|usd|eur|euros|gbp|pounds? (a|per) (month|year)|£|€)|[£€]\s?\d+",
    # watches and platforms
    "apple_watch": r"apple watch|\bwatch\s?os\b|(my|the|a|on|with|from|your)\s?watch\b(?! (the|a|an|videos?|ads?|how|it|them|out|this|that))|watch (app|face|support|integration|version|sync|companion|complication|connect)|iwatch",
    "wear_os_android_watch": r"wear\s?os|galaxy watch|pixel watch|samsung watch|android watch|(my|the|a|on|with|from|your|smart)\s?watch\b(?! (the|a|an|videos?|ads?|how|it|them|out|this|that))|watch (app|face|support|integration|version|sync|companion|connect)",
    "watch_pain": r"watch[^.!?]{0,90}(crash|bug|\bsync|freez|disconnect|doesn['’]?t|does not|won['’]?t|not work|broken|glitch|lag|slow|drain|unreliable|missing|no support|wish|please|need|useless|terrible|awful|fail|stop|can['’]?t|cannot|never|issue|problem|limited|clunky|frustrat)"
                  r"|(crash|bug|\bsync|freez|disconnect|doesn['’]?t|does not|won['’]?t|not work|broken|glitch|lag|unreliable|missing|no support|wish|please|need|useless|terrible|fail|can['’]?t|cannot|issue|problem|limited|clunky|frustrat|no)[^.!?]{0,60}watch\b",
    "watch_praise": r"watch[^.!?]{0,60}(great|love|awesome|amazing|perfect|seamless|works (well|great|perfectly|flawlessly)|excellent|fantastic|best|convenient|game[\s-]?changer)|(great|love|awesome|amazing|perfect|seamless|excellent|fantastic|best)[^.!?]{0,30}(apple )?watch (app|integration|support)",
    "other_wearables": r"\bgarmin\b|\bfitbit\b|\bwhoop\b|\boura\b|\bpolar\b|\bcoros\b|\bamazfit\b|\bsamsung health\b",
    "health_platform_sync": r"apple health|health\s?kit|health connect|google fit|samsung health|\bstrava\b|health app",
    # beginners / guidance
    "beginner_guidance": r"\bbeginners?\b|new to (the gym|working out|lifting|fitness|weight|exercise|strength|gym)|never (been to|lifted|worked out|used a gym)|gym anxiety|intimidat|(don['’]?t|didn['’]?t) know (what|where|how)|no idea (what|where|how)|\bnewbie|\bnovice|tells? me (exactly )?what to do|what to do (at|in) the gym",
    # inorganic / prompted review cues
    "incentive_or_prompt_mention": r"(asked|asking|asks|prompt(ed|s|ing)?|made|forced|forcing|forces|told|begg(ed|ing)|nagg(ed|ing)|pester(ed|ing)|bugg(ed|ing)|pushed|pushing|requir(ed|es|ing)|want(s|ed)?|had|have|keeps? asking)( me| us| you)?( to)? (rate|review|leave a (review|rating)|give (a |it |them |this )?(5|five|a (good|review|rating)|stars?))"
                                   r"|(rat(e|ed|ing)|review(ed|ing)?|(5|five)[\s-]stars?)[^.!?]{0,40}(to (unlock|get|access|continue|remove|use|see|open|start|proceed|claim)|for (a |an |the |my |some )?(free|reward|bonus|coins?|gems?|xp|points?|premium|discount|trial|extra|unlock))"
                                   r"|in (exchange|return) for|(unlock|reward|bonus|free (week|month|premium|access|trial))[^.!?]{0,40}(rat(e|ing)|review|(5|five) stars?)|pop[\s-]?up[^.!?]{0,40}(rat(e|ing)|review)|before i('?ve| have)? (even )?(used|tried|started|opened)",
    "early_use_review": r"just (downloaded|installed|started|got|began|signed up|joined)|(haven['’]?t|have not|havent) (even )?(used|tried|started|done)|first (day|workout|impression|time using|week)|day (one|1|2|two)\b|only (used|been using|had)[^.!?]{0,20}(day|week|once|twice|couple)"
                        r"|so far|will update|we['’]?ll see|let['’]?s see|looks (good|promising|great|cool)|seems (good|promising|great|cool|nice|ok|okay|fine)",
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
