import { ArchiveRestore, Download, FileJson, FileSpreadsheet, FlaskConical, FolderClock, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { confirm } from '@/ui/confirm'
import { formatDate, formatNumber, formatRelativeTime } from '@/ui/format'
import { IconTile } from '@/ui/IconTile'
import { ListRow } from '@/ui/ListRow'
import { usePlatformStatus } from '@/ui/platformStatus'
import { ProgressBar } from '@/ui/ProgressBar'
import { Screen } from '@/ui/Screen'
import { Skeleton } from '@/ui/Skeleton'
import { StatusPill } from '@/ui/StatusPill'
import { toast } from '@/ui/toast'
import { Group, Groups } from '../components/Group'
import { describeDaysAgo } from '../data/backupStatus'
import { EraseSheet } from '../data/EraseSheet'
import { ExportSheet, type ExportKind } from '../data/ExportSheet'
import { formatBytes } from '../data/files'
import { requestPersistence, useStorageFacts, type StorageFacts } from '../data/storage'
import { syncFeedbackFromSettings } from '../data/syncFeedback'
import { listTableCounts } from '../data/tables'
import { useBackupStatus, useDataOverview, type DataOverview } from '../data/useDataOverview'

function tile(icon: ReactNode) {
  return <IconTile>{icon}</IconTile>
}

/** `/settings/data`: import, export, storage, demo data and the erase switch. */
export function Component() {
  const navigate = useNavigate()
  const overview = useDataOverview()
  const backup = useBackupStatus(overview)
  const { facts, refresh } = useStorageFacts(overview?.rows)
  const platform = usePlatformStatus()
  const [exportKind, setExportKind] = useState<ExportKind | null>(null)
  const [eraseOpen, setEraseOpen] = useState(false)
  const [busy, setBusy] = useState<'seed' | 'clear' | 'persist' | null>(null)

  const isDemo = overview?.demoSeededAt !== undefined
  const hasOwnData = overview !== undefined && overview.rows > 0 && !isDemo

  const loadDemo = async () => {
    if (hasOwnData) {
      const ok = await confirm({
        title: 'Replace everything with demo data?',
        description: 'All data now in SOMA is erased and a generated data set takes its place. Export a backup first if you want it back.',
        confirmLabel: 'Replace',
        tone: 'danger',
      })
      if (!ok) return
    }
    setBusy('seed')
    try {
      const { seedDemoData } = await import('@/data/seed')
      const summary = await seedDemoData()
      await syncFeedbackFromSettings()
      toast.success('Demo data loaded', {
        description: `${formatNumber(summary.workouts ?? 0)} workouts, ${formatNumber(summary.bodyEntries ?? 0)} weigh-ins, ${formatNumber(summary.scans ?? 0)} scans and more.`,
      })
    } catch {
      toast.error('The demo data could not be loaded')
    } finally {
      setBusy(null)
      refresh()
    }
  }

  const clearDemo = async () => {
    const ok = await confirm({
      title: 'Clear the demo data?',
      description: 'Everything is erased, including anything you added since, and the app returns to its first-run state.',
      confirmLabel: 'Clear',
      tone: 'danger',
    })
    if (!ok) return
    setBusy('clear')
    try {
      const { clearAllData } = await import('@/data/seed')
      await clearAllData()
      await syncFeedbackFromSettings()
      toast.success('Demo data cleared')
    } catch {
      toast.error('The demo data could not be cleared')
    } finally {
      setBusy(null)
      refresh()
    }
  }

  const eraseEverything = async () => {
    try {
      const { clearAllData } = await import('@/data/seed')
      await clearAllData()
      await syncFeedbackFromSettings()
      setEraseOpen(false)
      toast.success('Everything erased', { description: 'SOMA is back to its first-run state.' })
      void navigate('/', { replace: true })
    } catch {
      toast.error('Nothing was erased', { description: 'The database could not be cleared. Try again.' })
    }
  }

  const backupToDocuments = async () => {
    try {
      const where = await platform.backupNow?.()
      if (where) toast.success('Backup file written', { description: `${where}. Photos and stored PDFs are left out of the daily file.` })
      else toast('Nothing to back up yet')
    } catch {
      toast.error('The backup file could not be written')
    }
  }

  const keepStorage = async () => {
    setBusy('persist')
    const granted = await requestPersistence()
    setBusy(null)
    refresh()
    if (granted) toast.success('Storage is persistent', { description: 'The browser will not clear SOMA on its own.' })
    else toast('The browser declined for now', { description: 'Installing SOMA to the home screen usually grants it.' })
  }

  return (
    <Screen title="Data" eyebrow="Settings" back="/settings">
      <Groups>
        {backup?.due ? (
          <Card variant="raised" padding="lg" data-testid="backup-reminder">
            <StatusPill tone="amber">Backup due</StatusPill>
            <h2 className="mt-3 text-balance text-lg font-semibold text-fg">
              {backup.never ? 'This data has never been backed up' : `The last backup was ${describeDaysAgo(backup.daysSince ?? 0)}`}
            </h2>
            <p className="mt-1 text-pretty text-sm text-fg-2">It lives only on this device. A backup file is the one way to get it back after a lost or reset phone.</p>
            <Button variant="primary" block className="mt-4" leading={<Download className="size-5" />} onClick={() => setExportKind('backup')}>
              Back up now
            </Button>
          </Card>
        ) : null}

        {isDemo ? (
          <Card padding="lg" data-testid="demo-banner">
            <div className="flex items-center justify-between gap-3">
              <StatusPill>Demo data</StatusPill>
              <span className="tick">Loaded {formatDate(overview?.demoSeededAt, 'auto')}</span>
            </div>
            <p className="mt-3 text-pretty text-sm text-fg-2">
              What you see across the app is a generated data set. Clear it before you start logging or importing your own.
            </p>
            <Button variant="secondary" size="sm" className="mt-3.5" loading={busy === 'clear'} onClick={() => void clearDemo()}>
              Clear demo data
            </Button>
          </Card>
        ) : null}

        <Group eyebrow="Import" inset="leading" footnote="Nothing is written until you have seen what the file holds and confirmed.">
          <ListRow
            to="/settings/data/import/strong"
            size="lg"
            leading={tile(<Upload />)}
            title="From Strong"
            subtitle="The CSV file Strong exports"
          />
          <ListRow to="/settings/data/import/hevy" size="lg" leading={tile(<Upload />)} title="From Hevy" subtitle="The CSV file Hevy exports" />
          <ListRow
            to="/settings/data/import/backup"
            size="lg"
            leading={tile(<ArchiveRestore />)}
            title="Restore a backup"
            subtitle="A SOMA backup file"
          />
        </Group>

        <Group eyebrow="Export" inset="leading">
          <ListRow
            onClick={() => setExportKind('backup')}
            chevron
            size="lg"
            leading={tile(<FileJson />)}
            title="Full backup"
            subtitle="Everything, as one JSON file"
            trailing={
              overview === undefined ? undefined : (
                <span data-testid="last-backup">{overview.lastBackupAt !== undefined ? formatRelativeTime(overview.lastBackupAt) : 'Never'}</span>
              )
            }
          />
          <ListRow
            onClick={() => setExportKind('csv')}
            chevron
            size="lg"
            leading={tile(<FileSpreadsheet />)}
            title="Workouts as CSV"
            subtitle="One row per set, for spreadsheets"
          />
          {platform.backupNow ? (
            <ListRow
              onClick={() => void backupToDocuments()}
              chevron
              size="lg"
              leading={tile(<FolderClock />)}
              title="Automatic backup"
              subtitle="A daily file in Documents/SOMA/auto, newest seven kept"
              trailing={<span data-testid="auto-backup">{platform.autoBackupAt ? formatRelativeTime(platform.autoBackupAt) : 'Not yet'}</span>}
            />
          ) : null}
        </Group>

        <StorageCard overview={overview} facts={facts} busy={busy === 'persist'} onKeep={() => void keepStorage()} media={platform.media} />

        {!isDemo ? (
          <Group eyebrow="Demo data" inset="leading">
            <ListRow
              onClick={() => void loadDemo()}
              disabled={busy !== null}
              size="lg"
              leading={tile(<FlaskConical />)}
              title={busy === 'seed' ? 'Loading demo data' : 'Load demo data'}
              subtitle="Nine months of generated history"
            />
          </Group>
        ) : null}

        <section aria-labelledby="data-danger">
          <h2 id="data-danger" className="eyebrow mb-2.5 px-1">
            Danger zone
          </h2>
          <Card padding="md">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-base font-medium text-fg">Erase everything</div>
                <div className="mt-0.5 text-sm text-fg-2">Every table and every setting. No undo.</div>
              </div>
              <Button variant="danger" size="sm" leading={<Trash2 className="size-4" />} onClick={() => setEraseOpen(true)}>
                Erase
              </Button>
            </div>
          </Card>
        </section>
      </Groups>

      <ExportSheet kind={exportKind} onClose={() => setExportKind(null)} counts={overview?.counts} />
      <EraseSheet open={eraseOpen} onOpenChange={setEraseOpen} counts={overview?.counts} onErase={eraseEverything} />
    </Screen>
  )
}

interface StorageCardProps {
  overview: DataOverview | undefined
  facts: StorageFacts | undefined
  busy: boolean
  onKeep: () => void
  /** Installed web app: exercise pictures held for offline use. */
  media?: { cached: number; total: number } | undefined
}

/** Space used, whether the browser will keep it, and what the database holds. */
function StorageCard({ overview, facts, busy, onKeep, media }: StorageCardProps) {
  const stored = overview ? listTableCounts(overview.counts) : undefined
  const persisted = facts?.persisted
  return (
    <section aria-labelledby="data-storage">
      <h2 id="data-storage" className="eyebrow mb-2.5 px-1">
        Storage
      </h2>
      <Card padding="lg" data-testid="storage-card">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="eyebrow">Used on this device</div>
            <div className="display mt-1.5 text-4xl leading-none" data-testid="storage-used">
              {facts === undefined ? <Skeleton className="h-10 w-28" /> : facts.usage !== undefined ? formatBytes(facts.usage) : '–'}
            </div>
          </div>
          {persisted === true ? (
            <span data-testid="storage-persisted">
              <StatusPill tone="mint" icon={<ShieldCheck />}>
                Persistent
              </StatusPill>
            </span>
          ) : persisted === false ? (
            <StatusPill tone="amber">Not persistent</StatusPill>
          ) : null}
        </div>
        {facts?.usage !== undefined && facts.quota ? (
          <>
            <ProgressBar className="mt-4" size="xs" tone="neutral" value={facts.usage} max={facts.quota} ariaLabel="Share of the available space in use" />
            <p className="mt-2 text-xs text-fg-2">of {formatBytes(facts.quota)} this browser makes available</p>
          </>
        ) : null}

        <div className="mt-4 border-t border-line pt-4">
          {stored === undefined ? (
            <div className="grid grid-cols-2 gap-x-6 gap-y-3" role="status" aria-label="Counting what is stored">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-4" />
              ))}
            </div>
          ) : stored.length === 0 ? (
            <p className="text-sm text-fg-2">Nothing stored yet. Log a workout, or import your history above.</p>
          ) : (
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5" data-testid="stored-counts">
              {stored.map((row) => (
                <div key={row.name} className="flex min-w-0 items-baseline justify-between gap-2" data-table={row.name}>
                  <dt className="truncate text-sm text-fg-2">{row.label}</dt>
                  <dd className="font-mono text-sm text-fg">{formatNumber(row.count)}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {media && media.total > 0 ? (
          <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-line pt-3.5 text-sm" data-testid="media-offline">
            <span className="text-fg-2">Exercise pictures offline</span>
            <span className="tabular-nums text-fg">
              {formatNumber(media.cached)} of {formatNumber(media.total)}
            </span>
          </div>
        ) : null}

        {persisted === false ? (
          <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
            <p className="min-w-0 flex-1 text-pretty text-xs leading-[1.5] text-fg-2">
              The browser may clear storage that is not persistent when the device runs low on space.
            </p>
            <Button size="sm" loading={busy} onClick={onKeep}>
              Keep storage
            </Button>
          </div>
        ) : persisted === true ? (
          <p className="mt-4 border-t border-line pt-3.5 text-pretty text-xs leading-[1.5] text-fg-2">
            The browser has agreed to keep this data. Only you can clear it.
          </p>
        ) : facts && !facts.supported ? (
          <p className="mt-4 border-t border-line pt-3.5 text-pretty text-xs leading-[1.5] text-fg-2">This browser does not report on its storage.</p>
        ) : null}
      </Card>
    </section>
  )
}
