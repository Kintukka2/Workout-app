import { useState, type ReactNode } from 'react'
import { cn } from '@/ui/cn'
import { formatNumber } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { NumberPad } from '@/ui/NumberPad'

export interface NumberFieldDef {
  /** Unique within the grid. */
  id: string
  /** Mono caps label on the tile, and the keypad's label. */
  label: string
  value: number | null
  /** Called on every key, so results follow the typing. `null` when the field is emptied. */
  onChange: (value: number | null) => void
  unit?: string
  /** Size of the keypad's plus and minus keys. Default 1. */
  step?: number
  /** Decimals allowed. Default 0. */
  decimals?: number
  min?: number
  max?: number
  /** One line under the value on the keypad. */
  hint?: ReactNode
  /** How the value is printed on the tile. Default: the number with up to `decimals` decimals. */
  format?: (value: number) => string
}

export interface FieldGridProps {
  fields: readonly NumberFieldDef[]
  columns?: 1 | 2 | 3
  className?: string
}

/**
 * The inputs of a calculator: a grid of number tiles sharing one keypad.
 * Tapping a tile opens the keypad on it; Next moves through the tiles in
 * order, so a set of numbers is entered without closing it.
 */
export function FieldGrid({ fields, columns = 2, className }: FieldGridProps) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const activeIndex = fields.findIndex((field) => field.id === activeId)
  const active = activeIndex >= 0 ? fields[activeIndex] : undefined
  const following = activeIndex >= 0 ? fields[activeIndex + 1] : undefined
  // The keypad keeps showing the field it was opened on while it slides away.
  const [lastId, setLastId] = useState<string | null>(null)
  if (activeId !== null && activeId !== lastId) setLastId(activeId)
  const shown = active ?? fields.find((field) => field.id === lastId)
  const fillers = (columns - (fields.length % columns)) % columns

  return (
    <>
      <div
        className={cn('hl grid gap-px overflow-hidden rounded-lg border border-line bg-line', className)}
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {fields.map((field) => {
          const text = field.value == null ? null : field.format ? field.format(field.value) : formatNumber(field.value, { maxDecimals: field.decimals ?? 0, group: false })
          return (
            <button
              key={field.id}
              type="button"
              onClick={() => {
                haptics.tap()
                setActiveId(field.id)
              }}
              aria-label={`${field.label}: ${text ?? 'not set'}${field.unit ? ` ${field.unit}` : ''}. Edit`}
              data-field={field.id}
              className="flex min-h-22 flex-col items-start justify-between gap-2 bg-surface-1 p-4 text-left transition-colors duration-(--dur-base) ease-out active:bg-surface-3"
            >
              <span className="eyebrow truncate">{field.label}</span>
              <span className="flex min-w-0 items-baseline gap-1.5">
                {/* `leading-none` comes after the size: the class merger drops a line height that precedes a font size. */}
                <span className={cn('display truncate', columns === 3 ? 'text-3xl' : 'text-4xl', 'leading-none', text == null ? 'text-fg-3' : 'text-fg')}>
                  {text ?? '–'}
                </span>
                {field.unit ? <span className="unit shrink-0">{field.unit}</span> : null}
              </span>
            </button>
          )
        })}
        {Array.from({ length: fillers }, (_, i) => (
          <div key={i} aria-hidden className="bg-surface-1" />
        ))}
      </div>

      <NumberPad
        open={active !== undefined}
        onOpenChange={(open) => {
          if (!open) setActiveId(null)
        }}
        label={shown?.label ?? ''}
        unit={shown?.unit}
        value={shown?.value ?? null}
        onChange={(value) => active?.onChange(value)}
        step={shown?.step}
        decimals={shown?.decimals ?? 0}
        min={shown?.min}
        max={shown?.max}
        hint={shown?.hint}
        onNext={following ? () => setActiveId(following.id) : undefined}
      />
    </>
  )
}
