/**
 * Browser checks for the stats and history features.
 *
 *   npm run dev -- --port 5184          (in another terminal)
 *   node e2e/stats.mjs
 *
 * Runs four data sets through every screen of the two features at 412x915:
 * the demo data set, an empty database, a first week of training and a few
 * weeks of bodyweight work with no load to add up. For the
 * demo data it works the numbers out a second time with the domain functions
 * (`tonnageKg`, `dailyLoad`, `muscleSets`, `volumeStatus`, `weekStreak`,
 * `rateStrength`, `exerciseHistory`, `achievedRepMaxes`, `summarizeWorkout`)
 * and compares them with what the screens show, for every period, and checks
 * that a number shown on two screens is the same number. It then uses the
 * history as a person would: search, calendar, editing sets on the keypad,
 * adding and deleting a set, repeating a workout, saving it as a routine,
 * deleting it and undoing that.
 *
 * Every screen is also held to the formatting rules of these two features
 * (`formatting()`): a unit is never upper-cased by a caps label, a negative
 * number carries a minus sign and not a hyphen, a column of numbers has one
 * precision and is right-aligned in tabular numerals, and time is written in
 * hours and minutes. The height of the dashboard is printed, with data and
 * without.
 *
 * Screens carry their exact values as `data-stat` / `data-value` attributes,
 * so the comparison never parses formatted text. Exits 1 when a check fails
 * or one of these screens logs an error.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5184
 *   SHOTS     output folder, default e2e/.shots/stats
 *   DSF       device scale factor, default 1
 *   ONLY      comma-separated parts to run: demo, edit, empty, sparse (default all)
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5184'
const SHOTS = process.env.SHOTS ?? fileURLToPath(new URL('./.shots/stats', import.meta.url))
const DSF = Number(process.env.DSF ?? 1)
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : ['demo', 'edit', 'empty', 'sparse']
const VIEWPORT = { width: 412, height: 915 }
const PERIODS = [
  ['4w', '4 weeks'],
  ['7d', '7 days'],
  ['12w', '12 weeks'],
  ['1y', '1 year'],
  ['all', 'All time'],
]
const BENCH = 'barbell-bench-press'

mkdirSync(SHOTS, { recursive: true })

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: VIEWPORT,
  deviceScaleFactor: DSF,
  hasTouch: true,
  isMobile: true,
  colorScheme: 'dark',
  reducedMotion: 'no-preference',
})
const page = await context.newPage()
page.setDefaultTimeout(60_000)
const cdp = await context.newCDPSession(page)

// ── Bookkeeping ─────────────────────────────────────────────────────────────

const problems = []
const foreign = []
/** Errors count against this run only when they happen on a screen of these two features. */
const ours = () => /\/(stats|history)(\/|$|\?)|data-harness/.test(new URL(page.url()).pathname)
page.on('console', (message) => {
  if (message.type() !== 'error') return
  ;(ours() ? problems : foreign).push(`console.error on ${new URL(page.url()).pathname}: ${message.text()}`)
})
page.on('pageerror', (error) => {
  ;(ours() ? problems : foreign).push(`pageerror on ${new URL(page.url()).pathname}: ${error.message}`)
})

let passed = 0
function check(name, ok, detail = '') {
  if (ok) passed += 1
  else problems.push(`check failed: ${name}${detail ? ` (${detail})` : ''}`)
}
const near = (a, b, tolerance = 1e-6) => Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(a), Math.abs(b))
function same(name, actual, expected, tolerance) {
  check(name, typeof actual === 'number' && typeof expected === 'number' ? near(actual, expected, tolerance) : actual === expected, `screen ${actual}, domain ${expected}`)
}

const saved = []
async function shot(name) {
  const file = path.join(SHOTS, `${name}.png`)
  await page.screenshot({ path: file })
  saved.push(file)
}
/** The whole screen, not just the first viewport: grow the viewport to the scroll height, capture, restore. */
async function shotFull(name) {
  const height = await page.evaluate(() => {
    const body = document.querySelector('.screen-body')
    return body ? Math.ceil(body.scrollHeight + body.getBoundingClientRect().top + 8) : 915
  })
  await page.setViewportSize({ width: VIEWPORT.width, height: Math.min(Math.max(height, VIEWPORT.height), 16000) })
  await page.waitForTimeout(900)
  await shot(name)
  await page.setViewportSize(VIEWPORT)
  await page.waitForTimeout(250)
}

async function open(route, settle = 1300) {
  await page.goto(BASE_URL + route, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  // Entrance animations, chart draw-ins and rolling numbers.
  await page.waitForTimeout(settle)
}

/** A finger dragging from one point to another. Leaves the finger down; call `lift()` to end. */
async function drag(x0, y0, x1, y1, steps = 12) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] })
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t }] })
    await page.waitForTimeout(16)
  }
}
const lift = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })

/** Toasts drop in over the header; take them away before reaching for something under them. */
async function clearToasts() {
  await page.evaluate(async () => (await import('/src/ui/toast.ts')).toast.dismiss())
  await page.waitForTimeout(450)
}

/** Exact value behind a headline number. */
async function stat(name, scope = page) {
  const value = await scope.locator(`[data-stat="${name}"]`).first().getAttribute('data-value')
  return Number(value)
}
const attr = async (selector, name) => page.locator(selector).first().getAttribute(name)

/** What every screen must satisfy whatever the data: no broken numbers, nothing wider than the screen. */
async function sane(name) {
  const result = await page.evaluate(() => {
    const text = document.body.innerText
    const body = document.querySelector('.screen-body')
    return {
      broken: /\bNaN\b|Infinity|\bundefined\b|\[object /.exec(text)?.[0] ?? null,
      overflow: body ? body.scrollWidth - body.clientWidth : 0,
      page: document.documentElement.scrollWidth - window.innerWidth,
    }
  })
  check(`${name}: no broken numbers`, result.broken === null, String(result.broken))
  check(`${name}: nothing wider than the screen`, result.overflow <= 1 && result.page <= 1, `body +${result.overflow}px, page +${result.page}px`)
}

/**
 * What the formatting rules find wrong on the screen that is showing. Runs in
 * the page. Text for screen readers only (`.sr-only`) is left out: it is never
 * seen, so it has no case, column or typeface to get wrong.
 */
function formatProbe() {
  const seen = (el) => {
    if (el.closest('.sr-only')) return false
    const box = el.getBoundingClientRect()
    return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden'
  }
  const texts = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent.trim()
    if (text && node.parentElement && seen(node.parentElement)) texts.push({ text, el: node.parentElement })
  }
  const where = (el) => `${el.tagName.toLowerCase()}.${String(el.getAttribute('class') ?? '').split(' ').slice(0, 3).join('.')}`

  // A unit straight after a number: kg, lb, km, min, h, s, ... as a whole word, in its own case.
  const UNIT = /\d\s?(kg|lb|km|mi|kcal|kJ|ml|cm|min|sec|pts?|wk|h|m|s|g|L)(?![A-Za-z])/
  const upperCased = texts
    .filter(({ text, el }) => getComputedStyle(el).textTransform === 'uppercase' && UNIT.test(text))
    .map(({ text, el }) => `"${text}" in ${where(el)}`)

  // A hyphen where a minus sign belongs: at the start, or after a space or a separator, straight before a digit.
  const hyphens = texts.filter(({ text }) => /(^|[\s(·:×])-\d/.test(text)).map(({ text, el }) => `"${text}" in ${where(el)}`)

  // Decimal hours ("11.8 h") and the squeezed style ("5h 15m", "46m", "1m 20s").
  const durations = texts
    .filter(({ text }) => /\d\.\d+\s?h(?![A-Za-z])/.test(text) || /(^|[^\w.])\d+[hms](?![A-Za-z0-9])/.test(text))
    .map(({ text, el }) => `"${text}" in ${where(el)}`)

  // Columns: cells marked `data-col` share a precision, a right edge and tabular numerals.
  const decimalsOf = (text) => {
    const number = /\d[\d,]*(\.\d+)?/.exec(text)
    return number ? (number[1] ?? '.').length - 1 : null
  }
  const groups = (attribute) => {
    const map = new Map()
    for (const el of document.querySelectorAll(`[${attribute}]`)) {
      if (!seen(el)) continue
      const key = el.getAttribute(attribute)
      map.set(key, [...(map.get(key) ?? []), el])
    }
    return map
  }
  const columns = []
  let cells = 0
  for (const [name, list] of groups('data-col')) {
    cells += list.length
    const decimals = new Set(list.map((el) => decimalsOf(el.textContent)).filter((d) => d !== null))
    if (decimals.size > 1) columns.push(`${name}: mixed decimals (${list.map((el) => el.textContent.trim()).slice(0, 6).join(', ')})`)
    const rights = list.map((el) => el.getBoundingClientRect().right)
    if (Math.max(...rights) - Math.min(...rights) > 1) columns.push(`${name}: not right-aligned (${Math.round(Math.min(...rights))} to ${Math.round(Math.max(...rights))}px)`)
    if (list.some((el) => !getComputedStyle(el).fontVariantNumeric.includes('tabular-nums'))) columns.push(`${name}: not in tabular numerals`)
  }
  // A row of numbers side by side (`data-series`) shares a precision too.
  for (const [name, list] of groups('data-series')) {
    cells += list.length
    const decimals = new Set(list.map((el) => decimalsOf(el.textContent)).filter((d) => d !== null))
    if (decimals.size > 1) columns.push(`${name}: mixed decimals (${list.map((el) => el.textContent.trim()).join(', ')})`)
  }
  return { upperCased, hyphens, durations, columns, cells }
}

/** The formatting rules, checked on the screen that is showing. Returns the number of column cells it looked at. */
async function formatting(name) {
  const found = await page.evaluate(formatProbe)
  check(`${name}: no unit is upper-cased by a caps label`, found.upperCased.length === 0, found.upperCased.slice(0, 4).join(' | '))
  check(`${name}: negative numbers carry a minus sign, not a hyphen`, found.hyphens.length === 0, found.hyphens.slice(0, 4).join(' | '))
  check(`${name}: time is written in hours and minutes`, found.durations.length === 0, found.durations.slice(0, 4).join(' | '))
  check(`${name}: each column of numbers has one precision, right-aligned in tabular numerals`, found.columns.length === 0, found.columns.slice(0, 4).join(' | '))
  return found.cells
}

/** Height of the screen that is showing, as a full-height screenshot of it comes out. */
const screenHeight = () =>
  page.evaluate(() => {
    const body = document.querySelector('.screen-body')
    return body ? Math.ceil(body.scrollHeight + body.getBoundingClientRect().top + 8) : 0
  })

/** A point inside a muscle of the body map, in viewport coordinates. */
async function musclePoint(block, muscle) {
  return page.evaluate(
    ({ block, muscle }) => {
      const group = document.querySelector(`${block} g[aria-label^="${muscle}"]`)
      if (!group) return null
      group.scrollIntoView({ block: 'center' })
      const plate = group.querySelector('path')
      const bounds = plate.getBBox()
      const p = plate.ownerSVGElement.createSVGPoint()
      for (let k = 0; k < 80; k++) {
        p.x = bounds.x + bounds.width * (0.25 + 0.5 * Math.random())
        p.y = bounds.y + bounds.height * (0.25 + 0.5 * Math.random())
        if (plate.isPointInFill(p)) break
      }
      const onScreen = p.matrixTransform(plate.getScreenCTM())
      return { x: onScreen.x, y: onScreen.y }
    },
    { block, muscle },
  )
}

// ── The data layer, in the page ─────────────────────────────────────────────

/**
 * Make the data layer and the domain functions available as `window.soma` in
 * whatever page is open. On a cold dev server the first import makes Vite
 * pre-bundle dependencies and reload, which fails the import in flight; a
 * retry gets past that.
 */
async function modules(attempt = 1) {
  try {
    await page.evaluate(async () => {
      if (window.soma) return
      const loaded = await Promise.all([
        import('/src/data/db.ts'),
        import('/src/data/seed/index.ts'),
        import('/src/data/repos/index.ts'),
        import('/src/data/library/index.ts'),
        import('/src/data/types/index.ts'),
        import('/src/domain/index.ts'),
        import('/src/domain/trainingStats.ts'),
        import('/src/state/index.ts'),
      ])
      window.soma = Object.assign({}, ...loaded)
    })
  } catch (error) {
    if (attempt >= 4) throw error
    await page.waitForTimeout(2000)
    await page.goto(`${BASE_URL}/e2e/data-harness.html`)
    await modules(attempt + 1)
  }
}

async function harness() {
  await page.goto(`${BASE_URL}/e2e/data-harness.html`)
  await modules()
}

/** Run a function against `window.soma` in the open page. */
async function soma(fn, arg) {
  await modules()
  return page.evaluate(fn, arg)
}

/** Three sessions in the last six days: what the app looks like after a first week. */
async function seedFirstWeek() {
  await soma(async () => {
    const s = window.soma
    await s.clearAllData()
    await s.settingsRepo.completeOnboarding()
    await s.ensureLibrary()
    let n = 0
    const set = (weightKg, reps, extra = {}) => ({ id: `s${n++}`, type: 'normal', weightKg, reps, done: true, ...extra })
    const hold = (durationSec) => ({ id: `s${n++}`, type: 'normal', durationSec, done: true })
    const reps = (count) => ({ id: `s${n++}`, type: 'normal', reps: count, done: true })
    const log = async (name, daysAgo, exercises) => {
      const startedAt = s.dayAt(s.addDays(s.toDay(), -daysAgo), 18, 5)
      await s.workoutsRepo.saveFinished({
        name,
        startedAt,
        endedAt: startedAt + 52 * 60_000,
        exercises: exercises.map(([exerciseId, sets]) => ({ id: `e${n++}`, exerciseId, sets })),
      })
    }
    await log('Upper A', 5, [
      ['barbell-bench-press', [set(40, 8, { type: 'warmup' }), set(60, 8), set(60, 8), set(60, 7)]],
      ['barbell-bent-over-row', [set(50, 10), set(50, 10), set(50, 9)]],
      ['dumbbell-lateral-raise', [set(8, 12), set(8, 12)]],
    ])
    await log('Lower A', 3, [
      ['barbell-squat', [set(60, 5, { type: 'warmup' }), set(80, 6), set(80, 6), set(80, 5)]],
      ['machine-leg-press', [set(120, 10), set(120, 10)]],
      ['plank', [hold(45)]],
    ])
    await log('Upper A', 1, [
      ['barbell-bench-press', [set(40, 8, { type: 'warmup' }), set(62.5, 8), set(62.5, 7), set(62.5, 6)]],
      ['barbell-bent-over-row', [set(52.5, 10), set(52.5, 9), set(52.5, 9)]],
      ['pull-up', [reps(6), reps(5)]],
    ])
  })
}

/** Everything the screens should show, worked out with the domain functions. */
async function expectations() {
  return soma(async (bench) => {
    const s = window.soma
    await s.ensureLibrary()
    const index = s.getLibrarySnapshot().byId
    const workouts = await s.workoutsRepo.list()
    const settings = await s.settingsRepo.get()
    const records = await s.recordsRepo.all()
    const today = s.toDay()
    const firstDay = workouts.reduce((min, w) => (min === undefined || w.day < min ? w.day : min), undefined)
    const sum = (list, pick) => list.reduce((total, item) => total + pick(item), 0)
    const totals = (list) => ({
      workouts: list.length,
      volumeKg: s.tonnageKg(list),
      sets: sum([...s.dailyLoad(list).values()], (v) => v),
      durationSec: sum(list, (w) => w.durationSec),
      prs: sum(list, (w) => w.totals.prs),
      days: new Set(list.map((w) => w.day)).size,
    })
    const between = (from, to) => workouts.filter((w) => w.day >= from && w.day <= to)

    const periods = {}
    for (const period of s.STATS_PERIODS) {
      const window = s.statsWindow(period, today, firstDay)
      const list = between(window.range.from, window.range.to)
      const sets = s.muscleSets(list, index)
      const muscles = Object.fromEntries(
        s.MUSCLE_IDS.map((m) => {
          const weekly = s.round(sets[m] / window.weeks, 1)
          return [m, { sets: sets[m], weekly, status: s.volumeStatus(weekly) }]
        }),
      )
      // The dashboard names the five trained muscles furthest under the band, lowest first; the lowest of all when none is under it.
      const lowestFirst = s.MUSCLE_IDS.filter((m) => muscles[m].sets > 0).sort((a, b) => muscles[a].weekly - muscles[b].weekly)
      const under = lowestFirst.filter((m) => muscles[m].status === 'low')
      periods[period] = {
        ...totals(list),
        from: window.range.from,
        to: window.range.to,
        bars: window.buckets.length,
        muscles,
        underBand: (under.length > 0 ? under : lowestFirst).slice(0, 5),
        shares: Object.fromEntries(s.groupBalance(sets).map((g) => [g.group, g.share])),
      }
    }

    const days = workouts.map((w) => w.day)
    const streakOptions = { target: settings.profile.trainingDaysPerWeek, weekStartsOn: settings.weekStartsOn }
    const streak = s.weekStreak(days, streakOptions)
    const consistency = s.consistency(days, streakOptions)

    // Strength: the best estimated 1RM on record for each lift with a standard.
    const bodyweightKg = await s.bodyRepo.latestWeight()
    const lifts = {}
    for (const record of records) {
      if (record.type !== 'e1rm') continue
      const exercise = index.get(record.exerciseId)
      const lift = exercise ? s.standardLiftFor(exercise) : undefined
      if (lift && (!lifts[lift] || record.value > lifts[lift])) lifts[lift] = record.value
    }
    const ratings = settings.profile.sex && bodyweightKg
      ? Object.entries(lifts).map(([lift, oneRmKg]) => s.rateStrength({ lift, sex: settings.profile.sex, bodyweightKg, oneRmKg }))
      : []
    const strength = {
      lifts: Object.fromEntries(ratings.map((r) => [r.lift, { e1rm: r.oneRmKg, score: r.score, level: r.level }])),
      overall: s.overallStrength(ratings)?.score ?? 0,
    }

    // One exercise.
    const history = s.exerciseHistory(workouts, bench, { tracking: 'weight_reps' })
    const working = history.flatMap((entry) => entry.sets.filter(s.isWorkingSet))
    const benchExercise = index.get(bench)
    const exercise = {
      name: benchExercise.name,
      eyebrow: `${s.MUSCLES[benchExercise.primary[0]].name} · ${s.EQUIPMENT[benchExercise.equipment].name}`,
      sessions: history.length,
      sessions12w: history.filter((entry) => entry.day >= s.addDays(today, -83)).length,
      bestE1rm: Math.max(0, ...history.filter((e) => !e.deload).map((entry) => entry.bestE1rmKg)),
      repMaxes: Object.fromEntries(s.achievedRepMaxes(working)),
      recordE1rm: records.find((r) => r.exerciseId === bench && r.type === 'e1rm')?.value ?? 0,
    }

    // Records.
    const withRecords = [...new Set(records.map((r) => r.exerciseId))]
    const nameOf = (id) => (index.get(id)?.name ?? '').toLowerCase()
    const recordsInfo = {
      exercises: withRecords.length,
      events: sum(workouts, (w) => w.totals.prs),
      legs: withRecords.filter((id) => index.get(id)?.primary.some((m) => s.MUSCLES[m].group === 'legs')).length,
      bench: withRecords.filter((id) => nameOf(id).includes('bench')).length,
      latestMonth: (() => {
        const withPrs = workouts.filter((w) => w.totals.prs > 0)
        const month = withPrs[0]?.day.slice(0, 7)
        return { month, count: sum(withPrs.filter((w) => w.day.slice(0, 7) === month), (w) => w.totals.prs) }
      })(),
    }

    // Reports: calendar months and weeks.
    const month = { from: s.startOfMonth(today), to: s.endOfMonth(today) }
    const lastMonth = { from: s.startOfMonth(s.addMonths(month.from, -1)), to: s.endOfMonth(s.addMonths(month.from, -1)) }
    const week = { from: s.startOfWeek(today, settings.weekStartsOn), to: s.endOfWeek(today, settings.weekStartsOn) }
    const lastWeek = { from: s.addDays(week.from, -7), to: s.addDays(week.from, -1) }
    const reports = {
      month: {
        ...month,
        ...totals(between(month.from, month.to)),
        shares: Object.fromEntries(s.groupBalance(s.muscleSets(between(month.from, month.to), index)).map((g) => [g.group, g.share])),
      },
      lastMonth: { ...lastMonth, ...totals(between(lastMonth.from, lastMonth.to)) },
      week: { ...week, ...totals(between(week.from, week.to)) },
      lastWeek: { ...lastWeek, ...totals(between(lastWeek.from, lastWeek.to)) },
    }

    // History.
    const months = new Map()
    for (const w of workouts) {
      const key = w.day.slice(0, 7)
      const row = months.get(key) ?? { workouts: 0, volumeKg: 0 }
      row.workouts += 1
      row.volumeKg += w.totals.volumeKg
      months.set(key, row)
    }
    const matching = (text) =>
      workouts.filter((w) => w.name.toLowerCase().includes(text) || w.exerciseIds.some((id) => nameOf(id).includes(text))).length
    const withRecordsAndMore = workouts.find((w) => w.totals.prs >= 2 && w.exercises.length >= 4) ?? workouts[0]
    const historyInfo = {
      count: workouts.length,
      months: Object.fromEntries(months),
      newest: workouts[0] ? { id: workouts[0].id, day: workouts[0].day, volumeKg: workouts[0].totals.volumeKg, month: workouts[0].day.slice(0, 7) } : null,
      oldestId: workouts.at(-1)?.id,
      squat: matching('squat'),
      lowerB: workouts.filter((w) => w.name.toLowerCase().includes('lower b')).length,
      detailId: withRecordsAndMore?.id,
    }

    return { today, periods, streak, consistency: consistency.score, strength, exercise, records: recordsInfo, reports, history: historyInfo, units: settings.units }
  }, BENCH)
}

/**
 * The screen for something that is no longer there: it says so, gives one
 * reason in a sentence, and offers one way back to the list the thing belongs
 * to, on a button that is not the lime primary.
 */
async function missing(thing, label, href) {
  const body = (await page.locator('.screen-body p').first().innerText()).trim()
  check(`missing ${thing}: one sentence says why`, body.length > 20 && (body.match(/[.!?](\s|$)/g) ?? []).length === 1, body)
  const actions = page.locator('.screen-body a[href], .screen-body button')
  check(`missing ${thing}: one way back, to the list it belongs to`, (await actions.count()) === 1 && (await actions.first().innerText()) === label && (await actions.first().getAttribute('href')) === href, `${await actions.count()} actions`)
  const lime = await actions.first().evaluate((el) => {
    const probe = document.createElement('span')
    probe.style.color = getComputedStyle(document.documentElement).getPropertyValue('--color-accent')
    document.body.append(probe)
    const accent = getComputedStyle(probe).color
    probe.remove()
    return getComputedStyle(el).backgroundColor === accent
  })
  check(`missing ${thing}: the button is neutral, not lime`, !lime)
  await sane(`missing ${thing}`)
  await shot(`missing-${thing}`)
}

// ── Screens ─────────────────────────────────────────────────────────────────

async function pickPeriod(name, code) {
  await page.getByRole('radio', { name, exact: true }).tap()
  await page.waitForSelector(`[data-period="${code}"]`)
  await page.waitForTimeout(1000)
}

async function demoRun() {
  await harness()
  await soma(async () => {
    await window.soma.clearAllData()
    await window.soma.seedDemoData()
  })
  const x = await expectations()
  console.log(`demo data: ${x.history.count} workouts, ${x.records.events} records, today ${x.today}`)

  // ── /stats, every period ──────────────────────────────────────────────────
  await open('/stats')
  await page.waitForSelector('[data-screen="stats"]')
  const seen = {}
  const heights = {}
  for (const [code, name] of PERIODS) {
    if (code !== '4w') await pickPeriod(name, code)
    const want = x.periods[code]
    const label = `stats ${code}`
    seen[code] = { volume: await stat('volume'), records: await stat('records') }
    same(`${label}: volume is tonnageKg() of the period`, await stat('volume'), want.volumeKg)
    same(`${label}: workouts`, await stat('workouts'), want.workouts)
    same(`${label}: sets is the sum of dailyLoad()`, await stat('sets'), want.sets)
    same(`${label}: time`, await stat('time'), want.durationSec)
    same(`${label}: records is the sum of totals.prs`, await stat('records'), want.prs)
    same(`${label}: bars add up to the headline volume`, await stat('bars-total'), want.volumeKg, 1e-9)

    // Muscles: the five furthest under the band, lowest first, and the count of muscles by standing.
    const rows = await page.$$eval('[data-block="muscles"] [data-muscle]', (nodes) =>
      nodes.map((node) => ({ muscle: node.dataset.muscle, weekly: Number(node.dataset.value), status: node.dataset.status })),
    )
    check(
      `${label}: the muscles named are the five furthest under the band, lowest first`,
      rows.map((row) => row.muscle).join() === want.underBand.join(),
      `${rows.map((row) => row.muscle).join()} against ${want.underBand.join()}`,
    )
    check(
      `${label}: their weekly sets and band status match muscleSets() and volumeStatus()`,
      rows.every((row) => near(row.weekly, want.muscles[row.muscle].weekly) && row.status === want.muscles[row.muscle].status),
      JSON.stringify(rows.find((row) => !near(row.weekly, want.muscles[row.muscle].weekly) || row.status !== want.muscles[row.muscle].status)),
    )
    for (const status of ['in_range', 'low', 'high']) {
      const shown = want.workouts === 0 ? 0 : Number(await attr(`[data-block="muscles"] [data-band-count="${status}"]`, 'data-value'))
      same(`${label}: muscles ${status}`, shown, Object.values(want.muscles).filter((m) => m.status === status).length)
    }
    await sane(label)
    await formatting(label)
    await shot(`demo-stats-${code}`)
    await shotFull(`demo-stats-${code}-full`)
    heights[code] = await screenHeight()
  }
  console.log(`dashboard height with demo data: ${PERIODS.map(([code]) => `${code} ${heights[code]}px`).join(', ')}`)
  // Before the polish pass the dashboard was 4,616 px of equal cards. It is held to under 2,800 px, about three screens.
  check('stats: the dashboard stays under 2,800 px at every period', Object.values(heights).every((h) => h > 0 && h < 2800), JSON.stringify(heights))
  check(
    'stats: one headline card, then five blocks, each under one label',
    (await page.locator('[data-screen="stats"] > [data-block="headline"]').count()) === 1 && (await page.locator('[data-screen="stats"] > section').count()) === 5,
    `${await page.locator('[data-screen="stats"] > section').count()} sections`,
  )
  check('stats: the periods nest (7d <= 4w <= 12w <= 1y <= all)', seen['7d'].volume <= seen['4w'].volume && seen['4w'].volume <= seen['12w'].volume && seen['12w'].volume <= seen['1y'].volume && seen['1y'].volume <= seen.all.volume)

  // Period-independent blocks.
  same('stats: streak is weekStreak()', await stat('streak'), x.streak.current)
  same('stats: longest streak', await stat('longest-streak'), x.streak.longest)
  same('stats: sessions this week', await stat('this-week'), x.streak.thisWeek)
  same('stats: consistency score', await stat('consistency'), x.consistency)
  same('stats: strength score is overallStrength()', await stat('strength-score'), x.strength.overall)
  for (const [lift, want] of Object.entries(x.strength.lifts)) {
    same(`stats: ${lift} e1RM is the record`, Number(await attr(`[data-lift="${lift}"]`, 'data-e1rm')), want.e1rm)
    same(`stats: ${lift} score is rateStrength()`, Number(await attr(`[data-lift="${lift}"]`, 'data-score')), want.score)
  }
  check('stats: estimates are labelled', (await page.locator('[data-block="strength"]').innerText()).includes('Estimate'))

  // The bars follow the metric switch.
  await pickPeriod('4 weeks', '4w')
  await page.getByRole('radio', { name: 'Sets', exact: true }).tap()
  await page.waitForSelector('[data-stat="bars-total"][data-metric="sets"]')
  same('stats: bars in sets add up to the headline sets', await stat('bars-total'), x.periods['4w'].sets)
  await page.waitForTimeout(900)
  await shot('demo-stats-bars-sets')
  await page.getByRole('radio', { name: 'Volume', exact: true }).tap()

  // Scrubbing a chart reads a bar.
  const bars = page.locator('[data-block="volume-bars"] [role="group"]')
  await bars.scrollIntoViewIfNeeded()
  let box = await bars.boundingBox()
  await drag(box.x + 90, box.y + 100, box.x + 220, box.y + 104, 8)
  await page.waitForTimeout(150)
  check('stats: scrubbing the bars shows a readout', (await page.locator('[data-block="volume-bars"] [role="status"]').count()) > 0)
  await lift()

  // Lime is the newest bar of the headline card and the lit body: nothing else on the dashboard is drawn in the accent.
  const lime = await page.evaluate(() => {
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim().toLowerCase()
    const probe = document.createElement('span')
    probe.style.color = accent
    document.body.append(probe)
    const rgb = getComputedStyle(probe).color
    probe.remove()
    const blocks = new Set()
    for (const el of document.querySelectorAll('[data-screen="stats"] *')) {
      const style = getComputedStyle(el)
      const box = el.getBoundingClientRect()
      if (box.width === 0 || box.height === 0) continue
      const painted = [style.backgroundColor, style.fill, style.stroke, style.color, style.borderTopColor].includes(rgb)
      const owned = el.closest('svg') ? [style.fill, style.stroke].includes(rgb) : painted && (style.backgroundColor === rgb || el.childElementCount === 0)
      if (owned) blocks.add(el.closest('[data-block]')?.dataset.block ?? 'none')
    }
    return [...blocks]
  })
  check('stats: lime is kept to the newest bar of the headline card and the lit body', lime.sort().join() === 'muscles,volume-bars', lime.join())

  // Every block leads somewhere.
  const links = await page.$$eval('[data-screen="stats"] a[href], header a[href]', (nodes) => nodes.map((node) => node.getAttribute('href')))
  for (const target of ['/history', '/stats/reports', '/stats/muscles', '/stats/records']) {
    check(`stats: links to ${target}`, links.includes(target))
  }
  check('stats: strength, records and most trained link to exercise analytics', links.filter((href) => href.startsWith('/stats/exercise/')).length >= 8)

  // ── /stats/muscles ────────────────────────────────────────────────────────
  // The muscles block is one link: the body, the five rows and the counts all open the muscles screen.
  await page.locator('[data-block="muscles"] [data-muscle]').first().tap()
  await page.waitForURL('**/stats/muscles')
  await page.waitForSelector('[data-screen="muscles"]')
  await page.waitForTimeout(1200)
  const m4 = x.periods['4w'].muscles
  const strongest = Object.entries(m4).sort((a, b) => b[1].sets - a[1].sets)[0][0]
  check('muscles: opens on the most trained muscle', (await attr('[data-screen="muscles"]', 'data-selected')) === strongest, await attr('[data-screen="muscles"]', 'data-selected'))
  const listed = await page.$$eval('[data-block="muscle-list"] [data-muscle]', (nodes) =>
    nodes.map((node) => ({ muscle: node.dataset.muscle, weekly: Number(node.dataset.value), status: node.dataset.status })),
  )
  check('muscles: all twenty are listed', listed.length === 20, String(listed.length))
  check('muscles: list agrees with the dashboard and the domain', listed.every((row) => near(row.weekly, m4[row.muscle].weekly) && row.status === m4[row.muscle].status))
  const inBand = {}
  for (const row of listed) {
    const group = await soma((muscle) => window.soma.MUSCLES[muscle].group, row.muscle)
    inBand[group] = (inBand[group] ?? 0) + (m4[row.muscle].status === 'in_range' ? 1 : 0)
  }
  for (const [group, count] of Object.entries(inBand)) {
    same(`muscles: ${group} muscles in band`, Number(await attr(`[data-block="muscle-list"] [data-group="${group}"]`, 'data-value')), count)
  }
  await formatting('muscles')
  await shot('demo-muscles')
  await shotFull('demo-muscles-full')

  // Pick from the list.
  const chestRow = page.locator('[data-block="muscle-list"] button[data-muscle="chest"]')
  await chestRow.scrollIntoViewIfNeeded()
  await chestRow.tap()
  await page.waitForSelector('[data-block="muscle-detail"][data-muscle="chest"]')
  await page.waitForTimeout(900)
  same('muscles: chest sets per week', await stat('muscle-weekly'), m4.chest.weekly)
  same('muscles: chest total sets', await stat('muscle-total'), m4.chest.sets)
  check('muscles: chest band status', (await attr('[data-block="muscle-detail"]', 'data-status')) === m4.chest.status)
  const credited = await page.$$eval('[data-block="muscle-contributors"] [data-credited]', (nodes) => nodes.reduce((sum, node) => sum + Number(node.dataset.credited), 0))
  same('muscles: contributing exercises add up to the muscle total', credited, m4.chest.sets)
  await shot('demo-muscles-chest')

  // Pick on the body map.
  let point = await musclePoint('[data-block="muscle-map"]', 'Lats')
  await page.waitForTimeout(300)
  await page.touchscreen.tap(point.x, point.y)
  await page.waitForSelector('[data-block="muscle-detail"][data-muscle="lats"]')
  same('muscles: tapping the map selects, lats per week', await stat('muscle-weekly'), m4.lats.weekly)
  let caption = await page.locator('[data-block="muscle-map"] [aria-live="polite"]').innerText()
  check('muscles: the map reads weekly sets for the muscle', /lats/i.test(caption) && /sets a week/.test(caption), caption)
  same('muscles: the map caption is the weekly sets of the period', Number(/([\d.]+) sets/.exec(caption)?.[1]), m4.lats.weekly)

  // The map's second layer: freshness, from the recovery model.
  await page.locator('.screen-body').evaluate((el) => el.scrollTo(0, 0))
  await page.getByRole('radio', { name: 'Freshness', exact: true }).tap()
  await page.waitForSelector('[data-block="muscle-map"][data-layer="freshness"]')
  await page.waitForTimeout(700)
  caption = await page.locator('[data-block="muscle-map"] [aria-live="polite"]').innerText()
  check('muscles: the freshness layer reads a percentage', /% fresh/.test(caption), caption)
  await formatting('muscles freshness')
  await shot('demo-muscles-freshness')
  await page.getByRole('radio', { name: 'Trained', exact: true }).tap()
  await page.waitForSelector('[data-block="muscle-map"][data-layer="trained"]')

  // Every period: the list, the balance between the groups, and the formatting.
  for (const [code, name] of PERIODS) {
    if (code !== '4w') await pickPeriod(name, code)
    const want = x.periods[code]
    const shown = await page.$$eval('[data-block="muscle-list"] [data-muscle]', (nodes) =>
      nodes.map((node) => ({ muscle: node.dataset.muscle, weekly: Number(node.dataset.value), status: node.dataset.status })),
    )
    check(
      `muscles ${code}: weekly sets and band status of all twenty match muscleSets() and volumeStatus()`,
      shown.length === 20 && shown.every((row) => near(row.weekly, want.muscles[row.muscle].weekly) && row.status === want.muscles[row.muscle].status),
      JSON.stringify(shown.find((row) => !near(row.weekly, want.muscles[row.muscle].weekly) || row.status !== want.muscles[row.muscle].status)),
    )
    const balance = Object.fromEntries(
      await page.$$eval('[data-block="balance"] [data-group]', (nodes) => nodes.map((node) => [node.dataset.group, Number(node.dataset.value)])),
    )
    check(
      `muscles ${code}: muscle-group shares are groupBalance()`,
      Object.entries(want.shares).every(([group, share]) => near(balance[group], share)),
      JSON.stringify(balance),
    )
    same(`muscles ${code}: shares add up to one`, want.workouts === 0 ? 1 : Object.values(balance).reduce((a, b) => a + b, 0), 1)
    if (code === '12w') same('muscles: the selected muscle follows the period switch', await stat('muscle-weekly'), want.muscles.lats.weekly)
    await sane(`muscles ${code}`)
    await formatting(`muscles ${code}`)
    if (code === '12w') await shot('demo-muscles-12w')
  }
  await pickPeriod('4 weeks', '4w')

  // ── /stats/exercise/:id ───────────────────────────────────────────────────
  await open(`/stats/exercise/${BENCH}`)
  await page.waitForSelector('[data-screen="exercise-stats"]')
  await page.getByRole('radio', { name: 'All time', exact: true }).tap()
  await page.waitForSelector('[data-screen="exercise-stats"][data-range="all"]')
  await page.waitForTimeout(900)
  same('exercise: sessions is exerciseHistory()', Number(await attr('[data-screen="exercise-stats"]', 'data-sessions')), x.exercise.sessions)
  const benchBest = await stat('lead-best')
  same('exercise: best estimated 1RM', benchBest, x.exercise.bestE1rm)
  for (const [reps, kg] of Object.entries(x.exercise.repMaxes)) {
    same(`exercise: ${reps}RM lifted is achievedRepMaxes()`, Number(await attr(`[data-block="rep-maxes"] tr[data-reps="${reps}"]`, 'data-achieved')), kg)
  }
  check('exercise: charts for 1RM, top set and volume', (await page.locator('[data-screen="exercise-stats"] [role="group"]').count()) === 3)
  check('exercise: workouts link to the workout', (await page.locator('[data-block="exercise-sessions"] a[href^="/history/"]').count()) > 0)
  // What this screen and /exercises/:id agree on: the full library name, the primary muscle and the equipment, the same four ranges.
  check('exercise: the title is the full library name', (await page.getByRole('heading', { level: 1 }).innerText()).toLowerCase() === x.exercise.name.toLowerCase(), await page.getByRole('heading', { level: 1 }).innerText())
  const exerciseEyebrow = await page.locator('header .tick').first().innerText()
  check('exercise: the eyebrow is the primary muscle and the equipment', exerciseEyebrow.toLowerCase() === x.exercise.eyebrow.toLowerCase(), exerciseEyebrow)
  const ranges = await page.getByRole('radiogroup', { name: 'Range' }).getByRole('radio').allInnerTexts()
  check('exercise: the ranges are 12W, 6M, 1Y and All', ranges.map((r) => r.toUpperCase()).join(' ') === '12W 6M 1Y ALL', ranges.join(' '))
  // Only the first chart is lime; the ones under it are off-white.
  const chartInk = await page.$$eval('[data-screen="exercise-stats"] [role="group"]', (charts) => {
    const probe = document.createElement('span')
    probe.style.color = getComputedStyle(document.documentElement).getPropertyValue('--color-accent')
    document.body.append(probe)
    const accent = getComputedStyle(probe).color
    probe.remove()
    return charts.map((chart) => [...chart.querySelectorAll('svg path, svg circle')].some((node) => [getComputedStyle(node).stroke, getComputedStyle(node).fill].includes(accent)))
  })
  check('exercise: the first chart is lime and the others are not', chartInk.join() === 'true,false,false', chartInk.join())
  same('exercise: the strength level is rateStrength() of the record', Number(await attr('[data-block="exercise-strength"]', 'data-score')), x.strength.lifts.bench.score)
  await sane('exercise')
  await formatting('exercise')
  await shot('demo-exercise')
  await shotFull('demo-exercise-full')
  await page.getByRole('radio', { name: '12 weeks', exact: true }).tap()
  await page.waitForSelector('[data-screen="exercise-stats"][data-range="12w"]')
  await page.waitForTimeout(900)
  same('exercise: range narrows the sessions', Number(await attr('[data-screen="exercise-stats"]', 'data-sessions')), x.exercise.sessions12w)
  await shot('demo-exercise-12w')
  await page.getByRole('radio', { name: 'All time', exact: true }).tap()

  // Exercises that are not weight x reps get the measures that suit them.
  for (const [id, measure] of [['pull-up', 'bestReps'], ['plank', 'longestHold']]) {
    await open(`/stats/exercise/${id}`)
    await page.waitForSelector('[data-screen="exercise-stats"]')
    check(`exercise ${id}: leads with ${measure}`, (await attr('[data-stat="lead-current"]', 'data-measure')) === measure)
    check(`exercise ${id}: no rep-max table`, (await page.locator('[data-block="rep-maxes"]').count()) === 0)
    await sane(`exercise ${id}`)
    await formatting(`exercise ${id}`)
    await shotFull(`demo-exercise-${id}`)
  }
  await open('/stats/exercise/no-such-exercise')
  check('exercise: an unknown id says so', await page.getByText('This exercise is not here').isVisible())
  await missing('exercise', 'Back to exercises', '/train?tab=exercises')

  // ── /stats/records ────────────────────────────────────────────────────────
  await open('/stats/records')
  await page.waitForSelector('[data-screen="records"]')
  if ((await attr('[data-screen="records"]', 'data-tab')) !== 'exercises') await page.getByRole('tab', { name: /By exercise/ }).tap()
  same('records: exercises with a record', Number(await attr('[data-screen="records"]', 'data-exercises')), x.records.exercises)
  same('records: records broken is the sum of totals.prs', Number(await attr('[data-screen="records"]', 'data-events')), x.records.events)
  same('records: agrees with the dashboard (all time)', seen.all.records, x.records.events)
  await formatting('records')
  await shot('demo-records')
  await page.getByPlaceholder('Search exercises').fill('bench')
  await page.waitForTimeout(500)
  check('records: search narrows the cards', (await page.locator('[data-record-card]').count()) === x.records.bench, `${await page.locator('[data-record-card]').count()} cards, ${x.records.bench} expected`)
  const cardE1rm = Number(await attr(`[data-record-card="${BENCH}"] [data-record="e1rm"]`, 'data-value'))
  same('records: bench e1RM is the cached record', cardE1rm, x.exercise.recordE1rm)
  same('records: bench e1RM agrees with the strength card', cardE1rm, x.strength.lifts.bench.e1rm)
  check('records: record is at least the best non-deload session', cardE1rm >= benchBest - 1e-9, `${cardE1rm} vs ${benchBest}`)
  await shot('demo-records-search')
  await page.getByPlaceholder('Search exercises').fill('')
  await page.getByRole('button', { name: 'Legs', exact: true }).tap()
  await page.waitForTimeout(500)
  check('records: muscle-group filter', new RegExp(`\\b${x.records.legs}\\b`).test(await page.getByRole('tab', { name: /By exercise/ }).innerText()), await page.getByRole('tab', { name: /By exercise/ }).innerText())
  await page.getByRole('button', { name: 'All', exact: true }).tap()

  await page.getByRole('tab', { name: /Timeline/ }).tap()
  await page.waitForSelector('[data-timeline-month]')
  await page.waitForTimeout(600)
  check('records: timeline starts with the latest month', (await attr('[data-timeline-month]', 'data-timeline-month')) === x.records.latestMonth.month)
  same('records: records in that month', Number(await attr('[data-timeline-month]', 'data-value')), x.records.latestMonth.count)
  check('records: timeline entries link to the workout', (await page.locator('a[data-timeline-entry][href^="/history/"]').count()) > 0)
  const drawn = await page.locator('[data-timeline-entry]').count()
  check('records: the timeline is virtualised', drawn > 0 && drawn < 40, `${drawn} rows in the DOM for ${x.records.events} records`)
  await formatting('records timeline')
  await shot('demo-records-timeline')
  await page.getByRole('button', { name: 'Est. 1RM', exact: true }).tap()
  await page.waitForTimeout(500)
  check('records: kind filter keeps only that kind', await page.$$eval('[data-timeline-entry]', (nodes) => nodes.length > 0 && nodes.every((node) => node.innerText.toUpperCase().includes('EST. 1RM'))))
  await shot('demo-records-timeline-1rm')
  await page.getByRole('button', { name: 'All', exact: true }).tap()
  await sane('records')
  await page.getByRole('tab', { name: /By exercise/ }).tap()

  // ── /stats/reports ────────────────────────────────────────────────────────
  await open('/stats/reports')
  await page.waitForSelector('[data-screen="reports"]')
  if ((await attr('[data-screen="reports"]', 'data-mode')) !== 'month') await page.getByRole('radio', { name: 'Month', exact: true }).tap()
  await page.waitForSelector('[data-screen="reports"][data-mode="month"]')
  const report = async (label, want) => {
    await page.waitForSelector(`[data-screen="reports"][data-from="${want.from}"]`)
    await page.waitForTimeout(900)
    same(`reports ${label}: days trained`, await stat('days-trained'), want.days)
    if (want.workouts === 0) return
    same(`reports ${label}: volume`, await stat('volume'), want.volumeKg)
    same(`reports ${label}: workouts`, await stat('workouts'), want.workouts)
    same(`reports ${label}: sets`, await stat('sets'), want.sets)
    same(`reports ${label}: records`, await stat('records'), want.prs)
  }
  await report('this month', x.reports.month)
  for (const [group, share] of Object.entries(x.reports.month.shares)) {
    if (x.reports.month.workouts > 0) same(`reports: ${group} share this month is groupBalance()`, Number(await attr(`[data-block="group-bars"] [data-group="${group}"]`, 'data-value')), share)
  }
  await sane('reports month')
  await formatting('reports month')
  await shot('demo-reports-month')
  await shotFull('demo-reports-month-full')
  await page.getByRole('button', { name: 'Previous month' }).tap()
  await report('last month', x.reports.lastMonth)
  same('reports: last month agrees with the history month header', x.reports.lastMonth.volumeKg, x.history.months[x.reports.lastMonth.from.slice(0, 7)]?.volumeKg ?? 0)
  await shotFull('demo-reports-last-month-full')
  check('reports: can step forward again from an earlier month', await page.getByRole('button', { name: 'Next month' }).isEnabled())
  await page.getByRole('button', { name: 'Next month' }).tap()
  await page.waitForSelector(`[data-screen="reports"][data-from="${x.reports.month.from}"]`)
  check('reports: the current month is the last one', await page.getByRole('button', { name: 'Next month' }).isDisabled())

  await page.getByRole('radio', { name: 'Week', exact: true }).tap()
  await page.waitForSelector('[data-screen="reports"][data-mode="week"]')
  await report('this week', x.reports.week)
  // The day bars say what they count, and the card under them names sets, not volume.
  const weekText = await page.locator('[data-screen="reports"]').innerText()
  check('reports week: the day bars are labelled sets per day', /SETS · PER DAY/i.test(await page.locator('[data-block="report-days"]').innerText()) || x.reports.week.workouts === 0)
  check('reports week: the muscle-group card is titled by what it shows', x.reports.week.workouts === 0 || (/SETS BY MUSCLE GROUP/i.test(weekText) && !/VOLUME BY MUSCLE GROUP/i.test(weekText)))
  await sane('reports week')
  await formatting('reports week')
  await shot('demo-reports-week')
  await shotFull('demo-reports-week-full')
  await page.getByRole('button', { name: 'Previous week' }).tap()
  await report('last week', x.reports.lastWeek)
  await formatting('reports last week')
  await shotFull('demo-reports-last-week-full')
  await page.getByRole('radio', { name: 'Month', exact: true }).tap()

  // ── /history ──────────────────────────────────────────────────────────────
  await open('/history')
  await page.waitForSelector('[data-screen="history"]')
  if ((await attr('[data-screen="history"]', 'data-view')) !== 'list') await page.getByRole('radio', { name: 'List', exact: true }).tap()
  await page.waitForSelector('[data-screen="history"][data-view="list"]')
  same('history: every workout is listed', Number(await attr('[data-screen="history"]', 'data-count')), x.history.count)
  const firstMonth = x.history.newest.month
  same('history: month header workouts', Number(await attr(`[data-month="${firstMonth}"]`, 'data-workouts')), x.history.months[firstMonth].workouts)
  same('history: month header volume', Number(await attr(`[data-month="${firstMonth}"]`, 'data-volume')), x.history.months[firstMonth].volumeKg)
  same('history: this month agrees with the monthly report', x.history.months[x.reports.month.from.slice(0, 7)]?.volumeKg ?? 0, x.reports.month.volumeKg)
  same('history: months add up to the all-time volume of the dashboard', Object.values(x.history.months).reduce((sum, m) => sum + m.volumeKg, 0), seen.all.volume)
  same('history: newest card volume', Number(await attr(`[data-workout="${x.history.newest.id}"] [data-card-volume]`, 'data-card-volume')), x.history.newest.volumeKg)
  const cards = await page.locator('[data-workout]').count()
  check('history: the list is virtualised', cards > 0 && cards < 30, `${cards} cards in the DOM for ${x.history.count} workouts`)
  await sane('history')
  await formatting('history')
  await shot('demo-history')
  await shotFull('demo-history-full')
  // The end of the list is reachable. Rows are measured as they are drawn, so the bottom moves a little at first.
  for (let i = 0, last = -1; i < 12; i++) {
    const top = await page.evaluate(() => {
      const body = document.querySelector('.screen-body')
      body.scrollTop = body.scrollHeight
      return body.scrollTop
    })
    await page.waitForTimeout(350)
    if (top === last) break
    last = top
  }
  check('history: scrolls to the very first workout', (await page.locator(`[data-workout="${x.history.oldestId}"]`).count()) === 1)
  await shot('demo-history-end')

  await page.getByPlaceholder('Routine or exercise').fill('squat')
  await page.waitForTimeout(600)
  same('history: search by exercise', Number(await attr('[data-screen="history"]', 'data-count')), x.history.squat)
  await shot('demo-history-search')
  await page.getByPlaceholder('Routine or exercise').fill('lower b')
  await page.waitForTimeout(600)
  same('history: search by routine name', Number(await attr('[data-screen="history"]', 'data-count')), x.history.lowerB)
  await page.getByPlaceholder('Routine or exercise').fill('zzzz')
  await page.waitForTimeout(600)
  check('history: a search with no match says so', await page.getByText('Nothing matches').isVisible())
  await shot('demo-history-no-match')
  await page.getByRole('button', { name: 'Clear search' }).last().tap()

  await page.getByRole('radio', { name: 'Calendar', exact: true }).tap()
  await page.waitForSelector('[data-screen="history"][data-view="calendar"]')
  await page.waitForTimeout(700)
  check('history: calendar opens on the latest workout', (await attr('[data-screen="history"]', 'data-selected')) === x.history.newest.day)
  same('history: calendar month summary', Number(await attr('[data-month-summary]', 'data-workouts')), x.history.months[firstMonth].workouts)
  check('history: the selected day shows its workout', (await page.locator(`[data-workout="${x.history.newest.id}"]`).count()) === 1)
  await formatting('history calendar')
  await shot('demo-history-calendar')
  // A day without a workout: today, unless something was logged today.
  if (x.history.newest.day !== x.today) {
    await page.getByRole('button', { name: /, today$/ }).tap()
    await page.waitForSelector(`[data-screen="history"][data-selected="${x.today}"]`)
    check('history: a rest day says so', await page.locator('[data-block="rest-day"]').isVisible())
    await shot('demo-history-calendar-rest')
  }
  await page.getByRole('button', { name: 'Previous month' }).tap()
  await page.waitForTimeout(500)
  check('history: the calendar steps back a month', Number(await attr('[data-month-summary]', 'data-workouts')) === (x.history.months[x.reports.lastMonth.from.slice(0, 7)]?.workouts ?? 0))
  await page.getByRole('radio', { name: 'List', exact: true }).tap()

  return x
}

async function editRun(x) {
  // ── /history/:id ──────────────────────────────────────────────────────────
  const id = x.history.detailId
  await open(`/history/${id}`)
  await page.waitForSelector('[data-screen="workout-detail"]')
  const stored = () =>
    soma(async (id) => {
      const s = window.soma
      await s.ensureLibrary()
      const workout = await s.workoutsRepo.get(id)
      if (!workout) return null
      const index = s.getLibrarySnapshot().byId
      const domain = s.summarizeWorkout(workout.exercises, index)
      const sets = s.muscleSets([workout], index)
      return { name: workout.name, note: workout.note, deload: workout.deload === true, totals: workout.totals, domain, durationSec: workout.durationSec, muscles: sets, entries: workout.exercises.length }
    }, id)
  const settled = async () => {
    await page.waitForSelector('[data-screen="workout-detail"][data-busy="false"]')
    await page.waitForTimeout(700)
  }
  const agree = async (label) => {
    const w = await stored()
    same(`detail ${label}: volume is summarizeWorkout()`, await stat('volume'), w.domain.volumeKg)
    same(`detail ${label}: sets`, await stat('sets'), w.domain.sets)
    same(`detail ${label}: reps`, await stat('reps'), w.domain.reps)
    check(`detail ${label}: stored totals are the domain totals`, JSON.stringify(w.totals) === JSON.stringify(w.domain))
    return w
  }

  let w = await agree('as stored')
  same('detail: time', await stat('duration'), w.durationSec)
  same('detail: records', await stat('records'), w.totals.prs)
  const shownMuscles = await page.$$eval('[data-block="detail-muscles"] [data-muscle]', (nodes) => nodes.map((node) => [node.dataset.muscle, Number(node.dataset.value)]))
  check('detail: muscles are muscleSets() of the workout', shownMuscles.length > 0 && shownMuscles.every(([muscle, sets]) => near(sets, w.muscles[muscle])))
  check('detail: record badges on sets', (await page.locator('[data-set-records]').count()) > 0)
  // What was typed is printed as typed (72.5, 110), so a set list cannot share a precision; it shares its edges instead.
  const ragged = await page.$$eval('[data-entry]', (cards) =>
    cards.flatMap((card) => {
      const edges = new Map()
      for (const cell of card.querySelectorAll('button[data-field] [data-set-number]')) {
        const field = cell.closest('button').dataset.field
        edges.set(field, [...(edges.get(field) ?? []), Math.round(cell.getBoundingClientRect().right * 2) / 2])
      }
      return [...edges].filter(([, list]) => new Set(list).size > 1).map(([field, list]) => `${card.dataset.exercise} ${field}: ${[...new Set(list)].join(' / ')}`)
    }),
  )
  const setNumbers = await page.locator('[data-entry] [data-set-number]').count()
  check('detail: the numbers of an exercise end at one edge, column by column', setNumbers > 0 && ragged.length === 0, ragged.slice(0, 3).join('; ') || `${setNumbers} numbers`)
  await sane('detail')
  await formatting('detail')
  await shot('demo-detail')
  await shotFull('demo-detail-full')

  // Edit a weight on the keypad: one step up.
  const firstWorking = page.locator('[data-set]').filter({ has: page.locator('button[aria-label^="Set type: Working set"]') }).first()
  const weightCell = firstWorking.locator('button[data-field="weight"]')
  const repsCell = firstWorking.locator('button[data-field="reps"]')
  const before = {
    volume: w.domain.volumeKg,
    reps: Number(/\d+/.exec(await repsCell.innerText())[0]),
    weight: await weightCell.innerText(),
    kg: Number(/[\d.]+/.exec(await weightCell.innerText())[0]),
  }
  await weightCell.scrollIntoViewIfNeeded()
  await weightCell.tap()
  await page.getByRole('dialog').waitFor()
  await page.waitForTimeout(500)
  await shot('demo-detail-keypad')
  await page.getByRole('button', { name: /^Add / }).tap()
  await page.waitForTimeout(300)
  check('detail: the keypad changes the set as it is typed', (await weightCell.innerText()) !== before.weight, await weightCell.innerText())
  await page.getByRole('button', { name: 'Next' }).tap()
  const onReps = await page
    .getByRole('dialog', { name: /^Reps/ })
    .waitFor({ timeout: 5000 })
    .then(() => true, () => false)
  check('detail: Next moves from weight to reps', onReps)
  await page.waitForTimeout(300)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await settled()
  w = await agree('after editing a set')
  // The demo data is in kilograms and a barbell steps by 2.5: (W + 2.5) x (R + 1) against W x R.
  same('detail: one step heavier and one rep more adds exactly that volume', w.domain.volumeKg - before.volume, before.kg + 2.5 * (before.reps + 1))
  check('detail: the edited set shows its new numbers', (await repsCell.innerText()).startsWith(String(before.reps + 1)), await repsCell.innerText())
  await shot('demo-detail-edited')

  // Add a set, delete it by swiping, undo.
  const setsBefore = w.domain.sets
  const addSet = page.getByRole('button', { name: 'Add set' }).first()
  await addSet.scrollIntoViewIfNeeded()
  await addSet.tap()
  await settled()
  w = await agree('after adding a set')
  same('detail: add set', w.domain.sets, setsBefore + 1)
  const lastSet = page.locator('[data-entry]').first().locator('[data-set]').last()
  await lastSet.scrollIntoViewIfNeeded()
  let box = await lastSet.boundingBox()
  await drag(box.x + 300, box.y + box.height / 2, box.x + 150, box.y + box.height / 2 + 2, 10)
  await lift()
  await page.waitForTimeout(500)
  await shot('demo-detail-swipe')
  await page.locator('[data-entry]').first().getByRole('button', { name: 'Delete' }).last().tap()
  await settled()
  w = await agree('after deleting a set')
  same('detail: swipe to delete', w.domain.sets, setsBefore)
  await page.locator('[data-sonner-toast]').getByRole('button', { name: 'Undo' }).tap()
  await page.waitForTimeout(900)
  w = await agree('after undoing the delete')
  same('detail: undo restores the set', w.domain.sets, setsBefore + 1)

  // Set type: a warm-up counts for nothing.
  const typeButton = page.locator('[data-entry]').first().locator('button[aria-label^="Set type"]').last()
  await typeButton.scrollIntoViewIfNeeded()
  await typeButton.tap()
  await page.getByRole('dialog', { name: 'Set type' }).waitFor()
  await page.waitForTimeout(400)
  await shot('demo-detail-set-type')
  await page.getByRole('dialog', { name: 'Set type' }).getByRole('button', { name: /Warm-up/ }).tap()
  await settled()
  w = await agree('after marking a warm-up')
  same('detail: a warm-up is not a working set', w.domain.sets, setsBefore)

  // Rename, note, deload.
  const actions = page.getByRole('button', { name: 'Workout actions' })
  await clearToasts()
  await actions.tap()
  await page.waitForTimeout(500)
  await shot('demo-detail-actions')
  await page.getByRole('button', { name: 'Rename' }).tap()
  await page.getByRole('textbox', { name: 'Name' }).fill('Lower A, heavy')
  await page.getByRole('button', { name: 'Save', exact: true }).tap()
  await settled()
  w = await stored()
  check('detail: rename', w.name === 'Lower A, heavy' && (await page.getByRole('heading', { name: 'Lower A, heavy' }).isVisible()), w.name)
  await actions.tap()
  await page.getByRole('dialog').getByRole('button', { name: /note/i }).tap()
  await page.getByRole('textbox', { name: 'Note' }).fill('Belt on the top sets.')
  await page.waitForTimeout(300)
  await shot('demo-detail-note-sheet')
  await page.getByRole('button', { name: 'Save', exact: true }).tap()
  await settled()
  w = await stored()
  check('detail: note', w.note === 'Belt on the top sets.' && (await page.locator('[data-block="detail-note"]').innerText()).includes('Belt on the top sets.'))
  const wasDeload = w.deload
  await actions.tap()
  await page.getByRole('dialog').getByRole('button', { name: /deload|normal workout/i }).tap()
  await settled()
  w = await stored()
  check('detail: deload flag toggles', w.deload === !wasDeload)

  // Save as routine.
  const routinesBefore = await soma(() => window.soma.routinesRepo.list().then((list) => list.length))
  await actions.tap()
  await page.getByRole('button', { name: /Save as routine/ }).tap()
  await page.waitForTimeout(900)
  const routines = await soma(() => window.soma.routinesRepo.list())
  check('detail: save as routine creates one', routines.length === routinesBefore + 1)
  const made = routines.find((r) => r.name === 'Lower A, heavy')
  check('detail: the routine has the workout exercises', made !== undefined && made.exercises.length === w.entries, `${made?.exercises.length} of ${w.entries}`)
  await shot('demo-detail-saved-routine')

  // Repeat this workout.
  await clearToasts()
  await page.getByRole('button', { name: 'Repeat workout' }).tap()
  await page.waitForURL('**/workout')
  const active = await soma(() => {
    const workout = window.soma.useActiveWorkout.getState().workout
    return workout ? { name: workout.name, exercises: workout.exercises.length } : null
  })
  check('detail: repeat starts a workout from this one', active !== null && active.exercises === w.entries && active.name === 'Lower A, heavy', JSON.stringify(active))
  await soma(() => window.soma.useActiveWorkout.getState().discard())

  // Delete, then undo.
  await open(`/history/${id}`)
  await page.waitForSelector('[data-screen="workout-detail"]')
  await page.getByRole('button', { name: 'Workout actions' }).tap()
  await page.getByRole('button', { name: 'Delete workout' }).tap()
  await page.getByRole('alertdialog').waitFor()
  await page.waitForTimeout(400)
  await shot('demo-detail-delete-confirm')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).tap()
  await page.waitForURL('**/history')
  await page.waitForTimeout(900)
  check('detail: delete removes the workout', (await stored()) === null)
  same('history: one workout fewer', Number(await attr('[data-screen="history"]', 'data-count')), x.history.count - 1)
  await shot('demo-history-after-delete')
  await page.locator('[data-sonner-toast]').getByRole('button', { name: 'Undo' }).tap()
  await page.waitForSelector(`[data-screen="history"][data-count="${x.history.count}"]`)
  w = await stored()
  check('detail: undo brings the workout back with its totals', w !== null && JSON.stringify(w.totals) === JSON.stringify(w.domain))

  await open('/history/no-such-workout')
  check('detail: an unknown id says so', await page.getByText('This workout is not here').isVisible())
  await missing('workout', 'Back to history', '/history')
}

const ROUTES = [
  ['stats', '/stats'],
  ['muscles', '/stats/muscles'],
  ['exercise', `/stats/exercise/${BENCH}`],
  ['records', '/stats/records'],
  ['reports', '/stats/reports'],
  ['history', '/history'],
]

async function emptyRun() {
  await harness()
  await soma(async () => {
    await window.soma.clearAllData()
    // Past the first-run flow, with nothing logged.
    await window.soma.settingsRepo.completeOnboarding()
  })
  const titles = {
    stats: 'Your training, measured',
    muscles: 'No sets to map yet',
    exercise: 'Not logged yet',
    records: 'No records yet',
    reports: 'No report yet',
    history: 'No workouts yet',
  }
  for (const [name, route] of ROUTES) {
    await open(route)
    check(`empty ${name}: says what the screen is for`, await page.getByText(titles[name]).first().isVisible())
    await sane(`empty ${name}`)
    await formatting(`empty ${name}`)
    await shot(`empty-${name}`)
    if (name === 'stats') await shotFull('empty-stats-full')
  }
  // The empty dashboard is three things: what the tab is for with the first action, the heat map waiting to be lit,
  // and one list of what fills in. Nothing claims a number it does not have.
  await open('/stats')
  const blocks = await page.$$eval('[data-screen="stats"] [data-block]', (nodes) => nodes.map((node) => node.dataset.block))
  check('empty stats: the welcome, the heat map and one list of what fills in', blocks.join() === 'welcome,consistency,fills-in', blocks.join())
  const fills = await page.locator('[data-block="fills-in"] > *').count()
  check('empty stats: the list names the five blocks to come', fills === 5, `${fills} rows`)
  const lit = await page.$$eval('[data-block="consistency"] svg circle', (dots) => dots.filter((dot) => getComputedStyle(dot).fill !== 'rgba(255, 255, 255, 0.07)').length)
  check(
    'empty stats: no chart is drawn from nothing: the heat map is the only one, and none of its days is lit',
    (await page.locator('[data-screen="stats"] [role="group"]').count()) === 1 && lit === 0,
    `${await page.locator('[data-screen="stats"] [role="group"]').count()} charts, ${lit} lit days`,
  )
  check('empty stats: nothing to scope, so no period switch', (await page.getByRole('radiogroup', { name: 'Period' }).count()) === 0)
  check('empty stats: offers the first action', await page.getByRole('button', { name: 'Start a workout' }).isVisible())
  const emptyHeight = await screenHeight()
  console.log(`dashboard height with no data: ${emptyHeight}px`)
  // It was 2,957 px of explainer cards. Held to under 1,500 px.
  check('empty stats: stays under 1,500 px', emptyHeight > 0 && emptyHeight < 1500, `${emptyHeight}px`)
  // The first action starts a workout.
  await page.getByRole('button', { name: 'Start a workout' }).tap()
  await page.waitForURL('**/workout')
  check('empty stats: the first action starts a session', await soma(() => window.soma.useActiveWorkout.getState().workout !== null))
  await soma(() => window.soma.useActiveWorkout.getState().discard())
}

async function sparseRun() {
  await harness()
  await seedFirstWeek()
  const x = await expectations()
  for (const [name, route] of ROUTES) {
    await open(route)
    await sane(`first week ${name}`)
    await formatting(`first week ${name}`)
    await shot(`sparse-${name}`)
    await shotFull(`sparse-${name}-full`)
  }
  await open('/stats')
  await page.waitForSelector('[data-screen="stats"]')
  for (const [code, name] of PERIODS) {
    if (code !== '4w') await pickPeriod(name, code)
    same(`first week ${code}: volume`, await stat('volume'), x.periods[code].volumeKg)
    same(`first week ${code}: bars add up`, await stat('bars-total'), x.periods[code].volumeKg, 1e-9)
    const named = await page.$$eval('[data-block="muscles"] [data-muscle]', (nodes) => nodes.map((node) => node.dataset.muscle))
    check(`first week ${code}: the muscles named are the furthest under the band`, named.join() === x.periods[code].underBand.join(), named.join())
    check(`first week ${code}: no change shown against an empty earlier period`, (await page.locator('[data-block="headline"]').innerText()).includes('vs') === false)
    await sane(`first week stats ${code}`)
    await formatting(`first week stats ${code}`)
    await shotFull(`sparse-stats-${code}-full`)
  }
  await pickPeriod('4 weeks', '4w')
  // With a week of history, a weekly average is that week, whatever the period.
  await open('/stats/muscles')
  await page.waitForSelector('[data-screen="muscles"]')
  for (const [code, name] of PERIODS) {
    if (code !== '4w') await pickPeriod(name, code)
    const chest = Number(await attr('[data-block="muscle-list"] [data-muscle="chest"]', 'data-value'))
    same(`first week ${code}: chest sets a week`, chest, x.periods[code].muscles.chest.weekly)
    check(`first week ${code}: averages are not diluted by weeks before training began`, chest === x.periods['7d'].muscles.chest.weekly, `${chest}`)
  }
  await pickPeriod('4 weeks', '4w')
  const detail = x.history.newest.id
  await open(`/history/${detail}`)
  await sane('first week detail')
  await formatting('first week detail')
  await shotFull('sparse-detail-full')
}

/** Bodyweight work and holds only: no external load, so no volume. The dashboard must still lead with something. */
async function unloadedRun() {
  await harness()
  await soma(async () => {
    const s = window.soma
    await s.clearAllData()
    await s.settingsRepo.completeOnboarding()
    await s.ensureLibrary()
    let n = 0
    const reps = (count) => ({ id: `s${n++}`, type: 'normal', reps: count, done: true })
    for (let daysAgo = 20; daysAgo >= 0; daysAgo -= 2) {
      const startedAt = s.dayAt(s.addDays(s.toDay(), -daysAgo), 7, 30)
      await s.workoutsRepo.saveFinished({
        name: 'Calisthenics',
        startedAt,
        endedAt: startedAt + 30 * 60_000,
        exercises: [
          { id: `e${n++}`, exerciseId: 'pull-up', sets: [reps(8 + Math.floor((20 - daysAgo) / 6)), reps(7), reps(6)] },
          { id: `e${n++}`, exerciseId: 'push-up', sets: [reps(20 + (20 - daysAgo) / 2), reps(18), reps(15)] },
          { id: `e${n++}`, exerciseId: 'plank', sets: [{ id: `s${n++}`, type: 'normal', durationSec: 60 + (20 - daysAgo) * 2, done: true }] },
        ],
      })
    }
  })
  const x = await expectations()
  await open('/stats')
  await page.waitForSelector('[data-screen="stats"]')
  check('no load: nothing claims a volume', x.periods['4w'].volumeKg === 0 && (await page.locator('[data-stat="volume"]').count()) === 0)
  same('no load: sets lead the headline', await stat('sets'), x.periods['4w'].sets)
  check('no load: reps join the row', (await page.locator('[data-stat="reps"]').count()) === 1)
  check('no load: the bars fall back to sets', (await attr('[data-stat="bars-total"]', 'data-metric')) === 'sets')
  same('no load: bars add up to the sets', await stat('bars-total'), x.periods['4w'].sets)
  check('no load: volume cannot be picked', await page.getByRole('radio', { name: 'Volume', exact: true }).isDisabled())
  await sane('no load stats')
  await formatting('no load stats')
  await shot('unloaded-stats')
  await shotFull('unloaded-stats-full')
  for (const [name, route] of [['exercise', '/stats/exercise/push-up'], ['records', '/stats/records'], ['history', '/history']]) {
    await open(route)
    await sane(`no load ${name}`)
    await formatting(`no load ${name}`)
    await shot(`unloaded-${name}`)
  }
}

// ── Run ─────────────────────────────────────────────────────────────────────

let demo
if (ONLY.includes('demo') || ONLY.includes('edit')) {
  if (ONLY.includes('demo')) demo = await demoRun()
  else {
    await harness()
    await soma(async () => {
      await window.soma.clearAllData()
      await window.soma.seedDemoData()
    })
    demo = await expectations()
  }
}
if (ONLY.includes('edit')) await editRun(demo)
if (ONLY.includes('empty')) await emptyRun()
if (ONLY.includes('sparse')) {
  await sparseRun()
  await unloadedRun()
}

await browser.close()

console.log(`${saved.length} screenshots in ${SHOTS}`)
console.log(`${passed} checks passed.`)
if (foreign.length) {
  console.log(`\n${foreign.length} error(s) on screens of other features (not counted):`)
  for (const line of foreign.slice(0, 10)) console.log('  ' + line)
}
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`)
  for (const problem of problems) console.error('  ' + problem)
  process.exit(1)
}
console.log('No console errors on the stats and history screens.')
