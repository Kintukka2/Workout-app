import { Check, ChevronDown, Flag, History, Repeat2, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useState } from 'react'
import { PROGRESSION_LABELS, type ExerciseHistoryEntry, type TrackingType } from '@/data/types'
import type { ProgressionAction } from '@/domain/progression'
import type { ActiveExercise, SetTarget } from '@/state'
import { Button } from '@/ui/Button'
import { cn } from '@/ui/cn'
import { formatNumber, formatRelativeDay } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { spring } from '@/ui/motion'
import { describeSet, describeSets, kindOf, type ColumnDef, type SessionUnits } from '../lib/fields'
import { applyTargets, canApplyTargets } from '../lib/session'

/**
 * How each suggestion is named, in the words the routine screen uses for the
 * same suggestion. A step forward reads in mint, the hue of positive change.
 */
const ACTIONS: Record<ProgressionAction, { label: string; icon: LucideIcon; forward?: boolean }> = {
  start: { label: 'First time', icon: Flag },
  add_weight: { label: 'Add weight', icon: TrendingUp, forward: true },
  add_reps: { label: 'Add reps', icon: TrendingUp, forward: true },
  add_set: { label: 'Add a set', icon: TrendingUp, forward: true },
  add_time: { label: 'Add time', icon: TrendingUp, forward: true },
  repeat: { label: 'Repeat', icon: Repeat2 },
  reduce: { label: 'Reduce', icon: TrendingDown },
  deload: { label: 'Deload', icon: TrendingDown },
}

/** `82.5 kg × 6–10`, `8–12 reps`, `0:45`: what a target asks for. */
function describeTarget(target: SetTarget | undefined, tracking: TrackingType, units: SessionUnits): string {
  if (!target) return ''
  const { repsMin, repsMax } = target
  const range = repsMin !== undefined && repsMax !== undefined && repsMin !== repsMax
  const base = describeSet(
    { ...target, reps: range ? undefined : (target.reps ?? repsMin ?? repsMax) },
    tracking,
    units,
  )
  if (!range) return base
  const reps = `${formatNumber(repsMin)}–${formatNumber(repsMax)}`
  if (base === '') return `${reps} reps`
  return tracking === 'bodyweight_reps' || tracking === 'reps_only' ? `${reps} reps` : `${base} × ${reps}`
}

/** The working sets of the last session in one line: `80 kg × 8, 8, 7`. */
function describeLast(last: ExerciseHistoryEntry, tracking: TrackingType, units: SessionUnits): string {
  const working = last.sets.filter((set) => kindOf(set.type) === 'work')
  return describeSets(working.length > 0 ? working : last.sets, tracking, units)
}

export interface CoachLineProps {
  entry: ActiveExercise
  columns: ColumnDef[]
  units: SessionUnits
  /** The previous session of the exercise. */
  last: ExerciseHistoryEntry | null | undefined
}

/**
 * Why the targets are what they are. With a suggestion from the progression
 * engine: the load and reps to aim for, the reason in plain English (more on
 * tap), and Apply to write it into the open sets. Without one: what was done
 * last time.
 */
export function CoachLine({ entry, columns, units, last }: CoachLineProps) {
  const [open, setOpen] = useState(false)
  const [applied, setApplied] = useState(false)
  const panelId = useId()
  useEffect(() => {
    if (!applied) return
    const timer = window.setTimeout(() => setApplied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [applied])

  const suggestion = entry.suggestion
  if (!suggestion) {
    if (!last) return null
    const text = describeLast(last, entry.tracking, units)
    if (!text) return null
    return (
      <div className="mx-3 mb-2 flex min-h-9 items-center gap-2.5 rounded-md border border-line bg-surface-2 px-3 py-1.5">
        <History aria-hidden className="size-4 shrink-0 text-fg-3" />
        <p className="min-w-0 flex-1 truncate text-sm text-fg-2">
          <span className="tick mr-2">Last · {formatRelativeDay(last.startedAt)}</span>
          <span className="font-medium text-fg">{text}</span>
        </p>
      </div>
    )
  }

  const action = ACTIONS[suggestion.action]
  const Icon = action.icon
  const lead = entry.sets.find((set) => !set.done && kindOf(set.type) === 'work') ?? entry.sets.find((set) => kindOf(set.type) === 'work')
  const target = describeTarget(lead?.target, entry.tracking, units)
  const canApply = canApplyTargets(entry, columns)
  const [reason, ...more] = suggestion.reasons

  const toggle = () => {
    haptics.tap()
    setOpen((value) => !value)
  }
  const apply = () => {
    if (applyTargets(entry.id, columns) > 0) {
      haptics.success()
      setApplied(true)
    }
  }

  return (
    <div className="mx-3 mb-2 overflow-hidden rounded-md border border-line bg-surface-2 hl">
      <div className="flex items-center">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`Coach: ${action.label}${target ? `, ${target}` : ''}. ${open ? 'Hide' : 'Show'} the reasons`}
          onClick={toggle}
          className="flex min-w-0 flex-1 items-center gap-2.5 py-2 pl-3 text-left"
        >
          <Icon aria-hidden className={cn('size-4 shrink-0', action.forward ? 'text-mint' : 'text-fg-2')} />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              {target ? <span className="shrink-0 text-sm leading-4 font-semibold text-fg">{target}</span> : null}
              <span className={cn('tick truncate', action.forward && 'text-mint')}>
                {target ? action.label : `Coach · ${action.label}`}
              </span>
            </span>
            {reason ? <span className={cn('mt-1 block text-xs leading-[1.4] text-fg-2', !open && 'truncate')}>{reason}</span> : null}
          </span>
        </button>
        {canApply || applied ? (
          <Button
            size="sm"
            variant="secondary"
            haptic={false}
            disabled={!canApply}
            onClick={apply}
            aria-label={applied ? 'Applied to the open sets' : 'Apply the suggestion to the open sets'}
            leading={applied ? <Check className="size-4" strokeWidth={2.5} /> : undefined}
            className="ml-2 h-8 px-3 disabled:opacity-100"
          >
            {applied ? 'Applied' : 'Apply'}
          </Button>
        ) : null}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={toggle}
          className="grid h-11 w-9 shrink-0 place-items-center text-fg-3 active:text-fg"
        >
          <ChevronDown className={cn('size-4 transition-transform duration-(--dur-spring) ease-spring', open && 'rotate-180')} />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            id={panelId}
            key="why"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0, transition: { duration: 0.14, ease: [0.3, 0, 1, 1] } }}
            transition={spring.touch}
            className="overflow-hidden"
          >
            <div className="border-t border-line px-3 pt-2.5 pb-3">
              {more.map((line) => (
                <p key={line} className="mb-2 text-pretty text-xs leading-[1.5] text-fg-2">
                  {line}
                </p>
              ))}
              {suggestion.wouldChange.length > 0 ? (
                <>
                  <p className="tick mt-1">What would change it</p>
                  <ul className="mt-1.5 flex flex-col gap-1.5">
                    {suggestion.wouldChange.map((line) => (
                      <li key={line} className="flex gap-2 text-pretty text-xs leading-[1.5] text-fg-2">
                        <span aria-hidden className="mt-[7px] size-1 shrink-0 rounded-full bg-fg-3" />
                        {line}
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              <p className="tick mt-3">Rule · {PROGRESSION_LABELS[suggestion.rule].name}</p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
