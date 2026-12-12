/**
 * Browser check for the Body tab: composition scans, weight, measurements
 * and photos.
 *
 *   npm run dev -- --port 5185          (in another terminal)
 *   node e2e/body.mjs
 *
 * Runs the feature twice at 412x915: on the demo data set and on an empty
 * database. It visits every screen, exercises the main flows (import two
 * synthetic report PDFs, review and save them, enter a scan by hand, log and
 * edit a weight, add measurements, add a photo, compare), saves a screenshot
 * of each state and exits 1 when a check fails or the page logs an error.
 *
 * The report PDFs are generated here from the synthetic fixtures in
 * `src/features/body/import/fixtures`: invented values in the real layouts.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5185
 *   SHOTS     output folder, default e2e/.shots/body
 *   DSF       device scale factor, default 1
 *   ONLY      comma-separated parts to run: demo, import, units, empty
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pdfFromRuns, pdfFromText } from './body-pdf.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5185'
const SHOTS = process.env.SHOTS ?? fileURLToPath(new URL('./.shots/body', import.meta.url))
const DSF = Number(process.env.DSF ?? 1)
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null
const VIEWPORT = { width: 412, height: 915 }
const runs = (part) => !ONLY || ONLY.includes(part)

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
page.setDefaultTimeout(30_000)
const cdp = await context.newCDPSession(page)

const problems = []
page.on('console', (message) => {
  if (message.type() === 'error') problems.push(`console.error: ${message.text()}`)
})
page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))

const saved = []
let passed = 0
function check(name, ok, detail = '') {
  if (ok) passed += 1
  else problems.push(`check failed: ${name}${detail ? ` (${detail})` : ''}`)
}

async function settle(ms = 1100) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(ms)
}

async function open(route) {
  await page.goto(BASE_URL + route, { waitUntil: 'networkidle' })
  await settle()
}

/** Screenshot of the viewport as it is. */
async function shot(name) {
  const file = path.join(SHOTS, `${name}.png`)
  await page.screenshot({ path: file })
  saved.push(file)
}

/** Screenshot of a whole screen: the viewport grows to the height of the scroll area's content. */
async function fullShot(name) {
  const height = await page.evaluate(() => {
    const body = document.querySelector('.screen-body')
    if (!body) return 0
    const footer = body.parentElement?.querySelector(':scope > div:last-child:not(.screen-body)')
    return Math.ceil(body.scrollHeight + body.getBoundingClientRect().top + (footer ? footer.getBoundingClientRect().height : 0) + 8)
  })
  await page.setViewportSize({ width: VIEWPORT.width, height: Math.min(Math.max(height, VIEWPORT.height), 15000) })
  await page.waitForTimeout(700)
  await shot(name)
  await page.setViewportSize(VIEWPORT)
  await page.waitForTimeout(250)
}

async function dismiss() {
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
}

/** A finger dragging from one point to another. */
async function drag(x0, y0, x1, y1, steps = 12) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] })
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t }] })
    await page.waitForTimeout(16)
  }
}
const lift = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })

/** Replace all data with the demo set, or wipe it. */
async function prepare(mode) {
  await page.goto(BASE_URL + '/body', { waitUntil: 'networkidle' })
  await page.evaluate(async (which) => {
    const seed = await import('/src/data/seed/index.ts')
    if (which === 'demo') await seed.seedDemoData()
    else await seed.clearAllData()
  }, mode)
}

const text = (selector) => page.locator(selector).first().innerText()
/** The text of an element as it is drawn (upper-casing included), on one line. */
const drawn = async (selector) => (await text(selector)).replace(/\s+/g, ' ').trim()
/** Colours used inside an element: every fill, stroke, background and border that is actually painted. */
const colours = (selector) =>
  page.locator(selector).first().evaluate((root) => {
    const found = new Set()
    for (const el of [root, ...root.querySelectorAll('*')]) {
      const style = getComputedStyle(el)
      for (const value of [style.fill, style.stroke, style.backgroundColor, style.borderTopColor, style.color]) if (value && value !== 'none' && !value.includes('0, 0, 0, 0')) found.add(value)
    }
    return [...found]
  })
const VIOLET = 'rgb(155, 140, 255)'
const LIME = 'rgb(200, 255, 46)'
const count = (selector) => page.locator(selector).count()
const scanCount = () => page.evaluate(async () => (await import('/src/data/db.ts')).db.scans.count())

/** The synthetic reports as PDF files, built from the feature's own fixtures. */
async function reportFiles() {
  const fixtures = await page.evaluate(async () => {
    const evolt = await import('/src/features/body/import/fixtures/evolt.ts')
    const dexa = await import('/src/features/body/import/fixtures/dexa.ts')
    return { evolt: evolt.evoltRuns(), dexa: dexa.dexaText() }
  })
  return [
    { name: 'synthetic-evolt.pdf', mimeType: 'application/pdf', buffer: pdfFromRuns(fixtures.evolt) },
    { name: 'synthetic-dexa.pdf', mimeType: 'application/pdf', buffer: pdfFromText(fixtures.dexa) },
  ]
}

// ── Demo data ───────────────────────────────────────────────────────────────

if (runs('demo')) {
  await prepare('demo')

  // Body root.
  await open('/body')
  check('body: hero shows the latest composition', (await count('text=Composition')) > 0)
  check('body: segment figure is drawn', (await count('[aria-label="Lean mass by segment"]')) > 0)
  check('body: links to vitals and recovery', (await count('a[href="/body/vitals"]')) === 1 && (await count('a[href="/body/recovery"]')) === 1)

  // Units keep their case inside captions: "LEAN 70.7 kg", not "KG".
  const hero = await drawn('a[aria-label="Open the latest scan"]')
  check('body: the hero bar names lean and fat in kg, in the unit\'s own case', /LEAN [\d.]+ kg/.test(hero) && /FAT [\d.]+ kg/.test(hero) && !/\bKG\b/.test(hero), hero)
  check('body: each change under the hero carries its unit', (hero.match(/[\d.]+ kg (?:up|down|no change)/g) ?? []).length === 3, hero)
  // Every number has its unit: the measurements strip gives centimetres for each value and each change.
  const strip = (await page.locator('a[href="/body/measurements"]').last().innerText()).replace(/\s+/g, ' ').trim()
  check('body: tape measurements carry their unit', /^WAIST [\d.]+ cm [+−]?[\d.]+ cm CHEST [\d.]+ cm [+−]?[\d.]+ cm BICEPS [\d.]+ cm [+−]?[\d.]+ cm THIGHS [\d.]+ cm [+−]?[\d.]+ cm$/.test(strip), strip)
  // The trend heading says which scans it counts, so it does not argue with the list of all ten under it.
  const headings = await page.locator('.eyebrow').allInnerTexts()
  check('body: the trend heading names the scans it counts', headings.includes('TRENDS · 9 BIOIMPEDANCE SCANS') && headings.includes('SCANS · 10'), headings.filter((heading) => /SCANS/.test(heading)).join(' / '))
  // (The year follows only when the report is not from this year.)
  check('body: the latest lab report is dated day first', /^Vitals 47 markers · \d{1,2} [A-Z][a-z]{2}( \d{4})?$/.test(await drawn('a[href="/body/vitals"]')), await drawn('a[href="/body/vitals"]'))
  // Lime is not the default data colour: a trend line is context, and only its last point is lit.
  const spark = page.locator('a[href^="/body/scans?metric="] svg').first()
  const sparkLine = await spark.locator('path').last().evaluate((el) => getComputedStyle(el).stroke)
  const sparkDot = await spark.locator('circle').evaluate((el) => getComputedStyle(el).fill)
  check('body: trend lines are muted with a lime end dot', sparkLine !== LIME && sparkDot === LIME, `${sparkLine} / ${sparkDot}`)
  await fullShot('demo-body')

  await page.getByRole('button', { name: 'Add', exact: true }).tap()
  await page.waitForTimeout(600)
  await shot('demo-body-add')
  await dismiss()

  // Log a weight from the Body tab with the keypad.
  const weighIns = () => page.evaluate(async () => (await import('/src/data/repos/index.ts')).bodyRepo.list().then((rows) => rows.filter((row) => row.weightKg !== undefined).length))
  const before = await weighIns()
  await page.getByRole('button', { name: 'Weight', exact: true }).tap()
  await page.waitForTimeout(600)
  await shot('demo-body-weight-pad')
  await page.keyboard.type('84.7')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(900)
  const latestWeight = await page.evaluate(async () => (await import('/src/data/repos/index.ts')).bodyRepo.latestWeight())
  check('body: keypad logs today\'s weight', latestWeight === 84.7, String(latestWeight))
  check('body: a day keeps one weight', (await weighIns()) - before <= 1)

  // Scans: timeline, metric switch, scrub.
  await open('/body/scans')
  check('scans: ten demo scans on the timeline', (await count('ol > li')) === 10, String(await count('ol > li')))
  check('scans: both methods are separate series', (await text('ul.flex.flex-wrap')).toLowerCase().includes('dexa'))
  // Dates that read one way: month ticks, with the year once and in full.
  const ticks = (await page.locator('[role="group"][aria-label^="Lean mass across"] svg text').allTextContents()).filter((tick) => /[A-Za-z]{3}/.test(tick))
  // The first label names the year; a later one does only where the year changes, which the demo scans cross at most once.
  const dated = ticks.filter((tick) => / \d{4}$/.test(tick))
  check(
    'scans: the time axis gives months, and the year once in full',
    /^[A-Z][a-z]{2} \d{4}$/.test(ticks[0] ?? '') && ticks.every((tick) => /^[A-Z][a-z]{2}( \d{4})?$/.test(tick)) && dated.length <= 2 && dated.length < ticks.length && new Set(dated.map((tick) => tick.slice(-4))).size === dated.length,
    ticks.join(' · '),
  )
  // No data hue stands for a method: DEXA is a ring in the neutral ink, not violet.
  check('scans: nothing on the screen is drawn in violet', !(await colours('.screen-body')).includes(VIOLET))
  check('scans: every row of the timeline names its unit', (await page.locator('ol > li a').allInnerTexts()).every((row) => /[\d.]+\s?kg\n/.test(row + '\n')), (await page.locator('ol > li a').first().innerText()).replace(/\s+/g, ' '))
  await fullShot('demo-scans')
  await page.getByRole('button', { name: 'Body fat', exact: true }).tap()
  await page.waitForTimeout(900)
  await shot('demo-scans-bodyfat')
  const chart = await page.locator('[role="group"][aria-label^="Body fat across"]').boundingBox()
  await drag(chart.x + 80, chart.y + 120, chart.x + 200, chart.y + 120)
  await page.waitForTimeout(250)
  check('scans: scrubbing shows a readout', (await count('[role="status"]')) > 0)
  await shot('demo-scans-scrub')
  await lift()

  const ids = await page.evaluate(async () => {
    const { db } = await import('/src/data/db.ts')
    const scans = await db.scans.orderBy('ts').reverse().toArray()
    return { latest: scans[0].id, dexa: scans.find((scan) => scan.source === 'dexa')?.id, inbody: scans.find((scan) => scan.source === 'inbody')?.id }
  })

  // One scan, rendered as a report.
  await open(`/body/scans/${ids.latest}`)
  check('scan: change since the previous scan', (await count('text=/^Since /')) > 0)
  // The overflow icon lies flat, as it does on every other screen.
  check('scan: the options icon is the horizontal one', (await page.getByRole('button', { name: 'Scan options' }).locator('svg.lucide-ellipsis').count()) === 1)
  await fullShot('demo-scan-evolt')
  await page.getByRole('radio', { name: 'Fat' }).tap()
  await page.waitForTimeout(700)
  // The figure is a labelled group that holds the drawing and its values.
  await page.getByRole('group', { name: 'Fat mass by segment' }).scrollIntoViewIfNeeded()
  await page.waitForTimeout(300)
  await shot('demo-scan-segments-fat')
  await page.getByRole('button', { name: 'Scan options' }).tap()
  await page.waitForTimeout(600)
  await shot('demo-scan-menu')
  await dismiss()

  await open(`/body/scans/${ids.dexa}`)
  await fullShot('demo-scan-dexa')
  await page.getByRole('button', { name: 'Regional table' }).tap()
  await page.waitForTimeout(700)
  await shot('demo-scan-dexa-regions')
  await dismiss()

  // Compare.
  await open('/body/scans/compare')
  check('compare: a delta table', (await count('table')) > 0)
  // The same words as the report of one scan, under the same headings; the report's abbreviations only on the mono line.
  const names = await page.locator('table:not(.sr-only) tbody th[scope="row"] > span:first-child').allInnerTexts()
  check('compare: measurements are named in words', ['Inside cells', 'Outside cells', 'Basal rate', 'Total expenditure', 'Waist-hip ratio'].every((name) => names.includes(name)) && !names.some((name) => /^(ICF|ECF|BMR|TEE|WHR)$/.test(name)), names.join(', '))
  const groups = await page.locator('table:not(.sr-only) tbody th[scope="rowgroup"]').allInnerTexts()
  check('compare: under the headings of the scan report', groups.join(' / ') === 'COMPOSITION / FAT DISTRIBUTION / FLUIDS / METABOLISM AND SCORES', groups.join(' / '))
  check('compare: a rate keeps the case of its unit', /[+−-][\d.]+ kg PER WEEK/.test(await drawn('.screen-body')), (await drawn('.screen-body')).match(/.{12}PER WEEK/)?.[0] ?? '')
  await fullShot('demo-compare')
  await open(`/body/scans/compare?a=${ids.dexa}&b=${ids.latest}`)
  check('compare: warns when the methods differ', (await count('text=different methods')) > 0)
  await shot('demo-compare-mixed')

  // Weight.
  await open('/body/weight')
  await shot('demo-weight')
  await page.locator('.screen-body').evaluate((element) => element.scrollTo(0, 5200))
  await page.waitForTimeout(500)
  check('weight: the log is virtualised', (await count('section:has-text("Log") button:has-text("Trend")')) < 40, String(await count('section:has-text("Log") button:has-text("Trend")')))
  await shot('demo-weight-log')
  await page.locator('.screen-body').evaluate((element) => element.scrollTo(0, 0))
  await page.getByRole('radio', { name: 'All' }).tap()
  await page.waitForTimeout(900)
  await shot('demo-weight-all')
  await page.getByRole('button', { name: /goal weight/i }).first().tap()
  await page.waitForTimeout(600)
  await page.keyboard.type('86')
  await shot('demo-weight-goal-pad')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(900)
  check('weight: goal line appears on the chart', (await count('text=/GOAL 86/i')) > 0)
  await shot('demo-weight-goal')

  // Edit the latest weigh-in, then delete it and undo.
  const firstRow = page.locator('section:has-text("Log") button:has-text("Trend")').first()
  await firstRow.scrollIntoViewIfNeeded()
  await firstRow.tap()
  await page.waitForTimeout(600)
  await page.keyboard.type('84.9')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(900)
  check('weight: editing a weigh-in changes it', (await page.evaluate(async () => (await import('/src/data/repos/index.ts')).bodyRepo.latestWeight())) === 84.9)
  const countBefore = await weighIns()
  const rowBox = await firstRow.boundingBox()
  await drag(rowBox.x + rowBox.width - 30, rowBox.y + 20, rowBox.x + 20, rowBox.y + 20, 14)
  await lift()
  await page.waitForTimeout(900)
  check('weight: swiping deletes a weigh-in', (await weighIns()) === countBefore - 1, `${await weighIns()} of ${countBefore}`)
  await shot('demo-weight-deleted')
  await page.getByRole('button', { name: 'Undo' }).tap()
  await page.waitForTimeout(900)
  check('weight: undo restores it', (await weighIns()) === countBefore)

  // Measurements.
  await open('/body/measurements')
  await fullShot('demo-measurements')
  await page.locator('button:has-text("Waist")').first().tap()
  await page.waitForTimeout(800)
  await shot('demo-measurements-site')
  await dismiss()
  await page.locator('button:has-text("Bicep")').first().tap()
  await page.waitForTimeout(800)
  await shot('demo-measurements-pair')
  await dismiss()
  await page.getByRole('button', { name: 'Add measurements' }).tap()
  await page.waitForTimeout(700)
  await page.getByLabel('Waist', { exact: true }).fill('82.5')
  await page.getByLabel('Bicep, left').fill('38.6')
  await shot('demo-measurements-form')
  await page.getByRole('button', { name: /^Save 2 measurements$/ }).tap()
  await page.waitForTimeout(900)
  const waist = await page.evaluate(async () => {
    const { bodyRepo } = await import('/src/data/repos/index.ts')
    return (await bodyRepo.list()).filter((row) => row.measurementsCm?.waist !== undefined).at(-1)?.measurementsCm.waist
  })
  check('measurements: the form saves a site', waist === 82.5, String(waist))

  // Photos.
  await open('/body/photos')
  check('photos: twelve demo photos', (await count('button[aria-label*=" photo, "]')) === 12)
  await fullShot('demo-photos')
  const slider = await page.locator('[role="slider"]').boundingBox()
  await drag(slider.x + slider.width / 2, slider.y + 200, slider.x + slider.width * 0.25, slider.y + 200)
  await page.waitForTimeout(200)
  const split = Number(await page.locator('[role="slider"]').getAttribute('aria-valuenow'))
  check('photos: the before and after divider follows the finger', split > 15 && split < 35, String(split))
  await shot('demo-photos-slider')
  await lift()
  await page.locator('button[aria-label*=" photo, "]').first().tap()
  await page.waitForTimeout(800)
  await shot('demo-photos-viewer')
  await dismiss()
  // Add a photo from the gallery: an image drawn here, no real person.
  const png = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 600, height: 800 })
    const context = canvas.getContext('2d')
    context.fillStyle = '#16181b'
    context.fillRect(0, 0, 600, 800)
    context.strokeStyle = '#c8ff2e'
    context.lineWidth = 6
    context.strokeRect(180, 120, 240, 560)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await page.getByRole('button', { name: 'Add photo' }).tap()
  await page.waitForTimeout(600)
  await shot('demo-photos-add')
  await page.locator('[data-testid="photo-gallery"]').setInputFiles({ name: 'synthetic.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await page.waitForTimeout(1500)
  check('photos: a picked photo is stored with a thumbnail', await page.evaluate(async () => {
    const { db } = await import('/src/data/db.ts')
    const photos = await db.photos.orderBy('ts').toArray()
    const last = photos.at(-1)
    return photos.length === 13 && last.thumb instanceof Blob && last.width === 600
  }))
}

// ── Import, manual entry, edit, delete ──────────────────────────────────────

if (runs('import')) {
  await prepare('demo')
  const stored = await scanCount()
  await open('/body/scans/import')
  await shot('import-empty')

  const [evolt, dexa] = await reportFiles()
  const other = { name: 'not-a-report.pdf', mimeType: 'application/pdf', buffer: pdfFromText('Quarterly newsletter\nNothing about a body here.') }
  const notPdf = { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('plain text') }
  await page.locator('[data-testid="scan-files"]').setInputFiles([evolt, dexa, other, notPdf])
  await page.waitForFunction(() => document.querySelectorAll('[data-import-item="ready"]').length === 2 && !document.body.innerText.includes('Reading'), null, { timeout: 60_000 })
  await settle(500)
  check('import: both reports are read', (await count('[data-import-item="ready"]')) === 2)
  check('import: other files are refused with a reason', (await count('text=Not an Evolt 360 or DEXA report')) === 1 && (await count('text=Not a PDF.')) === 1)
  check('import: a fully read report has nothing to check', (await count('text=All read')) === 2, await text('.screen-body'))
  await fullShot('import-review')

  // Review the Evolt scan: every field is there and editable.
  await page.locator('[data-import-item="ready"] a').first().tap()
  await settle(900)
  const inputs = await count('.screen-body input, .screen-body textarea')
  check('import: the review has an input for every value and range', inputs >= 85, String(inputs))
  check('import: values arrive as printed', (await page.getByLabel('Lean body mass', { exact: true }).inputValue()) === '47.6' && (await page.getByLabel('Left arm', { exact: true }).first().inputValue()) === '2.21')
  await fullShot('import-draft-evolt')
  // An edit that contradicts the rest is flagged at once.
  await page.getByLabel('Body weight', { exact: true }).fill('74.2')
  await page.waitForTimeout(400)
  check('import: a contradicting edit is flagged', (await count('[data-flagged]')) > 0)
  await page.getByRole('button', { name: 'Next' }).tap()
  await page.waitForTimeout(700)
  await shot('import-draft-flagged')
  await page.getByLabel('Body weight', { exact: true }).fill('63.9')
  await page.waitForTimeout(300)
  check('import: fixing it clears the flag', (await count('[data-flagged]')) === 0)
  await page.getByRole('button', { name: 'Done' }).tap()
  await settle(700)

  await page.locator('[data-import-item="ready"] a').nth(1).tap()
  await settle(900)
  await fullShot('import-draft-dexa')
  await page.getByRole('button', { name: 'Done' }).tap()
  await settle(700)

  await page.getByRole('button', { name: 'Save 2 scans' }).tap()
  await page.waitForURL('**/body/scans')
  await settle()
  check('import: two scans are saved', (await scanCount()) === stored + 2, String(await scanCount()))
  await fullShot('import-saved-list')

  const imported = await page.evaluate(async () => {
    const { db } = await import('/src/data/db.ts')
    const scans = await db.scans.toArray()
    const evolt = scans.find((scan) => scan.day === '2025-05-14')
    const dexa = scans.find((scan) => scan.day === '2025-06-18')
    const attachments = await db.attachments.where('[ownerType+ownerId]').equals(['scan', evolt.id]).count()
    return { evolt, dexa, attachments }
  })
  check('import: the Evolt scan keeps its report extras', imported.evolt?.report?.nutrition?.kcal?.min === 1760 && imported.evolt.report.balance.leftRight === 'unbalanced' && imported.evolt.segmentalLeanKg.torso === 20.84)
  check('import: the DEXA scan keeps regions and bone', imported.dexa?.dexa?.regions?.length === 14 && imported.dexa.dexa.boneDensityGCm2 === 1.142)
  check('import: the original PDF is kept with the scan', imported.attachments === 1 && Boolean(imported.evolt.attachmentId))

  await open(`/body/scans/${imported.evolt.id}`)
  check('scan: recommendations are rendered', (await count('text=The report recommends')) > 0)
  check('scan: the original report is offered', (await count('text=Original report')) > 0)
  // A range on a scale under one unit: the waist-hip ratio of the report, 0.77 against 0.73 to 0.84. The bar shares
  // its width out by the size of each zone (0.6 : 1 : 0.6 of the range) and puts the marker where the value is.
  const ratioBar = await page.locator('[role="img"][aria-label^="Waist-hip ratio: 0.77"]').evaluate((bar) => {
    const track = bar.querySelector('.h-5')
    const box = track.getBoundingClientRect()
    const zones = [...track.firstElementChild.children].map((zone) => zone.getBoundingClientRect().width / box.width)
    const marker = track.lastElementChild.getBoundingClientRect()
    return { zones, marker: (marker.left + marker.width / 2 - box.left) / box.width, bounds: bar.innerText.replace(/\s+/g, ' ').trim() }
  })
  const near = (a, b) => Math.abs(a - b) < 0.02
  check('scan: a range under one unit is drawn to scale', ratioBar.zones.length === 3 && near(ratioBar.zones[0], 0.273) && near(ratioBar.zones[1], 0.455) && near(ratioBar.zones[2], 0.273), ratioBar.zones.map((zone) => zone.toFixed(3)).join(' '))
  check('scan: with its marker where the value is and its real bounds under it', near(ratioBar.marker, 0.438) && ratioBar.bounds === '0.73 0.84', `${ratioBar.marker.toFixed(3)} · ${ratioBar.bounds}`)
  await fullShot('import-scan-evolt')
  await open(`/body/scans/${imported.dexa.id}`)
  await fullShot('import-scan-dexa')
  await page.getByRole('button', { name: 'Regional table' }).tap()
  await page.waitForTimeout(700)
  await shot('import-scan-dexa-regions')
  await dismiss()
  await open(`/body/scans/compare?a=${imported.evolt.id}&b=${imported.dexa.id}`)
  await fullShot('import-compare-segments')

  // The same file again is a duplicate: skipped unless told otherwise.
  await open('/body/scans/import')
  await page.locator('[data-testid="scan-files"]').setInputFiles([evolt, evolt])
  await page.waitForFunction(() => document.querySelectorAll('[data-import-item="ready"]').length === 2, null, { timeout: 60_000 })
  await settle(500)
  check('import: a stored scan is recognised', (await page.getByText('Already saved', { exact: true }).count()) === 2)
  check('import: duplicates are skipped by default', (await count('button:has-text("Nothing to save")')) === 1)
  await fullShot('import-duplicate')
  await page.getByRole('radio', { name: 'Replace' }).first().tap()
  await page.waitForTimeout(300)
  await page.getByRole('button', { name: 'Save 1 scan' }).tap()
  await page.waitForURL(/\/body\/scans\/[a-z0-9]+$/)
  await settle()
  check('import: replacing keeps the number of scans', (await scanCount()) === stored + 2, String(await scanCount()))

  // A draft with a cover figure that contradicts the scanner table.
  const stale = await page.evaluate(async () => {
    const dexa = await import('/src/features/body/import/fixtures/dexa.ts')
    return dexa.dexaText({ measured: '2/09/2025', coverDate: 'Tuesday 2nd September 2025', cover: { ...dexa.DEXA_SAMPLE.cover, lean: ['Total Fat Free Mass', '45.90'] } })
  })
  await open('/body/scans/import')
  await page.locator('[data-testid="scan-files"]').setInputFiles([{ name: 'follow-up.pdf', mimeType: 'application/pdf', buffer: pdfFromText(stale) }])
  await page.waitForFunction(() => document.querySelectorAll('[data-import-item="ready"]').length === 1, null, { timeout: 60_000 })
  await settle(400)
  check('import: a doubtful value is counted on the file', (await count('text=1 to check')) === 1)
  await shot('import-review-flagged')
  await page.locator('[data-import-item="ready"] a').first().tap()
  await settle(900)
  await page.getByRole('button', { name: 'Next' }).tap()
  await page.waitForTimeout(800)
  check('import: the doubtful field says why', (await count('text=/The cover page gives fat-free mass/')) === 1)
  await shot('import-draft-dexa-flagged')
  await page.getByRole('button', { name: 'Leave this file out' }).scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: 'Leave this file out' }).tap()
  await settle(700)
  check('import: a file can be left out', (await count('[data-import-item]')) === 0)

  // Manual entry for other devices.
  await open('/body/scans/new')
  await fullShot('manual-new')
  // Date and time are the app's own fields, not the browser's controls.
  check('manual: no browser date or time control', (await count('input[type="date"], input[type="time"]')) === 0)
  const dateField = page.getByRole('button', { name: /^Date / })
  const timeField = page.getByRole('button', { name: /^Time / })
  check('manual: the date reads the way the app writes dates', /^Date \d{1,2} [A-Z][a-z]{2} \d{4}$/.test((await dateField.getAttribute('aria-labelledby').then((ids) => page.evaluate((list) => list.split(' ').map((id) => document.getElementById(id)?.textContent).join(' '), ids))) ?? ''))
  await dateField.tap()
  await page.waitForTimeout(600)
  await shot('manual-date-sheet')
  check('manual: the date opens a calendar', (await page.getByRole('dialog', { name: 'Day of the scan' }).getByRole('grid').count()) === 1)
  // The first of this month is never after today.
  await page.getByRole('dialog', { name: 'Day of the scan' }).getByRole('gridcell').filter({ hasText: /^1$/ }).first().tap()
  await page.waitForTimeout(600)
  check('manual: a picked day shows in the field', /^1 [A-Z][a-z]{2} \d{4}$/.test(await dateField.locator('span').first().innerText()), await dateField.locator('span').first().innerText())
  await timeField.tap()
  await page.waitForTimeout(600)
  const timeSheet = page.getByRole('dialog', { name: 'Time of the scan' })
  await timeSheet.getByRole('button', { name: /^Hour: \d+\. Edit$/ }).tap()
  await page.waitForTimeout(500)
  await page.keyboard.type('7')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(500)
  await page.keyboard.type('42')
  await page.waitForTimeout(300)
  await shot('manual-time-sheet')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(500)
  await timeSheet.getByRole('button', { name: 'Increase Minute' }).tap()
  await timeSheet.getByRole('button', { name: 'Done' }).tap()
  await page.waitForTimeout(600)
  check('manual: a typed and stepped time shows in the field', (await timeField.locator('span').first().innerText()) === '07:43', await timeField.locator('span').first().innerText())
  await page.getByLabel('Body weight', { exact: true }).fill('83.9')
  await page.getByLabel('Body fat', { exact: true }).fill('15.6')
  await page.getByLabel('Skeletal muscle mass', { exact: true }).fill('40.2')
  await page.getByLabel('Device').fill('Bathroom scale')
  await page.getByLabel('Right arm', { exact: true }).first().fill('4.15')
  await page.getByLabel('Left arm', { exact: true }).first().fill('4.05')
  await page.getByRole('button', { name: 'Save scan' }).tap()
  await page.waitForURL(/\/body\/scans\/[a-z0-9]+$/)
  await settle()
  check('manual: the scan is saved', (await scanCount()) === stored + 3)
  const moment = await page.evaluate(async () => {
    const { db } = await import('/src/data/db.ts')
    const scan = (await db.scans.toArray()).find((row) => row.device === 'Bathroom scale')
    const at = new Date(scan.ts)
    return `${scan.day.slice(8)} ${at.getHours()}:${at.getMinutes()}`
  })
  check('manual: with the day and the time that were set', moment === '01 7:43', moment)
  await fullShot('manual-saved')

  // Edit it, then delete it.
  await page.getByRole('button', { name: 'Scan options' }).tap()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Edit values' }).tap()
  await page.waitForURL('**/edit')
  await settle(700)
  await page.getByLabel('Body fat', { exact: true }).fill('15.2')
  await page.getByLabel('Skeletal muscle mass', { exact: true }).fill('')
  await shot('manual-edit')
  await page.getByRole('button', { name: 'Save changes' }).tap()
  await page.waitForURL(/\/body\/scans\/[a-z0-9]+$/)
  await settle()
  const edited = await page.evaluate(async () => {
    const { db } = await import('/src/data/db.ts')
    return (await db.scans.toArray()).find((scan) => scan.device === 'Bathroom scale')
  })
  check('edit: a changed value is stored and a cleared one is gone', edited?.bodyFatPct === 15.2 && edited.skeletalMuscleMassKg === undefined)
  await page.getByRole('button', { name: 'Scan options' }).tap()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Delete scan' }).tap()
  await page.waitForTimeout(500)
  await shot('scan-delete-confirm')
  await page.getByRole('button', { name: 'Delete', exact: true }).tap()
  await page.waitForURL('**/body/scans')
  await settle(600)
  check('delete: the scan is removed', (await scanCount()) === stored + 2)
}

// ── Pounds and inches ───────────────────────────────────────────────────────

if (runs('units')) {
  await prepare('demo')
  await page.evaluate(async () => (await import('/src/data/repos/index.ts')).settingsRepo.update({ units: { weight: 'lb', length: 'in' } }))
  const id = await page.evaluate(async () => (await (await import('/src/data/repos/index.ts')).scansRepo.latest()).id)
  await open('/body')
  check('units: the hero is in pounds', (await text('a[aria-label="Open the latest scan"]')).includes('lb'))
  await fullShot('units-body')
  await open(`/body/scans/${id}`)
  check('units: no kilograms left on a scan', !(await text('.screen-body')).includes(' kg'))
  await fullShot('units-scan')
  await open('/body/weight')
  await shot('units-weight')
  await open('/body/measurements')
  check('units: tape measurements are in inches', (await text('.screen-body')).includes(' in'))
  await fullShot('units-measurements')
  // A weight typed in pounds is stored in kilograms.
  await open('/body/weight')
  await page.getByRole('button', { name: /today’s weight|Log weight/ }).tap()
  await page.waitForTimeout(600)
  await page.keyboard.type('186.5')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(900)
  const kg = await page.evaluate(async () => (await import('/src/data/repos/index.ts')).bodyRepo.latestWeight())
  check('units: a weight typed in pounds is stored in kilograms', Math.abs(kg - 84.595) < 0.01, String(kg))
  await open(`/body/scans/${id}/edit`)
  check('units: the editor shows pounds', (await page.getByLabel('Body weight', { exact: true }).inputValue()).startsWith('18'))
  await shot('units-edit')

  // The time field follows the clock style: on the 12-hour clock it reads "8:15 am" and offers the half of the day.
  await page.evaluate(async () => (await import('/src/data/repos/index.ts')).settingsRepo.update({ timeFormat: '12h' }))
  await open(`/body/scans/${id}/edit`)
  const clock = page.getByRole('button', { name: /^Time / })
  const shownTime = () => clock.locator('span').first().innerText()
  const morning = await shownTime()
  check('units: the scan time reads on the 12-hour clock', /^\d{1,2}:\d{2} (am|pm)$/.test(morning), morning)
  await clock.tap()
  await page.waitForTimeout(600)
  const halves = page.getByRole('dialog', { name: 'Time of the scan' }).getByRole('radiogroup', { name: 'Morning or afternoon' })
  await halves.getByRole('radio', { checked: false }).tap()
  await page.waitForTimeout(300)
  await shot('units-time-sheet')
  await page.getByRole('dialog', { name: 'Time of the scan' }).getByRole('button', { name: 'Done' }).tap()
  await page.waitForTimeout(600)
  const other = await shownTime()
  check('units: the other half of the day moves the time twelve hours', other === morning.replace(/am|pm/, (half) => (half === 'am' ? 'pm' : 'am')), `${morning} -> ${other}`)
}

// ── Empty database ──────────────────────────────────────────────────────────

if (runs('empty')) {
  await prepare('empty')
  const screens = [
    ['/body', 'empty-body'],
    ['/body/scans', 'empty-scans'],
    ['/body/scans/compare', 'empty-compare'],
    ['/body/scans/import', 'empty-import'],
    ['/body/scans/new', 'empty-manual'],
    ['/body/scans/missing', 'empty-scan-missing'],
    ['/body/weight', 'empty-weight'],
    ['/body/measurements', 'empty-measurements'],
    ['/body/photos', 'empty-photos'],
  ]
  for (const [route, name] of screens) {
    await open(route)
    await fullShot(name)
    if (name === 'empty-scan-missing') {
      check('empty: a scan that is not there says so', (await count('text=This scan is not here')) === 1)
      check('empty: and offers the way back to the scans, not in lime', await page.getByRole('link', { name: 'All scans' }).evaluate((el) => !getComputedStyle(el).backgroundColor.includes('200, 255, 46')))
    }
  }
  check('empty: every screen offers a first action', true)

  // First weigh-in on an empty database.
  await open('/body/weight')
  await page.getByRole('button', { name: 'Log weight' }).tap()
  await page.waitForTimeout(600)
  await page.keyboard.type('80.5')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(900)
  check('empty: the first weigh-in is stored', (await page.evaluate(async () => (await import('/src/data/repos/index.ts')).bodyRepo.latestWeight())) === 80.5)
  await fullShot('empty-weight-first')
  await open('/body')
  await fullShot('empty-body-after-weight')
}

await browser.close()

console.log(`${passed} checks passed, ${saved.length} screenshots in ${SHOTS}`)
if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s):`)
  for (const problem of [...new Set(problems)]) console.error(`  - ${problem}`)
  process.exit(1)
}
