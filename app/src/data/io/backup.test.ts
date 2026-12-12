// @vitest-environment node
//
// Backups carry Blobs (photos, documents), which need the node environment to
// be stored by fake-indexeddb.
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { DATA_TABLES, db } from '@/data/db'
import { STAPLE_EXERCISES } from '@/data/library/staples'
import { __setBuiltInForTests } from '@/data/library/store'
import {
  attachmentsRepo,
  bodyRepo,
  checkinsRepo,
  exercisesRepo,
  foodsRepo,
  labsRepo,
  metaRepo,
  META_KEYS,
  nutritionRepo,
  photosRepo,
  recordsRepo,
  routinesRepo,
  scansRepo,
  settingsRepo,
  workoutsRepo,
} from '@/data/repos'
import { at, makeRoutineExercise, makeWorkoutExercise, resetFactoryIds } from '@/test/factories'
import {
  BACKUP_VERSION,
  backupFileName,
  blobToDataUrl,
  dataUrlToBlob,
  exportBackup,
  exportBackupBlob,
  parseBackup,
  restoreBackup,
  serializeBackup,
  summarizeBackup,
  type BackupFile,
} from './index'
import { TABLE_SCHEMAS } from './schemas'

const clear = async (): Promise<void> => {
  await Promise.all(db.tables.map((table) => table.clear()))
}

beforeEach(async () => {
  resetFactoryIds()
  await clear()
  __setBuiltInForTests(STAPLE_EXERCISES)
})
afterAll(() => __setBuiltInForTests())

/** A little of everything. */
async function populate(): Promise<void> {
  await settingsRepo.update({ units: { weight: 'lb' }, profile: { sex: 'female', birthYear: 1991 } })
  const custom = await exercisesRepo.createCustom({ name: 'Sled Push', equipment: 'other', primary: ['quads'] })
  await exercisesRepo.setFavorite('plank', true)
  await routinesRepo.create({ name: 'Upper', exercises: [makeRoutineExercise('barbell-bench-press'), makeRoutineExercise(custom.id)] })
  for (const [day, kg] of [[2, 100], [4, 102.5]] as const) {
    await workoutsRepo.saveFinished({
      name: 'Upper',
      startedAt: at(2026, 3, day, 18),
      endedAt: at(2026, 3, day, 19),
      exercises: [makeWorkoutExercise('barbell-bench-press', [[kg, 5]]), makeWorkoutExercise(custom.id, [[60, 10]])],
    })
  }
  await bodyRepo.logWeight(64.2, { day: '2026-03-01' })
  const scan = await scansRepo.add({ source: 'dexa', ts: at(2026, 3, 1), weightKg: 64.2, dexa: { tScore: 1.1, regions: [{ region: 'Total', fatPct: 24 }] } })
  await attachmentsRepo.add('scan', scan.id, new Blob(['%PDF synthetic'], { type: 'application/pdf' }), { name: 'scan.pdf' })
  await photosRepo.add({ blob: new Blob(['<svg/>'], { type: 'image/svg+xml' }), thumb: new Blob(['t'], { type: 'image/png' }), ts: at(2026, 3, 1) })
  await labsRepo.createReport({ day: '2026-02-20' }, [{ markerId: 'ferritin', value: 41, unit: 'µg/L', refLow: 15, refHigh: 150 }])
  await foodsRepo.ensureStarter()
  const food = (await foodsRepo.get('food-skyr'))!
  await nutritionRepo.logFood({ food, amountG: 170, meal: 'breakfast', day: '2026-03-02' })
  await nutritionRepo.setTargets({ kcal: 2100, proteinG: 140, carbsG: 230, fatG: 65, effectiveFrom: '2026-01-01' })
  await nutritionRepo.addWater(500, { day: '2026-03-02' })
  const supplement = await nutritionRepo.createSupplement({ name: 'Iron' })
  await nutritionRepo.setSupplementTaken(supplement.id, true, '2026-03-02')
  await checkinsRepo.save({ sleepHours: 7.5, mood: 4 }, '2026-03-02')
}

describe('data URLs', () => {
  it('round-trips binary and text blobs', async () => {
    const bytes = new Uint8Array(70_000).map((_, i) => i % 251)
    const blob = new Blob([bytes], { type: 'image/png' })
    const url = await blobToDataUrl(blob)
    expect(url.startsWith('data:image/png;base64,')).toBe(true)
    const back = dataUrlToBlob(url)
    expect(back.type).toBe('image/png')
    expect(new Uint8Array(await back.arrayBuffer())).toEqual(bytes)
    expect(await blobToDataUrl(new Blob(['x']))).toBe('data:application/octet-stream;base64,eA==')
  })

  it('reads plain and parameterised data URLs', async () => {
    expect(await dataUrlToBlob('data:text/plain,hello%20there').text()).toBe('hello there')
    const svg = dataUrlToBlob('data:image/svg+xml;charset=utf-8;base64,PHN2Zy8+')
    expect(svg.type).toBe('image/svg+xml;charset=utf-8')
    expect(await svg.text()).toBe('<svg/>')
    expect(dataUrlToBlob('data:;base64,eA==').type).toBe('application/octet-stream')
    expect(() => dataUrlToBlob('not a url')).toThrow('Not a data URL')
  })
})

describe('export', () => {
  it('writes every table into a versioned envelope', async () => {
    await populate()
    const backup = await exportBackup()
    expect(backup).toMatchObject({ app: 'soma', version: BACKUP_VERSION })
    expect(backup.exportedAt).toBeGreaterThan(0)
    expect(Object.keys(backup.data).sort()).toEqual([...DATA_TABLES].sort())
    expect(backup.data.workouts).toHaveLength(2)
    expect(backup.data.settings[0]?.units.weight).toBe('lb')
    expect(backup.data.photos[0]?.blob).toBe('data:image/svg+xml;base64,PHN2Zy8+')
    expect(backup.data.photos[0]?.thumb).toBe('data:image/png;base64,dA==')
    expect(backup.data.attachments[0]).toMatchObject({ name: 'scan.pdf', mime: 'application/pdf' })
    expect(backup.data.attachments[0]?.blob.startsWith('data:application/pdf;base64,')).toBe(true)
    // The whole thing is plain JSON.
    expect(JSON.parse(serializeBackup(backup))).toEqual(JSON.parse(JSON.stringify(backup)))
  })

  it('can leave photos and documents out', async () => {
    await populate()
    const backup = await exportBackup({ includePhotos: false, includeAttachments: false })
    expect(backup.data.photos).toEqual([])
    expect(backup.data.attachments).toEqual([])
    expect(backup.data.scans).toHaveLength(1)
  })

  it('summarises, names the file and records the time of the backup', async () => {
    await populate()
    const backup = await exportBackup()
    const summary = summarizeBackup(backup)
    expect(summary.counts.workouts).toBe(2)
    expect(summary.counts.checkins).toBe(1)
    expect(summary.total).toBe(Object.values(summary.counts).reduce((a, b) => a + b, 0))
    expect(backupFileName(at(2026, 12, 12))).toBe('soma-backup-2026-12-12.json')
    const blob = await exportBackupBlob()
    expect(blob.type).toBe('application/json')
    expect(JSON.parse(await blob.text()).app).toBe('soma')
    expect(await metaRepo.get(META_KEYS.lastBackupAt)).toBeGreaterThan(0)
  })

  it('exports an empty database', async () => {
    const backup = await exportBackup()
    expect(summarizeBackup(backup).total).toBe(0)
    const parsed = parseBackup(serializeBackup(backup))
    expect(parsed.ok).toBe(true)
  })
})

describe('parseBackup', () => {
  it('accepts its own output, as text or as an object', async () => {
    await populate()
    const backup = await exportBackup()
    const fromText = parseBackup(serializeBackup(backup))
    const fromObject = parseBackup(backup)
    expect(fromText.ok && fromObject.ok).toBe(true)
    if (!fromText.ok) return
    expect(fromText.skipped).toEqual([])
    expect(fromText.summary.counts).toEqual(summarizeBackup(backup).counts)
    expect(fromText.backup.data).toEqual(JSON.parse(JSON.stringify(backup.data)))
  })

  it('has a schema for every table', () => {
    expect(Object.keys(TABLE_SCHEMAS).sort()).toEqual([...DATA_TABLES].sort())
  })

  it('rejects text that is not JSON and files that are not backups', () => {
    expect(parseBackup('{not json')).toEqual({ ok: false, error: 'This file is not valid JSON.', issues: [] })
    const wrongApp = parseBackup({ app: 'other', version: 1, exportedAt: 1, data: {} })
    expect(wrongApp).toMatchObject({ ok: false, error: 'This is not a SOMA backup file.' })
    expect(parseBackup([1, 2, 3]).ok).toBe(false)
    expect(parseBackup(null).ok).toBe(false)
    const noData = parseBackup({ app: 'soma', version: 1, exportedAt: 1 })
    expect(noData.ok).toBe(false)
    if (!noData.ok) expect(noData.issues[0]).toContain('data')
  })

  it('refuses a backup from a newer version', () => {
    const result = parseBackup({ app: 'soma', version: BACKUP_VERSION + 1, exportedAt: 1, data: {} })
    expect(result).toMatchObject({ ok: false })
    if (!result.ok) expect(result.error).toContain('newer version')
  })

  it('treats missing tables as empty and ignores unknown ones', () => {
    const result = parseBackup({ app: 'soma', version: 1, exportedAt: 5, data: { goals: [], somethingElse: [{ a: 1 }] } })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.summary.total).toBe(0)
    expect(Object.keys(result.backup.data).sort()).toEqual([...DATA_TABLES].sort())
    expect(result.backup.exportedAt).toBe(5)
  })

  it('reports invalid rows with their position and refuses the file', async () => {
    await populate()
    const backup = JSON.parse(serializeBackup(await exportBackup())) as BackupFile
    ;(backup.data.workouts[0] as unknown as Record<string, unknown>).startedAt = 'yesterday'
    ;(backup.data.checkins[0] as unknown as Record<string, unknown>).mood = 9
    ;(backup.data.bodyEntries[0] as unknown as Record<string, unknown>).day = '02/03/2026'
    const result = parseBackup(backup)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toContain('nothing was restored')
    expect(result.issues.some((i) => i.startsWith('workouts[0].startedAt'))).toBe(true)
    expect(result.issues.some((i) => i.startsWith('checkins[0].mood'))).toBe(true)
    expect(result.issues.some((i) => i.startsWith('bodyEntries[0].day'))).toBe(true)
  })

  it('can drop invalid rows instead', async () => {
    await populate()
    const backup = JSON.parse(serializeBackup(await exportBackup())) as BackupFile
    ;(backup.data.workouts[0] as unknown as Record<string, unknown>).startedAt = 'yesterday'
    const result = parseBackup(backup, { skipInvalid: true })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.backup.data.workouts).toHaveLength(1)
    expect(result.skipped).toHaveLength(1)
    expect(result.skipped[0]).toContain('workouts[0]')
  })

  it('keeps fields the schemas do not know about', async () => {
    await populate()
    const backup = JSON.parse(serializeBackup(await exportBackup())) as BackupFile
    ;(backup.data.routines[0] as unknown as Record<string, unknown>).futureField = { nested: [1, 2] }
    ;(backup.data.workouts[0]!.exercises[0]!.sets[0] as unknown as Record<string, unknown>).tempo = '3-1-1'
    const result = parseBackup(backup)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect((result.backup.data.routines[0] as unknown as Record<string, unknown>).futureField).toEqual({ nested: [1, 2] })
    expect((result.backup.data.workouts[0]!.exercises[0]!.sets[0] as unknown as Record<string, unknown>).tempo).toBe('3-1-1')
  })

  it('caps the number of reported issues', () => {
    const rows = Array.from({ length: 200 }, (_, i) => ({ id: `w${i}` }))
    const result = parseBackup({ app: 'soma', version: 1, exportedAt: 1, data: { waterEntries: rows } })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.issues).toHaveLength(50)
  })
})

describe('restoreBackup', () => {
  it('replaces everything and rebuilds derived data', async () => {
    await populate()
    const backup = await exportBackup()
    const parsed = parseBackup(serializeBackup(backup))
    if (!parsed.ok) throw new Error(parsed.error)

    // Change the database so there is something to replace.
    await clear()
    await routinesRepo.create({ name: 'Should disappear' })
    await metaRepo.set('scratch', 1)

    const summary = await restoreBackup(parsed.backup)
    expect(summary.counts.workouts).toBe(2)
    expect((await routinesRepo.list()).map((r) => r.name)).toEqual(['Upper'])
    expect(await metaRepo.get('scratch')).toBeUndefined()
    expect((await settingsRepo.get()).units.weight).toBe('lb')
    expect((await settingsRepo.get()).profile).toMatchObject({ sex: 'female', birthYear: 1991 })

    const after = await exportBackup()
    expect(after.data).toEqual(backup.data)

    // Blobs are Blobs again.
    const photo = (await photosRepo.list())[0]!
    expect(photo.blob).toBeInstanceOf(Blob)
    expect(await photo.blob.text()).toBe('<svg/>')
    expect(await photo.thumb?.text()).toBe('t')
    const scan = (await scansRepo.list())[0]!
    expect(await (await attachmentsRepo.forOwner('scan', scan.id))[0]?.blob.text()).toBe('%PDF synthetic')

    // Records and usage are consistent with the workouts.
    expect((await recordsRepo.bests('barbell-bench-press')).weight?.value).toBe(102.5)
    expect((await exercisesRepo.getMeta('barbell-bench-press'))?.useCount).toBe(2)
    expect((await exercisesRepo.getMeta('plank'))?.favorite).toBe(true)
    // The user's food list is restored as it was: starter foods are not re-added.
    expect(await metaRepo.get(META_KEYS.starterFoods)).toBeGreaterThan(0)
    expect(await metaRepo.get(META_KEYS.lastImportAt)).toBeGreaterThan(0)
  })

  it('rebuilds records even when the backup has none', async () => {
    await populate()
    const backup = await exportBackup()
    backup.data.records = []
    backup.data.exerciseMeta = []
    for (const workout of backup.data.workouts) for (const e of workout.exercises) for (const s of e.sets) delete s.prs
    await clear()
    await restoreBackup(backup)
    expect((await recordsRepo.bests('barbell-bench-press')).weight?.value).toBe(102.5)
    expect((await workoutsRepo.list())[0]!.exercises[0]!.sets[0]!.prs).toEqual(['weight', 'e1rm', 'volume'])
  })

  it('merges into existing data when asked', async () => {
    await populate()
    const backup = await exportBackup()
    await clear()
    const mine = await routinesRepo.create({ name: 'Mine' })
    await workoutsRepo.saveFinished({
      name: 'Later',
      startedAt: at(2026, 5, 1, 18),
      endedAt: at(2026, 5, 1, 19),
      exercises: [makeWorkoutExercise('barbell-bench-press', [[110, 5]])],
    })
    await restoreBackup(backup, { mode: 'merge' })
    expect((await routinesRepo.list()).map((r) => r.name).sort()).toEqual(['Mine', 'Upper'])
    expect(await routinesRepo.get(mine.id)).toBeDefined()
    expect(await workoutsRepo.count()).toBe(3)
    // Records span both sets of workouts.
    expect((await recordsRepo.bests('barbell-bench-press')).weight?.value).toBe(110)
    // Restoring the same backup again changes nothing.
    await restoreBackup(backup, { mode: 'merge' })
    expect(await workoutsRepo.count()).toBe(3)
  })

  it('restores an empty backup to an empty database', async () => {
    await populate()
    await restoreBackup({ app: 'soma', version: 1, exportedAt: 1, data: Object.fromEntries(DATA_TABLES.map((t) => [t, []])) as unknown as BackupFile['data'] })
    for (const name of DATA_TABLES) expect(await db.table(name).count(), name).toBe(0)
    expect(await metaRepo.get(META_KEYS.starterFoods)).toBeUndefined()
  })
})
