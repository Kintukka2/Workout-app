import { Upload } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useSettings } from '@/data/hooks'
import { restoreBackup, type BackupSummary, type DataRowCounts, type ParsedBackup } from '@/data/io'
import { META_KEYS, metaRepo } from '@/data/repos'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { confirm } from '@/ui/confirm'
import { formatCount, formatDateTime, formatNumber, formatRelativeTime } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { Screen } from '@/ui/Screen'
import { toast } from '@/ui/toast'
import { Groups } from '../../components/Group'
import { hour12Of } from '../../preferences'
import { syncFeedbackFromSettings } from '../syncFeedback'
import { groupTableCounts } from '../tables'
import { useDataOverview } from '../useDataOverview'
import { atLeast, useBlockLeaving } from './flow'
import { DoneHero, Figures, FileLine, Notes, WorkingScreen, type ImportFrame } from './parts'

type RestoreMode = 'replace' | 'merge'

export interface BackupRestoreProps {
  frame: ImportFrame
  fileName: string
  /** A backup that passed validation. */
  parsed: Extract<ParsedBackup, { ok: true }>
  onChooseAnother: () => void
}

type Stage = { step: 'preview' } | { step: 'working' } | { step: 'done'; summary: BackupSummary; mode: RestoreMode }

const MODES: { value: RestoreMode; title: string; body: string }[] = [
  {
    value: 'replace',
    title: 'Replace everything',
    body: 'Erase what is on this device, then load the backup. Afterwards SOMA holds exactly what the file holds.',
  },
  {
    value: 'merge',
    title: 'Merge',
    body: 'Keep what is here and add the backup to it. Where both have the same entry, the backup wins.',
  },
]

/** A SOMA backup from preview to summary. Nothing is written until Restore is pressed, and confirmed if it erases data. */
export function BackupRestore({ frame, fileName, parsed, onChooseAnother }: BackupRestoreProps) {
  const navigate = useNavigate()
  const settings = useSettings()
  const overview = useDataOverview()
  const [mode, setMode] = useState<RestoreMode>('replace')
  const [stage, setStage] = useState<Stage>({ step: 'preview' })
  useBlockLeaving(stage.step === 'working')

  const { summary, backup, skipped } = parsed
  const current = overview?.rows ?? 0
  const empty = summary.total === 0

  const run = async () => {
    if (mode === 'replace' && current > 0) {
      const workouts = overview?.counts.workouts ?? 0
      const ok = await confirm({
        title: 'Erase this device and load the backup?',
        description:
          workouts > 0
            ? `${formatCount(workouts, 'workout')} and everything else now in SOMA is erased first. This cannot be undone.`
            : 'Everything now in SOMA is erased first. This cannot be undone.',
        confirmLabel: 'Replace',
        tone: 'danger',
      })
      if (!ok) return
    }
    setStage({ step: 'working' })
    try {
      const restored = await atLeast(900, restoreBackup(backup, { mode }))
      // After a full replace the device holds exactly this file, so there is a backup of it as of now.
      if (mode === 'replace') await metaRepo.set(META_KEYS.lastBackupAt, Date.now())
      await syncFeedbackFromSettings()
      haptics.success()
      setStage({ step: 'done', summary: restored, mode })
    } catch {
      setStage({ step: 'preview' })
      toast.error('The backup could not be restored', { description: 'The database refused the write. Nothing was changed.' })
    }
  }

  const leave = () => {
    const index = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (index > 0) void navigate(-1)
    else void navigate(frame.back, { replace: true })
  }

  if (stage.step === 'working') {
    return <WorkingScreen frame={frame} count={summary.total} noun="rows" detail={mode === 'replace' ? 'Replacing the database' : 'Merging the backup'} />
  }

  if (stage.step === 'done') {
    return (
      <Screen
        title={frame.title}
        eyebrow={frame.eyebrow}
        back={false}
        footer={
          <Button variant="primary" block onClick={leave} data-testid="import-finish">
            Done
          </Button>
        }
      >
        <Groups>
          <DoneHero
            count={stage.summary.total}
            noun={stage.summary.total === 1 ? 'row restored' : 'rows restored'}
            caption={
              stage.mode === 'replace'
                ? `SOMA now holds what it held on ${formatDateTime(stage.summary.exportedAt, hour12Of(settings))}.`
                : 'The backup was added to what was already here.'
            }
          />
          {overview ? <CountGroups title="Now in SOMA" counts={overview.counts} testId="restored-counts" /> : null}
        </Groups>
      </Screen>
    )
  }

  return (
    <Screen
      title={frame.title}
      eyebrow={frame.eyebrow}
      back={frame.back}
      footer={
        empty ? (
          <Button block leading={<Upload className="size-5" />} onClick={onChooseAnother}>
            Choose another file
          </Button>
        ) : (
          <Button variant="primary" block onClick={() => void run()} data-testid="import-commit">
            Restore backup
          </Button>
        )
      }
    >
      <Groups>
        <Card variant="hero" padding="lg" data-testid="import-preview">
          <FileLine kind="backup" fileName={fileName} />
          <div className="eyebrow mt-5">Saved</div>
          <div className="mt-1 text-lg font-semibold text-fg">{formatDateTime(summary.exportedAt, hour12Of(settings))}</div>
          <p className="mt-0.5 text-sm text-fg-2">{formatRelativeTime(summary.exportedAt)}</p>
          <Figures
            className="mt-5 border-t border-line pt-4"
            items={[
              { label: 'Workouts', value: summary.counts.workouts },
              { label: 'Routines', value: summary.counts.routines },
              { label: 'All rows', value: summary.total },
            ]}
          />
        </Card>

        {empty ? (
          <p className="px-1 text-pretty text-sm text-fg-2">This backup is valid but empty: there is nothing in it to restore.</p>
        ) : (
          <>
            <CountGroups title="In this backup" counts={summary.counts} testId="backup-counts" />

            <section aria-labelledby="restore-mode">
              <h2 id="restore-mode" className="eyebrow mb-2.5 px-1">
                How to restore
              </h2>
              <div role="radiogroup" aria-labelledby="restore-mode" className="flex flex-col gap-2">
                {MODES.map((option) => {
                  const selected = option.value === mode
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        if (!selected) haptics.select()
                        setMode(option.value)
                      }}
                      className={cn(
                        'press hl flex items-start gap-3 rounded-lg border p-4 text-left',
                        selected ? 'border-fg/45 bg-surface-2' : 'border-line bg-surface-1 active:bg-surface-2',
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-[1.5px]',
                          selected ? 'border-fg' : 'border-fg-3',
                        )}
                      >
                        <span className={cn('size-2.5 rounded-full bg-fg transition-[scale] duration-(--dur-spring) ease-spring', selected ? 'scale-100' : 'scale-0')} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-base font-medium text-fg">{option.title}</span>
                        <span className="mt-0.5 block text-pretty text-sm text-fg-2">{option.body}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
              {mode === 'replace' && current > 0 ? (
                <p className="mt-2.5 px-1 text-pretty text-xs leading-[1.5] text-coral" data-testid="restore-warning">
                  {formatNumber(current)} entries now on this device will be erased. A workout in progress is kept.
                </p>
              ) : null}
            </section>
          </>
        )}

        <Notes title="Left out" notes={skipped.length > 0 ? [`${formatCount(skipped.length, 'invalid row')} will not be restored.`, ...skipped.slice(0, 5)] : []} />
      </Groups>
    </Screen>
  )
}

/** Row counts by area: what a backup holds, or what the database holds after a restore. */
function CountGroups({ title, counts, testId }: { title: string; counts: Partial<DataRowCounts>; testId: string }) {
  const groups = groupTableCounts(counts, { includeQuiet: true })
  if (groups.length === 0) return null
  return (
    <section data-testid={testId}>
      <h2 className="eyebrow mb-2.5 px-1">{title}</h2>
      <Card padding="none">
        {groups.map((group) => (
          <div key={group.group} className="border-b border-line px-4 py-3.5 last:border-b-0">
            <div className="tick mb-2">{group.label}</div>
            <dl className="flex flex-col gap-1.5">
              {group.rows.map((row) => (
                <div key={row.name} className="flex items-baseline justify-between gap-3" data-table={row.name}>
                  <dt className="min-w-0 truncate text-sm text-fg">{row.label}</dt>
                  <dd className="font-mono text-sm text-fg-2">{formatNumber(row.count)}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </Card>
    </section>
  )
}
