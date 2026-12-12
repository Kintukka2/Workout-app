import { BicepsFlexed, ChartNoAxesColumn, Dumbbell, History, ListOrdered, Play, Trophy } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router'
import { groupRecordEvents, recordEvents } from '@/domain/trainingStats'
import { WEEKLY_SET_TARGET } from '@/domain/volume'
import { useActiveWorkout } from '@/state'
import { Button, Card, EmptyState, formatDayRange, IconButton, IconTile, List, ListRow, SectionHeader, TabScreen } from '@/ui'
import { ConsistencyBlock, HEATMAP_WEEKS } from './blocks/Consistency'
import { Headline } from './blocks/Headline'
import { RecordFeed, TopExercises } from './blocks/Lists'
import { MusclesBlock } from './blocks/MuscleBlocks'
import { StrengthBlock } from './blocks/StrengthBlock'
import { VolumeBars } from './blocks/VolumeBars'
import { usePeriodStats, useStatsData, useStatsPeriod, type StatsData } from './data'
import { BlockLink, PeriodSwitch, StatsSkeleton } from './parts'
import { periodCode, previousLabel } from './text'

/** Records shown on the dashboard. The records screen has every one. */
const LATEST_RECORDS = 3

/**
 * `/stats`: the training dashboard. One headline card, then a block for each
 * question worth asking of the period, each opening the screen that answers
 * it in full:
 *
 *   headline     how much, and how it moved         reports
 *   consistency  how regularly                      history
 *   muscles      where it went, what it left short  muscles
 *   strength     how strong                         each lift
 *   records      what was beaten lately             records
 *   most trained what it was spent on               each exercise
 *
 * One period switch scopes the blocks that carry its code. Lime is the newest
 * bar of the headline card and the lit body; everything else is off-white, or
 * a status hue where one applies.
 */
export function Component() {
  const data = useStatsData()
  const [period, setPeriod] = useStatsPeriod()
  const stats = usePeriodStats(data, period)

  const { workouts, index, settings } = data
  const events = useMemo(
    () => recordEvents(workouts, { formula: settings.e1rmFormula, index }),
    [workouts, index, settings.e1rmFormula],
  )
  const recordGroups = useMemo(() => groupRecordEvents(events), [events])

  const empty = data.ready && workouts.length === 0
  const unit = settings.units.weight
  const code = periodCode(stats.window)

  return (
    <TabScreen
      title="Stats"
      eyebrow={empty ? 'Training analytics' : formatDayRange(stats.window.range.from, stats.window.range.to)}
      actions={
        <IconButton asChild label="History">
          <Link to="/history">
            <History />
          </Link>
        </IconButton>
      }
      subheader={empty ? undefined : <PeriodSwitch value={period} onChange={setPeriod} />}
    >
      {!data.ready ? (
        <StatsSkeleton />
      ) : empty ? (
        <EmptyStats data={data} />
      ) : (
        <div className="stagger flex flex-col gap-6 pt-2" data-screen="stats" data-period={period} data-empty={false}>
          <Headline
            scope={code}
            totals={stats.totals}
            before={stats.previousTotals}
            compare={previousLabel(stats.window)}
            unit={unit}
            action={<BlockLink to="/stats/reports">Reports</BlockLink>}
          >
            <VolumeBars stats={stats} unit={unit} />
          </Headline>

          <section>
            <SectionHeader eyebrow={`Consistency · ${HEATMAP_WEEKS} weeks`} action="History" to="/history" />
            <ConsistencyBlock data={data} />
          </section>

          <section>
            <SectionHeader eyebrow={`Muscles · ${code}`} action="Muscles" to="/stats/muscles" />
            <MusclesBlock stats={stats} />
          </section>

          <section>
            <SectionHeader eyebrow="Strength · all time" trailing={<span className="tick">Estimate</span>} />
            <StrengthBlock data={data} />
          </section>

          <section>
            <SectionHeader eyebrow="Latest records" action="All" to="/stats/records" />
            <RecordFeed groups={recordGroups} index={index} units={settings.units} today={data.today} limit={LATEST_RECORDS} />
          </section>

          <section>
            <SectionHeader eyebrow={`Most trained · ${code}`} />
            <TopExercises exercises={stats.exercises} index={index} units={settings.units} />
          </section>
        </div>
      )}
    </TabScreen>
  )
}

/** What each block will hold once there is training to measure, in the order they appear. */
const FILLS_IN = [
  { icon: ChartNoAxesColumn, title: 'Volume, sets and time', body: 'Totals for the week, the month or the year, with a bar for each week.' },
  { icon: BicepsFlexed, title: 'Muscles', body: `Sets per muscle on the body, against a band of ${WEEKLY_SET_TARGET.min} to ${WEEKLY_SET_TARGET.max} a week.` },
  { icon: Dumbbell, title: 'Strength level', body: 'Squat, bench press, deadlift, overhead press and row, each rated.' },
  { icon: Trophy, title: 'Records', body: 'Every best weight, estimated 1RM and rep count, as it falls.' },
  { icon: ListOrdered, title: 'Most trained', body: 'Your exercises ranked by sets, each with its own trend.' },
]

/**
 * The dashboard before the first workout: what the tab is for with the first
 * action, the heat map waiting to be lit, and one list of what fills in.
 */
function EmptyStats({ data }: { data: StatsData }) {
  const navigate = useNavigate()
  const start = async () => {
    await useActiveWorkout.getState().startEmpty()
    void navigate('/workout')
  }

  return (
    <div className="stagger flex flex-col gap-6 pt-2" data-screen="stats" data-empty>
      <Card variant="hero" padding="none" data-block="welcome">
        <EmptyState
          icon={<ChartNoAxesColumn />}
          title="Your training, measured"
          body="Finish a workout and this tab starts to fill in."
          action={
            <Button variant="primary" leading={<Play className="size-5" />} onClick={start}>
              Start a workout
            </Button>
          }
        />
      </Card>

      <section>
        <SectionHeader eyebrow={`Consistency · ${HEATMAP_WEEKS} weeks`} />
        <ConsistencyBlock data={data} />
      </section>

      <section>
        <SectionHeader eyebrow="What fills in" />
        <List inset="leading" data-block="fills-in">
          {FILLS_IN.map(({ icon: Icon, title, body }) => (
            <ListRow
              key={title}
              leading={
                <IconTile>
                  <Icon />
                </IconTile>
              }
              title={title}
              subtitle={body}
              wrap
            />
          ))}
        </List>
      </section>
    </div>
  )
}
