// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Program } from '@/data/types'
import { isValidPosition, nextPosition, programProgress, programSessionCount, programTitle, sessionsBefore } from './program'

function program(daysPerWeek: number[]): Pick<Program, 'weeks'> {
  return {
    weeks: daysPerWeek.map((n, w) => ({
      id: `w${w}`,
      days: Array.from({ length: n }, (_, d) => ({ id: `w${w}d${d}`, name: `Day ${d + 1}`, routineId: `r${d}` })),
    })),
  }
}

describe('program positions', () => {
  const p = program([3, 3, 2])

  it('counts sessions', () => {
    expect(programSessionCount(p)).toBe(8)
    expect(programSessionCount(program([]))).toBe(0)
  })

  it('validates positions', () => {
    expect(isValidPosition(p, { weekIndex: 0, dayIndex: 0 })).toBe(true)
    expect(isValidPosition(p, { weekIndex: 2, dayIndex: 1 })).toBe(true)
    expect(isValidPosition(p, { weekIndex: 2, dayIndex: 2 })).toBe(false)
    expect(isValidPosition(p, { weekIndex: 3, dayIndex: 0 })).toBe(false)
    expect(isValidPosition(p, { weekIndex: 0, dayIndex: -1 })).toBe(false)
  })

  it('steps through days and weeks', () => {
    expect(nextPosition(p, { weekIndex: 0, dayIndex: 0 })).toEqual({ weekIndex: 0, dayIndex: 1, wrapped: false })
    expect(nextPosition(p, { weekIndex: 0, dayIndex: 2 })).toEqual({ weekIndex: 1, dayIndex: 0, wrapped: false })
    expect(nextPosition(p, { weekIndex: 2, dayIndex: 0 })).toEqual({ weekIndex: 2, dayIndex: 1, wrapped: false })
  })

  it('wraps to the start after the last day', () => {
    expect(nextPosition(p, { weekIndex: 2, dayIndex: 1 })).toEqual({ weekIndex: 0, dayIndex: 0, wrapped: true })
  })

  it('skips weeks without days', () => {
    const gappy = program([2, 0, 1])
    expect(nextPosition(gappy, { weekIndex: 0, dayIndex: 1 })).toEqual({ weekIndex: 2, dayIndex: 0, wrapped: false })
    expect(nextPosition(gappy, { weekIndex: 2, dayIndex: 0 })).toEqual({ weekIndex: 0, dayIndex: 0, wrapped: true })
  })

  it('handles an empty program and a single session', () => {
    expect(nextPosition(program([]), { weekIndex: 0, dayIndex: 0 })).toEqual({ weekIndex: 0, dayIndex: 0, wrapped: false })
    expect(nextPosition(program([0, 0]), { weekIndex: 0, dayIndex: 0 })).toEqual({ weekIndex: 0, dayIndex: 0, wrapped: false })
    expect(nextPosition(program([1]), { weekIndex: 0, dayIndex: 0 })).toEqual({ weekIndex: 0, dayIndex: 0, wrapped: true })
  })

  it('visits every session exactly once per run', () => {
    let position = { weekIndex: 0, dayIndex: 0 }
    const seen: string[] = []
    for (let i = 0; i < 8; i++) {
      seen.push(`${position.weekIndex}:${position.dayIndex}`)
      position = nextPosition(p, position)
    }
    expect(new Set(seen).size).toBe(8)
    expect(position).toMatchObject({ weekIndex: 0, dayIndex: 0, wrapped: true })
  })

  it('measures progress', () => {
    expect(sessionsBefore(p, { weekIndex: 0, dayIndex: 0 })).toBe(0)
    expect(sessionsBefore(p, { weekIndex: 1, dayIndex: 2 })).toBe(5)
    expect(programProgress(p, { weekIndex: 0, dayIndex: 0 })).toEqual({ done: 0, total: 8, fraction: 0, week: 1, weeks: 3 })
    expect(programProgress(p, { weekIndex: 2, dayIndex: 1 })).toEqual({ done: 7, total: 8, fraction: 0.875, week: 3, weeks: 3 })
    expect(programProgress(program([]), { weekIndex: 0, dayIndex: 0 })).toEqual({ done: 0, total: 0, fraction: 0, week: 0, weeks: 0 })
  })
})

describe('program names', () => {
  it('sets sets-by-reps with the multiplication sign', () => {
    expect(programTitle('5 x 5 Strength')).toBe('5 × 5 Strength')
    expect(programTitle('5x5')).toBe('5 × 5')
    expect(programTitle('German 10X10')).toBe('German 10 × 10')
    expect(programTitle('3 x 10 x 2')).toBe('3 × 10 × 2')
  })

  it('leaves every other name alone', () => {
    expect(programTitle('5 × 5 Strength')).toBe('5 × 5 Strength')
    expect(programTitle('Upper / Lower')).toBe('Upper / Lower')
    expect(programTitle('Max effort 2x')).toBe('Max effort 2x')
    expect(programTitle('Texas Method')).toBe('Texas Method')
    expect(programTitle('')).toBe('')
  })
})
