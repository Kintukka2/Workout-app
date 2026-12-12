import { toDay, weekday } from '@/domain/dates'
import { emptyMacros, macrosForAmount, sumMacros } from '@/domain/nutrition'
import { db } from '../db'
import { newId } from '../id'
import { starterFoods } from '../library/foods'
import { nameTokens } from '../library/names'
import {
  MEAL_SLOTS,
  type Day,
  type DayRange,
  type Food,
  type Macros,
  type MealEntry,
  type MealSlot,
  type NutritionDay,
  type NutritionTargets,
  type Supplement,
  type SupplementLog,
  type Ts,
  type WaterEntry,
} from '../types'
import { META_KEYS } from './meta'
import { inDayRange, RecordNotFoundError } from './util'

export type FoodInput = Pick<Food, 'name' | 'per100'> &
  Partial<Omit<Food, 'id' | 'name' | 'per100' | 'createdAt' | 'updatedAt'>>

export interface LogFoodInput {
  food: Food
  /** Grams (or ml) eaten. */
  amountG: number
  meal: MealSlot
  /** Default today. */
  day?: Day
  /** Default now. */
  ts?: Ts
  /** How the amount was entered, e.g. `2 x slice`. */
  servingLabel?: string
  note?: string
}

export interface QuickAddInput {
  name: string
  macros: Macros
  meal: MealSlot
  day?: Day
  ts?: Ts
  note?: string
}

export type NutritionTargetsInput = Pick<NutritionTargets, 'kcal' | 'proteinG' | 'carbsG' | 'fatG'> &
  Partial<Omit<NutritionTargets, 'id' | 'kcal' | 'proteinG' | 'carbsG' | 'fatG' | 'createdAt'>>

export type SupplementInput = Pick<Supplement, 'name'> &
  Partial<Omit<Supplement, 'id' | 'name' | 'createdAt' | 'updatedAt'>>

/** Energy and macros eaten on one day. */
export interface DayIntake {
  day: Day
  totals: Macros
  entries: number
}

/** The food database. */
export const foodsRepo = {
  get(id: string): Promise<Food | undefined> {
    return db.foods.get(id)
  },

  /** All foods, A-Z. Archived foods are left out unless asked for. */
  async list(options: { includeArchived?: boolean } = {}): Promise<Food[]> {
    const rows = await db.foods.orderBy('name').toArray()
    return options.includeArchived ? rows : rows.filter((f) => !f.archived)
  },

  /**
   * Foods whose name or brand contains every word of the query, most used
   * first. An empty query returns everything, most used first.
   */
  async search(query: string, limit = 50): Promise<Food[]> {
    const words = nameTokens(query)
    const rows = (await db.foods.toArray()).filter((f) => !f.archived)
    const matches = rows.filter((food) => {
      if (words.length === 0) return true
      const haystack = nameTokens(`${food.name} ${food.brand ?? ''}`)
      return words.every((word) => haystack.some((token) => token.startsWith(word)))
    })
    matches.sort(
      (a, b) => (b.useCount ?? 0) - (a.useCount ?? 0) || (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0) || a.name.localeCompare(b.name),
    )
    return matches.slice(0, limit)
  },

  /** A food by barcode, if one has been saved with it. */
  byBarcode(barcode: string): Promise<Food | undefined> {
    return db.foods.where('barcode').equals(barcode).first()
  },

  /** The foods logged most recently. */
  async recent(limit = 20): Promise<Food[]> {
    const rows = await db.foods.orderBy('lastUsedAt').reverse().limit(limit).toArray()
    return rows.filter((f) => !f.archived)
  },

  /** Create a food. It is marked as custom. */
  async create(input: FoodInput): Promise<Food> {
    const now = Date.now()
    const food: Food = { servings: [], isCustom: true, ...input, id: newId(), createdAt: now, updatedAt: now }
    await db.foods.put(food)
    return food
  },

  /** Patch a food. Meals already logged keep the values they were logged with. */
  async update(id: string, patch: Partial<Omit<Food, 'id' | 'createdAt'>>): Promise<Food> {
    return db.transaction('rw', db.foods, async () => {
      const current = await db.foods.get(id)
      if (!current) throw new RecordNotFoundError('Food', id)
      const next: Food = { ...current, ...patch, id, updatedAt: Date.now() }
      await db.foods.put(next)
      return next
    })
  },

  /** Remove a food. Meals already logged with it are kept. */
  async remove(id: string): Promise<void> {
    await db.foods.delete(id)
  },

  async setFavorite(id: string, favorite: boolean): Promise<void> {
    await db.foods.update(id, { favorite })
  },

  /**
   * Copy the starter foods into the database the first time it is called.
   * Later calls do nothing, so starter foods the user deletes stay deleted.
   * `useFoods()` calls this for you.
   */
  async ensureStarter(): Promise<void> {
    await db.transaction('rw', db.foods, db.meta, async () => {
      if ((await db.meta.get(META_KEYS.starterFoods))?.value) return
      const now = Date.now()
      const existing = new Set(await db.foods.toCollection().primaryKeys())
      await db.foods.bulkPut(starterFoods(now).filter((f) => !existing.has(f.id)))
      await db.meta.put({ key: META_KEYS.starterFoods, value: now })
    })
  },
}

/** Meals, targets, water and supplements. */
export const nutritionRepo = {
  /**
   * Log an amount of a food. The entry stores what the amount contained at
   * the time, so editing the food later does not change the log.
   */
  async logFood(input: LogFoodInput): Promise<MealEntry> {
    const now = Date.now()
    const ts = input.ts ?? now
    const entry: MealEntry = {
      id: newId(),
      day: input.day ?? toDay(ts),
      ts,
      meal: input.meal,
      foodId: input.food.id,
      name: input.food.brand ? `${input.food.name} (${input.food.brand})` : input.food.name,
      amountG: input.amountG,
      macros: macrosForAmount(input.food.per100, input.amountG),
      createdAt: now,
      updatedAt: now,
    }
    if (input.servingLabel) entry.servingLabel = input.servingLabel
    if (input.note) entry.note = input.note
    await db.transaction('rw', db.mealEntries, db.foods, async () => {
      await db.mealEntries.put(entry)
      const food = await db.foods.get(input.food.id)
      if (food) await db.foods.update(food.id, { lastUsedAt: ts, useCount: (food.useCount ?? 0) + 1 })
    })
    return entry
  },

  /** Log energy and macros directly, without a food. */
  async quickAdd(input: QuickAddInput): Promise<MealEntry> {
    const now = Date.now()
    const ts = input.ts ?? now
    const entry: MealEntry = {
      id: newId(),
      day: input.day ?? toDay(ts),
      ts,
      meal: input.meal,
      name: input.name.trim() || 'Quick add',
      amountG: 0,
      macros: input.macros,
      createdAt: now,
      updatedAt: now,
    }
    if (input.note) entry.note = input.note
    await db.mealEntries.put(entry)
    return entry
  },

  /**
   * Patch a meal entry. Changing `amountG` on an entry that came from a food
   * rescales its macros in proportion.
   */
  async updateEntry(id: string, patch: Partial<Omit<MealEntry, 'id' | 'createdAt'>>): Promise<MealEntry> {
    return db.transaction('rw', db.mealEntries, async () => {
      const current = await db.mealEntries.get(id)
      if (!current) throw new RecordNotFoundError('Meal entry', id)
      const next: MealEntry = { ...current, ...patch, id, updatedAt: Date.now() }
      if (patch.amountG !== undefined && patch.macros === undefined && current.amountG > 0) {
        const factor = patch.amountG / current.amountG
        const scaled = { ...current.macros } as Record<string, number>
        for (const key of Object.keys(scaled)) scaled[key] = (scaled[key] as number) * factor
        next.macros = scaled as unknown as Macros
      }
      await db.mealEntries.put(next)
      return next
    })
  },

  async removeEntry(id: string): Promise<void> {
    await db.mealEntries.delete(id)
  },

  /** Copy every entry of one meal (or of the whole day) to another day. Returns the new entries. */
  async copyEntries(fromDay: Day, toDay_: Day, meal?: MealSlot): Promise<MealEntry[]> {
    return db.transaction('rw', db.mealEntries, async () => {
      const source = await db.mealEntries.where('day').equals(fromDay).sortBy('ts')
      const now = Date.now()
      const copies: MealEntry[] = source
        .filter((e) => meal === undefined || e.meal === meal)
        .map((e, i) => ({ ...e, id: newId(), day: toDay_, ts: now + i, createdAt: now, updatedAt: now }))
      await db.mealEntries.bulkPut(copies)
      return copies
    })
  },

  /** Entries of one day in the order they were logged. */
  entriesForDay(day: Day): Promise<MealEntry[]> {
    return db.mealEntries.where('day').equals(day).sortBy('ts')
  },

  /** Totals per day over a range, oldest first. Days with nothing logged are absent. */
  async dailyIntake(range: DayRange = {}): Promise<DayIntake[]> {
    const entries = await inDayRange(db.mealEntries, range).toArray()
    const byDay = new Map<Day, MealEntry[]>()
    for (const entry of entries) {
      const list = byDay.get(entry.day)
      if (list) list.push(entry)
      else byDay.set(entry.day, [entry])
    }
    return [...byDay.entries()]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([day, list]) => ({ day, totals: sumMacros(list.map((e) => e.macros)), entries: list.length }))
  },

  /** Everything about one day: meals, totals, water, targets in force and supplements. */
  async day(day: Day): Promise<NutritionDay> {
    const [entries, water, targets, supplements, logs] = await Promise.all([
      db.mealEntries.where('day').equals(day).sortBy('ts'),
      db.waterEntries.where('day').equals(day).sortBy('ts'),
      nutritionRepo.targetsFor(day),
      db.supplements.orderBy('order').toArray(),
      db.supplementLogs.where('day').equals(day).toArray(),
    ])
    const meals = Object.fromEntries(
      MEAL_SLOTS.map((slot) => {
        const list = entries.filter((e) => e.meal === slot)
        return [slot, { entries: list, totals: list.length > 0 ? sumMacros(list.map((e) => e.macros)) : emptyMacros() }]
      }),
    ) as NutritionDay['meals']
    const dow = weekday(day)
    const result: NutritionDay = {
      day,
      entries,
      meals,
      totals: sumMacros(entries.map((e) => e.macros)),
      water,
      waterMl: water.reduce((sum, w) => sum + w.amountMl, 0),
      supplements: supplements
        .filter((s) => s.active && (!s.daysOfWeek || s.daysOfWeek.length === 0 || s.daysOfWeek.includes(dow)))
        .map((supplement) => {
          const log = logs.find((l) => l.supplementId === supplement.id)
          return log ? { supplement, taken: true, log } : { supplement, taken: false }
        }),
    }
    if (targets) result.targets = targets
    return result
  },

  // --- targets ---------------------------------------------------------------

  /** The targets in force on a day (default today): the latest set on or before it. */
  async targetsFor(day: Day = toDay()): Promise<NutritionTargets | undefined> {
    return db.nutritionTargets.where('effectiveFrom').belowOrEqual(day).last()
  },

  /** Every set of targets, newest first. */
  async targetsHistory(): Promise<NutritionTargets[]> {
    return (await db.nutritionTargets.orderBy('effectiveFrom').toArray()).reverse()
  },

  /**
   * Set new targets from a day on (default today). Earlier days keep the
   * targets they had. Setting targets again for the same day replaces them.
   */
  async setTargets(input: NutritionTargetsInput): Promise<NutritionTargets> {
    const effectiveFrom = input.effectiveFrom ?? toDay()
    return db.transaction('rw', db.nutritionTargets, async () => {
      const sameDay = await db.nutritionTargets.where('effectiveFrom').equals(effectiveFrom).first()
      const targets: NutritionTargets = {
        ...input,
        id: sameDay?.id ?? newId(),
        effectiveFrom,
        createdAt: Date.now(),
      }
      await db.nutritionTargets.put(targets)
      return targets
    })
  },

  async removeTargets(id: string): Promise<void> {
    await db.nutritionTargets.delete(id)
  },

  // --- water -----------------------------------------------------------------

  /** Log a drink of water. */
  async addWater(amountMl: number, options: { day?: Day; ts?: Ts } = {}): Promise<WaterEntry> {
    const ts = options.ts ?? Date.now()
    const entry: WaterEntry = { id: newId(), day: options.day ?? toDay(ts), ts, amountMl }
    await db.waterEntries.put(entry)
    return entry
  },

  async removeWater(id: string): Promise<void> {
    await db.waterEntries.delete(id)
  },

  /** Remove the most recent water entry of a day (an undo). Returns it, if there was one. */
  async undoLastWater(day: Day = toDay()): Promise<WaterEntry | undefined> {
    return db.transaction('rw', db.waterEntries, async () => {
      const entries = await db.waterEntries.where('day').equals(day).sortBy('ts')
      const last = entries[entries.length - 1]
      if (last) await db.waterEntries.delete(last.id)
      return last
    })
  },

  /** Water per day over a range, ml. */
  async dailyWater(range: DayRange = {}): Promise<Map<Day, number>> {
    const out = new Map<Day, number>()
    await inDayRange(db.waterEntries, range).each((w) => out.set(w.day, (out.get(w.day) ?? 0) + w.amountMl))
    return out
  },

  // --- supplements -----------------------------------------------------------

  /** All supplements in display order. */
  supplements(): Promise<Supplement[]> {
    return db.supplements.orderBy('order').toArray()
  },

  async createSupplement(input: SupplementInput): Promise<Supplement> {
    return db.transaction('rw', db.supplements, async () => {
      const last = await db.supplements.orderBy('order').last()
      const now = Date.now()
      const supplement: Supplement = {
        timing: 'any',
        active: true,
        order: (last?.order ?? -1) + 1,
        ...input,
        id: newId(),
        createdAt: now,
        updatedAt: now,
      }
      await db.supplements.put(supplement)
      return supplement
    })
  },

  async updateSupplement(id: string, patch: Partial<Omit<Supplement, 'id' | 'createdAt'>>): Promise<Supplement> {
    return db.transaction('rw', db.supplements, async () => {
      const current = await db.supplements.get(id)
      if (!current) throw new RecordNotFoundError('Supplement', id)
      const next: Supplement = { ...current, ...patch, id, updatedAt: Date.now() }
      await db.supplements.put(next)
      return next
    })
  },

  /** Delete a supplement and its log. */
  async removeSupplement(id: string): Promise<void> {
    await db.transaction('rw', db.supplements, db.supplementLogs, async () => {
      await db.supplementLogs.where('supplementId').equals(id).delete()
      await db.supplements.delete(id)
    })
  },

  /** Mark a supplement as taken on a day, or clear the mark. Returns whether it is now taken. */
  async setSupplementTaken(supplementId: string, taken: boolean, day: Day = toDay()): Promise<boolean> {
    return db.transaction('rw', db.supplementLogs, async () => {
      const existing = await db.supplementLogs
        .where('day')
        .equals(day)
        .filter((l) => l.supplementId === supplementId)
        .toArray()
      if (!taken) {
        await db.supplementLogs.bulkDelete(existing.map((l) => l.id))
        return false
      }
      if (existing.length === 0) {
        const log: SupplementLog = { id: newId(), supplementId, day, ts: Date.now() }
        await db.supplementLogs.put(log)
      }
      return true
    })
  },

  /** Doses logged in a day range. */
  supplementLogs(range: DayRange = {}): Promise<SupplementLog[]> {
    return inDayRange(db.supplementLogs, range).toArray()
  },
}
