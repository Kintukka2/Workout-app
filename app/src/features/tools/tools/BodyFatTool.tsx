import { useMemo, useState } from 'react'
import { useBodyEntries, useLatestWeight, useSettings } from '@/data/hooks'
import { bodyRepo } from '@/data/repos'
import type { BodyEntry, MeasurementSite, Sex } from '@/data/types'
import { fatMassKg, leanMassKg, navyBodyFatPct, waistToHeight } from '@/domain/bodycomp'
import { round } from '@/domain/units'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { RangeBar } from '@/ui/charts'
import { Chip } from '@/ui/Chip'
import { formatNumber, formatWeight, unitLabel } from '@/ui/format'
import { StatusPill } from '@/ui/StatusPill'
import { toast } from '@/ui/toast'
import { FieldGrid, type NumberFieldDef } from '../components/Fields'
import { Block, Note, ResultHero, ToolFrame } from '../components/ToolFrame'
import { shownLength, shownWeight, typedLength, typedWeight, useToolPref } from '../components/toolState'
import { bodyFatBand, bodyFatBands, bodyFatScale } from '../lib/bodyFat'

/** The most recent tape measurement of a site in the body log. */
function latestMeasurement(entries: readonly BodyEntry[] | undefined, site: MeasurementSite): number | undefined {
  if (!entries) return undefined
  for (let i = entries.length - 1; i >= 0; i--) {
    const value = entries[i]?.measurementsCm?.[site]
    if (value !== undefined && value > 0) return value
  }
  return undefined
}

/** `/tools/body-fat`: the US Navy tape estimate, read against the usual bands. */
export function Component() {
  const settings = useSettings()
  const lengthUnit = settings.units.length
  const weightUnit = settings.units.weight
  const entries = useBodyEntries()
  const loggedWeight = useLatestWeight()
  const [saving, setSaving] = useState(false)

  // Each input starts from what the app already knows and is overridden by what is typed here.
  const [sexChoice, setSex] = useToolPref<Sex | null>('body-fat', 'sex', null)
  const [typedHeight, setHeight] = useToolPref<number | null>('body-fat', 'heightCm', null)
  const [typedNeck, setNeck] = useToolPref<number | null>('body-fat', 'neckCm', null)
  const [typedWaist, setWaist] = useToolPref<number | null>('body-fat', 'waistCm', null)
  const [typedHip, setHip] = useToolPref<number | null>('body-fat', 'hipCm', null)
  const [typedWeightKg, setWeightKg] = useToolPref<number | null>('body-fat', 'weightKg', null)

  const sex = sexChoice ?? settings.profile.sex ?? null
  // The formula reads a man's waist at the navel and a woman's at its narrowest, which the body log keeps as two sites.
  const waistSite: MeasurementSite = sex === 'male' ? 'abdomen' : 'waist'
  const logged = useMemo(
    () => ({
      neck: latestMeasurement(entries, 'neck'),
      waist: latestMeasurement(entries, waistSite) ?? latestMeasurement(entries, waistSite === 'abdomen' ? 'waist' : 'abdomen'),
      hip: latestMeasurement(entries, 'hips'),
    }),
    [entries, waistSite],
  )

  const heightCm = typedHeight ?? settings.profile.heightCm ?? null
  const neckCm = typedNeck ?? logged.neck ?? null
  const waistCm = typedWaist ?? logged.waist ?? null
  const hipCm = typedHip ?? logged.hip ?? null
  const weightKg = typedWeightKg ?? loggedWeight ?? null

  const complete = sex !== null && heightCm !== null && neckCm !== null && waistCm !== null && (sex === 'male' || hipCm !== null)
  const percent = complete
    ? navyBodyFatPct({ sex, heightCm, neckCm, waistCm, ...(sex === 'female' && hipCm !== null ? { hipCm } : {}) })
    : undefined
  const band = sex && percent !== undefined ? bodyFatBand(sex, percent) : undefined
  const scale = sex ? bodyFatScale(sex) : undefined

  const lengthField = (id: string, label: string, value: number | null, set: (cm: number | null) => void, hint: string): NumberFieldDef => ({
    id,
    label,
    unit: unitLabel(lengthUnit),
    value: shownLength(value, lengthUnit),
    onChange: (typed) => set(typedLength(typed, lengthUnit)),
    step: lengthUnit === 'cm' ? 0.5 : 0.25,
    decimals: lengthUnit === 'cm' ? 1 : 2,
    max: lengthUnit === 'cm' ? 300 : 120,
    hint,
  })

  const fields: NumberFieldDef[] = [
    lengthField('height', 'Height', heightCm, setHeight, 'Standing, without shoes'),
    lengthField('neck', 'Neck', neckCm, setNeck, 'Just below the larynx, tape level'),
    lengthField('waist', sex === 'female' ? 'Waist' : 'Waist at navel', waistCm, setWaist, sex === 'female' ? 'At the narrowest point, relaxed' : 'Level with the navel, relaxed, after breathing out'),
    ...(sex === 'female' ? [lengthField('hips', 'Hips', hipCm, setHip, 'Around the widest point of the glutes')] : []),
    {
      id: 'weight',
      label: 'Weight',
      unit: weightUnit,
      value: shownWeight(weightKg, weightUnit),
      onChange: (typed) => setWeightKg(typedWeight(typed, weightUnit)),
      step: weightUnit === 'kg' ? 0.5 : 1,
      decimals: 1,
      max: 700,
      hint: 'Optional. Splits the estimate into fat and lean mass.',
    },
  ]

  // Only what was typed here is offered for saving; values read from the log are already in it.
  const toSave: Partial<Record<MeasurementSite, number>> = {}
  if (typedNeck !== null) toSave.neck = round(typedNeck, 1)
  if (typedWaist !== null) toSave[waistSite] = round(typedWaist, 1)
  if (typedHip !== null && sex === 'female') toSave.hips = round(typedHip, 1)
  const savable = Object.keys(toSave).length > 0 && (toSave.neck !== logged.neck || toSave[waistSite] !== logged.waist || toSave.hips !== logged.hip)

  const save = async () => {
    setSaving(true)
    try {
      await bodyRepo.logMeasurements(toSave)
      // The log now holds them, so the fields can follow the log again.
      setNeck(null)
      setWaist(null)
      setHip(null)
      toast.success('Measurements saved', { description: 'Added to today in the body log.' })
    } catch {
      toast.error('The measurements could not be saved')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ToolFrame
      title="Body fat"
      footer={
        savable ? (
          <Button block loading={saving} onClick={() => void save()} data-testid="bodyfat-save">
            Save measurements to the body log
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3">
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
        <FieldGrid fields={fields} />
      </div>

      <ResultHero
        label="Body fat"
        trailing={<StatusPill>Estimate</StatusPill>}
        value={percent ?? null}
        unit="%"
        format={{ decimals: 1 }}
        testId="bodyfat-result"
        caption={
          percent !== undefined && band
            ? `${band.id === 'essential' ? 'Essential fat only' : band.label}, by the US Navy tape formula.`
            : !sex
              ? 'Choose a sex: the formula differs.'
              : complete
                ? 'These measurements do not fit the formula. Check the tape: the waist has to be larger than the neck.'
                : sex === 'female'
                  ? 'Enter height, neck, waist and hips.'
                  : 'Enter height, neck and waist.'
        }
      >
        {sex && scale && percent !== undefined ? (
          <RangeBar
            className="mt-5"
            label="Body fat"
            unit="%"
            value={percent}
            min={scale.min}
            max={scale.max}
            zones={bodyFatBands(sex).map((item) => ({ to: item.to, label: item.short, tone: item.tone }))}
            formatValue={(value) => formatNumber(value, { maxDecimals: 0 })}
          />
        ) : null}
      </ResultHero>

      {percent !== undefined && (weightKg !== null || (heightCm !== null && waistCm !== null)) ? (
        <Block title="From that">
          <Card padding="none">
            <dl className="grid grid-cols-3 divide-x divide-line">
              <Figure label="Fat mass" value={weightKg !== null ? formatWeight(fatMassKg(weightKg, percent), weightUnit, { unit: false, decimals: 1 }) : '–'} unit={weightUnit} />
              <Figure label="Lean mass" value={weightKg !== null ? formatWeight(leanMassKg(weightKg, percent), weightUnit, { unit: false, decimals: 1 }) : '–'} unit={weightUnit} />
              <Figure label="Waist/height" value={heightCm !== null && waistCm !== null ? formatNumber(waistToHeight(waistCm, heightCm), { decimals: 2 }) : '–'} />
            </dl>
          </Card>
        </Block>
      ) : null}

      <Note>
        A tape estimate can be several points away from a scan, and it moves with where the tape sits. It is best used for its trend: measure the same way
        each time. Bands follow the American Council on Exercise chart. A waist under half your height is the usual health guideline.
      </Note>
    </ToolFrame>
  )
}

function Figure({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="min-w-0 px-4 py-3.5">
      <dt className="tick truncate">{label}</dt>
      <dd className="mt-1.5 flex items-baseline gap-1">
        <span className="display truncate text-2xl leading-none text-fg">{value}</span>
        {unit ? <span className="unit">{unit}</span> : null}
      </dd>
    </div>
  )
}
