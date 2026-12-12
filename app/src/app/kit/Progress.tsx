import { Inbox, Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/ui/Button'
import { Calendar, WeekStrip, type DayMarks } from '@/ui/Calendar'
import { Card } from '@/ui/Card'
import { EmptyState } from '@/ui/EmptyState'
import { FAB } from '@/ui/FAB'
import { Gauge } from '@/ui/Gauge'
import { List } from '@/ui/ListRow'
import { ProgressBar } from '@/ui/ProgressBar'
import { MultiRing, Ring } from '@/ui/Ring'
import { SegmentedBar } from '@/ui/SegmentedBar'
import { Skeleton, SkeletonGroup, SkeletonRow, SkeletonText } from '@/ui/Skeleton'
import { Slider } from '@/ui/Slider'
import { Demo, KitSection, Row } from './parts'

const TODAY = '2026-12-12'

const WEEK_MARKS: DayMarks = {
  '2026-12-07': 'done',
  '2026-12-08': 'done',
  '2026-12-10': 'done',
  '2026-12-12': 'planned',
  '2026-12-13': 'planned',
}

const MONTH_MARKS: DayMarks = {
  '2026-12-01': 0.5,
  '2026-12-02': 0.8,
  '2026-12-04': 0.35,
  '2026-12-05': 1,
  '2026-12-07': 0.6,
  '2026-12-08': 0.9,
  '2026-12-10': 0.45,
  '2026-12-12': 'planned',
  '2026-12-14': 'planned',
  '2026-12-15': 'planned',
}

/** Throws while rendering, to show the route error state. */
function Crash(): never {
  throw new Error('Thrown on purpose from the kit')
}

export function Progress() {
  const [readiness, setReadiness] = useState(87)
  const [day, setDay] = useState(TODAY)
  const [picked, setPicked] = useState<string | null>('2026-12-08')
  const [crash, setCrash] = useState(false)

  return (
    <>
      <KitSection id="progress" title="Progress" note="Tracks are the fill's own hue, dimmed. Arcs have round caps.">
        <Demo label="ProgressBar">
          <ProgressBar value={7281} max={10000} label="Steps" valueLabel="7,281 / 10,000" />
          <ProgressBar value={142} max={180} tone="amber" size="md" label="Protein" valueLabel="142 / 180 g" />
          <ProgressBar value={0.35} tone="cyan" size="xs" ariaLabel="Water" />
        </Demo>

        <Demo label="SegmentedBar">
          <Card>
            <div className="mb-4 flex items-baseline gap-2">
              <span className="display text-4xl leading-none">40</span>
              <span className="display text-2xl leading-none text-fg-2">/ 47</span>
              <span className="eyebrow ml-1">in range</span>
            </div>
            <SegmentedBar
              segments={[
                { label: 'In range', value: 40, tone: 'mint' },
                { label: 'Out of range', value: 7, tone: 'coral' },
              ]}
            />
          </Card>
          <Card>
            <div className="eyebrow mb-3">Sets · 14 of 18</div>
            <SegmentedBar
              height={20}
              ramp={false}
              segments={[
                { label: 'Done', value: 14, tone: 'accent' },
                { label: 'Left', value: 4, tone: 'neutral' },
              ]}
            />
          </Card>
        </Demo>

        <Demo label="Ring · MultiRing">
          <Row className="justify-between">
            <Ring value={0.71} label="Calories, 71%">
              <span className="display text-2xl leading-none">71%</span>
            </Ring>
            <Ring value={5.4} max={10} tone="cyan" size={72} label="Water 5.4 of 10">
              <span className="display text-xl leading-none">5.4</span>
            </Ring>
            <MultiRing
              rings={[
                { label: 'Protein', value: 142, max: 180, tone: 'accent' },
                { label: 'Carbs', value: 210, max: 320, tone: 'amber' },
                { label: 'Fat', value: 64, max: 80, tone: 'violet' },
              ]}
            >
              <span className="display text-2xl leading-none">1,840</span>
              <span className="unit mt-1">kcal</span>
            </MultiRing>
          </Row>
        </Demo>

        <Demo label="Gauge">
          <Card className="flex flex-col items-center">
            <Gauge value={readiness} label={`Readiness ${readiness} of 100`} size={236}>
              <span className="eyebrow">Readiness</span>
              <span className="dot mt-1.5 text-5xl leading-none text-fg">{readiness}</span>
              <span className="tick mt-2">Primed</span>
            </Gauge>
            <Slider label="Readiness demo" min={0} max={100} value={readiness} onChange={setReadiness} className="mt-2" />
          </Card>
          <Card className="flex items-center justify-between">
            <Gauge
              value={14.2}
              min={5}
              max={30}
              sweep={180}
              size={168}
              ticks={30}
              label="Body fat 14.2 percent, in the optimal zone"
              zones={[
                { from: 5, to: 10, tone: 'amber' },
                { from: 10, to: 18, tone: 'mint' },
                { from: 18, to: 30, tone: 'coral' },
              ]}
            >
              <span className="display text-3xl leading-none">14.2</span>
              <span className="unit mt-1">% fat</span>
            </Gauge>
            <div className="text-right">
              <div className="eyebrow">Zone</div>
              <div className="mt-1 text-md font-semibold">Optimal</div>
              <div className="text-sm text-fg-2">10 to 18%</div>
            </div>
          </Card>
        </Demo>
      </KitSection>

      <KitSection id="calendar" title="Calendar" note="Selection is off-white, today is lime, marks show what happened.">
        <Demo label="WeekStrip">
          <WeekStrip value={day} onChange={setDay} today={TODAY} marks={WEEK_MARKS} />
        </Demo>
        <Demo label="Calendar">
          <Card>
            <Calendar value={picked} onChange={setPicked} today={TODAY} month={TODAY} marks={MONTH_MARKS} />
          </Card>
        </Demo>
      </KitSection>

      <KitSection id="feedback" title="States" note="Loading keeps the layout. Empty says what the place is for.">
        <Demo label="Skeleton">
          <SkeletonGroup>
            <Card>
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-3 h-10 w-36" />
              <SkeletonText className="mt-4" lines={2} />
            </Card>
            <List className="mt-3">
              <SkeletonRow />
              <SkeletonRow />
            </List>
          </SkeletonGroup>
        </Demo>
        <Demo label="EmptyState">
          <Card padding="none">
            <EmptyState
              icon={<Inbox />}
              title="No routines yet"
              body="A routine is a list of exercises with targets. Build one, or start from a program."
              action={
                <Button variant="primary" leading={<Plus className="size-5" />}>
                  New routine
                </Button>
              }
            />
          </Card>
        </Demo>
        <Demo label="Error boundary">
          <Button data-kit="crash" variant="danger" size="sm" className="self-start" onClick={() => setCrash(true)}>
            Throw a render error
          </Button>
          {crash ? <Crash /> : null}
        </Demo>
        <Demo label="FAB">
          <Row>
            <FAB position="static" icon={<Plus />} label="Add" />
            <FAB position="static" icon={<Plus />}>
              Log weight
            </FAB>
          </Row>
        </Demo>
      </KitSection>
    </>
  )
}
