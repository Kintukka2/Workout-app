/**
 * Browser check for the Today dashboard and the first-run flow.
 *
 *   npm run dev -- --port 5188          (in another terminal)
 *   node e2e/today.mjs
 *
 * Runs at 412x915 with touch, against a real IndexedDB, and covers:
 *
 *   first run    an empty database: `/` hands over to `/onboarding`, the flow
 *                is walked end to end (profile, experience and goals, days and
 *                plates, data, a built-in program), the answers are checked
 *                in storage, and Today then offers the program's first session
 *   skip         the quiet way out, and the dashboard with nothing in it
 *   import       ticking data to import ends setup on `/settings/data`
 *   demo data    the full dashboard: readiness, a rest day, the week, fuel
 *                with one-tap water and undo, the weight keypad, body, muscle
 *                freshness and the insights feed with its links
 *   variants     the other states of the dashboard: no check-in yet, a partial
 *                check-in, training data alone, rest days called by low
 *                readiness and by tired muscles, a session already done today,
 *                a program's lighter week, and pounds, inches and fluid ounces
 *   session      a training day: Start opens the logger, and Today then
 *                offers to resume the session in progress
 *   motion       with reduced motion asked for, nothing waits on an animation
 *
 * Screenshots of every state are saved for review. Exits 1 when a check fails
 * or one of these two features logs an error.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5188
 *   SHOTS     output folder, default e2e/.shots/today
 *   DSF       device scale factor, default 1
 *   ONLY      comma-separated scenario names to run: first-run, skip, import, demo, variants, session, motion
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5188'
const SHOTS = process.env.SHOTS ?? fileURLToPath(new URL('./.shots/today', import.meta.url))
const DSF = Number(process.env.DSF ?? 1)
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null
const VIEWPORT = { width: 412, height: 915 }
const TIMEOUT = 60_000

mkdirSync(SHOTS, { recursive: true })

const browser = await chromium.launch()
const problems = []
let passed = 0
let failed = 0

function check(name, ok, detail = '') {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`)
}

/** A fresh browser profile: its own IndexedDB and localStorage. */
async function session({ reducedMotion = 'no-preference' } = {}) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: DSF,
    hasTouch: true,
    isMobile: true,
    colorScheme: 'dark',
    reducedMotion,
  })
  const page = await context.newPage()
  page.setDefaultTimeout(TIMEOUT)
  // Errors count against this script only while one of its own screens is showing.
  const mine = () => {
    const { pathname } = new URL(page.url())
    return pathname === '/' || pathname.startsWith('/onboarding') || pathname.startsWith('/e2e/')
  }
  page.on('console', (message) => {
    if (message.type() === 'error' && mine()) problems.push(`console.error on ${page.url()}: ${message.text()}`)
  })
  page.on('pageerror', (error) => {
    if (mine()) problems.push(`pageerror on ${page.url()}: ${error.message}`)
  })
  return { context, page }
}

/**
 * Run a function in an empty page on the app's origin, with the data layer's
 * modules to hand. On a cold dev server the first import makes Vite pre-bundle
 * dependencies and reload the page, which fails the import in flight; a few
 * retries get past that.
 */
async function withData(page, fn, arg) {
  for (let attempt = 1; ; attempt++) {
    try {
      await page.goto(`${BASE_URL}/e2e/data-harness.html`)
      return await page.evaluate(
        async ({ source, arg }) => {
          const [seed, repos, dbModule, dates] = await Promise.all([
            import('/src/data/seed/index.ts'),
            import('/src/data/repos/index.ts'),
            import('/src/data/db.ts'),
            import('/src/domain/dates.ts'),
          ])
          // eslint-disable-next-line no-new-func
          return new Function(`return (${source})`)()({ ...seed, ...repos, ...dbModule, ...dates }, arg)
        },
        { source: fn.toString(), arg },
      )
    } catch (error) {
      if (attempt >= 4) throw error
      await page.waitForTimeout(1500)
    }
  }
}

/**
 * Seed the demo data set, shaped into one of the states the dashboard has to
 * handle. Every shape but `training-only` and `no-checkin` is a day in
 * progress: a check-in this morning, two meals and some water.
 */
function seedDemo(page, shape) {
  return withData(
    page,
    async (data, shape) => {
      await data.seedDemoData()
      const today = data.toDay()

      if (shape === 'training-only') {
        // Imported history and nothing else: no body, fuel, check-in or lab data.
        const others = ['bodyEntries', 'scans', 'photos', 'attachments', 'labReports', 'biomarkerResults', 'mealEntries', 'nutritionTargets', 'waterEntries', 'supplements', 'supplementLogs', 'checkins', 'cardioSessions', 'goals']
        for (const name of others) await data.db.table(name).clear()
        return
      }
      if (shape === 'no-checkin') {
        await data.checkinsRepo.remove(today)
        return
      }

      const shortWeek = ['training-day', 'low-readiness', 'not-recovered', 'trained-today', 'lighter-week']
      if (shortWeek.includes(shape)) {
        // Leave the week short of its goal and the muscles rested, so that today is a day to train.
        for (const workout of await data.workoutsRepo.list({ from: data.addDays(today, -2), to: today })) await data.workoutsRepo.remove(workout.id)
      }

      if (shape === 'not-recovered' || shape === 'trained-today') {
        // Another session of the routine that is up next: twice over and late last night, or an hour and a half ago.
        const next = await data.programsRepo.next()
        const source = (await data.workoutsRepo.list({ routineId: next.routine.id, limit: 1 }))[0]
        const midnight = new Date().setHours(0, 0, 0, 0)
        const startedAt = shape === 'trained-today' ? Math.max(midnight + 1000, Date.now() - 100 * 60_000) : midnight - 82 * 60_000
        const endedAt = shape === 'trained-today' ? Math.min(Date.now(), startedAt + 62 * 60_000) : midnight - 20 * 60_000
        const copies = shape === 'not-recovered' ? 2 : 1
        await data.workoutsRepo.saveFinished({
          name: source.name,
          startedAt,
          endedAt,
          routineId: next.routine.id,
          exercises: source.exercises.map((entry) => ({
            ...entry,
            id: data.newId(),
            sets: Array.from({ length: copies }, () => entry.sets)
              .flat()
              .map((set) => ({ ...set, id: data.newId(), prs: undefined, completedAt: endedAt })),
          })),
        })
      }
      if (shape === 'lighter-week') await data.programsRepo.setPosition(3, 1)
      if (shape === 'imperial') {
        await data.settingsRepo.setWeightUnit('lb')
        await data.settingsRepo.update({ units: { length: 'in', distance: 'mi', volume: 'fl_oz', energy: 'kJ' } })
      }

      if (shape === 'low-readiness') {
        await data.checkinsRepo.save({ sleepHours: 4.5, sleepQuality: 1, energy: 1, soreness: 5, stress: 5, mood: 2, restingHr: 64, hrvMs: 38 })
      } else if (shape === 'partial-checkin') {
        await data.checkinsRepo.save({ sleepHours: 6.25, soreness: 3 })
      } else {
        await data.checkinsRepo.save({ sleepHours: 7.5, sleepQuality: 4, energy: 4, soreness: 2, stress: 2, mood: 4, restingHr: 52, hrvMs: 68 })
      }
      const foods = await data.foodsRepo.list()
      const meals = [
        ['food-oats-rolled', 80, 'breakfast'],
        ['food-skyr', 300, 'breakfast'],
        ['food-banana', 120, 'breakfast'],
        ['food-chicken-breast-cooked', 200, 'lunch'],
        ['food-rice-white-cooked', 280, 'lunch'],
        ['food-olive-oil', 12, 'lunch'],
      ]
      for (const [id, amountG, meal] of meals) {
        const food = foods.find((f) => f.id === id)
        if (food) await data.nutritionRepo.logFood({ food, amountG, meal })
      }
      for (const amountMl of [500, 330, 500]) await data.nutritionRepo.addWater(amountMl)
    },
    shape,
  )
}

const wipe = (page) => withData(page, (data) => data.clearAllData())

async function open(page, route) {
  await page.goto(BASE_URL + route, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
}

/** Today is showing and none of its cards is still loading. */
async function todayReady(page) {
  await page.getByRole('heading', { name: 'Today', level: 1 }).waitFor()
  await page.waitForFunction(() => !document.querySelector('.screen-body [aria-busy]'), null, { timeout: TIMEOUT })
  // Entrances, the dial sweep and number rolls.
  await page.waitForTimeout(1500)
}

const file = (name) => path.join(SHOTS, `${name}.png`)
const saved = []

async function shot(page, name, options = {}) {
  await page.screenshot({ path: file(name), ...options })
  saved.push(file(name))
}

/** The whole screen, however long: the scroll area is inside the page, so the viewport is grown to fit it. */
async function fullShot(page, name) {
  const height = await page.evaluate(() => {
    const body = document.querySelector('.screen-body')
    return body ? Math.ceil(body.scrollHeight + body.getBoundingClientRect().top + 8) : window.innerHeight
  })
  await page.setViewportSize({ width: VIEWPORT.width, height: Math.min(Math.max(height, VIEWPORT.height), 8000) })
  await page.waitForTimeout(700)
  await shot(page, name)
  await page.setViewportSize(VIEWPORT)
  await page.waitForTimeout(300)
  return height
}

/** Type on the keypad the way a thumb does: its own keys, then Next or Done. */
async function keypad(page, digits, then) {
  const pad = page.getByRole('dialog')
  for (const key of digits) {
    await pad.getByRole('button', { name: key === '.' ? 'Decimal point' : key, exact: true }).tap()
  }
  if (then) await pad.getByRole('button', { name: then, exact: true }).last().tap()
}

const pathOf = (page) => {
  const url = new URL(page.url())
  return url.pathname + url.search
}

const scenarios = {}

// ── First run ───────────────────────────────────────────────────────────────

scenarios['first-run'] = async () => {
  const { context, page } = await session()
  await wipe(page)

  await open(page, '/')
  await page.waitForURL('**/onboarding')
  check('an empty database sends / to /onboarding', pathOf(page) === '/onboarding')
  await page.getByRole('button', { name: 'Set up' }).waitFor()
  await page.waitForTimeout(450)
  await shot(page, 'onboarding-0-welcome-arriving')
  await page.waitForTimeout(1900)
  await shot(page, 'onboarding-0-welcome')
  check('the welcome screen shows the mark and a quiet way to skip', (await page.getByRole('img', { name: 'SOMA' }).count()) === 1 && (await page.getByRole('button', { name: 'Skip for now' }).count()) === 1)

  // Profile.
  await page.getByRole('button', { name: 'Set up' }).tap()
  await page.waitForURL('**/onboarding?step=profile')
  await page.getByRole('heading', { name: 'About you', level: 1 }).waitFor()
  await page.waitForTimeout(700)
  await shot(page, 'onboarding-1-profile-empty')
  await page.getByRole('button', { name: 'Male', exact: true }).tap()
  await page.getByRole('button', { name: 'Born' }).tap()
  await page.getByText('Birth year', { exact: true }).first().waitFor()
  await page.waitForTimeout(500)
  await keypad(page, '90')
  await page.waitForTimeout(250)
  await shot(page, 'onboarding-1-profile-keypad')
  await keypad(page, '', 'Next')
  await page.waitForTimeout(300)
  await keypad(page, '181', 'Next')
  await page.waitForTimeout(300)
  await keypad(page, '82.4', 'Done')
  await page.waitForTimeout(700)
  const profileText = await page.locator('.screen-body').innerText()
  check('two digits become a birth year, and height and weight are kept', /1990/.test(profileText) && /181 cm/.test(profileText) && /82\.4 kg/.test(profileText), profileText.replace(/\s+/g, ' ').slice(-90))
  await shot(page, 'onboarding-1-profile')
  await page.getByRole('button', { name: 'Continue' }).tap()

  // Experience and goals.
  await page.waitForURL('**/onboarding?step=level')
  await page.getByRole('radio', { name: /Intermediate/ }).tap()
  await page.getByRole('button', { name: 'Build muscle' }).tap()
  await page.getByRole('button', { name: 'Get stronger' }).tap()
  await page.waitForTimeout(500)
  check('the first goal picked is marked as the main one', (await page.getByRole('button', { name: /Build muscle.*main goal/ }).count()) === 1)
  await shot(page, 'onboarding-2-experience')
  await page.getByRole('button', { name: 'Continue' }).tap()

  // Days, bar and plates.
  await page.waitForURL('**/onboarding?step=schedule')
  await page.getByRole('button', { name: 'One day more' }).tap()
  await page.getByRole('button', { name: '1.25', exact: true }).tap()
  await page.waitForTimeout(700)
  const scheduleText = await page.locator('.screen-body').innerText()
  check('four days a week, and the smallest jump follows the plates', /Smallest jump on the bar: 5 kg/.test(scheduleText) && (await page.getByLabel('4 days a week').count()) === 1)
  await shot(page, 'onboarding-3-week')
  await page.getByRole('button', { name: 'Continue' }).tap()

  // Data to import: nothing this time. Back and forward once, the way a thumb would.
  await page.waitForURL('**/onboarding?step=data')
  await page.waitForTimeout(600)
  await shot(page, 'onboarding-4-data')
  await page.getByRole('button', { name: 'Back' }).tap()
  await page.waitForURL('**/onboarding?step=schedule')
  await page.getByRole('heading', { name: 'Your week', level: 1 }).waitFor()
  await page.waitForTimeout(600)
  check('Back returns to the step before, with its answers', (await page.getByLabel('4 days a week').count()) === 1, await page.locator('output').first().getAttribute('aria-label'))
  await page.getByRole('button', { name: 'Continue' }).tap()
  await page.waitForURL('**/onboarding?step=data')
  await page.getByRole('button', { name: 'Continue' }).tap()

  // Starting point.
  await page.waitForURL('**/onboarding?step=start')
  await page.getByRole('radio', { name: /Upper \/ Lower/ }).waitFor()
  await page.waitForTimeout(600)
  const best = page.getByRole('radio', { name: /Best fit/ })
  check('the program that fits the answers is recommended and preselected', /Upper \/ Lower/.test(await best.innerText()) && (await best.getAttribute('aria-checked')) === 'true')
  await shot(page, 'onboarding-5-start')
  await fullShot(page, 'onboarding-5-start-full')
  await page.getByRole('button', { name: 'Start Upper / Lower' }).tap()

  // Today, with the program's first session lined up.
  await page.waitForURL(`${BASE_URL}/`)
  await todayReady(page)
  check('finishing lands on Today and stays there', pathOf(page) === '/')
  const card = await page.locator('.screen-body').innerText()
  check('Today offers the first session of the program', /UPPER A/i.test(card) && (await page.getByRole('button', { name: 'Start Upper A' }).count()) === 1)
  await shot(page, 'today-after-onboarding')
  await fullShot(page, 'today-after-onboarding-full')

  const stored = await withData(page, async (data) => {
    const settings = await data.settingsRepo.get()
    const active = await data.programsRepo.next()
    return {
      profile: settings.profile,
      onboarded: settings.onboardedAt !== undefined,
      increments: settings.equipment.incrementsKg,
      smallPlates: settings.equipment.plates.find((p) => p.weightKg === 1.25)?.count,
      weightKg: await data.bodyRepo.latestWeight(),
      program: active?.program.name,
      routines: (await data.routinesRepo.list()).length,
    }
  })
  check(
    'the answers are in settings',
    stored.onboarded &&
      stored.profile.sex === 'male' &&
      stored.profile.birthYear === 1990 &&
      stored.profile.heightCm === 181 &&
      stored.profile.experience === 'intermediate' &&
      stored.profile.goals.join() === 'hypertrophy,strength' &&
      stored.profile.trainingDaysPerWeek === 4,
    JSON.stringify(stored.profile),
  )
  check('the plates and the smallest step are stored', stored.smallPlates === 0 && stored.increments.barbell === 5, JSON.stringify(stored.increments))
  check('the weight is logged and the program is running', stored.weightKg === 82.4 && stored.program === 'Upper / Lower' && stored.routines === 4, `${stored.weightKg} kg, ${stored.program}, ${stored.routines} routines`)

  // Back from Today must not walk into the finished setup: the entry behind it is the page before the flow.
  await page.goBack()
  await page.waitForURL(`${BASE_URL}/`)
  await page.goBack()
  await page.waitForTimeout(800)
  check('Back from Today does not return to onboarding', !page.url().includes('/onboarding'), pathOf(page))
  await context.close()
}

// ── Skip ────────────────────────────────────────────────────────────────────

scenarios.skip = async () => {
  const { context, page } = await session()
  await wipe(page)
  await open(page, '/')
  await page.getByRole('button', { name: 'Skip for now' }).waitFor()
  await page.waitForTimeout(1700)
  await page.getByRole('button', { name: 'Skip for now' }).tap()
  await page.waitForURL(`${BASE_URL}/`)
  await todayReady(page)
  const text = await page.locator('.screen-body').innerText()
  check('skipping setup lands on a dashboard that says what each part is for', /No check-in yet/.test(text) && /NO PLAN YET/i.test(text) && /Insights start with data/.test(text))
  check('with nothing to plan, the first action is still one tap away', (await page.getByRole('button', { name: 'Start empty workout' }).count()) === 1)
  await shot(page, 'today-empty')
  await fullShot(page, 'today-empty-full')
  await open(page, '/')
  await todayReady(page)
  check('a skipped setup is not offered again', pathOf(page) === '/')
  await context.close()
}

// ── Setup that ends on the import screen ────────────────────────────────────

scenarios.import = async () => {
  const { context, page } = await session()
  await wipe(page)
  await open(page, '/onboarding?step=data')
  await page.getByRole('checkbox', { name: /Workout history/ }).tap()
  await page.waitForTimeout(500)
  await shot(page, 'onboarding-4-data-ticked')
  await page.getByRole('button', { name: 'Continue' }).tap()
  await page.waitForURL('**/onboarding?step=start')
  await page.getByRole('radio', { name: /Empty start/ }).waitFor()
  check('history to import preselects an empty start', (await page.getByRole('radio', { name: /Empty start/ }).getAttribute('aria-checked')) === 'true')
  await shot(page, 'onboarding-5-start-import')
  await page.getByRole('button', { name: 'Finish and import' }).tap()
  await page.waitForURL('**/settings/data')
  check('setup ends on the data screen in settings', pathOf(page) === '/settings/data')
  await context.close()
}

// ── Demo data ───────────────────────────────────────────────────────────────

scenarios.demo = async () => {
  const { context, page } = await session()
  await seedDemo(page, 'day-in-progress')
  await open(page, '/')
  await todayReady(page)
  check('a set-up owner goes straight to Today', pathOf(page) === '/')
  await shot(page, 'today-demo')
  const height = await fullShot(page, 'today-demo-full')
  console.log(`     dashboard height with demo data: ${height}px`)

  const body = page.locator('.screen-body')
  const text = await body.innerText()
  const score = Number((await page.getByRole('img', { name: /^Readiness \d+ of 100/ }).getAttribute('aria-label'))?.match(/\d+/)?.[0])
  check('the hero shows a readiness score and what moved it', score > 0 && score <= 100 && (await page.getByRole('list', { name: 'What moved the score' }).locator('li').count()) >= 1, `score ${score}`)
  check('the training card names the next session', /Upper A|Upper B|Lower A|Lower B/.test(text))
  check('the week shows sessions against the goal and volume against last week', /SESSIONS/i.test(text) && /VOLUME/i.test(text) && /last week/.test(text))

  const insights = page.locator('section[aria-labelledby="today-insights"] li a')
  const count = await insights.count()
  const hrefs = await insights.evaluateAll((links) => links.map((a) => a.getAttribute('href')))
  check('the feed holds one to five insights, each with a link', count >= 1 && count <= 5 && hrefs.every((href) => href?.startsWith('/')), `${count}: ${hrefs.join(' ')}`)
  check('a lab result brings the disclaimer with it', !hrefs.some((h) => h.startsWith('/body/vitals/')) || /not medical advice/.test(text))

  // One-tap water, and undo.
  const waterLine = () => body.getByText(/\/ [\d.]+ L$/).first().innerText()
  const before = await waterLine()
  await page.getByRole('button', { name: /Add 250 ml of water/ }).scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: /Add 250 ml of water/ }).tap()
  await page.getByText('250 ml of water added').waitFor()
  await page.waitForTimeout(900)
  const after = await waterLine()
  check('one tap adds a glass of water', before !== after, `${before} to ${after}`)
  await shot(page, 'today-demo-water')
  await page.getByRole('button', { name: 'Undo' }).tap()
  await page.waitForTimeout(1200)
  check('Undo takes it back', (await waterLine()) === before, await waterLine())

  // Quick action: log weight on the keypad.
  await body.evaluate((el) => el.scrollTo(0, 0))
  await page.getByRole('button', { name: 'Log weight', exact: true }).tap()
  await page.getByText('Body weight · today').first().waitFor()
  await page.waitForTimeout(500)
  await keypad(page, '83.9')
  await page.waitForTimeout(250)
  await shot(page, 'today-demo-weight-keypad')
  await keypad(page, '', 'Done')
  await page.getByText('Weight logged: 83.9 kg').waitFor()
  await page.waitForTimeout(900)
  // Rolling numbers live in a shadow tree, so the card is checked by its label: the last weigh-in is now today's.
  check('the keypad logs today\'s weight and the body card follows', /WEIGHT · TODAY/i.test(await body.innerText()))

  // Cards and insights lead to their detail screens.
  const follow = async (name, locator, expected) => {
    await locator.scrollIntoViewIfNeeded()
    await locator.tap()
    await page.waitForURL(`**${expected}`)
    check(`${name} opens ${expected}`, pathOf(page) === expected)
    await open(page, '/')
    await todayReady(page)
  }
  await follow('the settings button', page.getByRole('link', { name: 'Settings' }), '/settings')
  await follow('the readiness hero', page.getByRole('link', { name: /^Readiness \d+ of 100/ }), '/body/recovery')
  await follow('the week', page.getByRole('link', { name: 'Open workout history' }), '/history')
  await follow('the fuel card', page.getByRole('link', { name: 'Open fuel' }), '/fuel')
  // The whole card is the link, including the parts drawn on top of it.
  const ring = page.getByRole('img', { name: /^Energy / })
  await ring.scrollIntoViewIfNeeded()
  const ringBox = await ring.boundingBox()
  await page.touchscreen.tap(ringBox.x + ringBox.width / 2, ringBox.y + ringBox.height / 2)
  await page.waitForURL('**/fuel')
  check('a tap on the energy ring opens /fuel too', pathOf(page) === '/fuel')
  await open(page, '/')
  await todayReady(page)
  await follow('the body card', page.getByRole('link', { name: 'Open body' }), '/body')
  await follow('the muscle map', page.getByRole('link', { name: 'Open muscle statistics' }), '/stats/muscles')
  await follow('the first insight', insights.first(), hrefs[0])
  await follow('Add food', page.getByRole('link', { name: 'Add food' }), '/fuel/add')
  await context.close()
}

// ── Other shapes of data ────────────────────────────────────────────────────

/** Seed a shape, open Today, hand its text to the checks and keep a screenshot of the first screen. */
async function variant(shape, name, verify, { full = false } = {}) {
  const { context, page } = await session()
  await seedDemo(page, shape)
  await open(page, '/')
  await todayReady(page)
  await verify(page, await page.locator('.screen-body').innerText())
  await shot(page, name)
  if (full) await fullShot(page, `${name}-full`)
  await context.close()
}

scenarios.variants = async () => {
  await variant('no-checkin', 'today-no-checkin', async (page, text) => {
    check('without a check-in the hero asks for one', (await page.getByRole('link', { name: 'Check in' }).first().getAttribute('href')) === '/body/recovery' && /No check-in yet/.test(text))
  })

  await variant('partial-checkin', 'today-partial-checkin', async (page, text) => {
    check('a check-in with two fields still scores, and says the score is partial', (await page.getByRole('img', { name: /^Readiness \d+ of 100/ }).count()) === 1 && /PARTIAL/i.test(text))
  })

  await variant(
    'training-only',
    'today-training-only',
    async (page, text) => {
      const insights = await page.locator('section[aria-labelledby="today-insights"] li a').count()
      check('training data alone still gives a week, a plan and insights', /SESSIONS/i.test(text) && insights >= 1 && /Set targets/.test(text) && /Log weight/.test(text), `${insights} insights`)
    },
    { full: true },
  )

  await variant('low-readiness', 'today-rest-low-readiness', async (page, text) => {
    check('low readiness calls a rest day, and the session can still be started', /LOW READINESS/i.test(text) && /Readiness is low today/.test(text) && (await page.getByRole('button', { name: /^Start .* anyway$/ }).count()) === 1)
  })

  await variant('not-recovered', 'today-rest-not-recovered', async (page, text) => {
    check('muscles that are not recovered call a rest day, by name and by hours', /RECOVERING/i.test(text) && /The next session leans on/.test(text) && /more hours?\./.test(text))
  })

  await variant('trained-today', 'today-done', async (page, text) => {
    check('a session finished today is summed up with a link to it', /DONE/i.test(text) && /FINISHED \d\d:\d\d/i.test(text) && ((await page.getByRole('link', { name: 'View session' }).getAttribute('href')) ?? '').startsWith('/history/'))
  })

  await variant('lighter-week', 'today-lighter-week', async (page, text) => {
    check('a program\'s lighter week is announced and its sets are previewed as they will be done', /LIGHTER WEEK/i.test(text) && /This week: weights at 90%, one set fewer per exercise\./.test(text) && /13 sets in all/.test(text))
  })

  await variant(
    'imperial',
    'today-imperial',
    async (page, text) => {
      check('pounds, kilojoules and fluid ounces are used throughout', /\blb\b/.test(text) && /kJ/.test(text) && /fl oz/.test(text) && !/\d kg\b/.test(text) && !/kcal/.test(text), (text.match(/[^\n]*\d kg\b[^\n]*/) ?? [''])[0].slice(0, 80))
    },
    { full: true },
  )
}

// ── A training day, and a session in progress ───────────────────────────────

scenarios.session = async () => {
  const { context, page } = await session()
  await seedDemo(page, 'training-day')
  await open(page, '/')
  await todayReady(page)
  const start = page.getByRole('button', { name: /^Start (Upper|Lower) [AB]$/ })
  check('a training day offers Start in the first screen', (await start.count()) === 1 && (await start.boundingBox()).y + 56 < VIEWPORT.height - 80)
  const text = await page.locator('.screen-body').innerText()
  check('the session is previewed with its duration and the freshness of its muscles', /MIN/.test(text) && /MUSCLES · FRESHNESS/i.test(text) && /sets in all/.test(text))
  await shot(page, 'today-training-day')
  await fullShot(page, 'today-training-day-full')

  await start.tap()
  await page.waitForURL('**/workout')
  check('Start begins the session and opens the logger', pathOf(page) === '/workout')
  const active = await page.evaluate(() => JSON.parse(localStorage.getItem('soma.active-workout') ?? 'null')?.state?.workout?.name)
  check('the session is in the store', typeof active === 'string' && active.length > 0, String(active))

  await open(page, '/')
  await todayReady(page)
  check('with a session running, Today offers to resume it', (await page.getByRole('button', { name: 'Resume workout' }).count()) === 1 && /IN PROGRESS/i.test(await page.locator('.screen-body').innerText()))
  await shot(page, 'today-session-in-progress')
  await fullShot(page, 'today-session-in-progress-full')
  await page.getByRole('button', { name: 'Resume workout' }).tap()
  await page.waitForURL('**/workout')
  check('Resume returns to the logger', pathOf(page) === '/workout')
  await context.close()
}

// ── Reduced motion ──────────────────────────────────────────────────────────

scenarios.motion = async () => {
  const { context, page } = await session({ reducedMotion: 'reduce' })
  await wipe(page)
  await page.goto(`${BASE_URL}/onboarding`, { waitUntil: 'commit' })
  await page.getByRole('button', { name: 'Set up' }).waitFor()
  await page.waitForTimeout(200)
  const settled = await page.evaluate(() => ({
    actions: getComputedStyle(document.querySelector('.onb-actions')).opacity,
    mark: getComputedStyle(document.querySelector('.onb-mark')).strokeDashoffset,
    letters: [...document.querySelectorAll('.onb-letter')].map((el) => getComputedStyle(el).opacity).join(),
  }))
  check('with reduced motion the welcome screen is complete at once', settled.actions === '1' && Number.parseFloat(settled.mark) === 0 && settled.letters === '1,1,1,1', JSON.stringify(settled))
  await shot(page, 'onboarding-0-welcome-reduced-motion')

  await seedDemo(page, 'day-in-progress')
  await page.goto(`${BASE_URL}/`, { waitUntil: 'commit' })
  const dial = page.getByRole('img', { name: /^Readiness \d+ of 100/ })
  await dial.waitFor()
  await page.waitForTimeout(250)
  const lit = await dial.locator('svg line').evaluateAll((ticks) => ticks.filter((tick) => tick.style.stroke.includes('cyan')).length)
  check('with reduced motion the dial shows the score without sweeping up to it', lit > 10, `${lit} ticks lit`)
  await shot(page, 'today-reduced-motion')
  await context.close()
}

// ── Run ─────────────────────────────────────────────────────────────────────

for (const [name, run] of Object.entries(scenarios)) {
  if (ONLY && !ONLY.includes(name)) continue
  console.log(`\n${name}`)
  try {
    await run()
  } catch (error) {
    failed += 1
    console.log(`FAIL ${name} stopped: ${error.message.split('\n')[0]}`)
  }
}

await browser.close()

console.log(`\n${passed} passed, ${failed} failed, ${saved.length} screenshots in ${SHOTS}`)
if (problems.length > 0) {
  console.log(`\n${problems.length} error(s) logged by the page:`)
  for (const problem of [...new Set(problems)].slice(0, 20)) console.log(`  ${problem.slice(0, 400)}`)
}
process.exit(failed > 0 || problems.length > 0 ? 1 : 0)
