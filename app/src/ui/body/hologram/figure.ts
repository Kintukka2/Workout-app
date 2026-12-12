/**
 * The procedural body behind BodyHologram.
 *
 * The figure is an implicit surface built from round cones (capsules with two
 * radii) and ellipsoids. Each primitive has its own softness and they are
 * summed as soft objects:
 *
 *   S(p) = Σ exp(-dᵢ(p) / kᵢ)      surface where S = 1, inside where S > 1
 *
 * dᵢ is the distance to primitive i and kᵢ how far it melts into its
 * neighbours. The sum is symmetric, so there is no blend order to get wrong,
 * and a primitive more than a few k away contributes nothing, which lets the
 * sampler skip most of the body at any one point.
 *
 * Only the body's left half (x ≥ 0) is modelled; the field is evaluated at
 * |x|. Units are metres, y is up, the figure faces +z and stands on y = 0.
 * Numbers in, numbers out: no DOM and no three.js, so it runs in a unit test.
 */
import type { SegmentId } from '../geometry'

/** Order of the data segments. A point's region code is its index here plus one; 0 is head and neck. */
export const SEGMENT_IDS: readonly SegmentId[] = ['right_arm', 'left_arm', 'torso', 'right_leg', 'left_leg']

/** Number of region codes: head and neck, then the five segments. */
export const REGION_COUNT = 6

export const PART_NONE = 0
export const PART_TORSO = 1
export const PART_ARM = 2
export const PART_LEG = 3

/** Region code of a point on a primitive of `part` at lateral position `x`. The body's left is +x. */
export function regionOf(part: number, x: number): number {
  if (part === PART_TORSO) return 3
  if (part === PART_ARM) return x < 0 ? 1 : 2
  if (part === PART_LEG) return x < 0 ? 4 : 5
  return 0
}

/** Multipliers on the figure's radii. 1 is the reference athletic build. */
export interface HologramBuild {
  /** Shoulder breadth and upper chest. */
  shoulders?: number
  /** Waist girth, and a share of the hips. */
  waist?: number
  /** Girth of arms and legs. */
  limbs?: number
}

export const BUILD_MIN = 0.8
export const BUILD_MAX = 1.2

const clampBuild = (value: number | undefined) => {
  if (value == null || !Number.isFinite(value)) return 1
  return Math.round(Math.min(BUILD_MAX, Math.max(BUILD_MIN, value)) * 100) / 100
}

/** Defaults filled in, clamped to 0.8–1.2 and rounded to 0.01 so equal builds share one point cloud. */
export function normalizeBuild(build?: HologramBuild | null): Required<HologramBuild> {
  return { shoulders: clampBuild(build?.shoulders), waist: clampBuild(build?.waist), limbs: clampBuild(build?.limbs) }
}

export function buildKey(build?: HologramBuild | null): string {
  const b = normalizeBuild(build)
  return `${b.shoulders}/${b.waist}/${b.limbs}`
}

// ── Primitives ──────────────────────────────────────────────────────────────

/*
 * One primitive is a round cone along its local x axis, from 0 to `len`, with
 * radius `ra` at the start and `rb` at the end (a sphere when `len` is 0).
 * `M` takes a world offset from `o` into that local frame; a stretched frame
 * gives ellipsoids and flattened sections. `lip` scales the local distance
 * back so that it never overestimates the world distance.
 */
const O = 0 // origin, 3
const M = 3 // world → local, 9, row major
const LEN = 12
const RA = 13
const RB = 14
const SIN = 15 // (ra - rb) / len
const COS = 16
const A2 = 17 // len² - (ra - rb)²
const C2 = 18 // sign(ra - rb) · (ra - rb)²
const LIP = 19
const K = 20
const LIP_K = 21 // lip / k: turns a local distance into an exponent
export const STRIDE = 22

/** Exponent beyond which a primitive's weight is treated as zero. */
const FAR = 11.5

export interface Figure {
  /** Number of primitives. */
  count: number
  /** `count` × STRIDE numbers. */
  data: Float64Array
  /** PART_* of each primitive. */
  part: Uint8Array
  /** Every primitive index, for evaluating without culling. */
  all: Int32Array
  /** Total height in metres. */
  height: number
}

type V3 = readonly [number, number, number]

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s]
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: V3): V3 => mul(a, 1 / Math.hypot(a[0], a[1], a[2]))
/** `a` plus `b` scaled: a point reached by walking `s` along `b`. */
const along = (a: V3, b: V3, s: number): V3 => add(a, mul(b, s))

const UPRIGHT: [V3, V3, V3] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
]

/** Orthonormal frame whose first axis is `u` and whose second leans towards `hint`. */
function frame(u: V3, hint: V3): [V3, V3, V3] {
  const e0 = unit(u)
  let v = sub(hint, mul(e0, dot(hint, e0)))
  if (Math.hypot(v[0], v[1], v[2]) < 1e-6) v = Math.abs(e0[1]) < 0.9 ? cross(e0, [0, 1, 0]) : cross(e0, [1, 0, 0])
  const e1 = unit(v)
  return [e0, e1, cross(e0, e1)]
}

class Builder {
  private rows: number[] = []
  private parts: number[] = []

  private push(part: number, k: number, o: V3, axes: [V3, V3, V3], scale: V3, len: number, ra: number, rb: number, lip: number) {
    const rr = ra - rb
    const sin = len > 0 ? rr / len : 0
    const cos = Math.sqrt(Math.max(0, 1 - sin * sin))
    // In the order of the field offsets above.
    this.rows.push(...o, ...mul(axes[0], scale[0]), ...mul(axes[1], scale[1]), ...mul(axes[2], scale[2]))
    this.rows.push(len, ra, rb, sin, cos, len * len - rr * rr, Math.sign(rr) * rr * rr, lip, k, lip / k)
    this.parts.push(part)
  }

  /**
   * Round cone from `a` (radius `ra`) to `b` (radius `rb`). `flat` squashes the
   * cross-section along a direction: 0.7 leaves 70% of the radius there.
   */
  cone(part: number, k: number, a: V3, b: V3, ra: number, rb: number, flat?: { along: V3; ratio: number }) {
    const axis = sub(b, a)
    const len = Math.hypot(axis[0], axis[1], axis[2])
    // A cone whose larger end swallows the smaller one is just a sphere.
    if (len <= Math.abs(ra - rb) + 1e-9) {
      const big = ra >= rb ? a : b
      this.push(part, k, big, UPRIGHT, [1, 1, 1], 0, Math.max(ra, rb), Math.max(ra, rb), 1)
      return
    }
    const ratio = flat?.ratio ?? 1
    const axes = frame(axis, flat?.along ?? [0, 0, 1])
    this.push(part, k, a, axes, [1, 1 / ratio, 1], len, ra, rb, Math.min(1, ratio))
  }

  /** Ellipsoid at `c` with `radii` along `u`, then towards `v`, then across both. Axis-aligned by default. */
  blob(part: number, k: number, c: V3, radii: V3, u: V3 = [1, 0, 0], v: V3 = [0, 1, 0]) {
    const axes = frame(u, v)
    this.push(part, k, c, axes, [1 / radii[0], 1 / radii[1], 1 / radii[2]], 0, 1, 1, Math.min(radii[0], radii[1], radii[2]))
  }

  build(height: number): Figure {
    const count = this.parts.length
    return {
      count,
      data: Float64Array.from(this.rows),
      part: Uint8Array.from(this.parts),
      all: Int32Array.from({ length: count }, (_, i) => i),
      height,
    }
  }
}

/** Standing height of the reference figure, metres. */
export const FIGURE_HEIGHT = 1.8

/**
 * The body in a relaxed stand: feet under the hips, arms hanging a little away
 * from the trunk, palms turned in. Proportions are those of an athletic adult
 * 1.80 m tall; `build` scales shoulder breadth, waist and limb girth.
 */
export function createFigure(build?: HologramBuild | null): Figure {
  const { shoulders: S, waist: W, limbs: L } = normalizeBuild(build)
  const b = new Builder()

  // How strongly each build factor reaches the neighbouring parts.
  const chest = 1 + 0.55 * (S - 1)
  const ribs = 1 + 0.7 * (W - 1)
  const hips = 1 + 0.45 * (W - 1)
  const belly = 1 + 0.5 * (W - 1)
  const ends = 1 + 0.3 * (L - 1) // hands and feet follow the limbs only a little
  const seat = 1 + 0.35 * (L - 1) + 0.25 * (W - 1)

  const X: V3 = [1, 0, 0]
  const Y: V3 = [0, 1, 0]
  const Z: V3 = [0, 0, 1]

  // ── Trunk ────────────────────────────────────────────────────────────────
  // Pelvis, waist and ribcage: a column of elliptical sections, wider than it is deep.
  b.blob(PART_TORSO, 0.014, [0, 0.975, -0.004], [0.155 * hips, 0.125, 0.098 * belly])
  b.cone(PART_TORSO, 0.014, [0, 1.02, 0], [0, 1.15, -0.002], 0.14 * hips, 0.134 * W, { along: Z, ratio: 0.65 * belly })
  b.cone(PART_TORSO, 0.014, [0, 1.15, -0.002], [0, 1.33, -0.012], 0.135 * ribs, 0.15 * chest, { along: Z, ratio: 0.74 })
  // Chest and upper back give the trunk its depth in profile.
  b.blob(PART_TORSO, 0.012, [0.07 * chest, 1.335, 0.063], [0.088 * chest, 0.066, 0.031], [0.95, 0, -0.3], Y)
  b.blob(PART_TORSO, 0.012, [0.07 * chest, 1.315, -0.08], [0.078 * chest, 0.118, 0.044], [0.96, 0, 0.27], Y)
  // Shoulder girdle, the slope of the trapezius from the neck, and the nape between its two sides.
  const shoulderX = 0.182 * S
  b.cone(PART_TORSO, 0.012, [0, 1.44, -0.014], [shoulderX - 0.028, 1.438, -0.014], 0.05, 0.045)
  b.cone(PART_TORSO, 0.011, [0.026, 1.542, -0.03], [shoulderX - 0.045, 1.474, -0.028], 0.04, 0.035)
  b.blob(PART_TORSO, 0.011, [0, 1.5, -0.044], [0.062, 0.062, 0.044])
  // Collar: the trunk reaches up to where the neck begins, front and back.
  b.blob(PART_TORSO, 0.011, [0, 1.452, 0.004], [0.085, 0.045, 0.058])
  // Seat.
  b.blob(PART_TORSO, 0.012, [0.072, 0.94, -0.06], [0.08 * seat, 0.096, 0.06 * seat])

  // ── Neck and head ────────────────────────────────────────────────────────
  b.cone(PART_NONE, 0.009, [0, 1.5, -0.02], [0, 1.612, -0.005], 0.058, 0.054)
  b.blob(PART_NONE, 0.008, [0, 1.716, -0.012], [0.079, 0.087, 0.098]) // cranium
  b.blob(PART_NONE, 0.008, [0, 1.652, 0.02], [0.068, 0.08, 0.072]) // face
  b.blob(PART_NONE, 0.007, [0.037, 1.62, 0.008], [0.022, 0.03, 0.04]) // angle of the jaw
  b.blob(PART_NONE, 0.006, [0, 1.59, 0.058], [0.03, 0.022, 0.026]) // chin
  b.cone(PART_NONE, 0.004, [0, 1.69, 0.087], [0, 1.664, 0.099], 0.008, 0.011) // nose

  // ── Leg ──────────────────────────────────────────────────────────────────
  const hip: V3 = [0.09, 0.905, 0]
  const knee: V3 = [0.099, 0.512, 0.012]
  const ankle: V3 = [0.106, 0.1, -0.012]
  b.cone(PART_LEG, 0.011, hip, knee, 0.085 * L, 0.053 * L) // thigh
  b.blob(PART_LEG, 0.01, [0.058, 0.755, 0.004], [0.043 * L, 0.14, 0.058 * L]) // adductors
  b.blob(PART_LEG, 0.01, [0.098, 0.735, 0.034], [0.054 * L, 0.17, 0.047 * L]) // quadriceps
  b.blob(PART_LEG, 0.01, [0.092, 0.71, -0.032], [0.054 * L, 0.18, 0.044 * L]) // hamstrings
  b.blob(PART_LEG, 0.008, [0.099, 0.508, 0.036], [0.034 * L, 0.04, 0.026 * L]) // kneecap
  b.cone(PART_LEG, 0.009, [0.099, 0.49, 0.012], ankle, 0.049 * L, 0.033 * L) // shin
  b.blob(PART_LEG, 0.009, [0.086, 0.355, -0.034], [0.041 * L, 0.105, 0.045 * L]) // calf, inner head
  b.blob(PART_LEG, 0.009, [0.119, 0.375, -0.03], [0.037 * L, 0.095, 0.041 * L]) // calf, outer head
  // The foot points a few degrees out.
  const toeOut = 0.14
  const foot = (dx: number, y: number, dz: number): V3 => [
    ankle[0] + dx * Math.cos(toeOut) + dz * Math.sin(toeOut),
    y,
    ankle[2] - dx * Math.sin(toeOut) + dz * Math.cos(toeOut),
  ]
  const footAxis: V3 = [Math.sin(toeOut), 0, Math.cos(toeOut)]
  b.blob(PART_LEG, 0.007, foot(-0.002, 0.04, -0.03), [0.04 * ends, 0.036, 0.033 * ends], footAxis, Y) // heel
  b.cone(PART_LEG, 0.007, foot(0, 0.034, -0.012), foot(0.006, 0.031, 0.125), 0.04 * ends, 0.046 * ends, { along: Y, ratio: 0.68 }) // sole
  b.cone(PART_LEG, 0.007, foot(0, 0.094, 0.004), foot(0.004, 0.054, 0.085), 0.034 * ends, 0.03 * ends) // instep
  b.blob(PART_LEG, 0.006, foot(0.008, 0.026, 0.15), [0.048 * ends, 0.022, 0.048 * ends], footAxis, Y) // toes

  // ── Arm ──────────────────────────────────────────────────────────────────
  const shoulder: V3 = [shoulderX, 1.437, -0.012]
  const elbow: V3 = [shoulderX + 0.084, 1.135, -0.006]
  const wrist: V3 = [shoulderX + 0.124, 0.885, 0.04]
  const upperArm = unit(sub(elbow, shoulder))
  const foreArm = unit(sub(wrist, elbow))
  b.blob(PART_ARM, 0.011, [shoulderX + 0.006, 1.425, -0.012], [0.078, 0.055 * (1 + 0.5 * (L - 1)), 0.061], [0.2, -0.98, 0], X) // deltoid
  b.cone(PART_ARM, 0.009, along(shoulder, upperArm, 0.05), elbow, 0.045 * L, 0.037 * L) // upper arm
  b.blob(PART_ARM, 0.009, add(along(shoulder, upperArm, 0.15), [0, 0, 0.004]), [0.105, 0.044 * L, 0.049 * L], upperArm, X) // biceps and triceps
  b.blob(PART_ARM, 0.008, add(along(elbow, foreArm, 0.07), [0.002, 0, 0]), [0.085, 0.04 * L, 0.042 * L], foreArm, X) // forearm belly
  // The hand hangs with the thumb forward and the palm turned in and a little back, as a relaxed hand does.
  const handDown = unit([0.06, -0.985, 0.16])
  const [, handWide, palmIn] = frame(handDown, [-0.6, 0, 0.8])
  b.cone(PART_ARM, 0.008, along(elbow, foreArm, 0.018), wrist, 0.04 * L, 0.0275 * ends, { along: palmIn, ratio: 0.85 }) // forearm, flatter at the wrist
  b.blob(PART_ARM, 0.005, along(wrist, handDown, 0.048), [0.05, 0.043 * ends, 0.0155 * ends], handDown, handWide) // palm
  // Fingers as one tapering slab, curling in a little; the thumb lies along its front edge.
  const curl = unit(add(handDown, mul(palmIn, 0.3)))
  const knuckles = add(add(along(wrist, handDown, 0.094), mul(palmIn, 0.004)), mul(handWide, -0.003))
  b.cone(PART_ARM, 0.004, knuckles, along(knuckles, curl, 0.062), 0.037 * ends, 0.025 * ends, { along: palmIn, ratio: 0.34 })
  const thumbBase = add(add(along(wrist, handDown, 0.03), mul(handWide, 0.034)), mul(palmIn, -0.004))
  const thumbTip = add(add(along(wrist, handDown, 0.105), mul(handWide, 0.062)), mul(palmIn, 0.012))
  b.cone(PART_ARM, 0.004, thumbBase, thumbTip, 0.0145 * ends, 0.0105 * ends)

  return b.build(FIGURE_HEIGHT)
}

// ── Field ───────────────────────────────────────────────────────────────────

/**
 * Lower bound of the distance from a point to primitive `i` (negative inside),
 * in metres. `x` must already be mirrored into the modelled half (x ≥ 0).
 */
export function primitiveDistance(data: Float64Array, i: number, x: number, y: number, z: number): number {
  const p = i * STRIDE
  const dx = x - data[p + O]
  const dy = y - data[p + O + 1]
  const dz = z - data[p + O + 2]
  const s = data[p + M] * dx + data[p + M + 1] * dy + data[p + M + 2] * dz
  const ly = data[p + M + 3] * dx + data[p + M + 4] * dy + data[p + M + 5] * dz
  const lz = data[p + M + 6] * dx + data[p + M + 7] * dy + data[p + M + 8] * dz
  const q = ly * ly + lz * lz
  const len = data[p + LEN]
  if (len === 0) return (Math.sqrt(q + s * s) - data[p + RA]) * data[p + LIP]
  const t = s - len
  const kq = data[p + C2] * q
  const a2 = data[p + A2]
  if (a2 * t * Math.abs(t) > kq) return (Math.sqrt(q + t * t) - data[p + RB]) * data[p + LIP]
  if (a2 * s * Math.abs(s) < kq) return (Math.sqrt(q + s * s) - data[p + RA]) * data[p + LIP]
  return (Math.sqrt(q) * data[p + COS] + s * data[p + SIN] - data[p + RA]) * data[p + LIP]
}

/** Softness of primitive `i`, metres. */
export function primitiveSoftness(data: Float64Array, i: number): number {
  return data[i * STRIDE + K]
}

/**
 * S at a point: above 1 inside the body, below 1 outside. `list` restricts
 * the sum to the primitive indices it holds.
 */
export function density(figure: Figure, x: number, y: number, z: number, list: Int32Array = figure.all): number {
  const data = figure.data
  const ax = Math.abs(x)
  let sum = 0
  for (let j = 0; j < list.length; j++) {
    const i = list[j]
    sum += Math.exp(-primitiveDistance(data, i, ax, y, z) / data[i * STRIDE + K])
  }
  return sum
}

/** Slots of the array `sampleField` writes. */
export const F_LOG = 0 // ln S: 0 on the surface, positive inside
export const F_GX = 1 // gradient of ln S
export const F_GY = 2
export const F_GZ = 3
export const F_PART = 4 // PART_* of the primitive that owns the point
export const F_SOFT = 5 // softness around the point, metres: -F_SOFT · F_LOG estimates the distance
export const FIELD_SIZE = 6

/**
 * The field with its gradient at a point, written into `out` (see the F_*
 * slots). The gradient of ln S points into the body; its negative, normalised,
 * is the surface normal. The gradient is analytic, so one call costs little
 * more than `density`.
 */
export function sampleField(
  figure: Figure,
  x: number,
  y: number,
  z: number,
  out: Float64Array,
  list: Int32Array = figure.all,
  start = 0,
  end: number = list.length,
): void {
  const data = figure.data
  const side = x < 0 ? -1 : 1
  const ax = x * side
  let sum = 0
  let gx = 0
  let gy = 0
  let gz = 0
  let soft = 0
  let best = -1
  let bestWeight = 0

  for (let j = start; j < end; j++) {
    const i = list[j]
    const p = i * STRIDE
    const dx = ax - data[p + O]
    const dy = y - data[p + O + 1]
    const dz = z - data[p + O + 2]
    const m0 = data[p + M]
    const m1 = data[p + M + 1]
    const m2 = data[p + M + 2]
    const m3 = data[p + M + 3]
    const m4 = data[p + M + 4]
    const m5 = data[p + M + 5]
    const m6 = data[p + M + 6]
    const m7 = data[p + M + 7]
    const m8 = data[p + M + 8]
    const s = m0 * dx + m1 * dy + m2 * dz
    const ly = m3 * dx + m4 * dy + m5 * dz
    const lz = m6 * dx + m7 * dy + m8 * dz
    const q = ly * ly + lz * lz
    const len = data[p + LEN]
    const t = s - len
    const kq = data[p + C2] * q
    const a2 = data[p + A2]

    // Local distance `d`, and what its unit gradient is made of: `n0` along
    // the axis, `across` times (ly, lz) across it.
    let d: number
    let n0: number
    let across: number
    if (len === 0 || a2 * s * Math.abs(s) < kq) {
      const r = Math.sqrt(q + s * s)
      d = r - data[p + RA]
      across = r > 1e-12 ? 1 / r : 0
      n0 = s * across
    } else if (a2 * t * Math.abs(t) > kq) {
      const r = Math.sqrt(q + t * t)
      d = r - data[p + RB]
      across = r > 1e-12 ? 1 / r : 0
      n0 = t * across
    } else {
      const r = Math.sqrt(q)
      const cos = data[p + COS]
      d = r * cos + s * data[p + SIN] - data[p + RA]
      across = r > 1e-12 ? cos / r : 0
      n0 = data[p + SIN]
    }

    const lipK = data[p + LIP_K]
    const exponent = d * lipK
    // Too far to matter here: a weight under one part in 10⁵.
    if (exponent > FAR) continue
    const weight = Math.exp(-exponent)
    const c = weight * lipK
    const n1 = ly * across
    const n2 = lz * across
    sum += weight
    gx -= c * (m0 * n0 + m3 * n1 + m6 * n2)
    gy -= c * (m1 * n0 + m4 * n1 + m7 * n2)
    gz -= c * (m2 * n0 + m5 * n1 + m8 * n2)
    soft += weight * data[p + K]
    if (weight > bestWeight) {
      bestWeight = weight
      best = i
    }
  }

  if (sum > 0) {
    const inv = 1 / sum
    out[F_LOG] = Math.log(sum)
    out[F_GX] = gx * inv * side
    out[F_GY] = gy * inv
    out[F_GZ] = gz * inv
    out[F_SOFT] = soft * inv
  } else {
    out[F_LOG] = -Infinity
    out[F_GX] = 0
    out[F_GY] = 0
    out[F_GZ] = 0
    out[F_SOFT] = 0
  }
  out[F_PART] = best < 0 ? PART_NONE : figure.part[best]
}

const scratch = new Float64Array(FIELD_SIZE)

/**
 * Signed distance estimate in metres: negative inside, zero on the surface.
 * Close to the true distance near the surface; out of reach of every
 * primitive's softness it is the distance to the nearest primitive, which
 * never overestimates.
 */
export function distance(figure: Figure, x: number, y: number, z: number): number {
  sampleField(figure, x, y, z, scratch)
  if (scratch[F_LOG] !== -Infinity) return -scratch[F_SOFT] * scratch[F_LOG]
  const ax = Math.abs(x)
  let nearest = Infinity
  for (let i = 0; i < figure.count; i++) nearest = Math.min(nearest, primitiveDistance(figure.data, i, ax, y, z))
  return nearest
}
