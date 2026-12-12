/**
 * Left-right balance of a limb pair: a level with a marker that leans toward
 * the stronger side. The band in the middle is "even" (within 3%); the track
 * ends at a 10% difference. Sides are laid out as the figure above it shows
 * them, facing you: the body's right is on the left.
 */
import type { UnitPrefs } from '@/data/types'
import type { Symmetry } from '@/domain/bodycomp'
import { StatusPill } from '@/ui'
import { formatNumber } from '@/ui/format'
import { formatFieldWithUnit } from '../scan/fields'

const FIELD = { unit: 'kg', decimals: 2 } as const
/** Difference at which the marker reaches the end of the track. */
const FULL_SCALE = 0.1
/** Under this the sides count as even (the domain's own threshold). */
const EVEN = 0.03

export function BalanceRow({ label, symmetry, units }: { label: string; symmetry: Symmetry; units: Pick<UnitPrefs, 'weight' | 'length'> }) {
  const { leftKg, rightKg, imbalance, dominant } = symmetry
  const lean = Math.min(1, imbalance / FULL_SCALE)
  // Right-dominant leans to the screen's left, where the right side is drawn.
  const position = 50 + (dominant === 'right' ? -1 : dominant === 'left' ? 1 : rightKg >= leftKg ? -1 : 1) * lean * 50
  const percent = formatNumber(imbalance * 100, { maxDecimals: 1 })
  const summary = dominant === 'even' ? `even, ${percent}% apart` : `${dominant} side ${percent}% ahead`

  return (
    <div role="img" aria-label={`${label}: right ${formatFieldWithUnit(FIELD, rightKg, units)}, left ${formatFieldWithUnit(FIELD, leftKg, units)}, ${summary}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="tick">{label}</span>
        <StatusPill size="sm" tone={dominant === 'even' ? 'mint' : 'amber'}>
          {dominant === 'even' ? 'Even' : `${dominant} +${percent}%`}
        </StatusPill>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <span className="w-16 shrink-0 text-xs text-fg-2 tabular-nums">
          <span className="tick mr-1">R</span>
          {formatFieldWithUnit(FIELD, rightKg, units)}
        </span>
        <div className="relative h-5 min-w-0 flex-1">
          <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-line-strong" />
          {/* The even band. */}
          <div
            className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-mint/25"
            style={{ left: `${50 - (EVEN / FULL_SCALE) * 50}%`, right: `${50 - (EVEN / FULL_SCALE) * 50}%` }}
          />
          <div className="absolute top-1/2 left-1/2 h-2.5 w-px -translate-1/2 bg-fg-3" />
          <span
            className="absolute top-1/2 size-3.5 -translate-1/2 rounded-full border-[3px] border-surface-1 bg-fg transition-[left] duration-(--dur-draw) ease-emph"
            style={{ left: `${Math.min(97, Math.max(3, position))}%` }}
          />
        </div>
        <span className="w-16 shrink-0 text-right text-xs text-fg-2 tabular-nums">
          {formatFieldWithUnit(FIELD, leftKg, units)}
          <span className="tick ml-1">L</span>
        </span>
      </div>
    </div>
  )
}
