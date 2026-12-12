import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useSettings } from '@/data/hooks'
import { calculatePlates, loadableWeights } from '@/domain/plates'
import { fromDisplayWeight, round, toDisplayWeight } from '@/domain/units'
import { Card } from '@/ui/Card'
import { Chip, ChipRow } from '@/ui/Chip'
import { formatWeight } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { Num } from '@/ui/Num'
import { NumberPad } from '@/ui/NumberPad'
import { StatusPill } from '@/ui/StatusPill'
import { Stepper } from '@/ui/Stepper'
import { Barbell } from '@/ui/Barbell'
import { Block, Note, ToolFrame } from '../components/ToolFrame'
import { defaultWeightKg, useQueryNumber, useToolPref, weightStep } from '../components/toolState'

/** Slack for comparing loads: pound plates stored in kilograms do not add up to round numbers. */
const TOLERANCE_KG = 0.006

/** `/tools/plates`: which plates go on each side for a target weight, from the inventory in Settings. */
export function Component() {
  const settings = useSettings()
  const unit = settings.units.weight
  const { equipment } = settings
  const [targetKg, setTargetKg] = useToolPref<number>('plates', 'targetKg', defaultWeightKg(unit))
  // A bar id, `default` for the default bar in Settings, or `none` for plate-loaded machines.
  const [barChoice, setBarChoice] = useToolPref<string>('plates', 'bar', 'default')
  const [padOpen, setPadOpen] = useState(false)
  const [typed, setTyped] = useState<number | null>(null)
  useQueryNumber('kg', setTargetKg, { min: 0, max: 1500 })

  const defaultBar = equipment.bars.find((bar) => bar.id === equipment.defaultBarId) ?? equipment.bars[0]
  const bar = barChoice === 'none' ? undefined : (equipment.bars.find((candidate) => candidate.id === barChoice) ?? defaultBar)
  const barKg = bar?.weightKg ?? 0

  const result = useMemo(() => calculatePlates({ targetKg, barKg, plates: equipment.plates }), [targetKg, barKg, equipment.plates])
  const usable = useMemo(() => equipment.plates.filter((plate) => plate.count >= 2 && plate.weightKg > 0), [equipment.plates])
  const maxPlateKg = usable.reduce((max, plate) => Math.max(max, plate.weightKg), 0)
  const smallestKg = usable.reduce((min, plate) => Math.min(min, plate.weightKg), Number.POSITIVE_INFINITY)
  // One pair of the smallest plate is the smallest change the inventory allows.
  const jump = Number.isFinite(smallestKg) ? round(toDisplayWeight(smallestKg * 2, unit), 2) : weightStep(unit)

  const neighbours = useMemo(() => {
    const loads = loadableWeights(barKg, equipment.plates, Math.max(600, targetKg + 100))
    let lower: number | undefined
    let higher: number | undefined
    for (const load of loads) {
      if (load < targetKg - TOLERANCE_KG) lower = load
      else if (load > targetKg + TOLERANCE_KG && higher === undefined) higher = load
    }
    return { lower, higher, heaviest: loads.at(-1) }
  }, [barKg, equipment.plates, targetKg])

  const shownTarget = round(toDisplayWeight(targetKg, unit), unit === 'kg' ? 2 : 1)
  const sideKg = result.perSide.reduce((sum, stack) => sum + stack.weightKg * stack.count, 0)
  const tooHeavy = !result.exact && !result.belowBar && neighbours.higher === undefined
  const description = result.belowBar
    ? `${formatWeight(targetKg, unit)} is lighter than the bar`
    : result.perSide.length === 0
      ? 'The empty bar'
      : `${formatWeight(result.totalKg, unit)}: each side ${result.perSide.map((stack) => `${stack.count} × ${formatWeight(stack.weightKg, unit)}`).join(', ')}`

  const pick = (kg: number) => {
    haptics.select()
    setTargetKg(kg)
  }

  return (
    <ToolFrame title="Plate calculator">
      <Card padding="lg" className="flex flex-col items-center gap-1">
        <span className="eyebrow">Target</span>
        <Stepper
          label="Target weight"
          size="lg"
          value={shownTarget}
          onChange={(value) => setTargetKg(fromDisplayWeight(value, unit))}
          step={jump}
          min={0}
          max={unit === 'kg' ? 1500 : 3300}
          unit={unit}
          onValuePress={() => {
            setTyped(shownTarget)
            setPadOpen(true)
          }}
        />
        <span className="tick mt-1">Tap the number to type it</span>
      </Card>

      <ChipRow aria-label="Bar">
        {equipment.bars.map((candidate) => (
          <Chip key={candidate.id} selected={bar?.id === candidate.id} onClick={() => setBarChoice(candidate.id)}>
            {candidate.name} · {formatWeight(candidate.weightKg, unit)}
          </Chip>
        ))}
        <Chip selected={bar === undefined} onClick={() => setBarChoice('none')}>
          No bar
        </Chip>
      </ChipRow>

      <Card variant="hero" padding="lg" data-testid="plates-result">
        <div className="flex items-center justify-between gap-3">
          <span className="eyebrow">{bar ? 'On the bar' : 'Loaded'}</span>
          {result.belowBar ? (
            <StatusPill tone="amber">Under the bar</StatusPill>
          ) : result.exact ? (
            <StatusPill tone="mint">Exact</StatusPill>
          ) : (
            // The pill sets its label in capitals; the unit inside it keeps its own case.
            <StatusPill tone="amber">
              {formatWeight(result.remainderKg, unit, { unit: false })} <span className="normal-case">{unit}</span> short
            </StatusPill>
          )}
        </div>
        <div
          className="-my-2 flex items-baseline gap-2"
          data-testid="plates-total"
          data-value={formatWeight(result.totalKg, unit, { unit: false, group: false })}
        >
          <Num
            value={toDisplayWeight(result.totalKg, unit)}
            maxDecimals={unit === 'kg' ? 2 : 1}
            className="display text-6xl leading-none text-fg"
          />
          <span className="unit">{unit}</span>
        </div>

        <Barbell className="mt-4" perSide={result.perSide} maxPlateKg={maxPlateKg} unit={unit} noBar={bar === undefined} label={description} />

        <div className="mt-1 border-t border-line pt-4">
          {result.perSide.length > 0 ? (
            <>
              <div className="flex items-baseline justify-between gap-3">
                <span className="eyebrow">Each side</span>
                <span className="font-mono text-xs text-fg-2">{formatWeight(sideKg, unit)}</span>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2" data-testid="plates-per-side">
                {result.perSide.map((stack) => (
                  <li key={stack.weightKg} className="flex items-baseline gap-1.5 rounded-sm border border-line-strong bg-surface-3 px-2.5 py-1.5">
                    <span className="display text-xl leading-none text-fg">{formatWeight(stack.weightKg, unit, { unit: false })}</span>
                    <span className="unit">{unit}</span>
                    <span className="font-mono text-xs text-fg-2">× {stack.count}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-fg-2">
              {result.belowBar
                ? `${bar ? `This bar alone weighs ${formatWeight(barKg, unit)}` : 'Nothing to load'}. Choose a lighter bar or a higher target.`
                : usable.length === 0
                  ? 'There are no plate pairs in the inventory.'
                  : bar
                    ? 'The empty bar. No plates needed.'
                    : 'Nothing to load.'}
            </p>
          )}
        </div>
      </Card>

      {!result.exact && (neighbours.lower !== undefined || neighbours.higher !== undefined) ? (
        <Block title="Closest loads">
          <div className="flex flex-wrap gap-2">
            {neighbours.lower !== undefined ? (
              <Chip onClick={() => pick(neighbours.lower as number)}>{formatWeight(neighbours.lower, unit)}</Chip>
            ) : null}
            {neighbours.higher !== undefined ? (
              <Chip onClick={() => pick(neighbours.higher as number)}>{formatWeight(neighbours.higher, unit)}</Chip>
            ) : null}
          </div>
          <Note className="mt-2.5">
            {tooHeavy
              ? `With every plate on, this inventory reaches ${formatWeight(neighbours.heaviest, unit)}.`
              : `${formatWeight(targetKg, unit)} cannot be made from these plates. The bar is loaded to the closest weight below it.`}
          </Note>
        </Block>
      ) : null}

      <Note>
        Loads from the bars and plates in Settings, in pairs.{' '}
        <Link to="/settings/equipment" className="font-medium text-fg underline decoration-white/30 underline-offset-4" onClick={() => haptics.tap()}>
          Edit the inventory
        </Link>
      </Note>

      <NumberPad
        open={padOpen}
        onOpenChange={setPadOpen}
        label="Target weight"
        unit={unit}
        value={typed}
        onChange={(value) => {
          setTyped(value)
          if (value != null) setTargetKg(fromDisplayWeight(value, unit))
        }}
        step={jump}
        decimals={2}
        max={unit === 'kg' ? 1500 : 3300}
        hint={bar ? `${bar.name}, ${formatWeight(barKg, unit)}` : 'No bar'}
      />
    </ToolFrame>
  )
}
