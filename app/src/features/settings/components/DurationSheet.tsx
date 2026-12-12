import { useState, type ReactNode } from 'react'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { formatTimer } from '@/ui/format'
import { Sheet } from '@/ui/Sheet'
import { Stepper } from '@/ui/Stepper'

export interface DurationSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  /** Seconds. */
  value: number
  /** Called once, when the sheet is confirmed with a changed value. */
  onCommit: (seconds: number) => void
  /** Quick picks, seconds. */
  presets?: readonly number[]
  /** Size of the plus and minus steps, seconds. Default 15. */
  step?: number
  min?: number
  max?: number
  /** What a value of 0 is called, when 0 is allowed: "Off". */
  zeroLabel?: string
}

const DEFAULT_PRESETS = [30, 60, 90, 120, 150, 180, 240, 300] as const

/** Pick a length of time: a large clock with steps, and a row of common values. */
export function DurationSheet({
  open,
  onOpenChange,
  title,
  description,
  value,
  onCommit,
  presets = DEFAULT_PRESETS,
  step = 15,
  min = 0,
  max = 900,
  zeroLabel,
}: DurationSheetProps) {
  const [draft, setDraft] = useState(value)
  // Start from the stored value every time the sheet opens.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setDraft(value)
  }

  const format = (seconds: number) => (seconds === 0 && zeroLabel ? zeroLabel : formatTimer(seconds))
  const confirm = () => {
    if (draft !== value) onCommit(draft)
    onOpenChange(false)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      footer={
        <Button variant="primary" block onClick={confirm}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col items-center gap-6 pt-3 pb-2">
        <Stepper label={title} size="lg" value={draft} onChange={setDraft} step={step} min={min} max={max} format={format} />
        <div className="flex flex-wrap justify-center gap-2">
          {zeroLabel && min <= 0 ? (
            <Chip selected={draft === 0} onClick={() => setDraft(0)}>
              {zeroLabel}
            </Chip>
          ) : null}
          {presets
            .filter((seconds) => seconds >= Math.max(min, 1) && seconds <= max)
            .map((seconds) => (
              <Chip key={seconds} selected={draft === seconds} onClick={() => setDraft(seconds)}>
                {formatTimer(seconds)}
              </Chip>
            ))}
        </div>
      </div>
    </Sheet>
  )
}
