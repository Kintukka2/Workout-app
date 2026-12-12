import { Calculator, Database, Info, ListChecks, Ruler, SlidersHorizontal, Smartphone, UserRound, Vibrate } from 'lucide-react'
import type { ReactNode } from 'react'
import { useSettings } from '@/data/hooks'
import type { Settings } from '@/data/types'
import { ageFromBirthYear } from '@/domain/dates'
import { Card } from '@/ui/Card'
import { formatHeight, formatNumber, formatRelativeTime, formatTimer, unitLabel } from '@/ui/format'
import { IconTile } from '@/ui/IconTile'
import { ListRow } from '@/ui/ListRow'
import { Mark } from '@/ui/Logo'
import { Screen } from '@/ui/Screen'
import { StatusPill } from '@/ui/StatusPill'
import { APP_VERSION } from './about/appInfo'
import { Group, Groups } from './components/Group'
import { formatBytes } from './data/files'
import { useStorageFacts } from './data/storage'
import { useBackupStatus, useDataOverview } from './data/useDataOverview'
import { useInstallState } from './install/installPrompt'
import { showRpeOf, timeFormatOf } from './preferences'

function profileSummary(settings: Settings): string {
  const { sex, birthYear, heightCm } = settings.profile
  const parts = [
    sex === 'male' ? 'Male' : sex === 'female' ? 'Female' : undefined,
    birthYear ? `${ageFromBirthYear(birthYear)} y` : undefined,
    heightCm ? formatHeight(heightCm, settings.units.length) : undefined,
  ].filter((part): part is string => part !== undefined)
  return parts.length > 0 ? parts.join(' · ') : 'Sex, age, height and goals'
}

function unitsSummary(settings: Settings): string {
  const { units } = settings
  return [unitLabel(units.weight), unitLabel(units.length), unitLabel(units.energy), timeFormatOf(settings) === '12h' ? '12-hour' : '24-hour'].join(' · ')
}

function trainingSummary(settings: Settings): string {
  return [`Rest ${formatTimer(settings.restTimer.defaultSec)}`, showRpeOf(settings) ? 'RPE on' : 'RPE off', `${settings.equipment.plates.length} plate sizes`].join(
    ' · ',
  )
}

function feedbackSummary(settings: Settings): string {
  if (settings.haptics && settings.sound) return 'Haptics and sounds on'
  if (settings.haptics) return 'Haptics on, sounds off'
  if (settings.sound) return 'Sounds on, haptics off'
  return 'Haptics and sounds off'
}

function tile(icon: ReactNode) {
  return <IconTile>{icon}</IconTile>
}

/** `/settings`: the grouped list every section opens from. */
export function Component() {
  const settings = useSettings()
  const overview = useDataOverview()
  const backup = useBackupStatus(overview)
  const { facts } = useStorageFacts(overview?.rows)
  const install = useInstallState()

  return (
    <Screen title="Settings" back="/">
      <Groups>
        <Card variant="hero" padding="lg" data-testid="settings-hero">
          <div className="flex items-center gap-3">
            <Mark size={36} className="shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <div className="font-display text-xl leading-6 font-semibold tracking-[0.2em]">SOMA</div>
              <div className="tick mt-0.5">Version {APP_VERSION}</div>
            </div>
            <StatusPill>On this device</StatusPill>
          </div>
          <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4">
            <HeroStat label="Workouts" value={overview ? formatNumber(overview.counts.workouts) : '–'} />
            <HeroStat label="Stored" value={facts?.usage !== undefined ? formatBytes(facts.usage) : '–'} />
            <HeroStat
              label="Last backup"
              value={overview ? (overview.lastBackupAt !== undefined ? formatRelativeTime(overview.lastBackupAt) : 'Never') : '–'}
            />
          </dl>
        </Card>

        <Group eyebrow="You" inset="leading">
          <ListRow to="/settings/profile" size="lg" leading={tile(<UserRound />)} title="Profile" subtitle={profileSummary(settings)} />
          <ListRow to="/onboarding" size="lg" leading={tile(<ListChecks />)} title="Set-up" subtitle="Go through the first questions again" />
        </Group>

        <Group eyebrow="Preferences" inset="leading">
          <ListRow to="/settings/units" size="lg" leading={tile(<Ruler />)} title="Units and formats" subtitle={unitsSummary(settings)} />
          <ListRow to="/settings/training" size="lg" leading={tile(<SlidersHorizontal />)} title="Training" subtitle={trainingSummary(settings)} />
          <ListRow to="/settings/feedback" size="lg" leading={tile(<Vibrate />)} title="Feedback" subtitle={feedbackSummary(settings)} />
        </Group>

        <Group eyebrow="Data" inset="leading">
          <ListRow
            to="/settings/data"
            size="lg"
            leading={tile(<Database />)}
            title="Data"
            subtitle="Import, export, storage"
            trailing={
              backup?.due ? (
                <StatusPill tone="amber">Backup due</StatusPill>
              ) : overview?.demoSeededAt !== undefined ? (
                <StatusPill>Demo data</StatusPill>
              ) : undefined
            }
          />
        </Group>

        <Group eyebrow="App" inset="leading">
          <ListRow to="/tools" size="lg" leading={tile(<Calculator />)} title="Tools" subtitle="Calculators and timers" />
          <ListRow
            to="/settings/install"
            size="lg"
            leading={tile(<Smartphone />)}
            title="Install"
            subtitle={install.standalone || install.installed ? 'Installed on this device' : 'Add SOMA to the home screen'}
          />
          <ListRow to="/settings/about" size="lg" leading={tile(<Info />)} title="About" subtitle="Credits, licences and privacy" />
        </Group>
      </Groups>
    </Screen>
  )
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="tick truncate">{label}</dt>
      <dd className="display mt-1 truncate text-2xl leading-7 text-fg">{value}</dd>
    </div>
  )
}
