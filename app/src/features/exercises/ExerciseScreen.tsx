import { Dumbbell, Ellipsis, Eye, EyeOff, Pencil, Star, Trash2 } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useExerciseHistory, useSettings } from '@/data/hooks'
import { useExercise, useExerciseMeta, useLibraryReady } from '@/data/library'
import { exercisesRepo, type CustomExerciseInput } from '@/data/repos'
import type { Exercise } from '@/data/types'
import { EQUIPMENT } from '@/data/types'
import { Button } from '@/ui/Button'
import { cn } from '@/ui/cn'
import { confirm } from '@/ui/confirm'
import { EmptyState } from '@/ui/EmptyState'
import { formatDistance, formatDuration, formatWeight } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { Screen } from '@/ui/Screen'
import { Sheet } from '@/ui/Sheet'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { TabPanel, Tabs } from '@/ui/Tabs'
import { toast } from '@/ui/toast'
import { CustomExerciseForm } from './CustomExerciseForm'
import { ExerciseAbout } from './ExerciseAbout'
import { ExerciseCharts } from './ExerciseCharts'
import { ExerciseHistory } from './ExerciseHistory'
import { ExerciseRecords } from './ExerciseRecords'
import type { SetFormatters } from './history'
import { CATEGORY_LABELS } from './labels'

type ExerciseTab = 'about' | 'history' | 'charts' | 'records'

const TABS: { value: ExerciseTab; label: string }[] = [
  { value: 'about', label: 'About' },
  { value: 'history', label: 'History' },
  { value: 'charts', label: 'Charts' },
  { value: 'records', label: 'Records' },
]

const isTab = (value: string | null): value is ExerciseTab => TABS.some((tab) => tab.value === value)

/** `Bench Press (Barbell)` without the equipment, which the eyebrow carries. */
const shortName = (name: string): string => name.replace(/\s*\([^)]*\)\s*$/, '').trim() || name

/**
 * `/exercises/:id`: what an exercise is, and the user's history, charts and
 * records with it. `?tab=history` (or `charts`, `records`) opens on a tab.
 */
export function Component() {
  const { id } = useParams()
  const ready = useLibraryReady()
  const exercise = useExercise(id)

  if (!ready) {
    return (
      <Screen title="Exercise" back="/train">
        <SkeletonGroup label="Loading the exercise" className="flex flex-col gap-4">
          <Skeleton className="h-12 rounded-md" />
          <Skeleton className="h-[280px] rounded-lg" />
          <Skeleton className="h-[240px] rounded-lg" />
        </SkeletonGroup>
      </Screen>
    )
  }

  if (!exercise) {
    return (
      <Screen title="Exercise" back="/train">
        <EmptyState
          size="page"
          icon={<Dumbbell />}
          title="This exercise is not in the library"
          body="It may have been a custom exercise that was deleted."
          action={
            <Button asChild>
              <Link to="/train?tab=exercises">Browse the library</Link>
            </Button>
          }
        />
      </Screen>
    )
  }

  return <ExerciseDetail key={exercise.id} exercise={exercise} />
}

function ExerciseDetail({ exercise }: { exercise: Exercise }) {
  const navigate = useNavigate()
  const { units } = useSettings()
  const meta = useExerciseMeta(exercise.id)
  const history = useExerciseHistory(exercise.id)
  const [params, setParams] = useSearchParams()
  const [menuOpen, setMenuOpen] = useState(false)
  const [editing, setEditing] = useState(false)

  const requested = params.get('tab')
  const tab: ExerciseTab = isTab(requested) ? requested : 'about'
  // The tab lives in the address, so coming back from a workout lands on the tab that was left.
  const setTab = (next: ExerciseTab) => setParams(next === 'about' ? {} : { tab: next }, { replace: true, viewTransition: false })

  const fmt = useMemo<SetFormatters>(
    () => ({
      weight: (kg) => formatWeight(kg, units.weight),
      duration: (sec) => formatDuration(sec, 'full'),
      distance: (m) => (m < 1000 ? `${Math.round(m)} m` : formatDistance(m, units.distance)),
    }),
    [units.weight, units.distance],
  )

  const favorite = meta?.favorite === true
  const toggleFavorite = () => {
    void exercisesRepo.setFavorite(exercise.id, !favorite)
    toast(favorite ? 'Removed from favourites' : 'Added to favourites')
  }

  const hidden = meta?.hidden === true
  const toggleHidden = async () => {
    await exercisesRepo.setHidden(exercise.id, !hidden)
    if (hidden) toast('Back in the library and the picker')
    else toast.undo('Hidden from the library and the picker', () => void exercisesRepo.setHidden(exercise.id, false))
  }

  const saveEdit = async (input: CustomExerciseInput) => {
    try {
      await exercisesRepo.update(exercise.id, input)
      setEditing(false)
      toast.success('Exercise saved')
    } catch {
      toast.error('Could not save the exercise')
    }
  }

  const remove = async () => {
    const ok = await confirm({
      title: `Delete ${exercise.name}?`,
      description: 'If workouts or routines use it, it is archived instead, so they keep its name.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    const result = await exercisesRepo.remove(exercise.id)
    toast(result === 'archived' ? 'Archived: it is still used in your history' : 'Exercise deleted')
    void navigate('/train?tab=exercises', { replace: true })
  }

  return (
    <Screen
      title={shortName(exercise.name)}
      eyebrow={`${EQUIPMENT[exercise.equipment].name} · ${exercise.isCustom ? 'Custom' : CATEGORY_LABELS[exercise.category]}`}
      back="/train"
      actions={
        <>
          <IconButton label={favorite ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={favorite} haptic="select" onClick={toggleFavorite}>
            <Star className={cn('transition-colors duration-(--dur-base) ease-out', favorite && 'fill-current')} />
          </IconButton>
          <IconButton label="More actions" onClick={() => setMenuOpen(true)}>
            <Ellipsis />
          </IconButton>
        </>
      }
    >
      <Tabs
        label="Exercise"
        value={tab}
        onValueChange={setTab}
        tabs={TABS}
        stretch
        bleed
        listClassName="sticky top-0 z-10 -mt-2 bg-ground"
      >
        <TabPanel value="about">
          <ExerciseAbout exercise={exercise} meta={meta} />
        </TabPanel>
        <TabPanel value="history">
          <ExerciseHistory exercise={exercise} history={history} fmt={fmt} />
        </TabPanel>
        <TabPanel value="charts">
          <ExerciseCharts exercise={exercise} history={history} />
        </TabPanel>
        <TabPanel value="records">
          <ExerciseRecords exercise={exercise} history={history} fmt={fmt} />
        </TabPanel>
      </Tabs>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen} title={exercise.name} padded={false}>
        <div role="menu" className="px-2">
          {exercise.isCustom ? (
            <MenuItem
              icon={<Pencil />}
              label="Edit exercise"
              onSelect={() => {
                setMenuOpen(false)
                setEditing(true)
              }}
            />
          ) : null}
          <MenuItem
            icon={hidden ? <Eye /> : <EyeOff />}
            label={hidden ? 'Show in the library' : 'Hide from the library'}
            description={hidden ? 'It is hidden from the library and the picker now.' : 'It stays in your history and routines.'}
            onSelect={() => {
              setMenuOpen(false)
              void toggleHidden()
            }}
          />
          {exercise.isCustom ? (
            <MenuItem
              icon={<Trash2 />}
              label="Delete exercise"
              danger
              onSelect={() => {
                setMenuOpen(false)
                void remove()
              }}
            />
          ) : null}
        </div>
      </Sheet>

      <Sheet open={editing} onOpenChange={setEditing} title="Edit exercise" size="full">
        {editing ? <CustomExerciseForm initial={exercise} submitLabel="Save changes" onSubmit={saveEdit} nested /> : null}
      </Sheet>
    </Screen>
  )
}

interface MenuItemProps {
  icon: ReactNode
  label: string
  description?: string
  danger?: boolean
  onSelect: () => void
}

function MenuItem({ icon, label, description, danger, onSelect }: MenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        if (danger) haptics.warning()
        else haptics.tap()
        onSelect()
      }}
      className={cn(
        'flex min-h-14 w-full items-center gap-3.5 rounded-md px-3 py-2 text-left',
        'transition-colors duration-(--dur-base) ease-out active:bg-white/6',
        danger ? 'text-coral' : 'text-fg',
      )}
    >
      <span aria-hidden className={cn('grid size-9 shrink-0 place-items-center rounded-full [&_svg]:size-[18px]', danger ? 'bg-coral/12' : 'bg-white/7')}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium">{label}</span>
        {description ? <span className="mt-0.5 block truncate text-sm text-fg-2">{description}</span> : null}
      </span>
    </button>
  )
}
