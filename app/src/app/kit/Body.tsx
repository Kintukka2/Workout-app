import { useState } from 'react'
import type { MuscleId } from '@/data/types/taxonomy'
import { BodyMap, BodySegments, type MuscleIntensity, type SegmentId } from '@/ui/body'
import { Card } from '@/ui/Card'
import { SegmentedControl } from '@/ui/SegmentedControl'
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

export function Body() {
  const [mode, setMode] = useState<Mode>('trained')
  const [muscle, setMuscle] = useState<MuscleId | null>('chest')
  const [segment, setSegment] = useState<SegmentId | null>(null)

  return (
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
  )
}
