/**
 * A minimal PDF writer for browser checks: enough to put text at positions on
 * pages with a standard font, so the importers can be exercised end to end
 * (file picker, pdf.js, layout, parser) on synthetic reports. No dependencies.
 */

/** Escape a string for a PDF literal: WinAnsi bytes, octal for anything outside ASCII. */
function literal(text) {
  let out = ''
  for (const char of text) {
    const code = char.codePointAt(0)
    if (char === '\\' || char === '(' || char === ')') out += `\\${char}`
    else if (code >= 32 && code < 127) out += char
    else if (code >= 160 && code <= 255) out += `\\${code.toString(8).padStart(3, '0')}`
    else out += '?'
  }
  return `(${out})`
}

/**
 * Assemble a PDF. `pages` is a list of `{ width, height, content }`, where
 * `content` is the page's content stream.
 */
function assemble(pages, baseFont) {
  const objects = []
  const add = (body) => objects.push(body) // object number is its index + 1
  add('<< /Type /Catalog /Pages 2 0 R >>')
  add('') // pages tree, filled in below
  add(`<< /Type /Font /Subtype /Type1 /BaseFont /${baseFont} /Encoding /WinAnsiEncoding >>`)
  const kids = []
  for (const page of pages) {
    const stream = page.content
    add(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`)
    const contentRef = objects.length
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.width} ${page.height}] /Contents ${contentRef} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`)
    kids.push(`${objects.length} 0 R`)
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`

  let file = '%PDF-1.4\n'
  const offsets = []
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(file, 'latin1'))
    file += `${index + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = Buffer.byteLength(file, 'latin1')
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) file += `${String(offset).padStart(10, '0')} 00000 n \n`
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(file, 'latin1')
}

const fixed = (n) => Number(n.toFixed(2))

/**
 * A PDF from positioned runs (`{ str, x, y, height }`, PDF points, origin at
 * the bottom left), one list per page. Text is set in Helvetica, condensed a
 * little so it takes about the room the narrow face of a real report does.
 */
export function pdfFromRuns(pages, { width = 595.28, height = 841.89 } = {}) {
  return assemble(
    pages.map((runs) => ({
      width,
      height,
      content: runs.map((run) => `BT /F1 ${fixed(run.height)} Tf 82 Tz 1 0 0 1 ${fixed(run.x)} ${fixed(run.y)} Tm ${literal(run.str)} Tj ET`).join('\n'),
    })),
    'Helvetica',
  )
}

/**
 * A PDF from laid-out text: Courier, one character per column, pages split
 * on form feeds. Each cell (text between runs of two or more spaces) is set
 * on its own, so a reader sees the same cells the text has.
 */
export function pdfFromText(text, { size = 10, pitch = 12, margin = 24 } = {}) {
  const column = size * 0.6
  const sheets = text.split('\f').map((sheet) => sheet.split('\n'))
  const width = Math.max(595.28, margin * 2 + column * Math.max(...sheets.flat().map((line) => line.length)))
  return assemble(
    sheets.map((lines) => {
      const height = Math.max(841.89, margin * 2 + pitch * lines.length)
      const ops = []
      lines.forEach((line, index) => {
        for (const cell of line.matchAll(/\S(?:\S| (?! ))*/g)) {
          const x = margin + cell.index * column
          const y = height - margin - pitch * (index + 1)
          ops.push(`BT /F1 ${size} Tf 1 0 0 1 ${fixed(x)} ${fixed(y)} Tm ${literal(cell[0].trimEnd())} Tj ET`)
        }
      })
      return { width, height, content: ops.join('\n') }
    }),
    'Courier',
  )
}
