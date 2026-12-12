/**
 * Writes of the biomarker screens that take more than one repository call:
 * putting a result on the right report, moving it, deleting it with an undo,
 * and saving an import.
 *
 * A lab report is one blood draw: a day and a laboratory. Results entered by
 * hand or imported for the same day and laboratory join the report that is
 * already there instead of making a second one.
 */
import { attachmentsRepo, labsRepo, type BiomarkerResultInput, type LabReportInput } from '@/data/repos'
import type { BiomarkerResult, Day, LabReport, LabReportSource } from '@/data/types'
import { findReport, type PlannedReport } from './importPlan'

export interface ReportTarget {
  day: Day
  lab?: string
  source?: LabReportSource
  fasting?: boolean
  note?: string
}

/** The report for a day and laboratory: the stored one if there is one, else a new one. */
export async function findOrCreateReport(target: ReportTarget): Promise<LabReport> {
  const lab = target.lab?.trim() || undefined
  const existing = findReport(await labsRepo.listReports({ from: target.day, to: target.day }), target.day, lab)
  if (existing) {
    const patch: LabReportInput = {}
    if (target.fasting !== undefined && existing.fasting === undefined) patch.fasting = target.fasting
    if (target.note) patch.note = existing.note ? `${existing.note}\n${target.note}` : target.note
    return Object.keys(patch).length > 0 ? labsRepo.updateReport(existing.id, patch) : existing
  }
  const input: LabReportInput = { day: target.day, source: target.source ?? 'manual' }
  if (lab) input.lab = lab
  if (target.fasting !== undefined) input.fasting = target.fasting
  if (target.note) input.note = target.note
  return (await labsRepo.createReport(input)).report
}

/** Add one result, on the report of its day and laboratory. */
export async function addResult(result: BiomarkerResultInput, target: ReportTarget): Promise<BiomarkerResult> {
  const report = await findOrCreateReport(target)
  return labsRepo.addResult(report.id, result)
}

function toInput(result: BiomarkerResult): BiomarkerResultInput {
  const { id: _id, reportId: _reportId, day: _day, ...input } = result
  return input
}

/** Remove a report that has been left with nothing in it: no results, no stored document, no note. */
async function removeIfEmpty(reportId: string): Promise<LabReport | undefined> {
  const stored = await labsRepo.getReportWithResults(reportId)
  if (!stored || stored.results.length > 0 || stored.report.attachmentId || stored.report.note) return undefined
  await labsRepo.removeReport(reportId)
  return stored.report
}

/**
 * Change a stored result. A new day or laboratory moves it to the report of
 * that day and laboratory, creating one if needed.
 */
export async function updateResult(current: BiomarkerResult, next: BiomarkerResultInput, target: ReportTarget): Promise<void> {
  const report = await labsRepo.getReport(current.reportId)
  const sameReport = report !== undefined && report.day === target.day && (report.lab ?? '') === (target.lab?.trim() ?? '')
  if (sameReport) {
    // Replace every field: an emptied range or note must not survive the edit.
    await labsRepo.updateResult(current.id, {
      rawValue: undefined,
      rawUnit: undefined,
      comparator: undefined,
      refLow: undefined,
      refHigh: undefined,
      name: undefined,
      note: undefined,
      ...next,
    })
    return
  }
  await labsRepo.removeResult(current.id)
  await addResult(next, { ...target, source: report?.source === 'demo' ? 'manual' : (report?.source ?? 'manual') })
  await removeIfEmpty(current.reportId)
}

/** Delete a result. Resolves to a function that puts it back. */
export async function deleteResult(result: BiomarkerResult): Promise<() => Promise<void>> {
  await labsRepo.removeResult(result.id)
  const removedReport = await removeIfEmpty(result.reportId)
  return async () => {
    if (removedReport) {
      const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...report } = removedReport
      await labsRepo.createReport(report, [toInput(result)])
      return
    }
    await labsRepo.addResult(result.reportId, toInput(result))
  }
}

export interface SaveImportOptions {
  /** The PDF the rows came from, stored with the newest report when given. */
  original?: Blob
  originalName?: string
}

export interface SavedImport {
  reports: number
  results: number
  /** Id of the newest report, where the original document is kept. */
  reportId?: string
}

/** Save the reports of an import, newest first. */
export async function saveImport(planned: readonly PlannedReport[], options: SaveImportOptions = {}): Promise<SavedImport> {
  const saved: SavedImport = { reports: 0, results: 0 }
  for (const [index, item] of planned.entries()) {
    const target: ReportTarget = { day: item.report.day as Day, source: 'pdf' }
    if (item.report.lab) target.lab = item.report.lab
    if (item.report.fasting !== undefined) target.fasting = item.report.fasting
    if (item.report.note) target.note = item.report.note
    const report = await findOrCreateReport(target)
    for (const result of item.results) await labsRepo.addResult(report.id, result)
    saved.reports += 1
    saved.results += item.results.length
    if (index === 0) {
      saved.reportId = report.id
      if (options.original) {
        const details: { name?: string; mime?: string } = { mime: 'application/pdf' }
        if (options.originalName) details.name = options.originalName
        const attachment = await attachmentsRepo.add('labReport', report.id, options.original, details)
        await labsRepo.updateReport(report.id, { attachmentId: attachment.id })
      }
    }
  }
  return saved
}
