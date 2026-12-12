import { ChevronRight, Dumbbell } from 'lucide-react'
import { memo, useMemo } from 'react'
import { Link } from 'react-router'
import { useLatestWeight, useRecords } from '@/data/hooks'
import {
  STANDARD_LIFT_LABELS,
  STANDARD_LIFTS,
  STRENGTH_LEVEL_LABELS,
  STRENGTH_LEVELS,
  STRENGTH_STANDARDS_NOTE,
} from '@/domain/standards'
import { strengthProfile } from '@/domain/trainingStats'
import { Button, Card, cn, formatNumber, formatWeight, haptics, Num, StatusPill } from '@/ui'
import type { StatsData } from '../data'
import { BlockHint, CardEyebrow } from '../parts'

const RANKED_LEVELS = STRENGTH_LEVELS.filter((level) => level !== 'untrained')

/**
 * A 0 to 100 strength score as five segments, one per level from beginner to
 * elite. A segment fills as the score crosses its 20 points.
 */
function LevelMeter({ score, label, className }: { score: number; label: string; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(score)}
      className={cn('flex gap-[3px]', className)}
    >
      {RANKED_LEVELS.map((level, i) => {
        const fill = Math.min(1, Math.max(0, (score - i * 20) / 20))
        return (
          <span key={level} className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/10">
            <span
              className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-accent transition-transform duration-(--dur-spring) ease-spring"
              style={{ transform: `scaleX(${fill})` }}
            />
          </span>
        )
      })}
    </div>
  )
}

/**
 * Strength level per lift that has a standard, from the best estimated 1RM
 * on record, the lifter's sex and current body weight. Estimates, and
 * labelled as such.
 */
export const StrengthBlock = memo(function StrengthBlock({ data }: { data: StatsData }) {
  const records = useRecords()
  const bodyweightKg = useLatestWeight()
  const { settings, index } = data
  const sex = settings.profile.sex
  const unit = settings.units.weight

  const profile = useMemo(() => {
    if (!records || !sex || !bodyweightKg) return undefined
    return strengthProfile({ records, index, sex, bodyweightKg })
  }, [records, index, sex, bodyweightKg])

  if (records === undefined || bodyweightKg === undefined) return <Card data-block="strength" className="h-40" />

  // What is still needed before anything can be rated.
  if (!sex || !bodyweightKg) {
    return (
      <Card data-block="strength" data-state="needs-profile">
        <CardEyebrow>Strength level · estimate</CardEyebrow>
        <BlockHint icon={<Dumbbell />} className="mt-2">
          Rates your squat, bench press, deadlift, overhead press and row against lifters of your sex and body weight.
          {!sex && !bodyweightKg ? ' Add both to see your level.' : !sex ? ' Add your sex in the profile to see your level.' : ' Log your body weight to see your level.'}
        </BlockHint>
        <div className="mt-4 flex gap-2">
          {!sex ? (
            <Button asChild size="sm">
              <Link to="/settings/profile">Open profile</Link>
            </Button>
          ) : null}
          {!bodyweightKg ? (
            <Button asChild size="sm">
              <Link to="/body/weight">Log weight</Link>
            </Button>
          ) : null}
        </div>
      </Card>
    )
  }

  const rated = profile?.lifts ?? []
  if (rated.length === 0) {
    return (
      <Card data-block="strength" data-state="no-lifts">
        <CardEyebrow>Strength level · estimate</CardEyebrow>
        <BlockHint icon={<Dumbbell />} className="mt-2">
          Log a barbell squat, bench press, deadlift, overhead press or row and it is rated here, from untrained to elite, for
          your sex and body weight.
        </BlockHint>
      </Card>
    )
  }

  const missing = STANDARD_LIFTS.filter((lift) => !rated.some((r) => r.lift === lift))
  const overall = profile?.overall

  return (
    <Card data-block="strength" data-state="rated">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <CardEyebrow>Strength level · estimate</CardEyebrow>
          <div className="mt-1 flex items-baseline gap-2" data-stat="strength-score" data-value={overall?.score ?? 0}>
            <Num value={overall?.score ?? 0} className="dot text-5xl leading-none text-fg" />
            <span className="unit">/ 100</span>
          </div>
        </div>
        {overall ? (
          <StatusPill tone="neutral" variant="outline" dot={false} className="mt-1">
            {STRENGTH_LEVEL_LABELS[overall.level].name}
          </StatusPill>
        ) : null}
      </div>
      <p className="mt-2 text-xs text-fg-2">
        Mean of {formatNumber(rated.length)} {rated.length === 1 ? 'lift' : 'lifts'} at {formatWeight(bodyweightKg, unit, { maxDecimals: 1 })} body
        weight.
      </p>

      <ul className="mt-4 flex flex-col">
        {rated.map(({ lift, rating, exerciseId }) => (
          <li key={lift} className="border-t border-line">
            <Link
              to={`/stats/exercise/${exerciseId}`}
              onClick={() => haptics.tap()}
              data-lift={lift}
              data-score={rating.score}
              data-e1rm={rating.oneRmKg}
              className="-mx-1 flex min-h-16 items-center gap-3 rounded-sm px-1 py-2.5 active:bg-white/5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-base font-medium text-fg">{STANDARD_LIFT_LABELS[lift]}</span>
                  <span className="shrink-0 font-mono text-xs font-medium text-fg tabular-nums">
                    {formatWeight(rating.oneRmKg, unit, { maxDecimals: 1 })}
                  </span>
                </div>
                <LevelMeter className="mt-2" score={rating.score} label={`${STANDARD_LIFT_LABELS[lift]} strength score`} />
                <div className="mt-1.5 flex items-baseline justify-between gap-3">
                  <span className="tick text-fg">
                    {STRENGTH_LEVEL_LABELS[rating.level].name} · {formatNumber(rating.score)}
                  </span>
                  <span className="tick truncate">
                    {rating.next
                      ? `${STRENGTH_LEVEL_LABELS[rating.next.level].name} at ${formatWeight(rating.next.oneRmKg, unit, { maxDecimals: 0 })}`
                      : 'Top level'}
                  </span>
                </div>
              </div>
              <ChevronRight aria-hidden className="size-[18px] shrink-0 text-fg-3" />
            </Link>
          </li>
        ))}
      </ul>

      {missing.length > 0 ? (
        <p className="border-t border-line pt-3 text-xs text-fg-2">
          <span className="tick mr-2">Not logged</span>
          {missing.map((lift) => STANDARD_LIFT_LABELS[lift]).join(', ')}
        </p>
      ) : null}
      <p className="mt-3 text-pretty text-xs text-fg-2">
        {STRENGTH_STANDARDS_NOTE} Uses your best estimated 1RM on record.
      </p>
    </Card>
  )
})
