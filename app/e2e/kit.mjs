/**
 * Visual QA for the design system and the app shell.
 *
 *   npm run dev -- --port 5181          (in another terminal)
 *   node e2e/kit.mjs
 *
 * Screenshots every section of the `/_kit` gallery, the overlays it can open,
 * and the shell (five tabs, a pushed screen, not-found) at 412x915. Fails if
 * the page logs an error.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5181
 *   SHOTS     output folder, default /tmp/claude-0/s/464126820108/scratchpad/shots/foundation-ui
 *   DSF       device scale factor, default 1
 *   ONLY      comma-separated section ids to capture (e.g. ONLY=charts,body)
 *
 * Playwright is installed globally, where a bare ESM `import 'playwright'`
 * cannot see it; `createRequire` resolves it through NODE_PATH instead.
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const { chromium } = createRequire(import.meta.url)('playwright')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5181'
const SHOTS = process.env.SHOTS ?? '/tmp/claude-0/s/464126820108/scratchpad/shots/foundation-ui'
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

// ── Gallery sections ────────────────────────────────────────────────────────

await open('/_kit')

// The gallery scrolls inside the screen body. Grow the viewport to the full
// content height so every section can be captured without scrolling.
const fullHeight = await page.evaluate(() => {
  const body = document.querySelector('.screen-body')
  return Math.ceil(body.scrollHeight + body.getBoundingClientRect().top + 8)
})
await page.setViewportSize({ width: VIEWPORT.width, height: Math.min(fullHeight, 16000) })
await page.waitForTimeout(700)

const sections = await page.$$eval('[data-kit-section]', (nodes) => nodes.map((node) => node.getAttribute('data-kit-section')))
for (const id of sections) {
  if (ONLY && !ONLY.includes(id)) continue
  const box = await page.locator(`[data-kit-section="${id}"]`).boundingBox()
  if (!box) continue
  await shot(`kit-${id}`, {
    clip: { x: 0, y: Math.max(0, box.y - 8), width: VIEWPORT.width, height: Math.min(box.height + 16, 15000) },
  })
}

// ── Overlays ────────────────────────────────────────────────────────────────

if (!ONLY) {
  await page.setViewportSize(VIEWPORT)
  await open('/_kit')

  const overlays = [
    ['open-sheet', 'overlay-sheet'],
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

  // The keypad in use: type a weight, step it up, move on to reps.
  await page.locator('[data-kit="open-numberpad"]').tap()
  await page.waitForTimeout(500)
  for (const key of ['9', '2', 'Decimal point', '5']) await page.getByRole('button', { name: key, exact: true }).tap()
  await page.getByRole('button', { name: 'Add 2.5' }).tap()
  await page.waitForTimeout(600)
  await shot('overlay-numberpad-typed')
  await page.getByRole('button', { name: 'Next' }).tap()
  await page.waitForTimeout(500)
  await shot('overlay-numberpad-reps')
  await dismiss()

  // Select opens its options in a sheet.
  const select = page.locator('button[aria-haspopup="dialog"]').first()
  await select.scrollIntoViewIfNeeded()
  await select.tap()
  await page.waitForTimeout(700)
  await shot('overlay-select')
  await dismiss()

  const toastButton = page.locator('[data-kit="toast-success"]')
  await toastButton.scrollIntoViewIfNeeded()
  await toastButton.tap()
  await page.waitForTimeout(600)
  await shot('overlay-toast')

  // ── Shell ─────────────────────────────────────────────────────────────────

  const routes = [
    ['/', 'shell-today'],
    ['/train', 'shell-train'],
    ['/stats', 'shell-stats'],
    ['/body', 'shell-body'],
    ['/fuel', 'shell-fuel'],
    ['/train/routine/demo', 'shell-pushed'],
    ['/settings', 'shell-settings'],
    ['/nowhere/at-all', 'shell-not-found'],
  ]
  for (const [route, name] of routes) {
    await open(route)
    await shot(name)
  }

  // Navigation works end to end: tab, push, back.
  await open('/')
  await page.getByRole('link', { name: 'Train' }).tap()
  await page.waitForURL('**/train')
  await page.getByRole('link', { name: /Routine/ }).first().tap()
  await page.waitForURL('**/train/routine/demo')
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Back' }).tap()
  await page.waitForURL('**/train')
  await page.waitForTimeout(500)
  await shot('shell-after-back')
}

await browser.close()

console.log(`${saved.length} screenshots in ${SHOTS}`)
for (const file of saved) console.log('  ' + path.basename(file))
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`)
  for (const problem of problems) console.error('  ' + problem)
  process.exit(1)
}
console.log('No console errors.')
