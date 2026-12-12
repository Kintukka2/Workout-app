import { describe, expect, it } from 'vitest'
import { setSupersetPartners, supersetLetters, supersetMembers, tidySupersets } from './supersets'

interface Entry {
  id: string
  supersetId?: string
}

const entry = (id: string, supersetId?: string): Entry => (supersetId === undefined ? { id } : { id, supersetId })
const ids = (entries: readonly Entry[]): string[] => entries.map((item) => item.id)
const groups = (entries: readonly Entry[]): (string | undefined)[] => entries.map((item) => item.supersetId)
let counter = 0
const makeId = () => `g${++counter}`

describe('supersetLetters', () => {
  it('letters groups in order of first appearance', () => {
    const entries = [entry('a', 'x'), entry('b'), entry('c', 'y'), entry('d', 'x'), entry('e', 'y')]
    expect([...supersetLetters(entries)]).toEqual([
      ['a', 'A'],
      ['c', 'B'],
      ['d', 'A'],
      ['e', 'B'],
    ])
  })

  it('gives no letter to an entry alone in its group', () => {
    expect(supersetLetters([entry('a', 'x'), entry('b')]).size).toBe(0)
  })
})

describe('supersetMembers', () => {
  it('lists the group of an entry, itself included', () => {
    const entries = [entry('a', 'x'), entry('b'), entry('c', 'x')]
    expect(ids(supersetMembers(entries, 'a'))).toEqual(['a', 'c'])
    expect(supersetMembers(entries, 'b')).toEqual([])
    expect(supersetMembers([entry('a', 'x')], 'a')).toEqual([])
  })
})

describe('tidySupersets', () => {
  it('releases an entry left alone in its group and keeps real groups', () => {
    const tidy = tidySupersets([entry('a', 'x'), entry('b', 'y'), entry('c', 'y')])
    expect(groups(tidy)).toEqual([undefined, 'y', 'y'])
    expect('supersetId' in (tidy[0] as Entry)).toBe(false)
  })
})

describe('setSupersetPartners', () => {
  it('pairs an entry with its partners under a new group and gathers them', () => {
    const entries = [entry('a'), entry('b'), entry('c'), entry('d')]
    const next = setSupersetPartners(entries, 'a', ['c'], makeId)
    expect(ids(next)).toEqual(['a', 'c', 'b', 'd'])
    expect(next[0]?.supersetId).toBeDefined()
    expect(next[1]?.supersetId).toBe(next[0]?.supersetId)
    expect(groups(next).slice(2)).toEqual([undefined, undefined])
  })

  it('gathers after the first member, wherever the edited entry stands', () => {
    const entries = [entry('a'), entry('b'), entry('c'), entry('d')]
    expect(ids(setSupersetPartners(entries, 'd', ['b'], makeId))).toEqual(['a', 'b', 'd', 'c'])
  })

  it('adds a partner to an existing group without changing its id', () => {
    const entries = [entry('a', 'x'), entry('b', 'x'), entry('c')]
    const next = setSupersetPartners(entries, 'a', ['b', 'c'], makeId)
    expect(groups(next)).toEqual(['x', 'x', 'x'])
  })

  it('releases a partner that is no longer chosen', () => {
    const entries = [entry('a', 'x'), entry('b', 'x'), entry('c', 'x')]
    const next = setSupersetPartners(entries, 'a', ['c'], makeId)
    expect(ids(next)).toEqual(['a', 'c', 'b'])
    expect(groups(next)).toEqual(['x', 'x', undefined])
  })

  it('dissolves the superset when no partner is left', () => {
    const pair = [entry('a', 'x'), entry('b', 'x')]
    expect(groups(setSupersetPartners(pair, 'a', [], makeId))).toEqual([undefined, undefined])
    // Whoever is not chosen is released, so three members with no partner chosen is no superset at all.
    const three = [entry('a', 'x'), entry('b', 'x'), entry('c', 'x')]
    expect(groups(setSupersetPartners(three, 'a', [], makeId))).toEqual([undefined, undefined, undefined])
  })

  it('takes a partner out of another group, dissolving what is left of it', () => {
    const entries = [entry('a'), entry('b', 'y'), entry('c', 'y')]
    const next = setSupersetPartners(entries, 'a', ['b'], makeId)
    expect(ids(next)).toEqual(['a', 'b', 'c'])
    expect(next[0]?.supersetId).toBe(next[1]?.supersetId)
    expect(next[2]?.supersetId).toBeUndefined()
  })

  it('ignores partners that are not in the routine, and an unknown entry', () => {
    const entries = [entry('a'), entry('b')]
    expect(groups(setSupersetPartners(entries, 'a', ['zzz'], makeId))).toEqual([undefined, undefined])
    expect(setSupersetPartners(entries, 'zzz', ['a'], makeId)).toEqual(entries)
  })
})
