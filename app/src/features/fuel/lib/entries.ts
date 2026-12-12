/**
 * Writing to the diary from the screens: every add and remove gives an undo,
 * and anything that can fail tells the owner.
 */
import { foodsRepo, nutritionRepo } from '@/data/repos'
import { MEAL_SLOT_LABELS, type Day, type Food, type MealEntry, type MealSlot } from '@/data/types'
import { dayAt, toDay } from '@/domain/dates'
import { formatEnergy, type EnergyUnit } from '@/ui/format'
import { toast } from '@/ui/toast'
import { barcodeVariants } from './barcode'
import { SLOT_WORDS } from './meals'
import { OFF_ID_PREFIX, productToFoodInput, type OffProduct } from './off'
import { formatMass, portionGrams, portionLabel, type Portion } from './portions'

/** Put back an entry that was removed. It gets a new id; everything else is as it was. */
export async function restoreEntry(entry: MealEntry): Promise<MealEntry> {
  const input: Parameters<typeof nutritionRepo.quickAdd>[0] = { name: entry.name, macros: entry.macros, meal: entry.meal, day: entry.day, ts: entry.ts }
  if (entry.note) input.note = entry.note
  const created = await nutritionRepo.quickAdd(input)
  if (!entry.foodId && !(entry.amountG > 0)) return created
  const patch: Partial<MealEntry> = { amountG: entry.amountG, macros: entry.macros }
  if (entry.foodId) patch.foodId = entry.foodId
  if (entry.servingLabel) patch.servingLabel = entry.servingLabel
  return nutritionRepo.updateEntry(created.id, patch)
}

/** Remove an entry and offer to undo it. */
export async function removeEntryWithUndo(entry: MealEntry): Promise<void> {
  try {
    await nutritionRepo.removeEntry(entry.id)
    toast.undo(`Removed from ${SLOT_WORDS[entry.meal]}`, () => void restoreEntry(entry).catch(reportFailure), { description: entry.name })
  } catch (error) {
    reportFailure(error)
  }
}

/** Remove entries that were just added (the undo of an add or a copy). */
export async function removeEntries(entries: readonly Pick<MealEntry, 'id'>[]): Promise<void> {
  await Promise.all(entries.map((entry) => nutritionRepo.removeEntry(entry.id)))
}

/** Tell the owner that something could not be saved. */
export function reportFailure(error: unknown): void {
  console.error(error)
  toast.error('That could not be saved', { description: 'Storage on this device refused the change. Try again.' })
}

/** True for a food that is on screen but not saved on the device yet (an online result). */
export function isUnsavedFood(food: Pick<Food, 'id'>): boolean {
  return food.id.startsWith(OFF_ID_PREFIX)
}

/** The food saved under a barcode, in any of the forms the barcode can take. */
export async function findFoodByBarcode(barcode: string): Promise<Food | undefined> {
  for (const variant of barcodeVariants(barcode)) {
    const food = await foodsRepo.byBarcode(variant)
    if (food && !food.archived) return food
  }
  return undefined
}

/** Keep an online product on the device as a food, once. A product already saved under its barcode is reused. */
export async function saveProduct(product: OffProduct): Promise<Food> {
  return (await findFoodByBarcode(product.code)) ?? foodsRepo.create(productToFoodInput(product))
}

export interface LogRequest {
  food: Food
  /** The online product behind `food`, when it has not been saved yet. */
  product?: OffProduct
  portion: Portion
  meal: MealSlot
  day: Day
}

/** Log a portion of a food. An online product is saved to the device first. Resolves to the new entry. */
export async function logPortion({ food, product, portion, meal, day }: LogRequest): Promise<MealEntry> {
  const saved = product && isUnsavedFood(food) ? await saveProduct(product) : food
  const input: Parameters<typeof nutritionRepo.logFood>[0] = { food: saved, amountG: portionGrams(saved, portion), meal, day }
  const label = portionLabel(saved, portion)
  if (label) input.servingLabel = label
  input.ts = await nextEntryTime(day)
  return nutritionRepo.logFood(input)
}

/**
 * The time to stamp on an entry for a day other than today: the present
 * clock time, on that day. Entries added one after another keep their order
 * and never leave the day. `undefined` for today, which uses this moment.
 */
export function timeOnDay(day: Day, now: Date = new Date()): number | undefined {
  if (toDay(now) === day) return undefined
  return dayAt(day, now.getHours(), now.getMinutes(), now.getSeconds()) + now.getMilliseconds()
}

/**
 * The time for a new entry on a day: this moment for today, the present
 * clock time for another day, and in any case after everything the day
 * already has, so that what is added last is listed last (and is what an
 * undo takes back) even when an earlier day is being filled in.
 */
export async function nextEntryTime(day: Day, now: Date = new Date()): Promise<number> {
  const entries = await nutritionRepo.entriesForDay(day)
  return laterThan(timeOnDay(day, now) ?? now.getTime(), entries[entries.length - 1]?.ts)
}

/** `base`, or just after `last` when that is later. */
export function laterThan(base: number, last: number | undefined): number {
  return last !== undefined && last >= base ? last + 1 : base
}

/**
 * The toast after an add: what went where, with an undo that takes every
 * entry back. `meal` is `null` when the entries went to several meals (a
 * whole day was copied).
 */
export function announceAdded(entries: readonly MealEntry[], meal: MealSlot | null, energyUnit: EnergyUnit, what?: string): void {
  if (entries.length === 0) return
  const kcal = entries.reduce((sum, entry) => sum + entry.macros.kcal, 0)
  const first = entries[0] as MealEntry
  const description =
    what ??
    (entries.length === 1
      ? [first.name, first.amountG > 0 ? formatMass(first.amountG) : '', formatEnergy(kcal, energyUnit)].filter(Boolean).join(' · ')
      : `${entries.length} foods · ${formatEnergy(kcal, energyUnit)}`)
  toast.undo(meal ? `Added to ${SLOT_WORDS[meal]}` : 'Day copied', () => void removeEntries(entries).catch(reportFailure), { description })
}

/** `Lunch`, for headings. */
export function slotLabel(meal: MealSlot): string {
  return MEAL_SLOT_LABELS[meal]
}
