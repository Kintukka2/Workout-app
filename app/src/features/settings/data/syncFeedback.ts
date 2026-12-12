import { settingsRepo } from '@/data/repos'
import { haptics } from '@/ui/haptics'
import { sound } from '@/ui/sound'
import { reducedMotionOf } from '../preferences'
import { applyReducedMotion } from '../startup'

/**
 * Bring the haptics, sound and reduce-motion switches in line with the stored
 * settings. Called after anything that replaces the settings row wholesale (a
 * restore, demo data, erasing everything), so the change is felt at once even
 * if the shell's start-up hook is not mounted.
 */
export async function syncFeedbackFromSettings(): Promise<void> {
  const settings = await settingsRepo.get()
  haptics.setEnabled(settings.haptics)
  sound.setEnabled(settings.sound)
  applyReducedMotion(reducedMotionOf(settings))
}
