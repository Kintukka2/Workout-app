import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type { CSSProperties, HTMLAttributes, Ref } from 'react'
import { cn } from './cn'
import { toneVar, type Tone } from './tone'

const card = cva('relative isolate overflow-hidden border', {
  variants: {
    variant: {
      /** Resting surface: one step off black, 7% hairline. */
      flat: 'hl rounded-lg border-line bg-surface-1',
      /** One step up: the card that matters in a group, or a card on a card. */
      raised: 'hl-strong rounded-lg border-line-strong bg-surface-2',
      /** The lead card of a screen. Carries a soft radial glow of its tone. */
      hero: 'hl-strong rounded-xl bg-surface-2',
    },
    padding: {
      none: '',
      sm: 'p-3',
      md: 'p-4',
      lg: 'p-5',
    },
    interactive: {
      true: 'press cursor-pointer text-left active:bg-surface-3',
    },
  },
  defaultVariants: { variant: 'flat', padding: 'md' },
})

export interface CardProps extends HTMLAttributes<HTMLDivElement>, VariantProps<typeof card> {
  /** Hue of the hero glow. Default accent. Use a data hue only for what it encodes. */
  glow?: Exclude<Tone, 'neutral'>
  /** Where the glow sits. Default top right. */
  glowAt?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top'
  /** Render the child (`<Link>`, `<button>`) as the card. Pair with `interactive`. */
  asChild?: boolean
  ref?: Ref<HTMLDivElement>
}

const GLOW_POSITION: Record<NonNullable<CardProps['glowAt']>, string> = {
  'top-right': '100% 0%',
  'top-left': '0% 0%',
  'bottom-right': '100% 100%',
  'bottom-left': '0% 100%',
  top: '50% 0%',
}

/**
 * Surface for grouped content. Flat by default; `raised` steps up; `hero`
 * adds the glow. No drop shadows: depth is surface step, hairline and light.
 */
export function Card({
  variant = 'flat',
  padding,
  interactive,
  glow = 'accent',
  glowAt = 'top-right',
  asChild = false,
  className,
  style,
  children,
  ref,
  ...rest
}: CardProps) {
  const Comp = asChild ? Slot : 'div'
  const hero = variant === 'hero'
  const heroStyle: CSSProperties | undefined = hero
    ? {
        borderColor: `color-mix(in oklab, ${toneVar[glow]} 22%, var(--color-line-strong))`,
        backgroundImage: `radial-gradient(125% 95% at ${GLOW_POSITION[glowAt]}, color-mix(in oklab, ${toneVar[glow]} 20%, transparent) 0%, color-mix(in oklab, ${toneVar[glow]} 6%, transparent) 38%, transparent 68%)`,
      }
    : undefined

  return (
    <Comp
      ref={ref}
      className={cn(card({ variant, padding, interactive }), className)}
      style={heroStyle ? { ...heroStyle, ...style } : style}
      {...rest}
    >
      {children}
    </Comp>
  )
}
