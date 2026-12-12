import { MUSCLE_GROUPS } from '@/data/types'
import type { GroupBalance } from '@/domain/volume'
import { formatPercent } from '@/ui'

export interface GroupBarsProps {
  /** Each muscle group's share of the sets (`groupBalance()`). */
  balance: readonly GroupBalance[]
  /** The stretch before, drawn as a tick on each row. */
  before?: readonly GroupBalance[]
  /** Names of the two stretches, for the key: `December`, `November`. */
  label: string
  beforeLabel?: string
  /**
   * Colour of the largest bar. `accent` (default) where the bars are the point
   * of the screen; `neutral` where something else already carries the lime.
   */
  lead?: 'accent' | 'neutral'
}

/**
 * How the sets were shared between the muscle groups, as ranked bars, largest
 * first, each with a tick where the stretch before stood. Shares rather than
 * counts: a set works several muscles, so sets per group would add up to more
 * than the sets that were done. Bars on one baseline compare more exactly
 * than a radar when the question is "how much", and every share is printed.
 */
export function GroupBars({ balance, before, label, beforeLabel, lead = 'accent' }: GroupBarsProps) {
  const rows = balance
    .map((group) => ({ id: group.group, share: group.share, before: before?.find((b) => b.group === group.group)?.share }))
    .sort((a, b) => b.share - a.share)
  const top = Math.max(0.01, ...rows.map((r) => Math.max(r.share, r.before ?? 0)))
  const at = (share: number) => `${(share / top) * 100}%`
  const leadColor = lead === 'accent' ? 'var(--color-accent)' : 'var(--color-fg)'

  return (
    <div data-block="group-bars">
      <ul className="flex flex-col gap-1">
        {rows.map((row, i) => (
          <li
            key={row.id}
            className="flex h-8 items-center gap-3"
            data-group={row.id}
            data-value={row.share}
            aria-label={`${MUSCLE_GROUPS[row.id].name}: ${formatPercent(row.share * 100)} of sets${row.before !== undefined ? `, ${formatPercent(row.before * 100)} before` : ''}`}
          >
            <span className="w-[76px] shrink-0 truncate text-sm text-fg-2">{MUSCLE_GROUPS[row.id].name}</span>
            <span className="relative h-full min-w-0 flex-1" aria-hidden>
              <span
                className="absolute top-1/2 left-0 h-2 origin-left -translate-y-1/2 animate-grow-x rounded-r-[4px] transition-[width] duration-(--dur-spring) ease-spring"
                style={{
                  width: at(row.share),
                  background: i === 0 ? leadColor : 'rgb(255 255 255 / 0.2)',
                  animationDelay: `${i * 24}ms`,
                }}
              />
              {row.before !== undefined && row.before > 0 ? (
                <span
                  className="absolute top-1/2 h-4 w-0.5 -translate-1/2 rounded-full bg-fg-2 ring-2 ring-surface-1 transition-[left] duration-(--dur-spring) ease-spring"
                  style={{ left: at(row.before) }}
                />
              ) : null}
            </span>
            <span data-col="group-share" className="w-11 shrink-0 text-right font-mono text-xs font-medium text-fg tabular-nums">
              {formatPercent(row.share * 100)}
            </span>
          </li>
        ))}
      </ul>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5" aria-hidden>
        <li className="flex items-center gap-1.5">
          <span className="h-1.5 w-3 rounded-[2px] bg-white/25" />
          <span className="tick">{label} · share of sets</span>
        </li>
        {before && beforeLabel ? (
          <li className="flex items-center gap-1.5">
            <span className="h-3 w-0.5 rounded-full bg-fg-2" />
            <span className="tick">{beforeLabel}</span>
          </li>
        ) : null}
      </ul>
    </div>
  )
}
