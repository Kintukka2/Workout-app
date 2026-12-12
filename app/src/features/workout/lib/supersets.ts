import { useMemo } from 'react'
import { useSupersets } from '@/state'

export interface SupersetPosition {
  /** `A`, `B`, ... in workout order. */
  letter: string
  /** Position within the superset, from 1. */
  position: number
  size: number
}

/** Where each supersetted entry stands: its superset's letter and its place in it, by entry id. */
export function useSupersetLetters(): Map<string, SupersetPosition> {
  const groups = useSupersets()
  return useMemo(() => {
    const map = new Map<string, SupersetPosition>()
    groups.forEach((group, g) => {
      const letter = String.fromCharCode(65 + (g % 26))
      group.forEach((id, i) => map.set(id, { letter, position: i + 1, size: group.length }))
    })
    return map
  }, [groups])
}
