import { describe, expect, it } from 'vitest'
import { createPointCloud, DEFAULT_SPACING, generatePointCloud, loadPointCloud, seededRandom, type PointCloud } from './cloud'
import {
  buildKey,
  createFigure,
  density,
  distance,
  F_GX,
  F_GY,
  F_GZ,
  F_LOG,
  FIELD_SIZE,
  FIGURE_HEIGHT,
  normalizeBuild,
  PART_ARM,
  PART_LEG,
  PART_NONE,
  PART_TORSO,
  regionOf,
  sampleField,
  SEGMENT_IDS,
  type Figure,
} from './figure'
import { computeLook, parseColor, sameLook, type HologramPalette } from './look'
import { lookAt, multiply, perspective, project, turntable } from './matrix'

/** Where the surface is along +x from `from`, at a height and depth: the half-width of whatever `from` lies in. */
function halfWidth(figure: Figure, y: number, z = 0, from = 0): number {
  for (let x = from; x < 0.6; x += 0.001) if (distance(figure, x, y, z) >= 0) return x - from
  return Infinity
}

/** Distance from each point to its nearest neighbour. */
function nearestNeighbours(cloud: PointCloud, count = cloud.count): Float64Array {
  const cell = cloud.spacing * 3
  const grid = new Map<number, number[]>()
  const key = (x: number, y: number, z: number) => (Math.floor(x / cell) + 512) * 1048576 + (Math.floor(y / cell) + 512) * 1024 + Math.floor(z / cell) + 512
  const p = cloud.positions
  for (let i = 0; i < count; i++) {
    const k = key(p[i * 3], p[i * 3 + 1], p[i * 3 + 2])
    const bucket = grid.get(k)
    if (bucket) bucket.push(i)
    else grid.set(k, [i])
  }
  const result = new Float64Array(count).fill(Infinity)
  for (let i = 0; i < count; i++) {
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        for (let c = -1; c <= 1; c++) {
          for (const j of grid.get(key(p[i * 3] + a * cell, p[i * 3 + 1] + b * cell, p[i * 3 + 2] + c * cell)) ?? []) {
            if (j === i) continue
            const d = Math.hypot(p[j * 3] - p[i * 3], p[j * 3 + 1] - p[i * 3 + 1], p[j * 3 + 2] - p[i * 3 + 2])
            if (d < result[i]) result[i] = d
          }
        }
      }
    }
  }
  return result
}

describe('figure', () => {
  const figure = createFigure()

  it('stands on the ground and is 1.80 m tall', () => {
    let top = 0
    for (let y = 1.6; y < 2; y += 0.0005) if (distance(figure, 0, y, -0.01) < 0) top = y
    expect(top).toBeGreaterThan(FIGURE_HEIGHT - 0.01)
    expect(top).toBeLessThan(FIGURE_HEIGHT + 0.01)

    let sole = Infinity
    for (let y = 0.05; y > -0.05; y -= 0.0005) {
      for (let z = -0.08; z < 0.2; z += 0.01) if (distance(figure, 0.11, y, z) < 0) sole = y
    }
    expect(Math.abs(sole)).toBeLessThan(0.01)
  })

  it('has believable proportions', () => {
    // Half-widths in metres at landmark heights, read off the front silhouette.
    const head = halfWidth(figure, 1.71, -0.01)
    const neck = halfWidth(figure, 1.555, -0.01)
    const waist = halfWidth(figure, 1.1)
    const knee = halfWidth(figure, 0.5, 0.01, 0.099) // from the leg's own axis
    expect(head).toBeGreaterThan(0.07)
    expect(head).toBeLessThan(0.085)
    expect(neck).toBeLessThan(head)
    expect(waist).toBeGreaterThan(0.135)
    expect(waist).toBeLessThan(0.16)
    expect(knee).toBeGreaterThan(0.045)
    expect(knee).toBeLessThan(0.07)
    // Shoulders are the widest part; the arms hang clear of the hips.
    const shoulders = halfWidth(figure, 1.42, -0.012)
    expect(shoulders).toBeGreaterThan(0.23)
    expect(shoulders).toBeLessThan(0.26)
    expect(distance(figure, 0.23, 0.95, 0)).toBeGreaterThan(0.03)
  })

  it('is mirrored left to right', () => {
    const random = seededRandom(7)
    for (let i = 0; i < 200; i++) {
      const x = random() * 0.4
      const y = random() * 1.8
      const z = random() * 0.4 - 0.15
      expect(distance(figure, -x, y, z)).toBeCloseTo(distance(figure, x, y, z), 12)
    }
  })

  it('reports a gradient that matches the field', () => {
    const random = seededRandom(11)
    const out = new Float64Array(FIELD_SIZE)
    const h = 1e-5
    let checked = 0
    for (let i = 0; i < 4000 && checked < 300; i++) {
      const x = random() * 0.8 - 0.4
      const y = random() * 1.8
      const z = random() * 0.4 - 0.15
      // Near the surface, where the sampler works; away from the mirror plane, where the field has a crease.
      if (Math.abs(distance(figure, x, y, z)) > 0.01 || Math.abs(x) < 0.002) continue
      sampleField(figure, x, y, z, out)
      const numeric = [
        (Math.log(density(figure, x + h, y, z)) - Math.log(density(figure, x - h, y, z))) / (2 * h),
        (Math.log(density(figure, x, y + h, z)) - Math.log(density(figure, x, y - h, z))) / (2 * h),
        (Math.log(density(figure, x, y, z + h)) - Math.log(density(figure, x, y, z - h))) / (2 * h),
      ]
      const scale = Math.hypot(...numeric)
      expect(Math.abs(out[F_GX] - numeric[0]) / scale).toBeLessThan(0.01)
      expect(Math.abs(out[F_GY] - numeric[1]) / scale).toBeLessThan(0.01)
      expect(Math.abs(out[F_GZ] - numeric[2]) / scale).toBeLessThan(0.01)
      expect(out[F_LOG]).toBeCloseTo(Math.log(density(figure, x, y, z)), 3)
      checked += 1
    }
    expect(checked).toBe(300)
  })

  it('never overestimates the distance far from the body', () => {
    // Two metres to the side the nearest surface is the hand, 1.67 m away.
    const far = distance(figure, 2, 0.8, 0)
    expect(far).toBeGreaterThan(0.5)
    expect(far).toBeLessThan(1.67)
    expect(distance(figure, 0, 0.5, 3)).toBeLessThan(2.95)
  })

  it('maps parts and sides to regions', () => {
    expect(regionOf(PART_NONE, 0.1)).toBe(0)
    expect(regionOf(PART_TORSO, -0.1)).toBe(SEGMENT_IDS.indexOf('torso') + 1)
    // The body's left is +x: seen from the front, the right arm is on the left of the screen.
    expect(regionOf(PART_ARM, -0.3)).toBe(SEGMENT_IDS.indexOf('right_arm') + 1)
    expect(regionOf(PART_ARM, 0.3)).toBe(SEGMENT_IDS.indexOf('left_arm') + 1)
    expect(regionOf(PART_LEG, -0.1)).toBe(SEGMENT_IDS.indexOf('right_leg') + 1)
    expect(regionOf(PART_LEG, 0.1)).toBe(SEGMENT_IDS.indexOf('left_leg') + 1)
  })

  it('clamps and rounds the build', () => {
    expect(normalizeBuild()).toEqual({ shoulders: 1, waist: 1, limbs: 1 })
    expect(normalizeBuild({ shoulders: 3, waist: 0.1, limbs: Number.NaN })).toEqual({ shoulders: 1.2, waist: 0.8, limbs: 1 })
    expect(normalizeBuild({ waist: 1.0449 }).waist).toBe(1.04)
    expect(buildKey({ shoulders: 1.001 })).toBe(buildKey(null))
    expect(buildKey({ limbs: 1.1 })).not.toBe(buildKey())
  })

  it('scales the matching radii with the build', () => {
    const shoulderWidth = (f: Figure) => halfWidth(f, 1.42, -0.012)
    const thigh = (f: Figure) => halfWidth(f, 0.7, 0.005, 0.095)
    expect(shoulderWidth(createFigure({ shoulders: 1.15 }))).toBeGreaterThan(shoulderWidth(figure) + 0.015)
    expect(shoulderWidth(createFigure({ shoulders: 0.85 }))).toBeLessThan(shoulderWidth(figure) - 0.015)
    expect(halfWidth(createFigure({ waist: 1.15 }), 1.1)).toBeGreaterThan(halfWidth(figure, 1.1) + 0.012)
    expect(halfWidth(createFigure({ waist: 0.85 }), 1.1)).toBeLessThan(halfWidth(figure, 1.1) - 0.012)
    expect(thigh(createFigure({ limbs: 1.15 }))).toBeGreaterThan(thigh(figure) + 0.006)
    // Limbs change girth, not the trunk.
    expect(halfWidth(createFigure({ limbs: 1.15 }), 1.1)).toBeCloseTo(halfWidth(figure, 1.1), 3)
  })
})

describe('point cloud', () => {
  const figure = createFigure()
  const cloud = createPointCloud()

  it('has between 12,000 and 18,000 points', () => {
    expect(cloud.count).toBeGreaterThan(12000)
    expect(cloud.count).toBeLessThan(18000)
    expect(cloud.positions).toHaveLength(cloud.count * 3)
    expect(cloud.normals).toHaveLength(cloud.count * 3)
    expect(cloud.regions).toHaveLength(cloud.count)
    expect(cloud.seeds).toHaveLength(cloud.count)
    expect(cloud.spacing).toBe(DEFAULT_SPACING)
  })

  it('is the same every time, and differs with the seed', () => {
    const again = createPointCloud()
    expect(again.count).toBe(cloud.count)
    expect(Array.from(again.positions.subarray(0, 300))).toEqual(Array.from(cloud.positions.subarray(0, 300)))
    expect(Array.from(again.regions)).toEqual(Array.from(cloud.regions))
    const other = createPointCloud(null, { seed: 99 })
    expect(Array.from(other.positions.subarray(0, 30))).not.toEqual(Array.from(cloud.positions.subarray(0, 30)))
  })

  it('puts every point on the surface with an outward unit normal', () => {
    const { positions: p, normals: n } = cloud
    for (let i = 0; i < cloud.count; i++) {
      const x = p[i * 3]
      const y = p[i * 3 + 1]
      const z = p[i * 3 + 2]
      expect(Math.abs(distance(figure, x, y, z))).toBeLessThan(0.0006)
      expect(Math.hypot(n[i * 3], n[i * 3 + 1], n[i * 3 + 2])).toBeCloseTo(1, 4)
      if (i % 7 === 0) {
        const step = 0.002
        expect(distance(figure, x + n[i * 3] * step, y + n[i * 3 + 1] * step, z + n[i * 3 + 2] * step)).toBeGreaterThan(0)
        expect(distance(figure, x - n[i * 3] * step, y - n[i * 3 + 1] * step, z - n[i * 3 + 2] * step)).toBeLessThan(0)
      }
    }
  })

  it('is evenly spread: no clumps and no bald patches', () => {
    const nearest = nearestNeighbours(cloud)
    let min = Infinity
    let max = 0
    let sum = 0
    for (const d of nearest) {
      min = Math.min(min, d)
      max = Math.max(max, d)
      sum += d
    }
    // Float32 storage costs a few micrometres.
    expect(min).toBeGreaterThan(cloud.spacing - 1e-5)
    expect(max).toBeLessThan(cloud.spacing * 2.2)
    expect(sum / cloud.count).toBeLessThan(cloud.spacing * 1.25)
  })

  it('tags every point with its region', () => {
    const counts = new Array<number>(6).fill(0)
    const { positions: p, regions } = cloud
    for (let i = 0; i < cloud.count; i++) {
      const region = regions[i]
      counts[region] += 1
      const x = p[i * 3]
      const y = p[i * 3 + 1]
      if (region === 1 || region === 4) expect(x).toBeLessThan(0)
      if (region === 2 || region === 5) expect(x).toBeGreaterThan(0)
      // Head and neck sit above the collar, legs below the hips, arms out at the sides.
      if (region === 0) expect(y).toBeGreaterThan(1.44)
      if (region === 4 || region === 5) expect(y).toBeLessThan(1.02)
      if (region === 1 || region === 2) expect(Math.abs(x)).toBeGreaterThan(0.13)
      if (y > 1.63) expect(region).toBe(0)
      if (y < 0.8 && Math.abs(x) < 0.2) expect(region === 4 || region === 5).toBe(true)
    }
    for (const count of counts) expect(count).toBeGreaterThan(cloud.count * 0.05)
    // Left and right are the same shape, so they get about the same number of points.
    expect(Math.abs(counts[1] - counts[2])).toBeLessThan(counts[1] * 0.06)
    expect(Math.abs(counts[4] - counts[5])).toBeLessThan(counts[4] * 0.06)
    expect(counts[3] / cloud.count).toBeGreaterThan(0.25)
    expect(counts[3] / cloud.count).toBeLessThan(0.36)
  })

  it('orders the points from coarse to fine', () => {
    const { levels } = cloud
    expect(levels.length).toBeGreaterThan(3)
    expect(levels[levels.length - 1]).toEqual({ count: cloud.count, spacing: cloud.spacing })
    for (let i = 1; i < levels.length; i++) {
      expect(levels[i].count).toBeGreaterThan(levels[i - 1].count)
      expect(levels[i].spacing).toBeLessThan(levels[i - 1].spacing)
    }
    for (const level of levels.slice(0, -1)) {
      const nearest = nearestNeighbours({ ...cloud, spacing: level.spacing }, level.count)
      let min = Infinity
      let max = 0
      for (const d of nearest) {
        min = Math.min(min, d)
        max = Math.max(max, d)
      }
      expect(min).toBeGreaterThan(level.spacing - 1e-5)
      // A coarse level still covers the whole body.
      expect(max).toBeLessThan(level.spacing * 2.4)
    }
  })

  it('follows the build', () => {
    const broad = createPointCloud({ shoulders: 1.15, limbs: 1.1 })
    expect(broad.build).toEqual({ shoulders: 1.15, waist: 1, limbs: 1.1 })
    const reach = (c: PointCloud) => {
      let max = 0
      for (let i = 0; i < c.count; i++) if (c.positions[i * 3 + 1] > 1.38 && c.positions[i * 3 + 1] < 1.46) max = Math.max(max, Math.abs(c.positions[i * 3]))
      return max
    }
    expect(reach(broad)).toBeGreaterThan(reach(cloud) + 0.015)
    expect(broad.count).toBeGreaterThan(cloud.count)
  })

  it('can be built in small steps', () => {
    const work = generatePointCloud()
    let steps = 0
    let last = -1
    for (;;) {
      const step = work.next()
      if (step.done) {
        expect(step.value.count).toBe(cloud.count)
        break
      }
      expect(step.value).toBeGreaterThanOrEqual(last)
      last = step.value
      steps += 1
    }
    expect(steps).toBeGreaterThan(20)
  })

  it('is computed once per build when loaded', async () => {
    const first = loadPointCloud({ waist: 1.1 })
    expect(loadPointCloud({ waist: 1.1004 })).toBe(first)
    expect(loadPointCloud({ waist: 0.9 })).not.toBe(first)
    const loaded = await first
    expect(loaded.build.waist).toBe(1.1)
    expect(loaded.count).toBeGreaterThan(12000)
  })
})

describe('look', () => {
  const palette: HologramPalette = {
    tones: {
      neutral: [0.6, 0.6, 0.6],
      accent: [0.8, 1, 0.2],
      cyan: [0.4, 0.9, 0.9],
      violet: [0.6, 0.5, 1],
      amber: [1, 0.7, 0.3],
      coral: [1, 0.35, 0.3],
      mint: [0.25, 1, 0.65],
    },
    unlit: [0.62, 0.65, 0.55],
    line: [1, 1, 1],
  }
  const level = (look: ReturnType<typeof computeLook>, region: number) => look.tint[region * 4 + 3]
  const color = (look: ReturnType<typeof computeLook>, region: number) => Array.from(look.tint.subarray(region * 4, region * 4 + 3))
  const torso = SEGMENT_IDS.indexOf('torso') + 1
  const leftLeg = SEGMENT_IDS.indexOf('left_leg') + 1

  it('leaves segments without data unlit and the head dim', () => {
    const look = computeLook({ tone: 'accent' }, palette)
    for (let region = 1; region <= 5; region++) {
      expect(color(look, region)).toEqual(Array.from(Float32Array.from(palette.unlit)))
      expect(look.shape[region * 2]).toBe(1)
      expect(look.shape[region * 2 + 1]).toBe(0)
    }
    expect(level(look, 0)).toBeLessThan(level(look, torso))
  })

  it('makes a segment brighter, larger and more of its tone as intensity rises', () => {
    let before = computeLook({ tone: 'accent', segments: { torso: { intensity: 0 } } }, palette)
    for (const intensity of [0.25, 0.5, 0.75, 1]) {
      const look = computeLook({ tone: 'accent', segments: { torso: { intensity } } }, palette)
      expect(level(look, torso)).toBeGreaterThan(level(before, torso))
      expect(look.shape[torso * 2]).toBeGreaterThan(before.shape[torso * 2])
      expect(look.shape[torso * 2 + 1]).toBeGreaterThan(before.shape[torso * 2 + 1])
      // Green rises towards the accent's.
      expect(look.tint[torso * 4 + 1]).toBeGreaterThan(before.tint[torso * 4 + 1])
      before = look
    }
    const full = computeLook({ tone: 'accent', segments: { torso: { intensity: 1 } } }, palette)
    expect(color(full, torso)).toEqual(Array.from(Float32Array.from(palette.tones.accent)))
    // Out of range values are clamped, a missing one is a half.
    expect(sameLook(computeLook({ tone: 'accent', segments: { torso: { intensity: 7 } } }, palette), full)).toBe(true)
    expect(
      sameLook(
        computeLook({ tone: 'accent', segments: { torso: {} } }, palette),
        computeLook({ tone: 'accent', segments: { torso: { intensity: 0.5 } } }, palette),
      ),
    ).toBe(true)
  })

  it('uses the segment tone over the figure tone', () => {
    const look = computeLook({ tone: 'accent', segments: { torso: { intensity: 1 }, left_leg: { intensity: 1, tone: 'amber' } } }, palette)
    expect(color(look, torso)).toEqual(Array.from(Float32Array.from(palette.tones.accent)))
    expect(color(look, leftLeg)).toEqual(Array.from(Float32Array.from(palette.tones.amber)))
    expect(look.accent).toEqual(palette.tones.accent)
  })

  it('lifts the selected segment and dims the rest', () => {
    const segments = { torso: { intensity: 0.6 }, left_leg: { intensity: 0.6 } }
    const plain = computeLook({ tone: 'accent', segments }, palette)
    const picked = computeLook({ tone: 'accent', segments, selected: 'torso' }, palette)
    expect(level(picked, torso)).toBeGreaterThan(level(plain, torso))
    expect(level(picked, leftLeg)).toBeLessThan(level(plain, leftLeg) * 0.6)
    expect(level(picked, 0)).toBeLessThan(level(plain, 0))
    expect(sameLook(plain, picked)).toBe(false)
    expect(sameLook(plain, computeLook({ tone: 'accent', segments, selected: null }, palette))).toBe(true)
  })

  it('never gives the head data', () => {
    const lit = computeLook(
      {
        tone: 'coral',
        segments: { torso: { intensity: 1 }, right_arm: { intensity: 1 }, left_arm: { intensity: 1 }, right_leg: { intensity: 1 }, left_leg: { intensity: 1 } },
      },
      palette,
    )
    expect(color(lit, 0)).toEqual(Array.from(Float32Array.from(palette.unlit)))
    expect(lit.shape[1]).toBe(0)
  })

  it('reads colours from tokens', () => {
    expect(parseColor('#c8ff2e')).toEqual([200 / 255, 1, 46 / 255])
    expect(parseColor(' #FFF ')).toEqual([1, 1, 1])
    expect(parseColor('rgb(92, 225, 230)')).toEqual([92 / 255, 225 / 255, 230 / 255])
    expect(parseColor('rgb(255 90 82 / 0.5)')).toEqual([1, 90 / 255, 82 / 255])
    expect(parseColor('')).toBeNull()
    expect(parseColor('lime')).toBeNull()
  })
})

describe('camera', () => {
  const at = [0, 0, 0]
  const apply = (matrix: Float32Array, x: number, y: number, z: number) => [
    matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12],
    matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13],
    matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14],
  ]

  it('puts what it looks at in the middle of the picture', () => {
    const view = lookAt(new Float32Array(16), 0, 1.7, 4.8, 0, 0.9, 0)
    const camera = multiply(new Float32Array(16), perspective(new Float32Array(16), 0.42, 1, 3, 7), view)
    project(camera, 0, 0.9, 0, at)
    expect(at[0]).toBeCloseTo(0, 6)
    expect(at[1]).toBeCloseTo(0, 6)
    expect(at[2]).toBeCloseTo(Math.hypot(0.8, 4.8), 5)
    // To the right is +x, up is +y, and what is nearer is larger.
    project(camera, 0.3, 0.9, 0, at)
    expect(at[0]).toBeGreaterThan(0.2)
    project(camera, 0, 1.8, 0, at)
    expect(at[1]).toBeGreaterThan(0.5)
    project(camera, 0.3, 0.9, 1, at)
    const near = at[0]
    project(camera, 0.3, 0.9, -1, at)
    expect(near).toBeGreaterThan(at[0])
  })

  it('turns the figure about its axis and tips it about its middle', () => {
    const quarter = turntable(new Float32Array(16), Math.PI / 2, 0, 0.9)
    // A quarter turn brings the front, +z, round to the viewer's right, +x.
    const front = apply(quarter, 0, 1, 1)
    expect(front[0]).toBeCloseTo(1, 6)
    expect(front[1]).toBeCloseTo(1, 6)
    expect(front[2]).toBeCloseTo(0, 6)

    const tipped = turntable(new Float32Array(16), 0, 0.1, 0.9)
    const middle = apply(tipped, 0, 0.9, 0)
    expect(middle[1]).toBeCloseTo(0.9, 6)
    expect(middle[2]).toBeCloseTo(0, 6)
    // The head comes towards the viewer, the feet go away.
    expect(apply(tipped, 0, 1.8, 0)[2]).toBeGreaterThan(0.05)
    expect(apply(tipped, 0, 0, 0)[2]).toBeLessThan(-0.05)
  })

  it('multiplies in place', () => {
    const a = turntable(new Float32Array(16), 0.3, 0.05, 0.9)
    const b = lookAt(new Float32Array(16), 0, 1.7, 4.8, 0, 0.9, 0)
    const expected = Array.from(multiply(new Float32Array(16), b, a))
    expect(Array.from(multiply(a, b, a))).toEqual(expected)
    const identity = Float32Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
    // Adding zero turns -0 into 0, which `toEqual` tells apart.
    expect(Array.from(multiply(new Float32Array(16), b, identity), (v) => v + 0)).toEqual(Array.from(b, (v) => v + 0))
  })
})
