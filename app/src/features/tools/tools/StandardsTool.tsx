import { useMemo } from 'react'
import { useExerciseMap, useLatestWeight, useRecords, useSettings } from '@/data/hooks'
import type { Sex } from '@/data/types'
import { estimate1RM } from '@/domain/e1rm'
import {
  rateStrength,
  STANDARD_LIFT_LABELS,
  STANDARD_LIFTS,
  standardLiftFor,
  STRENGTH_LEVEL_LABELS,
  STRENGTH_LEVELS,
  STRENGTH_STANDARDS_NOTE,
  type StandardLift,
  type StrengthLevel,
} from '@/domain/standards'
import { round, toDisplayWeight } from '@/domain/units'
import { Card } from '@/ui/Card'
import { RangeBar } from '@/ui/charts'
import { Chip, ChipRow } from '@/ui/Chip'
import { cn } from '@/ui/cn'
import { formatNumber, formatWeight } from '@/ui/format'
import { Gauge } from '@/ui/Gauge'
import { StatusPill } from '@/ui/StatusPill'
import { FieldGrid } from '../components/Fields'
import { Block, Note, ToolFrame } from '../components/ToolFrame'
import { defaultWeightKg, shownWeight, typedWeight, useToolPref, weightStep } from '../components/toolState'

const SHORT_LIFT: Record<StandardLift, string> = { squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift', ohp: 'Press', row: 'Row' }
const LEVEL_CODE: Record<StrengthLevel, string> = { untrained: 'Untr', beginner: 'Beg', novice: 'Nov', intermediate: 'Int', advanced: 'Adv', elite: 'Elite' }

/** `/tools/standards`: how a lift compares with typical lifters of the same sex and body weight. Estimates. */
export function Component() {
  const settings = useSettings()
  const unit = settings.units.weight
  const loggedWeight = useLatestWeight()
  const records = useRecords()
  const exercises = useExerciseMap()

  const [lift, setLift] = useToolPref<StandardLift>('standards', 'lift', 'bench')
  const [sexChoice, setSex] = useToolPref<Sex | null>('standards', 'sex', null)
  const [typedBodyKg, setBodyKg] = useToolPref<number | null>('standards', 'bodyKg', null)
  const [weightKg, setWeightKg] = useToolPref<number | null>('standards', 'weightKg', defaultWeightKg(unit))
  const [reps, setReps] = useToolPref<number | null>('standards', 'reps', 5)

  const sex = sexChoice ?? settings.profile.sex ?? null
  const bodyKg = typedBodyKg ?? loggedWeight ?? null
  const oneRmKg = weightKg !== null && reps !== null ? estimate1RM(weightKg, reps, { formula: settings.e1rmFormula }) : 0

  // The best estimated 1RM in the log for each standard lift, so the numbers need not be typed.
  const bests = useMemo(() => {
    const best = new Map<StandardLift, number>()
    for (const record of records ?? []) {
      if (record.type !== 'e1rm') continue
      const exercise = exercises.get(record.exerciseId)
      const match = exercise ? standardLiftFor(exercise) : undefined
      if (match && record.value > (best.get(match) ?? 0)) best.set(match, record.value)
    }
    return best
  }, [records, exercises])
  const bestKg = bests.get(lift)

  const rating = sex && bodyKg !== null && bodyKg > 0 && oneRmKg > 0 ? rateStrength({ lift, sex, bodyweightKg: bodyKg, oneRmKg }) : undefined
  /** A stored weight as a number in the display unit, for the scale. */
  const shown = (kg: number): number => round(toDisplayWeight(kg, unit), 1)
  const levels = STRENGTH_LEVELS.filter((level): level is Exclude<StrengthLevel, 'untrained'> => level !== 'untrained')

  return (
    <ToolFrame title="Strength standards">
      <div className="flex flex-col gap-3">
        <ChipRow aria-label="Lift">
          {STANDARD_LIFTS.map((id) => (
            <Chip key={id} selected={lift === id} onClick={() => setLift(id)}>
              {SHORT_LIFT[id]}
            </Chip>
          ))}
        </ChipRow>
        <div className="flex items-center justify-between gap-3 px-1">
          <span className="eyebrow">Sex</span>
          <div role="group" aria-label="Sex" className="flex gap-2">
            <Chip selected={sex === 'male'} onClick={() => setSex('male')}>
              Male
            </Chip>
            <Chip selected={sex === 'female'} onClick={() => setSex('female')}>
              Female
            </Chip>
          </div>
        </div>
        <FieldGrid
          columns={3}
          fields={[
            {
              id: 'body',
              label: 'Body weight',
              unit,
              value: shownWeight(bodyKg, unit),
              onChange: (value) => setBodyKg(typedWeight(value, unit)),
              step: unit === 'kg' ? 0.5 : 1,
              decimals: 1,
              max: 700,
              hint: loggedWeight != null && typedBodyKg === null ? 'Your latest weigh-in' : undefined,
            },
            {
              id: 'weight',
              label: 'Lifted',
              unit,
              value: shownWeight(weightKg, unit),
              onChange: (value) => setWeightKg(typedWeight(value, unit)),
              step: weightStep(unit),
              decimals: 2,
              max: 2000,
              hint: STANDARD_LIFT_LABELS[lift],
            },
            { id: 'reps', label: 'Reps', value: reps, onChange: setReps, min: 1, max: 12, hint: 'One rep is a true max; more is estimated' },
          ]}
        />
        {bestKg !== undefined ? (
          <div className="flex">
            <Chip
              onClick={() => {
                setWeightKg(bestKg)
                setReps(1)
              }}
            >
              Use my best: {formatWeight(bestKg, unit, { decimals: 1 })} estimated 1RM
            </Chip>
          </div>
        ) : null}
      </div>

      <Card variant="hero" padding="lg" data-testid="standards-result">
        <div className="flex items-center justify-between gap-3">
          <span className="eyebrow">{STANDARD_LIFT_LABELS[lift]}</span>
          <StatusPill>Estimate</StatusPill>
        </div>
        {rating ? (
          <>
            <div className="mt-2 flex justify-center">
              <Gauge value={rating.score} label={`${STRENGTH_LEVEL_LABELS[rating.level].name}, ${Math.round(rating.score)} of 100`} size={236}>
                <span className="eyebrow">Level</span>
                <span className="heading mt-1 text-2xl leading-7" data-testid="standards-level">
                  {STRENGTH_LEVEL_LABELS[rating.level].name}
                </span>
                <span className="tick mt-1.5">{Math.round(rating.score)} / 100</span>
              </Gauge>
            </div>
            <p className="mt-1 text-center text-pretty text-sm text-fg-2">{STRENGTH_LEVEL_LABELS[rating.level].summary}.</p>
            <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4">
              <div className="min-w-0">
                <dt className="tick truncate">1RM</dt>
                <dd className="display mt-1 truncate text-2xl leading-7">{formatWeight(rating.oneRmKg, unit, { unit: false, decimals: 1 })}</dd>
              </div>
              <div className="min-w-0">
                <dt className="tick truncate">× body weight</dt>
                <dd className="display mt-1 truncate text-2xl leading-7">{formatNumber(rating.ratio, { decimals: 2 })}</dd>
              </div>
              <div className="min-w-0">
                <dt className="tick truncate">{rating.next ? `To ${STRENGTH_LEVEL_LABELS[rating.next.level].name}` : 'Next level'}</dt>
                <dd className="display mt-1 truncate text-2xl leading-7">{rating.next ? `+${formatWeight(rating.next.gapKg, unit, { unit: false, decimals: 1 })}` : '–'}</dd>
              </div>
            </dl>
          </>
        ) : (
          <p className="mt-4 text-pretty text-sm text-fg-2">
            {!sex ? 'Choose a sex: the standards differ.' : bodyKg === null ? 'Enter your body weight.' : 'Enter a weight and the reps you lifted it for.'}
          </p>
        )}
      </Card>

      {rating ? (
        <Block title="Levels at your body weight">
          <Card padding="lg">
            <RangeBar
              label={`${STANDARD_LIFT_LABELS[lift]} one-rep max against the levels`}
              unit={unit}
              value={shown(rating.oneRmKg)}
              min={0}
              max={shown(rating.thresholdsKg.elite * 1.15)}
              zones={STRENGTH_LEVELS.map((level, index) => {
                const upper = STRENGTH_LEVELS[index + 1]
                const toKg = upper && upper !== 'untrained' ? rating.thresholdsKg[upper] : rating.thresholdsKg.elite * 1.15
                return { to: shown(toKg), label: LEVEL_CODE[level], tone: 'accent' as const }
              })}
              formatValue={(value) => formatNumber(value, { maxDecimals: 0 })}
            />
            <ul className="mt-5 flex flex-col border-t border-line" data-testid="standards-levels">
              {levels.map((level) => {
                const reached = rating.oneRmKg >= rating.thresholdsKg[level]
                const current = rating.level === level
                return (
                  <li key={level} className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0 last:pb-0">
                    <span className={cn('size-1.5 shrink-0 rounded-full', reached ? 'bg-accent' : 'bg-fg-3')} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className={cn('block truncate text-sm font-medium', reached ? 'text-fg' : 'text-fg-2')}>
                        {STRENGTH_LEVEL_LABELS[level].name}
                        {current ? <span className="tick ml-2 text-fg">You</span> : null}
                      </span>
                    </span>
                    <span className="font-mono text-sm text-fg-2">{formatWeight(rating.thresholdsKg[level], unit, { decimals: 1 })}</span>
                  </li>
                )
              })}
            </ul>
          </Card>
        </Block>
      ) : null}

      <Note>
        {STRENGTH_STANDARDS_NOTE} The plain barbell lift only: an incline bench or a Romanian deadlift has no standard here.
        {reps !== null && reps > 1 ? ` The 1RM is estimated from your set with the ${settings.e1rmFormula === 'brzycki' ? 'Brzycki' : 'Epley'} formula.` : ''}
      </Note>
    </ToolFrame>
  )
}
