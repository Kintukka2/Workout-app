import * as SliderPrimitive from '@radix-ui/react-slider'
import { useRef } from 'react'
import { cn } from './cn'
import { haptics } from './haptics'
import { toneVar, type Tone } from './tone'

export interface SliderProps {
  value: number
  onChange: (value: number) => void
  /** Called when the thumb is released. Persist here, not on every move. */
  onCommit?: (value: number) => void
  min?: number
  max?: number
  step?: number
  /** Accessible name: "Soreness". */
  label: string
  /** Text for screen readers: `(v) => `${v} of 10``. */
  formatValue?: (value: number) => string
  /**
   * Colour of the filled part of the track and its ticks. Default `neutral`,
   * so a slider never competes with the screen's one lime action. Pass a data
   * hue when the scale measures what the hue encodes (violet for sleep).
   */
  tone?: Tone
  /** Tick ruler under the track. A number sets how many ticks; `true` draws one per step (up to 41). */
  ticks?: boolean | number
  disabled?: boolean
  className?: string
}

/**
 * Pick a value on a scale by dragging. A tick ruler can sit under the track;
 * each step gives a light haptic. Works inside sheets (it opts out of their
 * drag). The thumb is off-white whatever the tone.
 */
export function Slider({
  value,
  onChange,
  onCommit,
  min = 0,
  max = 100,
  step = 1,
  label,
  formatValue,
  tone = 'neutral',
  ticks,
  disabled,
  className,
}: SliderProps) {
  const last = useRef(value)
  const color = toneVar[tone]
  const steps = Math.round((max - min) / step)
  const tickCount = ticks === true ? (steps <= 40 ? steps : 20) : typeof ticks === 'number' ? ticks : 0
  const ratio = max > min ? (value - min) / (max - min) : 0

  return (
    <div className={cn('w-full', disabled && 'opacity-40', className)} data-vaul-no-drag>
      <SliderPrimitive.Root
        value={[value]}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onValueChange={([next]) => {
          if (next === last.current) return
          last.current = next
          haptics.select()
          onChange(next)
        }}
        onValueCommit={([next]) => onCommit?.(next)}
        className="relative flex h-12 w-full touch-none items-center select-none"
      >
        <SliderPrimitive.Track className="relative h-1 w-full grow rounded-full bg-surface-4">
          <SliderPrimitive.Range className="absolute h-full rounded-full" style={{ background: color }} />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          aria-label={label}
          aria-valuetext={formatValue?.(value)}
          className={cn(
            'block size-6 rounded-full border-[3px] border-ground bg-fg shadow-[0_0_0_1px_var(--color-line-strong)]',
            'transition-[scale] duration-(--dur-spring) ease-spring active:scale-115',
            // 48px hit area around the 24px thumb.
            'relative after:absolute after:top-1/2 after:left-1/2 after:size-12 after:-translate-1/2 after:content-[""]',
          )}
        />
      </SliderPrimitive.Root>

      {tickCount > 0 ? (
        <div aria-hidden className="-mt-2.5 flex h-2.5 items-start justify-between px-3">
          {Array.from({ length: tickCount + 1 }, (_, i) => {
            const major = i % 5 === 0
            const lit = i / tickCount <= ratio + 1e-6
            return (
              <span
                key={i}
                className={cn('w-px rounded-full', major ? 'h-2.5' : 'h-1.5')}
                style={{ background: lit ? color : 'var(--color-fg-3)', opacity: lit ? (major ? 0.9 : 0.6) : major ? 0.6 : 0.35 }}
              />
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
