import { ArrowLeftRight, FileUp, PenLine, Plus, ScanLine } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useScans, useSettings } from '@/data/hooks'
import type { BodyScan } from '@/data/types'
import { scanCore } from '@/domain/bodycomp'
import { useUiPref } from '@/state'
import { Button, Card, Chip, ChipRow, EmptyState, IconButton, IconTile, List, ListRow, Screen, Sheet, SkeletonGroup, SkeletonRow, Skeleton, haptics } from '@/ui'
import { formatCount, formatDate, formatNumber } from '@/ui/format'
import { Change, MethodMark, SourceBadge } from './components/parts'
import { monthTick } from './components/monthTick'
import { TrendChart, type TrendSeries } from './components/TrendChart'
import { leadMethod, METHOD_MARK, numberAt, previousScan, readName, TREND_METRICS, type TrendMetric } from './scan/derive'
import { changeDecimals, changeUnitText, formatField, toDisplay, unitText } from './scan/fields'
import { METHOD_NOTE, SCAN_METHOD_LABELS, scanMethod, type ScanMethod } from './scan/model'

const METHODS: readonly ScanMethod[] = ['bia', 'dexa']

/** `/body/scans`: every scan on a timeline, and one metric charted across them. */
export function Component() {
  const { units } = useSettings()
  const scans = useScans()
  const [params] = useSearchParams()
  const [stored, setStored] = useUiPref<string>('body.scans.metric', 'leanBodyMassKg')
  const [picked, setPicked] = useState<string | null>(params.get('metric'))
  const [adding, setAdding] = useState(false)
  const [scrubbed, setScrubbed] = useState<number | null>(null)
  const navigate = useNavigate()

  // Only metrics that some scan has are offered.
  const metrics = useMemo(() => TREND_METRICS.filter((metric) => (scans ?? []).some((scan) => numberAt(scan, metric.key) !== undefined)), [scans])
  const metric: TrendMetric | undefined = metrics.find((m) => m.key === (picked ?? stored)) ?? metrics[0]

  // The method of the newest scan is the highlighted series; the other is context. Each keeps the shape of its mark.
  const lead = leadMethod(scans ?? [])
  const series = useMemo<TrendSeries[]>(() => {
    if (!scans || !metric) return []
    return [lead, ...METHODS.filter((method) => method !== lead)].map((method) => ({
      id: method,
      label: SCAN_METHOD_LABELS[method],
      tone: method === lead ? ('accent' as const) : ('neutral' as const),
      dots: true,
      hollow: METHOD_MARK[method] === 'ring',
      data: scans
        .filter((scan) => scanMethod(scan.source) === method)
        .map((scan) => ({ x: scan.ts, y: numberAt(scan, metric.key) }))
        .filter((point): point is { x: number; y: number } => point.y !== undefined)
        .map((point) => ({ x: point.x, y: toDisplay(metric.field.unit, point.y, units) }))
        .reverse(),
    })).filter((s) => s.data.length > 0)
  }, [scans, metric, units, lead])

  const choose = (key: string) => {
    setPicked(key)
    setStored(key)
  }

  if (scans === undefined) {
    return (
      <Screen title="Scans" back="/body">
        <SkeletonGroup label="Loading scans" className="flex flex-col gap-4">
          <Skeleton className="h-9 w-full rounded-full" />
          <Skeleton className="h-72 rounded-lg" />
          <div>
            {[0, 1, 2, 3].map((i) => (
              <SkeletonRow key={i} />
            ))}
          </div>
        </SkeletonGroup>
      </Screen>
    )
  }

  if (scans.length === 0) {
    return (
      <Screen title="Scans" back="/body">
        <EmptyState
          size="page"
          icon={<ScanLine />}
          title="No scans yet"
          body="Body-composition scans line up here, with any metric charted across them. Import a report or enter one by hand."
          action={
            <div className="flex flex-col items-center gap-2">
              <Button asChild variant="primary" leading={<FileUp className="size-5" />}>
                <Link to="/body/scans/import">Import scan</Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link to="/body/scans/new">Enter one by hand</Link>
              </Button>
            </div>
          }
        />
      </Screen>
    )
  }

  // The headline follows the finger on the chart; at rest it is the latest scan that has the metric.
  const withMetric = metric ? scans.filter((scan) => numberAt(scan, metric.key) !== undefined) : []
  const focus = (scrubbed !== null ? withMetric.find((scan) => scan.ts === scrubbed) : undefined) ?? withMetric[0]
  const before = focus ? previousScan(withMetric, focus) : undefined
  const focusValue = focus && metric ? numberAt(focus, metric.key) : undefined
  const beforeValue = before && metric ? numberAt(before, metric.key) : undefined
  const bothMethods = METHODS.every((method) => scans.some((scan) => scanMethod(scan.source) === method))
  const unit = metric ? unitText(metric.field.unit, units) : ''
  const changeUnit = metric ? changeUnitText(metric.field.unit, units) : ''

  return (
    <Screen
      title="Scans"
      eyebrow={formatCount(scans.length, 'scan')}
      back="/body"
      actions={
        <>
          {scans.length > 1 ? (
            <IconButton asChild label="Compare two scans">
              <Link to="/body/scans/compare" onClick={() => haptics.tap()}>
                <ArrowLeftRight />
              </Link>
            </IconButton>
          ) : null}
          <IconButton label="Add a scan" onClick={() => setAdding(true)}>
            <Plus />
          </IconButton>
        </>
      }
    >
      <div className="flex flex-col gap-5 pb-4">
        {metric ? (
          <>
            <ChipRow aria-label="Metric">
              {metrics.map((m) => (
                <Chip key={m.key} selected={m.key === metric.key} onClick={() => choose(m.key)}>
                  {m.label}
                </Chip>
              ))}
            </ChipRow>

            <Card padding="md">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="eyebrow truncate">{readName(metric.key, focus?.source).name}</div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="display text-4xl leading-none text-fg">{formatField(metric.field, focusValue, units)}</span>
                    {unit ? <span className="unit">{unit}</span> : null}
                  </div>
                </div>
                {focus ? (
                  <div className="flex shrink-0 flex-col items-end gap-1 pt-0.5">
                    <SourceBadge source={focus.source} />
                    <span className="tick">{formatDate(focus.day, 'medium')}</span>
                  </div>
                ) : null}
              </div>
              <div className="mt-2 min-h-4 text-xs">
                {focusValue !== undefined && beforeValue !== undefined && before ? (
                  <>
                    <Change value={toDisplay(metric.field.unit, focusValue - beforeValue, units)} unit={changeUnit} decimals={changeDecimals(metric.field)} better={metric.better} />
                    <span className="ml-1 text-fg-2">since {formatDate(before.day, 'auto')}</span>
                  </>
                ) : (
                  <span className="text-fg-2">First scan with this value</span>
                )}
              </div>

              <TrendChart
                className="mt-1"
                height={220}
                curve="linear"
                label={`${readName(metric.key).name} across ${formatCount(withMetric.length, 'scan')}`}
                unit={unit}
                formatY={(value) => formatNumber(value, { maxDecimals: Math.min(metric.field.decimals, 1) })}
                formatX={monthTick}
                formatReadoutX={(x) => formatDate(x, 'medium')}
                series={series}
                legend={false}
                onScrub={setScrubbed}
              />
              {series.length > 1 ? (
                <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5" aria-label="Methods">
                  {series.map((s) => (
                    <li key={s.id} className="tick flex items-center gap-1.5">
                      <MethodMark method={s.id as ScanMethod} lead={s.id === lead} />
                      {s.label}
                    </li>
                  ))}
                </ul>
              ) : null}
              {bothMethods ? <p className="mt-3 text-xs text-pretty text-fg-2">{METHOD_NOTE}</p> : null}
            </Card>
          </>
        ) : null}

        <Timeline scans={scans} metric={metric} lead={lead} />
      </div>

      <Sheet open={adding} onOpenChange={setAdding} title="Add a scan">
        <List variant="plain" inset="leading">
          <ListRow
            leading={
              <IconTile>
                <FileUp />
              </IconTile>
            }
            title="Import report"
            subtitle="Evolt 360 or DEXA, one PDF or many"
            chevron
            onClick={() => {
              setAdding(false)
              void navigate('/body/scans/import')
            }}
          />
          <ListRow
            leading={
              <IconTile>
                <PenLine />
              </IconTile>
            }
            title="Enter by hand"
            subtitle="A scan from any other device"
            chevron
            onClick={() => {
              setAdding(false)
              void navigate('/body/scans/new')
            }}
          />
        </List>
      </Sheet>
    </Screen>
  )
}

/** Scans on a rail, newest first, a year heading where the year changes. */
function Timeline({ scans, metric, lead }: { scans: BodyScan[]; metric: TrendMetric | undefined; lead: ScanMethod }) {
  const { units } = useSettings()
  const unit = metric ? unitText(metric.field.unit, units) : ''
  const changeUnit = metric ? changeUnitText(metric.field.unit, units) : ''
  // A year heading goes above the first scan of each year.
  const firstOfYear = new Set(scans.filter((scan, index) => index === 0 || scan.day.slice(0, 4) !== scans[index - 1].day.slice(0, 4)).map((scan) => scan.id))
  return (
    <section aria-label="Timeline">
      <ol className="relative">
        {/* The rail. */}
        <span aria-hidden className="absolute top-3 bottom-3 left-[5px] w-px bg-line-strong" />
        {scans.map((scan) => {
          const core = scanCore(scan)
          const value = metric ? numberAt(scan, metric.key) : undefined
          const before = metric ? previousScan(scans, scan) : undefined
          const beforeValue = before && metric ? numberAt(before, metric.key) : undefined
          const heading = firstOfYear.has(scan.id) ? scan.day.slice(0, 4) : null
          return (
            <li key={scan.id}>
              {heading ? <div className="tick relative ml-6 pt-2 pb-1">{heading}</div> : null}
              <Link
                to={`/body/scans/${scan.id}`}
                onClick={() => haptics.tap()}
                className="relative flex min-h-16 items-center gap-3 rounded-md py-2.5 pr-1 pl-6 transition-colors duration-(--dur-base) ease-out active:bg-white/5"
              >
                {/* On the rail: the mark of the scan's method, lime for the method the chart highlights. */}
                <span aria-hidden className="absolute top-1/2 left-0 grid size-[11px] -translate-y-1/2 place-items-center rounded-full bg-ground">
                  <MethodMark method={scanMethod(scan.source)} lead={scanMethod(scan.source) === lead} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-medium text-fg">{formatDate(scan.day, 'weekday')}</span>
                  <span className="mt-1 flex items-center gap-2">
                    <SourceBadge source={scan.source} />
                    <span className="truncate text-xs text-fg-2">
                      {[
                        core.weightKg !== undefined ? `${formatField({ unit: 'kg', decimals: 1 }, core.weightKg, units)} ${units.weight}` : null,
                        core.bodyFatPct !== undefined ? `${formatNumber(core.bodyFatPct, { decimals: 1 })}%` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                </span>
                {metric ? (
                  <span className="flex shrink-0 flex-col items-end">
                    <span className="text-base font-semibold text-fg tabular-nums">
                      {formatField(metric.field, value, units)}
                      {value !== undefined && unit === '%' ? '%' : null}
                      {value !== undefined && unit && unit !== '%' ? <span className="unit ml-1">{unit}</span> : null}
                    </span>
                    <span className="mt-0.5 text-xs">
                      {value !== undefined && beforeValue !== undefined ? (
                        <Change value={toDisplay(metric.field.unit, value - beforeValue, units)} unit={changeUnit} decimals={changeDecimals(metric.field)} better={metric.better} />
                      ) : (
                        <span className="text-fg-3">–</span>
                      )}
                    </span>
                  </span>
                ) : null}
              </Link>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
