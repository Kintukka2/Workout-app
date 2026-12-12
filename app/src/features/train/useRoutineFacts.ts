import { useMemo } from 'react'
import { useSettings } from '@/data/hooks'
import { useExerciseMap } from '@/data/library'
import type { MuscleId, Routine } from '@/data/types'
import {
  countSets,
  estimateDurationSec,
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
  /** Typical length when known from past sessions, else the estimate from the plan. Seconds. */
  durationSec: number
  /** True when `durationSec` comes from past sessions rather than the plan. */
  durationIsMeasured: boolean
  /** Working sets per muscle (primary 1, secondary 0.5). */
  muscleSets: Record<MuscleId, number>
  /** 0 to 1 per muscle, for a body figure. */
  levels: Partial<Record<MuscleId, number>>
  /** Muscle groups by sets, most trained first. */
  groups: GroupLoad[]
  /** Exercise names in order. */
  names: string[]
}

/**
 * Everything the cards and the detail screen say about a routine, computed
 * once. Pass `typicalSec` (see `typicalDurationSec`) when its past sessions
 * are at hand.
 */
export function useRoutineFacts(routine: Pick<Routine, 'exercises'> | undefined, typicalSec?: number): RoutineFacts | undefined {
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
      durationSec: typicalSec ?? estimateDurationSec(routine.exercises, { defaultRestSec, warmupRestSec }),
      durationIsMeasured: typicalSec !== undefined,
      muscleSets,
      levels: muscleLevels(muscleSets),
      groups: groupLoads(muscleSets),
      names: exerciseNames(routine, index),
    }
  }, [routine, index, typicalSec, defaultRestSec, warmupRestSec])
}
