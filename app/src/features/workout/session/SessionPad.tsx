import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useSettings } from '@/data/hooks'
import { calculatePlates } from '@/domain/plates'
import { useActiveWorkout } from '@/state'
import { formatNumber, formatTimer, formatWeight } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { NumberPad } from '@/ui/NumberPad'
import { describeSet, findStep, padSteps, type PadStep } from '../lib/fields'
import { plannedRpe, rowHints, type Hints } from '../lib/previous'
import { usePad, type PadTarget } from '../lib/ui'
import { useEntryModel, type EntryModel } from '../lib/useEntryModel'
import { platesText, usePlateBar } from '../lib/plates'
import { PlateSheet } from './PlateSheet'

/** Height to assume for the pad before it can be measured. */
export const PAD_HEIGHT = 452

/**
 * Where Next goes: the next field of the row, then the first field of the
 * next open set. Effort is on the way only when the plan asks for one (an RPE
 * rule, or a target RPE on the set); otherwise the RPE field is reached by
 * tapping it, after the set, and Next does not stop there.
 */
function nextTarget(model: EntryModel, target: PadTarget): PadTarget | undefined {
  const index = model.entry.sets.findIndex((set) => set.id === target.setId)
  const current = model.entry.sets[index]
  const planned = (set: typeof current): boolean => model.entry.suggestion?.rule === 'rpe' || plannedRpe(model.entry, set) !== undefined
  const path = (set: typeof current) => padSteps(model.columns).filter((step) => step.key !== 'rpe' || planned(set))

  const steps = path(current)
  const at = steps.findIndex((step) => step.id === target.step)
  const following = at >= 0 ? steps[at + 1] : undefined
  if (following) return { ...target, step: following.id }
  // An effort entered on its own, after the set, is the end of the line.
  if (at === -1) return undefined
  const set = model.entry.sets.slice(index + 1).find((candidate) => !candidate.done)
  const first = set ? path(set)[0] : undefined
  return set && first ? { entryId: target.entryId, setId: set.id, step: first.id } : undefined
}

/**
 * The one number pad of the session. It edits whichever field `usePad` points
 * at, writes every key straight into the workout, and keeps the row being
 * edited in view above itself.
 */
export function SessionPad({ scrollRef }: { scrollRef: RefObject<HTMLDivElement | null> }) {
  const target = usePad((state) => state.target)
  const open = usePad((state) => state.open)
  const model = useEntryModel(target?.entryId)
  const hintRef = useRef<HTMLSpanElement>(null)

  const index = model && target ? model.entry.sets.findIndex((set) => set.id === target.setId) : -1
  const set = index >= 0 ? model?.entry.sets[index] : undefined
  const step = model && target ? findStep(model.columns, target.step) : undefined
  const missing = open && target !== null && (!set || !step)

  // The field went away under the pad (set deleted, exercise replaced, column hidden).
  useEffect(() => {
    if (missing) usePad.getState().hide()
  }, [missing])

  // Keep the row being edited visible above the pad.
  const setId = target?.setId
  useEffect(() => {
    if (!open || !setId) return
    const timer = window.setTimeout(() => {
      const container = scrollRef.current
      const row = container?.querySelector<HTMLElement>(`[data-set-id="${setId}"]`)
      if (!container || !row) return
      const drawer = hintRef.current?.closest<HTMLElement>('[data-vaul-drawer]')
      const top = container.getBoundingClientRect().top + 8
      const bottom = window.innerHeight - (drawer?.offsetHeight ?? PAD_HEIGHT) - 16
      const rect = row.getBoundingClientRect()
      if (rect.bottom > bottom) container.scrollBy({ top: rect.bottom - bottom, behavior: 'smooth' })
      else if (rect.top < top) container.scrollBy({ top: rect.top - top, behavior: 'smooth' })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [open, setId, scrollRef])

  if (!target || !model || !set || !step) return null

  const label = model.labels[index]
  const hints: Hints = { ...rowHints(model.entry.sets, index, model.previous[index]), rpe: plannedRpe(model.entry, set) }
  const stored = set[step.key]
  const next = nextTarget(model, target)

  return (
    <NumberPad
      // One pad per exercise: Next stays within it, and its fields have unique names.
      key={target.entryId}
      open={open}
      onOpenChange={(value) => {
        if (!value) usePad.getState().hide()
      }}
      label={`${step.label} · ${label?.name ?? 'Set'}`}
      unit={step.unit}
      step={step.step}
      decimals={step.decimals}
      max={step.max}
      // An empty field starts from its placeholder, so plus and minus adjust the suggestion.
      value={step.read(stored ?? hints[step.key])}
      onChange={(typed) => {
        const current = useActiveWorkout
          .getState()
          .workout?.exercises.find((entry) => entry.id === target.entryId)
          ?.sets.find((candidate) => candidate.id === target.setId)
        if (!current) return
        useActiveWorkout.getState().updateSet(target.entryId, target.setId, { [step.key]: step.write(typed, current[step.key]) })
      }}
      hint={<PadHint ref={hintRef} model={model} step={step} index={index} hints={hints} stored={stored} />}
      onNext={next ? () => usePad.getState().show(next) : undefined}
    />
  )
}

interface PadHintProps {
  ref: RefObject<HTMLSpanElement | null>
  model: EntryModel
  step: PadStep
  index: number
  hints: Hints
  stored: number | undefined
}

/** The line under the pad's value: what was done last time, what to aim for, and the plates for a barbell load. */
function PadHint({ ref, model, step, index, hints, stored }: PadHintProps) {
  const { entry, units } = model
  const set = entry.sets[index]
  const previous = model.previous[index]
  const last = previous ? describeSet(previous, entry.tracking, units) : ''
  const target = set?.target

  let text: string
  switch (step.key) {
    case 'reps': {
      const range =
        target?.repsMin !== undefined && target.repsMax !== undefined
          ? target.repsMin === target.repsMax
            ? `Aim for ${formatNumber(target.repsMax)}`
            : `Aim for ${formatNumber(target.repsMin)}–${formatNumber(target.repsMax)}`
          : ''
      text = [range, last ? `last time ${last}` : ''].filter(Boolean).join(' · ')
      break
    }
    case 'rpe':
      text = '10 is all out. 8 leaves two reps in the tank.'
      break
    case 'durationSec':
      text = [stored !== undefined && stored >= 60 ? `= ${formatTimer(stored)}` : '', last ? `last time ${last}` : '']
        .filter(Boolean)
        .join(' · ')
      break
    default:
      text = last ? `Last time ${last}` : ''
  }
  if (text) text = text.charAt(0).toUpperCase() + text.slice(1)

  return (
    <span ref={ref} className="flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1">
      {text ? <span className="min-w-0">{text}</span> : null}
      {step.key === 'weightKg' && model.plates ? (
        <PlateHint model={model} setId={set?.id} weightKg={stored ?? hints.weightKg} currentKg={stored} />
      ) : null}
    </span>
  )
}

/** Plates per side for the weight on the pad, live; a tap opens the calculator. */
function PlateHint({ model, setId, weightKg, currentKg }: { model: EntryModel; setId: string | undefined; weightKg: number | undefined; currentKg: number | undefined }) {
  const [open, setOpen] = useState(false)
  const { equipment: inventory } = useSettings()
  const equipment = model.exercise?.equipment ?? 'barbell'
  const [bar] = usePlateBar(equipment)
  const unit = model.units.weight
  const result = useMemo(
    () => (weightKg === undefined || !bar ? undefined : calculatePlates({ targetKg: weightKg, barKg: bar.weightKg, plates: inventory.plates })),
    [weightKg, bar, inventory.plates],
  )

  let summary = 'Plates'
  if (result && bar) {
    if (result.belowBar) summary = `Under the ${formatWeight(bar.weightKg, unit)} bar`
    else if (result.perSide.length === 0) summary = 'Empty bar'
    else summary = `${platesText(result, unit)}${result.exact ? '' : ' (closest)'}`
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Plates per side: ${summary}. Open the plate calculator`}
        onClick={() => {
          haptics.tap()
          setOpen(true)
        }}
        className="press hit -my-1 inline-flex h-6 max-w-full items-center gap-1.5 rounded-full border border-line-strong bg-surface-3 px-2 hl active:bg-surface-4"
      >
        <span className="tick shrink-0 text-fg-2">Per side</span>
        <span className="truncate font-mono text-label font-medium text-fg">{summary}</span>
      </button>
      <PlateSheet
        nested
        open={open}
        onOpenChange={setOpen}
        weightKg={weightKg}
        currentKg={currentKg}
        unit={unit}
        equipment={equipment}
        incrementKg={model.incrementKg}
        onUse={(kg) => {
          if (setId) useActiveWorkout.getState().updateSet(model.entry.id, setId, { weightKg: kg })
          setOpen(false)
          // The weight is decided: the pad has nothing left to do for it.
          usePad.getState().hide()
        }}
      />
    </>
  )
}
