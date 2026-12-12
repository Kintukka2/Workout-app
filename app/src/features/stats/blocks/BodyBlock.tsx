import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useMuscleRecovery } from '@/data/hooks'
import { MUSCLE_IDS, MUSCLES, type MuscleId } from '@/data/types'
import { useUiPref } from '@/state'
import { Button, Card, formatNumber, SegmentedControl } from '@/ui'
import { BodyMap, type MuscleIntensity } from '@/ui/body'
import type { PeriodStats } from '../data'
import { CardEyebrow } from '../parts'
import { formatHoursAhead, periodCode } from '../text'

type Layer = 'trained' | 'freshness'

const LAYERS = [
  { value: 'trained', label: 'Trained' },
  { value: 'freshness', label: 'Freshness' },
] as const

/**
 * The body map in two layers. "Trained" lights each muscle by its sets in the
 * period. "Freshness" shows the recovery model right now: a lit muscle is
 * ready, a dark one is still recovering.
 */
export function BodyBlock({ stats, empty }: { stats: PeriodStats; empty: boolean }) {
  const [layer, setLayer] = useUiPref<Layer>('stats.bodyLayer', 'trained')
  const [selected, setSelected] = useState<MuscleId | null>(null)
  const recovery = useMuscleRecovery()

  const sets = stats.muscleSets
  const most = MUSCLE_IDS.reduce((max, id) => Math.max(max, sets[id]), 0)
  const trained: MuscleIntensity = {}
  for (const id of MUSCLE_IDS) if (sets[id] > 0) trained[id] = sets[id] / most

  // Freshness mostly sits between a half and one. Stretch that range so a recovering muscle is plainly darker.
  const fresh: MuscleIntensity = {}
  if (recovery) for (const id of MUSCLE_IDS) fresh[id] = Math.max(0, (recovery[id].freshness - 0.3) / 0.7) ** 1.6
  const recovering = recovery
    ? MUSCLE_IDS.filter((id) => recovery[id].status !== 'fresh')
        .sort((a, b) => recovery[a].freshness - recovery[b].freshness)
        .slice(0, 4)
    : []

  const isTrained = layer === 'trained'

  return (
    <Card padding="lg" data-block="body" data-layer={layer}>
      <CardEyebrow
        trailing={<SegmentedControl label="Body map shows" size="sm" value={layer} onChange={setLayer} options={LAYERS} />}
      >
        {isTrained ? `Sets · ${periodCode(stats.window)}` : 'Freshness · now'}
      </CardEyebrow>

      <BodyMap
        className="mt-4"
        label={isTrained ? 'Sets per muscle in this period' : 'How recovered each muscle is right now'}
        intensity={isTrained ? trained : fresh}
        tone={isTrained ? 'accent' : 'cyan'}
        selected={selected}
        onSelect={setSelected}
        height={264}
        formatValue={(_, muscle) => {
          if (isTrained) return `${formatNumber(sets[muscle], { maxDecimals: 1 })} sets`
          const state = recovery?.[muscle]
          if (!state) return ''
          const percent = `${formatNumber(state.freshness * 100)}% fresh`
          return state.hoursToFresh > 0 ? `${percent} · ready in ${formatHoursAhead(state.hoursToFresh)}` : percent
        }}
      />

      {selected ? (
        <div className="mt-2 flex justify-center">
          <Button asChild size="sm" variant="ghost" trailing={<ChevronRight className="size-4 text-fg-3" />}>
            <Link to={`/stats/muscles?muscle=${selected}`}>{MUSCLES[selected].name} in detail</Link>
          </Button>
        </div>
      ) : null}

      {!isTrained && recovery ? (
        <p className="mt-3 text-center text-xs text-fg-2" data-recovering={recovering.length}>
          {recovering.length > 0 ? (
            <>
              <span className="tick mr-2">Recovering</span>
              {recovering.map((id) => `${MUSCLES[id].name} ${formatNumber(recovery[id].freshness * 100)}%`).join(' · ')}
            </>
          ) : (
            'Every muscle is fresh.'
          )}
        </p>
      ) : null}

      <p className="mt-3 border-t border-line pt-3 text-pretty text-xs text-fg-2">
        {isTrained
          ? empty
            ? 'Muscles light up by the sets they get. Tap one to read its number.'
            : 'Brighter means more sets in the period. Tap a muscle to read its number.'
          : 'An estimate from your recent sets and how long ago they were: lit is ready, dark is still recovering. A planning aid, not a measurement.'}
      </p>
    </Card>
  )
}
