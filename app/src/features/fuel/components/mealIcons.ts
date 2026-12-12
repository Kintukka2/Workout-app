import { Apple, Coffee, Sandwich, Utensils, type LucideIcon } from 'lucide-react'
import type { MealSlot } from '@/data/types'

/** The icon of each meal, wherever a meal is named with one. */
export const MEAL_ICONS: Record<MealSlot, LucideIcon> = {
  breakfast: Coffee,
  lunch: Sandwich,
  dinner: Utensils,
  snack: Apple,
}
