import { useState } from 'react'
import { MUSCLES, type MuscleId } from '@/data/types'
import type { MuscleRecovery } from '@/domain/recovery'
import { BodyMap } from '@/ui/body'
import { Card } from '@/ui/Card'
import { Chip } from '@/ui/Chip'
import { formatNumber } from '@/ui/format'
import { ProgressBar } from '@/ui/ProgressBar'
import { formatHoursToFresh, freshnessView } from '../lib/recovery'

/** The scale of the body map, for the section header: dim is spent, bright is fresh. */
export function FreshnessLegend() {
  return (
    <span className="flex shrink-0 items-center gap-1.5" aria-hidden>
      <span className="tick">Spent</span>
      {[0.15, 0.4, 0.7, 1].map((strength) => (
        <span key={strength} className="size-2 rounded-[2px] bg-cyan" style={{ opacity: strength }} />
      ))}
      <span className="tick">Fresh</span>
    </span>
  )
}

export interface FreshnessCardProps {
  recovery: Record<MuscleId, MuscleRecovery>
}

/**
 * How fresh each muscle is, from the recovery model: the body lit where it is
 * ready, the muscles ready to train by name, and how long the others need.
 */
export function FreshnessCard({ recovery }: FreshnessCardProps) {
  const [selected, setSelected] = useState<MuscleId | null>(null)
  const view = freshnessView(recovery)

  return (
    <Card padding="lg">
      <BodyMap
        label="Freshness of each muscle"
        tone="cyan"
        height={250}
        intensity={view.intensity}
        selected={selected}
        onSelect={setSelected}
        formatValue={(value, muscle) => `${formatNumber(value * 100)}% · ${formatHoursToFresh(recovery[muscle].hoursToFresh)}`}
      />

      <h3 className="eyebrow mt-5 border-t border-line pt-4">Ready to train</h3>
      {view.untrained ? (
        <p className="mt-2 text-sm text-fg-2">Everything. No training is logged for the last two weeks, so every muscle reads fresh.</p>
      ) : view.ready.length === 0 ? (
        <p className="mt-2 text-sm text-fg-2">Nothing is fully fresh yet. The list below shows what comes back first.</p>
      ) : (
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {view.ready.map((muscle) => (
            <li key={muscle.muscle}>
              <Chip size="sm">{MUSCLES[muscle.muscle].name}</Chip>
            </li>
          ))}
        </ul>
      )}

      {view.recovering.length > 0 ? (
        <>
          <h3 className="eyebrow mt-5">Still recovering</h3>
          <ul className="mt-2.5 flex flex-col gap-3">
            {view.recovering.map((muscle) => (
              <li key={muscle.muscle}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium text-fg">{MUSCLES[muscle.muscle].name}</span>
                  <span className="text-xs text-fg-2">
                    {formatNumber(muscle.freshness * 100)}% · {formatHoursToFresh(muscle.hoursToFresh)}
                  </span>
                </div>
                <ProgressBar className="mt-1.5" size="xs" tone="cyan" value={muscle.freshness} ariaLabel={`${MUSCLES[muscle.muscle].name} freshness`} />
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <p className="mt-4 text-xs text-pretty text-fg-2">Estimated from the sets of your last two weeks and how long ago they were. A rough guide for planning, not a measurement.</p>
    </Card>
  )
}
