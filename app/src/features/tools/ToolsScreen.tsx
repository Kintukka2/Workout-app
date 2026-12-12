import { Link } from 'react-router'
import { useNow } from '@/state'
import { Card } from '@/ui/Card'
import { formatTimer } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconTile } from '@/ui/IconTile'
import { Screen } from '@/ui/Screen'
import { StatusPill } from '@/ui/StatusPill'
import { secondsLeft, stateAt } from './lib/intervalTimer'
import { stopwatchElapsedMs, useStopwatchStore } from './lib/stopwatchStore'
import { timerElapsedMs, useTimerStore } from './lib/timerStore'
import { TOOL_GROUPS, TOOLS, type ToolDef } from './registry'

/** What a timer is doing right now, for its card: a pill while it runs or waits. */
function useLiveStatus(): Record<string, string | undefined> {
  const timer = useTimerStore()
  const stopwatch = useStopwatchStore()
  const ticking = timer.status === 'running' || stopwatch.status === 'running'
  const now = useNow(250, ticking)

  let timerText: string | undefined
  if (timer.status === 'running' || timer.status === 'paused') {
    const state = stateAt(timer.phases, timerElapsedMs(timer, now))
    timerText = timer.status === 'paused' ? 'Paused' : formatTimer(secondsLeft(state.totalRemainingMs))
  } else if (timer.status === 'done') {
    timerText = 'Finished'
  }
  let stopwatchText: string | undefined
  if (stopwatch.status === 'running') stopwatchText = formatTimer(Math.floor(stopwatchElapsedMs(stopwatch, now) / 1000))
  else if (stopwatch.status === 'stopped') stopwatchText = 'Stopped'
  return { timer: timerText, stopwatch: stopwatchText }
}

/** `/tools`: the calculators and timers, as a grid. */
export function Component() {
  const live = useLiveStatus()
  return (
    <Screen title="Tools" back="/">
      <div className="stagger flex flex-col gap-7 pt-2 pb-4">
        {TOOL_GROUPS.map((group) => {
          const tools = TOOLS.filter((tool) => tool.group === group.id)
          return (
            <section key={group.id} aria-labelledby={`tools-${group.id}`}>
              <h2 id={`tools-${group.id}`} className="eyebrow mb-2.5 px-1">
                {group.name}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {tools.map((tool) => (
                  // Numbered in the order of the registry, which is the order of the grid.
                  <ToolCard key={tool.id} tool={tool} number={TOOLS.indexOf(tool) + 1} live={live[tool.id]} />
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </Screen>
  )
}

function ToolCard({ tool, number, live }: { tool: ToolDef; number: number; live: string | undefined }) {
  const Icon = tool.icon
  return (
    <Card asChild interactive padding="none">
      <Link to={`/tools/${tool.id}`} onClick={() => haptics.tap()} className="flex min-h-34 flex-col p-4" data-tool={tool.id}>
        <span className="flex items-start justify-between gap-2">
          <IconTile>
            <Icon />
          </IconTile>
          {live ? (
            <StatusPill tone="accent" size="sm">
              {live}
            </StatusPill>
          ) : (
            <span aria-hidden className="tick text-fg-3">
              {String(number).padStart(2, '0')}
            </span>
          )}
        </span>
        <span className="mt-4 block">
          <span className="block text-base font-semibold text-fg">{tool.name}</span>
          <span className="mt-0.5 block text-pretty text-sm leading-[1.35] text-fg-2">{tool.summary}</span>
        </span>
      </Link>
    </Card>
  )
}
