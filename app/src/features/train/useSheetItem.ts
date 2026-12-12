import { useCallback, useState } from 'react'

export interface SheetItem<T> {
  /** What the sheet is about. Kept after the sheet closes, so its content does not blank while it slides away. */
  item: T | null
  open: boolean
  /** Open the sheet for an item. */
  show: (item: T) => void
  /** For the sheet's `onOpenChange`. */
  setOpen: (open: boolean) => void
}

/**
 * State for a sheet that is opened for one item of a list (a routine's
 * actions, a folder's name). Opening and the item are tracked apart: closing
 * only flips `open`, and the item stays until the next one replaces it.
 */
export function useSheetItem<T>(): SheetItem<T> {
  const [item, setItem] = useState<T | null>(null)
  const [open, setOpen] = useState(false)
  const show = useCallback((next: T) => {
    setItem(next)
    setOpen(true)
  }, [])
  return { item, open, show, setOpen }
}
