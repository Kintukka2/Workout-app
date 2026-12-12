/**
 * Small building blocks shared by the stats screens.
 */
import { Trophy } from 'lucide-react'
import type { ReactNode } from 'react'
import { MUSCLES, type MuscleId, type RecordType } from '@/data/types'
import { STATS_PERIOD_LABELS, STATS_PERIODS, type MuscleVolume, type StatsPeriod } from '@/domain/trainingStats'
import { WEEKLY_SET_TARGET } from '@/domain/volume'
import { cn, formatNumber, SegmentedControl, Skeleton, SkeletonGroup, Stat, StatusPill, toneVar, type StatDelta } from '@/ui'
import { bandScaleMax, RECORD_SHORT, VOLUME_STATUS_TEXT } from './text'

// ── Period ─────────────────────────────────────────────────────────────────

const PERIOD_OPTIONS = STATS_PERIODS.map((period) => ({
  value: period,
  label: STATS_PERIOD_LABELS[period].code,
  ariaLabel: STATS_PERIOD_LABELS[period].name,
}))

/** The period switch that scopes a stats screen. */
export function PeriodSwitch({ value, onChange }: { value: StatsPeriod; onChange: (period: StatsPeriod) => void }) {
  return <SegmentedControl label="Period" mono value={value} onChange={onChange} options={PERIOD_OPTIONS} />
}

// ── Numbers ────────────────────────────────────────────────────────────────

export interface KpiProps {
  /** Machine name of the number, written to `data-stat`. */
  name: string
  /** The exact value behind the rounded display, in storage units, written to `data-value`. */
  raw: number
  label: string
  value: number
  unit?: string
  decimals?: number
  delta?: StatDelta
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

/**
 * One headline number. It carries its exact value as a data attribute, so the
 * browser checks compare numbers with the domain functions instead of parsing
 * formatted text.
 */
export function Kpi({ name, raw, label, value, unit, decimals, delta, size = 'sm', className }: KpiProps) {
  return (
    <div data-stat={name} data-value={raw} className={cn('min-w-0', className)}>
      <Stat label={label} value={value} unit={unit} delta={delta} size={size} format={{ maxDecimals: decimals ?? 0 }} />
    </div>
  )
}

// ── Empty and loading ──────────────────────────────────────────────────────

/** One or two quiet sentences where a block has nothing to draw yet: what it will show. */
export function BlockHint({ icon, children, className }: { icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start gap-3 py-1', className)}>
      {icon ? <span className="mt-0.5 grid shrink-0 place-items-center text-fg-3 [&_svg]:size-[18px]">{icon}</span> : null}
      <p className="text-pretty text-sm text-fg-2">{children}</p>
    </div>
  )
}

/** First-load placeholder for a stats screen. */
export function StatsSkeleton({ blocks = 4 }: { blocks?: number }) {
  return (
    <SkeletonGroup label="Loading stats" className="flex flex-col gap-6 pt-2">
      <Skeleton className="h-44 rounded-xl" />
      {Array.from({ length: blocks - 1 }, (_, i) => (
        <div key={i}>
          <Skeleton className="mb-3 h-3 w-32" />
          <Skeleton className="h-40 rounded-lg" />
        </div>
      ))}
    </SkeletonGroup>
  )
}

// ── Records ────────────────────────────────────────────────────────────────

/** Marks a record: a trophy and the kind of record it is. */
export function RecordPill({ type, className }: { type: RecordType; className?: string }) {
  return (
    <StatusPill tone="accent" size="sm" icon={<Trophy />} className={className}>
      {RECORD_SHORT[type]}
    </StatusPill>
  )
}

// ── Muscles against the target band ────────────────────────────────────────

export interface MuscleBandRowsProps {
  /** Rows to draw, in display order. */
  muscles: readonly MuscleVolume[]
  /** Top of the scale. Default: fitted to the rows. */
  max?: number
  selected?: MuscleId | null
  /** Makes the rows buttons. */
  onSelect?: (muscle: MuscleId) => void
  /** Row height in pixels. Use at least 48 when the rows are tappable. */
  rowHeight?: number
  /** Print 0, 10 and 20 over the rows. Default true; switch it off for all but the first of several stacked lists. */
  scale?: boolean
  className?: string
}

/**
 * Weekly sets per muscle as bars on one scale, with the target band shaded
 * behind them. A bar is quiet; the dot at its end says where it stands:
 * amber under the band, mint inside, coral over.
 */
export function MuscleBandRows({ muscles, max, selected, onSelect, rowHeight = 28, scale = true, className }: MuscleBandRowsProps) {
  const top = max ?? bandScaleMax(muscles)
  const at = (value: number) => `${(Math.min(top, Math.max(0, value)) / top) * 100}%`
  const NAME = 96
  const VALUE = 44

  return (
    <div className={cn('relative', className)}>
      {/* Scale: the band and its two edges, shared by every row. */}
      <div aria-hidden className="pointer-events-none absolute inset-y-0" style={{ left: NAME, right: VALUE }}>
        <div
          className="absolute inset-y-0 rounded-[3px] border-x border-mint/25 bg-mint/[0.07]"
          style={{ left: at(WEEKLY_SET_TARGET.min), right: `calc(100% - ${at(WEEKLY_SET_TARGET.max)})` }}
        />
      </div>

      <div className={cn('relative mb-1 flex h-4 items-end', !scale && 'hidden')} aria-hidden style={{ paddingLeft: NAME, paddingRight: VALUE }}>
        <div className="relative h-full flex-1">
          <span className="tick absolute bottom-0 left-0">0</span>
          <span className="tick absolute bottom-0 -translate-x-1/2" style={{ left: at(WEEKLY_SET_TARGET.min) }}>
            {WEEKLY_SET_TARGET.min}
          </span>
          <span className="tick absolute bottom-0 -translate-x-1/2" style={{ left: at(WEEKLY_SET_TARGET.max) }}>
            {WEEKLY_SET_TARGET.max}
          </span>
        </div>
      </div>

      <ul className="relative">
        {muscles.map((row, i) => {
          const status = VOLUME_STATUS_TEXT[row.status]
          const isSelected = selected === row.muscle
          const content = (
            <>
              <span className={cn('truncate text-sm', isSelected ? 'font-medium text-fg' : 'text-fg-2')} style={{ width: NAME }}>
                {MUSCLES[row.muscle].name}
              </span>
              <span className="relative h-full min-w-0 flex-1">
                <span
                  className="absolute top-1/2 left-0 h-1.5 origin-left -translate-y-1/2 animate-grow-x rounded-r-full transition-[width] duration-(--dur-spring) ease-spring"
                  style={{
                    width: at(row.weeklySets),
                    background: isSelected ? 'var(--color-fg)' : 'rgb(255 255 255 / 0.2)',
                    animationDelay: `${Math.min(i, 12) * 24}ms`,
                  }}
                />
                {row.weeklySets > 0 ? (
                  <span
                    className="absolute top-1/2 size-2 -translate-1/2 animate-pop rounded-full ring-2 ring-surface-1 transition-[left] duration-(--dur-spring) ease-spring"
                    style={{ left: at(row.weeklySets), background: toneVar[status.tone], animationDelay: `${300 + Math.min(i, 12) * 24}ms` }}
                  />
                ) : null}
              </span>
              <span className="text-right font-mono text-xs font-medium text-fg tabular-nums" style={{ width: VALUE }}>
                {formatNumber(row.weeklySets, { maxDecimals: 1 })}
              </span>
            </>
          )
          const label = `${MUSCLES[row.muscle].name}: ${formatNumber(row.weeklySets, { maxDecimals: 1 })} sets a week, ${status.label.toLowerCase()}`
          return (
            <li key={row.muscle}>
              {onSelect ? (
                <button
                  type="button"
                  aria-label={label}
                  aria-pressed={isSelected}
                  data-muscle={row.muscle}
                  data-status={row.status}
                  data-value={row.weeklySets}
                  onClick={() => onSelect(row.muscle)}
                  className="flex w-full items-center text-left active:bg-white/5"
                  style={{ height: rowHeight }}
                >
                  {content}
                </button>
              ) : (
                <div
                  role="img"
                  aria-label={label}
                  data-muscle={row.muscle}
                  data-status={row.status}
                  data-value={row.weeklySets}
                  className="flex items-center"
                  style={{ height: rowHeight }}
                >
                  {content}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Counts of muscles by standing, with the dot colours explained: the legend of the band rows. */
export function BandLegend({ muscles, className }: { muscles: readonly MuscleVolume[]; className?: string }) {
  const count = (status: MuscleVolume['status']) => muscles.filter((m) => m.status === status).length
  const items = (['in_range', 'low', 'high'] as const).map((status) => ({ status, n: count(status), ...VOLUME_STATUS_TEXT[status] }))
  return (
    <ul className={cn('flex flex-wrap gap-x-4 gap-y-1.5', className)}>
      {items.map((item) => (
        <li key={item.status} className="flex items-center gap-1.5" data-band-count={item.status} data-value={item.n}>
          <span aria-hidden className="size-2 rounded-full" style={{ background: toneVar[item.tone] }} />
          <span className="tick">{item.label}</span>
          <span className="font-mono text-micro font-medium text-fg">{formatNumber(item.n)}</span>
        </li>
      ))}
    </ul>
  )
}

/** The mono line that heads a card, with room for a control or a key at its end. */
export function CardEyebrow({ children, trailing, className }: { children: ReactNode; trailing?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-h-7 items-center justify-between gap-3', className)}>
      <span className="eyebrow truncate">{children}</span>
      {trailing}
    </div>
  )
}

