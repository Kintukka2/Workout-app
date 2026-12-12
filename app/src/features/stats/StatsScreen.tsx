import { ChartNoAxesColumn, ClipboardList, History, Play, Trophy } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router'
import { groupRecordEvents, recordEvents } from '@/domain/trainingStats'
import { useActiveWorkout } from '@/state'
import {
  Button,
  Card,
  EmptyState,
  formatCount,
  formatDayRange,
  IconButton,
  IconTile,
  List,
  ListRow,
  SectionHeader,
  TabScreen,
} from '@/ui'
import { BodyBlock } from './blocks/BodyBlock'
import { ConsistencyBlock, HEATMAP_WEEKS } from './blocks/Consistency'
import { Headline } from './blocks/Headline'
import { RecordFeed, TopExercises } from './blocks/Lists'
import { BalanceCard, MuscleBandCard } from './blocks/MuscleBlocks'
import { StrengthBlock } from './blocks/StrengthBlock'
import { VolumeBars } from './blocks/VolumeBars'
import { usePeriodStats, useStatsData, useStatsPeriod } from './data'
import { PeriodSwitch, StatsSkeleton } from './parts'
import { bucketUnit, periodCode, previousLabel } from './text'

/** `/stats`: the training dashboard. One period switch scopes the blocks that carry its code. */
export function Component() {
  const data = useStatsData()
  const [period, setPeriod] = useStatsPeriod()
  const stats = usePeriodStats(data, period)
  const navigate = useNavigate()

  const { workouts, index, settings } = data
  const events = useMemo(
    () => recordEvents(workouts, { formula: settings.e1rmFormula, index }),
    [workouts, index, settings.e1rmFormula],
  )
  const recordGroups = useMemo(() => groupRecordEvents(events), [events])

  const empty = data.ready && workouts.length === 0
  const unit = settings.units.weight
  const code = periodCode(stats.window)

  const start = async () => {
    await useActiveWorkout.getState().startEmpty()
    void navigate('/workout')
  }

  return (
    <TabScreen
      title="Stats"
      eyebrow={formatDayRange(stats.window.range.from, stats.window.range.to)}
      actions={
        <>
          <IconButton asChild label="Reports">
            <Link to="/stats/reports">
              <ClipboardList />
            </Link>
          </IconButton>
          <IconButton asChild label="History">
            <Link to="/history">
              <History />
            </Link>
          </IconButton>
        </>
      }
      subheader={<PeriodSwitch value={period} onChange={setPeriod} />}
    >
      {!data.ready ? (
        <StatsSkeleton />
      ) : (
        <div className="stagger flex flex-col gap-8 pt-2" data-screen="stats" data-period={period} data-empty={empty}>
          {empty ? (
            <Card variant="hero" padding="none" data-block="welcome">
              <EmptyState
                icon={<ChartNoAxesColumn />}
                title="Your training, measured"
                body="Finish a workout and this tab fills in: volume, consistency, muscle balance, strength and records."
                action={
                  <Button variant="primary" leading={<Play className="size-5" />} onClick={start}>
                    Start a workout
                  </Button>
                }
              />
            </Card>
          ) : (
            <Headline
              scope={code}
              totals={stats.totals}
              before={stats.previousTotals}
              compare={previousLabel(stats.window)}
              unit={unit}
            />
          )}

          <section>
            <SectionHeader eyebrow={`Consistency · ${HEATMAP_WEEKS} weeks`} action="History" to="/history" />
            <ConsistencyBlock data={data} />
          </section>

          <section>
            <SectionHeader eyebrow={`By ${bucketUnit(stats.window)} · ${code}`} action="Reports" to="/stats/reports" />
            <VolumeBars stats={stats} unit={unit} empty={empty} />
          </section>

          <section>
            <SectionHeader eyebrow={`Muscles · ${code}`} action="Muscles" to="/stats/muscles" />
            <div className="flex flex-col gap-3">
              <MuscleBandCard stats={stats} empty={empty} />
              <BalanceCard stats={stats} empty={empty} />
            </div>
          </section>

          <section>
            <SectionHeader eyebrow="Body map" action="Muscles" to="/stats/muscles" />
            <BodyBlock stats={stats} empty={empty} />
          </section>

          <section>
            <SectionHeader eyebrow="Strength · all time" action="Records" to="/stats/records" />
            <StrengthBlock data={data} />
          </section>

          <section>
            <SectionHeader eyebrow={`Most trained · ${code}`} />
            <TopExercises exercises={stats.exercises} index={index} units={settings.units} empty={empty} />
          </section>

          <section>
            <SectionHeader eyebrow="Latest records" action="All" to="/stats/records" />
            <RecordFeed groups={recordGroups} index={index} units={settings.units} today={data.today} empty={empty} />
          </section>

          <section>
            <SectionHeader eyebrow="More" />
            <List inset="leading">
              <ListRow
                to="/history"
                leading={
                  <IconTile>
                    <History />
                  </IconTile>
                }
                title="History"
                subtitle={empty ? 'Every workout, as a list and a calendar' : `${formatCount(workouts.length, 'workout')}, as a list and a calendar`}
              />
              <ListRow
                to="/stats/reports"
                leading={
                  <IconTile>
                    <ClipboardList />
                  </IconTile>
                }
                title="Reports"
                subtitle="Month and week in review"
              />
              <ListRow
                to="/stats/records"
                leading={
                  <IconTile>
                    <Trophy />
                  </IconTile>
                }
                title="Records"
                subtitle={empty ? 'Personal records by exercise' : `${formatCount(events.length, 'record')} broken so far`}
              />
            </List>
          </section>
        </div>
      )}
    </TabScreen>
  )
}
