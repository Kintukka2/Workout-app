import { Dumbbell } from 'lucide-react'
import { memo, useMemo } from 'react'
import { Link } from 'react-router'
import { useLatestWeight, useRecords } from '@/data/hooks'
import { STANDARD_LIFT_LABELS, STANDARD_LIFTS, STRENGTH_LEVEL_LABELS, STRENGTH_STANDARDS_NOTE } from '@/domain/standards'
import { strengthProfile } from '@/domain/trainingStats'
import { Button, Card, convertWeight, formatNumber, formatWeight, haptics, Num, StatusPill } from '@/ui'
import type { StatsData } from '../data'
import { BlockHint, CardEyebrow, LevelMeter } from '../parts'
import { LEVEL_SHORT, LIFT_SHORT } from '../text'

/**
 * How strong, in one number and five: the mean strength score, and under it
 * the squat, bench press, deadlift, overhead press and row side by side, each
 * with its best estimated 1RM on record and its level. Each lift opens its
 * own screen, which has the step to the next level. Estimates, and labelled
 * as such.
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

  const overall = profile?.overall

  return (
    <Card data-block="strength" data-state="rated">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-baseline gap-2" data-stat="strength-score" data-value={overall?.score ?? 0}>
          <Num value={overall?.score ?? 0} className="dot text-5xl leading-none text-fg" />
          <span className="unit">/ 100</span>
        </div>
        {overall ? (
          <StatusPill tone="neutral" variant="outline" dot={false} className="mt-1">
            {STRENGTH_LEVEL_LABELS[overall.level].name}
          </StatusPill>
        ) : null}
      </div>
      <p className="mt-2 text-xs text-fg-2">
        Mean of {formatNumber(rated.length)} {rated.length === 1 ? 'lift' : 'lifts'} at {formatWeight(bodyweightKg, unit, { decimals: 1 })} body weight.
      </p>

      <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-line pt-3">
        <span className="tick">Best estimated 1RM</span>
        <span className="unit">{unit}</span>
      </div>
      <ul className="mt-2 grid grid-cols-5 gap-1.5">
        {STANDARD_LIFTS.map((lift) => {
          const entry = rated.find((r) => r.lift === lift)
          if (!entry) {
            return (
              <li key={lift} className="min-w-0 px-0.5 py-1.5" aria-label={`${STANDARD_LIFT_LABELS[lift]}: not logged`}>
                <span className="tick block truncate text-fg-3">{LIFT_SHORT[lift]}</span>
                <span className="display mt-1.5 block text-lg leading-none text-fg-3">–</span>
                <LevelMeter className="mt-2.5 opacity-50" score={0} label={`${STANDARD_LIFT_LABELS[lift]} strength score`} />
                <span className="tick mt-1.5 block truncate text-fg-3">None</span>
              </li>
            )
          }
          const { rating, exerciseId } = entry
          const score = Math.round(rating.score)
          return (
            <li key={lift} className="min-w-0">
              <Link
                to={`/stats/exercise/${exerciseId}`}
                onClick={() => haptics.tap()}
                data-lift={lift}
                data-score={rating.score}
                data-e1rm={rating.oneRmKg}
                aria-label={`${STANDARD_LIFT_LABELS[lift]}: ${formatWeight(rating.oneRmKg, unit, { decimals: 1 })}, ${STRENGTH_LEVEL_LABELS[rating.level].name.toLowerCase()}, score ${score} of 100`}
                className="block rounded-sm px-0.5 py-1.5 active:bg-white/5"
              >
                <span className="tick block truncate">{LIFT_SHORT[lift]}</span>
                <span data-series="strength-e1rm" className="display mt-1.5 block truncate text-lg leading-none text-fg">
                  {formatNumber(convertWeight(rating.oneRmKg, unit), { decimals: 1 })}
                </span>
                <LevelMeter className="mt-2.5" score={rating.score} label={`${STANDARD_LIFT_LABELS[lift]} strength score`} />
                <span className="tick mt-1.5 block truncate">
                  {LEVEL_SHORT[rating.level]} {formatNumber(score)}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>

      <p className="mt-3 text-pretty text-xs text-fg-2">
        {STRENGTH_STANDARDS_NOTE} A bar fills a segment per level, from beginner to elite.
      </p>
    </Card>
  )
})
