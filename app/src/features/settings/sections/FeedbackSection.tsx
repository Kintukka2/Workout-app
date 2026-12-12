import { Vibrate, Volume2, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSettings } from '@/data/hooks'
import { settingsRepo } from '@/data/repos'
import type { SettingsPatch } from '@/data/types'
import { Chip } from '@/ui/Chip'
import { haptics } from '@/ui/haptics'
import { IconTile } from '@/ui/IconTile'
import { Screen } from '@/ui/Screen'
import { sound } from '@/ui/sound'
import { StatusPill } from '@/ui/StatusPill'
import { SwitchRow } from '@/ui/Switch'
import { toast } from '@/ui/toast'
import { Group, Groups } from '../components/Group'
import { reducedMotionOf } from '../preferences'
import { applyReducedMotion } from '../startup'

function update(patch: SettingsPatch): void {
  settingsRepo.update(patch).catch(() => toast.error('Could not save the setting'))
}

function useSystemReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])
  return reduced
}

const HAPTIC_TESTS = [
  { label: 'Tap', fire: () => haptics.tap() },
  { label: 'Select', fire: () => haptics.select() },
  { label: 'Success', fire: () => haptics.success() },
  { label: 'Warning', fire: () => haptics.warning() },
] as const

const SOUND_TESTS = [
  { label: 'Tick', fire: () => sound.tick() },
  { label: 'Start', fire: () => sound.start() },
  { label: 'Rest over', fire: () => sound.done() },
  { label: 'Finished', fire: () => sound.complete() },
] as const

/** `/settings/feedback`: haptics, sounds and motion. */
export function Component() {
  const settings = useSettings()
  const systemReduced = useSystemReducedMotion()
  const reduced = reducedMotionOf(settings)

  // The modules are switched here as well as by the shell's start-up hook, so
  // the change is felt on the very tap that makes it.
  const setHaptics = (on: boolean) => {
    haptics.setEnabled(on)
    if (on) haptics.success()
    update({ haptics: on })
  }
  const setSound = (on: boolean) => {
    sound.setEnabled(on)
    if (on) {
      sound.unlock()
      sound.start()
    }
    update({ sound: on })
  }
  const setReduced = (on: boolean) => {
    applyReducedMotion(on)
    update({ reducedMotion: on })
  }

  return (
    <Screen title="Feedback" eyebrow="Settings" back="/settings">
      <Groups>
        <Group eyebrow="Touch" inset="leading" footnote={haptics.isSupported() ? undefined : 'This device does not vibrate, so nothing will be felt here.'}>
          <SwitchRow
            leading={
              <IconTile>
                <Vibrate />
              </IconTile>
            }
            title="Haptics"
            subtitle="A short vibration on taps, saves and timers"
            checked={settings.haptics}
            onChange={setHaptics}
          />
        </Group>

        <TestBench
          label="Try the patterns"
          disabled={!settings.haptics}
          tests={HAPTIC_TESTS}
          before={() => undefined}
        />

        <Group eyebrow="Sound" inset="leading" footnote="Cues are short tones made on the device. They follow the media volume.">
          <SwitchRow
            leading={
              <IconTile>
                <Volume2 />
              </IconTile>
            }
            title="Sounds"
            subtitle="Timer starts, last seconds and finishes"
            checked={settings.sound}
            onChange={setSound}
          />
        </Group>

        <TestBench label="Try the cues" disabled={!settings.sound} tests={SOUND_TESTS} before={() => sound.unlock()} />

        <Group
          eyebrow="Motion"
          inset="leading"
          trailing={systemReduced ? <StatusPill size="sm">System: reduced</StatusPill> : undefined}
          footnote={
            systemReduced
              ? 'This device already asks apps for less motion, so transitions are short whatever this switch says.'
              : "Screens stop sliding and animations finish at once. The device's own reduce-motion setting is always followed."
          }
        >
          <SwitchRow
            leading={
              <IconTile>
                <Zap />
              </IconTile>
            }
            title="Reduce motion"
            subtitle="Fewer and shorter transitions"
            checked={reduced}
            onChange={setReduced}
          />
        </Group>
      </Groups>
    </Screen>
  )
}

interface TestBenchProps {
  label: string
  disabled: boolean
  tests: readonly { label: string; fire: () => void }[]
  /** Runs before each test: unlocking audio from the tap, for example. */
  before: () => void
}

/** A row of chips that fire each pattern, so the setting can be judged by feel and by ear. */
function TestBench({ label, disabled, tests, before }: TestBenchProps) {
  return (
    <div className="-mt-3">
      <div className="tick mb-2 px-1">{label}</div>
      <div className="flex flex-wrap gap-2">
        {tests.map((test) => (
          <Chip
            key={test.label}
            disabled={disabled}
            onClick={() => {
              before()
              test.fire()
            }}
          >
            {test.label}
          </Chip>
        ))}
      </div>
    </div>
  )
}
