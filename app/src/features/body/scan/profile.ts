/**
 * A scan report states things the profile also wants: height, sex and age.
 * Where the profile has not been told, a saved scan fills them in, so the
 * strength standards, the energy formulas and the tools work without typing
 * the same facts again. Nothing the owner entered is ever overwritten.
 */
import { settingsRepo } from '@/data/repos'
import type { Profile } from '@/data/types'
import type { ScanDoc } from './model'

/** The profile fields a scan can supply that the profile does not have yet. Pure. */
export function profileFromScan(profile: Profile, scan: Pick<ScanDoc, 'heightCm' | 'ts' | 'report'>, now: number = Date.now()): Partial<Profile> {
  const patch: Partial<Profile> = {}
  if (profile.heightCm === undefined && scan.heightCm !== undefined && scan.heightCm >= 100 && scan.heightCm <= 250) {
    patch.heightCm = scan.heightCm
  }
  const sex = scan.report?.sex
  if (profile.sex === undefined && (sex === 'male' || sex === 'female')) patch.sex = sex
  const age = scan.report?.ageYears
  if (profile.birthYear === undefined && age !== undefined && Number.isFinite(age) && age >= 10 && age <= 100) {
    // The report gives an age on the day of the scan, so the year can be one off.
    patch.birthYear = new Date(scan.ts ?? now).getFullYear() - Math.round(age)
  }
  return patch
}

/**
 * Fill the profile's gaps from the newest of some saved scans. Resolves to
 * the names of the fields that were filled, for a toast.
 */
export async function fillProfileFromScans(scans: readonly Pick<ScanDoc, 'heightCm' | 'ts' | 'report'>[]): Promise<string[]> {
  const newestFirst = [...scans].sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0))
  const { profile } = await settingsRepo.get()
  let working = profile
  const patch: Partial<Profile> = {}
  for (const scan of newestFirst) {
    const next = profileFromScan(working, scan)
    Object.assign(patch, next)
    working = { ...working, ...next }
  }
  const filled = Object.keys(patch)
  if (filled.length === 0) return []
  await settingsRepo.update({ profile: patch })
  const names: Record<string, string> = { heightCm: 'height', sex: 'sex', birthYear: 'year of birth' }
  return filled.map((key) => names[key] ?? key)
}
