/**
 * Browser check for the live preview build.
 *
 *   node scripts/build-preview.mjs
 *   node e2e/preview.mjs
 *
 * Serves `dist-preview/` from a nested folder and opens it the way a sandboxed
 * host would: inside `<iframe sandbox="allow-scripts">`, which gives the page
 * an opaque origin (no IndexedDB, no localStorage, no service worker). It then
 * repeats the run with a normal origin. In both it checks that the sample data
 * loads, the five tabs render, a workout can be started and a set logged, and
 * exercise pictures load out of the packed file.
 *
 * Environment:
 *   SHOTS  output folder, default e2e/.shots/preview
 *   PORT   default 5179
 */
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')

const ROOT = fileURLToPath(new URL('../dist-preview/', import.meta.url))
const SHOTS = process.env.SHOTS ?? fileURLToPath(new URL('./.shots/preview', import.meta.url))
const PORT = Number(process.env.PORT ?? 5179)
const MOUNT = '/hosted/soma-preview/'
mkdirSync(SHOTS, { recursive: true })

if (!existsSync(ROOT + 'app.html')) {
  console.error('dist-preview/ is missing. Run: node scripts/build-preview.mjs')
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
  '.webmanifest': 'application/manifest+json',
}

const server = createServer((request, response) => {
  const url = new URL(request.url, `http://127.0.0.1:${PORT}`)
  if (url.pathname.startsWith('/harness')) {
    const sandbox = url.searchParams.get('sandbox') ?? 'allow-scripts'
    const width = url.searchParams.get('width') ?? '100%'
    response.writeHead(200, { 'content-type': TYPES['.html'] })
    response.end(
      `<!doctype html><html><body style="margin:0;background:#222"><iframe id="host" src="${MOUNT}index.html" sandbox="${sandbox}" style="border:0;display:block;width:${width};height:100vh"></iframe></body></html>`,
    )
    return
  }
  if (!url.pathname.startsWith(MOUNT)) {
    response.writeHead(404).end('not found')
    return
  }
  const file = path.join(ROOT, decodeURIComponent(url.pathname.slice(MOUNT.length)) || 'index.html')
  if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) {
    response.writeHead(404).end('not found')
    return
  }
  // An opaque-origin frame fetches its own scripts and fonts cross-origin.
  response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'access-control-allow-origin': '*' })
  createReadStream(file).pipe(response)
})
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve))

const browser = await chromium.launch()
let passed = 0
let failed = 0
function check(name, ok, detail = '') {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`)
}

async function run(label, { sandbox, viewport }) {
  console.log(`\n== ${label} ==`)
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: viewport.width < 700, colorScheme: 'dark' })
  const page = await context.newPage()
  const errors = []
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  page.on('pageerror', (error) => errors.push(String(error)))
  const failedRequests = []
  page.on('response', (response) => response.status() >= 400 && failedRequests.push(`${response.status()} ${response.url().replace(/^.*\/hosted\//, '')}`))

  await page.goto(`http://127.0.0.1:${PORT}/harness?sandbox=${encodeURIComponent(sandbox)}`)
  const host = page.frameLocator('#host')
  const app = host.frameLocator('iframe')
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${label}-${name}.png`) })

  await app.getByRole('heading', { name: 'Today' }).waitFor({ timeout: 60_000 })
  check('sample data loads and Today opens', true)
  check('the readiness card is drawn', await app.getByText('Readiness', { exact: false }).first().isVisible())
  await shot('01-today')

  for (const [tab, heading] of [
    ['Train', 'Train'],
    ['Stats', 'Stats'],
    ['Body', 'Body'],
    ['Fuel', 'Fuel'],
  ]) {
    await app.getByRole('link', { name: tab, exact: true }).click()
    await app.getByRole('heading', { name: heading, exact: true }).first().waitFor({ timeout: 30_000 })
    await page.waitForTimeout(900)
    await shot(`02-${tab.toLowerCase()}`)
    check(`${tab} tab renders`, true)
  }

  // Exercise pictures come from relative paths.
  await app.getByRole('link', { name: 'Train', exact: true }).click()
  await app.getByRole('tab', { name: 'Exercises' }).click()
  await page.waitForTimeout(1500)
  // The list loads pictures lazily, so only the rows on screen have theirs.
  // Every picture comes out of the one packed file, as a blob URL.
  const pictures = await app.locator('img').evaluateAll((images) => ({
    total: images.length,
    loaded: images.filter((image) => image.complete && image.naturalWidth > 0).length,
    packed: images.filter((image) => (image.getAttribute('src') ?? '').startsWith('blob:')).length,
  }))
  check('exercise pictures load', pictures.loaded >= 2, JSON.stringify(pictures))
  check('all of them from the picture pack', pictures.total > 0 && pictures.packed === pictures.total, JSON.stringify(pictures))
  await shot('03-exercises')

  // Start the next workout and tick a set.
  await app.getByRole('tab', { name: 'Routines' }).click()
  await app.getByRole('button', { name: /^Start / }).first().click()
  await app.getByRole('button', { name: 'Finish' }).waitFor({ timeout: 30_000 })
  await page.waitForTimeout(700)
  const tick = app.getByRole('checkbox').first()
  if (await tick.count()) await tick.click()
  else await app.locator('[aria-label*="omplete"], [aria-label*="Mark"]').first().click()
  await page.waitForTimeout(900)
  await shot('04-workout')
  check('a workout starts and a set can be ticked', true)

  const storage = await app.locator('body').evaluate(() => {
    try {
      localStorage.getItem('x')
      return 'available'
    } catch {
      return 'blocked'
    }
  })
  console.log(`     storage in the app frame: ${storage}`)
  const noise = errors.filter((text) => !/sandbox|Failed to read the 'localStorage'|SecurityError|service worker/i.test(text))
  check('no unexpected console errors', noise.length === 0, noise.slice(0, 3).join(' | ').slice(0, 300))
  check('no failed requests', failedRequests.length === 0, failedRequests.slice(0, 4).join(', '))
  await context.close()
}

try {
  await run('phone-sandboxed', { sandbox: 'allow-scripts', viewport: { width: 412, height: 915 } })
  await run('phone-same-origin', { sandbox: 'allow-scripts allow-same-origin', viewport: { width: 412, height: 915 } })
  await run('desktop-sandboxed', { sandbox: 'allow-scripts', viewport: { width: 1280, height: 900 } })
} catch (error) {
  failed += 1
  console.log('FAIL the run stopped:', String(error).slice(0, 600))
}

console.log(`\n${passed} passed, ${failed} failed`)
await browser.close()
server.close()
process.exit(failed ? 1 : 0)
