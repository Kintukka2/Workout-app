/**
 * Browser check of the Fuel feature: the diary, adding food, targets and trends.
 *
 *   npm run dev -- --port 5187          (in another terminal)
 *   node e2e/fuel.mjs
 *
 * Runs the main flows at 412x915 with touch, first on the demo data set and
 * then on an empty database, screenshots each state and exits 1 when a check
 * fails or the page logs an error.
 *
 * Open Food Facts is never reached: every request to it is answered here
 * with a canned response (found, empty, slow, failing), and the script
 * checks that such a request carries the query or barcode and nothing else.
 * Any other request that leaves the dev server fails the run.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5187
 *   SHOTS     output folder, default e2e/.shots/fuel
 *   ONLY      comma-separated section ids to run (see `sections` at the end)
 *   SEED_HOUR seed the demo data as if it were this hour today (0-23), to check
 *             the flows on a day that already has meals and supplements logged
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// The global Playwright cannot be reached by a bare ESM import.
const { chromium } = createRequire(import.meta.url)('playwright')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5187'
const SHOTS = process.env.SHOTS ?? fileURLToPath(new URL('./.shots/fuel', import.meta.url))
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null
const SEED_HOUR = process.env.SEED_HOUR ? Number(process.env.SEED_HOUR) : null
const VIEWPORT = { width: 412, height: 915 }

mkdirSync(SHOTS, { recursive: true })

// ── Canned Open Food Facts answers (synthetic products) ─────────────────────

const SKYR = {
  code: '4000000000013',
  brands: ['xx:nordic-dairy'],
  quantity: '500 g',
  serving_quantity: 150,
  serving_quantity_unit: 'g',
  serving_size: '1 pot (150 g)',
  nutriments: { 'energy-kcal_100g': 62, proteins_100g: 11, carbohydrates_100g: 4, fat_100g: 0.2, sugars_100g: 4, fiber_100g: 0 },
  product_name: 'Skyr vanilla',
  product_name_en: 'Skyr vanilla',
}
const SKYR_DRINK = {
  code: '4000000000044',
  brands: ['xx:nordic-dairy'],
  quantity: '330 ml',
  serving_quantity: 330,
  serving_quantity_unit: 'ml',
  serving_size: '330 ml',
  nutriments: { 'energy-kcal_100g': 48, proteins_100g: 6.1, carbohydrates_100g: 5.2, fat_100g: 0.3 },
  product_name: 'Skyr drink vanilla',
}
const PROTEIN_BAR = {
  code: '4000000000020',
  brands: 'Forge Foods, Forge',
  quantity: '55 g',
  serving_quantity: 55,
  serving_quantity_unit: 'g',
  serving_size: '1 bar (55 g)',
  nutriments: { 'energy-kj_100g': 1580, proteins_100g: 36, carbohydrates_100g: 31, fat_100g: 12, fiber_100g: 6 },
  product_name: 'Protein bar, peanut',
}
const UNKNOWN_BARCODE = '4000000000068'

/** How the fake service behaves: `ok`, `slow` (answers after the app has given up) or `down` (an error page). */
let offMode = 'ok'
/** Every request the app made to Open Food Facts. */
const offRequests = []

async function answerOpenFoodFacts(route) {
  const request = route.request()
  const url = new URL(request.url())
  offRequests.push({ url, headers: await request.allHeaders(), method: request.method() })
  const cors = { 'access-control-allow-origin': '*' }
  if (offMode === 'down') return route.fulfill({ status: 503, contentType: 'text/html', headers: cors, body: '<!doctype html><title>Busy</title>' })
  if (offMode === 'slow') await new Promise((resolve) => setTimeout(resolve, 12_500))
  try {
    if (url.hostname === 'search.openfoodfacts.org') {
      const query = (url.searchParams.get('q') ?? '').toLowerCase()
      const hits = query.includes('skyr') ? [SKYR, SKYR_DRINK] : []
      return await route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ hits, count: hits.length, page: 1 }) })
    }
    const code = url.pathname.split('/').pop().replace('.json', '')
    const product = [SKYR, SKYR_DRINK, PROTEIN_BAR].find((item) => item.code === code)
    const body = product ? { code, status: 1, status_verbose: 'product found', product } : { code, status: 0, status_verbose: 'product not found' }
    return await route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) })
  } catch {
    // The page gave up on the request before the answer was ready.
  }
}

// ── Browser ─────────────────────────────────────────────────────────────────

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] })
const problems = []
let passed = 0
const saved = []

function check(name, ok, detail = '') {
  if (ok) passed += 1
  else problems.push(`check failed: ${name}${detail ? ` (${detail})` : ''}`)
}

async function newPhone(options = {}) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true,
    colorScheme: 'dark',
    reducedMotion: 'no-preference',
    ...options,
  })
  await context.route(/openfoodfacts\.org/, answerOpenFoodFacts)
  const page = await context.newPage()
  page.setDefaultTimeout(30_000)
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    // A request this script made fail on purpose is not the app's fault.
    if (/Failed to load resource/.test(message.text()) && /openfoodfacts|503|ERR_INTERNET_DISCONNECTED|ERR_FAILED/.test(message.text() + message.location().url)) return
    problems.push(`console.error: ${message.text()}`)
  })
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
  page.on('request', (request) => {
    const host = new URL(request.url()).hostname
    if (host !== new URL(BASE_URL).hostname && !host.endsWith('openfoodfacts.org') && !request.url().startsWith('data:') && !request.url().startsWith('blob:')) {
      problems.push(`unexpected request to ${host}`)
    }
  })
  return { context, page, cdp: await context.newCDPSession(page) }
}

let { context, page, cdp } = await newPhone()

async function shot(name, options = {}) {
  const file = path.join(SHOTS, `${name}.png`)
  await page.screenshot({ path: file, ...options })
  saved.push(file)
}

/** The whole screen, however long: the viewport grows to the scroll area's content for one picture. */
async function fullShot(name) {
  const height = await page.evaluate(() => {
    const body = document.querySelector('.screen-body')
    if (!body) return 915
    const footer = [...(body.parentElement?.children ?? [])].find((el) => el !== body && el.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_PRECEDING && !el.matches('header'))
    return Math.ceil(body.scrollHeight + body.getBoundingClientRect().top + (footer ? footer.getBoundingClientRect().height : 0) + 8)
  })
  await page.setViewportSize({ width: VIEWPORT.width, height: Math.max(VIEWPORT.height, Math.min(height, 14_000)) })
  await page.waitForTimeout(700)
  await shot(name)
  await page.setViewportSize(VIEWPORT)
  await page.waitForTimeout(300)
}

async function open(route) {
  await page.goto(BASE_URL + route, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  // Let entrance animations, live queries and chart draw-ins finish.
  await page.waitForTimeout(1100)
}

const settle = (ms = 600) => page.waitForTimeout(ms)

/** Replace everything in the database: the demo data set, or nothing at all. */
async function reset(kind) {
  await page.goto(BASE_URL + '/fuel', { waitUntil: 'networkidle' })
  await page.evaluate(
    async ({ which, hour }) => {
      const seed = await import('/src/data/seed/index.ts')
      if (which !== 'demo') return seed.clearAllData()
      const now = new Date()
      if (hour !== null) now.setHours(hour, 30, 0, 0)
      return seed.seedDemoData({ now: now.getTime() })
    },
    { which: kind, hour: SEED_HOUR },
  )
}

/** Run a function against the data layer inside the page: `fn(repos, dates, arg)`. */
function data(fn, arg) {
  return page.evaluate(
    async ({ source, arg }) => {
      const [repos, dates] = await Promise.all([import('/src/data/repos/index.ts'), import('/src/domain/dates.ts')])
      // eslint-disable-next-line no-new-func
      return new Function('repos', 'dates', 'arg', `return (${source})(repos, dates, arg)`)(repos, dates, arg)
    },
    { source: fn.toString(), arg },
  )
}

const waterToday = () => data(async ({ nutritionRepo }, { toDay }) => (await nutritionRepo.day(toDay())).waterMl)
const entriesOn = (slot, offset = 0) => data(async ({ nutritionRepo }, { toDay, addDays }, [slot, offset]) => (await nutritionRepo.day(addDays(toDay(), offset))).meals[slot].entries.length, [slot, offset])

/**
 * The number a rolling numeral shows. Its digits live in a shadow tree, so
 * `innerText` is empty; this reads the digit each column has settled on.
 * Takes the numeral itself or anything that contains one (the first is read).
 */
async function readNumber(locator) {
  const read = () =>
    locator.first().evaluate((el) => {
      const host = el.matches('number-flow-react') ? el : el.querySelector('number-flow-react')
      if (!host?.shadowRoot) return Number.NaN
      let text = ''
      for (const node of host.shadowRoot.querySelectorAll('.digit, .symbol')) {
        if (node.classList.contains('digit')) text += node.style.getPropertyValue('--current').trim()
        else text += node.querySelector('.symbol__value:not([inert])')?.textContent ?? ''
      }
      return Number(text.replace(/,/g, '').replace('\u2212', '-'))
    })
  // Two readings that agree: a numeral that has only just mounted, or is
  // between two values, is read again rather than believed.
  let last = await read()
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(120)
    const next = await read()
    if (next === last && !Number.isNaN(next)) return next
    last = next
  }
  return last
}

/** Wait for a rolling numeral to show `expected`; gives back what it shows in the end. */
async function numberBecomes(locator, expected, timeout = 5000) {
  const until = Date.now() + timeout
  let value = await readNumber(locator)
  while (value !== expected && Date.now() < until) {
    await page.waitForTimeout(150)
    value = await readNumber(locator)
  }
  return value
}

/** A finger dragging from one point to another, then lifting. */
async function swipe(x0, y0, x1, y1, steps = 14) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] })
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t }] })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

async function dismissSheets() {
  for (let i = 0; i < 3 && (await page.locator('[role="dialog"]').count()) > 0; i++) {
    await page.keyboard.press('Escape')
    await settle(500)
  }
}

async function dismissToasts() {
  await page.evaluate(async () => (await import('/src/ui/toast.ts')).toast.dismiss())
  await page.waitForTimeout(450)
}

/** What the add screen's footer says about the meal being filled. */
async function footer() {
  const text = await addFooter().innerText()
  return { kcal: await readNumber(addFooter()), foods: Number(/(\d+) foods?/.exec(text)?.[1] ?? Number.NaN), text: text.replace(/\n/g, ' ') }
}

const number = (text) => Number(String(text).replace(/[^0-9.−-]/g, '').replace('−', '-'))
const energyRing = () => page.locator('[data-fuel="energy"] [role="img"]').first()
const meal = (slot) => page.locator(`[data-meal="${slot}"]`)
const entries = (slot) => meal(slot).locator('[data-entry]')
const foodRow = (name) => page.locator(`[data-food-row="${name}"]`).first()
const addFooter = () => page.locator('[data-fuel="add-footer"]')
const sheet = () => page.locator('[role="dialog"]').last()
const weekDay = (label) => page.locator(`[data-fuel="week"] [role="radio"][aria-label^="${label}"]`)

function dayNames() {
  const format = (offset) => {
    const date = new Date()
    date.setDate(date.getDate() + offset)
    return { label: date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''), weekday: date.getDay() }
  }
  return { today: format(0), yesterday: format(-1) }
}

// ── Sections ────────────────────────────────────────────────────────────────

/** The diary on demo data: today, yesterday, moving between days and weeks. */
async function diary() {
  await open('/fuel')
  await fullShot('01-diary-today')
  check('diary shows the target ring', (await energyRing().getAttribute('aria-label'))?.includes('eaten') === true)
  check('diary lists four meals', (await page.locator('[data-meal]').count()) === 4)
  check('tab bar is shown on the diary', (await page.locator('nav').count()) > 0)

  // An empty day offers to start from the day before; the copy can be taken back.
  if ((await page.locator('[data-fuel="copy-day"]').count()) === 1) {
    const expected = await data(async ({ nutritionRepo }, { toDay, addDays }) => (await nutritionRepo.entriesForDay(addDays(toDay(), -1))).length)
    await page.locator('[data-fuel="copy-day"]').getByRole('button', { name: 'Copy day' }).tap()
    await settle(900)
    check('an empty day can start as a copy of the day before', (await page.locator('[data-entry]').count()) === expected, `${await page.locator('[data-entry]').count()} of ${expected}`)
    await shot('01b-diary-copied-day')
    await page.getByRole('button', { name: 'Undo' }).last().tap()
    await settle(900)
    check('the copy can be taken back', (await page.locator('[data-entry]').count()) === 0)
    await dismissToasts()
  }

  const { yesterday } = dayNames()
  // Yesterday may be in the previous week (on the first day of a week): swipe the strip back first.
  if ((await weekDay(yesterday.label).count()) === 0) {
    const box = await page.locator('[data-fuel="week"]').boundingBox()
    await swipe(box.x + 60, box.y + 34, box.x + 320, box.y + 34)
    await settle(700)
  }
  await weekDay(yesterday.label).tap()
  await settle(900)
  await fullShot('02-diary-yesterday')
  // The demo data leaves the odd day unlogged, so compare with what is stored rather than expect a number.
  const stored = await data(async ({ nutritionRepo }, { toDay, addDays }) => (await nutritionRepo.entriesForDay(addDays(toDay(), -1))).length)
  check("yesterday shows what was logged", (await page.locator('[data-entry]').count()) === stored, `${await page.locator('[data-entry]').count()} of ${stored}`)
  const ring = await energyRing().getAttribute('aria-label')
  check('yesterday shows energy against the target', /of [\d,]+ kcal eaten/.test(ring ?? ''), ring ?? '')
  check('a way back to today is offered', (await page.getByRole('button', { name: 'Back to today' }).count()) === 1)
  await shot('02b-diary-yesterday-top')

  // A week back by swiping the strip.
  const strip = await page.locator('[data-fuel="week"]').boundingBox()
  const before = await page.locator('.eyebrow').first().innerText()
  await swipe(strip.x + 60, strip.y + 34, strip.x + 330, strip.y + 34)
  await settle(900)
  const weekBack = await page.locator('.eyebrow').first().innerText()
  check('swiping the week strip moves a week back', weekBack !== before, `${before} -> ${weekBack}`)
  await shot('03-diary-week-back')

  // Any day through the calendar.
  await page.getByRole('button', { name: 'Go to a day' }).tap()
  await settle(700)
  await shot('04-diary-calendar')
  check('calendar marks logged days', (await sheet().locator('.bg-accent').count()) >= 1)
  await sheet().getByRole('button', { name: 'Today', exact: true }).tap()
  await settle(900)
  const eyebrow = await page.locator('.eyebrow').first().innerText()
  check('the calendar returns to today', /today/i.test(eyebrow), eyebrow)

  // A link can open the diary on a day.
  const linked = await data(async (_repos, { toDay, addDays }) => addDays(toDay(), -1))
  await open(`/fuel?day=${linked}`)
  check('a link opens the diary on its day', /yesterday/i.test(await page.locator('.eyebrow').first().innerText()) && !page.url().includes('day='), page.url())
  await page.getByRole('button', { name: 'Back to today' }).tap()
  await settle(600)
}

/** Add food from search with a changed portion, by one tap, and by quick add. */
async function add() {
  await open('/fuel')
  const lunchBefore = await entries('lunch').count()
  await page.getByRole('link', { name: 'Add food' }).tap()
  await page.waitForURL(/\/fuel\/add/)
  await settle(900)
  // Lunch, whatever the clock says.
  await page.getByRole('radio', { name: 'Lunch' }).first().tap()
  await settle(400)
  await shot('05-add-start')
  const start = await footer()
  // The other ways to add: four equal segments that stop at the page gutters, none cut by the edge of the screen.
  const actions = await page.locator('[data-fuel="add-actions"] button').evaluateAll((els) =>
    els.map((el) => ({ left: el.getBoundingClientRect().left, right: el.getBoundingClientRect().right, width: el.getBoundingClientRect().width, cut: el.scrollWidth > el.clientWidth, text: el.innerText })),
  )
  check('four other ways to add are offered', actions.map((action) => action.text).join(' / ') === 'Quick add / Saved meals / Yesterday / New food', actions.map((action) => action.text).join(' / '))
  check('they stay inside the page gutters', actions[0]?.left === 20 && actions.every((action) => action.right <= 392), JSON.stringify(actions.map((action) => [action.left, action.right])))
  check('they are equal segments with whole labels', actions.every((action) => Math.abs(action.width - actions[0].width) < 0.5 && !action.cut), JSON.stringify(actions.map((action) => [action.width, action.cut])))
  check('recent foods are listed', (await page.locator('[data-fuel="recent"] [data-food-row]').count()) >= 3)
  check('frequent foods are listed', (await page.locator('[data-fuel="frequent"] [data-food-row]').count()) >= 3)
  const allCount = await page.locator('[data-fuel="all-foods"] .tick').first().innerText()
  check('every food on the device is listed', number(allCount) >= 60, allCount)
  check('the long list is virtualised', (await page.locator('[data-fuel="all-foods"] [data-food-row]').count()) < 40)

  // Search, open a food, change the portion with the number pad.
  await page.getByLabel('Search foods').fill('chick')
  await settle(700)
  await shot('06-add-search')
  check('search finds the food', (await foodRow('Chicken breast, cooked').count()) === 1)
  await foodRow('Chicken breast, cooked').locator('button').first().tap()
  await settle(800)
  await shot('07-portion-sheet')
  const opening = await numberBecomes(sheet().locator('dl dd').first(), 248)
  check('the portion sheet starts at one serving', opening === 248, `${opening}`)

  // The one-tap amounts: five equal segments across the sheet, each a full target with clear room around it.
  const amounts = sheet().locator('[data-fuel="quick-amounts"] button')
  const segments = await amounts.evaluateAll((els) => els.map((el) => ({ left: el.getBoundingClientRect().left, right: el.getBoundingClientRect().right, height: el.getBoundingClientRect().height, text: el.innerText })))
  check('five one-tap amounts are offered', segments.map((segment) => segment.text).join(' ') === '½ 1 1½ 2 3', segments.map((segment) => segment.text).join(' '))
  // The read-out above them spans the sheet between its gutters: the segments span the same.
  const across = await sheet().locator('dl').first().boundingBox()
  check('they run across the sheet from gutter to gutter', Math.abs(segments[0]?.left - across.x) < 0.5 && Math.abs(segments[4]?.right - (across.x + across.width)) < 0.5, JSON.stringify(segments.map((segment) => [segment.left, segment.right])))
  const widths = segments.map((segment) => segment.right - segment.left)
  check('the five segments are equal', widths.every((width) => Math.abs(width - widths[0]) < 0.5) && widths[0] >= 60, widths.join(' '))
  check('each is at least 44 px tall', segments.every((segment) => segment.height >= 44), segments.map((segment) => segment.height).join(' '))
  check('and at least 8 px from its neighbour', segments.every((segment, i) => i === 0 || segment.left - segments[i - 1].right >= 8), JSON.stringify(segments.map((segment) => [segment.left, segment.right])))
  await amounts.nth(3).tap()
  // Two servings of 150 g at 165 kcal per 100 g.
  const doubled = await numberBecomes(sheet().locator('dl dd').first(), 495)
  check('an amount is set by one tap', doubled === 495 && (await amounts.nth(3).getAttribute('aria-pressed')) === 'true', `${doubled}`)
  await amounts.nth(1).tap()
  await numberBecomes(sheet().locator('dl dd').first(), 248)

  await sheet().getByRole('button', { name: 'Grams' }).tap()
  await settle(300)
  await sheet().getByRole('button', { name: /Edit$/ }).tap()
  await settle(700)
  await page.keyboard.type('180')
  await settle(700)
  await shot('08-portion-pad')
  // 180 g at 165 kcal per 100 g, shown in the sheet behind the pad.
  const live = await numberBecomes(page.locator('[role="dialog"]').first().locator('dl dd').first(), 297)
  check('macros follow the typed amount', live === 297, `${live}`)
  await page.getByRole('button', { name: 'Add', exact: true }).tap()
  await settle(900)
  await shot('09-add-logged')
  check('the add is announced with an undo', (await page.getByRole('button', { name: 'Undo' }).count()) >= 1)
  let now = await footer()
  check('the footer counts the meal', now.kcal === start.kcal + 297 && now.foods === start.foods + 1, now.text)

  // One tap on the plus logs the usual portion. Found by search: which foods
  // are among the recent ones depends on the hour the demo data was seeded.
  await page.getByLabel('Search foods').fill('white rice')
  await settle(700)
  await foodRow('White rice, cooked').locator('button[aria-label^="Add"]').tap()
  await settle(900)
  now = await footer()
  check('one tap adds the usual portion', now.foods === start.foods + 2 && now.kcal === start.kcal + 297 + 208, now.text)
  await page.getByLabel('Search foods').fill('')
  await settle(700)
  check('what was just logged leads the recent foods', (await page.locator('[data-fuel="recent"] [data-food-row]').first().getAttribute('data-food-row')) === 'White rice, cooked')
  check('the last portion is remembered', (await foodRow('Chicken breast, cooked').innerText()).includes('180 g'))

  // Quick add: energy and macros without a food.
  await dismissToasts()
  await page.getByRole('button', { name: 'Quick add' }).tap()
  await settle(700)
  await sheet().getByLabel('Name').fill('Canteen soup')
  await sheet().getByRole('button', { name: /^Energy/ }).tap()
  await settle(600)
  for (const value of ['320', '18', '30']) {
    await page.keyboard.type(value)
    await page.keyboard.press('Enter')
    await settle(350)
  }
  await page.keyboard.type('12')
  await settle(350)
  await shot('10-quick-add-pad')
  await page.keyboard.press('Enter')
  await settle(700)
  await shot('11-quick-add')
  await sheet().getByRole('button', { name: /^Add to lunch/ }).tap()
  await settle(900)
  now = await footer()
  check('quick add lands in the meal', now.foods === start.foods + 3 && now.kcal === start.kcal + 297 + 208 + 320, now.text)

  await dismissToasts()
  await page.getByRole('button', { name: 'Done' }).tap()
  await page.waitForURL(/\/fuel$/)
  await settle(1000)
  await fullShot('12-diary-after-adding')
  check('lunch shows the new entries', (await entries('lunch').count()) === lunchBefore + 3, `${await entries('lunch').count()}`)
  const total = await meal('lunch').locator('.display').first().innerText()
  check('lunch totals the entries', number(total) === start.kcal + 297 + 208 + 320, total)
}

/** A macro past its target: the meter marks the target, draws what lies beyond it and says by how much. */
async function over() {
  // Three days back, so the days the other sections log on are left alone.
  const day = await data(async ({ nutritionRepo }, { toDay, addDays }) => {
    const target = addDays(toDay(), -3)
    await nutritionRepo.quickAdd({ name: 'Fried breakfast', macros: { kcal: 1500, proteinG: 20, carbsG: 30, fatG: 140 }, meal: 'breakfast', day: target })
    return target
  })
  await open(`/fuel?day=${day}`)
  const cell = (id) => page.locator(`[data-fuel="energy"] [data-macro="${id}"]`)
  const fat = await readNumber(cell('fat'))
  const fatTarget = number(/of ([\d,.]+) g/.exec(await cell('fat').innerText())?.[1])
  check('the day has more fat than its target', fat > fatTarget && fatTarget > 0, `${fat} of ${fatTarget}`)
  const meter = cell('fat').locator('[role="progressbar"]')
  check('the meter says how far over', (await meter.getAttribute('data-over')) === String(fat - fatTarget) && (await meter.getAttribute('aria-valuetext'))?.endsWith(`${fat - fatTarget} over`) === true, `${await meter.getAttribute('data-over')} · ${await meter.getAttribute('aria-valuetext')}`)
  const overText = (await cell('fat').locator('[data-meter="over"]').innerText()).replace(/\s+/g, ' ')
  check('the overshoot is spelled out with its unit', overText === `+${fat - fatTarget} g`, overText)
  // The tick stands where the target is on a bar that now spans the whole amount; the overflow runs from it to the end.
  const bar = await meter.boundingBox()
  const tick = await cell('fat').locator('[data-meter="target"]').boundingBox()
  const overflow = await cell('fat').locator('[data-meter="overflow"]').boundingBox()
  const tickAt = (tick.x + tick.width / 2 - bar.x) / bar.width
  check('a tick marks the target', Math.abs(tickAt - fatTarget / fat) < 0.03 && tick.height > bar.height, `${tickAt.toFixed(3)} against ${(fatTarget / fat).toFixed(3)}`)
  check('the overflow is drawn past the tick, to the end of the bar', Math.abs(overflow.x - (tick.x + tick.width / 2)) < 1.5 && Math.abs(overflow.x + overflow.width - (bar.x + bar.width)) < 1, JSON.stringify(overflow))
  check('a macro under its target is a plain bar', (await cell('fibre').locator('[data-over]').count()) === 0 && (await cell('fibre').locator('[data-meter]').count()) === 0)
  await page.locator('[data-fuel="energy"]').scrollIntoViewIfNeeded()
  await shot('15b-macro-over-target')
  await page.getByRole('button', { name: 'Back to today' }).tap()
  await settle(600)
}

/** Change a portion from the diary, remove an entry by swiping, and undo. */
async function edit() {
  await open('/fuel')
  if ((await entries('lunch').filter({ hasText: 'Canteen soup' }).count()) === 0) await add()
  await dismissToasts()
  const chicken = entries('lunch').filter({ hasText: 'Chicken breast' }).first()
  await chicken.locator('button:has-text("Chicken breast")').tap()
  await settle(800)
  await shot('13-edit-portion')
  check('the entry opens with its amount', (await sheet().innerText()).includes('180'))
  await sheet().getByRole('button', { name: '200 g' }).tap()
  await settle(300)
  await sheet().getByRole('button', { name: 'Save', exact: true }).tap()
  await settle(900)
  const changed = await entries('lunch').filter({ hasText: 'Chicken breast' }).first().innerText()
  check('the portion change is saved', changed.includes('200 g') && changed.includes('330'), changed.replace(/\n/g, ' '))

  // Move the rice to dinner and back again.
  const dinnerBefore = await entries('dinner').count()
  await entries('lunch').filter({ hasText: 'White rice' }).first().locator('button:has-text("White rice")').tap()
  await settle(700)
  await sheet().getByRole('radio', { name: 'Dinner' }).tap()
  await sheet().getByRole('button', { name: 'Save', exact: true }).tap()
  await settle(900)
  check('an entry can be moved to another meal', (await entries('dinner').filter({ hasText: 'White rice' }).count()) === 1 && (await entries('dinner').count()) === dinnerBefore + 1)
  await entries('dinner').filter({ hasText: 'White rice' }).first().locator('button:has-text("White rice")').tap()
  await settle(700)
  await sheet().getByRole('radio', { name: 'Lunch' }).tap()
  await sheet().getByRole('button', { name: 'Save', exact: true }).tap()
  await settle(900)

  // Swipe the quick add: part of the way shows Remove, all the way removes. Then bring it back.
  const before = await entries('lunch').count()
  const row = entries('lunch').filter({ hasText: 'Canteen soup' }).first()
  // Clear of the dock: the middle of the screen.
  await row.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await settle(400)
  const box = await row.boundingBox()
  const y = box.y + box.height / 2
  await swipe(box.x + box.width - 30, y, box.x + box.width - 130, y, 8)
  await settle(600)
  await shot('14-swipe-reveals-remove')
  await swipe(box.x + box.width - 140, y, box.x - 80, y)
  await settle(1100)
  check('a full swipe removes the entry', (await entries('lunch').count()) === before - 1, `${before} -> ${await entries('lunch').count()}`)
  await shot('15-entry-removed')
  await page.getByRole('button', { name: 'Undo' }).last().tap()
  await settle(900)
  check('undo puts it back', (await entries('lunch').count()) === before)
  await dismissToasts()
}

/** Open Food Facts by name: results, cached answers, empty, slow, failing and offline. */
async function online() {
  await open('/fuel/add?meal=snack')
  offRequests.length = 0
  offMode = 'ok'
  const start = await footer()
  await page.getByLabel('Search foods').fill('skyr vanilla')
  await settle(700)
  check('typing does not call Open Food Facts', offRequests.length === 0)
  await shot('16-online-offer')
  await page.getByRole('button', { name: 'Search Open Food Facts' }).tap()
  await page.locator('[data-online="results"]').waitFor()
  await settle(500)
  await shot('17-online-results')
  check('online results are listed', (await page.locator('[data-online="results"] [data-food-row]').count()) === 2)

  // What left the device.
  const request = offRequests[0]
  check('one request was made', offRequests.length === 1, `${offRequests.length}`)
  check('the request goes to the search service', request?.url.hostname === 'search.openfoodfacts.org' && request.url.pathname === '/search')
  check(
    'it carries the query and nothing personal',
    [...(request?.url.searchParams.keys() ?? [])].sort().join(',') === 'fields,page_size,q' && request.url.searchParams.get('q') === 'skyr vanilla',
    request?.url.search,
  )
  check('it sends no cookies', request?.headers.cookie === undefined)
  check('it sends no referrer', request?.headers.referer === undefined, String(request?.headers.referer))
  check('it is a plain GET', request?.method === 'GET')

  // Log an online product: it is saved on the device with its barcode.
  await foodRow('Skyr vanilla').locator('button').first().tap()
  await settle(800)
  await shot('18-online-portion')
  check('the product brings its serving', (await sheet().innerText()).includes('1 pot'))
  await sheet().getByRole('button', { name: /^Add to snacks/ }).tap()
  await settle(900)
  const stored = await data(async ({ foodsRepo }) => {
    const food = await foodsRepo.byBarcode('4000000000013')
    return food ? { name: food.name, brand: food.brand, isCustom: food.isCustom, uses: food.useCount } : null
  })
  check('the product is kept as a food', stored?.name === 'Skyr vanilla' && stored.brand === 'Nordic Dairy' && stored.isCustom === false && stored.uses === 1, JSON.stringify(stored))

  // The same search on a fresh screen is answered from the device.
  await open('/fuel/add?meal=snack')
  await page.getByLabel('Search foods').fill('Skyr  Vanilla')
  await settle(700)
  await page.getByRole('button', { name: 'Search Open Food Facts' }).tap()
  await page.locator('[data-online="results"]').waitFor()
  check('a repeated search is answered from the device', offRequests.length === 1 && /saved/i.test(await page.locator('[data-online="results"]').innerText()), `${offRequests.length} requests`)

  // Nothing found.
  await page.getByLabel('Search foods').fill('zzqx')
  await settle(600)
  await shot('19-search-nothing-saved')
  await page.getByRole('button', { name: 'Search Open Food Facts' }).tap()
  await page.locator('[data-online="empty"]').waitFor()
  await shot('20-online-empty')
  check('an empty answer is explained', (await page.locator('[data-online="empty"]').innerText()).includes('Nothing on Open Food Facts'))

  // The service answers with an error page.
  offMode = 'down'
  await page.getByLabel('Search foods').fill('rye crisp')
  await settle(600)
  await page.getByRole('button', { name: 'Search Open Food Facts' }).tap()
  await page.locator('[data-online-error="unavailable"]').waitFor()
  await shot('21-online-unavailable')
  check('a failing service is explained, with a retry', (await page.locator('[data-online="error"]').getByRole('button', { name: 'Try again' }).count()) === 1)

  // The service is too slow: the app says so, then gives up.
  offMode = 'slow'
  await page.locator('[data-online="error"]').getByRole('button', { name: 'Try again' }).tap()
  await page.locator('[data-online="loading"]').waitFor()
  await settle(4200)
  await shot('22-online-slow')
  check('a slow search says it is still working', (await page.locator('[data-online="loading"]').innerText()).includes('Still searching'))
  await page.locator('[data-online-error="timeout"]').waitFor({ timeout: 20_000 })
  await shot('23-online-timeout')
  check('a search that takes too long is given up on', (await page.locator('[data-online="error"]').innerText()).includes('slow to answer'))
  offMode = 'ok'
  await settle(3200)

  // No connection: said so without trying; a search made before still answers.
  await context.setOffline(true)
  const sent = offRequests.length
  await page.getByLabel('Search foods').fill('oat biscuits')
  await settle(600)
  await page.getByRole('button', { name: 'Search Open Food Facts' }).tap()
  await page.locator('[data-online-error="offline"]').waitFor()
  await shot('24-online-offline')
  check('offline is recognised without a request', offRequests.length === sent)
  await page.getByLabel('Search foods').fill('skyr vanilla')
  await settle(700)
  check('offline, foods on the device still match', (await page.locator('[data-fuel="matches"] [data-food-row]').count()) >= 1)
  await page.getByRole('button', { name: 'Search Open Food Facts' }).tap()
  await page.locator('[data-online="results"]').waitFor()
  await shot('25-online-offline-saved-answer')
  // The product logged earlier is on the device now, so only the other one is offered from the saved answer.
  check('offline, an earlier search still answers', (await page.locator('[data-online="results"] [data-food-row]').count()) === 1 && offRequests.length === sent)
  // Offline logging of a food on the device.
  await page.locator('[data-fuel="matches"] [data-food-row="Skyr vanilla"] button[aria-label^="Add"]').tap()
  await settle(800)
  const now = await footer()
  check('offline, logging works', now.foods === start.foods + 2, now.text)
  await context.setOffline(false)
  await dismissToasts()
}

/** Barcodes: typed where the browser cannot scan, found, unknown, created by hand. */
async function barcode() {
  await open('/fuel/add?meal=snack')
  offMode = 'ok'
  offRequests.length = 0
  await page.getByRole('button', { name: 'Scan a barcode' }).tap()
  await settle(800)
  await shot('26-barcode-typed-entry')
  check('without a barcode reader the number is typed', (await sheet().innerText()).includes('Type the number'))

  // A barcode Open Food Facts knows.
  await sheet().getByLabel('Barcode number').fill('4000000000020')
  await sheet().getByRole('button', { name: 'Look up' }).tap()
  await page.getByRole('button', { name: /^Add to snacks/ }).waitFor()
  await settle(600)
  await shot('27-barcode-found')
  const request = offRequests[0]
  check(
    'the look-up carries only the barcode',
    request?.url.hostname === 'world.openfoodfacts.org' && request.url.pathname === '/api/v2/product/4000000000020.json' && [...request.url.searchParams.keys()].join() === 'fields',
    request?.url.href,
  )
  check('the look-up sends no cookies or referrer', request?.headers.cookie === undefined && request?.headers.referer === undefined)
  const found = await sheet().innerText()
  check('the product is read, kilojoules converted', found.includes('PROTEIN BAR, PEANUT') && found.includes('378 kcal'), found.slice(0, 120).replace(/\n/g, ' '))
  await sheet().getByRole('button', { name: /^Add to snacks/ }).tap()
  await settle(900)

  // The same barcode typed into the search field: found on the device, no request.
  await dismissToasts()
  const sent = offRequests.length
  await page.getByLabel('Search foods').fill('4000000000020')
  await settle(600)
  await shot('28-barcode-in-search')
  await page.getByRole('button', { name: /Look up barcode/ }).tap()
  await page.getByRole('button', { name: /^Add to snacks/ }).waitFor()
  check('a saved barcode is found without the network', offRequests.length === sent, `${offRequests.length - sent} requests`)
  await dismissSheets()

  // A barcode nobody knows: make the food by hand, and it is found next time.
  await page.getByLabel('Search foods').fill('')
  await settle(400)
  await page.getByRole('button', { name: 'Scan a barcode' }).tap()
  await settle(700)
  await sheet().getByLabel('Barcode number').fill(UNKNOWN_BARCODE)
  await sheet().getByRole('button', { name: 'Look up' }).tap()
  await page.locator('[data-barcode-state="missing"]').waitFor()
  await shot('29-barcode-unknown')
  await sheet().getByRole('button', { name: 'Add this food' }).tap()
  await settle(800)
  check('the food form opens with the barcode', (await sheet().getByLabel('Barcode').inputValue()) === UNKNOWN_BARCODE)
  await sheet().getByLabel('Name').fill('Market granola')
  await sheet().getByRole('button', { name: /^Energy/ }).tap()
  await settle(600)
  for (const value of ['452', '11', '58', '18', '8']) {
    await page.keyboard.type(value)
    await page.keyboard.press('Enter')
    await settle(350)
  }
  await sheet().getByRole('button', { name: /^One serving weighs/ }).tap()
  await settle(600)
  await page.keyboard.type('45')
  await page.keyboard.press('Enter')
  await settle(500)
  await sheet().getByLabel('Serving name').fill('1 bowl')
  await shot('30-new-food')
  await sheet().getByRole('button', { name: 'Save and add' }).tap()
  await page.getByRole('button', { name: /^Add to snacks/ }).waitFor()
  await settle(600)
  await shot('31-new-food-portion')
  const made = await sheet().innerText()
  check('a new food goes straight to its portion', made.includes('MARKET GRANOLA') && made.includes('1 bowl'), made.slice(0, 120).replace(/\n/g, ' '))
  await sheet().getByRole('button', { name: /^Add to snacks/ }).tap()
  await settle(900)
  const saved = await data(async ({ foodsRepo }, _dates, code) => (await foodsRepo.byBarcode(code))?.name ?? null, UNKNOWN_BARCODE)
  check('the hand-made food is saved under its barcode', saved === 'Market granola', String(saved))

  // An invalid food is not saved.
  await dismissToasts()
  await page.getByRole('button', { name: 'New food' }).tap()
  await settle(700)
  await sheet().getByRole('button', { name: 'Save and add' }).tap()
  await settle(400)
  await shot('32-new-food-errors')
  check('a food needs a name and values', (await sheet().locator('[role="alert"]').count()) >= 2)
  await dismissSheets()
}

/** Camera scanning, with a stand-in barcode reader (headless Chromium has none) and a fake camera. */
async function scanner() {
  const phone = await newPhone({ permissions: ['camera'] })
  const previous = { context, page, cdp }
  ;({ context, page, cdp } = phone)
  try {
    await page.addInitScript((code) => {
      // Reads nothing for the first frames, then the barcode: like a packet being brought into view.
      let frames = 0
      window.BarcodeDetector = class {
        static getSupportedFormats() {
          return Promise.resolve(['ean_13', 'ean_8', 'upc_a'])
        }
        detect() {
          frames += 1
          if (frames < 14) return Promise.resolve([])
          // One misread first: its check digit is wrong and it must be ignored.
          return Promise.resolve(frames === 14 ? [{ rawValue: '4000000000014', format: 'ean_13' }] : [{ rawValue: code, format: 'ean_13' }])
        }
      }
    }, SKYR.code)
    await reset('demo')
    offRequests.length = 0
    await open('/fuel/add?meal=snack&scan=1')
    await page.locator('[data-scanner="live"]').waitFor()
    await settle(500)
    await shot('33-scanner-live')
    check('the camera shows while scanning', (await page.locator('[data-scanner="live"] video').count()) === 1)
    await page.getByRole('button', { name: /^Add to snacks/ }).waitFor()
    await settle(600)
    await shot('34-scanner-found')
    check('a scanned barcode opens the product', (await sheet().innerText()).includes('SKYR VANILLA'))
    check('the misread frame was not looked up', offRequests.length === 1 && offRequests[0].url.pathname.includes(SKYR.code), offRequests.map((r) => r.url.pathname).join(' '))
    const cameraLive = await page.evaluate(() => [...document.querySelectorAll('video')].some((video) => video.srcObject && video.srcObject.getTracks().some((track) => track.readyState === 'live')))
    check('the camera is released after a scan', cameraLive === false)
  } finally {
    await phone.context.close()
    ;({ context, page, cdp } = previous)
  }
}

/** Water by one tap and by typing, with undo; supplements ticked off with streaks. */
async function waterAndSupplements() {
  await open('/fuel')
  const card = page.locator('[data-fuel="water"]')
  await card.scrollIntoViewIfNeeded()
  const waterBefore = await waterToday()
  await card.getByRole('button', { name: 'Add 250 ml of water' }).tap()
  await card.getByRole('button', { name: 'Add 500 ml of water' }).tap()
  await settle(800)
  check('one-tap amounts add water', (await waterToday()) === waterBefore + 750, `${waterBefore} -> ${await waterToday()}`)
  check('the card shows the new total', Math.abs((await readNumber(card)) - (waterBefore + 750) / 1000) < 0.006)
  await shot('35-water')
  await card.getByRole('button', { name: 'Other' }).tap()
  await settle(600)
  await page.keyboard.type('180')
  await settle(300)
  await shot('36-water-custom')
  await page.keyboard.press('Enter')
  await settle(700)
  check('a typed amount is added', (await waterToday()) === waterBefore + 930, `${await waterToday()}`)
  await card.getByRole('button', { name: 'Undo the last drink' }).tap()
  await settle(600)
  check('undo takes the last drink back', (await waterToday()) === waterBefore + 750, `${await waterToday()}`)

  // Supplements.
  const list = page.locator('[data-fuel="supplements"]')
  await list.scrollIntoViewIfNeeded()
  const creatine = list.locator('[data-supplement="Creatine monohydrate"]')
  const streak = async () => ((await creatine.locator('[aria-label$="day streak"]').count()) ? number(await creatine.locator('[aria-label$="day streak"]').getAttribute('aria-label')) : 0)
  // Later in the day the demo data has it ticked already: start from unticked.
  if ((await creatine.locator('[role="checkbox"]').getAttribute('aria-checked')) === 'true') {
    await creatine.locator('[role="checkbox"]').tap()
    await settle(700)
  }
  const streakBefore = await streak()
  await creatine.locator('[role="checkbox"]').tap()
  await settle(800)
  check('ticking a supplement extends its streak', (await streak()) === streakBefore + 1, `${streakBefore} -> ${await streak()}`)
  check('the supplement is ticked', (await creatine.locator('[role="checkbox"]').getAttribute('aria-checked')) === 'true')
  await shot('37-supplements')
  await creatine.locator('[role="checkbox"]').tap()
  await settle(700)
  check('unticking takes the day off the streak', (await streak()) === streakBefore)
  await creatine.locator('[role="checkbox"]').tap()
  await settle(700)

  // Manage: add one for certain weekdays.
  await page.getByRole('button', { name: 'Manage' }).tap()
  await settle(700)
  await shot('38-supplements-manage')
  await sheet().getByRole('button', { name: 'Add supplement' }).tap()
  await settle(500)
  await sheet().getByLabel('Name').fill('Zinc')
  await sheet().getByRole('button', { name: /^Dose/ }).tap()
  await settle(500)
  await page.keyboard.type('15')
  await page.keyboard.press('Enter')
  await settle(500)
  await sheet().getByRole('button', { name: 'Monday' }).tap()
  await sheet().getByRole('button', { name: 'Thursday' }).tap()
  await settle(300)
  await shot('39-supplement-new')
  await sheet().getByRole('button', { name: 'Add supplement' }).tap()
  await settle(700)
  check('a new supplement is listed', (await sheet().innerText()).includes('Zinc'))
  await dismissSheets()
  const stored = await data(async ({ nutritionRepo }) => (await nutritionRepo.supplements()).find((s) => s.name === 'Zinc') ?? null)
  check('it keeps its dose and days', stored?.doseAmount === 15 && JSON.stringify(stored.daysOfWeek) === '[1,4]', JSON.stringify(stored))
}

/** A meal's own sheet: save it as a meal, add the saved meal elsewhere, copy from yesterday. */
async function meals() {
  await open('/fuel')
  if ((await entries('lunch').count()) === 0) await add()
  await dismissToasts()
  await meal('lunch').locator('button').first().tap()
  await settle(800)
  await shot('40-meal-sheet')
  await sheet().getByRole('button', { name: /Save as a meal/ }).tap()
  await settle(500)
  await sheet().getByLabel('Name').fill('Work lunch')
  await shot('41-save-meal')
  await sheet().getByRole('button', { name: 'Save meal' }).tap()
  await settle(900)

  await dismissToasts()
  await meal('dinner').getByRole('link', { name: 'Add to dinner' }).tap()
  await page.waitForURL(/meal=dinner/)
  await settle(900)
  check('the add screen opens on the chosen meal', (await page.locator('header .tick').first().innerText()).toLowerCase().includes('dinner'))
  const start = await footer()
  await page.getByRole('button', { name: /^Saved meals/ }).tap()
  await settle(700)
  await shot('42-saved-meals')
  await sheet().locator('[data-saved-meal="Work lunch"] button').first().tap()
  await settle(500)
  await shot('43-saved-meal-detail')
  const count = await sheet().locator('[role="list"] > *').count()
  await sheet().getByRole('button', { name: /^Add to dinner/ }).tap()
  await settle(900)
  const now = await footer()
  check('a saved meal adds all its foods', count >= 2 && now.foods === start.foods + count, `${count} items, ${now.text}`)

  // A saved meal is also found by search.
  await dismissToasts()
  await page.getByLabel('Search foods').fill('work')
  await settle(700)
  check('a saved meal is found by search', /meal/i.test(await foodRow('Work lunch').innerText()))
  await page.getByLabel('Search foods').fill('')
  await settle(400)

  // Copy breakfast from yesterday, then take it back.
  const breakfastBefore = await entriesOn('breakfast')
  const yesterdays = await entriesOn('breakfast', -1)
  await page.getByRole('button', { name: 'Yesterday' }).tap()
  await settle(800)
  await shot('44-copy-yesterday')
  if (yesterdays > 0) {
    await sheet().getByRole('button', { name: 'Copy breakfast' }).tap()
    await settle(900)
    check("yesterday's breakfast is copied", (await entriesOn('breakfast')) === breakfastBefore + yesterdays, `${breakfastBefore} + ${yesterdays} -> ${await entriesOn('breakfast')}`)
    await page.getByRole('button', { name: 'Undo' }).last().tap()
    await settle(800)
    check('a copy can be undone', (await entriesOn('breakfast')) === breakfastBefore, `${await entriesOn('breakfast')}`)
  } else {
    // The demo data happens to have no breakfast yesterday: the sheet says so instead.
    check('a day with nothing to copy says so', (await sheet().getByRole('button', { name: 'Copy breakfast' }).count()) === 0)
  }
  await dismissSheets()
  await dismissToasts()
}

/** Targets: the suggestion, a cut with a rate, the formula breakdown, training and rest days, saving, history. */
async function targets() {
  await open('/fuel/targets')
  await fullShot('45-targets')
  const hero = page.locator('[data-fuel="targets-hero"]')
  check('targets open with a figure', (await readNumber(hero)) > 1500)
  check('the measured estimate is explained', (await page.locator('[data-fuel-source="adaptive"]').innerText()).includes('Worked out from your own log'))

  // How the measured estimate is derived.
  await page.getByRole('button', { name: 'How this is worked out' }).tap()
  await settle(700)
  await shot('46-expenditure-explained')
  const working = await sheet().innerText()
  check('the working is shown step by step', working.includes('Average intake') && working.includes('Weight trend') && working.includes('Expenditure') && /confidence/i.test(working))
  check('the formula is shown for comparison', working.includes('Resting energy') && working.includes('Activity'))
  await dismissSheets()

  // The formula uses the latest scan.
  await page.getByRole('radio', { name: 'Formula' }).tap()
  await settle(600)
  await page.locator('[data-fuel="targets-expenditure"]').scrollIntoViewIfNeeded()
  await shot('47-targets-formula')
  const formula = (await page.locator('[data-fuel-source="formula"]').innerText()).replace(/\n/g, ' ')
  check('the formula names the scan it uses', /scan of/.test(formula), formula)
  await page.getByRole('radio', { name: 'Measured' }).tap()

  // A cut at a chosen rate.
  await page.getByRole('radio', { name: 'Cut' }).tap()
  await settle(500)
  await page.getByRole('slider', { name: 'Weekly rate' }).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await settle(700)
  await page.locator('[data-fuel="targets-goal"]').scrollIntoViewIfNeeded()
  await shot('48-targets-cut')
  const rate = await readNumber(page.locator('[data-fuel="targets-goal"]'))
  check('the rate reads 0.6 kg a week', rate === 0.6, `${rate}`)

  // More protein, and training and rest days.
  await page.getByRole('button', { name: 'Increase Protein per unit of body weight' }).tap()
  await page.locator('[data-fuel="targets-split"]').scrollIntoViewIfNeeded()
  await page.locator('[data-fuel="targets-split"] [role="switch"]').tap()
  await settle(900)
  await shot('49-targets-split')
  const training = await readNumber(page.locator('[data-day-type="Training day"]'))
  const rest = await readNumber(page.locator('[data-day-type="Rest day"]'))
  check('training days get more than rest days', training - rest === 300, `${training} vs ${rest}`)

  await fullShot('50-targets-edited')
  const target = await readNumber(hero)
  await page.getByRole('button', { name: 'Save targets' }).tap()
  await settle(900)
  await shot('51-targets-saved')
  const stored = await data(async ({ nutritionRepo }) => {
    const row = await nutritionRepo.targetsFor()
    return row ? { kcal: row.kcal, goal: row.goal, plan: row.plan, tdee: row.tdeeKcal } : null
  })
  check(
    'the targets are saved with their plan',
    stored?.kcal === target && stored.goal === 'cut' && stored.plan?.rateKgPerWeek === -0.6 && stored.plan.split?.differenceKcal === 300,
    JSON.stringify(stored),
  )
  check('the button says they are in force', (await page.getByRole('button', { name: 'These targets are in force' }).count()) === 1)
  check('history lists the new targets first', /in force/i.test(await page.locator('[data-fuel="targets-history"] [role="list"] > *').first().innerText()))

  // Remove the new row from the history: the previous targets are in force again. Undo brings it back.
  await dismissToasts()
  const historyRows = page.locator('[data-fuel="targets-history"] [role="list"] > *')
  const rowsBefore = await historyRows.count()
  await historyRows.first().evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await settle(400)
  const rowBox = await historyRows.first().boundingBox()
  await swipe(rowBox.x + rowBox.width - 30, rowBox.y + rowBox.height / 2, rowBox.x - 80, rowBox.y + rowBox.height / 2)
  await settle(1000)
  await shot('51b-targets-row-removed')
  check('a set of targets can be removed from the history', (await historyRows.count()) === rowsBefore - 1 && /in force/i.test(await historyRows.first().innerText()))
  await page.getByRole('button', { name: 'Undo' }).last().tap()
  await settle(900)
  const restored = await data(async ({ nutritionRepo }) => (await nutritionRepo.targetsFor())?.plan?.split?.differenceKcal ?? null)
  check('undo restores the targets with their plan', (await historyRows.count()) === rowsBefore && restored === 300, `${restored}`)

  // The diary follows.
  await dismissToasts()
  await open('/fuel')
  await shot('52-diary-new-targets')
  const ring = await energyRing().getAttribute('aria-label')
  const energy = await page.locator('[data-fuel="energy"]').innerText()
  check('the diary shows the day type', /TRAINING DAY|REST DAY/.test(energy))
  const expected = /TRAINING DAY/.test(energy) ? training : rest
  check("the diary uses the day's target", (ring ?? '').includes(`of ${expected.toLocaleString('en-US')} kcal`), `${ring} (expected ${expected})`)
}

/** Seven and thirty days, and the insights that lead to them. */
async function trends() {
  await open('/fuel')
  await page.locator('[data-fuel="insights"]').scrollIntoViewIfNeeded()
  await settle(400)
  await shot('53-insights')
  check('insights show protein per kilogram', /g\/kg/.test(await page.locator('[data-insight="protein"]').innerText()))
  check('insights show the measured expenditure and its confidence', /CONFIDENCE/.test(await page.locator('[data-insight="expenditure"]').innerText()))
  await page.locator('[data-insight="expenditure"]').tap()
  await settle(700)
  await shot('53b-insight-expenditure-sheet')
  check('the diary explains the estimate', (await sheet().innerText()).includes('Average intake'))
  await dismissSheets()

  await page.locator('[data-insight="average"]').tap()
  await page.waitForURL(/\/fuel\/trends/)
  await settle(1300)
  await page.getByRole('radio', { name: 'Seven days' }).tap()
  await settle(900)
  await fullShot('54-trends-7d')
  check('three charts are drawn', (await page.locator('[data-chart]').count()) === 3)
  check('each chart has a table twin', (await page.locator('[data-chart] table').count()) === 3)
  check('seven days are drawn', (await page.locator('[data-chart="energy"] table tbody tr').count()) === 7)

  // Read a day by pressing on the chart.
  const chart = page.locator('[data-chart="energy"] [role="group"]')
  await chart.scrollIntoViewIfNeeded()
  const box = await chart.boundingBox()
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width * 0.45, y: box.y + box.height * 0.6 }] })
  await settle(400)
  await shot('55-trends-scrub')
  check('pressing a chart reads the day', (await page.locator('[data-chart="energy"] [role="status"]').count()) === 1)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })

  await page.getByRole('radio', { name: 'Thirty days' }).tap()
  await settle(1300)
  await fullShot('56-trends-30d')
  check('thirty days are drawn', (await page.locator('[data-chart="energy"] table tbody tr').count()) === 30)
}

/** Everything again with nothing in the database. */
async function empty() {
  await reset('empty')
  await open('/fuel')
  await fullShot('57-empty-diary')
  check('an empty diary offers to set targets', (await page.getByRole('link', { name: 'Set targets' }).count()) === 1)
  check('an empty diary offers supplements to start with', (await page.locator('[data-fuel="supplements"]').getByRole('button', { name: 'Creatine' }).count()) === 1)

  // Add from the starter foods.
  await page.getByRole('link', { name: 'Add food' }).tap()
  await page.waitForURL(/\/fuel\/add/)
  await page.locator('[data-fuel="all-foods"] [data-food-row]').first().waitFor()
  await settle(600)
  await page.getByRole('radio', { name: 'Breakfast' }).first().tap()
  await settle(300)
  await shot('58-empty-add')
  check('the starter foods are there', number(await page.locator('[data-fuel="all-foods"] .tick').first().innerText()) >= 60)
  await page.getByLabel('Search foods').fill('oats')
  await settle(700)
  await foodRow('Rolled oats, dry').locator('button[aria-label^="Add"]').tap()
  await settle(800)
  await page.getByLabel('Search foods').fill('')
  await settle(500)
  check('the logged food becomes recent', (await page.locator('[data-fuel="recent"] [data-food-row]').count()) === 1)

  // Quick add from the macros alone: 30 g protein, 50 g carbohydrate and 14 g fat are 446 kcal.
  await dismissToasts()
  await page.getByRole('button', { name: 'Quick add' }).tap()
  await settle(700)
  await sheet().getByRole('button', { name: /^Protein/ }).tap()
  await settle(600)
  for (const value of ['30', '50', '14']) {
    await page.keyboard.type(value)
    await page.keyboard.press('Enter')
    await settle(400)
  }
  await settle(400)
  await shot('58b-empty-quick-add')
  check('energy is worked out from the macros', (await sheet().innerText()).includes('446 kcal from the macros'))
  await sheet().getByRole('button', { name: /^Add to breakfast/ }).tap()
  await settle(900)
  const filled = await footer()
  // 50 g of oats (189.5 kcal) and the quick add.
  check('quick add works on a new diary', filled.foods === 2 && Math.abs(filled.kcal - 635.5) <= 1, filled.text)

  await dismissToasts()
  await page.getByRole('button', { name: 'Done' }).tap()
  await page.waitForURL(/\/fuel$/)
  await settle(900)
  check('breakfast lists both', (await entries('breakfast').count()) === 2, `${await entries('breakfast').count()}`)

  // Change the portion: one portion of oats becomes two.
  await entries('breakfast').filter({ hasText: 'Rolled oats' }).first().locator('button:has-text("Rolled oats")').tap()
  await settle(800)
  await sheet().getByRole('button', { name: '2', exact: true }).tap()
  await settle(400)
  await shot('58c-empty-edit-portion')
  await sheet().getByRole('button', { name: 'Save', exact: true }).tap()
  await settle(900)
  const oats = (await entries('breakfast').filter({ hasText: 'Rolled oats' }).first().innerText()).replace(/\n/g, ' ')
  check('a portion can be changed on a new diary', oats.includes('100 g') && oats.includes('379'), oats)

  // Another day and back.
  const { yesterday } = dayNames()
  if ((await weekDay(yesterday.label).count()) === 0) {
    const box = await page.locator('[data-fuel="week"]').boundingBox()
    await swipe(box.x + 60, box.y + 34, box.x + 320, box.y + 34)
    await settle(700)
  }
  await weekDay(yesterday.label).tap()
  await settle(900)
  await shot('58d-empty-diary-yesterday')
  check('another day starts with nothing', (await page.locator('[data-entry]').count()) === 0 && /yesterday/i.test(await page.locator('.eyebrow').first().innerText()))
  await page.getByRole('button', { name: 'Back to today' }).tap()
  await settle(900)
  check('today keeps what was logged', (await page.locator('[data-entry]').count()) === 2 && /today/i.test(await page.locator('.eyebrow').first().innerText()))

  // Water and a first supplement.
  await page.locator('[data-fuel="water"]').getByRole('button', { name: 'Add 330 ml of water' }).tap()
  await page.locator('[data-fuel="supplements"]').getByRole('button', { name: 'Creatine' }).tap()
  await settle(700)
  await page.locator('[data-supplement="Creatine monohydrate"] [role="checkbox"]').tap()
  await settle(700)
  await fullShot('59-empty-diary-started')
  check('the first supplement is ticked with a streak of one', (await page.locator('[data-supplement="Creatine monohydrate"] [aria-label="1 day streak"]').count()) === 1)

  // Targets from nothing: weight and maintenance are typed.
  await page.getByRole('link', { name: 'Set targets' }).tap()
  await page.waitForURL(/\/fuel\/targets/)
  await settle(900)
  await fullShot('60-empty-targets')
  check('targets say what they need', (await page.locator('[data-fuel="targets-hero"]').innerText()).includes('body weight'))
  check('saving is not offered yet', await page.getByRole('button', { name: 'Save targets' }).isDisabled())
  await page.getByRole('button', { name: 'Enter body weight' }).tap()
  await settle(600)
  await page.keyboard.type('78.5')
  await page.keyboard.press('Enter')
  await settle(600)
  await page.getByRole('button', { name: 'Enter maintenance' }).tap()
  await settle(600)
  await page.keyboard.type('2600')
  await page.keyboard.press('Enter')
  await settle(700)
  await fullShot('61-empty-targets-filled')
  check('typed figures give targets', (await readNumber(page.locator('[data-fuel="targets-hero"]'))) === 2600)
  await page.getByRole('button', { name: 'Save targets' }).tap()
  await settle(900)
  await dismissToasts()
  await page.getByRole('button', { name: 'Back' }).tap()
  await page.waitForURL(/\/fuel$/)
  await settle(900)
  await shot('62-empty-diary-with-targets')
  check('the diary now counts down from the target', /of 2,600 kcal eaten/.test((await energyRing().getAttribute('aria-label')) ?? ''))

  // Trends with one day of data, then with none.
  await open('/fuel/trends')
  await fullShot('63-empty-trends-one-day')
  await reset('empty')
  await open('/fuel/trends')
  await shot('64-empty-trends')
  check('empty trends say what will appear', (await page.locator('.screen-body').innerText()).includes('Nothing to chart yet'))
}

const sections = { diary, add, edit, over, online, barcode, scanner, water: waterAndSupplements, meals, targets, trends, empty }

// ── Run ─────────────────────────────────────────────────────────────────────

try {
  await reset('demo')
  for (const [id, run] of Object.entries(sections)) {
    if (ONLY && !ONLY.includes(id)) continue
    const failures = problems.length
    const started = Date.now()
    try {
      await run()
    } catch (error) {
      problems.push(`section ${id} stopped: ${error.message.split('\n')[0]}`)
      await shot(`error-${id}`).catch(() => undefined)
    }
    await dismissSheets().catch(() => undefined)
    await dismissToasts().catch(() => undefined)
    console.log(`${problems.length === failures ? 'ok  ' : 'FAIL'} ${id} (${((Date.now() - started) / 1000).toFixed(1)} s)`)
  }
} finally {
  await browser.close()
}

console.log(`\n${passed} checks passed, ${saved.length} screenshots in ${SHOTS}`)
if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s):\n` + problems.map((problem) => `  - ${problem}`).join('\n'))
  process.exit(1)
}
