/**
 * Text of a PDF, page by page, as layout-preserving lines.
 *
 * pdf.js does the reading, in a worker, entirely on the device: the file is
 * never uploaded anywhere. The library is loaded on first use so it stays out
 * of the app's main bundle.
 */
import type { ReportPage } from './parseLabReport'
import { layoutLines, type PositionedText } from './pdfLayout'

export type PdfFailure =
  /** The file is protected by a password. */
  | 'password'
  /** The file is not a PDF, or is damaged. */
  | 'invalid'
  /** The pages hold no text: a scan or a photograph. */
  | 'no_text'

export class PdfReadError extends Error {
  readonly reason: PdfFailure

  constructor(reason: PdfFailure) {
    super(`Could not read the PDF: ${reason}`)
    this.name = 'PdfReadError'
    this.reason = reason
  }
}

let worker: Worker | undefined

async function loadPdfJs(): Promise<typeof import('pdfjs-dist')> {
  const [pdfjs, { default: PdfWorker }] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?worker')])
  // One worker for the life of the page, bundled with the app so it also works offline.
  worker ??= new PdfWorker()
  pdfjs.GlobalWorkerOptions.workerPort = worker
  return pdfjs
}

interface PdfTextItem {
  str?: string
  transform?: number[]
  width?: number
  height?: number
}

/**
 * Read every page of a PDF.
 *
 * @param data the file's bytes. pdf.js takes them over, so pass a copy if they are needed again.
 * @param onProgress called after each page with the page number and the page count
 * @throws PdfReadError when the file cannot be read or holds no text
 */
export async function extractPdfPages(data: ArrayBuffer, onProgress?: (page: number, pages: number) => void): Promise<ReportPage[]> {
  const pdfjs = await loadPdfJs()
  const task = pdfjs.getDocument({ data: new Uint8Array(data) })
  try {
    const document = await task.promise
    const pages: ReportPage[] = []
    let texts = 0
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number)
      const content = await page.getTextContent()
      const items: PositionedText[] = []
      for (const item of content.items as PdfTextItem[]) {
        if (typeof item.str !== 'string' || !item.transform) continue
        const [, , c = 0, d = 0, x = 0, y = 0] = item.transform
        items.push({ str: item.str, x, y, width: item.width ?? 0, height: item.height || Math.hypot(c, d) })
      }
      texts += items.filter((item) => item.str.trim() !== '').length
      pages.push({ lines: layoutLines(items) })
      page.cleanup()
      onProgress?.(number, document.numPages)
    }
    if (texts === 0) throw new PdfReadError('no_text')
    return pages
  } catch (error) {
    if (error instanceof PdfReadError) throw error
    const name = (error as { name?: string } | null)?.name
    if (name === 'PasswordException') throw new PdfReadError('password')
    throw new PdfReadError('invalid')
  } finally {
    void task.destroy()
  }
}
