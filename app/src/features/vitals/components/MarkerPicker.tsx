import { Check, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { biomarkersByCategory, customMarkerId } from '@/data/biomarkers'
import { BIOMARKER_CATEGORY_LABELS, type BiomarkerDef } from '@/data/types'
import { normalizeMarkerName } from '@/domain/biomarkers'
import { cn } from '@/ui/cn'
import { EmptyState } from '@/ui/EmptyState'
import { haptics } from '@/ui/haptics'
import { Sheet } from '@/ui/Sheet'
import { SearchField } from '@/ui/TextField'
import type { MarkerChoice } from '../lib/markers'
import { matchMarker } from '../lib/match'
import { prettyUnit } from '../lib/units'

export interface MarkerPickerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (choice: MarkerChoice) => void
  /** Currently chosen marker, ticked in the list. */
  value?: string
  /** Custom markers already in use, offered above the catalogue. */
  custom?: readonly MarkerChoice[]
  /**
   * The name printed on a report, when the picker maps a row. The search
   * starts with it if the catalogue has something like it; otherwise the list
   * is shown whole, with the name offered as a marker of its own.
   */
  printedName?: string
  title?: string
  /** Opened from inside another sheet. */
  nested?: boolean
}

function matches(def: BiomarkerDef, wanted: string): boolean {
  return [def.name, def.short ?? '', ...def.aliases].some((name) => normalizeMarkerName(name).includes(wanted))
}

/**
 * Pick a marker from the catalogue, by category or by search. Search looks
 * at names, abbreviations and the aliases laboratories print. A name the
 * catalogue does not know can be kept as a marker of its own.
 */
export function MarkerPicker({ open, onOpenChange, onPick, value, custom = [], printedName = '', title = 'Marker', nested }: MarkerPickerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title} size="full" padded={false} nested={nested}>
      {/* Mounted with the sheet, so each opening starts from the text it was given. */}
      {open ? <PickerBody onOpenChange={onOpenChange} onPick={onPick} value={value} custom={custom} printedName={printedName} /> : null}
    </Sheet>
  )
}

function PickerBody({ onOpenChange, onPick, value, custom, printedName }: Required<Pick<MarkerPickerProps, 'onOpenChange' | 'onPick' | 'custom' | 'printedName'>> & { value?: string }) {
  const groups = useMemo(() => biomarkersByCategory(), [])
  const printed = printedName.trim()
  const [query, setQuery] = useState(() => {
    const wanted = normalizeMarkerName(printed)
    return wanted && groups.some((group) => group.markers.some((def) => matches(def, wanted))) ? printed : ''
  })
  const text = query.trim()
  const wanted = normalizeMarkerName(text)

  const found = useMemo(() => {
    if (!wanted) return undefined
    const exact = matchMarker(text)
    const rest = groups.flatMap((group) => group.markers).filter((def) => def.id !== exact?.id && matches(def, wanted))
    return exact ? [exact, ...rest] : rest
  }, [groups, text, wanted])
  const customFound = wanted ? custom.filter((c) => normalizeMarkerName(c.name).includes(wanted)) : custom
  // A name to keep as a marker of its own: what was typed, or else the name printed on the report.
  const ownName = text.length >= 2 ? text : printed
  const offerCustom = ownName.length >= 2 && !matchMarker(ownName) && !custom.some((c) => c.markerId === customMarkerId(ownName))

  const pick = (choice: MarkerChoice) => {
    haptics.select()
    onPick(choice)
    onOpenChange(false)
  }

  const row = (choice: MarkerChoice, detail: string) => (
    <button
      key={choice.markerId}
      type="button"
      role="option"
      aria-selected={choice.markerId === value}
      onClick={() => pick(choice)}
      className={cn(
        'flex min-h-14 w-full items-center gap-3 rounded-md px-3 py-2.5 text-left',
        'transition-colors duration-(--dur-base) ease-out active:bg-white/6',
        choice.markerId === value && 'bg-white/5',
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium text-fg">{choice.name}</span>
        <span className="mt-0.5 block truncate text-sm text-fg-2">{detail}</span>
      </span>
      {choice.markerId === value ? <Check aria-hidden className="size-5 shrink-0 text-fg" strokeWidth={2.5} /> : null}
    </button>
  )
  const catalogueRow = (def: BiomarkerDef) =>
    row({ markerId: def.id, name: def.name, def }, [def.short && def.short !== def.name ? def.short : null, prettyUnit(def.unit) || null].filter(Boolean).join(' · '))

  return (
    <>
      <div className="sticky top-0 z-10 bg-surface-1 px-gutter pb-3">
        <SearchField value={query} onChange={setQuery} label="Search markers" placeholder="Search markers" />
      </div>
      <div role="listbox" aria-label="Markers" className="px-2 pb-4">
        {offerCustom && !text ? (
          <button
            type="button"
            onClick={() => pick({ markerId: customMarkerId(ownName), name: ownName })}
            className="mt-1 flex min-h-14 w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors duration-(--dur-base) ease-out active:bg-white/6"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-sm border border-line-strong text-fg-2">
              <Plus aria-hidden className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-medium text-fg">Track “{ownName}”</span>
              <span className="mt-0.5 block truncate text-sm text-fg-2">As a marker of its own, outside the catalogue</span>
            </span>
          </button>
        ) : null}

        {customFound.length > 0 ? (
          <section>
            <h3 className="eyebrow px-3 pt-2 pb-1.5">Your markers</h3>
            {customFound.map((choice) => row(choice, 'Custom marker'))}
          </section>
        ) : null}

        {found ? (
          found.map(catalogueRow)
        ) : (
          groups.map((group) => (
            <section key={group.category}>
              <h3 className="eyebrow px-3 pt-4 pb-1.5">{BIOMARKER_CATEGORY_LABELS[group.category]}</h3>
              {group.markers.map(catalogueRow)}
            </section>
          ))
        )}

        {offerCustom && text ? (
          <button
            type="button"
            onClick={() => pick({ markerId: customMarkerId(ownName), name: ownName })}
            className="mt-1 flex min-h-14 w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors duration-(--dur-base) ease-out active:bg-white/6"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-sm border border-line-strong text-fg-2">
              <Plus aria-hidden className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-medium text-fg">Track “{ownName}”</span>
              <span className="mt-0.5 block truncate text-sm text-fg-2">As a marker of its own, outside the catalogue</span>
            </span>
          </button>
        ) : null}

        {found && found.length === 0 && customFound.length === 0 && !offerCustom ? <EmptyState title="No match" body="Try a shorter search." /> : null}
      </div>
    </>
  )
}
