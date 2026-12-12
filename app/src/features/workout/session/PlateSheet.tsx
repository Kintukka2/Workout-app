import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useSettings } from '@/data/hooks'
import type { EquipmentId, WeightUnit } from '@/data/types'
import { calculatePlates } from '@/domain/plates'
import { fromDisplayWeight, round, toDisplayWeight } from '@/domain/units'
import { Button } from '@/ui/Button'
import { Chip, ChipRow } from '@/ui/Chip'
import { formatWeight } from '@/ui/format'
import { Sheet } from '@/ui/Sheet'
import { Stepper } from '@/ui/Stepper'
import { platesText, usePlateBar } from '../lib/plates'

export interface PlateSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The weight the sheet opens on, kg. */
  weightKg: number | undefined
  /** The weight the field holds now, kg: Use is offered when the sheet's weight differs from it. */
  currentKg: number | undefined
  unit: WeightUnit
  equipment: EquipmentId
  /** Smallest step of the weight stepper, kg. */
  incrementKg: number
  /** Write the weight into the field. */
  onUse: (weightKg: number) => void
  /** The sheet is opened from inside another sheet. */
  nested?: boolean
}

/**
 * Plate calculator: which plates go on each side of the bar for a weight,
 * from the bars and plates in settings.
 */
export function PlateSheet({ open, onOpenChange, weightKg, currentKg, unit, equipment, incrementKg, onUse, nested }: PlateSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Plates" description="Per side, from your bars and plates." nested={nested}>
      {/* Mounted with the sheet, so it starts from the field's weight every time it opens. */}
      <Calculator
        weightKg={weightKg}
        currentKg={currentKg}
        unit={unit}
        equipment={equipment}
        incrementKg={incrementKg}
        onUse={onUse}
        onDone={() => onOpenChange(false)}
      />
    </Sheet>
  )
}

function Calculator({
  weightKg,
  currentKg,
  unit,
  equipment,
  incrementKg,
  onUse,
  onDone,
}: Omit<PlateSheetProps, 'open' | 'onOpenChange' | 'nested'> & { onDone: () => void }) {
  const { equipment: inventory } = useSettings()
  const [bar, setBar] = usePlateBar(equipment)
  const barKg = bar?.weightKg ?? 0
  const decimals = unit === 'kg' ? 2 : 1
  const [shown, setShown] = useState(() => round(toDisplayWeight(weightKg ?? barKg, unit), decimals))
  const targetKg = fromDisplayWeight(shown, unit)
  const step = Math.max(unit === 'kg' ? 0.25 : 0.5, round(toDisplayWeight(incrementKg, unit), 2))

  const result = useMemo(
    () => calculatePlates({ targetKg, barKg, plates: inventory.plates }),
    [targetKg, barKg, inventory.plates],
  )
  const heaviest = Math.max(1, ...inventory.plates.map((plate) => plate.weightKg))
  const plates = result.perSide.flatMap((stack) => Array.from({ length: stack.count }, () => stack.weightKg))
  // What goes into the field: the weight asked for, or the closest one these plates can make.
  const loadKg = result.exact ? targetKg : result.totalKg
  const usable = !result.belowBar && (currentKg === undefined || Math.abs(currentKg - loadKg) > 0.005)

  return (
    <div className="flex flex-col gap-5 pb-1">
      {inventory.bars.length > 1 ? (
        <ChipRow aria-label="Bar">
          {inventory.bars.map((option) => (
            <Chip key={option.id} selected={option.id === bar?.id} onClick={() => setBar(option.id)}>
              {option.name} · {formatWeight(option.weightKg, unit)}
            </Chip>
          ))}
        </ChipRow>
      ) : null}

      <figure
        aria-label={
          result.belowBar
            ? 'Lighter than the bar'
            : plates.length === 0
              ? 'The empty bar'
              : `${platesText(result, unit)} on each side`
        }
        className="hl rounded-lg border border-line bg-surface-2 px-4 pt-5 pb-4"
      >
        {/* One side of the bar: shaft, collar, plates from the inside out, the end of the sleeve. */}
        <div aria-hidden className="flex h-32 items-center">
          <span className="h-2 w-10 shrink-0 rounded-l-full bg-surface-4" />
          <span className="h-8 w-2.5 shrink-0 rounded-[3px] border border-line-strong bg-fg-3" />
          <div className="flex h-full min-w-0 items-center gap-[3px] pl-[3px]">
            {plates.map((plate, index) => (
              <span
                key={index}
                className="animate-grow-y shrink-0 rounded-[5px] border border-white/20 bg-surface-4 hl-strong"
                style={{
                  height: `${Math.round(34 + 66 * Math.sqrt(plate / heaviest))}%`,
                  width: Math.round(11 + 13 * Math.sqrt(plate / heaviest)),
                  animationDuration: '260ms',
                  animationDelay: `${index * 24}ms`,
                }}
              />
            ))}
          </div>
          <span className="h-3.5 min-w-6 flex-1 rounded-r-[3px] border border-l-0 border-line-strong bg-surface-4" />
        </div>
        {/* A fixed height: the sheet must not move under the finger as the weight is stepped. */}
        <figcaption className="mt-3 flex h-[4.5rem] flex-col items-center justify-center text-center">
          {result.belowBar ? (
            <span className="text-sm text-fg-2">Lighter than the bar ({formatWeight(barKg, unit)}).</span>
          ) : plates.length === 0 ? (
            <span className="text-sm text-fg-2">The empty bar.</span>
          ) : (
            <>
              <span className="display text-2xl leading-none text-fg">{platesText(result, unit)}</span>
              <span className="tick mt-1.5">
                Per side · bar <span className="normal-case">{formatWeight(barKg, unit)}</span>
              </span>
            </>
          )}
          {!result.exact && !result.belowBar ? (
            <span role="status" className="mt-1.5 text-xs text-fg-2">
              Closest is <span className="font-medium text-fg">{formatWeight(result.totalKg, unit)}</span>,{' '}
              {formatWeight(result.remainderKg, unit)} short with these plates.
            </span>
          ) : null}
        </figcaption>
      </figure>

      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow">Weight</span>
        <Stepper label="Weight" value={shown} onChange={setShown} step={step} min={0} max={unit === 'kg' ? 1000 : 2200} unit={unit} size="lg" />
      </div>

      {/* Always there, so stepping the weight never slides another control under the finger. */}
      <Button variant="primary" block onClick={() => (usable ? onUse(loadKg) : onDone())}>
        {usable ? `Use ${formatWeight(loadKg, unit)}` : 'Done'}
      </Button>

      <p className="text-center text-xs text-fg-2">
        Bars and plates are set in{' '}
        <Link to="/settings" className="font-medium text-fg underline decoration-line-strong underline-offset-4">
          Settings
        </Link>
        .
      </p>
    </div>
  )
}
