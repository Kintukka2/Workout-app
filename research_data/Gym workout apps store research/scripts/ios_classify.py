#!/usr/bin/env python3
"""Rule-based classification of App Store apps for the gym / strength research.

Every app gets a `category`; apps relevant to gym / strength / workout training
additionally get one of the ten `segment` values (= the "universe").

Decision procedure (first match wins):
  0. manual override (ios_segment_overrides.csv) - hand-reviewed apps
  1. store genre Games / Shopping / Finance ... -> not in universe
  2. NAME rules (the app title is the strongest signal)
  3. DESCRIPTION rules (counts of distinct phrases per segment)
  4. fallback: workout apps -> programs_coaching; other activities ->
     other_fitness; everything else -> not in universe.
The rules read only name, developer / seller and description (plus the store
genre to discard games and shopping apps), as the brief requires.

Segments (the universe):
  strength_tracker            logging-first lifting trackers
  ai_planner                  algorithmic / AI workout generators, adaptive plans
  programs_coaching           program libraries, human coaching, influencer / brand apps
  massmarket_home_workout     generic home / weight-loss / 30-day apps incl. gym
                              variants from high-volume publishers
  gym_chain_member            gym / studio operator member apps, class-booking
                              and gym-access memberships
  wearable_platform_equipment wearables, connected equipment, device companions
  coaching_platform_b2b       multi-tenant software for coaches / gyms
  nutrition_adjacent          calorie / macro / diet / fasting / weight management
  niche_discipline            powerlifting, CrossFit, calisthenics, kettlebell,
                              Hyrox, timers, calculators, rep counters
  other_fitness               running, cycling, walking, yoga, pilates, mobility,
                              dance, combat, general activity tracking
Categories outside the universe: health_medical, womens_health,
mind_sleep_habit, health_other, non_fitness.
"""
import csv
import os
import re

SEGMENTS = [
    "strength_tracker", "ai_planner", "programs_coaching", "massmarket_home_workout",
    "gym_chain_member", "wearable_platform_equipment", "coaching_platform_b2b",
    "nutrition_adjacent", "niche_discipline", "other_fitness",
]
CORE_SEGMENTS = ["strength_tracker", "ai_planner", "programs_coaching",
                 "massmarket_home_workout", "niche_discipline"]
STRENGTH_CORE = ["strength_tracker", "ai_planner", "programs_coaching", "niche_discipline"]

OVERRIDES_CSV = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ios_segment_overrides.csv")


def R(p):
    return re.compile(p, re.I)


NON_FITNESS_GENRES = {"Games", "Spiele", "Shopping", "Finance", "Finanzen", "News", "Weather", "Wetter",
                      "Travel", "Reisen", "Books", "Bücher", "Photo & Video", "Foto und Video", "Music", "Musik",
                      "Entertainment", "Unterhaltung", "Navigation", "Developer Tools", "Graphics & Design",
                      "Magazines & Newspapers", "Stickers", "Kids", "Nachrichten", "Shopping", "Wirtschaft"}
HF_GENRES = {"Health & Fitness", "Gesundheit und Fitness"}
SPORT_GENRES = {"Sports", "Sport"}

# vocabulary -----------------------------------------------------------------
STRONG = R(r"(\bwork-?outs?\b|\bgyms?\b|weight ?lift|power ?lift|\blift(s|ing|er|ers)?\b|exercis|fitness|muscle|bodybuild|barbell|dumbbell|kettlebell|\bhiit\b|\bcardio\b|calisthenic|cross-?fit|\bwods?\b|hypertrophy|strength training|weight training|resistance training|personal train|krafttraining|trainingsplan|\bbench press|deadlift|\bsquats?\b)")
WEAK = R(r"(\btrain(ing|er|ers|ed)?\b|\bcoach(ing|es)?\b|\bstrength\b|\bstrong(er|est)?\b|\bfit\b|\breps?\b|\bsets?\b|\babs\b|athlet|\bshred|\bbulk|\bgains?\b|\bpump|swole|\biron\b|\bsweat|\bsculpt|\bburn\b|performance|\bsport)")

N_GAME_LIKE = R(r"(simulator|tycoon|\bidle\b|clicker|\bpuzzle|match ?3|sudoku|solitaire|\bmerge\b|(?<!crossfit )(?<!hyrox )\bgames?\b)")
N_MUSIC = R(r"(\bmusic\b|\bradio\b|playlist|\bbeats\b|\bbpm\b|podcast)")
N_MEDICAL_HARD = R(r"(kegel|pelvic|physio|physical therapy|\brehab|vibrat|massag|erectile|incontinen)")
N_HEALTH_UTIL = R(r"(health (export|data|sync|widget|auto export)|exporter|\bcsv\b|webhook|home assistant|shortcuts|fitness stats|workout (map|tail trim)|merge & trim workouts|fit card|fittocal|healthpatch|healthlog)")
N_HEALTH_MISC = R(r"(sauna|cold plunge|ice bath|death clock|life expectancy|toothbrush|oral-b|pollen|essential oils|medicinal herbs)")
N_VITALS = R(r"(heart ?rate|\bhrv\b|cardiogram|\bpuls(e|alarm)\b|cardio ?(monitor|pulse|byte)|\bbpm\b)")
N_FITNESS_TEST = R(r"(beep test|bleep test|yo-?yo test|pacer test|cooper test|shuttle run)")
GYMISH = R(r"(work-?out|\bgym|lift(s|ing|er)?\b|strength|exercis|muscle|bodybuild|barbell|dumbbell|kettlebell|\btraining|\breps?\b|\bsets?\b|hypertrophy|powerlift|calisthenic)")
GYM_AND_HOME = R(r"((gym|studio)\s*(&|and|or|,|/|\+)\s*home|home\s*(&|and|or|,|/|\+)\s*(the )?gym)")
WEIGHT_LOSS = R(r"(lose weight|weight ?loss|fat loss|abnehmen)")
N_INSURER = R(r"\b(aetna|cigna|mycigna|humana|myhumana|kaiser permanente|bcbs\w*|blue ?cross|blue ?shield|unitedhealth\w*|\buhc\b|anthem|carefirst|\bvsp\b|delta dental|medbridge|limber health|teladoc|zocdoc|goodrx|\bcvs\b|walgreens|betterhelp|talkspace|headway|grow therapy|\brula\b|sydney health|healow|myquest|labcorp|optum|oscar health|molina|ambetter|wellcare|highmark|florida blue|premera|regence|\bnhs\b|\bbupa\b|medibank|doctolib|barmer|hinge health|sword health|mychart|medicare|medicaid|\bhims\b|\bhers\b|noom med|henry meds|rally coach|\baok\b|\btk-|\bdak\b|\bikk\b|\bhkk\b|\bbkk\b|\bkkh\b|debeka|\bdkv\b|mybupa|\bnib\b|\bhcf\b|\bhbf\b|\bahm\b|medicash|\baxa\b|teachers health|vitality uk|krankenkasse|health insurance|116117|dynacare|jean coutu)")
N_MEDICAL = R(r"(blood ?pressure|blood sugar|glucose|diabet|heart ?rate monitor|heart rate:|\bpuls(e|ebit)\b|\becg\b|\bekg\b|spo2|oximeter|medication|pill reminder|glp-?1|peptide|ozempic|semaglutide|tirzepatide|mounjaro|wegovy|zepbound|\bpatient|pharmacy|telehealth|\bdoctor|\bclinic|hospital|health plan|insurance|\bdental|vision care|\bhearing|tinnitus|migraine|symptom|psychiatr|\brehab|physio|physical therapy|scoliosis|sciatica|back pain|knee pain|neck pain|\btmj\b|kegel|pelvic|incontinen|erectile|testosterone|hormone|blood test|lab results|biomarker|\bvitals\b|thermometer|\bmedical|health ?care|first aid|\bcpr\b|vaccin|allergy|asthma|cancer|dementia|parkinson|stroke|arthritis|chiropract|massag|vibrat|acupressure|reflexology|eye (exercise|training|care)|\bsnor|apnea|krankenkasse|gesundheitskarte|rezept)")
N_WOMENS = R(r"(\bperiod\b|ovulation|fertil|pregnan|\bbaby\b|menopaus|breastfeed|contraction|cycle (tracker|&|and) |menstrua|\bivf\b|conceiv|zyklus|schwanger)")
N_MIND = R(r"(meditat|\bsleep|\bcalm\b|mindful|\brelax|breath(e|ing|work|wrk)|hypnos|anxiety|\bmental|\bmood\b|affirmation|motivation|\bquotes\b|self-?care|white noise|binaural|brainwave|\badhd\b|\bstress|manifest|\balarm\b|wake up|\bdream|gratitude|\btherap|\bhabits?\b|\bstreaks\b|\bfocus\b|looksmax|glow ?up|skin ?care|skincare|face yoga|jawline|mewing|\bhair\b|\bquit\b|\bsober|sobriety|nofap|\bporn|\bsmok|\bvape|vaping|alcohol|\bbible|\bprayer?\b|astrolog|horoscope|tarot|bedtime|insomnia|lullab|\basmr\b|rain sounds|nature sounds|\bnoise\b|chakra|reiki|sound bath|solfeggio|subliminal|lucid|\bjournal|\bdiary|water (tracker|reminder|intake)|drink water|hydrat|screen ?time|dopamine|life coach|routine planner|to-?do|schlaf)")
N_NUTRITION = R(r"(calorie|kalorien|\bkcal\b|\bmacros?\b|\bdiet\b|\bdiets\b|\bdieta\b|diät|fasting|fasten|\bmeals?\b|\bfood|nutri|ernährung|\bprotein|\bketo|\bcarbs?\b|recipe|rezepte|\beat(ing|s)?\b|weight ?watchers|\bnoom\b|lose it!|myfitnesspal|cronometer|macrofactor: |lifesum|\byazio|\bfddb\b|fatsecret|\bbmi\b|body ?fat|weight (tracker|diary|log|monitor|loss tracker)|monitor your weight|weigh-?in|supplement|vitamin|creatine|food scanner|ingredient|grocery|\bcal ai\b|bitepal|\byuka\b|abnehmen|body measurements?|progress pics|happy scale)")
N_NUTRITION_STRICT = R(r"(calorie|kalorien|\bmacros?\b|\bdiet\b|diät|fasting|nutrition|\bketo|meal plan|weight ?watchers|\bbmi\b|body ?fat|weight (tracker|diary|log))")
N_GYM_CHAIN = R(r"(planet fitness|crunch fitness|la fitness|anytime fitness|\baf app\b|24 ?hour fitness|\b24go\b|gold'?s gym|\bequinox|life ?time (digital|fitness)|\bymca|\bywca|orangetheory|\bf45\b|pure ?gym|the gym group|david lloyd|virgin active|nuffield health|fitness first|goodlife|snap fitness|\bjetts\b|plus fitness|world gym|blink fitness|e[oō]s fitness|vasa fitness|\bchuze\b|\byoufit\b|esporta|xsport|retro fitness|fitness 19|genesis health clubs|\bmcfit\b|\bfitx\b|clever ?fit|john reed|fitness ?park|basic-?fit|bannatyne|village (gym|health)|total fitness|jd gyms|everlast gym|revo fitness|derrimut|club lime|\bfitstop\b|\bgymbox\b|third space|1rebel|barry[’']?s\b|soulcycle|cyclebar|pure barre|club pilates|yogasix|stretchlab|rumble boxing|burn boot ?camp|ufc gym|title boxing|9round|in-shape fitness|onelife fitness|o2 fitness|workout anytime|fit4less|fitness world|nordic wellness|urban sports club|kieser|energie fitness|everyone active|places leisure|freedom leisure|leisure cent(re|er)|zap fitness|city fitness|fitness cartel|classpass|wellhub|gympass|wellpass|\bhussle\b|fitness connection|bay club|chelsea piers|\bjcc\b|rec(reation)? cent(er|re)|athletic club|health club|fitness club|sports ?club|mountainside fitness|the edge fitness|\bffit\b|fitinn|easyfitness|body ?street|mrs\.? ?sporty|update fitness|activ fitness|holmes place|aspria|hotworx|hot ?works|row house|solidcore|camp gladiator|mindbody: |fitness sf|american family fitness|california family fitness|the gym\b|gymnation|fitness time|anytime fitness|genesis fitness|fernwood|curves\b|lift brands|ymca|\bthe y\b|\bregion y\b|gym location|vasa\b|crunch\b(?! (challenge|workout)))")
N_B2B = R(r"(trainerize|truecoach|\beverfit|my ?pt ?hub|pt distinction|kahunas|coachrx|\bfitsw\b|teambuildr|bridge ?athletic|coachnow|hevy coach|mindbody (business|for)|glofox|wodify|pushpress|zen planner|\bteamup\b|gymmaster|clubready|gymdesk|wellnessliving|vagaro|arketa|mywellness|virtuagym|trainerfu|coach(ing)? (software|platform|crm)|for (coaches|trainers|personal trainers?|gyms|gym owners|pts)\b|gym management|member management|\babc (fitness|ignite)|netpulse|myiclub|clubwise|\bmembr\b|perfect gym|fitbudd|quickcoach|trainermetrics|nudge coach|practice better|healthie|strivee|\bfitr\b|exercise\.com|trainheroic|upper hand|punchpass|momence|\bbsport\b|eversports|magicline|\bhapana|clubworx|pt ?minder|coach catalyst|superset coach|trainers? ?& ?clients|trainer(s)? and clients|client app|\bstaff app\b)")
N_WEARABLE = R(r"(garmin|fitbit|google health|google fit|\bwhoop\b|\boura\b|polar (flow|beat)|suunto|\bcoros\b|\bzepp\b|amazfit|huawei health|samsung health|mi fitness|xiaomi|withings|renpho|\beufy|fitdays|arboleaf|\binbody\b|hume health|ultrahuman|ringconn|peloton|\bifit\b|\btonal\b|tempo (fit|move)|hydrow|echelon|\bjrny\b|bowflex|nordictrack|zwift|kinomap|speediance|vitruvian|technogym|concept2|ergdata|\bwahoo\b|myzone|morpheus|apple watch|for watch|watch ?os|smart ?watch|smart ?band|smart ?ring|smart scale|\bscale\b|treadmill|da fit|da rings|veryfit|\bh band\b|\bfitpro\b|gloryfit|hryfine|wearfit|keep health|\blefun\b|fitcloud|qwatch|runmefit|zeroner|wearpro|\bomron|ihealth|beurer|medisana|sportstech|yesoul|merach|walkingpad|kingsmith|urevo|sunny health|aviron|ergatta|\bclmbr\b|\bfiture\b|lululemon studio|fightcamp|liteboxer|litesport|supernatural|apple fitness|athlytic|\bbevel\b|gentler streak|healthfit|workoutdoors|heartwatch|autosleep|training today|\bhrv\b|\bstryd\b|form swim|\begym\b|power plate|wattbike|rouvy|trainerroad|fulgaz|life fitness|\bprecor\b|powerdot|compex|therabody|hyperice|dribbleup|fitshow|\bfitiv\b|peakwatch|restortrain|activity tracker・|fitnessview|watch (workout|fitness|sleep)|heart ?rate (zones?|training)|\bzones?\b for training|pixel watch|galaxy (fit|watch)|noise ?fit|fire-?boltt|haylou|\bcolmi\b|zeblaze)")
N_NICHE_DISC = [
    ("powerlifting", R(r"(powerlift|power lift|\bwilks\b|strongman|\busapl\b|usa powerlifting|\bipf\b|squat bench deadlift|bar is loaded|powerbuild|juggernaut|conjugate|westside|\b5/?3/?1\b|\b531\b|wendler|smolov|sheiko|nsuns|\bgzcl)")),
    ("olympic_weightlifting", R(r"(olympic (weight)?lift|\bsnatch\b|clean (&|and) jerk|weightlifting (coach|house|federation)|usa weightlifting|\biwf\b|\boly\b)")),
    ("crossfit_hyrox", R(r"(cross-?fit|\bwods?\b|\bamrap\b|\bemom\b|functional fitness|sugarwod|\bbtwb\b|whiteboard|smartwod|wodbook|wodproof|comptrain|\bhwpo\b|\bprvn\b|linchpin|street parking|hyrox|roxfit|hybrid (race|athlete|training)|spartan race|\bdeka\b|\bmurph\b)")),
    ("calisthenics", R(r"(calisthenic|street ?workout|body-?weight|pull[- ]?ups?\b|push[- ]?ups?\b|muscle[- ]?ups?\b|handstand|planche|front lever|gymnastic rings|\bthenx\b|caliverse|madbarz|bar ?brothers|sit[- ]?ups?\b|burpee|\bheria\b|klimmz|liegest)")),
    ("kettlebell", R(r"(kettle ?bell|\bmace\b|club ?bell|sandbag)")),
]
N_TOOL = [
    ("timer", R(r"(timer\b|tabata|\binterval|stopwatch|countdown|rest timer|\bchrono|round (timer|bell)|metronome|seconds pro)")),
    ("calculator", R(r"(calculator|\bcalc\b|\b1 ?rm\b|one rep max|rep max|plate (calc|loader|math|rack)|bar(bell)? loader|barbell math|converter|rechner)")),
    ("rep_counter", R(r"(rep(s|etition)? ?count|\bcounter\b|count (my |your )?reps|\btally\b|clicker)")),
]
TOOL_CONTEXT = R(r"(work-?out|\bgym|\bhiit\b|tabata|\binterval|\bwod|\breps?\b|repetition|\blift|barbell|\bplate|\b1 ?rm\b|rep max|exercis|boxing|training|fitness|amrap|emom|\bsets?\b|rest timer|round|crossfit|strength|bodybuild|powerlift|kettlebell|squat|bench|deadlift|push[- ]?up|pull[- ]?up|sit[- ]?up|plank|jump)")
TOOL_EXCLUDE = R(r"(step|pedomet|calorie|macro|\bbmi\b|body ?fat|meditat|sleep|pomodoro|study|focus|egg|cook|kitchen|tip\b|loan|mortgage|tax|pregnan|contraction|period|ovulation|fasting|water|pill|medic|prayer|speech|presentation|photo|camera|chess|poker|game|dice|score|scoreboard|mileage|hours|timesheet|scientific|fraction|currency|gpa|grade)")
N_MASS = R(r"(home ?work-?outs?|at[- ]home|\bhome\b.{0,20}\b(fitness|exercise|training|gym)|home (fitness|exercise|training|gym)|no equipment|without equipment|\b(7|14|21|28|30|60|90|100)[- ]?days?\b|\bchallenges?\b|lose weight|weight ?loss|fat (burn|loss)|burn fat|fat burning|\bbelly|\babs\b|six[- ]?pack|6[- ]?pack|\bbutt\b|booty|\bglutes?\b|buttocks|\b(legs?|arms?|chest|back|shoulders?|core|biceps?|triceps?|thighs?|upper body|lower body|full body)\b.{0,12}work-?outs?|7[- ]?min(ute)?|\bseven\b|daily work-?outs?|work-?outs? for (women|men|kids|seniors|beginners|girls|boys|teens)|(women|men|female|male|girls?|ladies|lady|woman|man)[’']?s? (work-?outs?|fitness|gym)|fitness for (women|men)|female fitness|height increase|grow taller|\blazy\b|bed work-?out|chair work-?out|quick work-?out|\bhiit\b|\bcardio\b|aerobic|dumbbell|resistance band|flat stomach|\bslim|\btoned?\b|bikini|summer body|fit at home|\bseniors?\b|over (40|50|60)|\b(40|50|60)\+|walking work-?out|indoor walk|muscle booster|madmuscles|betterme|justfit|lazyfit|fitcoach|easy work-?out|simple work-?out|beginner work-?out|workouts? for beginners|stay fit|get fit|keep fit|shape up|hourglass|\bwaist|ripped in|plank|jumping jack|stretch & |warm[- ]?up)")
N_AI = R(r"(\bai\b|a\.i\.|\bgpt\b|artificial intelligence|generator|\bsmart ?(coach|trainer|workout|gym|fitness)|adaptive|algorithm|\bbot\b|virtual (coach|trainer)|digital (coach|trainer)|auto[- ]?(progress|regulat))")
N_TRACKER = R(r"(tracker|\btrack\b|tracking|\blogs?\b|logger|logging|log ?book|\bjournal|\bdiary|\bnotes?\b|notebook|\brecords?\b|\bstats\b|progress(ion)?\b|\bprs?\b|spreadsheet|tagebuch|gymbook|fitnotes|liftlog|gymlog|repcount|\breps\b - )")
TRACKER_EXCLUDE = R(r"(habit|activity tracker|\bcardio\b|map ?my|heart ?rate|step|pedomet|calorie|macro tracker|\bfood|\bmeal|sleep|\bmood\b|weight (tracker|log|diary)|period|cycle|water|fasting|\brun(ning)?\b|\bride\b|cycling|\bswim|\bhike|walk|gps|route|blood|symptom|medic|peptide|glp|golf|tennis|pickleball|score|mileage|expense|time ?sheet|hours|budget|fishing|hunt)")
N_PLANNER = R(r"(planner|\bplans?\b|routines?\b|programs?\b|programme|builder|creator|maker|\bsplits?\b|trainingsplan|\btemplates?\b)")
N_OTHERFIT = [
    ("running", R(r"(\bruns?\b|running|runner|\b5k\b|\b10k\b|marathon|\bjog|couch to|\bc25k\b|\bpace\b|strava|runkeeper|\brunna\b|map ?my ?(run|fitness|ride|walk)|nike run|adidas running|\btrail|\bultra\b|\bsprint|parkrun|laufen|lauf-)")),
    ("cycling", R(r"(cycling|cyclist|\bbike\b|biking|\brides?\b|\bspin(ning)?\b|\bmtb\b|komoot|\bvelo)")),
    ("walking_steps", R(r"(\bwalk|step ?(counter|tracker)|\bsteps?\b|pedometer|\bhik(e|ing)|alltrails|stepsapp|sweatcoin|weward|\bstride|rucking|\bruck\b|schritt|get paid|earn money|\bstepbet|stompers|scrambly)")),
    ("yoga_pilates_mobility", R(r"(\byoga|pilates|\bbarre\b|stretch|mobility|flexib|\bsplits\b|tai ?chi|qi ?gong|somatic|lagree|foam roll|myofascial|prehab|dehn|posture|bend\b)")),
    ("dance_combat_sport", R(r"(\bdanc|zumba|\bswim|\bclimb|boulder|\bbox(ing|er)?\b|kickbox|\bmma\b|karate|jiu[- ]?jitsu|\bbjj\b|muay|taekwondo|martial|\bfight|\bgolf|tennis|padel|pickleball|soccer|football|basketball|baseball|volleyball|hockey|\bski|\bsurf|skate|\brow(ing|er)?\b|jump ?rope|skipping|triathl|trampoline|hula|pole (dance|fitness)|aerial|ballet|gymnast|parkour|\bcheer|wrestl|\bjudo|cricket|rugby|lacrosse|softball|badminton|squash|navy seal|military|army|police|firefighter|tactical)")),
    ("activity_general", R(r"(activity tracker|fitness tracker|health tracker|health coach|wellness|wellbeing|well-being|longevity|healthy|\bhealth\b)")),
]
GYM_VOCAB = R(r"(\bgym|\blift|strength|bodybuild|muscle|dumbbell|barbell|\bweights\b|weight ?(lift|train)|hypertrophy)")

# description vocab ------------------------------------------------------------
def _count(patterns, text):
    return sum(1 for p in patterns if p in text)


D_LOG = ["log your workout", "log workouts", "log your sets", "log sets", "log each set", "log every set", "log your lifts", "log exercises",
         "track your workouts", "track workouts", "track your lifts", "track sets", "track your sets", "track every set", "track every rep",
         "workout log", "workout tracker", "gym log", "gym tracker", "lifting log", "training log", "workout journal", "workout diary",
         "sets and reps", "sets, reps", "reps and weight", "weight and reps", "sets & reps", "reps & weight", "weight, reps",
         "personal record", "personal best", " prs", "1rm", "one rep max", "one-rep max", "rest timer", "superset", "drop set", "warm-up set", "warm up set",
         "workout history", "exercise history", "progressive overload", "training volume", "total volume", "plate calculator",
         "custom routine", "create your own routine", "create routines", "create your own workout", "custom workouts", "custom exercises",
         "workout templates", "templates", "progress charts", "progress graphs", "charts and graphs", "body measurements",
         "export your data", "csv", "apple health", "no subscription", "no ads", "previous workout", "last workout", "notes for each",
         "rpe", "rir", "logging", "tracker", "trainingstagebuch", "protokollieren"]
D_AI = ["ai-powered", "ai powered", "powered by ai", "artificial intelligence", "ai coach", "ai trainer", "ai personal trainer",
        "ai fitness", "ai workout", "ai-generated", "ai generated", "ai-driven", "ai driven", "machine learning", "algorithm",
        "adaptive", "adapts to", "adapt to your", "automatically adjust", "auto-adjust", "generates", "generate a workout", "generate workouts",
        "generated for you", "workout generator", "smart workout", "learns from", "learns your", "recovery status", "muscle recovery",
        "chatgpt", "gpt", "builds your workout", "builds a workout", "creates a personalized", "personalized workout plan",
        "tailored to your", "dynamic workout", "recommendation engine", "smart recommendations", "auto-progression", "autoregulat",
        "ai-based", "ai based", "using ai", "with ai", "ai assistant", "ai chat", "ai form", "ai plan", "ai gym", "ai strength", "ai-personal"]
D_PROG = ["programs designed by", "designed by", "expert trainers", "world-class trainers", "certified personal trainer", "certified trainers",
          "our coaches", "our trainers", "top coaches", "on-demand", "on demand", "video workouts", "video classes", "workout videos",
          "follow-along", "follow along", "new workouts every", "new workouts weekly", "new classes", "challenges", "training programs",
          "workout programs", "training plans", "meal plans", "recipes", "community", "1-on-1", "1:1", "one-on-one", "your coach",
          "message your coach", "personal coach", "real coach", "human coach", "exclusive content", "join the team",
          "train with me", "my workouts", "my programs", "my training", "founder", "as seen on", "instagram", "youtube", "influencer",
          "transformation", "weeks program", "week program", "-week", "program library", "proven programs", "classes", "instructors",
          "coaching", "guided workouts", "audio", "trainer-led", "coach-led", "expert-led", "expert-designed", "science-based programs"]
D_CLUB = ["book classes", "book a class", "book your class", "book your classes", "class booking", "class bookings", "class schedule",
          "class schedules", "class timetable", "timetable", "check in", "check-in", "digital key", "membership card", "member card",
          "manage your membership", "manage your account", "club news", "club locations", "find a club", "find a gym", "opening hours",
          "guest pass", "our gym", "our club", "our studio", "our facilities", "your club", "your gym", "your studio", "front desk",
          "door access", "24/7 access", "book a session", "book sessions", "upcoming classes", "purchase passes", "class packs",
          "pay your bill", "freeze your", "upgrade your membership", "club hours", "amenities", "tanning", "childcare", "kids club",
          "sign up for classes", "register for classes", "view schedules", "view class", "view the schedule", "our box", "our location",
          "class times", "waitlist", "kurse buchen", "kursplan", "fitnessstudio", "mitgliedschaft", "studio-check", "gym access",
          "access the gym", "access to the gym", "access our", "scan in", "barcode", "qr code to enter", "reserve your spot", "book your spot"]
D_COACHCLIENT = ["your coach", "your trainer", "your personal trainer", "provided by your", "assigned by your", "invite", "invitation", "clients",
                 "client", "coaching business", "white label", "white-label", "for personal trainers", "for fitness professionals", "for coaches",
                 "grow your business", "manage your clients", "your athletes", "deliver workouts", "deliver programs", "check-ins", "habit coaching",
                 "with your coach", "from your coach", "by your coach", "by your trainer", "from your trainer", "online coaching", "coaching program",
                 "1-on-1 coaching", "1:1 coaching", "personalized coaching", "accountability"]
D_DEVICE = ["bluetooth", "pair your", "pair with", "sync with your", "syncs with your", "smart scale", "smartwatch", "smart watch", "smart band",
            "smart ring", "wearable", "connect your bike", "connect your treadmill", "connected fitness", "compatible devices", "compatible with our",
            "our equipment", "our treadmill", "our bike", "our rower", "firmware", "watch faces", "dial", "notifications on your", "call reminder",
            "sedentary reminder", "hardware", "sensor", "heart rate strap", "chest strap", "body composition analyzer", "your device", "the device",
            "smart home gym", "connected equipment", "smart equipment", "smart dumbbell", "smart bike", "connect to your"]
D_HOME = ["no equipment", "at home", "home workout", "lose weight", "weight loss", "burn fat", "belly fat", "30 day", "30-day", "28 day", "28-day",
          "abs", "six pack", "7 minute", "7-minute", "beginner friendly", "bodyweight", "anytime, anywhere", "anywhere, anytime", "just a few minutes",
          "minutes a day", "fat burning", "lose belly", "slim", "tone", "sweat", "without equipment", "no gym"]
D_NUTR = ["calorie", "calories", "macros", "macronutrient", "diet", "fasting", "meal", "food diary", "food log", "barcode scanner", "nutrition",
          "recipes", "protein", "carbs", "keto", "weight loss", "bmi", "water intake", "grocery", "kalorien"]
D_WORKOUT = ["workout", "workouts", "exercise", "exercises", "gym", "training", "strength", "muscle", "lifting", "reps", "sets", "fitness",
             "cardio", "hiit", "bodybuilding", "trainer", "coach", "krafttraining", "übungen", "trainingsplan"]
D_STRENGTH = ["gym", "barbell", "dumbbell", "lifting", "weightlifting", "weight training", "strength training", "bodybuilding", "hypertrophy",
              "squat", "bench press", "deadlift", "muscle", "powerlifting", "reps", "sets", "resistance training", "weights", "strength"]

# Curated high-volume publishers of generic home / weight-loss / 30-day workout
# apps (matched on developer + seller).  The build script additionally flags,
# from the data, every developer with >= 3 apps classified massmarket.
MASSMARKET_PUBLISHERS = R(r"(leap (health|fitness)|abishkking|fast builder|welltech|betterme|amazing apps|simple design|\bvgfit\b|nexoft|\bluni\b|daily workout apps|takalogy|\bverv\b|perigee|nexercise|fitify|appyfurious|gismart|enerjoy|ego360|loyal health|shred apps|fitric|mobway|axiom mobile|at team llc|ohealth apps|fitness22|samantha roobol|powerpunch|shane clifford|vera molofeeva|olson applications|javid multani|anna basalyga|passion4profession|zipoapps|zipo apps|dmytro (shvaher|dolotov)|muslim zabirov|\brumble enterprise)")


# White-label vendors: one developer account publishing many operator-branded apps.
# Gym-software vendors -> the branded apps are gym / studio member apps;
# coach-software vendors -> the branded apps are a coach's client app.
GYM_VENDOR_DEVS = R(r"(pushpress|perfect gym|treshna|gym flow limited|teamup sports|momence|smart health clubs|smartweights|wodify|zen planner|glofox|mindbody|netpulse|\begym\b|abc fitness|digifit|virtuagym|clubready|\bxplor\b|hapana|clubworx|gymdesk|wellnessliving|arketa|\bbsport\b|mariana tek|motionsoft|daxko|club automation|innovatise|legitfit|rhinofit|gymcatch|fitogram|magicline|eversports|resamania|wellyx|zenoti|vagaro|punchpass|clubwise|keepme|branded apps|fitness on demand|gymmaster|upace|clubconnect|myfitapp|engage app|fisikal|trainingmate|fitsense)")
COACH_VENDOR_DEVS = R(r"(trainerize|kahunas|everfit|exercise\.com|\bfitr\b|sutra fitness|my pt hub|pt distinction|truecoach|trainerfu|fitbudd|coachrx|quickcoach|my strength book|trainheroic|teambuildr|bridgeathletic|coachmeplus|passion\.io|uscreen|playbook|\bwlth\b|ptenhance|fitspark|superset|appex|trainwell|budgym|strivee|hexfit|coachplus|mevolife|virtuagym)")


def load_overrides():
    ov = {}
    if os.path.exists(OVERRIDES_CSV):
        with open(OVERRIDES_CSV, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                if row.get("app_id"):
                    ov[int(row["app_id"])] = row
    return ov


def signals(app):
    d = (app.get("description") or "").lower()
    return {
        "log": _count(D_LOG, d), "ai": _count(D_AI, d), "prog": _count(D_PROG, d), "club": _count(D_CLUB, d),
        "cc": _count(D_COACHCLIENT, d), "dev": _count(D_DEVICE, d), "home": _count(D_HOME, d),
        "nutr": _count(D_NUTR, d), "wo": _count(D_WORKOUT, d), "str": _count(D_STRENGTH, d),
    }


def classify(app, overrides=None):
    """app: dict(app_id, name, developer, seller, description, primary_genre).
    Returns dict(category, segment, subsegment, rule)."""
    overrides = overrides or {}
    aid = app.get("app_id")

    def out(seg, sub="", rule=""):
        if seg in SEGMENTS:
            return {"category": seg, "segment": seg, "subsegment": sub, "rule": rule}
        return {"category": seg, "segment": "", "subsegment": sub, "rule": rule}

    if aid in overrides:
        o = overrides[aid]
        return out((o.get("segment") or "").strip() or "non_fitness", (o.get("subsegment") or "").strip(), "manual_override")

    n = (app.get("name") or "").lower()
    dev = ((app.get("developer") or "") + " | " + (app.get("seller") or "")).lower()
    genre = app.get("primary_genre") or ""
    is_hf, is_sport = genre in HF_GENRES, genre in SPORT_GENRES
    strong = bool(STRONG.search(n))
    weak = bool(WEAK.search(n))
    s = signals(app)
    n_mass = GYM_AND_HOME.sub(" ", n)  # "Gym & Home Workouts" is not a home-workout signal

    if genre in NON_FITNESS_GENRES:
        return out("non_fitness", genre.lower(), "genre")
    if (N_GAME_LIKE.search(n) and not is_hf) or N_MUSIC.search(n):
        return out("non_fitness", "game_or_music", "name_game_music")
    otherfit_name = next((sub for sub, rxp in N_OTHERFIT[:5] if rxp.search(n)), None)
    if otherfit_name == "dance_combat_sport" and not (is_hf or s["wo"] >= 3):
        otherfit_name = None  # sports scores / club management apps are not fitness apps
    fit_ctx = (strong or ((is_hf or is_sport) and (weak or s["wo"] >= 2 or otherfit_name)) or s["wo"] >= 6)

    # ---- name rules -------------------------------------------------------
    if N_FITNESS_TEST.search(n):
        return out("niche_discipline", "timer", "name_fitness_test")
    for sub, rxp in N_TOOL:
        if rxp.search(n) and not TOOL_EXCLUDE.search(n) and (TOOL_CONTEXT.search(n) or ((is_hf or is_sport) and s["wo"] >= 2)):
            if sub == "rep_counter" and N_TRACKER.search(n) and GYM_VOCAB.search(n):
                break  # e.g. a gym log that also counts reps -> handled as tracker below
            if re.search(r"\brun|\b5k\b|\b10k\b|runner|stair|step", n):
                break  # running interval / step counters are not gym tools
            return out("niche_discipline", sub, "name_tool")
    if N_INSURER.search(n):
        return out("health_medical", "insurer_telehealth", "name_insurer")
    if N_MEDICAL_HARD.search(n):
        return out("health_medical", "", "name_medical")
    if N_HEALTH_UTIL.search(n):
        return out("wearable_platform_equipment", "apple_health_data_utility", "name_health_util")
    if N_HEALTH_MISC.search(n):
        return out("health_other", "", "name_health_misc")
    if N_GYM_CHAIN.search(n) and not N_TRACKER.search(n) and (
            s["club"] >= 1 or not (N_PLANNER.search(n) or N_MASS.search(n_mass) or N_AI.search(n))):
        return out("gym_chain_member", "", "name_chain")
    if N_B2B.search(n):
        return out("coaching_platform_b2b", "", "name_b2b")
    if N_WEARABLE.search(n):
        return out("wearable_platform_equipment", "", "name_wearable")
    if N_VITALS.search(n):
        if re.search(r"zone|training|work-?out", n):
            return out("wearable_platform_equipment", "heart_rate_training", "name_vitals_training")
        return out("health_medical", "vitals", "name_vitals")
    if N_MEDICAL.search(n) and not strong:
        return out("health_medical", "", "name_medical")
    if N_WOMENS.search(n) and not strong:
        return out("womens_health", "", "name_womens")
    if N_NUTRITION.search(n) and not re.search(r"work-?out|\bgym|exercise|lifting|training", n) and (
            is_hf or genre == "Medical" or (N_NUTRITION_STRICT.search(n) and s["nutr"] >= 3)):
        return out("nutrition_adjacent", "", "name_nutrition")
    if N_MIND.search(n) and (not strong or re.search(r"meditat|breath|sleep|habit", n)) and not re.search(
            r"(work-?out|gym|lift|fitness|training|exercise).{0,25}(journal|diary)|(journal|diary).{0,25}(work-?out|gym|lift|fitness|training|exercise)", n):
        return out("mind_sleep_habit", "", "name_mind")
    if GYM_VENDOR_DEVS.search(dev) and (is_hf or is_sport or strong or weak):
        return out("gym_chain_member", "white_label_gym_app", "dev_gym_vendor")
    if COACH_VENDOR_DEVS.search(dev) and (is_hf or is_sport or strong or weak):
        return out("programs_coaching", "white_label_coach_app", "dev_coach_vendor")
    if not fit_ctx:
        return out("health_other" if is_hf else "non_fitness", "", "no_fitness_signal")
    for sub, rxp in N_NICHE_DISC:
        if rxp.search(n):
            return out("niche_discipline", sub, "name_discipline")
    if otherfit_name and not GYM_VOCAB.search(n):
        return out("other_fitness", otherfit_name, "name_otherfit")
    if WEIGHT_LOSS.search(n) and not strong:
        if s["nutr"] > s["wo"]:
            return out("nutrition_adjacent", "weight_loss", "name_weightloss_desc_nutrition")
        return out("massmarket_home_workout", "", "name_weightloss")
    if MASSMARKET_PUBLISHERS.search(dev) and (strong or weak):
        return out("massmarket_home_workout", "curated_publisher", "publisher_massmarket")
    if N_MASS.search(n_mass) and (strong or weak or s["wo"] >= 4):
        if N_AI.search(n) and not re.search(r"home|lose weight|weight ?loss|belly|\babs\b|days?\b|challenge", n_mass):
            return out("ai_planner", "", "name_ai")
        return out("massmarket_home_workout", "", "name_massmarket")
    workoutish = (strong or (weak and s["wo"] >= 3) or s["wo"] >= 5
                  or (s["wo"] >= 4 and max(s["str"], s["prog"], s["log"], s["cc"], s["home"]) >= 2))
    gymish = bool(GYMISH.search(n)) or (s["str"] >= 4 and s["wo"] >= 5)
    if N_AI.search(n) and workoutish and not re.search(r"health coach|life coach|wellness coach|calorie|nutrition|food|meal|diet", n):
        return out("ai_planner", "", "name_ai")
    if N_TRACKER.search(n) and not TRACKER_EXCLUDE.search(n) and (GYMISH.search(n) or (s["str"] >= 4 and s["log"] >= 3)):
        return out("strength_tracker", "", "name_tracker")
    if N_PLANNER.search(n) and gymish:
        if s["ai"] >= 3 and s["ai"] > s["log"]:
            return out("ai_planner", "", "name_planner_desc_ai")
        if s["log"] >= 4 and s["log"] >= s["prog"]:
            return out("strength_tracker", "planner", "name_planner_desc_log")
        return out("programs_coaching", "", "name_planner")

    # ---- description rules -----------------------------------------------
    if s["club"] >= 3 and s["club"] > s["log"]:
        return out("gym_chain_member", "", "desc_club")
    if s["dev"] >= 3 and s["dev"] > s["log"] and s["dev"] >= s["prog"]:
        return out("wearable_platform_equipment", "", "desc_device")
    if s["nutr"] >= 5 and s["nutr"] > s["wo"]:
        return out("nutrition_adjacent", "", "desc_nutrition")
    if workoutish:
        if s["cc"] >= 3 and s["log"] < 5:
            return out("programs_coaching", "coach_client_app", "desc_coach_client")
        if s["ai"] >= 3 and s["ai"] >= s["log"]:
            return out("ai_planner", "", "desc_ai")
        if s["log"] >= 5 and s["log"] > s["prog"] and s["str"] >= 3:
            return out("strength_tracker", "", "desc_log")
        if s["home"] >= 4 and s["home"] > s["log"] and s["str"] < 4:
            return out("massmarket_home_workout", "", "desc_home")
        if otherfit_name and not GYM_VOCAB.search(n):
            return out("other_fitness", otherfit_name, "name_otherfit2")
        return out("programs_coaching", "", "fallback_workout")
    for sub, rxp in N_OTHERFIT:
        if rxp.search(n):
            return out("other_fitness", sub, "name_otherfit3")
    if is_hf:
        return out("health_other", "", "hf_no_workout_signal")
    return out("non_fitness", "", "fallback_none")
