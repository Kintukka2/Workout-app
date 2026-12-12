import { BicepsFlexed } from 'lucide-react'
import { Link } from 'react-router'
import { MUSCLE_IDS, MUSCLES } from '@/data/types'
import { WEEKLY_SET_TARGET } from '@/domain/volume'
import { Card, haptics, toneVar } from '@/ui'
import { BodyMap, type MuscleIntensity } from '@/ui/body'
import type { PeriodStats } from '../data'
import { BandLegend, BlockHint } from '../parts'
import { formatSets, furthestUnderBand, VOLUME_STATUS_TEXT } from '../text'

const { min: BAND_MIN, max: BAND_MAX } = WEEKLY_SET_TARGET

/** What the band is and how a set is counted. Shown where every muscle is listed. */
export const BAND_NOTE = `The band is ${BAND_MIN} to ${BAND_MAX} hard sets a week per muscle, a rule of thumb. A set counts 1 for a prime mover and 0.5 for a helper.`

/**
 * Where the period's sets went, and what they left short: the body lit by
 * sets, beside the five muscles furthest under the target band. The whole
 * card opens the muscles screen, which has every muscle, the balance between
 * the groups and the freshness of each.
 */
export function MusclesBlock({ stats }: { stats: PeriodStats }) {
  const sets = stats.muscleSets
  const most = MUSCLE_IDS.reduce((max, id) => Math.max(max, sets[id]), 0)

  if (most === 0) {
    return (
      <Card data-block="muscles">
        <BlockHint icon={<BicepsFlexed />}>No sets in this period.</BlockHint>
      </Card>
    )
  }

  const intensity: MuscleIntensity = {}
  for (const id of MUSCLE_IDS) if (sets[id] > 0) intensity[id] = sets[id] / most
  const { rows, under } = furthestUnderBand(stats.muscles)

  return (
    // A link, but without the press-and-shrink of small cards: at this size that is a lot of screen moving.
    <Card asChild className="block transition-colors duration-(--dur-base) ease-out active:bg-surface-2" data-block="muscles">
      <Link to="/stats/muscles" aria-label="Sets per muscle against the target band. Open muscles." onClick={() => haptics.tap()}>
        <div className="flex items-center gap-4">
          <BodyMap label="Sets per muscle in this period: brighter is more" intensity={intensity} height={176} viewLabels={false} className="shrink-0" />

          <div className="min-w-0 flex-1">
            <div className="tick">{under ? 'Furthest under band' : 'Fewest sets · none under band'}</div>
            <ul className="mt-2.5 flex flex-col gap-2.5">
              {rows.map((row) => (
                <li key={row.muscle} data-muscle={row.muscle} data-status={row.status} data-value={row.weeklySets}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm text-fg">{MUSCLES[row.muscle].name}</span>
                    <span data-col="under-band" className="shrink-0 font-mono text-xs font-medium text-fg tabular-nums">
                      {formatSets(row.weeklySets)}
                    </span>
                  </div>
                  {/* The track runs from nothing to where the band begins; the dot says where the muscle stands. */}
                  <span aria-hidden className="relative mt-1.5 block h-1 rounded-full bg-white/8">
                    <span
                      className="absolute inset-y-0 left-0 origin-left animate-grow-x rounded-full bg-white/25"
                      style={{ width: `${Math.min(1, row.weeklySets / BAND_MIN) * 100}%` }}
                    />
                    <span
                      className="absolute top-1/2 size-1.5 -translate-1/2 rounded-full ring-2 ring-surface-1"
                      style={{ left: `${Math.min(1, row.weeklySets / BAND_MIN) * 100}%`, background: toneVar[VOLUME_STATUS_TEXT[row.status].tone] }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <BandLegend muscles={stats.muscles} className="mt-4 border-t border-line pt-3" />
        <p className="mt-2 text-pretty text-xs text-fg-2">
          Sets a week against the band of {BAND_MIN} to {BAND_MAX}. Each bar ends where the band begins.
        </p>
      </Link>
    </Card>
  )
}
