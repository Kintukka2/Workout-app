import { useEffect } from 'react'
import { toDay } from '@/domain/dates'
import { db } from '../db'
import { foodsRepo, nutritionRepo, type DayIntake } from '../repos/nutrition'
import { cardioRepo, checkinsRepo, goalsRepo } from '../repos/tracking'
import type {
  CardioSession,
  DailyCheckin,
  Day,
  DayRange,
  Food,
  Goal,
  NutritionDay,
  NutritionTargets,
  Supplement,
} from '../types'
import { useLive, useLiveOne } from './live'

// --- nutrition -----------------------------------------------------------------

/**
 * Everything about one day of eating (default today): entries by meal, totals,
 * water, the targets in force and the day's supplements.
 */
export function useNutritionDay(day: Day = toDay()): NutritionDay | undefined {
  return useLive(() => nutritionRepo.day(day), ['nutritionDay', day])
}

/** Energy and macro totals per day over a range, oldest first. Days with nothing logged are absent. */
export function useDailyIntake(range: DayRange = {}): DayIntake[] | undefined {
  return useLive(() => nutritionRepo.dailyIntake(range), ['dailyIntake', range])
}

/**
 * Foods matching a search text, most used first; all foods for empty text.
 * The starter foods are installed the first time this hook is used.
 */
export function useFoods(query = '', limit = 50): Food[] | undefined {
  useEffect(() => {
    void foodsRepo.ensureStarter()
  }, [])
  return useLive(() => foodsRepo.search(query, limit), ['foods', query, limit])
}

/** The foods logged most recently. */
export function useRecentFoods(limit = 20): Food[] | undefined {
  return useLive(() => foodsRepo.recent(limit), ['recentFoods', limit])
}

/** One food. `undefined` while loading, `null` if it does not exist. */
export function useFood(id: string | undefined): Food | null | undefined {
  return useLiveOne(() => (id ? db.foods.get(id) : undefined), ['food', id])
}

/** The nutrition targets in force on a day (default today). `null` when none were ever set. */
export function useNutritionTargets(day: Day = toDay()): NutritionTargets | null | undefined {
  return useLiveOne(() => nutritionRepo.targetsFor(day), ['nutritionTargets', day])
}

/** Every set of targets, newest first. */
export function useTargetsHistory(): NutritionTargets[] | undefined {
  return useLive(() => nutritionRepo.targetsHistory(), ['targetsHistory'])
}

/** All supplements in display order, inactive ones included. */
export function useSupplements(): Supplement[] | undefined {
  return useLive(() => nutritionRepo.supplements(), ['supplements'])
}

/** Water per day over a range, ml, by day. */
export function useDailyWater(range: DayRange = {}): Map<Day, number> | undefined {
  return useLive(() => nutritionRepo.dailyWater(range), ['dailyWater', range])
}

// --- check-ins -----------------------------------------------------------------

/** Daily check-ins in a day range, oldest first. */
export function useCheckins(range: DayRange = {}): DailyCheckin[] | undefined {
  return useLive(() => checkinsRepo.list(range), ['checkins', range])
}

/** The check-in of one day (default today). `null` when there is none yet. */
export function useCheckin(day: Day = toDay()): DailyCheckin | null | undefined {
  return useLiveOne(() => checkinsRepo.get(day), ['checkin', day])
}

// --- cardio and goals ----------------------------------------------------------

/** Cardio sessions in a day range, newest first. */
export function useCardioSessions(range: DayRange = {}): CardioSession[] | undefined {
  return useLive(() => cardioRepo.list(range), ['cardio', range])
}

/** Goals, newest first. */
export function useGoals(options: { includeArchived?: boolean } = {}): Goal[] | undefined {
  return useLive(() => goalsRepo.list(options), ['goals', options])
}
