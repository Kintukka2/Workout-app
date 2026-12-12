import { ChevronsUpDown } from 'lucide-react'
import { useState } from 'react'
import { getBiomarker } from '@/data/biomarkers'
import type { Day } from '@/data/types'
import { parseLabValue } from '@/domain/biomarkers'
import { Button } from '@/ui/Button'
import { cn } from '@/ui/cn'
import { formatDate } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { List } from '@/ui/ListRow'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Select } from '@/ui/Select'
import { Sheet } from '@/ui/Sheet'
import { SwitchRow } from '@/ui/Switch'
import { TextField } from '@/ui/TextField'
import { printedText, reviewGroup, type ReviewRow } from '../lib/importPlan'
import { prettyUnit, sameUnit, tidyUnit, toCanonical, unitsFor } from '../lib/units'
import { DayField } from '@/ui/DayField'
import type { MarkerChoice } from '../lib/markers'
import { MarkerPicker } from './MarkerPicker'
import { FORM_ACTIONS, FORM_SCROLL, FORM_SHEET_BODY } from './ResultSheet'

export interface ImportRowSheetProps {
  /** Row to edit. `null` closes the sheet. */
  row: ReviewRow | null
  /** Day used for rows that carry none. */
  fallbackDay: Day
  onOpenChange: (open: boolean) => void
  onChange: (row: ReviewRow) => void
  /** Custom markers already in use, offered in the picker. */
  custom?: readonly MarkerChoice[]
  weekStartsOn?: 0 | 1
}

/**
 * One row of an import, open for correction: which marker it is, its value,
 * unit, range and day, and whether it is part of the import at all.
 */
export function ImportRowSheet({ row, fallbackDay, onOpenChange, onChange, custom, weekStartsOn }: ImportRowSheetProps) {
  // Keep the last row while the sheet slides away.
  const [shown, setShown] = useState(row)
  if (row && row !== shown) setShown(row)
  return (
    <Sheet
      open={row !== null}
      onOpenChange={onOpenChange}
      title={shown?.name ?? 'Result'}
      description={shown ? `As printed: ${printedText(shown)}` : undefined}
      padded={false}
      bodyClassName={FORM_SHEET_BODY}
    >
      {shown ? <RowForm key={shown.id} row={shown} fallbackDay={fallbackDay} onOpenChange={onOpenChange} onChange={onChange} custom={custom} weekStartsOn={weekStartsOn} /> : null}
    </Sheet>
  )
}

type SaveAs = 'catalogue' | 'custom'

function RowForm({ row, fallbackDay, onOpenChange, onChange, custom = [], weekStartsOn = 1 }: Omit<ImportRowSheetProps, 'row'> & { row: ReviewRow }) {
  const quantitative = row.kind === 'quantitative'
  const [include, setInclude] = useState(row.include)
  const [markerId, setMarkerId] = useState(row.markerId)
  const [saveAs, setSaveAs] = useState<SaveAs>(row.markerId || !row.custom ? 'catalogue' : 'custom')
  const [name, setName] = useState(row.name)
  const [valueText, setValueText] = useState(`${row.comparator ?? ''}${row.value ?? ''}`)
  const [unit, setUnit] = useState(row.unit ?? '')
  const [lowText, setLowText] = useState(row.refLow === undefined ? '' : String(row.refLow))
  const [highText, setHighText] = useState(row.refHigh === undefined ? '' : String(row.refHigh))
  const [day, setDay] = useState(row.day ?? fallbackDay)
  const [picking, setPicking] = useState(false)
  const [tried, setTried] = useState(false)

  const def = markerId ? getBiomarker(markerId) : undefined
  const value = parseLabValue(valueText)
  const low = lowText.trim() === '' ? undefined : parseLabValue(lowText)?.value
  const high = highText.trim() === '' ? undefined : parseLabValue(highText)?.value
  const rangeInvalid = (lowText.trim() !== '' && low === undefined) || (highText.trim() !== '' && high === undefined) || (low !== undefined && high !== undefined && low > high)
  const unitUnknown = quantitative && saveAs === 'catalogue' && def !== undefined && unit !== '' && toCanonical(def, 1, unit) === undefined
  const needsMarker = quantitative && include && saveAs === 'catalogue' && !def
  const valid = !quantitative || (value !== undefined && !rangeInvalid && !unitUnknown && !needsMarker)

  const done = () => {
    setTried(true)
    if (include && !valid) {
      haptics.warning()
      return
    }
    const next: ReviewRow = { ...row, include, custom: quantitative && saveAs === 'custom', notes: row.notes.filter((note) => note !== 'unit_unknown' && note !== 'unit_assumed' && note !== 'check_value') }
    delete next.markerId
    if (quantitative && saveAs === 'catalogue' && def) next.markerId = def.id
    if (next.custom && name.trim()) next.name = name.trim()
    if (quantitative && value) {
      next.value = value.value
      delete next.comparator
      if (value.comparator) next.comparator = value.comparator
      delete next.unit
      if (unit.trim()) next.unit = tidyUnit(unit)
      delete next.refLow
      delete next.refHigh
      if (low !== undefined) next.refLow = low
      if (high !== undefined) next.refHigh = high
    }
    next.day = day
    onChange(next)
    onOpenChange(false)
  }

  return (
    <>
      <div className={FORM_SCROLL}>
        <List>
          <SwitchRow
            title="Include in this import"
            subtitle={
              row.kind === 'qualitative'
                ? 'Kept as a line in the report’s notes'
                : reviewGroup(row) === 'held'
                  ? 'Left out unless you turn this on'
                  : undefined
            }
            checked={include}
            onChange={(next) => {
              setInclude(next)
              // An unmatched row that is switched on is tracked under its own name until a marker is picked.
              if (next && quantitative && !def) setSaveAs('custom')
            }}
          />
        </List>

        {quantitative ? (
          <>
            <div>
              <span className="mb-1.5 block text-sm font-medium text-fg-2">Save as</span>
              <SegmentedControl
                label="Save as"
                value={saveAs}
                onChange={setSaveAs}
                options={[
                  { value: 'catalogue', label: 'Catalogue marker' },
                  { value: 'custom', label: 'Its own marker' },
                ]}
              />
              {saveAs === 'catalogue' ? (
                <>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => {
                      haptics.tap()
                      setPicking(true)
                    }}
                    className={cn(
                      'press hl mt-3 flex min-h-12 w-full items-center gap-2.5 rounded-md border bg-surface-2 px-3.5 py-2 text-left active:bg-surface-3',
                      tried && needsMarker ? 'border-coral/60' : 'border-line-strong',
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className={cn('block truncate text-md', def ? 'text-fg' : 'text-fg-3')}>{def?.name ?? 'Pick a marker'}</span>
                      {def ? <span className="block truncate text-xs text-fg-2">{def.description}</span> : null}
                    </span>
                    <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-fg-2" />
                  </button>
                  {tried && needsMarker ? (
                    <p role="alert" className="mt-1.5 text-xs text-coral">
                      Pick a marker, or save it as its own marker
                    </p>
                  ) : null}
                </>
              ) : (
                <TextField
                  className="mt-3"
                  label="Name"
                  autoComplete="off"
                  value={name}
                  onChange={setName}
                  hint="Tracked under this name, with the unit and range printed here."
                />
              )}
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_9.5rem] items-start gap-3">
              <TextField
                label="Value"
                inputMode="decimal"
                autoComplete="off"
                value={valueText}
                onChange={setValueText}
                error={tried && !value ? 'Not a number' : undefined}
              />
              {saveAs === 'catalogue' && def && !unitUnknown ? (
                <Select
                  label="Unit"
                  nested
                  value={unitsFor(def).find((u) => sameUnit(u, unit)) ?? (unit === '' ? null : def.unit)}
                  placeholder="As printed"
                  onChange={setUnit}
                  options={unitsFor(def).map((u) => ({ value: u, label: prettyUnit(u) || u }))}
                />
              ) : (
                <TextField
                  label="Unit"
                  autoComplete="off"
                  autoCapitalize="none"
                  placeholder="None"
                  value={unit}
                  onChange={setUnit}
                  error={unitUnknown ? 'Not a unit of this marker' : undefined}
                />
              )}
            </div>

            <fieldset>
              <legend className="mb-1.5 text-sm font-medium text-fg-2">Reference range</legend>
              <div className="grid grid-cols-2 gap-3">
                <TextField aria-label="Range low" inputMode="decimal" autoComplete="off" placeholder="Low" value={lowText} onChange={setLowText} />
                <TextField aria-label="Range high" inputMode="decimal" autoComplete="off" placeholder="High" value={highText} onChange={setHighText} />
              </div>
              {tried && rangeInvalid ? (
                <p role="alert" className="mt-1.5 text-xs text-coral">
                  Low must be a number below high
                </p>
              ) : null}
            </fieldset>
          </>
        ) : null}

        <DayField label="Collected" title="Day the sample was taken" value={day} onChange={setDay} nested weekStartsOn={weekStartsOn} />
        {row.historical ? <p className="-mt-2 text-xs text-fg-2">From an earlier column of the report, dated {formatDate(row.day, 'medium')}.</p> : null}
      </div>

      <div className={FORM_ACTIONS}>
        <Button variant="primary" block onClick={done}>
          Done
        </Button>
      </div>

      <MarkerPicker
        open={picking}
        onOpenChange={setPicking}
        nested
        value={markerId}
        custom={custom}
        printedName={def ? '' : row.name}
        onPick={(choice) => {
          if (choice.def) {
            setMarkerId(choice.markerId)
            setSaveAs('catalogue')
          } else {
            setName(choice.name)
            setSaveAs('custom')
          }
          setInclude(true)
        }}
      />
    </>
  )
}
