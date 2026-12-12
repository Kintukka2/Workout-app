import { Check, ChevronsUpDown } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { MUSCLE_GROUP_IDS, MUSCLE_GROUPS, MUSCLE_IDS, MUSCLES } from '@/data/types'
import type { MuscleId } from '@/data/types'
import { Button } from '@/ui/Button'
import { cn } from '@/ui/cn'
import { haptics } from '@/ui/haptics'
import { Sheet } from '@/ui/Sheet'
import { muscleNames } from './muscles'

export interface MuscleSelectFieldProps {
  /** Field label, above the trigger. */
  label: string
  /** Title of the sheet. */
  title: string
  /** One line under the sheet title. */
  description?: string
  value: readonly MuscleId[]
  onChange: (value: MuscleId[]) => void
  /** Muscles that cannot be chosen here: the ones the other field holds. */
  unavailable?: readonly MuscleId[]
  /** Most muscles that can be chosen. */
  max?: number
  placeholder?: string
  error?: ReactNode
  /** Opened from inside another sheet. */
  nested?: boolean
  className?: string
}

/**
 * Pick several muscles from the taxonomy, grouped by region. Looks like the
 * `Select` field and opens a sheet like it, but keeps the sheet open so more
 * than one can be chosen.
 */
export function MuscleSelectField({
  label,
  title,
  description,
  value,
  onChange,
  unavailable = [],
  max,
  placeholder = 'Select',
  error,
  nested,
  className,
}: MuscleSelectFieldProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const full = max !== undefined && value.length >= max

  const toggle = (muscle: MuscleId) => {
    if (value.includes(muscle)) {
      haptics.select()
      onChange(value.filter((item) => item !== muscle))
    } else if (full) {
      haptics.warning()
    } else {
      haptics.select()
      onChange([...value, muscle])
    }
  }

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg-2">
        {label}
      </label>
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={error ? true : undefined}
        onClick={() => {
          haptics.tap()
          setOpen(true)
        }}
        className={cn(
          'press hl flex h-12 w-full items-center gap-2.5 rounded-md border bg-surface-2 px-3.5 text-left active:bg-surface-3',
          error ? 'border-coral/60' : 'border-line-strong',
        )}
      >
        <span className={cn('min-w-0 flex-1 truncate text-md', value.length > 0 ? 'text-fg' : 'text-fg-3')}>
          {value.length > 0 ? muscleNames(value) : placeholder}
        </span>
        <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-fg-2" />
      </button>
      {error ? (
        <p role="alert" className="mt-1.5 text-xs text-coral">
          {error}
        </p>
      ) : null}

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        nested={nested}
        padded={false}
        size="full"
        footer={
          <Button block onClick={() => setOpen(false)}>
            Done
          </Button>
        }
      >
        <div className="px-2 pb-2">
          {MUSCLE_GROUP_IDS.map((group) => (
            <div key={group} role="group" aria-label={MUSCLE_GROUPS[group].name}>
              <div className="eyebrow px-3 pt-3 pb-1.5">{MUSCLE_GROUPS[group].name}</div>
              {MUSCLE_IDS.filter((muscle) => MUSCLES[muscle].group === group).map((muscle) => {
                const selected = value.includes(muscle)
                const taken = unavailable.includes(muscle)
                const blocked = taken || (full && !selected)
                return (
                  <button
                    key={muscle}
                    type="button"
                    role="checkbox"
                    aria-checked={selected}
                    aria-disabled={blocked}
                    onClick={() => {
                      if (taken) haptics.warning()
                      else toggle(muscle)
                    }}
                    className={cn(
                      'flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-left',
                      'transition-colors duration-(--dur-base) ease-out active:bg-white/6',
                      selected && 'bg-white/5',
                      blocked && 'opacity-40',
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate text-base font-medium text-fg">{MUSCLES[muscle].name}</span>
                    {taken ? <span className="tick">In use</span> : null}
                    {selected ? <Check aria-hidden className="size-5 shrink-0 text-fg" strokeWidth={2.5} /> : null}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </Sheet>
    </div>
  )
}
