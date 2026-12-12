import { FileText, FileUp, Info, PenLine, Plus, TestTubeDiagonal } from 'lucide-react'
import { Fragment, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useBiomarkerResults, useLabReports, useSettings } from '@/data/hooks'
import type { BiomarkerResult, LabReport } from '@/data/types'
import { BIOMARKER_DISCLAIMER } from '@/domain/biomarkers'
import { useUiPref } from '@/state'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Chip, ChipRow } from '@/ui/Chip'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount, formatDate } from '@/ui/format'
import { IconButton } from '@/ui/IconButton'
import { IconTile } from '@/ui/IconTile'
import { List, ListRow } from '@/ui/ListRow'
import { Num } from '@/ui/Num'
import { Screen } from '@/ui/Screen'
import { SectionHeader } from '@/ui/SectionHeader'
import { SegmentedBar, type BarSegment } from '@/ui/SegmentedBar'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Sheet } from '@/ui/Sheet'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { MarkerTile } from './components/MarkerTile'
import { ReportSheet } from './components/ReportSheet'
import { ResultSheet } from './components/ResultSheet'
import { useImportSession } from './lib/importSession'
import {
  countMarkers,
  filterMarkers,
  groupMarkers,
  isOutOfRange,
  SOURCE_LABELS,
  STATUS_LOOK,
  summarizeMarkers,
  type MarkerCategory,
  type MarkerChoice,
  type MarkerFilter,
  type MarkerSummary,
  type OverviewCounts,
} from './lib/markers'

/** `/body/vitals`: every marker with a result, against its range. */
export function Component() {
  const settings = useSettings()
  const results = useBiomarkerResults()
  const reports = useLabReports()
  const [units] = useUiPref<Record<string, string>>('vitals.units', {})
  const [filter, setFilter] = useUiPref<MarkerFilter>('vitals.filter', 'all')
  const [category, setCategory] = useState<MarkerCategory | 'all'>('all')
  const [adding, setAdding] = useState(false)
  const [entering, setEntering] = useState(false)
  const [reportId, setReportId] = useState<string | null>(null)

  const markers = useMemo(() => (results ? summarizeMarkers(results, { sex: settings.profile.sex, units }) : undefined), [results, settings.profile.sex, units])
  const custom = useMemo<MarkerChoice[]>(() => (markers ?? []).filter((m) => !m.def).map((m) => ({ markerId: m.markerId, name: m.name })), [markers])

  // The neutral header button: lime is for a screen's one primary action, and this screen is for reading.
  const addButton = (
    <IconButton label="Add results" onClick={() => setAdding(true)}>
      <Plus />
    </IconButton>
  )

  return (
    <Screen title="Vitals" eyebrow="Blood markers" back="/body" actions={markers && markers.length > 0 ? addButton : undefined}>
      {markers === undefined || reports === undefined ? (
        <OverviewSkeleton />
      ) : markers.length === 0 ? (
        <EmptyOverview onImport={() => setAdding(true)} onEnter={() => setEntering(true)} hasReports={reports.length > 0} />
      ) : (
        <Overview
          markers={markers}
          reports={reports}
          results={results ?? []}
          filter={filter}
          onFilter={setFilter}
          category={category}
          onCategory={setCategory}
          onOpenReport={setReportId}
        />
      )}

      <AddSheet
        open={adding}
        onOpenChange={setAdding}
        onEnter={() => {
          setAdding(false)
          setEntering(true)
        }}
      />
      <ResultSheet open={entering} onOpenChange={setEntering} custom={custom} />
      <ReportSheet reportId={reportId} onOpenChange={(open) => !open && setReportId(null)} />
    </Screen>
  )
}

// ── Overview ────────────────────────────────────────────────────────────────

interface OverviewProps {
  markers: MarkerSummary[]
  reports: LabReport[]
  results: BiomarkerResult[]
  filter: MarkerFilter
  onFilter: (filter: MarkerFilter) => void
  category: MarkerCategory | 'all'
  onCategory: (category: MarkerCategory | 'all') => void
  onOpenReport: (id: string) => void
}

function Overview({ markers, reports, results, filter, onFilter, category, onCategory, onOpenReport }: OverviewProps) {
  const counts = useMemo(() => countMarkers(markers), [markers])
  const allGroups = useMemo(() => groupMarkers(filterMarkers(markers, filter)), [markers, filter])
  // A category that the filter emptied falls back to all of them.
  const shownCategory = category !== 'all' && allGroups.some((g) => g.category === category) ? category : 'all'
  const groups = shownCategory === 'all' ? allGroups : allGroups.filter((g) => g.category === shownCategory)
  // What needs a look comes first: with everything shown, the out-of-range markers are pinned above the categories.
  const outOfRange = useMemo(() => markers.filter((marker) => isOutOfRange(marker.status)), [markers])
  const pinned = filter === 'all' && shownCategory === 'all' ? outOfRange : []
  const perReport = useMemo(() => {
    const map = new Map<string, number>()
    for (const result of results) map.set(result.reportId, (map.get(result.reportId) ?? 0) + 1)
    return map
  }, [results])
  const count = (n: number) => <span className="ml-1.5 font-mono text-micro text-fg-2 tabular-nums">{n}</span>

  return (
    <div className="stagger flex flex-col">
      <OverviewHero counts={counts} latest={reports[0]} outOfRange={outOfRange} />

      <p className="mt-3 flex items-start gap-2 px-1 text-xs text-pretty text-fg-2">
        <Info aria-hidden className="mt-px size-3.5 shrink-0" />
        <span>{BIOMARKER_DISCLAIMER}</span>
      </p>

      {/* Sticks under the header once the summary has scrolled away. The offset takes up the scroll area's own top padding. */}
      <div className="sticky -top-2 z-(--z-header) -mx-gutter mt-4 bg-ground px-gutter pt-2 pb-1">
        <SegmentedControl
          label="Show"
          size="sm"
          block
          value={filter}
          onChange={onFilter}
          options={[
            { value: 'all', label: <>All{count(counts.total)}</>, ariaLabel: `All, ${counts.total}` },
            { value: 'out', label: <>Out of range{count(counts.outOfRange)}</>, ariaLabel: `Out of range, ${counts.outOfRange}` },
            { value: 'improving', label: <>Improving{count(counts.improving)}</>, ariaLabel: `Improving, ${counts.improving}` },
          ]}
        />
        {allGroups.length > 1 ? (
          <ChipRow className="mt-1.5" role="group" aria-label="Category">
            <Chip size="sm" selected={shownCategory === 'all'} onClick={() => onCategory('all')}>
              All
            </Chip>
            {allGroups.map((group) => (
              <Chip key={group.category} size="sm" selected={shownCategory === group.category} onClick={() => onCategory(shownCategory === group.category ? 'all' : group.category)}>
                {group.label}
              </Chip>
            ))}
          </ChipRow>
        ) : null}
      </div>

      {pinned.length > 0 ? (
        <section className="mt-4" aria-label="Out of range" data-vitals="pinned">
          <SectionHeader eyebrow={`Out of range · ${pinned.length}`} />
          <div className="grid grid-cols-2 gap-3">
            {pinned.map((marker, index) => (
              <MarkerTile key={marker.markerId} marker={marker} wide={pinned.length % 2 === 1 && index === pinned.length - 1} />
            ))}
          </div>
        </section>
      ) : null}

      {groups.length === 0 ? (
        <Card padding="none" className="mt-4">
          {filter === 'out' ? (
            <EmptyState title="Nothing out of range" body="Every marker that has a range sits inside it." />
          ) : (
            <EmptyState title="No marker has improved yet" body="A marker shows here when its latest result moved the right way since the one before." />
          )}
        </Card>
      ) : (
        groups.map((group) => (
          <section key={group.category} className="mt-6 first:mt-4" aria-label={group.label} data-vitals-group={group.category}>
            <SectionHeader
              eyebrow={group.label}
              trailing={group.judged > 0 ? <span className="tick shrink-0">{group.inRange} of {group.judged} in range</span> : undefined}
            />
            <div className="grid grid-cols-2 gap-3">
              {group.markers.map((marker, index) => (
                <MarkerTile key={marker.markerId} marker={marker} wide={group.markers.length % 2 === 1 && index === group.markers.length - 1} />
              ))}
            </div>
          </section>
        ))
      )}

      <section className="mt-8" aria-label="Lab reports">
        <SectionHeader eyebrow="Lab reports" trailing={<span className="tick shrink-0">{formatCount(reports.length, 'report')}</span>} />
        <List inset="leading">
          {reports.map((report) => (
            <ListRow
              key={report.id}
              leading={
                <IconTile>
                  <FileText />
                </IconTile>
              }
              title={formatDate(report.day, 'medium')}
              subtitle={[report.lab ?? SOURCE_LABELS[report.source], formatCount(perReport.get(report.id) ?? 0, 'result')].join(' · ')}
              chevron
              onClick={() => onOpenReport(report.id)}
            />
          ))}
        </List>
      </section>
    </div>
  )
}

/** Up to this many out-of-range markers are named in the summary; more are a count. */
const NAMED_OUT_OF_RANGE = 3

function OverviewHero({ counts, latest, outOfRange }: { counts: OverviewCounts; latest: LabReport | undefined; outOfRange: MarkerSummary[] }) {
  const segments: BarSegment[] = [{ label: 'In range', value: counts.inRange, tone: 'mint' }]
  if (counts.outOfRange > 0) segments.push({ label: 'Out of range', value: counts.outOfRange, tone: 'coral' })
  if (counts.unknown > 0) segments.push({ label: 'No range', value: counts.unknown, tone: 'neutral' })
  return (
    <Card variant="hero" glow="mint" padding="lg">
      <div className="flex items-start justify-between gap-3">
        <span className="eyebrow">In range</span>
        {latest ? <span className="tick text-right">Latest {formatDate(latest.day, 'auto')}</span> : null}
      </div>
      <div className="mt-1.5 flex items-baseline gap-2">
        <Num value={counts.inRange} className="display text-5xl leading-none text-fg" />
        <span className="display text-2xl leading-none text-fg-2">/ {counts.total}</span>
        <span className="ml-1 text-sm text-fg-2">markers</span>
      </div>
      <SegmentedBar
        className="mt-5"
        segments={segments}
        ariaLabel={`${counts.inRange} of ${counts.total} markers in range, ${counts.outOfRange} out of range${counts.unknown ? `, ${counts.unknown} without a range` : ''}`}
      />
      {outOfRange.length > 0 && outOfRange.length <= NAMED_OUT_OF_RANGE ? (
        // Which ones: a count alone sends the reader looking through every category.
        <p className="mt-4 border-t border-line pt-3.5 text-sm text-pretty text-fg-2" data-vitals="out-of-range-names">
          {outOfRange.map((marker, index) => (
            <Fragment key={marker.markerId}>
              {index === 0 ? null : index === outOfRange.length - 1 ? ' and ' : ', '}
              <span className="font-medium text-fg">{marker.name}</span>
            </Fragment>
          ))}{' '}
          {outOfRange.length === 1 ? `is ${STATUS_LOOK[outOfRange[0].status].label.toLowerCase()}` : 'are out of range'}.
        </p>
      ) : null}
    </Card>
  )
}

// ── Adding ──────────────────────────────────────────────────────────────────

/** Two ways in: read a pathology PDF, or type a result. */
function AddSheet({ open, onOpenChange, onEnter }: { open: boolean; onOpenChange: (open: boolean) => void; onEnter: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const setFile = useImportSession((s) => s.setFile)

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Add results">
      <List inset="leading">
        <ListRow
          size="lg"
          wrap
          leading={
            <IconTile>
              <FileUp />
            </IconTile>
          }
          title="Import a pathology PDF"
          subtitle="Read on this device. You check every row before anything is saved."
          chevron
          onClick={() => input.current?.click()}
        />
        <ListRow
          size="lg"
          wrap
          leading={
            <IconTile>
              <PenLine />
            </IconTile>
          }
          title="Enter a result"
          subtitle="Pick a marker, then type its value, unit and date."
          chevron
          onClick={onEnter}
        />
      </List>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        tabIndex={-1}
        aria-label="Pathology PDF"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (!file) return
          setFile(file)
          onOpenChange(false)
          void navigate('/body/vitals/import')
        }}
      />
    </Sheet>
  )
}

// ── States ──────────────────────────────────────────────────────────────────

function EmptyOverview({ onImport, onEnter, hasReports }: { onImport: () => void; onEnter: () => void; hasReports: boolean }) {
  return (
    <div className="flex min-h-full flex-col">
      <EmptyState
        size="page"
        className="flex-1"
        icon={<TestTubeDiagonal />}
        eyebrow="Blood markers"
        title={hasReports ? 'No results stored yet' : 'No lab results yet'}
        body="Vitals keeps your blood test results, shows each one against its reference range and follows it from test to test."
        action={
          <div className="flex flex-col items-stretch gap-3">
            <Button variant="primary" leading={<FileUp className="size-5" />} onClick={onImport}>
              Add results
            </Button>
            <Button variant="ghost" size="sm" onClick={onEnter}>
              Enter one by hand
            </Button>
          </div>
        }
      />
      <p className="flex items-start gap-2 px-1 pb-2 text-xs text-pretty text-fg-2">
        <Info aria-hidden className="mt-px size-3.5 shrink-0" />
        <span>{BIOMARKER_DISCLAIMER}</span>
      </p>
    </div>
  )
}

function OverviewSkeleton() {
  return (
    <SkeletonGroup label="Loading results">
      <Skeleton className="h-44 rounded-xl" />
      <Skeleton className="mt-6 h-9 rounded-full" />
      <div className="mt-6 grid grid-cols-2 gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-40 rounded-lg" />
        ))}
      </div>
    </SkeletonGroup>
  )
}
