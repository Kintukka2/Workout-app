import { latestByMarker } from '@/domain/biomarkers'
import { toDay } from '@/domain/dates'
import { db } from '../db'
import { newId } from '../id'
import type { BiomarkerResult, DayRange, LabReport } from '../types'
import { inDayRange, RecordNotFoundError } from './util'

export type LabReportInput = Partial<Omit<LabReport, 'id' | 'createdAt' | 'updatedAt'>>

/** A result as entered: the report id and day are filled in from the report. */
export type BiomarkerResultInput = Pick<BiomarkerResult, 'markerId' | 'value' | 'unit'> &
  Partial<Omit<BiomarkerResult, 'id' | 'reportId' | 'day' | 'markerId' | 'value' | 'unit'>>

export interface LabReportWithResults {
  report: LabReport
  results: BiomarkerResult[]
}

/** Lab reports and their biomarker results. */
export const labsRepo = {
  getReport(id: string): Promise<LabReport | undefined> {
    return db.labReports.get(id)
  },

  /** A report together with its results. */
  async getReportWithResults(id: string): Promise<LabReportWithResults | undefined> {
    const report = await db.labReports.get(id)
    if (!report) return undefined
    return { report, results: await db.biomarkerResults.where('reportId').equals(id).toArray() }
  },

  /** Reports in a day range, newest first. */
  async listReports(range: DayRange = {}): Promise<LabReport[]> {
    return (await inDayRange(db.labReports, range).toArray()).reverse()
  },

  /**
   * Create a report with its results in one step. `day` defaults to today and
   * `source` to `manual`. Values must already be in each marker's canonical
   * unit (`toCanonicalUnit()` in `@/domain/biomarkers` converts).
   */
  async createReport(input: LabReportInput, results: readonly BiomarkerResultInput[] = []): Promise<LabReportWithResults> {
    const now = Date.now()
    const report: LabReport = {
      source: 'manual',
      ...input,
      id: newId(),
      day: input.day ?? toDay(now),
      createdAt: now,
      updatedAt: now,
    }
    const rows: BiomarkerResult[] = results.map((r) => ({ ...r, id: newId(), reportId: report.id, day: report.day }))
    await db.transaction('rw', db.labReports, db.biomarkerResults, async () => {
      await db.labReports.put(report)
      await db.biomarkerResults.bulkPut(rows)
    })
    return { report, results: rows }
  },

  /** Patch a report. A changed `day` is copied to its results. */
  async updateReport(id: string, patch: LabReportInput): Promise<LabReport> {
    return db.transaction('rw', db.labReports, db.biomarkerResults, async () => {
      const current = await db.labReports.get(id)
      if (!current) throw new RecordNotFoundError('Lab report', id)
      const next: LabReport = { ...current, ...patch, id, updatedAt: Date.now() }
      await db.labReports.put(next)
      if (next.day !== current.day) {
        await db.biomarkerResults.where('reportId').equals(id).modify({ day: next.day })
      }
      return next
    })
  },

  /** Delete a report, its results and its stored original document. */
  async removeReport(id: string): Promise<void> {
    await db.transaction('rw', db.labReports, db.biomarkerResults, db.attachments, async () => {
      await db.biomarkerResults.where('reportId').equals(id).delete()
      await db.attachments.where('[ownerType+ownerId]').equals(['labReport', id]).delete()
      await db.labReports.delete(id)
    })
  },

  /** Add one result to an existing report. */
  async addResult(reportId: string, input: BiomarkerResultInput): Promise<BiomarkerResult> {
    return db.transaction('rw', db.labReports, db.biomarkerResults, async () => {
      const report = await db.labReports.get(reportId)
      if (!report) throw new RecordNotFoundError('Lab report', reportId)
      const row: BiomarkerResult = { ...input, id: newId(), reportId, day: report.day }
      await db.biomarkerResults.put(row)
      return row
    })
  },

  async updateResult(id: string, patch: Partial<Omit<BiomarkerResult, 'id' | 'reportId' | 'day'>>): Promise<void> {
    await db.transaction('rw', db.biomarkerResults, async () => {
      const current = await db.biomarkerResults.get(id)
      if (!current) throw new RecordNotFoundError('Result', id)
      await db.biomarkerResults.put({ ...current, ...patch, id })
    })
  },

  async removeResult(id: string): Promise<void> {
    await db.biomarkerResults.delete(id)
  },

  /** Results of one report. */
  resultsForReport(reportId: string): Promise<BiomarkerResult[]> {
    return db.biomarkerResults.where('reportId').equals(reportId).toArray()
  },

  /** Every result of one marker, oldest first: its history. */
  resultsForMarker(markerId: string): Promise<BiomarkerResult[]> {
    return db.biomarkerResults.where('markerId').equals(markerId).sortBy('day')
  },

  /** All results in a day range, oldest first. */
  results(range: DayRange = {}): Promise<BiomarkerResult[]> {
    return inDayRange(db.biomarkerResults, range).toArray()
  },

  /** The latest result of every marker that has one. */
  async latest(): Promise<Map<string, BiomarkerResult>> {
    return latestByMarker(await db.biomarkerResults.toArray())
  },
}
