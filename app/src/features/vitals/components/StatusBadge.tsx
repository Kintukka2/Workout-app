import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import type { BiomarkerStatus } from '@/data/types'
import type { BiomarkerTrend } from '@/domain/biomarkers'
import { cn } from '@/ui/cn'
import { StatusPill } from '@/ui/StatusPill'
import { STATUS_LOOK } from '../lib/markers'

/** The status of a result as a pill: OPTIMAL, IN RANGE, LOW, HIGH, NO RANGE. */
export function StatusBadge({ status, size = 'sm', className }: { status: BiomarkerStatus; size?: 'sm' | 'md'; className?: string }) {
  const look = STATUS_LOOK[status]
  return (
    <StatusPill tone={look.tone} size={size} className={className}>
      {look.label}
    </StatusPill>
  )
}

const TREND_TEXT: Record<BiomarkerTrend, string> = { improving: 'text-mint', worsening: 'text-coral', steady: 'text-fg-2' }
const TREND_WORD: Record<BiomarkerTrend, string> = { improving: 'improving', worsening: 'worsening', steady: 'steady' }

export interface ChangeMarkProps {
  /** Signed change since the previous result, in the unit shown. */
  delta: number
  /** The change as text, without its sign. */
  text: string
  trend: BiomarkerTrend
  className?: string
}

/**
 * How a marker moved since its previous result: the arrow gives the
 * direction of the number, the colour says whether that was the right way.
 * The word is there for screen readers, so colour is never the only cue.
 */
export function ChangeMark({ delta, text, trend, className }: ChangeMarkProps) {
  const Icon = delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : Minus
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-0.5 font-mono text-micro font-medium', TREND_TEXT[trend], className)}>
      <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />
      {text}
      <span className="sr-only">
        {delta > 0 ? ' up' : delta < 0 ? ' down' : ' no change'}, {TREND_WORD[trend]}
      </span>
    </span>
  )
}
