# Gym workout apps store research — data folder and researcher briefing

This folder holds the datasets, tables and scripts behind the research notes in
`research_notes/Gym workout apps store research/` and the report in `reports/`.
Researchers working on this project must read this file before starting.

Paths (they contain spaces — always quote them):

- NOTES = `/home/user/Workout-app/research_notes/Gym workout apps store research`
- DATA  = `/home/user/Workout-app/research_data/Gym workout apps store research`

Collection date for all store data: 11 December 2026.

## 1. What is already on disk

Use these before fetching anything. The CSV and JSON files are large: query them
with Python or grep, never read them whole.

### App Store (DATA/ios/)

- `ios_universe.csv` — 7,082 gym / workout-relevant iOS apps: `app_id`,
  `name`, `developer`, `segment`, `tier`, `us_rating_count`, `us_rating`,
  Health & Fitness chart ranks, keyword counts, `release_date`, `last_update`,
  rating counts for GB / AU / CA / DE, `store_url`.
- `ios_apps_master.csv` / `.json` / `_full.json.gz` — 10,445 apps found on
  charts or in keyword search; the JSON keeps descriptions and release notes.
- `ios_charts.csv` — top free / paid / grossing, Health & Fitness and overall,
  for US, GB, AU, CA, DE (2,968 rows; the feeds cap at 100 per chart).
- `ios_keyword_rankings.csv` — search results for 67 keywords (US, GB, AU;
  43,919 rows). Order comes from the iTunes Search API, which approximates but
  does not equal in-app search ranking.

### Google Play (DATA/android/)

- `gp_universe.csv` — 778 gym / workout-relevant Android apps: `app_id`, `title`,
  `developer`, `developer_country`, `segment`, `tier`, `max_installs`, `ratings`,
  `score`, chart ranks, `keywords_top10`, `released`, `updated`, `free`,
  `offers_iap`, `ad_supported`.
- `gp_apps_master.csv` / `.json` — 2,046 apps with descriptions, rating
  histograms and IAP ranges.
- `gp_charts.csv`, `gp_keyword_rankings.csv` (search returns at most 30 results).
- `gp_android_vs_ios_match.csv` — 206 Android apps matched to their iOS listing.

### Segments used in both universes

`strength_tracker` (logging-first lifting trackers), `ai_planner` (algorithmic
or AI workout generators and adaptive plans), `programs_coaching` (program
libraries, human coaching, creator or brand training apps),
`massmarket_home_workout` (generic home / weight-loss / 30-day apps, including
gym variants from high-volume publishers), `gym_chain_member`,
`wearable_platform_equipment`, `coaching_platform_b2b`, `nutrition_adjacent`,
`niche_discipline`, `other_fitness`. Tier 1 = clear leaders, tier 2 =
established, tier 3 = long tail. Segments and tiers are the harvesters'
classification, not store data.

### First-wave research notes (NOTES/) and their tables

| Notes file | Topic | Tables |
|---|---|---|
| `01_ios_app_store_landscape.md` | App Store charts, keywords, universe statistics | DATA/ios/ |
| `02_google_play_landscape.md` | Google Play charts, keywords, universe statistics | DATA/android/ |
| `03_market_size_downloads_revenue.md` | Market size, per-app figures, subscription benchmarks | DATA/market/per_app_figures.csv |
| `04_pricing_monetization_paywalls.md` | Prices, models, paywalls, platform fees, regulation | DATA/pricing/pricing_matrix.csv, appstore_iap_raw.csv |
| `05_companies_funding_ma.md` | Owners, funding, deals, shutdowns, legal issues | DATA/companies/company_table.csv, deal_timeline.csv |
| `06_community_voice.md` | What lifters say in forums | DATA/community/thread_log.csv |
| `07_expert_reviews_awards.md` | Reviewer roundups and store awards | DATA/expert/roundup_log.csv |
| `08_ai_technology_trends.md` | AI, sensing, platform capabilities, APIs | DATA/tech/ai_feature_table.csv |
| `09_consumer_industry_trends.md` | Gym participation and demand trends | DATA/trends/stat_table.csv |
| `10_aso_growth_marketing.md` | ASO, acquisition costs, growth playbooks | DATA/aso/ |
| `11_founder_stories_build_lessons.md` | Founder accounts, disclosed figures, build lessons | DATA/founders/disclosed_figures.csv |

Do not re-research what these notes already establish; build on them and cite
them by filename.

### Scripts (DATA/scripts/)

Harvest and fetch scripts: `ios_*.py`, `gp_*.mjs`, `fetch_appstore_iap.py`,
`fetch_play_listing.py`. Reuse them. Add your own scripts here.

## 2. Access rules

- Verified reachable from this machine through the pre-configured proxy (never
  disable TLS verification):
  - App Store listing pages `https://apps.apple.com/{cc}/app/id{app_id}` — the
    embedded JSON holds subtitle, in-app purchases with prices, version history,
    privacy labels, rating histogram, languages and size.
  - App Store reviews RSS
    `https://itunes.apple.com/{cc}/rss/customerreviews/page={1..10}/id={app_id}/sortby={mostrecent|mosthelpful}/json`
    (50 reviews per page, 10 pages at most).
  - `https://itunes.apple.com/lookup?id={comma-separated ids}&country={cc}`.
  - Google Play through the npm package `google-play-scraper` (ESM). A working
    install is at `/tmp/claude-0/s/464126820108/scratchpad/gp-test`; methods
    `app`, `reviews`, `similar`, `developer`, `datasafety`, `permissions`. Run
    scripts from a scratch folder outside the repo; never create `node_modules`
    inside the repo.
- Be polite. Several jobs use the same hosts at the same time: at most 1-2
  requests per second per host, at most 3 parallel connections, back off 60 s on
  403 / 429, and cache raw responses under
  `/tmp/claude-0/s/464126820108/scratchpad/raw/{your topic}/` (not in the repo)
  so a rerun never refetches.
- Do not call the iTunes Search API (`itunes.apple.com/search`). App IDs are in
  the datasets.
- WebSearch is a scarce shared budget in this session; earlier researchers ran
  out after 3-20 queries. Use at most 6 searches, only for facts you cannot reach
  by constructing a URL. If it returns a limit error, do not retry.
- Prefer WebFetch on official sites (seller URLs are in the master files), help
  centres, pricing pages, blogs, changelogs and store pages. If a site refuses
  WebFetch you may try plain curl once (default user agent, no disguises). If
  that is refused too, note the gap and move on.
- Reddit and web.archive.org are unreachable from here. Do not use mirrors.
- Use only public pages and documented public endpoints. Never probe private or
  undocumented vendor APIs and never work around a block.
- Do not store reviewer names, usernames, email addresses or street addresses in
  any file.

## 3. Evidence and output rules

- Today is 11 December 2026. Give an as-of date and a source (URL or dataset
  file) for every figure.
- Label every number as store-reported, company-stated, third-party estimate
  (name the estimator) or your own inference. Never invent or silently
  extrapolate. Write "not found" when something cannot be verified.
- Notes file: begin with "Key findings" (10-15 bullets), then the detail. Keep it
  dense and within the word limit your brief gives. Put long tables, full
  dossiers and datasets under DATA/{your subfolder}/ and reference them from the
  notes.
- Derived files stay under 15 MB each. Compress large text corpora (`.jsonl.gz`).
- Final reply to the coordinator: at most 150 words — what you produced, the
  three most important findings, and the remaining gaps.

## 4. Shared theme dictionary for review mining

All review-mining jobs tag reviews with these themes (one review can carry
several). Use these exact theme names; extend the keyword lists as needed.

| Theme | Indicative keywords |
|---|---|
| `pricing_paywall` | price, expensive, subscription, paywall, premium, pay, free version, lifetime, cost, worth |
| `billing_cancel_refund` | cancel, refund, charged, trial, billing, renew, scam, unauthorized |
| `ads` | ads, advert, commercial |
| `bugs_crashes` | crash, bug, freeze, glitch, broken, error, doesn't work |
| `data_loss_sync` | lost, sync, backup, deleted, disappeared, restore |
| `export_import` | export, import, csv, transfer, migrate |
| `logging_ux_speed` | easy to use, intuitive, simple, clunky, confusing, interface, too many taps, quick |
| `exercise_library` | exercise library, custom exercise, videos, animations, instructions, form |
| `programs_plans` | program, routine, plan, template, split, PPL, 5x5 |
| `progress_analytics` | progress, charts, graphs, stats, PR, records, history, 1RM |
| `ai_recommendations` | AI, algorithm, recommendation, generated, personalized, adaptive |
| `wearables` | Apple Watch, watch, Wear OS, Garmin, Fitbit, WHOOP, heart rate |
| `integrations_health` | Apple Health, Health Connect, Google Fit, Strava, MyFitnessPal |
| `social_community` | friends, social, feed, share, community, leaderboard |
| `coaching_human` | coach, trainer, accountability |
| `motivation_results` | motivation, results, gains, stronger, lost weight, consistency, streak |
| `content_quality` | classes, instructor, video quality, music, variety |
| `customer_support` | support, customer service, response, email |
| `account_login` | login, account, sign in, password |
| `performance_battery` | slow, lag, battery, loading |
| `feature_requests` | wish, please add, would be nice, missing, need |
| `updates_redesign` | update, new version, redesign, changed, used to |
| `offline` | offline, no internet |
| `timers_tools` | rest timer, plate calculator, superset, warm-up, RPE |
| `nutrition` | meal, calorie, macro, diet |
| `beginners` | beginner, new to the gym, just started |
