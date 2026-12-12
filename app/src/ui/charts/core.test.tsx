import { act, cleanup, renderHook } from '@testing-library/react'
import { StrictMode, type KeyboardEvent, type PointerEvent } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { haptics } from '../haptics'
import { compactTick, gutterFor, useScrub } from './core'

/** A pointer event over a chart 100px wide whose positions are 10px apart. */
function pointer(x: number, pointerType: 'touch' | 'mouse' = 'touch'): PointerEvent<HTMLElement> {
  return {
    pointerType,
    button: 0,
    clientX: x,
    clientY: 0,
    currentTarget: { getBoundingClientRect: () => ({ left: 0, top: 0 }) },
  } as unknown as PointerEvent<HTMLElement>
}

function key(name: string): KeyboardEvent<HTMLElement> & { preventDefault: ReturnType<typeof vi.fn> } {
  return { key: name, preventDefault: vi.fn() } as unknown as KeyboardEvent<HTMLElement> & { preventDefault: ReturnType<typeof vi.fn> }
}

/** `useScrub` over ten positions, rendered the way React renders in development: everything twice. */
function scrub(onChange?: (index: number | null) => void) {
  return renderHook(() => useScrub({ count: 10, indexAt: (x) => Math.round(x / 10), onChange }), { wrapper: StrictMode })
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('useScrub', () => {
  it('reports each change once, from the handler and not from a state updater', () => {
    const onChange = vi.fn()
    const tick = vi.spyOn(haptics, 'select').mockImplementation(() => {})
    const { result } = scrub(onChange)

    act(() => result.current.props.onPointerDown(pointer(31)))
    // Called before React has rendered anything: an updater would not have run yet.
    expect(onChange.mock.calls).toEqual([[3]])
    expect(result.current.active).toBe(3)

    act(() => result.current.props.onPointerMove(pointer(52)))
    act(() => result.current.props.onPointerUp(pointer(52)))
    // Strict mode calls state updaters twice. A change reported from one would show up twice here.
    expect(onChange.mock.calls).toEqual([[3], [5], [null]])
    expect(tick).toHaveBeenCalledTimes(2)
    expect(result.current.active).toBeNull()
  })

  it('says nothing while the finger stays on the same position', () => {
    const onChange = vi.fn()
    vi.spyOn(haptics, 'select').mockImplementation(() => {})
    const { result } = scrub(onChange)
    act(() => {
      // Several moves inside one frame, before any render.
      result.current.props.onPointerDown(pointer(40))
      result.current.props.onPointerMove(pointer(41))
      result.current.props.onPointerMove(pointer(43))
      result.current.props.onPointerMove(pointer(58))
      result.current.props.onPointerMove(pointer(61))
    })
    expect(onChange.mock.calls).toEqual([[4], [6]])
    expect(result.current.active).toBe(6)
  })

  it('needs a finger down to scrub, and follows a mouse on hover', () => {
    const onChange = vi.fn()
    vi.spyOn(haptics, 'select').mockImplementation(() => {})
    const { result } = scrub(onChange)
    act(() => result.current.props.onPointerMove(pointer(30, 'touch')))
    expect(onChange).not.toHaveBeenCalled()
    act(() => result.current.props.onPointerMove(pointer(30, 'mouse')))
    act(() => result.current.props.onPointerLeave(pointer(30, 'mouse')))
    expect(onChange.mock.calls).toEqual([[3], [null]])
  })

  it('keeps the position inside the data', () => {
    const onChange = vi.fn()
    vi.spyOn(haptics, 'select').mockImplementation(() => {})
    const { result } = scrub(onChange)
    act(() => result.current.props.onPointerDown(pointer(-40)))
    act(() => result.current.props.onPointerMove(pointer(400)))
    expect(onChange.mock.calls).toEqual([[0], [9]])
  })

  it('steps with the arrow keys from the last position and clears on Escape', () => {
    const onChange = vi.fn()
    vi.spyOn(haptics, 'select').mockImplementation(() => {})
    const { result } = scrub(onChange)
    const press = (name: string) => {
      const event = key(name)
      act(() => result.current.props.onKeyDown(event))
      return event
    }
    press('ArrowLeft') // nothing active yet: start at the newest
    press('ArrowLeft')
    press('ArrowLeft')
    press('ArrowRight')
    press('Home')
    press('End')
    expect(press('Escape').preventDefault).toHaveBeenCalled()
    expect(press('a').preventDefault).not.toHaveBeenCalled()
    expect(onChange.mock.calls).toEqual([[9], [8], [7], [8], [0], [9], [null]])
  })

  it('calls the latest `onChange` without needing it to be stable', () => {
    const first = vi.fn()
    const second = vi.fn()
    vi.spyOn(haptics, 'select').mockImplementation(() => {})
    const { result, rerender } = renderHook(({ onChange }) => useScrub({ count: 10, indexAt: (x) => Math.round(x / 10), onChange }), {
      wrapper: StrictMode,
      initialProps: { onChange: first },
    })
    act(() => result.current.props.onPointerDown(pointer(20)))
    rerender({ onChange: second })
    act(() => result.current.props.onPointerMove(pointer(70)))
    expect(first.mock.calls).toEqual([[2]])
    expect(second.mock.calls).toEqual([[7]])
  })

  it('does nothing over a chart with no data', () => {
    const onChange = vi.fn()
    const { result } = renderHook(() => useScrub({ count: 0, indexAt: () => 0, onChange }), { wrapper: StrictMode })
    act(() => result.current.props.onPointerDown(pointer(10)))
    act(() => result.current.props.onKeyDown(key('ArrowLeft')))
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('axis helpers', () => {
  it('prints compact ticks', () => {
    expect([0, 250, 999, 1500, 12_000, 2_400_000].map(compactTick)).toEqual(['0', '250', '999', '1.5K', '12K', '2.4M'])
  })

  it('sizes the y-axis gutter to its widest label', () => {
    expect(gutterFor([])).toBe(8)
    expect(gutterFor(['0', '1.5K'])).toBe(Math.ceil(4 * 6.4) + 8)
  })
})
