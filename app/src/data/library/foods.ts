/**
 * Starter foods: common whole foods with typical nutrient values per 100 g
 * (per 100 ml for liquids), rounded. They are copied into the database once
 * (`foodsRepo.ensureStarter()`), after which the user can edit or delete them
 * like any food they add themselves.
 *
 * Values are averages from standard food-composition tables; brands and
 * preparation vary, so treat them as close estimates.
 */
import type { Food, FoodCategory, FoodServing, Macros } from '../types'

type Row = [
  id: string,
  name: string,
  kcal: number,
  proteinG: number,
  carbsG: number,
  fatG: number,
  extra?: { fiberG?: number; sugarG?: number; servings?: FoodServing[]; liquid?: boolean },
]

const portion = (label: string, grams: number): FoodServing => ({ label, grams })

const ROWS: Record<FoodCategory, Row[]> = {
  protein: [
    ['chicken-breast-cooked', 'Chicken breast, cooked', 165, 31, 0, 3.6, { servings: [portion('1 breast', 150)] }],
    ['chicken-thigh-cooked', 'Chicken thigh, cooked', 209, 26, 0, 10.9, { servings: [portion('1 thigh', 110)] }],
    ['turkey-breast-cooked', 'Turkey breast, cooked', 135, 30, 0, 1],
    ['beef-mince-lean-cooked', 'Beef mince 10% fat, cooked', 217, 26, 0, 12],
    ['beef-sirloin-cooked', 'Beef sirloin steak, cooked', 206, 27, 0, 10, { servings: [portion('1 steak', 200)] }],
    ['pork-loin-cooked', 'Pork loin, cooked', 190, 27, 0, 8.5],
    ['salmon-cooked', 'Salmon, cooked', 206, 22, 0, 12.5, { servings: [portion('1 fillet', 140)] }],
    ['cod-cooked', 'Cod, cooked', 105, 23, 0, 0.9, { servings: [portion('1 fillet', 150)] }],
    ['tuna-canned-water', 'Tuna, canned in water', 116, 26, 0, 1, { servings: [portion('1 can, drained', 120)] }],
    ['prawns-cooked', 'Prawns, cooked', 99, 24, 0.2, 0.3],
    ['egg-whole', 'Egg, whole', 143, 12.6, 0.7, 9.5, { servings: [portion('1 egg', 55)] }],
    ['egg-white', 'Egg white', 52, 10.9, 0.7, 0.2, { servings: [portion('1 white', 33)] }],
    ['tofu-firm', 'Tofu, firm', 144, 17.3, 2.8, 8.7, { fiberG: 2.3 }],
    ['tempeh', 'Tempeh', 192, 20.3, 7.6, 10.8],
    ['whey-protein', 'Whey protein powder', 400, 80, 8, 6, { servings: [portion('1 scoop', 30)] }],
  ],
  dairy: [
    ['milk-semi-skimmed', 'Milk, semi-skimmed', 47, 3.4, 4.8, 1.5, { liquid: true, servings: [portion('1 glass', 250)] }],
    ['milk-skimmed', 'Milk, skimmed', 35, 3.5, 5, 0.1, { liquid: true, servings: [portion('1 glass', 250)] }],
    ['greek-yogurt-low-fat', 'Greek yogurt, low fat', 73, 9.9, 3.9, 1.9, { servings: [portion('1 pot', 170)] }],
    ['skyr', 'Skyr, plain', 63, 11, 4, 0.2, { servings: [portion('1 pot', 170)] }],
    ['cottage-cheese-low-fat', 'Cottage cheese, low fat', 84, 11, 4.3, 2.3, { servings: [portion('1 tub', 200)] }],
    ['cheddar', 'Cheddar cheese', 403, 25, 1.3, 33, { servings: [portion('1 slice', 20)] }],
    ['mozzarella', 'Mozzarella', 280, 22, 2.2, 21],
    ['butter', 'Butter', 717, 0.9, 0.1, 81, { servings: [portion('1 tsp', 5)] }],
  ],
  grains: [
    ['rice-white-cooked', 'White rice, cooked', 130, 2.7, 28.2, 0.3, { fiberG: 0.4, servings: [portion('1 cup', 160)] }],
    ['rice-brown-cooked', 'Brown rice, cooked', 123, 2.7, 25.6, 1, { fiberG: 1.6, servings: [portion('1 cup', 195)] }],
    ['oats-rolled', 'Rolled oats, dry', 379, 13.2, 67.7, 6.5, { fiberG: 10.1, servings: [portion('1 portion', 50)] }],
    ['pasta-cooked', 'Pasta, cooked', 158, 5.8, 30.9, 0.9, { fiberG: 1.8, servings: [portion('1 plate', 200)] }],
    ['bread-whole-wheat', 'Whole-wheat bread', 247, 13, 41, 3.4, { fiberG: 7, servings: [portion('1 slice', 35)] }],
    ['bread-white', 'White bread', 265, 9, 49, 3.2, { fiberG: 2.7, servings: [portion('1 slice', 30)] }],
    ['bread-rye', 'Rye bread', 259, 8.5, 48.3, 3.3, { fiberG: 5.8, servings: [portion('1 slice', 30)] }],
    ['potato-boiled', 'Potato, boiled', 87, 1.9, 20.1, 0.1, { fiberG: 1.8, servings: [portion('1 medium', 150)] }],
    ['sweet-potato-baked', 'Sweet potato, baked', 90, 2, 20.7, 0.2, { fiberG: 3.3, servings: [portion('1 medium', 150)] }],
    ['quinoa-cooked', 'Quinoa, cooked', 120, 4.4, 21.3, 1.9, { fiberG: 2.8 }],
    ['tortilla-wheat', 'Wheat tortilla', 304, 8.2, 50.4, 7.7, { fiberG: 3, servings: [portion('1 tortilla', 60)] }],
    ['rice-cakes', 'Rice cakes', 387, 8.2, 81.5, 2.8, { fiberG: 4.2, servings: [portion('1 cake', 9)] }],
  ],
  fruit: [
    ['banana', 'Banana', 89, 1.1, 22.8, 0.3, { fiberG: 2.6, sugarG: 12.2, servings: [portion('1 medium', 120)] }],
    ['apple', 'Apple', 52, 0.3, 13.8, 0.2, { fiberG: 2.4, sugarG: 10.4, servings: [portion('1 medium', 180)] }],
    ['orange', 'Orange', 47, 0.9, 11.8, 0.1, { fiberG: 2.4, sugarG: 9.4, servings: [portion('1 medium', 140)] }],
    ['blueberries', 'Blueberries', 57, 0.7, 14.5, 0.3, { fiberG: 2.4, sugarG: 10 }],
    ['strawberries', 'Strawberries', 32, 0.7, 7.7, 0.3, { fiberG: 2, sugarG: 4.9 }],
    ['grapes', 'Grapes', 69, 0.7, 18.1, 0.2, { fiberG: 0.9, sugarG: 15.5 }],
    ['avocado', 'Avocado', 160, 2, 8.5, 14.7, { fiberG: 6.7, servings: [portion('half', 70)] }],
  ],
  vegetables: [
    ['broccoli-cooked', 'Broccoli, cooked', 35, 2.4, 7.2, 0.4, { fiberG: 3.3 }],
    ['spinach', 'Spinach', 23, 2.9, 3.6, 0.4, { fiberG: 2.2 }],
    ['carrot', 'Carrot', 41, 0.9, 9.6, 0.2, { fiberG: 2.8, servings: [portion('1 medium', 60)] }],
    ['tomato', 'Tomato', 18, 0.9, 3.9, 0.2, { fiberG: 1.2, servings: [portion('1 medium', 120)] }],
    ['cucumber', 'Cucumber', 15, 0.7, 3.6, 0.1, { fiberG: 0.5 }],
    ['bell-pepper', 'Bell pepper', 31, 1, 6, 0.3, { fiberG: 2.1, servings: [portion('1 medium', 150)] }],
    ['salad-leaves', 'Mixed salad leaves', 17, 1.3, 3.2, 0.2, { fiberG: 1.8 }],
    ['onion', 'Onion', 40, 1.1, 9.3, 0.1, { fiberG: 1.7 }],
    ['mushrooms', 'Mushrooms', 22, 3.1, 3.3, 0.3, { fiberG: 1 }],
    ['green-peas', 'Green peas', 81, 5.4, 14.5, 0.4, { fiberG: 5.7 }],
  ],
  legumes: [
    ['lentils-cooked', 'Lentils, cooked', 116, 9, 20.1, 0.4, { fiberG: 7.9 }],
    ['chickpeas-cooked', 'Chickpeas, cooked', 164, 8.9, 27.4, 2.6, { fiberG: 7.6 }],
    ['black-beans-cooked', 'Black beans, cooked', 132, 8.9, 23.7, 0.5, { fiberG: 8.7 }],
    ['kidney-beans-cooked', 'Kidney beans, cooked', 127, 8.7, 22.8, 0.5, { fiberG: 6.4 }],
  ],
  fats: [
    ['olive-oil', 'Olive oil', 884, 0, 0, 100, { servings: [portion('1 tbsp', 14)] }],
    ['peanut-butter', 'Peanut butter', 588, 25, 20, 50, { fiberG: 6, servings: [portion('1 tbsp', 16)] }],
    ['almonds', 'Almonds', 579, 21.2, 21.6, 49.9, { fiberG: 12.5, servings: [portion('1 handful', 30)] }],
    ['walnuts', 'Walnuts', 654, 15.2, 13.7, 65.2, { fiberG: 6.7, servings: [portion('1 handful', 30)] }],
    ['cashews', 'Cashews', 553, 18.2, 30.2, 43.9, { fiberG: 3.3, servings: [portion('1 handful', 30)] }],
    ['chia-seeds', 'Chia seeds', 486, 16.5, 42.1, 30.7, { fiberG: 34.4, servings: [portion('1 tbsp', 12)] }],
  ],
  snacks: [
    ['dark-chocolate-70', 'Dark chocolate 70%', 598, 7.8, 45.9, 42.6, { fiberG: 10.9, servings: [portion('2 squares', 20)] }],
    ['protein-bar', 'Protein bar', 350, 33, 33, 11, { fiberG: 8, servings: [portion('1 bar', 60)] }],
    ['honey', 'Honey', 304, 0.3, 82.4, 0, { sugarG: 82.1, servings: [portion('1 tsp', 7)] }],
    ['ice-cream-vanilla', 'Vanilla ice cream', 207, 3.5, 23.6, 11, { sugarG: 21.2, servings: [portion('1 scoop', 65)] }],
  ],
  drinks: [
    ['orange-juice', 'Orange juice', 45, 0.7, 10.4, 0.2, { liquid: true, sugarG: 8.4, servings: [portion('1 glass', 250)] }],
    ['oat-drink', 'Oat drink', 46, 1, 6.7, 1.5, { liquid: true, servings: [portion('1 glass', 250)] }],
    ['cola', 'Cola', 42, 0, 10.6, 0, { liquid: true, sugarG: 10.6, servings: [portion('1 can', 330)] }],
    ['beer-lager', 'Lager beer', 43, 0.5, 3.6, 0, { liquid: true, servings: [portion('1 bottle', 330)] }],
  ],
  meals: [
    ['pizza-margherita', 'Pizza margherita', 266, 11, 33, 10, { fiberG: 2.3, servings: [portion('1 slice', 110)] }],
  ],
  supplements: [],
  other: [],
}

/** Id prefix of the starter foods, so they can be told apart from foods the user created. */
export const STARTER_FOOD_PREFIX = 'food-'

/** The starter foods as `Food` records with the given timestamp. */
export function starterFoods(now = 0): Food[] {
  const out: Food[] = []
  for (const [category, rows] of Object.entries(ROWS) as [FoodCategory, Row[]][]) {
    for (const [id, name, kcal, proteinG, carbsG, fatG, extra] of rows) {
      const per100: Macros = { kcal, proteinG, carbsG, fatG }
      if (extra?.fiberG !== undefined) per100.fiberG = extra.fiberG
      if (extra?.sugarG !== undefined) per100.sugarG = extra.sugarG
      const food: Food = {
        id: `${STARTER_FOOD_PREFIX}${id}`,
        name,
        category,
        per100,
        servings: extra?.servings ?? [],
        createdAt: now,
        updatedAt: now,
      }
      if (extra?.liquid) food.liquid = true
      out.push(food)
    }
  }
  return out
}
