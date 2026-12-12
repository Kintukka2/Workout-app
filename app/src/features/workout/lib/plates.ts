/**
 * Which bar a load goes on, and how the plates of one side are written out.
 * Shared by the plate calculator, the number pad's hint and the warm-up ramp.
 */
import { useSettings } from '@/data/hooks'
import type { BarDef, EquipmentId, WeightUnit } from '@/data/types'
import type { PlateResult } from '@/domain/plates'
import { useUiPref } from '@/state'
import { formatWeight } from '@/ui/format'

/** The bar a kind of equipment is usually loaded on, by the ids of the default inventory. */
const USUAL_BAR: Partial<Record<EquipmentId, string>> = { ez_bar: 'ez', trap_bar: 'trap' }

/** The bar to load: the one chosen last for this equipment, else its usual bar, else the default. */
export function usePlateBar(equipment: EquipmentId): [BarDef | undefined, (id: string) => void] {
  const { equipment: inventory } = useSettings()
  const [chosen, setChosen] = useUiPref<string | null>(`workout.bar.${equipment}`, null)
  const byId = (id: string | null | undefined) => inventory.bars.find((bar) => bar.id === id)
  const bar = byId(chosen) ?? byId(USUAL_BAR[equipment]) ?? byId(inventory.defaultBarId) ?? inventory.bars[0]
  return [bar, setChosen]
}

/** `25 · 5 · 1.25`: the plates of one side, a plate per entry, heaviest first. */
export function platesText(result: PlateResult, unit: WeightUnit): string {
  return result.perSide
    .flatMap((stack) => Array.from({ length: stack.count }, () => formatWeight(stack.weightKg, unit, { unit: false })))
    .join(' · ')
}
