import {
  Activity,
  ArrowLeftRight,
  BatteryCharging,
  ChevronRight,
  Dumbbell,
  FlaskConical,
  Flame,
  Lightbulb,
  Moon,
  Scale,
  ScanLine,
  TrendingDown,
  TrendingUp,
  Trophy,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router'
import { BIOMARKER_DISCLAIMER } from '@/domain/biomarkers'
import { EmptyState } from '@/ui/EmptyState'
import { haptics } from '@/ui/haptics'
import { IconTile } from '@/ui/IconTile'
import { listSeparators } from '@/ui/ListRow'
import { SectionHeader } from '@/ui/SectionHeader'
import { SkeletonGroup, SkeletonRow } from '@/ui/Skeleton'
import { cn } from '@/ui/cn'
import type { Insight, InsightKind } from '../insights/types'

const ICONS: Record<InsightKind, LucideIcon> = {
  lift_progress: TrendingUp,
  lift_plateau: Activity,
  lift_regress: TrendingDown,
  deload: BatteryCharging,
  volume_low: Dumbbell,
  volume_none: Dumbbell,
  volume_high: Dumbbell,
  push_pull: ArrowLeftRight,
  records: Trophy,
  streak_at_risk: Flame,
  streak_milestone: Flame,
  streak_best: Flame,
  protein_low: Utensils,
  energy_off: Utensils,
  weight_rate: Scale,
  scan_change: ScanLine,
  biomarker: FlaskConical,
  sleep_low: Moon,
}

export interface InsightsFeedProps {
  insights: Insight[] | undefined
  /** Anything has been logged recently. Decides between "nothing yet" and "nothing to flag". */
  hasHistory: boolean | undefined
}

/**
 * The feed: up to five things the data says, each with what was observed, why
 * it matters and a link to the detail. Rules and ranking live in `../insights`.
 */
export function InsightsFeed({ insights, hasHistory }: InsightsFeedProps) {
  return (
    <section aria-labelledby="today-insights" className="pt-3">
      <SectionHeader eyebrow={<span id="today-insights">Insights</span>} />
      {insights === undefined ? (
        <SkeletonGroup label="Loading insights" className="hl overflow-hidden rounded-lg border border-line bg-surface-1">
          <SkeletonRow />
          <SkeletonRow />
        </SkeletonGroup>
      ) : insights.length === 0 ? (
        <div className="hl rounded-lg border border-line bg-surface-1">
          <EmptyState
            icon={<Lightbulb />}
            title={hasHistory ? 'Nothing to flag' : 'Insights start with data'}
            body={
              hasHistory
                ? 'Training, body and fuel are tracking as planned. When a lift stalls, a target slips or a result moves, it shows up here.'
                : 'Log a few workouts, weigh-ins or meals. What changed, and why it matters, is listed here as the picture fills in.'
            }
          />
        </div>
      ) : (
        <>
          <ul className={cn('hl flex flex-col overflow-hidden rounded-lg border border-line bg-surface-1', listSeparators, '[&>*+*]:before:left-17')}>
            {insights.map((insight) => (
              <InsightRow key={insight.id} insight={insight} />
            ))}
          </ul>
          {insights.some((insight) => insight.kind === 'biomarker') ? (
            <p className="mt-2.5 px-1 text-pretty text-xs text-fg-2">{BIOMARKER_DISCLAIMER}</p>
          ) : null}
        </>
      )}
    </section>
  )
}

function InsightRow({ insight }: { insight: Insight }) {
  const Icon = ICONS[insight.kind]
  return (
    <li>
      <Link
        to={insight.to}
        onClick={() => haptics.tap()}
        className="relative flex w-full items-start gap-3 px-4 py-3.5 transition-colors duration-(--dur-base) ease-out active:bg-white/5"
      >
        <IconTile tone={insight.tone} className="mt-0.5">
          <Icon />
        </IconTile>
        <span className="min-w-0 flex-1">
          {/* The chevron sits beside the eyebrow, so the title and the body keep the full width. */}
          <span className="tick block truncate pr-6">{insight.eyebrow}</span>
          <span className="mt-0.5 block text-pretty text-base leading-5 font-medium text-fg">{insight.title}</span>
          <span className="mt-1 block text-pretty text-sm text-fg-2">{insight.body}</span>
        </span>
        <ChevronRight aria-hidden className="absolute top-3 right-3 size-[18px] text-fg-3" />
      </Link>
    </li>
  )
}
