/**
 * The point cloud of the hologram: an even, blue-noise scatter on the surface
 * of the procedural figure. Every point carries its surface normal and the
 * region it belongs to (head and neck, or one of the five data segments).
 *
 * How it is made:
 *
 * 1. Octree. Space around the half figure is cut into 10 cm cells and each is
 *    split three times, keeping only cells the surface can pass through. The
 *    field is a sum of bounded terms, so "can pass through" is exact, and each
 *    cell remembers the handful of primitives that matter inside it.
 * 2. Candidates. A random point in every 12.5 mm leaf, on either side of the
 *    body, is dropped onto the surface along the field's gradient (Newton
 *    steps on ln S, which is close to linear in distance).
 * 3. Thinning. Leaves are visited in random order and a candidate is kept only
 *    if no kept point lies within `spacing` of it: a Poisson-disc set, with
 *    no clumps and no bald patches.
 *
 * Everything is driven by one seeded generator, so a build always yields the
 * same cloud. The work is a generator function: run it to the end in one go
 * (`createPointCloud`, about 30 ms on a laptop) or in slices that leave the
 * main thread free between frames (`loadPointCloud`).
 */
import {
  buildKey,
  createFigure,
  F_GX,
  F_GY,
  F_GZ,
  F_LOG,
  F_PART,
  F_SOFT,
  FIELD_SIZE,
  normalizeBuild,
  primitiveDistance,
  primitiveSoftness,
  regionOf,
  sampleField,
  type Figure,
  type HologramBuild,
} from './figure'

export interface PointCloud {
  count: number
  /** x, y, z per point, metres. y is up, the figure faces +z and stands on y = 0. */
  positions: Float32Array
  /** Unit surface normal per point. */
  normals: Float32Array
  /** Region code per point: 0 head and neck, then 1 + index into SEGMENT_IDS. */
  regions: Uint8Array
  /** A random number in [0, 1) per point, for small variations when drawing. */
  seeds: Float32Array
  /** Smallest distance between two points, metres. */
  spacing: number
  /** Height of the figure, metres. */
  height: number
  build: Required<HologramBuild>
}

export interface PointCloudOptions {
  /** Smallest distance between two points, metres. Default 9.5 mm, which gives about 15,000 points. */
  spacing?: number
  /** Seed of the random generator. */
  seed?: number
}

export const DEFAULT_SPACING = 0.0095

// Half-space grid: x from 0 outwards, the mirror image supplies the other side.
const ROOT = 0.1
const LEVELS = 4 // 100, 50, 25, 12.5 mm
const ORIGIN_X = 0
const ORIGIN_Y = -0.06
const ORIGIN_Z = -0.28
const ROOT_NX = 5
const ROOT_NY = 20
const ROOT_NZ = 6
/** A primitive further than this many softness lengths from a cell is ignored inside it. */
const CUT = Number((globalThis as { HOLO_CUT?: number }).HOLO_CUT ?? 5.5)
/** Candidates tried per leaf on each side of the body. */
const CANDIDATES = Number((globalThis as { HOLO_CAND?: number }).HOLO_CAND ?? 2)
/** Newton steps when dropping a candidate onto the surface. */
const MAX_STEPS = 5
/** A candidate is on the surface when its distance estimate is below this, metres. */
const TOLERANCE = 0.00015

/** Small, fast, well-distributed generator (mulberry32). Returns numbers in [0, 1). */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Leaves {
  count: number
  /** Centre of each leaf, xyz. */
  centers: Float32Array
  /** Start of each leaf's primitive list in `lists`, plus one final end. */
  offsets: Int32Array
  lists: Int32Array
  /** Furthest any leaf reaches along x, and the range they cover along y and z. */
  maxX: number
  minY: number
  maxY: number
  minZ: number
  maxZ: number
}

/** The leaves of the octree that the surface can cross, in the x ≥ 0 half. */
function collectLeaves(figure: Figure): Leaves {
  const data = figure.data
  const count = figure.count
  const softness = Float64Array.from({ length: count }, (_, i) => primitiveSoftness(data, i))
  const sizes: number[] = []
  const reach: Float64Array[] = [] // cell radius in softness lengths, per primitive, per level
  const grow: Float64Array[] = [] // exp of that
  const scratch: Int32Array[] = []
  for (let level = 0; level < LEVELS; level++) {
    const size = ROOT / 2 ** level
    const radius = (size * Math.sqrt(3)) / 2
    sizes.push(size)
    reach.push(softness.map((k) => radius / k))
    grow.push(softness.map((k) => Math.exp(radius / k)))
    scratch.push(new Int32Array(count))
  }

  let centers = new Float32Array(3 * 4096)
  let offsets = new Int32Array(4096 + 1)
  let lists = new Int32Array(4096 * 6)
  let leafCount = 0
  let listLength = 0

  const visit = (level: number, cx: number, cy: number, cz: number, list: Int32Array, n: number) => {
    const within = reach[level]
    const e = grow[level]
    const kept = scratch[level]
    let m = 0
    let upper = 0 // the most S can be anywhere in the cell
    let lower = 0 // the least
    for (let j = 0; j < n; j++) {
      const i = list[j]
      const exponent = primitiveDistance(data, i, cx, cy, cz) / softness[i]
      // Out of reach of the whole cell: it adds nothing here or further down.
      if (exponent - within[i] > CUT) continue
      const weight = Math.exp(-exponent)
      upper += weight * e[i]
      lower += weight / e[i]
      kept[m++] = i
    }
    if (upper < 1 || lower > 1) return

    if (level === LEVELS - 1) {
      if (leafCount + 1 >= offsets.length) {
        const nextCenters = new Float32Array(centers.length * 2)
        nextCenters.set(centers)
        centers = nextCenters
        const nextOffsets = new Int32Array((offsets.length - 1) * 2 + 1)
        nextOffsets.set(offsets)
        offsets = nextOffsets
      }
      if (listLength + m > lists.length) {
        const nextLists = new Int32Array(Math.max(lists.length * 2, listLength + m))
        nextLists.set(lists)
        lists = nextLists
      }
      centers[leafCount * 3] = cx
      centers[leafCount * 3 + 1] = cy
      centers[leafCount * 3 + 2] = cz
      offsets[leafCount] = listLength
      for (let j = 0; j < m; j++) lists[listLength + j] = kept[j]
      listLength += m
      leafCount += 1
      offsets[leafCount] = listLength
      return
    }

    const q = sizes[level] / 4
    for (let c = 0; c < 8; c++) {
      visit(level + 1, cx + (c & 1 ? q : -q), cy + (c & 2 ? q : -q), cz + (c & 4 ? q : -q), kept, m)
    }
  }

  for (let ix = 0; ix < ROOT_NX; ix++) {
    for (let iy = 0; iy < ROOT_NY; iy++) {
      for (let iz = 0; iz < ROOT_NZ; iz++) {
        visit(0, ORIGIN_X + (ix + 0.5) * ROOT, ORIGIN_Y + (iy + 0.5) * ROOT, ORIGIN_Z + (iz + 0.5) * ROOT, figure.all, count)
      }
    }
  }

  const half = sizes[LEVELS - 1] / 2
  let maxX = 0
  let minY = Infinity
  let maxY = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (let i = 0; i < leafCount; i++) {
    maxX = Math.max(maxX, centers[i * 3] + half)
    minY = Math.min(minY, centers[i * 3 + 1] - half)
    maxY = Math.max(maxY, centers[i * 3 + 1] + half)
    minZ = Math.min(minZ, centers[i * 3 + 2] - half)
    maxZ = Math.max(maxZ, centers[i * 3 + 2] + half)
  }
  return { count: leafCount, centers, offsets, lists, maxX, minY, maxY, minZ, maxZ }
}

/** Everything the thinning pass reads and writes, so that its loop can be a plain function. */
interface Work {
  figure: Figure
  leaves: Leaves
  /** Leaf indices in the order they are visited. */
  order: Int32Array
  random: () => number
  spacing: number
  leafSize: number
  // Uniform grid over the whole figure for the "is anything within `spacing`" test:
  // each cell heads a chain of the points inside it.
  minX: number
  minY: number
  minZ: number
  gx: number
  gy: number
  gz: number
  heads: Int32Array
  next: Int32Array
  positions: Float32Array
  normals: Float32Array
  regions: Uint8Array
  seeds: Float32Array
  count: number
  field: Float64Array
}

/** True when a kept point lies within `spacing` of the position. */
function crowded(work: Work, x: number, y: number, z: number): boolean {
  const { spacing, gx, gy, gz, heads, next, positions } = work
  const spacing2 = spacing * spacing
  const cx = Math.floor((x - work.minX) / spacing)
  const cy = Math.floor((y - work.minY) / spacing)
  const cz = Math.floor((z - work.minZ) / spacing)
  const x1 = Math.min(gx - 1, cx + 1)
  const y1 = Math.min(gy - 1, cy + 1)
  const z1 = Math.min(gz - 1, cz + 1)
  for (let ix = Math.max(0, cx - 1); ix <= x1; ix++) {
    for (let iy = Math.max(0, cy - 1); iy <= y1; iy++) {
      const row = (ix * gy + iy) * gz
      for (let iz = Math.max(0, cz - 1); iz <= z1; iz++) {
        for (let p = heads[row + iz]; p >= 0; p = next[p]) {
          const dx = positions[p * 3] - x
          const dy = positions[p * 3 + 1] - y
          const dz = positions[p * 3 + 2] - z
          if (dx * dx + dy * dy + dz * dz < spacing2) return true
        }
      }
    }
  }
  return false
}

/** Tries the candidates of the leaves `order[from]` to `order[to - 1]`. */
function thin(work: Work, from: number, to: number): void {
  const { figure, leaves, order, random, spacing, leafSize, field, positions, normals, regions, seeds, heads, next } = work
  const { centers, offsets, lists } = leaves
  const { minX, minY, minZ, gy, gz } = work
  const maxStep = leafSize * 2
  let count = work.count

  for (let o = from; o < to; o++) {
    const leaf = order[o]
    const start = offsets[leaf]
    const end = offsets[leaf + 1]
    const cx = centers[leaf * 3]
    const cy = centers[leaf * 3 + 1]
    const cz = centers[leaf * 3 + 2]

    // The field at the centre of the leaf. Where it sees one clean sheet of
    // surface, a candidate's first step can be read off this one sample, and
    // the many candidates that lose to a neighbour cost no evaluation at all.
    sampleField(figure, cx, cy, cz, field, lists, start, end)
    const centerLog = field[F_LOG]
    const centerX = field[F_GX]
    const centerY = field[F_GY]
    const centerZ = field[F_GZ]
    const center2 = centerX * centerX + centerY * centerY + centerZ * centerZ
    const steep = Math.sqrt(center2) * field[F_SOFT] // 1 next to a single primitive, less between two
    const linear = centerLog !== -Infinity && steep > 0.6 && Math.abs(centerLog) * field[F_SOFT] < leafSize * steep

    for (let c = 0; c < CANDIDATES * 2; c++) {
      // Work in the modelled half (x ≥ 0); mirror at the end.
      const side = c & 1 ? -1 : 1
      let x = cx + (random() - 0.5) * leafSize
      let y = cy + (random() - 0.5) * leafSize
      let z = cz + (random() - 0.5) * leafSize

      if (linear) {
        const scale = (centerLog + centerX * (x - cx) + centerY * (y - cy) + centerZ * (z - cz)) / center2
        x = Math.abs(x - scale * centerX)
        y -= scale * centerY
        z -= scale * centerZ
        if (crowded(work, side * x, y, z)) continue
      }

      let onSurface = false
      for (let step = 0; step < MAX_STEPS; step++) {
        sampleField(figure, x, y, z, field, lists, start, end)
        const value = field[F_LOG]
        const g2 = field[F_GX] * field[F_GX] + field[F_GY] * field[F_GY] + field[F_GZ] * field[F_GZ]
        if (!(g2 > 1e-12) || value === -Infinity) break
        if (Math.abs(value) * field[F_SOFT] < TOLERANCE) {
          onSurface = true
          break
        }
        // Newton step on ln S, limited so a flat spot in the field cannot throw the point away.
        let scale = value / g2
        const length = Math.abs(scale) * Math.sqrt(g2)
        if (length > maxStep) scale *= maxStep / length
        x = Math.abs(x - scale * field[F_GX])
        y -= scale * field[F_GY]
        z -= scale * field[F_GZ]
        // Most candidates lose to a neighbour: find out before polishing the position.
        if (step === 0 && !linear && crowded(work, side * x, y, z)) break
      }
      if (!onSurface) continue

      const wx = side * x
      if (crowded(work, wx, y, z)) continue

      const inv = 1 / Math.hypot(field[F_GX], field[F_GY], field[F_GZ])
      positions[count * 3] = wx
      positions[count * 3 + 1] = y
      positions[count * 3 + 2] = z
      // ln S rises into the body, so the normal is the gradient reversed.
      normals[count * 3] = -field[F_GX] * inv * side
      normals[count * 3 + 1] = -field[F_GY] * inv
      normals[count * 3 + 2] = -field[F_GZ] * inv
      regions[count] = regionOf(field[F_PART], wx)
      seeds[count] = random()

      const cellIndex = (Math.floor((wx - minX) / spacing) * gy + Math.floor((y - minY) / spacing)) * gz + Math.floor((z - minZ) / spacing)
      next[count] = heads[cellIndex]
      heads[cellIndex] = count
      count += 1
      // The chain heads are read through `work`, the count only at the end of the batch.
      work.count = count
    }
  }
}

/** Leaves handled between two yields of the generator. */
const BATCH = 384

/**
 * Builds the cloud step by step. Each `next()` does a bounded amount of work
 * and yields the fraction done; the final value is the cloud.
 */
export function* generatePointCloud(build?: HologramBuild | null, options: PointCloudOptions = {}): Generator<number, PointCloud, void> {
  const spacing = options.spacing ?? DEFAULT_SPACING
  const random = seededRandom(options.seed ?? 0x50a4)
  const normalized = normalizeBuild(build)
  const figure = createFigure(normalized)
  yield 0

  const leaves = collectLeaves(figure)
  const leafSize = ROOT / 2 ** (LEVELS - 1)
  yield 0.25

  // Visit the leaves in random order, so thinning has no direction.
  const order = new Int32Array(leaves.count)
  for (let i = 0; i < order.length; i++) order[i] = i
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const swap = order[i]
    order[i] = order[j]
    order[j] = swap
  }

  const pad = 2 * leafSize
  const gx = Math.ceil((2 * (leaves.maxX + pad)) / spacing) + 1
  const gy = Math.ceil((leaves.maxY - leaves.minY + 2 * pad) / spacing) + 1
  const gz = Math.ceil((leaves.maxZ - leaves.minZ + 2 * pad) / spacing) + 1
  // No more points can be kept than candidates are tried.
  const capacity = leaves.count * CANDIDATES * 2
  const work: Work = {
    figure,
    leaves,
    order,
    random,
    spacing,
    leafSize,
    minX: -leaves.maxX - pad,
    minY: leaves.minY - pad,
    minZ: leaves.minZ - pad,
    gx,
    gy,
    gz,
    heads: new Int32Array(gx * gy * gz).fill(-1),
    next: new Int32Array(capacity),
    positions: new Float32Array(capacity * 3),
    normals: new Float32Array(capacity * 3),
    regions: new Uint8Array(capacity),
    seeds: new Float32Array(capacity),
    count: 0,
    field: new Float64Array(FIELD_SIZE),
  }

  for (let from = 0; from < order.length; from += BATCH) {
    thin(work, from, Math.min(order.length, from + BATCH))
    yield 0.25 + (0.75 * from) / order.length
  }

  const count = work.count
  return {
    count,
    positions: work.positions.slice(0, count * 3),
    normals: work.normals.slice(0, count * 3),
    regions: work.regions.slice(0, count),
    seeds: work.seeds.slice(0, count),
    spacing,
    height: figure.height,
    build: normalized,
  }
}

/** The cloud, computed in one go. */
export function createPointCloud(build?: HologramBuild | null, options?: PointCloudOptions): PointCloud {
  const work = generatePointCloud(build, options)
  for (;;) {
    const step = work.next()
    if (step.done) return step.value
  }
}

const cache = new Map<string, Promise<PointCloud>>()
const CACHE_SIZE = 4

const nextTask = (): Promise<void> =>
  new Promise((resolve) => {
    // A message task runs after the browser has had the chance to paint and handle input.
    if (typeof MessageChannel === 'undefined') {
      setTimeout(resolve, 0)
      return
    }
    const channel = new MessageChannel()
    channel.port1.onmessage = () => {
      channel.port1.close()
      resolve()
    }
    channel.port2.postMessage(null)
  })

/**
 * The cloud for a build, computed once and shared. The work runs in slices of
 * a few milliseconds so that it never holds a frame back.
 */
export function loadPointCloud(build?: HologramBuild | null, sliceMs = 6): Promise<PointCloud> {
  const key = buildKey(build)
  const cached = cache.get(key)
  if (cached) {
    // Refresh its place in the queue.
    cache.delete(key)
    cache.set(key, cached)
    return cached
  }

  const promise = (async () => {
    const work = generatePointCloud(build)
    for (;;) {
      const until = performance.now() + sliceMs
      let step = work.next()
      while (!step.done && performance.now() < until) step = work.next()
      if (step.done) return step.value
      await nextTask()
    }
  })()
  promise.catch(() => cache.delete(key))

  cache.set(key, promise)
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value as string)
  return promise
}
