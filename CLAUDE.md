# SOMA — project guide

SOMA is a personal, all-in-one training, body and health app for one person on a
Google Pixel. It is a local-first web app (installable PWA, later wrapped as an
Android APK). There are no accounts, no servers and no analytics; all data lives
in IndexedDB on the device.

The repository also holds earlier market research (`reports/`, `research_notes/`,
`research_data/`). The app lives in `app/`.

## Hard rules

- **This repository is public.** Never commit personal data, health documents,
  uploaded reference images, or anything derived from them that identifies a
  person. Test fixtures must be synthetic.
- **No new dependencies.** Everything needed is installed. If something is truly
  missing, implement it or report it; do not run `npm install <pkg>`.
- **Library versions are recent** (React 19, react-router 8, Vite 8, TypeScript 7,
  Tailwind 4, motion 15, Dexie 4, vitest 5, three 0.187, pdfjs-dist 6). Read the
  package's own README and type definitions in `node_modules` before using an API
  from memory.
- **Stay in your lane.** Each folder has one owner (table below). Do not edit
  another owner's files. Changes to shared code (`src/ui`, `src/data`,
  `src/domain`, `src/app`) are additive only and must not change existing
  exports' behaviour.
- **Do not commit or push.** The coordinator commits.
- Target is Chrome on Android (Pixel). Modern CSS and web APIs are welcome, but
  every screen must also render in desktop Chromium, which the tests use.

## Commands (run inside `app/`)

- `npm run dev -- --port <your port>` — dev server (each worker uses its own port)
- `npm run typecheck` — TypeScript, whole project. You own errors in your folders;
  ignore errors in folders other workers are editing.
- `npm run test` — vitest unit tests (`src/**/*.test.ts`)
- Browser checks: plain Node scripts in `app/e2e/*.mjs` using the globally
  installed `playwright` (`import { chromium } from 'playwright'`; never install
  Playwright). Viewport 412x915, `deviceScaleFactor: 1` for your own review, touch
  enabled. Save screenshots outside the repo, under
  `/tmp/claude-0/s/464126820108/scratchpad/shots/<feature>/`.

## Structure and ownership

```
app/src/
  app/          shell: router, AppShell, bottom nav, providers          (foundation-ui)
  ui/           design system: tokens, primitives, charts kit, haptics  (foundation-ui)
  data/         Dexie db, types, repositories, hooks, import/export     (foundation-data)
  domain/       pure logic: progression, e1RM, volume, readiness, ...   (foundation-data)
  state/        zustand stores (active workout, ui)                     (foundation-data)
  features/
    today/      dashboard                                               (today)
    onboarding/ first-run flow                                          (today)
    train/      routines, folders, programs                             (train)
    exercises/  library, detail, ExercisePicker                         (train)
    workout/    active session logger, finish summary                   (workout)
    history/    past workouts list, calendar, workout detail            (stats)
    stats/      training analytics                                      (stats)
    body/       composition: scans, weight, measurements, photos        (body)
    vitals/     biomarkers, recovery check-ins, sleep, readiness        (vitals)
    fuel/       nutrition, water, supplements                           (fuel)
    tools/      calculators and timers                                  (settings)
    settings/   profile, preferences, data import/export, about         (settings)
app/public/media/   exercise media (generated; not hand-edited)
app/scripts/        data pipelines and build helpers
app/e2e/            browser check scripts
```

## Architecture contract

- **Routing.** react-router `createBrowserRouter` in `src/app/router.tsx`. Each
  feature exports `routes: RouteObject[]` from `src/features/<name>/routes.tsx`
  with lazy-loaded screens. Features link to each other by URL only, never by
  importing another feature's components. The one exception is
  `@/features/exercises/ExercisePicker` (see below).
- **Route map.** `/` today · `/train` (tabs: routines, programs, exercises) ·
  `/train/routine/:id` · `/train/routine/:id/edit` · `/train/program/:id` ·
  `/exercises/:id` · `/workout` (active session) · `/workout/summary/:id` ·
  `/history` · `/history/:id` · `/stats` · `/stats/muscles` ·
  `/stats/exercise/:id` · `/stats/records` · `/stats/reports` · `/body` ·
  `/body/scans` · `/body/scans/:id` · `/body/scans/:id/edit` ·
  `/body/scans/new` · `/body/scans/import` · `/body/scans/import/:draftId` ·
  `/body/scans/compare` · `/body/weight` · `/body/measurements` ·
  `/body/photos` · `/body/vitals` · `/body/vitals/:markerId` ·
  `/body/vitals/import` · `/body/recovery` · `/fuel` · `/fuel/add` ·
  `/fuel/targets` · `/fuel/trends` · `/tools` · `/tools/:tool` · `/settings` ·
  `/settings/:section` · `/settings/data/import/:source` · `/onboarding`.
- **Deep links.** `/workout?routine=<id>` · `?repeat=<workoutId>` ·
  `?program=next` · `?start=empty` (each asks before replacing a running
  workout) · `/train?tab=` · `/exercises/:id?tab=` ·
  `/stats/muscles?muscle=<MuscleId>` · `/fuel?day=` ·
  `/fuel/add?day=&meal=&scan=1&q=` · `/body/recovery?checkin` ·
  `/tools/plates?kg=` · `/tools/one-rep-max?kg=&reps=`.
- **Tabs.** Bottom navigation has five roots: Today `/`, Train `/train`, Stats
  `/stats`, Body `/body`, Fuel `/fuel`. Settings opens from the Today header.
  An active workout shows a persistent mini-bar above the nav on every screen.
- **Screens.** Tab roots render inside `AppShell`. Pushed screens use the
  `Screen` primitive (header, back, scroll area, safe areas). Bottom sheets use
  `Sheet` (vaul). Never build ad-hoc modals.
- **Data.** One Dexie database, `db`, in `src/data/db.ts`. Entity types live in
  `src/data/types/`. Features read through hooks in `src/data/hooks/` (live
  queries) and write through repositories in `src/data/repos/`. Logic that can
  be a pure function belongs in `src/domain/` with a unit test.
- **Storage units.** Store SI and convert at the edge: weight kg, length cm,
  energy kcal, volume ml, durations seconds. Instants are epoch milliseconds
  (`ts`); calendar days are local `YYYY-MM-DD` strings (`day`). IDs come from
  `newId()`. Built-in exercises use stable slug ids.
- **Settings and formatting.** `useSettings()` for preferences; `format*`
  helpers in `@/ui/format` for every number, weight, duration and date shown.
- **ExercisePicker.** `@/features/exercises/ExercisePicker` exports
  `<ExercisePicker open onOpenChange onPick multiple? />`, where `onPick`
  receives `Exercise[]`. Owned by `train`; used by `workout` and others.
- **Feedback.** `haptics.tap() / select() / success() / warning() / error()`
  from `@/ui/haptics` on every meaningful touch. Toasts via `toast` from
  `@/ui/toast`.

## Design language — "Obsidian HUD"

The reference taste is a dark instrument panel: true black, hairline borders,
one neon accent, numbers as the heroes, anatomical body visuals, and motion that
feels like precise machinery. Minimal, sleek, futuristic. Quiet until something
matters.

- **Colour.** Background true black `#000`. Surfaces step up in near-blacks
  (`#0B0C0E`, `#111315`, `#181B1E`, `#202428`). Hairlines are white at 7% and
  12%. Text: primary `#F4F5F2`, secondary `#A4A8A1`, tertiary `#6C706B`.
  The single accent is volt lime `#C8FF2E` (text on it is near-black). Data
  hues, used only to encode meaning: cyan `#5CE1E6` recovery and water, violet
  `#9B8CFF` sleep, amber `#FFB547` energy and nutrition, coral `#FF5A52` heart
  and alerts, mint `#3DFFA8` in-range and positive change. Never use a second
  decorative accent. Hero cards may carry a soft radial glow of the accent.
- **Type.** UI text Inter Variable with tabular numerals. Display numerals and
  big headings Barlow Condensed (500/600, tight tracking). Micro-labels,
  units, axis ticks and HUD annotations JetBrains Mono, uppercase, 10-11px,
  letter-spaced. Doto (dot-matrix) only for a few showpiece numbers.
- **Shape.** Radii 10 / 14 / 20 / 28, pills fully round. Cards have a 1px
  hairline and a faint inner top highlight, no drop shadows. Elevation is
  expressed by surface step and glow, not shadow.
- **Layout.** 4pt grid, 20px page gutters, 16-20px card padding, touch targets
  at least 48px, floating pill bottom nav with backdrop blur, safe-area insets
  respected. One primary action per screen, in lime.
- **Motion.** Springs for anything touched (stiffness about 420, damping about
  38), 160-240ms ease-out fades, 24ms list stagger, press scale 0.97, numbers
  roll with `@number-flow/react`. Sheets drag with the finger. Honour
  `prefers-reduced-motion`. Nothing loops without purpose.
- **Data viz.** Thin 1.5-2px lines, area fills fading to transparent, dotted
  grids, mono tick labels, one highlighted series in lime and the rest muted.
  Rings have round caps. Reference bands show "typical" or "target" ranges.
  Use the chart primitives in `@/ui/charts`; do not pull in a chart library.
- **Copy.** Short, exact, lower-key. Label what the control does. Mono
  eyebrows in caps (`READINESS`, `VOLUME · 7D`). No exclamation marks, no
  hype, no emoji.
- **States.** Every screen has designed empty, loading and error states. An
  empty state says what the screen is for and offers the first action.

## Definition of done for a feature

1. Typecheck is clean for the files you own; unit tests pass.
2. A browser script exercises the main flow at 412x915 and saves screenshots;
   you looked at them and fixed what was off (spacing, overflow, truncation,
   contrast, tap targets).
3. Works with an empty database and with the demo data set
   (`seedDemoData()` from `@/data/seed`).
4. No console errors. Lists of 500+ items stay smooth (virtualise).
5. Your hand-back lists what you built, what you verified, and what is left.

## Notes for feature workers

- Read `app/src/ui/README.md` and `app/src/data/README.md` before writing code.
  They are the API you build against.
- To start a workout from another feature, call the active-workout store action
  documented in the data README, then navigate to `/workout`.
- Exercise media are stills (a thumbnail and one or two frames), not animations.
  Exercises without media show the body map of their primary muscles.
- The About screen carries the credit "Exercise data by RepDB (repdb.co)".
- The built-in exercise library and its images are generated, not committed:
  `node scripts/build-exercise-library.mjs` (see `src/data/library/README.md`).
- Dev server ports: workout 5182, train 5183, stats 5184, body 5185, vitals 5186,
  fuel 5187, today 5188, settings 5189.
- Private reference documents used to tune importers live outside the
  repository. Never copy them, their text or any value from them into the
  repository, a fixture, a test or a hand-back. Fixtures use invented values.
