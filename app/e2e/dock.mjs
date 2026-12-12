/**
 * Browser check for the dock: the tab bar and the active-workout mini-bar.
 *
 *   npm run dev -- --port 5181          (in another terminal)
 *   node e2e/dock.mjs
 *
 * What it proves, at 412x915 with touch:
 *
 *   1. The tab bar is frosted glass. Nothing that wraps it is a backdrop root,
 *      and a test pattern of sharp white bars placed behind it shows through
 *      as an even haze with no edges left.
 *   2. The tab bar is legible without the blur. With `backdrop-filter` switched
 *      off, the same pattern stays under the contrast a reader needs.
 *   3. The same two things for the mini-bar, whose glass belongs to a feature
 *      and whose slot belongs to the shell.
 *   4. Page transitions do not disturb the bar. A tab switch, a push and a
 *      back are run many times slower and sampled: the bar keeps its place and
 *      its glass between tabs, and leaves and returns in one smooth move.
 *
 * It also saves close crops of the dock over Today, Stats and Fuel with the
 * demo data scrolled so that text sits behind the bar. Look at them.
 * Exits 1 when a check fails or the page logs an error.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5181
 *   SHOTS     output folder, default <tmp>/soma-shots/dock
 *
 * Device scale. Screenshots are taken at twice the pixel density, and Chromium
 * is started with `--force-device-scale-factor=2` to match. Without it the
 * density is only emulated, and an emulated density leaves a band of sharp
 * content along the lower edge of every backdrop blur: an artefact of the
 * screenshot, not of the page, and exactly what this script must not see.
 *
 * Playwright is installed globally, where a bare ESM import cannot see it.
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
// The app's own image library (a dev dependency), to read screenshots pixel by pixel.
const sharp = require('sharp')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5181'
const SHOTS = process.env.SHOTS ?? path.join(os.tmpdir(), 'soma-shots', 'dock')
const VIEWPORT = { width: 412, height: 915 }
const SCALE = 2
/** Page transitions run at this fraction of their speed while they are sampled. */
const SLOW = 0.06

mkdirSync(SHOTS, { recursive: true })

const problems = []
const saved = []
let passed = 0
function check(name, ok, detail = '') {
  if (ok) passed += 1
  else problems.push(`check failed: ${name}${detail ? ` (${detail})` : ''}`)
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`)
}

const browser = await chromium.launch({ args: [`--force-device-scale-factor=${SCALE}`] })
const context = await browser.newContext({
  viewport: VIEWPORT,
  deviceScaleFactor: SCALE,
  hasTouch: true,
  isMobile: true,
  colorScheme: 'dark',
  reducedMotion: 'no-preference',
})
const page = await context.newPage()
page.setDefaultTimeout(10_000)
const cdp = await context.newCDPSession(page)
page.on('console', (message) => {
  if (message.type() === 'error') problems.push(`console.error: ${message.text()}`)
})
page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))

// ── Helpers ─────────────────────────────────────────────────────────────────

async function open(route, scrollTop = 0) {
  await page.goto(BASE_URL + route, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  // Let entrance animations finish.
  await page.waitForTimeout(1200)
  if (scrollTop) {
    await page.evaluate((top) => {
      document.querySelector('.screen-body').scrollTop = top
    }, scrollTop)
    await page.waitForTimeout(350)
  }
}

async function shot(name, clip) {
  const file = path.join(SHOTS, `${name}.png`)
  await page.screenshot({ path: file, ...(clip ? { clip } : {}) })
  saved.push(file)
}

/** A region of the screen as grey levels (0 to 255), one row per device pixel. */
async function levels(clip) {
  const png = await page.screenshot({ clip })
  const { data, info } = await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true })
  const rows = []
  for (let y = 0; y < info.height; y++) rows.push(Array.from(data.subarray(y * info.width * info.channels, (y + 1) * info.width * info.channels).filter((_, i) => i % info.channels === 0)))
  return rows
}

/** Largest step between horizontal neighbours: high for sharp edges, low for a haze. */
function sharpest(rows) {
  let max = 0
  for (const row of rows) for (let x = 1; x < row.length; x++) max = Math.max(max, Math.abs(row[x] - row[x - 1]))
  return max
}
const mean = (rows) => rows.flat().reduce((sum, v) => sum + v, 0) / rows.flat().length
const highest = (rows) => Math.max(...rows.flat())
const lowest = (rows) => Math.min(...rows.flat())

/** WCAG contrast ratio between two grey levels. */
function contrast(a, b) {
  const lum = (v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const [hi, lo] = [Math.max(lum(a), lum(b)), Math.min(lum(a), lum(b))]
  return (hi + 0.05) / (lo + 0.05)
}

/** Run with extra CSS in place, then take it out again. */
async function withCss(css, run) {
  const tag = await page.addStyleTag({ content: css })
  await page.waitForTimeout(200)
  try {
    return await run()
  } finally {
    await tag.evaluate((node) => node.remove())
    await page.waitForTimeout(100)
  }
}

/**
 * What stands between a glass element and the page: its own backdrop filter,
 * and every ancestor that is a backdrop root (which would leave it nothing to
 * blur). The root element is the one backdrop root everything shares.
 */
function glassReport(selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel)
    if (!el) return null
    const roots = []
    for (let node = el.parentElement; node && node !== document.documentElement; node = node.parentElement) {
      const s = getComputedStyle(node)
      const why = []
      if (s.viewTransitionName !== 'none') why.push(`view-transition-name: ${s.viewTransitionName}`)
      if (s.filter !== 'none') why.push('filter')
      if (s.backdropFilter !== 'none') why.push('backdrop-filter')
      if (Number(s.opacity) < 1) why.push(`opacity: ${s.opacity}`)
      if (s.mixBlendMode !== 'normal') why.push('mix-blend-mode')
      if (s.maskImage !== 'none') why.push('mask')
      if (s.clipPath !== 'none') why.push('clip-path')
      if (/filter|opacity|mask|clip-path|mix-blend-mode|view-transition-name/.test(s.willChange)) why.push(`will-change: ${s.willChange}`)
      if (why.length) roots.push(`${node.tagName.toLowerCase()}.${String(node.className).split(' ')[0]} (${why.join(', ')})`)
    }
    const rect = el.getBoundingClientRect()
    return { filter: getComputedStyle(el).backdropFilter, roots, rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height } }
  }, selector)
}

/**
 * A test pattern behind a bar: sharp white bars on black, 2px wide and 8px
 * apart, the grain of small text. It is fixed to the screen inside the page
 * layer, so it survives navigations and is part of every page snapshot.
 */
async function placePattern(rect) {
  await page.evaluate((r) => {
    document.getElementById('dock-probe')?.remove()
    const probe = document.createElement('div')
    probe.id = 'dock-probe'
    probe.style.cssText = `position:fixed;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px;background:#000 repeating-linear-gradient(90deg,#fff 0 2px,#000 2px 8px);pointer-events:none;`
    document.querySelector('.vt-page').appendChild(probe)
  }, rect)
  await page.waitForTimeout(250)
}
const removePattern = () => page.evaluate(() => document.getElementById('dock-probe')?.remove())

const seed = (workout) =>
  page.evaluate(async (withWorkout) => {
    const { seedDemoData } = await import('/src/data/seed/index.ts')
    await seedDemoData()
    const { useActiveWorkout } = await import('/src/state/index.ts')
    useActiveWorkout.getState().discard()
    if (withWorkout) {
      const { db } = await import('/src/data/db.ts')
      const routine = await db.routines.toCollection().first()
      await useActiveWorkout.getState().startFromRoutine(routine.id, { replace: true })
      useActiveWorkout.getState().minimise()
    }
  }, workout)

const NAV = '.vt-nav'
const noFilter = (selector) => `html body ${selector} { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }`

// ── 1 and 2. The tab bar: frosted, and legible without the blur ─────────────

await page.goto(BASE_URL + '/_kit', { waitUntil: 'networkidle' })
await seed(false)
await open('/')

let nav = await glassReport(NAV)
check('the tab bar asks for a backdrop filter', nav !== null && /blur\(/.test(nav.filter), nav?.filter)
check('nothing around the tab bar is a backdrop root', nav !== null && nav.roots.length === 0, nav?.roots.join('; '))

/**
 * The strip of a bar that holds none of its own ink: under the top highlight,
 * above the thumb and the icons, inside the straight part of the pill. What
 * is measured there is the glass and nothing else.
 */
const clearStrip = (rect, from = 0, to = 1) => ({ x: rect.x + 44 + (rect.width - 88) * from, y: rect.y + 3, width: (rect.width - 88) * (to - from), height: 2.5 })

// The pattern sits behind the upper half of the pill, where the dock's fade does not reach.
const band = clearStrip(nav.rect)
await placePattern({ x: nav.rect.x + 24, y: nav.rect.y, width: nav.rect.width - 48, height: 30 })

// Reference: the same pill with nothing showing through.
const solid = await withCss(`html body ${NAV} { background: rgb(17 19 21) !important; } ${noFilter(NAV)}`, () => levels(band))
// The page as it is behind the bar: no plate, no fill, no filter.
const raw = await withCss(`html body ${NAV} { background: transparent !important; } html body .glass-plate { background: transparent !important; } ${noFilter(NAV)}`, () => levels(band))
const glass = await levels(band)
const bare = await withCss(noFilter(NAV), () => levels(band))

// What comes through the bar is what differs from the plain pill; the bar's own ink (thumb, border) cancels out.
const through = (rows, plain) => rows.map((row, y) => row.map((v, x) => v - plain[y][x]))
const glassThrough = through(glass, solid)
const bareThrough = through(bare, solid)
check('the test pattern really is behind the bar', sharpest(raw) > 120, `sharpest step ${sharpest(raw)}`)
check('with the blur, no edge of the pattern is left', sharpest(glassThrough) <= 2, `sharpest step ${sharpest(glassThrough)}`)
check('with the blur, the page shows through as a haze', mean(glassThrough) >= 4, `${mean(glassThrough).toFixed(1)} levels over the plain fill`)
// The pattern as a reader would meet it: its brightest and darkest point on the plain fill.
const fill = Math.round(mean(solid))
const bareContrast = contrast(fill + highest(bareThrough), fill + lowest(bareThrough))
check('without the blur, the pattern cannot be read through the bar', bareContrast <= 1.1, `contrast ${bareContrast.toFixed(2)}, ${highest(bareThrough) - lowest(bareThrough)} levels`)

// The labels against the brightest thing the bar can sit on: a white screen. Measured on the label
// of the last tab, which is not the active one here: its ink is the dimmer of the two.
const slot = (nav.rect.width - 12) / 5
const label = { x: nav.rect.x + 6 + slot * 4.5 - 20, y: nav.rect.y + 39, width: 40, height: 16 }
await placePattern({ x: 0, y: nav.rect.y - 80, width: VIEWPORT.width, height: 200 })
const onWhite = await withCss('#dock-probe { background: #fff !important; }', () => levels(label))
const labelContrast = contrast(highest(onWhite), lowest(onWhite))
check('tab labels keep their contrast over a white page', labelContrast >= 4.5, `contrast ${labelContrast.toFixed(1)}`)
await withCss('#dock-probe { background: #fff !important; }', () => shot('tab-bar-over-white', { x: 0, y: nav.rect.y - 40, width: VIEWPORT.width, height: nav.rect.height + 52 }))
await removePattern()

// Close crops with real text behind the bar.
const tabs = [
  ['today', '/', 260],
  ['stats', '/stats', 300],
  ['fuel', '/fuel', 330],
]
for (const [name, route, scrollTop] of tabs) {
  await open(route, scrollTop)
  const rect = (await glassReport(NAV)).rect
  const crop = { x: 0, y: rect.y - 56, width: VIEWPORT.width, height: VIEWPORT.height - rect.y + 56 }
  await shot(`tab-bar-${name}`, crop)
  await withCss(noFilter(NAV), () => shot(`tab-bar-${name}-without-blur`, crop))
  await shot(`screen-${name}`)

  // Whatever is behind the bar on this screen, none of it comes through sharp.
  const inner = clearStrip(rect)
  const live = await levels(inner)
  const plain = await withCss(`html body ${NAV} { background: rgb(17 19 21) !important; } ${noFilter(NAV)}`, () => levels(inner))
  const seen = through(live, plain)
  check(`${name}: nothing sharp shows through the tab bar`, sharpest(seen) <= 2, `sharpest step ${sharpest(seen)}`)
}

// ── 3. The mini-bar ─────────────────────────────────────────────────────────

await seed(true)
await open('/', 260)

const slotName = await page.evaluate(() => getComputedStyle(document.querySelector('.vt-minibar')).viewTransitionName)
check('the mini-bar slot has no view-transition name at rest', slotName === 'none', slotName)

const MINI = '.vt-minibar a'
const mini = await glassReport(MINI)
check('the mini-bar is showing', mini !== null && mini.rect.height > 40)
if (mini && /blur\(/.test(mini.filter)) {
  check('nothing around the mini-bar is a backdrop root', mini.roots.length === 0, mini.roots.join('; '))
  const miniBand = clearStrip(mini.rect, 0.15, 0.8)
  await placePattern({ x: mini.rect.x + 30, y: mini.rect.y, width: mini.rect.width - 60, height: 14 })
  const miniSolid = await withCss(`html body ${MINI} { background: rgb(17 19 21) !important; } ${noFilter(MINI)}`, () => levels(miniBand))
  const miniGlass = await levels(miniBand)
  const miniBare = await withCss(noFilter(MINI), () => levels(miniBand))
  check('mini-bar: with the blur, no edge of the pattern is left', sharpest(through(miniGlass, miniSolid)) <= 2, `sharpest step ${sharpest(through(miniGlass, miniSolid))}`)
  // Reported, not required: how much comes through is the feature's choice of fill.
  console.log(`     mini-bar without the blur: contrast ${contrast(highest(miniBare), lowest(miniBare)).toFixed(2)}, ${highest(miniBare) - lowest(miniBare)} levels (plain fill ${mean(miniSolid).toFixed(0)})`)
  await removePattern()
} else {
  console.log('     the mini-bar has no backdrop filter of its own: glass checks skipped')
}

for (const [name, route, scrollTop] of tabs) {
  await open(route, scrollTop)
  const top = (await glassReport(MINI)).rect.y
  const crop = { x: 0, y: top - 40, width: VIEWPORT.width, height: VIEWPORT.height - top + 40 }
  await shot(`mini-bar-${name}`, crop)
}
await open('/settings', 120)
check('the mini-bar is docked on a pushed screen', (await glassReport(MINI)) !== null)
await shot('mini-bar-pushed', { x: 0, y: VIEWPORT.height - 150, width: VIEWPORT.width, height: 150 })

// ── 4. Page transitions ─────────────────────────────────────────────────────

await seed(false)
await open('/', 80)
nav = await glassReport(NAV)
const rest = nav.rect
await placePattern({ x: rest.x + 24, y: rest.y, width: rest.width - 48, height: 30 })
const probeBand = clearStrip(rest)
// Fill of the pill where nothing is behind it but black, right of the last tab's icon.
const fillSpot = { x: rest.x + rest.width - 30, y: rest.y + 38, width: 8, height: 8 }
const fillAtRest = mean(await levels(fillSpot))

await cdp.send('Animation.enable')
const slow = (rate) => cdp.send('Animation.setPlaybackRate', { playbackRate: rate })

/** The tab bar's transition group, as the browser has it at this moment. */
const group = () =>
  page.evaluate(() => {
    const root = document.documentElement
    const style = getComputedStyle(root, '::view-transition-group(nav)')
    // The group exists from the moment the old state has been captured; before that it has no size.
    const present = root.matches(':active-view-transition') && parseFloat(style.width) > 0
    return {
      active: root.matches(':active-view-transition'),
      present,
      opacity: present ? Number(style.opacity) : null,
      translateY: present ? (style.translate === 'none' ? 0 : parseFloat(style.translate.split(' ')[1] ?? '0')) : null,
      filter: present ? style.backdropFilter : null,
      radius: present ? style.borderTopLeftRadius : null,
      width: present ? parseFloat(style.width) : null,
      height: present ? parseFloat(style.height) : null,
    }
  })

/** Start a navigation and sample it until the transition is over. */
async function sample(name, start, each) {
  await slow(SLOW)
  await start()
  const frames = []
  for (let i = 0; i < 60; i++) {
    const state = await group()
    if (!state.active) {
      if (frames.length) break
      await page.waitForTimeout(30)
      continue
    }
    const frame = { ...state, ...(each ? await each() : {}) }
    frames.push(frame)
    if (frames.length % 4 === 1) await shot(`transition-${name}-${String(frames.length).padStart(2, '0')}`, { x: 0, y: VIEWPORT.height - 190, width: VIEWPORT.width, height: 190 })
    await page.waitForTimeout(60)
  }
  await slow(1)
  await page.waitForTimeout(500)
  return frames
}

const mainNav = page.getByRole('navigation', { name: 'Main' })

// Between tabs: the bar does not move, flash or lose its glass.
const tabFrames = await sample(
  'tab',
  () => mainNav.getByRole('link', { name: 'Stats' }).tap(),
  async () => ({ edges: sharpest(await levels(probeBand)), fill: mean(await levels(fillSpot)) }),
)
check('tab switch: the transition was sampled', tabFrames.length >= 4, `${tabFrames.length} frames`)
check(
  'tab switch: the bar holds still',
  tabFrames.filter((f) => f.present).length >= 3 &&
    tabFrames.filter((f) => f.present).every((f) => f.opacity === 1 && f.translateY === 0 && Math.abs(f.width - rest.width) < 0.5 && Math.abs(f.height - rest.height) < 0.5),
  JSON.stringify(tabFrames.map((f) => [f.present, f.opacity, f.translateY, f.width, f.height])),
)
const tabGroup = tabFrames.filter((f) => f.present)
check('tab switch: the group carries the glass in the shape of the pill', tabGroup.every((f) => /blur\(/.test(f.filter ?? '') && parseFloat(f.radius) >= rest.height / 2), `${tabGroup[0]?.filter}, radius ${tabGroup[0]?.radius}`)
check('tab switch: the page never shows sharp through the bar', Math.max(...tabFrames.map((f) => f.edges)) <= 2, `sharpest step ${Math.max(...tabFrames.map((f) => f.edges))}`)
const fillDrift = Math.max(...tabFrames.map((f) => Math.abs(f.fill - fillAtRest)))
// The page behind differs between the two tabs, which moves the haze by a few levels. A flash is the fill going: 17 levels or more.
check('tab switch: the bar does not flash', fillDrift <= 6, `fill drifts ${fillDrift.toFixed(1)} levels from ${fillAtRest.toFixed(1)}`)
const settled = await glassReport(NAV)
check('tab switch: the bar is back at rest afterwards, frosted', settled.rect.y === rest.y && settled.roots.length === 0 && !(await group()).active && sharpest(await levels(probeBand)) <= 2)

await mainNav.getByRole('link', { name: 'Today' }).tap()
await page.waitForURL(BASE_URL + '/')
await page.waitForTimeout(700)

// Into a pushed screen: the bar leaves in one move, glass and all.
const pushFrames = await sample('push', () => page.getByRole('link', { name: 'Settings' }).tap())
const leaving = pushFrames.filter((f) => f.present)
check('push: the transition was sampled', leaving.length >= 3, `${leaving.length} frames with the bar`)
check('push: the bar only ever fades', leaving.every((f, i) => i === 0 || f.opacity <= leaving[i - 1].opacity + 1e-3) && leaving.at(-1).opacity < 0.2, leaving.map((f) => f.opacity.toFixed(2)).join(' '))
check('push: the bar only ever sinks', leaving.every((f, i) => f.translateY >= -0.01 && f.translateY <= 20.01 && (i === 0 || f.translateY >= leaving[i - 1].translateY - 1e-3)), leaving.map((f) => f.translateY.toFixed(1)).join(' '))
check('push: the glass leaves with the bar', leaving.every((f) => /blur\(/.test(f.filter ?? '')))
check('push: no tab bar on the pushed screen', (await mainNav.count()) === 0)

// And back: the bar returns the same way.
const backFrames = await sample('back', () => page.getByRole('button', { name: 'Back' }).tap())
const arriving = backFrames.filter((f) => f.present)
check('back: the transition was sampled', arriving.length >= 3, `${arriving.length} frames with the bar`)
check('back: the bar only ever appears', arriving.every((f, i) => i === 0 || f.opacity >= arriving[i - 1].opacity - 1e-3), arriving.map((f) => f.opacity.toFixed(2)).join(' '))
check('back: the bar only ever rises', arriving.every((f, i) => f.translateY >= -0.01 && f.translateY <= 20.01 && (i === 0 || f.translateY <= arriving[i - 1].translateY + 1e-3)), arriving.map((f) => f.translateY.toFixed(1)).join(' '))
await page.waitForTimeout(400)
const after = await glassReport(NAV)
check('back: the bar is back at rest, frosted', after !== null && after.rect.y === rest.y && after.roots.length === 0 && sharpest(await levels(probeBand)) <= 2)
await removePattern()

await browser.close()

console.log(`\n${saved.length} screenshots in ${SHOTS}`)
console.log(`${passed} checks passed.`)
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`)
  for (const problem of problems) console.error('  ' + problem)
  process.exit(1)
}
console.log('No console errors.')
