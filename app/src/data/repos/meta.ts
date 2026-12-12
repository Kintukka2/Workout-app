import { db } from '../db'

/** Free-form bookkeeping values (last backup time, one-time setup markers). Not part of backups. */
export const metaRepo = {
  async get<T>(key: string): Promise<T | undefined> {
    return (await db.meta.get(key))?.value as T | undefined
  },

  async set(key: string, value: unknown): Promise<void> {
    await db.meta.put({ key, value })
  },

  async remove(key: string): Promise<void> {
    await db.meta.delete(key)
  },
}

/** Keys used by the data layer itself. */
export const META_KEYS = {
  starterFoods: 'starterFoodsInstalled',
  demoSeededAt: 'demoSeededAt',
  lastBackupAt: 'lastBackupAt',
  lastImportAt: 'lastImportAt',
} as const
