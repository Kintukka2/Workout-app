import { useState } from 'react'
import type { MuscleId } from '@/data/types/taxonomy'
import { BodyHologram, BodyMap, BodySegments, type HologramBuild, type HologramSegment, type MuscleIntensity, type SegmentId } from '@/ui/body'
import { Card } from '@/ui/Card'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Slider } from '@/ui/Slider'
import type { Tone } from '@/ui/tone'
import { Demo, KitSection } from './parts'

// Synthetic: share of a week's sets per muscle after a push-heavy block.
const TRAINED: MuscleIntensity = {
  chest: 1,
  front_delts: 0.8,
  side_delts: 0.55,
  triceps: 0.7,
  abs: 0.3,
  lats: 0.6,
  upper_back: 0.45,
  traps: 0.25,
  rear_delts: 0.35,
  biceps: 0.5,
  forearms: 0.2,
  quads: 0.4,
  glutes: 0.35,
  hamstrings: 0.3,
  calves: 0.15,
  lower_back: 0.2,
}

const SORE: MuscleIntensity = { quads: 0.9, glutes: 0.7, hamstrings: 0.55, adductors: 0.35, lower_back: 0.3, calves: 0.2 }

type Mode = 'trained' | 'sore'

// Synthetic segmental lean mass, the same figures as the SVG specimen above it.
const LEAN: Partial<Record<SegmentId, HologramSegment>> = {
  right_arm: { value: '3.84 kg', detail: '108% of typical', intensity: 0.75 },
  left_arm: { value: '3.71 kg', detail: '104%', intensity: 0.65 },
  torso: { value: '29.6 kg', detail: '103% of typical', intensity: 0.6 },
  right_leg: { value: '10.4 kg', detail: '99%', intensity: 0.5 },
  left_leg: { value: '10.1 kg', detail: '96%', intensity: 0.42, tone: 'amber' },
}

// Intensities only: the figure stands alone, with no labels beside it.
const GLOW: Partial<Record<SegmentId, HologramSegment>> = {
  right_arm: { intensity: 0.55 },
  left_arm: { intensity: 0.5 },
  torso: { intensity: 0.9 },
  right_leg: { intensity: 0.7 },
  left_leg: { intensity: 0.65 },
}

const HOLOGRAM_TONES: Tone[] = ['accent', 'amber', 'cyan', 'mint', 'coral']

const BUILD_PARTS: { key: keyof HologramBuild; label: string }[] = [
  { key: 'shoulders', label: 'Shoulders' },
  { key: 'waist', label: 'Waist' },
  { key: 'limbs', label: 'Limbs' },
]

export function Body() {
  const [mode, setMode] = useState<Mode>('trained')
  const [muscle, setMuscle] = useState<MuscleId | null>('chest')
  const [segment, setSegment] = useState<SegmentId | null>(null)
  const [scanned, setScanned] = useState<SegmentId | null>(null)
  const [tone, setTone] = useState<Tone>('accent')
  const [build, setBuild] = useState<Required<HologramBuild>>({ shoulders: 1, waist: 1, limbs: 1 })

  return (
    <>
      <KitSection id="body" title="Body" note="Every muscle of the taxonomy is addressable. Intensity runs from surface to lime, with a glow under the strongest.">
        <Demo label="BodyMap · selectable">
          <Card padding="lg">
            <div className="mb-4 flex items-center justify-between">
              <span className="eyebrow">{mode === 'trained' ? 'Sets · 7D' : 'Soreness'}</span>
              <SegmentedControl
                label="Layer"
                size="sm"
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'trained', label: 'Trained' },
                  { value: 'sore', label: 'Sore' },
                ]}
              />
            </div>
            <BodyMap
              label={mode === 'trained' ? 'Muscles trained this week' : 'Sore muscles'}
              intensity={mode === 'trained' ? TRAINED : SORE}
              tone={mode === 'trained' ? 'accent' : 'coral'}
              selected={muscle}
              onSelect={setMuscle}
              height={300}
            />
          </Card>
        </Demo>

        <Demo label="BodyMap · single view, read-only">
          <div className="grid grid-cols-2 gap-3">
            <Card className="flex justify-center">
              <BodyMap label="Chest and triceps" view="front" height={200} intensity={{ chest: 1, triceps: 0.6, front_delts: 0.6 }} />
            </Card>
            <Card className="flex justify-center">
              <BodyMap label="Back and biceps" view="back" height={200} intensity={{ lats: 1, upper_back: 0.8, traps: 0.5, rear_delts: 0.5 }} />
            </Card>
          </div>
        </Demo>

        <Demo label="BodySegments">
          <Card padding="lg">
            <div className="eyebrow mb-2">Lean mass by segment</div>
            <BodySegments
              label="Lean mass by segment"
              selected={segment}
              onSelect={setSegment}
              segments={{
                right_arm: { value: '3.84 kg', detail: '108% of typical', intensity: 0.75 },
                left_arm: { value: '3.71 kg', detail: '104%', intensity: 0.65 },
                torso: { value: '29.6 kg', detail: '103% of typical', intensity: 0.6 },
                right_leg: { value: '10.4 kg', detail: '99%', intensity: 0.5 },
                left_leg: { value: '10.1 kg', detail: '96%', intensity: 0.42, tone: 'amber' },
              }}
            />
          </Card>
        </Demo>
      </KitSection>

      <KitSection
        id="hologram"
        title="Hologram"
        note="The segment figure in three dimensions: a cloud of points that turns under a finger. WebGL, loaded on demand; the SVG figure stands in until it is drawn and where WebGL is missing."
      >
        <Demo label="BodyHologram · values beside the figure. Drag to turn, tap a segment">
          <Card padding="lg" data-kit="hologram-segments">
            <div className="eyebrow mb-2">Lean mass by segment</div>
            <BodyHologram label="Lean mass by segment" segments={LEAN} selected={scanned} onSelect={setScanned} height={340} />
          </Card>
        </Demo>

        <Demo label="BodyHologram · figure alone, tone and build">
          <div data-kit="hologram-figure">
            <BodyHologram label="Training load by segment" segments={GLOW} tone={tone} build={build} height={380} />
          </div>
          <SegmentedControl
            label="Tone"
            size="sm"
            block
            value={tone}
            onChange={setTone}
            options={HOLOGRAM_TONES.map((value) => ({ value, label: value === 'accent' ? 'Lime' : value[0].toUpperCase() + value.slice(1) }))}
          />
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1">
            {BUILD_PARTS.map(({ key, label }) => (
              <div key={key} className="col-span-3 grid grid-cols-subgrid items-center">
                <span className="tick">{label}</span>
                <Slider
                  label={`${label} build`}
                  min={0.85}
                  max={1.15}
                  step={0.05}
                  value={build[key]}
                  onChange={(value) => setBuild((current) => ({ ...current, [key]: value }))}
                  formatValue={(value) => `${Math.round(value * 100)}%`}
                />
                <span className="unit w-9 text-right text-fg-2">{Math.round(build[key] * 100)}%</span>
              </div>
            ))}
          </div>
        </Demo>

        <Demo label="BodyHologram · read-only, side by side">
          <div className="grid grid-cols-2 gap-3" data-kit="hologram-pair">
            <Card padding="sm">
              <div className="tick px-1 pt-1">Before</div>
              <BodyHologram
                label="Body fat by segment, first scan"
                tone="coral"
                height={220}
                interactive={false}
                segments={{
                  torso: { intensity: 0.9 },
                  right_leg: { intensity: 0.55 },
                  left_leg: { intensity: 0.55 },
                  right_arm: { intensity: 0.3 },
                  left_arm: { intensity: 0.3 },
                }}
              />
            </Card>
            <Card padding="sm">
              <div className="tick px-1 pt-1">Now</div>
              <BodyHologram
                label="Body fat by segment, latest scan"
                tone="mint"
                height={220}
                interactive={false}
                build={{ waist: 0.9 }}
                segments={{
                  torso: { intensity: 0.45 },
                  right_leg: { intensity: 0.35 },
                  left_leg: { intensity: 0.35 },
                  right_arm: { intensity: 0.2 },
                  left_arm: { intensity: 0.2 },
                }}
              />
            </Card>
          </div>
        </Demo>
      </KitSection>
    </>
  )
}
