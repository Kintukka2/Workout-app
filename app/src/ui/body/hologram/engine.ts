/**
 * The WebGL side of BodyHologram: one canvas, one point cloud, one ground
 * ring. Plain three.js, no React.
 *
 * It draws on demand. A frame is requested only while something moves: the
 * scan sweep on arrival, a drag, the inertia after it, a change of look. At
 * rest there is no animation loop at all, and nothing is drawn while the
 * canvas is off screen or the tab is hidden.
 *
 * The canvas is created here rather than by React, so every mount gets a
 * fresh WebGL context and `dispose()` can release it at once (a canvas can
 * never be given a second context, which matters under StrictMode).
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  GLSL3,
  Group,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Points,
  RawShaderMaterial,
  Scene,
  WebGLRenderer,
} from 'three'
import type { PointCloud } from './cloud'
import type { HologramLook } from './look'
import { pointsFragment, pointsVertex, ringFragment, ringVertex } from './shaders'

export interface EngineOptions {
  /** Element the canvas fills. It must have a size. */
  host: HTMLElement
  look: HologramLook
  /** Colour of the ring's hairlines. */
  line: readonly [number, number, number]
  /** Accessible name of the canvas. */
  label: string
  /** Class names for the canvas element. */
  className?: string
  /** Drag to turn, tap to pick. */
  interactive: boolean
  /** Reduced motion: no sweep, no settle, no inertia, no fades. Turning by hand still works. */
  still: boolean
  /** A tap landed on a region: 1 to 5 for a segment, 0 for the head or for empty space. */
  onPick: (region: number) => void
  /** Arrow up or down on the focused canvas: move the selection by -1 or +1. Escape sends 0: clear it. */
  onStep: (delta: number) => void
  /** The first frame is on screen. */
  onReady: () => void
  /** The canvas shows nothing useful any more: the shaders failed (`unavailable`) or the context was taken away (`lost`). */
  onLost: (reason: 'unavailable' | 'lost') => void
}

/** Thrown by the constructor when the browser will not give out a WebGL 2 context. */
export class HologramUnavailable extends Error {
  constructor() {
    super('WebGL 2 is not available')
    this.name = 'HologramUnavailable'
  }
}

// ── Framing ─────────────────────────────────────────────────────────────────
const FOV = 24 // degrees: a long lens, so the figure barely distorts
const PITCH = 0.165 // the camera looks down from about eye height
const CENTER_Y = 0.865 // height at the middle of the canvas, metres
const VIEW_HEIGHT = 2.1 // metres of the figure's plane visible from top to bottom
const VIEW_WIDTH = 1.06 // metres that must always fit across: the ring and a margin
const RING_RADIUS = 0.46
const MAX_PIXEL_RATIO = 2

// ── Points ──────────────────────────────────────────────────────────────────
/** Neighbouring points are kept at least this many device pixels apart by choosing a level of detail. */
const MIN_GAP = 2.2
/** Diameter of a point's core as a fraction of the gap to its neighbours. */
const FILL = 0.46

// ── Touch ───────────────────────────────────────────────────────────────────
const TAP_SLOP = 8 // pixels a press may move and still be a tap
const TURN_PER_PIXEL = Math.PI / 320 // a drag across 320 px turns the figure half way round
const INERTIA_TIME = 0.34 // seconds for the spin to fall to a third
const MAX_SPIN = 9 // radians per second
const MAX_TILT = 0.12
const TILT_PER_PIXEL = 0.0016
const PICK_RADIUS = 18 // pixels a tap may miss the figure by
const KEY_TURN = Math.PI / 12

// ── Arrival ─────────────────────────────────────────────────────────────────
const SWEEP_START = 0.12 // seconds
const SWEEP_TIME = 1.2
const SWEEP_FROM = 1.87 // metres: just above the head
const SWEEP_TO = -0.05
const SETTLE_TIME = 0.45
const INTRO_TIME = SWEEP_START + SWEEP_TIME + SETTLE_TIME
const INTRO_TURN = -0.4 // the figure arrives turned a little and settles to the front
const GHOST = 0.2
const LOOK_TIME = 0.26

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const easeOut = (t: number) => 1 - (1 - t) ** 3
const easeInOut = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t)

export class HologramEngine {
  private readonly host: HTMLElement
  private readonly canvas: HTMLCanvasElement
  private readonly gl: WebGL2RenderingContext
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(FOV, 1, 1, 10)
  private readonly pivot = new Group()
  private readonly turntable = new Group()
  private readonly geometry = new BufferGeometry()
  private readonly ringGeometry = new BufferGeometry()
  private readonly material: RawShaderMaterial
  private readonly ringMaterial: RawShaderMaterial
  private readonly points: Points
  private readonly resizeObserver: ResizeObserver
  private readonly intersectionObserver: IntersectionObserver
  private readonly matrix = new Matrix4()

  private cloud: PointCloud | null = null
  private drawCount = 0
  private width = 0
  private height = 0

  private interactive: boolean
  private still: boolean
  private readonly onPick: (region: number) => void
  private readonly onStep: (delta: number) => void
  private readonly onReady: () => void
  private readonly onLost: (reason: 'unavailable' | 'lost') => void

  // Look: what is on screen, and what it is moving towards.
  private readonly tint: Float32Array
  private readonly shape: Float32Array
  private readonly accent: Float32Array
  private lookFrom: HologramLook
  private lookTo: HologramLook
  private lookTime = 1

  // Rotation.
  private yaw = 0
  private spin = 0 // radians per second
  private tilt = 0
  private tiltTarget = 0
  private keyTurn = 0 // radians still to turn after an arrow key

  // Arrival.
  private introTime = -1 // -1 not started; INTRO_TIME or more when finished
  private introArmed = false

  // Pointer.
  private pointer: {
    id: number
    x: number
    y: number
    yaw: number
    dragging: boolean
    lastX: number
    lastTime: number
  } | null = null

  private frame = 0
  private lastFrame = 0
  private onScreen = false
  private ready = false
  private failed = false
  private disposed = false

  constructor(options: EngineOptions) {
    this.host = options.host
    this.interactive = options.interactive
    this.still = options.still
    this.onPick = options.onPick
    this.onStep = options.onStep
    this.onReady = options.onReady
    this.onLost = options.onLost

    const canvas = document.createElement('canvas')
    canvas.className = options.className ?? ''
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', options.label)
    // Horizontal drags belong to the figure, vertical ones to the page; a sheet must not take them either.
    canvas.style.touchAction = 'pan-y'
    canvas.setAttribute('data-vaul-no-drag', '')
    this.canvas = canvas

    // Ask for the context here: three.js logs an error when it cannot get one,
    // and a missing context is an expected case with its own fallback.
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'low-power',
    })
    if (!gl) throw new HologramUnavailable()
    this.gl = gl

    const renderer = new WebGLRenderer({ canvas, context: gl })
    renderer.setClearColor(0x000000, 0)
    // A shader the driver rejects must not leave an empty box: report it and fall back.
    renderer.debug.onShaderError = (context, _program, vertex, fragment) => {
      this.failed = true
      if (import.meta.env.DEV) console.error('BodyHologram shader error', context.getShaderInfoLog(vertex), context.getShaderInfoLog(fragment))
    }
    this.renderer = renderer

    this.lookFrom = options.look
    this.lookTo = options.look
    this.tint = Float32Array.from(options.look.tint)
    this.shape = Float32Array.from(options.look.shape)
    this.accent = Float32Array.from(options.look.accent)

    const shared = {
      glslVersion: GLSL3,
      blending: AdditiveBlending,
      premultipliedAlpha: true,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    } as const
    this.material = new RawShaderMaterial({
      ...shared,
      vertexShader: pointsVertex,
      fragmentShader: pointsFragment,
      uniforms: {
        uTint: { value: this.tint },
        uShape: { value: this.shape },
        uPoint: { value: 2 },
        uScan: { value: -10 },
        uBand: { value: 0 },
        uBandColor: { value: new Float32Array(3) },
        uGhost: { value: GHOST },
        uOpacity: { value: 1 },
      },
    })
    this.ringMaterial = new RawShaderMaterial({
      ...shared,
      side: DoubleSide,
      vertexShader: ringVertex,
      fragmentShader: ringFragment,
      uniforms: {
        uLine: { value: Float32Array.from(options.line) },
        uAccent: { value: this.accent },
        uRadius: { value: RING_RADIUS },
        uDraw: { value: 1 },
        uOpacity: { value: 1 },
      },
    })

    const reach = RING_RADIUS + 0.03
    this.ringGeometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-reach, 0, -reach, reach, 0, -reach, -reach, 0, reach, reach, 0, reach]), 3),
    )
    this.ringGeometry.setIndex([0, 2, 1, 1, 2, 3])
    const ring = new Mesh(this.ringGeometry, this.ringMaterial)
    ring.frustumCulled = false
    ring.renderOrder = 0

    this.points = new Points(this.geometry, this.material)
    this.points.frustumCulled = false
    this.points.renderOrder = 1

    // The figure turns about its own axis and tips about its middle.
    this.pivot.position.set(0, CENTER_Y, 0)
    this.turntable.position.set(0, -CENTER_Y, 0)
    this.turntable.add(ring, this.points)
    this.pivot.add(this.turntable)
    this.scene.add(this.pivot)

    // Until the sweep starts the figure is dark; with reduced motion it is simply there.
    this.setIntro(this.still ? INTRO_TIME : 0)
    if (!this.still) this.introTime = -1
    this.applyInteractive()

    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointercancel', this.onPointerCancel)
    canvas.addEventListener('keydown', this.onKeyDown)
    canvas.addEventListener('webglcontextlost', this.onContextLost)
    document.addEventListener('visibilitychange', this.onVisibility)

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.intersectionObserver = new IntersectionObserver((entries) => this.onIntersect(entries[entries.length - 1]), {
      threshold: [0, 0.3, 0.6],
    })
  }

  // ── Public ────────────────────────────────────────────────────────────────

  /**
   * Gives the engine its points. The first cloud puts the canvas on the page
   * and draws the first frame (`onReady` or `onLost` follows); a later one, for
   * another build, takes the place of the one before.
   */
  setCloud(cloud: PointCloud): void {
    const first = this.cloud === null
    this.cloud = cloud
    const { positions, normals, regions, seeds } = cloud
    // Dropping the old buffers first lets the same geometry object be refilled.
    this.geometry.dispose()
    this.geometry.setAttribute('position', new BufferAttribute(positions, 3))
    this.geometry.setAttribute('normal', new BufferAttribute(normals, 3))
    this.geometry.setAttribute('region', new BufferAttribute(regions, 1))
    this.geometry.setAttribute('seed', new BufferAttribute(seeds, 1))
    if (first) {
      this.host.appendChild(this.canvas)
      this.resizeObserver.observe(this.host)
      this.intersectionObserver.observe(this.host)
      window.addEventListener('resize', this.onWindowResize)
      this.resize()
    } else {
      this.chooseDetail()
      this.invalidate()
    }
  }

  /** Moves to a new look, fading over a quarter of a second. */
  setLook(look: HologramLook): void {
    if (this.still || !this.ready) {
      this.lookFrom = look
      this.lookTo = look
      this.lookTime = 1
      this.writeLook(1)
    } else {
      // Start from whatever is on screen right now.
      this.lookFrom = { tint: Float32Array.from(this.tint), shape: Float32Array.from(this.shape), accent: [this.accent[0], this.accent[1], this.accent[2]] }
      this.lookTo = look
      this.lookTime = 0
    }
    this.invalidate()
  }

  setInteractive(interactive: boolean): void {
    this.interactive = interactive
    if (!interactive) {
      this.releasePointer()
      this.spin = 0
      this.tiltTarget = 0
    }
    this.applyInteractive()
  }

  setStill(still: boolean): void {
    this.still = still
    if (still) {
      this.setIntro(INTRO_TIME)
      this.spin = 0
      this.keyTurn = 0
      this.tilt = 0
      this.tiltTarget = 0
      this.lookTime = 1
      this.writeLook(1)
      this.invalidate()
    }
  }

  setLabel(label: string): void {
    this.canvas.setAttribute('aria-label', label)
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.resizeObserver.disconnect()
    this.intersectionObserver.disconnect()
    document.removeEventListener('visibilitychange', this.onVisibility)
    window.removeEventListener('resize', this.onWindowResize)
    const canvas = this.canvas
    canvas.removeEventListener('pointerdown', this.onPointerDown)
    canvas.removeEventListener('pointermove', this.onPointerMove)
    canvas.removeEventListener('pointerup', this.onPointerUp)
    canvas.removeEventListener('pointercancel', this.onPointerCancel)
    canvas.removeEventListener('keydown', this.onKeyDown)
    canvas.removeEventListener('webglcontextlost', this.onContextLost)
    this.geometry.dispose()
    this.ringGeometry.dispose()
    this.material.dispose()
    this.ringMaterial.dispose()
    this.renderer.dispose()
    // Give the context back now; browsers allow only a handful at a time.
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
    canvas.remove()
  }

  // ── Geometry ──────────────────────────────────────────────────────────────

  /** Picks how many points to draw and how large, from the size of the canvas in device pixels. */
  private chooseDetail(): void {
    if (this.height === 0 || !this.cloud) return
    const pixelsPerMetre = (this.height * this.renderer.getPixelRatio()) / this.viewHeight()
    const levels = this.cloud.levels
    let level = levels[0]
    for (const candidate of levels) {
      if (candidate.spacing * pixelsPerMetre >= MIN_GAP) level = candidate
    }
    this.drawCount = level.count
    this.geometry.setDrawRange(0, level.count)
    this.material.uniforms.uPoint.value = clamp(level.spacing * pixelsPerMetre * FILL, 1.35, 4)
  }

  private viewHeight(): number {
    return Math.max(VIEW_HEIGHT, (VIEW_WIDTH * this.height) / Math.max(1, this.width))
  }

  /** The window's resize event also fires when the pixel ratio changes (zoom, another display). */
  private readonly onWindowResize = (): void => {
    this.resize()
  }

  private resize(): void {
    if (this.disposed || !this.cloud) return
    const width = this.host.clientWidth
    const height = this.host.clientHeight
    if (width === 0 || height === 0) return
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
    if (width === this.width && height === this.height && ratio === this.renderer.getPixelRatio()) return
    this.width = width
    this.height = height
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(width, height, false)

    const camera = this.camera
    const distance = this.viewHeight() / 2 / Math.tan((FOV * Math.PI) / 360)
    camera.aspect = width / height
    camera.near = distance - 1.5
    camera.far = distance + 1.5
    camera.position.set(0, CENTER_Y + distance * Math.sin(PITCH), distance * Math.cos(PITCH))
    camera.lookAt(0, CENTER_Y, 0)
    camera.updateProjectionMatrix()

    this.chooseDetail()
    // Resizing clears the canvas: draw again before the browser paints.
    this.render()
  }

  // ── Frames ────────────────────────────────────────────────────────────────

  private get awake(): boolean {
    return this.onScreen && document.visibilityState === 'visible' && !this.disposed && !this.failed
  }

  private invalidate(): void {
    if (this.frame || !this.awake) return
    this.frame = requestAnimationFrame(this.tick)
  }

  private readonly tick = (now: number): void => {
    this.frame = 0
    if (!this.awake) return
    // After a rest the clock starts again; a long gap must not become one giant step.
    const dt = this.lastFrame ? Math.min(0.05, (now - this.lastFrame) / 1000) : 1 / 60
    this.lastFrame = now
    let moving = false

    if (this.introTime >= 0 && this.introTime < INTRO_TIME) {
      this.setIntro(Math.min(INTRO_TIME, this.introTime + dt))
      moving = true
    }

    if (this.lookTime < 1) {
      this.lookTime = Math.min(1, this.lookTime + dt / LOOK_TIME)
      this.writeLook(easeOut(this.lookTime))
      moving = true
    }

    if (!this.pointer?.dragging) {
      if (Math.abs(this.spin) > 0.02) {
        this.yaw += this.spin * dt
        this.spin *= Math.exp(-dt / INERTIA_TIME)
        moving = true
      } else {
        this.spin = 0
      }
      if (Math.abs(this.keyTurn) > 0.0005) {
        const step = this.keyTurn * (1 - Math.exp(-dt * 14))
        this.yaw += step
        this.keyTurn -= step
        moving = true
      } else if (this.keyTurn !== 0) {
        this.yaw += this.keyTurn
        this.keyTurn = 0
      }
    }

    if (Math.abs(this.tiltTarget - this.tilt) > 0.0008) {
      this.tilt += (this.tiltTarget - this.tilt) * (1 - Math.exp(-dt * 13))
      moving = true
    } else {
      this.tilt = this.tiltTarget
    }

    this.render()
    if (moving) this.invalidate()
    else this.lastFrame = 0
  }

  private render(): void {
    if (this.disposed || this.failed || this.width === 0 || !this.cloud) return
    this.turntable.rotation.y = this.yaw + this.introTurn()
    this.pivot.rotation.x = this.tilt
    this.renderer.render(this.scene, this.camera)
    if (this.failed) {
      this.onLost('unavailable')
      return
    }
    if (!this.ready) {
      this.ready = true
      this.onReady()
    }
  }

  // ── Arrival ───────────────────────────────────────────────────────────────

  private introTurn(): number {
    if (this.introTime < 0) return INTRO_TURN
    return INTRO_TURN * (1 - easeOut(clamp(this.introTime / (SWEEP_START + SWEEP_TIME), 0, 1)))
  }

  /** Sets every uniform of the arrival for a moment `time` seconds into it. */
  private setIntro(time: number): void {
    this.introTime = time
    const uniforms = this.material.uniforms
    const ring = this.ringMaterial.uniforms
    const band = uniforms.uBandColor.value as Float32Array
    // The band is the figure's tone pushed half way to white.
    for (let i = 0; i < 3; i++) band[i] = 0.5 + 0.5 * this.accent[i]

    if (time >= INTRO_TIME) {
      uniforms.uScan.value = -10
      uniforms.uBand.value = 0
      uniforms.uOpacity.value = 1
      ring.uDraw.value = 1.05
      ring.uOpacity.value = 1
      return
    }

    const sweep = clamp((time - SWEEP_START) / SWEEP_TIME, 0, 1)
    const settle = clamp((time - SWEEP_START - SWEEP_TIME) / SETTLE_TIME, 0, 1)
    uniforms.uScan.value = SWEEP_FROM + (SWEEP_TO - SWEEP_FROM) * easeInOut(sweep)
    // The band fades in as it starts and out once it has landed on the ring.
    uniforms.uBand.value = clamp((time - SWEEP_START) / 0.12, 0, 1) * (1 - settle)
    // The whole figure breathes in, and gives one small pulse as the scan lands.
    uniforms.uOpacity.value = clamp(time / 0.3, 0, 1) * (1 + 0.22 * Math.sin(Math.PI * settle) * (1 - settle))
    ring.uDraw.value = 1.05 * easeOut(clamp(time / 0.55, 0, 1))
    ring.uOpacity.value = clamp(time / 0.2, 0, 1) * (1 + 0.9 * Math.sin(Math.PI * settle) * (1 - settle))
  }

  // ── Look ──────────────────────────────────────────────────────────────────

  private writeLook(t: number): void {
    const from = this.lookFrom
    const to = this.lookTo
    for (let i = 0; i < this.tint.length; i++) this.tint[i] = from.tint[i] + (to.tint[i] - from.tint[i]) * t
    for (let i = 0; i < this.shape.length; i++) this.shape[i] = from.shape[i] + (to.shape[i] - from.shape[i]) * t
    for (let i = 0; i < 3; i++) this.accent[i] = from.accent[i] + (to.accent[i] - from.accent[i]) * t
  }

  // ── Visibility ────────────────────────────────────────────────────────────

  private onIntersect(entry: IntersectionObserverEntry): void {
    this.onScreen = entry.isIntersecting
    // The sweep waits until enough of the figure is in view to be worth watching.
    if (entry.isIntersecting && (entry.intersectionRatio >= 0.3 || entry.intersectionRect.height >= 160)) this.introArmed = true
    this.wake()
  }

  private readonly onVisibility = (): void => {
    this.wake()
  }

  private wake(): void {
    if (!this.awake) {
      cancelAnimationFrame(this.frame)
      this.frame = 0
      this.lastFrame = 0
      return
    }
    if (this.introArmed && this.introTime < 0) this.introTime = 0
    this.invalidate()
  }

  // ── Pointer ───────────────────────────────────────────────────────────────

  private applyInteractive(): void {
    const canvas = this.canvas
    if (this.interactive) {
      canvas.tabIndex = 0
      canvas.style.cursor = 'grab'
    } else {
      canvas.removeAttribute('tabindex')
      canvas.style.cursor = ''
    }
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (!this.interactive || this.pointer || (event.pointerType === 'mouse' && event.button !== 0)) return
    // A press stops the figure where it is.
    this.spin = 0
    this.keyTurn = 0
    this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: this.yaw, dragging: false, lastX: event.clientX, lastTime: event.timeStamp }
  }

  private readonly onPointerMove = (event: PointerEvent): void => {
    const pointer = this.pointer
    if (!pointer || event.pointerId !== pointer.id) return
    const dx = event.clientX - pointer.x
    const dy = event.clientY - pointer.y

    if (!pointer.dragging) {
      if (Math.abs(dx) < TAP_SLOP && Math.abs(dy) < TAP_SLOP) return
      // Mostly vertical: this is a scroll, and the browser takes it from here.
      if (Math.abs(dx) < Math.abs(dy) * 1.2) {
        this.pointer = null
        return
      }
      pointer.dragging = true
      // Turn from where the finger is now, so the figure does not jump by the slop.
      pointer.x = event.clientX
      pointer.yaw = this.yaw
      pointer.lastX = event.clientX
      pointer.lastTime = event.timeStamp
      this.canvas.setPointerCapture(pointer.id)
      this.canvas.style.cursor = 'grabbing'
      return
    }

    this.yaw = pointer.yaw + dx * TURN_PER_PIXEL
    if (!this.still) this.tiltTarget = clamp(dy * TILT_PER_PIXEL, -MAX_TILT, MAX_TILT)

    // Speed of the finger, smoothed over the last few events, for the throw.
    const elapsed = event.timeStamp - pointer.lastTime
    if (elapsed > 0) {
      const speed = ((event.clientX - pointer.lastX) * TURN_PER_PIXEL * 1000) / elapsed
      const blend = Math.min(1, elapsed / 40)
      this.spin += (speed - this.spin) * blend
      pointer.lastX = event.clientX
      pointer.lastTime = event.timeStamp
    }
    this.invalidate()
  }

  private readonly onPointerUp = (event: PointerEvent): void => {
    const pointer = this.pointer
    if (!pointer || event.pointerId !== pointer.id) return
    const wasDragging = pointer.dragging
    const idle = event.timeStamp - pointer.lastTime
    this.releasePointer()
    if (wasDragging) {
      // A finger that stopped before lifting leaves the figure where it is.
      this.spin = this.still || idle > 90 ? 0 : clamp(this.spin, -MAX_SPIN, MAX_SPIN)
      this.invalidate()
      return
    }
    this.spin = 0
    if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < TAP_SLOP) this.onPick(this.pick(event.clientX, event.clientY))
  }

  private readonly onPointerCancel = (event: PointerEvent): void => {
    if (!this.pointer || event.pointerId !== this.pointer.id) return
    this.releasePointer()
    this.spin = 0
    this.invalidate()
  }

  private releasePointer(): void {
    const pointer = this.pointer
    if (!pointer) return
    this.pointer = null
    this.tiltTarget = 0
    if (pointer.dragging && this.canvas.hasPointerCapture(pointer.id)) this.canvas.releasePointerCapture(pointer.id)
    if (this.interactive) this.canvas.style.cursor = 'grab'
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (!this.interactive) return
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown' || event.key === 'Escape') {
      event.preventDefault()
      this.onStep(event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0)
      return
    }
    let turn = 0
    if (event.key === 'ArrowLeft') turn = -KEY_TURN
    else if (event.key === 'ArrowRight') turn = KEY_TURN
    else if (event.key === 'Home') turn = -(this.yaw + this.keyTurn) + 2 * Math.PI * Math.round((this.yaw + this.keyTurn) / (2 * Math.PI))
    else return
    event.preventDefault()
    this.spin = 0
    if (this.still) this.yaw += turn
    else this.keyTurn += turn
    this.invalidate()
  }

  /**
   * The region under a point of the screen: every drawn point is projected,
   * and of those nearest the tap the one closest to the camera wins. Returns
   * 0 when the tap is not on the figure.
   */
  private pick(clientX: number, clientY: number): number {
    const rect = this.canvas.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top
    this.scene.updateMatrixWorld()
    const m = this.matrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse).multiply(this.points.matrixWorld).elements
    if (!this.cloud) return 0
    const { positions, regions } = this.cloud
    const halfW = rect.width / 2
    const halfH = rect.height / 2

    let nearest = Infinity
    for (let pass = 0; pass < 2; pass++) {
      // Second pass: among the points about as near to the tap as the nearest one, the front-most.
      const reach = pass === 0 ? 0 : (Math.sqrt(nearest) + 5) ** 2
      let best = -1
      let bestDepth = Infinity
      for (let i = 0; i < this.drawCount; i++) {
        const px = positions[i * 3]
        const py = positions[i * 3 + 1]
        const pz = positions[i * 3 + 2]
        const w = m[3] * px + m[7] * py + m[11] * pz + m[15]
        const sx = ((m[0] * px + m[4] * py + m[8] * pz + m[12]) / w + 1) * halfW - x
        const sy = (1 - (m[1] * px + m[5] * py + m[9] * pz + m[13]) / w) * halfH - y
        const d2 = sx * sx + sy * sy
        if (pass === 0) {
          if (d2 < nearest) nearest = d2
        } else if (d2 <= reach && w < bestDepth) {
          bestDepth = w
          best = i
        }
      }
      if (pass === 0 && nearest > PICK_RADIUS * PICK_RADIUS) return 0
      if (pass === 1) return best < 0 ? 0 : regions[best]
    }
    return 0
  }

  private readonly onContextLost = (event: Event): void => {
    event.preventDefault()
    if (this.disposed) return
    this.failed = true
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.onLost('lost')
  }
}
