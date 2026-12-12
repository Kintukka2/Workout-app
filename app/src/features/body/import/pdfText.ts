/**
 * Text of a PDF file, read in the browser with pdf.js. Nothing leaves the
 * device: the file is parsed in a worker from memory.
 *
 * pdf.js and its worker are large, so both load on first use.
 */
import { layoutPages, type PdfTextRun } from './pdfLayout'

type PdfJs = typeof import('pdfjs-dist')

let loading: Promise<PdfJs> | undefined

function loadPdfJs(): Promise<PdfJs> {
  loading ??= (async () => {
    const [pdfjs, { default: PdfWorker }] = await Promise.all([
      import('pdfjs-dist'),
      // Bundled as a worker chunk, so it is precached with the rest of the app and works offline.
      import('pdfjs-dist/build/pdf.worker.min.mjs?worker'),
    ])
    pdfjs.GlobalWorkerOptions.workerPort = new PdfWorker()
    return pdfjs
  })()
  // A failed load (offline before the chunk was cached) must not stick.
  loading.catch(() => {
    loading = undefined
  })
  return loading
}

/** The fields of a pdf.js text item that the layout needs. */
interface TextItemLike {
  str: string
  /** `[a, b, c, d, x, y]`: scale and rotation, then the position of the baseline's start. */
  transform: number[]
  width: number
  height: number
}

function isTextItem(item: unknown): item is TextItemLike {
  return typeof item === 'object' && item !== null && 'str' in item && 'transform' in item
}

/** The text runs of a pdf.js page, upright ones only: watermarks set sideways are left out. */
export function toRuns(items: readonly unknown[]): PdfTextRun[] {
  const runs: PdfTextRun[] = []
  for (const item of items) {
    if (!isTextItem(item)) continue
    const [a, b, , , x, y] = item.transform
    if (Math.abs(b) > Math.abs(a)) continue
    runs.push({ str: item.str, x, y, width: item.width, height: item.height || Math.hypot(a, b) })
  }
  return runs
}

export interface PdfText {
  /** Every page laid out as text, pages separated by a form feed. */
  text: string
  pageCount: number
}

export class PdfReadError extends Error {
  /** `password`: the file is encrypted. `invalid`: not a readable PDF. `empty`: no text layer (a scanned image). */
  readonly reason: 'password' | 'invalid' | 'empty'

  constructor(message: string, reason: 'password' | 'invalid' | 'empty') {
    super(message)
    this.name = 'PdfReadError'
    this.reason = reason
  }
}

/** pdf.js shares one worker, and a document must be closed before the next opens: read one file at a time. */
let queue: Promise<unknown> = Promise.resolve()

/** Read the text layer of a PDF. Throws `PdfReadError` when there is nothing to read. */
export function extractPdfText(file: Blob): Promise<PdfText> {
  const result = queue.then(() => readText(file))
  queue = result.catch(() => undefined)
  return result
}

async function readText(file: Blob): Promise<PdfText> {
  const pdfjs = await loadPdfJs()
  const data = new Uint8Array(await file.arrayBuffer())
  // Text only: nothing is drawn, so no fonts are installed and no render worker is started.
  const task = pdfjs.getDocument({
    data,
    verbosity: pdfjs.VerbosityLevel.ERRORS,
    disableFontFace: true,
    disableWorkerRendering: true,
  })
  try {
    let pdf
    try {
      pdf = await task.promise
    } catch (error) {
      if (error instanceof Error && error.name === 'PasswordException') {
        throw new PdfReadError('This PDF is password-protected.', 'password')
      }
      throw new PdfReadError('This file could not be read as a PDF.', 'invalid')
    }
    const pages: PdfTextRun[][] = []
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number)
      const content = await page.getTextContent()
      pages.push(toRuns(content.items))
    }
    const text = layoutPages(pages)
    if (text.replace(/\s+/g, '') === '') {
      throw new PdfReadError('This PDF has no text to read. It may be a scanned image.', 'empty')
    }
    return { text, pageCount: pdf.numPages }
  } finally {
    await task.destroy()
  }
}
