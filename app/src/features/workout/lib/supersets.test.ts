import { describe, expect, it } from 'vitest'
import { orderKey, supersetRuns } from './supersets'

const runs = (entries: { id: string; supersetId?: string }[]) => supersetRuns(orderKey(entries)).map((run) => [run.ids.join('+'), run.superset])

describe('supersetRuns', () => {
  it('leaves entries without a superset on their own', () => {
    expect(runs([{ id: 'a' }, { id: 'b' }])).toEqual([
      ['a', false],
      ['b', false],
    ])
    expect(runs([])).toEqual([])
  })

  it('gathers neighbours of one superset', () => {
    expect(runs([{ id: 'a' }, { id: 'b', supersetId: 'x' }, { id: 'c', supersetId: 'x' }, { id: 'd', supersetId: 'x' }, { id: 'e' }])).toEqual([
      ['a', false],
      ['b+c+d', true],
      ['e', false],
    ])
  })

  it('keeps two supersets that touch apart', () => {
    expect(runs([{ id: 'a', supersetId: 'x' }, { id: 'b', supersetId: 'x' }, { id: 'c', supersetId: 'y' }, { id: 'd', supersetId: 'y' }])).toEqual([
      ['a+b', true],
      ['c+d', true],
    ])
  })

  it('does not bracket members that are not neighbours', () => {
    expect(runs([{ id: 'a', supersetId: 'x' }, { id: 'b' }, { id: 'c', supersetId: 'x' }])).toEqual([
      ['a', false],
      ['b', false],
      ['c', false],
    ])
  })
})

describe('orderKey', () => {
  it('changes with order and grouping, not with anything else', () => {
    const entries = [{ id: 'a', supersetId: 'x', sets: [1] }, { id: 'b', sets: [] }]
    expect(orderKey(entries)).toBe('a:x|b:')
    expect(orderKey([...entries].reverse())).toBe('b:|a:x')
  })
})
