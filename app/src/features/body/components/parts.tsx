/**
 * Small pieces the body screens share: the source badge of a scan, the status
 * pill of a value, a labelled figure, a signed change, a split bar.
 */
import type { ReactNode } from 'react'
import { SCAN_SOURCE_LABELS, type ScanSource } from '@/data/types'
import { cn, StatusPill } from '@/ui'
import { formatNumber } from '@/ui/format'
import { flagTone, METHOD_MARK } from '../scan/derive'
import { SCAN_FLAG_LABELS, scanMethod, type ScanFlag, type ScanMethod } from '../scan/model'

/**
 * The mark of a method: a dot for impedance, a ring for DEXA. `lead` draws it
 * in lime, for the method a chart highlights; otherwise it is neutral.
 */
export function MethodMark({ method, lead = false, className }: { method: ScanMethod; lead?: boolean; className?: string }) {
  const ring = METHOD_MARK[method] === 'ring'
  return (
    <span
      aria-hidden
      className={cn(
        'box-border block size-[7px] shrink-0 rounded-full',
        ring ? cn('border-[1.5px]', lead ? 'border-accent' : 'border-fg-2') : lead ? 'bg-accent' : 'bg-fg-2',
        className,
      )}
    />
  )
}

/** Where a scan came from: the mark of its method, then the name in mono caps. */
export function SourceBadge({ source, className }: { source: ScanSource; className?: string }) {
  return (
    <span className={cn('tick inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap', className)}>
      <MethodMark method={scanMethod(source)} />
      {SCAN_SOURCE_LABELS[source]}
    </span>
  )
}

/**
 * The unit of a figure inside a mono caption (`tick`, `eyebrow`). Captions are
 * upper-cased and a unit never is: it is set in the `unit` face at the
 * caption's own size, with the caption's upper-casing switched off (the `unit`
 * class does not upper-case, but it would inherit it from the caption).
 */
export function CaptionUnit({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('unit text-[length:inherit] leading-[inherit] normal-case', className)}>{children}</span>
}

/** The status of a value against its range. The word always says it; the colour only supports it. */
export function FlagPill({ flag, better, className }: { flag: ScanFlag; better?: 'higher' | 'lower'; className?: string }) {
  return (
    <StatusPill tone={flagTone(flag, better)} size="sm" className={className}>
      {SCAN_FLAG_LABELS[flag]}
    </StatusPill>
  )
}

/**
 * A showpiece number in the dot-matrix face. The face has digits only, so the
 * decimal point is drawn here as one cell of the matrix, sitting on the
 * baseline row.
 */
export function DotNumber({ value, decimals = 1, className }: { value: number | undefined; decimals?: number; className?: string }) {
  if (value === undefined || !Number.isFinite(value)) return <span className={cn('dot leading-none', className)}>–</span>
  const [whole, fraction] = value.toFixed(decimals).split('.')
  return (
    <span className={cn('dot inline-flex items-baseline leading-none', className)} aria-label={value.toFixed(decimals)}>
      <span aria-hidden>{whole}</span>
      {fraction ? (
        <>
          <span aria-hidden className="mx-[0.07em] inline-block size-[0.085em] bg-current" />
          <span aria-hidden>{fraction}</span>
        </>
      ) : null}
    </span>
  )
}

/** A figure with its label above: the quiet version of `Stat`, for dense grids. */
export function Fact({ label, value, unit, sub, className }: { label: ReactNode; value: ReactNode; unit?: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <div className="tick truncate">{label}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="display text-2xl leading-none text-fg">{value}</span>
        {unit ? <span className="unit">{unit}</span> : null}
      </div>
      {sub ? <div className="mt-1 line-clamp-2 text-xs text-fg-2">{sub}</div> : null}
    </div>
  )
}

/**
 * A signed change as text with its colour: mint when it went the good way,
 * coral when it did not, plain when direction means nothing here.
 */
export function Change({
  value,
  unit = '',
  decimals = 1,
  better,
  className,
}: {
  value: number | undefined
  unit?: string
  decimals?: number
  better?: 'higher' | 'lower'
  className?: string
}) {
  if (value === undefined) return <span className={cn('text-fg-3', className)}>–</span>
  const rounded = Number(value.toFixed(decimals))
  const tone = rounded === 0 || !better ? 'text-fg-2' : rounded > 0 === (better === 'higher') ? 'text-mint' : 'text-coral'
  return (
    <span className={cn('font-medium tabular-nums', tone, className)}>
      {formatNumber(rounded, { decimals, sign: true })}
      {unit}
    </span>
  )
}

/** Thin proportional bar: one whole split into parts, read beside its figures. */
export function SplitBar({ parts, className, label }: { parts: { key: string; value: number; color: string }[]; className?: string; label: string }) {
  const total = parts.reduce((sum, part) => sum + Math.max(0, part.value), 0)
  return (
    <div role="img" aria-label={label} className={cn('flex h-2 w-full gap-0.5', className)}>
      {parts.map((part) =>
        part.value > 0 ? (
          <span
            key={part.key}
            className="h-full min-w-1 origin-left animate-grow-x rounded-full"
            style={{ flexGrow: total > 0 ? part.value / total : 0, flexBasis: 0, background: part.color }}
          />
        ) : null,
      )}
    </div>
  )
}
