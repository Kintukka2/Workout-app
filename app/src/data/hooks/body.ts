import { db } from '../db'
import { bodyRepo, photosRepo, scansRepo } from '../repos/body'
import { labsRepo, type LabReportWithResults } from '../repos/labs'
import type {
  Attachment,
  AttachmentOwner,
  BiomarkerResult,
  BodyEntry,
  BodyScan,
  DayRange,
  LabReport,
  ProgressPhoto,
} from '../types'
import { useLive, useLiveOne } from './live'

// --- weight and measurements ---------------------------------------------------

/**
 * Body entries (weight, body-fat %, tape measurements) in a day range, oldest
 * first. Turn them into chart series with `weightTrend()`, `weightSeries()`
 * or `measurementSeries()` from `@/domain/trend`.
 */
export function useBodyEntries(range: DayRange = {}): BodyEntry[] | undefined {
  return useLive(() => bodyRepo.list(range), ['bodyEntries', range])
}

/** The latest logged body weight, kg. `null` when none has been logged. */
export function useLatestWeight(): number | null | undefined {
  return useLiveOne(() => bodyRepo.latestWeight(), ['latestWeight'])
}

// --- scans -------------------------------------------------------------------

/** Body scans in a day range, newest first. */
export function useScans(range: DayRange = {}): BodyScan[] | undefined {
  return useLive(() => scansRepo.list(range), ['scans', range])
}

/** One scan. `undefined` while loading, `null` if it does not exist. */
export function useScan(id: string | undefined): BodyScan | null | undefined {
  return useLiveOne(() => (id ? db.scans.get(id) : undefined), ['scan', id])
}

/** The most recent scan. `null` when there are none. */
export function useLatestScan(): BodyScan | null | undefined {
  return useLiveOne(() => scansRepo.latest(), ['latestScan'])
}

// --- photos and attachments ----------------------------------------------------

/**
 * Progress photos in a day range, newest first, with their image Blobs. Make
 * object URLs with `URL.createObjectURL(photo.thumb ?? photo.blob)` and revoke
 * them when the component unmounts.
 */
export function usePhotos(range: DayRange = {}): ProgressPhoto[] | undefined {
  return useLive(() => photosRepo.list(range), ['photos', range])
}

/** One photo with its image. `undefined` while loading, `null` if it does not exist. */
export function usePhoto(id: string | undefined): ProgressPhoto | null | undefined {
  return useLiveOne(() => (id ? db.photos.get(id) : undefined), ['photo', id])
}

/** The stored original documents of a scan or lab report. */
export function useAttachments(ownerType: AttachmentOwner, ownerId: string | undefined): Attachment[] | undefined {
  return useLive(
    () => (ownerId ? db.attachments.where('[ownerType+ownerId]').equals([ownerType, ownerId]).toArray() : []),
    ['attachments', ownerType, ownerId],
  )
}

// --- biomarkers ----------------------------------------------------------------

/** Lab reports, newest first. */
export function useLabReports(range: DayRange = {}): LabReport[] | undefined {
  return useLive(() => labsRepo.listReports(range), ['labReports', range])
}

/** One lab report with its results. `undefined` while loading, `null` if it does not exist. */
export function useLabReport(id: string | undefined): LabReportWithResults | null | undefined {
  return useLiveOne(() => (id ? labsRepo.getReportWithResults(id) : undefined), ['labReport', id])
}

export interface BiomarkerResultsQuery extends DayRange {
  /** Only this marker: its history, oldest first. */
  markerId?: string
  /** Only this report. */
  reportId?: string
}

/**
 * Biomarker results, oldest first. With no filter, every result. Evaluate
 * them with `evaluateResult()` from `@/domain/biomarkers` and look up the
 * marker with `getBiomarker()` from `@/data/biomarkers`.
 */
export function useBiomarkerResults(query: BiomarkerResultsQuery = {}): BiomarkerResult[] | undefined {
  return useLive(async () => {
    const { markerId, reportId, from, to } = query
    let rows: BiomarkerResult[]
    if (markerId) rows = await labsRepo.resultsForMarker(markerId)
    else if (reportId) rows = await labsRepo.resultsForReport(reportId)
    else rows = await labsRepo.results({ from, to })
    return rows
      .filter((r) => (!reportId || r.reportId === reportId) && (from === undefined || r.day >= from) && (to === undefined || r.day <= to))
      .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
  }, ['biomarkerResults', query])
}

/** The latest result of every marker that has one, by marker id. */
export function useLatestBiomarkers(): Map<string, BiomarkerResult> | undefined {
  return useLive(() => labsRepo.latest(), ['latestBiomarkers'])
}
