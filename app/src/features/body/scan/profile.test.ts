import { describe, expect, it } from 'vitest'
import type { Profile } from '@/data/types'
import { at } from '@/test/factories'
import { profileFromScan } from './profile'

const empty: Profile = { goals: [], trainingDaysPerWeek: 3 }

describe('profileFromScan', () => {
  it('fills height, sex and year of birth when the profile has none', () => {
    const scan = { heightCm: 178, ts: at(2026, 6, 13), report: { sex: 'male' as const, ageYears: 31 } }
    expect(profileFromScan(empty, scan)).toEqual({ heightCm: 178, sex: 'male', birthYear: 1995 })
  })

  it('never replaces what the owner entered', () => {
    const profile: Profile = { ...empty, heightCm: 180, sex: 'female', birthYear: 1990 }
    const scan = { heightCm: 178, ts: at(2026, 6, 13), report: { sex: 'male' as const, ageYears: 31 } }
    expect(profileFromScan(profile, scan)).toEqual({})
  })

  it('fills only what is missing', () => {
    const profile: Profile = { ...empty, heightCm: 180 }
    const scan = { heightCm: 178, ts: at(2026, 6, 13), report: { ageYears: 31 } }
    expect(profileFromScan(profile, scan)).toEqual({ birthYear: 1995 })
  })

  it('ignores values that cannot be right', () => {
    const scan = { heightCm: 17.8, ts: at(2026, 6, 13), report: { ageYears: 310 } }
    expect(profileFromScan(empty, scan)).toEqual({})
  })

  it('works from a scan with no report extras', () => {
    expect(profileFromScan(empty, { heightCm: 171, ts: at(2026, 6, 13) })).toEqual({ heightCm: 171 })
  })
})
