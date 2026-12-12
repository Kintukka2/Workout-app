import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { useSettings } from '@/data/hooks'
import type { Exercise, ProgressionKind, ProgressionRule, RoutineExercise } from '@/data/types'
import { PROGRESSION_KINDS, PROGRESSION_LABELS } from '@/data/types'
import { fromDisplayWeight, round, toDisplayWeight } from '@/domain/units'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { cn } from '@/ui/cn'
import { formatWeight } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Sheet } from '@/ui/Sheet'
import { Slider } from '@/ui/Slider'
import { Stepper } from '@/ui/Stepper'
import { describeRule } from '../progressionText'
import { engineStepKg } from '../useEntrySuggestion'
import { NextSessionPreview } from './NextSessionPreview'

export interface ProgressionSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The entry as it stands in the editor. */
  entry: RoutineExercise
  exercise: Exercise | undefined
  /** `undefined` goes back to the default rule from settings. */
  onChange: (rule: ProgressionRule | undefined) => void
}

/** Weight steps offered, in the display unit. */
const STEPS = { kg: [0.5, 1, 1.25, 2, 2.5, 5, 10], lb: [1, 2.5, 5, 10, 20] } as const

/** A fresh rule of a kind, with the one parameter that has no default filled in. */
function ruleOfKind(kind: ProgressionKind): ProgressionRule {
  return kind === 'rpe' ? { kind, targetRpe: 8 } : ({ kind } as ProgressionRule)
}

/**
 * Choose how an exercise progresses from session to session, set the rule's
 * parameters, and see at once what it would ask for next time.
 */
export function ProgressionSheet({ open, onOpenChange, entry, exercise, onChange }: ProgressionSheetProps) {
  const settings = useSettings()
  const unit = settings.units.weight
  const rule = entry.progression
  const effective = rule ?? settings.defaultProgression
  const stepKg = engineStepKg(exercise, settings)
  const fmt = (kg: number) => formatWeight(kg, unit)

  const choose = (kind: ProgressionKind | 'default') => {
    haptics.select()
    if (kind === 'default') onChange(undefined)
    else if (rule?.kind !== kind) onChange(ruleOfKind(kind))
  }

  const stepChips = (current: number | undefined, set: (kg: number | undefined) => void) => (
    <div className="flex flex-wrap gap-2 pt-2" data-vaul-no-drag>
      <Chip selected={current === undefined} onClick={() => set(undefined)}>
        Auto · {fmt(stepKg)}
      </Chip>
      {STEPS[unit].map((value) => {
        const kg = round(fromDisplayWeight(value, unit), 4)
        const selected = current !== undefined && Math.abs(toDisplayWeight(current, unit) - value) < 0.01
        return (
          <Chip key={value} selected={selected} onClick={() => set(kg)}>
            {value}
          </Chip>
        )
      })}
    </div>
  )

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Progression"
      description={exercise?.name}
      size="full"
      footer={
        <Button block onClick={() => onOpenChange(false)}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col gap-4 pb-1">
        <div role="radiogroup" aria-label="Progression rule" className="-mx-2">
          <RuleOption
            selected={rule === undefined}
            name={`Default · ${PROGRESSION_LABELS[settings.defaultProgression.kind].name}`}
            onSelect={() => choose('default')}
          />
          {PROGRESSION_KINDS.map((kind) => (
            <RuleOption
              key={kind}
              selected={rule?.kind === kind}
              name={PROGRESSION_LABELS[kind].name}
              onSelect={() => choose(kind)}
            />
          ))}
        </div>

        <div className="rounded-md bg-white/5 px-3.5 py-3">
          <div className="eyebrow">In short</div>
          <p className="mt-1.5 text-sm text-pretty text-fg">
            {describeRule(effective, { tracking: exercise?.tracking ?? 'weight_reps', sets: entry.sets, stepKg, formatWeight: fmt })}
          </p>
        </div>

        {rule?.kind === 'double' ? (
          <Parameters>
            <Parameter label={`Weight step, ${unit}`} hint="Added once every set reaches the top of the range.">
              {stepChips(rule.incrementKg, (incrementKg) => onChange(withParam(rule, 'incrementKg', incrementKg)))}
            </Parameter>
            <Parameter label="Reduce after" inline hint="Workouts in a row under the bottom of the range.">
              <Stepper
                label="Workouts under the range before the weight is reduced"
                value={rule.missesBeforeReduce ?? 2}
                min={1}
                max={6}
                onChange={(value) => onChange({ ...rule, missesBeforeReduce: value })}
              />
            </Parameter>
            <Parameter label="Reduce by" inline>
              <Stepper
                label="Size of the reduction"
                value={round((rule.reducePct ?? 0.05) * 100, 1)}
                step={2.5}
                min={2.5}
                max={25}
                unit="%"
                onChange={(value) => onChange({ ...rule, reducePct: value / 100 })}
              />
            </Parameter>
          </Parameters>
        ) : null}

        {rule?.kind === 'linear' ? (
          <Parameters>
            <Parameter label={`Weight step, ${unit}`} hint="Added after every workout where the reps are met.">
              {stepChips(rule.incrementKg, (incrementKg) => onChange(withParam(rule, 'incrementKg', incrementKg)))}
            </Parameter>
            <Parameter label="Deload after" inline hint="Failed workouts in a row at one weight.">
              <Stepper
                label="Failed workouts before a deload"
                value={rule.failuresBeforeDeload ?? 3}
                min={1}
                max={6}
                onChange={(value) => onChange({ ...rule, failuresBeforeDeload: value })}
              />
            </Parameter>
            <Parameter label="Deload by" inline>
              <Stepper
                label="Size of the deload"
                value={round((rule.deloadPct ?? 0.1) * 100, 1)}
                step={2.5}
                min={2.5}
                max={30}
                unit="%"
                onChange={(value) => onChange({ ...rule, deloadPct: value / 100 })}
              />
            </Parameter>
          </Parameters>
        ) : null}

        {rule?.kind === 'rpe' ? (
          <Parameters>
            <Parameter label={`Target RPE ${rule.targetRpe}`} hint="The effort working sets should land on. Log an RPE on your sets for this rule to work.">
              <Slider
                label="Target RPE"
                value={rule.targetRpe}
                min={6}
                max={10}
                step={0.5}
                ticks
                formatValue={(value) => `RPE ${value}`}
                onChange={(value) => onChange({ ...rule, targetRpe: value })}
              />
            </Parameter>
            <Parameter label="Largest change" inline hint="From one workout to the next.">
              <Stepper
                label="Largest change in one step"
                value={round((rule.maxStepPct ?? 0.1) * 100, 1)}
                step={2.5}
                min={2.5}
                max={25}
                unit="%"
                onChange={(value) => onChange({ ...rule, maxStepPct: value / 100 })}
              />
            </Parameter>
          </Parameters>
        ) : null}

        {rule?.kind === 'bodyweight' ? (
          <Parameters>
            <Parameter label="At the top of the range">
              <SegmentedControl
                label="At the top of the range"
                size="sm"
                block
                className="mt-2"
                value={rule.atTop ?? 'hold'}
                onChange={(atTop) => onChange({ ...rule, atTop })}
                options={[
                  { value: 'hold', label: 'Hold' },
                  { value: 'add_load', label: 'Add load' },
                  { value: 'add_set', label: 'Add a set' },
                ]}
              />
            </Parameter>
            {rule.atTop === 'add_load' ? (
              <Parameter label={`Load step, ${unit}`} hint="External load added each time the top is reached.">
                {stepChips(rule.loadStepKg, (loadStepKg) => onChange(withParam(rule, 'loadStepKg', loadStepKg)))}
              </Parameter>
            ) : null}
            {rule.atTop === 'add_set' ? (
              <Parameter label="Up to" inline hint="Working sets at most.">
                <Stepper label="Most working sets" value={rule.maxSets ?? 5} min={2} max={10} onChange={(value) => onChange({ ...rule, maxSets: value })} />
              </Parameter>
            ) : null}
          </Parameters>
        ) : null}

        <NextSessionPreview entry={entry} />
      </div>
    </Sheet>
  )
}

/** A rule with an optional numeric parameter set, or removed when `undefined` (back to its default). */
function withParam<R extends ProgressionRule, K extends keyof R>(rule: R, key: K, value: R[K] | undefined): R {
  const next = { ...rule }
  if (value === undefined) delete next[key]
  else next[key] = value
  return next
}

function RuleOption({ selected, name, onSelect }: { selected: boolean; name: string; onSelect: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-left',
        'transition-colors duration-(--dur-base) ease-out active:bg-white/6',
        selected && 'bg-white/5',
      )}
    >
      <span className={cn('min-w-0 flex-1 truncate text-base font-medium', selected ? 'text-fg' : 'text-fg-2')}>{name}</span>
      <span
        aria-hidden
        className={cn(
          'grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors duration-(--dur-base) ease-out',
          selected ? 'border-transparent bg-fg text-ink' : 'border-fg-3 text-transparent',
        )}
      >
        <Check className="size-3.5" strokeWidth={3} />
      </span>
    </button>
  )
}

function Parameters({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4 border-t border-line pt-4">{children}</div>
}

function Parameter({ label, hint, inline, children }: { label: string; hint?: string; inline?: boolean; children: ReactNode }) {
  if (inline) {
    return (
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-base font-medium text-fg">{label}</div>
          {hint ? <p className="mt-0.5 text-xs text-pretty text-fg-2">{hint}</p> : null}
        </div>
        {children}
      </div>
    )
  }
  return (
    <div>
      <div className="text-base font-medium text-fg">{label}</div>
      {hint ? <p className="mt-0.5 text-xs text-pretty text-fg-2">{hint}</p> : null}
      {children}
    </div>
  )
}
