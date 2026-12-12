import { afterEach, describe, expect, it, vi } from 'vitest'
import { closeTopOverlay, openOverlayCount, pushBackCloser, setNativeBack } from './backClose'

class FakeCloseWatcher {
  static live: FakeCloseWatcher[] = []
  onclose: (() => void) | null = null
  constructor() {
    FakeCloseWatcher.live.push(this)
  }
  destroy() {
    FakeCloseWatcher.live = FakeCloseWatcher.live.filter((watcher) => watcher !== this)
  }
  /** What the browser does on Back: the newest watcher closes. */
  static back() {
    FakeCloseWatcher.live.at(-1)?.onclose?.()
  }
}

afterEach(() => {
  setNativeBack(false)
  FakeCloseWatcher.live = []
  delete (globalThis as { CloseWatcher?: unknown }).CloseWatcher
})

describe('back closes the top overlay', () => {
  it('closes overlays newest first and reports when none is left', () => {
    const closed: string[] = []
    const removeSheet = pushBackCloser(() => closed.push('sheet'))
    const removePad = pushBackCloser(() => closed.push('pad'))
    expect(openOverlayCount()).toBe(2)

    expect(closeTopOverlay()).toBe(true)
    expect(closed).toEqual(['pad'])
    // The overlay unregisters itself when it actually closes.
    removePad()
    expect(closeTopOverlay()).toBe(true)
    expect(closed).toEqual(['pad', 'sheet'])
    removeSheet()

    expect(openOverlayCount()).toBe(0)
    expect(closeTopOverlay()).toBe(false)
  })

  it('removes the right closer when overlays close out of order', () => {
    const first = vi.fn()
    const second = vi.fn()
    const removeFirst = pushBackCloser(first)
    const removeSecond = pushBackCloser(second)
    removeFirst()
    expect(openOverlayCount()).toBe(1)
    closeTopOverlay()
    expect(second).toHaveBeenCalledOnce()
    expect(first).not.toHaveBeenCalled()
    removeSecond()
  })

  it('gives each overlay a CloseWatcher in a browser that has one', () => {
    ;(globalThis as { CloseWatcher?: unknown }).CloseWatcher = FakeCloseWatcher
    const close = vi.fn()
    const remove = pushBackCloser(close)
    expect(FakeCloseWatcher.live).toHaveLength(1)
    FakeCloseWatcher.back()
    expect(close).toHaveBeenCalledOnce()
    remove()
    expect(FakeCloseWatcher.live).toHaveLength(0)
  })

  it('skips CloseWatcher in the Android package, where the shell reports Back', () => {
    ;(globalThis as { CloseWatcher?: unknown }).CloseWatcher = FakeCloseWatcher
    setNativeBack(true)
    const close = vi.fn()
    const remove = pushBackCloser(close)
    expect(FakeCloseWatcher.live).toHaveLength(0)
    expect(closeTopOverlay()).toBe(true)
    expect(close).toHaveBeenCalledOnce()
    remove()
  })

  it('carries on when the browser refuses a watcher', () => {
    ;(globalThis as { CloseWatcher?: unknown }).CloseWatcher = class {
      constructor() {
        throw new DOMException('no user activation', 'NotAllowedError')
      }
    }
    const close = vi.fn()
    const remove = pushBackCloser(close)
    expect(closeTopOverlay()).toBe(true)
    remove()
  })
})
