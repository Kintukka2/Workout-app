/**
 * Small pieces shared by the fuel screens and sheets: the macro read-out, the
 * meal selector, a tappable number field and the meal icons.
 */
import { Apple, Coffee, Sandwich, Utensils, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { MEAL_SLOT_LABELS, MEAL_SLOTS, type EnergyUnit, type Macros, type MealSlot } from '@/data/types'
import { cn } from '@/ui/cn'
import { formatNumber } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { Num } from '@/ui/Num'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { energyLabel, energyValue } from '../lib/units'

export const MEAL_ICONS: Record<MealSlot, LucideIcon> = {
  breakfast: Coffee,
  lunch: Sandwich,
  dinner: Utensils,
  snack: Apple,
}

export interface MacroReadoutProps {
  macros: Pick<Macros, 'kcal' | 'proteinG' | 'carbsG' | 'fatG'>
  energyUnit: EnergyUnit
  /** Roll the numbers as they change. Default true. */
  animated?: boolean
  className?: string
}

/**
 * Energy and the three macros as one instrument strip. Energy leads; the
 * macros follow in grams. Numbers roll while a portion is being adjusted.
 */
export function MacroReadout({ macros, energyUnit, animated = true, className }: MacroReadoutProps) {
  const cells: { label: string; value: number; unit: string; decimals: number }[] = [
    { label: 'Energy', value: energyValue(macros.kcal, energyUnit), unit: energyLabel(energyUnit), decimals: 0 },
    { label: 'Protein', value: macros.proteinG, unit: 'g', decimals: 1 },
    { label: 'Carbs', value: macros.carbsG, unit: 'g', decimals: 1 },
    { label: 'Fat', value: macros.fatG, unit: 'g', decimals: 1 },
  ]
  return (
    <dl className={cn('hl grid grid-cols-[1.25fr_1fr_1fr_1fr] rounded-md border border-line bg-surface-2', className)}>
      {cells.map((cell, i) => (
        <div key={cell.label} className={cn('min-w-0 px-3 py-2.5', i > 0 && 'border-l border-line')}>
          <dt className="tick truncate">{cell.label}</dt>
          <dd className="mt-1 flex items-baseline gap-1">
            <Num
              value={cell.value}
              maxDecimals={cell.value < 100 ? cell.decimals : 0}
              animated={animated}
              className={cn('display leading-none text-fg', i === 0 ? 'text-2xl' : 'text-xl')}
            />
            <span className="unit">{cell.unit}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

export interface MealPickerProps {
  value: MealSlot
  onChange: (meal: MealSlot) => void
  className?: string
}

/** Which meal an entry goes to. */
export function MealPicker({ value, onChange, className }: MealPickerProps) {
  return (
    <SegmentedControl
      label="Meal"
      size="sm"
      block
      value={value}
      onChange={onChange}
      options={MEAL_SLOTS.map((slot) => ({ value: slot, label: MEAL_SLOT_LABELS[slot] }))}
      className={className}
    />
  )
}

export interface NumberTileProps {
  label: string
  /** `null` shows a dash: nothing entered yet. */
  value: number | null
  unit?: string
  decimals?: number
  onPress: () => void
  /** The field the number pad is editing. */
  active?: boolean
  className?: string
}

/** A number field that opens the number pad: label on top, value beneath, like a small stat. */
export function NumberTile({ label, value, unit, decimals = 1, onPress, active, className }: NumberTileProps) {
  return (
    <button
      type="button"
      aria-label={`${label}: ${value == null ? 'not set' : formatNumber(value, { maxDecimals: decimals })}${unit ? ` ${unit}` : ''}. Edit`}
      onClick={() => {
        haptics.tap()
        onPress()
      }}
      className={cn(
        'press hl flex min-h-16 min-w-0 flex-col justify-center rounded-md border bg-surface-2 px-3 py-2 text-left active:bg-surface-3',
        active ? 'border-accent/60' : 'border-line-strong',
        className,
      )}
    >
      <span className="tick truncate">{label}</span>
      <span className="mt-1 flex items-baseline gap-1">
        <span className={cn('display text-xl leading-none', value == null ? 'text-fg-3' : 'text-fg')}>
          {value == null ? '–' : formatNumber(value, { maxDecimals: decimals })}
        </span>
        {unit ? <span className="unit">{unit}</span> : null}
      </span>
    </button>
  )
}

/** A labelled group inside a sheet or a form: mono eyebrow, then the control. */
export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="eyebrow">{label}</span>
        {hint ? <span className="truncate text-xs text-fg-2">{hint}</span> : null}
      </div>
      {children}
    </div>
  )
}

export interface PadFieldProps {
  /** Visible label above the field. */
  label: string
  /** `null` shows the placeholder. */
  value: number | null
  unit?: string
  decimals?: number
  placeholder?: string
  onPress: () => void
  className?: string
}

/** A number field that looks like a text field and opens the number pad. For forms, next to `TextField`s. */
export function PadField({ label, value, unit, decimals = 1, placeholder = '0', onPress, className }: PadFieldProps) {
  return (
    <div className={className}>
      <div className="mb-1.5 text-sm font-medium text-fg-2">{label}</div>
      <button
        type="button"
        aria-label={`${label}: ${value == null ? 'not set' : formatNumber(value, { maxDecimals: decimals })}${unit ? ` ${unit}` : ''}. Edit`}
        onClick={() => {
          haptics.tap()
          onPress()
        }}
        className="press hl flex h-12 w-full items-center gap-2.5 rounded-md border border-line-strong bg-surface-2 px-3.5 text-left active:bg-surface-3"
      >
        <span className={cn('min-w-0 flex-1 truncate text-md tabular-nums', value == null ? 'text-fg-3' : 'text-fg')}>
          {value == null ? placeholder : formatNumber(value, { maxDecimals: decimals })}
        </span>
        {unit ? <span className="shrink-0 text-sm text-fg-2">{unit}</span> : null}
      </button>
    </div>
  )
}
