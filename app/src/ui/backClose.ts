/**
 * Android's Back gesture closes what is on top (a sheet, a dialog, the number
 * pad) before it leaves the screen.
 *
 * Every open overlay registers a closer here. Two things can ask for the top
 * one to close:
 *
 * - In Chrome and the installed web app, a `CloseWatcher` per overlay. The
 *   browser routes Back (and Escape on a keyboard) to the newest watcher
 *   instead of navigating.
 * - In the Android package the WebView does not see Back at all. The native
 *   shell reports it and `closeTopOverlay()` is called from `@/app/native`.
 *
 * `Sheet` and `Dialog` use `useBackClose`; a screen that draws its own
 * full-screen layer can use it too.
 */
import { useEffect, useRef } from 'react'

type Closer = () => void

interface CloseWatcherLike {
  onclose: (() => void) | null
  destroy: () => void
}

const stack: Closer[] = []

/** Set once by the native shell: CloseWatcher is skipped there, the shell reports Back itself. */
let nativeBack = false
export function setNativeBack(enabled: boolean): void {
  nativeBack = enabled
}

function createWatcher(): CloseWatcherLike | undefined {
  if (nativeBack) return undefined
  const Ctor = (globalThis as { CloseWatcher?: new () => CloseWatcherLike }).CloseWatcher
  if (!Ctor) return undefined
  try {
    return new Ctor()
  } catch {
    // Creation can be refused (no user activation left); Back then navigates as before.
    return undefined
  }
}

/** Register a closer for an overlay that just opened. Returns the function that removes it. */
export function pushBackCloser(close: Closer): () => void {
  stack.push(close)
  const watcher = createWatcher()
  if (watcher) watcher.onclose = () => close()
  return () => {
    const index = stack.lastIndexOf(close)
    if (index >= 0) stack.splice(index, 1)
    if (watcher) {
      watcher.onclose = null
      watcher.destroy()
    }
  }
}

/** Close the top overlay, if there is one. True when something was asked to close. */
export function closeTopOverlay(): boolean {
  const top = stack[stack.length - 1]
  if (!top) return false
  top()
  return true
}

/** How many overlays are open. */
export function openOverlayCount(): number {
  return stack.length
}

/** While `open`, Back calls `close` instead of leaving the screen. */
export function useBackClose(open: boolean, close: Closer): void {
  const latest = useRef(close)
  useEffect(() => {
    latest.current = close
  }, [close])
  useEffect(() => {
    if (!open) return
    return pushBackCloser(() => latest.current())
  }, [open])
}
