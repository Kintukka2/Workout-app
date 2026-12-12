/**
 * Tones: the accent and the five data hues, plus neutral. A tone always
 * encodes meaning (cyan recovery and water, violet sleep, amber energy and
 * nutrition, coral heart and alerts, mint in range and positive change).
 * Never pick one for decoration.
 */

export type Tone = 'neutral' | 'accent' | 'cyan' | 'violet' | 'amber' | 'coral' | 'mint'

export const TONES: readonly Tone[] = ['neutral', 'accent', 'cyan', 'violet', 'amber', 'coral', 'mint']

/** CSS colour for SVG strokes and fills. */
export const toneVar: Record<Tone, string> = {
  neutral: 'var(--color-fg-2)',
  accent: 'var(--color-accent)',
  cyan: 'var(--color-cyan)',
  violet: 'var(--color-violet)',
  amber: 'var(--color-amber)',
  coral: 'var(--color-coral)',
  mint: 'var(--color-mint)',
}

/** Soft fill behind a tone: chips, icon tiles, bands. */
export const toneTint: Record<Tone, string> = {
  neutral: 'rgb(255 255 255 / 0.07)',
  accent: 'var(--tint-accent)',
  cyan: 'var(--tint-cyan)',
  violet: 'var(--tint-violet)',
  amber: 'var(--tint-amber)',
  coral: 'var(--tint-coral)',
  mint: 'var(--tint-mint)',
}

export const toneText: Record<Tone, string> = {
  neutral: 'text-fg-2',
  accent: 'text-accent',
  cyan: 'text-cyan',
  violet: 'text-violet',
  amber: 'text-amber',
  coral: 'text-coral',
  mint: 'text-mint',
}

export const toneBg: Record<Tone, string> = {
  neutral: 'bg-fg-2',
  accent: 'bg-accent',
  cyan: 'bg-cyan',
  violet: 'bg-violet',
  amber: 'bg-amber',
  coral: 'bg-coral',
  mint: 'bg-mint',
}

/**
 * Fill of a control that is on or selected: a switch that is on, the rule
 * under the active tab, a ticked option. Neutral is off-white, the same as a
 * selected chip or day, because a state is not an accent: lime stays with the
 * primary action. A hue is for a control that sets what the hue encodes.
 * Whatever sits on the fill is `ink`.
 */
export const toneSolid: Record<Tone, string> = {
  neutral: 'var(--color-fg)',
  accent: 'var(--color-accent)',
  cyan: 'var(--color-cyan)',
  violet: 'var(--color-violet)',
  amber: 'var(--color-amber)',
  coral: 'var(--color-coral)',
  mint: 'var(--color-mint)',
}

/**
 * Series order for charts with several series. The order is the colour-vision
 * safeguard: adjacent pairs were checked with the dataviz palette validator
 * (worst adjacent ΔE 19 under protanopia and deuteranopia, 23 with normal
 * vision). Assign in this order and never cycle past the end.
 *
 * Mint is absent on purpose. It sits too close to lime and to cyan to work as
 * a neighbouring series, so it stays a status colour (in range, positive).
 */
export const SERIES_TONES: readonly Tone[] = ['accent', 'violet', 'coral', 'cyan', 'amber']
