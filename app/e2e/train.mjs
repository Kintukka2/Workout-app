/**
 * Browser check for the Train tab: routines, programs, the exercise library,
 * the exercise screen and the shared exercise picker.
 *
 *   npm run dev -- --port 5183          (in another terminal)
 *   node e2e/train.mjs
 *
 * Runs the main flows twice, on the demo data set and on an empty database,
 * at 412x915 with touch input: the lead card folding to one line off the
 * Routines tab and the pinned tab list, browse and search the library, open
 * an exercise, create a custom exercise, build a routine with the picker,
 * edit its sets and a progression rule, start it (landing on /workout), add
 * a program. Screenshots every state and exits 1 when a check fails or one
 * of these screens logs an error.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5183
 *   SHOTS     output folder, default e2e/.shots/train
 *   DSF       device scale factor, default 1
 *   ONLY      `demo` or `empty` to run one of the two passes
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5183'
const SHOTS = process.env.SHOTS ?? fileURLToPath(new URL('./.shots/train', import.meta.url))
const DSF = Number(process.env.DSF ?? 1)
const ONLY = process.env.ONLY
const VIEWPORT = { width: 412, height: 915 }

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
// /workout belongs to another feature and may still be under construction: its errors are not this script's to judge.
const onOwnScreen = () => !new URL(page.url()).pathname.startsWith('/workout')
page.on('console', (message) => {
  if (message.type() === 'error' && onOwnScreen()) problems.push(`console.error on ${new URL(page.url()).pathname}: ${message.text()}`)
})
page.on('pageerror', (error) => {
  if (onOwnScreen()) problems.push(`pageerror on ${new URL(page.url()).pathname}: ${error.message}`)
})

const saved = []
let prefix = ''
async function shot(name, options = {}) {
  // A tab that Radix focuses by script on the very first tap of a page shows a
  // focus ring that a finger arriving through the app never produces.
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  const file = path.join(SHOTS, `${prefix}${name}.png`)
  await page.screenshot({ path: file, ...options })
  saved.push(file)
}

/** Screenshot of the whole screen, however long it scrolls. */
async function shotFull(name) {
  const height = await page.evaluate(() => {
    const body = document.querySelector('.screen-body')
    const footer = body.nextElementSibling
    return Math.ceil(body.scrollHeight + body.getBoundingClientRect().top + (footer ? footer.getBoundingClientRect().height : 0) + 8)
  })
  await page.setViewportSize({ width: VIEWPORT.width, height: Math.min(Math.max(height, VIEWPORT.height), 9000) })
  await page.waitForTimeout(500)
  await shot(name)
  await page.setViewportSize(VIEWPORT)
  await page.waitForTimeout(250)
}

let passed = 0
function check(name, ok, detail = '') {
  if (ok) passed += 1
  else problems.push(`check failed: ${prefix}${name}${detail ? ` (${detail})` : ''}`)
}

async function open(route, settle = 1100) {
  await page.goto(BASE_URL + route, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(settle)
}

const pathname = () => new URL(page.url()).pathname
const wait = (ms) => page.waitForTimeout(ms)
const dismiss = async () => {
  await page.keyboard.press('Escape')
  await wait(450)
}

/** A finger dragging from one point to another. */
async function drag(x0, y0, x1, y1, steps = 14) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] })
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t }] })
    await wait(16)
  }
  await wait(60)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

/** Replace all data. Retries when Vite reloads the page after optimising a dependency it had not seen. */
async function seed(kind) {
  for (let attempt = 0; ; attempt++) {
    try {
      await page.goto(BASE_URL + '/_kit', { waitUntil: 'networkidle' })
      await wait(300)
      await page.evaluate(async (which) => {
        const seeding = await import('/src/data/seed/index.ts')
        const repos = await import('/src/data/repos/index.ts')
        await seeding.clearAllData()
        if (which === 'demo') await seeding.seedDemoData()
        await repos.settingsRepo.completeOnboarding()
      }, kind)
      return
    } catch (error) {
      if (attempt >= 4 || !/context was destroyed|navigation/i.test(String(error))) throw error
      await wait(1500)
    }
  }
}

/** Read or change app state from the page: the modules the app itself runs. */
const app = (fn, arg) =>
  page.evaluate(
    async ({ source, arg }) => {
      const [repos, state, db] = await Promise.all([
        import('/src/data/repos/index.ts'),
        import('/src/state/index.ts'),
        import('/src/data/db.ts'),
      ])
      return new Function('ctx', 'arg', `return (${source})(ctx, arg)`)({ ...repos, ...state, ...db }, arg)
    },
    { source: fn.toString(), arg },
  )

/** Wait for toasts to leave, so they do not sit over a screenshot. */
const toastsGone = () =>
  page
    .waitForFunction(() => document.querySelectorAll('[data-sonner-toast]').length === 0, null, { timeout: 9000 })
    .catch(() => undefined)

const tab = (name) => page.getByRole('tab', { name, exact: true })
const libraryRows = () => page.locator('[data-testid="library-list"] a')
/** Where the tab list is on screen: at 0 it is pinned to the top. */
const tabListTop = () => page.evaluate(() => Math.round(document.querySelector('[role="tablist"]').getBoundingClientRect().top))
/** Library rows that show in full between the top of the screen and the bottom navigation, and where the first one starts. */
const rowsInView = () =>
  page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Main"]')
    const limit = nav ? nav.getBoundingClientRect().top : window.innerHeight
    const boxes = [...document.querySelectorAll('[data-testid="library-list"] a')].map((row) => row.getBoundingClientRect())
    return { first: boxes[0] ? Math.round(boxes[0].top) : null, whole: boxes.filter((box) => box.top >= 0 && box.bottom <= limit).length }
  })
const pickerRows = () => page.locator('[data-testid="picker-list"] button[aria-pressed]')
const heroTitle = () => page.locator('h2.heading').first()

// ── Flows of the demo pass ──────────────────────────────────────────────────

/** The lead card: whole on Routines, one line on the other two tabs; and the tab list, which pins. */
async function leadCard() {
  await open('/train')
  await tab('Routines').tap()
  await wait(900)
  const resting = await tabListTop()
  check('on Routines the lead card is whole', (await page.locator('[data-next-up="card"]').count()) === 1 && (await page.getByRole('button', { name: 'Start empty workout' }).isVisible()))

  await tab('Exercises').tap()
  await libraryRows().first().waitFor()
  await wait(900)
  const folded = await tabListTop()
  check('choosing Exercises folds it to a line and brings the tab list up', (await page.locator('[data-next-up="compact"]').count()) === 1 && folded < 200 && folded < resting - 200, `${resting} -> ${folded}`)
  check('the line keeps the lime start', await page.getByRole('button', { name: /^Start (Upper|Lower)/ }).evaluate((button) => getComputedStyle(button).backgroundColor === 'rgb(200, 255, 46)'))
  check('and drops the second start button', (await page.getByRole('button', { name: 'Start empty workout' }).count()) === 0)
  await shot('train-exercises-folded')
  await tab('Programs').tap()
  await wait(700)
  check('Programs keeps it folded', (await tabListTop()) === folded, String(await tabListTop()))
  await shot('train-programs-folded')

  // From the pinned tab list a tab opens at its top, with the list still pinned.
  await tab('Exercises').tap()
  await libraryRows().first().waitFor()
  await page.evaluate(() => (document.querySelector('.screen-body').scrollTop = 6000))
  await wait(500)
  check('the tab list pins once the screen is scrolled', (await tabListTop()) === 0)
  const panelTop = () => page.evaluate(() => Math.round(document.querySelector('[role="tabpanel"][data-state="active"]').getBoundingClientRect().top))
  await tab('Routines').tap()
  await wait(900)
  check('a tab chosen from the pinned list opens at its top, still pinned', (await tabListTop()) === 0 && (await panelTop()) >= 40 && (await panelTop()) <= 60, `tab list at ${await tabListTop()}, panel at ${await panelTop()}`)
  await shot('train-routines-from-pinned')
  await tab('Exercises').tap()
  await libraryRows().first().waitFor()
  await wait(900)
  const fromPinned = await rowsInView()
  check('and so does the library, with more of it in view', (await tabListTop()) === 0 && fromPinned.whole >= 8, JSON.stringify(fromPinned))
  await page.evaluate(() => (document.querySelector('.screen-body').scrollTop = 0))
  await tab('Routines').tap()
  await wait(900)
  check('back on Routines at the top, the whole card is there again', (await page.locator('[data-next-up="card"]').count()) === 1 && (await tabListTop()) === resting, String(await tabListTop()))
}

/** The four tiles at the head of a routine: is any value or label cut, and how many rows do they take? */
function routineTiles() {
  return page.evaluate(() => {
    const strip = document.querySelector('[data-routine-facts]')
    const card = strip.parentElement.getBoundingClientRect()
    const range = document.createRange()
    const right = (node) => {
      range.selectNodeContents(node)
      return range.getBoundingClientRect().right
    }
    const tiles = [...strip.querySelectorAll('[data-fact]')].map((tile) => {
      const box = tile.getBoundingClientRect()
      const value = tile.querySelector('dd')
      const label = tile.querySelector('dt')
      const edge = box.right - parseFloat(getComputedStyle(tile).paddingRight) + 0.5
      return {
        label: label.textContent,
        value: value.textContent,
        top: Math.round(box.top),
        cut: right(value) > edge || right(label) > edge || box.right > card.right + 0.5 || value.scrollWidth > value.clientWidth || label.scrollWidth > label.clientWidth,
      }
    })
    return { rows: new Set(tiles.map((tile) => tile.top)).size, cut: tiles.filter((tile) => tile.cut).map((tile) => tile.label), values: tiles.map((tile) => `${tile.label} ${tile.value}`).join(' | ') }
  })
}

/** Routines that stretch the header tiles and the card's meta line: the longest of everything, and one just done. */
async function longRoutines() {
  const ids = await app(async ({ routinesRepo, workoutsRepo, newId }) => {
    const set = () => ({ id: newId(), type: 'normal', repsMin: 8, repsMax: 12 })
    const entry = (exerciseId) => ({ id: newId(), exerciseId, sets: [set(), set(), set(), set()] })
    const pool = ['barbell-bench-press', 'barbell-bent-over-row', 'barbell-squat', 'barbell-overhead-press', 'barbell-deadlift', 'pull-up']
    const workouts = []
    const session = async (routineId, startedAt, minutes) => {
      const saved = await workoutsRepo.saveFinished({
        name: 'Past',
        startedAt,
        endedAt: startedAt + minutes * 60_000,
        routineId,
        exercises: [{ id: newId(), exerciseId: 'barbell-bench-press', sets: [{ id: newId(), type: 'normal', done: true, weightKg: 60, reps: 8 }] }],
      })
      workouts.push(saved.workout.id)
    }
    const now = Date.now()
    const day = 86_400_000
    // 24 exercises, 96 sets, hours of plan, last done in another year.
    const everything = await routinesRepo.create({ name: 'Everything', exercises: Array.from({ length: 24 }, (_, i) => entry(pool[i % pool.length])) })
    await session(everything.id, new Date(new Date().getFullYear() - 1, 8, 30, 7).getTime(), 200)
    // Usually well over 90 minutes, done 13 days ago.
    const long = await routinesRepo.create({ name: 'Long day', exercises: Array.from({ length: 12 }, (_, i) => entry(pool[i % pool.length])) })
    await session(long.id, now - 20 * day, 165)
    await session(long.id, now - 13 * day, 165)
    // Done within the hour.
    const fresh = await routinesRepo.create({ name: 'Just done', exercises: [entry(pool[0]), entry(pool[1])] })
    await session(fresh.id, now - 40 * 60_000, 30)
    const never = await routinesRepo.create({ name: 'Not yet', exercises: [entry(pool[0])] })
    return { routines: { everything: everything.id, long: long.id, fresh: fresh.id, never: never.id }, workouts }
  })

  // The header of a routine: nothing is cut, on this phone and on a narrower one.
  const upper = await app(async ({ routinesRepo }) => (await routinesRepo.list()).find((routine) => routine.name === 'Upper A')?.id)
  for (const [name, id] of Object.entries({ 'Upper A': upper, ...ids.routines })) {
    await open(`/train/routine/${id}`, 700)
    await page.locator('[data-routine-facts]').waitFor()
    for (const width of [VIEWPORT.width, 360]) {
      await page.setViewportSize({ width, height: VIEWPORT.height })
      await wait(350)
      const tiles = await routineTiles()
      check(`the header of ${name} cuts nothing at ${width} px`, tiles.cut.length === 0, `${tiles.values}; cut: ${tiles.cut.join(', ')}`)
      if (name === 'Upper A') check(`and is ${width === 360 ? 'two rows of two' : 'one row of four'} at ${width} px`, tiles.rows === (width === 360 ? 2 : 1), String(tiles.rows))
      if (name === 'fresh' && width === VIEWPORT.width) check('a routine done within the hour says Now, in full', /Last Now$/.test(tiles.values), tiles.values)
      if (name === 'everything' && width === VIEWPORT.width) {
        check('the longest values read in full', /Exercises 24 \| Sets 96 \| Time ≈ \d h( \d+ min)? \| Last 30 Sep \d{4}$/.test(tiles.values.replace(/(\d)(h|min|Sep)/g, '$1 $2')), tiles.values)
        await shot('routine-tiles-longest')
      }
      if (name === 'fresh') await shot(`routine-tiles-now-${width}`)
    }
    await page.setViewportSize(VIEWPORT)
    await wait(250)
  }

  // The meta line of a routine card: each part shows whole or not at all, and the count of exercises is the first to give way.
  for (const width of [VIEWPORT.width, 360]) {
    await page.setViewportSize({ width, height: VIEWPORT.height })
    await open('/train?tab=routines', 900)
    const lines = await page.evaluate(() =>
      [...document.querySelectorAll('[data-routine-meta]')].map((line) => {
        const box = line.getBoundingClientRect()
        // The parts are laid out from the end, so the last in the markup is the first on screen.
        const parts = [...line.querySelector('[aria-hidden]').children].reverse().map((part) => {
          const rect = part.getBoundingClientRect()
          const shown = rect.top < box.bottom - 1
          return { text: part.textContent, shown, cut: shown && (rect.right > box.right + 0.5 || rect.left < box.left - 0.5) }
        })
        const shown = parts.filter((part) => part.shown).map((part) => part.text).join('')
        return { said: line.querySelector('.sr-only').textContent, shown, dropped: parts.filter((part) => !part.shown).map((part) => part.text).join(''), cut: parts.some((part) => part.cut) }
      }),
    )
    check(`no part of a routine card's meta line is cut at ${width} px`, lines.length >= 8 && lines.every((line) => !line.cut && !/^ · | · $/.test(line.shown)), JSON.stringify(lines.filter((line) => line.cut || /^ · | · $/.test(line.shown))))
    check(`and what gives way at ${width} px is the count of exercises first, then the sets`, lines.every((line) => /^(|\d+ ex · (\d+ sets? · )?)$/.test(line.dropped)), JSON.stringify(lines.map((line) => line.dropped)))
    if (width === VIEWPORT.width) {
      const short = lines.filter((line) => /≈ \d+ min/.test(line.said))
      check('at this width a routine of up to 90 minutes shows every part', short.length >= 6 && short.every((line) => line.dropped === '' && line.shown === line.said), JSON.stringify(short.filter((line) => line.dropped !== '')))
      check('and a longer one still shows its sets, its length and when it was last done', lines.filter((line) => / h /.test(line.said)).every((line) => /^\d+ sets · ≈ \d h( \d+ min)? · /.test(line.shown)), JSON.stringify(lines.filter((line) => / h /.test(line.said))))
      check('a card writes when it was last done in the short form', lines.some((line) => / · Now$/.test(line.shown)) && lines.some((line) => / · \d+ d ago$/.test(line.shown)) && lines.every((line) => !/Yesterday|Just now/.test(line.said)), JSON.stringify(lines.map((line) => line.shown)))
      await page.evaluate(() => document.querySelector('a[aria-label="Open Everything"]')?.scrollIntoView({ block: 'center' }))
      await wait(300)
      await shot('train-long-routines')
    }
  }
  await page.setViewportSize(VIEWPORT)
  await wait(250)

  // Leave the data as it was found.
  await app(async ({ routinesRepo, workoutsRepo }, made) => {
    for (const id of made.workouts) await workoutsRepo.remove(id)
    for (const id of Object.values(made.routines)) await routinesRepo.remove(id)
  }, ids)
}

// ── Flows shared by both passes ─────────────────────────────────────────────

/** Browse, search, filter and sort the library on /train. */
async function browseLibrary() {
  await open('/train?tab=exercises')
  await libraryRows().first().waitFor()
  await wait(400)
  await shot('library')

  // A link to the tab lands on a list, not on the lead card: the card is one line, and the list starts under the tabs.
  check('a link to a tab is honoured and then dropped from the address', pathname() === '/train' && new URL(page.url()).search === '' && (await tab('Exercises').getAttribute('aria-selected')) === 'true')
  check('off the Routines tab the lead card is one line', (await page.locator('[data-next-up="compact"]').count()) === 1 && (await page.locator('[data-next-up="card"]').count()) === 0)
  const lineBox = await page.locator('[data-next-up="compact"]').boundingBox()
  check('and that line is no taller than a button row', lineBox !== null && lineBox.height <= 60, JSON.stringify(lineBox))
  const arrival = await rowsInView()
  check('the library shows six or more exercises on arrival', arrival.whole >= 6 && arrival.first !== null && arrival.first < 460, JSON.stringify(arrival))

  const countLabel = await page.locator('[data-testid="library-list"]').locator('xpath=preceding-sibling::div[1]').innerText()
  const total = Number((countLabel.match(/([\d,]+)\s+exercises/i)?.[1] ?? '0').replace(/,/g, ''))
  check('the library lists the whole catalogue', total >= 600, countLabel)
  const rendered = await libraryRows().count()
  check('the library list is virtualised', rendered > 5 && rendered < 60, `${rendered} rows in the DOM for ${total} exercises`)

  // Scrolling far down still shows rows: the window follows the scroll position.
  await page.evaluate(() => (document.querySelector('.screen-body').scrollTop = 12_000))
  await wait(500)
  const deepRows = await libraryRows().count()
  const firstVisible = await page.evaluate(() => {
    const viewportHeight = window.innerHeight
    return [...document.querySelectorAll('[data-testid="library-list"] a')].some((row) => {
      const box = row.getBoundingClientRect()
      return box.top >= 0 && box.bottom <= viewportHeight
    })
  })
  check('rows are drawn deep in the list', deepRows > 5 && firstVisible, `${deepRows} rows`)
  check('the tab list is pinned to the top once the screen is scrolled', (await tabListTop()) === 0, String(await tabListTop()))
  await shot('library-scrolled')

  // Opening an exercise and coming back finds the list where it was left.
  // (A row in the middle of the screen, so that tapping it does not scroll.)
  const middle = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid="library-list"] a')]
    return rows.findIndex((row) => row.getBoundingClientRect().top > 420)
  })
  const opened = (await libraryRows().nth(middle).innerText()).split('\n')[0]
  const leftAt = await page.evaluate(() => document.querySelector('.screen-body').scrollTop)
  await libraryRows().nth(middle).tap()
  await page.waitForURL('**/exercises/*')
  await wait(700)
  await page.getByRole('button', { name: 'Back' }).tap()
  await page.waitForURL('**/train')
  await libraryRows().first().waitFor()
  await wait(1200)
  const backAt = await page.evaluate(() => document.querySelector('.screen-body').scrollTop)
  const sameRow = await page.evaluate((name) => {
    const row = [...document.querySelectorAll('[data-testid="library-list"] a')].find((item) => item.textContent.startsWith(name))
    return row ? Math.round(row.getBoundingClientRect().top) : null
  }, opened)
  check('the library keeps its place across a visit to an exercise', Math.abs(backAt - leftAt) < 4 && sameRow !== null && sameRow > 400 && sameRow < 500, `${leftAt} -> ${backAt}, row at ${sameRow}`)
  await page.evaluate(() => (document.querySelector('.screen-body').scrollTop = 0))
  await wait(300)

  // Search forgives a typo and narrows by words.
  await page.getByLabel('Search exercises').fill('bemch press')
  await wait(450)
  const typoFirst = await libraryRows().first().innerText()
  check('search forgives a typo', /bench press/i.test(typoFirst), typoFirst.split('\n')[0])
  await page.getByLabel('Search exercises').fill('cable chest')
  await wait(450)
  const cableRows = await libraryRows().allInnerTexts()
  check('search narrows by muscle and equipment words', cableRows.length > 0 && cableRows.every((text) => /cable/i.test(text)), `${cableRows.length} results`)
  await shot('library-search')
  await page.getByRole('button', { name: 'Clear search' }).tap()
  await wait(300)

  // Filter chips: legs on a barbell.
  await page.getByRole('button', { name: 'Legs', exact: true }).tap()
  await page.getByRole('button', { name: 'Barbell', exact: true }).tap()
  await wait(450)
  const filtered = await libraryRows().allInnerTexts()
  check(
    'filter chips combine muscle group and equipment',
    filtered.length > 0 && filtered.every((text) => /barbell/i.test(text) && /(quads|hamstrings|glutes|calves|adductors|abductors)/i.test(text)),
    `${filtered.length} rows`,
  )
  await shot('library-filtered')
  await page.getByRole('button', { name: 'Legs', exact: true }).tap()
  await page.getByRole('button', { name: 'Barbell', exact: true }).tap()

  // Sort A to Z puts letter headers in.
  await page.getByRole('radio', { name: 'A–Z' }).tap()
  await wait(450)
  const names = (await libraryRows().allInnerTexts()).map((text) => text.split('\n')[0])
  const sorted = [...names].sort((a, b) => a.localeCompare(b))
  check('A–Z sorts by name', names.length > 5 && names.join('|') === sorted.join('|'), names.slice(0, 3).join(', '))
  await shot('library-az')
  await page.getByRole('radio', { name: 'Recent' }).tap()
  await wait(450)
  await shot('library-recent')
  await page.getByRole('radio', { name: 'Popular' }).tap()
  await wait(300)
}

/** Open an exercise with two stills and walk its tabs. */
async function exerciseScreen({ hasHistory }) {
  await open('/train?tab=exercises')
  await page.getByLabel('Search exercises').fill('bench press barbell')
  await wait(450)
  await libraryRows().first().tap()
  await page.waitForURL('**/exercises/barbell-bench-press')
  await wait(1400)
  check('an exercise opens from the library', pathname() === '/exercises/barbell-bench-press')
  // The same heading as on its page in Stats: the library's full name under its primary muscle and equipment.
  const heading = (await page.locator('.screen-header').innerText()).replace(/\s*\n\s*/g, ' | ')
  check('the exercise is headed by its full name under muscle and equipment', /^Chest · Barbell \| Bench Press \(Barbell\)$/i.test(heading), heading)

  // The two stills cross-fade in a loop.
  const stills = page.locator('button[aria-label*="start and end position"] img')
  check('the exercise shows two stills', (await stills.count()) === 2)
  const opacities = () => stills.evaluateAll((nodes) => nodes.map((node) => Number(getComputedStyle(node).opacity) > 0.5))
  const before = await opacities()
  await shot('exercise-about')
  await wait(2400)
  const after = await opacities()
  check('the stills alternate', before.join() !== after.join(), `${before} -> ${after}`)
  await shotFull('exercise-about-full')

  // A pinned note.
  await page.getByRole('button', { name: /Pinned note/ }).tap()
  await wait(600)
  await page.getByLabel('Note', { exact: true }).fill('Elbows tucked. Pause on the chest.')
  await shot('exercise-note-sheet')
  await page.getByRole('button', { name: 'Save note' }).tap()
  await wait(700)
  check('the pinned note is saved', await page.getByText('Elbows tucked. Pause on the chest.').isVisible())

  // Per-exercise defaults: rest 3:00 and a 1.25 kg step.
  await page.getByRole('button', { name: /Rest between sets/ }).tap()
  await wait(600)
  await page.getByRole('button', { name: '3:00', exact: true }).tap()
  await wait(300)
  await shot('exercise-rest-sheet')
  await page.getByRole('button', { name: 'Done' }).tap()
  await wait(600)
  await page.getByRole('button', { name: /Weight step/ }).tap()
  await wait(600)
  await page.getByRole('button', { name: '1.25 kg', exact: true }).tap()
  await wait(300)
  await shot('exercise-step-sheet')
  await page.getByRole('button', { name: 'Done' }).tap()
  await wait(600)
  const defaults = await app(async ({ exercisesRepo }) => exercisesRepo.getMeta('barbell-bench-press'))
  check('the exercise keeps its own rest and weight step', defaults?.restSec === 180 && defaults?.incrementKg === 1.25, JSON.stringify(defaults))

  await tab('History').tap()
  await wait(900)
  check('the tab is kept in the address', page.url().endsWith('?tab=history'))
  const sessions = await page.locator('a[href^="/history/"]').count()
  check(hasHistory ? 'history lists past workouts' : 'history is empty without workouts', hasHistory ? sessions > 3 : sessions === 0, `${sessions} workouts`)
  await shot('exercise-history')

  await tab('Charts').tap()
  await wait(1500)
  const charts = await page.locator('[role="tabpanel"] svg').count()
  check(hasHistory ? 'charts are drawn' : 'charts are empty without workouts', hasHistory ? charts >= 3 : await page.getByText('No workouts to chart').isVisible())
  await shotFull('exercise-charts')
  if (hasHistory) {
    const ranges = (await page.getByRole('radiogroup', { name: 'Chart range' }).getByRole('radio').allInnerTexts()).join(' · ')
    check('the charts offer the same ranges as Stats', /^12W · 6M · 1Y · ALL$/i.test(ranges), ranges)
    const strokes = await page.locator('[role="tabpanel"] [aria-label$="per workout"]').evaluateAll((charts) =>
      charts.map((chart) => [...chart.querySelectorAll('svg path')].map((path) => getComputedStyle(path).stroke).filter((stroke) => stroke !== 'none')),
    )
    const lime = (list) => list.includes('rgb(200, 255, 46)')
    check('the first chart is lime and the others are not', strokes.length >= 3 && lime(strokes[0]) && strokes.slice(1).every((list) => !lime(list)), JSON.stringify(strokes.map((list) => [...new Set(list)])))
    const plateau = page.locator('[role="tabpanel"] span.uppercase', { hasText: /^Plateau$/i })
    if ((await plateau.count()) > 0) check('a plateau pill is amber', (await plateau.first().evaluate((pill) => getComputedStyle(pill).color)) === 'rgb(255, 181, 71)')
    await page.getByRole('radio', { name: 'All' }).tap()
    await wait(1200)
    await shot('exercise-charts-all')
  }

  await tab('Records').tap()
  await wait(900)
  if (hasHistory) {
    check('records show the rep-max table', (await page.locator('table tbody tr').count()) === 12)
    check('the strength level is labelled an estimate', await page.getByText('Estimate', { exact: true }).first().isVisible())
  } else {
    check('records are empty without workouts', await page.getByText('No records yet').isVisible())
  }
  await shotFull('exercise-records')

  // An exercise without stills shows the body map instead.
  await open('/exercises/cable-triceps-rope-pushdown')
  check('an exercise without media shows the body map', (await page.locator('img').count()) === 0 && (await page.getByRole('group', { name: /Muscles worked/ }).isVisible()))
  await shot('exercise-no-media')
}

/** Create a custom exercise from the library. */
async function customExercise(name) {
  await open('/train?tab=exercises')
  await page.getByRole('button', { name: 'New exercise' }).tap()
  await wait(700)
  await page.getByRole('button', { name: 'Create exercise' }).tap()
  await wait(300)
  check('the form asks for what is missing', await page.getByText('Give the exercise a name.').isVisible())
  await page.getByLabel('Name').fill(name)
  await page.getByRole('button', { name: 'Equipment', exact: true }).tap()
  await wait(700)
  await page.getByRole('option', { name: 'Kettlebell' }).tap()
  await wait(600)
  await page.getByLabel('Primary muscles').tap()
  await wait(700)
  await page.getByRole('checkbox', { name: 'Glutes' }).tap()
  await page.getByRole('checkbox', { name: 'Hamstrings' }).tap()
  await page.getByRole('button', { name: 'Done' }).tap()
  await wait(600)
  await page.getByLabel('Secondary muscles').tap()
  await wait(700)
  await page.getByRole('checkbox', { name: 'Lower back' }).tap()
  await page.getByRole('button', { name: 'Done' }).tap()
  await wait(600)
  await shot('custom-exercise-form')
  await page.getByRole('button', { name: 'Create exercise' }).tap()
  await page.waitForURL('**/exercises/custom_*')
  await wait(1000)
  check('a custom exercise is created and opened', pathname().startsWith('/exercises/custom_') && (await page.getByRole('heading', { name }).isVisible()))
  await shot('custom-exercise')
}

/** Build a routine with the picker, edit sets and progression, save and start it. */
async function buildRoutine(name, { customName }) {
  await open('/train')
  await tab('Routines').tap()
  await wait(400)
  await page.getByRole('button', { name: 'Routine', exact: true }).tap()
  await page.waitForURL('**/train/routine/new/edit')
  await wait(700)
  await shot('editor-empty')

  // Saving without a name is refused.
  await page.getByRole('button', { name: 'Save' }).tap()
  await wait(300)
  check('a routine needs a name', await page.getByText('Give the routine a name.').isVisible())
  await page.getByLabel('Name').fill(name)

  // The picker: search, filter, multi-select in order, a custom exercise created inside it.
  await page.getByRole('button', { name: 'Add exercises' }).first().tap()
  await pickerRows().first().waitFor()
  await wait(500)
  await shot('picker')
  const pickerRendered = await pickerRows().count()
  check('the picker list is virtualised', pickerRendered > 5 && pickerRendered < 60, `${pickerRendered} rows`)

  await page.getByLabel('Search exercises').fill('bench press barbell')
  await wait(400)
  await pickerRows().first().tap()
  await page.getByLabel('Search exercises').fill('')
  await wait(300)
  await page.getByRole('dialog').getByRole('button', { name: 'Back', exact: true }).tap()
  await page.getByRole('dialog').getByRole('button', { name: 'Cable', exact: true }).tap()
  await wait(400)
  await shot('picker-filtered')
  await pickerRows().nth(0).tap()
  await pickerRows().nth(1).tap()
  await wait(300)
  // The count on the button is a rolling number, which has no plain text; the chip beside the filters carries the same count.
  const chosen = async () => (await page.getByRole('dialog').getByRole('button', { name: /^Selected/ }).innerText()).replace(/\s+/g, ' ')
  check('the picker counts what is chosen', (await chosen()) === 'Selected 3' && (await page.getByTestId('picker-add').isVisible()), await chosen())
  await shot('picker-selected')

  // Inline creation: the new exercise comes back chosen.
  await page.getByRole('dialog').getByRole('button', { name: 'New', exact: true }).tap()
  await wait(500)
  await page.getByLabel('Name').last().fill(customName)
  await page.getByRole('button', { name: 'Equipment', exact: true }).tap()
  await wait(700)
  await page.getByRole('option', { name: 'Dumbbell' }).tap()
  await wait(600)
  await page.getByLabel('Primary muscles').tap()
  await wait(700)
  await page.getByRole('checkbox', { name: 'Forearms' }).tap()
  await page.getByRole('button', { name: 'Done' }).tap()
  await wait(600)
  await shot('picker-create')
  await page.getByRole('button', { name: 'Create exercise' }).tap()
  await wait(900)
  check('an exercise created in the picker comes back chosen', (await chosen()) === 'Selected 4', await chosen())
  await shot('picker-created')
  await page.getByTestId('picker-add').tap()
  await wait(800)

  const cards = page.getByTestId('editor-exercise')
  check('the picked exercises are in the routine, in order', (await cards.count()) === 4 && /Bench Press \(Barbell\)/.test(await cards.first().innerText()), `${await cards.count()} cards`)
  await toastsGone()
  await shot('editor-filled')

  // First exercise: the per-exercise defaults arrived with it.
  await cards.first().tap()
  await wait(700)
  const detailsText = await page.getByTestId('editor-details').first().innerText()
  check('the exercise brought its own rest', /Rest\s*3:00/.test(detailsText.replace(/\n/g, ' ')), detailsText.slice(0, 80))
  check('the exercise brought its own weight step', /add 1\.25 kg/.test(detailsText))

  // Sets: one more working set, a wider rep range on all of them, a target weight and RPE.
  await page.getByRole('button', { name: 'Increase Working sets' }).tap()
  await wait(300)
  await page.getByRole('button', { name: /^Edit set 1,/ }).tap()
  await wait(700)
  await page.getByRole('button', { name: 'Increase Highest reps' }).tap()
  await page.getByRole('button', { name: 'Increase Highest reps' }).tap()
  await page.getByRole('switch', { name: 'Set a target weight' }).tap()
  await page.getByRole('switch', { name: 'Set a target RPE' }).tap()
  await wait(400)
  await shot('editor-set-sheet')
  // Typing the weight on the keypad, over the sheet.
  await page.getByRole('button', { name: /^Target weight: .* Edit$/ }).tap()
  await wait(700)
  for (const key of ['6', '2', 'Decimal point', '5']) await page.getByRole('button', { name: key, exact: true }).tap()
  await shot('editor-number-pad')
  await page.getByRole('button', { name: 'Done' }).last().tap()
  await wait(600)
  check('the keypad sets the target weight', /62\.5/.test(await page.getByRole('button', { name: /^Target weight: .* Edit$/ }).innerText()))
  await page.getByRole('button', { name: 'Done' }).tap()
  await wait(600)
  const table = await page.getByTestId('planned-sets').first().innerText()
  check('a set edit reaches every working set', (table.match(/6–12/g) ?? []).length === 4, table.replace(/\n/g, ' '))

  // Progression: linear with a 5 kg step, explained and previewed.
  await page.getByRole('button', { name: /^Progression/ }).tap()
  await wait(700)
  await page.getByRole('radio', { name: 'Linear' }).tap()
  await wait(300)
  await page.getByRole('dialog').getByRole('button', { name: '5', exact: true }).tap()
  await wait(400)
  const sheetText = await page.getByRole('dialog').innerText()
  check('the rule is explained in one line', /Add 5 kg after every workout where each set reaches 6\./.test(sheetText))
  check('the next workout is previewed', /Next workout/i.test(sheetText))
  await shot('editor-progression-sheet')
  await page.getByRole('dialog').locator('.scroll-y').evaluate((node) => (node.scrollTop = node.scrollHeight))
  await wait(300)
  await shot('editor-progression-preview')
  await page.getByRole('button', { name: 'Done' }).tap()
  await wait(600)

  // Rest and superset.
  await page.getByRole('button', { name: /^Rest/ }).tap()
  await wait(700)
  await page.getByRole('button', { name: '2:30', exact: true }).tap()
  await shot('editor-rest-sheet')
  await page.getByRole('button', { name: 'Done' }).tap()
  await wait(600)
  await cards.first().tap() // collapse
  await wait(500)
  await cards.nth(1).tap()
  await wait(700)
  await page.getByTestId('editor-details').nth(1).getByRole('button', { name: /^Superset/ }).tap()
  await wait(700)
  await page.getByRole('checkbox').nth(1).tap()
  await wait(300)
  await shot('editor-superset-sheet')
  await page.getByRole('button', { name: 'Done' }).tap()
  await wait(600)
  check('two exercises are paired as a superset', (await page.getByText('Superset A').count()) === 2)
  await shotFull('editor-expanded')

  // Reorder: drag the last card's grip up past the one above it.
  await cards.nth(1).tap() // collapse
  await wait(500)
  const orderBefore = await cards.allInnerTexts()
  const grip = page.getByRole('button', { name: 'Reorder' }).last()
  const gripBox = await grip.boundingBox()
  await drag(gripBox.x + gripBox.width / 2, gripBox.y + gripBox.height / 2, gripBox.x + gripBox.width / 2, gripBox.y - 70)
  await wait(600)
  const orderAfter = await cards.allInnerTexts()
  check('dragging the grip reorders exercises', orderBefore.join('|') !== orderAfter.join('|') && orderBefore[3] === orderAfter[2])

  // Remove one, with undo.
  await cards.last().tap()
  await wait(600)
  await page.getByTestId('editor-details').last().getByRole('button', { name: 'Remove from routine' }).tap()
  await wait(500)
  check('an exercise can be removed', (await cards.count()) === 3)
  await page.locator('[data-sonner-toast]').getByRole('button', { name: 'Undo' }).tap()
  await wait(500)
  check('and brought back', (await cards.count()) === 4)

  // Leaving with unsaved changes asks first.
  await page.getByRole('button', { name: 'Back' }).tap()
  await wait(600)
  check('leaving an unsaved routine asks first', await page.getByText('Discard your changes?').isVisible())
  await shot('editor-discard-confirm')
  await page.getByRole('button', { name: 'Keep editing' }).tap()
  await wait(400)
  check('and keeps the edit when asked to', pathname() === '/train/routine/new/edit' && (await cards.count()) === 4)

  await page.getByRole('button', { name: 'Save' }).tap()
  await page.waitForURL(/\/train\/routine\/(?!new)[^/]+$/)
  await wait(1500)
  check('saving opens the routine', await page.getByRole('heading', { name }).isVisible())
  await toastsGone()
  await shot('routine')
  await shotFull('routine-full')

  const stored = await app(async ({ routinesRepo }, routineName) => (await routinesRepo.list()).find((routine) => routine.name === routineName), name)
  const bench = stored?.exercises.find((entry) => entry.exerciseId === 'barbell-bench-press')
  check('the routine is stored with its edits', stored?.exercises.length === 4 && bench?.sets.length === 4 && bench?.restSec === 150 && bench?.progression?.kind === 'linear' && bench?.progression?.incrementKg === 5, JSON.stringify(bench?.progression))
  check('the first working set carries its targets', bench?.sets[0]?.repsMin === 6 && bench?.sets[0]?.repsMax === 12 && bench?.sets[0]?.targetRpe === 8 && bench?.sets[0]?.targetWeightKg === 62.5, JSON.stringify(bench?.sets[0]))

  // Start it.
  await page.getByRole('button', { name: /^Start/ }).tap()
  await page.waitForURL('**/workout', { timeout: 30_000 })
  await wait(1200)
  const active = await app(async ({ useActiveWorkout }) => {
    const workout = useActiveWorkout.getState().workout
    return workout ? { name: workout.name, exercises: workout.exercises.length, routineId: workout.routineId } : null
  })
  check('starting the routine lands on /workout with it loaded', pathname() === '/workout' && active?.name === name && active?.exercises === 4, JSON.stringify(active))
  await shot('workout-started')

  // The Train tab now offers to resume, and asks before replacing.
  await open('/train')
  check('the lead card offers to resume the workout', await page.getByRole('button', { name: 'Resume workout' }).isVisible())
  await shot('train-in-progress')
  await page.getByRole('button', { name: /^Start /, exact: false }).first().tap()
  await wait(600)
  check('starting another workout asks first', await page.getByText('Replace the workout in progress?').isVisible())
  await shot('train-replace-confirm')
  await page.getByRole('button', { name: 'Keep it' }).tap()
  await wait(400)
  await app(async ({ useActiveWorkout }) => useActiveWorkout.getState().discard())
  await wait(300)
  return stored?.id
}

/** Routine actions on the Routines tab: duplicate, move, reorder, delete. */
async function routineActions(name, reorder) {
  await open('/train')
  await tab('Routines').tap()
  await wait(500)

  await page.getByRole('button', { name: `Actions for ${name}` }).tap()
  await wait(600)
  await shot('routine-actions-sheet')
  await page.getByRole('menuitem', { name: 'Duplicate' }).tap()
  await wait(900)
  check('a routine is duplicated', await page.getByRole('heading', { name: `${name} copy` }).isVisible())

  // Move the copy into a new folder.
  await page.getByRole('button', { name: `Actions for ${name} copy` }).tap()
  await wait(600)
  await page.getByRole('menuitem', { name: 'Move to folder' }).tap()
  await wait(700)
  await page.getByRole('option', { name: 'New folder' }).tap()
  await wait(400)
  await page.getByLabel('New folder').fill('Travel')
  await shot('routine-move-sheet')
  await page.getByRole('button', { name: 'Move', exact: true }).tap()
  await wait(900)
  const folder = page.getByRole('region', { name: 'Travel' })
  check('the routine moves into a new folder', (await folder.getByRole('heading', { name: `${name} copy` }).count()) === 1)

  // Collapse and expand the folder.
  await folder.getByRole('button', { name: /Travel/ }).first().tap()
  await wait(600)
  check('a folder collapses', (await folder.getByRole('button', { name: /Travel/ }).first().getAttribute('aria-expanded')) === 'false')
  await folder.getByRole('button', { name: /Travel/ }).first().tap()
  await wait(600)

  // Reorder sheet.
  await toastsGone()
  await page.getByRole('button', { name: 'Reorder routines and folders' }).tap()
  await wait(700)
  await shot('routine-reorder-sheet')
  if (reorder) {
    // Drag the first routine of the folder below the second; the order is saved as it changes.
    const sheet = page.getByRole('dialog')
    const group = sheet.locator('section', { hasText: reorder.folder })
    const firstGrip = group.getByRole('button', { name: 'Reorder' }).first()
    const box = await firstGrip.boundingBox()
    await drag(box.x + box.width / 2, box.y + box.height / 2, box.x + box.width / 2, box.y + box.height / 2 + 70)
    await wait(700)
    const order = await app(async ({ routinesRepo, foldersRepo }, folderName) => {
      const folder = (await foldersRepo.list()).find((item) => item.name === folderName)
      return (await routinesRepo.list()).filter((routine) => routine.folderId === folder?.id).map((routine) => routine.name)
    }, reorder.folder)
    check('dragging in the reorder sheet saves the new order', order[0] === reorder.second && order[1] === reorder.first, order.join(', '))
    check('and the sheet stays open while dragging', await sheet.isVisible())
    await shot('routine-reordered')
  }
  await dismiss()

  // Delete the copy, then undo.
  await page.getByRole('button', { name: `Actions for ${name} copy` }).tap()
  await wait(600)
  await page.getByRole('menuitem', { name: 'Delete' }).tap()
  await wait(700)
  check('a routine is deleted', (await page.getByRole('heading', { name: `${name} copy` }).count()) === 0)
  await page.locator('[data-sonner-toast]').getByRole('button', { name: 'Undo' }).tap()
  await wait(700)
  check('and restored by undo', (await page.getByRole('heading', { name: `${name} copy` }).count()) === 1)
  await shotFull('train-routines-organised')
}

/** Add a built-in program and see it become the next thing to do. */
async function addProgram({ switching }) {
  await open('/train?tab=programs')
  await wait(400)
  await shotFull('train-programs')
  check('the built-in programs are listed', (await page.locator('a[href^="/train/program/"]').count()) >= 4)
  // Names are set in capitals here: the sign in "5 × 5" has to survive that.
  const fives = page.locator('a[href="/train/program/strength-5x5"] h3')
  check('a program name keeps its multiplication sign in capitals', (await fives.textContent()) === '5 × 5 Strength' && (await fives.innerText()) === '5 × 5 STRENGTH', await fives.innerText())
  await page.locator('a[href="/train/program/full-body-3"]').tap()
  await page.waitForURL('**/train/program/full-body-3')
  await wait(1000)
  await shotFull('program-template')
  check('the program shows who it suits and its schedule', (await page.getByText('Who it suits').isVisible()) && (await page.getByRole('table', { name: 'Program schedule' }).isVisible()))

  await page.getByRole('button', { name: 'Add program' }).tap()
  if (switching) {
    await wait(600)
    check('switching programs asks first', await page.getByText(/^Switch from /).isVisible())
    await shot('program-switch-confirm')
    await page.getByRole('button', { name: 'Switch' }).tap()
  }
  await page.getByRole('button', { name: 'Start Full Body A' }).waitFor()
  await wait(900)
  check('the added program is active', await page.getByText('Active', { exact: true }).isVisible())
  await shotFull('program-active')

  const state = await app(async ({ programsRepo, routinesRepo, foldersRepo }) => {
    const active = await programsRepo.getActive()
    const folders = await foldersRepo.list()
    const folder = folders.find((item) => item.name.startsWith('Full Body'))
    const routines = (await routinesRepo.list()).filter((routine) => routine.programId === active?.programId)
    return { active: Boolean(active), inFolder: routines.length === 3 && routines.every((routine) => routine.folderId === folder?.id) }
  })
  check('its routines are gathered in a folder and it is running', state.active && state.inFolder, JSON.stringify(state))

  await open('/train')
  await wait(400)
  check('the lead card suggests the first day of the program', /Full Body A/i.test(await heroTitle().innerText()))
  await tab('Routines').tap()
  await wait(400)
  await shot('train-program-next-up')

  // Start the program day.
  await page.getByRole('button', { name: 'Start Full Body A' }).first().tap()
  await page.waitForURL('**/workout', { timeout: 30_000 })
  await wait(800)
  const program = await app(async ({ useActiveWorkout }) => useActiveWorkout.getState().workout?.program ?? null)
  check('the program day starts as a program session', pathname() === '/workout' && program?.weekIndex === 0 && program?.dayIndex === 0)
  await app(async ({ useActiveWorkout }) => useActiveWorkout.getState().discard())
}

/** The smaller actions: folders, an existing routine edited, a custom exercise changed and removed, a program stopped. */
async function housekeeping() {
  // Folders: create, rename, delete.
  await open('/train')
  await tab('Routines').tap()
  await wait(400)
  await page.getByRole('button', { name: 'Folder', exact: true }).tap()
  await wait(600)
  await page.getByLabel('Folder name').fill('Deload')
  await shot('folder-new-sheet')
  await page.getByRole('button', { name: 'Create folder' }).tap()
  await wait(800)
  const folder = page.getByRole('region', { name: 'Deload' })
  check('a folder is created, empty', (await folder.count()) === 1 && (await folder.getByText('No routines in this folder.').isVisible()))
  await page.getByRole('button', { name: 'Actions for the folder Deload' }).tap()
  await wait(600)
  await shot('folder-actions-sheet')
  await page.getByRole('menuitem', { name: 'Rename' }).tap()
  await wait(700)
  await page.getByLabel('Folder name').fill('Easy weeks')
  await page.getByRole('button', { name: 'Save name' }).tap()
  await wait(800)
  check('a folder is renamed', (await page.getByRole('region', { name: 'Easy weeks' }).count()) === 1)
  await page.getByRole('button', { name: 'Actions for the folder Easy weeks' }).tap()
  await wait(600)
  await page.getByRole('menuitem', { name: 'Delete folder' }).tap()
  await wait(600)
  await page.getByRole('button', { name: 'Delete folder' }).tap()
  await wait(800)
  check('a folder is deleted', (await page.getByRole('region', { name: 'Easy weeks' }).count()) === 0)

  // An existing routine: change its name and a set count, save, and see the routine screen follow.
  await page.getByRole('region', { name: 'Extras' }).getByRole('link', { name: 'Open Arms and abs' }).tap()
  await page.waitForURL(/\/train\/routine\/[^/]+$/)
  await wait(900)
  await page.getByRole('link', { name: 'Edit routine' }).tap()
  await page.waitForURL('**/edit')
  await wait(700)
  await page.getByLabel('Name').fill('Arms, quickly')
  await page.getByTestId('editor-exercise').first().tap()
  await wait(600)
  await page.getByRole('button', { name: 'Decrease Working sets' }).tap()
  await wait(300)
  await page.getByRole('button', { name: 'Save' }).tap()
  await page.waitForURL(/\/train\/routine\/[^/]+$/)
  await wait(1200)
  check('an edited routine goes back to its screen with the changes', (await page.getByRole('heading', { name: 'Arms, quickly' }).isVisible()) && (await page.getByText(/2 × 10–12/).first().isVisible()))

  // From the routine screen: duplicate (which opens the copy), then delete the copy.
  await page.getByRole('button', { name: 'More actions' }).tap()
  await wait(600)
  await page.getByRole('menuitem', { name: 'Duplicate' }).tap()
  await wait(1200)
  check('duplicating from the routine opens the copy', await page.getByRole('heading', { name: 'Arms, quickly copy' }).isVisible())
  await page.getByRole('button', { name: 'More actions' }).tap()
  await wait(600)
  await page.getByRole('menuitem', { name: 'Delete' }).tap()
  await page.waitForURL('**/train')
  await wait(800)
  check('deleting from the routine returns to Train', pathname() === '/train' && (await page.getByRole('heading', { name: 'Arms, quickly copy' }).count()) === 0)
  await toastsGone()

  // A custom exercise: favourite, edit, hide and show, delete.
  const customId = await app(async ({ exercisesRepo }) => (await exercisesRepo.listCustom()).find((exercise) => exercise.name === 'Kettlebell Hike Pass')?.id)
  await open(`/exercises/${customId}`)
  await page.getByRole('button', { name: 'Add to favourites' }).tap()
  await wait(500)
  check('an exercise is marked as a favourite', (await page.getByRole('button', { name: 'Remove from favourites' }).count()) === 1)
  await page.getByRole('button', { name: 'More actions' }).tap()
  await wait(600)
  await shot('exercise-actions-sheet')
  await page.getByRole('menuitem', { name: 'Edit exercise' }).tap()
  await wait(700)
  await page.getByLabel('Name').fill('Kettlebell Hike')
  await shot('exercise-edit-sheet')
  await page.getByRole('button', { name: 'Save changes' }).tap()
  await wait(900)
  check('a custom exercise is renamed', await page.getByRole('heading', { name: 'Kettlebell Hike', exact: true }).isVisible())
  await toastsGone()
  await page.getByRole('button', { name: 'More actions' }).tap()
  await wait(600)
  await page.getByRole('menuitem', { name: 'Hide from the library' }).tap()
  await wait(700)
  const hidden = await app(async ({ exercisesRepo }, id) => (await exercisesRepo.getMeta(id))?.hidden, customId)
  check('an exercise is hidden', hidden === true)
  await page.locator('[data-sonner-toast]').getByRole('button', { name: 'Undo' }).tap()
  await wait(600)
  const shown = await app(async ({ exercisesRepo }, id) => (await exercisesRepo.getMeta(id))?.hidden, customId)
  check('and shown again by undo', shown === false)
  await toastsGone()
  await page.getByRole('button', { name: 'More actions' }).tap()
  await wait(600)
  await page.getByRole('menuitem', { name: 'Delete exercise' }).tap()
  await wait(600)
  await page.getByRole('button', { name: 'Delete', exact: true }).tap()
  await page.waitForURL('**/train')
  await wait(800)
  const gone = await app(async ({ exercisesRepo }, id) => !(await exercisesRepo.listCustom()).some((exercise) => exercise.id === id), customId)
  check('an unused custom exercise is deleted', gone)

  // Favourites get their own filter chip once there is one.
  await app(async ({ exercisesRepo }) => exercisesRepo.setFavorite('barbell-squat', true))
  await open('/train?tab=exercises')
  await page.getByRole('button', { name: 'Favourites' }).tap()
  await wait(500)
  const favourites = await libraryRows().allInnerTexts()
  check('the favourites chip narrows the library', favourites.length > 0 && favourites.length < 20 && favourites.some((text) => text.startsWith('Squat (Barbell)')), `${favourites.length} rows`)
  await page.getByRole('button', { name: 'Favourites' }).tap()

  // The running program: skip a session, stop it, start it again, remove it keeping its routines.
  const programId = await app(async ({ programsRepo }) => (await programsRepo.getActive())?.programId)
  await open(`/train/program/${programId}`)
  const before = await app(async ({ programsRepo }) => (await programsRepo.getActive())?.dayIndex)
  await page.getByRole('button', { name: 'More actions' }).tap()
  await wait(600)
  await page.getByRole('menuitem', { name: 'Skip this workout' }).tap()
  await wait(800)
  const after = await app(async ({ programsRepo }) => (await programsRepo.getActive())?.dayIndex)
  check('a program workout is skipped', after !== before, `${before} -> ${after}`)
  await toastsGone()
  await page.getByRole('button', { name: 'More actions' }).tap()
  await wait(600)
  await page.getByRole('menuitem', { name: 'Stop the program' }).tap()
  await wait(800)
  check('a program is stopped but kept', (await page.getByRole('button', { name: 'Make it the active program' }).isVisible()) && (await page.getByText('Added', { exact: true }).isVisible()))
  await toastsGone()
  await shot('program-added-not-running')
  await page.getByRole('button', { name: 'Make it the active program' }).tap()
  await wait(900)
  check('and made active again', await page.getByText('Active', { exact: true }).isVisible())
  await toastsGone()
  await page.getByRole('button', { name: 'More actions' }).tap()
  await wait(600)
  await page.getByRole('menuitem', { name: 'Remove, keep its routines' }).tap()
  await wait(600)
  await page.getByRole('button', { name: 'Remove', exact: true }).tap()
  await wait(1000)
  const left = await app(async ({ programsRepo, routinesRepo }, id) => ({
    program: Boolean(await programsRepo.get(id)),
    running: Boolean(await programsRepo.getActive()),
    routines: (await routinesRepo.list()).filter((routine) => routine.name.startsWith('Full Body')).length,
  }), programId)
  check('a program is removed and its routines kept', !left.program && !left.running && left.routines === 3, JSON.stringify(left))
  check('the template is still on show, ready to add again', await page.getByRole('button', { name: 'Add program' }).isVisible())
}

// ── Pass 1: demo data ───────────────────────────────────────────────────────

if (!ONLY || ONLY === 'demo') {
  prefix = 'demo-'
  await seed('demo')

  await open('/train')
  await tab('Routines').tap()
  await wait(500)
  check('the lead card suggests the next program day', /upper|lower/i.test(await heroTitle().innerText()), await heroTitle().innerText())
  check('folders and routines are listed', (await page.getByRole('region').count()) >= 2 && (await page.getByRole('link', { name: /^Open / }).count()) >= 6)
  await shot('train')
  await shotFull('train-routines')

  // One estimate of a routine's length, written one way, wherever it shows.
  const estimateIn = (text) => text.match(/≈ (\d+) min/)?.[1]
  const heroName = (await heroTitle().textContent()).trim()
  const heroEstimate = estimateIn(await page.locator('[data-next-up="card"]').innerText())
  const cardEstimate = estimateIn(await page.locator(`div:has(> a[aria-label="Open ${heroName}"]) [data-routine-meta]`).innerText())
  check('the lead card and the routine card give the same estimate, as ≈ N min', heroEstimate !== undefined && heroEstimate === cardEstimate, `${heroName}: ${heroEstimate} and ${cardEstimate}`)

  // A routine of the demo program.
  await page.getByRole('region', { name: 'Upper / Lower' }).getByRole('link', { name: `Open ${heroName}` }).tap()
  await page.waitForURL(/\/train\/routine\/[^/]+$/)
  await wait(1500)
  check('a routine shows its exercises with next-workout targets', (await page.locator('a[href^="/exercises/"]').count()) >= 6 && (await page.getByText(/^(Add weight|Add reps|Repeat|Deload)$/i).count()) >= 5)
  check('and its recent workouts', (await page.locator('a[href^="/history/"]').count()) >= 3)
  const screenEstimate = (await page.locator('[data-estimate]').textContent()).replace(/\D/g, '')
  check('the routine screen gives that estimate too', screenEstimate === heroEstimate && /^Usually/i.test(await page.locator('[data-fact="Usually"]').innerText()), `${screenEstimate} and ${heroEstimate}`)
  // Deload is the word, and a record is lime.
  const pills = await page.locator('a[href^="/history/"] span.uppercase').evaluateAll((nodes) => nodes.map((pill) => ({ text: pill.textContent.trim(), colour: getComputedStyle(pill).color, record: pill.querySelector('svg') !== null })))
  check('a lighter workout is labelled Deload', pills.some((pill) => pill.text === 'Deload') && !pills.some((pill) => /lighter/i.test(pill.text)), JSON.stringify(pills.map((pill) => pill.text)))
  check('records are lime here as everywhere', pills.some((pill) => pill.record) && pills.filter((pill) => pill.record).every((pill) => pill.colour === 'rgb(200, 255, 46)'), JSON.stringify(pills.filter((pill) => pill.record)))
  await shotFull('routine-demo')
  await page.getByRole('button', { name: 'More actions' }).tap()
  await wait(600)
  await shot('routine-demo-actions')
  await dismiss()

  await leadCard()
  await longRoutines()
  await browseLibrary()
  await exerciseScreen({ hasHistory: true })
  await customExercise('Kettlebell Hike Pass')
  const routineId = await buildRoutine('Push day', { customName: 'Plate Pinch Hold' })
  check('the new routine has an id', typeof routineId === 'string')
  await routineActions('Push day', { folder: 'Upper / Lower', first: 'Upper A', second: 'Lower A' })
  await addProgram({ switching: true })

  // The stored program reads the same through its own id.
  const programId = await app(async ({ programsRepo }) => (await programsRepo.getActive())?.programId)
  await open(`/train/program/${programId}`)
  check('a program opens by its own id too', await page.getByRole('heading', { name: 'Full Body' }).isVisible())
  await page.getByRole('button', { name: 'More actions' }).tap()
  await wait(600)
  await shot('program-actions-sheet')
  await page.getByRole('menuitem', { name: 'Move to another workout' }).tap()
  await wait(700)
  await shot('program-jump-sheet')
  await page.getByRole('group', { name: 'Week 2' }).getByRole('button').nth(1).tap()
  await wait(800)
  const position = await app(async ({ programsRepo }) => {
    const active = await programsRepo.getActive()
    return active ? [active.weekIndex, active.dayIndex] : null
  })
  check('the program can be moved to another workout', position?.[0] === 1 && position?.[1] === 1, JSON.stringify(position))
  await toastsGone()
  await shotFull('program-moved')

  await housekeeping()
}

// ── Pass 2: empty database ──────────────────────────────────────────────────

if (!ONLY || ONLY === 'empty') {
  prefix = 'empty-'
  await seed('empty')

  await open('/train')
  await tab('Routines').tap()
  await wait(500)
  check('with no routines the lead card is a quick start', /empty workout/i.test(await heroTitle().innerText()))
  check('and the routines tab says what routines are for', await page.getByText('No routines yet').isVisible())
  await shot('train')

  // Quick start: an empty workout.
  await page.getByRole('button', { name: 'Start empty workout' }).tap()
  await page.waitForURL('**/workout', { timeout: 30_000 })
  await wait(800)
  const empty = await app(async ({ useActiveWorkout }) => useActiveWorkout.getState().workout?.exercises.length ?? null)
  check('quick start begins an empty workout on /workout', pathname() === '/workout' && empty === 0)
  await app(async ({ useActiveWorkout }) => useActiveWorkout.getState().discard())

  // Screens for things that do not exist say so.
  await open('/train/routine/nothing-here')
  // Each says what is not here and why, and offers one plain button back to the list it belongs to.
  const missing = async (thing, list) => {
    const link = page.locator('.screen-body a')
    const state = { href: await link.getAttribute('href'), links: await link.count(), lime: await link.evaluate((node) => getComputedStyle(node).backgroundColor === 'rgb(200, 255, 46)') }
    check(`a missing ${thing} says so`, await page.getByText(`This ${thing} is not here`).isVisible())
    check(`and offers one plain button back to its list`, state.links === 1 && state.href === list && !state.lime, JSON.stringify(state))
  }
  await missing('routine', '/train?tab=routines')
  await shot('routine-missing')
  await open('/train/program/nothing-here')
  await missing('program', '/train?tab=programs')
  await shot('program-missing')
  await open('/exercises/nothing-here')
  await missing('exercise', '/train?tab=exercises')
  await shot('exercise-missing')

  await browseLibrary()
  await exerciseScreen({ hasHistory: false })
  await customExercise('Sandbag Bear Hug Carry')
  await buildRoutine('First routine', { customName: 'Towel Grip Hang' })

  await open('/train')
  await tab('Routines').tap()
  await wait(500)
  check('the lead card now suggests the routine', /first routine/i.test(await heroTitle().innerText()))
  await shotFull('train-with-routine')

  await addProgram({ switching: false })
}

await browser.close()

console.log(`${saved.length} screenshots in ${SHOTS}`)
console.log(`${passed} checks passed.`)
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`)
  for (const problem of problems) console.error('  ' + problem)
  process.exit(1)
}
console.log('No console errors.')
