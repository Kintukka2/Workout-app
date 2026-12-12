import { ChartNoAxesColumn, Pin } from 'lucide-react'
import { useState } from 'react'
import { useSettings } from '@/data/hooks'
import { exercisesRepo } from '@/data/repos'
import type { Exercise, ExerciseMeta } from '@/data/types'
import { EQUIPMENT } from '@/data/types'
import { resolveIncrementKg } from '@/domain/progression'
import { fromDisplayWeight, round, toDisplayWeight } from '@/domain/units'
import { BodyMap } from '@/ui/body'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Chip } from '@/ui/Chip'
import { formatDuration, formatWeight } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { List, ListRow } from '@/ui/ListRow'
import { Sheet } from '@/ui/Sheet'
import { Stepper } from '@/ui/Stepper'
import { TextArea } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { CATEGORY_LABELS, TRACKING_LABELS, usesWeight } from './labels'
import { exerciseFrames } from './media'
import { MediaLoop } from './MediaLoop'
import { exerciseLevels, muscleNames } from './muscles'

export interface ExerciseAboutProps {
  exercise: Exercise
  meta: ExerciseMeta | undefined
}

const titleCase = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1)

/**
 * What an exercise is and how to do it: the stills, the muscles on the body
 * map, the user's pinned note, the instructions and tips, and the user's own
 * defaults for it.
 */
export function ExerciseAbout({ exercise, meta }: ExerciseAboutProps) {
  const settings = useSettings()
  const [mediaFailed, setMediaFailed] = useState(false)
  const [editingNote, setEditingNote] = useState(false)
  const [editingRest, setEditingRest] = useState(false)
  const [editingStep, setEditingStep] = useState(false)

  const frames = mediaFailed ? [] : exerciseFrames(exercise)
  const levels = exerciseLevels(exercise.primary, exercise.secondary)
  const unit = settings.units.weight
  const equipmentStepKg = resolveIncrementKg(exercise.equipment, settings.equipment.incrementsKg, unit)
  const facts = [
    exercise.isCustom ? 'Custom' : CATEGORY_LABELS[exercise.category],
    exercise.mechanics ? titleCase(exercise.mechanics) : undefined,
    exercise.force ? titleCase(exercise.force) : undefined,
    exercise.level ? titleCase(exercise.level) : undefined,
    exercise.unilateral ? 'One side at a time' : undefined,
    TRACKING_LABELS[exercise.tracking].name,
  ].filter((fact): fact is string => fact !== undefined)

  return (
    <div className="stagger flex flex-col gap-4">
      {frames.length > 0 ? <MediaLoop frames={frames} name={exercise.name} onError={() => setMediaFailed(true)} /> : null}

      <Card>
        <span className="eyebrow">Muscles</span>
        <div className="mt-3 flex items-center gap-4">
          <BodyMap
            label={`Muscles worked by ${exercise.name}`}
            intensity={levels}
            viewLabels={false}
            height={frames.length > 0 ? 168 : 212}
            formatValue={(value) => (value >= 1 ? 'primary' : value > 0 ? 'secondary' : 'not worked')}
            className="shrink-0"
          />
          <dl className="flex min-w-0 flex-1 flex-col gap-3">
            <div>
              <dt className="tick flex items-center gap-1.5">
                <span aria-hidden className="size-2 rounded-[2px] bg-accent" />
                Primary
              </dt>
              <dd className="mt-1 text-sm text-pretty text-fg">{exercise.primary.length > 0 ? muscleNames(exercise.primary) : 'Not set'}</dd>
            </div>
            {exercise.secondary.length > 0 ? (
              <div>
                <dt className="tick flex items-center gap-1.5">
                  <span aria-hidden className="size-2 rounded-[2px] bg-accent/35" />
                  Secondary
                </dt>
                <dd className="mt-1 text-sm text-pretty text-fg-2">{muscleNames(exercise.secondary)}</dd>
              </div>
            ) : null}
          </dl>
        </div>
        <ul className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-3.5">
          {facts.map((fact) => (
            <li key={fact}>
              <Chip size="sm">{fact}</Chip>
            </li>
          ))}
        </ul>
      </Card>

      <button
        type="button"
        onClick={() => {
          haptics.tap()
          setEditingNote(true)
        }}
        className="press hl flex w-full items-start gap-3 rounded-lg border border-line bg-surface-1 p-4 text-left active:bg-surface-2"
      >
        <span aria-hidden className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[9px] bg-white/7 text-fg">
          <Pin className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="eyebrow block">Pinned note</span>
          {meta?.note ? (
            <span className="mt-1 block text-base text-pretty whitespace-pre-line text-fg">{meta.note}</span>
          ) : (
            <span className="mt-1 block text-sm text-pretty text-fg-2">Add a cue to see with this exercise: a seat setting, a grip, a reminder.</span>
          )}
        </span>
      </button>

      {exercise.instructions.length > 0 ? (
        <section>
          <h2 className="eyebrow mb-3">How to do it</h2>
          <ol className="flex flex-col gap-3.5">
            {exercise.instructions.map((step, index) => (
              <li key={index} className="flex gap-3.5">
                <span aria-hidden className="w-5 shrink-0 pt-[3px] font-mono text-label font-medium text-fg-2">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="min-w-0 flex-1 text-base text-pretty text-fg">{step}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <section>
          <h2 className="eyebrow mb-2">How to do it</h2>
          <p className="text-sm text-pretty text-fg-2">
            No instructions were written for this exercise. The pinned note is a good place for your own.
          </p>
        </section>
      )}

      {exercise.tips && exercise.tips.length > 0 ? (
        <section>
          <h2 className="eyebrow mb-3">Tips</h2>
          <ul className="flex flex-col gap-2.5 rounded-lg border border-line bg-surface-1 p-4">
            {exercise.tips.map((tip, index) => (
              <li key={index} className="flex gap-3">
                <span aria-hidden className="mt-[9px] h-px w-3 shrink-0 bg-fg-3" />
                <span className="min-w-0 flex-1 text-sm text-pretty text-fg-2">{tip}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h2 className="eyebrow mb-3">Your defaults</h2>
        <List>
          <ListRow
            title="Rest between sets"
            subtitle={meta?.restSec === undefined ? 'Follows the timer in settings' : undefined}
            trailing={<span className="font-medium text-fg">{formatDuration(meta?.restSec ?? settings.restTimer.defaultSec, 'clock')}</span>}
            onClick={() => setEditingRest(true)}
            chevron
          />
          {usesWeight(exercise.tracking) ? (
            <ListRow
              title="Weight step"
              subtitle={meta?.incrementKg === undefined ? `Follows ${EQUIPMENT[exercise.equipment].name.toLowerCase()} equipment` : undefined}
              trailing={<span className="font-medium text-fg">{formatWeight(meta?.incrementKg ?? equipmentStepKg, unit)}</span>}
              onClick={() => setEditingStep(true)}
              chevron
            />
          ) : null}
        </List>
        <p className="mt-2 px-1 text-xs text-pretty text-fg-2">Applied when this exercise is added to a routine or to a workout under way. Routines that already hold it keep their own values.</p>
      </section>

      <List>
        <ListRow
          to={`/stats/exercise/${exercise.id}`}
          leading={
            <span aria-hidden className="grid size-9 place-items-center rounded-[9px] bg-white/7 text-fg">
              <ChartNoAxesColumn className="size-[18px]" />
            </span>
          }
          title="Statistics"
          subtitle="This exercise in the Stats tab"
        />
      </List>

      <NoteSheet open={editingNote} onOpenChange={setEditingNote} exerciseId={exercise.id} note={meta?.note ?? ''} />
      <RestDefaultSheet
        open={editingRest}
        onOpenChange={setEditingRest}
        exerciseId={exercise.id}
        value={meta?.restSec}
        settingsSec={settings.restTimer.defaultSec}
      />
      <StepDefaultSheet
        open={editingStep}
        onOpenChange={setEditingStep}
        exerciseId={exercise.id}
        valueKg={meta?.incrementKg}
        equipmentStepKg={equipmentStepKg}
        unit={unit}
      />
    </div>
  )
}

// --- sheets ----------------------------------------------------------------------

function NoteSheet({ open, onOpenChange, exerciseId, note }: { open: boolean; onOpenChange: (open: boolean) => void; exerciseId: string; note: string }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Pinned note" description="Shown with this exercise wherever it appears.">
      {/* Mounted with the sheet, so each opening starts from the saved note. */}
      <NoteForm exerciseId={exerciseId} note={note} onDone={() => onOpenChange(false)} />
    </Sheet>
  )
}

function NoteForm({ exerciseId, note, onDone }: { exerciseId: string; note: string; onDone: () => void }) {
  const [text, setText] = useState(note)
  const save = async (value: string) => {
    try {
      await exercisesRepo.setNote(exerciseId, value)
      haptics.success()
      onDone()
    } catch {
      toast.error('Could not save the note')
    }
  }
  return (
    <div className="flex flex-col gap-4 pt-1">
      <TextArea label="Note" value={text} onChange={setText} placeholder="Seat at 4. Elbows tucked. Pause on the chest." rows={4} maxLength={500} autoFocus />
      <div className="flex gap-2">
        {note ? (
          <Button variant="ghost" className="shrink-0" onClick={() => void save('')}>
            Clear
          </Button>
        ) : null}
        <Button variant="primary" className="min-w-0 flex-1" disabled={text.trim() === note.trim()} onClick={() => void save(text)}>
          Save note
        </Button>
      </div>
    </div>
  )
}

const REST_PRESETS = [60, 90, 120, 180, 240, 300]

interface RestDefaultSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  exerciseId: string
  value: number | undefined
  settingsSec: number
}

function RestDefaultSheet({ open, onOpenChange, exerciseId, value, settingsSec }: RestDefaultSheetProps) {
  const set = (restSec: number | undefined) => void exercisesRepo.setDefaults(exerciseId, { restSec })
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Rest between sets"
      description="Your usual rest for this exercise."
      footer={
        <Button block onClick={() => onOpenChange(false)}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col items-center gap-5 pt-2 pb-1">
        <Stepper
          label="Rest"
          size="lg"
          value={value ?? settingsSec}
          step={15}
          min={15}
          max={900}
          format={(seconds) => formatDuration(seconds, 'clock')}
          onChange={set}
        />
        <div className="flex flex-wrap justify-center gap-2" data-vaul-no-drag>
          {REST_PRESETS.map((seconds) => (
            <Chip key={seconds} selected={value === seconds} onClick={() => set(seconds)}>
              {formatDuration(seconds, 'clock')}
            </Chip>
          ))}
        </div>
        <div className="flex w-full items-center justify-between gap-3 border-t border-line pt-4">
          <p className="min-w-0 text-sm text-fg-2">
            {value === undefined ? 'Following settings' : 'Settings'}: {formatDuration(settingsSec, 'clock')}
          </p>
          <Button size="sm" variant="ghost" disabled={value === undefined} onClick={() => set(undefined)}>
            Follow settings
          </Button>
        </div>
      </div>
    </Sheet>
  )
}

/** Weight steps offered, in the display unit. */
const STEPS = { kg: [0.5, 1, 1.25, 2, 2.5, 5, 10], lb: [1, 2.5, 5, 10, 20] } as const

interface StepDefaultSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  exerciseId: string
  valueKg: number | undefined
  equipmentStepKg: number
  unit: 'kg' | 'lb'
}

function StepDefaultSheet({ open, onOpenChange, exerciseId, valueKg, equipmentStepKg, unit }: StepDefaultSheetProps) {
  const set = (incrementKg: number | undefined) => void exercisesRepo.setDefaults(exerciseId, { incrementKg })
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Weight step"
      description="The smallest jump you can make on this exercise: a pair of small plates, the next dumbbell, a machine's pin."
      footer={
        <Button block onClick={() => onOpenChange(false)}>
          Done
        </Button>
      }
    >
      <div className="flex flex-wrap gap-2 pt-1 pb-1" data-vaul-no-drag>
        <Chip selected={valueKg === undefined} onClick={() => set(undefined)}>
          Auto · {formatWeight(equipmentStepKg, unit)}
        </Chip>
        {STEPS[unit].map((value) => (
          <Chip
            key={value}
            selected={valueKg !== undefined && Math.abs(toDisplayWeight(valueKg, unit) - value) < 0.01}
            onClick={() => set(round(fromDisplayWeight(value, unit), 4))}
          >
            {formatWeight(fromDisplayWeight(value, unit), unit)}
          </Chip>
        ))}
      </div>
    </Sheet>
  )
}
