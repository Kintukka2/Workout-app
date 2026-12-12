/**
 * How much energy the owner burns in a day, and where that number comes from.
 *
 * Two independent estimates:
 *
 *   formula   resting energy x an activity factor. Resting energy is the
 *             latest body scan's own BMR where it reports one, otherwise
 *             Katch-McArdle on the scan's lean mass, otherwise Mifflin-St Jeor
 *             on weight, height, age and sex.
 *   measured  the adaptive estimate: logged intake minus what the weight
 *             trend says was stored (`adaptiveTdee()` in the domain layer).
 *
 * Pure: everything is passed in.
 */
import type { ActivityLevel, BodyEntry, BodyScan, Day, Profile, ScanSource, Ts } from '@/data/types'
import { scanCore } from '@/domain/bodycomp'
import { ageFromBirthYear, diffDays } from '@/domain/dates'
import {
  ACTIVITY_FACTORS,
  adaptiveTdee,
  bmrKatchMcArdle,
  bmrMifflinStJeor,
  KCAL_PER_KG_BODY_WEIGHT,
  type AdaptiveTdee,
  type EnergyDay,
} from '@/domain/nutrition'

export type RestingMethod = 'scan_bmr' | 'katch_mcardle' | 'mifflin_st_jeor'

export const RESTING_METHOD_LABELS: Record<RestingMethod, string> = {
  scan_bmr: 'Measured by the scan',
  katch_mcardle: 'Katch-McArdle, from lean mass',
  mifflin_st_jeor: 'Mifflin-St Jeor, from weight, height, age and sex',
}

export interface RestingEstimate {
  /** Resting energy, kcal per day. */
  kcal: number
  method: RestingMethod
  /** The scan it came from, for the two scan-based methods. */
  scan?: { id: string; day: Day; source: ScanSource }
  /** Lean mass used by Katch-McArdle, kg. */
  leanKg?: number
}

export interface RestingInput {
  /** The latest body scan, if any. */
  scan?: BodyScan | null
  profile: Pick<Profile, 'sex' | 'birthYear' | 'heightCm'>
  /** Current body weight, kg. */
  weightKg?: number | null
  now?: Ts
}

/**
 * Best available resting-energy estimate, most direct first: the scan's own
 * BMR, then Katch-McArdle on the scan's lean mass, then Mifflin-St Jeor.
 * `undefined` when none can be worked out.
 */
export function restingEstimate({ scan, profile, weightKg, now }: RestingInput): RestingEstimate | undefined {
  if (scan) {
    const from = { id: scan.id, day: scan.day, source: scan.source }
    if (scan.bmrKcal !== undefined && scan.bmrKcal > 0) return { kcal: scan.bmrKcal, method: 'scan_bmr', scan: from }
    const lean = scanCore(scan).leanKg
    if (lean !== undefined && lean > 0) return { kcal: bmrKatchMcArdle(lean), method: 'katch_mcardle', scan: from, leanKg: lean }
  }
  const height = profile.heightCm ?? scan?.heightCm
  if (profile.sex && profile.birthYear && height && weightKg) {
    return {
      kcal: bmrMifflinStJeor({ sex: profile.sex, weightKg, heightCm: height, ageYears: ageFromBirthYear(profile.birthYear, now) }),
      method: 'mifflin_st_jeor',
    }
  }
  return undefined
}

/** What the profile still needs before Mifflin-St Jeor can run, in plain words. */
export function missingForFormula(profile: Pick<Profile, 'sex' | 'birthYear' | 'heightCm'>, weightKg?: number | null): string[] {
  const missing: string[] = []
  if (!weightKg) missing.push('body weight')
  if (!profile.heightCm) missing.push('height')
  if (!profile.birthYear) missing.push('birth year')
  if (!profile.sex) missing.push('sex')
  return missing
}

/** Total daily energy from resting energy and an activity level, kcal. */
export function formulaTdee(resting: Pick<RestingEstimate, 'kcal'>, activity: ActivityLevel): number {
  return resting.kcal * ACTIVITY_FACTORS[activity]
}

// --- the measured estimate ----------------------------------------------------------

/** Days of history the measured estimate looks at. */
export const ADAPTIVE_WINDOW_DAYS = 28

/** What `adaptiveTdee()` needs before it answers. */
export const ADAPTIVE_NEEDS = { intakeDays: 10, weighIns: 5, spanDays: 10 } as const

export interface IntakeDay {
  day: Day
  kcal: number
}

/**
 * The energy-balance record for the measured estimate: one row per day of
 * the window with what was eaten and what the scale said. Today is left out
 * of the intake while it is still being logged, so a half-logged day cannot
 * pull the average down.
 */
export function energyDays(
  intake: readonly IntakeDay[],
  weights: readonly Pick<BodyEntry, 'day' | 'weightKg'>[],
  window: { from: Day; to: Day },
  today: Day,
): EnergyDay[] {
  const byDay = new Map<Day, EnergyDay>()
  const at = (day: Day): EnergyDay => {
    let row = byDay.get(day)
    if (!row) {
      row = { day }
      byDay.set(day, row)
    }
    return row
  }
  for (const { day, kcal } of intake) {
    if (day < window.from || day > window.to || day >= today || !(kcal > 0)) continue
    at(day).intakeKcal = kcal
  }
  for (const { day, weightKg } of weights) {
    if (day < window.from || day > window.to || weightKg === undefined || !(weightKg > 0)) continue
    at(day).weightKg = weightKg
  }
  return [...byDay.values()].sort((a, b) => (a.day < b.day ? -1 : 1))
}

export interface AdaptiveProgress {
  intakeDays: number
  weighIns: number
  /** Days from the first to the last weigh-in in the window. */
  spanDays: number
  /** True once every requirement is met. */
  ready: boolean
}

/** How far the log is from supporting a measured estimate. */
export function adaptiveProgress(days: readonly EnergyDay[]): AdaptiveProgress {
  const intakeDays = days.filter((d) => d.intakeKcal !== undefined).length
  const weighed = days.filter((d) => d.weightKg !== undefined).map((d) => d.day)
  const spanDays = weighed.length > 1 ? diffDays(weighed[0] as Day, weighed[weighed.length - 1] as Day) : 0
  return {
    intakeDays,
    weighIns: weighed.length,
    spanDays,
    ready:
      intakeDays >= ADAPTIVE_NEEDS.intakeDays && weighed.length >= ADAPTIVE_NEEDS.weighIns && spanDays >= ADAPTIVE_NEEDS.spanDays,
  }
}

/** Energy stored (or released, negative) per day by a weekly weight change, kcal. */
export function storedKcalPerDay(weightChangeKgPerWeek: number): number {
  return (weightChangeKgPerWeek * KCAL_PER_KG_BODY_WEIGHT) / 7
}

export interface MeasuredExpenditure {
  result?: AdaptiveTdee
  progress: AdaptiveProgress
  days: EnergyDay[]
}

/** The measured estimate over a window, with how much data backs it (or is still missing). */
export function measuredExpenditure(
  intake: readonly IntakeDay[],
  weights: readonly Pick<BodyEntry, 'day' | 'weightKg'>[],
  window: { from: Day; to: Day },
  today: Day,
): MeasuredExpenditure {
  const days = energyDays(intake, weights, window, today)
  const result = adaptiveTdee(days)
  const out: MeasuredExpenditure = { progress: adaptiveProgress(days), days }
  if (result) out.result = result
  return out
}

export const CONFIDENCE_LABELS: Record<AdaptiveTdee['confidence'], string> = {
  low: 'Low confidence',
  medium: 'Medium confidence',
  high: 'High confidence',
}

/** How a confidence level is coloured: mint when it can be relied on, amber when it should be watched. */
export const CONFIDENCE_TONES: Record<AdaptiveTdee['confidence'], 'mint' | 'neutral' | 'amber'> = { high: 'mint', medium: 'neutral', low: 'amber' }

/** What each confidence level rests on, for the explanation. */
export const CONFIDENCE_NEEDS: Record<AdaptiveTdee['confidence'], string> = {
  low: 'Fewer than 14 logged days or 7 weigh-ins over two weeks. Treat it as a rough guide.',
  medium: 'At least 14 logged days and 7 weigh-ins over two weeks.',
  high: 'At least 21 logged days and 10 weigh-ins over three weeks.',
}

// --- choosing between the two ---------------------------------------------------------

export type ExpenditureSource = 'adaptive' | 'formula' | 'manual'

export interface ExpenditureOptions {
  /** Measured from intake and the weight trend, when the log supports it. */
  adaptive?: AdaptiveTdee
  resting?: RestingEstimate
  /** Resting energy x activity, when resting energy is known. */
  formulaKcal?: number
}

/**
 * Which estimate to base targets on when the owner has not chosen: the
 * measured one once it is at least medium confidence, otherwise the formula,
 * otherwise a low-confidence measurement, otherwise the owner types a number.
 */
export function recommendedSource(options: ExpenditureOptions): ExpenditureSource {
  if (options.adaptive && options.adaptive.confidence !== 'low') return 'adaptive'
  if (options.formulaKcal !== undefined) return 'formula'
  if (options.adaptive) return 'adaptive'
  return 'manual'
}

/** The maintenance figure of a source, kcal per day, or `undefined` when that source has nothing to offer. */
export function expenditureOf(source: ExpenditureSource, options: ExpenditureOptions, manualKcal?: number | null): number | undefined {
  if (source === 'adaptive') return options.adaptive?.tdeeKcal
  if (source === 'formula') return options.formulaKcal
  return manualKcal != null && manualKcal > 0 ? manualKcal : undefined
}
