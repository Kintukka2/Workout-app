/**
 * Default settings. `settingsRepo.get()` and `useSettings()` always return a
 * complete `Settings` object: whatever is stored, with anything missing filled
 * in from here. New settings can therefore be added without a migration.
 */
import { defaultBars, defaultPlates } from '@/domain/plates'
import { DEFAULT_PROGRESSION } from '@/domain/progression'
import type { EquipmentPrefs, Settings, WeightUnit } from './types'

/** A typical gym's bars and plates in the given unit (stored in kg). */
export function defaultEquipment(unit: WeightUnit = 'kg'): EquipmentPrefs {
  const bars = defaultBars(unit)
  return {
    bars,
    defaultBarId: (bars[0] as { id: string }).id,
    plates: defaultPlates(unit),
    incrementsKg: {},
  }
}

/** Settings for a brand-new install. Metric units, Monday weeks. */
export function defaultSettings(now = 0): Settings {
  return {
    id: 'settings',
    units: { weight: 'kg', length: 'cm', distance: 'km', energy: 'kcal', volume: 'ml' },
    profile: { goals: [], trainingDaysPerWeek: 3 },
    restTimer: { autoStart: true, defaultSec: 120, warmupSec: 60, stepSec: 15, vibrate: true, sound: true },
    equipment: defaultEquipment('kg'),
    haptics: true,
    sound: true,
    weekStartsOn: 1,
    keepAwake: true,
    e1rmFormula: 'epley',
    defaultProgression: DEFAULT_PROGRESSION,
    createdAt: now,
    updatedAt: now,
  }
}

/** The defaults as a constant, for places that need a value before the database has answered. */
export const DEFAULT_SETTINGS: Settings = defaultSettings(0)

/** Fill anything missing in a stored settings row from the defaults. */
export function completeSettings(stored: Partial<Settings> | undefined): Settings {
  const base = DEFAULT_SETTINGS
  if (!stored) return base
  return {
    ...base,
    ...stored,
    id: 'settings',
    units: { ...base.units, ...stored.units },
    profile: { ...base.profile, ...stored.profile },
    restTimer: { ...base.restTimer, ...stored.restTimer },
    equipment: { ...base.equipment, ...stored.equipment },
    defaultProgression: stored.defaultProgression ?? base.defaultProgression,
  }
}

/** True when the equipment is exactly the default set for a unit, i.e. the user has not customised it. */
export function isDefaultEquipment(equipment: EquipmentPrefs, unit: WeightUnit): boolean {
  return JSON.stringify(equipment) === JSON.stringify(defaultEquipment(unit))
}
