import { ScanSearch } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useScan, useScans, useSettings } from '@/data/hooks'
import { scansRepo } from '@/data/repos'
import type { BodyScan } from '@/data/types'
import { Button, EmptyState, Screen, Skeleton, SkeletonGroup, confirm, toast, useToday } from '@/ui'
import { formatDate } from '@/ui/format'
import { ScanEditor } from './components/ScanEditor'
import { withMoment } from './import/session'
import { blankScan, cleanScan } from './scan/edit'
import type { ScanDoc } from './scan/model'
import { fillProfileFromScans } from './scan/profile'
import { findDuplicate, isEmptyScan, reviewScan } from './scan/review'

/** The fields of a stored scan that are the user's to edit. */
function toDoc(scan: BodyScan): ScanDoc {
  const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...doc } = scan
  return doc
}

/**
 * `/body/scans/new` and `/body/scans/:id/edit`: a scan typed in by hand, for
 * devices without an importer, or the values of a stored scan corrected.
 */
export function Component() {
  const { id } = useParams()
  const editing = id !== undefined
  const { units } = useSettings()
  const today = useToday()
  const stored = useScan(id)
  const scans = useScans()
  const navigate = useNavigate()
  const [doc, setDoc] = useState<ScanDoc | undefined>(() => (editing ? undefined : blankScan('manual')))
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)

  // The stored scan arrives a moment after the screen. Take it once.
  if (editing && stored && doc === undefined) setDoc(toDoc(stored))

  const issues = useMemo(() => (doc ? reviewScan(doc, undefined, today) : []), [doc, today])
  const back = editing ? `/body/scans/${id}` : '/body/scans'

  const leave = async () => {
    if (dirty && !(await confirm({ title: 'Discard what you entered?', description: 'The scan has not been saved.', confirmLabel: 'Discard', tone: 'danger' }))) return
    const index = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (index > 0) void navigate(-1)
    else void navigate(back, { replace: true })
  }

  const save = async () => {
    if (!doc) return
    const clean = cleanScan(doc)
    if (!clean.day) {
      toast.warning('A scan needs a date')
      return
    }
    if (isEmptyScan(clean)) {
      toast.warning('Nothing to save yet', { description: 'Enter at least a weight or one composition value.' })
      return
    }
    const duplicate = findDuplicate(clean, scans ?? [], id)
    if (duplicate && !(await confirm({ title: 'Save a second scan for this day?', description: `There is already one from this source on ${formatDate(duplicate.day, 'medium')}.`, confirmLabel: 'Save anyway' }))) return
    setSaving(true)
    try {
      if (editing && stored) {
        // A field cleared in the form has to be cleared in the row too, so name every field the row had.
        const cleared = Object.fromEntries(
          Object.keys(toDoc(stored))
            .filter((key) => !(key in clean))
            .map((key) => [key, undefined]),
        )
        await scansRepo.update(stored.id, { ...cleared, ...withMoment(clean) })
        toast.success('Scan updated')
        void navigate(`/body/scans/${stored.id}`, { replace: true })
      } else {
        const scan = await scansRepo.add(withMoment(clean))
        // Height from the scan, where the profile has none.
        await fillProfileFromScans([clean]).catch(() => [])
        toast.success('Scan saved')
        void navigate(`/body/scans/${scan.id}`, { replace: true })
      }
    } catch {
      toast.error('The scan could not be saved')
      setSaving(false)
    }
  }

  if (editing && stored === null) {
    return (
      <Screen title="Edit scan" back="/body/scans">
        <EmptyState
          size="page"
          icon={<ScanSearch />}
          title="This scan is not here"
          body="It may have been deleted, or it was never saved on this device."
          action={
            <Button asChild>
              <Link to="/body/scans">All scans</Link>
            </Button>
          }
        />
      </Screen>
    )
  }

  return (
    <Screen
      title={editing ? 'Edit scan' : 'New scan'}
      eyebrow={editing ? (stored ? formatDate(stored.day, 'medium') : undefined) : 'Entered by hand'}
      back={back}
      onBack={() => void leave()}
      footer={
        <Button variant="primary" block loading={saving} disabled={!doc} onClick={() => void save()}>
          {editing ? 'Save changes' : 'Save scan'}
        </Button>
      }
    >
      {doc ? (
        <div className="pb-2">
          {!editing ? <p className="mb-5 text-sm text-pretty text-fg-2">Type in what your report shows. Leave out what it does not have: every field is optional.</p> : null}
          <ScanEditor
            doc={doc}
            onChange={(next) => {
              setDoc(next)
              setDirty(true)
            }}
            issues={issues}
            units={units}
            today={today}
          />
        </div>
      ) : (
        <SkeletonGroup label="Loading scan" className="flex flex-col gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-12 rounded-md" />
          ))}
        </SkeletonGroup>
      )}
    </Screen>
  )
}
