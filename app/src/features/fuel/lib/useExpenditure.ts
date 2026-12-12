/**
 * The owner's energy expenditure as of today, from whatever the device
 * knows: the measured estimate (intake against the weight trend) and the
 * formula estimate (resting energy x activity), side by side.
 */
import { useMemo } from 'react'
import { useBodyEntries, useDailyIntake, useLatestScan, useLatestWeight, useSettings } from '@/data/hooks'
import type { ActivityLevel, BodyScan, Day } from '@/data/types'
import { scanCore } from '@/domain/bodycomp'
import { addDays } from '@/domain/dates'
import {
  ADAPTIVE_WINDOW_DAYS,
  formulaTdee,
  measuredExpenditure,
  missingForFormula,
  recommendedSource,
  restingEstimate,
  type ExpenditureOptions,
  type ExpenditureSource,
  type MeasuredExpenditure,
  type RestingEstimate,
} from './expenditure'

export interface Expenditure {
  /** Body weight to plan with: the latest weigh-in, else the latest scan's. */
  weightKg?: number
  measured: MeasuredExpenditure
  resting?: RestingEstimate
  activity: ActivityLevel
  /** Resting energy x activity, kcal per day. */
  formulaKcal?: number
  /** What the profile lacks for a formula estimate when there is no scan to use. */
  missing: string[]
  scan: BodyScan | null
  /** The figures a source can be chosen from. */
  options: ExpenditureOptions
  /** The source to use when the owner has not chosen. */
  recommended: ExpenditureSource
}

/** `undefined` while the data it needs is loading. */
export function useExpenditure(today: Day): Expenditure | undefined {
  const { profile } = useSettings()
  const window = useMemo(() => ({ from: addDays(today, -ADAPTIVE_WINDOW_DAYS), to: today }), [today])
  const intake = useDailyIntake(window)
  const body = useBodyEntries(window)
  const latestWeight = useLatestWeight()
  const scan = useLatestScan()

  return useMemo(() => {
    if (intake === undefined || body === undefined || latestWeight === undefined || scan === undefined) return undefined
    const weightKg = latestWeight ?? (scan ? scanCore(scan).weightKg : undefined)
    const measured = measuredExpenditure(
      intake.map((row) => ({ day: row.day, kcal: row.totals.kcal })),
      body,
      window,
      today,
    )
    const resting = restingEstimate({ scan, profile, weightKg })
    const activity = profile.activityLevel ?? 'moderate'
    const out: Expenditure = { measured, activity, missing: resting ? [] : missingForFormula(profile, weightKg), scan, options: {}, recommended: 'manual' }
    if (weightKg !== undefined) out.weightKg = weightKg
    if (resting) {
      out.resting = resting
      out.formulaKcal = formulaTdee(resting, activity)
      out.options.resting = resting
      out.options.formulaKcal = out.formulaKcal
    }
    if (measured.result) out.options.adaptive = measured.result
    out.recommended = recommendedSource(out.options)
    return out
  }, [intake, body, latestWeight, scan, profile, window, today])
}
