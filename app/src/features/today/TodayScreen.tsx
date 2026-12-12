import { Settings as SettingsIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { useLatestWeight, useLive, useSettingsLoaded } from '@/data/hooks'
import { bodyRepo, settingsRepo } from '@/data/repos'
import type { Settings, WeightUnit } from '@/data/types'
import { fromDisplayWeight, round, toDisplayWeight } from '@/domain/units'
import { formatDate, formatWeight } from '@/ui/format'
import { IconButton } from '@/ui/IconButton'
import { NumberPad } from '@/ui/NumberPad'
import { TabScreen } from '@/ui/Screen'
import { toast } from '@/ui/toast'
import { BodyCard } from './components/BodyCard'
import { FreshnessCard } from './components/FreshnessCard'
import { FuelCard } from './components/FuelCard'
import { InsightsFeed } from './components/InsightsFeed'
import { QuickActions } from './components/QuickActions'
import { ReadinessHero } from './components/ReadinessHero'
import { TrainingCard } from './components/TrainingCard'
import { WeekCard } from './components/WeekCard'
import { useTodayData } from './useTodayData'

/**
 * `/`: the dashboard. Until the first-run flow is done it hands over to
 * `/onboarding`.
 *
 * The decision waits for settings to have been read (`useSettingsLoaded()`),
 * and it is taken on the row from a single query. `useSettings()` is a second,
 * separate subscription that can still be handing out defaults for a render
 * after the first reports "loaded", which would send a returning owner to
 * onboarding.
 */
export function Component() {
  const loaded = useSettingsLoaded()
  const settings = useLive(() => settingsRepo.get(), ['today', 'settings'])
  if (!loaded || !settings) return <div className="h-full bg-ground" aria-busy />
  if (settings.onboardedAt === undefined) return <Navigate to="/onboarding" replace />
  return <Today settings={settings} />
}

/**
 * "How am I, and what do I do today" in the first screen: readiness, the
 * next workout with Start, and the four quick actions. Below it, the week,
 * fuel, body, muscle freshness and the insights feed.
 */
function Today({ settings }: { settings: Settings }) {
  const data = useTodayData(settings)
  const { today } = data
  const [weightPad, setWeightPad] = useState(false)

  return (
    <TabScreen
      title="Today"
      eyebrow={formatDate(today, 'weekday')}
      actions={
        <IconButton asChild label="Settings">
          <Link to="/settings">
            <SettingsIcon />
          </Link>
        </IconButton>
      }
    >
      <div className="stagger flex flex-col gap-3">
        <ReadinessHero readiness={data.readiness} checkin={data.checkin} yesterday={data.readinessYesterday} />
        <TrainingCard plan={data.plan} duration={data.duration} recovery={data.recovery} exercises={data.exercises} settings={settings} />
        <QuickActions onLogWeight={() => setWeightPad(true)} />
        <WeekCard week={data.week} streak={data.streak} unit={settings.units.weight} />
        <FuelCard nutrition={data.nutrition} weightKg={data.latestWeightKg} today={today} settings={settings} />
        <BodyCard
          weight={data.weight}
          scan={data.scan}
          goal={data.nutrition?.targets?.goal}
          today={today}
          settings={settings}
          onLogWeight={() => setWeightPad(true)}
        />
        <FreshnessCard recovery={data.recovery} />
        <InsightsFeed insights={data.insights} hasHistory={data.hasHistory} />
      </div>

      <WeightPad open={weightPad} onOpenChange={setWeightPad} unit={settings.units.weight} />
    </TabScreen>
  )
}

/** The quick weigh-in: the keypad opens on the last weight, Done logs today's. */
function WeightPad({ open, onOpenChange, unit }: { open: boolean; onOpenChange: (open: boolean) => void; unit: WeightUnit }) {
  const latestKg = useLatestWeight()
  const [typed, setTyped] = useState<number | null>(null)
  // Fill the pad with the last weight each time it opens.
  const [wasOpen, setWasOpen] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setTyped(latestKg ? round(toDisplayWeight(latestKg, unit), 1) : null)
  }

  const save = (): void => {
    if (typed == null || !(typed > 0)) return
    const kg = fromDisplayWeight(typed, unit)
    bodyRepo
      .logWeight(kg)
      .then(() => toast(`Weight logged: ${formatWeight(kg, unit, { maxDecimals: 1 })}`))
      .catch(() => toast.error('Could not save the weight'))
  }

  return (
    <NumberPad
      open={open}
      onOpenChange={onOpenChange}
      label="Body weight · today"
      unit={unit}
      value={typed}
      onChange={setTyped}
      step={unit === 'kg' ? 0.1 : 0.2}
      decimals={1}
      min={0}
      max={unit === 'kg' ? 400 : 880}
      hint={latestKg ? `Last logged ${formatWeight(latestKg, unit, { maxDecimals: 1 })}` : 'One weight a day: logging again replaces it.'}
      onDone={save}
    />
  )
}
