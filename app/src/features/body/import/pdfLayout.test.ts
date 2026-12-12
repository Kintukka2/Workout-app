import { describe, expect, it } from 'vitest'
import { cellsOf } from './cells'
import { layoutPage, layoutPages, PAGE_BREAK, type PdfTextRun } from './pdfLayout'
import { toRuns } from './pdfText'

const run = (str: string, x: number, y: number, height = 10, width = str.length * height * 0.5): PdfTextRun => ({ str, x, y, width, height })

describe('layoutPage', () => {
  it('puts runs on one baseline on one line, left to right, and lines top to bottom', () => {
    const text = layoutPage([run('second line', 20, 100), run('B', 300, 700), run('A', 20, 700)])
    const lines = text.split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0].trim().split(/\s{2,}/)).toEqual(['A', 'B'])
    expect(lines[1].trim()).toBe('second line')
  })

  it('keeps a value under its label: columns follow the horizontal position', () => {
    const text = layoutPage([run('LABEL ONE', 20, 700, 6), run('LABEL TWO', 200, 700, 6), run('1.5', 22, 680), run('2.5', 202, 680)])
    const [labels, values] = text.split('\n').map((line, index) => cellsOf(line, index))
    expect(values[0].col).toBeGreaterThanOrEqual(labels[0].col)
    expect(values[0].col).toBeLessThan(labels[1].col)
    expect(values[1].col).toBeGreaterThanOrEqual(labels[1].col)
  })

  it('separates cells by two or more spaces and words by one', () => {
    const text = layoutPage([run('47.6 /', 20, 500, 10, 30), run('Optimal', 53, 500, 10, 35), run('[43.1 - 52.7]', 120, 500.7, 8, 45)])
    expect(text.trim()).toMatch(/^47\.6 \/ Optimal {2,}\[43\.1 - 52\.7\]$/)
  })

  it('joins runs that touch, such as a superscript or a split word', () => {
    const text = layoutPage([run('61cm', 400, 600, 22, 45), run('2', 445, 609.8, 13.2, 7), run('Rep', 20, 500, 10, 18), run('resents', 38, 500, 10, 40)])
    expect(text).toContain('61cm2')
    expect(text).toContain('Represents')
  })

  it('keeps small print beside a larger value on the same line', () => {
    // An ordinal set higher and smaller than the date it belongs to.
    const text = layoutPage([run('Wednesday 18', 185, 689, 22, 110), run('th', 295, 698.8, 13.2, 11), run('June 2025', 311, 689, 22, 100)])
    expect(text.trim()).toBe('Wednesday 18th June 2025')
  })

  it('does not merge lines that only come close', () => {
    const text = layoutPage([run('line one', 20, 100, 9), run('line two', 20, 89, 9)])
    expect(text.split('\n')).toHaveLength(2)
  })

  it('ignores empty runs and spacing runs without a size', () => {
    const text = layoutPage([run('Total Mass', 26, 618, 22, 98), { str: ' ', x: 125, y: 618, width: 300, height: 0 }, { str: '', x: 0, y: 0, width: 0, height: 0 }, run('61.5kg', 427, 618, 22, 60)])
    expect(text.trim().split(/\s{2,}/)).toEqual(['Total Mass', '61.5kg'])
  })

  it('separates pages with a form feed', () => {
    const text = layoutPages([[run('one', 10, 10)], [run('two', 10, 10)]])
    expect(text.split(PAGE_BREAK).map((page) => page.trim())).toEqual(['one', 'two'])
  })
})

describe('toRuns', () => {
  it('reads position and size from the transform and drops text set sideways', () => {
    const runs = toRuns([
      { str: 'upright', transform: [10, 0, 0, 10, 50, 700], width: 40, height: 10 },
      { str: 'SIDEWAYS', transform: [0, 52, -52, 0, 570, 30], width: 600, height: 52 },
      { type: 'beginMarkedContent' },
      { str: 'no height', transform: [8, 0, 0, 8, 20, 20], width: 30, height: 0 },
    ])
    expect(runs).toEqual([
      { str: 'upright', x: 50, y: 700, width: 40, height: 10 },
      { str: 'no height', x: 20, y: 20, width: 30, height: 8 },
    ])
  })
})
