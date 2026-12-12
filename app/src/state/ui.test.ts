import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { UI_STORAGE_KEY, useNow, useUiPref, useUiStore } from './index'

beforeEach(() => {
  useUiStore.setState({ prefs: {} })
  localStorage.clear()
})

describe('useUiPref', () => {
  it('returns the initial value until one is set, then persists it', () => {
    const hook = renderHook(() => useUiPref('stats.range', '12w'))
    expect(hook.result.current[0]).toBe('12w')
    act(() => hook.result.current[1]('1y'))
    expect(hook.result.current[0]).toBe('1y')
    expect(JSON.parse(localStorage.getItem(UI_STORAGE_KEY)!).state.prefs).toEqual({ 'stats.range': '1y' })
  })

  it('shares a value between components and keeps keys apart', () => {
    const a = renderHook(() => useUiPref('history.view', 'list'))
    const b = renderHook(() => useUiPref('history.view', 'list'))
    const other = renderHook(() => useUiPref('body.range', 90))
    act(() => a.result.current[1]('calendar'))
    expect(b.result.current[0]).toBe('calendar')
    expect(other.result.current[0]).toBe(90)
  })

  it('keeps a stable setter and stores falsy values', () => {
    const hook = renderHook(() => useUiPref<boolean>('hint.dismissed', true))
    const setter = hook.result.current[1]
    act(() => setter(false))
    expect(hook.result.current[0]).toBe(false)
    expect(hook.result.current[1]).toBe(setter)
  })

  it('clears a preference', () => {
    useUiStore.getState().setPref('a', 1)
    useUiStore.getState().setPref('b', 2)
    useUiStore.getState().clearPref('a')
    expect(useUiStore.getState().prefs).toEqual({ b: 2 })
  })
})

describe('useNow', () => {
  it('returns the current time and does not tick when disabled', () => {
    const before = Date.now()
    const hook = renderHook(() => useNow(50, false))
    expect(hook.result.current).toBeGreaterThanOrEqual(before)
    expect(hook.result.current).toBeLessThanOrEqual(Date.now())
  })

  it('ticks while enabled', async () => {
    const hook = renderHook(() => useNow(20))
    const first = hook.result.current
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 80))
    })
    expect(hook.result.current).toBeGreaterThan(first)
  })
})
