import { describe, expect, it } from 'vitest'
import { parseLabReport } from './parseLabReport'
import { layoutLines, type PositionedText } from './pdfLayout'

/** Words of a fixed-width line as a PDF would hold them: one item per word, 6pt per character. */
function monospace(lines: readonly string[], options: { charWidth?: number; lineHeight?: number; top?: number } = {}): PositionedText[] {
  const { charWidth = 6, lineHeight = 10, top = 700 } = options
  const items: PositionedText[] = []
  lines.forEach((line, row) => {
    for (const m of line.matchAll(/\S+/g)) {
      items.push({ str: m[0], x: 72 + m.index * charWidth, y: top - row * lineHeight, width: m[0].length * charWidth, height: 9 })
    }
  })
  return items
}

describe('layoutLines', () => {
  it('rebuilds fixed-width lines with their columns', () => {
    const page = ['Sodium            140   (135 - 145)   mmol/L', 'Potassium         4.3   (3.5 - 5.2)   mmol/L']
    expect(layoutLines(monospace(page))).toEqual(page)
  })

  it('keeps indentation relative to the leftmost text', () => {
    const page = ['HAEMATOLOGY', '  Haemoglobin      151', '    Comment follows']
    expect(layoutLines(monospace(page))).toEqual(page)
  })

  it('reads top to bottom whatever order the items come in', () => {
    const page = ['first line', 'second line', 'third line']
    expect(layoutLines([...monospace(page)].reverse())).toEqual(page)
  })

  it('marks a vertical gap with an empty line', () => {
    const items = [
      ...monospace(['Glucose      5.1   mmol/L', 'Urea         6.4   mmol/L']),
      ...monospace(['A comment after a gap.'], { top: 700 - 4 * 10 }),
    ]
    expect(layoutLines(items)).toEqual(['Glucose      5.1   mmol/L', 'Urea         6.4   mmol/L', '', 'A comment after a gap.'])
  })

  it('joins pieces that touch and separates those a word apart', () => {
    const items: PositionedText[] = [
      { str: 'x10', x: 100, y: 500, width: 18, height: 9 },
      { str: '9', x: 118.4, y: 500, width: 6, height: 9 },
      { str: '/L', x: 124.5, y: 500, width: 12, height: 9 },
      { str: 'next', x: 142.5, y: 500, width: 24, height: 9 },
    ]
    expect(layoutLines(items)).toEqual(['x109/L next'])
  })

  it('puts items with slightly different baselines on one line', () => {
    const items: PositionedText[] = [
      { str: 'Ferritin', x: 72, y: 500, width: 48, height: 9 },
      { str: '121', x: 180, y: 501.2, width: 18, height: 9 },
      { str: 'ug/L', x: 240, y: 499.1, width: 24, height: 9 },
    ]
    expect(layoutLines(items)).toEqual(['Ferritin          121       ug/L'])
  })

  it('keeps columns apart in proportional type, where text is narrower than the grid', () => {
    // Average 5pt a character, but the name is set tighter and the value starts a long way to its right.
    const items: PositionedText[] = [
      { str: 'Alkaline phosphatase', x: 72, y: 500, width: 82, height: 10 },
      { str: '68', x: 300, y: 500, width: 11, height: 10 },
      { str: 'U/L', x: 360, y: 500, width: 15, height: 10 },
      { str: '30 - 110', x: 420, y: 500, width: 38, height: 10 },
      { str: 'Illinois', x: 72, y: 488, width: 26, height: 10 },
      { str: '12', x: 101, y: 488, width: 11, height: 10 },
    ]
    const [first, second] = layoutLines(items)
    expect(first).toMatch(/^Alkaline phosphatase {2,}68 {2,}U\/L {2,}30 - 110$/)
    expect(second).toBe('Illinois 12')
  })

  it('ignores empty items and returns nothing for an empty page', () => {
    expect(layoutLines([])).toEqual([])
    expect(layoutLines([{ str: '   ', x: 0, y: 0, width: 10, height: 9 }])).toEqual([])
  })

  it('produces lines the parser reads', () => {
    const page = [
      'Collected:   04/03/2026',
      '',
      ' Date:                       17/09/25    04/03/26',
      ' ------------------------------------------------------------------',
      ' Ferritin                         84          121     (30 - 500)    ug/L',
      ' Haemoglobin                                  151     (130 - 180)   g/L',
    ]
    const items = page.flatMap((line, row) => (line === '' ? [] : monospace([line], { top: 700 - row * 10 })))
    const report = parseLabReport([{ lines: layoutLines(items) }], { today: '2026-12-12' })
    expect(report.rows.map((r) => [r.markerId, r.day, r.value])).toEqual([
      ['ferritin', '2025-09-17', 84],
      ['ferritin', '2026-03-04', 121],
      ['hemoglobin', '2026-03-04', 151],
    ])
  })
})
