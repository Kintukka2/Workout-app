import { Check, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { newId } from '@/data/db'
import { defaultEquipment } from '@/data/defaults'
import { useSettings } from '@/data/hooks'
import { settingsRepo } from '@/data/repos'
import type { BarDef, EquipmentPrefs, PlateDef, WeightUnit } from '@/data/types'
import { fromDisplayWeight, round, toDisplayWeight } from '@/domain/units'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { confirm } from '@/ui/confirm'
import { formatWeight } from '@/ui/format'
import { IconButton } from '@/ui/IconButton'
import { ListRow } from '@/ui/ListRow'
import { NumberPad } from '@/ui/NumberPad'
import { Screen } from '@/ui/Screen'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Sheet } from '@/ui/Sheet'
import { Stepper } from '@/ui/Stepper'
import { SwipeRow } from '@/ui/SwipeRow'
import { SwitchRow } from '@/ui/Switch'
import { TextField } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { Group, Groups } from '../components/Group'

function saveEquipment(patch: Partial<EquipmentPrefs>): void {
  settingsRepo.update({ equipment: patch }).catch(() => toast.error('Could not save the equipment'))
}

/** Two weights are the same plate when they are within five grams (a 45 lb plate is 20.41 kg). */
const samePlate = (a: number, b: number): boolean => Math.abs(a - b) < 0.005

/** Heaviest first, the order they go on the bar. */
const byWeightDesc = (a: PlateDef, b: PlateDef): number => b.weightKg - a.weightKg

/** `/settings/equipment`: the bars and plates the plate calculator loads from. */
export function Component() {
  const settings = useSettings()
  const { equipment } = settings
  // The editor can be read in either unit whatever the app shows elsewhere: a
  // kilogram lifter in a gym with pound plates adds them as 45s, not 20.41s.
  const [unit, setUnit] = useState<WeightUnit>(settings.units.weight)
  const [barSheet, setBarSheet] = useState<{ bar: BarDef | null } | null>(null)
  const [addingPlate, setAddingPlate] = useState(false)
  const [newPlate, setNewPlate] = useState<number | null>(null)

  const plates = useMemo(() => [...equipment.plates].sort(byWeightDesc), [equipment.plates])
  const defaultBar = equipment.bars.find((bar) => bar.id === equipment.defaultBarId) ?? equipment.bars[0]

  const summary = useMemo(() => {
    const usable = plates.filter((plate) => plate.count >= 2)
    const perSideKg = usable.reduce((sum, plate) => sum + plate.weightKg * Math.floor(plate.count / 2), 0)
    const smallest = usable.at(-1)
    return {
      maxKg: (defaultBar?.weightKg ?? 0) + perSideKg * 2,
      jumpKg: smallest ? smallest.weightKg * 2 : undefined,
    }
  }, [plates, defaultBar])

  const setPlateCount = (weightKg: number, count: number) => {
    saveEquipment({ plates: equipment.plates.map((plate) => (samePlate(plate.weightKg, weightKg) ? { ...plate, count } : plate)) })
  }

  const removePlate = (plate: PlateDef) => {
    const before = equipment.plates
    saveEquipment({ plates: before.filter((p) => !samePlate(p.weightKg, plate.weightKg)) })
    toast.undo(`${formatWeight(plate.weightKg, unit)} plates removed`, () => saveEquipment({ plates: before }))
  }

  const addPlate = () => {
    if (newPlate == null || !(newPlate > 0)) return
    const weightKg = round(fromDisplayWeight(newPlate, unit), 4)
    if (equipment.plates.some((plate) => samePlate(plate.weightKg, weightKg))) {
      toast(`${formatWeight(weightKg, unit)} is already in the list`)
      return
    }
    saveEquipment({ plates: [...equipment.plates, { weightKg, count: 2 }].sort(byWeightDesc) })
    toast.success(`${formatWeight(weightKg, unit)} plates added`, { description: 'One pair. Set how many you have.' })
  }

  const reset = async (to: WeightUnit) => {
    const ok = await confirm({
      title: `Use the standard ${to === 'kg' ? 'kilogram' : 'pound'} set?`,
      description: 'Your bars and plates are replaced with a typical gym set. Weight steps are kept.',
      confirmLabel: 'Replace',
    })
    if (!ok) return
    const fresh = defaultEquipment(to)
    saveEquipment({ bars: fresh.bars, defaultBarId: fresh.defaultBarId, plates: fresh.plates })
    setUnit(to)
    toast.success(`Standard ${to} set in place`)
  }

  return (
    <Screen
      title="Bars and plates"
      eyebrow="Training"
      back="/settings/training"
      subheader={
        <SegmentedControl
          label="Show weights in"
          mono
          value={unit}
          onChange={setUnit}
          options={[
            { value: 'kg', label: 'Kilograms' },
            { value: 'lb', label: 'Pounds' },
          ]}
        />
      }
    >
      <Groups>
        <Card padding="lg">
          <dl className="grid grid-cols-2 gap-4">
            <div className="min-w-0">
              <dt className="eyebrow">Heaviest load</dt>
              <dd className="mt-1.5 flex items-baseline gap-1.5">
                <span className="display text-3xl leading-none">{formatWeight(summary.maxKg, unit, { unit: false, maxDecimals: unit === 'kg' ? 1 : 0 })}</span>
                <span className="unit">{unit}</span>
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="eyebrow">Smallest jump</dt>
              <dd className="mt-1.5 flex items-baseline gap-1.5">
                <span className="display text-3xl leading-none">
                  {summary.jumpKg !== undefined ? formatWeight(summary.jumpKg, unit, { unit: false }) : '–'}
                </span>
                <span className="unit">{unit}</span>
              </dd>
            </div>
          </dl>
          <p className="mt-3.5 border-t border-line pt-3 text-xs leading-[1.5] text-fg-2">
            On the {defaultBar ? defaultBar.name.toLowerCase() : 'bar'}, with every pair loaded. The plate calculator uses this inventory.
          </p>
        </Card>

        <Group
          eyebrow="Bars"
          trailing={
            <IconButton label="Add a bar" size="sm" variant="soft" onClick={() => setBarSheet({ bar: null })}>
              <Plus />
            </IconButton>
          }
        >
          {equipment.bars.map((bar) => (
            <ListRow
              key={bar.id}
              title={bar.name}
              subtitle={bar.id === defaultBar?.id ? 'Default' : undefined}
              onClick={() => setBarSheet({ bar })}
              chevron
              trailing={<span className="font-medium text-fg">{formatWeight(bar.weightKg, unit)}</span>}
            />
          ))}
        </Group>

        <Group
          eyebrow="Plates"
          footnote="Count every plate you have. The calculator loads them in pairs, one on each side. Swipe a row left to remove it."
          trailing={
            <IconButton
              label="Add a plate size"
              size="sm"
              variant="soft"
              onClick={() => {
                setNewPlate(null)
                setAddingPlate(true)
              }}
            >
              <Plus />
            </IconButton>
          }
        >
          {plates.map((plate) => (
            <SwipeRow key={plate.weightKg} onDelete={() => removePlate(plate)} actionLabel="Remove">
              <div className="flex min-h-16 items-center gap-3 bg-surface-1 px-4 py-2">
                <PlateGlyph weightKg={plate.weightKg} maxKg={plates[0]?.weightKg ?? plate.weightKg} dim={plate.count < 2} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-base font-medium text-fg">{formatWeight(plate.weightKg, unit)}</div>
                  <div className="mt-0.5 truncate text-sm text-fg-2">
                    {plate.count >= 2 ? `${Math.floor(plate.count / 2)} per side` : 'Not enough for a pair'}
                  </div>
                </div>
                <Stepper
                  label={`${formatWeight(plate.weightKg, unit)} plates`}
                  value={plate.count}
                  onChange={(count) => setPlateCount(plate.weightKg, count)}
                  step={2}
                  min={0}
                  max={40}
                />
              </div>
            </SwipeRow>
          ))}
          {plates.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-fg-2">No plates. Add a size, or start from a standard set below.</div>
          ) : null}
        </Group>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" leading={<RotateCcw className="size-4" />} onClick={() => void reset('kg')}>
            Standard kg set
          </Button>
          <Button size="sm" variant="ghost" leading={<RotateCcw className="size-4" />} onClick={() => void reset('lb')}>
            Standard lb set
          </Button>
        </div>
      </Groups>

      <BarSheet
        state={barSheet}
        onClose={() => setBarSheet(null)}
        unit={unit}
        equipment={equipment}
      />

      <NumberPad
        open={addingPlate}
        onOpenChange={setAddingPlate}
        onDone={addPlate}
        label="New plate size"
        unit={unit}
        value={newPlate}
        onChange={setNewPlate}
        step={unit === 'kg' ? 2.5 : 5}
        decimals={2}
        max={100}
        hint="The weight of one plate"
      />
    </Screen>
  )
}

/** A plate seen edge-on: taller and thicker as it gets heavier. Drawn in the same idiom as the plate calculator. */
function PlateGlyph({ weightKg, maxKg, dim }: { weightKg: number; maxKg: number; dim: boolean }) {
  const ratio = maxKg > 0 ? Math.min(1, weightKg / maxKg) : 1
  const height = Math.round(14 + 22 * Math.sqrt(ratio))
  const width = Math.round(5 + 7 * ratio)
  return (
    <span aria-hidden className="grid h-10 w-7 shrink-0 place-items-center">
      <span
        className={cn('rounded-[3px] border border-white/25 bg-white/14', dim && 'opacity-40')}
        style={{ height, width }}
      />
    </span>
  )
}

interface BarSheetProps {
  /** `null` when closed; `{ bar: null }` to add a bar. */
  state: { bar: BarDef | null } | null
  onClose: () => void
  unit: WeightUnit
  equipment: EquipmentPrefs
}

function BarSheet({ state, onClose, unit, equipment }: BarSheetProps) {
  const bar = state?.bar ?? null
  const [name, setName] = useState('')
  const [weight, setWeight] = useState('')
  const [isDefault, setIsDefault] = useState(false)
  const [touched, setTouched] = useState(false)

  // Load the bar being edited each time the sheet opens.
  useEffect(() => {
    if (!state) return
    setName(bar?.name ?? '')
    setWeight(bar ? String(round(toDisplayWeight(bar.weightKg, unit), unit === 'kg' ? 2 : 1)) : '')
    setIsDefault(bar ? bar.id === equipment.defaultBarId : equipment.bars.length === 0)
    setTouched(false)
    // Only when the sheet opens for another bar, not on every equipment change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  const parsed = Number(weight.replace(',', '.'))
  const weightError = weight.trim() === '' || !Number.isFinite(parsed) || parsed <= 0 || parsed > 200 ? `Enter the bar's weight in ${unit}` : undefined
  const nameError = name.trim() === '' ? 'Give the bar a name' : undefined

  const save = () => {
    setTouched(true)
    if (weightError || nameError) return
    const next: BarDef = { id: bar?.id ?? newId(), name: name.trim(), weightKg: round(fromDisplayWeight(parsed, unit), 4) }
    const bars = bar ? equipment.bars.map((b) => (b.id === bar.id ? next : b)) : [...equipment.bars, next]
    const defaultBarId = isDefault ? next.id : equipment.defaultBarId === next.id ? (bars.find((b) => b.id !== next.id)?.id ?? next.id) : equipment.defaultBarId
    saveEquipment({ bars, defaultBarId })
    onClose()
  }

  const remove = () => {
    if (!bar) return
    const before = { bars: equipment.bars, defaultBarId: equipment.defaultBarId }
    const bars = equipment.bars.filter((b) => b.id !== bar.id)
    saveEquipment({ bars, defaultBarId: equipment.defaultBarId === bar.id ? (bars[0]?.id ?? '') : equipment.defaultBarId })
    onClose()
    toast.undo(`${bar.name} removed`, () => saveEquipment(before))
  }

  const lastBar = bar !== null && equipment.bars.length <= 1

  return (
    <Sheet
      open={state !== null}
      onOpenChange={(open) => !open && onClose()}
      title={bar ? 'Edit bar' : 'Add a bar'}
      footer={
        <div className="flex gap-2">
          {bar ? (
            <IconButton label="Remove this bar" variant="danger" size="lg" className="size-12" disabled={lastBar} onClick={remove}>
              <Trash2 />
            </IconButton>
          ) : null}
          <Button variant="primary" block leading={<Check className="size-5" strokeWidth={2.5} />} onClick={save}>
            {bar ? 'Save' : 'Add bar'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pt-1">
        <TextField
          label="Name"
          value={name}
          onChange={setName}
          placeholder="Olympic bar"
          error={touched ? nameError : undefined}
          autoComplete="off"
          maxLength={32}
        />
        <TextField
          label="Weight"
          value={weight}
          onChange={setWeight}
          inputMode="decimal"
          placeholder={unit === 'kg' ? '20' : '45'}
          trailing={<span className="unit">{unit}</span>}
          error={touched ? weightError : undefined}
          autoComplete="off"
        />
        <div className="hl overflow-hidden rounded-lg border border-line bg-surface-2">
          <SwitchRow
            title="Default bar"
            subtitle="Used when a calculator opens"
            checked={isDefault}
            onChange={setIsDefault}
            disabled={bar !== null && bar.id === equipment.defaultBarId && equipment.bars.length <= 1}
          />
        </div>
      </div>
    </Sheet>
  )
}
