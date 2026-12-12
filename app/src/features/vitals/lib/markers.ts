/**
 * What the biomarker screens show, worked out from stored results: one
 * summary per marker (latest value, status, change since the previous result,
 * the unit to show it in), grouped by category and counted for the overview.
 * Pure: results in, view models out.
 */
import { BIOMARKERS, getBiomarker, isCustomMarkerId } from '@/data/biomarkers'
import {
  BIOMARKER_CATEGORIES,
  BIOMARKER_CATEGORY_LABELS,
  type BiomarkerCategory,
  type BiomarkerDef,
  type BiomarkerRange,
  type BiomarkerResult,
  type BiomarkerStatus,
  type LabReportSource,
  type Sex,
} from '@/data/types'
import { biomarkerTrend, evaluateResult, type BiomarkerEvaluation, type BiomarkerTrend } from '@/domain/biomarkers'
import { formatNumber } from '@/ui/format'
import type { Tone } from '@/ui/tone'
import { decimalsFor, displayUnit, fromCanonical, sameUnit, tidyUnit } from './units'

/** Category of markers the catalogue does not know. */
export type MarkerCategory = BiomarkerCategory | 'other'

export const MARKER_CATEGORY_LABELS: Record<MarkerCategory, string> = { ...BIOMARKER_CATEGORY_LABELS, other: 'Other markers' }

export interface MarkerSummary {
  markerId: string
  /** Catalogue entry. Absent for custom markers. */
  def?: BiomarkerDef
  name: string
  /** Abbreviation where the catalogue has one, else the name. */
  short: string
  category: MarkerCategory
  /** Every result, oldest first. */
  results: BiomarkerResult[]
  latest: BiomarkerResult
  previous?: BiomarkerResult
  /** The latest result judged against its range. */
  evaluation: BiomarkerEvaluation
  status: BiomarkerStatus
  /** Did the marker move the right way since the previous result? Absent with a single result. */
  trend?: BiomarkerTrend
  /** Unit the marker is shown in. */
  unit: string
}

export interface StatusLook {
  label: string
  tone: Tone
  /** Counts toward "in range" on the overview. */
  inRange: boolean
}

/** How each status reads on screen. Out of range is coral whichever side it is on. */
export const STATUS_LOOK: Record<BiomarkerStatus, StatusLook> = {
  optimal: { label: 'Optimal', tone: 'mint', inRange: true },
  in_range: { label: 'In range', tone: 'mint', inRange: true },
  low: { label: 'Low', tone: 'coral', inRange: false },
  high: { label: 'High', tone: 'coral', inRange: false },
  unknown: { label: 'No range', tone: 'neutral', inRange: false },
}

export function isOutOfRange(status: BiomarkerStatus): boolean {
  return status === 'low' || status === 'high'
}

function titleFromId(markerId: string): string {
  const slug = markerId.replace(/^custom:/, '').replace(/_/g, ' ')
  return slug.charAt(0).toUpperCase() + slug.slice(1)
}

/** Position of each catalogue marker in display order. */
const CATALOGUE_ORDER: ReadonlyMap<string, number> = new Map(BIOMARKERS.map((def, index) => [def.id, index]))

/** Display name of any marker id: the catalogue's, the name stored with a custom result, or the id made readable. */
export function markerName(markerId: string, result?: Pick<BiomarkerResult, 'name'>): string {
  return getBiomarker(markerId)?.name ?? result?.name ?? titleFromId(markerId)
}

function byDay(a: BiomarkerResult, b: BiomarkerResult): number {
  return a.day < b.day ? -1 : a.day > b.day ? 1 : 0
}

export interface SummarizeOptions {
  sex?: Sex
  /** Units the owner chose, by marker id. */
  units?: Readonly<Record<string, string>>
}

/** One summary per marker that has a result, in catalogue order with custom markers last. */
export function summarizeMarkers(results: readonly BiomarkerResult[], options: SummarizeOptions = {}): MarkerSummary[] {
  const byMarker = new Map<string, BiomarkerResult[]>()
  for (const result of results) {
    const list = byMarker.get(result.markerId)
    if (list) list.push(result)
    else byMarker.set(result.markerId, [result])
  }

  const out: MarkerSummary[] = []
  for (const [markerId, list] of byMarker) {
    const sorted = [...list].sort(byDay)
    const latest = sorted[sorted.length - 1] as BiomarkerResult
    const previous = sorted.length > 1 ? sorted[sorted.length - 2] : undefined
    const def = getBiomarker(markerId)
    const evaluation = evaluateResult(def, latest, options.sex)
    const name = markerName(markerId, [...sorted].reverse().find((r) => r.name))
    const summary: MarkerSummary = {
      markerId,
      name,
      short: def?.short ?? name,
      category: def?.category ?? 'other',
      results: sorted,
      latest,
      evaluation,
      status: evaluation.status,
      unit: displayUnit(def, latest, options.units?.[markerId]),
    }
    if (def) summary.def = def
    if (previous) {
      summary.previous = previous
      summary.trend = biomarkerTrend(def, previous.value, latest.value, options.sex)
    }
    out.push(summary)
  }

  const position = (summary: MarkerSummary): number => CATALOGUE_ORDER.get(summary.markerId) ?? Number.MAX_SAFE_INTEGER
  return out.sort((a, b) => position(a) - position(b) || a.name.localeCompare(b.name))
}

/**
 * The name for a narrow place (a tile, a screen header): the full name while
 * it is short enough, else the abbreviation laboratories print (`MCHC`, `ESR`).
 */
export function compactName(marker: Pick<MarkerSummary, 'name' | 'short'>, limit = 21): string {
  return marker.name.length <= limit ? marker.name : marker.short
}

/** Path of a marker's own screen. */
export function markerPath(markerId: string): string {
  return `/body/vitals/${encodeURIComponent(markerId)}`
}

/** Change of a marker since its previous result, in the unit it is shown in, with its size as text. */
export function markerChange(marker: MarkerSummary): { delta: number; text: string } | undefined {
  if (!marker.previous) return undefined
  const shown = (canonical: number): number => (marker.def ? (fromCanonical(marker.def, canonical, marker.unit) ?? canonical) : canonical)
  const delta = shown(marker.latest.value) - shown(marker.previous.value)
  const text = marker.def
    ? formatNumber(Math.abs(delta), { decimals: decimalsFor(marker.def, marker.unit) })
    : formatNumber(Math.abs(delta), { maxDecimals: 2 })
  return { delta, text }
}

/** A marker as a choice in a picker. `def` is absent for a custom marker. */
export interface MarkerChoice {
  markerId: string
  name: string
  def?: BiomarkerDef
}

/** The choice for a stored marker id, for showing what is selected. */
export function choiceFor(markerId: string, name?: string): MarkerChoice {
  const def = getBiomarker(markerId)
  return def ? { markerId, name: def.name, def } : { markerId, name: name ?? markerName(markerId) }
}

/** How a report came to be, in words. */
export const SOURCE_LABELS: Record<LabReportSource, string> = { manual: 'Entered by hand', pdf: 'Imported from PDF', demo: 'Demo data' }

export type MarkerFilter = 'all' | 'out' | 'improving'

export function filterMarkers(markers: readonly MarkerSummary[], filter: MarkerFilter): MarkerSummary[] {
  if (filter === 'out') return markers.filter((m) => isOutOfRange(m.status))
  if (filter === 'improving') return markers.filter((m) => m.trend === 'improving')
  return [...markers]
}

export interface OverviewCounts {
  /** Markers with a result. */
  total: number
  inRange: number
  outOfRange: number
  /** Markers that cannot be judged: no range anywhere. */
  unknown: number
  improving: number
}

export function countMarkers(markers: readonly MarkerSummary[]): OverviewCounts {
  const counts: OverviewCounts = { total: markers.length, inRange: 0, outOfRange: 0, unknown: 0, improving: 0 }
  for (const marker of markers) {
    if (STATUS_LOOK[marker.status].inRange) counts.inRange += 1
    else if (isOutOfRange(marker.status)) counts.outOfRange += 1
    else counts.unknown += 1
    if (marker.trend === 'improving') counts.improving += 1
  }
  return counts
}

export interface MarkerGroup {
  category: MarkerCategory
  label: string
  markers: MarkerSummary[]
  /** Markers of the group in range, of those that can be judged. */
  inRange: number
  judged: number
}

/** Markers by category, in display order. Categories with nothing in them are left out. */
export function groupMarkers(markers: readonly MarkerSummary[]): MarkerGroup[] {
  const categories: MarkerCategory[] = [...BIOMARKER_CATEGORIES, 'other']
  return categories
    .map((category) => {
      const members = markers.filter((m) => m.category === category)
      const judged = members.filter((m) => m.status !== 'unknown')
      return {
        category,
        label: MARKER_CATEGORY_LABELS[category],
        markers: members,
        inRange: judged.filter((m) => STATUS_LOOK[m.status].inRange).length,
        judged: judged.length,
      }
    })
    .filter((group) => group.markers.length > 0)
}

/**
 * A vertical scale that fits a marker's whole history and its range, in
 * canonical units, for the trend charts.
 */
export function historyScale(summary: Pick<MarkerSummary, 'results' | 'evaluation'>): { min: number; max: number } {
  const values = summary.results.map((r) => r.value).filter((v) => Number.isFinite(v))
  const scale = summary.evaluation.scale
  let min = Math.min(...values, scale?.min ?? Infinity)
  let max = Math.max(...values, scale?.max ?? -Infinity)
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1 }
  if (min === max) {
    min = min * 0.9
    max = max * 1.1 || 1
  }
  const pad = (max - min) * 0.08
  return { min: Math.max(0, min - pad), max: max + pad }
}

/**
 * Ends of the bar that places a value against its range. Both out-of-range
 * sides get room to be seen: a quarter of the range's width past each bound,
 * and for a range open on one side, room in proportion to its one bound. An
 * optimal band that ends on the open side is shown whole, so a value in the
 * middle of it does not look as if it were at the limit. The bar stretches
 * further when the value itself lies beyond that.
 */
export function barScale(
  value: number,
  range: BiomarkerRange | undefined,
  optimal?: BiomarkerRange,
): { min: number; max: number } | undefined {
  if (!range || (range.low === undefined && range.high === undefined)) return undefined
  let min: number
  let max: number
  if (range.low !== undefined && range.high !== undefined) {
    const pad = (range.high - range.low) * 0.25
    min = Math.max(0, range.low - pad)
    max = range.high + pad
  } else if (range.high !== undefined) {
    min = 0
    max = range.high * 1.4
  } else {
    const low = range.low as number
    min = low * 0.5
    max = low * 2
    if (optimal?.high !== undefined && optimal.high > low) max = Math.max(max, optimal.high + (optimal.high - low) * 0.15)
  }
  if (Number.isFinite(value)) {
    if (value < min) min = Math.max(0, value - (max - value) * 0.06)
    if (value > max) max = value + (value - min) * 0.06
  }
  return { min, max }
}

/** The band a chart shades for a range: an open side runs to the edge of the scale. */
export function rangeBand(range: BiomarkerRange | undefined, scale: { min: number; max: number }): { from: number; to: number } | undefined {
  if (!range || (range.low === undefined && range.high === undefined)) return undefined
  return { from: range.low ?? scale.min, to: range.high ?? scale.max }
}

/**
 * Units a marker can be shown in: the catalogue's own, plus any unit one of
 * its results was reported in.
 */
export function displayUnits(summary: Pick<MarkerSummary, 'def' | 'results'>): string[] {
  const { def } = summary
  if (!def) return []
  const units = [def.unit, ...(def.altUnits ?? []).map((alt) => alt.unit)]
  for (const result of summary.results) {
    const reported = result.rawUnit
    if (reported && fromCanonical(def, 1, reported) !== undefined && !units.some((unit) => sameUnit(unit, reported))) units.push(tidyUnit(reported))
  }
  return units
}

/** True for an id that is neither in the catalogue nor a custom marker. */
export function isUnknownMarkerId(markerId: string): boolean {
  return !getBiomarker(markerId) && !isCustomMarkerId(markerId)
}
