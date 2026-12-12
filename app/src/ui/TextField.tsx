import { CircleAlert, Search, X } from 'lucide-react'
import { useId, type InputHTMLAttributes, type ReactNode, type Ref, type TextareaHTMLAttributes } from 'react'
import { cn } from './cn'
import { haptics } from './haptics'

interface FieldChrome {
  /** Visible label above the field. Always give one; a placeholder is not a label. */
  label?: ReactNode
  /** Helper text under the field. */
  hint?: ReactNode
  /** Error text under the field. Replaces the hint and turns the border coral. */
  error?: ReactNode
  /** Icon or text inside the field, before the input. */
  leading?: ReactNode
  /** Icon, unit or button inside the field, after the input. */
  trailing?: ReactNode
  className?: string
}

const shell = cn(
  'hl flex w-full items-center gap-2.5 rounded-md border bg-surface-2 px-3.5 text-fg',
  'transition-[border-color,box-shadow] duration-(--dur-base) ease-out',
  'focus-within:border-accent/60 focus-within:shadow-[0_0_0_3px_rgb(200_255_46/0.14)]',
)

function FieldFrame({
  id,
  label,
  hint,
  error,
  className,
  children,
}: Pick<FieldChrome, 'label' | 'hint' | 'error' | 'className'> & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      {label ? (
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg-2">
          {label}
        </label>
      ) : null}
      {children}
      {error ? (
        <p id={`${id}-note`} role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs text-coral">
          <CircleAlert aria-hidden className="mt-px size-3.5 shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-note`} className="mt-1.5 text-xs text-fg-2">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export interface TextFieldProps
  extends FieldChrome,
    Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'size' | 'className'> {
  value: string
  onChange: (value: string) => void
  ref?: Ref<HTMLInputElement>
}

/**
 * Single-line text input with a label, a hint and an error slot. For numbers
 * during a workout use `NumberPad`; for a choice from a list use `Select`.
 */
export function TextField({ label, hint, error, leading, trailing, className, value, onChange, id, ref, ...rest }: TextFieldProps) {
  const autoId = useId()
  const fieldId = id ?? autoId
  return (
    <FieldFrame id={fieldId} label={label} hint={hint} error={error} className={className}>
      <div className={cn(shell, 'h-12', error ? 'border-coral/60' : 'border-line-strong')}>
        {leading ? <span className="grid shrink-0 place-items-center text-fg-2 [&_svg]:size-[18px]">{leading}</span> : null}
        <input
          ref={ref}
          id={fieldId}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${fieldId}-note` : undefined}
          className="h-full min-w-0 flex-1 bg-transparent text-md text-fg outline-none placeholder:text-fg-3"
          {...rest}
        />
        {trailing ? <span className="flex shrink-0 items-center text-sm text-fg-2 [&_svg]:size-[18px]">{trailing}</span> : null}
      </div>
    </FieldFrame>
  )
}

export interface TextAreaProps
  extends Pick<FieldChrome, 'label' | 'hint' | 'error' | 'className'>,
    Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value' | 'className'> {
  value: string
  onChange: (value: string) => void
  ref?: Ref<HTMLTextAreaElement>
}

/** Multi-line text: notes. Grows with its content up to about eight lines. */
export function TextArea({ label, hint, error, className, value, onChange, id, rows = 3, ref, ...rest }: TextAreaProps) {
  const autoId = useId()
  const fieldId = id ?? autoId
  return (
    <FieldFrame id={fieldId} label={label} hint={hint} error={error} className={className}>
      <div className={cn(shell, 'py-3', error ? 'border-coral/60' : 'border-line-strong')}>
        <textarea
          ref={ref}
          id={fieldId}
          rows={rows}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${fieldId}-note` : undefined}
          className="field-sizing-content max-h-48 min-h-[4.5rem] w-full resize-none bg-transparent text-md leading-6 text-fg outline-none placeholder:text-fg-3"
          {...rest}
        />
      </div>
    </FieldFrame>
  )
}

export interface SearchFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'size' | 'className' | 'type'> {
  value: string
  onChange: (value: string) => void
  /** Accessible name. Default "Search". */
  label?: string
  className?: string
  ref?: Ref<HTMLInputElement>
}

/** Pill search input with a clear button. Filter as the user types; there is no submit. */
export function SearchField({ value, onChange, label = 'Search', placeholder = 'Search', className, ref, ...rest }: SearchFieldProps) {
  return (
    <div
      className={cn(
        'hl flex h-11 w-full items-center gap-2.5 rounded-full border border-line bg-surface-2 pr-1.5 pl-4',
        'transition-[border-color] duration-(--dur-base) ease-out focus-within:border-line-strong',
        className,
      )}
    >
      <Search aria-hidden className="size-[18px] shrink-0 text-fg-2" />
      <input
        ref={ref}
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-full min-w-0 flex-1 bg-transparent text-md text-fg outline-none placeholder:text-fg-3"
        {...rest}
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            haptics.tap()
            onChange('')
          }}
          className="press hit relative grid size-8 shrink-0 place-items-center rounded-full text-fg-2 active:bg-white/8"
        >
          <X className="size-4" />
        </button>
      ) : null}
    </div>
  )
}
