import { Disc3 } from 'lucide-react'
import { Link } from 'react-router'
import { useSettings } from '@/data/hooks'
import { estimate1RM } from '@/domain/e1rm'
import { resolveIncrementKg } from '@/domain/progression'
import { fromDisplayWeight, round, roundToStep, toDisplayWeight } from '@/domain/units'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { formatNumber, formatWeight } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Stepper } from '@/ui/Stepper'
import { FieldGrid } from '../components/Fields'
import { Block, Note, ResultHero, ToolFrame } from '../components/ToolFrame'
import { defaultWeightKg, shownWeight, typedWeight, useQueryNumber, useToolPref, weightStep } from '../components/toolState'
import {
  estimateAll,
  getFormula,
  percentTable,
  repMaxTable,
  repsToFailure,
  spreadOf,
  type OneRmFormulaId,
} from '../lib/oneRepMax'

type TableView = 'percent' | 'reps'

interface EstimateRow {
  id: OneRmFormulaId | 'rpe-chart'
  name: string
  expression: string
  value: number
}

/** `/tools/one-rep-max`: a set in, a one-rep max out, by seven formulas, with the weights that follow from it. */
export function Component() {
  const settings = useSettings()
  const unit = settings.units.weight
  const rpeOn = settings.showRpe !== false
  const [weightKg, setWeightKg] = useToolPref<number | null>('one-rep-max', 'weightKg', defaultWeightKg(unit))
  const [reps, setReps] = useToolPref<number | null>('one-rep-max', 'reps', 5)
  const [storedRpe, setRpe] = useToolPref<number>('one-rep-max', 'rpe', 10)
  const [formulaId, setFormulaId] = useToolPref<OneRmFormulaId>('one-rep-max', 'formula', settings.e1rmFormula)
  const [view, setView] = useToolPref<TableView>('one-rep-max', 'view', 'percent')
  useQueryNumber('kg', setWeightKg, { min: 0, max: 1000 })
  useQueryNumber('reps', (value) => setReps(Math.round(value)), { min: 1, max: 30 })

  // With RPE switched off in Settings every set is read as taken to failure.
  const rpe = rpeOn ? storedRpe : 10
  const formula = getFormula(formulaId)
  const weight = weightKg ?? 0
  const done = reps ?? 0
  const toFailure = repsToFailure(done, rpe)

  const rows: EstimateRow[] = estimateAll(weight, toFailure).map((estimate) => ({
    ...estimate,
    expression: getFormula(estimate.id).expression,
  }))
  if (rpe < 10 && weight > 0 && done > 0) {
    rows.push({ id: 'rpe-chart', name: 'RPE chart', expression: 'share of 1RM for reps at that effort', value: estimate1RM(weight, done, { rpe }) })
  }
  const spread = spreadOf(rows)
  const oneRmKg = rows.find((row) => row.id === formula.id)?.value ?? 0
  const ready = oneRmKg > 0

  // Table weights are rounded to what can be loaded: the barbell step from Settings, in the user's unit.
  const stepKg = resolveIncrementKg('barbell', settings.equipment.incrementsKg, unit)
  const step = round(toDisplayWeight(stepKg, unit), 2)
  // To the nearest step, but never above the estimate itself: 100% of 116.7 kg is 115, not 117.5.
  const loadable = (kg: number): number => {
    const nearest = roundToStep(toDisplayWeight(kg, unit), step)
    const ceiling = roundToStep(toDisplayWeight(oneRmKg, unit), step, 'down')
    return fromDisplayWeight(Math.min(nearest, ceiling), unit)
  }

  const setText = `${formatWeight(weight, unit)} × ${done}${rpe < 10 ? ` at RPE ${formatNumber(rpe, { maxDecimals: 1 })}` : ''}`

  return (
    <ToolFrame title="1RM calculator">
      <div className="flex flex-col gap-3">
        <FieldGrid
          fields={[
            {
              id: 'weight',
              label: 'Weight',
              unit,
              value: shownWeight(weightKg, unit),
              onChange: (value) => setWeightKg(typedWeight(value, unit)),
              step: weightStep(unit),
              decimals: 2,
              max: 2000,
              hint: 'The weight of your best recent set',
            },
            { id: 'reps', label: 'Reps', value: reps, onChange: setReps, step: 1, decimals: 0, min: 1, max: 30, hint: 'Estimates are most reliable under 10 reps' },
          ]}
        />
        {rpeOn ? (
          <Card padding="none">
            <div className="flex min-h-16 items-center gap-3 px-4 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="truncate text-base font-medium text-fg">Effort</div>
                <div className="mt-0.5 truncate text-sm text-fg-2" data-testid="orm-effort">
                  {rpe >= 10 ? 'To failure' : `RPE ${formatNumber(rpe, { maxDecimals: 1 })} · ${formatNumber(10 - rpe, { maxDecimals: 1 })} in reserve`}
                </div>
              </div>
              <Stepper label="RPE" value={rpe} onChange={setRpe} step={0.5} min={6} max={10} format={(value) => formatNumber(value, { maxDecimals: 1 })} />
            </div>
          </Card>
        ) : null}
      </div>

      <ResultHero
        label={`Estimated 1RM · ${formula.name}`}
        value={ready ? toDisplayWeight(oneRmKg, unit) : null}
        unit={unit}
        format={{ decimals: 1 }}
        testId="orm-result"
        caption={
          ready && spread
            ? `From ${setText}. The formulas put it between ${formatWeight(spread.min, unit, { unit: false, decimals: 1 })} and ${formatWeight(spread.max, unit, { decimals: 1 })}.`
            : 'Enter the weight and reps of a hard set.'
        }
      />

      {ready && spread ? (
        <Block title="Formulas">
          <Card padding="none">
            <div role="radiogroup" aria-label="Formula the tables use" className="flex flex-col [&>*+*]:border-t [&>*+*]:border-line">
              {rows.map((row) => {
                const selectable = row.id !== 'rpe-chart'
                const selected = row.id === formula.id
                const position = spread.max > spread.min ? (row.value - spread.min) / (spread.max - spread.min) : 0.5
                const content = (
                  <span className="block min-w-0 flex-1">
                    <span className="flex items-center gap-3">
                      <span className={cn('min-w-0 flex-1 truncate text-base font-medium', selected ? 'text-fg' : 'text-fg-2')}>{row.name}</span>
                      {/* Where this estimate sits between the lowest and the highest. */}
                      <span aria-hidden className="relative h-4 w-20 shrink-0">
                        <span className="absolute inset-x-0 top-1/2 h-px bg-line-strong" />
                        <span
                          className={cn(
                            'absolute top-1/2 size-2 -translate-1/2 rounded-full transition-[left] duration-(--dur-spring) ease-spring',
                            selected ? 'bg-accent' : 'bg-fg-3',
                          )}
                          style={{ left: `${position * 100}%` }}
                        />
                      </span>
                      <span className={cn('shrink-0 text-right font-mono text-sm', selected ? 'text-fg' : 'text-fg-2')}>
                        {formatWeight(row.value, unit, { unit: false, decimals: 1 })}
                        <span className="unit ml-1">{unit}</span>
                      </span>
                    </span>
                    {/* Meant to be read: the secondary ink, not the decoration grey. */}
                    <span className="mt-1 block truncate font-mono text-micro text-fg-2">{row.expression}</span>
                  </span>
                )
                return selectable ? (
                  <button
                    key={row.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-formula={row.id}
                    onClick={() => {
                      if (selected) return
                      haptics.select()
                      setFormulaId(row.id as OneRmFormulaId)
                    }}
                    className="flex min-h-14 w-full items-center px-4 py-2.5 text-left transition-colors duration-(--dur-base) ease-out active:bg-white/5"
                  >
                    {content}
                  </button>
                ) : (
                  <div key={row.id} className="flex min-h-14 items-center px-4 py-2.5">
                    {content}
                  </div>
                )
              })}
            </div>
          </Card>
          <Note className="mt-2.5">
            Tap a formula to base the tables on it. {rpe < 10 ? 'The formulas read the set as its reps plus the reps left in reserve. ' : ''}
            Records and charts use {getFormula(settings.e1rmFormula).name}, set in Settings.
          </Note>
        </Block>
      ) : null}

      {ready ? (
        <Block
          title={view === 'percent' ? 'By share of 1RM' : 'By reps'}
          trailing={
            <SegmentedControl
              size="sm"
              label="Table"
              value={view}
              onChange={setView}
              options={[
                { value: 'percent', label: 'Percent' },
                { value: 'reps', label: 'Reps' },
              ]}
            />
          }
        >
          <Card padding="none" data-testid="orm-table">
            <div className="grid grid-cols-[3.5rem_1fr_3.5rem_2.25rem] items-center gap-x-2 border-b border-line px-4 py-2.5">
              <span className="tick">{view === 'percent' ? '%' : 'Reps'}</span>
              <span className="tick text-right">Weight</span>
              <span className="tick text-right">{view === 'percent' ? 'Reps' : '%'}</span>
              <span className="sr-only">Plates</span>
            </div>
            {(view === 'percent'
              ? percentTable(oneRmKg, formula).map((row) => ({
                  key: row.percent,
                  first: `${row.percent}`,
                  weightKg: row.weight,
                  // Past twenty reps a strength formula is guessing.
                  last: row.reps > 20 ? '20+' : `${row.reps}`,
                  lead: row.percent === 100,
                }))
              : repMaxTable(oneRmKg, formula).map((row) => ({
                  key: row.reps,
                  first: `${row.reps}`,
                  weightKg: row.weight,
                  last: formatNumber(row.percent, { maxDecimals: 0 }),
                  lead: row.reps === 1,
                }))
            ).map((row) => {
              const kg = loadable(row.weightKg)
              return (
                <Link
                  key={row.key}
                  to={`/tools/plates?kg=${round(kg, 3)}`}
                  onClick={() => haptics.tap()}
                  aria-label={`${row.first}${view === 'percent' ? '%' : ' reps'}: ${formatWeight(kg, unit)}. Open in the plate calculator`}
                  className="grid min-h-12 grid-cols-[3.5rem_1fr_3.5rem_2.25rem] items-center gap-x-2 border-b border-line px-4 transition-colors duration-(--dur-base) ease-out last:border-b-0 active:bg-white/5"
                >
                  <span className={cn('font-mono text-sm', row.lead ? 'text-fg' : 'text-fg-2')}>{row.first}</span>
                  <span className="display text-right text-xl leading-none text-fg">
                    {formatWeight(kg, unit, { unit: false })}
                    <span className="unit ml-1.5">{unit}</span>
                  </span>
                  <span className="text-right font-mono text-sm text-fg-2">{row.last}</span>
                  <Disc3 aria-hidden className="size-4 justify-self-end text-fg-3" />
                </Link>
              )
            })}
          </Card>
          <Note className="mt-2.5">
            Weights are rounded to {formatWeight(stepKg, unit)}, the barbell step in Settings. Tap a row to see its plates.
            {view === 'percent' ? ' Reps are what the formula expects at that load, taken to failure.' : ''}
          </Note>
        </Block>
      ) : null}
    </ToolFrame>
  )
}
