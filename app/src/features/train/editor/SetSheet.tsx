import { Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useLastPerformance, useSettings } from '@/data/hooks'
import type { Exercise, SetTemplate, SetType } from '@/data/types'
import { SET_TYPE_LABELS } from '@/data/types'
import { fromDisplayWeight, round, toDisplayWeight } from '@/domain/units'
import { usesDistance, usesDuration, usesReps, usesWeight } from '../tracking'
import { Button } from '@/ui/Button'
import { formatDuration, formatNumber, unitLabel } from '@/ui/format'
import { NumberPad } from '@/ui/NumberPad'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Sheet } from '@/ui/Sheet'
import { Slider } from '@/ui/Slider'
import { Stepper } from '@/ui/Stepper'
import { Switch } from '@/ui/Switch'
import { engineStepKg } from '../useEntrySuggestion'
import { setLabels, withSetPatched, workingSetsUniform } from './draft'

export interface SetSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The set being edited. */
  setId: string | undefined
  exercise: Exercise | undefined
  /** All planned sets of the exercise, in order. */
  sets: readonly SetTemplate[]
  onChange: (sets: SetTemplate[]) => void
  /** Remove the set being edited. The sheet has already asked to close. */
  onDelete: () => void
}

const TYPE_OPTIONS: { value: SetType; label: string }[] = [
  { value: 'normal', label: 'Working' },
  { value: 'warmup', label: 'Warm-up' },
  { value: 'drop', label: 'Drop' },
  { value: 'failure', label: 'Failure' },
]

const TYPE_HINTS: Record<SetType, string> = {
  normal: 'Counts for volume, records and progression.',
  warmup: 'Counts for nothing. With no weight set, it ramps up to the working weight.',
  drop: 'Straight after the set before it, lighter. Counts for volume only.',
  failure: 'A working set taken until no more reps are possible.',
}

/** Edit one planned set: its type, its targets, and whether the other working sets follow. */
export function SetSheet({ open, onOpenChange, setId, exercise, sets, onChange, onDelete }: SetSheetProps) {
  const set = sets.find((item) => item.id === setId)
  const label = set ? setLabels(sets)[sets.indexOf(set)] : undefined
  const onClose = () => onOpenChange(false)
  return (
    <Sheet
      open={open && set !== undefined}
      onOpenChange={onOpenChange}
      title={set ? (set.type === 'normal' ? `Set ${label}` : SET_TYPE_LABELS[set.type].name) : 'Set'}
      description={exercise?.name}
      footer={
        <Button block onClick={onClose}>
          Done
        </Button>
      }
    >
      {set ? <SetFields key={set.id} set={set} exercise={exercise} sets={sets} onChange={onChange} onDelete={onDelete} /> : null}
    </Sheet>
  )
}

interface SetFieldsProps {
  set: SetTemplate
  exercise: Exercise | undefined
  sets: readonly SetTemplate[]
  onChange: (sets: SetTemplate[]) => void
  onDelete: () => void
}

function SetFields({ set, exercise, sets, onChange, onDelete }: SetFieldsProps) {
  const settings = useSettings()
  const unit = settings.units.weight
  const tracking = exercise?.tracking ?? 'weight_reps'
  const last = useLastPerformance(exercise?.id)
  const [padOpen, setPadOpen] = useState(false)

  const working = sets.filter((item) => item.type !== 'warmup')
  const isWorking = set.type !== 'warmup'
  // Decided when the sheet opens: if the working sets match, an edit keeps them matching.
  const [applyAll, setApplyAll] = useState(() => isWorking && working.length > 1 && workingSetsUniform(sets))
  const canApplyAll = isWorking && working.length > 1

  const patch = (changes: Partial<Omit<SetTemplate, 'id'>>) => onChange(withSetPatched(sets, set.id, changes, applyAll && canApplyAll))

  const stepKg = engineStepKg(exercise, settings)
  const stepDisplay = round(toDisplayWeight(stepKg, unit), 2)
  const weightDisplay = set.targetWeightKg !== undefined ? round(toDisplayWeight(set.targetWeightKg, unit), 2) : null
  const setWeight = (value: number | null) =>
    patch({ targetWeightKg: value === null ? undefined : round(fromDisplayWeight(Math.max(0, value), unit), 3) })
  /** Where a newly switched-on target starts: the last session's top weight, else something light for the equipment. */
  const startingWeightKg = last && last.topWeightKg > 0 ? last.topWeightKg : exercise?.equipment === 'barbell' ? 20 : stepKg * 4

  const min = set.repsMin ?? set.repsMax ?? 8
  const max = set.repsMax ?? set.repsMin ?? 12

  return (
    <div className="flex flex-col gap-5 pt-1 pb-1">
      <div>
        <SegmentedControl label="Set type" size="sm" block value={set.type} onChange={(type) => patch({ type })} options={TYPE_OPTIONS} />
        <p className="mt-2 text-xs text-pretty text-fg-2">{TYPE_HINTS[set.type]}</p>
      </div>

      {usesReps(tracking) ? (
        <Field label="Rep range" hint={min === max ? `Fixed at ${max} reps.` : `From ${min} up to ${max} reps.`}>
          <div className="grid grid-cols-2 gap-3">
            <Labelled label="From">
              <Stepper
                label="Lowest reps"
                value={min}
                min={1}
                max={100}
                onChange={(value) => patch({ repsMin: value, repsMax: Math.max(value, max) })}
              />
            </Labelled>
            <Labelled label="To">
              <Stepper
                label="Highest reps"
                value={max}
                min={1}
                max={100}
                onChange={(value) => patch({ repsMax: value, repsMin: Math.min(value, min) })}
              />
            </Labelled>
          </div>
        </Field>
      ) : null}

      {usesDuration(tracking) ? (
        <Field label="Time" inline>
          <Stepper
            label="Planned time"
            value={set.durationSec ?? 45}
            step={tracking === 'distance_duration' ? 60 : 5}
            min={5}
            max={4 * 3600}
            format={(value) => formatDuration(value, 'full')}
            onChange={(value) => patch({ durationSec: value })}
          />
        </Field>
      ) : null}

      {usesDistance(tracking) ? (
        <Field label="Distance" inline>
          <Stepper
            label="Planned distance"
            value={set.distanceM ?? 0}
            step={tracking === 'weight_distance' ? 5 : 100}
            min={0}
            max={100_000}
            unit="m"
            format={(value) => formatNumber(value)}
            onChange={(value) => patch({ distanceM: value > 0 ? value : undefined })}
          />
        </Field>
      ) : null}

      {usesWeight(tracking) ? (
        <Field
          label={tracking === 'assisted_bodyweight' ? 'Target assistance' : tracking === 'weighted_bodyweight' ? 'Target added weight' : 'Target weight'}
          hint={
            weightDisplay === null
              ? 'Auto: the engine sets it from your last session.'
              : 'Used until there is a session to build on, and every time when progression is off.'
          }
          control={
            <Switch
              label="Set a target weight"
              checked={weightDisplay !== null}
              onChange={(on) => patch({ targetWeightKg: on ? round(startingWeightKg, 3) : undefined })}
            />
          }
        >
          {weightDisplay !== null ? (
            <Stepper
              label="Target weight"
              value={weightDisplay}
              step={stepDisplay}
              min={0}
              max={2000}
              unit={unitLabel(unit)}
              onChange={setWeight}
              onValuePress={() => setPadOpen(true)}
              className="mt-3"
            />
          ) : null}
        </Field>
      ) : null}

      {usesReps(tracking) || usesWeight(tracking) ? (
        <Field
          label="Target RPE"
          hint={set.targetRpe === undefined ? 'Off. No effort target for this set.' : `RPE ${set.targetRpe}: about ${formatNumber(10 - set.targetRpe, { maxDecimals: 1 })} reps left in the tank.`}
          control={
            <Switch label="Set a target RPE" checked={set.targetRpe !== undefined} onChange={(on) => patch({ targetRpe: on ? 8 : undefined })} />
          }
        >
          {set.targetRpe !== undefined ? (
            <Slider
              label="Target RPE"
              value={set.targetRpe}
              min={6}
              max={10}
              step={0.5}
              ticks
              formatValue={(value) => `RPE ${value}`}
              onChange={(value) => patch({ targetRpe: value })}
              className="mt-1"
            />
          ) : null}
        </Field>
      ) : null}

      {canApplyAll ? (
        <Field
          label="Apply to all working sets"
          hint={applyAll ? `Changes here go to all ${working.length} working sets.` : 'Changes here go to this set only.'}
          control={<Switch label="Apply to all working sets" checked={applyAll} onChange={setApplyAll} />}
        />
      ) : null}

      <Button
        variant="danger"
        size="sm"
        className="self-start"
        leading={<Trash2 className="size-4" />}
        haptic="warning"
        disabled={sets.length <= 1}
        onClick={onDelete}
      >
        Delete set
      </Button>

      <NumberPad
        open={padOpen}
        onOpenChange={setPadOpen}
        label="Target weight"
        unit={unitLabel(unit)}
        value={weightDisplay}
        onChange={(value) => {
          if (value !== null) setWeight(value)
        }}
        step={stepDisplay}
        decimals={2}
        max={2000}
        {...(last && last.topWeightKg > 0
          ? { hint: `Last session's top set: ${formatNumber(round(toDisplayWeight(last.topWeightKg, unit), 2))} ${unitLabel(unit)}` }
          : {})}
      />
    </div>
  )
}

interface FieldProps {
  label: string
  hint?: string
  /** A switch at the end of the label line. */
  control?: ReactNode
  /** Put the children on the label line instead of under it. */
  inline?: boolean
  children?: ReactNode
}

function Field({ label, hint, control, inline, children }: FieldProps) {
  return (
    <div>
      <div className="flex min-h-8 items-center justify-between gap-3">
        <span className="text-base font-medium text-fg">{label}</span>
        {inline ? children : control}
      </div>
      {hint ? <p className="mt-0.5 text-xs text-pretty text-fg-2">{hint}</p> : null}
      {inline ? null : children}
    </div>
  )
}

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-2.5 flex flex-col items-start gap-1.5">
      <span className="tick">{label}</span>
      {children}
    </div>
  )
}
