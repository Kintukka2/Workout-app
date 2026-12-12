import { useMemo } from 'react'
import { useSettings } from '@/data/hooks'
import { useExerciseMap } from '@/data/library'
import type { MuscleId, Routine } from '@/data/types'
import { estimateRoutineDuration, type RoutineDurationEstimate } from '@/domain/routineDuration'
import {
  countSets,
  exerciseNames,
  groupLoads,
  muscleLevels,
  routineMuscleSets,
  type GroupLoad,
  type SetCounts,
} from './routineMath'

export interface RoutineFacts {
  exercises: number
  sets: SetCounts
  /** How long it is likely to take, and whether that rests on its past sessions or on the plan. */
  duration: RoutineDurationEstimate
  /** Working sets per muscle (primary 1, secondary 0.5). */
  muscleSets: Record<MuscleId, number>
  /** 0 to 1 per muscle, for a body figure. */
  levels: Partial<Record<MuscleId, number>>
  /** Muscle groups by sets, most trained first. */
  groups: GroupLoad[]
  /** Exercise names in order. */
  names: string[]
}

const NO_SESSIONS: readonly number[] = []

/**
 * Everything the cards and the detail screen say about a routine, computed
 * once.
 *
 * @param pastDurationsSec how long its recent sessions took (`routineSessionDurations()`),
 *   when they are at hand. Pass the same array while it has not changed.
 */
export function useRoutineFacts(
  routine: Pick<Routine, 'exercises'> | undefined,
  pastDurationsSec: readonly number[] = NO_SESSIONS,
): RoutineFacts | undefined {
  const index = useExerciseMap()
  const settings = useSettings()
  const defaultRestSec = settings.restTimer.defaultSec
  const warmupRestSec = settings.restTimer.warmupSec

  return useMemo(() => {
    if (!routine) return undefined
    const muscleSets = routineMuscleSets(routine.exercises, index)
    return {
      exercises: routine.exercises.length,
      sets: countSets(routine.exercises),
      duration: estimateRoutineDuration(routine.exercises, { defaultRestSec, warmupRestSec }, pastDurationsSec),
      muscleSets,
      levels: muscleLevels(muscleSets),
      groups: groupLoads(muscleSets),
      names: exerciseNames(routine, index),
    }
  }, [routine, index, pastDurationsSec, defaultRestSec, warmupRestSec])
}
