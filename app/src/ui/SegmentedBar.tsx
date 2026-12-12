import { formatNumber } from './format'
import { toneVar, type Tone } from './tone'

/** `neutral` means "the rest": remaining, not done. It is drawn muted, not light. */
function fill(tone: Tone | undefined): string {
  return tone === 'neutral' ? 'rgb(255 255 255 / 0.16)' : toneVar[tone ?? 'accent']
}

export interface BarSegment {
  /** Name of the part: "In range". */
  label: string
  value: number
  tone?: Tone
}

export interface SegmentedBarProps {
  /** The parts of the whole, in display order. Up to about five. */
  segments: BarSegment[]
  /**
   * Number of capsules. Default: one per unit when the total is a whole
   * number up to 28; otherwise 24, shared out in proportion (40 of 47 becomes
   * 20 and 4).
   */
  count?: number
  /** Capsule height in pixels. Default 28. */
  height?: number
  /** Fade each group in from dim to full across its capsules. Default true. */
  ramp?: boolean
  /** Coloured rule and legend under the capsules. Default true. */
  legend?: boolean
  /** Accessible summary. Default is built from the segments. */
  ariaLabel?: string
  className?: string
}

/** Share `count` capsules between segments in proportion (largest remainder), at least one each. */
function allocate(values: number[], count: number): number[] {
  const total = values.reduce((sum, v) => sum + Math.max(0, v), 0)
  if (total <= 0) return values.map(() => 0)
  const exact = values.map((v) => (Math.max(0, v) / total) * count)
  const result = exact.map((e, i) => (values[i] > 0 ? Math.max(1, Math.floor(e)) : 0))
  let remaining = count - result.reduce((sum, n) => sum + n, 0)
  const order = exact.map((e, i) => ({ i, frac: e - Math.floor(e) })).sort((a, b) => b.frac - a.frac)
  for (let k = 0; remaining > 0 && order.length > 0; k = (k + 1) % order.length, remaining--) result[order[k].i] += 1
  // Too many because of the minimum of one: take back from the largest groups.
  while (remaining < 0) {
    const largest = result.indexOf(Math.max(...result))
    if (result[largest] <= 1) break
    result[largest] -= 1
    remaining += 1
  }
  return result
}

/**
 * One whole split into parts, drawn as a row of capsules: "40 of 47 in
 * range", sets done against planned, days trained this month. Read at a
 * glance; the legend carries the exact numbers.
 */
export function SegmentedBar({ segments, count, height = 28, ramp = true, legend = true, ariaLabel, className }: SegmentedBarProps) {
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0)
  const capsules = count ?? (total > 0 && total <= 28 && Number.isInteger(total) ? total : 24)
  const shares = allocate(
    segments.map((s) => s.value),
    capsules,
  )
  const summary = ariaLabel ?? segments.map((s) => `${s.label} ${formatNumber(s.value)}`).join(', ')

  // Position of each group's first capsule in the whole row, for the stagger.
  const offsets = shares.map((_, s) => shares.slice(0, s).reduce((sum, n) => sum + n, 0))

  return (
    <div className={className}>
      <div role="img" aria-label={summary} className="flex w-full gap-[3px]" style={{ height }}>
        {segments.flatMap((segment, s) =>
          Array.from({ length: shares[s] }, (_, i) => {
            const n = shares[s]
            const strength = !ramp || n === 1 ? 1 : 0.34 + (0.66 * i) / (n - 1)
            const delay = (offsets[s] + i) * 14
            return (
              <span
                key={`${s}-${i}`}
                className="min-w-0 flex-1 origin-bottom animate-grow-y rounded-[4px]"
                style={{
                  background: fill(segment.tone),
                  opacity: strength,
                  animationDelay: `${delay}ms`,
                }}
              />
            )
          }),
        )}
      </div>

      {legend ? (
        <>
          <div aria-hidden className="mt-2.5 flex w-full gap-[3px]">
            {segments.map((segment, s) =>
              shares[s] > 0 ? (
                <span
                  key={segment.label}
                  className="h-0.5 rounded-full"
                  style={{ flexGrow: shares[s], flexBasis: 0, background: fill(segment.tone) }}
                />
              ) : null,
            )}
          </div>
          <ul aria-hidden className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5">
            {segments.map((segment) => (
              <li key={segment.label} className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full" style={{ background: segment.tone === 'neutral' ? 'var(--color-fg-3)' : fill(segment.tone) }} />
                <span className="tick">{segment.label}</span>
                <span className="font-mono text-micro font-medium text-fg">{formatNumber(segment.value)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  )
}
