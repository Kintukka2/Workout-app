import { useMemo, useState } from 'react'
import { useExercises } from '@/data/library'
import type { CustomExerciseInput } from '@/data/repos'
import { EQUIPMENT, TRACKING_TYPES } from '@/data/types'
import type { EquipmentId, Exercise, MuscleId, TrackingType } from '@/data/types'
import { Button } from '@/ui/Button'
import { Select } from '@/ui/Select'
import { TextField } from '@/ui/TextField'
import { EQUIPMENT_ORDER, TRACKING_LABELS } from './labels'
import { MuscleFigure } from './MuscleFigure'
import { MuscleSelectField } from './MuscleSelectField'
import { exerciseLevels } from './muscles'

export interface CustomExerciseFormProps {
  /** Values to start from: a name typed into search, or the exercise being edited. */
  initial?: Partial<Pick<Exercise, 'id' | 'name' | 'equipment' | 'tracking' | 'primary' | 'secondary'>>
  /** Label of the submit button: "Create exercise", "Save changes". */
  submitLabel: string
  /** Receives the validated fields. The button shows a spinner until it settles. */
  onSubmit: (input: CustomExerciseInput) => Promise<void> | void
  /** The form sits inside a sheet, so its own pickers open as nested sheets. */
  nested?: boolean
}

const EQUIPMENT_OPTIONS = EQUIPMENT_ORDER.map((id) => ({ value: id, label: EQUIPMENT[id].name }))
const TRACKING_OPTIONS = TRACKING_TYPES.map((id) => ({
  value: id,
  label: TRACKING_LABELS[id].name,
  description: TRACKING_LABELS[id].summary,
}))

/** How an exercise is most likely measured, from its equipment. */
function trackingFor(equipment: EquipmentId): TrackingType {
  if (equipment === 'bodyweight' || equipment === 'suspension' || equipment === 'stability_ball') return 'bodyweight_reps'
  if (equipment === 'band') return 'reps_only'
  if (equipment === 'cardio_machine') return 'distance_duration'
  return 'weight_reps'
}

/**
 * The fields of a custom exercise: name, equipment, how it is measured and
 * the muscles it trains, with the figure lighting up as muscles are chosen.
 * Used inside the picker and from the library.
 */
export function CustomExerciseForm({ initial, submitLabel, onSubmit, nested }: CustomExerciseFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [equipment, setEquipment] = useState<EquipmentId | null>(initial?.equipment ?? null)
  const [tracking, setTracking] = useState<TrackingType>(initial?.tracking ?? 'weight_reps')
  const [trackingChosen, setTrackingChosen] = useState(initial?.tracking !== undefined)
  const [primary, setPrimary] = useState<MuscleId[]>(initial?.primary ?? [])
  const [secondary, setSecondary] = useState<MuscleId[]>(initial?.secondary ?? [])
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)

  const existing = useExercises({ includeArchived: true, includeHidden: true })
  const nameTaken = useMemo(() => {
    const wanted = name.trim().toLowerCase()
    if (!wanted || !existing) return false
    return existing.some((exercise) => exercise.id !== initial?.id && exercise.name.toLowerCase() === wanted)
  }, [existing, name, initial?.id])

  const nameError = !name.trim() ? 'Give the exercise a name.' : nameTaken ? 'An exercise with this name already exists.' : undefined
  const equipmentError = equipment === null ? 'Choose what it is done with.' : undefined
  const primaryError = primary.length === 0 ? 'Choose at least one muscle.' : undefined
  const invalid = Boolean(nameError || equipmentError || primaryError)

  const submit = async () => {
    setSubmitted(true)
    if (invalid || equipment === null || saving) return
    setSaving(true)
    try {
      await onSubmit({ name: name.trim(), equipment, tracking, primary, secondary })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <TextField
        label="Name"
        value={name}
        onChange={setName}
        placeholder="Landmine Press"
        autoCapitalize="words"
        autoComplete="off"
        enterKeyHint="done"
        maxLength={60}
        error={submitted || nameTaken ? nameError : undefined}
      />
      <Select
        label="Equipment"
        value={equipment}
        onChange={(next) => {
          setEquipment(next)
          if (!trackingChosen) setTracking(trackingFor(next))
        }}
        options={EQUIPMENT_OPTIONS}
        placeholder="Barbell, dumbbell, machine…"
        searchable={false}
        nested={nested}
        error={submitted ? equipmentError : undefined}
      />
      <Select
        label="Measured by"
        title="Measured by"
        value={tracking}
        onChange={(next) => {
          setTracking(next)
          setTrackingChosen(true)
        }}
        options={TRACKING_OPTIONS}
        searchable={false}
        nested={nested}
        hint="Decides which numbers a set records."
      />

      <div className="flex items-start gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <MuscleSelectField
            label="Primary muscles"
            title="Primary muscles"
            description="The one or two prime movers. Each counts a full set."
            value={primary}
            onChange={(next) => {
              setPrimary(next)
              setSecondary((current) => current.filter((muscle) => !next.includes(muscle)))
            }}
            max={2}
            placeholder="Up to two"
            nested={nested}
            error={submitted ? primaryError : undefined}
          />
          <MuscleSelectField
            label="Secondary muscles"
            title="Secondary muscles"
            description="Muscles that assist. Each counts half a set."
            value={secondary}
            onChange={setSecondary}
            unavailable={primary}
            placeholder="Optional"
            nested={nested}
          />
        </div>
        <div className="hl mt-[1.625rem] grid shrink-0 place-items-center rounded-md border border-line bg-black px-3 py-2.5">
          <MuscleFigure levels={exerciseLevels(primary, secondary)} height={118} />
        </div>
      </div>

      <Button type="submit" variant="primary" block loading={saving} className="mt-2">
        {submitLabel}
      </Button>
    </form>
  )
}
