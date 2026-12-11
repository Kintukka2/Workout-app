#!/usr/bin/env python3
"""Tagging rules for the program-led / creator-led / brand training app review study.

THEMES  : the shared theme dictionary of the project README (exact theme names), keyword lists
          extended where needed.  One review can carry several themes.
SEG_TAGS: extra, study-specific tags (prefix seg_) used for the cross-segment questions
          (gym vs home, weight logging, coach personality, structure, music, video quality,
          price increases, cancellation trouble, content removed / paywalled).
COMPETITORS: named apps / services / creators counted when they appear in another app's reviews.

All patterns are applied to "title + text", lower-cased unless the pattern is marked case-sensitive.
"""
import re

I = re.I

THEMES = {
    "pricing_paywall": r"\bprice[sdy]?\b|\bpricing\b|expensive|overpriced|pricey|subscription|subscrib|pay ?wall|\bpremium\b|\bpay(ing|s|ment|ments)?\b|\bpaid\b|free version|lifetime|\bcosts?\b|\bcostly\b|\bworth\b|membership|\bfees?\b|\$\s?\d|\d+ ?(dollars|bucks)|per (month|year)|a (month|year)\b|/ ?(mo|month|yr|year)\b|not free|no longer free|money",
    "billing_cancel_refund": r"cancel|refund|\bcharg(e|ed|es|ing)\b|\btrial\b|\bbill(ing|ed)\b|\brenew|scam|unauthori[sz]ed|rip.?off|ripped off|fraud|money back|took (my )?money|steal|stole|theft",
    "ads": r"\bads?\b|\badvert|commercials?\b",
    "bugs_crashes": r"crash|\bbugs?\b|\bbuggy\b|freez|frozen|glitch|\bbroken\b|\berrors?\b|does(n'?t| not) work|not working|won'?t (load|open|play|start|let me|work|connect|save|cast)|stopped working|keeps? (closing|stopping|kicking|logging me out|freezing|crashing|buffering)|black screen|blank screen|unusable|can'?t (even )?(open|log ?in|play|load|access)",
    "data_loss_sync": r"\bsync|back ?up|restor(e|ed|ing)\b|disappear|wiped|erased|lost (all|my|everything|the|years|months|weeks)\b(?! (weight|\d))|(data|progress|history|workouts?|streak|logs?|stats|records?|everything) (is|are|was|were|has|have|got|all)? ?(been )?(gone|lost|missing|deleted|wiped|erased|reset)|didn'?t (save|record|log|count)|not (saving|recording|logging|tracking|counting)|doesn'?t (save|record|log|count)",
    "export_import": r"\bexport|\bimport(ed|ing|s)?\b|\bcsv\b|\btransfer|\bmigrat",
    "logging_ux_speed": r"easy to (use|navigate|follow|understand|log|track)|user.?friendly|intuitive|\bsimple\b|clunky|confus|interface|too many (taps|clicks|steps)|\bquick(ly)?\b|navigat|\bui\b|\bux\b|layout|hard to (find|use|navigate|figure|follow)|difficult to (find|use|navigate|figure|follow)|cumbersome|complicated|straightforward|seamless|well designed|well.?organized|organi[sz]ed|clean design|sleek",
    "exercise_library": r"exercise library|custom exercise|\bvideos?\b|animations?|instructions?|\bform\b|demonstrat|\bdemos?\b|tutorial|how to do|substitut|swap(ping|ped)? (out )?(an? |the )?(exercise|move)|alternative (exercise|move)s?|modif(y|ication|ications)",
    "programs_plans": r"\bprograms?\b|\bprogrammes?\b|\bprogramming\b|\broutines?\b|\bplans?\b|\btemplates?\b|\bsplits?\b|\bppl\b|5x5|push.?pull|\bschedule|\bchallenges?\b|\bseries\b|week(ly)? (plan|schedule)",
    "progress_analytics": r"\bprogress\b|\bcharts?\b|\bgraphs?\b|\bstats\b|statistics|\bprs?\b|personal (record|best)s?|\brecords?\b|\bhistory\b|1 ?rm\b|one rep max|\btrack(s|ing|ed|er)?\b|\bmetrics\b|\bdata\b|\binsights?\b",
    "ai_recommendations": r"\ba\.?i\.?\b|\balgorithm|recommendations?\b|recommended (workouts?|weights?|classes|for me|for you)|suggest(s|ed|ions?|ing)? (weights?|workouts?|classes|a |the )|\bgenerat(e|ed|es|or|ing)\b|personali[sz]|\badaptive\b|\badapts?\b|tailor(ed|s)?\b|customi[sz]ed (plan|workout|program)|smart (coach|trainer|workout)",
    "wearables": r"apple watch|\b(my|the|a|your) watch\b|watch (app|face|os|integration|connectivity|support)|smart ?watch|wear ?os|garmin|fitbit|\bwhoop\b|heart ?rate|\bhr (monitor|zone|data)\b|\boura\b|galaxy watch|pixel watch|samsung watch|watchos|\bwearable",
    "integrations_health": r"apple health|health ?kit|health connect|google fit|\bstrava\b|my ?fitness ?pal|\bmfp\b|health app|samsung health|\bintegrat",
    "social_community": r"\bfriends?\b|\bsocial\b|\bfeed\b|\bshar(e|es|ed|ing)\b|communit|leader ?board|teammates?|team chat|group chat|\bchat\b|high.?fives?|\bkudos\b|\bforum",
    "coaching_human": r"\bcoach(es|ing|ed)?\b|\btrainers?\b|accountab|personal training",
    "motivation_results": r"motivat|\bresults?\b|\bgains?\b|\bstronger\b|lost (weight|\d+|over|about|almost|nearly|so much weight|a lot of weight)|los(e|ing) weight|weight loss|pounds? (down|lost)|down \d+ ?(lbs?|pounds|kg)|consisten|\bstreaks?\b|best shape|changed my life|life.?chang|transform|\btoned?\b|confiden|inspir|encourag|feel (so much |so |much )?(better|great|amazing|strong)|difference in my",
    "content_quality": r"\bclass(es)?\b|instructors?|video quality|\bmusic\b|\bvariety\b|playlists?|\bcontent\b|\bboring\b|repetitive|production|\bworkouts? (are|is) (so |really |very |super )?(great|amazing|awesome|good|fun|challenging|effective|hard|tough|killer|fantastic|excellent|boring|repetitive|easy)|well (made|produced|filmed)",
    "customer_support": r"\bsupport\b|customer (service|care)|\brespon(se|ses|d|ded|ding|sive)\b|\bemail(ed|s|ing)?\b|\bcontact(ed|ing)?\b|help ?desk|reached out|reach out|\bticket|no (reply|answer)|never (heard|got) back|got back to me",
    "account_login": r"\blog ?in\b|\blogin\b|\blogged (in|out)\b|\blogging (in|me out)\b|\baccount\b|sign.?(in|up)|\bsigned (in|up|out)\b|password|verification|\bverify\b|\bregister",
    "performance_battery": r"\bslow(ly|er)?\b|\blag(s|gy|ging)?\b|battery|\bloading\b|\bloads?\b|buffer|takes forever|spinning|drain",
    "feature_requests": r"\bwish(ed|es|ing)?\b|please add|would be (nice|great|awesome|cool|helpful|good|amazing|better)|would love (to see|it if|a |an |the |for|more|to be able|to have)|\bmissing\b|needs? (to (add|have|be able|fix|include|improve|let|allow|make|offer|bring|update)|an? (option|way|feature|setting|update)|more|better|some)\b|should (add|have|be able|allow|let|offer|include|make|bring)|option to|ability to|feature request|\bsuggestions?\b|bring back|\blacks?\b|lacking|no way to|no option|can'?t (even )?(change|edit|swap|skip|log|track|customi[sz]e|add|see|filter|search|adjust|reorder|choose|select)|unable to (change|edit|swap|skip|log|track|adjust)|hop(e|ing) (they|you|to see|for)|if only|could (you |we )?(please )?(add|have|make)|only (complaint|thing|issue|problem|downside|gripe|critique)|one (complaint|thing|issue|suggestion|request|downside)",
    "updates_redesign": r"\bupdat(e|es|ed|ing)\b|new version|latest version|old version|previous version|redesign|\bchanged?\b|\bchanges\b|used to\b|new (layout|design|look|interface|format|ui|app)|revamp|overhaul|since the (last|latest|recent|new)|no longer|anymore|go back to the (old|way)|bring back|rebrand|downgrade|ruined|was better|worse (now|than)",
    "offline": r"offline|no internet|without (wi-?fi|internet|service|signal|a connection|connection|data)|no (wi-?fi|service|signal|connection|reception)|download(ed|ing|s)? (the |a |my )?(workouts?|classes|class|videos?|sessions?)|airplane mode|\bcellular\b",
    "timers_tools": r"\btimers?\b|rest (time|period|interval)s?|plate calc|super ?sets?|warm.?ups?|\brpe\b|stopwatch|countdown|\binterval",
    "nutrition": r"\bmeals?\b|calorie|\bmacros?\b|\bdiet(s|ing)?\b|recipes?|nutrition|\bfood\b|\beating\b|protein|grocery",
    "beginners": r"beginner|new to (the gym|working out|lifting|fitness|weights|strength|exercise|this)|just start(ed|ing)|\bnewbie|never (worked out|lifted|been to|exercised)|starting out|first time|getting back into|get back into|intimidat|\bnovice",
}

SEG_TAGS = {
    # setting ("home gym" is counted as home, see tag_review)
    "seg_gym_setting": r"\bgyms?\b|barbell|squat rack|power rack|\bmachines?\b|\bcables?\b|bench press|leg press|\bsmith\b|planet fitness|la fitness|equinox|24 hour fitness|anytime fitness|gym.?goer|commercial gym|free weights",
    "seg_home_setting": r"at home|home workouts?|from home|home gym|living room|garage|apartment|no equipment|minimal equipment|bodyweight|body weight|small space|hotel|travel(l)?ing|\btravel\b|basement|in my (house|bedroom|room|kitchen|backyard)|at-home|own home|\bwfh\b|work from home",
    "seg_weight_logging": r"(log|track|record|enter|input|save|remember|keep(ing)? track of|sav|writ)(s|e|ing|ged|ed|es)? (down )?(my |the |your |our |all (my )?|what )?(weights?|reps|sets|lifts|numbers|loads?|progression|lbs|pounds)\b|weight (track|log|history|record|input|entry)|progressive overload|previous (weights?|workouts?|sessions?|lifts?|numbers)|last (time|week|session|workout)'?s? ?(weights?|numbers|i (did|used|lifted))|what (weight )?i (used|lifted|did) last|\bprs?\b|personal (record|best)s?|1 ?rm\b|one rep max|\blogging\b|\blog(ged)? (my |the |a )?(workouts?|exercises?|sets?)|workout log|how much (weight )?i (lifted|used)|weights? (i|you) (used|lifted)|track(ing)? (my )?(lifts|strength|weights)",
    "seg_structure": r"structur|don'?t have to think|not having to think|without (having to )?think|no thinking|takes? (all )?the (guess ?work|thinking|planning)|guess ?work|tells? (me|you) (exactly )?what to do|told what to do|planned (out )?for (me|you)|laid out|mapped out|follow.?along|just (show up|press play|hit play|open the app)|show up and|press play|new workouts? (every|each) (week|day)|weekly (plan|schedule|workouts?|program)|programm(ed|ing)|progressive|plan my (own )?workouts?",
    "seg_music": r"\bmusic\b|playlists?|spotify|apple music|\bsongs?\b|soundtrack",
    "seg_video_quality": r"video quality|production|well (filmed|produced|shot)|camera (angle|work)s?|audio (quality|cue|cues|coach|coaching|guid)|sound quality|voice.?over|voice (cue|coach|guid)|\bcues?\b|cueing|demo videos?|video demos?|demonstration|streaming quality|\bhd\b|\b4k\b|resolution|\bcast(ing)?\b|chromecast|airplay|\broku\b|fire ?(tv|stick)|apple tv|smart tv|\btv app\b|on (my|the) tv",
    "seg_coach_personality": None,  # special rule, see tag_review
    "seg_price_increase": r"price (increase|hike|jump|bump|change|went up|has gone up|going up|goes up|keeps? going up|rais|doubl|tripl)|(rais(e|ed|ing)|increas(e|ed|ing)|doubl(e|ed|ing)|tripl(e|ed|ing)|hik(e|ed|ing)|jack(ed|ing) up|upp(ed|ing)) (the |their |my |your )?(price|cost|subscription|rate|fee|membership)s?|more expensive (now|than (before|it was|last|it used))|used to (be|cost|pay) \$?\d|went (up )?from \$?\d|grandfather|legacy (price|pricing|rate|member|plan)|(price|cost|subscription|rate) (has |have |had |just |recently |nearly |almost |more than )*(went|gone|go|goes|going|shot|jumped|doubled|tripled|increased) ?(up)?",
    "seg_cancel_difficulty": r"(can'?t|cannot|couldn'?t|could not|unable to|impossible to|hard to|difficult to|no way to|won'?t let me|not able to|tr(ied|ying) to|how (do i|to)|no option to) cancel|cancel(l)?ed (but|and|yet) (i |they |was |still |got |i'?m |am |it )|still (being |getting |got |been |was |am |get )?(charged|billed)|charged (me )?(after|even though|without|again|twice|anyway|for (a|another|the|an) (whole |full |entire )?(year|annual))|auto.?renew|no refund|refus(e|ed|ing|es) (to )?(give |issue |provide |process )?(me )?(a |my |any )?refund|(won'?t|wouldn'?t|would not|will not|didn'?t|did not|never) (give |issue |provide )?(me )?(a |my )?refund|free trial.{0,60}charged|charged.{0,60}free trial|without (my )?(consent|permission|authori[sz]ation|notice|warning|notif|knowledge|telling)|before (the |my )?(free )?trial (ended|was over|is over|expired)",
    "seg_content_removed": r"(removed|took away|taken away|taking away|got rid of|getting rid of|discontinued|eliminated|stripped|gutted)|no longer (available|free|have|has|offer|offers|include|includes|able|there|an option|in the app)|used to be (free|able|included)|(was|were) free|behind a pay ?wall|pay ?walled|bring (it |them |that |this |the .{0,30})?back|where did .{0,40} go|(is|are|were|was) (all |now )?gone|now (you|i|we) have to pay|locked (behind|out)|now (locked|premium|paid|requires)",
}

# coach-personality: a coach / trainer / instructor (or a named face of the brand) praised or criticised
# for who they are, within the same sentence.
COACH_WORD = re.compile(r"\b(coach(es)?|trainers?|instructors?|whitney|kayla|kelsey|krissy|joe|chris|hemsworth|autumn|shaun|tunde|cody|robin|adrian|ally|ben|jess|denis|matty|callie|olivia|emma|rebecca|andy|rad|selena|jermaine|bakari|kirsten|brynn|lauren|sasha|neen|corey|elise|kelly|nicole|sam|maia|zack|jenna|katie|marcus|kendall|tony|chalene|amoila|megan|lacey|joel|jericho|lita|idalis|elizabeth|emily)\b", I)
PERSONALITY_WORD = re.compile(r"\b(love|loves|loved|adore|obsessed|amazing|awesome|incredible|fantastic|wonderful|the best|best|favorite|favourite|motivat\w*|encourag\w*|inspir\w*|energy|energetic|personality|personalities|vibes?|funny|fun|positive|uplifting|knowledgeable|relatable|genuine|authentic|real|kind|sweet|annoying|talks? too much|chatty|cringe|irritating|voice)\b", I)

# name -> (pattern, flags). Case-sensitive patterns for names that are also ordinary words.
COMPETITORS = {
    "Ladder": (r"\bLADDER\b|\bLadder app\b|(?<=[a-z,] )Ladder\b", 0),
    "Nike Training Club": (r"nike training|\bntc\b|\bnike\b(?! run)(?! ?\+? ?run)", I),
    "FitOn": (r"\bFitOn\b|\bFiton\b|\bFITON\b|\bFit On\b|\bfiton\b", 0),
    "Peloton": (r"peloton", I),
    "Sweat": (r"\bSWEAT\b|\bSweat app\b|sweat with kayla|\bKayla\b|\bkayla itsines\b|Itsines|\bBBG\b|(?<=[a-z,] )Sweat\b(?! (it|and|a lot|so|with|Den))", 0),
    "SHRED": (r"\bSHRED\b|\bShred app\b|(?<=[a-z,] )Shred\b(?! (it|fat|my|the))", 0),
    "V Shred": (r"v ?shred", I),
    "Alive (Whitney Simmons)": (r"whitney simmons|alive app|\bAlive by\b|(?<=[a-z,] )Alive\b", 0),
    "Centr": (r"\bcentr\b|hemsworth", I),
    "EvolveYou": (r"evolve ?you|tone (&|and|n) sculpt|krissy cela", I),
    "BODi / Beachbody": (r"\bbodi\b|beach ?body|\bBOD\b|p90x|insanity|21 day fix|\bT25\b|80 day obsession|\bLIIFT", I),
    "Playbook": (r"\bPlaybook\b", 0),
    "Bodybuilding.com": (r"bodybuilding\.com|\bbodyfit\b|\bbb\.com\b|bodybuilding'?s? app", I),
    "Tonal": (r"\btonal\b", I),
    "Keep": (r"\bKeep (Trainer|app|Fitness)\b", 0),
    "Apple Fitness+": (r"fitness ?\+|fitness plus|apple fitness|apple'?s fitness", I),
    "Gymondo": (r"gymondo", I),
    "The Body Coach": (r"(?<!beach)(?<!beach )\bbody coach|joe wicks", I),
    "Hevy": (r"\bhevy\b", I),
    "Strong (tracker)": (r"\bStrong app\b|\bStrong App\b|\bStrongApp\b|\bapp Strong\b|(?<=[a-z,] )Strong\b(?= (and|or|&|,|is|was|app|has|does|for tracking|to track|to log))", 0),
    "Fitbod": (r"fitbod|fit bod\b", I),
    "JEFIT": (r"jefit", I),
    "StrongLifts": (r"strong ?lifts", I),
    "Boostcamp": (r"boost ?camp", I),
    "Caliber": (r"\bCaliber\b", 0),
    "Future": (r"\bFuture app\b|\bFuture (coach|trainer|fitness)\b|(?<=[a-z,] )Future\b(?= (and|or|,|is|was|app|coach))", 0),
    "Alpha Progression": (r"alpha progression", I),
    "Gymshark": (r"gymshark", I),
    "MacroFactor": (r"macro ?factor", I),
    "RP Hypertrophy": (r"\bRP (hypertrophy|app|strength)\b|renaissance periodization", I),
    "Freeletics": (r"freeletics", I),
    "Les Mills": (r"les ?mills", I),
    "obe": (r"\bob[eé] fitness\b|\bobé\b|\bObe\b", 0),
    "Daily Burn": (r"daily ?burn", I),
    "Tone It Up": (r"tone it up|\bTIU\b", I),
    "Alo Moves": (r"alo moves", I),
    "Aaptiv": (r"aaptiv", I),
    "Openfit": (r"open ?fit\b", I),
    "iFit": (r"\bi-?fit\b", I),
    "Mirror / lululemon Studio": (r"\bthe Mirror\b|\bMirror\b(?= (app|and|or|,|is|was))|lululemon studio", 0),
    "Tempo": (r"\bTempo\b(?= (app|and|or|,|is|was|studio|move))", 0),
    "Hydrow": (r"hydrow", I),
    "Echelon": (r"echelon", I),
    "Zwift": (r"zwift", I),
    "YouTube": (r"you ?tube", I),
    "Instagram / TikTok": (r"instagram|\binsta\b|tik ?tok", I),
    "Planet Fitness": (r"planet fitness", I),
    "Orangetheory": (r"orange ?theory|\bOTF\b", I),
    "CrossFit": (r"cross ?fit", I),
    "F45": (r"\bf45\b", I),
    "ClassPass": (r"class ?pass", I),
    "Trainerize": (r"trainerize", I),
    "TrueCoach": (r"true ?coach", I),
    "TrainHeroic": (r"train ?heroic", I),
    "Caroline Girvan": (r"caroline girvan|\bCGX\b", I),
    "Sydney Cummings": (r"sydney cummings", I),
    "MadFit": (r"\bmad ?fit\b", I),
    "Chloe Ting": (r"chloe ting", I),
    "Pamela Reif": (r"pamela reif", I),
    "growwithjo": (r"grow ?with ?jo", I),
    "Stronger by the Day": (r"stronger by the day|meg ?squats|\bSBTD\b", I),
    "Paragon": (r"\bParagon\b", 0),
    "Jeff Nippard": (r"nippard", I),
    "Sculpt Society": (r"sculpt society", I),
    "Melissa Wood Health": (r"melissa wood|\bMWH\b", I),
    "Madeline Moves": (r"madeline moves", I),
    "Fiit": (r"\bFiit\b|\bFIIT\b", 0),
    "Down Dog": (r"down ?dog\b", I),
    "Asana Rebel": (r"asana rebel", I),
    "8fit": (r"\b8fit\b", I),
    "BetterMe": (r"better ?me\b", I),
    "Muscle Booster": (r"muscle booster", I),
    "Noom": (r"\bnoom\b", I),
    "WeightWatchers": (r"weight ?watchers|\bWW app\b", I),
    "MyFitnessPal": (r"my ?fitness ?pal|\bmfp\b", I),
    "Strava": (r"\bstrava\b", I),
    "Fitbit": (r"fitbit", I),
    "Garmin": (r"garmin", I),
    "WHOOP": (r"\bwhoop\b", I),
    "ChatGPT / AI chatbot": (r"chat ?gpt|\bgpt\b|\bclaude\b|\bgemini\b", I),
    "Trainwell / CoPilot": (r"trainwell|\bCoPilot\b", 0),
    "JuggernautAI": (r"juggernaut", I),
    "Dr. Muscle": (r"dr\.? muscle", I),
    "Gymverse": (r"gymverse", I),
    "Lyfta": (r"\blyfta\b", I),
    "Planfit": (r"planfit", I),
    "Street Parking": (r"street parking", I),
    "SugarWOD": (r"sugar ?wod", I),
    "Pvolve": (r"p\.?volve", I),
    "Barre3": (r"barre ?3", I),
    "Supernatural": (r"\bSupernatural\b", 0),
    "Google Fit / Samsung Health": (r"google fit|samsung health", I),
    "personal trainer (human)": (r"personal trainer|real trainer|in.?person trainer", I),
    "pen and paper / notes / spreadsheet": (r"spreadsheet|\bexcel\b|google sheets|notes app|(in|on) (my )?(phone'?s? )?notes\b|pen (and|&|or) paper|notebook|piece of paper|paper (log|journal)|writ(e|ing) (it|them|everything|things|my \w+) down", I),
}

# coarse type of each counted name (for reading the competitor table)
COMPETITOR_TYPE = {}
for _n in COMPETITORS:
    COMPETITOR_TYPE[_n] = "training_app_or_service"
for _n in ("YouTube", "Instagram / TikTok", "Caroline Girvan", "Sydney Cummings", "MadFit", "Chloe Ting", "Pamela Reif", "growwithjo"):
    COMPETITOR_TYPE[_n] = "free_content_or_creator"
for _n in ("Fitbit", "Garmin", "WHOOP", "Google Fit / Samsung Health", "Strava"):
    COMPETITOR_TYPE[_n] = "wearable_or_health_platform"
for _n in ("MyFitnessPal", "Noom", "WeightWatchers", "MacroFactor"):
    COMPETITOR_TYPE[_n] = "nutrition_app"
for _n in ("personal trainer (human)", "pen and paper / notes / spreadsheet", "Planet Fitness", "Orangetheory", "CrossFit", "F45", "ClassPass"):
    COMPETITOR_TYPE[_n] = "offline_alternative"
for _n in ("Hevy", "Strong (tracker)", "Fitbod", "JEFIT", "StrongLifts", "Boostcamp", "Caliber", "Alpha Progression", "RP Hypertrophy", "JuggernautAI", "Dr. Muscle", "Gymverse", "Lyfta", "Planfit", "Jeff Nippard", "TrainHeroic", "Stronger by the Day"):
    COMPETITOR_TYPE[_n] = "tracker_or_planner_app"
COMPETITOR_TYPE["ChatGPT / AI chatbot"] = "ai_chatbot"

# competitor names that are the reviewed app itself or its own brand family (not counted as competitors)
SELF = {
    "Ladder": {"Ladder"},
    "Nike Training Club": {"Nike Training Club"},
    "FitOn": {"FitOn"},
    "Peloton": {"Peloton"},
    "Peloton Strength+": {"Peloton"},
    "Sweat": {"Sweat"},
    "SHRED": {"SHRED"},
    "Alive by Whitney Simmons": {"Alive (Whitney Simmons)"},
    "Centr": {"Centr"},
    "EvolveYou": {"EvolveYou"},
    "BODi": {"BODi / Beachbody"},
    "Playbook": {"Playbook"},
    "Bodybuilding.com": {"Bodybuilding.com"},
    "Tonal": {"Tonal"},
    "Keep Trainer": {"Keep"},
    "Apple Fitness": {"Apple Fitness+"},
    "Gymondo": {"Gymondo"},
    "The Body Coach": {"The Body Coach"},
}

# direction cues, tested on the 70 characters before / after a competitor mention (lower-cased)
GAP = r"(?: (?:the|my|a|an|our|their|using|use|apps|app|both|other))*(?: [\w.+']+(?:,| and then| and| or| &| then))*\s*$"
# reviewer came from the competitor / explicitly prefers the reviewed app
FROM_PRE = re.compile(r"(?:(?:switch(?:ed|ing)?|mov(?:ed|ing)|came|coming|come|converted|converting|transition(?:ed|ing)?|migrat(?:ed|ing)|jumped|upgrad(?:ed|ing)|chang(?:ed|ing))(?: over)? from|(?:left|leaving|quit|ditch(?:ed|ing)|dropp(?:ed|ing)|cancel(?:l)?(?:ed|ing)|deleted|replac(?:ed|es|ing)|done with|unsubscribed from|got rid of|gave up)|(?:better|easier|cheaper|nicer|simpler) than|instead of|rather than|used to (?:use|do|have|love|pay for)|was (?:using|with)|been using|previously (?:used|on|with|had))" + GAP)
FROM_POST = re.compile(r"^(?:'s)?(?: app)? (?:user|member|subscriber|customer|convert)\b")
# reviewer leaves for the competitor / explicitly prefers it
TO_PRE = re.compile(r"(?:from (?:this|it|here|this app|the app|them|this one) to|(?:going|went|go|gone|headed|heading|running|return(?:ed|ing)?|revert(?:ed|ing)?|switch(?:ed|ing)?|mov(?:ed|ing)|move|com(?:e|ing))(?: right| straight| over)? back to|(?:switch(?:ed|ing)?|swapp(?:ed|ing)|mov(?:ed|ing)|move|migrat(?:ed|ing)|transition(?:ed|ing)?|chang(?:ed|ing)|jump(?:ed|ing)?)(?: over| it| this)? to|(?:leaving|left|cancel(?:l)?(?:ed|ing)|cancel)(?: this| it| and (?:went|going|go))? (?:for|to go to)|(?:stick(?:ing)?|stay(?:ing)?|stuck) (?:with|to)|(?:just |i'?ll |will |rather |better off |going to )(?:use|using|try|get|download|go with|pay for|subscribe to))" + GAP)
TO_POST = re.compile(r"^(?:'s)?\+?(?: app| workouts?| videos?| classes)?(?: instead|,? (?:which )?(?:is|was|has|does|did|offers?|gives?|lets?|have|are|do)(?: \w+){0,3} (?:better|cheaper|superior|easier|for free|the same thing)| for free)")

# Reviewers complaining that the app makes them rate / review (in-app workout ratings or store-review prompts).
PROMPT_NAG = re.compile(r"(forc\w+|have to|had to|must|required|makes? (me|you|us)|mandatory|won'?t let (me|you)).{0,40}\b(rate|review)\b( the| each| every| it| a| that| my| your)? ?(single )?(workout|exercise|class|session|it\b|them\b|one\b)|\brate (it |them )?after every|\brate every( single)? (workout|class|exercise)|(asks?|asking|asked|prompts?|prompted|prompting|begs?|begging|nags?|nagging|bugs|bugging) (me |you |us )?(to |for )(a |an )?(post |leave |write |give )?(a |an )?(review|rating|rate)\b|(review|rating) (pop.?ups?|prompts?|requests?|nag)|stop asking (me )?(to |for )?(a )?(rate|review|rating)|forced to (rate|review|leave a review)", I)
# Reviewers saying the review was solicited or rewarded.
INCENTIVE = re.compile(r"\b(review|rating|5 stars?|five stars?)\b.{0,40}(in exchange|to unlock|for (a |an |my )?(free (month|week|year|trial|membership|subscription|gift|shirt|t-shirt)|discount|reward|gift|entry|chance to)|giveaway|gift ?card|raffle|contest|entered to win|to win\b)|(asked|told|encouraged|invited) (us|me|everyone|members|the community|her followers|his followers) to (leave|write|post|give) (a |an )?(review|rating)|(email|e-mail|coach|trainer|instagram|facebook group|newsletter|community).{0,40}(asked|asking|told|encouraged).{0,30}\b(review|rate|rating)\b|(leaving|writing|wrote|left) (this |a )?(review|rating) (because|since|as) (they|the app|it|i was|she|he) (asked|told|prompted)", I)

_T = {k: re.compile(v, I) for k, v in THEMES.items()}
_S = {k: re.compile(v, I) for k, v in SEG_TAGS.items() if v}
_C = {k: re.compile(p, f) for k, (p, f) in COMPETITORS.items()}
_HOME_GYM = re.compile(r"home gyms?|garage gyms?|gym at home|at-home gyms?", I)
_SENT = re.compile(r"[.!?\n]+")


def full_text(r):
    t = (r.get("title") or "").strip()
    x = (r.get("text") or "").strip()
    return (t + ". " + x) if t else x


def tag_review(text):
    """Return the set of theme / seg tags for one review text."""
    tags = {k for k, rx in _T.items() if rx.search(text)}
    for k, rx in _S.items():
        if k == "seg_gym_setting":
            if rx.search(_HOME_GYM.sub(" ", text)):
                tags.add(k)
        elif rx.search(text):
            tags.add(k)
    for sent in _SENT.split(text):
        if COACH_WORD.search(sent) and PERSONALITY_WORD.search(sent):
            tags.add("seg_coach_personality")
            break
    return tags


def competitor_mentions(app, text):
    """Yield (competitor, direction, snippet) for every competitor named in a review of `app`.
    direction: from_competitor (reviewer came from it / prefers the reviewed app),
               to_competitor (reviewer leaves for it / prefers it), unclear."""
    out = []
    low = text.lower()
    for name, rx in _C.items():
        if name in SELF.get(app, ()):
            continue
        ms = list(rx.finditer(text))
        if not ms:
            continue
        direction = "unclear"
        votes = set()
        for m in ms:
            pre = low[max(0, m.start() - 70):m.start()]
            post = low[m.end():m.end() + 70]
            if FROM_PRE.search(pre) or FROM_POST.search(post):
                votes.add("from_competitor")
            if TO_PRE.search(pre) or TO_POST.search(post):
                votes.add("to_competitor")
        if len(votes) == 1:
            direction = next(iter(votes))
        elif len(votes) == 2:
            direction = "mixed"
        m = ms[0]
        snippet = text[max(0, m.start() - 90):m.end() + 90].replace("\n", " ")
        out.append((name, direction, snippet))
    return out
