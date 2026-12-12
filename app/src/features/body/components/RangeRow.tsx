/**
 * One result of a scan against the reference range the report printed: name,
 * value, status, and where the value sits on the range.
 */
import type { ReactNode } from 'react'
import type { UnitPrefs } from '@/data/types'
import { RangeBar, type RangeZone } from '@/ui/charts'
import { formatNumber } from '@/ui/format'
import { betterOf, flagOf, numberAt, rangeOf, readName } from '../scan/derive'
import { fieldById, toDisplay, unitText } from '../scan/fields'
import type { ScanDoc, StoredScan } from '../scan/model'
import { FlagPill } from './parts'

type Units = Pick<UnitPrefs, 'weight' | 'length'>

/** Zones of a range bar for a value with a low and a high bound, coloured by which side is welcome. */
function zonesFor(low: number | undefined, high: number | undefined, value: number, better: 'higher' | 'lower' | undefined): { zones: RangeZone[]; min: number } | undefined {
  if (low !== undefined && high !== undefined && high > low) {
    const span = high - low
    const min = Math.min(value - span * 0.08, low - span * 0.6)
    const max = Math.max(value + span * 0.08, high + span * 0.6)
    return {
      min,
      zones: [
        { to: low, label: 'Under', tone: 'amber' },
        { to: high, label: 'Optimal', tone: 'mint' },
        { to: max, label: 'High', tone: better === 'higher' ? 'mint' : better === 'lower' ? 'coral' : 'amber' },
      ],
    }
  }
  if (high !== undefined) {
    // Only a limit: fine below it, over above it.
    const min = Math.min(value * 0.95, high * 0.6)
    const max = Math.max(value * 1.05, high * 1.25)
    return { min, zones: [{ to: high, label: 'Within limit', tone: 'mint' }, { to: max, label: 'Over', tone: 'coral' }] }
  }
  return undefined
}

/** The bands of an Evolt visceral fat level, as the report explains them. */
const LEVEL_ZONES: RangeZone[] = [
  { to: 6, label: 'Optimal', tone: 'mint' },
  { to: 10, label: 'Balanced', tone: 'neutral' },
  { to: 20, label: 'Over', tone: 'coral' },
]

export function RangeRow({ scan, fieldId, units, label, extra }: { scan: ScanDoc | StoredScan; fieldId: string; units: Units; label?: string; extra?: ReactNode }) {
  const field = fieldById(fieldId)
  const stored = numberAt(scan, fieldId)
  if (!field || stored === undefined) return null
  const better = betterOf(fieldId)
  const flag = flagOf(scan, fieldId)
  const range = rangeOf(scan, fieldId)
  const show = (value: number) => toDisplay(field.unit, value, units)
  const value = show(stored)
  const unit = unitText(field.unit, units)
  const fmt = (v: number) => formatNumber(v, { maxDecimals: field.decimals })
  const name = label ?? readName(fieldId, scan.source).name

  const levels = !range && fieldId === 'visceralFatLevel' && scan.source === 'evolt'
  const scale = levels
    ? { zones: LEVEL_ZONES, min: 1 }
    : zonesFor(range?.low !== undefined ? show(range.low) : undefined, range?.high !== undefined ? show(range.high) : undefined, value, better)

  // The bar shares its width out by the size of each zone, which only works for scales wider than
  // one unit. A ratio (0.7 to 0.9) is drawn a hundred times larger and labelled with its real values.
  const span = scale ? scale.zones[scale.zones.length - 1].to - scale.min : 0
  const zoom = scale && span < 10 ? 10 ** Math.ceil(Math.log10(10 / span)) : 1

  return (
    <div className="py-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-sm text-fg-2">{name}</span>
        <span className="flex shrink-0 items-baseline gap-2">
          {flag ? <FlagPill flag={flag} better={better} className="translate-y-[-1px]" /> : null}
          <span className="text-base font-semibold text-fg tabular-nums">
            {formatNumber(value, { decimals: field.decimals })}
            {unit === '%' ? '%' : null}
          </span>
          {unit && unit !== '%' ? <span className="unit -ml-1">{unit}</span> : null}
        </span>
      </div>
      {scale ? (
        <RangeBar
          className="mt-2"
          label={name}
          value={value * zoom}
          zones={scale.zones.map((zone) => ({ ...zone, to: zone.to * zoom }))}
          min={scale.min * zoom}
          showLabels={false}
          formatValue={(v) => fmt(v / zoom)}
          unit={unit}
        />
      ) : null}
      {extra ? <div className="mt-1.5 text-xs text-fg-2">{extra}</div> : null}
    </div>
  )
}
