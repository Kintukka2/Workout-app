/**
 * UI state of the logger that is not the workout itself.
 *
 * - `usePad`: which field the number pad is editing.
 * - `useSessionUi`: which sheet is open, and whether the session is on its
 *   way out (saving or being discarded).
 * - Persisted through `useUiStore`, so they survive a reload like the workout
 *   does: the running stopwatch, the shape the session started with, and the
 *   offer to update the routine.
 */
import { useState } from 'react'
import { create } from 'zustand'
import type { WorkoutExercise } from '@/data/types'
import { useActiveWorkout, useUiPref, useUiStore } from '@/state'
import type { PadStepId } from './fields'
import type { Shape, StructureDiff } from './structure'

// --- number pad ------------------------------------------------------------------

export interface PadTarget {
  entryId: string
  setId: string
  step: PadStepId
}

interface PadState {
  /** The field being edited. Kept after the pad closes so it can animate out with its content. */
  target: PadTarget | null
  open: boolean
  show(target: PadTarget): void
  hide(): void
}

export const usePad = create<PadState>()((set) => ({
  target: null,
  open: false,
  show: (target) => set({ target, open: true }),
  hide: () => set({ open: false }),
}))

// --- sheets and phases -----------------------------------------------------------

export type SessionSheet =
  | { kind: 'menu'; entryId: string }
  | { kind: 'note'; entryId: string }
  | { kind: 'rest-time'; entryId: string }
  | { kind: 'superset'; entryId: string }
  | { kind: 'warmup'; entryId: string }
  | { kind: 'replace'; entryId: string }
  | { kind: 'set-type'; entryId: string; setId: string }
  | { kind: 'add' }
  | { kind: 'reorder' }
  | { kind: 'session-note' }
  | { kind: 'rest' }

export type SheetKind = SessionSheet['kind']

interface SessionUiState {
  sheet: SessionSheet | null
  /**
   * `saving` while the workout is written and the summary opens, `leaving`
   * after a discard. The screen holds a quiet frame instead of flashing the
   * start screen in between.
   */
  phase: 'idle' | 'saving' | 'leaving'
  openSheet(sheet: SessionSheet): void
  closeSheet(): void
  setPhase(phase: SessionUiState['phase']): void
}

export const useSessionUi = create<SessionUiState>()((set) => ({
  sheet: null,
  phase: 'idle',
  openSheet: (sheet) => set({ sheet }),
  closeSheet: () => set({ sheet: null }),
  setPhase: (phase) => set({ phase }),
}))

export const openSheet = (sheet: SessionSheet): void => useSessionUi.getState().openSheet(sheet)
export const closeSheet = (): void => useSessionUi.getState().closeSheet()

/**
 * The sheet of one kind: whether it is open, and its payload. The payload is
 * kept after closing so the sheet does not empty out while it slides away.
 */
export function useSheet<K extends SheetKind>(kind: K): { open: boolean; sheet: Extract<SessionSheet, { kind: K }> | null } {
  const current = useSessionUi((state) => (state.sheet?.kind === kind ? state.sheet : null)) as Extract<
    SessionSheet,
    { kind: K }
  > | null
  // Remember the last payload (state adjusted while rendering, as React documents for derived state).
  const [last, setLast] = useState(current)
  if (current !== null && current !== last) setLast(current)
  return { open: current !== null, sheet: current ?? last }
}

// --- stopwatch -------------------------------------------------------------------

/** A stopwatch running for one set. Defined by its start, so it survives a reload. */
export interface Stopwatch {
  entryId: string
  setId: string
  startedAt: number
}

const STOPWATCH_KEY = 'workout.stopwatch'

/** The running stopwatch, if it belongs to a set that is still in the workout. */
export function useStopwatch(): Stopwatch | null {
  const [stored] = useUiPref<Stopwatch | null>(STOPWATCH_KEY, null)
  const exists = useActiveWorkout((state) =>
    stored
      ? (state.workout?.exercises.some((e) => e.id === stored.entryId && e.sets.some((s) => s.id === stored.setId)) ?? false)
      : false,
  )
  return stored && exists ? stored : null
}

export function readStopwatch(): Stopwatch | null {
  return (useUiStore.getState().prefs[STOPWATCH_KEY] as Stopwatch | null | undefined) ?? null
}

export function startStopwatch(entryId: string, setId: string): void {
  useUiStore.getState().setPref(STOPWATCH_KEY, { entryId, setId, startedAt: Date.now() } satisfies Stopwatch)
}

export function clearStopwatch(): void {
  if (readStopwatch()) useUiStore.getState().setPref(STOPWATCH_KEY, null)
}

// --- structure baseline and the routine offer ------------------------------------

export interface Baseline {
  workoutId: string
  shape: Shape
}

const BASELINE_KEY = 'workout.baseline'

export function readBaseline(workoutId: string): Baseline | undefined {
  const stored = useUiStore.getState().prefs[BASELINE_KEY] as Baseline | undefined
  return stored && stored.workoutId === workoutId ? stored : undefined
}

export function writeBaseline(baseline: Baseline): void {
  useUiStore.getState().setPref(BASELINE_KEY, baseline)
}

/** What the summary needs to offer a routine update after the session's structure changed. */
export interface RoutineOffer {
  workoutId: string
  routineId: string
  diff: StructureDiff
  /** The exercises to pass to `routinesRepo.updateFromWorkout()`. */
  exercises: WorkoutExercise[]
}

const OFFER_KEY = 'workout.routineOffer'

export function useRoutineOffer(workoutId: string | undefined): [RoutineOffer | null, () => void] {
  const [stored, setStored] = useUiPref<RoutineOffer | null>(OFFER_KEY, null)
  const offer = stored && stored.workoutId === workoutId ? stored : null
  return [offer, () => setStored(null)]
}

export function writeRoutineOffer(offer: RoutineOffer | null): void {
  useUiStore.getState().setPref(OFFER_KEY, offer)
}

/** The workout whose arrival on the summary has already been celebrated. */
export const CELEBRATED_KEY = 'workout.celebrated'
