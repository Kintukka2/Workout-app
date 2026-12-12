import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { Exercise } from '@/data/types'
import { cn } from '@/ui/cn'
import { haptics, type HapticKind } from '@/ui/haptics'
import { ExerciseThumb } from './ExerciseThumb'
import { exerciseSubtitle } from './labels'

/** Height of a row in pixels. The virtualised lists rely on it. */
export const EXERCISE_ROW_HEIGHT = 64

export interface ExerciseRowProps {
  exercise: Exercise
  /** Navigate on press. */
  to?: string
  /** Called on press (the row becomes a button). */
  onPress?: (exercise: Exercise) => void
  /** Haptic for `onPress`. Default `tap`; use `select` when the press toggles. */
  haptic?: HapticKind
  /** At the end of the row: a selection mark, a count, a date. */
  trailing?: ReactNode
  /** Lifts the row a step, for a chosen exercise. */
  selected?: boolean
  /** `aria-pressed` for rows that toggle. */
  pressed?: boolean
  className?: string
}

/**
 * An exercise in a list: its still, its name, and its primary muscles and
 * equipment. Fixed height, full bleed, with the page gutter inside.
 */
export function ExerciseRow({ exercise, to, onPress, haptic = 'tap', trailing, selected, pressed, className }: ExerciseRowProps) {
  const classes = cn(
    'flex w-full items-center gap-3 px-gutter text-left',
    'transition-colors duration-(--dur-base) ease-out active:bg-white/6',
    selected && 'bg-white/[0.045]',
    className,
  )
  const content = (
    <>
      <ExerciseThumb exercise={exercise} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-base font-medium text-fg">{exercise.name}</span>
          {exercise.isCustom ? (
            <span className="tick shrink-0 rounded-full border border-line-strong px-1.5 py-px leading-3">Custom</span>
          ) : null}
        </span>
        <span className="mt-0.5 block truncate text-sm text-fg-2">{exerciseSubtitle(exercise)}</span>
      </span>
      {trailing ? <span className="flex shrink-0 items-center gap-2">{trailing}</span> : null}
    </>
  )
  const style = { height: EXERCISE_ROW_HEIGHT }

  if (to) {
    return (
      <Link to={to} className={classes} style={style} onClick={() => haptics.tap()}>
        {content}
      </Link>
    )
  }
  if (onPress) {
    return (
      <button
        type="button"
        aria-pressed={pressed}
        className={classes}
        style={style}
        onClick={() => {
          haptics[haptic]()
          onPress(exercise)
        }}
      >
        {content}
      </button>
    )
  }
  return (
    <div className={classes} style={style}>
      {content}
    </div>
  )
}
