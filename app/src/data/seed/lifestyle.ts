/**
 * Demo check-ins, nutrition, water, supplements, cardio and goals.
 */
import { addDays, dayAt, weekday } from '@/domain/dates'
import { macrosForAmount } from '@/domain/nutrition'
import { round } from '@/domain/units'
import { starterFoods } from '../library/foods'
import type {
  CardioSession,
  DailyCheckin,
  Day,
  Food,
  Goal,
  MealEntry,
  MealSlot,
  NutritionTargets,
  Rating,
  Supplement,
  SupplementLog,
  Ts,
  WaterEntry,
} from '../types'
import { leanOn, weightOn } from './body'
import type { Rng } from './rng'

export interface LifestyleSeed {
  checkins: DailyCheckin[]
  foods: Food[]
  mealEntries: MealEntry[]
  nutritionTargets: NutritionTargets[]
  waterEntries: WaterEntry[]
  supplements: Supplement[]
  supplementLogs: SupplementLog[]
  cardioSessions: CardioSession[]
  goals: Goal[]
}

const rating = (value: number): Rating => Math.min(5, Math.max(1, Math.round(value))) as Rating

type Item = [foodId: string, grams: number]
const f = (id: string): string => `food-${id}`

const BREAKFASTS: Item[][] = [
  [[f('oats-rolled'), 70], [f('milk-semi-skimmed'), 250], [f('banana'), 120], [f('whey-protein'), 30]],
  [[f('egg-whole'), 165], [f('bread-whole-wheat'), 70], [f('butter'), 10], [f('orange-juice'), 250]],
  [[f('skyr'), 300], [f('blueberries'), 100], [f('oats-rolled'), 40], [f('almonds'), 20]],
]
const LUNCHES: Item[][] = [
  [[f('chicken-breast-cooked'), 180], [f('rice-white-cooked'), 250], [f('broccoli-cooked'), 150], [f('olive-oil'), 10]],
  [[f('salmon-cooked'), 150], [f('potato-boiled'), 300], [f('salad-leaves'), 80], [f('olive-oil'), 10]],
  [[f('beef-mince-lean-cooked'), 150], [f('pasta-cooked'), 280], [f('tomato'), 120], [f('cheddar'), 20]],
  [[f('tuna-canned-water'), 120], [f('bread-rye'), 90], [f('cottage-cheese-low-fat'), 150], [f('cucumber'), 100]],
]
const DINNERS: Item[][] = [
  [[f('chicken-thigh-cooked'), 200], [f('sweet-potato-baked'), 300], [f('green-peas'), 100]],
  [[f('beef-sirloin-cooked'), 200], [f('rice-white-cooked'), 220], [f('bell-pepper'), 150], [f('olive-oil'), 10]],
  [[f('tofu-firm'), 200], [f('quinoa-cooked'), 200], [f('spinach'), 80], [f('avocado'), 70]],
  [[f('cod-cooked'), 200], [f('potato-boiled'), 350], [f('carrot'), 120], [f('butter'), 10]],
]
const TREAT: Item[] = [[f('pizza-margherita'), 330]]
const SNACKS: Item[][] = [
  [[f('protein-bar'), 60]],
  [[f('apple'), 180], [f('peanut-butter'), 32]],
  [[f('greek-yogurt-low-fat'), 170], [f('honey'), 14]],
  [[f('rice-cakes'), 27], [f('peanut-butter'), 16]],
  [[f('dark-chocolate-70'), 20]],
  [[f('banana'), 120]],
  [[f('whey-protein'), 30], [f('milk-semi-skimmed'), 250]],
  [[f('cashews'), 30]],
]

/** Build everything that is logged day by day outside the gym. */
export function buildLifestyle(options: {
  rng: Rng
  id: () => string
  start: Day
  days: number
  now: Ts
  legDays: ReadonlySet<Day>
  trainingDays: ReadonlySet<Day>
}): LifestyleSeed {
  const { rng, id, start, days, now, legDays, trainingDays } = options
  const startTs = dayAt(start, 9)

  // --- check-ins ---------------------------------------------------------------
  const checkins: DailyCheckin[] = []
  for (let i = 0; i < days; i++) {
    const day = addDays(start, i)
    const ts = dayAt(day, 7, 30)
    const progress = i / Math.max(1, days - 1)
    const week = Math.floor(i / 7)
    const dow = weekday(day)
    const yesterday = addDays(day, -1)
    const sleep = Math.min(9.3, Math.max(4.8, rng.normal(7.3 + (dow === 0 || dow === 6 ? 0.45 : 0), 0.75)))
    const roughWeek = week === 22 || week === 23
    const stress = 2.1 + (roughWeek ? 1.6 : 0) + rng.normal(0, 0.8)
    const shortSleep = sleep < 6.3
    const hardYesterday = legDays.has(yesterday) ? 1 : trainingDays.has(yesterday) ? 0.4 : 0
    const values = {
      sleepHours: Math.round(sleep * 4) / 4,
      sleepQuality: rating(3 + (sleep - 7) * 0.9 - (roughWeek ? 0.5 : 0) + rng.normal(0, 0.6)),
      energy: rating(3.1 + (sleep - 7) * 0.7 + rng.normal(0, 0.7)),
      soreness: rating(1.5 + hardYesterday * 1.7 + rng.normal(0, 0.6)),
      stress: rating(stress),
      mood: rating(3.6 + (sleep - 7) * 0.4 - (stress - 2) * 0.4 + rng.normal(0, 0.6)),
      restingHr: Math.round(56.5 - 3.2 * progress + (shortSleep ? 3 : 0) + rng.normal(0, 1.6)),
      hrvMs: Math.round(57 + 9 * progress - (shortSleep ? 9 : 0) - hardYesterday * 4 + rng.normal(0, 6)),
      steps: Math.max(2500, Math.round((rng.normal(8200, 2200) + (trainingDays.has(day) ? 1500 : 0)) / 10) * 10),
    }
    const logged = rng.chance(0.88)
    const sleepOnly = rng.chance(0.1)
    if (!logged || ts > now) continue
    const checkin: DailyCheckin = sleepOnly
      ? { day, sleepHours: values.sleepHours, sleepQuality: values.sleepQuality, createdAt: ts, updatedAt: ts }
      : { day, ...values, createdAt: ts, updatedAt: ts }
    if (roughWeek && rng.chance(0.3)) checkin.note = 'Deadline week at work.'
    checkins.push(checkin)
  }

  // --- nutrition -----------------------------------------------------------------
  const foods = starterFoods(startTs)
  const foodById = new Map(foods.map((food) => [food.id, food]))
  const phases: (Omit<NutritionTargets, 'id' | 'effectiveFrom' | 'createdAt'> & { from: number })[] = [
    { from: 0, kcal: 2350, proteinG: 185, carbsG: 235, fatG: 75, fiberG: 33, waterMl: 3000, goal: 'cut', tdeeKcal: 2850, note: 'Cut: about 500 kcal under maintenance.' },
    { from: 91, kcal: 2750, proteinG: 175, carbsG: 330, fatG: 80, fiberG: 38, waterMl: 3000, goal: 'maintain', tdeeKcal: 2800 },
    { from: 180, kcal: 2950, proteinG: 175, carbsG: 375, fatG: 85, fiberG: 41, waterMl: 3200, goal: 'lean_bulk', tdeeKcal: 2750, note: 'Slow gain: about 200 kcal over maintenance.' },
  ]
  const nutritionTargets: NutritionTargets[] = phases
    .filter((p) => p.from < days && dayAt(addDays(start, p.from), 0) <= now)
    .map(({ from, ...targets }) => ({ ...targets, id: id(), effectiveFrom: addDays(start, from), createdAt: dayAt(addDays(start, from), 9) }))

  const mealEntries: MealEntry[] = []
  const used = new Map<string, { count: number; last: Ts }>()
  const addMeal = (day: Day, meal: MealSlot, ts: Ts, items: readonly Item[], factor: number): void => {
    items.forEach(([foodId, grams], n) => {
      const food = foodById.get(foodId)
      if (!food) return
      const amountG = Math.max(5, Math.round((grams * factor) / 5) * 5)
      const at = ts + n * 20_000
      mealEntries.push({
        id: id(),
        day,
        ts: at,
        meal,
        foodId,
        name: food.name,
        amountG,
        macros: macrosForAmount(food.per100, amountG),
        createdAt: at,
        updatedAt: at,
      })
      const usage = used.get(foodId)
      if (usage) {
        usage.count += 1
        usage.last = Math.max(usage.last, at)
      } else {
        used.set(foodId, { count: 1, last: at })
      }
    })
  }
  const kcalOf = (items: readonly Item[]): number =>
    items.reduce((sum, [foodId, grams]) => sum + ((foodById.get(foodId)?.per100.kcal ?? 0) * grams) / 100, 0)

  const waterEntries: WaterEntry[] = []
  for (let i = 0; i < days; i++) {
    const day = addDays(start, i)
    const dow = weekday(day)
    const phase = [...phases].reverse().find((p) => i >= p.from) ?? (phases[0] as (typeof phases)[number])
    const breakfast = rng.pick(BREAKFASTS)
    const lunch = rng.pick(LUNCHES)
    const dinner = (dow === 5 || dow === 6) && rng.chance(0.35) ? TREAT : rng.pick(DINNERS)
    const snacks = [rng.pick(SNACKS), rng.pick(SNACKS)]
    const target = phase.kcal * rng.normal(1, 0.06) * (dow === 6 ? 1.06 : 1)
    const base = kcalOf(breakfast) + kcalOf(lunch) + kcalOf(dinner) + kcalOf(snacks[0] as Item[]) + kcalOf(snacks[1] as Item[])
    const factor = Math.min(1.4, Math.max(0.7, target / base))
    const logged = rng.chance(0.9)
    const partial = rng.chance(0.08)
    const drinks = rng.int(4, 7)
    const sizes = Array.from({ length: drinks }, () => rng.pick([250, 330, 500, 500]))
    const waterLogged = rng.chance(0.85)

    if (logged && dayAt(day, 21, 30) <= now) {
      addMeal(day, 'breakfast', dayAt(day, 7, 40), breakfast, factor)
      addMeal(day, 'lunch', dayAt(day, 12, 20), lunch, factor)
      if (!partial) {
        addMeal(day, 'snack', dayAt(day, 15, 30), snacks[0] as Item[], factor)
        addMeal(day, 'dinner', dayAt(day, 19, 10), dinner, factor)
        addMeal(day, 'snack', dayAt(day, 21, 0), snacks[1] as Item[], factor)
      }
    }
    if (waterLogged) {
      sizes.forEach((amountMl, n) => {
        const ts = dayAt(day, 8 + Math.floor((n * 13) / drinks), (n * 17) % 60)
        if (ts <= now) waterEntries.push({ id: id(), day, ts, amountMl })
      })
    }
  }
  for (const food of foods) {
    const usage = used.get(food.id)
    if (usage) {
      food.useCount = usage.count
      food.lastUsedAt = usage.last
    }
  }
  const favourites = ['chicken-breast-cooked', 'oats-rolled', 'skyr', 'whey-protein']
  for (const key of favourites) {
    const food = foodById.get(f(key))
    if (food) food.favorite = true
  }

  // --- supplements ---------------------------------------------------------------
  const specs: [name: string, amount: number, unit: string, timing: Supplement['timing'], adherence: number][] = [
    ['Creatine monohydrate', 5, 'g', 'any', 0.92],
    ['Vitamin D3', 50, 'mcg', 'morning', 0.8],
    ['Omega-3', 2, 'capsule', 'with_meal', 0.72],
    ['Magnesium glycinate', 300, 'mg', 'evening', 0.6],
  ]
  const supplements: Supplement[] = specs.map(([name, doseAmount, doseUnit, timing], order) => ({
    id: id(),
    name,
    doseAmount,
    doseUnit,
    timing,
    active: true,
    order,
    createdAt: startTs,
    updatedAt: startTs,
  }))
  const supplementLogs: SupplementLog[] = []
  for (let i = 0; i < days; i++) {
    const day = addDays(start, i)
    supplements.forEach((supplement, n) => {
      const taken = rng.chance((specs[n] as (typeof specs)[number])[4])
      const hour = supplement.timing === 'evening' ? 21 : supplement.timing === 'morning' ? 7 : 12
      const ts = dayAt(day, hour, 45)
      if (taken && ts <= now) supplementLogs.push({ id: id(), supplementId: supplement.id, day, ts })
    })
  }

  // --- cardio --------------------------------------------------------------------
  const cardioSessions: CardioSession[] = []
  for (let i = 0; i < days; i++) {
    const day = addDays(start, i)
    const dow = weekday(day)
    const progress = i / Math.max(1, days - 1)
    if (dow === 6) {
      const run = rng.chance(0.7)
      const km = rng.range(4, 7.5)
      const pace = (325 - 22 * progress) * rng.normal(1, 0.03)
      const startedAt = dayAt(day, 9, rng.int(0, 50))
      if (run && startedAt + km * pace * 1000 <= now) {
        cardioSessions.push({
          id: id(),
          day,
          startedAt,
          activity: 'run',
          durationSec: Math.round(km * pace),
          distanceM: Math.round(km * 100) * 10,
          avgHr: Math.round(rng.normal(151, 4)),
          maxHr: Math.round(rng.normal(173, 4)),
          kcal: Math.round(weightOn(i) * km * 0.98),
          elevationGainM: rng.int(15, 90),
          rpe: rng.int(5, 8),
          createdAt: startedAt,
          updatedAt: startedAt,
        })
      }
    } else if (dow === 0) {
      const walk = rng.chance(0.2)
      const minutes = rng.int(50, 130)
      const startedAt = dayAt(day, 11, rng.int(0, 59))
      if (walk && startedAt + minutes * 60_000 <= now) {
        const hike = rng.chance(0.4)
        cardioSessions.push({
          id: id(),
          day,
          startedAt,
          activity: hike ? 'hike' : 'walk',
          durationSec: minutes * 60,
          distanceM: Math.round(minutes * rng.range(75, 92)),
          avgHr: Math.round(rng.normal(104, 6)),
          kcal: Math.round(minutes * 5.2),
          ...(hike ? { elevationGainM: rng.int(120, 420) } : {}),
          createdAt: startedAt,
          updatedAt: startedAt,
        })
      }
    }
  }

  // --- goals ---------------------------------------------------------------------
  const goalBase = { startDay: start, createdAt: startTs, updatedAt: startTs }
  const startFatPct = round(((weightOn(0) - leanOn(0)) / weightOn(0)) * 100, 1)
  const goals: Goal[] = [
    { ...goalBase, id: id(), kind: 'lift', title: 'Bench press 115 kg', exerciseId: 'barbell-bench-press', startValue: 96, targetValue: 115, targetDay: addDays(start, 365) },
    { ...goalBase, id: id(), kind: 'body_fat', title: 'Body fat under 15%', startValue: startFatPct, targetValue: 15 },
    { ...goalBase, id: id(), kind: 'lean_mass', title: 'Lean mass 71 kg', startValue: round(leanOn(0), 1), targetValue: 71 },
    { ...goalBase, id: id(), kind: 'frequency', title: 'Train four times a week', targetValue: 4 },
    { ...goalBase, id: id(), kind: 'custom', title: 'Run 10 km without stopping', targetValue: 10, currentValue: 7.5, unit: 'km' },
  ]

  return { checkins, foods, mealEntries, nutritionTargets, waterEntries, supplements, supplementLogs, cardioSessions, goals }
}
