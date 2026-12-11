# Writer briefing — read this first

This file is for the people writing the report from these notes. It sets out who
the report is for, how the deliverables fit together, the conventions to follow,
and the corrections that override individual notes.

## 1. Purpose and reader

The reader asked for an in-depth search of the app stores for gym workout apps and
wants to know everything that can be found about them. They are starting to build
a gym workout app of their own (the repository holds nothing yet), so they read
this as competitive and market research. They did not watch the research happen:
define terms, name sources, and say plainly what each number is.

The question the whole report answers:

> What does the gym workout app landscape on the Apple App Store and Google Play
> look like as of December 2026 — which apps exist and how they rank, who makes
> them, what they charge and earn, what they do, what users and reviewers say,
> and which trends and technologies are shaping them — and what does that mean
> for someone building a new gym workout app?

## 2. How the deliverables fit together

| Layer | Location | Role |
|---|---|---|
| Main report | `reports/Gym workout apps store research.md` | The synthesis: summary, the landscape, the competitors, the economics, the user voice, trends, implications |
| Five parts | `reports/parts/Part 1 … Part 5` | Deep dives, each 5,000-7,000 words, each readable on its own |
| Notes | `research_notes/Gym workout apps store research/01 … 25` | One file per research topic, with sources |
| Data | `research_data/Gym workout apps store research/` | Datasets, tables, review corpora, dossiers, scripts (see its README) |
| Figures | `reports/figures/` | Twelve charts with `captions.md` |

Scopes of the five parts (do not duplicate another part's ground; cross-refer):

1. **The store landscape in data** — notes 01, 02, 12, 13, 25. Charts, search
   rankings, size and structure of the app universe, leaders by ratings and
   installs, concentration, newcomers, cross-store registry, country differences,
   listing teardowns (in-app purchase price points, release cadence, privacy
   labels, data safety, permissions, the "similar apps" graph).
2. **Market, money and growth** — notes 03, 04, 09, 10. Market size, per-app
   revenue and download figures, subscription benchmarks, pricing and
   monetization models, paywalls, platform fees and regulation, the demand side
   (gym participation, the strength-training trend, consumer behaviour), ASO,
   acquisition costs, growth playbooks.
3. **The core competitors: trackers and AI planners** — notes 18, 19, 24, 14, 15.
   Profiles, the feature matrix, and what their users say in store reviews.
4. **Programs, mass-market publishers and adjacent players** — notes 20, 21, 22,
   23, 16, 17. Program, coaching and creator apps; mass-market publishers; gym
   chains and coaching platforms; niche, regional, open-source and wearable
   apps; and what their users say in store reviews.
5. **Companies, builders, technology and user voice** — notes 05, 11, 08, 06, 07.
   Ownership, funding, deals, shutdowns and legal matters; founder stories and
   build lessons; AI and technology; community discussion; expert rankings and
   store awards.

Each part starts with a short summary of that part and a "Key numbers" table,
keeps the most useful tables from its notes, and ends with its own source list.
A part does not write an executive summary for the whole project.

Figures: embed the relevant charts. From a file in `reports/parts/` the path is
`../figures/<file>.png`; from the main report it is `figures/<file>.png`. Read
`reports/figures/captions.md` for what each chart shows.

## 3. Evidence conventions

- Every figure carries what it is: **store-reported** (ratings, installs, chart
  ranks, prices on listings), **company-stated**, **third-party estimate** (name
  the estimator), or **inference** by the researchers. Keep those labels.
- All store data was collected on 11 December 2026. It is one day's snapshot.
- iOS rating counts are per country (US unless stated). Google Play ratings and
  installs are worldwide and lifetime. Never present them as like for like.
- iOS search rankings come from the iTunes Search API, which approximates but
  does not equal in-app search order. Google Play search returns at most 30
  results per query.
- iOS chart feeds stop at 100 positions. Google Play top-paid charts returned
  almost nothing.
- Segments (tracker, AI planner, programs and coaching, mass-market, and so on)
  and tiers are the researchers' classification. Rankings built on them are
  inference. Notes 01 and 02 classify 21 of 121 shared products differently;
  note 25's cross-store registry is the reconciled view, so use it for any
  cross-store ranking.
- Review analysis covers recent written reviews (about 116,700 across four
  segments), not each app's whole history. Written reviews skew more negative
  than star ratings. Theme shares come from keyword tagging and are floors.
- Reddit could not be read (it refuses fetching and is excluded from search).
  The community notes rest on Hacker News, Lemmy and Reddit comments republished
  on a vendor's site, which are vendor-selected. Say so wherever community
  evidence is used.
- Web search was a scarce shared budget, so some first-wave figures rest on
  search snippets. The notes flag them; keep the flag.
- Report complaints, allegations and legal actions as allegations, with their
  status.
- Where notes disagree, say so and give both figures with their sources rather
  than choosing silently.

## 4. Corrections that override individual notes

1. **FTC action against the Genesis Tech group.** Note 05 says no regulator
   action exists against the quiz-funnel publishers. That is wrong. The FTC filed
   a complaint on 2 June 2026 in the Northern District of California against the
   Genesis Tech enterprise and related entities, alleging violations of Section 5
   of the FTC Act and ROSCA; MadMuscles, Harna and Unimeal ("Amo Products",
   published by Amo Apps Limited) are among the named products. The allegations
   are unproven. Verified by the coordinator against the FTC press release:
   https://ftc.gov/news-events/news/press-releases/2026/06/ftc-sues-stop-sprawling-enterprise-operating-unlawful-subscription-schemes
   Note 21 has the details. MadMuscles' App Store listing was unavailable on
   11 December 2026; the reason was not found.
2. **Pro Gym Workout – AI Trainer** is published by FitCraft, not Leap Fitness
   (note 21).
3. **30 Day Fitness** is confirmed as a Bending Spoons app (note 21).
4. **App Store Awards 2026.** Announced 3 December 2026. The fitness-related
   winner is Bevel (Apple Watch App of the Year). No gym tracker won. Ladder was
   a 2025 finalist, not a 2026 winner.
5. **Later notes win on shared facts.** The second-wave notes (12-25) were
   written with the store datasets in hand and after the first-wave notes
   (03-11). Where a second-wave note corrects a first-wave note, prefer the
   second-wave note and mention the correction.

## 5. Style

- Write for a reader who will act on this. Lead with what is true and what it
  means; put method and caveats after.
- Plain, precise sentences. Define a term the first time it appears. Use one
  name per app throughout (the name most people use: "Hevy", "Strong",
  "Fitbod").
- Use tables for comparisons across apps. Keep prose for reasoning.
- Give units, currency and country for every price (US dollars and the US
  storefront unless stated; Australian and UK prices where the notes have them).
- Cite the note file for each claim and the original URL for key facts.

## 6. Cross-part consistency (for the main report)

The part writers found these differences between sources. Use the resolution
given, and name the other figure where it matters.

| Topic | Resolution |
|---|---|
| Hevy users | "More than 18 million" (company site, December 2026). The App Store listing text still says 15M+ and an October 2026 update said 17M. |
| Hevy team size | About 28 (note 18), not about 10 (note 05). |
| Chart ranks | Part 1's direct harvest of 11 December 2026 is canonical (for example Hevy #20 Google Play US grossing and #25 iOS US free; Strong #55 iOS US grossing). Note 03's ranks came from a third-party mirror. |
| Gym / strength apps in the US top-100 grossing | 20 (App Store) and 21 (Google Play) by the cross-store registry. Note 03 counted 15 and 17 from a third-party mirror with a narrower definition. |
| Price medians | The 240-listing App Store teardown (note 12) gives US monthly / annual medians of $9.49 / $39.99 for trackers, $14.99 / $79.99 for AI planners and $18.99 / $100.00 for program apps. Figure 9 is drawn from the 71-app pricing matrix (note 04) and shows $9.99 / $49.00, $15.49 / $79.99 and $18.49 / $109.99. Quote note 12 in text and say what Figure 9 is built from. |
| Lifetime plans among trackers | 10 of 43 (note 12, listings) against 8 of 15 (note 04, hand-picked sample). Different samples. |
| Future's coaching price | Sources give $129 to $399 a month (notes 05, 07, 20). Give the range. |
| Fitbod | Funding is $4.66M or $5.3M depending on source. Annual recurring revenue of $38M is company-stated (December 2025). |
| Gravl revenue | Founder-stated about $440K a month against a third-party estimate of about $100K a month. Show both. |
| Strava developer API | One source reports a paid tier, another that it is free for now. State both. |
| Classification | Freeletics and Arise are profiled as AI planners in Part 3 but classed as programs or mass-market in the registry. iOS tracker count is 1,492 (note 18) or 1,468 (registry). |
| Size of the catalogue | 4,985 gym / strength apps surfaced on the App Store and 489 on Google Play. Not comparable: search returns 200 results per query on one store and 30 on the other. |
| Program-app prices | Median $19.99 a month / $119.99 a year across 29 program apps (note 20); the pricing matrix behind Figure 9 gives $18.49 / $109.99. Program apps charge four to five times what Hevy or Strong charge ($119.99 against $23.99-29.99 a year); do not write "four to six times". |
| Mass-market share of gym search | 19.0% (App Store) and 24.3% (Google Play) of US top-10 slots on 41 gym keywords (note 21). Figure 3 counts 67 tracked keywords. Name the keyword set used. |
| Leap Fitness installs | 2.18 billion across 46 Google Play apps (notes 13 and 21). Note 05's 1.39 billion is superseded. |
| FTC case name | FTC v. GM UniverseApps and others (the Genesis Tech group), filed 2 June 2026; allegations unproven; BetterMe and Welltech are not named. |
| Ladder | 400,000 members (company-stated, April 2026; not stated as paid). iOS only. A 2025 App Store Awards finalist. Revenue figures quoted in podcasts are not company-stated. |
