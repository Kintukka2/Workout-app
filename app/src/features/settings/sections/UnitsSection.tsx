import { useSettings } from '@/data/hooks'
import { settingsRepo } from '@/data/repos'
import type { TimeFormat, UnitPrefs } from '@/data/types'
import { Card } from '@/ui/Card'
import { Chip } from '@/ui/Chip'
import {
  formatDate,
  formatDistance,
  formatEnergy,
  formatHeight,
  formatLength,
  formatTime,
  formatVolume,
  formatWeight,
} from '@/ui/format'
import { Screen } from '@/ui/Screen'
import { toast } from '@/ui/toast'
import { Group, Groups } from '../components/Group'
import { SegmentRow } from '../components/rows'
import { hour12Of, timeFormatOf } from '../preferences'

const METRIC: UnitPrefs = { weight: 'kg', length: 'cm', distance: 'km', energy: 'kcal', volume: 'ml' }
const IMPERIAL: UnitPrefs = { weight: 'lb', length: 'in', distance: 'mi', energy: 'kcal', volume: 'fl_oz' }

function sameUnits(a: UnitPrefs, b: UnitPrefs): boolean {
  return a.weight === b.weight && a.length === b.length && a.distance === b.distance && a.volume === b.volume
}

/** A fixed moment for the examples: Saturday 12 December 2026, 18:30. */
const SAMPLE_TS = new Date(2026, 11, 12, 18, 30).getTime()

async function save(action: () => Promise<unknown>): Promise<void> {
  try {
    await action()
  } catch {
    toast.error('Could not save the setting')
  }
}

/** `/settings/units`: display units, first day of the week and clock style. */
export function Component() {
  const settings = useSettings()
  const { units } = settings
  const hour12 = hour12Of(settings)

  // Weight goes through setWeightUnit so an untouched default plate set follows the unit.
  const applySystem = (system: UnitPrefs) =>
    save(async () => {
      await settingsRepo.setWeightUnit(system.weight)
      await settingsRepo.update({ units: { length: system.length, distance: system.distance, volume: system.volume } })
    })

  return (
    <Screen title="Units and formats" eyebrow="Settings" back="/settings">
      <Groups>
        <Card padding="lg" aria-label="Examples in the chosen units">
          <div className="flex items-center justify-between gap-3">
            <span className="eyebrow">Shown as</span>
            <div className="flex gap-2">
              <Chip size="sm" selected={sameUnits(units, METRIC)} onClick={() => void applySystem(METRIC)}>
                Metric
              </Chip>
              <Chip size="sm" selected={sameUnits(units, IMPERIAL)} onClick={() => void applySystem(IMPERIAL)}>
                Imperial
              </Chip>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-x-3 gap-y-4" data-testid="unit-examples">
            <Example label="Load" value={formatWeight(82.5, units.weight)} />
            <Example label="Height" value={formatHeight(178, units.length)} />
            <Example label="Tape" value={formatLength(94.5, units.length)} />
            <Example label="Distance" value={formatDistance(5240, units.distance)} />
            <Example label="Energy" value={formatEnergy(2340, units.energy)} />
            <Example label="Water" value={formatVolume(750, units.volume)} />
          </dl>
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3.5">
            <span className="tick">{formatDate(SAMPLE_TS, 'weekday')}</span>
            <span className="tick">{formatTime(SAMPLE_TS, hour12)}</span>
          </div>
        </Card>

        <Group eyebrow="Units" footnote="Everything is stored in metric units and converted for display, so switching never changes your data.">
          <SegmentRow
            title="Weight"
            subtitle="Loads and body weight"
            value={units.weight}
            onChange={(weight) => void save(() => settingsRepo.setWeightUnit(weight))}
            options={[
              { value: 'kg', label: 'kg' },
              { value: 'lb', label: 'lb' },
            ]}
          />
          <SegmentRow
            title="Length"
            subtitle="Height and tape measurements"
            value={units.length}
            onChange={(length) => void save(() => settingsRepo.update({ units: { length } }))}
            options={[
              { value: 'cm', label: 'cm' },
              { value: 'in', label: 'in' },
            ]}
          />
          <SegmentRow
            title="Distance"
            subtitle="Cardio and carries"
            value={units.distance}
            onChange={(distance) => void save(() => settingsRepo.update({ units: { distance } }))}
            options={[
              { value: 'km', label: 'km' },
              { value: 'mi', label: 'mi' },
            ]}
          />
          <SegmentRow
            title="Energy"
            subtitle="Food and expenditure"
            value={units.energy}
            onChange={(energy) => void save(() => settingsRepo.update({ units: { energy } }))}
            options={[
              { value: 'kcal', label: 'kcal' },
              { value: 'kJ', label: 'kJ' },
            ]}
          />
          <SegmentRow
            title="Water"
            subtitle="Drinks and body water"
            value={units.volume}
            onChange={(volume) => void save(() => settingsRepo.update({ units: { volume } }))}
            options={[
              { value: 'ml', label: 'ml' },
              { value: 'fl_oz', label: 'fl oz' },
            ]}
          />
        </Group>

        <Group eyebrow="Formats">
          <SegmentRow
            title="Week starts on"
            subtitle="Calendars, streaks and weekly totals"
            mono={false}
            value={settings.weekStartsOn === 0 ? 'sunday' : 'monday'}
            onChange={(day) => void save(() => settingsRepo.update({ weekStartsOn: day === 'sunday' ? 0 : 1 }))}
            options={[
              { value: 'monday', label: 'Mon' },
              { value: 'sunday', label: 'Sun' },
            ]}
          />
          <SegmentRow<TimeFormat>
            title="Clock"
            subtitle={`Times of day, such as ${formatTime(SAMPLE_TS, hour12)}`}
            mono={false}
            value={timeFormatOf(settings)}
            onChange={(timeFormat) => void save(() => settingsRepo.update({ timeFormat }))}
            options={[
              { value: '24h', label: '24h' },
              { value: '12h', label: '12h' },
            ]}
          />
        </Group>
      </Groups>
    </Screen>
  )
}

function Example({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="tick truncate">{label}</dt>
      <dd className="mt-1 truncate text-base font-medium text-fg">{value}</dd>
    </div>
  )
}
