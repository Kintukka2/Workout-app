/**
 * Browser check for the workout logger (`src/features/workout`).
 *
 *   npm run dev -- --port 5182          (in another terminal)
 *   node e2e/workout.mjs
 *
 * Part 1, with the demo data: the start screen; a session started from a
 * routine; the coach line (expand, apply); the previous-set ghost; RPE on and
 * off; the number pad (type, step, Next through the row and on to the next
 * set, the row kept in view); the plate calculator; ticking sets (haptic, tint,
 * record badge, placeholders accepted, editing a ticked set); the rest timer
 * (dock, plus and minus, sheet, skip, running out with its cue); a second
 * exercise logged; a set added, swiped away and restored; notes; set types;
 * rest per exercise; warm-up sets; a superset and its bracket; reordering by
 * drag; a reload in the middle; the mini-bar; finishing, with the question
 * about unticked sets; the summary (records, effort, notes, the routine
 * update, the comparison with the last session); and the links that start a
 * workout.
 *
 * Part 2, from an empty database: the start screen and an empty session;
 * exercises added through the picker; every tracking type; the stopwatch,
 * across a reload; pounds; replacing and removing an exercise; discard; a
 * first workout kept as a routine; and a summary that is not there.
 *
 * Screenshots are taken at 412x915. Vibrations, tones and wake-lock requests
 * are recorded, since they cannot be seen. The script replaces the data of
 * the dev server's origin with demo data and clears it again at the end.
 * Exits 1 when a check fails or the page logs an error.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5182
 *   SHOTS     output folder, default e2e/.shots/workout
 *   DSF       device scale factor, default 1
 *   PART      1 (demo data) or 2 (empty database) to run only that part
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5182'
const SHOTS = process.env.SHOTS ?? fileURLToPath(new URL('./.shots/workout', import.meta.url))
const DSF = Number(process.env.DSF ?? 1)
const PART = process.env.PART ?? ''
const VIEWPORT = { width: 412, height: 915 }
// The machine is shared and busy: be patient.
const TIMEOUT = 60_000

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
// Record what cannot be seen in a screenshot: vibrations, tones and wake-lock requests.
await context.addInitScript(() => {
  window.__vibrations = []
  // A vibration before the page has been touched is refused by a real browser and logged as an error.
  window.__blockedVibrations = 0
  navigator.vibrate = (pattern) => {
    if (!navigator.userActivation.hasBeenActive) window.__blockedVibrations += 1
    window.__vibrations.push(pattern)
    return true
  }
  window.__tones = 0
  if (window.AudioContext) {
    const create = window.AudioContext.prototype.createOscillator
    window.AudioContext.prototype.createOscillator = function (...args) {
      window.__tones += 1
      return create.apply(this, args)
    }
  }
  window.__wakeLocks = 0
  if (navigator.wakeLock) {
    const request = navigator.wakeLock.request.bind(navigator.wakeLock)
    navigator.wakeLock.request = (...args) => {
      window.__wakeLocks += 1
      return request(...args)
    }
  }
})
const page = await context.newPage()
page.setDefaultTimeout(TIMEOUT)
const cdp = await context.newCDPSession(page)

const problems = []
page.on('console', (message) => {
  if (message.type() === 'error') problems.push(`console.error: ${message.text()}`)
})
page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))

const saved = []
async function shot(name, options = {}) {
  const file = path.join(SHOTS, `${name}.png`)
  await page.screenshot({ path: file, ...options })
  saved.push(file)
}

let passed = 0
function check(name, ok, detail = '') {
  if (ok) passed += 1
  else problems.push(`check failed: ${name}${detail ? ` (${detail})` : ''}`)
  if (!ok) console.log(`FAIL ${name}${detail ? `  (${detail})` : ''}`)
}

const settle = (ms = 500) => page.waitForTimeout(ms)

async function open(route) {
  await page.goto(BASE_URL + route, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await settle(900)
}

/** A finger dragging from one point to another, then lifting. */
async function swipe(x0, y0, x1, y1, steps = 12) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] })
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t }] })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

/** Run code against the app's own modules (the same instances the page uses). */
function withApp(fn, arg) {
  return page.evaluate(
    async ({ source, arg }) => {
      const [seed, state, repos, library, db] = await Promise.all([
        import('/src/data/seed/index.ts'),
        import('/src/state/index.ts'),
        import('/src/data/repos/index.ts'),
        import('/src/data/library/index.ts'),
        import('/src/data/db.ts'),
      ])
      // eslint-disable-next-line no-new-func
      return new Function('app', 'arg', `return (${source})(app, arg)`)({ ...seed, ...state, ...repos, ...library, ...db }, arg)
    },
    { source: fn.toString(), arg },
  )
}

/** The workout in progress, as the store holds it. */
const activeWorkout = () => withApp((app) => app.useActiveWorkout.getState().workout)

const session = page.locator('[data-workout-session]')
const cards = page.locator('section[data-entry-id]')
const card = (index) => cards.nth(index)
const rows = (cardIndex) => card(cardIndex).locator('[data-set-id]')
const cell = (row, field) => row.locator(`[data-field="${field}"]`)
const pad = (name) => page.getByRole('dialog', { name })
const key = (name) => page.getByRole('button', { name, exact: true })
const dock = page.locator('[data-rest-dock]')
const toast = page.locator('[data-sonner-toast]')

async function type(keys) {
  for (const name of keys) await key(name).tap()
}

/**
 * How a value cell is drawn: its text colour, what is painted behind the text
 * (every background from the page up, blended), the WCAG contrast between the
 * two, and the box around it.
 */
function look(locator) {
  return locator.evaluate((element) => {
    const read = (value) => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 1
      const context = canvas.getContext('2d', { willReadFrequently: true })
      context.fillStyle = value
      context.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data
      return [r, g, b, a / 255]
    }
    const blend = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1)
    const luminance = (colour) => {
      const [r, g, b] = colour.map((channel) => {
        const share = channel / 255
        return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const hex = (colour) => '#' + colour.slice(0, 3).map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')
    const layers = []
    for (let node = element; node; node = node.parentElement) layers.unshift(getComputedStyle(node).backgroundColor)
    let behind = [0, 0, 0, 1]
    for (const layer of layers) behind = blend(read(layer), behind)
    const style = getComputedStyle(element)
    const text = blend(read(style.color), behind)
    const [lighter, darker] = [luminance(text), luminance(behind)].sort((a, b) => b - a)
    return {
      text: hex(text),
      behind: hex(behind),
      contrast: Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100,
      filled: read(style.backgroundColor)[3] > 0,
      border: read(style.borderTopColor)[3] > 0 ? style.borderTopStyle : 'none',
    }
  })
}

/** The Finish button: whether it is the lime primary action yet. */
function finishButton() {
  return page.getByRole('button', { name: 'Finish', exact: true }).evaluate((button) => {
    const box = button.getBoundingClientRect()
    return { started: button.dataset.started === 'true', lime: getComputedStyle(button).backgroundColor === 'rgb(200, 255, 46)', width: Math.round(box.width * 10) / 10 }
  })
}

/** The mini-bar's two lines, and whether either is cut short. */
function miniBar() {
  return page.getByRole('link', { name: /Workout in progress/ }).evaluate((bar) => {
    const cut = (element) => (element ? element.scrollWidth > element.clientWidth : null)
    const title = bar.querySelector('[data-minibar-title]')
    const set = bar.querySelector('[data-minibar-set]')
    return { title: title?.textContent ?? '', titleCut: cut(title), set: set?.textContent ?? '', setCut: cut(set), detail: bar.querySelector('[data-minibar-detail]')?.textContent ?? '' }
  })
}

/** Close whatever sheet or pad is open. */
async function dismiss() {
  await page.keyboard.press('Escape')
  await settle(550)
}

/** Index of the first working (numbered) row of a card. */
async function firstWorkingRow(cardIndex) {
  const count = await rows(cardIndex).count()
  for (let i = 0; i < count; i++) {
    const label = await rows(cardIndex).nth(i).getAttribute('aria-label')
    if (label && label.startsWith('Set ')) return i
  }
  return 0
}

// ═══ Part 1: demo data ══════════════════════════════════════════════════════

await open('/')
if (PART !== '2') await demoData()
if (PART !== '1') await emptyDatabase()

async function demoData() {
  await withApp(async (app) => {
    await app.seedDemoData()
  })

  // ── Start screen ────────────────────────────────────────────────────────────

  await open('/workout')
  check('start screen offers the next program session', await page.getByRole('button', { name: /^Start (Upper|Lower)/ }).isVisible())
  check('start screen offers an empty workout', await page.getByRole('button', { name: 'Start an empty workout' }).isVisible())
  const routineRows = page.locator('section[aria-label="Recent routines"] [role="list"] button')
  check('start screen lists recent routines', (await routineRows.count()) >= 4, String(await routineRows.count()))
  await shot('01-start')

  // ── Start from a routine ────────────────────────────────────────────────────

  await routineRows.filter({ hasText: 'Upper A' }).first().tap()
  await session.waitFor()
  await settle(1200)
  let workout = await activeWorkout()
  check('a routine starts a session', workout?.name === 'Upper A' && workout.exercises.length >= 5, workout?.name)
  check('the header shows the name', (await page.getByLabel('Workout name').inputValue()) === 'Upper A')
  check('the clock is running', /^\d+:\d\d$/.test(await page.locator('[data-elapsed]').innerText()))
  check('each exercise has a coach line', (await card(0).getByRole('button', { name: /^Coach:/ }).count()) === 1)
  // With nothing ticked there is nothing to finish: the button waits, plain.
  const finishAtStart = await finishButton()
  check('Finish is a plain button until a set is ticked', !finishAtStart.started && !finishAtStart.lime, JSON.stringify(finishAtStart))
  await shot('02-session')

  // ── Coach line ──────────────────────────────────────────────────────────────

  await card(0).getByRole('button', { name: /^Coach:/ }).tap()
  await settle(600)
  check('the coach line expands to its reasons', await card(0).getByText('What would change it').isVisible())
  await shot('03-coach-expanded')
  await card(0).getByRole('button', { name: /^Coach:/ }).tap()
  await settle(400)

  // Apply writes the suggestion into the open sets.
  await card(5).scrollIntoViewIfNeeded()
  await card(5).getByRole('button', { name: /^Apply the suggestion/ }).tap()
  await settle(500)
  workout = await activeWorkout()
  check(
    'apply writes the targets into the open sets',
    workout.exercises[5].sets.every((s) => s.weightKg !== undefined && s.weightKg === s.target.weightKg && s.reps !== undefined),
    JSON.stringify(workout.exercises[5].sets.map((s) => [s.weightKg, s.reps])),
  )
  check('apply confirms itself', await card(5).getByRole('button', { name: 'Applied to the open sets' }).isVisible())

  // The previous set is a ghost that fills the row.
  await card(6).scrollIntoViewIfNeeded()
  const ghost = rows(6).nth(0).getByRole('button', { name: /^Previous:/ })
  const ghostText = (await ghost.innerText()).trim()
  await ghost.tap()
  await settle(400)
  workout = await activeWorkout()
  const filled = workout.exercises[6].sets[0]
  // Written short next to the RPE column, in full without it.
  check(
    'tapping the previous set fills the row',
    [`${filled.weightKg}×${filled.reps}`, `${filled.weightKg} kg × ${filled.reps}`].includes(ghostText),
    `${ghostText} -> ${filled.weightKg} × ${filled.reps}`,
  )

  // RPE is offered unless it is switched off; it is typed after the set, off the Next path.
  check('the RPE column is offered by default', (await rows(6).nth(0).locator('[data-field="rpe"]').count()) === 1)
  await cell(rows(6).nth(0), 'rpe').tap()
  await pad('RPE · Set 1').waitFor()
  await settle(300)
  await type(['8', 'Decimal point', '5'])
  check('an effort is the end of its row on the pad', (await key('Next').count()) === 0)
  await shot('03b-rpe')
  await dismiss()
  workout = await activeWorkout()
  check('an effort is logged per set', workout.exercises[6].sets[0].rpe === 8.5, String(workout.exercises[6].sets[0].rpe))
  await card(6).getByRole('button', { name: /^Options for/ }).tap()
  await settle(700)
  await page.getByRole('switch').tap()
  await settle(400)
  await dismiss()
  check('the RPE column can be switched off', (await rows(6).nth(0).locator('[data-field="rpe"]').count()) === 0)
  check('and the setting is the shared one', (await withApp((app) => app.settingsRepo.get())).showRpe === false)
  await page.evaluate(() => document.querySelector('.screen-body').scrollTo(0, 0))
  await settle(400)
  await shot('03c-rpe-off')
  await card(0).getByRole('button', { name: /^Options for/ }).tap()
  await settle(700)
  await page.getByRole('switch').tap()
  await settle(300)
  await dismiss()
  check('and on again', (await rows(0).nth(0).locator('[data-field="rpe"]').count()) === 1)

  // ── Number pad: type a weight, step it, move through the row and on ─────────

  const work0 = await firstWorkingRow(0)
  const benchRow = rows(0).nth(work0)
  const benchNext = rows(0).nth(work0 + 1)
  const suggested = (await cell(benchRow, 'weightKg').innerText()).trim()
  check('an empty field shows the suggestion as a placeholder', suggested !== '' && (await cell(benchRow, 'weightKg').getAttribute('data-empty')) === 'true', suggested)

  // The numbers the bar is loaded from are for reading: the set to do next at full strength, the later ones at
  // secondary strength, none in the decoration grey. A suggestion sits in a dashed outline.
  const nextRow = page.locator('[data-set-id][data-next="true"]')
  check('one set is marked as the one to do next', (await nextRow.count()) === 1 && (await rows(0).nth(0).getAttribute('data-next')) === 'true')
  const suggestedNext = { kg: await look(cell(nextRow, 'weightKg')), reps: await look(cell(nextRow, 'reps')) }
  const suggestedLater = { kg: await look(cell(benchRow, 'weightKg')), reps: await look(cell(benchRow, 'reps')) }
  console.log(`contrast, set to do next, suggested: kg ${suggestedNext.kg.contrast}:1 (${suggestedNext.kg.text} on ${suggestedNext.kg.behind}), reps ${suggestedNext.reps.contrast}:1`)
  console.log(`contrast, later open set, suggested: kg ${suggestedLater.kg.contrast}:1 (${suggestedLater.kg.text} on ${suggestedLater.kg.behind}), reps ${suggestedLater.reps.contrast}:1`)
  check('the set to do next reads at full strength', suggestedNext.kg.text === '#f4f5f2' && suggestedNext.reps.text === '#f4f5f2' && suggestedNext.kg.contrast >= 7 && suggestedNext.reps.contrast >= 7, JSON.stringify(suggestedNext))
  check('later open sets read at secondary strength, never in the decoration grey', suggestedLater.kg.text === '#a4a8a1' && suggestedLater.reps.text === '#a4a8a1' && suggestedLater.kg.contrast >= 4.5 && suggestedLater.reps.contrast >= 4.5, JSON.stringify(suggestedLater))
  check('a suggestion sits in a dashed outline', suggestedNext.kg.border === 'dashed' && !suggestedNext.kg.filled && suggestedLater.kg.border === 'dashed' && !suggestedLater.kg.filled, JSON.stringify([suggestedNext.kg, suggestedLater.kg]))

  await cell(benchRow, 'weightKg').tap()
  await pad('Weight · Set 1').waitFor()
  await settle(600)
  check('the pad shows the plates for a barbell lift', await page.getByRole('button', { name: /Plates per side/ }).isVisible())
  await shot('04-pad-weight')
  await type(['8', '5'])
  check('typing replaces the suggestion', (await cell(benchRow, 'weightKg').innerText()).trim() === '85', await cell(benchRow, 'weightKg').innerText())
  await key('Add 2.5').tap()
  await settle(300)
  check('the step key adds 2.5', (await cell(benchRow, 'weightKg').innerText()).trim() === '87.5', await cell(benchRow, 'weightKg').innerText())
  check('later sets follow the changed weight', (await cell(benchNext, 'weightKg').innerText()).trim() === '87.5', await cell(benchNext, 'weightKg').innerText())
  await key('Next').tap()
  await pad('Reps · Set 1').waitFor()
  await settle(300)
  await type(['7'])
  check('Next moves on to reps', (await cell(benchRow, 'reps').innerText()).trim() === '7')
  await shot('05-pad-reps')
  await key('Next').tap()
  await pad('Weight · Set 2').waitFor()
  await settle(300)
  check('Next moves on to the next set', await pad('Weight · Set 2').isVisible())
  await shot('06-pad-next-set')
  await dismiss()

  // ── Plate calculator ────────────────────────────────────────────────────────

  await cell(benchRow, 'weightKg').tap()
  await pad('Weight · Set 1').waitFor()
  await settle(500)
  await page.getByRole('button', { name: /Plates per side/ }).tap()
  await page.getByRole('dialog', { name: 'Plates' }).waitFor()
  await settle(700)
  check('the plate calculator shows plates per side', await page.getByRole('figure', { name: /on each side/ }).isVisible())
  await shot('07-plates')
  await page.getByRole('button', { name: 'Increase Weight' }).tap()
  await settle(400)
  await shot('07b-plates-stepped')
  await page.getByRole('button', { name: 'Use 90 kg' }).tap()
  await settle(900)
  check('a weight chosen in the calculator goes into the field', (await cell(benchRow, 'weightKg').innerText()).trim() === '90')
  check('and closes the pad', (await page.getByRole('dialog').count()) === 0)
  // Back to the weight typed before.
  await cell(benchRow, 'weightKg').tap()
  await pad('Weight · Set 1').waitFor()
  await settle(300)
  await type(['8', '7', 'Decimal point', '5'])
  await dismiss()

  // A typed value is a filled field; the set after it, which only follows it, is still an outlined suggestion.
  const typed = await look(cell(benchRow, 'weightKg'))
  const stillSuggested = await look(cell(benchNext, 'weightKg'))
  console.log(`contrast, typed value: ${typed.contrast}:1 (${typed.text} on ${typed.behind})`)
  check('a typed value is told from a suggestion by its filled box', typed.filled && typed.border === 'solid' && typed.text === '#f4f5f2' && typed.contrast >= 7 && !stillSuggested.filled && stillSuggested.border === 'dashed', JSON.stringify([typed, stillSuggested]))
  await shot('07c-typed-and-suggested')

  // ── Tick sets: tint, rest timer, placeholders accepted ──────────────────────

  for (let i = 0; i < work0; i++) {
    await rows(0).nth(i).getByRole('checkbox').tap()
    await settle(250)
  }
  // The first tick makes Finish the screen's lime action, without changing its size.
  await settle(300)
  const finishStarted = await finishButton()
  check('the first ticked set turns Finish lime', work0 === 0 || (finishStarted.started && finishStarted.lime && finishStarted.width === finishAtStart.width), JSON.stringify([finishAtStart, finishStarted]))
  await benchRow.getByRole('checkbox').tap()
  await settle(700)
  check('a ticked row is marked done', (await benchRow.getAttribute('data-done')) === 'true')
  check('and Finish is lime from then on', (await finishButton()).lime)
  const ticked = await look(cell(benchRow, 'weightKg'))
  console.log(`contrast, ticked set: ${ticked.contrast}:1 (${ticked.text} on ${ticked.behind})`)
  check('a ticked set drops its boxes and keeps full strength', ticked.border === 'none' && !ticked.filled && ticked.contrast >= 7, JSON.stringify(ticked))
  const nowNext = await look(cell(page.locator('[data-set-id][data-next="true"]'), 'weightKg'))
  check('the next open set takes over as the one at full strength', nowNext.text === '#f4f5f2' && nowNext.contrast >= 7, JSON.stringify(nowNext))
  check('ticking starts the rest timer', await dock.isVisible())
  check('ticking gives a success haptic', await page.evaluate(() => window.__vibrations.some((p) => Array.isArray(p) && p.length === 3)))
  await benchRow.getByRole('button', { name: /^Record:/ }).waitFor()
  check('a record set shows a badge', await benchRow.getByRole('button', { name: /^Record:/ }).isVisible())
  await shot('08-set-done-rest-dock')
  await benchRow.getByRole('button', { name: /^Record:/ }).tap()
  await settle(400)
  check('the badge says which records', /Heaviest weight/.test(await page.getByRole('tooltip').innerText()))
  await shot('08b-record-tooltip')
  await page.keyboard.press('Escape')
  await settle(300)

  const before = await dock.getByRole('button', { name: 'Open the rest timer' }).innerText()
  await dock.getByRole('button', { name: '15 seconds more' }).tap()
  await settle(500)
  workout = await withApp((app) => app.useActiveWorkout.getState().rest)
  check('plus adds time to the rest', workout && workout.totalSec > 120, JSON.stringify(workout))
  await dock.getByRole('button', { name: '15 seconds less' }).tap()
  await settle(300)
  await dock.getByRole('button', { name: 'Open the rest timer' }).tap()
  await page.getByRole('dialog', { name: 'Rest timer' }).waitFor()
  await settle(900)
  check('the rest sheet shows the ring', await page.getByRole('img', { name: /^Rest, / }).last().isVisible())
  const restSheet = page.getByRole('dialog', { name: 'Rest timer' })
  check('the rest sheet words the screen switch as the settings do', (await restSheet.getByRole('switch', { name: 'Keep the screen on' }).count()) === 1 && (await restSheet.getByText('While a workout is open').isVisible()))
  await shot('09-rest-sheet')
  await dismiss()
  await dock.getByRole('button', { name: 'Skip rest' }).tap()
  await settle(600)
  check('skip ends the rest', (await dock.count()) === 0, before)

  // A rest that runs out: cue, a moment of "rest over", then it clears itself.
  await page.evaluate(() => {
    window.__vibrations.length = 0
    window.__tones = 0
  })
  await withApp((app) => app.useActiveWorkout.getState().startRest(2))
  await settle(2700)
  check('the dock says when the rest is over', /Rest over/i.test(await dock.innerText()), await dock.innerText().catch(() => 'no dock'))
  check('rest end vibrates', await page.evaluate(() => window.__vibrations.some((p) => Array.isArray(p) && p.length === 5)))
  check('rest end plays a cue', await page.evaluate(() => window.__tones >= 2), String(await page.evaluate(() => window.__tones)))
  await shot('09b-rest-over')
  await settle(6200)
  check('a finished rest clears itself', (await dock.count()) === 0)
  check('the screen is kept awake during a session', await page.evaluate(() => !navigator.wakeLock || window.__wakeLocks > 0))

  // The next set: tick without typing, the placeholders are accepted.
  const placeholderReps = (await cell(benchNext, 'reps').innerText()).trim()
  await benchNext.getByRole('checkbox').tap()
  await settle(600)
  workout = await activeWorkout()
  const second = workout.exercises[0].sets[work0 + 1]
  check('ticking accepts the placeholders', second.done && second.weightKg === 87.5 && String(second.reps) === placeholderReps, JSON.stringify(second))
  await dock.getByRole('button', { name: 'Skip rest' }).tap()
  await settle(400)

  // Editing a ticked set.
  await cell(benchRow, 'reps').tap()
  await pad('Reps · Set 1').waitFor()
  await settle(300)
  await type(['9'])
  await dismiss()
  workout = await activeWorkout()
  check('a ticked set can be edited', workout.exercises[0].sets[work0].reps === 9 && workout.exercises[0].sets[work0].done)

  // ── Second exercise: log by pad, add a set, remove it ───────────────────────

  await card(1).scrollIntoViewIfNeeded()
  await settle(300)
  const work1 = await firstWorkingRow(1)
  const rowB = rows(1).nth(work1)
  await cell(rowB, 'weightKg').tap()
  await page.getByRole('dialog', { name: /^Weight · Set 1$/ }).waitFor()
  await settle(400)
  await type(['7', '0'])
  await key('Next').tap()
  await settle(300)
  await type(['1', '0'])
  await dismiss()
  await rowB.getByRole('checkbox').tap()
  await settle(600)
  workout = await activeWorkout()
  check('sets are logged on a second exercise', workout.exercises[1].sets[work1].done && workout.exercises[1].sets[work1].weightKg === 70 && workout.exercises[1].sets[work1].reps === 10)
  await dock.getByRole('button', { name: 'Skip rest' }).tap()
  await settle(400)

  const countBefore = await rows(1).count()
  await card(1).getByRole('button', { name: 'Add set' }).tap()
  await settle(700)
  check('add set appends a row', (await rows(1).count()) === countBefore + 1)
  const added = rows(1).nth(countBefore)
  check('the new row copies the last one as its placeholder', (await cell(added, 'weightKg').innerText()).trim() !== '')
  await added.scrollIntoViewIfNeeded()
  await shot('10-set-added')
  let box = await added.boundingBox()
  await swipe(box.x + box.width - 60, box.y + box.height / 2, box.x + 10, box.y + box.height / 2 + 2, 14)
  await settle(900)
  check('swiping a row away deletes it', (await rows(1).count()) === countBefore)
  check('a delete can be undone', await toast.getByRole('button', { name: 'Undo' }).isVisible())
  await shot('11-set-removed')
  await toast.getByRole('button', { name: 'Undo' }).tap()
  await settle(700)
  check('undo puts the set back', (await rows(1).count()) === countBefore + 1)
  box = await rows(1).nth(countBefore).boundingBox()
  await swipe(box.x + box.width - 60, box.y + box.height / 2, box.x + 10, box.y + box.height / 2 + 2, 14)
  await settle(900)

  // A short swipe only reveals Delete.
  box = await rows(1).nth(countBefore - 1).boundingBox()
  await swipe(box.x + box.width - 40, box.y + box.height / 2, box.x + box.width - 150, box.y + box.height / 2 + 1, 10)
  await settle(600)
  check('a short swipe reveals the delete action', await card(1).getByRole('button', { name: 'Delete', exact: true }).last().isVisible())
  await shot('11b-swipe-revealed')
  await page.touchscreen.tap(70, 14) // the status line: nothing to press there
  await settle(500)
  check('and a tap elsewhere closes it', (await rows(1).count()) === countBefore)

  // ── Notes ───────────────────────────────────────────────────────────────────

  await card(1).getByRole('button', { name: /^Options for/ }).tap()
  await settle(700)
  await page.getByRole('button', { name: /Add note/ }).tap()
  await page.getByRole('dialog', { name: 'Notes' }).waitFor()
  await settle(700)
  await page.getByRole('textbox', { name: 'This workout' }).fill('Straps on the last set.')
  await page.getByRole('textbox', { name: 'Pinned' }).fill('Flat back, pull to the hip.')
  await shot('11c-notes')
  await page.getByRole('button', { name: 'Done', exact: true }).tap()
  await settle(900)
  check('a session note shows on the exercise', await card(1).getByRole('button', { name: /^Note: Straps on the last set/ }).isVisible())
  check('a pinned note shows on the exercise', await card(1).getByRole('button', { name: /^Pinned note: Flat back/ }).isVisible())
  const pinned = await withApp((app, id) => app.exercisesRepo.getMeta(id), (await activeWorkout()).exercises[1].exerciseId)
  check('the pinned note is stored with the exercise', pinned?.note === 'Flat back, pull to the hip.', JSON.stringify(pinned))
  await card(1).scrollIntoViewIfNeeded()
  await page.evaluate(() => document.querySelector('.screen-body').scrollBy(0, -12))
  await settle(400)
  await shot('11d-notes-on-card')

  // ── Set type ────────────────────────────────────────────────────────────────

  await rows(1).nth(work1 + 1).getByRole('button', { name: /Change type/ }).tap()
  await page.getByRole('dialog', { name: 'Set 2' }).waitFor()
  await settle(600)
  await shot('12-set-type')
  await page.getByRole('radio', { name: /To failure/ }).tap()
  await settle(600)
  workout = await activeWorkout()
  check('the type badge changes the set type', workout.exercises[1].sets[work1 + 1].type === 'failure')

  // ── Options: rest time, warm-ups, superset, reorder ─────────────────────────

  await card(1).getByRole('button', { name: /^Options for/ }).tap()
  await page.getByRole('dialog').first().waitFor()
  await settle(700)
  await shot('13-exercise-menu')
  await page.getByRole('button', { name: /Rest time/ }).tap()
  await page.getByRole('dialog', { name: 'Rest time' }).waitFor()
  await settle(700)
  await page.getByRole('button', { name: '3:00', exact: true }).tap()
  await settle(400)
  await shot('14-rest-time')
  await dismiss()
  workout = await activeWorkout()
  check('rest length is set per exercise', workout.exercises[1].restSec === 180, String(workout.exercises[1].restSec))

  await card(2).scrollIntoViewIfNeeded()
  await card(2).getByRole('button', { name: /^Options for/ }).tap()
  await settle(700)
  await page.getByRole('button', { name: /Add warm-up sets/ }).tap()
  await page.getByRole('dialog', { name: 'Warm-up sets' }).waitFor()
  await settle(700)
  await shot('15-warmups')
  const warmBefore = (await activeWorkout()).exercises[2].sets.length
  await page.getByRole('button', { name: /^Add \d+ warm-up sets?$/ }).tap()
  await settle(800)
  workout = await activeWorkout()
  check('warm-up sets go in front of the working sets', workout.exercises[2].sets.length > warmBefore && workout.exercises[2].sets[0].type === 'warmup')

  await card(2).getByRole('button', { name: /^Options for/ }).tap()
  await settle(700)
  await page.getByRole('button', { name: /Superset with/ }).tap()
  await page.getByRole('dialog', { name: 'Superset' }).waitFor()
  await settle(600)
  await page.getByRole('dialog', { name: 'Superset' }).getByRole('checkbox').nth(2).tap()
  await settle(300)
  await shot('16-superset-sheet')
  await page.getByRole('button', { name: /^Superset 2 exercises$/ }).tap()
  await settle(900)
  workout = await activeWorkout()
  check('a superset ties two exercises together', workout.exercises[2].supersetId !== undefined && workout.exercises[2].supersetId === workout.exercises[3].supersetId)
  check('the superset is drawn as a bracket', (await page.locator('[data-superset-bracket]').count()) === 1)
  await card(2).scrollIntoViewIfNeeded()
  await page.evaluate(() => document.querySelector('.screen-body').scrollBy(0, -70))
  await settle(500)
  await shot('17-superset-bracket')

  await page.getByRole('button', { name: 'Note', exact: true }).scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: 'Note', exact: true }).tap()
  await page.getByRole('dialog', { name: 'Workout note' }).waitFor()
  await settle(700)
  await page.getByRole('textbox', { name: 'Workout note' }).fill('Slept badly, kept it short.')
  await page.getByRole('button', { name: 'Done', exact: true }).tap()
  await settle(700)
  check('the session note is kept with the workout', (await activeWorkout()).note === 'Slept badly, kept it short.')

  await page.getByRole('button', { name: 'Reorder' }).scrollIntoViewIfNeeded()
  await settle(300)
  await shot('18-session-end')

  // The last row of the last exercise: the pad opens and the row is moved clear of it.
  const lastCard = (await cards.count()) - 1
  const lastRow = rows(lastCard).last()
  await cell(lastRow, 'weightKg').tap()
  await page.getByRole('dialog', { name: /^Weight · / }).waitFor()
  await settle(900)
  const rowBox = await lastRow.boundingBox()
  const padBox = await page.getByRole('dialog', { name: /^Weight · / }).boundingBox()
  check('the row being edited stays visible above the pad', rowBox.y + rowBox.height <= padBox.y + 1, `${Math.round(rowBox.y + rowBox.height)} vs ${Math.round(padBox.y)}`)
  await shot('18b-pad-at-end')
  await dismiss()
  await page.getByRole('button', { name: 'Reorder' }).tap()
  await page.getByRole('dialog', { name: 'Reorder' }).waitFor()
  await settle(700)
  const orderBefore = (await activeWorkout()).exercises.map((e) => e.exerciseId)
  const grip = page.getByRole('dialog', { name: 'Reorder' }).getByRole('button', { name: 'Reorder' }).last()
  box = await grip.boundingBox()
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + 18, y: box.y + 18 }] })
  for (let i = 1; i <= 14; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + 18, y: box.y + 18 - i * 6 }] })
    await page.waitForTimeout(16)
  }
  await settle(200)
  await shot('19-reorder-drag')
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await settle(700)
  const orderAfter = (await activeWorkout()).exercises.map((e) => e.exerciseId)
  check('dragging reorders the exercises', orderBefore.join() !== orderAfter.join())
  await dismiss()

  // ── Reload mid-session ──────────────────────────────────────────────────────

  const beforeReload = await activeWorkout()
  await page.reload({ waitUntil: 'networkidle' })
  await session.waitFor()
  await settle(1200)
  const afterReload = await activeWorkout()
  check('a reload restores the session', JSON.stringify(afterReload) === JSON.stringify(beforeReload))
  const doneRows = await page.locator('[data-set-id][data-done="true"]').count()
  const doneSets = afterReload.exercises.flatMap((e) => e.sets).filter((s) => s.done).length
  check('ticked sets are still ticked after the reload', doneRows === doneSets && doneSets >= 4, `${doneRows} rows, ${doneSets} sets`)
  check('typed values are still there after the reload', (await cell(rows(0).nth(work0), 'weightKg').innerText()).trim() === '87.5')
  await shot('20-after-reload')

  // ── Minimise: the mini-bar on other screens ─────────────────────────────────

  // A rest in progress shows in the bar.
  await withApp((app) => app.useActiveWorkout.getState().startRest(95))
  await page.getByRole('button', { name: 'Minimise' }).tap()
  await page.waitForURL((url) => url.pathname === '/')
  await settle(900)
  const bar = page.getByRole('link', { name: /Workout in progress/ })
  check('the mini-bar shows on other screens', await bar.isVisible())
  check('the mini-bar shows the rest', /Rest/.test(await bar.innerText()), await bar.innerText())
  // The bar is the kit's frosted chrome, like the tab bar under it: its fill, not the blur, is what hides the page.
  const frost = await bar.evaluate((element) => {
    const probe = document.body.appendChild(document.createElement('div'))
    probe.className = 'glass'
    const read = (el) => ({ fill: getComputedStyle(el).backgroundColor, filter: getComputedStyle(el).backdropFilter })
    const found = { bar: read(element), kit: read(probe) }
    probe.remove()
    return found
  })
  const fillAlpha = /^rgba\(.+,\s*([\d.]+)\)$/.exec(frost.bar.fill)
  const through = fillAlpha ? 1 - Number(fillAlpha[1]) : frost.bar.fill.startsWith('rgb(') ? 0 : 1
  console.log(`mini-bar: fill ${frost.bar.fill}, ${(through * 100).toFixed(1)}% of the page shows through without the blur`)
  check("the mini-bar is the kit's glass", frost.bar.fill === frost.kit.fill && frost.bar.filter === frost.kit.filter && /blur\(/.test(frost.bar.filter), JSON.stringify(frost))
  check('without the blur at most 5% of the page shows through the mini-bar', through <= 0.0501, `${(through * 100).toFixed(1)}%`)
  // While resting the bar still names the exercise and the set that are next, and the set is never the part that is cut.
  const resting = await miniBar()
  check('while resting the mini-bar names the next exercise on its first line', resting.title !== '' && resting.title !== 'Rest' && /\(.+\)$/.test(resting.title), JSON.stringify(resting))
  check('and the set that is next, in full', /^Rest, then (Set|Warm-up|Drop set) \d+/.test(resting.set) && resting.setCut === false, JSON.stringify(resting))
  await shot('21-minibar-rest')
  await withApp((app) => app.useActiveWorkout.getState().skipRest())
  await settle(500)
  check('the mini-bar shows the next set', /Set \d/.test(await bar.innerText()), await bar.innerText())
  check('with the same exercise on its first line as while resting', (await miniBar()).title === resting.title)
  await shot('22-minibar')
  await bar.tap()
  await session.waitFor()
  await settle(900)
  check('the mini-bar returns to the logger', new URL(page.url()).pathname === '/workout')
  check('no mini-bar on the logger', (await page.getByRole('link', { name: /Workout in progress/ }).count()) === 0)

  // ── Finish ──────────────────────────────────────────────────────────────────

  const beforeFinish = await activeWorkout()
  const expected = beforeFinish.exercises.flatMap((e) => e.sets).filter((s) => s.done && s.type !== 'warmup').length
  await page.getByRole('button', { name: 'Finish' }).tap()
  await page.getByRole('alertdialog').waitFor()
  await settle(500)
  check('finish asks about unticked sets', /unticked/.test(await page.getByRole('alertdialog').innerText()))
  await shot('23-finish-confirm')
  await page.getByRole('button', { name: 'Keep going' }).tap()
  await settle(500)
  check('keep going stays in the session', await session.isVisible())
  await page.getByRole('button', { name: 'Finish' }).tap()
  await page.getByRole('alertdialog').waitFor()
  await page.getByRole('button', { name: 'Finish anyway' }).tap()
  await page.waitForURL(/\/workout\/summary\//)
  await page.locator('[data-workout-summary]').waitFor()
  // A record was set: the numbers count up and the confetti is in the air about a second in.
  await settle(1050)
  await shot('24-summary-arriving')
  await settle(2200)
  check('finishing lands on the summary', /\/workout\/summary\//.test(page.url()))
  const summaryId = page.url().split('/').pop()
  const stored = await withApp((app, id) => app.workoutsRepo.get(id), summaryId)
  check('the workout is saved', stored?.name === 'Upper A' && stored.totals.sets === expected, `${stored?.totals.sets} of ${expected}`)
  check('the session is over', (await activeWorkout()) === null)
  check('the summary shows the volume', stored.totals.volumeKg > 0 && (await page.getByText('Volume', { exact: true }).first().isVisible()))
  // The showpiece number is in dot-matrix, which has no comma: its thousands are set apart by a narrow gap.
  const headline = await page.locator('[data-summary-stat="Volume"]').evaluate((block) => {
    const number = block.querySelector('number-flow-react')
    const group = number?.shadowRoot?.querySelector('[part~="group"]')
    const digit = number?.shadowRoot?.querySelector('[part~="digit"]')
    return {
      value: Number(block.dataset.value),
      face: number ? getComputedStyle(number).fontFamily : '',
      gap: group ? Math.round(group.getBoundingClientRect().width * 10) / 10 : null,
      drawn: group ? getComputedStyle(group).visibility !== 'hidden' : null,
      digit: digit ? Math.round(digit.getBoundingClientRect().width * 10) / 10 : 0,
    }
  })
  check('the headline is the stored volume, in dot-matrix', headline.value === Math.round(stored.totals.volumeKg) && /Doto/.test(headline.face), JSON.stringify(headline))
  check('and sets its thousands apart with a narrow gap', headline.value >= 1000 && headline.gap !== null && headline.drawn === false && headline.gap > 4 && headline.gap < headline.digit, JSON.stringify(headline))
  check('the summary offers to update the routine', await page.getByRole('heading', { name: 'Update Upper A?' }).isVisible())
  await shot('25-summary')

  // The whole summary in one image.
  const fullHeight = await page.evaluate(() => {
    const body = document.querySelector('.screen-body')
    return Math.ceil(body.scrollHeight + body.getBoundingClientRect().top + 110)
  })
  await page.setViewportSize({ width: VIEWPORT.width, height: Math.min(fullHeight, 6000) })
  await settle(900)
  await shot('26-summary-full')
  await page.setViewportSize(VIEWPORT)
  await settle(400)

  // Effort and notes are saved with the workout.
  const slider = page.getByRole('slider', { name: 'Workout effort' })
  await slider.scrollIntoViewIfNeeded()
  box = await slider.boundingBox()
  const track = await page.locator('[data-vaul-no-drag]').filter({ has: slider }).boundingBox()
  await page.touchscreen.tap(track.x + track.width * 0.78, box.y + box.height / 2)
  await settle(600)
  const notes = page.getByRole('textbox', { name: 'Notes' })
  await notes.fill('Bench moved well.')
  await notes.blur()
  await settle(900)
  const rated = await withApp((app, id) => app.workoutsRepo.get(id), summaryId)
  check('effort is saved', rated.effort >= 7 && rated.effort <= 9, String(rated.effort))
  check('the session note is saved', rated.note === 'Bench moved well.')
  await shot('27-summary-effort')

  await page.getByRole('button', { name: 'Update routine' }).scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: 'Update routine' }).tap()
  await settle(900)
  check('the routine update is confirmed', await toast.filter({ hasText: 'Upper A updated' }).isVisible())
  const routine = await withApp((app, id) => app.routinesRepo.get(id), stored.routineId)
  check('the routine follows the session', routine.exercises.some((e) => e.supersetId !== undefined))

  await page.getByRole('button', { name: 'Done' }).tap()
  await page.waitForURL((url) => url.pathname === '/')
  check('done leaves for Today', true)

  // A second session of the same routine is compared with the first.
  await open(`/workout?routine=${stored.routineId}`)
  await session.waitFor()
  await settle(900)
  check('a link can start a routine', (await activeWorkout())?.routineId === stored.routineId && new URL(page.url()).search === '')
  const w = await firstWorkingRow(0)
  await rows(0).nth(w).getByRole('checkbox').tap()
  await settle(500)
  await page.getByRole('button', { name: 'Finish' }).tap()
  await page.getByRole('alertdialog').waitFor()
  await page.getByRole('button', { name: 'Finish anyway' }).tap()
  await page.locator('[data-workout-summary]').waitFor()
  await settle(2000)
  check('the summary compares with the last session', await page.getByText(/^Against /).isVisible())
  // One way of writing each value, in the headline numbers and in the comparison.
  const written = (locator) => locator.evaluate((element) => `${element.dataset.value} ${element.dataset.unit ?? ''}`.trim())
  const timeAbove = await written(page.locator('[data-summary-stat="Time"]'))
  const timeBelow = await written(page.locator('[data-compare="Time"]'))
  check('the length of the workout reads the same in both places', /^\d+ (sec|min)$/.test(timeAbove) && timeAbove === timeBelow && (await page.locator('[data-compare="Time"]').innerText()).replace(/\s+/g, ' ').includes(timeAbove), `${timeAbove} above, ${timeBelow} below`)
  const volumeAbove = await page.locator('[data-summary-stat="Volume"]').getAttribute('data-value')
  const volumeBelow = (await page.locator('[data-compare="Volume"]').getAttribute('data-value')).replace(/,/g, '')
  check('and so does its volume', volumeAbove !== null && volumeAbove === volumeBelow, `${volumeAbove} above, ${volumeBelow} below`)
  await page.getByText(/^Against /).scrollIntoViewIfNeeded()
  await shot('28-summary-comparison')


  // Links that start a workout.
  await open('/workout?program=next')
  await session.waitFor()
  await settle(700)
  workout = await activeWorkout()
  check('a link can start the next program session', workout?.program !== undefined && new URL(page.url()).search === '', JSON.stringify(workout?.program))
  // With a workout running, a start link asks first.
  await open('/workout?start=empty')
  await page.getByRole('alertdialog').waitFor()
  await settle(400)
  check('a start link asks before replacing a running workout', /in progress/.test(await page.getByRole('alertdialog').innerText()))
  await shot('29-start-link-asks')
  await page.getByRole('button', { name: 'Keep going' }).tap()
  await settle(700)
  check('declining keeps the running workout', (await activeWorkout())?.id === workout.id && new URL(page.url()).search === '')
  await withApp((app) => app.useActiveWorkout.getState().discard())
  await open(`/workout?repeat=${summaryId}`)
  await session.waitFor()
  await settle(700)
  check('a link can repeat a past workout', (await activeWorkout())?.exercises.length === stored.exercises.length)
  await withApp((app) => app.useActiveWorkout.getState().discard())
  await open('/workout?routine=nothing-here')
  await settle(900)
  check('a link to a missing routine says so', await toast.filter({ hasText: 'Could not start the workout' }).isVisible())
  check('without vibrating a page nobody has touched', (await page.evaluate(() => window.__blockedVibrations)) === 0)
  check('and leaves the start screen', await page.getByRole('button', { name: 'Start an empty workout' }).isVisible())
}

// ═══ Part 2: an empty database ══════════════════════════════════════════════

async function emptyDatabase() {
  let workout
  await withApp(async (app) => {
    await app.clearAllData()
  })
  await open('/workout')
  check('empty database: the start screen explains routines', await page.getByText('No routines yet').isVisible())
  await shot('30-empty-start')
  await page.getByRole('button', { name: 'Start an empty workout' }).tap()
  await session.waitFor()
  await settle(900)
  check('empty database: an empty session starts', await page.getByText('No exercises yet').isVisible())
  await shot('31-empty-session')

  // Add exercises through the picker: choose two, confirm.
  await page.getByRole('button', { name: 'Add exercises' }).tap()
  const pickerRows = page.locator('[data-testid="picker-list"] button[aria-pressed]')
  await pickerRows.first().waitFor()
  await settle(700)
  const picked = [await pickerRows.nth(0).innerText(), await pickerRows.nth(1).innerText()].map((text) => text.split('\n')[0])
  await pickerRows.nth(0).tap()
  await pickerRows.nth(1).tap()
  await settle(500)
  await shot('32-picker')
  await page.locator('[data-testid="picker-add"]').tap()
  await settle(1200)
  workout = await activeWorkout()
  const pickedNames = await withApp((app, ids) => ids.map((id) => app.exerciseName(id)), workout.exercises.map((e) => e.exerciseId))
  check('the picker adds the chosen exercises in order', pickedNames.length === 2 && pickedNames.join('|') === picked.join('|'), `${pickedNames.join('|')} vs ${picked.join('|')}`)
  await shot('32b-exercises-added')

  // An exercise added on the way brings the rest and the weight step set for it on its own page.
  await withApp((app) => app.exercisesRepo.setDefaults('barbell-bench-press', { restSec: 195, incrementKg: 1.25 }))
  await withApp((app) => {
    const entry = app.useActiveWorkout.getState().workout.exercises.find((e) => e.exerciseId === 'barbell-bench-press')
    if (entry) app.useActiveWorkout.getState().removeExercise(entry.id)
  })
  await page.getByRole('button', { name: 'Add exercise', exact: true }).tap()
  await pickerRows.first().waitFor()
  await settle(600)
  await page.getByLabel('Search exercises').fill('bench press barbell')
  await settle(500)
  await pickerRows.first().tap()
  await page.locator('[data-testid="picker-add"]').tap()
  await settle(1200)
  workout = await activeWorkout()
  const ownBench = workout.exercises.findIndex((e) => e.exerciseId === 'barbell-bench-press')
  check('an exercise added on the way brings its own rest', ownBench >= 0 && workout.exercises[ownBench].restSec === 195, JSON.stringify(workout.exercises[ownBench]))
  const ownHeader = ownBench >= 0 ? await card(ownBench).locator('header').innerText() : ''
  check('and its card shows that rest', /Rest 3:15/i.test(ownHeader), ownHeader.replace(/\n/g, ' '))
  await cell(rows(ownBench).nth(0), 'weightKg').tap()
  await pad('Weight · Set 1').waitFor()
  await settle(500)
  await type(['6', '0'])
  await key('Add 1.25').tap()
  await settle(300)
  const stepped = (await cell(rows(ownBench).nth(0), 'weightKg').innerText()).trim()
  check('and steps its weight by its own step', stepped === '61.25', stepped)
  await shot('32c-own-defaults')
  await key('Next').tap()
  await pad('Reps · Set 1').waitFor()
  await settle(300)
  await type(['8'])
  await dismiss()
  // The rest timer runs for it.
  await rows(ownBench).nth(0).getByRole('checkbox').tap()
  await settle(600)
  const ownRest = await withApp((app) => app.useActiveWorkout.getState().rest?.totalSec)
  check('and rests for that long', ownRest === 195, String(ownRest))
  await withApp((app) => app.useActiveWorkout.getState().skipRest())
  await withApp((app) => app.useActiveWorkout.getState().removeExercise(app.useActiveWorkout.getState().workout.exercises.find((e) => e.exerciseId === 'barbell-bench-press').id))
  await settle(500)

  // One of each tracking type, so every kind of row is on screen.
  await withApp(async (app) => {
    await app.ensureLibrary()
    const ids = ['barbell-squat', 'pull-up', 'assisted-pull-up', 'push-up', 'plank', 'cycling', 'dumbbell-farmers-walk']
    const have = new Set(app.useActiveWorkout.getState().workout.exercises.map((e) => e.exerciseId))
    const exercises = ids.filter((id) => !have.has(id)).map((id) => app.peekExercise(id)).filter(Boolean)
    await app.useActiveWorkout.getState().addExercises(exercises)
  })
  await settle(900)
  workout = await activeWorkout()
  check('exercises of every tracking type are in the session', workout.exercises.length >= 7, String(workout.exercises.length))
  const indexOf = (exerciseId) => workout.exercises.findIndex((e) => e.exerciseId === exerciseId)

  // A first-time exercise: no suggestion, no previous. Ticking an empty set is refused and opens the pad.
  const squat = indexOf('barbell-squat')
  await card(squat).scrollIntoViewIfNeeded()
  await rows(squat).nth(0).getByRole('checkbox').tap()
  await settle(700)
  check('an empty set cannot be ticked: the pad opens instead', await pad('Weight · Set 1').isVisible())
  await type(['6', '0'])
  await key('Next').tap()
  await settle(300)
  await type(['8'])
  await dismiss()
  await rows(squat).nth(0).getByRole('checkbox').tap()
  await settle(500)
  await rows(squat).nth(1).getByRole('checkbox').tap()
  await settle(500)
  workout = await activeWorkout()
  check('a first set carries its weight to the next', workout.exercises[squat].sets[1].done && workout.exercises[squat].sets[1].weightKg === 60)
  await page.evaluate(() => document.querySelector('.screen-body').scrollTo(0, 0))
  await settle(500)
  await shot('33-first-time-exercise')

  // Timed set with the stopwatch.
  const plank = indexOf('plank')
  await card(plank).scrollIntoViewIfNeeded()
  await settle(300)
  await rows(plank).nth(0).getByRole('button', { name: /Start a stopwatch/ }).tap()
  await settle(2300)
  await card(plank).scrollIntoViewIfNeeded()
  await shot('34-stopwatch-running')
  await rows(plank).nth(0).getByRole('button', { name: /Stop the stopwatch/ }).tap()
  await settle(600)
  workout = await activeWorkout()
  check('the stopwatch times and completes a set', workout.exercises[plank].sets[0].done && workout.exercises[plank].sets[0].durationSec >= 2, JSON.stringify(workout.exercises[plank].sets[0]))

  // A running stopwatch survives a reload.
  await rows(plank).nth(1).getByRole('button', { name: /Start a stopwatch/ }).tap()
  await settle(600)
  await page.reload({ waitUntil: 'networkidle' })
  await session.waitFor()
  await settle(1500)
  await card(plank).scrollIntoViewIfNeeded()
  check('a running stopwatch survives a reload', await rows(plank).nth(1).getByRole('button', { name: /Stop the stopwatch/ }).isVisible())
  await rows(plank).nth(1).getByRole('button', { name: /Stop the stopwatch/ }).tap()
  await settle(500)
  workout = await activeWorkout()
  check('and still times the set', workout.exercises[plank].sets[1].done && workout.exercises[plank].sets[1].durationSec >= 2, JSON.stringify(workout.exercises[plank].sets[1]))

  // Cardio: distance, then minutes and seconds.
  const cycling = indexOf('cycling')
  await card(cycling).scrollIntoViewIfNeeded()
  await cell(rows(cycling).nth(0), 'distanceM').tap()
  await pad('Distance · Set 1').waitFor()
  await settle(300)
  await type(['1', '2', 'Decimal point', '5'])
  await key('Next').tap()
  await pad('Minutes · Set 1').waitFor()
  await type(['3', '1'])
  await key('Next').tap()
  await pad('Seconds · Set 1').waitFor()
  await type(['3', '0'])
  await shot('35-pad-cardio')
  await dismiss()
  workout = await activeWorkout()
  check('cardio takes a distance and a time', workout.exercises[cycling].sets[0].distanceM === 12500 && workout.exercises[cycling].sets[0].durationSec === 1890, JSON.stringify(workout.exercises[cycling].sets[0]))
  await rows(cycling).nth(0).getByRole('checkbox').tap()
  await settle(400)

  // Bodyweight variants.
  const pullUp = indexOf('pull-up')
  await card(pullUp).scrollIntoViewIfNeeded()
  await cell(rows(pullUp).nth(0), 'reps').tap()
  await settle(500)
  await type(['8'])
  await dismiss()
  await rows(pullUp).nth(0).getByRole('checkbox').tap()
  await settle(400)
  await card(pullUp).scrollIntoViewIfNeeded()
  await page.evaluate(() => document.querySelector('.screen-body').scrollBy(0, -12))
  await settle(400)
  await shot('36-tracking-bodyweight')
  await card(plank).scrollIntoViewIfNeeded()
  await page.evaluate(() => document.querySelector('.screen-body').scrollBy(0, -12))
  await settle(400)
  await shot('37-tracking-timed')

  // Pounds: the same session, shown and typed in pounds.
  await withApp((app) => app.settingsRepo.setWeightUnit('lb'))
  await settle(700)
  await card(squat).scrollIntoViewIfNeeded()
  const lbText = (await cell(rows(squat).nth(0), 'weightKg').innerText()).trim()
  check('pounds: stored kilograms are shown in pounds', lbText === '132.3', lbText)
  await cell(rows(squat).nth(2), 'weightKg').tap()
  await pad('Weight · Set 3').waitFor()
  await settle(300)
  await type(['1', '3', '5'])
  await shot('38-pounds')
  await dismiss()
  workout = await activeWorkout()
  check('pounds: a typed weight is stored in kilograms', Math.abs(workout.exercises[squat].sets[2].weightKg - 61.235) < 0.01, String(workout.exercises[squat].sets[2].weightKg))
  await withApp((app) => app.settingsRepo.setWeightUnit('kg'))
  await settle(500)

  // Replace an exercise through the picker: it keeps its place and its number of sets.
  const assisted = indexOf('assisted-pull-up')
  const setsBefore = workout.exercises[assisted].sets.length
  await card(assisted).scrollIntoViewIfNeeded()
  await card(assisted).getByRole('button', { name: /^Options for/ }).tap()
  await settle(700)
  await page.getByRole('button', { name: /Replace exercise/ }).tap()
  const single = page.locator('[data-testid="picker-list"] button')
  await single.first().waitFor()
  await settle(700)
  await page.getByRole('searchbox', { name: 'Search exercises' }).fill('chin up assisted')
  await settle(700)
  const replacement = (await single.first().innerText()).split('\n')[0]
  await shot('38b-picker-replace')
  await single.first().tap()
  await settle(1200)
  workout = await activeWorkout()
  const replacedName = await withApp((app, id) => app.exerciseName(id), workout.exercises[assisted].exerciseId)
  check('an exercise can be replaced in place', replacedName === replacement && workout.exercises[assisted].sets.length === setsBefore, `${replacedName} vs ${replacement}`)

  // The rest timer can be started by hand.
  await withApp((app) => app.useActiveWorkout.getState().skipRest())
  await page.getByRole('button', { name: 'Timer', exact: true }).scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: 'Timer', exact: true }).tap()
  await page.getByRole('dialog', { name: 'Rest timer' }).waitFor()
  await settle(800)
  await shot('38c-rest-sheet-idle')
  await page.getByRole('button', { name: '1:00', exact: true }).tap()
  await settle(600)
  check('a rest can be started by hand', (await withApp((app) => app.useActiveWorkout.getState().rest?.totalSec)) === 60)
  await page.getByRole('dialog', { name: 'Rest timer' }).getByRole('button', { name: 'Skip' }).tap()
  await settle(400)
  await dismiss()

  // A superset can be undone.
  const first = (await activeWorkout()).exercises[0].id
  const secondId = (await activeWorkout()).exercises[1].id
  await withApp((app, ids) => app.useActiveWorkout.getState().createSuperset(ids), [first, secondId])
  await settle(500)
  check('supersetted neighbours share one bracket', (await page.locator('[data-superset-bracket]').count()) === 1)
  await card(0).scrollIntoViewIfNeeded()
  await card(0).getByRole('button', { name: /^Options for/ }).tap()
  await settle(700)
  await page.getByRole('button', { name: /Change superset/ }).tap()
  await page.getByRole('dialog', { name: 'Superset' }).waitFor()
  await settle(600)
  await page.getByRole('dialog', { name: 'Superset' }).getByRole('checkbox', { checked: true }).tap()
  await settle(300)
  await page.getByRole('button', { name: 'Remove from superset' }).tap()
  await settle(700)
  workout = await activeWorkout()
  check('a superset can be undone', workout.exercises.every((e) => e.supersetId === undefined) && (await page.locator('[data-superset-bracket]').count()) === 0)

  // Remove an exercise, then undo.
  const count = workout.exercises.length
  await card(count - 1).scrollIntoViewIfNeeded()
  await card(count - 1).getByRole('button', { name: /^Options for/ }).tap()
  await settle(700)
  await page.getByRole('button', { name: 'Remove exercise' }).tap()
  await settle(800)
  check('an exercise can be removed', (await activeWorkout()).exercises.length === count - 1)
  await toast.getByRole('button', { name: 'Undo' }).tap()
  await settle(700)
  check('and put back', (await activeWorkout()).exercises.length === count)

  // A session under way opens on the set to do next, not at the top.
  await withApp((app) => {
    const store = app.useActiveWorkout.getState()
    const entries = store.workout.exercises
    for (const entry of entries.slice(0, entries.length - 1)) {
      for (const set of entry.sets) {
        if (set.done) continue
        store.updateSet(entry.id, set.id, { weightKg: 20, reps: 5, durationSec: 30, distanceM: 20 })
        store.completeSet(entry.id, set.id, { rest: false })
      }
    }
  })
  await page.reload({ waitUntil: 'networkidle' })
  await session.waitFor()
  await settle(1200)
  const nextBox = await page.locator('[data-set-id][data-next="true"]').boundingBox()
  check('a session under way opens on the set to do next', nextBox !== null && nextBox.y > 56 && nextBox.y + nextBox.height < VIEWPORT.height - 100, JSON.stringify(nextBox))
  await shot('38d-opens-on-next-set')

  // Rename, then discard asks first.
  await page.evaluate(() => document.querySelector('.screen-body').scrollTo(0, 0))
  await page.getByLabel('Workout name').fill('First session')
  await page.getByLabel('Workout name').blur()
  await settle(300)
  check('the workout can be renamed', (await activeWorkout()).name === 'First session')
  await page.getByRole('button', { name: 'Discard' }).scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: 'Discard' }).tap()
  await page.getByRole('alertdialog').waitFor()
  await settle(500)
  check('discard asks for confirmation', /Discard this workout\?/.test(await page.getByRole('alertdialog').innerText()))
  await shot('39-discard-confirm')
  await page.getByRole('button', { name: 'Keep going' }).tap()
  await settle(500)
  check('declining keeps the workout', (await activeWorkout()) !== null)

  // Finish the first workout ever and keep it as a routine.
  await page.getByRole('button', { name: 'Finish' }).tap()
  await page.getByRole('alertdialog').waitFor()
  await page.getByRole('button', { name: 'Finish anyway' }).tap()
  await page.locator('[data-workout-summary]').waitFor()
  await settle(2200)
  check('empty database: the first workout reaches its summary', /\/workout\/summary\//.test(page.url()))
  await shot('40-empty-summary')
  await page.getByRole('button', { name: 'Save', exact: true }).scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: 'Save', exact: true }).tap()
  await settle(900)
  const routines = await withApp((app) => app.routinesRepo.list())
  check('a workout without a routine can be kept as one', routines.length === 1 && routines[0].name === 'First session', JSON.stringify(routines.map((r) => r.name)))
  await shot('41-saved-as-routine')

  // A workout that is not there: what is missing, why, and one plain button to where workouts are.
  await open('/workout/summary/nothing-here')
  check('an unknown workout shows a designed state', await page.getByText('This workout is not here').isVisible())
  const back = page.locator('.screen-body a')
  check('with one plain button to History', (await back.count()) === 1 && (await back.getAttribute('href')) === '/history' && (await back.evaluate((node) => getComputedStyle(node).backgroundColor !== 'rgb(200, 255, 46)')))
  await shot('42-summary-missing')

  // The mini-bar with a long exercise name, while resting: the name is cut, the set never is.
  await withApp(async (app) => {
    await app.ensureLibrary()
    const store = app.useActiveWorkout.getState()
    await store.startEmpty({ name: 'Long names' })
    await app.useActiveWorkout.getState().addExercises([app.peekExercise('dumbbell-single-arm-overhead-triceps-extension')])
    const entry = app.useActiveWorkout.getState().workout.exercises[0]
    for (const set of entry.sets) app.useActiveWorkout.getState().updateSet(entry.id, set.id, { weightKg: 102.5, reps: 12 })
    app.useActiveWorkout.getState().completeSet(entry.id, entry.sets[0].id)
  })
  await open('/train')
  await page.getByRole('link', { name: /Workout in progress/ }).waitFor()
  await settle(600)
  const long = await miniBar()
  check('a long exercise name is cut on the mini-bar', long.titleCut === true && long.title.startsWith('Single Arm Overhead'), JSON.stringify(long))
  check('and the set under it never is', long.setCut === false && /^Rest, then Set 2/.test(long.set) && /102\.5 kg × 12$/.test(long.detail), JSON.stringify(long))
  await shot('43-minibar-long-name')
  await withApp((app) => app.useActiveWorkout.getState().discard())

  // Discard for real, from a fresh session.
  await open('/workout?start=empty')
  await session.waitFor()
  await settle(600)
  await page.getByRole('button', { name: 'Discard' }).tap()
  await page.getByRole('alertdialog').waitFor()
  await page.getByRole('button', { name: 'Discard', exact: true }).last().tap()
  await settle(1200)
  check('discarding ends the session', (await activeWorkout()) === null)
}

await withApp(async (app) => {
  await app.clearAllData()
})
await browser.close()

console.log(`${saved.length} screenshots in ${SHOTS}`)
console.log(`${passed} checks passed.`)
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`)
  for (const problem of problems) console.error('  ' + problem)
  process.exit(1)
}
console.log('No console errors.')
