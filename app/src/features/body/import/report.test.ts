import { describe, expect, it } from 'vitest'
import { dexaCoverText, dexaText } from './fixtures/dexa'
import { evoltRuns } from './fixtures/evolt'
import { layoutPages } from './pdfLayout'
import { detectReport, parseScanReportText } from './report'

describe('parseScanReportText', () => {
  it('tells the two reports apart and parses each', () => {
    const evolt = layoutPages(evoltRuns())
    expect(detectReport(evolt)).toBe('evolt')
    expect(parseScanReportText(evolt)?.kind).toBe('evolt')
    expect(detectReport(dexaText())).toBe('dexa')
    expect(parseScanReportText(dexaText())?.doc.source).toBe('dexa')
    expect(parseScanReportText(dexaCoverText())?.kind).toBe('dexa')
  })

  it('refuses a document that is not a report', () => {
    expect(detectReport('Quarterly newsletter\nNothing about a body here.')).toBeUndefined()
    expect(parseScanReportText('')).toBeUndefined()
  })

  it('refuses a document that only talks about scans', () => {
    const booklet = [
      'YOUR BONE DENSITY EXPLAINED',
      'A DEXA scan measures bone mineral density (BMD) and bone mineral content.',
      'Android and gynoid fat are regions of the body. Visceral adipose tissue sits around the organs.',
      'A T-score of -1.0 or above is normal.',
    ].join('\n')
    expect(detectReport(booklet)).toBe('dexa')
    expect(parseScanReportText(booklet)).toBeUndefined()
  })
})
