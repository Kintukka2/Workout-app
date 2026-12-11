# 08 — AI and technology trends shaping gym / strength-training apps

State as of 11 Dec 2026. Labels: **[C]** company-stated · **[T]** independently tested or reviewed · **[P]** press-reported · **[D]** official developer or regulator document · **[I]** my inference. **(snip)** = seen only in a search-result summary, because the page blocked direct fetching (Hevy, MacroFactor, Wareable, WHOOP's own site) or the shared web-search budget ran out part-way through. Dates in brackets are source dates. Per-product detail (33 products, 15 columns) is in `"/home/user/Workout-app/research_data/Gym workout apps store research/tech/ai_feature_table.csv"`.

## Key findings

1. **Platform owners entered strength coaching in 2026.** Apple put Gym Strength into Fitness+ (adaptive four-week gym plans, 350+ exercises, reps and weight logged on Apple Watch; beta on iOS 27.3; no extra charge) [P, [3 Nov 2026](https://9to5mac.com/2026/11/03/apple-announces-fitness-gym-strength-program-with-personalized-workout-plans/)]. Google shipped its Gemini-based Health Coach on 19 May 2026 at $9.99/month [P, [7 May 2026](https://techcrunch.com/2026/05/07/googles-9-99-per-month-ai-health-coach-launches-may-19/)]. Strava rebuilt strength logging with 14 partners [P, [21 May 2026](https://9to5mac.com/2026/05/21/strava-adds-dedicated-strength-training-support-for-sets-reps-weight-and-muscle-groups/)].
2. **In dedicated lifting apps "AI" mostly means rules, not LLMs.** Hevy says Trainer programs "do not rely on AI" [C, snip, [help centre](https://help.hevyapp.com/hc/en-us/articles/38385724273047-Hevy-Trainer-Explained-How-It-Builds-Your-Workout-Program)]; MacroFactor Workouts says "rule-based logic, not generative AI" [C, snip, [site](https://macrofactor.com/workouts/)]. Fitbod, Alpha Progression, JuggernautAI and FitnessAI show no chat feature (CSV).
3. **The LLM layer is arriving as connectors.** Hevy (official ChatGPT plugin and Claude connector on its MCP server), JEFIT (Claude, then ChatGPT) and Motra (ChatGPT, read-only) expose logs to general assistants [C, [Hevy](https://hevyapp.com/hevy-mcp) snip; [JEFIT](https://apps.apple.com/us/app/jefit-gym-workout-tracker-app/id449810000); [Motra](https://apps.apple.com/us/app/train-fitness/id1548577496); fetched 11 Dec 2026].
4. **ChatGPT and Claude read Apple Health and Health Connect** (US only, since Jan 2026) [D/P, [OpenAI](https://help.openai.com/en/articles/20001036-health-in-chatgpt), [MacRumors 22 Jan 2026](https://www.macrumors.com/2026/01/22/claude-ai-adds-apple-health-connectivity/)]. Evidence that people replace apps with chatbots is anecdotal; no churn data found.
5. **Automatic exercise and rep detection is consolidating into wearable vendors.** WHOOP bought Motra (formerly Train Fitness) and announced MotionTrace (200+ exercises) for February 2027; it has not shipped, and Motra's Apple Watch app leaves the App Store on 31 March 2027 [P, [TechCrunch](https://techcrunch.com/2026/12/01/whoops-fitness-bands-can-now-detect-strength-exercises-automatically/), [Athletech](https://athletechnews.com/whoop-acquires-motra-startup-that-uses-ai-to-automatically-track-strength-training/); 1 Dec 2026].
6. **Independent accuracy evidence is thin and old.** The one peer-reviewed Apple Watch test I could verify found 88.4% exercise recognition and poor rep counts on three barbell lifts [T, [2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8471343/)]. No vendor (WHOOP, Motra, Garmin, Amazfit) publishes ground-truth accuracy.
7. **Camera coaching is proven only on fixed hardware.** Engadget found Peloton IQ's camera "rarely make mistakes" [T, [5 Aug 2026](https://engadget.com/2227813/peloton-cross-training-bike-plus-ai-tracking-camera-review)]. No independent test of phone-camera form feedback or body scans was found.
8. **Phone-camera velocity tracking is valid app by app.** Qwik VBT matched a linear transducer; MyLift registered 16% of bench-press reps [T, [2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11575817/)].
9. **iOS 26 let third-party apps run full workout sessions on iPhone** (lock-screen metrics, Siri start/pause/end) [D, [WWDC25](https://developer.apple.com/videos/play/wwdc2025/322/)]. Android 16 Live Updates name "starting a workout" as a valid trigger [D, [Android](https://developer.android.com/develop/ui/views/notifications/live-update)].
10. **Free on-device LLMs are now a real option.** Apple's Foundation Models framework and Android's Gemini Nano Prompt API both offer tool calling and structured output [D, [Apple](https://developer.apple.com/documentation/foundationmodels.md), [Android](https://developer.android.com/ai/gemini-nano); fetched 11 Dec 2026].
11. **Google Fit APIs end at "the end of 2026"**; the Fitbit Web API was turned down on 30 Sep 2026 [D, [migration guide](https://developer.android.com/health-and-fitness/health-connect/migration/fit), [Aug 2026 newsletter](https://developers.google.com/health/newsletters)].
12. **Structured strength data has no neutral home.** HealthKit's change log shows no sets/reps/load type; WHOOP's API is read-only and omits Strength Trainer data; Strava forbids showing a user's data to others and competing with Strava [D, sources in the data-openness section].
13. **AI-only coaching is not winning on preference.** Future scrapped its free AI app after member feedback; Les Mills' 2026 survey has about 10% preferring AI guidance to a human [P, [19 Jun 2026](https://athletechnews.com/future-pulls-the-plug-on-ai-personal-training-commits-to-human-coaches/)].
14. **The regulatory line is the claim.** FDA's 6 Jan 2026 guidance treats exercise logging and "increase or improve muscle size" as general wellness, and names "treat muscle atrophy" as outside it [D, [FDA](https://www.fda.gov/media/90652/download)].

## AI coaching and plan generation

### Takeaway
Adaptive plan generation is now standard and mostly algorithmic; LLMs appear as chat add-ons and, in 2026, as the core of platform-owner coaches. Reception of AI text insights is lukewarm; no independent test of an AI-generated strength programme was found.

### Cited Findings
- **Hevy Trainer** (Hevy Pro) builds a programme from experience, goal, equipment and preferences; later releases added injury management and programme variety. Pro is listed at $2.99–3.99/month, $23.99/year, $74.99 lifetime; 4.9 from 108K ratings [C, [US App Store, 11 Dec 2026](https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350)]. Secondary reviews date the launch to February 2026 (snip); Hevy's [announcement](https://www.hevyapp.com/announcing-hevy-trainer/) could not be opened.
- **Fitbod** markets "personalized AI workouts" that learn from edits; no chat on its listing; $12.99–15.99/month; 4.8 from 292K ratings [C, [App Store, 11 Dec 2026](https://apps.apple.com/us/app/fitbod-gym-fitness-planner/id1041517543)].
- **JEFIT** offers an "AI-powered" Adaptive Plan, AI progressive overload and an Adaptive AI Coach in Elite ($12.99/month, $69.99/year) [C, [App Store, 11 Dec 2026](https://apps.apple.com/us/app/jefit-gym-workout-tracker-app/id449810000)].
- **Zing** has a chat coach with four personalities, camera form tracking and a $19.99 body-scan report [C, [App Store](https://apps.apple.com/us/app/zing-ai-home-gym-workouts/id1552207792)]. **Dr. Muscle** adds "AI Chat" [C, [site](https://dr-muscle.com/)]. **Alpha Progression** ($12.99/month) and **JuggernautAI** ($34.99/month, "250,000+ athletes") describe algorithmic adjustment without chat [C, [Alpha](https://alphaprogression.com/en), [Juggernaut](https://www.juggernautai.app/); 11 Dec 2026]. **Strong** lists no AI feature [C, [site](https://www.strong.app/)].
- **Apple Gym Strength**: five or seven exercises per session; next week adjusts from logged reps and weight; Apple Intelligence is used only for an optional "Training Note"; Fitness+ costs $9.99/month [P, [3 Nov 2026](https://9to5mac.com/2026/11/03/apple-announces-fitness-gym-strength-program-with-personalized-workout-plans/)]. Apple's broader AI health coach was scrapped before the iOS 27 beta [P, [4 Aug 2026](https://macrumors.com/guide/ios-27-health-app/)].
- **Apple Workout Buddy** gives spoken motivation, not a plan. DC Rainmaker heard wrong streak and split figures in beta [T, [25 Jul 2025](https://www.dcrainmaker.com/2025/07/apple-watchos-26-workout-beta-real-world.html)]. watchOS 27 runs it without the iPhone and covers traditional strength training [T, [MacStories, Sept 2026](https://www.macstories.net/stories/watchos-27-the-macstories-review/4/)].
- **Google Health Coach** creates "personalized plans and routines" around equipment, readiness and injuries [C, [27 Oct 2025](https://blog.google/products/fitbit/personal-health-coach-public-preview/)] and takes logs by dictation or photo; $9.99/month or $99/year, included in Google AI Pro/Ultra [P, [7 May 2026](https://techcrunch.com/2026/05/07/googles-9-99-per-month-ai-health-coach-launches-may-19/)]. It reached iOS and six countries in February 2026 [P, [10 Feb 2026](https://www.macrumors.com/2026/02/10/google-fitbit-ai-health-coach-ios/)].
- **WHOOP AI** builds strength workouts from goals, equipment and limitations, and scores "muscular load" [P, [22 May 2026](https://gadgetsandwearables.com/2026/05/22/whoop-strength-trainer-2/)].
- **Strava** Instant Workouts drew DC Rainmaker's "proper dumpster-fire level" verdict [T, [13 Jan 2026](https://www.dcrainmaker.com/2026/01/stravas-instant-workouts-actually.html)]. Guided strength workouts for subscribers began 15 Oct 2026 [P, [the5krunner](https://the5krunner.com/2026/10/15/strava-guided-strength-workouts/)].
- **Garmin Connect+** ($6.99/month) was judged "generally not worth it", with Active Intelligence restating "thin insights"; phone-side editing of auto-detected reps was "genuinely useful" [T, [20 Apr 2026, updated Nov](https://the5krunner.com/2026/04/20/garmin-connect-plus-review/)]. Garmin bought TrainingPeaks and TrainHeroic (announced 22 Jul 2026) [P, [8 Nov 2026](https://the5krunner.com/2026/11/08/quick-read-garmin-ai-coaches/)].
- **Peloton IQ** generates workouts and suggests weights [C, [24 Nov 2025](https://www.onepeloton.com/blog/peloton-iq-strength-training-features)]; hardware $2,695 plus $50/month [T, [Engadget, 5 Aug 2026](https://engadget.com/2227813/peloton-cross-training-bike-plus-ai-tracking-camera-review)]. **Tonal's Tia** chat assistant is in beta for all members [C, [22 Jul 2026](https://tonal.com/blogs/all/meet-tia-your-new-tonal-intelligent-assistant)]. **Samsung** announced an iFIT-built AI trainer that needs a paid iFIT membership; shipping not verified [P, [24 Jul 2026](https://www.t3.com/active/fitness-trackers/samsung-galaxy-watch-ifit-tailor-0726)].
- **Future** ($199/month human coaching [P, [26 Feb 2026](https://athletechnews.com/age-of-ai-human-personal-trainers-might-become-a-luxury-future-caliber/)]) dropped its AI app [P, [19 Jun 2026](https://athletechnews.com/future-pulls-the-plug-on-ai-personal-training-commits-to-human-coaches/)].

### Inferences
- [I] A generated, adapting plan no longer differentiates: Apple bundles one with a $9.99 service and Hevy with a roughly $24/year tier.
- [I] Hevy and MacroFactor label rules as rules, positioning against generic AI output; explaining *why* a load changed is the open quality gap.

### Gaps
- Fitbod's founder interview and Hevy's own Trainer post could not be read in full. Oura, Freeletics, Ladder and Trainwell rest on snippets (CSV). No independent trial of any app's generated programme was found.

## General-purpose assistants as fitness tools

### Takeaway
Assistants now read health-store data directly, and lifting apps are plugging into them. Substitution is real at the margin but unmeasured.

### Cited Findings
- ChatGPT Health connects Apple Health (iOS), Health Connect (Android), labs and records; WHOOP, Oura, Garmin, Strava and MyFitnessPal data arrives through those stores; US only; "not used to train our foundation models"; "not intended for diagnosis or treatment" [D, [OpenAI, 11 Dec 2026](https://help.openai.com/en/articles/20001036-health-in-chatgpt)]. Launched 7 Jan 2026 [P, [MacRumors](https://macrumors.com/2026/01/07/openai-chatgpt-health-apple-health-integration/)].
- Claude added Apple Health for US Pro and Max users in beta [P, [22 Jan 2026](https://www.macrumors.com/2026/01/22/claude-ai-adds-apple-health-connectivity/)]; Android access is read-only through Health Connect [D, snip, [support](https://support.claude.com/en/articles/11869629-use-claude-with-android-apps.md)].
- Hevy's connectors read history and create or update routines, and are stated to work with free accounts [C, snip, [Hevy](https://hevyapp.com/hevy-mcp)]. A community Hevy MCP server offers 23 tools and notes that the Hevy API has no delete endpoints [D, [README, 11 Dec 2026](https://raw.githubusercontent.com/chrisdoc/hevy-mcp/HEAD/README.md)].
- JEFIT added a Claude connection (v17.4.0) and ChatGPT (v17.4.2) [C, [App Store](https://apps.apple.com/us/app/jefit-gym-workout-tracker-app/id449810000); release-note years not shown].
- The New York Times profiled people coaching themselves with ChatGPT and Claude, including a lifter who rebuilt a deadlift from 135 to 335 lb; failures were arithmetic errors and over-weighting single data points. It cites an industry survey in which two-thirds of gymgoers used AI fitness software in 2025 [P, [18 Apr 2026](https://www.thestar.com.my/tech/tech-news/2026/04/20/to-reach-their-fitness-goals-they-hired-coachgpt)].
- Australia: unnamed "new research" says one in three people use AI to structure fitness routines; an OpenAI survey found 17% cite cost savings as the main reason [C via P, [23 Feb 2026](https://thenightly.com.au/society/technology/chatgpt-for-fitness-trend-grows-as-australians-slash-non-essential-spending-c-21700170)].

### Inferences
- [I] A chatbot plus a free logger now substitutes for a paid plan generator; the logger keeps the daily habit. An entrant should ship an MCP server or connector early instead of a proprietary chat.

### Gaps
- No official Strava, Garmin or WHOOP MCP server was found (search budget ended). No data on subscription cancellations attributed to chatbots.

## Computer vision and sensing

### Takeaway
Wrist-based detection is improving by acquisition, not by published evidence. Load is still entered by hand everywhere.

### Cited Findings
- Apple Watch with a third-party app: sets recognised 88.4% overall (bench 96.5%, squat 76.5%, deadlift 92.2%); rep-count RMSE 1.36–2.57; 1RM prediction worked in 8.9% of attempts; n=30 [T, [Sports, 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8471343/)].
- Motra claims "over 470 unique exercise types" from Apple Watch motion; its developer says weight is not detected and machine leg isolation is hard; reviewers call recognition "not always correct" [C, [App Store, 11 Dec 2026](https://apps.apple.com/us/app/train-fitness/id1548577496)].
- WHOOP MotionTrace: 200+ exercises, sets and reps "in the background"; due February 2027; no accuracy figures [C, [1 Dec 2026](https://athletechnews.com/whoop-acquires-motra-startup-that-uses-ai-to-automatically-track-strength-training/)]. Today's Strength Trainer needs manual logging and wrist wear [P, [22 May 2026](https://gadgetsandwearables.com/2026/05/22/whoop-strength-trainer-2/)].
- Garmin's rep counter reportedly reads shoulder press as bench press and shrugs as squats; curls are most accurate [P, anecdotal, [5 Jun 2026](https://the5krunner.com/2026/06/05/2-the-deep-dive-fix-files-week-ending-6-june-2026/)]. Amazfit states 25 auto-recognised exercises; reviewers want "refinement" [C/T, snip, [Amazfit](https://us.amazfit.com/pages/strength-training)].
- Apple's own Workout app still has no automatic rep counting [P, secondary, snip, [Livity](https://livity-app.com/en/blog/apple-watch-rep-counter)].
- Peloton's camera counts reps and corrects form only on Cross Training Bike+, Tread+ and Row+; live tracking classes are "not on the app" [C, [24 Nov 2025](https://www.onepeloton.com/blog/peloton-iq-strength-training-features)].
- Velocity apps against 3D motion capture, 20 powerlifters: Qwik VBT missed no reps; Metric VBT missed 52; MyLift missed 175. Authors call the valid app "an exception rather than the rule" [T, [PLOS ONE, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11575817/)]. A 2026 review rates such apps below dedicated devices [T, snip, [AUT](https://openrepository.aut.ac.nz/items/c6d7478c-2152-4f7e-a7d4-abb112e5287e/full)].

### Inferences
- [I] From April 2027 Apple Watch users lose a leading independent auto-tracking app; MotionTrace is reported to need WHOOP hardware (snip), so that gap stays open on Apple Watch.
- [I] Detection should be sold as "confirm, don't type": prefill the exercise and reps, let the user correct.

### Gaps
- No independent accuracy test found for Zing Vision, 3D body scans, MotionTrace, Amazfit or post-2021 Apple Watch detection. The Quantified Scientist was not checked.

## Platform capabilities

### Takeaway
Both platforms now give third-party lifting apps first-class live surfaces and on-device language models; neither gives a complete shared schema for sets, reps and load.

### Cited Findings
- iOS 18 added workout effort scores to HealthKit; iOS 26 added "Start workout sessions on iOS using HKLiveWorkoutBuilder"; iOS 27 added workout-zone APIs [D, [HealthKit updates](https://developer.apple.com/documentation/updates/healthkit.md), fetched 11 Dec 2026].
- On iPhone, heart rate needs a paired sensor "like … the Powerbeats Pro 2"; apps can "start, pause, resume, and cancel a workout without ever having to unlock your phone"; Apple still advises starting on the Watch and mirroring [D, [WWDC25](https://developer.apple.com/videos/play/wwdc2025/322/)].
- SmartGym used Apple's on-device model to turn pasted text into routines, plus AirPods Pro 3 heart rate and persistent Live Activities [P, [15 Sep 2025](https://9to5mac.com/2025/09/15/smart-gym-apple-intelligence-ios-26/)]. The 2026 Foundation Models release adds Private Cloud Compute, image prompts and custom models [D, [Apple](https://developer.apple.com/documentation/foundationmodels.md)].
- watchOS 26 added a Control Widget API and Smart Stack relevance signals [C, [9 Jun 2025](https://www.apple.com/newsroom/2025/06/watchos-26-delivers-more-personalized-ways-to-stay-active-and-connected/)]. iOS 27 brings GymKit pairing to iPhone [P, [4 Aug 2026](https://macrumors.com/guide/ios-27-health-app/)].
- Health Connect planned exercise supports `WeightTarget`, `AmrapTarget` and RPE targets; recorded segments carry a type such as bench press and a repetition count [D, [targets](https://developer.android.com/reference/kotlin/androidx/health/connect/client/records/ExercisePerformanceTarget), [training plans](https://developer.android.com/health-and-fitness/health-connect/features/training-plans)].
- Wear OS 6 moves to granular health permissions [D, snip, [Wear OS 6](https://developer.android.com/training/wearables/versions/6/changes)]; Wear OS 7 shows Live Updates [D, [guide](https://developer.android.com/training/wearables/notifications/live-updates)].
- Google Fit: no new sign-ups since 1 May 2024; "no alternative to the Fit REST API"; Goals API has no replacement; Google Health API covers cloud use [D, [FAQ](https://developer.android.com/health-and-fitness/health-connect/migration/fit/faq)].

### Inferences
- [I] A phone-only logger on iOS can now match Watch-app ergonomics (lock-screen Live Activity, Siri control), lowering the cost of entry.
- [I] The recorded-segment example shows no field for load lifted, so Health Connect round-trips plans better than results.

### Gaps
- Android 15 and Wear OS 5 specifics, the Samsung Health SDK, and WWDC 2026 App Intents changes were not verified.

## Data openness

### Takeaway
Export exists; interoperability for structured strength data does not. Strava is becoming the de facto exchange, on Strava's terms.

### Cited Findings
- Hevy's REST API needs Hevy Pro and covers workouts, routines, folders, exercise templates and measurements [third-party [catalogue](https://apis.io/providers/hevy/), snip; Pro requirement confirmed in the community [README](https://raw.githubusercontent.com/chrisdoc/hevy-mcp/HEAD/README.md)]. Strong offers CSV export [C, [site](https://www.strong.app/)].
- Strava's API agreement (effective 1 Jun 2026): data "can only be displayed … to that user"; "You may not create applications that compete with or replicate Strava functionality"; free for now [D, [Strava](https://www.strava.com/legal/api)]. Strava's November 2024 statement barred AI training on API data [C, [Strava press](https://press.strava.com/articles/updates-to-stravas-api-agreement)]; the current text I fetched contains no AI wording.
- Strava's partners include Hevy, Fitbod, JEFIT, Garmin, WHOOP, Amazfit, COROS and Motra; 500 million strength activities were logged in 2025 [C via P, [21 May 2026](https://9to5mac.com/2026/05/21/strava-adds-dedicated-strength-training-support-for-sets-reps-weight-and-muscle-groups/)].
- WHOOP API v2 exposes cycles, recovery, sleep and workouts (strain, heart rate, zones) read-only; no sets, reps or load [D, [WHOOP, 11 Dec 2026](https://developer.whoop.com/api)].
- Garmin's Starter tier is push-only with limited users [D, [Garmin](https://developer.garmin.com/gc-developer-program/overview/)]. Garmin reportedly stops Hevy pushing completed sets back [P, single source, [the5krunner](https://the5krunner.com/2026/04/20/garmin-connect-plus-review/)].
- HealthKit's 2023–2026 change log lists no exercise, set or load type [D, [Apple](https://developer.apple.com/documentation/updates/healthkit.md)].

### Inferences
- [I] Lock-in sits in exercise history; one-tap import (Hevy API, Strong CSV) and full export are cheap trust signals.

### Gaps
- Oura's API, Apple's export steps and Strava's partner-upload schema were not verified. Hevy's developer page is script-rendered and unreadable here.

## Connected gym

### Takeaway
Operator platforms use AI to prescribe on their own machines; consumer lifting apps have almost no path into gym equipment.

### Cited Findings
- EGYM Genius turns body analysis and training data into adapting plans; EGYM cites 7.5 million monthly active exercisers and 200+ partner brands [C, [EGYM](https://us.egym.com/en-us/genius), [EGYM](https://egym.com/int); 11 Dec 2026].
- Technogym's AI Coach builds programmes from six Checkup tests; members log in by RFID; Biostrength sets seat and resistance; "not a medical device" [C, [Technogym](https://www.technogym.com/en-INT/technogym-checkup/)].
- Speediance sells an "AI COACH" add-on [C, [site](https://www.speediance.com/)]. Vitruvian's site showed only "#STRONGER IS COMING" [C, [11 Dec 2026](https://vitruvianform.com/)].
- 24 Hour Fitness is a named Strava strength partner [P, [21 May 2026](https://9to5mac.com/2026/05/21/strava-adds-dedicated-strength-training-support-for-sets-reps-weight-and-muscle-groups/)].

### Inferences
- [I] The realistic integration for an entrant is through Strava or an operator partner programme, not machine pairing.

### Gaps
- Smart racks and plates, and NFC or QR pairing for strength machines: not found.

## Emerging interfaces

### Takeaway
Voice, photo and paste-in logging have shipped; smart glasses remain an endurance product.

### Cited Findings
- Google's coach logs workouts "by dictating or uploading photos or files" [P, [7 May 2026](https://techcrunch.com/2026/05/07/googles-9-99-per-month-ai-health-coach-launches-may-19/)]. Hevy sends finished workouts to ChatGPT or Claude from the finish screen [C, [App Store](https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350)].
- Gemini Nano offers on-device speech recognition and agent loops [D, [Android](https://developer.android.com/ai/gemini-nano)].
- Oakley Meta Vanguard ($499) answers "what's my heartrate?" from Garmin and overlays Strava stats; no gym use case [C, [17 Sep 2025](https://about.fb.com/news/2025/09/oakley-meta-vanguard-performance-ai-glasses/)].
- Alpha Progression ships an iOS Live Activity and Android live notifications [C, [site](https://alphaprogression.com/en)]. Hevy's Apple Watch app logs sets and rest timers without the phone [C, [App Store](https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350)].

### Inferences
- [I] "Say or paste the set, confirm on the lock screen" is buildable today with platform APIs and no server cost.

### Gaps
- No dedicated voice-first lifting app was verified. Siri AI actions in third-party workout apps (watchOS 27) were not confirmed.

## Limits and risks

### Takeaway
Quality and trust, not availability, limit AI coaching. Claims decide regulatory status, and model cost scales with model choice.

### Cited Findings
- GPT-4 exercise prescriptions were "safety-conscious" but "lacked precision"; resistance work often lacked load, sets and reps; "not yet recommended as a substitute" [T, [Biology of Sport, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10955739/)].
- Les Mills 2026 (10,000+ respondents): about 10% prefer AI guidance; 11% of 16–27-year-olds [P, [26 Feb 2026](https://athletechnews.com/age-of-ai-human-personal-trainers-might-become-a-luxury-future-caliber/)].
- FDA: products are not general wellness if they include "alerts, alarms, or prompts that recommend or require specific clinical action" or "treatment guidance" [D, [6 Jan 2026](https://www.fda.gov/media/90652/download)]. FDA's warning letter on WHOOP's blood-pressure feature said disclaimers do not change intended use [D, [14 Jul 2025](https://www.fda.gov/inspections-compliance-enforcement-and-criminal-investigations/warning-letters/whoop-inc-709755-07142025)].
- Privacy: Engadget asked of Google's coach, "Will your sensitive information be safely guarded?" [P, [20 Aug 2025](https://www.engadget.com/ai/a-closer-look-at-googles-ai-health-coach-and-the-redesigned-fitbit-app-160041881.html)]. Zing's listing declares identifiers and usage data used for tracking [C, [App Store](https://apps.apple.com/us/app/zing-ai-home-gym-workouts/id1552207792)].
- Gemini API list prices per million tokens: 2.5 Flash-Lite $0.10 in / $0.40 out; 3.8 Flash $0.75 / $3.75 (doubling on 1 Jan 2027); top model $4 / $20 [D, [Google, 11 Dec 2026](https://aistudio.google.com/docs/pricing)].

### Inferences
- [I] Cost: a turn with 6,000 input and 600 output tokens costs about $0.0008, $0.007 or $0.036 on those three models; 60 turns a month is about $0.05, $0.41 or $2.16 per user. Hevy's annual plan grosses about $2.00 a month, so flagship-model chat cannot be bundled at that price; small or on-device models can.
- [I] An LLM coach answering injury or rehabilitation questions is the feature most likely to cross FDA's line; keep outputs to training load and technique.

### Gaps
- No vendor disclosed actual AI spend. Liability cases, the EU AI Act and GDPR treatment were not researched. A 2026 JMIR study comparing ChatGPT with personal trainers ([link](https://jmir.org/2026/1/e106128)) could not be opened, so it is not used.
