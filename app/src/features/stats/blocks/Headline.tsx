import type { WeightUnit } from '@/data/types'
import { changeFrom, type TrainingTotals } from '@/domain/trainingStats'
import { Card } from '@/ui'
import { Kpi } from '../parts'
import { deltaOf, volumeIn } from '../text'

export interface HeadlineProps {
  /** What the numbers cover, after the lead number's name: `4W`, `November`. */
  scope: string
  totals: TrainingTotals
  /** Totals to compare with. Without them no change is shown. */
  before?: TrainingTotals
  /** What `before` is, after the lead number's change: `vs previous 4 weeks`. */
  compare?: string
  unit: WeightUnit
}

/**
 * The headline numbers of a stretch of training: volume leads, with
 * workouts, time, sets and records under it. Each carries its change against
 * the stretch before.
 *
 * Training without external load (bodyweight work, holds) has no volume, so
 * there the sets lead and reps take their place in the row.
 */
export function Headline({ scope, totals, before, compare, unit }: HeadlineProps) {
  const hours = totals.durationSec / 3600
  const loaded = totals.volumeKg > 0 || totals.sets === 0

  const sets = (lead: boolean) => (
    <Kpi
      name="sets"
      raw={totals.sets}
      label={lead ? `Sets · ${scope}` : 'Sets'}
      value={totals.sets}
      {...(lead ? { size: 'xl' as const } : {})}
      delta={deltaOf(before && changeFrom(totals.sets, before.sets), 'count', lead ? compare : undefined)}
    />
  )

  return (
    <Card variant="hero" padding="lg" data-block="headline">
      {loaded ? (
        <Kpi
          name="volume"
          raw={totals.volumeKg}
          label={`Volume · ${scope}`}
          value={volumeIn(totals.volumeKg, unit)}
          unit={unit}
          size="xl"
          delta={deltaOf(before && changeFrom(totals.volumeKg, before.volumeKg), 'percent', compare)}
        />
      ) : (
        sets(true)
      )}
      <div className="mt-5 grid grid-cols-4 gap-3 border-t border-line pt-4">
        <Kpi
          name="workouts"
          raw={totals.workouts}
          label="Workouts"
          value={totals.workouts}
          delta={deltaOf(before && changeFrom(totals.workouts, before.workouts), 'count')}
        />
        <Kpi
          name="time"
          raw={totals.durationSec}
          label="Time"
          value={hours}
          unit="h"
          decimals={hours < 100 ? 1 : 0}
          delta={deltaOf(before && changeFrom(totals.durationSec, before.durationSec), 'percent')}
        />
        {loaded ? (
          sets(false)
        ) : (
          <Kpi
            name="reps"
            raw={totals.reps}
            label="Reps"
            value={totals.reps}
            delta={deltaOf(before && changeFrom(totals.reps, before.reps), 'count')}
          />
        )}
        <Kpi
          name="records"
          raw={totals.prs}
          label="Records"
          value={totals.prs}
          delta={deltaOf(before && changeFrom(totals.prs, before.prs), 'count')}
        />
      </div>
    </Card>
  )
}
