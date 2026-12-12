import { Plus } from 'lucide-react'
import { Link } from 'react-router'
import type { BodyScan, Day, NutritionGoal, Settings } from '@/data/types'
import { SCAN_SOURCE_LABELS } from '@/data/types'
import { scanCore, type ScanDelta } from '@/domain/bodycomp'
import { diffDays } from '@/domain/dates'
import type { WeightTrend } from '@/domain/trend'
import { Card } from '@/ui/Card'
import { Sparkline } from '@/ui/charts'
import { convertWeight, formatDate, formatNumber, formatWeight, MINUS, type WeightUnit } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { Num } from '@/ui/Num'
import { Delta } from '@/ui/Stat'
import { CardHead, CardLink, cardPress, CardSkeleton } from './parts'

/** Days of the trend the sparkline draws. */
const SPARK_DAYS = 30

export interface BodyCardProps {
  weight: WeightTrend | undefined
  scan: { latest: BodyScan; previous?: BodyScan; delta?: ScanDelta } | null | undefined
  /** Goal of the nutrition targets in force: decides which way of the weight trend is the good one. */
  goal: NutritionGoal | undefined
  today: Day
  settings: Settings
  /** Opens the weight keypad. */
  onLogWeight: () => void
}

/** Which direction of body weight the goal is after. */
function goodDirection(goal: NutritionGoal | undefined): 'up' | 'down' | 'neutral' {
  if (goal === 'cut') return 'down'
  if (goal === 'bulk' || goal === 'lean_bulk') return 'up'
  return 'neutral'
}

/**
 * The body at a glance: the weight trend with its weekly rate, and what the
 * latest scan changed against the one before.
 */
export function BodyCard({ weight, scan, goal, today, settings, onLogWeight }: BodyCardProps) {
  if (!weight || scan === undefined) return <CardSkeleton height={196} label="Loading body data" />
  const unit = settings.units.weight
  const hasWeight = weight.latestKg !== undefined
  const spark = weight.points.slice(-SPARK_DAYS).map((p) => p.trend)
  const lastDay = weight.points[weight.points.length - 1]?.day
  const age = lastDay ? diffDays(lastDay, today) : 0

  return (
    <Card padding="lg" className={cardPress}>
      <CardLink to="/body" label="Open body" />
      <CardHead eyebrow="Body" action="Body" />

      <div className="mt-4 flex items-end gap-4">
        <div className="min-w-0 flex-1">
          <div className="tick">{hasWeight ? `Weight · ${age === 0 ? 'today' : age === 1 ? 'yesterday' : formatDate(lastDay, 'short')}` : 'Weight'}</div>
          {hasWeight ? (
            <>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <Num value={convertWeight(weight.latestKg as number, unit)} decimals={1} className="display text-3xl leading-none text-fg" />
                <span className="unit">{unit}</span>
              </div>
              {weight.ratePerWeekKg !== undefined && weight.points.length >= 3 ? (
                <Delta
                  value={Number(convertWeight(weight.ratePerWeekKg, unit).toFixed(2))}
                  unit={` ${unit}`}
                  label="per week"
                  good={goodDirection(goal)}
                  decimals={unit === 'kg' ? 2 : 1}
                  className="mt-2"
                />
              ) : (
                <p className="mt-2 text-xs text-fg-2">A few more weigh-ins and the trend appears.</p>
              )}
            </>
          ) : (
            <>
              <p className="mt-1.5 text-pretty text-sm text-fg-2">Log a weigh-in to start the trend line.</p>
              <button
                type="button"
                onClick={() => {
                  haptics.tap()
                  onLogWeight()
                }}
                className="press hl relative z-10 mt-3 inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-surface-3 pr-4 pl-3 text-sm font-semibold text-fg active:bg-surface-4"
              >
                <Plus aria-hidden className="size-4" />
                Log weight
              </button>
            </>
          )}
        </div>
        {spark.length >= 2 ? (
          <Sparkline
            data={spark}
            width={132}
            height={52}
            area
            label={`Weight trend over the last ${spark.length} weigh-ins`}
            className="mb-0.5"
          />
        ) : null}
      </div>

      <div className="mt-4 border-t border-line pt-3.5">
        {scan ? (
          <ScanLine latest={scan.latest} previous={scan.previous} delta={scan.delta} unit={unit} />
        ) : (
          <p className="flex items-center justify-between gap-3 text-sm text-fg-2">
            <span className="min-w-0">No body scan yet. Add one to follow lean mass and fat.</span>
            <Link
              to="/body/scans"
              onClick={() => haptics.tap()}
              className="hit relative z-10 shrink-0 rounded-full font-medium text-fg underline decoration-line-strong underline-offset-4"
            >
              Add scan
            </Link>
          </p>
        )}
      </div>
    </Card>
  )
}

/** A signed change as text: `+0.8 kg`, with a real minus sign. */
function signed(kg: number, unit: WeightUnit): string {
  const value = formatWeight(Math.abs(kg), unit, { maxDecimals: 1, minDecimals: 1 })
  return `${kg < 0 ? MINUS : '+'}${value}`
}

function ScanLine({
  latest,
  previous,
  delta,
  unit,
}: {
  latest: BodyScan
  previous: BodyScan | undefined
  delta: ScanDelta | undefined
  unit: WeightUnit
}) {
  const head = `Scan · ${formatDate(latest.day, 'short')} · ${SCAN_SOURCE_LABELS[latest.source]}`
  const core = scanCore(latest)

  // A first scan has nothing to be compared with: show where things stand instead.
  if (!delta || delta.kind === 'unknown') {
    return (
      <>
        <div className="tick truncate">{head}</div>
        <p className="mt-1.5 text-sm text-fg">
          {[
            core.leanKg !== undefined ? `Lean ${formatWeight(core.leanKg, unit, { maxDecimals: 1 })}` : undefined,
            core.bodyFatPct !== undefined ? `Body fat ${formatNumber(core.bodyFatPct, { maxDecimals: 1 })}%` : undefined,
          ]
            .filter(Boolean)
            .join(' · ') || 'Stored.'}
        </p>
        <p className="mt-1 text-xs text-fg-2">The next scan will show what changed.</p>
      </>
    )
  }

  const stable = delta.kind === 'stable'
  return (
    <>
      <div className="tick truncate">
        {head}
        {previous ? ` · since ${formatDate(previous.day, 'short')}` : ''}
      </div>
      <dl className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
        {delta.leanKg !== undefined ? <ScanFigure label="Lean" value={signed(delta.leanKg, unit)} good={delta.leanKg > 0.3} bad={delta.leanKg < -0.3} /> : null}
        {delta.fatKg !== undefined ? <ScanFigure label="Fat" value={signed(delta.fatKg, unit)} good={delta.fatKg < -0.3} bad={delta.fatKg > 0.3} /> : null}
        {delta.bodyFatPct !== undefined ? (
          <ScanFigure
            label="Body fat"
            value={`${delta.bodyFatPct < 0 ? MINUS : '+'}${formatNumber(Math.abs(delta.bodyFatPct), { decimals: 1 })} pt`}
            good={delta.bodyFatPct < -0.25}
            bad={delta.bodyFatPct > 0.25}
          />
        ) : null}
      </dl>
      {stable ? <p className="mt-1.5 text-xs text-fg-2">Within scan-to-scan noise: about where it was.</p> : null}
    </>
  )
}

function ScanFigure({ label, value, good, bad }: { label: string; value: string; good: boolean; bad: boolean }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-xs text-fg-2">{label}</dt>
      <dd className={`font-mono text-sm font-medium ${good ? 'text-mint' : bad ? 'text-coral' : 'text-fg'}`}>{value}</dd>
    </div>
  )
}
