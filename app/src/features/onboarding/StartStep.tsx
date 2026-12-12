import { PROGRAM_TEMPLATES, type ProgramTemplate } from '@/data/library/programs'
import type { ExperienceLevel } from '@/data/types'
import { programTitle } from '@/domain/program'
import { StatusPill } from '@/ui/StatusPill'
import { rankPrograms, type Draft, type StartChoice } from './onboarding'
import { Field, OptionCard } from './parts'

const LEVEL_NAME: Record<ExperienceLevel, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }

const meta = (template: ProgramTemplate): string => `${template.daysPerWeek} days · ${template.weeks} weeks · ${LEVEL_NAME[template.level]}`

const isTemplate = (choice: StartChoice | undefined, id: string): boolean => choice?.kind === 'template' && choice.templateId === id

export interface StartStepProps {
  draft: Draft
  choice: StartChoice
  onChoose: (choice: StartChoice) => void
  /** Name of the program already running, when there is one. */
  runningProgram: string | undefined
}

/** A built-in program to follow, ordered by how well it fits the answers, or a blank slate. */
export function StartStep({ draft, choice, onChoose, runningProgram }: StartStepProps) {
  const ranked = rankPrograms(PROGRAM_TEMPLATES, {
    daysPerWeek: draft.daysPerWeek,
    goals: draft.goals,
    ...(draft.experience ? { experience: draft.experience } : {}),
  })

  return (
    <>
      <p className="text-pretty text-base text-fg-2">
        Follow a program, or start with a blank slate. A program lays out each week and moves the weights for you; either way
        everything can be changed later in Train.
      </p>

      <Field label="Start with">
        <div role="radiogroup" aria-label="Starting point" className="flex flex-col gap-2.5">
          {runningProgram ? (
            <OptionCard
              title={`Keep ${programTitle(runningProgram)}`}
              description="The program that is already running carries on from where it is."
              selected={choice.kind === 'keep'}
              onSelect={() => onChoose({ kind: 'keep' })}
            />
          ) : null}
          {ranked.map(({ template, recommended, fit }) => (
            <OptionCard
              key={template.id}
              title={programTitle(template.name)}
              meta={meta(template)}
              description={
                <>
                  {template.description} <span className="text-fg">{fit}</span>
                </>
              }
              badge={
                recommended ? (
                  <StatusPill tone="neutral" size="sm" dot={false}>
                    Best fit
                  </StatusPill>
                ) : undefined
              }
              selected={isTemplate(choice, template.id)}
              onSelect={() => onChoose({ kind: 'template', templateId: template.id })}
            />
          ))}
          <OptionCard
            title="Empty start"
            description="No program. Build your own routines, or log workouts as they come."
            selected={choice.kind === 'empty'}
            onSelect={() => onChoose({ kind: 'empty' })}
          />
        </div>
      </Field>
    </>
  )
}
