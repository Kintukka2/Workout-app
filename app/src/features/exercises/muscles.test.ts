import { beforeEach, describe, expect, it } from 'vitest'
import { exercisesRepo } from '@/data/repos'
import { resetDb } from '@/test/db'
import { exerciseFrames, exerciseThumbSrc } from './media'
import { bestBodyView, exerciseLevels, muscleNames, SECONDARY_LEVEL } from './muscles'

describe('bestBodyView', () => {
  it('shows the side the primary muscles are on', () => {
    expect(bestBodyView(['chest'])).toBe('front')
    expect(bestBodyView(['quads', 'glutes'], ['hamstrings'])).toBe('front')
    expect(bestBodyView(['lats', 'upper_back'], ['biceps'])).toBe('back')
    expect(bestBodyView(['hamstrings', 'glutes'])).toBe('back')
  })

  it('picks the better side for muscles drawn on both', () => {
    expect(bestBodyView(['triceps'])).toBe('back')
    expect(bestBodyView(['calves'])).toBe('back')
    expect(bestBodyView(['forearms'])).toBe('front')
    expect(bestBodyView(['side_delts'])).toBe('front')
  })

  it('lets secondary muscles break a tie only', () => {
    expect(bestBodyView(['chest'], ['lats', 'upper_back', 'lower_back'])).toBe('front')
    expect(bestBodyView([], ['lats'])).toBe('back')
    expect(bestBodyView([])).toBe('front')
  })
})

describe('exerciseLevels', () => {
  it('lights primary muscles fully and secondary ones less', () => {
    expect(exerciseLevels(['chest'], ['triceps', 'front_delts'])).toEqual({ chest: 1, triceps: SECONDARY_LEVEL, front_delts: SECONDARY_LEVEL })
    // A muscle listed as both counts as primary.
    expect(exerciseLevels(['chest'], ['chest'])).toEqual({ chest: 1 })
  })

  it('names muscles in order', () => {
    expect(muscleNames(['chest', 'front_delts'])).toBe('Chest, Front delts')
    expect(muscleNames([])).toBe('')
  })
})

describe('media', () => {
  it('offers up to two frames, start first, and falls back to the thumbnail', () => {
    expect(exerciseFrames({ media: { thumb: '/t.webp', frames: ['/1.webp', '/2.webp', '/3.webp'] } })).toEqual(['/1.webp', '/2.webp'])
    expect(exerciseFrames({ media: { thumb: '/t.webp' } })).toEqual(['/t.webp'])
    expect(exerciseFrames({})).toEqual([])
    expect(exerciseFrames(undefined)).toEqual([])
  })

  it('uses the thumbnail in lists, or the first frame without one', () => {
    expect(exerciseThumbSrc({ media: { thumb: '/t.webp', frames: ['/1.webp'] } })).toBe('/t.webp')
    expect(exerciseThumbSrc({ media: { frames: ['/1.webp'] } })).toBe('/1.webp')
    expect(exerciseThumbSrc({})).toBeUndefined()
  })
})

describe('exercisesRepo.setDefaults', () => {
  beforeEach(async () => {
    await resetDb()
  })

  it('stores the rest and the weight step of an exercise, and clears them', async () => {
    await exercisesRepo.setFavorite('barbell-bench-press', true)
    expect(await exercisesRepo.setDefaults('barbell-bench-press', { restSec: 210 })).toMatchObject({ favorite: true, restSec: 210 })
    // Only the keys given change.
    expect(await exercisesRepo.setDefaults('barbell-bench-press', { incrementKg: 1.25 })).toMatchObject({ restSec: 210, incrementKg: 1.25 })
    const cleared = await exercisesRepo.setDefaults('barbell-bench-press', { restSec: undefined })
    expect(cleared.restSec).toBeUndefined()
    expect(cleared.incrementKg).toBe(1.25)
    // Zero and negative values are not defaults.
    expect((await exercisesRepo.setDefaults('barbell-bench-press', { incrementKg: 0 })).incrementKg).toBeUndefined()
    expect((await exercisesRepo.getMeta('barbell-bench-press'))?.favorite).toBe(true)
  })

  it('survives a recount of usage', async () => {
    await exercisesRepo.setDefaults('pull-up', { restSec: 150, incrementKg: 2.5 })
    await exercisesRepo.rebuildUsage()
    expect(await exercisesRepo.getMeta('pull-up')).toMatchObject({ restSec: 150, incrementKg: 2.5 })
  })
})
