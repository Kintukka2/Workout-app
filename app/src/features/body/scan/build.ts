/**
 * The build of the holographic figure, from a scan: broader shoulders and
 * fuller limbs with more lean mass for the height, a wider waist with more
 * body fat. The factors are small on purpose. The figure is a likeness of
 * proportion, not a measurement.
 */
import type { BodyScan } from '@/data/types'
import type { HologramBuild } from '@/ui/body'

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

/** Fat-free mass index: lean mass over height squared, kg/m2. */
function ffmi(leanKg: number | undefined, heightCm: number | undefined): number | undefined {
  if (!leanKg || !heightCm || heightCm < 100) return undefined
  return leanKg / (heightCm / 100) ** 2
}

/**
 * @param scan the scan the figure stands for
 * @param heightCm the profile's height, used when the scan has none
 */
export function hologramBuild(scan: Pick<BodyScan, 'leanBodyMassKg' | 'bodyFatPct' | 'heightCm'>, heightCm?: number): HologramBuild {
  const index = ffmi(scan.leanBodyMassKg, scan.heightCm ?? heightCm)
  const build: HologramBuild = {}
  if (index !== undefined) {
    // 20 kg/m2 is the middle of the adult range; each point moves the frame by a couple of percent.
    build.shoulders = clamp(1 + (index - 20) * 0.025, 0.9, 1.12)
    build.limbs = clamp(1 + (index - 20) * 0.02, 0.92, 1.1)
  }
  if (scan.bodyFatPct !== undefined && scan.bodyFatPct > 0) {
    // About 18% draws the standard waist.
    build.waist = clamp(1 + (scan.bodyFatPct - 18) * 0.012, 0.88, 1.16)
  }
  return build
}
