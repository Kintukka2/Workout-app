/**
 * The import in progress: the files picked, what was read from each, and
 * what the user decided to do with it. Held in memory only, so it survives
 * moving between the review list and the editor of one scan but not a reload.
 */
import { create } from 'zustand'
import { newId } from '@/data/db'
import { attachmentsRepo, scansRepo } from '@/data/repos'
import type { BodyScan } from '@/data/types'
import { dayAt, toDay } from '@/domain/dates'
import type { ScanDoc } from '../scan/model'
import { fillProfileFromScans } from '../scan/profile'
import { findDuplicate, type ParseNotes } from '../scan/review'
import { extractPdfText, PdfReadError } from './pdfText'
import { parseScanReportText, type ReportKind } from './report'

/** What happens to a parsed scan when the import is saved. */
export type ImportAction = 'save' | 'skip' | 'replace'

export interface ImportItem {
  id: string
  fileName: string
  /** The picked file, kept so the original can be stored next to the scan. */
  file?: Blob
  status: 'reading' | 'ready' | 'failed'
  /** Why the file could not be imported, in one sentence. */
  error?: string
  kind?: ReportKind
  doc?: ScanDoc
  notes?: ParseNotes
  /** The user's own decision. Without one, a duplicate is skipped and anything else saved. */
  choice?: ImportAction
}

interface ImportState {
  items: ImportItem[]
  /** Store each PDF next to its scan. */
  keepOriginals: boolean
  /** Read files and add what was found. Resolves when every file has been read. */
  add: (files: readonly File[]) => Promise<void>
  setDoc: (id: string, doc: ScanDoc) => void
  choose: (id: string, choice: ImportAction | undefined) => void
  remove: (id: string) => void
  setKeepOriginals: (keep: boolean) => void
  clear: () => void
}

function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}

async function read(file: File): Promise<Partial<ImportItem>> {
  if (!isPdf(file)) return { status: 'failed', error: 'Not a PDF.' }
  try {
    const { text } = await extractPdfText(file)
    const parsed = parseScanReportText(text)
    if (!parsed) return { status: 'failed', error: 'Not an Evolt 360 or DEXA report. Enter it by hand instead.' }
    const doc: ScanDoc = { ...parsed.doc, report: { ...parsed.doc.report, fileName: file.name } }
    return { status: 'ready', kind: parsed.kind, doc, notes: { missing: parsed.missing, issues: parsed.issues, printed: parsed.printed } }
  } catch (error) {
    if (error instanceof PdfReadError) return { status: 'failed', error: error.message }
    return { status: 'failed', error: 'This file could not be read.' }
  }
}

export const useScanImport = create<ImportState>()((set, get) => ({
  items: [],
  keepOriginals: true,

  async add(files) {
    const fresh: ImportItem[] = files.map((file) => ({ id: newId(), fileName: file.name, file, status: 'reading' }))
    set((state) => ({ items: [...state.items, ...fresh] }))
    for (const [index, file] of files.entries()) {
      const id = fresh[index].id
      const result = await read(file)
      // The row may have been removed while its file was being read.
      if (!get().items.some((item) => item.id === id)) continue
      set((state) => ({ items: state.items.map((item) => (item.id === id ? { ...item, ...result } : item)) }))
    }
  },

  setDoc(id, doc) {
    set((state) => ({ items: state.items.map((item) => (item.id === id ? { ...item, doc } : item)) }))
  },

  choose(id, choice) {
    set((state) => ({ items: state.items.map((item) => (item.id === id ? { ...item, choice } : item)) }))
  },

  remove(id) {
    set((state) => ({ items: state.items.filter((item) => item.id !== id) }))
  },

  setKeepOriginals(keepOriginals) {
    set({ keepOriginals })
  },

  clear() {
    set({ items: [] })
  },
}))

/** One parsed file with its place among the stored scans and the rest of the batch. */
export interface ResolvedItem {
  item: ImportItem
  /** A stored scan from the same source on the same day. */
  duplicate?: BodyScan
  /** An earlier file of this import with the same source and day. */
  repeats?: ImportItem
  /** What saving will do with it. */
  action: ImportAction
  /** The scan has no date yet. It is not saved until it has one. */
  undated?: boolean
}

/** Work out, for each file, whether it repeats something and what saving will do. */
export function resolveImport(items: readonly ImportItem[], stored: readonly BodyScan[]): ResolvedItem[] {
  const seen: ImportItem[] = []
  return items.map((item) => {
    if (item.status !== 'ready' || !item.doc) return { item, action: 'skip' as const }
    const doc = item.doc
    if (!doc.day) return { item, action: 'skip' as const, undated: true }
    const duplicate = findDuplicate(doc, stored)
    const repeats = seen.find((other) => other.doc?.source === doc.source && other.doc?.day === doc.day)
    seen.push(item)
    let action: ImportAction = item.choice ?? (duplicate || repeats ? 'skip' : 'save')
    if (action === 'replace' && !duplicate) action = 'save'
    return { item, duplicate, repeats, action }
  })
}

/** Fill in what a scan cannot be stored without: a moment in time. */
export function withMoment(doc: ScanDoc, now: number = Date.now()): ScanDoc {
  const day = doc.day ?? toDay(doc.ts ?? now)
  const ts = doc.ts ?? dayAt(day, 12)
  return { ...doc, day, ts }
}

export interface ImportResult {
  saved: number
  replaced: number
  skipped: number
  /** Ids of the scans written, in file order. */
  ids: string[]
}

/** Write the import to the database and empty it. */
export async function commitImport(resolved: readonly ResolvedItem[], keepOriginals: boolean): Promise<ImportResult> {
  const result: ImportResult = { saved: 0, replaced: 0, skipped: 0, ids: [] }
  const saved: ScanDoc[] = []
  for (const { item, duplicate, action } of resolved) {
    if (item.status !== 'ready' || !item.doc) continue
    if (action === 'skip') {
      result.skipped += 1
      continue
    }
    if (action === 'replace' && duplicate) {
      await scansRepo.remove(duplicate.id)
      result.replaced += 1
    } else {
      result.saved += 1
    }
    const scan = await scansRepo.add(withMoment(item.doc))
    if (keepOriginals && item.file) {
      const attachment = await attachmentsRepo.add('scan', scan.id, item.file, { name: item.fileName, mime: 'application/pdf' })
      await scansRepo.update(scan.id, { attachmentId: attachment.id })
    }
    result.ids.push(scan.id)
    saved.push(item.doc)
  }
  // Height, sex and age from the reports, where the profile has none.
  if (saved.length > 0) await fillProfileFromScans(saved).catch(() => [])
  useScanImport.getState().clear()
  return result
}
