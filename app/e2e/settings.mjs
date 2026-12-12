/**
 * Browser check for Settings: every section, and the data flows end to end.
 *
 *   npm run dev -- --port 5189          (in another terminal)
 *   node e2e/settings.mjs
 *
 * What it does, at 412x915 with touch:
 *   1. Walks the settings list and each section, changing real settings.
 *   2. Imports a synthetic Strong CSV and a synthetic Hevy CSV through the
 *      preview, the mapping of unknown exercise names and the summary, and
 *      creates routines from the latest sessions. Imports the Strong file a
 *      second time to see that nothing is added twice.
 *   3. Exports a backup and a CSV (real downloads), erases everything behind
 *      the typed confirmation, restores the backup and compares row counts.
 *   4. Loads and clears the demo data, asks for persistent storage, and shows
 *      the backup reminder.
 *
 * Screenshots go to SHOTS. Exits 1 when a check fails or the page logs an error.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5189
 *   SHOTS     default e2e/.shots/settings
 *   ONLY      comma-separated stage names to run (sections, import, backup, demo); default all
 */
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { hevyCsv, HEVY_UNKNOWN, strongCsv, STRONG_UNKNOWN } from './settings-fixtures.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5189'
const SHOTS = process.env.SHOTS ?? fileURLToPath(new URL('./.shots/settings', import.meta.url))
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null
const VIEWPORT = { width: 412, height: 915 }
const runs = (stage) => !ONLY || ONLY.includes(stage)

mkdirSync(SHOTS, { recursive: true })

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: VIEWPORT,
  deviceScaleFactor: 1,
  hasTouch: true,
  isMobile: true,
  colorScheme: 'dark',
  reducedMotion: 'no-preference',
  acceptDownloads: true,
})
const page = await context.newPage()
page.setDefaultTimeout(30_000)
const cdp = await context.newCDPSession(page)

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

async function settle(ms = 500) {
  await page.waitForTimeout(ms)
}

async function open(route) {
  await page.goto(BASE_URL + route, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await settle(900)
}

/** Screenshot of the viewport as the user sees it. */
async function shot(name) {
  const file = path.join(SHOTS, `${name}.png`)
  await page.screenshot({ path: file })
  saved.push(file)
}

/** Screenshot of the whole screen: the viewport grows to the scroll height, then returns. */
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

/** Rows per table, read through the data layer in the page. */
const counts = () =>
  page.evaluate(async () => {
    const { countDataRows } = await import('/src/data/io/overview.ts')
    return countDataRows()
  })

const settings = () =>
  page.evaluate(async () => {
    const { settingsRepo } = await import('/src/data/repos/settings.ts')
    return settingsRepo.get()
  })

/** A finger dragging from one point to another; `lift()` ends the touch. */
async function drag(x0, y0, x1, y1, steps = 10) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] })
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t }] })
    await page.waitForTimeout(16)
  }
}
const lift = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })

const sheet = () => page.getByRole('dialog').last()
const closeSheet = async () => {
  await page.keyboard.press('Escape')
  await settle(500)
}

/** Type a number on the keypad sheet and press Done. */
async function keypad(digits) {
  const pad = sheet()
  for (const key of String(digits)) {
    await pad.getByRole('button', { name: key === '.' ? 'Decimal point' : key, exact: true }).tap()
  }
  await pad.getByRole('button', { name: 'Done' }).last().tap()
  await settle(500)
}

async function chooseFile(name, text, mimeType) {
  await page.getByTestId('import-file').setInputFiles({ name, mimeType, buffer: Buffer.from(text, 'utf8') })
}

// ── 1. Sections ─────────────────────────────────────────────────────────────

if (runs('sections')) {
  await open('/settings')
  check('settings list shows its groups', (await page.getByRole('link', { name: /Units and formats/ }).count()) === 1)
  check('no backup pill on an empty app', (await page.getByText('Backup due').count()) === 0)
  await fullShot('01-settings-empty')

  // Height in centimetres first, while the app is metric.
  await open('/settings/profile')
  await fullShot('01b-profile-empty')
  await page.getByRole('button', { name: /^Height/ }).tap()
  await settle(500)
  await keypad('181')
  check('height in centimetres', (await settings()).profile.heightCm === 181 && (await page.getByText('181 cm').count()) === 1)
  await open('/settings')

  // Units: pounds and inches, 12-hour clock, Sunday weeks.
  await page.getByRole('link', { name: /Units and formats/ }).tap()
  await page.waitForURL('**/settings/units')
  await settle(700)
  await shot('02-units-metric')
  // A unit keeps its case on its own toggle: kJ is not KJ. `innerText` is the text as drawn, upper-casing included.
  const drawn = async (name) => (await page.getByRole('radiogroup', { name }).innerText()).replace(/\s+/g, ' ').trim()
  const toggles = [await drawn('Weight'), await drawn('Length'), await drawn('Distance'), await drawn('Energy'), await drawn('Water')].join(' | ')
  check('unit toggles show units in their own case', toggles === 'kg lb | cm in | km mi | kcal kJ | ml fl oz', toggles)
  check('section headings start at the page gutter', (await page.locator('h2.eyebrow').first().boundingBox())?.x === 20, String((await page.locator('h2.eyebrow').first().boundingBox())?.x))
  await page.getByRole('radiogroup', { name: 'Weight' }).getByRole('radio', { name: 'lb' }).tap()
  await page.getByRole('radiogroup', { name: 'Length' }).getByRole('radio', { name: 'in' }).tap()
  await page.getByRole('radiogroup', { name: 'Clock' }).getByRole('radio', { name: '12h' }).tap()
  await page.getByRole('radiogroup', { name: 'Week starts on' }).getByRole('radio', { name: 'Sun' }).tap()
  await settle(600)
  const examples = await page.getByTestId('unit-examples').innerText()
  check('examples follow the weight unit', examples.includes('181.9 lb'), examples)
  check('examples follow the length unit', examples.includes('5′10″') && examples.includes('37.2 in'), examples)
  check('clock example is 12-hour', (await page.getByText('6:30 pm').count()) > 0)
  let stored = await settings()
  check('units are stored', stored.units.weight === 'lb' && stored.units.length === 'in' && stored.timeFormat === '12h' && stored.weekStartsOn === 0)
  check('an untouched plate set follows the unit', Math.abs(stored.equipment.plates[0].weightKg - 20.4117) < 0.001, String(stored.equipment.plates[0].weightKg))
  await fullShot('03-units-imperial')

  // Profile: sex, birth year on the keypad, height in feet and inches, goals in order.
  await open('/settings/profile')
  await page.getByRole('button', { name: 'Male', exact: true }).tap()
  await page.getByRole('button', { name: /Birth year/ }).tap()
  await settle(500)
  await keypad('1994')
  await page.getByRole('button', { name: /^Height/ }).tap()
  await settle(500)
  await sheet().getByRole('button', { name: '5', exact: true }).tap()
  await sheet().getByRole('button', { name: 'Next' }).tap()
  await settle(400)
  await shot('04-profile-height-pad')
  await keypad('11')
  await page.getByRole('button', { name: /Experience/ }).tap()
  await settle(500)
  await shot('05-profile-experience-sheet')
  await sheet().getByRole('option', { name: /Intermediate/ }).tap()
  await settle(500)
  await page.getByRole('checkbox', { name: /Build muscle/ }).tap()
  await page.getByRole('checkbox', { name: /Get stronger/ }).tap()
  await page.getByRole('button', { name: 'Increase Workouts a week' }).tap()
  await page.getByLabel('Name').fill('Sam')
  await page.getByLabel('Name').blur()
  await settle(600)
  stored = await settings()
  check('profile is stored', stored.profile.sex === 'male' && stored.profile.birthYear === 1994 && stored.profile.experience === 'intermediate')
  check('height from feet and inches', Math.abs(stored.profile.heightCm - 180.3) < 0.2, String(stored.profile.heightCm))
  check('goals keep their order', stored.profile.goals.join(',') === 'hypertrophy,strength', stored.profile.goals.join(','))
  check('workouts a week stepped', stored.profile.trainingDaysPerWeek === 4)
  check('name saved on blur', stored.profile.name === 'Sam')
  await fullShot('06-profile-filled')

  // Training: rest times, RPE off, a weight step, then the plate inventory.
  await open('/settings/training')
  // The same words as the switch in the workout's own sheet.
  check('the wake setting is worded as in the workout sheet', (await page.getByRole('switch', { name: 'Keep the screen on While a workout is open' }).count()) === 1)
  await page.getByRole('button', { name: /Working sets/ }).tap()
  await settle(500)
  await sheet().getByRole('button', { name: '3:00', exact: true }).tap()
  await shot('07-training-rest-sheet')
  await sheet().getByRole('button', { name: 'Done' }).tap()
  await settle(500)
  await page.getByRole('button', { name: /Warm-up sets/ }).tap()
  await settle(500)
  await sheet().getByRole('button', { name: 'Off', exact: true }).tap()
  await sheet().getByRole('button', { name: 'Done' }).tap()
  await settle(500)
  await page.getByRole('switch', { name: /RPE/ }).tap()
  await page.getByRole('button', { name: /^Dumbbell/ }).tap()
  await settle(500)
  await shot('08-training-step-sheet')
  await sheet().getByRole('option', { name: /^2\.5 lb/ }).tap()
  await settle(600)
  // Changing the 1RM formula saves it and recalculates the records.
  await page.getByRole('button', { name: /Estimated 1RM/ }).tap()
  await settle(500)
  await sheet().getByRole('option', { name: /Brzycki/ }).tap()
  await page.getByText('Records recalculated').waitFor()
  await page.getByRole('button', { name: /Default rule/ }).tap()
  await settle(500)
  await sheet().getByRole('option', { name: /RPE target/ }).tap()
  await settle(500)
  stored = await settings()
  check('1RM formula stored', stored.e1rmFormula === 'brzycki')
  check('progression rule stored with its target', stored.defaultProgression.kind === 'rpe' && stored.defaultProgression.targetRpe === 8, JSON.stringify(stored.defaultProgression))
  check('rest times stored', stored.restTimer.defaultSec === 180 && stored.restTimer.warmupSec === 0)
  check('RPE switched off', stored.showRpe === false)
  check('dumbbell step stored in kg', Math.abs(stored.equipment.incrementsKg.dumbbell - 1.134) < 0.001, JSON.stringify(stored.equipment.incrementsKg))
  await fullShot('09-training')

  await page.getByRole('link', { name: /Bars and plates/ }).tap()
  await page.waitForURL('**/settings/equipment')
  await settle(700)
  check('inventory shown in pounds', (await page.getByText('45 lb', { exact: true }).count()) > 0)
  await page.getByRole('button', { name: 'Add a plate size' }).tap()
  await settle(500)
  await keypad('100')
  check('a plate size was added', (await page.getByText('100 lb', { exact: true }).count()) > 0)
  await page.getByRole('button', { name: 'Increase 100 lb plates' }).tap()
  await page.getByRole('radio', { name: 'Kilograms' }).tap()
  await settle(500)
  check('the same plate reads in kilograms', (await page.getByText('45.36 kg', { exact: true }).count()) > 0)
  await page.getByRole('button', { name: 'Add a bar' }).tap()
  await settle(500)
  await sheet().getByLabel('Name').fill('Safety squat bar')
  await sheet().getByLabel('Weight').fill('32')
  await shot('10-equipment-bar-sheet')
  await sheet().getByRole('button', { name: 'Add bar' }).tap()
  await settle(600)
  stored = await settings()
  check('bar added', stored.equipment.bars.some((bar) => bar.name === 'Safety squat bar' && bar.weightKg === 32))
  check('plate count stepped by a pair', stored.equipment.plates.find((p) => Math.abs(p.weightKg - 45.359) < 0.01)?.count === 4)
  await fullShot('11-equipment')

  // Swipe a plate size away, then take it back.
  await page.locator('[data-sonner-toast]').first().waitFor({ state: 'detached', timeout: 15_000 }).catch(() => {})
  const plateRow = page.getByText('45.36 kg', { exact: true })
  await plateRow.scrollIntoViewIfNeeded()
  let box = await plateRow.boundingBox()
  await drag(box.x + 180, box.y + 10, box.x + 40, box.y + 12)
  await lift()
  await settle(500)
  await shot('11b-equipment-swipe')
  await page.getByRole('button', { name: 'Remove', exact: true }).tap()
  await settle(700)
  check('a swiped plate size is removed', !(await settings()).equipment.plates.some((p) => Math.abs(p.weightKg - 45.359) < 0.01))
  await page.locator('[data-sonner-toast]').getByRole('button', { name: 'Undo' }).tap()
  await settle(600)
  check('and Undo brings it back', (await settings()).equipment.plates.some((p) => Math.abs(p.weightKg - 45.359) < 0.01))
  // Edit a bar, then remove it and undo.
  await page.getByRole('button', { name: /^Safety squat bar/ }).tap()
  await settle(500)
  await sheet().getByLabel('Weight').fill('30')
  await sheet().getByRole('switch', { name: /Default bar/ }).tap()
  await sheet().getByRole('button', { name: 'Save' }).tap()
  await settle(600)
  stored = await settings()
  const safety = stored.equipment.bars.find((bar) => bar.name === 'Safety squat bar')
  check('a bar can be edited and made the default', safety?.weightKg === 30 && stored.equipment.defaultBarId === safety?.id)
  await page.getByRole('button', { name: /^Safety squat bar/ }).tap()
  await settle(500)
  await sheet().getByRole('button', { name: 'Remove this bar' }).tap()
  await settle(700)
  stored = await settings()
  check('removing the default bar hands the default on', !stored.equipment.bars.some((bar) => bar.name === 'Safety squat bar') && stored.equipment.bars.some((bar) => bar.id === stored.equipment.defaultBarId))
  await page.locator('[data-sonner-toast]').getByRole('button', { name: 'Undo' }).tap()
  await settle(600)
  check('and Undo restores the bar as it was', (await settings()).equipment.defaultBarId === safety?.id)

  // Feedback: the switches reach the modules straight away.
  await open('/settings/feedback')
  await page.getByRole('switch', { name: /Haptics/ }).tap()
  await page.getByRole('switch', { name: /Sounds/ }).tap()
  await page.getByRole('switch', { name: /Reduce motion/ }).tap()
  await settle(500)
  const flags = await page.evaluate(() => ({
    haptics: localStorage.getItem('soma.haptics'),
    sound: localStorage.getItem('soma.sound'),
    motion: document.documentElement.dataset.motion,
    transition: getComputedStyle(document.querySelector('[role="switch"]')).transitionDuration,
  }))
  check('haptics module switched off', flags.haptics === 'off', JSON.stringify(flags))
  check('sound module switched off', flags.sound === 'off', JSON.stringify(flags))
  check('reduce motion applied to the page', flags.motion === 'reduce' && /^0\.001s/.test(flags.transition), JSON.stringify(flags))
  await fullShot('12-feedback-off')
  await page.reload({ waitUntil: 'networkidle' })
  await settle(600)
  check('reduce motion holds across a reload', (await page.evaluate(() => document.documentElement.dataset.motion)) === 'reduce')
  await page.getByRole('switch', { name: /Haptics/ }).tap()
  await page.getByRole('switch', { name: /Sounds/ }).tap()
  await page.getByRole('switch', { name: /Reduce motion/ }).tap()
  await settle(400)
  stored = await settings()
  check('feedback switches stored', stored.haptics === true && stored.sound === true && stored.reducedMotion === false)

  await open('/settings/about')
  check('RepDB credit is shown', (await page.getByTestId('repdb-credit').innerText()) === 'Exercise data by RepDB (repdb.co)')
  await page.getByRole('button', { name: /libraries/ }).tap()
  await settle(400)
  check('licences expand', (await page.getByText('Apache-2.0').count()) >= 3)
  await fullShot('13-about')

  await open('/settings/install')
  check('install steps are shown', (await page.getByText('Add to Home screen').count()) > 0)
  check('no install button until the browser offers one', (await page.getByRole('button', { name: 'Install SOMA' }).count()) === 0)
  await fullShot('14-install')
  // The browser's offer, as Chrome on Android makes it: the event is kept and becomes a button.
  await page.evaluate(() => {
    const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => {
        window.__prompted = true
      },
      userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
    })
    window.dispatchEvent(offer)
    window.__offerKept = offer.defaultPrevented
  })
  await settle(500)
  check('the install offer is kept for this screen', await page.evaluate(() => window.__offerKept === true))
  check('and becomes a button', await page.getByRole('button', { name: 'Install SOMA' }).isVisible())
  await fullShot('14b-install-offered')
  await page.getByRole('button', { name: 'Install SOMA' }).tap()
  await page.getByText('SOMA is being installed').waitFor()
  check('the button shows the browser prompt', await page.evaluate(() => window.__prompted === true))
  await settle(500)
  check('the screen then says it is installed', (await page.getByText('SOMA is installed').count()) === 1)
  await fullShot('14c-install-done')

  await open('/settings/nowhere')
  check('unknown section says so', await page.getByText('This section is not here').isVisible())
  check('and offers the way back to Settings, not in lime', await page.getByRole('link', { name: 'All settings' }).evaluate((el) => !getComputedStyle(el).backgroundColor.includes('200, 255, 46')))
  await shot('15-unknown-section')
}

// ── 2. Import ───────────────────────────────────────────────────────────────

let afterImport
if (runs('import')) {
  const strong = strongCsv()
  await open('/settings/data')
  await fullShot('20-data-empty')
  await page.getByRole('link', { name: /From Strong/ }).tap()
  await page.waitForURL('**/settings/data/import/strong')
  await settle(700)
  await shot('21-import-pick')

  // A file that is not an export at all.
  await chooseFile('holiday.csv', 'place,nights\nLisbon,4\n', 'text/csv')
  await page.getByTestId('import-problem').waitFor()
  await settle(400)
  check('a foreign CSV is refused', await page.getByText('This is not a file SOMA can import').isVisible())
  check('nothing written after a refused file', (await counts()).workouts === 0)
  await shot('22-import-not-an-export')

  await chooseFile('strong.csv', strong.text, 'text/csv')
  await page.getByTestId('names-custom').waitFor()
  await settle(700)
  check('preview counts the sessions', (await page.getByTestId('preview-sessions').innerText()) === String(strong.sessions))
  const range = await page.getByTestId('preview-range').innerText()
  check('preview shows the date range', range === '7 Sep 2026 – 23 Nov 2026', range)
  for (const name of STRONG_UNKNOWN) {
    check(`unmatched: ${name}`, (await page.getByTestId('names-custom').locator(`[data-name="${name}"]`).count()) === 1)
  }
  check('known names are matched', (await page.getByTestId('names-matched').locator('[data-name="Bench Press (Barbell)"]').count()) === 1)
  check('nothing written by the preview', (await counts()).workouts === 0)
  // The stored unit is pounds (stage 1) or kilograms; either way the file is read in kilograms here.
  await page.getByRole('radio', { name: 'Kilograms' }).tap()
  await settle(500)
  const heaviest = await page.getByTestId('preview-heaviest').innerText()
  check('the weight unit question shows the heaviest set', /115 kg × 5/.test(heaviest), heaviest)
  await fullShot('23-import-strong-preview')

  // Map one unknown name to a library exercise through the search.
  await page.getByTestId('names-custom').locator('[data-name="Kang Squat"]').tap()
  await settle(700)
  await shot('24-import-match-sheet')
  await sheet().getByRole('searchbox').fill('good morning')
  await settle(500)
  await shot('25-import-match-search')
  await sheet().getByRole('button', { name: /^Good Morning \(Barbell\)/ }).tap()
  await settle(600)
  const mapped = page.getByTestId('names-matched').locator('[data-name="Kang Squat"]')
  check('a mapped name moves to the matched list', (await mapped.count()) === 1 && (await mapped.innerText()).includes('Good Morning (Barbell)'))
  check('and is marked as the user’s choice', (await mapped.innerText()).toLowerCase().includes('your choice'))

  // Keep one as custom on purpose, and turn an automatic match into a custom one and back.
  await page.getByTestId('names-custom').locator('[data-name="Zercher Carry (Barbell)"]').tap()
  await settle(600)
  await sheet().getByRole('button', { name: /Keep as a custom exercise/ }).tap()
  await settle(500)
  await page.getByTestId('names-matched').locator('[data-name="Pull Up"]').tap()
  await settle(600)
  await sheet().getByRole('button', { name: /Keep as a custom exercise/ }).tap()
  await settle(500)
  check('an automatic match can be made custom', (await page.getByTestId('names-custom').locator('[data-name="Pull Up"]').count()) === 1)
  await page.getByTestId('names-custom').locator('[data-name="Pull Up"]').tap()
  await settle(600)
  await sheet().getByRole('button', { name: /^Pull Up/ }).first().tap()
  await settle(500)
  check('and returned to the library', (await page.getByTestId('names-matched').locator('[data-name="Pull Up"]').count()) === 1)
  await fullShot('26-import-strong-mapped')

  const commit = page.getByTestId('import-commit')
  check('the button names the number of workouts', (await commit.innerText()) === `Import ${strong.sessions} workouts`, await commit.innerText())
  await commit.tap()
  await page.getByText('Writing workouts and rebuilding records').waitFor()
  await shot('27-import-working')
  await page.getByTestId('import-summary').waitFor()
  await settle(900)
  check('summary counts the sessions', (await page.getByTestId('done-count').innerText()) === String(strong.sessions))
  let now = await counts()
  check('workouts are in the database', now.workouts === strong.sessions, String(now.workouts))
  check('two custom exercises were created', now.exercises === 2, String(now.exercises))
  check('no routine is created unasked', now.routines === 0, String(now.routines))
  check('the file’s notes reach the summary', (await page.getByText(/1 row skipped: the date could not be read/).count()) === 1)
  const offer = page.getByTestId('routine-offer')
  check('routines are offered for named workouts only', (await offer.getByRole('checkbox').count()) === 2 && !(await offer.innerText()).includes('Evening Workout'))
  await fullShot('28-import-strong-summary')
  await page.getByTestId('create-routines').tap()
  await page.getByText('2 routines created').first().waitFor()
  await settle(600)
  now = await counts()
  check('the routines were created', now.routines === 2, String(now.routines))
  const imported = await page.evaluate(async () => {
    const { workoutsRepo } = await import('/src/data/repos/workouts.ts')
    const { routinesRepo } = await import('/src/data/repos/routines.ts')
    const { getExercise } = await import('/src/data/library/index.ts')
    const workouts = await workoutsRepo.list()
    const upper = workouts.find((w) => w.name === 'Upper A')
    const lower = workouts.find((w) => w.name === 'Lower A')
    const names = async (w) => Promise.all(w.exercises.map(async (e) => (await getExercise(e.exerciseId))?.name ?? e.exerciseId))
    const routines = await routinesRepo.list()
    return {
      sources: [...new Set(workouts.map((w) => w.source))],
      upper: await names(upper),
      lower: await names(lower),
      bench: upper.exercises[0].sets.map((s) => `${s.type}:${s.weightKg}x${s.reps}`),
      routines: routines.map((r) => `${r.name}:${r.exercises.length}`),
      prs: workouts.reduce((sum, w) => sum + w.totals.prs, 0),
    }
  })
  check('the mapped name landed on the library exercise', imported.lower.includes('Good Morning (Barbell)') && !imported.lower.includes('Kang Squat'), imported.lower.join(', '))
  check('the custom name kept its own exercise', imported.upper.includes('Zercher Carry (Barbell)'), imported.upper.join(', '))
  check('set types and kilograms survive', imported.bench[0] === 'warmup:40x10' && imported.bench[1].startsWith('normal:'), imported.bench.join(' '))
  check('workouts carry their source', imported.sources.join() === 'strong', imported.sources.join())
  check('records were rebuilt', imported.prs > 0, String(imported.prs))
  check('routines follow the latest sessions', imported.routines.sort().join() === 'Lower A:4,Upper A:5', imported.routines.join())
  await fullShot('29-import-routines-created')
  await page.getByTestId('import-finish').tap()
  await page.waitForURL('**/settings/data')
  await settle(700)

  // The same file again: every session is recognised, nothing can be imported.
  await page.getByRole('link', { name: /From Strong/ }).tap()
  await page.waitForURL('**/settings/data/import/strong')
  await settle(500)
  await chooseFile('strong.csv', strong.text, 'text/csv')
  await page.getByTestId('preview-duplicates').waitFor()
  await settle(500)
  check('a second import finds only duplicates', (await page.getByTestId('import-commit').innerText()) === 'Nothing new to import')
  check('and the button is disabled', await page.getByTestId('import-commit').isDisabled())
  const remembered = page.getByTestId('names-matched').locator('[data-name="Kang Squat"]')
  check('the earlier mapping is remembered', (await remembered.count()) === 1 && (await remembered.innerText()).includes('Good Morning (Barbell)'))
  check('custom exercises from the first import are found by name', (await page.getByTestId('names-custom').count()) === 0)
  await fullShot('30-import-strong-again')

  // Hevy, chosen from the Strong entry on purpose: the file decides.
  const hevy = hevyCsv()
  await open('/settings/data/import/strong')
  await chooseFile('hevy_workouts.csv', hevy.text, 'text/csv')
  await page.getByTestId('names-custom').waitFor()
  await settle(700)
  check('a Hevy file is recognised whatever the entry', (await page.getByText('This is a Hevy export, not a Strong one.').count()) === 1)
  check('Hevy states its unit, so no unit question', (await page.getByRole('radio', { name: 'Kilograms' }).count()) === 0)
  for (const name of HEVY_UNKNOWN) {
    check(`unmatched: ${name}`, (await page.getByTestId('names-custom').locator(`[data-name="${name}"]`).count()) === 1)
  }
  await page.getByTestId('names-custom').locator('[data-name="Landmine Rainbow"]').tap()
  await settle(700)
  await shot('31-import-hevy-match-sheet')
  await sheet().getByRole('button', { name: /^Landmine 180 \(Barbell\)/ }).tap()
  await settle(600)
  await fullShot('32-import-hevy-preview')
  await page.getByTestId('import-commit').tap()
  await page.getByTestId('import-summary').waitFor()
  await settle(900)
  now = await counts()
  check('Hevy sessions are added to the Strong ones', now.workouts === strong.sessions + hevy.sessions, String(now.workouts))
  await fullShot('33-import-hevy-summary')
  // This time decline the routines.
  await page.getByRole('button', { name: 'Not now' }).tap()
  await page.waitForURL('**/settings/data')
  await settle(700)
  const hevyCheck = await page.evaluate(async () => {
    const { workoutsRepo } = await import('/src/data/repos/workouts.ts')
    const workouts = (await workoutsRepo.list()).filter((w) => w.source === 'hevy')
    const push = workouts.find((w) => w.name === 'Push Day')
    return {
      supersets: new Set(push.exercises.map((e) => e.supersetId).filter(Boolean)).size,
      entries: push.exercises.length,
      types: push.exercises[0].sets.map((s) => s.type).join(),
      duration: push.durationSec,
    }
  })
  check('Hevy supersets survive', hevyCheck.supersets === 1 && hevyCheck.entries === 5, JSON.stringify(hevyCheck))
  check('Hevy set types and duration survive', hevyCheck.types === 'warmup,normal,normal,drop' && hevyCheck.duration === 3720, JSON.stringify(hevyCheck))
  check('declining leaves the routines alone', (await counts()).routines === 2)
  afterImport = await counts()
  await fullShot('34-data-after-import')
}

// ── 3. Backup, erase, restore ───────────────────────────────────────────────

if (runs('backup')) {
  // Desktop Chromium has no share sheet. Stand one in that behaves like Chrome's on Android,
  // which takes text files and refuses JSON, and note what the app hands to it.
  await page.addInitScript(() => {
    window.__shared = []
    navigator.canShare = (data) => (data?.files ?? []).every((file) => file.type.startsWith('text/'))
    navigator.share = async (data) => {
      window.__shared.push({ title: data.title, name: data.files[0].name, type: data.files[0].type, size: data.files[0].size })
    }
  })
  await open('/settings/data')
  if (!afterImport || afterImport.workouts === 0) {
    // Run on its own: something to back up is needed.
    await page.evaluate(async () => {
      const { seedDemoData } = await import('/src/data/seed/index.ts')
      const { metaRepo } = await import('/src/data/repos/meta.ts')
      await seedDemoData({ includePhotos: true })
      await metaRepo.remove('demoSeededAt')
    })
    await open('/settings/data')
  }
  const before = await counts()
  const settingsBefore = await settings()

  await page.getByRole('button', { name: /Full backup/ }).tap()
  await page.getByTestId('export-file').getByText(/soma-backup-\d{4}-\d{2}-\d{2}\.json/).waitFor()
  await settle(400)
  await shot('40-export-backup-sheet')
  const [backupDownload] = await Promise.all([page.waitForEvent('download'), sheet().getByRole('button', { name: 'Save file' }).tap()])
  const backupPath = path.join(SHOTS, 'downloaded-backup.json')
  await backupDownload.saveAs(backupPath)
  const backupText = readFileSync(backupPath, 'utf8')
  const backup = JSON.parse(backupText)
  check('the backup downloads under its dated name', /^soma-backup-\d{4}-\d{2}-\d{2}\.json$/.test(backupDownload.suggestedFilename()), backupDownload.suggestedFilename())
  check('the backup is a SOMA file', backup.app === 'soma' && backup.version === 1)
  check('the backup holds every workout', backup.data.workouts.length === before.workouts, `${backup.data.workouts.length} vs ${before.workouts}`)
  await settle(900)
  check('the time of the backup is recorded', (await page.getByTestId('last-backup').innerText()) === 'Just now', await page.getByTestId('last-backup').innerText())
  await shot('41-export-backup-saved')

  await page.getByRole('button', { name: /Workouts as CSV/ }).tap()
  await page.getByTestId('export-file').getByText(/soma-workouts-.*\.csv/).waitFor()
  await settle(400)
  await shot('42-export-csv-sheet')
  const [csvDownload] = await Promise.all([page.waitForEvent('download'), sheet().getByRole('button', { name: 'Save file' }).tap()])
  const csvPath = path.join(SHOTS, 'downloaded-workouts.csv')
  await csvDownload.saveAs(csvPath)
  const csv = readFileSync(csvPath, 'utf8')
  const unit = (await settings()).units.weight
  check('the CSV has the documented header', csv.startsWith(`Date,Workout Name,Duration (sec),Exercise Name,Set Order,Weight (${unit}),Reps,RPE`), csv.slice(0, 90))
  check('the CSV has a row per set', csv.split('\n').length > before.workouts * 3)
  await settle(600)

  // The share sheet: the backup goes through as a text file with the same bytes.
  await page.getByRole('button', { name: /Full backup/ }).tap()
  await page.getByTestId('export-file').getByText(/soma-backup-/).waitFor()
  await settle(400)
  check('sharing is offered where there is a share sheet', (await sheet().getByRole('button', { name: 'Share' }).count()) === 1)
  await shot('42b-export-backup-share')
  await sheet().getByRole('button', { name: 'Share' }).tap()
  await settle(900)
  const shared = await page.evaluate(() => window.__shared)
  check(
    'the backup is shared as a text file of the same size',
    shared.length === 1 && /^soma-backup-\d{4}-\d{2}-\d{2}\.txt$/.test(shared[0].name) && shared[0].type === 'text/plain' && Math.abs(shared[0].size - backupText.length) < backupText.length * 0.02,
    JSON.stringify(shared),
  )
  check('and the app says how it was sent', (await page.getByText(/the share sheet takes text files/).count()) === 1)
  await settle(600)

  // Erase everything: the button stays disabled until the word is typed.
  await page.getByRole('button', { name: 'Erase', exact: true }).tap()
  await settle(600)
  const eraseButton = sheet().getByRole('button', { name: 'Erase everything' })
  check('erase is disarmed at first', await eraseButton.isDisabled())
  await sheet().getByLabel('Type ERASE to confirm').fill('eras')
  check('and stays disarmed for a wrong word', await eraseButton.isDisabled())
  await shot('43-erase-disarmed')
  await sheet().getByLabel('Type ERASE to confirm').fill('erase')
  check('typing the word arms it', await eraseButton.isEnabled())
  await shot('44-erase-armed')
  await eraseButton.tap()
  await page.waitForURL(BASE_URL + '/')
  await settle(900)
  const erased = await counts()
  check('everything is erased', Object.values(erased).every((n) => n === 0), JSON.stringify(erased))
  await shot('45-after-erase')

  // Restore the downloaded backup.
  await open('/settings/data')
  check('storage card says nothing is stored', (await page.getByText('Nothing stored yet.').count()) === 1)
  await page.getByRole('link', { name: /Restore a backup/ }).tap()
  await page.waitForURL('**/settings/data/import/backup')
  await settle(600)
  await shot('46-restore-pick')

  // A damaged backup first: it is refused and nothing changes.
  const damaged = JSON.parse(backupText)
  damaged.data.workouts[0].startedAt = 'yesterday'
  await chooseFile('damaged.json', JSON.stringify(damaged), 'application/json')
  await page.getByTestId('import-problem').waitFor()
  await settle(400)
  check('a damaged backup is refused whole', await page.getByText('The backup contains rows that are not valid, so nothing was restored.').isVisible())
  check('with the valid rows on offer', await page.getByRole('button', { name: 'Continue with the valid rows' }).isVisible())
  await fullShot('47-restore-damaged')
  check('nothing restored from a damaged file', (await counts()).workouts === 0)

  await chooseFile(backupDownload.suggestedFilename(), backupText, 'application/json')
  await page.getByTestId('backup-counts').waitFor()
  await settle(600)
  const listed = await page.getByTestId('backup-counts').locator('[data-table="workouts"]').innerText()
  check('the restore preview lists the workouts', listed.replace(/\D/g, '') === String(before.workouts), listed)
  check('nothing written by the restore preview', (await counts()).workouts === 0)
  await fullShot('48-restore-preview')
  await page.getByTestId('import-commit').tap()
  await page.getByTestId('restored-counts').waitFor()
  await settle(900)
  const restored = await counts()
  const differing = Object.keys(before).filter((name) => before[name] !== restored[name])
  check('row counts after the restore match the backup', differing.length === 0, differing.map((n) => `${n}: ${before[n]} -> ${restored[n]}`).join(', '))
  await fullShot('49-restore-summary')
  await page.getByTestId('import-finish').tap()
  await page.waitForURL('**/settings/data')
  await settle(700)
  // The same file again, merged: nothing is doubled, and nothing asks for confirmation.
  await page.getByRole('link', { name: /Restore a backup/ }).tap()
  await page.waitForURL('**/settings/data/import/backup')
  await settle(500)
  await chooseFile(backupDownload.suggestedFilename(), backupText, 'application/json')
  await page.getByTestId('backup-counts').waitFor()
  await settle(500)
  check('replacing data that is there is warned about', (await page.getByTestId('restore-warning').count()) === 1)
  await page.getByTestId('import-commit').tap()
  await settle(500)
  check('and has to be confirmed', await page.getByRole('alertdialog').getByText('Erase this device and load the backup?').isVisible())
  await shot('49b-restore-replace-confirm')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).tap()
  await settle(500)
  await page.getByRole('radio', { name: /^Merge/ }).tap()
  await settle(300)
  check('merging carries no warning', (await page.getByTestId('restore-warning').count()) === 0)
  await page.getByTestId('import-commit').tap()
  await page.getByTestId('restored-counts').waitFor()
  await settle(900)
  const merged = await counts()
  const changed = Object.keys(before).filter((name) => before[name] !== merged[name])
  check('merging the same backup doubles nothing', changed.length === 0, changed.map((n) => `${n}: ${before[n]} -> ${merged[n]}`).join(', '))
  await fullShot('49c-restore-merged')
  await page.getByTestId('import-finish').tap()
  await page.waitForURL('**/settings/data')
  await settle(700)

  const settingsAfter = await settings()
  const same = (pick) => JSON.stringify(pick(settingsAfter)) === JSON.stringify(pick(settingsBefore))
  check(
    'settings and profile came back with the backup',
    same((s) => s.units) && same((s) => s.profile) && same((s) => s.equipment) && same((s) => s.restTimer) && same((s) => [s.timeFormat, s.showRpe, s.weekStartsOn]),
  )
  await fullShot('50-data-after-restore')
}

// ── 4. Demo data, storage, reminder ─────────────────────────────────────────

if (runs('demo')) {
  await open('/settings/data')
  // Start from a database with one entry of the user's own, so loading the demo set has something to replace.
  await page.evaluate(async () => {
    const { clearAllData } = await import('/src/data/seed/index.ts')
    const { bodyRepo } = await import('/src/data/repos/body.ts')
    await clearAllData()
    await bodyRepo.logWeight(80)
  })
  await open('/settings/data')

  await page.getByRole('button', { name: /Load demo data/ }).tap()
  await settle(500)
  check('loading demo data over real data asks first', await page.getByRole('alertdialog').getByText('Replace everything with demo data?').isVisible())
  await shot('59-demo-confirm')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Replace' }).tap()
  await page.getByTestId('demo-banner').waitFor({ timeout: 60_000 })
  await settle(900)
  let now = await counts()
  check('demo data is loaded', now.workouts > 100 && now.scans === 10 && now.labReports === 3, JSON.stringify({ workouts: now.workouts, scans: now.scans }))
  check('no backup reminder for demo data', (await page.getByTestId('backup-reminder').count()) === 0)
  await fullShot('60-data-demo')
  await open('/settings')
  check('the list marks demo data', (await page.getByText('Demo data', { exact: true }).count()) === 1)
  await fullShot('61-settings-demo')

  // Storage: usage is reported, and persistence can be asked for.
  await open('/settings/data')
  const used = await page.getByTestId('storage-used').innerText()
  check('storage in use is reported', /\d/.test(used) && /(KB|MB|GB)/.test(used), used)
  const keep = page.getByRole('button', { name: 'Keep storage' })
  check('storage starts out not persistent, with a way to ask', (await keep.count()) === 1 && (await page.getByText('Not persistent', { exact: true }).count()) === 1)
  // Chrome decides on persistence by itself (it grants it to installed apps). Here the permission is
  // granted over the DevTools protocol first, so that asking for it can be seen to succeed.
  const { targetInfo } = await cdp.send('Target.getTargetInfo')
  await cdp.send('Browser.grantPermissions', {
    origin: new URL(BASE_URL).origin,
    browserContextId: targetInfo.browserContextId,
    permissions: ['durableStorage'],
  })
  await keep.tap()
  await settle(1200)
  check('storage is persistent after asking', (await page.getByTestId('storage-persisted').count()) === 1)
  await fullShot('62-storage-persistent')

  await page.getByRole('button', { name: 'Clear demo data' }).tap()
  await settle(500)
  await shot('63-clear-demo-confirm')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Clear' }).tap()
  await page.getByText('Nothing stored yet.').waitFor()
  await settle(700)
  now = await counts()
  check('demo data is cleared', Object.values(now).every((n) => n === 0), JSON.stringify(now))
  await fullShot('64-data-cleared')

  // The backup reminder: real data, set up three weeks ago, never backed up.
  await page.evaluate(async () => {
    const { seedDemoData } = await import('/src/data/seed/index.ts')
    const { metaRepo } = await import('/src/data/repos/meta.ts')
    const { db } = await import('/src/data/db.ts')
    await seedDemoData({ includePhotos: false })
    await metaRepo.remove('demoSeededAt')
    const row = await db.settings.get('settings')
    await db.settings.put({ ...row, createdAt: Date.now() - 21 * 86_400_000 })
  })
  await open('/settings/data')
  check('the reminder appears when a backup is overdue', await page.getByTestId('backup-reminder').isVisible())
  check('and says it was never backed up', (await page.getByText('This data has never been backed up').count()) === 1)
  await fullShot('65-backup-reminder')
  await open('/settings')
  check('the list flags the overdue backup', (await page.getByText('Backup due').count()) === 1)
  await fullShot('66-settings-backup-due')
  await open('/settings/data')
  await page.getByRole('button', { name: 'Back up now' }).tap()
  await page.getByTestId('export-file').getByText(/soma-backup-/).waitFor()
  await settle(300)
  await Promise.all([page.waitForEvent('download'), sheet().getByRole('button', { name: 'Save file' }).tap()])
  await settle(900)
  check('the reminder goes once a backup is saved', (await page.getByTestId('backup-reminder').count()) === 0)
  await closeSheet()
}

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
