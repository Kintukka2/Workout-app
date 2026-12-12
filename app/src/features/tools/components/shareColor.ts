import { toneVar, type Tone } from '@/ui/tone'

/**
 * The colour of one part of a `ShareRing`, and of its swatch in a legend: the
 * hue mixed into the control surface by the part's strength, 0 to 100.
 */
export function shareColor(tone: Tone, strength: number): string {
  return `color-mix(in oklab, ${toneVar[tone]} ${strength}%, var(--color-surface-3))`
}
