# SOMA — project guide

SOMA is a personal, all-in-one training, body and health app for one person on a
Google Pixel. It is a local-first web app: it installs from Chrome as a
standalone app, and the same build is wrapped as an Android package (`mobile/`).
There are no accounts, no servers and no analytics; all data lives in IndexedDB
on the device.

The repository also holds earlier market research (`reports/`, `research_notes/`,
`research_data/`). The app lives in `app/`.

## Hard rules

- **This repository is public.** Never commit personal data, health documents,
  uploaded reference images, or anything derived from them that identifies a
  person. Test fixtures must be synthetic: invented values, never values or text
  taken from a real report, even when a parser is being tuned on one.
- **No new dependencies without a reason that survives a second look.** What is
  installed covers charts (hand-drawn SVG, `d3-*` for maths), motion, sheets,
  drag and drop, PDF text, CSV, zip and WebGL (written directly; no 3D library is
  used). If something is truly missing, say so before adding it.
- **Library versions are recent** (React 19, react-router 8, Vite 8, TypeScript 7,
  Tailwind 4, motion 15, Dexie 4, vitest 5, pdfjs-dist 6). Read the package's own
  README and type definitions in `node_modules` before using an API from memory.
- **Layers.** A feature imports from `@/ui`, `@/data`, `@/domain` and `@/state`,
  never from another feature (the one exception is the exercise picker) and
  never from `@/app`. `@/ui` does not import `@/data`. A rule two features must
  agree on is a pure function in `@/domain` with a unit test, used by both.
- **The exercise library is licensed for use inside the app, not for
  republishing.** `src/data/library/exercises.json` and `public/media/ex/` are
  generated and git-ignored. Do not commit them or anything built from them.
- Target is Chrome on Android (Pixel). Modern CSS and web APIs are welcome, but
  every screen must also render in desktop Chromium, which the checks use.

## Commands (run inside `app/`)

- `npm run dev -- --port 5181` — dev server
- `npm run typecheck` · `npm run lint` · `npm run test` — TypeScript, oxlint,
  vitest (`src/**/*.test.ts`)
- `npm run build` — the installable web app, in `dist/`
- `node scripts/build-preview.mjs` — the self-contained preview, in `dist-preview/`
- `../mobile/build-apk.sh [debug|release]` — the Android package
- Browser checks: plain Node scripts in `app/e2e/*.mjs` on the globally installed
  Playwright, loaded with `createRequire(import.meta.url)('playwright')` (a bare
  import fails here; never install Playwright). Viewport 412x915,
  `deviceScaleFactor: 1`, touch. `BASE_URL` points at the dev server and `SHOTS`
  at a screenshot folder (default `e2e/.shots/<name>`, git-ignored). `preview.mjs`
  and `native.mjs` serve their own builds instead.

## Structure

```
app/src/
  app/          shell: router, AppShell, bottom nav, providers, Android wiring
  ui/           design system: tokens, primitives, charts kit, body visuals, haptics
  data/         Dexie db, types, repositories, hooks, import/export, demo data
  domain/       pure logic: progression, e1RM, volume, readiness, nutrition, ...
  state/        zustand stores (active workout, ui)
  features/
    today/      dashboard                      onboarding/  first-run flow
    train/      routines, folders, programs    exercises/   library, detail, ExercisePicker
    workout/    active logger, summary         history/     past workouts
    stats/      training analytics             body/        scans, weight, measurements, photos
    vitals/     biomarkers, recovery           fuel/        nutrition, water, supplements
    tools/      calculators and timers         settings/    profile, preferences, data, about
  preview/      start-up of the preview build
app/public/media/   exercise media (generated; not committed)
app/scripts/        exercise library pipeline, icons, body geometry, preview build
app/e2e/            browser check scripts
app/preview/        the preview's two pages
mobile/             Capacitor project that wraps app/dist-style output as an APK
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
- **Three builds, one source.** `vite build` is the web app with its service
  worker; `vite build --mode native` is what goes into the Android package (no
  service worker); `vite.preview.config.ts` is the preview (one script, in-memory
  history, sample data, runs in a sandboxed frame). Code that differs between
  them asks `isNative()` (`@/ui/native`) or `import.meta.env.VITE_SOMA_PREVIEW`.
- **Platform.** The web code never imports Capacitor. `@/ui/native` is the only
  file that talks to the injected bridge. Anything that leaves the app as a file
  goes through `saveBlob` / `openBlob` in `@/ui/files`. Android's Back gesture
  closes the top overlay through `@/ui/backClose` (`Sheet` and `Dialog` register
  themselves). The shell publishes platform facts for screens to read in
  `@/ui/platformStatus`. Shell wiring for the package (Back, the rest-over
  notification, the daily backup file) is in `@/app/native`.
- **Rules that screens share** live in `@/domain`: `dayTargets` (training-day
  and rest-day nutrition targets), `routineDuration` (one estimate of how long a
  routine takes), `setLabels` (how sets are named: "Set 3", "Warm-up 1"),
  `defaultWaterGoalMl` in `nutrition`. Do not re-derive these in a feature.
- **A scan is a weigh-in.** `scansRepo.add` records the scan's weight for its
  day when the day has none.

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
  hype, no emoji. The thing you log is a "workout", its template a "routine";
  a lighter one is tagged DELOAD. Units keep their case (wrap them in the
  `unit` class inside a caps label). Negative numbers use the minus sign
  (U+2212). One precision per column. A missing item reads "This <thing> is
  not here" with one neutral button back to its list.
- **Lime discipline.** Lime is one thing per screen: the primary action, or
  the one highlighted series. Selected and "on" states (switches, sliders,
  tabs, chips, days) are neutral off-white. A record is lime. A change is
  mint or coral only when its direction is good or bad against a goal or a
  reference; otherwise it is neutral.
- **States.** Every screen has designed empty, loading and error states. An
  empty state says what the screen is for and offers the first action.

## Definition of done for a change

1. `npm run typecheck`, `npm run lint` and `npm run test` are clean.
2. The area's browser check passes at 412x915 with no console errors, on demo
   data (`seedDemoData()` from `@/data/seed`) and on an empty database, and you
   looked at its screenshots (spacing, overflow, truncation, contrast, tap
   targets). `e2e/journey.mjs` passes when the change touches more than one area.
3. Lists of 500+ items stay smooth (virtualise).
4. What you report says what you built, what you verified, and what is left.

## Notes

- `app/src/ui/README.md` and `app/src/data/README.md` are the API the features
  are written against. Read them before writing code, and update them with it.
- To start a workout from another feature, call the active-workout store action
  documented in the data README, then navigate to `/workout`.
- Exercise media are stills (a thumbnail and one or two frames), not animations.
  Exercises without media show the body map of their primary muscles.
- The About screen carries the credit "Exercise data by RepDB (repdb.co)".
- The built-in exercise library and its images are generated, not committed:
  `node scripts/build-exercise-library.mjs` (see `src/data/library/README.md`).
- Nothing has been run on a real phone from this repository's checks: they use
  desktop Chromium at phone size, and `e2e/native.mjs` checks the Android
  package's web side against a stand-in for the native bridge.
- The Android package's id (`app.soma.personal`), its origin
  (`https://localhost`) and its signing key must not change once installed:
  the app's data is stored per package and per origin, and an update only
  installs over a copy signed with the same key. The key is not in this
  repository.
