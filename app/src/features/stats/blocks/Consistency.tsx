import { CalendarDays } from 'lucide-react'
import { memo, useMemo } from 'react'
import { useTrainingStreak } from '@/data/hooks'
import { dailyLoad } from '@/domain/volume'
import { Card, cn, formatCount, formatNumber, toneVar } from '@/ui'
import { HeatmapCalendar } from '@/ui/charts'
import type { StatsData } from '../data'
import { BlockHint, Kpi } from '../parts'

const LEVELS = [0.3, 0.52, 0.76, 1]

/** Weeks of days in the heat map. Fixed, so the block can say what it covers. */
export const HEATMAP_WEEKS = 20

/**
 * How regularly training happens: the weekly streak, the share of the weekly
 * target hit over twelve weeks, and a dot for every day of the last months.
 * It keeps its own time span, whatever period the dashboard is set to.
 *
 * Drawn in greys: the dots are a texture to read rhythm from, and lime is
 * kept for the bar the headline card points at.
 */
export const ConsistencyBlock = memo(function ConsistencyBlock({ data }: { data: StatsData }) {
  const training = useTrainingStreak()
  const setsPerDay = useMemo(() => Object.fromEntries(dailyLoad(data.workouts)), [data.workouts])
  const streak = training?.streak
  const target = streak?.target ?? data.settings.profile.trainingDaysPerWeek
  const thisWeek = streak?.thisWeek ?? 0
  const empty = data.workouts.length === 0

  return (
    <Card data-block="consistency">
      <div className="grid grid-cols-3 gap-3">
        <Kpi name="streak" raw={streak?.current ?? 0} label="Streak" value={streak?.current ?? 0} unit="wk" />
        <Kpi name="longest-streak" raw={streak?.longest ?? 0} label="Longest" value={streak?.longest ?? 0} unit="wk" />
        <Kpi
          name="consistency"
          raw={training?.consistency.score ?? 0}
          label="Target · 12W"
          value={(training?.consistency.score ?? 0) * 100}
          unit="%"
        />
      </div>

      <HeatmapCalendar
        className="mt-5"
        label="Working sets per day over the last weeks"
        data={setsPerDay}
        to={data.today}
        weeks={HEATMAP_WEEKS}
        weekStartsOn={data.settings.weekStartsOn}
        tone="neutral"
        formatValue={(sets) => formatCount(sets, 'set')}
        scale={false}
      />

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2" data-stat="this-week" data-value={thisWeek}>
          <span aria-hidden className="flex gap-[3px]">
            {Array.from({ length: Math.max(target, thisWeek) }, (_, i) => (
              <span key={i} className={cn('h-2 w-3.5 rounded-[2px]', i < thisWeek ? 'bg-fg' : 'bg-white/10')} />
            ))}
          </span>
          <span className="tick truncate">
            This week {formatNumber(thisWeek)}/{formatNumber(target)}
          </span>
        </div>
        <div aria-hidden className="flex shrink-0 items-center gap-1.5">
          <span className="tick mr-0.5">Fewer sets</span>
          <span className="size-2 rounded-full bg-white/7" />
          {LEVELS.map((level) => (
            <span key={level} className="size-2 rounded-full" style={{ background: toneVar.neutral, opacity: level }} />
          ))}
          <span className="tick ml-0.5">More</span>
        </div>
      </div>

      {empty ? (
        <BlockHint icon={<CalendarDays />} className="mt-4 border-t border-line pt-4">
          Every dot is a day, and it lights up when you train. A week with {formatCount(target, 'training day')} keeps the streak going.
        </BlockHint>
      ) : null}
    </Card>
  )
})
