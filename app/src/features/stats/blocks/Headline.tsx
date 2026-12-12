import type { ReactNode } from 'react'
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
  /** At the end of the first line: where the card leads. */
  action?: ReactNode
  /** Between the lead number and the row under it: the stretch as a chart. */
  children?: ReactNode
}

/**
 * The headline numbers of a stretch of training: volume leads, with
 * workouts, time, sets and records under it. Each carries its change against
 * the stretch before, as a plain fact: the arrow says which way, and nothing
 * is coloured, because no goal says more is better.
 *
 * Training without external load (bodyweight work, holds) has no volume, so
 * there the sets lead and reps take their place in the row.
 */
export function Headline({ scope, totals, before, compare, unit, action, children }: HeadlineProps) {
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
      <div className="flex items-start justify-between gap-3">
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
        {action ? <div className="-mt-1 shrink-0">{action}</div> : null}
      </div>

      {children ? <div className="mt-5 border-t border-line pt-4">{children}</div> : null}

      {/* Four numbers of unequal width: each takes what it needs and the space between them is shared. */}
      <div className="mt-5 flex justify-between gap-x-3 border-t border-line pt-4">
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
          seconds={totals.durationSec}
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
