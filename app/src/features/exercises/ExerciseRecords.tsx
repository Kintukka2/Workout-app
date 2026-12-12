import { Trophy } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { useLatestWeight, useRecords, useSettings } from '@/data/hooks'
import type { Exercise, ExerciseHistoryEntry, PersonalRecord, RecordType } from '@/data/types'
import {
  rateStrength,
  standardLiftFor,
  STANDARD_LIFT_LABELS,
  STRENGTH_LEVEL_LABELS,
  STRENGTH_STANDARDS_NOTE,
  type StrengthRating,
} from '@/domain/standards'
import { roundToStep, toDisplayWeight } from '@/domain/units'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { RangeBar, type RangeZone } from '@/ui/charts'
import { cn } from '@/ui/cn'
import { EmptyState } from '@/ui/EmptyState'
import { formatDate, formatNumber, formatWeight, unitLabel } from '@/ui/format'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { StatusPill } from '@/ui/StatusPill'
import { repMaxRows, type SetFormatters } from './history'
import { usesWeight } from './labels'

export interface ExerciseRecordsProps {
  exercise: Exercise
  /** Every session, newest first; `undefined` while loading. */
  history: ExerciseHistoryEntry[] | undefined
  fmt: SetFormatters
}

/**
 * The bests of an exercise: its record tiles, where the lift stands against
 * the strength standards (an estimate, and labelled as one), and the rep-max
 * table of what was done beside what the best estimated 1RM predicts.
 */
export function ExerciseRecords({ exercise, history, fmt }: ExerciseRecordsProps) {
  const settings = useSettings()
  const unit = settings.units.weight
  const records = useRecords(exercise.id)
  const bodyweightKg = useLatestWeight()

  const byType = useMemo(() => {
    const map = new Map<RecordType, PersonalRecord>()
    for (const record of records ?? []) {
      const current = map.get(record.type)
      // One `reps` row exists per weight; the tile shows the highest count.
      if (!current || record.value > current.value) map.set(record.type, record)
    }
    return map
  }, [records])

  const loaded = usesWeight(exercise.tracking)
  const bestE1rmKg = byType.get('e1rm')?.value
  const rows = useMemo(
    () => (loaded && history ? repMaxRows(history, bestE1rmKg, settings.e1rmFormula) : []),
    [loaded, history, bestE1rmKg, settings.e1rmFormula],
  )
  const hasTable = rows.some((row) => row.best !== undefined)

  if (records === undefined || history === undefined || bodyweightKg === undefined) {
    return (
      <SkeletonGroup label="Loading the records" className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-[112px] rounded-lg" />
          <Skeleton className="h-[112px] rounded-lg" />
        </div>
        <Skeleton className="h-[280px] rounded-lg" />
      </SkeletonGroup>
    )
  }

  const setLine = (record: PersonalRecord): string =>
    [
      record.weightKg !== undefined && record.weightKg > 0 && record.reps !== undefined
        ? `${formatWeight(record.weightKg, unit)} × ${record.reps}`
        : undefined,
      formatDate(record.ts, 'auto'),
    ]
      .filter((part) => part !== undefined)
      .join(' · ')

  const weight = byType.get('weight')
  const e1rm = byType.get('e1rm')
  const volume = byType.get('volume')
  const session = byType.get('session_volume')
  const reps = byType.get('reps')
  const duration = byType.get('duration')
  const distance = byType.get('distance')

  const lift = standardLiftFor(exercise)
  const sex = settings.profile.sex
  const rating =
    lift && e1rm && sex && bodyweightKg !== null && bodyweightKg > 0
      ? rateStrength({ lift, sex, bodyweightKg, oneRmKg: e1rm.value })
      : undefined

  const day = (record: PersonalRecord): string => formatDate(record.ts, 'auto')
  const tiles: RecordTileProps[] = []
  if (e1rm) tiles.push({ label: 'Best est. 1RM', value: formatWeight(e1rm.value, unit, { unit: false, maxDecimals: 1 }), unit: unitLabel(unit), detail: setLine(e1rm) })
  if (weight) {
    tiles.push({
      label: exercise.tracking === 'weighted_bodyweight' ? 'Most added weight' : 'Heaviest',
      value: formatWeight(weight.value, unit, { unit: false }),
      unit: unitLabel(unit),
      detail: [weight.reps !== undefined ? `× ${weight.reps}` : undefined, day(weight)].filter((part) => part !== undefined).join(' · '),
    })
  }
  if (volume) tiles.push({ label: 'Best set volume', value: formatWeight(volume.value, unit, { unit: false, maxDecimals: 0 }), unit: unitLabel(unit), detail: setLine(volume) })
  if (session) tiles.push({ label: 'Best workout', value: formatWeight(session.value, unit, { unit: false, maxDecimals: 0 }), unit: unitLabel(unit), detail: day(session) })
  // For a lift, "most reps" is kept per weight and the rep-max table shows it; on its own it only means something without load.
  if (reps && !weight) tiles.push({ label: 'Most reps', value: formatNumber(reps.value), unit: 'reps', detail: day(reps) })
  if (duration) tiles.push({ label: 'Longest set', value: fmt.duration(duration.value), detail: day(duration) })
  if (distance) tiles.push({ label: 'Longest distance', value: fmt.distance(distance.value), detail: day(distance) })

  if (tiles.length === 0 && !hasTable) {
    return (
      <EmptyState
        size="page"
        icon={<Trophy />}
        title="No records yet"
        body={
          history.length === 0
            ? 'Log this exercise and its bests are kept here: heaviest set, best estimated 1RM, most volume.'
            : 'The first workout is the baseline. From the next one on, the best of each kind is kept here.'
        }
        className="min-h-[46dvh]"
      />
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {tiles.length > 0 ? (
        <div className="grid grid-cols-2 gap-3">
          {tiles.map((tile) => (
            <RecordTile key={tile.label} {...tile} />
          ))}
        </div>
      ) : null}

      {rating && lift ? (
        <StrengthCard rating={rating} liftName={STANDARD_LIFT_LABELS[lift]} unit={unit} bodyweightKg={bodyweightKg ?? 0} />
      ) : lift && e1rm ? (
        <Card>
          <div className="flex items-center justify-between gap-3">
            <span className="eyebrow">Strength level</span>
            <StatusPill size="sm" variant="outline" dot={false}>
              Estimate
            </StatusPill>
          </div>
          <p className="mt-2.5 text-sm text-pretty text-fg-2">
            Standards compare a lift with your body weight{sex ? '' : ' and sex'}. Add {sex ? 'a body weight' : 'both'} to see where this one stands.
          </p>
          <div className="mt-3 flex gap-2">
            {bodyweightKg === null ? (
              <Button asChild size="sm">
                <Link to="/body/weight">Log body weight</Link>
              </Button>
            ) : null}
            {!sex ? (
              <Button asChild size="sm">
                <Link to="/settings">Open settings</Link>
              </Button>
            ) : null}
          </div>
        </Card>
      ) : null}

      {hasTable ? (
        <Card padding="none">
          <div className="px-4 pt-4">
            <h3 className="eyebrow">Rep maxes</h3>
            <p className="mt-1.5 text-xs text-pretty text-fg-2">
              The heaviest weight lifted for at least that many reps, beside what the best estimated 1RM predicts.
            </p>
          </div>
          <table className="mt-3 w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="tick w-14 py-2 pl-4 font-medium">
                  Reps
                </th>
                <th scope="col" className="tick py-2 font-medium">
                  Best
                </th>
                <th scope="col" className="tick py-2 pr-4 text-right font-medium">
                  Estimated
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.reps} className="border-b border-line last:border-b-0">
                  <th scope="row" className="py-2.5 pl-4 font-mono text-sm font-medium text-fg-2">
                    {row.reps}
                  </th>
                  <td className="py-2.5">
                    {row.best ? (
                      <span className="flex items-baseline gap-2">
                        <span className="text-base font-medium text-fg">{formatWeight(row.best.weightKg, unit)}</span>
                        <span className="tick normal-case">
                          {row.best.reps > row.reps ? `× ${row.best.reps} · ` : ''}
                          {formatDate(row.best.ts, 'auto')}
                        </span>
                      </span>
                    ) : (
                      <span className="text-fg-3">–</span>
                    )}
                  </td>
                  <td className={cn('py-2.5 pr-4 text-right text-base', row.estimatedKg !== undefined ? 'text-fg-2' : 'text-fg-3')}>
                    {row.estimatedKg !== undefined
                      ? formatNumber(roundToStep(toDisplayWeight(row.estimatedKg, unit), 0.5), { maxDecimals: 1 })
                      : '–'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}
    </div>
  )
}

interface RecordTileProps {
  label: string
  value: string
  unit?: string
  detail?: string
}

function RecordTile({ label, value, unit, detail }: RecordTileProps) {
  return (
    <Card className="flex min-w-0 flex-col">
      <span className="eyebrow truncate">{label}</span>
      <span className="mt-2 flex items-baseline gap-1.5">
        <span className="display truncate text-3xl leading-none text-fg">{value}</span>
        {unit ? <span className="unit shrink-0">{unit}</span> : null}
      </span>
      {detail ? <span className="tick mt-2 truncate normal-case">{detail}</span> : null}
    </Card>
  )
}

interface StrengthCardProps {
  rating: StrengthRating
  liftName: string
  unit: 'kg' | 'lb'
  bodyweightKg: number
}

/** Where the lift stands against the standards. Always worded and badged as an estimate. */
function StrengthCard({ rating, liftName, unit, bodyweightKg }: StrengthCardProps) {
  const t = rating.thresholdsKg
  const display = (kg: number) => toDisplayWeight(kg, unit)
  const end = Math.max(t.elite * 1.12, rating.oneRmKg * 1.04)
  const zones: RangeZone[] = [
    { to: display(t.beginner), label: STRENGTH_LEVEL_LABELS.untrained.name, tone: 'accent' },
    { to: display(t.novice), label: STRENGTH_LEVEL_LABELS.beginner.name, tone: 'accent' },
    { to: display(t.intermediate), label: STRENGTH_LEVEL_LABELS.novice.name, tone: 'accent' },
    { to: display(t.advanced), label: STRENGTH_LEVEL_LABELS.intermediate.name, tone: 'accent' },
    { to: display(t.elite), label: STRENGTH_LEVEL_LABELS.advanced.name, tone: 'accent' },
    { to: display(end), label: STRENGTH_LEVEL_LABELS.elite.name, tone: 'accent' },
  ]
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow">Strength level</span>
        <StatusPill size="sm" variant="outline" dot={false}>
          Estimate
        </StatusPill>
      </div>
      <div className="mt-2.5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="heading truncate text-2xl leading-7">{STRENGTH_LEVEL_LABELS[rating.level].name}</div>
          <p className="mt-0.5 text-xs text-pretty text-fg-2">{STRENGTH_LEVEL_LABELS[rating.level].summary}.</p>
        </div>
        <div className="shrink-0 text-right">
          <div className="display text-2xl leading-7 text-fg">{formatNumber(rating.ratio, { decimals: 2 })}×</div>
          <div className="tick">Body weight</div>
        </div>
      </div>
      <RangeBar
        label={`${liftName} strength level`}
        value={display(rating.oneRmKg)}
        zones={zones}
        min={display(t.beginner * 0.6)}
        max={display(end)}
        showLabels={false}
        unit={unitLabel(unit)}
        formatValue={(value) => formatNumber(value, { maxDecimals: 0 })}
        className="mt-4"
      />
      <p className="mt-3 text-sm text-pretty text-fg">
        {rating.next
          ? `${formatWeight(rating.next.gapKg, unit, { maxDecimals: 1 })} more on the estimated 1RM reaches ${STRENGTH_LEVEL_LABELS[rating.next.level].name.toLowerCase()} (${formatWeight(rating.next.oneRmKg, unit, { maxDecimals: 0 })}).`
          : 'Past the highest threshold in the table.'}
      </p>
      <p className="mt-2 border-t border-line pt-2.5 text-xs text-pretty text-fg-2">
        {STRENGTH_STANDARDS_NOTE} Rated as a {liftName.toLowerCase()} at {formatWeight(bodyweightKg, unit, { maxDecimals: 1 })} body weight.
      </p>
    </Card>
  )
}
