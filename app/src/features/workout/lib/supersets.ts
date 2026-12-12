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

/**
 * The order of a workout's entries and their superset tags as one string: it
 * changes only when the structure does, so a component that selects it does
 * not re-render while sets are being logged.
 */
export function orderKey(entries: readonly { id: string; supersetId?: string }[]): string {
  return entries.map((entry) => `${entry.id}:${entry.supersetId ?? ''}`).join('|')
}

export interface SupersetRun {
  /** Entry ids performed together, in order. One id when the entry is on its own. */
  ids: string[]
  /** Two or more neighbours of one superset: drawn as one bracket. */
  superset: boolean
}

/**
 * Entries in order, with neighbours of the same superset gathered into runs.
 * Members of a superset that are not next to each other stay separate: a
 * bracket can only tie neighbours.
 */
export function supersetRuns(order: string): SupersetRun[] {
  const runs: SupersetRun[] = []
  let open: { superset: string; run: SupersetRun } | undefined
  for (const part of order === '' ? [] : order.split('|')) {
    const [id = '', superset = ''] = part.split(':')
    if (superset !== '' && open?.superset === superset) {
      open.run.ids.push(id)
      open.run.superset = true
      continue
    }
    const run: SupersetRun = { ids: [id], superset: false }
    runs.push(run)
    open = superset === '' ? undefined : { superset, run }
  }
  return runs
}
