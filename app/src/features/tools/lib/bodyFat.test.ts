import { describe, expect, it } from 'vitest'
import { bodyFatBand, bodyFatBands, bodyFatScale } from './bodyFat'

describe('body-fat bands', () => {
  it('are contiguous and ordered for both sexes', () => {
    for (const sex of ['male', 'female'] as const) {
      const bands = bodyFatBands(sex)
      expect(bands.map((band) => band.id)).toEqual(['essential', 'athletic', 'fit', 'average', 'high'])
      for (let i = 1; i < bands.length; i++) expect(bands[i]?.from).toBe(bands[i - 1]?.to)
      expect(bands[0]?.from).toBe(bodyFatScale(sex).min)
      expect(bands.at(-1)?.to).toBe(bodyFatScale(sex).max)
    }
  })

  it('place a percentage by sex', () => {
    expect(bodyFatBand('male', 12).id).toBe('athletic')
    expect(bodyFatBand('male', 14).id).toBe('fit')
    expect(bodyFatBand('male', 20).id).toBe('average')
    expect(bodyFatBand('male', 25).id).toBe('high')
    expect(bodyFatBand('female', 12).id).toBe('essential')
    expect(bodyFatBand('female', 20).id).toBe('athletic')
    expect(bodyFatBand('female', 24).id).toBe('fit')
    expect(bodyFatBand('female', 31).id).toBe('average')
  })

  it('keep values off the scale in the end bands', () => {
    expect(bodyFatBand('male', 1).id).toBe('essential')
    expect(bodyFatBand('male', 60).id).toBe('high')
  })
})
