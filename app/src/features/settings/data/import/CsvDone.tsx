import { Check } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import type { ImportResult, ImportSource } from '@/data/io'
import { routinesRepo } from '@/data/repos'
import type { Routine } from '@/data/types'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Checkbox } from '@/ui/Checkbox'
import { formatCount, formatDate } from '@/ui/format'
import { List, ListRow } from '@/ui/ListRow'
import { Screen } from '@/ui/Screen'
import { toast } from '@/ui/toast'
import { Groups } from '../../components/Group'
import { IMPORT_SOURCE_LABELS, type ImportSummary } from '../importModel'
import { DoneHero, Figures, FileLine, Notes, type ImportFrame } from './parts'

export interface CsvDoneProps {
  frame: ImportFrame
  source: ImportSource
  fileName: string
  result: ImportResult
  /** Routines that can be created from the most recent session of each workout name. */
  offer: Routine[]
  summary: ImportSummary
}

/** The summary after a CSV import, with the offer to turn the latest sessions into routines. */
export function CsvDone({ frame, source, fileName, result, offer, summary }: CsvDoneProps) {
  const navigate = useNavigate()
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set(offer.map((routine) => routine.id)))
  const [creating, setCreating] = useState(false)
  const [created, setCreated] = useState<number | null>(null)
  const chosen = useMemo(() => offer.filter((routine) => selected.has(routine.id)), [offer, selected])
  const offering = offer.length > 0 && created === null

  const leave = () => {
    const index = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (index > 0) void navigate(-1)
    else void navigate(frame.back, { replace: true })
  }

  const toggle = (id: string, on: boolean) => {
    setSelected((current) => {
      const next = new Set(current)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }

  const createRoutines = async () => {
    if (chosen.length === 0) return
    setCreating(true)
    try {
      const existing = await routinesRepo.list({ includeArchived: true })
      const taken = new Set(existing.map((routine) => routine.name.trim().toLowerCase()))
      let order = existing.reduce((max, routine) => Math.max(max, routine.order), -1) + 1
      let count = 0
      for (const routine of chosen) {
        if (taken.has(routine.name.trim().toLowerCase())) continue
        await routinesRepo.put({ ...routine, order })
        order += 1
        count += 1
      }
      setCreated(count)
      toast.success(`${formatCount(count, 'routine')} created`, { description: 'They are in Train, ready to start.' })
    } catch {
      toast.error('The routines could not be created')
    } finally {
      setCreating(false)
    }
  }

  // The plan's own note about custom exercises is written before the fact ("will be added") and is
  // already a figure above; what remains is what the file reader had to say.
  const notes = result.warnings.filter((warning) => !/will be added as custom/.test(warning))

  const range =
    summary.firstAt !== undefined && summary.lastAt !== undefined ? `${formatDate(summary.firstAt, 'medium')} – ${formatDate(summary.lastAt, 'medium')}` : undefined

  return (
    <Screen
      title={frame.title}
      eyebrow={frame.eyebrow}
      back={false}
      footer={
        offering ? (
          <div className="flex gap-2">
            <Button variant="ghost" className="shrink-0" onClick={leave}>
              Not now
            </Button>
            <Button
              variant="primary"
              className="min-w-0 flex-1"
              disabled={chosen.length === 0}
              loading={creating}
              onClick={() => void createRoutines()}
              data-testid="create-routines"
            >
              Create {formatCount(chosen.length, 'routine')}
            </Button>
          </div>
        ) : (
          <Button variant="primary" block onClick={leave} data-testid="import-finish">
            Done
          </Button>
        )
      }
    >
      <Groups>
        <DoneHero
          count={result.workouts}
          noun={result.workouts === 1 ? 'session imported' : 'sessions imported'}
          caption={range ? `From ${IMPORT_SOURCE_LABELS[source]}, ${range}.` : `From ${IMPORT_SOURCE_LABELS[source]}.`}
        />

        <Card padding="lg" data-testid="import-summary">
          <FileLine kind={source} fileName={fileName} />
          <Figures
            className="mt-4 border-t border-line pt-4"
            items={[
              { label: 'Exercises', value: summary.exercises },
              { label: 'Custom added', value: result.customExercises },
              { label: 'Skipped', value: result.duplicates },
            ]}
          />
          {result.duplicates > 0 ? (
            <p className="mt-3 text-xs text-fg-2">Skipped sessions were already in SOMA, with the same name and start time.</p>
          ) : null}
        </Card>

        {offer.length > 0 ? (
          <section aria-labelledby="import-routines" data-testid="routine-offer">
            <h2 id="import-routines" className="eyebrow mb-2.5 px-1">
              Routines from your latest sessions
            </h2>
            {created === null ? (
              <>
                <List>
                  {offer.map((routine) => {
                    const sets = routine.exercises.reduce((sum, entry) => sum + entry.sets.length, 0)
                    return (
                      <Checkbox
                        key={routine.id}
                        checked={selected.has(routine.id)}
                        onChange={(on) => toggle(routine.id, on)}
                        disabled={creating}
                        className="min-h-16 px-4 py-2.5"
                      >
                        <span className="block truncate text-base font-medium text-fg">{routine.name}</span>
                        <span className="mt-0.5 block truncate text-sm text-fg-2">
                          {formatCount(routine.exercises.length, 'exercise')} · {formatCount(sets, 'set')}
                          {routine.lastPerformedAt !== undefined ? ` · last ${formatDate(routine.lastPerformedAt, 'auto')}` : ''}
                        </span>
                      </Checkbox>
                    )
                  })}
                </List>
                <p className="mt-2.5 px-1 text-pretty text-xs leading-[1.5] text-fg-2">
                  One routine per workout name, built from the most recent session with that name: the same exercises in the same order, with its sets
                  and rep ranges as the plan.
                </p>
              </>
            ) : (
              <Card padding="md">
                <div className="flex items-center gap-3">
                  <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-white/7 text-fg">
                    <Check className="size-4" strokeWidth={2.5} />
                  </span>
                  <span className="min-w-0 flex-1 text-base font-medium text-fg">{formatCount(created, 'routine')} created</span>
                </div>
              </Card>
            )}
          </section>
        ) : null}

        <Notes notes={notes} />

        <section>
          <h2 className="eyebrow mb-2.5 px-1">See it</h2>
          <List>
            <ListRow to="/history" title="History" subtitle="Every imported session, by date" />
            <ListRow to="/train" title="Train" subtitle={created ? 'Your new routines' : 'Routines and the exercise library'} />
          </List>
        </section>
      </Groups>
    </Screen>
  )
}
