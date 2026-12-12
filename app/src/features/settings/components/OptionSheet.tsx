import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/ui/cn'
import { haptics } from '@/ui/haptics'
import { Sheet } from '@/ui/Sheet'

export interface Option<T extends string> {
  value: T
  label: string
  /** Second line: what choosing it means. */
  description?: string
  /** Mono text at the end of the row: a value, an example. */
  detail?: ReactNode
}

export interface OptionSheetProps<T extends string> {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  options: readonly Option<T>[]
  value: T | null
  /** Called with the choice; the sheet then closes. */
  onChange: (value: T) => void
  /** Shown under the options: a caveat, a note on what changes. */
  footnote?: ReactNode
}

/** Choose one of a handful of options in a bottom sheet. The choice applies at once. */
export function OptionSheet<T extends string>({
  open,
  onOpenChange,
  title,
  description,
  options,
  value,
  onChange,
  footnote,
}: OptionSheetProps<T>) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title} description={description} padded={false}>
      <div role="listbox" aria-label={title} className="px-2">
        {options.map((option) => {
          const selected = option.value === value
          return (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={selected}
              onClick={() => {
                haptics.select()
                onChange(option.value)
                onOpenChange(false)
              }}
              className={cn(
                'flex min-h-14 w-full items-center gap-3 rounded-md px-3 py-2.5 text-left',
                'transition-colors duration-(--dur-base) ease-out active:bg-white/6',
                selected && 'bg-white/5',
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-medium text-fg">{option.label}</span>
                {option.description ? <span className="mt-0.5 block text-sm text-fg-2">{option.description}</span> : null}
              </span>
              {option.detail ? <span className="unit shrink-0">{option.detail}</span> : null}
              <Check
                aria-hidden
                className={cn('size-5 shrink-0 text-fg transition-opacity duration-(--dur-base)', selected ? 'opacity-100' : 'opacity-0')}
                strokeWidth={2.5}
              />
            </button>
          )
        })}
      </div>
      {footnote ? <p className="px-gutter pt-3 text-pretty text-xs leading-[1.5] text-fg-2">{footnote}</p> : null}
    </Sheet>
  )
}
