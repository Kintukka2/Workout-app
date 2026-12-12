import { ArrowUpRight, Droplets, Flame, HeartPulse, Moon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Divider } from '@/ui/Divider'
import { IconButton } from '@/ui/IconButton'
import { IconTile } from '@/ui/IconTile'
import { Num } from '@/ui/Num'
import { SectionHeader } from '@/ui/SectionHeader'
import { Delta, Stat } from '@/ui/Stat'
import { StatusPill } from '@/ui/StatusPill'
import { Demo, KitSection } from './parts'

export function Surfaces() {
  const [volume, setVolume] = useState(6480)

  return (
    <KitSection id="surfaces" title="Cards and stats" note="Depth is a surface step, a hairline and light. Numbers lead.">
      <Demo label="Card · hero">
        <Card variant="hero" padding="lg">
          <div className="flex items-start justify-between">
            <div>
              <div className="eyebrow">Readiness</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="display text-6xl leading-none">87</span>
                <span className="unit">/ 100</span>
              </div>
            </div>
            <StatusPill tone="mint">Primed</StatusPill>
          </div>
          <p className="mt-4 max-w-[30ch] text-sm text-fg-2">Slept 7h 42m, HRV above baseline. A good day for heavy lower body.</p>
          <div className="mt-5 flex gap-2">
            <Button variant="primary" className="flex-1">
              Start Lower A
            </Button>
            <IconButton label="Details" variant="soft" size="lg">
              <ArrowUpRight />
            </IconButton>
          </div>
        </Card>
      </Demo>

      <Demo label="Card · hero with a data hue (sleep)">
        <Card variant="hero" glow="violet" glowAt="top-left" padding="lg">
          <div className="flex items-center justify-between">
            <Stat
              label="Sleep"
              value="7h 42m"
              size="lg"
              icon={
                <IconTile tone="violet" size="sm">
                  <Moon />
                </IconTile>
              }
              delta={{ value: 34, unit: 'm', label: 'vs 7-day average' }}
            />
          </div>
        </Card>
      </Demo>

      <Demo label="Card · flat and raised">
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <Stat label="Volume · 7D" value={volume} unit="kg" delta={{ value: 8.2, unit: '%', label: 'vs last' }} />
          </Card>
          <Card variant="raised">
            <Stat label="Sessions" value={4} unit="/ 5" delta={{ value: -1, label: 'vs plan', good: 'up' }} />
          </Card>
          <Card>
            <Stat
              label="Resting HR"
              value={52}
              unit="bpm"
              icon={
                <IconTile tone="coral" size="sm">
                  <HeartPulse />
                </IconTile>
              }
              delta={{ value: -2, unit: ' bpm', good: 'down' }}
            />
          </Card>
          <Card>
            <Stat
              label="Water"
              value={1.8}
              unit="L"
              format={{ maxDecimals: 1 }}
              icon={
                <IconTile tone="cyan" size="sm">
                  <Droplets />
                </IconTile>
              }
            />
          </Card>
        </div>
        <Button size="sm" className="self-start" onClick={() => setVolume((v) => v + 1250 + Math.round(Math.random() * 900))}>
          Add a set (numbers roll)
        </Button>
      </Demo>

      <Demo label="Glass: floating chrome. The page shows through as a haze and cannot be read through it">
        <div className="relative overflow-hidden rounded-lg border border-line bg-surface-1 p-4">
          <div aria-hidden className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between">
              <span className="eyebrow">Volume · 7D</span>
              <span className="text-sm font-medium text-fg">History</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="display text-5xl leading-none">21,953</span>
              <span className="unit">kg</span>
            </div>
            <div className="h-1.5 w-2/3 rounded-full bg-accent" />
            <p className="text-sm text-fg-2">10,586 kg behind last week's pace. Four sessions of four are done.</p>
            <div className="flex items-baseline gap-2">
              <span className="display text-5xl leading-none">84.3</span>
              <span className="unit">kg</span>
            </div>
            <p className="text-sm text-fg-2">Body weight, yesterday. Up 0.07 kg a week since 22 October.</p>
          </div>
          <div className="glass hl-strong absolute inset-x-4 top-9 flex h-14 items-center justify-center rounded-full border border-line-strong shadow-float">
            <span className="eyebrow">glass</span>
          </div>
          <div className="absolute inset-x-4 bottom-6 h-14">
            <span aria-hidden className="glass-plate absolute inset-0 rounded-full" />
            <div className="glass-backed hl-strong absolute inset-0 flex items-center justify-center rounded-full border border-line-strong shadow-float">
              <span className="eyebrow">glass-plate + glass-backed</span>
            </div>
          </div>
        </div>
      </Demo>

      <Demo label="Card · interactive">
        <Card interactive padding="lg" role="button" tabIndex={0}>
          <div className="flex items-center gap-3">
            <IconTile tone="amber" size="lg">
              <Flame />
            </IconTile>
            <div className="min-w-0 flex-1">
              <div className="text-lg font-semibold">Fuel</div>
              <div className="text-sm text-fg-2">1,840 of 2,600 kcal</div>
            </div>
            <Num value={71} suffix="%" className="display text-3xl" />
          </div>
        </Card>
      </Demo>

      <Demo label="Stat · sizes and Delta">
        <div className="flex items-end justify-between gap-4">
          <Stat label="Bench e1RM" value={102.5} unit="kg" size="xl" format={{ maxDecimals: 1 }} />
          <Stat label="Sets" value={18} size="sm" />
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <Delta value={2.4} unit="%" label="vs last week" />
          <Delta value={-1.2} unit=" kg" label="body weight" good="down" />
          <Delta value={-6} unit="%" label="volume" />
          <Delta value={0} label="no change" />
        </div>
      </Demo>

      <Demo label="SectionHeader and Divider">
        <SectionHeader eyebrow="Volume · 7D" title="This week" action="All" onAction={() => {}} />
        <SectionHeader eyebrow="Recent workouts" action="History" onAction={() => {}} />
        <Divider />
        <Divider dotted />
        <Divider label="Warm-up" />
      </Demo>
    </KitSection>
  )
}
