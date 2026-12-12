/**
 * How the sets of one exercise are named and numbered. Working sets count
 * 1, 2, 3; warm-ups and drop sets count on their own and take no number in
 * the badge. The logger, the mini-bar and Today all name a set through this,
 * so "Set 3" means the same set everywhere.
 */
import type { SetType } from '@/data/types'

/** Sets that are matched and numbered together. */
export type SetKind = 'warmup' | 'drop' | 'work'

export function kindOf(type: SetType): SetKind {
  return type === 'warmup' ? 'warmup' : type === 'drop' ? 'drop' : 'work'
}

export interface SetLabel {
  /** What the row's badge shows: the working-set number, or `W`, `D`, `F`. */
  badge: string
  /** Spoken and written name, unique within the exercise: `Set 2`, `Warm-up 1`, `Drop set 1`. */
  name: string
  /** Position among sets of the same kind, from 1. */
  ordinal: number
}

/** Badges and names for the sets of one exercise. Working sets count 1, 2, 3; warm-ups and drops do not take a number. */
export function labelSets(sets: readonly { type: SetType }[]): SetLabel[] {
  const seen: Record<SetKind, number> = { warmup: 0, drop: 0, work: 0 }
  return sets.map((set) => {
    const kind = kindOf(set.type)
    seen[kind] += 1
    const ordinal = seen[kind]
    if (kind === 'warmup') return { badge: 'W', name: `Warm-up ${ordinal}`, ordinal }
    if (kind === 'drop') return { badge: 'D', name: `Drop set ${ordinal}`, ordinal }
    return { badge: set.type === 'failure' ? 'F' : String(ordinal), name: `Set ${ordinal}`, ordinal }
  })
}
