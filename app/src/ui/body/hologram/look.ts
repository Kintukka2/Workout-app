/**
 * From data to light: how each region of the hologram is drawn for a given
 * set of segment values, a selection and a tone. Pure numbers, so the mapping
 * can be unit tested and the WebGL code only has to interpolate and upload.
 */
import type { Tone } from '../../tone'
import type { SegmentId } from '../geometry'
import { REGION_COUNT, SEGMENT_IDS } from './figure'

export type RGB = readonly [number, number, number]

/** Colours the hologram draws with, as sRGB fractions. Read from the design tokens at runtime. */
export interface HologramPalette {
  tones: Record<Tone, RGB>
  /** Unlit points: a dim grey-green. */
  unlit: RGB
  /** Hairlines of the ground ring. */
  line: RGB
}

export interface SegmentLight {
  /** Strength, 0 to 1. Default 0.5. */
  intensity?: number
  /** Hue of this segment. Default: the figure's tone. */
  tone?: Tone
}

export interface LookInput {
  segments?: Partial<Record<SegmentId, SegmentLight | undefined>>
  selected?: SegmentId | null
  tone: Tone
}

/** What the shader needs per region, flattened for upload. */
export interface HologramLook {
  /** REGION_COUNT × (r, g, b, brightness). */
  tint: Float32Array
  /** REGION_COUNT × (point size factor, glow). */
  shape: Float32Array
  /** Tone of the figure, for the scan band and the heading mark. */
  accent: RGB
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/** Brightness of an unlit region, and of the head. */
const UNLIT_LEVEL = 0.62
const HEAD_LEVEL = 0.55
/** What a selection does to the regions that are not selected. */
const DIMMED = 0.42

/**
 * The look of every region. A segment with data takes its tone, more of it
 * and brighter, larger and with more glow as `intensity` rises. A selection
 * lifts its segment and dims everything else. The head never takes data.
 */
export function computeLook(input: LookInput, palette: HologramPalette): HologramLook {
  const tint = new Float32Array(REGION_COUNT * 4)
  const shape = new Float32Array(REGION_COUNT * 2)
  const selected = input.selected ?? null

  for (let region = 0; region < REGION_COUNT; region++) {
    const id = region === 0 ? null : SEGMENT_IDS[region - 1]
    const datum = id ? input.segments?.[id] : undefined
    let color: RGB = palette.unlit
    let level = region === 0 ? HEAD_LEVEL : UNLIT_LEVEL
    let size = 1
    let glow = 0

    if (datum) {
      const intensity = clamp01(datum.intensity ?? 0.5)
      const hue = palette.tones[datum.tone ?? input.tone]
      // The same curve as the SVG figure: a fifth of the tone at zero, all of it at one.
      const amount = 0.2 + 0.8 * intensity ** 0.85
      color = [
        palette.unlit[0] + (hue[0] - palette.unlit[0]) * amount,
        palette.unlit[1] + (hue[1] - palette.unlit[1]) * amount,
        palette.unlit[2] + (hue[2] - palette.unlit[2]) * amount,
      ]
      // Brightness is read as a ratio, so it rises by a constant factor: a little over double from zero to one.
      level = UNLIT_LEVEL * 2.2 ** intensity
      size = 1 + 0.45 * intensity
      glow = 0.08 + 0.35 * intensity
    }

    if (selected != null) {
      if (id === selected) {
        level = level * 1.25 + 0.15
        size *= 1.12
        glow = glow + 0.22
      } else {
        level *= DIMMED
        glow *= 0.25
      }
    }

    tint[region * 4] = color[0]
    tint[region * 4 + 1] = color[1]
    tint[region * 4 + 2] = color[2]
    tint[region * 4 + 3] = level
    shape[region * 2] = size
    shape[region * 2 + 1] = glow
  }

  return { tint, shape, accent: palette.tones[input.tone] }
}

/** True when two looks would draw the same picture. */
export function sameLook(a: HologramLook, b: HologramLook): boolean {
  for (let i = 0; i < a.tint.length; i++) if (a.tint[i] !== b.tint[i]) return false
  for (let i = 0; i < a.shape.length; i++) if (a.shape[i] !== b.shape[i]) return false
  return a.accent[0] === b.accent[0] && a.accent[1] === b.accent[1] && a.accent[2] === b.accent[2]
}

/** Parses `#rgb`, `#rrggbb` or `rgb(r g b)` / `rgb(r, g, b)` into sRGB fractions. Returns null for anything else. */
export function parseColor(value: string): RGB | null {
  const text = value.trim()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text)
  if (hex) {
    const digits = hex[1].length === 3 ? hex[1].replace(/./g, '$&$&') : hex[1]
    const n = Number.parseInt(digits, 16)
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(text)
  if (rgb) return [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255]
  return null
}
