import { useState } from 'react'
import { useSettings } from '@/data/hooks'
import { settingsRepo } from '@/data/repos'
import {
  ACTIVITY_LEVEL_LABELS,
  ACTIVITY_LEVELS,
  TRAINING_GOAL_LABELS,
  TRAINING_GOALS,
  type ActivityLevel,
  type ExperienceLevel,
  type Profile,
  type Sex,
  type TrainingGoal,
} from '@/data/types'
import { ageFromBirthYear } from '@/domain/dates'
import { cmToFeetInches, feetInchesToCm, round } from '@/domain/units'
import { Chip } from '@/ui/Chip'
import { cn } from '@/ui/cn'
import { formatHeight } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { ListRow } from '@/ui/ListRow'
import { NumberPad } from '@/ui/NumberPad'
import { Screen } from '@/ui/Screen'
import { TextField } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { useToday } from '@/ui/useToday'
import { Group, Groups } from '../components/Group'
import type { Option } from '../components/OptionSheet'
import { ChoiceRow, NumberRow, StepperRow } from '../components/rows'

const EXPERIENCE_OPTIONS: Option<ExperienceLevel>[] = [
  { value: 'beginner', label: 'Beginner', description: 'Under a year of consistent training' },
  { value: 'intermediate', label: 'Intermediate', description: 'One to three years; progress has slowed from the first months' },
  { value: 'advanced', label: 'Advanced', description: 'Several years; progress is planned in blocks' },
]

const ACTIVITY_OPTIONS: Option<ActivityLevel>[] = ACTIVITY_LEVELS.map((level) => ({
  value: level,
  label: ACTIVITY_LEVEL_LABELS[level].name,
  description: ACTIVITY_LEVEL_LABELS[level].summary,
}))

function updateProfile(patch: Partial<Profile>): void {
  settingsRepo.update({ profile: patch }).catch(() => toast.error('Could not save the profile'))
}

/** `/settings/profile`: who the estimates are for. */
export function Component() {
  const settings = useSettings()
  const { profile, units } = settings
  const thisYear = Number(useToday().slice(0, 4))

  return (
    <Screen title="Profile" eyebrow="Settings" back="/settings">
      <Groups>
        <NameField name={profile.name} />

        <Group eyebrow="Body" footnote="Sex, age and height feed the energy, body-fat and strength estimates. They stay on this device.">
          <SexRow sex={profile.sex} />
          <NumberRow
            title="Birth year"
            value={profile.birthYear ?? null}
            onCommit={(birthYear) => {
              if (birthYear == null) return
              if (birthYear < 1900 || birthYear > thisYear - 5) {
                toast.error(`Enter a year between 1900 and ${thisYear - 5}`)
                return
              }
              updateProfile({ birthYear })
            }}
            format={(year) => `${year} · ${ageFromBirthYear(year)} y`}
            max={thisYear}
            hint={profile.birthYear ? `Age ${ageFromBirthYear(profile.birthYear)}` : 'Four digits, for example 1994'}
          />
          <HeightRow heightCm={profile.heightCm} unit={units.length} />
        </Group>

        <Group eyebrow="Training">
          <ChoiceRow
            title="Experience"
            value={profile.experience ?? null}
            onChange={(experience) => updateProfile({ experience })}
            options={EXPERIENCE_OPTIONS}
            sheetDescription="Sets how cautious the first suggestions are."
          />
          <StepperRow
            title="Workouts a week"
            subtitle="The target for streaks"
            value={profile.trainingDaysPerWeek}
            onChange={(trainingDaysPerWeek) => updateProfile({ trainingDaysPerWeek })}
            min={1}
            max={7}
          />
          <ChoiceRow
            title="Activity"
            subtitle="Outside the gym and in it"
            value={profile.activityLevel ?? null}
            onChange={(activityLevel) => updateProfile({ activityLevel })}
            options={ACTIVITY_OPTIONS}
            sheetTitle="Activity level"
            sheetDescription="Used for the daily energy estimate."
          />
        </Group>

        <GoalsGroup goals={profile.goals} />
      </Groups>
    </Screen>
  )
}

/** Two chips rather than a switch: until one is chosen, neither is lit. */
function SexRow({ sex }: { sex: Sex | undefined }) {
  return (
    <div className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5">
      <span className="min-w-0 flex-1 truncate text-base font-medium text-fg">Sex</span>
      <div role="group" aria-label="Sex" className="flex gap-2">
        <Chip selected={sex === 'male'} onClick={() => updateProfile({ sex: 'male' })}>
          Male
        </Chip>
        <Chip selected={sex === 'female'} onClick={() => updateProfile({ sex: 'female' })}>
          Female
        </Chip>
      </div>
    </div>
  )
}

function NameField({ name }: { name: string | undefined }) {
  const [draft, setDraft] = useState(name ?? '')
  // Follow the stored value when it changes underneath (a restore, another tab).
  const [stored, setStored] = useState(name)
  if (name !== stored) {
    setStored(name)
    setDraft(name ?? '')
  }
  const commit = () => {
    const next = draft.trim()
    if (next === (name ?? '')) return
    updateProfile({ name: next === '' ? undefined : next })
  }
  return (
    <TextField
      label="Name"
      value={draft}
      onChange={setDraft}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
      placeholder="Optional"
      autoComplete="off"
      autoCapitalize="words"
      enterKeyHint="done"
      maxLength={40}
    />
  )
}

type HeightField = 'cm' | 'feet' | 'inches'

function HeightRow({ heightCm, unit }: { heightCm: number | undefined; unit: 'cm' | 'in' }) {
  const [field, setField] = useState<HeightField | null>(null)
  const [cm, setCm] = useState<number | null>(null)
  const [feet, setFeet] = useState<number | null>(null)
  const [inches, setInches] = useState<number | null>(null)

  const open = () => {
    if (unit === 'cm') {
      setCm(heightCm !== undefined ? round(heightCm, 1) : null)
      setField('cm')
    } else {
      const parts = heightCm !== undefined ? cmToFeetInches(heightCm) : undefined
      setFeet(parts?.feet ?? null)
      setInches(parts?.inches ?? null)
      setField('feet')
    }
  }

  const commit = () => {
    const next = unit === 'cm' ? cm : feet != null ? feetInchesToCm(feet, inches ?? 0) : null
    if (next == null) return
    if (next < 90 || next > 250) {
      toast.error('That height looks off. Check the number.')
      return
    }
    if (heightCm === undefined || Math.abs(next - heightCm) > 0.01) updateProfile({ heightCm: round(next, 1) })
  }

  const padProps =
    field === 'feet'
      ? { label: 'Height · feet', unit: 'ft', value: feet, onChange: setFeet, max: 8, onNext: () => setField('inches') }
      : field === 'inches'
        ? { label: 'Height · inches', unit: 'in', value: inches, onChange: setInches, max: 11 }
        : { label: 'Height', unit: 'cm', value: cm, onChange: setCm, max: 260, decimals: 1 }

  return (
    <>
      <ListRow
        title="Height"
        chevron
        onClick={open}
        trailing={<span className={cn(heightCm === undefined && 'text-fg-3')}>{heightCm !== undefined ? formatHeight(heightCm, unit) : 'Not set'}</span>}
      />
      <NumberPad
        open={field !== null}
        onOpenChange={(next) => {
          if (!next) setField(null)
        }}
        onDone={commit}
        step={1}
        decimals={0}
        {...padProps}
      />
    </>
  )
}

function GoalsGroup({ goals }: { goals: readonly TrainingGoal[] }) {
  const toggle = (goal: TrainingGoal) => {
    haptics.select()
    const next = goals.includes(goal) ? goals.filter((g) => g !== goal) : [...goals, goal]
    updateProfile({ goals: next })
  }
  return (
    <Group eyebrow="Goals" footnote="Tap in order of priority. The first is the main goal; tap again to remove one.">
      {TRAINING_GOALS.map((goal) => {
        const rank = goals.indexOf(goal)
        const selected = rank >= 0
        return (
          <button
            key={goal}
            type="button"
            role="checkbox"
            aria-checked={selected}
            onClick={() => toggle(goal)}
            className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-(--dur-base) ease-out active:bg-white/5"
          >
            <span
              aria-hidden
              className={cn(
                'grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] font-mono text-label font-medium',
                'transition-[background-color,border-color] duration-(--dur-base) ease-out',
                selected ? 'border-transparent bg-fg text-ink' : 'border-fg-3 text-transparent',
              )}
            >
              {selected ? rank + 1 : ''}
            </span>
            <span className={cn('min-w-0 flex-1 truncate text-base font-medium', selected ? 'text-fg' : 'text-fg-2')}>
              {TRAINING_GOAL_LABELS[goal]}
            </span>
            {rank === 0 ? <span className="tick">Main</span> : null}
          </button>
        )
      })}
    </Group>
  )
}
