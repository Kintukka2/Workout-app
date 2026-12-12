import { useVirtualizer } from '@tanstack/react-virtual'
import { PackagePlus, ScanBarcode, Search, Zap } from 'lucide-react'
import { useDeferredValue, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { useFoods, useNutritionDay, useRecentFoods, useSettings } from '@/data/hooks'
import { MEAL_SLOT_LABELS, type Day, type Food, type MealSlot } from '@/data/types'
import { isDay } from '@/domain/dates'
import { Button } from '@/ui/Button'
import { cn } from '@/ui/cn'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount, formatEnergy, formatRelativeDay } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { listSeparators } from '@/ui/ListRow'
import { Num } from '@/ui/Num'
import { Screen } from '@/ui/Screen'
import { useScreenScroll } from '@/ui/scroll'
import { SkeletonGroup, SkeletonRow } from '@/ui/Skeleton'
import { SearchField } from '@/ui/TextField'
import { useToday } from '@/ui/useToday'
import { FOOD_ROW_HEIGHT, FoodRow } from './components/FoodRow'
import { OnlineSearch } from './components/OnlineSearch'
import { MealPicker } from './components/parts'
import { cleanBarcode, looksLikeBarcode } from './lib/barcode'
import { announceAdded, logPortion, nextEntryTime, reportFailure } from './lib/entries'
import { useGoBack, useLastPortions } from './lib/hooks'
import { isMealSlot, SLOT_WORDS, suggestSlot } from './lib/meals'
import { productAsFood, type OffProduct } from './lib/off'
import { formatMass, portionGrams, portionLabel, portionMacros, startingPortion } from './lib/portions'
import { addSavedMeal, describeItems, isSavedMeal, mealTotals, type SavedMeal } from './lib/savedMeals'
import { energyLabel, energyValue } from './lib/units'
import { BarcodeSheet } from './sheets/BarcodeSheet'
import { FoodFormSheet, type FoodFormTarget } from './sheets/FoodFormSheet'
import { PortionSheet, type PortionTarget } from './sheets/PortionSheet'
import { QuickAddSheet, type QuickAddTarget } from './sheets/QuickAddSheet'
import { SavedMealsSheet } from './sheets/SavedMealsSheet'
import { YesterdaySheet } from './sheets/YesterdaySheet'

/** How many matches a search shows. Typing more narrows it. */
const SEARCH_LIMIT = 60
/** Rows in the recent and the frequent list. */
const SHORT_LIST = 6
/** One of the four ways to add besides search: a quarter of the row, its label small enough to fit it. */
const ADD_ACTION = 'min-w-0 px-1 text-xs'

/** `/fuel/add`: find a food and log it, for a meal of a day. */
export function Component() {
  const today = useToday()
  const { units } = useSettings()
  const goBack = useGoBack('/fuel')
  const [params] = useSearchParams()
  const paramDay = params.get('day')
  const paramMeal = params.get('meal')
  const day: Day = paramDay && isDay(paramDay) ? paramDay : today

  // --- which meal ---
  const dayData = useNutritionDay(day)
  const [openedAt] = useState(() => new Date())
  const [mealChoice, setMealChoice] = useState<MealSlot | null>(isMealSlot(paramMeal) ? paramMeal : null)
  const meal = mealChoice ?? suggestSlot(day === today, openedAt, dayData?.meals)

  // --- foods on the device ---
  const [query, setQuery] = useState(params.get('q') ?? '')
  const text = useDeferredValue(query).trim()
  const searching = text !== ''
  const all = useFoods('', 5000)
  // While the next keystroke's matches load, the previous keystroke's stay up. Never the unfiltered list.
  const found = useFoods(text, SEARCH_LIMIT)
  const [kept, setKept] = useState<{ text: string; foods: Food[] } | null>(null)
  if (found !== undefined && (kept?.foods !== found || kept.text !== text)) setKept({ text, foods: found })
  const matches = found ?? (kept && kept.text !== '' && searching ? kept.foods : undefined)
  const recent = useRecentFoods(SHORT_LIST * 2)
  const [lastPortions, remember] = useLastPortions()

  const { savedMeals, recentFoods, frequentFoods, alphabetical } = useMemo(() => {
    const foods = (all ?? []).filter((food) => !isSavedMeal(food))
    const recentFoods = (recent ?? []).filter((food) => !isSavedMeal(food) && food.lastUsedAt !== undefined).slice(0, SHORT_LIST)
    const shown = new Set(recentFoods.map((food) => food.id))
    return {
      savedMeals: (all ?? []).filter(isSavedMeal),
      recentFoods,
      // `all` is already most used first.
      frequentFoods: foods.filter((food) => (food.useCount ?? 0) >= 2 && !shown.has(food.id)).slice(0, SHORT_LIST),
      alphabetical: [...foods].sort((a, b) => a.name.localeCompare(b.name)),
    }
  }, [all, recent])

  const savedBarcodes = useMemo(() => new Set((all ?? []).map((food) => food.barcode).filter((code): code is string => Boolean(code))), [all])

  // --- sheets ---
  const [portion, setPortion] = useState<PortionTarget | null>(null)
  const [quickAdd, setQuickAdd] = useState<QuickAddTarget | null>(null)
  const [foodForm, setFoodForm] = useState<FoodFormTarget | null>(null)
  const [barcode, setBarcode] = useState<{ code?: string } | null>(() => (params.get('scan') ? {} : null))
  const [mealsSheet, setMealsSheet] = useState<{ initial?: SavedMeal } | null>(null)
  const [yesterday, setYesterday] = useState(false)

  // --- one-tap adds ---
  const quickLog = async (food: Food, product?: OffProduct) => {
    try {
      const amount = startingPortion(food, lastPortions)
      const entry = await logPortion(product ? { food, product, portion: amount, meal, day } : { food, portion: amount, meal, day })
      if (entry.foodId) remember(entry.foodId, amount)
      haptics.success()
      announceAdded([entry], meal, units.energy)
    } catch (error) {
      reportFailure(error)
      throw error
    }
  }

  const quickLogMeal = async (saved: SavedMeal) => {
    try {
      const entries = await addSavedMeal(saved, meal, day, await nextEntryTime(day))
      haptics.success()
      announceAdded(entries, meal, units.energy, `${saved.name} · ${formatCount(entries.length, 'food')}`)
    } catch (error) {
      reportFailure(error)
      throw error
    }
  }

  // --- rows ---
  const foodRow = (food: Food, product?: OffProduct): ReactNode => {
    if (isSavedMeal(food)) {
      return (
        <FoodRow
          title={food.name}
          tag="Meal"
          subtitle={`${describeItems(food.mealItems)} · ${formatEnergy(mealTotals(food.mealItems).kcal, units.energy)}`}
          onOpen={() => setMealsSheet({ initial: food })}
          onAdd={() => quickLogMeal(food)}
          addLabel={`Add ${food.name} to ${SLOT_WORDS[meal]}`}
        />
      )
    }
    const amount = startingPortion(food, lastPortions)
    const size = portionLabel(food, amount) ?? formatMass(portionGrams(food, amount), food.liquid)
    return (
      <FoodRow
        title={food.name}
        subtitle={[food.brand, size, formatEnergy(portionMacros(food, amount).kcal, units.energy)].filter(Boolean).join(' · ')}
        onOpen={() => setPortion(product ? { food, product } : { food })}
        onAdd={() => quickLog(food, product)}
        addLabel={`Add ${size} of ${food.name} to ${SLOT_WORDS[meal]}`}
      />
    )
  }

  const typedBarcode = looksLikeBarcode(text) ? cleanBarcode(text) : null
  const target = dayData?.meals[meal]
  const dayLabel = day === today ? 'Today' : formatRelativeDay(day, today)
  const newFood = () => setFoodForm(searching && !typedBarcode ? { name: query.trim() } : typedBarcode ? { barcode: typedBarcode } : {})

  return (
    <Screen
      title="Add food"
      eyebrow={`${MEAL_SLOT_LABELS[meal]} · ${dayLabel}`}
      back="/fuel"
      subheader={
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <SearchField value={query} onChange={setQuery} label="Search foods" placeholder="Search foods" className="min-w-0 flex-1" />
            <IconButton label="Scan a barcode" variant="soft" size="lg" onClick={() => setBarcode({})}>
              <ScanBarcode />
            </IconButton>
          </div>
          <MealPicker value={meal} onChange={setMealChoice} />
        </div>
      }
      footer={
        <div className="flex items-center gap-4" data-fuel="add-footer">
          <div className="min-w-0 flex-1">
            <div className="tick truncate">
              {MEAL_SLOT_LABELS[meal]} · {dayLabel}
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <Num value={energyValue(target?.totals.kcal ?? 0, units.energy)} className="display text-2xl leading-none text-fg" />
              <span className="unit">{energyLabel(units.energy)}</span>
              <span className="truncate text-sm text-fg-2">· {formatCount(target?.entries.length ?? 0, 'food')}</span>
            </div>
          </div>
          <Button variant="primary" className="min-w-28" onClick={goBack}>
            Done
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-6 pb-2">
        {searching ? (
          <>
            {typedBarcode ? (
              <Button block leading={<ScanBarcode className="size-5" />} onClick={() => setBarcode({ code: typedBarcode })}>
                Look up barcode {typedBarcode}
              </Button>
            ) : null}

            {matches === undefined ? (
              <ListSkeleton />
            ) : matches.length > 0 ? (
              <section data-fuel="matches">
                <SectionLabel label="On this device" count={matches.length === SEARCH_LIMIT ? `first ${SEARCH_LIMIT}` : formatCount(matches.length, 'food')} />
                <FoodList foods={[...matches.filter(isSavedMeal), ...matches.filter((food) => !isSavedMeal(food))]} renderRow={foodRow} />
              </section>
            ) : null}

            {typedBarcode ? null : text.length >= 2 ? (
              <section>
                <OnlineSearch
                  query={text}
                  emptyLocal={matches !== undefined && matches.length === 0}
                  onCreate={newFood}
                  onQuickAdd={() => setQuickAdd({})}
                  savedBarcodes={savedBarcodes}
                  renderProduct={(product) => foodRow(productAsFood(product), product)}
                />
              </section>
            ) : matches !== undefined && matches.length === 0 ? (
              <EmptyState
                icon={<Search />}
                title={`Nothing saved matches “${text}”`}
                body="Type a little more to search, or add it yourself."
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button size="sm" leading={<PackagePlus className="size-4" />} onClick={newFood}>
                      New food
                    </Button>
                    <Button size="sm" leading={<Zap className="size-4" />} onClick={() => setQuickAdd({})}>
                      Quick add
                    </Button>
                  </div>
                }
              />
            ) : null}
          </>
        ) : (
          <>
            {/* Four equal segments from gutter to gutter: all of them in view, none cut by the edge of the screen. */}
            <div role="group" aria-label="Other ways to add" data-fuel="add-actions" className="grid grid-cols-4 gap-2">
              <Button size="sm" className={ADD_ACTION} onClick={() => setQuickAdd({})}>
                Quick add
              </Button>
              <Button
                size="sm"
                className={ADD_ACTION}
                aria-label={savedMeals.length > 0 ? `Saved meals, ${savedMeals.length}` : undefined}
                onClick={() => setMealsSheet({})}
              >
                Saved meals
              </Button>
              <Button size="sm" className={ADD_ACTION} onClick={() => setYesterday(true)}>
                {day === today ? 'Yesterday' : 'Day before'}
              </Button>
              <Button size="sm" className={ADD_ACTION} onClick={newFood}>
                New food
              </Button>
            </div>

            {all === undefined ? (
              <ListSkeleton />
            ) : (
              <>
                {recentFoods.length > 0 ? (
                  <section data-fuel="recent">
                    <SectionLabel label="Recent" />
                    <FoodList foods={recentFoods} renderRow={foodRow} />
                  </section>
                ) : null}
                {frequentFoods.length > 0 ? (
                  <section data-fuel="frequent">
                    <SectionLabel label="Frequent" />
                    <FoodList foods={frequentFoods} renderRow={foodRow} />
                  </section>
                ) : null}
                {alphabetical.length > 0 ? (
                  <section data-fuel="all-foods">
                    <SectionLabel label="All foods" count={formatCount(alphabetical.length, 'food')} />
                    <VirtualFoodList foods={alphabetical} renderRow={foodRow} />
                  </section>
                ) : (
                  <EmptyState
                    icon={<PackagePlus />}
                    title="No foods on this device"
                    body="Search online, scan a barcode or add a food from its label."
                    action={
                      <Button size="sm" onClick={newFood}>
                        New food
                      </Button>
                    }
                  />
                )}
              </>
            )}
          </>
        )}
      </div>

      <PortionSheet target={portion} onClose={() => setPortion(null)} meal={meal} day={day} onEditFood={(food) => setFoodForm({ food })} />
      <QuickAddSheet target={quickAdd} onClose={() => setQuickAdd(null)} meal={meal} day={day} />
      <FoodFormSheet
        target={foodForm}
        onClose={() => setFoodForm(null)}
        onSaved={(food, created) => {
          // A food just made is usually made to be eaten: go straight on to the amount.
          if (created) setPortion({ food })
        }}
      />
      <BarcodeSheet
        open={barcode !== null}
        onOpenChange={(open) => !open && setBarcode(null)}
        initialCode={barcode?.code}
        onFood={(food) => setPortion({ food })}
        onProduct={(product) => setPortion({ food: productAsFood(product), product })}
        onCreate={(code) => setFoodForm({ barcode: code })}
      />
      <SavedMealsSheet
        open={mealsSheet !== null}
        onOpenChange={(open) => !open && setMealsSheet(null)}
        meals={savedMeals}
        initial={mealsSheet?.initial ?? null}
        slot={meal}
        day={day}
      />
      <YesterdaySheet open={yesterday} onOpenChange={setYesterday} day={day} today={today} />
    </Screen>
  )
}

function SectionLabel({ label, count }: { label: string; count?: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="eyebrow">{label}</h2>
      {count ? <span className="tick">{count}</span> : null}
    </div>
  )
}

function ListSkeleton() {
  return (
    <SkeletonGroup label="Loading foods" className="hl overflow-hidden rounded-lg border border-line bg-surface-1">
      {[0, 1, 2, 3, 4].map((i) => (
        <SkeletonRow key={i} />
      ))}
    </SkeletonGroup>
  )
}

/** A short list of foods in a card. */
function FoodList({ foods, renderRow }: { foods: readonly Food[]; renderRow: (food: Food) => ReactNode }) {
  return (
    <div role="list" className={cn('hl overflow-hidden rounded-lg border border-line bg-surface-1', listSeparators, '[&>*+*]:before:left-4')}>
      {foods.map((food) => (
        <div key={food.id} role="listitem">
          {renderRow(food)}
        </div>
      ))}
    </div>
  )
}

/**
 * Every food on the device in one card. Only the rows near the viewport are
 * in the document, so the list stays smooth however many foods there are.
 */
function VirtualFoodList({ foods, renderRow }: { foods: readonly Food[]; renderRow: (food: Food) => ReactNode }) {
  const scrollRef = useScreenScroll()
  const listRef = useRef<HTMLDivElement>(null)
  const [margin, setMargin] = useState(0)

  // Where the list starts inside the screen's scroll area. Whatever sits above it can change height.
  useLayoutEffect(() => {
    const list = listRef.current
    const scroller = scrollRef.current
    if (!list || !scroller) return
    const measure = () => {
      const top = Math.round(list.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop)
      setMargin((current) => (current === top ? current : top))
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (list.parentElement?.parentElement) observer.observe(list.parentElement.parentElement)
    return () => observer.disconnect()
  }, [scrollRef])

  // TanStack Virtual returns functions that cannot be memoised; nothing here memoises them.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: foods.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => FOOD_ROW_HEIGHT,
    getItemKey: (index) => foods[index]?.id ?? index,
    overscan: 8,
    scrollMargin: margin,
  })

  return (
    <div ref={listRef} role="list" className="hl relative overflow-hidden rounded-lg border border-line bg-surface-1" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map((item) => {
        const food = foods[item.index]
        if (!food) return null
        return (
          <div
            key={item.key}
            role="listitem"
            className={cn('absolute inset-x-0 top-0', item.index > 0 && 'before:absolute before:top-0 before:right-0 before:left-4 before:z-10 before:h-px before:bg-line before:content-[""]')}
            style={{ height: item.size, transform: `translateY(${item.start - margin}px)` }}
          >
            {renderRow(food)}
          </div>
        )
      })}
    </div>
  )
}
