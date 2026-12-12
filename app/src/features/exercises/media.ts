/**
 * Exercise media. The library ships stills only: a 160px thumbnail and one or
 * two 320px frames (start and end position), drawn on a pale blue ground.
 *
 * On a black interface a pale tile is the loudest thing on screen, so the
 * stills are shown as negatives: greyscale, inverted, with the contrast lifted
 * until the ground is true black. The figure becomes a light schematic that
 * sits in the HUD like the body map does. (The source licence allows
 * recolouring for in-app use; the files themselves are untouched.)
 */
import type { Exercise } from '@/data/types'

/** CSS `filter` that turns a library still into a schematic on black. */
export const SCHEMATIC_FILTER = 'grayscale(1) invert(1) contrast(1.22) brightness(1.06)'

/** The frames to show for an exercise, start position first. Empty when it has no media. */
export function exerciseFrames(exercise: Pick<Exercise, 'media'> | undefined): string[] {
  const media = exercise?.media
  if (!media) return []
  if (media.frames && media.frames.length > 0) return media.frames.slice(0, 2)
  return media.thumb ? [media.thumb] : []
}

/** The small still for lists, or `undefined` when the exercise has no media. */
export function exerciseThumbSrc(exercise: Pick<Exercise, 'media'> | undefined): string | undefined {
  return exercise?.media?.thumb ?? exercise?.media?.frames?.[0]
}
