import * as SwitchPrimitive from '@radix-ui/react-switch'
import { useId, type CSSProperties, type ReactNode } from 'react'
import { cn } from './cn'
import { haptics } from './haptics'
import { toneSolid, type Tone } from './tone'

export interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Accessible name. Required unless the switch sits in a `SwitchRow` or a `<label>`. */
  label?: string
  /**
   * Colour of the track while on. Default `neutral`: off-white, like every
   * other selected state, so a list of switches never competes with the
   * screen's one lime action. Pass a data hue only for a switch that turns on
   * what the hue encodes; `accent` only where the switch is the screen's point.
   */
  tone?: Tone
  disabled?: boolean
  id?: string
  className?: string
}

/**
 * On/off for a setting that applies at once. The thumb springs across.
 *
 * On and off differ twice over, so the state reads without colour: the knob
 * changes side, and the track turns from a dark well with a grey knob into a
 * bright fill with a dark one.
 */
export function Switch({ checked, onChange, label, tone = 'neutral', disabled, id, className }: SwitchProps) {
  return (
    <SwitchPrimitive.Root
      id={id}
      checked={checked}
      disabled={disabled}
      aria-label={label}
      onCheckedChange={(next) => {
        haptics.select()
        onChange(next)
      }}
      style={{ '--switch-on': toneSolid[tone] } as CSSProperties}
      className={cn(
        'hit relative inline-flex h-8 w-[52px] shrink-0 items-center rounded-full border p-[3px]',
        'transition-colors duration-(--dur-base) ease-out disabled:opacity-40',
        'border-line-strong bg-surface-4 data-[state=checked]:border-transparent data-[state=checked]:bg-(--switch-on)',
        className,
      )}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'block size-6 rounded-full bg-fg-2 transition-[translate,background-color] duration-(--dur-spring) ease-spring',
          'data-[state=checked]:translate-x-5 data-[state=checked]:bg-ink',
        )}
      />
    </SwitchPrimitive.Root>
  )
}

export interface SwitchRowProps extends Omit<SwitchProps, 'label' | 'id' | 'className'> {
  title: ReactNode
  subtitle?: ReactNode
  leading?: ReactNode
  className?: string
}

/** A labelled switch as a list row. The whole row toggles. Put it in a `List`. */
export function SwitchRow({ title, subtitle, leading, checked, onChange, tone, disabled, className }: SwitchRowProps) {
  const id = useId()
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-14 w-full items-center gap-3 px-4 py-2.5 transition-colors duration-(--dur-base) ease-out active:bg-white/5',
        disabled && 'opacity-40',
        className,
      )}
    >
      {leading ? <span className="grid shrink-0 place-items-center">{leading}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium text-fg">{title}</span>
        {subtitle ? <span className="mt-0.5 block text-sm text-fg-2">{subtitle}</span> : null}
      </span>
      <Switch id={id} checked={checked} onChange={onChange} tone={tone} disabled={disabled} />
    </label>
  )
}
