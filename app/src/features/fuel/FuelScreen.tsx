import { CalendarDays, CornerUpLeft, Copy, Plus, SlidersHorizontal } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useDailyIntake, useLive, useNutritionDay, useSettings, useSupplements } from '@/data/hooks'
import { foodsRepo, nutritionRepo } from '@/data/repos'
import { MEAL_SLOTS, type Day, type Food, type MealEntry, type MealSlot, type NutritionDay } from '@/data/types'
import { addDays, diffDays, endOfWeek, isDay, startOfWeek } from '@/domain/dates'
import { scaleMacros } from '@/domain/nutrition'
import { Button } from '@/ui/Button'
import type { DayMarks } from '@/ui/Calendar'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { FAB } from '@/ui/FAB'
import { formatCount, formatDate, formatEnergy, formatRelativeDay } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { TabScreen } from '@/ui/Screen'
import { SectionHeader } from '@/ui/SectionHeader'
import { Skeleton, SkeletonGroup, SkeletonRow } from '@/ui/Skeleton'
import { useToday } from '@/ui/useToday'
import { EnergyCard } from './components/EnergyCard'
import { Insights } from './components/Insights'
import { MealCard } from './components/MealCard'
import { SupplementsCard } from './components/SupplementsCard'
import { WaterCard } from './components/WaterCard'
import { WeekNav } from './components/WeekNav'
import { announceAdded, removeEntryWithUndo, reportFailure } from './lib/entries'
import { useDayTargets, useKeep, useSelectedDay, useSupplementLogs, useWeightOn } from './lib/hooks'
import { addFoodPath } from './lib/meals'
import type { DayTargets } from './lib/plan'
import { supplementStreak, takenDaysBySupplement, type SupplementStreak } from './lib/supplements'
import { defaultWaterGoalMl } from './lib/units'
import { useExpenditure } from './lib/useExpenditure'
import { DaySheet } from './sheets/DaySheet'
import { MealSheet } from './sheets/MealSheet'
import { PortionSheet, type PortionTarget } from './sheets/PortionSheet'
import { QuickAddSheet, type QuickAddTarget } from './sheets/QuickAddSheet'
import { SupplementsSheet } from './sheets/SupplementsSheet'

/** Everything the diary shows for one day, loaded together so a day never appears half-switched. */
interface DayView {
  day: Day
  data: NutritionDay
  targets: DayTargets | null
  weightKg: number | null
}

/** How far back streaks are followed. */
const STREAK_LOOKBACK_DAYS = 400

/** `/fuel`: one day's diary. */
export function Component() {
  const today = useToday()
  const { units, weekStartsOn } = useSettings()
  const [day, setDay] = useSelectedDay(today)

  // A link may open the diary on a particular day: `/fuel?day=2026-12-10`.
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedDay = searchParams.get('day')
  useEffect(() => {
    if (!linkedDay) return
    if (isDay(linkedDay)) setDay(linkedDay)
    setSearchParams({}, { replace: true, viewTransition: false })
  }, [linkedDay, setDay, setSearchParams])

  // --- the selected day ---
  const data = useNutritionDay(day)
  const targets = useDayTargets(day)
  const weightKg = useWeightOn(day)
  const view = useKeep(
    useMemo<DayView | undefined>(
      () => (data && targets !== undefined && weightKg !== undefined ? { day, data, targets, weightKg } : undefined),
      [day, data, targets, weightKg],
    ),
  )

  // --- the week strip: a dot on every day with something logged ---
  const week = useMemo(() => ({ from: startOfWeek(day, weekStartsOn), to: endOfWeek(day, weekStartsOn) }), [day, weekStartsOn])
  const weekIntake = useKeep(useDailyIntake(week))
  const marks = useMemo<DayMarks>(() => Object.fromEntries((weekIntake ?? []).map((row) => [row.day, 'done' as const])), [weekIntake])

  // --- supplements and insights, as of today ---
  const supplements = useSupplements()
  const logs = useSupplementLogs(addDays(today, -STREAK_LOOKBACK_DAYS))
  const streaks = useMemo(() => {
    const taken = takenDaysBySupplement(logs ?? [])
    const out = new Map<string, SupplementStreak>()
    for (const supplement of supplements ?? []) out.set(supplement.id, supplementStreak(taken.get(supplement.id) ?? [], today, supplement.daysOfWeek))
    return out
  }, [logs, supplements, today])
  const expenditure = useExpenditure(today)

  // --- sheets ---
  const [daySheet, setDaySheet] = useState(false)
  const [mealSheet, setMealSheet] = useState<MealSlot | null>(null)
  const [portion, setPortion] = useState<PortionTarget | null>(null)
  const [quickAdd, setQuickAdd] = useState<QuickAddTarget | null>(null)
  const [supplementsSheet, setSupplementsSheet] = useState<{ startNew: boolean } | null>(null)

  const openEntry = async (entry: MealEntry) => {
    if (!(entry.amountG > 0)) {
      setQuickAdd({ entry })
      return
    }
    try {
      const stored = entry.foodId ? await foodsRepo.get(entry.foodId) : undefined
      // A food that has since been deleted is rebuilt from what the entry recorded.
      const food: Food = stored ?? {
        id: entry.foodId ?? `entry:${entry.id}`,
        name: entry.name,
        per100: scaleMacros(entry.macros, 100 / entry.amountG),
        servings: [],
        createdAt: entry.createdAt,
        updatedAt: entry.updatedAt,
      }
      setPortion({ food, entry })
    } catch (error) {
      reportFailure(error)
    }
  }

  const eyebrow = day === today ? `Today · ${formatDate(day, 'weekday')}` : Math.abs(diffDays(day, today)) === 1 ? `${formatRelativeDay(day, today)} · ${formatDate(day, 'weekday')}` : formatDate(day, 'weekday', today)

  return (
    <TabScreen
      title="Fuel"
      eyebrow={eyebrow}
      actions={
        <>
          <IconButton label="Go to a day" onClick={() => setDaySheet(true)}>
            <CalendarDays />
          </IconButton>
          <IconButton asChild label="Targets">
            <Link to="/fuel/targets">
              <SlidersHorizontal />
            </Link>
          </IconButton>
        </>
      }
    >
      <WeekNav day={day} today={today} onChange={setDay} weekStartsOn={weekStartsOn} marks={marks} />

      {day !== today ? (
        <div className="mt-3 flex justify-center">
          <Button size="sm" variant="ghost" leading={<CornerUpLeft className="size-4" />} onClick={() => setDay(today)}>
            Back to today
          </Button>
        </div>
      ) : null}

      {view === undefined ? (
        <DiarySkeleton />
      ) : (
        // The day just left is held, dimmed, for the moment the next one takes to load; then its sections rise in one after another.
        <div className={cn('mt-4 transition-opacity duration-(--dur-base) ease-out', view.day !== day && 'opacity-50')}>
          <div key={view.day} className="stagger flex flex-col gap-7 pb-20" data-fuel-day={view.day}>
            <EnergyCard totals={view.data.totals} targets={view.targets} energyUnit={units.energy} />

            <section>
              <SectionHeader eyebrow="Meals" />
              <div className="flex flex-col gap-3">
                {view.data.entries.length === 0 ? <CopyDayCard day={view.day} today={today} /> : null}
                <MealCards view={view} onOpenMeal={setMealSheet} onOpenEntry={(entry) => void openEntry(entry)} />
              </div>
            </section>

            <WaterCard
              day={view.day}
              waterMl={view.data.waterMl}
              goalMl={view.targets?.waterMl ?? defaultWaterGoalMl(view.weightKg ?? expenditure?.weightKg)}
              drinks={view.data.water.length}
              volumeUnit={units.volume}
            />

            <section>
              <SectionHeader
                eyebrow="Supplements"
                action={supplements && supplements.length > 0 ? 'Manage' : undefined}
                onAction={() => setSupplementsSheet({ startNew: false })}
              />
              <SupplementsCard
                day={view.day}
                items={view.data.supplements}
                streaks={streaks}
                none={supplements !== undefined && supplements.length === 0}
                onAdd={() => setSupplementsSheet({ startNew: true })}
              />
            </section>

            <section>
              <SectionHeader eyebrow="Insights" action="7 and 30 days" to="/fuel/trends" />
              <Insights day={view.day} today={today} totals={view.data.totals} targets={view.targets} weightKg={view.weightKg} expenditure={expenditure} />
            </section>
          </div>
        </div>
      )}

      <FAB asChild icon={<Plus />}>
        <Link to={addFoodPath(day)}>Add food</Link>
      </FAB>

      <DaySheet open={daySheet} onOpenChange={setDaySheet} day={day} today={today} weekStartsOn={weekStartsOn} onPick={setDay} />
      {view ? <MealSheet slot={mealSheet} onClose={() => setMealSheet(null)} day={view.day} today={today} data={view.data} /> : null}
      <PortionSheet target={portion} onClose={() => setPortion(null)} meal={portion?.entry?.meal ?? 'snack'} day={day} />
      <QuickAddSheet target={quickAdd} onClose={() => setQuickAdd(null)} meal={quickAdd?.entry?.meal ?? 'snack'} day={day} />
      <SupplementsSheet
        open={supplementsSheet !== null}
        onOpenChange={(open) => !open && setSupplementsSheet(null)}
        startNew={supplementsSheet?.startNew}
        streaks={streaks}
      />
    </TabScreen>
  )
}

/** The four meals of a day. Foods measured by volume are looked up so their amounts read in millilitres. */
function MealCards({ view, onOpenMeal, onOpenEntry }: { view: DayView; onOpenMeal: (slot: MealSlot) => void; onOpenEntry: (entry: MealEntry) => void }) {
  const { units } = useSettings()
  const foodIds = useMemo(() => [...new Set(view.data.entries.map((entry) => entry.foodId).filter((id): id is string => Boolean(id)))].sort(), [view.data.entries])
  const liquids = useLive(async () => (await Promise.all(foodIds.map((id) => foodsRepo.get(id)))).filter((food) => food?.liquid).map((food) => (food as Food).id), ['fuel.liquids', foodIds])
  const liquidFoodIds = useMemo(() => new Set(liquids ?? []), [liquids])

  return (
    <>
      {MEAL_SLOTS.map((slot) => (
        <MealCard
          key={slot}
          slot={slot}
          entries={view.data.meals[slot].entries}
          totals={view.data.meals[slot].totals}
          day={view.day}
          energyUnit={units.energy}
          liquidFoodIds={liquidFoodIds}
          onOpenMeal={onOpenMeal}
          onOpenEntry={onOpenEntry}
          onDeleteEntry={(entry) => void removeEntryWithUndo(entry)}
        />
      ))}
    </>
  )
}

/** On an empty day: one tap to start from what was eaten the day before. */
function CopyDayCard({ day, today }: { day: Day; today: Day }) {
  const { units } = useSettings()
  const previousDay = addDays(day, -1)
  const previous = useNutritionDay(previousDay)
  if (!previous || previous.entries.length === 0) return null
  const from = day === today ? 'yesterday' : formatDate(previousDay, 'weekday')

  const copy = async () => {
    try {
      const copies = await nutritionRepo.copyEntries(previousDay, day)
      haptics.success()
      announceAdded(copies, null, units.energy, `${formatCount(copies.length, 'food')} from ${from}`)
    } catch (error) {
      reportFailure(error)
    }
  }

  return (
    <Card padding="md" data-fuel="copy-day" className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <div className="text-base font-medium text-fg">Same as {from}?</div>
        <div className="mt-0.5 truncate text-sm text-fg-2">
          {formatCount(previous.entries.length, 'food')} · {formatEnergy(previous.totals.kcal, units.energy)}
        </div>
      </div>
      <Button size="sm" leading={<Copy className="size-4" />} onClick={() => void copy()}>
        Copy day
      </Button>
    </Card>
  )
}

function DiarySkeleton() {
  return (
    <SkeletonGroup label="Loading the diary" className="mt-4 flex flex-col gap-7">
      <div className="rounded-xl border border-line bg-surface-2 p-5">
        <Skeleton className="h-3.5 w-20" />
        <div className="mt-4 flex items-center gap-6">
          <Skeleton className="size-[148px] rounded-full" />
          <div className="flex flex-1 flex-col gap-4">
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-8 w-24" />
          </div>
        </div>
        <div className="mt-6 grid grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-lg border border-line bg-surface-1">
            <SkeletonRow />
          </div>
        ))}
      </div>
    </SkeletonGroup>
  )
}
