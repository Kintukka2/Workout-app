import { ArrowLeftRight, TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useScans, useSettings } from '@/data/hooks'
import { SCAN_METRICS, SCAN_SOURCE_LABELS, type BodyScan, type ScanMetricInfo, type UnitPrefs } from '@/data/types'
import { compareScans, FFMI_CATEGORY_LABELS, ffmiCategory, scanCore, type CompositionChange, type ScanDelta } from '@/domain/bodycomp'
import { Button, Card, EmptyState, Screen, SectionHeader, SegmentedControl, Select, Skeleton, SkeletonGroup, StatusPill } from '@/ui'
import { formatCount, formatDate, formatNumber } from '@/ui/format'
import type { Tone } from '@/ui/tone'
import { CaptionUnit, Change, Fact } from './components/parts'
import { SegmentFigure } from './components/SegmentFigure'
import { changeSummary, ffmiOf, numberAt, previousScan, readName } from './scan/derive'
import { changeDecimals, formatField, SECTION_LABELS, toDisplay, unitText, VALUE_FIELDS, type FieldDef, type FieldSection } from './scan/fields'
import { scanMethod } from './scan/model'
import { changeSegments, type Tissue } from './scan/segments'

type Units = Pick<UnitPrefs, 'weight' | 'length'>

const KIND: Record<CompositionChange, { label: string; tone: Tone }> = {
  recomposition: { label: 'Recomposition', tone: 'mint' },
  lean_gain: { label: 'Lean gain', tone: 'mint' },
  fat_loss: { label: 'Fat loss', tone: 'mint' },
  bulk: { label: 'Gaining', tone: 'neutral' },
  cut: { label: 'Cutting', tone: 'neutral' },
  regression: { label: 'Lean loss', tone: 'coral' },
  stable: { label: 'Stable', tone: 'neutral' },
  unknown: { label: 'Not comparable', tone: 'neutral' },
}

/** `/body/scans/compare`: two scans side by side, and what changed between them. */
export function Component() {
  const settings = useSettings()
  const { units } = settings
  const scans = useScans()
  const [params] = useSearchParams()
  const [first, setFirst] = useState<string | null>(params.get('a'))
  const [second, setSecond] = useState<string | null>(params.get('b'))

  const options = useMemo(
    () =>
      (scans ?? []).map((scan) => {
        const core = scanCore(scan)
        return {
          value: scan.id,
          label: formatDate(scan.day, 'medium'),
          description: [
            SCAN_SOURCE_LABELS[scan.source],
            core.weightKg !== undefined ? `${formatField({ unit: 'kg', decimals: 1 }, core.weightKg, units)} ${units.weight}` : null,
            core.bodyFatPct !== undefined ? `${formatNumber(core.bodyFatPct, { decimals: 1 })}%` : null,
          ]
            .filter(Boolean)
            .join(' · '),
        }
      }),
    [scans, units],
  )

  if (scans === undefined) {
    return (
      <Screen title="Compare" back="/body/scans">
        <SkeletonGroup label="Loading scans" className="flex flex-col gap-5">
          <Skeleton className="h-20 rounded-lg" />
          <Skeleton className="h-40 rounded-lg" />
          <Skeleton className="h-80 rounded-lg" />
        </SkeletonGroup>
      </Screen>
    )
  }
  if (scans.length < 2) {
    return (
      <Screen title="Compare" back="/body/scans">
        <EmptyState
          size="page"
          icon={<ArrowLeftRight />}
          title="Two scans make a comparison"
          body={scans.length === 1 ? 'There is one scan so far. Add another to see what changed between them.' : 'Add two scans to see what changed between them.'}
          action={
            <Button asChild variant="primary">
              <Link to="/body/scans/import">Import scan</Link>
            </Button>
          }
        />
      </Screen>
    )
  }

  // Default pair: the latest scan and the one before it made the same way.
  const later = scans.find((scan) => scan.id === second) ?? scans[0]
  const earlier = scans.find((scan) => scan.id === first && scan.id !== later.id) ?? previousScan(scans, later) ?? scans.find((scan) => scan.id !== later.id) ?? scans[1]
  const [a, b] = earlier.ts <= later.ts ? [earlier, later] : [later, earlier]
  const delta = compareScans(a, b)
  const mixed = scanMethod(a.source) !== scanMethod(b.source)

  return (
    <Screen title="Compare" eyebrow="Two scans" back="/body/scans">
      <div className="stagger flex flex-col gap-6 pb-4">
        <div className="grid grid-cols-2 gap-3">
          <Select label="Earlier" title="Earlier scan" value={a.id} onChange={setFirst} options={options.filter((option) => option.value !== b.id)} />
          <Select label="Later" title="Later scan" value={b.id} onChange={setSecond} options={options.filter((option) => option.value !== a.id)} />
        </div>

        {mixed ? (
          <Card padding="md" className="flex items-start gap-3">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber" aria-hidden />
            <p className="text-sm text-pretty text-fg-2">
              These two were made with different methods. Part of every difference below is the methods reading differently, not the body changing.
            </p>
          </Card>
        ) : null}

        <Summary delta={delta} unit={units.weight} />
        <LeanVersusFat delta={delta} units={units} />
        <SegmentChange delta={delta} units={units} />
        <Ffmi a={a} b={b} profileHeightCm={settings.profile.heightCm} sex={settings.profile.sex} />
        <DeltaTable a={a} b={b} units={units} />
      </div>
    </Screen>
  )
}

function Summary({ delta, unit }: { delta: ScanDelta; unit: Units['weight'] }) {
  const kind = KIND[delta.kind]
  const weeks = delta.days / 7
  return (
    <Card variant="raised" padding="lg">
      <div className="flex items-center justify-between gap-3">
        <StatusPill tone={kind.tone}>{kind.label}</StatusPill>
        <span className="tick">
          {formatCount(delta.days, 'day')}
          {delta.days >= 14 ? ` · ${formatNumber(weeks, { maxDecimals: 0 })} weeks` : ''}
        </span>
      </div>
      <p className="mt-3 text-lg font-semibold text-pretty text-fg">{changeSummary(delta, unit)}</p>
    </Card>
  )
}

/** Lean and fat change as two bars growing from a shared zero line. */
function LeanVersusFat({ delta, units }: { delta: ScanDelta; units: Units }) {
  if (delta.leanKg === undefined && delta.fatKg === undefined) return null
  const unit = unitText('kg', units)
  const show = (kg: number | undefined) => (kg === undefined ? undefined : toDisplay('kg', kg, units))
  const rows = [
    { key: 'lean', label: 'Lean mass', value: delta.leanKg, rate: delta.leanKgPerWeek, better: 'higher' as const },
    { key: 'fat', label: 'Fat mass', value: delta.fatKg, rate: delta.fatKgPerWeek, better: 'lower' as const },
  ]
  const largest = Math.max(0.05, ...rows.map((row) => Math.abs(row.value ?? 0)))
  return (
    <section>
      <SectionHeader eyebrow="Lean versus fat" />
      <Card padding="md">
        <div className="flex flex-col gap-5">
          {rows.map((row) => {
            const value = row.value ?? 0
            const good = row.better === 'higher' ? value > 0 : value < 0
            const flat = Math.abs(value) < 0.05
            const width = (Math.abs(value) / largest) * 50
            return (
              <div key={row.key} role="img" aria-label={`${row.label} ${formatNumber(show(row.value), { decimals: 1, sign: true })} ${unit}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm text-fg-2">{row.label}</span>
                  <span className="text-base">
                    <Change value={show(row.value)} better={row.better} className="font-semibold" />
                    <span className="unit ml-1">{unit}</span>
                  </span>
                </div>
                <div className="relative mt-2 h-3">
                  <div className="absolute inset-y-0 left-1/2 w-px bg-line-strong" />
                  {!flat ? (
                    <div
                      className={`absolute inset-y-0.5 animate-grow-x ${value > 0 ? 'left-1/2 origin-left rounded-r-full' : 'right-1/2 origin-right rounded-l-full'}`}
                      style={{ width: `${Math.max(1.5, width)}%`, background: good ? 'var(--color-mint)' : 'var(--color-coral)' }}
                    />
                  ) : null}
                </div>
                {row.rate !== undefined ? (
                  <div className="tick mt-1.5">
                    {formatNumber(show(row.rate), { decimals: 2, sign: true })} <CaptionUnit>{unit}</CaptionUnit> per week
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
        <div className="mt-4 flex justify-between">
          <span className="tick">Lost</span>
          <span className="tick">0</span>
          <span className="tick">Gained</span>
        </div>
        {delta.leanShareOfChange !== undefined && delta.weightKg !== undefined ? (
          <p className="mt-4 text-sm text-fg-2">
            {formatNumber(delta.leanShareOfChange * 100, { maxDecimals: 0 })}% of the {formatNumber(Math.abs(show(delta.weightKg) ?? 0), { decimals: 1 })} {unit}{' '}
            {delta.weightKg > 0 ? 'gained' : 'lost'} was lean mass.
          </p>
        ) : null}
      </Card>
    </section>
  )
}

function SegmentChange({ delta, units }: { delta: ScanDelta; units: Units }) {
  const [tissue, setTissue] = useState<Tissue>('lean')
  const available = { lean: Object.keys(delta.segmentalLeanKg).length > 0, fat: Object.keys(delta.segmentalFatKg).length > 0 }
  if (!available.lean && !available.fat) return null
  const shown: Tissue = available[tissue] ? tissue : available.lean ? 'lean' : 'fat'
  return (
    <section>
      <SectionHeader
        eyebrow={`${shown === 'lean' ? 'Lean' : 'Fat'} change by segment`}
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
          label={`Change in ${shown} mass by segment`}
          segments={changeSegments(shown === 'lean' ? delta.segmentalLeanKg : delta.segmentalFatKg, shown, units)}
        />
        <p className="mt-3 text-center text-xs text-fg-2">
          {shown === 'lean' ? 'Mint where lean mass went up, coral where it went down.' : 'Mint where fat went down, coral where it went up.'}
        </p>
      </Card>
    </section>
  )
}

function Ffmi({ a, b, profileHeightCm, sex }: { a: BodyScan; b: BodyScan; profileHeightCm: number | undefined; sex: 'male' | 'female' | undefined }) {
  const before = ffmiOf(a, profileHeightCm)
  const after = ffmiOf(b, profileHeightCm)
  if (!before || !after) return null
  return (
    <section>
      <SectionHeader eyebrow="Fat-free mass index" />
      <Card padding="md">
        <div className="grid grid-cols-3 gap-3">
          <Fact label={formatDate(a.day, 'short')} value={formatNumber(before.normalized, { decimals: 1 })} />
          <Fact label={formatDate(b.day, 'short')} value={formatNumber(after.normalized, { decimals: 1 })} />
          <Fact label="Change" value={<Change value={after.normalized - before.normalized} better="higher" className="display font-semibold" />} />
        </div>
        <p className="mt-3 text-xs text-pretty text-fg-2">
          Fat-free mass over height squared, adjusted to a height of 1.80 m.
          {sex ? ` ${formatNumber(after.normalized, { decimals: 1 })} reads as ${FFMI_CATEGORY_LABELS[ffmiCategory(after.normalized, sex)].toLowerCase()}: a rough guide, not a grade.` : ''}
        </p>
      </Card>
    </section>
  )
}

const METRIC_BY_KEY = new Map<string, ScanMetricInfo>(SCAN_METRICS.map((metric) => [metric.key, metric]))

/**
 * Every measurement both scans can be compared on, under the headings and in
 * the order the report of one scan uses, with the same names.
 */
function DeltaTable({ a, b, units }: { a: BodyScan; b: BodyScan; units: Units }) {
  // A name that depends on the source is used only when both scans share the source.
  const source = a.source === b.source ? a.source : undefined
  const groups = new Map<FieldSection, { metric: ScanMetricInfo; field: FieldDef; before: number | undefined; after: number | undefined }[]>()
  for (const field of VALUE_FIELDS) {
    const metric = METRIC_BY_KEY.get(field.id)
    const before = numberAt(a, field.id)
    const after = numberAt(b, field.id)
    if (!metric || metric.key === 'heightCm' || (before === undefined && after === undefined)) continue
    // Weight leads the composition, as it does on the report.
    const section = field.section === 'basics' ? 'composition' : field.section
    groups.set(section, [...(groups.get(section) ?? []), { metric, field, before, after }])
  }
  if (groups.size === 0) return null
  const cell = 'py-2.5 pl-2 text-right tabular-nums whitespace-nowrap'
  return (
    <section>
      <SectionHeader eyebrow="Every value" />
      <Card padding="none" className="px-4 py-1">
        <table className="w-full text-sm">
          <thead>
            <tr className="tick">
              <th className="py-2.5 text-left font-medium">Measurement</th>
              <th className={`${cell} font-medium`}>{formatDate(a.day, 'short')}</th>
              <th className={`${cell} font-medium`}>{formatDate(b.day, 'short')}</th>
              <th className={`${cell} font-medium`}>Change</th>
            </tr>
          </thead>
          {[...groups].map(([section, rows]) => (
            <tbody key={section} className="divide-y divide-line border-t border-line" data-section={section}>
              <tr>
                <th colSpan={4} scope="rowgroup" className="eyebrow pt-4 pb-2 text-left font-medium text-fg">
                  {SECTION_LABELS[section]}
                </th>
              </tr>
              {rows.map(({ metric, field, before, after }) => {
                const unit = unitText(field.unit, units)
                const { name, code } = readName(metric.key, source)
                const change = before !== undefined && after !== undefined ? toDisplay(field.unit, after - before, units) : undefined
                return (
                  <tr key={metric.key} data-metric={metric.key}>
                    <th scope="row" className="w-full max-w-0 py-2.5 text-left font-normal text-fg-2">
                      <span className="block truncate">{name}</span>
                      {/* The unit, and the abbreviation a printed report uses for the same thing. */}
                      {unit || code ? <span className="unit block truncate">{[code, unit].filter(Boolean).join(' · ')}</span> : null}
                    </th>
                    <td className={`${cell} text-fg-2`}>{formatField(field, before, units)}</td>
                    <td className={`${cell} font-medium text-fg`}>{formatField(field, after, units)}</td>
                    <td className={cell}>
                      <Change value={change} decimals={changeDecimals(field)} better={metric.better} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          ))}
        </table>
      </Card>
    </section>
  )
}
