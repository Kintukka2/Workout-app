#!/usr/bin/env python3
"""Rule-based classification of App Store apps for the gym / strength research.

Every app gets a `category`; apps relevant to gym / strength / workout training
additionally get one of the ten `segment` values (= the "universe").

Decision procedure (applied in this order, first match wins unless noted):
  0. manual override (ios_segment_overrides.csv) - reviewed by hand
  1. primary genre Games -> not in universe
  2. NAME rules   (the app title is the strongest signal)
  3. DESCRIPTION rules (counts of distinct phrases per segment)
  4. fallback: Health & Fitness / Sports apps with workout vocabulary ->
     programs_coaching; other fitness activities -> other_fitness; everything
     else -> not in universe.
The rules only read name, developer / seller and description (plus the store
genre to throw out games), as required by the brief.

Segments:
  strength_tracker            logging-first lifting trackers
  ai_planner                  algorithmic / AI workout generators, adaptive plans
  programs_coaching           program libraries, human coaching, influencer / brand apps
  massmarket_home_workout     generic home / weight-loss / 30-day apps incl. gym
                              variants from high-volume publishers
  gym_chain_member            gym / studio operator member apps, class-booking
                              and gym-access memberships
  wearable_platform_equipment wearables, connected equipment, device companions
  coaching_platform_b2b       software for coaches / gyms (multi-tenant platforms)
  nutrition_adjacent          calorie / macro / diet / fasting / weight management
  niche_discipline            powerlifting, CrossFit, calisthenics, kettlebell,
                              Hyrox, timers, calculators, rep counters
  other_fitness               running, cycling, walking, yoga, pilates, mobility,
                              dance, combat, general activity tracking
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


# ---------------------------------------------------------------- name rules
WORKOUT_WORDS = R(r"\b(work-?outs?|gym|gyms|lift(s|ing|er)?|weight ?lifting|weights?|strength|exercis\w*|fitness|fit\b|train(ing|er|ers)?|muscle\w*|bodybuild\w*|barbell|dumbbell\w*|reps?\b|sets?\b|hiit|cardio|abs\b|athlet\w*|coach\w*|shred\w*|bulk\w*|gains?|pump\w*|swole|iron\b|kraft\w*|krafttraining|trainings?plan|musk\w*)")

N_GAME_LIKE = R(r"\b(simulator|tycoon|idle|clicker|puzzle|match ?3|sudoku|solitaire|merge|runner game|game\b|games\b)")

N_MEDICAL = R(r"(blood ?pressure|blood sugar|glucose|diabet|heart ?rate monitor|heart rate:|pulse|\becg\b|\bekg\b|spo2|oximeter|medication|pill reminder|glp-?1|peptide|ozempic|semaglutide|tirzepatide|mounjaro|wegovy|zepbound|patient|pharmacy|telehealth|\bdoctor|clinic|hospital|health plan|insurance|dental|vision care|hearing|tinnitus|migraine|symptom|psychiatr|rehab|physio|physical therapy|scoliosis|sciatica|back pain|knee pain|neck pain|\btmj\b|kegel|pelvic|incontinen|erectile|testosterone|hormone|blood test|lab results|biomarker|vitals|thermometer|medical|\bhealth ?care|healthcare|\bmyhealth|mychart|medicare|medicaid|benefits|wellness rewards|first aid|\bcpr\b|vaccin|allergy|asthma|cancer|dementia|parkinson|stroke|arthritis|prosthe|orthop|chiropract|massage|acupressure|reflexology|eye (exercise|training|care)|snor|apnea)")
N_INSURER = R(r"\b(aetna|cigna|humana|kaiser|bcbs\w*|blue ?cross|blue ?shield|unitedhealth\w*|\buhc\b|anthem|carefirst|\bvsp\b|delta dental|medbridge|limber health|teladoc|zocdoc|goodrx|cvs|walgreens|betterhelp|talkspace|headway|grow therapy|rula\b|sydney health|healow|myquest|labcorp|optum|oscar health|molina|centene|ambetter|wellcare|highmark|florida blue|premera|regence|medi-cal|nhs\b|bupa|medibank|\bhcf\b|\bnib\b|vitality|doctolib|tk-\w+|aok\b|barmer|\bdak\b)")
N_WOMENS = R(r"(period|ovulation|fertil|pregnan|\bbaby\b|menopaus|breastfeed|contraction|cycle (tracker|&|and)|\bcycle\b.*\b(period|health)|menstrua|\bivf\b|conceiv)")
N_MIND = R(r"(meditat|\bsleep|calm\b|mindful|relax|breath(e|ing|work)|hypnos|anxiety|mental|\bmood\b|affirmation|motivation|quotes|self-?care|white noise|\bsounds?\b|binaural|brainwave|\badhd\b|stress|manifest|\balarm\b|wake up|\bdream|gratitude|therap|\bhabit|\bstreaks\b(?!.*workout)|focus\b|looksmax|glow ?up|skin ?care|skincare|face yoga|jawline|mewing|\bhair\b|\bquit\b|sober|sobriety|nofap|\bporn|smok|\bvape|vaping|alcohol|drink(ing)? less|\bbible|\bprayer?\b|astrolog|horoscope|tarot|\bnap\b|bedtime|insomnia|lullab|asmr|rain sounds|nature sounds|noise|chakra|reiki|sound bath|frequency|\bhz\b|solfeggio|subliminal|lucid|journal(?!.*(workout|gym|fitness|training|lift))|diary(?!.*(workout|gym|fitness|training|lift|food|diet))|water (tracker|reminder|intake|drink)|drink water|hydrat|posture|screen ?time|dopamine|detox(?!.*diet))")
N_NUTRITION = R(r"(calorie|calories|kcal|\bmacros?\b|\bdiet\b|dieta|fasting|\bfast\b(?!er)|\bmeal|\bfood|nutri|protein|\bketo|\bcarbs?\b|recipe|\beat(ing|s)?\b|weight ?watchers|weightwatchers|\bnoom\b|lose it|myfitnesspal|cronometer|macrofactor|lifesum|yazio|fddb|fatsecret|\bbmi\b|body ?fat|weight tracker|weigh-?in|weight (diary|log|loss tracker|monitor)|supplement|vitamin|creatine|scanner|ingredient|grocery|cal ai\b|bitepal|yuka)")
N_GYM_CHAIN = R(r"(planet fitness|crunch fitness|\bcrunch\b|la fitness|anytime fitness|\baf app\b|24 ?hour fitness|\b24go\b|gold'?s gym|equinox|life ?time (digital|fitness)|\bymca\b|\bymca|orangetheory|\bf45\b|pure ?gym|the gym group|david lloyd|virgin active|nuffield|fitness first|goodlife|snap fitness|\bjetts\b|plus fitness|world gym|blink fitness|e[oō]s fitness|vasa fitness|chuze|youfit|esporta|xsport|retro fitness|fitness 19|genesis health|mcfit|\bfitx\b|clever ?fit|john reed|fitness ?park|basic-?fit|\bsats\b|bannatyne|village (gym|health)|total fitness|jd gyms|everlast gym|revo fitness|derrimut|club lime|fitstop|gymbox|third space|1rebel|barry'?s|soulcycle|cyclebar|pure barre|club pilates|yogasix|stretchlab|rumble boxing|burn boot ?camp|ufc gym|title boxing|9round|\bcurves\b|in-?shape|onelife fitness|o2 fitness|workout anytime|fit4less|fitness world|nordic wellness|urban sports club|kieser|energie fitness|everyone active|places leisure|freedom leisure|leisure cent(re|er)|zap fitness|city fitness|fitness cartel|classpass|wellhub|gympass|egym wellpass|hussle|lifetime fitness|ea ?fit|fitness connection|fitness sf|bay club|chelsea piers|ymca|jcc\b|rec(reation)? cent(er|re)|athletic club|health club|country club|fitness club|sports ?club|racquet|aquatic|vasa\b|muscle maker|mountainside fitness|the edge fitness|planet fitness|puregym|snap\b fitness|anytime|genesis|eōs|crunch|énergie|fitness time|gold's|ffit|ff24|fitinn|easyfitness|fit\+|fitseveneleven|ai fitness|body ?street|wellyou|all inclusive fitness|mrs\.? ?sporty|injoy|update fitness|migros fitness|activ fitness|holmes place|aspria|gym ?plus\b|my ?gym\b|club ?v\b|oxygen yoga|hotworks|hot ?works|row house|solidcore|\[solidcore\]|title boxing|mayweather|anytime|tru fit|trufit|amped fitness|ascend fitness|fitness factory|world gym|american family fitness|gainesville health|cal fit|california family fitness|in shape|24 hour|lifetime|ymca of|ymca\b|the y\b)")
N_B2B = R(r"(trainerize|truecoach|everfit|my ?pt ?hub|pt distinction|kahunas|coachrx|\bfitsw\b|teambuildr|bridge ?athletic|coachnow|hevy coach|mindbody|glofox|wodify|pushpress|zen planner|\bteamup\b|gymmaster|clubready|gymdesk|wellnessliving|vagaro|arketa|mywellness|virtuagym|trainerfu|coach(ing)? (software|platform|crm)|for (coaches|trainers|personal trainers|gyms|gym owners|pts)\b|gym management|member management|abc (fitness|ignite|glofox)|netpulse|myiclub|clubwise|\bmembr\b|perfect gym|fitbudd|quickcoach|trainermetrics|nudge coach|practice better|healthie|strivee|\bfitr\b|coachaccountable|trainerroad coach|exercise\.com|trainheroic|upper hand|omnify|punchpass|walla\b|momence|bsport|eversports|fitogram|magicline|\bresamania|deciplus|xplor|hapana|clubworx|ptminder|pt minder|keepme|gymsales|trainero|coachy|superset coach|coach catalyst|cronometer pro|carbon coach|avatar nutrition coach)")
N_WEARABLE = R(r"(garmin|fitbit|google health|google fit|whoop|\boura\b|polar (flow|beat)|suunto|\bcoros\b|\bzepp\b|amazfit|huawei health|samsung health|mi fitness|xiaomi|withings|renpho|eufy|fitdays|arboleaf|inbody|hume health|ultrahuman|ringconn|peloton|\bifit\b|\btonal\b|tempo (fit|move)|hydrow|echelon|\bjrny\b|bowflex|nordictrack|zwift|kinomap|speediance|vitruvian|technogym|concept2|ergdata|\bwahoo\b|myzone|morpheus|apple watch|for watch|watch ?os|smart ?watch|smart ?band|smart ?ring|smart scale|\bscale\b|treadmill|da fit|da rings|veryfit|h band|\bfitpro\b|gloryfit|hryfine|wearfit|keep health|\blefun\b|fitcloud|qwatch|runmefit|zeroner|wearpro|\bomron|ihealth|beurer|medisana|sportstech|yesoul|merach|walkingpad|kingsmith|urevo|sunny health|\bsole\+|aviron|ergatta|\bclmbr\b|fiture|lululemon studio|fightcamp|liteboxer|litesport|supernatural|apple fitness|athlytic|bevel\b|gentler streak|healthfit|workoutdoors|heartwatch|autosleep|training today|recover athletics|\bhrv\b|elite hrv|stryd|form swim|\bwatch\b.*\b(workout|fitness|track)|vr\b|quest\b|egym\b|power plate|bodi bike|myx|stages|wattbike|rouvy|trainerroad|fulgaz|icon health|life fitness|precor|matrix|horizon fitness|pvolve equipment|whoop|galaxy (fit|watch)|pixel watch|noise ?fit|boat (wave|crest)|fire-?boltt|fastrack|titan smart|haylou|kospet|blackview|colmi|zeblaze|imilab|oraimo|itel|tecno|oneplus health|realme link|heytap|oppo health|honor health|vivo health)")
N_NICHE = [
    ("powerlifting", R(r"(powerlift|power lift|\bwilks\b|\bdots\b|strongman|\busapl\b|\bipf\b|squat bench deadlift|\bsbd\b|bar is loaded|powerbuild)")),
    ("olympic_weightlifting", R(r"(olympic (weight)?lift|\bsnatch\b|clean (&|and) jerk|weightlifting (coach|house|federation)|usa weightlifting|\biwf\b)")),
    ("crossfit", R(r"(cross-?fit|\bwods?\b|\bamrap\b|\bemom\b|functional fitness|sugarwod|\bbtwb\b|whiteboard|hero wod|box ?wod|smartwod|wodbook|wodproof|comptrain|mayhem|\bhwpo\b|\bprvn\b|invictus|linchpin|street parking|\bhyrox\b|roxfit|hybrid (race|athlete|training)|spartan race|deka\b|tactical|murph)")),
    ("calisthenics", R(r"(calisthenic|street ?workout|body-?weight (training|workout|fitness|exercise)|pull-?ups?\b|push-?ups?\b|pushups?\b|pullups?\b|muscle-?ups?\b|handstand|planche|front lever|\bdips\b|gymnastic rings|thenx|caliverse|madbarz|bar ?brothers|sit-?ups?\b|situps?\b|squats? (counter|challenge|trainer)|burpee|plank (timer|challenge|workout))")),
    ("kettlebell", R(r"(kettle ?bell|\bkb\b workout|mace\b|club ?bell|sandbag)")),
    ("timer", R(r"(\btimer|tabata|interval|stopwatch|countdown|round timer|rest timer|\bchrono|boxing (round|bell)|metronome|seconds pro)")),
    ("calculator", R(r"(calculator|\bcalc\b|1 ?rm\b|one rep max|rep max|plate (calc|loader|math|rack)|bar(bell)? loader|barbell math|converter|\bcalcs\b)")),
    ("rep_counter", R(r"(rep(s|etition)? ?count|\bcounter\b|count (my |your )?reps|tally|clicker)")),
]
N_MASS = R(r"(home ?workout|at[- ]home|\bhome\b.*\b(fitness|exercise|training|gym)|no equipment|without equipment|\b(7|14|21|28|30|60|90|100)[- ]?days?\b|challenge|lose weight|weight ?loss|fat (burn|loss)|burn fat|fat burning|belly|\babs\b|six ?pack|6 ?pack|\bbutt\b|booty|glute|buttocks|\b(legs?|arms?|chest|back|shoulders?|core|biceps?|triceps?|thigh|upper body|lower body|full body)\b.*\bwork-?outs?|7 ?min(ute)?|\bseven\b|daily work-?outs?|work-?outs? for (women|men|kids|seniors|beginners|girls|boys|teens)|(women|men|female|male|girls?|ladies|lady|woman|man)'?s? (work-?out|fitness|gym)|fitness for (women|men)|female fitness|height increase|grow taller|\blazy\b|bed work-?out|chair work-?out|quick work-?out|\bhiit\b|cardio|aerobic|dumbbell|resistance band|flat stomach|\bslim|toned?\b|bikini|summer body|fit at home|senior|over (40|50|60)|walking work-?out|indoor walk|muscle booster|madmuscles|betterme|\bjust ?fit|fitcoach|easy work-?out|simple work-?out|beginner work-?out|stay fit|get fit|keep fit|fit in \d+|shape up|body shape|hourglass|waist|\blean\b|ripped in|sculpt)")
N_AI = R(r"(\bai\b|a\.i\.|\bgpt\b|artificial intelligence|generator|\bsmart ?(coach|trainer|workout|gym|fitness)|adaptive|algorithm|\bbot\b|virtual (coach|trainer)|digital (coach|trainer)|\bauto ?(progress|regulat))")
N_TRACKER = R(r"(tracker|\btrack\b|tracking|\blog\b|\blogs\b|logger|logging|log ?book|journal|diary|\bnotes?\b|notebook|\brecord|\bstats\b|progress(ion)?\b|\bpr\b|\bprs\b|\bspreadsheet|trainingstagebuch|tagebuch)")
N_PLANNER = R(r"(planner|\bplans?\b|routine|program|builder|creator|maker|schedule|split\b|trainingsplan)")
N_OTHERFIT = [
    ("running", R(r"(\brun\b|running|runner|\b5k\b|\b10k\b|marathon|\bjog|couch to|c25k|\bpace\b|strava|runkeeper|runna|mapmyrun|nike run|adidas running|treadmill run|trail|ultra\b|sprint|track & field|parkrun)")),
    ("cycling", R(r"(cycling|cyclist|\bbike\b|biking|\bride\b|rides\b|spin(ning)? class|mtb\b|komoot|velo)")),
    ("walking_steps", R(r"(\bwalk|step ?counter|step ?tracker|\bsteps?\b|pedometer|\bhik(e|ing)|alltrails|stepsapp|sweatcoin|weward|stride|10,?000|10k steps|rucking|\bruck\b|nordic walking|schritt)")),
    ("yoga_pilates_mobility", R(r"(\byoga|pilates|\bbarre\b|stretch|mobility|flexib|\bsplits\b|tai ?chi|qi ?gong|somatic|lagree|gyrotonic|foam roll|myofascial|prehab|movement prep|dehn)")),
    ("dance_combat_sport", R(r"(danc|zumba|\bswim|climb|boulder|\bbox(ing|er)?\b|kickbox|\bmma\b|karate|jiu|bjj\b|muay|taekwondo|martial|\bfight|golf|tennis|padel|pickleball|soccer|football|basketball|baseball|volleyball|hockey|\bski|surf|skate|\brow(ing|er)?\b|jump rope|skipping|rope skipping|triathl|trampoline|hula|pole (dance|fitness)|aerial|ballet|gymnast|parkour|cheer|wrestl|judo|fencing|archery|cricket|rugby|lacrosse|softball|badminton|squash|equestrian|rodeo|motocross|esport)")),
    ("activity_general", R(r"(activity tracker|fitness tracker|health tracker|move\b|active\b|health & fitness|wellness|wellbeing|well-being|healthy|health coach|longevity|weight ?& ?fitness)")),
]

# ---------------------------------------------------------- description rules
def _count(patterns, text):
    return sum(1 for p in patterns if p in text)


D_LOG = ["log your workout", "log workouts", "log your sets", "log sets", "log each set", "log every set", "log your lifts",
         "track your workouts", "track workouts", "track your lifts", "track sets", "track your sets", "track every set", "track every rep",
         "workout log", "workout tracker", "gym log", "gym tracker", "lifting log", "training log", "workout journal", "workout diary",
         "sets and reps", "sets, reps", "reps and weight", "weight and reps", "sets & reps", "reps & weight",
         "personal record", "personal best", " prs", "1rm", "one rep max", "one-rep max", "rest timer", "superset", "drop set", "warm-up set", "warm up set",
         "workout history", "exercise history", "progressive overload", "training volume", "total volume", "plate calculator",
         "custom routine", "create your own routine", "create routines", "create your own workout", "custom workouts", "custom exercises",
         "workout templates", "templates", "progress charts", "progress graphs", "charts and graphs", "body measurements",
         "export your data", "csv", "apple health", "no subscription", "no ads", "previous workout", "last workout", "notes for each"]
D_AI = ["ai-powered", "ai powered", "powered by ai", "artificial intelligence", "ai coach", "ai trainer", "ai personal trainer",
        "ai fitness", "ai workout", "ai-generated", "ai generated", "ai-driven", "ai driven", "machine learning", "algorithm",
        "adaptive", "adapts to", "adapt to your", "automatically adjust", "auto-adjust", "generates", "generate a workout", "generate workouts",
        "generated for you", "workout generator", "smart workout", "learns from", "learns your", "recovery status", "muscle recovery",
        "chatgpt", "gpt", "builds your workout", "builds a workout", "creates a personalized", "personalized workout plan",
        "tailored to your", "dynamic workout", "recommendation engine", "recommends the", "smart recommendations", "auto-progression", "autoregulat"]
D_PROG = ["programs designed by", "designed by", "expert trainers", "world-class trainers", "certified personal trainer", "certified trainers",
          "our coaches", "our trainers", "top coaches", "on-demand", "on demand", "video workouts", "video classes", "workout videos",
          "follow-along", "follow along", "new workouts every", "new workouts weekly", "new classes", "challenges", "training programs",
          "workout programs", "training plans", "meal plans", "recipes", "community", "1-on-1", "1:1", "one-on-one", "your coach",
          "message your coach", "personal coach", "real coach", "human coach", "exclusive content", "subscription", "join the team",
          "train with me", "my workouts", "my programs", "my training", "founder", "as seen on", "instagram", "youtube", "influencer",
          "athlete", "transformation", "weeks program", "week program", "-week", "program library", "proven programs"]
D_CLUB = ["book classes", "book a class", "book your class", "class booking", "class schedule", "class timetable", "timetable", "check in", "check-in",
          "digital key", "membership card", "member card", "barcode", "qr code", "manage your membership", "your membership", "membership",
          "club news", "club locations", "find a club", "find a gym", "opening hours", "guest pass", "refer a friend", "our gym", "our club",
          "our studio", "our facilities", "your club", "your gym", "members", "locations", "front desk", "door access", "24/7 access",
          "book a session", "book sessions", "bookings", "reservations", "reserve", "waitlist", "upcoming classes", "purchase passes", "class packs",
          "pay your bill", "billing", "freeze your", "upgrade your membership", "club hours", "amenities", "tanning", "childcare", "kids club"]
D_COACHCLIENT = ["your coach", "your trainer", "your personal trainer", "provided by your", "assigned by your", "invite", "invitation", "clients",
                 "client", "coaching business", "white label", "white-label", "for personal trainers", "for fitness professionals", "for coaches",
                 "grow your business", "manage your clients", "your athletes", "deliver workouts", "deliver programs", "check-ins", "habit coaching"]
D_DEVICE = ["bluetooth", "pair your", "pair with", "sync with your", "syncs with your", "smart scale", "smartwatch", "smart watch", "smart band",
            "smart ring", "wearable", "connect your bike", "connect your treadmill", "connected fitness", "compatible devices", "compatible with our",
            "our equipment", "our treadmill", "our bike", "our rower", "firmware", "watch faces", "dial", "notifications on your", "call reminder",
            "sedentary reminder", "requires the", "hardware", "sensor", "heart rate strap", "chest strap", "body composition analyzer", "ring"]
D_HOME = ["no equipment", "at home", "home workout", "lose weight", "weight loss", "burn fat", "belly fat", "30 day", "30-day", "28 day", "28-day",
          "abs", "six pack", "7 minute", "7-minute", "beginner friendly", "bodyweight", "anytime, anywhere", "anywhere, anytime", "just a few minutes",
          "minutes a day", "fat burning", "lose belly", "slim", "tone", "sweat"]
D_NUTR = ["calorie", "calories", "macros", "macronutrient", "diet", "fasting", "meal", "food diary", "food log", "barcode scanner", "nutrition",
          "recipes", "protein", "carbs", "keto", "weight loss", "bmi", "water intake", "grocery"]
D_WORKOUT = ["workout", "workouts", "exercise", "exercises", "gym", "training", "strength", "muscle", "lifting", "reps", "sets", "fitness",
             "cardio", "hiit", "bodybuilding", "trainer", "coach"]
D_STRENGTH = ["gym", "barbell", "dumbbell", "lifting", "weightlifting", "weight training", "strength training", "bodybuilding", "hypertrophy",
              "squat", "bench press", "deadlift", "muscle", "powerlifting", "reps", "sets", "resistance training", "weights"]

# High-volume publishers of generic home / weight-loss / 30-day workout apps.
# Their gym variants are classified massmarket_home_workout as the brief asks.
# (Matched case-insensitively against developer and seller names.)
MASSMARKET_PUBLISHERS = R(r"(leap (health|fitness)|abishkking|fast builder|welltech|betterme|amazing apps|simple design|\bvgfit\b|fitness22|nexoft|\bluni\b|7m\b|olson applications|daily workout apps|takalogy|dmytro (shvaher|dolotov)|mobway|verv\b|perigee|sworkit|nexercise|workout apps|fitify|appyfurious|gismart|asana rebel|zing coach|enerjoy|lumowell|ego360|vigour|impala studios|bending spoons|easybrain|appsflow|wellnesstech|fittech|jakub (wolak)?|axiom mobile|at team llc|zipoapps|ohealth apps|app diggity|app factory|muslim zabirov|vera molofeeva|alexander senin|javid multani|andor mate|anna basalyga|zoltan ferke|beesoft|organicapps|passion4profession|nlabsoft|mosaic s\.r\.l|outside television)")


def load_overrides():
    ov = {}
    if os.path.exists(OVERRIDES_CSV):
        with open(OVERRIDES_CSV, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                if row.get("app_id"):
                    ov[int(row["app_id"])] = row
    return ov


def classify(app, overrides=None):
    """app: dict(app_id, name, developer, seller, description, primary_genre).
    Returns dict(category, segment, subsegment, rule)."""
    overrides = overrides or {}
    aid = app.get("app_id")
    if aid in overrides:
        o = overrides[aid]
        seg = o.get("segment", "").strip()
        if seg in SEGMENTS:
            return {"category": seg, "segment": seg, "subsegment": o.get("subsegment", "").strip(), "rule": "manual_override"}
        return {"category": seg or "non_fitness", "segment": "", "subsegment": o.get("subsegment", "").strip(), "rule": "manual_override"}

    name = (app.get("name") or "")
    n = name.lower()
    dev = ((app.get("developer") or "") + " | " + (app.get("seller") or "")).lower()
    d = (app.get("description") or "").lower()
    genre = app.get("primary_genre") or ""
    is_hf = genre in ("Health & Fitness", "Gesundheit und Fitness")
    is_sport = genre in ("Sports", "Sport")
    has_workout_name = bool(WORKOUT_WORDS.search(n))

    def out(seg, sub="", rule=""):
        if seg in SEGMENTS:
            return {"category": seg, "segment": seg, "subsegment": sub, "rule": rule}
        return {"category": seg, "segment": "", "subsegment": sub, "rule": rule}

    if genre in ("Games", "Spiele"):
        return out("non_fitness", "game", "genre_games")

    c_log, c_ai, c_prog = _count(D_LOG, d), _count(D_AI, d), _count(D_PROG, d)
    c_club, c_cc, c_dev = _count(D_CLUB, d), _count(D_COACHCLIENT, d), _count(D_DEVICE, d)
    c_home, c_nutr, c_wo, c_str = _count(D_HOME, d), _count(D_NUTR, d), _count(D_WORKOUT, d), _count(D_STRENGTH, d)
    mass_pub = bool(MASSMARKET_PUBLISHERS.search(dev))

    # ---- 2. name rules ----------------------------------------------------
    if N_INSURER.search(n) or N_INSURER.search(dev):
        return out("health_medical", "insurer_telehealth", "name_insurer")
    if N_GYM_CHAIN.search(n) and not N_TRACKER.search(n):
        if c_club >= 1 or not d:
            return out("gym_chain_member", "", "name_chain")
    if N_B2B.search(n) or N_B2B.search(dev):
        return out("coaching_platform_b2b", "", "name_b2b")
    if N_WEARABLE.search(n):
        return out("wearable_platform_equipment", "", "name_wearable")
    if N_MEDICAL.search(n) and not has_workout_name:
        return out("health_medical", "", "name_medical")
    if N_WOMENS.search(n) and not has_workout_name:
        return out("womens_health", "", "name_womens")
    if N_NUTRITION.search(n) and not re.search(r"work-?out|gym|exercise|lifting|training", n):
        return out("nutrition_adjacent", "", "name_nutrition")
    for sub, rxp in N_NICHE:
        if rxp.search(n):
            if sub in ("timer", "calculator", "rep_counter") and not (is_hf or is_sport or has_workout_name or c_wo >= 3):
                continue  # generic timers / calculators outside fitness
            if sub == "calculator" and N_NUTRITION.search(n):
                continue
            return out("niche_discipline", sub, "name_niche")
    if N_MIND.search(n) and not has_workout_name:
        return out("mind_sleep_habit", "", "name_mind")
    for sub, rxp in N_OTHERFIT[:5]:
        if rxp.search(n) and not re.search(r"gym|lift|strength|bodybuild|muscle|dumbbell|barbell", n):
            # activity named in the title and no gym vocabulary -> other fitness
            if sub == "yoga_pilates_mobility" or not re.search(r"work-?out", n) or sub in ("running", "cycling", "walking_steps"):
                return out("other_fitness", sub, "name_otherfit")
    if mass_pub and (has_workout_name or is_hf) and (c_wo >= 2 or has_workout_name):
        return out("massmarket_home_workout", "publisher", "publisher_massmarket")
    if N_MASS.search(n) and (has_workout_name or is_hf):
        if N_AI.search(n) and not re.search(r"home|lose weight|weight ?loss|belly|abs\b|days?\b", n):
            return out("ai_planner", "", "name_ai")
        return out("massmarket_home_workout", "", "name_massmarket")
    if N_AI.search(n) and (has_workout_name or (is_hf and c_wo >= 3)):
        return out("ai_planner", "", "name_ai")
    if N_TRACKER.search(n) and (has_workout_name or (is_hf and c_str >= 3)):
        return out("strength_tracker", "", "name_tracker")
    if N_PLANNER.search(n) and (has_workout_name or (is_hf and c_wo >= 3)):
        if c_ai >= 3 and c_ai > c_log:
            return out("ai_planner", "", "name_planner_desc_ai")
        if c_log >= 4 and c_log >= c_prog:
            return out("strength_tracker", "planner", "name_planner_desc_log")
        return out("programs_coaching", "", "name_planner")

    # ---- 3. description rules --------------------------------------------
    fitnessy = is_hf or is_sport or has_workout_name
    if not fitnessy and c_wo < 4:
        return out("non_fitness", "", "no_fitness_signal")
    if c_club >= 4 and c_club > c_log and c_club >= c_prog:
        return out("gym_chain_member", "", "desc_club")
    if c_cc >= 3 and c_log < 4 and re.search(r"(your (coach|trainer)|personal trainer)", d[:600]):
        return out("programs_coaching", "coach_client_app", "desc_coach_client")
    if c_dev >= 3 and c_dev > c_log:
        return out("wearable_platform_equipment", "", "desc_device")
    if c_nutr >= 5 and c_nutr > c_wo:
        return out("nutrition_adjacent", "", "desc_nutrition")
    if c_wo >= 2 or has_workout_name:
        if c_ai >= 3 and c_ai >= c_log:
            return out("ai_planner", "", "desc_ai")
        if c_log >= 5 and c_log > c_prog:
            return out("strength_tracker", "", "desc_log")
        if c_home >= 4 and c_home > c_log and c_str < 4:
            return out("massmarket_home_workout", "", "desc_home")
        if c_club >= 3 and c_club > c_log:
            return out("gym_chain_member", "", "desc_club2")
        for sub, rxp in N_OTHERFIT:
            if rxp.search(n):
                return out("other_fitness", sub, "name_otherfit2")
        return out("programs_coaching", "", "fallback_workout")
    for sub, rxp in N_OTHERFIT:
        if rxp.search(n):
            return out("other_fitness", sub, "name_otherfit3")
    if N_MIND.search(n):
        return out("mind_sleep_habit", "", "name_mind2")
    if is_hf or is_sport:
        return out("health_other", "", "hf_no_workout_signal")
    return out("non_fitness", "", "fallback_none")
