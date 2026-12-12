/**
 * Setting rows. Each is a `ListRow` (or a row with the same metrics) that
 * shows the current value and changes it in the lightest way that fits:
 *
 *   SegmentRow   two or three options, switched in place
 *   ChoiceRow    a handful of options, chosen in a sheet
 *   NumberRow    a number, typed on the keypad
 *   StepperRow   a small count, stepped in place
 */
import { useState, type ReactNode } from 'react'
import { cn } from '@/ui/cn'
import { ListRow } from '@/ui/ListRow'
import { NumberPad } from '@/ui/NumberPad'
import { SegmentedControl, type SegmentOption } from '@/ui/SegmentedControl'
import { Stepper } from '@/ui/Stepper'
import { OptionSheet, type Option } from './OptionSheet'

const rowBase = 'flex min-h-14 w-full items-center gap-3 px-4 py-2.5'

function RowText({ title, subtitle }: { title: ReactNode; subtitle?: ReactNode }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-base font-medium text-fg">{title}</span>
      {subtitle ? <span className="mt-0.5 block text-sm text-fg-2">{subtitle}</span> : null}
    </span>
  )
}

export interface SegmentRowProps<T extends string> {
  title: ReactNode
  subtitle?: ReactNode
  leading?: ReactNode
  /** Accessible name of the control. Defaults to the title when it is text. */
  label?: string
  value: T
  onChange: (value: T) => void
  options: readonly SegmentOption<T>[]
  /** The labels are unit codes: set in the mono face and in their own case (`kg`, `kJ`, `fl oz`). Default true. */
  mono?: boolean
}

/** A setting with two or three options, switched in place. */
export function SegmentRow<T extends string>({ title, subtitle, leading, label, value, onChange, options, mono = true }: SegmentRowProps<T>) {
  // The control's mono style upper-cases its labels, which is wrong for a unit: `kJ` is not `KJ`.
  const shown = mono ? options.map((option) => ({ ...option, label: <span className="tracking-normal normal-case">{option.label}</span> })) : options
  return (
    <div className={rowBase}>
      {leading ? <span className="grid shrink-0 place-items-center">{leading}</span> : null}
      <RowText title={title} subtitle={subtitle} />
      <SegmentedControl
        size="sm"
        mono={mono}
        label={label ?? (typeof title === 'string' ? title : 'Option')}
        value={value}
        onChange={onChange}
        options={shown}
      />
    </div>
  )
}

export interface ChoiceRowProps<T extends string> {
  title: string
  subtitle?: ReactNode
  leading?: ReactNode
  value: T | null
  onChange: (value: T) => void
  options: readonly Option<T>[]
  /** Shown instead of the option's label at the end of the row. */
  valueLabel?: ReactNode
  /** Shown when nothing is chosen. Default "Not set". */
  placeholder?: string
  /** Title of the sheet. Defaults to the row title. */
  sheetTitle?: string
  sheetDescription?: ReactNode
  footnote?: ReactNode
}

/** A setting chosen from a short list in a sheet. The row shows the current choice. */
export function ChoiceRow<T extends string>({
  title,
  subtitle,
  leading,
  value,
  onChange,
  options,
  valueLabel,
  placeholder = 'Not set',
  sheetTitle,
  sheetDescription,
  footnote,
}: ChoiceRowProps<T>) {
  const [open, setOpen] = useState(false)
  const selected = options.find((option) => option.value === value)
  return (
    <>
      <ListRow
        title={title}
        subtitle={subtitle}
        leading={leading}
        chevron
        onClick={() => setOpen(true)}
        trailing={<span className={cn('max-w-40 truncate', !selected && 'text-fg-3')}>{valueLabel ?? selected?.label ?? placeholder}</span>}
      />
      <OptionSheet
        open={open}
        onOpenChange={setOpen}
        title={sheetTitle ?? title}
        description={sheetDescription}
        options={options}
        value={value}
        onChange={onChange}
        footnote={footnote}
      />
    </>
  )
}

export interface NumberRowProps {
  title: string
  subtitle?: ReactNode
  leading?: ReactNode
  /** The stored number, or `null` when not set. */
  value: number | null
  /** Called by Done with a changed value. `null` when the field was emptied. */
  onCommit: (value: number | null) => void
  /** How the value reads at the end of the row. Default: the number and the unit. */
  format?: (value: number) => string
  unit?: string
  placeholder?: string
  step?: number
  decimals?: number
  min?: number
  max?: number
  hint?: ReactNode
  /** Label on the keypad. Defaults to the title. */
  padLabel?: string
}

/** A number typed on the keypad. The value is saved by Done, not on every key; swiping the keypad away cancels. */
export function NumberRow({
  title,
  subtitle,
  leading,
  value,
  onCommit,
  format,
  unit,
  placeholder = 'Not set',
  step = 1,
  decimals = 0,
  min,
  max,
  hint,
  padLabel,
}: NumberRowProps) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<number | null>(value)
  const text = value == null ? null : format ? format(value) : unit ? `${value} ${unit}` : String(value)
  return (
    <>
      <ListRow
        title={title}
        subtitle={subtitle}
        leading={leading}
        chevron
        onClick={() => {
          setDraft(value)
          setOpen(true)
        }}
        trailing={<span className={cn('max-w-40 truncate', text == null && 'text-fg-3')}>{text ?? placeholder}</span>}
      />
      <NumberPad
        open={open}
        onOpenChange={setOpen}
        onDone={() => {
          if (draft !== value) onCommit(draft)
        }}
        label={padLabel ?? title}
        unit={unit}
        value={draft}
        onChange={setDraft}
        step={step}
        decimals={decimals}
        min={min}
        max={max}
        hint={hint}
      />
    </>
  )
}

export interface StepperRowProps {
  title: string
  subtitle?: ReactNode
  leading?: ReactNode
  value: number
  onChange: (value: number) => void
  step?: number
  min?: number
  max?: number
  unit?: ReactNode
  format?: (value: number) => string
}

/** A small count stepped in place. */
export function StepperRow({ title, subtitle, leading, value, onChange, step, min, max, unit, format }: StepperRowProps) {
  return (
    <div className={rowBase}>
      {leading ? <span className="grid shrink-0 place-items-center">{leading}</span> : null}
      <RowText title={title} subtitle={subtitle} />
      <Stepper label={title} value={value} onChange={onChange} step={step} min={min} max={max} unit={unit} format={format} />
    </div>
  )
}
