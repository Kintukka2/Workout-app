/**
 * Pieces the onboarding steps share: the progress rule under the header, a
 * section label, and the selectable card used for single and multiple choice.
 */
import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/ui/cn'
import { haptics } from '@/ui/haptics'

/** Thin segmented rule: one segment per step, the ones reached in off-white. */
export function StepProgress({ current, total }: { current: number; total: number }) {
  return (
    <div
      role="progressbar"
      aria-label="Setup progress"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current}
      aria-valuetext={`Step ${current} of ${total}`}
      className="flex gap-1.5"
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn(
            'h-[3px] min-w-0 flex-1 rounded-full transition-colors duration-(--dur-slow) ease-out',
            i < current ? 'bg-fg' : 'bg-surface-4',
          )}
        />
      ))}
    </div>
  )
}

/**
 * A labelled block of a step. The label is a mono eyebrow; at the end of its
 * line sits a `hint` (a caps annotation) or the `unit` the block's numbers
 * are in, which keeps its own case.
 */
export function Field({
  label,
  hint,
  unit,
  children,
  className,
}: {
  label: string
  hint?: ReactNode
  unit?: string
  children: ReactNode
  className?: string
}) {
  return (
    <section className={className}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="eyebrow">{label}</h2>
        {unit ? <span className="unit">{unit}</span> : hint ? <span className="tick">{hint}</span> : null}
      </div>
      {children}
    </section>
  )
}

export interface OptionCardProps {
  title: ReactNode
  /** One or two lines under the title. */
  description?: ReactNode
  /** Mono line under the description: days, weeks, level. */
  meta?: ReactNode
  /** At the end of the title line: a status pill. */
  badge?: ReactNode
  selected: boolean
  onSelect: () => void
  /** `radio` for one of several (default), `checkbox` for any number. */
  role?: 'radio' | 'checkbox'
  className?: string
}

/**
 * A choice as a card. The whole card is the control; the mark at the end
 * shows the state, so selection never rests on colour alone. Selected is
 * off-white, like every selected state in the app.
 */
export function OptionCard({ title, description, meta, badge, selected, onSelect, role = 'radio', className }: OptionCardProps) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={selected}
      onClick={() => {
        haptics.select()
        onSelect()
      }}
      className={cn(
        'press hl flex w-full items-start gap-3 rounded-lg border p-4 text-left',
        selected ? 'border-fg/70 bg-surface-3' : 'border-line bg-surface-1 active:bg-surface-3',
        className,
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="min-w-0 truncate text-md font-semibold text-fg">{title}</span>
          {badge}
        </span>
        {meta ? <span className="tick mt-1.5 block">{meta}</span> : null}
        {description ? <span className="mt-1.5 block text-pretty text-sm text-fg-2">{description}</span> : null}
      </span>
      <span
        aria-hidden
        className={cn(
          'mt-0.5 grid size-6 shrink-0 place-items-center border-[1.5px] transition-colors duration-(--dur-base) ease-out',
          role === 'checkbox' ? 'rounded-[7px]' : 'rounded-full',
          selected ? 'border-fg bg-fg text-ink' : 'border-fg-3',
        )}
      >
        {selected ? <Check className="size-4" strokeWidth={3} /> : null}
      </span>
    </button>
  )
}
