#!/usr/bin/env python3
"""Theme dictionary and segment flags for the mass-market review mining job.

THEMES uses the 26 shared theme names from the README (section 4) with the
indicative keywords extended for mass-market home-workout / weight-loss apps.
A review can carry several themes.  Matching is case-insensitive on
"title + text"; patterns are deliberately conservative where a keyword is
ambiguous in this segment:
  * "lost" counts as data loss only next to data words (not "lost 10 lbs");
  * "recommend" counts as ai_recommendations only as a noun / app behaviour
    ("recommendations", "recommended weights"), not "I recommend this app";
  * "watch" counts as wearables only as a device ("my watch", "Apple Watch"),
    not "watch a video / an ad";
  * "need" counts as a feature request only in request-like constructions.

FLAGS are additional, segment-specific tags used for the cross-app questions
(billing sub-types, context of use, audience, prompted-review signals).  They
are reported separately from the shared themes.
"""
import re

I = re.IGNORECASE


def rx(p):
    return re.compile(p, I)


THEMES = {
    "pricing_paywall": rx(
        r"\bpric(?:e|es|ed|ey|ing)\b|expensive|overpriced|\bsubscri(?:be|bed|bing|ption|ptions)\b|pay ?wall"
        r"|\bpremium\b|\bpay(?:s|ing)?\b|\bpaid\b|free version|(?:not|isn'?t|is not|nothing is|aren'?t) (?:actually |really )?free"
        r"|\blifetime\b|\bcosts?\b|\bworth\b|\bmoney\b|\$ ?\d|\bfees?\b|\bpurchas(?:e|ed|es|ing)\b|\bunlock(?:ed|ing)?\b"
        r"|\blocked\b|\bcheap(?:er)?\b|\baffordable\b|in-?app purchase"),
    "billing_cancel_refund": rx(
        r"\bcancel(?:s|ed|led|ing|ling|lation|ation)?\b|\brefund(?:s|ed|ing)?\b|\b(?:over|double )?charg(?:e|ed|es|ing)\b"
        r"|\btrial\b|\bbill(?:ing|ed)\b|\b(?:auto[- ]?)?renew(?:s|ed|al|ing)?\b|\bscam(?:s|med|mers?|ming|my)?\b"
        r"|unauthori[sz]ed|\bfraud(?:ulent)?\b|rip[- ]?off|ripped (?:me )?off|money back|took (?:my |the |out )?money"
        r"|without my (?:permission|consent|knowledge|authori[sz]ation)|charge ?back|\bdispute\b|\bstole\b|\bstealing\b|\bthie(?:f|ves)\b"),
    "ads": rx(r"\bads?\b|\badd?vert(?:s|isement|isements|ising)?\b|\bcommercials?\b|ad[- ]free"),
    "bugs_crashes": rx(
        r"\bcrash(?:es|ed|ing)?\b|\bbug(?:s|gy)?\b|\bfr(?:eeze|eezes|oze|ozen|eezing)\b|\bglitch(?:es|y|ing)?\b|\bbroken\b"
        r"|\berrors?\b|(?:doesn'?t|does not|don'?t|won'?t|will not|isn'?t|not|never|stopped|stops|quit) work(?:s|ing|ed)?\b"
        r"|(?:won'?t|will not|doesn'?t|does not|can'?t|cannot) (?:even )?(?:load|open|start|play|let me)"
        r"|black screen|blank screen|\bstuck\b|keeps (?:closing|stopping|kicking)|shuts? (?:down|off)|force clos"),
    "data_loss_sync": rx(
        r"lost (?:all )?(?:of )?(?:my |the )?(?:data|progress|history|workouts?|streaks?|everything|account|plan|records?|info)"
        r"|\bsync(?:s|ed|ing|hroni[sz]e)?\b|\bback(?:ed)?[- ]?up\b|\bdeleted\b|\bdisappear(?:ed|s)?\b|\brestor(?:e|ed|ing)\b"
        r"|reset (?:all )?(?:my |the )?(?:progress|data|plan|streak)|\berased?\b|\bwiped\b"
        r"|(?:progress|data|history|streak|workouts?) (?:is|was|are|were|got|gets|has been) (?:all )?(?:gone|lost|deleted|reset|erased|wiped)"
        r"|start(?:ed)? (?:all )?over (?:again )?from (?:day|week) (?:1|one)"),
    "export_import": rx(r"\bexport(?:s|ed|ing)?\b|\bimport(?:s|ed|ing)?\b|\bcsv\b|\btransfer(?:s|red|ring)?\b|\bmigrat"),
    "logging_ux_speed": rx(
        r"eas(?:y|ier|iest) to (?:use|follow|navigate|understand|do|set ?up)|user[- ]?friendly|\bintuitive\b|\bsimpl(?:e|er|icity|y laid)\b"
        r"|\bclunky\b|\bconfus(?:ing|ed)\b|\binterface\b|\bUI\b|\bUX\b|too many (?:taps|clicks|steps)|\bquick(?:ly|er)?\b"
        r"|hard to (?:use|navigate|follow|figure)|difficult to (?:use|navigate|follow)|\bcomplicated\b|straight ?forward|\bconvenient\b"
        r"|\blayout\b|\bnavigat(?:e|ion|ing)\b|well (?:designed|laid out|organi[sz]ed)"),
    "exercise_library": rx(
        r"exercise librar|custom exercises?|\bvideos?\b|\banimat(?:ion|ions|ed)\b|\binstructions?\b|\bdemonstrat|\bdemos?\b|\bform\b"
        r"|how to do (?:the|each|an|it)|shows? (?:you|me) how|\btutorials?\b|\bexplain(?:s|ed)?\b|\billustrat|variety of exercises"
        r"|new exercises|different exercises|(?:lots|plenty|tons|number|range|selection) of exercises"),
    "programs_plans": rx(
        r"\bprogram(?:s|me|mes)?\b|\broutines?\b|\bplans?\b|\btemplates?\b|\bsplits?\b|\bPPL\b|\b5x5\b|\bchallenges?\b|\bschedules?\b"
        r"|\b(?:28|30|21|14|7)[- ]day"),
    "progress_analytics": rx(
        r"\bprogress\b|\bcharts?\b|\bgraphs?\b|\bstat(?:s|istics)\b|\bPRs?\b|personal (?:record|best)s?|\brecords?\b|\bhistory\b|\b1 ?RM\b"
        r"|\btrack(?:s|ed|ing|er)?\b|\bcalendar\b|\bweigh[- ]?ins?\b|before and after"),
    "ai_recommendations": rx(
        r"\bA\.?I\.?\b|\balgorithm|\brecommendations\b|recommend(?:s|ed)? (?:weights?|exercises?|workouts?|plans?|routines?|sets?|reps?)"
        r"|suggest(?:s|ed|ions?)? (?:weights?|exercises?|workouts?)|\bgenerat(?:e|ed|es|or|ing)\b|personali[sz]ed?|customi[sz]ed?"
        r"|\btailor(?:ed|s)?\b|\badapt(?:s|ive|ed|ing)?\b|chat ?bot|chat ?gpt"),
    "wearables": rx(
        r"apple watch|(?:my|the|smart|galaxy|pixel|samsung|a) ?watch\b|watch (?:app|face|support|integration|version|os)|\bwatchos\b"
        r"|wear ?os|\bgarmin\b|\bfitbit\b|\bwhoop\b|heart ?rate|\boura\b|\bwearable"),
    "integrations_health": rx(
        r"apple health|health ?kit|health connect|google fit|\bstrava\b|my ?fitness ?pal|\bMFP\b|health app|samsung health"),
    "social_community": rx(r"\bfriends?\b|\bsocial\b|\bfeed\b|\bshar(?:e|es|ed|ing)\b|\bcommunity\b|leader ?board"),
    "coaching_human": rx(r"\bcoach(?:es|ing)?\b|\btrainers?\b|\baccountab"),
    "motivation_results": rx(
        r"\bmotivat|\bresults?\b|\bgains\b|\bstronger\b|lost (?:weight|\d|almost|about|over|a (?:few|couple|lot)|some|inches)"
        r"|los(?:e|ing) (?:weight|\d|the|some|my|inches|belly)|weight ?loss|\bconsisten(?:t|cy|tly)\b|\bstreaks?\b"
        r"|see(?:ing)? (?:a )?(?:difference|change|improvement)|feel(?:ing|s)? (?:so much |much |a lot )?(?:better|great|amazing|stronger|good)"
        r"|in (?:better |great )?shape|\btoned?\b|\b(?:lbs?|pounds|kgs?|kilos)\b|\binches\b|\bimprov(?:e|ed|ing|ement)\b|\bencourag"),
    "content_quality": rx(
        r"\bclass(?:es)?\b|\binstructors?\b|video quality|\bmusic\b|\bvariety\b|\brepetitive\b|\bboring\b|same (?:exercises|workouts?|thing)"
        r"|\bvoice\b|\baudio\b|\bsound\b"),
    "customer_support": rx(
        r"\bsupport\b|customer (?:service|care)|\brespon(?:se|ses|d|ded|ds|ding|sive)\b|\be-?mail(?:s|ed|ing)?\b|\bcontact(?:ed|ing)?\b"
        r"|no (?:reply|answer)|help cent(?:er|re)|reach(?:ed)? out|\[email\]"),
    "account_login": rx(r"\blog[- ]?in\b|\blogin\b|\baccount\b|sign(?:ed|ing)?[- ]?(?:in|up)\b|\bpassword\b|logged (?:me )?out|\bregist(?:er|ration)"),
    "performance_battery": rx(r"\bslow(?:er|ly)?\b|\blag(?:s|gy|ging)?\b|\bbattery\b|\bloading\b|takes forever|\bbuffer"),
    "feature_requests": rx(
        r"\bwish\b|please add|would be (?:nice|great|good|cool|helpful|awesome|better)|would (?:love|like) (?:to see|it if|if|an? option|more|the option)"
        r"|should (?:add|have|be able|include|allow|let)|\bmissing\b|needs? (?:more|a|an|to (?:have|add|be|include|let|allow)|better)"
        r"|(?:could|can) you (?:please )?(?:add|make|include)|hope (?:you|they) (?:can |will )?(?:add|fix|make)|\bsuggestions?\b"
        r"|(?:an|the|no) option to|\blacks?\b|add (?:a|an|the|more|some) |only (?:complaint|downside|issue|problem|thing)|it would be"),
    "updates_redesign": rx(
        r"\bupdat(?:e|es|ed|ing)\b|new version|\bredesign|\bchanged\b|\bused to\b|old version|bring (?:it )?back|latest version|no longer"),
    "offline": rx(r"\boffline\b|(?:no|without|need(?:s)?|requires?) (?:an? )?(?:internet|wi-?fi|data connection)|internet connection"),
    "timers_tools": rx(
        r"rest timer|\btimers?\b|plate calculator|\bsupersets?\b|warm[- ]?ups?|\bRPE\b|rest (?:time|period|between|interval)|count ?down"
        r"|cool[- ]?downs?|\bstopwatch\b|\bpause\b"),
    "nutrition": rx(r"\bmeals?\b|\bcalori|\bmacros?\b|\bdiet(?:s|ing|ary)?\b|\bfood\b|\brecipes?\b|\bfasting\b|\bnutrition|\bprotein\b|water (?:track|intake|remind)"),
    "beginners": rx(
        r"\bbeginners?\b|new to (?:the gym|working out|exercis|fitness|this|lifting)|just start(?:ed|ing)|starting out|never (?:worked out|exercised|been)"
        r"|\bnewbie|out of shape|get(?:ting)? back into|haven'?t (?:worked out|exercised)|start(?:ing|ed)? my (?:fitness |weight ?loss |health )?journey"
        r"|first time"),
}

FLAGS = {
    # --- billing sub-types -------------------------------------------------
    "scam_word": rx(r"\bscam|\bfraud|rip[- ]?off|ripped (?:me )?off|\bthef?t\b|\bsteal|\bstole\b|\bthie(?:f|ves)|\bdecepti|\bmislead|bait and switch"
                    r"|false advertis|\bpredatory|\bcrooks?\b|\bcon\b|\bshady\b|\bdishonest"),
    "unexpected_charge": rx(r"charged (?:me )?(?:again|twice|after|without|for|anyway|\$|a |an |the |my )|kept charging|keeps? charging|still (?:being |getting )?charg"
                            r"|auto[- ]?renew|didn'?t authori[sz]e|unauthori[sz]ed|without my (?:permission|consent|knowledge)|took (?:my |the |out )?money"
                            r"|charged my (?:card|account)|double charg|hidden (?:fee|charge|cost)|unexpected(?:ly)? charg|never (?:signed up|agreed|subscribed)"
                            r"|didn'?t (?:sign up|subscribe|agree)"),
    "cancel_difficulty": rx(r"(?:can'?t|cannot|couldn'?t|unable to|hard to|difficult to|impossible to|no way to|won'?t let me|tr(?:y|ied|ying) to|how (?:do i|to|can i))"
                            r" (?:even )?(?:cancel|unsubscribe)|(?:cancel|unsubscrib)\w* (?:is|was) (?:a nightmare|impossible|hard|difficult|not easy)"
                            r"|no (?:cancel|unsubscribe) (?:button|option)|(?:nowhere|no where|no place) to cancel"),
    "charged_after_cancel": rx(r"after (?:i |i had |i'?ve |having )?cancel|cancel(?:led|ed)? (?:it |my subscription |the subscription |my trial |the trial |my membership )?"
                               r"(?:and|but|yet) (?:they |i |was |still |am |i'?m |got )|even though i (?:had )?cancel|still (?:being |getting |got |was )?(?:charg|bill)"
                               r"|(?:charg|bill)\w* (?:me )?(?:anyway|again|after)|before the (?:free )?trial (?:ended|was over|expired|is over|ends)"
                               r"|(?:during|within|in) the (?:free )?trial"),
    "refund": rx(r"\brefund"),
    "trial": rx(r"\btrial\b"),
    "quiz_then_paywall": rx(r"\bquiz|\bquestionnaire|\bsurvey\b|(?:all|answer(?:ed|ing)?|fill(?:ed|ing)? (?:out|in)) (?:of )?(?:the|those|these|a bunch of|so many|\d+)? ?questions"
                            r"|wast(?:e|ed|ing) (?:of )?(?:my |your )?time|only to (?:find|be|get|have|then)|before (?:telling|you (?:find|know)|they tell)"
                            r"|(?:says|said|claims?|advertised as|listed as) (?:it'?s |its |it is )?free|(?:not|isn'?t|nothing is|is not) (?:actually |really |even )?free"
                            r"|have to pay (?:just )?(?:to|before|for)|pay (?:before|first|up ?front|to (?:use|see|start|get|access|do anything))"
                            r"|can'?t (?:do|use|access|see) (?:anything|it|the app|any) (?:without|unless|until)"),
    "misleading_ad": rx(r"(?:not|nothing) (?:like|what|as) (?:the |was |it )?(?:ad|ads|advert|advertised|advertisement|shown|showed|promised)"
                        r"|false advertis|mislead|(?:the|your|an|their) ads? (?:show|said|say|claim|promis|is|are|was|were)|advertis(?:ed|es|ing) (?:as|that|a|it)"
                        r"|saw (?:an?|the|this|your) (?:ad|advert)|\bfacebook\b|\binstagram\b|\btik ?tok\b|\byoutube ad"),
    # --- context of use / audience ----------------------------------------
    "home_context": rx(r"\bat home\b|home workouts?|from home|living room|bedroom|no equipment|without (?:any )?equipment|no gym|(?:don'?t|do not) (?:have|need|go to) (?:a |the )?gym"
                       r"|can'?t (?:afford|get to|go to) (?:a |the )?gym|\bapartment\b|\bhotel\b|\btravel|in my (?:room|house|home|office)|own home|at work\b"),
    "gym_context": rx(r"\bgym\b|\bmachines?\b|\bbarbells?\b|\bdumb ?bells?\b|\bkettle ?bells?\b|\bweights\b|\bbench\b|squat rack|\bcables?\b|\blift(?:s|ing|ed)?\b"
                      r"|strength training|weight ?training|resistance training|\bbodybuild"),
    "gym_strength_request": rx(
        r"(?:log|track|record|enter|input|edit|change|adjust|save|remember)(?:s|ed|ing)? (?:my |the |your |how much |actual )?(?:weights?|sets|reps|lifts|numbers)\b"
        r"|progressive overload|(?:custom|customi[sz]e|create|build|make|design|edit)(?:d|s|ing)? (?:my |your |our )?(?:own )?(?:workouts?|routines?|plans?|programs?|exercises?)"
        r"|(?:swap|replace|substitut|switch out|change)(?:e|ed|ing|s)? (?:an? |the |out )?(?:exercises?|machine|equipment)"
        r"|equipment (?:i|that i|you|we) (?:have|don'?t have|do not have|own)|my gym (?:doesn'?t|does not|has|have)|(?:gym|weights?|equipment|dumbbell|machine) (?:mode|option|version|plan|workouts?|section)"
        r"|(?:wish|want|need|add|more|hop(?:e|ing)|would (?:like|love)).{0,40}(?:weights|gym|equipment|dumbbell|barbell|machines?|strength)"),
    "weight_loss_goal": rx(r"los(?:e|ing|t) (?:weight|\d+|some|a few|the|my|belly|fat|inches|pounds)|weight ?loss|belly fat|burn(?:ing|s)? (?:fat|calories)|\bslim"
                           r"|\b(?:lbs?|pounds|kgs?|kilos|stone)\b|dress size|post ?partum|baby weight|\bmenopaus|\boverweight|\bobes"),
    "muscle_goal": rx(r"build(?:ing)? muscle|muscle (?:gain|growth|mass|building)|\bbulk|\bgains\b|get(?:ting)? (?:stronger|bigger|ripped|shredded|jacked)|six ?pack|\babs\b|\bhypertrophy"),
    "short_sessions": rx(r"\b\d{1,2} ?(?:-| to )?\d{0,2} ?min(?:ute)?s?\b|\bshort\b|\bquick\b|\bbusy\b|no time|(?:don'?t|do not) have (?:much |a lot of |the )?time|only takes|few minutes"
                         r"|fits? (?:in|into) my (?:day|schedule|life|routine)|lunch break|before work|time[- ]efficient"),
    "guidance": rx(r"tells? (?:me|you) (?:exactly )?what to do|(?:don'?t|do not) have to think|\bguid(?:e|ed|es|ance|ing)\b|step[- ]by[- ]step|easy to follow|follow along"
                   r"|shows? (?:me|you) (?:exactly )?(?:how|what)|\bdemonstrat|voice (?:guide|coach|instruction|over|prompt)|guess ?work|plans? (?:it |everything )?(?:out )?for (?:me|you)"
                   r"|(?:didn'?t|don'?t|never) kn(?:o|e)w (?:what|where|how) to (?:do|start)|where to start|laid out for|done for (?:me|you)|structured?|what to do (?:each|every) day"),
    "low_impact_audience": rx(r"\bchair\b|wall pilates|\bpilates\b|tai chi|\byoga\b|low[- ]impact|\bseniors?\b|\bolder\b|\belderly\b|\bretired\b|\bgentle\b|\blazy\b|in bed\b|\bbed\b"
                              r"|bad (?:knees?|back|hips?)|knee (?:pain|problems?|issues?|replacement)|back (?:pain|problems?|issues?)|\barthritis|\binjur|\bsurgery|\bdisab|\bfibromyalgia|\bmobility"),
    "age_mention": rx(r"\b(?:i'?m|i am|im|at|age|aged|turned|turning) (?:almost |nearly |over |a )?(?:[4-8]\d)\b|\b[4-8]\d[- ]?(?:years?|yrs?|yr)[- ]?old\b|\bin my (?:late |early |mid[- ]?)?(?:40|50|60|70|80)'?s\b"
                      r"|over (?:40|50|60|70)\b|\b(?:40|50|60|70)\+|\bsenior"),
    "women_context": rx(r"as a (?:woman|mom|mum|mother|girl|female)|\bmoms?\b|\bmums?\b|\bmother\b|post ?partum|\bpregnan|\bmenopaus|after (?:having |my )?(?:a )?bab(?:y|ies)|\bhusband\b|c-?section"),
    "men_context": rx(r"as a (?:man|guy|dad|father|male)|\bdads?\b|\bwife\b|dad bod"),
    # --- switching -----------------------------------------------------------
    "switching": rx(r"\bswitch(?:ed|ing)?\b|go(?:ing)? back to|went back to|mov(?:ed|ing) (?:on |over )?to|used to use|tried (?:so many|many|several|a lot of|lots of|other|a few|multiple|every|all|tons of) (?:other |different |fitness |workout |of the )*apps?"
                    r"|better than (?:any|other|all|most|the other|every)|(?:other|another|different) apps?\b|\buninstall|delet(?:ed|ing) (?:the|this|it)|looking for (?:another|a different|an alternative)"),
    # --- prompted / early reviews -------------------------------------------
    "rating_prompt_mention": rx(r"ask(?:ed|s|ing)? (?:me |you |us )?(?:to |for (?:a |my )?)(?:rate|review|rating|feedback|stars)|(?:keeps?|kept|constantly|always|stop) (?:asking|prompting|bugging|nagging|begging)"
                                r"|(?:forc(?:ed|es|ing)|ma(?:de|kes|king)) (?:me |you )?(?:to )?(?:rate|review|leave|write|give)|(?:have|had|need|needed|required) to (?:rate|review|leave a review|give (?:a )?(?:rating|review|5|five))"
                                r"|(?:rate|review|rating|stars?) (?:it |the app |us |this )?(?:to|in order to|before i (?:could|can)|so i (?:could|can)) (?:continue|unlock|get|use|proceed|access|see|start|move)"
                                r"|pop[- ]?ups? (?:asking|to rate|for (?:a )?(?:review|rating))|(?:only|just) (?:rating|reviewing|rated|leaving|writing|doing) (?:this |it )?(?:because|so|to|cause|cuz)"
                                r"|wouldn'?t let me (?:continue|go on|proceed|start|skip)|in exchange for|for (?:a )?(?:5|five)[- ]star"),
    "early_review": rx(r"just (?:started|downloaded|installed|got (?:it|the app|this)|began|signed up|joined|subscribed|now (?:started|downloaded))|haven'?t (?:used|tried|started|done|even|really|actually)"
                       r"|have(?:n'?t| not) (?:used|tried|started) (?:it|the app|this)|(?:first|1st) (?:day|workout|time using|session|week|impression)|day (?:1|one|2|two|3|three)\b|so far"
                       r"|only (?:been|used|had|done|on|just)|will (?:update|see|come back)|we'?ll see|let'?s see|too (?:early|soon)|not (?:yet )?(?:started|tried|used)|new (?:to (?:the|this) app|user)"
                       r"|(?:looks?|seems?) (?:like )?(?:it'?s |it is |its )?(?:going to|gonna|will|to) be|excited to (?:start|try|begin|see)|looking forward|can'?t wait to|about to start|starting (?:today|tomorrow|now)"),
}

# Competitor / alternative names counted in review text.  Patterns are written so
# that ordinary words ("strong", "seven", "simple", "ladder") only count when used
# as an app name.  Each entry: canonical name -> (regex, kind).
COMPETITORS = {
    # dedicated gym / strength trackers and planners
    "Hevy": (r"\bhevy\b", "tracker"),
    "Strong (app)": (r"\bStrong (?:app|workout|tracker)\b|\bthe Strong app\b|\bstrong ?app\b", "tracker"),
    "StrongLifts": (r"\bstrong ?lifts?\b|\b5x5 app\b", "tracker"),
    "JEFIT": (r"\bjefit\b|\bje fit\b", "tracker"),
    "Fitbod": (r"\bfitbod\b|\bfit bod\b", "ai_planner"),
    "Boostcamp": (r"\bboost ?camp\b", "tracker"),
    "Caliber": (r"\bcaliber\b", "coaching"),
    "Ladder": (r"\bLadder (?:app|teams?)\b|\bladder app\b", "programs"),
    "Lyfta": (r"\blyfta\b", "tracker"),
    "Liftoff": (r"\bliftoff\b|\blift off app\b", "tracker"),
    "Planfit": (r"\bplanfit\b", "ai_planner"),
    "FitNotes": (r"\bfit ?notes\b", "tracker"),
    "Alpha Progression": (r"\balpha progression\b", "tracker"),
    "Gravl": (r"\bgravl\b", "ai_planner"),
    "Zing": (r"\bzing (?:coach|app|ai)\b", "ai_planner"),
    "Freeletics": (r"\bfreeletics\b", "programs"),
    # programs / content platforms
    "Nike Training Club": (r"\bnike (?:training|train|app|club|ntc)\b|\bNTC\b|\bnike'?s? (?:training )?app\b", "programs"),
    "Peloton": (r"\bpeloton\b", "programs"),
    "Apple Fitness+": (r"\bapple fitness\b|\bfitness ?\+|\bfitness plus\b", "programs"),
    "Beachbody / BODi": (r"\bbeach ?body\b|\bbodi\b|\bp90x\b|\binsanity\b", "programs"),
    "Sweat": (r"\bSweat app\b|\bkayla\b", "programs"),
    "Centr": (r"\bcentr\b", "programs"),
    "FitOn": (r"\bfit ?on app\b|\bfiton\b", "programs"),
    "Sworkit": (r"\bsworkit\b", "programs"),
    "Daily Burn": (r"\bdaily ?burn\b", "programs"),
    "Alo Moves": (r"\balo moves\b", "programs"),
    "Obe / Les Mills / other studios": (r"\bles mills\b|\bobe fitness\b|\bbarre3\b", "programs"),
    "YouTube": (r"\byou ?tube\b", "free_alternative"),
    "Chloe Ting": (r"\bchloe ting\b", "free_alternative"),
    "ChatGPT / AI chatbots": (r"\bchat ?gpt\b|\bgemini\b|\bclaude\b|\bcopilot\b", "free_alternative"),
    "Personal trainer (human)": (r"personal trainer|\bPT sessions?\b", "human_alternative"),
    # diet / weight-loss apps
    "MyFitnessPal": (r"my ?fitness ?pal\b|\bMFP\b", "nutrition"),
    "Noom": (r"\bnoom\b", "nutrition"),
    "Lose It!": (r"\blose ?it app\b|\bLose It\b", "nutrition"),
    "WeightWatchers": (r"weight ?watchers|\bWW app\b", "nutrition"),
    "Simple (fasting)": (r"\bSimple app\b|\bsimple fasting\b", "nutrition"),
    "Lasta / Zero / fasting apps": (r"\blasta\b|\bzero app\b|\bfastic\b", "nutrition"),
    # wearable platforms as alternatives
    "Fitbit": (r"\bfitbit\b", "wearable"),
    "Garmin": (r"\bgarmin\b", "wearable"),
    "Samsung Health": (r"samsung health", "wearable"),
    "Strava": (r"\bstrava\b", "wearable"),
    # gym chains
    "Planet Fitness": (r"planet fitness|\bPF app\b", "gym_chain"),
    "Other gym chains": (r"\bLA fitness\b|\banytime fitness\b|\bgold'?s gym\b|\bcrunch fitness\b|\bymca\b|\b24 hour fitness\b|\bequinox\b|\bpure ?gym\b|\bthe gym group\b", "gym_chain"),
    # apps in this set (cross-mentions)
    "BetterMe": (r"\bbetter ?me\b", "massmarket"),
    "JustFit": (r"\bjust ?fit\b", "massmarket"),
    "Muscle Booster": (r"\bmuscle ?booster\b", "massmarket"),
    "MadMuscles": (r"\bmad ?muscles?\b", "massmarket"),
    "LazyFit": (r"\blazy ?fit\b", "massmarket"),
    "FitCoach": (r"\bfit ?coach\b", "massmarket"),
    "Gymverse": (r"\bgymverse\b|\bfitness ?22\b", "massmarket"),
    "Fitify": (r"\bfitify\b", "massmarket"),
    "Seven (app)": (r"\bSeven app\b|\b7 ?minute workout app\b|\bthe Seven\b", "massmarket"),
    "Leap Fitness apps": (r"\bleap fitness\b|\bhome workout app\b", "massmarket"),
    "30 Day Fitness": (r"\b30 day fitness\b", "massmarket"),
    "Yoga-Go / WalkFit (Welltech)": (r"\byoga[- ]?go\b|\bwalk ?fit\b", "massmarket"),
    "Wall Pilates / other quiz apps": (r"\breverse health\b|\bfitcoach\b|\bbend app\b|\bdancebit\b|\borganic fit\b", "massmarket"),
}
COMPETITOR_RX = {k: (re.compile(p, I if not re.search(r"[A-Z]{2,}|\bStrong|\bLadder|\bSweat|\bSimple|\bSeven|\bLose It", p) else 0), kind)
                 for k, (p, kind) in COMPETITORS.items()}
# Case-sensitive entries (ambiguous words) are compiled without IGNORECASE; fix the mixed ones explicitly.
for _k in ("Nike Training Club", "MyFitnessPal", "WeightWatchers", "Planet Fitness", "Other gym chains",
           "Personal trainer (human)", "Obe / Les Mills / other studios", "Beachbody / BODi", "Apple Fitness+"):
    COMPETITOR_RX[_k] = (re.compile(COMPETITORS[_k][0], I), COMPETITORS[_k][1])


def full_text(r):
    return ((r.get("title") or "") + " \n " + (r.get("text") or "")).strip()


def tag_themes(text):
    return [t for t, p in THEMES.items() if p.search(text)]


def tag_flags(text):
    return [t for t, p in FLAGS.items() if p.search(text)]


def find_competitors(text):
    out = []
    for name, (p, kind) in COMPETITOR_RX.items():
        m = p.search(text)
        if m:
            out.append((name, kind, m.start(), m.end()))
    return out


if __name__ == "__main__":
    tests = [
        "I lost 10 lbs in a month, highly recommend",
        "Lost all my progress after the update, please add a rest timer",
        "They charged me after I cancelled the free trial. Scam!",
        "You have to watch an ad after every exercise",
        "Syncs with my Apple Watch and Apple Health",
        "I switched from Hevy because this tells me what to do. Strong app was too plain",
        "Just downloaded, so far so good. It asked me to rate",
    ]
    for t in tests:
        print(t)
        print("   themes:", tag_themes(t))
        print("   flags :", tag_flags(t))
        print("   comp  :", [c[0] for c in find_competitors(t)])
