import { Info, Plus, SearchX, TestTubeDiagonal } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { getBiomarker } from '@/data/biomarkers'
import { useBiomarkerResults, useLabReports, useSettings } from '@/data/hooks'
import type { BiomarkerDef, BiomarkerRange, BiomarkerResult, LabReport } from '@/data/types'
import { BIOMARKER_DISCLAIMER, evaluateResult, rangeForSex } from '@/domain/biomarkers'
import { dayStart } from '@/domain/dates'
import { useUiPref } from '@/state'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Legend } from '@/ui/charts'
import { EmptyState } from '@/ui/EmptyState'
import { formatDate, formatNumber } from '@/ui/format'
import { IconButton } from '@/ui/IconButton'
import { List, ListRow } from '@/ui/ListRow'
import { Screen } from '@/ui/Screen'
import { SectionHeader } from '@/ui/SectionHeader'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { SwipeRow } from '@/ui/SwipeRow'
import { toast } from '@/ui/toast'
import { HistoryChart } from './components/HistoryChart'
import { ReferenceBar } from './components/ReferenceBar'
import { ResultSheet } from './components/ResultSheet'
import { ChangeMark, StatusBadge } from './components/StatusBadge'
import {
  barScale,
  compactName,
  displayUnits,
  historyScale,
  MARKER_CATEGORY_LABELS,
  markerChange,
  rangeBand,
  SOURCE_LABELS,
  STATUS_LOOK,
  summarizeMarkers,
  type MarkerSummary,
} from './lib/markers'
import { monthTick } from './lib/monthTick'
import { deleteResult } from './lib/store'
import { decimalsFor, formatRange, formatResult, fromCanonical, prettyUnit, rangeInUnit, sameUnit } from './lib/units'

/** `/body/vitals/:markerId`: one marker's history, range and results. */
export function Component() {
  const { markerId = '' } = useParams()
  const settings = useSettings()
  const results = useBiomarkerResults({ markerId })
  const reports = useLabReports()
  const [units, setUnits] = useUiPref<Record<string, string>>('vitals.units', {})
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<BiomarkerResult | null>(null)

  const def = getBiomarker(markerId)
  const marker = useMemo(
    () => (results && results.length > 0 ? summarizeMarkers(results, { sex: settings.profile.sex, units })[0] : undefined),
    [results, settings.profile.sex, units],
  )
  const reportById = useMemo(() => new Map((reports ?? []).map((report) => [report.id, report])), [reports])

  const remove = async (result: BiomarkerResult) => {
    const undo = await deleteResult(result)
    toast.undo('Result deleted', () => void undo())
  }

  // The full name while it fits the header, else the abbreviation.
  const title = marker ? compactName(marker) : def ? compactName({ name: def.name, short: def.short ?? def.name }) : 'Marker'
  const eyebrow = marker ? MARKER_CATEGORY_LABELS[marker.category] : def ? MARKER_CATEGORY_LABELS[def.category] : undefined

  return (
    <Screen
      title={title}
      eyebrow={eyebrow}
      back="/body/vitals"
      actions={
        marker ? (
          <IconButton label="Add result" onClick={() => setAdding(true)}>
            <Plus />
          </IconButton>
        ) : undefined
      }
    >
      {results === undefined ? (
        <MarkerSkeleton />
      ) : marker ? (
        <MarkerDetail
          marker={marker}
          reportById={reportById}
          onUnit={(unit) => setUnits({ ...units, [markerId]: unit })}
          onEdit={setEditing}
          onDelete={(result) => void remove(result)}
        />
      ) : def ? (
        <div className="flex flex-col gap-6">
          <Card padding="none">
            <EmptyState
              icon={<TestTubeDiagonal />}
              title={`No results for ${def.name} yet`}
              body="Add a result to see it against its range and follow it from test to test."
              action={
                <Button variant="primary" leading={<Plus className="size-5" />} onClick={() => setAdding(true)}>
                  Add result
                </Button>
              }
            />
          </Card>
          <About def={def} unit={def.unit} sex={settings.profile.sex} />
          <Disclaimer />
        </div>
      ) : (
        <EmptyState
          size="page"
          icon={<SearchX />}
          title="This marker is not here"
          body="No result is stored under this name: the last one may have been deleted."
          action={
            <Button asChild>
              <Link to="/body/vitals">All markers</Link>
            </Button>
          }
        />
      )}

      <ResultSheet open={adding} onOpenChange={setAdding} markerId={markerId} custom={marker && !marker.def ? [{ markerId, name: marker.name }] : []} />
      <ResultSheet
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        editing={editing ? { result: editing, report: reportById.get(editing.reportId) } : undefined}
        custom={marker && !marker.def ? [{ markerId, name: marker.name }] : []}
        onDelete={(result) => void remove(result)}
      />
    </Screen>
  )
}

// ── Detail ──────────────────────────────────────────────────────────────────

interface MarkerDetailProps {
  marker: MarkerSummary
  reportById: ReadonlyMap<string, LabReport>
  onUnit: (unit: string) => void
  onEdit: (result: BiomarkerResult) => void
  onDelete: (result: BiomarkerResult) => void
}

function MarkerDetail({ marker, reportById, onUnit, onEdit, onDelete }: MarkerDetailProps) {
  const settings = useSettings()
  const { def, latest, evaluation, status, unit } = marker
  const look = STATUS_LOOK[status]
  const unitText = prettyUnit(unit)
  const units = displayUnits(marker)

  // Everything on the screen is shown in the chosen unit; stored values are canonical.
  const shown = (canonical: number): number => (def ? (fromCanonical(def, canonical, unit) ?? canonical) : canonical)
  const shownRange = (range: BiomarkerRange | undefined): BiomarkerRange | undefined => {
    if (!range) return undefined
    return def ? rangeInUnit(def, range, unit) : range
  }
  const number = (value: number): string => formatNumber(value, def ? { decimals: decimalsFor(def, unit) } : { maxDecimals: 2 })

  const canonicalScale = historyScale(marker)
  const scale = { min: shown(canonicalScale.min), max: shown(canonicalScale.max) }
  const range = shownRange(evaluation.range)
  const optimal = shownRange(evaluation.optimal)
  const band = rangeBand(range, scale)
  const barEnds = barScale(shown(latest.value), range, optimal) ?? scale
  const change = markerChange(marker)
  const valueText = formatResult(def, latest, unit)
  // Each result with the tone of its own status: the chart lights the latest one, and whichever is under the finger.
  const points = marker.results.map((result) => ({
    x: dayStart(result.day),
    y: shown(result.value),
    tone: STATUS_LOOK[evaluateResult(def, result, settings.profile.sex).status].tone,
  }))
  const spansYears = marker.results[0]?.day.slice(0, 4) !== latest.day.slice(0, 4)
  const rangeSource = evaluation.rangeSource === 'report' ? 'printed on your report' : 'a typical adult range'

  return (
    <div className="stagger flex flex-col gap-6">
      <Card variant={status === 'unknown' ? 'raised' : 'hero'} glow={look.tone === 'coral' ? 'coral' : 'mint'} padding="lg">
        <div className="flex items-center justify-between gap-3">
          <span className="eyebrow truncate">Latest result</span>
          <StatusBadge status={status} size="md" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="display text-6xl leading-none text-fg">{valueText}</span>
          {unitText ? <span className="unit">{unitText}</span> : null}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-2">
          <span>{formatDate(latest.day, 'medium')}</span>
          {change && marker.trend && marker.previous ? (
            <>
              <span aria-hidden className="text-fg-3">
                ·
              </span>
              <ChangeMark delta={change.delta} text={unitText ? `${change.text} ${unitText}` : change.text} trend={marker.trend} className="text-xs" />
              <span>since {formatDate(marker.previous.day, 'auto')}</span>
            </>
          ) : null}
        </div>

        {range && evaluation.range ? (
          <>
            <ReferenceBar
              className="mt-6"
              value={shown(latest.value)}
              range={range}
              optimal={optimal}
              scale={barEnds}
              status={status}
              format={number}
              label={`${marker.name} ${valueText} ${unitText}, ${look.label}`}
            />
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-line pt-4 text-sm">
              <dt className="text-fg-2">Reference</dt>
              <dd className="text-right text-fg">
                {formatRange(def, evaluation.range, unit)} {unitText}
              </dd>
              {evaluation.optimal ? (
                <>
                  <dt className="text-fg-2">Optimal</dt>
                  <dd className="text-right text-fg">
                    {formatRange(def, evaluation.optimal, unit)} {unitText}
                  </dd>
                </>
              ) : null}
            </dl>
            <p className="mt-2 text-xs text-fg-2">The reference range is {rangeSource}.{evaluation.optimal ? ' The optimal band is a common target, not a diagnosis.' : ''}</p>
          </>
        ) : (
          <p className="mt-5 border-t border-line pt-4 text-sm text-fg-2">
            No reference range is known for this marker. Add the range printed on your report to a result to see where the value sits.
          </p>
        )}
      </Card>

      <section>
        <SectionHeader
          eyebrow="History"
          trailing={
            units.length > 1 ? (
              <SegmentedControl
                label="Unit"
                size="sm"
                value={units.find((u) => sameUnit(u, unit)) ?? units[0] ?? unit}
                onChange={onUnit}
                options={units.map((u) => ({ value: u, label: <span className="normal-case">{prettyUnit(u) || u}</span> }))}
              />
            ) : undefined
          }
        />
        <Card>
          {points.length > 1 ? (
            <HistoryChart
              label={`${marker.name} over time${range ? ' against its reference range' : ''}`}
              points={points}
              height={210}
              domain={[scale.min, scale.max]}
              band={band}
              formatX={spansYears ? monthTick : undefined}
              formatY={number}
              unit={unitText || undefined}
            />
          ) : null}
          {points.length > 1 && range ? (
            <Legend
              className="mt-3"
              items={[
                {
                  label: evaluation.rangeSource === 'report' ? 'Range on your report' : 'Typical range',
                  tone: 'mint',
                  mark: 'block',
                  value: `${formatRange(def, evaluation.range, unit)} ${unitText}`.trim(),
                },
              ]}
            />
          ) : null}
          {points.length > 1 ? null : (
            <p className="py-2 text-sm text-fg-2">One result so far. The next one starts the trend line.</p>
          )}
        </Card>
      </section>

      {def ? <About def={def} unit={unit} sex={settings.profile.sex} /> : null}

      <section>
        <SectionHeader eyebrow={`Results · ${marker.results.length}`} />
        <List>
          {[...marker.results].reverse().map((result) => {
            const report = reportById.get(result.reportId)
            const verdict = evaluateResult(def, result, settings.profile.sex)
            return (
              <SwipeRow key={result.id} onDelete={() => onDelete(result)}>
                <ListRow
                  title={formatDate(result.day, 'medium')}
                  subtitle={report?.lab ?? (report ? SOURCE_LABELS[report.source] : 'No laboratory given')}
                  trailing={
                    <span className="flex flex-col items-end gap-1">
                      <span className="text-base font-medium text-fg">
                        {formatResult(def, result, unit)} <span className="unit">{unitText}</span>
                      </span>
                      <StatusBadge status={verdict.status} />
                    </span>
                  }
                  size="lg"
                  onClick={() => onEdit(result)}
                />
              </SwipeRow>
            )
          })}
        </List>
        <p className="mt-2 px-1 text-xs text-fg-2">Tap a result to edit it. Swipe left to delete.</p>
      </section>

      <Disclaimer />
    </div>
  )
}

/** What the marker is, in the catalogue's words, with its caveat. */
function About({ def, unit, sex }: { def: BiomarkerDef; unit: string; sex: 'male' | 'female' | undefined }) {
  const reference = rangeForSex(def.reference, sex)
  const optimal = rangeForSex(def.optimal, sex)
  const unitText = prettyUnit(unit)
  return (
    <section>
      <SectionHeader eyebrow="About this marker" />
      <Card>
        <h2 className="text-md font-semibold text-fg">{def.name}</h2>
        <p className="mt-1.5 text-sm text-pretty text-fg-2">{def.description}</p>
        {def.better ? <p className="mt-2 text-sm text-fg-2">{def.better === 'lower' ? 'Lower is generally better.' : 'Higher is generally better.'}</p> : null}
        {def.caveat ? (
          <p className="mt-3 flex items-start gap-2 border-t border-line pt-3 text-sm text-pretty text-fg-2">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>{def.caveat}</span>
          </p>
        ) : null}
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-line pt-3 text-sm">
          <dt className="text-fg-2">Typical range</dt>
          <dd className="text-right text-fg">{reference ? `${formatRange(def, reference, unit)} ${unitText}` : 'Varies; none is fixed'}</dd>
          {optimal ? (
            <>
              <dt className="text-fg-2">Optimal band</dt>
              <dd className="text-right text-fg">
                {formatRange(def, optimal, unit)} {unitText}
              </dd>
            </>
          ) : null}
        </dl>
      </Card>
    </section>
  )
}

function Disclaimer() {
  return (
    <p className="flex items-start gap-2 px-1 text-xs text-pretty text-fg-2">
      <Info aria-hidden className="mt-px size-3.5 shrink-0" />
      <span>{BIOMARKER_DISCLAIMER}</span>
    </p>
  )
}

function MarkerSkeleton() {
  return (
    <SkeletonGroup label="Loading marker">
      <Skeleton className="h-64 rounded-xl" />
      <Skeleton className="mt-6 h-56 rounded-lg" />
      <Skeleton className="mt-6 h-32 rounded-lg" />
    </SkeletonGroup>
  )
}
