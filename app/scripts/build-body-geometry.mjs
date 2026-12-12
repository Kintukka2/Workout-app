/**
 * Derives the body-map geometry in `src/ui/body/geometry.ts`.
 *
 *   node scripts/build-body-geometry.mjs            write geometry.ts
 *   node scripts/build-body-geometry.mjs --preview out.svg   also write a labelled SVG to look at
 *
 * Source: the front and back muscle polygons that ship with
 * `react-body-highlighter` (MIT, © 2020 GV79; the polygons originate from
 * react-native-body-highlighter). They are read from the installed package,
 * never copied by hand, and reworked here for SOMA:
 *
 * 1. Regions are mapped to SOMA's `MuscleId`s, and split where the taxonomy
 *    is finer than the source (front / side / rear delts, neck / traps,
 *    upper back / lats, glutes / abductors).
 * 2. Hands and feet are added so the figure is complete.
 * 3. Every plate gets rounded corners.
 * 4. A silhouette is computed for each view by rasterising the plates,
 *    closing the gaps between them and tracing the outline.
 * 5. The same is done per limb for the five body-composition segments.
 *
 * Coordinates: x 0..100 across the figure, y 0 at the top of the head. The
 * front view is seen from the front, so the body's right side is at low x.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const pkg = root + 'node_modules/react-body-highlighter/'
const assets = readFileSync(pkg + 'src/assets/index.ts', 'utf8')
const metadata = readFileSync(pkg + 'src/component/metadata.ts', 'utf8')

// ── Read the source polygons ───────────────────────────────────────────────

const sourceName = {}
for (const match of metadata.matchAll(/^\s+([A-Z_]+): '([a-z-]+)',$/gm)) sourceName[match[1]] = match[2]

function readView(exportName) {
  const start = assets.indexOf(`export const ${exportName}`)
  if (start === -1) throw new Error(`${exportName} not found in react-body-highlighter`)
  const body = assets.slice(start, assets.indexOf('\n];', start))
  const regions = {}
  for (const match of body.matchAll(/muscle: MuscleType\.([A-Z_]+),\s*svgPoints: \[([\s\S]*?)\],\s*\}/g)) {
    const name = sourceName[match[1]]
    regions[name] = [...match[2].matchAll(/'([^']+)'/g)].map((polygon) => {
      const numbers = polygon[1].trim().split(/\s+/).map(Number)
      const points = []
      for (let i = 0; i < numbers.length; i += 2) points.push([numbers[i], numbers[i + 1]])
      return points
    })
  }
  return regions
}

const front = readView('anteriorData')
const back = readView('posteriorData')

// ── Polygon helpers ────────────────────────────────────────────────────────

const mirror = (polygon) => polygon.map(([x, y]) => [100 - x, y]).reverse()
const isLeftOfMid = (polygon) => centroid(polygon)[0] < 50

function centroid(polygon) {
  let area = 0
  let cx = 0
  let cy = 0
  for (let i = 0; i < polygon.length; i++) {
    const [x0, y0] = polygon[i]
    const [x1, y1] = polygon[(i + 1) % polygon.length]
    const cross = x0 * y1 - x1 * y0
    area += cross
    cx += (x0 + x1) * cross
    cy += (y0 + y1) * cross
  }
  if (Math.abs(area) < 1e-9) {
    return [polygon.reduce((s, p) => s + p[0], 0) / polygon.length, polygon.reduce((s, p) => s + p[1], 0) / polygon.length]
  }
  return [cx / (3 * area), cy / (3 * area)]
}

/** Keep the part of a polygon on the left of the directed line a→b, moved `inset` further left. */
function clip(polygon, a, b, inset = 0) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const length = Math.hypot(dx, dy)
  // Left normal in screen coordinates (y down).
  const nx = dy / length
  const ny = -dx / length
  const ox = a[0] + nx * inset
  const oy = a[1] + ny * inset
  const side = ([x, y]) => (x - ox) * nx + (y - oy) * ny
  const out = []
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i]
    const q = polygon[(i + 1) % polygon.length]
    const sp = side(p)
    const sq = side(q)
    if (sp >= 0) out.push(p)
    if (sp >= 0 !== sq >= 0) {
      const t = sp / (sp - sq)
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
    }
  }
  return out
}

/**
 * Split a polygon along a→b into [left part, right part] with a gap between
 * them. "Left" is as seen when walking from a to b on screen: for a line
 * running left to right that is the part above it.
 */
function split(polygon, a, b, gap = 0.9) {
  return [clip(polygon, a, b, gap / 2), clip(polygon, b, a, gap / 2)]
}

/** Split with the line mirrored for polygons on the other half of the figure, so both sides get the same cut. */
function splitSymmetric(polygon, a, b, gap) {
  if (isLeftOfMid(polygon)) {
    // Mirroring flips which side is "left of the line"; swap so the result order is the same.
    const [first, second] = split(polygon, [100 - b[0], b[1]], [100 - a[0], a[1]], gap)
    return [first, second]
  }
  return split(polygon, a, b, gap)
}

/** SVG path with rounded corners. */
function roundedPath(polygon, radius = 1.15) {
  const n = polygon.length
  const f = (v) => (Math.round(v * 10) / 10).toString()
  let d = ''
  for (let i = 0; i < n; i++) {
    const prev = polygon[(i - 1 + n) % n]
    const cur = polygon[i]
    const next = polygon[(i + 1) % n]
    const lenIn = Math.hypot(cur[0] - prev[0], cur[1] - prev[1])
    const lenOut = Math.hypot(next[0] - cur[0], next[1] - cur[1])
    const rIn = Math.min(radius, lenIn * 0.42)
    const rOut = Math.min(radius, lenOut * 0.42)
    const p1 = [cur[0] + ((prev[0] - cur[0]) / lenIn) * rIn, cur[1] + ((prev[1] - cur[1]) / lenIn) * rIn]
    const p2 = [cur[0] + ((next[0] - cur[0]) / lenOut) * rOut, cur[1] + ((next[1] - cur[1]) / lenOut) * rOut]
    d += `${i === 0 ? 'M' : 'L'}${f(p1[0])} ${f(p1[1])}Q${f(cur[0])} ${f(cur[1])} ${f(p2[0])} ${f(p2[1])}`
  }
  return d + 'Z'
}

// ── Map the source to SOMA muscles ─────────────────────────────────────────

/** view → list of { id, polygon }. `id` is a MuscleId or a neutral body part. */
function buildFront() {
  const out = []
  const add = (id, polygons) => polygons.forEach((polygon) => polygon.length >= 3 && out.push({ id, polygon }))

  add('chest', front.chest)
  add('obliques', front.obliques)
  add('abs', front.abs)
  add('biceps', front.biceps)
  add('triceps', front.triceps)
  add('forearms', front.forearm)
  add('calves', front.calves)
  // The source calls the inner-thigh plates "abductors"; anatomically they are the adductors.
  add('adductors', front.abductors)
  add('head', front.head)
  add('knees', front.knees)

  // Neck plate: the inner column is the neck, the slope out to the shoulder is the upper traps.
  for (const polygon of front.neck) {
    const [inner, outer] = splitSymmetric(polygon, [58.6, 46], [58.6, 22])
    add('neck', [inner])
    add('traps', [outer])
  }

  // Deltoid plate: the inner half is the front head, the outer cap the side head.
  for (const polygon of front['front-deltoids']) {
    const [inner, outer] = splitSymmetric(polygon, [76.9, 55], [75.3, 35])
    add('front_delts', [inner])
    add('side_delts', [outer])
  }

  // Quadriceps: the cap of the main plate at the hip is the tensor fasciae latae, an abductor.
  front.quadriceps.forEach((polygon, index) => {
    if (index > 1) return add('quads', [polygon])
    const [lower, upper] = splitSymmetric(polygon, [72.5, 108.2], [61.5, 104.6])
    add('abductors', [upper])
    add('quads', [lower])
  })

  // Hands and feet are not in the source. Drawn to continue the forearm and the shin.
  const hand = [
    [93.6, 102.4],
    [99.4, 101.5],
    [102.4, 104.6],
    [102, 109.2],
    [98.6, 113],
    [94.6, 112.4],
    [92.6, 107.2],
  ]
  const foot = [
    [72.4, 196.6],
    [79.6, 197],
    [81.4, 200],
    [81, 203.6],
    [77.6, 206],
    [72.2, 205.4],
    [70.8, 201],
  ]
  add('hands', [hand, mirror(hand)])
  add('feet', [foot, mirror(foot)])
  return out
}

function buildBack() {
  const out = []
  const add = (id, polygons) => polygons.forEach((polygon) => polygon.length >= 3 && out.push({ id, polygon }))

  add('triceps', back.triceps)
  add('lower_back', back['lower-back'])
  add('forearms', back.forearm)
  add('adductors', back.adductor)
  add('hamstrings', back.hamstring)
  add('calves', [...back.calves, ...back['left-soleus'], ...back['right-soleus']])
  add('head', back.head)
  add('knees', back.knees)

  // Trapezius plate: the strip above the shoulder line is the back of the neck.
  for (const polygon of back.trapezius) {
    const [upper, lower] = split(polygon, [0, 28.1], [100, 28.1])
    add('neck', [upper])
    add('traps', [lower])
  }

  // Deltoid plate: inner half rear head, outer cap side head.
  for (const polygon of back['back-deltoids']) {
    const [inner, outer] = splitSymmetric(polygon, [79.6, 55], [77.4, 36])
    add('rear_delts', [inner])
    add('side_delts', [outer])
  }

  // The source's "upper back" runs from the shoulder blade to the waist: its top is the
  // scapular muscles (upper back), the sweep below is the lats.
  for (const polygon of back['upper-back']) {
    const [upper, lower] = split(polygon, [0, 55.2], [100, 55.2])
    add('upper_back', [upper])
    add('lats', [lower])
  }

  // Gluteal plate: the band along its upper outer edge is gluteus medius, an abductor.
  for (const polygon of back.gluteal) {
    const [lower, upper] = splitSymmetric(polygon, [66.4, 112.9], [52.3, 103.5])
    add('abductors', [upper])
    add('glutes', [lower])
  }

  const hand = [
    [93.4, 109.8],
    [99.6, 108.2],
    [102.4, 111.4],
    [102, 116],
    [98.6, 119.8],
    [94.6, 119.2],
    [92.6, 114.2],
  ]
  const foot = [
    [66.4, 216.4],
    [73.2, 215.6],
    [75, 219],
    [74, 222.6],
    [68.6, 223.4],
    [65.6, 220.4],
  ]
  add('hands', [hand, mirror(hand)])
  add('feet', [foot, mirror(foot)])
  return out
}

// ── Silhouette: rasterise, close the gaps, trace ───────────────────────────

const SCALE = 8 // cells per unit
const X0 = -8
const Y0 = -6
const GRID_W = Math.round(116 * SCALE)
const GRID_H = Math.round(238 * SCALE)

function rasterise(polygons) {
  const grid = new Uint8Array(GRID_W * GRID_H)
  for (const polygon of polygons) {
    const pts = polygon.map(([x, y]) => [(x - X0) * SCALE, (y - Y0) * SCALE])
    const minY = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[1]))))
    const maxY = Math.min(GRID_H - 1, Math.ceil(Math.max(...pts.map((p) => p[1]))))
    for (let row = minY; row <= maxY; row++) {
      const y = row + 0.5
      const crossings = []
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i]
        const [x1, y1] = pts[(i + 1) % pts.length]
        if (y0 <= y !== y1 <= y) crossings.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0))
      }
      crossings.sort((a, b) => a - b)
      for (let k = 0; k + 1 < crossings.length; k += 2) {
        const from = Math.max(0, Math.round(crossings[k]))
        const to = Math.min(GRID_W - 1, Math.round(crossings[k + 1]))
        for (let col = from; col <= to; col++) grid[row * GRID_W + col] = 1
      }
    }
  }
  return grid
}

/** Distance (in cells) from every cell to the nearest cell where `grid` equals `target`. Two-pass 3-4 chamfer. */
function distanceTo(grid, target) {
  const INF = 1e9
  const dist = new Float32Array(GRID_W * GRID_H)
  for (let i = 0; i < dist.length; i++) dist[i] = grid[i] === target ? 0 : INF
  const A = 1
  const B = Math.SQRT2
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const i = y * GRID_W + x
      let d = dist[i]
      if (x > 0) d = Math.min(d, dist[i - 1] + A)
      if (y > 0) {
        d = Math.min(d, dist[i - GRID_W] + A)
        if (x > 0) d = Math.min(d, dist[i - GRID_W - 1] + B)
        if (x < GRID_W - 1) d = Math.min(d, dist[i - GRID_W + 1] + B)
      }
      dist[i] = d
    }
  }
  for (let y = GRID_H - 1; y >= 0; y--) {
    for (let x = GRID_W - 1; x >= 0; x--) {
      const i = y * GRID_W + x
      let d = dist[i]
      if (x < GRID_W - 1) d = Math.min(d, dist[i + 1] + A)
      if (y < GRID_H - 1) {
        d = Math.min(d, dist[i + GRID_W] + A)
        if (x < GRID_W - 1) d = Math.min(d, dist[i + GRID_W + 1] + B)
        if (x > 0) d = Math.min(d, dist[i + GRID_W - 1] + B)
      }
      dist[i] = d
    }
  }
  return dist
}

/** Morphological closing: grow by `grow` units, then shrink by `shrink` units. */
function close(grid, grow, shrink) {
  const toFilled = distanceTo(grid, 1)
  const grown = new Uint8Array(grid.length)
  for (let i = 0; i < grid.length; i++) grown[i] = toFilled[i] <= grow * SCALE ? 1 : 0
  const toEmpty = distanceTo(grown, 0)
  const result = new Uint8Array(grid.length)
  for (let i = 0; i < grid.length; i++) result[i] = toEmpty[i] > shrink * SCALE ? 1 : 0
  return result
}

/** Outer boundary of the largest blob, as a closed list of grid points (Moore neighbour tracing). */
function trace(grid) {
  const at = (x, y) => (x >= 0 && y >= 0 && x < GRID_W && y < GRID_H ? grid[y * GRID_W + x] : 0)
  const seen = new Uint8Array(grid.length)
  let best = []
  const directions = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ]
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (!at(x, y) || at(x - 1, y) || seen[y * GRID_W + x]) continue
      // A left edge cell that has not been visited: trace the blob it belongs to.
      const contour = []
      let cx = x
      let cy = y
      let dir = 6 // came from below, start by looking up
      const startX = x
      const startY = y
      let guard = 0
      do {
        contour.push([cx, cy])
        seen[cy * GRID_W + cx] = 1
        let found = false
        for (let k = 0; k < 8; k++) {
          const d = (dir + 6 + k) % 8 // start looking counter-clockwise from the back-left
          const nx = cx + directions[d][0]
          const ny = cy + directions[d][1]
          if (at(nx, ny)) {
            cx = nx
            cy = ny
            dir = d
            found = true
            break
          }
        }
        if (!found) break
      } while ((cx !== startX || cy !== startY) && ++guard < 200000)
      if (contour.length > best.length) best = contour
    }
  }
  return best.map(([x, y]) => [x / SCALE + X0 + 0.5 / SCALE, y / SCALE + Y0 + 0.5 / SCALE])
}

/** Ramer–Douglas–Peucker on a closed ring. */
function simplify(points, epsilon) {
  const keep = new Uint8Array(points.length)
  // Anchor at the two points furthest apart so the ring splits into two open runs.
  let far = 0
  let farDistance = 0
  points.forEach(([x, y], i) => {
    const d = Math.hypot(x - points[0][0], y - points[0][1])
    if (d > farDistance) {
      farDistance = d
      far = i
    }
  })
  keep[0] = 1
  keep[far] = 1
  const run = (from, to) => {
    let index = -1
    let max = 0
    const [ax, ay] = points[from]
    const [bx, by] = points[to % points.length]
    const length = Math.hypot(bx - ax, by - ay) || 1
    for (let i = from + 1; i < to; i++) {
      const [px, py] = points[i]
      const d = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / length
      if (d > max) {
        max = d
        index = i
      }
    }
    if (max > epsilon) {
      keep[index] = 1
      run(from, index)
      run(index, to)
    }
  }
  run(0, far)
  run(far, points.length)
  return points.filter((_, i) => keep[i])
}

/** Chaikin corner cutting on a closed ring. */
function smooth(points, iterations = 2) {
  let ring = points
  for (let it = 0; it < iterations; it++) {
    const next = []
    for (let i = 0; i < ring.length; i++) {
      const [x0, y0] = ring[i]
      const [x1, y1] = ring[(i + 1) % ring.length]
      next.push([x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25], [x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75])
    }
    ring = next
  }
  return ring
}

function ringPath(points) {
  const f = (v) => (Math.round(v * 10) / 10).toString()
  return points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${f(x)} ${f(y)}`).join('') + 'Z'
}

function outlineOf(polygons, grow, shrink) {
  const ring = smooth(simplify(trace(close(rasterise(polygons), grow, shrink)), 0.22), 2)
  return { d: ringPath(ring), ring }
}

// ── Assemble ───────────────────────────────────────────────────────────────

const NEUTRAL = new Set(['head', 'knees', 'hands', 'feet'])

function assemble(view, regions) {
  const muscles = []
  const parts = []
  for (const { id, polygon } of regions) {
    const [cx, cy] = centroid(polygon)
    // Seen from the front the body's right is at low x; seen from behind it is the left.
    const side = view === 'front' ? (cx < 50 ? 'right' : 'left') : cx < 50 ? 'left' : 'right'
    const entry = { id, d: roundedPath(polygon), cx: Math.round(cx * 10) / 10, cy: Math.round(cy * 10) / 10, side }
    if (NEUTRAL.has(id)) parts.push({ part: id, d: entry.d })
    else muscles.push(entry)
  }
  const outline = outlineOf(
    regions.map((r) => r.polygon),
    2.6,
    1.7,
  )
  return { muscles, parts, outline: outline.d }
}

const frontRegions = buildFront()
const backRegions = buildBack()
const body = { front: assemble('front', frontRegions), back: assemble('back', backRegions) }

// Body-composition segments, from the front view.
const ARM = new Set(['front_delts', 'side_delts', 'biceps', 'triceps', 'forearms', 'hands'])
const LEG = new Set(['quads', 'adductors', 'abductors', 'knees', 'calves', 'feet'])
const TORSO = new Set(['chest', 'abs', 'obliques', 'neck', 'traps'])

function segment(id, filter) {
  const polygons = frontRegions.filter(filter).map((r) => r.polygon)
  const { d, ring } = outlineOf(polygons, 2.4, 2.1)
  const [cx, cy] = centroid(ring)
  return { id, d, cx: Math.round(cx * 10) / 10, cy: Math.round(cy * 10) / 10 }
}
const leftOnScreen = (r) => centroid(r.polygon)[0] < 50

const segments = [
  segment('head', (r) => r.id === 'head'),
  segment('torso', (r) => TORSO.has(r.id)),
  // Front view: the body's right arm is on the left of the screen.
  segment('right_arm', (r) => ARM.has(r.id) && leftOnScreen(r)),
  segment('left_arm', (r) => ARM.has(r.id) && !leftOnScreen(r)),
  segment('right_leg', (r) => LEG.has(r.id) && leftOnScreen(r)),
  segment('left_leg', (r) => LEG.has(r.id) && !leftOnScreen(r)),
]

// ── Check coverage against the taxonomy ────────────────────────────────────

const taxonomy = readFileSync(root + 'src/data/types/taxonomy.ts', 'utf8')
const muscleIds = [...taxonomy.slice(taxonomy.indexOf('MUSCLE_IDS'), taxonomy.indexOf('] as const')).matchAll(/'([a-z_]+)'/g)].map((m) => m[1])
const drawn = new Set([...body.front.muscles, ...body.back.muscles].map((m) => m.id))
const missing = muscleIds.filter((id) => !drawn.has(id))
const unknown = [...drawn].filter((id) => !muscleIds.includes(id))
if (missing.length || unknown.length) {
  throw new Error(`Body map does not match the taxonomy. Missing: ${missing.join(', ') || 'none'}. Unknown: ${unknown.join(', ') || 'none'}.`)
}

// ── Write ──────────────────────────────────────────────────────────────────

const VIEW_BOX = { x: -6, y: -4, width: 112, height: 232 }

const json = (value) => JSON.stringify(value)
const file = `/**
 * GENERATED by scripts/build-body-geometry.mjs. Do not edit by hand.
 *
 * Front and back figure for BodyMap and BodySegments. Derived from the muscle
 * polygons of react-body-highlighter (MIT License, Copyright (c) 2020 GV79),
 * remapped to SOMA's muscle taxonomy, split, rounded and outlined.
 */
import type { MuscleId } from '@/data/types/taxonomy'

export type BodyView = 'front' | 'back'

export interface MusclePath {
  id: MuscleId
  /** SVG path of one plate. A muscle usually has several. */
  d: string
  /** Centre of the plate, for callouts. */
  cx: number
  cy: number
  /** The body's own side. */
  side: 'left' | 'right'
}

export interface BodyPartPath {
  part: 'head' | 'knees' | 'hands' | 'feet'
  d: string
}

export interface BodyFigure {
  /** Silhouette around the whole figure. */
  outline: string
  muscles: MusclePath[]
  /** Head, knees, hands and feet: drawn, never coloured by data. */
  parts: BodyPartPath[]
}

export type SegmentId = 'right_arm' | 'left_arm' | 'torso' | 'right_leg' | 'left_leg'

export interface SegmentPath {
  id: SegmentId | 'head'
  d: string
  cx: number
  cy: number
}

/** Shared by both views and by the segments. */
export const BODY_VIEW_BOX = ${json(VIEW_BOX)} as const

export const BODY: Record<BodyView, BodyFigure> = ${json(body)}

/** Front view split into the five regions of a segmental body-composition scan, plus the head. */
export const BODY_SEGMENTS: SegmentPath[] = ${json(segments)}
`
writeFileSync(root + 'src/ui/body/geometry.ts', file)

const count = (view) => `${body[view].muscles.length} plates, ${new Set(body[view].muscles.map((m) => m.id)).size} muscles`
console.log(`geometry.ts written (${(file.length / 1024).toFixed(1)} KB). Front: ${count('front')}. Back: ${count('back')}.`)

// ── Optional preview ───────────────────────────────────────────────────────

const previewFlag = process.argv.indexOf('--preview')
if (previewFlag !== -1) {
  const out = process.argv[previewFlag + 1] ?? 'body-preview.svg'
  const hue = (id) => `hsl(${(muscleIds.indexOf(id) * 47) % 360} 70% 60%)`
  const figure = (view, dx) => `
    <g transform="translate(${dx} 0)">
      <path d="${body[view].outline}" fill="#181B1E" stroke="#555" stroke-width="0.3"/>
      ${body[view].parts.map((p) => `<path d="${p.d}" fill="#2a2e33"/>`).join('')}
      ${body[view].muscles.map((m) => `<path d="${m.d}" fill="${hue(m.id)}" fill-opacity="0.75"/><text x="${m.cx}" y="${m.cy}" font-size="2.1" fill="#fff" text-anchor="middle">${m.id.slice(0, 6)}</text>`).join('')}
    </g>`
  const seg = `
    <g transform="translate(240 0)">
      ${segments.map((s, i) => `<path d="${s.d}" fill="hsl(${i * 60} 60% 45%)" fill-opacity="0.7" stroke="#fff" stroke-width="0.2"/><text x="${s.cx}" y="${s.cy}" font-size="3" fill="#fff" text-anchor="middle">${s.id}</text>`).join('')}
    </g>`
  writeFileSync(
    out,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -6 364 238" width="1456" height="952" style="background:#000">${figure('front', 0)}${figure('back', 120)}${seg}</svg>`,
  )
  console.log(`preview written to ${out}`)
}
