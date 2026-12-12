import { ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { DailyCheckin } from '@/data/types'
import {
  READINESS_LEVEL_LABELS,
  type Readiness,
  type ReadinessContributor,
  type ReadinessContributorId,
  type ReadinessLevel,
} from '@/domain/readiness'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { formatCount, formatNumber, formatPercent } from '@/ui/format'
import { Gauge } from '@/ui/Gauge'
import { haptics } from '@/ui/haptics'
import { Num } from '@/ui/Num'
import { Delta } from '@/ui/Stat'
import { StatusPill } from '@/ui/StatusPill'
import type { Tone } from '@/ui/tone'
import { CardSkeleton } from './parts'

const GAUGE_SIZE = 148
/**
 * The gauge places its centre content a little under the top of the dial. A
 * box of this height puts a single line, such as the score, on the dial's
 * visual centre instead.
 */
const DIAL_CENTRE = 'flex h-[60px] items-center justify-center'

/**
 * Readiness belongs to recovery, whose hue is cyan: the dial, the glow and
 * the pill of a good day share it, here as on the recovery screen. Amber says
 * take care and coral says hold back.
 */
const LEVEL_TONE: Record<ReadinessLevel, Tone> = { high: 'cyan', good: 'cyan', moderate: 'amber', low: 'coral' }

/** Names short enough for three to share a line. */
const SHORT_NAME: Record<ReadinessContributorId, string> = {
  sleep: 'Sleep',
  soreness: 'Soreness',
  hrv: 'HRV',
  training_load: 'Load',
  resting_hr: 'Rest HR',
  energy: 'Energy',
  stress: 'Stress',
  mood: 'Mood',
}

/** The three contributors that move the score most, strongest first. */
function topContributors(readiness: Readiness): ReadinessContributor[] {
  return [...readiness.contributors].sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact)).slice(0, 3)
}

/**
 * What one input did to the score, in points of it: `SLEEP +6 pts`,
 * `SORENESS −4 pts`, `LOAD +1 pt`. The sign and the unit say it; an arrow beside a name
 * would read as the input itself going up or down. The recovery screen shows
 * the same whole points for every input. Mint adds to readiness, coral takes
 * from it. Set in the text face, where a minus sign is not mistaken for a hyphen.
 */
function Contributor({ contributor }: { contributor: ReadinessContributor }) {
  const points = Math.round(contributor.impact)
  return (
    <li className="flex shrink-0 items-baseline gap-1.5" data-contributor={contributor.id} data-points={points}>
      <span className="tick text-fg">{SHORT_NAME[contributor.id]}</span>
      <span aria-hidden className="flex items-baseline gap-1">
        <span className={cn('text-xs font-medium tabular-nums', points > 0 ? 'text-mint' : points < 0 ? 'text-coral' : 'text-fg-2')}>
          {formatNumber(points, { sign: true })}
        </span>
        <span className="unit text-micro">{Math.abs(points) === 1 ? 'pt' : 'pts'}</span>
      </span>
      <span className="sr-only">
        {points > 0 ? ` adds ${formatCount(points, 'point')}` : points < 0 ? ` takes ${formatCount(-points, 'point')} off` : ' leaves the score where it is'}: {contributor.detail}
      </span>
    </li>
  )
}

export interface ReadinessHeroProps {
  /** Today's readiness: `undefined` loading, `null` nothing to score. */
  readiness: Readiness | null | undefined
  /** Today's check-in: `undefined` loading, `null` none yet. */
  checkin: DailyCheckin | null | undefined
  yesterday: Readiness | null | undefined
}

/**
 * The lead card: how ready the body is today. With a check-in it shows the
 * score, what it means and what moved it; without one it asks for the
 * check-in, because a score from training load alone is too rough to lead with.
 */
export function ReadinessHero({ readiness, checkin, yesterday }: ReadinessHeroProps) {
  if (readiness === undefined || checkin === undefined) return <CardSkeleton hero height={236} label="Loading readiness" />
  // Yesterday is only worth comparing with when it was scored from a check-in, not from training load alone.
  const before = yesterday && yesterday.contributors.some((c) => c.id !== 'training_load') ? yesterday : null
  if (checkin && readiness) return <Scored readiness={readiness} yesterday={before} />
  return <Invite yesterday={before} empty={checkin !== null} />
}

/**
 * The score the dial last settled on. The first time the hero appears the dial
 * sweeps up from rest, like an instrument being switched on; coming back to
 * the tab it is already there, and a new check-in moves it from the old score
 * to the new one.
 */
let settledScore: number | null = null

function Scored({ readiness, yesterday }: { readiness: Readiness; yesterday: Readiness | null }) {
  const [shown, setShown] = useState(settledScore ?? 0)
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      settledScore = readiness.score
      setShown(readiness.score)
    })
    return () => cancelAnimationFrame(frame)
  }, [readiness.score])

  const level = READINESS_LEVEL_LABELS[readiness.level]
  const contributors = topContributors(readiness)
  // Under 60% of the model's weight with data (a check-in with only a field or two): say the score is rough.
  const partial = readiness.coverage < 0.6

  return (
    <Card asChild variant="hero" glow="cyan" glowAt="top-left" padding="lg" interactive>
      <Link
        to="/body/recovery"
        onClick={() => haptics.tap()}
        aria-label={`Readiness ${readiness.score} of 100, ${level.name.toLowerCase()}. ${level.advice} Open recovery`}
        className="block"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="eyebrow truncate">
            Readiness
            {partial ? (
              <>
                {' · partial'}
                <span className="sr-only">: {formatPercent(readiness.coverage * 100)} of what the score weighs has data today</span>
              </>
            ) : null}
          </span>
          <StatusPill tone={LEVEL_TONE[readiness.level]}>{level.name}</StatusPill>
        </div>

        <div className="mt-2 flex items-center gap-4">
          <Gauge value={shown} tone="cyan" size={GAUGE_SIZE} label={`Readiness ${readiness.score} of 100`}>
            <span className={DIAL_CENTRE}>
              <Num value={shown} className={cn('dot leading-none text-fg', readiness.score >= 100 ? 'text-4xl' : 'text-5xl')} />
            </span>
          </Gauge>
          <div className="min-w-0 flex-1">
            <p className="text-pretty text-md leading-6 font-medium text-fg">{level.advice}</p>
            <p className="mt-1 text-pretty text-sm text-fg-2">{readiness.summary}</p>
            {yesterday && yesterday.score !== readiness.score ? (
              // Coloured: the score is built so that higher is readier.
              <Delta value={readiness.score - yesterday.score} label="vs yesterday" decimals={0} good="up" className="mt-2" />
            ) : null}
          </div>
        </div>

        <div aria-hidden className="dotted-x mt-4" />
        <div className="mt-3 flex items-center gap-3">
          {/* One line: a tag that does not fit wraps under it and is cut off, rather than squeezing the others. */}
          <ul className="flex h-5 min-w-0 flex-1 flex-wrap items-baseline gap-x-4 gap-y-3 overflow-hidden" aria-label="What moved the score">
            {contributors.map((contributor) => (
              <Contributor key={contributor.id} contributor={contributor} />
            ))}
          </ul>
          <ChevronRight aria-hidden className="-mr-1 size-4 shrink-0 text-fg-3" />
        </div>
      </Link>
    </Card>
  )
}

/** No check-in yet: an unlit dial and the way to light it. */
function Invite({ yesterday, empty }: { yesterday: Readiness | null; empty: boolean }) {
  return (
    <Card variant="hero" glow="cyan" glowAt="top-left" padding="lg">
      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow">Readiness</span>
        {yesterday ? (
          <span className="tick">
            Yesterday <span className="text-fg">{yesterday.score}</span>
          </span>
        ) : (
          <StatusPill tone="neutral" variant="outline">
            Not scored
          </StatusPill>
        )}
      </div>

      <div className="mt-2 flex items-center gap-4">
        <Gauge value={0} tone="neutral" size={GAUGE_SIZE} label="Readiness is not scored yet today">
          {/* An instrument with no reading: two unlit segments where the number goes. */}
          <span aria-hidden className={cn(DIAL_CENTRE, 'gap-2')}>
            <span className="h-1.5 w-6 rounded-full bg-surface-4" />
            <span className="h-1.5 w-6 rounded-full bg-surface-4" />
          </span>
        </Gauge>
        <div className="min-w-0 flex-1">
          <p className="text-pretty text-md leading-6 font-medium text-fg">{empty ? 'Nothing to score yet' : 'No check-in yet'}</p>
          <p className="mt-1 text-pretty text-sm text-fg-2">
            {empty
              ? 'Add sleep, energy or soreness to today’s check-in and the score lights up.'
              : 'Half a minute on sleep, energy and soreness scores how ready you are today.'}
          </p>
          <Button asChild size="sm" className="mt-3">
            <Link to="/body/recovery">Check in</Link>
          </Button>
        </div>
      </div>
    </Card>
  )
}
