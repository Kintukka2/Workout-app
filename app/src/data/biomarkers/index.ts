/**
 * Biomarker catalogue access.
 *
 * `BIOMARKERS` is the list, `getBiomarker(id)` looks one up, and
 * `findBiomarker(name)` matches a name as printed on a lab report. Evaluation
 * (low / in range / optimal / high), unit conversion and parsing helpers are
 * in `@/domain/biomarkers`.
 */
import { matchBiomarker } from '@/domain/biomarkers'
import { BIOMARKER_CATEGORIES, type BiomarkerCategory, type BiomarkerDef } from '../types'
import { BIOMARKERS } from './catalogue'

export { BIOMARKERS }

const BY_ID: ReadonlyMap<string, BiomarkerDef> = new Map(BIOMARKERS.map((def) => [def.id, def]))

/** Prefix of marker ids that are not in the catalogue. */
export const CUSTOM_MARKER_PREFIX = 'custom:'

/** Catalogue entry by id. `undefined` for custom markers. */
export function getBiomarker(id: string): BiomarkerDef | undefined {
  return BY_ID.get(id)
}

/**
 * Catalogue entry for a name as printed on a lab report (`fP-Kol-LDL`,
 * `LDL cholesterol`, `LDL-C`). `undefined` when nothing matches.
 */
export function findBiomarker(name: string): BiomarkerDef | undefined {
  return matchBiomarker(BIOMARKERS, name)
}

/** Catalogue entries grouped by category, in display order. Every category is present. */
export function biomarkersByCategory(): { category: BiomarkerCategory; markers: BiomarkerDef[] }[] {
  return BIOMARKER_CATEGORIES.map((category) => ({
    category,
    markers: BIOMARKERS.filter((def) => def.category === category),
  }))
}

/** The id to store for a marker the catalogue does not know: `custom:<slug of the name>`. */
export function customMarkerId(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return `${CUSTOM_MARKER_PREFIX}${slug || 'marker'}`
}

export function isCustomMarkerId(id: string): boolean {
  return id.startsWith(CUSTOM_MARKER_PREFIX)
}
