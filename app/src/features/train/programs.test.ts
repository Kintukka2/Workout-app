import { beforeEach, describe, expect, it } from 'vitest'
import { getProgramTemplate, PROGRAM_TEMPLATES } from '@/data/library/programs'
import { foldersRepo, programsRepo, routinesRepo } from '@/data/repos'
import { resetDb } from '@/test/db'
import { addProgram, findAdded, programSuits, removeProgram, viewOfProgram, viewOfTemplate, weekNote } from './programs'

const fmt = {
  weight: (kg: number) => `${kg} kg`,
  duration: (sec: number) => `${sec}s`,
  distance: (m: number) => `${m} m`,
}

beforeEach(async () => {
  await resetDb()
})

describe('viewOfTemplate', () => {
  it('lays out every week of the template, marking the lighter ones', () => {
    const template = getProgramTemplate('upper-lower-4')
    if (!template) throw new Error('template missing')
    const view = viewOfTemplate(template)
    expect(view.weeks).toHaveLength(8)
    expect(view.sessions).toBe(32)
    expect(view.daysPerWeek).toBe(4)
    expect(view.weeks[0]).toMatchObject({ deload: false, intensity: 1, setDelta: 0 })
    expect(view.weeks[3]).toMatchObject({ name: 'Deload', deload: true, intensity: 0.9, setDelta: -1 })
    expect(view.weeks[0]?.days.map((day) => day.name)).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B'])
    expect(view.routines.map((routine) => routine.name)).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B'])
    expect(view.routines[0]?.exercises[0]).toEqual({ exerciseId: 'barbell-bench-press', text: '4 × 6–8', warmups: 2 })
  })

  it('cycles through the schedule patterns week by week', () => {
    const template = getProgramTemplate('strength-5x5')
    if (!template) throw new Error('template missing')
    const view = viewOfTemplate(template)
    expect(view.weeks[0]?.days.map((day) => day.key)).toEqual(['a', 'b', 'a'])
    expect(view.weeks[1]?.days.map((day) => day.key)).toEqual(['b', 'a', 'b'])
    expect(view.weeks[2]?.days.map((day) => day.key)).toEqual(['a', 'b', 'a'])
    expect(view.routines[0]?.exercises[0]?.text).toBe('5 × 5')
  })

  it('reads timed exercises in seconds when it knows the exercise, and as a set count when it does not', () => {
    const template = getProgramTemplate('full-body-3')
    if (!template) throw new Error('template missing')
    const plankOf = (view: ReturnType<typeof viewOfTemplate>) => view.routines[0]?.exercises.find((item) => item.exerciseId === 'plank')
    expect(plankOf(viewOfTemplate(template))?.text).toBe('3 sets')
    const index = new Map([['plank', { tracking: 'duration' as const }]])
    expect(plankOf(viewOfTemplate(template, index, fmt))?.text).toBe('3 × 45s')
  })

  it('has a note on who every built-in program suits', () => {
    for (const template of PROGRAM_TEMPLATES) {
      expect(programSuits(viewOfTemplate(template), template.id).length).toBeGreaterThan(40)
    }
    expect(programSuits({ level: 'advanced', daysPerWeek: 5 }, undefined)).toBe('Advanced lifters who can train 5 days a week.')
    expect(programSuits({ daysPerWeek: 1 }, 'unknown')).toBe('Lifters who can train 1 day a week.')
  })
})

describe('weekNote', () => {
  it('says what a lighter or heavier week changes', () => {
    expect(weekNote({ intensity: 0.9, setDelta: -1 })).toBe('Weights at 90%, 1 set fewer per exercise')
    expect(weekNote({ intensity: 1, setDelta: 2 })).toBe('2 sets more per exercise')
    expect(weekNote({ intensity: 1.05, setDelta: 0 })).toBe('Weights at 105%')
    expect(weekNote({ intensity: 1, setDelta: 0 })).toBeUndefined()
  })
})

describe('adding and removing a program', () => {
  it('creates the program, gathers its routines in a folder and starts it', async () => {
    const program = await addProgram('upper-lower-4')

    const active = await programsRepo.getActive()
    expect(active).toMatchObject({ programId: program.id, weekIndex: 0, dayIndex: 0 })

    const folders = await foldersRepo.list()
    expect(folders.map((folder) => folder.name)).toEqual(['Upper / Lower'])

    const routines = await routinesRepo.list()
    expect(routines.map((routine) => routine.name)).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B'])
    expect(routines.every((routine) => routine.folderId === folders[0]?.id && routine.programId === program.id)).toBe(true)

    // The stored program reads back as the same schedule the template showed.
    const view = viewOfProgram(program, routines)
    expect(view.sessions).toBe(32)
    expect(view.weeks[3]).toMatchObject({ deload: true, intensity: 0.9, setDelta: -1 })
    expect(view.routines[0]).toMatchObject({ name: 'Upper A', routineId: routines[0]?.id })
    expect(view.routines[0]?.exercises[0]).toEqual({ exerciseId: 'barbell-bench-press', text: '4 × 6–8', warmups: 2 })
    // With the library at hand, a stored routine reads the same way the routine screen writes it.
    const hanging = routines[1]?.exercises.at(-1)
    const index = new Map([[hanging?.exerciseId ?? '', { tracking: 'bodyweight_reps' as const }]])
    expect(viewOfProgram(program, routines, index, fmt).routines[1]?.exercises.at(-1)?.text).toBe('3 × 8–15')
    expect(findAdded([program], 'upper-lower-4')).toBe(program)
    expect(findAdded([program], 'full-body-3')).toBeUndefined()
  })

  it('names a second folder apart when one of that name exists', async () => {
    await addProgram('full-body-3')
    await addProgram('full-body-3')
    expect((await foldersRepo.list()).map((folder) => folder.name)).toEqual(['Full Body', 'Full Body 2'])
  })

  it('removes the program with its routines and their folder', async () => {
    const program = await addProgram('full-body-3')
    const mine = await routinesRepo.create({ name: 'Mine' })
    await removeProgram(program)
    expect(await programsRepo.get(program.id)).toBeUndefined()
    expect(await programsRepo.getActive()).toBeUndefined()
    expect((await routinesRepo.list()).map((routine) => routine.id)).toEqual([mine.id])
    expect(await foldersRepo.list()).toEqual([])
  })

  it('keeps a folder that holds other routines too', async () => {
    const program = await addProgram('full-body-3')
    const folder = (await foldersRepo.list())[0]
    const mine = await routinesRepo.create({ name: 'Mine', folderId: folder?.id ?? null })
    await removeProgram(program)
    expect((await foldersRepo.list()).map((item) => item.id)).toEqual([folder?.id])
    expect((await routinesRepo.list()).map((routine) => routine.id)).toEqual([mine.id])
  })

  it('can keep the routines as ordinary ones', async () => {
    const program = await addProgram('full-body-3')
    await removeProgram(program, { keepRoutines: true })
    const routines = await routinesRepo.list()
    expect(routines).toHaveLength(3)
    expect(routines.every((routine) => routine.programId === undefined)).toBe(true)
    expect(await foldersRepo.list()).toHaveLength(1)
    // A routine that was deleted shows as such in the program view.
    expect(viewOfProgram(program, []).routines[0]).toMatchObject({ name: 'Full Body A', exercises: [] })
  })
})
