import { CalendarDays } from 'lucide-react'
import { useId, useState } from 'react'
import { Calendar } from '@/ui/Calendar'
import { formatDate } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { Sheet } from '@/ui/Sheet'
import { useToday } from '@/ui/useToday'

export interface DayFieldProps {
  /** Selected day, `YYYY-MM-DD`. */
  value: string
  onChange: (day: string) => void
  label: string
  /** Title of the calendar sheet. Default: the label. */
  title?: string
  /** Opened from inside another sheet. */
  nested?: boolean
  /** 0 Sunday, 1 Monday. */
  weekStartsOn?: 0 | 1
  className?: string
}

/** A date as a form field: shows the day, opens a calendar sheet. Days after today cannot be picked. */
export function DayField({ value, onChange, label, title, nested, weekStartsOn = 1, className }: DayFieldProps) {
  const id = useId()
  const today = useToday()
  const [open, setOpen] = useState(false)
  return (
    <div className={className}>
      <label id={`${id}-label`} htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg-2">
        {label}
      </label>
      <button
        id={id}
        type="button"
        // Named by its label and its value: "Collected 14 Nov 2026".
        aria-labelledby={`${id}-label ${id}-value`}
        aria-haspopup="dialog"
        onClick={() => {
          haptics.tap()
          setOpen(true)
        }}
        className="press hl flex h-12 w-full items-center gap-2.5 rounded-md border border-line-strong bg-surface-2 px-3.5 text-left active:bg-surface-3"
      >
        <span id={`${id}-value`} className="min-w-0 flex-1 truncate text-md text-fg">
          {formatDate(value, 'medium')}
        </span>
        <CalendarDays aria-hidden className="size-[18px] shrink-0 text-fg-2" />
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={title ?? label} nested={nested}>
        <Calendar
          value={value}
          max={today}
          weekStartsOn={weekStartsOn}
          onChange={(day) => {
            onChange(day)
            setOpen(false)
          }}
        />
      </Sheet>
    </div>
  )
}
