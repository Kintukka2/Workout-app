import { ArrowUp } from 'lucide-react'
import type { DailyCheckin } from '@/data/types'
import { READINESS_LEVEL_LABELS, type Readiness, type ReadinessLevel } from '@/domain/readiness'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { formatNumber } from '@/ui/format'
import { Gauge } from '@/ui/Gauge'
import { StatusPill } from '@/ui/StatusPill'
import type { Tone } from '@/ui/tone'
import { joinWords, missingReadinessInputs, readinessLevers } from '../lib/recovery'

const LEVEL_TONE: Record<ReadinessLevel, Tone> = { low: 'coral', moderate: 'amber', good: 'cyan', high: 'cyan' }

export interface ReadinessCardProps {
  /** `null` when there is nothing to score yet. */
  readiness: Readiness | null
  /** Today's check-in, if there is one. */
  checkin: DailyCheckin | null
  onCheckin: () => void
}

/**
 * Today's readiness: the score on a gauge, what it means for training, the
 * call to check in, the contributors behind the score and what would raise it.
 */
export function ReadinessCard({ readiness, checkin, onCheckin }: ReadinessCardProps) {
  const level = readiness ? READINESS_LEVEL_LABELS[readiness.level] : undefined
  const missing = missingReadinessInputs(readiness)
  const levers = readiness ? readinessLevers(readiness, checkin) : []

  return (
    <Card variant="hero" glow="cyan" glowAt="top" padding="lg">
      <div className="flex flex-col items-center">
        <Gauge value={readiness?.score ?? 0} tone="cyan" size={228} label={readiness ? `Readiness ${readiness.score} of 100, ${level?.name}` : 'Readiness not scored yet'}>
          <span className="eyebrow">Readiness</span>
          <span className={cn('dot mt-1.5 text-5xl leading-none', readiness ? 'text-fg' : 'text-fg-3')}>{readiness ? readiness.score : '--'}</span>
          <span className="tick mt-2">of 100</span>
        </Gauge>

        {readiness && level ? (
          <StatusPill tone={LEVEL_TONE[readiness.level]} className="mt-3">
            {level.name}
          </StatusPill>
        ) : null}
        <p className="mt-3 max-w-[30ch] text-center text-sm text-pretty text-fg-2">
          {readiness && level ? (
            <>
              <span className="text-fg">{level.advice}</span> {readiness.summary}
            </>
          ) : (
            'Check in to score today. Sleep, soreness and how you feel carry most of it.'
          )}
        </p>

        <Button variant={checkin ? 'secondary' : 'primary'} block className="mt-5" onClick={onCheckin}>
          {checkin ? 'Edit today’s check-in' : 'Check in'}
        </Button>
      </div>

      {readiness ? (
        <>
          <h2 className="eyebrow mt-6 border-t border-line pt-5">Contributors</h2>
          <ul className="mt-3 flex flex-col gap-3.5">
            {readiness.contributors.map((contributor) => {
              const impact = Math.round(contributor.impact)
              return (
                <li key={contributor.id}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-sm font-medium text-fg">{contributor.name}</span>
                    <span className="shrink-0 text-xs text-fg-2">{contributor.detail}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-3">
                    <span
                      role="img"
                      aria-label={`${contributor.name} scores ${Math.round(contributor.score)} of 100`}
                      className="relative h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-4"
                    >
                      <span
                        className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-cyan transition-transform duration-(--dur-spring) ease-spring"
                        style={{ transform: `translateX(${Math.min(100, Math.max(0, contributor.score)) - 100}%)` }}
                      />
                    </span>
                    <span
                      className={cn('w-9 shrink-0 text-right font-mono text-label font-medium tabular-nums', impact > 0 ? 'text-mint' : impact < 0 ? 'text-coral' : 'text-fg-2')}
                      aria-label={`${impact > 0 ? 'adds' : impact < 0 ? 'costs' : 'neutral,'} ${Math.abs(impact)} points`}
                    >
                      {formatNumber(impact, { sign: true })}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-xs text-fg-2">Bars show each input on its own scale. The number is what it adds to or takes from today’s score.</p>

          <h2 className="eyebrow mt-6 border-t border-line pt-5">What would raise it</h2>
          {levers.length > 0 ? (
            <ul className="mt-3 flex flex-col gap-3">
              {levers.map((lever) => (
                <li key={lever.id} className="flex items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-fg">{lever.title}</span>
                    <span className="block truncate text-xs text-fg-2">Now {lever.detail}</span>
                  </span>
                  <StatusPill tone="mint" size="sm" icon={<ArrowUp />}>
                    {lever.gain} pts
                  </StatusPill>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-fg-2">Nothing to add: every input the score had is at its best.</p>
          )}
          {missing.length > 0 ? (
            <p className="mt-3 text-xs text-pretty text-fg-2">
              Not counted today: {joinWords(missing)}. {missing.includes('HRV') || missing.includes('resting heart rate') ? 'HRV and resting heart rate count once five earlier readings give them a baseline.' : ''}
            </p>
          ) : null}
        </>
      ) : null}
    </Card>
  )
}
