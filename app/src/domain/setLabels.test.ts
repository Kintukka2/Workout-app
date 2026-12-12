import { describe, expect, it } from 'vitest'
import { kindOf, labelSets } from './setLabels'

describe('labelSets', () => {
  it('numbers working sets on their own, apart from warm-ups and drop sets', () => {
    const labels = labelSets([{ type: 'warmup' }, { type: 'warmup' }, { type: 'normal' }, { type: 'normal' }, { type: 'drop' }, { type: 'failure' }])
    expect(labels.map((label) => label.name)).toEqual(['Warm-up 1', 'Warm-up 2', 'Set 1', 'Set 2', 'Drop set 1', 'Set 3'])
    expect(labels.map((label) => label.badge)).toEqual(['W', 'W', '1', '2', 'D', 'F'])
  })

  it('is empty for no sets', () => {
    expect(labelSets([])).toEqual([])
  })

  it('groups failure sets with working sets', () => {
    expect(kindOf('failure')).toBe('work')
    expect(kindOf('warmup')).toBe('warmup')
    expect(kindOf('drop')).toBe('drop')
  })
})
