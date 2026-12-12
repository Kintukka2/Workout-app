/**
 * Browser check for Android's Back gesture on overlays.
 *
 *   npm run dev -- --port 5181          (in another terminal)
 *   node e2e/back.mjs
 *
 * Chrome routes Back to the newest `CloseWatcher`; on a desktop the same
 * request is made with Escape, which is what this script sends. It checks
 * that a sheet, a sheet opened from a sheet, the number pad and a confirm
 * dialog each close on their own without leaving the screen, and that the
 * Android package's path (`closeTopOverlay`) does the same.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5181
 *   SHOTS     output folder, default e2e/.shots/back
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5181'
const SHOTS = process.env.SHOTS ?? fileURLToPath(new URL('./.shots/back', import.meta.url))
mkdirSync(SHOTS, { recursive: true })

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, colorScheme: 'dark' })
// Keep a handle on every CloseWatcher the app creates, so the script can make
// the same close request Chrome makes when Back is pressed on Android.
await context.addInitScript(() => {
  const Native = window.CloseWatcher
  if (!Native) return
  window.__watchers = []
  window.CloseWatcher = class extends Native {
    constructor(...args) {
      super(...args)
      window.__watchers.push(this)
    }
  }
})
const page = await context.newPage()
const errors = []
page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
page.on('pageerror', (error) => errors.push(String(error)))

let passed = 0
let failed = 0
function check(name, ok, detail = '') {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`)
}
const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
const overlays = () => page.evaluate(async () => (await import('/src/ui/backClose.ts')).openOverlayCount())
// A closing sheet stays in the page for its exit animation: count the open ones.
const dialogs = () => page.locator('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]').count()
const settled = () => page.waitForTimeout(700)

// Demo data, so every screen has something to open.
await page.goto(BASE_URL + '/_kit')
await page.evaluate(async () => {
  const { seedDemoData } = await import('/src/data/seed/index.ts')
  await seedDemoData()
})

// 1. The gallery's sheet demos: a plain sheet.
await page.goto(BASE_URL + '/fuel')
await page.getByRole('link', { name: /add food/i }).first().waitFor()
check('CloseWatcher is available in this browser', await page.evaluate(() => 'CloseWatcher' in window))

// Fuel: water "Other" opens a sheet with a number pad inside the flow.
await page.getByRole('button', { name: 'Other' }).click()
await settled()
check('a sheet registers with the back stack', (await overlays()) >= 1, `open: ${await overlays()}`)
await shot('01-sheet-open')
const urlBefore = page.url()
await page.keyboard.press('Escape')
await settled()
check('Back closes the sheet', (await dialogs()) === 0 && (await overlays()) === 0, `dialogs ${await dialogs()}, stack ${await overlays()}`)
check('and stays on the screen', page.url() === urlBefore)

// 2. Body weight: the number pad over the Today screen.
await page.goto(BASE_URL + '/')
await page.getByRole('button', { name: /log weight/i }).click()
await settled()
check('the number pad registers', (await overlays()) >= 1)
await shot('02-pad-open')
await page.keyboard.press('Escape')
await settled()
check('Back closes the number pad', (await dialogs()) === 0 && (await overlays()) === 0)
check('Today is still showing', new URL(page.url()).pathname === '/')

// 3. The Android package's path: the shell asks the stack directly.
await page.getByRole('button', { name: /log weight/i }).click()
await settled()
const closed = await page.evaluate(async () => (await import('/src/ui/backClose.ts')).closeTopOverlay())
await settled()
check('closeTopOverlay closes the top overlay', closed === true && (await dialogs()) === 0)
check('and reports nothing left to close', (await page.evaluate(async () => (await import('/src/ui/backClose.ts')).closeTopOverlay())) === false)

// 3b. The browser's own path: a close request on the newest CloseWatcher.
await page.getByRole('button', { name: /log weight/i }).click()
await settled()
const requested = await page.evaluate(() => {
  const watcher = window.__watchers?.at(-1)
  if (!watcher) return false
  watcher.requestClose()
  return true
})
await settled()
check('each overlay owns a CloseWatcher', requested === true)
check('a close request on it closes the overlay', (await dialogs()) === 0 && (await overlays()) === 0)

// 4. A confirm dialog: Settings > Data > clear demo data.
await page.goto(BASE_URL + '/settings/data')
await page.getByRole('button', { name: /clear demo data/i }).click()
await settled()
check('a confirm dialog registers', (await overlays()) === 1 && (await page.locator('[role="alertdialog"]').count()) === 1)
await shot('03-confirm-open')
await page.keyboard.press('Escape')
await settled()
check('Back answers no', (await page.locator('[role="alertdialog"]').count()) === 0 && (await overlays()) === 0)
check('the demo data is still there', await page.getByRole('button', { name: /clear demo data/i }).isVisible())

// 5. A sheet opened from a sheet closes first, then its parent.
await page.goto(BASE_URL + '/settings/profile')
await settled()
const stackedTrigger = page.getByRole('button', { name: /experience|level/i }).first()
if (await stackedTrigger.count()) {
  await stackedTrigger.click()
  await settled()
  const before = await overlays()
  await page.keyboard.press('Escape')
  await settled()
  check('Back closes one layer at a time', (await overlays()) === Math.max(0, before - 1), `before ${before}, after ${await overlays()}`)
}

check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '))
console.log(`\n${passed} passed, ${failed} failed`)
await browser.close()
process.exit(failed ? 1 : 0)
