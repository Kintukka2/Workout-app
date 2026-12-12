import { MUSCLE_IDS, MUSCLES, type MuscleId } from '@/data/types'
import { FRESH_THRESHOLD, type MuscleRecovery } from '@/domain/recovery'
import { BodyMap, type MuscleIntensity } from '@/ui/body'
import { Card } from '@/ui/Card'
import { formatNumber, formatPercent } from '@/ui/format'
import { CardHead, CardLink, cardPress, CardSkeleton, Meter } from './parts'

/** Muscles listed beside the map. */
const LISTED = 3

/**
 * Freshness to plate brightness. The map is small, so the scale is bent to
 * keep "not ready" visibly darker than "ready": 100% fresh is full strength,
 * 80% about three fifths, 50% about a fifth.
 */
const brightness = (freshness: number): number => Math.max(0, Math.min(1, freshness)) ** 2.2

export interface FreshnessCardProps {
  recovery: Record<MuscleId, MuscleRecovery> | undefined
}

/**
 * How recovered every muscle is right now, on the body: bright plates are
 * ready to train, dim ones are still recovering. The list names the least
 * recovered and how long they need.
 */
export function FreshnessCard({ recovery }: FreshnessCardProps) {
  if (!recovery) return <CardSkeleton height={236} label="Loading muscle freshness" />

  const intensity: MuscleIntensity = {}
  for (const muscle of MUSCLE_IDS) intensity[muscle] = brightness(recovery[muscle].freshness)

  const recovering = MUSCLE_IDS.map((muscle) => recovery[muscle])
    .filter((row) => row.freshness < FRESH_THRESHOLD)
    .sort((a, b) => a.freshness - b.freshness)
  const fresh = MUSCLE_IDS.length - recovering.length
  const trained = MUSCLE_IDS.some((muscle) => recovery[muscle].lastTrainedAt !== undefined)

  return (
    <Card padding="lg" className={cardPress}>
      <CardLink to="/stats/muscles" label="Open muscle statistics" />
      <CardHead eyebrow="Muscle freshness" action="Muscles" />

      <div className="mt-4 flex items-center gap-4">
        <BodyMap
          label="Freshness by muscle: brighter is more recovered"
          intensity={intensity}
          tone="cyan"
          height={152}
          viewLabels={false}
          className="shrink-0"
        />

        <div className="min-w-0 flex-1">
          {recovering.length > 0 ? (
            <>
              <div className="tick">Recovering · {recovering.length}</div>
              <ul className="mt-2 flex flex-col gap-2.5">
                {recovering.slice(0, LISTED).map((row) => (
                  <li key={row.muscle}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm text-fg">{MUSCLES[row.muscle].name}</span>
                      <span className="shrink-0 font-mono text-label font-medium text-fg-2">
                        <span className="text-fg">{formatPercent(row.freshness * 100)}</span>
                        {/* Hours until fresh: dropped on a narrow screen, where the name needs the room. */}
                        {row.hoursToFresh >= 1 ? (
                          <span className="hidden min-[400px]:inline"> · {formatNumber(Math.round(row.hoursToFresh))} h</span>
                        ) : null}
                      </span>
                    </div>
                    <Meter value={row.freshness} tone="cyan" className="mt-1.5" />
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-fg-2">
                {fresh} of {MUSCLE_IDS.length} muscles fresh
              </p>
            </>
          ) : (
            <>
              <div className="tick">All clear</div>
              <p className="mt-2 flex items-baseline gap-1.5">
                <span className="display text-3xl leading-none text-fg">{MUSCLE_IDS.length}</span>
                <span className="unit">/ {MUSCLE_IDS.length} fresh</span>
              </p>
              <p className="mt-2 text-pretty text-xs text-fg-2">
                {trained
                  ? 'Every muscle has recovered: whatever comes next lands on fresh ground.'
                  : 'Nothing trained in the last two weeks. After a session, the muscles it hit dim here and brighten as they recover.'}
              </p>
            </>
          )}
        </div>
      </div>
      <p className="mt-3 text-xs text-fg-2">An estimate from sets and time since, not a measurement.</p>
    </Card>
  )
}
