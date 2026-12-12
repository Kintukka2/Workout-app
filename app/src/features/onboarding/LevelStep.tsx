import { EXPERIENCE_LEVELS, TRAINING_GOAL_LABELS, TRAINING_GOALS, type ExperienceLevel } from '@/data/types'
import { Chip } from '@/ui/Chip'
import { MAX_GOALS, toggleGoal, type Draft } from './onboarding'
import { Field, OptionCard } from './parts'

const LEVELS: Record<ExperienceLevel, { name: string; summary: string }> = {
  beginner: { name: 'Beginner', summary: 'New to lifting, or under a year of steady training.' },
  intermediate: { name: 'Intermediate', summary: 'One to three years. Progress comes week to week.' },
  advanced: { name: 'Advanced', summary: 'Three years or more. Progress comes in blocks.' },
}

export interface LevelStepProps {
  draft: Draft
  update: (patch: Partial<Draft>) => void
}

/** Training experience and up to three goals, the first being the main one. */
export function LevelStep({ draft, update }: LevelStepProps) {
  const full = draft.goals.length >= MAX_GOALS
  return (
    <>
      <Field label="Experience">
        <div role="radiogroup" aria-label="Experience" className="flex flex-col gap-2.5">
          {EXPERIENCE_LEVELS.map((level) => (
            <OptionCard
              key={level}
              title={LEVELS[level].name}
              description={LEVELS[level].summary}
              selected={draft.experience === level}
              onSelect={() => update({ experience: level })}
            />
          ))}
        </div>
      </Field>

      <Field label="Goals" hint={`${draft.goals.length} of ${MAX_GOALS}`}>
        <div role="group" aria-label="Goals" className="flex flex-wrap gap-2">
          {TRAINING_GOALS.map((goal) => {
            const order = draft.goals.indexOf(goal)
            const selected = order !== -1
            return (
              <Chip
                key={goal}
                selected={selected}
                disabled={!selected && full}
                onClick={() => update({ goals: toggleGoal(draft.goals, goal) })}
                leading={
                  selected ? (
                    <span aria-hidden className="-ml-1 grid size-5 place-items-center rounded-full bg-ink font-mono text-micro font-medium text-fg">
                      {order + 1}
                    </span>
                  ) : undefined
                }
              >
                {TRAINING_GOAL_LABELS[goal]}
                {order === 0 ? <span className="sr-only"> (main goal)</span> : null}
              </Chip>
            )
          })}
        </div>
        <p className="mt-3 text-sm text-fg-2">Pick up to three. The first one you pick is the main goal.</p>
      </Field>
    </>
  )
}
