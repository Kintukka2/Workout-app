import { CalendarDays, CircleAlert, Clock } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { Button } from './Button'
import { Calendar } from './Calendar'
import { cn } from './cn'
import { formatDate, formatTime } from './format'
import { haptics } from './haptics'
import { NumberPad } from './NumberPad'
import { SegmentedControl } from './SegmentedControl'
import { Sheet } from './Sheet'
import { Stepper } from './Stepper'
import { useToday } from './useToday'

/*
 * The app's own date and time fields. A browser's `type="date"` and
 * `type="time"` inputs draw their own control, in the browser's locale
 * ("05/14/2025", "07:42 AM"); these read like every other date and time in
 * the app and open a sheet.
 */

interface FieldChrome {
  label: string
  /** Title of the sheet. Default: the label. */
  title?: string
  /** Shown while nothing is chosen. */
  placeholder?: string
  /** Helper text under the field. */
  hint?: ReactNode
  /** Error text under the field. Replaces the hint and turns the border coral. */
  error?: ReactNode
  /** Opened from inside another sheet. */
  nested?: boolean
  disabled?: boolean
  className?: string
}

/** The label, the button that shows the value, and the note under it. */
function FieldButton({
  id,
  label,
  text,
  placeholder,
  icon,
  hint,
  error,
  disabled,
  className,
  onPress,
}: Pick<FieldChrome, 'label' | 'hint' | 'error' | 'disabled' | 'className'> & {
  id: string
  /** The value as text; `null` shows the placeholder. */
  text: string | null
  placeholder: string
  icon: ReactNode
  onPress: () => void
}) {
  const note = error || hint ? `${id}-note` : undefined
  return (
    <div className={className}>
      <label id={`${id}-label`} htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg-2">
        {label}
      </label>
      <button
        id={id}
        type="button"
        disabled={disabled}
        // Named by its label and its value: "Collected 14 Nov 2026".
        aria-labelledby={`${id}-label ${id}-value`}
        aria-describedby={note}
        aria-haspopup="dialog"
        aria-invalid={error ? true : undefined}
        onClick={() => {
          haptics.tap()
          onPress()
        }}
        className={cn(
          'press hl flex h-12 w-full items-center gap-2.5 rounded-md border bg-surface-2 px-3.5 text-left',
          'active:bg-surface-3 disabled:opacity-40',
          error ? 'border-coral/60' : 'border-line-strong',
        )}
      >
        <span id={`${id}-value`} className={cn('min-w-0 flex-1 truncate text-md tabular-nums', text === null ? 'text-fg-3' : 'text-fg')}>
          {text ?? placeholder}
        </span>
        <span aria-hidden className="grid shrink-0 place-items-center text-fg-2 [&_svg]:size-[18px]">
          {icon}
        </span>
      </button>
      {error ? (
        <p id={note} role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs text-coral">
          <CircleAlert aria-hidden className="mt-px size-3.5 shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p id={note} className="mt-1.5 text-xs text-fg-2">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export interface DayFieldProps extends FieldChrome {
  /** Selected day, `YYYY-MM-DD`. Empty while none is chosen. */
  value: string | null | undefined
  onChange: (day: string) => void
  /** Earliest day that can be picked. */
  min?: string
  /** Latest day that can be picked. Default: today. Pass `null` to allow later days. */
  max?: string | null
  /** 0 Sunday, 1 Monday. */
  weekStartsOn?: 0 | 1
}

/** A date as a form field: shows the day the way the app writes dates, and opens a calendar sheet. */
export function DayField({ value, onChange, label, title, placeholder = 'Pick a day', hint, error, min, max, nested, weekStartsOn = 1, disabled, className }: DayFieldProps) {
  const id = useId()
  const today = useToday()
  const [open, setOpen] = useState(false)
  const latest = max === undefined ? today : (max ?? undefined)
  return (
    <>
      <FieldButton
        id={id}
        label={label}
        text={value ? formatDate(value, 'medium') : null}
        placeholder={placeholder}
        icon={<CalendarDays />}
        hint={hint}
        error={error}
        disabled={disabled}
        className={className}
        onPress={() => setOpen(true)}
      />
      <Sheet open={open} onOpenChange={setOpen} title={title ?? label} nested={nested}>
        <Calendar
          value={value || null}
          min={min}
          max={latest}
          weekStartsOn={weekStartsOn}
          onChange={(day) => {
            onChange(day)
            setOpen(false)
          }}
        />
      </Sheet>
    </>
  )
}

export interface TimeFieldProps extends FieldChrome {
  /** Time of day on the 24-hour clock, `HH:MM`. Empty while none is set. */
  value: string | null | undefined
  onChange: (time: string) => void
  /** Show and enter the time on the 12-hour clock. Default: 24-hour. */
  hour12?: boolean
}

const two = (n: number): string => String(n).padStart(2, '0')

function parseTime(value: string | null | undefined): { hours: number; minutes: number } | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(value ?? '')
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  return hours < 24 && minutes < 60 ? { hours, minutes } : null
}

/** `07:42`, or `7:42 am` on the 12-hour clock: the same wording as `formatTime`. */
function timeText(hours: number, minutes: number, hour12: boolean): string {
  return formatTime(new Date(2000, 0, 1, hours, minutes), hour12)
}

/**
 * A time of day as a form field: shows the time in the app's clock style and
 * opens a sheet with the hour and the minute. Step them, or tap a number to
 * type it. Every change is passed on at once; Done only closes the sheet.
 */
export function TimeField({ value, onChange, label, title, placeholder = 'Set a time', hint, error, hour12 = false, nested, disabled, className }: TimeFieldProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [typing, setTyping] = useState<'hour' | 'minute' | null>(null)
  // The keypad keeps naming the part it was opened for while it slides away.
  const [typed, setTyped] = useState<'hour' | 'minute'>('hour')
  if (typing && typing !== typed) setTyped(typing)

  const time = parseTime(value)
  // Nothing set yet: the sheet starts from noon and sets the time on the first change.
  const hours = time?.hours ?? 12
  const minutes = time?.minutes ?? 0
  const half = hours >= 12 ? 'pm' : 'am'
  const shownHour = hour12 ? ((hours + 11) % 12) + 1 : hours
  const fromShown = (shown: number, to: 'am' | 'pm' = half): number => (hour12 ? (shown % 12) + (to === 'pm' ? 12 : 0) : shown)
  const set = (nextHours: number, nextMinutes: number) => onChange(`${two(nextHours)}:${two(nextMinutes)}`)
  const close = () => {
    setOpen(false)
    setTyping(null)
  }

  const row = 'flex min-h-16 items-center justify-between gap-3 py-2'
  return (
    <>
      <FieldButton
        id={id}
        label={label}
        text={time ? timeText(time.hours, time.minutes, hour12) : null}
        placeholder={placeholder}
        icon={<Clock />}
        hint={hint}
        error={error}
        disabled={disabled}
        className={className}
        onPress={() => setOpen(true)}
      />
      <Sheet
        open={open}
        onOpenChange={(next) => (next ? setOpen(true) : close())}
        title={title ?? label}
        description="Tap a number to type it."
        nested={nested}
        footer={
          <Button variant="primary" block onClick={close}>
            Done
          </Button>
        }
      >
        <div className="divide-y divide-line">
          <div className={row}>
            <span className="text-base font-medium text-fg">Hour</span>
            <Stepper
              size="lg"
              label="Hour"
              value={shownHour}
              min={hour12 ? 1 : 0}
              max={hour12 ? 12 : 23}
              format={hour12 ? String : two}
              onChange={(shown) => set(fromShown(shown), minutes)}
              onValuePress={() => setTyping('hour')}
            />
          </div>
          <div className={row}>
            <span className="text-base font-medium text-fg">Minute</span>
            <Stepper size="lg" label="Minute" value={minutes} min={0} max={59} format={two} onChange={(next) => set(hours, next)} onValuePress={() => setTyping('minute')} />
          </div>
        </div>
        {hour12 ? (
          <SegmentedControl
            className="mt-3"
            label="Morning or afternoon"
            value={half}
            onChange={(next) => set(fromShown(shownHour, next), minutes)}
            options={[
              { value: 'am', label: 'am' },
              { value: 'pm', label: 'pm' },
            ]}
          />
        ) : null}
      </Sheet>
      <NumberPad
        open={open && typing !== null}
        onOpenChange={(next) => !next && setTyping(null)}
        label={typed === 'hour' ? 'Hour' : 'Minute'}
        decimals={0}
        min={typed === 'hour' && hour12 ? 1 : 0}
        max={typed === 'hour' ? (hour12 ? 12 : 23) : 59}
        value={typed === 'hour' ? shownHour : minutes}
        onChange={(next) => {
          // An emptied keypad keeps the last number rather than a time of nothing.
          if (next === null) return
          if (typed === 'hour') set(fromShown(next), minutes)
          else set(hours, next)
        }}
        onNext={typed === 'hour' ? () => setTyping('minute') : undefined}
      />
    </>
  )
}
