/**
 * The form behind manual entry, editing a stored scan and reviewing an
 * imported one: every field a scan can carry, grouped the way a report is.
 *
 * It is driven by the field catalogue, so a field added there appears here.
 * Fields with an issue (not found in the report, or doubtful) are marked and
 * say why. Values are typed in the user's units and stored in SI.
 */
import { ChevronDown, Plus, TriangleAlert } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useSettings } from '@/data/hooks'
import { BODY_SEGMENT_LABELS, SCAN_SOURCE_LABELS, SCAN_SOURCES, type BodySegment, type DexaRegion, type ScanSource, type UnitPrefs } from '@/data/types'
import { round } from '@/domain/units'
import { Chip, DayField, SegmentedControl, Select, SwitchRow, TextArea, TextField, TimeField, cn, haptics } from '@/ui'
import { hasRanges, setField, setMoment, timeOf, visibleSections } from '../scan/edit'
import { fieldById, fieldsOf, fromDisplay, SECTION_LABELS, SECTION_ORDER, SEGMENT_ORDER, toDisplay, unitText, type FieldDef, type FieldSection } from '../scan/fields'
import { SCAN_GOAL_LABELS, SCAN_GOALS, type BalanceVerdict, type ScanDoc, type ScanGoal, type ScanIssue } from '../scan/model'
import { getAt } from '../scan/paths'
import { issuesByField } from '../scan/review'
import { CaptionUnit } from './parts'

type Units = Pick<UnitPrefs, 'weight' | 'length'>

export interface ScanEditorProps {
  doc: ScanDoc
  onChange: (doc: ScanDoc) => void
  issues: readonly ScanIssue[]
  units: Units
  /** Latest day that can be picked. */
  today: string
}

// ── Number input ───────────────────────────────────────────────────────────

/** The stored value as the text a user would type: up to three decimals, no trailing zeros. */
function toText(field: Pick<FieldDef, 'unit'>, stored: number | undefined, units: Units): string {
  return stored === undefined ? '' : String(round(toDisplay(field.unit, stored, units), 3))
}

function NumberInput({
  field,
  stored,
  units,
  onChange,
  label,
  placeholder,
  flagged,
  className,
}: {
  field: Pick<FieldDef, 'unit' | 'min'>
  stored: number | undefined
  units: Units
  onChange: (stored: number | undefined) => void
  label: string
  placeholder?: string
  flagged?: boolean
  className?: string
}) {
  const [text, setText] = useState(() => toText(field, stored, units))
  const [seen, setSeen] = useState(stored)
  // Follow a value changed from outside (a reset, another unit), but leave what is being typed alone:
  // "70." and "70.0" both stand for the stored 70.
  if (stored !== seen) {
    setSeen(stored)
    const typed = text.trim() === '' || text === '-' || text === '.' ? undefined : Number(text)
    const shown = stored === undefined ? undefined : round(toDisplay(field.unit, stored, units), 3)
    if (typed !== shown) setText(toText(field, stored, units))
  }

  const negative = field.min < 0
  return (
    <input
      aria-label={label}
      inputMode={negative ? 'text' : 'decimal'}
      autoComplete="off"
      enterKeyHint="next"
      placeholder={placeholder ?? '–'}
      value={text}
      onChange={(event) => {
        const next = event.target.value.replace(',', '.')
        if (!(negative ? /^-?\d*\.?\d*$/ : /^\d*\.?\d*$/).test(next)) return
        setText(next)
        if (next === '' || next === '-' || next === '.') onChange(undefined)
        else {
          const value = Number(next)
          if (Number.isFinite(value)) onChange(fromDisplay(field.unit, value, units))
        }
      }}
      className={cn(
        'hl h-12 min-w-0 rounded-sm border bg-surface-2 px-2.5 text-right text-md text-fg tabular-nums outline-none placeholder:text-fg-3',
        'transition-[border-color,box-shadow] duration-(--dur-base) ease-out focus:border-accent/60 focus:shadow-[0_0_0_3px_rgb(200_255_46/0.14)]',
        flagged ? 'border-amber/60' : 'border-line-strong',
        className,
      )}
    />
  )
}

// ── One field ──────────────────────────────────────────────────────────────

function FieldRow({
  field,
  label,
  doc,
  units,
  issues,
  showRange,
  set,
}: {
  field: FieldDef
  label?: string
  doc: ScanDoc
  units: Units
  issues: ScanIssue[] | undefined
  showRange: boolean
  set: (id: string, value: number | undefined) => void
}) {
  const stored = getAt(doc, field.id) as number | undefined
  const unit = unitText(field.unit, units)
  const name = label ?? field.label
  const low = field.range ? fieldById(field.range.low) : undefined
  const high = field.range ? fieldById(field.range.high) : undefined
  return (
    <div data-field={field.id} data-flagged={issues ? true : undefined} className="scroll-mt-24 py-2.5">
      <div className="flex items-center gap-3">
        <label className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-base text-fg">
            {issues ? <TriangleAlert aria-hidden className="size-4 shrink-0 text-amber" /> : null}
            <span className="truncate">{name}</span>
          </span>
          {field.hint ? <span className="mt-0.5 block text-xs text-fg-2">{field.hint}</span> : null}
        </label>
        <NumberInput field={field} stored={stored} units={units} onChange={(value) => set(field.id, value)} label={name} flagged={Boolean(issues)} className="w-24" />
        <span className="unit w-9 shrink-0">{unit}</span>
      </div>
      {low && high && (showRange || getAt(doc, low.id) !== undefined || getAt(doc, high.id) !== undefined) ? (
        <div className="mt-2 flex items-center justify-end gap-2">
          <span className="tick mr-auto pl-0.5">Reference range</span>
          <NumberInput field={low} stored={getAt(doc, low.id) as number | undefined} units={units} onChange={(value) => set(low.id, value)} label={`${name}, range from`} className="w-[72px]" />
          <span className="text-fg-3">–</span>
          <NumberInput field={high} stored={getAt(doc, high.id) as number | undefined} units={units} onChange={(value) => set(high.id, value)} label={`${name}, range to`} className="w-[72px]" />
          <span className="w-9 shrink-0" />
        </div>
      ) : null}
      {issues?.map((issue) => (
        <p key={issue.message} className="mt-1.5 text-xs text-pretty text-amber">
          {issue.message}
        </p>
      ))}
    </div>
  )
}

/** A recommended span on one line: from, to, and for a macronutrient its share of energy. */
function SpanRow({
  label,
  path,
  unit,
  share,
  doc,
  units,
  issues,
  set,
}: {
  label: string
  /** Path of the span, e.g. `report.nutrition.proteinG`. */
  path: string
  unit: string
  /** Id of the share field, for macronutrients. */
  share?: string
  doc: ScanDoc
  units: Units
  issues: Map<string, ScanIssue[]>
  set: (id: string, value: number | undefined) => void
}) {
  const ids = [`${path}.min`, `${path}.max`, ...(share ? [share] : [])]
  const [from, to, part] = ids.map((id) => fieldById(id))
  const found = ids.flatMap((id) => issues.get(id) ?? [])
  if (!from || !to) return null
  const input = (field: FieldDef, name: string, width: string) => (
    <NumberInput field={field} stored={getAt(doc, field.id) as number | undefined} units={units} onChange={(value) => set(field.id, value)} label={name} flagged={issues.has(field.id)} className={width} />
  )
  return (
    <div data-field={path} data-flagged={found.length > 0 ? true : undefined} className="scroll-mt-24 py-2.5">
      <div className="flex items-center gap-2">
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-base text-fg">
          {found.length > 0 ? <TriangleAlert aria-hidden className="size-4 shrink-0 text-amber" /> : null}
          <span className="truncate">{label}</span>
        </span>
        {input(from, `${label} from`, 'w-[60px] px-2')}
        <span className="text-fg-3">–</span>
        {input(to, `${label} to`, 'w-[60px] px-2')}
        <span className="unit w-7 shrink-0">{unit}</span>
        {part ? (
          <>
            {input(part, `${label}, share of energy`, 'w-12 px-2')}
            <span className="unit shrink-0">%</span>
          </>
        ) : null}
      </div>
      {found.map((issue) => (
        <p key={issue.message} className="mt-1.5 text-xs text-pretty text-amber">
          {issue.message}
        </p>
      ))}
    </div>
  )
}

function Section({ id, title, children, note }: { id: string; title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <section data-section={id}>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h2 className="eyebrow">{title}</h2>
        {note}
      </div>
      <div className="divide-y divide-line">{children}</div>
    </section>
  )
}

const BALANCE_OPTIONS: { value: BalanceVerdict | 'none'; label: string }[] = [
  { value: 'balanced', label: 'Balanced' },
  { value: 'unbalanced', label: 'Unbalanced' },
  { value: 'none', label: 'Not given' },
]

const REGION_COLUMNS: { key: keyof Omit<DexaRegion, 'region'>; label: string; field: Pick<FieldDef, 'unit' | 'min'> }[] = [
  { key: 'fatPct', label: 'Fat %', field: { unit: 'pct', min: 0 } },
  { key: 'totalMassKg', label: 'Total', field: { unit: 'kg', min: 0 } },
  { key: 'fatMassKg', label: 'Fat', field: { unit: 'kg', min: 0 } },
  { key: 'leanMassKg', label: 'Lean', field: { unit: 'kg', min: 0 } },
  { key: 'bmcKg', label: 'Bone', field: { unit: 'kg', min: 0 } },
]

// ── The form ───────────────────────────────────────────────────────────────

export function ScanEditor({ doc, onChange, issues, units, today }: ScanEditorProps) {
  const settings = useSettings()
  const byField = useMemo(() => issuesByField(issues), [issues])
  const [added, setAdded] = useState<FieldSection[]>([])
  const [ranges, setRanges] = useState(false)
  const [regionsOpen, setRegionsOpen] = useState(false)

  const sections = visibleSections(doc, added)
  const hidden = SECTION_ORDER.filter((section) => !sections.includes(section))
  const set = (id: string, value: unknown) => onChange(setField(doc, id, value))
  const row = (field: FieldDef, label?: string) => <FieldRow key={field.id} field={field} label={label} doc={doc} units={units} issues={byField.get(field.id)} showRange={ranges} set={set} />
  const report = doc.report
  const regions = doc.dexa?.regions ?? []
  const boneRegions = report?.boneRegions ?? []

  const segmentRows = (tissue: 'Lean' | 'Fat') =>
    SEGMENT_ORDER.map((segment: BodySegment) => {
      const field = fieldById(`segmental${tissue}Kg.${segment}`)
      return field ? row(field, BODY_SEGMENT_LABELS[segment]) : null
    })

  return (
    <div className="flex flex-col gap-7">
      {/* When and where from. */}
      <Section id="moment" title="Scan">
        <div className="grid grid-cols-2 gap-3 py-2.5" data-field="day" data-flagged={byField.has('day') ? true : undefined}>
          <DayField
            label="Date"
            title="Day of the scan"
            max={today}
            weekStartsOn={settings.weekStartsOn}
            value={doc.day}
            onChange={(day) => onChange(setMoment(doc, day, timeOf(doc)))}
            error={byField.get('day')?.[0]?.message}
          />
          {/* A time belongs to a day: it can be set once the scan has one. */}
          <TimeField
            label="Time"
            title="Time of the scan"
            hour12={settings.timeFormat === '12h'}
            disabled={!doc.day}
            value={timeOf(doc)}
            onChange={(time) => onChange(setMoment(doc, doc.day, time))}
            hint={byField.get('ts')?.[0]?.message}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 py-2.5">
          <Select<ScanSource>
            label="Source"
            title="Source"
            value={doc.source}
            onChange={(source) => onChange({ ...doc, source })}
            options={SCAN_SOURCES.map((source) => ({ value: source, label: SCAN_SOURCE_LABELS[source] }))}
          />
          <TextField label="Device" value={doc.device ?? ''} placeholder="Model or clinic" onChange={(device) => set('device', device.trim() === '' ? undefined : device)} />
        </div>
      </Section>

      <div className="hl overflow-hidden rounded-lg border border-line bg-surface-1">
        <SwitchRow
          title="Reference ranges"
          subtitle={hasRanges(doc) ? 'Offer a range for the values that have none' : 'Offer a range under each value'}
          checked={ranges}
          onChange={setRanges}
        />
      </div>

      {sections.includes('basics') ? (
        <Section id="basics" title={SECTION_LABELS.basics}>
          {fieldsOf('basics').map((field) => row(field))}
          <div className="flex items-center gap-3 py-2.5">
            <span className="min-w-0 flex-1 text-base text-fg">Sex</span>
            <SegmentedControl
              size="sm"
              label="Sex"
              value={report?.sex ?? 'none'}
              onChange={(sex) => set('report.sex', sex === 'none' ? undefined : sex)}
              options={[
                { value: 'male', label: 'Male' },
                { value: 'female', label: 'Female' },
                { value: 'none', label: 'Not given' },
              ]}
            />
          </div>
        </Section>
      ) : null}

      {(['composition', 'fat', 'water', 'energy'] as const).map((section) =>
        sections.includes(section) ? (
          <Section key={section} id={section} title={SECTION_LABELS[section]}>
            {fieldsOf(section).map((field) => row(field))}
          </Section>
        ) : null,
      )}

      {sections.includes('segments') ? (
        <>
          <Section id="segments-lean" title="Lean mass by segment">
            {segmentRows('Lean')}
          </Section>
          <Section id="segments-fat" title="Fat mass by segment">
            {segmentRows('Fat')}
          </Section>
          <Section id="balance" title="Balance, as the report words it">
            {(
              [
                ['upperLower', 'Upper to lower'],
                ['leftRight', 'Left to right'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} data-field={`report.balance.${key}`} className="py-2.5">
                <div className="mb-2 text-base text-fg">{label}</div>
                <SegmentedControl
                  size="sm"
                  block
                  label={label}
                  value={report?.balance?.[key] ?? 'none'}
                  onChange={(value) => set(`report.balance.${key}`, value === 'none' ? undefined : value)}
                  options={BALANCE_OPTIONS}
                />
                {byField.get(`report.balance.${key}`)?.map((issue) => (
                  <p key={issue.message} className="mt-1.5 text-xs text-amber">
                    {issue.message}
                  </p>
                ))}
              </div>
            ))}
          </Section>
        </>
      ) : null}

      {sections.includes('nutrition') ? (
        <Section id="nutrition" title={SECTION_LABELS.nutrition}>
          <SpanRow label="Energy" path="report.nutrition.kcal" unit="kcal" doc={doc} units={units} issues={byField} set={set} />
          <SpanRow label="Protein" path="report.nutrition.proteinG" unit="g" share="report.nutrition.proteinPct" doc={doc} units={units} issues={byField} set={set} />
          <SpanRow label="Carbohydrate" path="report.nutrition.carbsG" unit="g" share="report.nutrition.carbsPct" doc={doc} units={units} issues={byField} set={set} />
          <SpanRow label="Fat" path="report.nutrition.fatG" unit="g" share="report.nutrition.fatPct" doc={doc} units={units} issues={byField} set={set} />
          <div className="py-2.5" data-field="report.goal">
            <Select<ScanGoal | 'none'>
              label="Written for"
              title="Recommendations written for"
              value={report?.goal ?? 'none'}
              onChange={(goal) => set('report.goal', goal === 'none' ? undefined : goal)}
              options={[...SCAN_GOALS.map((goal) => ({ value: goal, label: SCAN_GOAL_LABELS[goal] })), { value: 'none' as const, label: 'Not given' }]}
              error={byField.get('report.goal')?.[0]?.message}
            />
          </div>
          <div className="py-2.5" data-field="report.supplements">
            <TextArea
              label="Suggested supplements"
              hint={byField.get('report.supplements')?.[0]?.message ?? 'One per line'}
              rows={3}
              value={(report?.supplements ?? []).join('\n')}
              onChange={(text) => {
                const list = text.split('\n')
                // Keep the line being typed; drop blank lines only once there is nothing left.
                set('report.supplements', list.some((line) => line.trim() !== '') ? list : undefined)
              }}
            />
          </div>
        </Section>
      ) : null}

      {sections.includes('android') ? (
        <Section id="android" title={SECTION_LABELS.android}>
          {fieldsOf('android').map((field) => row(field))}
        </Section>
      ) : null}

      {sections.includes('bone') ? (
        <Section id="bone" title={SECTION_LABELS.bone}>
          {fieldsOf('bone').map((field) => row(field))}
          {regions.length > 0 || boneRegions.length > 0 ? (
            <div className="py-2.5">
              <button
                type="button"
                aria-expanded={regionsOpen}
                className="flex min-h-12 w-full items-center justify-between gap-3 text-left"
                onClick={() => {
                  haptics.tap()
                  setRegionsOpen((open) => !open)
                }}
              >
                <span>
                  <span className="block text-base text-fg">Regional table</span>
                  <span className="block text-xs text-fg-2">
                    {regions.length > 0 ? `${regions.length} regions, masses in ${units.weight}` : `Bone density of ${boneRegions.length} regions`}
                  </span>
                </span>
                <ChevronDown aria-hidden className={cn('size-5 text-fg-2 transition-transform duration-(--dur-base) ease-out', regionsOpen && 'rotate-180')} />
              </button>
              {regionsOpen ? (
                <div className="mt-2 flex flex-col gap-4">
                  {regions.map((region, index) => (
                    <div key={region.region}>
                      <div className="tick mb-1.5">{region.region}</div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {REGION_COLUMNS.map((column) => (
                          <label key={column.key} className="min-w-0">
                            <span className="tick mb-1 block">{column.label}</span>
                            <NumberInput
                              field={column.field}
                              stored={region[column.key]}
                              units={units}
                              onChange={(value) => set(`dexa.regions.${index}.${column.key}`, value)}
                              label={`${region.region}, ${column.label}`}
                              className="w-full px-1.5 text-sm"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                  {boneRegions.length > 0 ? (
                    <div>
                      <div className="tick mb-1.5">
                        Bone density by region, <CaptionUnit>g/cm²</CaptionUnit>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {boneRegions.map((region, index) => (
                          <label key={region.region} className="min-w-0">
                            <span className="tick mb-1 block truncate">{region.region}</span>
                            <NumberInput
                              field={{ unit: 'gcm2', min: 0 }}
                              stored={region.bmdGCm2}
                              units={units}
                              onChange={(value) => set(`report.boneRegions.${index}.bmdGCm2`, value)}
                              label={`${region.region}, bone density`}
                              className="w-full px-1.5 text-sm"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </Section>
      ) : null}

      <TextArea label="Notes" rows={2} value={doc.notes ?? ''} placeholder="Fasted, time of day, anything that explains the reading" onChange={(notes) => set('notes', notes === '' ? undefined : notes)} />

      {hidden.length > 0 ? (
        <div>
          <div className="eyebrow mb-2.5">More fields</div>
          <div className="flex flex-wrap gap-2">
            {hidden.map((section) => (
              <Chip key={section} leading={<Plus />} onClick={() => setAdded((list) => [...list, section])}>
                {SECTION_LABELS[section]}
              </Chip>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
