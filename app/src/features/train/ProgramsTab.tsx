import { useMemo } from 'react'
import { Link } from 'react-router'
import { useActiveProgram, usePrograms } from '@/data/hooks'
import { PROGRAM_TEMPLATES } from '@/data/library/programs'
import type { ActiveProgram, Program } from '@/data/types'
import { TRAINING_GOAL_LABELS } from '@/data/types'
import { programProgress, programSessionCount, programTitle } from '@/domain/program'
import { Card } from '@/ui/Card'
import { haptics } from '@/ui/haptics'
import { ProgressBar } from '@/ui/ProgressBar'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { StatusPill } from '@/ui/StatusPill'
import { findAdded, LEVEL_LABELS } from './programs'
import { useLastKnown } from './useLastKnown'

/**
 * The built-in programs, each marked when it has been added or is the one
 * running, followed by any other programs the user holds.
 */
export function ProgramsTab() {
  const programs = useLastKnown('programs', usePrograms())
  const active = useLastKnown('activeProgram', useActiveProgram())

  const others = useMemo(() => {
    const templateIds = new Set(PROGRAM_TEMPLATES.map((template) => template.id))
    return (programs ?? []).filter((program) => !program.templateId || !templateIds.has(program.templateId))
  }, [programs])

  if (programs === undefined || active === undefined) {
    return (
      <SkeletonGroup label="Loading programs" className="flex flex-col gap-3">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-[172px] rounded-lg" />
        ))}
      </SkeletonGroup>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-pretty text-fg-2">
        A program is a schedule of routines over several weeks. Adding one puts its routines in a folder and lines up
        the next workout for you.
      </p>
      <div className="stagger flex flex-col gap-3">
        {PROGRAM_TEMPLATES.map((template) => {
          const added = findAdded(programs, template.id)
          return (
            <ProgramCard
              key={template.id}
              to={`/train/program/${template.id}`}
              name={programTitle(template.name)}
              description={template.description}
              tags={[LEVEL_LABELS[template.level], TRAINING_GOAL_LABELS[template.goal]]}
              daysPerWeek={template.daysPerWeek}
              weeks={template.weeks}
              sessions={added ? programSessionCount(added) : template.weeks * template.daysPerWeek}
              added={added}
              active={active}
            />
          )
        })}
        {others.map((program) => (
          <ProgramCard
            key={program.id}
            to={`/train/program/${program.id}`}
            name={programTitle(program.name)}
            description={program.description}
            tags={[program.level ? LEVEL_LABELS[program.level] : undefined, program.goal ? TRAINING_GOAL_LABELS[program.goal] : undefined].filter(
              (tag): tag is string => tag !== undefined,
            )}
            daysPerWeek={Math.max(0, ...program.weeks.map((week) => week.days.length))}
            weeks={program.weeks.length}
            sessions={programSessionCount(program)}
            added={program}
            active={active}
          />
        ))}
      </div>
    </div>
  )
}

interface ProgramCardProps {
  to: string
  name: string
  description?: string | undefined
  tags: string[]
  daysPerWeek: number
  weeks: number
  /** Workouts in one run of the program. */
  sessions: number
  /** The stored program, once added. */
  added: Program | undefined
  active: ActiveProgram | null
}

function ProgramCard({ to, name, description, tags, daysPerWeek, weeks, sessions, added, active }: ProgramCardProps) {
  const running = added !== undefined && active?.programId === added.id
  const progress = running && active ? programProgress(added, active) : undefined
  return (
    <Card asChild interactive padding="none" variant={running ? 'raised' : 'flat'}>
      <Link to={to} className="block p-4" onClick={() => haptics.tap()}>
        <div className="flex items-start justify-between gap-3">
          <h3 className="heading min-w-0 text-xl leading-6 text-balance">{name}</h3>
          {running ? (
            <StatusPill tone="accent">Active</StatusPill>
          ) : added ? (
            <StatusPill dot={false}>Added</StatusPill>
          ) : null}
        </div>
        {description ? <p className="mt-1.5 line-clamp-2 text-sm text-pretty text-fg-2">{description}</p> : null}
        {tags.length > 0 ? <p className="tick mt-2.5 truncate">{tags.join(' · ')}</p> : null}

        <dl className="mt-3.5 grid grid-cols-3 gap-2 border-t border-line pt-3">
          <Figure value={daysPerWeek} label="Days a week" />
          <Figure value={weeks} label="Weeks" />
          <Figure value={sessions} label="Workouts" />
        </dl>

        {progress ? (
          <ProgressBar
            size="xs"
            value={progress.done}
            max={Math.max(1, progress.total)}
            label={`Week ${progress.week} of ${progress.weeks}`}
            valueLabel={`${progress.done} / ${progress.total}`}
            className="mt-3.5"
          />
        ) : null}
      </Link>
    </Card>
  )
}

function Figure({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex min-w-0 flex-col-reverse">
      <dt className="tick mt-1.5 truncate">{label}</dt>
      <dd className="display text-2xl leading-none text-fg">{value}</dd>
    </div>
  )
}
