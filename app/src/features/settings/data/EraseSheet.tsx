import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { DataRowCounts } from '@/data/io'
import { Button } from '@/ui/Button'
import { formatNumber } from '@/ui/format'
import { Sheet } from '@/ui/Sheet'
import { TextField } from '@/ui/TextField'
import { listTableCounts } from './tables'

/** The word that has to be typed. Compared without regard to case or surrounding spaces. */
export const ERASE_WORD = 'ERASE'

export interface EraseSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  counts: DataRowCounts | undefined
  /** Runs the erase. The sheet shows a spinner until it settles. */
  onErase: () => Promise<void>
}

/**
 * The last step before everything is deleted: says what will go, and only
 * arms the button once the word has been typed.
 */
export function EraseSheet({ open, onOpenChange, counts, onErase }: EraseSheetProps) {
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  // Each opening starts with an empty field: the word has to be typed anew.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setTyped('')
  }

  const armed = typed.trim().toUpperCase() === ERASE_WORD
  const stored = counts ? listTableCounts(counts).slice(0, 4) : []

  const erase = async () => {
    if (!armed || busy) return
    setBusy(true)
    try {
      await onErase()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => !busy && onOpenChange(next)}
      title="Erase everything"
      description="Deletes every workout, measurement, scan, photo, lab result and setting from this device."
      dismissible={!busy}
      footer={
        <Button variant="danger" block disabled={!armed} loading={busy} haptic="warning" leading={<Trash2 className="size-5" />} onClick={() => void erase()}>
          Erase everything
        </Button>
      }
    >
      <div className="flex flex-col gap-4 pt-1">
        {stored.length > 0 ? (
          <ul className="hl grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-lg border border-line bg-surface-2 p-4">
            {stored.map((row) => (
              <li key={row.name} className="flex min-w-0 items-baseline justify-between gap-2">
                <span className="truncate text-sm text-fg-2">{row.label}</span>
                <span className="font-mono text-sm text-fg">{formatNumber(row.count)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="text-pretty text-sm text-fg-2">
          There is no undo and no copy elsewhere. If you might want any of it back, export a full backup first.
        </p>
        <TextField
          label={`Type ${ERASE_WORD} to confirm`}
          value={typed}
          onChange={setTyped}
          placeholder={ERASE_WORD}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          disabled={busy}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void erase()
          }}
        />
      </div>
    </Sheet>
  )
}
