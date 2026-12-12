/**
 * Hooks shared by the fuel screens: the selected day, the targets of a day,
 * and a few reads no shared hook covers.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { create } from 'zustand'
import { useLive, useNutritionTargets, useTargetsHistory, useWorkoutDays } from '@/data/hooks'
import { bodyRepo, nutritionRepo } from '@/data/repos'
import type { Day, DayRange, SupplementLog } from '@/data/types'
import { useUiPref, useUiStore } from '@/state'
import { dayTargets, targetsOn, type DayTargets, type FuelTargets } from './plan'
import { LAST_PORTIONS_KEY, rememberPortion, type LastPortions, type Portion } from './portions'

/**
 * The last defined value: a live query goes back to `undefined` for a moment
 * when its arguments change, and a screen should hold what it shows rather
 * than blink a skeleton.
 */
export function useKeep<T>(value: T | undefined): T | undefined {
  const [kept, setKept] = useState(value)
  if (value !== undefined && value !== kept) setKept(value)
  return value ?? kept
}

/**
 * For a sheet that is open while it has a target (`null` closes it). Keeps
 * the last target so the content stays while the sheet slides away, and
 * counts openings: use `seq` as the key of the sheet's body so every opening
 * starts with fresh state.
 */
export function useSheetTarget<T>(target: T | null): { target: T; seq: number; open: boolean } | null {
  const [shown, setShown] = useState<{ target: T; seq: number } | null>(null)
  if (target !== null && target !== shown?.target) setShown({ target, seq: (shown?.seq ?? 0) + 1 })
  const current = target !== null && target !== shown?.target ? { target, seq: (shown?.seq ?? 0) + 1 } : shown
  return current ? { ...current, open: target !== null } : null
}

/** Go back in history, or to `fallback` when the screen was opened directly. */
export function useGoBack(fallback: string): () => void {
  const navigate = useNavigate()
  return useCallback(() => {
    const index = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (index > 0) void navigate(-1)
    else void navigate(fallback, { replace: true })
  }, [navigate, fallback])
}

// --- the selected day -------------------------------------------------------------------

interface DayState {
  /** `null` follows today. */
  day: Day | null
  /** When a day other than today was last chosen or looked at. */
  touchedAt: number
  set(day: Day | null): void
  touch(): void
}

const useDayStore = create<DayState>()((set) => ({
  day: null,
  touchedAt: 0,
  set: (day) => set({ day, touchedAt: Date.now() }),
  touch: () => set({ touchedAt: Date.now() }),
}))

/** A past day stays selected this long after it was last looked at; then the diary is back on today. */
const DAY_MEMORY_MS = 20 * 60 * 1000

/**
 * The diary's selected day. It is kept while moving between the fuel
 * screens (adding to yesterday comes back to yesterday), follows midnight
 * when it is today, and returns to today after twenty minutes away.
 */
export function useSelectedDay(today: Day): [Day, (day: Day) => void] {
  const stored = useDayStore((state) => state.day)
  const setStored = useDayStore((state) => state.set)

  useEffect(() => {
    const { day, touchedAt, set, touch } = useDayStore.getState()
    if (day === null) return
    if (Date.now() - touchedAt > DAY_MEMORY_MS) set(null)
    else touch()
  }, [])

  const setDay = useCallback((day: Day) => setStored(day === today ? null : day), [setStored, today])
  return [stored === null || stored === today ? today : stored, setDay]
}

/** Read the selected day outside React (for links built in handlers). */
export function peekSelectedDay(): Day | null {
  return useDayStore.getState().day
}

// --- reads ------------------------------------------------------------------------------

/** Body weight on or before a day, kg. `null` when none was ever logged by then. */
export function useWeightOn(day: Day): number | null | undefined {
  return useLive(async () => (await bodyRepo.latestWeight(day)) ?? null, ['fuel.weightOn', day])
}

/** Days with a logged workout in a range, as a set. Empty while loading. */
export function useWorkoutDaySet(range: DayRange): ReadonlySet<Day> {
  const days = useWorkoutDays(range)
  return useMemo(() => new Set(days ?? []), [days])
}

/** Every supplement dose logged from a day on. */
export function useSupplementLogs(from: Day): SupplementLog[] | undefined {
  return useLive(() => nutritionRepo.supplementLogs({ from }), ['fuel.supplementLogs', from])
}

/**
 * The targets of one day: the stored row in force, adjusted for a training
 * or rest day when the plan splits them. `undefined` while loading, `null`
 * when no targets were ever set.
 */
export function useDayTargets(day: Day): DayTargets | null | undefined {
  const row = useNutritionTargets(day) as FuelTargets | null | undefined
  const workoutDays = useWorkoutDaySet({ from: day, to: day })
  return useMemo(() => (row === undefined ? undefined : (dayTargets(row, day, workoutDays) ?? null)), [row, day, workoutDays])
}

/**
 * A function giving the targets of any day in a range, from the targets
 * history and the workouts logged in the range. `undefined` while loading.
 */
export function useTargetsLookup(range: Required<DayRange>): ((day: Day) => DayTargets | undefined) | undefined {
  const history = useTargetsHistory() as FuelTargets[] | undefined
  const workoutDays = useWorkoutDaySet(range)
  return useMemo(() => {
    if (!history) return undefined
    return (day: Day) => dayTargets(targetsOn(history, day), day, workoutDays)
  }, [history, workoutDays])
}

/** The last portion logged of each food, and a way to record one. */
export function useLastPortions(): [LastPortions, (foodId: string, portion: Portion) => void] {
  const [map, setMap] = useUiPref<LastPortions>(LAST_PORTIONS_KEY, {})
  const remember = useCallback(
    (foodId: string, portion: Portion) => setMap(rememberPortion(readLastPortions(), foodId, portion)),
    [setMap],
  )
  return [map, remember]
}

/** The map as stored right now, so two quick adds in a row do not overwrite each other. */
function readLastPortions(): LastPortions {
  return (useUiStore.getState().prefs[LAST_PORTIONS_KEY] as LastPortions | undefined) ?? {}
}
