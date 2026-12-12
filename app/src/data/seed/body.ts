/**
 * Demo body data: daily weight with a believable trend and noise, monthly
 * tape measurements, about ten body scans and a few placeholder photos.
 *
 * The story: a three-month cut, three months near maintenance and a slow
 * gain, with lean mass creeping up throughout.
 */
import { addDays, dayAt, weekday } from '@/domain/dates'
import { round } from '@/domain/units'
import type { BodyEntry, BodyScan, Day, DexaRegion, Measurements, ProgressPhoto, Ts } from '../types'
import type { Rng } from './rng'

/** Linear interpolation through `[day, value]` points. */
function along(points: readonly (readonly [number, number])[], day: number): number {
  const first = points[0] as readonly [number, number]
  if (day <= first[0]) return first[1]
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as readonly [number, number]
    const b = points[i] as readonly [number, number]
    if (day <= b[0]) return a[1] + ((day - a[0]) / (b[0] - a[0])) * (b[1] - a[1])
  }
  return (points[points.length - 1] as readonly [number, number])[1]
}

/** Underlying body weight on a day of the period, kg. */
export const weightOn = (day: number): number =>
  along(
    [
      [0, 84.6],
      [91, 81.4],
      [180, 82.3],
      [280, 84.1],
    ],
    day,
  )

/** Underlying lean body mass on a day of the period, kg. */
export const leanOn = (day: number): number =>
  along(
    [
      [0, 67.4],
      [91, 68],
      [180, 69.4],
      [280, 70.7],
    ],
    day,
  )

export interface BodySeed {
  bodyEntries: BodyEntry[]
  scans: BodyScan[]
  photos: ProgressPhoto[]
}

const HEIGHT_CM = 181

function scanAt(day: Day, index: number, source: BodyScan['source'], rng: Rng, id: () => string): BodyScan {
  const ts = dayAt(day, 8, 15)
  const lean = leanOn(index) + rng.normal(0, 0.25)
  const weight = weightOn(index) + rng.normal(0, 0.2)
  const fat = weight - lean
  const scan: BodyScan = {
    id: id(),
    day,
    ts,
    source,
    weightKg: round(weight, 1),
    heightCm: HEIGHT_CM,
    bmi: round(weight / (HEIGHT_CM / 100) ** 2, 1),
    leanBodyMassKg: round(lean, 1),
    fatMassKg: round(fat, 1),
    bodyFatPct: round((fat / weight) * 100, 1),
    createdAt: ts,
    updatedAt: ts,
  }

  if (source === 'dexa') {
    // DEXA counts bone separately and usually reads fatter than impedance scales.
    const dexaFat = fat + 0.032 * weight
    const bone = 3.28
    scan.device = 'Demo DEXA clinic'
    scan.fatMassKg = round(dexaFat, 1)
    scan.leanBodyMassKg = round(weight - dexaFat - bone, 1)
    scan.bodyFatPct = round((dexaFat / weight) * 100, 1)
    scan.visceralFatKg = round(0.11 * dexaFat, 2)
    scan.visceralFatAreaCm2 = round(48 + dexaFat * 1.6, 0)
    scan.bmrKcal = Math.round(370 + 21.6 * (weight - dexaFat))
    const leanTissue = weight - dexaFat - bone
    const region = (name: string, share: number, fatShare: number, bmcShare: number): DexaRegion => {
      const fatKg = dexaFat * fatShare
      const leanKg = leanTissue * share
      const bmcKg = bone * bmcShare
      const total = fatKg + leanKg + bmcKg
      return {
        region: name,
        fatPct: round((fatKg / total) * 100, 1),
        totalMassKg: round(total, 1),
        fatMassKg: round(fatKg, 1),
        leanMassKg: round(leanKg, 1),
        bmcKg: round(bmcKg, 2),
      }
    }
    scan.dexa = {
      boneMineralContentKg: bone,
      boneDensityGCm2: 1.32,
      tScore: 0.9,
      zScore: 0.7,
      androidFatPct: round((dexaFat / weight) * 100 + 1.8, 1),
      gynoidFatPct: round((dexaFat / weight) * 100 - 0.4, 1),
      agRatio: 1.12,
      rsmi: round((leanTissue * 0.475) / (HEIGHT_CM / 100) ** 2, 1),
      regions: [
        region('Arms', 0.125, 0.1, 0.13),
        region('Legs', 0.35, 0.32, 0.37),
        region('Trunk', 0.47, 0.52, 0.3),
        region('Android', 0.07, 0.085, 0.02),
        region('Gynoid', 0.155, 0.16, 0.09),
        region('Total', 1, 1, 1),
      ],
    }
    scan.referenceRanges = { bodyFatPct: { low: 8, high: 20 } }
    scan.notes = 'Morning scan, fasted. DEXA usually reads a few points fatter than the gym scale.'
    return scan
  }

  const water = 0.732 * lean
  scan.device = source === 'evolt' ? 'Evolt 360' : 'InBody 770'
  scan.skeletalMuscleMassKg = round(0.572 * lean, 1)
  scan.subcutaneousFatKg = round(0.86 * fat, 1)
  scan.visceralFatKg = round(0.14 * fat, 1)
  scan.visceralFatLevel = Math.max(1, Math.round(fat * 0.5 - 0.6))
  scan.visceralFatAreaCm2 = Math.round(22 + fat * 3.3)
  scan.totalBodyWaterMl = Math.round(water * 100) * 10
  scan.intracellularFluidMl = Math.round(water * 0.622 * 100) * 10
  scan.extracellularFluidMl = Math.round(water * 0.378 * 100) * 10
  scan.proteinKg = round(0.197 * lean, 1)
  scan.mineralKg = round(0.068 * lean, 2)
  scan.bmrKcal = Math.round(370 + 21.6 * lean)
  scan.teeKcal = Math.round((370 + 21.6 * lean) * 1.55)
  scan.abdominalCircumferenceCm = round(66 + 1.3 * fat, 1)
  scan.waistHipRatio = round(0.78 + fat * 0.006, 2)
  scan.segmentalLeanKg = {
    leftArm: round(0.0565 * lean, 2),
    rightArm: round(0.058 * lean, 2),
    torso: round(0.462 * lean, 1),
    leftLeg: round(0.1545 * lean, 2),
    rightLeg: round(0.156 * lean, 2),
  }
  scan.segmentalFatKg = {
    leftArm: round(0.052 * fat, 2),
    rightArm: round(0.05 * fat, 2),
    torso: round(0.53 * fat, 1),
    leftLeg: round(0.158 * fat, 2),
    rightLeg: round(0.157 * fat, 2),
  }
  scan.referenceRanges = {
    bodyFatPct: { low: 10, high: 20 },
    skeletalMuscleMassKg: { low: 33.5, high: 41 },
    visceralFatLevel: { low: 1, high: 9 },
    fatMassKg: { low: 8.5, high: 17 },
    totalBodyWaterMl: { low: 42_000, high: 52_000 },
  }
  if (source === 'evolt') {
    scan.wellnessScore = round(Math.min(9.6, 10.6 - fat * 0.22), 1)
    scan.wellnessScoreMax = 10
    scan.bioAge = Math.round(22 + fat * 0.62)
  } else {
    scan.wellnessScore = Math.round(Math.min(96, 104 - fat * 1.75))
    scan.wellnessScoreMax = 100
    scan.notes = 'Different machine at another gym; expect a small offset from the usual scans.'
  }
  return scan
}

function placeholderPhoto(pose: ProgressPhoto['pose'], day: Day, hue: number): Blob {
  // A drawn silhouette, not a photograph: demo data must not contain real people.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 12% 16%)"/><stop offset="1" stop-color="#050505"/></linearGradient></defs>
<rect width="600" height="800" fill="url(#g)"/>
<g fill="none" stroke="hsl(${hue} 60% 62%)" stroke-width="3" stroke-linecap="round" opacity="0.85">
<circle cx="300" cy="150" r="46"/>
<path d="M300 196v40M${pose === 'side' ? 270 : 210} 250h${pose === 'side' ? 60 : 180}M${pose === 'side' ? 275 : 225} 250l-${pose === 'side' ? 5 : 30} 190M${pose === 'side' ? 325 : 375} 250l${pose === 'side' ? 5 : 30} 190M${pose === 'side' ? 285 : 250} 470l-12 250M${pose === 'side' ? 315 : 350} 470l12 250M${pose === 'side' ? 280 : 240} 250l10 220h${pose === 'side' ? 40 : 100}l10-220"/>
</g>
<text x="300" y="770" fill="#8a8f88" font-family="monospace" font-size="18" text-anchor="middle" letter-spacing="3">DEMO / ${pose.toUpperCase()} / ${day}</text>
</svg>`
  return new Blob([svg], { type: 'image/svg+xml' })
}

/** Build weights, measurements, scans and photos from `start` up to `now`. */
export function buildBody(options: {
  rng: Rng
  id: () => string
  start: Day
  days: number
  now: Ts
  includePhotos: boolean
}): BodySeed {
  const { rng, id, start, days, now } = options
  const bodyEntries: BodyEntry[] = []

  for (let i = 0; i < days; i++) {
    const day = addDays(start, i)
    const ts = dayAt(day, 7, rng.int(0, 40))
    const logged = rng.chance(0.86)
    if (ts > now || !logged) continue
    // Monday readings run high after the weekend; the rest is water and scale noise.
    const dow = weekday(day)
    const weekend = dow === 1 ? 0.35 : dow === 0 ? 0.25 : dow === 2 ? 0.12 : 0
    bodyEntries.push({
      id: id(),
      day,
      ts,
      weightKg: round(weightOn(i) + weekend + rng.normal(0, 0.28), 1),
      createdAt: ts,
      updatedAt: ts,
    })
  }

  for (let i = 4; i < days; i += 28) {
    const day = addDays(start, i)
    const ts = dayAt(day, 7, 50)
    if (ts > now) break
    const lean = leanOn(i)
    const fat = weightOn(i) - lean
    const gained = lean - 67.4
    const jitter = (): number => rng.normal(0, 0.25)
    const m: Measurements = {
      neck: 38.8 + gained * 0.12 + jitter() * 0.5,
      shoulders: 120.5 + gained * 0.85 + jitter(),
      chest: 102.5 + gained * 0.95 + jitter(),
      waist: 66.5 + fat * 1.25 + jitter(),
      abdomen: 69.5 + fat * 1.25 + jitter(),
      hips: 92 + fat * 0.42 + jitter(),
      bicepLeft: 36.7 + gained * 0.5 + jitter() * 0.6,
      bicepRight: 37.1 + gained * 0.5 + jitter() * 0.6,
      forearmLeft: 30.2 + gained * 0.18 + jitter() * 0.4,
      forearmRight: 30.6 + gained * 0.18 + jitter() * 0.4,
      thighLeft: 58.6 + gained * 0.7 + jitter(),
      thighRight: 59 + gained * 0.7 + jitter(),
      calfLeft: 38.3 + gained * 0.25 + jitter() * 0.5,
      calfRight: 38.5 + gained * 0.25 + jitter() * 0.5,
    }
    for (const key of Object.keys(m) as (keyof Measurements)[]) m[key] = round(m[key] as number, 1)
    bodyEntries.push({ id: id(), day, ts, measurementsCm: m, createdAt: ts, updatedAt: ts })
  }

  const schedule: [index: number, source: BodyScan['source']][] = [
    [3, 'evolt'],
    [31, 'evolt'],
    [59, 'evolt'],
    [94, 'evolt'],
    [96, 'dexa'],
    [122, 'evolt'],
    [157, 'inbody'],
    [192, 'evolt'],
    [227, 'evolt'],
    [262, 'evolt'],
  ]
  const scans: BodyScan[] = []
  for (const [index, source] of schedule) {
    if (index >= days) continue
    const day = addDays(start, index)
    if (dayAt(day, 8, 15) > now) continue
    scans.push(scanAt(day, index, source, rng, id))
  }

  const photos: ProgressPhoto[] = []
  if (options.includePhotos) {
    const poses: ProgressPhoto['pose'][] = ['front', 'side', 'back']
    for (const index of [5, 96, 185, 268]) {
      if (index >= days) continue
      const day = addDays(start, index)
      const ts = dayAt(day, 7, 55)
      if (ts > now) continue
      poses.forEach((pose, p) => {
        photos.push({
          id: id(),
          day,
          ts: ts + p * 20_000,
          pose,
          blob: placeholderPhoto(pose, day, 74),
          width: 600,
          height: 800,
          weightKg: round(weightOn(index), 1),
          createdAt: ts,
        })
      })
    }
  }

  return { bodyEntries, scans, photos }
}
