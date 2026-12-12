import { Flag, Play, RotateCcw, Square } from 'lucide-react'
import { useSettings } from '@/data/hooks'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Screen } from '@/ui/Screen'
import { StatusPill } from '@/ui/StatusPill'
import { useWakeLock } from '@/ui/wakeLock'
import { useRafNow } from '../components/useRafNow'
import { formatStopwatch, lapExtremes, lapsFrom, stopwatchElapsedMs, useStopwatchStore } from '../lib/stopwatchStore'

/** Laps kept on screen. A stopwatch left running through a long session can collect more than a list should draw. */
const MAX_LAPS_SHOWN = 200

/** Digits of equal width, so the reading does not shiver as it counts. */
const steady = { fontVariantNumeric: 'tabular-nums', fontFeatureSettings: '"tnum" 1, "lnum" 1' } as const

/** `/tools/stopwatch`: start, stop and laps. It keeps time while you look at other screens. */
export function Component() {
  const settings = useSettings()
  const store = useStopwatchStore()
  const running = store.status === 'running'
  const now = useRafNow(running)
  useWakeLock(running && settings.keepAwake)

  const elapsed = stopwatchElapsedMs(store, now)
  const laps = lapsFrom(store.marks)
  const extremes = lapExtremes(laps)
  const currentLap = elapsed - (store.marks.at(-1) ?? 0)
  const shown = laps.slice(-MAX_LAPS_SHOWN).reverse()

  return (
    <Screen
      title="Stopwatch"
      eyebrow="Tools"
      back="/tools"
      footer={
        <div className="flex gap-2">
          {running ? (
            <Button className="min-w-0 flex-1" size="lg" leading={<Flag className="size-5" />} onClick={() => store.lap()} haptic="select" data-testid="stopwatch-lap">
              Lap
            </Button>
          ) : (
            <Button className="min-w-0 flex-1" size="lg" disabled={store.status === 'idle'} leading={<RotateCcw className="size-5" />} onClick={() => store.reset()}>
              Reset
            </Button>
          )}
          <Button
            variant="primary"
            className="min-w-0 flex-1"
            size="lg"
            leading={running ? <Square className="size-4 fill-current" /> : <Play className="size-5" />}
            onClick={() => (running ? store.stop() : store.start())}
            data-testid="stopwatch-toggle"
          >
            {running ? 'Stop' : store.status === 'stopped' ? 'Resume' : 'Start'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-6 pt-2 pb-4">
        <Card variant="hero" padding="lg" className="flex flex-col items-center py-9 text-center">
          <span className="eyebrow">{running ? 'Running' : store.status === 'stopped' ? 'Stopped' : 'Ready'}</span>
          <div className="display mt-4 text-6xl leading-none text-fg" style={steady} role="timer" aria-live="off" data-testid="stopwatch-time">
            {formatStopwatch(elapsed)}
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="tick">Lap {laps.length + 1}</span>
            <span className="font-mono text-sm text-fg-2" style={steady} data-testid="stopwatch-current-lap">
              {formatStopwatch(currentLap)}
            </span>
          </div>
        </Card>

        <section aria-labelledby="stopwatch-laps">
          <div className="mb-2.5 flex items-center justify-between gap-3 px-1">
            <h2 id="stopwatch-laps" className="eyebrow">
              Laps{laps.length > 0 ? ` · ${laps.length}` : ''}
            </h2>
            {laps.length > MAX_LAPS_SHOWN ? <span className="tick">Latest {MAX_LAPS_SHOWN}</span> : null}
          </div>
          {shown.length === 0 ? (
            <Card padding="lg">
              <p className="text-sm text-fg-2">Tap Lap while the watch runs to mark a split. The fastest and slowest are picked out once there are two.</p>
            </Card>
          ) : (
            <Card padding="none">
              <ol className="flex flex-col [&>li+li]:border-t [&>li+li]:border-line" data-testid="stopwatch-lap-list">
                {shown.map((lap) => {
                  const fastest = extremes?.fastest === lap.number
                  const slowest = extremes?.slowest === lap.number
                  return (
                    <li key={lap.number} className="flex min-h-14 items-center gap-3 px-4 py-2">
                      <span className="w-12 shrink-0 font-mono text-xs text-fg-2">{String(lap.number).padStart(2, '0')}</span>
                      <span className="display text-2xl leading-none text-fg" style={steady}>
                        {formatStopwatch(lap.lapMs)}
                      </span>
                      <span className="flex min-w-0 flex-1 justify-start">
                        {fastest ? (
                          <StatusPill tone="mint" size="sm">
                            Fastest
                          </StatusPill>
                        ) : slowest ? (
                          <StatusPill variant="outline" size="sm">
                            Slowest
                          </StatusPill>
                        ) : null}
                      </span>
                      <span className="shrink-0 font-mono text-xs text-fg-2" style={steady}>
                        {formatStopwatch(lap.totalMs)}
                      </span>
                    </li>
                  )
                })}
              </ol>
            </Card>
          )}
        </section>
      </div>
    </Screen>
  )
}
