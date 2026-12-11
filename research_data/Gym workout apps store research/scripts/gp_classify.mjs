// gp_classify.mjs — rule-based segmentation of Google Play apps for the gym / strength workout research.
//
// classifyApp(app, overrides) -> { segment, subsegment, basis, in_universe }
//   segment      one of UNIVERSE_SEGMENTS, or 'out_of_scope' (not a training / fitness app)
//   subsegment   finer analyst label
//   basis        which rule decided (level:rule) or 'manual_override'
//   in_universe  true when the app belongs in gp_universe.csv
//
// The classification reads title, summary and description (English listing text where the store has it) and
// applies the SAME ordered rules to every app; documented manual overrides (gp_classification_overrides.csv)
// correct the cases where listing text is ambiguous. Everything here is the analyst's inference, not store data.
//
// Segment definitions (from the research brief):
//   strength_tracker            logging-first lifting trackers
//   ai_planner                  algorithmic or AI workout generators and adaptive plans
//   programs_coaching           program libraries, human coaching, influencer or brand training apps
//   massmarket_home_workout     generic home / weight-loss / 30-day apps, incl. gym variants from high-volume publishers
//   gym_chain_member            gym chain / club member apps (check-in, class booking, passes)
//   wearable_platform_equipment wearable companions, OS health platforms, connected equipment
//   coaching_platform_b2b       software for trainers / coaches and their clients
//   nutrition_adjacent          calorie / macro / diet / fasting / hydration apps
//   niche_discipline            powerlifting, CrossFit, calisthenics, kettlebell, timers, calculators, rep counters
//   other_fitness               other exercise apps (running, walking, yoga, pilates, cycling, dance, sports ...)
//
// Universe rule: the seven gym-specific segments are always in the universe. Apps in wearable_platform_equipment,
// nutrition_adjacent and other_fitness are in the universe only when the store itself returned them for at least
// one of the 59 generic (non-brand) gym / workout keywords in any storefront searched; otherwise they stay in the
// master file with their segment but are not treated as "relevant to gym / strength / workout training".

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv } from './gp_common.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

export const UNIVERSE_SEGMENTS = ['strength_tracker', 'ai_planner', 'programs_coaching', 'massmarket_home_workout', 'gym_chain_member', 'wearable_platform_equipment', 'coaching_platform_b2b', 'nutrition_adjacent', 'niche_discipline', 'other_fitness'];
// Consumer training apps a new gym workout app competes with directly.
export const CORE_SEGMENTS = ['strength_tracker', 'ai_planner', 'programs_coaching', 'massmarket_home_workout', 'niche_discipline'];
const ALWAYS_IN_UNIVERSE = new Set(['strength_tracker', 'ai_planner', 'programs_coaching', 'massmarket_home_workout', 'niche_discipline', 'coaching_platform_b2b', 'gym_chain_member']);

// High-volume publishers of templated home / weight-loss / 30-day workout apps. Two sources:
//   (a) this curated pattern (matched on the developer name), and
//   (b) data-driven: every developer with >= 3 apps classified massmarket_home_workout in this dataset
//       (computed by gp_04_build_datasets.mjs in a first pass and passed in as `hvp`).
// Their gym / planner / tracker variants are filed under massmarket_home_workout:gym_variant, as the brief
// specifies ("including gym variants from high-volume publishers").
export const CURATED_MASSMARKET_PUBLISHERS = /(leap (health|fitness)|abishkking|fast builder|welltech|betterme|amazing apps|simple design|\bvgfit\b|nexoft|\bluni\b|daily workout apps|takalogy|\bverv\b|perigee|nexercise|fitify|appyfurious|gismart|enerjoy|ego360|loyal health|shred apps|fitric|mobway|axiom ?(mobile|run)|at team llc|ohealth ?apps|ez health|bluebase|sugar apple|7m limited|hazard studio|bestronger|amo apps|amomedia|steveloper|hiit workout soft)/i;

export function loadOverrides(file = path.join(here, 'gp_classification_overrides.csv')) {
  const map = new Map();
  if (!fs.existsSync(file)) return map;
  for (const r of parseCsv(fs.readFileSync(file, 'utf8'))) {
    if (!r.app_id || r.app_id.startsWith('#')) continue;
    map.set(r.app_id.trim(), { segment: r.segment.trim(), subsegment: (r.subsegment || '').trim(), note: r.note || '' });
  }
  return map;
}

// ---------------------------------------------------------------------------------------------------------
// Vocabulary (applied to lower-cased text)
// ---------------------------------------------------------------------------------------------------------
const RX = {
  // --- not training apps
  medical: /(blood ?pressure|\bbp\b|blood ?sugar|glucose|diabet|heart ?rate (monitor|app|check)|heart ?beat|pulse (monitor|app|rate)|\becg\b|\bekg\b|oximeter|spo2|medication|\bpills?\b|pharmac|prescription|telehealth|telemedicine|doctor|patient|clinic|hospital|health ?care|insurance|benefits|medicare|medicaid|health plan|health record|lab results|symptom|chronic|therap(y|ist)|physio|physical therapy|rehab|home exercise program|hearing|\bcpap\b|apnea|dental|eye (test|exercise|care)|medical|first aid|vaccin|glp-?1|ozempic|semaglutide|hair loss|skin ?care|dermat|quit smoking|stop smoking|sobriet|\bsober\b|alcohol|addiction|kegel|pelvic floor|tinnitus|migraine|thermometer|body temperature|\bvape\b|testosterone|erectile|\bivf\b|caregiver|ambulance|health (tracker|monitor|analysis|information)|healow|mychart|looksmax|jawline|face (yoga|exercise|fitness)|mewing|body scan(ner)?|hair ?style|cosmetic|joint pain|back pain|pain relief|\btreat(s|ment)?\b|injur(y|ies)|musculoskeletal|toothbrush|oral care|body composition|blood test|biomarker|longevity|supplements?|suplementos|whey|vitamins?)/,
  womens: /(period (tracker|calendar|diary)|ovulation|menstrual|fertility|pregnan|baby (tracker|center|feeding)|breastfeed|contraction|menopause|cycle tracker)/,
  mental: /(meditat|mindful|sleep (sounds|tracker|cycle|recorder|monitor|music|aid)|sleep,|white noise|rain sounds|relax(ing)? (sounds|music|melodies)|\bcalm\b|anxiety|stress relief|breath(ing|work)|hypnosis|affirmation|mood (tracker|journal)|self[- ]care|self[- ]discovery|mental health|\badhd\b|habit tracker|brain (training|games?)|iq test|mind games|snor(e|ing)|lullab|\basmr\b|alarm clock|\bdreams?\b|manifest|horoscope|astrolog|bible|prayer|wisdom|mental (fitness|wellbeing|well-being|resilience)|emotional|habits?\b|reset your life)/,
  // --- other fitness
  running: /(\brun(ning|ner|ners|s)?\b|jog(ging)?|marathon|\b5k\b|\b10k\b|couch to 5k|c25k|gps (tracker|running|sports?))/,
  walking: /(step ?counter|pedometer|steps? (tracker|app|counter)|step tracker|walk(ing)? (tracker|app|workout|challenge|for weight)|walk(ing)? ?(&|and) ?earn|rewards? for steps|\bwalk\b.*(earn|reward|cash|paid)|(earn|paid|cash|reward).*\bwalk|sweatcoin|get paid to walk)/,
  cycling: /(cycling|\bbike\b|bicycle|\bmtb\b|bike computer|indoor cycling|spinning)/,
  outdoor: /(hik(e|ing)|\btrails?\b|ski(ing)?\b|snowboard|surf(ing)?\b|climb(ing)?\b|boulder|golf|swim(ming)?\b|rowing|paddle|kayak|sail(ing)?\b|fishing|hunting|equestrian|horse)/,
  yoga: /(yoga|pilates|stretch(ing|es)?\b|flexibility|mobility|\bsplits\b|posture|tai chi|qigong|\bbarre\b|somatic)/,
  dance: /(\bdanc(e|ing)\b|zumba|aerobics?)/,
  combat: /(boxing|kickbox|martial arts?|karate|taekwondo|jiu[- ]?jitsu|\bbjj\b|muay thai|\bmma\b|self[- ]defen[cs]e|wrestling|fencing|judo|kung fu)/,
  sports: /(football|soccer|basketball|tennis|padel|pickleball|volleyball|baseball|cricket|rugby|hockey|badminton|vertical jump|track (&|and) field|triathlon)/,
  // --- nutrition
  nutrition: /(calorie|\bkcal\b|\bmacros?\b|macronutrient|nutrition|\bdiet\b|dieting|meal (plan|planner|prep)|food (tracker|diary|scanner|log|journal|calorie)|fasting|\bketo\b|low[- ]carb|carb (manager|counter)|protein (tracker|intake|calculator|counter)|water (tracker|reminder|intake|drink)|drink water|hydration|\brecipes?\b|weight ?watchers|\bnoom\b|weight loss (tracker|diary|program|coach)|weight (tracker|diary|log)|\bbmi\b|food scanner|healthy eating|eating well|carnivore|vegan)/,
  nutritionStrong: /(calorie (counter|tracker)|macro (tracker|counter)|food (tracker|diary|scanner)|meal (planner|plans?)|\bdieta\b)/,
  // --- wearables / platforms / equipment
  wearable: /(smart ?watch|smart ?band|smart ?bracelet|smart ?ring|wearables?\b|fitness band|wristband|smart ?wear\b|smart scale|body (fat )?scale|bluetooth (scale|device)|treadmill|exercise bike|elliptical|rowing machine|walking pad|companion app|heart rate (strap|sensor|belt)|smart (home gym|dumbbell|jump rope)|connected (fitness|equipment))/,
  wearableBrand: /(fitbit|google fit\b|health connect|samsung health|garmin|polar (flow|beat)|suunto|\bcoros\b|\bzepp\b|amazfit|mi fitness|xiaomi wear|huawei health|\bwhoop\b|\boura\b|withings|wahoo|peloton|\btonal\b|\bjrny\b|bowflex|\bifit\b|nordictrack|echelon|hydrow|technogym|\begym\b|speediance|vitruvian|renpho|\beufy\b|kinomap|zwift|veryfit|gloryfit|fitcloud|\bda fit\b|\bfitpro\b|hryfine|wearfit|\bh band\b|noisefit|fire-?boltt|coospo|igpsport|magene|ultrahuman|\bfitdays\b|\bfeelfit\b|\bokok\b|myzone|\bboat\b|life fitness|moto health|\bqz fitness\b|matrix fitness|\bcoros\b)/,
  // --- gym chains / clubs / club software member apps
  gymChainBrand: /(planet fitness|la fitness|24 hour fitness|\b24go\b|anytime fitness|crunch (fitness|gym)|gold'?s gym|equinox|life ?time (digital|fitness|athletic)|ymca|orangetheory|\bf45\b|puregym|the gym group|fitness first|david lloyd|nuffield health|virgin active|snap fitness|jd gyms|everlast gyms|bannatyne|goodlife fitness|fit4less|world gym|\bjetts\b|genesis health clubs|chuze|eos fitness|\bvasa\b|blink fitness|retro fitness|youfit|esporta|ufc gym|\bsmart ?fit\b|bodytech|bluefit|selfit|bio ritmo|cult\.?fit|mcfit|\bfitx\b|clever ?fit|fitness park|basic[- ]fit|john reed|urban sports club|classpass|wellhub|gympass|totalpass|hussle|mindbody|club ?pilates|burn boot camp|soulcycle|\bcyclebar\b|pure barre|title boxing|9round|workout anytime|fitness 19|in-?shape|onelife fitness|\bxsport\b|city fitness|club lime|revo fitness|plus fitness|zap fitness|derrimut|fernwood|places leisure|everyone active|total fitness|village gym|third space|1rebel|gymbox|fitness time|kieser|fit star|easyfitness|fitinn|wellpass|hansefit|qualitrain|panobianco|eversports|crunch\b|\bblue ?fit\b|\bselfit\b|\bfitpass\b|academia gavi|pure ?gym|\baf app\b)/,
  // --- B2B coaching platforms
  b2b: /(for (personal |fitness |online )?trainers\b|for (fitness |online |personal )?coaches\b|for pts?\b|pt (&|and) coach|trainers? (&|and) coaches|your clients|clients? (management|app|portal)|manage (your )?clients|coaching (business|platform|software)|personal training (software|business)|gym management|studio management|member management|white[- ]label)/,
  b2bClient: /(invited? (by|from) your (coach|trainer)|your (coach|trainer|pt) (sends?|assigns?|assigned)|(provided|assigned|created|shared) by your (coach|trainer)|(programs?|workouts?|plans?) from your (coach|trainer)|need(s)? (an )?(invitation|invite|account).{0,40}(coach|trainer)|connect(s)? (you )?(with|to) your (own )?(coach|trainer))/,
  b2bBrand: /(trainerize|truecoach|everfit|hevy coach|my pt hub|pt distinction|trainheroic|coachrx|kahunas|\bfitsw\b|trainerfu|fitbudd|\bsuperset\b|coach catalyst|nudge coach|pt minder|wodify|pushpress|zen planner|teambuildr|bridgeathletic|volt athletics|\bcoachnow\b|\bmevolife\b|trainero|\bpt hub\b|gymmaster|perfect gym|fitogram|magicline|resamania|deciplus|\bbsport\b|momoyoga|mariana tek|daxko|netpulse|myiclub|clubwise|ezfacility|gymdesk|\bglofox\b|virtuagym|\bpacto\b|w12 evo|tecnofit|\bmfit\b|prosistemas|next ?fit|\bevo\b|abc (fitness|ignite)|club ?ready|\bxplor\b|sportalliance|\bmembr\b|exercise\.com|\bfitr\b|\bpt ?minder\b|coach ?rx|trainwell)/,
  // --- niche disciplines and tools
  powerlifting: /(powerlift|power lifting|\b1 ?rm\b|one[- ]rep[- ]max|rep max|plate (calculator|math|loader|loading)|barbell (calculator|plates?|loader|loading)|\bwilks\b|\b5\/3\/1\b|\b531\b|wendler|olympic (weight)?lifting|weightlifting (coach|technique)|strongman|bench press calculator|bar ?path|velocity based|(barbell|bar) (speed|velocity)|rep velocity|gym calculator|plates? (and|&) weight)/,
  crossfit: /(crossfit|cross[- ]fit|\bwods?\b|\bamrap\b|\bemom\b|functional fitness|hyrox|sugarwod|btwb)/,
  calisthenics: /(calisthenic|calistenia|street workout|muscle[- ]up|handstand|front lever|planche|bar brothers|thenx)/,
  kettlebell: /(kettlebell|kettle bell)/,
  timer: /(interval timer|tabata|hiit timer|workout timer|gym timer|rest timer|round timer|boxing timer|exercise timer|training timer|fitness timer|sports? (timer|stopwatch)|\btimer\b.{0,40}(workout|hiit|interval|gym|exercise|training|fitness|rounds)|(workout|hiit|interval|gym|exercise|training|fitness).{0,40}\btimer\b)/,
  counter: /(reps? counter|repetition counter|push[- ]?ups? (counter|trainer|workout|challenge|pro)|pull[- ]?ups? (counter|trainer|workout|challenge|pro)|sit[- ]?ups? (counter|trainer|workout|pro)|squats? (counter|trainer|workout|challenge|pro)|plank (timer|challenge|workout)|\b100 push ?ups|\b200 sit ?ups|\b50 pull ?ups|jump rope|rope skipping|burpees?|dips? (trainer|workout))/,
  // --- strength tracker
  tracker: /(gym ?(log|tracker|diary|journal|notes|book|logger)|workout ?(log|tracker|diary|journal|notes|logger|record)|lift(ing)? ?(log|tracker|journal)|weight ?lifting (log|tracker|journal)|strength ?(log|tracker)|training (log|tracker|diary|journal|notebook)|exercise (log|tracker|journal)|fitness (log|journal|diary|notebook)|(planner|workout|gym|plan|routine) (&|and|\+) (gym )?(log|tracker)|log (your |all your )?(workouts?|lifts?|sets|exercises|training)|track (your |all your )?(workouts?|lifts?|sets|gym|strength|training)|sets? (&|and) reps? tracker|workout notebook|progressive overload)/,
  // --- AI
  ai: /(\bai\b|a\.i\.|artificial intelligence|algorithm|\bgpt\b|machine learning|smart (workout|trainer|coach|gym)|adaptive (workout|training|plan)|workout generator|routine generator|generat(e|es|ed|or) (your |a |personali[sz]ed |custom )?(workouts?|routines?|plans?))/,
  planWord: /(planner|\bplans?\b|routines?|programs?|generator|personal trainer|trainer|coach|workouts?)/,
  // --- gym / strength vocabulary
  gym: /(\bgym\b|weight ?lift|weight training|strength|bodybuild|muscle|barbell|dumbbell|hypertrophy|resistance training|\blift(s|ing)?\b|bench press|deadlift|musculaç|\bacademia\b|\btreinos?\b|krafttraining|muskel|fitnessstudio|gimnasio|musculation|\bhipertrofia\b|\bgains\b)/,
  gymStrict: /(\bgym\b|bodybuild|weight ?lift|\b(power)?lifting\b|\blifts\b|\blifters?\b|weight training|barbell|dumbbell|strength training|hypertrophy|muscle (building|gain|growth|mass)|build muscle|musculaç|\bacademia\b|krafttraining|muskelaufbau|gimnasio|musculation|\bhipertrofia\b)/,
  home: /(home workout|workouts? at home|exercises? at home|fitness at home|training at home|no equipment|without equipment|lose (weight|belly|fat)|weight loss|fat burn|burn(ing)? fat|belly fat|\b(7|14|21|28|30|60|90)[- ]days?\b|\b7[- ]minute|\babs\b|six[- ]?pack|\bbutt\b|booty|glutes?|legs? workout|arms? workout|chest workout|shoulder workout|back workout|height increase|grow taller|workouts? for (women|men|seniors|kids|beginners|girls)|female fitness|women'?s? (workout|fitness)|men'?s? (workout|fitness)|chair (workout|exercise)|\bhiit\b|daily workout|fitness challenge|workout challenge|lazy workout|bed workout|wall workout|flat (stomach|belly)|fit at home|emagrecer|em casa|perder peso|abnehmen|zuhause)/,
  homeWeak: /(for (women|men|seniors|kids)\b|seniors?|cardio|full body|\bslim\b|toned|get fit|bodyweight|at[- ]home)/,
  workout: /(workouts?|exercises?|fitness|training|trainer|coach|treinos?|exerc[ií]cios?|entrenamiento|übungen|ejercicios?|\bfit\b)/,
  humanCoach: /(real (coach|trainer|personal trainer)|human coach|certified (personal )?(trainer|coach)s?|1[- ]on[- ]1|one[- ]on[- ]one|your (own |dedicated )?(personal )?(coach|trainer)|expert coach(es|ing)|online coaching|coaching app|personal training app)/,
  library: /(anatomy|exercise (library|dictionary|guide|encyclopedia|database)|exercises? (&|and) workouts|muscle (&|and) motion)/
};

// Club-app signals: an app is filed as a member app only when several different signals are present.
const CLUB_SIGNALS = [
  /\bmember(s|ship)?\b|\baluno(s)?\b|mitglied|\bsocios?\b/, /check[- ]?in|catraca|turnstile/,
  /(club|gym|studio) (locations?|finder)|find (a|your) (gym|club|studio)|nearest (gym|club)|unidades?\b|our (clubs|gyms|locations)/,
  /book (a |your )?(class|session|spot)|class (booking|schedule|reservations?|timetable)|reserve (a |your )?(class|spot)|group (fitness )?classes|agend(ar|amento)|aulas coletivas|kursplan|reservas?\b/,
  /guest pass|digital (key|pass|membership|card)|qr code|barcode|door access|access (the|your) (gym|club)|carteirinha/,
  /your (club|gym|studio|home club)\b|sua academia|da academia|deinem studio|tu gimnasio|official app (of|for)|app oficial/,
  /personal training (sessions?|packages?)|opening hours|club news|refer a friend|perks|mensalidade|pagamentos?|billing|invoices?/
];
const clubSignals = (text) => CLUB_SIGNALS.filter((re) => re.test(text)).length;

const hasAI = (title) => /(^|[^A-Za-z])A\.?I\.?([^A-Za-z]|$)|[a-z]AI\b/.test(title);
const WORKOUT_WORD = /(workout|exercise|gym|training|trainer|fitness|treino|exerc[ií]cio|entrenamiento|übung)/;

function subNutrition(t) {
  if (/fasting/.test(t)) return 'fasting';
  if (/(water|hydration)/.test(t)) return 'hydration';
  if (/(weight (tracker|diary|log)|\bbmi\b)/.test(t) && !/(calorie|macro|food)/.test(t)) return 'weight_tracking';
  if (/(calorie|macro|food|nutrition|protein|carb)/.test(t)) return 'calorie_macro';
  return 'diet_program';
}

// One pass of the ordered rules over a text field: title, then summary, then the opening of the description.
// Looser vocabulary ("muscle", "strength", "for women") only counts next to a workout word, and the description
// level uses the strict gym vocabulary only.
function rulesOn(text, rawTitle, level) {
  const t = text;
  const is = (k) => RX[k].test(t);
  const out = (segment, subsegment, rule) => ({ segment, subsegment, basis: `${level}:${rule}` });
  const workoutWord = WORKOUT_WORD.test(t);
  const gym = level === 'description' ? is('gymStrict') && workoutWord : is('gymStrict') || (is('gym') && workoutWord);
  const home = is('home') || (level !== 'description' && is('homeWeak') && /(workout|exercise|fitness|training)/.test(t));
  const niche = is('powerlifting') || is('crossfit') || is('calisthenics') || is('kettlebell') || is('counter');
  const training = is('tracker') || gym || home || niche;

  if (is('b2b')) return out('coaching_platform_b2b', 'coach_client_platform', 'b2b');

  // Non-training categories decide when the text carries no training vocabulary at all.
  if (!training) {
    if (is('womens')) return out('out_of_scope', 'womens_health', 'womens');
    if (is('medical')) return out('out_of_scope', 'health_medical', 'medical');
    if (is('nutrition')) return out('nutrition_adjacent', subNutrition(t), 'nutrition');
    if (is('mental')) return out('out_of_scope', 'meditation_sleep_mental', 'mental');
    if (is('wearable')) return out('wearable_platform_equipment', 'device_companion', 'wearable');
    if (is('walking')) return out('other_fitness', 'walking_steps', 'walking');
    if (is('running')) return out('other_fitness', 'running', 'running');
    if (is('yoga')) return out('other_fitness', 'yoga_pilates_stretch', 'yoga');
    if (is('cycling')) return out('other_fitness', 'cycling', 'cycling');
    if (is('dance')) return out('other_fitness', 'dance', 'dance');
    if (is('timer')) return out('niche_discipline', 'timer', 'timer');
    if (is('combat')) return out('other_fitness', 'combat_sports', 'combat');
    if (is('outdoor')) return out('other_fitness', 'outdoor_sports', 'outdoor');
    if (is('sports')) return out('other_fitness', 'sports', 'sports');
    if (is('library') && workoutWord) return out('programs_coaching', 'exercise_library', 'library');
    if (level !== 'description' && is('humanCoach') && workoutWord) return out('programs_coaching', 'human_coaching', 'human_coach');
    const aiHere = (level === 'title' ? hasAI(rawTitle) : false) || is('ai');
    if (aiHere && /(workout|fitness|trainer|training|exercise)/.test(t)) return out('ai_planner', 'ai_planner', 'ai_fitness');
    return null;
  }

  // health / nutrition products that mention weight loss or muscles but no workout vocabulary
  if (is('nutrition') && !is('tracker') && !/(workout|exercise|gym|training|trainer|fitness (app|coach|challenge))/.test(t)) return out('nutrition_adjacent', subNutrition(t), 'nutrition_first');
  if (is('womens') && !/(workout|exercise|gym|training)/.test(t)) return out('out_of_scope', 'womens_health', 'womens');
  if (is('medical') && !/(workout|gym|training|fitness)/.test(t) && !niche && !is('gymStrict') && !is('tracker')) return out('out_of_scope', 'health_medical', 'medical');

  // niche disciplines and tools
  if (is('powerlifting')) return out('niche_discipline', 'powerlifting_calculators', 'powerlifting');
  if (is('crossfit')) return out('niche_discipline', 'crossfit_wod', 'crossfit');
  if (is('calisthenics')) return out('niche_discipline', 'calisthenics', 'calisthenics');
  if (is('kettlebell')) return out('niche_discipline', 'kettlebell', 'kettlebell');
  if (is('timer') && !is('tracker')) return out('niche_discipline', 'timer', 'timer');
  if (is('counter') && !is('tracker')) return out('niche_discipline', 'rep_counter_single_exercise', 'counter');

  // logging-first products, then AI / algorithmic planners
  const ai = (level === 'title' ? hasAI(rawTitle) : false) || is('ai');
  if (ai && is('tracker') && /(planner|personal trainer|\bcoach\b|generator)/.test(t)) return out('ai_planner', 'ai_planner', 'ai_planner_with_log');
  if (is('nutritionStrong') && !is('tracker')) return out('nutrition_adjacent', subNutrition(t), 'nutrition_strong');
  if (is('tracker')) {
    // GPS / multi-sport "workout trackers" are not lifting logs
    if ((is('running') || is('walking') || is('cycling')) && !is('gymStrict')) return out('other_fitness', 'running', 'gps_tracker');
    return out('strength_tracker', ai ? 'tracker_with_ai' : 'tracker', 'tracker');
  }
  if (ai && (is('planWord') || gym)) return out('ai_planner', 'ai_planner', 'ai');

  // yoga / pilates / running positioning beats generic home-workout vocabulary
  if (is('yoga') && !is('gymStrict')) return out('other_fitness', 'yoga_pilates_stretch', 'yoga');
  if (is('walking') && !is('gymStrict')) return out('other_fitness', 'walking_steps', 'walking');
  if (is('running') && !is('gymStrict') && !/(home workout|no equipment)/.test(t)) return out('other_fitness', 'running', 'running');
  if (is('dance') && !is('gymStrict')) return out('other_fitness', 'dance', 'dance');
  if (is('combat') && !is('gymStrict')) return out('other_fitness', 'combat_sports', 'combat');

  if (is('library')) return out('programs_coaching', 'exercise_library', 'library');
  if (level !== 'description' && is('humanCoach')) return out('programs_coaching', 'human_coaching', 'human_coach');
  if (home && !is('gymStrict')) return out('massmarket_home_workout', 'home_generic', 'home');
  if (is('home') && gym) return out('massmarket_home_workout', 'home_gym_generic', 'gym_home');
  if (gym) return out('programs_coaching', 'plans_programs', 'gym');
  return null;
}

function ruleClassify(app, hvp) {
  const title = (app.title || '').replace(/[’‘]/g, "'");
  const t = title.toLowerCase();
  const s = (app.summary || '').replace(/[’‘]/g, "'").toLowerCase();
  const d = (app.description || '').replace(/[’‘]/g, "'").toLowerCase();
  const dev = (app.developer || '').toLowerCase();
  const genre = app.genre_id || '';
  const brandText = `${t} | ${dev}`;
  const fitnessGenre = genre === 'HEALTH_AND_FITNESS' || genre === 'SPORTS' || genre === '';

  if (genre.startsWith('GAME')) return { segment: 'out_of_scope', subsegment: 'non_fitness', basis: 'genre:game' };

  let r = null;
  // 1. brand identity. Titles are matched for all brand lists; the developer name only for device brands and
  //    for club / coach software vendors (their white-label apps carry the gym's own name in the title).
  if (RX.b2bBrand.test(t)) r = { segment: 'coaching_platform_b2b', subsegment: 'coach_or_gym_software', basis: 'brand:b2b' };
  else if (RX.b2bBrand.test(dev)) r = { segment: 'gym_chain_member', subsegment: 'white_label_club_app', basis: 'brand:club_software_vendor' };
  else if (RX.wearableBrand.test(brandText)) r = { segment: 'wearable_platform_equipment', subsegment: 'brand_platform', basis: 'brand:wearable' };
  else if (RX.gymChainBrand.test(t)) r = { segment: 'gym_chain_member', subsegment: 'chain_or_club', basis: 'brand:gym_chain' };

  // 2. ordered text rules: title, then summary
  if (!r) r = rulesOn(`${t} `, title, 'title');
  const SPECIFIC = new Set(['strength_tracker', 'ai_planner', 'niche_discipline', 'coaching_platform_b2b']);
  if (r && /^title:(gym|gym_home|home)$/.test(r.basis) && s) {
    // a generic "gym workout" title: let the summary's more specific positioning decide
    const r2 = rulesOn(`${s} `, title, 'summary');
    // niche words only count when they open the summary ("Barbell plate calculator: ..."), not when listed in passing
    const nicheLead = r2 && r2.segment === 'niche_discipline' && ['powerlifting', 'crossfit', 'calisthenics', 'kettlebell', 'timer', 'counter'].some((k) => { const m = RX[k].exec(s); return m && m.index < 20; });
    const ok = r2 && SPECIFIC.has(r2.segment) && (r2.segment === 'niche_discipline' ? nicheLead : r.basis !== 'title:home');
    if (ok) r = { ...r2, basis: `${r.basis}>${r2.basis}` };
  }
  if (!r && fitnessGenre) r = rulesOn(`${s} `, title, 'summary');
  // generic matches ("gym", "home") may still be a club member app, a coach-client app, a log or an AI planner
  const weak = !r || /(^|>)(title|summary|description):(gym|gym_home|home|library|human_coach)$/.test(r.basis);
  if (weak && d && (genre === 'HEALTH_AND_FITNESS' || genre === '')) {
    const head = d.slice(0, 1500);
    const lead = `${s} ${d.slice(0, 300)}`;
    const memberApp = /(official app (of|for)|app oficial|aplicativo oficial|for (our |gym |club )?members\b|members? of\b|exclusive(ly)? (to|for) (our )?members|app for .{0,40}members|\balunos?\b|your membership)/.test(lead);
    const gymContext = /(gym|fitness|workout|\bclubs?\b|studio|academia|training|classes|crossfit|pilates|yoga)/.test(`${t} ${s} ${d.slice(0, 600)}`);
    const healthAdmin = /(insurance|health plan|health fund|claims?\b|doctor|appointment|prescription|medical|clinic|telehealth|pharmac|medication|treatment|patients?|sus\b|sa[uú]de)/.test(`${t} ${s} ${d.slice(0, 600)}`);
    if ((clubSignals(head) >= 3 || memberApp) && gymContext && !healthAdmin && !RX.tracker.test(`${t} ${s}`) && !RX.home.test(t)) r = { segment: 'gym_chain_member', subsegment: 'chain_or_club', basis: 'description:club_signals' };
    else if (RX.b2bClient.test(head) || RX.b2b.test(head.slice(0, 500))) r = { segment: 'coaching_platform_b2b', subsegment: 'coach_client_platform', basis: 'description:b2b' };
    else if (r && /:(gym)$/.test(r.basis)) {
      if (RX.tracker.test(d.slice(0, 300))) r = { segment: 'strength_tracker', subsegment: 'tracker', basis: `${r.basis}>description:tracker` };
      else if (hasAI(title) || RX.ai.test(d.slice(0, 500))) r = { segment: 'ai_planner', subsegment: 'ai_planner', basis: `${r.basis}>description:ai` };
    }
  }
  if (!r && d && (genre === 'HEALTH_AND_FITNESS' || genre === '')) r = rulesOn(`${d.slice(0, 600)} `, title, 'description');
  if (!r) {
    if (genre === 'HEALTH_AND_FITNESS' && RX.workout.test(`${t} ${s}`)) r = { segment: 'other_fitness', subsegment: 'general_fitness', basis: 'fallback:fitness_genre' };
    else if (genre === 'HEALTH_AND_FITNESS' || genre === 'MEDICAL') r = { segment: 'out_of_scope', subsegment: 'health_other', basis: 'fallback:health_genre' };
    else if (genre === 'SPORTS' && RX.workout.test(`${t} ${s}`)) r = { segment: 'other_fitness', subsegment: 'sports', basis: 'fallback:sports_genre' };
    else r = { segment: 'out_of_scope', subsegment: 'non_fitness', basis: 'fallback:other_genre' };
  }

  // 3. high-volume home-workout publishers: gym / planner / tracker variants -> massmarket_home_workout:gym_variant
  const isHvp = CURATED_MASSMARKET_PUBLISHERS.test(app.developer || '') || (hvp && hvp.has(dev));
  if (isHvp && ['strength_tracker', 'ai_planner', 'programs_coaching'].includes(r.segment)) {
    r = { segment: 'massmarket_home_workout', subsegment: 'gym_variant', basis: `${r.basis}>high_volume_publisher` };
  }
  return r;
}

/**
 * @param app        master row + description text
 * @param overrides  Map(app_id -> {segment, subsegment}) from gp_classification_overrides.csv
 * @param hvp        Set of lower-cased developer names flagged high-volume from the data (optional)
 */
export function classifyApp(app, overrides = new Map(), hvp = null) {
  const o = overrides.get(app.app_id);
  const r = o ? { segment: o.segment, subsegment: o.subsegment, basis: 'manual_override' } : ruleClassify(app, hvp);
  let inUniverse = false;
  if (ALWAYS_IN_UNIVERSE.has(r.segment)) inUniverse = true;
  else if (UNIVERSE_SEGMENTS.includes(r.segment)) inUniverse = Number(app.generic_keywords_ranked_any_storefront) >= 1;
  return { ...r, in_universe: inUniverse };
}

// Tier: 1 = clear leaders, 2 = established, 3 = long tail. Any one criterion qualifies (store-reported numbers;
// chart and keyword criteria mirror the iOS dataset of this project, installs are Android-only).
export function tierOf(r) {
  const n = (v) => (v === '' || v == null ? null : Number(v));
  const inst = n(r.max_installs) || 0;
  const ratings = n(r.ratings) || 0;
  const le = (v, x) => n(v) != null && n(v) <= x;
  const k = (v) => n(v) || 0;
  if (inst >= 10_000_000 || ratings >= 100_000 || le(r.best_hf_free_rank, 50) || le(r.best_hf_grossing_rank, 50) || k(r.keywords_top10) >= 8) return 1;
  if (inst >= 1_000_000 || ratings >= 10_000 || k(r.hf_chart_lists) >= 1 || k(r.keywords_top10) >= 2 || k(r.keywords_top50) >= 10 || k(r.keywords_top10_gb) >= 2 || k(r.keywords_top10_au) >= 2) return 2;
  return 3;
}
