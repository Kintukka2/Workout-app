import { ChevronRight, Trophy } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useRecords } from '@/data/hooks'
import {
  MUSCLE_GROUP_IDS,
  MUSCLE_GROUPS,
  MUSCLES,
  type Exercise,
  type MuscleGroupId,
  type PersonalRecord,
  type RecordType,
  type UnitPrefs,
} from '@/data/types'
import { monthKey } from '@/domain/dates'
import { groupRecordEvents, recordEvents, type RecordGroup } from '@/domain/trainingStats'
import { useUiPref } from '@/state'
import {
  Chip,
  ChipRow,
  EmptyState,
  formatCount,
  formatDate,
  formatNumber,
  haptics,
  IconTile,
  Screen,
  SearchField,
  TabPanel,
  Tabs,
} from '@/ui'
import { useStatsData } from './data'
import { RecordPill, StatsSkeleton, Value } from './parts'
import { formatRecordDetail, formatRecordValue, RECORD_SHORT } from './text'
import { VirtualRows } from './VirtualRows'

type Tab = 'exercises' | 'timeline'

/** The single-best records shown on an exercise's card, in this order, followed by its best reps. */
const CARD_KINDS: readonly RecordType[] = ['e1rm', 'weight', 'volume', 'session_volume', 'duration', 'distance']
const TIMELINE_KINDS: readonly RecordType[] = ['e1rm', 'weight', 'volume', 'reps', 'session_volume', 'duration', 'distance']

interface ExerciseRecords {
  exerciseId: string
  name: string
  exercise: Exercise | undefined
  /** The records to show: one per kind, and the best rep count. */
  cells: PersonalRecord[]
  latestTs: number
}

type TimelineRow = { kind: 'month'; month: string; count: number } | { kind: 'group'; group: RecordGroup }

/** `/stats/records`: every personal record by exercise, and the order they fell in. */
export function Component() {
  const data = useStatsData()
  const records = useRecords()
  const [tab, setTab] = useUiPref<Tab>('stats.recordsTab', 'exercises')
  const [query, setQuery] = useState('')
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroupId | 'all'>('all')
  const [kind, setKind] = useState<RecordType | 'all'>('all')
  const bodyRef = useRef<HTMLDivElement>(null)

  const { workouts, index, settings, today } = data
  const units = settings.units
  const matches = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return (exerciseId: string) => {
      const name = (index.get(exerciseId)?.name ?? '').toLowerCase()
      return words.every((word) => name.includes(word))
    }
  }, [query, index])

  // ── By exercise ──────────────────────────────────────────────────────────
  const byExercise = useMemo(() => {
    const rows = new Map<string, PersonalRecord[]>()
    for (const record of records ?? []) {
      const list = rows.get(record.exerciseId)
      if (list) list.push(record)
      else rows.set(record.exerciseId, [record])
    }
    const out: ExerciseRecords[] = []
    for (const [exerciseId, list] of rows) {
      const cells: PersonalRecord[] = []
      for (const type of CARD_KINDS) {
        const record = list.find((r) => r.type === type)
        if (record) cells.push(record)
      }
      // Reps are kept per weight. The card shows the most reps; the heavier set wins a tie.
      const reps = list
        .filter((r) => r.type === 'reps')
        .sort((a, b) => b.value - a.value || (b.weightKg ?? 0) - (a.weightKg ?? 0))[0]
      if (reps) cells.push(reps)
      const exercise = index.get(exerciseId)
      out.push({
        exerciseId,
        exercise,
        name: exercise?.name ?? 'Unknown exercise',
        cells,
        latestTs: list.reduce((max, r) => Math.max(max, r.ts), 0),
      })
    }
    return out.sort((a, b) => b.latestTs - a.latestTs || a.name.localeCompare(b.name))
  }, [records, index])

  const shownExercises = byExercise.filter(
    (row) =>
      matches(row.exerciseId) &&
      (muscleGroup === 'all' || (row.exercise?.primary.some((m) => MUSCLES[m].group === muscleGroup) ?? false)),
  )

  // ── Timeline ─────────────────────────────────────────────────────────────
  const events = useMemo(
    () => recordEvents(workouts, { formula: settings.e1rmFormula, index }),
    [workouts, index, settings.e1rmFormula],
  )
  const kindsPresent = TIMELINE_KINDS.filter((type) => events.some((event) => event.type === type))
  const shownEvents = useMemo(
    () => events.filter((event) => (kind === 'all' || event.type === kind) && matches(event.exerciseId)),
    [events, kind, matches],
  )
  const timeline = useMemo(() => {
    const rows: TimelineRow[] = []
    let header: Extract<TimelineRow, { kind: 'month' }> | undefined
    for (const group of groupRecordEvents(shownEvents)) {
      const month = monthKey(group.day)
      if (!header || header.month !== month) {
        header = { kind: 'month', month, count: 0 }
        rows.push(header)
      }
      header.count += group.events.length
      rows.push({ kind: 'group', group })
    }
    return rows
  }, [shownEvents])

  const loading = !data.ready || records === undefined
  const empty = !loading && byExercise.length === 0 && events.length === 0

  return (
    <Screen
      title="Records"
      eyebrow={loading || empty ? 'Personal bests' : `${formatCount(byExercise.length, 'exercise')} · ${formatCount(events.length, 'record')} broken`}
      back="/stats"
      scrollRef={bodyRef}
      subheader={
        empty ? undefined : (
          <SearchField
            value={query}
            onChange={(next) => {
              setQuery(next)
              // Results start at the top, wherever the list had been scrolled to.
              bodyRef.current?.scrollTo({ top: 0 })
            }}
            label="Search records by exercise"
            placeholder="Search exercises"
          />
        )
      }
    >
      {loading ? (
        <StatsSkeleton blocks={3} />
      ) : empty ? (
        <EmptyState
          size="page"
          icon={<Trophy />}
          title="No records yet"
          body="The first workout with an exercise sets the baseline. Beat its heaviest weight, estimated 1RM, set volume or reps and the record is kept here."
        />
      ) : (
        <div data-screen="records" data-tab={tab} data-exercises={byExercise.length} data-events={events.length}>
          <Tabs
            label="Records"
            value={tab}
            onValueChange={setTab}
            bleed
            tabs={[
              { value: 'exercises', label: 'By exercise', badge: formatNumber(shownExercises.length) },
              { value: 'timeline', label: 'Timeline', badge: formatNumber(shownEvents.length) },
            ]}
          >
            <TabPanel value="exercises">
              <ChipRow aria-label="Muscle group">
                <Chip selected={muscleGroup === 'all'} onClick={() => setMuscleGroup('all')}>
                  All
                </Chip>
                {MUSCLE_GROUP_IDS.map((group) => (
                  <Chip key={group} selected={muscleGroup === group} onClick={() => setMuscleGroup(muscleGroup === group ? 'all' : group)}>
                    {MUSCLE_GROUPS[group].name}
                  </Chip>
                ))}
              </ChipRow>
              {shownExercises.length === 0 ? (
                <EmptyState icon={<Trophy />} title="Nothing matches" body="No exercise with a record fits this search and filter." />
              ) : (
                <VirtualRows
                  className="mt-3"
                  items={shownExercises}
                  gap={12}
                  // As measured: 72 for the card's head and padding, 74 for each row of two records.
                  estimateSize={(row) => 72 + Math.ceil(row.cells.length / 2) * 74}
                  getKey={(row) => row.exerciseId}
                >
                  {(row) => (
                    <Link
                      to={`/stats/exercise/${row.exerciseId}`}
                      onClick={() => haptics.tap()}
                      data-record-card={row.exerciseId}
                      className="hl press block rounded-lg border border-line bg-surface-1 p-4 active:bg-surface-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="min-w-0 truncate text-base font-semibold text-fg">{row.name}</h3>
                        <ChevronRight aria-hidden className="-mr-1 size-[18px] shrink-0 text-fg-3" />
                      </div>
                      <div className="tick mt-0.5">
                        {row.exercise ? row.exercise.primary.map((m) => MUSCLES[m].name).join(' · ') : 'Removed exercise'}
                      </div>
                      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4">
                        {row.cells.map((record) => {
                          const detail = formatRecordDetail(record, units.weight)
                          return (
                            <div key={record.id} className="min-w-0" data-record={record.type} data-value={record.value}>
                              <dt className="eyebrow truncate">{record.type === 'reps' ? 'Most reps' : RECORD_SHORT[record.type]}</dt>
                              <dd className="display mt-1 truncate text-xl leading-6 text-fg">
                                <Value text={formatRecordValue(record.type, record.value, units)} />
                              </dd>
                              {/* What it was set with keeps its units' case; the date is a caps annotation. */}
                              <dd className="mt-0.5 flex min-w-0 items-baseline gap-1.5">
                                {detail ? <span className="unit truncate text-micro">{detail} ·</span> : null}
                                <span className="tick shrink-0">{formatDate(record.day, 'auto', today)}</span>
                              </dd>
                            </div>
                          )
                        })}
                      </dl>
                    </Link>
                  )}
                </VirtualRows>
              )}
            </TabPanel>

            <TabPanel value="timeline">
              <ChipRow aria-label="Record kind">
                <Chip selected={kind === 'all'} onClick={() => setKind('all')}>
                  All
                </Chip>
                {kindsPresent.map((type) => (
                  <Chip key={type} selected={kind === type} onClick={() => setKind(kind === type ? 'all' : type)}>
                    {RECORD_SHORT[type]}
                  </Chip>
                ))}
              </ChipRow>
              {timeline.length === 0 ? (
                <EmptyState icon={<Trophy />} title="Nothing matches" body="No record fits this search and filter." />
              ) : (
                <VirtualRows
                  className="mt-3"
                  items={timeline}
                  estimateSize={(row) => (row.kind === 'month' ? 52 : 95)}
                  getKey={(row) => (row.kind === 'month' ? `m-${row.month}` : `${row.group.workoutId}-${row.group.exerciseId}`)}
                >
                  {(row) =>
                    row.kind === 'month' ? (
                      <div className="flex items-baseline justify-between pt-5 pb-2" data-timeline-month={row.month} data-value={row.count}>
                        <h3 className="heading text-lg">{formatDate(`${row.month}-01`, 'month')}</h3>
                        <span className="tick">{formatCount(row.count, 'record')}</span>
                      </div>
                    ) : (
                      <TimelineEntry group={row.group} name={index.get(row.group.exerciseId)?.name ?? 'Unknown exercise'} units={units} />
                    )
                  }
                </VirtualRows>
              )}
            </TabPanel>
          </Tabs>
        </div>
      )}
    </Screen>
  )
}

function TimelineEntry({ group, name, units }: { group: RecordGroup; name: string; units: UnitPrefs }) {
  const { lead } = group
  const detail = formatRecordDetail(lead, units.weight)
  const kinds = [...new Set(group.events.map((event) => event.type))]
  return (
    <Link
      to={`/history/${group.workoutId}`}
      onClick={() => haptics.tap()}
      data-timeline-entry={group.exerciseId}
      className="flex items-start gap-3 border-t border-line py-3 active:bg-white/5"
    >
      <IconTile className="mt-0.5">
        <Trophy />
      </IconTile>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="truncate text-base font-medium text-fg">{name}</span>
          <span className="shrink-0 font-medium text-fg tabular-nums">{formatRecordValue(lead.type, lead.value, units)}</span>
        </div>
        <div className="mt-0.5 flex items-baseline justify-between gap-3 text-sm text-fg-2">
          <span className="truncate">
            {formatDate(group.day, 'weekday')} · {group.workoutName}
          </span>
          {detail ? <span className="shrink-0 text-xs tabular-nums">{detail}</span> : null}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {kinds.map((type) => (
            <RecordPill key={type} type={type} />
          ))}
        </div>
      </div>
    </Link>
  )
}
