import { FileText, Pencil, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useAttachments, useLabReport, useSettings } from '@/data/hooks'
import { labsRepo, type LabReportInput } from '@/data/repos'
import type { LabReport } from '@/data/types'
import { Button } from '@/ui/Button'
import { confirm } from '@/ui/confirm'
import { formatCount, formatDate, formatNumber } from '@/ui/format'
import { IconTile } from '@/ui/IconTile'
import { List, ListRow } from '@/ui/ListRow'
import { Sheet } from '@/ui/Sheet'
import { Skeleton, SkeletonGroup, SkeletonRow } from '@/ui/Skeleton'
import { SwitchRow } from '@/ui/Switch'
import { TextArea, TextField } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { markerPath, SOURCE_LABELS, summarizeMarkers } from '../lib/markers'
import { formatResult, prettyUnit } from '../lib/units'
import { DayField } from './DayField'
import { FORM_ACTIONS, FORM_SCROLL, FORM_SHEET_BODY } from './ResultSheet'
import { StatusBadge } from './StatusBadge'

function fileSize(bytes: number): string {
  return bytes >= 1_000_000 ? `${formatNumber(bytes / 1_000_000, { maxDecimals: 1 })} MB` : `${formatNumber(Math.max(1, bytes / 1000))} KB`
}

export interface ReportSheetProps {
  /** Report to show. `null` closes the sheet. */
  reportId: string | null
  onOpenChange: (open: boolean) => void
}

/** One lab report: when and where, its results with their status, the stored original, edit and delete. */
export function ReportSheet({ reportId, onOpenChange }: ReportSheetProps) {
  const settings = useSettings()
  const navigate = useNavigate()
  // Keep the last report while the sheet slides away.
  const [shownId, setShownId] = useState(reportId)
  if (reportId && reportId !== shownId) setShownId(reportId)
  const stored = useLabReport(shownId ?? undefined)
  const attachments = useAttachments('labReport', shownId ?? undefined)
  const [editing, setEditing] = useState(false)

  const markers = useMemo(() => summarizeMarkers(stored?.results ?? [], { sex: settings.profile.sex }), [stored, settings.profile.sex])
  const report = stored?.report
  const original = attachments?.[0]

  const remove = async () => {
    if (!report) return
    const ok = await confirm({
      title: 'Delete this report?',
      description: `${formatCount(stored.results.length, 'result')} from ${formatDate(report.day, 'medium')} will be removed${original ? ', with the stored PDF' : ''}.`,
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    onOpenChange(false)
    await labsRepo.removeReport(report.id)
    toast('Report deleted')
  }

  const openOriginal = () => {
    if (!original) return
    const url = URL.createObjectURL(original.blob)
    window.open(url, '_blank', 'noopener')
    // The tab has its own reference once it has loaded.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  return (
    <Sheet
      open={reportId !== null}
      onOpenChange={onOpenChange}
      title={report ? formatDate(report.day, 'medium') : 'Lab report'}
      description={report ? [report.lab ?? 'No laboratory given', SOURCE_LABELS[report.source], report.fasting ? 'Fasting' : null].filter(Boolean).join(' · ') : undefined}
      size="full"
    >
      {stored === undefined ? (
        <SkeletonGroup>
          <Skeleton className="h-4 w-40" />
          <List className="mt-4">
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </List>
        </SkeletonGroup>
      ) : stored === null || !report ? (
        <p className="py-6 text-center text-sm text-fg-2">This report no longer exists.</p>
      ) : (
        <div className="flex flex-col gap-5 pb-2">
          <div className="flex gap-3">
            <Button size="sm" leading={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
              Edit details
            </Button>
            <Button size="sm" variant="danger" leading={<Trash2 className="size-4" />} onClick={() => void remove()}>
              Delete
            </Button>
          </div>

          {report.note ? (
            <section>
              <h3 className="eyebrow mb-2">Notes</h3>
              <p className="text-sm whitespace-pre-line text-fg-2 select-text">{report.note}</p>
            </section>
          ) : null}

          <section>
            <h3 className="eyebrow mb-2">{formatCount(markers.length, 'result')}</h3>
            {markers.length === 0 ? (
              <p className="text-sm text-fg-2">No results are stored with this report.</p>
            ) : (
              <List variant="plain">
                {markers.map((marker) => (
                  <ListRow
                    key={marker.markerId}
                    title={marker.name}
                    subtitle={`${formatResult(marker.def, marker.latest, marker.unit)} ${prettyUnit(marker.unit)}`.trim()}
                    trailing={<StatusBadge status={marker.status} />}
                    chevron
                    onClick={() => {
                      onOpenChange(false)
                      void navigate(markerPath(marker.markerId))
                    }}
                  />
                ))}
              </List>
            )}
          </section>

          {original ? (
            <section>
              <h3 className="eyebrow mb-2">Original document</h3>
              <List>
                <ListRow
                  leading={
                    <IconTile>
                      <FileText />
                    </IconTile>
                  }
                  title={original.name}
                  subtitle={`${fileSize(original.size)} · kept on this device`}
                  chevron
                  onClick={openOriginal}
                />
              </List>
            </section>
          ) : null}

          <ReportDetailsSheet key={`${report.id}-${report.updatedAt}`} report={report} open={editing} onOpenChange={setEditing} weekStartsOn={settings.weekStartsOn} />
        </div>
      )}
    </Sheet>
  )
}

function ReportDetailsSheet({ report, open, onOpenChange, weekStartsOn }: { report: LabReport; open: boolean; onOpenChange: (open: boolean) => void; weekStartsOn: 0 | 1 }) {
  const [day, setDay] = useState(report.day)
  const [lab, setLab] = useState(report.lab ?? '')
  const [fasting, setFasting] = useState(report.fasting ?? false)
  const [note, setNote] = useState(report.note ?? '')
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      // An emptied field is cleared, not kept.
      const patch: LabReportInput = { day, fasting, lab: lab.trim() || undefined, note: note.trim() || undefined }
      await labsRepo.updateReport(report.id, patch)
      toast.success('Report updated')
      onOpenChange(false)
    } catch {
      toast.error('Could not save the report')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Report details" nested padded={false} bodyClassName={FORM_SHEET_BODY}>
      <div className={FORM_SCROLL}>
        <DayField label="Collected" title="Day the sample was taken" value={day} onChange={setDay} nested weekStartsOn={weekStartsOn} />
        <TextField label="Laboratory" autoComplete="off" placeholder="Optional" value={lab} onChange={setLab} />
        <List>
          <SwitchRow title="Fasting sample" subtitle="Taken after an overnight fast" checked={fasting} onChange={setFasting} />
        </List>
        <TextArea label="Notes" placeholder="Optional" value={note} onChange={setNote} />
      </div>
      <div className={FORM_ACTIONS}>
        <Button variant="primary" block loading={saving} onClick={() => void save()}>
          Save changes
        </Button>
      </div>
    </Sheet>
  )
}
