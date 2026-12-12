import NumberFlow, { type Format } from '@number-flow/react'
import { cn } from './cn'
import { usePrefersReducedMotion } from './motion'

export interface NumProps {
  /** The number to show. `null` or `undefined` renders an en dash. */
  value: number | null | undefined
  /** Exact number of decimals. */
  decimals?: number
  /** Upper bound of decimals; trailing zeros are dropped. Default 0. */
  maxDecimals?: number
  /** Show `+` on positive values. */
  sign?: boolean
  /** `12.9K`, `4.2M`. */
  compact?: boolean
  /** Thousands separators. Default true. */
  group?: boolean
  prefix?: string
  suffix?: string
  /**
   * Roll the digits when the value changes. Default true. Under reduced
   * motion (the system setting or the app's own switch) the number changes at
   * once whatever this says.
   */
  animated?: boolean
  /** Any other `Intl.NumberFormat` options, merged over the ones above. */
  format?: Format
  className?: string
}

const SPRING_EASING =
  'linear(0, 0.0653 5%, 0.2044 10%, 0.3617 15%, 0.5094 20%, 0.6354 25%, 0.7366 30%, 0.8145 35%, 0.8725 40%, 0.9144 45%, 0.9439 50%, 0.9642 55%, 0.9779 60%, 0.9868 65%, 0.9926 70%, 0.9961 75%, 0.9982 80%, 0.9994 85%, 1 90%, 1.0003 95%, 1)'

/**
 * A number that rolls to its new value (`@number-flow/react`). Use it for any
 * figure that changes while on screen: totals, timers' minutes, set counts.
 * It inherits font and colour, so style it like text:
 *
 *   <Num value={6480} className="display text-5xl" />
 *
 * For static numbers in lists, plain `formatNumber()` text is lighter.
 */
export function Num({
  value,
  decimals,
  maxDecimals,
  sign,
  compact,
  group = true,
  prefix,
  suffix,
  animated = true,
  format,
  className,
}: NumProps) {
  // The digits roll with the Web Animations API inside a custom element, out of reach of the
  // stylesheet rules that stop everything else. NumberFlow follows the system setting by itself;
  // the app's switch has to be handed to it.
  const still = usePrefersReducedMotion()
  if (value == null || !Number.isFinite(value)) {
    return <span className={className}>–</span>
  }

  const max = decimals ?? maxDecimals ?? 0
  const options: Format = {
    minimumFractionDigits: decimals ?? 0,
    maximumFractionDigits: max,
    useGrouping: group,
    ...(sign ? { signDisplay: 'exceptZero' } : null),
    ...(compact ? { notation: 'compact', maximumFractionDigits: 1 } : null),
    ...format,
  }

  return (
    <NumberFlow
      value={value}
      locales="en-US"
      format={options}
      prefix={prefix}
      suffix={suffix}
      animated={animated && !still}
      willChange={!still}
      transformTiming={{ duration: 520, easing: SPRING_EASING }}
      spinTiming={{ duration: 520, easing: SPRING_EASING }}
      opacityTiming={{ duration: 240, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}
      className={cn('tabular-nums', className)}
    />
  )
}
