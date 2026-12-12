/**
 * Entry point of the importers: tell which report a text is and parse it.
 */
import type { ParsedScan } from './cells'
import { DEXA_FIELDS, isDexaReport, parseDexaReportText } from './dexa'
import { isEvoltReport, parseEvoltReportText } from './evolt'

export type { ParsedScan } from './cells'
export { parseDexaReportText } from './dexa'
export { parseEvoltReportText } from './evolt'

export type ReportKind = ParsedScan['kind']

const EVOLT_HEADLINE = ['weightKg', 'leanBodyMassKg', 'fatMassKg', 'bodyFatPct', 'skeletalMuscleMassKg', 'totalBodyWaterMl']

/** Which importer understands this text, if any. */
export function detectReport(text: string): ReportKind | undefined {
  if (isEvoltReport(text)) return 'evolt'
  if (isDexaReport(text)) return 'dexa'
  return undefined
}

/** Headline figures a text must yield to count as a report, rather than a document that only talks about one. */
const ENOUGH = 3

/** Parse the text of a scan report. `undefined` when it is not a report this app can read. */
export function parseScanReportText(text: string): ParsedScan | undefined {
  const kind = detectReport(text)
  if (!kind) return undefined
  const parsed = kind === 'evolt' ? parseEvoltReportText(text) : parseDexaReportText(text)
  const headline = kind === 'evolt' ? EVOLT_HEADLINE : DEXA_FIELDS
  // A booklet about bone density mentions every keyword of a DEXA report and has none of its numbers.
  return headline.filter((id) => parsed.found.includes(id)).length >= ENOUGH ? parsed : undefined
}
