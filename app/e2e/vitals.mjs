/**
 * Browser check of the vitals feature: blood markers (`/body/vitals`,
 * `/body/vitals/:markerId`, `/body/vitals/import`) and recovery
 * (`/body/recovery`).
 *
 *   npm run dev -- --port 5186          (in another terminal)
 *   node e2e/vitals.mjs
 *
 * Runs every screen at 412x915 on the demo data set and on an empty
 * database, adds a result by hand, imports a pathology PDF and completes a
 * check-in. The PDF is generated here with invented values (see
 * `syntheticReportPdf`, which imports the TypeScript fixture directly and so
 * needs Node 22.18 or later). Screenshots go outside the repository. Exits 1
 * when a check fails or the page logs an error.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5186
 *   SHOTS     output folder, default e2e/.shots/vitals
 *   DSF       device scale factor, default 1
 *   ONLY      comma-separated step names: run just those (demo, empty, manual, import, recovery)
 *   PDF       path of a PDF to import instead of the generated one (local checks only)
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5186'
const SHOTS = process.env.SHOTS ?? fileURLToPath(new URL('./.shots/vitals', import.meta.url))
const DSF = Number(process.env.DSF ?? 1)
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null
const VIEWPORT = { width: 412, height: 915 }
const TIMEOUT = 30_000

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
page.setDefaultTimeout(TIMEOUT)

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

/** The whole screen, however long: the viewport grows to the scroll area's content. */
async function shotFull(name) {
  const height = await page.evaluate(() => {
    const body = document.querySelector('.screen-body')
    return body ? Math.ceil(body.scrollHeight + body.getBoundingClientRect().top + 8) : 0
  })
  if (height > VIEWPORT.height) {
    await page.setViewportSize({ width: VIEWPORT.width, height: Math.min(height, 15000) })
    await page.waitForTimeout(500)
  }
  await shot(name)
  await page.setViewportSize(VIEWPORT)
  await page.waitForTimeout(200)
}

let passed = 0
function check(name, ok, detail = '') {
  if (ok) passed += 1
  else problems.push(`check failed: ${name}${detail ? ` (${detail})` : ''}`)
}

const settle = (ms = 900) => page.waitForTimeout(ms)

async function open(route) {
  await page.goto(BASE_URL + route, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  // Let entrance animations and chart draw-ins finish.
  await settle(1200)
}

/** Run code against the app's own data layer (the dev server serves the modules the app imports). */
async function withData(fn, arg) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await page.evaluate(fn, arg)
    } catch (error) {
      // A cold dev server reloads the page once while it pre-bundles dependencies.
      if (attempt >= 3) throw error
      await page.waitForTimeout(1500)
    }
  }
}

/**
 * The demo data set. With `beforeHour` it is seeded as if the clock had not
 * passed that hour today: the seed gives today its check-in from 07:30, and a
 * step that makes the day's first check-in needs a day that has none yet.
 */
async function seedDemo(beforeHour = null) {
  await page.goto(`${BASE_URL}/body/vitals`, { waitUntil: 'networkidle' })
  await withData(async (hour) => {
    const { seedDemoData } = await import('/src/data/seed/index.ts')
    if (hour === null) return seedDemoData()
    const early = new Date()
    early.setHours(hour, 0, 0, 0)
    return seedDemoData({ now: Math.min(Date.now(), early.getTime()) })
  }, beforeHour)
}

async function seedEmpty() {
  await page.goto(`${BASE_URL}/body/vitals`, { waitUntil: 'networkidle' })
  await withData(async () => {
    const { clearAllData } = await import('/src/data/seed/index.ts')
    const { settingsRepo } = await import('/src/data/repos/index.ts')
    await clearAllData()
    // An onboarded profile, so nothing redirects to the first-run flow.
    await settingsRepo.completeOnboarding()
  })
}

const run = (step) => !ONLY || ONLY.includes(step)

/**
 * A text PDF from fixed-width pages: Courier 9pt, one text run per cell, the
 * way laboratories' practice-software reports are built. No library needed.
 */
function textPdf(pages) {
  const CHAR = 5.4
  const LEFT = 90
  const TOP = 752
  const PITCH = 9.7
  const escape = (text) => text.replace(/[\\()]/g, (c) => `\\${c}`)
  const objects = []
  const add = (body) => objects.push(body)
  add('<< /Type /Catalog /Pages 2 0 R >>')
  add('') // the page tree, filled in below
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>')
  const kids = []
  for (const lines of pages) {
    let stream = ''
    lines.forEach((line, row) => {
      for (const cell of line.matchAll(/\S+(?: \S+)*/g)) {
        const x = (LEFT + cell.index * CHAR).toFixed(2)
        const y = (TOP - row * PITCH).toFixed(2)
        stream += `BT /F1 9 Tf 1 0 0 1 ${x} ${y} Tm (${escape(cell[0])}) Tj ET\n`
      }
    })
    const content = add(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}endstream`)
    kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${content} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`))
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`

  let out = '%PDF-1.4\n'
  const offsets = []
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out, 'latin1'))
    out += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = Buffer.byteLength(out, 'latin1')
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) out += `${String(offset).padStart(10, '0')} 00000 n \n`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

/** The synthetic report of the parser tests (invented values), as a PDF. */
async function syntheticReportPdf() {
  const { AU_CUMULATIVE } = await import('../src/features/vitals/lib/__fixtures__/labReports.ts')
  const file = path.join(SHOTS, 'synthetic-report.pdf')
  writeFileSync(file, textPdf(AU_CUMULATIVE.split('\f').map((page) => page.split('\n'))))
  return file
}

const toastText = async () => (await page.locator('[data-sonner-toast]').allInnerTexts()).join(' | ')
/** A marker's tile in its category. (A marker out of range has a second tile in the group pinned above the categories.) */
const tile = (name) => page.locator('[data-vitals-group] a[aria-label^="' + name + ',"]')
const top = async (locator) => (await locator.boundingBox())?.y ?? Infinity
const sheet = (name) => page.getByRole('dialog', { name })

// ── Demo data: every screen ─────────────────────────────────────────────────

if (run('demo')) {
  await seedDemo()

  await open('/body/vitals')
  await shot('vitals-overview')
  await shotFull('vitals-overview-full')
  check('overview states that ranges are not medical advice', await page.getByText('not medical advice').first().isVisible())
  const tiles = await page.locator('[data-vitals-group] a[href^="/body/vitals/"]').count()
  check('one tile per marker of the demo data', tiles === 47, String(tiles))
  check('the in-range bar is drawn', await page.getByRole('img', { name: /of 47 markers in range/ }).isVisible())
  check('creatinine reads high', /High/.test((await tile('Creatinine').getAttribute('aria-label')) ?? ''))

  // The one result that needs attention is not left for the reader to find among 47 tiles.
  const pinned = page.locator('[data-vitals="pinned"]')
  const pinnedTiles = pinned.locator('a[href^="/body/vitals/"]')
  check('the out-of-range markers are pinned in a group of their own', (await pinned.getByText('Out of range · 1').count()) === 1 && (await pinnedTiles.count()) === 1)
  check('the pinned group holds creatinine', /^Creatinine, .*High/.test((await pinnedTiles.first().getAttribute('aria-label')) ?? ''))
  check('the pinned group sits under the filters, above every category', (await top(page.getByRole('radiogroup', { name: 'Show' }))) < (await top(pinned)) && (await top(pinned)) < (await top(page.locator('[data-vitals-group]').first())))
  check('the pinned tile is on the first screen', (await top(pinnedTiles.first())) < VIEWPORT.height - 100, String(await top(pinnedTiles.first())))
  check('the categories below keep every marker', (await tile('Creatinine').count()) === 1)
  check('the summary names the marker that is out of range', (await page.locator('[data-vitals="out-of-range-names"]').innerText()) === 'Creatinine is high.', await page.locator('[data-vitals="out-of-range-names"]').innerText())
  // Adding is not this screen's primary action: the header button is the neutral one.
  check('the header add button is not lime', !(await page.getByRole('button', { name: 'Add results' }).evaluate((el) => getComputedStyle(el).backgroundColor.includes('200, 255, 46'))))

  await page.getByRole('radio', { name: /Out of range/ }).tap()
  await settle(500)
  await shot('vitals-filter-out')
  check('out-of-range filter leaves only those markers', (await page.locator('a[href^="/body/vitals/"]').count()) === 1)
  check('a filtered list has no pinned group', (await pinned.count()) === 0)
  await page.getByRole('radio', { name: /Improving/ }).tap()
  await settle(500)
  await shot('vitals-filter-improving')
  const improving = await page.locator('a[href^="/body/vitals/"]').count()
  check('improving filter shows markers that moved the right way', improving > 0 && improving < 47, String(improving))
  await page.getByRole('radio', { name: /^All/ }).tap()
  await page.getByRole('group', { name: 'Category' }).getByRole('button', { name: 'Liver' }).tap()
  await settle(500)
  await shot('vitals-category')
  check('a category chip narrows the list', (await page.locator('a[href^="/body/vitals/"]').count()) === 5)
  await page.getByRole('group', { name: 'Category' }).getByRole('button', { name: 'All' }).tap()

  // The filters stay in reach while the tiles scroll under them.
  await page.evaluate(() => document.querySelector('.screen-body').scrollTo({ top: 900 }))
  await settle(500)
  await shot('vitals-overview-scrolled')
  check('the filter bar sticks under the header', await page.getByRole('radiogroup', { name: 'Show' }).isVisible())

  // A lab report opens in a sheet, and its details can be changed.
  const reportRow = page.getByRole('list').last().getByRole('button').first()
  await reportRow.scrollIntoViewIfNeeded()
  await reportRow.tap()
  await settle(700)
  await shot('vitals-report-sheet')
  check('report sheet lists its results', await sheet(/2026/).getByText(/\d+ results/).first().isVisible())
  await page.getByRole('button', { name: 'Edit details' }).tap()
  await sheet('Report details').waitFor()
  await settle(600)
  await shot('vitals-report-details')
  await sheet('Report details').getByRole('button', { name: /2026/ }).tap()
  await settle(600)
  await shot('day-picker')
  await page.keyboard.press('Escape')
  await settle(400)
  await sheet('Report details').getByLabel('Laboratory').fill('Demo Lab North')
  await sheet('Report details').getByRole('button', { name: 'Save changes' }).tap()
  await settle(800)
  check('report details are saved', await page.getByText('Demo Lab North').first().isVisible())
  await page.keyboard.press('Escape')
  await settle(500)

  // One marker of each kind: out of range, one-sided range, optimal band, single result.
  for (const id of ['creatinine', 'ldl_cholesterol', 'ferritin', 'lpa']) {
    await open(`/body/vitals/${id}`)
    await shotFull(`marker-${id}`)
  }
  await open('/body/vitals/creatinine')
  check('marker screen shows the history chart', await page.getByRole('group', { name: /Creatinine over time/ }).isVisible())
  // The chart agrees with the summary above it: the latest result carries the colour of its status.
  const latestTone = async () => [await page.locator('[data-history-point]').getAttribute('data-history-point'), await page.locator('[data-history-value]').getAttribute('data-history-value')].join()
  check('an out-of-range result is coral on its chart', (await latestTone()) === 'coral,coral', await latestTone())
  check('its value label is drawn in coral', await page.locator('[data-history-value]').evaluate((el) => getComputedStyle(el).backgroundColor === 'rgb(255, 90, 82)'))
  check('marker screen explains the marker', await page.getByText('A waste product of muscle').isVisible())
  // The catalogue's other unit.
  await page.getByRole('radio', { name: 'mg/dL' }).tap()
  await settle(600)
  await shot('marker-unit-switched')
  check('switching the unit converts the value', /1\.1\d/.test(await page.locator('.display.text-6xl').innerText()))
  await page.getByRole('radio', { name: 'µmol/L' }).tap()
  await settle(300)

  // Overview tile to marker and back.
  await open('/body/vitals')
  await tile('Ferritin').scrollIntoViewIfNeeded()
  await tile('Ferritin').tap()
  await page.waitForURL('**/body/vitals/ferritin')
  await settle(700)
  check('a tile opens its marker', await page.getByRole('heading', { name: 'Ferritin', level: 1 }).isVisible())
  const ferritinTone = await page.locator('[data-history-value]').getAttribute('data-history-value')
  check('an in-range result is mint on its chart', ferritinTone === 'mint', String(ferritinTone))
  await page.getByRole('button', { name: 'Back' }).tap()
  await page.waitForURL('**/body/vitals')

  await open('/body/recovery')
  await shot('recovery')
  await shotFull('recovery-full')
  check('recovery shows the readiness gauge', await page.getByRole('img', { name: /^Readiness/ }).isVisible())
  check('recovery shows the body map', await page.getByRole('group', { name: 'Freshness of each muscle' }).isVisible())
}

// ── Adding, editing and deleting a result by hand ───────────────────────────

if (run('manual')) {
  await seedDemo()
  await open('/body/vitals')

  await page.getByRole('button', { name: 'Add results' }).tap()
  await settle(600)
  await shot('add-sheet')
  await page.getByRole('button', { name: /Enter a result/ }).tap()
  await sheet('Add result').waitFor()
  await settle(600)
  await shot('result-sheet-empty')

  // Saving without a marker or a value explains what is missing.
  await sheet('Add result').getByRole('button', { name: 'Save', exact: true }).tap()
  await settle(300)
  check('an empty form says what is missing', await page.getByText('Pick a marker').last().isVisible())

  await page.getByRole('button', { name: 'Marker' }).tap()
  await sheet('Marker').waitFor()
  await settle(500)
  await shot('marker-picker')
  await page.getByRole('searchbox', { name: 'Search markers' }).fill('ferr')
  await settle(300)
  await shot('marker-picker-search')
  await page.getByRole('option', { name: /^Ferritin/ }).tap()
  await settle(500)
  await sheet('Add result').getByLabel('Value').fill('134')
  await sheet('Add result').getByLabel('Laboratory').fill('Harbour Test Lab')
  await sheet('Add result').getByLabel('Range low').fill('30')
  await sheet('Add result').getByLabel('Range high').fill('300')
  await settle(400)
  await shot('result-sheet-filled')
  await sheet('Add result').getByRole('button', { name: 'Save', exact: true }).tap()
  await settle(900)
  check('saving a result confirms it', /Ferritin saved/.test(await toastText()), await toastText())
  check('the tile shows the new value', /134/.test((await tile('Ferritin').getAttribute('aria-label')) ?? ''))

  await open('/body/vitals/ferritin')
  await shotFull('marker-after-add')
  const results = page.getByRole('list').last()
  check('the new result is listed with its laboratory', await results.getByText('Harbour Test Lab').isVisible())
  check('four results now', (await results.getByRole('button').count()) >= 4)

  // Edit it: the value was mistyped.
  await results.getByRole('button', { name: /Harbour Test Lab/ }).tap()
  await sheet('Edit result').waitFor()
  await settle(500)
  await shot('result-sheet-edit')
  await sheet('Edit result').getByLabel('Value').fill('128')
  await sheet('Edit result').getByRole('button', { name: 'Save changes' }).tap()
  await settle(900)
  check('editing changes the value', /128/.test(await page.locator('.display.text-6xl').innerText()), await page.locator('.display.text-6xl').innerText())

  // Delete it from the edit sheet, then undo.
  await results.getByRole('button', { name: /Harbour Test Lab/ }).tap()
  await sheet('Edit result').waitFor()
  await settle(400)
  await sheet('Edit result').getByRole('button', { name: 'Delete result' }).tap()
  await settle(900)
  check('deleting removes the result', (await results.getByText('Harbour Test Lab').count()) === 0)
  await page.locator('[data-sonner-toast]').getByRole('button', { name: 'Undo' }).tap()
  await settle(900)
  check('undo brings it back', await results.getByText('Harbour Test Lab').isVisible())

  // A marker the catalogue does not have.
  await open('/body/vitals')
  await page.getByRole('button', { name: 'Add results' }).tap()
  await page.getByRole('button', { name: /Enter a result/ }).tap()
  await sheet('Add result').waitFor()
  await page.getByRole('button', { name: 'Marker' }).tap()
  await sheet('Marker').waitFor()
  await page.getByRole('searchbox', { name: 'Search markers' }).fill('Bicarbonate')
  await settle(300)
  await page.getByRole('button', { name: /Track “Bicarbonate”/ }).tap()
  await settle(400)
  await sheet('Add result').getByLabel('Value').fill('26')
  await sheet('Add result').getByLabel('Unit').fill('mmol/L')
  await sheet('Add result').getByLabel('Range low').fill('22')
  await sheet('Add result').getByLabel('Range high').fill('32')
  await sheet('Add result').getByRole('button', { name: 'Save', exact: true }).tap()
  await settle(900)
  check('a custom marker gets its own tile', /In range/.test((await tile('Bicarbonate').getAttribute('aria-label')) ?? ''))
  await tile('Bicarbonate').scrollIntoViewIfNeeded()
  await tile('Bicarbonate').tap()
  await page.waitForURL('**/body/vitals/custom*')
  await settle(700)
  await shotFull('marker-custom')
}

// ── Recovery: check-in and cardio ───────────────────────────────────────────

if (run('recovery')) {
  await seedDemo(6)
  await open('/body/recovery')
  const gauge = page.getByRole('img', { name: /^Readiness/ })
  const before = await gauge.getAttribute('aria-label')

  const started = Date.now()
  await page.getByRole('button', { name: 'Check in' }).tap()
  await sheet('Check-in').waitFor()
  await settle(700)
  await shot('checkin-sheet')
  // A usual morning: a quarter of an hour less sleep, more energy, a little sore.
  await page.getByRole('button', { name: 'Decrease Hours slept' }).tap()
  await page.getByRole('slider', { name: 'Sleep quality' }).press('ArrowRight')
  await page.getByRole('slider', { name: 'Energy' }).press('ArrowRight')
  await page.getByRole('slider', { name: 'Soreness' }).press('ArrowRight')
  await page.getByRole('slider', { name: 'Mood' }).press('ArrowRight')
  await page.getByRole('button', { name: 'Add resting heart rate' }).tap()
  await page.getByRole('button', { name: 'Add hrv' }).tap()
  // A reading can be typed on the keypad as well as stepped.
  await page.getByRole('button', { name: /^HRV: \d+\. Edit$/ }).tap()
  await sheet('HRV').waitFor()
  await settle(400)
  await shot('checkin-keypad')
  for (const key of ['6', '8']) await sheet('HRV').getByRole('button', { name: key, exact: true }).tap()
  await sheet('HRV').getByRole('button', { name: 'Done' }).last().tap()
  await settle(1000)
  check('the keypad sets an optional reading', await page.getByRole('button', { name: 'HRV: 68. Edit' }).isVisible())
  await settle(300)
  await shotFull('checkin-sheet-filled')
  check('the sheet previews the readiness score', /Low|Moderate|Good|High/i.test(await sheet('Check-in').locator('[aria-live="polite"]').last().innerText()))
  await page.getByRole('button', { name: 'Save check-in' }).tap()
  await settle(1200)
  const elapsed = (Date.now() - started) / 1000
  check('a check-in is saved', /Checked in/.test(await toastText()), await toastText())
  check('a scripted check-in fits in twenty seconds', elapsed < 20, `${elapsed.toFixed(1)} s`)
  const after = await gauge.getAttribute('aria-label')
  check('readiness is rescored from the check-in', before !== after, `${before} -> ${after}`)
  check('the call to action becomes an edit', await page.getByRole('button', { name: /Edit today/ }).isVisible())
  const contributors = await page.getByRole('img', { name: /scores \d+ of 100/ }).count()
  check('every contributor of the check-in is named', contributors >= 7, String(contributors))
  await shot('recovery-checked-in')
  await shotFull('recovery-checked-in-full')

  // The check-in can be reopened and holds what was saved.
  await page.getByRole('button', { name: /Edit today/ }).tap()
  await sheet('Check-in').waitFor()
  await settle(600)
  check('reopening shows the saved readings', await page.getByRole('group', { name: 'Resting heart rate' }).isVisible())
  await page.keyboard.press('Escape')
  await settle(500)

  // Tap a muscle on the body map.
  const point = await page.evaluate(() => {
    const group = document.querySelector('g[aria-label^="Quads"]')
    group.scrollIntoView({ block: 'center' })
    const plate = group.querySelector('path')
    const bounds = plate.getBBox()
    const p = plate.ownerSVGElement.createSVGPoint()
    for (let k = 0; k < 60; k++) {
      p.x = bounds.x + bounds.width * (0.25 + 0.5 * Math.random())
      p.y = bounds.y + bounds.height * (0.25 + 0.5 * Math.random())
      if (plate.isPointInFill(p)) break
    }
    const onScreen = p.matrixTransform(plate.getScreenCTM())
    return { x: onScreen.x, y: onScreen.y }
  })
  await settle(300)
  await page.touchscreen.tap(point.x, point.y)
  await settle(400)
  await shot('recovery-muscle-selected')
  check('a tapped muscle shows its freshness', (await page.locator('[aria-live="polite"]', { hasText: /Quads/i }).count()) > 0)

  // Log a run.
  const log = page.getByRole('button', { name: 'Log', exact: true })
  await log.scrollIntoViewIfNeeded()
  await log.tap()
  await sheet('Log cardio').waitFor()
  await settle(600)
  await shot('cardio-sheet')
  // Duration by keypad, then nudged by the stepper.
  await page.getByRole('button', { name: 'Duration: 30. Edit' }).tap()
  await sheet('Duration').waitFor()
  await settle(400)
  for (const key of ['4', '0']) await sheet('Duration').getByRole('button', { name: key, exact: true }).tap()
  await sheet('Duration').getByRole('button', { name: 'Done' }).last().tap()
  await settle(1000)
  check('the keypad sets the duration', await page.getByRole('button', { name: 'Duration: 40. Edit' }).isVisible())
  await page.getByRole('button', { name: 'Decrease Duration' }).tap()
  await sheet('Log cardio').getByLabel('Distance').fill('6.2')
  await sheet('Log cardio').getByLabel('Average heart rate').fill('148')
  await page.getByRole('button', { name: 'Log session' }).tap()
  await settle(900)
  check('a cardio session is logged', /Run logged/.test(await toastText()), await toastText())
  check('the session shows with its pace', await page.getByText(/Today · 35m · 5:39 \/km · 148 bpm/).isVisible())
  await page.getByText(/Today · 35m/).scrollIntoViewIfNeeded()
  await shot('recovery-cardio')

  // Change it, then delete it and undo.
  await page.getByRole('button', { name: /Today · 35m/ }).tap()
  await sheet('Edit session').waitFor()
  await settle(500)
  await shot('cardio-sheet-edit')
  await sheet('Edit session').getByRole('button', { name: 'Ride' }).tap()
  await sheet('Edit session').getByLabel('Distance').fill('14.5')
  await page.getByRole('button', { name: 'Save changes' }).tap()
  await settle(900)
  check('an edited session shows its new type and speed', await page.getByText(/Today · 35m · 24\.9 km\/h · 148 bpm/).isVisible())
  await page.getByRole('button', { name: /Today · 35m/ }).tap()
  await sheet('Edit session').waitFor()
  await settle(400)
  await page.getByRole('button', { name: 'Delete session' }).tap()
  await settle(900)
  check('a deleted session leaves the list', (await page.getByText(/Today · 35m/).count()) === 0)
  await page.locator('[data-sonner-toast]').getByRole('button', { name: 'Undo' }).tap()
  await settle(900)
  check('undo restores the session', await page.getByText(/Today · 35m/).isVisible())
}

// ── Empty database ──────────────────────────────────────────────────────────

if (run('empty')) {
  await seedEmpty()

  await open('/body/vitals')
  await shot('empty-vitals')
  check('empty overview says what it is for', await page.getByText('No lab results yet').isVisible())
  check('empty overview offers the first action', await page.getByRole('button', { name: 'Add results' }).isVisible())
  check('empty overview keeps the disclaimer', await page.getByText('not medical advice').isVisible())

  await open('/body/vitals/ferritin')
  await shot('empty-marker')
  check('a marker without results explains itself', await page.getByText('No results for Ferritin yet').isVisible())
  await open('/body/vitals/not-a-marker')
  await shot('empty-marker-unknown')
  check('an unknown marker is handled', await page.getByText('This marker is not here').isVisible())
  check('and offers the way back to the markers, not in lime', await page.getByRole('link', { name: 'All markers' }).evaluate((el) => !getComputedStyle(el).backgroundColor.includes('200, 255, 46')))

  await open('/body/recovery')
  await shot('empty-recovery')
  await shotFull('empty-recovery-full')
  check('empty recovery invites a check-in', await page.getByRole('button', { name: 'Check in' }).isVisible())
  check('empty recovery has a cardio empty state', await page.getByText('No cardio logged').isVisible())

  // First check-in ever.
  await page.getByRole('button', { name: 'Check in' }).tap()
  await sheet('Check-in').waitFor()
  await settle(600)
  await page.getByRole('button', { name: 'Save check-in' }).tap()
  await settle(1200)
  check('first check-in gives a score', /Readiness \d+ of 100/.test((await page.getByRole('img', { name: /^Readiness/ }).getAttribute('aria-label')) ?? ''))
  await shotFull('empty-recovery-after-checkin')

  // First result ever, by hand.
  await open('/body/vitals')
  await page.getByRole('button', { name: 'Enter one by hand' }).tap()
  await sheet('Add result').waitFor()
  await page.getByRole('button', { name: 'Marker' }).tap()
  await sheet('Marker').waitFor()
  await page.getByRole('searchbox', { name: 'Search markers' }).fill('ldl')
  await settle(300)
  await page.getByRole('option', { name: /^LDL cholesterol/ }).tap()
  await settle(400)
  await sheet('Add result').getByLabel('Value').fill('3.4')
  await sheet('Add result').getByRole('button', { name: 'Save', exact: true }).tap()
  await settle(1000)
  await shot('empty-after-first-result')
  check('the first result appears on the overview', /High/.test((await tile('LDL cholesterol').getAttribute('aria-label')) ?? ''))
}

// ── Importing a pathology PDF ───────────────────────────────────────────────

if (run('import')) {
  await seedEmpty()
  const pdf = process.env.PDF ?? (await syntheticReportPdf())

  await open('/body/vitals/import')
  await shot('import-pick')
  check('the import screen asks for a PDF', await page.getByRole('button', { name: 'Choose a PDF' }).isVisible())

  // A file that is not a PDF.
  const notPdf = path.join(SHOTS, 'not-a-report.pdf')
  writeFileSync(notPdf, 'This is plain text, not a PDF.')
  await page.locator('input[type="file"]').setInputFiles(notPdf)
  await page.getByText('This file could not be read').waitFor()
  await shot('import-failed')
  problems.splice(0, problems.length, ...problems.filter((problem) => !/pdf|PDF/.test(problem)))

  // The real flow starts on the overview.
  await open('/body/vitals')
  await page.getByRole('button', { name: 'Add results' }).tap()
  await settle(500)
  await page.locator('input[type="file"]').setInputFiles(pdf)
  await page.getByRole('heading', { name: 'Review import' }).waitFor()
  await settle()
  await shot('import-review')
  await shotFull('import-review-full')

  if (!process.env.PDF) {
    // "Save 40 results" on the button; "0 of 4" beside each group.
    const toSave = async () => Number((await page.getByRole('button', { name: /^(Save \d+ results?|Nothing to save)$/ }).innerText()).replace(/\D+/g, '') || 0)
    const groupSize = async (name) => Number((await page.getByRole('region', { name }).getByText(/^\d+ of \d+$/i).first().innerText()).toLowerCase().split(' of ')[1])
    check('rows to save are counted', (await toSave()) === 40, String(await toSave()))
    check('unmatched rows are counted', (await groupSize('Unmatched rows')) === 4)
    check('held-back rows are counted', (await groupSize('Held back')) === 5)
    check('the laboratory was read from the report', (await page.getByLabel('Laboratory').inputValue()) === 'Example Clinical Labs')
    check('held-back rows start unticked', (await page.getByRole('region', { name: 'Held back' }).getByRole('checkbox', { checked: true }).count()) === 0)

    // Correct a row.
    await page.getByRole('button', { name: /^Sodium, 140/ }).tap()
    await sheet('Sodium').waitFor()
    await settle(500)
    await shot('import-row-sheet')
    await sheet('Sodium').getByLabel('Value').fill('141')
    await sheet('Sodium').getByRole('button', { name: 'Done' }).tap()
    await settle(500)
    check('an edited row shows its new value', await page.getByRole('button', { name: /^Sodium, 141/ }).isVisible())

    // Map an unmatched row to a catalogue marker.
    await page.getByRole('button', { name: /^Adj\.Ca/ }).tap()
    await sheet('Adj.Ca').waitFor()
    await settle(400)
    await sheet('Adj.Ca').getByRole('button', { name: /Pick a marker/ }).tap()
    await sheet('Marker').waitFor()
    await settle(400)
    await shot('import-map-marker')
    await page.getByRole('searchbox', { name: 'Search markers' }).fill('ionized')
    await settle(300)
    await page.getByRole('option', { name: /^Ionized calcium/ }).tap()
    await settle(400)
    await sheet('Adj.Ca').getByRole('button', { name: 'Done' }).tap()
    await settle(500)
    check('a mapped row joins the matched rows', (await groupSize('Unmatched rows')) === 3)

    // Keep another as its own marker, and leave one matched row out.
    await page.getByRole('checkbox', { name: 'Include Bicarbonate' }).tap()
    await page.getByRole('checkbox', { name: 'Include Basophils' }).tap()
    await settle(400)
    check('the total follows the ticks', (await toSave()) === 41, String(await toSave()))
    await page.getByRole('region', { name: 'Unmatched rows' }).scrollIntoViewIfNeeded()
    await shot('import-unmatched')

    await page.getByRole('button', { name: /^Save 41 results/ }).tap()
    await page.waitForURL('**/body/vitals')
    await settle(1200)
    check('the import is saved', /41 results saved/.test(await toastText()), await toastText())
    await shot('import-saved-overview')
    await shotFull('import-saved-overview-full')
    check('imported markers show on the overview', /141/.test((await tile('Sodium').getAttribute('aria-label')) ?? ''))
    check('a value keeps the unit it was reported in', /0\.45/.test((await tile('Hematocrit').getAttribute('aria-label')) ?? ''), (await tile('Hematocrit').getAttribute('aria-label')) ?? '')
    check('the custom marker is tracked', (await tile('Bicarbonate').count()) === 1)
    check('held-back results were not saved', (await page.getByText(/Rubella|Varicella|Measles|Influenza|SARS/).count()) === 0)
    const reports = await page.getByRole('region', { name: 'Lab reports' }).getByRole('button').count()
    check('one report per collection day', reports === 3, String(reports))

    // Importing the same file again offers nothing new.
    await page.getByRole('button', { name: 'Add results' }).tap()
    await settle(500)
    await page.locator('input[type="file"]').setInputFiles(pdf)
    await page.getByRole('heading', { name: 'Review import' }).waitFor()
    await settle()
    await shot('import-review-again')
    check('a second import of the same file has little to save', (await toSave()) <= 2, String(await toSave()))

    // Leaving a review asks first: nothing has been saved yet.
    await page.getByRole('button', { name: 'Back' }).tap()
    await page.getByRole('alertdialog').waitFor()
    await settle(400)
    await shot('import-discard')
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).tap()
    await settle(400)
    check('cancelling keeps the review', await page.getByRole('heading', { name: 'Review import' }).isVisible())
    await page.getByRole('button', { name: 'Back' }).tap()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard' }).tap()
    await page.waitForURL('**/body/vitals')
    check('discarding returns to the overview', true)
  }
}

await browser.close()

console.log(`${saved.length} screenshots in ${SHOTS}`)
for (const file of saved) console.log('  ' + path.basename(file))
console.log(`${passed} checks passed.`)
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`)
  for (const problem of problems) console.error('  ' + problem)
  process.exit(1)
}
console.log('No console errors.')
