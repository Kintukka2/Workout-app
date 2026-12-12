import { useMemo, useState } from 'react'
import { useDailyIntake } from '@/data/hooks'
import type { Day } from '@/data/types'
import { addDays, endOfMonth, startOfMonth } from '@/domain/dates'
import { Button } from '@/ui/Button'
import { Calendar, type DayMarks } from '@/ui/Calendar'
import { Sheet } from '@/ui/Sheet'

export interface DaySheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  day: Day
  today: Day
  weekStartsOn: 0 | 1
  onPick: (day: Day) => void
}

/** Jump to any day. A dot marks the days with something logged. */
export function DaySheet({ open, onOpenChange, day, today, weekStartsOn, onPick }: DaySheetProps) {
  const [month, setMonth] = useState(() => startOfMonth(day))
  // Reopening starts on the month of the selected day.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setMonth(startOfMonth(day))
  }

  const range = useMemo(() => ({ from: addDays(startOfMonth(month), -7), to: addDays(endOfMonth(month), 7) }), [month])
  const intake = useDailyIntake(open ? range : { from: today, to: today })
  const marks = useMemo<DayMarks>(() => Object.fromEntries((intake ?? []).map((row) => [row.day, 'done' as const])), [intake])

  const pick = (next: Day) => {
    onPick(next)
    onOpenChange(false)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Go to a day"
      footer={
        <Button block disabled={day === today} onClick={() => pick(today)}>
          Today
        </Button>
      }
    >
      <Calendar value={day} onChange={pick} month={month} onMonthChange={setMonth} weekStartsOn={weekStartsOn} marks={marks} today={today} className="pt-1" />
    </Sheet>
  )
}
