import { act, cleanup, render, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { prefersReducedMotion, scrollBehavior, usePrefersReducedMotion } from './motion'
import { Num } from './Num'

/** A stand-in for `window.matchMedia`, which jsdom leaves out. */
function installMatchMedia(matches: boolean) {
  const listeners = new Set<() => void>()
  const query = {
    matches,
    media: '(prefers-reduced-motion: reduce)',
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }
  vi.stubGlobal('matchMedia', () => query)
  return {
    set(next: boolean) {
      query.matches = next
      for (const listener of listeners) listener()
    },
    listeners,
  }
}

afterEach(() => {
  // Unmount first: the watch on the two settings is shared and lasts as long as anything is mounted.
  cleanup()
  delete document.documentElement.dataset.motion
  vi.unstubAllGlobals()
})

describe('prefersReducedMotion', () => {
  it('is false when nobody asked, also where matchMedia does not exist', () => {
    expect(prefersReducedMotion()).toBe(false)
    installMatchMedia(false)
    expect(prefersReducedMotion()).toBe(false)
    expect(scrollBehavior()).toBe('smooth')
  })

  it('follows the system setting', () => {
    installMatchMedia(true)
    expect(prefersReducedMotion()).toBe(true)
    expect(scrollBehavior()).toBe('auto')
  })

  it('follows the switch in Settings, which marks <html>', () => {
    installMatchMedia(false)
    document.documentElement.dataset.motion = 'reduce'
    expect(prefersReducedMotion()).toBe(true)
    expect(scrollBehavior()).toBe('auto')
  })
})

describe('usePrefersReducedMotion', () => {
  it('renders again when the switch in Settings is flipped', async () => {
    installMatchMedia(false)
    const { result } = renderHook(() => usePrefersReducedMotion())
    expect(result.current).toBe(false)
    // A MutationObserver reports on the next microtask.
    await act(async () => {
      document.documentElement.dataset.motion = 'reduce'
    })
    expect(result.current).toBe(true)
    await act(async () => {
      delete document.documentElement.dataset.motion
    })
    expect(result.current).toBe(false)
  })

  it('renders again when the system setting changes, and lets go on unmount', () => {
    const system = installMatchMedia(false)
    const { result, unmount } = renderHook(() => usePrefersReducedMotion())
    act(() => system.set(true))
    expect(result.current).toBe(true)
    unmount()
    expect(system.listeners.size).toBe(0)
  })

  it('keeps one watch for any number of components', () => {
    const system = installMatchMedia(false)
    const observe = vi.spyOn(MutationObserver.prototype, 'observe')
    const hooks = Array.from({ length: 12 }, () => renderHook(() => usePrefersReducedMotion()))
    expect(system.listeners.size).toBe(1)
    expect(observe).toHaveBeenCalledTimes(1)
    act(() => system.set(true))
    expect(hooks.every((hook) => hook.result.current)).toBe(true)
    // The watch lasts as long as anyone is listening, and no longer.
    hooks.slice(1).forEach((hook) => hook.unmount())
    expect(system.listeners.size).toBe(1)
    hooks[0].unmount()
    expect(system.listeners.size).toBe(0)
  })
})

describe('Num', () => {
  const flow = (container: HTMLElement) => container.querySelector('number-flow-react') as (HTMLElement & { animated: boolean }) | null

  it('rolls by default', () => {
    installMatchMedia(false)
    const { container } = render(<Num value={1284} />)
    expect(flow(container)?.animated).toBe(true)
  })

  it('stops rolling while the switch in Settings is on, and starts again after', async () => {
    installMatchMedia(false)
    document.documentElement.dataset.motion = 'reduce'
    const { container } = render(<Num value={1284} />)
    expect(flow(container)?.animated).toBe(false)
    await act(async () => {
      delete document.documentElement.dataset.motion
    })
    expect(flow(container)?.animated).toBe(true)
  })

  it('stays still when the caller asks for it', () => {
    installMatchMedia(false)
    const { container } = render(<Num value={1284} animated={false} />)
    expect(flow(container)?.animated).toBe(false)
  })

  it('prints a dash for a missing value', () => {
    const { container } = render(<Num value={null} className="display" />)
    expect(container.textContent).toBe('–')
  })
})
