import { isValidPosition, nextPosition } from '@/domain/program'
import { db } from '../db'
import { newId } from '../id'
import { buildProgramFromTemplate, getProgramTemplate } from '../library/programs'
import { ensureLibrary, getLibrarySnapshot } from '../library/store'
import type { ActiveProgram, Program, ProgramDay, ProgramWeek, Routine } from '../types'
import { RecordNotFoundError } from './util'

const ACTIVE = 'active'

export type ProgramInput = Pick<Program, 'name' | 'weeks'> &
  Partial<Omit<Program, 'id' | 'name' | 'weeks' | 'createdAt' | 'updatedAt'>>

/** The next session of the running program, resolved. */
export interface ProgramSession {
  active: ActiveProgram
  program: Program
  weekIndex: number
  dayIndex: number
  week: ProgramWeek
  day: ProgramDay
  /** The day's routine; `undefined` if it has been deleted. */
  routine: Routine | undefined
}

/** Programs (multi-week templates) and the one that is currently running. */
export const programsRepo = {
  get(id: string): Promise<Program | undefined> {
    return db.programs.get(id)
  },

  /** All programs, newest first. */
  async list(options: { includeArchived?: boolean } = {}): Promise<Program[]> {
    const rows = await db.programs.toArray()
    return rows
      .filter((p) => options.includeArchived || !p.archived)
      .sort((a, b) => b.createdAt - a.createdAt)
  },

  async create(input: ProgramInput): Promise<Program> {
    const now = Date.now()
    const program: Program = { ...input, id: newId(), createdAt: now, updatedAt: now }
    await db.programs.put(program)
    return program
  },

  /** Patch a program. Throws `RecordNotFoundError` if it does not exist. */
  async update(id: string, patch: Partial<Omit<Program, 'id' | 'createdAt'>>): Promise<Program> {
    return db.transaction('rw', db.programs, db.activeProgram, async () => {
      const current = await db.programs.get(id)
      if (!current) throw new RecordNotFoundError('Program', id)
      const next: Program = { ...current, ...patch, id, updatedAt: Date.now() }
      await db.programs.put(next)
      // Keep the running position valid if weeks or days were removed.
      const active = await db.activeProgram.get(ACTIVE)
      if (active && active.programId === id && !isValidPosition(next, active)) {
        await db.activeProgram.put({ ...active, weekIndex: 0, dayIndex: 0 })
      }
      return next
    })
  },

  /**
   * Delete a program and, unless `keepRoutines` is set, the routines that were
   * created for it. Stops it first if it is running.
   */
  async remove(id: string, options: { keepRoutines?: boolean } = {}): Promise<void> {
    await db.transaction('rw', db.programs, db.activeProgram, db.routines, async () => {
      const active = await db.activeProgram.get(ACTIVE)
      if (active?.programId === id) await db.activeProgram.delete(ACTIVE)
      const routines = await db.routines.where('programId').equals(id).toArray()
      if (options.keepRoutines) {
        await db.routines.bulkPut(
          routines.map((r) => {
            const { programId: _programId, ...rest } = r
            return rest
          }),
        )
      } else {
        await db.routines.bulkDelete(routines.map((r) => r.id))
      }
      await db.programs.delete(id)
    })
  },

  /** The running program's state, or `undefined` when none is running. */
  getActive(): Promise<ActiveProgram | undefined> {
    return db.activeProgram.get(ACTIVE)
  },

  /** Start a program from its first day, replacing any program already running. */
  async start(programId: string): Promise<ActiveProgram> {
    return db.transaction('rw', db.programs, db.activeProgram, async () => {
      const program = await db.programs.get(programId)
      if (!program) throw new RecordNotFoundError('Program', programId)
      const active: ActiveProgram = {
        id: 'active',
        programId,
        startedAt: Date.now(),
        weekIndex: 0,
        dayIndex: 0,
        cycle: 0,
        completed: [],
      }
      await db.activeProgram.put(active)
      return active
    })
  },

  /** Stop the running program. Its history of completed sessions is dropped; the workouts stay. */
  async stop(): Promise<void> {
    await db.activeProgram.delete(ACTIVE)
  },

  /** Jump to a specific week and day of the running program. */
  async setPosition(weekIndex: number, dayIndex: number): Promise<ActiveProgram | undefined> {
    return db.transaction('rw', db.programs, db.activeProgram, async () => {
      const active = await db.activeProgram.get(ACTIVE)
      if (!active) return undefined
      const program = await db.programs.get(active.programId)
      if (!program || !isValidPosition(program, { weekIndex, dayIndex })) return active
      const next: ActiveProgram = { ...active, weekIndex, dayIndex }
      await db.activeProgram.put(next)
      return next
    })
  },

  /**
   * Move on to the next session. With a `workoutId` the current session is
   * recorded as completed by that workout; without one it is skipped.
   * `workoutsRepo.saveFinished()` calls this for workouts started from the
   * program, so screens normally only call it to skip a day.
   */
  async advance(workoutId?: string, ts = Date.now()): Promise<ActiveProgram | undefined> {
    return db.transaction('rw', db.programs, db.activeProgram, async () => {
      const active = await db.activeProgram.get(ACTIVE)
      if (!active) return undefined
      const program = await db.programs.get(active.programId)
      if (!program) return active
      const { weekIndex, dayIndex, wrapped } = nextPosition(program, active)
      const next: ActiveProgram = {
        ...active,
        weekIndex,
        dayIndex,
        cycle: active.cycle + (wrapped ? 1 : 0),
        completed: workoutId
          ? [...active.completed, { weekIndex: active.weekIndex, dayIndex: active.dayIndex, workoutId, ts }]
          : active.completed,
      }
      await db.activeProgram.put(next)
      return next
    })
  },

  /** The next session of the running program with its week, day and routine. `undefined` when none is running. */
  async next(): Promise<ProgramSession | undefined> {
    const active = await db.activeProgram.get(ACTIVE)
    if (!active) return undefined
    const program = await db.programs.get(active.programId)
    const week = program?.weeks[active.weekIndex]
    const day = week?.days[active.dayIndex]
    if (!program || !week || !day) return undefined
    const routine = await db.routines.get(day.routineId)
    return { active, program, weekIndex: active.weekIndex, dayIndex: active.dayIndex, week, day, routine }
  },

  /**
   * Create a program and its routines from a built-in template
   * (`PROGRAM_TEMPLATES` in `@/data/library/programs`). Exercises the library
   * does not have are left out. Returns the new program; it is not started.
   */
  async installTemplate(templateId: string): Promise<Program> {
    const template = getProgramTemplate(templateId)
    if (!template) throw new RecordNotFoundError('Program template', templateId)
    await ensureLibrary()
    const { program, routines } = buildProgramFromTemplate(template, getLibrarySnapshot().byId, newId, Date.now())
    await db.transaction('rw', db.programs, db.routines, async () => {
      await db.routines.bulkPut(routines)
      await db.programs.put(program)
    })
    return program
  },
}
