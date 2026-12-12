import { Check, ChevronsUpDown } from 'lucide-react'
import { useId, useMemo, useState, type ReactNode } from 'react'
import { cn } from './cn'
import { EmptyState } from './EmptyState'
import { haptics } from './haptics'
import { Sheet } from './Sheet'
import { SearchField } from './TextField'

export interface SelectOption<T extends string> {
  value: T
  label: string
  /** Second line in the list. */
  description?: string
  /** Icon or tile before the label. */
  icon?: ReactNode
  disabled?: boolean
}

export interface SelectProps<T extends string> {
  value: T | null
  onChange: (value: T) => void
  options: readonly SelectOption<T>[]
  /** Field label, above the trigger. */
  label?: ReactNode
  /** Title of the sheet. Defaults to the label when it is a string. */
  title?: string
  placeholder?: string
  hint?: ReactNode
  error?: ReactNode
  /** Adds a search field to the sheet. Default: on from twelve options. */
  searchable?: boolean
  disabled?: boolean
  /** Opened from inside another sheet. */
  nested?: boolean
  className?: string
}

/**
 * Pick one from a list. The field opens a bottom sheet rather than a
 * dropdown: bigger targets, room for descriptions, searchable when long.
 */
export function Select<T extends string>({
  value,
  onChange,
  options,
  label,
  title,
  placeholder = 'Select',
  hint,
  error,
  searchable,
  disabled,
  nested,
  className,
}: SelectProps<T>) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selected = options.find((option) => option.value === value)
  const showSearch = searchable ?? options.length >= 12
  const sheetTitle = title ?? (typeof label === 'string' ? label : 'Select')

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) => o.label.toLowerCase().includes(q) || o.description?.toLowerCase().includes(q))
  }, [options, query])

  return (
    <div className={className}>
      {label ? (
        <label id={`${id}-label`} htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg-2">
          {label}
        </label>
      ) : null}
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={error ? true : undefined}
        onClick={() => {
          haptics.tap()
          setQuery('')
          setOpen(true)
        }}
        className={cn(
          'press hl flex h-12 w-full items-center gap-2.5 rounded-md border bg-surface-2 px-3.5 text-left',
          'active:bg-surface-3 disabled:opacity-40',
          error ? 'border-coral/60' : 'border-line-strong',
        )}
      >
        {selected?.icon ? <span className="grid shrink-0 place-items-center [&_svg]:size-[18px]">{selected.icon}</span> : null}
        <span className={cn('min-w-0 flex-1 truncate text-md', selected ? 'text-fg' : 'text-fg-3')}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-fg-2" />
      </button>
      {error ? (
        <p role="alert" className="mt-1.5 text-xs text-coral">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-fg-2">{hint}</p>
      ) : null}

      <Sheet open={open} onOpenChange={setOpen} title={sheetTitle} nested={nested} padded={false} size={showSearch ? 'full' : 'auto'}>
        {showSearch ? (
          <div className="sticky top-0 z-10 bg-surface-1 px-gutter pb-3">
            <SearchField value={query} onChange={setQuery} placeholder={`Search ${sheetTitle.toLowerCase()}`} />
          </div>
        ) : null}
        <div role="listbox" aria-label={sheetTitle} className="px-2">
          {visible.map((option) => {
            const isSelected = option.value === value
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={option.disabled}
                onClick={() => {
                  haptics.select()
                  onChange(option.value)
                  setOpen(false)
                }}
                className={cn(
                  'flex min-h-14 w-full items-center gap-3 rounded-md px-3 py-2.5 text-left',
                  'transition-colors duration-(--dur-base) ease-out active:bg-white/6 disabled:opacity-40',
                  isSelected && 'bg-white/5',
                )}
              >
                {option.icon ? <span className="grid shrink-0 place-items-center">{option.icon}</span> : null}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-medium text-fg">{option.label}</span>
                  {option.description ? (
                    <span className="mt-0.5 block truncate text-sm text-fg-2">{option.description}</span>
                  ) : null}
                </span>
                {/* The chosen option is a selected state: off-white, like a selected chip. */}
                {isSelected ? <Check aria-hidden className="size-5 shrink-0 text-fg" strokeWidth={2.5} /> : null}
              </button>
            )
          })}
          {visible.length === 0 ? <EmptyState title="No match" body="Try a shorter search." /> : null}
        </div>
      </Sheet>
    </div>
  )
}
