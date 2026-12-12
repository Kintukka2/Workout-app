import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }))

import { db } from '@/data/db'
import { __resetSettingsCacheForTests } from '@/data/hooks/settings'
import { META_KEYS, metaRepo, settingsRepo } from '@/data/repos'
import { resetDb } from '@/test/db'
import { haptics } from '@/ui/haptics'
import { sound } from '@/ui/sound'
import { toast } from '@/ui/toast'
import { isReducedMotionApplied } from './startup'
import { remindToBackUp, useApplyPreferences } from './useApplyPreferences'

const DAY = 86_400_000

beforeEach(async () => {
  await resetDb()
  __resetSettingsCacheForTests()
  haptics.setEnabled(true)
  sound.setEnabled(true)
  delete document.documentElement.dataset.motion
  localStorage.clear()
  vi.mocked(toast).mockClear()
})

describe('useApplyPreferences', () => {
  it('applies the stored switches once settings have loaded', async () => {
    await settingsRepo.update({ haptics: false, sound: false, reducedMotion: true })
    const { result } = renderHook(() => useApplyPreferences())
    await waitFor(() => expect(haptics.isEnabled()).toBe(false))
    expect(sound.isEnabled()).toBe(false)
    expect(isReducedMotionApplied()).toBe(true)
    expect(localStorage.getItem('soma.motion')).toBe('reduce')
    expect(result.current.reducedMotion).toBe(true)
  })

  it('follows the settings afterwards', async () => {
    const { result } = renderHook(() => useApplyPreferences())
    await waitFor(() => expect(result.current.reducedMotion).toBe(false))
    await settingsRepo.update({ haptics: false, reducedMotion: true })
    await waitFor(() => expect(haptics.isEnabled()).toBe(false))
    await waitFor(() => expect(isReducedMotionApplied()).toBe(true))
    expect(sound.isEnabled()).toBe(true)
    await settingsRepo.update({ reducedMotion: false })
    await waitFor(() => expect(isReducedMotionApplied()).toBe(false))
    expect(localStorage.getItem('soma.motion')).toBeNull()
  })

  it('takes the database as the source of truth, defaults included', async () => {
    // A switch left off by an earlier install, then "erase everything": no settings row, so the defaults apply.
    haptics.setEnabled(false)
    renderHook(() => useApplyPreferences())
    await waitFor(() => expect(haptics.isEnabled()).toBe(true))
  })
})

describe('remindToBackUp', () => {
  const firstUse = Date.now() - 30 * DAY

  async function addData(): Promise<void> {
    await db.bodyEntries.put({ id: 'entry1', day: '2026-11-01', ts: Date.now() - 20 * DAY, weightKg: 80, createdAt: 1, updatedAt: 1 })
  }

  it('says so when data has never been backed up for two weeks', async () => {
    await addData()
    expect(await remindToBackUp(firstUse)).toBe(true)
    expect(toast).toHaveBeenCalledTimes(1)
    expect(vi.mocked(toast).mock.calls[0]?.[0]).toBe('Time to back up')
  })

  it('does not repeat itself within a few days', async () => {
    await addData()
    expect(await remindToBackUp(firstUse)).toBe(true)
    expect(await remindToBackUp(firstUse)).toBe(false)
    expect(toast).toHaveBeenCalledTimes(1)
  })

  it('stays quiet after a recent backup, with nothing stored, and for demo data', async () => {
    expect(await remindToBackUp(firstUse)).toBe(false)
    await addData()
    await metaRepo.set(META_KEYS.lastBackupAt, Date.now() - 3 * DAY)
    expect(await remindToBackUp(firstUse)).toBe(false)
    await metaRepo.set(META_KEYS.lastBackupAt, Date.now() - 20 * DAY)
    await metaRepo.set(META_KEYS.demoSeededAt, Date.now())
    expect(await remindToBackUp(firstUse)).toBe(false)
    expect(toast).not.toHaveBeenCalled()
  })

  it('stays quiet on a fresh install', async () => {
    await addData()
    expect(await remindToBackUp(Date.now() - 2 * DAY)).toBe(false)
    expect(await remindToBackUp(0)).toBe(false)
  })

  it('stays quiet once the screen it belongs to has gone', async () => {
    await addData()
    expect(await remindToBackUp(firstUse, () => true)).toBe(false)
    expect(toast).not.toHaveBeenCalled()
  })

  it('opens the Data screen from its action', async () => {
    await addData()
    const open = vi.fn()
    await remindToBackUp(firstUse, () => false, open)
    const options = vi.mocked(toast).mock.calls[0]?.[1] as unknown as { action: { onClick: () => void } }
    options.action.onClick()
    expect(open).toHaveBeenCalledTimes(1)
  })
})
