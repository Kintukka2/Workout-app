import { ChevronDown, ChevronRight, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useSettings } from '@/data/hooks'
import { useExercise } from '@/data/library'
import type { RoutineExercise, SetTemplate } from '@/data/types'
import { PROGRESSION_LABELS } from '@/data/types'
import { ExerciseThumb } from '@/features/exercises/ExercisePicker'
import { Button } from '@/ui/Button'
import { cn } from '@/ui/cn'
import { formatDuration, formatWeight } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { Stepper } from '@/ui/Stepper'
import { TextArea } from '@/ui/TextField'
import { describeRule } from '../progressionText'
import { entryPlanText, setTargetText } from '../routineMath'
import { usesDistance, usesDuration, usesWeight } from '../tracking'
import { engineStepKg, useTargetFormatters } from '../useEntrySuggestion'
import { setLabels, withField, withWarmupCount, withWorkingSetCount } from './draft'
import { NextSessionPreview } from './NextSessionPreview'

export interface ExerciseEditorCardProps {
  entry: RoutineExercise
  /** Letter of the superset the entry is in. */
  letter: string | undefined
  /** Names of its superset partners, for the Superset row. */
  partners: string[]
  expanded: boolean
  onToggle: () => void
  /** The drag grip from `SortableItem`. */
  handle: ReactNode
  onChange: (update: (entry: RoutineExercise) => RoutineExercise) => void
  onEditSet: (setId: string) => void
  onEditRest: () => void
  onEditProgression: () => void
  onEditSuperset: () => void
  onRemove: () => void
}

/**
 * One exercise in the routine editor. Collapsed it is a row: grip, still,
 * name and plan. Expanded it shows the set counts, each set's targets, rest,
 * progression, superset and note, and what the engine would ask for next.
 */
export function ExerciseEditorCard({
  entry,
  letter,
  partners,
  expanded,
  onToggle,
  handle,
  onChange,
  onEditSet,
  onEditRest,
  onEditProgression,
  onEditSuperset,
  onRemove,
}: ExerciseEditorCardProps) {
  const exercise = useExercise(entry.exerciseId)
  const settings = useSettings()
  const fmt = useTargetFormatters()
  const tracking = exercise?.tracking ?? 'weight_reps'
  const rest = entry.restSec ?? settings.restTimer.defaultSec
  // The details mount on first opening and then stay, so closing can animate too.
  const [opened, setOpened] = useState(expanded)
  if (expanded && !opened) setOpened(true)

  return (
    <div className={cn('hl relative overflow-hidden rounded-lg border bg-surface-1', expanded ? 'border-line-strong' : 'border-line')}>
      {letter ? <span aria-hidden className="absolute top-0 bottom-0 left-0 z-10 w-0.5 bg-fg-2" /> : null}
      <div className="flex items-center pr-3 pl-1.5">
        <span className="grid w-9 shrink-0 place-items-center [&>button]:mr-0">{handle}</span>
        <button
          type="button"
          aria-expanded={expanded}
          data-testid="editor-exercise"
          onClick={() => {
            haptics.tap()
            onToggle()
          }}
          className="flex min-h-[4.5rem] min-w-0 flex-1 items-center gap-3 py-3 pl-1 text-left"
        >
          <ExerciseThumb exercise={exercise} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-medium text-fg">{exercise?.name ?? 'Unknown exercise'}</span>
            <span className="mt-0.5 block truncate text-sm text-fg-2">
              {letter ? <span className="tick mr-1.5 text-fg">Superset {letter}</span> : null}
              {entryPlanText(entry.sets, tracking, fmt, rest > 0 ? formatDuration(rest, 'clock') : undefined)}
            </span>
          </span>
          <ChevronDown
            aria-hidden
            className={cn('size-[18px] shrink-0 text-fg-2 transition-transform duration-(--dur-spring) ease-spring', expanded && 'rotate-180')}
          />
        </button>
      </div>

      <div
        inert={!expanded}
        className={cn(
          'grid transition-[grid-template-rows] duration-(--dur-spring) ease-spring',
          expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div className="min-h-0 overflow-hidden">
          {opened ? (
            <Details
              entry={entry}
              partners={partners}
              onChange={onChange}
              onEditSet={onEditSet}
              onEditRest={onEditRest}
              onEditProgression={onEditProgression}
              onEditSuperset={onEditSuperset}
              onRemove={onRemove}
            />
          ) : null}
        </div>
      </div>
    </div>
  )
}

type DetailsProps = Pick<
  ExerciseEditorCardProps,
  'entry' | 'partners' | 'onChange' | 'onEditSet' | 'onEditRest' | 'onEditProgression' | 'onEditSuperset' | 'onRemove'
>

function Details({ entry, partners, onChange, onEditSet, onEditRest, onEditProgression, onEditSuperset, onRemove }: DetailsProps) {
  const exercise = useExercise(entry.exerciseId)
  const settings = useSettings()
  const fmt = useTargetFormatters()
  const unit = settings.units.weight
  const tracking = exercise?.tracking ?? 'weight_reps'
  const weighted = usesWeight(tracking)

  const warmups = entry.sets.filter((set) => set.type === 'warmup').length
  const working = entry.sets.length - warmups
  const labels = setLabels(entry.sets)
  const rule = entry.progression ?? settings.defaultProgression
  const ruleName = entry.progression ? PROGRESSION_LABELS[entry.progression.kind].name : `Default · ${PROGRESSION_LABELS[rule.kind].name}`
  const stepKg = engineStepKg(exercise, settings)

  const targetHeading = usesDuration(tracking) && !usesDistance(tracking) ? 'Time' : usesDistance(tracking) ? 'Distance' : 'Reps'
  const weightHeading = tracking === 'assisted_bodyweight' ? 'Assist' : tracking === 'weighted_bodyweight' ? 'Added' : 'Weight'
  const columns = weighted ? 'grid-cols-[2.25rem_1fr_1fr_3rem_1rem]' : 'grid-cols-[2.25rem_1fr_3rem_1rem]'

  const weightText = (set: SetTemplate): string =>
    set.targetWeightKg !== undefined ? formatWeight(set.targetWeightKg, unit) : 'Auto'

  return (
    <div className="flex flex-col gap-4 border-t border-line px-4 pt-4 pb-4" data-testid="editor-details">
      <div className="grid grid-cols-2 gap-3">
        <CountStepper
          label="Working sets"
          value={working}
          min={1}
          max={12}
          onChange={(count) => onChange((current) => ({ ...current, sets: withWorkingSetCount(current.sets, count, exercise) }))}
        />
        <CountStepper
          label="Warm-ups"
          value={warmups}
          min={0}
          max={6}
          onChange={(count) => onChange((current) => ({ ...current, sets: withWarmupCount(current.sets, count) }))}
        />
      </div>

      <div data-testid="planned-sets">
        <div aria-hidden className={cn('grid items-center gap-2 px-1 pb-1.5', columns)}>
          <span className="tick">Set</span>
          <span className="tick">{targetHeading}</span>
          {weighted ? <span className="tick">{weightHeading}</span> : null}
          <span className="tick">RPE</span>
          <span />
        </div>
        <ul aria-label="Planned sets">
          {entry.sets.map((set, index) => {
            const target = setTargetText(set, tracking, fmt)
            return (
              <li key={set.id}>
                <button
                  type="button"
                  aria-label={[
                    `Edit set ${labels[index]}`,
                    target ?? 'no target',
                    weighted ? `weight ${weightText(set)}` : undefined,
                    set.targetRpe !== undefined ? `RPE ${set.targetRpe}` : undefined,
                  ]
                    .filter((part) => part !== undefined)
                    .join(', ')}
                  onClick={() => {
                    haptics.tap()
                    onEditSet(set.id)
                  }}
                  className={cn(
                    'grid min-h-12 w-full items-center gap-2 rounded-sm border-t border-line px-1 text-left',
                    'transition-colors duration-(--dur-base) ease-out active:bg-white/5',
                    columns,
                  )}
                >
                  <span
                    className={cn(
                      'grid size-6 place-items-center rounded-full font-mono text-label font-medium',
                      set.type === 'normal' ? 'bg-white/8 text-fg' : 'border border-line-strong text-fg-2',
                    )}
                  >
                    {labels[index]}
                  </span>
                  <span className={cn('truncate text-base', target ? 'text-fg' : 'text-fg-2')}>{target ?? '–'}</span>
                  {weighted ? (
                    <span className={cn('truncate text-base', set.targetWeightKg !== undefined ? 'text-fg' : 'text-fg-2')}>{weightText(set)}</span>
                  ) : null}
                  <span className={cn('text-base', set.targetRpe !== undefined ? 'text-fg' : 'text-fg-2')}>{set.targetRpe ?? '–'}</span>
                  <ChevronRight aria-hidden className="size-4 text-fg-3" />
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="-mx-1 flex flex-col">
        <OptionRow
          label="Rest"
          value={formatDuration(entry.restSec ?? settings.restTimer.defaultSec, 'clock')}
          note={entry.restSec === undefined ? 'Default' : undefined}
          onPress={onEditRest}
        />
        <OptionRow
          label="Progression"
          value={ruleName}
          description={describeRule(rule, { tracking, sets: entry.sets, stepKg, formatWeight: (kg) => formatWeight(kg, unit) })}
          onPress={onEditProgression}
        />
        <OptionRow label="Superset" value={partners.length > 0 ? `With ${partners.join(', ')}` : 'None'} onPress={onEditSuperset} />
      </div>

      <TextArea
        label="Note"
        value={entry.note ?? ''}
        onChange={(note) => onChange((current) => withField(current, 'note', note))}
        placeholder="A cue for this exercise in this routine"
        rows={2}
        maxLength={300}
      />

      <NextSessionPreview entry={entry} />

      <Button variant="ghost" size="sm" className="self-start text-coral" leading={<Trash2 className="size-4" />} haptic="warning" onClick={onRemove}>
        Remove from routine
      </Button>
    </div>
  )
}

function CountStepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      <span className="tick">{label}</span>
      <Stepper label={label} value={value} min={min} max={max} onChange={onChange} />
    </div>
  )
}

interface OptionRowProps {
  label: string
  value: string
  /** Small mono remark before the value: "Default". */
  note?: string | undefined
  /** A line under the row, for an explanation. */
  description?: string
  onPress: () => void
}

function OptionRow({ label, value, note, description, onPress }: OptionRowProps) {
  return (
    <button
      type="button"
      onClick={() => {
        haptics.tap()
        onPress()
      }}
      className="rounded-sm border-t border-line px-1 py-2.5 text-left transition-colors duration-(--dur-base) ease-out active:bg-white/5"
    >
      <span className="flex min-h-7 items-center gap-3">
        <span className="shrink-0 text-base font-medium text-fg">{label}</span>
        <span className="flex min-w-0 flex-1 items-center justify-end gap-2">
          {note ? <span className="tick shrink-0">{note}</span> : null}
          <span className="truncate text-base text-fg-2">{value}</span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-3" />
      </span>
      {description ? <span className="mt-1 block pr-6 text-xs text-pretty text-fg-2">{description}</span> : null}
    </button>
  )
}
