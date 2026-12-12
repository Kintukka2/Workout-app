import { Ellipsis, Play } from 'lucide-react'
import { Link } from 'react-router'
import type { Routine } from '@/data/types'
import { formatDurationEstimate } from '@/domain/routineDuration'
import { MuscleFigure } from '@/features/exercises/ExercisePicker'
import { Card } from '@/ui/Card'
import { formatCount } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { lastDoneText } from './lastDone'
import { useRoutineFacts } from './useRoutineFacts'

export interface RoutineCardProps {
  routine: Routine
  /** How long its recent workouts took, newest first, when they are at hand. */
  past?: readonly number[] | undefined
  onMenu: (routine: Routine) => void
  onStart: (routine: Routine) => void
  /** Shows a spinner on the start button. */
  starting?: boolean
}

/**
 * A routine in the list: its exercises, the muscles it trains as a figure,
 * and how big, how long and how recent it is. The card opens the routine;
 * the two buttons start it or open its actions.
 */
export function RoutineCard({ routine, past, onMenu, onStart, starting }: RoutineCardProps) {
  const facts = useRoutineFacts(routine, past)
  const names = facts?.names ?? []
  const shown = names.slice(0, 4)
  const more = names.length - shown.length

  // The meta line, part by part.
  const count = `${facts?.exercises ?? 0} ex`
  const sets = formatCount(facts?.sets.working ?? 0, 'set')
  const estimate = facts && facts.sets.working > 0 ? formatDurationEstimate(facts.duration.seconds) : undefined
  const last = routine.lastPerformedAt ? lastDoneText(routine.lastPerformedAt) : 'new'
  const meta = [count, sets, estimate, last].filter((part) => part !== undefined)

  return (
    <Card
      padding="none"
      className="transition-[scale,background-color] duration-(--dur-spring) ease-spring has-[>a:active]:scale-[0.985] has-[>a:active]:bg-surface-2"
    >
      {/* The card is the link; the buttons sit above it. */}
      <Link
        to={`/train/routine/${routine.id}`}
        aria-label={`Open ${routine.name}`}
        className="absolute inset-0 rounded-[inherit] outline-offset-[-2px]"
        onClick={() => haptics.tap()}
      />
      <div className="pointer-events-none relative flex items-start gap-3 px-4 pt-4">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-md font-semibold text-fg">{routine.name}</h3>
          <p className="mt-1 line-clamp-2 min-h-9 text-sm text-fg-2">
            {names.length === 0 ? 'No exercises yet' : shown.join(', ')}
            {more > 0 ? ` +${more}` : null}
          </p>
        </div>
        <MuscleFigure levels={facts?.levels} height={66} className="mt-0.5" />
      </div>
      <div className="pointer-events-none relative flex items-center gap-3 pt-1.5 pr-3 pb-2.5 pl-4">
        {/*
          How big, how long, how recent. Each part shows whole or not at all: when they do not all fit
          beside the buttons, the least needed gives way first (the count of exercises, which are named
          above; then the sets). They are laid out from the end, most needed first, so the ones that
          do not fit fall to a second line, which is not shown; they still read left to right.
        */}
        <p className="tick relative h-[1lh] min-w-0 flex-1" data-routine-meta>
          {facts ? (
            <>
              <span className="sr-only">{meta.join(' · ')}</span>
              <span aria-hidden className="flex h-full flex-row-reverse flex-wrap justify-end overflow-hidden whitespace-pre">
                <span>
                  {' · '}
                  {last}
                </span>
                {/* The estimate keeps its own case: `min` is a unit. */}
                {estimate ? <span className="normal-case">{estimate}</span> : null}
                <span>
                  {sets}
                  {estimate ? ' · ' : null}
                </span>
                <span>
                  {count}
                  {' · '}
                </span>
              </span>
            </>
          ) : null}
        </p>
        <IconButton label={`Actions for ${routine.name}`} size="sm" className="pointer-events-auto text-fg-2" onClick={() => onMenu(routine)}>
          <Ellipsis />
        </IconButton>
        <IconButton
          label={`Start ${routine.name}`}
          size="sm"
          variant="soft"
          className="pointer-events-auto"
          disabled={starting || routine.exercises.length === 0}
          onClick={() => onStart(routine)}
        >
          <Play className="translate-x-px fill-current" />
        </IconButton>
      </div>
    </Card>
  )
}
