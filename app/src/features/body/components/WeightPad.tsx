/**
 * The keypad for a body weight: logs today's weight, or edits the weight of
 * a given day. A day has one weight, so logging again replaces it.
 */
import { useState } from 'react'
import { useSettings } from '@/data/hooks'
import { bodyRepo } from '@/data/repos'
import type { Day } from '@/data/types'
import { fromDisplayWeight, round, toDisplayWeight } from '@/domain/units'
import { NumberPad, toast } from '@/ui'
import { formatDate, formatRelativeDay, formatWeight } from '@/ui/format'

export interface WeightPadProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The day being logged. Default today. */
  day?: Day
  /** Weight to start from, kg: the day's own when editing, else the latest. */
  startKg?: number
  /** The latest weight and its day, for the hint. */
  last?: { kg: number; day: Day }
  /** Called after the weight was saved. */
  onSaved?: (kg: number) => void
}

export function WeightPad({ open, onOpenChange, day, startKg, last, onSaved }: WeightPadProps) {
  const unit = useSettings().units.weight
  const [typed, setTyped] = useState<number | null>(null)
  const [wasOpen, setWasOpen] = useState(false)

  // Start each opening from the weight on record.
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setTyped(startKg === undefined ? null : round(toDisplayWeight(startKg, unit), 1))
  }

  const save = () => {
    if (typed === null) return
    const kg = fromDisplayWeight(typed, unit)
    if (kg < 20 || kg > 350) {
      toast.warning('That does not look like a body weight', { description: 'Nothing was saved.' })
      return
    }
    void bodyRepo
      .logWeight(kg, day ? { day } : {})
      .then(() => {
        toast.success(day ? `Weight saved for ${formatDate(day, 'short')}` : 'Weight logged')
        onSaved?.(kg)
      })
      .catch(() => toast.error('The weight could not be saved'))
  }

  return (
    <NumberPad
      open={open}
      onOpenChange={onOpenChange}
      label={day ? `Body weight · ${formatDate(day, 'short')}` : 'Body weight'}
      unit={unit}
      value={typed}
      onChange={setTyped}
      step={0.1}
      decimals={1}
      max={unit === 'kg' ? 350 : 770}
      hint={last ? `Last ${formatWeight(last.kg, unit, { maxDecimals: 1 })} · ${formatRelativeDay(last.day)}` : 'First weigh-in'}
      onDone={save}
    />
  )
}
