/**
 * Muscle helpers shared by the exercise visuals: which side of the body shows
 * a set of muscles best, and how brightly each should be lit.
 */
import type { MuscleId } from '@/data/types'
import { MUSCLES } from '@/data/types'
import { BODY, type BodyView } from '@/ui/body'

/** 0 to 1 per muscle. Missing muscles are unlit. */
export type MuscleLevels = Partial<Record<MuscleId, number>>

const IN_VIEW: Record<BodyView, ReadonlySet<MuscleId>> = {
  front: new Set(BODY.front.muscles.map((plate) => plate.id)),
  back: new Set(BODY.back.muscles.map((plate) => plate.id)),
}

/** Muscles drawn on both sides that read better from behind. */
const PREFER_BACK: ReadonlySet<MuscleId> = new Set(['triceps', 'calves', 'traps', 'abductors', 'neck'])

/** How bright a secondary muscle is next to a primary one. */
export const SECONDARY_LEVEL = 0.34

/**
 * The side of the body that shows these muscles best. Primary muscles decide,
 * the first listed (the prime mover) counting most; secondary ones only break
 * a tie.
 */
export function bestBodyView(primary: readonly MuscleId[], secondary: readonly MuscleId[] = []): BodyView {
  const score = (view: BodyView): number => {
    const other: BodyView = view === 'front' ? 'back' : 'front'
    let total = 0
    const add = (muscle: MuscleId, weight: number) => {
      if (!IN_VIEW[view].has(muscle)) return
      const onBoth = IN_VIEW[other].has(muscle)
      const preferred = !onBoth || (PREFER_BACK.has(muscle) ? view === 'back' : view === 'front')
      total += weight * (preferred ? 1 : 0.4)
    }
    primary.forEach((muscle, index) => add(muscle, Math.max(0.6, 1 - 0.2 * index)))
    for (const muscle of secondary) add(muscle, 0.1)
    return total
  }
  return score('back') > score('front') ? 'back' : 'front'
}

/** Levels for one exercise: primary muscles fully lit, secondary ones at about a third. */
export function exerciseLevels(primary: readonly MuscleId[], secondary: readonly MuscleId[] = []): MuscleLevels {
  const levels: MuscleLevels = {}
  for (const muscle of secondary) levels[muscle] = SECONDARY_LEVEL
  for (const muscle of primary) levels[muscle] = 1
  return levels
}

/** `Chest, Triceps`: muscle names in the given order. */
export function muscleNames(muscles: readonly MuscleId[]): string {
  return muscles.map((muscle) => MUSCLES[muscle].name).join(', ')
}
