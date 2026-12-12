/**
 * Runs the data layer in a real browser: real IndexedDB, real Blobs, real
 * localStorage. Unit tests cover the logic; this covers what a fake database
 * cannot (Blob storage, the generated exercise library as a lazy chunk,
 * persistence across a reload, and how long things take).
 *
 *   npm run dev -- --port 5192          (in another terminal)
 *   node e2e/data-layer.mjs
 *
 * It opens an empty page on the dev server (`e2e/data-harness.html`) and
 * imports the modules under `src/data` and `src/state` straight into it, so
 * it does not depend on any screen. The hooks are mounted in a React tree of
 * their own (`e2e/data-probe.tsx`) to check that each one resolves, that a
 * write reaches a mounted hook and that nothing re-renders without a reason.
 * The database of that origin is wiped at the start and again at the end.
 * Exits 1 when a check fails or the page logs an error.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5192
 */
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5192'
const HARNESS = `${BASE_URL}/e2e/data-harness.html`

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: true })
const page = await context.newPage()
page.setDefaultTimeout(60_000)

const problems = []
page.on('console', (message) => {
  if (message.type() === 'error') problems.push(`console.error: ${message.text()}`)
})
page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))

let failed = 0
function check(name, ok, detail = '') {
  if (!ok) failed += 1
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`)
}

/**
 * Make the data-layer modules available as `window.soma` in the page.
 *
 * On a cold dev server the first import makes Vite pre-bundle the
 * dependencies and reload the page, which fails the import in flight; one
 * retry gets past that.
 */
async function load(attempt = 1) {
  try {
    await importModules()
  } catch (error) {
    if (attempt >= 3) throw error
    await page.waitForTimeout(1500)
    await load(attempt + 1)
  }
}

async function importModules() {
  await page.goto(HARNESS)
  await page.evaluate(async () => {
    const [db, seed, repos, io, library, state, hooks] = await Promise.all([
      import('/src/data/db.ts'),
      import('/src/data/seed/index.ts'),
      import('/src/data/repos/index.ts'),
      import('/src/data/io/index.ts'),
      import('/src/data/library/index.ts'),
      import('/src/state/index.ts'),
      import('/src/data/hooks/index.ts'),
    ])
    window.soma = { ...db, ...seed, ...repos, ...io, ...library, ...state, ...hooks }
  })
}

await load()

// --- seed ----------------------------------------------------------------------
const seeded = await page.evaluate(async () => {
  const { clearAllData, seedDemoData, db } = window.soma
  await clearAllData()
  const started = performance.now()
  const summary = await seedDemoData()
  const ms = Math.round(performance.now() - started)
  const counts = {}
  for (const table of db.tables) counts[table.name] = await table.count()
  return { ms, summary, counts }
})
console.log(`seedDemoData: ${seeded.ms} ms`, JSON.stringify(seeded.counts))
check('seed writes every kind of record', ['workouts', 'records', 'routines', 'programs', 'bodyEntries', 'scans', 'photos', 'labReports', 'biomarkerResults', 'foods', 'mealEntries', 'waterEntries', 'supplements', 'checkins', 'cardioSessions', 'goals', 'settings'].every((t) => seeded.counts[t] > 0))
check('seed is quick enough to run on demand', seeded.ms < 15_000, `${seeded.ms} ms`)
check('about nine months of workouts', seeded.counts.workouts >= 130 && seeded.counts.workouts <= 170, String(seeded.counts.workouts))
check('ten scans', seeded.counts.scans === 10)

// --- library -------------------------------------------------------------------
const library = await page.evaluate(async () => {
  const { ensureLibrary, getLibrarySnapshot, searchExercises, matchExerciseByName, peekExercise } = window.soma
  await ensureLibrary()
  const snapshot = getLibrarySnapshot()
  const started = performance.now()
  const bench = searchExercises('bench press')
  const firstSearchMs = Math.round(performance.now() - started)
  const again = performance.now()
  for (const q of ['squ', 'squat', 'dumbbell curl', 'lat pull', 'cable chest', 'glutes']) searchExercises(q)
  const perQueryMs = (performance.now() - again) / 6
  return {
    source: snapshot.source,
    count: snapshot.all.length,
    custom: snapshot.all.filter((e) => e.isCustom).map((e) => e.name),
    bench: bench.slice(0, 3).map((e) => e.name),
    firstSearchMs,
    perQueryMs,
    matched: ['Bench Press (Barbell)', 'Barbell Back Squat', 'DB Bench Press', 'Pull-Ups', 'Lat Pulldown'].map((n) => matchExerciseByName(n)?.id),
    seedIdsResolve: ['barbell-bench-press', 'barbell-squat', 'barbell-deadlift', 'pull-up', 'plank'].every((id) => peekExercise(id) !== undefined),
  }
})
console.log('library:', JSON.stringify(library))
check('generated exercise library is loaded', library.source === 'generated' && library.count > 400, `${library.source}, ${library.count}`)
check('custom exercise from the demo data is merged in', library.custom.includes('Landmine Press'))
check('search finds the bench press first', /Bench Press/.test(library.bench[0] ?? ''), library.bench.join(' | '))
check('search is fast enough for typing', library.perQueryMs < 30, `${library.perQueryMs.toFixed(1)} ms per query, index built in ${library.firstSearchMs} ms`)
check('names from other apps match', library.matched.every(Boolean), library.matched.join(', '))
check('ids used by demo data and program templates exist', library.seedIdsResolve)

// --- records, history, blobs ---------------------------------------------------------
const derived = await page.evaluate(async () => {
  const { workoutsRepo, recordsRepo, programsRepo, db, settingsRepo, nutritionRepo } = window.soma
  const history = await workoutsRepo.exerciseHistory('barbell-bench-press')
  const bests = await recordsRepo.bests('barbell-bench-press')
  const flagged = (await workoutsRepo.list()).filter((w) => w.totals.prs > 0).length
  const next = await programsRepo.next()
  const photo = (await db.photos.toArray())[0]
  const url = URL.createObjectURL(photo.blob)
  const text = await (await fetch(url)).text()
  URL.revokeObjectURL(url)
  const settings = await settingsRepo.get()
  const yesterday = new Date(Date.now() - 86_400_000)
  const day = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`
  const nutrition = await nutritionRepo.day(day)
  return {
    sessions: history.length,
    e1rm: bests.e1rm?.value,
    flagged,
    nextRoutine: next?.routine?.name,
    photoIsBlob: photo.blob instanceof Blob,
    photoType: photo.blob.type,
    photoIsSvg: text.includes('<svg'),
    onboarded: settings.onboardedAt !== undefined,
    mealsYesterday: nutrition.entries.length,
    targets: nutrition.targets?.kcal,
  }
})
console.log('derived:', JSON.stringify(derived))
check('exercise history is there', derived.sessions > 25, String(derived.sessions))
check('records cache is built', derived.e1rm > 90)
check('record flags are stamped on workouts', derived.flagged > 20, String(derived.flagged))
check('running program resolves its next routine', Boolean(derived.nextRoutine), derived.nextRoutine)
check('photos are stored as real Blobs and can be shown', derived.photoIsBlob && derived.photoIsSvg, derived.photoType)
check('nutrition day assembles', derived.targets > 2000)

// --- hooks in a React tree -------------------------------------------------------
const hooks = await page.evaluate(async () => {
  const { bodyRepo, useActiveWorkout } = window.soma
  const probe = await import('/e2e/data-probe.tsx')
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const rendersDuring = async (ms) => {
    const before = probe.probeState().renders
    await sleep(ms)
    return probe.probeState().renders - before
  }

  const started = performance.now()
  probe.mountProbe()
  const stillLoading = await probe.probeLoaded()
  const loadMs = Math.round(performance.now() - started)
  await sleep(1000) // let late results arrive
  const rendersToLoad = probe.probeState().renders
  const idleRenders = await rendersDuring(2000)
  const values = probe.probeState().values

  // A write through a repository reaches a mounted hook.
  await bodyRepo.logWeight(123.4)
  let reactive = false
  for (let i = 0; i < 150 && !reactive; i++) {
    await sleep(20)
    reactive = probe.probeState().values.latestWeight === '123.4'
  }

  // With a workout running and a rest timer counting down, the clocks tick and nothing else does.
  await useActiveWorkout.getState().startProgramSession({ replace: true })
  const entry = useActiveWorkout.getState().workout.exercises[0]
  const set = entry.sets.find((s) => s.type !== 'warmup')
  useActiveWorkout.getState().completeSet(entry.id, set.id)
  await sleep(600)
  const tickingRenders = await rendersDuring(2000)
  const during = probe.probeState().values
  useActiveWorkout.getState().discard()
  await sleep(600)
  const after = probe.probeState().values
  const settledRenders = await rendersDuring(1500)
  probe.unmountProbe()
  return { stillLoading, loadMs, rendersToLoad, idleRenders, values, reactive, tickingRenders, during, after, settledRenders }
})
console.log(`hooks: loaded in ${hooks.loadMs} ms with ${hooks.rendersToLoad} renders`, JSON.stringify(hooks.values))
const rows = (name) => Number.parseInt(hooks.values[name] ?? '', 10)
check('every hook resolves in the browser', hooks.stillLoading.length === 0, hooks.stillLoading.join(', '))
check(
  'list hooks return the demo data',
  ['routines', 'folders', 'programs', 'workouts', 'workoutDays', 'history', 'records', 'recentRecords', 'bodyEntries', 'scans', 'photos', 'labReports', 'biomarkerResults', 'latestBiomarkers', 'dailyIntake', 'foods', 'recentFoods', 'targetsHistory', 'supplements', 'dailyWater', 'checkins', 'cardio', 'goals', 'exercises', 'exerciseMap', 'search'].every((name) => rows(name) > 0),
)
check(
  'single-row and insight hooks return values',
  ['activeProgram', 'nextProgramSession', 'latestWorkout', 'lastPerformance', 'bests', 'latestScan', 'nutritionDay', 'nutritionTargets', 'streak', 'recovery', 'readiness', 'exerciseMeta'].every((name) => hooks.values[name] === 'object') &&
    hooks.values.settingsLoaded === 'true' &&
    hooks.values.libraryReady === 'true' &&
    hooks.values.exercise === 'Bench Press (Barbell)' &&
    rows('weeklyVolume') === 12,
  `exercise ${hooks.values.exercise}, weeks ${hooks.values.weeklyVolume}`,
)
check('an idle screen does not re-render', hooks.idleRenders === 0, `${hooks.idleRenders} renders in 2 s`)
check('a repository write reaches a mounted hook', hooks.reactive)
check(
  'workout clocks tick at their own pace',
  hooks.during.workoutActive === 'true' && hooks.during.restActive === 'true' && hooks.during.completedSets === '1' && hooks.tickingRenders >= 4 && hooks.tickingRenders <= 30,
  `${hooks.tickingRenders} renders in 2 s, rest ${hooks.during.restRemainingSec} s left, elapsed ${hooks.during.elapsedSec} s`,
)
check(
  'discarding the workout stops the clocks',
  hooks.after.workoutActive === 'false' && hooks.after.restActive === 'false' && hooks.after.elapsedSec === '0' && hooks.settledRenders === 0,
  `${hooks.settledRenders} renders in 1.5 s`,
)

// --- backup --------------------------------------------------------------------
const backup = await page.evaluate(async () => {
  const { exportBackupBlob, parseBackup, restoreBackup, clearAllData, db } = window.soma
  const count = async () => {
    const out = {}
    for (const table of db.tables) if (table.name !== 'meta') out[table.name] = await table.count()
    return out
  }
  const before = await count()
  let started = performance.now()
  const blob = await exportBackupBlob()
  const exportMs = Math.round(performance.now() - started)
  const text = await blob.text()
  started = performance.now()
  const parsed = parseBackup(text)
  const parseMs = Math.round(performance.now() - started)
  if (!parsed.ok) return { ok: false, error: parsed.error, issues: parsed.issues.slice(0, 5) }
  await clearAllData()
  const emptied = (await count()).workouts
  started = performance.now()
  await restoreBackup(parsed.backup)
  const restoreMs = Math.round(performance.now() - started)
  const after = await count()
  const photo = (await db.photos.toArray())[0]
  return {
    ok: true,
    bytes: blob.size,
    exportMs,
    parseMs,
    restoreMs,
    emptied,
    same: JSON.stringify(before) === JSON.stringify(after),
    photoRestored: photo.blob instanceof Blob && (await photo.blob.text()).includes('<svg'),
  }
})
console.log('backup:', JSON.stringify(backup))
check('backup validates', backup.ok, backup.error ?? '')
check('clearAllData empties the database', backup.emptied === 0)
check('restore brings back every row', backup.same === true)
check('photos survive the round trip as Blobs', backup.photoRestored === true)
check('backup timings are acceptable', backup.exportMs < 10_000 && backup.restoreMs < 20_000, `export ${backup.exportMs} ms, parse ${backup.parseMs} ms, restore ${backup.restoreMs} ms, ${Math.round(backup.bytes / 1024)} KB`)

// --- CSV import ------------------------------------------------------------------
const imported = await page.evaluate(async () => {
  const { importWorkoutsCsv, exportWorkoutsCsv } = window.soma
  const csv = [
    'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE',
    '2020-01-06 18:00:00,"Old gym day",50m,"Bench Press (Barbell)",1,60,8,0,0,"","",',
    '2020-01-06 18:00:00,"Old gym day",50m,"Bench Press (Barbell)",2,60,7,0,0,"","",',
    '2020-01-06 18:00:00,"Old gym day",50m,"Atlas Stone Lift",1,50,3,0,0,"","",',
  ].join('\n')
  const first = await importWorkoutsCsv(csv)
  const second = await importWorkoutsCsv(csv)
  const out = await exportWorkoutsCsv({ range: { to: '2020-12-31' } })
  return { first, second, lines: out.split('\n').length }
})
console.log('import:', JSON.stringify(imported))
check('Strong CSV imports with a custom exercise and a routine', imported.first?.workouts === 1 && imported.first?.customExercises === 1 && imported.first?.routines === 1)
check('importing twice adds nothing', imported.second?.workouts === 0 && imported.second?.duplicates === 1)
check('CSV export has a row per set', imported.lines === 4, String(imported.lines))

// --- active workout survives a reload ------------------------------------------------
const started = await page.evaluate(async () => {
  const { useActiveWorkout, workoutsRepo } = window.soma
  const store = useActiveWorkout.getState()
  store.discard()
  const ok = await useActiveWorkout.getState().startProgramSession()
  const workout = useActiveWorkout.getState().workout
  const exercise = workout.exercises[0]
  const set = exercise.sets.find((s) => s.type !== 'warmup')
  useActiveWorkout.getState().completeSet(exercise.id, set.id)
  const after = useActiveWorkout.getState()
  return {
    ok,
    id: workout.id,
    name: workout.name,
    exercises: workout.exercises.length,
    target: set.target,
    reasons: exercise.suggestion?.reasons,
    done: after.workout.exercises[0].sets.find((s) => s.id === set.id).done,
    restSec: after.rest?.totalSec,
    before: await workoutsRepo.count(),
  }
})
console.log('active workout:', JSON.stringify(started))
check('program session starts with targets and reasons', started.ok && started.exercises > 3 && started.target?.weightKg > 0 && started.reasons?.length > 0)
check('completing a set starts the rest timer', started.done && started.restSec > 0, `${started.restSec} s`)

await load() // a full reload: memory is gone, localStorage is not
const resumed = await page.evaluate(async () => {
  const { useActiveWorkout, workoutsRepo, selectTotals } = window.soma
  const state = useActiveWorkout.getState()
  const totals = selectTotals(state)
  const id = state.workout?.id
  const result = await state.finish()
  return {
    id,
    doneSets: totals.sets,
    restStillRunning: state.rest !== null,
    finished: result.ok,
    workoutId: result.ok ? result.workoutId : undefined,
    after: await workoutsRepo.count(),
    cleared: useActiveWorkout.getState().workout === null,
  }
})
console.log('after reload:', JSON.stringify(resumed))
check('the workout in progress survives a reload', resumed.id === started.id && resumed.doneSets === 1)
check('the rest timer survives a reload', resumed.restStillRunning)
check('finish stores the workout and clears the store', resumed.finished && resumed.workoutId === started.id && resumed.after === started.before + 1 && resumed.cleared)

// --- clean up --------------------------------------------------------------------
const cleared = await page.evaluate(async () => {
  const { clearAllData, db } = window.soma
  await clearAllData()
  let rows = 0
  for (const table of db.tables) rows += await table.count()
  return { rows, keys: Object.keys(localStorage).filter((k) => k.startsWith('soma.')) }
})
check('clearAllData leaves nothing behind', cleared.rows === 0, `${cleared.rows} rows, localStorage ${JSON.stringify(cleared.keys)}`)

for (const problem of problems) console.log(problem)
check('no console errors', problems.length === 0, `${problems.length}`)

await browser.close()
console.log(failed === 0 ? '\nAll data-layer checks passed.' : `\n${failed} check(s) failed.`)
process.exit(failed === 0 ? 0 : 1)
