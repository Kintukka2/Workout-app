import { Target } from 'lucide-react'
import { Link } from 'react-router'
import type { EnergyUnit, Macros } from '@/data/types'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { formatEnergy, formatNumber } from '@/ui/format'
import { Num } from '@/ui/Num'
import { ProgressBar } from '@/ui/ProgressBar'
import { Ring } from '@/ui/Ring'
import { StatusPill } from '@/ui/StatusPill'
import type { DayTargets } from '../lib/plan'
import { energyLabel, energyValue } from '../lib/units'

export interface EnergyCardProps {
  totals: Macros
  /** The day's targets; `null` when none were ever set. */
  targets: DayTargets | null
  energyUnit: EnergyUnit
}

/**
 * The day at a glance: energy as a ring against the target with what is
 * left, then protein, carbohydrate, fat and fibre as meters against theirs.
 */
export function EnergyCard({ totals, targets, energyUnit }: EnergyCardProps) {
  const unit = energyLabel(energyUnit)
  const eaten = energyValue(totals.kcal, energyUnit)
  const target = targets ? energyValue(targets.kcal, energyUnit) : null
  const left = target == null ? null : target - eaten
  const centre = left == null ? eaten : Math.abs(left)

  const macros = [
    { id: 'protein', label: 'Protein', value: totals.proteinG, target: targets?.proteinG },
    { id: 'carbs', label: 'Carbs', value: totals.carbsG, target: targets?.carbsG },
    { id: 'fat', label: 'Fat', value: totals.fatG, target: targets?.fatG },
    { id: 'fibre', label: 'Fibre', value: totals.fiberG ?? 0, target: targets?.fiberG },
  ]

  return (
    <Card variant="hero" glow="amber" padding="lg" data-fuel="energy">
      <div className="flex min-h-6 items-center justify-between gap-3">
        <span className="eyebrow">Energy</span>
        {targets?.dayType ? (
          <StatusPill tone="neutral" variant="outline">
            {targets.dayType === 'training' ? 'Training day' : 'Rest day'}
          </StatusPill>
        ) : null}
      </div>

      <div className="mt-4 flex items-center gap-6">
        <Ring
          // Without a target there is nothing to fill towards: the ring stays an empty track.
          value={target == null ? 0 : eaten}
          max={target ?? 1}
          tone="amber"
          size={148}
          thickness={12}
          label={
            target == null
              ? `${formatEnergy(totals.kcal, energyUnit)} eaten, no target set`
              : `${formatEnergy(totals.kcal, energyUnit)} of ${formatEnergy(targets?.kcal, energyUnit)} eaten, ${formatNumber(Math.abs(left ?? 0))} ${unit} ${(left ?? 0) < 0 ? 'over' : 'left'}`
          }
        >
          <Num value={centre} className={cn('display leading-none text-fg', centre >= 10000 ? 'text-3xl' : 'text-4xl')} />
          <span className="tick mt-1.5">
            <span className="normal-case">{unit}</span> {left == null ? 'eaten' : left < 0 ? 'over' : 'left'}
          </span>
        </Ring>

        {target == null ? (
          <div className="min-w-0 flex-1">
            <p className="text-sm text-pretty text-fg-2">Set a target to see what is left for the day.</p>
            <Button asChild size="sm" className="mt-3" leading={<Target className="size-4" />}>
              <Link to="/fuel/targets">Set targets</Link>
            </Button>
          </div>
        ) : (
          <dl className="flex min-w-0 flex-1 flex-col gap-4">
            <div>
              <dt className="tick">Eaten</dt>
              <dd className="mt-1 flex items-baseline gap-1.5">
                <Num value={eaten} className="display text-2xl leading-none text-fg" />
                <span className="unit">{unit}</span>
              </dd>
            </div>
            <div>
              <dt className="tick">Target</dt>
              <dd className="mt-1 flex items-baseline gap-1.5">
                <Num value={target} className="display text-2xl leading-none text-fg" />
                <span className="unit">{unit}</span>
              </dd>
            </div>
          </dl>
        )}
      </div>

      <div aria-hidden className="dotted-x my-5" />

      <dl className="grid grid-cols-4 gap-3">
        {macros.map((macro) => (
          <div key={macro.id} className="min-w-0" data-macro={macro.id}>
            <dt className="tick truncate">{macro.label}</dt>
            <dd className="mt-1.5">
              <Num value={Math.round(macro.value)} className="display text-2xl leading-none text-fg" />
              <span className="mt-0.5 block truncate text-xs text-fg-2">
                {macro.target !== undefined ? `of ${formatNumber(macro.target)} g` : 'g'}
              </span>
              {macro.target !== undefined ? (
                <ProgressBar
                  className="mt-2"
                  size="xs"
                  tone="amber"
                  value={macro.value}
                  max={macro.target}
                  ariaLabel={`${macro.label}: ${formatNumber(macro.value)} of ${formatNumber(macro.target)} grams`}
                />
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}
