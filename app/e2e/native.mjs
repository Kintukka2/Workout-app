/**
 * Browser check for the Android package's web side.
 *
 *   ../mobile/build-apk.sh        (or: npx vite build --mode native --outDir ../mobile/www)
 *   node e2e/native.mjs
 *
 * The Android package runs this app in a WebView where Capacitor injects
 * `window.Capacitor`. No phone is needed to check what the app asks of that
 * bridge: this script serves the native build (`../mobile/www`), injects a
 * stand-in bridge that records every call, and checks that
 *
 *   - the app knows it is in the package and registers no service worker;
 *   - Back closes the top sheet, then goes back a screen, then asks the shell
 *     to put the app in the background;
 *   - an export is written to Documents/SOMA through the Filesystem plugin and
 *     can be handed to the share sheet;
 *   - the automatic backup writes into Documents/SOMA/auto;
 *   - a rest that ends while the app is hidden is scheduled as a notification
 *     and cancelled when the app comes back.
 *
 * It proves the calls and their arguments, not what Android does with them.
 *
 * Environment:
 *   ROOT   folder with the native web build, default ../mobile/www
 *   SHOTS  output folder, default e2e/.shots/native
 *   PORT   default 5178
 */
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')

const ROOT = path.resolve(process.env.ROOT ?? fileURLToPath(new URL('../../mobile/www', import.meta.url))) + path.sep
const SHOTS = process.env.SHOTS ?? fileURLToPath(new URL('./.shots/native', import.meta.url))
const PORT = Number(process.env.PORT ?? 5178)
const BASE_URL = `http://127.0.0.1:${PORT}`
mkdirSync(SHOTS, { recursive: true })

if (!existsSync(ROOT + 'index.html')) {
  console.error(`${ROOT} has no index.html. Build it first: npx vite build --mode native --outDir ../mobile/www`)
  process.exit(1)
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}

// Like the package: files where they exist, the app shell for every other path.
const server = createServer((request, response) => {
  const url = new URL(request.url, BASE_URL)
  let file = path.join(ROOT, decodeURIComponent(url.pathname))
  if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) file = ROOT + 'index.html'
  response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(response)
})
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve))

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, colorScheme: 'dark' })

// The stand-in for Capacitor's injected bridge.
await context.addInitScript(() => {
  const calls = []
  const listeners = {}
  window.__native = { calls, listeners }
  window.Capacitor = {
    isNativePlatform: () => true,
    nativePromise(plugin, method, options) {
      calls.push({ plugin, method, options: options ?? {} })
      const key = `${plugin}.${method}`
      if (key === 'Filesystem.writeFile') {
        return Promise.resolve({ uri: `file:///storage/emulated/0/Documents/${options.path}` })
      }
      if (key === 'Filesystem.readdir') return Promise.resolve({ files: [] })
      if (key === 'LocalNotifications.checkPermissions' || key === 'LocalNotifications.requestPermissions') {
        return Promise.resolve({ display: 'granted' })
      }
      if (key === 'LocalNotifications.schedule') return Promise.resolve({ notifications: [{ id: options.notifications[0].id }] })
      return Promise.resolve({})
    },
    addListener(plugin, event, callback) {
      listeners[`${plugin}.${event}`] = callback
      return { remove: () => Promise.resolve() }
    },
  }
})

const page = await context.newPage()
page.setDefaultTimeout(30_000)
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
const settle = (ms = 700) => page.waitForTimeout(ms)
const calls = (plugin, method) => page.evaluate(([p, m]) => window.__native.calls.filter((call) => call.plugin === p && (!m || call.method === m)), [plugin, method])
const pressBack = (canGoBack) => page.evaluate((can) => window.__native.listeners['App.backButton']({ canGoBack: can }), canGoBack)
const openSheets = () => page.locator('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]').count()

try {
  // ── Start ─────────────────────────────────────────────────────────────────
  await page.goto(BASE_URL + '/')
  await page.waitForURL('**/onboarding')
  check('the app starts from the package files', true)
  check('it knows it runs in the Android package', (await page.evaluate(() => document.documentElement.dataset.native)) === 'android')
  check('the shell listens for Back', await page.evaluate(() => typeof window.__native.listeners['App.backButton'] === 'function'))
  await settle(1500)
  check('no service worker is registered', (await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)) === 0)

  await page.getByRole('button', { name: /skip/i }).first().tap()
  await page.getByRole('heading', { name: 'Today' }).waitFor()
  await shot('01-today')

  // ── Back ──────────────────────────────────────────────────────────────────
  await page.getByRole('button', { name: /log weight/i }).first().tap()
  await settle()
  check('a sheet is open', (await openSheets()) >= 1)
  await pressBack(true)
  await settle()
  check('Back closes the sheet and stays on the screen', (await openSheets()) === 0 && new URL(page.url()).pathname === '/')

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Train' }).tap()
  await page.waitForURL('**/train')
  await pressBack(true)
  await page.waitForURL(BASE_URL + '/')
  check('Back with nothing open goes back one screen', true)

  await pressBack(false)
  await settle(300)
  check('Back with nowhere to go puts the app in the background', (await calls('App', 'minimizeApp')).length === 1)

  // ── Something to export ───────────────────────────────────────────────────
  await page.getByRole('button', { name: /log weight/i }).first().tap()
  await settle()
  for (const key of ['8', '2', 'Decimal point', '5']) await page.getByRole('button', { name: key, exact: true }).tap()
  await page.getByRole('button', { name: /^(done|save|log)/i }).last().tap()
  await settle(900)

  // ── Export ────────────────────────────────────────────────────────────────
  await page.goto(BASE_URL + '/settings/data')
  await page.getByText('Full backup').first().tap()
  const save = page.getByRole('button', { name: 'Save file' })
  await save.waitFor()
  check('the share sheet is offered in the package', await page.getByRole('button', { name: 'Share' }).isVisible())
  await shot('02-export-sheet')
  await save.tap()
  await settle(900)
  const written = (await calls('Filesystem', 'writeFile')).filter((call) => /^SOMA\/soma-backup-\d{4}-\d{2}-\d{2}\.json$/.test(call.options.path))
  check('the backup is written to Documents/SOMA', written.length === 1 && written[0].options.directory === 'DOCUMENTS' && written[0].options.recursive === true, written.map((call) => call.options.path).join(', '))
  const payload = written[0] ? await page.evaluate((data) => JSON.parse(atob(data)), written[0].options.data).catch(() => null) : null
  check('the file is the backup itself, base64 encoded', payload?.app === 'soma' && Array.isArray(payload?.data?.bodyEntries) && payload.data.bodyEntries.length === 1)
  check('the toast says where it went', await page.getByText(/Saved to Documents\/SOMA\/soma-backup/).first().isVisible())
  await shot('03-export-saved')

  // ── Automatic backup ──────────────────────────────────────────────────────
  await page.goto(BASE_URL + '/settings/data')
  const row = page.getByText('Automatic backup').first()
  await row.waitFor()
  check('the automatic backup has its row', true)
  await row.tap()
  await settle(1200)
  const auto = (await calls('Filesystem', 'writeFile')).filter((call) => /^SOMA\/auto\/soma-auto-\d{4}-\d{2}-\d{2}\.json$/.test(call.options.path))
  check('a tap writes a file into Documents/SOMA/auto', auto.length === 1, auto.map((call) => call.options.path).join(', '))
  check('old automatic backups are looked for, to prune', (await calls('Filesystem', 'readdir')).some((call) => call.options.path === 'SOMA/auto'))
  await shot('04-auto-backup')

  // ── Rest notification ─────────────────────────────────────────────────────
  await page.goto(BASE_URL + '/workout?start=empty')
  await page.getByRole('button', { name: /add exercise/i }).first().waitFor()
  await page.getByRole('button', { name: /add exercise/i }).first().tap()
  await settle(900)
  await page.getByRole('searchbox').first().fill('Bench Press (Barbell)')
  await settle(700)
  await page.getByRole('option', { name: /Bench Press \(Barbell\)/ }).first().tap().catch(async () => {
    await page.getByText('Bench Press (Barbell)', { exact: false }).first().tap()
  })
  await page.getByRole('button', { name: /^Add/ }).last().tap()
  await settle(900)
  await shot('05-workout')
  const hidden = (value) =>
    page.evaluate((state) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
      document.dispatchEvent(new Event('visibilitychange'))
    }, value)
  // Log the first set and tick it: the rest timer starts on its own.
  await page.getByRole('button', { name: /^Weight, Set 1/ }).first().tap()
  await page.getByRole('dialog', { name: 'Weight · Set 1' }).waitFor()
  for (const key of ['6', '0']) await page.getByRole('button', { name: key, exact: true }).tap()
  await page.getByRole('button', { name: 'Next' }).tap()
  await page.getByRole('dialog', { name: 'Reps · Set 1' }).waitFor()
  await page.getByRole('button', { name: '8', exact: true }).tap()
  await page.keyboard.press('Escape')
  await settle(600)
  await page.getByRole('checkbox', { name: 'Set 1 done' }).tap()
  await settle(900)
  check('ticking a set starts the rest', await page.getByText(/^Rest/i).first().isVisible())
  check('nothing is scheduled while the app is on screen', (await calls('LocalNotifications', 'schedule')).length === 0)
  await shot('06-rest-running')
  await hidden('hidden')
  await settle(900)
  const scheduled = await calls('LocalNotifications', 'schedule')
  const note = scheduled.at(-1)?.options.notifications?.[0]
  check('a rest that outlives the screen is scheduled as a notification', scheduled.length >= 1, `calls: ${scheduled.length}`)
  check('for the moment the rest ends, in the form the plugin reads', Boolean(note) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(note.schedule.at) && Date.parse(note.schedule.at) > Date.now() && note.schedule.allowWhileIdle === true, note?.schedule.at ?? '')
  check('on its own channel, created first', (await calls('LocalNotifications', 'createChannel')).some((call) => call.options.id === note?.channelId))
  await hidden('visible')
  await settle(900)
  check('and cancelled when the app is back on screen', (await calls('LocalNotifications', 'cancel')).length >= 1)

  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | ').slice(0, 300))
} catch (error) {
  failed += 1
  await shot('99-stopped').catch(() => {})
  console.log('FAIL the run stopped:', String(error).slice(0, 500))
}

console.log(`\n${passed} passed, ${failed} failed`)
await browser.close()
server.close()
process.exit(failed ? 1 : 0)
