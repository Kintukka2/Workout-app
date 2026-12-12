import { useMemo } from 'react'
import { useSettings } from '@/data/hooks'
import { calculatePlates } from '@/domain/plates'
import { resolveIncrementKg } from '@/domain/progression'
import { toDisplayWeight } from '@/domain/units'
import { generateWarmupSets } from '@/domain/warmup'
import { Card } from '@/ui/Card'
import { BarChart } from '@/ui/charts'
import { Chip, ChipRow } from '@/ui/Chip'
import { formatNumber, formatWeight } from '@/ui/format'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { FieldGrid } from '../components/Fields'
import { Block, Note, ToolFrame } from '../components/ToolFrame'
import { defaultWeightKg, shownWeight, typedWeight, useQueryNumber, useToolPref, weightStep } from '../components/toolState'

type SetCount = 'auto' | '1' | '2' | '3' | '4' | '5'

/** `/tools/warm-up`: the lighter sets that lead up to a working weight. */
export function Component() {
  const settings = useSettings()
  const unit = settings.units.weight
  const { equipment } = settings
  const [workKg, setWorkKg] = useToolPref<number | null>('warm-up', 'workKg', defaultWeightKg(unit))
  const [barChoice, setBarChoice] = useToolPref<string>('warm-up', 'bar', 'default')
  const [count, setCount] = useToolPref<SetCount>('warm-up', 'count', 'auto')
  useQueryNumber('kg', setWorkKg, { min: 0, max: 1500 })

  const defaultBar = equipment.bars.find((bar) => bar.id === equipment.defaultBarId) ?? equipment.bars[0]
  const bar = barChoice === 'none' ? undefined : (equipment.bars.find((candidate) => candidate.id === barChoice) ?? defaultBar)
  const barKg = bar?.weightKg ?? 0
  // With a bar the ramp moves in barbell steps; without one, in the steps of dumbbells and stacks.
  const incrementKg = resolveIncrementKg(bar ? 'barbell' : 'dumbbell', equipment.incrementsKg, unit)
  const work = workKg ?? 0

  const sets = useMemo(
    () => generateWarmupSets(work, { barKg, incrementKg, ...(count === 'auto' ? {} : { count: Number(count) }) }),
    [work, barKg, incrementKg, count],
  )

  const platesFor = (kg: number): string | undefined => {
    if (!bar) return undefined
    const result = calculatePlates({ targetKg: kg, barKg, plates: equipment.plates })
    if (result.perSide.length === 0) return 'Empty bar'
    const side = result.perSide.map((stack) => (stack.count > 1 ? `${formatWeight(stack.weightKg, unit, { unit: false })} × ${stack.count}` : formatWeight(stack.weightKg, unit, { unit: false }))).join(' + ')
    return result.exact ? `${side} ${unit} a side` : `${side} ${unit} a side, for ${formatWeight(result.totalKg, unit)}`
  }

  const chart = [
    ...sets.map((set, index) => ({ label: String(index + 1), value: toDisplayWeight(set.weightKg, unit), title: `Warm-up ${index + 1}` })),
    { label: 'Work', value: toDisplayWeight(work, unit), title: 'Working weight' },
  ]

  return (
    <ToolFrame title="Warm-up">
      <FieldGrid
        columns={1}
        fields={[
          {
            id: 'work',
            label: 'Working weight',
            unit,
            value: shownWeight(workKg, unit),
            onChange: (value) => setWorkKg(typedWeight(value, unit)),
            step: weightStep(unit),
            decimals: 2,
            max: 2000,
            hint: 'The weight of your first working set',
          },
        ]}
      />

      <div className="flex flex-col gap-3">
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
        <SegmentedControl
          label="Number of warm-up sets"
          value={count}
          onChange={setCount}
          options={[
            { value: 'auto', label: 'Auto' },
            { value: '1', label: '1' },
            { value: '2', label: '2' },
            { value: '3', label: '3' },
            { value: '4', label: '4' },
            { value: '5', label: '5' },
          ]}
        />
      </div>

      {sets.length > 0 ? (
        <>
          <Card padding="md">
            <div className="eyebrow mb-1">The ramp</div>
            <BarChart
              label={`Warm-up weights rising to the working weight of ${formatWeight(work, unit)}`}
              data={chart}
              unit={unit}
              height={168}
              formatY={(value) => formatNumber(value, { maxDecimals: 1 })}
            />
          </Card>

          <Block title={`Sets · ${sets.length} + work`}>
            <Card padding="none" data-testid="warmup-sets">
              <ol className="flex flex-col [&>li+li]:border-t [&>li+li]:border-line">
                {sets.map((set, index) => (
                  <li key={`${set.weightKg}-${index}`} className="flex min-h-16 items-center gap-3 px-4 py-2.5">
                    <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full border border-line-strong font-mono text-label text-fg-2">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-1.5">
                        <span className="display text-2xl leading-none text-fg">{formatWeight(set.weightKg, unit, { unit: false })}</span>
                        <span className="unit">{unit}</span>
                        <span className="ml-1 font-mono text-sm text-fg-2">× {set.reps}</span>
                      </span>
                      {platesFor(set.weightKg) ? <span className="mt-1 block truncate text-xs text-fg-2">{platesFor(set.weightKg)}</span> : null}
                    </span>
                    <span className="shrink-0 font-mono text-xs text-fg-2">{formatNumber(set.percent * 100)}%</span>
                  </li>
                ))}
                <li className="flex min-h-16 items-center gap-3 px-4 py-2.5">
                  <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-accent font-mono text-label font-semibold text-ink">
                    W
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-1.5">
                      <span className="display text-2xl leading-none text-fg">{formatWeight(work, unit, { unit: false })}</span>
                      <span className="unit">{unit}</span>
                      <span className="ml-1 text-sm text-fg-2">working sets</span>
                    </span>
                    {platesFor(work) ? <span className="mt-1 block truncate text-xs text-fg-2">{platesFor(work)}</span> : null}
                  </span>
                  <span className="shrink-0 font-mono text-xs text-fg-2">100%</span>
                </li>
              </ol>
            </Card>
            <Note className="mt-2.5">
              Reps fall as the load climbs, so the ramp prepares without tiring. Weights are rounded to {formatWeight(incrementKg, unit)}
              {bar ? ` and never go below the ${bar.name.toLowerCase()}.` : '.'}
            </Note>
          </Block>
        </>
      ) : (
        <Card padding="lg">
          <p className="text-base font-medium text-fg">{work > 0 ? 'No ramp needed' : 'Enter a working weight'}</p>
          <p className="mt-1 text-pretty text-sm text-fg-2">
            {work > 0
              ? bar && work <= barKg
                ? `${formatWeight(work, unit)} is no heavier than the ${bar.name.toLowerCase()}. A few easy reps with it are warm-up enough.`
                : 'This is light enough to start on after a general warm-up.'
              : 'The ramp is built from it: fewer reps as the weight climbs.'}
          </p>
        </Card>
      )}
    </ToolFrame>
  )
}
