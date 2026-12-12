/**
 * Visual and behavioural QA for the design system and the app shell.
 *
 *   npm run dev -- --port 5181          (in another terminal)
 *   node e2e/kit.mjs
 *
 * Screenshots every section of the `/_kit` gallery, the overlays it can open
 * and the shell (five tabs, a pushed screen, not-found) at 412x915, and checks
 * the interactions that are easy to break: keypad entry, a sheet riding up on
 * the keyboard, toasts leaving on time, chart scrubbing, swipe to delete with
 * undo, reordering, muscle selection, a title too long for its header,
 * navigation and back. Exits 1 when a check fails or the page logs an error.
 * The dock (tab bar and mini-bar) has its own script, `e2e/dock.mjs`.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5181
 *   SHOTS     output folder, default e2e/.shots/foundation-ui
 *   DSF       device scale factor, default 1
 *   ONLY      comma-separated section ids: capture just those gallery sections and stop
 *
 * Playwright is installed globally, where a bare ESM `import 'playwright'`
 * cannot see it; `createRequire` resolves it through NODE_PATH instead. Copy
 * the first lines of this file into new e2e scripts.
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5181'
const SHOTS = process.env.SHOTS ?? fileURLToPath(new URL('./.shots/foundation-ui', import.meta.url))
const DSF = Number(process.env.DSF ?? 1)
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null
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
page.setDefaultTimeout(10_000)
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
}

async function open(route) {
  await page.goto(BASE_URL + route, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  // Let entrance animations and chart draw-ins finish.
  await page.waitForTimeout(1100)
}

/** Close whatever overlay is open and wait for it to leave. */
async function dismiss() {
  await page.keyboard.press('Escape')
  await page.waitForTimeout(450)
}

/** A finger dragging from one point to another. Leaves the finger down; call `lift()` to end. */
async function drag(x0, y0, x1, y1, steps = 12) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] })
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t }] })
    await page.waitForTimeout(16)
  }
}
const lift = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })

const section = (id) => page.locator(`[data-kit-section="${id}"]`)

// ── Gallery sections ────────────────────────────────────────────────────────

await open('/_kit')

// The gallery scrolls inside the screen body. Grow the viewport to the full
// content height so a section can be captured whole. A screenshot cannot be
// taller than about 16,000 pixels, and the gallery is: sections past that
// line are scrolled up to the top of the screen body first.
const fullHeight = await page.evaluate(() => {
  const body = document.querySelector('.screen-body')
  return Math.ceil(body.scrollHeight + body.getBoundingClientRect().top + 8)
})
const tall = Math.min(fullHeight, 16000)
await page.setViewportSize({ width: VIEWPORT.width, height: tall })
await page.waitForTimeout(700)

const sections = await page.$$eval('[data-kit-section]', (nodes) => nodes.map((node) => node.getAttribute('data-kit-section')))
for (const id of sections) {
  if (ONLY && !ONLY.includes(id)) continue
  let box = await section(id).boundingBox()
  if (!box) continue
  if (box.y + box.height + 8 > tall) {
    await section(id).evaluate((node) => node.scrollIntoView({ block: 'start' }))
    await page.waitForTimeout(400)
    box = await section(id).boundingBox()
  }
  const y = Math.max(0, box.y - 8)
  await shot(`kit-${id}`, { clip: { x: 0, y, width: VIEWPORT.width, height: Math.min(box.height + 16, tall - y) } })
}

if (!ONLY) {
  await page.setViewportSize(VIEWPORT)
  await open('/_kit')

  // ── Overlays ──────────────────────────────────────────────────────────────

  const overlays = [
    ['open-sheet', 'overlay-sheet'],
    ['open-form-sheet', 'overlay-sheet-fields'],
    ['open-dialog', 'overlay-dialog'],
    ['open-confirm', 'overlay-confirm'],
    ['open-numberpad', 'overlay-numberpad'],
  ]
  for (const [trigger, name] of overlays) {
    const button = page.locator(`[data-kit="${trigger}"]`)
    await button.scrollIntoViewIfNeeded()
    await button.tap()
    await page.waitForTimeout(700)
    await shot(name)
    await dismiss()
  }

  // A field in a sheet with the on-screen keyboard up. A headless browser has no keyboard, so its
  // effect is acted out: the visual viewport loses its lower 320px while the field has focus, which
  // is what Chrome on Android reports. The sheet has to end where the keyboard begins, with the
  // field above that line.
  await page.locator('[data-kit="open-form-sheet"]').tap()
  await page.waitForTimeout(700)
  await page.getByRole('dialog', { name: 'Routine details' }).locator('textarea').focus()
  const KEYBOARD = 320
  await page.evaluate((keyboard) => {
    Object.defineProperty(window.visualViewport, 'height', { configurable: true, get: () => window.innerHeight - keyboard })
    window.visualViewport.dispatchEvent(new Event('resize'))
  }, KEYBOARD)
  await page.waitForTimeout(400)
  const typing = await page.evaluate(() => {
    const sheet = document.querySelector('[data-vaul-drawer][data-state="open"]').getBoundingClientRect()
    const field = document.activeElement.getBoundingClientRect()
    return { sheetTop: sheet.top, sheetBottom: sheet.bottom, fieldTop: field.top, fieldBottom: field.bottom, tag: document.activeElement.tagName }
  })
  const keyboardLine = VIEWPORT.height - KEYBOARD
  check('a sheet rides up on the keyboard', typing.sheetBottom <= keyboardLine + 1 && typing.sheetTop >= 0, JSON.stringify(typing))
  check('the field being typed in stays above the keyboard', typing.tag === 'TEXTAREA' && typing.fieldTop >= 0 && typing.fieldBottom <= keyboardLine, JSON.stringify(typing))
  await shot('overlay-sheet-keyboard', { clip: { x: 0, y: 0, width: VIEWPORT.width, height: keyboardLine } })
  await page.evaluate(() => {
    delete window.visualViewport.height
    window.visualViewport.dispatchEvent(new Event('resize'))
  })
  await dismiss()

  // The keypad in use: type a weight, step it up, move on to reps.
  const padTrigger = page.locator('[data-kit="open-numberpad"]')
  await padTrigger.tap()
  await page.waitForTimeout(500)
  for (const key of ['9', '2', 'Decimal point', '5']) await page.getByRole('button', { name: key, exact: true }).tap()
  check('keypad types 92.5', (await padTrigger.innerText()).includes('92.5'), await padTrigger.innerText())
  await page.getByRole('button', { name: 'Add 2.5' }).tap()
  await page.waitForTimeout(600)
  check('keypad step adds 2.5', (await padTrigger.innerText()).includes('95'), await padTrigger.innerText())
  await shot('overlay-numberpad-typed')
  await page.getByRole('button', { name: 'Next' }).tap()
  await page.waitForTimeout(500)
  check('keypad Next moves to reps', await page.getByRole('dialog', { name: 'Reps · Set 3' }).isVisible())
  await shot('overlay-numberpad-reps')
  await dismiss()

  // Rolling numbers stand still under the app's own reduce-motion switch (Settings marks <html>).
  const rolling = () => page.$$eval('number-flow-react', (nodes) => nodes.map((node) => node.animated))
  const rollsAtRest = await rolling()
  await page.evaluate(() => (document.documentElement.dataset.motion = 'reduce'))
  await page.waitForTimeout(200)
  const rollsReduced = await rolling()
  await page.evaluate(() => delete document.documentElement.dataset.motion)
  await page.waitForTimeout(200)
  check('numbers roll by default', rollsAtRest.length > 0 && rollsAtRest.every(Boolean), `${rollsAtRest.filter(Boolean).length} of ${rollsAtRest.length}`)
  check('numbers stand still under the reduce-motion switch', rollsReduced.length > 0 && rollsReduced.every((on) => !on), `${rollsReduced.filter(Boolean).length} of ${rollsReduced.length} still roll`)
  check('and roll again once it is off', (await rolling()).every(Boolean))

  // Select opens its options in a sheet.
  const select = page.locator('button[aria-haspopup="dialog"]').first()
  await select.scrollIntoViewIfNeeded()
  await select.tap()
  await page.waitForTimeout(700)
  await shot('overlay-select')
  await page.getByRole('option', { name: /Dumbbell/ }).tap()
  await page.waitForTimeout(600)
  check('select picks an option', (await select.innerText()).includes('Dumbbell'), await select.innerText())

  const toastButton = page.locator('[data-kit="toast-success"]')
  await toastButton.scrollIntoViewIfNeeded()
  await toastButton.tap()
  await page.waitForTimeout(600)
  check('toast appears', await page.locator('[data-sonner-toast]').first().isVisible())
  await shot('overlay-toast')

  // A finger does not hover. After a tap a phone leaves the mouse "over" the toast, with no event
  // to say it left; that must not hold the toast open over the header. Acted out with the events a
  // touch makes. A real mouse resting on a toast does hold it.
  const hover = (fromTouch) =>
    page.evaluate((touch) => {
      const toastNode = document.querySelector('[data-sonner-toast]')
      const init = { bubbles: true, cancelable: true, composed: true, clientX: 120, clientY: 40, sourceCapabilities: new InputDeviceCapabilities({ firesTouchEvents: touch }) }
      toastNode.dispatchEvent(new MouseEvent('mouseover', init))
      toastNode.dispatchEvent(new MouseEvent('mousemove', init))
    }, fromTouch)
  await hover(true)
  await page.waitForTimeout(4200)
  check('a toast a finger touched still leaves on time', (await page.locator('[data-sonner-toast]').count()) === 0)
  await toastButton.tap()
  await page.waitForTimeout(600)
  await hover(false)
  await page.waitForTimeout(4200)
  check('a toast under a resting mouse stays to be read', (await page.locator('[data-sonner-toast]').count()) === 1)
  await page.evaluate(() => document.querySelector('[data-sonner-toast]').dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body })))
  await page.waitForTimeout(4200)
  check('and leaves once the mouse does', (await page.locator('[data-sonner-toast]').count()) === 0)

  // ── Interactions ──────────────────────────────────────────────────────────

  // Chart scrubbing: press and slide along the first chart, read the value.
  const chart = section('charts').locator('[role="group"]').first()
  await chart.scrollIntoViewIfNeeded()
  let box = await chart.boundingBox()
  await drag(box.x + 60, box.y + 90, box.x + 200, box.y + 95, 10)
  await page.waitForTimeout(150)
  const readout = section('charts').locator('[role="status"]').first()
  check('chart scrub shows a readout', (await readout.count()) > 0 && /kg/.test(await readout.innerText()))
  await shot('interaction-chart-scrub')
  await lift()
  await page.waitForTimeout(200)
  check('readout leaves on release', (await section('charts').locator('[role="status"]').count()) === 0)

  // A vertical swipe that starts on a chart still scrolls the screen.
  const scrollTop = () => page.evaluate(() => document.querySelector('.screen-body').scrollTop)
  const before = await scrollTop()
  box = await chart.boundingBox()
  await drag(box.x + 150, box.y + 120, box.x + 150, box.y - 40, 10)
  await lift()
  await page.waitForTimeout(400)
  check('vertical swipe over a chart scrolls', (await scrollTop()) - before > 60)

  // Swipe a row left to reveal Delete, delete it, undo.
  const lists = section('lists')
  const row = lists.getByText('Set 2', { exact: true })
  await row.scrollIntoViewIfNeeded()
  box = await row.boundingBox()
  await drag(box.x + 250, box.y + 10, box.x + 130, box.y + 12, 10)
  await lift()
  await page.waitForTimeout(500)
  await shot('interaction-swipe-row')
  await lists.getByRole('button', { name: 'Delete' }).tap()
  await page.waitForTimeout(700)
  check('swipe row deletes', (await lists.getByText(/^Set \d$/).count()) === 2)
  await page.locator('[data-sonner-toast]').getByRole('button', { name: 'Undo' }).tap()
  await page.waitForTimeout(500)
  check('undo restores the row', (await lists.getByText(/^Set \d$/).count()) === 3)

  // Drag the first grip below the second row.
  const sortable = lists.locator('[role="list"]').nth(2)
  const firstBefore = await sortable.locator('span.font-medium').first().innerText()
  const grip = lists.getByRole('button', { name: 'Reorder' }).first()
  await grip.scrollIntoViewIfNeeded()
  box = await grip.boundingBox()
  await drag(box.x + 18, box.y + 18, box.x + 18, box.y + 98, 14)
  await lift()
  await page.waitForTimeout(500)
  const firstAfter = await sortable.locator('span.font-medium').first().innerText()
  check('drag reorders the list', firstBefore !== firstAfter, `${firstBefore} -> ${firstAfter}`)

  // Tap a muscle on the body map.
  const point = await page.evaluate(() => {
    const group = document.querySelector('[data-kit-section="body"] g[aria-label^="Quads"]')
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
  await page.waitForTimeout(300)
  await page.touchscreen.tap(point.x, point.y)
  await page.waitForTimeout(350)
  const caption = await section('body').locator('[aria-live="polite"]').first().innerText()
  check('body map selects a muscle', /quads/i.test(caption), caption)
  await shot('interaction-body-select')

  // ── Shell ─────────────────────────────────────────────────────────────────

  // The shell is shown with the demo data set: an empty database would hand
  // `/` over to the first-run flow.
  await page.evaluate(async () => {
    const { seedDemoData } = await import('/src/data/seed/index.ts')
    await seedDemoData()
  })

  const routes = [
    ['/', 'shell-today'],
    ['/train', 'shell-train'],
    ['/stats', 'shell-stats'],
    ['/body', 'shell-body'],
    ['/fuel', 'shell-fuel'],
    ['/tools', 'shell-pushed'],
    ['/settings', 'shell-settings'],
    ['/nowhere/at-all', 'shell-not-found'],
  ]
  for (const [route, name] of routes) {
    await open(route)
    await shot(name)
  }

  // A title too long for the header is cut with an ellipsis on its one line, clear of the back
  // button and the actions. The longest exercise name in the library is the hardest case there is.
  const longest = await page.evaluate(async () => {
    const { loadExercises } = await import('/src/data/library/index.ts')
    const all = await loadExercises()
    const pick = all.reduce((a, b) => (b.name.length > a.name.length ? b : a), all[0])
    return pick ? { id: pick.id, name: pick.name } : null
  })
  if (longest) {
    await open(`/exercises/${longest.id}`)
    const header = await page.evaluate(() => {
      const h1 = document.querySelector('.screen-header h1')
      const style = getComputedStyle(h1)
      const box = h1.getBoundingClientRect()
      const back = document.querySelector('.screen-header [aria-label="Back"]').getBoundingClientRect()
      const actions = [...document.querySelectorAll('.screen-header button, .screen-header a')].map((node) => node.getBoundingClientRect()).filter((r) => r.left > box.left)
      return {
        lines: Math.round(box.height / parseFloat(style.lineHeight)),
        ellipsis: style.textOverflow,
        cut: h1.scrollWidth > h1.clientWidth,
        clearOfBack: box.left >= back.right,
        clearOfActions: actions.every((r) => r.left >= box.right - 0.5),
      }
    })
    check(
      'a long screen title is cut with an ellipsis on one line',
      header.lines === 1 && header.ellipsis === 'ellipsis' && header.clearOfBack && header.clearOfActions,
      `${longest.name.length} characters: ${JSON.stringify(header)}`,
    )
    check('the longest exercise name does overflow the header', header.cut, longest.name)
    await shot('shell-long-title', { clip: { x: 0, y: 0, width: VIEWPORT.width, height: 120 } })
  }

  // A screen that throws shows the error state, and the app recovers from it.
  await open('/_kit')
  const crash = page.locator('[data-kit="crash"]')
  await crash.scrollIntoViewIfNeeded()
  const expected = problems.length
  await crash.tap()
  await page.waitForTimeout(600)
  check('a render error shows the error state', await page.getByRole('alert').getByText('Something broke on this screen').isVisible())
  await shot('shell-error')
  // The error is logged on purpose; it is not a problem with the run.
  problems.splice(expected)
  await page.getByRole('button', { name: 'Go to Today' }).tap()
  const recovered = await page
    .getByRole('heading', { name: 'Today' })
    .waitFor({ timeout: 5000 })
    .then(() => true, () => false)
  check('the app recovers from the error', recovered)

  // Navigation end to end: tab, push, back, and the tab bar comes and goes.
  await open('/')
  check('tab bar on a tab root', await page.getByRole('navigation', { name: 'Main' }).isVisible())
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Train' }).tap()
  await page.waitForURL('**/train')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Today' }).tap()
  await page.waitForURL(BASE_URL + '/')
  await page.getByRole('link', { name: 'Settings' }).tap()
  await page.waitForURL('**/settings')
  await page.waitForTimeout(600)
  check('no tab bar on a pushed screen', (await page.getByRole('navigation', { name: 'Main' }).count()) === 0)
  await page.getByRole('link', { name: 'Back' }).or(page.getByRole('button', { name: 'Back' })).first().tap()
  await page.waitForURL(BASE_URL + '/')
  await page.waitForTimeout(600)
  check('back returns to the tab', await page.getByRole('navigation', { name: 'Main' }).isVisible())
  await shot('shell-after-back')
}

await browser.close()

console.log(`${saved.length} screenshots in ${SHOTS}`)
for (const file of saved) console.log('  ' + path.basename(file))
if (!ONLY) console.log(`${passed} checks passed.`)
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`)
  for (const problem of problems) console.error('  ' + problem)
  process.exit(1)
}
console.log('No console errors.')
