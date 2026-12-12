import { Download, FileJson, FileSpreadsheet, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSettings } from '@/data/hooks'
import type { DataRowCounts } from '@/data/io'
import { META_KEYS, metaRepo } from '@/data/repos'
import { toDay } from '@/domain/dates'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount, formatNumber, unitLabel } from '@/ui/format'
import { Sheet } from '@/ui/Sheet'
import { Skeleton } from '@/ui/Skeleton'
import { SwitchRow } from '@/ui/Switch'
import { toast } from '@/ui/toast'
import { canShareFile, formatBytes, saveExport, shareBlob, workoutsCsvFileName } from './files'
import { userDataRows } from './backupStatus'

export type ExportKind = 'backup' | 'csv'

interface Prepared {
  blob: Blob
  fileName: string
  /** One line saying what is in the file. */
  contents: string
  /** For a backup: when it was taken, recorded as the last backup once the file is saved. */
  exportedAt?: number
  /** Nothing worth exporting. */
  empty: boolean
}

export interface ExportSheetProps {
  /** Which export, or `null` when closed. */
  kind: ExportKind | null
  onClose: () => void
  /** Rows per table, for the photo and document switches. */
  counts: DataRowCounts | undefined
}

/**
 * Export a full backup or the workouts as CSV. The file is prepared as soon
 * as the sheet opens, so that Save and Share act on the tap itself (the share
 * sheet needs that) and the size can be shown before anything leaves the app.
 */
export function ExportSheet({ kind, onClose, counts }: ExportSheetProps) {
  const settings = useSettings()
  const [includePhotos, setIncludePhotos] = useState(true)
  const [includeAttachments, setIncludeAttachments] = useState(true)
  // The prepared file, tagged with the request it answers, so an answer to an earlier request is never shown.
  const [result, setResult] = useState<{ key: string; prepared?: Prepared; failed?: boolean } | null>(null)
  const [sharing, setSharing] = useState(false)
  const weightUnit = settings.units.weight
  // Keep showing the last kind while the sheet slides away, so its text does not change on the way out.
  const [shown, setShown] = useState<ExportKind>('backup')
  if (kind && kind !== shown) setShown(kind)

  // Changes with every opening, so a file is never reused from an earlier one (the data may have changed).
  const [opening, setOpening] = useState(0)
  const [wasOpen, setWasOpen] = useState(kind !== null)
  if ((kind !== null) !== wasOpen) {
    setWasOpen(kind !== null)
    if (kind !== null) setOpening((n) => n + 1)
  }
  const requestKey = kind ? `${opening}|${kind}|${includePhotos}|${includeAttachments}|${weightUnit}` : ''
  const current = result?.key === requestKey ? result : null
  const prepared = current?.prepared ?? null
  const failed = current?.failed === true

  useEffect(() => {
    if (!kind) return
    let cancelled = false
    const prepare = async (): Promise<Prepared> => {
      // Fetched when an export is asked for, so the Data screen opens without the import and export code.
      const { backupFileName, exportBackup, exportWorkoutsCsvBlob, serializeBackup, summarizeBackup } = await import('@/data/io')
      if (kind === 'backup') {
        const backup = await exportBackup({ includePhotos, includeAttachments })
        const summary = summarizeBackup(backup)
        const rows = userDataRows(summary.counts)
        return {
          blob: new Blob([serializeBackup(backup)], { type: 'application/json' }),
          fileName: backupFileName(backup.exportedAt),
          contents: `${formatCount(summary.counts.workouts, 'workout')}, ${formatNumber(summary.total)} rows`,
          exportedAt: backup.exportedAt,
          empty: rows === 0,
        }
      }
      const blob = await exportWorkoutsCsvBlob({ weightUnit })
      const text = await blob.text()
      const sets = text === '' ? 0 : Math.max(0, text.split('\n').length - 1)
      return {
        blob,
        fileName: workoutsCsvFileName(toDay()),
        contents: `${formatCount(sets, 'row')}, weights in ${unitLabel(weightUnit)}`,
        empty: sets === 0,
      }
    }
    prepare().then(
      (next) => {
        if (!cancelled) setResult({ key: requestKey, prepared: next })
      },
      () => {
        if (!cancelled) setResult({ key: requestKey, failed: true })
      },
    )
    return () => {
      cancelled = true
    }
  }, [kind, includePhotos, includeAttachments, weightUnit, requestKey])

  const finish = async (title: string, description: string) => {
    if (!prepared) return
    if (prepared.exportedAt !== undefined) await metaRepo.set(META_KEYS.lastBackupAt, prepared.exportedAt).catch(() => undefined)
    toast.success(title, { description })
    onClose()
  }

  const save = async () => {
    if (!prepared) return
    try {
      const where = await saveExport(prepared.blob, prepared.fileName)
      void finish(kind === 'backup' ? 'Backup saved' : 'CSV saved', where)
    } catch {
      toast.error('The file could not be saved', { description: 'Nothing was changed. Try again, or share it instead.' })
    }
  }

  const share = async () => {
    if (!prepared) return
    setSharing(true)
    const outcome = await shareBlob(prepared.blob, prepared.fileName, kind === 'backup' ? 'SOMA backup' : 'SOMA workouts')
    setSharing(false)
    if (outcome.status === 'shared') {
      const renamed = outcome.fileName !== prepared.fileName
      void finish(
        'Sent to the share sheet',
        renamed ? `As ${outcome.fileName}: the share sheet takes text files. Restore reads it all the same.` : outcome.fileName,
      )
    } else if (outcome.status === 'unsupported') {
      toast.error('This device cannot share the file. Save it instead.')
    }
  }

  const shareable = prepared ? canShareFile(prepared.blob, prepared.fileName) : false
  const photos = counts?.photos ?? 0
  const attachments = counts?.attachments ?? 0
  const title = shown === 'csv' ? 'Workouts as CSV' : 'Full backup'

  return (
    <Sheet
      open={kind !== null}
      onOpenChange={(open) => !open && onClose()}
      title={title}
      description={
        shown === 'csv'
          ? 'One row per set, oldest first. Strong and spreadsheets read it.'
          : 'Everything in SOMA as one file. Restoring it brings all of it back.'
      }
      footer={
        prepared && !prepared.empty ? (
          <div className="flex gap-2">
            {shareable ? (
              <Button className="min-w-0 flex-1" loading={sharing} leading={<Share2 className="size-5" />} onClick={() => void share()}>
                Share
              </Button>
            ) : null}
            <Button variant="primary" className="min-w-0 flex-1" leading={<Download className="size-5" />} onClick={() => void save()}>
              Save file
            </Button>
          </div>
        ) : undefined
      }
    >
      {failed ? (
        <EmptyState
          icon={shown === 'csv' ? <FileSpreadsheet /> : <FileJson />}
          title="The file could not be prepared"
          body="Nothing was changed. Close this and try again."
        />
      ) : prepared?.empty ? (
        <EmptyState
          icon={shown === 'csv' ? <FileSpreadsheet /> : <FileJson />}
          title={shown === 'csv' ? 'No workouts to export yet' : 'Nothing to back up yet'}
          body={shown === 'csv' ? 'Finish or import a workout and it will be here.' : 'Log something first. Settings alone are not worth a file.'}
        />
      ) : (
        <div className="flex flex-col gap-4 pt-1">
          <div className="hl flex items-center gap-3 rounded-lg border border-line bg-surface-2 p-4" data-testid="export-file">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-sm bg-white/7 text-fg [&_svg]:size-5">
              {shown === 'csv' ? <FileSpreadsheet /> : <FileJson />}
            </span>
            {prepared ? (
              <div className="min-w-0 flex-1">
                <div className="truncate font-mono text-sm text-fg select-text">{prepared.fileName}</div>
                <div className="mt-0.5 truncate text-sm text-fg-2">
                  {formatBytes(prepared.blob.size)} · {prepared.contents}
                </div>
              </div>
            ) : (
              <div className="flex min-w-0 flex-1 flex-col gap-2" role="status" aria-label="Preparing the file">
                <Skeleton className="h-3.5 w-3/5" />
                <Skeleton className="h-3 w-4/5" />
              </div>
            )}
          </div>

          {shown === 'backup' && (photos > 0 || attachments > 0) ? (
            <div className="hl overflow-hidden rounded-lg border border-line bg-surface-2 [&>*+*]:border-t [&>*+*]:border-line">
              {photos > 0 ? (
                <SwitchRow
                  title="Progress photos"
                  subtitle={`${formatCount(photos, 'photo')}. They make the file larger.`}
                  checked={includePhotos}
                  onChange={setIncludePhotos}
                />
              ) : null}
              {attachments > 0 ? (
                <SwitchRow
                  title="Scan and lab documents"
                  subtitle={`${formatCount(attachments, 'stored original')}`}
                  checked={includeAttachments}
                  onChange={setIncludeAttachments}
                />
              ) : null}
            </div>
          ) : null}

          <p className="text-pretty text-xs leading-[1.5] text-fg-2">
            {shown === 'backup'
              ? 'The file is not encrypted. Keep it somewhere only you can reach, such as your own cloud drive.'
              : 'For moving the whole app, use a full backup instead: the CSV holds workouts only.'}
          </p>
        </div>
      )}
    </Sheet>
  )
}
