import { ArrowRight, ChevronRight, PencilLine, Upload } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useExerciseMap, useLibraryReady, useSettings } from '@/data/hooks'
import { buildImportPlan, commitImportPlan, parseWorkoutsCsv, type ImportPlan, type ImportResult, type ImportSource } from '@/data/io'
import { ensureLibrary, matchExerciseByName } from '@/data/library'
import { metaRepo, routinesRepo, workoutsRepo } from '@/data/repos'
import type { Routine, WeightUnit } from '@/data/types'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { formatCount, formatDate, formatNumber, formatWeight } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { List } from '@/ui/ListRow'
import { Screen } from '@/ui/Screen'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Skeleton, SkeletonGroup, SkeletonRow } from '@/ui/Skeleton'
import { toast } from '@/ui/toast'
import { Groups } from '../../components/Group'
import {
  decisionMatcher,
  IMPORT_SOURCE_LABELS,
  nameRows,
  nameUsage,
  offerableRoutines,
  rememberedDecisions,
  splitDuplicates,
  strongStatesWeightUnit,
  summarizeImport,
  updateRemembered,
  workoutKey,
  type ImportFileKind,
  type ImportSummary,
  type NameDecision,
  type NameRow,
  type RememberedNames,
} from '../importModel'
import { CsvDone } from './CsvDone'
import { ExerciseMatchSheet } from './ExerciseMatchSheet'
import { atLeast, useBlockLeaving } from './flow'
import { Figures, FileLine, Notes, WorkingScreen, type ImportFrame } from './parts'

/** Matched names shown before "Show all": enough to judge the matching, short enough to reach the button. */
const MATCHED_PREVIEW = 6
/** And how many more each further tap reveals, so a file with hundreds of names never renders them all at once. */
const MATCHED_PAGE = 60

export interface CsvImportProps {
  frame: ImportFrame
  fileName: string
  /** The CSV text. Kept so the file can be read again in the other weight unit. */
  text: string
  source: ImportSource
  /** What the user set out to import, when it differs from what the file turned out to be. */
  expected?: ImportFileKind | undefined
  onChooseAnother: () => void
}

/** Where the mappings made in earlier imports are kept (bookkeeping, not part of backups). */
const NAME_MAP_KEY = 'importNameMap'

interface StoredContext {
  /** `workoutKey()` of every stored workout. */
  existingKeys: Set<string>
  routineNames: string[]
  /** Names mapped to a library exercise in earlier imports. */
  remembered: RememberedNames
}

type Stage = { step: 'preview' } | { step: 'working'; sessions: number } | { step: 'done'; result: ImportResult; offer: Routine[]; summary: ImportSummary }

/**
 * A Strong or Hevy file from preview to summary. Nothing is written before
 * the button in the footer is pressed; until then every change (the weight
 * unit, what an exercise name means) only rebuilds the plan in memory.
 */
export function CsvImport({ frame: outerFrame, fileName, text, source, expected, onChooseAnother }: CsvImportProps) {
  // The header names the app the file really came from, whichever entry it was opened through.
  const frame = useMemo(() => ({ ...outerFrame, eyebrow: IMPORT_SOURCE_LABELS[source] }), [outerFrame, source])
  const settings = useSettings()
  const libraryReady = useLibraryReady()
  const library = useExerciseMap()
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(settings.units.weight)
  // What the user chose in this preview. `auto` undoes a mapping remembered from an earlier import.
  const [choices, setChoices] = useState<ReadonlyMap<string, NameDecision | 'auto'>>(() => new Map())
  const [stored, setStored] = useState<StoredContext | undefined>(undefined)
  const [matching, setMatching] = useState<NameRow | null>(null)
  const [matchedShown, setMatchedShown] = useState(MATCHED_PREVIEW)
  const [stage, setStage] = useState<Stage>({ step: 'preview' })
  useBlockLeaving(stage.step === 'working')

  const unitStated = source === 'hevy' || strongStatesWeightUnit(text)
  const distanceUnit = settings.units.distance

  // What is already stored, read once: workouts for the duplicate count, routine names for the offer.
  useEffect(() => {
    let cancelled = false
    void (async () => {
      await ensureLibrary()
      const workouts = await workoutsRepo.list()
      const routines = await routinesRepo.list({ includeArchived: true })
      const remembered = (await metaRepo.get<RememberedNames>(NAME_MAP_KEY)) ?? {}
      if (cancelled) return
      setStored({ existingKeys: new Set(workouts.map(workoutKey)), routineNames: routines.map((routine) => routine.name), remembered })
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const parsed = useMemo(() => parseWorkoutsCsv(text, { weightUnit, distanceUnit }), [text, weightUnit, distanceUnit])
  const summary = useMemo(() => (parsed ? summarizeImport(parsed) : undefined), [parsed])
  const usage = useMemo(() => (parsed ? nameUsage(parsed) : undefined), [parsed])

  // The decisions in force: the mappings remembered from earlier imports, overridden by this preview's choices.
  const decisions = useMemo(() => {
    if (!stored || !libraryReady || !usage) return undefined
    const merged = rememberedDecisions(usage.keys(), stored.remembered, (id) => library.has(id))
    for (const [name, choice] of choices) {
      if (choice === 'auto') merged.delete(name)
      else merged.set(name, choice)
    }
    return merged
  }, [stored, libraryReady, usage, library, choices])

  const plan: ImportPlan | undefined = useMemo(() => {
    if (!parsed || !stored || !libraryReady || !decisions) return undefined
    return buildImportPlan(parsed, {
      match: decisionMatcher(decisions, matchExerciseByName, (id) => library.get(id)),
      existingRoutineNames: stored.routineNames,
      inferRoutines: true,
    })
  }, [parsed, stored, libraryReady, library, decisions])

  const split = useMemo(() => (plan && stored ? splitDuplicates(plan.workouts, stored.existingKeys) : undefined), [plan, stored])
  const rows = useMemo(() => (plan && usage && decisions ? nameRows(plan, usage, decisions) : undefined), [plan, usage, decisions])

  const decide = (name: string, decision: NameDecision | null) => {
    setChoices((current) => new Map(current).set(name, decision ?? 'auto'))
  }

  const run = async () => {
    if (!plan || !split || !summary || !stored || !usage || !decisions || split.fresh.length === 0) return
    const committed = plan
    setStage({ step: 'working', sessions: split.fresh.length })
    try {
      // Routines are offered afterwards, on the summary, rather than created unasked.
      const result = await atLeast(900, commitImportPlan({ ...committed, routines: [] }))
      await metaRepo.set(NAME_MAP_KEY, updateRemembered(stored.remembered, usage.keys(), decisions)).catch(() => undefined)
      const routineNames = (await routinesRepo.list({ includeArchived: true })).map((routine) => routine.name)
      const offer = offerableRoutines(committed, {
        createdExerciseIds: new Set(split.fresh.flatMap((workout) => workout.exerciseIds)),
        existingRoutineNames: routineNames,
      })
      haptics.success()
      setStage({ step: 'done', result, offer, summary })
    } catch {
      setStage({ step: 'preview' })
      toast.error('The import did not finish', { description: 'Importing the same file again is safe: sessions already stored are skipped.' })
    }
  }

  if (stage.step === 'working') {
    return <WorkingScreen frame={frame} count={stage.sessions} noun={stage.sessions === 1 ? 'session' : 'sessions'} detail="Writing sessions and rebuilding records" />
  }
  if (stage.step === 'done') {
    return <CsvDone frame={frame} source={source} fileName={fileName} result={stage.result} offer={stage.offer} summary={stage.summary} />
  }

  const loading = !plan || !split || !rows || !summary
  const fresh = split?.fresh.length ?? 0
  const duplicates = split?.duplicates.length ?? 0
  const customPreview = matching ? plan?.customExercises.find((exercise) => exercise.id === matching.exerciseId) : undefined
  const empty = summary !== undefined && summary.sessions === 0
  // Folding away two or three rows is not worth a button: show a short list whole.
  const visibleMatched = rows && rows.matched.length <= matchedShown + 3 ? rows.matched.length : matchedShown

  return (
    <Screen
      title={frame.title}
      eyebrow={frame.eyebrow}
      back={frame.back}
      footer={
        empty ? (
          <Button block leading={<Upload className="size-5" />} onClick={onChooseAnother}>
            Choose another file
          </Button>
        ) : (
          <Button variant="primary" block disabled={loading || fresh === 0} onClick={() => void run()} data-testid="import-commit">
            {loading ? 'Reading the file' : fresh === 0 ? 'Nothing new to import' : `Import ${formatCount(fresh, 'session')}`}
          </Button>
        )
      }
    >
      <Groups>
        <Card variant="hero" padding="lg" data-testid="import-preview">
          <FileLine kind={source} fileName={fileName} />
          <div className="mt-5 flex items-baseline gap-2">
            <span className="display text-5xl leading-none" data-testid="preview-sessions">
              {summary ? formatNumber(summary.sessions) : '–'}
            </span>
            <span className="eyebrow">{summary?.sessions === 1 ? 'session' : 'sessions'}</span>
          </div>
          <p className="mt-2 text-sm text-fg-2" data-testid="preview-range">
            {summary?.firstAt !== undefined && summary.lastAt !== undefined
              ? summary.sessions === 1
                ? formatDate(summary.firstAt, 'medium')
                : `${formatDate(summary.firstAt, 'medium')} – ${formatDate(summary.lastAt, 'medium')}`
              : 'No dated sessions were found'}
          </p>
          {summary && !empty ? (
            <Figures
              className="mt-5 border-t border-line pt-4"
              items={[
                { label: 'Sets', value: summary.sets },
                { label: 'Exercises', value: summary.exercises },
                { label: 'New here', value: loading ? '–' : fresh },
              ]}
            />
          ) : null}
          {expected && expected !== source ? (
            <p className="mt-4 border-t border-line pt-3 text-xs text-fg-2">
              This is a {IMPORT_SOURCE_LABELS[source]} export, not a {IMPORT_SOURCE_LABELS[expected]} one. It imports just the same.
            </p>
          ) : null}
        </Card>

        {empty ? (
          <p className="px-1 text-pretty text-sm text-fg-2">
            The file was read, but it holds no workout with a set that has reps, time or distance. Check that it is the export of your workout history.
          </p>
        ) : null}

        {duplicates > 0 ? (
          <p className="-mt-3 px-1 text-pretty text-sm text-fg-2" data-testid="preview-duplicates">
            {formatCount(duplicates, 'session')} {duplicates === 1 ? 'is' : 'are'} already in SOMA and will be left as {duplicates === 1 ? 'it is' : 'they are'}.
          </p>
        ) : null}

        {!unitStated && !empty ? (
          <section aria-labelledby="import-unit">
            <h2 id="import-unit" className="eyebrow mb-2.5 px-1">
              Weights in this file
            </h2>
            <Card padding="md">
              <SegmentedControl
                label="Unit of the weights in the file"
                value={weightUnit}
                onChange={setWeightUnit}
                options={[
                  { value: 'kg', label: 'Kilograms' },
                  { value: 'lb', label: 'Pounds' },
                ]}
              />
              <p className="mt-3 text-pretty text-xs leading-[1.5] text-fg-2">
                This Strong layout does not say which unit it uses, so it is read in the unit you choose.
                {summary?.heaviest ? (
                  <>
                    {' '}
                    The heaviest set in the file is{' '}
                    <span className="font-medium text-fg" data-testid="preview-heaviest">
                      {formatWeight(summary.heaviest.weightKg, weightUnit)}
                      {summary.heaviest.reps !== undefined ? ` × ${summary.heaviest.reps}` : ''}
                    </span>{' '}
                    of {summary.heaviest.name}.
                  </>
                ) : null}
              </p>
            </Card>
          </section>
        ) : null}

        {empty ? null : loading ? (
          <SkeletonGroup label="Matching exercises to the library">
            <Skeleton className="mb-3 h-3.5 w-40" />
            <List>
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
            </List>
          </SkeletonGroup>
        ) : (
          <>
            {rows.custom.length > 0 ? (
              <section aria-labelledby="import-custom" data-testid="names-custom">
                <div className="mb-2.5 flex items-center justify-between gap-3 px-1">
                  <h2 id="import-custom" className="eyebrow">
                    Not in the library · {rows.custom.length}
                  </h2>
                </div>
                <List>
                  {rows.custom.map((row) => (
                    <NameButton key={row.name} row={row} onPress={() => setMatching(row)} />
                  ))}
                </List>
                <p className="mt-2.5 px-1 text-pretty text-xs leading-[1.5] text-fg-2">
                  Each becomes a custom exercise under its own name. Tap one to use a library exercise instead, which keeps its history, records and
                  muscle data together.
                </p>
              </section>
            ) : null}

            {rows.matched.length > 0 ? (
              <section aria-labelledby="import-matched" data-testid="names-matched">
                <h2 id="import-matched" className="eyebrow mb-2.5 px-1">
                  Matched to the library · {rows.matched.length}
                </h2>
                <List>
                  {rows.matched.slice(0, visibleMatched).map((row) => (
                    <NameButton key={row.name} row={row} onPress={() => setMatching(row)} />
                  ))}
                  {rows.matched.length > visibleMatched ? (
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap()
                        setMatchedShown((shown) => shown + MATCHED_PAGE)
                      }}
                      className="flex min-h-12 w-full items-center justify-center px-4 text-sm font-medium text-fg-2 transition-colors duration-(--dur-base) ease-out active:bg-white/5"
                    >
                      Show {Math.min(MATCHED_PAGE, rows.matched.length - visibleMatched)} more of {rows.matched.length}
                    </button>
                  ) : null}
                </List>
              </section>
            ) : null}
          </>
        )}

        {parsed ? <Notes notes={parsed.warnings} /> : null}
      </Groups>

      <ExerciseMatchSheet
        row={matching}
        onClose={() => setMatching(null)}
        customPreview={customPreview}
        onDecide={(decision) => {
          if (matching) decide(matching.name, decision)
        }}
      />
    </Screen>
  )
}

/** One exercise name from the file and what it will become. Opens the match sheet. */
function NameButton({ row, onPress }: { row: NameRow; onPress: () => void }) {
  const sameName = !row.created && row.exerciseName.trim().toLowerCase() === row.name.trim().toLowerCase()
  return (
    <button
      type="button"
      onClick={() => {
        haptics.tap()
        onPress()
      }}
      data-name={row.name}
      className="flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-(--dur-base) ease-out active:bg-white/5"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium text-fg">{row.name}</span>
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-fg-2">
          {row.created ? (
            <>
              <PencilLine aria-hidden className="size-3.5 shrink-0" />
              <span className="truncate">Custom exercise</span>
            </>
          ) : sameName ? (
            <span className="truncate">Same name in the library</span>
          ) : (
            <>
              <ArrowRight aria-hidden className="size-3.5 shrink-0" />
              <span className={cn('truncate', row.decided && 'text-fg')}>{row.exerciseName}</span>
            </>
          )}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-mono text-xs text-fg-2">{formatCount(row.sets, 'set')}</span>
        {row.decided ? <span className="tick mt-0.5 block text-fg">Your choice</span> : null}
      </span>
      <ChevronRight aria-hidden className="-mr-1 size-[18px] shrink-0 text-fg-3" />
    </button>
  )
}
