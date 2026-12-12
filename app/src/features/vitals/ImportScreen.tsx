import { Check, FileUp, FileWarning, Info, ShieldAlert } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useBlocker, useNavigate } from 'react-router'
import { getBiomarker } from '@/data/biomarkers'
import { useSettings } from '@/data/hooks'
import { labsRepo } from '@/data/repos'
import type { Day, Sex } from '@/data/types'
import { BIOMARKER_DISCLAIMER, evaluateBiomarker } from '@/domain/biomarkers'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { confirm } from '@/ui/confirm'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount, formatDate } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { List } from '@/ui/ListRow'
import { ProgressBar } from '@/ui/ProgressBar'
import { Screen } from '@/ui/Screen'
import { SectionHeader } from '@/ui/SectionHeader'
import { Stat } from '@/ui/Stat'
import { StatusPill } from '@/ui/StatusPill'
import { SwitchRow } from '@/ui/Switch'
import { TextField } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { useToday } from '@/ui/useToday'
import { DayField } from './components/DayField'
import { ImportRowSheet } from './components/ImportRowSheet'
import { StatusBadge } from './components/StatusBadge'
import { buildImport, countRows, planImport, printedText, resolveRow, reviewGroup, type ReviewNote, type ReviewRow } from './lib/importPlan'
import { useImportSession } from './lib/importSession'
import { parseLabReport, type ParsedLabReport } from './lib/parseLabReport'
import { extractPdfPages, PdfReadError, type PdfFailure } from './lib/pdfExtract'
import { saveImport } from './lib/store'
import { prettyUnit, toCanonical } from './lib/units'

type Failure = PdfFailure | 'no_rows'

type Phase =
  | { kind: 'pick' }
  | { kind: 'reading'; name: string; page: number; pages: number }
  | { kind: 'failed'; name: string; reason: Failure }
  | { kind: 'review'; file: File; parsed: ParsedLabReport; rows: ReviewRow[] }

const FAILURE_TEXT: Record<Failure, { title: string; body: string }> = {
  password: { title: 'This PDF is locked', body: 'It needs a password. Save a copy without one, or enter the results by hand.' },
  invalid: { title: 'This file could not be read', body: 'It does not look like a PDF, or it is damaged.' },
  no_text: { title: 'No text in this PDF', body: 'It looks like a scan or a photo. Scanned reports have to be typed in.' },
  no_rows: { title: 'No results found', body: 'The PDF has text, but nothing in it reads as a test result.' },
}

/** `/body/vitals/import`: read a pathology PDF, check every row, save. */
export function Component() {
  const navigate = useNavigate()
  const today = useToday()
  const pending = useImportSession((s) => s.file)
  const setPending = useImportSession((s) => s.setFile)
  const [phase, setPhase] = useState<Phase>(() => (pending ? { kind: 'reading', name: pending.name, page: 0, pages: 0 } : { kind: 'pick' }))
  const input = useRef<HTMLInputElement>(null)

  const read = async (file: File) => {
    setPhase({ kind: 'reading', name: file.name, page: 0, pages: 0 })
    try {
      const pages = await extractPdfPages(await file.arrayBuffer(), (page, total) => setPhase({ kind: 'reading', name: file.name, page, pages: total }))
      const parsed = parseLabReport(pages, { today })
      if (parsed.rows.length === 0) {
        setPhase({ kind: 'failed', name: file.name, reason: 'no_rows' })
        return
      }
      const rows = planImport(parsed, await labsRepo.results())
      setPhase({ kind: 'review', file, parsed, rows })
    } catch (error) {
      setPhase({ kind: 'failed', name: file.name, reason: error instanceof PdfReadError ? error.reason : 'invalid' })
    }
  }

  // The file picked on the overview arrives through the session store; take it once.
  const started = useRef(false)
  useEffect(() => {
    if (started.current || !pending) return
    started.current = true
    setPending(null)
    void read(pending)
    // `read` only uses stable setters and today's date.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending])

  // Back to where the import was started from; the overview when it was opened directly.
  const leave = () => {
    const index = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (index > 0) void navigate(-1)
    else void navigate('/body/vitals', { replace: true })
  }

  const choose = (
    <Button variant="primary" leading={<FileUp className="size-5" />} onClick={() => input.current?.click()}>
      Choose a PDF
    </Button>
  )

  return (
    <>
      {phase.kind === 'review' ? (
        <Review key={`${phase.file.name}-${phase.file.lastModified}-${phase.parsed.rows.length}`} file={phase.file} parsed={phase.parsed} initialRows={phase.rows} onLeave={leave} />
      ) : (
        <Screen title="Import" eyebrow="Pathology PDF" back="/body/vitals">
          {phase.kind === 'pick' ? (
            <EmptyState
              size="page"
              icon={<FileUp />}
              title="Import a pathology PDF"
              body="Pick the report as a PDF. It is read on this device, and you check every row before anything is saved."
              action={choose}
            />
          ) : phase.kind === 'reading' ? (
            <div className="flex min-h-[60dvh] flex-col items-center justify-center px-6 text-center" role="status" aria-live="polite">
              <span className="eyebrow">Reading</span>
              <p className="mt-2 max-w-full truncate text-md font-semibold text-fg">{phase.name}</p>
              <p className="mt-1 text-sm text-fg-2">{phase.pages > 0 ? `Page ${phase.page} of ${phase.pages}` : 'Opening the file'}</p>
              <ProgressBar className="mt-5 w-48" size="xs" value={phase.pages > 0 ? phase.page / phase.pages : 0.05} ariaLabel="Reading the PDF" />
            </div>
          ) : (
            <EmptyState
              size="page"
              icon={<FileWarning />}
              eyebrow={phase.name}
              title={FAILURE_TEXT[phase.reason].title}
              body={FAILURE_TEXT[phase.reason].body}
              action={
                <div className="flex flex-col items-stretch gap-3">
                  {choose}
                  <Button variant="ghost" size="sm" onClick={leave}>
                    Back to Vitals
                  </Button>
                </div>
              }
            />
          )}
        </Screen>
      )}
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
          if (file) void read(file)
        }}
      />
    </>
  )
}

// ── Review ──────────────────────────────────────────────────────────────────

const NOTE_TEXT: Record<ReviewNote, string> = {
  duplicate: 'Printed twice',
  saved: 'Already saved',
  unit_assumed: 'Unit not printed',
  unit_unknown: 'Unit does not fit the marker',
  check_value: 'Check this value',
}

interface ReviewProps {
  /** The PDF the rows were read from. */
  file: File
  parsed: ParsedLabReport
  initialRows: ReviewRow[]
  /** Leave the screen: after saving, or when the import is discarded. */
  onLeave: () => void
}

function Review({ file, parsed, initialRows, onLeave }: ReviewProps) {
  const settings = useSettings()
  const today = useToday()
  const [rows, setRows] = useState(initialRows)
  const [lab, setLab] = useState(parsed.lab ?? '')
  const [day, setDay] = useState<Day>(parsed.day ?? today)
  const [fasting, setFasting] = useState(parsed.fasting ?? false)
  const [keepOriginal, setKeepOriginal] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Nothing is saved until Save: leaving by any route (header, system back, a link) asks first.
  const leaving = useRef(false)
  const blocker = useBlocker(() => !leaving.current)
  useEffect(() => {
    if (blocker.state !== 'blocked') return
    let stale = false
    void confirm({ title: 'Discard this import?', description: 'Nothing from the PDF has been saved yet.', confirmLabel: 'Discard', tone: 'danger' }).then((ok) => {
      if (stale) return
      if (ok) {
        leaving.current = true
        blocker.proceed()
      } else {
        blocker.reset()
      }
    })
    return () => {
      stale = true
    }
  }, [blocker])

  const counts = useMemo(() => countRows(rows), [rows])
  const matched = rows.filter((row) => reviewGroup(row) === 'matched')
  const unmatched = rows.filter((row) => reviewGroup(row) === 'unmatched')
  const held = rows.filter((row) => reviewGroup(row) === 'held')
  const editing = rows.find((row) => row.id === editingId) ?? null

  // Matched rows by collection day, newest first. Rows without a day follow the report's day.
  const byDay = useMemo(() => {
    const groups = new Map<Day, ReviewRow[]>()
    for (const row of matched) {
      const key = row.day ?? day
      const list = groups.get(key)
      if (list) list.push(row)
      else groups.set(key, [row])
    }
    return [...groups.entries()].sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
  }, [matched, day])

  const update = (next: ReviewRow) => setRows((current) => current.map((row) => (row.id === next.id ? next : row)))
  const toggle = (row: ReviewRow, include: boolean) => {
    // An unmatched row that is switched on is kept under its own name.
    update({ ...row, include, custom: include && row.kind === 'quantitative' && !row.markerId ? true : row.custom && include })
  }
  const changeDay = (next: Day) => {
    // Rows of the report's own collection move with it; earlier columns keep their dates.
    setRows((current) => current.map((row) => (row.day === day ? { ...row, day: next } : row)))
    setDay(next)
  }

  const save = async () => {
    const planned = buildImport(rows, { day, fasting, ...(lab.trim() ? { lab: lab.trim() } : {}) })
    if (planned.length === 0) return
    setSaving(true)
    try {
      const saved = await saveImport(planned, keepOriginal ? { original: file, originalName: file.name } : {})
      toast.success(`${formatCount(saved.results, 'result')} saved`, saved.reports > 1 ? { description: `In ${saved.reports} reports, one per collection day` } : undefined)
      leaving.current = true
      onLeave()
    } catch {
      toast.error('Could not save the import')
      setSaving(false)
    }
  }

  return (
    <Screen
      title="Review import"
      eyebrow={file.name}
      onBack={onLeave}
      footer={
        <Button variant="primary" block loading={saving} disabled={counts.included === 0} onClick={() => void save()}>
          {counts.included === 0 ? 'Nothing to save' : `Save ${formatCount(counts.included, 'result')}`}
        </Button>
      }
    >
      <div className="flex flex-col gap-6">
        <Card variant="raised" padding="lg">
          <div className="grid grid-cols-3 gap-3">
            <Stat label="To save" value={counts.included} size="md" />
            <Stat label="Unmatched" value={counts.unmatched} size="md" />
            <Stat label="Held back" value={counts.held} size="md" />
          </div>
          <p className="mt-4 border-t border-line pt-3 text-sm text-pretty text-fg-2">
            Check each row against the report. Tap a row to correct it; untick it to leave it out.
          </p>
        </Card>

        <section className="flex flex-col gap-4">
          <SectionHeader eyebrow="Report" className="mb-0" />
          <TextField label="Laboratory" autoComplete="off" placeholder="Optional" value={lab} onChange={setLab} />
          <DayField label="Collected" title="Day the sample was taken" value={day} onChange={changeDay} weekStartsOn={settings.weekStartsOn} />
          {parsed.day ? null : <p className="-mt-2 text-xs text-amber">No collection date was found in the PDF. Set it before saving.</p>}
          <List>
            <SwitchRow title="Fasting sample" subtitle="Taken after an overnight fast" checked={fasting} onChange={setFasting} />
            <SwitchRow title="Keep the PDF with the report" subtitle="Stored on this device and in its backups" checked={keepOriginal} onChange={setKeepOriginal} />
          </List>
        </section>

        {byDay.map(([groupDay, groupRows]) => (
          <section key={groupDay} aria-label={`Results collected ${formatDate(groupDay, 'medium')}`}>
            <SectionHeader
              eyebrow={`Collected ${formatDate(groupDay, 'medium')}`}
              trailing={<span className="tick shrink-0">{groupRows.filter((row) => row.include).length} of {groupRows.length}</span>}
            />
            <List>
              {groupRows.map((row) => (
                <RowItem key={row.id} row={row} sex={settings.profile.sex} onToggle={(include) => toggle(row, include)} onOpen={() => setEditingId(row.id)} />
              ))}
            </List>
          </section>
        ))}

        {unmatched.length > 0 ? (
          <section aria-label="Unmatched rows">
            <SectionHeader eyebrow="Unmatched" trailing={<span className="tick shrink-0">{unmatched.filter((row) => row.include).length} of {unmatched.length}</span>} />
            <p className="mb-3 text-sm text-pretty text-fg-2">
              The catalogue has no marker for these names. Tap a row to map it to a marker, tick it to track it under its own name, or leave it out.
            </p>
            <List>
              {unmatched.map((row) => (
                <RowItem key={row.id} row={row} sex={settings.profile.sex} onToggle={(include) => toggle(row, include)} onOpen={() => setEditingId(row.id)} />
              ))}
            </List>
          </section>
        ) : null}

        {held.length > 0 ? (
          <section aria-label="Held back">
            <SectionHeader eyebrow="Held back" trailing={<span className="tick shrink-0">{held.filter((row) => row.include).length} of {held.length}</span>} />
            <p className="mb-3 flex items-start gap-2 text-sm text-pretty text-fg-2">
              <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span>Results reported in words, and infection screening and similar tests, are left out unless you tick them. Ticked word results are kept as notes on the report.</span>
            </p>
            <List>
              {held.map((row) => (
                <RowItem key={row.id} row={row} sex={settings.profile.sex} onToggle={(include) => toggle(row, include)} onOpen={() => setEditingId(row.id)} />
              ))}
            </List>
          </section>
        ) : null}

        <p className="flex items-start gap-2 px-1 text-xs text-pretty text-fg-2">
          <Info aria-hidden className="mt-px size-3.5 shrink-0" />
          <span>{BIOMARKER_DISCLAIMER}</span>
        </p>
      </div>

      <ImportRowSheet row={editing} fallbackDay={day} onOpenChange={(open) => !open && setEditingId(null)} onChange={update} weekStartsOn={settings.weekStartsOn} />
    </Screen>
  )
}

/** One row of the review: a tick to include it, what it is, what was read, and how it reads against its range. */
function RowItem({ row, sex, onToggle, onOpen }: { row: ReviewRow; sex: Sex | undefined; onToggle: (include: boolean) => void; onOpen: () => void }) {
  const def = row.markerId ? getBiomarker(row.markerId) : undefined
  const resolved = resolveRow(row)
  const title = def?.name ?? row.name
  const printedName = def && def.name.toLowerCase() !== row.name.toLowerCase() ? row.name : undefined

  let badge = null
  if (row.kind === 'quantitative' && resolved) {
    const low = row.refLow === undefined ? undefined : toCanonical(resolved.def, row.refLow, resolved.unit)
    const high = row.refHigh === undefined ? undefined : toCanonical(resolved.def, row.refHigh, resolved.unit)
    const verdict = evaluateBiomarker(resolved.def, resolved.value, { sex, ...(low !== undefined ? { refLow: low } : {}), ...(high !== undefined ? { refHigh: high } : {}) })
    badge = <StatusBadge status={verdict.status} />
  } else if (row.kind === 'quantitative' && row.custom && row.include) {
    badge = <StatusPill size="sm">Own marker</StatusPill>
  }

  // An assumed unit is named, so the owner can see what the value was read as.
  const notes = row.notes.map((note) => (note === 'unit_assumed' && resolved ? `No unit printed, read as ${prettyUnit(resolved.unit)}` : NOTE_TEXT[note]))
  if (row.historical) notes.unshift('Earlier column')
  const detail = [printedName, row.kind === 'quantitative' && (row.refLow !== undefined || row.refHigh !== undefined) ? rangeText(row) : null, ...notes].filter(Boolean).join(' · ')
  const value = row.kind === 'qualitative' ? row.text : `${row.comparator ?? ''}${row.value ?? ''}`

  return (
    <div className={cn('flex min-h-16 items-stretch', !row.include && 'opacity-60')}>
      <div className="flex shrink-0 items-center pl-4">
        <Tick checked={row.include} onChange={onToggle} label={`Include ${title}`} />
      </div>
      <button
        type="button"
        onClick={() => {
          haptics.tap()
          onOpen()
        }}
        aria-label={`${title}, ${printedText(row)}. Edit`}
        className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pr-4 pl-3 text-left transition-colors duration-(--dur-base) ease-out active:bg-white/5"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-medium text-fg">{title}</span>
          {detail ? <span className="mt-0.5 block truncate text-xs text-fg-2">{detail}</span> : null}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-base font-medium text-fg">
            {value} {row.kind === 'quantitative' && row.unit ? <span className="unit">{prettyUnit(row.unit)}</span> : null}
          </span>
          {badge}
        </span>
      </button>
    </div>
  )
}

/**
 * The tick that puts a row in or out of the import. Off-white when on, like
 * every other selected state: the one lime thing on this screen is Save.
 */
function Tick({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => {
        haptics.select()
        onChange(!checked)
      }}
      className={cn(
        'hit relative grid size-6 shrink-0 place-items-center rounded-[7px] border transition-colors duration-(--dur-base) ease-out',
        checked ? 'border-transparent bg-fg text-ink' : 'border-line-strong bg-surface-2',
      )}
    >
      {checked ? <Check aria-hidden className="size-4 animate-pop" strokeWidth={3} /> : null}
    </button>
  )
}

function rangeText(row: ReviewRow): string {
  if (row.refLow !== undefined && row.refHigh !== undefined) return `${row.refLow} – ${row.refHigh}`
  if (row.refHigh !== undefined) return `under ${row.refHigh}`
  return `over ${row.refLow}`
}
