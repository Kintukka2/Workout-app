import { ChevronRight, FileUp, FileWarning, FolderOpen, Lock, PenLine, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useScans, useSettings } from '@/data/hooks'
import { Button, Card, EmptyState, IconButton, Screen, SegmentedControl, Spinner, StatusPill, SwitchRow, confirm, haptics, toast, useToday } from '@/ui'
import { formatCount, formatDate, formatNumber } from '@/ui/format'
import { SourceBadge } from './components/parts'
import { commitImport, resolveImport, useScanImport, type ImportAction, type ResolvedItem } from './import/session'
import { coreOf, formatBytes } from './scan/derive'
import { formatField } from './scan/fields'
import { reviewScan } from './scan/review'

const ACTIONS: { value: ImportAction; label: string }[] = [
  { value: 'skip', label: 'Skip' },
  { value: 'replace', label: 'Replace' },
  { value: 'save', label: 'Keep both' },
]

/**
 * `/body/scans/import`: pick report PDFs, see what was read from each, open
 * any of them to check and correct every field, then save them together.
 */
export function Component() {
  const { units } = useSettings()
  const today = useToday()
  const stored = useScans()
  const items = useScanImport((state) => state.items)
  const keepOriginals = useScanImport((state) => state.keepOriginals)
  const input = useRef<HTMLInputElement>(null)
  const [saving, setSaving] = useState(false)
  const navigate = useNavigate()

  const resolved = useMemo(() => resolveImport(items, stored ?? []), [items, stored])
  const reading = items.some((item) => item.status === 'reading')
  const toSave = resolved.filter((entry) => entry.item.status === 'ready' && entry.action !== 'skip')
  const repeats = resolved.filter((entry) => entry.duplicate || entry.repeats).length
  const failed = items.filter((item) => item.status === 'failed').length
  const bytes = toSave.reduce((sum, entry) => sum + (entry.item.file?.size ?? 0), 0)

  const pick = () => input.current?.click()
  const add = (files: FileList | null) => {
    const list = [...(files ?? [])]
    if (list.length > 0) void useScanImport.getState().add(list)
  }

  const leave = async () => {
    if (items.some((item) => item.status === 'ready')) {
      const ok = await confirm({ title: 'Leave without saving?', description: 'What was read from these files will be forgotten. The files themselves are untouched.', confirmLabel: 'Leave', tone: 'danger' })
      if (!ok) return
    }
    useScanImport.getState().clear()
    const index = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (index > 0) void navigate(-1)
    else void navigate('/body/scans', { replace: true })
  }

  const save = async () => {
    setSaving(true)
    try {
      const result = await commitImport(resolved, keepOriginals)
      const count = result.saved + result.replaced
      toast.success(`${formatCount(count, 'scan')} saved`, {
        description: [result.replaced ? `${result.replaced} replaced` : null, result.skipped ? `${result.skipped} skipped` : null].filter(Boolean).join(' · ') || undefined,
      })
      void navigate(result.ids.length === 1 ? `/body/scans/${result.ids[0]}` : '/body/scans', { replace: true })
    } catch {
      toast.error('The scans could not be saved')
      setSaving(false)
    }
  }

  const fileInput = (
    <input
      ref={input}
      data-testid="scan-files"
      type="file"
      accept="application/pdf,.pdf"
      multiple
      hidden
      onChange={(event) => {
        add(event.target.files)
        event.target.value = ''
      }}
    />
  )

  if (items.length === 0) {
    return (
      <Screen title="Import scans" back="/body/scans">
        <EmptyState
          size="page"
          icon={<FileUp />}
          title="Import scan reports"
          body="Pick one PDF or many: Evolt 360 reports and DEXA results. Every value is read on this device and shown for you to check before anything is saved."
          action={
            <div className="flex flex-col items-center gap-2">
              <Button variant="primary" leading={<FolderOpen className="size-5" />} onClick={pick}>
                Choose PDFs
              </Button>
              <Button asChild variant="ghost" size="sm" leading={<PenLine className="size-4" />}>
                <Link to="/body/scans/new">Enter one by hand</Link>
              </Button>
              <span className="tick mt-3 flex items-center gap-1.5">
                <Lock aria-hidden className="size-3" />
                Nothing is uploaded
              </span>
            </div>
          }
        />
        {fileInput}
      </Screen>
    )
  }

  return (
    <Screen
      title="Import scans"
      eyebrow={reading ? `Reading ${formatCount(items.length, 'file')}` : `${formatCount(items.length, 'file')}${repeats ? ` · ${repeats} already here` : ''}${failed ? ` · ${failed} unreadable` : ''}`}
      back="/body/scans"
      onBack={() => void leave()}
      footer={
        <Button variant="primary" block loading={saving} disabled={reading || toSave.length === 0} onClick={() => void save()}>
          {reading ? 'Reading files' : toSave.length === 0 ? 'Nothing to save' : `Save ${formatCount(toSave.length, 'scan')}`}
        </Button>
      }
    >
      <div className="flex flex-col gap-3 pb-2">
        {resolved.map((entry) => (
          <ItemCard key={entry.item.id} entry={entry} units={units} today={today} />
        ))}

        <Button leading={<FolderOpen className="size-5" />} onClick={pick} className="mt-2">
          Add more files
        </Button>

        <Card padding="none" className="mt-2">
          <SwitchRow
            title="Keep the PDFs"
            subtitle={bytes > 0 && keepOriginals ? `Stored with each scan, ${formatBytes(bytes)} on this device` : 'Store each report next to its scan'}
            checked={keepOriginals}
            onChange={(keep) => useScanImport.getState().setKeepOriginals(keep)}
          />
        </Card>
      </div>
      {fileInput}
    </Screen>
  )
}

function ItemCard({ entry, units, today }: { entry: ResolvedItem; units: { weight: 'kg' | 'lb'; length: 'cm' | 'in' }; today: string }) {
  const { item, duplicate, repeats, action, undated } = entry
  const { remove, choose } = useScanImport.getState()

  if (item.status === 'reading') {
    return (
      <Card padding="md" className="flex items-center gap-3">
        <Spinner className="shrink-0 text-fg-2" label="Reading" />
        <div className="min-w-0">
          <div className="truncate text-base font-medium text-fg">{item.fileName}</div>
          <div className="text-sm text-fg-2">Reading</div>
        </div>
      </Card>
    )
  }

  if (item.status === 'failed' || !item.doc) {
    return (
      <Card padding="md" className="flex items-center gap-3">
        <FileWarning aria-hidden className="size-5 shrink-0 text-coral" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-medium text-fg">{item.fileName}</div>
          <div className="text-sm text-pretty text-fg-2">{item.error ?? 'This file could not be read.'}</div>
        </div>
        <IconButton label={`Remove ${item.fileName}`} size="sm" onClick={() => remove(item.id)}>
          <X />
        </IconButton>
      </Card>
    )
  }

  const doc = item.doc
  const core = coreOf(doc)
  const issues = reviewScan(doc, item.notes, today)
  const skipped = action === 'skip'
  const mass = { unit: 'kg', decimals: 1 } as const
  const summary = [
    core.weightKg !== undefined ? `${formatField(mass, core.weightKg, units)} ${units.weight}` : null,
    core.bodyFatPct !== undefined ? `${formatNumber(core.bodyFatPct, { decimals: 1 })}%` : null,
    core.leanKg !== undefined ? `lean ${formatField(mass, core.leanKg, units)} ${units.weight}` : null,
  ].filter(Boolean)

  return (
    <Card padding="none" data-import-item={item.status} className={skipped ? 'opacity-70' : undefined}>
      <Link
        to={`/body/scans/import/${item.id}`}
        onClick={() => haptics.tap()}
        className="flex items-center gap-3 px-4 py-3.5 transition-colors duration-(--dur-base) ease-out active:bg-white/5"
        aria-label={`Review the scan of ${doc.day ? formatDate(doc.day, 'medium') : 'an unknown date'}`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <span className="truncate text-base font-semibold text-fg">{doc.day ? formatDate(doc.day, 'medium') : 'No date'}</span>
            <SourceBadge source={doc.source} />
          </div>
          <div className="mt-1 truncate text-sm text-fg-2">{summary.length > 0 ? summary.join(' · ') : 'No composition values read'}</div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {issues.length > 0 ? (
              <StatusPill size="sm" tone="amber">
                {issues.length} to check
              </StatusPill>
            ) : (
              <StatusPill size="sm" tone="mint">
                All read
              </StatusPill>
            )}
            {undated ? (
              <StatusPill size="sm" tone="coral">
                Needs a date
              </StatusPill>
            ) : duplicate ? (
              <StatusPill size="sm" variant="outline">
                Already saved
              </StatusPill>
            ) : repeats ? (
              <StatusPill size="sm" variant="outline">
                Same as another file
              </StatusPill>
            ) : null}
            <span className="tick min-w-0 truncate normal-case">{item.fileName}</span>
          </div>
        </div>
        <ChevronRight aria-hidden className="size-[18px] shrink-0 text-fg-3" />
      </Link>

      {duplicate || repeats ? (
        <div className="border-t border-line px-4 py-3">
          <div className="mb-2 text-xs text-pretty text-fg-2">
            {duplicate
              ? `A scan from this source on ${formatDate(duplicate.day, 'medium')} is already saved.`
              : `Another file in this import is the same source and day.`}
          </div>
          <SegmentedControl
            size="sm"
            block
            label="What to do with this scan"
            value={action}
            onChange={(next) => choose(item.id, next)}
            options={duplicate ? ACTIONS : ACTIONS.filter((option) => option.value !== 'replace')}
          />
        </div>
      ) : null}
    </Card>
  )
}
