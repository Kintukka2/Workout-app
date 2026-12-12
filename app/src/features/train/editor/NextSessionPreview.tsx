import { useExercise } from '@/data/library'
import type { RoutineExercise } from '@/data/types'
import { cn } from '@/ui/cn'
import { Skeleton } from '@/ui/Skeleton'
import { StatusPill } from '@/ui/StatusPill'
import { ACTION_LABELS, isStepUp, suggestionText } from '../progressionText'
import { useEntrySuggestion, useTargetFormatters, type WeekModifiers } from '../useEntrySuggestion'

export interface NextSessionPreviewProps {
  /** The entry as it stands in the editor: the preview follows every change to it. */
  entry: Pick<RoutineExercise, 'exerciseId' | 'sets' | 'progression'>
  modifiers?: WeekModifiers
  className?: string
}

/**
 * What the progression engine would ask for the next time this exercise is
 * performed, and why: the same suggestion the workout will start with.
 */
export function NextSessionPreview({ entry, modifiers, className }: NextSessionPreviewProps) {
  const exercise = useExercise(entry.exerciseId)
  const fmt = useTargetFormatters()
  const result = useEntrySuggestion(entry, modifiers)

  return (
    <div className={cn('rounded-md border border-line bg-black/50 px-3.5 py-3', className)} aria-live="polite">
      <div className="flex min-h-5 items-center justify-between gap-3">
        <span className="eyebrow">Next workout</span>
        {result ? (
          <StatusPill size="sm" dot={false} tone={isStepUp(result.suggestion.action) ? 'mint' : 'neutral'}>
            {ACTION_LABELS[result.suggestion.action]}
          </StatusPill>
        ) : null}
      </div>
      {result ? (
        <>
          <p className="display mt-2 text-2xl leading-7 text-fg">
            {suggestionText(result.suggestion.sets, exercise?.tracking ?? 'weight_reps', fmt)}
          </p>
          <p className="mt-1.5 text-sm text-pretty text-fg-2">{result.suggestion.reasons.slice(0, 2).join(' ')}</p>
          {result.suggestion.wouldChange[0] ? (
            <p className="mt-2 border-t border-line pt-2 text-xs text-pretty text-fg-2">{result.suggestion.wouldChange[0]}</p>
          ) : null}
        </>
      ) : (
        <div aria-hidden className="mt-2.5 flex flex-col gap-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-3.5 w-full" />
        </div>
      )}
    </div>
  )
}
