/**
 * Strength standards for the main barbell lifts: how a one-rep max compares
 * with typical lifters of the same sex and body weight, as a level and a
 * 0-100 score.
 *
 * THESE ARE ESTIMATES. The thresholds are rounded ratios of lift to body
 * weight of the kind published by popular strength-standard tables, scaled
 * across body weights with the usual two-thirds power law (strength grows
 * more slowly than body mass). They are a rough yardstick for motivation, not
 * a competition classification. Always show `STRENGTH_STANDARDS_NOTE` (or the
 * word "estimate") next to them.
 */
import type { Exercise, Sex } from '@/data/types'
import { clamp } from './units'

export const STANDARD_LIFTS = ['squat', 'bench', 'deadlift', 'ohp', 'row'] as const
export type StandardLift = (typeof STANDARD_LIFTS)[number]

export const STANDARD_LIFT_LABELS: Record<StandardLift, string> = {
  squat: 'Back squat',
  bench: 'Bench press',
  deadlift: 'Deadlift',
  ohp: 'Overhead press',
  row: 'Barbell row',
}

export const STRENGTH_LEVELS = ['untrained', 'beginner', 'novice', 'intermediate', 'advanced', 'elite'] as const
export type StrengthLevel = (typeof STRENGTH_LEVELS)[number]

/** The levels that have a threshold (everything except `untrained`). */
export type RankedLevel = Exclude<StrengthLevel, 'untrained'>
const RANKED: readonly RankedLevel[] = ['beginner', 'novice', 'intermediate', 'advanced', 'elite']

export const STRENGTH_LEVEL_LABELS: Record<StrengthLevel, { name: string; summary: string }> = {
  untrained: { name: 'Untrained', summary: 'Below what most people lift after a few weeks of practice' },
  beginner: { name: 'Beginner', summary: 'Has learned the lift; about a month of training' },
  novice: { name: 'Novice', summary: 'Several months of consistent training' },
  intermediate: { name: 'Intermediate', summary: 'A couple of years of consistent training' },
  advanced: { name: 'Advanced', summary: 'Many years of focused training' },
  elite: { name: 'Elite', summary: 'Competitive at a regional level or above' },
}

export const STRENGTH_STANDARDS_NOTE =
  'Estimate. Based on typical ratios of lift to body weight, not on a competition standard.'

/** One-rep max as a multiple of body weight at the reference body weight: beginner to elite. */
const RATIOS: Record<Sex, Record<StandardLift, readonly [number, number, number, number, number]>> = {
  male: {
    squat: [0.75, 1.25, 1.5, 2.25, 2.75],
    bench: [0.5, 0.75, 1.25, 1.75, 2],
    deadlift: [1, 1.5, 2, 2.5, 3],
    ohp: [0.35, 0.55, 0.8, 1.1, 1.4],
    row: [0.5, 0.75, 1, 1.5, 1.75],
  },
  female: {
    squat: [0.5, 0.75, 1.25, 1.5, 2],
    bench: [0.25, 0.5, 0.75, 1, 1.5],
    deadlift: [0.5, 1, 1.25, 1.75, 2.25],
    ohp: [0.2, 0.35, 0.5, 0.75, 1],
    row: [0.25, 0.4, 0.65, 0.9, 1.2],
  },
}

/** Body weight the ratios are quoted at. */
const REFERENCE_BODYWEIGHT_KG: Record<Sex, number> = { male: 80, female: 62 }

/** Scores at the five thresholds; values in between are interpolated. */
const LEVEL_SCORES: Record<RankedLevel, number> = { beginner: 20, novice: 40, intermediate: 60, advanced: 80, elite: 100 }

export type StrengthThresholds = Record<RankedLevel, number>

/**
 * One-rep-max thresholds in kg for each level, for a lift, sex and body weight.
 * Body weight is limited to 40-160 kg.
 */
export function strengthThresholds(lift: StandardLift, sex: Sex, bodyweightKg: number): StrengthThresholds {
  const bw = clamp(bodyweightKg, 40, 160)
  const reference = REFERENCE_BODYWEIGHT_KG[sex]
  // Absolute strength scales with body mass to the power 2/3.
  const scale = reference * (bw / reference) ** (2 / 3)
  const ratios = RATIOS[sex][lift]
  return Object.fromEntries(RANKED.map((level, i) => [level, (ratios[i] as number) * scale])) as StrengthThresholds
}

export interface StrengthRating {
  lift: StandardLift
  level: StrengthLevel
  /** 0-100: 20 beginner, 40 novice, 60 intermediate, 80 advanced, 100 elite. */
  score: number
  oneRmKg: number
  /** One-rep max divided by body weight. */
  ratio: number
  thresholdsKg: StrengthThresholds
  /** The next level up and how far away it is. Absent at elite. */
  next?: { level: RankedLevel; oneRmKg: number; gapKg: number }
  /** Always true: display it as an estimate. */
  isEstimate: true
}

export interface StrengthInput {
  lift: StandardLift
  sex: Sex
  bodyweightKg: number
  /** Actual or estimated one-rep max, kg. */
  oneRmKg: number
}

/** Rate a one-rep max against the standards. */
export function rateStrength({ lift, sex, bodyweightKg, oneRmKg }: StrengthInput): StrengthRating {
  const thresholdsKg = strengthThresholds(lift, sex, bodyweightKg)
  const value = Math.max(0, oneRmKg)

  let level: StrengthLevel = 'untrained'
  for (const candidate of RANKED) if (value >= thresholdsKg[candidate]) level = candidate

  let score: number
  let lowerKg = 0
  let lowerScore = 0
  score = 100
  for (const candidate of RANKED) {
    const upperKg = thresholdsKg[candidate]
    const upperScore = LEVEL_SCORES[candidate]
    if (value < upperKg) {
      score = lowerScore + ((value - lowerKg) / (upperKg - lowerKg)) * (upperScore - lowerScore)
      break
    }
    lowerKg = upperKg
    lowerScore = upperScore
  }

  const nextLevel = RANKED.find((candidate) => value < thresholdsKg[candidate])
  const rating: StrengthRating = {
    lift,
    level,
    score: clamp(score, 0, 100),
    oneRmKg: value,
    ratio: bodyweightKg > 0 ? value / bodyweightKg : 0,
    thresholdsKg,
    isEstimate: true,
  }
  if (nextLevel) {
    rating.next = { level: nextLevel, oneRmKg: thresholdsKg[nextLevel], gapKg: thresholdsKg[nextLevel] - value }
  }
  return rating
}

/** Average score across rated lifts and the level that score corresponds to. */
export function overallStrength(ratings: readonly StrengthRating[]): { score: number; level: StrengthLevel } | undefined {
  if (ratings.length === 0) return undefined
  const score = ratings.reduce((sum, r) => sum + r.score, 0) / ratings.length
  let level: StrengthLevel = 'untrained'
  for (const candidate of RANKED) if (score >= LEVEL_SCORES[candidate]) level = candidate
  return { score, level }
}

const words = (text: string): string =>
  ` ${text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `

const has = (text: string, ...needles: string[]): boolean => needles.some((n) => text.includes(` ${n} `))

/**
 * Which standard, if any, applies to an exercise. Only the plain barbell
 * versions count: an incline bench or a Romanian deadlift has no standard.
 * Matches on the name and aliases, so imported names such as
 * `Bench Press (Barbell)` work.
 */
export function standardLiftFor(
  exercise: Pick<Exercise, 'name'> & Partial<Pick<Exercise, 'aliases' | 'equipment'>>,
): StandardLift | undefined {
  if (exercise.equipment !== undefined && exercise.equipment !== 'barbell') return undefined
  for (const name of [exercise.name, ...(exercise.aliases ?? [])]) {
    const lift = matchName(words(name), exercise.equipment === 'barbell')
    if (lift) return lift
  }
  return undefined
}

function matchName(t: string, knownBarbell: boolean): StandardLift | undefined {
  const otherKit = has(t, 'dumbbell', 'dumbbells', 'db', 'kettlebell', 'machine', 'smith', 'cable', 'band', 'banded', 'trap', 'hex')
  if (otherKit) return undefined
  const barbell = knownBarbell || has(t, 'barbell', 'bb')

  if (t.includes(' bench press ') || t.trim() === 'bench') {
    if (has(t, 'incline', 'decline', 'close', 'narrow', 'floor', 'reverse', 'pause', 'paused', 'spoto', 'board', 'pin', 'feet')) return undefined
    return 'bench'
  }
  if (has(t, 'deadlift', 'deadlifts')) {
    if (has(t, 'romanian', 'rdl', 'stiff', 'straight', 'single', 'deficit', 'rack', 'block', 'snatch', 'jefferson', 'suitcase')) return undefined
    return 'deadlift'
  }
  if (has(t, 'squat', 'squats')) {
    if (has(t, 'front', 'split', 'goblet', 'hack', 'overhead', 'zercher', 'bulgarian', 'sissy', 'jump', 'pistol', 'box', 'pause', 'paused', 'safety', 'belt', 'landmine', 'cossack', 'air', 'bodyweight')) return undefined
    return barbell || has(t, 'back') ? 'squat' : undefined
  }
  if (t.includes(' overhead press ') || t.includes(' military press ') || t.includes(' strict press ') || has(t, 'ohp') || (barbell && t.includes(' shoulder press '))) {
    if (has(t, 'seated', 'push', 'arnold', 'behind', 'z', 'landmine', 'single')) return undefined
    return 'ohp'
  }
  if (has(t, 'row', 'rows')) {
    if (has(t, 'upright', 'seated', 't', 'inverted', 'chest', 'single', 'meadows', 'landmine', 'seal')) return undefined
    return barbell || has(t, 'bent', 'pendlay') ? 'row' : undefined
  }
  return undefined
}
