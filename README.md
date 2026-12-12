# SOMA

A personal training, body and health app for one person and one phone. It
logs workouts, plans the next session, reads body-composition scans and blood
tests, tracks recovery and nutrition, and shows all of it on one dark
instrument panel.

There are no accounts, no servers and no analytics. Everything is stored on
the device, and a backup file is the only copy that ever leaves it.

| Folder | What it is |
|---|---|
| [`app/`](app/) | The app: a local-first web app (React, TypeScript, Vite, IndexedDB) |
| [`mobile/`](mobile/) | The Android package that wraps it (Capacitor) |
| [`reports/`](reports/), [`research_notes/`](research_notes/), [`research_data/`](research_data/) | The market research on gym workout apps that came before the build |
| [`CLAUDE.md`](CLAUDE.md) | Project guide: architecture contract, design language, rules |

## What it does

**Train.** Routines in folders, four built-in programs, a library of 606
exercises (most with pictures, all with muscle maps), custom exercises, and a
next-up card that follows the program or learns the rotation from history.

**Log.** A set table built for one thumb: a number pad with plate hints,
previous sets as ghosts, warm-up ramps, supersets, RPE, a rest timer with
sound and vibration, a plate calculator, records flagged as they happen, and a
summary when the session ends. The weight for the next session is worked out
by a progression rule you can read in one sentence.

**Understand.** Volume, consistency, sets per muscle against the 10 to 20
band, strength levels, records, estimated one-rep max and plateaus per
exercise, monthly and weekly reports, full history with editing.

**Body.** Evolt 360 and DEXA reports are read straight from their PDFs:
composition, segmental lean and fat mass, visceral fat, bone density, with
every scan comparable to any other. Weight trend, tape measurements at 14
sites, progress photos.

**Health.** 81 blood markers with reference and optimal bands, read from a
pathology PDF or typed in. A daily check-in gives a readiness score with its
reasons, next to sleep, resting heart rate, HRV, muscle freshness and a cardio
log.

**Fuel.** A food diary with barcode lookup and Open Food Facts search,
saved meals, water, supplements, and targets that adapt to an expenditure
estimate measured from your own intake and weight trend.

**Tools.** One-rep-max, plates, warm-up, strength standards, RPE chart,
interval timer, stopwatch, body-fat estimate, energy and macros, unit
converter.

**Yours.** Import from Strong or Hevy, export everything as one JSON file or
workouts as CSV, restore on another device.

## Run it

```sh
cd app
npm ci
node scripts/build-exercise-library.mjs   # generates the exercise library, see below
npm run dev
```

`npm run build` makes the installable web app in `app/dist`.
[`mobile/README.md`](mobile/README.md) covers the Android package, and
`node scripts/build-preview.mjs` builds a self-contained preview that runs on
sample data.

More in [`app/README.md`](app/README.md).

## Exercise data

Exercise data by RepDB ([repdb.co](https://repdb.co)). The illustrations,
instructions and tips come from the RepDB exercise dataset, which is licensed
for use inside applications and not for republishing. That is why the
generated library and its images are not in this repository: the build script
creates them from a local copy of the dataset.

## Privacy

This repository is public and holds no personal data. Test fixtures are
invented. Health documents used to tune the importers were kept outside the
repository.

## Licences

No licence has been chosen for the app's own code. Third-party packages keep
their own licences, listed on the app's About screen.
