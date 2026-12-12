import { ArrowLeft, Pill, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSettings, useSupplements } from '@/data/hooks'
import { nutritionRepo } from '@/data/repos'
import { SUPPLEMENT_TIMING_LABELS, SUPPLEMENT_TIMINGS, type Supplement, type SupplementTiming } from '@/data/types'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { confirm } from '@/ui/confirm'
import { EmptyState } from '@/ui/EmptyState'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { IconTile } from '@/ui/IconTile'
import { List, ListRow } from '@/ui/ListRow'
import { NumberPad } from '@/ui/NumberPad'
import { Select } from '@/ui/Select'
import { Sheet } from '@/ui/Sheet'
import { SkeletonRow } from '@/ui/Skeleton'
import { StatusPill } from '@/ui/StatusPill'
import { SwitchRow } from '@/ui/Switch'
import { TextField } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { Field, PadField } from '../components/parts'
import { reportFailure } from '../lib/entries'
import { describeSupplement, DOSE_UNITS, type SupplementStreak } from '../lib/supplements'

export interface SupplementsSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Open straight on the form for a new supplement. */
  startNew?: boolean
  streaks: ReadonlyMap<string, SupplementStreak>
}

/** What the form is editing: an existing supplement, or a new one when there is none. */
type Editing = { supplement?: Supplement; seq: number } | null

/** Add, change, pause and delete supplements. One sheet: the list, and a form that takes its place. */
export function SupplementsSheet({ open, onOpenChange, startNew, streaks }: SupplementsSheetProps) {
  const supplements = useSupplements()
  const [editing, setEditing] = useState<Editing>(null)
  // Each opening starts on the list, or on an empty form when asked to.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setEditing(startNew ? { seq: 0 } : null)
  }
  const edit = (supplement?: Supplement) => setEditing((current) => (supplement ? { supplement, seq: (current?.seq ?? 0) + 1 } : { seq: (current?.seq ?? 0) + 1 }))

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? (editing.supplement ? 'Edit supplement' : 'New supplement') : 'Supplements'}
      description={editing ? undefined : 'What you take, when, and on which days.'}
      headerAction={
        editing && (supplements?.length ?? 0) > 0 ? (
          <IconButton label="Back to the list" size="sm" variant="soft" onClick={() => setEditing(null)}>
            <ArrowLeft />
          </IconButton>
        ) : undefined
      }
      footer={
        editing ? undefined : (
          <Button variant="primary" block leading={<Plus className="size-5" />} onClick={() => edit()}>
            Add supplement
          </Button>
        )
      }
    >
      {editing ? (
        <SupplementForm
          key={`${editing.supplement?.id ?? 'new'}:${editing.seq}`}
          supplement={editing.supplement}
          onDone={() => ((supplements?.length ?? 0) === 0 && !editing.supplement ? onOpenChange(false) : setEditing(null))}
        />
      ) : supplements === undefined ? (
        <div>
          <SkeletonRow className="px-0" />
          <SkeletonRow className="px-0" />
        </div>
      ) : supplements.length === 0 ? (
        <EmptyState icon={<Pill />} title="No supplements yet" body="Add what you take to tick it off each day." />
      ) : (
        <List inset="leading" className="mt-1">
          {supplements.map((supplement) => {
            const streak = streaks.get(supplement.id)
            return (
              <ListRow
                key={supplement.id}
                size="lg"
                leading={
                  <IconTile>
                    <Pill />
                  </IconTile>
                }
                title={supplement.name}
                subtitle={[describeSupplement(supplement), streak && streak.longest > 1 ? `best ${streak.longest} d` : ''].filter(Boolean).join(' · ')}
                trailing={supplement.active ? undefined : <StatusPill size="sm">Paused</StatusPill>}
                chevron
                onClick={() => edit(supplement)}
              />
            )
          })}
        </List>
      )}
    </Sheet>
  )
}

const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const
/** Units a dose is counted in rather than weighed: the pad steps by one. */
const COUNTED_UNITS = new Set(['g', 'capsule', 'tablet', 'scoop', 'ml'])

function SupplementForm({ supplement, onDone }: { supplement?: Supplement; onDone: () => void }) {
  const { weekStartsOn } = useSettings()
  const [name, setName] = useState(supplement?.name ?? '')
  const [dose, setDose] = useState<number | null>(supplement?.doseAmount ?? null)
  const [doseUnit, setDoseUnit] = useState(supplement?.doseUnit ?? 'g')
  const [timing, setTiming] = useState<SupplementTiming>(supplement?.timing ?? 'any')
  const [days, setDays] = useState<number[]>(supplement?.daysOfWeek ?? [])
  const [active, setActive] = useState(supplement?.active ?? true)
  const [padOpen, setPadOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [showError, setShowError] = useState(false)

  const order = Array.from({ length: 7 }, (_, i) => (i + weekStartsOn) % 7)
  const everyDay = days.length === 0 || days.length === 7
  const unitOptions = [...new Set([...DOSE_UNITS, doseUnit])].map((value) => ({ value, label: value }))

  const save = async () => {
    const trimmed = name.trim()
    if (trimmed === '') {
      setShowError(true)
      haptics.error()
      return
    }
    setBusy(true)
    try {
      const hasDose = dose != null && dose > 0
      const fields = {
        name: trimmed,
        doseAmount: hasDose ? dose : undefined,
        doseUnit: hasDose ? doseUnit : undefined,
        timing,
        daysOfWeek: everyDay ? undefined : [...days].sort((a, b) => a - b),
        active,
      }
      if (supplement) await nutritionRepo.updateSupplement(supplement.id, fields)
      else await nutritionRepo.createSupplement(fields)
      haptics.success()
      onDone()
    } catch (error) {
      reportFailure(error)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!supplement) return
    const ok = await confirm({
      title: `Delete ${supplement.name}?`,
      description: 'Its history and streak are deleted with it. To keep them, pause it instead.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await nutritionRepo.removeSupplement(supplement.id)
      toast(`${supplement.name} deleted`)
      onDone()
    } catch (error) {
      reportFailure(error)
    }
  }

  return (
    <div className="flex flex-col gap-5 pt-1">
      <TextField
        label="Name"
        value={name}
        onChange={(value) => {
          setName(value)
          setShowError(false)
        }}
        placeholder="Creatine monohydrate"
        maxLength={60}
        autoComplete="off"
        enterKeyHint="done"
        error={showError ? 'Give it a name.' : undefined}
      />

      <div className="grid grid-cols-2 gap-3">
        <PadField label="Dose" value={dose} decimals={2} placeholder="Optional" onPress={() => setPadOpen(true)} />
        <Select label="Unit" value={doseUnit} onChange={setDoseUnit} options={unitOptions} nested />
      </div>

      <Select
        label="When"
        value={timing}
        onChange={setTiming}
        options={SUPPLEMENT_TIMINGS.map((value) => ({ value, label: SUPPLEMENT_TIMING_LABELS[value] }))}
        nested
      />

      <Field label="Days" hint={everyDay ? 'Every day' : `${days.length} ${days.length === 1 ? 'day' : 'days'} a week`}>
        <div className="grid grid-cols-7 gap-1.5">
          {order.map((weekdayIndex) => (
            <Chip
              key={weekdayIndex}
              selected={!everyDay && days.includes(weekdayIndex)}
              className="justify-center px-0"
              onClick={() => setDays((current) => (current.includes(weekdayIndex) ? current.filter((d) => d !== weekdayIndex) : [...current, weekdayIndex]))}
            >
              <span aria-hidden>{WEEKDAY_LETTERS[weekdayIndex]}</span>
                      <span className="sr-only">{WEEKDAY_NAMES[weekdayIndex]}</span>
            </Chip>
          ))}
        </div>
      </Field>

      {supplement ? (
        <List>
          <SwitchRow title="Taking it" subtitle="Switch off to pause it and keep its history." checked={active} onChange={setActive} />
        </List>
      ) : null}

      <div className="flex items-center gap-3 pt-1">
        {supplement ? (
          <IconButton label="Delete supplement" variant="danger" size="lg" onClick={() => void remove()}>
            <Trash2 />
          </IconButton>
        ) : null}
        <Button variant="primary" size="lg" className="min-w-0 flex-1" haptic={false} loading={busy} onClick={() => void save()}>
          {supplement ? 'Save' : 'Add supplement'}
        </Button>
      </div>

      <NumberPad
        open={padOpen}
        onOpenChange={setPadOpen}
        label="Dose"
        unit={doseUnit}
        value={dose}
        onChange={setDose}
        step={COUNTED_UNITS.has(doseUnit) ? 1 : 50}
        decimals={2}
        max={100000}
      />
    </div>
  )
}
