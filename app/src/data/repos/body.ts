import { toDay } from '@/domain/dates'
import { db } from '../db'
import { newId } from '../id'
import type {
  Attachment,
  AttachmentOwner,
  BodyEntry,
  BodyScan,
  Day,
  DayRange,
  Measurements,
  ProgressPhoto,
  ProgressPhotoMeta,
  Ts,
} from '../types'
import { inDayRange, RecordNotFoundError } from './util'

export type BodyEntryInput = Partial<Omit<BodyEntry, 'id' | 'createdAt' | 'updatedAt'>>

function hasContent(entry: Pick<BodyEntry, 'weightKg' | 'bodyFatPct' | 'measurementsCm' | 'note'>): boolean {
  return (
    entry.weightKg !== undefined ||
    entry.bodyFatPct !== undefined ||
    Boolean(entry.note) ||
    Object.values(entry.measurementsCm ?? {}).some((v) => v !== undefined)
  )
}

/** Body weight, body-fat % and tape measurements. */
export const bodyRepo = {
  get(id: string): Promise<BodyEntry | undefined> {
    return db.bodyEntries.get(id)
  },

  /** Entries in a day range, oldest first. */
  list(range: DayRange = {}): Promise<BodyEntry[]> {
    return inDayRange(db.bodyEntries, range).sortBy('ts')
  },

  /** Add a new entry. `ts` defaults to now and `day` to the day of `ts`. */
  async add(input: BodyEntryInput): Promise<BodyEntry> {
    const now = Date.now()
    const ts = input.ts ?? now
    const entry: BodyEntry = { ...input, id: newId(), ts, day: input.day ?? toDay(ts), createdAt: now, updatedAt: now }
    await db.bodyEntries.put(entry)
    return entry
  },

  /** Patch an entry. Throws `RecordNotFoundError` if it does not exist. */
  async update(id: string, patch: BodyEntryInput): Promise<BodyEntry> {
    return db.transaction('rw', db.bodyEntries, async () => {
      const current = await db.bodyEntries.get(id)
      if (!current) throw new RecordNotFoundError('Body entry', id)
      const next: BodyEntry = { ...current, ...patch, id, updatedAt: Date.now() }
      await db.bodyEntries.put(next)
      return next
    })
  },

  async remove(id: string): Promise<void> {
    await db.bodyEntries.delete(id)
  },

  /**
   * Log the body weight for a day (default today). A day has one weight: if an
   * entry for that day already has one it is updated, otherwise a new entry
   * is added.
   */
  async logWeight(weightKg: number, options: { day?: Day; ts?: Ts } = {}): Promise<BodyEntry> {
    const ts = options.ts ?? Date.now()
    const day = options.day ?? toDay(ts)
    return db.transaction('rw', db.bodyEntries, async () => {
      const sameDay = await db.bodyEntries.where('day').equals(day).sortBy('ts')
      const existing = sameDay.reverse().find((e) => e.weightKg !== undefined)
      if (existing) return bodyRepo.update(existing.id, { weightKg })
      return bodyRepo.add({ day, ts, weightKg })
    })
  },

  /**
   * Log tape measurements for a day (default today). Sites are merged into
   * that day's measurement entry if there is one; a site set to `undefined`
   * is removed.
   */
  async logMeasurements(measurementsCm: Measurements, options: { day?: Day; ts?: Ts } = {}): Promise<BodyEntry> {
    const ts = options.ts ?? Date.now()
    const day = options.day ?? toDay(ts)
    return db.transaction('rw', db.bodyEntries, async () => {
      const sameDay = await db.bodyEntries.where('day').equals(day).sortBy('ts')
      const existing = sameDay.reverse().find((e) => e.measurementsCm !== undefined)
      const merged: Measurements = { ...existing?.measurementsCm, ...measurementsCm }
      for (const key of Object.keys(merged) as (keyof Measurements)[]) {
        if (merged[key] === undefined) delete merged[key]
      }
      if (existing) return bodyRepo.update(existing.id, { measurementsCm: merged })
      return bodyRepo.add({ day, ts, measurementsCm: merged })
    })
  },

  /** Remove the weight from an entry; the entry itself goes too if nothing else is left on it. */
  async clearWeight(id: string): Promise<void> {
    await db.transaction('rw', db.bodyEntries, async () => {
      const current = await db.bodyEntries.get(id)
      if (!current) return
      const { weightKg: _weightKg, ...rest } = current
      if (hasContent(rest)) await db.bodyEntries.put({ ...rest, updatedAt: Date.now() })
      else await db.bodyEntries.delete(id)
    })
  },

  /** The most recent entry of any kind. */
  async latest(): Promise<BodyEntry | undefined> {
    return db.bodyEntries.orderBy('ts').last()
  },

  /** The latest logged body weight on or before a day (default: ever), kg. */
  async latestWeight(onOrBefore?: Day): Promise<number | undefined> {
    const entries = await inDayRange(db.bodyEntries, onOrBefore ? { to: onOrBefore } : {}).sortBy('ts')
    return entries.reverse().find((e) => e.weightKg !== undefined)?.weightKg
  },
}

export type BodyScanInput = Pick<BodyScan, 'source'> &
  Partial<Omit<BodyScan, 'id' | 'source' | 'createdAt' | 'updatedAt'>>

/** Body-composition scans. */
export const scansRepo = {
  get(id: string): Promise<BodyScan | undefined> {
    return db.scans.get(id)
  },

  /** Scans in a day range, newest first. */
  async list(range: DayRange = {}): Promise<BodyScan[]> {
    return (await inDayRange(db.scans, range).sortBy('ts')).reverse()
  },

  /** The most recent scan. */
  latest(): Promise<BodyScan | undefined> {
    return db.scans.orderBy('ts').last()
  },

  /**
   * Add a scan. `ts` defaults to now and `day` to the day of `ts`.
   *
   * A scan is also a weigh-in: when it carries a weight and its day has none
   * yet, that weight is recorded for the day, so the weight trend, the latest
   * weight and everything worked out from them know about it. A weight already
   * logged that day is left alone.
   */
  async add(input: BodyScanInput): Promise<BodyScan> {
    const now = Date.now()
    const ts = input.ts ?? now
    const scan: BodyScan = { ...input, id: newId(), ts, day: input.day ?? toDay(ts), createdAt: now, updatedAt: now }
    await db.scans.put(scan)
    if (scan.weightKg !== undefined && scan.weightKg > 0) {
      const sameDay = await db.bodyEntries.where('day').equals(scan.day).toArray()
      if (!sameDay.some((entry) => entry.weightKg !== undefined)) await bodyRepo.logWeight(scan.weightKg, { day: scan.day, ts: scan.ts })
    }
    return scan
  },

  /** Patch a scan. Throws `RecordNotFoundError` if it does not exist. */
  async update(id: string, patch: Partial<Omit<BodyScan, 'id' | 'createdAt'>>): Promise<BodyScan> {
    return db.transaction('rw', db.scans, async () => {
      const current = await db.scans.get(id)
      if (!current) throw new RecordNotFoundError('Scan', id)
      const next: BodyScan = { ...current, ...patch, id, updatedAt: Date.now() }
      await db.scans.put(next)
      return next
    })
  },

  /** Delete a scan and its stored original report, if any. */
  async remove(id: string): Promise<void> {
    await db.transaction('rw', db.scans, db.attachments, async () => {
      await db.attachments.where('[ownerType+ownerId]').equals(['scan', id]).delete()
      await db.scans.delete(id)
    })
  },
}

export type ProgressPhotoInput = Pick<ProgressPhoto, 'blob'> &
  Partial<Omit<ProgressPhoto, 'id' | 'blob' | 'createdAt'>>

function withoutImages(photo: ProgressPhoto): ProgressPhotoMeta {
  const { blob: _blob, thumb: _thumb, ...meta } = photo
  return meta
}

/** Progress photos, stored as Blobs on the device. */
export const photosRepo = {
  /** One photo with its image data. */
  get(id: string): Promise<ProgressPhoto | undefined> {
    return db.photos.get(id)
  },

  /** Photos in a day range with their image data, newest first. */
  async list(range: DayRange = {}): Promise<ProgressPhoto[]> {
    return (await inDayRange(db.photos, range).sortBy('ts')).reverse()
  },

  /** Photos without image data, newest first. For counts and timelines. */
  async listMeta(range: DayRange = {}): Promise<ProgressPhotoMeta[]> {
    return (await photosRepo.list(range)).map(withoutImages)
  },

  /** Add a photo. `pose` defaults to `front`, `ts` to now. */
  async add(input: ProgressPhotoInput): Promise<ProgressPhoto> {
    const now = Date.now()
    const ts = input.ts ?? now
    const photo: ProgressPhoto = {
      pose: 'front',
      ...input,
      id: newId(),
      ts,
      day: input.day ?? toDay(ts),
      createdAt: now,
    }
    await db.photos.put(photo)
    return photo
  },

  /** Change a photo's details (not its image). */
  async update(id: string, patch: Partial<Omit<ProgressPhoto, 'id' | 'blob' | 'createdAt'>>): Promise<void> {
    await db.transaction('rw', db.photos, async () => {
      const current = await db.photos.get(id)
      if (!current) throw new RecordNotFoundError('Photo', id)
      await db.photos.put({ ...current, ...patch, id })
    })
  },

  async remove(id: string): Promise<void> {
    await db.photos.delete(id)
  },
}

/** Original documents kept next to the record parsed from them. */
export const attachmentsRepo = {
  get(id: string): Promise<Attachment | undefined> {
    return db.attachments.get(id)
  },

  /** Attachments of one scan or lab report. */
  forOwner(ownerType: AttachmentOwner, ownerId: string): Promise<Attachment[]> {
    return db.attachments.where('[ownerType+ownerId]').equals([ownerType, ownerId]).toArray()
  },

  /** Store a file. Name, type and size default to the file's own. */
  async add(
    ownerType: AttachmentOwner,
    ownerId: string,
    file: Blob,
    details: { name?: string; mime?: string } = {},
  ): Promise<Attachment> {
    const attachment: Attachment = {
      id: newId(),
      ownerType,
      ownerId,
      name: details.name ?? (file as Partial<File>).name ?? 'file',
      mime: details.mime ?? file.type ?? 'application/octet-stream',
      size: file.size,
      blob: file,
      createdAt: Date.now(),
    }
    await db.attachments.put(attachment)
    return attachment
  },

  async remove(id: string): Promise<void> {
    await db.attachments.delete(id)
  },
}
