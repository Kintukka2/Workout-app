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
 * Every state of the dashboard and every step of the flow is also held to the
 * formatting rules (`formatting()`, the same probe as in `stats.mjs`): a unit
 * is never upper-cased by a caps label, a negative number carries a minus sign
 * and not a hyphen, a column of numbers has one precision, and time is written
 * in hours and minutes. On the dashboard it checks that each readiness tag
 * says in signed points what it did to the score, that readiness is cyan (and
 * coral when low), and that a change is coloured only where a goal or a
 * reference makes its direction good or bad.
 *
 * Screenshots of every state are saved for review. Exits 1 when a check fails
 * or one of these two features logs an error.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5188
 *   SHOTS     output folder, default e2e/.shots/today
 *   DSF       device scale factor, default 1
 *   ONLY      comma-separated scenario names to run: first-run, skip, import, five-by-five, demo, variants, session, motion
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
      if (shape === 'goal-maintain' || shape === 'goal-cut') {
        // The same targets with another goal: the weight trend is then judged differently.
        const { id: _id, createdAt: _createdAt, effectiveFrom: _effectiveFrom, ...targets } = await data.nutritionRepo.targetsFor(today)
        await data.nutritionRepo.setTargets({ ...targets, goal: shape === 'goal-cut' ? 'cut' : 'maintain' })
      }
      if (shape === 'imperial') {
        await data.settingsRepo.setWeightUnit('lb')
        await data.settingsRepo.update({ units: { length: 'in', distance: 'mi', volume: 'fl_oz', energy: 'kJ' } })
      }

      if (shape === 'low-readiness') {
        await data.checkinsRepo.save({ sleepHours: 4.5, sleepQuality: 1, energy: 1, soreness: 5, stress: 5, mood: 2, restingHr: 64, hrvMs: 38 })
      } else if (shape === 'partial-checkin') {
        // The demo data has a check-in for today once its morning hour has passed: start from none, so two fields are all there is.
        await data.checkinsRepo.remove(today)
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

/** The formatting rules, checked on the screen that is showing. */
async function formatting(page, name) {
  const found = await page.evaluate(formatProbe)
  check(`${name}: no unit is upper-cased by a caps label`, found.upperCased.length === 0, found.upperCased.slice(0, 4).join(' | '))
  check(`${name}: negative numbers carry a minus sign, not a hyphen`, found.hyphens.length === 0, found.hyphens.slice(0, 4).join(' | '))
  check(`${name}: time is written in hours and minutes`, found.durations.length === 0, found.durations.slice(0, 4).join(' | '))
  check(`${name}: each column of numbers has one precision`, found.columns.length === 0, found.columns.slice(0, 4).join(' | '))
}

/** The colour something is painted in, as one of the palette's names (or the raw value when it is none of them). */
function inkOf(locator, property = 'color') {
  return locator.first().evaluate((el, property) => {
    const value = getComputedStyle(el)[property]
    const probe = document.createElement('span')
    document.body.append(probe)
    let name = value
    for (const token of ['accent', 'cyan', 'violet', 'amber', 'coral', 'mint', 'fg', 'fg-2', 'fg-3']) {
      probe.style.color = `var(--color-${token})`
      if (getComputedStyle(probe).color === value) name = token
    }
    probe.remove()
    return name
  }, property)
}

const pathOf = (page) => {
  const url = new URL(page.url())
  return url.pathname + url.search
}

/**
 * The tags under the readiness score: each names an input and says, in signed
 * points, what it did to the score. No arrows: an arrow beside "soreness"
 * reads as soreness itself going up or down. Mint adds, coral takes away.
 */
async function readinessTags(page) {
  const tags = await page.getByRole('list', { name: 'What moved the score' }).locator('li').evaluateAll((items) =>
    items.map((li) => {
      const [value, unit] = [...li.querySelectorAll('[aria-hidden] span')]
      const ink = getComputedStyle(value).color
      const probe = document.createElement('span')
      document.body.append(probe)
      const named = Object.fromEntries(
        ['mint', 'coral', 'fg-2'].map((token) => {
          probe.style.color = `var(--color-${token})`
          return [getComputedStyle(probe).color, token]
        }),
      )
      probe.remove()
      return {
        name: li.querySelector('.tick').innerText,
        points: Number(li.dataset.points),
        value: value.innerText,
        unit: unit.innerText,
        ink: named[ink] ?? ink,
        arrows: li.querySelectorAll('svg').length,
        spoken: li.querySelector('.sr-only').textContent,
      }
    }),
  )
  const written = (points) => (points > 0 ? `+${points}` : points < 0 ? `−${-points}` : '0')
  check(
    'each readiness tag says what it did to the score, in signed points',
    tags.length >= 1 && tags.every((tag) => tag.value === written(tag.points) && tag.unit === (Math.abs(tag.points) === 1 ? 'pt' : 'pts') && tag.arrows === 0),
    tags.map((tag) => `${tag.name} ${tag.value} ${tag.unit}`).join(' · '),
  )
  check(
    'a tag is mint when it adds to the score, coral when it takes from it, and grey at zero',
    tags.every((tag) => tag.ink === (tag.points > 0 ? 'mint' : tag.points < 0 ? 'coral' : 'fg-2')),
    tags.map((tag) => `${tag.value} ${tag.ink}`).join(' · '),
  )
  check(
    'a screen reader hears the same: adds, takes off, or leaves the score where it is',
    tags.every((tag) => (tag.points > 0 ? /adds (1 point\b|(?!1 )\d+ points)/ : tag.points < 0 ? /takes (1 point|(?!1 )\d+ points) off/ : /leaves the score/).test(tag.spoken)),
    tags.map((tag) => tag.spoken.trim()).join(' | '),
  )
  return tags
}

/** Readiness belongs to recovery: its pill is cyan like the dial, amber for a moderate score and coral for a low one. */
async function readinessInk(page) {
  const hero = page.getByRole('link', { name: /^Readiness \d+ of 100/ })
  const level = /of 100, (\w+)\./.exec((await hero.getAttribute('aria-label')) ?? '')?.[1]
  const pill = await inkOf(hero.locator('span.uppercase.rounded-full'))
  const expected = { high: 'cyan', good: 'cyan', moderate: 'amber', low: 'coral' }[level]
  check(`the readiness pill is ${expected} for a ${level} score`, pill === expected, pill)
  const lit = await hero.getByRole('img', { name: /^Readiness \d+ of 100/ }).locator('svg line').evaluateAll((ticks) => ticks.filter((tick) => tick.style.stroke.includes('cyan')).length)
  check('the dial is lit in cyan', lit > 0, `${lit} ticks`)
}

/**
 * Changes on the body card. A change is drawn with the kit's arrow and its
 * size, never a hyphen. It is mint or coral only where something says which
 * direction is good: more lean mass and less fat between two scans, and for
 * the weight trend the goal of the nutrition targets (up on a bulk, down on a
 * cut). With no such goal the weight trend is neutral.
 */
async function deltas(page) {
  const palette = (locator) => inkOf(locator)
  const scans = page.locator('[data-scan-delta]')
  const good = { Lean: 'up', Fat: 'down', 'Body fat': 'down' }
  for (let i = 0; i < (await scans.count()); i++) {
    const figure = scans.nth(i)
    const label = await figure.getAttribute('data-scan-delta')
    const value = Number(await figure.getAttribute('data-value'))
    const ink = await palette(figure.locator('dd span.font-medium'))
    const expected = value === 0 ? 'fg-2' : (value > 0) === (good[label] === 'up') ? 'mint' : 'coral'
    const text = (await figure.locator('dd').innerText()).replace(/\s+/g, ' ').trim()
    check(`scan change, ${label}: an arrow and the size, ${expected}`, ink === expected && (await figure.locator('svg').count()) === 1 && !/[-−+]/.test(text), `${text} in ${ink}`)
  }
  const rate = page.locator('[data-weight-rate]')
  if ((await rate.count()) === 1) {
    const value = Number(await rate.getAttribute('data-value'))
    const direction = await rate.getAttribute('data-good')
    const ink = await palette(rate.locator('span.font-medium'))
    const expected = direction === 'neutral' || Math.abs(value) < 0.005 ? 'fg-2' : (value > 0) === (direction === 'up') ? 'mint' : 'coral'
    check(`weight trend: ${expected} when the goal's good direction is ${direction}`, ink === expected, `${(await rate.innerText()).replace(/\s+/g, ' ')} in ${ink}`)
    return { direction, ink }
  }
  return {}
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
  await formatting(page, 'onboarding profile')
  await page.getByRole('button', { name: 'Continue' }).tap()

  // Experience and goals.
  await page.waitForURL('**/onboarding?step=level')
  await page.getByRole('radio', { name: /Intermediate/ }).tap()
  await page.getByRole('button', { name: 'Build muscle' }).tap()
  await page.getByRole('button', { name: 'Get stronger' }).tap()
  await page.waitForTimeout(500)
  check('the first goal picked is marked as the main one', (await page.getByRole('button', { name: /Build muscle.*main goal/ }).count()) === 1)
  await shot(page, 'onboarding-2-experience')
  await formatting(page, 'onboarding experience')
  await page.getByRole('button', { name: 'Continue' }).tap()

  // Days, bar and plates.
  await page.waitForURL('**/onboarding?step=schedule')
  await page.getByRole('button', { name: 'One day more' }).tap()
  await page.getByRole('button', { name: '1.25', exact: true }).tap()
  await page.waitForTimeout(700)
  const scheduleText = await page.locator('.screen-body').innerText()
  check('four days a week, and the smallest jump follows the plates', /Smallest jump on the bar: 5 kg/.test(scheduleText) && (await page.getByLabel('4 days a week').count()) === 1)
  await shot(page, 'onboarding-3-week')
  await formatting(page, 'onboarding week')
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
  const startText = await page.locator('.screen-body').innerText()
  check('the 5 × 5 program is spelled with the multiplication sign', /5 × 5 Strength/.test(startText) && !/5 x 5/i.test(startText), (startText.match(/5 .{1,3}5[^\n]*/) ?? [''])[0])
  await formatting(page, 'onboarding start')
  await shot(page, 'onboarding-5-start')
  await fullShot(page, 'onboarding-5-start-full')
  await page.getByRole('button', { name: 'Start Upper / Lower' }).tap()

  // Today, with the program's first session lined up.
  await page.waitForURL(`${BASE_URL}/`)
  await todayReady(page)
  check('finishing lands on Today and stays there', pathOf(page) === '/')
  const card = await page.locator('.screen-body').innerText()
  check('Today offers the first workout of the program', /UPPER A/i.test(card) && (await page.getByRole('button', { name: 'Start Upper A' }).count()) === 1)
  await formatting(page, 'today after onboarding')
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
  await formatting(page, 'today empty')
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

// ── The 5 × 5 program, by its name ──────────────────────────────────────────

scenarios['five-by-five'] = async () => {
  const { context, page } = await session()
  await wipe(page)
  await open(page, '/onboarding?step=start')
  const choice = page.getByRole('radio', { name: /5 × 5 Strength/ })
  await choice.waitFor()
  await choice.tap()
  await page.waitForTimeout(400)
  const finish = page.getByRole('button', { name: 'Start 5 × 5 Strength' })
  check('onboarding names the program 5 × 5 Strength, on its card and on the button that starts it', (await choice.count()) === 1 && (await finish.count()) === 1)
  await shot(page, 'onboarding-5-start-5x5')
  await finish.tap()
  await page.waitForURL(`${BASE_URL}/`)
  await todayReady(page)
  const text = await page.locator('.screen-body').innerText()
  check('Today names the running program 5 × 5 Strength', /5 × 5 STRENGTH · WEEK 1 OF/i.test(text) && !/5 x 5/i.test(text), (text.match(/[^\n]*STRENGTH[^\n]*/i) ?? [''])[0])
  await formatting(page, 'today on 5 × 5')
  await shot(page, 'today-5x5')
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
  await readinessTags(page)
  await readinessInk(page)
  check('the training card names the next workout', /Upper A|Upper B|Lower A|Lower B/.test(text))
  check('the week shows days trained against the goal and volume against last week', /DAYS TRAINED/i.test(text) && /VOLUME/i.test(text) && /last week/.test(text))
  await deltas(page)
  await formatting(page, 'today')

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
    check('a check-in with two fields still scores, and says the score is partial', (await page.getByRole('img', { name: /^Readiness \d+ of 100/ }).count()) === 1 && /READINESS · PARTIAL/i.test(text))
    await readinessTags(page)
    await readinessInk(page)
    await formatting(page, 'today partial check-in')
  })

  await variant(
    'training-only',
    'today-training-only',
    async (page, text) => {
      const insights = await page.locator('section[aria-labelledby="today-insights"] li a').count()
      check('training data alone still gives a week, a plan and insights', /DAYS TRAINED/i.test(text) && insights >= 1 && /Set targets/.test(text) && /Log weight/.test(text), `${insights} insights`)
      await formatting(page, 'today training only')
    },
    { full: true },
  )

  await variant('low-readiness', 'today-rest-low-readiness', async (page, text) => {
    check('low readiness calls a rest day, and the workout can still be started', /LOW READINESS/i.test(text) && /Readiness is low today/.test(text) && (await page.getByRole('button', { name: /^Start .* anyway$/ }).count()) === 1)
    const tags = await readinessTags(page)
    check('on a bad day the tags name what cost the score', tags.some((tag) => tag.points < 0), tags.map((tag) => `${tag.name} ${tag.value}`).join(' · '))
    await readinessInk(page)
    await formatting(page, 'today low readiness')
  })

  await variant('not-recovered', 'today-rest-not-recovered', async (page, text) => {
    check('muscles that are not recovered call a rest day, by name and by hours', /RECOVERING/i.test(text) && /The next workout leans on/.test(text) && /more hours?\./.test(text))
    await formatting(page, 'today not recovered')
  })

  await variant('trained-today', 'today-done', async (page, text) => {
    check('a workout finished today is summed up with a link to it', /DONE/i.test(text) && /FINISHED \d\d:\d\d/i.test(text) && ((await page.getByRole('link', { name: 'View workout' }).getAttribute('href')) ?? '').startsWith('/history/'))
    check('its time is written in hours and minutes', /TIME\s+(\d+\s+h\s+)?\d+\s+min/i.test(text), (text.match(/TIME[\s\S]{0,24}/i) ?? [''])[0].replace(/\s+/g, ' '))
    await formatting(page, 'today done')
  })

  await variant('lighter-week', 'today-lighter-week', async (page, text) => {
    const pills = await page.locator('span.uppercase.rounded-full').allInnerTexts()
    check('a program\'s lighter week carries the DELOAD pill and its sets are previewed as they will be done', pills.includes('DELOAD') && !pills.some((pill) => /lighter/i.test(pill)) && /This week: weights at 90%, one set fewer per exercise\./.test(text) && /13 sets in all/.test(text), pills.join(' · '))
    await formatting(page, 'today deload week')
  })

  await variant('goal-maintain', 'today-goal-maintain', async (page) => {
    const { direction, ink } = await deltas(page)
    check('with a goal that names no direction for body weight, its trend is neutral', direction === 'neutral' && ink === 'fg-2', `${direction}, ${ink}`)
  })

  await variant('goal-cut', 'today-goal-cut', async (page) => {
    const { direction } = await deltas(page)
    check('on a cut the good direction for body weight is down', direction === 'down', String(direction))
  })

  await variant(
    'imperial',
    'today-imperial',
    async (page, text) => {
      check('pounds, kilojoules and fluid ounces are used throughout', /\blb\b/.test(text) && /kJ/.test(text) && /fl oz/.test(text) && !/\d kg\b/.test(text) && !/kcal/.test(text), (text.match(/[^\n]*\d kg\b[^\n]*/) ?? [''])[0].slice(0, 80))
      await deltas(page)
      await formatting(page, 'today imperial')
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
  check('the workout is previewed with its duration and the freshness of its muscles', /≈\s*\d+ min/.test(text) && /MUSCLES · FRESHNESS/i.test(text) && /sets in all/.test(text), (text.match(/≈[\s\S]{0,12}/) ?? [''])[0])
  await formatting(page, 'today training day')
  await shot(page, 'today-training-day')
  await fullShot(page, 'today-training-day-full')

  await start.tap()
  await page.waitForURL('**/workout')
  check('Start begins the session and opens the logger', pathOf(page) === '/workout')
  const active = await page.evaluate(() => JSON.parse(localStorage.getItem('soma.active-workout') ?? 'null')?.state?.workout?.name)
  check('the session is in the store', typeof active === 'string' && active.length > 0, String(active))

  await open(page, '/')
  await todayReady(page)
  check('with a workout running, Today offers to resume it', (await page.getByRole('button', { name: 'Resume workout' }).count()) === 1 && /IN PROGRESS/i.test(await page.locator('.screen-body').innerText()))
  await formatting(page, 'today workout in progress')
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
