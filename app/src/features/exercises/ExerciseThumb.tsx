import { Dumbbell } from 'lucide-react'
import { memo, useState } from 'react'
import type { Exercise } from '@/data/types'
import { cn } from '@/ui/cn'
import { exerciseThumbSrc, SCHEMATIC_FILTER } from './media'
import { MuscleFigure } from './MuscleFigure'
import { bestBodyView, exerciseLevels } from './muscles'

export interface ExerciseThumbProps {
  /** `undefined` (an id that no longer resolves) draws a neutral placeholder. */
  exercise: Pick<Exercise, 'primary' | 'secondary' | 'media'> | undefined
  /** Edge length in pixels. Default 44. */
  size?: number
  className?: string
}

/**
 * The square still of an exercise for lists and cards. Exercises without
 * media, or whose file is missing, show the body figure of their primary
 * muscles instead. Decorative: the row's text names the exercise.
 */
export const ExerciseThumb = memo(function ExerciseThumb({ exercise, size = 44, className }: ExerciseThumbProps) {
  const src = exerciseThumbSrc(exercise)
  const [failed, setFailed] = useState(false)
  const showImage = src !== undefined && !failed

  return (
    <span
      aria-hidden
      className={cn('relative grid shrink-0 place-items-center overflow-hidden rounded-sm border border-line bg-black', className)}
      style={{ width: size, height: size }}
    >
      {showImage ? (
        <img
          src={src}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
          className="size-full object-cover"
          style={{ filter: SCHEMATIC_FILTER }}
        />
      ) : exercise && exercise.primary.length > 0 ? (
        <MuscleFigure
          levels={exerciseLevels(exercise.primary, exercise.secondary)}
          view={bestBodyView(exercise.primary, exercise.secondary)}
          height={Math.round(size * 0.84)}
        />
      ) : (
        <Dumbbell className="text-fg-3" style={{ width: size * 0.42, height: size * 0.42 }} />
      )}
    </span>
  )
})
