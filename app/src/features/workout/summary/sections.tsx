/**
 * The sections of the finish summary, top to bottom: the headline numbers,
 * records, effort and notes, the routine offer, the comparison with the last
 * workout of the routine, the muscles worked and the recap of each exercise.
 */
import { ArrowRight, BookmarkPlus, ChevronRight, ClipboardCheck, Trophy } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useRoutine, useWorkouts } from '@/data/hooks'
import { UNKNOWN_EXERCISE_NAME } from '@/data/library'
import { routinesRepo, workoutsRepo } from '@/data/repos'
import {
  MUSCLES,
  RECORD_LABELS,
  type DistanceUnit,
  type Exercise,
  type MuscleId,
  type WeightUnit,
  type Workout,
} from '@/data/types'
import { toDisplayWeight } from '@/domain/units'
import { BodyMap } from '@/ui/body'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import {
  formatCount,
  formatDate,
  formatDistance,
  formatDuration,
  formatNumber,
  formatTime,
  formatWeight,
} from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconTile } from '@/ui/IconTile'
import { Num } from '@/ui/Num'
import { SectionHeader } from '@/ui/SectionHeader'
import { Slider } from '@/ui/Slider'
import { Delta, Stat } from '@/ui/Stat'
import { StatusPill } from '@/ui/StatusPill'
import { TextArea } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { describeSet, describeSets, type SessionUnits } from '../lib/fields'
import { describeDiff } from '../lib/structure'
import {
  compareSessions,
  effortLabel,
  previousSession,
  workoutLength,
  workoutLengthChange,
  type Change,
  type ExerciseRecap,
  type MuscleWork,
  type RecordLine,
} from '../lib/summary'
import type { RoutineOffer } from '../lib/ui'

type Library = ReadonlyMap<string, Exercise>

const nameIn = (library: Library, id: string): string => library.get(id)?.name ?? UNKNOWN_EXERCISE_NAME

// --- headline --------------------------------------------------------------------

export interface HeroProps {
  workout: Workout
  unit: WeightUnit
  /** The summary was reached by finishing the workout just now. */
  fresh: boolean
  /** False for the first moments of a fresh arrival, so the numbers roll up from zero. */
  counted: boolean
  /** Times of day as `6:30 pm` rather than `18:30`. */
  hour12?: boolean
}

export function Hero({ workout, unit, fresh, counted, hour12 }: HeroProps) {
  const { totals } = workout
  const records = totals.prs
  const show = (value: number): number => (counted ? value : 0)

  const time = { label: 'Time', ...workoutLength(workout.durationSec) }
  const sets = { label: 'Sets', value: totals.sets, unit: undefined }
  const reps = { label: 'Reps', value: totals.reps, unit: undefined }
  const volume = { label: 'Volume', value: Math.round(toDisplayWeight(totals.volumeKg, unit)), unit }
  // The showpiece is the load moved; a session without external load leads with its reps, or its time.
  const headline = totals.volumeKg > 0 ? volume : totals.reps > 0 ? reps : time
  const rest = [time, sets, reps].filter((stat) => stat !== headline)

  return (
    <Card variant="hero" padding="lg">
      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow truncate">{fresh ? 'Workout complete' : formatDate(workout.day, 'long')}</span>
        {records > 0 ? (
          <StatusPill tone="accent" variant="solid" icon={<Trophy />} className={fresh ? 'animate-pop [animation-delay:520ms]' : undefined}>
            {formatCount(records, 'record')}
          </StatusPill>
        ) : null}
      </div>
      <h2 className="heading mt-3 text-3xl text-balance text-fg">{workout.name}</h2>
      <p className="mt-1.5 text-sm text-fg-2">
        {formatDate(workout.startedAt, 'weekday')} · {formatTime(workout.startedAt, hour12)} – {formatTime(workout.endedAt, hour12)}
      </p>

      {/* The numbers roll, so they have no text of their own: the values are also given as data, for the checks. */}
      <div className="mt-6" data-summary-stat={headline.label} data-value={headline.value} data-unit={headline.unit}>
        <div className="eyebrow">{headline.label}</div>
        <div className="mt-2 flex items-baseline gap-2">
          {/* The showpiece number of the screen, in dot-matrix. The `dot` face sets its thousands apart with a gap, as a comma would. */}
          <Num value={show(headline.value)} className="dot text-5xl leading-none text-fg" />
          {headline.unit ? <span className="unit">{headline.unit}</span> : null}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-3 border-t border-line pt-4">
        {rest.map((stat) => (
          <div key={stat.label} data-summary-stat={stat.label} data-value={stat.value} data-unit={stat.unit}>
            <Stat size="sm" label={stat.label} value={show(stat.value)} unit={stat.unit} />
          </div>
        ))}
      </div>
    </Card>
  )
}

// --- records ---------------------------------------------------------------------

function recordValue(line: RecordLine, value: number, units: SessionUnits): string {
  switch (line.type) {
    case 'weight':
      return formatWeight(value, units.weight)
    case 'e1rm':
      return formatWeight(value, units.weight, { maxDecimals: 1 })
    case 'volume':
    case 'session_volume':
      return formatWeight(value, units.weight, { maxDecimals: 0 })
    case 'reps':
      return formatCount(value, 'rep')
    case 'duration':
      return formatDuration(value, 'full')
    case 'distance':
      return formatDistance(value, units.distance)
  }
}

function recordGain(line: RecordLine, units: SessionUnits): string | undefined {
  if (line.previous === undefined || !(line.value > line.previous)) return undefined
  const gain = line.value - line.previous
  switch (line.type) {
    case 'reps':
      return `+${formatNumber(gain)}`
    case 'duration':
      return `+${formatDuration(gain, 'full')}`
    case 'distance':
      return `+${formatDistance(gain, units.distance)}`
    default:
      return `+${formatWeight(gain, units.weight, { maxDecimals: 1 })}`
  }
}

export function Records({ records, library, units }: { records: RecordLine[]; library: Library; units: SessionUnits }) {
  const groups = useMemo(() => {
    const map = new Map<string, RecordLine[]>()
    for (const line of records) {
      const list = map.get(line.exerciseId)
      if (list) list.push(line)
      else map.set(line.exerciseId, [line])
    }
    return [...map.entries()]
  }, [records])
  if (records.length === 0) return null

  return (
    <section aria-label="Records">
      <SectionHeader eyebrow="Records" trailing={<span className="tick">{formatCount(records.length, 'new best', 'new bests')}</span>} />
      <Card padding="none">
        <ul className="divide-y divide-line">
          {groups.map(([exerciseId, lines]) => (
            <li key={exerciseId} className="px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <Trophy aria-hidden className="size-4 shrink-0 text-accent" />
                <span className="truncate text-base font-semibold text-fg">{nameIn(library, exerciseId)}</span>
              </div>
              <dl className="mt-2.5 flex flex-col gap-2 pl-[26px]">
                {lines.map((line) => {
                  const gain = recordGain(line, units)
                  return (
                    <div key={line.type} className="flex items-baseline justify-between gap-3">
                      <dt className="min-w-0 truncate text-sm text-fg-2">
                        {RECORD_LABELS[line.type]}
                        {line.type === 'reps' && line.weightKg ? ` at ${formatWeight(line.weightKg, units.weight)}` : ''}
                      </dt>
                      <dd className="flex shrink-0 items-baseline gap-2">
                        {gain ? <span className="text-xs font-medium text-mint">{gain}</span> : null}
                        <span className="display text-xl leading-none text-fg">{recordValue(line, line.value, units)}</span>
                      </dd>
                    </div>
                  )
                })}
              </dl>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  )
}

// --- effort and notes --------------------------------------------------------------

export function Reflection({ workout }: { workout: Workout }) {
  const [effort, setEffort] = useState<number | undefined>(workout.effort)
  const [note, setNote] = useState(workout.note ?? '')
  // What the database holds and what the field holds, readable when the screen is left.
  const saved = useRef(workout.note ?? '')
  const draft = useRef(note)
  useEffect(() => {
    draft.current = note
  })

  const save = (patch: { effort?: number; note?: string }) => {
    workoutsRepo.update(workout.id, patch).catch(() => toast.error('Could not save'))
  }
  const saveNote = () => {
    const next = draft.current.trim()
    if (next === saved.current) return
    saved.current = next
    save({ note: next })
  }
  // The note is saved when the field is left, and when the screen is left with the field still focused.
  useEffect(() => saveNote, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section aria-label="Effort and notes">
      <SectionHeader eyebrow="How it went" />
      <Card>
        <div className="flex items-baseline justify-between gap-3">
          <span id="effort-label" className="text-base font-medium text-fg">
            Effort
          </span>
          {effort === undefined ? (
            <span className="text-sm text-fg-2">Not rated</span>
          ) : (
            <span className="flex items-baseline gap-2">
              <span className="text-sm text-fg-2">{effortLabel(effort)}</span>
              <span className="display text-2xl leading-none text-fg">
                {effort}
                <span className="unit ml-1">/ 10</span>
              </span>
            </span>
          )}
        </div>
        {/* The scale starts at 0, which stands for "not rated": any tap from 1 to 10 is then a change. */}
        <Slider
          label="Workout effort"
          value={effort ?? 0}
          min={0}
          max={10}
          step={1}
          ticks={10}
          formatValue={(value) => (value === 0 ? 'Not rated' : `${value} of 10, ${effortLabel(value)}`)}
          onChange={(value) => setEffort(value === 0 ? undefined : value)}
          onCommit={(value) => {
            const next = value === 0 ? undefined : value
            setEffort(next)
            save({ effort: next })
          }}
        />
        <div className="mt-1 flex justify-between">
          <span className="tick">Easy</span>
          <span className="tick">All out</span>
        </div>

        <TextArea
          className="mt-5"
          label="Notes"
          placeholder="What went well, what to change next time"
          value={note}
          onChange={setNote}
          onBlur={saveNote}
          rows={2}
          maxLength={2000}
        />
      </Card>
    </section>
  )
}

// --- routine ---------------------------------------------------------------------

export interface RoutineSectionProps {
  workout: Workout
  library: Library
  offer: RoutineOffer | null
  onOfferDone: () => void
}

/**
 * After a session whose structure was changed: offer to update the routine it
 * came from. After a session that came from no routine: offer to keep it as one.
 */
export function RoutineSection({ workout, library, offer, onOfferDone }: RoutineSectionProps) {
  const routine = useRoutine(workout.routineId)
  const [busy, setBusy] = useState(false)
  const [savedAs, setSavedAs] = useState<{ id: string; name: string } | null>(null)

  if (offer && routine) {
    const lines = describeDiff(offer.diff, (id) => nameIn(library, id))
    const update = async () => {
      setBusy(true)
      try {
        await routinesRepo.updateFromWorkout(offer.routineId, { exercises: offer.exercises })
        onOfferDone()
        toast.success(`${routine.name} updated`)
      } catch {
        toast.error('The routine could not be updated')
      } finally {
        setBusy(false)
      }
    }
    return (
      <section aria-label="Routine">
        <SectionHeader eyebrow="Routine" />
        <Card variant="raised">
          <div className="flex items-start gap-3">
            <IconTile>
              <ClipboardCheck />
            </IconTile>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold text-fg">Update {routine.name}?</h3>
              <p className="mt-0.5 text-sm text-fg-2">This workout changed its structure.</p>
            </div>
          </div>
          <ul className="mt-3 flex flex-col gap-1.5">
            {lines.map((line) => (
              <li key={line} className="flex gap-2.5 text-sm text-fg">
                <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-fg-2" />
                {line}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2">
            <Button className="min-w-0 flex-1" loading={busy} onClick={() => void update()}>
              Update routine
            </Button>
            <Button variant="ghost" className="min-w-0 flex-1" onClick={onOfferDone}>
              Keep as it was
            </Button>
          </div>
        </Card>
      </section>
    )
  }

  if (savedAs) {
    return (
      <section aria-label="Routine">
        <SectionHeader eyebrow="Routine" />
        <Card asChild interactive>
          <Link to={`/train/routine/${savedAs.id}`} onClick={() => haptics.tap()} className="flex items-center gap-3">
            <IconTile tone="mint">
              <ClipboardCheck />
            </IconTile>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-semibold text-fg">Saved as {savedAs.name}</span>
              <span className="mt-0.5 block text-sm text-fg-2">Open the routine</span>
            </span>
            <ChevronRight aria-hidden className="size-[18px] shrink-0 text-fg-3" />
          </Link>
        </Card>
      </section>
    )
  }

  if (workout.routineId) return null

  const saveAsRoutine = async () => {
    setBusy(true)
    try {
      const created = await routinesRepo.createFromWorkout(workout)
      // Tie the workout to its new routine, so the next session has this one to compare with.
      await workoutsRepo.update(workout.id, { routineId: created.id })
      setSavedAs({ id: created.id, name: created.name })
      toast.success('Routine saved')
    } catch {
      toast.error('The routine could not be saved')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section aria-label="Routine">
      <SectionHeader eyebrow="Routine" />
      <Card>
        <div className="flex items-center gap-3">
          <IconTile>
            <BookmarkPlus />
          </IconTile>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold text-fg">Keep it as a routine</h3>
            <p className="mt-0.5 text-sm text-fg-2">Same exercises and sets, ready to start again.</p>
          </div>
          <Button size="sm" loading={busy} onClick={() => void saveAsRoutine()}>
            Save
          </Button>
        </div>
      </Card>
    </section>
  )
}

// --- comparison ------------------------------------------------------------------

function CompareRow({ label, value, unit, change, good, deltaUnit, decimals }: { label: string; value: string; unit?: string; change: Change; good?: 'up' | 'neutral'; deltaUnit?: string; decimals?: number }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5" data-compare={label} data-value={value} data-unit={unit}>
      <span className="eyebrow w-20 shrink-0">{label}</span>
      <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
        <span className="display text-xl leading-none text-fg">{value}</span>
        {unit ? <span className="unit">{unit}</span> : null}
      </span>
      <Delta value={change.delta} unit={deltaUnit} good={good ?? 'up'} decimals={decimals ?? 0} className="shrink-0" />
    </div>
  )
}

/** This workout against the last one of the same routine. */
export function Comparison({ workout, routineId, unit }: { workout: Workout; routineId: string; unit: WeightUnit }) {
  const sessions = useWorkouts({ routineId, limit: 40 })
  const previous = useMemo(() => (sessions ? previousSession(workout, sessions) : undefined), [sessions, workout])
  if (sessions === undefined) return null

  if (!previous) {
    return (
      <section aria-label="Compared with last time">
        <SectionHeader eyebrow="Compared with last time" />
        <Card>
          <p className="text-sm text-fg-2">
            The first workout of this routine. The next one is measured against today.
          </p>
        </Card>
      </section>
    )
  }

  const comparison = compareSessions(workout, previous)
  // The length reads as it does in the headline.
  const length = workoutLength(workout.durationSec)
  const lengthChange = workoutLengthChange(workout.durationSec, previous.durationSec)
  const volumePct = comparison.volumeKg.pct
  return (
    <section aria-label="Compared with last time">
      <SectionHeader
        eyebrow={`Against ${formatDate(previous.day, 'auto')}`}
        action="Open"
        to={`/history/${previous.id}`}
      />
      <Card className="py-1.5">
        <div className="divide-y divide-line">
          {workout.totals.volumeKg > 0 || previous.totals.volumeKg > 0 ? (
            <CompareRow
              label="Volume"
              value={formatWeight(workout.totals.volumeKg, unit, { unit: false, maxDecimals: 0 })}
              unit={unit}
              change={volumePct === undefined ? comparison.volumeKg : { ...comparison.volumeKg, delta: volumePct }}
              deltaUnit={volumePct === undefined ? ` ${unit}` : '%'}
              decimals={volumePct === undefined ? 0 : 1}
            />
          ) : null}
          <CompareRow label="Sets" value={formatNumber(workout.totals.sets)} change={comparison.sets} />
          <CompareRow label="Reps" value={formatNumber(workout.totals.reps)} change={comparison.reps} />
          <CompareRow
            label="Time"
            value={formatNumber(length.value)}
            unit={length.unit}
            change={{ ...comparison.durationSec, delta: lengthChange.value }}
            deltaUnit={` ${lengthChange.unit}`}
            good="neutral"
          />
        </div>
      </Card>
    </section>
  )
}

// --- muscles ---------------------------------------------------------------------

export function Muscles({ work }: { work: MuscleWork }) {
  const [selected, setSelected] = useState<MuscleId | null>(null)
  const sets = useMemo(() => new Map(work.ranked.map((entry) => [entry.muscle, entry.sets])), [work])
  if (work.ranked.length === 0) return null
  // A secondary muscle counts half a set, so the count can end in .5.
  const text = (muscle: MuscleId): string => {
    const count = sets.get(muscle) ?? 0
    return `${formatNumber(count, { maxDecimals: 1 })} ${count === 1 ? 'set' : 'sets'}`
  }

  return (
    <section aria-label="Muscles worked">
      <SectionHeader eyebrow="Muscles worked" />
      <Card>
        <BodyMap
          label="Muscles worked in this workout"
          intensity={work.intensity}
          height={228}
          selected={selected}
          onSelect={setSelected}
          formatValue={(_value, muscle) => text(muscle)}
        />
        <ul className="mt-3 flex flex-wrap justify-center gap-1.5">
          {work.ranked.slice(0, 6).map(({ muscle }) => (
            <li key={muscle}>
              <button
                type="button"
                aria-pressed={selected === muscle}
                onClick={() => {
                  haptics.select()
                  setSelected(selected === muscle ? null : muscle)
                }}
                className={cn(
                  'press hit relative inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium',
                  selected === muscle ? 'border-transparent bg-fg text-ink' : 'border-line bg-surface-2 text-fg-2 hl',
                )}
              >
                {MUSCLES[muscle].name}
                <span className={cn('font-mono text-micro', selected === muscle ? 'text-ink/70' : 'text-fg-3')}>
                  {formatNumber(sets.get(muscle), { maxDecimals: 1 })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  )
}

// --- recap -----------------------------------------------------------------------

export function Recap({ recap, library, units }: { recap: ExerciseRecap[]; library: Library; units: { weight: WeightUnit; distance: DistanceUnit } }) {
  if (recap.length === 0) return null
  return (
    <section aria-label="Exercises">
      <SectionHeader eyebrow="Exercises" trailing={<span className="tick">{formatCount(recap.length, 'exercise')}</span>} />
      <Card padding="none">
        <ul className="divide-y divide-line">
          {recap.map((item) => {
            const working = item.sets.filter((set) => set.type !== 'warmup')
            const warmups = item.sets.length - working.length
            return (
              <li key={item.id}>
                <Link
                  to={`/exercises/${item.exerciseId}`}
                  onClick={() => haptics.tap()}
                  className="flex items-center gap-3 px-4 py-3 transition-colors duration-(--dur-base) ease-out active:bg-white/5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-base font-medium text-fg">{nameIn(library, item.exerciseId)}</span>
                      {item.records > 0 ? (
                        <StatusPill tone="accent" variant="solid" size="sm" icon={<Trophy />}>
                          PR
                        </StatusPill>
                      ) : null}
                    </span>
                    <span className="mt-1 block truncate font-mono text-xs text-fg-2">
                      {describeSets(working, item.tracking, units) || formatCount(warmups, 'warm-up set')}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    {item.best ? (
                      <span className="display block text-lg leading-none text-fg">{describeSet(item.best, item.tracking, units, { compact: true })}</span>
                    ) : null}
                    <span className="tick mt-1 block normal-case">
                      {item.volumeKg > 0
                        ? formatWeight(item.volumeKg, units.weight, { maxDecimals: 0 })
                        : formatCount(item.workingSets, 'set')}
                    </span>
                  </span>
                  <ArrowRight aria-hidden className="size-4 shrink-0 text-fg-3" />
                </Link>
              </li>
            )
          })}
        </ul>
      </Card>
    </section>
  )
}
