import { formatWeight, type WeightUnit } from './format'

/** Plates of one size on one side of the bar. The shape `calculatePlates()` in `@/domain/plates` returns. */
export interface BarbellPlates {
  weightKg: number
  /** Plates of this size on one side. */
  count: number
}

export interface BarbellProps {
  /** Plates on one side, heaviest first, as `calculatePlates()` returns them. */
  perSide: readonly BarbellPlates[]
  /** Heaviest plate in the inventory, kg. Sizes are drawn relative to it, so a 10 looks like a 10 whatever else is loaded. */
  maxPlateKg: number
  /** Unit the plates are numbered in. */
  unit: WeightUnit
  /** Draw the bar without sleeves and plates dimmed: a dumbbell handle or machine has no bar to show. */
  noBar?: boolean
  /** Accessible description of the loading. */
  label: string
  className?: string
}

const W = 360
const H = 132
const CY = 60
/** Inner faces of the two collars: where the plates start. */
const LEFT_STOP = 104
const RIGHT_STOP = W - LEFT_STOP
/** Width of a collar, and the gap between it and the first plate. */
const COLLAR = 5
const CLEAR = 1.5
/** Sleeve length available for plates, leaving room for the clip and the sleeve end. */
const SLEEVE = LEFT_STOP - COLLAR - CLEAR - 16
const GAP = 2

interface DrawnPlate {
  key: string
  weightKg: number
  /** Offset of the plate's inner edge from the collar. */
  offset: number
  thickness: number
  height: number
  /** 0 to 1 against the heaviest plate in the inventory. */
  ratio: number
}

function layout(perSide: readonly BarbellPlates[], maxPlateKg: number): { plates: DrawnPlate[]; extent: number } {
  const max = Math.max(maxPlateKg, ...perSide.map((stack) => stack.weightKg), 0.001)
  const raw: Omit<DrawnPlate, 'offset'>[] = []
  for (const stack of perSide) {
    const ratio = Math.min(1, stack.weightKg / max)
    for (let i = 0; i < stack.count; i++) {
      raw.push({ key: `${stack.weightKg}-${i}`, weightKg: stack.weightKg, thickness: 6 + 9 * ratio, height: 34 + 70 * Math.sqrt(ratio), ratio })
    }
  }
  const needed = raw.reduce((sum, plate) => sum + plate.thickness, 0) + GAP * Math.max(0, raw.length - 1)
  // A long stack is squeezed to the sleeve rather than drawn off its end.
  const squeeze = needed > SLEEVE ? (SLEEVE - GAP * Math.max(0, raw.length - 1)) / (needed - GAP * Math.max(0, raw.length - 1)) : 1
  let offset = 0
  const plates = raw.map((plate) => {
    const thickness = Math.max(2.5, plate.thickness * squeeze)
    const drawn = { ...plate, thickness, offset }
    offset += thickness + GAP
    return drawn
  })
  return { plates, extent: Math.max(0, offset - GAP) }
}

/**
 * The loaded bar, drawn end-on to the lifter: shaft, collars, and the plates
 * of each side from the collar outwards, heaviest first. Plate height and
 * thickness follow the weight, and so does the tone: one hue from bright
 * (heaviest) to dim, so the stack reads at a glance. A lime clip closes each
 * side.
 */
export function Barbell({ perSide, maxPlateKg, unit, noBar = false, label, className }: BarbellProps) {
  const { plates, extent } = layout(perSide, maxPlateKg)
  const loaded = plates.length > 0

  const side = (direction: 1 | -1) => {
    // Plates begin just outside the collar.
    const stop = direction === 1 ? RIGHT_STOP + COLLAR + CLEAR : LEFT_STOP - COLLAR - CLEAR
    return (
      <g>
        {plates.map((plate, index) => {
          const x = direction === 1 ? stop + plate.offset : stop - plate.offset - plate.thickness
          const shade = Math.round(20 + 68 * plate.ratio)
          const showLabel = plate.thickness >= 9.5
          const text = formatWeight(plate.weightKg, unit, { unit: false })
          return (
            <g key={plate.key}>
              <rect
                x={x}
                y={CY - plate.height / 2}
                width={plate.thickness}
                height={plate.height}
                rx={Math.min(3, plate.thickness / 2.5)}
                className="origin-center animate-grow-y [transform-box:fill-box]"
                style={{
                  fill: `color-mix(in oklab, var(--color-fg) ${shade}%, var(--color-surface-2))`,
                  stroke: 'rgb(255 255 255 / 0.28)',
                  strokeWidth: 0.75,
                  animationDuration: '360ms',
                  animationDelay: `${index * 28}ms`,
                }}
              />
              {showLabel ? (
                <text
                  x={x + plate.thickness / 2}
                  y={CY}
                  transform={`rotate(-90 ${x + plate.thickness / 2} ${CY})`}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="animate-fade-in font-mono"
                  style={{
                    fontSize: 8.5,
                    fontWeight: 600,
                    letterSpacing: '0.02em',
                    fill: plate.ratio > 0.45 ? 'var(--color-ink)' : 'var(--color-fg)',
                    animationDelay: `${index * 28 + 160}ms`,
                  }}
                >
                  {text}
                </text>
              ) : null}
            </g>
          )
        })}
        {loaded ? (
          <rect
            x={direction === 1 ? stop + extent + GAP : stop - extent - GAP - 4}
            y={CY - 9}
            width={4}
            height={18}
            rx={1.5}
            style={{ fill: 'var(--color-accent)', transition: 'x var(--dur-spring) var(--ease-spring)' }}
          />
        ) : null}
      </g>
    )
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className={className} style={{ width: '100%', height: 'auto', opacity: noBar ? 0.9 : 1 }}>
      {/* Sleeves, thicker than the shaft, out to each end. */}
      <rect x={6} y={CY - 5} width={LEFT_STOP - 6} height={10} rx={2.5} style={{ fill: 'var(--color-surface-4)', stroke: 'var(--color-line-strong)', strokeWidth: 0.75 }} />
      <rect x={RIGHT_STOP} y={CY - 5} width={LEFT_STOP - 6} height={10} rx={2.5} style={{ fill: 'var(--color-surface-4)', stroke: 'var(--color-line-strong)', strokeWidth: 0.75 }} />
      {/* Shaft, with the knurling as a dotted run either side of the centre. */}
      <rect x={LEFT_STOP} y={CY - 2.5} width={RIGHT_STOP - LEFT_STOP} height={5} style={{ fill: noBar ? 'var(--color-surface-4)' : 'var(--color-fg-3)' }} />
      {!noBar ? (
        <>
          <line x1={LEFT_STOP + 14} x2={W / 2 - 16} y1={CY} y2={CY} stroke="var(--color-ground)" strokeWidth={1} strokeDasharray="1 3" />
          <line x1={W / 2 + 16} x2={RIGHT_STOP - 14} y1={CY} y2={CY} stroke="var(--color-ground)" strokeWidth={1} strokeDasharray="1 3" />
        </>
      ) : null}
      {/* Collars. */}
      <rect x={LEFT_STOP - COLLAR} y={CY - 11} width={COLLAR} height={22} rx={1.5} style={{ fill: 'var(--color-fg-3)' }} />
      <rect x={RIGHT_STOP} y={CY - 11} width={COLLAR} height={22} rx={1.5} style={{ fill: 'var(--color-fg-3)' }} />
      {side(-1)}
      {side(1)}
    </svg>
  )
}
