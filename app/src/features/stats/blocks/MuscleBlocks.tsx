import { Radar, Rows3 } from 'lucide-react'
import { Link } from 'react-router'
import { MUSCLE_GROUP_IDS, MUSCLE_GROUPS, MUSCLES } from '@/data/types'
import { STATS_PERIOD_LABELS } from '@/domain/trainingStats'
import { WEEKLY_SET_TARGET } from '@/domain/volume'
import { Card, formatNumber, haptics } from '@/ui'
import { RadarChart } from '@/ui/charts'
import type { PeriodStats } from '../data'
import { BandLegend, BlockHint, CardEyebrow, MuscleBandRows } from '../parts'

const BAND_NOTE = `The band is ${WEEKLY_SET_TARGET.min} to ${WEEKLY_SET_TARGET.max} hard sets a week per muscle, a rule of thumb. A set counts 1 for a prime mover and 0.5 for a helper.`

/**
 * Weekly sets per muscle against the target band, largest first. The whole
 * card opens the muscles screen.
 */
export function MuscleBandCard({ stats, empty }: { stats: PeriodStats; empty: boolean }) {
  const trained = stats.muscles.filter((m) => m.sets > 0).sort((a, b) => b.weeklySets - a.weeklySets)
  const untrained = stats.muscles.filter((m) => m.sets === 0)

  if (trained.length === 0) {
    return (
      <Card data-block="muscle-band">
        <CardEyebrow>Sets per week</CardEyebrow>
        <BlockHint icon={<Rows3 />} className="mt-2">
          {empty
            ? `Each muscle gets a bar for its weekly sets, drawn against a band of ${WEEKLY_SET_TARGET.min} to ${WEEKLY_SET_TARGET.max}: under it, inside it or over it at a glance.`
            : 'No sets in this period.'}
        </BlockHint>
      </Card>
    )
  }

  return (
    // A link, but without the press-and-shrink of small cards: at this size that is a lot of screen moving.
    <Card asChild className="block transition-colors duration-(--dur-base) ease-out active:bg-surface-2" data-block="muscle-band">
      <Link to="/stats/muscles" aria-label="Sets per muscle against the target band. Open muscles." onClick={() => haptics.tap()}>
        <CardEyebrow trailing={<BandLegend muscles={trained} className="justify-end" />}>Sets per week</CardEyebrow>
        <MuscleBandRows muscles={trained} className="mt-3" />
        {untrained.length > 0 ? (
          <p className="mt-3 text-xs text-fg-2">
            <span className="tick mr-2">Not trained</span>
            {untrained.map((m) => MUSCLES[m.muscle].name).join(', ')}
          </p>
        ) : null}
        <p className="mt-3 border-t border-line pt-3 text-pretty text-xs text-fg-2">{BAND_NOTE}</p>
      </Link>
    </Card>
  )
}

/**
 * Balance between the six muscle groups: each group's share of the period's
 * sets, with the period before as a dashed outline.
 */
export function BalanceCard({ stats, empty }: { stats: PeriodStats; empty: boolean }) {
  const { balance, previousBalance, window } = stats
  const hasData = balance.some((group) => group.sets > 0)
  const name = STATS_PERIOD_LABELS[window.period].name
  const percent = (groups: typeof balance) => Object.fromEntries(groups.map((g) => [g.group, Math.round(g.share * 1000) / 10]))
  // Fit the outer ring closely: the shape should use the chart.
  const largest = Math.max(...balance.map((g) => g.share), ...(previousBalance ?? []).map((g) => g.share)) * 100
  const top = Math.max(20, Math.ceil((largest * 1.04) / 10) * 10)

  return (
    <Card data-block="balance" data-balance={JSON.stringify(Object.fromEntries(balance.map((g) => [g.group, g.share])))}>
      <CardEyebrow>Share of sets by muscle group</CardEyebrow>
      {hasData ? (
        <RadarChart
          key={window.period}
          label={`Share of sets by muscle group, ${window.period === 'all' ? 'all time' : `last ${name} against the ${name} before`}`}
          height={236}
          max={top}
          axes={MUSCLE_GROUP_IDS.map((id) => ({ key: id, label: MUSCLE_GROUPS[id].name }))}
          series={[
            { id: 'now', label: window.period === 'all' ? 'All time' : `Last ${name}`, values: percent(balance) },
            ...(previousBalance ? [{ id: 'before', label: `${name} before`, values: percent(previousBalance), muted: true }] : []),
          ]}
          formatValue={(v) => `${formatNumber(v, { maxDecimals: 1 })}%`}
        />
      ) : (
        <BlockHint icon={<Radar />} className="mt-2">
          {empty
            ? 'A six-point shape of chest, back, shoulders, arms, core and legs: how your sets are shared out. A lopsided shape means lopsided training.'
            : 'No sets in this period.'}
        </BlockHint>
      )}
    </Card>
  )
}
