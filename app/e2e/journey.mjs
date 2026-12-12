/**
 * Browser check of one day with SOMA, across every area of the app.
 *
 *   npm run dev -- --port 5181          (in another terminal)
 *   node e2e/journey.mjs
 *
 * Every feature has a script of its own. This one walks a single path through
 * all of them the way the owner would on day one, to see that the features
 * work together: what one screen writes, the others show. It runs in one
 * browser profile that starts empty (no demo data anywhere), at 412x915 with
 * touch, and moves through the app by tapping: the page is loaded once at the
 * start and reloaded once at the end.
 *
 *   1 first run   `/` hands over to `/onboarding`; "Skip for now" lands on an
 *                 empty Today
 *   2 train       a routine, `Journey day`, built from two library exercises
 *                 found by name in the exercise picker, saved and listed
 *   3 workout     the routine started; two sets of each exercise typed on the
 *                 number pad and ticked, the rest timer skipped after each;
 *                 finished with a planned set of each left over; the summary
 *   4 session     the session on Today, in History and its detail, in Stats,
 *                 on the routine and in the exercise's own history
 *   5 body        today's weight from Today's quick action, then on Today,
 *                 Body and Weight
 *   6 fuel        a built-in food added to lunch by search and portion, then
 *                 in the diary and on Today
 *   7 recovery    the daily check-in, then the readiness score on Recovery,
 *                 Today and Body
 *   8 data        a full backup downloaded, everything erased behind the typed
 *                 word, first run again, the backup restored from its file
 *   9 reload      the page reloaded: nothing lost
 *
 * A number that two places show is compared between them: volume, sets, reps
 * and records between the summary, History, Stats, Today and the database;
 * the weight, the energy eaten, the water goal and the readiness score between
 * their screens; and the rows of every table before the erase, in the backup
 * file and after the restore.
 *
 * Nothing here depends on the hour (lunch is chosen by hand, not by the
 * clock). It does depend on the date: "today" has to be one day from the first
 * tap to the last, so a run that crosses midnight fails, and says so.
 *
 * Run it on a dev server nobody is editing under. A hot update that fails, a
 * reload or a lost connection during the run is reported apart from the app's
 * own errors and fails the run: start it again. (The first run on a new
 * checkout can meet such a reload while Vite bundles the dependencies.)
 *
 * A screenshot is saved at every step. Exits 1 when a check fails, when the
 * app logs an error or throws, or when the journey cannot go on.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5181
 *   SHOTS     output folder, default e2e/.shots/journey
 *   UNTIL     number of the last step to run (1-9), to look at part of the way
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// The global Playwright cannot be reached by a bare ESM import.
const { chromium } = createRequire(import.meta.url)('playwright')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5181'
const SHOTS = process.env.SHOTS ?? fileURLToPath(new URL('./.shots/journey', import.meta.url))
const UNTIL = Number(process.env.UNTIL ?? 9)
const VIEWPORT = { width: 412, height: 915 }
// The machine is shared and busy: be patient.
const TIMEOUT = 30_000

// ── What the day holds ──────────────────────────────────────────────────────

const ROUTINE = 'Journey day'
/** The two exercises, by their names in the library, and the sets logged of each: [kg, reps]. */
const LIFTS = [
  { name: 'Bench Press (Barbell)', sets: [[60, 8], [62.5, 6]] },
  { name: 'Lat Pulldown (Cable)', sets: [[45, 10], [50, 8]] },
]
const LOGGED = LIFTS.flatMap((lift) => lift.sets)
const SETS = LOGGED.length
const REPS = LOGGED.reduce((sum, [, reps]) => sum + reps, 0)
const VOLUME_KG = LOGGED.reduce((sum, [kg, reps]) => sum + kg * reps, 0)
const volumeOf = (lift) => lift.sets.reduce((sum, [kg, reps]) => sum + kg * reps, 0)
/** `Bench Press (Barbell)` as lists write it, without the equipment. */
const shortName = (name) => name.replace(/\s*\([^)]*\)\s*$/, '')

const WEIGHT_KG = 82.4
/** A starter food with round numbers: 165 kcal and 31 g of protein per 100 g. */
const FOOD = { name: 'Chicken breast, cooked', search: 'chicken breast', grams: 200, kcal: 330, proteinG: 62 }
/** The check-in as it is left: the form's own defaults, with sleep, sleep quality and energy moved a step up. */
const CHECKIN = { sleepHours: 8, sleepQuality: 4, energy: 4, soreness: 2, stress: 2, mood: 3 }

// ── Browser ─────────────────────────────────────────────────────────────────

mkdirSync(SHOTS, { recursive: true })
const downloads = mkdtempSync(path.join(tmpdir(), 'soma-journey-'))

const browser = await chromium.launch()
// A fresh profile: its own, empty, IndexedDB and localStorage.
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
page.setDefaultTimeout(TIMEOUT)

const pathOf = () => {
  const url = new URL(page.url())
  return url.pathname + url.search
}

/** Errors the app logged or threw, each with the screen it happened on. */
const problems = []
/**
 * What the dev server did to the page during the run: hot updates, the ones
 * that failed, a lost connection. They mean the app's source was being edited
 * at the time. That is not the app's doing, so it is kept apart from the
 * app's own errors; but a run it happened under is not a clean run, and it
 * explains one that stops for no reason of its own.
 */
const server = { hotUpdates: 0, errors: [], connectionLost: false }
page.on('console', (message) => {
  const text = message.text()
  // Vite's client signs what it logs.
  if (text.startsWith('[vite]')) {
    if (message.type() === 'error') server.errors.push(text)
    else if (/^\[vite\] (css )?hot updated/.test(text)) server.hotUpdates += 1
    else if (/^\[vite\] server connection lost/.test(text)) server.connectionLost = true
  } else if (message.type() === 'error') {
    problems.push(`console.error on ${pathOf()}: ${text}`)
  }
})
page.on('pageerror', (error) => problems.push(`pageerror on ${pathOf()}: ${error.message}`))
/** Loads of the page, and how many of them the journey asked for: the first visit and the reload that ends it. */
const loads = { seen: 0, asked: 0 }
page.on('load', () => {
  loads.seen += 1
})
/** Requests that left the dev server. The app has no server of its own, so there should be none. */
const outside = new Set()
page.on('request', (request) => {
  const url = request.url()
  if (/^https?:/.test(url) && new URL(url).host !== new URL(BASE_URL).host) outside.add(new URL(url).host)
})

let passed = 0
/** Names of the checks that failed, for the recap at the end. */
const failures = []
/** One line per check. The detail is what was read: always shown for a failure, and for a pass when it is short. */
function check(name, ok, detail = '') {
  if (ok) passed += 1
  else failures.push(name)
  const note = String(detail ?? '')
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${note && (!ok || note.length <= 72) ? `  (${note.slice(0, 400)})` : ''}`)
}

const saved = []
async function shot(name) {
  const file = path.join(SHOTS, `${name}.png`)
  await page.screenshot({ path: file })
  saved.push(file)
}

/**
 * A short pause, at most 800 ms, for a sheet, a page or a dial to finish
 * moving before it is photographed. Nothing is checked on the strength of a
 * pause: checks wait on what they read.
 */
const rest = (ms = 500) => page.waitForTimeout(ms)

/** Whether an element shows up within a few seconds. */
const appears = (locator, timeout = 5000) =>
  locator
    .first()
    .waitFor({ timeout })
    .then(
      () => true,
      () => false,
    )

/** Read until `accept` likes the value or time runs out. Resolves to the last value read. */
async function eventually(read, accept = Boolean, timeout = 8000) {
  const deadline = Date.now() + timeout
  let value = await read()
  while (!accept(value) && Date.now() < deadline) {
    await page.waitForTimeout(100)
    value = await read()
  }
  return value
}

/**
 * Text as it reads on screen, on one line and in lower case. Headings and
 * labels are set in capitals by the stylesheet, and `innerText` follows the
 * stylesheet; lower case makes a comparison independent of that.
 */
const flat = (text) => text.replace(/\s+/g, ' ').trim().toLowerCase()
/** True when flattened text holds every one of the parts, whatever their case. */
const has = (text, ...parts) => parts.every((part) => text.includes(String(part).toLowerCase()))
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** `1,705` as the app writes it. */
const grouped = (value) => value.toLocaleString('en-US')
/** The first number in a text: `Energy 330 kcal, no target set` gives 330. */
const numberIn = (text) => Number((/-?[\d,]+(?:\.\d+)?/.exec(text ?? '')?.[0] ?? 'NaN').replace(/,/g, ''))
/** The goal in a water line, in millilitres: `water 0 / 2.5 l` and `0 ml of 2.9 L water` give 2500 and 2900. */
function goalMl(text) {
  const match = /(?:\/|\bof) ([\d.,]+) ?(ml|l)\b/i.exec(text ?? '')
  return match ? Math.round(Number(match[1].replace(/,/g, '')) * (match[2].toLowerCase() === 'l' ? 1000 : 1)) : Number.NaN
}
/** The level a readiness label names: `Readiness 80 of 100, High` gives `high`. */
const levelIn = (label) => /of 100, (\w+)/.exec(label ?? '')?.[1]?.toLowerCase()

// ── The app, from inside the page ───────────────────────────────────────────

/**
 * Run a function against the app's own data layer, in the page: `fn(app, arg)`.
 * `app` holds the repositories, `countDataRows()` and the date helpers. A cold
 * dev server reloads the page once while it pre-bundles a dependency, which
 * fails an import in flight; a retry gets past that.
 */
async function data(fn, arg) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await page.evaluate(
        async ({ source, arg }) => {
          const [repos, overview, dates] = await Promise.all([
            import('/src/data/repos/index.ts'),
            import('/src/data/io/overview.ts'),
            import('/src/domain/dates.ts'),
          ])
          // eslint-disable-next-line no-new-func
          return new Function('app', 'arg', `return (${source})(app, arg)`)({ ...repos, ...overview, ...dates }, arg)
        },
        { source: fn.toString(), arg },
      )
    } catch (error) {
      if (attempt >= 3 || !/context was destroyed|navigation|Failed to fetch dynamically imported module/i.test(String(error))) throw error
      await page.waitForTimeout(700)
    }
  }
}

/** Rows per table, as the database holds them. */
const rowCounts = () => data((app) => app.countDataRows())
const tablesThatDiffer = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((name) => a[name] !== b[name])
const describeDiffering = (a, b) => tablesThatDiffer(a, b).map((name) => `${name}: ${a[name]} -> ${b[name]}`).join(', ')

/**
 * The number a rolling numeral shows. Its digits live in a shadow tree, so
 * `innerText` is empty; this reads the digit each column has settled on. With
 * a `label`, the numeral is the one that belongs to that label inside
 * `scope`: the nearest one going up from the label's own element. Without,
 * it is the first numeral in `scope`.
 */
async function figure(scope, label) {
  const wanted = label instanceof RegExp ? { source: label.source, flags: label.flags } : label === undefined ? null : { text: label }
  const read = () =>
    scope.first().evaluate((root, wanted) => {
      let host = null
      if (wanted === null) {
        host = root.querySelector('number-flow-react')
      } else {
        const matches = wanted.source ? (text) => new RegExp(wanted.source, wanted.flags).test(text) : (text) => text.toLowerCase() === wanted.text.toLowerCase()
        const leaf = [...root.querySelectorAll('*')].find((el) => el.childElementCount === 0 && matches((el.textContent ?? '').trim()))
        for (let node = leaf?.parentElement; node && !host; node = node === root ? null : node.parentElement) host = node.querySelector('number-flow-react')
      }
      if (!host?.shadowRoot) return Number.NaN
      let text = ''
      for (const part of host.shadowRoot.querySelectorAll('.digit, .symbol')) {
        if (part.classList.contains('digit')) text += part.style.getPropertyValue('--current').trim()
        else text += part.querySelector('.symbol__value:not([inert])')?.textContent ?? ''
      }
      return Number(text.replace(/,/g, '').replace('\u2212', '-'))
    }, wanted)
  // Two readings that agree: a numeral that has only just mounted, or is between two values, is read again.
  let last = await read()
  for (let i = 0; i < 25; i++) {
    await page.waitForTimeout(120)
    const next = await read()
    if (next === last && !Number.isNaN(next)) return next
    last = next
  }
  return last
}

/** Wait for a numeral to show `expected` (numbers count up when a screen arrives); gives back what it shows in the end. */
const figureBecomes = (scope, label, expected) => eventually(() => figure(scope, label), (value) => value === expected, 6000)

// ── Getting around ──────────────────────────────────────────────────────────

/** The screen has loaded what it shows: its title is up and nothing on it is still marked busy. */
async function screen(title) {
  await page.getByRole('heading', { name: title, level: 1, exact: true }).first().waitFor()
  await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, { timeout: TIMEOUT })
}

/** One of the five tabs of the bottom navigation. */
async function tab(name, route) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true }).tap()
  await page.waitForURL(BASE_URL + route)
  await screen(name)
}

/** The Back button of a pushed screen: the first on it, ahead of any "Back" among the muscle filters. */
async function back(route) {
  await page.getByRole('button', { name: 'Back', exact: true }).first().tap()
  await page.waitForURL(typeof route === 'string' ? BASE_URL + route : route)
}

const body = () => page.locator('.screen-body')
/** The nearest box around a link: the card it covers or sits in. */
const boxOf = (link) => link.locator('xpath=ancestor::div[1]')
/**
 * A card of Today, found by the screen it opens. Looked for inside the
 * screen, where the bottom navigation and its links to the same places are
 * not.
 */
const cardTo = (route) => boxOf(body().locator(`a[href="${route}"]`).first())

const toasts = () => page.locator('[data-sonner-toast]')
/** Wait for a toast that says `text`; resolves to all of what it says. */
async function toast(text) {
  const item = toasts().filter({ hasText: text }).first()
  await item.waitFor()
  return flat(await item.innerText())
}
/** Send the toasts away, the way a swipe does, so they do not sit over a header or a screenshot. */
async function clearToasts() {
  await page.evaluate(async () => (await import('/src/ui/toast.ts')).toast.dismiss())
  await page.waitForFunction(() => document.querySelectorAll('[data-sonner-toast]').length === 0, null, { timeout: 9000 }).catch(() => undefined)
}

/**
 * A reminder to back up can drop in a few seconds after the app opens, once
 * there is something to lose. That is the app working as intended, and the
 * reminder lies over the header. Whenever it is in the way of a tap it is sent
 * away first, as the owner would do.
 */
await page.addLocatorHandler(toasts().filter({ has: page.getByRole('button', { name: 'Back up', exact: true }) }), async () => {
  console.log(`     a reminder to back up came up on ${pathOf()} and was sent away`)
  await clearToasts()
})

/** Type on the number pad the way a thumb does, key by key. */
async function type(pad, value) {
  for (const key of String(value)) await pad.getByRole('button', { name: key === '.' ? 'Decimal point' : key, exact: true }).tap()
}

/** Wait until an element has faded in all the way: itself and everything around it at full opacity. */
const fadedIn = (locator) =>
  locator.evaluate(
    (el) =>
      new Promise((resolve) => {
        const deadline = performance.now() + 8000
        const solid = () => {
          for (let node = el; node; node = node.parentElement) if (Number(getComputedStyle(node).opacity) < 1) return false
          return true
        }
        const look = () => (solid() ? resolve(true) : performance.now() > deadline ? resolve(false) : requestAnimationFrame(look))
        look()
      }),
  )

// ── Today, read the same way every time it is visited ───────────────────────

async function todayReady() {
  await page.waitForURL(BASE_URL + '/')
  await screen('Today')
}

/**
 * What Today says about the session, the weight, the energy eaten and
 * readiness. Absent parts read as `null`. Cards and links are found by where
 * they lead, which the route map fixes, rather than by their wording.
 */
async function readToday() {
  const text = flat(await body().innerText())
  // The training card links to the session once one is done today: the first link to a workout on the screen.
  const session = body().locator('a[href^="/history/"]').first()
  const energy = page.getByRole('img', { name: /^Energy / })
  const readiness = page.getByRole('link', { name: /^Readiness \d+ of 100/ })
  const weightCard = cardTo('/body')
  const weekCard = cardTo('/history')
  const weighedToday = has(flat(await weightCard.innerText()), 'Weight · today')
  // The insight about records is the one that leads to them.
  const records = (await page.locator('section[aria-labelledby="today-insights"] a[href="/stats/records"]').allInnerTexts()).map(flat)[0]
  return {
    text,
    done: (await session.count()) === 1 ? { href: await session.getAttribute('href'), card: flat(await boxOf(session).innerText()) } : null,
    // Lifts the feed says a record was set on: `New best on Bench press`, `New bests on 2 lifts`.
    newBests: records === undefined ? 0 : Number(/ on (\d+) lifts/.exec(records)?.[1] ?? 1),
    recordsInsight: records ?? '',
    // The week card leads with how much of the week's goal is done, then gives the week's volume.
    weekSessions: await figure(weekCard),
    weekVolume: await figure(weekCard, 'Volume'),
    weightToday: weighedToday ? await figure(weightCard, /^weight · today$/i) : null,
    energyKcal: (await energy.count()) === 1 ? numberIn(await energy.getAttribute('aria-label')) : null,
    // `Water 0 / 2.5 L` on the fuel card.
    waterGoalMl: goalMl(/water [\d.,]+ \/ [\d.,]+ ?(?:ml|l)\b/.exec(flat(await cardTo('/fuel').innerText()))?.[0]),
    readiness: (await readiness.count()) === 1 ? numberIn(await readiness.getAttribute('aria-label')) : null,
    // `Readiness 80 of 100, high. …`: the word after the score.
    readinessLevel: (await readiness.count()) === 1 ? levelIn(await readiness.getAttribute('aria-label')) : null,
  }
}

// ── The journey ─────────────────────────────────────────────────────────────

/** What the earlier steps hand to the later ones. */
const seen = {}

const steps = []
const step = (name, run) => steps.push({ name, run })

// 1 ─ First run ──────────────────────────────────────────────────────────────

step('first run', async () => {
  loads.asked += 1
  await page.goto(BASE_URL + '/')
  await page.waitForURL('**/onboarding')
  check('an empty database sends / to /onboarding', pathOf() === '/onboarding')

  const start = await data(async (app) => ({ counts: await app.countDataRows(), settings: await app.settingsRepo.get(), today: app.toDay() }))
  seen.today = start.today
  const stored = Object.entries(start.counts).filter(([, count]) => count > 0)
  check('nothing is stored yet, and setup has not been done', stored.length === 0 && start.settings.onboardedAt === undefined, stored.map(([name, count]) => `${name}: ${count}`).join(', '))

  const skip = page.getByRole('button', { name: 'Skip for now', exact: true })
  await skip.waitFor()
  const shown = await fadedIn(skip)
  check('the welcome screen offers setup and a quiet way past it', shown && (await page.getByRole('button', { name: 'Set up', exact: true }).isVisible()) && (await page.getByRole('img', { name: 'SOMA' }).count()) === 1)
  await shot('01-onboarding')

  await skip.tap()
  await todayReady()
  const said = ['No check-in yet', 'No plan yet', 'Insights start with data']
  const text = await eventually(async () => flat(await body().innerText()), (words) => has(words, ...said))
  check('skipping lands on Today and stays there', pathOf() === '/')
  check('an empty Today says what each part is for', has(text, ...said), text.slice(0, 120))
  check('and offers the first actions', (await page.getByRole('button', { name: 'Start empty workout', exact: true }).count()) === 1 && (await page.getByRole('navigation', { name: 'Quick actions' }).getByRole('button', { name: 'Log weight' }).count()) === 1)
  const after = await data(async (app) => ({ counts: await app.countDataRows(), onboarded: (await app.settingsRepo.get()).onboardedAt !== undefined }))
  const rows = Object.entries(after.counts).filter(([name, count]) => name !== 'settings' && count > 0)
  check('the skip is remembered, and nothing else was written', after.onboarded && rows.length === 0, rows.map(([name, count]) => `${name}: ${count}`).join(', '))
  await rest(500)
  await shot('01-today-empty')
})

// 2 ─ Train: a routine from two library exercises ────────────────────────────

step('train', async () => {
  await tab('Train', '/train')
  check('with no routines, Train says what they are for', await appears(page.getByText('No routines yet')))
  await page.getByRole('button', { name: 'New routine', exact: true }).tap()
  await page.waitForURL('**/train/routine/new/edit')
  await screen('New routine')
  await page.getByLabel('Name', { exact: true }).fill(ROUTINE)

  await page.getByRole('button', { name: 'Add exercises', exact: true }).tap()
  const picker = page.getByRole('dialog', { name: 'Add exercises' })
  await picker.waitFor()
  const search = picker.getByRole('searchbox', { name: 'Search exercises' })
  for (const lift of LIFTS) {
    await search.fill(lift.name)
    // The results of this search, not the list that was up before it: they come under "Results", the exact name first.
    await picker.getByText(/^Results?$/).waitFor()
    const top = picker.getByTestId('picker-list').getByRole('button').first()
    const leads = await eventually(async () => flat(await top.innerText()), (text) => text.startsWith(lift.name.toLowerCase()))
    // The row whose name is exactly this, not "Incline Bench Press (Barbell)".
    const row = picker.getByRole('button', { name: new RegExp(`^${escapeRegExp(lift.name)}`) })
    await row.waitFor()
    if (lift === LIFTS[0]) {
      await rest(400)
      await shot('02-picker-search')
    }
    await row.tap()
    const taken = await eventually(() => row.getAttribute('aria-pressed'), (pressed) => pressed === 'true')
    check(`the picker finds ${lift.name} by name, first among the results, and takes it`, leads.startsWith(lift.name.toLowerCase()) && taken === 'true', leads.slice(0, 60))
  }
  const chosen = flat(await picker.getByRole('button', { name: /^Selected/ }).innerText())
  check('the picker counts what is chosen', chosen === `selected ${LIFTS.length}`, chosen)
  await picker.getByTestId('picker-add').tap()
  await picker.waitFor({ state: 'hidden' })

  const cards = page.getByTestId('editor-exercise')
  const inEditor = (await eventually(() => cards.allInnerTexts(), (texts) => texts.length === LIFTS.length)).map((text) => flat(text))
  check('both exercises are in the routine, in the order they were chosen', inEditor.length === LIFTS.length && LIFTS.every((lift, i) => has(inEditor[i], lift.name)), inEditor.join(' | ').slice(0, 140))
  await rest(400)
  await shot('02-routine-editor')

  await page.getByRole('button', { name: 'Save', exact: true }).tap()
  await page.waitForURL(/\/train\/routine\/(?!new)[^/]+$/)
  await screen(ROUTINE)
  seen.routineId = pathOf().split('/').pop()
  check('saving opens the routine and says so', has(await toast('Routine saved'), 'Routine saved') && pathOf() === `/train/routine/${seen.routineId}`)
  await clearToasts()

  const routine = await data(async (app, id) => {
    const routine = await app.routinesRepo.get(id)
    return routine ? { name: routine.name, exercises: routine.exercises.map((entry) => ({ id: entry.exerciseId, sets: entry.sets.length })) } : null
  }, seen.routineId)
  seen.exerciseIds = routine?.exercises.map((entry) => entry.id) ?? []
  seen.plannedSets = routine?.exercises.reduce((sum, entry) => sum + entry.sets, 0) ?? 0
  check('the routine is stored with its two exercises and their planned sets', routine?.name === ROUTINE && routine.exercises.length === LIFTS.length && routine.exercises.every((entry) => entry.sets > 2), JSON.stringify(routine))

  await back('/train')
  await screen('Train')
  const listed = page.getByRole('link', { name: `Open ${ROUTINE}`, exact: true })
  await listed.first().waitFor()
  const train = flat(await body().innerText())
  check(
    'the routine is on Train, in the list and as the next thing to do',
    (await listed.count()) >= 1 && (await page.getByRole('button', { name: `Start ${ROUTINE}`, exact: true }).count()) >= 1 && has(train, 'Next up', LIFTS.map((lift) => shortName(lift.name)).join(', '), `${LIFTS.length} ex ·`, `${seen.plannedSets} sets`),
    train.slice(0, 200),
  )
  await rest(500)
  await shot('02-train')
})

// 3 ─ Workout: start, log, rest, finish ──────────────────────────────────────

step('workout', async () => {
  await page.getByRole('button', { name: `Start ${ROUTINE}`, exact: true }).first().tap()
  await page.waitForURL('**/workout')
  const name = page.getByLabel('Workout name')
  await name.waitFor()
  const clock = page.getByRole('timer', { name: 'Workout time' })
  check('starting the routine opens the logger with it, and its clock runs', pathOf() === '/workout' && (await name.inputValue()) === ROUTINE && (await appears(clock)))
  const sections = await Promise.all(LIFTS.map((lift) => page.getByRole('region', { name: lift.name, exact: true }).count()))
  check('both exercises are there with their planned sets', sections.every((count) => count === 1) && (await page.getByRole('checkbox', { name: /^Set \d+ done$/ }).count()) === seen.plannedSets, `${sections.join('+')} cards`)
  await rest(600)
  await shot('03-logger')

  const timer = page.getByRole('timer', { name: /^Rest/ })
  let rests = 0
  for (const lift of LIFTS) {
    const card = page.getByRole('region', { name: lift.name, exact: true })
    for (const [index, [kg, reps]] of lift.sets.entries()) {
      const set = `Set ${index + 1}`
      const row = card.getByRole('group', { name: set, exact: true })
      const first = lift === LIFTS[0] && index === 0

      // Weight, Next, reps, Done: one visit to the pad for the row.
      await row.getByRole('button', { name: new RegExp(`^Weight, ${set}:`) }).tap()
      let pad = page.getByRole('dialog', { name: `Weight · ${set}`, exact: true })
      await pad.waitFor()
      await type(pad, kg)
      if (first) {
        await rest(400)
        await shot('03-number-pad')
      }
      await pad.getByRole('button', { name: 'Next', exact: true }).tap()
      pad = page.getByRole('dialog', { name: `Reps · ${set}`, exact: true })
      await pad.waitFor()
      await type(pad, reps)
      await pad.getByRole('button', { name: 'Done', exact: true }).first().tap()
      await pad.waitFor({ state: 'hidden' })

      const typed = [
        await row.getByRole('button', { name: new RegExp(`^Weight, ${set}:`) }).getAttribute('aria-label'),
        await row.getByRole('button', { name: new RegExp(`^Reps, ${set}:`) }).getAttribute('aria-label'),
      ]
      const tick = row.getByRole('checkbox', { name: `${set} done`, exact: true })
      await tick.tap()
      const ticked = await eventually(() => tick.isChecked())
      check(`${lift.name}, set ${index + 1}: ${kg} kg x ${reps} is typed on the pad and ticked`, typed[0] === `Weight, ${set}: ${kg}` && typed[1] === `Reps, ${set}: ${reps}` && ticked, typed.join(' | '))

      // The rest timer comes up by itself. Skip it.
      await timer.waitFor()
      rests += 1
      if (first) {
        check('a tick starts the rest timer', /^Rest, \d+:\d\d left$/.test((await timer.getAttribute('aria-label')) ?? ''), (await timer.getAttribute('aria-label')) ?? '')
        await rest(400)
        await shot('03-rest-timer')
      }
      await timer.getByRole('button', { name: 'Skip rest', exact: true }).tap()
      await timer.waitFor({ state: 'hidden' })
    }
  }
  check('the rest timer came up after every tick and went away when skipped', rests === SETS && (await timer.count()) === 0, `${rests} rests`)

  // The line the clock sits in: `0:13 · 4/6 sets · 1,705 kg`, the 4 being a rolling numeral.
  const line = clock.locator('xpath=..')
  const status = flat(await line.innerText())
  check('the header counts the sets done and the load moved', (await figure(line)) === SETS && has(status, `/${seen.plannedSets} sets`, `${grouped(VOLUME_KG)} kg`), status)
  await shot('03-logged')

  await page.getByRole('button', { name: 'Finish', exact: true }).tap()
  const ask = page.getByRole('alertdialog')
  await ask.waitFor()
  const question = flat(await ask.innerText())
  check('finishing with planned sets left asks first', has(question, `Finish with ${seen.plannedSets - SETS} sets unticked?`), question.slice(0, 90))
  await rest(400)
  await shot('03-finish-confirm')
  await ask.getByRole('button', { name: 'Finish anyway', exact: true }).tap()
  await page.waitForURL(/\/workout\/summary\/[^/]+$/)
  await screen('Summary')
  seen.workoutId = pathOf().split('/').pop()

  // The numbers count up on arrival.
  seen.summary = {
    volume: await figureBecomes(body(), 'Volume', VOLUME_KG),
    sets: await figureBecomes(body(), 'Sets', SETS),
    reps: await figureBecomes(body(), 'Reps', REPS),
    // Lifts the summary lists a record for. The first session of an exercise is a baseline, not a record.
    records: await page.getByRole('region', { name: 'Records', exact: true }).getByRole('listitem').count(),
  }
  check('the summary shows the session: its name, volume, sets and reps', (await appears(page.getByRole('heading', { name: ROUTINE, level: 2 }))) && seen.summary.volume === VOLUME_KG && seen.summary.sets === SETS && seen.summary.reps === REPS, JSON.stringify(seen.summary))
  await rest(600)
  await shot('03-summary')

  seen.workout = await data(async (app, id) => {
    const workout = await app.workoutsRepo.get(id)
    return workout
      ? {
          name: workout.name,
          day: workout.day,
          routineId: workout.routineId,
          totals: workout.totals,
          exercises: workout.exercises.map((entry) => ({ id: entry.exerciseId, sets: entry.sets.map((set) => [set.weightKg, set.reps, set.done]) })),
          count: await app.workoutsRepo.count(),
        }
      : null
  }, seen.workoutId)
  const logged = seen.workout?.exercises.map((entry) => entry.sets.map(([kg, reps]) => `${kg}x${reps}`).join(' ')).join(' | ')
  check(
    'the workout is saved once, with the ticked sets only',
    seen.workout?.count === 1 && seen.workout.name === ROUTINE && seen.workout.routineId === seen.routineId && logged === LIFTS.map((lift) => lift.sets.map(([kg, reps]) => `${kg}x${reps}`).join(' ')).join(' | '),
    logged,
  )
  check(
    'summary and database agree on volume, sets and reps',
    seen.workout?.totals.volumeKg === seen.summary.volume && seen.workout.totals.sets === seen.summary.sets && seen.workout.totals.reps === seen.summary.reps,
    JSON.stringify(seen.workout?.totals),
  )
  check('a first session is a baseline: the summary celebrates no record, and none is stored', seen.summary.records === 0 && seen.workout?.totals.prs === 0, `summary ${seen.summary.records}, stored ${seen.workout?.totals.prs}`)

  await page.getByRole('button', { name: 'Done', exact: true }).tap()
  await todayReady()
  check('Done leaves the summary for Today, and the session is over', pathOf() === '/' && (await page.getByRole('link', { name: /^Workout in progress/ }).count()) === 0)
})

// 4 ─ The session, everywhere it should show ─────────────────────────────────

step('session', async () => {
  // Today.
  const today = await eventually(readToday, (state) => state.done !== null && state.weekVolume === VOLUME_KG)
  check('Today shows the session as done today, at its time', today.done !== null && today.done.href === `/history/${seen.workoutId}` && has(today.done.card, 'Today', 'Done', ROUTINE) && /\b\d{1,2}:\d\d\b/.test(today.done.card), today.done?.card.slice(0, 80))
  check('with the same sets and volume as the summary', today.done !== null && new RegExp(`sets ${SETS}\\b`).test(today.done.card) && has(today.done.card, `volume ${grouped(seen.summary.volume)} kg`), today.done?.card)
  check('and the week counts one session and its volume', today.weekSessions === 1 && today.weekVolume === seen.summary.volume, `${today.weekSessions} in the week, ${today.weekVolume} kg`)
  await rest(600)
  await shot('04-today-done')

  // History, from the week on Today.
  await body().locator('a[href="/history"]').tap()
  await page.waitForURL('**/history')
  await screen('History')
  // Every card of the list leads to its workout.
  const entry = body().locator('a[href^="/history/"]')
  await entry.first().waitFor()
  const listed = flat(await entry.first().innerText())
  check('History lists the session, once, under its name', (await entry.count()) === 1 && (await entry.getAttribute('href')) === `/history/${seen.workoutId}` && listed.startsWith(ROUTINE.toLowerCase()), `listed ${await entry.count()}`)
  check(
    'its card carries the same volume and sets, and both exercises',
    has(listed, `${grouped(seen.summary.volume)} kg`, `${SETS} sets`) && LIFTS.every((lift) => new RegExp(`${lift.sets.length}× ?${escapeRegExp(lift.name.toLowerCase())}`).test(listed)),
    listed,
  )
  await rest(500)
  await shot('04-history')

  await entry.tap()
  await page.waitForURL(`**/history/${seen.workoutId}`)
  await screen(ROUTINE)
  // The totals at the top, each in an element the screen names for checks like this one.
  const total = (name) => page.locator(`[data-block="detail-totals"] [data-stat="${name}"]`)
  const detail = {
    volume: await figureBecomes(total('volume'), undefined, seen.summary.volume),
    sets: await figureBecomes(total('sets'), undefined, seen.summary.sets),
    reps: await figureBecomes(total('reps'), undefined, seen.summary.reps),
  }
  check('the detail shows the same volume, sets and reps as the summary', detail.volume === seen.summary.volume && detail.sets === seen.summary.sets && detail.reps === seen.summary.reps, JSON.stringify(detail))
  const exercises = await Promise.all(LIFTS.map(async (lift) => flat(await page.getByRole('link', { name: new RegExp(`^${escapeRegExp(lift.name)}`) }).innerText())))
  check(
    'with both exercises, each with its sets and its share of the volume',
    LIFTS.every((lift, i) => has(exercises[i], `${lift.sets.length} sets · ${grouped(volumeOf(lift))} kg`)),
    exercises.join(' | '),
  )
  // A row reads `1 60 kg × 8 reps`, after the Delete that a swipe uncovers.
  const rows = (await page.getByRole('listitem').filter({ has: page.getByRole('button', { name: /^Set type:/ }) }).allInnerTexts()).map((text) => flat(text).replace(/^delete /, ''))
  const expectedRows = LIFTS.flatMap((lift) => lift.sets.map(([kg, reps], i) => `${i + 1} ${kg} kg × ${reps} reps`))
  check('and four sets, as they were typed', rows.length === SETS && rows.join(' | ') === expectedRows.join(' | '), rows.join(' | '))
  await rest(500)
  await shot('04-history-detail')

  // Stats.
  await back('/history')
  await back('/')
  await todayReady()
  await tab('Stats', '/stats')
  // The headline numbers of the period. Each sits in an element the screen names for checks like this one.
  const headline = (name) => page.locator(`[data-block="headline"] [data-stat="${name}"]`)
  const stats = {
    volume: await figureBecomes(headline('volume'), undefined, seen.summary.volume),
    workouts: await figure(headline('workouts')),
    sets: await figure(headline('sets')),
    records: await figure(headline('records')),
  }
  check('Stats shows a volume for the period, and it is this session', stats.volume > 0 && stats.volume === seen.summary.volume, `${stats.volume} kg`)
  check('with one workout and its four sets', stats.workouts === 1 && stats.sets === SETS, `workouts ${stats.workouts}, sets ${stats.sets}`)
  check('and as many records as the workout holds', stats.records === seen.workout.totals.prs, `Stats ${stats.records}, stored ${seen.workout.totals.prs}`)
  check(
    'Today\'s insights announce a new best only where Stats counts a record',
    (today.newBests > 0) === (stats.records > 0),
    `Today: "${today.recordsInsight.slice(0, 150)}"; Stats: ${stats.records} records; summary: ${seen.summary.records}`,
  )
  await rest(600)
  await shot('04-stats')

  // The exercise's own history: Train, the routine, the exercise.
  await tab('Train', '/train')
  check('Train counts the session in its week', /this week · 1 of \d+ /.test(flat(await body().innerText())), flat(await body().innerText()).slice(0, 60))
  await page.getByRole('link', { name: `Open ${ROUTINE}`, exact: true }).first().tap()
  await page.waitForURL(`**/train/routine/${seen.routineId}`)
  await screen(ROUTINE)
  const recent = page.locator(`a[href="/history/${seen.workoutId}"]`)
  await recent.waitFor()
  const recentText = flat(await recent.innerText())
  check('the routine lists the session among its recent ones, with the same sets and volume', has(recentText, `${SETS} sets`, `${grouped(seen.summary.volume)} kg`), recentText)
  await recent.scrollIntoViewIfNeeded()
  await rest(500)
  await shot('04-routine')
  await page.getByRole('link', { name: new RegExp(escapeRegExp(LIFTS[0].name)) }).first().tap()
  await page.waitForURL(`**/exercises/${seen.exerciseIds[0]}`)
  await page.getByRole('tab', { name: 'History', exact: true }).tap()
  await page.waitForURL(/\/exercises\/[^/]+\?tab=history$/)
  const session = page.getByRole('tabpanel').locator('a[href^="/history/"]')
  await session.first().waitFor()
  const history = flat(await page.getByRole('tabpanel').innerText())
  check(`the history of ${LIFTS[0].name} lists the session, and only it`, (await session.count()) === 1 && (await session.getAttribute('href')) === `/history/${seen.workoutId}` && has(history, ROUTINE), history.slice(0, 120))
  check('with the sets that were logged', has(history, ...LIFTS[0].sets.map(([kg, reps]) => `${kg} kg × ${reps}`)), history.slice(0, 160))
  await rest(500)
  await shot('04-exercise-history')

  await back(new RegExp(`/train/routine/${seen.routineId}$`))
  await back('/train')
  await tab('Today', '/')
})

// 5 ─ Body: today's weight ───────────────────────────────────────────────────

step('body', async () => {
  await page.getByRole('navigation', { name: 'Quick actions' }).getByRole('button', { name: 'Log weight' }).tap()
  const pad = page.getByRole('dialog', { name: 'Body weight · today', exact: true })
  await pad.waitFor()
  await type(pad, WEIGHT_KG)
  await rest(400)
  await shot('05-weight-pad')
  await pad.getByRole('button', { name: 'Done', exact: true }).first().tap()
  await pad.waitFor({ state: 'hidden' })
  const said = await toast('Weight logged')
  check('the pad logs the weight and says so', has(said, `Weight logged: ${WEIGHT_KG} kg`), said)
  await clearToasts()

  const today = await eventually(readToday, (state) => state.weightToday === WEIGHT_KG)
  check('Today shows it as today\'s weight', today.weightToday === WEIGHT_KG, String(today.weightToday))
  await cardTo('/body').scrollIntoViewIfNeeded()
  await rest(500)
  await shot('05-today-weight')

  const entries = await data(async (app) => (await app.bodyRepo.list()).map((entry) => ({ day: entry.day, weightKg: entry.weightKg })))
  check('one weigh-in is stored, for today', entries.length === 1 && entries[0].weightKg === WEIGHT_KG && entries[0].day === seen.today, JSON.stringify(entries))

  await tab('Body', '/body')
  const trend = await figureBecomes(body(), 'Trend', WEIGHT_KG)
  const bodyText = flat(await body().innerText())
  check('Body shows the weight, as one weigh-in so far', trend === WEIGHT_KG && has(bodyText, 'One weigh-in so far, today'), `${trend} kg`)
  await page.getByText('Weight · 90 days').scrollIntoViewIfNeeded()
  await rest(500)
  await shot('05-body')

  await page.getByRole('link', { name: 'Log and history', exact: true }).tap()
  await page.waitForURL('**/body/weight')
  await screen('Weight')
  const weight = flat(await page.locator('.screen').innerText())
  check(
    'Weight shows the same reading as today\'s, and offers to update it',
    /\b1 weigh-in\b/.test(weight) && new RegExp(`scale · today ${escapeRegExp(String(WEIGHT_KG))} ?kg`).test(weight) && (await page.getByRole('button', { name: /^Update today.s weight$/ }).count()) === 1,
    weight.slice(0, 140),
  )
  check('and its trend starts from it', (await figure(body(), 'Trend')) === WEIGHT_KG)
  await rest(500)
  await shot('05-body-weight')

  await back('/body')
  await tab('Today', '/')
})

// 6 ─ Fuel: one food to lunch ────────────────────────────────────────────────

step('fuel', async () => {
  await tab('Fuel', '/fuel')
  const eaten = page.getByRole('img', { name: /kcal eaten/ })
  await eaten.waitFor()
  check('the diary starts the day empty', numberIn(await eaten.getAttribute('aria-label')) === 0 && (await page.getByRole('region', { name: 'Lunch', exact: true }).getByRole('listitem').count()) === 0, (await eaten.getAttribute('aria-label')) ?? '')

  await page.getByRole('link', { name: 'Add food', exact: true }).tap()
  await page.waitForURL(/\/fuel\/add/)
  await screen('Add food')
  // Lunch, whatever the clock suggests.
  const lunch = page.getByRole('radiogroup', { name: 'Meal' }).getByRole('radio', { name: 'Lunch', exact: true })
  await lunch.tap()
  const footer = page.locator('[data-fuel="add-footer"]')
  check('the meal is chosen by hand', (await eventually(() => lunch.isChecked())) && has(flat(await footer.innerText()), 'Lunch · Today'), flat(await footer.innerText()))

  await page.getByLabel('Search foods').fill(FOOD.search)
  // The results of the search, not the list of every food that was up before it: they come under "On this device".
  await page.getByRole('heading', { name: 'On this device', exact: true }).waitFor()
  const found = page.getByRole('button', { name: new RegExp(`^${escapeRegExp(FOOD.name)}`) })
  await found.waitFor()
  const results = flat(await body().innerText())
  check('search finds a built-in food, and only that one', (await found.count()) === 1 && has(results, 'On this device', '1 food'), results.slice(0, 160))
  await rest(400)
  await shot('06-fuel-search')

  await found.tap()
  const sheet = page.getByRole('dialog', { name: FOOD.name, exact: true })
  await sheet.waitFor()
  await sheet.getByRole('button', { name: 'Grams', exact: true }).tap()
  await sheet.getByRole('button', { name: `${FOOD.grams} g`, exact: true }).tap()
  const portion = await figureBecomes(sheet, 'Energy', FOOD.kcal)
  check('the portion sheet works out the energy of the amount picked', portion === FOOD.kcal, `${portion} kcal for ${FOOD.grams} g`)
  await rest(400)
  await shot('06-portion')
  await sheet.getByRole('button', { name: 'Add to lunch', exact: true }).tap()
  await sheet.waitFor({ state: 'hidden' })
  const said = await toast('Added to lunch')
  check('the add is announced with what and how much', has(said, `${FOOD.name} · ${FOOD.grams} g · ${FOOD.kcal} kcal`), said)
  check('the add screen counts the meal', (await figureBecomes(footer, undefined, FOOD.kcal)) === FOOD.kcal && /· 1 food\b/.test(flat(await footer.innerText())), flat(await footer.innerText()))
  await clearToasts()

  await page.getByRole('button', { name: 'Done', exact: true }).tap()
  await page.waitForURL(BASE_URL + '/fuel')
  await screen('Fuel')
  const diary = numberIn(await eventually(() => eaten.getAttribute('aria-label'), (label) => numberIn(label) === FOOD.kcal))
  const meal = page.getByRole('region', { name: 'Lunch', exact: true })
  const mealText = flat(await meal.innerText())
  check('the diary total is the food that was added', diary === FOOD.kcal, `${diary} kcal`)
  check('lunch lists it with its amount and energy', (await meal.getByRole('listitem').count()) === 1 && has(mealText, FOOD.name, `${FOOD.grams} g`, FOOD.kcal), mealText)
  const diaryText = flat(await body().innerText())
  check('the diary reads the protein against the weight logged from Today', has(diaryText, `at ${WEIGHT_KG} kg`, '1 weigh-in'), /\S+ at [\d.]+ kg/.exec(diaryText)?.[0])
  // `0 ml of 2.9 L water`: what the diary holds the day's water against.
  const waterBar = page.getByRole('img', { name: / water$/ })
  const waterGoal = goalMl(await waterBar.getAttribute('aria-label'))
  await rest(500)
  await shot('06-fuel-diary')

  const stored = await data(async (app) => {
    const day = await app.nutritionRepo.day(app.toDay())
    return { kcal: day.totals.kcal, proteinG: day.totals.proteinG, entries: day.entries.length, lunch: day.meals.lunch.entries.map((entry) => [entry.name, entry.amountG, entry.macros.kcal]) }
  })
  check('one entry is stored, in lunch', stored.entries === 1 && stored.lunch.length === 1 && stored.lunch[0].join() === [FOOD.name, FOOD.grams, FOOD.kcal].join(), JSON.stringify(stored))

  await tab('Today', '/')
  const today = await eventually(readToday, (state) => state.energyKcal === FOOD.kcal)
  check('Today\'s fuel card shows the same energy as the diary and the database', today.energyKcal === diary && today.energyKcal === stored.kcal, `Today ${today.energyKcal}, diary ${diary}, stored ${stored.kcal}`)
  const fuelCard = flat(await cardTo('/fuel').innerText())
  check('and the protein that came with it', has(fuelCard, `Protein ${FOOD.proteinG} g`), fuelCard.slice(0, 80))
  check('Today and the diary hold the day\'s water against the same goal', today.waterGoalMl > 0 && today.waterGoalMl === waterGoal, `Today ${today.waterGoalMl / 1000} L, diary ${waterGoal / 1000} L`)
  await cardTo('/fuel').scrollIntoViewIfNeeded()
  await rest(500)
  await shot('06-today-fuel')
  await body().evaluate((el) => el.scrollTo(0, 0))
})

// 7 ─ Recovery: the daily check-in ───────────────────────────────────────────

step('recovery', async () => {
  const before = await readToday()
  check('before the check-in, Today asks for one instead of showing a score', before.readiness === null && has(before.text, 'No check-in yet'))

  await page.getByRole('navigation', { name: 'Quick actions' }).getByRole('link', { name: 'Check in' }).tap()
  await page.waitForURL('**/body/recovery')
  await screen('Recovery')
  await page.getByRole('button', { name: 'Check in', exact: true }).tap()
  const sheet = page.getByRole('dialog', { name: 'Check-in' })
  await sheet.waitFor()
  const hours = sheet.getByRole('button', { name: 'Increase Hours slept', exact: true })
  await hours.waitFor()
  await hours.tap()
  await hours.tap()
  await sheet.getByRole('slider', { name: 'Sleep quality', exact: true }).press('ArrowRight')
  await sheet.getByRole('slider', { name: 'Energy', exact: true }).press('ArrowRight')
  // The sheet scores the answers as they are given.
  const preview = await eventually(() => figure(sheet, 'Readiness'), (value) => value > 0 && value <= 100)
  check('the sheet previews the score of the answers', preview > 0 && preview <= 100, String(preview))
  await rest(400)
  await shot('07-checkin')
  await sheet.getByRole('button', { name: 'Save check-in', exact: true }).tap()
  await sheet.waitFor({ state: 'hidden' })
  const said = await toast('Checked in')
  check('saving says the score it gave', numberIn(/readiness \d+/.exec(said)?.[0]) === preview, said)
  await clearToasts()

  const gauge = page.getByRole('img', { name: /^Readiness \d+ of 100/ })
  await gauge.waitFor()
  const recovery = numberIn(await gauge.getAttribute('aria-label'))
  const level = levelIn(await gauge.getAttribute('aria-label'))
  check('Recovery shows that score, and the check-in can be edited', recovery === preview && (await page.getByRole('button', { name: /^Edit today.s check-in$/ }).count()) === 1, (await gauge.getAttribute('aria-label')) ?? '')
  await rest(600)
  await shot('07-recovery')

  const stored = await data(async (app) => {
    const checkin = await app.checkinsRepo.get(app.toDay())
    return checkin ? Object.fromEntries(['sleepHours', 'sleepQuality', 'energy', 'soreness', 'stress', 'mood'].map((field) => [field, checkin[field]])) : null
  })
  check('the check-in is stored for today, as it was answered', JSON.stringify(stored) === JSON.stringify(CHECKIN), JSON.stringify(stored))

  await back('/')
  await todayReady()
  const today = await eventually(readToday, (state) => state.readiness !== null)
  seen.readiness = today.readiness
  check(
    'Today now shows a readiness score, the same one and at the same level',
    today.readiness === recovery && today.readinessLevel !== undefined && today.readinessLevel === level && has(said, level) && !has(today.text, 'No check-in yet'),
    `Today ${today.readiness} ${today.readinessLevel}, Recovery ${recovery} ${level}`,
  )
  await rest(800)
  await shot('07-today-readiness')

  // The Body tab carries the score too, on its way in to Recovery.
  await tab('Body', '/body')
  const link = flat(await page.getByRole('link', { name: /^Recovery/ }).innerText())
  check('and the Body tab shows the same score on its link to Recovery', numberIn(/readiness \d+/.exec(link)?.[0]) === recovery && has(link, level), link)
  await tab('Today', '/')
})

// 8 ─ Data safety: backup, erase, restore ────────────────────────────────────

step('data', async () => {
  await page.getByRole('link', { name: 'Settings', exact: true }).tap()
  await page.waitForURL('**/settings')
  await screen('Settings')
  const hero = await eventually(async () => flat(await page.getByTestId('settings-hero').innerText()), (text) => /workouts \d/.test(text))
  check('Settings counts one workout, and no backup yet', has(hero, 'Workouts 1', 'Last backup Never'), hero)
  await page.getByRole('link', { name: /^Data\b/ }).tap()
  await page.waitForURL('**/settings/data')
  await screen('Data')

  seen.counts = await rowCounts()
  check(
    'the database holds the day: one workout, one weigh-in, one meal entry, one check-in',
    seen.counts.workouts === 1 && seen.counts.routines === 1 && seen.counts.bodyEntries === 1 && seen.counts.mealEntries === 1 && seen.counts.checkins === 1,
    JSON.stringify(seen.counts),
  )
  const storedRows = page.getByTestId('stored-counts').locator('[data-table]')
  await storedRows.first().waitFor()
  const onScreen = Object.fromEntries(await storedRows.evaluateAll((rows) => rows.map((row) => [row.dataset.table, Number(row.querySelector('dd').textContent.replace(/\D/g, ''))])))
  const wrong = Object.keys(onScreen).filter((name) => onScreen[name] !== seen.counts[name])
  check('the Data screen counts what is stored as the database does', Object.keys(onScreen).length >= 4 && wrong.length === 0, wrong.map((name) => `${name}: ${onScreen[name]} on screen, ${seen.counts[name]} stored`).join(', '))
  await page.getByTestId('stored-counts').scrollIntoViewIfNeeded()
  await rest(600)
  await shot('08-data')
  await body().evaluate((el) => el.scrollTo(0, 0))

  // Export a full backup: a real download.
  await page.getByRole('button', { name: /^Full backup/ }).tap()
  const exportSheet = page.getByRole('dialog', { name: 'Full backup' })
  await exportSheet.getByText(/soma-backup-\d{4}-\d{2}-\d{2}\.json/).waitFor()
  await rest(400)
  await shot('08-export')
  const [download] = await Promise.all([page.waitForEvent('download'), exportSheet.getByRole('button', { name: 'Save file', exact: true }).tap()])
  seen.backupName = download.suggestedFilename()
  seen.backupPath = path.join(downloads, seen.backupName)
  await download.saveAs(seen.backupPath)
  const backup = JSON.parse(readFileSync(seen.backupPath, 'utf8'))
  check('the backup downloads under its dated name', /^soma-backup-\d{4}-\d{2}-\d{2}\.json$/.test(seen.backupName) && backup.app === 'soma', seen.backupName)
  const inFile = Object.fromEntries(Object.keys(seen.counts).map((name) => [name, backup.data?.[name]?.length ?? 0]))
  check('the file holds every row of every table', tablesThatDiffer(seen.counts, inFile).length === 0, describeDiffering(seen.counts, inFile))
  check('and the app records the backup', has(await toast('Backup saved'), 'Backup saved') && (await eventually(() => page.getByTestId('last-backup').innerText(), (text) => text === 'Just now')) === 'Just now')
  await clearToasts()

  // Erase everything, behind the typed word.
  await page.getByRole('button', { name: 'Erase', exact: true }).tap()
  const eraseSheet = page.getByRole('dialog', { name: 'Erase everything' })
  const erase = eraseSheet.getByRole('button', { name: 'Erase everything', exact: true })
  await erase.waitFor()
  const disarmed = await erase.isDisabled()
  await eraseSheet.getByLabel('Type ERASE to confirm').fill('ERASE')
  check('erasing is armed only by the typed word', disarmed && (await eventually(() => erase.isEnabled())))
  await rest(400)
  await shot('08-erase')
  await erase.tap()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'Set up', exact: true }).waitFor()
  const erased = await rowCounts()
  const left = Object.entries(erased).filter(([, count]) => count > 0)
  check('everything is erased', left.length === 0, left.map(([name, count]) => `${name}: ${count}`).join(', '))
  check('and the app is back at its first run', pathOf() === '/onboarding' && (await page.getByRole('link', { name: /^Workout in progress/ }).count()) === 0)
  await clearToasts()
  const skip = page.getByRole('button', { name: 'Skip for now', exact: true })
  await fadedIn(skip)
  await shot('08-first-run-again')

  // Past the welcome screen, Today is as empty as on the first morning.
  await skip.tap()
  await todayReady()
  const empty = await eventually(readToday, (state) => has(state.text, 'No plan yet'))
  check(
    'Today is empty again',
    empty.done === null && empty.weekSessions === 0 && empty.weightToday === null && empty.energyKcal === 0 && empty.readiness === null && empty.newBests === 0 && has(empty.text, 'No plan yet', 'No check-in yet'),
    JSON.stringify({ ...empty, text: undefined }),
  )

  // Restore the file that was downloaded: Settings, Data, Restore a backup.
  await page.getByRole('link', { name: 'Settings', exact: true }).tap()
  await page.waitForURL('**/settings')
  await page.getByRole('link', { name: /^Data\b/ }).tap()
  await page.waitForURL('**/settings/data')
  await screen('Data')
  const storage = page.getByTestId('storage-card')
  const nothing = await eventually(async () => flat(await storage.innerText()), (text) => has(text, 'Nothing stored yet'), 6000)
  check('the Data screen says nothing is stored', has(nothing, 'Nothing stored yet'), nothing.slice(0, 200))
  await page.getByRole('link', { name: /^Restore a backup/ }).tap()
  await page.waitForURL('**/settings/data/import/backup')
  await screen('Restore')
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Choose file', exact: true }).tap()])
  await chooser.setFiles(seen.backupPath)
  const offered = page.getByTestId('backup-counts').locator('[data-table]')
  await offered.first().waitFor()
  const preview = Object.fromEntries(await offered.evaluateAll((rows) => rows.map((row) => [row.dataset.table, Number(row.querySelector('dd').textContent.replace(/\D/g, ''))])))
  const expected = Object.fromEntries(Object.entries(seen.counts).filter(([, count]) => count > 0))
  check('the restore shows what the file holds before anything is written', tablesThatDiffer(expected, preview).length === 0 && (await rowCounts()).workouts === 0, describeDiffering(expected, preview))
  await rest(400)
  await shot('08-restore-preview')

  await page.getByRole('button', { name: 'Restore backup', exact: true }).tap()
  // Only a restore that would erase something asks first.
  const confirm = page.getByRole('alertdialog')
  const done = page.getByTestId('restored-counts')
  const asked = await Promise.race([done.waitFor().then(() => false), confirm.waitFor().then(() => true)].map((wait) => wait.catch(() => false)))
  if (asked) {
    console.log('     the restore asked before replacing what the skipped setup had stored')
    await confirm.getByRole('button', { name: 'Replace', exact: true }).tap()
  }
  await done.waitFor()
  const restored = await rowCounts()
  check('after the restore every table holds what it held before the erase', tablesThatDiffer(seen.counts, restored).length === 0, describeDiffering(seen.counts, restored))
  await rest(500)
  await shot('08-restored')
  await page.getByRole('button', { name: 'Done', exact: true }).tap()
  await page.waitForURL('**/settings/data')
  await screen('Data')

  const returned = await data(async (app, id) => {
    const today = app.toDay()
    const workout = await app.workoutsRepo.get(id)
    const day = await app.nutritionRepo.day(today)
    const checkin = await app.checkinsRepo.get(today)
    return {
      workout: workout ? { name: workout.name, totals: workout.totals } : null,
      weightKg: await app.bodyRepo.latestWeight(),
      food: day.meals.lunch.entries.map((entry) => [entry.name, entry.amountG, entry.macros.kcal]),
      checkin: checkin ? Object.fromEntries(['sleepHours', 'sleepQuality', 'energy', 'soreness', 'stress', 'mood'].map((field) => [field, checkin[field]])) : null,
      routines: (await app.routinesRepo.list()).map((routine) => routine.name),
      onboarded: (await app.settingsRepo.get()).onboardedAt !== undefined,
    }
  }, seen.workoutId)
  check('the workout is back, with its totals', returned.workout?.name === ROUTINE && returned.workout.totals.volumeKg === VOLUME_KG && returned.workout.totals.sets === SETS && returned.workout.totals.reps === REPS, JSON.stringify(returned.workout))
  check('the weight is back', returned.weightKg === WEIGHT_KG, String(returned.weightKg))
  check('the food entry is back', returned.food.length === 1 && returned.food[0].join() === [FOOD.name, FOOD.grams, FOOD.kcal].join(), JSON.stringify(returned.food))
  check('the check-in is back', JSON.stringify(returned.checkin) === JSON.stringify(CHECKIN), JSON.stringify(returned.checkin))
  check('and so are the routine and the finished setup', returned.routines.join() === ROUTINE && returned.onboarded, JSON.stringify(returned.routines))

  // The screens show it again without a reload.
  await back('/settings')
  await back('/')
  await todayReady()
  const today = await eventually(readToday, (state) => state.done !== null && state.readiness !== null && state.weightToday !== null)
  check(
    'Today shows the day again: session, weight, energy and readiness',
    today.done?.href === `/history/${seen.workoutId}` && today.weekVolume === VOLUME_KG && today.weightToday === WEIGHT_KG && today.energyKcal === FOOD.kcal && today.readiness === seen.readiness,
    JSON.stringify({ ...today, text: undefined }),
  )
  await rest(800)
  await shot('08-today-restored')
})

// 9 ─ Reload ─────────────────────────────────────────────────────────────────

step('reload', async () => {
  loads.asked += 1
  await page.reload()
  await todayReady()
  const today = await eventually(readToday, (state) => state.done !== null && state.readiness !== null && state.weightToday !== null)
  check(
    'after a reload Today still shows the session, the weight, the energy and the readiness score',
    today.done?.href === `/history/${seen.workoutId}` && today.weekSessions === 1 && today.weekVolume === VOLUME_KG && today.weightToday === WEIGHT_KG && today.energyKcal === FOOD.kcal && today.readiness === seen.readiness,
    JSON.stringify({ ...today, text: undefined }),
  )
  const counts = await rowCounts()
  check('and every table still holds what it held', tablesThatDiffer(seen.counts, counts).length === 0, describeDiffering(seen.counts, counts))

  await body().locator('a[href="/history"]').tap()
  await page.waitForURL('**/history')
  await screen('History')
  const entry = body().locator('a[href^="/history/"]')
  await entry.first().waitFor()
  const listed = flat(await entry.first().innerText())
  check('History still lists the session with its volume and sets', (await entry.count()) === 1 && (await entry.getAttribute('href')) === `/history/${seen.workoutId}` && has(listed, `${grouped(VOLUME_KG)} kg`, `${SETS} sets`), listed.slice(0, 120))
  await back('/')
  await todayReady()
  await body().evaluate((el) => el.scrollTo(0, 0))
  await rest(800)
  await shot('09-today-after-reload')
})

// ── Run ─────────────────────────────────────────────────────────────────────

let reached = 0
try {
  for (const [index, { name, run }] of steps.entries()) {
    if (index + 1 > UNTIL) break
    console.log(`\n${index + 1} ${name}`)
    await run()
    reached = index + 1
  }
} catch (error) {
  // A later step builds on the ones before it, so the journey ends where it cannot go on.
  const stopped = `the journey stopped in step ${reached + 1} (${steps[reached]?.name}) on ${pathOf()}`
  failures.push(stopped)
  // What Playwright was doing, and what it was waiting for when it gave up.
  const lines = String(error?.message ?? error)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  const waiting = lines.find((line) => line.startsWith('- waiting for'))
  console.log(`FAIL ${stopped}: ${[lines[0], waiting?.slice(2)].filter(Boolean).join(' ')}`)
  await shot(`error-step-${reached + 1}`).catch(() => undefined)
}

console.log('')
// "Today" has to mean one day from the first tap to the last: a run across midnight fails, and this says why.
const dayNow = seen.today ? await data((app) => app.toDay()).catch(() => undefined) : undefined
if (dayNow) check('the run stayed within one calendar day', dayNow === seen.today, `${seen.today} -> ${dayNow}`)
check('the page was loaded only when the journey loaded it: every other move was inside the app', loads.seen === loads.asked, `${loads.seen} loads, ${loads.asked} asked for`)
check('nothing was requested from outside the device', outside.size === 0, [...outside].join(', '))
check('no console error or page error from the app anywhere in the run', problems.length === 0, `${problems.length} logged`)
check('and none pushed into it by the dev server: the source held still', server.errors.length === 0 && !server.connectionLost, `${server.errors.length} from hot updates${server.connectionLost ? ', connection lost' : ''}`)

await browser.close()
rmSync(downloads, { recursive: true, force: true })

console.log(`\n${passed} passed, ${failures.length} failed, ${reached} of ${Math.min(UNTIL, steps.length)} steps, ${saved.length} screenshots in ${SHOTS}`)
for (const name of failures) console.log(`  FAIL ${name}`)
if (server.hotUpdates > 0 || server.errors.length > 0 || server.connectionLost || loads.seen !== loads.asked) {
  const what = [
    server.hotUpdates > 0 ? `${server.hotUpdates} hot update(s)` : '',
    server.errors.length > 0 ? `${server.errors.length} error(s) from hot updates` : '',
    loads.seen !== loads.asked ? `${loads.seen - loads.asked} reload(s)` : '',
    server.connectionLost ? 'a lost connection' : '',
  ].filter(Boolean)
  console.log(`\nThe dev server changed the page under the run (${what.join(', ')}): the app's source was being edited. If something failed, run again on a quiet server before believing it.`)
  for (const error of [...new Set(server.errors)].slice(0, 5)) console.log(`  ${error.split('\n')[0].slice(0, 300)}`)
}
if (problems.length > 0) {
  console.log(`\n${problems.length} error(s) logged by the app:`)
  for (const problem of [...new Set(problems)].slice(0, 20)) console.log(`  ${problem.slice(0, 400)}`)
}
process.exit(failures.length > 0 ? 1 : 0)
