import { BatteryCharging, Camera, FileUp, HeartPulse, PenLine, Plus, Ruler, Scale, ScanLine } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  useBodyEntries,
  useGoals,
  useLabReports,
  useLatestBiomarkers,
  usePhotos,
  useReadiness,
  useScans,
  useSettings,
} from '@/data/hooks'
import type { BodyEntry, BodyScan, ProgressPhoto, UnitPrefs } from '@/data/types'
import { compareScans, scanCore, segmentSymmetry } from '@/domain/bodycomp'
import { addDays, dayStart } from '@/domain/dates'
import { READINESS_LEVEL_LABELS } from '@/domain/readiness'
import { measurementSeries, weightTrend } from '@/domain/trend'
import {
  Button,
  Card,
  Delta,
  EmptyState,
  IconButton,
  IconTile,
  List,
  ListRow,
  SectionHeader,
  SegmentedControl,
  Sheet,
  Skeleton,
  SkeletonGroup,
  Stat,
  TabScreen,
  haptics,
  useToday,
} from '@/ui'
import { Sparkline } from '@/ui/charts'
import { formatCount, formatDate, formatNumber, formatRelativeDay } from '@/ui/format'
import { BalanceRow } from './components/BalanceRow'
import { CaptionUnit, Change, DotNumber, Fact, SourceBadge, SplitBar } from './components/parts'
import { MiniFigure, SegmentFigure } from './components/SegmentFigure'
import { TrendChart } from './components/TrendChart'
import { useObjectUrl } from './components/useObjectUrl'
import { WeightPad } from './components/WeightPad'
import { hasSegments, leadMethod, numberAt, previousScan, relativeDay, TREND_METRICS, type TrendMetric } from './scan/derive'
import { changeDecimals, changeUnitText, formatField, toDisplay, unitText } from './scan/fields'
import { asStored, SCAN_METHOD_LABELS, scanMethod } from './scan/model'
import { hologramBuild } from './scan/build'
import { scanSegments, type Tissue } from './scan/segments'

type Units = Pick<UnitPrefs, 'weight' | 'length'>

/** `/body`: the latest composition, its trends, and the way in to everything else about the body. */
export function Component() {
  const { units } = useSettings()
  const today = useToday()
  const scans = useScans()
  const entries = useBodyEntries()
  const photos = usePhotos()
  const [adding, setAdding] = useState(false)
  const [weighing, setWeighing] = useState(false)

  const latest = scans?.[0]
  const weights = useMemo(() => (entries ?? []).filter((entry) => entry.weightKg !== undefined), [entries])
  const lastWeight = weights[weights.length - 1]
  const hasMeasurements = useMemo(() => (entries ?? []).some((entry) => Object.keys(entry.measurementsCm ?? {}).length > 0), [entries])
  const loading = scans === undefined || entries === undefined

  return (
    <TabScreen
      title="Body"
      eyebrow={latest ? `Last scan · ${formatRelativeDay(latest.day)}` : formatDate(today, 'weekday')}
      actions={
        <IconButton label="Add" onClick={() => setAdding(true)}>
          <Plus />
        </IconButton>
      }
    >
      {loading ? (
        <LoadingBody />
      ) : (
        <div className="stagger flex flex-col gap-6 pb-4">
          {latest ? <CompositionHero scan={latest} scans={scans} units={units} /> : <NoScans />}

          {/* Without a scan the hero and the list below already offer every first step. */}
          {latest ? <QuickActions onWeigh={() => setWeighing(true)} /> : null}

          {latest && hasSegments(latest) ? <SegmentsCard scan={latest} units={units} /> : null}

          {scans.length > 1 ? <TrendTiles scans={scans} units={units} /> : null}

          {scans.length > 0 ? <ScanStrip scans={scans} units={units} /> : null}

          {weights.length > 0 ? <WeightCard entries={entries} today={today} units={units} onWeigh={() => setWeighing(true)} /> : null}

          {hasMeasurements ? <MeasurementsCard entries={entries} units={units} /> : null}

          {photos && photos.length > 0 ? <PhotosCard photos={photos} /> : null}

          <NotStarted weights={weights.length > 0} measurements={hasMeasurements} photos={(photos?.length ?? 0) > 0} onWeigh={() => setWeighing(true)} />

          <HealthLinks today={today} />
        </div>
      )}

      <Sheet open={adding} onOpenChange={setAdding} title="Add">
        <List variant="plain" inset="leading">
          <AddRow to="/body/scans/import" icon={<FileUp />} title="Import scan report" subtitle="Evolt 360 or DEXA, as PDF" onPick={() => setAdding(false)} />
          <AddRow to="/body/scans/new" icon={<PenLine />} title="Enter a scan by hand" subtitle="Any other device" onPick={() => setAdding(false)} />
          <ListRow
            leading={
              <IconTile>
                <Scale />
              </IconTile>
            }
            title="Log weight"
            subtitle={lastWeight ? `Last ${formatField({ unit: 'kg', decimals: 1 }, lastWeight.weightKg, units)} ${units.weight}` : 'Today'}
            onClick={() => {
              setAdding(false)
              setWeighing(true)
            }}
          />
          <AddRow to="/body/measurements?add=1" icon={<Ruler />} title="Add measurements" subtitle="Tape, 14 sites" onPick={() => setAdding(false)} />
          <AddRow to="/body/photos?add=1" icon={<Camera />} title="Add a photo" subtitle="Kept on this device" onPick={() => setAdding(false)} />
        </List>
      </Sheet>

      <WeightPad
        open={weighing}
        onOpenChange={setWeighing}
        startKg={lastWeight?.weightKg}
        last={lastWeight?.weightKg !== undefined ? { kg: lastWeight.weightKg, day: lastWeight.day } : undefined}
      />
    </TabScreen>
  )
}

function AddRow({ to, icon, title, subtitle, onPick }: { to: string; icon: ReactNode; title: string; subtitle: string; onPick: () => void }) {
  const navigate = useNavigate()
  return (
    <ListRow
      leading={<IconTile>{icon}</IconTile>}
      title={title}
      subtitle={subtitle}
      chevron
      onClick={() => {
        onPick()
        void navigate(to)
      }}
    />
  )
}

function LoadingBody() {
  return (
    <SkeletonGroup label="Loading body data" className="flex flex-col gap-6">
      <Skeleton className="h-72 rounded-xl" />
      <div className="grid grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[72px] rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-lg" />
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-32 rounded-lg" />
        <Skeleton className="h-32 rounded-lg" />
      </div>
    </SkeletonGroup>
  )
}

// ── Hero ───────────────────────────────────────────────────────────────────

function CompositionHero({ scan, scans, units }: { scan: BodyScan; scans: BodyScan[]; units: Units }) {
  const core = scanCore(scan)
  const previous = previousScan(scans, scan)
  const delta = previous ? compareScans(previous, scan) : undefined
  const since = previous ? `vs ${formatDate(previous.day, 'short')}` : undefined
  const massUnit = unitText('kg', units)
  const show = (kg: number | undefined) => (kg === undefined ? undefined : toDisplay('kg', kg, units))
  const bone = scan.source === 'dexa' ? scan.dexa?.boneMineralContentKg : undefined
  const third =
    scan.skeletalMuscleMassKg !== undefined
      ? { label: 'Muscle', value: scan.skeletalMuscleMassKg, change: delta?.metrics.skeletalMuscleMassKg, good: 'up' as const }
      : { label: 'Fat mass', value: core.fatKg, change: delta?.fatKg, good: 'down' as const }

  return (
    <Card asChild variant="hero" padding="lg" interactive>
      <Link to={`/body/scans/${scan.id}`} onClick={() => haptics.tap()} className="block" aria-label="Open the latest scan">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="eyebrow">Composition</div>
            <div className="tick mt-1">{formatDate(scan.day, 'medium')}</div>
          </div>
          <SourceBadge source={scan.source} />
        </div>

        <div className="mt-5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <DotNumber value={core.bodyFatPct} className="text-6xl text-fg" />
              <span className="unit text-base">%</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="eyebrow">Body fat</span>
              {delta?.bodyFatPct !== undefined ? <Delta value={delta.bodyFatPct} unit=" pt" good="down" label={since} /> : null}
            </div>
          </div>
          {hasSegments(scan) ? <MiniFigure segments={scanSegments(scan, 'lean', units)} height={124} className="mr-1 shrink-0" /> : null}
        </div>

        {core.leanKg !== undefined && core.fatKg !== undefined ? (
          <div className="mt-5">
            <SplitBar
              label={`Lean ${formatNumber(show(core.leanKg), { decimals: 1 })} ${massUnit}, fat ${formatNumber(show(core.fatKg), { decimals: 1 })} ${massUnit}`}
              parts={[
                { key: 'lean', value: core.leanKg, color: 'var(--color-accent)' },
                ...(bone ? [{ key: 'bone', value: bone, color: 'var(--color-fg-2)' }] : []),
                { key: 'fat', value: core.fatKg, color: 'rgb(255 255 255 / 0.2)' },
              ]}
            />
            <div className="mt-2 flex justify-between gap-3">
              <span className="tick">
                Lean {formatNumber(show(core.leanKg), { decimals: 1 })} <CaptionUnit>{massUnit}</CaptionUnit>
              </span>
              {bone ? (
                <span className="tick">
                  Bone {formatNumber(show(bone), { decimals: 1 })} <CaptionUnit>{massUnit}</CaptionUnit>
                </span>
              ) : null}
              <span className="tick">
                Fat {formatNumber(show(core.fatKg), { decimals: 1 })} <CaptionUnit>{massUnit}</CaptionUnit>
              </span>
            </div>
          </div>
        ) : null}

        <div className="dotted-x mt-5" />

        <div className="mt-5 grid grid-cols-3 gap-3">
          <Stat
            size="sm"
            label="Weight"
            value={show(core.weightKg)}
            unit={massUnit}
            format={{ decimals: 1 }}
            delta={delta?.weightKg !== undefined ? { value: show(delta.weightKg) ?? 0, unit: ` ${massUnit}`, good: 'neutral' } : undefined}
          />
          <Stat
            size="sm"
            label={scan.source === 'dexa' ? 'Lean tissue' : 'Lean mass'}
            value={show(core.leanKg)}
            unit={massUnit}
            format={{ decimals: 1 }}
            delta={delta?.leanKg !== undefined ? { value: show(delta.leanKg) ?? 0, unit: ` ${massUnit}`, good: 'up' } : undefined}
          />
          <Stat
            size="sm"
            label={third.label}
            value={show(third.value)}
            unit={massUnit}
            format={{ decimals: 1 }}
            delta={third.change !== undefined ? { value: show(third.change) ?? 0, unit: ` ${massUnit}`, good: third.good } : undefined}
          />
        </div>
      </Link>
    </Card>
  )
}

function NoScans() {
  return (
    <Card variant="hero" padding="lg">
      <EmptyState
        icon={<ScanLine />}
        eyebrow="Composition"
        title="No scans yet"
        body="Import an Evolt 360 or DEXA report to see lean mass, fat and left-right balance, segment by segment."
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
    </Card>
  )
}

// ── Entry points ───────────────────────────────────────────────────────────

const actionTile = 'press hl flex min-h-[72px] flex-col items-center justify-center gap-2 rounded-lg border border-line bg-surface-1 px-1 text-xs font-medium text-fg-2 active:bg-surface-3 [&_svg]:size-5 [&_svg]:text-fg'

function QuickActions({ onWeigh }: { onWeigh: () => void }) {
  const tap = () => haptics.tap()
  return (
    <nav aria-label="Add body data" className="grid grid-cols-4 gap-2">
      <Link to="/body/scans/import" onClick={tap} className={actionTile}>
        <FileUp aria-hidden />
        Import scan
      </Link>
      <button
        type="button"
        className={actionTile}
        onClick={() => {
          tap()
          onWeigh()
        }}
      >
        <Scale aria-hidden />
        Weight
      </button>
      <Link to="/body/measurements?add=1" onClick={tap} className={actionTile}>
        <Ruler aria-hidden />
        Measure
      </Link>
      <Link to="/body/photos?add=1" onClick={tap} className={actionTile}>
        <Camera aria-hidden />
        Photo
      </Link>
    </nav>
  )
}

// ── Segments ───────────────────────────────────────────────────────────────

function SegmentsCard({ scan, units }: { scan: BodyScan; units: Units }) {
  const profileHeightCm = useSettings().profile.heightCm
  const [tissue, setTissue] = useState<Tissue>('lean')
  const available = { lean: Object.keys(scan.segmentalLeanKg ?? {}).length > 0, fat: Object.keys(scan.segmentalFatKg ?? {}).length > 0 }
  const shown: Tissue = available[tissue] ? tissue : available.lean ? 'lean' : 'fat'
  const symmetry = segmentSymmetry(scan)
  const verdicts = asStored(scan).report?.balance

  return (
    <section>
      <SectionHeader
        eyebrow={`${shown === 'lean' ? 'Lean' : 'Fat'} mass by segment`}
        trailing={
          available.lean && available.fat ? (
            <SegmentedControl
              size="sm"
              label="Tissue"
              value={shown}
              onChange={setTissue}
              options={[
                { value: 'lean', label: 'Lean' },
                { value: 'fat', label: 'Fat' },
              ]}
            />
          ) : undefined
        }
      />
      <Card padding="md">
        <SegmentFigure
          label={`${shown === 'lean' ? 'Lean' : 'Fat'} mass by segment`}
          segments={scanSegments(scan, shown, units)}
          build={hologramBuild(scan, profileHeightCm)}
        />
        {symmetry.arms || symmetry.legs ? (
          <>
            <div className="dotted-x mt-4" />
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="eyebrow">Left and right · lean</span>
              {verdicts?.leftRight ? <span className="tick">Report: {verdicts.leftRight}</span> : null}
            </div>
            <div className="mt-3 flex flex-col gap-4">
              {symmetry.arms ? <BalanceRow label="Arms" symmetry={symmetry.arms} units={units} /> : null}
              {symmetry.legs ? <BalanceRow label="Legs" symmetry={symmetry.legs} units={units} /> : null}
            </div>
          </>
        ) : null}
      </Card>
    </section>
  )
}

// ── Small trends ───────────────────────────────────────────────────────────

function TrendTiles({ scans, units }: { scans: BodyScan[]; units: Units }) {
  // Trends follow the method of the latest scan: the two methods are not on one scale.
  const method = leadMethod(scans)
  const series = useMemo(() => scans.filter((scan) => scanMethod(scan.source) === method).reverse(), [scans, method])
  // With scans of both methods the heading says which ones these are, so its count does not argue with the list below.
  const counted = series.length === scans.length ? formatCount(series.length, 'scan') : `${series.length} ${SCAN_METHOD_LABELS[method]} ${series.length === 1 ? 'scan' : 'scans'}`
  const tiles = useMemo(() => {
    const out: { metric: TrendMetric; values: number[] }[] = []
    for (const metric of TREND_METRICS) {
      if (metric.key === 'weightKg') continue // the weight trend has its own card
      const values = series.map((scan) => numberAt(scan, metric.key)).filter((value): value is number => value !== undefined)
      if (values.length >= 2) out.push({ metric, values })
      if (out.length === 4) break
    }
    return out
  }, [series])
  if (tiles.length === 0) return null

  return (
    <section>
      <SectionHeader eyebrow={`Trends · ${counted}`} action="Chart" to="/body/scans" />
      <div className="grid grid-cols-2 gap-3">
        {tiles.map(({ metric, values }) => {
          const last = values[values.length - 1]
          const change = last - values[values.length - 2]
          const unit = unitText(metric.field.unit, units)
          const shownChange = toDisplay(metric.field.unit, change, units)
          return (
            <Card key={metric.key} asChild interactive padding="md">
              <Link to={`/body/scans?metric=${metric.key}`} onClick={() => haptics.tap()} className="block">
                <div className="eyebrow truncate">{metric.label}</div>
                <div className="mt-1.5 flex items-baseline gap-1">
                  <span className="display text-2xl leading-none text-fg">{formatField(metric.field, last, units)}</span>
                  {unit ? <span className="unit">{unit}</span> : null}
                </div>
                <div className="mt-1.5 text-xs">
                  <Change value={shownChange} unit={changeUnitText(metric.field.unit, units)} decimals={changeDecimals(metric.field)} better={metric.better} />
                  <span className="ml-1 text-fg-2">since last</span>
                </div>
                {/* The line is context; only its last point, the figure above, is lit. */}
                <Sparkline className="mt-2" data={values} height={32} area />
              </Link>
            </Card>
          )
        })}
      </div>
    </section>
  )
}

// ── Scan timeline ──────────────────────────────────────────────────────────

function ScanStrip({ scans, units }: { scans: BodyScan[]; units: Units }) {
  const recent = scans.slice(0, 12)
  return (
    <section>
      <SectionHeader eyebrow={`Scans · ${scans.length}`} action="All" to="/body/scans" />
      <div className="scroll-x -mx-gutter flex gap-2 px-gutter pb-1">
        {recent.map((scan) => {
          const core = scanCore(scan)
          return (
            <Link
              key={scan.id}
              to={`/body/scans/${scan.id}`}
              onClick={() => haptics.tap()}
              className="press hl flex w-[124px] shrink-0 flex-col rounded-lg border border-line bg-surface-1 p-3 active:bg-surface-3"
            >
              <span className="tick">{formatDate(scan.day, 'auto')}</span>
              <span className="mt-2 flex items-baseline gap-0.5">
                <span className="display text-2xl leading-none text-fg">{formatNumber(core.bodyFatPct, { decimals: 1 })}</span>
                <span className="unit">%</span>
              </span>
              <span className="mt-1 text-xs text-fg-2">
                {core.weightKg !== undefined ? `${formatField({ unit: 'kg', decimals: 1 }, core.weightKg, units)} ${units.weight}` : 'No weight'}
              </span>
              <SourceBadge source={scan.source} className="mt-2.5" />
            </Link>
          )
        })}
      </div>
    </section>
  )
}

// ── Weight ─────────────────────────────────────────────────────────────────

function WeightCard({ entries, today, units, onWeigh }: { entries: BodyEntry[]; today: string; units: Units; onWeigh: () => void }) {
  const goals = useGoals()
  const goal = goals?.find((g) => g.kind === 'body_weight' && !g.achievedAt)
  const trend = useMemo(() => weightTrend(entries), [entries])
  const from = addDays(today, -90)
  const points = useMemo(() => trend.points.filter((point) => point.day >= from), [trend, from])
  const show = (kg: number) => toDisplay('kg', kg, units)
  const unit = units.weight
  const latest = trend.points[trend.points.length - 1]

  return (
    <section>
      <SectionHeader eyebrow="Weight · 90 days" action="Log and history" to="/body/weight" />
      <Card padding="md">
        <div className="flex items-start justify-between gap-3">
          <Stat
            label="Trend"
            value={trend.trendKg !== undefined ? show(trend.trendKg) : undefined}
            unit={unit}
            size="md"
            format={{ decimals: 1 }}
            delta={trend.ratePerWeekKg !== undefined ? { value: show(trend.ratePerWeekKg), unit: ` ${unit} / wk`, good: 'neutral', decimals: 2 } : undefined}
          />
          <Button size="sm" leading={<Plus className="size-4" />} onClick={onWeigh}>
            Log
          </Button>
        </div>
        {points.length > 1 ? (
          <TrendChart
            className="mt-2"
            height={170}
            area
            label={`Body weight over the last 90 days, trend ${formatNumber(trend.trendKg !== undefined ? show(trend.trendKg) : undefined, { decimals: 1 })} ${unit}`}
            unit={unit}
            formatY={(value) => formatNumber(value, { decimals: 1 })}
            target={goal ? { value: show(goal.targetValue), label: `Goal ${formatNumber(show(goal.targetValue), { maxDecimals: 1 })}`, unit } : undefined}
            series={[
              { id: 'trend', label: 'Trend', data: points.map((point) => ({ x: dayStart(point.day), y: show(point.trend) })) },
              { id: 'scale', label: 'Scale', muted: true, line: false, dots: true, data: points.map((point) => ({ x: dayStart(point.day), y: show(point.value) })) },
            ]}
          />
        ) : (
          <p className="mt-3 text-sm text-fg-2">
            {latest ? `One weigh-in so far, ${relativeDay(latest.day)}. The trend appears from the second.` : null}
          </p>
        )}
      </Card>
    </section>
  )
}

// ── Measurements and photos ────────────────────────────────────────────────

const SUMMARY_SITES = [
  { label: 'Waist', sites: ['waist'] },
  { label: 'Chest', sites: ['chest'] },
  { label: 'Biceps', sites: ['bicepLeft', 'bicepRight'] },
  { label: 'Thighs', sites: ['thighLeft', 'thighRight'] },
] as const

function MeasurementsCard({ entries, units }: { entries: BodyEntry[]; units: Units }) {
  const rows = useMemo(
    () =>
      SUMMARY_SITES.map(({ label, sites }) => {
        // A pair is summarised by the mean of its sides, day by day.
        const byDay = new Map<string, number[]>()
        for (const site of sites) for (const point of measurementSeries(entries, site)) byDay.set(point.day, [...(byDay.get(point.day) ?? []), point.value])
        const series = [...byDay.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, values]) => ({ day, value: values.reduce((a, b) => a + b, 0) / values.length }))
        const last = series[series.length - 1]
        const before = series[series.length - 2]
        return { label, last, change: last && before ? last.value - before.value : undefined }
      }).filter((row) => row.last),
    [entries],
  )
  const lastDay = rows.map((row) => row.last?.day ?? '').sort().pop()
  if (rows.length === 0) return null
  return (
    <section>
      <SectionHeader eyebrow={`Measurements${lastDay ? ` · ${formatRelativeDay(lastDay)}` : ''}`} action="All sites" to="/body/measurements" />
      <Card asChild interactive padding="md">
        <Link to="/body/measurements" onClick={() => haptics.tap()} className="grid grid-cols-4 gap-3">
          {rows.map((row) => (
            <Fact
              key={row.label}
              label={row.label}
              value={formatField({ unit: 'cm', decimals: 1 }, row.last?.value, units)}
              unit={unitText('cm', units)}
              sub={row.change !== undefined ? <Change value={toDisplay('cm', row.change, units)} unit={` ${unitText('cm', units)}`} decimals={1} /> : undefined}
            />
          ))}
        </Link>
      </Card>
    </section>
  )
}

function Thumb({ photo }: { photo: ProgressPhoto }) {
  const url = useObjectUrl(photo.thumb ?? photo.blob)
  return (
    <span className="relative block aspect-[3/4] min-w-0 flex-1 overflow-hidden rounded-sm bg-surface-3">
      {url ? <img src={url} alt="" className="absolute inset-0 size-full object-cover" /> : null}
    </span>
  )
}

function PhotosCard({ photos }: { photos: ProgressPhoto[] }) {
  const shown = photos.slice(0, 4)
  return (
    <section>
      <SectionHeader eyebrow={`Photos · ${photos.length}`} action="Compare" to="/body/photos" />
      <Card asChild interactive padding="sm">
        <Link to="/body/photos" onClick={() => haptics.tap()} className="block" aria-label={`${formatCount(photos.length, 'progress photo')}, latest ${formatRelativeDay(photos[0].day)}`}>
          <div className="flex gap-1.5">
            {shown.map((photo) => (
              <Thumb key={photo.id} photo={photo} />
            ))}
            {Array.from({ length: 4 - shown.length }, (_, i) => (
              <span key={i} className="aspect-[3/4] min-w-0 flex-1 rounded-sm border border-dashed border-line-strong" />
            ))}
          </div>
          <div className="mt-2.5 flex items-center justify-between px-1 pb-0.5">
            <span className="text-sm text-fg-2">Latest {relativeDay(photos[0].day)}</span>
            <span className="tick">On this device only</span>
          </div>
        </Link>
      </Card>
    </section>
  )
}

/** What has not been started yet, each with its first action. */
function NotStarted({ weights, measurements, photos, onWeigh }: { weights: boolean; measurements: boolean; photos: boolean; onWeigh: () => void }) {
  if (weights && measurements && photos) return null
  return (
    <section>
      <SectionHeader eyebrow="Not started yet" />
      <List inset="leading">
        {!weights ? (
          <ListRow
            leading={
              <IconTile>
                <Scale />
              </IconTile>
            }
            title="Weight"
            subtitle="Daily weigh-ins with a smoothed trend"
            trailing={<span className="text-sm font-medium text-fg">Log</span>}
            onClick={onWeigh}
          />
        ) : null}
        {!measurements ? (
          <ListRow
            to="/body/measurements?add=1"
            leading={
              <IconTile>
                <Ruler />
              </IconTile>
            }
            title="Measurements"
            subtitle="Tape at 14 sites, left and right"
          />
        ) : null}
        {!photos ? (
          <ListRow
            to="/body/photos?add=1"
            leading={
              <IconTile>
                <Camera />
              </IconTile>
            }
            title="Photos"
            subtitle="Before and after, kept on this device"
          />
        ) : null}
      </List>
    </section>
  )
}

// ── Vitals and recovery ────────────────────────────────────────────────────

function HealthLinks({ today }: { today: string }) {
  const markers = useLatestBiomarkers()
  const reports = useLabReports()
  const readiness = useReadiness(today)
  const lastReport = reports?.[0]
  return (
    <section>
      <SectionHeader eyebrow="Health" />
      <div className="grid grid-cols-2 gap-3">
        <Card asChild interactive padding="md">
          <Link to="/body/vitals" onClick={() => haptics.tap()} className="flex flex-col">
            <IconTile tone="coral">
              <HeartPulse />
            </IconTile>
            <span className="mt-3 text-base font-semibold text-fg">Vitals</span>
            <span className="mt-0.5 text-sm text-fg-2">
              {markers && markers.size > 0 ? `${formatCount(markers.size, 'marker')}${lastReport ? ` · ${formatDate(lastReport.day, 'auto')}` : ''}` : 'Biomarkers and lab reports'}
            </span>
          </Link>
        </Card>
        <Card asChild interactive padding="md">
          <Link to="/body/recovery" onClick={() => haptics.tap()} className="flex flex-col">
            <IconTile tone="cyan">
              <BatteryCharging />
            </IconTile>
            <span className="mt-3 text-base font-semibold text-fg">Recovery</span>
            <span className="mt-0.5 text-sm text-fg-2">
              {readiness ? `Readiness ${readiness.score} · ${READINESS_LEVEL_LABELS[readiness.level].name}` : 'Check-ins, sleep and readiness'}
            </span>
          </Link>
        </Card>
      </div>
    </section>
  )
}
