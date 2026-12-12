import { ChevronsUpDown, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useLabReports, useLatestBiomarkers, useSettings } from '@/data/hooks'
import type { BiomarkerResult, LabReport } from '@/data/types'
import { parseLabValue, rangeForSex } from '@/domain/biomarkers'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { cn } from '@/ui/cn'
import { haptics } from '@/ui/haptics'
import { Select } from '@/ui/Select'
import { Sheet } from '@/ui/Sheet'
import { TextField } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { useToday } from '@/ui/useToday'
import { catalogueResult, customResult } from '../lib/importPlan'
import { addResult, updateResult } from '../lib/store'
import { displayUnit, formatRange, formatResult, fromCanonical, prettyUnit, rangeInUnit, sameUnit, unitsFor } from '../lib/units'
import { DayField } from '@/ui/DayField'
import { choiceFor, type MarkerChoice } from '../lib/markers'
import { MarkerPicker } from './MarkerPicker'

export interface ResultSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The result to change. Without it the sheet adds a new one. */
  editing?: { result: BiomarkerResult; report?: LabReport | null }
  /** Marker to start a new result with. */
  markerId?: string
  /** Custom markers already in use, offered in the picker. */
  custom?: readonly MarkerChoice[]
  onSaved?: (markerId: string) => void
  /** Offers "Delete result" while editing. */
  onDelete?: (result: BiomarkerResult) => void
}

/**
 * Add a result by hand, or change a stored one: marker, value, unit, date,
 * laboratory and, if the report printed one, its own reference range.
 */
export function ResultSheet({ open, onOpenChange, editing, markerId, custom, onSaved, onDelete }: ResultSheetProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Edit result' : 'Add result'}
      description={editing ? undefined : 'Type the value as the report prints it.'}
      padded={false}
      bodyClassName={FORM_SHEET_BODY}
    >
      {/* Keyed so that each opening starts a fresh form. */}
      {open ? <ResultForm key={editing?.result.id ?? markerId ?? 'new'} onOpenChange={onOpenChange} editing={editing} markerId={markerId} custom={custom} onSaved={onSaved} onDelete={onDelete} /> : null}
    </Sheet>
  )
}

/**
 * Body of a sheet that holds a form with its own pinned actions: the form
 * scrolls, the buttons stay at the bottom edge.
 */
export const FORM_SHEET_BODY = 'flex flex-col overflow-hidden! pb-0'

/** The scrolling part and the pinned bar of such a form. */
export const FORM_SCROLL = 'scroll-y flex min-h-0 flex-1 flex-col gap-4 px-gutter pb-4'
export const FORM_ACTIONS = 'flex shrink-0 gap-3 border-t border-line px-gutter pt-3 pb-[calc(var(--safe-bottom)+0.75rem)]'

function numberText(value: number | undefined): string {
  return value === undefined ? '' : String(Number(value.toFixed(4)))
}

function ResultForm({ onOpenChange, editing, markerId, custom = [], onSaved, onDelete }: Omit<ResultSheetProps, 'open'>) {
  const today = useToday()
  const settings = useSettings()
  const latest = useLatestBiomarkers()
  const reports = useLabReports()
  const current = editing?.result

  const [choice, setChoice] = useState<MarkerChoice | undefined>(() => {
    const id = current?.markerId ?? markerId
    return id ? choiceFor(id, current?.name ?? custom.find((c) => c.markerId === id)?.name) : undefined
  })
  const def = choice?.def

  // The unit starts as the one the stored value was printed in, else the one this marker was last reported in.
  const [unit, setUnit] = useState<string | null>(() => (current ? (current.rawUnit && (!def || fromCanonical(def, 1, current.rawUnit) !== undefined) ? current.rawUnit : current.unit) : null))
  const lastUnit = choice ? displayUnit(def, latest?.get(choice.markerId)) : ''
  const shownUnit = unit ?? lastUnit

  const [valueText, setValueText] = useState(() => (current ? formatResult(def, current, shownUnit).replace(/,/g, '') : ''))
  const [day, setDay] = useState(() => editing?.report?.day ?? current?.day ?? today)
  const [lab, setLab] = useState<string | null>(() => (editing ? (editing.report?.lab ?? '') : null))
  const [lowText, setLowText] = useState(() => {
    const range = current && def ? rangeInUnit(def, { ...(current.refLow !== undefined ? { low: current.refLow } : {}) }, shownUnit) : undefined
    return numberText(def ? range?.low : current?.refLow)
  })
  const [highText, setHighText] = useState(() => {
    const range = current && def ? rangeInUnit(def, { ...(current.refHigh !== undefined ? { high: current.refHigh } : {}) }, shownUnit) : undefined
    return numberText(def ? range?.high : current?.refHigh)
  })
  const [picking, setPicking] = useState(false)
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)

  // The laboratory starts as the one of the most recent report, which is usually the same one.
  const recentLabs = [...new Set((reports ?? []).map((r) => r.lab).filter((l): l is string => !!l))].slice(0, 3)
  const shownLab = lab ?? recentLabs[0] ?? ''

  const value = parseLabValue(valueText)
  const low = lowText.trim() === '' ? undefined : parseLabValue(lowText)?.value
  const high = highText.trim() === '' ? undefined : parseLabValue(highText)?.value
  const rangeInvalid = (lowText.trim() !== '' && low === undefined) || (highText.trim() !== '' && high === undefined) || (low !== undefined && high !== undefined && low > high)
  const errors = {
    marker: choice ? undefined : 'Pick a marker',
    value: value ? undefined : valueText.trim() === '' ? 'Enter the value' : 'Not a number',
    range: rangeInvalid ? 'Low must be a number below high' : undefined,
  }
  const valid = !errors.marker && !errors.value && !errors.range

  const typical = def ? formatRange(def, rangeInUnit(def, rangeForSex(def.reference, settings.profile.sex), shownUnit), shownUnit) : ''

  const save = async (another: boolean) => {
    setTried(true)
    if (!choice || !value || !valid) {
      haptics.warning()
      return
    }
    const entry: Parameters<typeof customResult>[0] = { name: choice.name, value: value.value }
    if (shownUnit) entry.unit = shownUnit
    const comparator = value.comparator ?? (current && value.value === (current.rawValue ?? current.value) ? current.comparator : undefined)
    if (comparator) entry.comparator = comparator
    if (low !== undefined) entry.refLow = low
    if (high !== undefined) entry.refHigh = high
    if (current?.note) entry.note = current.note
    const input = def ? catalogueResult(def, entry) : customResult(entry)
    if (!input) {
      toast.error('That unit cannot be converted for this marker')
      return
    }
    setSaving(true)
    try {
      const target = { day, ...(shownLab.trim() ? { lab: shownLab.trim() } : {}) }
      if (current) await updateResult(current, input, target)
      else await addResult(input, target)
      toast.success(current ? 'Result updated' : `${choice.name} saved`)
      onSaved?.(choice.markerId)
      if (another && !current) {
        // Same draw: keep the day and the laboratory, start the next marker.
        setChoice(undefined)
        setUnit(null)
        setValueText('')
        setLowText('')
        setHighText('')
        setTried(false)
        setPicking(true)
      } else {
        onOpenChange(false)
      }
    } catch {
      toast.error('Could not save the result')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className={FORM_SCROLL}>
        <div>
          <span id="result-marker-label" className="mb-1.5 block text-sm font-medium text-fg-2">
            Marker
          </span>
          <button
            type="button"
            aria-labelledby="result-marker-label"
            aria-haspopup="dialog"
            disabled={!!current}
            onClick={() => {
              haptics.tap()
              setPicking(true)
            }}
            className={cn(
              'press hl flex min-h-12 w-full items-center gap-2.5 rounded-md border bg-surface-2 px-3.5 py-2 text-left active:bg-surface-3 disabled:opacity-100',
              tried && errors.marker ? 'border-coral/60' : 'border-line-strong',
            )}
          >
            <span className="min-w-0 flex-1">
              <span className={cn('block truncate text-md', choice ? 'text-fg' : 'text-fg-3')}>{choice?.name ?? 'Pick a marker'}</span>
              {def ? <span className="block truncate text-xs text-fg-2">{def.description}</span> : choice ? <span className="block text-xs text-fg-2">Custom marker</span> : null}
            </span>
            {current ? null : <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-fg-2" />}
          </button>
          {tried && errors.marker ? (
            <p role="alert" className="mt-1.5 text-xs text-coral">
              {errors.marker}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_9.5rem] items-start gap-3">
          <TextField
            label="Value"
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            placeholder="0.0"
            value={valueText}
            onChange={setValueText}
            error={tried ? errors.value : undefined}
          />
          {def ? (
            <Select
              label="Unit"
              nested
              value={unitsFor(def).find((u) => sameUnit(u, shownUnit)) ?? def.unit}
              onChange={setUnit}
              options={unitsFor(def).map((u) => ({ value: u, label: prettyUnit(u) || u }))}
            />
          ) : (
            <TextField label="Unit" autoComplete="off" autoCapitalize="none" placeholder="mmol/L" value={shownUnit} onChange={setUnit} />
          )}
        </div>

        <DayField label="Collected" title="Day the sample was taken" value={day} onChange={setDay} nested weekStartsOn={settings.weekStartsOn} />

        <div>
          <TextField label="Laboratory" autoComplete="off" placeholder="Optional" value={shownLab} onChange={setLab} />
          {recentLabs.length > 0 && !recentLabs.includes(shownLab) ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {recentLabs.map((name) => (
                <Chip key={name} size="sm" onClick={() => setLab(name)}>
                  {name}
                </Chip>
              ))}
            </div>
          ) : null}
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-fg-2">Range printed on the report</legend>
          <div className="grid grid-cols-2 gap-3">
            <TextField aria-label="Range low" inputMode="decimal" autoComplete="off" placeholder="Low" value={lowText} onChange={setLowText} />
            <TextField aria-label="Range high" inputMode="decimal" autoComplete="off" placeholder="High" value={highText} onChange={setHighText} />
          </div>
          {tried && errors.range ? (
            <p role="alert" className="mt-1.5 text-xs text-coral">
              {errors.range}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-fg-2">
              {typical ? `Optional. Left empty, the typical range is used: ${typical} ${prettyUnit(shownUnit)}.` : 'Optional. Without a range the result cannot be judged.'}
            </p>
          )}
        </fieldset>

        {current && onDelete ? (
          <Button
            variant="danger"
            size="sm"
            className="self-start"
            leading={<Trash2 className="size-4" />}
            onClick={() => {
              onOpenChange(false)
              onDelete(current)
            }}
          >
            Delete result
          </Button>
        ) : null}
      </div>

      <div className={FORM_ACTIONS}>
        {current ? null : (
          <Button className="flex-1" disabled={saving} onClick={() => void save(true)}>
            Save, add another
          </Button>
        )}
        <Button variant="primary" className="flex-1" loading={saving} onClick={() => void save(false)}>
          {current ? 'Save changes' : 'Save'}
        </Button>
      </div>

      <MarkerPicker
        open={picking}
        onOpenChange={setPicking}
        nested
        value={choice?.markerId}
        custom={custom}
        onPick={(next) => {
          setChoice(next)
          setUnit(null)
        }}
      />
    </>
  )
}
