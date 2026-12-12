import type { ReactNode } from 'react'
import { Card, type CardProps } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { formatNumber } from '@/ui/format'
import { Num, type NumProps } from '@/ui/Num'
import { Screen, type ScreenProps } from '@/ui/Screen'

export interface ToolFrameProps extends Pick<ScreenProps, 'footer' | 'actions' | 'subheader'> {
  title: string
  children: ReactNode
  className?: string
}

/** The screen every tool sits in: its name, the way back to the tools, and the column rhythm. */
export function ToolFrame({ title, children, className, ...screen }: ToolFrameProps) {
  return (
    <Screen title={title} eyebrow="Tools" back="/tools" {...screen}>
      <div className={cn('stagger flex flex-col gap-6 pt-2 pb-4', className)}>{children}</div>
    </Screen>
  )
}

export interface ResultHeroProps {
  /** Mono caps line over the figure: what it is. */
  label: ReactNode
  /** The figure. `null` shows a dash. */
  value: number | null
  unit?: ReactNode
  format?: Pick<NumProps, 'decimals' | 'maxDecimals' | 'group'>
  /** One line under the figure. */
  caption?: ReactNode
  /** Hue of the glow. Default accent; a data hue only for what it encodes. */
  glow?: CardProps['glow']
  /** At the end of the label line: a pill, an info button. */
  trailing?: ReactNode
  children?: ReactNode
  /**
   * `data-testid` of the figure. The rolling number draws its digits in a
   * shadow tree, where a browser check cannot read them, so the figure also
   * carries the formatted value as `data-value`.
   */
  testId?: string
}

/** The answer of a calculator: one large figure on the screen's lead card. */
export function ResultHero({ label, value, unit, format, caption, glow, trailing, children, testId }: ResultHeroProps) {
  return (
    <Card variant="hero" padding="lg" glow={glow}>
      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow truncate">{label}</span>
        {trailing}
      </div>
      {value === null ? (
        // Nothing to show yet: the caption says what is missing, and gets the room.
        <p className="mt-3 text-pretty text-base text-fg" data-testid={testId}>
          {caption}
        </p>
      ) : (
        <>
          {/* The rolling number reserves room above and below for its digits to travel; pull the neighbours back in. */}
          <div className="-my-2 flex items-baseline gap-2" data-testid={testId} data-value={formatNumber(value, format)}>
            <Num value={value} {...format} className="display text-6xl leading-none text-fg" />
            {unit ? <span className="unit">{unit}</span> : null}
          </div>
          {caption ? <p className="mt-3 text-pretty text-sm text-fg-2">{caption}</p> : null}
        </>
      )}
      {children}
    </Card>
  )
}

/**
 * A secondary figure under a result: mono label, the number in the display
 * face, and its unit beside it in the unit's own case. A figure without a
 * unit (a ratio, a score) leaves it out.
 */
export function SubFigure({ label, value, unit, testId }: { label: ReactNode; value: ReactNode; unit?: ReactNode; testId?: string }) {
  return (
    <div className="min-w-0">
      <dt className="tick truncate">{label}</dt>
      <dd className="mt-1 flex items-baseline gap-1">
        <span className="display truncate text-2xl leading-7" data-testid={testId}>
          {value}
        </span>
        {unit ? <span className="unit shrink-0">{unit}</span> : null}
      </dd>
    </div>
  )
}

/** A titled block of a tool: mono heading, then content. */
export function Block({ title, trailing, children, className }: { title: ReactNode; trailing?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-2.5 flex min-h-5 items-center justify-between gap-3">
        <h2 className="eyebrow truncate">{title}</h2>
        {trailing}
      </div>
      {children}
    </section>
  )
}

/** A quiet sentence under a block: the caveat, the source, the rounding. */
export function Note({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('px-1 text-pretty text-xs leading-[1.5] text-fg-2', className)}>{children}</p>
}
