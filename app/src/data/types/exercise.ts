import type { EquipmentId, ExerciseCategory, MuscleId, TrackingType } from './taxonomy'

export interface ExerciseMedia {
  /** Small still, shown in lists. Path relative to the site root, e.g. `/media/ex/bench-press.webp`. */
  thumb?: string
  /** Looping animation (animated WebP, GIF or MP4). */
  anim?: string
  /** Still frames, when the source has stills only (start and end position). */
  frames?: string[]
}

/**
 * One exercise in the library. Built-in exercises ship in `exercises.json` and
 * use a stable slug id (`barbell-bench-press`); custom ones use `custom_<id>`.
 */
export interface Exercise {
  id: string
  name: string
  aliases?: string[]
  category: ExerciseCategory
  equipment: EquipmentId
  /** One or two prime movers. Counted as a full set in volume analytics. */
  primary: MuscleId[]
  /** Assisting muscles. Counted as half a set. */
  secondary: MuscleId[]
  mechanics?: 'compound' | 'isolation'
  force?: 'push' | 'pull' | 'static'
  level?: 'beginner' | 'intermediate' | 'advanced'
  tracking: TrackingType
  /** Performed one side at a time. */
  unilateral?: boolean
  instructions: string[]
  tips?: string[]
  media?: ExerciseMedia
  /** Key of the dataset the entry came from, for attribution. */
  source?: string
  /** 0-100. Higher sorts first in the picker before the user has history. */
  popularity?: number
  isCustom?: boolean
  archived?: boolean
}
