// @vitest-environment node
//
// Blob storage needs a structured-clone that understands Blob. jsdom's Blob is
// not cloneable by Node, so these tests run in the node environment, where
// fake-indexeddb stores real Blobs just as a browser does.
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/data/db'
import { at } from '@/test/factories'
import { attachmentsRepo, labsRepo, photosRepo, RecordNotFoundError, scansRepo } from './index'

const svg = (label: string): Blob =>
  new Blob([`<svg xmlns="http://www.w3.org/2000/svg"><text>${label}</text></svg>`], { type: 'image/svg+xml' })

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('photosRepo', () => {
  it('stores and returns image data', async () => {
    const photo = await photosRepo.add({ blob: svg('front'), thumb: svg('thumb'), pose: 'front', ts: at(2026, 3, 1, 8), weightKg: 80.4 })
    expect(photo).toMatchObject({ day: '2026-03-01', pose: 'front', weightKg: 80.4 })
    const stored = await photosRepo.get(photo.id)
    expect(stored?.blob).toBeInstanceOf(Blob)
    expect(stored?.blob.type).toBe('image/svg+xml')
    expect(await stored?.blob.text()).toContain('front')
    expect(await stored?.thumb?.text()).toContain('thumb')
  })

  it('defaults the pose and lists newest first, with or without image data', async () => {
    const a = await photosRepo.add({ blob: svg('a'), ts: at(2026, 1, 1) })
    const b = await photosRepo.add({ blob: svg('b'), ts: at(2026, 2, 1), pose: 'back' })
    expect(a.pose).toBe('front')
    expect((await photosRepo.list()).map((p) => p.id)).toEqual([b.id, a.id])
    expect((await photosRepo.list({ to: '2026-01-15' })).map((p) => p.id)).toEqual([a.id])
    const meta = await photosRepo.listMeta()
    expect(meta.map((p) => p.pose)).toEqual(['back', 'front'])
    expect(meta.every((p) => !('blob' in p) && !('thumb' in p))).toBe(true)
  })

  it('updates details without touching the image and removes', async () => {
    const photo = await photosRepo.add({ blob: svg('x'), ts: at(2026, 1, 1) })
    await photosRepo.update(photo.id, { pose: 'side', note: 'morning' })
    const stored = await photosRepo.get(photo.id)
    expect(stored).toMatchObject({ pose: 'side', note: 'morning' })
    expect(await stored?.blob.text()).toContain('x')
    await photosRepo.remove(photo.id)
    expect(await photosRepo.get(photo.id)).toBeUndefined()
    await expect(photosRepo.update('missing', {})).rejects.toBeInstanceOf(RecordNotFoundError)
  })
})

describe('attachmentsRepo', () => {
  it('stores a document next to its owner', async () => {
    const scan = await scansRepo.add({ source: 'evolt', ts: at(2026, 3, 1) })
    const file = new Blob(['%PDF-1.7 synthetic'], { type: 'application/pdf' })
    const attachment = await attachmentsRepo.add('scan', scan.id, file, { name: 'scan.pdf' })
    expect(attachment).toMatchObject({ ownerType: 'scan', ownerId: scan.id, name: 'scan.pdf', mime: 'application/pdf', size: file.size })
    expect((await attachmentsRepo.forOwner('scan', scan.id)).map((a) => a.id)).toEqual([attachment.id])
    expect(await attachmentsRepo.forOwner('labReport', scan.id)).toEqual([])
    expect(await (await attachmentsRepo.get(attachment.id))?.blob.text()).toBe('%PDF-1.7 synthetic')
  })

  it('takes the name and type from the file by default', async () => {
    const attachment = await attachmentsRepo.add('other', 'x', new Blob(['hello'], { type: 'text/plain' }))
    expect(attachment).toMatchObject({ name: 'file', mime: 'text/plain', size: 5 })
    await attachmentsRepo.remove(attachment.id)
    expect(await attachmentsRepo.get(attachment.id)).toBeUndefined()
  })

  it('is removed together with its scan or lab report', async () => {
    const scan = await scansRepo.add({ source: 'dexa', ts: at(2026, 3, 1) })
    const { report } = await labsRepo.createReport({ day: '2026-03-01' })
    const keep = await attachmentsRepo.add('other', scan.id, new Blob(['keep']))
    await attachmentsRepo.add('scan', scan.id, new Blob(['a']))
    await attachmentsRepo.add('labReport', report.id, new Blob(['b']))
    await scansRepo.remove(scan.id)
    await labsRepo.removeReport(report.id)
    expect((await db.attachments.toArray()).map((a) => a.id)).toEqual([keep.id])
  })
})
