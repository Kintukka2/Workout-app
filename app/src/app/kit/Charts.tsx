import { useState } from 'react'
import { Card } from '@/ui/Card'
import { AreaChart, BarChart, Donut, HeatmapCalendar, LineChart, RadarChart, RangeBar, Sparkline } from '@/ui/charts'
import { formatDate, formatNumber } from '@/ui/format'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Stat } from '@/ui/Stat'
import { StatusPill } from '@/ui/StatusPill'
import { Demo, KitSection } from './parts'

// Synthetic sample data, generated from a fixed seed so screenshots are stable.
function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

const DAY = 86_400_000
const END = new Date(2026, 11, 12).getTime()

const random = seeded(7)
const WEIGHT = Array.from({ length: 30 }, (_, i) => ({
  x: END - (29 - i) * DAY,
  y: Math.round((84.2 - i * 0.06 + (random() - 0.5) * 0.7) * 10) / 10,
}))

const E1RM = Array.from({ length: 12 }, (_, i) => ({ x: END - (11 - i) * 7 * DAY, y: Math.round(92 + i * 0.95 + (random() - 0.4) * 2.2) }))
const E1RM_PREVIOUS = E1RM.map((p, i) => ({ x: p.x, y: Math.round(86 + i * 0.7 + (random() - 0.5) * 2) }))

const FERRITIN = [
  { x: new Date(2025, 0, 14).getTime(), y: 38 },
  { x: new Date(2025, 6, 9).getTime(), y: 52 },
  { x: new Date(2026, 0, 20).getTime(), y: 47 },
  { x: new Date(2026, 6, 15).getTime(), y: 88 },
  { x: new Date(2026, 10, 12).getTime(), y: 112 },
]

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const VOLUME_WEEK = [5200, 0, 6100, 4800, 0, 6480, 0].map((value, i) => ({ label: WEEK[i], value, title: `${WEEK[i]} ${6 + i} Dec` }))
const VOLUME_12W = Array.from({ length: 12 }, (_, i) => ({ label: `W${i + 38}`, value: Math.round(15000 + i * 620 + (random() - 0.5) * 4200) }))

const SETS_BY_GROUP = [
  { label: 'W45', parts: { push: 22, pull: 20, legs: 18 } },
  { label: 'W46', parts: { push: 24, pull: 18, legs: 21 } },
  { label: 'W47', parts: { push: 20, pull: 24, legs: 16 } },
  { label: 'W48', parts: { push: 26, pull: 22, legs: 24 } },
  { label: 'W49', parts: { push: 23, pull: 25, legs: 20 } },
  { label: 'W50', parts: { push: 18, pull: 14, legs: 12 } },
].map((d) => ({ ...d, value: 0 }))

const HEATMAP: Record<string, number> = {}
for (let i = 0; i < 26 * 7; i++) {
  const date = new Date(END - i * DAY)
  const weekday = date.getDay()
  const trained = (weekday === 1 || weekday === 3 || weekday === 4 || weekday === 6) && random() > 0.14
  if (trained) HEATMAP[formatLocalDay(date)] = Math.round(12 + random() * 14)
}

function formatLocalDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

type Range = 'week' | '12w'

export function Charts() {
  const [range, setRange] = useState<Range>('week')

  return (
    <KitSection id="charts" title="Charts" note="Thin lines, dotted grids, mono ticks. One series in lime, the rest muted. Press and slide to read.">
      <Demo label="AreaChart · single series, highlighted last point">
        <Card>
          <div className="mb-2 flex items-start justify-between">
            <Stat label="Body weight · 30D" value={82.4} unit="kg" format={{ decimals: 1 }} delta={{ value: -1.8, unit: ' kg', good: 'down' }} />
          </div>
          <AreaChart label="Body weight over the last 30 days" data={WEIGHT} unit="kg" formatY={(v) => formatNumber(v, { decimals: 1 })} target={{ value: 81, label: 'Goal 81' }} />
        </Card>
      </Demo>

      <Demo label="LineChart · two series with a legend">
        <Card>
          <div className="eyebrow mb-2">Bench press · estimated 1RM</div>
          <LineChart
            label="Bench press estimated one rep max, this block against the last"
            unit="kg"
            series={[
              { id: 'now', label: 'This block', data: E1RM },
              { id: 'before', label: 'Last block', data: E1RM_PREVIOUS, muted: true, dashed: true },
            ]}
            formatX={(x) => formatDate(x, 'short')}
          />
        </Card>
      </Demo>

      <Demo label="LineChart · reference band, points, sparse data">
        <Card>
          <div className="mb-3 flex items-start justify-between">
            <Stat label="Ferritin" value={112} unit="µg/L" size="sm" />
            <StatusPill tone="mint">In range</StatusPill>
          </div>
          <LineChart
            label="Ferritin across five tests, against the typical range"
            data={FERRITIN}
            points
            curve="linear"
            height={170}
            unit="µg/L"
            band={{ from: 30, to: 150, label: 'Typical range', tone: 'mint' }}
            yDomain={[0, 180]}
            formatX={(x) => formatDate(x, 'monthShort')}
          />
          <RangeBar className="mt-4" label="Ferritin" value={112} low={30} high={150} min={0} max={220} unit="µg/L" />
        </Card>
      </Demo>

      <Demo label="BarChart · one highlighted bar">
        <Card>
          <div className="mb-2 flex items-center justify-between">
            <span className="eyebrow">Volume</span>
            <SegmentedControl
              label="Range"
              size="sm"
              mono
              value={range}
              onChange={setRange}
              options={[
                { value: 'week', label: '7D' },
                { value: '12w', label: '12W' },
              ]}
            />
          </div>
          {range === 'week' ? (
            <BarChart key="week" label="Training volume per day this week" data={VOLUME_WEEK} unit="kg" highlight={5} />
          ) : (
            <BarChart key="12w" label="Training volume per week, last 12 weeks" data={VOLUME_12W} unit="kg" target={{ value: 20000, label: 'Target 20K' }} />
          )}
        </Card>
      </Demo>

      <Demo label="BarChart · stacked">
        <Card>
          <div className="eyebrow mb-2">Sets per week</div>
          <BarChart
            label="Sets per week, split into push, pull and legs"
            data={SETS_BY_GROUP}
            unit="sets"
            height={170}
            stacks={[
              { key: 'push', label: 'Push', tone: 'accent' },
              { key: 'pull', label: 'Pull', tone: 'violet' },
              { key: 'legs', label: 'Legs', tone: 'coral' },
            ]}
          />
        </Card>
      </Demo>

      <Demo label="Sparkline">
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <Stat label="Resting HR" value={52} unit="bpm" size="sm" footer={<Sparkline data={[56, 55, 57, 54, 55, 53, 54, 52, 53, 52]} />} />
          </Card>
          <Card>
            <Stat
              label="Sleep"
              value="7h 42m"
              size="sm"
              footer={<Sparkline tone="violet" area data={[6.4, 7.1, 6.8, 7.4, 6.2, 7.9, 7.3, 7.7]} label="Sleep, last 8 nights, trending up" />}
            />
          </Card>
        </div>
      </Demo>

      <Demo label="RadarChart">
        <Card>
          <div className="eyebrow">Sets by muscle group · 4W</div>
          <RadarChart
            label="Weekly sets by muscle group, this month against the last"
            axes={[
              { key: 'chest', label: 'Chest' },
              { key: 'back', label: 'Back' },
              { key: 'shoulders', label: 'Shoulders' },
              { key: 'arms', label: 'Arms' },
              { key: 'core', label: 'Core' },
              { key: 'legs', label: 'Legs' },
            ]}
            series={[
              { id: 'now', label: 'This month', values: { chest: 16, back: 18, shoulders: 12, arms: 14, core: 6, legs: 15 } },
              { id: 'before', label: 'Last month', values: { chest: 13, back: 14, shoulders: 13, arms: 9, core: 8, legs: 18 }, muted: true },
            ]}
            formatValue={(v) => `${v} sets`}
          />
        </Card>
      </Demo>

      <Demo label="HeatmapCalendar">
        <Card>
          <div className="mb-3 flex items-baseline justify-between">
            <span className="eyebrow">Consistency</span>
            <span className="tick">Sets per day</span>
          </div>
          <HeatmapCalendar label="Sets per day over the last weeks" data={HEATMAP} to="2026-12-12" formatValue={(v) => `${v} sets`} />
        </Card>
      </Demo>

      <Demo label="Donut">
        <Card>
          <Donut
            label="Macros today"
            formatValue={(v) => `${v} g`}
            segments={[
              { key: 'protein', label: 'Protein', value: 142, tone: 'accent' },
              { key: 'carbs', label: 'Carbs', value: 210, tone: 'amber' },
              { key: 'fat', label: 'Fat', value: 64, tone: 'violet' },
            ]}
          >
            {(active) => (
              <>
                <div className="display text-3xl leading-none">{active ? active.value : '1,840'}</div>
                <div className="unit mt-1">{active ? `${active.label} · g` : 'kcal'}</div>
              </>
            )}
          </Donut>
        </Card>
      </Demo>

      <Demo label="RangeBar">
        <Card className="flex flex-col gap-5">
          <RangeBar label="Vitamin D" value={24} low={30} high={100} unit="ng/mL" />
          <RangeBar
            label="Body fat"
            value={14.2}
            min={4}
            unit="%"
            zones={[
              { to: 8, label: 'Essential', tone: 'amber' },
              { to: 14, label: 'Athletic', tone: 'cyan' },
              { to: 18, label: 'Fit', tone: 'mint' },
              { to: 25, label: 'Average', tone: 'amber' },
              { to: 34, label: 'High', tone: 'coral' },
            ]}
          />
        </Card>
      </Demo>

      <Demo label="RangeBar on a scale under one unit (a ratio)">
        <Card className="flex flex-col gap-5">
          <RangeBar label="Waist to hip ratio" value={0.86} low={0.7} high={1.1} />
          <RangeBar
            label="Waist to height ratio"
            value={0.47}
            min={0.34}
            zones={[
              { to: 0.4, label: 'Slim', tone: 'amber' },
              { to: 0.5, label: 'Healthy', tone: 'mint' },
              { to: 0.6, label: 'Raised', tone: 'amber' },
              { to: 0.7, label: 'High', tone: 'coral' },
            ]}
          />
        </Card>
      </Demo>
    </KitSection>
  )
}
