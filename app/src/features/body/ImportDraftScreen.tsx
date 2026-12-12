import { ArrowDown, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { useSettings } from '@/data/hooks'
import { SCAN_SOURCE_LABELS } from '@/data/types'
import { Button, Screen, StatusPill, useScreenScroll, useToday } from '@/ui'
import { formatDate } from '@/ui/format'
import { focusNextIssue } from './components/focusIssue'
import { ScanEditor } from './components/ScanEditor'
import { useScanImport } from './import/session'
import type { ScanIssue } from './scan/model'
import { reviewScan } from './scan/review'

/**
 * `/body/scans/import/:draftId`: one scan read from a file, every field open
 * for correction, the doubtful ones marked. Edits are kept in the import; the
 * scan is saved with the others from the import screen.
 */
export function Component() {
  const { draftId } = useParams()
  const { units } = useSettings()
  const today = useToday()
  const item = useScanImport((state) => state.items.find((entry) => entry.id === draftId))
  const navigate = useNavigate()

  // A reload forgets the import: go back to where files are picked.
  if (!item || !item.doc) return <Navigate to="/body/scans/import" replace />

  const doc = item.doc
  const issues = reviewScan(doc, item.notes, today)
  const back = () => {
    const index = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (index > 0) void navigate(-1)
    else void navigate('/body/scans/import', { replace: true })
  }

  return (
    <Screen
      title={doc.day ? formatDate(doc.day, 'medium') : 'Review scan'}
      eyebrow={`${SCAN_SOURCE_LABELS[doc.source]} · ${item.fileName}`}
      back="/body/scans/import"
      footer={
        <Button variant="primary" block onClick={back}>
          Done
        </Button>
      }
    >
      <div className="pb-2">
        <IssueBar issues={issues} />
        <ScanEditor doc={doc} onChange={(next) => useScanImport.getState().setDoc(item.id, next)} issues={issues} units={units} today={today} />
        <Button
          variant="danger"
          size="sm"
          className="mt-8"
          leading={<Trash2 className="size-4" />}
          onClick={() => {
            useScanImport.getState().remove(item.id)
            back()
          }}
        >
          Leave this file out
        </Button>
      </div>
    </Screen>
  )
}

/** What needs a look, and a way to step through it. */
function IssueBar({ issues }: { issues: ScanIssue[] }) {
  const scrollRef = useScreenScroll()
  const [at, setAt] = useState<string | null>(null)
  if (issues.length === 0) {
    return (
      <div className="mb-5 flex items-center gap-2.5">
        <StatusPill tone="mint">All read</StatusPill>
        <span className="text-sm text-fg-2">Every value the report prints was found. Check any of them below.</span>
      </div>
    )
  }
  const fields = new Set(issues.map((issue) => issue.field)).size
  return (
    <div className="sticky top-0 z-10 -mx-gutter mb-5 flex items-center gap-3 border-b border-line bg-ground/90 px-gutter py-2.5 backdrop-blur-md">
      <StatusPill tone="amber">{fields} to check</StatusPill>
      <span className="min-w-0 flex-1 truncate text-sm text-fg-2">Marked fields say why.</span>
      <Button size="sm" trailing={<ArrowDown className="size-4" />} onClick={() => setAt(focusNextIssue(scrollRef.current, at))}>
        Next
      </Button>
    </div>
  )
}
