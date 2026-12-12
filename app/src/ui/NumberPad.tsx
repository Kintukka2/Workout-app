import { ArrowRight, Check, Delete } from 'lucide-react'
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { cn } from './cn'
import { haptics } from './haptics'
import { Sheet } from './Sheet'

export interface NumberPadProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The number being edited. `null` is empty. */
  value: number | null
  /** Called on every key, so the field behind the pad updates as you type. */
  onChange: (value: number | null) => void
  /**
   * What is being entered: "Weight", "Reps · Set 3". Shown as the eyebrow.
   * It also identifies the field: when it changes (Next moved on), the pad
   * starts over with the new field's value selected.
   */
  label: string
  /** Unit after the value: "kg", "reps". */
  unit?: string
  /** Size of the plus and minus keys: 2.5 for kilograms, 1 for reps. Default 1. */
  step?: number
  /** Decimals allowed. 0 hides the decimal key. Default 2. */
  decimals?: number
  min?: number
  max?: number
  /** One line under the value: "Last time 80 kg × 8". */
  hint?: ReactNode
  /**
   * Makes the confirm key a Next key that moves to the following field
   * (weight to reps, reps to the next set). Done then moves to the corner as
   * a quiet text button. Without `onNext` the confirm key is Done, and it is
   * the only one.
   */
  onNext?: () => void
  nextLabel?: string
  /** Called by Done, before the pad closes. */
  onDone?: () => void
}

/**
 * The keypad for weight and reps. Faster and steadier than the system
 * keyboard: big keys, a step up and down, and Next to move through a set
 * without closing it.
 *
 * When it opens, the current value is selected: the first digit replaces it,
 * while plus and minus adjust it.
 *
 * The lime key is the pad's one confirm: Done, or Next when there is a field
 * to move on to.
 */
export function NumberPad(props: NumberPadProps) {
  const { open, onOpenChange, label } = props
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={label} hideHeader dim="light">
      {/* Keyed by field: moving to another field resets what has been typed. */}
      <Pad key={label} {...props} />
    </Sheet>
  )
}

function toBuffer(value: number | null, decimals: number): string {
  if (value == null || !Number.isFinite(value)) return ''
  return String(Number(value.toFixed(decimals)))
}

function parse(buffer: string): number | null {
  if (buffer === '' || buffer === '.') return null
  const n = Number(buffer)
  return Number.isFinite(n) ? n : null
}

const keyBase =
  'press grid h-14 select-none place-items-center rounded-md border border-line bg-surface-2 text-fg hl active:bg-surface-4'

function Pad({
  onOpenChange,
  value,
  onChange,
  label,
  unit,
  step = 1,
  decimals = 2,
  min = 0,
  max = 99999,
  hint,
  onNext,
  nextLabel = 'Next',
  onDone,
}: NumberPadProps) {
  const [buffer, setBuffer] = useState(() => toBuffer(value, decimals))
  // True while the whole value is "selected": the next digit starts over.
  const [fresh, setFresh] = useState(true)

  const commit = (next: string, nextFresh = false) => {
    setBuffer(next)
    setFresh(nextFresh)
    const parsed = parse(next)
    onChange(parsed == null ? null : Math.min(max, Math.max(min, parsed)))
  }

  const digit = (d: string) => {
    haptics.tap()
    if (fresh) return commit(d)
    const [whole, fraction] = buffer.split('.')
    if (fraction !== undefined) {
      if (fraction.length < decimals) commit(buffer + d)
      return
    }
    if (whole === '0') return commit(d)
    if (whole.length < 5) commit(buffer + d)
  }

  const point = () => {
    if (decimals <= 0) return
    haptics.tap()
    if (fresh || buffer === '') return commit('0.')
    if (!buffer.includes('.')) commit(buffer + '.')
  }

  const backspace = () => {
    haptics.tap()
    commit(fresh ? '' : buffer.slice(0, -1))
  }

  const nudge = (direction: 1 | -1) => {
    const current = parse(buffer) ?? 0
    const next = Math.min(max, Math.max(min, Number((current + direction * step).toFixed(Math.max(decimals, 0)))))
    if (next === current && buffer !== '') {
      // Already at the limit.
      haptics.warning()
      return
    }
    haptics.select()
    commit(toBuffer(next, decimals), true)
  }

  const done = () => {
    haptics.success()
    onDone?.()
    onOpenChange(false)
  }

  const next = () => {
    if (!onNext) return done()
    haptics.select()
    onNext()
  }

  // Hardware keyboard, for desktop and for tests.
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    if (/^\d$/.test(event.key)) digit(event.key)
    else if (event.key === '.' || event.key === ',') point()
    else if (event.key === 'Backspace') backspace()
    else if (event.key === 'ArrowUp') nudge(1)
    else if (event.key === 'ArrowDown') nudge(-1)
    else if (event.key === 'Enter') next()
    else return
    event.preventDefault()
  })
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  const stepText = String(step)

  return (
    <>
      <div className="flex items-start justify-between gap-4 pt-3">
        <div className="min-w-0">
          <div className="eyebrow">{label}</div>
          <div className="mt-2 flex items-baseline gap-2" aria-live="polite">
            <span
              className={cn(
                'display -mx-1.5 rounded-sm px-1.5 text-5xl leading-none transition-colors duration-(--dur-quick)',
                buffer === '' ? 'text-fg-3' : 'text-fg',
                fresh && buffer !== '' && 'bg-accent/18',
              )}
            >
              {buffer === '' ? '0' : buffer}
            </span>
            {/* A steady caret marks the insertion point once typing has started. */}
            <span aria-hidden className={cn('-ml-1 h-10 w-0.5 self-center rounded-full bg-accent', fresh && 'opacity-0')} />
            {unit ? <span className="unit">{unit}</span> : null}
          </div>
          <div className="mt-2 min-h-4 text-xs text-fg-2">{hint}</div>
        </div>
        {/* With a Next key the pad still needs a way to finish. It is the lesser action, so it is quiet. */}
        {onNext ? (
          <button
            type="button"
            onClick={done}
            className="press hit relative -mr-1 rounded-full px-3 py-1.5 text-sm font-medium text-fg-2 active:bg-white/8"
          >
            Done
          </button>
        ) : null}
      </div>

      <div className="mt-4 grid grid-cols-4 gap-2" data-vaul-no-drag>
        {['1', '2', '3'].map((d) => (
          <DigitKey key={d} d={d} onPress={digit} />
        ))}
        <button type="button" aria-label="Delete" onClick={backspace} className={cn(keyBase, 'text-fg-2')}>
          <Delete className="size-6" />
        </button>

        {['4', '5', '6'].map((d) => (
          <DigitKey key={d} d={d} onPress={digit} />
        ))}
        <button type="button" aria-label={`Add ${stepText}`} onClick={() => nudge(1)} className={cn(keyBase, 'font-mono text-sm font-medium')}>
          +{stepText}
        </button>

        {['7', '8', '9'].map((d) => (
          <DigitKey key={d} d={d} onPress={digit} />
        ))}
        <button type="button" aria-label={`Subtract ${stepText}`} onClick={() => nudge(-1)} className={cn(keyBase, 'font-mono text-sm font-medium')}>
          −{stepText}
        </button>

        {decimals > 0 ? (
          <button type="button" aria-label="Decimal point" onClick={point} className={cn(keyBase, 'display text-2xl')}>
            .
          </button>
        ) : (
          <span />
        )}
        <DigitKey d="0" onPress={digit} />
        <button
          type="button"
          onClick={next}
          className="press col-span-2 flex h-14 items-center justify-center gap-2 rounded-md bg-accent text-md font-semibold text-ink active:brightness-90"
        >
          {onNext ? (
            <>
              {nextLabel}
              <ArrowRight className="size-5" />
            </>
          ) : (
            <>
              <Check className="size-5" strokeWidth={2.5} />
              Done
            </>
          )}
        </button>
      </div>
    </>
  )
}

function DigitKey({ d, onPress }: { d: string; onPress: (d: string) => void }) {
  return (
    <button type="button" onClick={() => onPress(d)} className={cn(keyBase, 'display text-2xl')}>
      {d}
    </button>
  )
}
