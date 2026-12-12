/**
 * Browser check for Tools: the grid and each of the ten tools, with numbers
 * worked out by hand.
 *
 *   npm run dev -- --port 5189          (in another terminal)
 *   node e2e/tools.mjs
 *
 * It also changes the weight unit in Settings and sees the plate calculator
 * and the 1RM calculator follow it, runs a short interval timer and the
 * stopwatch in real time, and opens the tools on the demo data set to see
 * them start from what the app already knows.
 *
 * Screenshots go to SHOTS at 412x915. Exits 1 when a check fails or the page
 * logs an error.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5189
 *   SHOTS     default e2e/.shots/tools
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5189'
const SHOTS = process.env.SHOTS ?? fileURLToPath(new URL('./.shots/tools', import.meta.url))
const VIEWPORT = { width: 412, height: 915 }

mkdirSync(SHOTS, { recursive: true })

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: VIEWPORT,
  deviceScaleFactor: 1,
  hasTouch: true,
  isMobile: true,
  colorScheme: 'dark',
  reducedMotion: 'no-preference',
})
const page = await context.newPage()
page.setDefaultTimeout(30_000)

const problems = []
/** Console warnings: reported at the end, but they do not fail the run. */
const warnings = new Set()
page.on('console', (message) => {
  if (message.type() === 'error') problems.push(`console.error: ${message.text()}`)
  else if (message.type() === 'warning') warnings.add(message.text().slice(0, 300))
})
page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))

const saved = []
let passed = 0
function check(name, ok, detail = '') {
  if (ok) passed += 1
  else problems.push(`check failed: ${name}${detail ? ` (${detail})` : ''}`)
}

const settle = (ms = 500) => page.waitForTimeout(ms)

async function open(route) {
  await page.goto(BASE_URL + route, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await settle(900)
}

async function shot(name) {
  const file = path.join(SHOTS, `${name}.png`)
  await page.screenshot({ path: file })
  saved.push(file)
}

/** The whole screen: the viewport grows to the scroll height, then returns. */
async function fullShot(name) {
  const height = await page.evaluate(() => {
    const body = document.querySelector('.screen-body')
    if (!body) return 0
    const footer = body.parentElement?.lastElementChild
    const footerHeight = footer && footer !== body && !footer.contains(body) ? footer.getBoundingClientRect().height : 0
    return Math.ceil(body.getBoundingClientRect().top + body.scrollHeight + footerHeight)
  })
  await page.setViewportSize({ width: VIEWPORT.width, height: Math.max(VIEWPORT.height, Math.min(height, 8000)) })
  await settle(350)
  await shot(name)
  await page.setViewportSize(VIEWPORT)
  await settle(200)
}

const text = (testId) => page.getByTestId(testId).innerText()
/** The number a rolling figure shows. Its digits live in a shadow tree, so the figure also states its value as an attribute. */
const figure = async (testId) => (await page.getByTestId(testId).getAttribute('data-value')) ?? ''
const sheet = () => page.getByRole('dialog').last()

/** Type into the open keypad: digits, then the last key ("Next" or "Done"). */
async function type(digits, then = 'Done') {
  const pad = sheet()
  for (const key of String(digits)) await pad.getByRole('button', { name: key === '.' ? 'Decimal point' : key, exact: true }).tap()
  await pad.getByRole('button', { name: then }).last().tap()
  await settle(450)
}

async function setField(id, digits, then = 'Done') {
  await page.locator(`[data-field="${id}"]`).tap()
  await settle(450)
  await type(digits, then)
}

const counts = () =>
  page.evaluate(async () => {
    const { countDataRows } = await import('/src/data/io/overview.ts')
    return countDataRows()
  })

// ── The grid ────────────────────────────────────────────────────────────────

await open('/tools')
check('the grid lists ten tools', (await page.locator('[data-tool]').count()) === 10)
check('group headings start at the page gutter', (await page.locator('h2.eyebrow').first().boundingBox())?.x === 20, String((await page.locator('h2.eyebrow').first().boundingBox())?.x))
await fullShot('01-tools')

// ── 1RM calculator ──────────────────────────────────────────────────────────

await page.locator('[data-tool="one-rep-max"]').tap()
await page.waitForURL('**/tools/one-rep-max')
await settle(800)
check('1RM: 100 kg x 5 is 116.7 by Epley', (await figure('orm-result')) === '116.7', await figure('orm-result'))
await page.locator('[data-field="weight"]').tap()
await settle(450)
await type('120', 'Next')
await shot('02-orm-keypad-reps')
await type('3')
check('1RM: 120 kg x 3 is 132.0', (await figure('orm-result')) === '132.0', await figure('orm-result'))
await page.locator('[data-formula="brzycki"]').tap()
await settle(500)
check('1RM: Brzycki gives 127.1', (await figure('orm-result')) === '127.1', await figure('orm-result'))
check('1RM: the percent table has 11 rows', (await page.getByTestId('orm-table').getByRole('link').count()) === 11)
const firstRow = await page.getByTestId('orm-table').getByRole('link').first().innerText()
check('1RM: 100% is rounded down to a loadable 125 kg', /^100\s+125\s*kg/.test(firstRow.replace(/\n/g, ' ')), firstRow)
await page.getByRole('radio', { name: 'Reps', exact: true }).tap()
await settle(400)
check('1RM: the rep table has 12 rows', (await page.getByTestId('orm-table').getByRole('link').count()) === 12)
await page.getByRole('button', { name: 'Decrease RPE' }).tap()
await page.getByRole('button', { name: 'Decrease RPE' }).tap()
await page.getByRole('button', { name: 'Decrease RPE' }).tap()
await page.getByRole('button', { name: 'Decrease RPE' }).tap()
await settle(500)
check('1RM: effort reads as reps in reserve', (await text('orm-effort')) === 'RPE 8 · 2 in reserve', await text('orm-effort'))
// 3 reps with 2 in reserve is a 5-rep max: Brzycki 120 x 36 / 32 = 135.0.
check('1RM: RPE 8 is read as two more reps', (await figure('orm-result')) === '135.0', await figure('orm-result'))
check('1RM: the RPE chart joins the formulas', (await page.getByText('RPE chart', { exact: true }).count()) === 1)
// Each formula's expression is text to be read, so it is in the secondary ink (4.5:1 and more), not the decoration grey.
const expressionInk = await page.locator('[data-formula="epley"] .font-mono').last().evaluate((el) => getComputedStyle(el).color)
check('1RM: the formulas are set in a readable ink', expressionInk === 'rgb(164, 168, 161)', expressionInk)
const epleyRow = (await page.locator('[data-formula="epley"]').innerText()).replace(/\s+/g, ' ')
check('1RM: every estimate names its unit', /^Epley [\d.]+ ?kg /.test(epleyRow), epleyRow)
await fullShot('03-orm')

// A row of the table opens the plate calculator on that weight.
await page.getByRole('radio', { name: 'Percent', exact: true }).tap()
await settle(300)
await page.getByTestId('orm-table').getByRole('link').nth(2).tap()
await page.waitForURL('**/tools/plates?kg=*')
await settle(800)
// 90% of 135 is 121.5, rounded to 122.5 kg: 20 + 2 x (25 + 25 + 1.25).
check('plates: the weight arrives from the 1RM table', (await figure('plates-total')) === '122.5', await figure('plates-total'))

// ── Plate calculator ────────────────────────────────────────────────────────

await open('/tools/plates?kg=102.5')
check('plates: 102.5 kg is exact', (await page.getByTestId('plates-result').getByText('Exact').count()) === 1)
let perSide = (await text('plates-per-side')).replace(/\s+/g, ' ')
check('plates: 25 + 15 + 1.25 a side', perSide === '25 kg × 1 15 kg × 1 1.25 kg × 1', perSide)
await shot('04-plates-exact')
await page.getByRole('button', { name: /Target weight: .* Edit/ }).tap()
await settle(450)
await type('101')
check('plates: 101 kg loads to 100', (await figure('plates-total')) === '100', await figure('plates-total'))
check('plates: and says how far short', (await page.getByTestId('plates-result').getByText('1 kg short').count()) === 1)
// The pill is set in capitals; the unit in it is not. `innerText` is the text as drawn.
const shortPill = (await page.getByTestId('plates-result').getByText('1 kg short').innerText()).replace(/\s+/g, ' ')
check('plates: the unit keeps its case inside the pill', shortPill === '1 kg SHORT', shortPill)
await shot('05-plates-short')
await page.getByRole('button', { name: '102.5 kg', exact: true }).tap()
await settle(500)
check('plates: a closest load can be picked', (await figure('plates-total')) === '102.5')
await page.getByRole('button', { name: 'Increase Target weight' }).tap()
await settle(400)
check('plates: plus steps by the smallest pair', (await figure('plates-total')) === '105', await figure('plates-total'))
await page.getByRole('button', { name: 'No bar' }).tap()
await settle(500)
perSide = (await text('plates-per-side')).replace(/\s+/g, ' ')
check('plates: without a bar everything is plates', perSide === '25 kg × 2 2.5 kg × 1', perSide)
await page.getByRole('button', { name: /^Olympic bar/ }).tap()
await page.getByRole('button', { name: /Target weight: .* Edit/ }).tap()
await settle(450)
await type('15')
check('plates: under the bar is said plainly', (await page.getByTestId('plates-result').getByText('Under the bar').count()) === 1)
await shot('06-plates-under-bar')

// ── Units: pounds in Settings, pounds in the tools ──────────────────────────

await open('/settings/units')
await page.getByRole('radiogroup', { name: 'Weight' }).getByRole('radio', { name: 'lb' }).tap()
await settle(600)
await open('/tools/plates?kg=102.058')
check('units: the plate calculator works in pounds', (await figure('plates-total')) === '225' && (await page.getByTestId('plates-result').getByText('lb').count()) > 0, await figure('plates-total'))
perSide = (await text('plates-per-side')).replace(/\s+/g, ' ')
check('units: with the pound inventory, 45s', perSide === '45 lb × 2', perSide)
check('units: the bar is the 45 lb bar', (await page.getByRole('button', { name: 'Olympic bar · 45 lb' }).count()) === 1)
await fullShot('07-plates-pounds')
await open('/tools/one-rep-max')
const pounds = await figure('orm-result')
// 120 kg x 3 at RPE 8 by Brzycki is 135 kg, which is 297.6 lb.
check('units: the 1RM calculator shows pounds', pounds === '297.6' && (await page.locator('[data-field="weight"]').innerText()).includes('lb'), pounds)
await fullShot('08-orm-pounds')
await open('/settings/units')
await page.getByRole('radiogroup', { name: 'Weight' }).getByRole('radio', { name: 'kg' }).tap()
await settle(600)

// RPE switched off in Settings: the 1RM calculator stops asking for it and reads sets as taken to failure.
await open('/settings/training')
await page.getByRole('switch', { name: /RPE/ }).tap()
await settle(500)
await open('/tools/one-rep-max')
check('settings: RPE off removes the effort row', (await page.getByTestId('orm-effort').count()) === 0)
// 120 kg x 3 to failure by Brzycki: 120 x 36 / 34 = 127.1.
check('settings: and the estimate ignores the stored RPE', (await figure('orm-result')) === '127.1', await figure('orm-result'))
await open('/settings/training')
await page.getByRole('switch', { name: /RPE/ }).tap()
await settle(500)

// ── Warm-up ─────────────────────────────────────────────────────────────────

await open('/tools/warm-up?kg=100')
let sets = (await text('warmup-sets')).replace(/\s+/g, ' ')
check('warm-up: 100 kg ramps 30, 50, 70, 85', /30 kg × 10.*50 kg × 5.*70 kg × 3.*85 kg × 2.*100 kg working sets/.test(sets), sets)
check('warm-up: each set names its plates', sets.includes('25 + 5 + 2.5 kg a side'), sets)
await fullShot('09-warmup')
await page.getByRole('radio', { name: '2', exact: true }).tap()
await page.getByRole('button', { name: 'No bar' }).tap()
await settle(500)
sets = (await text('warmup-sets')).replace(/\s+/g, ' ')
check('warm-up: two sets without a bar are 50 and 76', /50 kg × 5.*76 kg × 3/.test(sets), sets)
await shot('10-warmup-no-bar')

// ── Strength standards ──────────────────────────────────────────────────────

await open('/tools/standards')
check('standards: asks for a sex first', (await page.getByText('Choose a sex: the standards differ.').count()) === 1)
await page.getByRole('button', { name: 'Male', exact: true }).tap()
await setField('body', '80')
await settle(600)
// Bench, 80 kg man: 100 kg x 5 is 116.7 kg, between intermediate (100) and advanced (140).
check('standards: 116.7 kg bench at 80 kg is intermediate', (await text('standards-level')).toLowerCase() === 'intermediate', await text('standards-level'))
const levels = (await text('standards-levels')).replace(/\s+/g, ' ')
check('standards: thresholds are listed in the unit', levels.includes('100.0 kg') && levels.includes('140.0 kg'), levels)
// Every figure under the result names its unit; the ratio has none.
const standardsFigures = (await page.getByTestId('standards-result').locator('dl').innerText()).replace(/\s+/g, ' ')
check('standards: the 1RM and the gap to the next level carry their unit', standardsFigures === '1RM 116.7 kg × BODY WEIGHT 1.46 TO ADVANCED +23.3 kg', standardsFigures)
check('standards: labelled as an estimate', (await page.getByText('Estimate', { exact: true }).count()) >= 1 && (await page.getByText(/not on a competition standard/).count()) === 1)
await fullShot('11-standards')
await page.getByRole('button', { name: 'Deadlift', exact: true }).tap()
await settle(500)
check('standards: the same lift is a beginner deadlift', (await text('standards-level')).toLowerCase() === 'beginner', await text('standards-level'))

// ── RPE chart ───────────────────────────────────────────────────────────────

await open('/tools/rpe')
check('rpe: 5 reps at RPE 8 is 81.1%', (await text('rpe-percent')) === '81.1', await text('rpe-percent'))
await page.getByRole('gridcell', { name: /^3 reps at RPE 9:/ }).tap()
await settle(400)
check('rpe: 3 reps at RPE 9 is 89.2%', (await text('rpe-percent')) === '89.2', await text('rpe-percent'))
await setField('one-rm', '150')
check('rpe: with a 1RM the cell reads as a weight', (await text('rpe-readout')).includes('135 kg'), await text('rpe-readout'))
await fullShot('12-rpe')

// ── Interval timer ──────────────────────────────────────────────────────────

await open('/tools/timer')
check('timer: Tabata is 3:50', (await text('timer-total')) === '3:50', await text('timer-total'))
// The speaker in the header is the app's sound switch.
const soundOn = () =>
  page.evaluate(async () => {
    const { settingsRepo } = await import('/src/data/repos/settings.ts')
    return (await settingsRepo.get()).sound
  })
await page.getByRole('button', { name: 'Mute the timer sounds' }).tap()
await settle(400)
check('timer: the speaker button mutes the app', (await soundOn()) === false && (await page.evaluate(() => localStorage.getItem('soma.sound'))) === 'off')
await page.getByRole('button', { name: 'Turn the timer sounds on' }).tap()
await settle(400)
check('timer: and turns sound back on', (await soundOn()) === true)
await shot('13-timer-tabata')
await page.getByRole('radio', { name: 'EMOM' }).tap()
await settle(400)
check('timer: EMOM is ten minutes', (await text('timer-total')) === '10:00', await text('timer-total'))
await shot('14-timer-emom')
await page.getByRole('radio', { name: 'Custom' }).tap()
await settle(400)
// A run short enough to watch: 2 x 5 s of work with 5 s of rest and no countdown.
const hold = async (name, times) => {
  for (let i = 0; i < times; i++) await page.getByRole('button', { name, exact: true }).tap()
}
await hold('Decrease Work', 7)
await hold('Decrease Rest', 3)
await hold('Decrease Rounds', 4)
await hold('Decrease Get ready', 2)
await settle(400)
check('timer: custom 2 x 0:05 with 0:05 rest is 0:15', (await text('timer-total')) === '0:15', await text('timer-total'))
await shot('15-timer-custom')
await page.getByTestId('timer-start').tap()
await page.getByTestId('timer-running').waitFor()
await settle(700)
check('timer: starts in work, round 1', (await text('timer-phase')) === 'WORK' && (await text('timer-round')) === 'ROUND 1 OF 2', `${await text('timer-phase')} / ${await text('timer-round')}`)
check('timer: says what comes next', (await text('timer-next')) === 'NEXT · REST 0:05', await text('timer-next'))
const firstCount = Number(await text('timer-count'))
check('timer: counts down from five', firstCount === 5 || firstCount === 4, String(firstCount))
await shot('16-timer-work')
await page.getByTestId('timer-toggle').tap()
await settle(300)
const pausedAt = await text('timer-count')
await settle(1300)
check('timer: pause holds the count', (await text('timer-count')) === pausedAt && (await text('timer-phase')) === 'PAUSED' && (await text('timer-round')) === 'WORK · ROUND 1 OF 2', `${await text('timer-phase')} / ${await text('timer-round')}`)
await shot('17-timer-paused')
// It keeps its place while the user looks elsewhere.
await page.getByRole('button', { name: 'Back' }).tap()
await page.waitForURL('**/tools')
await settle(600)
check('timer: the grid shows it is paused', (await page.locator('[data-tool="timer"]').innerText()).toUpperCase().includes('PAUSED'))
await shot('18-tools-timer-paused')
await page.locator('[data-tool="timer"]').tap()
await page.getByTestId('timer-running').waitFor()
await page.getByTestId('timer-toggle').tap()
await page.getByRole('button', { name: 'Skip to the next part' }).tap()
await settle(500)
check('timer: skip moves on to rest', (await text('timer-phase')) === 'REST', await text('timer-phase'))
await shot('19-timer-rest')
await page.locator('[data-testid="timer-running"][data-phase="work"]').waitFor({ timeout: 15_000 })
check('timer: rest runs into round 2', (await text('timer-round')) === 'ROUND 2 OF 2', await text('timer-round'))
await page.locator('[data-testid="timer-running"][data-phase="done"]').waitFor({ timeout: 15_000 })
await settle(400)
check('timer: finishes by itself', (await text('timer-phase')) === 'FINISHED', await text('timer-phase'))
await shot('20-timer-finished')
await page.getByRole('button', { name: 'Change' }).tap()
await settle(500)
check('timer: back to the setup with the same numbers', (await text('timer-total')) === '0:15')

// ── Stopwatch ───────────────────────────────────────────────────────────────

await open('/tools/stopwatch')
await page.getByTestId('stopwatch-toggle').tap()
await settle(1250)
await page.getByTestId('stopwatch-lap').tap()
await settle(650)
await page.getByTestId('stopwatch-lap').tap()
await settle(300)
await shot('21-stopwatch-running')
await page.getByTestId('stopwatch-toggle').tap()
await settle(300)
const stopped = await text('stopwatch-time')
await settle(700)
check('stopwatch: stop holds the time', (await text('stopwatch-time')) === stopped && /^0:0[2-4]\.\d\d$/.test(stopped), stopped)
const laps = (await text('stopwatch-lap-list')).toUpperCase()
check('stopwatch: two laps, fastest and slowest marked', (await page.getByTestId('stopwatch-lap-list').getByRole('listitem').count()) === 2 && laps.includes('FASTEST') && laps.includes('SLOWEST'), laps.replace(/\s+/g, ' '))
await shot('22-stopwatch-stopped')
await page.getByRole('button', { name: 'Reset' }).tap()
await settle(300)
check('stopwatch: reset clears it', (await text('stopwatch-time')) === '0:00.00')

// ── Body fat ────────────────────────────────────────────────────────────────

await open('/tools/body-fat')
await page.getByRole('button', { name: 'Male', exact: true }).tap()
await page.locator('[data-field="height"]').tap()
await settle(450)
await type('180', 'Next')
await type('38', 'Next')
await type('85', 'Next')
await type('80')
// US Navy, male: 495 / (1.0324 - 0.19077 log10(85 - 38) + 0.15456 log10(180)) - 450 = 16.1.
check('body fat: 180 / 38 / 85 cm is 16.1%', (await figure('bodyfat-result')) === '16.1', await figure('bodyfat-result'))
check('body fat: read as Fit, and as an estimate', (await page.getByText('Fit, by the US Navy tape formula.').count()) === 1)
await fullShot('23-bodyfat')
await page.getByTestId('bodyfat-save').tap()
await settle(900)
const body = await page.evaluate(async () => {
  const { bodyRepo } = await import('/src/data/repos/body.ts')
  return (await bodyRepo.latest())?.measurementsCm
})
check('body fat: the tape measurements go to the body log', body?.neck === 38 && body?.abdomen === 85, JSON.stringify(body))
check('body fat: and stay in the fields from the log', (await figure('bodyfat-result')) === '16.1')
await page.getByRole('button', { name: 'Female', exact: true }).tap()
await settle(400)
check('body fat: a woman is asked for hips too', (await page.locator('[data-field="hips"]').count()) === 1)
await shot('24-bodyfat-female')

// ── Energy and macros ───────────────────────────────────────────────────────

await open('/tools/energy')
await page.getByRole('button', { name: 'Male', exact: true }).tap()
await page.locator('[data-field="age"]').tap()
await settle(450)
await type('32', 'Next')
await type('180', 'Next')
await type('80')
// Mifflin-St Jeor: 800 + 1125 - 160 + 5 = 1770; x 1.55 = 2743.5; rounded to 10.
check('energy: maintenance is 2,744 and the target 2,740', (await text('energy-tdee')) === '2,744' && (await figure('energy-result')) === '2,740', `${await text('energy-tdee')} / ${await figure('energy-result')}`)
// Resting and maintenance energy name their unit, in its own case.
const energyFigures = (await page.getByTestId('energy-tdee').locator('xpath=ancestor::dl[1]').innerText()).replace(/\s+/g, ' ')
check('energy: resting and maintenance carry their unit', energyFigures === 'RESTING 1,770 kcal MAINTENANCE 2,744 kcal', energyFigures)
// The macro split is one hue, the nutrition one, in three steps: no lime, no violet.
const swatches = await page.locator('[data-macro-swatch]').evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor))
// A mixed colour is reported in OKLab: lightness, then the two colour axes. Amber sits near 73 degrees on them.
const oklab = (color) => {
  const [l, a, b] = (color.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number)
  return { l, hue: (Math.atan2(b, a) * 180) / Math.PI }
}
const steps = swatches.map(oklab)
check('energy: the three macros are three steps of one colour', steps.length === 3 && steps[0].l > steps[1].l + 0.1 && steps[1].l > steps[2].l + 0.1, swatches.join(' / '))
check('energy: and that colour is amber, the nutrition hue', steps.every((step) => step.hue > 65 && step.hue < 82), steps.map((step) => step.hue.toFixed(1)).join(' / '))
check('energy: the ring is drawn in the same three steps', (await page.locator('path[data-part]').evaluateAll((els) => els.map((el) => getComputedStyle(el).fill))).join() === swatches.join(), swatches.join(' / '))
check('energy: a unit in a caption keeps its case', (await page.getByText('Protein per kg').innerText()).replace(/\s+/g, ' ') === 'PROTEIN PER kg', await page.getByText('Protein per kg').innerText())
await fullShot('25-energy-maintain')
await page.getByRole('button', { name: 'Cut', exact: true }).tap()
await settle(500)
check('energy: a cut is 20% under', (await figure('energy-result')) === '2,190', await figure('energy-result'))
await page.getByRole('button', { name: /^Activity/ }).or(page.locator('button[aria-haspopup="dialog"]')).first().tap()
await settle(500)
await shot('26-energy-activity-sheet')
await sheet().getByRole('option', { name: /Sedentary/ }).tap()
await settle(500)
// 1770 x 1.2 = 2124; less 20% = 1699.2, rounded to 1,700.
check('energy: activity changes the estimate', (await figure('energy-result')) === '1,700', await figure('energy-result'))
await page.getByTestId('energy-apply').tap()
await settle(400)
await shot('27-energy-confirm')
await page.getByRole('alertdialog').getByRole('button', { name: 'Use them' }).tap()
await settle(900)
const targets = await page.evaluate(async () => {
  const { nutritionRepo } = await import('/src/data/repos/nutrition.ts')
  return nutritionRepo.targetsFor()
})
check('energy: the targets are saved for Fuel', targets?.kcal === 1700 && targets?.goal === 'cut' && targets?.proteinG === 176, JSON.stringify(targets))
check('energy: and the button says so', (await text('energy-apply')) === 'These are your daily targets')
await fullShot('28-energy-cut')

// ── Unit converter ──────────────────────────────────────────────────────────

await open('/tools/converter')
let results = (await text('converter-results')).replace(/\s+/g, ' ')
check('converter: 100 kg is 220.5 lb', results.includes('Pounds 220.5 lb') && results.includes('15 st 10.5 lb'), results)
await shot('29-converter-weight')
await page.locator('[data-unit="lb"] button').tap()
await settle(400)
results = (await text('converter-results')).replace(/\s+/g, ' ')
check('converter: a result becomes the input', results.includes('Kilograms 100 kg'), results)
await page.getByRole('button', { name: 'Length', exact: true }).tap()
await settle(400)
results = (await text('converter-results')).replace(/\s+/g, ' ')
check('converter: 180 cm is 5 ft 10.9 in', results.includes('5 ft 10.9 in') && results.includes('70.87 in'), results)
await page.getByRole('button', { name: 'Speed', exact: true }).tap()
await settle(400)
results = (await text('converter-results')).replace(/\s+/g, ' ')
check('converter: 10 km/h is a 6:00 kilometre', results.includes('6:00 min/km') && results.includes('6.214 mph'), results)
await fullShot('30-converter-speed')

// ── Addresses ───────────────────────────────────────────────────────────────

await open('/tools/1rm?kg=140&reps=3')
check('aliases lead to the tool and keep the numbers', page.url().endsWith('/tools/one-rep-max?kg=140&reps=3'), page.url())
await open('/tools/emom')
check('the EMOM address opens the timer on EMOM', page.url().endsWith('/tools/timer?mode=emom') && (await text('timer-total')) === '10:00', page.url())
await open('/tools/abacus')
check('an unknown tool says so', await page.getByText('This tool is not here').isVisible())
check('and offers the way back to the tools, not in lime', await page.getByRole('link', { name: 'All tools' }).evaluate((el) => !getComputedStyle(el).backgroundColor.includes('200, 255, 46')))
await shot('31-unknown-tool')

// ── With the demo data: tools start from what the app knows ─────────────────

await page.evaluate(async () => {
  const { seedDemoData } = await import('/src/data/seed/index.ts')
  await seedDemoData({ includePhotos: false })
})
await open('/tools/standards')
check('demo: standards read sex and weight from the profile and log', (await page.getByTestId('standards-level').count()) === 1)
const best = page.getByRole('button', { name: /^Use my best:/ })
check('demo: the best bench in the log is on offer', (await best.count()) === 1)
await best.tap()
await settle(600)
await fullShot('32-standards-demo')
await open('/tools/body-fat')
check('demo: body fat is worked out from the logged tape', /^\d+\.\d$/.test(await figure('bodyfat-result')), await figure('bodyfat-result'))
check('demo: nothing to save when the fields come from the log', (await page.getByTestId('bodyfat-save').count()) === 0)
await fullShot('33-bodyfat-demo')
await open('/tools/energy')
check('demo: energy is worked out without typing', /^\d,\d{3}$/.test(await figure('energy-result')), await figure('energy-result'))
check('demo: lean mass from the scan is on offer', (await page.getByText('Use lean mass from your scan').count()) === 1)
await fullShot('34-energy-demo')
await open('/tools/plates')
await fullShot('35-plates-demo')

await page.evaluate(async () => {
  const { clearAllData } = await import('/src/data/seed/index.ts')
  await clearAllData()
})
check('left the database empty', Object.values(await counts()).every((n) => n === 0))

await browser.close()

console.log(`${saved.length} screenshots in ${SHOTS}`)
console.log(`${passed} checks passed.`)
if (warnings.size) {
  console.log(`\n${warnings.size} console warning(s):`)
  for (const warning of warnings) console.log('  ' + warning)
}
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`)
  for (const problem of problems) console.error('  ' + problem)
  process.exit(1)
}
console.log('No console errors.')
