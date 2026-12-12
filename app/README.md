# SOMA: the app

A local-first web app. It installs from Chrome as a standalone app, and the
same build is wrapped as an Android package in [`../mobile`](../mobile).
All data lives in IndexedDB on the device.

The architecture contract and the design language are in
[`../CLAUDE.md`](../CLAUDE.md). Two more documents are the API the features
are written against:

- [`src/ui/README.md`](src/ui/README.md): the design system (tokens,
  primitives, charts, body visuals, haptics, formatting)
- [`src/data/README.md`](src/data/README.md): the database, repositories,
  hooks, the active-workout store and the domain logic

## Commands

```sh
npm ci
node scripts/build-exercise-library.mjs   # once; needs a local copy of the RepDB dataset
npm run dev                               # dev server
npm run typecheck                         # TypeScript, whole project
npm run lint                              # oxlint
npm run test                              # unit tests (vitest)
npm run build                             # production build with service worker, in dist/
node scripts/build-preview.mjs            # self-contained preview on sample data, in dist-preview/
```

Without the generated exercise library the app still runs, on a short list of
staple exercises with no pictures. `src/data/library/README.md` describes the
pipeline.

## Layout

```
src/
  app/        shell: router, bottom navigation, providers, update prompt, Android wiring
  ui/         design system
  data/       Dexie database, types, repositories, hooks, import and export, demo data
  domain/     pure logic with unit tests: progression, e1RM, volume, readiness, nutrition
  state/      zustand stores: the active workout, UI state
  features/   one folder per area, each exporting its routes
  preview/    start-up of the preview build
e2e/          browser checks (plain Node scripts on Playwright)
scripts/      exercise library pipeline, icons, body geometry, preview build
preview/      host page of the preview build
```

Features link to each other by URL only. The one shared component is
`@/features/exercises/ExercisePicker`.

## Three builds from one source

| Build | Command | Notes |
|---|---|---|
| Web app | `npm run build` | Service worker precaches the shell; exercise pictures are cached in the background once installed |
| Android package | `../mobile/build-apk.sh` | No service worker; exports go to `Documents/SOMA/`; Back, rest notification and a daily backup file are wired in `src/app/native.ts` |
| Preview | `node scripts/build-preview.mjs` | Relative paths, in-memory history, sample data, runs inside a sandboxed frame |

The web code never imports Capacitor. `src/ui/native.ts` is the only file
that talks to the native bridge, and `src/ui/files.ts` is how anything leaves
the app as a file.

## Browser checks

Each script drives the real app at 412x915 with touch, on demo data and on an
empty database, and exits 1 when a check fails or the console logs an error.

```sh
npm run dev -- --port 5181
BASE_URL=http://127.0.0.1:5181 node e2e/workout.mjs
```

`today`, `workout`, `train`, `stats`, `body`, `vitals`, `fuel`, `settings`,
`tools`, `kit` (design system), `back` (Android's Back gesture on overlays)
and `journey` (one path across every area) run against the dev server.
`preview` serves the preview build inside a sandboxed frame, and `native`
serves the Android package's files with a stand-in for the native bridge that
records what the app asks of it (Back, file export, automatic backup, the
rest notification). Screenshots go to `e2e/.shots/` unless `SHOTS` says
otherwise.

## Hosting the web app

Any static host works. `wrangler.jsonc` and `public/_headers` are set up for a
Cloudflare Worker that serves `dist/` with single-page fallback:

```sh
npm run build
CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_API_TOKEN=... npx wrangler deploy
```

## Credits

Exercise data by RepDB ([repdb.co](https://repdb.co)). The full list of
libraries and licences is on the app's About screen
(`src/features/settings/about/credits.ts`).
