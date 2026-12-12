import { useSettings } from '@/data/hooks'
import { rpePercent, rpeToRir } from '@/domain/e1rm'
import { resolveIncrementKg } from '@/domain/progression'
import { fromDisplayWeight, round, roundToStep, toDisplayWeight } from '@/domain/units'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { formatNumber, formatWeight } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { FieldGrid } from '../components/Fields'
import { Block, Note, ToolFrame } from '../components/ToolFrame'
import { shownWeight, typedWeight, useQueryNumber, useToolPref, weightStep } from '../components/toolState'

const RPES = [10, 9.5, 9, 8.5, 8, 7.5, 7, 6.5, 6] as const
const REPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const

/** `/tools/rpe`: what share of a one-rep max a number of reps at an effort stands for. */
export function Component() {
  const settings = useSettings()
  const unit = settings.units.weight
  const [oneRmKg, setOneRmKg] = useToolPref<number | null>('rpe', 'oneRmKg', null)
  const [selected, setSelected] = useToolPref<{ reps: number; rpe: number }>('rpe', 'cell', { reps: 5, rpe: 8 })
  useQueryNumber('kg', setOneRmKg, { min: 0, max: 1500 })

  const fraction = rpePercent(selected.reps, selected.rpe)
  const stepKg = resolveIncrementKg('barbell', settings.equipment.incrementsKg, unit)
  const step = round(toDisplayWeight(stepKg, unit), 2)
  const loadKg = oneRmKg !== null && oneRmKg > 0 ? fromDisplayWeight(roundToStep(toDisplayWeight(oneRmKg * fraction, unit), step), unit) : undefined
  const reserve = rpeToRir(selected.rpe)

  return (
    <ToolFrame title="RPE chart">
      <Card variant="hero" padding="lg" data-testid="rpe-readout">
        <div className="flex items-center justify-between gap-3">
          <span className="eyebrow">
            {selected.reps} {selected.reps === 1 ? 'rep' : 'reps'} at RPE {formatNumber(selected.rpe, { maxDecimals: 1 })}
          </span>
          <span className="tick">{reserve === 0 ? 'Nothing left' : `${formatNumber(reserve, { maxDecimals: 1 })} in reserve`}</span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="display text-6xl leading-none" data-testid="rpe-percent">
            {formatNumber(fraction * 100, { decimals: 1 })}
          </span>
          <span className="unit">% of 1RM</span>
        </div>
        <p className="mt-3 text-sm text-fg-2">
          {loadKg !== undefined ? (
            <>
              About <span className="font-medium text-fg">{formatWeight(loadKg, unit)}</span> with a one-rep max of {formatWeight(oneRmKg, unit)}.
            </>
          ) : (
            'Add your one-rep max below to read it as a weight.'
          )}
        </p>
      </Card>

      <Block title="Share of 1RM, %">
        <Card padding="sm">
          <div role="grid" aria-label="Share of one-rep max by reps and RPE" className="grid gap-[3px]" style={{ gridTemplateColumns: `2rem repeat(${REPS.length}, minmax(0, 1fr))` }}>
            <span className="tick grid h-6 place-items-center text-fg-3" aria-hidden>
              RPE
            </span>
            {REPS.map((reps) => (
              <span key={reps} role="columnheader" className={cn('tick grid h-6 place-items-center', reps === selected.reps && 'text-fg')}>
                {reps}
              </span>
            ))}
            {RPES.map((rpe) => (
              <RpeRow key={rpe} rpe={rpe} selected={selected} onSelect={setSelected} />
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between px-1">
            <span className="tick text-fg-3">Columns: reps</span>
            <span className="tick text-fg-3">Brighter is heavier</span>
          </div>
        </Card>
      </Block>

      <FieldGrid
        columns={1}
        fields={[
          {
            id: 'one-rm',
            label: 'Your one-rep max',
            unit,
            value: shownWeight(oneRmKg, unit),
            onChange: (value) => setOneRmKg(typedWeight(value, unit)),
            step: weightStep(unit),
            decimals: 2,
            max: 2000,
            hint: 'Optional. The 1RM calculator estimates it from a set.',
          },
        ]}
      />

      <Note>
        RPE counts back from 10: RPE 8 means two more reps were there. The chart is the widely used one built on reps in reserve, so 5 reps at RPE 8 is
        read as a 7-rep max. It fits lifts of one to ten reps best. Weights are rounded to {formatWeight(stepKg, unit)}.
      </Note>
    </ToolFrame>
  )
}

function RpeRow({ rpe, selected, onSelect }: { rpe: number; selected: { reps: number; rpe: number }; onSelect: (cell: { reps: number; rpe: number }) => void }) {
  return (
    <>
      <span role="rowheader" className={cn('tick grid h-10 place-items-center', rpe === selected.rpe && 'text-fg')}>
        {formatNumber(rpe, { maxDecimals: 1 })}
      </span>
      {REPS.map((reps) => {
        const percent = rpePercent(reps, rpe) * 100
        const active = reps === selected.reps && rpe === selected.rpe
        // One hue, stronger with the load: 60% reads faint, 100% reads full.
        const strength = Math.min(1, Math.max(0, (percent - 58) / 42))
        return (
          <button
            key={reps}
            type="button"
            role="gridcell"
            aria-selected={active}
            aria-label={`${reps} ${reps === 1 ? 'rep' : 'reps'} at RPE ${rpe}: ${formatNumber(percent, { decimals: 1 })}%`}
            onClick={() => {
              if (active) return
              haptics.select()
              onSelect({ reps, rpe })
            }}
            className={cn(
              // Cells are as large as ten columns allow; the readout above repeats whichever is chosen, at full size.
              'relative grid h-10 place-items-center rounded-[5px] font-mono text-[10.5px] font-medium outline-offset-1',
              active ? 'z-10 text-ink' : strength > 0.62 ? 'text-fg' : 'text-fg-2',
            )}
            style={{
              background: active ? 'var(--color-accent)' : `color-mix(in oklab, var(--color-fg) ${Math.round(4 + strength * 30)}%, var(--color-surface-2))`,
              boxShadow: active ? '0 0 0 2px var(--color-ground), 0 0 0 3px var(--color-accent)' : undefined,
            }}
          >
            {formatNumber(percent, { maxDecimals: 0 })}
          </button>
        )
      })}
    </>
  )
}
