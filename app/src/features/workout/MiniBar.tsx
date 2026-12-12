/**
 * Active-workout mini-bar.
 *
 * The shell renders this in the dock, directly above the bottom navigation,
 * on every screen. It shows the running workout at a glance (time, the
 * exercise and set that are next, or the rest countdown) and returns to
 * `/workout` on tap. It renders nothing when no workout is in progress and
 * on `/workout` itself.
 *
 * Because the shell keeps it mounted everywhere, it also hosts the effects a
 * workout needs on every screen: the end-of-rest cue and the wake lock.
 */
import { ChevronUp } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { useExercise, useLastPerformance, useSettings } from '@/data/hooks'
import { useActiveExercise, useElapsedSec, useIsWorkoutActive, useNextSet, useRestTimer, useWorkoutTotals } from '@/state'
import { formatDuration, formatTimer } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { Ring } from '@/ui/Ring'
import { useSessionEffects } from './lib/effects'
import { describeSet, labelSets } from './lib/fields'
import { matchPrevious, rowHints } from './lib/previous'

export function MiniBar() {
  useSessionEffects()
  const active = useIsWorkoutActive()
  const { pathname } = useLocation()
  if (!active || pathname.replace(/\/+$/, '') === '/workout') return null
  return <Bar />
}

export default MiniBar

function Bar() {
  const elapsed = useElapsedSec()
  const totals = useWorkoutTotals()
  const rest = useRestTimer()
  const next = useNextSet()
  const entry = useActiveExercise(next?.exerciseId)
  const exercise = useExercise(entry?.exerciseId)
  const last = useLastPerformance(entry?.exerciseId)
  const settings = useSettings()
  const resting = rest.active && !rest.finished

  // What the next set asks for, the way its row shows it: typed values first, placeholders otherwise.
  let target = ''
  let setName = ''
  if (entry && next) {
    const set = entry.sets[next.setIndex]
    const previous = matchPrevious(entry.sets, last?.sets)[next.setIndex]
    const hints = rowHints(entry.sets, next.setIndex, previous)
    target = set ? describeSet({ ...hints, ...set, rpe: undefined }, entry.tracking, settings.units) : ''
    setName = labelSets(entry.sets)[next.setIndex]?.name ?? ''
  }

  // The first line is the exercise that is next, resting or not: a long name is cut there, where there is
  // room for it, and never crowds out the set. The ring says whether it is a rest that is running.
  const title = entry ? (exercise?.name ?? 'Next set') : resting ? 'Rest' : totals.plannedSets > 0 ? 'All sets done' : 'Workout'
  const fallback = totals.plannedSets > 0 ? 'Finish when you are ready' : 'Add an exercise'

  // The bar is frosted chrome like the tab bar under it (`glass`, base.css): its fill hides the page whether
  // or not the blur is drawn. The glass is on the link itself; nothing around it may be a backdrop root.
  return (
    <div className="px-3">
      <Link
        to="/workout"
        onClick={() => haptics.tap()}
        aria-label={`Workout in progress, ${formatDuration(elapsed, 'long')}. ${resting ? `Resting, ${formatTimer(rest.remainingSec)} left. ` : ''}Open`}
        className="glass hl-strong press mx-auto flex h-14 max-w-md items-center gap-3 rounded-full border border-line-strong pr-4 pl-1.5 shadow-float"
      >
        {resting ? (
          <Ring value={1 - rest.progress} tone="cyan" size={44} thickness={3.5} label="Rest left">
            <span className="font-mono text-micro leading-none font-medium text-fg">{formatTimer(rest.remainingSec)}</span>
          </Ring>
        ) : (
          <Ring value={totals.completion} tone="accent" size={44} thickness={3.5} label="Sets done">
            <span className="display text-base leading-none text-fg">{totals.sets}</span>
          </Ring>
        )}
        <span className="min-w-0 flex-1">
          <span data-minibar-title className="block truncate text-sm leading-[1.15rem] font-semibold text-fg">
            {title}
          </span>
          <span data-minibar-detail className="tick mt-0.5 flex min-w-0 normal-case">
            {entry ? (
              <>
                {/* The set keeps its full width; only what it asks for may be cut, at its end. */}
                <span data-minibar-set className="shrink-0 whitespace-pre">
                  {[resting ? 'Rest, then' : null, setName].filter(Boolean).join(' ')}
                  {setName && target ? ' · ' : ''}
                </span>
                <span className="min-w-0 truncate">{target}</span>
              </>
            ) : (
              <span className="min-w-0 truncate">{fallback}</span>
            )}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <span role="timer" aria-hidden className="font-mono text-sm font-medium text-fg">
            {formatDuration(elapsed, 'clock')}
          </span>
          <ChevronUp aria-hidden className="size-4 text-fg-2" />
        </span>
      </Link>
    </div>
  )
}
