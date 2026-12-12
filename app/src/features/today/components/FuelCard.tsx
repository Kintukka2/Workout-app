import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { nutritionRepo } from '@/data/repos'
import type { Day, NutritionDay, Settings, VolumeUnit } from '@/data/types'
import { defaultWaterGoalMl } from '@/domain/nutrition'
import { fromDisplayVolume, toDisplayEnergy, toDisplayVolume } from '@/domain/units'
import { Card } from '@/ui/Card'
import { formatEnergy, formatGrams, formatNumber, formatVolume, unitLabel } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { Num } from '@/ui/Num'
import { Ring } from '@/ui/Ring'
import { toast } from '@/ui/toast'
import { CardHead, CardLink, cardPress, CardSkeleton, Meter } from './parts'

/** One tap of the water button: a glass, in the unit the owner reads. */
function glassMl(unit: VolumeUnit): number {
  return unit === 'fl_oz' ? fromDisplayVolume(8, 'fl_oz') : 250
}

/**
 * `1.3 / 3.2 L`, `750 / 900 ml`, `45 / 108 fl oz`: both numbers in one unit,
 * named once, and to one precision. In litres that is one decimal: a glass of
 * 250 ml always moves it.
 */
function volumePair(ml: number, targetMl: number, unit: VolumeUnit): { value: string; rest: string } {
  if (unit === 'fl_oz') {
    return { value: formatNumber(toDisplayVolume(ml, unit)), rest: ` / ${formatNumber(toDisplayVolume(targetMl, unit))} fl oz` }
  }
  if (targetMl >= 1000) {
    return { value: formatNumber(ml / 1000, { decimals: 1 }), rest: ` / ${formatNumber(targetMl / 1000, { decimals: 1 })} L` }
  }
  return { value: formatNumber(ml), rest: ` / ${formatNumber(targetMl)} ml` }
}

export interface FuelCardProps {
  nutrition: NutritionDay | undefined
  /**
   * The latest known body weight, kg: `undefined` loading, `null` none. Until
   * a target sets a water goal, the goal follows from it
   * (`defaultWaterGoalMl()`), as it does in the Fuel diary.
   */
  weightKg: number | null | undefined
  today: Day
  settings: Settings
}

/**
 * Today's intake against the targets in force: energy as a ring, protein and
 * water as bars, and a glass of water logged in one tap.
 */
export function FuelCard({ nutrition, weightKg, today, settings }: FuelCardProps) {
  const [adding, setAdding] = useState(false)
  // The weight decides the water goal: wait for it, so the goal does not change under the eye.
  if (!nutrition || weightKg === undefined) return <CardSkeleton height={196} label="Loading today's intake" />

  const { energy: energyUnit, volume: volumeUnit } = settings.units
  const { totals, targets, waterMl } = nutrition
  const glass = glassMl(volumeUnit)
  const glassLabel = formatVolume(glass, volumeUnit, { maxDecimals: 0 })
  const waterTarget = targets?.waterMl ?? defaultWaterGoalMl(weightKg)
  const water = volumePair(waterMl, waterTarget, volumeUnit)
  const logged = nutrition.entries.length > 0

  const addWater = (): void => {
    if (adding) return
    setAdding(true)
    nutritionRepo
      .addWater(glass, { day: today })
      .then(() => {
        // One toast, replaced on every tap, so a few quick glasses do not pile up.
        toast.undo(`${glassLabel} of water added`, () => void nutritionRepo.undoLastWater(today), { id: 'today-water' })
      })
      .catch(() => toast.error('Could not log the water'))
      .finally(() => setAdding(false))
  }

  return (
    <Card padding="lg" className={cardPress}>
      <CardLink to="/fuel" label="Open fuel" />
      <CardHead eyebrow="Fuel · today" action="Fuel" />

      <div className="mt-4 flex items-center gap-4 min-[400px]:gap-5">
        <div className="flex shrink-0 flex-col items-center">
          <Ring
            value={targets ? totals.kcal : 0}
            max={targets?.kcal ?? 1}
            tone="amber"
            size={96}
            thickness={7}
            label={
              targets
                ? `Energy ${formatEnergy(totals.kcal, energyUnit)} of ${formatEnergy(targets.kcal, energyUnit)}`
                : `Energy ${formatEnergy(totals.kcal, energyUnit)}, no target set`
            }
          >
            <Num value={toDisplayEnergy(totals.kcal, energyUnit)} className="display text-2xl leading-none text-fg" />
            <span className="unit mt-1">{unitLabel(energyUnit)}</span>
          </Ring>
          <span className="tick mt-2">{targets ? `of ${formatEnergy(targets.kcal, energyUnit, { unit: false })}` : 'No target'}</span>
        </div>

        {/* Two meters with one column for the action, so the bars stay the same length. */}
        <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-4">
          <div className="min-w-0">
            <div className="flex items-baseline justify-between gap-2">
              <span className="eyebrow min-w-0 truncate">Protein</span>
              <span className="shrink-0 font-mono text-label font-medium whitespace-nowrap text-fg-2">
                <span className="text-fg">{formatGrams(totals.proteinG, { unit: false })}</span>
                {targets ? ` / ${formatGrams(targets.proteinG)}` : ' g'}
              </span>
            </div>
            <Meter value={targets && targets.proteinG > 0 ? totals.proteinG / targets.proteinG : 0} tone="amber" className="mt-2" />
          </div>
          <span aria-hidden className="size-9" />

          <div className="min-w-0">
            <div className="flex items-baseline justify-between gap-2">
              <span className="eyebrow min-w-0 truncate">Water</span>
              <span className="shrink-0 font-mono text-label font-medium whitespace-nowrap text-fg-2">
                <span className="text-fg">{water.value}</span>
                {water.rest}
              </span>
            </div>
            <Meter value={waterTarget > 0 ? waterMl / waterTarget : 0} tone="cyan" className="mt-2" />
          </div>
          <IconButton variant="soft" size="sm" label={`Add ${glassLabel} of water`} haptic="select" onClick={addWater} className="z-10">
            <Plus className="text-cyan" strokeWidth={2.5} />
          </IconButton>
        </div>
      </div>

      {targets ? (
        logged ? null : (
          <p className="mt-4 border-t border-line pt-3 text-sm text-fg-2">Nothing eaten is logged yet today.</p>
        )
      ) : (
        <p className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3 text-sm text-fg-2">
          <span className="min-w-0">{logged ? 'No targets set: nothing to hold the day against.' : 'Set targets to see the day against them.'}</span>
          <Link
            to="/fuel/targets"
            onClick={() => haptics.tap()}
            className="hit relative z-10 shrink-0 rounded-full font-medium text-fg underline decoration-line-strong underline-offset-4"
          >
            Set targets
          </Link>
        </p>
      )}
    </Card>
  )
}
