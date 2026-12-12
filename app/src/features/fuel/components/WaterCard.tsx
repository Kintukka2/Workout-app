import { Droplets, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { nutritionRepo } from '@/data/repos'
import type { Day, VolumeUnit, WaterEntry } from '@/data/types'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { formatVolume, unitLabel } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { IconTile } from '@/ui/IconTile'
import { Num } from '@/ui/Num'
import { NumberPad } from '@/ui/NumberPad'
import { SegmentedBar } from '@/ui/SegmentedBar'
import { StatusPill } from '@/ui/StatusPill'
import { laterThan, reportFailure, timeOnDay } from '../lib/entries'
import { waterAmounts, waterToMl, waterValue } from '../lib/units'

export interface WaterCardProps {
  day: Day
  /** Drunk so far on the day, ml. */
  waterMl: number
  /** The day's goal, ml. */
  goalMl: number
  /** The day's drinks, earliest first. Undo takes back the last. */
  drinks: readonly WaterEntry[]
  volumeUnit: VolumeUnit
}

/** Water against the day's goal, with one-tap amounts. Each capsule is about a glass. */
export function WaterCard({ day, waterMl, goalMl, drinks, volumeUnit }: WaterCardProps) {
  const [padOpen, setPadOpen] = useState(false)
  const [custom, setCustom] = useState<number | null>(null)
  const metric = volumeUnit === 'ml'
  const reached = goalMl > 0 && waterMl >= goalMl
  const unit = metric ? 'L' : unitLabel(volumeUnit)
  // About a glass per capsule.
  const capsules = Math.min(16, Math.max(8, Math.round(goalMl / 250)))

  const add = async (ml: number) => {
    if (!(ml > 0)) return
    try {
      // After the day's last drink, so that undo takes this one back even on a day being filled in afterwards.
      const ts = laterThan(timeOnDay(day) ?? Date.now(), drinks[drinks.length - 1]?.ts)
      await nutritionRepo.addWater(ml, { day, ts })
      // Crossing the goal is worth a firmer tap.
      if (waterMl < goalMl && waterMl + ml >= goalMl) haptics.success()
    } catch (error) {
      reportFailure(error)
    }
  }

  const undo = async () => {
    try {
      await nutritionRepo.undoLastWater(day)
    } catch (error) {
      reportFailure(error)
    }
  }

  return (
    <Card padding="md" data-fuel="water">
      <div className="flex items-center gap-3">
        <IconTile tone="cyan">
          <Droplets />
        </IconTile>
        <div className="min-w-0 flex-1">
          <div className="eyebrow">Water</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <Num value={metric ? waterMl / 1000 : waterValue(waterMl, volumeUnit)} maxDecimals={metric ? 2 : 1} className="display text-2xl leading-none text-fg" />
            <span className="unit">{unit}</span>
            <span className="truncate text-sm text-fg-2">of {formatVolume(goalMl, volumeUnit)}</span>
          </div>
        </div>
        {reached ? <StatusPill tone="mint">Goal met</StatusPill> : null}
        {drinks.length > 0 ? (
          <IconButton label="Undo the last drink" size="sm" variant="soft" onClick={() => void undo()}>
            <Undo2 />
          </IconButton>
        ) : null}
      </div>

      <SegmentedBar
        className="mt-4"
        height={22}
        count={capsules}
        legend={false}
        ariaLabel={`${formatVolume(waterMl, volumeUnit)} of ${formatVolume(goalMl, volumeUnit)} water`}
        segments={[
          { label: 'Drunk', value: Math.min(waterMl, goalMl), tone: 'cyan' },
          { label: 'Left', value: Math.max(0, goalMl - waterMl), tone: 'neutral' },
        ]}
      />

      <div className="mt-4 grid grid-cols-4 gap-2">
        {waterAmounts(volumeUnit).map((amount) => (
          <Button key={amount.ml} size="sm" block className="px-1.5" aria-label={`Add ${amount.label} ${unitLabel(volumeUnit)} of water`} onClick={() => void add(amount.ml)}>
            +{amount.label}
            <span className="ml-0.5 font-normal text-fg-2">{metric ? 'ml' : 'oz'}</span>
          </Button>
        ))}
        <Button size="sm" block variant="ghost" className="px-2" onClick={() => setPadOpen(true)}>
          Other
        </Button>
      </div>

      <NumberPad
        open={padOpen}
        onOpenChange={setPadOpen}
        label="Water"
        unit={unitLabel(volumeUnit)}
        value={custom}
        onChange={setCustom}
        step={metric ? 50 : 1}
        decimals={metric ? 0 : 1}
        max={metric ? 5000 : 170}
        hint={`${formatVolume(waterMl, volumeUnit)} so far`}
        onDone={() => {
          if (custom != null && custom > 0) void add(waterToMl(custom, volumeUnit))
          setCustom(null)
        }}
      />
    </Card>
  )
}
