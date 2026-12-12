import { Link } from 'react-router'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { haptics } from '@/ui/haptics'
import { compactName, historyScale, markerChange, markerPath, STATUS_LOOK, type MarkerSummary } from '../lib/markers'
import { formatResult, prettyUnit } from '../lib/units'
import { MiniTrend } from './MiniTrend'
import { ChangeMark, StatusBadge } from './StatusBadge'

export interface MarkerTileProps {
  marker: MarkerSummary
  /** Spans the grid: value on the left, trend on the right. */
  wide?: boolean
}

/**
 * One marker on the overview: its name, latest value and unit, a status pill
 * and its history over the reference band. Opens the marker's screen.
 */
export function MarkerTile({ marker, wide }: MarkerTileProps) {
  const scale = historyScale(marker)
  const change = markerChange(marker)
  const unit = prettyUnit(marker.unit)
  const value = formatResult(marker.def, marker.latest, marker.unit)

  const trend = (
    <MiniTrend
      values={marker.results.map((r) => r.value)}
      range={marker.evaluation.range}
      scale={scale}
      tone={STATUS_LOOK[marker.status].tone}
      height={wide ? 56 : 44}
    />
  )
  const footer = (
    <div className="flex items-center justify-between gap-2">
      <StatusBadge status={marker.status} />
      {change && marker.trend ? <ChangeMark delta={change.delta} text={change.text} trend={marker.trend} /> : null}
    </div>
  )
  const heading = (
    <>
      <div className="truncate text-sm font-medium text-fg-2">{compactName(marker)}</div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span className="display text-3xl leading-none text-fg">{value}</span>
        {unit ? <span className="unit min-w-0 truncate">{unit}</span> : null}
      </div>
    </>
  )

  return (
    <Card asChild interactive padding="none" className={cn('block p-3.5', wide && 'col-span-2')}>
      <Link to={markerPath(marker.markerId)} onClick={() => haptics.tap()} aria-label={`${marker.name}, ${value} ${unit}, ${STATUS_LOOK[marker.status].label}`}>
        {wide ? (
          <div className="flex items-stretch gap-4">
            <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
              <div>{heading}</div>
              {footer}
            </div>
            <div className="flex w-[46%] shrink-0 items-center">{trend}</div>
          </div>
        ) : (
          <>
            {heading}
            <div className="mt-3">{trend}</div>
            <div className="mt-3">{footer}</div>
          </>
        )}
      </Link>
    </Card>
  )
}
