import { SkipForward } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { useExercise, useSettings } from '@/data/hooks'
import { settingsRepo } from '@/data/repos'
import { useActiveExercise, useActiveWorkout, useNextSet, useRestTimer } from '@/state'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { cn } from '@/ui/cn'
import { formatTimer } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { List } from '@/ui/ListRow'
import { spring } from '@/ui/motion'
import { Ring } from '@/ui/Ring'
import { Sheet } from '@/ui/Sheet'
import { sound } from '@/ui/sound'
import { Stepper } from '@/ui/Stepper'
import { SwitchRow } from '@/ui/Switch'
import { labelSets } from '../lib/fields'
import { setExerciseRest } from '../lib/session'
import { closeSheet, openSheet, useSheet } from '../lib/ui'

/** Rest lengths offered when a timer is started by hand, seconds. */
const PRESETS = [30, 60, 90, 120, 180, 300]

/**
 * A countdown, `1:42`. It changes every second, so the digits switch rather
 * than roll. With `dots` the colon is drawn as two square dots, for the
 * dot-matrix face, which has digits only.
 */
function Countdown({ seconds, dots }: { seconds: number; dots?: boolean }) {
  if (!dots || seconds >= 3600) return <>{formatTimer(seconds)}</>
  return (
    <span className="inline-flex items-center">
      {Math.floor(seconds / 60)}
      <span aria-hidden className="mx-[0.14em] flex flex-col gap-[0.22em]">
        <span className="size-[0.1em] bg-current" />
        <span className="size-[0.1em] bg-current" />
      </span>
      {String(seconds % 60).padStart(2, '0')}
    </span>
  )
}

function DockButton({ label, onPress, children, wide }: { label: string; onPress: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => {
        haptics.tap()
        onPress()
      }}
      className={cn(
        'press hit relative grid h-11 shrink-0 place-items-center rounded-full border border-line-strong bg-white/6 font-mono text-sm font-medium text-fg active:bg-white/14',
        wide ? 'px-4' : 'w-11',
      )}
    >
      {children}
    </button>
  )
}

/**
 * The rest timer, docked above the bottom edge while a rest is running:
 * countdown, a step less, a step more, skip. A tap on the countdown opens it
 * as a sheet.
 */
export function RestDock() {
  const rest = useRestTimer()
  const step = useSettings().restTimer.stepSec
  const { addRest, subtractRest, skipRest } = useActiveWorkout.getState()

  return (
    <AnimatePresence>
      {rest.active ? (
        <motion.div
          key="rest-dock"
          initial={{ y: 28, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 20, opacity: 0, transition: { duration: 0.14, ease: [0.3, 0, 1, 1] } }}
          transition={spring.touch}
          className="pointer-events-none absolute inset-x-3 bottom-[calc(var(--safe-bottom)+0.75rem)] z-(--z-dock)"
        >
          <div
            role="timer"
            aria-label={rest.finished ? 'Rest over' : `Rest, ${formatTimer(rest.remainingSec)} left`}
            data-rest-dock
            data-finished={rest.finished}
            className={cn(
              'glass hl-strong pointer-events-auto relative mx-auto flex h-16 max-w-md items-center gap-1.5 overflow-hidden rounded-full border border-line-strong pr-2.5 pl-2 shadow-float',
              rest.finished && 'wk-rest-done border-cyan/50',
            )}
          >
            {/* The dock fills with the rest that has passed. */}
            <span
              aria-hidden
              className="absolute inset-0 origin-left bg-cyan/10 transition-transform duration-300 ease-linear"
              style={{ transform: `scaleX(${rest.progress})` }}
            />
            <button
              type="button"
              aria-label="Open the rest timer"
              onClick={() => {
                haptics.tap()
                openSheet({ kind: 'rest' })
              }}
              className="press relative flex min-w-0 flex-1 items-center gap-3 rounded-full py-1 text-left"
            >
              <Ring value={1 - rest.progress} tone="cyan" size={44} thickness={4} label="Rest left" />
              <span className="min-w-0">
                <span aria-hidden className="display block text-2xl leading-none text-fg">
                  {rest.finished ? '0:00' : <Countdown seconds={rest.remainingSec} />}
                </span>
                <span className="tick mt-1 block truncate">
                  {rest.finished ? 'Rest over' : `Rest · of ${formatTimer(Math.round(rest.totalSec))}`}
                </span>
              </span>
            </button>
            <DockButton label={`${step} seconds less`} onPress={() => subtractRest(step)}>
              −{step}
            </DockButton>
            <DockButton label={`${step} seconds more`} onPress={() => addRest(step)}>
              +{step}
            </DockButton>
            <DockButton label="Skip rest" onPress={skipRest} wide>
              Skip
            </DockButton>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

/** The rest timer as a sheet: the ring, the same controls at full size, and the settings that go with it. */
export function RestSheet() {
  const { open } = useSheet('rest')
  const rest = useRestTimer()
  const settings = useSettings()
  const step = settings.restTimer.stepSec
  const prefs = useActiveWorkout((state) => state.workout?.prefs)
  const next = useNextSet()
  const timerEntry = useActiveExercise(rest.timer?.exerciseId)
  const nextEntry = useActiveExercise(next?.exerciseId)
  // The rest length shown is that of the exercise being rested from, or the one coming up.
  const entry = timerEntry ?? nextEntry
  const entryName = useExercise(entry?.exerciseId)?.name
  const nextName = useExercise(nextEntry?.exerciseId)?.name
  const nextLabel = nextEntry && next ? labelSets(nextEntry.sets)[next.setIndex]?.name : undefined
  const { addRest, subtractRest, skipRest, startRest } = useActiveWorkout.getState()
  const defaultSec = prefs?.defaultRestSec ?? settings.restTimer.defaultSec
  const entryRest = entry?.restSec ?? defaultSec

  // Starting or ending a rest swaps the controls in the middle of the sheet. A
  // second tap that was already on its way must not land on the new ones.
  const swappedAt = useRef(0)
  useEffect(() => {
    swappedAt.current = performance.now()
  }, [rest.active])
  const settled = (action: () => void) => () => {
    if (performance.now() - swappedAt.current > 350) action()
  }

  return (
    <Sheet open={open} onOpenChange={(value) => !value && closeSheet()} title="Rest timer" hideHeader>
      <div className="flex flex-col items-center pt-4">
        <Ring
          value={rest.active ? 1 - rest.progress : 0}
          tone="cyan"
          size={232}
          thickness={8}
          label={rest.active ? `Rest, ${formatTimer(rest.remainingSec)} left` : 'No rest running'}
        >
          <span className="eyebrow">{rest.active ? (rest.finished ? 'Rest over' : 'Rest') : 'Rest timer'}</span>
          <span className="dot mt-2 text-5xl leading-none text-fg" aria-live="off">
            <Countdown dots seconds={rest.active ? (rest.finished ? 0 : rest.remainingSec) : entryRest} />
          </span>
          <span className="tick mt-2.5 normal-case">
            {rest.active ? `of ${formatTimer(Math.round(rest.totalSec))}` : 'ready'}
          </span>
        </Ring>

        {nextName && nextLabel ? (
          <p className="mt-4 max-w-full truncate text-sm text-fg-2">
            <span className="tick mr-2">Next</span>
            <span className="font-medium text-fg">{nextName}</span> · {nextLabel}
          </p>
        ) : null}

        {rest.active ? (
          <div className="mt-5 grid w-full grid-cols-3 gap-2">
            <Button onClick={settled(() => subtractRest(step))} aria-label={`${step} seconds less`} className="font-mono">
              −{step}
            </Button>
            <Button onClick={settled(skipRest)} leading={<SkipForward className="size-4" />}>
              Skip
            </Button>
            <Button onClick={settled(() => addRest(step))} aria-label={`${step} seconds more`} className="font-mono">
              +{step}
            </Button>
          </div>
        ) : (
          <div className="mt-5 flex w-full flex-wrap justify-center gap-2" role="group" aria-label="Start a rest">
            {PRESETS.map((seconds) => (
              <Chip
                key={seconds}
                onClick={settled(() => {
                  sound.unlock()
                  startRest(seconds)
                })}
              >
                {formatTimer(seconds)}
              </Chip>
            ))}
          </div>
        )}
      </div>

      {entry ? (
        <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4">
          <div className="min-w-0">
            <div className="eyebrow">Rest after each set</div>
            <div className="mt-1 truncate text-sm text-fg-2">{entryName ?? 'This exercise'}</div>
          </div>
          <Stepper
            label="Rest after each set"
            value={entryRest}
            onChange={(value) => setExerciseRest(entry.id, value)}
            step={15}
            min={0}
            max={900}
            format={(value) => (value === 0 ? 'Off' : formatTimer(value))}
          />
        </div>
      ) : null}

      <List variant="plain" className="mt-4 border-t border-line">
        <SwitchRow
          title="Sound at zero"
          checked={settings.restTimer.sound}
          onChange={(value) => {
            if (value) sound.unlock()
            void settingsRepo.update({ restTimer: { sound: value } })
          }}
        />
        <SwitchRow
          title="Vibrate at zero"
          checked={settings.restTimer.vibrate}
          onChange={(value) => void settingsRepo.update({ restTimer: { vibrate: value } })}
        />
        <SwitchRow
          title="Keep the screen on"
          subtitle="While a workout is open"
          checked={settings.keepAwake}
          onChange={(value) => void settingsRepo.update({ keepAwake: value })}
        />
      </List>
    </Sheet>
  )
}
