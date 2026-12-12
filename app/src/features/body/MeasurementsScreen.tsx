import { Plus, Ruler } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useBodyEntries, useSettings } from '@/data/hooks'
import { bodyRepo } from '@/data/repos'
import { MEASUREMENT_SITE_INFO, type BodyEntry, type Day, type LengthUnit, type MeasurementSite, type Measurements } from '@/data/types'
import { navyBodyFatPct, waistToHeight } from '@/domain/bodycomp'
import { dayStart, isDay } from '@/domain/dates'
import { measurementSeries, type DayValue } from '@/domain/trend'
import { fromDisplayLength, round, toDisplayLength } from '@/domain/units'
import { Button, Card, DayField, EmptyState, List, Screen, SectionHeader, Sheet, Skeleton, SkeletonGroup, SkeletonRow, TextField, haptics, toast, useToday } from '@/ui'
import { Sparkline } from '@/ui/charts'
import { formatDate, formatLength, formatNumber, formatRelativeDay } from '@/ui/format'
import { CaptionUnit, Change, Fact } from './components/parts'
import { monthTick } from './components/monthTick'
import { TrendChart, type TrendSeries } from './components/TrendChart'

/** A place the tape goes: one site, or a left and right pair shown together. */
interface Spot {
  key: string
  label: string
  hint: string
  /** Right first, as the body figure shows it. */
  sites: MeasurementSite[]
}

const spot = (site: MeasurementSite): Spot => {
  const info = MEASUREMENT_SITE_INFO[site]
  return info.pair ? { key: info.base, label: info.base, hint: info.hint, sites: info.side === 'right' ? [site, info.pair] : [info.pair, site] } : { key: site, label: info.name, hint: info.hint, sites: [site] }
}

const GROUPS: { title: string; spots: Spot[] }[] = [
  { title: 'Torso', spots: (['neck', 'shoulders', 'chest', 'waist', 'abdomen', 'hips'] as const).map(spot) },
  { title: 'Arms', spots: (['bicepRight', 'forearmRight'] as const).map(spot) },
  { title: 'Legs', spots: (['thighRight', 'calfRight'] as const).map(spot) },
]

const sideOf = (site: MeasurementSite): string => (MEASUREMENT_SITE_INFO[site].side === 'left' ? 'L' : MEASUREMENT_SITE_INFO[site].side === 'right' ? 'R' : '')

/** `/body/measurements`: tape measurements by site, with their history. */
export function Component() {
  const settings = useSettings()
  const unit = settings.units.length
  const today = useToday()
  const entries = useBodyEntries()
  const [params] = useSearchParams()
  const [adding, setAdding] = useState(params.get('add') !== null)
  const [open, setOpen] = useState<Spot | null>(null)

  const measured = useMemo(() => (entries ?? []).filter((entry) => Object.keys(entry.measurementsCm ?? {}).length > 0), [entries])
  const series = useMemo(() => {
    const map = new Map<MeasurementSite, DayValue[]>()
    for (const group of GROUPS) for (const s of group.spots) for (const site of s.sites) map.set(site, measurementSeries(measured, site))
    return map
  }, [measured])
  const latest = (site: MeasurementSite) => series.get(site)?.at(-1)?.value

  return (
    <Screen
      title="Measurements"
      eyebrow={measured.length > 0 ? `Last ${formatRelativeDay(measured[measured.length - 1].day)}` : undefined}
      back="/body"
      footer={
        measured.length > 0 ? (
          <Button variant="primary" block leading={<Plus className="size-5" />} onClick={() => setAdding(true)}>
            Add measurements
          </Button>
        ) : undefined
      }
    >
      {entries === undefined ? (
        <SkeletonGroup label="Loading measurements" className="flex flex-col gap-5">
          <Skeleton className="h-24 rounded-lg" />
          <div>
            {[0, 1, 2, 3, 4].map((i) => (
              <SkeletonRow key={i} />
            ))}
          </div>
        </SkeletonGroup>
      ) : measured.length === 0 ? (
        <EmptyState
          size="page"
          icon={<Ruler />}
          title="No measurements yet"
          body="A tape shows where size changes: waist, chest, arms, thighs. Measure every few weeks, at the same time of day."
          action={
            <Button variant="primary" leading={<Plus className="size-5" />} onClick={() => setAdding(true)}>
              Add measurements
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-6 pb-2">
          <Derived waist={latest('waist')} neck={latest('neck')} hips={latest('hips')} heightCm={settings.profile.heightCm} sex={settings.profile.sex} />
          {GROUPS.map((group) => {
            const spots = group.spots.filter((s) => s.sites.some((site) => (series.get(site)?.length ?? 0) > 0))
            if (spots.length === 0) return null
            return (
              <section key={group.title}>
                <SectionHeader eyebrow={group.title} />
                <List>
                  {spots.map((s) => (
                    <SpotRow key={s.key} spot={s} series={series} unit={unit} onOpen={() => setOpen(s)} />
                  ))}
                </List>
              </section>
            )
          })}
        </div>
      )}

      <SpotSheet spot={open} series={series} unit={unit} onClose={() => setOpen(null)} />
      <MeasureForm open={adding} onOpenChange={setAdding} entries={measured} unit={unit} today={today} weekStartsOn={settings.weekStartsOn} />
    </Screen>
  )
}

/** Two figures a tape gives beyond its own numbers. Shown only when the measurements for them exist. */
function Derived({ waist, neck, hips, heightCm, sex }: { waist?: number; neck?: number; hips?: number; heightCm?: number; sex?: 'male' | 'female' }) {
  const ratio = waist !== undefined && heightCm ? waistToHeight(waist, heightCm) : undefined
  const navy = sex && heightCm && neck !== undefined && waist !== undefined ? navyBodyFatPct({ sex, heightCm, neckCm: neck, waistCm: waist, hipCm: hips }) : undefined
  if (ratio === undefined && navy === undefined) return null
  return (
    <Card padding="md" className="grid grid-cols-2 gap-4">
      {ratio !== undefined ? (
        <Fact
          label="Waist to height"
          value={formatNumber(ratio, { decimals: 2 })}
          sub={<span className={ratio < 0.5 ? 'text-mint' : 'text-amber'}>{ratio < 0.5 ? 'Under 0.5, the usual guide' : 'Guide: under 0.5'}</span>}
        />
      ) : null}
      {navy !== undefined ? <Fact label="Body fat, tape estimate" value={formatNumber(navy, { decimals: 1 })} unit="%" sub="US Navy method, rough" /> : null}
    </Card>
  )
}

function SpotRow({ spot: s, series, unit, onOpen }: { spot: Spot; series: Map<MeasurementSite, DayValue[]>; unit: LengthUnit; onOpen: () => void }) {
  // The sparkline follows the first side that has data.
  const lead = s.sites.find((site) => (series.get(site)?.length ?? 0) > 0) ?? s.sites[0]
  const points = series.get(lead) ?? []
  return (
    <button
      type="button"
      className="flex min-h-17 w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-(--dur-base) ease-out active:bg-white/5"
      onClick={() => {
        haptics.tap()
        onOpen()
      }}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium text-fg">{s.label}</span>
        <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-fg-2">
          {s.sites.map((site) => {
            const values = series.get(site) ?? []
            const last = values.at(-1)
            const before = values.at(-2)
            if (!last) return null
            return (
              <span key={site} className="whitespace-nowrap">
                {sideOf(site) ? <span className="tick mr-1">{sideOf(site)}</span> : null}
                <span className="font-medium text-fg tabular-nums">{formatLength(last.value, unit, { decimals: 1 })}</span>
                {before ? <Change value={toDisplayLength(last.value - before.value, unit)} unit={` ${unit}`} className="ml-1.5 text-xs" /> : null}
              </span>
            )
          })}
        </span>
      </span>
      {/* The line is context; only its last point, the figure beside it, is lit. */}
      {points.length > 1 ? <Sparkline width={72} data={points.map((point) => point.value)} height={30} /> : null}
    </button>
  )
}

/** One site over time: a chart, then the readings. A pair is two series. */
function SpotSheet({ spot: s, series, unit, onClose }: { spot: Spot | null; series: Map<MeasurementSite, DayValue[]>; unit: LengthUnit; onClose: () => void }) {
  // Keep the last spot while the sheet closes, so its content does not vanish mid-animation.
  const [shown, setShown] = useState<Spot | null>(s)
  if (s && s !== shown) setShown(s)
  const current = s ?? shown

  const chart = useMemo<TrendSeries[]>(() => {
    if (!current) return []
    // One side leads in lime; the other is drawn in neutral, with rings for dots, so the two differ by more than colour.
    return current.sites
      .map((site, index) => ({
        id: site,
        label: current.sites.length > 1 ? (MEASUREMENT_SITE_INFO[site].side === 'left' ? 'Left' : 'Right') : current.label,
        tone: index === 0 ? ('accent' as const) : ('neutral' as const),
        hollow: index > 0,
        dots: true,
        data: (series.get(site) ?? []).map((point) => ({ x: dayStart(point.day), y: round(toDisplayLength(point.value, unit), 1) })),
      }))
      .filter((line) => line.data.length > 0)
  }, [current, series, unit])

  const days = useMemo(() => {
    if (!current) return []
    const all = new Set<Day>()
    for (const site of current.sites) for (const point of series.get(site) ?? []) all.add(point.day)
    return [...all].sort().reverse()
  }, [current, series])

  return (
    <Sheet open={s !== null} onOpenChange={(next) => !next && onClose()} title={current?.label ?? 'Site'} description={current?.hint} size="full">
      {current ? (
        <>
          {chart.some((line) => line.data.length > 1) ? (
            <TrendChart height={210} curve="linear" label={`${current.label} over time`} unit={unit} formatY={(value) => formatNumber(value, { decimals: 1 })} formatX={monthTick} formatReadoutX={(x) => formatDate(x, 'medium')} series={chart} />
          ) : (
            <p className="text-sm text-fg-2">One measurement so far. The chart appears from the second.</p>
          )}
          <table className="mt-5 w-full text-sm">
            <thead>
              <tr className="tick">
                <th className="py-2 text-left font-medium">Date</th>
                {current.sites.map((site) => (
                  <th key={site} className="py-2 pl-3 text-right font-medium">
                    {/* A column of one site is headed by its unit, which keeps its case. */}
                    {current.sites.length > 1 ? MEASUREMENT_SITE_INFO[site].side === 'left' ? 'Left' : 'Right' : <CaptionUnit>{unit}</CaptionUnit>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line border-t border-line">
              {days.map((day) => (
                <tr key={day}>
                  <th scope="row" className="py-2.5 text-left font-normal text-fg-2">
                    {formatDate(day, 'medium')}
                  </th>
                  {current.sites.map((site) => {
                    const value = series.get(site)?.find((point) => point.day === day)?.value
                    return (
                      <td key={site} className="py-2.5 pl-3 text-right font-medium text-fg tabular-nums">
                        {formatLength(value, unit, { decimals: 1, unit: current.sites.length === 1 ? false : undefined })}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </Sheet>
  )
}

/** What a day already has, as the text the form shows. */
function typedFor(entries: readonly BodyEntry[], day: Day, unit: LengthUnit): Partial<Record<MeasurementSite, string>> {
  const typed: Partial<Record<MeasurementSite, string>> = {}
  for (const entry of entries) {
    if (entry.day !== day) continue
    for (const [site, value] of Object.entries(entry.measurementsCm ?? {}) as [MeasurementSite, number][]) typed[site] = String(round(toDisplayLength(value, unit), 1))
  }
  return typed
}

/** The form for one day's measurements. A day that already has some opens with them filled in. */
function MeasureForm({
  open,
  onOpenChange,
  entries,
  unit,
  today,
  weekStartsOn,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  entries: BodyEntry[]
  unit: LengthUnit
  today: Day
  weekStartsOn: 0 | 1
}) {
  const [day, setDay] = useState<Day>(today)
  const [typed, setTyped] = useState<Partial<Record<MeasurementSite, string>>>({})
  const [wasOpen, setWasOpen] = useState(false)

  // Each opening starts on today, from what today already has.
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setDay(today)
      setTyped(typedFor(entries, today, unit))
    }
  }
  // Moving the form to another day starts it from what that day has.
  const changeDay = (next: Day) => {
    setDay(next)
    setTyped(typedFor(entries, next, unit))
  }

  const onDayValues = useMemo(() => {
    const merged: Measurements = {}
    for (const entry of entries) if (entry.day === day) Object.assign(merged, entry.measurementsCm)
    return merged
  }, [entries, day])
  const lastValues = useMemo(() => {
    const merged: Measurements = {}
    for (const entry of entries) if (entry.day <= day) Object.assign(merged, entry.measurementsCm)
    return merged
  }, [entries, day])
  const [saving, setSaving] = useState(false)

  const parse = (text: string | undefined): number | undefined | 'bad' => {
    if (!text || text.trim() === '') return undefined
    const value = Number(text.replace(',', '.'))
    if (!Number.isFinite(value)) return 'bad'
    const cm = fromDisplayLength(value, unit)
    return cm >= 5 && cm <= 300 ? round(cm, 2) : 'bad'
  }
  const invalid = Object.values(typed).some((text) => parse(text) === 'bad')
  const filled = Object.values(typed).filter((text) => typeof parse(text) === 'number').length
  const removed = (Object.keys(onDayValues) as MeasurementSite[]).filter((site) => parse(typed[site]) === undefined).length

  const save = async () => {
    if (invalid || !isDay(day)) return
    const values: Measurements = {}
    for (const site of Object.keys(MEASUREMENT_SITE_INFO) as MeasurementSite[]) {
      const value = parse(typed[site])
      if (typeof value === 'number') values[site] = value
      else if (onDayValues[site] !== undefined) values[site] = undefined // cleared: remove it from the day
    }
    setSaving(true)
    try {
      await bodyRepo.logMeasurements(values, { day, ts: day === today ? Date.now() : dayStart(day) + 12 * 3_600_000 })
      toast.success('Measurements saved', { description: formatDate(day, 'long') })
      onOpenChange(false)
    } catch {
      toast.error('The measurements could not be saved')
    } finally {
      setSaving(false)
    }
  }

  const field = (site: MeasurementSite, label: string) => (
    <TextField
      key={site}
      label={label}
      inputMode="decimal"
      enterKeyHint="next"
      autoComplete="off"
      value={typed[site] ?? ''}
      onChange={(text) => setTyped((current) => ({ ...current, [site]: text }))}
      placeholder={lastValues[site] !== undefined ? formatNumber(toDisplayLength(lastValues[site], unit), { decimals: 1 }) : '0.0'}
      trailing={unit}
      error={parse(typed[site]) === 'bad' ? 'Not a tape measurement' : undefined}
    />
  )

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Add measurements"
      description="Fill in what you measured. The rest stays as it was."
      size="full"
      footer={
        <Button variant="primary" block loading={saving} disabled={invalid || (filled === 0 && removed === 0)} onClick={() => void save()}>
          {filled > 0 ? `Save ${filled} ${filled === 1 ? 'measurement' : 'measurements'}` : removed > 0 ? 'Save changes' : 'Save'}
        </Button>
      }
    >
      <div className="flex flex-col gap-6 pb-2">
        <DayField label="Date" title="Day of the measurements" value={day} onChange={changeDay} nested weekStartsOn={weekStartsOn} />
        {GROUPS.map((group) => (
          <fieldset key={group.title} className="flex flex-col gap-4">
            <legend className="eyebrow mb-3">{group.title}</legend>
            {group.spots.map((s) =>
              s.sites.length === 1 ? (
                <div key={s.key}>
                  {field(s.sites[0], s.label)}
                  <p className="mt-1.5 text-xs text-fg-2">{s.hint}</p>
                </div>
              ) : (
                <div key={s.key}>
                  <div className="grid grid-cols-2 gap-3">{s.sites.map((site) => field(site, `${s.label}, ${MEASUREMENT_SITE_INFO[site].side}`))}</div>
                  <p className="mt-1.5 text-xs text-fg-2">{s.hint}</p>
                </div>
              ),
            )}
          </fieldset>
        ))}
      </div>
    </Sheet>
  )
}
