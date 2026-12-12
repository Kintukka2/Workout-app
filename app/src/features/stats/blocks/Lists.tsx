import { ListOrdered, Trophy } from 'lucide-react'
import { memo } from 'react'
import type { Day, Exercise, UnitPrefs } from '@/data/types'
import type { ExerciseTotals, RecordGroup } from '@/domain/trainingStats'
import { Card, formatCount, formatNumber, formatRelativeDay, IconTile, List, ListRow } from '@/ui'
import { BlockHint } from '../parts'
import { formatRecordDetail, formatRecordValue, formatVolume, RECORD_SHORT } from '../text'

export interface TopExercisesProps {
  /** Exercises of a stretch of training, most sets first. */
  exercises: readonly ExerciseTotals[]
  index: ReadonlyMap<string, Exercise>
  units: UnitPrefs
  /** Rows to show. Default 5. */
  limit?: number
  /** True when there are no workouts at all, to explain the block rather than report nothing. */
  empty?: boolean
}

/** The exercises trained most, by working sets. Each row opens that exercise's analytics. */
export function TopExercises({ exercises, index, units, limit = 5, empty }: TopExercisesProps) {
  const top = exercises.slice(0, limit)

  if (top.length === 0) {
    return (
      <Card data-block="top-exercises">
        <BlockHint icon={<ListOrdered />}>
          {empty
            ? 'Your most trained lifts, ranked by sets. Each one opens its own trend, rep maxes and session log.'
            : 'No sets in this period.'}
        </BlockHint>
      </Card>
    )
  }

  return (
    <List inset="leading" data-block="top-exercises">
      {top.map((row, i) => (
        <ListRow
          key={row.exerciseId}
          to={`/stats/exercise/${row.exerciseId}`}
          leading={
            <span className="grid size-10 place-items-center rounded-sm bg-white/5 font-mono text-sm font-medium text-fg-2">
              {formatNumber(i + 1)}
            </span>
          }
          title={index.get(row.exerciseId)?.name ?? 'Unknown exercise'}
          subtitle={`${formatCount(row.sets, 'set')} · ${formatCount(row.sessions, 'session')}${row.volumeKg > 0 ? ` · ${formatVolume(row.volumeKg, units.weight, true)}` : ''}`}
        />
      ))}
    </List>
  )
}

export interface RecordFeedProps {
  /** Record groups, newest first. */
  groups: readonly RecordGroup[]
  index: ReadonlyMap<string, Exercise>
  units: UnitPrefs
  today: Day
  limit?: number
  empty?: boolean
  /** Shown when there is nothing to list and `empty` is false. */
  none?: string
}

/**
 * Records broken, one row per exercise and workout: the record that matters
 * most leads, the other kinds broken in the same session are named under it.
 */
export const RecordFeed = memo(function RecordFeed({ groups, index, units, today, limit = 5, empty, none }: RecordFeedProps) {
  const latest = groups.slice(0, limit)

  if (latest.length === 0) {
    return (
      <Card data-block="record-feed">
        <BlockHint icon={<Trophy />}>
          {empty
            ? 'When you beat your heaviest weight, best estimated 1RM, set volume or reps, it lands here. The first session of an exercise sets the baseline.'
            : (none ?? 'No records yet. The first session of an exercise sets the baseline; the next one can beat it.')}
        </BlockHint>
      </Card>
    )
  }

  return (
    <List inset="leading" data-block="record-feed">
      {latest.map((group) => {
        const { lead } = group
        const detail = formatRecordDetail(lead, units.weight)
        const kinds = [...new Set(group.events.map((event) => RECORD_SHORT[event.type]))]
        return (
          <ListRow
            key={`${group.workoutId}-${group.exerciseId}`}
            to={`/stats/exercise/${group.exerciseId}`}
            leading={
              <IconTile tone="accent">
                <Trophy />
              </IconTile>
            }
            title={index.get(group.exerciseId)?.name ?? 'Unknown exercise'}
            subtitle={`${formatRelativeDay(group.day, today)} · ${kinds.join(', ')}`}
            wrap
            trailing={
              <span className="flex flex-col items-end">
                <span className="font-medium text-fg">{formatRecordValue(lead.type, lead.value, units)}</span>
                {detail ? <span className="text-xs text-fg-2">{detail}</span> : null}
              </span>
            }
          />
        )
      })}
    </List>
  )
})
