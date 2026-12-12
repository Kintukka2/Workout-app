import { BicepsFlexed } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useMuscleRecovery } from '@/data/hooks'
import { MUSCLE_GROUP_IDS, MUSCLE_GROUPS, MUSCLE_IDS, MUSCLES, type MuscleId } from '@/data/types'
import { addDays, dayStart } from '@/domain/dates'
import { muscleContributors, muscleTrend, STATS_PERIOD_LABELS, type StatsBucket } from '@/domain/trainingStats'
import { WEEKLY_SET_TARGET } from '@/domain/volume'
import { useUiPref } from '@/state'
import {
  Card,
  EmptyState,
  formatCount,
  formatDate,
  formatDayRange,
  formatNumber,
  List,
  ListRow,
  Screen,
  SectionHeader,
  SegmentedControl,
  StatusPill,
} from '@/ui'
import { BodyMap, type MuscleIntensity } from '@/ui/body'
import { LineChart } from '@/ui/charts'
import { GroupBars } from './blocks/GroupBars'
import { BAND_NOTE } from './blocks/MuscleBlocks'
import { usePeriodStats, useStatsData, useStatsPeriod } from './data'
import { BandLegend, BlockHint, CardEyebrow, Kpi, MuscleBandRows, PeriodSwitch, StatsSkeleton } from './parts'
import { bandScaleMax, formatHoursAhead, formatSets, periodCode, VOLUME_STATUS_TEXT } from './text'

const isMuscle = (value: unknown): value is MuscleId => typeof value === 'string' && (MUSCLE_IDS as readonly string[]).includes(value)

const { min: BAND_MIN, max: BAND_MAX } = WEEKLY_SET_TARGET

type Layer = 'trained' | 'freshness'

const LAYERS = [
  { value: 'trained', label: 'Trained' },
  { value: 'freshness', label: 'Freshness' },
] as const

/**
 * `/stats/muscles`: one muscle at a time, then all of them. Pick a muscle on
 * the body map or in the list. The map has two layers: "Trained" lights each
 * muscle by its weekly sets, "Freshness" shows the recovery model right now.
 */
export function Component() {
  const data = useStatsData()
  const [period, setPeriod] = useStatsPeriod()
  const stats = usePeriodStats(data, period)
  const recovery = useMuscleRecovery()
  const [params] = useSearchParams()
  const [remembered, remember] = useUiPref<MuscleId | null>('stats.muscle', null)
  const [layer, setLayer] = useUiPref<Layer>('stats.bodyLayer', 'trained')
  const fromLink = params.get('muscle')
  const [picked, setPicked] = useState<MuscleId | null>(isMuscle(fromLink) ? fromLink : isMuscle(remembered) ? remembered : null)
  const detailRef = useRef<HTMLDivElement>(null)

  const { workouts, index, today, firstDay } = data
  const { window, muscles } = stats

  // Until one is picked, lead with the muscle that got the most sets.
  const mostTrained = muscles.reduce((best, m) => (m.sets > best.sets ? m : best), muscles[0])
  const selected: MuscleId = picked ?? (mostTrained.sets > 0 ? mostTrained.muscle : 'chest')
  const row = muscles.find((m) => m.muscle === selected) ?? mostTrained
  const status = VOLUME_STATUS_TEXT[row.status]

  const select = (muscle: MuscleId | null, scroll = false) => {
    if (!muscle) return
    setPicked(muscle)
    remember(muscle)
    if (scroll) detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // Weekly trend: at least twelve weeks, the whole period when it is longer, a year at most.
  const trend = useMemo(() => {
    const weeks = Math.min(52, Math.max(12, Math.ceil(window.days / 7)))
    const buckets: StatsBucket[] = []
    for (let i = weeks - 1; i >= 0; i--) {
      const to = addDays(today, -7 * i)
      buckets.push({ from: addDays(to, -6), to })
    }
    const sets = muscleTrend(workouts, index, selected, buckets)
    return buckets.map((bucket, i) => ({
      x: dayStart(bucket.from),
      // Weeks before the first workout are not zero weeks; they are no data.
      y: firstDay === undefined || bucket.to < firstDay ? null : sets[i],
      bucket,
    }))
  }, [workouts, index, selected, today, firstDay, window.days])

  const { current } = stats
  const contributors = useMemo(() => muscleContributors(current, index, selected), [current, index, selected])

  const max = bandScaleMax(muscles)
  const strongest = muscles.reduce((top, m) => Math.max(top, m.weeklySets), 0)
  const trained: MuscleIntensity = {}
  for (const m of muscles) if (m.weeklySets > 0) trained[m.muscle] = m.weeklySets / strongest

  // Freshness mostly sits between a half and one. Stretch that range so a recovering muscle is plainly darker.
  const freshness: MuscleIntensity = {}
  if (recovery) for (const id of MUSCLE_IDS) freshness[id] = Math.max(0, (recovery[id].freshness - 0.3) / 0.7) ** 1.6
  const recovering = recovery
    ? MUSCLE_IDS.filter((id) => recovery[id].status !== 'fresh')
        .sort((a, b) => recovery[a].freshness - recovery[b].freshness)
        .slice(0, 4)
    : []
  const isTrained = layer === 'trained'

  const fresh = recovery?.[selected]
  const gap =
    row.status === 'low'
      ? `${formatSets(BAND_MIN - row.weeklySets)} sets a week short of the band of ${BAND_MIN} to ${BAND_MAX}.`
      : row.status === 'high'
        ? `${formatSets(row.weeklySets - BAND_MAX)} sets a week over the band of ${BAND_MIN} to ${BAND_MAX}.`
        : row.status === 'in_range'
          ? `Inside the band of ${BAND_MIN} to ${BAND_MAX} sets a week.`
          : `No sets in this period. The band starts at ${BAND_MIN} a week.`

  const empty = data.ready && workouts.length === 0
  const name = STATS_PERIOD_LABELS[window.period].name

  return (
    <Screen
      title="Muscles"
      eyebrow={formatDayRange(window.range.from, window.range.to)}
      back="/stats"
      subheader={<PeriodSwitch value={period} onChange={setPeriod} />}
    >
      {!data.ready ? (
        <StatsSkeleton blocks={3} />
      ) : empty ? (
        <EmptyState
          size="page"
          icon={<BicepsFlexed />}
          title="No sets to map yet"
          body={`After your first workout, pick a muscle here to see its weekly sets, the exercises behind them and where it sits against the band of ${BAND_MIN} to ${BAND_MAX}.`}
        />
      ) : (
        <div className="stagger flex flex-col gap-6 pt-2" data-screen="muscles" data-period={period} data-selected={selected}>
          <Card padding="lg" data-block="muscle-map" data-layer={layer}>
            <CardEyebrow trailing={<SegmentedControl label="Body map shows" size="sm" value={layer} onChange={setLayer} options={LAYERS} />}>
              {isTrained ? `Sets per week · ${periodCode(window)}` : 'Freshness · now'}
            </CardEyebrow>
            <BodyMap
              className="mt-3"
              label={isTrained ? 'Weekly sets per muscle. Tap a muscle to select it.' : 'How recovered each muscle is right now. Tap a muscle to select it.'}
              intensity={isTrained ? trained : freshness}
              tone={isTrained ? 'accent' : 'cyan'}
              selected={selected}
              onSelect={(muscle) => select(muscle)}
              height={248}
              formatValue={(_, muscle) => {
                if (isTrained) return `${formatSets(muscles.find((m) => m.muscle === muscle)?.weeklySets ?? 0)} sets a week`
                const state = recovery?.[muscle]
                if (!state) return ''
                const percent = `${formatNumber(state.freshness * 100)}% fresh`
                return state.hoursToFresh > 0 ? `${percent} · ready in ${formatHoursAhead(state.hoursToFresh)}` : percent
              }}
            />
            {!isTrained && recovery ? (
              <>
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
                <p className="mt-3 border-t border-line pt-3 text-pretty text-xs text-fg-2">
                  An estimate from your recent sets and how long ago they were: lit is ready, dark is still recovering. A planning aid, not a
                  measurement.
                </p>
              </>
            ) : null}
          </Card>

          <section ref={detailRef} className="scroll-mt-3">
            <Card padding="lg" data-block="muscle-detail" data-muscle={selected} data-status={row.status}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="eyebrow">{MUSCLE_GROUPS[MUSCLES[selected].group].name}</div>
                  <h2 className="heading mt-1 truncate text-2xl">{MUSCLES[selected].name}</h2>
                </div>
                <StatusPill tone={status.tone} className="mt-0.5">
                  {status.label}
                </StatusPill>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <Kpi name="muscle-weekly" raw={row.weeklySets} label="Per week" value={row.weeklySets} unit="sets" decimals={1} size="md" />
                <Kpi name="muscle-total" raw={row.sets} label={`Total · ${periodCode(window)}`} value={row.sets} unit="sets" decimals={1} size="md" />
              </div>
              <p className="mt-3 text-pretty text-sm text-fg-2">{gap}</p>

              {/* Off-white: the body above is the lime of this screen; here the band carries the meaning. */}
              <LineChart
                className="mt-2"
                label={`${MUSCLES[selected].name}: sets per week against the target band`}
                data={trend}
                tone="neutral"
                height={188}
                unit="sets"
                curve="linear"
                points={trend.length <= 16}
                yDomain={[0, Math.max(24, Math.ceil((Math.max(...trend.map((p) => p.y ?? 0)) * 1.15) / 4) * 4)]}
                band={{ from: BAND_MIN, to: BAND_MAX, label: 'Target', tone: 'mint' }}
                formatX={(x) => formatDate(x, 'short')}
                formatY={(y) => formatNumber(y, { maxDecimals: 1 })}
              />

              {fresh ? (
                <p className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-xs text-fg-2">
                  <span aria-hidden className="size-2 shrink-0 rounded-full bg-cyan" />
                  <span>
                    <span className="font-medium text-fg">{formatNumber(fresh.freshness * 100)}% fresh</span> right now
                    {fresh.hoursToFresh > 0 ? `, ready in about ${formatHoursAhead(fresh.hoursToFresh)}` : ''}. An estimate.
                  </span>
                </p>
              ) : null}
            </Card>
          </section>

          <section>
            <SectionHeader eyebrow={`What trained it · ${periodCode(window)}`} trailing={<span className="tick">Sets credited</span>} />
            {contributors.length === 0 ? (
              <Card data-block="muscle-contributors">
                <BlockHint icon={<BicepsFlexed />}>No exercise in this period worked the {MUSCLES[selected].name.toLowerCase()}.</BlockHint>
              </Card>
            ) : (
              <List data-block="muscle-contributors">
                {contributors.map((c) => (
                  <ListRow
                    key={c.exerciseId}
                    to={`/stats/exercise/${c.exerciseId}`}
                    title={index.get(c.exerciseId)?.name ?? 'Unknown exercise'}
                    subtitle={`${c.role === 'primary' ? 'Prime mover' : 'Helper, counts half'} · ${formatCount(c.workingSets, 'set')} in ${formatCount(c.sessions, 'workout')}`}
                    trailing={
                      <span data-col="credited" className="font-mono text-xs font-medium text-fg tabular-nums" data-credited={c.sets}>
                        {formatSets(c.sets)}
                      </span>
                    }
                  />
                ))}
              </List>
            )}
          </section>

          <section>
            <SectionHeader eyebrow={`All muscles · sets per week · ${periodCode(window)}`} />
            <Card data-block="muscle-list" className="flex flex-col gap-5">
              <BandLegend muscles={muscles} />
              {MUSCLE_GROUP_IDS.map((group, i) => {
                const members = muscles.filter((m) => MUSCLES[m.muscle].group === group)
                const inBand = members.filter((m) => m.status === 'in_range').length
                return (
                  <div key={group}>
                    <div className="mb-1 flex items-baseline justify-between">
                      <span className="eyebrow text-fg">{MUSCLE_GROUPS[group].name}</span>
                      <span className="tick" data-group={group} data-value={inBand}>
                        {formatNumber(inBand)} of {formatNumber(members.length)} in band
                      </span>
                    </div>
                    <MuscleBandRows
                      muscles={members}
                      max={max}
                      selected={selected}
                      onSelect={(muscle) => select(muscle, true)}
                      rowHeight={48}
                      scale={i === 0}
                    />
                  </div>
                )
              })}
              <p className="border-t border-line pt-3 text-pretty text-xs text-fg-2">{BAND_NOTE}</p>
            </Card>
          </section>

          <section>
            <SectionHeader eyebrow={`Balance · ${periodCode(window)}`} />
            <Card data-block="balance">
              <GroupBars
                balance={stats.balance}
                before={stats.previousBalance}
                label={window.period === 'all' ? 'All time' : `Last ${name}`}
                beforeLabel={`${name} before`}
                lead="neutral"
              />
            </Card>
          </section>
        </div>
      )}
    </Screen>
  )
}
