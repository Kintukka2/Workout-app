/**
 * State shared by the calculators: inputs that are remembered between visits,
 * numbers handed over in the address, and weights typed in the user's unit.
 */
import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import type { LengthUnit, WeightUnit } from '@/data/types'
import { fromDisplayLength, fromDisplayWeight, round, toDisplayLength, toDisplayWeight } from '@/domain/units'
import { useUiPref } from '@/state'

/** A calculator input kept in the UI preferences: `useToolPref('plates', 'targetKg', 100)`. */
export function useToolPref<T>(tool: string, key: string, initial: T): [T, (value: T) => void] {
  return useUiPref<T>(`tools.${tool}.${key}`, initial)
}

/**
 * Numbers another screen passed in the address, applied once when the tool
 * opens: `/tools/plates?kg=102.5`, `/tools/one-rep-max?kg=100&reps=5`.
 * Values outside `min` to `max`, or that are not numbers, are ignored.
 */
export function useQueryNumber(name: string, apply: (value: number) => void, limits: { min?: number; max?: number } = {}): void {
  const [params] = useSearchParams()
  const raw = params.get(name)
  useEffect(() => {
    if (raw === null || raw.trim() === '') return
    const value = Number(raw)
    if (!Number.isFinite(value)) return
    if (limits.min !== undefined && value < limits.min) return
    if (limits.max !== undefined && value > limits.max) return
    apply(value)
    // Applied when the address changes, not when the setter's identity does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw])
}

/** A stored weight as the number to show in a field: two decimals in kilograms, one in pounds. */
export function shownWeight(kg: number | null, unit: WeightUnit): number | null {
  return kg == null ? null : round(toDisplayWeight(kg, unit), unit === 'kg' ? 2 : 1)
}

/** A typed weight back to kilograms. */
export function typedWeight(value: number | null, unit: WeightUnit): number | null {
  return value == null ? null : fromDisplayWeight(value, unit)
}

/** A stored length as the number to show in a field, to one decimal. */
export function shownLength(cm: number | null, unit: LengthUnit): number | null {
  return cm == null ? null : round(toDisplayLength(cm, unit), 1)
}

export function typedLength(value: number | null, unit: LengthUnit): number | null {
  return value == null ? null : fromDisplayLength(value, unit)
}

/** The keypad step for a weight in the user's unit: a small plate either way. */
export function weightStep(unit: WeightUnit): number {
  return unit === 'kg' ? 2.5 : 5
}

/** A round starting weight for a calculator that has never been used: 100 kg, or 225 lb. */
export function defaultWeightKg(unit: WeightUnit): number {
  return unit === 'kg' ? 100 : fromDisplayWeight(225, 'lb')
}
