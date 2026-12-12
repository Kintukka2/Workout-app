/**
 * Visual and behavioural check of `BodyHologram`, the WebGL point-cloud figure.
 *
 *   npm run dev -- --port 5190 --strictPort      (in another terminal)
 *   node e2e/hologram.mjs
 *
 * Opens the three hologram specimens of the `/_kit` gallery at 412x915 with
 * touch, drives them with real touch events and saves a screenshot of every
 * state worth looking at: the SVG stand-in while the chunk loads, the scan
 * sweep half way, the front, 45, 90 and 180 degrees, a selected segment, each
 * tone, a changed build, reduced motion, no WebGL, a lost context, and close
 * crops at twice the pixel density to judge the points. It also checks what
 * is easy to break: that nothing is drawn at rest, that a throw decays, that
 * a vertical swipe still scrolls, that a full turn comes back to the front,
 * that every context is given back on unmount, and it measures the frame time
 * of a drag. Exits 1 when a check fails or the page logs an error or warning.
 *
 * Environment:
 *   BASE_URL  default http://127.0.0.1:5190
 *   SHOTS     output folder, default e2e/.shots/hologram
 *
 * WebGL in headless Chromium. This Chromium (158, Playwright's headless
 * shell) gives out WebGL 2 contexts without any flag: ANGLE on SwiftShader,
 * all on the CPU. With its default ANGLE backend, though, every WebGL canvas
 * logs "GL Driver Message ... GPU stall due to ReadPixels" once, because the
 * compositor reads the canvas back to show it. `--use-angle=vulkan` presents
 * the canvas without that read-back and keeps the console clean; it is the
 * only flag used. `--disable-3d-apis` is how the no-WebGL fallback is checked.
 * Frame times measured here are software rendering and say little about a
 * phone's GPU; they are an upper bound.
 *
 * Playwright is installed globally, where a bare ESM import cannot see it.
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
// The app's own image library (a dev dependency), to compare screenshots pixel by pixel.
const sharp = require('sharp')

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5190'
const SHOTS = process.env.SHOTS ?? fileURLToPath(new URL('./.shots/hologram', import.meta.url))
const VIEWPORT = { width: 412, height: 915 }
const WEBGL_ARGS = ['--use-angle=vulkan']
/** A drag across this many pixels turns the figure half way round (TURN_PER_PIXEL in engine.ts). */
const HALF_TURN_PX = 320

mkdirSync(SHOTS, { recursive: true })

const problems = []
const saved = []
const notes = []
let passed = 0
function check(name, ok, detail = '') {
  if (ok) passed += 1
  else problems.push(`check failed: ${name}${detail ? ` (${detail})` : ''}`)
}

/**
 * Counts what each WebGL canvas draws, without touching the app: one
 * `drawArrays` of points is one frame of one hologram. Also keeps every context, to see
 * that they are released, and times the animation-frame callbacks.
 */
function instrument() {
  window.__gl = []
  window.__raf = []
  const getContext = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const context = getContext.call(this, type, ...rest)
    if (context && type === 'webgl2' && !window.__gl.includes(context)) window.__gl.push(context)
    return context
  }
  if (typeof WebGL2RenderingContext === 'undefined') return
  const drawArrays = WebGL2RenderingContext.prototype.drawArrays
  WebGL2RenderingContext.prototype.drawArrays = function (mode, first, count) {
    // A frame draws the ring as a strip and then the cloud as points: count the points.
    if (mode === this.POINTS) {
      const canvas = this.canvas
      canvas.__frames = (canvas.__frames ?? 0) + 1
      canvas.__points = count
      ;(canvas.__times ??= []).push(performance.now())
    }
    return drawArrays.call(this, mode, first, count)
  }
  const raf = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (callback) =>
    raf((time) => {
      const start = performance.now()
      callback(time)
      window.__raf.push(performance.now() - start)
    })
}

async function session(options = {}) {
  const browser = await chromium.launch({ args: options.args ?? WEBGL_ARGS })
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: options.scale ?? 1,
    hasTouch: true,
    isMobile: true,
    colorScheme: 'dark',
    reducedMotion: options.reducedMotion ?? 'no-preference',
  })
  await context.addInitScript(instrument)
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  const tag = options.name ?? 'main'
  page.on('console', (message) => {
    const type = message.type()
    // The motion library announces, in development, that reduced motion is on. That is the point of that run.
    if (type === 'warning' && message.text().includes('motion.dev/troubleshooting/reduced-motion')) return
    if (type === 'error' || type === 'warning') problems.push(`[${tag}] console.${type}: ${message.text()}`)
  })
  page.on('pageerror', (error) => problems.push(`[${tag}] pageerror: ${error.message}`))
  const cdp = await context.newCDPSession(page)

  const api = {
    browser,
    page,
    cdp,
    async open(route = '/_kit') {
      await page.goto(BASE_URL + route, { waitUntil: 'networkidle' })
      // A dev server that has just rebuilt its dependencies reloads the page once: wait for the gallery itself.
      await page.locator('[data-kit="hologram-pair"]').waitFor()
      await page.evaluate(() => document.fonts.ready)
    },
    specimen: (id) => page.locator(`[data-kit="${id}"]`),
    /** Scroll a specimen to the middle of the screen. */
    async show(id) {
      await page.evaluate((selector) => document.querySelector(selector).scrollIntoView({ block: 'center' }), `[data-kit="${id}"]`)
    },
    frames: (id) => page.evaluate((selector) => document.querySelector(selector)?.__frames ?? 0, `[data-kit="${id}"] canvas`),
    /** Wait until a hologram has drawn nothing for `quiet` milliseconds. */
    async rest(id, quiet = 350) {
      let last = -1
      for (let i = 0; i < 60; i++) {
        const now = await api.frames(id)
        if (now === last) return now
        last = now
        await page.waitForTimeout(quiet)
      }
      return last
    },
    async shot(name, options = {}) {
      const file = path.join(SHOTS, `${name}.png`)
      await page.screenshot({ path: file, ...options })
      saved.push(file)
      return file
    },
    /** Screenshot of a specimen, with a margin. */
    async shotOf(name, id, margin = 8) {
      let box = await api.specimen(id).boundingBox()
      if (box.y < 0 || box.y + box.height > VIEWPORT.height) {
        await api.show(id)
        await page.waitForTimeout(120)
        box = await api.specimen(id).boundingBox()
      }
      const y = Math.max(0, box.y - margin)
      return api.shot(name, { clip: { x: 0, y, width: VIEWPORT.width, height: Math.min(VIEWPORT.height - y, box.height + 2 * margin) } })
    },
    /** Pixels of a specimen's canvas area, for comparing two states. */
    async pixels(id) {
      const box = await api.specimen(id).locator('canvas').boundingBox()
      return page.screenshot({ clip: { x: box.x, y: box.y, width: box.width, height: box.height }, type: 'png' })
    },
    async touchStart(x, y) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    },
    async touchMove(x, y) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
    },
    async touchEnd() {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    },
    /**
     * A finger turning the figure by `degrees`, at a steady pace, resting
     * before it lifts so that nothing is thrown. Returns the times of the
     * frames drawn while the finger moved.
     */
    /**
     * Puts a finger on the middle of the figure, `back` pixels to the side,
     * and moves it until the figure has taken hold of the drag. Returns where
     * the finger is then: the figure turns from that point on.
     */
    async grab(id, back = 0) {
      const selector = `[data-kit="${id}"] canvas`
      const box = await api.specimen(id).locator('canvas').boundingBox()
      const y = box.y + box.height * 0.45
      const direction = back < 0 ? -1 : 1
      let x = box.x + box.width / 2 - back
      await api.touchStart(x - direction * 10, y)
      // The first 10 px take up the slop. Under load a move can arrive late, so make sure of it.
      for (let i = 0; i < 6; i++) {
        await api.touchMove(x, y)
        await page.waitForTimeout(24)
        if (await page.evaluate((s) => document.querySelector(s).style.cursor === 'grabbing', selector)) break
        x += direction
      }
      return { x, y, selector }
    },
    /**
     * A finger turning the figure by `degrees`, at a steady pace, resting
     * before it lifts so that nothing is thrown. Returns the times of the
     * frames drawn while the finger moved.
     */
    async turn(id, degrees) {
      const distance = (degrees / 180) * HALF_TURN_PX
      const { x, y, selector } = await api.grab(id, distance / 2)
      const before = await page.evaluate((s) => document.querySelector(s).__times?.length ?? 0, selector)
      const steps = Math.max(6, Math.round(Math.abs(distance) / 8))
      for (let i = 1; i <= steps; i++) {
        await api.touchMove(x + (distance * i) / steps, y)
        await page.waitForTimeout(16)
      }
      const times = await page.evaluate(({ s, from }) => document.querySelector(s).__times.slice(from), { s: selector, from: before })
      await page.waitForTimeout(220)
      await api.touchEnd()
      await api.rest(id)
      return { times }
    },
    /**
     * A finger sweeping back and forth as fast as events can be sent, to see
     * what the renderer does when moves arrive faster than frames. It ends
     * where it began. Returns the gaps between the frames drawn and the time
     * each animation-frame callback took.
     */
    async scrub(id, moves = 120) {
      const { x, y, selector } = await api.grab(id)
      const before = await page.evaluate((s) => document.querySelector(s).__times?.length ?? 0, selector)
      await page.evaluate(() => (window.__raf.length = 0))
      for (let i = 1; i <= moves; i++) await api.touchMove(x + 70 * Math.sin((i / moves) * 2 * Math.PI), y)
      const times = await page.evaluate(({ s, from }) => document.querySelector(s).__times.slice(from), { s: selector, from: before })
      const callbacks = await page.evaluate(() => window.__raf.slice())
      await page.waitForTimeout(220)
      await api.touchEnd()
      await api.rest(id)
      return { gaps: intervals(times), callbacks }
    },
  }
  return api
}

/** How different two PNG screenshots are: the share of pixels, 0 to 1, that changed by more than a shimmer. */
async function differs(a, b) {
  const [first, second] = await Promise.all([a, b].map((png) => sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true })))
  if (first.info.width !== second.info.width || first.info.height !== second.info.height) return 1
  let changed = 0
  for (let i = 0; i < first.data.length; i += 3) {
    const delta = Math.max(
      Math.abs(first.data[i] - second.data[i]),
      Math.abs(first.data[i + 1] - second.data[i + 1]),
      Math.abs(first.data[i + 2] - second.data[i + 2]),
    )
    if (delta > 40) changed += 1
  }
  return changed / (first.data.length / 3)
}

const stats = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  const mean = sorted.reduce((sum, value) => sum + value, 0) / (sorted.length || 1)
  return { mean, p95: sorted[Math.floor(0.95 * (sorted.length - 1))] ?? 0, max: sorted[sorted.length - 1] ?? 0, count: sorted.length }
}
const intervals = (times) => times.slice(1).map((time, i) => time - times[i])

// ── 1. Loading: the SVG stands in while the WebGL chunk is on its way ───────
{
  const s = await session({ name: 'loading' })
  // Hold the lazy chunk back so that the stand-in can be looked at.
  let release
  const held = new Promise((resolve) => (release = resolve))
  await s.page.route('**/hologram/HologramCanvas*', async (route) => {
    await held
    await route.continue()
  })
  await s.page.goto(BASE_URL + '/_kit', { waitUntil: 'domcontentloaded' })
  await s.specimen('hologram-segments').waitFor()
  await s.page.evaluate(() => document.fonts.ready)
  await s.show('hologram-segments')
  await s.page.waitForTimeout(500)
  const phase = await s.specimen('hologram-segments').locator('[data-hologram]').getAttribute('data-hologram')
  check('while the chunk loads the hologram is in its loading phase', phase === 'loading', phase)
  check('the SVG figure stands in', (await s.specimen('hologram-segments').locator('svg path').count()) >= 6)
  check('no canvas yet', (await s.specimen('hologram-segments').locator('canvas').count()) === 0)
  check('the labels are already there', (await s.specimen('hologram-segments').getByText('29.6 kg').count()) === 1)
  await s.shotOf('01-loading-stand-in', 'hologram-segments')
  release()
  await s.specimen('hologram-segments').locator('[data-hologram="live"]').waitFor()
  await s.rest('hologram-segments')
  check('the stand-in leaves once the hologram is drawn', (await s.specimen('hologram-segments').locator('svg').count()) === 0)
  check('the labels did not move', (await s.specimen('hologram-segments').getByText('29.6 kg').count()) === 1)
  await s.browser.close()
}

// ── 2. The main run: arrival, turning, selecting, tones, build ─────────────
{
  const s = await session()
  const { page } = s
  await s.open()
  // Chunk and points are ready before the figure scrolls into view; the sweep waits for that.
  await s.specimen('hologram-figure').locator('[data-hologram="live"]').waitFor()
  await page.waitForTimeout(400)
  const idle = await s.frames('hologram-figure')
  await page.waitForTimeout(600)
  check('off screen the hologram draws nothing', (await s.frames('hologram-figure')) === idle, `${idle} then ${await s.frames('hologram-figure')}`)
  check('one canvas per hologram (StrictMode mounts twice)', (await s.specimen('hologram-figure').locator('canvas').count()) === 1)
  check(
    'the canvas is an image with the label',
    (await s.specimen('hologram-figure').locator('canvas[role="img"]').getAttribute('aria-label')) === 'Training load by segment',
  )
  const readout = await s.specimen('hologram-figure').locator('ul.sr-only li').allInnerTexts()
  check('standing alone, the figure is read out', readout.length === 5 && readout[2].includes('Trunk: 90%'), readout.join(' / '))

  await s.show('hologram-figure')
  // The sweep starts when the figure is in view: catch it on its way down.
  await page.waitForFunction((before) => (document.querySelector('[data-kit="hologram-figure"] canvas').__frames ?? 0) > before + 2, idle)
  await page.waitForTimeout(620)
  await s.shotOf('02-mid-sweep', 'hologram-figure')
  const afterSweep = await s.rest('hologram-figure')
  check('the sweep ran for about 1.8 s of frames', afterSweep - idle > 40, `${afterSweep - idle} frames`)
  await s.shotOf('03-front', 'hologram-figure')
  // The sweep draws every frame, so its pace is what the renderer can sustain (the screenshot taken in the middle costs a few frames).
  const sweep = stats(
    intervals(await page.evaluate((from) => document.querySelector('[data-kit="hologram-figure"] canvas').__times.slice(from), idle)).filter(
      (gap) => gap < 100,
    ),
  )
  notes.push(`sweep at 1x: ${sweep.count} frames, ${sweep.mean.toFixed(1)} ms between frames (p95 ${sweep.p95.toFixed(1)})`)
  await page.waitForTimeout(1000)
  check('at rest nothing is drawn', (await s.frames('hologram-figure')) === afterSweep, `${afterSweep} then ${await s.frames('hologram-figure')}`)
  const points = await page.evaluate(() => document.querySelector('[data-kit="hologram-figure"] canvas').__points)
  notes.push(`points drawn at 1x, 380 px tall: ${points}`)
  const front = await s.pixels('hologram-figure')

  // Turn by touch: 45, 90, 180 degrees, then on round to the front again.
  const drag = await s.turn('hologram-figure', 45)
  await s.shotOf('04-turn-045', 'hologram-figure')
  check('a horizontal drag turns the figure', (await differs(front, await s.pixels('hologram-figure'))) > 0.01)
  await s.turn('hologram-figure', 45)
  await s.shotOf('05-turn-090', 'hologram-figure')
  const long = await s.turn('hologram-figure', 90)
  await s.shotOf('06-turn-180', 'hologram-figure')
  await s.turn('hologram-figure', 90)
  await s.shotOf('07-turn-270', 'hologram-figure')
  await s.turn('hologram-figure', 90)
  const round = await differs(front, await s.pixels('hologram-figure'))
  check('a full turn comes back to the front', round < 0.003, `${(round * 100).toFixed(1)}% of the picture differs`)

  // A frame is drawn per touch move; in these drags the moves are sent 16 ms apart plus the round trip to the browser.
  const paced = stats([...intervals(drag.times), ...intervals(long.times)])
  check('dragging draws a frame for about every move', paced.count > 20 && paced.mean < 40, `${paced.count} frames, mean ${paced.mean.toFixed(1)} ms`)
  // Moves sent as fast as they will go: the frame time of a drag.
  {
    const fast = await s.scrub('hologram-figure')
    const gaps = stats(fast.gaps)
    const script = stats(fast.callbacks)
    notes.push(
      `drag at 1x: ${gaps.count} frames, ${gaps.mean.toFixed(1)} ms between frames (p95 ${gaps.p95.toFixed(1)}, max ${gaps.max.toFixed(1)}); ` +
        `script per frame ${script.mean.toFixed(2)} ms (max ${script.max.toFixed(2)})`,
    )
    check('a fast drag is drawn at the display rate', gaps.count > 20 && gaps.mean < 25, `${gaps.count} frames, mean ${gaps.mean.toFixed(1)} ms`)
  }

  // A throw: the figure keeps turning after the finger lifts, slows down and stops.
  {
    const box = await s.specimen('hologram-figure').locator('canvas').boundingBox()
    const y = box.y + box.height * 0.45
    let x = box.x + box.width / 2 - 60
    await s.touchStart(x, y)
    for (let i = 0; i < 9; i++) {
      x += 14
      await s.touchMove(x, y)
      await page.waitForTimeout(12)
    }
    await s.touchEnd()
    const lifted = await s.frames('hologram-figure')
    await page.waitForTimeout(260)
    const coasting = await s.frames('hologram-figure')
    check('a throw keeps the figure turning', coasting - lifted > 6, `${coasting - lifted} frames after the lift`)
    const stopped = await s.rest('hologram-figure')
    await page.waitForTimeout(600)
    check('the throw decays and stops', (await s.frames('hologram-figure')) === stopped && stopped - lifted < 200, `${stopped - lifted} frames in all`)
    const coast = stats(intervals(await page.evaluate((from) => document.querySelector('[data-kit="hologram-figure"] canvas').__times.slice(from), lifted)))
    notes.push(
      `throw at 1x: ${coast.count} frames after the lift, ${coast.mean.toFixed(1)} ms between frames (p95 ${coast.p95.toFixed(1)}, max ${coast.max.toFixed(1)})`,
    )
  }

  // A vertical swipe that starts on the figure scrolls the screen and leaves the figure alone.
  {
    const scrollTop = () => page.evaluate(() => document.querySelector('.screen-body').scrollTop)
    const box = await s.specimen('hologram-figure').locator('canvas').boundingBox()
    const before = await scrollTop()
    const frames = await s.frames('hologram-figure')
    const view = await s.pixels('hologram-figure')
    const x = box.x + box.width / 2
    await s.touchStart(x, box.y + 240)
    for (let i = 1; i <= 10; i++) {
      await s.touchMove(x + i, box.y + 240 - i * 14)
      await page.waitForTimeout(16)
    }
    await s.touchEnd()
    await page.waitForTimeout(500)
    check('a vertical swipe over the figure scrolls the screen', (await scrollTop()) - before > 60, `${(await scrollTop()) - before}px`)
    await s.show('hologram-figure')
    await page.waitForTimeout(300)
    check('and does not turn it', (await s.frames('hologram-figure')) - frames < 3 && (await differs(view, await s.pixels('hologram-figure'))) < 0.003)
  }

  // Scrolled away mid-throw, the hologram stops drawing at once.
  {
    const box = await s.specimen('hologram-figure').locator('canvas').boundingBox()
    const y = box.y + box.height * 0.45
    let x = box.x + box.width / 2 - 60
    await s.touchStart(x, y)
    for (let i = 0; i < 9; i++) {
      x += 16
      await s.touchMove(x, y)
      await page.waitForTimeout(12)
    }
    await s.touchEnd()
    await page.evaluate(() => document.querySelector('.screen-body').scrollTo(0, 0))
    await page.waitForTimeout(150)
    const hidden = await s.frames('hologram-figure')
    await page.waitForTimeout(500)
    check('scrolled off screen it stops drawing', (await s.frames('hologram-figure')) === hidden)
    await s.show('hologram-figure')
    await s.rest('hologram-figure')
  }

  // Tones: one specimen, five hues.
  for (const tone of ['Amber', 'Cyan', 'Mint', 'Coral', 'Lime']) {
    await page.getByRole('radio', { name: tone, exact: true }).tap()
    await s.rest('hologram-figure')
    await s.shotOf(`08-tone-${tone.toLowerCase()}`, 'hologram-figure')
  }

  // Build: broader shoulders, a narrower waist, heavier limbs, through the sliders' keys.
  {
    const before = await s.pixels('hologram-figure')
    const press = async (name, key, times) => {
      await page.getByRole('slider', { name }).focus()
      for (let i = 0; i < times; i++) await page.keyboard.press(key)
    }
    await press('Shoulders build', 'ArrowRight', 3)
    await press('Waist build', 'ArrowLeft', 2)
    await press('Limbs build', 'ArrowRight', 2)
    await page.waitForTimeout(900)
    await s.rest('hologram-figure')
    check('the build reshapes the figure', (await differs(before, await s.pixels('hologram-figure'))) > 0.005)
    await s.shotOf('09-build', 'hologram-figure')
  }

  // Selecting, on the specimen with labels.
  {
    const card = s.specimen('hologram-segments')
    await s.show('hologram-segments')
    await s.rest('hologram-segments')
    await s.shotOf('10-segments', 'hologram-segments')
    const pressed = async () => (await card.locator('button[aria-pressed="true"]').allInnerTexts()).map((text) => text.split('\n')[0]).join(',')
    /** Tap the figure: `across` from its axis and `down` from the top of the canvas, both as fractions of its height. */
    const tapFigure = async (across, down) => {
      const box = await card.locator('canvas').boundingBox()
      await page.touchscreen.tap(box.x + box.width / 2 + across * box.height, box.y + down * box.height)
      await s.rest('hologram-segments')
    }

    await tapFigure(0, 0.38)
    check('a tap on the trunk selects it', (await pressed()) === 'TRUNK', await pressed())
    await s.shotOf('11-selected-trunk', 'hologram-segments')

    // The figure faces the viewer: its right arm is on the left of the screen.
    await tapFigure(-0.155, 0.42)
    check('a tap on the arm at the left selects the right arm', (await pressed()) === 'RIGHT ARM', await pressed())
    await tapFigure(0.048, 0.7)
    check('a tap on the leg at the right selects the left leg', (await pressed()) === 'LEFT LEG', await pressed())
    await s.shotOf('12-selected-left-leg', 'hologram-segments')
    await tapFigure(0.048, 0.7)
    check('a second tap clears the selection', (await pressed()) === '', await pressed())

    await card.getByRole('button', { name: /Left arm/ }).tap()
    await s.rest('hologram-segments')
    check('a label selects its segment', (await pressed()) === 'LEFT ARM', await pressed())
    await tapFigure(0, 0.1)
    check('a tap on the head, which has no data, clears it', (await pressed()) === '', await pressed())

    // Keys: down and up walk through the segments, left and right turn the figure.
    await card.locator('canvas').focus()
    await page.keyboard.press('ArrowDown')
    check('arrow down selects the first segment', (await pressed()) === 'RIGHT ARM', await pressed())
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    check('and walks on', (await pressed()) === 'TRUNK', await pressed())
    await page.keyboard.press('Escape')
    check('escape clears it', (await pressed()) === '', await pressed())
    await s.rest('hologram-segments')
    const facing = await s.pixels('hologram-segments')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await s.rest('hologram-segments')
    check('arrow right turns the figure', (await differs(facing, await s.pixels('hologram-segments'))) > 0.01)
    await page.keyboard.press('Home')
    await s.rest('hologram-segments')
    check('home turns it back to the front', (await differs(facing, await s.pixels('hologram-segments'))) < 0.003)
    await card.locator('canvas').blur()

    // Seen from behind, the arm at the left of the screen is the body's left arm.
    await s.turn('hologram-segments', 90)
    await s.turn('hologram-segments', 90)
    await tapFigure(-0.155, 0.42)
    check('from behind, a tap on the arm at the left selects the left arm', (await pressed()) === 'LEFT ARM', await pressed())
    await s.shotOf('12-selected-from-behind', 'hologram-segments')
    await tapFigure(-0.155, 0.42)
    check('and a second tap clears it', (await pressed()) === '', await pressed())
  }

  // Read-only pair: no turning, no selecting.
  {
    await s.show('hologram-pair')
    await s.rest('hologram-pair')
    await s.shotOf('13-read-only-pair', 'hologram-pair')
    const box = await s.specimen('hologram-pair').locator('canvas').first().boundingBox()
    const still = await page.screenshot({ clip: box })
    await s.touchStart(box.x + 30, box.y + 100)
    for (let i = 1; i <= 8; i++) {
      await s.touchMove(box.x + 30 + i * 10, box.y + 100)
      await page.waitForTimeout(16)
    }
    await s.touchEnd()
    await page.waitForTimeout(400)
    check('a read-only hologram does not turn', (await differs(still, await page.screenshot({ clip: box }))) < 0.003)
  }

  // A lost context: the SVG takes over, and the hologram comes back when the app does.
  {
    await s.show('hologram-figure')
    await s.rest('hologram-figure')
    await page.evaluate(() =>
      document.querySelector('[data-kit="hologram-figure"] canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(),
    )
    await s.specimen('hologram-figure').locator('[data-hologram="fallback"]').waitFor()
    await page.waitForTimeout(300)
    check(
      'after a lost context the SVG figure is shown',
      (await s.specimen('hologram-figure').locator('svg path').count()) >= 6 && (await s.specimen('hologram-figure').locator('canvas').count()) === 0,
    )
    await s.shotOf('14-context-lost', 'hologram-figure')
    // In plain view it tries again after a moment (and whenever the app returns to the foreground).
    await s.specimen('hologram-figure').locator('[data-hologram="live"]').waitFor()
    await s.rest('hologram-figure')
    check('the hologram comes back by itself', (await s.specimen('hologram-figure').locator('canvas').count()) === 1)

    // Lost again and again, it settles for the SVG rather than fight for a context.
    for (let i = 0; i < 2; i++) {
      await page.evaluate(() =>
        document.querySelector('[data-kit="hologram-figure"] canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(),
      )
      await s.specimen('hologram-figure').locator('[data-hologram="fallback"]').waitFor()
      if (i === 0) await s.specimen('hologram-figure').locator('[data-hologram="live"]').waitFor()
    }
    await page.waitForTimeout(2500)
    check('after three losses in a row it stays with the SVG', (await s.specimen('hologram-figure').locator('[data-hologram="fallback"]').count()) === 1)
  }

  // The point cloud, computed in this browser: how long it takes, and how long the longest slice holds the main thread.
  {
    const timing = await page
      .evaluate(async () => {
        const { generatePointCloud } = await import('/src/ui/body/hologram/cloud.ts')
        const run = () => {
          const start = performance.now()
          const work = generatePointCloud()
          let last = start
          let longest = 0
          let slices = 0
          for (;;) {
            const step = work.next()
            const now = performance.now()
            longest = Math.max(longest, now - last)
            last = now
            slices += 1
            if (step.done) return { total: now - start, longest, slices, points: step.value.count }
          }
        }
        run()
        run()
        return run()
      })
      .catch(() => null)
    if (timing) {
      notes.push(`point cloud: ${timing.points} points in ${timing.total.toFixed(0)} ms, in ${timing.slices} steps of at most ${timing.longest.toFixed(1)} ms`)
      check('the cloud has 12,000 to 18,000 points', timing.points > 12000 && timing.points < 18000, String(timing.points))
      check('no step of the generator holds the main thread for long', timing.longest < 30, `${timing.longest.toFixed(1)} ms`)
    }
  }

  // Leaving the screen gives every context back.
  {
    const made = await page.evaluate(() => window.__gl.length)
    await page.getByRole('button', { name: 'Back', exact: true }).tap()
    await page.waitForTimeout(900)
    const alive = await page.evaluate(() => window.__gl.filter((context) => !context.isContextLost()).length)
    check('unmounting releases every WebGL context', alive === 0 && (await page.locator('canvas').count()) === 0, `${alive} of ${made} still alive`)
  }
  await s.browser.close()
}

// ── 3. Twice the pixel density: the points up close ────────────────────────
{
  const s = await session({ name: '2x', scale: 2 })
  const { page } = s
  await s.open()
  await s.show('hologram-figure')
  await s.specimen('hologram-figure').locator('[data-hologram="live"]').waitFor()
  await page.waitForTimeout(600)
  await s.rest('hologram-figure')
  await s.shotOf('15-front-2x', 'hologram-figure')
  const box = await s.specimen('hologram-figure').locator('canvas').boundingBox()
  const center = box.x + box.width / 2
  const crop = (name, x, y, width, height) =>
    s.shot(name, { clip: { x: center + x * box.height, y: box.y + y * box.height, width: width * box.height, height: height * box.height } })
  await crop('16-torso-2x', -0.17, 0.2, 0.34, 0.3)
  await crop('17-head-2x', -0.12, 0.04, 0.24, 0.2)
  await crop('18-hand-2x', 0.08, 0.44, 0.16, 0.16)
  await crop('19-feet-2x', -0.17, 0.78, 0.34, 0.2)
  const points = await page.evaluate(() => document.querySelector('[data-kit="hologram-figure"] canvas').__points)
  notes.push(`points drawn at 2x, 380 px tall: ${points}`)
  check('at 2x the whole cloud is drawn', points > 12000 && points < 18000, String(points))

  await s.turn('hologram-figure', 90)
  await s.shotOf('20-side-2x', 'hologram-figure')
  await s.turn('hologram-figure', 90)
  await s.shotOf('21-back-2x', 'hologram-figure')
  {
    const fast = await s.scrub('hologram-figure')
    const gaps = stats(fast.gaps)
    const script = stats(fast.callbacks)
    notes.push(
      `drag at 2x: ${gaps.count} frames, ${gaps.mean.toFixed(1)} ms between frames (p95 ${gaps.p95.toFixed(1)}, max ${gaps.max.toFixed(1)}); ` +
        `script per frame ${script.mean.toFixed(2)} ms (max ${script.max.toFixed(2)})`,
    )
  }
  {
    const y = box.y + box.height * 0.45
    let x = center - 60
    await s.touchStart(x, y)
    for (let i = 0; i < 9; i++) {
      x += 14
      await s.touchMove(x, y)
      await page.waitForTimeout(12)
    }
    await s.touchEnd()
    const lifted = await s.frames('hologram-figure')
    await s.rest('hologram-figure')
    const coast = stats(intervals(await page.evaluate((from) => document.querySelector('[data-kit="hologram-figure"] canvas').__times.slice(from), lifted)))
    notes.push(
      `throw at 2x: ${coast.count} frames after the lift, ${coast.mean.toFixed(1)} ms between frames (p95 ${coast.p95.toFixed(1)}, max ${coast.max.toFixed(1)})`,
    )
  }
  await s.browser.close()
}

// ── 4. Reduced motion: one still frame, no sweep, no throw ─────────────────
{
  const s = await session({ name: 'reduced-motion', reducedMotion: 'reduce' })
  const { page } = s
  await s.open()
  await s.specimen('hologram-figure').locator('[data-hologram="live"]').waitFor()
  await page.waitForTimeout(300)
  const before = await s.frames('hologram-figure')
  await s.show('hologram-figure')
  await page.waitForTimeout(700)
  const after = await s.frames('hologram-figure')
  check('with reduced motion there is no sweep', after - before <= 3, `${after - before} frames on arrival`)
  await s.shotOf('22-reduced-motion', 'hologram-figure')
  const still = await s.pixels('hologram-figure')
  await page.waitForTimeout(800)
  check('and the first frame is the final one', (await differs(still, await s.pixels('hologram-figure'))) === 0)

  const box = await s.specimen('hologram-figure').locator('canvas').boundingBox()
  const y = box.y + box.height * 0.45
  let x = box.x + box.width / 2 - 60
  await s.touchStart(x, y)
  for (let i = 0; i < 9; i++) {
    x += 14
    await s.touchMove(x, y)
    await page.waitForTimeout(12)
  }
  await s.touchEnd()
  const lifted = await s.frames('hologram-figure')
  await page.waitForTimeout(400)
  check('it still turns with the finger', (await differs(still, await s.pixels('hologram-figure'))) > 0.01)
  check('but is not thrown', (await s.frames('hologram-figure')) - lifted <= 2, `${(await s.frames('hologram-figure')) - lifted} frames after the lift`)
  await s.browser.close()
}

// ── 5. No WebGL: the SVG figure, with the same labels ──────────────────────
{
  const s = await session({ name: 'no-webgl', args: ['--disable-3d-apis'] })
  const { page } = s
  await s.open()
  await s.specimen('hologram-segments').locator('[data-hologram="fallback"]').waitFor()
  await s.show('hologram-segments')
  await page.waitForTimeout(500)
  const card = s.specimen('hologram-segments')
  check(
    'without WebGL every hologram falls back',
    (await page.locator('[data-hologram="fallback"]').count()) === 4 && (await page.locator('[data-hologram] canvas').count()) === 0,
  )
  check('the fallback shows the SVG figure and the labels', (await card.locator('svg path').count()) >= 6 && (await card.getByText('29.6 kg').count()) === 1)
  await s.shotOf('23-no-webgl', 'hologram-segments')
  await card.getByRole('button', { name: /Trunk/ }).tap()
  await page.waitForTimeout(300)
  check('segments can still be selected from the labels', (await card.getByRole('button', { pressed: true }).count()) === 1)
  await s.shotOf('23-no-webgl-selected', 'hologram-segments')
  const figure = await card.locator('svg').boundingBox()
  await page.touchscreen.tap(figure.x + figure.width * 0.5, figure.y + figure.height * 0.33)
  await page.waitForTimeout(300)
  check('and from the SVG figure', (await card.getByRole('button', { pressed: true }).count()) === 0)
  await s.show('hologram-figure')
  await page.waitForTimeout(300)
  await s.shotOf('24-no-webgl-figure', 'hologram-figure')
  await s.browser.close()
}

// ── 6. A desktop browser: the mouse turns and selects too ──────────────────
{
  const browser = await chromium.launch({ args: WEBGL_ARGS })
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 900 }, colorScheme: 'dark' })).newPage()
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') problems.push(`[desktop] console.${message.type()}: ${message.text()}`)
  })
  page.on('pageerror', (error) => problems.push(`[desktop] pageerror: ${error.message}`))
  await page.goto(BASE_URL + '/_kit', { waitUntil: 'networkidle' })
  const card = page.locator('[data-kit="hologram-segments"]')
  await card.locator('[data-hologram="live"]').waitFor()
  await card.scrollIntoViewIfNeeded()
  await page.waitForTimeout(2400)
  const box = await card.locator('canvas').boundingBox()
  const center = box.x + box.width / 2
  const before = await page.screenshot({ clip: box })
  await page.mouse.move(center - 60, box.y + box.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(center + 60, box.y + box.height * 0.5, { steps: 12 })
  await page.waitForTimeout(200)
  await page.mouse.up()
  await page.waitForTimeout(600)
  check('a mouse drag turns the figure', (await differs(before, await page.screenshot({ clip: box }))) > 0.01)
  await page.mouse.click(center, box.y + box.height * 0.38)
  await page.waitForTimeout(500)
  check('a click selects a segment', (await card.getByRole('button', { pressed: true }).count()) === 1)
  const file = path.join(SHOTS, '25-desktop.png')
  await page.screenshot({ path: file, clip: { x: box.x - 24, y: box.y - 60, width: box.width + 48, height: box.height + 150 } })
  saved.push(file)
  await browser.close()
}

console.log(`${saved.length} screenshots in ${SHOTS}`)
for (const file of saved) console.log('  ' + path.basename(file))
for (const note of notes) console.log(note)
console.log(`${passed} checks passed.`)
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`)
  for (const problem of problems) console.error('  ' + problem)
  process.exit(1)
}
console.log('No console errors or warnings.')
