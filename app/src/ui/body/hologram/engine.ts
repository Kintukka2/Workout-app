/**
 * The WebGL side of BodyHologram: one canvas, one point cloud, one ground
 * ring. No React here, and no 3D library: two shader programs and a few
 * matrices are all it takes, which keeps this chunk small.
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
import type { PointCloud } from './cloud'
import type { HologramLook } from './look'
import { lookAt, multiply, perspective, project, turntable } from './matrix'
import { AT_NORMAL, AT_POSITION, AT_REGION, AT_SEED, pointsFragment, pointsVertex, ringFragment, ringVertex } from './shaders'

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
  /** The context was taken away: the canvas shows nothing useful any more. */
  onLost: () => void
}

/**
 * Thrown by the constructor when the hologram cannot be drawn here: the
 * browser gives out no WebGL 2 context (`context`, an ordinary case with its
 * own fallback), or its driver rejects the shaders (`shaders`, worth a look).
 */
export class HologramUnavailable extends Error {
  readonly cause: 'context' | 'shaders'

  constructor(cause: 'context' | 'shaders', detail = '') {
    super(cause === 'context' ? 'WebGL 2 is not available' : `the hologram shaders were rejected: ${detail}`)
    this.name = 'HologramUnavailable'
    this.cause = cause
  }
}

// ── Framing ─────────────────────────────────────────────────────────────────
const FOV = (24 * Math.PI) / 180 // a long lens, so the figure barely distorts
const PITCH = 0.165 // the camera looks down from about eye height
const CENTER_Y = 0.865 // height at the middle of the canvas, metres
const VIEW_HEIGHT = 2.1 // metres of the figure's plane visible from top to bottom
const VIEW_WIDTH = 1.06 // metres that must always fit across: the ring and a margin
const RING_RADIUS = 0.46
const MAX_PIXEL_RATIO = 2

// ── Points ──────────────────────────────────────────────────────────────────
/** Neighbouring points are kept at least this many device pixels apart by choosing a level of detail. */
const MIN_GAP = 2.4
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
const GHOST = 0.2 // brightness of the figure before the scan reaches it
const LOOK_TIME = 0.26

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const easeOut = (t: number) => 1 - (1 - t) ** 3
const easeInOut = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t)

function compile(gl: WebGL2RenderingContext, vertexSource: string, fragmentSource: string): WebGLProgram {
  const program = gl.createProgram()
  const shaders = [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ] as const
  for (const [type, source] of shaders) {
    const shader = gl.createShader(type)
    if (!shader) throw new HologramUnavailable('shaders', 'a shader could not be created')
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    // Marked for deletion: it goes when the program does.
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  // A driver that rejects the shaders must not leave an empty box: fail here, and the SVG stands in.
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    const log = gl.getProgramInfoLog(program) ?? ''
    gl.deleteProgram(program)
    throw new HologramUnavailable('shaders', log)
  }
  return program
}

type Uniforms<Name extends string> = Record<Name, WebGLUniformLocation | null>

function locate<Name extends string>(gl: WebGL2RenderingContext, program: WebGLProgram, names: readonly Name[]): Uniforms<Name> {
  const result = {} as Uniforms<Name>
  for (const name of names) result[name] = gl.getUniformLocation(program, name)
  return result
}

const POINT_UNIFORMS = ['uModelView', 'uProjection', 'uTint', 'uShape', 'uPoint', 'uScan', 'uBand', 'uBandColor', 'uGhost', 'uOpacity'] as const
const RING_UNIFORMS = ['uModelView', 'uProjection', 'uLine', 'uAccent', 'uRadius', 'uDraw', 'uOpacity'] as const

export class HologramEngine {
  private readonly host: HTMLElement
  private readonly canvas: HTMLCanvasElement
  private readonly gl: WebGL2RenderingContext
  private readonly resizeObserver: ResizeObserver
  private readonly intersectionObserver: IntersectionObserver

  // GPU objects.
  private readonly pointsProgram: WebGLProgram
  private readonly ringProgram: WebGLProgram
  private readonly pointsUniforms: Uniforms<(typeof POINT_UNIFORMS)[number]>
  private readonly ringUniforms: Uniforms<(typeof RING_UNIFORMS)[number]>
  private readonly pointsArray: WebGLVertexArrayObject
  private readonly ringArray: WebGLVertexArrayObject
  private readonly ringBuffer: WebGLBuffer
  private cloudBuffers: WebGLBuffer[] = []

  // Camera and figure.
  private readonly projection = new Float32Array(16)
  private readonly view = new Float32Array(16)
  private readonly modelView = new Float32Array(16)
  private readonly scratch = new Float32Array(16)
  private readonly projected = new Float32Array(3)

  private cloud: PointCloud | null = null
  private drawCount = 0
  private pointSize = 2
  private width = 0
  private height = 0
  private pixelRatio = 1

  private interactive: boolean
  private still: boolean
  private readonly onPick: (region: number) => void
  private readonly onStep: (delta: number) => void
  private readonly onReady: () => void
  private readonly onLost: () => void

  // Look: what is on screen, and what it is moving towards.
  private readonly tint: Float32Array
  private readonly shape: Float32Array
  private readonly accent: Float32Array
  private readonly line: Float32Array
  private readonly band = new Float32Array(3)
  private lookFrom: HologramLook
  private lookTo: HologramLook
  private lookTime = 1

  // Rotation.
  private yaw = 0
  private spin = 0 // radians per second
  private tilt = 0
  private tiltTarget = 0
  private keyTurn = 0 // radians still to turn after an arrow key

  // Arrival: seconds into it; -1 before it starts, INTRO_TIME once it is over.
  private introTime = -1
  private introArmed = false
  private scan = -10
  private bandStrength = 0
  private opacity = 1
  private ringDraw = 1.05
  private ringOpacity = 1

  private pointer: { id: number; x: number; y: number; yaw: number; dragging: boolean; lastX: number; lastTime: number } | null = null

  private frame = 0
  private lastFrame = 0
  private onScreen = false
  private ready = false
  private lost = false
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

    // Transparent and premultiplied: the page shows through wherever no point lights up.
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'low-power',
    })
    if (!gl) throw new HologramUnavailable('context')
    this.gl = gl

    try {
      this.pointsProgram = compile(gl, pointsVertex, pointsFragment)
      this.ringProgram = compile(gl, ringVertex, ringFragment)
    } catch (error) {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      throw error
    }
    this.pointsUniforms = locate(gl, this.pointsProgram, POINT_UNIFORMS)
    this.ringUniforms = locate(gl, this.ringProgram, RING_UNIFORMS)

    this.pointsArray = gl.createVertexArray()
    // The ring: one square on the ground, drawn as a strip.
    this.ringArray = gl.createVertexArray()
    gl.bindVertexArray(this.ringArray)
    this.ringBuffer = this.attribute(0, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2)
    gl.bindVertexArray(null)

    // Light only ever adds up, so nothing needs sorting or a depth buffer.
    gl.disable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.clearColor(0, 0, 0, 0)

    this.lookFrom = options.look
    this.lookTo = options.look
    this.tint = Float32Array.from(options.look.tint)
    this.shape = Float32Array.from(options.look.shape)
    this.accent = Float32Array.from(options.look.accent)
    this.line = Float32Array.from(options.line)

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
    this.intersectionObserver = new IntersectionObserver((entries) => this.onIntersect(entries[entries.length - 1]), { threshold: [0, 0.3, 0.6] })
  }

  // ── Public ────────────────────────────────────────────────────────────────

  /**
   * Gives the engine its points. The first cloud puts the canvas on the page
   * and draws the first frame (`onReady` follows); a later one, for another
   * build, takes the place of the one before.
   */
  setCloud(cloud: PointCloud): void {
    if (this.disposed) return
    const first = this.cloud === null
    this.cloud = cloud
    const gl = this.gl
    for (const buffer of this.cloudBuffers) gl.deleteBuffer(buffer)
    gl.bindVertexArray(this.pointsArray)
    this.cloudBuffers = [
      this.attribute(AT_POSITION, cloud.positions, 3),
      this.attribute(AT_NORMAL, cloud.normals, 3),
      this.attribute(AT_REGION, cloud.regions, 1),
      this.attribute(AT_SEED, cloud.seeds, 1),
    ]
    gl.bindVertexArray(null)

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
    const gl = this.gl
    for (const buffer of this.cloudBuffers) gl.deleteBuffer(buffer)
    gl.deleteBuffer(this.ringBuffer)
    gl.deleteVertexArray(this.pointsArray)
    gl.deleteVertexArray(this.ringArray)
    gl.deleteProgram(this.pointsProgram)
    gl.deleteProgram(this.ringProgram)
    // Give the context back now; browsers allow only a handful at a time.
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    canvas.remove()
  }

  // ── Geometry ──────────────────────────────────────────────────────────────

  /** Uploads one attribute of the vertex array that is bound. Bytes reach the shader as plain numbers. */
  private attribute(location: number, data: Float32Array | Uint8Array, size: number): WebGLBuffer {
    const gl = this.gl
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, data instanceof Uint8Array ? gl.UNSIGNED_BYTE : gl.FLOAT, false, 0, 0)
    return buffer
  }

  /** Picks how many points to draw and how large, from the size of the canvas in device pixels. */
  private chooseDetail(): void {
    if (this.height === 0 || !this.cloud) return
    const pixelsPerMetre = (this.height * this.pixelRatio) / this.viewHeight()
    const levels = this.cloud.levels
    let level = levels[0]
    for (const candidate of levels) {
      if (candidate.spacing * pixelsPerMetre >= MIN_GAP) level = candidate
    }
    this.drawCount = level.count
    this.pointSize = clamp(level.spacing * pixelsPerMetre * FILL, 1.35, 4)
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
    if (width === this.width && height === this.height && ratio === this.pixelRatio) return
    this.width = width
    this.height = height
    this.pixelRatio = ratio
    this.canvas.width = Math.round(width * ratio)
    this.canvas.height = Math.round(height * ratio)

    const distance = this.viewHeight() / 2 / Math.tan(FOV / 2)
    perspective(this.projection, FOV, width / height, distance - 1.5, distance + 1.5)
    lookAt(this.view, 0, CENTER_Y + distance * Math.sin(PITCH), distance * Math.cos(PITCH), 0, CENTER_Y, 0)

    this.chooseDetail()
    // Resizing clears the canvas: draw again before the browser paints.
    this.render()
  }

  // ── Frames ────────────────────────────────────────────────────────────────

  private get awake(): boolean {
    return this.onScreen && document.visibilityState === 'visible' && !this.disposed && !this.lost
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
      if (Math.abs(this.spin) > 0.05) {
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

  /** Where the figure stands right now, seen from the camera. */
  private place(): Float32Array {
    return multiply(this.modelView, this.view, turntable(this.scratch, this.yaw + this.introTurn(), this.tilt, CENTER_Y))
  }

  private render(): void {
    if (this.disposed || this.lost || this.width === 0 || !this.cloud) return
    const gl = this.gl
    const modelView = this.place()

    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT)

    const ring = this.ringUniforms
    gl.useProgram(this.ringProgram)
    gl.uniformMatrix4fv(ring.uModelView, false, modelView)
    gl.uniformMatrix4fv(ring.uProjection, false, this.projection)
    gl.uniform3fv(ring.uLine, this.line)
    gl.uniform3fv(ring.uAccent, this.accent)
    gl.uniform1f(ring.uRadius, RING_RADIUS)
    gl.uniform1f(ring.uDraw, this.ringDraw)
    gl.uniform1f(ring.uOpacity, this.ringOpacity)
    gl.bindVertexArray(this.ringArray)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    const points = this.pointsUniforms
    gl.useProgram(this.pointsProgram)
    gl.uniformMatrix4fv(points.uModelView, false, modelView)
    gl.uniformMatrix4fv(points.uProjection, false, this.projection)
    gl.uniform4fv(points.uTint, this.tint)
    gl.uniform2fv(points.uShape, this.shape)
    gl.uniform1f(points.uPoint, this.pointSize)
    gl.uniform1f(points.uScan, this.scan)
    gl.uniform1f(points.uBand, this.bandStrength)
    gl.uniform3fv(points.uBandColor, this.band)
    gl.uniform1f(points.uGhost, GHOST)
    gl.uniform1f(points.uOpacity, this.opacity)
    gl.bindVertexArray(this.pointsArray)
    gl.drawArrays(gl.POINTS, 0, this.drawCount)
    gl.bindVertexArray(null)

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

  /** Sets everything the arrival animates for a moment `time` seconds into it. */
  private setIntro(time: number): void {
    this.introTime = time
    // The band is the figure's tone pushed half way to white.
    for (let i = 0; i < 3; i++) this.band[i] = 0.5 + 0.5 * this.accent[i]

    if (time >= INTRO_TIME) {
      this.scan = -10
      this.bandStrength = 0
      this.opacity = 1
      this.ringDraw = 1.05
      this.ringOpacity = 1
      return
    }

    const sweep = clamp((time - SWEEP_START) / SWEEP_TIME, 0, 1)
    const settle = clamp((time - SWEEP_START - SWEEP_TIME) / SETTLE_TIME, 0, 1)
    const pulse = Math.sin(Math.PI * settle) * (1 - settle)
    this.scan = SWEEP_FROM + (SWEEP_TO - SWEEP_FROM) * easeInOut(sweep)
    // The band fades in as it starts and out once it has landed on the ring.
    this.bandStrength = clamp((time - SWEEP_START) / 0.12, 0, 1) * (1 - settle)
    // The whole figure fades in, and gives one small pulse as the scan lands; the ring answers it.
    this.opacity = clamp(time / 0.3, 0, 1) * (1 + 0.22 * pulse)
    this.ringDraw = 1.05 * easeOut(clamp(time / 0.55, 0, 1))
    this.ringOpacity = clamp(time / 0.2, 0, 1) * (1 + 0.9 * pulse)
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
    if (!this.interactive || (event.pointerType === 'mouse' && event.button !== 0)) return
    // A second finger, or a press whose release was never seen, starts over.
    this.releasePointer()
    // A press stops the figure where it is.
    this.spin = 0
    this.keyTurn = 0
    this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: this.yaw, dragging: false, lastX: event.clientX, lastTime: event.timeStamp }
    // A finger stays with the element it touched; a mouse has to be held on to, or its release outside the canvas is missed.
    if (event.pointerType === 'mouse') this.canvas.setPointerCapture(event.pointerId)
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
        this.releasePointer()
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
      this.spin += (speed - this.spin) * Math.min(1, elapsed / 40)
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
    if (this.canvas.hasPointerCapture(pointer.id)) this.canvas.releasePointerCapture(pointer.id)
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
    const heading = this.yaw + this.keyTurn
    if (event.key === 'ArrowLeft') turn = -KEY_TURN
    else if (event.key === 'ArrowRight') turn = KEY_TURN
    // Home: the shortest way back to the front.
    else if (event.key === 'Home') turn = 2 * Math.PI * Math.round(heading / (2 * Math.PI)) - heading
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
    if (!this.cloud) return 0
    const rect = this.canvas.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top
    const matrix = multiply(this.scratch, this.projection, this.place())
    const { positions, regions } = this.cloud
    const at = this.projected

    let nearest = Infinity
    for (let i = 0; i < this.drawCount; i++) {
      project(matrix, positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2], at)
      const dx = (at[0] + 1) * 0.5 * rect.width - x
      const dy = (1 - at[1]) * 0.5 * rect.height - y
      if (dx * dx + dy * dy < nearest) nearest = dx * dx + dy * dy
    }
    if (nearest > PICK_RADIUS * PICK_RADIUS) return 0

    // Among the points about as near to the tap as the nearest one, the front-most.
    const reach = (Math.sqrt(nearest) + 5) ** 2
    let best = -1
    let bestDepth = Infinity
    for (let i = 0; i < this.drawCount; i++) {
      project(matrix, positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2], at)
      const dx = (at[0] + 1) * 0.5 * rect.width - x
      const dy = (1 - at[1]) * 0.5 * rect.height - y
      if (dx * dx + dy * dy <= reach && at[2] < bestDepth) {
        bestDepth = at[2]
        best = i
      }
    }
    return best < 0 ? 0 : regions[best]
  }

  private readonly onContextLost = (event: Event): void => {
    event.preventDefault()
    if (this.disposed) return
    this.lost = true
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.onLost()
  }
}
