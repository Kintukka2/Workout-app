/**
 * Small persisted UI preferences shared across screens: the last chart range
 * picked, whether the history is shown as a list or a calendar, dismissed
 * hints, and the like. Anything that is "how the user left the screen" rather
 * than data.
 *
 * ```ts
 * const [range, setRange] = useUiPref('stats.range', '12w')
 * ```
 *
 * Keys are free-form; prefix them with the feature name. Values must be
 * JSON-serialisable.
 */
import { useCallback } from 'react'
import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { onDataReset } from '@/data/events'

interface UiState {
  prefs: Record<string, unknown>
  setPref(key: string, value: unknown): void
  clearPref(key: string): void
}

const memory = new Map<string, string>()
const memoryStorage: StateStorage = {
  getItem: (name) => memory.get(name) ?? null,
  setItem: (name, value) => void memory.set(name, value),
  removeItem: (name) => void memory.delete(name),
}

function storage(): StateStorage {
  try {
    if (typeof localStorage !== 'undefined') return localStorage
  } catch {
    // Access can throw when storage is blocked.
  }
  return memoryStorage
}

export const UI_STORAGE_KEY = 'soma.ui'

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      prefs: {},
      setPref(key, value) {
        set((state) => ({ prefs: { ...state.prefs, [key]: value } }))
      },
      clearPref(key) {
        set((state) => {
          const { [key]: _removed, ...prefs } = state.prefs
          return { prefs }
        })
      },
    }),
    { name: UI_STORAGE_KEY, version: 1, storage: createJSONStorage(storage) },
  ),
)

// "Delete all data" also forgets how the screens were left.
onDataReset(() => useUiStore.setState({ prefs: {} }))

/**
 * A persisted UI preference, used like `useState`. Returns `initial` until a
 * value has been set. The setter is stable.
 */
export function useUiPref<T>(key: string, initial: T): [T, (value: T) => void] {
  const stored = useUiStore((state) => state.prefs[key]) as T | undefined
  const set = useCallback((value: T) => useUiStore.getState().setPref(key, value), [key])
  return [stored === undefined ? initial : stored, set]
}
