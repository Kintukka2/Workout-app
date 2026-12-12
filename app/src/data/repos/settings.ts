import { db } from '../db'
import { completeSettings, defaultEquipment, isDefaultEquipment } from '../defaults'
import type { Settings, SettingsPatch, WeightUnit } from '../types'

const ID = 'settings'

async function read(): Promise<Settings> {
  return completeSettings(await db.settings.get(ID))
}

function merge(current: Settings, patch: SettingsPatch, now: number): Settings {
  return {
    ...current,
    ...patch,
    id: 'settings',
    units: { ...current.units, ...patch.units },
    profile: { ...current.profile, ...patch.profile },
    restTimer: { ...current.restTimer, ...patch.restTimer },
    equipment: { ...current.equipment, ...patch.equipment },
    createdAt: current.createdAt || now,
    updatedAt: now,
  }
}

/**
 * The user's settings and profile: a single row. Reads always return a
 * complete object (defaults fill anything not stored yet).
 */
export const settingsRepo = {
  /** Current settings, complete. */
  get(): Promise<Settings> {
    return read()
  },

  /**
   * Change settings. Groups (`units`, `profile`, `restTimer`, `equipment`) are
   * merged key by key; everything else is replaced. Returns the new settings.
   *
   * Changing `e1rmFormula` makes cached records stale: call
   * `recordsRepo.rebuild()` afterwards.
   */
  async update(patch: SettingsPatch): Promise<Settings> {
    return db.transaction('rw', db.settings, async () => {
      const next = merge(await read(), patch, Date.now())
      await db.settings.put(next)
      return next
    })
  },

  /**
   * Switch between kg and lb. If the bar and plate inventory is still the
   * untouched default for the old unit it is replaced with the default for
   * the new one, so a pound user starts with 45s rather than 20 kg plates.
   */
  async setWeightUnit(unit: WeightUnit): Promise<Settings> {
    return db.transaction('rw', db.settings, async () => {
      const current = await read()
      const patch: SettingsPatch = { units: { weight: unit } }
      if (current.units.weight !== unit && isDefaultEquipment(current.equipment, current.units.weight)) {
        patch.equipment = defaultEquipment(unit)
      }
      const next = merge(current, patch, Date.now())
      await db.settings.put(next)
      return next
    })
  },

  /** Mark the first-run flow as done. */
  async completeOnboarding(): Promise<Settings> {
    return settingsRepo.update({ onboardedAt: Date.now() })
  },

  /** Back to defaults (onboarding included). */
  async reset(): Promise<void> {
    await db.settings.delete(ID)
  },
}
