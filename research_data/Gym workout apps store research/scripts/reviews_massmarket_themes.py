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
    "quiz_before_paywall": rx(r"\bquiz|\bquestionnaire|\bsurvey\b|(?:all|answer(?:ed|ing)?|fill(?:ed|ing)? (?:out|in)|ask(?:s|ed)?(?: you| me)?|through) (?:of )?(?:all )?(?:the|those|these|a bunch of|a lot of|so many|a million|\d+|your|my)? ?(?:personal )?(?:questions|info|information|details)"),
    "not_free_as_expected": rx(r"(?:says|said|claims?|advertised as|listed as|supposed to be|thought (?:it|this) was) (?:it'?s |its |it is )?free|(?:not|isn'?t|nothing is|is not|ain'?t) (?:actually |really |even )?free"
                               r"|free (?:app|version|workouts?) (?:is|are) (?:a lie|useless|not|limited)|have to pay (?:just )?(?:to|before|for)|pay (?:before|first|up ?front|to (?:use|see|start|get|access|do anything))"
                               r"|can'?t (?:do|use|access|see) (?:anything|it|the app|any) (?:without|unless|until)|(?:everything|all|most|nothing)\b.{0,30}(?:locked|pay ?wall|premium|subscription|cost|pay)"
                               r"|no free (?:trial|version|option|workouts?|content)"),
    "used_to_be_free": rx(r"used to be free|was (?:once |completely |totally )?free|(?:now|suddenly) (?:you |i |we |it |they )?(?:have|has|had|need|needs|want|wants|make|makes|require|requires|ask|asks|charge|charges|cost|costs|is|are)\b.{0,25}(?:pay|subscri|premium|paywall|locked|money|charge|\$)"
                          r"|started charging|(?:now|put|hid|hidden|moved) (?:\w+ ){0,3}behind (?:a |the )?pay ?wall|no longer free|(?:took|taken) away (?:the )?free|free (?:before|until|for years)"),
    "free_praise": rx(r"(?:it'?s|its|it is|that it'?s|is|completely|totally|absolutely|100%|all|and|for) free\b|free (?:app|to use|version is)|(?:no|without|don'?t (?:need|have to)|didn'?t have to) (?:a )?(?:pay|subscri\w+|paying|cost|money)"),
    "in_app_ads": rx(r"(?:too many|so many|too much|full of|lots? of|tons of|constant|non-?stop|endless|annoying|intrusive|excessive|all the|many|more|every time)\s+(?:\w+\s+)?ads?\b"
                     r"|\bads? (?:after|between|every|before|during|in between|pop|popping|keep|play|show|are|is|were|all|constantly|everywhere|interrupt|in the middle|for every|to (?:start|unlock|continue|do|use|get))"
                     r"|(?:watch|watching|sit through|see|seeing|remove|removing|skip|close|get rid of|pay to remove|without|less|fewer|bombard\w* (?:with|by)|interrupted by|forced to watch) (?:an? |the |all (?:the |these )?|so many |these |those |\d+ |any |more )?(?:\w+ )?ads?\b"
                     r"|\badvert(?:s|isements?)? (?:after|between|every|before|during|pop|keep)|\bad after\b|\b\d+ ?(?:second|sec|s) ads?\b|ad breaks?"),
    "no_ads_praise": rx(r"\b(?:no|without|zero|not (?:too )?many|few|hardly any|barely any|minimal|limited|doesn'?t have|don'?t have|aren'?t (?:many|any)|free of) (?:annoying |intrusive |any |a lot of |a ton of |too many )?ads?\b|ad[- ]free|ads? (?:are|is)(?:n'?t| not) (?:too |that |very )?(?:bad|annoying|intrusive|many|long)"),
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
    # narrower than gym_strength_request: an explicit ask for weights / equipment / gym training or for load logging
    "strength_or_equipment_request": rx(
        r"(?:add|adding|more|wish|wished|want|wanted|need|needs|include|incorporate|would (?:like|love)|hope|hoping|should (?:have|add|use|offer)|could (?:use|add|have)|lacks?|missing|no option (?:for|to)|there(?:'s| is) no)\b.{0,45}"
        r"\b(?:strength training|weight ?training|weight ?lifting|weights|dumb ?bells?|barbells?|kettle ?bells?|gym (?:workouts?|plans?|mode|version|equipment|machines?|routines?|programs?|section)|resistance bands?|machines?)\b"
        r"|(?:log|track|enter|record|input|save|remember)(?:s|ed|ing)? (?:my |the |your |how much |actual |what )?(?:weights?|reps|sets|lifts|load)\b|progressive overload"
        r"|(?:similar|same|an?|another|good) app for (?:the )?gym|(?:specify|select|choose|enter|add|input|set)\b.{0,25}\b(?:my |the |what |which )?equipment (?:i|that i|we) (?:have|own)|equipment i (?:have|own)"
        r"|(?:only|just|nothing but|all) (?:body ?weight|calisthenics)|(?:outgrew|outgrown|too easy now|not (?:challenging|hard) enough)"),
    "gym_avoidance": rx(
        r"(?:don'?t|do not|didn'?t|no need|not|never|without|instead of|rather than|can'?t|cannot|couldn'?t|hate|skip|quit|cancel+ed|gave up|cheaper than|afford|intimidat\w+|anxiety|scared|nervous|embarrass\w+|far from|far away|time (?:to go|for)|leav(?:e|ing) (?:the |my )?house).{0,40}\bgym\b"
        r"|\bgym\b.{0,25}(?:is|was|are|were) (?:too |so |very )?(?:expensive|far|closed|crowded|intimidating|busy|packed)|not a gym (?:person|girl|guy|rat|goer)|gym (?:membership|fees?) (?:is|was|are|were|costs?|too)|\bno gym\b|gym[- ]free"),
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
    "minor_mention": rx(r"\b(?:i'?m|i am|im) (?:only |just |a |an )?(?:9|1[0-7])(?: years? old| yrs? old| y/?o)?\b(?! (?:days?|weeks?|months?|lbs?|pounds|kg|minutes?|mins?|years? in|stone|st\b|%|percent|k\b))"
                        r"|\b(?:9|1[0-7])[- ]?(?:years?|yrs?|yr)[- ]?old\b|\b(?:9|1[0-7]) ?y/?o\b|\bas a (?:kid|teen|teenager|minor|child|student)\b|\bi'?m (?:a |still a |just a |only a )(?:kid|teen|teenager|minor|child)\b"
                        r"|\b(?:middle|high) school\b|\b(?:[4-9]|1[0-2])th grade\b|\bmy (?:mom|mum|dad|parents?) (?:won'?t|will not|wont|doesn'?t|don'?t|said|says|told|would(?:n'?t)?|can'?t|pays?)\b|\bfor (?:kids|teens|teenagers)\b"),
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

# Competitor / alternative names counted in review text.  Patterns are compiled WITHOUT
# IGNORECASE; case-insensitive parts are wrapped in (?i:...).  Ordinary words that are also
# app names ("Strong", "Seven", "Simple", "Sweat", "Better Me", "Just Fit", "Daily Burn",
# "Lose It", "beach body") only count in their capitalised / app-like form.
# Each entry: canonical name -> (regex, kind).
COMPETITORS = {
    # dedicated gym / strength trackers and planners
    "Hevy": (r"(?i:\bhevy\b)", "tracker"),
    "Strong (app)": (r"\bStrong (?:app|App|workout tracker|Workout Tracker)\b|\bSTRONG (?:has|app|is)\b", "tracker"),
    "StrongLifts": (r"(?i:\bstrong ?lifts?\b)", "tracker"),
    "JEFIT": (r"(?i:\bjefit\b|\bje fit\b)", "tracker"),
    "Fitbod": (r"(?i:\bfitbod\b|\bfit bod\b)", "ai_planner"),
    "Boostcamp": (r"(?i:\bboost ?camp\b)", "tracker"),
    "Caliber": (r"\bCaliber\b(?! of)", "coaching"),
    "Ladder": (r"\bLadder (?:app|App|teams?|Teams?)\b", "programs"),
    "Lyfta": (r"(?i:\blyfta\b)", "tracker"),
    "Liftoff": (r"(?i:\bliftoff\b)", "tracker"),
    "Planfit": (r"(?i:\bplanfit\b)", "ai_planner"),
    "FitNotes": (r"(?i:\bfit ?notes\b)", "tracker"),
    "Alpha Progression": (r"(?i:\balpha progression\b)", "tracker"),
    "Gravl": (r"(?i:\bgravl\b)", "ai_planner"),
    "Zing": (r"\bZing\b", "ai_planner"),
    "Freeletics": (r"(?i:\bfreeletics\b)", "programs"),
    # programs / content platforms
    "Nike Training Club": (r"(?i:\bnike (?:training|train|app|club|\(?ntc\)?)|\bnike'?s? (?:training )?app\b)|\bNTC\b|\bntc\b", "programs"),
    "Peloton": (r"(?i:\bpeloton\b)", "programs"),
    "Apple Fitness / Fitness+": (r"(?i:\bapple fitness\b|\bfitness ?\+)", "programs_or_platform"),
    "Beachbody / BODi": (r"(?i:\bbeachbody\b|\bp90x\b)|\bBeach ?[Bb]ody\b|\bBODi\b|\bInsanity\b", "programs"),
    "Sweat": (r"\bSweat app\b|\bSWEAT app\b", "programs"),
    "Centr": (r"\bCentr\b", "programs"),
    "FitOn": (r"(?i:\bfit ?on app\b|\bfiton\b)", "programs"),
    "Sworkit": (r"(?i:\bsworkit\b)", "programs"),
    "Daily Burn": (r"\bDaily ?Burn\b|(?i:\bdailyburn\b)", "programs"),
    "Alo Moves": (r"(?i:\balo moves\b)", "programs"),
    "Les Mills / other studio apps": (r"(?i:\bles mills\b|\bobe fitness\b|\bbarre3\b)", "programs"),
    "YouTube": (r"(?i:\byou ?tube\b)", "free_alternative"),
    "Chloe Ting": (r"(?i:\bchloe ting\b)", "free_alternative"),
    "ChatGPT / AI chatbots": (r"(?i:\bchat ?gpt\b)|\bGemini\b|\bClaude\b|\bCopilot\b", "free_alternative"),
    "Personal trainer (human)": (r"(?i:personal trainers?)", "human_alternative"),
    # diet / weight-loss apps
    "MyFitnessPal": (r"(?i:my ?fitness ?pal\b)|\bMFP\b", "nutrition"),
    "Noom": (r"(?i:\bnoom\b)", "nutrition"),
    "Lose It!": (r"(?i:\blose ?it app\b)|\bLose It!|\bLoseIt\b", "nutrition"),
    "WeightWatchers": (r"(?i:weight ?watchers)", "nutrition"),
    "Simple (fasting)": (r"\bSimple fasting\b|\bthe Simple app\b", "nutrition"),
    # wearable platforms / health hubs (integration partners rather than rivals)
    "Fitbit": (r"(?i:\bfitbit\b|\bfit bit\b)", "wearable_integration"),
    "Garmin": (r"(?i:\bgarmin\b)", "wearable_integration"),
    "Samsung Health": (r"(?i:samsung health)", "wearable_integration"),
    "Strava": (r"(?i:\bstrava\b)", "wearable_integration"),
    # gym chains
    "Planet Fitness": (r"(?i:planet fitness)", "gym_chain"),
    "Other gym chains": (r"(?i:\bLA fitness\b|\banytime fitness\b|\bgold'?s gym\b|\bcrunch fitness\b|\bymca\b|\b24 hour fitness\b|\bequinox\b|\bpure ?gym\b)", "gym_chain"),
    # apps in this set and their siblings (cross-mentions)
    "BetterMe": (r"(?i:\bbetterme\b)|\bBetter Me\b", "massmarket"),
    "JustFit": (r"(?i:\bjustfit\b|\bjust ?fit app\b|\bjust fit is free\b)|\bJust ?Fit\b", "massmarket"),
    "Muscle Booster": (r"(?i:\bmuscle ?booster\b)", "massmarket"),
    "MadMuscles": (r"(?i:\bmad ?muscles?\b)", "massmarket"),
    "LazyFit": (r"(?i:\blazyfit\b)|\bLazy ?Fit\b", "massmarket"),
    "FitCoach": (r"(?i:\bfitcoach\b)|\bFit ?Coach\b", "massmarket"),
    "Gymverse": (r"(?i:\bgymverse\b|\bfitness ?22\b)", "massmarket"),
    "Fitify": (r"(?i:\bfitify\b)", "massmarket"),
    "Seven (app)": (r"\bSeven app\b|(?i:\b7 ?minute workout app\b)", "massmarket"),
    "Leap Fitness apps": (r"(?i:\bleap f[ui]tness\b)", "massmarket"),
    "Yoga-Go / WalkFit (Welltech)": (r"(?i:\byoga[- ]?go\b)|\bWalkFit\b", "massmarket"),
    "Reverse Health": (r"(?i:\breverse health\b)", "massmarket"),
}
COMPETITOR_RX = {k: (re.compile(p), kind) for k, (p, kind) in COMPETITORS.items()}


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
